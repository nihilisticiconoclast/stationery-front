/* perks.js: what brass buys, and everything you keep between runs. There's no drawing in here and no saving,
   just names, prices and arithmetic. What each perk does to the game, and by how much, is in TUNE in sim.js. */
(function (root) {
  'use strict';
  const Sim = typeof module !== 'undefined' && module.exports ? require('./sim.js') : root.Sim, P = Sim.TUNE.perk;
  const pc = v => Math.round(v * 100) + '%', n = v => String(v);

  // say:  what it does, with # where the number goes
  // cost: brass for each level in turn
  // The first six are on sale from the start. The rest go on sale once you've picked one up after a stapler.
  const LIST = [
    { id: 'box', name: 'Bigger box', hex: '#4a8f38', as: n, say: 'Start with # more soldiers.', cost: [12, 25, 50, 95, 170], sale: 1 },
    { id: 'sharp', name: 'Pencil sharpener', hex: '#d9730d', as: pc, say: 'Every shot hits # harder.', cost: [20, 40, 75, 140, 240], sale: 1 },
    { id: 'opener', name: 'Letter opener', hex: '#5b727c', as: pc, say: 'Parcels need # fewer hits.', cost: [10, 18, 35, 65, 120], sale: 1 },
    { id: 'carbon', name: 'Carbon paper', hex: '#3f4a52', as: n, say: 'Every parcel of recruits holds # extra.', cost: [20, 40, 80, 150], sale: 1 },
    { id: 'popper', name: 'Party popper', hex: '#8b4fa3', as: n, say: ['Start with a bazooka.'], cost: [150], sale: 1 },
    { id: 'polish', name: 'Brass polish', hex: '#a97210', as: pc, say: 'Earn # more brass.', cost: [30, 75, 160], sale: 1 },
    { id: 'stub', name: 'Spare eraser', hex: '#d44d68', as: n, say: 'An eraser at the start, and after each stapler, that rubs out #.', cost: [35, 80, 170] },
    { id: 'fluid', name: 'Correction fluid', hex: '#20879c', as: n, say: ['Minus notes start at 0.'], cost: [60] },
    { id: 'remover', name: 'Staple remover', hex: '#cb3022', as: n, say: 'Every stapler you jam pays # more brass.', cost: [35, 80, 160] },
    { id: 'tape', name: 'Sticky tape', hex: '#7f8430', as: pc, say: 'A sticky strip in front of you slows enemies by #.', cost: [18, 45, 100] },
    { id: 'punch', name: 'Hole punch', hex: '#2f7d6b', as: pc, say: '# of shots go through and hit the next one too.', cost: [25, 55, 110, 200] },
    { id: 'band', name: 'Elastic band', hex: '#a2572a', as: pc, say: '# of shots bounce across to the other track.', cost: [28, 65, 140] },
    { id: 'glue', name: 'Glue stick', hex: '#2f80ad', as: n, say: 'Once a run, when the last soldier falls, # get stuck back together.', cost: [50, 110, 220] },
  ];
  const by = {}; for (const p of LIST) by[p.id] = p;

  // The desks, in the order they're unlocked. 0 has no shredder and never ends. How hard each one is lives in TUNE in sim.js.
  const DESKS = ['Endless', 'The craft table', 'The study', 'The night shift'], LAST = DESKS.length - 1;

  // The words for having `to` levels of a perk, split round the number. If you already have some, it says what changes.
  function words(id, to, from) {
    const p = by[id], top = P[id][1] + Sim.TUNE.field; to = Math.min(to, top);
    if (Array.isArray(p.say)) return [p.say[Math.min(to, p.say.length) - 1], '', '', ''];
    const [a, b] = p.say.split('#');
    return [a, from ? p.as(P[id][0] * Math.min(from, top)) : '', p.as(P[id][0] * to), b];
  }

  // ------------------------------------------------------------------ a career: what's kept between runs
  // perks: levels you own. found: what's on sale to you. open: the furthest desk you've unlocked. at: the one you're playing.
  // wins: times each desk was cleared. best: cm reached on each. left: most soldiers left after clearing each.
  const fresh = () => { const c = { v: 2, brass: 0, perks: {}, found: {}, runs: 0, earned: 0, open: 1, at: 1, wins: {}, best: {}, left: {} }; for (const p of LIST) if (p.sale) c.found[p.id] = 1; return c; };
  function tidy(raw) {                             // whatever was saved, made safe to use
    const c = fresh(), int = (x, most) => (Number.isFinite(x) && x > 0 ? Math.min(Math.floor(x), most) : 0);
    if (!raw || typeof raw !== 'object') return c;
    c.brass = int(raw.brass, 1e6); c.runs = int(raw.runs, 1e6); c.earned = int(raw.earned, 1e7);
    for (const p of LIST) {
      const l = int(raw.perks && raw.perks[p.id], P[p.id][1]); if (l) c.perks[p.id] = l;
      if (l || (raw.found && raw.found[p.id])) c.found[p.id] = 1;
    }
    for (const k of ['wins', 'best', 'left']) for (let d = 0; d <= LAST; d++) { const v = int(raw[k] && raw[k][d], 1e7); if (v) c[k][d] = v; }
    c.open = Math.max(1, int(raw.open, LAST)); if (Number.isInteger(raw.at) && canPlay(c, raw.at)) c.at = raw.at;
    return c;
  }
  const level = (c, id) => c.perks[id] || 0;
  const onSale = (c, id) => !!c.found[id];
  const price = (c, id) => (level(c, id) < P[id][1] ? by[id].cost[level(c, id)] : 0);       // 0 when you have all of it
  const canBuy = (c, id) => onSale(c, id) && price(c, id) > 0 && price(c, id) <= c.brass;
  function buy(c, id) {
    if (!canBuy(c, id)) return false;
    c.brass -= price(c, id); c.perks[id] = level(c, id) + 1; return true;
  }
  const spent = c => LIST.reduce((a, p) => a + p.cost.slice(0, level(c, p.id)).reduce((x, y) => x + y, 0), 0);
  function refund(c) { c.brass += spent(c); c.perks = {}; }
  function find(c, id) { const first = !onSale(c, id); c.found[id] = 1; return first; }      // true if it has just gone on sale
  function bank(c, got) { c.brass += got; c.earned += got; c.runs++; }

  const canPlay = (c, d) => (d ? d <= c.open : !!(c.best[0] || c.wins[1]));       // endless opens with the first win, or if you'd already played it
  function reach(c, d, cm) { if (cm <= (c.best[d] || 0) || cm < 30) return false; c.best[d] = Math.round(cm); return true; }   // true if it's a record
  function clear(c, d, left) {                                                    // returns the desk this unlocks, if any
    c.wins[d] = (c.wins[d] || 0) + 1; c.left[d] = Math.max(c.left[d] || 0, left);
    if (d !== c.open || d >= LAST) return 0;
    return (c.at = ++c.open);
  }

  const Perks = { LIST, DESKS, by, words, fresh, tidy, level, onSale, price, canBuy, buy, spent, refund, find, bank, canPlay, reach, clear };
  if (typeof module !== 'undefined' && module.exports) module.exports = Perks; else root.Perks = Perks;
})(typeof self !== 'undefined' ? self : this);
