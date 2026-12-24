# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-04

### Added

- First version of the Lynk & Co integration, created from the Gladys JavaScript template.
- One device per vehicle of the Lynk & Co account (cloud): battery level, electric range, charging and plugged-in state, odometer, door and window state, tyre pressures, and a lock to lock or unlock the car.
- Scene triggers `charging_changed`, `lock_changed` and `opening_changed`; scene actions `refresh_vehicle` and `set_lock`; dashboard widget `vehicle_status`.
- E-mail and password configuration, a "Test the connection" action, and English, French, German and Spanish texts and documentation.
- New cover image.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The demo devices, the Open-Meteo example and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-lynk-co/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-lynk-co/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-lynk-co/releases/tag/v1.1.0
