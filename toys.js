/* toys.js: every model and printed surface in the game, built from simple shapes in code.
   Each model is one merged mesh with colours painted on its vertices, so hundreds can be drawn at once. */
(function (root) {
  'use strict';
  const T = root.THREE, PI = Math.PI;
  const V = (x, y, z) => new T.Vector3(x, y, z);

  const INK = {
    army: '#4f9a3c', armyDark: '#3b7a2e', pin: '#e8402c', pinDark: '#c22c1c', steel: '#cfd6d8', steelDark: '#8c979b',
    brass: '#e3a72c', brassDark: '#b47a14', tack: '#2f74c8', tackDark: '#1d4f93', clip: '#2b2a30', kraft: '#c98f55', tape: '#ecd9a6', paper: '#fbf6e6',
    pink: '#f28a9c', blue: '#5aa7c7', wood: '#ecd6ab', ink: '#33241a', pencil: '#f2b233', lead: '#3a3a3f',
    mat: '#4d9180', matDark: '#3f7d6e', matLine: '#cfeadb', haze: '#b9dccb', stapler: '#cf2536', good: '#7fd8e6', bad: '#ff7fae',
  };

  // ------------------------------------------------------------------ shape helpers
  const at = (x, y, z, rx, ry, rz, sx, sy, sz) => new T.Matrix4().compose(V(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), V(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));

  function rbox(w, h, d, r, seg) {               // box with rounded edges
    const n = (seg || 1) * 2 + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, q = g.attributes.normal;
    const b = V(w / 2 - r, h / 2 - r, d / 2 - r), v = V(), half = 0.5 / n;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const sx = Math.sign(v.x), sy = Math.sign(v.y), sz = Math.sign(v.z);
      v.set(v.x - sx * half, v.y - sy * half, v.z - sz * half).normalize();
      p.setXYZ(i, b.x * sx + v.x * r, b.y * sy + v.y * r, b.z * sz + v.z * r); q.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }
  const cyl = (r1, r2, h, n) => new T.CylinderGeometry(r1, r2, h, n || 10);
  const ball = (r, a, b) => new T.SphereGeometry(r, a || 10, b || 7);
  const lathe = (pts, n) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n || 14);
  function limb(a, b, r, n) {                     // capsule from a to b
    const d = V().subVectors(b, a), L = d.length(), g = new T.CapsuleGeometry(r, L, 2, n || 7);
    return g.applyMatrix4(new T.Matrix4().compose(V().addVectors(a, b).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)));
  }
  const tube = (pts, r, seg, closed) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p)), !!closed, 'catmullrom', 0.18), seg || 28, r, 6, !!closed);

  /* parts: [geometry, colour, matrix?]. Lower and downward-facing bits are painted darker,
     which fakes the soft shadow you get in the creases of a real toy. */
  function build(parts, shade) {
    const pos = [], nor = [], col = [], c = new T.Color(); let top = 0.01;
    for (const [g, , m] of parts) { if (m) g.applyMatrix4(m); g.computeBoundingBox(); top = Math.max(top, g.boundingBox.max.y); }
    for (const [g0, hex] of parts) {
      const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal; c.set(hex);
      for (let i = 0; i < p.count; i++) {
        const k = shade === 0 ? 1 : (1 - (shade || 0.34) * Math.pow(1 - Math.min(1, Math.max(0, p.getY(i) / top)), 1.5)) * (0.9 + 0.1 * n.getY(i));
        pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r * k, c.g * k, c.b * k);
      }
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }

  // ------------------------------------------------------------------ the cast
  const models = {
    soldier() {
      const g = INK.army, p = [];
      const add = (geo, m) => p.push([geo, g, m]);
      add(cyl(0.37, 0.42, 0.09, 16), at(0, 0.045, 0.02, 0, 0, 0, 1, 1, 0.92));                 // moulded base
      add(limb(V(-0.14, 0.17, -0.12), V(-0.10, 0.60, 0.0), 0.088));                             // legs, planted
      add(limb(V(0.16, 0.17, 0.16), V(0.09, 0.60, 0.03), 0.088));
      add(new T.CapsuleGeometry(0.075, 0.13, 2, 6), at(-0.15, 0.15, -0.17, PI / 2, 0, 0));
      add(new T.CapsuleGeometry(0.075, 0.13, 2, 6), at(0.17, 0.15, 0.12, PI / 2, 0, 0.2));
      add(new T.CapsuleGeometry(0.185, 0.25, 3, 10), at(0, 0.84, 0.0, -0.08, 0, 0, 1.12, 1, 0.8)); // body
      add(cyl(0.205, 0.205, 0.07, 10), at(0, 0.64, 0.02, 0, 0, 0, 1, 1, 0.82));                 // belt
      for (const x of [-0.17, 0.17]) add(new T.BoxGeometry(0.11, 0.12, 0.09), at(x, 0.62, 0.11));
      add(rbox(0.33, 0.33, 0.18, 0.05), at(0, 0.90, 0.22, -0.06, 0, 0));                        // pack and bedroll
      add(cyl(0.075, 0.075, 0.40, 9), at(0, 1.10, 0.22, 0, 0, PI / 2));
      add(ball(0.135, 9, 7), at(0, 1.25, -0.04));                                               // head
      add(new T.SphereGeometry(0.215, 14, 6, 0, PI * 2, 0, PI * 0.5), at(0, 1.27, -0.02, -0.06, 0, 0, 1, 0.92, 1.12));
      add(cyl(0.225, 0.245, 0.04, 14), at(0, 1.27, -0.025, -0.06, 0, 0, 1, 1, 1.12));
      add(limb(V(0.22, 1.02, 0.0), V(0.31, 0.86, -0.18), 0.066)); add(limb(V(0.31, 0.86, -0.18), V(0.13, 0.96, -0.34), 0.06));
      add(limb(V(-0.22, 1.02, -0.02), V(-0.21, 0.87, -0.32), 0.066)); add(limb(V(-0.21, 0.87, -0.32), V(0.06, 0.95, -0.62), 0.06));
      add(new T.BoxGeometry(0.075, 0.12, 0.42), at(0.12, 1.02, -0.30)); add(new T.BoxGeometry(0.07, 0.13, 0.22), at(0.13, 0.99, -0.05, 0.12, 0, 0)); // rifle
      add(cyl(0.030, 0.030, 0.62, 7), at(0.12, 1.04, -0.78, PI / 2, 0, 0)); add(new T.BoxGeometry(0.06, 0.16, 0.08), at(0.12, 0.90, -0.40, 0.2, 0, 0));
      return build(p, 0.42);
    },
    pin() {
      const body = [[0, 0.40], [0.27, 0.40], [0.31, 0.44], [0.29, 0.50], [0.175, 0.55], [0.135, 0.66], [0.15, 0.79], [0.215, 0.88], [0.31, 0.92], [0.345, 0.98], [0.33, 1.05], [0.2, 1.085], [0, 1.09]];
      const p = [[lathe(body, 12), INK.pin], [cyl(0.034, 0.004, 0.42, 5), INK.steel, at(0, 0.21, 0)]];
      for (const s of [-1, 1]) {                                                                 // eyes, and a scowl
        p.push([ball(0.105, 7, 5), '#ffffff', at(s * 0.12, 0.995, 0.29)], [ball(0.056, 5, 4), '#1a1412', at(s * 0.10, 0.99, 0.368)]);
        p.push([new T.BoxGeometry(0.21, 0.05, 0.09), INK.pinDark, at(s * 0.12, 1.085, 0.30, 0.2, 0, s * 0.42)]);
      }
      return build(p, 0.25);
    },
    tack() {
      const p = [[lathe([[0, 0.02], [0.37, 0.02], [0.44, 0.07], [0.41, 0.12], [0.26, 0.16], [0, 0.17]], 14), INK.tack], [cyl(0.006, 0.06, 0.62, 7), INK.steel, at(0, 0.45, 0)]];
      for (const s of [-1, 1]) p.push([ball(0.085, 8, 6), '#ffffff', at(s * 0.12, 0.17, 0.27)], [ball(0.045, 6, 5), '#1a1412', at(s * 0.105, 0.185, 0.34)], [new T.BoxGeometry(0.18, 0.045, 0.08), INK.tackDark, at(s * 0.12, 0.255, 0.27, 0.3, 0, s * 0.42)]);
      return build(p, 0.12);
    },
    clip() {
      const s = new T.Shape(); s.moveTo(-0.50, 1.16); s.lineTo(0.50, 1.16); s.lineTo(0.13, 0.10); s.lineTo(-0.13, 0.10); s.closePath();
      const e = new T.ExtrudeGeometry(s, { depth: 1.9, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, steps: 1 });
      const p = [[e, INK.clip, new T.Matrix4().makeRotationY(PI / 2).setPosition(-0.95, 0, 0)]];
      for (const z of [-1, 1]) {
        p.push([cyl(0.085, 0.085, 2.0, 8), '#3a3941', at(0, 0.10, z * 0.12, 0, 0, PI / 2)]);
        const f = z * 0.20, b = z * 0.62;
        p.push([tube([[-0.56, 0.12, f], [-0.52, 0.9, z * 0.56], [-0.34, 1.86, b + z * 0.10], [-0.20, 2.02, b + z * 0.12], [0.20, 2.02, b + z * 0.12], [0.34, 1.86, b + z * 0.10], [0.52, 0.9, z * 0.56], [0.56, 0.12, f]], 0.052, 30), INK.steel]);
      }
      for (const x of [-1, 1]) p.push([ball(0.17, 9, 7), '#ffffff', at(x * 0.34, 0.86, 0.45)], [ball(0.085, 7, 6), '#1a1412', at(x * 0.30, 0.86, 0.595)], [rbox(0.40, 0.09, 0.16, 0.03), '#17161a', at(x * 0.36, 1.03, 0.50, 0.2, 0, x * 0.40)]);
      return build(p, 0.18);
    },
    staple: () => build([[rbox(0.78, 0.09, 0.09, 0.02), INK.steel, at(0, 0, 0)], [rbox(0.09, 0.09, 0.42, 0.02), INK.steel, at(-0.345, 0, 0.2)], [rbox(0.09, 0.09, 0.42, 0.02), INK.steel, at(0.345, 0, 0.2)]], 0),
    rocket: () => build([[cyl(0.13, 0.13, 0.55, 10), INK.armyDark, at(0, 0, 0.1, PI / 2, 0, 0)], [cyl(0.02, 0.17, 0.34, 10), INK.pencil, at(0, 0, -0.34, -PI / 2, 0, 0)], [rbox(0.42, 0.04, 0.18, 0.015), INK.army, at(0, 0, 0.34)], [rbox(0.04, 0.42, 0.18, 0.015), INK.army, at(0, 0, 0.34)]], 0),
    bazooka: () => build([[cyl(0.11, 0.11, 1.25, 10), INK.armyDark, at(0, 0, 0, PI / 2, 0, 0)], [cyl(0.17, 0.11, 0.16, 10), INK.armyDark, at(0, 0, 0.66, PI / 2, 0, 0)], [cyl(0.02, 0.15, 0.30, 10), INK.pencil, at(0, 0, -0.74, -PI / 2, 0, 0)]], 0),
    pencil(len) {                                                                                // lying along -z, point first
      const L = len || 10, r = 0.42;
      return build([[new T.CylinderGeometry(r, r, L, 6), INK.pencil, at(0, r * 0.87, 0, PI / 2, 0, 0)], [new T.CylinderGeometry(0.10, r, 1.25, 6), '#f0d3a1', at(0, r * 0.87, -L / 2 - 0.625, -PI / 2, 0, 0)],
        [new T.CylinderGeometry(0.0, 0.105, 0.34, 6), INK.lead, at(0, r * 0.87, -L / 2 - 1.40, -PI / 2, 0, 0)], [cyl(r * 1.02, r * 1.02, 0.7, 14), INK.steelDark, at(0, r * 0.87, L / 2 + 0.3, PI / 2, 0, 0)], [cyl(r * 0.95, r * 0.95, 0.75, 14), INK.pink, at(0, r * 0.87, L / 2 + 0.95, PI / 2, 0, 0)]], 0.25);
    },
    post: () => build([[new T.CylinderGeometry(0.17, 0.17, 3.9, 6), INK.pencil, at(0, 1.95, 0)], [new T.CylinderGeometry(0.05, 0.17, 0.5, 6), '#f0d3a1', at(0, 4.15, 0)], [new T.CylinderGeometry(0, 0.055, 0.16, 6), INK.lead, at(0, 4.47, 0)], [cyl(0.30, 0.36, 0.2, 12), INK.armyDark, at(0, 0.1, 0)]], 0.3),
    mug() {
      const o = lathe([[0, 0], [1.75, 0], [1.95, 0.15], [2.0, 0.5], [2.0, 4.1], [1.93, 4.25], [1.80, 4.2], [1.78, 3.6], [0, 3.6]], 28);
      return build([[o, '#f4efe2'], [cyl(1.77, 1.77, 0.06, 24), '#5b341c', at(0, 3.62, 0)], [new T.TorusGeometry(1.05, 0.24, 8, 18, PI * 1.1), '#f4efe2', at(1.85, 2.2, 0, 0, 0, -PI * 0.55)], [cyl(2.015, 2.015, 0.5, 28), INK.pin, at(0, 1.1, 0)]], 0.25);
    },
    eraser: () => build([[rbox(2.6, 1.3, 2.1, 0.22, 2), INK.pink, at(0, 0.65, 1.02)], [rbox(2.6, 1.3, 2.1, 0.22, 2), INK.blue, at(0, 0.65, -1.02)]], 0.25),
    coins() { const p = []; for (let i = 0; i < 6; i++) p.push([cyl(1.05, 1.05, 0.23, 22), i % 3 ? INK.brass : INK.steel, at((i % 2) * 0.12 - 0.05, 0.12 + i * 0.25, (i % 3) * 0.08)]); return build(p, 0.2); },
    die() {
      const p = [[rbox(1.8, 1.8, 1.8, 0.25, 2), '#fbf6e6', at(0, 0.9, 0)]], d = (x, y, z) => p.push([ball(0.18, 8, 6), '#c22c1c', at(x, y, z, 0, 0, 0, 1, 1, 1)]);
      d(0, 1.78, 0); for (const a of [-0.45, 0, 0.45]) d(a, 0.9 + a, 0.88); for (const a of [-0.45, 0.45]) { d(0.88, 0.9 + a, a); d(-0.88, 0.9 + a, -a); d(-0.88, 0.9 - a, -a); d(-0.88, 0.9 + a, a); }
      return build(p, 0.18);
    },
    paperclip(hex) {
      return build([[tube([[-0.5, 0.12, 1.4], [-0.5, 0.12, -1.3], [-0.25, 0.12, -1.75], [0.25, 0.12, -1.75], [0.5, 0.12, -1.3], [0.5, 0.12, 1.5], [0.2, 0.12, 1.95], [-0.05, 0.14, 1.95], [-0.28, 0.2, 1.5], [-0.28, 0.24, -0.9], [-0.05, 0.24, -1.25], [0.12, 0.24, -1.25], [0.27, 0.24, -0.9], [0.27, 0.24, 0.9]], 0.09, 70), hex || INK.blue]], 0);
    },
    pad(hex) { const p = []; for (let i = 0; i < 5; i++) p.push([new T.BoxGeometry(3.4, 0.16, 3.4), i % 2 ? hex : '#fff3b8', at(0, 0.08 + i * 0.16, 0, 0, i * 0.012, 0)]); p.push([new T.BoxGeometry(3.4, 0.1, 3.4), hex, at(0, 0.85, 0, 0, 0.07, 0)]); return build(p, 0.12); },
    marker(hex) { return build([[cyl(0.62, 0.62, 5.4, 18), '#fbf6e6', at(0, 0.62, 0, PI / 2, 0, 0)], [cyl(0.66, 0.66, 2.5, 18), hex, at(0, 0.64, -3.6, PI / 2, 0, 0)], [cyl(0.64, 0.64, 0.5, 18), hex, at(0, 0.63, 2.8, PI / 2, 0, 0)], [rbox(0.2, 0.16, 1.9, 0.05), hex, at(0, 1.3, -3.6)]], 0.2); },
    book() { return build([[rbox(8, 0.28, 10, 0.1), '#d9633f', at(0, 0.14, 0)], [new T.BoxGeometry(7.6, 1.0, 9.6), '#f6ecd2', at(-0.1, 0.72, 0)], [rbox(8, 0.28, 10, 0.1), '#d9633f', at(0, 1.32, 0)], [rbox(0.4, 1.45, 10, 0.14), '#c04f2f', at(-3.95, 0.72, 0)], [new T.BoxGeometry(4.2, 0.03, 2.2), '#f6ecd2', at(0.2, 1.475, -1.5)]], 0.2); },
    paperball() {
      const g = new T.IcosahedronGeometry(1.35, 2), p = g.attributes.position, v = V();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.7 - v.x * 2.1) * 0.16 + Math.sin(v.y * 7.7 + v.z * 5.9) * 0.08; v.multiplyScalar(1 + n); p.setXYZ(i, v.x, v.y + 1.15, v.z); }
      g.computeVertexNormals(); return build([[g, INK.paper]], 0.25);
    },
    tin() { return build([[cyl(1.7, 1.7, 1.1, 30), INK.pin, at(0, 0.55, 0)], [cyl(1.78, 1.78, 0.42, 30), '#f6ecd2', at(0, 1.25, 0)], [cyl(1.2, 1.2, 0.05, 24), INK.pin, at(0, 1.47, 0)], [cyl(0.7, 0.7, 0.06, 20), '#f6ecd2', at(0, 1.49, 0)]], 0.22); },
    wall: () => build([[rbox(4.7, 1.0, 0.95, 0.2, 2), INK.pink, at(0, 0.5, 0)], [rbox(1.5, 1.04, 0.99, 0.2, 2), INK.blue, at(-1.62, 0.5, 0)]], 0.22),
  };

  // the stapler is two meshes, so its jaw can open
  const stapler = {
    base: () => build([[rbox(2.5, 0.42, 6.2, 0.18, 2), '#39383f', at(0, 0.21, 0)], [rbox(1.5, 0.12, 1.2, 0.05), INK.steel, at(0, 0.48, 2.2)], [rbox(2.1, 0.9, 1.3, 0.2, 2), '#39383f', at(0, 0.7, -2.4)], [cyl(0.32, 0.32, 2.5, 14), INK.steel, at(0, 1.05, -2.4, 0, 0, PI / 2)]], 0.2),
    arm() {                                                                                      // hinge at the origin, mouth towards +z
      const s = new T.Shape(); s.moveTo(-0.9, 0.0); s.lineTo(5.0, 0.0); s.quadraticCurveTo(5.5, 0.05, 5.5, 0.55); s.quadraticCurveTo(5.45, 1.15, 4.6, 1.3); s.quadraticCurveTo(2.2, 1.75, 0.2, 1.45); s.quadraticCurveTo(-1.0, 1.25, -1.05, 0.5); s.closePath();
      const e = new T.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.2, bevelSegments: 3, curveSegments: 10 });
      const p = [[e, INK.stapler, new T.Matrix4().makeRotationY(-PI / 2).setPosition(0.85, 0.12, 0)],
        [rbox(1.35, 0.42, 5.5, 0.08), INK.steel, at(0, 0.02, 2.55)], [rbox(1.0, 0.2, 0.2, 0.04), INK.steelDark, at(0, -0.2, 5.15)], [rbox(1.2, 0.1, 1.7, 0.04), '#f4d9b0', at(0, 1.715, 2.55, 0.075, 0, 0)]];
      for (const x of [-1, 1]) p.push([ball(0.42, 14, 10), '#ffffff', at(x * 0.52, 1.42, 4.72)], [ball(0.2, 10, 8), '#1a1412', at(x * 0.46, 1.44, 5.09)], [rbox(0.98, 0.22, 0.5, 0.07), '#8e1522', at(x * 0.55, 1.82, 4.84, 0.35, 0, x * 0.38)]);
      return build(p, 0.2);
    },
  };

  // ------------------------------------------------------------------ printed surfaces
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function texture(c, repeat) {
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
    return t;
  }
  const noise = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function ruler(right) {                        // 30 cm of beech, printed on its outer edge
    const W = 512, H = 3072, cm = H / 30, c = canvas(W, H), g = c.getContext('2d'), r = noise(right ? 77 : 31);
    const e = right ? x => W - x : x => x;
    g.fillStyle = INK.wood; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 420; i++) {              // grain
      const x = r() * W, y = r() * H, l = 300 + r() * 1500, a = 0.03 + r() * 0.07;
      g.strokeStyle = r() < 0.7 ? `rgba(150,98,44,${a})` : `rgba(255,240,205,${a * 1.6})`; g.lineWidth = 1 + r() * 3;
      for (const o of [0, H, -H]) { g.beginPath(); g.moveTo(x, y + o); g.bezierCurveTo(x + (r() - 0.5) * 14, y + l * 0.3 + o, x + (r() - 0.5) * 14, y + l * 0.7 + o, x, y + l + o); g.stroke(); }
    }
    const lip = g.createLinearGradient(e(0), 0, e(64), 0); lip.addColorStop(0, 'rgba(255,247,222,.75)'); lip.addColorStop(1, 'rgba(255,247,222,0)'); g.fillStyle = lip; g.fillRect(0, 0, W, H);
    g.fillStyle = INK.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 300; i++) { const y = H - i * cm / 10, L = i % 10 === 0 ? 62 : i % 5 === 0 ? 44 : 28; g.globalAlpha = i % 10 ? 0.7 : 0.95; g.fillRect(right ? W - L : 0, y - (i % 10 ? 1 : 2), L, i % 10 ? 2.4 : 4); }
    g.globalAlpha = 0.92; g.font = '700 62px "Barlow Condensed", "Arial Narrow", sans-serif';
    for (let i = 1; i < 30; i++) g.fillText(i, e(100), H - i * cm + 3);
    g.globalAlpha = 0.34; g.save(); g.translate(e(W * 0.60), H * 0.36); g.rotate(-PI / 2); g.font = '700 54px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(right ? 'BEST  BEECH   \u00b7   30 CM' : 'STATIONERY  FRONT   \u00b7   30 CM', 0, 0); g.restore();
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(70,40,16,.75)'; g.fillRect(0, 0, W, 7); g.fillStyle = 'rgba(255,248,226,.8)'; g.fillRect(0, 7, W, 5); g.fillStyle = 'rgba(120,76,34,.35)'; g.fillRect(0, H - 12, W, 12);
    g.beginPath(); g.arc(W / 2, 74, 34, 0, 7); g.fillStyle = INK.brass; g.fill(); g.beginPath(); g.arc(W / 2, 74, 24, 0, 7); g.fillStyle = INK.matDark; g.fill();
    return texture(c, true);
  }

  function mat() {                               // cutting mat, 20 cm square
    const S = 1024, c = canvas(S, S), g = c.getContext('2d'), r = noise(5), u = S / 20;
    g.fillStyle = INK.mat; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '10,50,44'},${0.02 + r() * 0.05})`; g.lineWidth = 0.6 + r(); const x = r() * S, y = r() * S, a = r() * 7, l = 30 + r() * 170; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.strokeStyle = INK.matLine;
    for (let i = 0; i < 20; i++) { g.globalAlpha = i % 5 ? 0.20 : 0.62; g.lineWidth = i % 5 ? 1.5 : 3; g.beginPath(); g.moveTo(i * u + 1, 0); g.lineTo(i * u + 1, S); g.moveTo(0, i * u + 1); g.lineTo(S, i * u + 1); g.stroke(); }
    g.fillStyle = INK.matLine; g.globalAlpha = 0.6; g.font = '600 26px "Barlow Condensed", sans-serif';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.fillText((j * 5 + 5) % 20 || 20, i * 5 * u + 10, S - j * 5 * u - 12);
    g.globalAlpha = 1;
    return texture(c, true);
  }

  function kraft() {                             // parcel paper with a strip of tape
    const S = 256, c = canvas(S, S), g = c.getContext('2d'), r = noise(9);
    g.fillStyle = INK.kraft; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '255,226,180' : '96,58,24'},${0.05 + r() * 0.12})`; g.lineWidth = 0.8; const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 16, y + (r() - 0.5) * 16); g.stroke(); }
    g.fillStyle = 'rgba(244,226,180,.88)'; g.fillRect(S * 0.37, 0, S * 0.26, S); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(S * 0.37, 0, 5, S);
    g.strokeStyle = 'rgba(90,52,20,.55)'; g.lineWidth = 7; g.strokeRect(0, 0, S, S);
    return texture(c);
  }

  function hatch() {                             // red-pen shading: the stapler is about to fire down this lane
    const S = 256, c = canvas(S, S), g = c.getContext('2d'); g.strokeStyle = '#e0202f'; g.lineWidth = 30; g.lineCap = 'round';
    for (let i = -2; i < 5; i++) { g.beginPath(); g.moveTo(i * 85 - 30, S + 30); g.lineTo(i * 85 + S + 30, -30); g.stroke(); }
    return texture(c, true);
  }

  // icons, drawn in a 100 x 100 box
  const icon = {
    recruits(g) { g.beginPath(); g.moveTo(14, 58); g.bezierCurveTo(14, 18, 86, 18, 86, 58); g.closePath(); g.fill(); g.fillRect(6, 56, 88, 9); g.beginPath(); g.arc(50, 66, 20, 0, PI); g.fill(); g.fillRect(28, 88, 44, 8); },
    rapid(g) { for (let i = 0; i < 3; i++) { const x = 12 + i * 28; g.beginPath(); g.moveTo(x, 40); g.quadraticCurveTo(x + 10, 6, x + 20, 40); g.lineTo(x + 20, 82); g.lineTo(x, 82); g.closePath(); g.fill(); g.fillRect(x - 2, 86, 24, 8); } },
    rounds(g) { g.beginPath(); g.moveTo(26, 46); g.quadraticCurveTo(50, -18, 74, 46); g.lineTo(74, 80); g.lineTo(26, 80); g.closePath(); g.fill(); g.fillRect(20, 85, 60, 10); },
    bazooka(g) { g.save(); g.translate(50, 52); g.rotate(-0.6); g.fillRect(-46, -9, 66, 18); g.fillRect(-52, -15, 12, 30); g.beginPath(); g.moveTo(22, -15); g.lineTo(52, 0); g.lineTo(22, 15); g.closePath(); g.fill(); g.fillRect(-14, 8, 9, 20); g.restore(); },
    eraser(g) { g.save(); g.translate(50, 52); g.rotate(-0.35); g.fillRect(-42, -22, 40, 44); g.globalAlpha *= 0.55; g.fillRect(2, -22, 40, 44); g.restore(); },
    brass(g) { g.beginPath(); g.arc(50, 50, 46, 0, 7); g.moveTo(89, 50); g.arc(50, 50, 39, 0, 7); g.fill('evenodd'); g.beginPath(); g.arc(50, 50, 33, 0, 7); star(g, 50, 51, 25, 11, 5); g.fill('evenodd'); },
    // and one for each perk
    box(g) { g.beginPath(); g.moveTo(31, 42); g.bezierCurveTo(31, 10, 69, 10, 69, 42); g.closePath(); g.fill(); poly(g, [16, 50, 1, 33, 13, 24, 30, 46]); poly(g, [84, 50, 99, 33, 87, 24, 70, 46]); g.fillRect(16, 52, 68, 42); },
    sharp(g) { g.save(); g.translate(50, 50); g.rotate(-PI / 4); g.fillRect(-50, -13, 13, 26); g.fillRect(-32, -13, 44, 26); poly(g, [17, -13, 38, -5, 38, 5, 17, 13]); poly(g, [42, -4, 53, 0, 42, 4]); g.restore(); },
    opener(g) { g.save(); g.translate(50, 50); g.rotate(-PI / 4); poly(g, [-12, -9, 34, -9, 54, 0, 34, 9, -12, 9]); g.fillRect(-20, -17, 6, 34); g.beginPath(); g.roundRect(-52, -9, 29, 18, 8); g.fill(); g.restore(); },
    carbon(g) { poly(g, [34, 6, 92, 6, 92, 72, 78, 72, 78, 20, 34, 20]); g.beginPath(); g.rect(8, 27, 62, 67); g.rect(34, 40, 10, 41); g.rect(18, 55.5, 16, 10); g.rect(44, 55.5, 16, 10); g.fill('evenodd'); },
    popper(g) { poly(g, [6, 95, 30, 40, 61, 70]); for (const [x, y, r] of [[44, 20, 6], [82, 58, 6], [68, 34, 7], [88, 16, 5]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } poly(g, [58, 8, 68, 12, 60, 24, 51, 20]); poly(g, [80, 34, 92, 30, 96, 40, 84, 44]); poly(g, [66, 52, 76, 48, 82, 40, 88, 46, 80, 56, 70, 60]); },
    polish(g) { g.beginPath(); g.arc(42, 58, 36, 0, 7); star(g, 42, 59, 24, 10, 5); g.fill('evenodd'); g.beginPath(); star(g, 82, 20, 18, 5, 4); star(g, 93, 50, 9, 3, 4); g.fill(); },
    stub(g) { icon.eraser(g); },
    fluid(g) { g.fillRect(36, 4, 28, 19); g.fillRect(41, 26, 18, 8); g.beginPath(); g.moveTo(41, 37); g.lineTo(59, 37); g.quadraticCurveTo(80, 40, 80, 56); g.lineTo(80, 88); g.quadraticCurveTo(80, 95, 73, 95); g.lineTo(27, 95); g.quadraticCurveTo(20, 95, 20, 88); g.lineTo(20, 56); g.quadraticCurveTo(20, 40, 41, 37); g.closePath(); g.rect(31, 58, 38, 24); g.fill('evenodd'); },
    remover(g) { for (const m of [1, -1]) { g.save(); g.translate(50, 0); g.scale(m, 1); g.beginPath(); g.moveTo(5, 24); g.bezierCurveTo(34, 8, 50, 30, 45, 58); g.quadraticCurveTo(42, 78, 8, 92); g.quadraticCurveTo(26, 72, 25, 56); g.quadraticCurveTo(24, 42, 5, 44); g.closePath(); g.fill(); g.restore(); } g.beginPath(); g.arc(50, 16, 10, 0, 7); g.fill(); },
    tape(g) { g.beginPath(); g.arc(44, 44, 38, 0, 7); g.moveTo(61, 44); g.arc(44, 44, 17, 0, 7); g.fill('evenodd'); poly(g, [44, 86, 94, 86, 99, 89.5, 94, 93, 99, 96.5, 94, 100, 44, 100]); g.fillRect(44, 80, 20, 12); },
    punch(g) { g.beginPath(); g.moveTo(16, 5); g.lineTo(64, 5); g.lineTo(84, 25); g.lineTo(84, 95); g.lineTo(16, 95); g.closePath(); for (const y of [32, 68]) { g.moveTo(47, y); g.arc(36, y, 11, 0, 7); } g.fill('evenodd'); },
    band(g) { g.save(); g.translate(50, 50); g.rotate(-0.6); g.beginPath(); g.ellipse(0, 0, 50, 25, 0, 0, 7); g.moveTo(40, 0); g.ellipse(0, 0, 40, 15, 0, 0, 7); g.fill('evenodd'); g.restore(); },
    glue(g) { g.beginPath(); g.roundRect(28, 46, 44, 50, 6); g.rect(28, 60, 44, 6); g.fill('evenodd'); g.fillRect(33, 34, 34, 9); g.beginPath(); g.roundRect(37, 5, 26, 26, [11, 11, 2, 2]); g.fill(); },
  };
  function poly(g, p) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.closePath(); g.fill(); }
  function star(g, x, y, r, q, n) { for (let i = 0; i < n * 2; i++) { const a = -PI / 2 + i * PI / n, d = i % 2 ? q : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); }
  // an icon on a round sticker, as a canvas `size` pixels across
  function badge(id, hex, size, rim) {
    const c = canvas(size, size), g = c.getContext('2d'), h = size / 2; if (rim) { g.fillStyle = INK.paper; g.beginPath(); g.arc(h, h, h * 0.96, 0, 7); g.fill(); }
    g.fillStyle = hex; g.beginPath(); g.arc(h, h, h * (rim ? 0.86 : 1), 0, 7); g.fill(); const k = h * (rim ? 0.0104 : 0.0118); g.translate(h - 50 * k, h - 51 * k); g.scale(k, k); g.fillStyle = '#fffdf4'; icon[id](g); return c;
  }

  // The big number on the front of a parcel. Redrawn only when it changes.
  function tag() {
    const c = canvas(320, 224), g = c.getContext('2d'), t = texture(c); t.generateMipmaps = true;
    return { t, last: '', draw(n, kind) {
      const key = n + kind; if (key === this.last) return; this.last = key;
      g.clearRect(0, 0, 320, 224); g.fillStyle = INK.paper; g.beginPath(); g.roundRect(4, 4, 312, 216, 18); g.fill();
      g.strokeStyle = INK.pin; g.lineWidth = 9; g.beginPath(); g.roundRect(13, 13, 294, 198, 11); g.stroke();
      g.fillStyle = '#241a14'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const s = String(n); g.font = `${s.length > 3 ? 112 : s.length > 2 ? 136 : 162}px "Saira Stencil One", Impact, sans-serif`; g.fillText(s, 160, 122);
      t.needsUpdate = true;
    } };
  }

  function note() {                              // a sticky note with marker pen on it
    const c = canvas(512, 288), g = c.getContext('2d'), t = texture(c);
    return { t, last: '', draw(text, good) {
      const key = text + good; if (key === this.last) return; this.last = key;
      const a = good ? INK.good : INK.bad; g.clearRect(0, 0, 512, 288); g.fillStyle = a; g.fillRect(0, 0, 512, 288);
      const sh = g.createLinearGradient(0, 0, 0, 288); sh.addColorStop(0, 'rgba(0,0,0,.10)'); sh.addColorStop(0.22, 'rgba(255,255,255,.10)'); sh.addColorStop(0.7, 'rgba(255,255,255,.22)'); sh.addColorStop(1, 'rgba(0,0,0,.07)'); g.fillStyle = sh; g.fillRect(0, 0, 512, 288);
      g.fillStyle = good ? '#0d3b4a' : '#5c0a2b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(256, 150); g.rotate(-0.035);
      g.font = `${text.length > 5 ? 92 : text.length > 3 ? 150 : 196}px "Permanent Marker", "Comic Sans MS", cursive`; g.fillText(text, 0, 0); g.restore(); t.needsUpdate = true;
    }, perk(p) {                                 // a yellow one: a perk on offer
      if (this.last === p.id) return; this.last = p.id;
      g.clearRect(0, 0, 512, 288); const sh = g.createLinearGradient(0, 0, 0, 288); sh.addColorStop(0, '#f3d24b'); sh.addColorStop(0.24, '#ffe680'); sh.addColorStop(1, '#ffdf5e'); g.fillStyle = sh; g.fillRect(0, 0, 512, 288);
      g.save(); g.translate(194, 14); g.scale(1.24, 1.24); g.fillStyle = p.hex; icon[p.id](g); g.restore();
      g.fillStyle = '#3a2408'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(256, 0); g.rotate(-0.02); g.font = '62px "Permanent Marker", "Comic Sans MS", cursive';
      const [a, b] = p.name.split(' '); g.fillText(a, 0, 180); g.fillText(b, 0, 244); g.restore(); t.needsUpdate = true;
    } };
  }

  function strip() {                             // sticky tape, laid across both rulers
    const c = canvas(1024, 512), g = c.getContext('2d'), r = noise(23), Z = 26;
    g.beginPath(); g.moveTo(Z, 0); for (let y = 0; y < 512; y += 32) { g.lineTo(2, y + 16); g.lineTo(Z, y + 32); } g.lineTo(1024 - Z, 512); for (let y = 512; y > 0; y -= 32) { g.lineTo(1022, y - 16); g.lineTo(1024 - Z, y - 32); } g.closePath(); g.clip();
    g.fillStyle = 'rgba(246,232,176,.62)'; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 26; i++) { const y = r() * 512, h = 2 + r() * 16; g.fillStyle = `rgba(255,255,255,${0.08 + r() * 0.22})`; g.fillRect(0, y, 1024, h); }
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(0, 0, 1024, 9); g.fillRect(0, 503, 1024, 9);
    for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(150,118,50,${0.10 + r() * 0.15})`; g.lineWidth = 1 + r() * 2; const x = r() * 1024, y = r() * 512; g.beginPath(); g.ellipse(x, y, 5 + r() * 26, 3 + r() * 9, r() * 3, 0, 7); g.stroke(); }   // trapped air
    return texture(c);
  }

  function flag(text) {                          // paper flag marking your best run
    const c = canvas(256, 128), g = c.getContext('2d'); g.fillStyle = INK.paper; g.fillRect(0, 0, 256, 128); g.fillStyle = INK.pin; g.fillRect(0, 0, 256, 18);
    g.fillStyle = '#241a14'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '40px "Permanent Marker", cursive'; g.fillText('Your best', 128, 48); g.font = '46px "Permanent Marker", cursive'; g.fillText(text, 128, 95);
    return texture(c);
  }

  root.Toys = { INK, models, stapler, ruler, mat, kraft, hatch, strip, tag, note, flag, icon, badge };
})(self);
