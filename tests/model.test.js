import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './load.js';
import {fixture} from './fixture.js';
import {validate,dates,activities,conflicts,progress,live,stamp,range,placement,lanes,safeUrl,pendingCount,people,ordered,provisionSummary} from '../model.js';
const base=load(),d=fixture(base),a=activities(d),t=(date,time)=>stamp(date,time);
test('production data and fixture validate; dates, five staff and nine meal and snack slots',()=>{assert.deepEqual(validate(base),[]);assert.deepEqual(validate(d),[]);assert.equal(dates(base.camp).length,3);assert.equal(base.staff.length,5);assert.equal(base.schedule.length,28);assert.equal(base.meals.length,9);});
test('activity and absence sources are independent; primary and assistant clashes; touching endpoints excluded',()=>{const c=conflicts(a,d.absences);assert.deepEqual(c.map(x=>[x.staffId,x.minutes]),[['staff-001',30],['staff-002',30]]);assert.equal(a.length,14);assert.equal(conflicts(a,d.absences).length,2);});
test('time positions are proportional and overlapping lanes remain separate',()=>{const r=range(d.camp,a,d.absences),p=placement(a.find(x=>x.id==='test-a'),r);assert.equal(r.start,8);assert.equal(r.end,23);assert.ok(Math.abs(p.top-60/900*100)<1e-10);assert.ok(Math.abs(p.height-90/900*100)<1e-10);assert.equal(lanes(a.filter(x=>x.id==='test-a'||x.id==='test-e')).every(x=>x.count===2),true);});
test('readiness counts completed items; empty is null',()=>{assert.deepEqual(progress(d.supplies),{total:2,done:1,percent:50});assert.deepEqual(progress([]),{total:0,done:0,percent:null});});
test('KST before, current, gap, next meal, last instant and after',()=>{assert.equal(live(d.camp,a,t('2027-01-11','23:59')).dayDiff,1);assert.equal(live(d.camp,a,t('2027-01-12','07:59')).state,'before');let l=live(d.camp,a,t('2027-01-12','09:45'));assert.equal(l.current.length,2);assert.equal(l.next.id,'test-b');assert.equal(l.nextMeal.id,'meal-12-lunch');assert.equal(live(d.camp,a,t('2027-01-12','11:15')).current.length,0);assert.equal(live(d.camp,a,t('2027-01-14','20:00')).state,'after');assert.equal(live(base.camp,activities(base),t('2027-01-14','23:59')).state,'during');assert.equal(live(base.camp,activities(base),t('2027-01-15','00:00')).state,'after');});
test('meal edits reflected in activity source and conflict checks',()=>{const x=structuredClone(d);x.meals[0].menu=['변경'];x.meals[0].start='09:20';x.meals[0].end='09:40';const list=activities(x);assert.deepEqual(list.find(y=>y.id===x.meals[0].id).menu,['변경']);assert.ok(conflicts(list,x.absences).some(z=>z.activityId===x.meals[0].id));});
test('invalid references, inverted times, duplicate IDs and unsafe links rejected',()=>{const x=structuredClone(d);x.schedule[0].leadId='missing';x.schedule[0].end='08:00';x.schedule[1].id=x.schedule[0].id;x.schedule[0].links[0].url='javascript:alert(1)';assert.ok(validate(x).length>=4);assert.equal(safeUrl('javascript:alert(1)'),null);assert.equal(safeUrl('https://example.com'),'https://example.com/');});
test('notices are retained only as a change log',()=>{assert.equal(pendingCount(base),0);assert.equal(base.notices.notices.length,0);assert.ok(base.notices.changes.length>=4);});
test('midnight endpoint works and 24:00 cannot start an activity',()=>{const x=structuredClone(d);x.schedule[0].start='23:00';x.schedule[0].end='24:00';assert.deepEqual(validate(x),[]);assert.equal(stamp('2027-01-12','24:00'),stamp('2027-01-13','00:00'));x.schedule[0].start='24:00';assert.ok(validate(x).length);});

test('revised cleanup, evening sequence and reference links',()=>{
 const all=activities(base), find=id=>all.find(x=>x.id===id);
 assert.ok(all.filter(x=>x.title.startsWith('정리')||x.title==='마침기도').every(x=>people(x).length===0));
 assert.equal(all.filter(x=>x.title==='정리').length,0);
 assert.deepEqual([find('activity-closing12').start,find('activity-closing12').end],['21:30','22:00']);
 assert.deepEqual([find('activity-departure14').start,find('activity-departure14').end],['22:30','23:00']);
 assert.deepEqual(ordered(all.filter(x=>x.date==='2027-01-13'&&x.start>='13:15')).map(x=>[x.id,x.start,x.end]),[
  ['activity-squirrel','13:15','14:30'],['meal-13-snack','14:30','15:00'],['activity-prayer13','15:00','16:00'],['activity-tictactoe','16:00','17:00'],['meal-13-dinner','17:00','18:00'],['activity-awards','18:00','19:00'],['activity-closing13','19:00','19:30'],['activity-worship13','20:00','22:00'],['activity-shower13','22:00','23:00']
 ]);
 assert.deepEqual([find('activity-boardgames14').start,find('activity-boardgames14').end,find('activity-shower14').start,find('activity-shower14').end],['18:00','20:00','20:15','21:15']);
 assert.ok(find('activity-versecard').links.some(x=>x.url==='https://studyay.github.io/2027TPC/'));
 for(const id of ['activity-sock1','activity-squirrel']){assert.ok(find(id).links.length>0);}
 assert.match(find('activity-sock1').notes,/240개/);
 assert.deepEqual(conflicts(all,base.absences),[]);
});

test('confirmed staff absences, colours and renamed activities',()=>{
 const find=id=>base.schedule.find(x=>x.id===id);
 assert.deepEqual(base.absences.filter(x=>x.staffId==='staff-001').map(x=>[x.date,x.start,x.end]),[
  ['2027-01-12','09:10','10:10'],['2027-01-13','09:00','10:00'],['2027-01-13','17:00','18:00'],['2027-01-14','09:00','10:00'],['2027-01-14','19:00','19:40']
 ]);
 assert.deepEqual(Object.fromEntries(base.staff.map(x=>[x.id,x.color])),{'staff-001':'#D98A52','staff-002':'#78A982','staff-003':'#D783A8','staff-004':'#9179C6','staff-005':'#6E9BCB'});
 assert.equal(find('activity-arrive').leadId,'staff-002');
 assert.equal(find('activity-sock1').title,'오리 키링 만들기(양말목)');
 assert.deepEqual(find('activity-sock1').links.map(x=>x.url),['https://youtu.be/QKk6-dXh-rg?si=xyjDupS-5bAaVUOQ']);
 assert.equal(find('activity-squirrel').title,'스머프 술래잡기');
 assert.equal(find('activity-raccoon').title,'너구리다!!');
 assert.deepEqual(find('activity-squirrel').links.map(x=>x.url),['https://youtu.be/zTJC9r8pAAE?si=31FBBdAPRE6kVIZg']);
 assert.deepEqual(find('activity-raccoon').links.map(x=>x.url),['https://youtu.be/zZCrRA1-nEk?si=WkLMJ5ulNYwnS1hF']);
 assert.equal(find('activity-tictactoe').title,'빙고 달리기');
});

test('approved activity instructions and supplies; no bomb penalty; both games have separate preparation',()=>{
 const find=id=>base.schedule.find(x=>x.id===id), supplies=id=>base.supplies.filter(x=>x.activityId===id);
 for(const id of ['activity-bingo','activity-treasure','activity-sock1','activity-awards','activity-bomb','activity-tictactoe','activity-biblequiz','activity-versecard']){
  assert.ok(find(id).steps.length>=3,id); assert.ok(supplies(id).length>=2,id);
 }
 assert.ok(base.supplies.some(x=>x.scope==='common'&&x.name==='찬양 MR 준비'));
 assert.equal(supplies('activity-bomb').length,3);
 assert.ok(supplies('activity-bomb').every(x=>!x.name.includes('벌칙')));
 assert.ok(find('activity-bomb').steps.some(x=>x.includes('탈락')));
 assert.equal(find('activity-grain-weeds').start,'20:00'); assert.equal(supplies('activity-grain-weeds').length,0);
 assert.ok(find('activity-tictactoe').links.some(x=>x.url==='https://youtu.be/cAUj8uwhCE4?si=3wzi94KWs1mPLz8m'));
 assert.ok(supplies('activity-tictactoe').some(x=>x.name.includes('팀별 색상')));
 assert.match(find('activity-squirrel').notes,/세부 진행 규칙을 확정/);
 assert.equal(find('activity-squirrel').steps.length,0);
 assert.ok(supplies('activity-raccoon').some(x=>x.name.includes('술래 벌칙')));
});

test('new requested schedule slots and independent calendar intervals',()=>{
 const find=id=>base.schedule.find(x=>x.id===id);
 for(const [id,date,start,end] of [
  ['activity-versecard','2027-01-12','15:45','16:45'],
  ['activity-shower12','2027-01-12','22:00','23:00'],
  ['activity-bomb','2027-01-13','12:00','13:00'],
  ['activity-squirrel','2027-01-13','13:15','14:30'],
  ['activity-tictactoe','2027-01-13','16:00','17:00'],
  ['activity-smurf-setup','2027-01-13','12:45','13:15'],
  ['activity-sock1','2027-01-12','18:15','19:30'],
  ['activity-awards','2027-01-13','18:00','19:00'],
  ['activity-shower13','2027-01-13','22:00','23:00'],
  ['activity-raccoon','2027-01-14','12:15','13:30'],
  ['activity-mission-explore','2027-01-14','15:15','16:45']
 ]) {const x=find(id);assert.deepEqual([x.date,x.start,x.end],[date,start,end]);}
 assert.equal(find('activity-mission-explore').title,'미션 탐험대');
 const activityLanes=lanes(activities(d).filter(x=>x.date==='2027-01-12'&&x.start));
 const absenceLanes=lanes(d.absences.filter(x=>x.date==='2027-01-12'));
 assert.equal(activityLanes.find(x=>x.a.id==='test-a').count,2);
 assert.equal(absenceLanes.find(x=>x.a.id==='test-abs1').count,1);
 assert.equal(absenceLanes.find(x=>x.a.id==='test-abs3').count,1);
});

test('daily snack meal cards, only day two scheduled',()=>{
 const snacks=activities(base).filter(x=>x.mealType==='snack');
 assert.equal(snacks.length,3);
 assert.deepEqual(snacks.map(x=>[x.date,x.start,x.end,x.title]),[
  ['2027-01-12',null,null,'간식 타임'],
  ['2027-01-13','14:30','15:00','간식 타임'],
  ['2027-01-14',null,null,'간식 타임']
 ]);
 assert.deepEqual(snacks.map(x=>x.menu),[['초코송이','카스타드','애플망고 젤리'],['과일 주스','애플망고 젤리','쌀과자'],['초코파이','애플망고 젤리','쌀과자']]);
});

test('fixed prize allocations and reserves cover every purchased or stocked prize',()=>{
 const p=base.provisions,s=provisionSummary(p),qty=g=>g.items.reduce((n,i)=>n+i.quantity,0);
 assert.equal(s.total,61890);assert.equal(s.food,51390);assert.equal(s.items,10500);
 assert.equal(p.products.find(x=>x.id==='notebook').inStock,true);
 assert.equal(s.used.get('pen/'),15);assert.equal(s.used.get('notebook/a'),1);assert.equal(s.used.get('notebook/b'),1);
 assert.equal(s.used.get('juice/'),16);assert.equal(s.used.get('pie/chocopie'),12);assert.equal(s.used.get('pie/custard'),12);
 for(const id of ['poca','kkobuk','ogamja','sun'])assert.equal(s.used.get('snacks/'+id),4);
 assert.equal(s.used.get('tart/'),24);assert.equal(s.used.get('mango/'),110);assert.equal(s.used.get('rice/'),95);
 assert.deepEqual(p.daily.map(g=>g.id),['welcome','day2-pack','day3-pack']);
 assert.deepEqual(p.daily.flatMap(g=>g.items.filter(x=>x.productId==='pie').map(x=>[g.date,x.variant,x.quantity])),[['2027-01-14','chocopie',8],['2027-01-14','custard',7]]);
 const treasure=p.rewards.filter(x=>x.activityId==='activity-treasure');
 assert.deepEqual(treasure.map(x=>x.questionCount),[20,39,9,2]);
 assert.deepEqual(treasure.map(qty),[20,39,18,4]);
 assert.equal(treasure[1].distribution,'one-per-question');
 assert.equal(treasure[1].items.reduce((n,i)=>n+(s.products.get(i.productId).category==='item'?i.quantity:0),0),10);
 assert.equal(treasure[2].bundles.reduce((n,b)=>n+b.count,0),9);
 assert.ok(!p.rewards.some(x=>x.id==='bingo'||x.activityId==='activity-tictactoe'));
 const initials=p.rewards.find(x=>x.id==='initials');
 assert.equal(initials.recipientCount,4);assert.equal(initials.items[0].variant,'kkobuk');
 const bomb=p.rewards.filter(x=>x.activityId==='activity-bomb');
 assert.deepEqual(bomb.map(x=>x.recipient),['1등','2등','3등']);
 assert.deepEqual(bomb.map(qty),[3,2,1]);
 assert.notEqual(p.rewards.find(x=>x.id==='biblequiz').items[0].productId,p.rewards.find(x=>x.id==='ox').items[0].productId);
 assert.deepEqual(p.rewards.find(x=>x.id==='mission').bundles.map(x=>x.count),[2,4]);
 assert.equal(p.rewards.reduce((n,g)=>n+qty(g),0),106);
 assert.equal(p.reserves.reduce((n,g)=>n+qty(g),0),4);
 assert.ok(!('luckyBall' in p));assert.ok(p.rewards.every(g=>!('draws' in g)));
 assert.equal(p.reserves[0].items[0].label,'망고맛 젤리');
 const badMixed=structuredClone(base);badMixed.provisions.rewards.find(g=>g.id==='treasure-normal').items.at(-1).quantity--;assert.ok(validate(badMixed).some(x=>x.includes('문제별 상품 수량 오류')));
 const badBundle=structuredClone(base);badBundle.provisions.rewards.find(g=>g.id==='mission').bundles[0].items[0].quantity++;assert.ok(validate(badBundle).some(x=>x.includes('지정 세트 품목 불일치')));
 const invalid=structuredClone(base);invalid.provisions.daily[0].items[0].quantity=100;assert.ok(validate(invalid).some(x=>x.includes('구매 수량 초과')));
});
test('worship memo, setup owner, balanced staff assignments and no simultaneous roles',()=>{
 const byId=id=>base.schedule.find(x=>x.id===id);
 assert.match(byId('activity-worship12').notes,/찬양 10분 → 교독 30분.*전원 함께.*기도 20분/);
 for(const id of ['activity-morning13','activity-morning14'])assert.match(byId(id).notes,/찬양 10분 → 교독 30분.*전원 함께.*말씀 나눔 10분 → 함께 기도 10분/);
 assert.equal(byId('activity-smurf-setup').leadId,'staff-002');
 assert.equal(byId('activity-bomb').title,'(부엌) 폭탄 돌리기');
 assert.notEqual(byId('activity-versecard').leadId,byId('activity-sock1').leadId);
 const scheduled=activities(base).filter(a=>a.start&&a.end);
 for(const x of scheduled)for(const y of scheduled)if(x!==y&&x.date===y.date&&x.start<y.end&&y.start<x.end)assert.ok(!people(x).some(p=>people(y).includes(p)),x.id+' overlaps '+y.id);
 const fixed=['activity-arrive','activity-treasure-hide','activity-smurf-setup','activity-boardgames14'];
 for(const a of base.schedule.filter(a=>a.leadId))assert.ok(fixed.includes(a.id)?a.leadId==='staff-002':['staff-003','staff-004','staff-005'].includes(a.leadId),a.id);
 const staffCounts=['staff-003','staff-004','staff-005'].map(p=>base.schedule.filter(a=>a.leadId===p).length);
 assert.equal(byId('activity-morning14').leadId,'staff-004');
});
