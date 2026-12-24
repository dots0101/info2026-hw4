// Independent reconstructions for the six reviews. Not student source code.
import assert from 'node:assert/strict'
const eq=assert.deepEqual
function half(x){
 let r=0
 if(x<0||(x%10===0&&x!==0))return [x,0,false]
 while(r<x){r=10*r+x%10;x=Math.floor(x/10)}
 return [x,r,x===r||x===Math.floor(r/10)]
}
for(const [n,expected] of [[1221,[12,12,true]],[12321,[12,123,true]],[12331,[12,133,false]],[21,[0,12,false]],[7,[0,7,true]]]){
 eq(half(n),expected);console.log('LC9',n,half(n))
}
function floorRoot(x){
 if(x<2)return x
 let a=1,b=Math.floor(x/2),best=1
 while(a<=b){const m=a+Math.floor((b-a)/2)
 if(m<=Math.floor(x/m)){best=m;a=m+1}else b=m-1}
 return best
}
for(const n of [0,1,8,9,10,2147483647]){
 const k=floorRoot(n);eq(k*k<=n&&(k+1)*(k+1)>n,true);console.log('LC69',n,k)
}
function spell(message,tiles){
 if(tiles.length<message.length)return 'length'
 const bag={}
 for(const c of tiles)bag[c]=(bag[c]??0)+1
 for(const c of message){bag[c]=(bag[c]??0)-1;if(bag[c]<0)return 'count'}
 return 'pass'
}
for(const [message,tiles,result] of [['a','a','pass'],['aa','a','length'],['aa','ab','count'],['aa','aa','pass'],['ab','abcdef','pass'],['acdbef','abcdef','pass']]){
 eq(spell(message,tiles),result);console.log('LC383',message,tiles,result)
}
const compact=xs=>{let l=0;for(let r=1;r<xs.length;r++)if(xs[l]!==xs[r])xs[++l]=xs[r];return [l+1,xs.slice(0,l+1)]}
const dedup=a=>[...new Set(a)]
eq(compact([-1,-1,0,0,2]),[3,[-1,0,2]])
eq(compact([2,1,2])[0],3);eq(dedup([2,1,2]),[2,1])
const batches=[[4,7],[4,9]]
eq(batches.flatMap(dedup),[4,7,4,9]);eq(dedup(batches.flat()),[4,7,9])
console.log('LC26',compact([-1,-1,0,0,2]),batches.flatMap(dedup),dedup(batches.flat()))
const diagnose=s=>{
 const stack=[],match={'(':')','[':']','{':'}'}
 for(let i=0;i<s.length;i++){
  const ch=s[i];if(match[ch])stack.push([match[ch],i])
  else if(!stack.length)return ['empty',i]
  else{const [need,from]=stack.pop();if(need!==ch)return ['mismatch',i,need,from]}
 }
 return stack.length?['left',stack.at(-1)[1]]:['ok']
}
for(const [s,result] of [[')',['empty',0]],['(]',['mismatch',1,')',0]],['(()',['left',0]],['([)]',['mismatch',2,']',1]],['{[()]}',['ok']]]){
 eq(diagnose(s),result);console.log('LC20',s,diagnose(s))
}
const earliest=(a,t)=>{
 const first=new Map()
 for(const [i,x] of a.entries()){if(first.has(t-x))return [first.get(t-x),i];if(!first.has(x))first.set(x,i)}
}
function byLeft(a,t){for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(a[i]+a[j]===t)return [i,j]}
for(const [a,t,p] of [[[3,3,8],6,[0,1]],[[3,2,4],6,[1,2]],[[-2,5],3,[0,1]]]){
 eq(earliest(a,t),p);eq(byLeft(a,t),p);console.log('LC1',a,t,p)
}
const x=[1,2,2,3]
eq(earliest(x,4),[1,2]);eq(byLeft(x,4),[0,3])
console.log('LC1 multiple pairs',x,4,byLeft(x,4),earliest(x,4))
