/* @module gameplay/cops.js | Gameplay | the cops, back from Midnight Metro, with three levels */
/* =====================================================================
   v91 COPS. Midnight Metro's police come back: crimes are seen and reported, cruisers come after you, and you either lose them
   (stay out of sight until the Evade bar fills) or get boxed in and busted (a fine, then you ride on). Wheelie Life adds one crime
   of its own: a wheelie or a stoppie where a cop can see it. The skate park is a safe zone.
     Easy    at most 2 stars (patrol cars, cruisers that ram), slow to respond, quick to lose, slow to box you in
     Normal  at most 3 stars (armed officers, the helicopter)
     Hard    all 5 stars (roadblocks, spike strips, SWAT), fast response, hard to lose, quick to bust, radar everywhere
   On Easy and Normal the speed radar only works when a cruiser is close. Off is there too. Settings > Game.
   ===================================================================== */
var COPS_LV = {
  easy: { name: 'Easy', max: 2, call: 1.7, idm: 4.2, evade: 6, bust: 4.6, radar: false, tip: 'Up to 2 stars. Slow to respond and easy to lose.' },
  normal: { name: 'Normal', max: 3, call: 1, idm: 5, evade: 10, bust: 3.2, radar: false, tip: 'Up to 3 stars: armed officers and the helicopter.' },
  hard: { name: 'Hard', max: 5, call: 0.6, idm: 6.4, evade: 15, bust: 2.4, radar: true, tip: 'All 5 stars: roadblocks, spike strips and SWAT. Fast, hard to lose, and the radar is everywhere.' }
};
var COPS = { lvl: 'normal', cd: 0, seen: false, bt: 0 };
function copsLv() { var L = typeof COPS === 'object' && COPS && COPS_LV ? COPS_LV[COPS.lvl] : null; return L || { max: 5, call: 1, idm: 5, evade: 10, bust: 3.2, radar: true }; }
function copsMax() { return copsLv().max; }
function copsEvade() { return copsLv().evade; }
function copsBust() { return copsLv().bust; }
function copsCallK() { return copsLv().call; }
function copsRadar() { return copsLv().radar || (typeof copWitness === 'function' && copWitness(170)); }        // the radar gun is in a cruiser
function copsLoad() { try { var v = localStorage.getItem('wheelielife.cops.v1'); if (v && (v === 'off' || COPS_LV[v])) COPS.lvl = v; } catch (e) {} }
function copsSave() { try { localStorage.setItem('wheelielife.cops.v1', COPS.lvl); } catch (e) {} }
function copsApply() {
  try {
    if (COPS.lvl === 'off') { OPT.police = 'off'; policeSetEnabled(false); POL.on = false; return; }
    OPT.police = 'on'; policeSetEnabled(true); POL.on = true; COP_IDM.a = copsLv().idm;
    if (POL.heat > copsMax()) POL.heat = copsMax();
  } catch (e) { try { console.warn('cops', e); } catch (e2) {} }
}
function copsSet(v) { if (v !== 'off' && !COPS_LV[v]) return; COPS.lvl = v; copsSave(); copsApply(); toast(v === 'off' ? 'Cops off' : 'Cops: ' + COPS_LV[v].name, ''); }
function copsFrame(F) {
  if (COPS.lvl === 'off' || typeof POL === 'undefined' || !POL.on) return;
  if (POL.state === 'busted') {                                                  // the bike is frozen while busted, so this runs before the active check
    if (started && !paused && !inMenu) { COPS.bt += Math.min(F.dt || 0.016, 0.1); if (COPS.bt > 7) { COPS.bt = 0; policeContinue(); } }
    return;
  }
  COPS.bt = 0;
  if (!F.active) return;
  if (POL.heat > copsMax()) POL.heat = copsMax();                               // the level's ceiling, also when the level is lowered mid-chase
  var inPark = typeof SKP !== 'undefined' && SKP.on;
  if (inPark) POL.overT = 0;                                                     // no radar in the skate park
  if (COPS.cd > 0) COPS.cd -= F.dt;
  var stunt = (typeof WLY !== 'undefined' && WLY.run && WLY.p > 0.25) || (typeof STP !== 'undefined' && STP.run);
  if (stunt && !inPark && COPS.cd <= 0 && PLY.mode === 'car' && POL.state !== 'escaped' && copWitness(75)) {
    COPS.cd = 12; crimeAdd('stunt');
    if (!COPS.seen) { COPS.seen = true; toast('A cop saw that wheelie. Lose them!', 'bad'); }
  }
}
/* after a bust the game puts you on foot by the road: Wheelie Life puts you straight back on the bike */
var _copsCont = policeContinue;
policeContinue = function () {
  var was = typeof POL !== 'undefined' ? POL.state : '';
  _copsCont.apply(this, arguments);
  if (was === 'busted' && PLY.mode === 'foot') { try { wlRide(null); } catch (e) { try { console.warn('cops: back on the bike', e); } catch (e2) {} } }
};
function copsRenderSettings(el) {                                                // a block at the top of Settings > Game
  var d = document.createElement('div'); d.className = 'copset';
  d.innerHTML = '<h4>Cops</h4><div class="wseg">' + [['off', 'Off'], ['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']].map(function (o) { return '<button type="button" data-v="' + o[0] + '" class="' + (COPS.lvl === o[0] ? 'cur' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>' +
    '<p class="tg">' + (COPS.lvl === 'off' ? 'No police at all.' : copsLv().tip) + ' A cop who sees a wheelie or a stoppie comes after you. Stay out of sight to fill the Evade bar. The skate park is safe.</p>';
  Array.prototype.forEach.call(d.querySelectorAll('button'), function (b) { b.addEventListener('click', function () { copsSet(b.getAttribute('data-v')); var p = d.parentNode; d.remove(); if (p) copsRenderSettings(p); }); });
  el.insertBefore(d, el.firstChild);
}
ENGINE.system('input', 'Gameplay/cops', 197, copsFrame);
ENGINE.boot('init', 'Gameplay/cops', 9020, function () {
  try { if (typeof CRIME !== 'undefined' && !CRIME.stunt) CRIME.stunt = { label: 'Stunt riding', pts: 1.5, val: 200, call: 0, back: 380, minor: true }; } catch (e) {}
  try { var hb = document.getElementById('hpBar'), sp = hb && hb.parentNode && hb.parentNode.parentNode ? hb.parentNode.parentNode.querySelector('span') : null; if (sp) sp.textContent = 'Bike'; } catch (e) {}
  copsLoad(); copsApply();
  if (window.__hw) Object.assign(window.__hw, { COPS: COPS, COPS_LV: COPS_LV, copsSet: copsSet, copsApply: copsApply, policeContinue: policeContinue, WLB: WLB, wlbSwap: typeof wlbSwap === 'function' ? wlbSwap : null, WLY: typeof WLY !== 'undefined' ? WLY : null });
});
