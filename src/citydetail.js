/* @module world/citydetail.js | World | street furniture: lamps, trees, benches, bins, hydrants, bus shelters */
/* =====================================================================
   v90 CITY DETAIL ("smooth first"). Along every city street: street lamps that light up at night (with a pool of light on the
   pavement), trees in planters, benches, bins, hydrants and bus shelters. Placed once from the street centre lines, kept clear of
   junctions and the skate park gate, and built only for the 128 m squares near the camera (each square is one merged mesh, plus one
   for the lamp heads and one for the light pools), so it costs a few draw calls and nothing far away.
   ===================================================================== */
var CDT = { ok: false, cells: {}, keys: [], R: 270, C: 128, n: 0, mat: null, glow: null, pool: null, tpl: null, t: 0, built: 0 };
function cdtTpl() {                                               // the shapes, each a list of [geometry, colour]
  function cyl(r0, r1, h, seg, y) { var g = new T.CylinderGeometry(r0, r1, h, seg, 1); g.translate(0, y + h / 2, 0); return g; }
  function bx(w, h, d, x, y, z) { var g = new T.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return g; }
  function ico(r, x, y, z) { var g = new T.IcosahedronGeometry(r, 0); g.translate(x, y, z); return g; }
  return {
    lamp: [[cyl(0.07, 0.09, 6.2, 6, 0), 0x3a3f46], [bx(0.07, 0.07, 1.7, 0, 6.1, 0.8), 0x3a3f46], [bx(0.5, 0.14, 0.3, 0, 6.0, 1.55), 0x2b2f35], [cyl(0.16, 0.2, 0.25, 6, 0), 0x3a3f46]],
    tree: [[bx(1.3, 0.28, 1.3, 0, 0, 0), 0x6d6a63], [cyl(0.1, 0.14, 2.4, 5, 0.2), 0x5a4330], [ico(1.35, 0, 3.1, 0), 0x3f7d36], [ico(1.0, 0.35, 3.9, -0.2), 0x4f9440]],
    bench: [[bx(1.6, 0.07, 0.45, 0, 0.42, 0), 0x8a5a33], [bx(1.6, 0.4, 0.06, 0, 0.5, -0.22), 0x8a5a33], [bx(0.06, 0.42, 0.4, -0.7, 0, 0), 0x2b2f35], [bx(0.06, 0.42, 0.4, 0.7, 0, 0), 0x2b2f35]],
    bin: [[cyl(0.24, 0.22, 0.85, 8, 0), 0x2f5d3a], [cyl(0.27, 0.27, 0.06, 8, 0.85), 0x24292f]],
    hydrant: [[cyl(0.13, 0.15, 0.55, 8, 0), 0xc8262b], [cyl(0.09, 0.13, 0.12, 8, 0.55), 0xc8262b], [bx(0.36, 0.08, 0.08, 0, 0.32, 0), 0xc8262b]],
    shelter: [[bx(3.4, 0.1, 1.5, 0, 2.4, 0), 0x2b2f35], [bx(0.08, 2.4, 0.08, -1.6, 0, -0.65), 0x2b2f35], [bx(0.08, 2.4, 0.08, 1.6, 0, -0.65), 0x2b2f35],
      [bx(3.2, 1.8, 0.04, 0, 0.45, -0.7), 0x6f8aa3], [bx(2.2, 0.07, 0.4, 0, 0.45, -0.45), 0x8a5a33], [bx(0.05, 1.6, 1.2, 1.62, 0.55, -0.05), 0x6f8aa3]]
  };
}
function cdtInit() {
  if (CDT.ok || typeof CITY === 'undefined' || !CITY.ready || !CITY.roads || !CITY.roads.length) return;
  CDT.ok = true; CDT.tpl = cdtTpl();
  CDT.mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.08 });
  CDT.glow = new T.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0xffe2a8, emissiveIntensity: 0.2 });
  var cv = document.createElement('canvas'); cv.width = cv.height = 128; var g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,214,150,0.9)'); gr.addColorStop(0.45, 'rgba(255,190,120,0.35)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  CDT.pool = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 });
  // place everything once (numbers only); meshes are built per square near the camera
  var list = [], o = {}, rng = 1;
  function rnd() { rng = (rng * 16807) % 2147483647; return (rng - 1) / 2147483646; }
  function clear(x, z) {
    var dx = x - CITY.ox, dz = z - CITY.oz, u = dx * CITY.ux + dz * CITY.uz, v = dx * CITY.vx + dz * CITY.vz;
    if (typeof ctNearNode === 'function' && ctNearNode(u, v, 17)) return false;
    if (typeof skpBlock === 'function' && SKP.ok) { var a = u - SKP.u0, b = v - SKP.v0; if (a > -12 && a < 2 && b > SKP.m0 - 4 && b < SKP.m1 + 4) return false; }
    return true;
  }
  CITY.roads.forEach(function (R) {
    if (!R || !R.PX || !(R.len > 30)) return;
    var L = R.len, s;
    function put(type, s, side, d, rot) {
      if (s < 14 || s > L - 14) return;
      cvLane(R, s, 1, o); var x0 = o.x, z0 = o.z, th = o.th;                                     // o.th: the heading along the street
      var tx = Math.sin(th), tz = Math.cos(th), nx = tz, nz = -tx, x = x0 - nx * o.d + nx * side * d, z = z0 - nz * o.d + nz * side * d;   // from the lane back to the centre line, then out to the pavement
      if (!clear(x, z)) return;
      list.push({ t: type, x: x, z: z, y: (CITY.ys || -1.64) + CP.curb, h: Math.atan2(-nx * side, -nz * side) + (rot || 0) });
    }
    for (s = 0; s < L; s += 36) { put('lamp', s, 1, CP.pw + 0.6); put('lamp', s + 18, -1, CP.pw + 0.6); }
    for (s = 9; s < L; s += 24) { if (rnd() < 0.85) put('tree', s, 1, CP.pw + 1.4); if (rnd() < 0.85) put('tree', s + 12, -1, CP.pw + 1.4); }
    for (s = 30; s < L; s += 66) { put('bench', s, rnd() < 0.5 ? 1 : -1, CP.hw - 0.8); }
    for (s = 21; s < L; s += 52) { put('bin', s, rnd() < 0.5 ? 1 : -1, CP.pw + 0.55); }
    for (s = 45; s < L; s += 95) { put('hydrant', s, rnd() < 0.5 ? 1 : -1, CP.pw + 0.45); }
    for (s = 120; s < L; s += 260) { put('shelter', s, 1, CP.hw - 1.1); }
  });
  list.forEach(function (p) { var k = Math.floor(p.x / CDT.C) + ',' + Math.floor(p.z / CDT.C); (CDT.cells[k] = CDT.cells[k] || { list: [], mesh: null }).list.push(p); });
  CDT.n = list.length;
}
var _cdM = null, _cdV = null;
function cdtBuild(cell) {                                          // one merged mesh for the square's props, one for its lamp heads, one for its light pools
  if (!_cdM) { _cdM = new T.Matrix4(); _cdV = new T.Vector3(); }
  var P = [], N = [], Cc = [], G = [], Q = [], grp = new T.Group();
  cell.list.forEach(function (p) {
    _cdM.makeRotationY(p.h); _cdM.setPosition(p.x, p.y, p.z);
    CDT.tpl[p.t].forEach(function (part) {
      var g = part[0], pos = g.attributes.position, nor = g.attributes.normal, idx = g.index, col = part[1], cr = ((col >> 16) & 255) / 255, cg = ((col >> 8) & 255) / 255, cb = (col & 255) / 255;
      var n = idx ? idx.count : pos.count;
      for (var i = 0; i < n; i++) {
        var j = idx ? idx.getX(i) : i;
        _cdV.set(pos.getX(j), pos.getY(j), pos.getZ(j)).applyMatrix4(_cdM); P.push(_cdV.x, _cdV.y, _cdV.z);
        _cdV.set(nor.getX(j), nor.getY(j), nor.getZ(j)).transformDirection(_cdM); N.push(_cdV.x, _cdV.y, _cdV.z);
        Cc.push(cr, cg, cb);
      }
    });
    if (p.t === 'lamp') {
      var hx = Math.sin(p.h) * 1.55, hz = Math.cos(p.h) * 1.55, y = p.y + 5.98;
      G.push(p.x + hx - 0.22, y, p.z + hz - 0.12, p.x + hx + 0.22, y, p.z + hz - 0.12, p.x + hx + 0.22, y, p.z + hz + 0.12, p.x + hx - 0.22, y, p.z + hz - 0.12, p.x + hx + 0.22, y, p.z + hz + 0.12, p.x + hx - 0.22, y, p.z + hz + 0.12);
      var px = p.x + Math.sin(p.h) * 2.2, pz = p.z + Math.cos(p.h) * 2.2, r = 4.6, gy = p.y - CP.curb + 0.06;
      Q.push([px, gy, pz, r]);
    }
  });
  var g1 = new T.BufferGeometry(); g1.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g1.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g1.setAttribute('color', new T.Float32BufferAttribute(Cc, 3)); g1.computeBoundingSphere();
  var m1 = new T.Mesh(g1, CDT.mat); m1.matrixAutoUpdate = false; grp.add(m1);
  if (G.length) {
    var g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(G, 3)); g2.computeVertexNormals(); g2.computeBoundingSphere();
    var m2 = new T.Mesh(g2, CDT.glow); m2.matrixAutoUpdate = false; m2.material.side = T.DoubleSide; grp.add(m2);
    var QP = [], QU = [];
    Q.forEach(function (q) { var x0 = q[0] - q[3], x1 = q[0] + q[3], z0 = q[2] - q[3], z1 = q[2] + q[3], y = q[1];
      QP.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0); QU.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0); });
    var g3 = new T.BufferGeometry(); g3.setAttribute('position', new T.Float32BufferAttribute(QP, 3)); g3.setAttribute('uv', new T.Float32BufferAttribute(QU, 2)); g3.computeBoundingSphere();
    var m3 = new T.Mesh(g3, CDT.pool); m3.matrixAutoUpdate = false; m3.renderOrder = 2; grp.add(m3); cell.pool = m3;
  }
  scene.add(grp); cell.mesh = grp; CDT.built++;
}
function cdtFrame(F) {
  if (!CDT.ok) { cdtInit(); if (!CDT.ok) return; }
  var n = typeof env !== 'undefined' ? +env.night || 0 : 0;
  CDT.glow.emissiveIntensity = 0.12 + 2.6 * n; CDT.pool.opacity = clamp((n - 0.12) * 1.1, 0, 0.75);
  CDT.t -= F.rawDt || F.dt || 0.016; if (CDT.t > 0) return; CDT.t = 0.25;                      // look around four times a second
  var cx = camera.position.x, cz = camera.position.z, R = CDT.R, C = CDT.C, i0 = Math.floor((cx - R) / C), i1 = Math.floor((cx + R) / C), j0 = Math.floor((cz - R) / C), j1 = Math.floor((cz + R) / C), made = 0, i, j;
  for (i = i0; i <= i1; i++) for (j = j0; j <= j1; j++) {
    var cell = CDT.cells[i + ',' + j]; if (!cell) continue;
    var dx = Math.max(0, Math.abs(cx - (i + 0.5) * C) - C / 2), dz = Math.max(0, Math.abs(cz - (j + 0.5) * C) - C / 2);
    if (dx * dx + dz * dz > R * R) continue;
    if (!cell.mesh && made < 2) { cdtBuild(cell); made++; }
    if (cell.mesh) cell.mesh.visible = true;
  }
  for (var k in CDT.cells) {                                       // far squares: hidden, and freed when well out of range
    var c = CDT.cells[k]; if (!c.mesh) continue;
    var p = k.split(','), ex = Math.max(0, Math.abs(cx - (+p[0] + 0.5) * C) - C / 2), ez = Math.max(0, Math.abs(cz - (+p[1] + 0.5) * C) - C / 2), d2 = ex * ex + ez * ez;
    if (d2 > R * R) c.mesh.visible = false;
    if (d2 > (R + 260) * (R + 260)) { c.mesh.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); scene.remove(c.mesh); c.mesh = null; c.pool = null; }
  }
}
ENGINE.system('world', 'World/street furniture', 410, cdtFrame);
ENGINE.boot('init', 'World/street furniture hooks', 9015, function () { if (window.__hw) window.__hw.CDT = CDT; });
