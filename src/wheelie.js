/* @module actors/wheelie.js | Actors | wheelies */
/* =====================================================================
   H6u. WHEELIE (v85, Wheelie Life)
   Press Space (or O, the Wheelie Mode button, or B on a gamepad) to turn Wheelie Mode on: the rider leans back, and a burst of W lifts the front.
   Feather W to hold the balance point. Past the balance point the bike wants to go over: tap S (the rear brake) to bring the nose back down.
   Press the key again to turn Wheelie Mode off and let the front wheel down. On each bike the tip of the rear fender
   touches the road at about 78 degrees: that is the fender scrape, the best paying spot, and too much throttle there loops you out.
   The physics step is untouched (collisions, police and traffic behave as before): this is the bike's pitch and what it pays.
   The state used to be called WHEEL, which the weapon wheel also used (so wheelies never worked); it is WLY now.
   ===================================================================== */
var WLY = { p: 0, v: 0, btn: false, down: 0, latch: 0, was: false, t: 0, dist: 0, run: false, loop: 0, cool: 0, best: 0, smokeAcc: 0, prevP: 0,
  scrape: false, scrT: 0, scrN: 0, over: 0, pend: 0, mult: 0, zone: '', maxP: 0, wob: 0, wobT: 0, ok: false, held: false,
  hS: 0, tS: 0, lock: 0, scrW: 0, ct: 0, lastC: -9, mode: false, tg: false, btnTap: false, modeShown: null };
var _wv1 = new T.Vector3(), _we0 = new T.Euler(), _we1 = new T.Euler();
var WH_MAX = 1.3;                                              // radians: a bike with no fender model goes over past this
function wlyIn11() { return typeof TI_IN11 !== 'undefined' && HERO.ti === TI_IN11; }
function wlyBP() { return wlyIn11() ? WLB.BP : 0.95; }          // the balance point: 13 degrees short of the fender, per bike
function wlySC() { return wlyIn11() ? WLB.SC : 9; }            // where the rear fender meets the road (from each bike's shape)

function wheelieKey() {                                          // the wheelie button, from whichever controller you use (controls.js). Press it to turn Wheelie Mode on, again to turn it off
  if (typeof ctlHeld === 'function') return ctlHeld('wheelie');
  var h = !!keys.KeyO || (!!keys.Space && wlyIn11());
  if (!h) try {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [], i;
    for (i = 0; i < pads.length; i++) { var p = pads[i]; if (p && p.connected) { h = !!(p.buttons[1] && p.buttons[1].pressed); break; } }
  } catch (e) {}
  return h;
}
function wheelieToggle(on) {
  var W = WLY; if (!W.ok || W.cool > 0) return;
  W.mode = on === undefined ? !W.mode : !!on;
  if (typeof thump === 'function') thump(0.08);
}
/* tilt a bike's group nose-up by p about its rear axle (at height py over the road, zr along the bike).
   root keeps the road pitch and lean it was given. py = 0 pivots on the tyre's contact patch (the older bikes) */
function wheelieRoot(root, ix, iy, iz, rx, ry, rz, p, zr, py) {
  if (!(Math.abs(p) > 0.002)) { root.position.set(ix, iy, iz); root.rotation.set(rx, ry, rz, 'YXZ'); return; }
  py = py || 0;
  _we0.set(rx, ry, rz, 'YXZ'); _we1.set(rx - p, ry, rz, 'YXZ');
  _wv1.set(0, py, zr).applyEuler(_we0); var ax = _wv1.x, ay = _wv1.y, az = _wv1.z;
  _wv1.set(0, py, zr).applyEuler(_we1);
  root.position.set(ix + ax - _wv1.x, iy + ay - _wv1.y, iz + az - _wv1.z);
  root.rotation.copy(_we1);
}
function wheeliePose(root, ix, iy, iz, rx, ry, rz) {
  if (typeof skpRoll === 'function') { rz += skpRoll(); rx += skpPitch(); }   // v90: leaning with a bank or a wall, and pitching with the surface, in the skate park
  if (STP.p > 0.002) wheelieRoot(root, ix, iy, iz, rx, ry, rz, -STP.p, HERO.zf || 0.6, wlyIn11() ? WLB.rf : 0);
  else wheelieRoot(root, ix, iy, iz, rx, ry, rz, WLY.p, HERO.zr || -0.8, wlyIn11() ? WLB.rr : 0);
}
function wheelieLoop(why) {
  var W = WLY, lost = Math.round(W.pend);
  W.mode = false; W.loop = 1; W.cool = 1.8; W.latch = 0; W.v = -4.2; W.run = false; W.t = 0; W.dist = 0; W.pend = 0; W.scrape = false; W.over = 0; W.scrW = 0; W.lock = 0; W.hS = 0; W.tS = 0;
  car.vx *= 0.35; shakeAmt = Math.max(shakeAmt, 0.35);
  if (typeof onCrash === 'function') onCrash(7);
  var msg = why || 'Looped out'; toast(msg + (lost > 0 ? ' · lost $' + lost : ''), 'bad'); feed(msg, lost > 0 ? '-$' + lost : 'wheelie', 'bad');
  if (typeof wlCrash === 'function') wlCrash();
}
function wlyZone(p, scr) {                                     // the name and the pay multiplier for an angle
  var BP = wlyBP(), dg = p * 180 / Math.PI, bpd = BP * 180 / Math.PI;
  if (scr) return ['Fender scrape', 12];
  if (dg < 12) return ['', 0];
  if (dg < 30) return ['Wheelie', 1];
  if (dg < 45) return ['High wheelie', 2];
  if (dg < bpd - 4) return ['Climbing', 3];
  if (dg <= bpd + 4) return ['Balance point', 5];
  return ['12 o\'clock', 7];
}
function wheelieStep(dt) {
  var W = WLY, ok = started && !paused && !inMenu && !POL.frozen && !SAFE.open && PLY.mode === 'car' && !PLY.seq && !!HERO.bike && !(AIR.h > 0.3);
  var spd = car.vx, thr = input.throttle, brk = input.brake, held = false;
  W.ok = ok;
  var tgNow = ok && wheelieKey(), hold = typeof CTL !== 'undefined' && CTL.o.hold;
  if (hold) { if (W.cool <= 0) W.mode = tgNow; W.btnTap = false; }                       // Settings > Controls: hold the button to wheelie instead of toggling
  else { if (tgNow && !W.tg) wheelieToggle(); if (W.btnTap) { W.btnTap = false; wheelieToggle(); } }
  W.tg = tgNow;
  if (!ok) W.mode = false;
  if (W.down > 0) W.down -= dt;
  if (!ok) { W.latch = 0; W.btn = false; }
  if (W.latch > 0) { W.latch -= dt; if (brk > 0.5 || spd < 1.5) W.latch = 0; }
  if (W.cool > 0) { W.cool -= dt; W.mode = false; }
  held = W.mode && ok; W.held = held;
  var BP = wlyBP(), SC = wlySC(), sf = clamp((spd - 1.0) / 3.0, 0, 1);                    // the back wheel needs speed to hold the front up
  W.ct += dt; if (W.lock > 0) W.lock -= dt; if (W.scrW > 0) W.scrW -= dt;
  // your hands: the lean-back (Space) and the throttle (W) are not instant. They ramp, so a quick tap is a small correction
  var eff = held && W.lock <= 0 && !(STP.p > 0.02);
  W.hS += eff ? (0.62 - W.hS) * Math.min(1, dt / 0.09) : -W.hS * Math.min(1, dt / 0.07);      // Wheelie Mode leans the rider back
  W.tS += ((eff ? thr : 0) - W.tS) * Math.min(1, dt / 0.12);
  // the wobble: the road, the wind and your hands. It grows with the angle
  W.wobT -= dt; if (W.wobT <= 0) { W.wobT = 0.2 + Math.random() * 0.45; W.wob = (Math.random() * 2 - 1) * (0.15 + 0.5 * W.p) * (1 + 0.35 * TRX.n); }   // every trick you hold makes it harder to balance
  // an inverted pendulum about the rear axle. Below the balance point the front wants to come down; past it, the bike wants to go over
  var Q = WLB.wh, tip = W.p > BP ? 8.0 * Q.tip * Math.sin(W.p - BP) : 0;
  var grav = W.p < BP ? 3.8 * Q.grav * Math.sin(BP - W.p) : 0;
  var lift = (4.0 * Q.lift * W.hS + 3.0 * Q.thr * W.tS) * sf;                                              // the lean-back, plus W feeding power to the back wheel: feather W to hold the balance point
  if (eff && !W.was && W.p < 0.06 && sf > 0.2) W.v += 1.0 * Q.pop * sf * (0.4 + 0.6 * thr);                          // the pop
  W.was = eff;
  var a = W.p > 0.002 || lift > grav ? lift - grav + tip - 1.9 * Q.damp * W.v : 0;
  if (W.p > 0.002) a += W.wob * (W.p > 0.1 ? 1 : 0) - 8.0 * brk;                         // S is the rear brake: it drops the nose
  W.prevP = W.p;
  W.v += a * dt; W.p += W.v * dt;
  if (W.p <= 0) {
    if (W.prevP > 0.004) W.land = Math.max(0, -W.v);                                    // how hard the front wheel comes down (the fork catches it)
    if (W.prevP > 0.12 && W.v < -0.7) { thump(clamp(-W.v / 3, 0.12, 0.45)); shakeAmt = Math.max(shakeAmt, 0.05); }
    W.p = 0; W.v = Math.max(0, W.v);
  }
  // the fender. Reach it fast and you slam it and go over; reach it slowly and it kisses the road, digs in and kicks the nose back
  // down for a moment. Power on it twice in a row loops you out. A scrape is a touch, not a place to rest
  if (W.p >= SC) {
    if (W.v > 2.1 && ok && !W.loop) { wheelieLoop('Slammed the fender'); }
    else if (thr > 0.5 && ok && !W.loop && W.lastC > 0 && W.ct - W.lastC < 1.3) { wheelieLoop('Looped out'); }
    else {
      if (ok && W.ct - W.lastC > 0.3) { thump(0.25); shakeAmt = Math.max(shakeAmt, 0.12); W.scrN++; W.pend += 60; if (typeof wlKiss === 'function') wlKiss(); }
      W.lastC = W.ct; W.lock = 0.45; W.scrW = 0.30;
      W.p = SC; W.v = -(1.2 + 0.4 * Math.max(W.v, 0));
    }
  }
  var wasScr = W.scrape;
  W.scrape = ok && SC < 5 && W.scrW > 0;
  if (W.scrape) {
    W.scrT += dt;
    if (thr < 0.3) car.vx = Math.max(0, car.vx - 1.3 * dt);                              // the fender drags
    W.over = thr > 0.5 ? 0.3 : 0;                                                          // "let go!"
  } else W.over = 0;
  if (ok && !W.loop && spd < 1.4 && W.p > BP) wheelieLoop('Tipped over backwards');
  if (SC > 5 && W.p > WH_MAX && !W.loop && ok) wheelieLoop();
  if (W.p < 0.3) W.loop = 0;
  W.p = Math.min(W.p, Math.min(SC, 1.52));
  if (!ok && W.p > 0) { W.p = Math.max(0, W.p - 3 * dt); W.v = 0; }
  // what it does to the handling: the front wheel is in the air
  var k = clamp(W.p / 0.4, 0, 1);
  if (k > 0 && ok) { input.steer *= 1 - 0.55 * k; input.brake *= 1 - 0.85 * k; }
  if (typeof headPool !== 'undefined' && headPool) headPool.scale.setScalar(W.p > 0.04 ? 0.0001 : 1);
  // rear tyre smoke on a hard one
  if (ok && W.p > 0.3 && thr > 0.6 && spd > 2) {
    W.smokeAcc += 20 * dt * clamp(W.p / 0.6, 0, 1);
    var sn = Math.sin(car.th), cs_ = Math.cos(car.th), zr = HERO.zr || -0.8;
    while (W.smokeAcc >= 1) { W.smokeAcc -= 1; smoke.emit(car.x + sn * zr + rnd(-0.1, 0.1), rd.y + 0.15, car.z + cs_ * zr + rnd(-0.1, 0.1), sn * spd * 0.15, 0.3, cs_ * spd * 0.15, 0.5); }
  }
  // the pay: the further back, the more it pays every second
  var z = wlyZone(W.p, W.scrape); W.zone = z[0]; W.mult = z[1] * (z[1] > 0 ? 1 + TRX.bonus : 1);     // tricks add to the multiplier
  if (ok && W.p > 0.21 && spd > 1.5) {
    if (!W.run) { W.run = true; W.t = 0; W.dist = 0; W.pend = 0; W.maxP = 0; W.scrN = 0; W.scrT = 0; }
    W.t += dt; W.dist += Math.max(0, spd) * dt; W.maxP = Math.max(W.maxP, W.p);
    W.pend += 6 * W.mult * (0.6 + clamp(spd, 0, 20) / 18) * (1 + Math.min(1, W.t / 20)) * dt;
  } else if (W.run && W.p < 0.1) {
    var pay = Math.round(W.pend);
    if (W.t >= 0.8 && pay > 0) {
      cashAdd(pay); if (typeof cashRefresh === 'function') cashRefresh();
      feed('Wheelie ' + W.t.toFixed(1) + ' s · ' + Math.round(W.maxP * 180 / Math.PI) + '°', '+$' + pay, 'good');
      if (typeof ctlRumble === 'function') ctlRumble(0.2, 90);
      if (typeof wlBank === 'function') wlBank(pay, W.t, W.maxP, W.scrT);
      if (W.t > W.best) W.best = W.t;
    }
    W.run = false; W.t = 0; W.dist = 0; W.pend = 0;
  }
  setText('chWh', W.p > 0.25 && W.run ? 'Wheelie ' + W.t.toFixed(1) + ' s' : ''); setCls('chWh', 'on', W.p > 0.25);
  var show = ok, b = $('wheelieBtn');
  if (b) { if (b.hidden === show) b.hidden = !show; if (W.modeShown !== W.mode) { W.modeShown = W.mode; b.classList.toggle('on', W.mode); var si = b.querySelector('i'); if (si) si.textContent = W.mode ? 'ON' : 'OFF'; } }
}
/* ---------- the stoppie: hold the stoppie button at speed and the front brake lifts the back wheel. Pivots on the front axle.
   Hold it and the tail keeps climbing while you are fast; past about 46 degrees it wants to go over the bars, so pulse it.
   It slows you hard, pays by the angle, and banks when the back wheel touches down ---------- */
var STP = { p: 0, v: 0, b: 0, run: false, t: 0, pend: 0, maxP: 0, mult: 0, zone: '', cool: 0, hold: false, land: 0, best: 0 };
var STP_BP = 0.8, STP_OVER = 1.22;
function stoppieZone(p) { var d = p * 180 / Math.PI; return d < 8 ? ['', 0] : d < 20 ? ['Stoppie', 2] : d < 34 ? ['High stoppie', 4] : ['Nose pick', 6]; }
function stoppieCrash() {
  var S = STP, lost = Math.round(S.pend);
  S.p = 0; S.v = 0; S.b = 0; S.run = false; S.t = 0; S.pend = 0; S.cool = 1.8;
  car.vx *= 0.25; shakeAmt = Math.max(shakeAmt, 0.4);
  if (typeof onCrash === 'function') onCrash(7);
  toast('Over the bars' + (lost > 0 ? ' · lost $' + lost : ''), 'bad'); feed('Over the bars', lost > 0 ? '-$' + lost : 'stoppie', 'bad');
  if (typeof wlCrash === 'function') wlCrash();
}
function stoppieStep(dt) {
  var S = STP, W = WLY, ok = W.ok && !W.loop && W.cool <= 0, spd = car.vx;
  if (S.cool > 0) S.cool -= dt;
  var hold = ok && W.p < 0.03 && S.cool <= 0 && typeof ctlHeld === 'function' && ctlHeld('stoppie') && (spd > 2.5 || S.p > 0.02);
  S.hold = hold;
  S.b += ((hold ? 1 : 0) - S.b) * Math.min(1, dt / (hold ? 0.1 : 0.06));                 // your hand on the lever
  var sf = clamp((spd - 1.2) / 4, 0, 1), Q = WLB.wh || {};
  var lift = 6.0 * S.b * sf * (Q.stop || 1);                                              // the braking torque: weight thrown over the front axle
  var grav = S.p < STP_BP ? 3.4 * Math.sin(STP_BP - S.p) + 0.6 : 0, tip = S.p > STP_BP ? 7.5 * Math.sin(S.p - STP_BP) : 0;
  var a = S.p > 0.002 || lift > grav ? lift - grav + tip - 2.2 * S.v : 0, prev = S.p;
  S.v += a * dt; S.p += S.v * dt;
  if (S.p <= 0) {
    if (prev > 0.004) { S.land = Math.max(0, -S.v); if (prev > 0.1 && S.v < -0.6) { thump(clamp(-S.v / 3, 0.1, 0.4)); shakeAmt = Math.max(shakeAmt, 0.05); } }
    S.p = 0; S.v = Math.max(0, S.v);
  }
  if (!ok) { S.p = Math.max(0, S.p - 3 * dt); S.v = 0; S.b = 0; }
  if (ok && S.p > STP_OVER) { stoppieCrash(); return; }
  if (ok && S.p > STP_BP && spd < 0.6) { stoppieCrash(); return; }                       // stopped with the tail past the balance point: it falls over the front
  // the front brake slows you; the throttle does nothing with the back wheel in the air
  if (ok && (S.b > 0.05 || S.p > 0.01)) {
    car.vx = Math.max(0, car.vx - (S.b * (5 + 5 * clamp(S.p / 0.3, 0, 1)) + (S.p > 0.01 ? 1.5 : 0)) * dt);
    input.throttle = 0; input.brake = 0; input.handbrake = 0;
    input.steer *= 1 - 0.6 * clamp(S.p / 0.3, 0, 1);
  }
  var z = stoppieZone(S.p); S.zone = z[0]; S.mult = z[1];
  if (ok && S.p > 0.14 && spd > 0.4) {
    if (!S.run) { S.run = true; S.t = 0; S.pend = 0; S.maxP = 0; }
    S.t += dt; S.maxP = Math.max(S.maxP, S.p);
    S.pend += 6 * S.mult * (0.6 + clamp(spd, 0, 20) / 14) * dt;
  } else if (S.run && S.p < 0.03) {
    var pay = Math.round(S.pend);
    if (S.t >= 0.4 && pay > 0) {
      cashAdd(pay); if (typeof cashRefresh === 'function') cashRefresh();
      feed('Stoppie ' + S.t.toFixed(1) + ' s · ' + Math.round(S.maxP * 180 / Math.PI) + '°', '+$' + pay, 'good');
      if (typeof ctlRumble === 'function') ctlRumble(0.2, 90);
      if (typeof wlBank === 'function') wlBank(pay, 0, 0, 0);
      if (S.t > S.best) S.best = S.t;
    }
    S.run = false; S.t = 0; S.pend = 0;
  }
}
function wheelieInit() {
  var b = $('wheelieBtn'); if (!b) return;
  b.innerHTML = '<b>Wheelie mode</b> <kbd>Space</kbd> <i style="font-style:normal">OFF</i>';
  b.addEventListener('pointerdown', function (e) { WLY.btnTap = true; e.preventDefault(); });
  b.addEventListener('pointerup', function () { b.blur(); });
  b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('blur', function () { WLY.btnTap = false; });
}

/* ---------- plugged into the game system (core/engine.js) ---------- */
ENGINE.system('input', 'Actors/wheelie', 200, function (F) { wheelieStep(F.dt); stoppieStep(F.dt); });
ENGINE.boot('init', 'Actors/wheelie', 2100, wheelieInit);

