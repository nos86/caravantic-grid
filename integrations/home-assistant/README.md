# Home Assistant (optional)

Adds a dashboard to [`shelly/`](../../shelly/). The automation runs in the Shelly: if Home Assistant stops, it carries on with the last settings.

> [!WARNING]
> The relays are **simulated** here too: tapping them in the diagram moves only the simulated ones, and the hook-up is not protected.

![Overview, with sample data](img/overview.png)

## Requirements

- [`shelly/` installed](../../docs/installation.md), with its virtual components, and the [Shelly integration](https://www.home-assistant.io/integrations/shelly/). Its page mentions virtual components only for Gen2 Pro and Gen3; on the original camper they also work with a 2PM Gen4.
- The Shelly 2PM named **AC Grid** in Home Assistant and the script named **dry-run**: the files use `*.ac_grid_*` entities. Entity names also depend on your language, so check them.

## What the Marketplace installs, and what it does not

The Marketplace is the community store built into Home Assistant since 2026.11. It [replaces HACS](https://hacs.xyz/docs/marketplace/).

| Part | Installed by the Marketplace or HACS |
|---|---|
| Card and its dashboard resource, with updates | yes |
| Shelly script and virtual components | no, see [the installation guide](../../docs/installation.md) |
| Dashboard with your own entities | no, step 2 |

Releases cover the whole project, so a card update may contain only changes to the Shelly script. **Updating the card never updates the script on the Shelly.**

## Installation

1. **Card**, from the first published [release](https://github.com/nos86/caravantic-grid/releases) on:
   - **Home Assistant 2026.11 or later**: Settings > Marketplace > Add from link, then `https://github.com/nos86/caravantic-grid`. It asks you to [connect a GitHub account](https://www.home-assistant.io/blog/2026/11/04/release-202611/).
   - **Earlier versions with HACS**: [add a custom repository](https://hacs.xyz/docs/faq/custom_repositories/) with the same address, type Dashboard.
   - **By hand**: copy `card/grid-battery-card.js` into `config/www/` and add the resource `/local/grid-battery-card.js?v=1` as a JavaScript module. Increase `v` at every change.

   If your dashboard resources are in YAML, add the resource yourself: the install dialog shows the address.
2. **Dashboard**: start from `dashboard.yaml`, or add the card from the card picker, then [choose your entities](#card-entities) in its settings.
3. Enable the script `switch` and the 2PM temperature sensor in Home Assistant: they are disabled at first.

An earlier version of the card and dashboard runs on the original camper, with simulated relays. Not tried there yet: a Home Assistant restart.

### Moving from the copied file

Install the card as above, then delete the old `/local/grid-battery-card.js` resource and the file in `config/www/`. With both, the first one loaded wins, and you may keep seeing the old version. Names that were left to their defaults must now be written in the configuration: see [Card entities](#card-entities).

## Card entities

Edit the card on the dashboard and choose them from the lists, grouped by device. A card added from the picker starts with the entities that already have the usual names. The overview and the technical view are two cards: set both.

**The card draws only what you define.**

| Entity | What you see |
|---|---|
| not defined | its part is not drawn. Without the alternator entities there is no alternator |
| defined, but unavailable or unknown | its part stays, with `n/a` |
| defined, but not in Home Assistant | the same, and the card lists it: a wrong name, or an entity still disabled |

- `state`, the state of the Shelly, is the only one that is always needed. Without it the card asks for it, because it cannot say anything about the hook-up.
- Current or power is enough to see whether a part is active: without the power entity, icons and lines follow the current. The missing number is not estimated.
- The 12 V loads are calculated, so they need `battery_power` and `battery_voltage`.
- **Leave out only what you really do not have.** The 12 V loads count a source that is not defined as zero.

In YAML they go under the `entities` key:

| Keys | Meaning |
|---|---|
| `state` `breaker_heat` `reason` `mode` `hook_up_limit` `return_delay` `breaker_margin` `override_duration` `hook_up_counter` `simulated_relays` | Shelly virtual components |
| `script` `charger_relay` `sockets_relay` `shelly_temperature` | script, real relays (read only), temperature |
| `charger_current` `inverter_input_current` `charger_power` `inverter_input_power` `hook_up_power` | current and power of the two channels, total power from the post |
| `inverter_output_current` `inverter_output_power` | current and power at the inverter output |
| `battery_charge` `battery_current` `battery_power` `battery_voltage` | battery: charge, current, power, voltage |
| `charger_output_current` `solar_current` `solar_power` `alternator_current` `alternator_power` | charger output, solar, alternator |
| `limit_helper` | optional, yours: a `number` to write the limit to, instead of `hook_up_limit` |
| `current_position` `saved_positions` | optional, yours: sensors with the attributes `lat` and `lon`, and `lat_s` and `lon_s`, to show the distance from the saved place |
| `alert_new_hook_up` `alert_manual_mode` `alert_limit_exceeded` `alert_override` `alert_breaker_tripped` `alert_battery_low` `alert_high_load` `alert_shelly_protection` `alert_protection_inactive` | optional, yours: a `binary_sensor` for each alert to show |

## Moving to another hook-up

**Nothing notices that you moved.** The Shelly starts again with the last limit, which may be too high for the new post. At every new hook-up, set the limit by hand and add 1 to the hook-up counter, as in [the installation guide](../../docs/installation.md).

The settings live only in the Shelly: Home Assistant keeps no copy, and they cannot be changed while the Shelly is offline.

## Alerts and position: not included for now

Earlier versions had helpers for nine alerts and for the GPS position, and two automations that noticed a new hook-up. They were removed because the card works without them and they were the hardest part to install and keep aligned. They are still [in the history](https://github.com/nos86/caravantic-grid/tree/59d6296746e01eeb9a772ef25b07b798bbda6de9/integrations/home-assistant), and may come back: [helpers and alerts](https://github.com/nos86/caravantic-grid/issues/7), [new hook-up](https://github.com/nos86/caravantic-grid/issues/15).

The card can still show them: see the last three rows of [Card entities](#card-entities).

## Testing the card

`node test/card.js` opens it in a browser with fake data, and checks that it raises no errors, reports missing entities and never commands the real relays. It needs [Playwright](https://playwright.dev/).

To try it by hand in a real Home Assistant with fake devices, use the [test bench](../../.devcontainer/README.md), also in GitHub Codespaces.
