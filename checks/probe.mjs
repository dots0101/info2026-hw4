// Node >= 22. Run from a CodeTrial Git checkout containing the indicated history.
// No network, no working-tree writes. Inputs come from git show at fixed commits.
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {checkAnswer}=await import(pathToFileURL(resolve('web/lib.js')).href)
const load=(rev,id)=>JSON.parse(execFileSync('git',['show',rev+':web/judges/'+id+'.json'],{encoding:'utf8'}))
const score=(judge,f)=>judge.cases.filter(t=>checkAnswer(judge,t,f(...structuredClone(t.input)))).length
const run=(n)=>process.argv.length===2||process.argv.includes(String(n))
const out=(...x)=>console.log(...x)
if(run(860)){
  function truth(n){let z=0;for(let i=5;i<=n;i+=5)for(let x=i;x%5===0;x/=5)z++;return z}
  const count=f=>n=>{let z=0;for(let p=5;p<=n;p*=5)z+=f(n/p,p);return z}
  const trim=m=>n=>{let a=1,z=0;for(let i=2;i<=n;i++){a*=i;while(a%10===0){z++;a/=10}a%=m}return z}
  const bad=[count((x,p)=>p<=25?Math.floor(x):0),count((x,p)=>p<=625?Math.floor(x):0),count((x,p)=>p===5?Math.floor(x):Math.round(x)),...[125,625,3125].map(k=>count((x,p)=>p===k?Math.round(x):Math.floor(x))),trim(1000),trim(10000)]
  for(const rev of ['d304d324','b360eaab']){
    const j=load(rev,'arrangement-count-suffix')
    const passes=bad.map(f=>score(j,f))
    const escaped=passes.filter(x=>x===j.cases.length).length
    assert.equal(score(j,truth),j.cases.length)
    assert.equal(escaped,rev==='d304d324'?8:0)
    out(860,rev,'cases',j.cases.length,'incorrect accepted',escaped,'/ 8, control',score(j,truth),'passes by mutant',passes.join(','))
  }
}
if(run(942)){
 const merge=(xs,[a,b])=>{
  const r=[]
  for(const [l,h] of [...xs,[a,b]].sort((u,v)=>u[0]-v[0])){
   if(r.length&&l<=r.at(-1)[1])r.at(-1)[1]=Math.max(r.at(-1)[1],h)
   else r.push([l,h])
  }
  return r
 }
 const slips=['inclusive','strict','point'].map(mode=>(xs,[a,b])=>{
   const first=xs.find(([l,h])=>h>=a&&(mode==='strict'?l<b:l<=b))
   if(first && (mode!=='point'||first[0]===first[1]))a=first[0]
   return merge(xs,[a,b])
 })
 for(const rev of ['80808a9b','8003272c']){
  const j=load(rev,'room-booking-busy-blocks')
  const counts=[merge,...slips].map(f=>score(j,f))
  out(942,rev,'control, inclusive, strict, point',counts.join(','),'of',j.cases.length)
  assert.deepEqual(counts,rev==='80808a9b'?[6,6,6,6]:[7,6,6,7])
 }
 const q=[[[3,3]],[1,4]]
 out('point witness',JSON.stringify(merge(...q)),JSON.stringify(slips[2](...q)))
 // A nondegenerate alternative: loses the prefix only when strictly enclosing a block.
 const wraps=(xs,[a,b])=>{const x=xs.find(([l,h])=>h>=a&&l<=b);if(x&&!(a<x[0]&&x[1]<b))return merge(xs,[a,b]);return merge(xs,[x?.[0]??a,b])}
 const w=[[[3,5]],[1,6]]
 const j=load('8003272c','room-booking-busy-blocks')
 out('strict enclosure',score(j,wraps),'of 7',JSON.stringify(merge(...w)),JSON.stringify(wraps(...w)))
 assert.equal(score(j,wraps),7)
}
if(run(1008)){
 const value={I:1,V:5,X:10,L:50,C:100,D:500,M:1000}
 const read=s=>Array.from(s).reduce((z,c,i)=>z+(value[c]<value[s[i+1]]?-1:1)*value[c],0)
 const encode=n=>['','M','MM','MMM'][Math.floor(n/1000)]+['','C','CC','CCC','CD','D','DC','DCC','DCCC','CM'][Math.floor(n/100)%10]+['','X','XX','XXX','XL','L','LX','LXX','LXXX','XC'][Math.floor(n/10)%10]+['','I','II','III','IV','V','VI','VII','VIII','IX'][n%10]
 // Positional bug: only the first subtractive pair is processed.
 function firstOnly(s){let sub=false,z=0;for(let i=0;i<s.length;i++){
  const smaller=!sub&&value[s[i]]<value[s[i+1]]
  z+=smaller?-value[s[i]]:value[s[i]]
  if(smaller)sub=true
 }return z}
 // Incorrect fast path for a run of adjacent equal symbols followed by a subtractive pair.
 const broken=n=>encode(n).replace(/^(M{2,})CD/,'$1CCCC')
 const dec=s=>/^M{2,}CD/.test(s)?read(s)+200:read(s)
 for(const rev of ['3f68f6a7','07916842']){
  const a=load(rev,'film-credits-year-stamp'),b=load(rev,'archive-volume-numbers')
  out(1008,rev,'after-MM controls',score(a,encode),score(b,read),'wrong',score(a,broken),score(b,dec),'first only',score(b,firstOnly))
 }
 // Only process the first subtractive pair when writing.
 const subtractOnce=n=>{let used=false;return encode(n).replace(/CM|CD|XC|XL|IX|IV/g,p=>{if(!used){used=true;return p}return ({CM:'DCCCC',CD:'CCCC',XC:'LXXXX',XL:'XXXX',IX:'VIIII',IV:'IIII'})[p]})}
 const a=load('07916842','film-credits-year-stamp')
 out('no second subtraction',score(a,subtractOnce),'of 7')
 const overlap=a.cases.map(t=>t.expected).filter(s=>s.includes('CD')).map(s=>[s,...['IV','IX','XL','XC','CM'].filter(p=>s.includes(p))])
 out('other pairs present with CD',JSON.stringify(overlap))
 out('adjacent hundreds witness',encode(2400),broken(2400),dec('MMCD'))
}
if(run(1102)){
 const walk=(g,r=0,c=0)=>g[r]?.[c]!==0?0:r===g.length-1&&c===g[0].length-1?1:walk(g,r+1,c)+walk(g,r,c+1)
 const slip=g=>{const dp=g[0].map((_,i)=>+(i===0))
 for(const row of g)for(let i=0;i<row.length;i++){if(row[i])dp[i]=0;else if(i)dp[i]+=dp[i-1];else if(row.length>1)dp[0]=1}
 return dp.at(-1)}
 for(const rev of ['44daa593','2a5a05f5']){
  const j=load(rev,'picking-robot-floor-plan')
  out(1102,rev,'control, width>1 reset',score(j,walk),score(j,slip),'of',j.cases.length)
  assert.equal(score(j,slip),j.cases.length)
 }
 const g=[[0,0],[1,0],[0,0]];out('two columns',walk(g),slip(g));assert.equal(slip(g),2);assert.equal(walk(g),1)
}
if(run(137)){
 const j=load('c074b197','replica-write-audit')
 const bits=(xs,k)=>{let z=0;for(let b=0;b<k;b++){let count=0;for(const x of xs)count+=x>>>b&1;z|=(count%3)<<b}return z}
 const good=xs=>bits(xs,32)
 const wrong=xs=>bits(xs,31)|(xs.some(x=>x<0)?-2147483648:0)
 const ref=xs=>xs.find(x=>xs.filter(y=>x===y).length===1)
 out('137 current fixtures',score(j,good),score(j,wrong),'of',j.cases.length)
 assert.equal(score(j,wrong),5)
 for(const xs of [[-7,5,-7,-7],[5,-7,-7,-7],[-7,-7,5,-7],[-7,-7,-7,5]]){
  assert.equal(good(xs),ref(xs));assert.notEqual(wrong(xs),5);out(JSON.stringify(xs),ref(xs),wrong(xs))
 }
}

