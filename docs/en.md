# Lynk & Co

Lynk & Co 01 for Gladys Assistant: battery, charge, doors, lock, mileage and tyre pressure of your car, through the Lynk & Co cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Lynk & Co** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the **e-mail** and **password** of your Lynk & Co account. The **refresh interval** (300 s by default, one minute minimum) sets how often the car is read. Use **Test the connection** to check the sign-in. The password is stored by Gladys and only sent to the Lynk & Co cloud.

## Usage

Open the **Discovery** tab and add your vehicle. It exposes the battery level and electric range, charging and plugged-in state, odometer, door and window state, the four tyre pressures, and a lock you can switch to lock or unlock the car. The service is cloud-only: the car is read through Lynk & Co servers, so values can lag a few minutes behind the car.

## Scenes and dashboards

**Triggers**: _Charging changed_ (started or stopped, with the battery level), _Lock changed_ (locked or unlocked), _Door or window changed_ (opened or closed). They fire when a refresh sees a change.

**Actions**: _Refresh the vehicle_ (outputs: battery level, locked) and _Lock or unlock the vehicle_ (output: locked).

**Widget**: _Vehicle status_ shows battery and range live, lock, charge and openings, with Refresh and Lock/Unlock buttons. Choose the vehicle in the widget settings, or leave it empty for the first one.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-lynk-co/issues).
