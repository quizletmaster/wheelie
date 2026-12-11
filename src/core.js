/* ---------- v86: core only. The systems that are not the bike, the city or the wheelie are switched off ---------- */
var WL_OFF = ['Actors/emotes', 'Actors/nitrous', 'Actors/pedestrians', 'Actors/roadster flight', 'Actors/signals',
  'Gameplay/activities', 'Gameplay/bike park', 'Gameplay/jobs', 'Gameplay/melee', 'Gameplay/melee hit-stop', 'Gameplay/park friends', 'Gameplay/safehouses',
  'Gameplay/stores', 'Gameplay/story', 'Gameplay/story calls', 'Gameplay/stunt yard', 'Gameplay/stunt yard camera', 'Gameplay/stunts', 'Gameplay/weapons',
  'Gameplay/slow motion', 'Interface/map', 'Interface/showroom', 'Interface/weapon wheel', 'Interface/weapon wheel slow motion',
  'Online/crew', 'Online/riding together', 'Online/social', 'World/tow jobs', 'Graphics/mirror', 'Graphics/mirror draw'];
function wlCoreOnly() {
  WL_OFF.forEach(function (n) { var s = ENGINE.find(n); if (s) s.on = false; });
  try { if (typeof copsApply === 'function') copsApply(); } catch (e) {}           // v91: the cops are back (cops.js), at the level set in Settings
  assistOn = false; OPT.assist = false; OPT.mirror = false;
  try { if (STORY.on) storyMode('online', true); } catch (e) {}
  var h = document.createElement('div'); h.id = 'wlHints'; h.className = 'hud';
  h.innerHTML = '<div><kbd>W</kbd> ride &nbsp;<kbd>A</kbd><kbd>D</kbd> steer</div><div><kbd>Space</kbd> wheelie mode on / off, <kbd>W</kbd> feathers it</div><div><b>Drag</b> look around, <b>scroll</b> zoom</div><div><kbd>S</kbd> rear brake: nose down, saves a loop-out</div><div><kbd>R</kbd> reset &nbsp;<kbd>C</kbd> camera &nbsp;<kbd>N</kbd> menu</div>';
  var hud = $('hud'); if (hud) hud.appendChild(h);
  var st = document.createElement('style');
  st.textContent = [
    // the HUD: speed, the wheelie gauge, the cash, the messages and a few hints. Nothing else
    '#hud > *:not(#shade):not(#center):not(#bottom):not(#wlHud):not(#wlHints):not(#topBtns):not(#paused):not(#wheelieBtn):not(#wlSide):not(#wlCash):not(#wlTut):not(#wlCombo):not(#wlMap):not(#wlChal):not(#wanted){display:none!important}',
    '#chips, #limitSign, #sigL, #sigR, #gear, #gearPad, #rpm{display:none!important}',
    '#wlHints{left:16px;bottom:18px;color:var(--dim);display:flex;flex-direction:column;gap:6px;font-size:11px}',
    '#wlHints div{display:flex;gap:6px;align-items:center}',
    // everything outside the HUD that is not the bike, the city or the wheelie
    '#xhair,#storyObj,#favCall,#stCard,#mtoast,#mm,#miniMap,#mmap,#bigMap,#stunt,#emoBtn,#emoWheel,#coopBanner,#frBanner,#crewBox,#towHud,#afHud,#aftPanel,#bxHud,#bxPanel,#bxShop,#gunShop,#melLock,#safeHouse,#scopeOv,#wwheel,#ydUi,#ydBack,#stChoice,#tune,#tuneBtn,#flyBtn,#flyAlt,#rampBtn,#carHpRow,#mirror,#ftags{display:none!important}',
    '#wanted{top:calc(12px + env(safe-area-inset-top,0px))!important;left:50%!important;right:auto!important;transform:translateX(-50%);width:230px!important;z-index:5}',          // v91: the cops panel sits top centre, clear of the wheelie meter
    // the menu: the name, what to do, a few options and Ride
    '#modeSw,#menuStats,#acct,#tabs,#storyPane,#garPane,#modPane,#jobPane,#polPane,#boardPane{display:none!important}',
    '#start,#topBtns{display:none!important}', '#drivePane{display:block!important}', '#drivePane dl.keys{display:none!important}',
    '.opt:has(.seg[data-opt="gearbox"]),.opt:has(.seg[data-opt="slowmo"]),.opt:has(.seg[data-opt="start"]),.opt:has(.seg[data-opt="renderer"]),.opt:has(.seg[data-opt="traffic"]),.opt:has(.seg[data-opt="police"]),.opt:has(.seg[data-opt="mirror"]),.opt:has(.seg[data-opt="assist"]),.opt:has(.seg[data-opt="units"]),.opt:has(.seg[data-opt="peds"]){display:none!important}'
  ].join('\n');
  document.head.appendChild(st);
  var go = $('go'); if (go) go.textContent = 'Ride';
}
