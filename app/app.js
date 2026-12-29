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
 ["all","All questions","","Everything in one list",q=>true],
 ["exam","Asked in public exams","exam","Gold: book-back. Red: outside it",q=>q.exams.length],
 ["fresh","Book-back, not asked so far","book","Could come next",q=>q.kind==="book"&&!q.exams.length],
 ["repeat","Asked more than once","exam","Repeats across papers",q=>q.exams.length>1],
 ["practice","New questions","practice","New angles on the same topics",q=>q.kind==="practice"],
 ["mistakes","My mistakes","","Leaves this list once you get it right",isWrong]];

const left=S=>{const t=new Date(),[y,m,d]=S.examDate.split("-").map(Number);return Math.round((new Date(y,m-1,d)-new Date(t.getFullYear(),t.getMonth(),t.getDate()))/864e5)};
const leftText=n=>n>1?`${n} days to go`:n===1?"Exam tomorrow":n===0?"Exam today":"Exam over";
function head(S){$("days").textContent=S?`${S.title}: ${leftText(left(S)).toLowerCase()}`:""}
function show(html){main.innerHTML=html;scrollTo(0,0)}

const card=(attr,c,t,d,n,off)=>`<li><button class="mode ${c}" ${attr} ${off?"disabled":""}><span><b>${t}</b>${d?`<small>${d}</small>`:""}</span><span>${n}</span></button></li>`;
const modeCards=Q=>MODES.filter(([id,,,,f])=>id==="all"||id==="mistakes"||Q.some(f)&&Q.some(q=>q.kind!=="practice")).map(([id,t,c,d,f])=>{const n=Q.filter(f).length;return card(`data-m="${id}"`,c,t,d,n,!n)}).join("");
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
const exactIn=S=>Object.keys(store).filter(k=>k.startsWith(S.code.slice(0,2)+"o-")&&store[k][2]).length;

function menu(){
 head(null);
 show(`<h1>Plus 2 one-marks</h1><p>Choose a subject. The book-back and exam questions are shown word for word, from your own copies of the books and papers.</p>${noSave()}
 <ul class="subjects">${subjects.map(S=>`<li><a class="subject" href="#${S.id}"><b>${esc(S.title)}</b><span>${leftText(left(S))}</span><span>Book-back: ${exactIn(S)} of ${S.exact} right</span><i class="bar"><i style="width:${100*exactIn(S)/S.exact}%"></i></i></a></li>`).join("")}</ul>
 ${coming.length?`<p class="soft" style="margin-top:20px">Coming next: ${coming.map(esc).join(", ")}.</p>`:""}
 <p class="row"><a class="btn alt" style="text-decoration:none" href="#files">My books and papers</a></p>
 <h2>Move my progress</h2><p>Scores stay on this device. To carry them to another one, copy the code here and paste it there. One code holds all subjects.</p>
 <div class="row"><button class="btn" id="copy">Copy my code</button></div>
 <p style="margin-top:14px"><label for="code">Code</label></p><textarea id="code" spellcheck="false" autocomplete="off"></textarea>
 <div class="row" style="margin-top:10px"><button class="btn alt" id="load">Add this code to my scores</button></div><p class="msg" id="msg" role="status"></p>`);
 const all=Promise.all(subjects.map(S=>load(S.id))).catch(()=>{});
 let ready="";all.then(pack).then(s=>{ready=s}).catch(()=>{});
 $("copy").onclick=async()=>{const s=ready||await pack();$("code").value=s;try{await navigator.clipboard.writeText(s);$("msg").textContent="Copied. Paste it on the other device."}catch{$("code").select();$("msg").textContent="Select the code above and copy it."}};
 $("load").onclick=async()=>{try{const o=await unpack($("code").value);let n=0;for(const k in o)if(!store[k]||o[k][3]>store[k][3]+59999){store[k]=o[k];n++}save();ready=await pack();$("msg").textContent=n?`Added scores for ${n} question${n>1?"s":""}.`:"Nothing new in this code."}catch{$("msg").textContent="That code is not complete. Copy it again from the other device."}};
}

const bookItems=u=>orig.book[u.unit].items.map(x=>({...x,unit:u.unit,src:orig.book[u.unit].source,id:oid(subj,"o",u.unit,x.no)}));
const okId=x=>store[x.id]&&store[x.id][2], badId=x=>store[x.id]&&!store[x.id][2];
const EXACT=[["all","Book mode","","All questions, in book order",x=>true],
 ["asked","Asked in public exams","exam","Book-back questions that came in an exam",x=>x.exams],
 ["repeat","Asked more than once","exam","Most repeated first",x=>x.exams&&x.exams.length>1],
 ["fresh","Not asked so far","book","Could come next",x=>!x.exams],
 ["bad","My mistakes","","Leaves this list once you get it right",badId]];
const exactCards=(I,ids)=>EXACT.filter(m=>ids.includes(m[0])).map(([id,t,c,d,f])=>{const n=I.filter(f).length;return card(`data-b="${id}"`,c,t,d,n,!n)}).join("");

function home(){
 head(subj);const W=subj.unitWord,I=units.flatMap(bookItems),ok=I.filter(okId).length,asked=I.filter(x=>x.exams).length;
 const P=Object.keys(orig.papers),tot=P.length*subj.marks,bb=P.reduce((n,p)=>n+orig.papers[p].items.filter(x=>x.ref||x.like&&x.like[8]==="b").length,0);
 show(`<p><a href="#home">All subjects</a></p><h1>${esc(subj.title)}</h1><p>${ok} of ${I.length} book-back questions right at the last try.</p><div class="bar"><i style="width:${100*ok/I.length}%"></i></div>${noSave()}
 <h2>${W}s</h2><p>The exact book-back questions, from your own textbook PDF.</p><ul class="units">${units.map(u=>{const J=bookItems(u);return`<li><a class="unit" href="#${subj.id}-${u.unit}"><b>${u.unit}. ${esc(u.title)}</b><span>${J.filter(okId).length} / ${J.length}</span></a></li>`}).join("")}</ul>
 <h2>Exam papers</h2><p>The exact one-marks of each paper, like a test. Answers come at the end. Of ${tot} one-marks in these ${P.length} papers, ${bb} came from the book-back.</p><ul class="papers">${P.map(n=>`<li><a class="paper" href="#${subj.id}-paper-${exams.papers.findIndex(p=>p.name===n)+1}">${esc(n)}</a></li>`).join("")}</ul>
 <h2>Whole book</h2><ul class="modes">${card('data-b="mock"',"","Mock test",`${subj.marks} exact questions from all ${W.toLowerCase()}s, answers at the end`,subj.marks)}${exactCards(I,["repeat","asked","fresh","bad"])}</ul>
 ${all.length?`<h2>Extra practice</h2><p>New questions on the same topics, written for this app. ${good(all)} of ${all.length} right.</p><ul class="modes">${card('data-m="mock"',"","Mock test, new questions",units.length===15?"One question from each "+W.toLowerCase():"Spread over all the "+W.toLowerCase()+"s",15)}${MODES.filter(m=>["practice","mistakes"].includes(m[0])).map(([id,t,c,d,f])=>{const n=all.filter(f).length;return card(`data-m="${id}"`,c,t,d,n,!n)}).join("")}</ul>`:""}`);
 main.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>start(b.dataset.m,null));
 main.querySelectorAll("[data-b]").forEach(b=>b.onclick=()=>startBook(null,b.dataset.b));
}

function unitPage(unit){
 head(subj);
 const Q=unit.questions,I=bookItems(unit),ok=I.filter(okId).length,W=subj.unitWord.toLowerCase(),P=Object.keys(orig.papers);
 const un=x=>x.unit||(x.ref?x.ref[0]:x.like?+x.like.slice(5,7):0),rows=P.flatMap(p=>orig.papers[p].items.filter(x=>un(x)===unit.unit).map(x=>({p,x,bb:x.ref?x.ref[1]:x.like&&x.like[8]==="b"?+x.like.slice(9):0,t:x.like&&byId[x.like]?byId[x.like].topic:""})));
 const rep=I.filter(x=>x.exams&&x.exams.length>1).sort((a,b)=>b.exams.length-a.exams.length);
 show(`<p><a href="#${subj.id}">${esc(subj.title)}</a></p><h1>${unit.unit}. ${esc(unit.title)}</h1><p>${ok} of ${I.length} right at the last try.</p><div class="bar"><i style="width:${100*ok/I.length}%"></i></div>${noSave()}
 <h2>Exact book-back questions</h2><p>Shown from your own textbook PDF, word for word.</p><ul class="modes">${exactCards(I,["all","asked","repeat","fresh","bad"])}</ul>
 <h2>What the exams have asked from this ${W}</h2><p>${rows.length?`The ${P.length} papers here asked ${rows.length} one-mark${rows.length>1?"s":""} from this ${W}. ${I.filter(x=>!x.exams).length} of the ${I.length} book-back questions have not been asked in them.${rep.length?` Asked more than once: book-back ${rep.map(x=>`${x.no} (${x.exams.length} times)`).join(", ")}.`:""}`:`None of these papers asked a one-mark from this ${W}.`}</p>
 ${rows.length?`<table class="trend"><thead><tr><th>Exam</th><th>Q no.</th><th>Book-back</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.p)}</td><td>${r.x.no}</td><td>${r.bb?`Q${r.bb}`:'<span class="tag outside">Not in book-back</span>'}${r.t?` ${esc(r.t)}`:""}</td></tr>`).join("")}</tbody></table>`:""}
 ${Q.length?`<h2>Extra practice</h2><p>New questions on the same topics, written for this app.</p><ul class="modes">${modeCards(Q)}${card('data-m="mock"',"","Mock test","Answers shown only at the end",Math.min(15,Q.length))}</ul>`:""}
 <p style="margin-top:22px"><a href="#${subj.id}">All ${W}s</a></p>`);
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
const pdfs={},held={};let lib;                 // pdfs: open documents. held: files that could not be saved.
const pdfjs=async()=>{if(!lib){lib=await import("../lib/pdf.min.js");lib.GlobalWorkerOptions.workerSrc=new URL("lib/pdf.worker.min.js",document.baseURI).href}return lib};
// The books are large, so only the parts that are needed are read from the saved file.
async function openPdf(blob){const L=await pdfjs();if(blob.size<1000)throw 0;const range=new L.PDFDataRangeTransport(blob.size,new Uint8Array(await blob.slice(0,65536).arrayBuffer()));
 range.requestDataRange=(a,b)=>blob.slice(a,b).arrayBuffer().then(x=>range.onDataRange(a,new Uint8Array(x)));
 return L.getDocument({range,disableAutoFetch:true,disableStream:true,isEvalSupported:false}).promise}
const close=id=>{const d=pdfs[id];delete pdfs[id];if(d)d.then(x=>x.destroy()).catch(()=>{})};
async function mine(id){if(pdfs[id])return pdfs[id];const b=held[id]||await tx("readonly",s=>s.get(id));if(!b)return null;for(const k of Object.keys(pdfs).slice(0,-2))close(k);pdfs[id]=openPdf(b);try{return await pdfs[id]}catch(e){delete pdfs[id];throw e}}
const sources=()=>Promise.all(subjects.filter(S=>S.originals).map(S=>load(S.id))).then(a=>a.flatMap(d=>d.orig.sources));

const mb=n=>Math.max(1,Math.round(n/1048576))+" MB";
const has=id=>tx("readonly",x=>x.count(id)).catch(()=>0).then(n=>n||(held[id]?1:0));
// Reads the chosen PDFs, works out which book or paper each one is, and saves it on this device.
async function addFiles(files,L,want,say,ask){
 let full=false,n=0;const out=[];
 for(const f of files){n++;say(files.length>1?`Reading file ${n} of ${files.length}…`:"Reading the file…");
  let s=L.find(x=>x.bytes.includes(f.size)),d;
  if(!s){try{d=await openPdf(f)}catch{out.push(`${f.name}: this could not be opened as a PDF.`);continue}
   const c=L.filter(x=>x.pages===d.numPages);
   if(want&&files.length===1){if(want.pages===d.numPages){const go=await ask(`This is not the same copy that the app was set up with, so the questions may be cut in the wrong place. If they are, download the copy from the link.`,[[want,"Use it"]]);s=go}
     else{const go=await ask(`This PDF has ${d.numPages} pages, but the right one has ${want.pages}. It may be another file or edition.`,[[want,"Use it anyway"]]);s=go}}
   else if(c.length)s=await ask(`Which one is “${f.name}”? It is not the same copy that the app was set up with, so check that the questions are cut in the right place.`,c.map(x=>[x,x.title]));
   if(!s){out.push(`${f.name}: not added.`);continue}}
  try{await tx("readwrite",x=>x.put(f,s.id));try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch{}}catch{full=true}
  close(s.id);if(full)held[s.id]=f;out.push(`${s.title}: added.`)}
 if(full)out.push("This device has no space left to save every file, so some will work only until you close this page.");
 return out}
function addForm(L,want,many,done){
 return{html:`<label class="btn file">${many?"Choose PDFs":"Choose the PDF"}<input type="file" id="pick" accept="application/pdf,.pdf" ${many?"multiple":""}></label><p class="msg" id="amsg" role="status"></p><div class="row" id="ask"></div>`,
 bind(){$("pick").onchange=async e=>{const F=[...e.target.files];if(!F.length)return;const say=t=>$("amsg")&&($("amsg").textContent=t);
  const ask=(t,c)=>new Promise(ok=>{if(!$("ask"))return ok(null);say(t);$("ask").innerHTML=c.map((x,i)=>`<button class="btn alt" data-c="${i}">${esc(x[1])}</button>`).join("")+'<button class="btn alt" data-c="-1">Skip this file</button>';$("ask").querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{$("ask").innerHTML="";ok(c[b.dataset.c]?c[b.dataset.c][0]:null)})});
  $("ask").innerHTML="";const out=await addFiles(F,L,want,say,ask);if($("amsg"))done(out)}}}}
async function askFile(s,back,done){head(subj);const L=await sources(),f=addForm(L,s,false,async out=>{if(await has(s.id))done();else $("amsg").textContent=out.join(" ")});
 show(`<p><a href="${back}">Back</a></p><h1>Add ${s.kind==="book"?"your book":"the paper"}</h1><p>${esc(s.title)}. You need to do this only once on each device.</p><ol class="steps"><li>Download the PDF (${mb(s.bytes.at(-1))}) from <a href="${esc(s.link)}" target="_blank" rel="noopener">this link</a>. Skip this if you already have it.</li><li>Choose that file here. It stays on this device and is not uploaded anywhere.</li></ol>${f.html}<p><a href="#files">Add several books and papers together</a></p>`);f.bind()}
async function filesPage(said){head(null);const L=await sources(),have={};await Promise.all(L.map(async s=>{have[s.id]=await has(s.id)}));const f=addForm(L,null,true,out=>filesPage(out));
 const row=s=>`<li><div class="unit"><b>${esc(s.short)}</b>${have[s.id]?`<span>On this device</span><button class="btn alt" data-del="${s.id}">Remove</button>`:`<a href="${esc(s.link)}" target="_blank" rel="noopener">Download, ${mb(s.bytes.at(-1))}</a>`}</div></li>`;
 show(`<p><a href="#home">All subjects</a></p><h1>My books and papers</h1><p>${L.filter(s=>have[s.id]).length} of ${L.length} are on this device. Start with the textbooks. Add the papers when you want to try them.</p>
 <ol class="steps"><li>Tap Download for the ones you want. Use Wi-Fi, because the books are large.</li><li>Tap Choose PDFs and select them. You can select many together, and the app works out which is which.</li></ol>${f.html}${Array.isArray(said)?`<div class="trick" role="status">${said.map(x=>`<div>${esc(x)}</div>`).join("")}</div>`:""}<p class="soft">The files stay on this device. They are not uploaded anywhere.</p>
 ${subjects.map(S=>{const M=L.filter(s=>loaded[S.id].orig.sources.includes(s));return`<h2>${esc(S.title)}</h2><ul class="units">${M.filter(s=>s.kind==="book").map(row).join("")}</ul><details><summary>Exam papers: ${M.filter(s=>s.kind==="paper"&&have[s.id]).length} of ${M.filter(s=>s.kind==="paper").length} added</summary><ul class="units">${M.filter(s=>s.kind==="paper").map(row).join("")}</ul></details>`}).join("")}`);
 f.bind();main.querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{await tx("readwrite",x=>x.delete(b.dataset.del)).catch(()=>{});close(b.dataset.del);delete held[b.dataset.del];filesPage()})}

const zoomed=v=>{try{if(v)localStorage.setItem("plus2-zoom",v);return Math.min(4,Math.max(1,+localStorage.getItem("plus2-zoom")||1))}catch{return v||1}};
async function startExact(o){
 for(const id of new Set(o.list.map(x=>x.src))){let d=null;try{d=await mine(id)}catch{}if(!d)return askFile(orig.sources.find(x=>x.id===id),o.back,()=>startExact(o))}
 run={exact:true,...o,i:0,zoom:zoomed(),whole:false,end:false,items:o.list.map(x=>({x,pick:null}))};
 const h=o.back+(o.test?"-paper":"-book")+"-quiz";if(location.hash!==h)history.pushState(null,"",h);exact()}
const bookWhere=x=>`${subj.unitWord} ${x.unit}, Q${x.no}, page ${x.printed}`;
function startBook(unit,m){const I=unit?bookItems(unit):units.flatMap(bookItems),back="#"+subj.id+(unit?"-"+unit.unit:"");let list,test=false;
 if(m==="mock"){test=true;const G=units.map(u=>shuffle(bookItems(u)));list=[];for(let k=0;list.length<subj.marks;k++)for(const i of shuffle(G.map((_,i)=>i)))if(list.length<subj.marks&&G[i][k])list.push(G[i][k]);list.sort((a,b)=>a.unit-b.unit||a.no-b.no)}
 else{list=I.filter(EXACT.find(e=>e[0]===m)[4]);if(m==="repeat")list.sort((a,b)=>b.exams.length-a.exams.length)}
 startExact({back,test,mock:test,list,where:bookWhere,again:()=>{if(m!=="bad"||units.flatMap(bookItems).some(badId))startBook(unit,m);else location.hash=back}})}
function startPaper(n){const name=exams.papers[n-1].name,p=orig.papers[name];
 startExact({back:`#${subj.id}`,test:true,list:p.items.map(x=>({...x,src:p.source,id:oid(subj,"p",n,x.no)})),note:p.note,where:x=>`${name}, Q${x.no}`,again:()=>startPaper(n)})}
const okPick=(x,l)=>!!l&&(!!x.any||l===x.ans||l===x.also);
const mark=it=>{const k=it.x.id,s=store[k]||[0,0,0,0],ok=okPick(it.x,it.pick);store[k]=[s[0]+(ok?1:0),s[1]+(ok?0:1),ok?1:0,Date.now()];save()};
let job=0;                                    // a book is closed and opened again now and then, which frees memory on phones
async function draw(){draw.n=draw.n||0;const my=++job,it=run.items[run.i],box=$("paper"),live=()=>my===job&&$("paper");if(!box)return;const P=run.whole?[...new Set(it.x.parts.map(p=>p[0]))].map(p=>[p,0,0,1,1]):it.x.parts;
 try{const d=await mine(it.x.src),out=[],dpr=Math.min(devicePixelRatio||1,2.5),room=box.clientWidth;let css=0;
 for(const[n,x0,y0,x1,y1]of P){const page=await d.getPage(n);if(!live())return;const v1=page.getViewport({scale:1});css=css||Math.min(room/(Math.max(...P.map(p=>p[3]-p[1]))*v1.width),2.1)*run.zoom;
  const W=(x1-x0)*v1.width*css,H=(y1-y0)*v1.height*css,q=Math.min(1,Math.sqrt(12e6/(W*H*dpr*dpr)))*dpr,c=document.createElement("canvas");c.width=Math.round(W*q);c.height=Math.round(H*q);c.style.width=W+"px";c.style.height=H+"px";if(orig.sources.find(s=>s.id===it.x.src).faint)c.style.filter="brightness(.74) contrast(3)";c.setAttribute("role","img");c.setAttribute("aria-label",`Printed question: ${run.where(it.x)}`);
  const v=page.getViewport({scale:css*q,offsetX:-x0*v1.width*css*q,offsetY:-y0*v1.height*css*q});await page.render({canvasContext:c.getContext("2d"),viewport:v}).promise;page.cleanup();if(!live())return;out.push(c)}
 box.querySelectorAll("canvas").forEach(c=>{c.width=c.height=0});box.replaceChildren(...out);if(++draw.n%40===0){close(it.x.src)}}
 catch{if(live())$("paper").innerHTML='<p class="pad">This page could not be shown. Add the PDF again from <a href="#files">My books and papers</a>.</p>'}}
function exact(){head(subj);document.querySelectorAll('#paper canvas').forEach(c=>{c.width=c.height=0});const it=run.items[run.i],x=it.x,n=run.items.length,open=it.pick&&(!run.test||run.end),last=run.i===n-1,tr=byId[x.like],ok=okPick(x,it.pick),notes=[x.note,!x.note&&tr&&tr.note].filter(Boolean),hide=run.test&&!run.end;
 const seen=x.exams&&!hide?`<span class="tag exam">Public exam: ${esc(x.exams.join(", "))}</span>`:x.printed&&!hide?'<span class="tag book">Not asked so far</span>':"";
 show(`<section class="exact"><div class="row" style="justify-content:space-between"><span class="soft">Question ${run.i+1} of ${n}</span><a href="${run.back}">Leave</a></div><div class="bar" style="max-width:none"><i style="width:${100*(run.i+1)/n}%"></i></div>
 <div class="row" style="justify-content:space-between"><b>${esc(run.where(x))}</b><span class="row tools"><button id="zo" aria-label="Zoom out">−</button><button id="zi" aria-label="Zoom in">+</button><button id="wp" aria-pressed="${run.whole}">${run.whole?"Question":"Whole page"}</button></span></div>${seen?`<div class="row">${seen}</div>`:""}
 <div id="paper" class="paperbox" tabindex="0"><p class="pad">Opening the page…</p></div>
 <div class="abcd" role="group" aria-label="Your answer">${["a","b","c","d"].map((l,k)=>`<button data-l="${l}" ${open?"disabled":""} class="${open?(l===x.ans||l===x.also||x.any&&l===it.pick?"right":l===it.pick?"wrong":""):l===it.pick?"picked":""}" aria-pressed="${l===it.pick}">${subj.code==="mat"?`${l} <small>or ${k+1}</small>`:l}</button>`).join("")}</div>
 ${open||run.end?`<p class="verdict ${ok?"y":"n"}">${x.any?"Counted as right":ok?"Right":`${it.pick?"Not this one.":"Skipped."} The answer is (${x.ans}${subj.code==="mat"?` or ${"abcd".indexOf(x.ans)+1}`:""}).`}</p><p>${fmt(x.why)}</p>${notes.map(t=>`<div class="trick note"><b>Check this</b>${fmt(t)}</div>`).join("")}${tr?`<div class="trick"><b>Trick to remember</b>${fmt(tr.trick)}</div>`:""}`:""}
 <div class="row nav"><button class="btn alt" id="prev" ${run.i?"":"disabled"}>Back</button><button class="btn" id="next">${last?(hide?"Finish test":"See result"):open||run.test?"Next":"Skip"}</button></div>
 <p class="soft turn">Small print? Turn the phone sideways, or tap +.</p></section>`);
 draw();
 $("zi").onclick=()=>{run.zoom=Math.min(4,run.zoom*1.3);zoomed(run.zoom);draw()};$("zo").onclick=()=>{run.zoom=Math.max(1,run.zoom/1.3);zoomed(run.zoom);draw()};$("wp").onclick=()=>{run.whole=!run.whole;const y=scrollY;exact();scrollTo(0,y)};
 main.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>pickL(b.dataset.l));$("prev").onclick=()=>{run.i--;run.whole=false;exact()};$("next").onclick=nextL}
function pickL(l){const it=run.items[run.i];if(run.end||it.pick&&!run.test)return;it.pick=l;if(!run.test)mark(it);const y=scrollY;exact();scrollTo(0,y);if(!run.test){$("live").textContent=okPick(it.x,l)?"Right":"Not right. The answer is "+it.x.ans;$("next").focus({preventScroll:true})}}
function nextL(){run.whole=false;if(run.i<run.items.length-1){run.i++;return exact()}if(run.test&&!run.end){run.end=true;run.items.filter(x=>x.pick).forEach(mark)}
 const a=run.items,bad=a.filter(x=>!okPick(x.x,x.pick));show(`<h1>${a.length-bad.length} out of ${a.length}</h1><p>${bad.length?"Tap a question to see it again with the answer.":"Full marks. Try again tomorrow to make it stick."}</p>${run.note?`<p class="soft">${esc(run.note)}</p>`:""}
 <ul class="modes">${bad.map(x=>`<li><button class="mode" data-i="${a.indexOf(x)}"><span><b>${esc(run.where(x.x))}</b><small>${byId[x.x.like]?esc(byId[x.x.like].topic):x.x.ref?`Same as ${subj.unitWord.toLowerCase()} ${x.x.ref[0]}, book-back Q${x.x.ref[1]}`:""}</small></span><span>${x.pick?"Missed":"Skipped"}</span></button></li>`).join("")}</ul>
 <div class="row nav"><button class="btn" id="again">${run.mock?"New mock test":"Try again"}</button><a class="btn alt" style="text-decoration:none" href="${run.back}">Back</a></div>`);
 main.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{run.i=+b.dataset.i;exact()});$("again").onclick=run.again}
addEventListener("resize",()=>{clearTimeout(draw.t);draw.t=setTimeout(()=>{if(run&&run.exact&&$("paper"))draw()},150)});
addEventListener("keydown",e=>{if(!run||!run.exact||!$("paper")||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase(),d=subj.code==="mat"?"1234".indexOf(k):-1;if(k.length===1&&("abcd".includes(k)||d>=0))pickL(d>=0?"abcd"[d]:k);else if(e.key==="Enter"&&!/^(BUTTON|A|SUMMARY)$/.test(document.activeElement.tagName))nextL();else if(e.key==="ArrowLeft"&&run.i&&document.activeElement!==$("paper")){run.i--;run.whole=false;exact()}});

async function route(){const h=location.hash.slice(1);if(h.endsWith("-quiz")&&run)return run.exact?exact():quiz();run=null;if(h==="files")return filesPage();
 const S=subjects.find(x=>h===x.id||h.startsWith(x.id+"-"));if(!S)return menu();
 try{await use(S.id)}catch{return fail()}
 if(location.hash.slice(1)!==h)return;const pp=h.slice(S.id.length).match(/^-paper-(\d+)$/);if(pp&&orig&&exams.papers[pp[1]-1]&&orig.papers[exams.papers[pp[1]-1].name])return startPaper(+pp[1]);const m=h.slice(S.id.length).match(/^-(\d+)/),u=m&&units.find(x=>x.unit===+m[1]);u?unitPage(u):home()}
const fail=()=>show('<h1>Questions did not load</h1><p>Check the internet connection and open the page again.</p>');
addEventListener("hashchange",route);addEventListener("popstate",route);
get("data/subjects.json").then(d=>{subjects=d.subjects;tx('readonly',x=>x.get('che-2024-03')).then(f=>f&&tx('readwrite',x=>{x.delete('che-2024-03');return x.put(f,'che-march-2024')})).catch(()=>{});coming=d.coming||[];return route()}).catch(fail);
if("serviceWorker"in navigator&&location.protocol!=="file:")navigator.serviceWorker.register("sw.js").catch(()=>{});
}
