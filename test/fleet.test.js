import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { Fleet, FEATURE, TRIGGERS } from '../src/devices/index.js';
import { vehicle } from '../src/devices/vehicle.js';
import { normalizeConfig } from '../src/config.js';

const VIN = 'LYNKCO0000000001';
const baseStatus = {
  batteryLevel: 80,
  rangeKm: 50,
  charging: false,
  plugged: false,
  odometerKm: 1000,
  locked: true,
  doorOpen: false,
  windowOpen: false,
  tyres: { frontLeft: 2.5, frontRight: 2.5, rearLeft: 2.5, rearRight: 2.5 },
};

// A fake client whose status the test drives.
function setup(config = {}) {
  const gladys = createFakeGladys();
  const state = { status: structuredClone(baseStatus), lockCalls: [] };
  const client = {
    listVehicles: async () => [{ vin: VIN, name: 'My Lynk & Co', model: '01' }],
    getStatus: async () => structuredClone(state.status),
    setLock: async (vin, locked) => {
      state.lockCalls.push([vin, locked]);
      state.status.locked = locked;
    },
  };
  const fleet = new Fleet(gladys, { createClient: () => client });
  fleet.configure(normalizeConfig({ email: 'a@b.c', password: 'pw', ...config }));
  return { gladys, fleet, state };
}

test('without credentials the fleet is not configured and refuses to discover', async () => {
  const fleet = new Fleet(createFakeGladys());
  fleet.configure(normalizeConfig());
  assert.equal(fleet.isConfigured, false);
  await assert.rejects(fleet.discover(), /not configured/);
});

test('Gladys accepts the discovery payload, one device per vehicle', async () => {
  const { gladys, fleet } = setup();
  await gladys.publishDiscoveredDevices(await fleet.discover());
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.equal(
    gladys.fake.discoveredDevices[0].external_id,
    gladys.externalIds('vehicle', VIN).device,
  );
});

test('every feature carries the columns Gladys needs to create it', async () => {
  const { fleet } = setup();
  const [device] = await fleet.discover();
  const ids = new Set();
  for (const feature of device.features) {
    const where = feature.name;
    assert.ok(feature.name, `${where}: name`);
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
    assert.ok(feature.min <= feature.max, `${where}: min <= max`);
    assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
    assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    ids.add(feature.external_id);
  }
  assert.equal(ids.size, device.features.length, 'feature ids are unique');
});

test('the external ids come from the VIN, not the name', async () => {
  const { gladys, fleet } = setup();
  const [device] = await fleet.discover();
  assert.equal(device.external_id, vehicle.deviceExternalId(gladys, VIN));
  assert.equal(fleet.vinOfDevice(device), VIN);
  assert.equal(fleet.vinOfDevice({ external_id: 'nope' }), undefined);
});

test('a refresh publishes every reported state', async () => {
  const { gladys, fleet } = setup();
  await fleet.discover();
  await fleet.refresh(VIN);
  const battery = vehicle.featureExternalId(gladys, VIN, FEATURE.BATTERY_LEVEL);
  assert.equal(gladys.fake.states.find((s) => s.device_feature_external_id === battery).state, 80);
  const lock = vehicle.featureExternalId(gladys, VIN, FEATURE.LOCK);
  assert.equal(gladys.fake.states.find((s) => s.device_feature_external_id === lock).state, 1);
});

test('the poll honors the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const { fleet } = setup({ poll_frequency: 300 });
  const [device] = await fleet.discover();
  assert.equal(await fleet.poll(device), true, 'first read');
  t.mock.timers.tick(60_000);
  assert.equal(await fleet.poll(device), false, 'too early');
  t.mock.timers.tick(250_000);
  assert.equal(await fleet.poll(device), true, 'due (within the tolerance)');
});

test('the poll fires a trigger per change, none on the first read', async () => {
  const { gladys, fleet, state } = setup({ poll_frequency: 60 });
  const [device] = await fleet.discover();
  await fleet.poll(device);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read only sets the baseline');

  Object.assign(state.status, { charging: true, locked: false, doorOpen: true });
  await fleet.refresh(VIN, { emit: true });
  const byKey = Object.fromEntries(gladys.fake.sceneEvents.map((e) => [e.key, e.data]));
  assert.deepEqual(Object.keys(byKey).sort(), Object.values(TRIGGERS).sort());
  assert.equal(byKey[TRIGGERS.CHARGING_CHANGED].state, 'started');
  assert.equal(byKey[TRIGGERS.CHARGING_CHANGED].battery_level, 80);
  assert.equal(byKey[TRIGGERS.LOCK_CHANGED].state, 'unlocked');
  assert.equal(byKey[TRIGGERS.OPENING_CHANGED].state, 'opened');
  assert.equal(byKey[TRIGGERS.LOCK_CHANGED].device, device.external_id);

  const fired = gladys.fake.sceneEvents.length;
  await fleet.refresh(VIN, { emit: true });
  assert.equal(gladys.fake.sceneEvents.length, fired, 'an unchanged status fires nothing');
});

test('a refresh without emit never fires a scene event', async () => {
  const { gladys, fleet, state } = setup();
  await fleet.discover();
  await fleet.refresh(VIN);
  state.status.locked = false;
  await fleet.refresh(VIN);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('setValue on the lock feature sends the command and publishes the state', async () => {
  const { gladys, fleet, state } = setup();
  const [device] = await fleet.discover();
  const feature = device.features.find((f) => f.name === 'Locked');
  await fleet.setValue(device, feature, 0);
  assert.deepEqual(state.lockCalls, [[VIN, false]]);
  assert.equal(gladys.fake.states.at(-1).state, 0);
});

test('setValue refuses a read-only feature', async () => {
  const { fleet } = setup();
  const [device] = await fleet.discover();
  const feature = device.features.find((f) => f.name === 'Battery level');
  await assert.rejects(fleet.setValue(device, feature, 1), /No command handler/);
});
