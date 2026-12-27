/* sim.js: the rules of the game, with no drawing in it.
   Because it is pure logic it can also be run without a screen, thousands of games at a time,
   which is how the difficulty was tuned. Everything worth fiddling with is in TUNE.

   Space: x runs left to right, z runs away from the camera (negative = further ahead).
   The squad stays at z = 0 and the desk slides towards it. One unit is one "centimetre". */
(function (root) {
  'use strict';

  const TUNE = {
    startMen: 5,
    maxMen: 70,          // most that fit on the ruler. After that, recruits promote people instead:
    maxRank: 4,          // green, bronze, silver, gold. Each rank is one more life and one more gun
    march: 5,            // cm of ruler per second
    steer: 17,           // the squad's top sideways speed
    fireRate: 2.4,       // shots per soldier per second
    shotSpeed: 54,
    range: -49,          // how far ahead a shot carries
    spawn: -72,          // where things appear, lost in the haze

    // Each wave is priced against a squad's firepower. "power" is what a typical squad has by wave w.
    // A weaker squad than that gets a fight its own size, so a bad minute can be recovered from. A stronger one
    // stays ahead, because prices only follow it part of the way ("follow"). "pressure" is the share of all your
    // shooting that the enemies alone would take. It starts gently and, from wave 14, compounds, so however strong
    // you get there is always a distance that is just out of reach. Parcels want a share too, so past the first few waves
    // there isn't time to shoot everything, and you have to choose.
    power: w => 13 * Math.pow(w, 1.15),
    follow: 0.4,         // 0 = ignore how much stronger you are, 1 = upgrades never make it easier
    lead: 1.6,           // the most that a run's own upgrades can put you ahead by, so an early lucky streak doesn't settle it
    floor: 0.1,          // nobody's fight is priced below this share of the typical one
    pressure: (w, D) => (0.46 + D.steep * (w + D.ahead)) * Math.pow(D.wall, Math.max(0, w - 14)) * Math.min(1, 0.45 + 0.12 * w),
    crowd: 0.5,          // at most 8 pins plus this many per soldier, so one leak can't finish a healthy squad
    mob: 0.5,            // but never fewer than this share of the usual crowd, so a beaten squad isn't left to limp on for ever
    maxPins: 62,         // the most in one wave. Past that they bite harder instead
    setback: 0.65, relief: 0.5,   // fall below this share of your recent size and the next wave is this much lighter
    parcelShare: w => Math.min(0.68, 0.20 + 0.016 * w),
    pickShare: 0.52,                    // the same, when two parcels come close together
    recruits: w => 4.2 + 0.55 * Math.min(w, 16),   // soldiers in a parcel
    gateMax: w => 6 + 1.1 * Math.min(w, 16),       // most a sticky note can be shot up to
    gatePer: 0.445,                     // seconds of fire per +1 on a sticky note
    bossSecs: b => Math.min(15, 6 + 3 * b),   // seconds of fire to break the stapler
    bossVolleys: b => 7 + b,            // after this many it runs out of staples and leaves
    bossPins: b => Math.min(1.25, 0.15 + 0.26 * b),   // seconds of fire needed for the pins sent with each volley
    staples: 0.14,                      // share of the squad lost by standing in the red ink
    shove: 2.6,                         // how far around a casualty the crowd gets knocked back
    gap: w => Math.max(33, 43 - 0.5 * w),   // cm between waves

    // Hard is fine, impossible isn't. These keep it fair, and tools/fair.js checks that they do.
    eager: true,         // clear the ruler early and the next wave sets off straight away
    clear: 25,           // nothing new is sent until the last parcel or note is this close
    bargain: 0.5,        // a parcel's price wanders this far either way, so some are worth it and some aren't
    parcelMax: 4,        // a parcel never needs more than this many seconds of the fire you really have
    stagger: 14,         // two parcels always come one behind the other, so there is a way past
    solidNotes: false,   // shots go through sticky notes, so nothing can hide behind them
    bossEvery: 6,

    rapid: 0.20, rapidMax: 9,   // each "rapid fire" adds this much to the rate
    rounds: 0.40,               // each "heavy rounds" adds this much damage

    // Perks: [what a level is worth, how many levels brass can buy]. Whatever one adds to your shots is left out when
    // waves are priced (see "bare", below), so the enemy doesn't get tougher to match. Names, prices and words are in perks.js.
    perk: {
      box: [2, 5],          // more soldiers at the start
      sharp: [0.04, 5],     // harder-hitting shots
      opener: [0.06, 5],    // cheaper parcels
      carbon: [1, 4],       // more soldiers in every parcel of recruits
      popper: [1, 1],       // a bazooka from the start
      polish: [0.15, 3],    // more brass
      stub: [4, 3],         // bites the spare eraser takes, at the start and after each stapler
      fluid: [1, 1],        // minus notes start at 0
      remover: [2, 3],      // more brass from every stapler
      tape: [0.10, 3],      // slower enemies on the strip in front of the squad
      punch: [0.06, 4],     // shots that go through and hit the next one too
      band: [0.05, 3],      // shots that bounce across to the other track
      glue: [8, 3],         // soldiers stuck back together, once, when the last one falls
    },
    field: 3,             // one picked up after a stapler is worth this many levels, but only for that run
    strip: [-15, -7],     // where the sticky tape lies
    brassMetre: 1, brassBoss: 5, brassParcel: w => 6 + 0.2 * w,   // what a run earns

    // A desk is `len` cm long, with the shredder at the far end. "steep" is how fast its enemies get tougher, "ahead" is how
    // many waves further on they start, and "wall" is how it compounds. "pay" is what its brass is worth, "prize" is
    // the brass for jamming the shredder, and "tough" is how much harder that is. Desk 0 goes on for ever, so it needs a wall to end the run.
    desks: [
      { len: Infinity, steep: 0.08, ahead: 0, wall: 1.06, pay: 1, prize: 0 },
      { len: 2000, steep: 0.09, ahead: 0, wall: 1.03, pay: 1, prize: 60, tough: 1 },
      { len: 2000, steep: 0.16, ahead: 3, wall: 1.02, pay: 1.5, prize: 80, tough: 1.2 },
      { len: 2000, steep: 0.24, ahead: 4, wall: 1.02, pay: 2, prize: 100, tough: 1.4 },
    ],
    runUp: 100,           // the last wave sets off at least this far from the end, so the ruler is clear for the fight
    shred: {              // it has two mouths, and can only be hurt through the open one, which is also the one about to fire
      near: -25,          // where it stands when the fight begins
      secs: 34, least: 14,             // seconds of fire to jam it, priced like a wave, but never fewer than this many of what you really have
      open: [2.6, 2.2, 1.8], shut: [1.0, 0.7, 0.4],   // how long a mouth is open, and the pause afterwards, in each of its three acts
      bite: 0.20,         // share of the squad lost by still being there when it fires
      balls: [1.0, 1.4, 1.8], mouths: 0.25,   // the paper balls it rolls down the other side: seconds of fire to stop them, and the share of the squad they take if you don't
      creep: 1.0,         // cm closer after each go
      goes: 16,           // after this many it opens both mouths at once, and that's that
    },
  };
  // The ones you can be offered after a stapler. The rest only make sense before a run.
  const FIELD = ['sharp', 'opener', 'carbon', 'stub', 'fluid', 'remover', 'tape', 'punch', 'band', 'glue'];

  const LANE = 2.85, HALF = 2.6;       // lane centre and half width
  const EDGE = 3.25;                   // how far out the squad's centre may go
  const FOES = {
    pin:  { r: 0.42, speed: 2.3, bite: 1, hp: 1 },
    tack: { r: 0.46, speed: 6.0, bite: 1, hp: 0.7 },
    clip: { r: 1.05, speed: 0.9, bite: 6, hp: 15 },
    ball: { r: 0.80, speed: 3.6, bite: 3, hp: 4 },      // scrunched-up paper. Rolls
  };
  const LOOT = ['recruits', 'rapid', 'rounds', 'bazooka', 'eraser', 'brass'];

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

  function create(seed, career, desk) {   // career: { perks: levels you own, found: ones already on sale to you }. See perks.js
    const D = TUNE.desks[desk || 0], s = {
      desk: desk || 0, len: D.len, pay: D.pay, last: false, won: false, wonT: 0, fight: 0, roll: 0,
      seed: (seed == null ? Math.random() * 2 ** 32 : seed) | 0,
      t: 0, dist: 0, x: 0, tx: 0, vx: 0, id: 1,
      men: [], shots: [], foes: [], parcels: [], gates: [], rockets: [], bolts: [],
      boss: null, bosses: 0, wave: 0, nextWave: 0, lastKind: '', past: [0, 0],
      rapid: 0, rounds: 0, bazooka: 0, eraser: 0, eraserMax: 0, rocketCool: 1,
      kills: 0, lost: 0, opened: 0, peak: 0, over: false, overT: 0, endedBy: '',
      perk: Object.assign({}, career && career.perks), known: Object.assign({}, career && career.found), picked: [], brass: 0, fromBosses: 0, glue: 0, saved: false,
      log: [], marks: [], logT: 0, ev: [],
    };
    for (let i = 0; i < TUNE.startMen + worth(s, 'box'); i++) addMan(s);
    s.peak = s.men.length; s.bazooka = worth(s, 'popper'); s.glue = s.perk.glue ? 1 : 0; newEraser(s);
    return s;
  }

  // ------------------------------------------------------------------ helpers
  const worth = (s, k) => TUNE.perk[k][0] * Math.min(s.perk[k] || 0, TUNE.perk[k][1] + TUNE.field);   // what a perk is doing for this squad
  const rate = s => TUNE.fireRate * (1 + TUNE.rapid * s.rapid);
  const damage = s => (1 + TUNE.rounds * s.rounds) * (1 + worth(s, 'sharp'));
  const strength = s => { let n = 0; for (const m of s.men) n += m.rank; return n; };   // a bronze soldier counts as two
  const firepower = s => strength(s) * rate(s) * damage(s);
  const bare = s => firepower(s) / (1 + worth(s, 'sharp'));       // without the perks
  const price = (s, w) => { const p = TUNE.power(w), f = Math.max(bare(s), p * TUNE.floor); return f < p ? f : Math.max(p * Math.pow(f / p, TUNE.follow), f / TUNE.lead); };
  const haul = s => Math.floor((s.brass + Math.floor(s.dist / 100) * TUNE.brassMetre) * (1 + worth(s, 'polish')) * s.pay);   // brass earned so far
  const laneX = lane => (lane ? LANE : -LANE);
  const laneOf = x => (x > 0 ? 1 : 0);

  function addMan(s, from) {        // from: where he leaps in from, or nothing if he starts in the ranks
    if (s.men.length >= TUNE.maxMen) return false;
    const i = s.men.length, slot = SLOTS[i], x = from ? from.x + (roll(s) - 0.5) * 2.4 : s.x + slot.x, z = from ? from.z + (roll(s) - 0.5) * 1.6 : slot.z;
    s.men.push({
      id: s.id++, x, z, fx: x, fz: z, air: from ? 1 : 0, wait: from ? roll(s) * 0.18 : 0,
      cool: roll(s) / rate(s), step: roll(s) * 6.28, kick: 0, rank: 1, glow: 0,
    });
    return true;
  }

  function loseMan(s, i, by) {
    const m = s.men[i];
    s.lost++;
    if (m.rank > 1) { m.rank--; m.glow = 1; s.ev.push({ k: 'chip', x: m.x, z: m.z }); return; }   // loses a rank, not his life
    s.ev.push({ k: 'manDown', x: m.x, z: m.z, id: m.id });
    s.men[i] = s.men[s.men.length - 1];   // the last man runs up to fill the gap
    s.men.pop();
    if (s.men.length) return;
    if (s.glue > 0) return regroup(s);
    s.over = true; s.endedBy = by; s.ev.push({ k: 'over', by });
  }

  // The glue stick: a few soldiers get back up, and whatever was on top of them is swept away.
  function regroup(s) {
    s.glue--; s.saved = true; s.bolts.length = 0;
    for (const f of s.foes) if (f.z > -30) hurtFoe(s, f, 1e9);
    for (let i = 0; i < worth(s, 'glue'); i++) addMan(s, { x: s.x, z: 1.5 });
    s.ev.push({ k: 'glue', x: s.x, z: 0, n: s.men.length });
  }
  function newEraser(s) { const n = worth(s, 'stub'); if (n > s.eraser) s.eraser = s.eraserMax = n; }

  function promote(s) {            // the lowest-ranked man nearest the front
    let best = null;
    for (const m of s.men) if (m.rank < TUNE.maxRank && (!best || m.rank < best.rank)) best = m;
    if (!best) return false;
    best.rank++; best.glow = 1; s.ev.push({ k: 'promote', x: best.x, z: best.z, rank: best.rank });
    return true;
  }

  function recruit(s, n, from) {
    let got = 0;
    for (let i = 0; i < n; i++) if (addMan(s, from) || promote(s)) got++;
    s.peak = Math.max(s.peak, strength(s));
    return got;
  }

  // Every casualty knocks the crowd back a step, so a leak is a scramble and not a wipe-out.
  function shove(s, f) {
    for (const g of s.foes) if (!g.dead && g.type !== 'clip' && Math.hypot(g.x - f.x, g.z - f.z) < TUNE.shove) g.back = 1;
  }

  // ------------------------------------------------------------------ waves
  function foe(s, type, x, z, hp, bite) {
    const f = FOES[type];
    s.foes.push({ id: s.id++, type, x, z, hp, max: hp, r: f.r, speed: f.speed * (0.92 + roll(s) * 0.16), bite: bite || f.bite, step: roll(s) * 6.28, flash: 0, back: 0, chew: 0, drop: z > -50 ? 1 + (-20 - z) * 0.03 : 0, dead: false });
  }

  // The ruler only has room for so many pins, so against a big squad some of them bite twice (or more).
  const bites = (s, b) => Math.floor(b) + (b % 1 && roll(s) < b % 1 ? 1 : 0);

  function horde(s, lane, z, total, n, bite) {    // a block of pins
    const hp = Math.max(1, total / n), across = Math.min(6, 3 + Math.floor(n / 9));
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / across), col = i % across, inRow = Math.min(across, n - row * across);
      const x = laneX(lane) + (col - (inRow - 1) / 2) * (4.3 / across) + (roll(s) - 0.5) * 0.35;
      foe(s, 'pin', x, z - row * 1.02 - roll(s) * 0.4, hp, bites(s, bite || 1));
    }
  }

  function parcel(s, lane, z, hp, kind, w) {
    const amount = kind === 'recruits' ? Math.round(TUNE.recruits(w)) + worth(s, 'carbon') : kind === 'eraser' ? Math.round(5 + 0.9 * w) : kind === 'brass' ? Math.round(TUNE.brassParcel(w)) : 1;
    hp = Math.max(6, Math.round(hp * (1 - TUNE.bargain + roll(s) * 2 * TUNE.bargain) * (1 - worth(s, 'opener'))));
    s.parcels.push({ id: s.id++, x: laneX(lane), lane, z, hp, max: hp, kind, amount, shake: 0, half: 1.45, deep: 1.0 });
  }

  function gatePair(s, z, w, kinds) {
    const p = price(s, w), id = s.id; s.id += 2;
    const flip = roll(s) < 0.5 ? 1 : 0;
    kinds.forEach((g, i) => {
      s.gates.push({ id: id + i, pair: id, lane: i ^ flip, x: laneX(i ^ flip), z, kind: g.kind, val: g.val, perk: g.perk, per: Math.max(1, p * TUNE.gatePer), acc: 0, max: g.max, bump: 0, up: z > -60 ? 0 : 1 });
    });
  }

  function pickLoot(s, w, not) {
    const bag = [['recruits', 4], ['rapid', s.rapid >= TUNE.rapidMax ? 0 : 3], ['rounds', 3], ['bazooka', w < 3 || s.bazooka >= 4 ? 0 : 2], ['eraser', w < 4 ? 0 : 1.6], ['brass', w < 4 ? 0 : 1.6]].filter(b => b[0] !== not);
    let r = roll(s) * bag.reduce((a, b) => a + b[1], 0);
    for (const [k, v] of bag) if ((r -= v) < 0) return k;
    return 'recruits';
  }

  // After a stapler: a choice of two perks for the rest of the run. One is new to you, while there are any left to find.
  function offer(s) {
    const one = a => a[Math.floor(roll(s) * a.length)];
    const open = FIELD.filter(k => (s.perk[k] || 0) < (TUNE.perk[k][1] > 1 ? TUNE.perk[k][1] + TUNE.field : 1)), fresh = open.filter(k => !s.known[k]);
    if (open.length < 2) return null;
    const a = one(fresh.length ? fresh : open);
    return [a, one(open.filter(k => k !== a))];
  }
  function grant(s, k) {
    s.perk[k] = (s.perk[k] || 0) + (TUNE.perk[k][1] > 1 ? TUNE.field : 1); s.known[k] = 1; s.picked.push(k);
    if (k === 'glue') s.glue++; if (k === 'stub') newEraser(s);
  }

  // Nothing new sets off until there is room to deal with it, and a stapler waits for a clear ruler.
  function ready(s) {
    const boss = (s.wave + 1) % TUNE.bossEvery === 0, near = boss ? -4 : -TUNE.clear;
    if (s.parcels.some(p => !p.open && p.z < near) || s.gates.some(g => !g.used && g.z < near)) return false;
    return !boss || !s.foes.some(f => !f.dead && f.z < 1);
  }

  // Clear everything early and the next lot sets off at once, so a strong squad isn't left marching past nothing.
  const cleared = s => TUNE.eager && s.wave > 0 && !s.boss && s.nextWave < Infinity && !s.foes.some(f => !f.dead && f.z < 0) && !s.parcels.some(p => !p.open && p.z < 0) && !s.gates.some(g => !g.used);

  function nextWave(s) {
    const w = ++s.wave, z = TUNE.spawn, gap = TUNE.gap(w), secs = gap / TUNE.march;
    const value = price(s, w), budget = value * secs;    // what a decent squad can shoot this wave
    const now = strength(s), hit = now < TUNE.setback * Math.max(...s.past);   // lost a lot lately
    s.past = hit ? [now, now] : [s.past[1], now];
    const rest = hit ? TUNE.relief : w > 1 && w % TUNE.bossEvery === 1 ? 0.75 : 1;      // a breather after a bad knock, and after each stapler
    const H = budget * TUNE.pressure(w, TUNE.desks[s.desk]) * rest, P = budget * TUNE.parcelShare(w);
    const lots = 5 + 2.7 * w, mouths = Math.min(lots, Math.max(8 + TUNE.crowd * now, lots * TUNE.mob)), n = Math.round(Math.min(TUNE.maxPins, mouths)), bite = Math.max(1, mouths / n), side = roll(s) < 0.5 ? 0 : 1;
    s.nextWave = s.dist + gap;
    s.ev.push({ k: 'wave', n: w });

    if (w % TUNE.bossEvery === 0 && s.len - s.dist > 260) {     // no stapler if there isn't room for one before the end
      const b = ++s.bosses, hp = Math.round(Math.min(value, bare(s) * 1.25) * TUNE.bossSecs(b));
      s.boss = { id: s.id++, kind: 'stapler', x: laneX(side), tx: laneX(side), z, hp, max: hp, n: b, mode: 'enter', t: 0, lane: side, flash: 0, jaw: 0, shots: 0 };
      s.nextWave = Infinity;
      s.ev.push({ k: 'bossIn', n: b });
      return;
    }

    let kind;
    if (w === 1) kind = 'classic';
    else if (w === 2) kind = 'gates';
    else if (w === 3) kind = 'pickOne';
    else {
      const bag = ['classic', s.desk > 1 ? 'paper' : 'classic', 'gates', 'pickOne', 'heavy', 'rush'].filter(k => k !== s.lastKind);
      kind = bag[Math.floor(roll(s) * bag.length)];
    }
    s.lastKind = kind;

    if (kind === 'classic') {                            // horde one side, parcel on the other
      horde(s, side, z, H, n, bite);
      parcel(s, 1 - side, z + 13, P, w === 1 ? 'recruits' : pickLoot(s, w), w);
    } else if (kind === 'pickOne') {                     // two parcels: one is comfortable, both takes good timing
      const a = w === 3 ? 'rapid' : pickLoot(s, w), b = w === 3 ? 'recruits' : pickLoot(s, w, a);
      parcel(s, side, z, budget * TUNE.pickShare, a, w); parcel(s, 1 - side, z - TUNE.stagger, budget * TUNE.pickShare, b, w);
      const k = Math.max(3, Math.round(n * 0.35));
      horde(s, side, z + 11, H * 0.2, k, bite); horde(s, 1 - side, z + 7, H * 0.2, k, bite);
    } else if (kind === 'gates') {                       // sticky notes: clear the pins, shoot one up, walk through it
      const base = 1 + Math.round(w * 0.15);
      gatePair(s, z - 3, w, [{ kind: 'add', val: base, max: Math.round(TUNE.gateMax(w)) }, { kind: 'add', val: s.perk.fluid ? 0 : -(2 + Math.round(w * 0.4)), max: Math.round(TUNE.gateMax(w) * 1.7) }]);
      horde(s, side, z + 13, H * 0.42, Math.ceil(n / 2), bite); horde(s, 1 - side, z + 7, H * 0.42, Math.ceil(n / 2), bite);
    } else if (kind === 'heavy') {                       // bulldog clips one side, pins and a parcel on the other
      const c = 1 + Math.floor(w / 6);
      for (let i = 0; i < c; i++) foe(s, 'clip', laneX(side) + (c > 1 ? (i % 2 ? 1.2 : -1.2) : 0), z - Math.floor(i / 2) * 3 - i, H * 0.62 / c);
      parcel(s, 1 - side, z, P, pickLoot(s, w), w);
      horde(s, 1 - side, z + 13, H * 0.30, Math.ceil(n * 0.4), bite);
    } else if (kind === 'paper') {                       // the harder desks: big balls of paper down one side, pins down the other
      const c = 2 + Math.floor(w / 7);
      for (let i = 0; i < c; i++) foe(s, 'ball', laneX(side) + (i % 2 ? 1.1 : -1.1), z - 6 - i * 2.6, H * 0.55 / c, Math.max(3, Math.round(3 * bite)));
      horde(s, 1 - side, z, H * 0.36, Math.ceil(n * 0.45), bite);
      parcel(s, 1 - side, z + 13, P, pickLoot(s, w), w);
    } else {                                             // drawing pins, quick and loose, both lanes
      const m = Math.round(n * 0.75);
      for (let i = 0; i < m; i++) {
        const lane = Math.floor(i / 5) % 2 ? side : 1 - side;
        foe(s, 'tack', laneX(lane) + (roll(s) - 0.5) * 4, z - 16 - i * 1.5 - roll(s), Math.max(1, H * 0.62 / m), bites(s, bite));
      }
      parcel(s, side, z + 13, P * 0.9, pickLoot(s, w), w);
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
    else if (p.kind === 'brass') s.brass += p.amount;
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
    if (b.kind === 'shredder') return hurtShredder(s, b, d);
    b.hp -= d; b.flash = 1;
    if (b.hp <= 0) {
      b.hp = 0; b.mode = 'dead'; b.t = 0; s.bolts.length = 0; s.kills++;
      for (const f of s.foes) if (!f.dead) hurtFoe(s, f, 1e9);
      s.marks.push({ d: s.dist, k: 'boss' });
      const pay = TUNE.brassBoss + worth(s, 'remover'); s.brass += pay; s.fromBosses += pay;
      s.ev.push({ k: 'bossDie', x: b.x, z: b.z, n: pay });
      s.nextWave = s.dist + 26;
      const two = offer(s); if (two) gatePair(s, -42, s.wave, two.map(perk => ({ kind: 'perk', perk, val: 1 })));   // a perk, which takes a moment to read
      gatePair(s, two ? -58 : -42, s.wave, [{ kind: 'times', val: Math.max(1.2, 1.6 - 0.1 * b.n) }, { kind: 'guns', val: 1 }]);   // and then the spoils
      newEraser(s);
    }
  }

  // ------------------------------------------------------------------ the shredder
  // sleep (coming into view) > wake > then round and round: open > fire > shut. It jams twice on the way, and gives some soldiers back.
  function hurtShredder(s, b, d) {
    if (b.mode !== 'open') return;
    const stop = b.max * (2 - b.act) / 3;                   // each act has to be finished before the next
    b.hp = Math.max(stop, b.hp - d); b.flash = 1;
    if (b.hp > stop) return;
    s.bolts.length = 0; b.t = 0;
    for (const f of s.foes) if (!f.dead) hurtFoe(s, f, 1e9);
    if (b.act < 2) {
      b.act++; b.mode = 'jam'; b.z = Math.max(TUNE.shred.near, b.z - 4);
      const n = recruit(s, Math.round(4 + 0.07 * b.met), { x: laneX(b.lane), z: b.z + 3 });
      s.ev.push({ k: 'shredJam', x: laneX(b.lane), z: b.z, n });
    } else {
      b.mode = 'dead'; s.won = true; s.kills++; s.brass += TUNE.desks[s.desk].prize; s.fromBosses += TUNE.desks[s.desk].prize;
      s.marks.push({ d: s.dist, k: 'shredder' });
      s.ev.push({ k: 'won', x: 0, z: b.z, n: TUNE.desks[s.desk].prize });
    }
  }

  function gape(s, b) {                                    // open a mouth, and roll some paper down the other side
    const T = TUNE.shred, men = strength(s);
    b.mode = 'open'; b.t = 0; b.goes++; b.both = b.goes > T.goes;
    b.lane = b.same > 1 ? 1 - b.lane : roll(s) < 0.5 ? 0 : 1; b.same = b.lane === b.was ? b.same + 1 : 1; b.was = b.lane; b.x = laneX(b.lane);
    const mouths = 4 + T.mouths * men, c = Math.min(6, 2 + b.act + (men > 60 ? 1 : 0)), hp = price(s, s.wave) * T.balls[b.act] * TUNE.desks[s.desk].tough / c;
    for (let i = 0; i < c; i++) { foe(s, 'ball', laneX(1 - b.lane) + (i % 2 ? 1.1 : -1.1), b.z - 1 - i * 1.7, hp, Math.max(1, Math.round(mouths / c))); s.foes[s.foes.length - 1].drop = 0; }
    s.ev.push({ k: 'gape', lane: b.lane, both: b.both });
  }

  function shredder(s, b, dt) {
    const T = TUNE.shred;
    if (b.mode === 'sleep') {
      b.z = T.near - (s.len - s.dist);
      if (s.dist >= s.len && !s.over && !s.foes.some(f => !f.dead && f.z < 1)) {
        const real = firepower(s), hp = Math.round(Math.max(price(s, s.wave) * T.secs * TUNE.desks[s.desk].tough, real * T.least));
        b.mode = 'wake'; b.t = 0; b.hp = b.max = hp; b.met = strength(s); s.ev.push({ k: 'shredIn', x: 0, z: b.z });
      }
      return;
    }
    if (!s.won && !s.over) s.fight += dt;
    if (b.mode === 'wake') { if (b.t > 1.9) gape(s, b); }
    else if (b.mode === 'open') {
      if (b.t < T.open[b.act]) return;
      const rows = Math.max(1, Math.min(8, Math.round(strength(s) * T.bite / 5)));
      for (const l of b.both ? [0, 1] : [b.lane]) for (let r = 0; r < rows; r++) for (let c = 0; c < 5; c++) s.bolts.push({ id: s.id++, x: laneX(l) + (c - 2) * 1.02 + (r % 2 ? 0.25 : -0.25), z: b.z + 1 - r * 1.5, spin: roll(s) * 6, paper: true });
      b.mode = 'fire'; b.t = 0; s.ev.push({ k: 'shred', x: laneX(b.lane), z: b.z });
    } else if (b.mode === 'fire') { if (b.t > 0.7) { b.mode = 'shut'; b.t = 0; b.z = Math.min(-13, b.z + T.creep); } }
    else if (b.mode === 'shut') { if (b.t > T.shut[b.act]) gape(s, b); }
    else if (b.mode === 'jam') { if (b.t > 3) gape(s, b); }
  }

  // ------------------------------------------------------------------ one tick
  function step(s, dt) {
    s.ev.length = 0; s.saved = false;
    s.t += dt;
    if (s.over) { s.overT += dt; }
    if (s.won) s.wonT += dt;
    // flow is how fast the desk comes towards you. At the end of it the march stops, but the enemy keeps coming at the same rate
    const go = s.over ? Math.max(0, 1 - s.overT) : 1, flow = TUNE.march * dt * go, slide = Math.min(flow, s.len - s.dist);
    s.dist += slide;
    s.roll += s.boss && s.boss.kind === 'shredder' && !s.won && (s.boss.mode === 'open' || s.boss.mode === 'fire' || s.boss.mode === 'shut') ? -8 * dt : slide;   // which way the rulers are moving under your feet: it pulls them in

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
      m.step += dt * 9; m.kick = Math.max(0, m.kick - dt * 9); m.glow = Math.max(0, m.glow - dt * 2.5);
      if (!s.won) m.cool -= dt;
      if (m.cool <= 0) {
        m.cool += 1 / R; if (m.cool < 0) m.cool = 0;
        if (s.shots.length < 560) {
          m.kick = 1;
          s.shots.push({ x: m.x + 0.1, z: m.z - 0.7, d: D * m.rank });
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
          if (!aim && s.boss && s.boss.mode !== 'dead' && s.boss.z > -40 && (s.boss.kind === 'stapler' || s.boss.mode === 'open')) aim = { x: s.boss.x, z: s.boss.z + 1 };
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

    if (!s.last && !s.boss && s.dist > s.len - TUNE.runUp) {   // no more waves. Something is waiting at the end of the desk
      s.last = true; s.nextWave = Infinity;
      s.boss = { id: s.id++, kind: 'shredder', x: 0, z: -125, hp: 1, max: 1, act: 0, goes: 0, same: 0, was: -1, lane: 0, mode: 'sleep', t: 0, flash: 0, met: 0 };
    }
    if (!s.over && (s.dist >= s.nextWave || cleared(s)) && ready(s)) nextWave(s);

    // sort foes into 2 cm bins so shots only look at neighbours
    const bins = BINS;
    for (const b of bins) b.length = 0;
    const bin = z => Math.max(0, Math.min(47, Math.floor((z + 84) / 2)));

    const drag = 1 - worth(s, 'tape'), bounce = worth(s, 'band'), through = worth(s, 'punch');
    for (const f of s.foes) {
      f.z += (f.speed * (s.over ? 0.4 : 1) * dt + flow) * (f.z > TUNE.strip[0] && f.z < TUNE.strip[1] ? drag : 1);
      if (f.back > 0) { f.z -= 24 * f.back * dt; f.back = Math.max(0, f.back - dt * 3); }
      f.step += dt * (f.type === 'tack' ? 14 : f.type === 'clip' ? 5 : 9);
      f.flash = Math.max(0, f.flash - dt * 9); if (f.drop > 0) f.drop -= dt * 2.6;
      if (f.z > -15 && !s.over) {                         // close in on the squad
        const reach = f.type === 'clip' || f.type === 'ball' ? 2.0 : f.type === 'tack' ? 4.4 : 3.3, d = s.x - f.x;
        f.x += Math.sign(d) * Math.min(Math.abs(d) * 1.6, reach) * dt;
      }
      for (const p of s.parcels) if (!p.open && f.z < p.z && p.z - f.z < 12 + f.speed * 3 && Math.abs(f.x - p.x) < p.half + f.r + 0.2) {   // they go round a parcel in good time, never through it
        f.x += (p.lane ? -1 : 1) * 8 * dt; f.z = Math.min(f.z, p.z - p.deep - f.r);
      }
      bins[bin(f.z)].push(f);
    }
    for (const f of s.foes) if (f.z > -15) {              // and don't stand inside one another
      for (const g of bins[bin(f.z)]) if (g !== f) {
        const ax = f.x - g.x, az = f.z - g.z, m = (f.r + g.r) * 0.95, qq = ax * ax + az * az;
        if (qq < m * m && qq > 1e-6) { const q = Math.sqrt(qq), push = (m - q) * 0.22; f.x += ax / q * push; f.z += az / q * push * 0.5; }
      }
    }

    // shots
    for (const p of s.parcels) {
      p.z += slide; p.shake = Math.max(0, p.shake - dt * 7);
      if (p.z > -52 && p.z < -8) {                         // if the squad shrinks, so does the price: it never needs more fire than you have
        const most = Math.max(6, Math.round(firepower(s) * TUNE.parcelMax * (1 - worth(s, 'opener'))));
        if (p.hp > most) { if (p.hp === p.max) p.max = most; p.hp = most; }
      }
    }
    for (const g of s.gates) { g.z += slide; g.bump = Math.max(0, g.bump - dt * 6); g.up = Math.min(1, g.up + dt * 2.2); }
    const B = s.boss;
    let w = 0;
    const ping = (x, z, d) => {                            // the elastic band: across to whoever is nearest on the other track
      if (!bounce || roll(s) >= bounce) return;
      let near = null, best = 15; for (const f of s.foes) if (!f.dead && laneOf(f.x) !== laneOf(x) && f.z < 1 && Math.abs(f.z - z) < best) { best = Math.abs(f.z - z); near = f; }
      if (near) { s.ev.push({ k: 'ping', x, z, x2: near.x, z2: near.z }); hurtFoe(s, near, d); }
    };
    for (let i = 0; i < s.shots.length; i++) {
      const b = s.shots[i], z0 = b.z; let z1 = b.z - TUNE.shotSpeed * dt;
      let gone = z1 < TUNE.range;
      if (!gone) for (const g of s.gates) if (!g.used && z0 >= g.z && z1 < g.z && Math.abs(b.x - g.x) < HALF - 0.1) {
        gone = TUNE.solidNotes; g.bump = 1; s.ev.push({ k: 'note', x: b.x, z: g.z });
        if (g.kind === 'add' && g.val < g.max) { g.acc += b.d; while (g.acc >= g.per && g.val < g.max) { g.acc -= g.per; g.val++; s.ev.push({ k: 'tick', x: g.x, z: g.z, val: g.val }); } }
        break;
      }
      if (!gone) for (const p of s.parcels) if (!p.open && z0 >= p.z - p.deep && z1 < p.z + p.deep && Math.abs(b.x - p.x) < p.half) {
        gone = true; p.hp -= b.d; p.shake = 1; s.ev.push({ k: 'thud', x: b.x, z: p.z + p.deep }); ping(b.x, p.z, b.d);
        if (p.hp <= 0) openParcel(s, p);
        break;
      }
      if (!gone && B && B.kind === 'shredder' && B.mode !== 'dead' && z1 < B.z + 0.3) {   // it fills both lanes, but only an open mouth can be hurt
        const inside = B.mode === 'open' && (B.both || laneOf(b.x) === B.lane) && Math.abs(Math.abs(b.x) - LANE) < 2.5;
        gone = true; s.ev.push({ k: inside ? 'chew' : 'clang', x: b.x, z: B.z + 0.3 }); if (inside) { ping(b.x, B.z, b.d); hurtBoss(s, b.d); }
      }
      if (!gone && B && B.kind === 'stapler' && B.mode !== 'dead' && z0 >= B.z - 2 && z1 < B.z + 2.6 && Math.abs(b.x - B.x) < 2.1) {
        gone = true; s.ev.push({ k: 'clang', x: b.x, z: B.z + 2.4 }); ping(b.x, B.z, b.d); hurtBoss(s, b.d);
      }
      if (!gone) {
        const hi = bin(z0 + 1), lo = bin(z1 - 1);
        scan: for (let k = hi; k >= lo; k--) for (const f of bins[k]) {
          if (!f.dead && f.id !== b.skip && Math.abs(f.x - b.x) < f.r + 0.06 && f.z < z0 + f.r && f.z > z1 - f.r) {
            gone = true; s.ev.push({ k: 'hit', x: b.x, z: f.z + f.r * 0.6, type: f.type }); hurtFoe(s, f, b.d); ping(f.x, f.z, b.d);
            if (through && roll(s) < through) { gone = false; b.skip = f.id; z1 = Math.min(z0, f.z); s.ev.push({ k: 'through', x: b.x, z: f.z }); }   // the hole punch: straight on to the next one
            break scan;
          }
        }
      }
      if (!gone) { b.z = z1; s.shots[w++] = b; }
    }
    s.shots.length = w;

    // things reaching the squad
    if (!s.over && !s.won) {
      const wall = s.eraser > 0 ? -wallZ(s) : null;
      for (const f of s.foes) {
        if (f.dead || f.z < -9 || f.z > 8 || f.back > 0) continue;
        if ((f.chew -= dt) > 0) continue;
        if (wall !== null && f.z > wall - 0.4 && f.z < wall + 1 && Math.abs(f.x - s.x) < 2.55) {
          const n = Math.min(s.eraser, f.bite); s.eraser -= n; f.bite -= n;
          s.ev.push({ k: 'rub', x: f.x, z: wall });
          if (f.bite <= 0) { hurtFoe(s, f, 1e9); continue; }
        }
        for (let i = 0; i < s.men.length; i++) {
          const m = s.men[i];
          if (m.air || Math.abs(m.x - f.x) >= f.r + 0.3 || Math.abs(m.z - f.z) >= f.r + 0.3) continue;
          loseMan(s, i, f.type); shove(s, f); f.chew = 0.2;
          if (--f.bite <= 0) hurtFoe(s, f, 1e9);
          break;
        }
        if (s.over) break;
      }
      for (const p of s.parcels) if (!p.open && !p.hitMen && p.z > -4 && p.z < 5) {   // an unopened parcel flattens a few
        let n = 0;
        for (let i = s.men.length - 1; i >= 0 && n < 4 && !s.over && !s.saved; i--) {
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
        else if (g.kind === 'add') { n = g.val; for (let i = 0; i < -g.val && !s.over && !s.saved; i++) loseMan(s, s.men.length - 1, 'note'); }
        else if (g.kind === 'times') n = recruit(s, Math.max(4, Math.round(strength(s) * (g.val - 1))), g);
        else if (g.kind === 'perk') grant(s, g.perk);
        else { s.rounds++; if (s.rapid < TUNE.rapidMax) s.rapid++; }
        if (g.kind !== 'add' || g.val > 0) s.marks.push({ d: s.dist, k: g.kind === 'guns' ? 'guns' : g.kind === 'perk' ? g.perk : 'recruits' });
        s.ev.push({ k: 'gate', x: g.x, z: g.z, kind: g.kind, perk: g.perk, n });
      }
    }

    // the stapler, or the shredder
    if (B) {
      B.t += dt; B.flash = Math.max(0, B.flash - dt * 9); B.jaw = Math.max(0, B.jaw - dt * 3.5);
      if (B.kind === 'shredder') shredder(s, B, dt);
      else if (B.mode === 'enter') {
        B.z += 17 * dt; if (B.z >= -25) { B.z = -25; B.mode = 'move'; B.t = 0; s.ev.push({ k: 'bossLand', x: B.x, z: B.z }); }
      } else if (B.mode === 'move') {
        B.x += Math.max(-7, Math.min(7, (B.tx - B.x) * 4)) * dt;
        if (B.t > Math.max(0.7, 1.7 - B.n * 0.14)) { B.mode = 'aim'; B.t = 0; B.lane = laneOf(s.x); s.ev.push({ k: 'aim', lane: B.lane }); }
      } else if (B.mode === 'aim') {
        B.x += (laneX(B.lane) - B.x) * Math.min(1, dt * 6);
        if (B.t > Math.max(0.75, 1.5 - B.n * 0.13)) {
          B.mode = 'fire'; B.t = 0; B.jaw = 1; B.shots++;
          const rows = Math.max(1, Math.min(5, Math.round(strength(s) * TUNE.staples / 5)));     // five staples to a row
          for (let r = 0; r < rows; r++) for (let c = 0; c < 5; c++) s.bolts.push({ id: s.id++, x: laneX(B.lane) + (c - 2) * 1.02 + (r % 2 ? 0.25 : -0.25), z: B.z + 3 - r * 1.5, spin: roll(s) * 6 });
          s.ev.push({ k: 'staple', x: B.x, z: B.z });
          const other = 1 - B.lane, n = Math.round(Math.min(26, 4 * B.n - 1 + B.shots / 2, 5 + strength(s) * 0.35));   // and pins down the safe side
          horde(s, other, B.z - 4, price(s, s.wave) * TUNE.bossPins(B.n), n);
        }
      } else if (B.mode === 'fire') {
        if (B.t > 0.7 && B.shots >= TUNE.bossVolleys(B.n)) { B.mode = 'leave'; B.t = 0; s.ev.push({ k: 'bossEmpty', x: B.x, z: B.z }); s.nextWave = s.dist + 14; newEraser(s); }
        else if (B.t > 0.7) { B.mode = 'move'; B.t = 0; B.tx = laneX(roll(s) < 0.5 ? 0 : 1) * (0.3 + roll(s) * 0.7); }
      } else if (B.mode === 'leave') {
        B.z -= Math.min(26, B.t * 22) * dt; if (B.z < -75) s.boss = null;
      } else if (B.mode === 'dead') {
        B.z += slide; if (B.t > 2.4) s.boss = null;
      }
    }
    for (const b of s.bolts) {
      b.z += (b.paper ? 38 : 32) * dt; b.spin += dt * 14;
      if (s.over || s.won) continue;
      if (s.eraser > 0 && b.z > -wallZ(s) - 0.4 && b.z < -wallZ(s) + 1 && Math.abs(b.x - s.x) < 2.55) { s.eraser--; b.done = true; s.ev.push({ k: 'rub', x: b.x, z: b.z }); continue; }
      for (let i = 0; i < s.men.length; i++) {
        const m = s.men[i];
        if (!m.air && Math.abs(m.x - b.x) < 0.55 && Math.abs(m.z - b.z) < 0.6) { loseMan(s, i, b.paper ? 'shredder' : 'stapler'); b.done = true; break; }
      }
    }
    s.bolts = s.bolts.filter(b => !b.done && b.z < 14);

    // clear up behind
    s.foes = s.foes.filter(f => !f.dead && f.z < 12);
    s.parcels = s.parcels.filter(p => !p.open && p.z < 12);
    s.gates = s.gates.filter(g => g.z < 3);

    if ((s.logT -= dt) <= 0 && !s.over) { s.logT = 0.5; s.log.push([s.dist + s.fight * 2, strength(s)]); }   // the fight gets a little room of its own at the end of the chart
  }

  // front edge of the squad, where the eraser is pushed along
  function wallZ(s) { let z = 0; for (let i = 0; i < s.men.length; i++) z = Math.max(z, -SLOTS[i].z); return z + 1.15; }

  const Sim = { TUNE, LANE, HALF, EDGE, FOES, LOOT, FIELD, SLOTS, create, step, recruit, grant, strength, firepower, rate, damage, haul, worth, laneOf, laneX, wallZ };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sim; else root.Sim = Sim;
})(typeof self !== 'undefined' ? self : this);
