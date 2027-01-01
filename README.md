# Caravantic Grid

Stops your camper or caravan from tripping the breaker on a low-current campsite hook-up, without you having to think about it.

## The problem

At a campsite you plug into a **hook-up post**: a mains socket protected by its own circuit breaker. In much of Europe that breaker is small. The Caravan and Motorhome Club reports [3 to 10 A at most of the overseas sites it works with](https://www.caravanclub.co.uk/overseas-holidays/useful-information/electricity-and-gas/), against an average of 16 A at its UK sites. At 230 V, 6 A is about 1,400 W: a kettle or an induction hob, plus the battery charger, is enough to exceed it.

When the breaker trips you lose power, and the post may be locked or shared.

Many campers also carry a battery and an inverter, which could take over during a short peak. Someone just has to switch at the right moment. That is what this project does:

1. it measures the current you draw from the post;
2. it estimates how close the post's breaker is to tripping;
3. it first pauses the battery charger, which can wait;
4. if that is not enough, it moves the sockets to the inverter and battery;
5. when the load drops, it goes back to the grid by itself.

It runs entirely on a **Shelly 2PM**, a small Wi-Fi module with two relays and current measurement. Home Assistant is optional.

> [!WARNING]
> **This project does not protect anything yet.** The only program available is a **dry run with simulated relays**: it measures real currents and works out what it would do, but it never moves a relay. The module that drives the real relays [is not written yet](https://github.com/nos86/caravantic-grid/issues/2).
>
> This is 230 V equipment. Have an electrician check the wiring, and in particular the neutral and the residual-current device (RCD) while running on battery. This automation does not replace any protective device.

## Why not simply switch at 6 A?

Because a 6 A breaker does not trip at 6 A. It trips on **heat**, which takes time to build up: a short peak is harmless, a long modest overload is not. Switching at every peak would wear out the relay and drain the battery for nothing. So the project keeps a running estimate of the breaker's heat. [The full explanation, with its assumptions and limits, is here](docs/thermal-model.md).

## What is in the repository

| Folder | Content | Needed |
|---|---|---|
| [`shelly/`](shelly/) | **The project**: logic, dry run, configuration, tests | always |
| [`docs/`](docs/) | Hardware, thermal model, logic, installation, results | always |
| [`integrations/home-assistant/`](integrations/home-assistant/) | Dashboard, alerts, detection of a new hook-up | optional |

`shelly/` never depends on `integrations/`. Integrations only read and write the Shelly's [virtual components](docs/installation.md#2-virtual-components).

## Where to start

1. [Hardware you need](docs/hardware.md)
2. [Why a thermal model](docs/thermal-model.md)
3. [How it decides](docs/logic.md)
4. [Installing the dry run](docs/installation.md)
5. Optional: [Home Assistant](integrations/home-assistant/README.md)

## Home Assistant card

An optional card shows the power flow and changes the settings. From the first release on, it can be installed from the Home Assistant Marketplace, or HACS on older versions, by adding this repository from its link.

![The card, with sample data. The banner says that the relays are simulated and the hook-up is not protected](integrations/home-assistant/img/overview.png)

> [!IMPORTANT]
> The card alone does nothing: it needs the script on the Shelly. For now the relays are simulated, so **the hook-up is not protected**. [What to install, and in which order](integrations/home-assistant/README.md).

## With and without Home Assistant

| Feature | Shelly only | With Home Assistant |
|---|---|---|
| Automation (simulated for now) | yes | yes, identical |
| Change the limit and settings, pause and resume | from the Shelly web page or by RPC | also from the dashboard |
| Notice that you moved to another hook-up | **no**: the previous limit stays until you change it | yes, with a GPS tracker: resets to 10 A and asks for the limit |
| Alerts (battery low, breaker tripped, protection inactive...) | **no**: only the current state and its reason | nine alerts on the dashboard |
| History | dry run only: last 15 changes and 30 minutes | yes |

The Shelly is powered by the hook-up. When the post has no power the Shelly is off, and nothing in the "Shelly only" column is available.

## Versions

Releases follow [semantic versioning](https://semver.org/). Until there is a stable version they are all `0.x.x`, and **a new minor version may be incompatible** with the one before: read its notes before updating.

The title of each pull request, in [Conventional Commits](https://www.conventionalcommits.org/) form, decides the next version:

| Title | Next version | Example |
|---|---|---|
| `fix: ...` | patch | 0.1.0 to 0.1.1 |
| `feat: ...` | minor | 0.1.1 to 0.2.0 |
| with `!`, such as `feat!: ...` | minor, never 1.0.0 | 0.2.0 to 0.3.0 |

[release-please](https://github.com/googleapis/release-please) keeps a pull request open with the next version and its notes. Merging it publishes the release. Version 1.0.0 is a deliberate choice: it needs a commit on `main` with `Release-As: 1.0.0` at the end of its message.

## Status

- [x] Logic and off-device tests
- [ ] Dry run on a real camper: in progress, [partial results](docs/dry-run.md)
- [ ] Live module that drives the relays
- [ ] Verification on a real camper with live relays

Open work is tracked in the [issues](https://github.com/nos86/caravantic-grid/issues).

## Words used here

| Word | Meaning |
|---|---|
| Hook-up, post | The campsite socket that feeds the vehicle, and its breaker |
| MCB | Miniature circuit breaker: the resettable switch that protects the post |
| K0, K1 | The two relays of the Shelly 2PM: battery charger and grid supply to the inverter |
| Island | Sockets fed by battery and inverter, disconnected from the grid |

## License

[MIT](LICENSE)
