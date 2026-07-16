(()=>{
const J=window.HML_JOBS||{},Q=window.HML_QUESTIONS||{},C=window.HML_CONFIG||{},BASE=window.HML_SITE_BASE||'';
const $=s=>document.querySelector(s);
let state={stage:'description',description:'',jobs:[],queue:[],questionIndex:0,current:null,common:{},estimate:null,aiOnline:null,session:crypto.randomUUID?crypto.randomUUID():String(Date.now())};
const skipPerJob=new Set(['access','parking','urgency']);
const commonQuestions=[
 {id:'moreJobs',scope:'common',label:'Is there anything else you would like done during the same visit?',options:[['no','No, that is everything'],['yes','Yes, add another job']]},
 {id:'postcode',scope:'common',label:'What is the postcode for the job?',type:'text',placeholder:'For example: SW6 4XX'},
 {id:'access',scope:'common',label:'How will access to the property work?',options:[['present','I will be present'],['tenant','Tenant access'],['concierge','Concierge or keys'],['vacant','Vacant property'],['unknown','Not sure yet']]},
 {id:'parking',scope:'common',label:'What parking is available near the property?',options:[['private','Private space'],['permit','Visitor permit'],['paid','Paid street parking'],['loading','Loading nearby'],['unknown','Not sure']]},
 {id:'urgency',scope:'common',label:'When would you like the work completed?',options:[['standard','I am flexible'],['soon','Within the next few days'],['urgent','Urgent review']]}
];

document.addEventListener('DOMContentLoaded',()=>{
 if(!$('#survey-form'))return;
 $('#survey-form').addEventListener('submit',submitTurn);
 $('#survey-restart').addEventListener('click',()=>reset(true));
 $('#survey-add-job').addEventListener('click',startAddJob);
 $('#survey-book').addEventListener('click',saveForBooking);
 const p=new URLSearchParams(location.search),d=p.get('description'),job=p.get('job'),pc=p.get('postcode');
 if(pc)state.common.postcode=pc.toUpperCase();
 if(job&&J[job]){state.jobs=[{id:job,qty:1,answers:{}}];state.description=J[job].name;prepareQueue();state.stage='questions';assistant(`I have added “${J[job].name}”. I will ask the details needed to estimate it.`);askCurrent();}
 else if(d){$('#survey-input').value=d;setTimeout(()=>$('#survey-form').requestSubmit(),100)}
 updateSummary();
});

function reset(confirmFirst=false){if(confirmFirst&&!confirm('Start the estimate again?'))return;state={stage:'description',description:'',jobs:[],queue:[],questionIndex:0,current:null,common:{},estimate:null,aiOnline:null,session:crypto.randomUUID?crypto.randomUUID():String(Date.now())};$('#survey-chat').innerHTML='';assistant('Hi. Tell me everything you would like done. You can include several unrelated jobs in one message.');setPrompt('What needs doing?','For example: fit two shelves, replace a kitchen tap and adjust a sticking door');$('#survey-final-actions').classList.add('hidden');updateSummary()}

async function submitTurn(e){e.preventDefault();const input=$('#survey-input'),raw=input.value.trim();if(!raw)return;input.value='';disable(true);user(raw);try{
 if(state.stage==='description'||state.stage==='addJob') await classify(raw,state.stage==='addJob');
 else await answerQuestion(raw);
}catch(err){assistant('I could not process that answer. Please try again or choose one of the options below.');}finally{disable(false)}}

async function classify(text,append){setStatus('Understanding the job list…');let result=null;try{result=await api({action:'start',description:text,existingJobs:append?state.jobs:[],session:state.session});state.aiOnline=true}catch{state.aiOnline=false}
 let found=[];
 if(result&&Array.isArray(result.jobs))found=result.jobs.filter(x=>J[x.id]).map(x=>({id:x.id,qty:clampQty(x.quantity),answers:{}}));
 if(!found.length)found=ruleMatch(text).map(id=>({id,qty:1,answers:{}}));
 if(!found.length)found=[{id:'mixed-handyman-visit',qty:1,answers:{}}];
 if(append){mergeJobs(found);state.description+=(state.description?' | ':'')+text}else{state.jobs=found;state.description=text}
 assistant(result?.assistantMessage||`I have identified ${found.length===1?'the job':'the jobs'} below. I will now ask the details that affect the visit.`);
 prepareQueue(append?found.map(x=>x.id):null);state.stage='questions';askCurrent();updateSummary();
 setMode(state.aiOnline?'Live AI connected':'Guided survey mode');
}

function mergeJobs(rows){for(const r of rows){const ex=state.jobs.find(x=>x.id===r.id);if(ex)ex.qty+=r.qty;else state.jobs.push(r)}}

function ruleMatch(text){const lower=text.toLowerCase(),scores=[];for(const j of Object.values(J)){let score=0;for(const a of [j.name,...(j.aliases||[])])if(lower.includes(a.toLowerCase()))score+=a.length+8;if(score)scores.push([score,j.id])}scores.sort((a,b)=>b[0]-a[0]);return [...new Set(scores.slice(0,10).map(x=>x[1]))]}

function prepareQueue(onlyIds=null){const rows=onlyIds?state.jobs.filter(x=>onlyIds.includes(x.id)):state.jobs;const q=[];for(const row of rows){const j=J[row.id];for(const key of j.questions||[]){if(skipPerJob.has(key))continue;if(row.answers[key]!==undefined)continue;const def=Q[key];if(!def)continue;q.push({id:key,scope:'job',jobId:row.id,label:personalise(def.label,j.name,key),type:def.type||'choice',options:def.options||null,min:def.min,max:def.max,placeholder:key==='quantity'?'Enter a number':''})}}
 for(const cq of commonQuestions){if(cq.id==='postcode'&&state.common.postcode)continue;if(state.common[cq.id]!==undefined)continue;q.push({...cq})}
 state.queue=q;state.questionIndex=0;state.current=q[0]||null;
}

function personalise(label,job,key){if(key==='quantity')return `How many are needed for “${job}”?`;return `${label} — ${job}`}

async function answerQuestion(raw){const q=state.current;if(!q)return;let value=raw,label=raw;
 const option=(q.options||[]).find(([v,l])=>raw===v||raw.toLowerCase()===l.toLowerCase());if(option){value=option[0];label=option[1]}
 const next=state.queue[state.questionIndex+1]||null;let ai=null;
 try{ai=await api({action:'turn',description:state.description,jobs:state.jobs.map(x=>({id:x.id,quantity:x.qty,answers:x.answers})),question:{id:q.id,label:q.label,options:q.options||[]},answer:label,nextQuestion:next?{id:next.id,label:next.label,options:next.options||[]}:null,session:state.session});state.aiOnline=true}catch{state.aiOnline=false}
 if(ai?.normalizedValue)value=ai.normalizedValue;
 storeAnswer(q,value,label);
 if(q.id==='moreJobs'&&value==='yes'){assistant(ai?.assistantMessage||'Of course. Describe the additional job or jobs.');state.stage='addJob';setPrompt('What else needs doing?','Describe the additional work');renderOptions([]);updateSummary();return}
 if(ai?.warning){assistant(ai.warning,'warning')}
 state.questionIndex++;state.current=state.queue[state.questionIndex]||null;
 if(state.current){assistant(ai?.nextQuestionText||state.current.label);setQuestionInput(state.current)}else{finishSurvey(ai?.assistantMessage)}
 updateSummary();setMode(state.aiOnline?'Live AI connected':'Guided survey mode')
}

function storeAnswer(q,value,label){if(q.scope==='job'){const row=state.jobs.find(x=>x.id===q.jobId);if(row){row.answers[q.id]=value;if(q.id==='quantity')row.qty=clampQty(value)}}else{state.common[q.id]=value;state.common[q.id+'Label']=label}}

function askCurrent(){if(!state.current){finishSurvey();return}assistant(state.current.label);setQuestionInput(state.current)}

function setQuestionInput(q){const isNumber=q.type==='number',isText=q.type==='text';$('#survey-input').type='text';$('#survey-input').inputMode=isNumber?'numeric':'text';$('#survey-input').placeholder=q.placeholder||(isText?'Type your answer':'Type an answer or choose below');$('#survey-label').textContent=q.label;renderOptions(q.options||[]);$('#survey-input').focus()}

function renderOptions(options){const wrap=$('#survey-options');wrap.innerHTML='';for(const [value,label] of options){const b=document.createElement('button');b.type='button';b.className='survey-option';b.textContent=label;b.onclick=()=>{$('#survey-input').value=value;$('#survey-form').requestSubmit()};wrap.appendChild(b)}}

function setPrompt(label,placeholder){$('#survey-label').textContent=label;$('#survey-input').placeholder=placeholder;renderOptions([]);$('#survey-input').focus()}

function finishSurvey(message){state.stage='complete';state.current=null;state.estimate=calculateEstimate();assistant(message||'That gives me enough information to build the guide estimate. Review the summary and price range on the right.');setPrompt('Add a note or use the buttons beside your estimate','The estimate is ready');$('#survey-input').disabled=true;$('#survey-send').disabled=true;$('#survey-final-actions').classList.remove('hidden');updateSummary();document.querySelector('.live-quote-card').scrollIntoView({behavior:'smooth',block:'start'})}

function startAddJob(){state.stage='addJob';state.estimate=null;$('#survey-input').disabled=false;$('#survey-send').disabled=false;$('#survey-final-actions').classList.add('hidden');assistant('What else would you like added to the same visit?');setPrompt('Describe the additional job','For example: also hang a mirror in the hallway')}

function calculateEstimate(){let minutes=0,matLow=0,matHigh=0,review=false,unsafe=false,notes=[];
 for(const row of state.jobs){const j=J[row.id];let m=j.baseMinutes+(Math.max(1,row.qty)-1)*Math.max(20,Math.round(j.baseMinutes*.65));let ml=j.materialLow*row.qty,mh=j.materialHigh*row.qty;const a=row.answers||{};
  if(a.access==='restricted')m*=1.25; if(a.access==='unknown')m*=1.08;
  if(a.condition==='average')m*=1.15; if(a.condition==='poor')m*=1.4; if(a.condition==='unknown')m*=1.08;
  if(a.area==='tiny')m*=.8; if(a.area==='medium')m*=1.55; if(a.area==='large')m*=2.35;
  if(a.pattern==='brick')m*=1.15; if(a.pattern==='complex')m*=1.45;
  if(a.wall==='masonry'||a.wall==='stud')m+=10*row.qty; if(a.wall==='tile')m+=25*row.qty;
  if(a.weight==='medium')m*=1.12; if(a.weight==='heavy')m*=1.35;
  if(a.ceiling==='high')m*=1.35; if(a.ceiling==='fragile')m*=1.25;
  if(a.wallFix==='yes')m+=20*row.qty;
  if(a.disposal==='yes'){m+=20;ml+=10;mh+=40}
  if(a.supply==='business'||a.supply==='advice'){ml+=j.suppliedItemLow*row.qty;mh+=j.suppliedItemHigh*row.qty}
  if(a.isolation==='no'){m+=35;review=true;notes.push('Water isolation needs review')}
  if(a.connections==='partial'){m+=45;review=true} if(a.connections==='no'){review=true;notes.push('New connections are outside a simple installation estimate')}
  if(j.electrical){if(['intermittent','fault'].includes(a.electricalCondition)){review=true}if(['bathroom','outside'].includes(a.location))review=true;if(['tripping','burning'].includes(a.symptoms)){unsafe=true;review=true}}
  review=review||j.specialistReview;minutes+=m;matLow+=ml;matHigh+=mh;
 }
 const access=state.common.access;if(access==='tenant'||access==='concierge')minutes+=15;if(access==='unknown')minutes+=10;
 minutes=Math.max(45,Math.round(minutes*.9/5)*5);const labour=labourCost(minutes),travel=travelCost(state.common.postcode),parking=parkingCost(state.common.parking,minutes);const low=Math.round(labour+matLow+travel+parking.low),high=Math.round(labour+matHigh+travel+parking.high);
 return{minutes,labour,materialsLow:Math.round(matLow),materialsHigh:Math.round(matHigh),travel,parkingLow:parking.low,parkingHigh:parking.high,low,high,review,unsafe,notes};
}

function labourCost(m){if(m<=60)return C.firstHour;if(m<=240)return Math.max(C.firstHour,C.firstHour+Math.ceil((m-60)/30)*C.additionalHalfHour);if(m<=300)return C.halfDay;return Math.ceil(m/480)*C.fullDay}

function travelCost(raw){const pc=String(raw||'').toUpperCase().replace(/\s/g,'').match(/^(SW\d{1,2}|NW\d{1,2}|W\d{1,2})/);if(!pc)return 25;const b=C.bands?.[pc[1]];return b==='core'?0:b==='near'?15:30}

function parkingCost(v,m){const h=Math.max(1,Math.ceil(m/60));if(v==='private'||v==='permit')return{low:0,high:0};if(v==='paid')return{low:h*4,high:h*9};if(v==='loading')return{low:0,high:h*4};return{low:0,high:h*7}}

function updateSummary(){const list=$('#live-job-list');if(!state.jobs.length)list.innerHTML='<p class="muted">Your jobs will appear here as they are identified.</p>';else list.innerHTML=state.jobs.map(r=>`<div class="live-job"><span>${r.qty} ×</span><strong>${esc(J[r.id]?.name||r.id)}</strong>${J[r.id]?.specialistReview?'<small>Review may be required</small>':''}</div>`).join('');
 const details=[];if(state.common.postcode)details.push(['Postcode',state.common.postcode]);if(state.common.accessLabel)details.push(['Access',state.common.accessLabel]);if(state.common.parkingLabel)details.push(['Parking',state.common.parkingLabel]);if(state.common.urgencyLabel)details.push(['Timing',state.common.urgencyLabel]);$('#live-details').innerHTML=details.map(([a,b])=>`<div class="summary-line"><span>${esc(a)}</span><strong>${esc(b)}</strong></div>`).join('');
 const e=state.estimate,box=$('#live-estimate');if(!e){box.className='live-estimate';box.innerHTML='<small>Guide estimate</small><strong>Not calculated yet</strong><span>Complete the questions to build the estimate.</span>'}else if(e.unsafe){box.className='live-estimate warning';box.innerHTML=`<small>Safety review</small><strong>Electrician review required</strong><span>${fmt(e.minutes)} has been allowed for assessment, but a normal repair price is not promised for unsafe symptoms.</span>`}else{box.className='live-estimate'+(e.review?' warning':'');box.innerHTML=`<small>Guide estimate</small><strong>£${e.low}–£${e.high}</strong><span>${fmt(e.minutes)} expected visit time${e.review?' · review before confirmation':''}</span><div class="estimate-breakdown"><span>Labour <b>£${e.labour}</b></span><span>Materials <b>£${e.materialsLow}–£${e.materialsHigh}</b></span><span>Travel and parking <b>£${e.travel+e.parkingLow}–£${e.travel+e.parkingHigh}</b></span></div>`}}

function saveForBooking(){if(!state.estimate)return;localStorage.setItem('hmlBookingDraft',JSON.stringify({description:buildDescription(),jobs:state.jobs,postcode:state.common.postcode||'',parking:state.common.parking||'unknown',access:state.common.access||'',estimate:state.estimate,answers:{common:state.common,jobs:state.jobs},createdAt:new Date().toISOString()}));location.href=BASE+'/booking.html'}

function buildDescription(){return state.jobs.map(r=>`${r.qty} × ${J[r.id]?.name||r.id}`).join('; ')+(state.description?`. Original description: ${state.description}`:'')}

async function api(body){
 const endpoint=C.aiApi||'/api/ai-survey';
 const url=/^https?:\/\//i.test(endpoint)?endpoint:BASE+endpoint;
 const r=await fetch(url,{
  method:'POST',
  headers:{'content-type':'application/json'},
  body:JSON.stringify(body)
 });
 const d=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(d.error||'AI unavailable');
 return d
}

function assistant(text,type=''){const el=document.createElement('div');el.className='chat-bubble assistant'+(type?' '+type:'');el.innerHTML=`<p>${esc(text)}</p>`;$('#survey-chat').appendChild(el);scrollChat()}

function user(text){const el=document.createElement('div');el.className='chat-bubble user';el.innerHTML=`<p>${esc(displayValue(text))}</p>`;$('#survey-chat').appendChild(el);scrollChat()}

function displayValue(v){if(state.current?.options){const x=state.current.options.find(o=>o[0]===v);if(x)return x[1]}return v}

function scrollChat(){const c=$('#survey-chat');c.scrollTop=c.scrollHeight}

function disable(v){$('#survey-send').disabled=v;$('#survey-input').disabled=v;setStatus(v?'Working…':'Answer in your own words or choose an option.')}

function setStatus(s){$('#survey-status').textContent=s}

function setMode(s){$('#ai-mode').textContent=s}

function clampQty(v){const n=parseInt(v,10);return Number.isFinite(n)?Math.max(1,Math.min(30,n)):1}

function fmt(m){if(m<60)return `${m} minutes`;const h=Math.floor(m/60),r=m%60;return `${h} hr${h===1?'':'s'}${r?' '+r+' min':''}`}

function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}
})();
