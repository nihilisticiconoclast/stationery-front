// Plays whole careers: run after run, spending brass on perks in between, and moving on to the next desk each time the
// shredder is jammed. Shows how quickly things get better, and how many runs each desk takes.
//   node tools/career.js 20 60              20 careers of up to 60 runs each, for two kinds of player
//   node tools/career.js 20 60 human        just this player
const Sim = require('../sim.js'), Perks = require('../perks.js'), { bots } = require('./bots.js');
const N = +(process.argv[2] || 20), RUNS = +(process.argv[3] || 60), DT = 1 / 30, q = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)] : NaN;
const last = Sim.TUNE.desks.length - 1, total = Perks.LIST.reduce((a, p) => a + p.cost.length, 0), three = (a, f) => [.1, .5, .9].map(p => { const v = q(a, p); return Number.isFinite(v) ? (f ? f(v) : v) : 'never'; }).join(' / ');
for (const name of (process.argv[4] || 'human,judge').split(',')) {
  const rows = [], cleared = Sim.TUNE.desks.map(() => []), full = [], tries = Sim.TUNE.desks.map(() => []);
  for (let c = 0; c < N; c++) {
    const me = Perks.fresh(); let at = 1, done = 0, since = 0;
    for (let r = 0; r < RUNS; r++) {
      const s = Sim.create(c * 1000 + r, me, at), bot = bots[name](); while (!s.over && !s.won && s.t < 1500) { s.tx = bot(s); Sim.step(s, DT); }
      const got = Sim.haul(s); Perks.bank(me, got); s.picked.forEach(k => Perks.find(me, k)); since++;
      (rows[r] = rows[r] || []).push({ at, far: s.dist / 100, mins: s.t / 60, got, won: s.won, n: 0 });
      if (s.won && cleared[at].length <= c) { cleared[at][c] = r + 1; tries[at].push(since); since = 0; if (at < last) at++; }
      for (;;) {                                   // spends as most people would: usually whatever it can afford, now and then saving up
        const can = Perks.LIST.filter(p => Perks.canBuy(me, p.id)); if (!can.length || Math.random() < 0.25) break;
        Perks.buy(me, can[Math.floor(Math.random() * can.length)].id);
      }
      const n = Object.values(me.perks).reduce((a, b) => a + b, 0); rows[r][rows[r].length - 1].n = n; if (n === total && !done) done = r + 1;
    }
    for (let d = 1; d <= last; d++) if (cleared[d].length <= c) cleared[d][c] = Infinity;
    full.push(done || Infinity);
  }
  console.log(`${name}: the run on which each thing happened, for a quick, typical and slow career`);
  for (let d = 1; d <= last; d++) console.log(`  desk ${d} cleared:    ${three(cleared[d])}`);
  console.log(`  every perk owned:  ${three(full)}`);
  console.log('  run    desk   metres (10th / typical / 90th)   minutes   won   brass   perk levels');
  for (let r = 0; r < RUNS; r += r < 5 ? 1 : 5) {
    const w = [].concat(...rows.slice(r, Math.min(RUNS, r + (r < 5 ? 1 : 5)))), g = k => w.map(x => x[k]);
    console.log(String(r + 1).padStart(5), (g('at').reduce((a, b) => a + b, 0) / w.length).toFixed(1).padStart(7), '  ', [.1, .5, .9].map(p => q(g('far'), p).toFixed(1).padStart(5)).join(' / '), ' '.repeat(10), q(g('mins'), .5).toFixed(1).padStart(5), (Math.round(100 * g('won').filter(Boolean).length / w.length) + '%').padStart(6), String(q(g('got'), .5)).padStart(7), `${q(g('n'), .5)} of ${total}`.padStart(12));
  }
}
