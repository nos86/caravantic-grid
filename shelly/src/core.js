// Version 0.0.0 (x-release-please-version)
// CARAVANTIC GRID CORE - decides when to charge and when to run on battery. One step per second.
// Shared by the dry run and the future live module. It never calls the Shelly:
// it receives measurements and settings, and returns the wanted relay commands in C.cmd.
// K0 = battery charger, K1 = grid supply to the inverter input (and so to the sockets). true = closed.

var P = { L: 10, K: 1.13, N: 15, TOVR: 120 }; // hook-up limit (A), breaker margin, return delay (min), override duration (min)
var I_CHG = 1.45;                 // A drawn by the battery charger
// Thermal model of the breaker on the hook-up post: see docs/thermal-model.md
var W = [0.18, 0.38, 0.44];       // weights of the three terms
// 1-exp(-1/T) when cooling, 1-exp(-2/T) when heating, with T = 5.6, 57, 870 s
var KC = [0.1635356927, 0.0173908622, 0.0011487650];
var KH = [0.3003274626, 0.0344792823, 0.0022962102];

var C = {
  st: "START",                    // START FULL NOCH ISL MAN
  mode: "AUTO",                   // AUTO OVERRIDE MANUAL
  cmd: [true, true],
  x: [0, 0, 0], y: [0, 0, 0], th: 0, // x = estimated heat, y = the measured part only, without the heat assumed at startup
  r: 0, g: 0, g2: 0, isl: 0, m: 0, o: 0, // consecutive seconds
  why: ""
};

function kl2() { return P.K * P.L * P.K * P.L; }
function resumeLimit() { return 0.8366600265 * P.K * P.L; } // Lr = sqrt(0.7) K L

function thermal(x, i) {
  var u = i * i, s = 0, d, j;
  for (j = 0; j < 3; j++) {
    d = u - x[j];
    x[j] += d * (d > 0 ? KH[j] : KC[j]);
    s += W[j] * x[j];
  }
  return s / kl2();
}

function coreInit(mode) {          // startup: the breaker is assumed to be at 50% heat already
  var a = 0.5 * kl2();
  C.x = [a, a, a]; C.y = [0, 0, 0];
  C.st = "START"; C.mode = mode === "MANUAL" ? "MANUAL" : "AUTO";
  C.m = 0; C.o = 0;
}

function go(st, why, fb) {
  C.st = st; C.why = why;
  C.r = 0; C.g = 0; C.g2 = 0; C.isl = 0;
  if (st === "FULL") C.cmd = [true, true];
  else if (st === "NOCH") C.cmd = [false, true];
  else if (st === "ISL") C.cmd = [C.cmd[0], false];
  else { C.cmd = [fb[0], fb[1]]; C.o = 0; }
}
function online(why, fb) { go(fb[0] ? "FULL" : "NOCH", why, fb); }
function auto(why, fb) {
  C.mode = "AUTO"; C.m = 0;
  C.cmd = [fb[0], fb[1]];
  if (fb[1]) online(why, fb); else go("ISL", why, fb);
}

// i: fb[2] relay states, I0, I1, IL in ampere, ilOk, k1err, cfgOk, changed (limit changed), lowered (limit lowered), site (new hook-up)
function coreStep(i) {
  var fb = i.fb, lr, j, a = 0.5 * kl2();
  if (i.site) { C.x = [0, 0, 0]; C.y = [0, 0, 0]; }
  else if (i.lowered) for (j = 0; j < 3; j++) C.x[j] = Math.max(C.y[j], Math.min(C.x[j], a)); // rescale the assumed heat to the new limit
  thermal(C.y, i.I0 + i.I1);
  C.th = thermal(C.x, i.I0 + i.I1);
  lr = resumeLimit();

  if (C.st === "START") {
    C.cmd = [fb[0], fb[1]];
    if (!i.cfgOk) return;
    if (C.mode === "MANUAL") go("MAN", "manual", fb); else auto("startup", fb);
    return;
  }
  if (C.st === "MAN") {
    C.cmd = [fb[0], fb[1]];
    C.o = C.mode === "OVERRIDE" ? C.o + 1 : 0;
    if (C.mode === "AUTO") auto("set to AUTO", fb);
    else if (C.o >= 60 * P.TOVR) auto("override expired", fb);
    return;
  }
  C.m = fb[0] !== C.cmd[0] || fb[1] !== C.cmd[1] ? C.m + 1 : 0;
  if (C.mode !== "AUTO") { go("MAN", "automation paused", fb); return; }
  if (C.m >= 2) { C.mode = "OVERRIDE"; go("MAN", "relay moved by hand", fb); return; }
  if (C.st === "ISL" && i.lowered && !i.site) { C.g = 0; C.g2 = 0; C.why = "limit lowered"; } // stay on battery, restart the count
  else if (i.changed || i.site) { online("new settings", fb); return; }

  if (C.st === "ISL") {
    C.isl++;
    C.g = i.ilOk && i.IL <= lr ? C.g + 1 : 0;
    C.g2 = !i.ilOk || i.IL <= lr ? C.g2 + 1 : 0;
    if (C.isl === 3) C.cmd = [true, false];
    if (C.g >= 60 * P.N) online("load below threshold", fb);
    else if (C.g2 >= 3600) online("one hour without EM Mini", fb);
    return;
  }
  C.r = i.I1 + I_CHG <= lr ? C.r + 1 : 0;
  if (i.k1err) go("ISL", "Shelly protection", fb);
  else if (C.th >= 1) go("ISL", "th 100%", fb);
  else if (C.st === "FULL" && C.th >= 0.8) go("NOCH", "th 80%", fb);
  else if (C.st === "NOCH" && C.r >= 60) go("FULL", "room to charge", fb);
}
