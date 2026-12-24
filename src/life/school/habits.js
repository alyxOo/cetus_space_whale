// What each kind of small fish is like, in numbers: how large it is, how far it keeps from the others, how it swims and in what shape of school.
// The place to change how a school behaves. How it looks stands in life/shoals/looks.js.

/** seconds from one place of a fish to the next */
export const STEP = 1 / 30;

/**
 * size      length in units. Each one is between 0.75 and 1.25 times as long
 * wide, high   half the width and half the height with all fins and with the sweep of the tail, in body lengths. Two bodies never come closer
 * count     how many, compared with a school of sardines
 * room      usual distance between neighbours in body lengths. It decides how large a school is
 * shape     stream: a band that bends, now and then a turning ball. tower: a slowly turning ring as high as it is wide. cloud: everybody holds
 *           a spot in the current. upright: the same, but nose down
 * speed     units a second. dash: when something large comes. turn: how fast it can turn, in radians a second
 * beat      tail beats a second. pulses: it swims in jets, backward, each at its own rhythm
 * stray     how far it leaves the way of the others, as a share of its speed
 * together  how much it turns the way its neighbours do
 * sight     how far it sees, in body lengths. beside, before: the distance it likes to the side and ahead
 * push, glide      seconds of a push and of the glide after it, shortest and longest. For those that hover: of a dart, and between two moves
 * @typedef {import('../../core/crowd.js').Habit & { count: number, room: number, shape: string, stray: number, push: number[], glide: number[] }} FishHabit
 */
/** @type {Record<string, FishHabit>} */
export const HABITS = {
  sardine: {
    ...{ size: 0.39, wide: 0.16, high: 0.15, count: 1, room: 1.75, shape: 'stream' },
    ...{ speed: 6, dash: 17, turn: 4.5, beat: 3, stray: 0.2, together: 0.7, sight: 2.2, beside: 1.05, before: 1.9 },
    ...{ push: [0.2, 0.5], glide: [0.25, 1] },
  },
  lantern: {
    ...{ size: 0.26, wide: 0.16, high: 0.16, count: 0.6, room: 4, shape: 'cloud' },
    ...{ speed: 1.3, dash: 9, turn: 5, beat: 2, stray: 0.35, together: 0.1, sight: 2.4, beside: 1.6, before: 2.2 },
    ...{ push: [0.3, 0.6], glide: [1.5, 7] },
  },
  anthias: {
    ...{ size: 0.27, wide: 0.16, high: 0.225, count: 0.6, room: 2.6, shape: 'cloud' },
    ...{ speed: 1.7, dash: 10, turn: 6, beat: 2.4, stray: 0.35, together: 0.15, sight: 2.2, beside: 1.25, before: 1.8 },
    ...{ push: [0.25, 0.6], glide: [0.8, 5] },
  },
  barracuda: {
    ...{ size: 1.1, wide: 0.12, high: 0.11, count: 0.08, room: 2.6, shape: 'tower' },
    ...{ speed: 2.6, dash: 14, turn: 1.6, beat: 0.9, stray: 0.12, together: 0.5, sight: 2.6, beside: 1.4, before: 2.4 },
    ...{ push: [0.5, 1], glide: [1.5, 5] },
  },
  shrimpfish: {
    ...{ size: 0.29, wide: 0.1, high: 0.1, count: 0.2, room: 1.9, shape: 'upright' },
    ...{ speed: 0.8, dash: 7, turn: 2.2, beat: 0.8, stray: 0.5, together: 0, sight: 2, beside: 0.9, before: 1.5 },
    ...{ push: [0.5, 1.2], glide: [1, 5] },
  },
  squid: {
    ...{ size: 0.25, wide: 0.2, high: 0.1, count: 0.45, room: 3, shape: 'stream' },
    ...{ speed: 2.2, dash: 11, turn: 3, beat: 0.9, pulses: true, stray: 0.3, together: 0.35, sight: 2.8, beside: 1.6, before: 2.4 },
    ...{ push: [0.6, 1.2], glide: [0.6, 1.2] },
  },
};
