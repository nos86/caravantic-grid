# Home Assistant (optional)

Adds a dashboard, nine alerts and the detection of a new hook-up to [`shelly/`](../../shelly/). The automation runs in the Shelly: if Home Assistant stops, it carries on with the last settings.

> [!WARNING]
> The relays are **simulated** here too: tapping them in the diagram moves only the simulated ones, and the hook-up is not protected.

![Overview, with sample data](img/overview.png)

## Requirements

- [`shelly/` installed](../../docs/installation.md), with its virtual components, and the [Shelly integration](https://www.home-assistant.io/integrations/shelly/). Its page mentions virtual components only for Gen2 Pro and Gen3; on the original camper they also work with a 2PM Gen4.
- The Shelly 2PM named **AC Grid** in Home Assistant and the script named **dry-run**: the files use `*.ac_grid_*` entities. Entity names also depend on your language, so check them.
- An MQTT broker, which keeps the positions across restarts.
- A `device_tracker` with GPS on board, only to detect a new hook-up.

## What the Marketplace installs, and what it does not

The Marketplace is the community store built into Home Assistant since 2026.11. It [replaces HACS](https://hacs.xyz/docs/marketplace/).

| Part | Installed by the Marketplace or HACS |
|---|---|
| Card and its dashboard resource, with updates | yes |
| Shelly script and virtual components | no, see [the installation guide](../../docs/installation.md) |
| Helpers, including the nine alerts | no, step 1 |
| Automations | no, step 2 |
| Dashboard with your own entities | no, step 4 |

Releases cover the whole project, so a card update may contain only changes to the Shelly script. **Updating the card never updates the script on the Shelly.**

## Installation

1. **Helpers**: copy `package/grid_battery.yaml` into your [packages](https://www.home-assistant.io/docs/configuration/packages/) and replace the entities listed at the top.
2. **Automations**: create the ones in `automations/`, replacing `device_tracker.camper_gps` with your tracker.
3. **Card**, from the first published [release](https://github.com/nos86/caravantic-grid/releases) on:
   - **Home Assistant 2026.11 or later**: Settings > Marketplace > Add from link, then `https://github.com/nos86/caravantic-grid`. It asks you to [connect a GitHub account](https://www.home-assistant.io/blog/2026/11/04/release-202611/).
   - **Earlier versions with HACS**: [add a custom repository](https://hacs.xyz/docs/faq/custom_repositories/) with the same address, type Dashboard.
   - **By hand**: copy `card/grid-battery-card.js` into `config/www/` and add the resource `/local/grid-battery-card.js?v=1` as a JavaScript module. Increase `v` at every change.

   If your dashboard resources are in YAML, add the resource yourself: the install dialog shows the address.
4. **Dashboard**: start from `dashboard.yaml`, or add the card from the card picker, then [choose your entities](#card-entities) in its settings.
5. Enable the script `switch` and the 2PM temperature sensor in Home Assistant: they are disabled at first.

The translated dashboard, card, automations and hand-made helpers now run on the original camper, with simulated relays. Not tried there yet: a real move to another hook-up, a Home Assistant restart, and [the package, which has never been loaded](https://github.com/nos86/caravantic-grid/issues/7).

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
| `limit_helper` | limit, through the helper that also saves the position. If not defined, the card writes to `hook_up_limit`, and the position is not saved |
| `script` `charger_relay` `sockets_relay` `shelly_temperature` | script, real relays (read only), temperature |
| `charger_current` `inverter_input_current` `charger_power` `inverter_input_power` `hook_up_power` | current and power of the two channels, total power from the post |
| `inverter_output_current` `inverter_output_power` | current and power at the inverter output |
| `battery_charge` `battery_current` `battery_power` `battery_voltage` | battery: charge, current, power, voltage |
| `charger_output_current` `solar_current` `solar_power` `alternator_current` `alternator_power` | charger output, solar, alternator |
| `current_position` `saved_positions` | current position and saved positions |
| `alert_new_hook_up` `alert_manual_mode` `alert_limit_exceeded` `alert_override` `alert_breaker_tripped` `alert_battery_low` `alert_high_load` `alert_shelly_protection` `alert_protection_inactive` | the nine [alerts](#alerts), in order |

## How it detects a new hook-up

```mermaid
flowchart TD
  A["Shelly back online"] --> B{"GPS position known?"}
  B -- no --> Z["Change nothing"]
  B -- yes --> C{"More than 1 km from the last site,<br/>or no site saved yet?"}
  C -- no --> Z
  C -- yes --> D{"Limit chosen<br/>somewhere else?"}
  D -- yes --> E["Set the limit to 10 A"]
  D -- "no, or not known" --> F["Increase the hook-up counter"]
  E --> F
  F --> G["The Shelly resets the breaker heat"]
  F --> H["Save the new site"]
```

"Somewhere else" means that the limit was last chosen more than 1 km away. On a new installation nobody knows where it was chosen, so it is kept: it may be a low limit already set on the Shelly. In both cases alert 1 stays on until you choose. With the limit at 10 A, a 4 or 6 A post is not protected: 10 A is the maximum of the Shelly, not a safe guess.

If the GPS was off while you were moving, the change is not seen. Without any known position the limit stays as it was and alert 1 stays on.

The settings live only in the Shelly: Home Assistant keeps no copy, and they cannot be changed while the Shelly is offline.

## Alerts

| N | Turns on when |
|---|---|
| 1 | new hook-up, limit to be chosen |
| 2 | MANUAL mode: the limit is not protected |
| 3 | limit exceeded, sockets on battery |
| 4 | OVERRIDE: automation paused |
| 5 | Shelly offline for 2 minutes with `th` at 0.8 or more: the post's breaker may have tripped |
| 6 | no grid and battery at 20% or less |
| 7 | no grid and more than 1900 W from the inverter for 10 s (chosen for a 2000 W inverter) |
| 8 | the Shelly opened K1 for its own protection |
| 9 | script stopped, or starting for more than 2 minutes |

Only alerts 1 and 4 are documented as seen on the original camper.

## Testing the card

`node test/card.js` opens it in a browser with fake data, and checks that it raises no errors, reports missing entities and never commands the real relays. It needs [Playwright](https://playwright.dev/).

To try it by hand in a real Home Assistant with fake devices, use the [test bench](../../.devcontainer/README.md), also in GitHub Codespaces.
