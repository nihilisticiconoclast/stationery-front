/* sim.js: the rules of the game, with no drawing in it.
   Because it is pure logic it can also be run without a screen, thousands of games at a time,
   which is how the difficulty was tuned. Everything worth fiddling with is in TUNE.

   Space: x runs left to right, z runs away from the camera (negative = further ahead).
   The squad stays at z = 0 and the desk slides towards it. One unit is one "centimetre". */
(function (root) {
  'use strict';

  const TUNE = {
    startMen: 5,
    maxMen: 70,
    march: 5,            // cm of ruler per second
    steer: 17,           // the squad's top sideways speed
    fireRate: 2.4,       // shots per soldier per second
    shotSpeed: 54,
    range: -49,          // how far ahead a shot carries
    spawn: -72,          // where things appear, lost in the haze

    // Each wave is priced in seconds of firepower. "power" is the firepower a decent player
    // should have by wave w; hordes and parcels then ask for a share of what that could shoot
    // in the time available. When the two shares pass 1 you cannot have both, so you must choose.
    power: w => 11.4 * Math.pow(w, 0.89) * Math.pow(1.075, Math.max(0, w - 12)),
    follow: 0.47,        // how far the price bends towards the firepower you really have (0 = not at all)
    hordeShare: w => (0.31 + 0.055 * w) * Math.min(1, 0.5 + 0.13 * w),
    parcelShare: w => Math.min(0.68, 0.20 + 0.016 * w),
    pickShare: 0.52,                    // the same, when two parcels come at once and you should only manage one
    recruits: w => 4.2 + 0.55 * w,       // soldiers in a parcel
    gateMax: w => 6 + 1.1 * w,          // most a sticky note can be shot up to
    gatePer: 0.445,                     // seconds of fire per +1 on a sticky note
    bossSecs: b => 6 + 3 * b,           // seconds of fire to break the stapler
    gap: w => Math.max(33, 43 - 0.5 * w),   // cm between waves
    bossEvery: 6,

    rapid: 0.20, rapidMax: 9,   // each "rapid fire" adds this much to the rate
    rounds: 0.40,               // each "heavy rounds" adds this much damage
  };

  const LANE = 2.85, HALF = 2.6;       // lane centre and half width
  const EDGE = 3.25;                   // how far out the squad's centre may go
  const FOES = {
    pin:  { r: 0.42, speed: 2.3, bite: 1, hp: 1 },
    tack: { r: 0.46, speed: 6.0, bite: 1, hp: 0.7 },
    clip: { r: 1.05, speed: 0.9, bite: 6, hp: 15 },
  };
  const LOOT = ['recruits', 'rapid', 'rounds', 'bazooka', 'eraser'];

  // Where each soldier stands: a honeycomb, filled from the middle outwards.
  const SLOTS = (() => {
    const s = [];
    for (let r = -9; r <= 9; r++) for (let c = -3; c <= 3; c++) {
      const x = (c + (r & 1 ? 0.5 : 0)) * 0.80, z = r * 0.76;
      if (Math.abs(x) <= 2.15) s.push({ x, z, k: x * x * 1.25 + z * z * 0.62 + (z > 0 ? -0.05 : 0) });
    }
    return s.sort((a, b) => a.k - b.k).slice(0, 90);
  })();

  function roll(s) {              // the dice (mulberry32). The state is plain data, so a run can be saved and picked up again
    const a = s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const BINS = Array.from({ length: 48 }, () => []);   // scratch space for finding neighbours

  function create(seed) {
    const s = {
      seed: (seed == null ? Math.random() * 2 ** 32 : seed) | 0,
      t: 0, dist: 0, x: 0, tx: 0, vx: 0, id: 1,
      men: [], shots: [], foes: [], parcels: [], gates: [], rockets: [], bolts: [],
      boss: null, bosses: 0, wave: 0, nextWave: 0, lastKind: '',
      rapid: 0, rounds: 0, bazooka: 0, eraser: 0, eraserMax: 0, rocketCool: 1,
      kills: 0, lost: 0, opened: 0, peak: 0, over: false, overT: 0, endedBy: '',
      log: [], marks: [], logT: 0, ev: [],
    };
    for (let i = 0; i < TUNE.startMen; i++) addMan(s);
    s.peak = s.men.length;
    return s;
  }

  // ------------------------------------------------------------------ helpers
  const rate = s => TUNE.fireRate * (1 + TUNE.rapid * s.rapid);
  const damage = s => 1 + TUNE.rounds * s.rounds;
  const firepower = s => s.men.length * rate(s) * damage(s);
  const price = (s, w) => { const p = TUNE.power(w); return Math.pow(p, 1 - TUNE.follow) * Math.pow(Math.max(firepower(s), p * 0.2), TUNE.follow); };
  const laneX = lane => (lane ? LANE : -LANE);
  const laneOf = x => (x > 0 ? 1 : 0);

  function addMan(s, from) {        // from: where he leaps in from, or nothing if he starts in the ranks
    if (s.men.length >= TUNE.maxMen) return false;
    const i = s.men.length, slot = SLOTS[i], x = from ? from.x + (roll(s) - 0.5) * 2.4 : s.x + slot.x, z = from ? from.z + (roll(s) - 0.5) * 1.6 : slot.z;
    s.men.push({
      id: s.id++, x, z, fx: x, fz: z, air: from ? 1 : 0, wait: from ? roll(s) * 0.18 : 0,
      cool: roll(s) / rate(s), step: roll(s) * 6.28, kick: 0,
    });
    if (s.men.length > s.peak) s.peak = s.men.length;
    return true;
  }

  function loseMan(s, i, by) {
    const m = s.men[i];
    s.ev.push({ k: 'manDown', x: m.x, z: m.z, id: m.id });
    s.men[i] = s.men[s.men.length - 1];   // the last man runs up to fill the gap
    s.men.pop();
    s.lost++;
    if (!s.men.length) { s.over = true; s.endedBy = by; s.ev.push({ k: 'over', by }); }
  }

  function recruit(s, n, from) {
    let got = 0;
    for (let i = 0; i < n; i++) if (addMan(s, from)) got++;
    return got;
  }

  // ------------------------------------------------------------------ waves
  function foe(s, type, x, z, hp) {
    const f = FOES[type];
    s.foes.push({ id: s.id++, type, x, z, hp, max: hp, r: f.r, speed: f.speed * (0.92 + roll(s) * 0.16), bite: f.bite, step: roll(s) * 6.28, flash: 0, drop: z > -50 ? 1 + (-20 - z) * 0.03 : 0, dead: false });
  }

  function horde(s, lane, z, total, n) {          // a block of pins, a few of them tougher-looking rows
    const hp = Math.max(1, total / n), across = Math.min(6, 3 + Math.floor(n / 9));
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / across), col = i % across, inRow = Math.min(across, n - row * across);
      const x = laneX(lane) + (col - (inRow - 1) / 2) * (4.3 / across) + (roll(s) - 0.5) * 0.35;
      foe(s, 'pin', x, z - row * 1.02 - roll(s) * 0.4, hp);
    }
  }

  function parcel(s, lane, z, hp, kind, w) {
    const amount = kind === 'recruits' ? Math.round(TUNE.recruits(w)) : kind === 'eraser' ? Math.round(5 + 0.9 * w) : 1;
    hp = Math.max(6, Math.round(hp));
    s.parcels.push({ id: s.id++, x: laneX(lane), lane, z, hp, max: hp, kind, amount, shake: 0, half: 1.45, deep: 1.0 });
  }

  function gatePair(s, z, w, kinds) {
    const p = price(s, w), id = s.id; s.id += 2;
    const flip = roll(s) < 0.5 ? 1 : 0;
    kinds.forEach((g, i) => {
      s.gates.push({ id: id + i, pair: id, lane: i ^ flip, x: laneX(i ^ flip), z, kind: g.kind, val: g.val, per: Math.max(1, p * TUNE.gatePer), acc: 0, max: g.max, bump: 0, up: z > -50 ? 0 : 1 });
    });
  }

  function pickLoot(s, w, not) {
    const bag = [['recruits', 4], ['rapid', s.rapid >= TUNE.rapidMax ? 0 : 3], ['rounds', 3], ['bazooka', w < 3 || s.bazooka >= 4 ? 0 : 2], ['eraser', w < 4 ? 0 : 1.6]].filter(b => b[0] !== not);
    let r = roll(s) * bag.reduce((a, b) => a + b[1], 0);
    for (const [k, v] of bag) if ((r -= v) < 0) return k;
    return 'recruits';
  }

  function nextWave(s) {
    const w = ++s.wave, z = TUNE.spawn, gap = TUNE.gap(w), secs = gap / TUNE.march;
    const worth = price(s, w), budget = worth * secs;    // what a decent squad can shoot this wave
    const H = budget * TUNE.hordeShare(w), P = budget * TUNE.parcelShare(w);
    const n = Math.min(62, Math.round(5 + 2.7 * w)), side = roll(s) < 0.5 ? 0 : 1;
    s.nextWave = s.dist + gap;
    s.ev.push({ k: 'wave', n: w });

    if (w % TUNE.bossEvery === 0) {
      const b = ++s.bosses, hp = Math.round(Math.min(worth, firepower(s) * 1.25) * TUNE.bossSecs(b));
      s.boss = { id: s.id++, x: laneX(side), tx: laneX(side), z, hp, max: hp, n: b, mode: 'enter', t: 0, lane: side, flash: 0, jaw: 0, shots: 0 };
      s.nextWave = Infinity;
      s.ev.push({ k: 'bossIn', n: b });
      return;
    }

    let kind;
    if (w === 1) kind = 'classic';
    else if (w === 2) kind = 'gates';
    else if (w === 3) kind = 'pickOne';
    else {
      const bag = ['classic', 'classic', 'gates', 'pickOne', 'heavy', 'rush'].filter(k => k !== s.lastKind);
      kind = bag[Math.floor(roll(s) * bag.length)];
    }
    s.lastKind = kind;

    if (kind === 'classic') {                            // horde one side, parcel on the other
      horde(s, side, z, H, n);
      parcel(s, 1 - side, z + 3, P, w === 1 ? 'recruits' : pickLoot(s, w), w);
    } else if (kind === 'pickOne') {                     // two parcels, and not time for both
      const a = w === 3 ? 'rapid' : pickLoot(s, w), b = w === 3 ? 'recruits' : pickLoot(s, w, a);
      parcel(s, side, z, budget * TUNE.pickShare, a, w); parcel(s, 1 - side, z, budget * TUNE.pickShare, b, w);
      const k = Math.max(3, Math.round(n * 0.35));
      horde(s, side, z + 11, H * 0.2, k); horde(s, 1 - side, z + 7, H * 0.2, k);
    } else if (kind === 'gates') {                       // sticky notes: clear the pins, shoot one up, walk through it
      const base = 1 + Math.round(w * 0.15);
      gatePair(s, z - 3, w, [{ kind: 'add', val: base, max: Math.round(TUNE.gateMax(w)) }, { kind: 'add', val: -(2 + Math.round(w * 0.4)), max: Math.round(TUNE.gateMax(w) * 1.7) }]);
      horde(s, side, z + 13, H * 0.42, Math.ceil(n / 2)); horde(s, 1 - side, z + 7, H * 0.42, Math.ceil(n / 2));
    } else if (kind === 'heavy') {                       // bulldog clips one side, pins and a parcel on the other
      const c = 1 + Math.floor(w / 6);
      for (let i = 0; i < c; i++) foe(s, 'clip', laneX(side) + (c > 1 ? (i % 2 ? 1.2 : -1.2) : 0), z - Math.floor(i / 2) * 3 - i, H * 0.62 / c);
      parcel(s, 1 - side, z, P, pickLoot(s, w), w);
      horde(s, 1 - side, z + 13, H * 0.30, Math.ceil(n * 0.4));
    } else {                                             // drawing pins, quick and loose, both lanes
      const m = Math.round(n * 0.75);
      for (let i = 0; i < m; i++) {
        const lane = Math.floor(i / 5) % 2 ? side : 1 - side;
        foe(s, 'tack', laneX(lane) + (roll(s) - 0.5) * 4, z - 16 - i * 1.5 - roll(s), Math.max(1, H * 0.62 / m));
      }
      parcel(s, side, z + 4, P * 0.9, pickLoot(s, w), w);
    }
  }

  // ------------------------------------------------------------------ damage
  function hurtFoe(s, f, d) {
    if (f.dead) return;
    f.hp -= d; f.flash = 1;
    if (f.hp <= 0.001) { f.dead = true; s.kills++; s.ev.push({ k: 'pop', x: f.x, z: f.z, type: f.type }); }
  }

  function openParcel(s, p) {
    p.open = true; s.opened++;
    let n = p.amount;
    if (p.kind === 'recruits') n = recruit(s, p.amount, p);
    else if (p.kind === 'eraser') { s.eraser += p.amount; s.eraserMax = s.eraser; }
    else s[p.kind]++;
    s.marks.push({ d: s.dist, k: p.kind });
    s.ev.push({ k: 'open', x: p.x, z: p.z, kind: p.kind, n });
  }

  function blast(s, x, z, r, d) {
    s.ev.push({ k: 'boom', x, z, r });
    for (const f of s.foes) {
      const q = Math.hypot(f.x - x, f.z - z) - f.r;
      if (q < r) hurtFoe(s, f, d * (1 - 0.5 * Math.max(0, q) / r));
    }
    for (const p of s.parcels) if (!p.open && Math.abs(p.x - x) < r + 1 && Math.abs(p.z - z) < r + 1) { p.hp -= d; p.shake = 1; if (p.hp <= 0) openParcel(s, p); }
    if (s.boss && Math.abs(s.boss.x - x) < r + 1.5 && Math.abs(s.boss.z - z) < r + 2) hurtBoss(s, d);
  }

  function hurtBoss(s, d) {
    const b = s.boss;
    if (!b || b.mode === 'dead') return;
    b.hp -= d; b.flash = 1;
    if (b.hp <= 0) {
      b.hp = 0; b.mode = 'dead'; b.t = 0; s.bolts.length = 0; s.kills++;
      for (const f of s.foes) if (!f.dead) hurtFoe(s, f, 1e9);
      s.marks.push({ d: s.dist, k: 'boss' });
      s.ev.push({ k: 'bossDie', x: b.x, z: b.z });
      s.nextWave = s.dist + 26;
      gatePair(s, -40, s.wave, [{ kind: 'times', val: 1.5 }, { kind: 'guns', val: 1 }]);   // the spoils
    }
  }

  // ------------------------------------------------------------------ one tick
  function step(s, dt) {
    s.ev.length = 0;
    s.t += dt;
    if (s.over) { s.overT += dt; }
    const go = s.over ? Math.max(0, 1 - s.overT) : 1, slide = TUNE.march * dt * go;
    s.dist += slide;

    // steering: chase the finger, with a little weight
    const want = Math.max(-EDGE, Math.min(EDGE, s.tx)), dx = want - s.x;
    const v = Math.max(-TUNE.steer, Math.min(TUNE.steer, dx * 13));
    s.vx += (v - s.vx) * Math.min(1, dt * 22);
    s.x += s.vx * dt;

    // soldiers keep formation and fire
    const R = rate(s), D = damage(s);
    for (let i = 0; i < s.men.length; i++) {
      const m = s.men[i], q = SLOTS[i], lag = Math.min(1, dt * (11 - Math.min(5, i * 0.08)));
      if (m.air > 0) {
        if ((m.wait -= dt) > 0) { m.fz += slide; m.z = m.fz; continue; }
        m.air = Math.max(0, m.air - dt / 0.62); const u = 1 - m.air;
        m.x = m.fx + (s.x + q.x - m.fx) * u; m.z = m.fz + (q.z - m.fz) * u; continue;
      }
      m.x += (s.x + q.x - m.x) * lag;
      m.z += (q.z - m.z) * Math.min(1, dt * 5);
      m.step += dt * 9; m.kick = Math.max(0, m.kick - dt * 9);
      m.cool -= dt;
      if (m.cool <= 0) {
        m.cool += 1 / R; if (m.cool < 0) m.cool = 0;
        if (s.shots.length < 560) {
          m.kick = 1;
          s.shots.push({ x: m.x + 0.1, z: m.z - 0.7, d: D });
          s.ev.push({ k: 'shot', x: m.x + 0.1, z: m.z - 0.75 });
        }
      }
    }

    // bazooka team: every couple of seconds, a rocket each at the thickest crowd ahead
    if (s.bazooka && s.men.length) {
      s.rocketCool -= dt;
      if (s.rocketCool <= 0) {
        s.rocketCool = 2.3;
        const taken = [];
        for (let b = 0; b < s.bazooka; b++) {
          let best = null, score = 0;
          for (const f of s.foes) {
            if (f.dead || f.z < -38 || f.z > -5) continue;
            if (taken.some(t => Math.hypot(t.x - f.x, t.z - f.z) < 2.5)) continue;
            let c = 0;
            for (const g of s.foes) if (!g.dead && Math.abs(g.x - f.x) < 2 && Math.abs(g.z - f.z) < 2) c += 1;
            c *= 1 + (38 + f.z) / 60;
            if (c > score) { score = c; best = f; }
          }
          let aim = best && { x: best.x, z: best.z + best.speed * 0.4 };
          if (!aim && s.boss && s.boss.mode !== 'dead' && s.boss.z > -40) aim = { x: s.boss.x, z: s.boss.z + 1 };
          if (!aim) { const p = s.parcels.find(p => !p.open && p.z > -36 && p.z < -4); if (p) aim = { x: p.x, z: p.z }; }
          if (!aim) break;
          taken.push(aim);
          const m = s.men[(b * 3 + 1) % s.men.length];
          s.rockets.push({ id: s.id++, x0: m.x, z0: m.z, x: m.x, z: m.z, aim, t: -b * 0.09, dur: 0.35 + Math.abs(aim.z) / 48 });
        }
        if (!taken.length) s.rocketCool = 0.25;
        else s.ev.push({ k: 'rocket', x: s.x, z: -1 });
      }
    }
    for (const r of s.rockets) {
      r.t += dt; r.aim.z += slide;
      const u = Math.max(0, Math.min(1, r.t / r.dur));
      r.x = r.x0 + (r.aim.x - r.x0) * u; r.z = r.z0 + (r.aim.z - r.z0) * u * u; r.u = u;
      if (u >= 1) { r.done = true; blast(s, r.aim.x, r.aim.z, 2.4, (7 + 2 * s.bazooka) * D * (1 + 0.1 * s.rapid)); }
    }
    s.rockets = s.rockets.filter(r => !r.done);

    if (!s.over && s.dist >= s.nextWave) nextWave(s);

    // sort foes into 2 cm bins so shots only look at neighbours
    const bins = BINS;
    for (const b of bins) b.length = 0;
    const bin = z => Math.max(0, Math.min(47, Math.floor((z + 84) / 2)));

    for (const f of s.foes) {
      f.z += (f.speed * (s.over ? 0.4 : 1)) * dt + slide;
      f.step += dt * (f.type === 'tack' ? 14 : f.type === 'clip' ? 5 : 9);
      f.flash = Math.max(0, f.flash - dt * 9); if (f.drop > 0) f.drop -= dt * 2.6;
      if (f.z > -15 && !s.over) {                         // close in on the squad
        const reach = f.type === 'clip' ? 2.0 : f.type === 'tack' ? 4.4 : 3.3, d = s.x - f.x;
        f.x += Math.sign(d) * Math.min(Math.abs(d) * 1.6, reach) * dt;
      }
      bins[bin(f.z)].push(f);
    }
    for (const f of s.foes) if (f.z > -15) {              // and don't stand inside one another
      for (const g of bins[bin(f.z)]) if (g !== f) {
        const ax = f.x - g.x, az = f.z - g.z, q = Math.hypot(ax, az), m = (f.r + g.r) * 0.95;
        if (q < m && q > 0.001) { const push = (m - q) * 0.22; f.x += ax / q * push; f.z += az / q * push * 0.5; }
      }
    }

    // shots
    for (const p of s.parcels) { p.z += slide; p.shake = Math.max(0, p.shake - dt * 7); }
    for (const g of s.gates) { g.z += slide; g.bump = Math.max(0, g.bump - dt * 6); g.up = Math.min(1, g.up + dt * 2.2); }
    const B = s.boss;
    let w = 0;
    for (let i = 0; i < s.shots.length; i++) {
      const b = s.shots[i], z0 = b.z, z1 = b.z - TUNE.shotSpeed * dt;
      let gone = z1 < TUNE.range;
      if (!gone) for (const g of s.gates) if (!g.used && z0 >= g.z && z1 < g.z && Math.abs(b.x - g.x) < HALF - 0.1) {
        gone = true; g.bump = 1; s.ev.push({ k: 'note', x: b.x, z: g.z });
        if (g.kind === 'add' && g.val < g.max) { g.acc += b.d; while (g.acc >= g.per && g.val < g.max) { g.acc -= g.per; g.val++; s.ev.push({ k: 'tick', x: g.x, z: g.z, val: g.val }); } }
        break;
      }
      if (!gone) for (const p of s.parcels) if (!p.open && z0 >= p.z - p.deep && z1 < p.z + p.deep && Math.abs(b.x - p.x) < p.half) {
        gone = true; p.hp -= b.d; p.shake = 1; s.ev.push({ k: 'thud', x: b.x, z: p.z + p.deep });
        if (p.hp <= 0) openParcel(s, p);
        break;
      }
      if (!gone && B && B.mode !== 'dead' && z0 >= B.z - 2 && z1 < B.z + 2.6 && Math.abs(b.x - B.x) < 2.1) {
        gone = true; s.ev.push({ k: 'clang', x: b.x, z: B.z + 2.4 }); hurtBoss(s, b.d);
      }
      if (!gone) {
        const hi = bin(z0 + 1), lo = bin(z1 - 1);
        scan: for (let k = hi; k >= lo; k--) for (const f of bins[k]) {
          if (!f.dead && Math.abs(f.x - b.x) < f.r + 0.06 && f.z < z0 + f.r && f.z > z1 - f.r) {
            gone = true; s.ev.push({ k: 'hit', x: b.x, z: f.z + f.r * 0.6, type: f.type }); hurtFoe(s, f, b.d);
            break scan;
          }
        }
      }
      if (!gone) { b.z = z1; s.shots[w++] = b; }
    }
    s.shots.length = w;

    // things reaching the squad
    if (!s.over) {
      const wall = s.eraser > 0 ? -wallZ(s) : null;
      for (const f of s.foes) {
        if (f.dead || f.z < -9 || f.z > 8) continue;
        if (wall !== null && f.z > wall - 0.4 && f.z < wall + 1 && Math.abs(f.x - s.x) < 2.55) {
          const n = Math.min(s.eraser, f.bite); s.eraser -= n; f.bite -= n;
          s.ev.push({ k: 'rub', x: f.x, z: wall });
          if (f.bite <= 0) { hurtFoe(s, f, 1e9); continue; }
        }
        for (let i = 0; i < s.men.length; i++) {
          const m = s.men[i];
          if (!m.air && Math.abs(m.x - f.x) < f.r + 0.3 && Math.abs(m.z - f.z) < f.r + 0.3) {
            loseMan(s, i, f.type); i--;
            if (--f.bite <= 0) { hurtFoe(s, f, 1e9); break; }
            if (s.over) break;
          }
        }
        if (s.over) break;
      }
      for (const p of s.parcels) if (!p.open && !p.hitMen && p.z > -4 && p.z < 5) {   // an unopened parcel flattens a few
        let n = 0;
        for (let i = s.men.length - 1; i >= 0 && n < 4 && !s.over; i--) {
          const m = s.men[i];
          if (!m.air && Math.abs(m.x - p.x) < p.half + 0.25 && Math.abs(m.z - p.z) < p.deep + 0.25) { loseMan(s, i, 'parcel'); n++; }
        }
        if (n) { p.hitMen = true; p.open = true; s.ev.push({ k: 'crush', x: p.x, z: p.z }); }
      }
      for (const g of s.gates) if (!g.used && g.z >= 0) {
        g.used = true;
        const inIt = laneOf(s.x) === g.lane;
        g.taken = inIt;
        if (!inIt) continue;
        let n = 0;
        if (g.kind === 'add' && g.val >= 0) n = recruit(s, g.val, g);
        else if (g.kind === 'add') { n = g.val; for (let i = 0; i < -g.val && !s.over; i++) loseMan(s, s.men.length - 1, 'note'); }
        else if (g.kind === 'times') n = recruit(s, Math.max(4, Math.round(s.men.length * (g.val - 1))), g);
        else { s.rounds++; if (s.rapid < TUNE.rapidMax) s.rapid++; }
        if (g.kind !== 'add' || g.val > 0) s.marks.push({ d: s.dist, k: g.kind === 'guns' ? 'guns' : 'recruits' });
        s.ev.push({ k: 'gate', x: g.x, z: g.z, kind: g.kind, n });
      }
    }

    // the stapler
    if (B) {
      B.t += dt; B.flash = Math.max(0, B.flash - dt * 9); B.jaw = Math.max(0, B.jaw - dt * 3.5);
      if (B.mode === 'enter') {
        B.z += 17 * dt; if (B.z >= -25) { B.z = -25; B.mode = 'move'; B.t = 0; s.ev.push({ k: 'bossLand', x: B.x, z: B.z }); }
      } else if (B.mode === 'move') {
        B.x += Math.max(-7, Math.min(7, (B.tx - B.x) * 4)) * dt;
        if (B.t > Math.max(0.7, 1.7 - B.n * 0.14)) { B.mode = 'aim'; B.t = 0; B.lane = laneOf(s.x); s.ev.push({ k: 'aim', lane: B.lane }); }
      } else if (B.mode === 'aim') {
        B.x += (laneX(B.lane) - B.x) * Math.min(1, dt * 6);
        if (B.t > Math.max(0.75, 1.5 - B.n * 0.13)) {
          B.mode = 'fire'; B.t = 0; B.jaw = 1; B.shots++;
          const rows = Math.min(6, B.n + Math.floor((B.shots - 1) / 3));     // gentle to begin with: a single row of staples
          for (let r = 0; r < rows; r++) for (let c = 0; c < 5; c++) s.bolts.push({ id: s.id++, x: laneX(B.lane) + (c - 2) * 1.02 + (r % 2 ? 0.25 : -0.25), z: B.z + 3 - r * 1.5, spin: roll(s) * 6 });
          s.ev.push({ k: 'staple', x: B.x, z: B.z });
          const other = 1 - B.lane, n = Math.min(26, 4 * B.n - 1 + Math.floor(B.shots / 2));   // and pins down the safe side
          horde(s, other, B.z - 4, price(s, s.wave) * Math.min(1.7, 0.05 + 0.35 * B.n), n);
        }
      } else if (B.mode === 'fire') {
        if (B.t > 0.7) { B.mode = 'move'; B.t = 0; B.tx = laneX(roll(s) < 0.5 ? 0 : 1) * (0.3 + roll(s) * 0.7); }
      } else if (B.mode === 'dead') {
        B.z += slide; if (B.t > 2.4) s.boss = null;
      }
    }
    for (const b of s.bolts) {
      b.z += 32 * dt; b.spin += dt * 14;
      if (s.over) continue;
      if (s.eraser > 0 && b.z > -wallZ(s) - 0.4 && b.z < -wallZ(s) + 1 && Math.abs(b.x - s.x) < 2.55) { s.eraser--; b.done = true; s.ev.push({ k: 'rub', x: b.x, z: b.z }); continue; }
      for (let i = 0; i < s.men.length; i++) {
        const m = s.men[i];
        if (!m.air && Math.abs(m.x - b.x) < 0.55 && Math.abs(m.z - b.z) < 0.6) { loseMan(s, i, 'stapler'); b.done = true; break; }
      }
    }
    s.bolts = s.bolts.filter(b => !b.done && b.z < 14);

    // clear up behind
    s.foes = s.foes.filter(f => !f.dead && f.z < 12);
    s.parcels = s.parcels.filter(p => !p.open && p.z < 12);
    s.gates = s.gates.filter(g => g.z < 3);

    if ((s.logT -= dt) <= 0 && !s.over) { s.logT = 0.5; s.log.push([s.dist, s.men.length]); }
  }

  // front edge of the squad, where the eraser is pushed along
  function wallZ(s) { let z = 0; for (let i = 0; i < s.men.length; i++) z = Math.max(z, -SLOTS[i].z); return z + 1.15; }

  const Sim = { TUNE, LANE, HALF, EDGE, FOES, LOOT, SLOTS, create, step, firepower, rate, damage, laneOf, laneX, wallZ };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sim; else root.Sim = Sim;
})(typeof self !== 'undefined' ? self : this);
