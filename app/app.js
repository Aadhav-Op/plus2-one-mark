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
let subjects, units=[], exams, byId={}, all=[], run=null;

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

const card=(attr,c,t,d,n,off)=>`<li><button class="mode ${c}" ${attr} ${off?"disabled":""}><span><b>${t}</b>${d?`<small>${d}</small>`:""}</span><span>${n}</span></button></li>`;
const modeCards=Q=>MODES.map(([id,t,c,d,f])=>{const n=Q.filter(f).length;return card(`data-m="${id}"`,c,t,d,n,!n)}).join("");
const good=Q=>Q.filter(q=>store[q.id]&&store[q.id][2]).length;
const unitOf=q=>+q.id.slice(5,7);
const noSave=()=>saveOK?"":'<p class="msg">This browser is not saving scores. Turn off private browsing to keep them.</p>';

// Progress code: for each unit, one slot per question in file order. "." = not tried, else r or w plus the minute it was answered.
// New questions must therefore be added at the end of a unit file.
const T0=Date.UTC(2026,11,1);
const pack=()=>{const body=units.map(u=>u.questions.map(q=>{const v=store[q.id];return v?(v[2]?"r":"w")+Math.max(0,Math.floor((v[3]-T0)/6e4)).toString(36).padStart(4,"0").slice(-4):"."}).join("")).join("-");return`P3:${body}:${sum(body)}`};
const sum=t=>{let h=7;for(const c of t)h=(h*31+c.charCodeAt(0))%46656;return h.toString(36).padStart(3,"0")};
function unpack(t){t=t.replace(/\s+/g,"");const m=t.match(/^P3:([a-z0-9.\-]+):([a-z0-9]{3})$/);if(!m||sum(m[1])!==m[2])throw 0;const o={};m[1].split("-").forEach((b,i)=>{(b.match(/\.|[rw][a-z0-9]{4}/g)||[]).forEach((x,k)=>{const q=units[i]&&units[i].questions[k];if(q&&x!=="."){const ok=x[0]==="r";o[q.id]=[ok?1:0,ok?0:1,ok?1:0,T0+parseInt(x.slice(1),36)*6e4]}})});return clean(o)}

function home(){
 const bb=exams.papers.flatMap(p=>p.questions).filter(x=>byId[x.id].kind==="book").length,tot=exams.papers.length*15;
 show(`<h1>Chemistry one-marks</h1><p>${good(all)} of ${all.length} right at the last try. Every question tells you why each option is right or wrong. Keep your textbook beside you: the number on each question shows which book-back question to read next.</p><div class="bar"><i style="width:${100*good(all)/all.length}%"></i></div>${noSave()}
 <h2>Whole syllabus</h2><ul class="modes">${card('data-m="mock"',"","Full mock test","One question from each unit",15)}${MODES.filter(m=>["exam","repeat","fresh","mistakes"].includes(m[0])).map(([id,t,c,d,f])=>{const n=all.filter(f).length;return card(`data-m="${id}"`,c,t,d,n,!n)}).join("")}</ul>
 <h2>Units</h2><ul class="units">${units.map(u=>`<li><a class="unit" href="#chemistry-${u.unit}"><b>${u.unit}. ${esc(u.title)}</b><span>${good(u.questions)} / ${u.questions.length}</span></a></li>`).join("")}</ul>
 <h2>Practise a past exam</h2><p>Each one covers the same 15 topics as that paper, in the same order, with new questions. Of the ${tot} one-marks asked since March 2020, ${bb} came from the book-back.</p>
 <ul class="papers">${exams.papers.map((p,i)=>`<li><button class="paper" data-p="${i}">${esc(p.name)}</button></li>`).join("")}</ul>
 <p class="soft" style="margin-top:20px">Physics and Maths will be added after Chemistry.</p>
 <h2>Move my progress</h2><p>Scores stay on this device. To carry them to another one, copy the code here and paste it there.</p>
 <div class="row"><button class="btn" id="copy">Copy my code</button></div>
 <p style="margin-top:14px"><label for="code">Code</label></p><textarea id="code" spellcheck="false" autocomplete="off"></textarea>
 <div class="row" style="margin-top:10px"><button class="btn alt" id="load">Add this code to my scores</button></div><p class="msg" id="msg" role="status"></p>`);
 main.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>start(b.dataset.m,null));
 main.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>start("paper"+b.dataset.p,null));
 $("copy").onclick=async()=>{const s=pack();$("code").value=s;try{await navigator.clipboard.writeText(s);$("msg").textContent="Copied. Paste it on the other device."}catch{$("code").select();$("msg").textContent="Select the code above and copy it."}};
 $("load").onclick=()=>{try{const o=unpack($("code").value);let n=0;for(const k in o)if(!store[k]||o[k][3]>store[k][3]+59999){store[k]=o[k];n++}save();$("msg").textContent=n?`Added scores for ${n} question${n>1?"s":""}.`:"Nothing new in this code."}catch{$("msg").textContent="That code is not complete. Copy it again from the other device."}};
}

function unitPage(unit){
 const Q=unit.questions,done=Q.filter(q=>store[q.id]).length,right=good(Q);
 const never=Q.filter(q=>q.kind==="book"&&!q.exams.length).length;
 const rows=exams.papers.map(p=>({p,x:p.questions.filter(x=>unitOf(byId[x.id])===unit.unit)})),slots=rows.reduce((n,r)=>n+r.x.length,0),none=rows.filter(r=>!r.x.length).length;
 const rep=Q.filter(q=>q.exams.length>1);
 show(`<h1>${unit.unit}. ${esc(unit.title)}</h1><p>${right} of ${Q.length} right at the last try. ${done&&done<Q.length?`${Q.length-done} not tried yet.`:""}</p><div class="bar"><i style="width:${100*right/Q.length}%"></i></div>${noSave()}
 <ul class="modes">${modeCards(Q)}${card('data-m="mock"',"","Mock test","Answers shown only at the end",15)}</ul>
 <h2>What the exams have asked from this unit</h2>
 <p>The ${exams.papers.length} papers from ${exams.papers[0].name} to ${exams.papers.at(-1).name} asked ${slots} one-marks from this unit${none?`, and ${none} of them asked none`:", at least one every time"}. ${never} of the ${unit.bookBackCount} book-back questions have not been asked so far.${rep.length?` Asked more than once: ${rep.map(q=>esc(q.topic).toLowerCase()+(q.bookBack?` (book-back ${q.bookBack})`:"")).join(", ")}.`:""}</p>
 <table class="trend"><thead><tr><th>Exam</th><th>Q no.</th><th>Topic tested</th></tr></thead><tbody>${rows.flatMap(({p,x})=>x.map(x=>{const q=byId[x.id];return`<tr><td>${esc(p.name)}</td><td>${x.no}</td><td>${esc(q.topic)}${q.bookBack?` (book-back ${q.bookBack})`:' <span class="tag outside">Not in book-back</span>'}</td></tr>`})).join("")}</tbody></table>
 <p style="margin-top:22px"><a href="#home">All units</a></p>`);
 main.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>start(b.dataset.m,unit));
}

function start(m,unit){
 const Q=unit?unit.questions:all,pick=(f,n)=>shuffle(Q.filter(f)).slice(0,n);let list;
 if(m==="mock")list=unit?(()=>{const a=pick(q=>q.exams.length,6),b=pick(q=>q.kind==="book"&&!q.exams.length,5),c=pick(q=>q.kind==="practice",4),l=[...a,...b,...c];return shuffle([...l,...pick(q=>!l.includes(q),15-l.length)])})()
  :units.map(u=>{const r=Math.random(),k=r<.45?q=>q.exams.length:r<.85?q=>q.kind==="book"&&!q.exams.length:q=>q.kind==="practice";return shuffle(u.questions.filter(k))[0]||shuffle(u.questions)[0]});
 else if(m.startsWith("paper"))list=exams.papers[+m.slice(5)].questions.map(x=>byId[x.id]);
 else list=Q.filter(MODES.find(x=>x[0]===m)[4]);
 const back=unit?"#chemistry-"+unit.unit:"#home",paper=m.startsWith("paper")?exams.papers[+m.slice(5)].name:"";
 run={m,unit,back,paper,mock:m==="mock"||!!paper,i:0,items:list.map(q=>({q,order:shuffle([0,1,2,3]),pick:null})),end:false};
 history.pushState(null,"",(unit?back:"#chemistry")+"-quiz");quiz();
}
function record(it){const s=store[it.q.id]||[0,0,0,0],ok=it.pick===0;store[it.q.id]=[s[0]+(ok?1:0),s[1]+(ok?0:1),ok?1:0,Date.now()];save()}

function quiz(){
 const it=run.items[run.i],q=it.q,open=it.pick!==null&&(!run.mock||run.end),n=run.items.length,last=run.i===n-1;
 const state=x=>x.pick===null||(run.mock&&!run.end)?"":x.pick===0?"right":"wrong";
 show(`<div class="quiz"><section><div class="row" style="justify-content:space-between"><span class="soft">Question ${run.i+1} of ${n}</span><a href="${run.back}" id="quit">Leave</a></div>
 <div class="bar" style="max-width:none"><i style="width:${100*(run.i+1)/n}%"></i></div>
 <div class="row">${run.mock&&!run.end?'<span class="tag book">${run.paper?esc(run.paper)+" topics":"Mock test"}</span>':`<span class="tag ${css(q)}">${esc(label(q))}</span>`}<span class="soft">Unit ${unitOf(q)}${q.bookBack?`, book-back ${q.bookBack}`:""}</span></div>
 <p class="stem ${run.mock&&!run.end?"":["exam","outside"].includes(css(q))?css(q):""}" id="stem">${fmt(q.q)}</p>
 <div class="opts" role="group" aria-labelledby="stem">${it.order.map((o,k)=>{const x=q.options[o],c=open?(o===0?"right":o===it.pick?"wrong":""):"";return`<button class="opt ${c}" data-o="${o}" ${open?"disabled":""} ${!open&&it.pick===o?'aria-pressed="true" style="border-color:var(--copper);background:var(--field)"':""}><b>${"ABCD"[k]}</b><span>${fmt(x.t)}${open&&o===0?" <strong>(correct)</strong>":open&&o===it.pick?" <strong>(your answer)</strong>":""}</span>${open?`<span class="why">${fmt(x.why)}</span>`:""}</button>`}).join("")}</div>
 ${open?`<p class="verdict ${it.pick===0?"y":"n"}" id="verdict">${it.pick===0?"Right":"Not this one"}</p><div class="trick"><b>Trick to remember</b>${fmt(q.trick)}</div>${q.note?`<div class="trick note"><b>Check this</b>${fmt(q.note)}</div>`:""}`:""}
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
 show(`<h1>${r} out of ${a.length}</h1><p>${bad.length?`Look again at the ${bad.length} you missed or skipped. They are listed below.`:"Full marks. Try again tomorrow to make it stick."}</p>
 <ul class="modes">${bad.map(x=>`<li><button class="mode ${css(x.q)}" data-i="${a.indexOf(x)}"><span><b>${esc(x.q.topic)}</b><small>Unit ${unitOf(x.q)}, ${x.q.bookBack?"book-back "+x.q.bookBack:x.q.kind==="exam"?"public exam":"extra practice"}</small></span><span>${x.pick===null?"Skipped":"Missed"}</span></button></li>`).join("")}</ul>
 <div class="row nav"><button class="btn" id="again">Try again</button><a class="btn alt" style="text-decoration:none" href="${run.back}">${run.unit?"Back to the unit":"Home"}</a></div>`);
 main.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{run.i=+b.dataset.i;quiz()});$("again").onclick=()=>start(run.m,run.unit);
}
addEventListener("keydown",e=>{if(!run||!$("next")||e.ctrlKey||e.metaKey||e.altKey)return;const k="abcd".indexOf(e.key.toLowerCase());if(k>=0&&e.key.length===1){choose(run.items[run.i].order[k])}else if(e.key==="Enter"&&!/^(BUTTON|A)$/.test(document.activeElement.tagName))next();else if(e.key==="ArrowLeft"&&run.i){run.i--;quiz()}});

function route(){const h=location.hash.slice(1);if(h.endsWith("-quiz")&&run)return quiz();run=null;const m=h.match(/^chemistry-(\d+)/),u=m&&units.find(x=>x.unit===+m[1]);u?unitPage(u):home()}
addEventListener("hashchange",route);addEventListener("popstate",route);
days();
Promise.all([get("data/subjects.json"),get("data/chemistry/exams.json")]).then(async([s,e])=>{subjects=s;exams=e;units=await Promise.all(s.subjects[0].units.map(u=>get(u.file)));all=units.flatMap(u=>u.questions);byId=Object.fromEntries(all.map(q=>[q.id,q]));route()}).catch(()=>{show('<h1>Questions did not load</h1><p>Check the internet connection and open the page again.</p>')});
if("serviceWorker"in navigator&&location.protocol!=="file:")navigator.serviceWorker.register("sw.js").catch(()=>{});
}
