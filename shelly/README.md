# Shelly

| File | What it does |
|---|---|
| `src/core.js` | The logic, one step per second. It never calls the Shelly: it receives measurements and returns the wanted commands. The live module will use the same file |
| `src/dry-run.js` | Real measurements, **simulated** relays, log. No command to the relays |
| `config.example.js` | Values of your installation. Copy it to `config.js`, which git ignores |
| `components.json` | The virtual components to create on the Shelly |
| `build.sh` | Joins the files into `dist/`, readable and minified, and stops if it finds a relay command |
| `test.sh` | Off-device tests: only `node` with `npm` and `python3` are needed |

```sh
cp config.example.js config.js   # then adapt it
./build.sh                       # creates dist/caravantic-dry-run.min.js, to paste into the Shelly
./test.sh                        # optional: ./test.sh 40 for 40 simulated days
```

## Tests

- `test/simulated-shelly.js` runs the complete script on a fake Shelly; any unexpected call fails. It also replays real consumption (`test/data/consumption.csv`).
- `test/reference_model.py` is a second implementation of the logic, in Python. `record_reference.py` saves its inputs and outputs, `compare.js` replays them on `core.js` second by second.
- `test/stress.py` counts the breaker trips on random days of the Python model. It produces the figures quoted in [the results](../docs/dry-run.md) and, with another heat at startup (`stress.py 400 0.3`) or a fixed K (`stress.py 500 0.5 1.05`), in [the thermal model page](../docs/thermal-model.md).
- `test/threshold-vs-model.js` produces the figures quoted in [the thermal model page](../docs/thermal-model.md).
