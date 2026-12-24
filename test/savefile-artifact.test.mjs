// Inside a Claude artifact, where the host hands out the files and asks the viewer about each of them.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { prefs, savePrefs, store } from '../src/core/store.js';
import { texts } from '../src/data/texts.js';
import { pack, unpack } from '../src/play/savefile/format.js';
import { state } from '../src/play/state.js';
import { begin, createHost, elsewhere, end, loseEverything, openPage, settle, wait, wake } from './savefile-browser.mjs';

const words = texts.save;
/** an artifact whose host is there already */
async function openArtifact() {
  const { files, downloads } = createHost();
  const { saving, page } = openPage({ frame: 'artifact', host: downloads });
  await settle();
  return { files, saving, page };
}
const owing = () => store.get('download');
beforeEach(begin);
afterEach(end);

test('an artifact swallows every download, so there it does not even try', async () => {
  const { page, saving } = openPage({ frame: 'artifact' });
  assert.equal(saving.note, words.cannot);
  wake();
  await saving.turn(true);
  saving.download();
  assert.equal(prefs.saveFile, false);
  assert.deepEqual(page.downloads, []);
  assert.deepEqual(unpack(saving.text).entries['voyage-cetus'].awake, ['mira']);
});

test('the row lights up by itself as soon as the host is there', async () => {
  const { files, downloads } = createHost();
  let arrive;
  const { page, saving } = openPage({ frame: 'artifact', host: new Promise((go) => (arrive = go)) });
  wake();
  await saving.turn(true);
  await settle();
  assert.deepEqual([saving.isStuck, saving.isOn, saving.note], [true, false, words.cannot]);
  assert.ok(saving.text);
  const { shown } = page;
  arrive(downloads);
  await settle();
  assert.equal(page.shown, shown + 1);
  assert.deepEqual([saving.isStuck, saving.isOn, saving.text, saving.news], [false, false, null, '']);
  assert.equal(saving.note, words.forgets, 'as on every other page without localStorage');
  assert.equal(files.length, 0, 'and nobody is asked anything');
});

test('a host that never comes, gives nothing or breaks leaves the text', async () => {
  const uses = [
    async () => null,
    async () => {},
    async () => ({}),
    () => new Promise(() => {}),
    () => Promise.reject(new Error('no')),
    () => {
      throw new Error('broken');
    },
    undefined,
  ];
  for (const use of uses) {
    const { saving } = openPage({ frame: 'artifact', claude: { use } });
    await settle();
    assert.deepEqual([saving.isStuck, saving.note], [true, words.cannot]);
    assert.ok(saving.text);
  }
});

test('the host does not interrupt what the row is just saying', async () => {
  let arrive;
  const { saving } = openPage({ frame: 'artifact', host: new Promise((go) => (arrive = go)) });
  await saving.load(pack(elsewhere()));
  const { note } = saving;
  arrive(createHost().downloads);
  await settle();
  assert.equal(saving.note, note);
  assert.equal(saving.isStuck, false);
});

test('the button gives the file to the host right in the click', async () => {
  const { files, saving, page } = await openArtifact();
  wake();
  const before = owing();
  saving.download();
  assert.equal(files.length, 1, 'without waiting for anything');
  assert.equal(files[0].name, 'cetus-space-whale-save.json');
  assert.deepEqual(unpack(files[0].text).entries['voyage-cetus'].awake, ['mira']);
  await settle();
  assert.deepEqual(owing(), before, 'as long as nobody has answered');
  assert.notEqual(saving.note, words.saved);
  await wait(30);
  files[0].accept();
  await settle();
  assert.equal(saving.note, words.saved);
  assert.deepEqual(owing(), { at: Date.now(), owed: false });
  assert.deepEqual(page.downloads, [], 'a link would not work there');
});

test('switched on it asks at once, and then at every pause with something new', async () => {
  const { files, saving } = await openArtifact();
  wake('mira');
  saving.turn(true);
  assert.equal(files.length, 1, 'right in the click');
  files[0].accept();
  await settle();
  assert.deepEqual([saving.isOn, prefs.saveFile, saving.note], [true, true, words.saved]);
  await wait(300);
  saving.moment();
  assert.equal(files.length, 1, 'nothing new, no question');
  wake('menkar');
  saving.moment();
  assert.equal(files.length, 2, 'right in the key press');
  assert.deepEqual(unpack(files[1].text).entries['voyage-cetus'].awake, ['mira', 'menkar']);
  files[1].accept();
  await settle();
  wake('diphda');
  await wait(119);
  saving.moment();
  assert.equal(files.length, 2, 'two minutes between two questions');
  await wait(1);
  saving.moment();
  assert.equal(files.length, 3);
});

test('whoever says no to a file that came by itself is not asked again', async () => {
  const { files, saving } = await openArtifact();
  await saving.turn(true);
  wake();
  const before = owing();
  saving.moment();
  files[0].refuse('declined');
  await settle();
  assert.deepEqual([saving.isOn, prefs.saveFile, saving.note], [false, false, words.offNow]);
  assert.deepEqual(owing(), before, 'nothing was saved, so it is still owed');
  wake('menkar');
  await wait(300);
  saving.moment();
  assert.equal(files.length, 1);
  assert.equal(saving.isStuck, false, 'the button still works');
});

test('a no to the button is only a no to this one file', async () => {
  const { files, saving } = await openArtifact();
  await saving.turn(true);
  wake();
  const before = owing();
  saving.download(new Event('click')); // as a button calls it
  files[0].refuse('declined');
  await settle();
  assert.equal(saving.note, words.notSaved);
  assert.equal(saving.isOn, true);
  assert.deepEqual(owing(), before);
  saving.moment();
  assert.equal(files.length, 2);
});

test('if it was too quick, the next good moment tries again', async () => {
  const { files, saving } = await openArtifact();
  await saving.turn(true);
  wake();
  const before = owing();
  saving.moment();
  saving.say('Something else.');
  files[0].refuse('rate_limited');
  await settle();
  assert.deepEqual([saving.isOn, saving.isStuck, saving.news], [true, false, 'Something else.']);
  assert.deepEqual(owing(), before);
  saving.moment();
  assert.equal(files.length, 2);
  files[1].accept();
  await settle();
  assert.equal(owing().owed, false);
  saving.download();
  files[2].refuse('rate_limited');
  await settle();
  assert.equal(saving.note, words.tooSoon, 'who presses the button is told');
});

test('if the host cannot do it after all, the text comes back', async () => {
  const codes = ['host_unavailable', 'unavailable', 'not_granted', 'capability_disabled', 'capability_removed', 'extension_not_enabled'];
  for (const code of [...codes, 'something_new', undefined]) {
    loseEverything();
    const { files, saving } = await openArtifact();
    await saving.turn(true);
    wake();
    const before = owing();
    saving.moment();
    files[0].refuse(code);
    await settle();
    assert.deepEqual([saving.isStuck, saving.isOn, saving.note], [true, false, words.cannot], code);
    assert.equal(prefs.saveFile, true, 'perhaps it works again at the next visit');
    assert.deepEqual(unpack(saving.text).entries['voyage-cetus'].awake, ['mira']);
    assert.deepEqual(owing(), before, code);
    await wait(300);
    saving.moment();
    saving.download();
    assert.equal(files.length, 1, 'and nobody is asked any more');
    delete state.awake;
    state.awake = new Set();
  }
});

test('a host that throws or answers nonsense does not stop anything', async () => {
  const nonsense = [
    () => {
      throw new Error('broken');
    },
    () => undefined,
    async () => null,
    async () => ({ status: 'maybe' }),
    () => Promise.reject(),
  ];
  for (const save of nonsense) {
    const { saving } = openPage({ frame: 'artifact', host: { save } });
    await settle();
    saving.download();
    await settle();
    assert.equal(saving.note, words.cannot);
  }
});

test('a wish from the last visit waits until the host is there', async () => {
  prefs.saveFile = true;
  savePrefs();
  const { files, downloads } = createHost();
  let arrive;
  const { saving } = openPage({ frame: 'artifact', host: new Promise((go) => (arrive = go)) });
  assert.equal(saving.isOn, false, 'the switch does not promise what does not work yet');
  wake();
  saving.moment();
  await settle();
  assert.equal(prefs.saveFile, true, 'but the wish is not forgotten');
  arrive(downloads);
  await settle();
  assert.equal(saving.isOn, true);
  assert.equal(files.length, 0, 'nobody is asked out of the blue');
  saving.moment();
  assert.equal(files.length, 1);
});

test('what happens while the viewer is asked is still owed afterwards', async () => {
  const { files, saving } = await openArtifact();
  await saving.turn(true);
  wake('mira');
  saving.moment();
  wake('menkar'); // the player swims on and has not answered yet
  saving.moment();
  saving.download();
  assert.equal(files.length, 1, 'one question at a time');
  files[0].accept();
  await settle();
  assert.deepEqual(owing(), { at: Date.now(), owed: true });
  await wait(120);
  saving.moment();
  assert.equal(files.length, 2);
  assert.deepEqual(unpack(files[1].text).entries['voyage-cetus'].awake, ['mira', 'menkar']);
});
