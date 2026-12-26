// What the hunter eats: each kind of food with its habits and its single animals, and which of them the next swarm is made of.
import { chance } from '../../core/random.js';
import { habitOf } from './habits.js';
import { createSingles } from './singles.js';

/**
 * @typedef {object} Food
 * @property {string} kind
 * @property {number} often  how often the hunter meets it, compared with the others
 * @property {import('./habits.js').Habit} habit  how it lives where he eats it
 * @property {ReturnType<typeof createSingles>} singles
 */

/** @param {import('./portions.js').Portions} portions */
export function createMenu(portions, parent) {
  /** every kind that was ever eaten here @type {Map<string, Food>} */
  const foods = new Map();
  /** those that he eats now @type {Food[]} */
  let list = [];
  const menu = {
    /** eats: { kind: how often }, size: of the hunter, 1 is a humpback */
    take(eats, size) {
      for (const { singles } of foods.values()) singles.clear();
      list = Object.entries(eats).map(([kind, often]) => {
        const singles = foods.get(kind)?.singles ?? createSingles(portions, parent, foods.size + 1);
        const food = { kind, often, habit: habitOf(kind, size), singles };
        singles.become(food.habit);
        foods.set(kind, food);
        return food;
      });
    },
    /** the food of a new swarm */
    pick() {
      let left = chance() * list.reduce((sum, { often }) => sum + often, 0);
      return list.find(({ often }) => (left -= often) < 0) ?? list[0];
    },
    singlesOf: (kind) => foods.get(kind).singles,
    /** Somebody beside the hunter eats, and only what it likes. Returns how many animals swim into its mouth, see singles/guests.js */
    treat(kinds, guest, bite) {
      let count = 0;
      for (const { kind, habit, singles } of list) if (kinds.includes(kind)) count += singles.wild.guests.feed(guest, bite, habit);
      return count;
    },
    update(dt, eye, hunter) {
      for (const { singles } of list) singles.update(dt, eye, hunter);
    },
    shift(way) {
      for (const { singles } of foods.values()) singles.shift(way);
    },
    dispose() {
      for (const { singles } of foods.values()) singles.dispose();
    },
  };
  return menu;
}
