# How the game is put together

A whale game in the browser: three.js for WebGL, plain ES modules, WebAudio for every sound, no other library.
`node build.mjs` bundles `src/` into one `index.html` in the project folder, which GitHub Pages shows, plus `sw.js` for playing offline. The planet maps stay beside it in `maps/`. They are fetched once, and again when something else is in the file.
The apps for desktop and Android carry the same page inside, see [docs/releasing.md](docs/releasing.md).

This page explains the plan of the whole. What a single module is for stands in its first line, how it is used stands in the comments above its functions, and the types in them are checked.

## Rules for the code

- English everywhere: names, comments, texts on screen. Full words for names. One module, one job. A comment says why, not what.
- A file that grows too long becomes a folder of the same name: `flight.js` puts together what stands in `flight/`. Nobody outside needs to look into the folder.
- Colours are linear light. Tone mapping happens only in `render/post.js`.
- No text on screen uses a semicolon or a long dash.
- Numbers that shape the game stand in `src/config.js`, in the data files or as named constants at the top of a module, not in the middle of the logic.
- Build a thing in a `create...()` function that returns an object with `update(dt, ...)` and `dispose()`. Nothing heavy at import time.
- Everything random comes from `core/random.js`, with a seed.

`npm run check` and `npm test` watch over most of this: at most 400 lines a file, 150 a function (`eslint.config.js`) and 170 characters a line, in shaders as well, types in comments (`jsconfig.json`), formatting, and in `test/architecture.test.mjs`
the layers below, circles between modules, exports that nobody uses, and whether every module says in its first line what it is for. `test/texts.test.mjs` reads every text on screen: no semicolon, no long dash, British spelling.

## Layers

A module may only import from its own layer or the ones above it in this list.

1. `core/`: maths, random, clock, store, and `crowd.js`: how small animals turn, follow each other and never touch
2. `data/`: plain data. `species.js`, `voyages/`, `phenomena/`, `graphics.js`, `scale.js`, and every word on screen in `texts/`. `src/config.js` belongs here too
3. `render/`: the renderer and the camera (`stage.js`), materials, shader code for everybody (`glsl.js`), baking, the passes after the picture (`post.js`), quality and graphics options
4. `world/`: worlds, stars, gas, sky, landmarks (`phenomena/`), gates, rocks, food (`swarms/`), effects of light
5. `life/`: the bodies of the animals (`anatomy/`, `fins`, `skins/`, `species/`, motion) and what they do (`groups/`, `steering/`, `calf/`, `school/`, `escorts/`, `jellyfish/`). `life.js` ties it together
6. `audio/`: the sound desk (`engine.js`), voices, sounds and the music
7. `play/`: what makes a game of it: state, input, flight, ways, feeding, autopilot, pointing, camera, rules, save file, display (`hud/`), menus. `main.js` runs the clock, `voyage.js` builds what belongs to one voyage, `rebuild.js` builds it once more in the middle of a pause, `frame.js` is the order of one frame, `workbench.js` the handle by which tests and plays hold the game

## Units and scale

One unit is 1.1 metres for everything that lives. The animals have their true sizes to each other: a humpback is 12.6 units long, a blue whale 22.5, a dolphin 2.8 (`length` in `data/species.js`, and `males` where bulls are much longer than cows). Distances on the screen are fathoms of 1.83 metres.
But whoever you are fills the picture as much as a humpback does. `spec.view` is the one number for that, 1 for the humpback and 0.19 for the dolphin: the camera and its near plane, ribbons, rings, breath, the reach of the mouth and the swarms you eat grow with it.
Shaders read it as `uSize`, and `flight.brisk` is how fast you are close to things.

The data files hold a small map of the sky. Three numbers in `data/scale.js` blow it up: `SPREAD` for all distances, `GROWTH` for the size of the worlds, `LANDMARK` for what stands between them. `data/map.js` does the work. A landmark counts in map units in a space of its own.
Neighbouring worlds are 25,000 to 110,000 units apart, in the solar system much more. Swimming speed is 40 to 110 units a second near things and grows with the free space around you, so a journey takes about half a minute, beyond Mars one to three minutes, and the planet grows all the way. `world.room(p)` is that free space.

The solar system stands as it really does on the day you play (`data/voyages/solar.js`): planets and moons in their true directions, axes with their true lean. They turn as they really do, but three times as fast (`world/bodies/spin.js`). Only distances from the Sun are drawn as their square roots, or most of the voyage would be empty.

Animals look forward along +z of their own space, up is +y, their LEFT side is +x (right is -x).

Far from the origin a 32-bit number has steps of 0.03 units and more, and whatever stands close to the eye would tremble. So shaders never use `viewMatrix * vec4(place, 1.)`. Take `modelViewMatrix` with local corners, which JavaScript works out with 64-bit numbers.
Small things that are many, such as krill, dust, sparks or jellyfish, are counted from a point near the eye, which `onBeforeRender` hands to the shader.

## Loading

The title appears as soon as the sky, the three largest worlds in view and your animal are ready. `buildVoyage()` in `play/voyage.js` does that much. `finishLoading()` then goes on behind the title, one small step at a time:
the other worlds, the landmarks, the shapes and skins of all animals, their shaders. You can swim off at any time, what is not there yet stays hidden and appears when it is ready.

- `render/appear.js`: `hideAway(thing)` and `appear(thing)`, which compiles the shaders of a thing without blocking and draws it once out of sight before it is shown
- `render/bake.js`: painting programs are kept as long as a voyage needs them, `prepareCube(code)` compiles one ahead of time
- After another voyage was chosen you swim while all of this goes on, so nothing may take long in one piece. `core/slices.js` cuts work on the processor: a generator that builds something yields again and again, and `inMoments()` lets the page breathe as soon as 4 milliseconds are used up. The ground of a world is painted one side with every picture, and a large photograph goes to the graphics card in strips (`render/strips.js`)
- A shader that is built only when something is seen for the first time stops the picture for 10 to 45 milliseconds. So whatever waits for its moment gets ready here too, in `prepare()` of the world, of its marks and of its geysers. A shader goes away with the last of its materials, so one of them has to stay. `test/plays/late.mjs` finds what still comes too late
- Shaders that paint surfaces loop to `n * uOnce`. `uOnce` is always 1. Some drivers write a loop with a known number of rounds out in full, and on an Intel laptop with Mesa one planet took four seconds because of that

## Graphics

`data/graphics.js` lists the options and the ready mixes, `render/graphics.js` knows what holds right now, `render/quality.js` follows the machine in the automatic setting. Most options work at once.
The automatic setting takes pixels away when pictures come too slowly and the card needs long for the picture itself, which `render/stopwatch.js` finds out. Whatever else keeps the card busy, such as worlds that are painted behind the title, does not count. Once there is time left the pixels are back within seconds.
`detail` changes shapes and textures, so `rebuild.js` builds the voyage again and puts your animal and your mark back into their places. `byTier(low, mid, high)` in `render/stage.js` gives a number for the detail, and has to be asked when something is built, never when a module is loaded.

## The animals

`createAnimal(species, { seed, detail, age, parent })` in `life/animal.js` returns a body with a pose (`position`, `heading`, `speed`, `lean`, `turned`) that whoever moves it sets, and `swim(dt, wish)` and `place()`, which move fins and spine and put it there.
No two of them have the same skin, and it depends only on `seed`. `life/anatomy/` builds the mesh from the drawing in `life/species/`, `fins` turns the outline of a fin into a blade with a real profile, `skins/` paints, and the vertex shader bends the body. There are three levels of detail (`anatomy/detail.js`): `high` for strong machines, `mid` for whoever is close, with a third of the triangles and hardly a difference to see, and `low` for all others.
`bendPoint` does the same once more in JavaScript, so that mouth, eyes and fin tips are where you see them.
`mouth` in a drawing says what grows in the mouth: a tongue, teeth or baleen, built by `anatomy/mouth.js`. The sieves of whale shark and manta are painted in `animal/look.js`. How far each place goes along with the jaw and with a full throat stands in `anatomy/surface.js`. What the real animals have in there is in `research/animals.md`, and `lab/food-mouths.js` shows all nine.

How they live stands as plain data in `life/social.js` (group sizes, distances, their day, how much each one swims for itself, how often they talk, where they like to live, their young) and in `life/social/pairs.js` (what the 36 pairs of species do when they meet).
All of it comes from studies, see [research/animals.md](research/animals.md).

- `groups.js` says what happens in every frame in which order. In `groups/` stands what they are (`group`, `member`, `calves`, `scene`), what they are up to (`moods`, `answering`, `meeting`, `talking`, `looking`), where the group goes (`goals`, `guiding`, `frame`),
  where each of them belongs (`shapes`, `feeding`, `company`, `neighbours`, `track`, `whims`, `touching`) and how it gets there (`swimming`, `avoiding`, `wave`: the water that you push aside carries them along). No drawing, so tests cover it
- `steering.js` turns and glides, and measures the distance between two skins with all fins. `createGhost` is an animal without a mesh, for groups far away and for tests. Groups never vanish: out of sight they swim on as ghosts
- `homes.js`: residents stay around one world, nomads swim from world to world, rest and feed there for a while
- `calf.js`: a young one and its mother. Its place is a point on a cylinder round her body (`calf/berth.js`), so it never swims through her. `mind` and `games` say what it is up to, `growing` how all of that changes with its age
- `life/family.js`: your own young over time, their birth, their bodies and what becomes of them. `kin.js`: those who are grown. `sight.js`: whether you can see a body right now, for nothing about a calf may change before your eyes
- `school.js` is how small fish live, `shoals.js` draws them and finds places for them. `escorts.js` is who rides on others, `plankton.js` the sparks in the wake
- Whoever swims with you may work for you: `groups/tasks.js` takes a group to a place and back without letting anybody swim through you, `groups/helping.js` says how they swim there, and `life/helping.js` is what the game may ask of them. Why they do it stands in `play/company.js`, see below
- `life.js` tells the rules what happened: `answer`, `join`, `leave`, `meet`, `befriend`, `calf`

## Those who swim with you

Each of the nine species helps you with one thing that it is good at in the sea. `data/helps.js` holds all numbers, `play/company.js` knows who is with you, begins by itself as soon as it is of use and they have rested, and ends it. A call of yours only brings them to it a little earlier. Each file in `play/company/` is one act:
`use()` says what there is to do right now, `isTime()` whether it is of use to you, `isPossible()` whether this sky has anything for it, `begin()`, `step()` and `end()` carry it out with what `company/tools.js` offers (find a swarm, let something shine, a sign on the display, ribbons of light). What comes of it is one small object, `company.now`: the flight, the mouth, the voice and the ice read it, and without company it is `ALONE`, which changes nothing.

In between they eat as you do, see `company/eating.js`: whoever has food of its taste before its mouth (`eats` and `also` in `data/species.js`) opens it in the manner of its kind, and now and then a group without anything else to do swims right through a swarm close by. What swims into their mouths are single animals only, `swarms/singles/guests.js`. The portions that the rules count stay yours, and another animal grows up for each one that is eaten.
What others do to a swarm stands in `world/swarms/helped.js` and wears off by itself. Your own grown young rest longer after it, so wild friends are worth having. The autopilot asks `isWanted()` whom to call and whom to get to know. `state.heard` holds the places that have answered a blue whale.
An act writes `helper.news` at the moment from which on you have something of it. `rules/company.js` makes a line of that, the first times and then only after a long while, and never over something else that is on the screen.

## Food

`eats` in `data/species.js` says what a species eats and how often it meets it. `world/swarms.js` puts swarms near worlds and in clouds, ahead of you, and counts them in portions, 64 to a swarm. From afar a portion is a light. Close by, `swarms/singles.js` draws it as a few animals
that live the way `swarms/habits.js` says. `play/feeding.js` holds one way of eating for each kind of mouth (`lunge`, `filter`, `snap`, `suction`). When there are too many animals to draw, `swarms/room.js` lets those far away or behind you shrink back into lights, portion by portion.
Nothing disappears before it is deep in the throat, and nothing here may ever stop you from steering, singing or rolling.

## Swimming

Everything that steers ends in a stick, `{ x, y, fast, rest, sing }`, and `play/flight.js` turns it into movement: always forward, near a world down is toward the ground, and faster the more free space there is. `flight/contact.js` is what the animal touches, `flight/passages.js` what it swims through.

Whoever touches the ground asks under its whole body and a little ahead, so that nose, tail and fins stay out of a wall and it is lifted before the wall is there. There are two readings of the ground, both from the painted maps, see `world/bodies/heights.js`.
`world.altitude()` is for everybody who asks for one place only: food, fish, groups, the autopilot. It comes from the coarse map, and beside a steep wall it is as high as the wall. `world.exactAltitude()` is the ground as you see it, for your animal and the camera.
Around the eye it is read back from the sharp map, a few tiles at a time. Where no tile is there it is the same as the other.

- `helm.js` decides who has the stick. Hands and fingers always win, the autopilot steps aside and goes on four seconds later, with the place in mind that you were heading for
- `input.js` only knows what is pressed. Keys and the left stick steer like an aeroplane: W dives, S climbs, the setting "invert" turns that round. A mouse never steers. Dragging turns the camera, and a click marks a place
- `pointing.js` finds what is meant by a finger or a click, also a little beside it: animals and food first, then gates, landmarks and worlds. It leads a finger there. A click hands the place to `rules/course.js`, and the autopilot swims there. On a world that is close a place on its ground is meant, or one in its sea (`pointing/depths.js`). `pin` in a goal is the exact place, the sign stands there and turns with the world. What was picked by its name in the logbook has none, and all of it is meant
- `ways.js` knows how to get somewhere: round worlds and rocks, along a height, into a swarm, beside an animal
- `autopilot.js` uses the same stick. Each thing it can do has a file: `journey` on the way, `worlds`, `landmarks` and `meetings` when it is there, `meals`, `escape` and `tricks` in between. `errand.js` holds what it is up to,
  `plans.js` picks what comes next: the story first, anything else has to be worth its detour in seconds. `temper.js` holds the habits of each species

`camera.js` picks the view, the views stand in `camera/`: `chase` behind the animal, `film` on autopilot, `free` when you turn it yourself, `stage` on the title. It glides from one to the next and swims along meanwhile, so nothing jumps.

## Worlds that answer

What a world is like for whoever comes close stands in one record, `world/bodies/record.js`: what its ground is made of (`stuff`), how high that is, how deep its sea or its clouds are, whether they let anybody in, and its shell of ice. Everybody asks there: the flight, the camera, the autopilot, plants, wild animals.
A world that sleeps is frozen hard, its clouds as well. To wake it is to open it.

There is one map of heights for everything. What the recipe paints is what you see, what you touch and what plants stand on, and below the level of a sea it goes on as the floor, in finer steps. So nothing hovers and nothing is stuck in the ground.

- **Shape.** `bodies/dome.js` is the mesh for the ground, the sea and the clouds. Its rings close up toward the eye, and only the sectors before the camera are drawn. So the camera moves first in a frame and the worlds after it, and for any other camera all of it is drawn
- **Seas.** `bodies/sea.js` tells what one can dive into: an open sea, the clouds of a giant, a hidden sea below ice. `medium.js` gives the colours, `render/water.js` and `render/fog.js` are the passes that let things sink into them, `underside.js` and `swell.js` the surface from below and its light on the floor (`seabed.js`). `flight.sea` is the world whose sea you are in, and `play/happenings/waters.js` everything that splashes
- **Ice.** `bodies/ice.js` keeps the holes in a shell, how they break, well up and freeze over. The outline of a hole and the vault below the ice are one function each (`ice/outline.js`, `ice/vault.js`), written once for the eye and once for the body, so one swims through what one sees. `flight/ceiling.js` is the ice for whoever is below it
- **Touch.** `flight/contact.js` lays the body on the ground and tells about it in `flight.touch`: how strongly, where, on what, and whether it rolls about. `play/happenings/grounds/` makes the grains, the trail and the cracks of it, `audio/sounds/ground.js` the sound. Furrows, cracks, foam and embers stay behind in `bodies/marks.js`, a small map around the eye that the ground reads
- **Songs.** `world/echo.js` sends a ring of light over the ground (`bodies/waves.js`), and every shader that can shine asks it with `songAt()`. The ears hear a few of the plants on its way (`growth/answers.js`, `audio/sounds/chimes.js`)
- **What grows.** `world/growth.js` covers the world below you: `grid.js` and `beds.js` say where something may stand, `grounds.js` what grows on which ground, `kinds.js` and `shapes/` what it looks like. `roots.js` lets the graphics card find out where every plant stands and how it bends. Nothing of this is stored, the same place always has the same plants. Whatever stands between the eye and your animal thins out (`gap.js`)
- **Geysers and volcanoes.** `data/vents.js` has the real ones, `world/vents/places.js` finds a place for the invented ones. Their steam and ash is marched through together with the gas of the nebulae (`render/plumes.js`)
- **Stars.** `world/star.js` puts together what stands in `star/`: `ground.js` and `corona.js` are what one sees of it, `loops.js` knows the loops of fire and `strands.js` draws all of them in one mesh. Its ground is touched like any other, made of `fire`, and a song makes it ring: `echo.js` asks its `answer()`, rings run over the ground (`quakeAt()` in `bodies/waves.js`), loops close by rise, and it hums back (`audio/sounds/chimes.js`). Whoever swims through a loop tears it (`flight/passages.js`) and is thrown out into space (`flight/thrown.js`, `play/happenings/stars.js`). `star/shine.js` is the light that it throws on animals from below. A star that sleeps has no loops

The autopilot plays with all of that: `autopilot/games.js`, and `temper.js` says what each species likes. Wild animals rub on the ground (`life/groups/rubbing.js`), dive and leap (`life/groups/depths.js`), and those who swim with you come along into the sea. While you are down there, food and schools of fish find their places in the sea as well (`world/sides.js`).

## Nebulae

A nebula is a landmark like the others, with a name, facts and a place in the logbook. `voyage.clouds` holds the same entries for everybody who asks for gas: the picture, the flight, the food, small animals.

All kinds come out of one formula with three reads of the noise, `render/gas.js`: two shells around a heart or a ball, a pattern of lumps, strands or threads, dust with an edge that shines, three colours. What makes a kind what it is are its numbers in `data/nebulae.js`, which go to the graphics card as a small table. So another kind costs no time and no code.
The pass takes only 14 to 36 steps through a nebula, much longer ones than a thread is wide. So each step adds up what lies between its beginning and its end instead of asking for one place, and thin shells are asked for right where the step crosses them, soft ones the less, the more it only runs along them.
What a ray sees still depends on where its first step begins. Four pixels that touch begin at four places (`STAGGER`), and the blur after it takes a quarter from each of them (`SOFT`, both in `render/post/shaders.js`), so nothing of that pattern is left.
`gasAt()` is the same formula on the processor side. `test/nebulae.test.mjs` runs the shader in Node (`test/glsl.mjs`) and compares them, so whoever changes one has to change both.

Light that is added to the picture leaves no distance there, so the dust of a nebula would hide a jellyfish right before your eyes. Small lights are made with `LAMP` instead of `GLOW` (`render/material.js`). They write down which share of a pixel is their own, less where dust lies before them, and the gas leaves that share alone (`render/lamps.js`).

## The story

Every word of it stands in `data/texts/story.js`: what is told before each voyage, what a world remembers when it wakes, and the true facts beside that, whose sources are in [research/story.md](research/story.md).
`play/tale.js` tells the beginning page by page while the game is in the mode `opening`, and has a cue for each page: the whale in the sky swims, turns to stone and goes dark (`world/constellation.js`), somebody sings, the music falls silent. It is told once for each kind of voyage, and again to whoever starts one over. On autopilot the pages turn by themselves.
What the worlds remember is said in `play/rules/waking.js`, and the logbook keeps all of it as pages (`play/menus/chapters.js`).

The great sun behind Cetus and behind every endless sky is where it goes on afterwards. `world/sun.js` draws it as a hollow ball cut into slices, `world/phenomena/great-sun.js` notices who comes through its wall, and `play/rules/sunlight.js` says what that is good for. `play/flight/limits.js` keeps a road open to it, everywhere else a current turns you round where the sky ends.

## The rules

`story.js` says which worlds a voyage is about and how much of a song each needs. `rules.js` puts together `voice`, `waking`, `arrivals`, `friendships`, `company`, `childhood`, `course`, `sunlight`, `display`, `lessons` and `progress` from its folder.
`state.js` holds what is going on, and what outlives the page: the logbook and how old your calves are.

`savefile.js` makes one small JSON file of everything in `core/store.js` and reads it back. Chrome and Edge get one file that is written again and again, other browsers a new download at a good moment, the Android app keeps one file in the downloads, and where nothing works there is a text to copy.
`check()` takes over only what the game knows, `merge()` unites it with what is here, so nobody loses anything by loading. Whoever starts a voyage over gives up what was done in it, and that counts on every device (`again` in what is saved of a voyage), unless a file from before is picked by hand. What the same game writes in another tab comes in as well, and a setting that is changed there holds here at once (`elsewhere.js`). A new setting has to be added to `CHECKS.prefs` or to `STAYS_HERE`, a test reminds you.

`host.js` is the only place that knows about the apps around the page.

## Sound

`audio.js` is safe at any time, also before the first click. Everything runs through the desk in `engine.js`, which has a part each for music, voices and effects, so each has a volume of its own. All of it is computed: `calls.js` paints what the animals say after recordings and studies,
`voices.js` sends it through the water, `music/` holds a band whose players join in as more worlds wake, and `sounds/` has one file for each topic. What oscillators cannot make, such as sand, ice and rain, is painted little by little from the first moment with sound (`sounds/shelf.js`), so that it is ready when you touch it.

## Display and menus

Only `play/hud/`, `play/menus/`, `play/page/` and `play/input/` touch the page, apart from the canvas, which `render/stage.js` holds, and the hidden link of a download (`play/savefile/download.js`). Texts stand in `data/texts/` (`[Space]` in a text becomes a key cap), the elements in `src/index.html`, the look in `src/styles/`. The display gets one plain object in every frame and never asks the game.

One screen is open at a time (`menus/screens.js`), and the trail remembers the way back. Those of the class `sheet` are pages on one leaning panel: `styles/panel.css` says how it looks and what all pages share, `styles/sizes.css` how it stands on a phone, where it comes from below. `menus/panel.js` measures what the panel leaves free, and `play/camera/room.js` moves the picture there, so that the animal swims beside every page. A few things look the same everywhere: `menus/tabs.js` for tabs, `menus/options.js` for switches, choices and faders, `.ways` for a list of things to do, where the focus lies on a plate of the sunset. `menus/sun.js` draws the sun of the pause, with one stripe for every world.

## How to add something

- **A world**: one entry in its voyage in `data/voyages/`. `surface` picks a recipe from `world/surfaces/`, `seed` and `ink` (six colours) make it its own. Only real places have `facts`. The README counts the worlds by hand. Look at it with `node test/lab.mjs lab/worlds-voyage.js only=<id>`
- **A kind of ground**: a recipe in `world/surfaces/`: `paint` gives height, slopes and a mask, `colour` turns them into a surface, `stuff` says what one touches. What grows there is a line in `world/growth/grounds.js`.
  It also wants colours for what flies up from it in `play/happenings/grounds/tones.js`, a palette in `lab/worlds-samples.js`, and with a sea or as a giant its light in `world/bodies/medium.js`. Leave `data/voyages/endless/grounds.js` alone, or every endless sky changes
- **Something new to touch**: a name in `Stuff` in `world/surfaces.js`, how it holds a body in `play/flight/contact.js`, what flies up in `play/happenings/grounds/plumes.js`, how a furrow looks in `world/bodies/marks.js`, its sound in `audio/sounds/ground.js`
- **A plant**: an entry in `world/growth/kinds.js`, a shape in `world/growth/shapes/`, and a line for every ground on which it grows
- **A geyser or a volcano**: an entry in `data/vents.js`
- **A star to swim to**: an entry with `kind: 'star'` in its voyage, with four colours, the size of its cells (`grain`) and its `loops`. Look at it with `node test/lab.mjs lab/stars.js star=<id>`
- **A game of the autopilot with a world**: its moves in `play/autopilot/games/moves.js`, or in `stars.js` beside it if it is played at a star, what it needs in `games.js`, and who likes it in `temper.js`
- **A voyage**: a file of the same shape in `data/voyages/`, a list in `data/phenomena/`, its texts in `data/texts/menus.js`, a piece of music in `audio/music/`
- **A part of the story**: its words in `data/texts/story.js`. A world that belongs to it (`main` in its voyage) wants something to remember there, and a new ground of the endless skies an answer to its first song
- **A landmark**: an entry in `data/phenomena/` and a maker for its `kind` in `world/phenomena/`
- **A nebula**: an entry in `data/phenomena/cetus.js` with `gas`, its kind. `seed` in its `look` makes another one of the same kind
- **A kind of nebula**: an entry in `data/nebulae.js` with what it is made of, what it is called and what is true about it, and its hum in `audio/sounds/nebulae.js`. Endless skies take it up by themselves. `lab/nebulae.js` shows it from far, close and inside
- **An animal**: the same id in `data/species.js`, `life/species/` (shape, skin, gait), `life/social.js` and `life/social/pairs.js` (groups, distances, moods), `life/groups/company.js`, `data/helps.js` (what it does for you), `life/steering/ghost.js` and `outline.js`,
  `audio/calls/` (voice), `audio/sounds/eating.js` and `audio/sounds/breathing.js` (size of its mouth and its breath), `play/autopilot/temper.js` (habits) and `data/texts/animals.js`
- **Another help of those who swim with you**: its numbers in `data/helps.js`, its words in `HELPS` in `data/texts/animals.js`, an act in `play/company/` with a line each in `acts` and in `WANTED` in `play/company.js`, and a shape in `life/groups/helping.js` if they swim somewhere for it. `test/company.test.mjs` measures what each of them is worth
- **A kind of food**: its habits in `world/swarms/habits.js`, its body in `world/prey.js`, its movement and skin in `world/swarms/singles/picture.js`, its name in `data/texts/swimming.js`, and somebody who `eats` it
- **A shape, a mood or a whim of a group**: an entry in `life/groups/shapes.js` (`feeding.js` when they eat), `moods.js` or `whims.js`, and its name in `life/social.js`. A test tells you if one is missing
- **A setting**: what it usually is in `usual` in `core/store.js`, a row on its page in `play/menus/` (the page Sound is `volume.js`), its words in `data/texts/menus.js`, and in `play/savefile/check.js` whether it travels with the save file (`CHECKS.prefs`) or stays on the device (`STAYS_HERE`)
- **A page of the settings**: a file in `play/menus/` that gives its rows, an entry in `settings.js`, its words in `data/texts/menus.js`
- **A graphics option**: an entry in `data/graphics.js`, its words in `data/texts/menus.js`, and whoever draws asks `graphicsNow()`
- **How it feels**: the numbers in `src/config.js`

A mistake in a shader is found by no test that runs without a browser: they read the code of a shader but cannot build it. So look at every change of one with `node test/lab.mjs`, which says so when a card refuses it.

## Trying things out

What runs without a browser needs nothing but `npm install`. The others need Playwright and Chrome, see `test/chrome.mjs`. Their pictures go to `shots/`, and all of them end with an error code when something was wrong. A play says what it expects with `check(name, ok, value)`.

- `npm test`, with the same luck every time (`test/luck.mjs`, `LUCK=7 npm test` tries another one): steering, travel times, the maps of all voyages, the real sky, the ground, the seas and the ice of worlds, what one touches and what grows there, geysers, the camera, the autopilot of every species, calves, groups and how far they keep apart, homes and nomads, schools of fish, food on its way into the mouth, sound, the gamepad, lessons, the words on screen, playing offline, the save file, and in `journeys`, `borders`, `leftovers` and `rebuild` the whole game with a stand-in for its picture, without a browser
- `node --test test/ui/*.test.mjs` presses real keys, buttons and fingers. `node test/ui/look.mjs title,feeding,logbook phone,laptop` takes pictures of single screens (scenes in `lab/ui.js`)
- `node test/lab.mjs lab/<name>.js` runs a small scene in Chrome, for example `lab/food.js me=orca food=salmon`, `lab/animals.js`, `lab/life-groups.js`. What it can show stands at its top, `lab/example.js` is a beginning
- `node test/audio-voices.mjs [folder]` writes the voices as sound files, `lab/audio-*.js` the music and sounds
- `test/loudness.test.mjs` and `test/loudness-lasting.test.mjs` measure how loud everything around you is next to the band, without a browser. A new sound needs a line in `lab/audio-list.js`, in the situation in which it is loudest. `lab/audio-loudness.js` measures the same list in Chrome
- `node test/swim.mjs orca 15` lets the autopilot swim through a sky of stand-ins for 15 minutes and tells what it did
- `node build.mjs --test`, then `node test/game.mjs test/plays/<name>.mjs [width height] [key=value]` plays the whole game with its clock in our hands: `keys` real keys and the mouse, `touch` a finger (`390 844 touch=1`), `graphics` every option, `places` the solar system in pictures,
  `surface` what an animal does with a world (`at=diphda do=dive,leap,ride`) or with a star (`voyage=solar at=sun do=ring,hoop`), `dive` seas and clouds in pictures, `signs` the signs to what a sperm whale has found, `growth` woods, reefs and songs, `cost` what all of that costs, `late` shaders that are built only while you play, `save` the save file, `menus` every page of the menus over the real picture, `flow` voyages and finale, `away` what happens while nobody looks: hidden tabs, dark screens and a lost picture, `finale` the finale from its first second, `film` and `tour` the autopilot, `pilot` what it decides and why, `everyone` all nine species, `looks` the first minute, `portrait` close pictures, `icon` the pictures for the icons and the readme, `trailer` the scenes of its moving picture, which `tools/trailer.py` joins, `profile` and `budget` what it costs
- **Did I change anything?** `node test/game.mjs test/plays/same.mjs steady=1` writes down what the game does in numbers, second by second. Do it before and after tidying up: if both say the same, it still is the same game. `test/plays/same.mjs` tells how
- `node test/release.mjs` opens the finished page the way a visitor does
- **Firefox and Safari.** With `BROWSER=firefox` or `BROWSER=webkit`, the engine of Safari, in front of them the plays, the tests of the pages and `test/release.mjs` run there. On GitHub **Actions**, **browsers**, **Run workflow** does all of it in both, or only the plays that you name, in Chrome too (`.github/workflows/browsers.yml`). At the end of its log stand the pictures
