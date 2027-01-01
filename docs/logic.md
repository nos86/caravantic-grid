# How it decides

This describes v1, that is [`shelly/src/core.js`](../shelly/src/core.js). If the two differ, the code is right. Read [why a thermal model](thermal-model.md) first: `th` is the estimated heat of the breaker on the post.

## State machine

```mermaid
stateDiagram-v2
  state "START: reading settings" as START
  state "MAN: manual or override" as MAN
  state "AUTO" as AUTO {
    state k1 <<choice>>
    state "ONLINE: sockets on grid" as ONLINE {
      state k0 <<choice>>
      state "FULL: charging" as FULL
      state "NOCH: charging paused" as NOCH
      [*] --> k0
      k0 --> FULL: K0 closed
      k0 --> NOCH: K0 open
      FULL --> NOCH: th ≥ 0.8
      NOCH --> FULL: I1 + I_CHG ≤ Lr for 60 s
    }
    state "ISL: sockets on battery" as ISL
    [*] --> k1
    k1 --> ONLINE: K1 closed
    k1 --> ISL: K1 open
    ONLINE --> ISL: th ≥ 1, or Shelly protection on K1
    ISL --> ONLINE: IL ≤ Lr for N minutes
  }
  [*] --> START
  START --> AUTO: mode is not MANUAL
  START --> MAN: mode is MANUAL
  AUTO --> MAN: mode changed, or relay moved by hand
  MAN --> AUTO: mode set to AUTO, or override expired
```

Not drawn, to keep it readable:

- `ISL` also returns to `ONLINE` after one hour in which the EM Mini was silent or showed a load below Lr, and immediately when the limit is **raised**.
- A new limit also restarts `ONLINE`. Lowering the limit in `ISL` does not: the sockets stay on battery and the count of N minutes starts again.
- A relay counts as moved by hand when it differs from the command for 2 s.

| State | K0, battery charger | K1, grid to sockets |
|---|---|---|
| `FULL` | closed | closed |
| `NOCH` | open | closed |
| `ISL` | closed after 3 s, ready for the return | open |
| `MAN` | as you leave it | as you leave it |

## Measurements

| Name | Meaning | From |
|---|---|---|
| I0, I1 | current through K0 and K1; their sum is what the post supplies | Shelly 2PM |
| IL | socket load at the inverter output; valid if less than 30 s old | EM Mini |
| Lr | √0.7 · K · L, the load below which it is safe to return. At this constant current `th` settles at 0.7, below the 0.8 that pauses the charger | computed |

With L = 6 A and K = 1.13, Lr is 5.67 A.

## Settings

| Name | Meaning | Default | Range |
|---|---|---|---|
| L | rating of the breaker on the post, A | 10 | 2–10 |
| K | how much of the breaker's tolerance to use | 1.13 | 1.05–1.17 |
| N | minutes below Lr before returning to the grid | 15 | 11–60 |
| T_OVR | how long an override lasts, minutes | 120 | 15–480 |

## Manual control

- **OVERRIDE** starts when you move a relay by hand. It ends after T_OVR minutes or when you choose AUTO, and does not survive a restart.
- **MANUAL** lasts until you choose AUTO, even across a restart.

In both, the hook-up limit is not protected while K1 is closed.

## Design choices

- **The logic lives in the Shelly**, so it keeps working if Wi-Fi or Home Assistant fail.
- **The charger goes first.** The battery can wait, the sockets cannot.
- **N is never below 11 minutes**, so that cooking does not make K1 cycle.
- **After power-up the breaker is assumed to be at 50% heat**, because its history is unknown. If the limit is lowered, that assumed part is rescaled to the new limit while the measured part is kept.
- **A new hook-up needs no signal.** Moving to another post turns the Shelly off, so it starts again from 50%. The new breaker may already be hot from the previous user.
- **A low battery or a high inverter load do not stop the automation.** They are only alerts, because there is no better option to switch to.
