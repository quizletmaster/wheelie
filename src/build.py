EXTRA = [("window.addEventListener('mousedown', function (e) { if (e.button !== 0 || overUI(e.target) || !started || inMenu || CUT.on || YB.on || (typeof WHEEL !== 'undefined' && WHEEL.open)) return;", "window.addEventListener('mousedown', function (e) { if (e.button !== 0 || overUI(e.target) || !started || inMenu || CUT.on || YB.on || (typeof WHEEL !== 'undefined' && WHEEL.open) || (PLY.mode === 'car' && HERO.ti === TI_IN11)) return;")]
s=open('metro.html').read()
def rep(old,new,cnt=1):
    global s
    n=s.count(old); assert n==cnt, (n, old[:80]); s=s.replace(old,new)
i=s.index("var VEH_X = {};"); j=s.index("\n",i)+1
s=s[:j]+open('kit.js').read()+"var TI_IN11 = VT.length - 1;\n"+s[j:]
anchor="var PROF = {};                                      // side profiles"
rep(anchor, """GCARS.push({ id: 'in11', name: 'Gremlin', price: 0, col: 0x17191c, kmh: 72, t100: 0, t30: 2.3, fm: 0.9, pw: 0.2, top: 1, gr: 1.12, br: 1.0, ms: 0.14, cam: 0.74, dmg: 1.8, drag: 0.6, cg: 0.8, snd: 1.6, dirt: 0.95, jumpK: 1.1,
  ev: { vb: 9, vmax: 20, regen: 0.05 }, tag: 'Pocket-size e-moto. Light, twitchy and easy to loop.',
  perk: { k: 'park', v: 1, n: 'Stunt mode', t: 'Space for Wheelie Mode, feather W: the further back, the more it pays' } });
"""+anchor)
a=s.index("/* @module actors/wheelie.js"); b=s.index("/* @module world/district.js")
s=s[:a]+open('wheelie.js').read()+s[b:]
rep("if (typeof WHEEL !== 'undefined' && WHEEL.p > 0.22 && sp > 6)","if (typeof WLY !== 'undefined' && WLY.p > 0.22 && sp > 6)")
rep("o.wh = m === 'car' && typeof WHEEL !== 'undefined' && WHEEL.p > 0.02 ? Math.round(WHEEL.p * 20) / 20 : null;","o.wh = m === 'car' && typeof WLY !== 'undefined' && WLY.p > 0.02 ? Math.round(WLY.p * 20) / 20 : null;")
rep("var wp = cockpit && typeof WHEEL !== 'undefined' && WHEEL.p > 0.002 ? WHEEL.p : 0;","var wp = cockpit && typeof WLY !== 'undefined' && WLY.p > 0.002 ? WLY.p : 0;")
rep("wheelieRoot(carRoot, ix, iy, iz, HERO.pitS, ith + trkYaw(), HERO.lean + trkRoll(), WHEEL.p, HERO.zr || -0.8);","wheeliePose(carRoot, ix, iy, iz, HERO.pitS, ith + trkYaw(), HERO.lean + trkRoll());")
rep("Object.assign(window.__hw, { WHEEL: WHEEL, wheelieStep:","Object.assign(window.__hw, { WLY: WLY, WL: WL, EMOTO: EMOTO, WLB: WLB, SUSP: SUSP, LK: LK, CTL: CTL, CTLK: CTLK, TRX: TRX, STP: STP, BMOD: BMOD, MSHOP: MSHOP, CAMO: CAMO, mshopOpen: mshopOpen, mshopClose: mshopClose, mshopSet: mshopSet, ctlLabel: ctlLabel, modsGet: modsGet, wlbSwap: wlbSwap, wlRide: wlRide, wheelieStep:")
rep("hb = ((k.Space && !(PLY.mode === 'car' && ACAR && ACAR.skate)) || k.ShiftLeft) ? 1 : 0","hb = ((k.Space && !(PLY.mode === 'car' && ACAR && (ACAR.skate || ACAR.id === 'in11'))) || k.ShiftLeft) ? 1 : 0")
m=s.index("/* @module core/main.js")
s=s[:m]+open('bikes.js').read()+"\n"+open('core.js').read()+"\n"+open('life.js').read()+"\n"+open('ui.js').read()+"\n"+open('rig.js').read()+"\n"+open('controls.js').read()+"\n"+open('modshop.js').read()+"\n"+open('skatepark.js').read()+"\n"+open('airtricks.js').read()+"\n"+open('rider.js').read()+"\n"+open('citydetail.js').read()+"\n"+open('minimap.js').read()+"\n"+open('cops.js').read()+"\n"+s[m:]
e=s.index('window.__engine = ENGINE;'); e=s.index('\n',e)+1; s=s[:e]+open('early.js').read()+s[e:]
rep("""function startBoot() {
  var sp = null; if (OPT.start === 'random') { try { sp = startPick(); } catch (e) { sp = null; } }""","""function startBoot() {
  var sp = null; try { sp = wlCitySpot(); } catch (e) { sp = null; }                     // v85: always the middle of Midtown
  if (!sp && OPT.start === 'random') { try { sp = startPick(); } catch (e) { sp = null; } }""")
rep("""  if (first && !LIVEJ.busy) { try { liveAutoJoin(); } catch (e) {} }
}""","""  if (first && PLY.mode === 'foot') { try { wlRide(START.spot); } catch (e) { try { console.warn('wheelie life: no bike', e); } catch (e2) {} } }
}""")
rep("<title>Midnight Metro v84</title>","<title>Wheelie Life</title>")
# v90: the skate park hooks into laying out the city, locating the bike, its walls, its air, and the camera
rep("  CTX.parks = [];", "  CTX.parks = []; if (typeof skpReserve === 'function') skpReserve();")
rep("for (i = 0; i < CTX.parks.length; i++) { q = CTX.parks[i]; if (Math.hypot(pu - q.u, pv - q.v) < q.r + 3) return false; }", "for (i = 0; i < CTX.parks.length; i++) { q = CTX.parks[i]; if (Math.hypot(pu - q.u, pv - q.v) < q.r + 3) return false; } if (typeof skpBlock === 'function' && skpBlock(pu, pv)) return false;")
rep("if (typeof towLocate === 'function') towLocate(r, c);", "if (typeof towLocate === 'function') towLocate(r, c); if (typeof skpLocate === 'function') skpLocate(r, c);")
rep("function collideRoad() {\n  if (rd.trail) { bmxWalls(); return; }", "function collideRoad() {\n  if (typeof SKP !== 'undefined' && SKP.on) { skpCollide(); return; }\n  if (rd.trail) { bmxWalls(); return; }")
rep("function bmxCrestStep(dt) {\n  if (rd.trail) bmxPickRd();", "function bmxCrestStep(dt) {\n  if (typeof SKP !== 'undefined' && SKP.on && PLY.mode === 'car') { skpStep(dt); return; }\n  if (rd.trail) bmxPickRd();")
rep("function bmxLandRel() { return rd.trail ?", "function bmxLandRel() { if (typeof SKP !== 'undefined' && SKP.on) return AIR.vh - SKP.sl * car.vx; return rd.trail ?")
rep("  if (!rd.trail || !(AIR.h > 0.15) || AIR.on) return 0;", "  if (!(rd.trail || (typeof SKP !== 'undefined' && SKP.on)) || !(AIR.h > 0.15) || AIR.on) return 0;")
rep("bkCam = HERO.bike && (bkPark() || rd.trail)", "bkCam = HERO.bike && (bkPark() || rd.trail || (typeof SKP !== 'undefined' && SKP.on))")
rep('<h1>Midnight <span>Metro</span></h1><div id="verTag">v84</div>','<h1>Wheelie <span>Life</span></h1><div id="verTag">v91</div>')
rep('<div><kbd>O</kbd>hold: wheelie (bikes), fly (Roadster)</div>','<div><kbd>Space</kbd>hold: wheelie up, let go: down &nbsp;<kbd>S</kbd>rear brake (saves it)</div>\n      <div><kbd>O</kbd>wheelie (other bikes), fly (Roadster), on foot: your bike</div>')
i=s.index('<div id="drivePane">'); p0=s.index('<p>',i); p1=s.index('</p>',p0)+4
s=s[:p0]+open('blurb.html').read().strip()+s[p1:]
for k,v in EXTRA: rep(k,v)
rep("  if (!mode) mode = psBlank() ? 'story' : 'online';","  if (!mode) mode = 'online';                                    // v85 Wheelie Life: a fresh start goes straight to the bike, not the story")
rep("wheelieHeld: wheelieHeld","wheelieToggle: wheelieToggle")
# v91: the cops come back (cops.js): the level sets the top heat, how fast witnesses call it in, the escape and bust thresholds and the radar
rep("['Top speed', Math.round(POL.topKmh) + ' km/h']], 'Try again'","['Top speed', Math.round(POL.topKmh) + ' km/h']], 'Keep riding'")
rep("if (POL.evade >= 10)","if (POL.evade >= copsEvade())")
rep("if (POL.bust > 3.2)","if (POL.bust > copsBust())")
rep("clamp(POL.evade / 10, 0, 1)","clamp(POL.evade / copsEvade(), 0, 1)")
rep("var cd = d.call * perkV('call', 1);","var cd = d.call * perkV('call', 1) * copsCallK();")
rep("h = clamp(h, 1, 5);","h = clamp(h, 1, copsMax());")
rep("POL.heatT > 35 && POL.heat < 5","POL.heatT > 35 && POL.heat < copsMax()")
rep("heat = heatFromPts(CR.pts + pendPts());","heat = Math.min(copsMax(), heatFromPts(CR.pts + pendPts()));")
rep("if (kmh > lim + 28 && PLY.mode !== 'ride')","if (kmh > lim + 28 && PLY.mode !== 'ride' && copsRadar())")
rep("xh.hidden = !showX; $('app').classList.toggle('aim', showX);","showX = false; xh.hidden = true; $('app').classList.toggle('aim', false);          // v91: no guns in Wheelie Life, so no crosshair")
i=s.index('<div id="start">'); s=s[:i]+open('splash.html').read()+s[i:]
open('wheelie.html','w').write(s)
print('built', len(s))
