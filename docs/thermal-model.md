# Why a thermal model of the breaker

## What the breaker on the post actually does

The post is protected by a miniature circuit breaker (MCB), marked with a letter and a number such as **C6**: type C, rated current In = 6 A. It has two independent ways to trip:

- **Magnetic**, for short circuits. A coil opens the contacts almost instantly. For type C this happens somewhere between 5 and 10 times In ([ABB, comparison of tripping characteristics](https://library.e.abb.com/public/114371fcc8e0456096db42d614bead67/2CDC400002D0201_view.pdf)).
- **Thermal**, for overloads. The current heats a [bimetal strip, which bends as it warms up and finally releases the latch](https://library.e.abb.com/public/524e819dea1746ef847ad2bc7549c897/9AKK108470A6718_Converting%20from%20Fuses%20to%20MCBs%20Tech%20Guide_DGT.pdf). [The higher the current, the sooner it trips](https://library.e.abb.com/public/6ef5f770b9c4458992e8b410087a4803/1SXP403001C0204.pdf).

Cooking, heating and charging in a camper are overloads, so the **thermal** part is the one that matters. The standard for household breakers, IEC 60898-1, defines it by only two points ([Schneider Electric](https://www.se.com/au/en/faqs/FA369327/)):

| Current | Requirement | On a C6 |
|---|---|---|
| 1.13 × In | must **not** trip within 1 hour | 6.8 A |
| 1.45 × In | **must** trip within 1 hour | 8.7 A |

In between, two breakers of the same type may behave differently and both be compliant. So "6 A" is neither the current at which the breaker trips nor a limit you must never exceed.

## Why a plain current threshold is a poor choice

The obvious rule is "above 6 A, switch to battery". It fails in both directions:

- **It reacts to harmless peaks.** A microwave or a hob cycles on and off. Each peak above 6 A would open the relay, although the breaker barely warms up. Every unnecessary switch wears the relay, uses the battery and interrupts the supply for a moment.
- **Adding a delay does not fix it.** "Above 6 A for 30 seconds" forgets everything at each pause. Ten bursts of 25 seconds with short gaps never satisfy it, yet the heat adds up. And one delay cannot suit both a small and a large overload: the right waiting time depends on the current.

What decides the trip is accumulated heat, so that is what the project estimates. The estimate remembers recent overloads, forgives short peaks, and reacts quickly to large currents.

On 30 hours of real consumption recorded in a camper, with the same return rules in both cases ([`threshold-vs-model.js`](../shelly/test/threshold-vs-model.js)):

| Limit | Plain threshold: switches to battery | Time on battery | Thermal model: switches | Time on battery |
|---|---|---|---|---|
| 4 A | 7 | 342 min | 7 | 307 min |
| 6 A | 4 | 110 min | 1 | 19 min |
| 10 A | 0 | 0 min | 0 | 0 min |

This is one camper over 30 hours: it shows the mechanism, it is not a statistic. The comparison counts switches; it does not prove that a real breaker would have held. With a 4 A limit the switches are as many as with the threshold: only the time on battery is shorter.

## The model

Heat produced in a conductor grows with the **square** of the current, so the input is u = (I0 + I1)², the square of the total current drawn from the post.

A breaker has parts that warm up at different speeds. A single time constant could not fit both the fast reaction to large currents and the slow one to small overloads, so the model adds three terms. At each second, every term moves towards u:

$$x_j \leftarrow x_j + (u - x_j)\left(1 - e^{-1/\tau_j}\right) \qquad th = \frac{0.18\,x_1 + 0.38\,x_2 + 0.44\,x_3}{(K \cdot L)^2}$$

| Term | Weight | Time constant when cooling | When heating |
|---|---|---|---|
| fast | 0.18 | 5.6 s | 2.8 s |
| medium | 0.38 | 57 s | 28.5 s |
| slow | 0.44 | 870 s | 435 s |

Heating is deliberately twice as fast as cooling, to err on the side of caution.

`th` is the estimated heat as a fraction of the point where the project acts: at **0.8** it pauses the charger, at **1** it moves the sockets to battery. `L` is the rating of the post, in ampere. `K` says how much of the breaker's tolerance to use: 1.13 is the current that a compliant breaker must carry for one hour, and the default 1.05 stays below it. At a constant current of exactly K · L, `th` approaches 1 without exceeding it.

How long the model waits, for a constant current:

| Current / L | From cold: charger paused | From cold: to battery | From 50% heat: to battery |
|---|---|---|---|
| 1.00 | 573 s | never | never |
| 1.13 | 156 s | 509 s | 264 s |
| 1.25 | 58 s | 176 s | 51 s |
| 1.45 | 24 s | 45 s | 16 s |
| 2.00 | 6 s | 9 s | 4 s |
| 3.00 | 2 s | 3 s | 1 s |

**Why the default is not 1.13.** With K = 1.13, a steady load of about 1.13 × L can keep the breaker at 99% of its limit without reaching 100%. One more load can then trip it within a second, before the script can react. A lower K keeps some margin. On the same 500 simulated days, with a simulated breaker that tolerates nothing above 1.13 × L ([`stress.py`](../shelly/test/stress.py)):

| K | Days with a trip in AUTO | Switches to battery |
|---|---|---|
| 1.05 (default) | 0 | 914 |
| 1.13 | 2 | 852 |
| 1.17 | 6 | 813 |

The price is more battery: on the 30 real hours above, with a 4 A limit, 307 minutes instead of 227.

A real breaker is usually slower. As a comparison, ABB describes a 10 A breaker carrying 30 A as tripping [between about two seconds and one minute](https://library.e.abb.com/public/6ef5f770b9c4458992e8b410087a4803/1SXP403001C0204.pdf) (a breaker for the North American market). The model aims at the early end of such ranges.

## Assumptions, and where they can fail

- **The weights and time constants are estimates**, fitted by eye to a published type C curve. They have never been checked against a measured breaker. They are good for comparing strategies, **not for predicting when a given breaker will trip**.
- **You must enter the right rating.** The Shelly cannot read it. With L = 10 A on a 6 A post there is no protection.
- **The post is assumed to feed only you.** If the breaker is shared with another pitch, its heat cannot be seen.
- **The starting heat is unknown.** After power-up the model assumes 50%. In 400 simulated days with a breaker already at 78%, it tripped in AUTO on 1 day with this value, 1 with 30% and 4 with 0% ([`stress.py`](../shelly/test/stress.py)).
- **Ambient heat is not measured.** A breaker trips earlier when it is hot or [packed next to others that are loaded](https://library.e.abb.com/public/6ef5f770b9c4458992e8b410087a4803/1SXP403001C0204.pdf). On a post in full sun, enter a lower limit.
- **Old or worn breakers** may not follow the standard any more.
- **Short circuits and inrush currents are out of scope**: the magnetic part acts far faster than a script that runs once per second.
