# Dry-run results

The dry run executes the real logic on real measurements, with simulated relays.

## Off the device

- **Two independent implementations agree.** `core.js` and a Python model were compared second by second on 40 simulated days: same states, commands and estimated heat, limit changes included.
- **Real consumption** of one camper (30 hours, 257 minutes of them recorded in detail): 7 switches to battery with a limit of 2 A, 7 with 4 A, 1 with 6 A, none with 10 A.
- **500 simulated days** ([`stress.py`](../shelly/test/stress.py)), with K between 1.05 and 1.17 and random loads, faults and manual actions: the simulated breaker tripped on 30 days, only one of them in AUTO. The others were in MANUAL or OVERRIDE, where the limit is not protected.

The simulated breaker uses the same [estimated thermal model](thermal-model.md): these numbers compare variants, they do not predict real trips.

## On the camper

The logs below were recorded with prototypes of the current logic, during a single day.

- **Lunch with a 4 A limit** ([log](logs/lunch.csv)): charging paused at `th` 0.80, sockets to battery at `th` 1.00 after 37 s. Recomputing it from the recorded history gives the same changes, 3 to 5 s apart.
- **Automatic return** ([log](logs/evening.csv)): exactly 900 s below the threshold. The switch that preceded it was a false alarm: the prototype assumed 78% heat at startup and did not rescale it when the limit was lowered. The current logic assumes 50% and rescales it.
- Real current during lunch: 7.36 A at most. The 2PM went from 60.9 to 65.9 °C.
- CPU load 6–7%, memory peak 15.2 KB with 15.5 KB free.

In the logs the first column counts seconds from the first row; `th_real` is the heat computed from the real currents, with the real relays always closed.

## What it does not prove

- That K1 really opens under load, and that the inverter takes over in time.
- How the Shelly reports its own protection on K1.
- That K1 returns to its last position after a power cut (`initial_state: restore_last`), not set yet.
- The temperature of the 2PM at high, continuous current.
- That the script restarts by itself after a real power cut.
- Several days in a row with stable memory and no cycle lost for more than 2 s.
