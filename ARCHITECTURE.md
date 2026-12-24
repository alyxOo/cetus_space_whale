# How the game is put together

A whale game in the browser: three.js for WebGL, plain ES modules, WebAudio for every sound, no other library.
`node build.mjs` bundles `src/` into one `dist/index.html` plus the planet maps in `dist/maps/`.

## Rules for the code
- English everywhere: names, comments, texts on screen. Full words for names. One module, one job. A comment says why, not what.
- Colours are linear light. Tone mapping happens only in `render/post.js`.
- No text on screen uses a semicolon or a long dash.
- Numbers that shape the game stand in `src/config.js` or in the data files, not in the middle of the logic.
- Build a thing in a `create...()` function that returns an object with `update(dt, ...)` and `dispose()`. Nothing heavy at import time.
- Everything random comes from `core/random.js`, with a seed.
- Formatting: `npx prettier --write` (settings in `.prettierrc`).

## Units and scale
1 unit is 1 fathom (1.83 m). A humpback is 12.6 units long. Planets have radii of 700 to 1500 units, giants up to 3300, the Sun 9000.
Neighbouring planets are 10 000 to 30 000 units apart, everything lies within 55 000 units of the origin. Swimming speed is 40 to 110 units a second
near things and grows with the free space around you, so a journey takes about half a minute and the planet grows all the way.
Because numbers get large, animals must use `modelViewMatrix` for `gl_Position`, not `viewMatrix * modelMatrix`.
Animals look forward along +z of their own space, up is +y, their LEFT side is +x (right is -x).

## Layers (a module may only import from its own layer or the ones above it)
1. `core/` maths, random, clock, store
2. `render/` stage (renderer, scene, camera, shared uniforms, device tier), noise, glsl, material, bake, post, quality
3. `data/` plain data: species, voyages, facts, texts
4. `world/` gas, surfaces, bodies, rings, sky, sun, world, phenomena, effects, routes, gates, rocks, krill
5. `life/` anatomy, skins, animal, social, groups, shoals, jellyfish
6. `audio/` engine, music, voices, sounds
7. `play/` state, input, flight, feeding, camera, autopilot, rules, hud, menus, main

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

### world/effects.js
`createEffects()` returns `{ ring(position, direction, from, to, seconds, colour, { width, speed, power }), sparks(count, (i) => [position, velocity, seconds, colour, size]), sonar(position, direction, range), blow(animal, strength), trails(count) => { set(i, colour, width), fill(i, position), shift(offset), step(dt, tips) }, update(dt, { eye, velocity }) }`

### life/life.js
`createLife(world, effects, audio)` returns `{ groups, calf, update(dt, player), setPlayer(player), hear({ from, species, kind: 'call' | 'song' | 'click', strength }), nearest(position, range), with(player) => animals that travel with you, on(event, handler), dispose() }`
`setPlayer(player)` gives the player its young: every mammal has its own calf, which stays so close that it almost touches the mother, beside her and slightly below
(echelon position, in her slipstream), changes sides, slips under her tail to drink, copies her rolls, sometimes plays a few lengths away and hurries back.
The real distances of each species stand in `life/social.js`. Whale sharks, hammerheads and mantas leave their young alone, so they get the company they really have:
remoras, pilot fish, young golden trevallies at the mouth. `calf` is the animal or null.
Events: `answer { animal, group }`, `join { group }`, `leave { group }`, `meet { species }`, `befriend { species }`.

### audio/audio.js
`audio` with `start() sleep() mute(on) layers(n, now) inCloud(on) speed(v) now kicks[]`,
`voice(speciesId, kind, { seed, distance, pan, strength })` with kind `call | answer | song | click | buzz`,
`singStart(speciesId, seed) singMove(pitch, strong) singStop()`, `gulp(speciesId) strain() snap() roll() gate(n) blip() splash(strength, up) bump() blow() awake(i) comet() pulsar()`

## Trying things out
`node test/lab.mjs lab/<name>.js` bundles a small scene, runs it in Chrome and saves `shots/<name>-<shot>.jpg`. See `lab/example.js`.

### play/hud.js and play/menus.js, the only modules that touch the page
Texts stand in `data/texts.js`, the look in `src/style.css`, the elements in `src/index.html`. Both read `state` and `logbook` from `play/state.js`.
`createHud()` returns
- `update(dt, { speed, song, songNeeded, mouth: 'closed' | 'open' | 'full' | 'straining', singing, companions: [{ name, species }], target: null | { name, distance (units), x, y (-1..1 on screen), behind }, talk: null | { name, distance, trust, x, y } })`
- `arrive(title, line)` big name of a place or a phenomenon, `say(text, seconds = 4)` one line of news, `teach(id)` shows a control hint from `texts.lessons` until `learned(id)`, `flash(kind)` with `krill | gate | wake | friend`, `show(on)`
`createMenus(handlers)` returns `{ open, show(name), hide(), progress(share, text), refresh() }`, names `loading | title | voyages | animals | logbook | pause | finale | lost`.
handlers: `start({ voyage, seed, species, auto, fresh })`, `resume()`, `restart()`, `leave()` (back to the title), `change(key, value)` for prefs, `swimAs(species)`, `fullscreen()`, `setAuto(on)`
Touch buttons carry `data-hold="fast | sing | rollLeft | rollRight"` or `data-tap="auto | pause | call"`, `play/input.js` listens to them.

### play/input.js
`createInput()` returns `{ steer: { x, y } (-1..1, x to the right, y up), fast, sing, roll (-1 left, 0, 1 right), pointer, takeTaps() => ['call', 'rollLeft', 'rollRight', 'auto', 'pause', 'mute', 'fullscreen'], idle (seconds without input), device: 'mouse' | 'keys' | 'touch' | 'gamepad' }`
