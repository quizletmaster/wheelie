/* @module gameplay/controls.js | Gameplay | controllers: keyboard layouts and rebinding, gamepads, touch, tilt; tricks; camera options */
/* =====================================================================
   v89 WHEELIE LIFE CONTROLS.
   CTL is the one place driving input comes from. It runs right after the game's own input step and writes input.steer /
   throttle / brake from whichever controller you use:
     keyboard   WASD or the arrow keys, or your own bindings (Settings > Controls: click an action, press a key)
     gamepad    any standard-mapping pad. Three layouts (triggers, buttons, two sticks), Xbox or PlayStation button names, rumble
     touch      on-screen buttons, a thumb stick, or tilt steering on a phone or tablet
   Every key is recorded before the input gate (early.js), so rebinding can use keys the game itself ignores.
   TRX: tricks while the front wheel is up (one hander, leg out, stand up, no hander). Each adds to the pay multiplier and to the wobble.
   CAMO: camera options (field of view, distance, angle, re-centring, shake).
   ===================================================================== */
var CTL_ACT = [['throttle', 'Throttle'], ['brake', 'Brake'], ['left', 'Steer left'], ['right', 'Steer right'], ['wheelie', 'Wheelie Mode'], ['stoppie', 'Stoppie (hold)'],
  ['t1', 'Trick: one hander'], ['t2', 'Trick: leg out'], ['t3', 'Trick: stand up'], ['t4', 'Trick: no hander']];
var CTL_BTN = ['wheelie', 'stoppie', 't1', 't2', 't3', 't4'];
var CTL_KB = {
  wasd: { throttle: ['KeyW'], brake: ['KeyS'], left: ['KeyA'], right: ['KeyD'], wheelie: ['Space', 'KeyO'], stoppie: ['KeyX'], t1: ['KeyQ'], t2: ['KeyE'], t3: ['KeyF'], t4: ['KeyG'] },
  arrows: { throttle: ['ArrowUp'], brake: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], wheelie: ['Space'], stoppie: ['ShiftRight'], t1: ['KeyZ'], t2: ['KeyX'], t3: ['KeyV'], t4: ['KeyB'] }
};
var CTL_RESERVED = { KeyC: 'Camera', KeyR: 'Reset', KeyP: 'Pause', KeyN: 'Settings', Escape: 'Menu', KeyL: 'Lights', Digit1: 'Camera 1', Digit2: 'Camera 2', Digit3: 'Camera 3', KeyM: 'Mute' };
// standard gamepad mapping: 0 A/cross 1 B/circle 2 X/square 3 Y/triangle 4 LB/L1 5 RB/R1 6 LT/L2 7 RT/R2 12-15 d-pad up/down/left/right (Y is the camera, View/Share resets)
var CTL_PAD = {
  triggers: { name: 'Triggers', thr: ['b', 7], brk: ['b', 6], steer: ['a', 0], wheelie: 0, stoppie: 1, t1: 4, t2: 5, t3: 2, t4: 13 },
  buttons: { name: 'Buttons', thr: ['b', 0], brk: ['b', 2], steer: ['a', 0], wheelie: 5, stoppie: 4, t1: 14, t2: 15, t3: 12, t4: 13 },
  sticks: { name: 'Two sticks', thr: ['a', 3, -1], brk: ['a', 3, 1], steer: ['a', 0], wheelie: 0, stoppie: 1, t1: 4, t2: 5, t3: 2, t4: 13 }
};
var CTL_FACE = {
  xbox: { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 12: 'D-pad up', 13: 'D-pad down', 14: 'D-pad left', 15: 'D-pad right' },
  ps: { 0: '✕', 1: '○', 2: '□', 3: '△', 4: 'L1', 5: 'R1', 6: 'L2', 7: 'R2', 12: 'D-pad up', 13: 'D-pad down', 14: 'D-pad left', 15: 'D-pad right' }
};
var CTL = { o: { scheme: 'auto', kb: 'wasd', bind: null, pad: 'triggers', face: 'auto', touch: 'buttons', hold: false, vib: true },
  now: {}, prev: {}, t: {}, stick: 0, tilt: { on: false, g: 0, zero: 0 }, dev: 'kb', pad: null, face: 'xbox', cap: null, ui: null };
var CAMO = { fov: 0, dist: 1, ang: 0, recenter: true, shake: true, base: null };
function ctlLoad() {
  try { var d = JSON.parse(localStorage.getItem('wheelielife.ctl.v1') || 'null'); if (d) { for (var k in d.o || {}) CTL.o[k] = d.o[k]; for (k in d.c || {}) CAMO[k] = d.c[k]; } } catch (e) {}
  CAMO.base = null;
}
function ctlSave() { try { localStorage.setItem('wheelielife.ctl.v1', JSON.stringify({ o: CTL.o, c: { fov: CAMO.fov, dist: CAMO.dist, ang: CAMO.ang, recenter: CAMO.recenter, shake: CAMO.shake } })); } catch (e) {} }
function ctlBinds() { return CTL.o.kb === 'custom' && CTL.o.bind ? CTL.o.bind : CTL_KB[CTL.o.kb] || CTL_KB.wasd; }
function ctlKeyName(c) {
  if (!c) return '—';
  var m = { Space: 'Space', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Slash: '/', Period: '.', Comma: ',', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Backslash: '\\' };
  return m[c] || c.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ');
}
function ctlDev() { var s = CTL.o.scheme; return s === 'touch' ? 'touch' : s === 'gamepad' ? 'pad' : s === 'keyboard' ? 'kb' : CTL.dev; }
function ctlLabel(a) {                                       // what to press for an action, in the words of the controller you are using
  var dev = ctlDev();
  if (dev === 'pad') {
    var L = CTL_PAD[CTL.o.pad] || CTL_PAD.triggers, F = CTL_FACE[CTL.face] || CTL_FACE.xbox, v = L[a === 'throttle' ? 'thr' : a === 'brake' ? 'brk' : a];
    if (a === 'left' || a === 'right') return 'Left stick';
    if (v && v.length) return v[0] === 'b' ? F[v[1]] : 'Right stick ' + (v[2] < 0 ? 'up' : 'down');
    return F[v] || '?';
  }
  if (dev === 'touch') return { throttle: 'GAS', brake: 'BRAKE', left: '◀', right: '▶', wheelie: 'WHEELIE', stoppie: 'STOPPIE', t1: '1H', t2: 'LEG', t3: 'STAND', t4: 'NO HANDS' }[a];
  var b = ctlBinds()[a]; return b && b.length ? ctlKeyName(b[0]) : '—';
}
function ctlPadGet() { try { var ps = navigator.getGamepads ? navigator.getGamepads() : []; for (var i = 0; i < ps.length; i++) if (ps[i] && ps[i].connected) return ps[i]; } catch (e) {} return null; }
function ctlBv(p, i) { var b = p.buttons[i]; return !b ? 0 : typeof b === 'object' ? (b.value || (b.pressed ? 1 : 0)) : b; }
function ctlAxis(p, s) { if (s[0] === 'b') return ctlBv(p, s[1]); var v = p.axes[s[1]] || 0; return s[2] ? Math.max(0, v * s[2] - 0.12) / 0.88 : v; }
function ctlTouchOn() {
  if (CTL.o.scheme === 'touch') return true;
  if (CTL.o.scheme !== 'auto') return false;
  return CTL.dev === 'touch' || (CTL.dev !== 'pad' && (navigator.maxTouchPoints || 0) > 0 && !!(window.matchMedia && matchMedia('(pointer: coarse)').matches));
}
function ctlRumble(s, ms) {
  if (!CTL.o.vib) return;
  try { var p = CTL.dev === 'pad' ? CTL.pad : null; if (p && p.vibrationActuator && p.vibrationActuator.playEffect) p.vibrationActuator.playEffect('dual-rumble', { duration: ms || 120, strongMagnitude: clamp(s, 0, 1), weakMagnitude: clamp(s * 0.7, 0, 1) }); } catch (e) {}
  try { if (CTL.dev === 'touch' && navigator.vibrate) navigator.vibrate(Math.min(200, ms || 60)); } catch (e) {}
}
function ctlHeld(a) { return !!CTL.now[a]; }
function ctlStep(F) {
  CTL.prev = CTL.now; var A = {}; CTL.now = A;
  var ok = F.active && PLY.mode === 'car', B = ctlBinds();
  function kb(a) { var c = B[a] || []; for (var i = 0; i < c.length; i++) if (CTLK[c[i]]) return 1; return 0; }
  var st = 0, th = 0, br = 0, an = false;
  if (CTL.o.scheme !== 'gamepad' && CTL.o.scheme !== 'touch') {
    st = kb('left') - kb('right'); th = kb('throttle'); br = kb('brake');
    CTL_BTN.forEach(function (a) { if (kb(a)) A[a] = 1; });
    if (st || th || br || A.wheelie) CTL.dev = 'kb';
  }
  var p = ctlPadGet(); CTL.pad = p;
  if (p && CTL.o.scheme !== 'keyboard' && CTL.o.scheme !== 'touch') {
    var L = CTL_PAD[CTL.o.pad] || CTL_PAD.triggers, ps = ctlAxis(p, L.steer), pt = ctlAxis(p, L.thr), pb = ctlAxis(p, L.brk), any = false;
    if (Math.abs(ps) > 0.12) { st = -Math.sign(ps) * (Math.abs(ps) - 0.12) / 0.88; an = true; }
    th = Math.max(th, pt); br = Math.max(br, pb);
    CTL_BTN.forEach(function (a) { if (ctlBv(p, L[a]) > 0.5) { A[a] = 1; any = true; } });
    if (Math.abs(ps) > 0.3 || pt > 0.15 || pb > 0.15 || any) CTL.dev = 'pad';
    CTL.face = CTL.o.face !== 'auto' ? CTL.o.face : /054c|dualsense|dualshock|playstation|wireless controller/i.test(p.id || '') ? 'ps' : 'xbox';
  }
  if (ctlTouchOn()) {
    var t = CTL.t;
    if (CTL.o.touch === 'tilt' && CTL.tilt.on) { var g = CTL.tilt.g - CTL.tilt.zero; if (Math.abs(g) > 2) { st += clamp(-(g - Math.sign(g) * 2) / 20, -1, 1); an = true; } }
    else if (CTL.o.touch === 'stick') { if (Math.abs(CTL.stick) > 0.06) { st += -CTL.stick; an = true; } }
    else st += (t.left ? 1 : 0) - (t.right ? 1 : 0);
    if (t.throttle) th = 1; if (t.brake) br = 1;
    CTL_BTN.forEach(function (a) { if (t[a]) A[a] = 1; });
  }
  ctlTouchShow();
  if (ok) { input.steer = clamp(st, -1, 1); input.throttle = clamp(th, 0, 1); input.brake = clamp(br, 0, 1); input.handbrake = 0; input.analog = an; }
}

/* ---------- on-screen controls: buttons, a thumb stick, or tilt ---------- */
function ctlTouchBuild() {
  if (CTL.ui) return;
  var d = document.createElement('div'); d.id = 'wlTouch'; d.className = 'hud'; d.hidden = true;
  d.innerHTML = '<div class="tl"><button type="button" data-a="left">◀</button><button type="button" data-a="right">▶</button><div class="stk"><i></i></div><div class="tlt"><button type="button" class="sm" id="wlTiltGo">Turn on tilt</button><button type="button" class="sm" id="wlTiltZero">Level</button></div></div>' +
    '<div class="tr"><div class="trk"><button type="button" data-a="t1">1H</button><button type="button" data-a="t2">LEG</button><button type="button" data-a="t3">STAND</button><button type="button" data-a="t4">NO HANDS</button></div>' +
    '<div class="row1"><button type="button" data-a="wheelie" class="wh">WHEELIE</button><button type="button" data-a="stoppie" class="sp">STOPPIE</button></div>' +
    '<div class="row2"><button type="button" data-a="brake" class="br">BRAKE</button><button type="button" data-a="throttle" class="gas">GAS</button></div></div>';
  document.body.appendChild(d); CTL.ui = d;
  var st = document.createElement('style');
  st.textContent = [
    '#wlTouch{position:fixed;left:0;right:0;bottom:0;height:0;z-index:30;pointer-events:none}#wlTouch[hidden]{display:none}',
    '#wlTouch button{pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;border:2px solid rgba(255,255,255,.28);background:rgba(10,14,20,.5);color:#e9edf3;font:700 14px/1 var(--display);letter-spacing:.06em;border-radius:16px;cursor:pointer}',
    '#wlTouch button.on{background:rgba(255,174,43,.6);border-color:#ffae2b;color:#1a1204}',
    '#wlTouch .tl{position:fixed;left:max(16px,env(safe-area-inset-left));bottom:max(18px,env(safe-area-inset-bottom));display:flex;gap:12px;align-items:flex-end}',
    '#wlTouch .tl>button{width:86px;height:86px;font-size:30px;border-radius:50%}',
    '#wlTouch .stk{display:none;pointer-events:auto;touch-action:none;width:190px;height:86px;border-radius:43px;border:2px solid rgba(255,255,255,.28);background:rgba(10,14,20,.45);position:relative}',
    '#wlTouch .stk i{position:absolute;left:50%;top:50%;width:66px;height:66px;margin:-33px;border-radius:50%;background:rgba(233,237,243,.85);box-shadow:0 2px 10px rgba(0,0,0,.5)}',
    '#wlTouch .tlt{display:none;flex-direction:column;gap:8px}#wlTouch .sm{padding:12px 16px;font-size:12px}#wlTouch.tilting #wlTiltGo{display:none}',
    '#wlTouch.m-stick .tl>button,#wlTouch.m-tilt .tl>button{display:none}#wlTouch.m-stick .stk{display:block}#wlTouch.m-tilt .tlt{display:flex}',
    '#wlTouch .tr{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:flex-end;gap:10px}',
    '#wlTouch .row1,#wlTouch .row2,#wlTouch .trk{display:flex;gap:10px;align-items:flex-end}',
    '#wlTouch .gas{width:112px;height:112px;border-radius:50%;background:rgba(47,191,113,.38);font-size:18px}#wlTouch .br{width:86px;height:86px;border-radius:50%;background:rgba(255,90,74,.32)}',
    '#wlTouch .wh,#wlTouch .sp{height:54px;padding:0 16px}#wlTouch .wh{border-color:rgba(255,174,43,.7)}',
    '#wlTouch .trk{display:none}#wlTouch.up .trk{display:flex}#wlTouch .trk button{height:46px;padding:0 12px;font-size:12px;border-color:rgba(127,216,255,.6)}',
    'body.wlTouchOn #wlHints,body.wlTouchOn #wheelieBtn{display:none!important}body.wlTouchOn #wlHud{top:8px!important;bottom:auto!important;right:8px!important;width:170px}',
    // on a phone or tablet: the tricks sit above the steering, the menu folds into one button, the tutorial goes up top
    '#wlTouch .trk{position:fixed;left:max(16px,env(safe-area-inset-left));bottom:calc(max(18px,env(safe-area-inset-bottom)) + 100px);flex-wrap:wrap;max-width:46vw}',
    '#wlSide .mnu{display:none}body.wlTouchOn #wlSide .mnu{display:flex;width:46px;justify-content:center}body.wlTouchOn #wlSide button[data-p]{display:none}body.wlTouchOn #wlSide.open button[data-p]{display:flex}',
    'body.wlTouchOn #wlTut{top:8px!important;bottom:auto!important;left:50%!important;transform:translateX(-50%)!important;width:min(420px,calc(100vw - 360px))!important;padding:8px 12px 10px}',
    '@media (max-width:600px){body.wlTouchOn #wlTut{top:176px!important;width:calc(100vw - 32px)!important}}',
    '@media (max-height:500px){body.wlTouchOn #wlHud{width:150px;padding:6px}body.wlTouchOn #wlCv{width:128px;height:72px}body.wlTouchOn #wlPend{font-size:22px}body.wlTouchOn #wlZone{font-size:13px}body.wlTouchOn #wlTut .th{font-size:12px}}',
    '@media (max-height:480px){#wlTouch .tl>button,#wlTouch .br{width:70px;height:70px}#wlTouch .gas{width:90px;height:90px}#wlTouch .wh,#wlTouch .sp{height:44px}}',
    // the settings pages
    '#wlPanel .stabs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px}#wlPanel .stabs button{padding:9px 4px;background:#0b0e14;border:1px solid var(--line);border-radius:8px;color:#aab4c3;font:600 13px/1 var(--display);letter-spacing:.06em;text-transform:uppercase;cursor:pointer}',
    '#wlPanel .stabs button.cur{border-color:#ffae2b;color:#ffae2b}',
    '#wlPanel .wseg{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 6px}#wlPanel .wseg button{flex:1 1 auto;padding:9px 10px;background:#0b0e14;border:1px solid var(--line);border-radius:8px;color:#e9edf3;font:600 12px/1 system-ui,sans-serif;cursor:pointer}',
    '#wlPanel .wseg button:hover{border-color:#ffae2b}#wlPanel .wseg button.cur{border-color:#58e0a0;background:rgba(88,224,160,.1)}',
    '#wlPanel .binds{display:grid;gap:5px}#wlPanel .binds button{display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:#0b0e14;border:1px solid var(--line);border-radius:8px;color:#e9edf3;font:500 13px/1 system-ui,sans-serif;cursor:pointer}',
    '#wlPanel .binds button:hover{border-color:#ffae2b}#wlPanel .padmap{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;margin:6px 0 8px;font:500 12px/1.3 system-ui,sans-serif;color:#aab4c3}#wlPanel .padmap div{display:flex;justify-content:space-between;align-items:center}',
    '#wlPanel .sl{display:grid;grid-template-columns:110px 1fr 54px;align-items:center;gap:8px;margin:6px 0;font:500 13px/1 system-ui,sans-serif}#wlPanel .sl input{accent-color:#ffae2b}#wlPanel .sl b{font:600 12px/1 var(--mono);color:#ffd27a;text-align:right}'
  ].join('\n');
  document.head.appendChild(st);
  Array.prototype.forEach.call(d.querySelectorAll('button[data-a]'), function (b) {
    var a = b.getAttribute('data-a'), ids = {};
    function on(e) { e.preventDefault(); ids[e.pointerId] = 1; CTL.t[a] = 1; CTL.dev = 'touch'; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (er) {} }
    function off(e) { delete ids[e.pointerId]; if (!Object.keys(ids).length) { CTL.t[a] = 0; b.classList.remove('on'); } }
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  var sk = d.querySelector('.stk'), kn = sk.querySelector('i'), sid = null, sx = 0;
  sk.addEventListener('pointerdown', function (e) { e.preventDefault(); sid = e.pointerId; var r = sk.getBoundingClientRect(); sx = r.left + r.width / 2; CTL.dev = 'touch'; try { sk.setPointerCapture(sid); } catch (er) {} mv(e); });
  function mv(e) { if (e.pointerId !== sid) return; CTL.stick = clamp((e.clientX - sx) / 46, -1, 1); kn.style.transform = 'translateX(' + Math.round(CTL.stick * 40) + 'px)'; }
  function up(e) { if (e.pointerId !== sid) return; sid = null; CTL.stick = 0; kn.style.transform = ''; }
  sk.addEventListener('pointermove', mv); sk.addEventListener('pointerup', up); sk.addEventListener('pointercancel', up);
  $('wlTiltGo').addEventListener('click', function () { ctlTiltOn(); this.blur(); });
  $('wlTiltZero').addEventListener('click', function () { CTL.tilt.zero = CTL.tilt.g; toast('Tilt levelled', ''); this.blur(); });
  window.addEventListener('deviceorientation', function (e) {
    if (!CTL.tilt.on) return;
    var ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    CTL.tilt.g = (ang === 90 ? e.beta : ang === -90 || ang === 270 ? -e.beta : e.gamma) || 0;
  });
}
function ctlTiltOn() {
  function go() { CTL.tilt.on = true; CTL.tilt.zero = 0; toast('Tilt steering on: tilt to steer', 'good'); }
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function')
      DeviceOrientationEvent.requestPermission().then(function (r) { if (r === 'granted') go(); else toast('Tilt needs motion access', 'bad'); }).catch(function () { toast('Tilt needs motion access', 'bad'); });
    else if (typeof DeviceOrientationEvent !== 'undefined') go(); else toast('This device has no tilt sensor', 'bad');
  } catch (e) { toast('This device has no tilt sensor', 'bad'); }
}
function ctlTouchShow() {
  if (!CTL.ui) return;
  var on = ctlTouchOn() && started && !inMenu && PLY.mode === 'car' && !(typeof WLU !== 'undefined' && WLU.panel) && !(typeof MSHOP !== 'undefined' && MSHOP.open);
  if (CTL.ui.hidden === on) { CTL.ui.hidden = !on; document.body.classList.toggle('wlTouchOn', on); }
  if (!on) return;
  var m = CTL.o.touch, c = 'm-' + m + (WLY.run && WLY.p > 0.3 ? ' up' : '') + (CTL.tilt.on ? ' tilting' : '');
  if (CTL.ui._c !== c) { CTL.ui._c = c; CTL.ui.className = 'hud ' + c; }
}

/* ---------- rebinding: the next key pressed is the new binding (early.js hands it over before anything else sees it) ---------- */
function ctlCapture(act, done) {
  CTL.cap = act;
  window.__ctlCap = function (code) {
    window.__ctlCap = null; CTL.cap = null;
    if (code === 'Escape') { done && done(); return; }
    if (CTL_RESERVED[code]) { toast(ctlKeyName(code) + ' is used for ' + CTL_RESERVED[code], 'bad'); done && done(); return; }
    var b = JSON.parse(JSON.stringify(ctlBinds()));
    Object.keys(b).forEach(function (k) { b[k] = (b[k] || []).filter(function (c) { return c !== code; }); });     // a key does one thing
    b[act] = [code]; CTL.o.bind = b; CTL.o.kb = 'custom'; ctlSave(); done && done();
  };
}

/* ---------- tricks while the front wheel is up ---------- */
var TRX_DEF = { t1: ['One hander', 0.5, '1H'], t2: ['Leg out', 0.5, 'LEG'], t3: ['Stand up', 1.0, 'STAND'], t4: ['No hander', 1.5, 'NO HANDS'] };
var TRX = { k: { t1: 0, t2: 0, t3: 0, t4: 0 }, on: {}, bonus: 0, n: 0, tag: '', best: 0 };
function trickStep(dt) {
  var W = WLY, can = W.ok && W.run && W.p > 0.3 && !W.loop && !W.scrape, tags = [];
  TRX.bonus = 0; TRX.n = 0;
  ['t1', 't2', 't3', 't4'].forEach(function (id) {
    var on = can && ctlHeld(id), k = TRX.k[id];
    TRX.k[id] = on ? Math.min(1, k + dt / 0.18) : Math.max(0, k - dt / 0.15);
    if (on) {
      TRX.bonus += TRX_DEF[id][1]; TRX.n++; tags.push(TRX_DEF[id][2]);
      if (!TRX.on[id]) { TRX.on[id] = 1; feed(TRX_DEF[id][0], '+' + TRX_DEF[id][1] + '×', 'good'); ctlRumble(0.25, 70); }
    } else TRX.on[id] = 0;
  });
  TRX.tag = tags.join(' + ');
}
var _tkA = null, _tkB = null, _tkC = null, _tkD = null, _tkS = null;
function trickPose() {                                                           // runs after the seated pose and the feet on the pegs
  var a = PLY.actor, R = WL.bike, K_ = TRX.k;
  if (!WL.on || !R || !a || !HERO.seated || a.tum.parent !== bodyG || PLY.mode !== 'car' || !a.tum.visible) return;
  if (!(K_.t1 || K_.t2 || K_.t3 || K_.t4)) return;
  if (!_tkA) { _tkA = new T.Vector3(); _tkB = new T.Vector3(); _tkC = new T.Vector3(); _tkD = new T.Vector3(); _tkS = new T.Vector3(); }
  var S = R.spec, C = R.chassis, h = a.h, b = h.bones, pg = S.peg, Bb = R.bar || S.bar, gx = Bb.h - 0.06;
  C.updateMatrixWorld(true);
  var fw = _tkC.set(0, 0, 1).transformDirection(C.matrixWorld); fw.y = 0; if (fw.lengthSq() < 1e-6) fw.set(0, 0, 1); fw.normalize();   // the way the bike is going, level
  var sd = _tkD.set(1, 0, 0).transformDirection(C.matrixWorld); sd.y = 0; if (sd.lengthSq() < 1e-6) sd.set(1, 0, 0); sd.normalize();   // the bike's left, level
  if (K_.t3) {                                                                   // stand up: the hips rise straight up (not along the tilted bike) and over the pegs
    var hp = h.boneWorld('hips', _tkA); hp.y += 0.22 * K_.t3; hp.addScaledVector(fw, 0.08 * K_.t3);
    b.hips.parent.worldToLocal(hp); b.hips.position.copy(hp); b.spine.rotation.x += 0.15 * K_.t3;
  }
  h.root.updateMatrixWorld(true);
  [['L', 1], ['R', -1]].forEach(function (q) {                                   // feet: on the pegs, and the left one out to the side for "leg out"
    var out = q[0] === 'L' ? K_.t2 : 0; if (!(K_.t3 || out)) return;
    C.localToWorld(_tkA.set(q[1] * (pg[0] - 0.015), pg[1] + 0.078, pg[2] - 0.03));
    _tkA.addScaledVector(sd, q[1] * 0.36 * out).addScaledVector(fw, 0.3 * out); _tkA.y += 0.05 * out;
    C.localToWorld(_tkB.set(q[1] * (pg[0] + 0.14), pg[1] + 0.5, pg[2] + 0.6)); _tkB.addScaledVector(sd, q[1] * 0.4 * out);
    h.ikLeg(q[0], _tkA, _tkB, 1);
  });
  [['L', 1], ['R', -1]].forEach(function (q) {                                   // hands: on the grips, or off and out to the side for one hander and no hander
    var off = q[0] === 'L' ? Math.max(K_.t1, K_.t4) : K_.t4; if (!(K_.t3 || off)) return;
    C.localToWorld(_tkA.set(q[1] * gx, Bb.y, Bb.z));
    var sh = h.boneWorld('sh' + q[0], _tkS);
    _tkB.copy(sh).addScaledVector(sd, q[1] * 0.44).addScaledVector(fw, 0.1); _tkB.y += 0.16;
    _tkA.lerp(_tkB, off);
    _tkB.copy(sh).addScaledVector(sd, q[1] * 0.3).addScaledVector(fw, -0.25); _tkB.y -= 0.3 * (1 - off) - 0.05 * off;
    h.ikArm(q[0], _tkA, _tkB, 1);
  });
}

/* ---------- camera options (applied after the chase camera and the look-around) ---------- */
function camOptFrame() {
  if (!started || inMenu || PLY.mode !== 'car') { CAMO.base = null; return; }
  if (Math.abs(CAMO.fov) > 0.01) { CAMO.base = camera.fov; camera.fov = clamp(camera.fov + CAMO.fov, 35, 110); camera.updateProjectionMatrix(); } else CAMO.base = null;
}
function camOptRestore() { if (CAMO.base !== null) { camera.fov = CAMO.base; CAMO.base = null; } }   // before the chase camera runs, so its smoothing never sees the offset

/* ---------- the Controls and Camera pages in Settings ---------- */
function ctlSeg(name, opts, cur) {                                              // a row of choice buttons
  return '<div class="wseg" data-seg="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '" class="' + (o[0] === cur ? 'cur' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>';
}
function ctlSegWire(el, fn) { Array.prototype.forEach.call(el.querySelectorAll('.wseg button'), function (b) { b.addEventListener('click', function () { fn(b.parentNode.getAttribute('data-seg'), b.getAttribute('data-v')); b.blur(); }); }); }
function ctlRenderSettings(el) {
  var o = CTL.o, p = CTL.pad, L = CTL_PAD[o.pad] || CTL_PAD.triggers, F = CTL_FACE[o.face !== 'auto' ? o.face : CTL.face] || CTL_FACE.xbox, B = ctlBinds();
  var h = '<h4>Controller</h4>' + ctlSeg('scheme', [['auto', 'Auto'], ['keyboard', 'Keyboard'], ['gamepad', 'Gamepad'], ['touch', 'Touch']], o.scheme) +
    '<p class="tg">' + (p ? 'Gamepad found: ' + String(p.id).replace(/\(.*?\)/g, '').slice(0, 40) : 'No gamepad found. Plug one in or turn it on and press a button.') + '</p>' +
    '<h4>Wheelie button</h4>' + ctlSeg('hold', [['0', 'Press to toggle'], ['1', 'Hold to wheelie']], o.hold ? '1' : '0') +
    '<h4>Keyboard</h4>' + ctlSeg('kb', [['wasd', 'WASD'], ['arrows', 'Arrow keys'], ['custom', 'My keys']], o.kb) +
    '<div class="binds">' + CTL_ACT.map(function (q) { return '<button type="button" data-b="' + q[0] + '"><span>' + q[1] + '</span><kbd>' + (CTL.cap === q[0] ? 'press a key…' : (B[q[0]] || []).map(ctlKeyName).join(' / ') || '—') + '</kbd></button>'; }).join('') + '</div>' +
    '<p class="tg">Click an action, then press its new key. Esc cancels. C, R, P, N, L and 1–3 stay as camera, reset, pause, settings, lights and views.</p>' +
    '<h4>Gamepad layout</h4>' + ctlSeg('pad', [['triggers', 'Triggers'], ['buttons', 'Buttons'], ['sticks', 'Two sticks']], o.pad) + ctlSeg('face', [['auto', 'Auto'], ['xbox', 'Xbox names'], ['ps', 'PlayStation names']], o.face) +
    '<div class="padmap">' + [['Throttle', L.thr], ['Brake', L.brk], ['Steer', 'ls'], ['Wheelie Mode', L.wheelie], ['Stoppie', L.stoppie], ['One hander', L.t1], ['Leg out', L.t2], ['Stand up', L.t3], ['No hander', L.t4], ['Camera', 3], ['Reset', 'view']].map(function (r) {
      var v = r[1], t = v === 'ls' ? 'Left stick' : v === 'view' ? (F === CTL_FACE.ps ? 'Share' : 'View') : v && v.length ? (v[0] === 'b' ? F[v[1]] : 'Right stick ' + (v[2] < 0 ? 'up' : 'down')) : F[v];
      return '<div><span>' + r[0] + '</span><kbd>' + t + '</kbd></div>'; }).join('') + '</div>' +
    ctlSeg('vib', [['1', 'Rumble on'], ['0', 'Rumble off']], o.vib ? '1' : '0') +
    '<h4>Touch</h4>' + ctlSeg('touch', [['buttons', 'Buttons'], ['stick', 'Thumb stick'], ['tilt', 'Tilt to steer']], o.touch) +
    '<p class="tg">Touch controls show on phones and tablets (or pick Touch above). Tilt steering asks for motion access the first time.</p>';
  el.innerHTML = h;
  ctlSegWire(el, function (k, v) {
    if (k === 'hold' || k === 'vib') o[k] = v === '1'; else o[k] = v;
    if (k === 'kb' && v === 'custom' && !o.bind) o.bind = JSON.parse(JSON.stringify(CTL_KB.wasd));
    if (k === 'scheme') CTL.dev = v === 'gamepad' ? 'pad' : v === 'touch' ? 'touch' : v === 'keyboard' ? 'kb' : CTL.dev;
    if (k === 'touch' && v === 'tilt' && !CTL.tilt.on) ctlTiltOn();
    ctlSave(); ctlRenderSettings(el); wlHintsRefresh();
  });
  Array.prototype.forEach.call(el.querySelectorAll('.binds button'), function (b) {
    b.addEventListener('click', function () { var a = b.getAttribute('data-b'); ctlCapture(a, function () { ctlRenderSettings(el); wlHintsRefresh(); }); ctlRenderSettings(el); });
  });
}
function camRenderSettings(el) {
  var rows = [['fov', 'Field of view', -15, 25, 1, function (v) { return (v > 0 ? '+' : '') + Math.round(v) + '°'; }], ['dist', 'Distance', 0.6, 1.8, 0.05, function (v) { return Math.round(v * 100) + '%'; }], ['ang', 'Height', -0.15, 0.45, 0.01, function (v) { return (v > 0 ? '+' : '') + Math.round(v * 57.3) + '°'; }]];
  el.innerHTML = '<h4>Camera</h4>' + rows.map(function (r) { return '<label class="sl"><span>' + r[1] + '</span><input type="range" data-k="' + r[0] + '" min="' + r[2] + '" max="' + r[3] + '" step="' + r[4] + '" value="' + CAMO[r[0]] + '"><b>' + r[5](CAMO[r[0]]) + '</b></label>'; }).join('') +
    ctlSeg('recenter', [['1', 'Swing back behind me'], ['0', 'Stay where I leave it']], CAMO.recenter ? '1' : '0') + ctlSeg('shake', [['1', 'Camera shake on'], ['0', 'Camera shake off']], CAMO.shake ? '1' : '0') +
    '<p class="tg">Drag to look around, scroll to zoom, double-click to reset. <kbd>C</kbd> changes the camera view.</p><button type="button" class="pri" id="wlCamReset">Reset camera</button>';
  Array.prototype.forEach.call(el.querySelectorAll('input[type=range]'), function (inp) {
    var r = rows.filter(function (q) { return q[0] === inp.getAttribute('data-k'); })[0];
    inp.addEventListener('input', function () { CAMO[r[0]] = +inp.value; inp.nextSibling.textContent = r[5](CAMO[r[0]]); ctlSave(); });
    inp.addEventListener('keydown', function (e) { e.stopPropagation(); });
  });
  ctlSegWire(el, function (k, v) { CAMO[k] = v === '1'; ctlSave(); camRenderSettings(el); });
  $('wlCamReset').addEventListener('click', function () { CAMO.fov = 0; CAMO.dist = 1; CAMO.ang = 0; CAMO.recenter = true; CAMO.shake = true; ctlSave(); camRenderSettings(el); });
}
function wlHintsRefresh() {                                                      // the little controls list on screen follows the controller and bindings
  var h = $('wlHints'); if (!h) return;
  var k = function (a) { return '<kbd>' + ctlLabel(a) + '</kbd>'; };
  var dv = ctlDev(), ste = dv === 'pad' ? '<kbd>Left stick</kbd>' : k('left') + k('right');
  var html = '<div>' + k('throttle') + ' ride &nbsp;' + k('brake') + ' brake</div><div>' + ste + ' steer</div><div>' + k('wheelie') + ' wheelie mode, ' + k('throttle') + ' feathers it</div>' +
    '<div>' + k('stoppie') + ' stoppie (hold, while braking)</div><div>' + k('t1') + k('t2') + k('t3') + k('t4') + ' tricks in a wheelie or in the air</div><div><b>Drag</b> look around, <b>scroll</b> zoom</div>';
  if (h._h !== html) { h._h = html; h.innerHTML = html; }
  var wb = $('wheelieBtn'), kb = wb && wb.querySelector('kbd'), wl = ctlLabel('wheelie'); if (kb && kb.textContent !== wl) kb.textContent = wl;
}

ENGINE.system('camera', 'Gameplay/camera options reset', 290, camOptRestore);
ENGINE.system('input', 'Gameplay/controls', 150, ctlStep);
ENGINE.system('input', 'Gameplay/tricks', 190, function (F) { trickStep(F.dt); });
ENGINE.system('pose', 'Gameplay/camera shake', 50, function () { if (!CAMO.shake && typeof shakeAmt !== 'undefined') shakeAmt = 0; });
ENGINE.system('actors', 'Gameplay/trick poses', 2350, trickPose);
ENGINE.system('camera', 'Gameplay/camera options', 695, camOptFrame);
ENGINE.boot('init', 'Gameplay/controls', 8990, function () {
  ctlLoad(); ctlTouchBuild();
  try { if ((navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches) CTL.dev = 'touch'; } catch (e) {}
  window.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') CTL.dev = 'touch'; }, true);
});
var _ctlHintT = 0;
ENGINE.system('pose', 'Gameplay/controls hints', 905, function (F) { _ctlHintT -= F.rawDt || F.dt; if (_ctlHintT <= 0) { _ctlHintT = 0.5; wlHintsRefresh(); } });
