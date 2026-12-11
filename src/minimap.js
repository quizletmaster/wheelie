/* @module interface/minimap.js | Interface | the minimap and the challenges */
/* =====================================================================
   v90 MINIMAP AND CHALLENGES.
   Minimap: bottom left (top left on a phone), turns with you, shows the city's streets, the skate park and an arrow toward it
   when it is off the map. The streets are drawn once into a picture; each frame only rotates and crops it.
   Challenges: ten goals with cash rewards (Settings-style panel from the 🏆 button). Progress is saved in this browser.
   ===================================================================== */
var MMAP = { cv: null, g: null, off: null, U0: 0, V0: 0, k: 0.5, z: 0.75, t: 0, ok: false };
function mmapBuild() {
  if (MMAP.ok || typeof CITY === 'undefined' || !CITY.ready) return;
  MMAP.ok = true;
  var U0 = CITY.uLo - 160, U1 = CITY.uHi + 160, V0 = CITY.vlo - 160, V1 = CITY.vhi + 160, k = MMAP.k;
  MMAP.U0 = U0; MMAP.V0 = V0;
  var off = document.createElement('canvas'); off.width = Math.ceil((U1 - U0) * k); off.height = Math.ceil((V1 - V0) * k);
  var g = off.getContext('2d'); g.fillStyle = '#1b2029'; g.fillRect(0, 0, off.width, off.height);
  function uv(x, z) { var dx = x - CITY.ox, dz = z - CITY.oz; return [((dx * CITY.ux + dz * CITY.uz) - U0) * k, ((dx * CITY.vx + dz * CITY.vz) - V0) * k]; }
  try { (CTX.parks || []).forEach(function (p) { g.fillStyle = '#244a2c'; g.beginPath(); g.arc((p.u - U0) * k, (p.v - V0) * k, p.r * k, 0, Math.PI * 2); g.fill(); }); } catch (e) {}
  if (typeof SKP !== 'undefined' && SKP.ok) { g.fillStyle = '#ff8a2a'; g.fillRect((SKP.u0 - U0) * k, (SKP.v0 - V0) * k, SKP.W * k, SKP.D * k); }
  g.lineCap = 'round'; g.lineJoin = 'round';
  [[2 * CP.pw * k + 2, '#0e1116'], [2 * CP.pw * k, '#56606f']].forEach(function (pass) {
    g.strokeStyle = pass[1]; g.lineWidth = pass[0];
    CITY.roads.forEach(function (R) {
      if (!R || !R.PX) return; g.beginPath();
      for (var i = 0; i < R.nUsed; i += 2) { var p = uv(R.PX[i], R.PZ[i]); if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }
      var q = uv(R.PX[R.nUsed - 1], R.PZ[R.nUsed - 1]); g.lineTo(q[0], q[1]); g.stroke();
    });
  });
  MMAP.off = off;
}
function mmapEl() {
  if (MMAP.cv) return;
  var c = document.createElement('canvas'); c.id = 'wlMap'; c.className = 'hud'; c.width = 360; c.height = 360;
  ($('hud') || document.body).appendChild(c); MMAP.cv = c; MMAP.g = c.getContext('2d');
  var st = document.createElement('style');
  st.textContent = '#wlMap{position:absolute;right:16px;bottom:16px;width:180px;height:180px;border-radius:50%;border:2px solid rgba(255,255,255,.22);box-shadow:0 4px 18px rgba(0,0,0,.45);pointer-events:none}' +
    'body.wlTouchOn #wlMap{bottom:auto;right:auto;left:16px;top:110px;width:120px;height:120px}body.wlS #wlMap{display:none!important}' +
    '@media (max-height:520px){#wlMap{width:130px;height:130px}}';
  document.head.appendChild(st);
}
function mmapFrame(F) {
  if (!started || inMenu) return;
  mmapEl(); if (!MMAP.ok) mmapBuild();
  MMAP.t -= F.rawDt || F.dt || 0.016; if (MMAP.t > 0) return; MMAP.t = 1 / 20;    // 20 times a second is plenty
  var g = MMAP.g, W = 360, cx = W / 2, cy = W / 2, R = W / 2 - 4, k = MMAP.k, z = MMAP.z * 2;
  g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip(); g.fillStyle = '#1b2029'; g.fillRect(0, 0, W, W);
  var x = PLY.mode === 'car' ? car.x : (PLY.actor ? PLY.actor.tum.position.x : car.x), zz = PLY.mode === 'car' ? car.z : (PLY.actor ? PLY.actor.tum.position.z : car.z);
  var dx = x - CITY.ox, dz = zz - CITY.oz, pu = dx * CITY.ux + dz * CITY.uz, pv = dx * CITY.vx + dz * CITY.vz;
  var th = PLY.mode === 'car' ? car.th : camera.rotation.y, fu = Math.sin(th) * CITY.ux + Math.cos(th) * CITY.uz, fv = Math.sin(th) * CITY.vx + Math.cos(th) * CITY.vz;
  var rho = -Math.PI / 2 - Math.atan2(fv, fu);
  g.translate(cx, cy); g.rotate(rho); g.scale(z, z);
  if (MMAP.off) g.drawImage(MMAP.off, -(pu - MMAP.U0) * k, -(pv - MMAP.V0) * k);
  g.restore();
  if (typeof SKP !== 'undefined' && SKP.ok) {                      // the skate park: on the map, or an arrow at the edge pointing to it
    var su = SKP.u0 + SKP.W / 2 - pu, sv = SKP.v0 + SKP.D / 2 - pv, c = Math.cos(rho), s = Math.sin(rho), mx = (su * c - sv * s) * k * z, my = (su * s + sv * c) * k * z, d = Math.hypot(mx, my);
    var e = d > R - 22 ? (R - 22) / d : 1;
    g.save(); g.translate(cx + mx * e, cy + my * e);
    g.fillStyle = '#ff8a2a'; g.strokeStyle = '#1b1208'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#1b1208'; g.font = '900 17px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SP', 0, 1);
    g.restore();
  }
  g.save(); g.translate(cx, cy); g.fillStyle = '#ffffff'; g.strokeStyle = '#0b0e14'; g.lineWidth = 4;     // you
  g.beginPath(); g.moveTo(0, -16); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.stroke(); g.fill(); g.restore();
}

/* ---------- challenges ---------- */
var CHL_DEF = [['w100', 'Wheelie 100 m in one go', 'wheelie', 100, 300, 'max', 'm'], ['w500', 'Wheelie 500 m in one go', 'wheelie', 500, 1500, 'max', 'm'],
  ['scr3', 'Scrape the fender 3 times', 'scrape', 3, 500, 'sum', ''], ['st2', 'Hold a stoppie for 2 seconds', 'stoppie', 2, 600, 'max', 's'],
  ['air2', 'Get 2 seconds of air', 'air', 2, 400, 'max', 's'], ['mega', 'Clear the mega ramp gap', 'mega', 1, 1500, 'sum', ''],
  ['vert', 'Go 2 m above the half pipe', 'vert', 2, 800, 'max', 'm'], ['flip', 'Land a flip', 'flip', 1, 1000, 'sum', ''],
  ['trick', 'Land an air trick', 'airtrick', 1, 500, 'sum', ''], ['combo5', 'Build a 5-move combo', 'combo', 5, 1200, 'max', '']];
var WCHL = { p: {}, done: {} };
function chlLoad() { try { var d = JSON.parse(localStorage.getItem('wheelielife.chal.v1') || 'null'); if (d) { WCHL.p = d.p || {}; WCHL.done = d.done || {}; } } catch (e) {} }
function chlSave() { try { localStorage.setItem('wheelielife.chal.v1', JSON.stringify({ p: WCHL.p, done: WCHL.done })); } catch (e) {} }
function chlEvent(type, v) {
  var ch = false;
  CHL_DEF.forEach(function (c) {
    if (c[2] !== type || WCHL.done[c[0]]) return;
    var cur = WCHL.p[c[0]] || 0, nv = c[5] === 'sum' ? cur + (+v || 0) : Math.max(cur, +v || 0);
    if (nv === cur) return; WCHL.p[c[0]] = nv; ch = true;
    if (nv >= c[3]) {
      WCHL.done[c[0]] = 1; cashAdd(c[4]); if (typeof cashRefresh === 'function') cashRefresh();
      toast('Challenge complete: ' + c[1] + ' +$' + c[4], 'good'); feed('Challenge: ' + c[1], '+$' + c[4], 'good');
      if (typeof ctlRumble === 'function') ctlRumble(0.6, 200);
    }
  });
  if (ch) chlSave();
}
function chlRender(b) {
  var n = 0;
  b.innerHTML = '<p>Finish these for cash. Your progress is saved.</p><div class="chl">' + CHL_DEF.map(function (c) {
    var p = Math.min(c[3], WCHL.p[c[0]] || 0), dn = !!WCHL.done[c[0]]; if (dn) n++;
    var pr = c[6] ? (Math.round(p * 10) / 10) + ' / ' + c[3] + ' ' + c[6] : Math.floor(p) + ' / ' + c[3];
    return '<div class="' + (dn ? 'dn' : '') + '"><b>' + (dn ? '✓ ' : '') + c[1] + '</b><span>' + (dn ? 'Done' : pr) + '</span><em>+$' + c[4].toLocaleString() + '</em><i><u style="width:' + Math.round(100 * p / c[3]) + '%"></u></i></div>';
  }).join('') + '</div><p class="tg">' + n + ' of ' + CHL_DEF.length + ' done. The skate park is the orange square on your map.</p>';
  if (!document.getElementById('wlChlCss')) {
    var st = document.createElement('style'); st.id = 'wlChlCss';
    st.textContent = '#wlPanel .chl{display:grid;gap:6px}#wlPanel .chl>div{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:8px 10px;background:#0b0e14;border:1px solid var(--line);border-radius:8px}' +
      '#wlPanel .chl b{font:600 13px/1.25 system-ui,sans-serif}#wlPanel .chl span{grid-column:1;font:500 11px/1 var(--mono);color:#8c97a9}#wlPanel .chl em{grid-row:1/3;grid-column:2;align-self:center;font:700 13px/1 var(--mono);color:#58e0a0;font-style:normal}' +
      '#wlPanel .chl i{grid-column:1/3;height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:4px}#wlPanel .chl u{display:block;height:100%;background:#ffae2b}' +
      '#wlPanel .chl .dn{border-color:#2fbf71}#wlPanel .chl .dn u{background:#2fbf71}';
    document.head.appendChild(st);
  }
}
ENGINE.system('pose', 'Interface/minimap', 907, mmapFrame);
ENGINE.boot('init', 'Interface/minimap', 9016, function () { chlLoad(); if (window.__hw) Object.assign(window.__hw, { MMAP: MMAP, WCHL: WCHL, chlEvent: chlEvent }); });
