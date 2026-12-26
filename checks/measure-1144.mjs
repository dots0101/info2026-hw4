import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const { checkAnswer } = await import(pathToFileURL("web/lib.js"));
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const head = git("rev-parse", "HEAD");
const base = "0348abe5035f13ff58f7d26de9321219a2476efb";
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

// Follow-up candidates. Keep the six shipped rows intact and clone input for sort.
const ends = xs => {
  xs.sort((a,b) => a-b);
  return xs[0] !== xs[1] ? xs[0] : xs.at(-1);
};
const middle = {label:"between triplicates", input:[[-7,5,-7,8,8,-7,8]], expected:5};
const opposite = {label:"opposite values", input:[[-M,M,-M,-M]], expected:M};
const group = {any:programs.any, odd:programs.odd, ...extra, ends, full:programs.full, table:programs.table};
const baseline = JSON.stringify(next);
for (const [label,rows,want] of [
  ["six",[],["any","odd"]],
  ["middle",[middle],["any","odd","ends"]],
  ["opposite",[opposite],["any","odd","wrapped","low16","magnitude"]],
  ["both",[middle,opposite],["any","odd","wrapped","low16","magnitude","ends"]]
]) {
  const j = {...next, cases:[...next.cases,...rows]};
  const rejected = [];
  for (const [name,solve] of Object.entries(group)) {
    const outputs = j.cases.map(row => solve(...structuredClone(row.input)));
    const missing = j.cases.filter((row,i) => {
      const accepted = checkAnswer(j,row,outputs[i]);
      assert.equal(accepted,outputs[i] === row.expected);
      return !accepted;
    });
    if (missing.length) rejected.push(name);
    console.log("followup",label,name,j.cases.length-missing.length+"/"+j.cases.length,
      outputs.slice(6).map(String).join(",") || "-");
  }
  assert.deepEqual(rejected,want);
  console.log(label,"rejected",rejected.length,"of 6; controls 2/2 accepted");
}
assert.equal(JSON.stringify(next),baseline);

// Separate diagnostic. This counter was not in the original paired sample.
for (const [rev, j] of [["A", old], ["B", next]]) {
  const misses = [];
  for (const row of j.cases) {
    const result = bits(row.input[0], 31);
    const ok = checkAnswer(j, row, result);
    assert.equal(ok, result === row.expected);
    if (!ok) misses.push([row.label, result, row.expected]);
  }
  assert.deepEqual(misses, [["negative unique value", 2147483644, -4]]);
  console.log(rev, "bits 0 to 30 only", j.cases.length-1, "/", j.cases.length, JSON.stringify(misses));
}
