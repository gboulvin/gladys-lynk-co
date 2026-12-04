import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLynkCoClient, normalizeStatus, LynkCoError } from '../src/lynkco.js';

const RAW = {
  battery: { level: '80', range_km: 52, charging: true, plugged: true },
  odometer_km: 12345,
  doors: { locked: true, front_left: false, front_right: false },
  windows: { front_left: false },
  tyres: { front_left: 2.5, front_right: 2.4, rear_left: 2.5, rear_right: 2.6 },
};

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

// A fake cloud: records the calls, answers by path.
function fakeCloud(routes) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const path = new URL(url).pathname.replace('/api/v1', '');
    calls.push({ path, method: init.method, headers: init.headers, body: init.body });
    return routes[path](calls.filter((c) => c.path === path).length);
  };
  return { calls, fetchImpl };
}

test('normalizeStatus flattens the cloud body', () => {
  const status = normalizeStatus(RAW);
  assert.equal(status.batteryLevel, 80);
  assert.equal(status.rangeKm, 52);
  assert.equal(status.charging, true);
  assert.equal(status.locked, true);
  assert.equal(status.doorOpen, false);
  assert.equal(status.windowOpen, false);
  assert.equal(status.tyres.rearRight, 2.6);
});

test('normalizeStatus leaves what the car does not report undefined', () => {
  const status = normalizeStatus({});
  assert.equal(status.batteryLevel, undefined);
  assert.equal(status.locked, undefined);
  assert.equal(status.doorOpen, undefined);
});

test('an open door is reported as open', () => {
  assert.equal(normalizeStatus({ doors: { locked: true, rear_left: true } }).doorOpen, true);
});

test('the client logs in once, then reuses the token', async () => {
  const cloud = fakeCloud({
    '/auth/login': () => json({ access_token: 'tok', expires_in: 3600 }),
    '/vehicles/VIN1/status': () => json(RAW),
  });
  const client = createLynkCoClient({ email: 'a@b.c', password: 'pw', fetchImpl: cloud.fetchImpl });
  await client.getStatus('VIN1');
  await client.getStatus('VIN1');
  assert.equal(cloud.calls.filter((c) => c.path === '/auth/login').length, 1);
  assert.equal(cloud.calls.at(-1).headers.Authorization, 'Bearer tok');
});

test('the client logs in again when the cloud rejects the token', async () => {
  const cloud = fakeCloud({
    '/auth/login': () => json({ access_token: 'tok' }),
    '/vehicles': (n) => (n === 1 ? json({}, 401) : json({ vehicles: [{ vin: 'VIN1' }] })),
  });
  const client = createLynkCoClient({ email: 'a@b.c', password: 'pw', fetchImpl: cloud.fetchImpl });
  const vehicles = await client.listVehicles();
  assert.deepEqual(
    vehicles.map((v) => v.vin),
    ['VIN1'],
  );
  assert.equal(cloud.calls.filter((c) => c.path === '/auth/login').length, 2);
});

test('a failed login throws, without leaking the password', async () => {
  const cloud = fakeCloud({ '/auth/login': () => json({}, 403) });
  const client = createLynkCoClient({
    email: 'a@b.c',
    password: 'secret-pw',
    fetchImpl: cloud.fetchImpl,
  });
  await assert.rejects(client.listVehicles(), (err) => {
    assert.ok(err instanceof LynkCoError);
    assert.ok(!err.message.includes('secret-pw'));
    return true;
  });
});

test('setLock posts the wanted state', async () => {
  const cloud = fakeCloud({
    '/auth/login': () => json({ access_token: 'tok' }),
    '/vehicles/VIN1/commands/lock': () => json({}, 204),
  });
  const client = createLynkCoClient({ email: 'a@b.c', password: 'pw', fetchImpl: cloud.fetchImpl });
  await client.setLock('VIN1', true);
  assert.deepEqual(JSON.parse(cloud.calls.at(-1).body), { locked: true });
});
