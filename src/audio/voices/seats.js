// No more voices at once than the machine can take: when all seats are taken, the quietest one has to go.

/** @param {BaseAudioContext} context */
export function createSeats(context, count) {
  let taken = [];
  /**
   * asks for a seat. until: when the sound will be over, stop: called when it has to go before. Returns false if all the others are louder
   * @param {{ loud: number, until: number, stop: () => void }} sound
   */
  return (sound) => {
    taken = taken.filter((s) => s.until > context.currentTime);
    if (taken.length >= count) {
      const quietest = taken.reduce((a, b) => (b.loud < a.loud ? b : a));
      if (quietest.loud >= sound.loud) return false;
      quietest.stop();
      taken.splice(taken.indexOf(quietest), 1);
    }
    taken.push(sound);
    return true;
  };
}
