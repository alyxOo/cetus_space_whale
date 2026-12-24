# How the game is put together

A whale game in the browser: three.js for WebGL, plain ES modules, WebAudio for every sound, no other library.
`node build.mjs` bundles `src/` into one `index.html` in the project folder, which GitHub Pages shows, plus `sw.js` for playing offline.
The planet maps stay beside it in `maps/`.

## Rules for the code

- English everywhere: names, comments, texts on screen. Full words for names. One module, one job. A comment says why, not what.
- Colours are linear light. Tone mapping happens only in `render/post.js`.
- No text on screen uses a semicolon or a long dash.
- Numbers that shape the game stand in `src/config.js` or in the data files, not in the middle of the logic.
- Build a thing in a `create...()` function that returns an object with `update(dt, ...)` and `dispose()`. Nothing heavy at import time.
- Everything random comes from `core/random.js`, with a seed.
- Formatting: `npx prettier --write` (settings in `.prettierrc`).

## Units and scale

1 unit is 1 fathom (1.83 m). A humpback is 12.6 units long. Planets have radii of 700 to 1500 units, giants up to 3300, the Sun 5000.
Neighbouring planets are 10 000 to 30 000 units apart, everything lies within 55 000 units of the origin. Swimming speed is 40 to 110 units a second
near things and grows with the free space around you, so a journey takes about half a minute and the planet grows all the way.
Because numbers get large, animals must use `modelViewMatrix` for `gl_Position`, not `viewMatrix * modelMatrix`.
Animals look forward along +z of their own space, up is +y, their LEFT side is +x (right is -x).

## Layers (a module may only import from its own layer or the ones above it)

1. `core/` maths, random, clock, store
2. `render/` stage (renderer, scene, camera, shared uniforms, how strong the machine is), noise, glsl, material, bake, post, quality
3. `data/` plain data: species, voyages, constellation, phenomena, texts
4. `world/` gas, surfaces, bodies, rings, stone, sky, sun, world, phenomena, effects, constellation, gates, rocks, krill, prey
5. `life/` anatomy, skins, motion, animal, social, steering, groups, calf, escorts, shoals, jellyfish, plankton, life
6. `audio/` engine, synth, calls, voices, sounds, pieces, music, audio
7. `play/` state, input, flight, feeding, autopilot, camera, rules, ambience, hud, menus, main

## How to add something

- **A world**: one entry in `data/voyages.js`. `surface` picks a recipe from `world/surfaces.js`, `seed` and `ink` (six colours) make it its own.
- **A kind of ground**: a recipe in `world/surfaces.js`: `paint` gives height, slopes and a mask, `colour` turns them into a surface.
- **A voyage**: another object of the same shape in `data/voyages.js`, a list in `data/phenomena.js`, its texts in `data/texts.js`, a piece of music in `audio/pieces.js`.
- **A landmark**: an entry in `data/phenomena.js` and a maker for its `kind` in `world/phenomena/`.
- **An animal**: the same id in `data/species.js`, `life/anatomy.js` (shape), `life/skins.js`, `life/motion.js` (gait), `life/social.js` (groups, distances, moods),
  `audio/voices.js`, `play/autopilot.js` (temperament) and `data/texts.js`.
- **How it feels**: the numbers in `src/config.js`.

## Contracts between the modules

### life/animal.js

`createAnimal(speciesId, { seed, detail: 'high' | 'low', age: 'adult' | 'calf', scale = 1, parent })` returns

- `species, spec, seed, age, length, mesh, uniforms`, `girth` (half the width of the body at its widest, in units) and `depth` (half its height there)
- pose, set by whoever moves it: `position` Vector3, `heading` Quaternion (never contains lean or roll), `speed`, `lean`, `turned`, `turnedGoal`, `turnedSpeed`
- `forward, up, right` Vector3, refreshed by `axes()`
- `gape` 0..1 how far the mouth should be open (the animal eases toward it), `pouch` 0..1 how full the throat is (lunge feeders), `voice` 0..1 how strongly it is sounding, `look` Vector3 or null: a world position the eyes follow, and the head a little
- `swim(dt, { yaw, lift, fast, effort })` moves fins, spine and the roll about its own axis. yaw: nose to the left in rad/s, lift: nose up in rad/s, fast 0..1, effort -1 braking .. 1 pushing off
- `place()` writes position, heading, lean and roll to the mesh and refreshes `mouth` (world position), `blowholes` (world positions) and `tips` (four world positions: left and right side fin, left and right tail tip)
- `turnOver(halves = 1, way = 1)` rolls it: way 1 to the right, -1 to the left
- `dispose()`
  Skin patterns differ from animal to animal and depend only on `seed`. A calf is no small adult: about a third of the length, a larger head, its own colours
  (orca calves are tinged orange, narwhal calves are plain grey without a tusk, dolphin calves show pale fold lines, humpback calves are lighter).

### data/voyages.js

`VOYAGES = { cetus, solar }` and `createEndless(seed)`, all of the same shape:
`{ id, name, line, sky, sun, start: { position, lookAt }, bodies: [...], clouds: [...], homes: { speciesId: bodyId or phenomenonId }, main: [bodyId] }`.
Positions in Cetus come from `data/constellation.js` (`place(ra, dec, y)`, real sky coordinates). Phenomena stand in `data/phenomena.js`, keyed by voyage id.

### world/world.js

`createWorld(voyage, { awake: [bodyId], onProgress })` (async) returns `{ voyage, group, bodies, clouds, sun: { position, radius }, start: { position, lookAt }, room(p), nearest(p), altitude(p, body), gasAt(p), update(dt, eye), dispose() }`

- body: `{ id, name, index, position, radius, kind: 'planet' | 'giant' | 'moon' | 'star', air (linear Vector3), gloss (one line), facts: [string], main: boolean, sleeps: boolean, wake: 0..1, awake: boolean, hum: 0..1, wakeFrom: Vector3 (direction in space), highest: the highest peak in units above radius, ground(p): height of the ground under the world position p in units above radius, ring: null | { inner, outer, axis } }`.
  The rules set `wake, awake, hum, wakeFrom`, the body draws itself accordingly. `inner` and `outer` are in units.
- cloud: `{ position, radius, stretch (Vector3 of 1/x 1/y 1/z), light, shade (linear Vector3), kind: 0 cloud | 1 hollow nebula }`. At most `MAX_CLOUDS` (8). Shader code and `gasAt(clouds, p)` stand in `world/gas.js`.
- `room(p)`: free space at p, the distance to the nearest ground, but never more than about 400 inside a cloud or next to a landmark
- `altitude(p, body)`: units between p and the ground of that body

### world/phenomena.js

`createPhenomena(voyage, world)` returns `{ list: [{ id, name, position, radius, facts }], update(dt, eye, player), current(p, out), dispose() }`. `current` writes the extra velocity that a phenomenon gives a swimmer at p.

### world/krill.js, gates.js, rocks.js

- `createKrill(world, parent)`: swarms near worlds and in clouds, re-placed ahead of you. `update(dt, eye, hunter)`, `nearest(p, within)`, `setPrey('krill' | 'fish' | 'squid')`,
  `inReach` and `herded` say how much is before the mouth. The hunter is written by `play/feeding.js`
- `createGates(world, parent)`: `list`, `road(from, to)`, `cross(a, b)` gives the gate between two positions
- `createRocks(world, parent)`: `touch(p, size)`, `push(rock, direction, speed)`

### world/effects.js

`createEffects()` returns `{ ring(position, direction, from, to, seconds, colour, { width, speed, power }), sparks(count, (i) => [position, velocity, seconds, colour, size]), sonar(position, direction, range), blow(animal, strength), trails(count) => { set(i, colour, width), fill(i, position), shift(offset), step(dt, tips) }, update(dt, { eye, velocity }) }`

### life/life.js

`createLife(world, effects, audio, { phenomena } = {})` returns `{ groups, shoals, jellyfish, calf, setPlayer(player), update(dt, player), hear({ from, species, kind: 'call' | 'song' | 'click', strength }), nearest(position, range), with() => animals that travel with you, homecoming(body), on(event, handler), dispose() }`
Call `update` after your animal has moved. It reads the camera from `render/stage.js`, moves everything that lives and sets `player.look`. `phenomena` is the list of landmarks, by default the one of the voyage in `data/phenomena.js`.
Events: `answer { animal, group, exchange }`, `join { group }`, `leave { group }`, `meet { species, animal }` once per species and voyage, `befriend { species, group }` at the third answer.
`setPlayer(player)` gives the player its young: every mammal has its own calf, which stays so close that it almost touches the mother. Where exactly stands per species in `life/social.js`
(a dolphin calf at her flank, a narwhal calf at her tail, a sperm whale calf under her belly). It changes places, drinks, copies her rolls, plays a few lengths away and hurries back when she calls.
Whale sharks, hammerheads and mantas leave their young alone, so they get the company they really have: remoras, pilot fish, golden trevallies, cobias.

How it is made:

- `social.js` plain data: group sizes, distances, the day, the calves, the 36 pairs. The place to change behaviour.
- `steering.js` turning, gliding, distance between two skins. `createGhost` is an animal without a mesh, for groups far away and for tests.
- `groups.js` moods, the shapes in which they swim (`SHAPES`), the places in your company (`COMPANY`), answers, touch, eyes. No drawing, so `node --test test/` covers it.
- `calf.js` a young one and its mother. Its place is a point on a cylinder round her body, so it never swims through her.
- `escorts.js`, `shoals.js` (six kinds of fish), `jellyfish.js` (nine kinds of drifters and a siphonophore), `plankton.js` (sparks in the wake).
- `life.js` ties them to sound, light and meshes, and decides who comes by. Groups never vanish: out of sight they swim on as ghosts.

### audio/audio.js

`audio` is safe at any time, also before the first click. `start()` (from a click, touch or key, also wakes it after `sleep()`), `sleep()`, `mute(silent)`, `running`,
`now` (seconds on the clock of the sound card), `kicks` (times of the coming kick drums on that clock, take them out as they pass).

- Music: `piece('cetus' | 'solar' | 'endless', seed)`, `layers(awakeWorlds, now)` (each of the first six brings another player), `mood('drift' | 'travel' | 'near' | 'finale')`, `motif(worldIndex)`
- Place: `inCloud(on)`, `speed(unitsPerSecond)`, `near('blackhole' | 'pulsar' | 'wind' | 'ice' | 'star', closeness 0..1, pan)` in every frame while you are near, it fades by itself
- Animals: `voice(speciesId, kind, { seed, distance, pan, strength, calf, to, pod, parts, wait })` returns how many seconds it sounds. kind: `call | answer | song | click | buzz | whisper`.
  `to`: seed of the animal it speaks to (dolphins copy its whistle, orcas its call), `calf: true` for a young one, `pod`: family of an orca, `wait`: seconds until it starts. A `song` is a whole phrase.
  `prepare(speciesId, seed)` when the player becomes an animal, then `singStart(speciesId, seed)`, `singMove(pitch -1..1, strong 0..1)` in every frame, `singStop()`
- Eating: `gulp(speciesId)` lunge, `strain(speciesId)` water through the baleen, `snap(speciesId)` jaws, `suck()`, `filterRush(amount 0..1)` in every frame with an open mouth, `blip()` one krill
- Breathing and water: `blow(speciesId, { distance, pan, strength })`, `splash(strength, up)`, `roll()`, `bump()`
- Events: `gate(n in a row)`, `awake(worldIndex)`, `friend()`, `discover()`, `comet(pan)`, `pulsar(closeness)` one flash
  Checks: `node test/audio-voices.mjs [folder for wav files]`, `node test/audio-music.mjs`, `lab/audio-*.js` render to `shots/*.wav`.

## Trying things out

`node test/lab.mjs lab/<name>.js` bundles a small scene, runs it in Chrome and saves `shots/<name>-<shot>.jpg`. See `lab/example.js`.

### play/flight.js, feeding.js, autopilot.js, camera.js, rules.js

- `createFlight({ world, phenomena, gates, rocks, on })`: `take(animal)`, `put(position, lookAt)`, `step(dt, { x, y, fast, rest })`, `toward(direction)` gives the stick for a direction.
  It holds `speed, boost, yaw, lift, fast, room, near, altitude, level, up, cloud`. Speed grows with the free space, near the ground up means away from it
- `createFeeding({ krill, effects, audio, onFill })`: one method per way of feeding (`lunge, filter, snap, suction`). Rule: nothing here may ever stop the player from steering, singing or rolling
- `createPilot({...})`: `step(dt)` returns a stick with `sing`, and `taps` (call, spin, rollLeft, rollRight). `TEMPER` holds the habits of each species
- `createCamera({ world, flight })`: `update(dt, { mode, auto, singing, touch, waking, other })`, `glide(seconds)`, `jump()`, `shake(strength)`
- `createRules({...})`: song and waking, arrivals, friendships, news, lessons, what the display shows, the finale

### play/hud.js and play/menus.js, the only modules that touch the page

Texts stand in `data/texts.js` (`[Space]` in a text becomes a key cap), the look in `src/style.css`, the elements in `src/index.html`, the embedded typefaces in `src/fonts.css`.
Both read `state` and `logbook` from `play/state.js`.
`createHud()` returns

- `update(dt, view)`, every frame while playing. `view`: `{ song, songNeeded (percent, 0 for none), mouth: 'closed' | 'open' | 'full' | 'straining', singing, hearing: null | { name, wake }, companions: [{ name, species }], target: null | { name, distance (units), x, y, behind }, talk: null | { name, trust, x, y }, position, forward }`.
  `x` and `y` run from -1 to 1 on the screen, y up. With `behind` they only give the direction to turn to. `position` and `forward` feed the chart and the hints in the logbook
- `arrive(title, line)` big name of a place, lessons and markers step aside meanwhile. `say(text, seconds = 4)` one line of news, they queue up. `flash(kind)` with `krill | gate | wake | friend`, `show(on)`
- `teach(id)` may be called in every frame, ids are the keys of `texts.lessons`. It shows until `learned(id)`, which is remembered for good. `forgetLessons()` starts them again
  `createMenus(handlers)` returns `{ open, choice, show(name), hide(), progress(share, text), refresh(), setVoyage(voyage, phenomena) }`, names `loading | title | voyages | animals | logbook | settings | credits | pause | finale | lost`.
  `setVoyage` also feeds the count of worlds in the corner. Bodies need `id, name, position, radius, gloss, facts, sleeps`, phenomena `id, name, position, todo, facts`. `show('lost')` finds the reason itself.
  handlers: `start({ voyage, seed, species, auto, fresh })`, `resume()`, `restart()`, `leave()` (back to the title), `change(key, value)` for prefs, `swimAs(species)` (also on the title), `fullscreen()`, `setAuto(on)`,
  and two that may be missing: `setCourse(id)` adds "Swim there" to worlds and phenomena in the logbook, `voyages: { cetus, solar }` lets the menu count worlds of voyages that are not loaded.
  Escape, P and the arrow keys inside menus are used up by menus.js, so input.js never sees them.

### play/input.js

`createInput()` returns `{ steer: { x, y } (-1..1, x to the right, y up), fast, sing, roll (-1 left, 0, 1 right, only once it is held), device: 'mouse' | 'keys' | 'touch' | 'gamepad', idle (seconds without input), pointer, center(x, y), letGo(), takeTaps() }`

- `takeTaps()` once per frame, before the rest, also while paused: it asks the gamepad and gives `call, rollLeft, rollRight, auto, steer, pause, mute, fullscreen`. `steer` means that somebody took over from the autopilot
- `center(x, y)`: the point of the screen (0..1) that the animal swims toward, the mouse steers relative to it
- Touch buttons carry `data-hold="fast | sing | rollLeft | rollRight"`, buttons of the display `data-tap="auto | mute | pause"`

`node test/ui/look.mjs title,feeding,logbook phone,laptop` takes pictures of single screens without the game (scenes in `lab/ui.js`), `node --test test/ui/input.test.mjs` presses real keys, buttons and fingers.

## Tests

- `npm test`: steering, travel times, the autopilot of every species, calves and groups, without a browser
- `node build.mjs --test` and then `node test/game.mjs test/plays/<name>.mjs [width height] [key=value]` plays the whole game in Chrome with its clock in our hands:
  `keys` real keys, `flow` menus, voyages and finale, `film` and `tour` the autopilot, `everyone` all nine species, `looks` the first minute, `portrait` close pictures, `profile` and `budget` what it costs
- `node test/release.mjs` opens the finished page the way a visitor does
