/* @module gameplay/wheelie_life.js | Gameplay | Wheelie Life: your bike in the city, the wheelie gauge, sparks and pay */
/* =====================================================================
   v88 WHEELIE LIFE. You start in the middle of Midtown on the Gremlin (more bikes in the Garage). Press Space for Wheelie Mode
   and feather W: every second up pays, and the further back the bike is the more it pays (the gauge on the right shows the zones).
   The cash is banked when the front wheel comes back down cleanly; loop out and you lose it. Touch the rear fender to the road for
   a fender scrape: sparks, the best rate in the game, and the closest you can get to going over. O on foot brings your bike back.
   ===================================================================== */
var WL = { bike: null, on: false, sp: null, spN: 160, spI: 0, spAcc: 0, snd: null, hud: null, cv: null, ctx: null, key: 'wheelielife.v1', sv: { best: 0, bestAng: 0, bestPay: 0, total: 0, scrapes: 0, bike: 0, ownB: 1, pnt: 0, paint: 0, own: 1, codes: 0, tut: 0 }, spot: null, first: true, _v: null, flash: 0 };
function wlLoad() { try { var o = JSON.parse(localStorage.getItem(WL.key) || 'null'); if (o) for (var k in WL.sv) if (typeof o[k] === 'number') WL.sv[k] = o[k]; } catch (e) {} }
function wlSave() { try { localStorage.setItem(WL.key, JSON.stringify(WL.sv)); } catch (e) {} }

/* ---------- the bike you ride: the detailed model rides on the hero's root, the kit body is hidden ---------- */
function wlBuild() {
  if (WL.bike) return;
  WL.bike = wlbRig();
  // sparks: a pool of points, additive, falling and fading
  var n = WL.spN, g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3));
  var sc = document.createElement('canvas'); sc.width = sc.height = 32; var sx = sc.getContext('2d'), sg = sx.createRadialGradient(16, 16, 0, 16, 16, 16);
  sg.addColorStop(0, 'rgba(255,255,255,1)'); sg.addColorStop(0.25, 'rgba(255,230,180,0.9)'); sg.addColorStop(1, 'rgba(255,140,40,0)'); sx.fillStyle = sg; sx.fillRect(0, 0, 32, 32);
  var stx = new T.CanvasTexture(sc);
  var m = new T.PointsMaterial({ map: stx, size: 0.09, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true });
  var P = new T.Points(g, m); P.frustumCulled = false; P.renderOrder = 5; scene.add(P);
  WL.sp = { pts: P, v: new Float32Array(n * 3), life: new Float32Array(n) };
  WL._v = new T.Vector3();
}
function wlHideKit(hide) {
  if (!HERO.mesh) return;
  ['hull', 'roof', 'trim', 'seat', 'tail', 'head', 'glass', 'dtl', 'under'].forEach(function (k) { var m = HERO.mesh[k]; if (m && hide) m.visible = false; });
  if (HERO.sigs) HERO.sigs.forEach(function (s) { s.m.visible = !hide; });
  if (HERO.glow) HERO.glow.visible = HERO.glow.visible && !hide;
  wheelsF.concat(wheelsR).forEach(function (w) { w.visible = !hide; });
}
function wlPose(F) {
  var on = typeof TI_IN11 !== 'undefined' && HERO.ti === TI_IN11 && carRoot.visible && PLY.mode !== 'foot';
  if (on && !WL.sp) wlBuild();
  if (WL.sp && WL.bike !== WLB.rigs[WLB.id]) { if (WL.bike) WL.bike.group.visible = false; WL.bike = wlbRig(); WL.on = false; }
  if (WL.bike) WL.bike.group.visible = on;
  if (on !== WL.on) { WL.on = on; wlHideKit(on); if (!on) { bodyG.position.set(0, 0, 0); bodyG.rotation.set(0, 0, 0); } else suspReset(); if (!on && typeof applyHeroSkin === 'function' && HERO.ti >= 0 && HERO.ti !== TI_IN11) { /* the next car's skin restores itself */ } }
  if (!on) { wlSparkStep(F.dt, false); wlSound(0, 0); return; }
  wlHideKit(true);
  var lit = typeof lights !== 'undefined' ? lights.mode !== 2 : true;
  WL.bike.update(F.dt * (paused || inMenu ? 0 : 1), car.vx, car.delta || 0, input.brake > 0.1 && car.vx > 0.5, lit);
  // the suspension: the frame, bodywork and rider ride on the springs, the wheels stay on the road
  if (!paused && !inMenu) suspStep(F.dt, F);
  var Rg = WL.bike; Rg.pose(SUSP.xf, SUSP.xr, SUSP.bf, SUSP.br);
  bodyG.position.copy(Rg.chassis.position).multiplyScalar(Rg.spec.k || 1); bodyG.rotation.set(Rg.chassis.rotation.x, 0, 0);
  if (typeof steerWheel !== 'undefined' && steerWheel) steerWheel.quaternion.setFromAxisAngle(Rg.steerAxis, -Rg.steerNow());
  // sparks and the scrape sound while the fender is on the road
  var scr = WLY.scrape && car.vx > 0.8 && !paused && !inMenu;
  wlSparkStep(F.dt, scr);
  wlSound(scr ? clamp(car.vx / 10, 0.25, 1) : 0, WLY.p);
}
function wlSparkStep(dt, emit) {
  if (!WL.sp) return;
  var S = WL.sp, P = S.pts.geometry.attributes.position, C = S.pts.geometry.attributes.color, n = WL.spN, i;
  if (emit) {
    var v = WL._v.set(0, WL.bike.tail.y - 0.01, WL.bike.tail.z + 0.02); WL.bike.chassis.localToWorld(v);
    var sn = Math.sin(car.th), cs_ = Math.cos(car.th), sp = car.vx;
    S.acc = (S.acc || 0) + dt * (60 + sp * 14);
    while (S.acc >= 1) {
      S.acc -= 1; i = WL.spI = (WL.spI + 1) % n;
      P.setXYZ(i, v.x + rnd(-0.03, 0.03), v.y, v.z + rnd(-0.03, 0.03));
      var back = -sp * rnd(0.55, 1.0), side = rnd(-1.6, 1.6);
      S.v[i * 3] = sn * back + cs_ * side; S.v[i * 3 + 1] = rnd(0.6, 2.6); S.v[i * 3 + 2] = cs_ * back - sn * side;
      S.life[i] = rnd(0.25, 0.6);
    }
  }
  for (i = 0; i < n; i++) {
    if (S.life[i] <= 0) { C.setXYZ(i, 0, 0, 0); continue; }
    S.life[i] -= dt; S.v[i * 3 + 1] -= 9.8 * dt;
    var x = P.getX(i) + S.v[i * 3] * dt, y = P.getY(i) + S.v[i * 3 + 1] * dt, z = P.getZ(i) + S.v[i * 3 + 2] * dt;
    if (y < rd.y + 0.01 && S.v[i * 3 + 1] < 0) { y = rd.y + 0.01; S.v[i * 3 + 1] *= -0.3; S.v[i * 3] *= 0.6; S.v[i * 3 + 2] *= 0.6; }
    P.setXYZ(i, x, y, z);
    var f = clamp(S.life[i] / 0.45, 0, 1); C.setXYZ(i, 1.0 * f + 0.2, 0.62 * f * f + 0.1, 0.18 * f * f * f);
  }
  P.needsUpdate = true; C.needsUpdate = true;
}
/* the scrape: filtered noise, louder and brighter with speed */
function wlSound(k, p) {
  var A = typeof audio !== 'undefined' ? audio : null; if (!A || !A.ctx) return;
  if (!WL.snd) {
    try {
      var c = A.ctx, len = c.sampleRate * 1, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i * 0.013));
      var src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.9;
      var g = c.createGain(); g.gain.value = 0;
      src.connect(bp); bp.connect(g); g.connect(A.master || c.destination); src.start();
      WL.snd = { g: g, bp: bp };
    } catch (e) { WL.snd = { g: null }; }
  }
  if (!WL.snd.g) return;
  var t = A.ctx.currentTime, on = k > 0 && !A.muted;
  WL.snd.g.gain.setTargetAtTime(on ? 0.06 + 0.16 * k : 0, t, on ? 0.02 : 0.08);
  WL.snd.bp.frequency.setTargetAtTime(1800 + 2600 * k, t, 0.05);
}
function wlKiss() { WL.flash = 1; WL.sv.scrapes++; toast('Fender scrape!', 'good'); if (typeof ctlRumble === 'function') ctlRumble(0.55, 140); }
function wlCrash() { WL.flash = -1; if (typeof ctlRumble === 'function') ctlRumble(1, 320); if (typeof cmbBreak === 'function') cmbBreak(); }
function wlBank(pay, t, maxP, scrT) {
  if (typeof cmbAdd === 'function') cmbAdd(t > 0 ? (scrT > 0 ? 'Fender scrape' : 'Wheelie') : 'Stoppie', pay);          // v90: every banked move feeds the combo
  if (typeof chlEvent === 'function') { if (t > 0) { chlEvent('wheelie', typeof WLY !== 'undefined' ? WLY.dist : 0); if (scrT > 0) chlEvent('scrape', 1); } else chlEvent('stoppie', typeof STP !== 'undefined' ? STP.t : 0); }
  var S = WL.sv, rec = [];
  S.total += pay; WL.last = pay; WL.bankN = (WL.bankN | 0) + 1;
  if (t > S.best) { S.best = t; rec.push('longest'); }
  if (maxP > S.bestAng) { S.bestAng = maxP; rec.push('steepest'); }
  if (pay > S.bestPay) { S.bestPay = pay; rec.push('best paying'); }
  wlSave();
  toast('+$' + pay + (scrT > 0.2 ? ' · scraped ' + scrT.toFixed(1) + ' s' : '') + (rec.length ? ' · ' + rec[0] + ' yet' : ''), 'good');
}

/* ---------- the gauge: an arc from flat to the fender, the zones in colour, a needle for the bike ---------- */
function wlHudInit() {
  var h = document.createElement('div'); h.id = 'wlHud'; h.className = 'hud'; h.hidden = true;
  h.innerHTML = '<canvas id="wlCv" width="440" height="250"></canvas><div id="wlZone">&nbsp;</div><div id="wlPend">$0</div><div id="wlStat"></div>';
  var hud = $('hud'); (hud || document.body).appendChild(h);
  var st = document.createElement('style');
  st.textContent = '#wlHud{position:absolute;right:16px;top:120px;width:220px;text-align:center;pointer-events:none;padding:10px 10px 8px;background:rgba(9,12,18,0.62);border:1px solid var(--line);border-radius:8px}'
    + '#wlCv{width:200px;height:114px;display:block;margin:0 auto}'
    + '#wlZone{font:600 18px/1.1 var(--display);letter-spacing:.12em;text-transform:uppercase;color:var(--amber);min-height:20px;margin-top:2px}'
    + '#wlPend{font:600 34px/1 var(--display);font-variant-numeric:tabular-nums;color:var(--ink);margin-top:2px}'
    + '#wlPend.live{color:var(--good)}#wlStat{font:500 10px/1.5 var(--mono);color:var(--dim);letter-spacing:.06em;margin-top:4px}'
    + '#wlHud.scr{border-color:#ff8a2b;box-shadow:0 0 22px rgba(255,120,30,0.45)}#wlHud.bad{border-color:var(--signal)}'
    + '@media (max-width:560px){#wlHud{top:auto;bottom:150px;right:8px;width:170px}#wlCv{width:150px;height:86px}#wlPend{font-size:26px}}';
  document.head.appendChild(st);
  WL.hud = h; WL.cv = $('wlCv'); WL.ctx = WL.cv.getContext('2d');
}
function wlHudFrame(dt) {
  if (!WL.hud) return;
  var show = WLY.ok && typeof TI_IN11 !== 'undefined' && HERO.ti === TI_IN11;
  if (WL.hud.hidden === show) WL.hud.hidden = !show;
  if (!show) return;
  var x = WL.ctx, w = WL.cv.width, h = WL.cv.height, cx = w / 2, cy = h - 26, R = 176, SC = wlySC(), BP = wlyBP();
  var stp = typeof STP !== 'undefined' && (STP.p > 0.01 || STP.run), P = stp ? STP.p : WLY.p, TOP = stp ? STP_OVER : SC;   // a stoppie shows on the same gauge, scaled to "over the bars"
  var ang = function (p) { return Math.PI + (p / TOP) * Math.PI; };                // flat on the left, the fender (or the bars) on the right
  x.clearRect(0, 0, w, h); x.lineCap = 'butt';
  var zones = stp ? [[0, 0.14, '#3a4150'], [0.14, 0.35, '#8c97a9'], [0.35, 0.59, '#ffd27a'], [0.59, STP_BP, '#58e0a0'], [STP_BP, TOP - 0.06, '#ff7a3d'], [TOP - 0.06, TOP, '#ff3b2b']]
    : [[0, 0.21, '#3a4150'], [0.21, 0.524, '#8c97a9'], [0.524, 0.785, '#ffd27a'], [0.785, BP - 0.07, '#ffae2b'], [BP - 0.07, BP + 0.07, '#58e0a0'], [BP + 0.07, SC - 0.035, '#ff7a3d'], [SC - 0.035, SC, '#ff3b2b']];
  zones.forEach(function (z) { x.beginPath(); x.strokeStyle = z[2]; x.lineWidth = 22; x.arc(cx, cy, R, ang(z[0]), ang(z[1])); x.stroke(); });
  // ticks every 15 degrees
  x.strokeStyle = 'rgba(233,237,243,0.5)'; x.lineWidth = 2;
  for (var d = 0; d <= 75; d += 15) { var a = ang(d * Math.PI / 180); x.beginPath(); x.moveTo(cx + Math.cos(a) * (R - 18), cy + Math.sin(a) * (R - 18)); x.lineTo(cx + Math.cos(a) * (R - 30), cy + Math.sin(a) * (R - 30)); x.stroke(); }
  // the best angle so far
  if (!stp && WL.sv.bestAng > 0.05) { var ab = ang(Math.min(WL.sv.bestAng, SC)); x.strokeStyle = '#e9edf3'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx + Math.cos(ab) * (R + 13), cy + Math.sin(ab) * (R + 13)); x.lineTo(cx + Math.cos(ab) * (R + 3), cy + Math.sin(ab) * (R + 3)); x.stroke(); }
  // the needle
  var an = ang(P); x.strokeStyle = stp ? '#7fd8ff' : WLY.scrape ? '#ffb35a' : '#ffffff'; x.lineWidth = 6; x.lineCap = 'round';
  x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(an) * (R - 4), cy + Math.sin(an) * (R - 4)); x.stroke();
  x.fillStyle = '#e9edf3'; x.beginPath(); x.arc(cx, cy, 10, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#e9edf3'; x.font = '600 40px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center';
  x.fillText(Math.round(P * 180 / Math.PI) + '°', cx, cy - 40);
  x.font = '500 17px "JetBrains Mono", Menlo, monospace'; x.fillStyle = '#8c97a9'; x.textAlign = 'left'; x.fillText('0°', 6, h - 4); x.textAlign = 'right'; x.fillText(stp ? 'BARS' : 'FENDER', w - 4, h - 4);
  // the words under it
  var L = typeof ctlLabel === 'function' ? ctlLabel : function (a) { return { throttle: 'W', wheelie: 'Space' }[a] || a; }, mt = function (m) { return Math.round(m * 10) / 10; };
  var tk = typeof TRX !== 'undefined' && TRX.tag ? ' + ' + TRX.tag : '';
  var z = stp ? (STP.zone ? STP.zone + ' ×' + STP.mult : 'Stoppie') : WLY.zone ? WLY.zone + tk + ' ×' + mt(WLY.mult) : WLY.mode ? 'Feather ' + L('throttle') + ' to lift' : (typeof ctlDev === 'function' && ctlDev() === 'touch' ? 'Tap ' + L('wheelie') : 'Wheelie mode: ' + L('wheelie'));
  setText('wlZone', z);
  var run = stp ? STP.run : WLY.run, pe = $('wlPend'); pe.textContent = run ? '+$' + Math.floor(stp ? STP.pend : WLY.pend) : (WL.last ? 'Last +$' + WL.last : '+$0');
  pe.classList.toggle('live', !!run);
  setText('wlStat', stp ? (STP.run ? STP.t.toFixed(1) + ' s · stoppie' : 'stoppie') : WLY.run ? WLY.t.toFixed(1) + ' s · ' + Math.round(WLY.dist) + ' m' + (WLY.over > 0.15 ? ' · LET GO!' : '') : 'best ' + WL.sv.best.toFixed(1) + ' s · ' + Math.round(WL.sv.bestAng * 180 / Math.PI) + '° · $' + Math.round(WL.sv.bestPay));
  WL.flash *= Math.exp(-3 * dt);
  WL.hud.classList.toggle('scr', WLY.scrape || WL.flash > 0.2);
  WL.hud.classList.toggle('bad', WL.flash < -0.2 || WLY.over > 0.1);
}

/* ---------- where you start: a straight street in the middle of Midtown, on the bike ---------- */
function wlCitySpot() {
  if (!START.spots) { try { START.spots = startBuild(); } catch (e) { START.spots = []; } }
  var L = START.spots.filter(function (c) { if (!c.city) return false; var r = ROADS[c.rid]; return r && (r.dk | 0) === 0; });
  if (!L.length) L = START.spots.filter(function (c) { return c.city; });
  if (!L.length) return null;
  var wide = L.filter(function (c) { return /Blvd|Ave/.test(c.area); }); if (wide.length > 8) L = wide;
  return L[Math.floor(Math.random() * L.length)];
}
function wlOwn() {
  if (!G.own.in11) { G.own.in11 = { color: 0x17191c, stolen: false, mods: {}, skin: skinDef(), unl: {}, spent: 0 }; }
  G.sel = 'in11'; try { garageSave(); } catch (e) {}
}
function wlRide(spot) {                                                   // put the player on their bike, in the lane
  if (typeof TI_IN11 === 'undefined' || TI_IN11 < 0) return;
  wlOwn();
  if (spot) { var r = ROADS[spot.rid]; placeCar(spot.s, r && r.kind === 'street' ? -1.9 : -(LANE0 + LANE_W * 0.5), 0); }
  else if (PLY.actor) { var p = PLY.actor.tum.position, o = {}; locate(p.x, p.z, rd.hint, o); placeCar(o.s, o.d, 0); }
  cheatCar(TI_IN11, G.own.in11.color);
  HERO.mine = true; garageActivate(TI_IN11);
}
function wlInit() {
  for (var i = 0; i < VT.length; i++) if (VT[i].id === 'in11') TI_IN11 = i;
  wlLoad(); if (WL.sv.paint > 0 && !(WL.sv.pnt & 15)) WL.sv.pnt |= (WL.sv.paint + 1) & 15; if (typeof modsLoad === 'function') modsLoad(); wlbSelect(WL.sv.bike | 0); wlOwn(); wlHudInit(); wlCoreOnly(); wlUiInit();
  // O on foot: your bike rolls up beside you
}
function wlSummon() {                                                     // O on foot (read from the game's own key state)
  var o = !!keys.KeyO;
  if (o && !WL.oPrev && started && !inMenu && !paused && PLY.mode === 'foot' && !(typeof CUT !== 'undefined' && CUT.on)) { try { wlRide(null); toast('Your ' + WLB.S.name, 'good'); } catch (e) {} }
  WL.oPrev = o;
}
/* a parked bike (and the garage preview) shows the detailed bike too, not the kit body */
var _skinCarBuildWL = skinCarBuild;
skinCarBuild = function (ti) {
  var R = _skinCarBuildWL(ti);
  if (R && R.g && ti === TI_IN11) {
    R.g.children.forEach(function (c) { c.visible = false; });
    if (R.glow) R.glow.material.visible = false;
    var b = EMOTO.build(T, WLB.id, typeof modsOpts === 'function' ? modsOpts(WLB.id) : {}); wlPaintApply(b); R.g.add(b.group); R.in11 = b;
    b.group.rotation.z = -0.13; b.group.position.y = 0.01;                  // leaning over on the kickstand
  }
  return R;
};
/* the rider stays nearly upright while the bike comes up under him: the back bends forward, the head keeps looking ahead */
var _hpBikeWL = HPOSE.bike;
HPOSE.bike = function (dv) {
  var p = _hpBikeWL(dv);
  if (dv === DRV.in11 && WLY.p > 0.01) { var k = WLY.p; p.spine[0] += 0.4 * k; p.chest[0] += 0.32 * k; p.neck[0] -= 0.2 * k; p.head[0] -= 0.42 * k; p.hips[0] += 0.12 * k; }
  if (dv === DRV.in11 && typeof STP !== 'undefined' && STP.p > 0.01) { var q = STP.p; p.spine[0] -= 0.3 * q; p.chest[0] -= 0.2 * q; p.neck[0] += 0.2 * q; p.head[0] += 0.45 * q; p.hips[0] -= 0.1 * q; }
  return p;
};
ENGINE.boot('init', 'Gameplay/wheelie life', 9000, wlInit);
ENGINE.system('pose', 'Gameplay/wheelie life', 105, wlPose);
ENGINE.system('pose', 'Gameplay/wheelie life hud', 900, function (F) { wlHudFrame(F.dt); wlSummon(); wlUiFrame(F.dt); });
