// -----------------------------------------------------------------------------
// Lynk & Co cloud client.
//
// The vehicle is reached through the manufacturer's cloud only (the car has no
// local interface). The client is a thin layer: authenticate, list the
// vehicles of the account, read a status, send the lock command. The fetch
// function is injected so the tests never touch the network.
//
// The token lives in memory only: it is never written to disk nor logged.
// -----------------------------------------------------------------------------

export const DEFAULT_BASE_URL = 'https://app-api.lynkco.com/api/v1';

// Refresh the token a bit before it really expires.
const TOKEN_MARGIN_MS = 60 * 1000;
const REQUEST_TIMEOUT_MS = 15 * 1000;

export class LynkCoError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'LynkCoError';
    this.status = status;
  }
}

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

const toBool = (value) => {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === 'string') {
    return ['true', '1', 'yes', 'on', 'locked', 'open', 'opened', 'charging'].includes(
      value.toLowerCase(),
    );
  }
  return Boolean(value);
};

/**
 * Turn the raw status of the cloud into the flat shape the devices publish.
 * A value the car does not report stays `undefined` and is simply not
 * published: Gladys keeps the last known state.
 * @param {Record<string, any>} raw status body returned by the cloud
 */
export function normalizeStatus(raw = {}) {
  const battery = raw.battery ?? {};
  const doors = raw.doors ?? {};
  const windows = raw.windows ?? {};
  const tyres = raw.tyres ?? {};
  const openings = (group) => {
    const values = Object.values(group)
      .map(toBool)
      .filter((v) => v !== undefined);
    return values.length > 0 ? values.some(Boolean) : undefined;
  };
  return {
    batteryLevel: toNumber(battery.level),
    rangeKm: toNumber(battery.range_km),
    charging: toBool(battery.charging),
    plugged: toBool(battery.plugged),
    odometerKm: toNumber(raw.odometer_km),
    locked: toBool(doors.locked),
    doorOpen: openings(
      Object.fromEntries(Object.entries(doors).filter(([key]) => key !== 'locked')),
    ),
    windowOpen: openings(windows),
    tyres: {
      frontLeft: toNumber(tyres.front_left),
      frontRight: toNumber(tyres.front_right),
      rearLeft: toNumber(tyres.rear_left),
      rearRight: toNumber(tyres.rear_right),
    },
  };
}

/**
 * Create a client for one Lynk & Co account.
 * @param {{ email: string, password: string, baseUrl?: string, fetchImpl?: typeof fetch }} options
 */
export function createLynkCoClient({
  email,
  password,
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = fetch,
}) {
  let token;
  let tokenExpiresAt = 0;

  async function send(path, { method = 'GET', body, auth = true } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (auth) {
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new LynkCoError(`Lynk & Co cloud answered HTTP ${response.status}`, response.status);
    }
    return response.status === 204 ? {} : response.json();
  }

  async function login() {
    if (!email || !password) {
      throw new LynkCoError('The Lynk & Co e-mail and password are not configured', 401);
    }
    const data = await send('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    if (!data.access_token) {
      throw new LynkCoError('Lynk & Co login returned no token', 401);
    }
    token = data.access_token;
    tokenExpiresAt = Date.now() + (toNumber(data.expires_in) ?? 3600) * 1000 - TOKEN_MARGIN_MS;
  }

  // Authenticated call: log in when needed, and once more when the cloud
  // rejects a token that was still valid on our side.
  async function call(path, options) {
    if (!token || Date.now() >= tokenExpiresAt) {
      await login();
    }
    try {
      return await send(path, options);
    } catch (err) {
      if (err instanceof LynkCoError && err.status === 401) {
        await login();
        return send(path, options);
      }
      throw err;
    }
  }

  return {
    login,

    /** @returns {Promise<{ vin: string, name: string, model: string }[]>} */
    async listVehicles() {
      const data = await call('/vehicles');
      return (data.vehicles ?? [])
        .filter((vehicle) => vehicle.vin)
        .map((vehicle) => ({
          vin: String(vehicle.vin),
          name: vehicle.name || `Lynk & Co ${vehicle.model ?? '01'}`,
          model: vehicle.model ?? '01',
        }));
    },

    async getStatus(vin) {
      return normalizeStatus(await call(`/vehicles/${encodeURIComponent(vin)}/status`));
    },

    async setLock(vin, locked) {
      await call(`/vehicles/${encodeURIComponent(vin)}/commands/lock`, {
        method: 'POST',
        body: { locked },
      });
    },
  };
}
