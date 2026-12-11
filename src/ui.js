/* ---------- v87 WHEELIE LIFE UI: no start menu. You load straight onto the bike. Cash on the top left, a column of
   buttons down the left (Garage, Codes, Settings, Help), and a tutorial that checks what you actually do. ---------- */
var WL_PAINT = [['Stealth Black', 0x17191c, 0], ['Arctic White', 0xe9ecef, 300], ['Race Red', 0xc41e24, 500], ['Electric Blue', 0x1c5fd6, 500], ['Sunset Orange', 0xf26a1b, 750], ['Lime Zest', 0x8fd21e, 750]];
var WL_CODES = { NEWTRAIN: 500, BEACHHIGHWAY: 500, PALMBEACH: 500, RAVIRAVI: 1000000 };
var WLU = { panel: '', auto: false, t: 0, tut: { on: false, i: 0, flash: 0, acc: 0, bank0: 0, reward: false, end: 0 }, cashShown: -1, splashT: -1 };

function wlPaintIdx(i) { return (WL.sv.pnt >> (4 * i)) & 15; }                 // per bike: 0 = factory colours, n = WL_PAINT[n - 1]
function wlPaintApply(b) {
  if (typeof modsApply === 'function') return modsApply(b);                     // v89: the Mod Shop owns every colour now
  if (!b || !b.mats || !b.mats.plastic || !b.spec) return;
  var i = WL_BIKES.indexOf(b.spec.id), v = wlPaintIdx(i < 0 ? 0 : i); b.mats.plastic.color.setHex(v && WL_PAINT[v - 1] ? WL_PAINT[v - 1][1] : b.spec.col.plastic);
}

/* ---------- the tutorial: each step waits for the thing it asks for ---------- */
var WL_TUT = [
  { t: 'Ride', h: 'Hold {throttle} to ride. Get up to speed.', ok: function () { return car.vx > 8; } },
  { t: 'Steer', h: 'Steer with {left} and {right}. Weave a little.', ok: function (T, dt) { if (Math.abs(input.steer) > 0.25 && car.vx > 3) T.acc += dt; return T.acc > 1.4; }, bar: function (T) { return T.acc / 1.4; } },
  { t: 'Wheelie Mode', h: 'Press {wheelie} to turn <b>Wheelie Mode</b> on, then give it a burst of {throttle}. The front wheel comes up. Watch the gauge on the right.', ok: function () { return WLY.p > 0.5; } },
  { t: 'Find the balance point', h: 'Feather {throttle} with short taps to hold the needle in the <b style="color:#58e0a0">green</b> zone. Tap {brake} to push the nose down. Hold the throttle too long and you loop out.',
    ok: function (T, dt) { var bp = wlyBP(); if (WLY.run && Math.abs(WLY.p - bp) < 0.16) T.acc += dt; else T.acc = Math.max(0, T.acc - dt * 0.3); return T.acc > 2; },
    bar: function (T) { return T.acc / 2; },
    sub: function () { var bp = wlyBP(); return !WLY.mode ? 'Press {wheelie} for Wheelie Mode.' : !WLY.run ? 'Give it a burst of {throttle}.' : WLY.p < bp - 0.16 ? 'Higher: a little more {throttle}.' : WLY.p > bp + 0.16 ? 'Too far back! Let go of {throttle} or tap {brake}.' : 'Right there. Hold it…'; } },
  { t: 'Land it', h: 'Press {wheelie} again to turn Wheelie Mode off (or ease off {throttle} and tap {brake}) and bring the front wheel down gently. Cash is banked when it touches the road. Loop out and you lose it.', ok: function (T) { return WL.bankN > T.bank0; } },
  { t: 'Scrape the fender', h: 'Bonus: with Wheelie Mode on, ease the bike back with {throttle} until the rear fender just kisses the road. Sparks, and the best pay in the game. Come in slow and let go right away. Come in fast, or hold on, and you loop out.', ok: function () { return WLY.scrape; }, opt: true }
];
function wlKeys(t) { return String(t).replace(/\{(\w+)\}/g, function (m, a) { return '<kbd>' + (typeof ctlLabel === 'function' ? ctlLabel(a) : a) + '</kbd>'; }); }
function wlTutStart(reward) {
  var T = WLU.tut; T.on = true; T.i = 0; T.flash = 0; T.acc = 0; T.bank0 = WL.bankN | 0; T.reward = !!reward; T.end = 0;
  $('wlTut').hidden = false; wlTutRender(); var h = $('wlHints'); if (h) h.style.display = 'none';
}
function wlTutStop(skipped) {
  var T = WLU.tut; T.on = false; $('wlTut').hidden = true; var h = $('wlHints'); if (h) h.style.display = '';
  if (skipped !== false) { WL.sv.tut = 1; wlSave(); }
}
function wlTutRender() {
  var T = WLU.tut, el = $('wlTut'), st = WL_TUT[T.i], dots = '';
  if (T.end) { el.innerHTML = '<div class="tt">You’re ready</div><div class="th">' + (T.reward ? 'Tutorial reward: <b>+$250</b>. ' : '') + 'The city is yours. Longer and further back pays more. Open <b>Help</b> any time to replay this.</div>'; return; }
  for (var i = 0; i < WL_TUT.length; i++) dots += '<i class="' + (i < T.i ? 'd' : i === T.i ? 'n' : '') + '"></i>';
  el.innerHTML = '<div class="td">' + dots + '</div><div class="tt">' + (T.i + 1) + '/' + WL_TUT.length + ' · ' + st.t + (st.opt ? ' <em>bonus</em>' : '') + '</div><div class="th">' + wlKeys(st.h) + '</div><div class="ts" id="wlTutSub"></div><div class="tb"><b id="wlTutBar"></b></div><button type="button" id="wlTutSkip">' + (st.opt ? 'Finish' : 'Skip tutorial') + '</button>';
  $('wlTutSkip').addEventListener('click', function () { if (st.opt) wlTutDone(); else wlTutStop(true); this.blur(); });
}
function wlTutDone() {
  var T = WLU.tut; T.end = 1; T.flash = 4.5;
  if (T.reward && !WL.sv.tut) { cashAdd(250); try { cashRefresh(); } catch (e) {} }
  WL.sv.tut = 1; wlSave(); wlTutRender(); toast('Tutorial complete', 'good');
}
function wlTutFrame(dt) {
  var T = WLU.tut; if (!T.on) return;
  if (T.end) { T.flash -= dt; if (T.flash <= 0) wlTutStop(false); return; }
  var st = WL_TUT[T.i], el = $('wlTut');
  if (T.flash > 0) { T.flash -= dt; if (T.flash <= 0) { T.i++; T.acc = 0; T.bank0 = WL.bankN | 0; if (T.i >= WL_TUT.length) wlTutDone(); else { el.classList.remove('ok'); wlTutRender(); } } return; }
  var done = st.ok(T, dt);
  var bar = $('wlTutBar'); if (bar) bar.style.width = (st.bar ? Math.max(0, Math.min(1, st.bar(T))) * 100 : 0) + '%';
  var sub = $('wlTutSub'); if (sub) { var sv = st.sub ? wlKeys(st.sub()) : ''; if (sub._v !== sv) { sub._v = sv; sub.innerHTML = sv; } }
  if (done) { T.flash = 1.0; el.classList.add('ok'); el.querySelector('.tt').textContent = '✓ ' + st.t; if (sub) sub.textContent = ''; }
}

/* ---------- panels ---------- */
function wlPanelClose() {
  if (!WLU.panel) return;
  WLU.panel = ''; $('wlPanel').hidden = true; document.body.classList.remove('wlP'); setPaused(false);
}
function wlPanelOpen(name) {
  if (!started) return;
  if (WLU.panel === name) { wlPanelClose(); return; }
  var P = $('wlPanel'), b = $('wlPB'), ttl = { garage: 'Garage', codes: 'Codes', set: 'Settings', help: 'Help', chal: 'Challenges' }[name];
  if (typeof CTL !== 'undefined' && CTL.cap) { window.__ctlCap = null; CTL.cap = null; }
  for (var k in keys) keys[k] = false;
  WLU.panel = name; P.hidden = false; document.body.classList.add('wlP'); setPaused(true);
  $('wlPT').textContent = ttl; b.innerHTML = '';
  if (name === 'garage') wlGarageRender(b);
  else if (name === 'codes') {
    b.innerHTML = '<p>Enter a code for free cash.</p><div class="row"><input id="wlCodeIn" type="text" maxlength="24" placeholder="Enter code here" autocomplete="off" spellcheck="false"><button type="button" id="wlCodeGo" class="pri">Redeem</button></div><div id="wlCodeMsg"></div>';
    var go = function () { wlRedeem($('wlCodeIn').value); };
    $('wlCodeGo').addEventListener('click', go);
    $('wlCodeIn').addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') go(); });
    setTimeout(function () { var i = $('wlCodeIn'); if (i) i.focus(); }, 30);
  } else if (name === 'set') {
    b.innerHTML = '<div class="stabs"><button type="button" data-t="game">Game</button><button type="button" data-t="ctl">Controls</button><button type="button" data-t="cam">Camera</button></div><div id="wlSetB"></div>';
    var show = function (t) {
      WLU.setTab = t; Array.prototype.forEach.call(b.querySelectorAll('.stabs button'), function (x) { x.classList.toggle('cur', x.getAttribute('data-t') === t); });
      var sb = $('wlSetB'); sb.innerHTML = '';
      if (t === 'ctl' && typeof ctlRenderSettings === 'function') ctlRenderSettings(sb);
      else if (t === 'cam' && typeof camRenderSettings === 'function') camRenderSettings(sb);
      else {
        var o = WLU.opts; if (o) { sb.appendChild(o); try { syncOpts(); } catch (e) {} }
        if (typeof copsRenderSettings === 'function') copsRenderSettings(sb);
        var r = document.createElement('button'); r.type = 'button'; r.textContent = 'Replay tutorial'; r.className = 'pri';
        r.addEventListener('click', function () { wlPanelClose(); wlTutStart(false); }); sb.appendChild(r);
      }
    };
    Array.prototype.forEach.call(b.querySelectorAll('.stabs button'), function (x) { x.addEventListener('click', function () { if (typeof CTL !== 'undefined' && CTL.cap) { window.__ctlCap = null; CTL.cap = null; } show(x.getAttribute('data-t')); x.blur(); }); });
    show(WLU.setTab || 'game');
  } else if (name === 'chal') {
    if (typeof chlRender === 'function') chlRender(b);
  } else if (name === 'help') {
    b.innerHTML = wlKeys('<div class="keys"><div>{throttle} ride &nbsp;{brake} brake &nbsp;{left}{right} steer</div><div>{wheelie} Wheelie Mode on / off. Feather {throttle} to hold the balance point, tap {brake} to push the nose down</div>' +
      '<div>{stoppie} hold for a stoppie (at speed). Pulse it: hold it too long and you go over the bars</div><div>In a wheelie, hold {t1} one hander, {t2} leg out, {t3} stand up, {t4} no hander. Each adds to the multiplier and makes it wobblier</div>' +
      '<div>In the air, hold {t1} superman, {t2} can-can, {t3} no-footer, {t4} no-hander (let go before you land). Press {brake} for a backflip, {throttle} for a front flip</div>' +
      '<div>Chain wheelies, stoppies and jumps within 3 seconds for a combo, up to x5. A crash loses it</div>' +
      '<div><kbd>R</kbd> reset the bike &nbsp;<kbd>C</kbd> change camera &nbsp;<kbd>L</kbd> lights &nbsp;<kbd>P</kbd> pause &nbsp;<kbd>N</kbd> settings</div><div><b>Drag</b> to look around, <b>scroll</b> to zoom, <b>double-click</b> to reset the view</div></div>') +
      '<p>Keyboard, gamepad (Xbox or PlayStation) and touch all work: pick the layout, rebind keys and choose tilt steering in <b>Settings &gt; Controls</b>. Paint and build your bike, and dress your rider, in the <b>Mod Shop</b>: you buy each part, colour or tuning kit once per bike, and switching back to something you own is free.</p>' +
      '<p><b>Cops</b>: a cop who sees a wheelie or a stoppie, or who catches you speeding, comes after you. Stay out of sight until the Evade bar fills to get away and earn a payout; get boxed in and you pay a fine. Pick Off, Easy, Normal or Hard in <b>Settings &gt; Game</b>. The skate park is safe.</p>' +
      '<p>The <b>skate park</b> is the orange square on the minimap: a mega ramp (ride onto the green pad to go up), a half pipe, dirt jumps, a funbox and kickers. <b>Challenges</b> (🏆) pay cash.</p>' +
      '<p>The further back, the more it pays. A fender scrape pays the most, but it is only a touch: arrive slowly, let go at once. Holding the throttle too long loops you out and you lose the cash. Cash is banked when the wheel comes down.</p>';
    var t = document.createElement('button'); t.type = 'button'; t.className = 'pri'; t.textContent = 'Replay tutorial';
    t.addEventListener('click', function () { wlPanelClose(); wlTutStart(false); }); b.appendChild(t);
  }
}
function wlGarageRender(b) {
  b = b || $('wlPB'); var hex = function (c) { return ('000000' + c.toString(16)).slice(-6); };
  var h = '<p>Wheelie cash buys bikes and paint. Each bike rides, wheelies and scrapes differently.</p><div class="bk">';
  WL_BIKES.forEach(function (id, i) {
    var S = EMOTO.SPECS[id], own = wlbOwned(i), cur = WLB.i === i;
    h += '<button type="button" data-b="' + i + '" class="' + (cur ? 'cur' : '') + '"><b>' + S.name + '</b><span>' + S.cls + '</span><small>' + S.car.kmh + ' km/h &middot; ' + S.car.kw + ' kW &middot; ' + S.car.kg + ' kg<br>' + Math.round(S.travF * 1000) + ' / ' + Math.round(S.travR * 1000) + ' mm travel</small><em>' + (cur ? 'Riding' : own ? 'Ride it' : money(S.price)) + '</em></button>';
  });
  h += '</div><p class="tg">' + WLB.S.tag + '</p><h4>Paint, parts and tuning</h4><p>Everything for your ' + WLB.S.name + ' is in the Mod Shop. Each part is bought once for this bike.</p><button type="button" class="pri" id="wlToShop">🔧 Open the Mod Shop</button>';
  b.innerHTML = h;
  var ts = $('wlToShop'); if (ts) ts.addEventListener('click', function () { wlPanelClose(); if (typeof mshopOpen === 'function') mshopOpen(); });
  Array.prototype.forEach.call(b.querySelectorAll('.bk button'), function (el) {
    el.addEventListener('click', function () {
      var i = +el.getAttribute('data-b'), S = EMOTO.SPECS[WL_BIKES[i]];
      if (WLB.i === i) return;
      if (!wlbOwned(i)) { if (CASH.bal < S.price) { toast('Not enough cash', 'bad'); return; } cashAdd(-S.price); WL.sv.ownB |= 1 << i; toast('Bought the ' + S.name, 'good'); }
      wlbSwap(i); wlGarageRender(); wlCashShow(true);
    });
  });
  Array.prototype.forEach.call(b.querySelectorAll('.sw button'), function (el) {
    el.addEventListener('click', function () {
      var k = +el.getAttribute('data-i'), p = k ? WL_PAINT[k - 1] : null, own = k === 0 || ((WL.sv.own >> (k - 1)) & 1);
      if (!own) { if (CASH.bal < p[2]) { toast('Not enough cash', 'bad'); return; } cashAdd(-p[2]); WL.sv.own |= 1 << (k - 1); toast('Bought ' + p[0], 'good'); }
      WL.sv.pnt = (WL.sv.pnt & ~(15 << (4 * WLB.i))) | (k << (4 * WLB.i)); if (WLB.i === 0) WL.sv.paint = Math.max(0, k - 1);
      wlSave(); Object.keys(WLB.rigs).forEach(function (id) { wlPaintApply(WLB.rigs[id]); }); wlGarageRender(); wlCashShow(true);
    });
  });
}
function wlRedeem(v) {
  var c = String(v || '').trim().toUpperCase(), m = $('wlCodeMsg'), keys_ = Object.keys(WL_CODES), i = keys_.indexOf(c);
  if (!c) return;
  if (i < 0) { m.textContent = 'That code is not valid.'; m.className = 'bad'; return; }
  if ((WL.sv.codes >> i) & 1) { m.textContent = 'You already redeemed that code.'; m.className = 'bad'; return; }
  WL.sv.codes |= 1 << i; wlSave(); cashAdd(WL_CODES[c]); m.textContent = 'Code redeemed: +' + money(WL_CODES[c]); m.className = 'good'; $('wlCodeIn').value = ''; wlCashShow(true);
}
function wlCashShow(force) {
  var b = Math.round(CASH.bal); if (!force && b === WLU.cashShown) return; WLU.cashShown = b; var e = $('wlCashV'); if (e) e.textContent = money(b);
}

/* ---------- build the elements once ---------- */
function wlUiInit() {
  var hud = $('hud') || document.body;
  var cash = document.createElement('div'); cash.id = 'wlCash'; cash.className = 'hud'; cash.innerHTML = '<b>$</b><span id="wlCashV">$0</span>'; hud.appendChild(cash);
  var side = document.createElement('div'); side.id = 'wlSide'; side.className = 'hud';
  [['shop', '🔧', 'Mod Shop'], ['garage', '🏍️', 'Garage'], ['chal', '🏆', 'Challenges'], ['codes', '🎁', 'Codes'], ['set', '⚙️', 'Settings'], ['help', '❓', 'Help']].forEach(function (a) {
    var bt = document.createElement('button'); bt.type = 'button'; bt.setAttribute('data-p', a[0]); bt.innerHTML = '<i>' + a[1] + '</i><span>' + a[2] + '</span>';
    bt.addEventListener('click', function () { if (a[0] === 'shop') { if (typeof mshopOpen === 'function') mshopOpen(); } else wlPanelOpen(a[0]); this.blur(); }); side.appendChild(bt);
  });
  var mn = document.createElement('button'); mn.type = 'button'; mn.className = 'mnu'; mn.innerHTML = '<i>☰</i>'; mn.setAttribute('aria-label', 'Menu');
  mn.addEventListener('click', function () { side.classList.toggle('open'); this.blur(); }); side.insertBefore(mn, side.firstChild);
  side.addEventListener('click', function (e) { if (e.target.closest('button[data-p]')) side.classList.remove('open'); });
  hud.appendChild(side);
  var tut = document.createElement('div'); tut.id = 'wlTut'; tut.className = 'hud'; tut.hidden = true; hud.appendChild(tut);
  var P = document.createElement('div'); P.id = 'wlPanel'; P.hidden = true;
  P.innerHTML = '<div class="card"><div class="hd"><b id="wlPT"></b><button type="button" id="wlPX" aria-label="Close">✕</button></div><div id="wlPB"></div></div>'; document.body.appendChild(P);
  $('wlPX').addEventListener('click', function () { wlPanelClose(); this.blur(); });
  P.addEventListener('mousedown', function (ev) { if (ev.target === P) wlPanelClose(); });
  WLU.opts = document.querySelector('#drivePane .opts');
  var st = document.createElement('style');
  st.textContent = [
    '#wlCash{left:16px;top:16px;display:flex;align-items:center;gap:8px;padding:6px 16px 6px 8px;background:rgba(9,12,18,0.7);border:1px solid var(--line);border-radius:999px;font:600 26px/1 var(--display);color:#e9edf3;font-variant-numeric:tabular-nums}',
    '#wlCash b{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#2fbf71;color:#04210f;font:700 20px/1 var(--display)}',
    '#wlSide{left:16px;top:66px;display:flex;flex-direction:column;gap:8px;pointer-events:auto}',
    '#wlSide button{pointer-events:auto;display:flex;align-items:center;gap:10px;width:152px;white-space:nowrap;padding:7px 12px 7px 8px;background:rgba(9,12,18,0.7);border:1px solid var(--line);border-radius:10px;color:#e9edf3;cursor:pointer;font:600 15px/1 var(--display);letter-spacing:.06em;text-transform:uppercase;text-align:left}',
    '#wlSide button:hover{border-color:#ffae2b;background:rgba(30,24,10,0.8)}#wlSide button i{font-style:normal;font-size:20px;width:26px;text-align:center}',
    '#wlTut{left:50%;top:14px;transform:translateX(-50%);width:min(420px,calc(100vw - 32px));padding:12px 16px 14px;background:rgba(9,12,18,0.82);border:1px solid #ffae2b;border-radius:12px;text-align:left;pointer-events:auto;z-index:20}',
    '#wlTut.ok{border-color:#58e0a0;box-shadow:0 0 24px rgba(88,224,160,0.4)}',
    '#wlTut .td{display:flex;gap:5px;margin-bottom:8px}#wlTut .td i{flex:1;height:4px;border-radius:2px;background:#2a3140}#wlTut .td i.d{background:#58e0a0}#wlTut .td i.n{background:#ffae2b}',
    '#wlTut .tt{font:700 20px/1.1 var(--display);letter-spacing:.06em;text-transform:uppercase;color:#ffae2b}#wlTut.ok .tt{color:#58e0a0}#wlTut .tt em{font-style:normal;font-size:12px;color:#8c97a9;margin-left:6px}',
    '#wlTut .th{font:500 14px/1.45 var(--body,system-ui,sans-serif);color:#e9edf3;margin-top:6px}#wlTut .ts{font:600 13px/1.4 var(--mono);color:#ffd27a;min-height:18px;margin-top:6px}',
    '#wlTut .tb{height:6px;border-radius:3px;background:#2a3140;margin-top:8px;overflow:hidden}#wlTut .tb b{display:block;height:100%;width:0;background:#58e0a0;transition:width .12s}',
    '#wlTut button{margin-top:10px;background:none;border:1px solid var(--line);border-radius:6px;color:#8c97a9;font:600 12px/1 var(--mono);letter-spacing:.06em;padding:6px 10px;cursor:pointer}#wlTut button:hover{color:#e9edf3;border-color:#8c97a9}',
    '#wlTut kbd,#wlPanel kbd{display:inline-block;min-width:22px;padding:2px 6px;border:1px solid #556;border-bottom-width:2px;border-radius:5px;background:#1a202b;color:#e9edf3;font:600 12px/1.2 var(--mono);text-align:center}',
    '#wlPanel{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:rgba(5,8,12,0.55)}#wlPanel[hidden]{display:none}',
    '#wlPanel .card{width:min(460px,calc(100vw - 24px));max-height:calc(100vh - 40px);overflow:auto;background:#10151d;border:1px solid var(--line);border-radius:14px;padding:14px 18px 18px;color:#e9edf3}',
    '#wlPanel .hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}#wlPanel .hd b{font:700 26px/1 var(--display);letter-spacing:.08em;text-transform:uppercase}',
    '#wlPX{background:none;border:1px solid var(--line);border-radius:8px;color:#e9edf3;width:34px;height:34px;font-size:16px;cursor:pointer}#wlPX:hover{border-color:#ff5a4a;color:#ff5a4a}',
    '#wlPanel p{font:500 14px/1.5 var(--body,system-ui,sans-serif);color:#aab4c3;margin:6px 0 12px}',
    '#wlPanel .row{display:flex;gap:8px}#wlPanel input{flex:1;padding:10px 12px;background:#0b0e14;border:1px solid var(--line);border-radius:8px;color:#e9edf3;font:600 16px/1 var(--mono);text-transform:uppercase}',
    '#wlPanel button.pri{padding:10px 16px;background:#ffae2b;border:0;border-radius:8px;color:#1a1204;font:700 14px/1 var(--display);letter-spacing:.08em;text-transform:uppercase;cursor:pointer;margin-top:4px}',
    '#wlCodeMsg{margin-top:10px;font:600 13px/1.4 var(--mono);min-height:18px}#wlCodeMsg.good{color:#58e0a0}#wlCodeMsg.bad{color:#ff7a6a}',
    '#wlPanel .sw{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#wlPanel .sw button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 6px;background:#0b0e14;border:1px solid var(--line);border-radius:10px;color:#e9edf3;cursor:pointer;font:600 12px/1.2 var(--display);letter-spacing:.05em;text-transform:uppercase}',
    '#wlPanel .sw button:hover{border-color:#ffae2b}#wlPanel .sw button.cur{border-color:#58e0a0}#wlPanel .sw i{width:44px;height:44px;border-radius:50%;border:2px solid #556}#wlPanel .sw em{font-style:normal;font:600 12px/1 var(--mono);color:#ffd27a}#wlPanel .sw .cur em{color:#58e0a0}',
    '#wlPanel .keys{display:grid;gap:8px;font:500 14px/1.3 system-ui,sans-serif;color:#e9edf3}',
    '#wlPanel .bk{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:6px}#wlPanel .bk button{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:10px;background:#0b0e14;border:1px solid var(--line);border-radius:10px;color:#e9edf3;cursor:pointer;text-align:left}',
    '#wlPanel .bk button:hover{border-color:#ffae2b}#wlPanel .bk button.cur{border-color:#58e0a0}#wlPanel .bk b{font:700 17px/1 var(--display);letter-spacing:.05em;text-transform:uppercase}#wlPanel .bk span{font:600 11px/1.2 var(--mono);color:#8c97a9}#wlPanel .bk small{font:500 11px/1.35 var(--mono);color:#aab4c3}#wlPanel .bk em{font-style:normal;font:700 12px/1 var(--mono);color:#ffd27a;margin-top:2px}#wlPanel .bk .cur em{color:#58e0a0}',
    '#wlPanel h4{margin:12px 0 8px;font:700 14px/1 var(--display);letter-spacing:.08em;text-transform:uppercase;color:#aab4c3}#wlPanel p.tg{font-size:13px;margin:4px 0 0}',
    'body.wlP #paused{display:none!important}',
    '@media (max-width:760px){#wlTut{left:164px;transform:none;width:calc(100vw - 180px)}}@media (max-width:560px){#wlSide button{width:46px;padding:7px}#wlSide button span{display:none}#wlTut{left:16px;top:auto;bottom:96px;width:calc(100vw - 32px)}}'
  ].join('\n');
  document.head.appendChild(st);
  openMenu = function () { wlPanelOpen('set'); };                          // N and the old Menu button now open Settings
  window.addEventListener('keydown', function (e) {
    if (!WLU.panel) return;
    if (e.code === 'Escape' || (e.code === 'KeyN' && !(e.target && e.target.tagName === 'INPUT'))) { e.stopImmediatePropagation(); e.preventDefault(); wlPanelClose(); }
    else if (e.target && e.target.tagName !== 'INPUT') { e.stopImmediatePropagation(); e.preventDefault(); }   // the game hears nothing while a panel is open
  }, true);
}

/* ---------- every frame: start riding as soon as the city is up, the splash, the cash, the tutorial ---------- */
function wlUiFrame(dt) {
  WLU.t += dt;
  if (!started && window.__booted && !WLU.auto) { WLU.auto = true; try { startDriving(); } catch (e) { try { console.warn('wheelie life: start', e); } catch (e2) {} } WLU.splashT = 0; }
  if (WLU.splashT >= 0) {
    WLU.splashT += dt; var sp = $('wlSplash');
    if (sp) { if (WLU.splashT > 0.5 && sp.style.opacity !== '0') sp.style.opacity = '0'; if (WLU.splashT > 1.4) { sp.remove(); WLU.splashT = -1; if (!WL.sv.tut) setTimeout(function () { wlTutStart(true); }, 600); } }
  }
  if (started) wlCashShow(false);
  wlTutFrame(dt);
}
window.__wlu = { TUT: WL_TUT, skipTo: function (n) { var T = WLU.tut; T.i = n; T.acc = 0; T.flash = 0; T.bank0 = WL.bankN | 0; wlTutRender(); }, WLU: WLU, WL: WL, state: function () { return { started: started, inMenu: inMenu, paused: paused, bank: WL.bankN | 0, cash: CASH.bal, splash: !!document.getElementById('wlSplash'), tut: WLU.tut.on ? WLU.tut.i : -1 }; } };
