// YOUR INSTALLATION. Copy to config.js (ignored by git) and adapt.

// EM Mini on the inverter output. null = not fitted: after a switch to battery the grid comes back only after one hour, blindly.
var EM_URL = "http://192.0.2.10/rpc/EM1.GetStatus?id=0"; // 192.0.2.x is a documentation address

I_CHG = 1.45;   // A drawn by the battery charger at full power: measure yours

// Used only when the virtual components are missing; otherwise the components win.
P.L = 10;       // hook-up limit, 2-10 A. 10 = no protection on a 4 or 6 A hook-up
P.K = 1.05;     // breaker margin: 1.05 careful, 1.13 medium, 1.17 aggressive
P.N = 15;       // minutes below the threshold before returning to the grid, 11-60
P.TOVR = 120;   // minutes the automation stays paused after a relay is moved by hand, 15-480
