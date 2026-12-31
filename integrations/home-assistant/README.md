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

## Installation

1. **Helpers**: copy `package/grid_battery.yaml` into your [packages](https://www.home-assistant.io/docs/configuration/packages/) and replace the entities listed at the top.
2. **Automations**: create the ones in `automations/`, replacing `device_tracker.camper_gps` with your tracker.
3. **Card**: copy `card/grid-battery-card.js` into `config/www/` and add the resource `/local/grid-battery-card.js?v=1` as a JavaScript module. Increase `v` at every change.
4. **Dashboard**: start from `dashboard.yaml` and set your own entities.
5. Enable the script `switch` and the 2PM temperature sensor in Home Assistant: they are disabled at first.

The translated dashboard, card, automations and hand-made helpers now run on the original camper, with simulated relays. Not tried there yet: a real move to another hook-up, a Home Assistant restart, and [the package, which has never been loaded](https://github.com/nos86/caravantic-grid/issues/7).

## Card entities

Set them under the `entities` key; the ones you leave out keep the defaults written in `E0` inside the card file.

| Keys | Meaning |
|---|---|
| `st` `th` `why` `mode` `L` `N` `K` `TO` `site` `relays` | Shelly virtual components |
| `setL` | limit, through the helper that also saves the position |
| `script` `k0` `k1` `temp` | script, real relays (read only), temperature |
| `i0` `i1` `w0` `w1` `gw` | current and power of the two channels, total power from the post |
| `il` `wl` | current and power at the inverter output |
| `soc` `ba` `bw` `bv` | battery: charge, current, power, voltage |
| `dc` `sa` `sw` `aa` `aw` | charger output, solar, alternator |
| `gps` `mem` | current position and saved positions |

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

`node test/card.js` opens it in a browser with fake data, and checks that it raises no errors and never commands the real relays. It needs [Playwright](https://playwright.dev/).
