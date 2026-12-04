// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest key.
//
// Rules that matter: fields arrive resolved (a "source": "devices" field is the
// device external_id); the returned object holds the declared outputs only;
// throwing fails this action only; and an action never fires a scene event
// itself (a scene bound to it would loop), hence refresh() without `emit`.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

function vinOrThrow(fleet, deviceId) {
  const vin = fleet.vinOfDevice(deviceId);
  if (!vin) {
    throw new Error('Unknown vehicle');
  }
  return vin;
}

export const SCENE_ACTIONS = {
  async refresh_vehicle(fleet, { fields }) {
    logger.info('Scene action refresh_vehicle');
    const status = await fleet.refresh(vinOrThrow(fleet, fields.device));
    return { battery_level: status.batteryLevel ?? 0, locked: status.locked === true };
  },

  async set_lock(fleet, { fields }) {
    logger.info(`Scene action set_lock <- ${fields.state}`);
    const status = await fleet.setLocked(vinOrThrow(fleet, fields.device), fields.state === 'lock');
    return { locked: status.locked === true };
  },
};
