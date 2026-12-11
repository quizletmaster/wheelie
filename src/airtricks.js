/* @module gameplay/airtricks.js | Gameplay | air tricks, flips and combos */
/* =====================================================================
   v90 AIR TRICKS AND COMBOS.
   In the air, hold a trick button: Q superman, E can-can, F no-footer, G no-hander (the same buttons as the wheelie tricks, rebindable).
   They pay while you hold them, but let go before you land or you bail. Flips are the game's own: in the air press the brake for a
   backflip, the throttle for a front flip (a key you were already holding when you took off does nothing until you press it again).
   Every wheelie, stoppie and landed jump within 3 seconds of the last one builds a combo: x1.5, x2, x2.5 ... up to x5, paid as a bonus
   when the combo ends. Crash and the combo is gone.
   ===================================================================== */
var AIRT_DEF = { t1: ['Superman', 70], t2: ['Can-can', 50], t3: ['No-footer', 55], t4: ['No-hander', 45] };      // name, $ per second held
var AIRT = { k: { t1: 0, t2: 0, t3: 0, t4: 0 }, used: {}, pend: 0, lastJ: null, air: false, flips: 0 };
var CMB = { n: 0, list: [], t: 0, mult: 1, bank: 0, best: 0, el: null, shown: '' };
function airtIn() { return typeof AIR !== 'undefined' && AIR.h > 0.5 && !AIR.on && PLY.mode === 'car' && !!HERO.bike && typeof WL !== 'undefined' && WL.on; }
function airtStep(dt) {
  var up = airtIn();
  if (up && !AIRT.air) { AIRT.air = true; AIRT.pend = 0; AIRT.used = {}; }
  ['t1', 't2', 't3', 't4'].forEach(function (id) {
    var on = up && typeof ctlHeld === 'function' && ctlHeld(id), k = AIRT.k[id];
    AIRT.k[id] = on ? Math.min(1, k + dt / 0.16) : Math.max(0, k - dt / (up ? 0.2 : 0.08));
    if (on && AIRT.k[id] > 0.6) {
      AIRT.pend += AIRT_DEF[id][1] * dt * (1 + 0.25 * Object.keys(AIRT.used).length);
      if (!AIRT.used[id]) { AIRT.used[id] = 1; if (typeof ctlRumble === 'function') ctlRumble(0.2, 60); }
    }
  });
}
function airtFrame() {                                             // a landing: pay for what you did up there, or bail
  var J = typeof JUMP !== 'undefined' ? JUMP.last : null;
  if (!J || J === AIRT.lastJ) { if (!airtIn() && AIRT.air && AIR.h <= 0) AIRT.air = false; return; }
  AIRT.lastJ = J; AIRT.air = false;
  if (PLY.mode !== 'car' || !HERO.bike) return;
  var kmax = Math.max(AIRT.k.t1, AIRT.k.t2, AIRT.k.t3, AIRT.k.t4), names = Object.keys(AIRT.used).map(function (id) { return AIRT_DEF[id][0]; });
  if (J.flips > 0) for (var f = 0; f < J.flips; f++) names.push(J.fdir === 'back' ? 'Backflip' : 'Front flip');
  if (J.bad) { if (names.length || AIRT.pend > 0) feed('Bailed', names.join(' + ') || 'landing', 'bad'); AIRT.pend = 0; cmbBreak(); return; }
  if (kmax > 0.5 && names.length) {                               // still stretched out when the wheels touched
    try { if (typeof onCrash === 'function') onCrash(7); } catch (e) {}
    toast('Bailed the ' + names[0].toLowerCase(), 'bad'); feed('Bailed', '-$' + Math.round(AIRT.pend), 'bad');
    car.vx *= 0.3; shakeAmt = Math.max(shakeAmt, 0.4); if (typeof wlCrash === 'function') wlCrash(); AIRT.pend = 0; cmbBreak(); return;
  }
  var gap = typeof SKP !== 'undefined' && SKP.on && SKP.la > 100 && SKP.la < 113 && SKP.lb > 4 && SKP.lb < 20 && SKP.a < 99;     // over the mega ramp's gap
  if (gap && typeof chlEvent === 'function') chlEvent('mega', 1);
  var pay = Math.round(AIRT.pend) + J.flips * (J.fdir === 'back' ? 300 : 250) + (J.t > 0.8 ? Math.round(30 * J.t * J.t) : 0) + (gap ? 250 : 0);
  AIRT.pend = 0;
  if (pay <= 0) return;
  var what = names.length ? names.join(' + ') : gap ? 'Mega ramp gap' : 'Big air';
  cashAdd(pay); if (typeof cashRefresh === 'function') cashRefresh();
  feed(what + ' · ' + J.t.toFixed(1) + ' s', '+$' + pay, 'good'); if (typeof ctlRumble === 'function') ctlRumble(0.35, 110);
  cmbAdd(what, pay);
  if (typeof chlEvent === 'function') { chlEvent('air', J.t); if (J.flips > 0) chlEvent('flip', J.flips); if (names.length) chlEvent('airtrick', names.length); }
}

/* ---------- the rider's body for each air trick (after the seat, the pegs and the wheelie tricks) ---------- */
var _atA = null, _atB = null;
function airtPoseBody() {
  var a = PLY.actor, R = typeof WL !== 'undefined' ? WL.bike : null, K = AIRT.k;
  if (!R || !a || !HERO.seated || a.tum.parent !== bodyG || PLY.mode !== 'car' || !a.tum.visible) return;
  if (!(K.t1 || K.t2 || K.t3 || K.t4)) return;
  if (!_atA) { _atA = new T.Vector3(); _atB = new T.Vector3(); }
  var S = R.spec, C = R.chassis, h = a.h, b = h.bones, pg = S.peg, Bb = R.bar || S.bar, gx = Bb.h - 0.06;
  C.updateMatrixWorld(true);
  if (K.t1) { b.spine.rotation.x += 0.55 * K.t1; b.hips.rotation.x -= 0.35 * K.t1; }                     // superman: the body stretches out behind the bars
  h.root.updateMatrixWorld(true);
  [['L', 1], ['R', -1]].forEach(function (q) {
    var sm = K.t1, cc = q[0] === 'L' ? K.t2 : 0, nf = K.t3; if (!(sm || cc || nf)) return;
    var x = q[1] * (pg[0] - 0.015), y = pg[1] + 0.078, z = pg[2] - 0.03;
    x += q[1] * 0.45 * nf; y += 0.15 * nf; z += 0.1 * nf;                                                // no-footer: both feet off, out wide
    x -= q[1] * 0.6 * cc; y += 0.42 * cc; z += 0.3 * cc;                                                 // can-can: the left leg kicked over the seat
    x = x * (1 - sm) + q[1] * 0.1 * sm; y += 0.62 * sm; z -= 1.0 * sm;                                   // superman: both legs straight back
    C.localToWorld(_atA.set(x, y, z)); C.localToWorld(_atB.set(q[1] * 0.3, pg[1] + 0.55 + 0.2 * sm, pg[2] + 0.5 - 0.9 * sm));
    h.ikLeg(q[0], _atA, _atB, 1);
  });
  if (K.t4) [['L', 1], ['R', -1]].forEach(function (q) {                                              // no-hander: both arms out
    C.localToWorld(_atA.set(q[1] * gx, Bb.y, Bb.z)); var gr = _atA.clone();
    C.localToWorld(_atA.set(q[1] * (gx + 0.5), Bb.y + 0.3, Bb.z - 0.2)); gr.lerp(_atA, K.t4);
    C.localToWorld(_atB.set(q[1] * (gx + 0.35), Bb.y - 0.2, Bb.z - 0.5));
    h.ikArm(q[0], gr, _atB, 1);
  });
}

/* ---------- combos ---------- */
function cmbAdd(name, pay) {
  if (CMB.t <= 0) { CMB.n = 0; CMB.list = []; CMB.bank = 0; }
  CMB.n++; CMB.list.push(name); CMB.bank += pay; CMB.t = 3; CMB.mult = Math.min(5, 1 + 0.5 * (CMB.n - 1));
  if (CMB.n > CMB.best) CMB.best = CMB.n;
  if (CMB.n >= 2 && typeof chlEvent === 'function') chlEvent('combo', CMB.n);
}
function cmbBreak() {
  if (CMB.n >= 2) toast('Combo lost', 'bad');
  CMB.n = 0; CMB.list = []; CMB.t = 0; CMB.bank = 0; CMB.mult = 1;
}
function cmbStep(dt) {
  if (CMB.n <= 0) return;
  var busy = (typeof WLY !== 'undefined' && WLY.run) || (typeof STP !== 'undefined' && STP.run) || airtIn();
  if (!busy) CMB.t -= dt;                                          // the clock only runs between moves
  if (CMB.t > 0) return;
  if (CMB.n >= 2) {
    var bonus = Math.round(CMB.bank * (CMB.mult - 1));
    cashAdd(bonus); if (typeof cashRefresh === 'function') cashRefresh();
    feed('Combo x' + CMB.mult + ' · ' + CMB.n + ' moves', '+$' + bonus, 'good'); toast('Combo x' + CMB.mult + '! +$' + bonus, 'good');
    if (typeof ctlRumble === 'function') ctlRumble(0.5, 160);
  }
  CMB.n = 0; CMB.list = []; CMB.bank = 0; CMB.mult = 1;
}
function cmbHud() {
  if (!CMB.el) {
    var d = document.createElement('div'); d.id = 'wlCombo'; d.className = 'hud'; d.innerHTML = '<b></b><span></span><i><u></u></i>';
    ($('hud') || document.body).appendChild(d); CMB.el = d;
    var st = document.createElement('style');
    st.textContent = '#wlCombo{position:absolute;left:50%;bottom:118px;transform:translateX(-50%);min-width:220px;max-width:min(560px,80vw);padding:8px 14px 10px;border-radius:12px;background:rgba(10,13,19,.78);border:1px solid rgba(255,174,43,.6);text-align:center;color:#e9edf3;pointer-events:none;display:none}' +
      '#wlCombo b{display:block;font:800 22px/1 var(--display);letter-spacing:.06em;color:#ffae2b}#wlCombo span{display:block;margin-top:4px;font:600 12px/1.3 system-ui,sans-serif;color:#cfd6e0}' +
      '#wlCombo i{display:block;height:4px;margin-top:7px;border-radius:2px;background:rgba(255,255,255,.15);overflow:hidden}#wlCombo u{display:block;height:100%;background:#ffae2b}' +
      'body.wlS #wlCombo{display:none!important}@media (max-height:500px){#wlCombo{bottom:auto;top:58px}}';
    document.head.appendChild(st);
  }
  var air = airtIn() && (Object.keys(AIRT.used).length || AIRT.pend > 0), show = CMB.n >= 1 || air, key;
  if (!show) { if (CMB.el.style.display !== 'none') CMB.el.style.display = 'none'; return; }
  var tag = air ? Object.keys(AIRT.used).map(function (id) { return AIRT_DEF[id][0]; }).join(' + ') + '  +$' + Math.round(AIRT.pend) : '';
  key = (CMB.n >= 2 ? 'COMBO x' + CMB.mult : air ? 'AIR' : 'COMBO') + '|' + (CMB.list.slice(-4).join(' · ') + (tag ? (CMB.list.length ? ' · ' : '') + tag : ''));
  if (CMB.el.style.display !== 'block') CMB.el.style.display = 'block';
  if (CMB.shown !== key) { CMB.shown = key; var p = key.split('|'); CMB.el.children[0].textContent = p[0]; CMB.el.children[1].textContent = p[1]; }
  CMB.el.children[2].firstChild.style.width = Math.round(100 * clamp(CMB.t / 3, 0, 1)) + '%';
}
ENGINE.system('input', 'Gameplay/air tricks', 192, function (F) { airtStep(F.dt); cmbStep(F.active ? F.dt : 0); });
ENGINE.system('actors', 'Gameplay/air trick poses', 2360, airtPoseBody);
ENGINE.system('pose', 'Gameplay/air trick landings', 110, airtFrame);
ENGINE.system('pose', 'Gameplay/combo hud', 906, cmbHud);
ENGINE.boot('init', 'Gameplay/air tricks hooks', 9013, function () { if (window.__hw) Object.assign(window.__hw, { AIRT: AIRT, CMB: CMB, cmbAdd: cmbAdd }); });
