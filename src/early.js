/* ---------- v86 WHEELIE LIFE, CORE ONLY: the bike, the city and the wheelie. Every other key and the mouse buttons are
   stopped here, before the rest of the game hears them (no guns, police, jobs, story, online, map, mirror or tuning). ---------- */
var WL_KEYS = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1, KeyO: 1, KeyC: 1, KeyR: 1, KeyP: 1, KeyN: 1, Escape: 1, KeyL: 1, Digit1: 1, Digit2: 1, Digit3: 1 };
function wlGate() { return typeof started !== 'undefined' && started && !inMenu; }
/* v89: every key is recorded here first (CTLK), so the controls (controls.js) can use any key you bind, even ones the game never hears.
   While you are rebinding a key in Settings, the next key pressed goes to the rebinding and nowhere else. */
var CTLK = {};
window.addEventListener('keydown', function (e) {
  if (window.__ctlCap) { e.stopImmediatePropagation(); e.preventDefault(); try { window.__ctlCap(e.code); } catch (er) {} return; }
  if (!(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) CTLK[e.code] = 1;
  if (!wlGate()) return;
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (WL_KEYS[e.code] || (e.code === 'KeyM' && e.shiftKey)) return;
  e.stopImmediatePropagation(); e.preventDefault();
}, true);
window.addEventListener('keyup', function (e) { CTLK[e.code] = 0; }, true);
window.addEventListener('blur', function () { for (var k in CTLK) CTLK[k] = 0; });
['mousedown', 'mouseup', 'wheel', 'contextmenu'].forEach(function (t) {
  window.addEventListener(t, function (e) {
    if (!wlGate()) return;
    if (e.target && e.target.closest && e.target.closest('button, input, #wheelieBtn, #start, #topBtns, #wlPanel, #wlSide, #wlTut, #wlShop, #wlTouch')) return;
    if (t === 'wheel' && window.__wlLook && window.__wlLook.wheel(e)) e.preventDefault();
    e.stopImmediatePropagation(); if (t !== 'wheel') e.preventDefault();
  }, { capture: true, passive: false });
});
