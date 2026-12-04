# Lynk & Co

Lynk & Co 01 für Gladys Assistant: Batterie, Laden, Türen, Verriegelung, Kilometerstand und Reifendruck Ihres Autos über die Lynk & Co-Cloud.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Lynk & Co** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und geben Sie **E-Mail** und **Passwort** Ihres Lynk & Co-Kontos ein. Das **Aktualisierungsintervall** (standardmäßig 300 s, mindestens eine Minute) legt fest, wie oft das Auto gelesen wird. Mit **Verbindung testen** prüfen Sie die Anmeldung. Das Passwort wird von Gladys gespeichert und nur an die Lynk & Co-Cloud gesendet.

## Nutzung

Öffnen Sie den Tab **Erkennung** und fügen Sie Ihr Fahrzeug hinzu. Es liefert Batteriestand und elektrische Reichweite, Lade- und Anschlussstatus, Kilometerstand, Tür- und Fensterstatus, die vier Reifendrücke und einen Schalter zum Ver- und Entriegeln des Autos. Der Dienst läuft nur über die Cloud: Das Auto wird über die Lynk & Co-Server gelesen, die Werte können daher einige Minuten verzögert sein.

## Szenen und Dashboards

**Auslöser**: _Laden geändert_ (gestartet oder beendet, mit Batteriestand), _Verriegelung geändert_ (ver- oder entriegelt), _Tür oder Fenster geändert_ (geöffnet oder geschlossen). Sie werden ausgelöst, wenn eine Aktualisierung eine Änderung erkennt.

**Aktionen**: _Fahrzeug aktualisieren_ (Ausgaben: Batteriestand, verriegelt) und _Fahrzeug ver- oder entriegeln_ (Ausgabe: verriegelt).

**Widget**: _Fahrzeugstatus_ zeigt Batterie und Reichweite live sowie Verriegelung, Laden und Öffnungen, mit den Schaltflächen Aktualisieren und Verriegeln/Entriegeln. Wählen Sie das Fahrzeug in den Widget-Einstellungen oder lassen Sie das Feld leer für das erste.

## Hilfe

Fragen oder Probleme? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-lynk-co/issues).
