"use strict";
{
const $=id=>document.getElementById(id), main=$("main");
const KEY="plus2-one-mark-v1", EXAM=new Date(2027,2,12);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Al_2O_3 and Ag^+ or ^{2-} in the data become real subscripts and superscripts
const fmt=s=>esc(s).replace(/·/g,"\u2009·\u2009").replace(/_\{([^}]+)\}|_(\w)/g,(m,a,b)=>`<sub>${a||b}</sub>`).replace(/\^\{([^}]+)\}|\^([+\-\w])/g,(m,a,b)=>`<sup>${(a||b).replace("-","−")}</sup>`);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
let store={}, saveOK=true;               // store: question id -> [times right, times wrong, last answer right 1/0, time]
try{store=clean(JSON.parse(localStorage.getItem(KEY)||"{}"))}catch{saveOK=false}
function clean(o){const r={};for(const[k,v]of Object.entries(o||{}))if(/^[a-z]{3}-u\d\d-[a-z]\d\d$/.test(k)&&Array.isArray(v)&&v.length===4&&v.every(n=>Number.isFinite(n)&&n>=0))r[k]=v;return r}
function save(){try{localStorage.setItem(KEY,JSON.stringify(store));saveOK=true}catch{saveOK=false}}
const get=u=>fetch(u).then(r=>{if(!r.ok)throw Error(u);return r.json()});
let subjects, unit, exams, run=null;

const css=q=>q.kind==="practice"?"practice":q.kind==="exam"?"outside":q.exams.length?"exam":"book";
const label=q=>({practice:"Extra practice",outside:"Public exam, not in book-back: "+q.exams.join(", "),exam:"Public exam: "+q.exams.join(", "),book:"Book-back, not asked so far"}[css(q)]);
const isWrong=q=>store[q.id]&&!store[q.id][2];
const MODES=[
 ["all","All questions","","Book-back order, then extras",q=>true],
 ["exam","Asked in public exams","exam","Gold: book-back. Red: outside it",q=>q.exams.length],
 ["fresh","Book-back, not asked so far","book","Could come next",q=>q.kind==="book"&&!q.exams.length],
 ["repeat","Asked more than once","exam","Repeats across papers",q=>q.exams.length>1],
 ["practice","Extra practice","practice","New angles and assertion–reason",q=>q.kind==="practice"],
 ["mistakes","My mistakes","","Leaves this list once you get it right",isWrong]];

function days(){const t=new Date();const n=Math.round((EXAM-new Date(t.getFullYear(),t.getMonth(),t.getDate()))/864e5);$("days").textContent=n>1?`${n} days to the Chemistry exam`:n===1?"Chemistry exam tomorrow":n===0?"Chemistry exam today":""}
function show(html){main.innerHTML=html;scrollTo(0,0)}

function home(){
 const c=subjects.subjects[0];
 show(`<h1>Chemistry one-marks</h1><p>Every question tells you why each option is right or wrong. Keep your textbook beside you: the number on each question shows which book-back question to read next.</p>
 <ul class="units">${c.units.map(u=>`<li>${u.file?`<a class="unit" href="#chemistry-${u.n}"><b>${u.n}. ${esc(u.title)}</b><span>Start</span></a>`:`<div class="unit off"><span>${u.n}. ${esc(u.title)}</span><span>Coming</span></div>`}</li>`).join("")}</ul>
 <p class="soft" style="margin-top:20px">Physics and Maths will be added after Chemistry.</p>
 <h2>Move my progress</h2><p>Scores stay on this device. To carry them to another one, copy the code here and paste it there.</p>
 <div class="row"><button class="btn" id="copy">Copy my code</button></div>
 <p style="margin-top:14px"><label for="code">Code</label></p><textarea id="code" spellcheck="false" autocomplete="off"></textarea>
 <div class="row" style="margin-top:10px"><button class="btn alt" id="load">Add this code to my scores</button></div><p class="msg" id="msg" role="status"></p>`);
 $("copy").onclick=async()=>{const s="P2:"+btoa(JSON.stringify(store));$("code").value=s;try{await navigator.clipboard.writeText(s);$("msg").textContent="Copied. Paste it on the other device."}catch{$("code").select();$("msg").textContent="Select the code above and copy it."}};
 $("load").onclick=()=>{try{const s=$("code").value.trim();if(!s.startsWith("P2:"))throw 0;const o=clean(JSON.parse(atob(s.slice(3))));let n=0;for(const k in o)if(!store[k]||o[k][3]>store[k][3]){store[k]=o[k];n++}save();$("msg").textContent=n?`Added scores for ${n} question${n>1?"s":""}.`:"Nothing new in this code."}catch{$("msg").textContent="That code is not complete. Copy it again from the other device."}};
}

function unitPage(){
 const Q=unit.questions,done=Q.filter(q=>store[q.id]).length,right=Q.filter(q=>store[q.id]&&store[q.id][2]).length;
 const never=Q.filter(q=>q.kind==="book"&&!q.exams.length).length;
 const byId=Object.fromEntries(Q.map(q=>[q.id,q]));
 show(`<h1>${unit.unit}. ${esc(unit.title)}</h1><p>${right} of ${Q.length} right at the last try. ${done?`${Q.length-done} not tried yet.`:""}</p><div class="bar"><i style="width:${100*right/Q.length}%"></i></div>
 ${saveOK?"":'<p class="msg">This browser is not saving scores. Turn off private browsing to keep them.</p>'}
 <ul class="modes">${MODES.map(([id,t,c,d,f])=>{const n=Q.filter(f).length;return`<li><button class="mode ${c}" data-m="${id}" ${n?"":"disabled"}><span><b>${t}</b><small>${d}</small></span><span>${n}</span></button></li>`}).join("")}
 <li><button class="mode" data-m="mock"><span><b>Mock test</b><small>Answers shown only at the end</small></span><span>15</span></button></li></ul>
 <h2>What the exams have asked from this unit</h2>
 <p>All ${exams.papers.length} papers from ${exams.papers[0].name} to ${exams.papers.at(-1).name} had exactly one book-back one-mark from this unit. Only bauxite has been repeated. ${never} of the ${unit.bookBackCount} book-back questions have not been asked so far.</p>
 <table class="trend"><thead><tr><th>Exam</th><th>Q no.</th><th>Topic tested</th></tr></thead><tbody>${exams.papers.flatMap(p=>p.questions.map(x=>{const q=byId[x.id];return`<tr><td>${esc(p.name)}</td><td>${x.no}</td><td>${esc(q.topic)}${q.bookBack?` (book-back ${q.bookBack})`:' <span class="tag outside">Not in book-back</span>'}</td></tr>`})).join("")}</tbody></table>`);
 main.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>start(b.dataset.m));
}

function start(m){
 const Q=unit.questions;let list;
 if(m==="mock"){const a=shuffle(Q.filter(q=>q.exams.length)).slice(0,6),b=shuffle(Q.filter(q=>q.kind==="book"&&!q.exams.length)).slice(0,5),c=shuffle(Q.filter(q=>q.kind==="practice")).slice(0,4);list=shuffle([...a,...b,...c])}
 else list=Q.filter(MODES.find(x=>x[0]===m)[4]);
 run={m,mock:m==="mock",i:0,items:list.map(q=>({q,order:shuffle([0,1,2,3]),pick:null})),end:false};
 history.pushState(null,"","#chemistry-"+unit.unit+"-quiz");quiz();
}
function record(it){const s=store[it.q.id]||[0,0,0,0],ok=it.pick===0;store[it.q.id]=[s[0]+(ok?1:0),s[1]+(ok?0:1),ok?1:0,Date.now()];save()}

function quiz(){
 const it=run.items[run.i],q=it.q,open=it.pick!==null&&(!run.mock||run.end),n=run.items.length,last=run.i===n-1;
 const state=x=>x.pick===null||(run.mock&&!run.end)?"":x.pick===0?"right":"wrong";
 show(`<div class="quiz"><section><div class="row" style="justify-content:space-between"><span class="soft">Question ${run.i+1} of ${n}</span><a href="#chemistry-${unit.unit}" id="quit">Leave</a></div>
 <div class="bar" style="max-width:none"><i style="width:${100*(run.i+1)/n}%"></i></div>
 <div class="row">${run.mock&&!run.end?'<span class="tag book">Mock test</span>':`<span class="tag ${css(q)}">${esc(label(q))}</span>`}${q.bookBack?`<span class="soft">Unit ${unit.unit}, book-back ${q.bookBack}</span>`:""}</div>
 <p class="stem ${run.mock&&!run.end?"":["exam","outside"].includes(css(q))?css(q):""}" id="stem">${fmt(q.q)}</p>
 <div class="opts" role="group" aria-labelledby="stem">${it.order.map((o,k)=>{const x=q.options[o],c=open?(o===0?"right":o===it.pick?"wrong":""):"";return`<button class="opt ${c}" data-o="${o}" ${open?"disabled":""} ${!open&&it.pick===o?'aria-pressed="true" style="border-color:var(--copper);background:var(--field)"':""}><b>${"ABCD"[k]}</b><span>${fmt(x.t)}${open&&o===0?" <strong>(correct)</strong>":open&&o===it.pick?" <strong>(your answer)</strong>":""}</span>${open?`<span class="why">${fmt(x.why)}</span>`:""}</button>`}).join("")}</div>
 ${open?`<p class="verdict ${it.pick===0?"y":"n"}" id="verdict">${it.pick===0?"Right":"Not this one"}</p><div class="trick"><b>Trick to remember</b>${fmt(q.trick)}</div>`:""}
 <div class="row nav"><button class="btn alt" id="prev" ${run.i?"":"disabled"}>Back</button><button class="btn" id="next">${last?(run.mock&&!run.end?"Finish test":"See result"):open||run.mock?"Next":"Skip"}</button></div></section>
 <aside class="side"><b>Questions</b><div class="dots">${run.items.map((x,k)=>`<button class="dot ${state(x)||(run.mock&&!run.end?(x.pick===null?"book":"practice"):css(x.q))}" data-i="${k}" ${k===run.i?'aria-current="true"':""} aria-label="Question ${k+1}">${k+1}</button>`).join("")}</div><p class="soft">Keys: A to D to answer, Enter for next, left arrow to go back.</p></aside></div>`);
 main.querySelectorAll("[data-o]").forEach(b=>b.onclick=()=>choose(+b.dataset.o));
 main.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{run.i=+b.dataset.i;quiz()});
 $("prev").onclick=()=>{run.i--;quiz()};$("next").onclick=next;
}
function choose(o){const it=run.items[run.i];if(it.pick!==null&&(!run.mock||run.end))return;it.pick=o;if(!run.mock)record(it);const y=scrollY;quiz();scrollTo(0,y);if(!run.mock){$("live").textContent=o===0?"Right":"Not right. The correct answer is marked.";$("verdict").scrollIntoView({block:"nearest"});$("next").focus({preventScroll:true})}}
function next(){if(run.i<run.items.length-1){run.i++;quiz();return}if(run.mock&&!run.end){run.end=true;run.items.filter(x=>x.pick!==null).forEach(record)}result()}
function result(){
 const a=run.items,r=a.filter(x=>x.pick===0).length,bad=a.filter(x=>x.pick!==0);
 show(`<h1>${r} out of ${a.length}</h1><p>${bad.length?`Look again at the ${bad.length} you missed or skipped. They are listed below.`:"Full marks. Try the mock test again tomorrow to make it stick."}</p>
 <ul class="modes">${bad.map(x=>`<li><button class="mode ${css(x.q)}" data-i="${a.indexOf(x)}"><span><b>${esc(x.q.topic)}</b><small>${x.q.bookBack?"Book-back "+x.q.bookBack:esc(label(x.q))}</small></span><span>${x.pick===null?"Skipped":"Missed"}</span></button></li>`).join("")}</ul>
 <div class="row nav"><button class="btn" id="again">Try again</button><a class="btn alt" style="text-decoration:none" href="#chemistry-${unit.unit}">Back to the unit</a></div>`);
 main.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{run.i=+b.dataset.i;quiz()});$("again").onclick=()=>start(run.m);
}
addEventListener("keydown",e=>{if(!run||!$("next")||e.ctrlKey||e.metaKey||e.altKey)return;const k="abcd".indexOf(e.key.toLowerCase());if(k>=0&&e.key.length===1){choose(run.items[run.i].order[k])}else if(e.key==="Enter"&&!/^(BUTTON|A)$/.test(document.activeElement.tagName))next();else if(e.key==="ArrowLeft"&&run.i){run.i--;quiz()}});

function route(){const h=location.hash.slice(1);if(h.endsWith("-quiz")&&run)return quiz();run=null;if(h.startsWith("chemistry-1"))unitPage();else home()}
addEventListener("hashchange",route);addEventListener("popstate",route);
days();
Promise.all([get("data/subjects.json"),get("data/chemistry/unit-01.json"),get("data/chemistry/exams.json")]).then(([s,u,e])=>{subjects=s;unit=u;exams=e;route()}).catch(()=>{show('<h1>Questions did not load</h1><p>Check the internet connection and open the page again.</p>')});
if("serviceWorker"in navigator&&location.protocol!=="file:")navigator.serviceWorker.register("sw.js").catch(()=>{});
}
