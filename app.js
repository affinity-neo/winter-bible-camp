import { MEAL, dates, people, activities, timed, ordered, range, placement, lanes, safeUrl, validate, provisionSummary } from './model.js?v=20270102-fixed-prizes';

const $ = s => document.querySelector(s);
const main = $('#main'), dialog = $('#detail');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr = v => Array.isArray(v) ? v : [];
const dateLabel = d => d ? new Intl.DateTimeFormat('ko-KR', {month:'long',day:'numeric',weekday:'short',timeZone:'Asia/Seoul'}).format(new Date(d+'T12:00:00+09:00')) : '날짜 미정';
const weekday = d => new Intl.DateTimeFormat('ko-KR', {weekday:'long',timeZone:'Asia/Seoul'}).format(new Date(d+'T12:00:00+09:00'));
const dateParts = d => ({day:Number(d.slice(8)),month:Number(d.slice(5,7)),weekday:weekday(d)});
const timeLabel = a => a.start && a.end ? a.start+'–'+a.end : '시간 미정';
const minuteDuration = a => { const m = t => Number(t.slice(0,2))*60+Number(t.slice(3)); return m(a.end)-m(a.start); };
let data, acts, staffBy, actBy, days, selectedDay, visibleAbs = new Set();

const person = id => {
  const s = staffBy.get(id);
  return s ? '<span class="person"><i style="--person:'+s.color+'"></i>'+esc(s.name)+'</span>' : '';
};
const peopleLine = ids => [...new Set(arr(ids))].map(person).filter(Boolean).join(' ') || '<span class="muted">-</span>';
const color = a => a.type === 'meal' ? '#b9a477' : a.type === 'rest' ? '#a3a7ae' : staffBy.get(people(a)[0])?.color ?? '#a3a7ae';
const linkedSup = a => data.supplies.filter(s => s.scope === 'activity' && s.activityId === a.id);
const route = () => ['schedule','meals','supplies'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'schedule';
const eventPosition = (p,lane,count) => 'top:calc('+p.top+'% + 2px);height:calc('+p.height+'% - 4px);left:calc('+lane/count*100+'% + 3px);width:calc('+100/count+'% - 6px)';
function render() {
  document.querySelectorAll('#nav a').forEach(a => a.setAttribute('aria-current', String(a.dataset.route === route())));
  main.innerHTML = route() === 'schedule' ? schedulePage() : route() === 'meals' ? mealsPage() : suppliesPage();
  if (route() === 'schedule') drawAbsences();
}

function schedulePage() {
  const r = range(data.camp,acts,data.absences), hours = r.end-r.start;
  const ticks = Array.from({length:hours+1}, (_,i) => '<span class="tick" style="top:'+i/hours*100+'%">'+String(r.start+i).padStart(2,'0')+':00</span>').join('');
  const heads = days.map(d => {
    const p = dateParts(d);
    return '<div class="day-head '+(d === selectedDay ? 'selected' : '')+'" data-day-head="'+d+'"><strong>'+p.day+'</strong><span>'+p.month+'월<br>'+p.weekday+'</span></div>';
  }).join('');
  const cols = days.map(d => {
    const events = ordered(acts.filter(a => timed(a) && a.date === d));
    const blocks = lanes(events).map(({a,lane,count}) => {
      const p = placement(a,r), duration = minuteDuration(a);
      const density = duration <= 15 ? ' tiny' : duration <= 30 ? ' compact' : '';
      return '<button class="event'+density+(a.type === 'meal' ? ' meal-event' : '')+'" data-activity="'+esc(a.id)+'" type="button" style="--person:'+color(a)+';'+eventPosition(p,lane,count)+'" aria-label="'+esc(a.title+' '+timeLabel(a))+'"><b>'+esc(a.title)+'</b><small>'+esc(timeLabel(a))+'</small></button>';
    }).join('');
    return '<section class="day-column '+(d === selectedDay ? 'selected' : '')+'" data-day="'+d+'"><div class="activity-layer">'+blocks+'</div><div class="absence-layer" data-absence-day="'+d+'"></div></section>';
  }).join('');
  const staffFilter = data.staff.map(s => '<label class="staff-toggle"><input type="checkbox" data-absence="'+s.id+'" '+(visibleAbs.has(s.id) ? 'checked' : '')+'><i style="--person:'+s.color+'"></i><span>'+esc(s.name)+'</span></label>').join('');
  const mobileDays = days.map(d => '<button type="button" data-select-day="'+d+'" aria-pressed="'+(d === selectedDay)+'">'+dateLabel(d)+'</button>').join('');
  return '<section class="schedule-view" aria-label="전체 시간표"><div class="staff-filter"><span class="filter-label">부재 표시</span>'+staffFilter+'</div><div class="mobile-days">'+mobileDays+'</div><div class="calendar" style="--hours:'+hours+'"><div class="axis-head">시간</div>'+heads+'<div class="time-axis">'+ticks+'</div>'+cols+'</div></section>';
}
function drawAbsences() {
  const r = range(data.camp,acts,data.absences);
  document.querySelectorAll('[data-absence-day]').forEach(el => {
    const d = el.dataset.absenceDay;
    const blocks = data.absences.filter(b => b.date === d && visibleAbs.has(b.staffId));
    el.innerHTML = lanes(blocks).map(({a:b,lane,count}) => {
      const s = staffBy.get(b.staffId), p = placement(b,r);
      return '<div class="absence-band" style="--person:'+s.color+';'+eventPosition(p,lane,count)+'" aria-label="'+esc(s.name+' 부재 '+timeLabel(b))+'"><span>'+esc(s.name)+'<small>부재</small></span></div>';
    }).join('');
  });
}

const mealFor = (d,k) => data.meals.find(m => m.date === d && m.mealType === k);
const menuLine = m => arr(m?.menu).map(esc).join(', ') || '<span class="muted">-</span>';
const won=n=>Math.round(n).toLocaleString('ko-KR')+'원';
const provisions=()=>data.provisions??{products:[],daily:[],rewards:[],notes:[]};
const unit=p=>p.id==='notebook'?'권':p.id==='juice'?'팩':'개';
const productName=(p,i)=>p.variants.find(v=>v.id===i.variant)?.name??p.name;
function itemList(g,summary,divisor=1){
 const rows=new Map();
 for(const i of g.items){
  const p=summary.products.get(i.productId),name=g.date&&p.id==='mango'?'과일 젤리 2개씩':g.date&&p.id==='rice'?(g.date==='2027-01-13'?'쌀과자 3개씩':'쌀과자 2개씩'):i.label??productName(p,i);
  const key=name+'|'+unit(p);if(!rows.has(key))rows.set(key,{name,unit:unit(p),quantity:0});rows.get(key).quantity+=i.quantity/divisor;
 }
 return '<ul class="allocation-items">'+[...rows.values()].map(i=>'<li><span>'+esc(i.name)+'</span><span class="allocation-qty">'+i.quantity+i.unit+'</span></li>').join('')+'</ul>';
}
function bundleList(g,summary){
 return '<ul class="allocation-items">'+g.bundles.map(b=>{
  const names=b.items.map(i=>{const p=summary.products.get(i.productId);return (i.label??productName(p,i))+(i.quantity>1?' '+i.quantity+unit(p):'');});
  return '<li><span>'+esc(names.join(' + '))+'</span><span class="allocation-qty">'+b.count+'세트</span></li>';
 }).join('')+'</ul>';
}
function dailyGroup(g,summary){
 return '<div class="daily-group">'+itemList(g,summary)+(g.notes?'<small class="muted">'+esc(g.notes)+'</small>':'')+'</div>';
}
function rewardGroups(groups,summary){
 const byTitle=new Map();
 for(const g of groups){if(!byTitle.has(g.title))byTitle.set(g.title,[]);byTitle.get(g.title).push(g);}
 return [...byTitle].map(([title,gs])=>{
  const treasure=gs.some(g=>g.questionCount);
  const header='<div class="reward-title"><h4>'+esc(title)+'</h4>'+(treasure?'<span>'+gs.reduce((n,g)=>n+(g.questionCount??0),0)+'문제</span>':'')+'</div>';
  return '<article class="reward-activity">'+header+'<div class="reward-rows">'+gs.map(g=>{
   const mixed=g.distribution==='one-per-question',fixed=g.distribution==='fixed-bundles';
   const divisor=mixed||fixed?1:(g.questionCount??g.recipientCount??1);
   const label=g.tier?g.tier+' · '+g.questionCount+'문제':g.recipient+(g.recipientCount?' (최대 '+g.recipientCount+'명)':'');
   const info=mixed?'문제당 1개 · 총 배분 수량':fixed?(g.questionCount?'문제별 지정 세트':'1인당 지정 세트'):'';
   return '<div class="reward-row"><span class="reward-condition">'+esc(label)+(info?'<small>'+esc(info)+'</small>':'')+'</span>'+(fixed?bundleList(g,summary):itemList(g,summary,divisor))+(g.notes?'<small class="reward-note muted">'+esc(g.notes)+'</small>':'')+'</div>';
  }).join('')+'</div></article>';
 }).join('');
}
function purchaseSection(p){
 const rows=[...p.products].sort((a,b)=>Number(!!a.inStock)-Number(!!b.inStock)).flatMap(x=>{
  if(x.inStock&&x.variants.length)return [{label:x.name+' '+x.quantity+unit(x),link:x.link,stock:true,price:0}];
  const label=x.variants.length?x.pack+' 세트':x.name+' '+x.pack;
  return [{label,link:x.link,stock:x.inStock,price:x.price}];
 });
 return '<div class="purchase-card purchase-grid">'+rows.map(x=>{
   const label=x.link?'<a href="'+esc(safeUrl(x.link))+'" target="_blank" rel="noopener noreferrer">'+esc(x.label)+'<span class="external-arrow" aria-hidden="true">↗</span></a>':esc(x.label);
   return '<div class="purchase-row"><strong>'+label+'</strong><span class="purchase-price'+(x.stock?' stock-price':'')+'">'+(x.stock?'재고 있음 · 추가 구매 없음':won(x.price))+'</span></div>';
 }).join('')+'</div>';
}
function rosterSection(p){
 const r=p.participants;if(!r)return '';
 return '<section class="meal-section"><div class="roster-line muted">'+[...r.siblings,r.individual,['스태프: '+r.staff.join(' · ')]].map(g=>'<span class="roster-group">'+esc(g.join(' · '))+'</span>').join('<span class="roster-separator" aria-hidden="true">|</span>')+'</div></section>';
}
function mealsPage() {
 const p=provisions(),summary=provisionSummary(p);
 const cards=days.map(d=>{
  const meals=Object.keys(MEAL).map(k=>{
   const m=mealFor(d,k),groups=p.daily.filter(g=>g.date===d);
   const content=k==='snack'&&groups.length?groups.map(g=>dailyGroup(g,summary)).join(''):'<div class="meal-line"><span class="field-label">메뉴</span><span>'+menuLine(m)+'</span></div><div class="meal-line"><span class="field-label">담당자</span><span>'+peopleLine(people(m))+'</span></div>';
   return '<section class="meal-cell"><h3 class="meal-heading">'+MEAL[k]+'</h3>'+content+'</section>';
  }).join('');
  return '<article class="meal-day"><h2>'+dateLabel(d)+'</h2><div class="meal-card">'+meals+'</div></article>';
 }).join('');
 const prizeCount=p.rewards.reduce((n,g)=>n+g.items.reduce((m,i)=>m+i.quantity,0),0);
 const reserveCount=(p.reserves??[]).reduce((n,g)=>n+g.items.reduce((m,i)=>m+i.quantity,0),0);
 const prizes=days.map(d=>{
  const gs=p.rewards.filter(g=>actBy.get(g.activityId)?.date===d);
  return gs.length?'<section class="reward-day"><h3>'+dateLabel(d)+'</h3><div class="reward-card">'+rewardGroups(gs,summary)+'</div></section>':'';
 }).join('');
 return '<section class="simple-page meal-page" aria-label="식단">'+rosterSection(p)+'<section class="meal-section"><h2>식단 및 간식</h2><div class="meal-grid">'+cards+'</div></section>'+(prizes?'<section class="meal-section"><div class="section-heading"><h2>활동별 상품</h2><strong>총 '+prizeCount+'개 · 여분 '+reserveCount+'개</strong></div>'+prizes+'</section>':'') +(p.products.length?'<section class="meal-section"><div class="section-heading"><h2>구매 목록 및 예산</h2><strong class="budget-total">'+won(summary.total)+'</strong></div>'+purchaseSection(p)+'</section>':'')+'</section>';
}

const checkedCount = items => items.filter(s => s.status === 'done').length;
function status(s) {
  const label = {done:'완료',doing:'준비 중',todo:'미준비'}[s.status] ?? '미준비';
  return '<span class="supply-state '+esc(s.status)+'" role="img" aria-label="'+label+'" title="'+label+'"></span>';
}
const supplyLine = s => {
  const staff = arr(s.staffIds).map(id => staffBy.get(id)?.name).filter(Boolean);
  const due = s.dueDate ? '마감 '+Number(s.dueDate.slice(5,7))+'월 '+Number(s.dueDate.slice(8))+'일' : '';
  const meta = [due,staff.length ? '담당 '+staff.join(', ') : ''].filter(Boolean).join(' · ');
  return '<li>'+status(s)+'<span class="check-content"><strong>'+esc(s.name)+'</strong>'+(meta ? '<small>'+esc(meta)+'</small>' : '')+(s.notes ? '<small>'+esc(s.notes)+'</small>' : '')+'</span></li>';
};
function row(k,v) { return '<div class="info-row"><dt>'+k+'</dt><dd>'+v+'</dd></div>'; }
function section(t,body) { return '<section class="detail-section"><h3>'+t+'</h3>'+body+'</section>'; }
function missionQuestion(q) {
  const h='<h5>'+esc(q.id)+' · '+esc(q.title)+'</h5><p class="mission-meta">'+esc(q.audience)+' · '+esc(q.skill)+'</p><p>'+esc(q.prompt)+'</p>';
  let body='';
  if(q.kind==='map'){
    body='<table class="mission-map" aria-label="비밀 지도">'+q.grid.map((row,r)=>'<tr>'+row.map((n,c)=>{const start=r+1===q.start[0]&&c+1===q.start[1];return '<td'+(start?' class="mission-start"':'')+'>'+esc(n)+(start?'<small>START</small>':'')+'</td>';}).join('')+'</tr>').join('')+'</table><div class="mission-legend">'+q.legend.map(([symbol,direction])=>'<span>'+esc(symbol)+' = '+esc(direction)+'</span>').join('')+'</div><div class="mission-route">'+q.route.map(esc).join(' ')+'</div>';
  } else if(q.kind==='chain'){
    body='<div class="mission-chain">'+q.cards.map(([left,n,right])=>'<div class="mission-chain-card"><span>'+esc(left)+'</span><strong>'+esc(n)+'</strong><span>'+esc(right)+'</span></div>').join('')+'</div>';
  } else if(q.kind==='safe'){
    const hint=(same,wrong)=>{
      if(!same&&!wrong)return '맞는 숫자가 없음';
      return [same?'숫자 '+same+'개와 그 위치가 모두 맞음':'',wrong?'숫자 '+wrong+'개가 맞지만 위치가 틀림':''].filter(Boolean).join(' / ');
    };
    body='<table class="mission-clues"><thead><tr><th scope="col">시도한 암호</th><th scope="col">단서</th></tr></thead><tbody>'+q.guesses.map(([code,same,wrong])=>'<tr><td>'+esc(code)+'</td><td>'+esc(hint(same,wrong))+'</td></tr>').join('')+'</tbody></table><div class="mission-code-slots" aria-label="세 자리 암호, 가운데 숫자 제출"><span>?</span><span>?</span><span>?</span></div>';
  } else if(q.kind==='order'){
    body='<div class="mission-order">'+q.cards.map(c=>'<div class="mission-order-card"><span class="mission-symbol">'+esc(c.symbol)+'</span><small>'+esc(c.label)+'</small><strong>'+esc(c.number)+'</strong></div>').join('')+'</div><h6>팀원별 비밀 단서</h6><ol class="mission-order-clues">'+q.clues.map(c=>'<li>'+esc(c.kind==='between'?c.left+'과 '+c.right+' 사이에는 카드가 정확히 한 장 있다.':c.left+' 카드는 '+c.right+' 카드보다 왼쪽에 있다.')+'</li>').join('')+'</ol>';
  }
  if(q.kind==='magic')body='<table class="mission-map">'+q.grid.map(row=>'<tr>'+row.map(n=>'<td>'+esc(n)+'</td>').join('')+'</tr>').join('')+'</table>';
  return '<article class="mission-question">'+h+body+(q.task?'<p>'+esc(q.task)+'</p>':'')+'<p class="mission-blank">정답: __________</p></article>';
}
function missionDetails(puzzles) {
  const teams=puzzles.teams;
  const teamPanels=teams.map(t=>'<details class="mission-disclosure mission-team"><summary>'+esc(t.name)+' 문제지 <span>'+t.questions.length+'문제</span></summary><div class="mission-panel">'+t.questions.map(missionQuestion).join('')+'</div></details>').join('');
  const answers='<table class="mission-clues mission-answer-table"><thead><tr><th scope="col">미션</th>'+teams.map(t=>'<th scope="col">'+esc(t.name)+'</th>').join('')+'</tr></thead><tbody>'+teams[0].questions.map((q,i)=>'<tr><td>'+esc(q.title)+'</td>'+teams.map(t=>'<td>'+esc(t.questions[i].answer)+'</td>').join('')+'</tr>').join('')+'<tr><th scope="row">최종 비밀번호</th>'+teams.map(t=>'<td><strong>'+esc(t.code)+'</strong></td>').join('')+'</tr></tbody></table>'+teams.map(t=>'<h6>'+esc(t.name)+' 풀이</h6><ul>'+t.questions.map(q=>'<li><strong>'+esc(q.id)+'</strong> · '+esc(q.solution)+'</li>').join('')+'</ul>').join('');
  return section('미션 문제지',teamPanels+'<details class="mission-disclosure mission-answers"><summary>진행자용 정답 및 풀이 <span>정답 확인</span></summary><div class="mission-panel">'+answers+'</div></details>');
}
function detailBody(a) {
  const items = linkedSup(a), links = arr(a.links).filter(l => safeUrl(l.url));
  const ul = x => '<ul>'+arr(x).map(v => '<li>'+esc(v)+'</li>').join('')+'</ul>';
  const assigned = people(a);
  const needsLeader = !(a.title.startsWith('정리') || a.title === '마침기도') || assigned.length > 0;
  const fields = (a.isMeal ? row('메뉴',menuLine(a)) : '')+(needsLeader ? row('담당자',peopleLine(assigned)) : '');
  const meta = fields ? '<dl class="info-list">'+fields+'</dl>' : '';
  if (a.isMeal) return meta+(a.notes?'<p>'+esc(a.notes)+'</p>':'');
  const rewards=provisions().rewards.filter(g=>g.activityId===a.id);
  const extra = (a.description ? section('활동 설명 및 진행 방법','<p>'+esc(a.description)+'</p>') : '')
    +(arr(a.steps).length ? section('진행 순서',ul(a.steps)) : '')
    +(arr(a.rules).length ? section('진행 규칙',ul(a.rules)) : '')
    +(a.missionPuzzles ? missionDetails(a.missionPuzzles) : '')
    +(items.length ? section('체크리스트','<ul class="supply-list">'+items.map(supplyLine).join('')+'</ul>') : '')
    +(links.length ? section('관련 자료','<ul>'+links.map(l => '<li><a href="'+esc(safeUrl(l.url))+'" target="_blank" rel="noopener noreferrer">'+esc(l.label || l.url)+' ↗</a></li>').join('')+'</ul>') : '')
    +(a.cautions ? section('주의사항','<p>'+esc(a.cautions)+'</p>') : '')
    +(a.notes ? section('메모','<p>'+esc(a.notes)+'</p>') : '')
    +(rewards.length?section('활동별 상품','<div class="reward-card">'+rewardGroups(rewards,provisionSummary(provisions()))+'</div>'):'');
  return meta+(extra || '<p class="empty-detail muted">등록된 상세 안내가 없습니다.</p>');
}
function suppliesPage() {
  const common = data.supplies.filter(s => s.scope === 'common').sort((a,b) => (a.dueDate ?? '9999-99-99').localeCompare(b.dueDate ?? '9999-99-99'));
  const groups = ordered(acts).filter(a => !a.isMeal || linkedSup(a).length);
  const dayGroups = [...days, null].map(d => {
    const list = groups.filter(a => (a.date ?? null) === d);
    if (!list.length) return '';
    const rows = list.map(a => {
      const items = linkedSup(a);
      return '<details class="activity-supplies"><summary><i class="activity-dot" style="--person:'+color(a)+'"></i><span class="activity-summary"><strong>'+esc(a.title)+'</strong><small>'+esc(timeLabel(a))+'</small></span>'+(items.length ? '<span class="item-count">'+checkedCount(items)+'/'+items.length+'</span>' : '')+'<span class="chevron" aria-hidden="true"></span></summary><div class="activity-detail">'+detailBody(a)+'</div></details>';
    }).join('');
    return '<div class="activity-day"><h3>'+dateLabel(d)+'</h3><div class="list-card">'+rows+'</div></div>';
  }).join('');
  return '<section class="simple-page supplies-page"><section class="supply-group"><h2>전체 체크리스트</h2><div class="list-card">'+(common.length ? '<ul class="supply-list">'+common.map(supplyLine).join('')+'</ul>' : '<p class="empty-detail muted">등록된 항목이 없습니다.</p>')+'</div></section><section class="supply-group"><h2>활동별 상세 안내</h2>'+dayGroups+'</section></section>';
}
function openActivity(id) {
  const a = actBy.get(id);
  if (!a) return;
  $('#detail-content').innerHTML = '<div class="dialog-head"><div><p class="dialog-date">'+esc(dateLabel(a.date))+' · '+esc(timeLabel(a))+'</p><h2 id="detail-title">'+esc(a.title)+'</h2></div><button type="button" class="close" data-close aria-label="닫기">×</button></div>'+detailBody(a);
  if (!dialog.open) dialog.showModal();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.activity) openActivity(b.dataset.activity);
  else if (b.hasAttribute('data-close')) dialog.close();
  else if (b.dataset.selectDay) { selectedDay = b.dataset.selectDay; render(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (!t.matches('[data-absence]')) return;
  t.checked ? visibleAbs.add(t.dataset.absence) : visibleAbs.delete(t.dataset.absence);
  drawAbsences();
});
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
window.addEventListener('hashchange', render);
async function init() {
  try {
    const names = ['camp','staff','schedule','absences','meals','supplies','notices','provisions'];
    const pairs = await Promise.all(names.map(async n => {
      const res = await fetch('./data/'+n+'.json',{cache:'no-cache'});
      if (!res.ok) throw Error(n+'.json '+res.status);
      return [n,await res.json()];
    }));
    data = Object.fromEntries(pairs);
    const errors = validate(data);
    if (errors.length) throw Error(errors.join('\n'));
    acts = activities(data);
    staffBy = new Map(data.staff.map(s => [s.id,s]));
    actBy = new Map(acts.map(a => [a.id,a]));
    days = dates(data.camp);
    const today = new Date(Date.now()+9*3600000).toISOString().slice(0,10);
    selectedDay = days.includes(today) ? today : days[0];
    visibleAbs = new Set(data.staff.map(s => s.id));
    $('#camp-title').textContent = data.camp.title;
    const first = dateParts(days[0]), last = dateParts(days.at(-1));
    $('#camp-dates').textContent = first.month+'월 '+first.day+'일 – '+(last.month !== first.month ? last.month+'월 ' : '')+last.day+'일';
    document.title = data.camp.title;
    render();
  } catch (err) {
    main.innerHTML = '<section class="simple-page"><h2>시간표를 불러오지 못했습니다.</h2><p class="muted">'+esc(err.message)+'</p></section>';
    console.error(err);
  }
}
init();
