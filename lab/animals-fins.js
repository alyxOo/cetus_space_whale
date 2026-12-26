// close looks at the fins, on sheets of six. options: species=, sheets=flipper,back,tail,player,moves,joint detail=low age=calf seed= skin= sun=x,y,z
// player: what you see while you swim as this animal. moves: it swims, turns and rolls. joint: the side fin as far as it goes. still=1: as it was built, without any movement
// show=G|N|c shows the normals of the shape, those with the relief of the skin, or the bare colour. zoom= comes closer. grid=1x1 only=4 draws one picture of the sheet
// glow=1 the light that only the player has, tag= a word for the names of the pictures
import { camera, canvas, done, draw, look, options, renderer, shared, THREE } from './kit.js';
import { paintCube } from '../src/render/bake.js';
import { createAnimal } from '../src/life/animal.js';
import { SPECIES_IDS } from '../src/data/species.js';
import { v3 } from '../src/core/math.js';

const names = (options.species ?? SPECIES_IDS.join()).split(',');
const sheets = (options.sheets ?? 'flipper,back,tail').split(',');
shared.uSunP.value.set(...(options.sun ?? '60000,70000,50000').split(',').map(Number));
shared.uSky.value = paintCube(
  64,
  'vec4 paint(vec3 d){return vec4(sqrt(mix(vec3(.02,.02,.09),vec3(.30,.06,.22),smoothstep(-.4,.9,d.y+.3*d.x))),1.);}',
).texture;
renderer.setClearColor(0x20203a, 1);
const sheet = document.createElement('canvas');
const [columns, rows] = (options.grid ?? '3x2').split('x').map(Number);
sheet.width = innerWidth * columns;
sheet.height = innerHeight * rows;
const pen = sheet.getContext('2d');
const box = new THREE.Box3();

for (const name of names) {
  const animal = createAnimal(name, {
    seed: +(options.seed ?? 3),
    skin: +(options.skin ?? 2048),
    detail: options.detail ?? 'high',
    age: options.age ?? 'adult',
  });
  animal.uniforms.uGlow.value = +(options.glow ?? 0);
  if (options.show) {
    const { material } = animal.mesh;
    const lit = 'SOLID(deep(o,vW));'; // how the skin ends in life/animal/look.js
    if (!material.fragmentShader.includes(lit)) throw new Error('the shader of the animals ends in another way now');
    material.fragmentShader = material.fragmentShader.replace(lit, `SOLID(${options.show === 'c' ? 'c' : options.show + '*.5+.5'});`);
  }
  const L = animal.length;
  camera.near = L * 0.002;
  const settle = (how = {}, seconds = 2) => {
    if (options.still) animal.uniforms.uWave.value[1] = 0;
    else for (let t = 0; t < seconds; t += 1 / 60) animal.swim(1 / 60, how);
    animal.axes().place();
  };
  settle();
  // where a fin is: the box around its root, middle and tip
  const spot = (points) => {
    box.setFromPoints(points);
    return { at: box.getCenter(v3()), size: box.getSize(v3()).length() };
  };
  const [left, , flukeLeft, flukeRight] = animal.tips;
  const hub = v3(...animal.uniforms.uHub.value.slice(0, 3)).multiplyScalar(animal.mesh.scale.x);
  const flipper = spot([hub, left]);
  const top = v3(0, animal.depth * 0.9, 0);
  const back = {
    at: top
      .clone()
      .setZ(-L * 0.08)
      .setY(top.y * 1.15),
    size: L * 0.2,
  };
  const tail = spot([flukeLeft, flukeRight, v3(0, (flukeLeft.y + flukeRight.y) / 2, -L * 0.42)]);
  const from =
    (thing, x, y, z, k = 1.5, up) =>
    () => {
      const d = v3(x, y, z)
        .normalize()
        .multiplyScalar((thing.size * k) / +(options.zoom ?? 1));
      look([thing.at.x + d.x, thing.at.y + d.y, thing.at.z + d.z], thing.at.toArray(), 40, up);
    };
  const at = (p, size) => ({ at: p, size });
  const VIEWS = {
    flipper: [
      from(flipper, 1, 0.15, 0.1),
      from(flipper, 0.25, 1, 0.15),
      from(flipper, 0.1, -1, 0.2),
      from(flipper, 0.35, 0.1, 1),
      from(at(hub, flipper.size), 0.8, 0.5, 0.6, 0.62),
      from(at(left, flipper.size), 0.6, 0.6, -0.2, 0.4),
    ],
    back: [
      from(back, 1, 0.05, 0),
      from(back, 0.25, 0.3, -1),
      from(back, 0.5, 0.6, 0.8),
      from(back, -0.9, 0.35, 0.3),
      from(back, 0.5, 1, -0.3, 1.1),
      from(back, 0.02, 0.05, 1),
    ],
    tail: [
      from(tail, 0.02, 1, 0.05, 1.5, [0, 0, 1]),
      from(tail, 0.25, 0.35, -1),
      from(tail, 1, 0.12, 0.05),
      from(tail, 0.6, -0.8, 0.3),
      from(tail, 0.3, 0.9, 0.6, 0.8),
      from(at(flukeLeft, tail.size), 0.5, 0.8, -0.4, 0.45),
    ],
  };
  const player = (side, lean = 0) => {
    // the numbers of play/camera.js and src/config.js
    const s = animal.spec.view;
    const back = 22 * s;
    const wide = Math.tan((28 * Math.PI) / 180) * (innerWidth / innerHeight);
    const p = [side * -back * wide * 0.3, 5.2 * s + back * 0.14 + lean, -back];
    look(p, [p[0], p[1] - 60 * 0.165, p[2] + 60], 56);
  };
  const save = async (label, cells) => {
    pen.fillRect(0, 0, sheet.width, sheet.height);
    const only = options.only?.split(',').map(Number);
    (only ? only.map((k) => cells[k]) : cells).forEach((cell, i) => {
      cell();
      draw();
      pen.drawImage(canvas, (i % columns) * innerWidth, Math.floor(i / columns) * innerHeight, innerWidth, innerHeight);
    });
    await window.saveShot(
      [name, options.age, options.detail, label, options.tag].filter(Boolean).join('-'),
      sheet.toDataURL('image/jpeg', 0.93),
    );
  };
  for (const kind of ['flipper', 'back', 'tail']) if (sheets.includes(kind)) await save(kind, VIEWS[kind]);
  if (sheets.includes('player')) {
    const go = (how, seconds, side) => () => {
      settle(how, seconds);
      player(side);
    };
    await save('player', [
      go({}, 1, 1),
      go({ fast: 0.6, effort: 0.4 }, 1.2, 1),
      go({ fast: 0.9, effort: 0.2 }, 0.75, -1),
      go({ yaw: 0.9, fast: 0.4 }, 1.2, -1),
      go({ yaw: -0.9, lift: 0.4, fast: 0.4 }, 1.2, 1),
      () => {
        animal.turnOver(1, 1);
        settle({ fast: 0.3 }, 0.9);
        player(1);
        animal.turnOver(1, -1);
      },
    ]);
    settle({}, 5);
  }
  if (sheets.includes('moves')) {
    const cells = [];
    const whole = at(v3(0, 0, -L * 0.1), L);
    for (let i = 0; i < 6; i++)
      cells.push(() => {
        if (i === 3) animal.turnOver(1, 1);
        settle({ fast: 0.7, effort: 0.6, yaw: i % 3 === 2 ? 1 : 0, lift: i % 3 === 1 ? 0.6 : 0 }, 0.35);
        from(whole, 0.8, 0.45, i % 2 ? 0.55 : -0.7, 1.15)();
      });
    await save('moves', cells);
    animal.turnOver(1, -1);
    settle({}, 5);
  }
  if (sheets.includes('joint')) {
    // raised, swept back, turned about its length, bent toward the tip
    const poses = [
      [0.9, 0, 0, 0.3],
      [-0.9, 0.1, 0, -0.3],
      [0, 0.8, 0, 0],
      [0, 0, -1.1, 0],
      [0.5, 0.1, 0.8, 0],
      [-0.6, 0.6, -1.4, -0.3],
    ];
    await save(
      'joint',
      poses.map((pose, i) => () => {
        animal.uniforms.uFin.value.splice(0, 8, ...pose, ...pose);
        const at = { at: hub.clone().add(v3(flipper.size * 0.25, 0, -flipper.size * 0.1)), size: flipper.size };
        from(at, 0.9, i % 2 ? 0.6 : 0.35, 0.8, 1.15)();
      }),
    );
  }
  console.log(
    name,
    'triangles',
    animal.triangles,
    'length',
    L.toFixed(2),
    'girth',
    animal.girth.toFixed(2),
    'depth',
    animal.depth.toFixed(2),
  );
  animal.dispose();
}
done();
