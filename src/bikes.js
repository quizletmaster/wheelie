/* @module actors/bikes.js | Actors | three electric dirt bikes of our own design, part by part, with working suspension */
/* =====================================================================
   v88 WHEELIE LIFE BIKES. Three original bikes (our own names, shapes and graphics):
     GREMLIN     mini e-moto: 14" / 12" wheels, 1.10 m wheelbase, steel cradle frame (the free starter)
     HAVOC LT    light electric trail bike: 19" / 19" wheels, 1.26 m, steel trellis frame, 200 / 210 mm travel
     TEMPEST MX  full-size electric motocross bike: 21" / 18" wheels, 1.47 m, twin-spar frame, 310 / 300 mm travel
   Each bike is built in its sag pose (rider aboard). The suspension then moves real parts: the fork lowers slide
   up the fork tubes, the swingarm swings on its pivot, the shock and its spring shorten, the chain follows the rear
   sprocket, and the frame, bodywork and rider pitch and drop over the two wheels, which stay on the road.
   Faces +Z, ground at y = 0, +x is the bike's left side.
   EMOTO.build(T, id) -> rig { group, chassis, update(dt, speed, steer, brake, lights), pose(xf, xr, bf, br), ... }
   ===================================================================== */
var EMOTO = (function () {
  var PI = Math.PI;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }

  function M(T, S) {
    var N = function (o) { return new T.MeshStandardMaterial(o); }, c = S.col;
    return {
      plastic: N({ color: c.plastic, roughness: 0.38, metalness: 0.06 }),      // the painted bodywork (Garage paint recolours it)
      accent: N({ color: c.accent, roughness: 0.4, metalness: 0.08 }),
      trim: N({ color: c.trim, roughness: 0.62, metalness: 0.04 }),
      frame: N({ color: c.frame, roughness: c.frameR || 0.34, metalness: c.frameM || 0.6 }),
      sub: N({ color: c.sub || 0xb7bcc3, roughness: 0.3, metalness: 0.85 }),
      dark: N({ color: 0x1c1f24, roughness: 0.5, metalness: 0.45 }),
      clamp: N({ color: c.clamp || 0x2a2e35, roughness: 0.3, metalness: 0.85 }),
      fork: N({ color: c.fork, roughness: 0.22, metalness: 0.9 }),
      rim: N({ color: c.rim, roughness: 0.3, metalness: 0.8 }),
      alu: N({ color: 0xb9bdc3, roughness: 0.28, metalness: 0.92 }),
      chrome: N({ color: 0xe8ebee, roughness: 0.1, metalness: 1.0 }),
      disc: N({ color: 0xc7cbd0, roughness: 0.22, metalness: 0.95 }),
      steel: N({ color: 0xd4d8dd, roughness: 0.2, metalness: 1.0 }),
      chain: N({ color: 0x4a4d52, roughness: 0.45, metalness: 0.85 }),
      rubber: N({ color: 0x151516, roughness: 0.93, metalness: 0 }),
      seat: N({ color: c.seat, roughness: 0.82, metalness: 0 }),
      spring: N({ color: c.spring, roughness: 0.32, metalness: 0.35 }),
      caliper: N({ color: c.caliper || 0x1c1f24, roughness: 0.35, metalness: 0.6 }),
      red: N({ color: 0xc81e1e, roughness: 0.4, metalness: 0.1 }),
      lens: N({ color: 0x223040, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.55 }),
      head: N({ color: 0xffffff, emissive: 0xfff2d6, emissiveIntensity: 2.2, roughness: 0.2 }),
      tail: N({ color: 0x5a0a0a, emissive: 0xff1a10, emissiveIntensity: 0.6, roughness: 0.3 }),
      screen: N({ color: 0x0a1420, emissive: 0x3a8cff, emissiveIntensity: 0.5, roughness: 0.2 }),
      spoke: N({ color: 0xd4d8dd, roughness: 0.2, metalness: 1.0 }),
      guard: N({ color: c.accent, roughness: 0.45, metalness: 0.05 }),
      glow: N({ color: 0x111111, emissive: 0xffffff, emissiveIntensity: 2.4, roughness: 0.4 })
    };
  }

  /* ---------- geometry helpers ---------- */
  function ext(T, pts, w, bev, taper) {                                 // a side profile [z, y] extruded across x, centred
    var sh = new T.Shape(); sh.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    var b = bev || 0;
    var g = new T.ExtrudeGeometry(sh, { depth: Math.max(0.0005, w - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -Math.max(0.0005, w - 2 * b) / 2); g.rotateY(-PI / 2);
    if (taper) { var p = g.attributes.position; for (var j = 0; j < p.count; j++) p.setX(j, p.getX(j) * taper(p.getZ(j), p.getY(j))); g.computeVertexNormals(); }
    return g;
  }
  var _v = null, _u = null, _q = null;
  function tube(T, a, b, r, seg) {                                     // a cylinder from a to b ([x, y, z])
    _v = _v || new T.Vector3(); _u = _u || new T.Vector3(0, 1, 0); _q = _q || new T.Quaternion();
    var d = _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    var g = new T.CylinderGeometry(r, r, L, seg || 10, 1);
    g.translate(0, L / 2, 0); _q.setFromUnitVectors(_u.set(0, 1, 0), d.normalize());
    g.applyQuaternion(_q); g.translate(a[0], a[1], a[2]); return g;
  }
  function chainTubes(T, pts, r, out, mirror) {
    for (var i = 0; i + 1 < pts.length; i++) {
      out.push(tube(T, pts[i], pts[i + 1], r, 10));
      if (mirror) out.push(tube(T, [-pts[i][0], pts[i][1], pts[i][2]], [-pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]], r, 10));
      if (i > 0) { out.push(new T.SphereGeometry(r, 10, 6).translate(pts[i][0], pts[i][1], pts[i][2])); if (mirror) out.push(new T.SphereGeometry(r, 10, 6).translate(-pts[i][0], pts[i][1], pts[i][2])); }
    }
  }
  function box(T, w, h, d, x, y, z, rx, ry, rz) {
    var g = new T.BoxGeometry(w, h, d);
    if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'XYZ')));
    g.translate(x, y, z); return g;
  }
  function beam(T, a, b, w, h0, h1) {                                  // a box from a to b in a y-z plane, h0 tall at a and h1 at b
    var dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dy, dz), g = new T.BoxGeometry(w, 1, L), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) { var t = p.getZ(i) / L + 0.5; p.setY(i, p.getY(i) * (h0 + (h1 - h0) * t)); }
    g.computeVertexNormals(); g.rotateX(-Math.atan2(dy, dz)); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g;
  }
  function arc(cz, cy, R0, R1, a0, a1, n) {                          // a ring sector in the side view: angles from +z towards +y
    var p = [], i, a;
    for (i = 0; i <= n; i++) { a = a0 + (a1 - a0) * i / n; p.push([cz + Math.cos(a) * R1, cy + Math.sin(a) * R1]); }
    for (i = n; i >= 0; i--) { a = a0 + (a1 - a0) * i / n; p.push([cz + Math.cos(a) * R0, cy + Math.sin(a) * R0]); }
    return p;
  }
  function gear(T, r, nT, hole, depth) {                               // a sprocket in the y-z plane, centred
    var s = new T.Shape(), k;
    for (k = 0; k <= nT * 2; k++) { var a = k / (nT * 2) * PI * 2, rr = k % 2 ? r : r - 0.0065; if (!k) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    var h = new T.Path(); h.absarc(0, 0, hole, 0, PI * 2, true); s.holes.push(h);
    if (r > 0.08) for (k = 0; k < 5; k++) { var a5 = k / 5 * PI * 2, hp = new T.Path(); hp.absarc(Math.cos(a5) * (r * 0.68), Math.sin(a5) * (r * 0.68), r * 0.14, 0, PI * 2, true); s.holes.push(hp); }
    var g = new T.ExtrudeGeometry(s, { depth: depth || 0.006, bevelEnabled: false, curveSegments: 4 }); g.rotateY(PI / 2); return g;
  }
  function merge(T, list) {                                             // non-indexed concat of position + normal
    var n = 0, gs = list.map(function (g) { var q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
    var P = new Float32Array(n * 3), N = new Float32Array(n * 3), o = 0;
    gs.forEach(function (g) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; });
    var m = new T.BufferGeometry(); m.setAttribute('position', new T.BufferAttribute(P, 3)); m.setAttribute('normal', new T.BufferAttribute(N, 3));
    m.computeBoundingSphere(); return m;
  }
  function put(Bk, k, g) { (Bk[k] = Bk[k] || []).push(g); }
  function meshesTo(T, Bk, mats, parent, shadow, tag) {
    Object.keys(Bk).forEach(function (k) { var m = new T.Mesh(merge(T, Bk[k]), mats[k]); m.castShadow = !!shadow; m.name = tag + '-' + k; parent.add(m); });
  }
  function decal(T, w, h, draw, px) {                                   // a transparent canvas texture on a plane
    var cv = document.createElement('canvas'); cv.width = px[0]; cv.height = px[1];
    var x = cv.getContext('2d'); draw(x, cv.width, cv.height);
    var tx = new T.CanvasTexture(cv); if (T.SRGBColorSpace) tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    var m = new T.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.35, roughness: 0.42, metalness: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    return { geo: new T.PlaneGeometry(w, h), mat: m };
  }
  function label(T, text, w, h, o) {
    var k = 512 / Math.max(w, h);
    return decal(T, w, h, function (x, W, H) {
      x.clearRect(0, 0, W, H); x.font = (o.wt || 800) + ' ' + Math.round(H * (o.size || 0.86)) + 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(W / 2, H / 2 + H * 0.04); if (o.skew) x.transform(1, 0, o.skew, 1, 0, 0);
      if (o.stroke) { x.lineJoin = 'round'; x.lineWidth = H * 0.12; x.strokeStyle = o.stroke; x.strokeText(text, 0, 0, W * 0.92); }
      x.fillStyle = o.col || '#f4f5f7'; x.fillText(text, 0, 0, W * 0.92); x.restore();
    }, [Math.round(w * k), Math.round(h * k)]);
  }

  /* ---------- a wire-spoke wheel with a knobby tyre (axle along x, centred; the disc is on the left, +x) ---------- */
  function wheel(T, Bk, rimR, tyreR, halfW, nSpk, disc, tread, cast) {
    var L = function (pts, seg) { var g = new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 40); g.rotateZ(PI / 2); return g; };
    var rw = Math.max(0.019, halfW * 0.5);
    put(Bk, 'rim', L([[rimR - 0.016, -rw], [rimR + 0.002, -rw - 0.002], [rimR + 0.006, -rw + 0.004], [rimR - 0.004, -rw * 0.5], [rimR - 0.004, rw * 0.5], [rimR + 0.006, rw - 0.004], [rimR + 0.002, rw + 0.002], [rimR - 0.016, rw], [rimR - 0.018, 0], [rimR - 0.016, -rw]], 56));
    var b = rimR + 0.004, t = tyreR - 0.013, m = (b + t) / 2;
    put(Bk, 'rubber', L([[b, -halfW * 0.62], [m - 0.01, -halfW * 0.98], [m + 0.012, -halfW], [t - 0.004, -halfW * 0.86], [t, -halfW * 0.5], [t + 0.002, 0], [t, halfW * 0.5], [t - 0.004, halfW * 0.86], [m + 0.012, halfW], [m - 0.01, halfW * 0.98], [b, halfW * 0.62]], 48));
    var nK = Math.round(tyreR * 118), mt = new T.Matrix4(), mr = new T.Matrix4();
    if (tread === 'street') {                                                                                          // a road tyre: shallow grooved blocks
      for (var si = 0; si < nK * 2; si++) { var sa = si / (nK * 2) * PI * 2; [-1, 1].forEach(function (sg) { var kb = new T.BoxGeometry(halfW * 0.5, 0.004, 0.024); kb.applyMatrix4(mt.makeRotationY(sg * 0.5)); kb.translate(sg * halfW * 0.36, t + 0.001, 0); kb.applyMatrix4(mr.makeRotationX(sa + (sg > 0 ? PI / nK : 0))); put(Bk, 'rubber', kb); }); }
      nK = 0;
    } else if (tread === 'slick') nK = 0;                                                                              // a slick: no tread at all
    for (var i = 0; i < nK; i++) {
      var a = i / nK * PI * 2, a2 = a + PI / nK;
      var kc = new T.BoxGeometry(halfW * 0.62, 0.015, 0.021); kc.translate(0, t + 0.0075, 0); kc.applyMatrix4(mr.makeRotationX(a)); put(Bk, 'rubber', kc);
      [-1, 1].forEach(function (sg) {
        var ks = new T.BoxGeometry(halfW * 0.42, 0.014, 0.019); ks.applyMatrix4(mt.makeRotationZ(-sg * 0.5)); ks.translate(sg * halfW * 0.78, t - 0.004, 0); ks.applyMatrix4(mr.makeRotationX(a2)); put(Bk, 'rubber', ks);
      });
    }
    put(Bk, 'alu', new T.CylinderGeometry(0.03, 0.03, 0.13, 18).rotateZ(PI / 2));                                   // hub
    [-1, 1].forEach(function (sg) { put(Bk, 'alu', new T.CylinderGeometry(0.046, 0.046, 0.006, 22).rotateZ(PI / 2).translate(sg * 0.04, 0, 0)); });
    put(Bk, 'steel', new T.CylinderGeometry(0.012, 0.012, 0.16, 10).rotateZ(PI / 2));
    if (cast) for (var c6 = 0; c6 < cast; c6++) {                                                                       // cast wheels: thick flat spokes
      var cg6 = new T.BoxGeometry(0.02, rimR - 0.05, 0.034); cg6.translate(0, 0.045 + (rimR - 0.05) / 2, 0); cg6.applyMatrix4(mr.makeRotationX(c6 / cast * PI * 2)); put(Bk, 'rim', cg6);
    }
    for (var s = 0; s < nSpk; s++) {                                                                                     // two-cross lacing
      var side = s % 2 ? 1 : -1, ah = s / nSpk * PI * 2, ar = ah + (s % 4 < 2 ? 0.6 : -0.6);
      put(Bk, 'spoke', tube(T, [side * 0.04, Math.cos(ah) * 0.042, Math.sin(ah) * 0.042], [side * 0.006, Math.cos(ar) * (rimR - 0.014), Math.sin(ar) * (rimR - 0.014)], 0.0019, 4));
    }
    if (disc) {                                                                                                        // a wave rotor on a black carrier
      var sh = new T.Shape(), nW = 24, ro = disc, ri = disc * 0.68;
      for (var k = 0; k <= nW * 4; k++) { var aa = k / (nW * 4) * PI * 2, rr = ro - 0.006 * (0.5 + 0.5 * Math.cos(aa * nW)); if (k === 0) sh.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr); else sh.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
      var hole = new T.Path(); hole.absarc(0, 0, ri, 0, PI * 2, true); sh.holes.push(hole);
      for (var h = 0; h < 14; h++) { var ha = h / 14 * PI * 2, hp = new T.Path(); hp.absarc(Math.cos(ha) * (ro + ri) / 2, Math.sin(ha) * (ro + ri) / 2, 0.0055, 0, PI * 2, true); sh.holes.push(hp); }
      var dg = new T.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false, curveSegments: 6 }); dg.rotateY(PI / 2); dg.translate(0.052, 0, 0); put(Bk, 'disc', dg);
      var cs = new T.Shape(); cs.absarc(0, 0, ri + 0.004, 0, PI * 2, false); var ch = new T.Path(); ch.absarc(0, 0, 0.032, 0, PI * 2, true); cs.holes.push(ch);
      var cg = new T.ExtrudeGeometry(cs, { depth: 0.006, bevelEnabled: false, curveSegments: 18 }); cg.rotateY(PI / 2); cg.translate(0.05, 0, 0); put(Bk, 'dark', cg);
    }
  }

  /* ===================================================================== the bodies ===================================================================== */
  function seatTaper(z) { return 1 - 0.3 * cl((-z - 0.1) / 0.5, 0, 1); }

  /* GREMLIN: a pocket e-moto. Black with lime, a round headlight, a low front fender on the fork lowers */
  function bodyGremlin(K) {
    var T = K.T, put = K.put, BC = K.BC, BS = K.BS, BF = K.BF, BH = K.BH, BT = K.BT, S = K.S, Af = K.Af, hb = K.AX(-S.headLen), i;
    K.chain([[0.035, 0.835, 0.245], [0.06, 0.765, 0.06], [0.07, 0.72, -0.14], [0.065, 0.735, -0.56]], 0.016, 'frame', true);
    K.chain([[0.03, hb[1] + 0.012, hb[2] + 0.008], [0.082, 0.52, 0.262], [0.086, 0.30, 0.225], [0.086, 0.222, 0.04], [0.086, 0.25, -0.12], [0.086, 0.40, -0.168], [0.072, 0.72, -0.14]], 0.017, 'frame', true);
    K.chain([[0.084, 0.42, -0.168], [0.068, 0.728, -0.47]], 0.012, 'frame', true);
    [-1, 1].forEach(function (sg) { put(BC, 'frame', K.ext([[0.27, 0.5], [0.265, 0.3], [0.2, 0.26], [0.13, 0.38]], 0.008).translate(sg * 0.092, 0, 0)); });
    [-1, 1].forEach(function (sg) { put(BC, 'frame', K.box(0.016, 0.13, 0.09, sg * 0.1, S.piv[0], S.piv[1])); });
    // the battery in its cradle, finned
    put(BC, 'dark', K.ext([[0.205, 0.63], [0.215, 0.33], [0.14, 0.275], [-0.10, 0.275], [-0.15, 0.40], [-0.12, 0.645]], 0.172, 0.008));
    for (i = 0; i < 7; i++) [-1, 1].forEach(function (sg) { put(BC, 'alu', K.box(0.005, 0.01, 0.2, sg * 0.087, 0.36 + i * 0.034, 0.04)); });
    put(BC, 'alu', K.box(0.17, 0.007, 0.36, 0, 0.212, 0.02));
    put(BC, 'alu', K.box(0.17, 0.007, 0.11, 0, 0.25, 0.235, -0.75, 0, 0));
    // the tank cover, the shrouds with a lime flash, the seat and the tail
    put(BC, 'plastic', K.ext([[0.215, 0.838], [0.172, 0.70], [0.08, 0.648], [-0.10, 0.66], [-0.14, 0.75], [-0.02, 0.792], [0.12, 0.828]], 0.235, 0.012, function (z) { return 0.8 + 0.2 * cl((z + 0.12) / 0.34, 0, 1); }));
    var shX = function (z) { return 0.125 + 0.035 * cl((z - 0.05) / 0.28, 0, 1); };
    K.panel(BC, 'plastic', [[0.325, 0.845], [0.285, 0.60], [0.17, 0.50], [0.05, 0.52], [0.08, 0.625], [0.18, 0.745], [0.245, 0.825]], 0.014, shX);
    K.panel(BC, 'accent', [[0.30, 0.735], [0.262, 0.625], [0.15, 0.558], [0.13, 0.598], [0.22, 0.655], [0.272, 0.74]], 0.004, function (z) { return shX(z) + 0.0085; });
    for (i = 0; i < 3; i++) K.panel(BC, 'trim', [[0.19 + i * 0.035, 0.80 - i * 0.03], [0.17 + i * 0.035, 0.77 - i * 0.03], [0.162 + i * 0.035, 0.775 - i * 0.03], [0.182 + i * 0.035, 0.805 - i * 0.03]], 0.004, function (z) { return shX(z) + 0.0085; }, 0);
    put(BC, 'seat', K.ext([[0.10, 0.792], [0.045, 0.752], [-0.12, 0.733], [-0.50, 0.738], [-0.555, 0.758], [-0.49, 0.773], [-0.14, 0.779], [0.02, 0.796]], 0.21, 0.012, seatTaper));
    var taT = function (z) { return z > -0.14 ? 1 : 1 - 0.7 * cl((-0.14 - z) / 0.78, 0, 1); };
    put(BC, 'plastic', K.ext([[-0.07, 0.726], [-0.17, 0.632], [-0.34, 0.646], [-0.62, 0.706], [-0.88, 0.784], [S.tail[0], S.tail[1]], [-0.888, 0.817], [-0.56, 0.765], [-0.14, 0.756]], 0.25, 0.01, taT));
    put(BC, 'accent', K.ext([[-0.2, 0.705], [-0.86, 0.793], [-0.858, 0.782], [-0.22, 0.692]], 0.258, 0, taT));
    put(BT, 'tail', K.box(0.07, 0.014, 0.05, 0, 0.766, -0.84, 0.3, 0, 0));
    // the round headlight on two brackets, with a small smoked fly screen
    var hl = K.P3(0.60, 0.115);
    put(BS, 'trim', new T.CylinderGeometry(0.078, 0.07, 0.075, 26).rotateX(PI / 2).translate(0, hl[1], hl[2] - 0.01));
    put(BS, 'alu', new T.TorusGeometry(0.066, 0.006, 6, 28).translate(0, hl[1], hl[2] + 0.028));
    put(BH, 'head', new T.CircleGeometry(0.063, 28).translate(0, hl[1], hl[2] + 0.029));
    put(BS, 'lens', K.box(0.15, 0.085, 0.004, 0, hl[1] + 0.105, hl[2] - 0.012, -0.32, 0, 0));
    [-1, 1].forEach(function (sg) { put(BS, 'dark', K.box(0.012, 0.03, 0.1, sg * 0.062, hl[1], hl[2] - 0.08)); });
    K.frontFender('low');
    // the logo on the tank sides, a race number on the tail if you have one
    var lg = K.label(K.logo('GREMLIN'), 0.14, 0.032, { col: K.lcol('#9bd41e'), skew: -0.25 });
    if (K.o.num) { var gn = K.label(K.o.num, 0.075, 0.05, { col: K.ncol('#9bd41e'), wt: 900 }); [-1, 1].forEach(function (sg) { K.stick(K.C, gn, sg * 0.0975, 0.703, -0.42, sg * (PI / 2 + 0.112)); }); }
    [-1, 1].forEach(function (sg) { K.stick(K.C, lg, sg * 0.1075, 0.748, 0.03, sg * (PI / 2 + 0.06)); });
  }

  /* HAVOC LT: a light trail e-moto. Red over a silver steel trellis, a gold fork, an LED headlight plate */
  function bodyHavoc(K) {
    var T = K.T, put = K.put, BC = K.BC, BS = K.BS, BH = K.BH, BT = K.BT, S = K.S, i;
    var N = { T1: [0.045, 0.955, 0.252], T2: [0.098, 0.905, 0.04], T3: [0.1, 0.845, -0.16], B1: [0.04, 0.83, 0.335], B2: [0.102, 0.66, 0.272], B3: [0.105, 0.44, 0.235], B4: [0.105, 0.3, 0.14], B5: [0.105, 0.29, -0.05], B6: [0.105, 0.4, -0.1], M1: [0.103, 0.64, -0.13] };
    [['T1', 'T2'], ['T2', 'T3'], ['B1', 'B2'], ['B2', 'B3'], ['B3', 'B4'], ['B4', 'B5'], ['B5', 'B6'], ['B6', 'M1'], ['M1', 'T3'], ['T2', 'B2'], ['T2', 'B3'], ['T2', 'M1'], ['B3', 'B5']].forEach(function (e) { K.chain([N[e[0]], N[e[1]]], 0.0135, 'frame', true); });
    Object.keys(N).forEach(function (k) { if (k !== 'T1' && k !== 'B1') [-1, 1].forEach(function (sg) { put(BC, 'frame', new T.SphereGeometry(0.017, 10, 6).translate(sg * N[k][0], N[k][1], N[k][2])); }); });
    K.chain([[0.1, 0.845, -0.16], [0.08, 0.832, -0.62]], 0.013, 'frame', true);
    K.chain([[0.103, 0.64, -0.13], [0.078, 0.818, -0.52]], 0.011, 'frame', true);
    [-1, 1].forEach(function (sg) { put(BC, 'frame', K.box(0.016, 0.16, 0.1, sg * 0.112, S.piv[0], S.piv[1])); put(BC, 'frame', K.ext([[0.33, 0.95], [0.3, 0.72], [0.22, 0.8], [0.24, 0.93]], 0.008).translate(sg * 0.05, 0, 0)); });
    // the battery: finned case between the rails, skid plate under the motor
    put(BC, 'dark', K.ext([[0.225, 0.80], [0.215, 0.42], [0.12, 0.32], [-0.08, 0.32], [-0.11, 0.40], [-0.09, 0.80]], 0.17, 0.01));
    for (i = 0; i < 7; i++) [-1, 1].forEach(function (sg) { put(BC, 'alu', K.box(0.005, 0.012, 0.24, sg * 0.087, 0.43 + i * 0.05, 0.065)); });
    put(BC, 'alu', K.box(0.17, 0.007, 0.36, 0, 0.268, 0.04)); put(BC, 'alu', K.box(0.17, 0.007, 0.12, 0, 0.31, 0.26, -0.8, 0, 0));
    // tank cover, shrouds with vents, black side covers, the seat, the rear fender
    put(BC, 'plastic', K.ext([[0.24, 0.958], [0.21, 0.845], [0.10, 0.805], [-0.11, 0.815], [-0.155, 0.878], [0.0, 0.918], [0.14, 0.948]], 0.19, 0.012, function (z) { return 0.82 + 0.18 * cl((z + 0.12) / 0.34, 0, 1); }));
    var shX = function (z) { return 0.13 + 0.045 * cl((z - 0.08) / 0.3, 0, 1); };
    K.panel(BC, 'plastic', [[0.385, 0.975], [0.345, 0.745], [0.245, 0.618], [0.10, 0.64], [0.07, 0.72], [0.14, 0.80], [0.24, 0.90], [0.31, 0.962]], 0.014, shX);
    K.panel(BC, 'accent', [[0.27, 0.665], [0.235, 0.605], [0.12, 0.585], [0.075, 0.625], [0.10, 0.655]], 0.006, function (z) { return shX(z) + 0.002; }, 0.002);
    for (i = 0; i < 4; i++) K.panel(BC, 'accent', [[0.33 - i * 0.03, 0.74 + i * 0.006], [0.3 - i * 0.03, 0.69], [0.292 - i * 0.03, 0.692], [0.322 - i * 0.03, 0.745 + i * 0.006]], 0.004, function (z) { return shX(z) + 0.0085; }, 0);
    K.panel(BC, 'accent', [[-0.10, 0.875], [-0.125, 0.62], [-0.30, 0.60], [-0.44, 0.72], [-0.42, 0.87]], 0.012, function () { return 0.118; });
    put(BC, 'seat', K.ext([[0.165, 0.905], [0.10, 0.868], [-0.20, 0.858], [-0.62, 0.864], [-0.668, 0.884], [-0.60, 0.9], [-0.20, 0.904], [0.06, 0.915]], 0.235, 0.012, seatTaper));
    var taT = function (z) { return z > -0.45 ? 1 : 1 - 0.6 * cl((-0.45 - z) / 0.58, 0, 1); };
    put(BC, 'plastic', K.ext([[-0.40, 0.872], [-0.52, 0.80], [-0.80, 0.792], [-1.0, 0.786], [S.tail[0], S.tail[1]], [-1.012, 0.81], [-0.80, 0.826], [-0.62, 0.874]], 0.2, 0.008, taT));
    put(BC, 'accent', K.ext([[-0.45, 0.85], [-0.98, 0.802], [-0.98, 0.795], [-0.46, 0.84]], 0.204, 0, taT));
    put(BT, 'tail', K.box(0.06, 0.012, 0.04, 0, 0.778, -0.93, 0.25, 0, 0));
    // the headlight plate: black, with a wide LED bar and two daytime strips
    var pT = function (z, y) { var t = (y - K.Af[1]) * K.u[1] + (z - K.Af[2]) * K.u[2]; return 0.55 + 0.45 * cl((t - 0.53) / 0.2, 0, 1); };
    put(BS, 'trim', K.ext([K.F2(0.53, 0.066), K.F2(0.53, 0.08), K.F2(0.82, 0.094), K.F2(0.82, 0.08)], 0.23, 0.004, pT));
    var hp = K.P3(0.69, 0.089);
    put(BS, 'dark', K.box(0.15, 0.065, 0.008, 0, hp[1], hp[2], -S.rake, 0, 0));
    put(BH, 'head', K.box(0.125, 0.038, 0.006, 0, hp[1], hp[2] + 0.004, -S.rake, 0, 0));
    [-1, 1].forEach(function (sg) { var q = K.P3(0.6, 0.083); put(BH, 'head', K.box(0.05, 0.008, 0.005, sg * 0.055, q[1], q[2] + 0.004, -S.rake, 0, sg * 0.35)); });
    // the front fender hangs from the bottom clamp, high over the tyre
    K.frontFender('high');
    var lg = K.label(K.logo(S.logoTxt || 'HAVOC'), 0.2, 0.06, { col: K.lcol('#f4f5f7'), stroke: '#141518', skew: -0.22 });
    [-1, 1].forEach(function (sg) { K.stick(K.C, lg, sg * (shX(0.23) + 0.0105), 0.81, 0.23, sg * (PI / 2 + Math.atan(0.15)), 0.12 * sg); });
    var lt = K.o.num ? K.label(K.o.num, 0.11, 0.09, { col: K.ncol('#f4f5f7'), wt: 900 }) : K.label(S.badge || 'LT', 0.06, 0.04, { col: '#f4f5f7', skew: -0.22 });
    [-1, 1].forEach(function (sg) { K.stick(K.C, lt, sg * 0.1255, 0.75, -0.27, sg * PI / 2); });
  }

  /* TEMPEST MX: a full-size e-MX. White plastics, electric blue, a twin-spar frame, a number plate and a high fender */
  function bodyTempest(K) {
    var T = K.T, put = K.put, BC = K.BC, BS = K.BS, BH = K.BH, BT = K.BT, S = K.S, i;
    K.panel(BC, 'frame', [[0.385, 1.075], [0.33, 1.05], [0.12, 0.93], [-0.06, 0.83], [-0.15, 0.68], [-0.195, 0.50], [-0.205, 0.37], [-0.095, 0.36], [-0.075, 0.49], [-0.04, 0.62], [0.04, 0.745], [0.18, 0.845], [0.34, 0.925], [0.39, 0.95]], 0.034, function () { return 0.1; }, 0.006);
    put(BC, 'frame', K.box(0.2, 0.12, 0.08, 0, 1.0, 0.33));
    [-1, 1].forEach(function (sg) { put(BC, 'frame', K.ext([[0.36, 0.95], [0.3, 0.62], [0.2, 0.5], [0.16, 0.56], [0.24, 0.66], [0.28, 0.92]], 0.012).translate(sg * 0.07, 0, 0)); });
    K.chain([[0.085, 0.83, -0.06], [0.075, 0.935, -0.88]], 0.014, 'sub', true);
    K.chain([[0.09, 0.56, -0.18], [0.075, 0.918, -0.74]], 0.012, 'sub', true);
    put(BC, 'dark', K.ext([[0.305, 0.925], [0.245, 0.62], [0.165, 0.47], [-0.05, 0.465], [-0.09, 0.58], [-0.06, 0.81], [0.08, 0.905]], 0.15, 0.01));
    for (i = 0; i < 8; i++) [-1, 1].forEach(function (sg) { put(BC, 'alu', K.box(0.005, 0.012, 0.2, sg * 0.077, 0.5 + i * 0.05, 0.1 - i * 0.012)); });
    put(BC, 'alu', K.box(0.17, 0.008, 0.42, 0, 0.345, 0.08)); put(BC, 'alu', K.box(0.17, 0.008, 0.12, 0, 0.39, 0.33, -0.85, 0, 0));
    // tank cover, big shrouds with a blue flash, number side panels, the seat and the rear fender
    put(BC, 'plastic', K.ext([[0.30, 1.065], [0.268, 0.955], [0.12, 0.925], [-0.15, 0.935], [-0.195, 0.99], [0.0, 1.025], [0.18, 1.055]], 0.2, 0.012, function (z) { return 0.82 + 0.18 * cl((z + 0.12) / 0.36, 0, 1); }));
    var shX = function (z) { return 0.132 + 0.062 * cl((z - 0.08) / 0.34, 0, 1); };
    K.panel(BC, 'plastic', [[0.445, 1.075], [0.425, 0.85], [0.33, 0.66], [0.185, 0.585], [0.06, 0.625], [0.10, 0.80], [0.22, 0.96], [0.33, 1.055]], 0.015, shX);
    K.panel(BC, 'accent', [[0.41, 0.865], [0.34, 0.715], [0.205, 0.64], [0.17, 0.68], [0.29, 0.75], [0.37, 0.875]], 0.004, function (z) { return shX(z) + 0.0095; });
    K.panel(BC, 'trim', [[0.31, 0.66], [0.2, 0.6], [0.085, 0.63], [0.1, 0.66], [0.2, 0.635]], 0.004, function (z) { return shX(z) + 0.0095; }, 0);
    K.panel(BC, 'plastic', [[-0.27, 0.955], [-0.285, 0.665], [-0.50, 0.645], [-0.645, 0.79], [-0.625, 0.955]], 0.012, function () { return 0.128; });
    put(BC, 'seat', K.ext([[0.245, 1.005], [0.18, 0.974], [-0.20, 0.962], [-0.80, 0.972], [-0.845, 0.992], [-0.77, 1.008], [-0.20, 1.01], [0.10, 1.024]], 0.245, 0.012, seatTaper));
    put(BC, 'accent', K.ext([[0.0, 1.016], [-0.78, 1.006], [-0.78, 1.0], [0.0, 1.011]], 0.249, 0, seatTaper));
    var taT = function (z) { return z > -0.62 ? 1 : 1 - 0.55 * cl((-0.62 - z) / 0.53, 0, 1); };
    put(BC, 'plastic', K.ext([[-0.62, 0.958], [-0.75, 0.918], [-1.0, 0.905], [S.tail[0], S.tail[1]], [-1.13, 0.925], [-0.86, 0.938], [-0.70, 0.975]], 0.215, 0.008, taT));
    put(BT, 'tail', K.box(0.055, 0.012, 0.035, 0, 0.896, -1.06, 0.15, 0, 0));
    // the front number plate with a small LED, and the high fender under the bottom clamp
    var pT = function (z, y) { var t = (y - K.Af[1]) * K.u[1] + (z - K.Af[2]) * K.u[2]; return 0.6 + 0.4 * cl((t - 0.63) / 0.22, 0, 1); };
    put(BS, 'plastic', K.ext([K.F2(0.63, 0.072), K.F2(0.63, 0.086), K.F2(0.94, 0.1), K.F2(0.94, 0.086)], 0.25, 0.004, pT));
    var lp = K.P3(0.69, 0.092);
    put(BS, 'dark', K.box(0.1, 0.03, 0.008, 0, lp[1], lp[2], -S.rake, 0, 0)); put(BH, 'head', K.box(0.085, 0.017, 0.005, 0, lp[1], lp[2] + 0.004, -S.rake, 0, 0));
    K.frontFender('high');
    var np = K.P3(0.81, 0.1), nm = K.label(K.o.num || S.numTxt || '77', 0.15, 0.13, { col: K.ncol(S.numCol || '#1f6fff'), wt: 900 });
    var m = new T.Mesh(nm.geo, nm.mat); m.position.set(0, np[1] - K.A[1], np[2] - K.A[2]); m.rotation.x = -S.rake; K.St.add(m);
    var n2 = K.label(K.o.num || S.numTxt || '77', 0.13, 0.11, { col: K.ncol(S.numCol || '#1f6fff'), wt: 900 });
    [-1, 1].forEach(function (sg) { K.stick(K.C, n2, sg * 0.1355, 0.84, -0.44, sg * PI / 2); });
    var lg = K.label(K.logo(S.logoTxt || 'TEMPEST'), 0.2, 0.05, { col: K.lcol('#1f6fff'), stroke: '#ffffff', skew: -0.2 });
    [-1, 1].forEach(function (sg) { K.stick(K.C, lg, sg * (shX(0.31) + 0.0105), 0.905, 0.31, sg * (PI / 2 + Math.atan(0.18)), 0.26 * sg); });
  }

  /* ===================================================================== the specs ===================================================================== */
  var D2R = PI / 180;
  /* CRUZ: an e-moped. Low steel frame, a cream battery case in the frame, a long brown bench seat, fat 18-inch tyres, a round headlight */
  function bodyMoped(K) {
    var T = K.T, put = K.put, BC = K.BC, BS = K.BS, BH = K.BH, BT = K.BT, S = K.S;
    K.chain([[0.05, 0.95, 0.27], [0.06, 0.88, 0.05], [0.06, 0.86, -0.56]], 0.016, 'frame', true);                    // the backbone, under the seat to the tail
    K.chain([[0.045, 0.83, 0.33], [0.06, 0.42, 0.25], [0.07, 0.3, 0.05], [0.08, 0.38, -0.1]], 0.017, 'frame', true);    // the down tube round the battery to the pivot
    K.chain([[0.06, 0.86, -0.42], [0.08, 0.42, -0.11]], 0.013, 'frame', true);                                          // seat stays
    put(BC, 'plastic', K.ext([[0.29, 0.86], [0.33, 0.74], [0.22, 0.42], [0.06, 0.35], [-0.05, 0.41], [-0.05, 0.83], [0.03, 0.87]], 0.2, 0.025));
    K.panel(BC, 'accent', [[0.31, 0.7], [0.27, 0.6], [-0.045, 0.6], [-0.045, 0.7]], 0.004, function () { return 0.1025; }, 0);
    put(BC, 'dark', K.ext([[0.07, 0.872], [-0.74, 0.872], [-0.74, 0.845], [0.07, 0.845]], 0.2, 0.004));
    put(BC, 'seat', K.ext([[0.1, 0.905], [0.05, 0.868], [-0.74, 0.868], [-0.8, 0.9], [-0.74, 0.94], [0.03, 0.945]], 0.27, 0.03));
    put(BC, 'plastic', K.ext(arc(S.zr, S.rr, S.rr + 0.055, S.rr + 0.07, 0.95, 2.55, 16), S.twR * 2 + 0.05, 0.004));          // the rear fender
    put(BT, 'tail', K.box(0.11, 0.035, 0.02, 0, 0.83, -0.81));
    var hp = K.P3(0.74, 0.11);                                                                                           // a round headlight on the fork
    put(BS, 'trim', new T.CylinderGeometry(0.088, 0.078, 0.08, 22).rotateX(PI / 2 - S.rake).translate(0, hp[1], hp[2]));
    put(BS, 'alu', new T.TorusGeometry(0.084, 0.009, 6, 22).rotateX(-S.rake).translate(0, hp[1] + Math.sin(S.rake) * 0.04, hp[2] + Math.cos(S.rake) * 0.04));
    put(BH, 'head', new T.CircleGeometry(0.074, 22).rotateX(-S.rake).translate(0, hp[1] + Math.sin(S.rake) * 0.042, hp[2] + Math.cos(S.rake) * 0.042));
    K.frontFender('low');
    var lg = K.label(K.logo(S.logoTxt || 'CRUZ'), 0.2, 0.06, { col: K.lcol('#c9452f'), wt: 900, skew: -0.1 });
    [-1, 1].forEach(function (sg) { K.stick(K.C, lg, sg * 0.1035, 0.76, 0.12, sg * PI / 2, 0); });
    if (K.o.num) { var n = K.label(K.o.num, 0.1, 0.08, { col: K.ncol('#1a1c20'), wt: 900 }); [-1, 1].forEach(function (sg) { K.stick(K.C, n, sg * 0.1035, 0.5, 0.05, sg * PI / 2, 0); }); }
  }

  /* ARC: a naked electric street bike. Twin aluminium spars, a sculpted tank over a finned battery, a short seat, an upswept tail */
  function bodyStreet(K) {
    var T = K.T, put = K.put, BC = K.BC, BS = K.BS, BH = K.BH, BT = K.BT, S = K.S, i;
    K.chain([[0.07, 0.95, 0.42], [0.125, 0.8, 0.15], [0.125, 0.6, -0.08], [0.11, 0.5, -0.17]], 0.024, 'frame', true);    // the spars
    K.chain([[0.06, 0.78, 0.42], [0.09, 0.45, 0.26]], 0.017, 'frame', true);
    K.chain([[0.1, 0.82, -0.12], [0.07, 0.96, -0.86]], 0.012, 'sub', true); K.chain([[0.1, 0.6, -0.16], [0.07, 0.93, -0.7]], 0.011, 'sub', true);
    put(BC, 'dark', K.ext([[0.36, 0.76], [0.33, 0.42], [0.18, 0.3], [-0.1, 0.3], [-0.16, 0.42], [-0.12, 0.76]], 0.24, 0.015));
    for (i = 0; i < 6; i++) [-1, 1].forEach(function (sg) { put(BC, 'alu', K.box(0.005, 0.016, 0.38, sg * 0.121, 0.37 + i * 0.062, 0.1)); });
    var tT = function (z) { return 0.72 + 0.28 * cl((z + 0.14) / 0.42, 0, 1); };
    put(BC, 'plastic', K.ext([[0.43, 0.98], [0.36, 1.06], [0.12, 1.1], [-0.1, 1.045], [-0.15, 0.97], [0.0, 0.84], [0.32, 0.82]], 0.3, 0.025, tT));
    K.panel(BC, 'accent', [[0.42, 0.95], [0.38, 0.82], [0.18, 0.75], [0.1, 0.8], [0.25, 0.92]], 0.012, function () { return 0.155; });
    put(BC, 'seat', K.ext([[-0.1, 1.0], [-0.14, 0.95], [-0.5, 0.965], [-0.56, 1.0], [-0.5, 1.025], [-0.14, 1.035]], 0.26, 0.015, seatTaper));
    var taT = function (z) { return 1 - 0.55 * cl((-z - 0.5) / 0.5, 0, 1); };
    put(BC, 'plastic', K.ext([[-0.46, 1.0], [-0.52, 0.92], [-0.78, 0.94], [-1.0, 1.0], [-0.985, 1.03], [-0.7, 1.05], [-0.52, 1.05]], 0.2, 0.01, taT));
    put(BC, 'accent', K.ext([[-0.55, 0.935], [-0.97, 0.995], [-0.97, 0.985], [-0.55, 0.925]], 0.205, 0, taT));
    put(BT, 'tail', K.box(0.07, 0.022, 0.03, 0, 1.0, -0.995, 0.3, 0, 0));
    var hp = K.P3(0.8, 0.115);                                                                                           // a compact LED headlight with a flyscreen
    put(BS, 'trim', K.box(0.17, 0.11, 0.08, 0, hp[1], hp[2], -S.rake, 0, 0));
    put(BH, 'head', K.box(0.14, 0.035, 0.006, 0, hp[1] + 0.015, hp[2] + 0.043, -S.rake, 0, 0));
    [-1, 1].forEach(function (sg) { put(BH, 'head', K.box(0.05, 0.008, 0.006, sg * 0.05, hp[1] - 0.032, hp[2] + 0.043, -S.rake, 0, sg * 0.3)); });
    put(BS, 'plastic', K.box(0.16, 0.13, 0.006, 0, hp[1] + 0.1, hp[2] - 0.015, -S.rake - 0.45, 0, 0));
    K.frontFender('low');
    var lg = K.label(K.logo(S.logoTxt || 'ARC'), 0.15, 0.05, { col: K.lcol('#2ce0c8'), wt: 900, skew: -0.2 });
    [-1, 1].forEach(function (sg) { K.stick(K.C, lg, sg * 0.168, 0.9, 0.27, sg * PI / 2, 0.18 * sg); });
    if (K.o.num) { var n = K.label(K.o.num, 0.08, 0.06, { col: K.ncol('#f4f5f7'), wt: 900 }); [-1, 1].forEach(function (sg) { K.stick(K.C, n, sg * 0.1, 0.97, -0.8, sg * PI / 2, 0); }); }
  }

  var SPECS = {
    gremlin: {
      id: 'gremlin', name: 'Gremlin', cls: 'Mini e-moto', price: 0, tag: 'Pocket-size e-moto. Light, twitchy and easy to loop. Your starter.',
      zr: -0.55, zf: 0.55, rr: 0.235, rf: 0.245, rimR: 0.1524, rimF: 0.1778, twR: 0.05, twF: 0.036, discF: 0.11, discR: 0.095,
      rake: 25 * D2R, foff: 0.02, hY: 0.875, headLen: 0.17, travF: 0.14, sagF: 0.035, travR: 0.12, sagR: 0.036,
      piv: [0.36, -0.13], mot: [0.33, -0.04, 0.088, 0.16], spr: [0.042, 0.105], chainX: -0.097,
      arm: { x: 0.074, w: 0.03, h: 0.056, at: 0.24, mat: 'frame' }, shock: { top: [0.64, -0.155], at: 0.32, up: 0.04, r: 0.02, res: false, coils: 8 },
      peg: [0.165, 0.33, -0.065], fork: { fx: 0.073, ro: 0.026, ri: 0.018, out: 0.36, st: 0.55, lug: 0.05, guard: 0 },
      bar: { y: 0.972, z: 0.21, h: 0.37, cross: false }, tail: [-0.915, 0.80], ffHigh: [-0.08, 0.3, 0.12, 0.07],
      col: { plastic: 0x17191c, accent: 0x9bd41e, trim: 0x23262b, frame: 0x2b2f35, rim: 0x1a1b1e, fork: 0x1d1f23, spring: 0x9bd41e, seat: 0x0c0d0f, caliper: 0x9bd41e },
      ph: { m: 128, wf: 0.44, h: 0.82, muF: 8, muR: 11, fnF: 2.2, fnR: 2.1, zc: 0.3, zr: 0.6, progF: 0.7, progR: 0.5, as: 0.6, dive: 1.15 },
      wh: { lift: 1, thr: 1, tip: 1, grav: 1, damp: 1, pop: 1 },
      rider: { sy: 0.78, sz: -0.04, lean: 0.6, roofY: 1.52 },
      car: { kmh: 72, vb: 9, vmax: 20, pw: 0.2, fm: 0.9, ms: 0.14, cam: 0.74, kw: 6, kg: 48 },
      body: bodyGremlin
    },
    havoc: {
      id: 'havoc', name: 'Havoc LT', cls: 'Light trail e-moto', price: 2500, tag: 'Light trail e-moto on 19-inch wheels. More pull, 200 mm of travel, a steel trellis frame.',
      zr: -0.63, zf: 0.63, rr: 0.311, rf: 0.311, rimR: 0.2413, rimF: 0.2413, twR: 0.042, twF: 0.036, discF: 0.11, discR: 0.1015,
      rake: 25.5 * D2R, foff: 0.022, hY: 0.975, headLen: 0.17, travF: 0.2, sagF: 0.05, travR: 0.21, sagR: 0.065,
      piv: [0.4, -0.1], mot: [0.37, 0.0, 0.08, 0.15], spr: [0.045, 0.12], chainX: -0.103,
      arm: { x: 0.082, w: 0.034, h: 0.064, at: 0.22, mat: 'sub' }, shock: { top: [0.78, -0.17], at: 0.36, up: 0.05, r: 0.022, res: true, coils: 9 },
      peg: [0.175, 0.36, -0.05], fork: { fx: 0.08, ro: 0.028, ri: 0.02, out: 0.45, st: 0.52, lug: 0.055, guard: 0.2 },
      bar: { y: 1.075, z: 0.3, h: 0.39, cross: false }, tail: [-1.03, 0.79], ffHigh: [-0.1, 0.36, 0.145, 0.085],
      col: { plastic: 0xc8102e, accent: 0x15171a, trim: 0x1a1c20, frame: 0xb4bac2, frameM: 0.75, frameR: 0.3, sub: 0xb4bac2, rim: 0x141518, fork: 0xc9a227, spring: 0xf2c200, seat: 0x0d0e10, caliper: 0xc9a227 },
      ph: { m: 136, wf: 0.45, h: 0.92, muF: 10, muR: 14, fnF: 1.85, fnR: 1.9, zc: 0.28, zr: 0.58, progF: 0.8, progR: 0.6, as: 0.55, dive: 1.15 },
      wh: { lift: 1.08, thr: 1.15, tip: 1.0, grav: 1.0, damp: 1.0, pop: 1.1 },
      rider: { sy: 0.875, sz: 0.0, lean: 0.55, roofY: 1.65 },
      car: { kmh: 77, vb: 11, vmax: 21.5, pw: 0.3, fm: 0.95, ms: 0.15, cam: 0.8, kw: 11, kg: 56 },
      body: bodyHavoc
    },
    tempest: {
      id: 'tempest', name: 'Tempest MX', cls: 'Electric motocross bike', price: 7500, tag: 'Full-size electric motocross bike. 30 kW, 310 mm of fork travel, 21/18 wheels. Heavy and fast.',
      zr: -0.735, zf: 0.735, rr: 0.339, rf: 0.347, rimR: 0.2286, rimF: 0.2667, twR: 0.055, twF: 0.04, discF: 0.13, discR: 0.11,
      rake: 26.5 * D2R, foff: 0.022, hY: 1.075, headLen: 0.15, travF: 0.31, sagF: 0.078, travR: 0.3, sagR: 0.1,
      piv: [0.46, -0.13], mot: [0.44, 0.04, 0.085, 0.17], spr: [0.048, 0.13], chainX: -0.118,
      arm: { x: 0.09, w: 0.04, h: 0.075, at: 0.2, mat: 'sub' }, shock: { top: [0.86, -0.2], at: 0.33, up: 0.06, r: 0.025, res: true, coils: 9 },
      peg: [0.185, 0.42, -0.08], fork: { fx: 0.088, ro: 0.03, ri: 0.024, out: 0.5, st: 0.56, lug: 0.06, guard: 0.24 },
      bar: { y: 1.2, z: 0.37, h: 0.41, cross: true }, tail: [-1.15, 0.9], ffHigh: [-0.1, 0.46, 0.16, 0.09],
      col: { plastic: 0xeef0f3, accent: 0x1f6fff, trim: 0x1a1c20, frame: 0x30353c, frameM: 0.6, sub: 0xb7bcc3, rim: 0x1c4fbf, fork: 0x2b2f36, spring: 0x1f6fff, seat: 0x10182a, caliper: 0x1f6fff },
      ph: { m: 198, wf: 0.46, h: 1.0, muF: 14, muR: 20, fnF: 1.65, fnR: 1.55, zc: 0.28, zr: 0.6, progF: 1.0, progR: 0.8, as: 0.5, dive: 1.15 },
      wh: { lift: 1.12, thr: 1.3, tip: 0.85, grav: 0.9, damp: 0.92, pop: 1.2 },
      rider: { sy: 0.99, sz: 0.12, lean: 0.5, roofY: 1.75 },
      car: { kmh: 108, vb: 15, vmax: 30, pw: 0.55, fm: 1.0, ms: 0.21, cam: 0.88, kw: 30, kg: 118 },
      body: bodyTempest
    }
  };

  /* where the rear fender's tip touches the road, rotating about the rear axle: the fender scrape */
  // v91: five more, one for each popular kind of e-moto (original designs). The derived ones reuse a body at another size (k) or set-up
  function derive(base, over) {
    var B = SPECS[base], S = {}, k;
    for (k in B) S[k] = Array.isArray(B[k]) ? B[k].slice() : (B[k] && typeof B[k] === 'object') ? Object.assign({}, B[k]) : B[k];
    for (k in over) S[k] = (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && S[k] && typeof S[k] === 'object' && !Array.isArray(S[k])) ? Object.assign(S[k], over[k]) : over[k];
    return S;
  }
  SPECS.sprout = derive('havoc', { id: 'sprout', name: 'Sprout', cls: 'Youth mini e-moto', price: 1000, k: 0.72, logoTxt: 'SPROUT', badge: 'JR',
    tag: 'A youth mini e-moto: small, light and slow, and the easiest wheelies in the game.',
    col: { plastic: 0x9bd41e, accent: 0xf4f5f7, trim: 0x1a1c20, frame: 0xf4f5f7, sub: 0xf4f5f7, rim: 0x1a1c20, fork: 0x1a1c20, spring: 0xff5a1f, seat: 0x15171a, caliper: 0x9bd41e },
    ph: { m: 96 }, wh: { lift: 1.3, thr: 1.25, tip: 0.88, grav: 0.95, damp: 1.15, pop: 1.25 },
    car: { kmh: 48, vb: 7, vmax: 13.4, pw: 0.2, fm: 1.0, ms: 0.11, cam: 0.72, kw: 3, kg: 38 } });
  SPECS.cruz = derive('havoc', { id: 'cruz', name: 'Cruz', cls: 'E-moped', price: 2000, logoTxt: 'CRUZ', body: bodyMoped,
    tag: 'An e-moped on fat 18-inch tyres: a long bench seat, a round headlight, an upright ride. Easy going.',
    zr: -0.6, zf: 0.6, rr: 0.325, rf: 0.325, rimR: 0.2286, rimF: 0.2286, twR: 0.085, twF: 0.085, discF: 0.1, discR: 0.095, rake: 25 * D2R, hY: 1.0, headLen: 0.16,
    travF: 0.14, sagF: 0.035, travR: 0.1, sagR: 0.03, peg: [0.17, 0.34, 0.02], bar: { y: 1.1, z: 0.28, h: 0.34, cross: true }, tail: [-0.95, 0.66], tyre: 'street', ffStock: 'low',
    col: { plastic: 0xe8dcc0, accent: 0xc9452f, trim: 0x1a1c20, frame: 0x22262b, frameM: 0.4, sub: 0x22262b, rim: 0x15171a, fork: 0x22262b, spring: 0xc9452f, seat: 0x5a3a24, caliper: 0x1a1c20 },
    ph: { m: 138, fnF: 1.6, fnR: 1.7 }, wh: { lift: 0.95, thr: 1.0, tip: 1.0, grav: 1.05, damp: 1.0, pop: 1.0 }, rider: { sy: 0.86, sz: -0.12, lean: 0.15, roofY: 1.66 },
    car: { kmh: 62, vb: 9, vmax: 17.2, pw: 0.24, fm: 1.0, ms: 0.12, cam: 0.78, kw: 6, kg: 58 } });
  SPECS.ridge = derive('havoc', { id: 'ridge', name: 'Ridge X', cls: 'Full-size trail e-moto', price: 5500, k: 1.14, logoTxt: 'RIDGE', badge: 'X',
    tag: 'A full-size trail e-moto: the light-trail layout grown up, with more power, more travel and more weight.',
    col: { plastic: 0x2b2f35, accent: 0xff7a1a, trim: 0x15171a, frame: 0x6d737b, sub: 0x6d737b, rim: 0x15171a, fork: 0x15171a, spring: 0xff7a1a, seat: 0x15171a, caliper: 0xff7a1a },
    ph: { m: 162 }, wh: { lift: 1.02, thr: 1.12, tip: 0.95, grav: 0.97, damp: 0.98, pop: 1.1 },
    car: { kmh: 95, vb: 13, vmax: 26.4, pw: 0.42, fm: 0.95, ms: 0.17, cam: 0.86, kw: 20, kg: 85 } });
  SPECS.viper = derive('tempest', { id: 'viper', name: 'Viper SM', cls: 'Electric supermoto', price: 9500, logoTxt: 'VIPER', numTxt: '21', numCol: '#f4f5f7',
    tag: 'An electric supermoto: the motocross chassis on 17-inch street wheels and slicks, with a low fender. Fast on tarmac.',
    rimF: 0.2159, rimR: 0.2159, rf: 0.302, rr: 0.312, twF: 0.052, twR: 0.072, discF: 0.16, cast: 6, tyre: 'slick', ffStock: 'low', travF: 0.24, sagF: 0.06, travR: 0.24, sagR: 0.08,
    col: { plastic: 0x15171a, accent: 0xe02634, trim: 0x101113, frame: 0x30353c, sub: 0x30353c, rim: 0x15171a, fork: 0xc9a227, spring: 0xe02634, seat: 0x101113, caliper: 0xe02634 },
    ph: { m: 205, fnF: 1.85, fnR: 1.75 }, wh: { lift: 1.0, thr: 1.2, tip: 0.9, grav: 0.95, damp: 0.95, pop: 1.1 },
    car: { kmh: 125, vb: 17, vmax: 34.7, pw: 0.56, fm: 1.0, ms: 0.22, cam: 0.92, kw: 38, kg: 120 } });
  SPECS.arc = derive('tempest', { id: 'arc', name: 'Arc S', cls: 'Electric street bike', price: 14000, logoTxt: 'ARC', body: bodyStreet,
    tag: 'A naked electric street bike: twin aluminium spars, cast 17-inch wheels, 70 kW. The fastest bike here, and the heaviest.',
    zr: -0.7, zf: 0.72, rr: 0.31, rf: 0.3, rimR: 0.2159, rimF: 0.2159, twR: 0.09, twF: 0.06, discF: 0.16, discR: 0.12, cast: 6, tyre: 'street', ffStock: 'low',
    rake: 24 * D2R, hY: 1.0, headLen: 0.16, travF: 0.12, sagF: 0.035, travR: 0.13, sagR: 0.04, piv: [0.46, -0.16], peg: [0.18, 0.42, -0.22],
    bar: { y: 1.02, z: 0.36, h: 0.37, cross: false }, tail: [-1.0, 0.98], ffHigh: [-0.1, 0.4, 0.15, 0.08],
    col: { plastic: 0x1e2328, accent: 0x2ce0c8, trim: 0x101214, frame: 0xb7bcc3, frameM: 0.85, sub: 0x2a2e35, rim: 0x2ce0c8, fork: 0xc9a227, spring: 0xffd23a, seat: 0x0c0d0f, caliper: 0xc9a227 },
    ph: { m: 295, wf: 0.5, h: 0.78, fnF: 1.9, fnR: 1.9 }, wh: { lift: 0.85, thr: 1.15, tip: 0.9, grav: 1.05, damp: 1.05, pop: 1.0 }, rider: { sy: 0.88, sz: -0.12, lean: 0.8, roofY: 1.58 },
    car: { kmh: 160, vb: 20, vmax: 44.4, pw: 0.64, fm: 1.0, ms: 0.24, cam: 1.0, kw: 70, kg: 215 } });

  function scrape(S) { var dz = S.tail[0] - S.zr, dy = S.tail[1] - S.rr, R = Math.hypot(dz, dy), ph = Math.atan2(-dz, dy); return Math.acos(-S.rr / R) - ph; }

  /* ===================================================================== build one bike ===================================================================== */
  var BAR_OPT = { low: [-0.035, -0.012], stock: [0, 0], tall: [0.05, 0.016] };
  function build(T, id, o) {
    o = o || {};
    var S = SPECS[id] || SPECS.gremlin, mats = M(T, S), G = new T.Group(); G.name = 'bike-' + S.id;
    var r = S.rake, cr = Math.cos(r), sr = Math.sin(r), u = [0, cr, -sr], n = [0, sr, cr], fk = S.fork;
    var Af = [0, S.rf, S.zf], Ar = [0, S.rr, S.zr], P = [0, S.piv[0], S.piv[1]];
    function P3(t, s, x) { return [x || 0, Af[1] + u[1] * t + n[1] * (s || 0), Af[2] + u[2] * t + n[2] * (s || 0)]; }    // t up the fork from the axle, s forward of it
    function F2(t, s) { var p = P3(t, s); return [p[2], p[1]]; }
    var tA = (S.hY - Af[1] + S.foff * n[1]) / u[1], A = P3(tA, -S.foff);                                          // top of the head tube, on the steering axis
    function AX(t, x) { return [x || 0, A[1] + u[1] * t, A[2] + u[2] * t]; }
    var tTC = tA + 0.025, tBC = tA - S.headLen - 0.025, tOB = tA + 0.06 - fk.out;
    var C = new T.Group(), St = new T.Group(), FL = new T.Group(), SA = new T.Group(), wf = new T.Group(), wr = new T.Group();
    C.name = 'chassis'; G.add(C); C.add(St); St.add(FL); FL.add(wf); C.add(SA); SA.add(wr);
    St.position.set(0, A[1], A[2]); wf.position.set(0, Af[1] - A[1], Af[2] - A[2]);
    SA.position.set(0, P[1], P[2]); wr.position.set(0, Ar[1] - P[1], Ar[2] - P[2]);
    var jobs = [];
    function bk(parent, o, sh) { var b = {}; jobs.push([b, parent, o, sh !== false]); return b; }
    var BC = bk(C), BS = bk(St, A), BF = bk(FL, A), BA = bk(SA, P), BWF = bk(wf), BWR = bk(wr), BH = bk(St, A, false), BT = bk(C, null, false);
    var K = { o: o, T: T, S: S, mats: mats, G: G, C: C, St: St, FL: FL, SA: SA, BC: BC, BS: BS, BF: BF, BA: BA, BH: BH, BT: BT, A: A, Af: Af, Ar: Ar, P: P, u: u, n: n, P3: P3, F2: F2, AX: AX, put: put };
    K.ext = function (pts, w, bev, tp) { return ext(T, pts, w, bev, tp); };
    K.box = function (w, h, d, x, y, z, rx, ry, rz) { return box(T, w, h, d, x, y, z, rx, ry, rz); };
    K.chain = function (pts, rr, key, mir) { chainTubes(T, pts, rr, BC[key] = BC[key] || [], mir); };
    K.panel = function (Bk, key, pts, th, xf, bev) {                                             // a pair of side panels; xf(z, y) is the panel's distance from the centre line
      [-1, 1].forEach(function (sg) {
        var g = ext(T, pts, th, bev === undefined ? Math.min(0.004, th * 0.3) : bev), p = g.attributes.position;
        for (var i = 0; i < p.count; i++) p.setX(i, p.getX(i) + sg * xf(p.getZ(i), p.getY(i)));
        g.computeVertexNormals(); put(Bk, key, g);
      });
    };
    K.label = function (text, w, h, lo) { return label(T, text, w, h, lo || {}); };
    K.logo = function (d) { return String(o.logo || d).toUpperCase().slice(0, 12); };
    K.lcol = function (d) { return o.logoCol || d; };
    K.ncol = function (d) { return o.numCol || d; };
    K.frontFender = function (stock) {                                                         // stock, high (under the bottom clamp), low (on the fork lowers) or none
      var st = o.ffender && o.ffender !== 'stock' ? o.ffender : (S.ffStock || stock), Ff = S.ffHigh;
      if (st === 'high') K.fender(BS, 'plastic', Ff[0], Ff[1], S.rf + 0.035, S.travF - S.sagF, Ff[2], Ff[3]);
      else if (st === 'low') {
        put(BF, 'plastic', ext(T, arc(Af[2], Af[1], S.rf + 0.022, S.rf + 0.031, 0.28, 2.55, 20), Math.min(0.105, 2 * (fk.fx - fk.ri) - 0.012), 0.003));
        var fs = P3(S.rf + 0.027, 0);
        [-1, 1].forEach(function (sg) { put(BF, 'trim', box(T, 0.012, 0.05, 0.03, sg * (fk.fx - fk.ri - 0.003), fs[1], fs[2], -r, 0, 0)); });
      }
    };
    K.stick = function (parent, d, x, y, z, ry, rz) { var m = new T.Mesh(d.geo, d.mat); m.position.set(x, y, z); m.rotation.set(0, ry || 0, 0); if (rz) m.rotateZ(rz); parent.add(m); return m; };
    K.fender = function (Bk, key, s0, s1, Rf, tc, w0, w1) {                                     // a front fender under the bottom clamp, clear of the tyre at full compression
      var up = [], lo = [], Nn = 20, th = 0.015, mid = (s0 + s1) / 2, half = (s1 - s0) / 2;
      for (var i = 0; i <= Nn; i++) {
        var s = s0 + (s1 - s0) * i / Nn, as = Math.abs(s), q = as < Rf * 0.92 ? Math.sqrt(Rf * Rf - s * s) : Rf * 0.392 - (as - Rf * 0.92) * 0.9;
        up.push(F2(tc + q + th, s)); lo.push(F2(tc + q, s));
      }
      put(Bk, key, ext(T, up.concat(lo.reverse()), w0, 0.003, function (z, y) { var s = (z - Af[2]) * n[2] + (y - Af[1]) * n[1], k = cl(Math.abs(s - mid) / half, 0, 1); return 1 - (1 - w1 / w0) * k * k; }));
      var t0 = tc + Rf + th, t1 = tBC - 0.02, mh = Math.max(0.02, t1 - t0), mb = P3(t0 + mh / 2, -0.01);          // the bracket up to the bottom clamp
      put(Bk, 'trim', box(T, 0.09, mh, 0.07, 0, mb[1], mb[2], -r, 0, 0));
    };

    /* ----- the steering head, the clamps and the fork ----- */
    put(BC, 'frame', tube(T, AX(0.02), AX(-S.headLen), 0.034, 18));
    [[tTC, 0.032], [tBC, 0.044]].forEach(function (c) { var p = P3(c[0], -S.foff / 2); put(BS, 'clamp', box(T, 2 * (fk.fx + fk.ro) + 0.026, c[1], S.foff + 2 * fk.ro + 0.026, 0, p[1], p[2], -r, 0, 0)); });
    put(BS, 'alu', tube(T, P3(tTC + 0.016, -S.foff), P3(tTC + 0.03, -S.foff), 0.018, 12));
    [-1, 1].forEach(function (sg) {
      var x = sg * fk.fx;
      put(BS, 'fork', tube(T, P3(tTC + 0.042, 0, x), P3(tOB, 0, x), fk.ro, 20));
      put(BS, 'alu', tube(T, P3(tTC + 0.042, 0, x), P3(tTC + 0.054, 0, x), fk.ro * 0.8, 14));
      put(BS, 'dark', tube(T, P3(tOB + 0.03, 0, x), P3(tOB, 0, x), fk.ro + 0.003, 20));
      put(BS, 'trim', tube(T, P3(tOB + 0.002, 0, x), P3(tOB - 0.014, 0, x), fk.ri * 1.2, 16));
      put(BF, 'chrome', tube(T, P3(fk.lug, 0, x), P3(fk.st, 0, x), fk.ri, 18));
      put(BF, 'dark', tube(T, P3(-0.045, 0.006, x), P3(fk.lug + 0.012, 0.004, x), fk.ri * 1.3, 14));
      if (fk.guard) {
        var g0 = P3((0.07 + fk.guard) / 2, fk.ri + 0.011, x);
        put(BF, 'trim', box(T, fk.ri * 2.5, fk.guard - 0.07, 0.007, x, g0[1], g0[2], -r, 0, 0));
        var g1 = P3((0.07 + fk.guard) / 2, fk.ri * 0.2, x + sg * (fk.ri + 0.006));
        put(BF, 'trim', box(T, 0.006, fk.guard - 0.07, fk.ri * 1.7, g1[0], g1[1], g1[2], -r, 0, 0));
      }
    });
    put(BF, 'steel', new T.CylinderGeometry(0.01, 0.01, 2 * fk.fx + 0.05, 10).rotateZ(PI / 2).translate(0, Af[1], Af[2]));
    [-1, 1].forEach(function (sg) { put(BF, 'alu', new T.CylinderGeometry(0.016, 0.016, 0.012, 6).rotateZ(PI / 2).translate(sg * (fk.fx + fk.ri * 1.3 + 0.006), Af[1], Af[2])); });
    // front caliper on the left leg, behind the axle, gripping the rotor
    var ps = 195 * D2R, pcz = Af[2] + Math.cos(ps) * (S.discF - 0.016), pcy = Af[1] + Math.sin(ps) * (S.discF - 0.016);
    put(BF, 'caliper', box(T, 0.034, 0.08, 0.042, 0.057, pcy, pcz, -ps, 0, 0));
    put(BF, 'caliper', box(T, 0.02, 0.05, 0.05, fk.fx - 0.004, (pcy + Af[1]) / 2 + 0.012, (pcz + Af[2]) / 2 - 0.01, -r, 0, 0));
    put(BF, 'red', tube(T, [0.062, pcy + 0.03, pcz + 0.012], P3(0.22, -0.02, fk.fx + 0.028), 0.0035, 5));
    // the bars: risers, a tapered bar, grips, levers, master cylinders, the throttle and a small display
    var bo = BAR_OPT[o.bar] || BAR_OPT.stock, B = { y: S.bar.y + bo[0], z: S.bar.z + bo[1], h: S.bar.h, cross: S.bar.cross }, ct = P3(tTC + 0.016, -S.foff / 2);
    [-1, 1].forEach(function (sg) { put(BS, 'clamp', tube(T, [sg * 0.036, ct[1], ct[2]], [sg * 0.036, B.y - 0.022, B.z - 0.004], 0.014, 10)); });
    put(BS, 'clamp', box(T, 0.11, 0.03, 0.04, 0, B.y - 0.02, B.z - 0.004));
    chainTubes(T, [[-B.h, B.y + 0.004, B.z - 0.032], [-B.h + 0.13, B.y, B.z - 0.008], [-0.12, B.y - 0.022, B.z + 0.008], [0.12, B.y - 0.022, B.z + 0.008], [B.h - 0.13, B.y, B.z - 0.008], [B.h, B.y + 0.004, B.z - 0.032]], 0.0115, BS.dark = BS.dark || []);
    if (B.cross) { put(BS, 'dark', tube(T, [-0.12, B.y + 0.02, B.z + 0.004], [0.12, B.y + 0.02, B.z + 0.004], 0.009, 8)); put(BS, 'trim', box(T, 0.2, 0.034, 0.045, 0, B.y + 0.022, B.z + 0.004)); }
    [-1, 1].forEach(function (sg) {
      put(BS, 'rubber', tube(T, [sg * (B.h - 0.125), B.y + 0.001, B.z - 0.012], [sg * (B.h + 0.004), B.y + 0.004, B.z - 0.032], 0.0175, 14));
      put(BS, 'dark', box(T, 0.034, 0.028, 0.036, sg * (B.h - 0.16), B.y + 0.012, B.z + 0.008));
      put(BS, 'alu', box(T, 0.13, 0.008, 0.016, sg * (B.h - 0.085), B.y - 0.004, B.z + 0.052, 0, sg * -0.17, 0));
    });
    put(BS, 'dark', tube(T, [-(B.h - 0.13), B.y, B.z - 0.009], [-(B.h - 0.17), B.y - 0.002, B.z - 0.004], 0.022, 12));
    if (o.guards) [-1, 1].forEach(function (sg) {                                                // wrap-round hand guards
      put(BS, 'guard', ext(T, arc(B.z - 0.02, B.y + 0.005, 0.064, 0.074, -1.05, 1.25, 10), 0.105, 0.002).translate(sg * (B.h - 0.07), 0, 0));
      put(BS, 'dark', box(T, 0.012, 0.012, 0.06, sg * (B.h - 0.125), B.y + 0.012, B.z + 0.025));
    });
    put(BS, 'dark', box(T, 0.09, 0.055, 0.025, 0, B.y + 0.02, B.z - 0.03, -0.45, 0, 0)); put(BS, 'screen', box(T, 0.075, 0.04, 0.004, 0, B.y + 0.024, B.z - 0.044, -0.45, 0, 0));
    put(BS, 'red', new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(B.h - 0.16, B.y + 0.01, B.z + 0.02), new T.Vector3(0.14, B.y - 0.08, B.z + 0.07), new T.Vector3(fk.fx + 0.032, P3(tBC, 0)[1] - 0.02, P3(tBC, 0.03)[2]), new T.Vector3(fk.fx + 0.03, P3(tOB + 0.05, 0)[1], P3(tOB + 0.05, -0.02)[2])]), 24, 0.0035, 5, false));

    /* ----- wheels, sprockets, the motor ----- */
    wheel(T, BWF, S.rimF, S.rf, S.twF, S.cast ? 0 : 36, S.discF, o.tyre || S.tyre, S.cast);
    wheel(T, BWR, S.rimR, S.rr, S.twR, S.cast ? 0 : 36, S.discR, o.tyre || S.tyre, S.cast);
    var cx = S.chainX, rF = S.spr[0], rR = S.spr[1], mo = S.mot;
    put(BWR, 'chain', gear(T, rR, Math.round(rR * 400), 0.05, 0.006).translate(cx - 0.003, 0, 0));
    put(BWR, 'dark', new T.CylinderGeometry(0.052, 0.052, Math.abs(cx) - 0.06, 18).rotateZ(PI / 2).translate((cx - 0.06) / 2 - 0.002, 0, 0));
    put(BC, 'dark', new T.CylinderGeometry(mo[2], mo[2], mo[3], 28).rotateZ(PI / 2).translate(0, mo[0], mo[1]));
    put(BC, 'alu', new T.CylinderGeometry(mo[2] * 0.82, mo[2] * 0.82, 0.012, 28).rotateZ(PI / 2).translate(mo[3] / 2 + 0.004, mo[0], mo[1]));
    for (var fi = 0; fi < 5; fi++) put(BC, 'alu', new T.CylinderGeometry(mo[2] + 0.005, mo[2] + 0.005, 0.006, 28).rotateZ(PI / 2).translate(-mo[3] / 2 + 0.025 + fi * (mo[3] - 0.05) / 4, mo[0], mo[1]));
    put(BC, 'chain', gear(T, rF, Math.round(rF * 330), 0.012, 0.007).translate(cx - 0.0035, mo[0], mo[1]));
    put(BC, 'dark', box(T, 0.012, mo[2] * 1.6, mo[2] * 1.8, cx - 0.012, mo[0] + 0.01, mo[1]));                  // the sprocket cover

    /* ----- the swingarm, its pivot, the rear caliper ----- */
    var am = S.arm;
    [-1, 1].forEach(function (sg) {
      put(BA, am.mat, beam(T, [sg * am.x, P[1], P[2] - 0.01], [sg * am.x, Ar[1], Ar[2] + 0.035], am.w, am.h, am.h * 0.62));
      put(BA, 'alu', box(T, am.w + 0.006, am.h * 0.6, 0.065, sg * am.x, Ar[1], Ar[2] + 0.012));
    });
    put(BA, 'alu', new T.CylinderGeometry(0.024, 0.024, 2 * am.x + am.w + 0.04, 14).rotateZ(PI / 2).translate(0, P[1], P[2]));
    var bq = [0, P[1] + am.at * (Ar[1] - P[1]) + am.h * 0.55, P[2] + am.at * (Ar[2] - P[2])];
    put(BA, am.mat, box(T, 2 * am.x, 0.032, 0.05, 0, bq[1], bq[2]));
    put(BA, 'steel', new T.CylinderGeometry(0.011, 0.011, 2 * am.x + am.w + 0.03, 10).rotateZ(PI / 2).translate(0, Ar[1], Ar[2]));
    var sl0 = [cx + 0.01, P[1] + am.h * 0.55 + 0.004, P[2] - 0.04], sl1 = [cx + 0.01, P[1] + 0.32 * (Ar[1] - P[1]) + am.h * 0.45, P[2] + 0.32 * (Ar[2] - P[2])];
    put(BA, 'trim', beam(T, sl0, sl1, am.w * 0.7, 0.012, 0.01));
    var rs = -35 * D2R, rcz = Ar[2] + Math.cos(rs) * (S.discR - 0.015), rcy = Ar[1] + Math.sin(rs) * (S.discR - 0.015);
    put(BA, 'caliper', box(T, 0.032, 0.07, 0.04, 0.057, rcy, rcz, -rs, 0, 0));
    put(BA, 'sub', beam(T, [0.062, rcy - 0.01, rcz + 0.02], [0.07, P[1] + 0.45 * (Ar[1] - P[1]) - 0.02, P[2] + 0.45 * (Ar[2] - P[2])], 0.008, 0.02, 0.014));
    put(BA, 'red', tube(T, [0.062, rcy + 0.02, rcz + 0.03], [0.075, P[1] + 0.02, P[2] - 0.06], 0.0035, 5));

    /* ----- footpegs, kickstand ----- */
    var pg = S.peg;
    [-1, 1].forEach(function (sg) {
      put(BC, 'alu', box(T, 0.095, 0.018, 0.052, sg * pg[0], pg[1], pg[2]));
      for (var q = 0; q < 4; q++) put(BC, 'alu', box(T, 0.006, 0.012, 0.052, sg * (pg[0] - 0.035 + q * 0.023), pg[1] + 0.013, pg[2]));
      put(BC, 'frame', box(T, 0.05, 0.05, 0.045, sg * (pg[0] - 0.07), pg[1], pg[2]));
    });
    put(BC, 'dark', tube(T, [pg[0] - 0.06, pg[1] - 0.03, pg[2] - 0.02], [pg[0] - 0.045, pg[1] - 0.075, pg[2] - 0.3], 0.009, 8));

    S.body(K);
    if (o.glow) {                                                                                // underglow: a light bar under the battery and its pool on the road
      mats.glow.emissive.set(o.glow);
      put(BC, 'glow', box(T, 0.05, 0.012, Math.abs(S.mot[1] - 0.25) + 0.25, 0, Math.max(0.2, S.mot[0] - S.mot[2] - 0.012), (S.mot[1] + 0.25) / 2));
      var gc = document.createElement('canvas'); gc.width = gc.height = 64; var gx = gc.getContext('2d'), gg = gx.createRadialGradient(32, 32, 2, 32, 32, 32);
      gg.addColorStop(0, 'rgba(255,255,255,0.85)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.3)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); gx.fillStyle = gg; gx.fillRect(0, 0, 64, 64);
      var gt = new T.CanvasTexture(gc), gm = new T.MeshBasicMaterial({ map: gt, color: new T.Color(o.glow), transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false });
      var gp = new T.Mesh(new T.PlaneGeometry(0.9, (S.zf - S.zr) * 1.25), gm); gp.rotation.x = -PI / 2; gp.position.set(0, 0.012, 0); gp.renderOrder = 2; G.add(gp); mats.glowPool = gm;
    }

    jobs.forEach(function (j) {
      var b = j[0], o = j[2];
      Object.keys(b).forEach(function (k) {
        if (!mats[k] || !b[k].length) return;
        if (o) b[k].forEach(function (g) { g.translate(-o[0], -o[1], -o[2]); });
        var m = new T.Mesh(merge(T, b[k]), mats[k]); m.castShadow = j[3]; m.name = S.id + '-' + k; j[1].add(m);
      });
    });

    /* ----- the rear shock: body and spring from the frame, the shaft and its eye from the swingarm ----- */
    var sh = S.shock, Ts = [0, sh.top[0], sh.top[1]];
    var Bs0 = [0, P[1] + sh.at * (Ar[1] - P[1]) + sh.up, P[2] + sh.at * (Ar[2] - P[2])], bsl = [Bs0[1] - P[1], Bs0[2] - P[2]];
    var ya = Ar[1] - P[1], za = Ar[2] - P[2], rho = Math.hypot(ya, za), beta = Math.atan2(-ya, -za);
    function swing(xr) { return beta + Math.asin(cl((ya + xr - S.sagR) / rho, -0.999, 0.999)); }
    function botAt(d) { var c = Math.cos(d), s = Math.sin(d); return [P[1] + bsl[0] * c - bsl[1] * s, P[2] + bsl[0] * s + bsl[1] * c]; }
    function shockLen(xr) { var b = botAt(swing(xr)); return Math.hypot(b[0] - Ts[1], b[1] - Ts[2]); }
    var L0 = shockLen(S.sagR), Lmax = shockLen(0), Lmin = shockLen(S.travR);
    var Sh = new T.Group(), ShL = new T.Group(); Sh.position.set(0, Ts[1], Ts[2]); C.add(Sh); Sh.add(ShL);
    var seatHi = 0.03, seatLo = 0.034, bodyLen = Math.min(0.55 * Lmin, Lmin - seatLo - 0.04), Ls0 = L0 - seatHi - seatLo, BU = {}, BL = {};
    put(BU, 'alu', new T.CylinderGeometry(sh.r * 0.8, sh.r * 0.8, 0.042, 14).rotateZ(PI / 2));
    put(BU, 'dark', tube(T, [0, -0.008, 0], [0, -bodyLen, 0], sh.r, 18));
    put(BU, 'alu', tube(T, [0, -seatHi + 0.007, 0], [0, -seatHi - 0.004, 0], sh.r + 0.017, 20));
    if (sh.res) { put(BU, 'spring', tube(T, [sh.r * 2.4, -0.018, 0], [sh.r * 2.4, -bodyLen * 0.7, 0], sh.r * 0.85, 16)); put(BU, 'alu', box(T, sh.r * 2.4, 0.032, sh.r * 1.3, sh.r * 1.2, -0.024, 0)); }
    put(BL, 'alu', new T.CylinderGeometry(sh.r * 0.8, sh.r * 0.8, 0.04, 14).rotateZ(PI / 2));
    put(BL, 'alu', tube(T, [0, 0.012, 0], [0, seatLo, 0], sh.r * 0.9, 14));
    put(BL, 'alu', tube(T, [0, seatLo - 0.006, 0], [0, seatLo + 0.005, 0], sh.r + 0.017, 20));
    put(BL, 'chrome', tube(T, [0, seatLo, 0], [0, Lmax - bodyLen + 0.03, 0], 0.0085, 12));
    meshesTo(T, BU, mats, Sh, true, S.id + '-shock'); meshesTo(T, BL, mats, ShL, true, S.id + '-shock-lo');
    var hel = [], nc = sh.coils, R0 = sh.r + 0.012;
    for (var hi = 0; hi <= nc * 18; hi++) { var ht = hi / (nc * 18), ha = ht * nc * PI * 2; hel.push(new T.Vector3(Math.cos(ha) * R0, -ht * Ls0, Math.sin(ha) * R0)); }
    var spM = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(hel), nc * 18, 0.0052, 6, false), mats.spring); spM.castShadow = true; spM.position.y = -seatHi; Sh.add(spM);
    var _dn = new T.Vector3(0, -1, 0), _dv = new T.Vector3();
    function shockPose(d) { var b = botAt(d), dy = b[0] - Ts[1], dz = b[1] - Ts[2], L = Math.hypot(dy, dz); _dv.set(0, dy / L, dz / L); Sh.quaternion.setFromUnitVectors(_dn, _dv); ShL.position.set(0, -L, 0); spM.scale.y = (L - seatHi - seatLo) / Ls0; }

    /* ----- the chain: two straight runs between the sprockets (moved every frame) and the wraps round each sprocket ----- */
    var NL = 30;
    function runGroup() {
      var b = {}, g = new T.Group();
      for (var i = 0; i < NL; i++) { put(b, 'chain', box(T, 0.014, 0.0105, 0.62 / NL, cx, 0, (i + 0.5) / NL)); put(b, 'steel', new T.CylinderGeometry(0.0034, 0.0034, 0.0165, 6).rotateZ(PI / 2).translate(cx, 0, i / NL)); }
      meshesTo(T, b, mats, g, true, S.id + '-chain'); C.add(g); return g;
    }
    var runs = [runGroup(), runGroup()];
    var wf0 = new T.TorusGeometry(rF, 0.0058, 5, 14, PI * 1.12); wf0.rotateZ(-PI * 0.56); wf0.rotateY(-PI / 2); wf0.translate(cx, mo[0], mo[1]);
    var wr0 = new T.TorusGeometry(rR, 0.0058, 5, 28, PI * 1.16); wr0.rotateZ(PI * 0.42); wr0.rotateY(-PI / 2); wr0.translate(cx, Ar[1] - P[1], Ar[2] - P[2]);
    var mw1 = new T.Mesh(wf0, mats.chain), mw2 = new T.Mesh(wr0, mats.chain); C.add(mw1); SA.add(mw2);
    function chainPose(ry, rz) {
      var dz = rz - mo[1], dy = ry - mo[0], L = Math.hypot(dz, dy), ez = dz / L, ey = dy / L, ca = cl((rF - rR) / L, -1, 1), sa = Math.sqrt(1 - ca * ca);
      var nA = [ez * ca - ey * sa, ez * sa + ey * ca], nB = [ez * ca + ey * sa, -ez * sa + ey * ca];
      if (nA[1] < nB[1]) { var tmp = nA; nA = nB; nB = tmp; }
      [nA, nB].forEach(function (nn, k) {
        var z1 = mo[1] + rF * nn[0], y1 = mo[0] + rF * nn[1], z2 = rz + rR * nn[0], y2 = ry + rR * nn[1], g = runs[k];
        g.position.set(0, y1, z1); g.rotation.set(-Math.atan2(y2 - y1, z2 - z1), 0, 0); g.scale.set(1, 1, Math.hypot(y2 - y1, z2 - z1));
      });
    }

    /* ----- the suspension pose. xf: fork compression along its axis, xr: rear wheel travel, bf / br: road bumps under each wheel (m) ----- */
    var tf = { th: 0, d: 0 };
    function pose(xf, xr, bf, br) {
      xf = cl(xf, 0, S.travF); xr = cl(xr, 0, S.travR); bf = bf || 0; br = br || 0;
      var d = swing(xr), c = Math.cos(d), s = Math.sin(d), ry = P[1] + ya * c - za * s, rz = P[2] + ya * s + za * c;
      var k = xf - S.sagF, fy = Af[1] + u[1] * k, fz = Af[2] + u[2] * k, dy = fy - ry, dz = fz - rz, KK = Math.hypot(dy, dz);
      var th = Math.atan2(dy, dz) - Math.asin(cl(((S.rf + bf) - (S.rr + br)) / KK, -1, 1)), ct = Math.cos(th), st = Math.sin(th);
      C.rotation.set(th, 0, 0); C.position.set(0, S.rr + br - (ry * ct - rz * st), S.zr - (ry * st + rz * ct));
      SA.rotation.set(d, 0, 0); FL.position.set(0, u[1] * k, u[2] * k);
      shockPose(d); chainPose(ry, rz); tf.th = th; tf.d = d;
      return th;
    }
    var stt = { f: 0, r: 0, st: 0 }, _ax = new T.Vector3(0, -cr, sr);
    function update(dt, speed, steerA, brake, lightsOn) {
      stt.f = (stt.f + speed / S.rf * dt) % (PI * 2); stt.r = (stt.r + speed / S.rr * dt) % (PI * 2);
      wf.rotation.x = stt.f; wr.rotation.x = stt.r;
      stt.st += (cl(steerA, -0.6, 0.6) - stt.st) * Math.min(1, dt * 14);
      St.quaternion.setFromAxisAngle(_ax, -stt.st);
      mats.tail.emissiveIntensity = brake ? 3.2 : 0.7; mats.head.emissiveIntensity = lightsOn === false ? 0.6 : 2.4;
    }
    pose(S.sagF, S.sagR, 0, 0);
    if (o.head) mats.head.emissive.set(o.head);
    if (o.tail) mats.tail.emissive.set(o.tail);
    if (S.k && S.k !== 1) G.scale.setScalar(S.k);                                       // a bike built at another size (the youth bike, the big trail bike)
    return { opts: o, bar: B, group: G, chassis: C, steer: St, lowers: FL, arm: SA, wheelF: wf, wheelR: wr, mats: mats, spec: S, update: update, pose: pose, tf: tf,
      steerNow: function () { return stt.st; }, steerAxis: _ax, tail: { z: S.tail[0], y: S.tail[1] }, zr: S.zr, zf: S.zf, rr: S.rr, rf: S.rf,
      shock: { L0: L0, Lmin: Lmin, Lmax: Lmax, body: bodyLen } };
  }

  return { build: build, SPECS: SPECS, ids: ['gremlin', 'havoc', 'tempest', 'sprout', 'cruz', 'ridge', 'viper', 'arc'], scrape: scrape, BAR_OPT: BAR_OPT };
})();
