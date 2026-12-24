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

Planets have radii of 2 000 to 5 000 units, moons from 600, giants up to 10 000, the Sun 15 000. Neighbouring planets are 25 000 to 110 000 units apart,
everything lies within 290 000 units of the origin. The data files hold a smaller map, three numbers in `data/scale.js` blow it up: `SPREAD` for all distances,
`GROWTH` for the size of the worlds, `LANDMARK` for what stands between them. A landmark counts in map units in a space of its own, and `world/phenomena.js` translates. Swimming speed is 40 to 110 units a second near things and grows with the free space
around you, so a journey takes about half a minute and the planet grows all the way. `room(p)` is that free space: worlds, clouds, landmarks and food ahead make it smaller.
Animals look forward along +z of their own space, up is +y, their LEFT side is +x (right is -x).

One unit is 1.1 metres for everything that lives. The animals have their true sizes to each other: a humpback is 12.6 units long, a blue whale 22.5, a dolphin 2.8
(`length` and `young` in `data/species.js`, `lab/animals.js` with `shots=together` puts them side by side). Distances on the screen are fathoms of 1.83 metres.
But whoever you are fills the picture as much as a humpback does. `spec.view` is the one number for that, 1 for the humpback and 0.19 for the dolphin: the camera and its near plane,
ribbons, rings, breath, the reach of the mouth and the swarms you eat grow with it. Shaders read it as `uSize`, and `flight.brisk` is how fast you are close to things.

Far from the origin a 32-bit number has steps of 0.03 units, and whatever stands close to the eye would tremble. So shaders never use `viewMatrix * vec4(place, 1.)`.
Take `modelViewMatrix` with local corners, which JavaScript works out with 64-bit numbers, or subtract the camera first: `mat3(viewMatrix) * (place - cameraPosition)`.

## Loading

The title appears as soon as the sky, the three largest worlds in view and your animal are ready. `load()` in `play/main.js` does that much.
`finishLoading()` then goes on behind the title, one small step at a time: the other worlds, the landmarks, the shapes and skins of all animals, their shaders.
You can swim off at any time, what is not there yet stays hidden and appears when it is ready.

- `render/appear.js`: `hideAway(thing)` and `appear(thing)`, which compiles the shaders of a thing without blocking and draws it once out of sight before it is shown
- `render/bake.js`: painting programs are kept as long as a voyage needs them, `prepareCube(code)` compiles one ahead of time
- Shaders that paint surfaces loop to `n * uOnce`. `uOnce` is always 1. Some drivers write a loop with a known number of rounds out in full, and on an Intel laptop with Mesa one planet took four seconds because of that.

## Layers (a module may only import from its own layer or the ones above it)

1. `core/` maths, random, clock, store, crowd (how small animals turn, follow each other and never touch)
2. `render/` stage (renderer, scene, camera, shared uniforms, how strong the machine is), noise, glsl, material, bake, appear, post, quality
3. `data/` plain data: scale, species, voyages, constellation, phenomena, texts
4. `world/` gas, surfaces, bodies, rings, stone, sky, sun, world, phenomena, effects, constellation, gates, rocks, krill, singles, prey
5. `life/` fins, anatomy, skins, motion, animal, social, steering, groups, homes, calf, escorts, school, shoals, jellyfish, plankton, life
6. `audio/` engine, synth, calls, voices, sounds, pieces, music, audio
7. `play/` state, input, flight, ways, feeding, plans, autopilot, pointing, camera, rules, ambience, savefile, hud, menus, main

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
  Skin patterns differ from animal to animal and depend only on `seed`. A calf is no small adult: about a third of the length (`spec.young`), a larger head, its own colours
  (orca calves are tinged orange, narwhal calves are plain grey without a tusk, dolphin calves show pale fold lines, humpback calves are lighter).

How it is made: `anatomy.js` holds the drawings of all bodies and builds the mesh, `fins.js` turns the outline of a fin into a blade with a real profile whose root flows out of the skin,
`skins.js` paints, `motion.js` bends body and fins in the vertex shader, and once more in JavaScript (`bendPoint`), so that mouth, eyes and fin tips are where you see them.

### data/voyages.js

`VOYAGES = { cetus, solar }` and `createEndless(seed)`, all of the same shape:
`{ id, name, line, sky, sun, start: { position, lookAt }, bodies: [...], clouds: [...], homes: { speciesId: bodyId or phenomenonId, for a nomad the list of the worlds on its way }, main: [bodyId] }`.
Whoever has no home in the data gets the world whose ground suits it best, see `life/homes.js`.
Positions in Cetus come from `data/constellation.js` (`place(ra, dec, y)`, real sky coordinates). Phenomena stand in `data/phenomena.js`, keyed by voyage id.

### world/world.js

`createWorld(voyage, { awake: [bodyId], onProgress })` (async) returns `{ voyage, group, bodies, clouds, sun: { position, radius }, start: { position, lookAt }, room(p), nearest(p), altitude(p, body), gasAt(p), update(dt, eye), dispose() }`

- body: `{ id, name, index, position, radius, kind: 'planet' | 'giant' | 'moon' | 'star', air (linear Vector3), gloss (one line), facts: [string], main: boolean, sleeps: boolean, wake: 0..1, awake: boolean, hum: 0..1, wakeFrom: Vector3 (direction in space), highest: the highest peak in units above radius, ground(p): height of the ground under the world position p in units above radius, ring: null | { inner, outer, axis } }`.
  The rules set `wake, awake, hum, wakeFrom`, the body draws itself accordingly. `inner` and `outer` are in units.
- cloud: `{ position, radius, stretch (Vector3 of 1/x 1/y 1/z), light, shade (linear Vector3), kind: 0 cloud | 1 hollow nebula }`. At most `MAX_CLOUDS` (8). Shader code and `gasAt(clouds, p)` stand in `world/gas.js`.
- `room(p)`: free space at p, the distance to the nearest ground, but never more than about 3 000 inside a cloud or 2 000 inside a landmark
- `altitude(p, body)`: units between p and the ground of that body

### world/phenomena.js

`createPhenomena(voyage, world)` returns `{ list: [{ id, name, position, radius, facts }], update(dt, eye, player), current(p, out), dispose() }`. `current` writes the extra velocity that a phenomenon gives a swimmer at p.

### world/krill.js, gates.js, rocks.js

- `createKrill(world, parent)`: swarms near worlds and in clouds, re-placed ahead of you. `update(dt, eye, hunter)`, `nearest(p, within)`, `easiest(swarm, p, forward, circle, place)` the next prey for those who hunt one by one,
  `setPrey('krill' | 'fish' | 'squid', size)` with `spec.view` as the size of the hunter. `inReach`, `herded` and `drawn` say how much is before the mouth, in the ball of a singer and on its way in.
  The rules count portions, 64 to a swarm. From afar a portion is a light, close by `singles.js` draws it as a few animals. The hunter is written by `play/feeding.js`,
  its `point`, `gate` and `throat` are counted from the mouth: left, up, ahead. Nothing disappears before it is deep in the throat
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

- `social.js` plain data: group sizes, distances, the day, how much each one swims for itself (`own`), how often they talk (`talk`), where they like to live (`habitat`), the calves, the 36 pairs. The place to change behaviour.
- `steering.js` turning, gliding, distance between two skins with all fins. `createGhost` is an animal without a mesh, for groups far away and for tests.
- `groups.js` moods, the shapes in which they swim (`SHAPES`), the places in your company (`COMPANY`), answers, touch, eyes, and how they keep clear of each other: a look ahead, a soft swerve, a gentle push as the last resort.
  No drawing, so `node --test test/` covers it.
- `homes.js` residents stay around one world, nomads swim from world to world and rest and feed there for a while.
- `calf.js` a young one and its mother. Its place is a point on a cylinder round her body, so it never swims through her.
- `school.js` how the six kinds of small fish live: every one looks at its closest neighbours, follows them, and never touches them. Pure maths. `shoals.js` draws the schools and finds places for them.
- `escorts.js` who rides on others, `jellyfish.js` (nine kinds of drifters and a siphonophore), `plankton.js` (sparks in the wake).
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
  It holds `speed, boost, yaw, lift, fast, room, near, altitude, level, up, cloud, brisk`. Speed grows with the free space, near the ground up means away from it
- `createFeeding({ krill, effects, audio, onFill })`: one method per way of feeding (`lunge, filter, snap, suction`). Rule: nothing here may ever stop the player from steering, singing or rolling
- `createWays({ world, flight, rocks, krill })`: how to get somewhere, for the autopilot and for a finger. `head(target, thing)` gives the stick that leads to a place and round the worlds in the way,
  `along(body, height, turnTo)` keeps a height above the ground and rises before hills, `paced(stick, position)` never goes faster than it can still turn into something small, `into(swarm)` feeds,
  `beside(animal)` swims along with somebody, `past(stick)` goes round rocks
- `createPlans({ world, phenomena, life, flight })`: where the autopilot goes next. The story comes first. Anything else has to be worth its detour in seconds, and more so the longer the story has waited.
  `next(onward)` picks a place, `stranger()` an animal close by that does not trust you yet, `hunter()` somebody to swim away from, `songFor(body)` tells how full a song has to be
- `createPilot({...})`: `step(dt)` returns a stick with `sing`, and `taps` (call, spin, rollLeft, rollRight). `TEMPER` holds the habits of each species.
  On the way it takes a bite that lies beside it, it comes down on the sunny side, eats until its song is long enough for the next world, talks to strangers until they trust it and lets currents carry it.
  `scene` (go, eat, look, meet, rest) tells the film in `camera.js` which shots fit
  When you steer while it is on, `takeHelm()` in `main.js` only lets it `rest()`. Four seconds after your last move `resume()` goes on with the old plan, or with the place you were heading for
- `createPointing({...})`: where a finger points. `at(x, y)` finds the thing that is meant, also a little beside it: animals and food first, then gates, landmarks and worlds.
  `goal` is what you swim to, `step(dt)` the stick that leads there: beside an animal, through a gate, into the food, down to the ground of a world. `ahead()` is what lies before your nose
- `createCamera({ world, flight })`: `update(dt, { mode, auto, singing, touch, scene, waking, other })`, `glide(seconds)`, `jump()`, `shake(strength)`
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
  handlers: `start({ voyage, seed, species, auto, fresh })`, `resume()`, `restart()`, `leave()` (back to the title), `change(key, value)` for prefs, `swimAs(species)` (also on the title), `fullscreen()`, `setAuto(on)`, `restored()` after a save file was loaded,
  and two that may be missing: `setCourse(id)` adds "Swim there" to worlds and phenomena in the logbook, `voyages: { cetus, solar }` lets the menu count worlds of voyages that are not loaded.
  Escape, P and the arrow keys inside menus are used up by menus.js, so input.js never sees them.

### play/savefile.js

Everything the game keeps stands in `core/store.js` under a few keys. `savefile.js` makes one small JSON file of it and reads it back.

- Out: Chrome and Edge get one file that is written again and again. Other browsers download a new one at a good moment (a pause, the title, the finale), only after something new and at most every two minutes.
  Inside a Claude artifact the file goes through its `downloads`. Where nothing works, the save is offered as text
- In: `check()` takes over only what the game knows, and never a word that could get on the screen. `merge()` unites it with what is here, so nobody loses anything by loading
- A new setting has to be added to `CHECKS.prefs`, a test reminds you

### play/input.js

`createInput()` returns `{ steer: { x, y } (-1..1, x to the right, y up), lead (what steers: 'mouse' | 'keys' | 'touch' | 'gamepad'), steering (hands are at it right now), takeFinger(), fast, sing, roll (-1 left, 0, 1 right, only once it is held), device, idle (seconds without input), pointer, center(x, y), letGo(), takeTaps() }`

- `takeTaps()` once per frame, before the rest, also while paused: it asks the gamepad and gives `call, rollLeft, rollRight, auto, steer, pause, mute, fullscreen`. `steer` means that somebody took over from the autopilot
- `center(x, y)`: the point of the screen (0..1) that the animal swims toward, the mouse steers relative to it
- Keys and gamepad steer like an aeroplane: W dives, S climbs. The setting "invert" turns that round for mouse, keys and gamepad
- A finger never steers like a stick. `takeFinger()` gives the place it points at (0..1), even for the shortest tap, and `play/pointing.js` swims there
- Touch buttons carry `data-hold="fast | sing | rollLeft | rollRight"`, buttons of the display `data-tap="auto | mute | pause"`

`node test/ui/look.mjs title,feeding,logbook phone,laptop` takes pictures of single screens without the game (scenes in `lab/ui.js`), `node --test test/ui/input.test.mjs` presses real keys, buttons and fingers.

## Tests

What runs without a browser needs nothing but `npm install`. The others need Playwright and Chrome, see `test/chrome.mjs`. Their pictures go to `shots/`.

- `npm test`: steering, travel times, the maps of all voyages, the autopilot of every species, calves, groups and how far they keep apart, homes and nomads, schools of fish, food on its way
  into the mouth, and the save file, without a browser. `node --test test/ui/*.test.mjs` presses real buttons, keys and fingers
  `node test/swim.mjs orca 15` lets the autopilot swim through a sky of stand-ins for 15 minutes and tells what it did
- `node build.mjs --test` and then `node test/game.mjs test/plays/<name>.mjs [width height] [key=value]` plays the whole game in Chrome with its clock in our hands:
  `keys` real keys, `touch` a finger (`390 844 touch=1`), `save` the save file, `flow` menus, voyages and finale, `finale` the last moments in pictures, `film` and `tour` the autopilot, `pilot` what it decides and why,
  `everyone` all nine species, `looks` the first minute, `portrait` close pictures, `profile` and `budget` what it costs. `page=shots/other.html` plays another build
- `node test/lab.mjs lab/life-groups.js`, `lab/food.js`, `lab/life-shoals.js` and the others show one thing at a time
- `node test/release.mjs` opens the finished page the way a visitor does
