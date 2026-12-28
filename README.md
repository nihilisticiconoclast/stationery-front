# Stationery Front

Toy soldiers v. the desk drawer. It's the lane shooter from the mobile adverts, minus the adverts.

**[Play it here](https://nihilisticiconoclast.github.io/stationery-front/)**, on a phone or a computer.

[![A squad of green toy soldiers on a wooden ruler, firing at a parcel, with push pins and a stapler coming the other way](preview.jpg)](https://nihilisticiconoclast.github.io/stationery-front/)

Drag to steer, or use the mouse or the arrow keys. The soldiers fire by themselves, so the only thing you decide is what they fire at:

- **Push pins, drawing pins and bulldog clips** want to reach you.
- **Parcels** open when their number hits 0 and hold recruits or better guns. Some are a bargain and some aren't. Unopened ones flatten people.
- **Sticky notes** go up as you shoot through them. Walk through one to take the number, even if it's still a minus.
- **The stapler** turns up every sixth wave. Red ink shows which lane it's about to staple. It runs out of staples in the end, but jamming it pays better.

The ruler holds 70 soldiers. After that, recruits promote people instead: a bronze soldier counts as two, silver as three and gold as four.

## The tour

There are four desks, each 20 metres long, and one squad marches along all of them. Clear a desk and they carry on to the next, power-ups and all. Each desk starts easier than the last one finished, then gets harder than it ever did, and pays more brass.

At the far end of each is a boss.

![The four bosses. A shredder fires strips of paper down one ruler, a typewriter stamps a letter on another, a second shredder glowers in the dark, and a ginger cat in a red tie reaches past a mug to swat the soldiers](bosses.jpg)

| Desk | Boss | Good to know |
| --- | --- | --- |
| The craft table | A shredder | It can only be hurt through an open mouth, and it fires out of the same one a couple of seconds later. Shoot, then move. Balls of paper roll down the other ruler, so the way out needs clearing too |
| The study | A typewriter | It taps out a word, lighting up one ruler or the other for each letter, then types it in the same order. Dodge the letters, then shoot the bell |
| The night shift | A quicker shredder | The lamp is on the blink. Luckily the rulers glow in the dark |
| The boss's desk | The boss, who is a cat | You can't hurt him. Push something towards him and he won't be able to resist knocking it off. Mind his paws, and the golf balls on the way there, because nothing stops a golf ball |

Every fight has three acts. After each of the first two, some of your soldiers climb back up.

**If the squad falls**, you go back to the last bookmark with the squad you had there, plus some reinforcements. There's a bookmark half way along each desk and another at the boss's door. Fall again and more reinforcements come, up to eight times.

**If they make it all the way round**, the tour starts again with a fresh squad, a pencil grade harder: HB, then H, then 2H, and so on to 9H. You keep your perks.

There's also an endless desk, with no boss, for seeing how far you can get. It opens when you clear the craft table.

To look at a desk before you've earned it, add `?desk=3` to the address, or `?boss=4` to go straight to the boss. Nothing you do there is saved.

## Perks

Every run earns **brass**: one for each metre, more for each stapler you jam and each act of a boss you get through, and more again from the parcels marked with a button. Brass buys perks, and perks are kept from one run to the next.

- Thirteen perks, from a bigger box of soldiers to a glue stick that puts a beaten squad back together. Six are on sale from the start.
- Jam a stapler and you choose one of two perks by walking through it. That one stays with the squad for the rest of the tour, and goes on sale for good.
- Waves are sized to your squad, but what a perk adds to your shots isn't counted, so the enemy doesn't get tougher to match.
- You can hand them all back for a full refund, to try something else.

Everything is saved in the browser you play in. It isn't sent anywhere, and it doesn't follow you to another device.

On an iPhone, Share then Add to Home Screen runs it full screen. It also looks after your perks: Safari can clear what a site has saved if you don't visit for a week, and the Home Screen version is exempt. The two keep separate saves, so pick one and stick to it.

## What's in here

| File | What it does |
| --- | --- |
| `sim.js` | The rules, with no drawing in them. The numbers worth changing are in `TUNE`, at the top |
| `perks.js` | What each perk is called, what it says and what it costs, the names of the desks, and the sums for what you keep between runs |
| `bosses.js` | How the shredder, the typewriter and the cat look and move |
| `toys.js` | Every model and printed surface, built from simple shapes in code |
| `scene.js` | Draws whatever the rules say is there: camera, light, crowds, smoke |
| `sound.js` | Every noise, made on the spot rather than loaded |
| `game.js` | Steering, screens, scores and saving |
| `index.html` | The page, its styling and its words |
| `tools/bots.js` | Simulated players, for checking the difficulty |
| `tools/fair.js` | Watches those players for moments nobody could have got out of |
| `tools/career.js` | Plays the whole tour, falls and all, buying perks on the way, to check how long it takes |

There's nothing to build. To run it on your own machine, open `index.html`.

## Changing the difficulty

Edit `TUNE` in `sim.js`, then see how far the simulated players get:

```
node tools/bots.js 200
```

The aim is that judging each parcel beats any fixed plan. On the endless desk with the current numbers and no perks, over 300 games each, the typical game lasts:

| Player | What it does | Typical game |
| --- | --- | --- |
| `hunter` | Always goes for the nearest enemy | 2 min 38 s |
| `greedy` | Always goes for the parcels and notes | 4 min 17 s |
| `human` | Picks its moments, but slowly, and gets it wrong one time in six | 4 min 19 s |
| `judge` | Reads the label, and opens a parcel only if it's worth more than it costs | 5 min 32 s |

The endless desk never stops getting harder, so every run there ends. Any run should end because you were outplayed, though, and not because there was no way through. This looks for moments that weren't fair, on every desk:

```
node tools/fair.js 100
```

It counts boxes blocking both lanes, staplers that open fire before the ruler is clear, boxes that cost more shooting than there is time for, and enemies that stay behind cover until they reach you. For the bosses and the golf balls, it checks how long a warning you get, how long there is between one ruler being hit and the other, and whether the way out was full. Half the games it plays have every perk and half have none.

Every count should be 0, give or take the odd one. Crossing over takes about half a second, so the warnings and gaps should be well over that. With the current numbers, over 8,518 waves and 1,207 blows, every count was 0, and the shortest warning and the shortest gap were both 0.9 seconds.

How hard each desk is, how tough its boss is and what a level of each perk is worth are also in `TUNE`. Prices are in `perks.js`. After changing any of them, play some careers:

```
node tools/career.js 20 player
```

The aim is that a desk takes a try or two, a fall costs a few minutes at most, and each boss beats some of the people who reach it for the first time. Over 20 careers each, these are the tries and the minutes of play it took to clear each desk, all told:

| | `player`: quick, wrong one time in eight | `human`: slower, wrong one time in six |
| --- | --- | --- |
| The craft table | try 1, 7 minutes | try 1, 8 minutes |
| The study | try 2, 16 minutes | try 3, 18 minutes |
| The night shift | try 3, 24 minutes | try 5, 27 minutes |
| The boss's desk | try 4, 31 minutes | try 6, 36 minutes |
| Nine in ten had finished by | try 5 | try 8 |

That's on HB, starting with no perks. To try a harder grade with every perk, put its number on the end: `node tools/career.js 20 player 7`.

## Credits

Drawn with [three.js](https://threejs.org). Lettering is Sometype Mono, Permanent Marker, Saira Stencil One, Courier Prime and Barlow Condensed, all from Google Fonts.
