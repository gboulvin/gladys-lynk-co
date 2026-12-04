import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { Fleet } from '../src/devices/index.js';
import { vehicle, FEATURE } from '../src/devices/vehicle.js';
import { VEHICLE_STATUS_WIDGET, createWidgets, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';

const VIN = 'LYNKCO0000000001';

async function setup(status) {
  const gladys = createFakeGladys();
  let locked = status.locked;
  const client = {
    listVehicles: async () => [{ vin: VIN, name: 'Car', model: '01' }],
    getStatus: async () => ({ ...status, locked, tyres: {} }),
    setLock: async (vin, value) => {
      locked = value;
    },
  };
  const fleet = new Fleet(gladys, { createClient: () => client });
  fleet.configure(normalizeConfig({ email: 'a@b.c', password: 'pw' }));
  const widgets = createWidgets(fleet);
  return { gladys, fleet, widget: widgets[VEHICLE_STATUS_WIDGET], widgets };
}

test('the widget shows an empty state before any vehicle is known', async () => {
  const { gladys, widget } = await setup({});
  const content = await widget.get(gladys, { settings: {} });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the widget content is valid and bound to published features', async () => {
  const { gladys, fleet, widget } = await setup({
    batteryLevel: 70,
    charging: true,
    plugged: true,
    doorOpen: true,
    odometerKm: 4321.4,
    locked: false,
  });
  const [device] = await fleet.discover();
  await fleet.refresh(VIN);
  const content = await widget.get(gladys, { settings: { vehicle: device.external_id } });
  assert.deepEqual(validateWidgetContent(content), []);
  const published = new Set(device.features.map((f) => f.external_id));
  const live = content.components.filter((c) => c.device_feature);
  assert.ok(live.length > 0);
  for (const tile of live) {
    assert.ok(published.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
  assert.equal(
    live[0].device_feature,
    vehicle.featureExternalId(gladys, VIN, FEATURE.BATTERY_LEVEL),
  );
});

test('every button answers a short toast, and the lock button follows the state', async () => {
  const { gladys, fleet, widget } = await setup({ locked: false });
  await fleet.discover();
  await fleet.refresh(VIN);
  const content = await widget.get(gladys, { settings: {} });
  const buttons = content.components.filter((c) => c.type === 'button');
  assert.deepEqual(
    buttons.map((b) => b.action.key),
    ['refresh', 'lock'],
  );
  for (const { action } of buttons) {
    const message = await widget.action(gladys, { actionKey: action.key, params: action.params });
    assert.ok(message.en && message.en.length <= 200);
  }
  // The lock command went through: the button now offers to unlock.
  const after = await widget.get(gladys, { settings: {} });
  assert.equal(after.components.filter((c) => c.type === 'button')[1].action.key, 'unlock');
});

test('an unknown widget action or vehicle fails', async () => {
  const { gladys, fleet, widget } = await setup({});
  const [device] = await fleet.discover();
  await assert.rejects(
    widget.action(gladys, { actionKey: 'nope', params: { device: device.external_id } }),
    /Unknown widget action/,
  );
  await assert.rejects(
    widget.action(gladys, { actionKey: 'refresh', params: { device: 'x' } }),
    /Unknown vehicle/,
  );
});

test('refreshWidgets nudges every widget', async () => {
  const { gladys, widgets } = await setup({});
  refreshWidgets(gladys, widgets);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(widgets));
});
