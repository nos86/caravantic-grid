// DRY RUN: runs the Core on real measurements with SIMULATED relays.
// There is no command to the real relays here. The hook-up is NOT protected during the dry run.
// Read it from a browser: http://<ip>/script/<id>/log  (state changes)  and  /min  (one row per minute)
// Settings and state go through the Shelly virtual components listed in VC. Anything can write them:
// the Shelly web page or app, RPC calls, Home Assistant.

var VERSION = "dev";               // build.sh writes the version of the release
var EM_URL = null, missing = [];   // from the KVS, see readInstallation

// read: L N K TOVR; read and written: mode; written: st th why
var VC = { L: "number:200", N: "number:201", K: "number:202", TOVR: "number:203", mode: "enum:200",
  st: "enum:201", th: "number:204", why: "text:200", relays: "enum:202" };
var REL = ["NONE", "K0", "K1", "K0+K1"]; // closed simulated relays, dry run only
var H = {}, seen = {}, quietMode = 0, quietRel = 0;  // handles, last values read or written, pause before reading mode / relays again
var N_EV = 15, N_MIN = 30, N_SAVE = 8; // on the 2PM each minute row takes about 170 bytes out of 25 KB

var V = [true, true];              // simulated relays
var realPrev = null;               // last state of the real relays
var em = 0, emAt = -999, emBusy = false;
var now = 0, last = null, acc = 0; // elapsed seconds, clock
var xr = [0, 0, 0], thr = 0;       // heat computed from the real currents
var changed = false, lowered = false;
var evs = [], evN = 0, mins = [], minN = 0; // ring buffers
var saved = "", dirty = false, savedAt = -999;
var M = null;                      // maxima of the current minute
var temp = null;

function r2(v) { return Math.round(v * 100) / 100; }
function clock() {
  var s = Shelly.getComponentStatus("sys");
  return s && s.unixtime ? s.unixtime : -now;  // negative = clock not synchronised yet
}
function ring(buf, n, max, first) {  // rows from oldest to newest, starting at "first"
  var s = "", i = n > max ? n - max : 0;
  if (first > i) i = first;
  for (; i < n; i++) s += buf[i % max] + "\n";
  return s;
}
function logEvent(a, b, why, I0, I1) {
  var r = clock() + "," + a + ">" + b + "," + why + "," + r2(C.th) + "," + r2(thr) + "," +
    r2(I0) + "," + r2(I1) + "," + r2(em) + "," + temp + "," + P.L;
  evs[evN % N_EV] = r; evN++;
  dirty = true;
  print("[dry-run] " + r);
}
function save() {                 // writes to flash only after an event, at most every 60 s
  if (!dirty || now - savedAt < 60) return;
  dirty = false; savedAt = now;
  Script.storage.setItem("ev", ring(evs, evN, N_EV, evN - N_SAVE).slice(0, 1024));
}

function setParams(o) {
  if (typeof o.L === "number" && o.L >= 2 && o.L <= 10) { if (o.L !== P.L) { changed = true; lowered = o.L < P.L; } P.L = o.L; }
  if (typeof o.N === "number" && o.N >= 11 && o.N <= 60) P.N = o.N;
  if (typeof o.K === "number" && o.K >= 1.05 && o.K <= 1.17) P.K = o.K;
  if (typeof o.TOVR === "number" && o.TOVR >= 15 && o.TOVR <= 480) P.TOVR = o.TOVR;
  if (o.mode === "AUTO" || o.mode === "MANUAL" || o.mode === "OVERRIDE") C.mode = o.mode;
}

function write(k, v) { if (H[k] && seen[k] !== v) { seen[k] = v; H[k].setValue(v); } }
function readVC() {               // values changed from outside
  var k, v, o;
  for (k in H) {
    if (k === "st" || k === "th" || k === "why" || (k === "mode" && now < quietMode) || (k === "relays" && now < quietRel)) continue;
    v = H[k].getValue();
    if (v === undefined || v === null || v === seen[k]) continue;
    seen[k] = v;
    if (k === "relays") { o = REL.indexOf(v); if (o >= 0) V = [o % 2 === 1, o > 1]; } // relay tapped on the dashboard
    else { o = {}; o[k] = v; setParams(o); }
  }
}
function writeVC() {
  if (seen.mode !== C.mode) { quietMode = now + 3; write("mode", C.mode); }
  var q = REL[(V[0] ? 1 : 0) + (V[1] ? 2 : 0)];
  if (seen.relays !== q) { quietRel = now + 3; write("relays", q); }
  write("st", C.st);
  write("th", Math.min(3, Math.round(Math.round(C.th * 20) * 5) / 100));
  write("why", C.why);
}

function readEm() {
  if (!EM_URL || emBusy) return;   // without an EM Mini the return from ISLAND happens after one hour
  emBusy = true;
  Shelly.call("HTTP.GET", { url: EM_URL, timeout: 3 }, function (r, err) {
    emBusy = false;
    if (err !== 0 || !r || r.code !== 200) return;
    try { // nothing may follow the catch: see shelly/build.sh
      r = JSON.parse(r.body).current;
      if (typeof r === "number") { em = r; emAt = now; }
    } catch (e) {}
  });
}

// The values of the installation are in the Shelly KVS: written once, they survive an update of the script.
// caravantic-em-mini: address of the EM Mini on the inverter output, or "none"
// caravantic-charger-amps: A drawn by the battery charger at full power
// caravantic-script is written here, for the card: version, and the keys above that are missing or wrong.
// Until they arrive, and for what is missing, the script runs without an EM Mini and with the default I_CHG.
function kvsGet(key, next) {
  Shelly.call("KVS.Get", { key: key }, function (r, err) { next(err === 0 && r ? r.value : undefined); });
}
function readInstallation() {
  kvsGet("caravantic-em-mini", function (v) {
    if (typeof v === "string" && v.length > 0 && v.indexOf("/") < 0 && v.indexOf(" ") < 0) {
      if (v !== "none") EM_URL = "http://" + v + "/rpc/EM1.GetStatus?id=0";
    } else missing.push("caravantic-em-mini");
    kvsGet("caravantic-charger-amps", function (a) {
      a = typeof a === "number" || typeof a === "string" ? Number(a) : 0;
      if (a > 0 && a <= 10) I_CHG = a; else missing.push("caravantic-charger-amps");
      if (missing.length) print("[dry-run] missing in the KVS: " + missing.join(" "));
      var s = JSON.stringify({ version: VERSION, missing: missing });
      kvsGet("caravantic-script", function (old) { // to flash only when it changes
        if (old !== s) Shelly.call("KVS.Set", { key: "caravantic-script", value: s });
      });
    });
  });
}

function minuteRow() {
  var s = Shelly.getComponentStatus("sys");
  mins[minN % N_MIN] = clock() + "," + C.st + "," + r2(M.th) + "," + r2(M.thr) + "," + r2(M.u / M.n) + "," +
    r2(M.ir) + "," + r2(M.il) + "," + temp + "," + (s ? s.ram_free : 0) + "," + M.lag;
  minN++;
}

function step(s0, s1) {
  var i, real = [s0.output, s1.output], ir0 = s0.output ? s0.current : 0, ir1 = s1.output ? s1.current : 0;
  var err = !s1.output && s1.errors && s1.errors.length > 0 ? true : false;
  var I0, I1, st = C.st, c0 = C.cmd[0], c1 = C.cmd[1];
  now++;
  if (realPrev === null) { V = [real[0], real[1]]; realPrev = [real[0], real[1]]; }
  for (i = 0; i < 2; i++) if (real[i] !== realPrev[i]) { V[i] = real[i]; realPrev[i] = real[i]; } // moved by hand, or Shelly protection
  I0 = V[0] ? ir0 : 0; I1 = V[1] ? ir1 : 0;
  thr = thermal(xr, ir0 + ir1);
  coreStep({ fb: V, I0: I0, I1: I1, IL: em, ilOk: now - emAt < 30, k1err: err, changed: changed, lowered: lowered });
  changed = false; lowered = false;
  if (C.st !== st) logEvent(st, C.st, C.why, I0, I1);
  // the simulated relay obeys the command; in MAN the Core gives none
  if (C.st !== "MAN") {
    if (C.st !== st || C.cmd[0] !== c0) V[0] = C.cmd[0];
    if (C.st !== st || C.cmd[1] !== c1) V[1] = C.cmd[1];
  }
  if (M === null) M = { th: 0, thr: 0, u: 0, n: 0, ir: 0, il: 0, lag: 0 };
  if (C.th > M.th) M.th = C.th;
  if (thr > M.thr) M.thr = thr;
  if (ir0 + ir1 > M.ir) M.ir = ir0 + ir1;
  if (em > M.il) M.il = em;
  M.u += (I0 + I1) * (I0 + I1); M.n++;
}

function tick() {
  var t = Shelly.getUptimeMs(), dt = last === null ? 1000 : t - last, n;
  var s0 = Shelly.getComponentStatus("switch", 0), s1 = Shelly.getComponentStatus("switch", 1);
  last = t;
  if (!s0 || !s1) return;
  temp = s1.temperature ? s1.temperature.tC : null;
  acc += dt; n = Math.round(acc / 1000); acc -= n * 1000;
  if (n > 5) n = 5;                 // catch up on missed cycles without blocking the Shelly
  readVC();
  while (n > 0) { step(s0, s1); n--; }
  writeVC();
  if (M !== null && dt - 1000 > M.lag) M.lag = dt - 1000;
  if (now % 2 === 0) readEm();
  if (M !== null && M.n >= 60) { minuteRow(); M = null; }
  save();
}

function reply(res, text) {
  res.code = 200; res.headers = [["Content-Type", "text/plain"]]; res.body = text; res.send();
}

saved = Script.storage.getItem("ev");
if (typeof saved !== "string") saved = "";
(function () {                    // startup: load the stored values without treating them as changes
  var k, h;
  for (k in VC) {
    h = Virtual.getHandle(VC[k]);
    if (!h) { print("[dry-run] missing " + VC[k]); continue; }
    H[k] = h; seen[k] = h.getValue();
    if (k === "L" || k === "N" || k === "K" || k === "TOVR") { h = {}; h[k] = seen[k]; setParams(h); }
  }
  changed = false; lowered = false;
})();
coreInit(seen.mode === "MANUAL" ? "MANUAL" : "AUTO");
HTTPServer.registerEndpoint("log", function (req, res) {
  reply(res, "# DRY RUN, no relay is commanded. Now " + C.st + " " + C.mode + " th " + r2(C.th) + " th_real " + r2(thr) +
    " simulated K0=" + V[0] + " K1=" + V[1] + " L=" + P.L + " version " + VERSION +
    (missing.length ? "\n# MISSING IN THE KVS: " + missing.join(" ") : "") + "\n# before the last restart:\n" + saved +
    "# time,transition,reason,th,th_real,I0,I1,IL,temp,L\n" + ring(evs, evN, N_EV, 0));
});
HTTPServer.registerEndpoint("min", function (req, res) {
  reply(res, "# time,state,max th,max th_real,mean simulated (I0+I1)^2,max real I,max IL,temp,free ram,delay ms\n" + ring(mins, minN, N_MIN, 0));
});
readInstallation();
Timer.set(1000, true, tick);
