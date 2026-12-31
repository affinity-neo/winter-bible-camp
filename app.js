import { MEAL, dates, people, activities, timed, ordered, range, placement, lanes, safeUrl, validate, provisionSummary } from './model.js?v=20270101-provisions';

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
const peopleLine = ids => [...new Set(arr(ids))].map(person).filter(Boolean).join(' ') || '<span class="muted">담당 미정</span>';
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
const menuLine = m => arr(m.menu).map(esc).join(', ') || '<span class="muted">미정</span>';
const won=n=>Math.round(n).toLocaleString('ko-KR')+'원';
const provisions=()=>data.provisions??{products:[],daily:[],rewards:[],notes:[]};
const unit=p=>p.id==='notebook'?'권':p.id==='juice'?'팩':'개';
const productName=(p,i)=>p.variants.find(v=>v.id===i.variant)?.name??p.name;
const groupCost=(g,summary)=>{
 const shared=g.items.some(i=>summary.products.get(i.productId)?.quantity==null);
 const cost=summary.amount(g);
 return (cost?'약 '+won(cost):'')+(shared?(cost?' + ':'')+'공통 간식비':'');
};
function allocationGroup(g,summary,compact=false){
 const lists=['food','item'].map(category=>{
  const items=g.items.filter(i=>summary.products.get(i.productId)?.category===category);
  if(!items.length)return '';
  return '<div class="allocation-type"><span class="allocation-label '+category+'">'+(category==='food'?'식품':'물품')+'</span><ul>'+items.map(i=>{
   const p=summary.products.get(i.productId);
   return '<li><span>'+esc(productName(p,i))+'</span><span class="allocation-qty">'+i.quantity+unit(p)+'</span></li>';
  }).join('')+'</ul></div>';
 }).join('');
 return '<article class="allocation '+(compact?'compact-allocation':'')+'"><div class="allocation-head"><div><h4>'+esc(g.title)+'</h4><p>'+esc(g.recipient)+'</p></div><span class="allocation-cost">'+esc(groupCost(g,summary))+'</span></div>'+lists+(g.notes?'<p class="allocation-note">'+esc(g.notes)+'</p>':'')+'</article>';
}
function purchaseSection(p,summary){
 return ['food','item'].map(category=>{
  const rows=p.products.filter(x=>x.category===category);
  if(!rows.length)return '';
  return '<section class="purchase-card"><h3>'+(category==='food'?'식품 구매 목록':'물품 구매 목록')+'<span>'+won(rows.reduce((n,x)=>n+x.price,0))+'</span></h3><div class="purchase-rows">'+rows.map(x=>{
   const label=x.link?'<a href="'+esc(safeUrl(x.link))+'" target="_blank" rel="noopener noreferrer">'+esc(x.name)+' ↗</a>':esc(x.name);
   const used=x.variants.length?x.variants.map(v=>v.name+' '+(summary.used.get(x.id+'/'+v.id)??0)+'/'+v.quantity+'개').join(' · '):(summary.used.get(x.id+'/')??0)+unit(x)+(x.quantity==null?' (낱개 수 확인 필요)':' / '+x.quantity+unit(x));
   const price=x.quantity?'약 '+won(x.price/x.quantity)+'/'+unit(x):'1kg 단위 구매';
   return '<div class="purchase-row"><div><strong>'+label+'</strong><small>'+esc(x.pack)+' · '+esc(price)+'</small><small>배분 '+esc(used)+'</small></div><strong class="purchase-price">'+won(x.price)+'</strong></div>';
  }).join('')+'</div></section>';
 }).join('');
}
function mealsPage() {
  const p=provisions(),summary=provisionSummary(p);
  const cards = days.map(d => {
    const meals = Object.keys(MEAL).map(k => {
      const m = mealFor(d,k),groups=p.daily.filter(g=>g.date===d);
      const content=k==='snack'&&groups.length?groups.map(g=>allocationGroup(g,summary,true)).join(''):'<div class="meal-line"><span class="field-label">메뉴</span><span>'+menuLine(m)+'</span></div><div class="meal-line"><span class="field-label">담당자</span><span>'+peopleLine(people(m))+'</span></div>';
      return '<section class="meal-cell"><h3 class="meal-heading">'+MEAL[k]+'</h3>'+content+'</section>';
    }).join('');
    return '<article class="meal-day"><h2>'+dateLabel(d)+'</h2><div class="meal-card">'+meals+'</div></article>';
  }).join('');
  const prizes=days.map(d=>{
   const groups=p.rewards.filter(g=>actBy.get(g.activityId)?.date===d);
   return groups.length?'<section class="reward-day"><h3>'+dateLabel(d)+'</h3><div class="reward-grid">'+groups.map(g=>allocationGroup(g,summary)).join('')+'</div></section>':'';
  }).join('');
  const overview=p.products.length?'<section class="meal-overview"><div><p>간식 및 상품 구매 금액</p><strong>'+won(summary.total)+'</strong><small>제시된 전체 품목 기준 · 식사 및 공예 재료 제외</small></div><div class="meal-budget"><div><span>식품</span><b>'+won(summary.food)+'</b></div><div><span>물품</span><b>'+won(summary.items)+'</b></div></div></section>':'';
  const notes=p.notes?.length?'<ul class="budget-notes">'+p.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':'';
  return '<section class="simple-page meal-page" aria-label="식단">'+overview+'<section class="meal-section"><h2>날짜별 식단 및 간식</h2><div class="meal-grid">'+cards+'</div></section>'+(prizes?'<section class="meal-section"><h2>활동별 상품</h2>'+prizes+'</section>':'')+(p.products.length?'<section class="meal-section"><h2>구매 목록 및 예산</h2><div class="purchase-grid">'+purchaseSection(p,summary)+'</div>'+notes+'</section>':'')+'</section>';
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
function detailBody(a) {
  const items = linkedSup(a), links = arr(a.links).filter(l => safeUrl(l.url));
  const ul = x => '<ul>'+arr(x).map(v => '<li>'+esc(v)+'</li>').join('')+'</ul>';
  const assigned = people(a);
  const needsLeader = !(a.title.startsWith('정리') || a.title === '마침기도') || assigned.length > 0;
  const fields = (a.isMeal ? row('메뉴',menuLine(a)) : '')+(needsLeader ? row('담당자',peopleLine(assigned)) : '');
  const meta = fields ? '<dl class="info-list">'+fields+'</dl>' : '';
  if (a.isMeal) return meta;
  const rewards=provisions().rewards.filter(g=>g.activityId===a.id);
  const extra = (a.description ? section('활동 설명 및 진행 방법','<p>'+esc(a.description)+'</p>') : '')
    +(arr(a.steps).length ? section('진행 순서',ul(a.steps)) : '')
    +(arr(a.rules).length ? section('진행 규칙',ul(a.rules)) : '')
    +(items.length ? section('체크리스트','<ul class="supply-list">'+items.map(supplyLine).join('')+'</ul>') : '')
    +(links.length ? section('관련 자료','<ul>'+links.map(l => '<li><a href="'+esc(safeUrl(l.url))+'" target="_blank" rel="noopener noreferrer">'+esc(l.label || l.url)+' ↗</a></li>').join('')+'</ul>') : '')
    +(a.cautions ? section('주의사항','<p>'+esc(a.cautions)+'</p>') : '')
    +(a.notes ? section('메모','<p>'+esc(a.notes)+'</p>') : '')
    +(rewards.length?section('활동별 상품',rewards.map(g=>allocationGroup(g,provisionSummary(provisions()),true)).join('')):'');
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
