/* @module gameplay/rider.js | Gameplay | rider outfits: the Mod Shop's Rider tab */
/* =====================================================================
   v90 RIDER. Your rider's look (v91: gear and colours have prices, bought once for every bike): a helmet (full face or dirt style) in any colour, jacket, trim, pants,
   shoes, skin tone, hair, glasses and hood. Saved in this browser. The rider is rebuilt from the same body the game always used.
   ===================================================================== */
var RIDER_COL = [['Black', 0x15171b], ['Charcoal', 0x2e3238], ['Grey', 0x8d939b], ['White', 0xeceef1], ['Navy', 0x1c2b4a], ['Royal', 0x1f56c6], ['Sky', 0x56b4ec], ['Teal', 0x14a39b],
  ['Olive', 0x55603a], ['Green', 0x2fae5a], ['Lime', 0x9bd41e], ['Yellow', 0xf2cf1b], ['Orange', 0xf2701b], ['Red', 0xc8202a], ['Maroon', 0x6c1622], ['Purple', 0x6a35c4], ['Pink', 0xff5fae], ['Tan', 0xb99b72]];
var RIDER_HAIRC = [['Black', 0x1b1816], ['Dark brown', 0x3b2618], ['Brown', 0x6b4426], ['Blonde', 0xc9a25a], ['Ginger', 0xa2461f], ['Grey', 0x9a9a9a], ['Blue', 0x2f5fd0], ['Pink', 0xff6fb5]];
var RIDER = { o: null, def: null, helm: null };
function riderDefaults() {
  var P = HU_PLAYER;
  return { skin: P.skin, hairStyle: P.hairStyle || 'short', hair: P.hair, jacket: P.jacket, trim: P.trim, shirt: P.shirt, pants: P.pants, shoe: P.shoe,
    glasses: !!P.glasses, hood: !!P.hood, helmet: 'none', helmCol: 0x17191c, helmTrim: 0xffae2b };
}
function riderLoad() {
  RIDER.def = riderDefaults(); var o = {};
  try { o = JSON.parse(localStorage.getItem('wheelielife.rider.v1') || '{}') || {}; } catch (e) { o = {}; }
  RIDER.o = Object.assign({}, RIDER.def, o);
}
function riderSave() { try { localStorage.setItem('wheelielife.rider.v1', JSON.stringify(RIDER.o)); } catch (e) {} }
function riderShade(c, k) { var r = Math.min(255, ((c >> 16) & 255) * k) | 0, g = Math.min(255, ((c >> 8) & 255) * k) | 0, b = Math.min(255, (c & 255) * k) | 0; return (r << 16) | (g << 8) | b; }
function riderSpec() {
  var o = RIDER.o, S = Object.assign({}, HU_PLAYER), helm = o.helmet !== 'none';
  S.skin = o.skin; S.hairStyle = helm ? 'buzz' : o.hairStyle; S.hair = o.hair; S.brow = o.hair;
  S.jacket = o.jacket; S.trim = o.trim; S.yoke = riderShade(o.jacket, 1.45); S.shirt = o.shirt; S.pants = o.pants; S.pantsCuff = riderShade(o.pants, 1.3); S.shoe = o.shoe; S.sole = riderShade(o.shoe, 0.9);
  S.glasses = o.glasses && !helm; S.hood = o.hood && !helm; if (S.hairStyle === 'cap') S.cap = o.helmCol;
  return S;
}
function riderApply() {
  var a = PLY.actor; if (!a || typeof Human !== 'function') return;
  try {
    var S = riderSpec(), h = new Human(S), old = a.h;
    a.tum.remove(old.root); a.h = h; a.tum.add(h.root); h.root.position.set(0, -0.9, 0); a.spec = S; a.sc = [S.build || 1, S.height || 1];
    for (var k in S) HU_PLAYER[k] = S[k];
    riderHelmet(a);
  } catch (e) { try { console.warn('rider', e); } catch (e2) {} }
}
function riderHelmet(a) {                                          // a shell on the head bone: full face (visor) or dirt style (peak, chin bar, goggles)
  var o = RIDER.o, hd = a.h && a.h.bones ? a.h.bones.head : null;
  if (RIDER.helm && RIDER.helm.parent) RIDER.helm.parent.remove(RIDER.helm);
  RIDER.helm = null;
  if (!hd || o.helmet === 'none') return;
  var G = new T.Group(), M = new T.MeshStandardMaterial({ color: o.helmCol, roughness: 0.32, metalness: 0.12 }), TR = new T.MeshStandardMaterial({ color: o.helmTrim, roughness: 0.4 });
  var V = new T.MeshStandardMaterial({ color: 0x0b0f14, roughness: 0.06, metalness: 0.7 }), BK = new T.MeshStandardMaterial({ color: 0x15171b, roughness: 0.7 });
  function add(geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) { var m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); if (sx) m.scale.set(sx, sy, sz); m.castShadow = true; G.add(m); return m; }
  add(new T.SphereGeometry(0.152, 28, 20), M, 0, 0.1, -0.006, 0, 0, 0, 1, 1.04, 1.12);                                   // the shell
  add(new T.TorusGeometry(0.158, 0.014, 6, 30, Math.PI), TR, 0, 0.1, -0.006, 0, Math.PI / 2, 0, 1, 1.04, 1.12);          // a stripe over the crown
  if (o.helmet === 'full') {
    add(new T.SphereGeometry(0.156, 24, 12, -1.0, 2.0, 1.12, 0.55), V, 0, 0.1, -0.006, 0, 0, 0, 1, 1.04, 1.12);          // the visor
    add(new T.TorusGeometry(0.115, 0.04, 8, 18, Math.PI), M, 0, 0.02, 0.03, Math.PI / 2 + 0.25, 0, 0, 1, 1.15, 1);        // the chin bar
  } else {
    add(new T.BoxGeometry(0.2, 0.014, 0.13), M, 0, 0.215, 0.135, -0.32, 0, 0);                                              // the peak
    add(new T.ConeGeometry(0.07, 0.13, 14), M, 0, 0.02, 0.15, Math.PI / 2 + 0.35, 0, 0, 1.3, 1, 0.9);                       // the chin bar
    add(new T.BoxGeometry(0.18, 0.05, 0.03), V, 0, 0.112, 0.128, -0.1, 0, 0);                                               // goggles
    add(new T.TorusGeometry(0.155, 0.012, 6, 30, Math.PI * 1.2), BK, 0, 0.115, -0.006, Math.PI / 2, 0, Math.PI * -0.1, 1, 1.12, 1);   // the strap
  }
  hd.add(G); RIDER.helm = G;
}
function riderSet(k, v) {
  var o = RIDER.o;
  if (k === 'reset') { RIDER.o = Object.assign({}, RIDER.def); }
  else if (k === 'helmet' || k === 'hairStyle') o[k] = String(v);
  else if (k === 'glasses' || k === 'hood') o[k] = v === '1';
  else o[k] = +v;
  riderSave(); riderApply();
}
function riderShopHtml() {                                         // the Rider tab of the Mod Shop
  var o = RIDER.o, h = '';
  function sw(k, list, cur) { return '<div class="pal">' + list.map(function (p) { return '<button type="button" class="' + (cur === p[1] ? 'cur' : '') + '" data-k="r.' + k + '" data-v="' + p[1] + '" title="' + p[0] + '" style="background:' + modsHex(p[1]) + '"></button>'; }).join('') + '</div>'; }
  h += '<h4>Helmet</h4>' + mshopCh('r.helmet', [['none', 'None'], ['full', 'Full face'], ['dirt', 'Dirt']], o.helmet);
  if (o.helmet !== 'none') h += '<h4>Helmet colour ' + mshopTag('r.helmCol', -1) + '</h4>' + sw('helmCol', RIDER_COL, o.helmCol) + '<h4>Helmet stripe ' + mshopTag('r.helmTrim', -1) + '</h4>' + sw('helmTrim', RIDER_COL, o.helmTrim);
  h += '<h4>Jacket ' + mshopTag('r.jacket', -1) + '</h4>' + sw('jacket', RIDER_COL, o.jacket) + '<h4>Jacket trim ' + mshopTag('r.trim', -1) + '</h4>' + sw('trim', RIDER_COL, o.trim);
  h += '<h4>Pants ' + mshopTag('r.pants', -1) + '</h4>' + sw('pants', RIDER_COL, o.pants) + '<h4>Shoes ' + mshopTag('r.shoe', -1) + '</h4>' + sw('shoe', RIDER_COL, o.shoe);
  h += '<h4>Skin <em>FREE</em></h4>' + sw('skin', HU_SKIN.map(function (c, i) { return ['Tone ' + (i + 1), c]; }), o.skin);
  if (o.helmet === 'none') {
    h += '<h4>Hair</h4>' + mshopCh('r.hairStyle', [['short', 'Short'], ['buzz', 'Buzz'], ['long', 'Long'], ['ponytail', 'Ponytail'], ['bob', 'Bob'], ['cap', 'Cap']], o.hairStyle);
    h += '<h4>Hair colour ' + mshopTag('r.hair', -1) + '</h4>' + sw('hair', RIDER_HAIRC, o.hair);
    h += '<h4>Glasses</h4>' + mshopCh('r.glasses', [['1', 'On'], ['0', 'Off']], o.glasses ? '1' : '0') + '<h4>Hood <em>FREE</em></h4>' + mshopCh('r.hood', [['1', 'On'], ['0', 'Off']], o.hood ? '1' : '0');
  }
  h += '<div class="row"><button type="button" class="fac" data-k="r.reset" data-v="1">Default rider</button></div>';
  return h;
}
ENGINE.boot('init', 'Gameplay/rider', 9014, function () {
  riderLoad();
  var o = RIDER.o, d = RIDER.def, same = true; for (var k in d) if (o[k] !== d[k]) same = false;
  if (!same) riderApply();
  if (window.__hw) Object.assign(window.__hw, { RIDER: RIDER, riderSet: riderSet, riderApply: riderApply });
});
