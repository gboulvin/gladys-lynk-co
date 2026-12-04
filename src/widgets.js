// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the essentials of the car at a glance.
//
// The content is declarative (value, status, button...). Battery and range are
// LIVE tiles bound to device features; the status rows and buttons are
// computed here from the last status the fleet read.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, vehicle } from './devices/vehicle.js';

const logger = createLogger({ name: 'widgets' });

export const VEHICLE_STATUS_WIDGET = 'vehicle_status';

const ACTIONS = { REFRESH: 'refresh', LOCK: 'lock', UNLOCK: 'unlock' };

const t = (en, fr, de, es) => ({ en, fr, de, es });

const row = (label, icon, value, color) => ({ label, icon, value, color });

function statusRows(status) {
  if (!status) {
    return [
      row(
        t('Vehicle', 'Véhicule', 'Fahrzeug', 'Vehículo'),
        'car',
        t('Not read yet', 'Pas encore lu', 'Noch nicht gelesen', 'Aún sin leer'),
        WIDGET_COLORS.NEUTRAL,
      ),
    ];
  }
  const rows = [];
  if (status.locked !== undefined) {
    rows.push(
      row(
        t('Doors', 'Portes', 'Türen', 'Puertas'),
        status.locked ? 'lock' : 'unlock',
        status.locked
          ? t('Locked', 'Verrouillées', 'Verriegelt', 'Cerradas')
          : t('Unlocked', 'Déverrouillées', 'Entriegelt', 'Abiertas'),
        status.locked ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.WARNING,
      ),
    );
  }
  if (status.charging !== undefined) {
    rows.push(
      row(
        t('Charge', 'Charge', 'Laden', 'Carga'),
        'zap',
        status.charging
          ? t('Charging', 'En charge', 'Lädt', 'Cargando')
          : status.plugged
            ? t('Plugged in', 'Branchée', 'Angesteckt', 'Enchufado')
            : t('Not charging', 'Pas en charge', 'Lädt nicht', 'Sin cargar'),
        status.charging ? WIDGET_COLORS.INFO : WIDGET_COLORS.NEUTRAL,
      ),
    );
  }
  if (status.doorOpen !== undefined || status.windowOpen !== undefined) {
    const open = Boolean(status.doorOpen) || Boolean(status.windowOpen);
    rows.push(
      row(
        t('Openings', 'Ouvrants', 'Öffnungen', 'Aberturas'),
        'maximize',
        open
          ? t('Something is open', 'Un ouvrant est ouvert', 'Etwas ist offen', 'Algo está abierto')
          : t('All closed', 'Tout est fermé', 'Alles geschlossen', 'Todo cerrado'),
        open ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
      ),
    );
  }
  if (status.odometerKm !== undefined) {
    rows.push(
      row(
        t('Odometer', 'Kilométrage', 'Kilometerstand', 'Kilometraje'),
        'compass',
        `${Math.round(status.odometerKm)} km`,
        WIDGET_COLORS.NEUTRAL,
      ),
    );
  }
  return rows;
}

export function createWidgets(fleet) {
  return {
    [VEHICLE_STATUS_WIDGET]: {
      async get(gladys, { settings = {} }) {
        logger.debug(`onWidgetGet <- ${VEHICLE_STATUS_WIDGET}`);
        const vin = fleet.vinOfDevice(settings.vehicle) ?? fleet.firstVin();
        if (!vin) {
          return {
            ttl_seconds: 300,
            components: [
              {
                type: 'text',
                text: t(
                  'No vehicle yet: configure the integration and add your car.',
                  "Aucun véhicule : configurez l'intégration et ajoutez votre voiture.",
                  'Kein Fahrzeug: Integration einrichten und Auto hinzufügen.',
                  'Sin vehículo: configure la integración y añada su coche.',
                ),
              },
            ],
          };
        }
        const device = vehicle.deviceExternalId(gladys, vin);
        const live = (feature, label, icon) => ({
          type: 'value',
          label,
          icon,
          device_feature: vehicle.featureExternalId(gladys, vin, feature),
        });
        const locked = fleet.statuses.get(vin)?.locked;
        return {
          // Computed rows follow the polls: a short TTL keeps them fresh.
          ttl_seconds: 120,
          components: [
            live(FEATURE.BATTERY_LEVEL, t('Battery', 'Batterie', 'Batterie', 'Batería'), 'battery'),
            live(FEATURE.RANGE, t('Range', 'Autonomie', 'Reichweite', 'Autonomía'), 'navigation'),
            { type: 'status', items: statusRows(fleet.statuses.get(vin)) },
            {
              type: 'button',
              label: t('Refresh', 'Actualiser', 'Aktualisieren', 'Actualizar'),
              icon: 'refresh-cw',
              style: 'secondary',
              action: { key: ACTIONS.REFRESH, params: { device } },
            },
            {
              type: 'button',
              label: locked
                ? t('Unlock', 'Déverrouiller', 'Entriegeln', 'Abrir')
                : t('Lock', 'Verrouiller', 'Verriegeln', 'Cerrar'),
              icon: locked ? 'unlock' : 'lock',
              style: 'primary',
              action: { key: locked ? ACTIONS.UNLOCK : ACTIONS.LOCK, params: { device } },
            },
          ],
        };
      },

      // `params` are declared in the content above and sent back as-is.
      async action(gladys, { actionKey, params }) {
        logger.info(`onWidgetAction <- ${VEHICLE_STATUS_WIDGET}.${actionKey}`);
        const vin = fleet.vinOfDevice(params.device);
        if (!vin) {
          throw new Error('Unknown vehicle');
        }
        if (actionKey === ACTIONS.REFRESH) {
          await fleet.refresh(vin);
          return t(
            'Vehicle refreshed.',
            'Véhicule actualisé.',
            'Fahrzeug aktualisiert.',
            'Vehículo actualizado.',
          );
        }
        if (actionKey === ACTIONS.LOCK || actionKey === ACTIONS.UNLOCK) {
          await fleet.setLocked(vin, actionKey === ACTIONS.LOCK);
          return actionKey === ACTIONS.LOCK
            ? t(
                'Lock command sent.',
                'Verrouillage demandé.',
                'Verriegelung gesendet.',
                'Cierre solicitado.',
              )
            : t(
                'Unlock command sent.',
                'Déverrouillage demandé.',
                'Entriegelung gesendet.',
                'Apertura solicitada.',
              );
        }
        // Throwing acks the action as failed: the message reaches the user.
        throw new Error(`Unknown widget action: ${actionKey}`);
      },
    },
  };
}

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys, widgets) {
  for (const key of Object.keys(widgets)) {
    gladys.requestWidgetRefresh(key);
  }
}
