// Home Assistant card "grid-battery-card".
// Optional: the automation runs in the Shelly without Home Assistant.
//
// DRY RUN: the card never commands the real relays. Tapping a relay in the diagram moves only the SIMULATED one.
//
// Contents
//   1. Entities and settings form
//   2. Limits and options, the same as in shelly/components.json
//   3. Diagram: nodes, lines, icons
//   4. Style and page
//   5. Small helpers
//   6. FlowAnimation: the pulses that run along the lines
//   7. CardView: everything that is on screen for one configuration
//   8. GridBatteryCard: the element that Home Assistant creates

// ---------------------------------------------------------------- 1. Entities and settings form

// Keys of `entities:` in the card configuration, with the usual entity names.
// A card added from the picker starts with the ones that exist. What each key means is in SETTINGS_GROUPS.
// An entity that is not in the configuration is not installed: its part of the card is not drawn.
const USUAL_ENTITIES = {
  // Shelly: state and settings
  state: 'sensor.ac_grid_state',
  breaker_heat: 'sensor.ac_grid_breaker_heat',
  reason: 'sensor.ac_grid_reason',
  mode: 'select.ac_grid_mode',
  hook_up_limit: 'number.ac_grid_hook_up_limit',
  return_delay: 'number.ac_grid_return_delay',
  breaker_margin: 'number.ac_grid_breaker_margin',
  override_duration: 'number.ac_grid_override_duration',
  script: 'switch.ac_grid_dry_run',
  simulated_relays: 'select.ac_grid_simulated_relays',
  // Shelly: relays and measurements
  charger_relay: 'switch.battery_charger',
  sockets_relay: 'switch.inverter_input',
  charger_current: 'sensor.battery_charger_current',
  inverter_input_current: 'sensor.inverter_input_current',
  charger_power: 'sensor.battery_charger_power',
  inverter_input_power: 'sensor.inverter_input_power',
  hook_up_power: 'sensor.grid_power',
  // Inverter, temperature, charger output
  inverter_output_current: 'sensor.inverter_output_current',
  inverter_output_power: 'sensor.inverter_output_power',
  shelly_temperature: 'sensor.shelly_2pm_temperature',
  charger_output_current: 'sensor.battery_charger_dc_current',
  // Solar, alternator, battery
  solar_current: 'sensor.solar_current',
  solar_power: 'sensor.solar_power',
  alternator_current: 'sensor.alternator_current',
  alternator_power: 'sensor.alternator_power',
  battery_current: 'sensor.battery_current',
  battery_power: 'sensor.battery_power',
  battery_voltage: 'sensor.battery_voltage',
  battery_charge: 'sensor.battery_soc',
};

// Settings form of the card. Each entity is [key, domain, label].
// The domains are the ones the card can read or command.
const SETTINGS_GROUPS = [
  {
    title: 'Shelly: state and settings',
    icon: 'mdi:chip',
    expanded: true,
    entities: [
      ['state', 'sensor', 'State'],
      ['breaker_heat', 'sensor', 'Estimated breaker heat'],
      ['reason', 'sensor', 'Reason for the state'],
      ['mode', 'select', 'Mode'],
      ['hook_up_limit', 'number', 'Hook-up limit'],
      ['return_delay', 'number', 'Return delay'],
      ['breaker_margin', 'number', 'Breaker margin'],
      ['override_duration', 'number', 'Override duration'],
      ['script', 'switch', 'Script running'],
      ['simulated_relays', 'select', 'Simulated relays'],
    ],
  },
  {
    title: 'Shelly: relays and measurements',
    icon: 'mdi:electric-switch',
    expanded: false,
    entities: [
      ['charger_relay', 'switch', 'Real relay K0, battery charger (only read)'],
      ['sockets_relay', 'switch', 'Real relay K1, grid to sockets (only read)'],
      ['charger_current', 'sensor', 'Charger current'],
      ['charger_power', 'sensor', 'Charger power'],
      ['inverter_input_current', 'sensor', 'Inverter input current'],
      ['inverter_input_power', 'sensor', 'Inverter input power'],
      ['hook_up_power', 'sensor', 'Total power from the hook-up'],
      ['shelly_temperature', 'sensor', 'Shelly temperature'],
    ],
  },
  {
    title: 'Inverter and battery',
    icon: 'mdi:battery',
    expanded: false,
    entities: [
      ['inverter_output_current', 'sensor', 'Inverter output current'],
      ['inverter_output_power', 'sensor', 'Inverter output power'],
      ['battery_charge', 'sensor', 'Battery charge'],
      ['battery_current', 'sensor', 'Battery current'],
      ['battery_power', 'sensor', 'Battery power'],
      ['battery_voltage', 'sensor', 'Battery voltage'],
      ['charger_output_current', 'sensor', 'Charger output current (DC)'],
    ],
  },
  {
    title: 'Solar and alternator',
    icon: 'mdi:solar-power',
    expanded: false,
    entities: [
      ['solar_current', 'sensor', 'Solar current'],
      ['solar_power', 'sensor', 'Solar power'],
      ['alternator_current', 'sensor', 'Alternator current'],
      ['alternator_power', 'sensor', 'Alternator power'],
    ],
  },
];

const SETTINGS_LABELS = {
  view: 'View',
  high_load_power: 'High load alert above (empty: no alert)',
  high_load_delay: 'High load alert after (empty: 10 s)',
};
for (const group of SETTINGS_GROUPS) {
  for (const [key, , label] of group.entities) SETTINGS_LABELS[key] = label;
}

// ---------------------------------------------------------------- 2. Limits and options

// .devcontainer/check.mjs compares these with shelly/components.json.

// Options of the simulated relays. The index is a bit mask: 1 = K0 closed, 2 = K1 closed.
const SIMULATED_RELAYS = ['NONE', 'K0', 'K1', 'K0+K1'];

// Values written by "Restore defaults"
const DEFAULT_SETTINGS = { breaker_margin: 1.05, return_delay: 15, override_duration: 120 };

// Settings changed with the - and + buttons, in minutes
const STEPPERS = {
  return_delay: { id: 'delay', step: 1, min: 11, max: 60 },
  override_duration: { id: 'duration', step: 15, min: 15, max: 480 },
};

const LIMIT_CHOICES = [4, 6, 10]; // A
const SHELLY_MAXIMUM = 10; // A

const STATE_NAMES = {
  START: 'Start-up',
  FULL: 'FULL GRID',
  NOCH: 'NO CHARGING',
  ISL: 'ISLAND',
  MAN: 'MANUAL / OVERRIDE',
};

// Reasons written by the script that say why the sockets went to battery.
// The others, such as "startup", only say that the grid relay was already open.
const ISLAND_CAUSES = {
  'th 100%': 'limit exceeded',
  'limit lowered': 'limit lowered meanwhile',
  'Shelly protection': 'Shelly protection',
};

// Rough figures, used only where there is no measurement
const GRID_VOLTAGE = 230;
const BATTERY_VOLTAGE = 13.4;
const INVERTER_EFFICIENCY = 0.9;

// Alerts
const BATTERY_LOW = 20; // %
const HIGH_LOAD_DELAY = 10; // seconds, unless the configuration has high_load_delay
const OFFLINE_DELAY = 120; // seconds
const START_DELAY = 120; // seconds

const VERSION = 'dev'; // release/build.sh writes the version of the release
// Oldest script that works with this card. Raise it when the card needs something new from the script.
const MINIMUM_SCRIPT = '0.1.0';
const SCRIPT_KEY = 'caravantic-script'; // in the Shelly KVS, written by the script: see shelly/src/dry-run.js
const SCRIPT_RETRY = 5 * 60 * 1000; // ms, while something is wrong
const SCRIPT_START = 5 * 1000; // ms, the time to write its version
const HOT_BREAKER = 0.8; // the heat at which charging stops
const HOUR = 60 * 60 * 1000; // ms
const LAST_HEAT_PERIODS = [HOUR, 24 * HOUR, 240 * HOUR]; // by default Home Assistant keeps 10 days

const HISTORY_DURATION = 2 * 60 * 60 * 1000; // ms
const HISTORY_POINTS = 240;
const HISTORY_REFRESH = 60 * 1000; // ms

// ---------------------------------------------------------------- 3. Diagram: nodes, lines, icons

const DIAGRAM_WIDTH = 412;
const DIAGRAM_HEIGHT = 578;

// x, y: centre of the icon. labels: where the texts go, 'above', 'below' or 'side' (below, to the right of the line).
// sensors: what opens when the icon, the value and the detail are tapped. The 12 V loads are computed: no sensor.
const NODES = {
  hookUp: {
    name: 'Hook-up',
    x: 52,
    y: 108,
    labels: 'above',
    sensors: { icon: 'hook_up_power', detail: 'hook_up_power' },
  },
  solar: {
    name: 'Solar',
    x: 195,
    y: 108,
    labels: 'above',
    sensors: { icon: 'solar_current', value: 'solar_current', detail: 'solar_power' },
  },
  alternator: {
    name: 'Alternator',
    x: 338,
    y: 108,
    labels: 'above',
    sensors: { icon: 'alternator_current', value: 'alternator_current', detail: 'alternator_power' },
  },
  inverter: {
    name: 'Inverter',
    x: 52,
    y: 299,
    labels: 'side',
    sensors: {
      icon: 'inverter_output_current',
      value: 'inverter_output_current',
      detail: 'inverter_output_power',
    },
  },
  charger: {
    name: 'Charger',
    x: 178,
    y: 299,
    labels: 'below',
    sensors: { icon: 'charger_current', value: 'charger_current', detail: 'charger_power' },
  },
  battery: {
    name: 'Battery',
    x: 300,
    y: 299,
    labels: 'side',
    sensors: { icon: 'battery_charge', value: 'battery_current', detail: 'battery_power' },
  },
  sockets: {
    name: '230 V sockets',
    x: 52,
    y: 478,
    labels: 'belowLarge',
    sensors: {
      icon: 'inverter_output_current',
      value: 'inverter_output_current',
      detail: 'inverter_output_power',
    },
  },
  loads: {
    name: '12 V loads',
    x: 300,
    y: 478,
    labels: 'belowLarge',
    sensors: {},
  },
};

// Position of the name from the centre of the icon. Value and detail follow below it.
const LABEL_POSITIONS = {
  above: { dx: 0, dy: -88, className: '' },
  side: { dx: 22, dy: 54, className: 'start' },
  below: { dx: 0, dy: 54, className: '' },
  belowLarge: { dx: 0, dy: 56, className: '' },
};

// Lines between the nodes. source: the color of the pulses, see --flow-* in the style.
const LINES = {
  gridToInverter: {
    from: 'hookUp',
    to: 'inverter',
    source: 'grid',
    points: [
      [44, 150],
      [44, 262],
    ],
  },
  gridToCharger: {
    from: 'hookUp',
    to: 'charger',
    source: 'grid',
    points: [
      [64, 150],
      [64, 206],
      [178, 206],
      [178, 262],
    ],
  },
  chargerToBattery: {
    from: 'charger',
    to: 'battery',
    source: 'grid',
    points: [
      [217, 299],
      [261, 299],
    ],
  },
  batteryToInverter: {
    from: 'battery',
    to: 'inverter',
    source: 'battery',
    points: [
      [290, 340],
      [290, 404],
      [64, 404],
      [64, 336],
    ],
  },
  inverterToSockets: {
    from: 'inverter',
    to: 'sockets',
    source: 'grid', // or battery, see updateFlows
    points: [
      [44, 336],
      [44, 440],
    ],
  },
  batteryToLoads: {
    from: 'battery',
    to: 'loads',
    source: 'battery',
    points: [
      [310, 340],
      [310, 440],
    ],
  },
  solarToBattery: {
    from: 'solar',
    to: 'battery',
    source: 'solar',
    points: [
      [195, 154],
      [195, 180],
      [290, 180],
      [290, 262],
    ],
  },
  alternatorToBattery: {
    from: 'alternator',
    to: 'battery',
    source: 'alternator',
    points: [
      [338, 152],
      [338, 180],
      [310, 180],
      [310, 262],
    ],
  },
};

// Simulated relays, drawn on the lines: sockets is K1, charger is K0.
const RELAYS = {
  sockets: { line: 'gridToInverter', x: 44, y: 232, rotation: 0, noteX: 92, noteY: 236 },
  charger: { line: 'gridToCharger', x: 121, y: 206, rotation: -90, noteX: 121, noteY: 183 },
};
const RELAY_LABELS = {
  sockets: 'Simulated grid-to-sockets relay',
  charger: 'Simulated charger relay',
};

// 72 x 72 each. The gradients are in the <defs> of the page.
const ICONS = {
  hookUp: /* svg */ `
    <rect x="15" y="64" width="42" height="6" rx="2" fill="#4a535d" />
    <rect x="21" y="8" width="30" height="58" rx="5" fill="url(#metal)" stroke="#69747f" />
    <rect x="19" y="3" width="34" height="11" rx="5" fill="url(#blue)" />
    <g fill="#1c62b5" stroke="#0d3d78">
      <circle cx="36" cy="28" r="8" />
      <circle cx="36" cy="48" r="8" />
    </g>
    <g fill="#0b2340">
      <circle cx="36" cy="28" r="5" />
      <circle cx="36" cy="48" r="5" />
    </g>
    <g fill="#dfe6ee">
      <circle cx="34" cy="29.500" r="1.100" />
      <circle cx="38" cy="29.500" r="1.100" />
      <circle cx="36" cy="26" r="1.100" />
      <circle cx="34" cy="49.500" r="1.100" />
      <circle cx="38" cy="49.500" r="1.100" />
      <circle cx="36" cy="46" r="1.100" />
    </g>
    <circle cx="46" cy="61" r="1.800" fill="#5fe08a" />
  `,
  solar: /* svg */ `
    <circle cx="57" cy="14" r="15" fill="url(#sun)" />
    <path d="M24 56L20 69M48 56L52 69" stroke="#8b96a1" stroke-width="3" stroke-linecap="round" />
    <path d="M15 20H57L68 57H4Z" fill="url(#solar-cells)" style="stroke:light-dark(#6f7b87,#dbe3ec)" stroke-width="2.500" stroke-linejoin="round" />
    <path d="M25.500 20L20 57M36 20V57M46.500 20L52 57M12 31H60M8.500 43.500H63.500" stroke="#9fc0f5" stroke-width="1" opacity=".75" />
    <path d="M18 22H31L15 55H7Z" fill="#fff" opacity=".13" />
  `,
  alternator: /* svg */ `
    <path d="M60 27h6v16h-6" fill="none" stroke="#7d8894" stroke-width="5" stroke-linejoin="round" />
    <path d="M17 57h38l-5 12H22z" fill="#39424b" stroke="#69747f" />
    <rect x="10" y="32" width="52" height="27" rx="3" fill="url(#dark-metal)" stroke="#808b96" />
    <rect x="7" y="22" width="58" height="12" rx="2" fill="url(#metal)" stroke="#69747f" />
    <rect x="29" y="3" width="14" height="8" rx="2" fill="#20262c" stroke="#69747f" />
    <rect x="11" y="9" width="50" height="14" rx="5" fill="url(#red)" stroke="#7a1f18" />
    <path d="M19 14h34M19 18h34" stroke="#7a1f18" stroke-width="1.500" />
    <g fill="#56616c">
      <circle cx="13" cy="28" r="1.700" />
      <circle cx="28" cy="28" r="1.700" />
      <circle cx="44" cy="28" r="1.700" />
      <circle cx="59" cy="28" r="1.700" />
    </g>
    <path d="M16 38L33 61h6L56 38Q36 33 16 38z" fill="none" stroke="#0d1013" stroke-width="3" stroke-linejoin="round" />
    <g fill="url(#metal)" stroke="#4a535d">
      <circle cx="21" cy="42" r="7" />
      <circle cx="51" cy="42" r="7" />
      <circle cx="36" cy="54" r="8.500" />
    </g>
    <g fill="#39424b">
      <circle cx="21" cy="42" r="2.200" />
      <circle cx="51" cy="42" r="2.200" />
      <circle cx="36" cy="54" r="2.800" />
    </g>
  `,
  inverter: /* svg */ `
    <rect x="3" y="16" width="66" height="44" rx="6" fill="url(#dark-metal)" stroke="#808b96" />
    <rect x="9" y="23" width="30" height="20" rx="3" fill="#0a1512" />
    <path d="M12 33c3-10 6-10 9 0s6 10 9 0 4-6 6-3" fill="none" stroke="#5ff0c4" stroke-width="2.200" stroke-linecap="round" />
    <path d="M10 50h28M10 54h28" stroke="#161b20" stroke-width="2" />
    <circle cx="54" cy="38" r="12" fill="#14191e" stroke="#98a3ae" />
    <g id="inverter-fan">
      <path d="M54 38c-1-5 0-9 4-9 2 4 0 7-4 9 5-1 9 0 9 4-4 2-7 0-9-4 1 5 0 9-4 9-2-4 0-7 4-9-5 1-9 0-9-4 4-2 7 0 9 4z" fill="#87929d" />
    </g>
  `,
  charger: /* svg */ `
    <path d="M20 58v10M52 58v10" stroke="#11161b" stroke-width="5" stroke-linecap="round" />
    <path d="M52 58v10" stroke="#d3423a" stroke-width="3" stroke-linecap="round" />
    <rect x="5" y="14" width="62" height="46" rx="6" fill="url(#blue)" stroke="#0c4176" />
    <path d="M12 14v8M19 14v8M26 14v8M33 14v8M40 14v8M47 14v8M54 14v8M61 14v8" stroke="#0c4176" stroke-width="2.500" />
    <path d="M39 27L28 42h7l-2 12 12-16h-7z" fill="#fff" />
    <g fill="#8ff0a8">
      <circle cx="14" cy="34" r="2" />
      <circle cx="14" cy="42" r="2" />
    </g>
    <circle cx="14" cy="50" r="2" fill="#0c4176" />
  `,
  battery: /* svg */ `
    <rect x="11" y="7" width="13" height="9" rx="2" fill="#d3423a" />
    <rect x="48" y="7" width="13" height="9" rx="2" fill="#11161b" stroke="#56616c" />
    <rect x="2" y="14" width="68" height="54" rx="7" fill="url(#dark-metal)" stroke="#808b96" />
    <rect x="8" y="24" width="56" height="34" rx="4" fill="#0c1014" />
    <rect id="battery-level" x="10" y="26" width="52" height="30" rx="3" fill="#1fa884" />
  `,
  sockets: /* svg */ `
    <rect x="2" y="14" width="68" height="46" rx="8" fill="url(#metal)" stroke="#808b96" />
    <g fill="#cfd6dd" stroke="#8a95a0" stroke-width="1.500">
      <circle cx="20" cy="37" r="14" />
      <circle cx="52" cy="37" r="14" />
    </g>
    <g fill="#22282e">
      <circle cx="15" cy="37" r="2.400" />
      <circle cx="25" cy="37" r="2.400" />
      <circle cx="47" cy="37" r="2.400" />
      <circle cx="57" cy="37" r="2.400" />
    </g>
    <path d="M18 24h4M18 50h4M50 24h4M50 50h4" stroke="#6b7680" stroke-width="3" />
  `,
  loads: /* svg */ `
    <path d="M20 31H52L68 70H4Z" fill="url(#lamp-light)" />
    <path d="M36 2V13" stroke="#98a3ae" stroke-width="3" />
    <path d="M17 32a19 19 0 0 1 38 0z" fill="url(#metal)" stroke="#69747f" />
    <path d="M27 32a9 8 0 0 0 18 0z" fill="#fff2bd" />
  `,
};

// ---------------------------------------------------------------- 4. Style and page

const STYLE = /* css */ `
  :host {
    display: block;
    --bg: light-dark(#dfe3e6, #111417);
    --card: light-dark(#fff, #1d2226);
    --ink: light-dark(#12161a, #f1f3f4);
    --mute: light-dark(#505a62, #a5afb7);
    --line: light-dark(#cbd2d7, #39424a);
    --red: light-dark(#c3200f, #ff7a6c);
    --amber: light-dark(#8f4f00, #ffbf5e);
    --amber-fill: light-dark(#fff0d6, #3a2a10);
    --active: light-dark(#0b63c4, #74b6ff);
    --active-ink: light-dark(#fff, #0d1216);
    --flow-grid: light-dark(#1f6fe0, #5aa2ff);
    --flow-battery: light-dark(#0b9273, #3fe0b4);
    --flow-solar: light-dark(#d98200, #ffbf3d);
    --flow-alternator: light-dark(#8a4fd0, #c79bff);
    --track: light-dark(#d3dae0, #333c45);
  }

  * {
    box-sizing: border-box;
    min-width: 0;
  }

  [hidden] {
    display: none !important;
  }

  main {
    max-width: 1120px;
    margin: auto;
    padding: 16px;
    color: var(--ink);
    background: var(--bg);
    font:
      16px/1.5 Inter,
      Roboto,
      system-ui,
      sans-serif;
  }

  h2 {
    font-size: 16px;
    line-height: 1.3;
    margin: 0 0 10px;
    font-weight: 600;
  }

  p {
    margin: 0;
  }

  .mute,
  small {
    color: var(--mute);
    font-size: 14px;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  button {
    font: inherit;
    min-height: 44px;
    padding: 0 14px;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: none;
    color: inherit;
    cursor: pointer;
  }

  button[aria-pressed="true"] {
    background: var(--active);
    border-color: var(--active);
    color: var(--active-ink);
    font-weight: 600;
  }

  :focus-visible {
    outline: 3px solid var(--active);
    outline-offset: 2px;
  }

  .clickable {
    cursor: pointer;
  }

  #battery-percent {
    pointer-events: none;
  }

  .card {
    background: var(--card);
    border-radius: 14px;
    padding: 16px;
  }

  .top {
    display: grid;
    gap: 10px;
    margin-bottom: 12px;
  }

  #title {
    font-size: clamp(24px, 4vw, 32px);
    line-height: 1.1;
    font-weight: 680;
    margin: 0;
  }

  #reason {
    color: var(--mute);
    margin-top: 4px;
  }

  .alert {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px 16px;
    background: var(--amber-fill);
    border-radius: 14px;
    padding: 12px 16px;
  }

  .alert b {
    display: block;
  }

  .alert.danger b {
    color: var(--red);
  }

  .alert button {
    border-color: var(--amber);
    background: var(--card);
  }

  .columns {
    display: grid;
    grid-template-columns: minmax(0, 11fr) minmax(0, 9fr);
    gap: 12px;
    align-items: start;
  }

  .column {
    display: grid;
    gap: 12px;
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    align-items: start;
  }

  .big {
    font-size: 40px;
    font-weight: 680;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }

  .big span {
    font-size: 18px;
    font-weight: 400;
    color: var(--mute);
  }

  .bar {
    height: 12px;
    border-radius: 6px;
    background: var(--track);
    position: relative;
    margin: 12px 0 8px;
    overflow: hidden;
  }

  .bar i {
    position: absolute;
    inset: 0;
    border-radius: 6px;
    background: var(--active);
    transform-origin: left;
    transform: scaleX(var(--fill, 0));
    transition:
      transform 0.35s ease-out,
      background 0.3s;
  }

  .bar.warning i {
    background: light-dark(#d98200, #ffbf3d);
  }

  .bar.danger i {
    background: var(--red);
  }

  .segments {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    gap: 8px;
  }

  .segments button {
    padding: 0 6px;
  }

  .flow {
    padding: 8px 8px 14px;
    background: radial-gradient(110% 80% at 50% 45%, light-dark(#fff, #242b33), light-dark(#f1f4f6, #14181c));
  }

  .flow h2 {
    padding: 8px 8px 0;
    margin: 0;
  }

  .flow-box {
    position: relative;
    max-width: 540px;
    margin: auto;
    aspect-ratio: 412/578;
  }

  .flow-box > * {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  svg text {
    fill: var(--mute);
    text-anchor: middle;
    font-size: 13px;
  }

  svg .start {
    text-anchor: start;
  }

  svg .value {
    fill: var(--ink);
    font-weight: 660;
    font-size: 17px;
    font-variant-numeric: tabular-nums;
  }

  svg .detail {
    font-size: 12px;
  }

  svg #battery-percent {
    fill: #fff;
  }

  .base {
    fill: none;
    stroke: var(--track);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .icon {
    transition:
      opacity 0.6s,
      filter 0.6s;
  }

  .icon.inactive {
    opacity: 0.4;
    filter: grayscale(1);
  }

  .relay .relay-circle {
    fill: var(--card);
    stroke: var(--flow-grid);
    stroke-width: 2;
    transition: stroke 0.3s;
  }

  .relay .relay-contact {
    fill: var(--flow-grid);
    stroke: none;
    transition: fill 0.3s;
  }

  .relay line {
    stroke: var(--flow-grid);
    stroke-width: 3.2;
    stroke-linecap: round;
    transform-box: view-box;
    transition:
      transform 0.45s cubic-bezier(0.3, 1.5, 0.5, 1),
      stroke 0.3s;
  }

  .relay.open .relay-circle {
    stroke: var(--red);
  }

  .relay.open .relay-contact {
    fill: var(--red);
  }

  .relay.open line {
    stroke: var(--red);
    transform: rotate(38deg);
  }

  .relay.unavailable {
    opacity: 0.45;
    cursor: default;
  }

  .relay {
    cursor: pointer;
    outline: none;
  }

  .relay .tap-area {
    fill: transparent;
    stroke: none;
  }

  .relay:not(.unavailable):hover .relay-circle {
    stroke-width: 3.5;
  }

  .relay:focus-visible .relay-circle {
    stroke: var(--active);
    stroke-width: 5;
  }

  #control.overridden {
    background: var(--amber-fill);
  }

  #control.overridden button {
    border-color: var(--amber);
    background: var(--card);
  }

  .stepper {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 0;
    border-top: 1px solid var(--line);
  }

  .stepper > div:first-child {
    flex: 1;
  }

  .stepper .stepper-buttons {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: none;
  }

  .stepper .stepper-buttons button {
    width: 44px;
    padding: 0;
    font-size: 20px;
  }

  .stepper output {
    min-width: 72px;
    text-align: center;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .setting {
    padding: 10px 0;
    border-top: 1px solid var(--line);
    display: grid;
    gap: 8px;
  }

  .setting:first-of-type {
    border: 0;
    padding-top: 0;
  }

  dl {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    margin: 0;
  }

  dt,
  dd {
    padding: 7px 0;
    border-top: 1px solid var(--line);
    margin: 0;
  }

  dt {
    color: var(--mute);
  }

  dd {
    text-align: end;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    padding-left: 12px;
  }

  dl > :nth-child(-n + 2) {
    border: 0;
  }

  #heat-chart {
    width: 100%;
    height: 170px;
    display: block;
  }

  #heat-chart text {
    font-size: 12px;
    text-anchor: start;
  }

  details {
    margin-top: 20px;
  }

  summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
    font-weight: 600;
  }

  summary::before {
    content: "+";
    width: 1.2em;
  }

  details[open] summary::before {
    content: "−";
  }

  li {
    margin: 6px 0;
    max-width: 75ch;
  }

  @media (max-width: 760px) {
    .columns,
    .tiles {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 480px) {
    .flow-box text {
      font-size: 15px;
    }

    svg .value {
      font-size: 19px;
    }

    svg .detail {
      font-size: 15px;
    }

    .flow {
      padding-inline: 0;
    }

    .flow h2 {
      padding-inline: 16px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
    }
  }

  .notice {
    border: 1px dashed var(--amber);
    border-radius: 14px;
    padding: 10px 14px;
    margin-bottom: 12px;
    background: var(--amber-fill);
  }

  .relay.unavailable {
    cursor: default;
  }

  .relay .relay-note {
    fill: var(--amber);
    font-size: 11px;
    font-weight: 600;
  }

  button:disabled,
  input:disabled {
    opacity: 0.45;
    cursor: default;
  }

  #alerts {
    display: grid;
    gap: 10px;
  }

  #missing details {
    margin: 0;
  }

  #mode-text {
    margin-top: 10px;
  }

  #restore-defaults {
    margin-top: 8px;
  }
`;

const PAGE = /* html */ `
  <main>
    <div class="notice" id="dry-run">
      <b>Dry run: simulated relays.</b> The diagram shows what the automation would do. Tapping a relay moves only
      the simulated one. The hook-up is not protected. Currents and power are real measurements.<br />
      <b id="real-relays"></b>
    </div>

    <div class="notice" id="missing" role="status" hidden>
      <b id="missing-count"></b>
      <span>Correct them in the card settings, or clear the ones you do not have.</span>
      <details>
        <summary>Show the list</summary>
        <ul id="missing-list"></ul>
      </details>
    </div>

    <!-- view: overview -->
    <div id="overview">
      <div class="top">
        <section class="card" aria-live="polite">
          <p id="title"></p>
          <p id="reason"></p>
        </section>
        <div id="alerts"></div>
      </div>

      <div class="columns">
        <section class="card flow">
          <h2>Power flow, with simulated relays</h2>
          <!-- Three layers: grey lines, moving pulses, icons with their labels -->
          <div class="flow-box">
            <svg viewBox="0 0 412 578" id="base-lines" aria-hidden="true"></svg>
            <canvas id="flow-canvas" aria-hidden="true"></canvas>
            <svg viewBox="0 0 412 578">
              <defs>
                <linearGradient id="metal" x2="0" y2="1">
                  <stop stop-color="#f4f6f8" />
                  <stop offset="1" stop-color="#9aa5b0" />
                </linearGradient>
                <linearGradient id="dark-metal" x2="0" y2="1">
                  <stop stop-color="#66717d" />
                  <stop offset="1" stop-color="#2c333b" />
                </linearGradient>
                <linearGradient id="blue" x2="0" y2="1">
                  <stop stop-color="#4aa3f5" />
                  <stop offset="1" stop-color="#135a9f" />
                </linearGradient>
                <linearGradient id="solar-cells" x2="1" y2="1">
                  <stop stop-color="#3c6fd0" />
                  <stop offset="1" stop-color="#10264f" />
                </linearGradient>
                <linearGradient id="lamp-light" x2="0" y2="1">
                  <stop style="stop-color: light-dark(#ffb51f, #ffe08a)" stop-opacity=".85" />
                  <stop offset="1" style="stop-color: light-dark(#ffb51f, #ffe08a)" stop-opacity="0" />
                </linearGradient>
                <linearGradient id="red" x2="0" y2="1">
                  <stop stop-color="#ef6a5c" />
                  <stop offset="1" stop-color="#b02f25" />
                </linearGradient>
                <radialGradient id="sun">
                  <stop stop-color="#fff3b0" />
                  <stop offset=".45" stop-color="#ffc233" />
                  <stop offset="1" stop-color="#ffc233" stop-opacity="0" />
                </radialGradient>
              </defs>
              <g id="nodes"></g>
            </svg>
          </div>
        </section>

        <div class="column">
          <section class="card" id="control">
            <h2>Control</h2>
            <div class="segments" id="mode-buttons">
              <button data-mode="AUTO">Automatic</button>
              <button data-mode="MANUAL">Manual</button>
            </div>
            <div id="override" hidden>
              <p><b>Override active</b></p>
              <p class="mute" id="override-text"></p>
              <div class="bar warning" id="override-bar"><i></i></div>
              <div class="row">
                <button id="override-to-auto">Back to automatic</button>
                <button id="override-to-manual">Keep manual</button>
              </div>
            </div>
            <p class="mute" id="mode-text"></p>
          </section>

          <section class="card" id="hook-up">
            <h2>Hook-up</h2>
            <div class="big" id="hook-up-current"></div>
            <div class="bar" id="hook-up-bar"><i></i></div>
            <small id="hook-up-text"></small>
          </section>

          <section class="card" id="battery">
            <h2>Battery</h2>
            <div class="big" id="battery-charge"></div>
            <div class="bar" id="battery-bar"><i></i></div>
            <small id="battery-text"></small>
          </section>
        </div>
      </div>
    </div>

    <!-- view: technical -->
    <div id="technical">
      <div class="tiles">
        <section class="card" id="settings">
          <h2>Settings</h2>
          <div class="setting" id="limit-setting">
            <div><b>Hook-up limit: <span id="limit-value"></span></b></div>
            <div class="segments" id="limit-buttons"></div>
          </div>
          <div class="setting" id="margin-setting">
            <div><b>Breaker margin (K)</b><br /><small id="margin-text"></small></div>
            <div class="segments" id="margin-buttons">
              <button data-margin="1.05">Low</button>
              <button data-margin="1.13">Medium</button>
              <button data-margin="1.17">High</button>
            </div>
          </div>
          <div class="stepper" id="delay-setting">
            <div>
              <b>Return delay (N)</b><br />
              <small>Minutes below the threshold before going back to the grid</small>
            </div>
            <div class="stepper-buttons">
              <button id="delay-minus" aria-label="Decrease N">−</button>
              <output id="delay-value"></output>
              <button id="delay-plus" aria-label="Increase N">+</button>
            </div>
          </div>
          <div class="stepper" id="duration-setting">
            <div>
              <b>Override duration (T_OVR)</b><br />
              <small>Then back to automatic</small>
            </div>
            <div class="stepper-buttons">
              <button id="duration-minus" aria-label="Decrease T_OVR">−</button>
              <output id="duration-value"></output>
              <button id="duration-plus" aria-label="Increase T_OVR">+</button>
            </div>
          </div>
          <button id="restore-defaults">Restore defaults</button>
        </section>

        <section class="card" id="heat">
          <h2>Estimated heat of the hook-up breaker</h2>
          <div class="big" id="heat-value"></div>
          <svg id="heat-chart" role="img" aria-label="Estimated heat over the last two hours"></svg>
          <small>Last 2 hours. At 80% charging stops, at 100% the sockets switch to battery.</small>
        </section>

        <section class="card">
          <h2>Automation</h2>
          <dl id="automation-rows"></dl>
        </section>

        <section class="card">
          <h2>Connection</h2>
          <dl id="connection-rows"></dl>
        </section>
      </div>
    </div>
  </main>
`;

// ---------------------------------------------------------------- 5. Small helpers

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Writes only what changed: screen readers announce every write
function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

// Also for SVG elements, which have no `hidden` property
function setVisible(element, visible) {
  element.toggleAttribute('hidden', !visible);
}

// fraction: 0 to 1. level: '', 'warning' or 'danger'.
function setBar(element, fraction, level = '') {
  element.className = ('bar ' + level).trim();
  element.style.setProperty('--fill', clamp(fraction, 0, 1));
}

// For versions such as 0.10.2
function isOlder(version, minimum) {
  return version.localeCompare(minimum, 'en', { numeric: true }) < 0;
}

function formatDuration(seconds) {
  const total = Math.max(1, Math.ceil(seconds / 60));
  if (total < 60) return total + ' min';
  const minutes = total % 60;
  return Math.floor(total / 60) + ' h' + (minutes ? ' ' + minutes + ' min' : '');
}

// Runs the action on click, Enter and space
function onActivate(element, action) {
  element.onclick = action;
  element.onkeydown = (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    action();
  };
}

// SVG path through the points, with rounded corners
function roundedPath(points) {
  const radius = 14;
  const towards = (from, to) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [from[0] + ((to[0] - from[0]) / length) * radius, from[1] + ((to[1] - from[1]) / length) * radius];
  };
  return points
    .map((point, i) => {
      const [x, y] = point;
      if (i === 0) return `M${x} ${y}`;
      if (i === points.length - 1) return `L${x} ${y}`;
      const start = towards(point, points[i - 1]);
      const end = towards(point, points[i + 1]);
      return `L${start}Q${x} ${y} ${end}`;
    })
    .join('');
}

function nodeSvg(key) {
  const { name, x, y, labels } = NODES[key];
  const { dx, dy, className } = LABEL_POSITIONS[labels];
  const textX = x + dx;
  const textY = y + dy;
  return `
    <g class="icon" id="icon-${key}" transform="translate(${x - 36} ${y - 36})">
      <rect width="72" height="72" fill="transparent" />
      ${ICONS[key]}
    </g>
    <text class="${className}" id="name-${key}" x="${textX}" y="${textY}">${name}</text>
    <text class="value ${className}" id="value-${key}" x="${textX}" y="${textY + 18}"></text>
    <text class="detail ${className}" id="detail-${key}" x="${textX}" y="${textY + 33}"></text>`;
}

function relaySvg(key) {
  const { x, y, rotation, noteX, noteY } = RELAYS[key];
  return `
    <g class="relay" id="relay-${key}" role="switch" tabindex="0" aria-label="${RELAY_LABELS[key]}">
      <text class="relay-note" x="${noteX}" y="${noteY}">simulated</text>
      <g transform="translate(${x} ${y}) rotate(${rotation})">
        <circle class="tap-area" r="27" />
        <circle class="relay-circle" r="16" />
        <circle class="relay-contact" cy="-7" r="2.6" />
        <circle class="relay-contact" cy="7" r="2.6" />
        <g transform="translate(0 7)">
          <line x1="0" y1="0" x2="0" y2="-14" style="transform-origin: 0 0" />
        </g>
      </g>
    </g>`;
}

// ---------------------------------------------------------------- 6. FlowAnimation

const POINT_SPACING = 3; // distance between the points sampled along a line
const PULSE_INTERVAL = 230; // distance between two pulses
const PULSE_TAIL = 84;
const PULSE_HEAD = 10;
const PULSE_LAYERS = 14; // strokes laid on top of each other to shade a pulse
const PULSE_SPEED = 105; // per second
const FADE_TIME = 0.3; // seconds

// Draws the pulses on the canvas that lies over the grey lines. Lengths are in units of the diagram.
// With "reduce motion" the active lines are simply colored.
class FlowAnimation {
  // paths: the grey <path> of each line, by name
  constructor(root, canvas, paths) {
    this.root = root;
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.scale = 1; // canvas pixels per unit of the diagram
    this.distance = 0; // covered by the pulses since the start
    this.colors = {};
    this.reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
    this.resizeObserver = new ResizeObserver(() => this.fit());

    this.lines = {};
    for (const [name, path] of Object.entries(paths)) this.lines[name] = this.createLine(name, path);
    this.setOffsets();
  }

  createLine(name, path) {
    const length = path.getTotalLength();
    const points = [];
    for (let position = 0; position <= length; position += POINT_SPACING) {
      const { x, y } = path.getPointAtLength(position);
      points.push([x, y]);
    }
    const end = path.getPointAtLength(length);
    points.push([end.x, end.y]);

    const source = LINES[name].source;
    return {
      length,
      points,
      power: 0, // W, set by the card. 0 = off.
      shownPower: 0, // follows `power` gradually
      source, // wanted color, set by the card
      shownSource: source, // changes only once the line has faded out
      opacity: 0,
      offset: 0, // delay of the pulses
    };
  }

  // Delays the pulses of each line so that they seem to go through the nodes.
  // The numbers added are the distances covered inside the nodes.
  setOffsets() {
    const lines = this.lines;
    lines.chargerToBattery.offset = lines.gridToCharger.length + 44;
    lines.batteryToInverter.offset = lines.solarToBattery.length + 78;
    lines.batteryToLoads.offset = lines.solarToBattery.length + 78;
    this.socketsOffsets = {
      grid: lines.gridToInverter.length + 74,
      battery: lines.batteryToInverter.offset + lines.batteryToInverter.length + 20,
    };
    lines.inverterToSockets.offset = this.socketsOffsets.grid;
  }

  // The canvas needs plain colors: let the browser resolve the variables for the current theme
  readColors() {
    const probe = document.createElement('i');
    this.root.querySelector('main').append(probe);
    for (const source of ['grid', 'battery', 'solar', 'alternator']) {
      probe.style.color = `var(--flow-${source})`;
      this.colors[source] = getComputedStyle(probe).color;
    }
    probe.remove();
  }

  fit() {
    const box = this.canvas.getBoundingClientRect();
    if (!box.width) return;
    const density = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = box.width * density;
    this.canvas.height = box.height * density;
    this.scale = this.canvas.width / DIAGRAM_WIDTH;
    this.readColors();
  }

  start() {
    this.resizeObserver.observe(this.canvas);
  }

  stop() {
    this.resizeObserver.disconnect();
  }

  // Point at the given distance from the start of the line
  pointAt(line, position) {
    const { points, length } = line;
    const last = points.length - 2;
    const i = clamp(Math.floor(position / POINT_SPACING), 0, last);
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const start = i * POINT_SPACING;
    const spacing = i === last ? length - start || 1 : POINT_SPACING; // the last piece is shorter
    const fraction = (position - start) / spacing;
    return [x0 + (x1 - x0) * fraction, y0 + (y1 - y0) * fraction];
  }

  // Draws the part of the line between two distances
  stroke(line, from, to, color, width, opacity) {
    const { context } = this;
    context.strokeStyle = color;
    context.lineWidth = width;
    context.globalAlpha = opacity;
    context.beginPath();
    context.moveTo(...this.pointAt(line, from));
    for (
      let i = Math.floor(from / POINT_SPACING) + 1;
      i * POINT_SPACING < to && i < line.points.length;
      i++
    ) {
      context.lineTo(...line.points[i]);
    }
    context.lineTo(...this.pointAt(line, to));
    context.stroke();
  }

  // seconds: time since the last frame
  paint(seconds) {
    if (!this.canvas.width || this.canvas.width === 300) this.fit(); // 300 = never sized
    this.distance += seconds * PULSE_SPEED;
    const textColor = getComputedStyle(this.root.querySelector('main')).color;
    const darkTheme = textColor.match(/\d+/)[0] > 128;

    const { context, scale } = this;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, DIAGRAM_WIDTH, DIAGRAM_HEIGHT);
    context.lineJoin = 'round';
    context.lineCap = 'round';
    for (const line of Object.values(this.lines)) {
      this.advance(line, seconds);
      if (line.opacity > 0) this.paintLine(line, darkTheme);
    }
    context.globalAlpha = 1;
  }

  // Fades the line in or out. To change color it fades out first.
  advance(line, seconds) {
    const changingSource = line.source !== line.shownSource;
    const active = line.power > 0 && !changingSource;
    if (active) line.shownPower += (line.power - line.shownPower) * (1 - Math.exp(-seconds * 4));

    if (this.reducedMotion.matches) line.opacity = active ? 1 : 0;
    else line.opacity = clamp(line.opacity + (active ? seconds : -seconds) / FADE_TIME, 0, 1);

    if (changingSource && line.opacity <= 0) {
      line.shownSource = line.source;
      line.offset = this.socketsOffsets[line.source]; // only inverterToSockets changes source
    }
  }

  paintLine(line, darkTheme) {
    const still = this.reducedMotion.matches;
    const color = this.colors[line.shownSource];
    const width = 3 + 3 * Math.min(1, Math.sqrt(line.shownPower / 1800));
    const opacity = line.opacity * line.opacity * (3 - 2 * line.opacity); // smooth start and end

    this.stroke(line, 0, line.length, color, width, opacity * (still ? 1 : 0.42));
    if (still) return;

    const phase = (this.distance - line.offset) % PULSE_INTERVAL;
    const first = ((phase + PULSE_INTERVAL) % PULSE_INTERVAL) - PULSE_INTERVAL;
    for (let position = first; position < line.length + PULSE_TAIL; position += PULSE_INTERVAL) {
      this.paintPulse(line, position, color, width, opacity, darkTheme);
    }
  }

  // Each layer is longer than the one before: the pulse is brightest at the centre
  paintPulse(line, position, color, width, opacity, darkTheme) {
    for (let layer = 1; layer <= PULSE_LAYERS; layer++) {
      const size = layer / PULSE_LAYERS;
      const from = Math.max(0, position - PULSE_TAIL * size);
      const to = Math.min(line.length, position + PULSE_HEAD * size);
      if (to - from < 0.5) continue;

      this.stroke(line, from, to, color, width, opacity * 0.13);
      if (darkTheme && layer < 8) this.stroke(line, from, to, '#fff', width, opacity * 0.07);
      if (layer % 3 === 0)
        this.stroke(line, from, to, color, width + 7, opacity * (darkTheme ? 0.055 : 0.04)); // glow
    }
  }
}

// ---------------------------------------------------------------- 7. CardView

// A new configuration creates a new view. Methods that take a `key` want one of the keys of USUAL_ENTITIES.
class CardView {
  constructor(host, config) {
    this.host = host; // the card element: its `_hass` is always the latest
    this.entities = { ...config.entities };
    this.technical = config.view === 'technical';
    this.highLoadPower = parseFloat(config.high_load_power); // W. NaN or 0: no alert, there is no safe default
    const delay = parseFloat(config.high_load_delay);
    this.highLoadDelay = delay >= 0 ? delay : HIGH_LOAD_DELAY;
    this.root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    this.root.innerHTML = `<style>${STYLE}</style>${PAGE}`;

    // Last values read from the Shelly. They stay while it is not connected.
    this.connected = false;
    this.state = 'START';
    this.mode = 'AUTO';
    this.heat = 0;
    this.settings = {
      hook_up_limit: 10,
      breaker_margin: 1.05,
      return_delay: 15,
      override_duration: 120,
    };
    this.closed = { charger: true, sockets: true }; // simulated relays
    this.realClosed = null; // real relays

    this.heldConditions = {}; // see secondsHeld
    this.lastHeat = {}; // see lastHeatBeforeOffline
    this.script = null; // version and missing values of the script, see readScript
    this.scriptRead = {};
    this.shownAlerts = '';
    this.shownMissing = '';
    this.heatHistory = [];
    this.heatHistoryTime = 0;

    this.running = false;
    this.lastFrame = 0;
    this.sinceUpdate = 0; // seconds
    this.fanAngle = 0;
    this.fanSpeed = 0;

    this.$('overview').hidden = this.technical;
    this.$('technical').hidden = !this.technical;
    this.drawDiagram();
    this.hideWhatIsNotInstalled();
    this.connectControls();
    this.connectSensorDetails();
    this.update();
    this.start();
  }

  $(id) {
    return this.root.getElementById(id);
  }

  // ---- Reading Home Assistant

  // State object, or undefined when the entity is not configured or does not exist
  entity(key) {
    return this.host._hass.states[this.entities[key]];
  }

  // True when the entity has a real value
  isKnown(key) {
    const entity = this.entity(key);
    return !!entity && entity.state !== 'unavailable' && entity.state !== 'unknown';
  }

  isOn(key) {
    return this.isKnown(key) && this.entity(key).state === 'on';
  }

  number(key, fallback = 0) {
    const value = this.isKnown(key) ? parseFloat(this.entity(key).state) : NaN;
    return isNaN(value) ? fallback : value;
  }

  isConfigured(...keys) {
    return keys.some((key) => this.entities[key]);
  }

  // Configured, but not in Home Assistant at all: wrong name or disabled entity.
  // Different from "unavailable", which means that the device is off.
  isMissing(key) {
    return !!this.entities[key] && !this.entity(key);
  }

  // ---- Writing numbers

  format(value, decimals = 0) {
    const rounded = Math.abs(value) < 0.5 * 10 ** -decimals ? 0 : value; // no "-0"
    return rounded.toLocaleString(this.host._hass.locale?.language || 'en', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  // Measurement with its unit, or n/a: a missing measurement must not look like a real zero
  reading(key, decimals, unit) {
    if (!this.entities[key]) return '';
    if (!this.isKnown(key)) return 'n/a';
    return this.format(this.number(key), decimals) + ' ' + unit;
  }

  // ---- Commands

  call(domain, service, key, data) {
    this.host._hass
      .callService(domain, service, data, { entity_id: this.entities[key] })
      .catch((error) => console.warn('grid-battery-card', error.message));
  }

  setNumber(key, value) {
    this.call('number', 'set_value', key, { value });
  }

  setMode(option) {
    this.call('select', 'select_option', 'mode', { option });
  }

  // Moves the simulated relay, never the real one
  toggleRelay(name) {
    if (!this.connected || this.state === 'START' || !this.isKnown('simulated_relays')) return;
    const closed = { ...this.closed, [name]: !this.closed[name] };
    const option = SIMULATED_RELAYS[(closed.charger ? 1 : 0) + (closed.sockets ? 2 : 0)];
    this.call('select', 'select_option', 'simulated_relays', { option });
  }

  // ---- Construction

  drawDiagram() {
    this.$('base-lines').innerHTML = Object.entries(LINES)
      .map(([name, line]) => `<path class="base" id="line-${name}" d="${roundedPath(line.points)}" />`)
      .join('');

    const { x, y } = NODES.battery;
    this.$('nodes').innerHTML =
      Object.keys(NODES).map(nodeSvg).join('') +
      `<text id="battery-percent" class="value" x="${x}" y="${y + 11}"></text>` +
      Object.keys(RELAYS).map(relaySvg).join('');

    const paths = Object.fromEntries(Object.keys(LINES).map((name) => [name, this.$('line-' + name)]));
    this.flow = new FlowAnimation(this.root, this.$('flow-canvas'), paths);
  }

  // Only what is configured is drawn. A line needs both its nodes.
  hideWhatIsNotInstalled() {
    const has = (...keys) => this.isConfigured(...keys);

    this.hasNode = {
      hookUp: has(
        'charger_current',
        'inverter_input_current',
        'charger_power',
        'inverter_input_power',
        'hook_up_power',
      ),
      solar: has('solar_current', 'solar_power'),
      alternator: has('alternator_current', 'alternator_power'),
      inverter: has('inverter_output_current', 'inverter_output_power'),
      charger: has('charger_current', 'charger_power', 'charger_output_current'),
      battery: has('battery_charge', 'battery_current', 'battery_power', 'battery_voltage'),
      sockets: has('inverter_output_current', 'inverter_output_power'),
      loads: has('battery_power') && has('battery_voltage'), // computed from these
    };
    for (const [name, visible] of Object.entries(this.hasNode)) {
      for (const part of ['icon', 'name', 'value', 'detail']) setVisible(this.$(`${part}-${name}`), visible);
    }

    this.hasLine = {};
    for (const [name, { from, to }] of Object.entries(LINES)) {
      this.hasLine[name] = this.hasNode[from] && this.hasNode[to];
      setVisible(this.$('line-' + name), this.hasLine[name]);
    }
    for (const [name, { line }] of Object.entries(RELAYS)) {
      setVisible(this.$('relay-' + name), this.hasLine[line] && has('simulated_relays'));
    }
    setVisible(this.$('battery-percent'), has('battery_charge'));
    setVisible(this.root.querySelector('.flow'), Object.values(this.hasNode).some(Boolean));

    setVisible(this.$('control'), has('mode'));
    setVisible(this.$('hook-up'), this.hasNode.hookUp);
    setVisible(this.$('hook-up-current'), has('charger_current', 'inverter_input_current'));
    setVisible(
      this.$('hook-up-bar'),
      has('hook_up_limit') && has('charger_current', 'inverter_input_current'),
    );
    setVisible(this.$('battery'), has('battery_charge', 'battery_current', 'battery_power'));
    setVisible(this.$('battery-charge'), has('battery_charge'));
    setVisible(this.$('battery-bar'), has('battery_charge'));
    setVisible(this.$('battery-text'), has('battery_current', 'battery_power'));

    setVisible(
      this.$('settings'),
      has('hook_up_limit', 'breaker_margin', 'return_delay', 'override_duration'),
    );
    setVisible(this.$('limit-setting'), has('hook_up_limit'));
    setVisible(this.$('margin-setting'), has('breaker_margin'));
    setVisible(this.$('delay-setting'), has('return_delay'));
    setVisible(this.$('duration-setting'), has('override_duration'));
    setVisible(this.$('restore-defaults'), has('breaker_margin', 'return_delay', 'override_duration'));
    setVisible(this.$('heat'), has('breaker_heat'));
  }

  connectControls() {
    this.$('limit-buttons').innerHTML = LIMIT_CHOICES.map(
      (limit) => `<button data-limit="${limit}">${limit} A</button>`,
    ).join('');
    this.$('limit-buttons').onclick = (event) => {
      const { limit } = event.target.dataset;
      if (limit) this.setNumber('hook_up_limit', Number(limit));
    };
    this.$('margin-buttons').onclick = (event) => {
      const { margin } = event.target.dataset;
      if (margin) this.setNumber('breaker_margin', Number(margin));
    };
    this.$('mode-buttons').onclick = (event) => {
      const { mode } = event.target.dataset;
      if (mode) this.setMode(mode);
    };
    this.$('override-to-auto').onclick = () => this.setMode('AUTO');
    this.$('override-to-manual').onclick = () => this.setMode('MANUAL');

    for (const [key, { id, step, min, max }] of Object.entries(STEPPERS)) {
      const change = (amount) => {
        this.settings[key] = clamp(this.settings[key] + amount, min, max);
        this.setNumber(key, this.settings[key]);
        this.update();
      };
      this.$(id + '-minus').onclick = () => change(-step);
      this.$(id + '-plus').onclick = () => change(step);
    }
    this.$('restore-defaults').onclick = () => {
      for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
        if (this.entities[key]) this.setNumber(key, value);
      }
    };

    for (const name of Object.keys(RELAYS)) {
      onActivate(this.$('relay-' + name), () => this.toggleRelay(name));
    }
  }

  // Tapping an icon or its values opens the sensor in Home Assistant
  connectSensorDetails() {
    for (const [name, node] of Object.entries(NODES)) {
      for (const [part, key] of Object.entries(node.sensors)) {
        if (!this.entities[key]) continue;
        const element = this.$(`${part}-${name}`);
        const open = () => this.openDetails(key);
        element.classList.add('clickable');
        if (part === 'icon') {
          element.setAttribute('role', 'button');
          element.setAttribute('tabindex', '0');
          element.setAttribute('aria-label', 'Details: ' + node.name);
          onActivate(element, open);
        } else {
          element.onclick = open;
        }
      }
    }
  }

  openDetails(key) {
    if (!this.entity(key)) return;
    const detail = { entityId: this.entities[key] };
    this.host.dispatchEvent(new CustomEvent('hass-more-info', { detail, bubbles: true, composed: true }));
  }

  // ---- Update, at every change in Home Assistant and every 5 seconds

  update() {
    this.updateMissingEntities();
    this.readShelly();
    this.readScript();
    const now = this.measure();
    this.updateRealRelays();
    this.updateStatus(now);
    if (!this.technical) this.updateAlerts(now);
    this.updateHookUp(now);
    this.updateControls();
    this.updateBattery(now);
    this.updateFlows(now);
    this.updateNodes(now);
    this.updateRelays(now);
    if (this.technical) this.updateTechnical(now);
  }

  updateMissingEntities() {
    const missing = Object.keys(USUAL_ENTITIES).filter((key) => this.isMissing(key));
    const signature = missing.join();
    if (signature === this.shownMissing) return;
    this.shownMissing = signature;

    this.$('missing').hidden = !missing.length;
    const count = missing.length === 1 ? '1 entity' : missing.length + ' entities';
    setText(this.$('missing-count'), count + ' not found in Home Assistant.');
    this.$('missing-list').replaceChildren(
      ...missing.map((key) => {
        const item = document.createElement('li');
        item.textContent = key + ': ' + this.entities[key];
        return item;
      }),
    );
  }

  readShelly() {
    this.connected = this.isKnown('state');
    if (!this.connected) return;

    this.state = this.entity('state').state;
    if (this.isKnown('mode')) this.mode = this.entity('mode').state;
    for (const key of Object.keys(this.settings)) this.settings[key] = this.number(key, this.settings[key]);
    this.heat = this.number('breaker_heat');

    this.realClosed = {
      charger: this.isKnown('charger_relay') ? this.isOn('charger_relay') : true,
      sockets: this.isKnown('sockets_relay') ? this.isOn('sockets_relay') : true,
    };
    this.closed = this.readSimulatedRelays();
  }

  readSimulatedRelays() {
    const option = this.isKnown('simulated_relays')
      ? SIMULATED_RELAYS.indexOf(this.entity('simulated_relays').state)
      : -1;
    if (option >= 0) return { charger: (option & 1) !== 0, sockets: (option & 2) !== 0 };
    // Not available: what the state implies
    if (this.state === 'FULL') return { charger: true, sockets: true };
    if (this.state === 'NOCH') return { charger: false, sockets: true };
    if (this.state === 'ISL') return { charger: true, sockets: false };
    return this.realClosed;
  }

  // Continuous current that the hook-up breaker tolerates, by the thermal model
  toleratedCurrent() {
    return this.settings.breaker_margin * this.settings.hook_up_limit;
  }

  // Everything computed from the measurements. Currents in A, powers in W.
  measure() {
    const shellyMissing = !this.entity('state');
    const chargerOn = this.connected && this.closed.charger;
    const socketsOn = this.connected && this.closed.sockets;

    const chargerCurrent = chargerOn ? this.number('charger_current') : 0;
    const inverterInputCurrent = socketsOn ? this.number('inverter_input_current') : 0;
    const chargerPower = chargerOn ? this.number('charger_power') : 0;
    const inverterInputPower = socketsOn ? this.number('inverter_input_power') : 0;

    const batteryVoltage = this.number('battery_voltage', BATTERY_VOLTAGE);
    const chargerOutputPower = this.number('charger_output_current') * batteryVoltage;

    // 12 V loads: what enters the battery side and does not stay in the battery
    const inverterOnBattery = !shellyMissing && !(this.connected && this.realClosed?.sockets);
    const inverterFromBattery = inverterOnBattery
      ? this.number('inverter_output_power') / INVERTER_EFFICIENCY
      : 0;
    const loadsPower = Math.max(
      0,
      chargerOutputPower +
        this.number('solar_power') +
        this.number('alternator_power') -
        this.number('battery_power') -
        inverterFromBattery,
    );

    return {
      shellyMissing,
      chargerOn,
      socketsOn,
      hookUpCurrent: chargerCurrent + inverterInputCurrent,
      hookUpCurrentKnown: this.isKnown('charger_current') && this.isKnown('inverter_input_current'),
      hookUpPower: chargerPower + inverterInputPower,
      hookUpPowerKnown: this.isKnown('charger_power') && this.isKnown('inverter_input_power'),
      // Below this the breaker cools enough to go back to the grid
      returnThreshold: Math.sqrt(0.7) * this.toleratedCurrent(),
      returnThresholdKnown:
        this.isKnown('return_delay') && this.isKnown('hook_up_limit') && this.isKnown('breaker_margin'),
      batteryVoltage,
      batteryCharge: this.number('battery_charge'),
      chargerOutputPower,
      loadsPower,
      loadsPowerKnown: this.canComputeLoads(chargerOn),
    };
  }

  // Every source that is installed must be known
  canComputeLoads(chargerOn) {
    const knownIfInstalled = (node, key) => !this.hasNode[node] || this.isKnown(key);
    return (
      this.isKnown('battery_power') &&
      this.isKnown('battery_voltage') &&
      knownIfInstalled('solar', 'solar_power') &&
      knownIfInstalled('alternator', 'alternator_power') &&
      knownIfInstalled('inverter', 'inverter_output_power') &&
      (!chargerOn || knownIfInstalled('charger', 'charger_output_current'))
    );
  }

  // ---- Overview: texts

  // closed, open or unknown
  realRelayText(key) {
    if (!this.isKnown(key)) return 'unknown';
    return this.isOn(key) ? 'closed' : 'open';
  }

  updateRealRelays() {
    const relays = [];
    if (this.entities.charger_relay) relays.push('charger ' + this.realRelayText('charger_relay'));
    if (this.entities.sockets_relay) relays.push('grid to sockets ' + this.realRelayText('sockets_relay'));
    const visible = this.connected && relays.length > 0;
    setText(this.$('real-relays'), visible ? 'Real relays now: ' + relays.join(', ') + '.' : '');
  }

  updateStatus(now) {
    const [title, reason] = this.describeStatus(now);
    setText(this.$('title'), title);
    setText(this.$('reason'), reason);
  }

  // [title, reason]
  describeStatus(now) {
    if (!this.entities.state) {
      return [
        'Shelly state not chosen',
        'Choose it in the card settings. Without it the card says nothing about the hook-up.',
      ];
    }
    if (now.shellyMissing) {
      return ['Shelly state not found', 'Card configuration problem: it says nothing about the hook-up.'];
    }
    if (!this.connected) {
      return [
        'Hook-up not connected',
        'The sockets run on battery. If only the Shelly wifi is missing, the script carries on by itself.',
      ];
    }
    if (this.state === 'START') return ['Shelly starting', 'The script is reading the stored settings.'];
    if (this.isKnown('mode') && this.mode === 'OVERRIDE') {
      return [
        'Automation paused',
        'A relay was moved by hand. The automation does not act until the override ends.',
      ];
    }
    if (this.state === 'MAN') {
      const hint = this.entities.simulated_relays ? 'Move the simulated relays in the diagram. ' : '';
      return ['Manual control', hint + 'The automation does not act.'];
    }
    if (this.state === 'ISL') return ['Sockets on battery' + this.islandCause(), this.describeReturn(now)];
    if (this.state === 'NOCH') {
      return [
        'On grid, charging paused',
        'Sockets and charger together exceed the limit. The sockets come first.',
      ];
    }
    return ['On grid, battery charging', this.describeMargin(now)];
  }

  // Why the sockets run on battery, as the end of a title. Empty if the script gives no cause.
  islandCause() {
    const cause = ISLAND_CAUSES[this.entity('reason')?.state];
    return cause ? ', ' + cause : '';
  }

  // When the sockets go back to the grid
  describeReturn(now) {
    if (!now.returnThresholdKnown) return 'Back to the grid when the load drops.';
    const threshold = this.format(now.returnThreshold, 1) + ' A';
    const delay = this.settings.return_delay + ' min';
    if (
      this.isKnown('inverter_output_current') &&
      this.number('inverter_output_current') <= now.returnThreshold
    ) {
      return `Back to the grid after ${delay} in a row below ${threshold}.`;
    }
    return `Back to the grid once the sockets stay below ${threshold} for ${delay}.`;
  }

  // How far the hook-up is from its limit
  describeMargin(now) {
    const limit = this.settings.hook_up_limit;
    if (!this.isConfigured('charger_current', 'inverter_input_current') || !this.entities.hook_up_limit) {
      return '';
    }
    if (!now.hookUpCurrentKnown) return 'Current not measured: the margin left is unknown.';
    if (!this.isKnown('hook_up_limit')) return 'Limit not available: the margin left is unknown.';
    if (this.heat >= 0.7 && now.hookUpCurrent > limit) return 'Close to the limit: charging will pause soon.';
    return this.format(Math.max(0, limit - now.hookUpCurrent), 1) + ' A left before the limit.';
  }

  // ---- Overview: alerts

  // These are computed here, so they exist only while the card is open.

  // Seconds for which a condition has been true without interruption, as far as the card can know.
  // changedAt: when Home Assistant says that it began. Without it, the count starts when the card first sees it.
  secondsHeld(name, isTrue, changedAt) {
    if (!isTrue) {
      delete this.heldConditions[name];
      return 0;
    }
    let held = this.heldConditions[name];
    if (!held || held.changedAt !== changedAt) {
      held = this.heldConditions[name] = { changedAt, firstSeen: Date.now() };
    }
    const start = Math.min(held.firstSeen, changedAt ? Date.parse(changedAt) : Infinity);
    return (Date.now() - start) / 1000;
  }

  // ---- Version and configuration of the script

  // Reads them when the card opens, when the Shelly or the script comes back, and again while something is wrong
  readScript() {
    const { _hass: hass } = this.host;
    const device = hass.entities?.[this.entities.state]?.device_id;
    if (!this.connected) this.scriptRead.offline = this.entity('state')?.last_changed;
    if (!this.connected || !device || !hass.services?.shelly?.get_kvs_value) return;

    const started = `${device} ${this.scriptRead.offline || 0} ${this.entity('script')?.last_changed}`;
    const first = !this.scriptRead.started && !this.scriptRead.offline;
    if (this.scriptRead.started !== started) {
      this.scriptRead.started = started;
      this.scriptRead.next = first ? 0 : Date.now() + SCRIPT_START;
    }
    if (Date.now() < this.scriptRead.next) return;
    this.scriptRead.next = Infinity;
    this.loadScript(device)
      .catch((error) => {
        // Only this error says that the key is not there: a script from before the versions
        if (error.translation_key === 'rpc_call_error') return { version: null, missing: [] };
        console.warn('grid-battery-card script', error.message);
        return null; // unknown: no alert
      })
      .then((script) => {
        this.script = script;
        const wrong = !script || this.scriptIsOld() || script.missing.length;
        if (wrong) this.scriptRead.next = Math.min(this.scriptRead.next, Date.now() + SCRIPT_RETRY);
        if (this.running) this.update();
      });
  }

  async loadScript(device) {
    const { response } = await this.host._hass.callWS({
      type: 'call_service',
      domain: 'shelly',
      service: 'get_kvs_value',
      service_data: { device_id: device, key: SCRIPT_KEY },
      return_response: true,
    });
    // Stored as text: Home Assistant already decodes it, but do not depend on that
    const { version, missing } = typeof response.value === 'string' ? JSON.parse(response.value) : response.value;
    return { version: typeof version === 'string' ? version : null, missing: [].concat(missing || []).map(String) };
  }

  // A script built by hand is "dev": nothing to compare
  scriptIsOld() {
    if (!this.script || this.script.version === 'dev') return false;
    return !this.script.version || isOlder(this.script.version, MINIMUM_SCRIPT);
  }

  // Which alerts are on, by key
  evaluateAlerts() {
    const is = (key, value) => this.entity(key)?.state === value;
    const offline = is('state', 'unavailable');
    const onBattery = offline || is('state', 'ISL') || is('sockets_relay', 'off');

    const highLoad =
      onBattery && this.highLoadPower > 0 && this.number('inverter_output_power') > this.highLoadPower;
    const highLoadSeconds = this.secondsHeld('highLoad', highLoad);
    const unreachable =
      this.secondsHeld('offline', offline, this.entity('state')?.last_changed) >= OFFLINE_DELAY;
    const lastHeat = unreachable ? this.lastHeatBeforeOffline() : undefined;

    // Either one is enough, so the count starts from the one that began first
    const inactiveSince = [is('state', 'START') && 'state', is('script', 'off') && 'script']
      .filter(Boolean)
      .map((key) => this.entity(key).last_changed)
      .sort()[0];

    return {
      manual_mode: is('mode', 'MANUAL'),
      on_battery: is('state', 'ISL'),
      override: is('mode', 'OVERRIDE'),
      breaker_tripped: lastHeat >= HOT_BREAKER,
      shelly_unreachable: lastHeat === null,
      battery_low: onBattery && this.number('battery_charge', 100) <= BATTERY_LOW,
      high_load: highLoadSeconds >= this.highLoadDelay && highLoad,
      shelly_protection: is('state', 'ISL') && is('reason', 'Shelly protection'),
      script_old: this.connected && this.scriptIsOld(),
      script_not_configured: this.connected && this.script?.missing.length > 0,
      protection_inactive: this.secondsHeld('inactive', !!inactiveSince, inactiveSince) >= START_DELAY,
    };
  }

  // Estimated breaker heat just before the Shelly went offline. undefined: still loading, or not configured.
  // null: not in the history. The entity itself is unavailable by then, so only the history has it.
  lastHeatBeforeOffline() {
    const id = this.entities.breaker_heat;
    const offlineSince = this.entity('state').last_changed;
    if (!id) return undefined;
    if (this.lastHeat.offlineSince !== offlineSince) {
      const retry = this.lastHeat.offlineSince === null; // keep the alert on screen meanwhile
      const request = (this.lastHeat = { offlineSince, value: retry ? null : undefined });
      this.loadLastHeat(id, offlineSince)
        .catch((error) => {
          console.warn('grid-battery-card history', error.message);
          setTimeout(() => (request.offlineSince = null), HISTORY_REFRESH); // then try again
          return null;
        })
        .then((value) => {
          request.value = value;
          if (this.lastHeat === request && this.running) this.update();
        });
    }
    return this.lastHeat.value;
  }

  // Looks further back only if needed: after a restart of Home Assistant the recent history has no value
  async loadLastHeat(id, offlineSince) {
    for (const period of LAST_HEAT_PERIODS) {
      const history = await this.host._hass.callWS({
        type: 'history/history_during_period',
        start_time: new Date(Date.parse(offlineSince) - period).toISOString(),
        end_time: new Date(offlineSince).toISOString(),
        entity_ids: [id],
        minimal_response: true,
        no_attributes: true,
      });
      const values = (history[id] || []).map((entry) => parseFloat(entry.s)).filter((value) => !isNaN(value));
      if (values.length) return values.at(-1);
    }
    return null;
  }

  // The alerts that are on. actions: [label of the button, what it does].
  activeAlerts(now) {
    const { return_delay: delay, override_duration: duration } = this.settings;
    const backToAuto = this.entities.mode ? [['Back to AUTO', () => this.setMode('AUTO')]] : [];
    const threshold = this.format(now.returnThreshold, 1);

    const alerts = {
      manual_mode: {
        title: 'Manual mode',
        text: 'The limit is not protected.',
        actions: backToAuto,
      },
      on_battery: {
        title: 'Running on battery' + this.islandCause(),
        text: now.returnThresholdKnown
          ? `Back to the grid after ${delay} min below ${threshold} A.`
          : 'Back to the grid when the load drops.',
      },
      override: {
        title:
          'Automation paused' +
          (this.isKnown('override_duration') ? ' for ' + formatDuration(duration * 60) : ''),
        text: 'The limit is not protected.',
        actions: backToAuto,
      },
      breaker_tripped: {
        title: 'The hook-up breaker may have tripped',
        text: `The Shelly went offline with the breaker at ${this.format(100 * this.lastHeat.value)}% of its limit, by the estimate.`,
        danger: true,
      },
      shelly_unreachable: {
        title: 'Shelly unreachable',
        text: 'The last breaker heat is not in the history: the hook-up breaker may have tripped.',
      },
      battery_low: {
        title:
          'Battery low and no grid' +
          (this.isKnown('battery_charge') ? `, ${this.format(now.batteryCharge)}%` : ''),
        text: 'Reduce the load or connect the hook-up.',
        danger: true,
      },
      high_load: {
        title: 'Load close to the inverter limit',
        text: this.isKnown('inverter_output_power')
          ? this.format(this.number('inverter_output_power')) + ' W from the battery.'
          : '',
        danger: true,
      },
      shelly_protection: {
        title: 'The Shelly opened K1 for its own protection',
        text: 'Check temperature and load.',
        danger: true,
      },
      script_old: {
        title: 'The script on the Shelly is too old for this card',
        text: `It is ${this.script?.version || 'without a version'}, the card needs ${MINIMUM_SCRIPT} or later. Install the one of the latest release.`,
      },
      script_not_configured: {
        title: 'The script on the Shelly is not configured',
        text: `Missing or wrong in the Shelly KVS: ${this.script?.missing.join(', ')}. Correct it, then restart the script.`,
      },
      protection_inactive: {
        title: 'Protection inactive',
        text: 'The script on the Shelly is stopped or does not start.',
        danger: true,
      },
    };
    const active = this.evaluateAlerts();
    return Object.entries(alerts)
      .filter(([key]) => active[key])
      .map(([, alert]) => ({ actions: [], danger: false, ...alert }));
  }

  updateAlerts(now) {
    const alerts = this.activeAlerts(now);
    const list = this.$('alerts');

    // Rebuilt only when the titles change, so that a button does not vanish under the finger
    const signature = alerts.map((alert) => alert.title).join('|');
    if (signature !== this.shownAlerts) {
      this.shownAlerts = signature;
      list.innerHTML = alerts
        .map(({ title, danger, actions }) => {
          const buttons = actions.map(([label]) => `<button>${label}</button>`).join('');
          return `
            <div class="alert${danger ? ' danger' : ''}">
              <div><b>${title}</b><span></span></div>
              <div class="row">${buttons}</div>
            </div>`;
        })
        .join('');
    }

    [...list.children].forEach((element, i) => {
      setText(element.querySelector('span'), alerts[i].text);
      element.querySelectorAll('button').forEach((button, j) => {
        button.onclick = alerts[i].actions[j][1];
      });
    });
  }

  // ---- Overview: hook-up, controls, battery

  updateHookUp(now) {
    const limit = this.settings.hook_up_limit;
    const current = now.hookUpCurrent;
    this.$('hook-up-current').innerHTML = this.hookUpCurrentHtml(now);

    const measured = this.connected && now.hookUpCurrentKnown && this.isKnown('hook_up_limit');
    const level = current > limit ? 'danger' : current > 0.9 * limit ? 'warning' : '';
    setBar(this.$('hook-up-bar'), measured ? current / limit : 0, level);

    let text = '';
    if (!now.shellyMissing && !this.connected) {
      text = 'The limit can be set when the Shelly is connected.';
    } else if (!now.shellyMissing) {
      text = this.hookUpPowerText(now, 'Power not available');
      if (this.isKnown('hook_up_limit') && limit === SHELLY_MAXIMUM) text += '. 10 A is the Shelly maximum.';
    }
    setText(this.$('hook-up-text'), text);
  }

  hookUpCurrentHtml(now) {
    if (now.shellyMissing) return 'Unknown';
    if (!this.connected) return 'Not connected';
    const current = now.hookUpCurrentKnown ? this.format(now.hookUpCurrent, 1) : 'n/a';
    if (this.entities.hook_up_limit) {
      const limit = this.isKnown('hook_up_limit') ? this.format(this.settings.hook_up_limit) : '?';
      return `${current} <span>of ${limit} A</span>`;
    }
    return now.hookUpCurrentKnown ? `${current} <span>A</span>` : current;
  }

  // Sum of the two Shelly channels, or the sensor of the total when they are not configured
  hookUpPowerText(now, unknownText) {
    if (!this.isConfigured('charger_power', 'inverter_input_power')) {
      return this.reading('hook_up_power', 0, 'W');
    }
    return now.hookUpPowerKnown ? this.format(now.hookUpPower) + ' W' : unknownText;
  }

  updateControls() {
    const mode = this.isKnown('mode') ? this.mode : '';
    const overridden = this.connected && mode === 'OVERRIDE';
    const press = (button, pressed) => button.setAttribute('aria-pressed', pressed);

    for (const button of this.$('limit-buttons').children) {
      const chosen =
        this.isKnown('hook_up_limit') && Number(button.dataset.limit) === this.settings.hook_up_limit;
      press(button, chosen);
    }
    for (const button of this.$('mode-buttons').children) press(button, button.dataset.mode === mode);

    const buttons = '.segments button, .stepper-buttons button, #restore-defaults, #override button';
    for (const button of this.root.querySelectorAll(buttons)) button.disabled = !this.connected;
    for (const [key, { id }] of Object.entries(STEPPERS)) {
      // A step from an unknown value would write a wrong one
      const disabled = !this.connected || !this.isKnown(key);
      this.$(id + '-minus').disabled = disabled;
      this.$(id + '-plus').disabled = disabled;
    }

    this.$('control').classList.toggle('overridden', overridden);
    this.$('mode-buttons').hidden = overridden;
    this.$('override').hidden = !overridden;
    if (overridden) this.updateOverride();
    setText(this.$('mode-text'), this.describeMode(mode, overridden));
  }

  // Time left before the automation starts again
  updateOverride() {
    const known = this.isKnown('override_duration');
    const duration = 60 * this.settings.override_duration;
    const elapsed = (Date.now() - new Date(this.entity('mode').last_changed)) / 1000;
    const left = Math.max(0, duration - elapsed);
    setVisible(this.$('override-bar'), known);
    setBar(this.$('override-bar'), left / duration, 'warning');
    setText(
      this.$('override-text'),
      known ? `Back to automatic by itself in about ${formatDuration(left)}.` : '',
    );
  }

  describeMode(mode, overridden) {
    const manual = mode === 'MANUAL';
    if (!mode) return 'Mode not available.';
    if (!this.entities.simulated_relays) {
      if (manual) return 'It stays like this until you choose Automatic.';
      return overridden ? '' : 'The Shelly decides.';
    }
    if (overridden) return 'You can still move the simulated relays in the diagram.';
    if (manual) {
      return 'Move the simulated relays in the diagram. It stays like this until you choose Automatic.';
    }
    return 'The Shelly decides. Tapping a simulated relay in the diagram starts an override.';
  }

  updateBattery(now) {
    const charge = now.batteryCharge;
    setText(this.$('battery-charge'), this.isKnown('battery_charge') ? this.format(charge) + '%' : 'n/a');
    setBar(this.$('battery-bar'), charge / 100, charge <= 20 ? 'danger' : '');
    setText(this.$('battery-text'), this.describeBattery());
  }

  describeBattery() {
    if (!this.entities.battery_current) return this.reading('battery_power', 0, 'W');
    if (!this.isKnown('battery_current')) return 'Current not available';
    const current = this.number('battery_current');
    if (Math.abs(current) < 0.05) return 'Idle';
    const direction = current > 0 ? 'Charging' : 'Discharging';
    const power = this.isKnown('battery_power')
      ? ` (${this.format(Math.abs(this.number('battery_power')))} W)`
      : '';
    return `${direction} at ${this.format(Math.abs(current), 1)} A${power}`;
  }

  // ---- Overview: diagram

  // Power to choose which icons and lines are active. Without a power entity it comes from the current.
  // Never shown as a number.
  activity(powerKey, currentKey, voltage) {
    return this.entities[powerKey] ? this.number(powerKey) : this.number(currentKey) * voltage;
  }

  updateFlows(now) {
    const charger = now.chargerOn ? this.activity('charger_power', 'charger_current', GRID_VOLTAGE) : 0;
    const inverterOutput = this.activity('inverter_output_power', 'inverter_output_current', GRID_VOLTAGE);
    const inverterOnBattery = !now.socketsOn && !now.shellyMissing;

    const power = {
      gridToInverter: now.socketsOn
        ? this.activity('inverter_input_power', 'inverter_input_current', GRID_VOLTAGE)
        : 0,
      gridToCharger: charger,
      chargerToBattery:
        now.chargerOn && this.entities.charger_output_current ? now.chargerOutputPower : charger,
      batteryToInverter: inverterOnBattery ? inverterOutput / INVERTER_EFFICIENCY : 0,
      inverterToSockets: inverterOutput,
      batteryToLoads: now.loadsPower,
      solarToBattery: this.activity('solar_power', 'solar_current', now.batteryVoltage),
      alternatorToBattery: this.activity('alternator_power', 'alternator_current', now.batteryVoltage),
    };
    for (const [name, line] of Object.entries(this.flow.lines)) {
      line.power = this.hasLine[name] && !(power[name] < 2) ? power[name] : 0; // under 2 W: off
    }
    this.flow.lines.inverterToSockets.source = now.socketsOn ? 'grid' : 'battery';
  }

  // Icons and their texts
  updateNodes(now) {
    const inverterActive =
      this.number(
        this.entities.inverter_output_current ? 'inverter_output_current' : 'inverter_output_power',
      ) > 0;
    const inverter = {
      value: this.reading('inverter_output_current', 1, 'A'),
      detail: this.reading('inverter_output_power', 0, 'W'),
      active: inverterActive,
    };
    const nodes = {
      hookUp: {
        value: this.hookUpNodeText(now),
        detail: this.connected ? this.hookUpPowerText(now, 'n/a') : '',
        active: this.connected,
      },
      solar: {
        value: this.reading('solar_current', 1, 'A'),
        detail: this.reading('solar_power', 0, 'W'),
        active: this.activity('solar_power', 'solar_current', now.batteryVoltage) > 0,
      },
      alternator: {
        value: this.reading('alternator_current', 1, 'A'),
        detail: this.reading('alternator_power', 0, 'W'),
        active: this.activity('alternator_power', 'alternator_current', now.batteryVoltage) > 0,
      },
      inverter,
      charger: {
        value: now.chargerOn ? this.reading('charger_current', 1, 'A') : now.shellyMissing ? 'n/a' : 'off',
        detail: now.chargerOn ? this.reading('charger_power', 0, 'W') : '',
        active: now.chargerOn,
      },
      battery: {
        value: (this.number('battery_current') > 0.05 ? '+' : '') + this.reading('battery_current', 1, 'A'),
        detail: this.reading('battery_power', 0, 'W'),
        active: true,
      },
      sockets: inverter,
      loads: {
        value: now.loadsPowerKnown ? this.format(now.loadsPower / now.batteryVoltage, 1) + ' A' : 'n/a',
        detail: now.loadsPowerKnown ? this.format(now.loadsPower) + ' W' : '',
        active: true,
      },
    };
    for (const [name, { value, detail, active }] of Object.entries(nodes)) {
      this.$('icon-' + name).classList.toggle('inactive', !active);
      setText(this.$('value-' + name), value);
      setText(this.$('detail-' + name), detail);
    }

    const charge = now.batteryCharge;
    setText(this.$('battery-percent'), this.isKnown('battery_charge') ? this.format(charge) + '%' : '?');
    this.$('battery-level').setAttribute('width', (52 * charge) / 100);
    this.$('battery-level').setAttribute('fill', charge <= 20 ? '#d3423a' : '#1fa884');
  }

  hookUpNodeText(now) {
    if (!this.isConfigured('charger_current', 'inverter_input_current')) return '';
    if (now.shellyMissing) return 'n/a';
    if (!this.connected) return 'none';
    return now.hookUpCurrentKnown ? this.format(now.hookUpCurrent, 1) + ' A' : 'n/a';
  }

  updateRelays(now) {
    for (const [name, closed] of Object.entries({ sockets: now.socketsOn, charger: now.chargerOn })) {
      const relay = this.$('relay-' + name);
      relay.setAttribute('aria-checked', closed);
      relay.setAttribute('aria-disabled', !this.connected);
      relay.classList.toggle('open', this.connected && !closed);
      relay.classList.toggle('unavailable', !this.connected);
    }
  }

  // ---- Technical view

  updateTechnical(now) {
    const {
      breaker_margin: margin,
      hook_up_limit: limit,
      return_delay: delay,
      override_duration: duration,
    } = this.settings;
    for (const button of this.$('margin-buttons').children) {
      const chosen =
        this.isKnown('breaker_margin') && Math.abs(Number(button.dataset.margin) - margin) < 0.001;
      button.setAttribute('aria-pressed', chosen);
    }
    setText(this.$('margin-text'), this.describeBreakerMargin());
    setText(this.$('limit-value'), this.isKnown('hook_up_limit') ? this.format(limit) + ' A' : 'n/a');
    setText(this.$('delay-value'), this.isKnown('return_delay') ? delay + ' min' : 'n/a');
    setText(
      this.$('duration-value'),
      this.isKnown('override_duration') ? formatDuration(duration * 60) : 'n/a',
    );
    const heatKnown = this.connected && this.isKnown('breaker_heat');
    setText(this.$('heat-value'), heatKnown ? this.format(this.heat * 100) + '%' : 'n/a');

    this.updateAutomationRows(now);
    this.updateConnectionRows(now);

    if (Date.now() - this.heatHistoryTime > HISTORY_REFRESH) {
      this.heatHistoryTime = Date.now();
      this.loadHeatHistory();
    }
  }

  describeBreakerMargin() {
    if (!this.isKnown('breaker_margin')) return 'n/a';
    const margin = this.settings.breaker_margin;
    const descriptions = {
      1.05: '1.05: default, keeps a margin for sudden loads. ',
      1.13: '1.13: fewer switches to battery, no margin for sudden loads. ',
      1.17: '1.17: uses more, with a higher risk of a trip. ',
    };
    const description = descriptions[margin] || this.format(margin, 2) + '. ';
    if (!this.isKnown('hook_up_limit')) return description;
    return description + `Tolerates ${this.format(this.toleratedCurrent(), 1)} A continuous.`;
  }

  // rows: [installed, label, value]
  showRows(list, rows) {
    const visible = rows.filter(([installed]) => installed);
    setVisible(list.closest('section'), visible.length);
    if (list.children.length !== visible.length * 2) {
      list.innerHTML = visible.map(() => '<dt></dt><dd></dd>').join('');
    }
    visible.forEach(([, label, value], i) => {
      setText(list.children[2 * i], label);
      setText(list.children[2 * i + 1], value);
    });
  }

  // The value only while the Shelly answers
  ifConnected(value) {
    return this.connected ? value : 'n/a';
  }

  // Row with the simulated state, the real one, or both
  relayRow(label, name, realKey) {
    const simulated = this.entities.simulated_relays;
    const real = this.entities[realKey];
    const states = [];
    if (simulated) states.push(this.closed[name] ? 'closed' : 'open');
    if (real) states.push(this.realRelayText(realKey));

    let kind = ', real';
    if (simulated) kind = real ? ', simulated / real' : ', simulated';
    return [simulated || real, label + kind, this.ifConnected(states.join(' / '))];
  }

  updateAutomationRows(now) {
    const { entities } = this;
    const mode = this.isKnown('mode') ? this.mode : 'n/a';
    const reason = this.isKnown('reason') ? this.entity('reason').state || 'none' : 'n/a';
    const thresholdKnown = this.isKnown('hook_up_limit') && this.isKnown('breaker_margin');
    const threshold = thresholdKnown ? this.format(now.returnThreshold, 2) + ' A' : 'n/a';
    this.showRows(this.$('automation-rows'), [
      [entities.state, 'State', this.ifConnected(STATE_NAMES[this.state])],
      [entities.reason, 'Reason', this.ifConnected(reason)],
      [entities.mode, 'Mode', this.ifConnected(mode)],
      this.relayRow('K0 charger', 'charger', 'charger_relay'),
      this.relayRow('K1 grid to sockets', 'sockets', 'sockets_relay'),
      [entities.charger_current, 'I0, charger', this.ifConnected(this.reading('charger_current', 2, 'A'))],
      [
        entities.inverter_input_current,
        'I1, inverter input',
        this.ifConnected(this.reading('inverter_input_current', 2, 'A')),
      ],
      [
        entities.inverter_output_current,
        'IL, inverter output',
        this.reading('inverter_output_current', 2, 'A'),
      ],
      [
        entities.hook_up_limit && entities.breaker_margin,
        'Lr, return threshold',
        this.ifConnected(threshold),
      ],
    ]);
  }

  updateConnectionRows(now) {
    const { entities } = this;
    const deviceText = (missing, connected) => {
      if (missing) return 'not configured';
      return connected ? 'connected' : 'unreachable';
    };
    const known = (key, text) => (this.isKnown(key) ? text : 'n/a');
    const scriptVersion = this.script ? this.script.version || 'unknown, old' : 'n/a';
    this.showRows(this.$('connection-rows'), [
      [entities.state, 'Shelly 2PM', deviceText(now.shellyMissing, this.connected)],
      [
        entities.script,
        'Script',
        this.ifConnected(known('script', this.isOn('script') ? 'running' : 'stopped')),
      ],
      [
        entities.inverter_output_current,
        'EM Mini',
        deviceText(!this.entity('inverter_output_current'), this.isKnown('inverter_output_current')),
      ],
      [
        entities.shelly_temperature,
        '2PM temperature',
        known('shelly_temperature', this.format(this.number('shelly_temperature'), 1) + ' °C'),
      ],
      [entities.state, 'Version, script / card', this.ifConnected(scriptVersion) + ' / ' + VERSION],
    ]);
  }

  // ---- Technical view: chart of the estimated heat

  async loadHeatHistory() {
    const id = this.entities.breaker_heat;
    if (!id) return;
    try {
      const end = Date.now();
      const start = end - HISTORY_DURATION;
      const history = await this.host._hass.callWS({
        type: 'history/history_during_period',
        start_time: new Date(start).toISOString(),
        end_time: new Date(end).toISOString(),
        entity_ids: [id],
        minimal_response: true,
        no_attributes: true,
      });
      // lu, lc: seconds of the last update and of the last change
      const changes = (history[id] || []).map((entry) => ({
        time: (entry.lu || entry.lc) * 1000,
        value: parseFloat(entry.s),
      }));
      this.heatHistory = this.sampleHistory(changes, start);
      this.drawHeatChart();
    } catch (error) {
      console.warn('grid-battery-card history', error.message);
    }
  }

  // Home Assistant sends only the changes: repeat the last value at regular intervals.
  // Points before the first known value are left out.
  sampleHistory(changes, start) {
    const interval = HISTORY_DURATION / HISTORY_POINTS;
    const samples = [];
    let next = 0;
    let value = NaN;
    for (let i = 1; i <= HISTORY_POINTS; i++) {
      const time = start + i * interval;
      while (next < changes.length && changes[next].time <= time) {
        value = changes[next].value;
        next++;
      }
      if (!isNaN(value)) samples.push(value);
    }
    return samples;
  }

  drawHeatChart() {
    const chart = this.$('heat-chart');
    const width = chart.clientWidth;
    const height = 170;
    if (!width) return;

    const highest = 1.2; // top of the chart, 1 = breaker at its limit
    const yOf = (heat) => height - 8 - (heat / highest) * (height - 20);
    const xOf = (i) => (i / (HISTORY_POINTS - 1)) * (width - 2);
    const first = HISTORY_POINTS - this.heatHistory.length;

    const horizontal = (heat) =>
      `<line x1="0" x2="${width}" y1="${yOf(heat)}" y2="${yOf(heat)}" stroke="var(--line)" stroke-width="1" />`;
    const threshold = (heat, label) => horizontal(heat) + `<text x="0" y="${yOf(heat) - 4}">${label}</text>`;
    const points = this.heatHistory
      .map((heat, i) => xOf(first + i).toFixed(1) + ',' + yOf(Math.min(highest, heat)).toFixed(1))
      .join(' ');

    chart.setAttribute('viewBox', `0 0 ${width} ${height}`);
    chart.innerHTML = `
      ${threshold(0.8, '80% charging stops')}
      ${threshold(1, '100% to battery')}
      ${horizontal(0)}
      <polyline points="${points}" fill="none" stroke="var(--active)" stroke-width="2" stroke-linejoin="round" />`;
  }

  // ---- Animation

  start() {
    if (this.running) return;
    this.running = true;
    this.flow.start();
    this.lastFrame = performance.now();
    requestAnimationFrame((time) => this.frame(time));
  }

  stop() {
    this.running = false;
    this.flow.stop();
  }

  frame(time) {
    if (!this.running) return;
    const seconds = clamp((time - this.lastFrame) / 1000, 0, 0.1);
    this.lastFrame = time;

    this.sinceUpdate += seconds;
    if (this.sinceUpdate > 5) {
      this.sinceUpdate = 0;
      this.update();
    }
    if (!this.technical) {
      this.flow.paint(seconds);
      this.turnFan(seconds);
    }
    requestAnimationFrame((next) => this.frame(next));
  }

  // The fan of the inverter: faster with the load on battery, slow on the grid, still without load
  turnFan(seconds) {
    const { batteryToInverter, inverterToSockets } = this.flow.lines;
    let wanted = 0; // degrees per second
    if (batteryToInverter.power > 0) wanted = 200 + batteryToInverter.power * 0.35;
    else if (inverterToSockets.power > 0) wanted = 70;
    this.fanSpeed += (wanted - this.fanSpeed) * (1 - Math.exp(-seconds * 1.5));

    if (this.flow.reducedMotion.matches) return;
    this.fanAngle = (this.fanAngle + this.fanSpeed * seconds) % 360;
    this.$('inverter-fan').setAttribute('transform', `rotate(${this.fanAngle.toFixed(1)} 54 38)`);
  }
}

// ---------------------------------------------------------------- 8. GridBatteryCard

// What Home Assistant expects from a card:
// https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card/
class GridBatteryCard extends HTMLElement {
  // Configuration of a card just added from the picker: the usual entities that exist
  static getStubConfig(hass) {
    const existing = Object.entries(USUAL_ENTITIES).filter(([, id]) => hass && hass.states[id]);
    return { view: 'overview', entities: Object.fromEntries(existing) };
  }

  static getConfigForm() {
    const view = {
      name: 'view',
      selector: {
        select: {
          mode: 'dropdown',
          options: [
            { value: 'overview', label: 'Overview' },
            { value: 'technical', label: 'Technical' },
          ],
        },
      },
    };
    const groups = SETTINGS_GROUPS.map(({ title, icon, expanded, entities }) => ({
      type: 'expandable',
      name: 'entities',
      title,
      icon,
      expanded,
      schema: entities.map(([name, domain]) => ({ name, selector: { entity: { filter: { domain } } } })),
    }));
    const number = (name, max, unit) => ({
      name,
      selector: { number: { min: 0, max, mode: 'box', unit_of_measurement: unit } },
    });
    const alerts = {
      type: 'expandable',
      name: '', // these two are not under `entities`
      title: 'Alerts',
      icon: 'mdi:alert',
      expanded: false,
      schema: [number('high_load_power', 20000, 'W'), number('high_load_delay', 600, 's')],
    };
    return {
      schema: [view, ...groups, alerts],
      computeLabel: (field) => SETTINGS_LABELS[field.name],
    };
  }

  setConfig(config) {
    this._config = config || {};
    if (!this._view) return;
    this._view.stop();
    this._view = null;
    this._createView();
  }

  getCardSize() {
    return 12;
  }

  getGridOptions() {
    return { columns: 'full' };
  }

  // Called at every change of any entity
  set hass(hass) {
    this._hass = hass;
    this._createView();
    const theme = hass.themes && hass.themes.darkMode ? 'dark' : 'light';
    if (this._theme !== theme) {
      this._theme = theme;
      this.style.colorScheme = theme;
      this._view?.flow.readColors();
    }
    this._view?.update();
  }

  connectedCallback() {
    this._createView();
    this._view?.start();
  }

  disconnectedCallback() {
    this._view?.stop();
  }

  // The view needs the data, and a place on the page to measure the diagram
  _createView() {
    if (!this._view && this._hass && this.isConnected) this._view = new CardView(this, this._config);
  }
}

if (!customElements.get('grid-battery-card')) customElements.define('grid-battery-card', GridBatteryCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'grid-battery-card',
  name: 'Grid and battery',
  description:
    'Power flow and settings of Caravantic Grid. Needs the script on a Shelly 2PM: dry run, simulated relays',
  documentationURL:
    'https://github.com/nos86/caravantic-grid/blob/main/integrations/home-assistant/README.md',
});
