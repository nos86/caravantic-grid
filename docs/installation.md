# Installing the dry run

This installs the version with **simulated relays**: the real relays do not move and the hook-up is not protected. Home Assistant is not needed.

These steps reconstruct what was done on the original camper, where components and script were loaded through Home Assistant. The sequence below [**has not been tried on a new Shelly yet**](https://github.com/nos86/caravantic-grid/issues/4).

## 1. Prepare the script

You need `sh` and `node` with `npm`, which downloads the minifier. The tests also need `python3`.

```sh
cd shelly
cp config.example.js config.js
```

In `config.js` write the address of the EM Mini (or `null` if you have none) and the current of your battery charger. The address must not change: reserve it in your router. The EM Mini must have no password, because the script reads it without credentials. Then:

```sh
./build.sh
```

## 2. Virtual components

Virtual components are values stored in the Shelly. The script uses them to receive settings and show its state. A device can have at most 10 ([Shelly](https://shelly-api-docs.shelly.cloud/gen2/DynamicComponents/Virtual/)) and the dry run uses them all, so the 2PM must not contain others.

| Component | Meaning | Written by |
|---|---|---|
| `number:200` | L, rating of the hook-up | you |
| `number:201` | N, return delay | you |
| `number:202` | K, breaker margin | you |
| `number:203` | T_OVR, override duration | you |
| `number:204` | th, estimated breaker heat | script |
| `number:205` | hook-up counter: when it changes, `th` is reset | you |
| `enum:200` | mode: AUTO, OVERRIDE, MANUAL | you and the script |
| `enum:201` | state: START, FULL, NOCH, ISL, MAN | script |
| `enum:202` | closed simulated relays, dry run only | you and the script |
| `text:200` | reason for the last change | script |

The ids matter. To create them all (needs `jq`; use the address of your 2PM):

```sh
SHELLY=192.0.2.20
jq -c '.[]' components.json | while read -r p; do
  curl -s -d "{\"id\":1,\"method\":\"Virtual.Add\",\"params\":$p}" "http://$SHELLY/rpc"; echo
done
```

Then put them in a group on the Shelly web page: only grouped components appear on its home page, where you can change their values ([Shelly guide](https://www.shelly.com/blogs/documentation/shelly-1-gen4-web-interface-guide), written for the Shelly 1 Gen4).

Shelly's general page mentions only Gen3 and Gen2 Pro devices, while [the 2PM Gen4 page](https://shelly-api-docs.shelly.cloud/gen2/Devices/Gen4/Shelly2PMG4/) lists virtual components. They work on the original camper (2PM Gen4, firmware 2.2.1).

## 3. Load the script

On the 2PM web page open **Scripts**, create a script, paste `dist/caravantic-dry-run.min.js`, save and start it. **Run on startup** restarts it after a power cut: without it, the script stays off every time you unplug.

To check: `http://<2PM address>/script/<id>/log` must start with `# DRY RUN, no relay is commanded`.

## 4. Daily use

| To | Do this |
|---|---|
| Arrive at a hook-up | set L to the rating written on the post's breaker, and add 1 to the hook-up counter |
| Pause the automation | mode = MANUAL |
| Resume it | mode = AUTO |
| See the last 15 changes | `/script/<id>/log` |
| See the last 30 minutes | `/script/<id>/min` |

The same values can be set by RPC: `http://<2PM address>/rpc/Number.Set?id=200&value=6`.

Anyone on the same Wi-Fi can change the settings: secure the network, or set a password on the 2PM.

## Limits without Home Assistant

- Nothing notices that the hook-up has changed: **the previous limit stays**, and it may be too high.
- There is no alert if the script stops, the battery runs low or the post's breaker trips.
- The log is lost at every power cut, except for the last 8 changes.
