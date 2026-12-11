/* @module gameplay/rig.js | Gameplay | which bike you ride, its suspension, the rider's feet, and looking around */
/* =====================================================================
   v88 WHEELIE LIFE.
   WLB: which of the three bikes you ride (EMOTO.SPECS): its seat, grips, speed and wheelie feel.
   SUSP: the suspension. Each end is a spring (preload, a rate, a rising rate near the end of travel, a bump stop and a
   top-out stop) and a damper (more rebound than compression; compression softens at high shaft speed). The loads come from
   the bike: its weight split front to rear, the weight thrown forward under braking (the fork dives) and back under power
   (the fork rises, the rear squats). In a wheelie the front wheel carries nothing, so the fork tops out, then catches the
   bike when the front comes down. Road seams, patches, kerbs and landings push the wheels up into their travel.
   LK: drag with the mouse (or a finger) to look round the bike, scroll to zoom, double-click to reset. Riding, the view
   drifts back behind the bike when you let go.
   ===================================================================== */
var WL_BIKES = ['gremlin', 'havoc', 'tempest', 'sprout', 'cruz', 'ridge', 'viper', 'arc'];   // v91: five more on the end (saves keep their bits)
var WLB = { i: 0, id: 'gremlin', S: null, rigs: {}, rr: 0.235, rf: 0.3, zr: -0.55, SC: 1.354, BP: 1.12, wh: { lift: 1, thr: 1, tip: 1, grav: 1, damp: 1, pop: 1 }, sp: null };
var SUSP = { xf: 0, vf: 0, xr: 0, vr: 0, ax: 0, vx0: 0, d: 0, bf: 0, br: 0, up: false, air: false, vh: 0, iy0: null, vy0: 0 };

function wlbPrep(S) {                                                       // spring rates from the corner masses and a ride frequency; preload sets the sag
  var p = S.ph, g = 9.81, cr = Math.cos(S.rake);
  function end(m, fn, T_, sag, prog, ax) {
    var k = m * Math.pow(2 * Math.PI * fn, 2), c0 = 2 * Math.sqrt(k * m), E = { m: m, k: k, T: T_, sag: sag, prog: prog, cc: c0 * p.zc, cr: c0 * p.zr, ax: ax };
    E.P0 = Math.max(0, m * g * ax - k * sag * (1 + prog * (sag / T_) * (sag / T_)));
    return E;
  }
  return { F: end(p.m * p.wf - p.muF, p.fnF, S.travF, S.sagF, p.progF, cr), R: end(p.m * (1 - p.wf) - p.muR, p.fnR, S.travR, S.sagR, p.progR, 1) };
}
function suspSpring(E, x) {
  var f = E.P0 + E.k * x * (1 + E.prog * (x / E.T) * (x / E.T)), e = x - 0.86 * E.T;
  if (e > 0) f += 10 * E.k * e * e / (0.14 * E.T);                        // the bump stop
  if (x > E.T) f += 90 * E.k * (x - E.T);                                  // metal to metal
  if (x < 0) f += 70 * E.k * x;                                            // the top-out spring
  return f;
}
function suspDamp(E, v) { return v > 0 ? (v < 0.5 ? E.cc * v : E.cc * (0.5 + 0.4 * (v - 0.5))) : E.cr * v; }
function wlBump(d) {                                                        // the road under a wheel, d metres along it
  var s = 0.0011 * Math.sin(d * 6.1) + 0.0008 * Math.sin(d * 11.3 + 1.3) + 0.0005 * Math.sin(d * 19.7 + 0.4);
  var L = 12.5, k = Math.floor(d / L), f = d - k * L, h = Math.sin(k * 12.9898) * 43758.5453; h -= Math.floor(h);
  if (f < 0.3) s += 0.006 * Math.sin(f / 0.3 * Math.PI) * (0.5 + h);                                   // an expansion seam
  if (h < 0.22) { var c = 4 + h * 20, w = 0.6 + h * 2.2; if (f > c && f < c + w) s += (h < 0.1 ? -0.014 : 0.012) * Math.sin((f - c) / w * Math.PI); }   // a patch or a dip
  return s;
}
function suspReset() {
  var E = WLB.sp; SUSP.xf = E ? E.F.sag : 0; SUSP.xr = E ? E.R.sag : 0; SUSP.vf = SUSP.vr = 0; SUSP.ax = 0;
  SUSP.vx0 = typeof car !== 'undefined' ? car.vx : 0; SUSP.iy0 = null; SUSP.vy0 = 0; SUSP.up = false; SUSP.air = false;
}
function suspStep(dt, F) {
  var E = WLB.sp, S = WLB.S, st = SUSP; if (!E || !S || !(dt > 0)) return;
  dt = Math.min(dt, 0.05);
  var g = 9.81, p = S.ph, wb = S.zf - S.zr, cr = E.F.ax;
  var raw = (car.vx - st.vx0) / dt; st.vx0 = car.vx;
  st.ax += (clamp(raw, -14, 10) - st.ax) * Math.min(1, dt * 9);
  var ax = st.ax, dW = p.m * ax * p.h / wb;
  var up = WLY.p > 0.004, dn = typeof STP !== 'undefined' && STP.p > 0.004, air = typeof AIR !== 'undefined' && AIR.h > 0.04;
  var WF = Math.max(0, E.F.m * g - (ax < 0 ? dW * p.dive : dW * 0.85)) * cr;                       // along the fork
  var WR = Math.max(0, E.R.m * g + (ax > 0 ? dW * (1 - p.as) : dW));
  if (up) { WR += E.F.m * g; WF = 0; }
  if (dn) { WF += E.R.m * g * cr; WR = 0; }                                                        // a stoppie: all of it on the fork, the back wheel hangs
  if (st.up && !up) st.vf += clamp((WLY.land || 0) * wb, 0, 4.5);                                // the front wheel comes back down
  if (st.dn && !dn) st.vr += clamp((STP.land || 0) * wb, 0, 4.5);                                // the back wheel comes back down
  st.dn = dn;
  if (st.air && !air) { var vl = clamp(-st.vh, 0, 9); st.vf += vl * cr; st.vr += vl; }            // landing a jump: how hard depends on your fall relative to the slope you land on
  st.up = up; st.air = air; st.vh = air ? AIR.vh - (typeof SKP !== 'undefined' && SKP.on ? SKP.sl : (rd.sl || 0) * Math.cos(rd.psi || 0)) * car.vx : 0;
  var iy = F.iy;                                                                                   // kerbs and dips: the whole bike pushed up or let down
  if (st.iy0 !== null && !air) { var vy = clamp((iy - st.iy0) / dt, -6, 6), dv = clamp(vy - st.vy0, -2.5, 2.5); st.vy0 = vy; if (!dn) st.vr += dv * 0.9; if (!up) st.vf += dv * 0.9 * cr; }
  else st.vy0 = 0;
  st.iy0 = iy;
  st.d += car.vx * dt;                                                                             // the road under each wheel
  var bfN = up || air ? st.bf * 0.9 : wlBump(st.d + wb), brN = air || dn ? st.br * 0.9 : wlBump(st.d);
  var dbf = (bfN - st.bf) / cr, dbr = brN - st.br; st.bf = bfN; st.br = brN;
  var n = Math.min(14, Math.ceil(dt * 360)), h = dt / n, a;
  for (var i = 0; i < n; i++) {
    if (up || air) a = (-suspSpring(E.F, st.xf) - suspDamp(E.F, st.vf)) / p.muF - g * cr;         // the wheel hangs: the fork extends
    else { st.xf += dbf / n; a = (WF - suspSpring(E.F, st.xf) - suspDamp(E.F, st.vf)) / E.F.m; }
    st.vf += a * h; st.xf += st.vf * h;
    if (air || dn) a = (-suspSpring(E.R, st.xr) - suspDamp(E.R, st.vr)) / p.muR - g;
    else { st.xr += dbr / n; a = (WR - suspSpring(E.R, st.xr) - suspDamp(E.R, st.vr)) / E.R.m; }
    st.vr += a * h; st.xr += st.vr * h;
  }
  if (st.xf < -0.004) { st.xf = -0.004; st.vf = Math.max(0, st.vf); } else if (st.xf > E.F.T + 0.004) { st.xf = E.F.T + 0.004; st.vf = Math.min(0, st.vf); }
  if (st.xr < -0.004) { st.xr = -0.004; st.vr = Math.max(0, st.vr); } else if (st.xr > E.R.T + 0.004) { st.xr = E.R.T + 0.004; st.vr = Math.min(0, st.vr); }
}

/* ---------- choosing a bike: its seat and grips for the rider, its speed and power for the physics ---------- */
function wlbGc() { for (var i = 0; i < GCARS.length; i++) if (GCARS[i].id === 'in11') return GCARS[i]; return null; }
function wlbOwned(i) { return i === 0 || ((WL.sv.ownB >> i) & 1) === 1; }
function wlbSelect(i) {
  i = clamp(i | 0, 0, WL_BIKES.length - 1); if (!wlbOwned(i)) i = 0;
  var S = EMOTO.SPECS[WL_BIKES[i]];
  var tn = typeof modsTune === 'function' ? modsTune(S.id) : {}, t = function (k) { return clamp(+tn[k] || 0, -1, 1); };      // the Mod Shop's tuning sliders, -1 to 1
  var Sx = Object.assign({}, S, { ph: Object.assign({}, S.ph), sagF: S.sagF * (1 - 0.35 * t('height')), sagR: S.sagR * (1 - 0.35 * t('height')) });
  Sx.ph.fnF *= 1 + 0.3 * t('fork'); Sx.ph.fnR *= 1 + 0.3 * t('shock'); Sx.ph.zc *= 1 + 0.5 * t('damp'); Sx.ph.zr *= 1 + 0.5 * t('damp');
  var w = S.wh, wl = 1 + 0.3 * t('lift'), ws = t('stab');
  var kk = S.k || 1;                                                       // a bike built at another size: everything the rider and the physics use is scaled
  WLB.i = i; WLB.id = S.id; WLB.S = S; WLB.rr = S.rr * kk; WLB.rf = S.rf * kk; WLB.zr = S.zr * kk; WLB.SC = EMOTO.scrape(S); WLB.BP = WLB.SC - 0.234; WLB.sp = wlbPrep(Sx);
  WLB.wh = { lift: w.lift * wl, thr: w.thr * wl, pop: w.pop * wl, tip: w.tip * (1 - 0.25 * ws), grav: w.grav, damp: w.damp * (1 + 0.4 * ws), stop: 1 + 0.2 * t('brake') };
  var bo = (EMOTO.BAR_OPT || {})[typeof modsGet === 'function' ? modsGet(S.id).bar : 'stock'] || [0, 0];
  var d = DRV.in11; d.sy = S.rider.sy * kk; d.sz = S.rider.sz * kk; d.lean = S.rider.lean; d.roofY = S.rider.roofY * kk; d.dash = (S.bar.y + bo[0]) * kk; d.dz = (S.bar.z + bo[1]) * kk; d.bar = (S.bar.h - 0.06) * kk;
  var gc = wlbGc(), c = S.car;
  if (gc) { gc.name = S.name; gc.kmh = Math.round(c.kmh * (1 + 0.25 * t('top'))); gc.ev = { vb: c.vb * (1 + 0.2 * t('power')), vmax: c.vmax * (1 + 0.25 * t('top')), regen: 0.05 }; gc.pw = c.pw * (1 + 0.4 * t('power')); gc.fm = c.fm; gc.ms = c.ms; gc.cam = c.cam; gc.tag = S.tag; gc.br = 1 + 0.4 * t('brake'); }
  suspReset();
}
function wlbRig() {                                                        // the bike you ride, built with the Mod Shop's parts (rebuilt when they change)
  var key = typeof modsKey === 'function' ? modsKey(WLB.id) : '', R = WLB.rigs[WLB.id];
  if (R && R._key !== key) { wlbDispose(R); R = null; }
  if (!R) { R = WLB.rigs[WLB.id] = EMOTO.build(T, WLB.id, typeof modsOpts === 'function' ? modsOpts(WLB.id) : {}); R._key = key; R.group.visible = false; carRoot.add(R.group); }
  wlPaintApply(R); return R;
}
function wlbDispose(R) {
  if (R.group.parent) R.group.parent.remove(R.group);
  var seen = [];
  R.group.traverse(function (o) {
    if (o.geometry) o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach(function (m) { if (seen.indexOf(m) < 0) { seen.push(m); if (m.map) m.map.dispose(); m.dispose(); } });
  });
}
function wlbSwap(i) {                                                       // from the Garage: ride another bike, right where you are
  if (WL.bike) WL.bike.group.visible = false;
  wlbSelect(i); WL.sv.bike = WLB.i; wlSave();
  if (WL.sp) WL.bike = wlbRig();
  if (started && PLY.mode === 'car' && typeof TI_IN11 !== 'undefined' && HERO.ti === TI_IN11) { cheatCar(TI_IN11, G.own.in11.color); garageActivate(TI_IN11); WL.on = false; }
}
var _gaWL = garageActivate;
garageActivate = function (ti) { _gaWL(ti); if (typeof TI_IN11 !== 'undefined' && ti === TI_IN11 && WLB.S) { HERO.zr = WLB.zr; HERO.zf = WLB.S.zf * (WLB.S.k || 1); } };

/* ---------- the rider's feet on the pegs (after the seated pose has been set) ---------- */
var _ftT = null, _ftP = null;
ENGINE.system('actors', 'Gameplay/rider feet', 2300, function () {
  var a = PLY.actor, R = WL.bike;
  if (!WL.on || !R || !a || !HERO.seated || a.tum.parent !== bodyG || !a.tum.visible || PLY.mode !== 'car') return;
  if (!_ftT) { _ftT = new T.Vector3(); _ftP = new T.Vector3(); }
  var pg = R.spec.peg, C = R.chassis; C.updateMatrixWorld(true);
  [['L', 1], ['R', -1]].forEach(function (q) {
    C.localToWorld(_ftT.set(q[1] * (pg[0] - 0.015), pg[1] + 0.078, pg[2] - 0.03));
    C.localToWorld(_ftP.set(q[1] * (pg[0] + 0.14), pg[1] + 0.5, pg[2] + 0.6));
    a.h.ikLeg(q[0], _ftT, _ftP, 1);
  });
  var b = a.h.bones; if (b.anL) b.anL.rotation.set(-0.15, 0, 0); if (b.anR) b.anR.rotation.set(-0.15, 0, 0);
});

/* ---------- looking around ---------- */
var LK = { yaw: 0, pitch: 0, zoom: 1, drag: null, idle: 9 };
function lkFree(e) { var t = e && e.target; return !(t && t.closest && t.closest('button, input, a, #wlPanel, #wlSide, #wlTut, #wheelieBtn, #wlHud, #topBtns, #wlHints, #wlShop, #wlTouch')); }
function lkOn() { return typeof started !== 'undefined' && started && !inMenu && !(typeof WLU !== 'undefined' && WLU.panel) && !(typeof MSHOP !== 'undefined' && MSHOP.open); }
window.addEventListener('pointerdown', function (e) {
  if (!lkOn() || !lkFree(e) || (e.pointerType === 'mouse' && e.button > 2)) return;
  LK.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; LK.idle = 0; document.body.style.cursor = 'grabbing';
}, true);
window.addEventListener('pointermove', function (e) {
  var d = LK.drag; if (!d || e.pointerId !== d.id) return;
  var dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
  LK.yaw -= dx * 0.0065; LK.pitch = clamp(LK.pitch + dy * 0.0045, -0.3, 0.95); LK.idle = 0;
}, true);
function lkUp(e) { if (LK.drag && (!e || !e.pointerId || e.pointerId === LK.drag.id)) { LK.drag = null; document.body.style.cursor = ''; } }
window.addEventListener('pointerup', lkUp, true); window.addEventListener('pointercancel', lkUp, true); window.addEventListener('blur', function () { lkUp(); });
window.addEventListener('dblclick', function (e) { if (!lkOn() || !lkFree(e)) return; LK.yaw = 0; LK.pitch = 0; LK.zoom = 1; }, true);
function lkWheel(e) {                                                       // called from the input gate (early.js), which stops the game hearing the wheel
  if (!lkOn() || !lkFree(e)) return false;
  var k = e.deltaMode === 1 ? 16 : 1, dy = e.deltaY * k, dx = e.deltaX * k;
  if (e.ctrlKey) dy *= 4;                                                   // a trackpad pinch
  if (Math.abs(dx) > Math.abs(dy) * 1.2) { LK.yaw -= dx * 0.004; LK.idle = 0; }
  else LK.zoom = clamp(LK.zoom * Math.exp(dy * 0.0012), 0.55, 2.4);
  return true;
}
window.__wlLook = { wheel: lkWheel };
var _lkP = null, _lkO = null, _lkQ = null, _lkQ2 = null, _lkR = null, _lkY = null;
function lookFrame(dt) {
  if (!_lkP) { _lkP = new T.Vector3(); _lkO = new T.Vector3(); _lkQ = new T.Quaternion(); _lkQ2 = new T.Quaternion(); _lkR = new T.Vector3(); _lkY = new T.Vector3(0, 1, 0); }
  if (!started || inMenu) { LK.yaw = 0; LK.pitch = 0; LK.drag = null; return; }
  if (PLY.mode !== 'car' || !carRoot.visible) return;
  LK.idle += dt;
  LK.yaw = Math.atan2(Math.sin(LK.yaw), Math.cos(LK.yaw));
  var CO = typeof CAMO !== 'undefined' ? CAMO : { dist: 1, ang: 0, recenter: true }, chase = cs.mode === 0;
  if (CO.recenter && !LK.drag && LK.idle > 1.3 && Math.abs(car.vx) > 2.5 && !paused) { var k = Math.min(1, dt * 1.8); LK.yaw *= 1 - k; LK.pitch *= 1 - k; }
  var zoom = LK.zoom * (chase ? CO.dist : 1), pitch = clamp(LK.pitch + (chase ? CO.ang : 0), -0.3, 1.1);     // Settings > Camera: distance and height
  if (Math.abs(LK.yaw) < 1e-4 && Math.abs(pitch) < 1e-4 && Math.abs(zoom - 1) < 1e-3) return;
  _lkP.copy(carRoot.position); _lkP.y += chase ? 0.95 : 0;
  _lkR.set(1, 0, 0).applyQuaternion(camera.quaternion); _lkR.y = 0; if (_lkR.lengthSq() < 1e-6) _lkR.set(1, 0, 0); _lkR.normalize();
  _lkQ.setFromAxisAngle(_lkY, LK.yaw); _lkQ2.setFromAxisAngle(_lkR, -pitch); _lkQ.multiply(_lkQ2);
  if (chase) {
    _lkO.copy(camera.position).sub(_lkP).applyQuaternion(_lkQ).multiplyScalar(zoom);
    camera.position.copy(_lkP).add(_lkO);
    var gy = (typeof rd !== 'undefined' && isFinite(rd.y) ? rd.y : carRoot.position.y) + 0.25; if (camera.position.y < gy) camera.position.y = gy;
  }
  camera.quaternion.premultiply(_lkQ);
}
ENGINE.system('camera', 'Gameplay/look around', 680, function (F) { lookFrame(F.rawDt || F.dt); });
