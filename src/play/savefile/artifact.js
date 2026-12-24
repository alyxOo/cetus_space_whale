// Inside a Claude artifact no download arrives. There its host, the page around it, hands files to the viewer and asks about every single one.
import { FILE_NAME } from './format.js';

const EXPECTED = ['saved', 'declined', 'rate_limited']; // after any other answer the host is no help any more

/** onArrival(): the host is there. It can come late or never */
export function createHost(onArrival) {
  /** @type {{ save(file: { filename: string, data: string }): Promise<{ status: string }> } | null} */
  let host = null;
  let isAsking = false;

  async function findHost() {
    try {
      host = await globalThis.claude?.use?.('downloads');
    } catch {
      return; // then it stays as it is
    }
    if (host?.save) onArrival();
    else host = null;
  }
  findHost();

  return {
    get isHere() {
      return !!host;
    },
    /**
     * Offers the viewer a file, one at a time. Right in a click or a key press the question can be left out, so nothing may be awaited before save()
     * @param {string} text
     * @param {(answer: string | undefined) => void} hear 'saved', 'declined', 'rate_limited', or anything else if it does not work here after all
     */
    async offer(text, hear) {
      if (isAsking) return;
      isAsking = true;
      let answer;
      try {
        answer = (await host.save({ filename: FILE_NAME, data: text })).status;
      } catch (error) {
        answer = error?.code;
      }
      isAsking = false;
      if (!EXPECTED.includes(answer)) host = null;
      hear(answer);
    },
  };
}
