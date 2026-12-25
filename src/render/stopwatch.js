// How long the graphics card works on a picture. Some browsers tell it themselves. In the others one can only look after a while whether it is through.

const MOST = 4; // so many questions wait for their answer at the same time
const LOOKS = 9; // milliseconds after a picture was sent. A card that is through by then has time left
const OFTEN = 0.9; // so many of the pictures have to be through by then

/** @param {WebGL2RenderingContext} gl */
export function createStopwatch(gl) {
  const clock = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const asked = [];
  const answers = []; // milliseconds
  const looks = { all: 0, through: 0 };
  let isAsking = false;
  let fence = null; // tells when the card is through with the last picture
  const isThrough = (sign) => gl.getSyncParameter(sign, gl.SYNC_STATUS) === gl.SIGNALED;

  function lookLater(sign) {
    setTimeout(() => {
      if (sign !== fence) return; // another picture has been sent already
      looks.all++;
      if (isThrough(sign)) looks.through++;
    }, LOOKS);
  }
  function collect() {
    while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) {
      const query = asked.shift();
      if (!gl.getParameter(clock.GPU_DISJOINT_EXT)) answers.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(query);
    }
  }
  return {
    /** Call this right before a picture is drawn, */
    start() {
      const query = clock && asked.length < MOST && gl.createQuery();
      if (!query) return;
      gl.beginQuery(clock.TIME_ELAPSED_EXT, query);
      asked.push(query);
      isAsking = true;
    },
    /** and this right after it */
    stop() {
      if (isAsking) gl.endQuery(clock.TIME_ELAPSED_EXT);
      isAsking = false;
      gl.deleteSync(fence);
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!clock) lookLater(fence);
    },
    /** is the card still at it? */
    isBusy: () => !!fence && !isThrough(fence),
    /** Milliseconds that the card needed for one of the pictures since the last call, or null if nobody knows. In some browsers it only says that it was not more */
    read() {
      collect();
      const middle = answers.sort((a, b) => a - b)[answers.length >> 1];
      const isQuick = looks.all > 0 && looks.through >= looks.all * OFTEN;
      answers.length = looks.all = looks.through = 0;
      return middle ?? (isQuick ? LOOKS : null);
    },
  };
}
