# Test bench

A throw-away Home Assistant with fake devices, to try the card and the helpers of [`integrations/home-assistant/`](../integrations/home-assistant/) without a camper. It also has what the tests of the repository need.

## Start it

- **GitHub Codespaces**: on the repository page, Code > Codespaces > New, on the branch you want to try. This folder must be in that branch.
- **On your computer**: any [dev container tool](https://containers.dev/supporting), with Docker. Ports 8123 and 1883 must be free.

When the terminal says that Home Assistant is ready, choose **Open in Browser** in the message about port 8123, or open it from the Ports tab. User `demo`, password `demo`.

If port 8123 is missing or the page answers **502**, add port 8123 in the Ports tab, removing it first if it is there. If it answers **400**, run `node .devcontainer/setup.mjs` again.

> [!WARNING]
> The password is public. Keep the port **private**, which is the [default in Codespaces](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace), and put no real data in here.

## What to look at

| Dashboard | Content |
|---|---|
| Playground | a copy of [`dashboard.yaml`](../integrations/home-assistant/dashboard.yaml), everything defined. Editable: pencil, then the card's own pencil, opens its settings form |
| Test cases > Controls | loads, sources and settings of the [simulated Shelly](#the-simulated-shelly), and **Missing readings**, which makes the Shelly, the battery, the solar or the alternator `unknown` or `unavailable` |
| Test cases, other tabs | the card without the alternator, with a wrong name, with currents but no power, with the Shelly only, with nothing defined |

Test cases is a file, so it cannot be edited from the browser.

- **Card** changed in the repository: reload the page.
- **`cases.yaml`** changed: three-dot menu > Refresh.
- **`dashboard.yaml`** changed: delete Playground in Settings > Dashboards, then run `node .devcontainer/setup.mjs`. Your edits to Playground are lost.
- **Helpers, `fake_devices.yaml` or `configuration.yaml`** changed: restart Home Assistant from Settings. The fake values go back to the initial ones.

To start from scratch, rebuild the container after `sudo git clean -fdX .devcontainer`.

## The simulated Shelly

[`simulator.mjs`](simulator.mjs) runs the real script of [`shelly/`](../shelly/) with the configuration of `config.example.js`. To see it work, in Test cases > Controls:

1. Set **Simulation speed** to 60x, or the breaker takes minutes to heat up, as in reality. Only the script goes faster: the delays of the alerts and the history stay in real time.
2. Raise **Sockets** to 1700 W. With a 6 A limit the charger stops, then the sockets switch to battery.
3. Lower it to 100 W. After the return delay, 15 simulated minutes, the grid comes back.

Turn **Script running** off to choose the values under **Result** by hand. Turning it on again restarts the script, with the files as they are now: do this after changing `shelly/src/`. Setting **Shelly readings** to `unavailable` is like cutting the power of the post: the script restarts when they are back.

## What it does not do

- The Shelly is simulated: only the logic of the script is real, not its memory limits, Wi-Fi or timing. The load does not react to it either: as in the dry run, the real relays never move by themselves.
- The two automations are not loaded, because there is no fake GPS tracker. The position is fixed.
- The card is read from the repository. Installing it from the Marketplace is not tested.

## Tests of the repository

```sh
shelly/test.sh                  # also: script, configuration and components.json agree
node .devcontainer/check.mjs    # this test bench, the package and the card still match the script
node integrations/home-assistant/test/card.js
```
