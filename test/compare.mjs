// Compares two files of lab/paint-check.js: node test/compare.mjs shots/paint-before.bin shots/paint-after.bin
import fs from 'node:fs';
const read = (file) => {
  const all = fs.readFileSync(file);
  const end = all.indexOf(10);
  let at = end + 1;
  return JSON.parse(all.subarray(0, end)).map(([name, length]) => ({ name, bytes: all.subarray(at, (at += length)) }));
};
const [before, after] = process.argv.slice(2).map(read);
let worst = 0;
let alone = 0;
for (const a of [...before, ...after.filter(({ name }) => !before.some((other) => other.name === name))]) {
  const b = after.find(({ name }) => name === a.name);
  if (b?.bytes.length !== a.bytes.length || !before.includes(a)) {
    console.log(`${a.name.padEnd(28)} is only in one of them, or it has another size there`);
    alone++;
    continue;
  }
  let sum = 0;
  let far = 0;
  let spread = 0;
  for (let k = 0; k < a.bytes.length; k++) {
    const d = Math.abs(a.bytes[k] - b.bytes[k]);
    sum += d;
    if (d > 8) far++;
    spread += Math.abs(a.bytes[k] - 128);
  }
  const mean = sum / a.bytes.length;
  worst = Math.max(worst, mean);
  console.log(
    `${a.name.padEnd(28)} mean ${mean.toFixed(3)}  more than 8 off ${((far / a.bytes.length) * 100).toFixed(2)} %  painted ${(spread / a.bytes.length).toFixed(0)}`,
  );
}
console.log(`largest mean difference: ${worst.toFixed(3)} of 255${alone ? `, ${alone} samples could not be compared` : ''}`);
process.exit(alone ? 1 : 0);
