// Runs small functions of a shader in Node, so that a test can compare them with what the processor side says. It knows floats, vectors and the few things that
// are used in such functions: declarations, assignments, if, return and calls. No loops and no matrices.

const WORDS = /\s*(?:\/\/[^\n]*\n\s*)*([A-Za-z_]\w*|(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?|[<>=!]=|&&|\|\||[-+*/]=|[-+*/<>=?:;,.(){}[\]!])/y;
const TYPES = /^(void|float|int|bool|vec[234])$/;
const BINDS = { '||': 1, '&&': 2, '==': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6 };

const list = (value) => (Array.isArray(value) ? value : [value]);
/** the same for every part of vectors, and numbers go with all of them */
const each =
  (act) =>
  (...values) => {
    const size = Math.max(...values.map((value) => list(value).length));
    const parts = Array.from({ length: size }, (_, i) => act(...values.map((value) => (Array.isArray(value) ? value[i] : value))));
    return values.some(Array.isArray) ? parts : parts[0];
  };
const vector =
  (size) =>
  (...parts) =>
    parts.length === 1 && !Array.isArray(parts[0]) ? Array(size).fill(+parts[0]) : parts.flat().map(Number).slice(0, size);
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const dot = (a, b) => list(a).reduce((sum, x, i) => sum + x * list(b)[i], 0);
const LIBRARY = {
  ...{ vec2: vector(2), vec3: vector(3), vec4: vector(4), ivec2: vector(2), int: Math.trunc, dot, length: (a) => Math.sqrt(dot(a, a)) },
  ...{
    abs: each(Math.abs),
    sqrt: each(Math.sqrt),
    max: each(Math.max),
    min: each(Math.min),
    clamp: each(clamp),
    lessThan: each((a, b) => a < b),
  },
  ...{
    mix: each((a, b, t) => a * (1 - t) + b * t),
    step: each((edge, x) => (x < edge ? 0 : 1)),
    inversesqrt: each((x) => 1 / Math.sqrt(x)),
  },
  smoothstep: each((a, b, x) => ((t) => t * t * (3 - 2 * t))(clamp((x - a) / (b - a), 0, 1))),
  $: { '+': each((a, b) => a + b), '-': each((a, b) => a - b), '*': each((a, b) => a * b), '/': each((a, b) => a / b) },
  $part: (value, names) =>
    ((parts) => (parts.length > 1 ? parts : parts[0]))([...names].map((name) => value['xyzwrgba'.indexOf(name) % 4])),
};

function translate(code) {
  const words = [];
  for (WORDS.lastIndex = 0; WORDS.lastIndex < code.trimEnd().length;) {
    const found = WORDS.exec(code);
    if (!found) throw new Error('cannot read this shader');
    words.push(found[1]);
  }
  let at = 0;
  const take = (word) => (words[at] === word ? !!++at : false);
  const need = (word) => {
    if (!take(word)) throw new Error(`${word} expected, not ${words.slice(at, at + 5).join(' ')}`);
  };
  const until = (end, separator = ',') => {
    const parts = [];
    while (!take(end)) {
      parts.push(expression());
      take(separator);
    }
    return parts;
  };
  function single() {
    if (take('-')) return `$["*"](-1,${single()})`;
    let value = words[at++];
    if (value === '(') [value] = [`(${expression()})`, need(')')];
    for (;;) {
      if (take('(')) value += `(${until(')')})`;
      else if (take('.')) value = `$part(${value},"${words[at++]}")`;
      else return value;
    }
  }
  function expression(least = 0) {
    let left = single();
    for (let word = words[at]; BINDS[word] > least; word = words[at]) {
      at++;
      const right = expression(BINDS[word]);
      left = BINDS[word] > 4 ? `$["${word}"](${left},${right})` : `(${left}${word}${right})`;
    }
    if (least || !take('?')) return left;
    const yes = expression();
    need(':');
    return `(${left}?${yes}:${expression()})`;
  }
  function assignment() {
    const name = words[at++];
    const [sign] = words[at++];
    const value = expression();
    return `${name}=${sign === '=' ? value : `$["${sign}"](${name},${value})`}`;
  }
  function statement() {
    if (take('{')) {
      let body = '';
      while (!take('}')) body += statement();
      return `{${body}}`;
    }
    if (take('if')) return `if${single()}${statement()}`;
    const isReturn = take('return');
    const isNew = !isReturn && TYPES.test(words[at]) && !!++at;
    const parts = [isReturn ? expression() : assignment()];
    while (take(',')) parts.push(assignment());
    need(';');
    return `${isReturn ? 'return ' : isNew ? 'let ' : ''}${parts.join()};`;
  }
  const names = []; // everything that is declared at the top
  let functions = '';
  while (at < words.length) {
    take('uniform');
    if (!TYPES.test(words[at++]) && words[at - 1] !== 'sampler2D') throw new Error(`${words[at - 1]} at the top`);
    const name = words[at++];
    if (take('(')) {
      const inputs = [];
      for (; !take(')'); take(',')) inputs.push(words[(at += 2) - 1]);
      functions += `world.${name}=function(${inputs})${statement()};`;
    } else for (names.push(name); !take(';');) if (!take(',')) names.push(words[at++]);
  }
  return { names, functions };
}

/** the functions of a piece of GLSL. more: what it needs besides, such as VOL. What stands at the top of it can be set in what comes back */
export function readShader(code, more = {}) {
  const { names, functions } = translate(code);
  const world = { ...LIBRARY, ...Object.fromEntries(names.map((name) => [name, 0])), ...more };
  new Function('world', `with(world){${functions}}`)(
    new Proxy(world, { has: (all, name) => name in all || name === 'world', get: (all, name) => (name === 'world' ? world : all[name]) }),
  );
  return world;
}
