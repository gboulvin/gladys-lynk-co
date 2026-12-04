// -----------------------------------------------------------------------------
// Device type: VEHICLE. One Gladys device per car of the Lynk & Co account.
//
// The platform id is the VIN: unique, printed on the car, never reused. The
// external ids are built from it and never from the (renamable) car name.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORY,
  DEVICE_FEATURE_TYPES as TYPE,
  DEVICE_FEATURE_UNITS as UNIT,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'vehicle';

// Feature keys, kept in one place so discovery, states and widgets agree.
export const FEATURE = {
  BATTERY_LEVEL: 'battery-level',
  RANGE: 'range',
  CHARGING: 'charging',
  PLUGGED: 'plugged',
  ODOMETER: 'odometer',
  LOCK: 'lock',
  DOOR_OPENED: 'door-opened',
  WINDOW_OPENED: 'window-opened',
  TYRE_FRONT_LEFT: 'tyre-front-left',
  TYRE_FRONT_RIGHT: 'tyre-front-right',
  TYRE_REAR_LEFT: 'tyre-rear-left',
  TYRE_REAR_RIGHT: 'tyre-rear-right',
};

// Every feature carries name, min, max, read_only and has_feedback: Gladys
// stores them NOT NULL.
const binary = (name, category, type, readOnly = true) => ({
  name,
  category,
  type,
  min: 0,
  max: 1,
  read_only: readOnly,
  has_feedback: !readOnly,
});
const numeric = (name, category, type, unit, min, max) => ({
  name,
  category,
  type,
  unit,
  min,
  max,
  read_only: true,
  has_feedback: false,
});

const FEATURES = {
  [FEATURE.BATTERY_LEVEL]: numeric(
    'Battery level',
    CATEGORY.ELECTRICAL_VEHICLE_BATTERY,
    TYPE.ELECTRICAL_VEHICLE_BATTERY.BATTERY_LEVEL,
    UNIT.PERCENT,
    0,
    100,
  ),
  [FEATURE.RANGE]: numeric(
    'Electric range',
    CATEGORY.ELECTRICAL_VEHICLE_BATTERY,
    TYPE.ELECTRICAL_VEHICLE_BATTERY.BATTERY_RANGE_ESTIMATE,
    UNIT.KM,
    0,
    1000,
  ),
  [FEATURE.CHARGING]: binary(
    'Charging',
    CATEGORY.ELECTRICAL_VEHICLE_CHARGE,
    TYPE.ELECTRICAL_VEHICLE_CHARGE.CHARGE_ON,
  ),
  [FEATURE.PLUGGED]: binary(
    'Plugged in',
    CATEGORY.ELECTRICAL_VEHICLE_CHARGE,
    TYPE.ELECTRICAL_VEHICLE_CHARGE.PLUGGED,
  ),
  [FEATURE.ODOMETER]: numeric(
    'Odometer',
    CATEGORY.ELECTRICAL_VEHICLE_STATE,
    TYPE.ELECTRICAL_VEHICLE_STATE.ODOMETER,
    UNIT.KM,
    0,
    10000000,
  ),
  // 1 = locked, 0 = unlocked.
  [FEATURE.LOCK]: binary(
    'Locked',
    CATEGORY.ELECTRICAL_VEHICLE_COMMAND,
    TYPE.ELECTRICAL_VEHICLE_COMMAND.LOCK,
    false,
  ),
  [FEATURE.DOOR_OPENED]: binary(
    'Door open',
    CATEGORY.ELECTRICAL_VEHICLE_STATE,
    TYPE.ELECTRICAL_VEHICLE_STATE.DOOR_OPENED,
  ),
  [FEATURE.WINDOW_OPENED]: binary(
    'Window open',
    CATEGORY.ELECTRICAL_VEHICLE_STATE,
    TYPE.ELECTRICAL_VEHICLE_STATE.WINDOW_OPENED,
  ),
  ...Object.fromEntries(
    [
      [FEATURE.TYRE_FRONT_LEFT, 'Tyre pressure front left'],
      [FEATURE.TYRE_FRONT_RIGHT, 'Tyre pressure front right'],
      [FEATURE.TYRE_REAR_LEFT, 'Tyre pressure rear left'],
      [FEATURE.TYRE_REAR_RIGHT, 'Tyre pressure rear right'],
    ].map(([key, name]) => [
      key,
      numeric(
        name,
        CATEGORY.ELECTRICAL_VEHICLE_STATE,
        TYPE.ELECTRICAL_VEHICLE_STATE.TIRE_PRESSURE,
        UNIT.BAR,
        0,
        6,
      ),
    ]),
  ),
};

const bit = (value) => (value ? 1 : 0);

// The state to publish for each feature, from a normalized status. A value the
// car did not report is left out.
function statesOf(status) {
  const { tyres } = status;
  return {
    [FEATURE.BATTERY_LEVEL]: status.batteryLevel,
    [FEATURE.RANGE]: status.rangeKm,
    [FEATURE.CHARGING]: status.charging === undefined ? undefined : bit(status.charging),
    [FEATURE.PLUGGED]: status.plugged === undefined ? undefined : bit(status.plugged),
    [FEATURE.ODOMETER]: status.odometerKm,
    [FEATURE.LOCK]: status.locked === undefined ? undefined : bit(status.locked),
    [FEATURE.DOOR_OPENED]: status.doorOpen === undefined ? undefined : bit(status.doorOpen),
    [FEATURE.WINDOW_OPENED]: status.windowOpen === undefined ? undefined : bit(status.windowOpen),
    [FEATURE.TYRE_FRONT_LEFT]: tyres.frontLeft,
    [FEATURE.TYRE_FRONT_RIGHT]: tyres.frontRight,
    [FEATURE.TYRE_REAR_LEFT]: tyres.rearLeft,
    [FEATURE.TYRE_REAR_RIGHT]: tyres.rearRight,
  };
}

export const vehicle = {
  key: DEVICE_TYPE,

  deviceExternalId(gladys, vin) {
    return gladys.externalIds(DEVICE_TYPE, vin).device;
  },

  featureExternalId(gladys, vin, feature) {
    return gladys.externalIds(DEVICE_TYPE, vin).feature(feature);
  },

  /** Discovery payload of one car. */
  buildDevice(gladys, { vin, name }) {
    const ids = gladys.externalIds(DEVICE_TYPE, vin);
    return {
      name,
      external_id: ids.device,
      // Polled once a minute by Gladys; the user's interval is applied by the
      // fleet, which skips the polls in between.
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: Object.entries(FEATURES).map(([key, feature]) => ({
        ...feature,
        external_id: ids.feature(key),
        keep_history: true,
      })),
    };
  },

  /** Publish the states of a status, only those that changed (plus a heartbeat). */
  async publishStatus(gladys, vin, status) {
    const ids = gladys.externalIds(DEVICE_TYPE, vin);
    const states = Object.entries(statesOf(status))
      .filter(([, state]) => state !== undefined)
      .map(([key, state]) => ({ device_feature_external_id: ids.feature(key), state }));
    if (states.length > 0) {
      await gladys.publishChangedStates(states, { heartbeat: 30 * 60 * 1000 });
    }
  },
};
