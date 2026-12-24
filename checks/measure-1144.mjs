import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const { checkAnswer } = await import(pathToFileURL("web/lib.js"));
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const head = git("rev-parse", "HEAD");
const base = "61c29a41decb741e67d632667aa01f86483a1196";
const judge = "web/judges/replica-write-audit.json";
assert.equal(git("diff", base, "--", "web/lib.js", "web/problem-pages.json"), "");
const load = rev => JSON.parse(git("show", rev + ":" + judge));
const old = load(base), next = load(head);
const added = next.cases.at(-1);
assert.equal(old.cases.length, 5);
assert.deepEqual({ ...next, cases: next.cases.slice(0,-1) }, old);
assert.deepEqual(added, { label: "negative triplicate", input: [[-7,5,-7,-7]], expected: 5 });

function bits(xs, width) {
  let n = 0;
  for (let b = 0; b < width; b++) {
    const count = xs.reduce((a,x) => a + ((x >>> b) & 1), 0);
    n |= (count % 3) << b;
  }
  return n;
}
const programs = {
  any: xs => bits(xs,31) | (xs.some(x => x < 0) ? -2147483648 : 0),
  odd: xs => bits(xs,31) | ((xs.filter(x => x < 0).length & 1) << 31),
  full: xs => bits(xs,32),
  table: xs => {
    const t = new Map();
    for (const x of xs) t.set(x, (t.get(x) || 0) + 1);
    return xs.find(x => t.get(x) === 1);
  }
};
console.log(process.version, process.platform, process.arch, new Date().toISOString());
let verdicts = 0;
console.log("A",base,"B",head);
for (const [name,solve] of Object.entries(programs)) {
  for (const [rev,j] of [["A",old],["B",next]]) {
    const failures = [];
    for (const row of j.cases) {
      const answer = solve(...row.input);
      assert.ok(Number.isInteger(answer));
      const pass = checkAnswer(j,row,answer);
      assert.equal(pass, answer === row.expected);
      if (!pass) failures.push([row.label,answer,row.expected]);
    }
    console.log(rev, name, j.cases.length-failures.length, "/", j.cases.length, JSON.stringify(failures));
    const wrong = name === "any" || name === "odd";
    assert.deepEqual(failures, j === next && wrong ? [[added.label,-2147483643,5]] : []);
    verdicts++;
  }
}
assert.equal(verdicts,8);
console.log("8 verdicts, 0 missing");
for (let i=0; i<4; ++i) {
  const xs = [-7,-7,-7];
  xs.splice(i,0,5);
  const outputs = Object.values(programs).map(f => f(xs));
  console.log("sensitivity",xs,outputs);
  assert.deepEqual(outputs,[-2147483643,-2147483643,5,5]);
}

// Exploratory: replace the sixth row in memory, keeping the first five.
const M = 2147483647;
const variant = x => ({
  ...next, cases: [...old.cases, { ...added, input: [[x,M,x,x]], expected: M }]
});
const sum32 = xs => xs.reduce((a,x) => (a+x)|0, 0);
const extra = {
  wrapped: xs => ((Math.imul(3,sum32([...new Set(xs)]))-sum32(xs))|0)/2,
  low16: xs => (bits(xs,16)<<16)>>16,
  magnitude: xs => xs.find(x => xs.filter(y => Math.abs(y)===Math.abs(x)).length===1)
};
const all = { ...programs, ...extra };
for (const [id, j, expected] of [
  ["base", old, []],
  ["shipped", next, ["any","odd"]],
  ["min", variant(-2147483648), ["any","odd","wrapped","low16"]],
  ["opposites", variant(-M), ["any","odd","wrapped","low16","magnitude"]]
]) {
  const rejected = [];
  for (const [name,solve] of Object.entries(all)) {
    const misses = [];
    for (const row of j.cases) {
      const answer = solve(...row.input);
      const pass = checkAnswer(j,row,answer);
      assert.equal(pass, answer === row.expected);
      if (!pass) misses.push([row.label, String(answer)]);
    }
    assert.deepEqual(misses.map(x => x[0]), expected.includes(name) ? [added.label] : []);
    if (misses.length) rejected.push(name);
    console.log(id,name,j.cases.length-misses.length,"/",j.cases.length,JSON.stringify(misses));
  }
  assert.deepEqual(rejected, expected);
  console.log("exploratory",id,"rejected",rejected.length,"of 5; controls 2/2 accepted");
}

// Independent exploratory set: append one in-memory row to the shipped six.
const once = xs => bits(xs,31) | ((xs.filter(x => x < 0).length === 1) << 31);
function masks(xs) {
  let ones = 0, twos = 0;
  for (const x of xs) {
    ones = (ones ^ x) & ~twos;
    twos = (twos ^ x) & ~ones;
  }
  return ones;
}
const negativePair = {label:"both negative", input:[[-7,-5,-7,-7]], expected:-5};
const seven = {...next, cases:[...next.cases,negativePair]};
for (const [name,solve] of Object.entries({...programs,once,masks})) {
  const counts = [next,seven].map(j => j.cases.filter(row =>
    checkAnswer(j,row,solve(...row.input))).length);
  const value = solve(...negativePair.input);
  const wrong = name === "odd" || name === "once";
  const first = ["any","odd"].includes(name) ? 5 : 6;
  assert.deepEqual(counts,[first,first+(wrong ? 0 : 1)]);
  assert.equal(value,wrong ? 2147483643 : -5);
  console.log("both negative",name,counts[0]+"/6",counts[1]+"/7",value);
}
