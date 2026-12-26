// The way to a file on the disk only survives a reload in IndexedDB. If that fails, the file is forgotten and nothing worse happens.

const answerTo = (request) =>
  new Promise((done, fail) => {
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });
async function shelf(mode, action) {
  const opening = indexedDB.open('cetus2', 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore('files');
  const base = await answerTo(opening);
  try {
    return await answerTo(action(base.transaction('files', mode).objectStore('files')));
  } finally {
    base.close();
  }
}

/** kept: { handle, stamp }, the file as the browser gives it to a page, and the date in it */
export const remember = (kept) => shelf('readwrite', (files) => files.put(kept, 'save')).catch(() => {});
export const recall = () => shelf('readonly', (files) => files.get('save')).catch(() => null);
export const forget = () => shelf('readwrite', (files) => files.delete('save')).catch(() => {});
