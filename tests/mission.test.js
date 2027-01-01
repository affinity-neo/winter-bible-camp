import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './load.js';

const activity=load().schedule.find(a=>a.id==='activity-mission-explore');
const perms=(items,n=items.length)=>n===0?[[]]:items.flatMap((v,i)=>perms(items.filter((_,j)=>j!==i),n-1).map(rest=>[v,...rest]));

test('mission has two matched teams and ten uniquely solvable puzzles',()=>{
 const teams=activity.missionPuzzles.teams;
 assert.deepEqual(teams.map(t=>[t.id,t.code]),[['A','35492'],['B','82676']]);
 for(const team of teams){
  const qs=team.questions;
  assert.deepEqual(qs.map(q=>q.kind),['map','chain','safe','order','magic']);
  assert.deepEqual(qs.map(q=>q.id),[1,2,3,4,5].map(i=>team.id+'-'+i));
  const result=[];
  for(const q of qs){
   let answer;
   if(q.kind==='map'){
    const dir={'→':[0,1],'↓':[1,0],'←':[0,-1],'↑':[-1,0]},legend=Object.fromEntries(q.legend);
    let [r,c]=q.start.map(n=>n-1);
    for(const s of q.route){const [dr,dc]=dir[legend[s]];r+=dr;c+=dc;assert.ok(r>=0&&c>=0&&r<q.grid.length&&c<q.grid[r].length);}
    answer=q.grid[r][c];
   }
   if(q.kind==='chain'){
    const remaining=[...q.cards],ordered=[];let next='START';
    while(remaining.length){
     const matches=remaining.filter(c=>c[0]===next);assert.equal(matches.length,1);
     const card=matches[0];remaining.splice(remaining.indexOf(card),1);ordered.push(card);next=card[2];
    }
    assert.equal(next,'END');answer=ordered[3][1];
   }
   if(q.kind==='safe'){
    const candidates=perms([...Array(10)].map((_,i)=>String(i)),3).filter(p=>q.guesses.every(([g,same,wrong])=>{
     const exact=p.filter((n,i)=>n===g[i]).length,also=p.filter(n=>g.includes(n)).length-exact;
     return exact===same&&also===wrong;
    }));
    assert.equal(candidates.length,1);assert.equal(candidates[0].join(''),q.code);answer=Number(candidates[0][1]);
   }
   if(q.kind==='order'){
    const candidates=perms(q.cards).filter(p=>q.clues.every(c=>{
     const l=p.findIndex(x=>x.label===c.left),r=p.findIndex(x=>x.label===c.right);
     return c.kind==='between'?Math.abs(l-r)===2:l<r;
    }));
    assert.equal(candidates.length,1);answer=candidates[0][3].number;
   }
   if(q.kind==='magic'){const candidates=Array.from({length:10},(_,i)=>i).filter(i=>{const g=q.grid.map(r=>r.map(n=>n==='?'?i:n));const lines=[...g,...g[0].map((_,c)=>g.map(r=>r[c])),g.map((r,j)=>r[j]),g.map((r,j)=>r[2-j])];return new Set(lines.map(r=>r.reduce((a,b)=>a+b,0))).size===1;});assert.equal(candidates.length,1);answer=candidates[0];}
   assert.equal(answer,q.answer,q.id);result.push(answer);
  }
  assert.equal(result.join(''),team.code);
 }
});
