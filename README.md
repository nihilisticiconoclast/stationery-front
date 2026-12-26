# Stationery Front

Toy soldiers v. the desk drawer. It's the lane shooter from the mobile adverts, minus the adverts.

**[Play it here](https://nihilisticiconoclast.github.io/stationery-front/)**, on a phone or a computer.

[![A squad of green toy soldiers on a wooden ruler, firing at a parcel, with push pins and a stapler coming the other way](preview.jpg)](https://nihilisticiconoclast.github.io/stationery-front/)

Drag to steer, or use the mouse or the arrow keys. The soldiers fire by themselves, so the only thing you decide is what they fire at:

- **Push pins, drawing pins and bulldog clips** want to reach you.
- **Parcels** open when their number hits 0 and hold recruits or better guns. Unopened ones flatten people.
- **Sticky notes** go up as you shoot them. Walk through one to take the number, even if it's still a minus.
- **The stapler** turns up every sixth wave. Red ink shows which lane it's about to staple.

On an iPhone, Share then Add to Home Screen runs it full screen.

## What's in here

| File | What it does |
| --- | --- |
| `sim.js` | The rules, with no drawing in them. The numbers worth changing are in `TUNE`, at the top |
| `toys.js` | Every model and printed surface, built from simple shapes in code |
| `scene.js` | Draws whatever the rules say is there: camera, light, crowds, smoke |
| `sound.js` | Every noise, made on the spot rather than loaded |
| `game.js` | Steering, screens and scores |
| `index.html` | The page, its styling and its words |
| `tools/bots.js` | Simulated players, for checking the difficulty |

There's nothing to build. To run it on your own machine, open `index.html`.

## Changing the difficulty

Edit `TUNE` in `sim.js`, then see how far the simulated players get:

```
node tools/bots.js 200
```

The aim is that choosing well beats any fixed plan. With the current numbers, over 400 games each, the typical game lasts:

| Player | What it does | Typical game |
| --- | --- | --- |
| `greedy` | Always goes for the parcels and notes | 43 seconds |
| `hunter` | Always goes for the nearest enemy | 2 min 38 s |
| `human` | Picks its moments, but slowly, and gets it wrong one time in six | 2 min 47 s |
| `chooser` | Picks its moments | 3 min 58 s |

## Credits

Drawn with [three.js](https://threejs.org). Lettering is Sometype Mono, Permanent Marker, Saira Stencil One, Courier Prime and Barlow Condensed, all from Google Fonts.
