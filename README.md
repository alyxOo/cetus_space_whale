# Cetus, Space whale

**Play it here: https://alyxoo.github.io/cetus_space_whale/**

![A humpback whale before the sun](docs/title.jpg)

Swim through an outrun sky as a whale. Eat krill to fill your song, sing dark worlds awake, talk to the animals you meet and swim as one of them when they trust you. It runs in the browser on computers, tablets and phones, needs no account and can be installed from the browser menu to play offline.

## What there is to do

- **Cetus**: 28 worlds at the real positions of the stars in the constellation of the Whale. Six of them tell the story, the others are there to be found.
- **Solar system**: the real planets and moons, painted from maps of space probes.
- **Endless sky**: a new sky from a number. The same number always leads to the same sky, so you can share it.
- **Nine animals** with their own bodies, skins, voices, ways of eating and habits: humpback whale, blue whale, sperm whale, orca, bottlenose dolphin, narwhal, whale shark, scalloped hammerhead and reef manta ray. No two of them wear the same pattern.
- **Autopilot**: the animal swims by itself. It plans its way, eats in time, wakes worlds, makes friends and does what its kind does in the sea.

## Controls

|                           | Keyboard and mouse                     | Touch                            | Gamepad          |
| ------------------------- | -------------------------------------- | -------------------------------- | ---------------- |
| Steer                     | mouse or W A S D, W dives and S climbs | tap or hold where you want to go | left stick       |
| Call, sing                | tap or hold Space or the left button   | tap or hold Sing                 | tap or hold A    |
| Swim fast                 | Shift or right button                  | Fast                             | right trigger    |
| Roll                      | Q and E, hold to keep turning          | curved arrows                    | shoulder buttons |
| Autopilot                 | T                                      | wheel                            | Y                |
| Pause, sound, full screen | P, M, F                                | pause button                     | Start            |

A finger catches on to what is close to it: animals, food, gates, landmarks and worlds. You can steer at any time while the autopilot is on. It steps aside and goes on four seconds after you let go.

## Your progress

It stays in the browser by itself. In the settings you can also keep it as a file: switched to automatic, Chrome and Edge write into one file of your choice, other browsers save a new one when you pause after something new. Load the file on another device, and both states are united.

## Work on it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm start        # builds and serves the game at http://localhost:8080
npm test         # tests of steering, autopilot and animal behaviour
npm run check    # style and common mistakes
npm run format   # tidies up the code
```

`src/` holds the sources. `npm run build` turns them into `index.html`, `sw.js` and uses the pictures in `maps/` and `icons/`. GitHub Pages shows the `main` branch, so a change is online about a minute after

```bash
npm run build
git add .
git commit -m "Describe the change"
git push
```

[ARCHITECTURE.md](ARCHITECTURE.md) explains how the parts fit together and how to add a world, an animal or a voyage. What is known about the behaviour of the animals, with sources, stands in [research/animals.md](research/animals.md).

## Credits

See [CREDITS.md](CREDITS.md). In short: three.js, the typefaces Exo 2 and Mr Dafoe, and maps of planets by the Celestia community, Solar System Scope and NASA. Everything else, animals, voices, music and the worlds of Cetus, is computed by the page itself.
