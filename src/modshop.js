/* @module gameplay/modshop.js | Gameplay | the Mod Shop */
/* =====================================================================
   v89 MOD SHOP. v91: everything has a price now. You buy a part, a finish, a light colour or a paint job once per bike and it is
   yours: switching back to something you own, or to stock, is free. Rider gear is bought once for every bike.
   Paint any part of the bike (13 parts, 18 colours or any colour you pick, five finishes), change the front fender,
   the bars, hand guards and tyres, put your own name and race number on it, colour the lights, add underglow, and tune the
   power, brakes, wheelie feel and suspension. Each bike keeps its own setup (saved in this browser).
   While it is open the game is paused, the rider steps off, the bike is lit like a showroom and the camera orbits it:
   drag to spin it, scroll or pinch to zoom.
   ===================================================================== */
var MOD_PAL = [['Stealth Black', 0x17191c], ['Gloss Black', 0x0a0a0b], ['Arctic White', 0xe9ecef], ['Silver', 0xaeb4bb], ['Gunmetal', 0x4a5058], ['Sand', 0xc9b48a],
  ['Race Red', 0xc41e24], ['Candy Red', 0x8e0a1a], ['Sunset Orange', 0xf26a1b], ['Gold', 0xd4a12a], ['Lemon', 0xf2d61b], ['Lime Zest', 0x8fd21e],
  ['Toxic Green', 0x2fd35f], ['Army Green', 0x4b5d3a], ['Teal', 0x14a7a0], ['Sky Blue', 0x3fb4f0], ['Electric Blue', 0x1c5fd6], ['Royal Purple', 0x6a32c9], ['Hot Pink', 0xff3fa4]];
var MOD_PARTS = [['plastic', 'Body'], ['accent', 'Accents'], ['frame', 'Frame'], ['sub', 'Swingarm'], ['fork', 'Fork'], ['spring', 'Shock spring'], ['caliper', 'Brakes'],
  ['seat', 'Seat'], ['trim', 'Trim'], ['clamp', 'Clamps'], ['guard', 'Hand guards']];
var MOD_FIN = { gloss: ['Gloss', 0.38, 0.06], matte: ['Matte', 0.82, 0], satin: ['Satin', 0.58, 0.16], metallic: ['Metallic', 0.3, 0.62], pearl: ['Pearl', 0.2, 0.32], chrome: ['Chrome', 0.07, 1] };
var MOD_TUNE = [['power', 'Power', 'Smooth', 'Punchy'], ['top', 'Top speed', 'Short', 'Long'], ['brake', 'Brakes', 'Soft', 'Sharp'], ['lift', 'Wheelie lift', 'Lazy', 'Eager'],
  ['stab', 'Wheelie balance', 'Twitchy', 'Steady'], ['fork', 'Fork springs', 'Soft', 'Stiff'], ['shock', 'Shock spring', 'Soft', 'Stiff'], ['damp', 'Damping', 'Plush', 'Firm'], ['height', 'Ride height', 'Low', 'Tall']];
var MOD_HEAD = [['Warm', 0xfff2d6], ['White', 0xffffff], ['Ice', 0xbfe4ff], ['Amber', 0xffc04a], ['Violet', 0xd9a6ff]];
var MOD_TAIL = [['Red', 0xff1a10], ['Deep red', 0xc80018], ['Orange', 0xff7a10], ['Pink', 0xff3fa4], ['Blue', 0x3f7bff]];
var MOD_GLOW = [['Off', 0], ['Blue', 0x3f8cff], ['Cyan', 0x2ff3ff], ['Purple', 0xa64dff], ['Pink', 0xff4fd8], ['Red', 0xff3355], ['Orange', 0xff8a1f], ['Green', 0x39ff88], ['White', 0xffffff]];
var MSHOP = { open: false, tab: 'paint', part: 'plastic', yaw: 0.95, pitch: 0.2, dist: 3, drag: null, idle: 0, vs: 0, vy: 0, hb: null, hid: false, tx: 0 };
var BMOD = { b: {}, own: {}, rown: {}, g: 0 };                                    // b: the build per bike; own: bought per bike; rown: rider gear bought

function modsLoad() {
  try { var d = JSON.parse(localStorage.getItem('wheelielife.mods.v1') || 'null'); if (d && d.b) BMOD.b = d.b; if (d && d.own) BMOD.own = d.own; if (d && d.rown) BMOD.rown = d.rown; if (d && d.g) BMOD.g = d.g; } catch (e) {}
  // the Garage's old paint carries over as the body colour
  try { WL_BIKES.forEach(function (id, i) { var v = wlPaintIdx(i); if (!BMOD.b[id] && v && WL_PAINT[v - 1]) modsGet(id).c.plastic = WL_PAINT[v - 1][1]; }); } catch (e) {}
}
function modsSave() { try { localStorage.setItem('wheelielife.mods.v1', JSON.stringify({ b: BMOD.b, own: BMOD.own, rown: BMOD.rown, g: BMOD.g })); } catch (e) {} }
function modsGet(id) {
  var m = BMOD.b[id];
  if (!m) m = BMOD.b[id] = {};
  if (!m.c) m.c = {}; if (!m.tune) m.tune = {};
  return m;
}
function modsTune(id) { return modsGet(id).tune; }
function modsHex(v) { return v == null ? undefined : '#' + ('000000' + (v >>> 0).toString(16)).slice(-6); }
function modsOpts(id) {                                                         // what changes the bike's shape: these rebuild it
  var m = modsGet(id);
  return { ffender: m.ffender || 'stock', bar: m.bar || 'stock', guards: !!m.guards, tyre: m.tyre || undefined, logo: m.logo || undefined, logoCol: modsHex(m.logoCol),
    num: m.num || undefined, numCol: modsHex(m.numCol), glow: m.glow || 0 };
}
function modsKey(id) { return JSON.stringify(modsOpts(id)); }
function modsFactory(S) {
  var c = S.col;
  return { plastic: c.plastic, accent: c.accent, trim: c.trim, frame: c.frame, sub: c.sub || 0xb7bcc3, fork: c.fork, rim: c.rim, spring: c.spring, seat: c.seat,
    caliper: c.caliper || 0x1c1f24, clamp: c.clamp || 0x2a2e35, spoke: 0xd4d8dd, guard: c.accent };
}
function modsApply(R) {                                                          // colours, the finish and the lights: these change live
  if (!R || !R.mats || !R.spec) return;
  var S = R.spec, m = modsGet(S.id), M = R.mats, fc = modsFactory(S), k;
  for (k in fc) if (M[k]) M[k].color.setHex(m.c[k] != null ? m.c[k] : fc[k]);
  var f = MOD_FIN[m.fin] || MOD_FIN.gloss; M.plastic.roughness = f[1]; M.plastic.metalness = f[2];
  if (M.head) M.head.emissive.setHex(m.head != null ? m.head : 0xfff2d6);
  if (M.tail) M.tail.emissive.setHex(m.tail != null ? m.tail : 0xff1a10);
}
function modsCommit(full) {                                                     // shape or tuning changed: rebuild and re-tune the bike you are on
  modsSave();
  if (full) { try { wlbSwap(WLB.i); } catch (e) { try { console.warn('mod shop', e); } catch (e2) {} } }
  Object.keys(WLB.rigs).forEach(function (id) { modsApply(WLB.rigs[id]); });
}

/* ---------- open and close ---------- */
function mshopCan() { return started && !inMenu && PLY.mode === 'car' && typeof TI_IN11 !== 'undefined' && HERO.ti === TI_IN11; }
function mshopOpen() {
  if (MSHOP.open) return;
  if (!mshopCan()) { toast('Get on your bike to open the Mod Shop', 'bad'); return; }
  if (typeof WLU !== 'undefined' && WLU.panel) wlPanelClose();
  for (var k in keys) keys[k] = false;
  MSHOP.open = true; MSHOP.yaw = 0.95; MSHOP.pitch = 0.2; MSHOP.dist = 3; MSHOP.idle = 0; MSHOP.drag = null;
  setPaused(true); document.body.classList.add('wlS'); $('wlShop').hidden = false; mshopRender();
}
function mshopClose() {
  if (!MSHOP.open) return;
  MSHOP.open = false; MSHOP.drag = null; $('wlShop').hidden = true; document.body.classList.remove('wlS');
  if (MSHOP.hid && PLY.actor && PLY.actor.tum) PLY.actor.tum.visible = true; MSHOP.hid = false;
  modsSave(); setPaused(false);
}

/* ---------- the panel ---------- */
/* ---------- v91 prices ---------- */
var MOD_COST = {
  paint: { plastic: 400, accent: 250, frame: 300, sub: 200, fork: 250, spring: 150, caliper: 150, seat: 150, trim: 150, clamp: 100, guard: 100, rim: 300, spoke: 200 },
  fin: { gloss: 0, matte: 300, satin: 300, metallic: 500, pearl: 750, chrome: 1500 },
  ffender: { stock: 0, high: 250, low: 250, none: 150 }, bar: { stock: 0, low: 200, tall: 200 }, tyre: { '': 0, knobby: 400, street: 400, slick: 600 },
  guards: 150, logo: 250, num: 150, light: 150, glow: 1000, kit: 2500, random: 2500
};
var RIDER_COST = { helmet: { full: 350, dirt: 300 }, helmCol: 150, helmTrim: 100, jacket: 200, trim: 100, pants: 150, shoe: 100, skin: 0, hairStyle: { cap: 100 }, hair: 50, glasses: 50, hood: 0 };
var MOD_LAB = { ffender: 'front fender', bar: 'handlebars', tyre: 'tyres', fin: 'finish', logo: 'Tank name', num: 'Race number', glow: 'Underglow', kit: 'Tuning kit',
  head: 'headlight', tail: 'tail light', helmet: 'helmet', helmCol: 'Helmet colour', helmTrim: 'Helmet stripe', jacket: 'Jacket colour', trim: 'Jacket trim', pants: 'Pants colour',
  shoe: 'Shoe colour', hairStyle: 'hair style', hair: 'Hair colour', glasses: 'Glasses' };
function mshopCost(k, v) {                                                       // what a change would cost: null when it is free (stock, factory, off)
  v = v == null ? '' : String(v);
  if (k.indexOf('r.') === 0) {                                                    // rider gear: bought once, for every bike
    var rk = k.slice(2); if (rk === 'reset' || typeof RIDER === 'undefined' || !RIDER.def) return null;
    var d = RIDER.def[rk], rv = rk === 'glasses' || rk === 'hood' ? v === '1' : rk === 'helmet' || rk === 'hairStyle' ? v : +v;
    if (rv === d) return null;
    var rc = RIDER_COST[rk], one = rc && typeof rc === 'object';
    var c = one ? rc[v] || 0 : rc || 0; if (!c) return null;
    return { key: one ? 'r.' + rk + '.' + v : 'r.' + rk, cost: c, rider: true, lab: one ? (v.charAt(0).toUpperCase() + v.slice(1)) + ' ' + (MOD_LAB[rk] || rk) : MOD_LAB[rk] || rk };
  }
  var C = MOD_COST;
  if (k.indexOf('c.') === 0) { if (v === 'f') return null; var pt = k.slice(2); return { key: 'paint.' + pt, cost: C.paint[pt] || 200, lab: (MOD_PARTS.filter(function (q) { return q[0] === pt; })[0] || [0, pt === 'rim' ? 'Rim' : pt === 'spoke' ? 'Spoke' : pt])[1] + ' paint' }; }
  if (k === 'fin' || k === 'ffender' || k === 'bar' || k === 'tyre') { var t = C[k][v]; if (!t) return null; return { key: k + '.' + v, cost: t, lab: (k === 'fin' ? MOD_FIN[v][0] : v === 'none' ? 'No' : v.charAt(0).toUpperCase() + v.slice(1)) + ' ' + MOD_LAB[k] }; }
  if (k === 'guards') return v === '1' ? { key: 'guards', cost: C.guards, lab: 'Hand guards' } : null;
  if (k === 'logo' || k === 'logoCol') return v === '' || v === 'f' ? null : { key: 'logo', cost: C.logo, lab: MOD_LAB.logo };
  if (k === 'num' || k === 'numCol') return v === '' || v === 'f' ? null : { key: 'num', cost: C.num, lab: MOD_LAB.num };
  if (k === 'head' || k === 'tail') { if (+v === (k === 'head' ? 0xfff2d6 : 0xff1a10)) return null; var nm = ((k === 'head' ? MOD_HEAD : MOD_TAIL).filter(function (q) { return q[1] === +v; })[0] || ['Custom'])[0]; return { key: k + '.' + v, cost: C.light, lab: nm + ' ' + MOD_LAB[k] }; }
  if (k === 'glow') return +v ? { key: 'glow', cost: C.glow, lab: MOD_LAB.glow } : null;
  if (k === 'kit' || k.indexOf('tune.') === 0) return { key: 'kit', cost: C.kit, lab: MOD_LAB.kit };
  return null;
}
function mshopOwnT(id) { return BMOD.own[id] || (BMOD.own[id] = {}); }
function mshopHas(c) { return !c || (c.rider ? !!BMOD.rown[c.key] : !!mshopOwnT(WLB.S.id)[c.key]); }
function mshopGive(c, id) { if (!c) return; if (c.rider) BMOD.rown[c.key] = 1; else mshopOwnT(id || WLB.S.id)[c.key] = 1; }
function mshopPay(c) {                                                           // buy it if you can: true when the change may go ahead
  if (!c || mshopHas(c)) return true;
  if (CASH.bal < c.cost) { toast('Not enough cash: ' + c.lab + ' costs ' + money(c.cost), 'bad'); return false; }
  cashAdd(-c.cost); mshopGive(c); modsSave(); toast('Bought: ' + c.lab + ' ' + money(-c.cost), 'good');
  return true;
}
function mshopTxt(k, v) { var c = mshopCost(k, v); return !c ? 'STOCK' : mshopHas(c) ? 'OWNED' : money(c.cost); }
function mshopSm(k, v) { var t = mshopTxt(k, v); return '<small' + (t.charAt(0) === '$' ? '' : ' class="ok"') + '>' + t + '</small>'; }
function mshopTag(k, v) { var c = mshopCost(k, v == null ? '1' : v); return !c ? '' : mshopHas(c) ? '<em>OWNED</em>' : '<em class="pr">' + money(c.cost) + '</em>'; }
function mshopGrand() {                                                          // v91: anything you fitted while it was all free stays yours
  if (BMOD.g) return; BMOD.g = 1;
  try {
    Object.keys(BMOD.b).forEach(function (id) {
      var m = BMOD.b[id], o = mshopOwnT(id), put = function (k, v) { var c = mshopCost(k, v); if (c && !c.rider) o[c.key] = 1; };
      Object.keys(m.c || {}).forEach(function (pt) { put('c.' + pt, m.c[pt]); });
      ['fin', 'ffender', 'bar', 'tyre'].forEach(function (k) { if (m[k] != null) put(k, m[k]); });
      if (m.guards) put('guards', '1'); if (m.logo || m.logoCol != null) put('logo', 'x'); if (m.num || m.numCol != null) put('num', 'x');
      if (m.head != null) put('head', m.head); if (m.tail != null) put('tail', m.tail); if (m.glow) put('glow', m.glow);
      if (Object.keys(m.tune || {}).some(function (q) { return Math.abs(+m.tune[q] || 0) > 0.001; })) o.kit = 1;
    });
    if (typeof RIDER !== 'undefined' && RIDER.o && RIDER.def) Object.keys(RIDER.def).forEach(function (rk) { var v = RIDER.o[rk], c = mshopCost('r.' + rk, typeof v === 'boolean' ? (v ? '1' : '0') : v); if (c) BMOD.rown[c.key] = 1; });
  } catch (e) { try { console.warn('mod shop: owned parts', e); } catch (e2) {} }
  modsSave();
}
function mshopSw(k, v, cur, name) {                                              // one colour swatch
  return '<button type="button" class="' + (cur === v ? 'cur' : '') + '" data-k="' + k + '" data-v="' + v + '" title="' + name + '" style="background:' + modsHex(v) + '"></button>';
}
function mshopPal(k, cur, fac) {
  return '<div class="pal">' + MOD_PAL.map(function (p) { return mshopSw(k, p[1], cur, p[0]); }).join('') + '</div>' +
    '<div class="row"><label class="cc">Any colour <input type="color" data-k="' + k + '" value="' + modsHex(cur != null ? cur : fac) + '"></label><button type="button" class="fac" data-k="' + k + '" data-v="f">Factory</button></div>';
}
function mshopCh(k, opts, cur) {                                                  // a row of choices
  return '<div class="ch">' + opts.map(function (o) { return '<button type="button" class="' + (String(cur) === String(o[0]) ? 'cur' : '') + '" data-k="' + k + '" data-v="' + o[0] + '">' + o[1] + mshopSm(k, o[0]) + '</button>'; }).join('') + '</div>';
}
function mshopLights(k, list, cur, def) {
  return '<div class="ch lt">' + list.map(function (o) { var on = (cur == null ? def : cur) === o[1]; return '<button type="button" class="' + (on ? 'cur' : '') + '" data-k="' + k + '" data-v="' + o[1] + '"><i style="background:' + (o[1] ? modsHex(o[1]) : 'transparent') + '"></i>' + o[0] + (k === 'glow' ? '' : mshopSm(k, o[1])) + '</button>'; }).join('') + '</div>';
}
function mshopRender() {
  var S = WLB.S, m = modsGet(S.id), fc = modsFactory(S), h = '';
  $('wlShopN').textContent = S.name; $('wlShopCash').textContent = money(CASH.bal);
  $('wlShopB').innerHTML = WL_BIKES.map(function (id, i) { var B = EMOTO.SPECS[id], own = wlbOwned(i); return '<button type="button" data-b="' + i + '" class="' + (WLB.i === i ? 'cur' : '') + '"' + (own ? '' : ' disabled title="Buy it in the Garage"') + '>' + (own ? '' : '🔒 ') + B.name + '</button>'; }).join('');
  $('wlShopT').innerHTML = [['paint', 'Paint'], ['parts', 'Parts'], ['wheels', 'Wheels'], ['gfx', 'Decals'], ['lights', 'Lights'], ['tune', 'Tuning'], ['rider', 'Rider']].map(function (t) { return '<button type="button" data-t="' + t[0] + '" class="' + (MSHOP.tab === t[0] ? 'cur' : '') + '">' + t[1] + '</button>'; }).join('');
  if (MSHOP.tab === 'paint') {
    h += '<div class="parts">' + MOD_PARTS.map(function (p) { var v = m.c[p[0]] != null ? m.c[p[0]] : fc[p[0]]; return '<button type="button" data-part="' + p[0] + '" class="' + (MSHOP.part === p[0] ? 'cur' : '') + '"><i style="background:' + modsHex(v) + '"></i>' + p[1] + '</button>'; }).join('') + '</div>';
    var pn = MOD_PARTS.filter(function (p) { return p[0] === MSHOP.part; })[0];
    h += '<h4>' + pn[1] + ' colour ' + mshopTag('c.' + MSHOP.part) + '</h4>' + mshopPal('c.' + MSHOP.part, m.c[MSHOP.part], fc[MSHOP.part]);
    if (MSHOP.part === 'plastic') h += '<h4>Finish</h4>' + mshopCh('fin', Object.keys(MOD_FIN).map(function (k) { return [k, MOD_FIN[k][0]]; }), m.fin || 'gloss');
    if (MSHOP.part === 'guard' && !m.guards) h += '<p class="tg">Hand guards are off. Fit them in Parts.</p>';
  } else if (MSHOP.tab === 'parts') {
    h += '<h4>Front fender</h4>' + mshopCh('ffender', [['stock', 'Stock'], ['high', 'High'], ['low', 'Low'], ['none', 'None']], m.ffender || 'stock');
    h += '<h4>Handlebars</h4>' + mshopCh('bar', [['low', 'Low'], ['stock', 'Stock'], ['tall', 'Tall']], m.bar || 'stock');
    h += '<h4>Hand guards</h4>' + mshopCh('guards', [['0', 'Off'], ['1', 'On']], m.guards ? '1' : '0');
    h += '<p class="tg">A high fender clears the road in a wheelie; no fender at all looks mean. Tall bars sit you up; low bars tuck you in.</p>';
  } else if (MSHOP.tab === 'wheels') {
    h += '<h4>Tyres</h4>' + mshopCh('tyre', [['', 'Stock'], ['knobby', 'Knobby'], ['street', 'Street'], ['slick', 'Slick']], m.tyre || '');
    h += '<h4>Rims ' + mshopTag('c.rim') + '</h4>' + mshopPal('c.rim', m.c.rim, fc.rim) + '<h4>Spokes ' + mshopTag('c.spoke') + '</h4>' + mshopPal('c.spoke', m.c.spoke, fc.spoke);
  } else if (MSHOP.tab === 'gfx') {
    h += '<h4>Name on the tank ' + mshopTag('logo', 'x') + '</h4><div class="row"><input type="text" data-k="logo" maxlength="12" placeholder="' + S.name.toUpperCase() + '" value="' + (m.logo || '').replace(/"/g, '') + '" spellcheck="false" autocomplete="off"></div>' + mshopPal('logoCol', m.logoCol, 0xffffff);
    h += '<h4>Race number ' + mshopTag('num', 'x') + '</h4><div class="row"><input type="text" data-k="num" maxlength="3" placeholder="none" value="' + (m.num || '').replace(/"/g, '') + '" spellcheck="false" autocomplete="off"></div>' + mshopPal('numCol', m.numCol, 0xffffff);
  } else if (MSHOP.tab === 'lights') {
    h += '<h4>Headlight</h4>' + mshopLights('head', MOD_HEAD, m.head, 0xfff2d6);
    h += '<h4>Tail light</h4>' + mshopLights('tail', MOD_TAIL, m.tail, 0xff1a10);
    h += '<h4>Underglow ' + mshopTag('glow', '1') + '</h4>' + mshopLights('glow', MOD_GLOW, m.glow || 0, 0);
    h += '<p class="tg">Underglow lights the road under the bike. It shows best at night (press <kbd>L</kbd> for your lights).</p>';
  } else if (MSHOP.tab === 'rider' && typeof riderShopHtml === 'function') {
    h += riderShopHtml();
  } else if (MSHOP.tab === 'tune') {
    var kit = mshopHas(mshopCost('kit', '1'));
    if (!kit) h += '<div class="kit"><div><b>Tuning kit</b><span>Unlocks power, top speed, brakes, wheelie lift and balance, springs, damping and ride height for the ' + S.name + '.</span></div><button type="button" data-k="kit" data-v="1">Buy ' + money(MOD_COST.kit) + '</button></div>';
    h += '<div class="tn' + (kit ? '' : ' off') + '">' + MOD_TUNE.map(function (q) {
      var v = +m.tune[q[0]] || 0;
      return '<label><span class="lb">' + q[1] + '<b>' + mshopTv(v) + '</b></span><input type="range" min="-1" max="1" step="0.05" value="' + v + '" data-k="tune.' + q[0] + '"' + (kit ? '' : ' disabled') + '><span class="ends"><span>' + q[2] + '</span><span>stock</span><span>' + q[3] + '</span></span></label>';
    }).join('') + '</div><div class="row"><button type="button" class="fac" data-k="tune" data-v="f">Stock tuning</button></div><p class="tg">Power and top speed change how hard it pulls. Wheelie lift and balance change how easily the front comes up and how steady it sits. The springs, damping and ride height change how the bike moves on its suspension.</p>';
  }
  var c = $('wlShopC'), st = c.scrollTop; c.innerHTML = h; c.scrollTop = st;
}
function mshopTv(v) { return Math.abs(v) < 0.025 ? 'stock' : (v > 0 ? '+' : '') + Math.round(v * 100) + '%'; }
function mshopSet(k, v) {                                                         // one change from the panel
  if (!mshopPay(mshopCost(k, v))) return false;                                    // v91: pay for it first (once)
  if (k === 'kit') return true;                                                   // just bought the tuning kit
  if (k.indexOf('r.') === 0) { if (typeof riderSet === 'function') riderSet(k.slice(2), v); return true; }   // the Rider tab
  var S = WLB.S, m = modsGet(S.id), full = false;
  if (k === 'tune' && v === 'f') { m.tune = {}; full = true; }
  else if (k.indexOf('c.') === 0) { if (v === 'f') delete m.c[k.slice(2)]; else m.c[k.slice(2)] = +v; }
  else if (k.indexOf('tune.') === 0) { m.tune[k.slice(5)] = Math.round(+v * 100) / 100; full = true; }
  else if (k === 'fin') m.fin = v;
  else if (k === 'head' || k === 'tail') m[k] = +v;
  else if (k === 'guards') { m.guards = v === '1'; full = true; }
  else if (k === 'glow') { m.glow = +v || 0; full = true; }
  else if (k === 'logoCol' || k === 'numCol') { m[k] = v === 'f' ? null : +v; full = true; }
  else if (k === 'logo') { m.logo = String(v).toUpperCase().replace(/[^A-Z0-9 .\-!&]/g, '').slice(0, 12); full = true; }
  else if (k === 'num') { m.num = String(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3); full = true; }
  else { m[k] = v; full = true; }                                                 // ffender, bar, tyre
  modsCommit(full); return true;
}
function mshopRandom() {
  if (CASH.bal < MOD_COST.random) { toast('Not enough cash: a random build costs ' + money(MOD_COST.random), 'bad'); return; }
  cashAdd(-MOD_COST.random);
  var S = WLB.S, m = modsGet(S.id), P = function () { return MOD_PAL[Math.floor(Math.random() * MOD_PAL.length)][1]; }, pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  m.c = { plastic: P(), accent: P(), frame: pick([0x17191c, 0x2b2f35, 0xaeb4bb, P()]), sub: pick([0xb7bcc3, 0x17191c, P()]), rim: pick([0x17191c, 0xaeb4bb, P()]), spring: P(), fork: pick([0x1d1f23, 0xc9a227, 0xaeb4bb, P()]), seat: pick([0x0c0d0f, 0x1a1c20, P()]), caliper: P(), guard: P() };
  m.fin = pick(Object.keys(MOD_FIN)); m.ffender = pick(['stock', 'high', 'low', 'none']); m.bar = pick(['low', 'stock', 'tall']); m.guards = Math.random() < 0.5; m.tyre = pick(['', 'street', 'slick']);
  m.num = String(1 + Math.floor(Math.random() * 99)); m.numCol = pick([0xffffff, 0x0a0a0b, P()]); m.glow = Math.random() < 0.5 ? 0 : pick(MOD_GLOW.slice(1))[1];
  var give = function (k, v) { mshopGive(mshopCost(k, v), S.id); };             // whatever it fits is yours
  Object.keys(m.c).forEach(function (pt) { give('c.' + pt, m.c[pt]); }); give('fin', m.fin); give('ffender', m.ffender); give('bar', m.bar); give('tyre', m.tyre || '');
  if (m.guards) give('guards', '1'); give('num', m.num); if (m.glow) give('glow', m.glow);
  modsSave(); modsCommit(true); mshopRender(); toast('Random build ' + money(-MOD_COST.random) + '. Everything on it is yours now.', 'good');
}

/* ---------- build the shop once ---------- */
function mshopBuild() {
  var d = document.createElement('div'); d.id = 'wlShop'; d.hidden = true;
  d.innerHTML = '<div class="view" id="wlShopV"><div class="hint">Drag to spin · scroll to zoom</div></div><div class="pan"><div class="hd"><div><small>MOD SHOP</small><b id="wlShopN"></b></div><span class="free" id="wlShopCash" title="Your cash"></span><button type="button" id="wlShopX" aria-label="Close">✕</button></div>' +
    '<div class="bks" id="wlShopB"></div><div class="tabs" id="wlShopT"></div><div class="body" id="wlShopC"></div>' +
    '<div class="ft"><button type="button" id="wlShopR">Random</button><button type="button" id="wlShopZ">Factory</button><button type="button" class="pri" id="wlShopD">Done</button></div></div>';
  document.body.appendChild(d);
  var C = $('wlShopC'), V = $('wlShopV'), tmr = null;
  $('wlShopX').addEventListener('click', mshopClose); $('wlShopD').addEventListener('click', mshopClose);
  $('wlShopR').addEventListener('click', function () { mshopRandom(); this.blur(); });
  $('wlShopZ').addEventListener('click', function () { delete BMOD.b[WLB.S.id]; modsCommit(true); mshopRender(); toast(WLB.S.name + ': back to factory', ''); this.blur(); });
  $('wlShopT').addEventListener('click', function (e) { var b = e.target.closest('button[data-t]'); if (!b) return; var was = MSHOP.tab; MSHOP.tab = b.getAttribute('data-t'); if ((was === 'rider') !== (MSHOP.tab === 'rider')) MSHOP.dist = MSHOP.tab === 'rider' ? 1.9 : 3; $('wlShopC').scrollTop = 0; mshopRender(); });
  $('wlShopB').addEventListener('click', function (e) { var b = e.target.closest('button[data-b]'); if (!b || b.disabled) return; var i = +b.getAttribute('data-b'); if (i !== WLB.i) { wlbSwap(i); mshopRender(); } });
  C.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-part')) { MSHOP.part = b.getAttribute('data-part'); mshopRender(); return; }
    var k = b.getAttribute('data-k'); if (!k) return;
    mshopSet(k, b.getAttribute('data-v')); mshopRender();
  });
  C.addEventListener('input', function (e) {
    var t = e.target, k = t.getAttribute('data-k'); if (!k) return;
    if (t.type === 'color') { if (mshopSet(k, parseInt(t.value.slice(1), 16)) === false) { mshopRender(); return; } $('wlShopCash').textContent = money(CASH.bal); var sw = C.querySelector('.parts .cur i'); if (sw) sw.style.background = t.value; }
    else if (t.type === 'range') { var lb = t.parentNode.querySelector('.lb b'); if (lb) lb.textContent = mshopTv(+t.value); }
    else if (t.type === 'text') { clearTimeout(tmr); tmr = setTimeout(function () { if (mshopSet(k, t.value) === false) mshopRender(); else $('wlShopCash').textContent = money(CASH.bal); }, 450); }
  });
  C.addEventListener('change', function (e) { var t = e.target, k = t.getAttribute('data-k'); if (k && t.type === 'range') mshopSet(k, t.value); else if (k && t.type === 'color') mshopRender(); });
  C.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && e.target.blur) e.target.blur(); });   // typing a name: the game must not hear the keys
  // the orbit camera: drag to spin, scroll or pinch to zoom
  var pts = {};
  V.addEventListener('pointerdown', function (e) { pts[e.pointerId] = { x: e.clientX, y: e.clientY }; MSHOP.idle = 0; try { V.setPointerCapture(e.pointerId); } catch (er) {} });
  V.addEventListener('pointermove', function (e) {
    var p = pts[e.pointerId]; if (!p) return;
    var ids = Object.keys(pts);
    if (ids.length === 2) { var o = pts[ids[0] == e.pointerId ? ids[1] : ids[0]], d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (d0 > 10) MSHOP.dist = clamp(MSHOP.dist * d0 / Math.max(10, d1), 1.5, 6); }
    else { MSHOP.yaw -= (e.clientX - p.x) * 0.008; MSHOP.pitch = clamp(MSHOP.pitch + (e.clientY - p.y) * 0.005, -0.05, 1.2); }
    p.x = e.clientX; p.y = e.clientY; MSHOP.idle = 0;
  });
  var up = function (e) { delete pts[e.pointerId]; };
  V.addEventListener('pointerup', up); V.addEventListener('pointercancel', up);
  V.addEventListener('wheel', function (e) { e.preventDefault(); MSHOP.dist = clamp(MSHOP.dist * Math.exp(e.deltaY * (e.deltaMode === 1 ? 16 : 1) * 0.0012), 1.5, 6); MSHOP.idle = 0; }, { passive: false });
  V.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('keydown', function (e) {                             // while it is open the game hears no keys; Esc closes it
    if (!MSHOP.open) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.code === 'Escape' || e.code === 'KeyN') mshopClose();
  }, true);
  var st = document.createElement('style');
  st.textContent = [
    '#wlShop{position:fixed;inset:0;z-index:9100;pointer-events:none}#wlShop[hidden]{display:none}',
    '#wlShop .view{position:absolute;left:0;top:0;bottom:0;right:380px;pointer-events:auto;cursor:grab;touch-action:none}#wlShop .view:active{cursor:grabbing}',
    '#wlShop .hint{position:absolute;left:16px;bottom:16px;font:500 12px/1.4 var(--mono);color:rgba(233,237,243,.75);text-shadow:0 1px 6px #000;pointer-events:none}',
    '#wlShop .pan{position:absolute;right:0;top:0;bottom:0;width:380px;display:flex;flex-direction:column;background:rgba(10,13,19,.94);border-left:1px solid var(--line);pointer-events:auto;color:#e9edf3}',
    '#wlShop .hd{display:flex;align-items:center;gap:10px;padding:14px 16px 10px}#wlShop .hd small{display:block;font:600 11px/1 var(--mono);letter-spacing:.18em;color:#ffae2b}',
    '#wlShop .hd b{display:block;font:700 28px/1.05 var(--display);letter-spacing:.06em;text-transform:uppercase;margin-top:3px}',
    '#wlShop .free{margin-left:auto;padding:6px 10px;border-radius:999px;background:#2fbf71;color:#04210f;font:700 11px/1 var(--mono);letter-spacing:.1em}',
    '#wlShopX{background:none;border:1px solid var(--line);border-radius:8px;color:#e9edf3;width:32px;height:32px;cursor:pointer;flex:none}#wlShopX:hover{border-color:#ff5a4a;color:#ff5a4a}',
    '#wlShop .bks{display:flex;flex-wrap:wrap;gap:5px;padding:0 16px 10px}#wlShop .bks button{flex:1 1 22%;padding:8px 4px;background:#0b0e14;border:1px solid var(--line);border-radius:8px;color:#aab4c3;font:600 12px/1 var(--display);letter-spacing:.06em;text-transform:uppercase;cursor:pointer}',
    '#wlShop .bks button.cur{border-color:#58e0a0;color:#e9edf3;background:rgba(88,224,160,.08)}#wlShop .bks button:disabled{opacity:.45;cursor:default}',
    '#wlShop .tabs{display:grid;grid-template-columns:repeat(7,1fr);border-bottom:1px solid var(--line);padding:0 6px}',
    '#wlShop .tabs button{padding:11px 0 9px;background:none;border:0;border-bottom:2px solid transparent;color:#8c97a9;font:600 11px/1 var(--display);letter-spacing:.02em;text-transform:uppercase;cursor:pointer}#wlShop .tabs button.cur{color:#ffae2b;border-bottom-color:#ffae2b}',
    '#wlShop .body{flex:1;overflow:auto;padding:12px 16px 16px}',
    '#wlShop h4{display:flex;justify-content:space-between;align-items:center;margin:14px 0 8px;font:700 13px/1 var(--display);letter-spacing:.08em;text-transform:uppercase;color:#aab4c3}#wlShop h4 em{font:700 10px/1 var(--mono);font-style:normal;color:#58e0a0;letter-spacing:.1em}#wlShop h4 em.pr{color:#ffae2b}',
    '#wlShop .parts{display:flex;flex-wrap:wrap;gap:6px}#wlShop .parts button{display:flex;align-items:center;gap:6px;padding:6px 10px 6px 6px;background:#0b0e14;border:1px solid var(--line);border-radius:999px;color:#e9edf3;font:600 12px/1 system-ui,sans-serif;cursor:pointer}',
    '#wlShop .parts i{width:16px;height:16px;border-radius:50%;border:1px solid rgba(255,255,255,.35)}#wlShop .parts button.cur{border-color:#ffae2b;background:rgba(255,174,43,.12)}',
    '#wlShop .pal{display:grid;grid-template-columns:repeat(7,1fr);gap:7px}#wlShop .pal button{aspect-ratio:1;border-radius:50%;border:2px solid rgba(255,255,255,.16);cursor:pointer;padding:0}#wlShop .pal button:hover{border-color:#fff}#wlShop .pal button.cur{border-color:#fff;box-shadow:0 0 0 2px #ffae2b}',
    '#wlShop .row{display:flex;gap:8px;align-items:center;margin-top:10px}#wlShop .cc{display:flex;align-items:center;gap:8px;font:600 12px/1 system-ui,sans-serif;color:#aab4c3}',
    '#wlShop input[type=color]{width:44px;height:30px;border:1px solid var(--line);border-radius:6px;background:#0b0e14;padding:2px;cursor:pointer}',
    '#wlShop input[type=text]{flex:1;min-width:0;padding:9px 10px;background:#0b0e14;border:1px solid var(--line);border-radius:8px;color:#e9edf3;font:600 15px/1 var(--mono);text-transform:uppercase}',
    '#wlShop .fac{margin-left:auto;padding:7px 10px;background:none;border:1px solid var(--line);border-radius:6px;color:#aab4c3;font:600 11px/1 var(--mono);cursor:pointer}#wlShop .fac:hover{color:#e9edf3;border-color:#8c97a9}',
    '#wlShop .ch{display:grid;grid-template-columns:repeat(auto-fit,minmax(74px,1fr));gap:6px}#wlShop .ch button{padding:10px 4px 8px;background:#0b0e14;border:1px solid var(--line);border-radius:8px;color:#e9edf3;font:600 13px/1.1 var(--display);letter-spacing:.05em;text-transform:uppercase;cursor:pointer}',
    '#wlShop .ch button small{display:block;margin-top:4px;font:600 9px/1 var(--mono);letter-spacing:.1em;color:#ffae2b}#wlShop .ch.lt button small{margin:0 0 0 2px}#wlShop .ch button small.ok{color:#58e0a0}#wlShop .kit{display:flex;align-items:center;gap:12px;margin:12px 0;padding:12px;border:1px solid #ffae2b;border-radius:8px;background:rgba(255,174,43,.08)}#wlShop .kit b{display:block;font:700 13px/1.2 var(--display);letter-spacing:.06em;text-transform:uppercase;color:#ffd38a}#wlShop .kit span{display:block;margin-top:4px;font:500 11px/1.35 var(--mono);color:#aab4c3}#wlShop .kit button{flex:0 0 auto;padding:9px 12px;border:0;border-radius:6px;background:#ffae2b;color:#1b1203;font:700 12px/1 var(--mono);cursor:pointer}#wlShop .tn.off{opacity:.45}#wlShop .ch button:hover{border-color:#ffae2b}#wlShop .ch button.cur{border-color:#58e0a0;background:rgba(88,224,160,.1)}',
    '#wlShop .ch.lt button{display:flex;align-items:center;justify-content:center;gap:6px}#wlShop .ch.lt i{width:12px;height:12px;border-radius:50%;border:1px solid rgba(255,255,255,.4);box-shadow:0 0 8px currentColor}',
    '#wlShop .tn{display:grid;gap:12px}#wlShop .tn label{display:block}#wlShop .tn .lb{display:flex;justify-content:space-between;font:600 13px/1 system-ui,sans-serif}#wlShop .tn .lb b{font:600 12px/1 var(--mono);color:#ffd27a}',
    '#wlShop .tn input{width:100%;margin:7px 0 3px;accent-color:#ffae2b}#wlShop .tn .ends{display:flex;justify-content:space-between;font:500 10px/1 var(--mono);color:#6f7a8c}',
    '#wlShop p.tg{font:500 12px/1.5 system-ui,sans-serif;color:#8c97a9;margin:10px 0 0}#wlShop kbd{display:inline-block;padding:1px 5px;border:1px solid #556;border-radius:4px;background:#1a202b;font:600 11px/1.2 var(--mono)}',
    '#wlShop .ft{display:flex;gap:8px;padding:12px 16px;border-top:1px solid var(--line)}#wlShop .ft button{flex:1;padding:11px 6px;background:#0b0e14;border:1px solid var(--line);border-radius:8px;color:#e9edf3;font:700 13px/1 var(--display);letter-spacing:.06em;text-transform:uppercase;cursor:pointer}',
    '#wlShop .ft button:hover{border-color:#ffae2b}#wlShop .ft .pri{background:#ffae2b;border-color:#ffae2b;color:#1a1204}',
    'body.wlS #wlSide,body.wlS #wlHints,body.wlS #wlHud,body.wlS #wheelieBtn,body.wlS #bottom,body.wlS #center,body.wlS #wlTut,body.wlS #paused,body.wlS #wlTouch{display:none!important}',
    '@media (max-width:859px){#wlShop .view{right:min(380px,max(280px,46vw))}#wlShop .pan{width:min(380px,max(280px,46vw))}#wlShop .tabs{grid-template-columns:repeat(4,1fr)}}',
    '@media (max-width:599px){#wlShop .view{right:0;bottom:56vh}#wlShop .pan{top:auto;left:0;width:auto;height:56vh;border-left:0;border-top:1px solid var(--line)}}',
    '@media (max-height:520px){#wlShop .hd{padding:8px 12px 6px}#wlShop .hd b{font-size:20px}#wlShop .bks{padding:0 12px 6px}#wlShop .bks button{padding:6px 4px;font-size:11px}#wlShop .tabs button{padding:8px 0 6px;font-size:11px}#wlShop .body{padding:8px 12px 10px}#wlShop .ft{padding:8px 12px}#wlShop .ft button{padding:8px 6px}#wlShop .pal{grid-template-columns:repeat(10,1fr);gap:5px}}'
  ].join('\n');
  document.head.appendChild(st);
}

/* ---------- the showroom camera and light (the game is paused, so these run on their own) ---------- */
var _shT = null, _shC = null, _shY = null;
function mshopCam(F) {
  var dt = Math.min(0.05, F.rawDt || F.dt || 0.016), vw = window.innerWidth || 1, vh = window.innerHeight || 1, pn = MSHOP.open ? document.querySelector('#wlShop .pan') : null;
  var side = pn ? pn.offsetLeft > 0 : false, pw = pn ? pn.offsetWidth : 0, ph = pn ? pn.offsetHeight : 0;
  MSHOP.vs = damp(MSHOP.vs, pn && side ? pw / 2 : 0, 7, dt); MSHOP.vy = damp(MSHOP.vy, pn && !side ? ph / 2 : 0, 7, dt);   // keep the bike clear of the panel
  if (Math.abs(MSHOP.vs) > 0.5 || Math.abs(MSHOP.vy) > 0.5) camera.setViewOffset(vw, vh, Math.round(MSHOP.vs), Math.round(MSHOP.vy), vw, vh);
  if (!MSHOP.open) return;
  if (!mshopCan()) { mshopClose(); return; }
  if (!_shT) { _shT = new T.Vector3(); _shC = new T.Vector3(); _shY = new T.Vector3(0, 1, 0); }
  var a = PLY.actor, showR = MSHOP.tab === 'rider';                              // the rider steps off for the bike tabs, back on for the Rider tab
  if (a && a.tum) { if (showR) { if (!a.tum.visible && MSHOP.hid) a.tum.visible = true; } else if (a.tum.visible) { a.tum.visible = false; MSHOP.hid = true; } }
  MSHOP.idle += dt; if (MSHOP.idle > 4) MSHOP.yaw += dt * 0.12;                     // a slow turntable when you leave it alone
  var S = WLB.S, mid = S ? (S.zf + S.zr) / 2 : 0;
  carRoot.updateMatrixWorld(); if (showR && S && S.rider) _shT.set(0, 1.25, S.rider.sz || mid); else _shT.set(0, 0.55, mid); carRoot.localToWorld(_shT);
  _shC.set(Math.sin(MSHOP.yaw) * Math.cos(MSHOP.pitch), Math.sin(MSHOP.pitch), Math.cos(MSHOP.yaw) * Math.cos(MSHOP.pitch)).applyAxisAngle(_shY, carRoot.rotation.y).multiplyScalar(MSHOP.dist).add(_shT);
  var gy = (typeof rd !== 'undefined' && isFinite(rd.y) ? rd.y : carRoot.position.y) + 0.12; if (_shC.y < gy) _shC.y = gy;
  camera.position.copy(_shC); camera.up.set(0, 1, 0); camera.lookAt(_shT);
  if (camera.fov !== 40) { camera.fov = 40; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
}
ENGINE.system('camera', 'Gameplay/mod shop camera', 705, mshopCam);
ENGINE.system('render', 'Gameplay/mod shop light', 350, function () {
  if (!MSHOP.open || typeof hemi === 'undefined') return;
  MSHOP.hb = hemi.intensity; hemi.intensity = MSHOP.hb + 0.35 + 1.2 * (typeof env !== 'undefined' ? (+env.night || 0) : 0);
});
ENGINE.system('render', 'Gameplay/mod shop light off', 1001, function () { if (MSHOP.hb !== null) { hemi.intensity = MSHOP.hb; MSHOP.hb = null; } });
ENGINE.boot('init', 'Gameplay/mod shop', 8995, function () { mshopBuild(); });
ENGINE.boot('init', 'Gameplay/mod shop prices', 9030, function () { mshopGrand(); if (window.__hw) Object.assign(window.__hw, { MSHOP: MSHOP, BMOD: BMOD, mshopOpen: mshopOpen, mshopClose: mshopClose, mshopRender: mshopRender, mshopSet: mshopSet, mshopRandom: mshopRandom, mshopCost: mshopCost }); });
