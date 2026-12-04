import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { Fleet } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const VIN = 'LYNKCO0000000001';
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

async function setup() {
  const gladys = createFakeGladys();
  let locked = true;
  const client = {
    listVehicles: async () => [{ vin: VIN, name: 'Car', model: '01' }],
    getStatus: async () => ({ batteryLevel: 64, locked, tyres: {} }),
    setLock: async (vin, value) => {
      locked = value;
    },
  };
  const fleet = new Fleet(gladys, { createClient: () => client });
  fleet.configure(normalizeConfig({ email: 'a@b.c', password: 'pw' }));
  const [device] = await fleet.discover();
  return { gladys, fleet, device };
}

const declared = (key) => keysOf(manifest.scene_actions.find((a) => a.key === key).outputs);

test('refresh_vehicle returns the declared outputs and fires no event', async () => {
  const { gladys, fleet, device } = await setup();
  const outputs = await SCENE_ACTIONS.refresh_vehicle(fleet, {
    fields: { device: device.external_id },
  });
  assert.deepEqual(outputs, { battery_level: 64, locked: true });
  for (const key of Object.keys(outputs)) {
    assert.ok(declared('refresh_vehicle').includes(key), `output ${key} not declared`);
  }
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('set_lock unlocks, then locks, and reports the outcome', async () => {
  const { fleet, device } = await setup();
  const fields = { device: device.external_id, state: 'unlock' };
  assert.deepEqual(await SCENE_ACTIONS.set_lock(fleet, { fields }), { locked: false });
  assert.deepEqual(await SCENE_ACTIONS.set_lock(fleet, { fields: { ...fields, state: 'lock' } }), {
    locked: true,
  });
  assert.deepEqual(Object.keys({ locked: 1 }), declared('set_lock'));
});

test('a scene action on an unknown vehicle fails', async () => {
  const { fleet } = await setup();
  await assert.rejects(
    SCENE_ACTIONS.set_lock(fleet, { fields: { device: 'nope', state: 'lock' } }),
    /Unknown vehicle/,
  );
});

test('every trigger declares the data keys the fleet sends', () => {
  for (const trigger of manifest.scene_triggers) {
    const declaredKeys = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    assert.ok(declaredKeys.includes('device') && declaredKeys.includes('state'), trigger.key);
  }
});
