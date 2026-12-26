// Looks for moments the player could not have got out of, by watching thousands of waves.
//   node tools/fair.js 100          100 games each from two simulated players, half with no perks and half with all of them
// Run it after changing sim.js or adding a new kind of wave. Every count should be 0, or for boxes very nearly.
const Sim = require(process.argv[3] || '../sim.js'), { bots } = require('./bots.js');
const N = +(process.argv[2] || 100), DT = 1 / 40, q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
let waves = 0, blocked = 0, early = 0, dear = 0, hidden = 0, reached = 0; const cost = [], seen = [];
const all = {}; for (const k in Sim.TUNE.perk) all[k] = Sim.TUNE.perk[k][1];
for (const name of ['judge', 'human']) for (let i = 0; i < N; i++) {
  const s = Sim.create(40000 + i, { perks: i % 2 ? all : {} }), bot = bots[name](), open = new Map(), priced = new Set(), counted = new Set(); let wall = false;
  while (!s.over && s.t < 720) {
    s.tx = bot(s); Sim.step(s, DT);
    if (s.over) break;
    const boxes = s.parcels.filter(p => !p.open && p.z > -49 && p.z < 1);
    // 1. a box in each lane, side by side, so there is no way past
    const now = boxes.some(a => boxes.some(b => a.lane !== b.lane && Math.abs(a.z - b.z) < 8)); if (now && !wall) blocked++; wall = now;
    // 2. the stapler taking aim while something from before it arrived is still in the way
    if (s.ev.some(e => e.k === 'aim') && (s.parcels.some(p => !p.open && p.z < 0) || s.gates.some(g => !g.used && g.z < 0) || s.foes.some(f => !f.dead && f.id < s.boss.id && f.z < 0))) early++;
    // 3. a box that costs more shooting than there is time for (it is in range for about 9 seconds)
    for (const p of boxes) if (!priced.has(p.id)) { priced.add(p.id); const c = p.hp / Math.max(1, Sim.firepower(s)); cost.push(c); if (c > 4.5) dear++; }
    // 4. enemies you were never given two clear seconds to shoot at
    for (const f of s.foes) if (!f.dead && f.z > -49) {
      const cover = s.parcels.some(p => !p.open && p.z > f.z && p.z < 0 && Math.abs(p.x - f.x) < p.half) || (Sim.TUNE.solidNotes !== false && s.gates.some(g => !g.used && g.z > f.z && g.z < 0 && Math.abs(g.x - f.x) < 2.5));
      if (f.z < -3) { if (!cover) open.set(f.id, (open.get(f.id) || 0) + DT); }
      else if (!counted.has(f.id)) { counted.add(f.id); if (!s.boss) { reached++; const t = open.get(f.id) || 0; seen.push(t); if (t < 2) hidden++; } }
    }
  }
  waves += s.wave;
}
console.log(`${waves} waves watched`);
console.log(`  both lanes blocked by boxes:                    ${blocked}`);
console.log(`  stapler aiming before the ruler was clear:      ${early}`);
console.log(`  boxes needing over 4.5 seconds of your fire:    ${dear} of ${cost.length} (typical ${q(cost, .5).toFixed(1)}s, dearest ${q(cost, 1).toFixed(1)}s)`);
console.log(`  enemies that got to you with under 2s in the open: ${hidden} of ${reached} (typical ${q(seen, .5).toFixed(1)}s)`);
