# Cetus, Space whale

**Play it here: https://alyxoo.github.io/cetus_space_whale/**

![A humpback whale before the sun](docs/title.jpg)

Swim through an outrun sky as a whale. Eat what your kind eats in the sea to fill your song, sing dark worlds awake, talk to the animals you meet and swim as one of them when they trust you. It runs in the browser on computers, tablets and phones, needs no account and can be installed from the browser menu to play offline.

## What there is to do

- **Cetus**: 20 worlds at the real positions of the stars in the constellation of the Whale, and eight invented moons. Six of the worlds tell the story, the others are there to be found.
- **Solar system**: the planets and moons where they really are today, most of them painted from photos taken by space probes. Come back in a month, and they have moved on.
- **Endless sky**: a new sky from a number. The same number always leads to the same sky, so you can share it.
- **Worlds that answer**: dive into their seas and into the clouds of giants, leap out again, rub on sand and snow, break through the ice and swim in the sea below it, let a geyser throw you up. Sing low over the ground, and woods, reefs and crystals light up and ring. A world that still sleeps is frozen hard, your song opens it.
- **Nine animals** with their own bodies, skins, voices and habits: humpback whale, blue whale, sperm whale, orca, bottlenose dolphin, narwhal, whale shark, scalloped hammerhead and reef manta ray. No two of them wear the same pattern.
- **What they eat** is what they eat in the sea: krill for the blue whale, squid for the sperm whale, salmon and herring for the orca, Arctic cod and halibut for the narwhal, plankton for the manta.
- **Good company**: animals that trust you swim along for a while, and each kind helps you with what it is good at in the sea. They do it by themselves now and then, and your call asks for it at once.
- **Your calf** grows up beside you when you are a whale or a dolphin. At first it drinks and hardly leaves you, later it plays, learns to eat by itself, and in the end it goes its own way or stays with the family, whatever its kind does. Then another one is born.
- **Autopilot**: the animal swims by itself. It plans its way, eats in time, wakes worlds, makes friends and does what its kind does in the sea. Meanwhile you can look around and tell it where to go.

![A whale and her calf between a sea world and the sun](docs/swimming.jpg)

| ![A whale over glowing woods at night](docs/woods.jpg) | ![A whale and her calf above rocks on the floor of a sea](docs/reef.jpg) |
| ------------------------------------------------------ | ------------------------------------------------------------------------ |
| Woods on Theta Ceti light up where your song passes    | The sea of Xi Ceti                                                       |

## Who helps you with what

| Animal               | Swims with you and                                                                           | True to the sea                                                       |
| -------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Humpback whale       | sings along, so worlds wake sooner with less of your song                                    | many of them sing at once in winter, and songs spread from sea to sea |
| Blue whale           | calls far out, and places that you have not found yet answer                                 | its calls can be heard 200 km away                                    |
| Sperm whale          | clicks and shows you the best food, geysers and the deep                                     | finds squid by its echo in the dark                                   |
| Orca                 | strikes your food with its tail, and it cannot flee any more. It only swims with other orcas | stuns herring with blows of its tail                                  |
| Bottlenose dolphin   | drives your food together, and every bite brings more                                        | drives fish into a ball or against a wall of others                   |
| Narwhal              | finds holes in the ice for you, and it breaks more easily                                    | lives all winter where hardly any water is open                       |
| Whale shark          | draws small life around it, and some of that is food for you                                 | is surrounded by thousands of small fish                              |
| Scalloped hammerhead | knows the currents and takes you faster through open space                                   | finds its way along the magnetic field of the Earth                   |
| Reef manta ray       | circles, and what you have left of a swarm comes together again                              | circles in a chain, and the water in it gathers plankton              |

## Controls

|                           | Keyboard and mouse                 | Touch                            | Gamepad               |
| ------------------------- | ---------------------------------- | -------------------------------- | --------------------- |
| Steer                     | W A S D, W dives and S climbs      | tap or hold where you want to go | left stick            |
| Look around               | drag with the mouse, wheel to zoom | two fingers                      | right stick           |
| Send the autopilot there  | click on it                        | tap it                           |                       |
| Camera back to its place  | C                                  | Film camera                      | press the right stick |
| Call, sing                | tap or hold Space                  | tap or hold Sing                 | tap or hold A         |
| Swim fast                 | Shift                              | Fast                             | right trigger         |
| Roll                      | Q and E, hold to keep turning      | curved arrows                    | shoulder buttons      |
| Autopilot                 | T                                  | Auto                             | Y                     |
| Pause, sound, full screen | P, M, F                            | pause button                     | Start                 |

A finger or a click catches on to what is close to it: animals, food, gates, phenomena and worlds. You can steer at any time while the autopilot is on. It steps aside and goes on four seconds after you let go.

The settings have four pages. **Controls** shows every key, **Graphics** has ready mixes from weak to strong machines and, under fine tuning, sharpness, detail, clouds, edges, glow and more. **Sound** has a volume each for music, animals and effects, and **Save file** keeps your progress. On its own the game takes what runs smoothly. You see the game beside every page, so you see at once what you change.

## Your progress

It stays on your device by itself. In the settings you can also keep it as a file: switched to automatic, Chrome and Edge write into one file of your choice, the Android app keeps one in the downloads, and other browsers save a new one when you pause after something new. Load the file on another device, and both states are united. A voyage that you have started over stays started over, unless you load a file from before by hand.

## Apps

Besides the web version there are apps for Linux, Windows, macOS and Android that hold the whole game and never go online. As soon as a version is released they are listed under [Releases](https://github.com/alyxOo/cetus_space_whale/releases). How they are made stands in [docs/releasing.md](docs/releasing.md).

## Work on it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm start        # builds and serves the game at http://localhost:8080
npm test         # steering, autopilot, animal behaviour, the sky and much more
npm run check    # style, types and common mistakes
npm run format   # tidies up the code
```

`src/` holds the sources. `npm run build` turns them into `index.html` and `sw.js`, which use the pictures in `maps/` and `icons/`. GitHub Pages shows the `main` branch, so a change is online about a minute after

```bash
npm run build
git add .
git commit -m "Describe the change"
git push
```

[ARCHITECTURE.md](ARCHITECTURE.md) explains how the parts fit together and how to add a world, an animal or a voyage. What is known about the behaviour of the animals, with sources, stands in [research/animals.md](research/animals.md), and where the facts about space come from in [research/space.md](research/space.md).

## Credits

See [CREDITS.md](CREDITS.md). In short: three.js, the typefaces Exo 2 and Mr Dafoe, and maps of planets by the Celestia community, Solar System Scope and NASA. Everything else, animals, voices, music and the worlds of Cetus, is computed by the page itself.
