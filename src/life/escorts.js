// The company that sharks and rays really keep instead of young: small fish that hold on to them or swim along beside them. What they are like stands in
// escorts/kinds.js, who has which of them in social.js.
import * as THREE from 'three';
import { exp, TAU, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { KINDS } from './escorts/kinds.js';
import { createPicture } from './escorts/picture.js';
import { hold, takeHold } from './escorts/remoras.js';
import { joinIn, swimAlong } from './escorts/swimmers.js';
import { SOCIAL } from './social.js';
import { createOutline, trace } from './steering.js';

const SIGHT = 420; // units: farther away nobody sees so small a fish

/** One small fish. where: the part of the host that it likes, scale: of the host */
const createCompanion = (kind, where, scale, random) => ({
  kind,
  where,
  scale,
  size: kind.size * random.span(0.85, 1.15),
  tempo: random.span(0.75, 1.3),
  seed: random() * 20,
  phase: random() * 90, // of its tail beat
  moves: 1, // how strongly it beats
  until: random.span(2, 20), // seconds until it changes its place
  // where it is in the world, where its nose points, and where its back does
  ...{ place: v3(), nose: v3(), back: v3() },
  // for those that hold on: the point of the skin, the one it is swimming to, and how far it has come, 0..1
  ...{ spot: null, next: null, way: 0 },
  // for the others, seen from the host: where it is, how fast it moves, and where it wants to be
  ...{ at: v3(), v: v3(), goal: v3() },
});

/** Returns { attach(host, share), release(host), update(dt, eye, bodies), dispose() } */
export function createEscorts(parent) {
  const group = new THREE.Group();
  parent.add(group);
  const random = createRandom(815);
  const base = v3(); // the point that all places in the picture are counted from
  const pictures = new Map(Object.values(KINDS).map((kind) => [kind, createPicture(kind, base, group)]));
  const companies = new Map(); // of each host
  const outlines = new WeakMap();
  /** the outline of a body as it lies now */
  const outlineOf = (body) => {
    if (!outlines.has(body)) outlines.set(body, createOutline(body, true));
    return trace(outlines.get(body));
  };

  /** the host and everybody large who is so close that the small ones have to look out */
  function lookOut({ host, outlines: around }, bodies) {
    around.length = 0;
    around.push(outlineOf(host));
    for (const body of bodies)
      if (body !== host && body.position.distanceTo(host.position) < 0.8 * (host.length + body.length) + 3) around.push(outlineOf(body));
  }
  function swim(company, bodies, dt) {
    const { host, list, frame, undo } = company;
    frame.slerp(host.heading, 1 - exp(-dt * 6));
    undo.copy(frame).invert();
    lookOut(company, bodies);
    for (const fish of list) {
      const { kind } = fish;
      const picture = pictures.get(kind);
      if (picture.isFull()) continue;
      if (kind.holds) hold(fish, company, dt);
      else swimAlong(fish, company, dt);
      fish.phase += dt * TAU * kind.beat * fish.moves * fish.tempo;
      picture.draw(fish);
    }
  }

  return {
    /** gives an animal the company its kind has. share: 0..1 of the usual number */
    attach(host, share = 1) {
      const wanted = SOCIAL[host.species].escorts;
      if (companies.has(host) || !wanted.length) return;
      // the small ones swim in a frame that follows the heading of the host a little late. undo: back from the world into this frame
      const company = { host, list: [], frame: host.heading.clone(), undo: new THREE.Quaternion(), outlines: [], random };
      for (const { kind, where, count } of wanted)
        for (let i = Math.round(random.span(...count) * share); i--;) {
          const fish = createCompanion(KINDS[kind], where, host.mesh.scale.x, random);
          if (!fish.kind.holds) joinIn(fish, company);
          else if (!takeHold(fish, company)) continue;
          company.list.push(fish);
        }
      companies.set(host, company);
    },
    release(host) {
      companies.delete(host);
    },
    /** bodies: the large animals close to you, everybody makes room for them */
    update(dt, eye, bodies = []) {
      base.copy(eye);
      for (const picture of pictures.values()) picture.begin();
      for (const company of companies.values()) if (company.host.position.distanceTo(eye) <= SIGHT) swim(company, bodies, dt);
      for (const picture of pictures.values()) picture.send();
    },
    dispose() {
      parent.remove(group);
      for (const picture of pictures.values()) picture.dispose();
      companies.clear();
    },
  };
}
