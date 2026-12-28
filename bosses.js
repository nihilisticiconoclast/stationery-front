/* bosses.js: how the bosses at the far end of each desk look and move. What they do, and when, is all in sim.js.
   This only watches, and dresses it up. Each one is built the first time it's needed. */
(function (root) {
  'use strict';
  const T = root.THREE, Toys = root.Toys, Sim = root.Sim, PI = Math.PI;
  const mix = (a, b, u) => a + (b - a) * u, unit = v => Math.max(0, Math.min(1, v)), ease = u => u * u * (3 - 2 * u);
  const ramp = (t, a, b) => ease(unit((t - a) / (b - a)));           // 0 before a, 1 after b, and smooth in between
  const spring = u => (u <= 0 ? 0 : 1 - Math.exp(-6 * u) * Math.cos(u * 13));                            // out, past the mark and back

  // k is what the scene lends them: scene, plastic, matte, scraps, puff, shake, rnd, CONFETTI and calm()
  function create(k) {
    const { scene, plastic, matte, scraps, puff, shake, rnd, CONFETTI } = k;
    const solid = (g, geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const flat = (g, w, h, map, x, y, z, o) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial(Object.assign({ map, transparent: true, roughness: 0.6, envMapIntensity: 0.3 }, o))); m.position.set(x, y, z); g.add(m); return m; };
    const track = (m, x) => { m.position.x = Math.max(-0.30, Math.min(0.30, x * 0.10)); };               // eyes that follow the squad

    // Beaten machines are thrown back to the edge, topple over it, and are gone. t is seconds since the winning shot.
    function topple(g, z, t, home) {
      const back = unit(t / 1.25), fall = Math.max(0, t - 1.25), tip = Math.min(2.0, fall * fall * 1.55), drop = Math.max(0, fall - 0.95), jitter = k.calm() ? 0 : 0.22;
      g.position.set(rnd(-0.5, 0.5) * jitter, 5.6 * Math.sin(tip) - drop * drop * 60 + rnd(0, 0.6) * jitter, mix(z, home, 1 - (1 - back) * (1 - back)) + 5.6 * (Math.cos(tip) - 1) - drop * 6);
      g.rotation.set(-tip, 0, rnd(-0.06, 0.06) * jitter); g.visible = t < 2.7;
    }
    function wreck(g, t, dt, hex) {        // the smoke and scraps that go with it
      if (t < 1.3 && Math.random() < dt * 20) { const x = rnd(-7, 7); puff(x, rnd(1, 7), g.position.z + 0.5, 6, 1.1, 6, Math.random() < 0.6); scraps(x, rnd(2, 7), g.position.z + 1, 8, hex, 0.4, 12); shake(0.65); }
      if (t > 2.75 && t - dt <= 2.75) { shake(1); for (const x of [-6, -2, 2, 6]) scraps(x, 0.5, -37, 22, hex, 0.5, 24); puff(0, 0.5, -37, 22, 1.8, 10); }
    }

    // ---------------------------------------------------------------- the shredder
    const shredder = {
      make() {
        const S = Toys.shredder, g = this.g = new T.Group(); this.shell = plastic.clone(); this.glare = plastic.clone(); this.mouths = [];
        solid(g, S.body(), this.shell); solid(g, S.face(), plastic); this.pupils = new T.Mesh(S.pupils(), this.glare); g.add(this.pupils); flat(g, 3.2, 1.6, Toys.warnings(), -5.65, 5.2, -0.23);
        const teeth = S.roller(), flap = S.shutter();
        for (const x of [-2.92, 2.92]) {
          const door = new T.Mesh(flap, this.shell), up = new T.Mesh(teeth, plastic), low = new T.Mesh(teeth, plastic), hot = new T.Mesh(new T.PlaneGeometry(5.4, 3.2), new T.MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false, fog: false }));
          door.position.set(x, 1.5, -0.36); up.position.set(x, 2.2, -1.6); low.position.set(x, 0.5, -1.6); hot.position.set(x, 1.5, -3.4); g.add(door, up, low, hot); this.mouths.push({ door, up, low, hot, v: 0 });
        }
      },
      draw(b, s, dt) {
        const g = this.g, on = b.mode === 'open' || b.mode === 'fire' || b.mode === 'shut' || (b.mode === 'wake' && b.t > 0.5), rattle = k.calm() ? 0 : b.mode === 'jam' ? 0.10 : on ? 0.035 : 0, wait = Sim.pace('shredder', s.desk).open[b.act];
        this.shell.color.set(k.tint());
        if (s.won) { topple(g, b.z, s.wonT, -29.9); wreck(g, s.wonT, dt, CONFETTI); } else { g.position.set(rnd(-0.5, 0.5) * rattle, rnd(0, 0.6) * rattle - 0.02, b.z); g.rotation.set(0, 0, rnd(-0.06, 0.06) * rattle); }
        this.glare.emissive.setRGB(on ? 0.55 : 0, 0, 0); track(this.pupils, s.x); this.pupils.position.y = on ? -0.04 : -0.16; this.shell.emissive.setRGB(b.flash * 0.22, b.flash * 0.09, b.flash * 0.05);
        this.mouths.forEach((m, i) => {
          const wide = !s.won && (b.mode === 'open' || (b.mode === 'fire' && b.t < 0.35)) && b.lane === i ? 1 : b.mode === 'jam' || s.won ? 0.35 : on ? 0.10 : 0; m.v += (wide - m.v) * Math.min(1, dt * (wide > m.v ? 13 : 16));
          m.door.position.y = 1.5 + m.v * 3.1; m.door.position.z = -0.36 - m.v * 0.75; m.door.visible = m.v < 0.97;
          if (on) { m.up.rotation.x += dt * 11; m.low.rotation.x -= dt * 11; }
          const u = b.mode === 'open' ? unit(b.t / wait) : 1; m.hot.material.color.setRGB(1, 0.62 - 0.50 * u, 0.20 - 0.14 * u);
          m.hot.material.opacity = m.v > 0.3 && !s.won ? (0.35 + 0.6 * u) * (0.88 + 0.12 * Math.sin(b.t * 40)) : b.mode === 'jam' ? 0.25 + 0.2 * Math.random() : 0;
        });
        if (on && Math.random() < dt * 9) scraps(rnd(-6, 6), 8.4, b.z - 5, 1, CONFETTI, 0.3, 6);        // bits of whatever it had for lunch
        if (b.mode === 'jam' && Math.random() < dt * 16) puff(Sim.laneX(b.lane) + rnd(-2, 2), 2.4, b.z + 0.6, 1, 0.8, 3);
      },
    };

    // ---------------------------------------------------------------- the typewriter
    const LETTER = ['Dear soldiers,', 'It has come to my attention', 'that you are on my desk.'];
    const typewriter = {
      make() {
        const S = Toys.typewriter, g = this.g = new T.Group(); this.coat = plastic.clone(); this.jolt = 0; this.step = 0; this.out = 0; this.carry = 0; this.spin = 0; this.typed = '';
        solid(g, S.body(), this.coat); this.pupils = new T.Mesh(S.pupils(), plastic); g.add(this.pupils);
        g.add(new T.Mesh(S.letters(), new T.MeshBasicMaterial({ map: Toys.alphabet(), transparent: true }))); flat(g, 6.2, 1.16, Toys.brand(), 0, 4.25, -5.36);
        this.carriage = new T.Group(); this.carriage.position.set(0, 8.0, -8.4); solid(this.carriage, S.carriage(), plastic); g.add(this.carriage);
        const c = document.createElement('canvas'); c.width = 512; c.height = 400; this.ink = c.getContext('2d'); this.page = new T.CanvasTexture(c); this.page.colorSpace = T.SRGBColorSpace; const p = flat(this.carriage, 9.2, 7.2, this.page, 0, 3.95, -0.90, { roughness: 0.9 }); p.rotation.x = -0.10; this.write('');
        this.bell = new T.Group(); this.coil = solid(this.bell, S.spring(), plastic); this.dome = solid(this.bell, S.bell(), plastic.clone()); g.add(this.bell);
        this.arms = [0, 1].map(i => { const a = new T.Group(), up = flat(a, 4, 4, null, 0, 0.955, 27), down = flat(a, 4, 4, null, 0, -0.355, 27); solid(a, S.arm(), plastic); up.rotation.x = -PI / 2; down.rotation.set(PI / 2, 0, 0); a.position.set(Sim.laneX(i), 1.2, -3); a.faces = [up, down]; a.visible = false; g.add(a); return a; });
        this.cut = {};                      // letters, as they're needed
        this.stamps = Array.from({ length: 8 }, () => { const m = new T.Mesh(new T.PlaneGeometry(4.4, 4.4), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -PI / 2; m.visible = false; scene.add(m); return m; }); this.next = 0;
      },
      glyph(ch) { return this.cut[ch] || (this.cut[ch] = Toys.glyph(ch)); },
      write(word, all) {                    // the letter it's in the middle of
        const g = this.ink; g.fillStyle = '#fbf6e6'; g.fillRect(0, 0, 512, 400); g.fillStyle = '#3a3340'; g.textAlign = 'left'; g.font = '400 27px "Courier Prime", "Courier New", monospace'; LETTER.forEach((t, i) => g.fillText(t, 34, 62 + i * 40));
        g.textAlign = 'center'; g.fillStyle = '#c4281c'; g.font = '700 118px "Courier Prime", "Courier New", monospace'; g.fillText(all ? word : word + '_'.repeat(Math.max(0, (this.word || '').length - word.length)), 256, 318); this.page.needsUpdate = true;
      },
      handle(e, s) {
        const b = s.boss;
        if (e.k === 'key') { this.jolt = 1; this.step += 0.55; if (b.shown === 0) this.typed = ''; this.word = b.word; this.typed += e.ch; this.write(this.typed); }
        else if (e.k === 'slam') {
          shake(0.75); puff(e.x, 0.3, 4, 7, 0.8, 6); puff(e.x, 0.3, -5, 7, 0.8, 6); scraps(e.x, 0.5, -1, 8, ['#2a2c33', '#cfd6d8', '#fbf3df'], 0.22, 9);
          for (const o of this.stamps) if (o.visible && o.position.x === e.x) o.material.opacity = Math.min(o.material.opacity, 0.12);      // the new letter goes over the last one
          const m = this.stamps[this.next++ % 8]; m.material.map = this.glyph(e.ch); m.material.needsUpdate = true; m.material.opacity = 0.82; m.position.set(e.x, 0.05, -1); m.visible = true;
        } else if (e.k === 'ding') { this.step = 0; scraps(e.x, 2.5, e.z + 2, 8, ['#f2bb3d', '#ffe39a'], 0.2, 7); }
        else if (e.k === 'jam') { shake(1); puff(0, 5, e.z - 2, 20, 1.4, 8, true); scraps(0, 4, e.z + 1, 34, ['#fbf3df', '#cfd6d8', '#2a2c33'], 0.36, 14); }
        else if (e.k === 'won') { this.write('THE END', true); shake(1); scraps(-3, 3, e.z + 1, 40, ['#fbf3df', '#cfd6d8', '#f2bb3d'], 0.45, 16); scraps(3, 3, e.z + 1, 40, ['#fbf3df', '#cfd6d8', '#2a2c33'], 0.45, 16); puff(0, 3, e.z + 1, 24, 1.7, 10, true); }
      },
      draw(b, s, dt) {
        const g = this.g, awake = b.mode !== 'sleep', out = (b.mode === 'ding' && b.t > 0.12) || (b.mode === 'open' && Sim.pace('typewriter', s.desk).open[b.act] - b.t > 0.18);
        this.jolt = Math.max(0, this.jolt - dt * 7);
        if (s.won) { topple(g, b.z, s.wonT, -30.5); wreck(g, s.wonT, dt, ['#fbf3df', '#cfd6d8', '#fbf6e6', '#f2bb3d']); }
        else { const r = k.calm() ? 0 : b.mode === 'jam' ? 0.10 : 0; g.position.set(rnd(-0.5, 0.5) * r, -0.10 * this.jolt, b.z); g.rotation.set(this.jolt * 0.012, 0, rnd(-0.06, 0.06) * r); }
        this.coat.emissive.setRGB(b.flash * 0.10, b.flash * 0.07, b.flash * 0.02); track(this.pupils, s.x); this.pupils.position.y = awake ? 0 : -0.35;
        if (b.mode === 'jam') { this.spin += dt * 9; this.pupils.position.x = Math.cos(this.spin) * 0.4; this.pupils.position.y = Math.sin(this.spin) * 0.4; }
        // the carriage creeps along as it types, and flies to the bell's end of the machine at the end of the line
        const to = b.mode === 'ding' || b.mode === 'open' ? (b.lane ? 3.4 : -3.4) : b.mode === 'type' ? (b.lane ? 1.4 : -1.4) - this.step : b.mode === 'wake' ? Math.sin(b.t * 5) * 3 : 0;
        this.carry += (to - this.carry) * Math.min(1, dt * (b.mode === 'ding' ? 16 : 9)); this.carriage.position.x = this.carry;
        // the bell, on its spring
        this.out = out && !s.won ? this.out + dt : 0; const u = this.out ? spring(this.out * 1.6) : 0, ring = b.flash * (k.calm() ? 0.3 : 1); this.bell.visible = u > 0.02;
        if (this.bell.visible) { this.bell.position.set(b.x, -0.3, 1.7); this.coil.scale.y = 2.2 * u; this.dome.position.y = 2.1 * u; this.dome.rotation.set(Math.sin(b.t * 47) * 0.09 * ring, 0, Math.sin(b.t * 61) * 0.16 * ring); this.dome.material.emissive.setRGB(ring * 0.4, ring * 0.24, 0); }
        // the two long arms. One swings up as its ruler is marked, and comes down on the beat
        this.arms.forEach((a, i) => {
          const hs = s.hits.filter(h => h.lane === i), next = hs.filter(h => h.t > 0).sort((p, q) => p.t - q.t)[0], last = hs.filter(h => h.t <= 0).sort((p, q) => q.t - p.t)[0]; let r = 1.9;
          if (next && next.t < 0.6 && (!last || last.t < -0.16)) r = next.t > 0.15 ? mix(1.30, 1.9, ease(unit((next.t - 0.15) / 0.40))) : 1.30 * Math.pow(next.t / 0.15, 0.6);
          else if (last) r = last.t > -0.10 ? 0 : mix(0, 1.9, ramp(-last.t, 0.10, 0.52));
          if (b.mode === 'jam') r = 0.95 + i * 0.12 + (k.calm() ? 0 : rnd(-0.03, 0.03));
          a.visible = r < 1.88 && !s.won; if (!a.visible) return;
          const ch = (next && r > 0 && (!last || last.t < -0.16) ? next : last || next || {}).ch; if (ch && a.ch !== ch) { a.ch = ch; for (const f of a.faces) { f.material.map = this.glyph(ch); f.material.needsUpdate = true; } }
          a.rotation.set(-r, b.mode === 'jam' ? (i ? 0.16 : -0.16) : 0, 0, 'YXZ');
        });
        if (b.mode === 'jam' && Math.random() < dt * 16) puff(rnd(-4, 4), 5, b.z - 3, 1, 0.8, 3);
      },
      after(dt, slide, here) { for (const m of this.stamps) if (m.visible) { m.material.opacity -= dt * (here ? 0.10 : 0.5); m.position.z += slide; m.visible = m.material.opacity > 0.02; } },   // the ink fades
    };

    // ---------------------------------------------------------------- the boss
    const TOYS = ['mug', 'trophy', 'plate'], SMASH = [['#fbf6e6', '#e8dfc8', '#6b4326'], ['#eab23a', '#fff0b8', '#b98216'], ['#eab23a', '#5b3524', '#8a5a3c']];
    const cat = {
      make() {
        const S = Toys.cat, g = this.g = new T.Group(); this.wide = 0.3; this.lid = 0; this.ears = 0; this.nod = 0; this.look = [0, 0]; this.blink = 3; this.drop = 1;
        solid(g, S.chair(), plastic, 0, 0, -12); this.body = solid(g, S.body(), matte, 0, 1, -3); this.tie = solid(g, S.tie(), plastic, 0, 0.6, 0.9); this.tail = solid(g, S.tail(), matte, 7.5, 1, -6);
        const h = this.head = new T.Group(); g.add(h); solid(h, S.head(), matte); this.yawn = new T.Mesh(S.mouth(), plastic); this.yawn.position.set(0, -1.75, 3.25); h.add(this.yawn);
        const ear = S.ear(), eye = S.eye(), pup = S.pupil(), lid = S.lid(), paw = S.paw(), arm = S.arm();
        this.sides = [-1, 1].map(x => { const e = { x, ear: solid(h, ear, matte, x * 2.75, 2.55, -0.4), eye: solid(h, eye, plastic, x * 1.72, 0.62, 2.88), pupil: new T.Mesh(pup, plastic), top: new T.Mesh(lid, matte), low: new T.Mesh(lid, matte), paw: solid(g, paw, matte), arm: solid(g, arm, matte), at: new T.Vector3(x * 2.9, 0, 6.2) }; for (const m of [e.pupil, e.top, e.low]) h.add(m); e.top.position.copy(e.eye.position); e.low.position.copy(e.eye.position); return e; });
        this.toys = TOYS.map((id, i) => { const t = new T.Group(); solid(t, Toys.models[id](), plastic); if (id === 'mug') { t.scale.setScalar(1.12); const l = flat(t, 1, 1, Toys.plaque('BOSS'), 0, 2.65, 0); l.geometry = new T.CylinderGeometry(2.03, 2.03, 0.95, 14, 1, true, -0.85, 1.7); } if (id === 'plate') flat(t, 3.9, 1.10, Toys.plaque('THE BOSS'), 0, 0.77, 0.56).rotation.x = -0.44; t.visible = false; scene.add(t); return t; });
        this.from = new T.Vector3(); this.to = new T.Vector3();
      },
      handle(e, s) {
        if (e.k === 'slam') { shake(0.85); puff(e.x, 0.3, 4, 9, 1.0, 7); puff(e.x, 0.3, -4, 7, 0.9, 6); }
        else if (e.k === 'toy') { this.drop = e.n ? 0 : 1; }
        else if (e.k === 'pat') { scraps(e.x, 1, e.z, 6, ['#ffffff', '#ffe9a8'], 0.18, 7); this.hop = 1; }
        else if (e.k === 'shift') { if (Math.random() < 0.4) scraps(e.x, rnd(0.6, 2.2), e.z, 1, '#ffe9a8', 0.13, 5); }
        else if (e.k === 'won') { this.act = 2; }
      },
      // Which toy, where, and how far through being knocked off it is. The last one goes the same way after the fight is won.
      toy(b, s, dt) {
        const tipping = b.mode === 'jam' || s.won, i = b.mode === 'jam' ? b.act - 1 : b.act, t = s.won ? s.wonT + 0.55 : b.t; this.hop = Math.max(0, (this.hop || 0) - dt * 4);
        this.toys.forEach((m, j) => { m.visible = j === i && (tipping ? t < 3.4 : true); }); const m = this.toys[i], side = b.lane ? 1 : -1; let x = b.x, y = 0, z = b.mode === 'sleep' ? b.toy + (b.z - Sim.TUNE.end.near) : b.toy, r = 0;
        if (this.drop < 1) { this.drop = Math.min(1, this.drop + dt * 1.9); const u = this.drop; y = u < 0.6 ? 16 * (1 - u * u / 0.36) : Math.sin((u - 0.6) / 0.4 * PI) * 0.9; if (u >= 0.6 && !this.thud) { this.thud = true; shake(0.5); puff(x, 0.2, z, 9, 0.8, 5); } } else this.thud = false;
        if (tipping) {
          const boop = 0.55 * ramp(t, 1.30, 1.38) + 0.65 * ramp(t, 1.85, 1.93), go = unit((t - 2.42) / 0.62); x += side * (boop + 13 * go); z -= 8.5 * go * go; r = side * (-0.10 * Math.sin(unit((t - 1.30) / 0.2) * PI) - 0.14 * Math.sin(unit((t - 1.85) / 0.24) * PI) - 1.5 * go);
          if (z < -29.2) y -= Math.pow(Math.max(0, t - 2.92) * 9, 2); if (go > 0) y += Math.sin(go * PI) * 0.8;
          if (t > 3.30 && t - dt <= 3.30) { shake(0.8); scraps(side * 14, 0.4, -31, 26, SMASH[i], 0.42, 17); puff(side * 14, 0.4, -31, 10, 1.2, 7); }
        }
        m.position.set(x, y + this.hop * 0.7 * Math.sin(this.hop * PI) - 0.02, z); m.rotation.set(0, i === 0 ? side * -0.35 : 0, r - this.hop * side * 0.12);
        return tipping ? { t, x, z, side } : null;
      },
      draw(b, s, dt) {
        const g = this.g, asleep = b.mode === 'sleep', won = s.won, tip = this.toy(b, s, dt), up = s.hits.filter(h => h.t > 0).sort((p, q) => p.t - q.t)[0], calm = k.calm();
        const poise = up ? unit(1 - (up.t - 0.25) / (up.tell - 0.25)) : 0, wiggle = calm ? 0 : poise * Math.sin(s.t * 30) * 0.16, now = s.t, snooze = asleep ? 1 : b.mode === 'wake' ? 1 - ramp(b.t, 0.35, 0.7) : won ? ramp(s.wonT, 3.9, 4.7) : 0, breath = Math.sin(now * (snooze > 0.5 ? 1.7 : 2.6)) * 0.12;
        g.position.set(0, 0, b.z - 7); this.body.position.set(wiggle * 1.6, 1 + breath, -3); this.body.scale.set(1 + breath * 0.12, 1, 1); this.tie.position.y = 0.6 + breath;
        this.tail.rotation.set(0, 0, Math.sin(now * (up ? 7 : 1.7)) * (up ? 0.22 : 0.13)); this.tail.position.x = 7.5 + wiggle;
        // where it's looking: at you, at whatever is about to go, then back at you
        let lx = Math.max(-1, Math.min(1, s.x / 3.2)), ly = -0.55, tilt = 0, yawn = 0;
        if (tip) { const at = tip.side * (tip.t > 2.42 ? 1.5 : 1.0); if (tip.t < 0.75 || (tip.t > 1.2 && tip.t < 3.2)) { lx = at; ly = tip.t > 2.6 ? -1 : -0.7; } else { lx = 0; ly = -0.2; } tilt = tip.t > 0.75 && tip.t < 1.2 ? 0.10 * tip.side : tip.t > 2.5 && tip.t < 3.3 ? -0.16 * tip.side : 0; }
        if (won) yawn = ramp(s.wonT, 2.98, 3.3) * (1 - ramp(s.wonT, 3.7, 4.05));
        this.look[0] += (lx - this.look[0]) * Math.min(1, dt * 9); this.look[1] += (ly - this.look[1]) * Math.min(1, dt * 9); this.nod += (tilt - this.nod) * Math.min(1, dt * 8);
        this.head.position.set(wiggle + this.look[0] * 0.35, 5.4 + breath * 0.8 - poise * 0.9 - snooze * 1.9 + yawn * 0.5, -0.6 + snooze * 0.8 + poise * 0.7); this.head.rotation.set(snooze * 0.24 - yawn * 0.42 + poise * 0.05, this.look[0] * 0.20, this.nod + (snooze > 0.5 ? 0.05 : 0), 'YXZ');
        this.yawn.scale.set(0.2 + yawn * 0.9, Math.max(0.001, yawn), 0.3 + yawn * 0.7); this.yawn.visible = yawn > 0.03;
        // eyes: slits when it's bored, saucers just before it pounces
        this.wide += ((poise > 0.05 ? 0.38 + 0.60 * poise : tip && tip.t < 2.6 ? 0.70 : 0.26) - this.wide) * Math.min(1, dt * 12); if ((this.blink -= dt) < -0.16) this.blink = rnd(2, 5);
        const shut = Math.max(snooze, yawn, this.blink < 0 && !poise ? 1 : 0, tip && tip.t > 3.35 ? 0.62 : 0), lid = mix(-0.15, 2.05, shut) - (up ? 0.25 : 0); this.lid += (lid - this.lid) * Math.min(1, dt * 22); this.ears += (poise - this.ears) * Math.min(1, dt * 10);
        for (const e of this.sides) {
          e.pupil.position.set(e.x * 1.72 + this.look[0] * 0.30, 0.62 + this.look[1] * 0.26, 3.50); e.pupil.scale.set(this.wide, 0.94, 0.30); e.top.rotation.x = -1.35 + this.lid; e.low.rotation.set(PI + 1.35 - Math.max(0, this.lid - 0.8) * 0.50, 0, 0); e.pupil.visible = this.lid < 1.7;
          e.ear.rotation.set(-0.12 - this.ears * 0.35, e.x * (0.35 + this.ears * 0.75), -e.x * (0.34 + this.ears * 0.45));
          // the paws. Resting on the edge, or raised, or halfway down the ruler on top of somebody
          const i = e.x > 0 ? 1 : 0, hs = s.hits.filter(h => h.lane === i), next = hs.filter(h => h.t > 0).sort((p, q) => p.t - q.t)[0], last = hs.filter(h => h.t <= 0)[0], far = 33 - (b.z + 25); let px = e.x * 2.9, py = 0, pz = 6.2;
          if (next && !(last && last.t > -0.4)) { const u = ramp(next.tell - next.t, 0, Math.min(0.5, next.tell * 0.45)), v = Math.pow(unit(1 - next.t / 0.20), 1.4); py = mix(9.5 * u + Math.sin(now * 26) * 0.12 * u, 0, v * v) + Math.sin(v * PI) * 2.5; pz = mix(6.2 + 3.0 * u, far, v); }
          else if (last) { const v = ramp(-last.t, 0.14, 0.56); pz = mix(far, 6.2, v); py = Math.sin(v * PI) * 1.6; }
          else if (tip && tip.side === e.x) { const t = tip.t, up2 = ramp(t, 0.55, 1.1) * (1 - ramp(t, 3.0, 3.4)), poke = Math.sin(unit((t - 1.18) / 0.34) * PI) * 1.5 + Math.sin(unit((t - 1.73) / 0.34) * PI) * 1.7 + ramp(t, 2.32, 2.62) * 6.5 * (1 - ramp(t, 2.75, 3.2)); px -= e.x * 2.7 * up2 - e.x * poke; py = 1.5 * up2; pz = mix(6.2, tip.t < 2.4 ? 8.6 : 7.4, up2); }
          e.at.set(px, py, pz); e.paw.position.lerp(e.at, next || last ? 1 : Math.min(1, dt * 22)); e.paw.rotation.x = next && py > 1 ? -0.55 * unit(py / 9) : 0;
          this.from.set(e.x * 3.6 + wiggle, 0.2, -1); this.to.copy(e.paw.position); this.to.y += 1.35; this.to.z -= 1.1; e.arm.position.copy(this.from); e.arm.lookAt(this.to.x, this.to.y, this.to.z + g.position.z); e.arm.scale.set(1, 1, this.from.distanceTo(this.to));
        }
        if (snooze > 0.8 && Math.random() < dt * 1.1) puff(4.6, 9.5, b.z - 6, 1, 0.55, 1.4);              // zzz
      },
    };

    // ---------------------------------------------------------------- whichever of them is here
    const all = { shredder, typewriter, cat };
    return {
      draw(s, dt, slide) {
        const b = s.boss && all[s.boss.kind] && s.boss.z > -78 ? s.boss : null;
        for (const id in all) {
          const a = all[id], here = !!b && b.kind === id; if (here && !a.g) { a.make(); scene.add(a.g); }
          if (!a.g) continue; if (!here && a.toys) a.toys.forEach(m => { m.visible = false; });
          a.g.visible = here; if (here) a.draw(b, s, dt); if (a.after) a.after(dt, slide, here);
        }
      },
      handle(e, s) { const a = s.boss && all[s.boss.kind]; if (a && a.g && a.handle) a.handle(e, s); },
      clear() { if (cat.g) cat.drop = 1; if (typewriter.g) for (const m of typewriter.stamps) m.visible = false; },
    };
  }

  root.Bosses = { create };
})(self);
