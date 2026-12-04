// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides the defaults and normalizes the
// received object, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the manifest `default` values.
export const DEFAULT_CONFIG = {
  // Seconds between two reads of the vehicle. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see Fleet.poll).
  poll_frequency: 300,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: typeof raw.email === 'string' ? raw.email.trim() : '',
    password: typeof raw.password === 'string' ? raw.password : '',
    // Forced to a number, and never faster than the minute Gladys polls at.
    poll_frequency: Number.isFinite(frequency)
      ? Math.max(60, frequency)
      : DEFAULT_CONFIG.poll_frequency,
  };
}
