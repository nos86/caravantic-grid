# Test bench

A throw-away Home Assistant with fake devices, to try the card and the helpers of [`integrations/home-assistant/`](../integrations/home-assistant/) without a camper. It also has what the tests of the repository need.

## Start it

- **GitHub Codespaces**: on the repository page, Code > Codespaces > New, on the branch you want to try. This folder must be in that branch.
- **On your computer**: any [dev container tool](https://containers.dev/supporting), with Docker.

When the terminal says that Home Assistant is ready, open port **8123** from the Ports tab. User `demo`, password `demo`.

If the page answers **502**, remove port 8123 in the Ports tab and add it again. If it answers **400**, run `node .devcontainer/setup.mjs` again.

> [!WARNING]
> The password is public. Keep the port **private**, which is the [default in Codespaces](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace), and put no real data in here.

## What to look at

| Dashboard | Content |
|---|---|
| Example dashboard | [`dashboard.yaml`](../integrations/home-assistant/dashboard.yaml) as it is in the repository: everything defined |
| Playground | the same card, but editable: pencil, then the card's own pencil, opens its settings form |
| Test cases > Controls | values of the fake devices, and **Missing readings**, which makes the Shelly, the battery, the solar or the alternator `unknown` or `unavailable` |
| Test cases, other tabs | the card without the alternator, with a wrong name, with the Shelly only, with nothing defined |

Example dashboard and Test cases are files, so they cannot be edited from the browser.

- **Card** changed in the repository: reload the page.
- **Example dashboard or `cases.yaml`** changed: three-dot menu > Refresh.
- **Helpers, `fake_devices.yaml` or `configuration.yaml`** changed: restart Home Assistant from Settings. The fake values go back to the initial ones.

To start from scratch, rebuild the container after `sudo git clean -fdX .devcontainer`.

## What it does not do

- The Shelly script does not run here: the state is the one you choose in Controls, and it does not react to the load.
- The two automations are not loaded, because there is no fake GPS tracker. The position is fixed.
- The card is read from the repository. Installing it from the Marketplace is not tested.

## Tests of the repository

```sh
shelly/test.sh
node integrations/home-assistant/test/card.js
```
