# Hardware you need

```mermaid
flowchart LR
  P["Campsite post<br/>with breaker"] --> S["Shelly 2PM"]
  S -- "K0 (switch:0)" --> C["Battery charger"]
  S -- "K1 (switch:1)" --> I["Inverter<br/>with grid input"]
  C --> B[("Battery")]
  B --> I
  I --> E["Shelly EM Mini<br/>(optional)"]
  E --> O["230 V sockets"]
```

This shows how energy flows. It is not a wiring diagram: neutral, earth, breakers and RCD are left out.

| Part | Role | Notes |
|---|---|---|
| Shelly 2PM Gen4 | Measures and switches the charger (K0) and the grid supply to the inverter (K1); runs the script | Powered by the post: no grid, no Shelly |
| Inverter with a grid input | Feeds the sockets from the battery when K1 opens | **Required**: it must pass the grid through, and switch to battery by itself when the grid disappears |
| Mains battery charger | A load that can be paused | Measure its current and [store it in the Shelly](installation.md#3-describe-your-installation) |
| Shelly EM Mini Gen4 | Measures the socket load at the inverter output | Optional. While on battery it is the only way to know that the load has dropped. Without it, the grid comes back after one hour |

Tested on a single camper, with a 2PM Gen4 and an EM Mini Gen4. Other Shelly models with scripts and virtual components might work but have not been tried.

## Limits you should know

- The 2PM Gen4 is rated 10 A per channel and 16 A in total, with an ambient temperature up to 40 °C ([Shelly](https://us.shelly.com/blogs/documentation/shelly-2pm-gen4)). In the dry run it reached 65.9 °C inside after 20 minutes at 6.8 A. Its behaviour at higher loads is **still to be verified**.
- With the limit set to 10 A, a 4 or 6 A post is not protected.
- In MANUAL and OVERRIDE, with K1 closed, the limit is not protected.
- RCD and neutral connection while running on battery have **never been verified**: ask an electrician.
