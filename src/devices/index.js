// -----------------------------------------------------------------------------
// Fleet: the cars of the Lynk & Co account, as Gladys devices.
//
// It owns the cloud client (rebuilt on every config change), the last known
// status of each car, and the three things Gladys asks of a device: discovery,
// polling and commands. It also fires the scene triggers, by comparing the
// status it just read to the previous one.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createLynkCoClient } from '../lynkco.js';
import { FEATURE, vehicle } from './vehicle.js';

const logger = createLogger({ name: 'fleet' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
export const TRIGGERS = {
  CHARGING_CHANGED: 'charging_changed',
  LOCK_CHANGED: 'lock_changed',
  OPENING_CHANGED: 'opening_changed',
};
export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

export { FEATURE };

export class Fleet {
  constructor(gladys, { createClient = createLynkCoClient } = {}) {
    this.gladys = gladys;
    this.createClient = createClient;
    this.client = undefined;
    this.vehicles = new Map(); // vin -> { vin, name, model }
    this.statuses = new Map(); // vin -> last normalized status
    this.lastReads = new Map(); // vin -> timestamp of the last read
  }

  /** Apply a (new) config: a new client, a new login at the next call. */
  configure(config) {
    this.config = config;
    this.client =
      config.email && config.password
        ? this.createClient({ email: config.email, password: config.password })
        : undefined;
  }

  get isConfigured() {
    return this.client !== undefined;
  }

  requireClient() {
    if (!this.client) {
      throw new Error('Lynk & Co e-mail and password are not configured');
    }
    return this.client;
  }

  /** Fetch the cars of the account and build the discovery payload. */
  async discover() {
    const list = await this.requireClient().listVehicles();
    this.vehicles = new Map(list.map((item) => [item.vin, item]));
    return list.map((item) => vehicle.buildDevice(this.gladys, item));
  }

  /** VIN of a Gladys device (by external_id), or undefined if unknown. */
  vinOfDevice(device) {
    const externalId = typeof device === 'string' ? device : device?.external_id;
    return [...this.vehicles.keys()].find(
      (vin) => vehicle.deviceExternalId(this.gladys, vin) === externalId,
    );
  }

  /** The first known car, for a widget without a chosen vehicle. */
  firstVin() {
    return this.vehicles.keys().next().value;
  }

  /**
   * Read the status of a car and publish it. `emit` fires the scene triggers
   * for what changed since the previous read: only the polls do, never an
   * action received from a scene (the scene would loop on its own trigger).
   */
  async refresh(vin, { emit = false } = {}) {
    const status = await this.requireClient().getStatus(vin);
    const previous = this.statuses.get(vin);
    this.statuses.set(vin, status);
    this.lastReads.set(vin, Date.now());
    await vehicle.publishStatus(this.gladys, vin, status);
    if (emit && previous) {
      await this.emitChanges(vin, previous, status);
    }
    return status;
  }

  /** Dispatch of Gladys' `onPoll`, at the interval the user chose. */
  async poll(device) {
    const vin = this.vinOfDevice(device);
    if (!vin) {
      return false;
    }
    const lastRead = this.lastReads.get(vin);
    if (
      lastRead !== undefined &&
      Date.now() - lastRead < this.config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await this.refresh(vin, { emit: true });
    return true;
  }

  /** Lock or unlock a car, then re-read it to publish the real outcome. */
  async setLocked(vin, locked) {
    await this.requireClient().setLock(vin, locked);
    // The cloud may need a moment to relay the command to the car: the next
    // poll corrects the state if the read happens too early.
    const status = await this.refresh(vin);
    return status;
  }

  /** Dispatch of Gladys' `onSetValue`. */
  async setValue(device, feature, value) {
    const vin = this.vinOfDevice(device);
    if (!vin || feature.external_id !== vehicle.featureExternalId(this.gladys, vin, FEATURE.LOCK)) {
      throw new Error(`No command handler for ${feature.external_id}`);
    }
    await this.setLocked(vin, value === 1);
    // Acknowledge the command itself even if the car lags behind.
    await this.gladys.publishState(feature.external_id, value === 1 ? 1 : 0);
  }

  async emitChanges(vin, previous, current) {
    const device = vehicle.deviceExternalId(this.gladys, vin);
    const events = [];
    const compare = (key, before, after, onTrue, onFalse, extra = {}) => {
      if (before !== undefined && after !== undefined && before !== after) {
        events.push([key, { device, state: after ? onTrue : onFalse, ...extra }]);
      }
    };
    const battery =
      current.batteryLevel === undefined ? {} : { battery_level: current.batteryLevel };
    compare(
      TRIGGERS.CHARGING_CHANGED,
      previous.charging,
      current.charging,
      'started',
      'stopped',
      battery,
    );
    compare(TRIGGERS.LOCK_CHANGED, previous.locked, current.locked, 'locked', 'unlocked');
    const opened = (status) =>
      status.doorOpen === undefined && status.windowOpen === undefined
        ? undefined
        : Boolean(status.doorOpen) || Boolean(status.windowOpen);
    compare(TRIGGERS.OPENING_CHANGED, opened(previous), opened(current), 'opened', 'closed');
    for (const [key, data] of events) {
      try {
        await this.gladys.publishSceneEvent(key, data);
      } catch (err) {
        logger.error(`Scene event ${key} failed`, err);
      }
    }
  }
}
