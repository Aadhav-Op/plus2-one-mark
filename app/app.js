"use strict";
{
const $=id=>document.getElementById(id), main=$("main");
const KEY="plus2-one-mark-v1";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Every subject: `x = 1` in the data becomes inline code. Science subjects: Al_2O_3 and Ag^+ or ^{2-} become subscripts and superscripts.
const sci=s=>esc(s).replace(/·/g,"\u2009·\u2009").replace(/_\{([^}]+)\}|_(\w)/g,(m,a,b)=>`<sub>${a||b}</sub>`).replace(/\^\{([^}]+)\}|\^([+\-\w])/g,(m,a,b)=>`<sup>${(a||b).replace("-","−")}</sup>`);
const fmt=s=>String(s).split("`").map((x,i)=>i%2?`<code>${esc(x)}</code>`:subj.format==="science"?sci(x):esc(x)).join("");
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
let store={}, saveOK=true;               // store: question id -> [times right, times wrong, last answer right 1/0, time]
try{store=clean(JSON.parse(localStorage.getItem(KEY)||"{}"))}catch{saveOK=false}
function clean(o){const r={};for(const[k,v]of Object.entries(o||{}))if(/^[a-z]{3}-u\d\d-[a-z]\d\d$/.test(k)&&Array.isArray(v)&&v.length===4&&v.every(n=>Number.isFinite(n)&&n>=0))r[k]=v;return r}
function save(){try{localStorage.setItem(KEY,JSON.stringify(store));saveOK=true}catch{saveOK=false}}
const get=u=>fetch(u).then(r=>{if(!r.ok)throw Error(u);return r.json()});
let subjects, coming=[], subj, orig=null, units=[], exams, byId={}, all=[], run=null;
const loaded={};                         // subject id -> its question data, fetched the first time it is needed
async function load(id){const S=subjects.find(x=>x.id===id);if(!loaded[id]){const[e,o,...u]=await Promise.all([get(S.exams),S.originals?get(S.originals):null,...S.units.map(x=>get(x.file))]);loaded[id]={S,exams:e,orig:o,units:u,all:u.flatMap(x=>x.questions)}}return loaded[id]}
async function use(id){const d=await load(id);subj=d.S;exams=d.exams;orig=d.orig;units=d.units;all=d.all;byId=Object.fromEntries(all.map(q=>[q.id,q]))}

const css=q=>q.kind==="practice"?"practice":q.kind==="exam"?"outside":q.exams.length?"exam":"book";
const label=q=>({practice:"New question",outside:"Public exam, not in book-back: "+q.exams.join(", "),exam:"Public exam: "+q.exams.join(", "),book:"Book-back, not asked so far"}[css(q)]);
const isWrong=q=>store[q.id]&&!store[q.id][2];
const MODES=[
 ["all","All questions","","Book-back order, then extras",q=>true],
 ["exam","Asked in public exams","exam","Gold: book-back. Red: outside it",q=>q.exams.length],
 ["fresh","Book-back, not asked so far","book","Could come next",q=>q.kind==="book"&&!q.exams.length],
 ["repeat","Asked more than once","exam","Repeats across papers",q=>q.exams.length>1],
 ["practice","New questions","practice","New angles and assertion–reason",q=>q.kind==="practice"],
 ["mistakes","My mistakes","","Leaves this list once you get it right",isWrong]];

const left=S=>{const t=new Date(),[y,m,d]=S.examDate.split("-").map(Number);return Math.round((new Date(y,m-1,d)-new Date(t.getFullYear(),t.getMonth(),t.getDate()))/864e5)};
const leftText=n=>n>1?`${n} days to go`:n===1?"Exam tomorrow":n===0?"Exam today":"Exam over";
function head(S){$("days").textContent=S?`${S.title}: ${leftText(left(S)).toLowerCase()}`:""}
function show(html){main.innerHTML=html;scrollTo(0,0)}

const card=(attr,c,t,d,n,off)=>`<li><button class="mode ${c}" ${attr} ${off?"disabled":""}><span><b>${t}</b>${d?`<small>${d}</small>`:""}</span><span>${n}</span></button></li>`;
const modeCards=Q=>MODES.map(([id,t,c,d,f])=>{const n=Q.filter(f).length;return card(`data-m="${id}"`,c,t,d,n,!n)}).join("");
const good=Q=>Q.filter(q=>store[q.id]&&store[q.id][2]).length;
const unitOf=q=>+q.id.slice(5,7);
const noSave=()=>saveOK?"":'<p class="msg">This browser is not saving scores. Turn off private browsing to keep them.</p>';

// Progress code, one part per subject: "che=..;csc=..". In each part every unit has one slot per question, in file order:
// "." = not tried, else r or w plus the minute it was answered. New questions must therefore be added at the end of a unit file.
const T0=Date.UTC(2026,11,1);
const sum=t=>{let h=7;for(const c of t)h=(h*31+c.charCodeAt(0))%46656;return h.toString(36).padStart(3,"0")};
const packOne=U=>U.map(u=>u.questions.map(q=>{const v=store[q.id];return v?(v[2]?"r":"w")+Math.max(0,Math.floor((v[3]-T0)/6e4)).toString(36).padStart(4,"0").slice(-4):"."}).join("").replace(/\.+$/,"")).join("-").replace(/-+$/,"");
// Exact questions have ids like cho-u01-q08 (book) and chp-u09-q13 (9th paper in the list, question 13).
const oid=(S,t,u,n)=>`${S.code.slice(0,2)}${t}-u${String(u).padStart(2,"0")}-q${String(n).padStart(2,"0")}`;
const slots=(S,t,U,n)=>Array.from({length:U},(_,u)=>({questions:Array.from({length:n},(_,k)=>({id:oid(S,t,u+1,k+1)}))}));
async function groups(){const g={};for(const S of subjects){g[S.code]=(await load(S.id)).units;const c=S.code.slice(0,2);g[c+"o"]=slots(S,"o",S.units.length,40);g[c+"p"]=slots(S,"p",60,20)}return g}
async function pack(){const p=[],G=await groups();for(const c in G)if(Object.keys(store).some(k=>k.startsWith(c+"-")))p.push(c+"="+packOne(G[c]));const b=p.join(";");return`P4:${b}:${sum(b)}`}
async function unpack(t){t=t.replace(/\s+/g,"");const m=t.match(/^P([34]):([a-z0-9.=;\-]*):([a-z0-9]{3})$/);if(!m||sum(m[2])!==m[3])throw 0;const o={},G=await groups();
 for(const part of(m[1]==="3"?"che="+m[2]:m[2]).split(";")){const[c,b]=part.split("="),U=G[c];if(!U||!b)continue;
  b.split("-").forEach((x,i)=>{(x.match(/\.|[rw][a-z0-9]{4}/g)||[]).forEach((y,k)=>{const q=U[i]&&U[i].questions[k];if(q&&y!=="."){const ok=y[0]==="r";o[q.id]=[ok?1:0,ok?0:1,ok?1:0,T0+parseInt(y.slice(1),36)*6e4]}})})}
 return clean(o)}
const rightIn=S=>Object.keys(store).filter(k=>k.startsWith(S.code+"-")&&store[k][2]).length;

function menu(){
 head(null);
 show(`<h1>Plus 2 one-marks</h1><p>Choose a subject. Every question tells you why each option is right or wrong, and gives a trick to remember it.</p>${noSave()}
 <ul class="subjects">${subjects.map(S=>`<li><a class="subject" href="#${S.id}"><b>${esc(S.title)}</b><span>${leftText(left(S))}</span><span>${rightIn(S)} of ${S.count} right</span><i class="bar"><i style="width:${100*rightIn(S)/S.count}%"></i></i></a></li>`).join("")}</ul>
 ${coming.length?`<p class="soft" style="margin-top:20px">Coming next: ${coming.map(esc).join(", ")}.</p>`:""}
 <p><a href="#files">My books and papers on this device</a></p>
 <h2>Move my progress</h2><p>Scores stay on this device. To carry them to another one, copy the code here and paste it there. One code holds all subjects.</p>
 <div class="row"><button class="btn" id="copy">Copy my code</button></div>
 <p style="margin-top:14px"><label for="code">Code</label></p><textarea id="code" spellcheck="false" autocomplete="off"></textarea>
 <div class="row" style="margin-top:10px"><button class="btn alt" id="load">Add this code to my scores</button></div><p class="msg" id="msg" role="status"></p>`);
 const all=Promise.all(subjects.map(S=>load(S.id))).catch(()=>{});
 let ready="";all.then(pack).then(s=>{ready=s}).catch(()=>{});
 $("copy").onclick=async()=>{const s=ready||await pack();$("code").value=s;try{await navigator.clipboard.writeText(s);$("msg").textContent="Copied. Paste it on the other device."}catch{$("code").select();$("msg").textContent="Select the code above and copy it."}};
 $("load").onclick=async()=>{try{const o=await unpack($("code").value);let n=0;for(const k in o)if(!store[k]||o[k][3]>store[k][3]+59999){store[k]=o[k];n++}save();ready=await pack();$("msg").textContent=n?`Added scores for ${n} question${n>1?"s":""}.`:"Nothing new in this code."}catch{$("msg").textContent="That code is not complete. Copy it again from the other device."}};
}

function home(){
 head(subj);const W=subj.unitWord;
 const bb=exams.papers.flatMap(p=>p.questions).filter(x=>byId[x.id].kind==="book").length,tot=exams.papers.length*15;
 show(`<p><a href="#home">All subjects</a></p><h1>${esc(subj.title)}</h1><p>${good(all)} of ${all.length} right at the last try. Keep your textbook beside you: the number on each question shows which book-back question to read next.</p><div class="bar"><i style="width:${100*good(all)/all.length}%"></i></div>${noSave()}
 <h2>Whole syllabus</h2><ul class="modes">${card('data-m="mock"',"","Full mock test",units.length===15?"One question from each "+W.toLowerCase():"Spread over all the "+W.toLowerCase()+"s",15)}${MODES.filter(m=>["exam","repeat","fresh","mistakes"].includes(m[0])).map(([id,t,c,d,f])=>{const n=all.filter(f).length;return card(`data-m="${id}"`,c,t,d,n,!n)}).join("")}</ul>
 <h2>${W}s</h2><ul class="units">${units.map(u=>`<li><a class="unit" href="#${subj.id}-${u.unit}"><b>${u.unit}. ${esc(u.title)}</b><span>${good(u.questions)} / ${u.questions.length}</span></a></li>`).join("")}</ul>
 ${orig?`<h2>Original exam papers</h2><p>The exact paper, shown from your own PDF. Answers come at the end.</p><ul class="papers">${Object.keys(orig.papers).map(n=>`<li><a class="paper" href="#${subj.id}-paper-${exams.papers.findIndex(p=>p.name===n)+1}">${esc(n)}</a></li>`).join("")}</ul>`:""}
 <h2>Practise a past exam</h2><p>Each one covers the same 15 topics as that paper, in the same order, with new questions. Of the ${tot} one-marks asked since March 2020, ${bb} came from the book-back.</p>
 <ul class="papers">${exams.papers.map((p,i)=>`<li><button class="paper" data-p="${i}">${esc(p.name)}</button></li>`).join("")}</ul>`);
 main.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>start(b.dataset.m,null));
 main.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>start("paper"+b.dataset.p,null));
}

function unitPage(unit){
 head(subj);
 const Q=unit.questions,done=Q.filter(q=>store[q.id]).length,right=good(Q);
 const never=Q.filter(q=>q.kind==="book"&&!q.exams.length).length;
 const rows=exams.papers.map(p=>({p,x:p.questions.filter(x=>unitOf(byId[x.id])===unit.unit)})),slots=rows.reduce((n,r)=>n+r.x.length,0),none=rows.filter(r=>!r.x.length).length;
 const rep=Q.filter(q=>q.exams.length>1);
 show(`<p><a href="#${subj.id}">${esc(subj.title)}</a></p><h1>${unit.unit}. ${esc(unit.title)}</h1><p>${right} of ${Q.length} right at the last try. ${done&&done<Q.length?`${Q.length-done} not tried yet.`:""}</p><div class="bar"><i style="width:${100*right/Q.length}%"></i></div>${noSave()}
 ${orig&&orig.book[unit.unit]?(()=>{const it=orig.book[unit.unit].items,id=x=>oid(subj,"o",unit.unit,x.no),ok=it.filter(x=>store[id(x)]&&store[id(x)][2]).length,bad=it.filter(x=>store[id(x)]&&!store[id(x)][2]).length;
  return`<h2>Exact book-back questions</h2><p>Shown from your own textbook PDF, word for word.</p><ul class="modes">${card('data-b="all"',"exam","Book mode",ok?`${ok} right at the last try`:"All questions, in book order",it.length)}${card('data-b="bad"',"","Book mode: my mistakes","Leaves this list once you get it right",bad,!bad)}</ul><h2>Extra practice</h2><p>Same topics, with questions written for this app.</p>`})():""}
 <ul class="modes">${modeCards(Q)}${card('data-m="mock"',"","Mock test","Answers shown only at the end",15)}</ul>
 <h2>What the exams have asked from this ${subj.unitWord.toLowerCase()}</h2>
 <p>The ${exams.papers.length} papers from ${exams.papers[0].name} to ${exams.papers.at(-1).name} asked ${slots} one-marks from this ${subj.unitWord.toLowerCase()}${none?`, and ${none} of them asked none`:", at least one every time"}. ${never} of the ${unit.bookBackCount} book-back questions have not been asked so far.${rep.length?` Asked more than once: ${rep.map(q=>esc(q.topic).toLowerCase()+(q.bookBack?` (book-back ${q.bookBack})`:"")).join(", ")}.`:""}</p>
 <table class="trend"><thead><tr><th>Exam</th><th>Q no.</th><th>Topic tested</th></tr></thead><tbody>${rows.flatMap(({p,x})=>x.map(x=>{const q=byId[x.id];return`<tr><td>${esc(p.name)}</td><td>${x.no}</td><td>${esc(q.topic)}${q.bookBack?` (book-back ${q.bookBack})`:' <span class="tag outside">Not in book-back</span>'}</td></tr>`})).join("")}</tbody></table>
 <p style="margin-top:22px"><a href="#${subj.id}">All ${subj.unitWord.toLowerCase()}s</a></p>`);
 main.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>start(b.dataset.m,unit));
 main.querySelectorAll("[data-b]").forEach(b=>b.onclick=()=>startBook(unit,b.dataset.b));
}

function start(m,unit){
 const Q=unit?unit.questions:all,pick=(f,n)=>shuffle(Q.filter(f)).slice(0,n);let list;
 if(m==="mock")list=unit?(()=>{const a=pick(q=>q.exams.length,6),b=pick(q=>q.kind==="book"&&!q.exams.length,5),c=pick(q=>q.kind==="practice",4),l=[...a,...b,...c];return shuffle([...l,...pick(q=>!l.includes(q),15-l.length)])})()
  :shuffle(units).slice(0,15).sort((a,b)=>a.unit-b.unit).map(u=>{const r=Math.random(),k=r<.45?q=>q.exams.length:r<.85?q=>q.kind==="book"&&!q.exams.length:q=>q.kind==="practice";return shuffle(u.questions.filter(k))[0]||shuffle(u.questions)[0]});
 else if(m.startsWith("paper"))list=exams.papers[+m.slice(5)].questions.map(x=>byId[x.id]);
 else list=Q.filter(MODES.find(x=>x[0]===m)[4]);
 const back="#"+subj.id+(unit?"-"+unit.unit:""),paper=m.startsWith("paper")?exams.papers[+m.slice(5)].name:"";
 run={m,unit,back,paper,mock:m==="mock"||!!paper,i:0,items:list.map(q=>({q,order:shuffle([0,1,2,3]),pick:null})),end:false};
 history.pushState(null,"",back+"-quiz");quiz();
}
function record(it){const s=store[it.q.id]||[0,0,0,0],ok=it.pick===0;store[it.q.id]=[s[0]+(ok?1:0),s[1]+(ok?0:1),ok?1:0,Date.now()];save()}

function quiz(){
 const it=run.items[run.i],q=it.q,open=it.pick!==null&&(!run.mock||run.end),n=run.items.length,last=run.i===n-1;
 const state=x=>x.pick===null||(run.mock&&!run.end)?"":x.pick===0?"right":"wrong";
 show(`<div class="quiz"><section><div class="row" style="justify-content:space-between"><span class="soft">Question ${run.i+1} of ${n}</span><a href="${run.back}" id="quit">Leave</a></div>
 <div class="bar" style="max-width:none"><i style="width:${100*(run.i+1)/n}%"></i></div>
 <div class="row">${run.mock&&!run.end?`<span class="tag book">${run.paper?esc(run.paper)+" topics":"Mock test"}</span>`:`<span class="tag ${css(q)}">${esc(label(q))}</span>`}<span class="soft">${subj.unitWord} ${unitOf(q)}${q.bookBack?`, book-back ${q.bookBack}`:""}</span></div>
 <p class="stem ${run.mock&&!run.end?"":["exam","outside"].includes(css(q))?css(q):""}" id="stem">${fmt(q.q)}</p>${q.code?`<pre class="code" tabindex="0"><code>${esc(q.code)}</code></pre>`:""}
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
 <ul class="modes">${bad.map(x=>`<li><button class="mode ${css(x.q)}" data-i="${a.indexOf(x)}"><span><b>${esc(x.q.topic)}</b><small>${subj.unitWord} ${unitOf(x.q)}, ${x.q.bookBack?"book-back "+x.q.bookBack:x.q.kind==="exam"?"public exam":"extra practice"}</small></span><span>${x.pick===null?"Skipped":"Missed"}</span></button></li>`).join("")}</ul>
 <div class="row nav"><button class="btn" id="again">Try again</button><a class="btn alt" style="text-decoration:none" href="${run.back}">${run.unit?"Back to the "+subj.unitWord.toLowerCase():"Back to "+esc(subj.title)}</a></div>`);
 main.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{run.i=+b.dataset.i;quiz()});$("again").onclick=()=>start(run.m,run.unit);
}
addEventListener("keydown",e=>{if(!run||run.exact||!$("next")||e.ctrlKey||e.metaKey||e.altKey)return;const k="abcd".indexOf(e.key.toLowerCase());if(k>=0&&e.key.length===1){choose(run.items[run.i].order[k])}else if(e.key==="Enter"&&!/^(BUTTON|A)$/.test(document.activeElement.tagName))next();else if(e.key==="ArrowLeft"&&run.i){run.i--;quiz()}});

// ---------- Exact questions: pages are drawn from a PDF that the student adds. The file stays on this device. ----------
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open("plus2-files",1);r.onupgradeneeded=()=>r.result.createObjectStore("pdf");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(mode,f)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction("pdf",mode),r=f(t.objectStore("pdf"));t.oncomplete=()=>{d.close();ok(r.result)};t.onerror=t.onabort=()=>{d.close();no(t.error)}})};
const pdfs={};let lib;
const pdfjs=async()=>{if(!lib){lib=await import("../lib/pdf.min.js");lib.GlobalWorkerOptions.workerSrc=new URL("lib/pdf.worker.min.js",document.baseURI).href}return lib};
const openPdf=async blob=>(await pdfjs()).getDocument({data:await blob.arrayBuffer(),isEvalSupported:false}).promise;
async function mine(id){if(pdfs[id])return pdfs[id];const b=await tx("readonly",s=>s.get(id));return b?pdfs[id]=await openPdf(b):null}
const sources=()=>Promise.all(subjects.filter(S=>S.originals).map(S=>load(S.id))).then(a=>a.flatMap(d=>d.orig.sources));

function addForm(s,done){
 return{html:`<ol class="steps"><li>Download the PDF (${esc(s.size)}) from <a href="${esc(s.link)}" target="_blank" rel="noopener">this page</a>. Skip this if you already have it.</li><li>Choose that file here. It stays on this device and is not uploaded anywhere.</li></ol>
  <label class="btn file">Choose the PDF<input type="file" id="pick" accept="application/pdf,.pdf"></label><p class="msg" id="amsg" role="status"></p><div class="row" id="ask"></div>`,
 bind(){$("pick").onchange=async e=>{const f=e.target.files[0];if(!f)return;const say=t=>$("amsg")&&($("amsg").textContent=t);$("ask").innerHTML="";say("Reading the file…");let d;
  try{d=await openPdf(f)}catch{say("This file could not be opened as a PDF. Choose another one.");return}
  const keep=async()=>{say("Saving on this device…");try{await tx("readwrite",x=>x.put(f,s.id));try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch{}}catch{say("There is no space to save the file, so it will work only until you close this page.");await new Promise(r=>setTimeout(r,2500))}pdfs[s.id]=d;done()};
  if(d.numPages===s.pages)return keep();
  say(`This PDF has ${d.numPages} pages, but the right one has ${s.pages}. It may be another file or edition, so the questions may not line up.`);$("ask").innerHTML='<button class="btn alt" id="anyway">Use it anyway</button>';$("anyway").onclick=keep}}}}
function askFile(s,back,done){head(subj);const f=addForm(s,done);show(`<p><a href="${back}">Back</a></p><h1>Add ${s.kind==="book"?"your book":"the paper"}</h1><p>${esc(s.title)}. You need to do this only once on each device.</p>${f.html}`);f.bind()}
async function filesPage(){head(null);const L=await sources(),have=await Promise.all(L.map(s=>tx("readonly",x=>x.count(s.id)).catch(()=>0)));
 show(`<p><a href="#home">All subjects</a></p><h1>My books and papers</h1><p>These PDFs are saved only on this device, so that the app can show the exact questions.</p><ul class="units">${L.map((s,i)=>`<li><div class="unit"><b>${esc(s.title)}</b>${have[i]?`<button class="btn alt" data-del="${s.id}">Remove</button>`:`<button class="btn" data-add="${s.id}">Add</button>`}</div></li>`).join("")}</ul>`);
 main.querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{await tx("readwrite",x=>x.delete(b.dataset.del));delete pdfs[b.dataset.del];filesPage()});
 main.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{const s=L.find(x=>x.id===b.dataset.add),f=addForm(s,filesPage);show(`<p><a href="#home">All subjects</a></p><h1>Add a PDF</h1><p>${esc(s.title)}</p>${f.html}`);f.bind()})}

async function startExact(o){const s=orig.sources.find(x=>x.id===o.source);let d=null;try{d=await mine(s.id)}catch{}
 if(!d)return askFile(s,o.back,()=>startExact(o));
 run={exact:true,...o,pdf:d,i:0,zoom:run&&run.zoom||1,whole:false,end:false,items:o.list.map(x=>({x,pick:null}))};
 const h=o.back+(o.test?"-paper":"-book")+"-quiz";if(location.hash!==h)history.pushState(null,"",h);exact()}
function startBook(unit,m){const b=orig.book[unit.unit],id=x=>oid(subj,"o",unit.unit,x.no);
 startExact({source:b.source,back:`#${subj.id}-${unit.unit}`,id,test:false,list:b.items.filter(x=>m==="all"||store[id(x)]&&!store[id(x)][2]),where:x=>`Unit ${unit.unit}, Q${x.no}, page ${x.printed}`,again:()=>startBook(unit,"all")})}
function startPaper(n){const name=exams.papers[n-1].name,p=orig.papers[name];
 startExact({source:p.source,back:`#${subj.id}`,id:x=>oid(subj,"p",n,x.no),test:true,list:p.items,note:p.note,where:x=>`${name}, Q${x.no}`,again:()=>startPaper(n)})}
const mark=it=>{const k=run.id(it.x),s=store[k]||[0,0,0,0],ok=it.pick===it.x.ans;store[k]=[s[0]+(ok?1:0),s[1]+(ok?0:1),ok?1:0,Date.now()];save()};
let job=0;
async function draw(){const my=++job,it=run.items[run.i],box=$("paper");if(!box)return;const[x0,y0,x1,y1]=run.whole?[0,0,1,1]:it.x.box;
 try{const page=await run.pdf.getPage(it.x.page);if(my!==job||!$("paper"))return;const v1=page.getViewport({scale:1}),w=box.clientWidth,css=Math.min(w/((x1-x0)*v1.width),2.1)*run.zoom,dpr=Math.min(devicePixelRatio||1,2.5);
 const W=(x1-x0)*v1.width*css,H=(y1-y0)*v1.height*css,q=Math.min(1,Math.sqrt(12e6/(W*H*dpr*dpr)))*dpr,c=document.createElement("canvas");c.width=Math.round(W*q);c.height=Math.round(H*q);c.style.width=W+"px";c.style.height=H+"px";c.setAttribute("role","img");c.setAttribute("aria-label",`Printed question: ${run.where(it.x)}`);
 const v=page.getViewport({scale:css*q,offsetX:-x0*v1.width*css*q,offsetY:-y0*v1.height*css*q});await page.render({canvasContext:c.getContext("2d"),viewport:v}).promise;if(my!==job||!$("paper"))return;box.replaceChildren(c)}
 catch{if(my===job&&$("paper"))$("paper").textContent="This page could not be shown. Add the PDF again from My books and papers."}}
function exact(){head(subj);const it=run.items[run.i],x=it.x,n=run.items.length,open=it.pick&&(!run.test||run.end),last=run.i===n-1,tr=byId[x.like];
 show(`<section class="exact"><div class="row" style="justify-content:space-between"><span class="soft">Question ${run.i+1} of ${n}</span><a href="${run.back}">Leave</a></div><div class="bar" style="max-width:none"><i style="width:${100*(run.i+1)/n}%"></i></div>
 <div class="row" style="justify-content:space-between"><span class="tag exam">${esc(run.where(x))}</span><span class="row tools"><button id="zo" aria-label="Zoom out">−</button><button id="zi" aria-label="Zoom in">+</button><button id="wp" aria-pressed="${run.whole}">${run.whole?"Question":"Whole page"}</button></span></div>
 <div id="paper" class="paperbox" tabindex="0"><p class="pad">Opening the page…</p></div>
 <div class="abcd" role="group" aria-label="Your answer">${["a","b","c","d"].map(l=>`<button data-l="${l}" ${open?"disabled":""} class="${open?(l===x.ans?"right":l===it.pick?"wrong":""):l===it.pick?"picked":""}" aria-pressed="${l===it.pick}">${l}</button>`).join("")}</div>
 ${open?`<p class="verdict ${it.pick===x.ans?"y":"n"}">${it.pick===x.ans?"Right":`Not this one. The answer is (${x.ans}).`}</p><p>${fmt(x.why)}</p>${tr?`<div class="trick"><b>Trick to remember</b>${fmt(tr.trick)}</div>`:""}`:""}
 <div class="row nav"><button class="btn alt" id="prev" ${run.i?"":"disabled"}>Back</button><button class="btn" id="next">${last?(run.test&&!run.end?"Finish test":"See result"):open||run.test?"Next":"Skip"}</button></div>
 <p class="soft turn">Small print? Turn the phone sideways, or tap +.</p></section>`);
 draw();
 $("zi").onclick=()=>{run.zoom=Math.min(4,run.zoom*1.3);draw()};$("zo").onclick=()=>{run.zoom=Math.max(1,run.zoom/1.3);draw()};$("wp").onclick=()=>{run.whole=!run.whole;const y=scrollY;exact();scrollTo(0,y)};
 main.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>pickL(b.dataset.l));$("prev").onclick=()=>{run.i--;run.whole=false;exact()};$("next").onclick=nextL}
function pickL(l){const it=run.items[run.i];if(it.pick&&(!run.test||run.end))return;it.pick=l;if(!run.test)mark(it);const y=scrollY;exact();scrollTo(0,y);if(!run.test){$("live").textContent=l===it.x.ans?"Right":"Not right. The answer is "+it.x.ans;$("next").focus({preventScroll:true})}}
function nextL(){run.whole=false;if(run.i<run.items.length-1){run.i++;return exact()}if(run.test&&!run.end){run.end=true;run.items.filter(x=>x.pick).forEach(mark)}
 const a=run.items,bad=a.filter(x=>x.pick!==x.x.ans);show(`<h1>${a.length-bad.length} out of ${a.length}</h1><p>${bad.length?"Tap a question to see it again with the answer.":"Full marks. Try again tomorrow to make it stick."}</p>${run.note?`<p class="soft">${esc(run.note)}</p>`:""}
 <ul class="modes">${bad.map(x=>`<li><button class="mode" data-i="${a.indexOf(x)}"><span><b>${esc(run.where(x.x))}</b><small>${byId[x.x.like]?esc(byId[x.x.like].topic):""}</small></span><span>${x.pick?"Missed":"Skipped"}</span></button></li>`).join("")}</ul>
 <div class="row nav"><button class="btn" id="again">Try again</button><a class="btn alt" style="text-decoration:none" href="${run.back}">Back</a></div>`);
 main.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{run.i=+b.dataset.i;exact()});$("again").onclick=run.again}
addEventListener("resize",()=>{clearTimeout(draw.t);draw.t=setTimeout(()=>{if(run&&run.exact&&$("paper"))draw()},150)});
addEventListener("keydown",e=>{if(!run||!run.exact||!$("paper")||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();if(k.length===1&&"abcd".includes(k))pickL(k);else if(e.key==="Enter"&&!/^(BUTTON|A)$/.test(document.activeElement.tagName))nextL();else if(e.key==="ArrowLeft"&&run.i&&document.activeElement!==$("paper")){run.i--;run.whole=false;exact()}});

async function route(){const h=location.hash.slice(1);if(h.endsWith("-quiz")&&run)return run.exact?exact():quiz();run=null;if(h==="files")return filesPage();
 const S=subjects.find(x=>h===x.id||h.startsWith(x.id+"-"));if(!S)return menu();
 try{await use(S.id)}catch{return fail()}
 if(location.hash.slice(1)!==h)return;const pp=h.slice(S.id.length).match(/^-paper-(\d+)$/);if(pp&&orig&&exams.papers[pp[1]-1]&&orig.papers[exams.papers[pp[1]-1].name])return startPaper(+pp[1]);const m=h.slice(S.id.length).match(/^-(\d+)/),u=m&&units.find(x=>x.unit===+m[1]);u?unitPage(u):home()}
const fail=()=>show('<h1>Questions did not load</h1><p>Check the internet connection and open the page again.</p>');
addEventListener("hashchange",route);addEventListener("popstate",route);
get("data/subjects.json").then(d=>{subjects=d.subjects;coming=d.coming||[];return route()}).catch(fail);
if("serviceWorker"in navigator&&location.protocol!=="file:")navigator.serviceWorker.register("sw.js").catch(()=>{});
}
