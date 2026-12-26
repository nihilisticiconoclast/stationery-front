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

## Perks

Every run earns **brass**: one for each metre, more for each stapler you jam, and more again from the parcels marked with a button. Brass buys perks, and perks are kept from one run to the next.

- Thirteen perks, from a bigger box of soldiers to a glue stick that puts a beaten squad back together. Six are on sale from the start.
- Jam a stapler and you choose one of two perks by walking through it. That one lasts for the rest of the run, and goes on sale for good.
- Waves are sized to your squad, but what a perk adds to your shots isn't counted, so the enemy doesn't get tougher to match.
- You can hand them all back for a full refund, to try something else.

Everything is saved in the browser you play in. It isn't sent anywhere, and it doesn't follow you to another device.

On an iPhone, Share then Add to Home Screen runs it full screen. It also looks after your perks: Safari can clear what a site has saved if you don't visit for a week, and the Home Screen version is exempt. The two keep separate saves, so pick one and stick to it.

## What's in here

| File | What it does |
| --- | --- |
| `sim.js` | The rules, with no drawing in them. The numbers worth changing are in `TUNE`, at the top |
| `perks.js` | What each perk is called, what it says and what it costs, and the sums for what you keep between runs |
| `toys.js` | Every model and printed surface, built from simple shapes in code |
| `scene.js` | Draws whatever the rules say is there: camera, light, crowds, smoke |
| `sound.js` | Every noise, made on the spot rather than loaded |
| `game.js` | Steering, screens, scores and saving |
| `index.html` | The page, its styling and its words |
| `tools/bots.js` | Simulated players, for checking the difficulty |
| `tools/fair.js` | Watches those players for moments nobody could have got out of |
| `tools/career.js` | Plays run after run, buying perks in between, to check how quickly things improve |

There's nothing to build. To run it on your own machine, open `index.html`.

## Changing the difficulty

Edit `TUNE` in `sim.js`, then see how far the simulated players get:

```
node tools/bots.js 200
```

The aim is that judging each parcel beats any fixed plan. With the current numbers and no perks, over 300 games each, the typical game lasts:

| Player | What it does | Typical game |
| --- | --- | --- |
| `hunter` | Always goes for the nearest enemy | 2 min 38 s |
| `greedy` | Always goes for the parcels and notes | 4 min 17 s |
| `human` | Picks its moments, but slowly, and gets it wrong one time in six | 4 min 20 s |
| `judge` | Reads the label, and opens a parcel only if it's worth more than it costs | 5 min 32 s |

The game never stops getting harder, so every run ends. It should end because you were outplayed, though, and not because there was no way through. This looks for moments that weren't fair:

```
node tools/fair.js 100
```

It counts boxes blocking both lanes, staplers that open fire before the ruler is clear, boxes that cost more shooting than there is time for, and enemies that stay behind cover until they reach you. Every count should be 0, give or take the odd box. Half the games it plays have every perk and half have none.

What a level of each perk is worth is also in `TUNE`, and the prices are in `perks.js`. After changing either, play some careers:

```
node tools/career.js 20 40
```

The aim is one or two perks bought after every run, and a steady climb. At the moment the simulated players get about 13 to 17 m on a first run and 28 to 29 m with every perk, which takes them about 30 runs to buy.

## Credits

Drawn with [three.js](https://threejs.org). Lettering is Sometype Mono, Permanent Marker, Saira Stencil One, Courier Prime and Barlow Condensed, all from Google Fonts.
