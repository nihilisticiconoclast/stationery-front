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
    dot() {                                                                                      // a full stop, with opinions
      const p = [[ball(0.48, 14, 10), '#1f1d24', at(0, 0.48, 0)], [ball(0.12, 6, 5), '#8d8a99', at(-0.17, 0.80, 0.16)]];
      for (const s of [-1, 1]) p.push([ball(0.13, 8, 6), '#ffffff', at(s * 0.17, 0.58, 0.38)], [ball(0.068, 6, 5), '#1a1412', at(s * 0.15, 0.57, 0.485)], [new T.BoxGeometry(0.24, 0.055, 0.08), '#5a5666', at(s * 0.18, 0.72, 0.42, 0.2, 0, s * 0.42)]);
      return build(p, 0.1);
    },
    wool() {                                                                                     // a ball of it, centred on the origin
      const p = [[ball(1.08, 16, 12), '#c8456a']], hues = ['#e8658a', '#d9537a', '#f07d9c'];
      for (let i = 0; i < 15; i++) { const a = i * 2.4, b = i * 0.83; p.push([new T.TorusGeometry(1.10 - (i % 5) * 0.075, 0.085, 5, 22), hues[i % 3], at(Math.sin(a) * (i % 5) * 0.11, Math.cos(b) * (i % 5) * 0.11, Math.sin(b * 2) * (i % 5) * 0.10, a, b, 0)]); }
      return build(p, 0);
    },
    trophy() {
      const g = '#eab23a', d = '#b98216', p = [[lathe([[0, 1.55], [0.35, 1.6], [0.95, 2.1], [1.35, 2.9], [1.5, 3.9], [1.62, 4.0], [1.5, 4.05], [1.32, 3.9], [1.1, 3.1], [0, 2.5]], 22), g], [lathe([[0, 0.7], [0.75, 0.72], [0.5, 0.95], [0.2, 1.2], [0.22, 1.6], [0, 1.62]], 18), g], [rbox(2.3, 0.7, 2.3, 0.14), '#2a2226', at(0, 0.35, 0)], [rbox(1.5, 0.36, 0.1, 0.04), g, at(0, 0.36, 1.17)]];
      for (const x of [-1, 1]) p.push([tube([[x * 1.42, 3.7, 0], [x * 2.2, 3.75, 0], [x * 2.25, 2.95, 0], [x * 1.55, 2.4, 0], [x * 1.05, 2.35, 0]], 0.13, 16), d]);
      const st = new T.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? 0.24 : 0.56; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } p.push([new T.ExtrudeGeometry(st, { depth: 0.12, bevelEnabled: false }), '#fff0b8', at(0, 3.15, 1.28, -0.24, 0, 0)]);
      return build(p, 0.22);
    },
    plate() {                                                                                    // a name plate. The name goes on the sloping front
      const sh = new T.Shape(); sh.moveTo(-0.75, 0); sh.lineTo(0.85, 0); sh.lineTo(0.12, 1.55); sh.lineTo(-0.12, 1.55); sh.closePath();
      return build([[new T.ExtrudeGeometry(sh, { depth: 4.6, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }), '#5b3524', new T.Matrix4().makeRotationY(-PI / 2).setPosition(2.3, 0, 0)], [rbox(4.1, 1.18, 0.06, 0.03), '#eab23a', at(0, 0.76, 0.52, -0.44, 0, 0)]], 0.2);
    },
    cradle() {                                                                                   // Newton's
      const st = '#c9d0d4', p = [[rbox(5.4, 0.5, 4.0, 0.16), '#2b2226', at(0, 0.25, 0)]];
      for (const z of [-1.7, 1.7]) p.push([tube([[-2.4, 0.4, z], [-2.4, 4.4, z], [-2.2, 4.6, z], [2.2, 4.6, z], [2.4, 4.4, z], [2.4, 0.4, z]], 0.12, 30), st]);
      for (let i = 0; i < 5; i++) { const out = i === 0, x = -1.72 + i * 0.86, bx = out ? x - 1.5 : x, y = out ? 1.95 : 1.55; p.push([ball(0.43, 14, 10), '#e6ebee', at(bx, y, 0)], [limb(V(x, 4.55, 1.7), V(bx, y + 0.4, 0), 0.02, 4), st], [limb(V(x, 4.55, -1.7), V(bx, y + 0.4, 0), 0.02, 4), st]); }
      return build(p, 0.2);
    },
    cactus() {
      const g = '#4f9a5b', p = [[lathe([[0, 0], [1.25, 0], [1.6, 2.0], [1.75, 2.0], [1.75, 2.45], [1.45, 2.45], [1.4, 2.2], [0, 2.2]], 18), '#c8643c'], [cyl(1.4, 1.4, 0.1, 16), '#6b4a33', at(0, 2.22, 0)], [new T.CapsuleGeometry(0.95, 2.3, 5, 12), g, at(0, 4.0, 0)]];
      p.push([limb(V(0.7, 3.7, 0), V(1.75, 3.9, 0), 0.42, 8), g], [limb(V(1.75, 3.9, 0), V(1.85, 5.0, 0), 0.42, 8), g], [limb(V(-0.7, 4.3, 0), V(-1.6, 4.4, 0), 0.36, 8), g], [limb(V(-1.6, 4.4, 0), V(-1.7, 5.2, 0), 0.36, 8), g], [ball(0.42, 8, 6), '#ff8fb0', at(0.15, 6.15, 0.1, 0, 0, 0, 1.2, 0.8, 1.2)]);
      for (let i = 0; i < 8; i++) { const a = i * PI / 4; p.push([rbox(0.07, 3.0, 0.07, 0.02), '#e8f3d6', at(Math.cos(a) * 0.95, 4.0, Math.sin(a) * 0.95)]); }
      return build(p, 0.25);
    },
    globe() {
      const p = [[cyl(1.5, 1.7, 0.4, 20), '#5b3524', at(0, 0.2, 0)], [cyl(0.2, 0.3, 0.9, 10), INK.brass, at(0, 0.8, 0)], [ball(1.95, 24, 18), '#4aa3cf', at(0, 3.25, 0)], [new T.TorusGeometry(2.25, 0.10, 6, 30, PI * 1.12), INK.brass, at(0, 3.25, 0, 0, 0, -PI * 0.56 - 0.4)]];
      for (const [a, b, w, h] of [[0.3, 0.5, 1.1, 0.8], [0.7, -0.35, 0.6, 1.0], [2.1, 0.45, 1.3, 0.7], [2.6, -0.2, 0.8, 0.9], [3.9, 0.55, 1.2, 0.6], [4.6, -0.5, 0.7, 0.5], [5.5, 0.1, 0.7, 1.1]]) p.push([ball(1.0, 9, 6), '#7dbb5a', at(Math.cos(a) * Math.cos(b) * 1.2, 3.25 + Math.sin(b) * 1.2, Math.sin(a) * Math.cos(b) * 1.2, 0, 0, 0, w, h, w)]);
      return build(p, 0.2);
    },
    golf: () => new T.SphereGeometry(1.5, 28, 20),                                               // the dimples are in its texture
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
    mug(hex) {
      const o = lathe([[0, 0], [1.75, 0], [1.95, 0.15], [2.0, 0.5], [2.0, 4.1], [1.93, 4.25], [1.80, 4.2], [1.78, 3.6], [0, 3.6]], 28);
      return build([[o, '#f4efe2'], [cyl(1.77, 1.77, 0.06, 24), '#5b341c', at(0, 3.62, 0)], [new T.TorusGeometry(1.05, 0.24, 8, 18, PI * 1.1), '#f4efe2', at(1.85, 2.2, 0, 0, 0, -PI * 0.55)], [cyl(2.015, 2.015, 0.5, 28), hex || INK.pin, at(0, 1.1, 0)]], 0.25);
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
    book(a, b) { a = a || '#d9633f'; b = b || '#c04f2f'; return build([[rbox(8, 0.28, 10, 0.1), a, at(0, 0.14, 0)], [new T.BoxGeometry(7.6, 1.0, 9.6), '#f6ecd2', at(-0.1, 0.72, 0)], [rbox(8, 0.28, 10, 0.1), a, at(0, 1.32, 0)], [rbox(0.4, 1.45, 10, 0.14), b, at(-3.95, 0.72, 0)], [new T.BoxGeometry(4.2, 0.03, 2.2), '#f6ecd2', at(0.2, 1.475, -1.5)]], 0.2); },
    paperball() {
      const g = new T.IcosahedronGeometry(1.35, 2), p = g.attributes.position, v = V();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.7 - v.x * 2.1) * 0.16 + Math.sin(v.y * 7.7 + v.z * 5.9) * 0.08; v.multiplyScalar(1 + n); p.setXYZ(i, v.x, v.y + 1.15, v.z); }
      g.computeVertexNormals(); return build([[g, INK.paper]], 0.25);
    },
    tin() { return build([[cyl(1.7, 1.7, 1.1, 30), INK.pin, at(0, 0.55, 0)], [cyl(1.78, 1.78, 0.42, 30), '#f6ecd2', at(0, 1.25, 0)], [cyl(1.2, 1.2, 0.05, 24), INK.pin, at(0, 1.47, 0)], [cyl(0.7, 0.7, 0.06, 20), '#f6ecd2', at(0, 1.49, 0)]], 0.22); },
    inkwell() {                                                                                  // with a quill in it
      const p = [[rbox(2.9, 2.0, 2.9, 0.4, 2), '#2f3b45', at(0, 1.0, 0)], [cyl(0.72, 0.9, 0.7, 18), '#2f3b45', at(0, 2.25, 0)], [cyl(0.86, 0.86, 0.3, 18), INK.brass, at(0, 2.66, 0)], [cyl(0.6, 0.6, 0.05, 16), '#14181c', at(0, 2.83, 0)]];
      p.push([limb(V(0.1, 2.4, 0), V(1.9, 7.4, -0.5), 0.07), '#efe6d2']); const f = new T.SphereGeometry(1, 10, 8); p.push([f, '#fbf6e6', at(1.55, 6.3, -0.38, 0.1, 0, -0.35, 0.62, 2.5, 0.10)]);
      return build(p, 0.2);
    },
    watch() { const p = [[cyl(1.75, 1.75, 0.5, 34), INK.brass, at(0, 0.25, 0)], [cyl(1.5, 1.5, 0.06, 30), '#fbf6e6', at(0, 0.53, 0)], [cyl(0.34, 0.34, 0.5, 12), INK.brassDark, at(0, 0.25, -1.95, PI / 2, 0, 0)], [new T.TorusGeometry(0.5, 0.1, 7, 18), INK.brass, at(0, 0.25, -2.6, PI / 2, 0, 0)], [new T.BoxGeometry(0.12, 0.05, 1.1), INK.ink, at(0.02, 0.58, -0.5)], [new T.BoxGeometry(0.75, 0.05, 0.14), INK.ink, at(0.34, 0.58, 0.05, 0, 0.5, 0)]]; for (let i = 0; i < 12; i++) p.push([new T.BoxGeometry(0.08, 0.04, i % 3 ? 0.18 : 0.32), INK.ink, at(Math.sin(i * PI / 6) * 1.25, 0.57, Math.cos(i * PI / 6) * 1.25, 0, i * PI / 6, 0)]); return build(p, 0.15); },
    envelope() { return build([[new T.BoxGeometry(6.2, 0.10, 4.0), '#f3e3bd', at(0, 0.05, 0)], [new T.BoxGeometry(6.2, 0.05, 4.0), '#fbf0d2', at(0.25, 0.13, 0.2, 0, 0.09, 0)], [new T.CylinderGeometry(0.01, 3.1, 0.02, 3, 1), '#ead6a8', at(0.25, 0.17, -0.6, 0, 0.09 + PI, 0, 1.0, 1, 0.62)], [cyl(0.55, 0.62, 0.18, 14), '#a8281f', at(0.25, 0.22, 0.42)], [cyl(0.36, 0.36, 0.05, 10), '#c23a2f', at(0.25, 0.33, 0.42)]], 0); },
    pen() { return build([[cyl(0.42, 0.36, 4.6, 16), '#24303a', at(0, 0.44, 0.6, PI / 2, 0, 0)], [cyl(0.46, 0.46, 0.3, 16), INK.brass, at(0, 0.44, -1.8, PI / 2, 0, 0)], [cyl(0.30, 0.36, 1.1, 14), '#14181c', at(0, 0.44, -2.45, -PI / 2, 0, 0)], [new T.CylinderGeometry(0.03, 0.27, 1.2, 5), INK.brass, at(0, 0.40, -3.55, -PI / 2, 0, 0, 1, 1, 0.45)], [rbox(0.16, 0.12, 1.9, 0.04), INK.brass, at(0, 0.90, 1.9)]], 0.2); },
    can(hex) { return build([[cyl(1.35, 1.35, 4.3, 26), hex || '#d8508a', at(0, 2.35, 0)], [cyl(1.12, 1.35, 0.3, 26), INK.steel, at(0, 4.65, 0)], [cyl(1.35, 1.12, 0.3, 26), INK.steel, at(0, 0.15, 0)], [cyl(1.365, 1.365, 1.0, 26), '#fbf6e6', at(0, 2.6, 0)], [cyl(1.0, 1.0, 0.05, 20), INK.steelDark, at(0, 4.79, 0)], [rbox(0.35, 0.06, 0.7, 0.02), INK.steel, at(0, 4.85, 0.2)]], 0.2); },
    clock() { return build([[rbox(6.4, 2.9, 2.6, 0.35, 2), '#26222b', at(0, 1.5, 0)], [rbox(5.6, 1.9, 0.12, 0.04), '#120d12', at(0, 1.55, 1.30)], [rbox(1.6, 0.22, 0.7, 0.08), '#a59cb0', at(0, 3.0, 0)]], 0.2); },
    scrunch() {                                                                                  // a ball of paper that rolls, so it's centred on the origin
      const g = new T.IcosahedronGeometry(0.8, 2), p = g.attributes.position, v = V();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 8.1 + v.y * 5.3) * Math.cos(v.z * 7.7 - v.x * 3.1) * 0.15 + Math.sin(v.y * 12.7 + v.z * 9.9) * 0.08; v.multiplyScalar(1 + n); p.setXYZ(i, v.x, v.y, v.z); }
      const f = g.toNonIndexed(); f.computeVertexNormals(); return build([[f, INK.paper], [new T.BoxGeometry(0.5, 0.02, 0.05), '#7d93b0', at(0.1, 0.80, 0.1, 0.2, 0.4, 0)], [new T.BoxGeometry(0.6, 0.02, 0.05), '#7d93b0', at(-0.05, 0.79, -0.12, 0, 0.4, 0.1)], [new T.BoxGeometry(0.05, 0.5, 0.02), '#7d93b0', at(0.2, -0.1, 0.78, 0, 0, 0.7)], [new T.BoxGeometry(0.05, 0.6, 0.02), '#7d93b0', at(-0.12, 0.1, -0.79, 0, 0, 0.6)]], 0);
    },
    ribbon: () => build([[new T.BoxGeometry(0.40, 0.03, 4.6), '#ffffff', at(0, 0, 0)], [new T.BoxGeometry(0.22, 0.034, 0.9), '#8fa3bd', at(0, 0, 1.2)], [new T.BoxGeometry(0.22, 0.034, 1.3), '#8fa3bd', at(0, 0, -0.7)]], 0),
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

  // The shredder. Its front is at z = 0 and it straddles both rulers, which run in through its two mouths.
  const shredder = {
    body() {
      const shell = '#f0e6cf', trim = '#5d574f', dark = '#17151a', p = [];
      p.push([rbox(15.2, 5.0, 5.4, 0.6, 2), shell, at(0, 5.6, -2.95)], [rbox(15.6, 0.7, 5.8, 0.3, 2), '#d8cbad', at(0, 8.15, -2.95)]);
      for (const x of [-1, 1]) p.push([rbox(1.95, 3.5, 5.3, 0.25, 2), shell, at(x * 6.6, 1.55, -2.95)], [rbox(2.2, 0.3, 5.6, 0.1), trim, at(x * 6.6, -0.15, -2.95)]);
      p.push([rbox(0.42, 3.3, 5.0, 0.1), '#cbbd9d', at(0, 1.55, -2.9)], [new T.BoxGeometry(11.4, 3.4, 0.2), dark, at(0, 1.5, -4.6)], [new T.BoxGeometry(11.4, 0.2, 4.6), dark, at(0, 3.02, -2.6)]);
      p.push([rbox(11.9, 0.5, 0.7, 0.16, 2), trim, at(0, 3.2, -0.02)]);                                     // lip over the mouths
      p.push([new T.BoxGeometry(10.4, 0.1, 0.8), dark, at(0, 8.52, -2.7)]);
      for (let i = 0; i < 4; i++) p.push([rbox(2.0, 0.16, 0.12, 0.05), '#b9ab89', at(5.95, 5.3 - i * 0.36, -0.22)]);
      return build(p, 0.16);
    },
    face() {                                                                                               // the parts that stay the same colour on every desk
      const p = [], trim = '#5d574f';                                                                      // a letter it hasn't finished
      const sheet = at(0.7, 10.5, -2.7, -0.13, 0, 0.05); p.push([new T.BoxGeometry(6.4, 4.4, 0.06), INK.paper, sheet]);
      for (let i = 0; i < 6; i++) p.push([new T.BoxGeometry(i % 3 === 2 ? 3.0 : 4.9, 0.14, 0.09), i ? '#8fa3bd' : '#b3231a', sheet.clone().multiply(at(i % 3 === 2 ? -0.95 : 0, 1.6 - i * 0.55, 0))]);
      for (const x of [-1, 1]) p.push([ball(1.02, 18, 14), '#ffffff', at(x * 2.35, 5.75, -0.10)], [rbox(2.9, 0.62, 0.95, 0.18, 2), '#3a3634', at(x * 2.5, 6.92, 0.42, 0.25, 0, x * 0.30)]);
      p.push([cyl(0.62, 0.62, 0.25, 20), trim, at(6.0, 6.55, -0.22, PI / 2, 0, 0)], [cyl(0.46, 0.46, 0.35, 20), INK.pin, at(6.0, 6.55, -0.12, PI / 2, 0, 0)]);
      return build(p, 0.05);
    },
    shutter() { const p = [[rbox(5.3, 3.25, 0.2, 0.08), '#d6c8a8', at(0, 0, 0)]]; for (let i = 0; i < 5; i++) p.push([rbox(5.0, 0.18, 0.2, 0.06), '#b7a986', at(0, -1.2 + i * 0.6, 0.12)]); return build(p, 0); },
    roller() {                                                                                             // toothed discs on a spindle, lying along x
      const p = [[cyl(0.42, 0.42, 5.3, 12), '#4b4a50', at(0, 0, 0, 0, 0, PI / 2)]], sh = new T.Shape(); for (let i = 0; i < 18; i++) { const a = i * PI / 9, r = i % 2 ? 0.70 : 1.02, b = a - (i % 2 ? 0 : 0.10); sh[i ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); } sh.closePath();
      for (let i = 0; i < 9; i++) p.push([new T.ExtrudeGeometry(sh, { depth: 0.26, bevelEnabled: false }), i % 2 ? '#8f989c' : INK.steel, at(-2.45 + i * 0.58, 0, 0, i * 0.35, PI / 2, 0)]);
      return build(p, 0);
    },
    pupils: () => build([[ball(0.50, 14, 10), '#17120f', at(-2.2, 5.62, 0.62)], [ball(0.50, 14, 10), '#17120f', at(2.2, 5.62, 0.62)]], 0),
  };

  // The typewriter stands where the shredder does. Its ribbon spools are its eyes and its keys are its teeth.
  const typewriter = {
    body() {
      const black = '#2a2c33', lit = '#454955', gold = '#dba83c', p = [];
      p.push([rbox(15.4, 1.3, 10.2, 0.45, 2), black, at(0, 0.65, -5.3)], [rbox(14.8, 5.2, 4.8, 1.0, 2), black, at(0, 3.7, -7.8)]);
      for (const x of [-1, 1]) {
        p.push([rbox(1.3, 3.0, 7.4, 0.55, 2), black, at(x * 6.95, 1.95, -4.5, 0.30, 0, 0)], [rbox(0.12, 0.12, 6.6, 0.05), gold, at(x * 7.25, 3.42, -4.3, 0.30, 0, 0)]);
        p.push([cyl(2.05, 2.05, 0.5, 30), '#17171c', at(x * 3.35, 6.35, -5.15, 1.02, 0, 0)], [cyl(2.12, 2.12, 0.16, 30), INK.steel, at(x * 3.35, 6.47, -4.93, 1.02, 0, 0)], [cyl(1.62, 1.62, 0.3, 28), '#ffffff', at(x * 3.35, 6.52, -4.86, 1.02, 0, 0)]);   // the whites of its eyes
        p.push([rbox(3.9, 0.62, 0.9, 0.2, 2), lit, at(x * 3.35, 8.0, -5.1, 0.35, 0, x * 0.30)]);
      }
      p.push([rbox(2.6, 0.5, 0.5, 0.16), '#17171c', at(0, 6.3, -5.3)]);                                      // the ribbon, bridging the two
      p.push([rbox(12.2, 0.1, 0.1, 0.04), gold, at(0, 5.05, -5.36)], [rbox(12.2, 0.1, 0.1, 0.04), gold, at(0, 3.45, -5.36)]);
      const key = (x, y, z) => p.push([cyl(0.62, 0.62, 0.16, 18), INK.steel, at(x, y, z, 0.5, 0, 0)], [cyl(0.52, 0.52, 0.12, 18), '#fbf3df', at(x, y + 0.09, z + 0.05, 0.5, 0, 0)], [cyl(0.10, 0.10, 1.1, 5), '#17171c', at(x, y - 0.55, z - 0.35)]);
      typewriter.keys((x, y, z) => key(x, y, z));
      p.push([rbox(6.4, 0.34, 0.72, 0.15, 2), '#17171c', at(0, 1.20, 0.05, 0.4, 0, 0)]);
      return build(p, 0.12);
    },
    keys(f) { [['QWERTYUIOP', 3.25, -3.25], ['ASDFGHJKL', 2.52, -2.10], ['ZXCVBNM', 1.80, -0.95]].forEach(([row, y, z], r) => [...row].forEach((ch, i) => f((i - (row.length - 1) / 2) * 1.32 + (r === 2 ? -0.3 : 0), y, z, ch))); },
    letters() {                                                                                              // what's printed on the keys: one quad each, cut from an alphabet
      const pos = [], uv = [], m = new T.Matrix4(), v = V();
      typewriter.keys((x, y, z, ch) => {
        const k = ch.charCodeAt(0) - 65, u0 = (k % 7) / 7, v1 = 1 - Math.floor(k / 7) / 4, a = 0.42; m.copy(at(x, y + 0.155, z + 0.085, 0.5 - PI / 2, 0, 0));
        for (const [px, py] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(px * a, py * a, 0.012).applyMatrix4(m); pos.push(v.x, v.y, v.z); uv.push(u0 + (px + 1) / 14, v1 - (1 - py) / 8); }
      });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
    },
    pupils: () => build([[ball(0.60, 16, 12), '#17120f', at(-3.35, 6.78, -4.55, 0, 0, 0, 1, 1, 0.6)], [ball(0.60, 16, 12), '#17120f', at(3.35, 6.78, -4.55, 0, 0, 0, 1, 1, 0.6)]], 0),
    carriage() {                                                                                             // slides along the top. The paper is part of it
      const p = [[cyl(0.85, 0.85, 15.6, 22), '#1b1b20', at(0, 0, 0, 0, 0, PI / 2)], [new T.BoxGeometry(9.6, 7.6, 0.06), INK.paper, at(0, 3.9, -0.95, -0.10, 0, 0)], [cyl(0.11, 0.11, 13.6, 8), INK.steel, at(0, 1.05, 0.75, 0, 0, PI / 2)]];
      for (const x of [-1, 1]) p.push([rbox(0.55, 2.0, 2.3, 0.2), '#2a2c33', at(x * 7.6, 0.1, 0)], [cyl(1.0, 1.0, 0.9, 20), '#2a2c33', at(x * 8.5, 0, 0, 0, 0, PI / 2)], [cyl(0.6, 0.6, 0.12, 16), INK.brass, at(x * 9.0, 0, 0, 0, 0, PI / 2)], [cyl(0.24, 0.24, 0.6, 10), '#17171c', at(x * 2.6, 1.05, 0.75, 0, 0, PI / 2)]);
      p.push([tube([[-7.6, 0.5, 0.9], [-8.8, 1.0, 1.8], [-9.6, 1.9, 2.9], [-9.7, 2.6, 3.7]], 0.17, 16), INK.steel], [ball(0.34, 10, 8), INK.steel, at(-9.7, 2.65, 3.8)]);
      return build(p, 0.05);
    },
    bell: () => build([[lathe([[0, -0.1], [2.0, -0.14], [2.05, 0.02], [1.72, 0.35], [1.55, 1.15], [1.15, 1.85], [0.55, 2.2], [0, 2.25]], 28), '#f2bb3d'], [ball(0.34, 12, 9), '#ffe39a', at(0, 2.42, 0)], [new T.TorusGeometry(1.74, 0.07, 6, 30), '#b98216', at(0, 0.42, 0, PI / 2, 0, 0)]], 0.18),
    spring() { const n = 70, q = []; for (let i = 0; i <= n; i++) { const a = i / n * PI * 9; q.push([Math.cos(a) * 0.72, i / n, Math.sin(a) * 0.72]); } return build([[new T.TubeGeometry(new T.CatmullRomCurve3(q.map(v => V(...v))), 150, 0.10, 5), INK.steel]], 0); },
    arm: () => build([[rbox(0.7, 0.42, 24, 0.14), INK.steel, at(0, 0.25, 11.6)], [rbox(5.0, 1.05, 9.4, 0.32, 2), '#454955', at(0, 0.3, 27)], [rbox(4.5, 0.16, 8.8, 0.08), '#fbf3df', at(0, 0.86, 27)], [rbox(4.5, 0.16, 8.8, 0.08), '#fbf3df', at(0, -0.26, 27)], [cyl(0.55, 0.55, 1.2, 14), INK.steelDark, at(0, 0.25, 0, 0, 0, PI / 2)]], 0),
  };

  // The boss. It sits in the big chair beyond the end of the desk with its paws on the edge.
  const FUR = { coat: '#ea8d38', dark: '#c0601d', cream: '#fdecd2', pink: '#f3929b' };
  const cat = {
    head() {                                                                                                 // centred on the middle of its face, looking along +z
      const p = [[ball(4.1, 30, 22), FUR.coat, at(0, 0, 0, 0, 0, 0, 1.20, 0.93, 0.90)]];
      for (const x of [-1, 1]) {
        p.push([ball(1.42, 18, 14), FUR.cream, at(x * 1.02, -1.48, 3.05, 0, 0, 0, 1.08, 0.84, 0.80)], [ball(2.1, 16, 12), FUR.coat, at(x * 3.1, -1.35, 1.2, 0, 0, 0, 1, 0.85, 0.9)]);
        for (const [a, b] of [[0.12, -1.2], [-0.02, -1.55], [-0.16, -1.9]]) p.push([cyl(0.022, 0.045, 4.6, 5), '#fffaf0', at(x * 4.0, b + a * 1.6, 3.2, 0, x * -0.25, x * (PI / 2 + a))]);
        p.push([rbox(1.9, 0.36, 0.5, 0.16), FUR.dark, at(x * 4.05, -0.55, 2.05, 0, x * 0.9, x * 0.22)], [rbox(1.6, 0.34, 0.5, 0.15), FUR.dark, at(x * 4.05, -1.45, 2.0, 0, x * 0.9, x * -0.05)]);
      }
      p.push([ball(0.95, 14, 10), FUR.cream, at(0, -2.45, 2.75, 0, 0, 0, 1.15, 0.7, 0.85)], [ball(0.44, 12, 9), FUR.pink, at(0, -0.78, 4.08, 0, 0, 0, 1.3, 0.8, 0.7)]);
      for (const x of [-1, 1]) p.push([tube([[0, -1.05, 4.20], [x * 0.10, -1.5, 4.22], [x * 0.55, -1.85, 4.12], [x * 1.1, -1.72, 3.92]], 0.065, 12), '#8a4420']);
      for (const [x, w, h] of [[0, 0.62, 2.1], [-1.15, 0.5, 1.6], [1.15, 0.5, 1.6]]) p.push([rbox(w, h, 0.5, 0.2), FUR.dark, at(x, 2.55 - Math.abs(x) * 0.16, 2.62 - Math.abs(x) * 0.10, -0.86, 0, -x * 0.14)]);
      return build(p, 0.10);
    },
    ear: () => build([[new T.ConeGeometry(1.75, 3.1, 4, 1), FUR.coat, at(0, 1.35, 0, 0, PI / 4, 0, 1, 1, 0.55)], [new T.ConeGeometry(1.15, 2.2, 4, 1), FUR.pink, at(0, 1.1, 0.42, 0.06, PI / 4, 0, 1, 1, 0.5)]], 0.15),
    eye: () => build([[ball(1.16, 22, 16), '#e6e45c', at(0, 0, 0, 0, 0, 0, 1, 1.02, 0.7)]], 0),
    pupil: () => build([[ball(1, 18, 14), '#15110f']], 0),
    mouth: () => build([[ball(1.35, 18, 14), '#6d1f2c', at(0, 0, 0, 0, 0, 0, 1.0, 1.25, 0.75)], [ball(0.8, 14, 10), '#f07f8f', at(0, -0.55, 0.62, 0, 0, 0, 1, 0.8, 0.6)], [new T.ConeGeometry(0.17, 0.62, 8), '#ffffff', at(-0.62, 0.95, 0.72, PI, 0, 0)], [new T.ConeGeometry(0.17, 0.62, 8), '#ffffff', at(0.62, 0.95, 0.72, PI, 0, 0)]], 0),
    lid: () => build([[new T.SphereGeometry(1.26, 22, 10, 0, PI * 2, 0, PI / 2), FUR.coat, at(0, 0, 0, 0, 0, 0, 1, 1, 0.78)], [new T.TorusGeometry(1.25, 0.075, 6, 26, PI), '#7d3c12', at(0, 0.02, 0, PI / 2, 0, 0, 1, 0.78, 1)]], 0),   // half a ball, hinged across the middle of the eye
    body() {
      const p = [[ball(6.0, 26, 18), FUR.coat, at(0, 0, -5.4, 0, 0, 0, 1.22, 1.02, 1.05)], [ball(3.7, 20, 15), FUR.cream, at(0, -1.6, -0.6, 0, 0, 0, 1.12, 1.25, 0.72)]];
      for (const x of [-1, 1]) p.push([ball(3.0, 18, 14), FUR.coat, at(x * 4.4, -1.6, -2.0, 0, 0, 0, 0.92, 1.25, 0.95)]);
      return build(p, 0.12);
    },
    tie() {                                                                                                  // it is the boss, after all
      const s = new T.Shape(); s.moveTo(-0.62, 0); s.lineTo(0.62, 0); s.lineTo(1.05, -3.6); s.lineTo(0, -4.7); s.lineTo(-1.05, -3.6); s.closePath();
      const k = new T.Shape(); k.moveTo(-0.95, 0.75); k.lineTo(0.95, 0.75); k.lineTo(0.55, -0.25); k.lineTo(-0.55, -0.25); k.closePath();
      const e = { depth: 0.22, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }, p = [[new T.ExtrudeGeometry(s, e), '#c5283a'], [new T.ExtrudeGeometry(k, Object.assign({}, e, { depth: 0.45 })), '#a51d2e', at(0, 0, 0.02)]];
      for (let i = 0; i < 3; i++) p.push([rbox(1.9 + i * 0.12, 0.24, 0.06, 0.02), '#f6d36b', at(0, -1.0 - i * 1.0, 0.33, 0, 0, 0.5, 0.78 + i * 0.09, 1, 1)]);
      return build(p, 0);
    },
    tail() {                                                                                                 // from its base, up and over
      const q = [[0, 0, 0], [0.6, 2.4, -0.4], [1.6, 4.8, -0.2], [1.1, 7.2, 0.3], [-0.6, 8.8, 0.4], [-2.2, 8.7, 0.3]], c = new T.CatmullRomCurve3(q.map(v => V(...v))), p = [[new T.TubeGeometry(c, 40, 0.85, 10), FUR.coat], [ball(0.88, 12, 9), FUR.cream, at(...q[5])]];
      for (let i = 1; i < 6; i++) { const u = i / 6, a = c.getPointAt(u), t = c.getTangentAt(u); p.push([new T.CylinderGeometry(0.90, 0.90, 0.62, 12), FUR.dark, new T.Matrix4().compose(a, new T.Quaternion().setFromUnitVectors(V(0, 1, 0), t), V(1, 1, 1))]); }
      return build(p, 0.1);
    },
    paw() {                                                                                                  // sole at y = 0, toes towards +z
      const p = [[ball(2.0, 20, 14), FUR.cream, at(0, 1.35, 0, 0, 0, 0, 1.18, 0.70, 1.20)]];
      for (const x of [-1.42, -0.5, 0.5, 1.42]) p.push([ball(0.74, 12, 9), FUR.cream, at(x, 0.78, 1.95 - Math.abs(x) * 0.28, 0, 0, 0, 0.98, 0.92, 1.1)]);
      for (const x of [-0.96, 0, 0.96]) p.push([rbox(0.09, 0.75, 0.5, 0.04), '#d9a878', at(x, 1.0, 2.36 - Math.abs(x) * 0.24, -0.5, 0, 0)]);
      return build(p, 0.12);
    },
    arm() {                                                                                                  // one unit long, from the origin along +z, to be stretched
      const p = [[new T.CylinderGeometry(1.35, 1.75, 1, 18, 1, true), FUR.coat, at(0, 0, 0.5, PI / 2, 0, 0)]];
      for (const z of [0.36, 0.56, 0.76]) p.push([new T.CylinderGeometry(1.60 - z * 0.24, 1.63 - z * 0.24, 0.085, 18, 1, true), FUR.dark, at(0, 0, z, PI / 2, 0, 0, 1.13, 1, 1.13)]);
      return build(p, 0);
    },
    chair() {
      const h = '#7c2f33', p = [[rbox(17.5, 27, 2.6, 1.3, 3), h, at(0, 1.5, 0)], [rbox(17, 4, 13, 1.3, 3), h, at(0, -8, 6)]];
      for (const x of [-1, 1]) p.push([rbox(3.0, 23, 5.4, 1.4, 3), h, at(x * 9.0, 0.4, 1.8, 0, x * -0.35, 0)]);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2 === 0) p.push([ball(0.34, 9, 7), '#5c2024', at(-6 + i * 3, 0 + j * 3.4, 1.36, 0, 0, 0, 1, 1, 0.5)]);
      for (let i = 0; i < 15; i++) p.push([ball(0.24, 7, 5), INK.brass, at(-7.7 + i * 1.1, 14.4, 1.12, 0, 0, 0, 1, 1, 0.6)]);
      return build(p, 0.35);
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

  const RULES = {
    beech: { base: INK.wood, streak: ['150,98,44', '255,240,205'], n: 420, ink: INK.ink, lip: '255,247,222', end: ['rgba(70,40,16,.75)', 'rgba(255,248,226,.8)', 'rgba(120,76,34,.35)'], left: 'STATIONERY  FRONT   \u00b7   30 CM', right: 'BEST  BEECH   \u00b7   30 CM', hole: INK.matDark },
    steel: { base: '#c9d6e0', streak: ['96,116,132', '255,255,255'], n: 900, ink: '#1b2126', lip: '255,255,255', end: ['rgba(30,36,40,.75)', 'rgba(255,255,255,.85)', 'rgba(70,80,86,.35)'], left: 'STATIONERY  FRONT   \u00b7   30 CM', right: 'STAINLESS  STEEL   \u00b7   30 CM', hole: '#4c2718' },
    glow: { base: '#dbe8bd', streak: ['120,150,86', '255,255,235'], n: 160, ink: '#34442c', lip: '250,255,226', end: ['rgba(52,70,40,.7)', 'rgba(252,255,232,.85)', 'rgba(90,116,64,.35)'], left: 'STATIONERY  FRONT   \u00b7   30 CM', right: 'GLOWS  IN  THE  DARK   \u00b7   30 CM', hole: '#2a2331' },
  };
  RULES.gold = { base: '#fccb50', streak: ['168,112,20', '255,250,214'], n: 700, ink: '#43290a', lip: '255,248,206', end: ['rgba(84,52,8,.75)', 'rgba(255,250,220,.9)', 'rgba(140,92,20,.4)'], left: 'STATIONERY  FRONT   \u00b7   30 CM', right: 'SOLID  GOLD   \u00b7   30 CM', hole: '#e9e4dc' };
  function ruler(right, kind) {                  // 30 cm, printed on its outer edge
    const K = RULES[kind || 'beech'], W = 512, H = 3072, cm = H / 30, c = canvas(W, H), g = c.getContext('2d'), r = noise(right ? 77 : 31);
    const e = right ? x => W - x : x => x;
    g.fillStyle = K.base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < K.n; i++) {              // grain, or brushing
      const x = r() * W, y = r() * H, l = 300 + r() * 1500, a = 0.03 + r() * 0.07, metal = kind === 'steel' || kind === 'gold', bend = metal ? 0 : 14;
      g.strokeStyle = r() < 0.7 ? `rgba(${K.streak[0]},${a})` : `rgba(${K.streak[1]},${a * 1.6})`; g.lineWidth = (metal ? 0.6 : 1) + r() * (metal ? 1.6 : 3);
      for (const o of [0, H, -H]) { g.beginPath(); g.moveTo(x, y + o); g.bezierCurveTo(x + (r() - 0.5) * bend, y + l * 0.3 + o, x + (r() - 0.5) * bend, y + l * 0.7 + o, x, y + l + o); g.stroke(); }
    }
    const lip = g.createLinearGradient(e(0), 0, e(64), 0); lip.addColorStop(0, `rgba(${K.lip},.75)`); lip.addColorStop(1, `rgba(${K.lip},0)`); g.fillStyle = lip; g.fillRect(0, 0, W, H);
    g.fillStyle = K.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 300; i++) { const y = H - i * cm / 10, L = i % 10 === 0 ? 62 : i % 5 === 0 ? 44 : 28; g.globalAlpha = i % 10 ? 0.7 : 0.95; g.fillRect(right ? W - L : 0, y - (i % 10 ? 1 : 2), L, i % 10 ? 2.4 : 4); }
    g.globalAlpha = 0.92; g.font = '700 62px "Barlow Condensed", "Arial Narrow", sans-serif';
    for (let i = 1; i < 30; i++) g.fillText(i, e(100), H - i * cm + 3);
    g.globalAlpha = 0.34; g.save(); g.translate(e(W * 0.60), H * 0.36); g.rotate(-PI / 2); g.font = '700 54px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText(right ? K.right : K.left, 0, 0); g.restore();
    g.globalAlpha = 1;
    g.fillStyle = K.end[0]; g.fillRect(0, 0, W, 7); g.fillStyle = K.end[1]; g.fillRect(0, 7, W, 5); g.fillStyle = K.end[2]; g.fillRect(0, H - 12, W, 12);
    g.beginPath(); g.arc(W / 2, 74, 34, 0, 7); g.fillStyle = kind === 'steel' ? '#8d979b' : INK.brass; g.fill(); g.beginPath(); g.arc(W / 2, 74, 24, 0, 7); g.fillStyle = K.hole; g.fill();
    return texture(c, true);
  }

  const mats = {                                 // desk tops, 20 cm square and repeating
    cutting(g, S, r) {
      const u = S / 20; g.fillStyle = INK.mat; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '10,50,44'},${0.02 + r() * 0.05})`; g.lineWidth = 0.6 + r(); const x = r() * S, y = r() * S, a = r() * 7, l = 30 + r() * 170; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
      g.strokeStyle = INK.matLine;
      for (let i = 0; i < 20; i++) { g.globalAlpha = i % 5 ? 0.20 : 0.62; g.lineWidth = i % 5 ? 1.5 : 3; g.beginPath(); g.moveTo(i * u + 1, 0); g.lineTo(i * u + 1, S); g.moveTo(0, i * u + 1); g.lineTo(S, i * u + 1); g.stroke(); }
      g.fillStyle = INK.matLine; g.globalAlpha = 0.6; g.font = '600 26px "Barlow Condensed", sans-serif';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.fillText((j * 5 + 5) % 20 || 20, i * 5 * u + 10, S - j * 5 * u - 12);
    },
    leather(g, S, r) {                           // tooled in gold either side of the rulers
      g.fillStyle = '#8a452b'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 5200; i++) { const x = r() * S, y = r() * S, q = 2 + r() * 7; g.fillStyle = r() < 0.5 ? `rgba(52,20,10,${0.05 + r() * 0.12})` : `rgba(232,150,104,${0.04 + r() * 0.09})`; for (const o of [0, S]) for (const v of [0, S]) if ((x < 12 || !o) && (y < 12 || !v)) { g.beginPath(); g.ellipse(x + o, y + v, q, q * (0.5 + r() * 0.3), r() * 3, 0, 7); g.fill(); } }
      const A = S * 0.075, gold = '#e2b04a'; g.fillStyle = 'rgba(54,20,10,.30)'; g.fillRect(0, 0, A, S); g.fillRect(S - A, 0, A, S);
      for (const [x, w, a] of [[A, 6, 1], [A - 14, 2, 0.8], [A + 13, 2, 0.6], [S - A, 6, 1], [S - A + 14, 2, 0.8], [S - A - 13, 2, 0.6]]) { g.globalAlpha = a; g.fillStyle = 'rgba(40,14,6,.55)'; g.fillRect(x - w / 2 + 2, 0, w, S); g.fillStyle = gold; g.fillRect(x - w / 2, 0, w, S); }
      g.globalAlpha = 0.95; g.fillStyle = gold;  // a running pattern in the band, centred on the seam
      for (let k = 0; k < 8; k++) for (const o of [0, S]) { const y = (k + 0.5) * S / 8; g.beginPath(); g.moveTo(o, y - 40); g.quadraticCurveTo(o + 9, y - 9, o + 34, y); g.quadraticCurveTo(o + 9, y + 9, o, y + 40); g.quadraticCurveTo(o - 9, y + 9, o - 34, y); g.quadraticCurveTo(o - 9, y - 9, o, y - 40); g.fill(); g.beginPath(); g.arc(o, y - S / 16, 7, 0, 7); g.fill(); }
    },
    night(g, S, r) {                             // a dot-grid pad with the lights off
      const u = S / 40; g.fillStyle = '#40364a'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,236,255' : '10,4,18'},${0.015 + r() * 0.04})`; g.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 3); }
      g.fillStyle = '#d9c7e6'; for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { g.globalAlpha = i % 10 === 0 || j % 10 === 0 ? 0.55 : 0.24; g.beginPath(); g.arc(i * u + u / 2, j * u + u / 2, i % 10 === 0 && j % 10 === 0 ? 4.4 : 2.6, 0, 7); g.fill(); }
    },
    marble(g, S, r) {
      g.fillStyle = '#f3f0ea'; g.fillRect(0, 0, S, S);
      const all = f => { for (const x of [-S, 0, S]) for (const y of [-S, 0, S]) { g.save(); g.translate(x, y); f(); g.restore(); } };   // drawn nine times over, so it joins up at the edges
      const clouds = Array.from({ length: 26 }, () => [r() * S, r() * S, 90 + r() * 190, r()]);
      for (const [x, y, q, k] of clouds) all(() => { const d = g.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, k < 0.6 ? 'rgba(150,156,170,.16)' : 'rgba(255,255,255,.34)'); d.addColorStop(1, 'rgba(160,166,180,0)'); g.fillStyle = d; g.fillRect(x - q, y - q, q * 2, q * 2); });
      const vein = (w, ink, wander, len, lean) => {          // they all run much the same way, and fray at the ends
        let x = r() * S, y = r() * S, a = lean + (r() - 0.5) * 0.5; const q = [[x, y, 0]];
        for (let i = 1; i <= len; i++) { a += (r() - 0.5) * wander + (lean - a) * 0.12; x += Math.cos(a) * 15; y += Math.sin(a) * 15; q.push([x, y, Math.sin(i / len * PI) * (0.45 + r() * 0.75)]); }
        all(() => { for (let i = 1; i < q.length; i++) { g.strokeStyle = ink; g.lineCap = 'round'; g.lineWidth = Math.max(0.5, w * q[i][2]); g.beginPath(); g.moveTo(q[i - 1][0], q[i - 1][1]); g.lineTo(q[i][0], q[i][1]); g.stroke(); } });
      };
      for (let i = 0; i < 3; i++) vein(34, 'rgba(132,138,154,.07)', 0.35, 70, 0.9); for (let i = 0; i < 3; i++) vein(15, 'rgba(120,126,144,.13)', 0.4, 64, 0.95);
      for (let i = 0; i < 3; i++) vein(5.5, 'rgba(98,104,124,.34)', 0.5, 58, 0.9); for (let i = 0; i < 5; i++) vein(1.8, 'rgba(92,98,118,.38)', 0.8, 30, 1.25); for (let i = 0; i < 2; i++) vein(3.4, 'rgba(208,160,62,.60)', 0.5, 44, 0.7);
    },
  };
  function mat(kind) { const c = canvas(1024, 1024), g = c.getContext('2d'); mats[kind || 'cutting'](g, 1024, noise(5)); g.globalAlpha = 1; return texture(c, true); }

  // A look for each desk: its haze, light, top, rulers and what's been left lying about.
  const LOOKS = [
    { haze: INK.haze, sky: ['#fffaf0', '#7fae98', 1.0], sun: ['#ffedcc', 2.15], room: 1, mat: 'cutting', rough: 0.92, rule: 'beech', side: '#c99f62', shine: [0, 0.62, 0.3], glow: 0, shred: '#ffffff',
      bits: [['mug'], ['pencil', 11], ['pad', '#ffe066'], ['book'], ['coins'], ['marker', INK.blue], ['paperball'], ['die'], ['eraser'], ['paperclip', INK.pin], ['tin'], ['pad', '#ff9ec2'], ['marker', '#e8794f'], ['pencil', 8], ['paperclip', INK.blue], ['die']] },
    { haze: '#edd3a6', sky: ['#fff0d2', '#a8663c', 0.95], sun: ['#ffd596', 2.5], room: 0.95, mat: 'leather', rough: 0.55, rule: 'steel', side: '#8f999d', shine: [0.55, 0.22, 1.4], glow: 0, shred: '#d29a5c',
      bits: [['inkwell'], ['book', '#3f6b57', '#2f5343'], ['watch'], ['envelope'], ['pen'], ['coins'], ['mug', '#3f6b57'], ['paperclip', INK.brass], ['book', '#a8402c', '#8c3222'], ['envelope'], ['inkwell'], ['pencil', 9], ['watch'], ['pen'], ['paperball'], ['book', '#c9963c', '#a87a2a']] },
    { haze: '#4a3d52', sky: ['#a99bc4', '#3a2f42', 0.62], sun: ['#ffcd84', 3.1], room: 0.42, mat: 'night', rough: 0.95, rule: 'glow', side: '#a9bb82', shine: [0, 0.62, 0.3], glow: 0.30, shred: '#8f82a6',
      bits: [['can', '#d8508a'], ['paperball'], ['clock'], ['marker', '#ff5f9e'], ['paperball'], ['mug', '#e0a21b'], ['pencil', 9], ['can', '#46b0a0'], ['tin'], ['marker', '#a6d640'], ['paperball'], ['pad', '#ffb74a'], ['coins'], ['clock'], ['die'], ['paperclip', '#ff8b5f']] },
    { haze: '#c3e2f1', sky: ['#f3fbff', '#b9b6a8', 1.0], sun: ['#fff1d6', 2.1], room: 1.05, mat: 'marble', rough: 0.34, rule: 'gold', side: '#b9841f', shine: [0.46, 0.25, 1.35], glow: 0, shred: '#ffffff',
      bits: [['cradle'], ['golf'], ['cactus'], ['pen'], ['book', '#27405f', '#1b2e47'], ['globe'], ['golf'], ['mug', '#27405f'], ['trophy'], ['envelope'], ['coins'], ['golf'], ['paperclip', INK.brass], ['cactus'], ['pad', '#fff3c9'], ['cradle'], ['watch'], ['book', '#8c2f35', '#6d2228']] },
  ];
  function dimples() {                           // a golf ball, unrolled
    const c = canvas(512, 256), g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 256);
    for (let j = 1; j < 15; j++) { const v = j / 15, n = Math.max(3, Math.round(30 * Math.sin(v * PI))); for (let i = 0; i < n; i++) { const x = (i + (j % 2) / 2) / n * 512, y = v * 256, w = 5.6 / Math.max(0.12, Math.sin(v * PI)); for (const o of [0, 512, -512]) { g.fillStyle = 'rgba(120,132,150,.50)'; g.beginPath(); g.ellipse(x + o, y, w, 5.6, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x + o, y + 1.8, w * 0.72, 3.6, 0, 0, 7); g.fill(); } } }
    return texture(c);
  }
  const TYPE = '"Courier Prime", "Courier New", monospace';
  function alphabet() { const c = canvas(7 * 64, 4 * 64), g = c.getContext('2d'); g.fillStyle = '#241a14'; g.font = '700 52px ' + TYPE; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 26; i++) g.fillText(String.fromCharCode(65 + i), (i % 7) * 64 + 32, Math.floor(i / 7) * 64 + 36); return texture(c); }
  function glyph(ch) { const c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#1d1a22'; g.font = '700 300px ' + TYPE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 128, 146); return texture(c); }   // one letter of the typewriter's
  function brand() { const c = canvas(512, 96), g = c.getContext('2d'); g.fillStyle = '#e9b949'; g.font = '700 74px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...'WORDSMITH'].forEach((ch, i) => g.fillText(ch, 48 + i * 52, 52)); return texture(c); }
  function plaque(text) { const c = canvas(512, 144), g = c.getContext('2d'); g.fillStyle = '#4a2f10'; g.font = '700 98px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 78); return texture(c); }
  function ribbonMark(text) {                    // the bookmark: red satin, lying across both rulers
    const c = canvas(1024, 176), g = c.getContext('2d'); g.fillStyle = '#c5283a'; g.beginPath(); g.moveTo(0, 12); g.lineTo(1024, 12); g.lineTo(978, 88); g.lineTo(1024, 164); g.lineTo(0, 164); g.lineTo(46, 88); g.closePath(); g.fill();
    const d = g.createLinearGradient(0, 12, 0, 164); d.addColorStop(0, 'rgba(255,255,255,.26)'); d.addColorStop(0.4, 'rgba(255,255,255,0)'); d.addColorStop(1, 'rgba(60,0,14,.30)'); g.fillStyle = d; g.globalCompositeOperation = 'source-atop'; g.fillRect(0, 0, 1024, 176);
    g.strokeStyle = '#f3cf74'; g.lineWidth = 4; g.setLineDash([16, 9]); g.beginPath(); g.moveTo(40, 28); g.lineTo(984, 28); g.moveTo(40, 148); g.lineTo(984, 148); g.stroke();
    g.fillStyle = '#fbe6a8'; g.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 92); return texture(c);
  }
  function pool() {                              // lamplight on the desk
    const c = canvas(256, 256), g = c.getContext('2d'), q = g.createRadialGradient(128, 128, 10, 128, 128, 128); q.addColorStop(0, 'rgba(255,196,110,.62)'); q.addColorStop(0.5, 'rgba(255,170,90,.26)'); q.addColorStop(1, 'rgba(255,150,80,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); return texture(c);
  }
  function digits(text) { const c = canvas(256, 88), g = c.getContext('2d'); g.fillStyle = '#ff4a35'; g.shadowColor = '#ff2a1a'; g.shadowBlur = 14; g.font = '74px "Saira Stencil One", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 48); return texture(c); }
  function warnings() {                          // the sticker every shredder has, more or less
    const c = canvas(512, 256), g = c.getContext('2d'); g.fillStyle = '#ffd84a'; g.beginPath(); g.roundRect(4, 4, 504, 248, 22); g.fill(); g.strokeStyle = '#241a14'; g.lineWidth = 9; g.beginPath(); g.roundRect(14, 14, 484, 228, 14); g.stroke();
    const no = (x, f) => { g.save(); g.translate(x, 100); g.strokeStyle = g.fillStyle = '#241a14'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; f(); g.strokeStyle = '#d3271a'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 58, 0, 7); g.moveTo(-41, -41); g.lineTo(41, 41); g.stroke(); g.restore(); };
    no(94, () => { g.beginPath(); g.moveTo(-16, 26); g.lineTo(-16, -22); g.arc(0, -22, 16, PI, 0); g.lineTo(16, 22); g.arc(6, 22, 10, 0, PI); g.lineTo(-4, -16); g.stroke(); });
    no(256, () => { g.beginPath(); g.moveTo(-30, 20); g.lineTo(-30, -14); g.lineTo(30, -14); g.lineTo(30, 20); g.stroke(); });
    no(418, () => { g.save(); g.scale(0.72, 0.72); g.translate(-50, -56); icon.recruits(g); g.restore(); });
    g.fillStyle = '#241a14'; g.font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.fillText('PAPER  ONLY,  PLEASE', 256, 218); return texture(c);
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

  root.Toys = { INK, LOOKS, FUR, models, stapler, shredder, typewriter, cat, ruler, mat, pool, digits, warnings, dimples, alphabet, glyph, brand, plaque, ribbonMark, kraft, hatch, strip, tag, note, flag, icon, badge };
})(self);
