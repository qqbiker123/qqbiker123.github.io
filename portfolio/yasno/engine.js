import {MODULES,TASKS,BY_ID} from './content.js';
export const dayKey = (d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const uid = ()=>globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function freshState(){return {version:1,createdAt:new Date().toISOString(),skills:Object.fromEntries(MODULES.map(m=>[m.id,{level:1,mastered:[]}])),attempts:[],sessions:[],active:null,settings:{fontSize:'normal',reducedMotion:false}};}
export function validateState(s){
  if(!s||s.version!==1||!Array.isArray(s.attempts)||s.attempts.length>12000||!Array.isArray(s.sessions)||s.sessions.length>6000||!s.skills)throw new Error('Это не резервная копия Ясно версии 1.');
  const validDate=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
  for(const m of MODULES){const k=s.skills[m.id];if(!k||![1,2,3].includes(k.level)||!Array.isArray(k.mastered)||k.mastered.some(n=>![1,2,3].includes(n))||new Set(k.mastered).size!==k.mastered.length)throw new Error('В копии повреждён прогресс курса.');}
  for(const a of s.attempts){if(!a||!BY_ID[a.qId]||a.module!==BY_ID[a.qId].module||a.level!==BY_ID[a.qId].level||typeof a.correct!=='boolean'||typeof a.assisted!=='boolean'||!validDate(a.at)||typeof a.id!=='string'||!Number.isFinite(a.seconds)||a.seconds<0||!validDate(a.dueAt))throw new Error('В копии повреждены ответы.');}
  if(new Set(s.attempts.map(a=>a.id)).size!==s.attempts.length)throw new Error('В копии есть повторяющиеся записи.');
  for(const session of s.sessions){if(!session||!MODULES.some(m=>m.id===session.module)||typeof session.id!=='string'||!validDate(session.at)||!Array.isArray(session.attemptIds)||session.attemptIds.some(id=>!s.attempts.some(a=>a.id===id)))throw new Error('В копии повреждены занятия.');}
  if(s.active){
    const a=s.active;
    if(!MODULES.some(m=>m.id===a.module)||typeof a.id!=='string'||!['example','task','summary'].includes(a.phase)||![1,2,3].includes(a.level)||!Array.isArray(a.qIds)||a.qIds.length!==2||new Set(a.qIds).size!==2||a.qIds.some(id=>!BY_ID[id]||BY_ID[id].module!==a.module)||!Number.isInteger(a.index)||a.index<0||a.index>1||!Array.isArray(a.attemptIds)||a.attemptIds.length>2||a.attemptIds.some(id=>!s.attempts.some(x=>x.id===id))||typeof a.note!=='string'||a.note.length>2000||typeof a.clarified!=='boolean'||typeof a.checked!=='boolean'||!Number.isInteger(a.hints)||a.hints<0||a.hints>2||![null,'low','medium','high'].includes(a.confidence))throw new Error('В копии повреждено текущее занятие.');
    const q=BY_ID[a.qIds[a.index]],ids=q.options.map(o=>o.id);
    if(a.selection!==null&&(q.type==='single'?!ids.includes(a.selection):!Array.isArray(a.selection)||new Set(a.selection).size!==a.selection.length||a.selection.some(id=>!ids.includes(id))))throw new Error('В копии повреждён выбранный ответ.');
    if(a.checked&&!s.attempts.some(at=>at.id===a.attemptIds[a.index]&&at.qId===q.id))throw new Error('Не найден сохранённый ответ текущего занятия.');
    if(a.optionOrder)for(const id of a.qIds){const order=a.optionOrder[id];if(!Array.isArray(order)||order.length!==BY_ID[id].options.length||new Set(order).size!==order.length||order.some(v=>!BY_ID[id].options.some(o=>o.id===v)))throw new Error('В копии повреждён порядок вариантов.');}
  }
  const copy=JSON.parse(JSON.stringify(s));
  copy.settings={fontSize:s.settings?.fontSize==='large'?'large':'normal',reducedMotion:!!s.settings?.reducedMotion};
  return copy;
}
export function isCorrect(q,answer){
  if(q.type==='multi')return Array.isArray(answer)&&[...answer].sort().join('|')===[...q.answer].sort().join('|');
  if(q.type==='order')return Array.isArray(answer)&&answer.join('|')===q.answer.join('|');
  return answer===q.answer;
}
export function evidence(state,module,level){
  const found=state.attempts.filter(a=>a.module===module&&a.level===level&&a.correct&&!a.assisted);
  return {unique:new Set(found.map(a=>a.qId)).size,days:new Set(found.map(a=>dayKey(new Date(a.at)))).size};
}
export function practiceLevel(state,module){
  const current=state.skills[module].level;
  const recent=state.attempts.filter(a=>a.module===module).slice(-3);
  return recent.filter(a=>!a.correct).length>=2?Math.max(1,current-1):current;
}
export function skillProgress(state,module){
  const skill=state.skills[module];
  if(skill.mastered.length===3)return 100;
  const e=evidence(state,module,skill.level);
  return Math.round((skill.mastered.length*4+Math.min(4,e.unique))/12*100);
}
export function dueTasks(state,module,now=Date.now()){
  const latest=new Map();state.attempts.forEach(a=>latest.set(a.qId,a));
  return [...latest.values()].filter(a=>(!module||a.module===module)&&Date.parse(a.dueAt)<=now).sort((a,b)=>Date.parse(a.dueAt)-Date.parse(b.dueAt));
}
export function recommend(state){
  const due=dueTasks(state);
  if(due.length)return {module:due[0].module,reason:'Вернёмся к знакомому навыку и проверим, что сохранилось.'};
  if(!state.skills.meaning.mastered.includes(1))return {module:'meaning',reason:'Начнём с наглядных примеров про «все» и «некоторые».'};
  const unfinished=MODULES.filter(m=>state.skills[m.id].mastered.length<3);
  const candidates=unfinished.length?unfinished:MODULES;
  const lastDate=id=>{const found=state.sessions.filter(s=>s.module===id).at(-1);return found?Date.parse(found.at):0;};
  const sorted=[...candidates].sort((a,b)=>lastDate(a.id)-lastDate(b.id)||MODULES.indexOf(a)-MODULES.indexOf(b));
  return {module:sorted[0].id,reason:'Следующий небольшой шаг в вашем курсе.'};
}
export function selectTasks(state,module,now=Date.now(),random=Math.random){
  const level=practiceLevel(state,module);
  const chosen=[];
  const due=dueTasks(state,module,now).filter(a=>a.level<=state.skills[module].level);
  if(due.length)chosen.push(due[0].qId);
  while(chosen.length<2){
    const pool=TASKS.filter(q=>q.module===module&&q.level===level&&!chosen.includes(q.id));
    const seen=q=>state.attempts.filter(a=>a.qId===q.id).length;
    const min=Math.min(...pool.map(seen));
    const candidates=pool.filter(q=>seen(q)===min);
    chosen.push(candidates[Math.floor(random()*candidates.length)].id);
  }
  return chosen;
}
export function shuffled(ids,random=Math.random){const a=[...ids];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function startSession(state,module){
  const qIds=selectTasks(state,module);
  state.active={id:uid(),module,level:practiceLevel(state,module),startedAt:new Date().toISOString(),phase:'example',qIds,index:0,selection:null,clarified:false,exampleViewed:false,hints:0,confidence:null,note:'',checked:false,attemptIds:[],optionOrder:Object.fromEntries(qIds.map(id=>[id,shuffled(BY_ID[id].options.map(o=>o.id))]))};
  return state.active;
}
export function recordAnswer(state,seconds=0,now=new Date()){
  const active=state.active;
  if(active.checked)return state.attempts.find(a=>a.id===active.attemptIds[active.index]);
  const q=BY_ID[active.qIds[active.index]];
  const correct=isCorrect(q,active.selection);
  const assisted=active.clarified||active.hints>0||!!active.exampleViewed;
  const due=new Date(now);due.setDate(due.getDate()+(!correct||assisted?1:7));
  const attempt={id:uid(),sessionId:active.id,qId:q.id,module:q.module,level:q.level,at:now.toISOString(),correct,assisted,clarified:active.clarified,exampleViewed:!!active.exampleViewed,hints:active.hints,confidence:active.confidence,note:active.note.trim().slice(0,2000),seconds:Math.round(Math.max(0,Math.min(seconds,3600))),answer:active.selection,dueAt:due.toISOString()};
  state.attempts.push(attempt);active.attemptIds.push(attempt.id);active.checked=true;
  const skill=state.skills[q.module],e=evidence(state,q.module,skill.level);
  if(e.unique>=4&&e.days>=2&&!skill.mastered.includes(skill.level)){
    skill.mastered.push(skill.level);
    if(skill.level<3)skill.level++;
  }
  return attempt;
}
export function nextQuestion(state){
  const a=state.active;
  if(!a.checked)return;
  if(a.index===1){
    a.phase='summary';
    if(!state.sessions.some(s=>s.id===a.id))state.sessions.push({id:a.id,module:a.module,at:new Date().toISOString(),startedAt:a.startedAt,attemptIds:[...a.attemptIds]});
  }else{a.index++;a.selection=null;a.clarified=false;a.exampleViewed=false;a.hints=0;a.confidence=null;a.note='';a.checked=false;}
}
