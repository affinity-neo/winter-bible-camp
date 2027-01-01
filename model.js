// Pure data functions: shared by the browser and automated tests.
export const TYPES={common:'공통',meal:'식사',rest:'휴식',worship:'예배',program:'프로그램'};
export const STATUS={pending:'미정',discussing:'논의 중',confirmed:'확정'};
export const SUPPLY={todo:'미준비',doing:'준비 중',done:'완료'};
export const MEAL={lunch:'점심',dinner:'저녁',snack:'간식'};
export const minute=t=>t==='24:00'?1440:/^([01]\d|2[0-3]):[0-5]\d$/.test(t??'')?Number(t.slice(0,2))*60+Number(t.slice(3)):null;
export const stamp=(date,time)=>date&&minute(time)!==null?Date.parse(`${date}T${time}:00+09:00`):null;
export const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(`${d}T00:00:00Z`))&&new Date(`${d}T00:00:00Z`).toISOString().slice(0,10)===d;
export function dates(c){if(!validDate(c.startDate)||!validDate(c.endDate)||c.endDate<c.startDate)return [];const out=[];for(let x=Date.parse(c.startDate),end=Date.parse(c.endDate);x<=end&&out.length<370;x+=86400000)out.push(new Date(x).toISOString().slice(0,10));return out;}
export function people(a){return [...new Set([a.leadId,...(a.assistantIds??[]),...(a.cooks??[]),...(a.servers??[]),...(a.cleaners??[])].filter(Boolean))];}
export function activities(d){return [...d.schedule,...d.meals.map(m=>({...m,title:m.mealType==='snack'?'간식 타임':MEAL[m.mealType]??'식사',type:'meal',leadId:m.leadId??null,assistantIds:[...new Set([...(m.assistantIds??[]),...m.cooks,...m.servers,...m.cleaners])].filter(x=>x!==m.leadId),isMeal:true}))];}
export function interval(a){const start=stamp(a.date,a.start),end=stamp(a.date,a.end);return start!==null&&end!==null&&end>start?{start,end}:null;}
export const timed=a=>Boolean(interval(a));
export const ordered=items=>[...items].sort((a,b)=>(a.date??'9999').localeCompare(b.date??'9999')||(minute(a.start)??9999)-(minute(b.start)??9999)||a.id.localeCompare(b.id));
export function progress(items){const total=items.length,done=items.filter(x=>x.status==='done').length;return {total,done,percent:total?Math.round(done/total*100):null};}
export function conflicts(acts,absences){const out=[];for(const a of acts){const ai=interval(a);if(!ai)continue;for(const person of people(a)){for(const b of absences){if(b.staffId!==person)continue;const bi=interval(b);if(!bi)continue;const start=Math.max(ai.start,bi.start),end=Math.min(ai.end,bi.end);if(start<end)out.push({activityId:a.id,staffId:person,absenceId:b.id,start,end,minutes:(end-start)/60000});}}}return out.sort((a,b)=>a.start-b.start);}
export function kstDate(now){return new Date(now+9*3600000).toISOString().slice(0,10);}
export function live(c,acts,now=Date.now()){const today=kstDate(now),dayDiff=Math.round((Date.parse(c.startDate)-Date.parse(today))/86400000);const s=stamp(c.startDate,c.startTime??'00:00');const e=c.endTime?stamp(c.endDate,c.endTime):stamp(c.endDate,'00:00')+86400000;const state=now<s?'before':now>=e?'after':'during';const sorted=ordered(acts.filter(timed));const current=state==='during'?sorted.filter(a=>{const i=interval(a);return i.start<=now&&now<i.end;}):[];const next=state!=='after'?sorted.find(a=>interval(a).start>now):undefined;const nextMeal=state!=='after'?sorted.find(a=>a.type==='meal'&&interval(a).start>now):undefined;return {state,dayDiff,current,next,nextMeal,today};}
export function range(c,acts,absences){let start=c.calendar?.startHour??8,end=c.calendar?.endHour??22;for(const a of [...acts,...absences].filter(timed)){start=Math.min(start,Math.floor(minute(a.start)/60));end=Math.max(end,Math.ceil(minute(a.end)/60));}return {start,end};}
export function placement(a,r){const m=minute(a.start),n=minute(a.end),span=(r.end-r.start)*60;return {top:(m-r.start*60)/span*100,height:(n-m)/span*100};}
// Overlapping activities are grouped into non-overlapping lanes.
export function lanes(items){const out=[];let group=[],ends=[],maxEnd=-1;const flush=()=>{const count=ends.length;for(const item of group)out.push({...item,count});group=[];ends=[];maxEnd=-1;};for(const a of ordered(items)){const start=minute(a.start),end=minute(a.end);if(group.length&&start>=maxEnd)flush();let lane=ends.findIndex(e=>e<=start);if(lane<0)lane=ends.length;ends[lane]=end;group.push({a,lane});maxEnd=Math.max(maxEnd,end);}if(group.length)flush();return out;}
export const pendingCount=d=>d.notices.pending.filter(x=>x.status!=='confirmed').length;
export function safeUrl(s){try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}}
export function validate(d){const errors=[];const check=(v,msg)=>{if(!v)errors.push(msg);};const list=(a,label)=>{check(Array.isArray(a),`${label}: 배열 필요`);return Array.isArray(a)?a:[];};const c=d.camp??{},days=dates(c);check(days.length>0&&days.at(-1)===c.endDate,'캠프 날짜 범위 오류');check(typeof c.title==='string'&&c.title.trim(),'캠프 제목 필요');check(c.timezone==='Asia/Seoul','시간대는 Asia/Seoul 이어야 함');for(const k of ['startTime','endTime'])check(c[k]==null||(minute(c[k])!==null&&(k!=='startTime'||minute(c[k])<1440)),`camp.${k} 오류`);if(c.startTime&&c.endTime)check(stamp(c.startDate,c.startTime)<stamp(c.endDate,c.endTime),'캠프 시작/종료 오류');const h=c.calendar??{};check(Number.isInteger(h.startHour)&&Number.isInteger(h.endHour)&&h.startHour>=0&&h.endHour<=24&&h.startHour<h.endHour,'달력 표시 시간 범위 오류');
 const ids=(items,label)=>{const seen=new Set();for(const x of items){check(typeof x.id==='string'&&/^[a-zA-Z0-9_-]+$/.test(x.id)&&!seen.has(x.id),`${label}: ID 누락/중복/형식 오류 (${x.id})`);seen.add(x.id);}return seen;};
 const staff=list(d.staff,'staff'),schedule=list(d.schedule,'schedule'),meals=list(d.meals,'meals'),abs=list(d.absences,'absences'),sup=list(d.supplies,'supplies');const sids=ids(staff,'staff'),aids=ids([...schedule,...meals],'activities');ids(abs,'absences');ids(sup,'supplies');const refs=(arr,label)=>{for(const x of list(arr??[],label))check(sids.has(x),`${label}: 존재하지 않는 스태프 ${x}`);};const actRef=(x,label)=>check(x==null||aids.has(x),`${label}: 존재하지 않는 활동 ${x}`);const dateTime=(x,label,required=false)=>{check(x.date==null?!required:days.includes(x.date),`${label}: 캠프 날짜 오류`);for(const k of ['start','end'])check(x[k]==null?!required:(minute(x[k])!==null&&(k!=='start'||minute(x[k])<1440)),`${label}: ${k} 오류`);if(x.start!=null&&x.end!=null)check(minute(x.start)<minute(x.end)&&x.date!=null,`${label}: 시작/종료 오류`);if(required)check(Boolean(interval(x)),`${label}: 유효한 부재 구간 필요`);};
 for(const x of staff){check(typeof x.name==='string'&&x.name.trim(),`${x.id}: 이름 필요`);check(/^#[0-9a-f]{6}$/i.test(x.color),`${x.id}: 색상 형식 오류`);}for(const x of schedule){check(typeof x.title==='string'&&x.title.trim(),`${x.id}: 활동명 필요`);check(Object.hasOwn(TYPES,x.type)&&x.type!=='meal',`${x.id}: 활동 유형 오류 (식사는 meals)`);dateTime(x,x.id);refs([x.leadId].filter(Boolean),x.id);refs(x.assistantIds,x.id);}
 const slots=new Set();for(const x of meals){dateTime(x,x.id);check(days.includes(x.date)&&Object.hasOwn(MEAL,x.mealType),`${x.id}: 식사 날짜/유형 오류`);const k=`${x.date}/${x.mealType}`;check(!slots.has(k),`${k}: 식사 중복`);slots.add(k);for(const key of ['cooks','servers','cleaners']){check(Array.isArray(x[key]),`${x.id}.${key}: 배열 필요`);refs(x[key],x.id);}refs([x.leadId].filter(Boolean),x.id);refs(x.assistantIds,x.id);}for(const day of days)for(const kind of Object.keys(MEAL))check(slots.has(`${day}/${kind}`),`${day}/${kind}: 식사 칸 누락`);
 for(const x of abs){dateTime(x,x.id,true);refs([x.staffId],x.id);}for(const x of sup){check(typeof x.name==='string'&&x.name.trim(),`${x.id}: 준비물명 필요`);check(['common','activity'].includes(x.scope),`${x.id}: 구분 오류`);check(x.scope==='common'?x.activityId==null:aids.has(x.activityId),`${x.id}: 활동 연결 오류`);check(Object.hasOwn(SUPPLY,x.status),`${x.id}: 준비 상태 오류`);refs(x.staffIds,x.id);for(const key of ['requiredQty','securedQty'])check(x[key]==null||(Number.isFinite(x[key])&&x[key]>=0),`${x.id}: ${key} 수량 오류`);check(x.dueDate==null||validDate(x.dueDate),`${x.id}: 준비 기한 오류`);}
 const n=d.notices??{};for(const key of ['notices','pending','meetings','changes']){const arr=list(n[key],`notices.${key}`);ids(arr,key);for(const x of arr){check(typeof x.title==='string'&&x.title.trim(),`${x.id}: 제목 필요`);actRef(x.activityId,x.id);refs(x.staffIds,x.id);if(key==='pending'){check(Object.hasOwn(STATUS,x.status),`${x.id}: 미정 상태 오류`);check(x.dueDate==null||validDate(x.dueDate),`${x.id}: 결정 기한 오류`);}if(key==='changes')check(typeof x.at==='string'&&Number.isFinite(Date.parse(x.at)),`${x.id}: 변경 시각 오류`);}}
 for(const x of [...schedule,...meals])for(const l of list(x.links??[],`${x.id}.links`))check(Boolean(safeUrl(l.url)),`${x.id}: 외부 링크 오류`);return errors.concat(validateProvisions(d));}


// Purchases and allocations are separate so a food pack used in several activities is charged only once.
export function provisionSummary(provisions){
 const products=new Map((provisions?.products??[]).map(p=>[p.id,p]));
 const used=new Map();
 for(const g of [...(provisions?.daily??[]),...(provisions?.rewards??[]),...(provisions?.luckyBall??[])])for(const i of g.items){
  const key=i.productId+'/'+(i.variant??'');used.set(key,(used.get(key)??0)+i.quantity);
 }
 const amount=g=>g.items.reduce((sum,i)=>{const p=products.get(i.productId);return sum+(p?.quantity&&!p.inStock?p.price/p.quantity*i.quantity:0);},0);
 const total=[...products.values()].filter(p=>!p.inStock).reduce((sum,p)=>sum+p.price,0);
 const food=[...products.values()].filter(p=>p.category==='food'&&!p.inStock).reduce((sum,p)=>sum+p.price,0);
 return {products,used,amount,total,food,items:total-food};
}
export function validateProvisions(d){
 const errors=[],p=d.provisions;
 if(!p)return errors;
 if(!Array.isArray(p.products)||!Array.isArray(p.daily)||!Array.isArray(p.rewards))return ['provisions: products/daily/rewards 배열 필요'];
 const ids=new Set(),productMap=new Map(),groupIds=new Set(),days=dates(d.camp),actIds=new Set(d.schedule.map(x=>x.id));
 for(const x of p.products){
  if(typeof x.id!=='string'||ids.has(x.id))errors.push('구매 품목 ID 오류: '+x.id);
  ids.add(x.id);productMap.set(x.id,x);
  if(!x.name||!['food','item'].includes(x.category)||!Number.isInteger(x.price)||x.price<0||!(x.quantity===null||Number.isInteger(x.quantity)&&x.quantity>0))errors.push('구매 품목 정보 오류: '+x.id);
  if(x.inStock!==undefined&&typeof x.inStock!=='boolean')errors.push('재고 표시 오류: '+x.id);
  if(x.link&&!safeUrl(x.link))errors.push('구매 링크 오류: '+x.id);
  if(!Array.isArray(x.variants))errors.push('구매 품목 세부 구성 오류: '+x.id);
  else if(x.variants.length&&(new Set(x.variants.map(v=>v.id)).size!==x.variants.length||x.variants.some(v=>!v.id||!v.name||!Number.isInteger(v.quantity)||v.quantity<=0||(v.link&&!safeUrl(v.link)))||x.variants.reduce((a,v)=>a+v.quantity,0)!==x.quantity))errors.push('구매 품목 세부 수량 오류: '+x.id);
 }
 const used=new Map();
 for(const [type,groups] of [['daily',p.daily],['rewards',p.rewards]])for(const g of groups){
  if(!g.id||groupIds.has(g.id)||!g.title||!Array.isArray(g.items))errors.push('배분 항목 오류: '+g.id);
  groupIds.add(g.id);
  if(g.distribution!=null&&(g.distribution!=='one-per-question'||type!=='rewards'||g.questionCount==null))errors.push('상품 배분 방식 오류: '+g.id);
  if(g.questionCount!=null&&(!Number.isInteger(g.questionCount)||g.questionCount<=0||(g.distribution==='one-per-question'?g.items.reduce((n,i)=>n+i.quantity,0)!==g.questionCount:g.items.some(i=>i.quantity%g.questionCount!==0))))errors.push('문제별 상품 수량 오류: '+g.id);
  if(g.recipientCount!=null&&(!Number.isInteger(g.recipientCount)||g.recipientCount<=0||g.items.some(i=>i.quantity%g.recipientCount!==0)))errors.push('팀 상품 수량 오류: '+g.id);
  if(type==='daily'&&!days.includes(g.date)||type==='rewards'&&!actIds.has(g.activityId))errors.push('배분 날짜/활동 참조 오류: '+g.id);
  for(const i of g.items??[]){
   const x=productMap.get(i.productId);
   if(!x||!Number.isInteger(i.quantity)||i.quantity<=0){errors.push('배분 품목/수량 오류: '+g.id);continue;}
   const v=x.variants?.find(v=>v.id===i.variant);
   if((x.variants?.length&&!v)||(!x.variants?.length&&i.variant))errors.push('배분 세부 구성 오류: '+g.id);
   const key=x.id+'/'+(i.variant??'');const n=(used.get(key)??0)+i.quantity;used.set(key,n);
   const cap=v?.quantity??x.quantity;
   if(cap!=null&&n>cap)errors.push('구매 수량 초과: '+key);
  }
 }
 const balls=p.luckyBall??[],codes=new Set();let total=0;
 for(const b of balls){if(!/^(?:[A-Z]|[1-9][0-9]*)$/.test(b.code)||codes.has(b.code)||!b.name||!Number.isInteger(b.quantity)||b.quantity<=0||!Array.isArray(b.items)||b.items.reduce((n,i)=>n+i.quantity,0)!==b.quantity){errors.push('럭키볼 코드/수량 오류: '+b.code);continue;}codes.add(b.code);total+=b.quantity;
 for(const i of b.items){const x=productMap.get(i.productId),v=x?.variants?.find(v=>v.id===i.variant);if(!x||!Number.isInteger(i.quantity)||i.quantity<=0||(x.variants.length&&!v)||(!x.variants.length&&i.variant)){errors.push('럭키볼 품목 오류: '+b.code);continue;}const key=x.id+'/'+(i.variant??''),n=(used.get(key)??0)+i.quantity;used.set(key,n);if(n>(v?.quantity??x.quantity??Infinity))errors.push('구매 수량 초과: '+key);}}
 let draws=0;for(const g of p.rewards){if(g.draws==null)continue;const divisor=g.questionCount??g.recipientCount??1;if(!Number.isInteger(g.draws)||g.draws<=0||g.draws%divisor||g.items.length)errors.push('럭키볼 추첨 오류: '+g.id);draws+=g.draws;}
 if(draws>total)errors.push('럭키볼 수량 부족');
 return errors;
}
