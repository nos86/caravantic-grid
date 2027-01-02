# Installing the dry run

This installs the version with **simulated relays**: the real relays do not move and the hook-up is not protected. Home Assistant is not needed.

These steps reconstruct what was done on the original camper, where components and script were loaded through Home Assistant. The sequence below [**has not been tried on a new Shelly yet**](https://github.com/nos86/caravantic-grid/issues/4).

## 1. Get the files

Take `caravantic-dry-run.min.js` from the latest [release](https://github.com/nos86/caravantic-grid/releases). If there is none yet, [build it](../shelly/README.md). Take also [`components.json`](../shelly/components.json), for the next step.

## 2. Virtual components

Virtual components are values stored in the Shelly. The script uses them to receive settings and show its state. A device can have at most 10 ([Shelly](https://shelly-api-docs.shelly.cloud/gen2/DynamicComponents/Virtual/)) and the dry run uses 9, so the 2PM may contain one other at most.

| Component | Meaning | Written by |
|---|---|---|
| `number:200` | L, rating of the hook-up | you |
| `number:201` | N, return delay | you |
| `number:202` | K, breaker margin | you |
| `number:203` | T_OVR, override duration | you |
| `number:204` | th, estimated breaker heat | script |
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

## 3. Describe your installation

Two values are stored in the Shelly [KVS](https://shelly-api-docs.shelly.cloud/gen2/ComponentsAndServices/KVS), its memory for scripts. You write them once: updating the script does not touch them.

| Key | Value |
|---|---|
| `caravantic-em-mini` | address of the EM Mini, such as `192.0.2.10`, or `none` if you have none |
| `caravantic-charger-amps` | A drawn by the battery charger at full power, with a decimal point: measure yours |

```sh
SHELLY=192.0.2.20
set_kvs() { curl -s -d "{\"id\":1,\"method\":\"KVS.Set\",\"params\":{\"key\":\"$1\",\"value\":$2}}" "http://$SHELLY/rpc"; echo; }
set_kvs caravantic-em-mini '"192.0.2.10"'
set_kvs caravantic-charger-amps 1.45
```

The address must not change: reserve it in your router. The EM Mini must have no password, because the script reads it without credentials. Without an EM Mini, after a switch to battery the grid comes back only after one hour, blindly.

The script reads them when it starts: restart it after a change. If one is missing or wrong it still runs, as if there were no EM Mini and with a charger of 1.45 A, and says so in its log and on the Home Assistant card.

## 4. Load the script

On the 2PM web page open **Scripts**, create a script, paste `caravantic-dry-run.min.js`, save and start it. **Run on startup** restarts it after a power cut: without it, the script stays off every time you unplug.

To check: `http://<2PM address>/script/<id>/log` must start with `# DRY RUN, no relay is commanded`. The same line ends with the version, and the next one must not say `MISSING IN THE KVS`.

**To update**, stop the script, replace its text with the one of the new release and start it again. Only the script writes the key `caravantic-script`, which tells the card its version.

## 5. Daily use

| To | Do this |
|---|---|
| Arrive at a hook-up | set L to the rating written on the post's breaker |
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
