// -----------------------------------------------------------------------------
// Entry point of the Lynk & Co integration: SDK wiring only. The work lives in
// src/ (cloud client, fleet, scene actions, widgets). Handlers are registered
// BEFORE connect(). The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR from the environment.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { Fleet } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { createWidgets, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const fleet = new Fleet(gladys);
const widgets = createWidgets(fleet);

fleet.configure(normalizeConfig());

// Publish the cars of the account. Without credentials there is nothing to
// discover: publish an empty list rather than failing.
async function publishVehicles() {
  if (!fleet.isConfigured) {
    return;
  }
  await gladys.publishDiscoveredDevices(await fleet.discover());
}

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the vehicles');
  await publishVehicles();
});

// --- Command: lock / unlock ---------------------------------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await fleet.setValue(device, feature, value);
});

// --- Polling: Gladys asks to refresh a device (once a minute at most) --------
gladys.onPoll(async (device) => {
  if (!fleet.vinOfDevice(device)) {
    // After a restart the fleet is empty until the connection handler ran.
    await fleet.discover().catch((err) => logger.error('Vehicle discovery failed', err));
  }
  if (!(await fleet.poll(device))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// --- Manifest actions: buttons in the Configuration screen -------------------
gladys.onAction('test_connection', async () => {
  const vehicles = await fleet.discover();
  return {
    en: `Connection OK: ${vehicles.length} vehicle(s) found.`,
    fr: `Connexion OK : ${vehicles.length} véhicule(s) trouvé(s).`,
    de: `Verbindung OK: ${vehicles.length} Fahrzeug(e) gefunden.`,
    es: `Conexión OK: ${vehicles.length} vehículo(s) encontrado(s).`,
  };
});

// --- Scene actions ------------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(fleet, { fields }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(widgets)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, request));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings }),
  );
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  fleet.configure(normalizeConfig(newConfig));
  try {
    await publishVehicles();
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Lynk & Co connection failed', err);
    await reportFailure();
  }
  refreshWidgets(gladys, widgets);
});

async function reportFailure() {
  await gladys
    .setConnectionStatus(false, {
      en: 'Could not reach Lynk & Co: check the e-mail and password.',
      fr: 'Lynk & Co injoignable : vérifiez l’e-mail et le mot de passe.',
      de: 'Lynk & Co nicht erreichbar: E-Mail und Passwort prüfen.',
      es: 'No se puede acceder a Lynk & Co: revise el correo y la contraseña.',
    })
    .catch(() => {});
}

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    fleet.configure(normalizeConfig(await gladys.getConfig()));
    if (!fleet.isConfigured) {
      await gladys.setConnectionStatus(false, {
        en: 'Enter your Lynk & Co e-mail and password in the configuration.',
        fr: 'Saisissez votre e-mail et mot de passe Lynk & Co dans la configuration.',
        de: 'Geben Sie E-Mail und Passwort von Lynk & Co in der Konfiguration ein.',
        es: 'Introduzca su correo y contraseña de Lynk & Co en la configuración.',
      });
      return;
    }
    await publishVehicles();
    refreshWidgets(gladys, widgets);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await reportFailure();
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Lynk & Co integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
