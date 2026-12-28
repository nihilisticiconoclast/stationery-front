// Plays whole careers: marching from desk to desk with the same squad, going back to the last bookmark after each fall,
// and spending brass on perks in between. Shows how many tries each stretch takes, and how strong squads are when they start it.
//   node tools/career.js 20              20 careers each, for two kinds of player
//   node tools/career.js 20 human        just this player
//   node tools/career.js 20 player 2     and on 2H, with every perk, as someone would be by then
const Sim = require('../sim.js'), Perks = require('../perks.js'), { bots } = require('./bots.js');
const DT = 1 / 30, MOST = 150, total = Perks.LIST.reduce((a, p) => a + p.cost.length, 0);
const q = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)] : NaN, three = (a, f) => [.1, .5, .9].map(p => { const v = q(a, p); return Number.isFinite(v) ? (f ? f(v) : v) : 'never'; }).join(' / ');

function career(name, seed, grade) {
  const me = Perks.fresh(), last = Perks.DESKS.length - 1, log = []; let d = 1, mins = 0, done = 0; if (grade) { me.grade = grade; for (const p of Perks.LIST) me.perks[p.id] = p.cost.length; }
  for (let n = 1; n <= MOST && !done; n++) {
    const from = Perks.place(me, d), s = Sim.create(seed * 1000 + n, me, d, from), bot = bots[name]();
    let part = from.at ? from.at / s.len * 2 : 0, t0 = 0, met = Sim.strength(s), power = Sim.bare(s), wave = s.wave;
    const note = won => { log.push({ d, part, won, first: !from.aid, aid: from.aid, mins: (s.t - t0) / 60, met, power, wave, left: Sim.strength(s) }); };
    while (!s.over && !s.won && s.t < 1500) {
      s.tx = bot(s); Sim.step(s, DT);
      if (s.ev.some(e => e.k === 'bookmark' || e.k === 'endIn')) { if (s.save && s.save.at > (from.at || 0)) { note(true); part++; from.aid = 0; } Perks.mark(me, d, s.save); t0 = s.t; met = Sim.strength(s); power = Sim.bare(s); wave = s.wave; }
    }
    note(s.won); mins += s.t / 60; Perks.bank(me, Sim.haul(s)); s.picked.forEach(k => Perks.find(me, k));
    if (s.won) { Perks.clear(me, d, Sim.strength(s), Sim.pack(s)); log.push({ d, cleared: n, mins, left: Sim.strength(s), kit: Sim.pack(s) }); if (d < last) d++; else done = n; }
    else Perks.fall(me, d);
    for (;;) {                                     // spends as most people would: usually whatever it can afford, now and then saving up
      const can = Perks.LIST.filter(p => Perks.canBuy(me, p.id)); if (!can.length || Math.random() < 0.25) break;
      Perks.buy(me, can[Math.floor(Math.random() * can.length)].id);
    }
  }
  return { log, done, mins, perks: Object.values(me.perks).reduce((a, b) => a + b, 0) };
}
module.exports = { career, q, three };

if (require.main === module) for (const name of (process.argv[3] || 'human,judge').split(',')) {
  const N = +(process.argv[2] || 20), runs = Array.from({ length: N }, (_, i) => career(name, i + 1, +process.argv[4] || 0)), log = [].concat(...runs.map(r => r.log));
  console.log(`\n${name}, ${N} careers                    first try   tries (quick / typical / slow)   minutes each   squad on arrival   power / expected   wave`);
  for (let d = 1; d < Perks.DESKS.length; d++) {
    ['0 to 10 m', '10 to 20 m', 'the boss'].forEach((label, part) => {
      const at = log.filter(l => l.d === d && l.part === part && !l.cleared), tries = runs.map(r => { const a = r.log.filter(l => l.d === d && l.part === part && !l.cleared), w = a.findIndex(l => l.won); return w < 0 ? (a.length ? Infinity : NaN) : w + 1; }).filter(x => x === x);
      const first = runs.map(r => r.log.find(l => l.d === d && l.part === part && !l.cleared)).filter(Boolean);
      console.log(`  ${(part ? '' : Perks.DESKS[d]).padEnd(18)} ${label.padEnd(12)} ${String(Math.round(100 * first.filter(l => l.won).length / Math.max(1, first.length)) + '%').padStart(8)}   ${three(tries).padStart(20)}   ${q(at.map(l => l.mins), .5).toFixed(1).padStart(16)}   ${three(first.map(l => l.met)).padStart(18)}   ${(q(first.map(l => l.power), .5).toFixed(0) + ' / ' + Sim.TUNE.power(q(first.map(l => l.wave), .5) || 1).toFixed(0)).padStart(16)}   ${q(first.map(l => l.wave), .5)}`);
    });
    const c = runs.map(r => (r.log.find(l => l.d === d && l.cleared) || {}).cleared || Infinity), m = runs.map(r => (r.log.find(l => l.d === d && l.cleared) || {}).mins || Infinity);
    console.log(`  ${''.padEnd(18)} cleared on try ${three(c)}, after ${three(m, v => v.toFixed(0))} minutes`);
  }
  console.log(`  perk levels owned by the end: ${three(runs.map(r => r.perks))} of ${total}`);
}
