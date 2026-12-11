/* @module gameplay/skatepark.js | Gameplay | the skate park: mega ramp, half pipe, dirt jumps, funbox, kickers, quarter pipe */
/* =====================================================================
   v90 SKATE PARK. One city block is kept free of buildings and turned into a park you ride into through a gate off the avenue.
   Everything in it is one height function, skpH(a, b), in park metres (a along the avenue's cross streets, b along the avenue):
   the meshes are built from it and the bike rides on it, so what you see is what you ride.
     mega ramp   a 16 m tower and roll-in, a kicker, an 18 m gap and a landing. Ride onto the green pad to go up
     half pipe   two 2.8 m walls (4.2 m radius, 70 degrees at the coping); off the coping you go straight up, turn, and drop back in
     dirt jumps  rollers, two tabletops and a double
     plaza       a funbox, two kickers and a quarter pipe
   Physics: the bike follows the surface and keeps its speed along it through changes of slope; gravity acts along the slope
   (and across it on a bank or wall). Where the surface curves away faster than you can fall you are thrown into the air.
   Vertical faces are walls. The suspension sees all of it: it loads up in the transitions, hangs in the air, and takes the landing.
   ===================================================================== */
var SKP = { ok: false, on: false, host: -1, side: 1, u0: 0, v0: 0, W: 182, D: 92, base: -1.64, m0: 40, m1: 52, g0: 0.16, vyS: 0, ca: 1, sl: 0, slPrev: 0, slat: 0,
  h: 0, ya: 0, px: 0, pz: 0, a: 0, b: 0, vert: null, lastVh: 0, hit: 0, padT: 0, grp: null, glowM: null, padM: null, name: '', seen: false, built: false };
var SKP_BLOCKS = [[-1200, -1000, 800, 910], [-1400, -1200, 800, 910], [-1200, -1000, 910, 1020], [-1000, -800, 800, 910], [-1200, -1000, 1020, 1130], [-1400, -1200, 910, 1020]];
function skpS(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
function skpHerm(s, s0, s1, y0, y1, m0, m1) { var L = s1 - s0, t = (s - s0) / L, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 * L + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * m1 * L; }

/* ---------- the block: chosen while the city is laid out, before any building goes up ---------- */
function skpReserve() {
  if (SKP.ok) return;                                             // once chosen it stays (the layout can be asked for more than once)
  try {
    if (!CITY.big) return;
    for (var i = 0; i < SKP_BLOCKS.length; i++) {
      var B = SKP_BLOCKS[i], u0 = B[0] + CP.hw, u1 = B[1] - CP.hw, v0 = B[2] + CP.hw, v1 = B[3] - CP.hw, ok = u1 - u0 >= 182 && v1 - v0 >= 92;
      for (var u = u0 + 4; u <= u1 - 4 && ok; u += 8) for (var v = v0 + 4; v <= v1 - 4 && ok; v += 8) if (ctRoadDist(u, v) < CP.hw + 1) ok = false;
      if (!ok) continue;
      var av = CB_AVE.filter(function (q) { return q[0] === B[0]; })[0];
      SKP.ok = true; SKP.u0 = u0; SKP.v0 = v0; SKP.W = 182; SKP.D = 92; SKP.name = av ? av[1] : ''; return;
    }
  } catch (e) { SKP.ok = false; }
}
function skpBlock(u, v) { return SKP.ok && u > SKP.u0 - 1.5 && u < SKP.u0 + SKP.W + 1.5 && v > SKP.v0 - 1.5 && v < SKP.v0 + SKP.D + 1.5; }
function skpAB(x, z, o) { var dx = x - CITY.ox, dz = z - CITY.oz; o.a = dx * CITY.ux + dz * CITY.uz - SKP.u0; o.b = dx * CITY.vx + dz * CITY.vz - SKP.v0; return o; }
function skpXZ(a, b, o) { var u = SKP.u0 + a, v = SKP.v0 + b; o.x = CITY.ox + u * CITY.ux + v * CITY.vx; o.z = CITY.oz + u * CITY.uz + v * CITY.vz; return o; }

/* ---------- the shapes ---------- */
function skpMega(s) {                                             // s: metres from the top of the tower, riding west
  if (s < 10) return 16;                                          // the deck on the tower
  if (s < 44) return skpHerm(s, 10, 44, 16, 0, 0, 0);             // the roll-in (35 degrees at its steepest)
  if (s < 56) return 0;
  if (s < 68) return skpHerm(s, 56, 68, 0, 4.2, 0, 0.62);         // the kicker, 32 degrees at the lip
  if (s < 78) return 0;                                           // the gap: 10 m, cleared at the speed the roll-in gives you
  if (s < 80) return 3.6;                                         // the knuckle, a little below the lip
  if (s < 102) return skpHerm(s, 80, 102, 3.6, 0, -0.35, 0);      // the landing
  return 0;
}
function skpDirt(s) {                                             // s: metres along the line, riding east
  if (s < 0) return 0;
  if (s < 21) { var q = Math.sin(Math.PI * s / 7); return 0.65 * q * q; }          // three rollers
  if (s < 26) return skpHerm(s, 21, 26, 0, 1.6, 0, 0.55);                          // tabletop one
  if (s < 30) return 1.6;
  if (s < 36) return skpHerm(s, 30, 36, 1.6, 0, -0.1, 0);
  if (s < 42) return 0;
  if (s < 48) return skpHerm(s, 42, 48, 0, 2.0, 0, 0.62);                          // tabletop two
  if (s < 53) return 2.0;
  if (s < 60) return skpHerm(s, 53, 60, 2.0, 0, -0.15, 0);
  if (s < 67) return 0;
  if (s < 73) return skpHerm(s, 67, 73, 0, 2.3, 0, 0.75);                          // the double: its lip
  if (s < 79) return 0;                                                            // its gap
  if (s < 80) return 2.4;                                                          // its knuckle
  if (s < 88) return skpHerm(s, 80, 88, 2.4, 0, -0.45, 0);                         // its landing
  return 0;
}
function skpQP(x) { var R = 4.2; if (x <= 0) return 0; if (x < 3.95) return R - Math.sqrt(R * R - x * x); return 2.8; }   // a transition up to 70 degrees, then the deck
function skpF(a, b) {                                             // the height of whatever stands at (a, b) above the park floor
  if (b >= 5 && b <= 19 && a >= 74 && a <= 176) return skpMega(176 - a);
  if (b >= 24 && b <= 38 && a >= 10 && a <= 100) { var c = Math.abs(b - 31), k = c < 3.5 ? 1 : 1 - skpS((c - 3.5) / 2.5); return skpDirt(a - 10) * k; }
  if (b >= 60 && b <= 88 && a >= 16 && a <= 74) {
    var e = Math.min(skpS((a - 16) / 4), skpS((74 - a) / 4)), c2 = Math.abs(b - 74);
    return e * (c2 < 4 ? 0 : c2 < 11 ? skpQP(c2 - 4) : c2 < 14 ? 2.8 * (14 - c2) / 3 : 0);
  }
  if (a >= 112 && a <= 128 && b >= 62 && b <= 78) { var d = Math.max(Math.abs(a - 120), Math.abs(b - 70)); return d <= 4 ? 1.4 : 1.4 * (8 - d) / 4; }
  if (b >= 48 && b <= 54) { if (a >= 92 && a <= 100) return skpHerm(a, 92, 100, 0, 1.3, 0, 0.6); if (a >= 140 && a <= 148) return skpHerm(148 - a, 0, 8, 0, 1.3, 0, 0.6); }
  if (a >= 170 && b >= 44 && b <= 90) return skpQP(a - 170);
  return 0;
}
function skpH(a, b) {                                             // the floor is at pavement height, with a kerb ramp in the gate
  var f = a < -3.2 ? SKP.g0 * skpS((a + 3.7) / 0.5) : SKP.g0;
  return a < 0 || b < 0 || a > SKP.W || b > SKP.D ? f : f + skpF(a, b);
}
function skpInPad(a, b) { return a > 30 && a < 40 && b > 7 && b < 17; }

/* ---------- riding in it (hooked into locating the bike, its walls, and its air) ---------- */
var _skpA = {}, _skpB = {}, _skpC = {};
function skpLocate(r, c) {
  if (!SKP.ok || !SKP.built || PLY.mode !== 'car') { if (SKP.on) skpLeave(); return; }
  var P = skpAB(c.x, c.z, _skpA), a = P.a, b = P.b, mouth = b > SKP.m0 && b < SKP.m1;
  if (r.id === SKP.host && mouth && a > -10 && a < 0.5) { if (SKP.side > 0) rd.gapL = true; else rd.gapR = true; }   // the kerb is open in front of the gate
  var inside = b >= 0 && b <= SKP.D && a <= SKP.W && (a >= 0 || (mouth && a >= -3.7));
  if (!inside) { if (SKP.on) skpLeave(); return; }
  if (!SKP.on) skpEnter(c);
  var h = skpH(a, b);
  if (h > SKP.ya + 0.45) {                                        // the ground ahead stands above you: a ramp's back, a deck's front. That is a wall
    SKP.hit = Math.max(SKP.hit, Math.hypot(c.vx, c.vy) + 0.01);
    c.x = SKP.px; c.z = SKP.pz; P = skpAB(c.x, c.z, _skpA); a = P.a; b = P.b; h = skpH(a, b);
  }
  var e = 0.25, s = Math.sin(c.th), co = Math.cos(c.th), fa = s * CITY.ux + co * CITY.uz, fb = s * CITY.vx + co * CITY.vz, ra = co * CITY.ux - s * CITY.uz, rb = co * CITY.vx - s * CITY.vz;
  var sl = clamp((h - skpH(a - fa * e, b - fb * e)) / e, -4, 4), slF = clamp((skpH(a + fa * e, b + fb * e) - h) / e, -4, 4);   // the slope you are on, and the one just ahead
  var slat = clamp((skpH(a + ra * e, b + rb * e) - skpH(a - ra * e, b - rb * e)) / (2 * e), -4, 4);
  rd.y = SKP.base + h; rd.sl = 0; rd.h = c.th;                // the park applies its own gravity along the slope (skpStep), so the road's grade force is off rd.psi = 0; rd.k = 0; rd.sx = 0; rd.gapL = true; rd.gapR = true; rd.lot = false;
  SKP.h = h; SKP.sl = sl; SKP.slF = slF; SKP.slat = slat; SKP.a = a; SKP.b = b; SKP.px = c.x; SKP.pz = c.z;
  SKP.ya = h + (typeof AIR !== 'undefined' && AIR.h > 0 ? AIR.h : 0);
}
function skpEnter(c) {
  SKP.on = true; SKP.vyS = 0; SKP.ca = 1; SKP.vert = null; SKP.px = c.x; SKP.pz = c.z; SKP.ya = SKP.g0 + 0.3; SKP.padT = 0;
  if (!SKP.seen) { SKP.seen = true; toast('Skate park! Ride onto the green pad for the mega ramp', 'good'); } else toast('Skate park', '');
}
function skpLeave() { SKP.on = false; SKP.vert = null; SKP.vyS = 0; SKP.ca = 1; }
function skpAir() {
  SKP.la = SKP.a; SKP.lb = SKP.b;                                  // where you took off (the challenges want to know)
  AIR.jump = true; AIR.fix = true; AIR.x0 = car.x; AIR.z0 = car.z; AIR.airT = 0; AIR.maxH = 0; AIR.pitch = AIR.ppitch = 0; AIR.vp = 0; AIR.pacc = 0;
  AIR.lockT = input.throttle > 0.3; AIR.lockB = input.brake > 0.3; AIR.trail = true;
}
function skpStep(dt) {                                            // every physics step while you are in the park (in place of the trail's crest check)
  var S = SKP, sl = S.sl, g = AIR_G, gr = AIR.h <= 0 && !AIR.on, dy = rd.y - rd.py, launched = false;
  if (S.vert && gr) {                                             // back down from a vert air: the fall becomes speed down the wall
    var vs = Math.max(2.5, Math.abs(S.lastVh) * 0.92); car.vx = vs / Math.sqrt(1 + sl * sl); car.vy = 0; S.vert = null; S.wasAir = false; S.ca = 1 / Math.sqrt(1 + sl * sl);
    if (typeof chlEvent === 'function') chlEvent('vert', S.vPeak || 0); S.vPeak = 0;
  }
  if (AIR.h > 0 && !AIR.on) {
    AIR.h -= dy; if (AIR.h < 0) AIR.h = 0;                        // the ground moves under you
    S.lastVh = AIR.vh; S.wasAir = true;
    if (S.vert) { S.vert.t += dt; S.vPeak = Math.max(S.vPeak || 0, AIR.h); car.th = S.vert.th0 + S.vert.dir * Math.PI * skpS(S.vert.t / S.vert.T); car.vx = 0; car.vy = 0; }
  } else if (gr) {
    var vyS = sl * car.vx;
    // off a lip, a coping or an edge: the ground falls away faster than you can follow it, and you leave with the vertical speed you had
    var lip = vyS > 1.2 && S.slF < sl - 0.9 && Math.abs(car.vx) > 1;                    // a lip or a coping right under you
    if (dy < -0.35 || lip || (S.vyS > 1.2 && Math.abs(car.vx) > 1.5 && S.vyS - vyS > Math.max(0.8, S.vyS * 0.3, g * dt * 1.3))) {
      var up = lip ? Math.max(vyS, S.vyS) : S.vyS, stp = lip ? sl : S.slPrev;
      AIR.h = Math.max(0.01, -dy); AIR.vh = up; skpAir(); launched = true;
      if (up > 1.2 && stp > 1.4) { S.vert = { th0: car.th, dir: input.steer < -0.2 ? -1 : 1, t: 0, T: Math.max(0.45, 2 * AIR.vh / g) }; car.vx = 0; car.vy = 0; S.vertN = (S.vertN || 0) + 1; }
    }
  }
  var ca = 1 / Math.sqrt(1 + sl * sl);
  if (gr && !launched) {
    // the speed along the surface carries through a change of slope (not across a lip or a landing: there it is the flight that counts)
    if (!S.wasAir && Math.abs(sl - S.slPrev) < 0.9 && S.ca > 0.05) car.vx *= ca / S.ca;
    car.vx -= g * sl / (1 + sl * sl) * dt;                        // gravity along the slope (g sin cos, as horizontal speed)
    var la = S.slat; car.vy -= g * la / (1 + la * la) * dt;       // across a bank or a wall gravity pulls you down it
    S.wasAir = false;
  }
  S.ca = ca; S.vyS = AIR.h > 0 ? 0 : sl * car.vx; S.slPrev = sl;
}
function skpWall(c, na, nb, pen) {                                 // push out along a park axis and take away the speed into the wall
  var nx = na * CITY.ux + nb * CITY.vx, nz = na * CITY.uz + nb * CITY.vz, s = Math.sin(c.th), co = Math.cos(c.th);
  c.x += nx * pen; c.z += nz * pen;
  var wx = c.vx * s + c.vy * co, wz = c.vx * co - c.vy * s, vn = wx * nx + wz * nz;
  if (vn < 0) { wx -= nx * vn * 1.25; wz -= nz * vn * 1.25; c.vx = wx * s + wz * co; c.vy = wx * co - wz * s; }
  return -vn;
}
function skpCollide() {
  var c = car, P = skpAB(c.x, c.z, _skpB), a = P.a, b = P.b, W = SKP.W, D = SKP.D, m = 0.9, hit = 0, mouth = b > SKP.m0 + 0.7 && b < SKP.m1 - 0.7;
  if (a < m && a > -1.5 && !mouth) hit = Math.max(hit, skpWall(c, 1, 0, m - a));
  if (a < 0 && b < SKP.m0 + 0.7) hit = Math.max(hit, skpWall(c, 0, 1, SKP.m0 + 0.7 - b));     // the gate posts
  if (a < 0 && b > SKP.m1 - 0.7) hit = Math.max(hit, skpWall(c, 0, -1, b - (SKP.m1 - 0.7)));
  if (a > W - m) hit = Math.max(hit, skpWall(c, -1, 0, a - (W - m)));
  if (b < m) hit = Math.max(hit, skpWall(c, 0, 1, m - b));
  if (b > D - m) hit = Math.max(hit, skpWall(c, 0, -1, b - (D - m)));
  if (a > 74 && a < 176 && SKP.h > SKP.g0 + 1.2 && !(AIR.h > 1.2)) {                             // the rails along the mega ramp
    if (b < 5.6 && b > 3) hit = Math.max(hit, skpWall(c, 0, 1, 5.6 - b));
    if (b > 18.4 && b < 21) hit = Math.max(hit, skpWall(c, 0, -1, b - 18.4));
  }
  if (SKP.hit > 0) { var sp = SKP.hit; SKP.hit = 0; c.vx *= -0.15; c.vy *= 0.4; hit = Math.max(hit, sp); }
  if (hit > 2) { shakeAmt = Math.max(shakeAmt, clamp(hit / 30, 0.05, 0.4)); try { thump(clamp(hit / 20, 0.1, 0.5)); } catch (e) {} }
  if (hit > 10) skpCrash('Wiped out');
}
function skpCrash(why) {
  try { if (typeof onCrash === 'function') onCrash(8); } catch (e) {}
  toast(why, 'bad'); if (typeof wlCrash === 'function') wlCrash(); if (typeof cmbBreak === 'function') cmbBreak();
}
function skpTop() {                                               // the green pad: up to the top of the mega ramp, facing the roll-in
  var o = skpXZ(171, 12, _skpC), c = car;
  c.x = c.px = o.x; c.z = c.pz = o.z; c.th = c.pth = Math.atan2(-CITY.ux, -CITY.uz); c.vx = 0; c.vy = 0; c.w = 0;
  AIR.h = AIR.ph = AIR.vh = 0; AIR.jump = false; AIR.on = null;
  SKP.vyS = 0; SKP.ca = 1; SKP.vert = null; SKP.px = c.x; SKP.pz = c.z; SKP.ya = 16.5; SKP.padT = 0;
  try { locateCar(); } catch (e) {}
  if (typeof suspReset === 'function') suspReset();
  if (typeof WLY !== 'undefined') { WLY.p = 0; WLY.v = 0; }
  toast('Top of the mega ramp: roll in!', 'good');
}
function skpFrame(F) {
  if (!SKP.ok) return;
  if (!SKP.built && typeof CITY !== 'undefined' && CITY.ready) skpBuild();
  if (!SKP.built) return;
  var n = typeof env !== 'undefined' ? +env.night || 0 : 0;
  if (SKP.glowM) SKP.glowM.emissiveIntensity = 0.15 + 2.6 * n;
  if (SKP.padM) SKP.padM.emissiveIntensity = 0.6 + 0.5 * Math.sin(performance.now() / 260) + n;
  if (!F.active || !SKP.on || PLY.mode !== 'car') { SKP.padT = 0; return; }
  if (AIR.h <= 0 && skpInPad(SKP.a, SKP.b) && Math.abs(car.vx) < 7) { SKP.padT += F.dt; if (SKP.padT > 0.45) skpTop(); } else SKP.padT = 0;
}

/* ---------- the meshes (all built from skpH) ---------- */
function skpBuild() {
  SKP.built = true;
  try {
    for (var i = 0; i < ROADS.length; i++) if (ROADS[i].kind === 'street' && ROADS[i].name === SKP.name) { SKP.host = i; break; }
    var mo = skpXZ(-1.8, (SKP.m0 + SKP.m1) / 2, {}), L = {};
    if (SKP.host >= 0) { locateRoad(ROADS[SKP.host], mo.x, mo.z, -1, L); SKP.side = L.d >= 0 ? 1 : -1; var ra = roadAt(L.s, {}); if (isFinite(ra.y)) SKP.base = ra.y; }
    else if (isFinite(CITY.ys)) SKP.base = CITY.ys;
  } catch (e) {}
  var G = new T.Group(), o0 = skpXZ(0, 0, {});
  G.position.set(o0.x, SKP.base, o0.z); G.rotation.y = Math.atan2(-CITY.uz, CITY.ux); G.name = 'skate park';
  var top = { P: [], C: [], I: [] }, sk = { P: [], C: [] }, pr = { P: [], C: [] };
  function hex(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
  function mul(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
  var WOOD = hex(0xb88f5f), CONC = hex(0xa9adb2), DIRT = hex(0x8e6a44), RED = hex(0xd2473a), YEL = hex(0xf2b51b), BLUE = hex(0x2f7fd8), METAL = hex(0x9aa1a9), DARK = hex(0x30343a);
  function field(a0, a1, b0, b1, na, nb, cf, skc, hf, lift) {
    var nx = na + 1, base = top.P.length / 3, i, j, H = [], up = lift === undefined ? 0.03 : lift;
    for (j = 0; j <= nb; j++) for (i = 0; i <= na; i++) {
      var a = a0 + (a1 - a0) * i / na, b = b0 + (b1 - b0) * j / nb, h = hf ? hf(a, b) : skpH(a, b), c = cf(a, b, h - SKP.g0);
      top.P.push(a, h + up, b); top.C.push(c[0], c[1], c[2]); H.push(h);
    }
    for (j = 0; j < nb; j++) for (i = 0; i < na; i++) { var k = base + j * nx + i; top.I.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
    function edge(list) {                                         // a skirt from the top of an edge down to the floor
      for (var q = 0; q + 1 < list.length; q++) {
        var p = list[q], r = list[q + 1]; if (p[2] < SKP.g0 + 0.03 && r[2] < SKP.g0 + 0.03) continue;
        var y0 = SKP.g0, cc = skc;
        sk.P.push(p[0], p[2], p[1], r[0], r[2], r[1], r[0], y0, r[1], p[0], p[2], p[1], r[0], y0, r[1], p[0], y0, p[1]);
        for (var w = 0; w < 6; w++) sk.C.push(cc[0], cc[1], cc[2]);
      }
    }
    var S = [], N = [], Wl = [], E = [];
    for (i = 0; i <= na; i++) { S.push([a0 + (a1 - a0) * i / na, b0, H[i]]); N.push([a0 + (a1 - a0) * i / na, b1, H[nb * nx + i]]); }
    for (j = 0; j <= nb; j++) { Wl.push([a0, b0 + (b1 - b0) * j / nb, H[j * nx]]); E.push([a1, b0 + (b1 - b0) * j / nb, H[j * nx + na]]); }
    edge(S); edge(N); edge(Wl); edge(E);
  }
  function box(a, y, b, w, h, d, c) {                             // a box for props (rails, posts, fence), axis-aligned in park space
    var x0 = a - w / 2, x1 = a + w / 2, y0 = y, y1 = y + h, z0 = b - d / 2, z1 = b + d / 2;
    var F = [[x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1], [x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0], [x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0],
      [x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1], [x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0], [x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1]];
    F.forEach(function (f) { pr.P.push(f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7], f[8], f[0], f[1], f[2], f[6], f[7], f[8], f[9], f[10], f[11]); for (var w = 0; w < 6; w++) pr.C.push(c[0], c[1], c[2]); });
  }
  // the floor, the gate's kerb ramp, and the features
  field(0, SKP.W, 0, SKP.D, 26, 12, function (a, b) { var k = 0.94 + 0.06 * ((Math.floor(a / 7) + Math.floor(b / 7)) & 1); return mul(CONC, k * 0.92); }, DARK, function () { return SKP.g0; }, 0.008);
  field(-3.7, 0, SKP.m0, SKP.m1, 6, 4, function () { return mul(CONC, 0.86); }, DARK, null, 0.012);
  field(74, 176, 5, 19, 204, 4, function (a, b, h) { var s = 176 - a, k = 0.9 + 0.1 * (Math.floor(a * 2) & 1); if ((s > 66.5 && s < 68) || (s > 78 && s < 79)) return YEL; if (b < 5.5 || b > 18.5) return mul(WOOD, 0.75); return mul(WOOD, k); }, mul(WOOD, 0.55));
  field(10, 100, 24, 38, 180, 14, function (a, b, h) { var n = 0.86 + 0.14 * Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453 % 1); return h > 0.05 ? mul(DIRT, n) : mul(CONC, 0.92); }, mul(DIRT, 0.7));
  field(16, 74, 60, 88, 58, 56, function (a, b, h) { var c = Math.abs(b - 74); if (c > 7.55 && c < 7.95) return RED; if (h > 2.7 && c < 11) return mul(CONC, 1.04); return mul(CONC, c < 4 ? 0.88 : 0.97); }, mul(CONC, 0.66));
  field(112, 128, 62, 78, 16, 16, function (a, b, h) { return h > 1.35 ? BLUE : mul(CONC, 0.96); }, mul(CONC, 0.66));
  field(92, 100, 48, 54, 16, 3, function (a) { return a > 99.3 ? YEL : mul(WOOD, 0.95); }, mul(WOOD, 0.55));
  field(140, 148, 48, 54, 16, 3, function (a) { return a < 140.7 ? YEL : mul(WOOD, 0.95); }, mul(WOOD, 0.55));
  field(166, 182, 44, 90, 64, 23, function (a, b, h) { var x = a - 170; if (x > 3.6 && x < 3.95) return RED; return mul(CONC, h > 2.7 ? 1.04 : 0.97); }, mul(CONC, 0.66));
  // copings (steel pipe along each wall's top)
  var cop = [[20, 70, 74 - 7.95], [20, 70, 74 + 7.95]], ci;
  for (ci = 0; ci < cop.length; ci++) box((cop[ci][0] + cop[ci][1]) / 2, SKP.g0 + 2.74, cop[ci][2], cop[ci][1] - cop[ci][0], 0.1, 0.1, METAL);
  box(173.95, SKP.g0 + 2.74, 67, 0.1, 0.1, 46, METAL);
  // rails along the mega ramp, the fence round the park, the gate, floodlights
  for (var s = 0; s <= 102; s += 3) { var hh = skpMega(s), aa = 176 - s; if (hh < 1.2) continue; [5.1, 18.9].forEach(function (bb) { box(aa, SKP.g0 + hh, bb, 0.08, 1.05, 0.08, METAL); }); }
  for (s = 0; s < 102; s += 1) { var h1 = skpMega(s), h2 = skpMega(s + 1); if (h1 < 1.2 || h2 < 1.2) continue; [5.1, 18.9].forEach(function (bb) { box(176 - s - 0.5, SKP.g0 + (h1 + h2) / 2 + 1.0, bb, 1.02, 0.06, 0.06, METAL); }); }
  function fenceLine(a0, b0, a1, b1) {
    var L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.round(L / 6)), q;
    for (q = 0; q <= n; q++) { var t = q / n; box(a0 + (a1 - a0) * t, SKP.g0, b0 + (b1 - b0) * t, 0.09, 2.2, 0.09, METAL); }
    var am = (a0 + a1) / 2, bm = (b0 + b1) / 2, w = Math.abs(a1 - a0) || 0.05, d = Math.abs(b1 - b0) || 0.05;
    box(am, SKP.g0 + 2.12, bm, w, 0.06, d, METAL); box(am, SKP.g0 + 1.1, bm, w, 0.05, d, METAL);
  }
  fenceLine(0.3, 0.3, SKP.W - 0.3, 0.3); fenceLine(0.3, SKP.D - 0.3, SKP.W - 0.3, SKP.D - 0.3); fenceLine(SKP.W - 0.3, 0.3, SKP.W - 0.3, SKP.D - 0.3);
  fenceLine(0.3, 0.3, 0.3, SKP.m0 - 0.6); fenceLine(0.3, SKP.m1 + 0.6, 0.3, SKP.D - 0.3);
  box(-1.4, SKP.g0, SKP.m0 - 0.4, 0.4, 5.2, 0.4, DARK); box(-1.4, SKP.g0, SKP.m1 + 0.4, 0.4, 5.2, 0.4, DARK);
  [[2, 2], [SKP.W - 2, 2], [2, SKP.D - 2], [SKP.W - 2, SKP.D - 2], [90, 2], [90, SKP.D - 2]].forEach(function (p) { box(p[0], SKP.g0, p[1], 0.3, 12, 0.3, DARK); });
  var mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 });
  var g1 = new T.BufferGeometry(); g1.setAttribute('position', new T.Float32BufferAttribute(top.P, 3)); g1.setAttribute('color', new T.Float32BufferAttribute(top.C, 3)); g1.setIndex(top.I); g1.computeVertexNormals();
  var m1 = new T.Mesh(g1, mat); m1.receiveShadow = true; G.add(m1);
  var g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(sk.P, 3)); g2.setAttribute('color', new T.Float32BufferAttribute(sk.C, 3)); g2.computeVertexNormals();
  var m2 = new T.Mesh(g2, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide })); G.add(m2);
  var g3 = new T.BufferGeometry(); g3.setAttribute('position', new T.Float32BufferAttribute(pr.P, 3)); g3.setAttribute('color', new T.Float32BufferAttribute(pr.C, 3)); g3.computeVertexNormals();
  var m3 = new T.Mesh(g3, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 })); m3.castShadow = false; G.add(m3);
  // floodlight heads, the pad, the signs
  SKP.glowM = new T.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff1c9, emissiveIntensity: 0.2 });
  [[2, 2], [SKP.W - 2, 2], [2, SKP.D - 2], [SKP.W - 2, SKP.D - 2], [90, 2], [90, SKP.D - 2]].forEach(function (p) { var hd = new T.Mesh(new T.BoxGeometry(1.4, 0.35, 0.9), SKP.glowM); hd.position.set(p[0], SKP.g0 + 12.1, p[1]); G.add(hd); });
  SKP.padM = new T.MeshStandardMaterial({ color: 0x0f3d22, emissive: 0x2fe07a, emissiveIntensity: 0.8, map: skpTex('▲ MEGA RAMP', 512, 512, '#0f3d22', '#bfffd8', 74, true) });
  var pad = new T.Mesh(new T.PlaneGeometry(10, 10), SKP.padM); pad.rotation.x = -Math.PI / 2; pad.rotation.z = Math.PI / 2; pad.position.set(35, SKP.g0 + 0.03, 12); G.add(pad);
  var sg = new T.Mesh(new T.PlaneGeometry(SKP.m1 - SKP.m0 + 1.6, 1.6), new T.MeshBasicMaterial({ map: skpTex('SKATE PARK', 1024, 160, '#ff7a1a', '#16110a', 110, false), side: T.DoubleSide }));
  sg.position.set(-1.4, SKP.g0 + 4.6, (SKP.m0 + SKP.m1) / 2); sg.rotation.y = -Math.PI / 2; G.add(sg);
  var tw = new T.Mesh(new T.PlaneGeometry(13, 2.4), new T.MeshBasicMaterial({ map: skpTex('MEGA RAMP', 1024, 190, '#16110a', '#ffd23a', 130, false), side: T.DoubleSide }));
  tw.position.set(168, SKP.g0 + 13.2, 19.06); G.add(tw);
  scene.add(G); SKP.grp = G;
}
function skpTex(txt, w, h, bg, fg, size, pad) {
  var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (pad) { g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(24, 24, w - 48, h - 48); }
  g.fillStyle = fg; g.font = '900 ' + size + 'px system-ui, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 4);
  var t = new T.CanvasTexture(cv); t.anisotropy = 4; if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; return t;
}
function skpRoll() { return SKP.on && AIR.h <= 0.05 ? Math.atan(SKP.slat) : 0; }                     // the bike leans with a bank or a wall
function skpPitch() {                                             // the bike pitches with the surface under it (the road's own slope is held at 0 in the park)
  var t = SKP.on && AIR.h <= 0.05 ? -Math.atan(SKP.sl) : 0; SKP.pit = (SKP.pit || 0) + (t - (SKP.pit || 0)) * (SKP.on ? 0.45 : 0.2);
  return Math.abs(SKP.pit) < 1e-4 ? 0 : SKP.pit;
}
ENGINE.system('actors', 'Gameplay/skate park', 805, skpFrame);
ENGINE.boot('init', 'Gameplay/skate park hooks', 9010, function () { if (window.__hw) Object.assign(window.__hw, { SKP: SKP, skpTop: skpTop, skpXZ: skpXZ, skpAB: skpAB, skpH: skpH, AIR: AIR }); });
function skpDebug() {
  var out = [];
  SKP_BLOCKS.forEach(function (B) {
    var u0 = B[0] + CP.hw, u1 = B[1] - CP.hw, v0 = B[2] + CP.hw, v1 = B[3] - CP.hw, bad = null;
    for (var u = u0 + 4; u <= u1 - 4 && !bad; u += 8) for (var v = v0 + 4; v <= v1 - 4 && !bad; v += 8) { var d = ctRoadDist(u, v); if (d < CP.hw + 1) bad = ['road', Math.round(u), Math.round(v), Math.round(d)]; else if (ctNearNode(u, v, 20)) bad = ['node', Math.round(u), Math.round(v)]; }
    out.push(B.join(',') + ':' + (bad ? bad.join(' ') : 'ok'));
  });
  return { big: CITY.big, out: out, ok: SKP.ok, parks: CTX.parks.length };
}
ENGINE.boot('init', 'Gameplay/skate park debug', 9011, function () { if (window.__hw) window.__hw.skpDebug = skpDebug; });
function skpPlace(a, b, dir, v) {                                 // test hook: put the bike at (a, b) heading dir ('+a', '-a', '+b', '-b') at speed v
  var o = skpXZ(a, b, {}), c = car, U = { '+a': [CITY.ux, CITY.uz], '-a': [-CITY.ux, -CITY.uz], '+b': [CITY.vx, CITY.vz], '-b': [-CITY.vx, -CITY.vz] }[dir] || [CITY.ux, CITY.uz];
  c.x = c.px = o.x; c.z = c.pz = o.z; c.th = c.pth = Math.atan2(U[0], U[1]); c.vx = v || 0; c.vy = 0; c.w = 0;
  AIR.h = AIR.ph = AIR.vh = 0; AIR.jump = false; AIR.on = null; SKP.vyS = 0; SKP.ca = 1; SKP.vert = null; SKP.px = c.x; SKP.pz = c.z; SKP.ya = skpH(a, b) + 0.3;
  try { locateCar(); } catch (e) {}
  if (typeof suspReset === 'function') suspReset();
}
ENGINE.boot('init', 'Gameplay/skate park test', 9012, function () { if (window.__hw) window.__hw.skpPlace = skpPlace; });
function skpOnMega() { return SKP.on && SKP.b > 4.5 && SKP.b < 19.5 && SKP.a > 74 && SKP.a < 177; }
ENGINE.system('input', 'Gameplay/skate park coast', 196, function (F) {          // on the mega ramp gravity does the work: the motor is cut so every run comes off the kicker at the right speed
  if (!F.active || !skpOnMega() || PLY.mode !== 'car' || car.vx < 4) return;      // a push off the deck is fine
  if (input.throttle > 0.05 && !SKP.coastTip) { SKP.coastTip = true; toast('Mega ramp: gravity only. Roll in, keep it straight, no brakes', ''); }
  input.throttle = 0;
});
