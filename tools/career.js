// Plays whole careers: run after run, spending brass on perks in between. Shows how quickly things get better,
// and how long it takes to buy everything.
//   node tools/career.js 20 40              20 careers of 40 runs each, for two kinds of player
//   node tools/career.js 20 40 human        just this player
const Sim = require('../sim.js'), Perks = require('../perks.js'), { bots } = require('./bots.js');
const N = +(process.argv[2] || 20), RUNS = +(process.argv[3] || 40), DT = 1 / 30, q = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)] : NaN;
for (const name of (process.argv[4] || 'human,judge').split(',')) {
  const far = [], secs = [], brass = [], owned = [], first = {}, done = [], total = Perks.LIST.reduce((a, p) => a + p.cost.length, 0);
  for (let c = 0; c < N; c++) {
    const me = Perks.fresh(); let full = 0;
    for (let r = 0; r < RUNS; r++) {
      const s = Sim.create(c * 1000 + r, me), bot = bots[name](); while (!s.over && s.t < 1500) { s.tx = bot(s); Sim.step(s, DT); }
      const got = Sim.haul(s); Perks.bank(me, got); s.picked.forEach(k => Perks.find(me, k));
      (far[r] = far[r] || []).push(s.dist / 100); (secs[r] = secs[r] || []).push(s.t / 60); (brass[r] = brass[r] || []).push(got);
      for (;;) {                                   // spends as most people would: usually whatever it can afford, now and then saving up
        const can = Perks.LIST.filter(p => Perks.canBuy(me, p.id)); if (!can.length || Math.random() < 0.25) break;
        const p = can[Math.floor(Math.random() * can.length)]; if (!me.perks[p.id]) (first[p.id] = first[p.id] || []).push(r + 1); Perks.buy(me, p.id);
      }
      const n = Object.values(me.perks).reduce((a, b) => a + b, 0); (owned[r] = owned[r] || []).push(n); if (n === total && !full) full = r + 1;
    }
    done.push(full || Infinity);
  }
  console.log(`${name}: everything bought after ${q(done, .5)} runs (typical), ${q(done, .1)} to ${q(done, .9)}`);
  console.log('  run   metres (10th / typical / 90th)   minutes   brass   perk levels');
  for (let r = 0; r < RUNS; r += r < 5 ? 1 : 5) { const w = a => [].concat(...a.slice(r, Math.min(RUNS, r + (r < 5 ? 1 : 5)))); console.log(String(r + 1).padStart(5), '  ', [.1, .5, .9].map(p => q(w(far), p).toFixed(1).padStart(5)).join(' / '), ' '.repeat(10), q(w(secs), .5).toFixed(1).padStart(5), String(q(w(brass), .5)).padStart(8), `${q(w(owned), .5)} of ${total}`.padStart(12)); }
}
