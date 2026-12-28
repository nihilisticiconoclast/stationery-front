/* scene.js: draws whatever sim.js says is there. It never changes the rules, so the look and
   the game can be reworked separately. Crowds are "instanced": one model, drawn hundreds of times. */
(function (root) {
  'use strict';

  function create(canvas) {
    const T = root.THREE, { INK, LOOKS, models: M, stapler, ruler, mat, pool, digits, dimples, ribbonMark, kraft, hatch, strip, tag, note, flag, badge } = root.Toys, Sim = root.Sim, Perks = root.Perks, PI = Math.PI;
    const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(); scene.background = new T.Color(INK.haze); scene.fog = new T.Fog(INK.haze, 40, 80);
    const cam = new T.PerspectiveCamera(46, 1, 1, 160);

    // ---------------------------------------------------------------- light: a sunny window, up and to the left (or a lamp, at night)
    const rooms = {}; function room(k) {
      if (rooms[k]) return rooms[k];
      const r = new T.Scene(); r.add(new T.Mesh(new T.BoxGeometry(40, 20, 40), new T.MeshBasicMaterial({ color: new T.Color('#7d7a70').multiplyScalar(k), side: T.BackSide })));
      for (const [x, z, w, h, b] of [[-9, 2, 8, 16, 7], [11, -8, 5, 9, 3]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color('#fff2d8').multiplyScalar(b * k), side: T.DoubleSide })); m.position.set(x, 9.4, z); m.rotation.x = PI / 2; r.add(m); }
      const pm = new T.PMREMGenerator(R); rooms[k] = pm.fromScene(r, 0.03).texture; pm.dispose(); return rooms[k];
    }
    const hemi = new T.HemisphereLight('#fffaf0', '#7fae98', 1.0); scene.add(hemi);
    const sun = new T.DirectionalLight('#ffedcc', 2.15); sun.position.set(-15, 30, 4); sun.target.position.set(0, 0, -17);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 33, bottom: -31, near: 4, far: 70 }); sun.shadow.camera.up.set(0, 0, -1);
    scene.add(sun, sun.target);

    const plastic = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, envMapIntensity: 0.42 });
    const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.25 });

    // ---------------------------------------------------------------- the desk
    const top = new T.MeshStandardMaterial({ envMapIntensity: 0.2 }), desk = new T.Mesh(new T.PlaneGeometry(180, 180), top); desk.rotation.x = -PI / 2; desk.position.set(0, -0.36, -50); desk.receiveShadow = true; scene.add(desk);
    const edge = new T.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.2 });
    const rulers = [0, 1].map(i => { const face = new T.MeshStandardMaterial({ roughness: 0.62, envMapIntensity: 0.3 }), m = new T.Mesh(new T.BoxGeometry(5.3, 0.36, 120), [edge, edge, face, edge, edge, edge]); m.position.set(Sim.laneX(i), -0.18, -46); m.receiveShadow = m.castShadow = true; scene.add(m); return { m, face }; });
    const lamp = new T.Mesh(new T.PlaneGeometry(76, 76), new T.MeshBasicMaterial({ map: pool(), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); lamp.rotation.x = -PI / 2; lamp.position.set(-3, -0.345, -12); lamp.visible = false; scene.add(lamp);

    // On the night shift the lamp isn't to be trusted. gloom counts down the seconds, and power is how bright it is.
    let gloom = 0, power = 1, wasOn = true; const fogC = new T.Color(), DARK = new T.Color('#1d1624');
    function light(s, dt) {
      const L = look, night = L === LOOKS[2], B = s.boss, off = night && !s.over && !s.won && (gloom > 0 && gloom < 6 || (B && B.kind === 'shredder' && B.mode !== 'sleep' && B.mode !== 'wake' && B.mode !== 'jam' && B.goes % 5 > 2)); gloom = Math.max(0, gloom - dt);
      if (off === wasOn) { wasOn = !off; if (api.onLamp && night) api.onLamp(!off); }
      power += ((off ? 0 : 1) - power) * Math.min(1, dt * 9); const v = !night || api.calm ? power : Math.max(0, Math.min(1, power + (power > 0.04 && power < 0.96 ? (Math.random() - 0.5) * 0.9 : 0)));   // it flickers on the way
      sun.intensity = L.sun[1] * (0.05 + 0.95 * v); hemi.intensity = L.sky[2] * (0.34 + 0.66 * v); lamp.material.opacity = v; if (night) { const e = v > 0.5 ? room(L.room) : room(0.12); if (scene.environment !== e) scene.environment = e; }
      fogC.set(L.haze).lerp(DARK, 1 - v); scene.fog.color.copy(fogC); scene.background.copy(fogC); for (const r of rulers) if (L.glow) r.face.emissiveIntensity = L.glow + 0.16 * (1 - v);
    }

    const clutter = []; let look = null, tint1 = '#ffffff';
    function dress(n) {                    // lay the desk out: 0 for the craft table, 1 for the study, 2 for the night shift
      const L = LOOKS[n]; if (look === L) return; look = L; gloom = 0; power = 1; wasOn = true;
      scene.background.set(L.haze); scene.fog.color.set(L.haze); scene.environment = room(L.room);
      hemi.color.set(L.sky[0]); hemi.groundColor.set(L.sky[1]); hemi.intensity = L.sky[2]; sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; lamp.visible = n === 2; tint1 = L.shred;
      if (top.map) top.map.dispose(); top.map = mat(L.mat); top.map.repeat.set(9, 9); top.roughness = L.rough; top.needsUpdate = true; edge.color.set(L.side);
      rulers.forEach((r, i) => { const f = r.face; if (f.map) f.map.dispose(); f.map = ruler(i === 1, L.rule); f.map.repeat.set(1, 4); [f.metalness, f.roughness, f.envMapIntensity] = L.shine; f.emissive.set(L.glow ? '#dbe8a0' : '#000000'); f.emissiveMap = L.glow ? f.map : null; f.emissiveIntensity = L.glow; f.needsUpdate = true; });
      // clutter either side, recycled as it slides past
      for (const m of clutter) { scene.remove(m); m.geometry.dispose(); for (const c of m.children) { c.material.map.dispose(); c.material.dispose(); c.geometry.dispose(); } } clutter.length = 0;
      let a = 7; const r = () => (a = (a * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) r();
      const cache = {};
      for (let i = 0; i < 34; i++) {
        const k = L.bits[(i * 7) % L.bits.length], key = k.join(), g = cache[key] || (cache[key] = M[k[0]](k[1], k[2])), long = k[0] === 'pencil' || k[0] === 'pen', m = new T.Mesh(g, k[0] === 'golf' ? golfMat : k[0] === 'paperball' || k[0] === 'book' || k[0] === 'envelope' ? matte : plastic), s = i % 2 ? 1 : -1, big = k[0] === 'book' ? 4.5 : k[0] === 'envelope' ? 2.4 : k[0] === 'clock' || k[0] === 'cradle' ? 2 : long ? 1.5 : 0;
        m.position.set(s * (9.2 + big + (i % 4 < 2 ? r() * 3 : 7 + r() * 9)), k[0] === 'golf' ? 1.14 : -0.36, 14 - (i >> 1) * 6.4 - r() * 2.5);
        m.rotation.y = long ? (r() - 0.5) * 1.0 + (r() < 0.5 ? PI : 0) : k[0] === 'clock' ? (r() - 0.5) * 1.1 : r() * 6.28; m.castShadow = m.receiveShadow = true; scene.add(m); clutter.push(m);
        if (k[0] === 'clock') { const d = new T.Mesh(new T.PlaneGeometry(5.0, 1.72), new T.MeshBasicMaterial({ map: digits(i % 3 ? '2:47' : '3:07'), transparent: true, toneMapped: false })); d.position.set(0, 1.55, 1.38); m.add(d); }
      }
    }

    // ---------------------------------------------------------------- crowds
    const white = new T.Color(1, 1, 1), mx = new T.Matrix4(), ps = new T.Vector3(), qt = new T.Quaternion(), eu = new T.Euler(), sc = new T.Vector3();
    function crowd(geo, material, n, casts) {
      const m = new T.InstancedMesh(geo, material, n); m.count = 0; m.frustumCulled = false; m.castShadow = casts !== false; m.receiveShadow = casts !== false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let i = 0; i < n; i++) m.setColorAt(i, white); m.max = n; scene.add(m); crowds.push(m); return m;
    }
    const crowds = [];
    function put(m, x, y, z, rx, ry, rz, sx, sy, sz, k, g, b) {
      if (m.count >= m.max) return;
      eu.set(rx, ry, rz); mx.compose(ps.set(x, y, z), qt.setFromEuler(eu), sc.set(sx, sy, sz)); m.setMatrixAt(m.count, mx);
      m.instanceColor.setXYZ(m.count, k, g === undefined ? k : g, b === undefined ? k : b); m.count++;
    }
    // promoted soldiers are the same moulding in a different plastic: tint = wanted colour / army green
    const tint = hex => { const a = new T.Color(INK.army), b = new T.Color(hex); return [b.r / a.r, b.g / a.g, b.b / a.b]; };
    const RANK = [null, [1, 1, 1], tint('#b4622a'), tint('#cdd8de'), tint('#f3b81c')], RANKHEX = [null, INK.army, '#d98a4c', '#e6eef2', '#ffd65a'];
    const golfMat = new T.MeshStandardMaterial({ map: dimples(), roughness: 0.35, envMapIntensity: 0.6 });
    const plain = o => new T.MeshBasicMaterial(Object.assign({ toneMapped: false }, o));
    const C = {
      men: crowd(M.soldier(), plastic, 150), pin: crowd(M.pin(), plastic, 420), tack: crowd(M.tack(), plastic, 160), clip: crowd(M.clip(), plastic, 24),
      ball: crowd(M.scrunch(), matte, 40), yarn: crowd(M.wool(), matte, 4), dot: crowd(M.dot(), plastic, 12), golf: crowd(M.golf(), golfMat, 6), ribbon: crowd(M.ribbon(), matte, 90),
      staple: crowd(M.staple(), plastic, 60), rocket: crowd(M.rocket(), plastic, 12), tube: crowd(M.bazooka(), plastic, 6), post: crowd(M.post(), plastic, 9),
      shot: crowd(new T.CapsuleGeometry(0.075, 0.75, 2, 6).rotateX(PI / 2), plain({ color: '#ff6a13' }), 600, false),
      flash: crowd(new T.ConeGeometry(0.17, 0.62, 6).rotateX(-PI / 2).translate(0, 0, -0.3), plain({ color: '#fff3b0' }), 90, false),
      zip: crowd(new T.BoxGeometry(0.13, 0.13, 1), plain({ color: '#c8743a' }), 40, false),
      bit: crowd(new T.BoxGeometry(1, 0.35, 0.8), new T.MeshStandardMaterial({ roughness: 0.6, envMapIntensity: 0.3 }), 460), wool: crowd(new T.IcosahedronGeometry(1, 2), new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.5 }), 170),
    };
    const wall = new T.Mesh(M.wall(), plastic); wall.castShadow = wall.receiveShadow = true; wall.visible = false; scene.add(wall);

    // ---------------------------------------------------------------- parcels, sticky notes, stapler, warning, flag
    const kt = kraft(), sticker = {};
    for (const [k, col] of Object.entries({ recruits: INK.army, rapid: '#ef7d1a', rounds: '#3f4a52', bazooka: '#8b4fa3', eraser: '#e8607a', brass: '#d2951c' })) {
      const t = new T.CanvasTexture(badge(k, col, 192, true)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; sticker[k] = new T.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, envMapIntensity: 0.3 });
    }
    const boxMat = new T.MeshStandardMaterial({ map: kt, roughness: 0.85, envMapIntensity: 0.25 });
    const parcels = Array.from({ length: 6 }, () => {
      const g = new T.Group(), face = tag(), b = new T.Mesh(new T.BoxGeometry(2.9, 2.1, 2.0), boxMat); b.position.y = 1.05; b.castShadow = b.receiveShadow = true;
      const l = new T.Mesh(new T.PlaneGeometry(2.35, 1.64), new T.MeshStandardMaterial({ map: face.t, transparent: true, roughness: 0.7, envMapIntensity: 0.25 })); l.position.set(0, 1.05, 1.012);
      const s = new T.Mesh(new T.CircleGeometry(0.88, 28), sticker.recruits); s.rotation.x = -PI / 2; s.position.set(0, 2.113, 0);
      g.add(b, l, s); g.visible = false; scene.add(g); return { g, face, s, id: 0 };
    });
    const noteGeo = new T.PlaneGeometry(4.7, 2.64, 10, 6); { const p = noteGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 2.35, y = (1.32 - p.getY(i)) / 2.64; p.setZ(i, 0.28 * y * y + 0.10 * (1 - x * x)); } noteGeo.computeVertexNormals(); }
    const notes = Array.from({ length: 6 }, () => { const n = note(), m = new T.Mesh(noteGeo, new T.MeshStandardMaterial({ map: n.t, side: T.DoubleSide, roughness: 0.85, envMapIntensity: 0.25, transparent: true, opacity: 0.84 })); m.castShadow = true; m.visible = false; scene.add(m); return { m, n, id: 0 }; });
    const boss = new T.Group(), arm = new T.Mesh(stapler.arm(), plastic.clone()), bossBase = new T.Mesh(stapler.base(), plastic); arm.position.set(0, 1.05, -2.4); boss.add(bossBase, arm); for (const m of [arm, bossBase]) m.castShadow = m.receiveShadow = true; boss.visible = false; scene.add(boss);
    const ht = hatch(); ht.repeat.set(1, 7); const warn = [0, 1].map(i => { const w = new T.Mesh(new T.PlaneGeometry(5.2, 36), new T.MeshBasicMaterial({ map: ht, transparent: true, opacity: 0, depthWrite: false })); w.rotation.x = -PI / 2; w.position.set(Sim.laneX(i), 0.03, -8); w.visible = false; scene.add(w); return w; });
    const lit = [0, 1].map(i => { const w = new T.Mesh(new T.PlaneGeometry(5.2, 36), new T.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0, depthWrite: false })); w.rotation.x = -PI / 2; w.position.set(Sim.laneX(i), 0.035, -8); w.visible = false; scene.add(w); return w; });   // a ruler lights up as the typewriter runs through its word
    const mark = new T.Mesh(new T.PlaneGeometry(12.6, 2.16), new T.MeshStandardMaterial({ map: ribbonMark('BOOKMARK   \u00b7   10 M'), transparent: true, depthWrite: false, roughness: 0.45, envMapIntensity: 0.5 })); mark.rotation.x = -PI / 2; mark.receiveShadow = true; mark.visible = false; scene.add(mark);
    const sticky = new T.Mesh(new T.PlaneGeometry(11.7, Sim.TUNE.strip[1] - Sim.TUNE.strip[0]), new T.MeshStandardMaterial({ map: strip(), transparent: true, depthWrite: false, roughness: 0.22, envMapIntensity: 0.9 })); sticky.rotation.x = -PI / 2; sticky.position.set(0, 0.045, (Sim.TUNE.strip[0] + Sim.TUNE.strip[1]) / 2); sticky.receiveShadow = true; sticky.visible = false; scene.add(sticky);
    const best = new T.Group(); { const p = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 4.6, 6), new T.MeshStandardMaterial({ color: '#e7c791' })); p.position.y = 2.3; p.castShadow = true; const f = new T.Mesh(new T.PlaneGeometry(2.8, 1.4), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.9 })); f.position.set(-1.44, 3.85, 0); f.castShadow = true; best.add(p, f); best.flag = f; best.visible = false; scene.add(best); }
    let bestAt = 0;

    // ---------------------------------------------------------------- loose bits: popped pins, fallen men, scraps and cotton-wool smoke
    const loose = [], fallen = [], bits = [], wool = [], zips = [];
    const rnd = (a, b) => a + (b - a) * Math.random(), col = new T.Color();
    function scraps(x, y, z, n, hex, size, power) {
      for (let i = 0; i < n && bits.length < 440; i++) { col.set(Array.isArray(hex) ? hex[i % hex.length] : hex); const a = Math.random() * 6.28, v = rnd(0.3, 1) * power; bits.push({ x, y, z, vx: Math.cos(a) * v, vy: rnd(0.5, 1.2) * power, vz: Math.sin(a) * v - 1, rx: a, ry: a * 2, w: rnd(-14, 14), s: size * rnd(0.6, 1.3), t: 0, life: rnd(0.5, 1.0), r: col.r, g: col.g, b: col.b }); }
    }
    function puff(x, y, z, n, size, power, hot) {
      for (let i = 0; i < n && wool.length < 165; i++) { const a = Math.random() * 6.28, v = rnd(0.2, 1) * power; wool.push({ x: x + Math.cos(a) * size * 0.3, y, z: z + Math.sin(a) * size * 0.3, vx: Math.cos(a) * v, vy: rnd(0.4, 1.4) * power * 0.6, vz: Math.sin(a) * v, s: size * rnd(0.6, 1.25), t: 0, life: rnd(0.45, 0.8), hot: hot ? rnd(0.6, 1) : 0 }); }
    }
    let shake = 0, punch = 0;
    const PAPER = ['#fbf6e6', '#ffe066', INK.good, INK.bad], CONFETTI = ['#fbf6e6', '#fbf6e6', '#dfe8ee', '#ffe066', INK.good, INK.bad];

    function handle(ev, s) {
      for (const e of ev) { ends.handle(e, s); switch (e.k) {
        case 'hit': if (Math.random() < 0.45) scraps(e.x, 0.8, e.z, 1, e.type === 'clip' ? '#ffe9a8' : e.type === 'tack' ? '#8db8ee' : '#ff8b74', 0.11, 3); break;
        case 'clang': if (Math.random() < 0.6) scraps(e.x, 1.6, e.z, 1, '#ffe9a8', 0.13, 5); break;
        case 'thud': if (Math.random() < 0.6) scraps(e.x, rnd(0.6, 1.7), e.z, 1, '#e0b47c', 0.16, 4); break;
        case 'note': if (Math.random() < 0.25) scraps(e.x, 1.6, e.z, 1, PAPER, 0.14, 3); break;
        case 'pop': {
          if (e.type === 'golf') break;
          if (e.wool) { scraps(e.x, 1.1, e.z, 20, ['#c8456a', '#e8658a', '#f07d9c'], 0.36, 9); puff(e.x, 0.6, e.z, 3, 0.6, 3); break; }
          if (e.type === 'ball') { scraps(e.x, 0.9, e.z, 12, ['#fbf6e6', '#e6edf2', '#fff7d6'], 0.34, 7); puff(e.x, 0.6, e.z, 2, 0.5, 2); break; }
          loose.push({ type: e.type, x: e.x, y: 0.3, z: e.z, vx: rnd(-4, 4), vy: rnd(7, 12), vz: rnd(-11, -3), rx: 0, rz: 0, wx: rnd(-14, 14), wz: rnd(-14, 14), t: 0 });
          if (e.type === 'clip') { scraps(e.x, 1, e.z, 14, [INK.steel, '#55535e', '#ffe9a8'], 0.24, 8); puff(e.x, 0.7, e.z, 6, 0.8, 3); shake = Math.max(shake, 0.35); }
          else if (Math.random() < 0.4) puff(e.x, 0.4, e.z, 1, 0.38, 1.5); break;
        }
        case 'manDown': fallen.push({ x: e.x, z: e.z, y: 0, vy: rnd(3, 6), t: 0, ry: Math.random() * 6.28, d: Math.random() < 0.5 ? 1 : -1 }); if (fallen.length > 60) fallen.shift(); shake = Math.max(shake, 0.22); break;
        case 'chip': scraps(e.x, 1.2, e.z, 5, ['#d98a4c', '#ffe9a8'], 0.15, 6); shake = Math.max(shake, 0.14); break;
        case 'promote': scraps(e.x, 1.5, e.z, 4, RANKHEX[e.rank], 0.15, 5); break;
        case 'ping': if (zips.length < 38) zips.push({ x: e.x, z: e.z, x2: e.x2, z2: e.z2, t: 0 }); break;
        case 'through': if (Math.random() < 0.5) scraps(e.x, 1.0, e.z, 1, '#fffdf4', 0.13, 4); break;
        case 'glue': puff(e.x, 0.5, e.z - 2, 26, 1.3, 11); puff(e.x, 0.4, e.z - 9, 18, 1.1, 9); scraps(e.x, 1, e.z - 3, 24, ['#ffffff', '#dff0f8', '#bfe0f0'], 0.3, 10); shake = 1; punch = 1; break;
        case 'bossEmpty': puff(e.x, 1.0, e.z + 3, 6, 0.6, 4); break;
        case 'open': if (e.kind === 'brass') scraps(e.x, 1.6, e.z, 26, ['#f6cf63', '#e0a42b', '#fff0b8'], 0.24, 12); scraps(e.x, 1.1, e.z, 26, [INK.kraft, '#b57b43', '#e0b47c'], 0.42, 9); scraps(e.x, 1.4, e.z, 16, PAPER, 0.2, 11); puff(e.x, 0.8, e.z, 7, 0.75, 4); shake = Math.max(shake, 0.4); punch = 1; break;
        case 'crush': scraps(e.x, 0.8, e.z, 20, [INK.kraft, '#b57b43'], 0.4, 7); shake = Math.max(shake, 0.6); break;
        case 'boom': puff(e.x, 0.6, e.z, 13, 1.0, 6, true); scraps(e.x, 0.6, e.z, 9, ['#ffb03a', '#4a4642', '#ff6a13'], 0.2, 9); shake = Math.max(shake, 0.42); break;
        case 'gate': scraps(e.x, 1.8, 0, 26, e.kind === 'perk' ? ['#ffe066', '#fff3b8'] : e.n < 0 ? [INK.bad, '#ffd0e0'] : [INK.good, '#e9fbff'], 0.3, 8); if (e.n < 0) shake = 0.5; else punch = 1; break;
        case 'rub': scraps(e.x, 0.6, e.z, 5, [INK.pink, '#ffc2cc'], 0.17, 5); break;
        case 'bossLand': shake = 0.8; puff(e.x, 0.3, e.z + 1, 12, 1.0, 6); break;
        case 'staple': shake = Math.max(shake, 0.6); puff(e.x, 0.8, e.z + 3.2, 5, 0.6, 4); break;
        case 'bookmark': scraps(-3, 0.6, e.z - 1, 18, ['#f3cf74', '#c5283a', '#fbe6a8'], 0.26, 9); scraps(3, 0.6, e.z - 1, 18, ['#f3cf74', '#c5283a', '#fbe6a8'], 0.26, 9); punch = 1; break;
        case 'ring': if (Math.random() < 0.5) scraps(e.x, 2.6, e.z + 2, 1, '#ffe9a8', 0.16, 7); break;
        case 'key': lit[e.lane].material.opacity = 0.62; break;
        case 'wave': if (look === LOOKS[2] && e.n % 5 === 2) gloom = 7.5; break;
        case 'chew': if (Math.random() < 0.5) scraps(e.x, 1.3, e.z, 1, Math.random() < 0.5 ? '#ffe9a8' : '#fbf6e6', 0.15, 7); break;
        case 'endIn': if (e.kind === 'cat') break; shake = 0.8; puff(-5, 0.4, e.z, 8, 1.0, 5); puff(5, 0.4, e.z, 8, 1.0, 5); break;
        case 'gape': shake = Math.max(shake, 0.2); break;
        case 'shred': shake = Math.max(shake, 0.62); puff(e.x, 1.0, e.z + 1, 7, 0.8, 5); scraps(e.x, 1.4, e.z + 1, 16, CONFETTI, 0.3, 12); break;
        case 'jam': if (e.kind !== 'shredder') break; shake = 1; puff(e.x, 1.6, e.z + 1, 20, 1.4, 8, true); scraps(e.x, 1.6, e.z + 1, 34, CONFETTI, 0.34, 14); break;
        case 'won': if (e.kind !== 'shredder') break; shake = 1; puff(0, 3, e.z + 1, 24, 1.7, 10, true); scraps(-3, 3, e.z + 1, 30, CONFETTI, 0.45, 15); scraps(3, 3, e.z + 1, 30, CONFETTI, 0.45, 15); break;
        case 'bossDie': shake = 1; puff(e.x, 1.2, e.z, 26, 1.5, 9, true); scraps(e.x, 1.6, e.z, 44, [INK.stapler, INK.steel, '#39383f', '#ffe066'], 0.5, 14); scraps(e.x, 1.6, e.z, 16, ['#f6cf63', '#e0a42b', '#fff0b8'], 0.26, 12); break;
      } }
    }

    const ends = root.Bosses.create({ scene, plastic, matte, scraps, puff, rnd, CONFETTI, shake: v => { shake = Math.max(shake, v); }, calm: () => api.calm, tint: () => tint1 });

    // ---------------------------------------------------------------- camera
    let W = 1, H = 1, ratio = 2, cine = 1, lift = 1, clearing = 0;
    function place(dt, s) {
      const asp = W / H, fov = asp < 0.8 ? 46 : 44, tan = Math.tan(fov * PI / 360), far = Math.max(6.15 / (tan * asp), asp < 1 ? 19 : 17);   // far enough back for both rulers to fit
      shake = Math.max(0, shake - dt * 1.9); punch = Math.max(0, punch - dt * 5);
      const c = cine * cine * (3 - 2 * cine), sway = Math.sin(performance.now() / 3800) * 0.05 * c;
      const pitch = (asp < 1 ? 0.70 : 0.63) - 0.14 * c, d = far * (1 - 0.10 * c) - punch * 0.35, up = Math.atan((asp < 1 ? 0.40 : 0.50) * tan * (1 - 0.55 * c));   // squad sits low in the frame, clear of your thumb
      const q = api.calm ? 0 : shake * shake, sx = (Math.random() - 0.5) * q * 0.9, sy = (Math.random() - 0.5) * q * 0.7;
      const fx = s.x * 0.22;
      cam.fov = fov; cam.aspect = asp;
      cam.position.set(fx + Math.sin(sway) * d + sx, Math.sin(pitch) * d + 0.8 + sy, Math.cos(pitch) * d);
      const close = s.boss && s.boss.kind !== 'stapler' && s.boss.mode !== 'sleep' ? 1 : 0; clearing += (close - clearing) * Math.min(1, dt * 1.6);     // the haze draws back for a boss
      scene.fog.near = cam.position.z + 17 + 16 * clearing; scene.fog.far = cam.position.z + 57 + 26 * clearing;
      cam.rotation.set(-(pitch - up), 0, 0); cam.rotation.order = 'YXZ'; cam.rotation.y = sway;
      // Slide the picture up on the start screen, to keep the squad clear of the buttons, and down when the shredder goes, to see all of it.
      const l = Math.abs(lift), slide = lift < 0 || asp < 1 ? Math.sign(lift) * l * l * (3 - 2 * l) * 0.125 : 0;
      if (l > 0.004 && slide) cam.setViewOffset(W, H, 0, H * slide, W, H); else { cam.clearViewOffset(); cam.updateProjectionMatrix(); }
    }
    function resize(w, h, dpr) { W = Math.max(1, w); H = Math.max(1, h); R.setPixelRatio(Math.min(dpr, ratio)); R.setSize(W, H, false); }

    // Drop detail if the phone is struggling, and put it back if that made no difference
    // (a phone in low-power mode caps the frame rate however little you draw).
    let level = 0, count = 0, total = 0, before = 0, cap = 0;
    function detail(n) {
      level = n; ratio = n > 2 ? 1 : n > 0 ? 1.5 : 2;
      const type = n > 1 ? T.PCFShadowMap : T.PCFSoftShadowMap;
      if (R.shadowMap.type !== type) {
        R.shadowMap.type = type; sun.shadow.mapSize.set(n > 1 ? 512 : 1024, n > 1 ? 1024 : 2048); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
        scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
      }
      resize(W, H, root.devicePixelRatio || 1);
    }
    function pace(ms) {
      if (ms > 200 || ++count <= 30) return;
      total += ms; if (count < 130) return;
      const avg = total / 100; count = total = 0;
      if (cap) { if (avg < cap * 1.25) return; cap = 0; }
      if (before && avg > before * 0.88) { cap = avg; before = 0; detail(level - 1); return; }
      before = 0;
      if (avg > 21 && level < 3) { before = avg; detail(level + 1); }
    }

    // ---------------------------------------------------------------- one frame
    let dist0 = 0;
    function draw(s, dt, blind) {          // blind: move everything on but skip the drawing (tests use this)
      const slide = s.dist - dist0 > 0 && s.dist - dist0 < 5 ? s.dist - dist0 : 0; dist0 = s.dist;
      for (const m of crowds) m.count = 0;
      // The desk and the rulers are finite. Near the end they stop being endless belts and become things you can see the end of.
      light(s, dt);
      const left = s.len - s.dist; desk.position.z = Math.max(-50, 90 - (s.boss && s.boss.kind === 'cat' ? 29.4 : 36) - left); top.map.offset.y = ((s.dist - 50 - desk.position.z) / 20) % 1;
      for (const r of rulers) { r.m.position.z = Math.max(-46, 60 - 29 - left); r.face.map.offset.y = ((s.roll - 46 - r.m.position.z) / 30) % 1; }
      for (const m of clutter) { m.position.z += slide; if (m.position.z > 24) m.position.z -= 17 * 6.4; m.visible = m.position.z > desk.position.z - 88; }
      mark.visible = s.desk > 0 && Math.abs(s.dist - s.len / 2) < 80; mark.position.set(0, 0.04, s.dist - s.len / 2);

      for (const m of s.men) {
        if (m.air) { if (m.wait > 0) continue; const u = 1 - m.air; put(C.men, m.x, Math.sin(u * PI) * 4.2, m.z, Math.sin(u * PI * 2) * 0.5, 0, (m.id % 2 ? 1 : -1) * Math.sin(u * PI) * 0.6, 0.95, 0.95, 0.95, 1.12); continue; }
        const h = Math.abs(Math.sin(m.step));
        const c = RANK[m.rank], v = (0.95 + (m.id * 7 % 11) * 0.011) * (1 + m.glow * 0.7), z = 0.95 + m.glow * 0.16;
        put(C.men, m.x, h * 0.10 + (s.won ? Math.abs(Math.sin(s.wonT * 7.5 + m.id * 1.9)) * 0.85 * Math.min(1, s.wonT) : 0), m.z + m.kick * 0.07, m.kick * 0.05, -s.vx * 0.010, Math.sin(m.step) * 0.055 - s.vx * 0.012, z, z, z, c[0] * v, c[1] * v, c[2] * v);
        if (m.kick > 0.55) put(C.flash, m.x + 0.114, 0.99 + h * 0.10, m.z - 1.02, 0, 0, m.id, m.kick, m.kick, m.kick * 1.1, 1);
      }
      for (let i = 0; i < Math.min(s.bazooka, s.men.length); i++) { const m = s.men[(i * 3 + 1) % s.men.length]; if (!m.air) put(C.tube, m.x - 0.26, 1.28 + Math.abs(Math.sin(m.step)) * 0.1, m.z, 0.06, 0, 0, 1, 1, 1, 1); }

      const hordeK = f => 1 + f.flash * 1.5, MILD = [1, 1, 1], HARD = [0.42, 0.5, 1.5];   // a dark one takes more than one soldier with it
      for (const f of s.foes) {
        const k = hordeK(f), S = Math.sin(f.step), h = Math.abs(S) + (f.drop > 0 ? f.drop * f.drop * 20 : 0), ry = f.z > -16 ? Math.max(-0.6, Math.min(0.6, (s.x - f.x) * 0.10)) : 0;
        if (f.type === 'pin') { const g = 0.96 + Math.min(0.30, f.max * 0.004), q = 1 - 0.20 * Math.pow(Math.max(0, 1 - h), 5); const m = f.bite > 1 ? HARD : MILD; put(C.pin, f.x, h * 0.42, f.z, 0.16 + 0.14 * Math.cos(f.step), ry, S * 0.10, g * (2 - q) * 0.98, g * q, g * (2 - q) * 0.98, k * m[0], k * m[1], k * m[2]); }
        else if (f.type === 'tack') put(C.tack, f.x, 0.02 + h * 0.05, f.z, 0.10 + S * 0.06, ry, Math.cos(f.step * 0.7) * 0.10, 1.12, 1.12, 1.12, ...(f.bite > 1 ? [k * 0.62, k * 0.42, k * 0.62] : [k]));
        else if (f.type === 'golf') put(C.golf, f.x, 1.5, f.z, f.z / 1.5, 0, 0, 1, 1, 1, 1);
        else if (f.type === 'dot') put(C.dot, f.x, h * 0.35, f.z, 0.1 + S * 0.1, ry, S * 0.12, 1.1, 1.1, 1.1, k);
        else if (f.wool) put(C.yarn, f.x, 1.2, f.z, f.step * 0.7, 0, f.id % 7, 1, 1, 1, 1 + f.flash * 0.6);
        else if (f.type === 'ball') { const q = 1 + f.flash * 0.06; put(C.ball, f.x, 0.80, f.z, f.step * 1.15, 0, f.id % 7, q, q, q, 1 + f.flash * 0.6); }
        else put(C.clip, f.x, h * 0.22, f.z, 0.06, ry * 0.6 + S * 0.10, S * 0.10, 1.12, 1.12, 1.12, 1 + f.flash * 2.4);
      }
      const fat = Math.min(2, 1 + 0.16 * s.rounds); for (const b of s.shots) put(C.shot, b.x, 0.98, b.z, 0, 0, 0, fat, fat, 1 + (fat - 1) * 0.5, 1);
      for (const b of s.bolts) if (b.paper) { const v = Math.sin(b.spin * 1.3 + b.x), c = b.id % 5; put(C.ribbon, b.x + v * 0.12, 0.62 + v * 0.28, b.z - 1.4, v * 0.10, Math.cos(b.spin) * 0.07, v * 0.5, 1, 1, 1, c === 1 ? 0.8 : 1, c === 2 ? 0.86 : 0.98, c === 2 ? 0.45 : c === 3 ? 0.8 : 0.94); } else put(C.staple, b.x, 0.7, b.z, b.spin, 0, 0, 1.25, 1.25, 1.25, 1.1);
      for (const r of s.rockets) if (r.u > 0) { const y = 1.2 + Math.sin(r.u * PI) * 5.2, dy = Math.cos(r.u * PI); put(C.rocket, r.x, y, r.z, dy * 0.7, 0, 0, 1.5, 1.5, 1.5, 1); if (Math.random() < 0.7) wool.length < 150 && wool.push({ x: r.x, y, z: r.z + 0.6, vx: 0, vy: 0.4, vz: 0, s: 0.24, t: 0, life: 0.4, hot: 0 }); }

      // parcels: match pool entries to the parcels that exist
      for (const p of parcels) if (p.id && !s.parcels.some(q => q.id === p.id)) { p.id = 0; p.g.visible = false; }
      for (const q of s.parcels) {
        let p = parcels.find(p => p.id === q.id); if (!p) { p = parcels.find(p => !p.id); if (!p) continue; p.id = q.id; p.g.visible = true; p.s.material = sticker[q.kind]; p.g.rotation.y = 0; }
        p.face.draw(Math.max(0, Math.ceil(q.hp)), q.kind); const j = q.shake, w = 1 - q.hp / q.max;
        p.g.position.set(q.x + (Math.random() - 0.5) * j * 0.12, 0, q.z - j * 0.10); p.g.rotation.z = (Math.random() - 0.5) * j * 0.05; p.g.scale.set(1 + w * 0.07 + j * 0.03, 1 - w * 0.10 + j * 0.02, 1 + w * 0.05);
      }
      for (const n of notes) if (n.id && !s.gates.some(g => g.id === n.id && !g.used)) { n.id = 0; n.m.visible = false; }
      const pairs = new Set(), rise = u => (1 - u) * (1 - u) * (1 - 2.6 * u);   // pops up with a small overshoot
      for (const g of s.gates) {
        if (!pairs.has(g.pair)) { pairs.add(g.pair); for (const x of [-5.45, 0, 5.45]) put(C.post, x, -0.2 - 5 * rise(g.up), g.z - 0.15, 0, 0.3, 0, 1, 1, 1, 1); }
        if (g.used) continue;
        let n = notes.find(n => n.id === g.id); if (!n) { n = notes.find(n => !n.id); if (!n) continue; n.id = g.id; n.m.visible = true; n.v = 0; }
        if (g.kind === 'perk') n.n.perk(Perks.by[g.perk]); else n.n.draw(g.kind === 'add' ? (g.val >= 0 ? '+' + g.val : '\u2212' + -g.val) : g.kind === 'times' ? '\u00d7' + g.val.toFixed(1) : 'guns up', g.kind !== 'add' || g.val >= 0);
        n.v += ((g.bump * 0.22) - n.v) * Math.min(1, dt * 14); n.m.position.set(g.x, 2.55 - 5 * rise(g.up), g.z); n.m.rotation.x = -n.v - 0.05;
      }

      const B = s.boss; boss.visible = !!B && B.kind === 'stapler' && !(B.mode === 'dead' && B.t > 0.12);
      if (B && boss.visible) {
        const hop = B.mode === 'enter' ? Math.abs(Math.sin(B.t * 9)) * 1.3 : B.mode === 'move' ? Math.abs(Math.sin(B.t * 8)) * 0.35 : B.mode === 'leave' ? Math.abs(Math.sin(B.t * 11)) * 0.8 : 0, open = B.mode === 'aim' ? Math.min(1, B.t * 2.5) : B.mode === 'leave' ? 0.5 + 0.5 * Math.sin(B.t * 26) : 0;   // snapping away with nothing left in it
        boss.position.set(B.x + (B.mode === 'aim' ? Math.sin(B.t * 60) * 0.05 : 0), hop, B.z); boss.rotation.set(B.mode === 'fire' ? Math.max(0, 0.16 - B.t * 0.5) : 0, Math.max(-0.35, Math.min(0.35, (s.x - B.x) * 0.05)), 0);
        arm.rotation.x = -(0.10 + 0.46 * open) * (B.mode === 'fire' ? Math.min(1, B.t * 1.6) : 1); arm.material.emissive.setRGB(B.flash * 0.35, B.flash * 0.16, B.flash * 0.10); boss.scale.setScalar(1 + 0.03 * Math.min(4, B.n));
      }
      // red ink on a ruler: something is about to come down it, or down on it. It darkens over the last second
      for (const i of [0, 1]) {
        const w = warn[i], mine = B && B.lane === i, golf = s.foes.reduce((a, f) => (f.type === 'golf' && !f.dead && Sim.laneOf(f.x) === i && f.z < 7 ? Math.max(a, f.z) : a), -99), hit = s.hits.reduce((a, h) => (h.lane === i && h.t > 0 && h.t < h.tell && (!a || h.t < a.t) ? h : a), null); let o = 0;
        if (mine && B.mode === 'aim') o = 0.45 + 0.12 * Math.sin(B.t * 13);
        else if (mine && B.kind !== 'typewriter' && B.mode === 'fire' && B.t < 0.5) o = 0.5 * (1 - B.t * 2);
        else if (mine && B.kind === 'shredder' && B.mode === 'open' && !s.won) o = 0.13 + Math.max(0, 1 - Math.max(0, Sim.pace('shredder', s.desk).open[B.act] - B.t)) * (0.42 + 0.12 * Math.sin(B.t * 22));
        if (hit) { const u = 1 - hit.t / hit.tell; o = Math.max(o, 0.22 + 0.46 * u + 0.10 * Math.sin(s.t * 26)); }
        if (golf > -34) o = Math.max(o, Math.min(1, (golf + 34) / 14) * (0.42 + 0.10 * Math.sin(s.t * 20)));
        w.visible = o > 0.01; w.material.opacity = o; const l = lit[i]; l.material.opacity = Math.max(0, l.material.opacity - dt * 2.6); l.visible = l.material.opacity > 0.01;
      }
      ht.offset.y = -s.t * 1.3;
      ends.draw(s, dt, slide);
      if (s.won) {
        const t = s.wonT;
        if (t > 0.7) for (let i = 0; i < 3 && bits.length < 420; i++) { col.set(CONFETTI[Math.floor(Math.random() * 6)]); bits.push({ x: rnd(-10, 10), y: rnd(13, 20), z: rnd(-26, 6), vx: 0, vy: -rnd(3, 5), vz: 0, rx: rnd(0, 6), ry: rnd(0, 6), w: rnd(-9, 9), s: rnd(0.3, 0.6), t: 0, life: rnd(3, 5), r: col.r, g: col.g, b: col.b, flap: rnd(3, 5) }); }   // ticker tape
      }

      wall.visible = s.eraser > 0 && !s.over; if (wall.visible) { const u = Math.min(1, s.eraser / Math.max(6, s.eraserMax)); wall.position.set(s.x, 0, -Sim.wallZ(s) + 0.1); wall.scale.set(0.78 + 0.27 * u, 0.40 + 0.75 * u, 0.6 + 0.5 * u); wall.rotation.z = -s.vx * 0.004; }

      sticky.visible = Sim.worth(s, 'tape') > 0 && !s.over; if (sticky.visible) sticky.material.opacity = Math.min(1, 0.62 + Sim.worth(s, 'tape'));

      if (best.visible) { const z = s.dist - bestAt; best.position.set(-5.75, -0.3, z); if (z > 14) best.visible = false; }

      // loose things fall, bounce and fade
      const fall = 30 * dt;
      for (const o of loose) { o.t += dt; o.vy -= fall; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt + slide; o.rx += o.wx * dt; o.rz += o.wz * dt; if (o.y < 0.25 && o.vy < 0) { o.y = 0.25; o.vy *= -0.42; o.vx *= 0.6; o.vz *= 0.6; o.wx *= 0.5; o.wz *= 0.5; } const k = o.t > 0.75 ? Math.max(0, 1 - (o.t - 0.75) * 4) : 1; put(C[o.type], o.x, o.y, o.z, o.rx, 0, o.rz, k, k, k, 1); }
      for (const o of fallen) { o.t += dt; o.z += slide; o.vy -= fall * 0.8; o.y = Math.max(0, o.y + o.vy * dt); const u = Math.min(1, o.t * 3.2); put(C.men, o.x, 0.16 * u + o.y, o.z, 0, o.ry, o.d * PI / 2 * u, 0.95, 0.95, 0.95, 0.86); }
      for (const o of bits) { o.t += dt; if (o.flap) { if (o.y > 0.1) o.x += Math.sin(o.t * 5 + o.rx) * dt * 2; else o.w = 0; o.vy = o.y > 0.1 ? -o.flap : 0; } else o.vy -= fall * 0.8; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt + slide; o.rx += o.w * dt; o.ry += o.w * 0.7 * dt; if (o.y < 0.08 && o.vy < 0) { o.y = 0.08; o.vy *= -0.3; o.vx *= 0.5; o.vz *= 0.5; o.w *= 0.4; } const k = o.s * Math.min(1, (o.life - o.t) * 5); if (k > 0) put(C.bit, o.x, o.y, o.z, o.rx, o.ry, 0, k, o.flap ? k * 0.22 : k, k, o.r, o.g, o.b); }
      for (const o of wool) { o.t += dt; const u = o.t / o.life; o.vx *= 1 - 3.5 * dt; o.vz *= 1 - 3.5 * dt; o.vy *= 1 - 2 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt + slide; const k = o.s * Math.min(1, u * 7) * (1 - Math.pow(u, 2.4)), h = o.hot * Math.max(0, 1 - u * 2.1); if (k > 0) put(C.wool, o.x, o.y, o.z, o.t * 2, o.t, 0, k, k, k, 1.02, 0.99 - h * 0.45, 0.95 - h * 0.85); }
      for (const o of zips) { o.t += dt; const u = Math.min(1, o.t / 0.13), v = Math.max(0, u - 0.45) / 0.55, dx = o.x2 - o.x, dz = o.z2 - o.z, L = Math.hypot(dx, dz) || 1, c = (u + v) / 2, l = Math.max(0.3, (u - v) * L); put(C.zip, o.x + dx * c, 1 + Math.sin(c * PI) * 0.7, o.z + dz * c, 0, Math.atan2(dx, dz), 0, 1, 1, l, 1); }
      const keep = (a, f) => { let w = 0; for (const o of a) if (f(o)) a[w++] = o; a.length = w; };
      keep(loose, o => o.t < 1); keep(fallen, o => o.z < 14); keep(bits, o => o.t < o.life); keep(wool, o => o.t < o.life); keep(zips, o => o.t < 0.13);

      for (const m of crowds) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.visible = m.count > 0; }
      place(dt, s);
      if (!blind) R.render(scene, cam);
    }

    const pv = new T.Vector3();
    const api = {
      calm: false, onLamp: null,
      draw, handle, resize, pace,
      set cine(v) { cine = v; }, get cine() { return cine; }, set lift(v) { lift = v; }, get lift() { return lift; },
      project(x, y, z) { pv.set(x, y, z).project(cam); return { x: (pv.x + 1) / 2 * W, y: (1 - pv.y) / 2 * H, on: pv.z < 1 }; },
      dress,
      setBest(d, text) { bestAt = d; best.visible = d > 60; if (best.visible) { const m = best.flag.material; if (m.map) m.map.dispose(); m.map = flag(text); m.needsUpdate = true; } },
      clear() { ends.clear(); gloom = 0; loose.length = fallen.length = bits.length = wool.length = zips.length = 0; shake = 0; },
      kick(v) { shake = Math.max(shake, v); },
      info: () => R.info.render, renderer: R, quality: () => ({ level, ratio }),
    };
    dress(0);
    return api;
  }

  root.View = { create };
})(self);
