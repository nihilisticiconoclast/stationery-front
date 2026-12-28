// Plays hundreds of games without a screen, to see how hard the current numbers in sim.js are
// and whether choosing well beats not choosing. Needs Node, nothing else:
//   node tools/bots.js 200                        every player, 200 games each
//   node tools/bots.js 200 greedy,chooser         just these two
//   node tools/bots.js 200 chooser chooser        and how that player's squad grows wave by wave
const Sim = require('../sim.js');
const N = +(process.argv[2] || 200), DT = 1 / 40, CAP = 60 * 12;

const threat = (s, lane, near) => s.foes.reduce((a, f) => a + (!f.dead && Sim.laneOf(f.x) === lane && f.z > near ? f.bite : 0), 0);
const nearest = (s, lane) => s.foes.reduce((a, f) => (!f.dead && f.type !== 'golf' && Sim.laneOf(f.x) === lane && f.z < 1 ? Math.max(a, f.z) : a), -99);
const dodge = s => {               // which ruler to be on because of the stapler, or a golf ball
  if (s.boss && ((s.boss.mode === 'aim' && s.boss.t > 0.3) || s.bolts.some(b => b.z < 2))) return 1 - s.boss.lane;
  const g = s.foes.filter(f => f.type === 'golf' && f.z < 5 && f.z > -17).sort((a, b) => b.z - a.z)[0]; return g ? 1 - Sim.laneOf(g.x) : null;
};

// At a boss: shoot whatever can be hurt until something is about to happen there, then get out of the way.
// `nerve` is how late you leave it, in seconds.
const fight = (s, nerve) => {
  const B = s.boss; if (!B || B.kind === 'stapler' || B.mode === 'sleep' || B.mode === 'wake') return null;
  if (B.kind === 'shredder') {
    if (B.mode === 'fire') return 1 - B.lane;
    if (B.mode === 'open') return Sim.pace(B.kind, s.desk).open[B.act] - B.t < nerve || nearest(s, 1 - B.lane) > -7 ? 1 - B.lane : B.lane;
  } else {
    const due = s.hits.filter(h => h.t > 0).sort((a, b) => a.t - b.t)[0];
    if (due && (due.t < nerve + 0.25 || !B.soft)) return 1 - due.lane;
    if (B.soft) return nearest(s, 1 - B.lane) > -7 ? 1 - B.lane : B.lane;
  }
  const c = nearest(s, 0) > nearest(s, 1) ? 0 : 1; return nearest(s, c) > -60 ? c : Sim.laneOf(s.x);
};

// Now and then goes the wrong way, and takes a while to notice
const clumsy = (bot, often, secs) => {
  let wrong = 0, last = 0;
  return s => { const x = bot(s); if (Math.sign(x) !== last) { last = Math.sign(x); wrong = Math.random() < often ? s.t + secs : 0; } return s.t < wrong ? -x : x; };
};

const bots = {
  statue: () => () => 0,
  random: () => { let l = 0, t = 0; return s => { if (s.t > t) { t = s.t + 1 + Math.random() * 3; l = Math.random() < 0.5 ? 0 : 1; } return Sim.laneX(l); }; },
  greedy: () => s => {            // only ever wants the loot
    const z = fight(s, 0.55); if (z !== null) return Sim.laneX(z);
    const p = s.parcels.filter(p => !p.open && p.z < -1).sort((a, b) => b.z - a.z)[0];
    const g = s.gates.filter(g => !g.used).sort((a, b) => b.val - a.val)[0];
    if (p) return p.x; if (g) return g.x;
    return Sim.laneX(threat(s, 1, -50) > threat(s, 0, -50) ? 1 : 0);
  },
  hunter: () => s => {            // only ever wants the enemy
    const z = fight(s, 0.55); if (z !== null) return Sim.laneX(z);
    const a = nearest(s, 0), b = nearest(s, 1);
    if (a < -90 && b < -90) return s.x;
    return Sim.laneX(b > a ? 1 : 0);
  },
  chooser: (react = 0.18) => {    // loot when there's time, enemy when there isn't; dodges the stapler
    let lane = 1, t = 0;
    return s => {
      if (s.t < t) return Sim.laneX(lane);
      const now = lane, d = dodge(s), z = fight(s, 0.55);
      if (z !== null) { if (z !== lane) t = s.t + react * 0.5; lane = z; return Sim.laneX(lane); }
      if (d !== null) lane = d;
      else {
        const F = Math.max(1, Sim.firepower(s));
        const hp = l => s.foes.reduce((a, f) => a + (!f.dead && Sim.laneOf(f.x) === l && f.z > -46 && f.z < 1 ? f.hp : 0), 0);
        const eta = l => { const z = nearest(s, l); return z < -90 ? 99 : -z / 7.4; };
        const slack = [0, 1].map(l => eta(l) - hp(l) / F * 0.8);          // seconds to spare before that lane bites
        const p = s.parcels.filter(p => !p.open && p.z < -2 && p.z > -50 && p.hp / F < (-p.z - 1) / 5).sort((a, b) => a.hp - b.hp)[0];
        const gs = s.gates.filter(g => !g.used && g.z > -48);
        const worst = slack[0] < slack[1] ? 0 : 1;
        if (gs.length) { const best = gs.sort((a, b) => (b.kind === 'add' ? b.val : 50) - (a.kind === 'add' ? a.val : 50))[0]; lane = best.lane; }
        else if (slack[worst] < 1.2 && hp(worst) > 0) lane = worst;
        else if (p) lane = p.lane;
        else if (hp(0) + hp(1) > 0) lane = worst;
        else if (s.boss) lane = Sim.laneOf(s.boss.x);
      }
      if (lane !== now) t = s.t + react + Math.random() * react;
      return Sim.laneX(lane);
    };
  },
  slowChooser: () => bots.chooser(0.6),
  judge: (react = 0.25) => {      // reads the label: is this parcel worth more soldiers than would be lost while opening it?
    let lane = 1, t = 0;
    return s => {
      if (s.t < t) return Sim.laneX(lane);
      const now = lane, F = Math.max(1, Sim.firepower(s)), men = Sim.strength(s), T = Sim.TUNE, d = dodge(s), z = fight(s, 0.55);
      if (z !== null) return Sim.laneX(lane = z);
      if (d !== null) lane = d;
      else {
        const ahead = s.foes.filter(f => !f.dead && f.z > -60), each = ahead.length ? ahead.reduce((a, f) => a + f.hp / f.bite, 0) / ahead.length : 1e9;   // shots per soldier saved
        const worth = p => ({ recruits: p.amount, eraser: p.amount * 0.8, brass: p.amount * 0.4, bazooka: men * 0.25, rapid: men * T.rapid / (1 + T.rapid * s.rapid) * 1.6, rounds: men * T.rounds / (1 + T.rounds * s.rounds) * 1.6 })[p.kind];
        const p = s.parcels.filter(p => !p.open && p.z < -2 && p.z > -49 && p.hp / F < (-p.z - 1) / 5 && worth(p) > p.hp / each).sort((a, b) => worth(b) * each - b.hp - worth(a) * each + a.hp)[0];
        const notes = s.gates.filter(g => !g.used && g.z > -48), here = notes.filter(g => g.z > -10).sort((a, b) => (b.kind === 'add' ? b.val : 50) - (a.kind === 'add' ? a.val : 50))[0];
        const up = notes.filter(g => g.kind === 'add' && g.val < g.max).sort((a, b) => b.max - a.max)[0], close = nearest(s, 0) > nearest(s, 1) ? 0 : 1;
        if (here) lane = here.lane; else if (p) lane = p.lane;
        else if (nearest(s, close) > -22) lane = close; else if (up) lane = up.lane;
        else if (ahead.some(f => f.z > -49)) lane = close;
        else { const any = s.parcels.find(p => !p.open && p.z < -2); if (any) lane = any.lane; else if (s.boss) lane = Sim.laneOf(s.boss.x); }
      }
      if (lane !== now) t = s.t + react;
      return Sim.laneX(lane);
    };
  },
  human: () => clumsy(bots.chooser(0.45), 0.17, 1.6),     // the chooser, but late, and wrong one time in six
  player: () => clumsy(bots.judge(0.35), 0.12, 1.2),      // the judge, with a real thumb: wrong one time in eight
};

module.exports = { bots };
if (require.main === module) {
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const out = {};
for (const name of (process.argv[3] || Object.keys(bots).join()).split(',')) {
  const d = [], w = [], t = [], by = {}, traj = {};
  for (let i = 0; i < N; i++) {
    const s = Sim.create(1000 + i), bot = bots[name](); let last = 0;
    while (!s.over && s.t < CAP) { s.tx = bot(s); Sim.step(s, DT); if (s.wave !== last) { last = s.wave; (traj[last] ||= []).push([Sim.strength(s), Sim.firepower(s), s.rapid, s.rounds, s.bazooka]); } }
    d.push(s.dist); w.push(s.wave); t.push(s.t); by[s.endedBy || 'time'] = (by[s.endedBy || 'time'] || 0) + 1;
  }
  console.log(name.padEnd(12), 'wave p10/50/90', [.1, .5, .9].map(p => q(w, p)).join('/').padEnd(10), 'secs', [.1, .5, .9].map(p => Math.round(q(t, p))).join('/').padEnd(12), 'cm', Math.round(q(d, .5)), JSON.stringify(by));
  out[name] = traj;
}
if (process.argv[4]) {
  const tr = out[process.argv[4]];
  console.log('wave  alive  squad  power  expected  rapid rounds baz');
  for (const w in tr) console.log(String(w).padStart(3), String(tr[w].length).padStart(6), ...[0, 1].map(k => q(tr[w].map(r => r[k]), .5).toFixed(0).padStart(6)), Sim.TUNE.power(+w).toFixed(0).padStart(7), ...[2, 3, 4].map(k => (tr[w].reduce((a, r) => a + r[k], 0) / tr[w].length).toFixed(1).padStart(6)));
}
}
