/* ===== 小学数学·毕业总复习 — 主交互逻辑 =====
 * 全部状态保存在 localStorage，key: mathReviewState_v1
 */

// ============ Persistent state ============
const STORE_KEY = "mathReviewState_v1";
const defaultState = () => ({
  mapClicks: 0,
  formulaMastery: {},          // {formulaId: true}
  dailyHistory: [],            // [{date, score, total, durationSec}]
  dailyDoneCount: 0,
  topicProgress: {},           // {topicName: {done, correct}}
  errorBook: [],               // [{id, q, type, opts?, a, exp, topic, reason, source, ts}]
  errorFixed: 0,
  examScores: [],              // [{paperId, score, total, ts, perTopic}]
  examBestScore: 0,
  bestScore: 0,                // 任何练习/测验最高分
  quizCount: 0,
  streakDays: 0,
  lastCheckIn: "",
  checkInDates: [],            // ["2026-05-08", ...]
  weeklyGoal: "",
  watcherName: ""
});

let state = loadState();
function loadState(){
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if(!raw) return defaultState();
    return Object.assign(defaultState(), JSON.parse(raw));
  } catch(e){ return defaultState(); }
}
function saveState(){
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch(e){}
}
function toast(msg){
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(()=>t.classList.remove("show"), 2200);
}
function todayStr(){
  const d = new Date();
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
}

// ============ Tabs ============
document.querySelectorAll("nav.tabs button").forEach(btn=>{
  btn.addEventListener("click", ()=>{
    document.querySelectorAll("nav.tabs button").forEach(b=>b.classList.remove("active"));
    document.querySelectorAll(".module").forEach(m=>m.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.tab;
    document.getElementById("m-"+tab).classList.add("active");
    if(tab === "dash") renderDashboard();
    if(tab === "check") renderCheckin();
    if(tab === "error") renderErrorList();
    if(tab === "book") renderFormulas();
    if(tab === "topic") renderTopicSelect();
    if(tab === "exam") renderExamPapers();
    if(tab === "daily") renderDailyHistory();
  });
});
document.getElementById("streakMini").addEventListener("click", ()=>{
  document.querySelector('nav.tabs button[data-tab="check"]').click();
});

// ============ Module 1 — Knowledge Map ============
let blankMode = false;
let knowledgeChart = null;
let curView = "map";

function processBlanks(detail){
  if(!detail) return "";
  let text = detail.text || "";
  if(detail.blanks && blankMode){
    detail.blanks.forEach(b=>{
      const re = new RegExp("【"+escapeReg(b)+"】","g");
      text = text.replace(re, `<span class="blank" data-ans="${escapeHtml(b)}">${escapeHtml(b)}</span>`);
    });
  } else {
    text = text.replace(/【|】/g,"");
  }
  return text;
}
function escapeHtml(s){return String(s).replace(/[<>&"']/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;","\"":"&quot;","'":"&#39;"}[c]))}
function escapeReg(s){return s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}

function renderKnowledgeMap(){
  if(!window.echarts){return}
  if(!knowledgeChart) knowledgeChart = echarts.init(document.getElementById("knowledgeMap"));
  knowledgeChart.setOption({
    tooltip:{trigger:"item",triggerOn:"mousemove"},
    series:[{
      type:"tree", data:[knowledgeData],
      top:"4%", left:"10%", bottom:"4%", right:"22%",
      symbolSize:8, initialTreeDepth:2,
      label:{position:"left",verticalAlign:"middle",align:"right",fontSize:13},
      leaves:{label:{position:"right",verticalAlign:"middle",align:"left"}},
      emphasis:{focus:"descendant"},
      expandAndCollapse:true,
      animationDuration:400
    }]
  });
  knowledgeChart.off("click");
  knowledgeChart.on("click", p=>{
    if(p.data && p.data.detail){
      state.mapClicks = (state.mapClicks||0) + 1; saveState();
      showNodeDetail(p.data);
    }
  });
}

function showNodeDetail(node){
  const det = node.detail || {};
  const html = `
    <h3>${escapeHtml(node.name)}</h3>
    <div class="leaf-text" style="line-height:1.8">${processBlanks(det)}</div>
    ${det.mnemonic ? `<div class="mnemonic">📌 口诀：${escapeHtml(det.mnemonic)}</div>` : ""}
  `;
  const target = document.getElementById("nodeDetail");
  target.innerHTML = html;
  bindBlanks(target);
  target.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function bindBlanks(scope){
  scope.querySelectorAll(".blank").forEach(el=>{
    el.addEventListener("click", ()=>el.classList.toggle("revealed"));
  });
}

function renderTreeView(){
  const root = document.getElementById("knowledgeTree");
  if(!knowledgeData.children.some(d => (d.children||[]).length)){
    root.innerHTML = `<div class="empty-tip">数据正在加载……</div>`;
    return;
  }
  let html = `<div class="tree-domains">`;
  knowledgeData.children.forEach((domain, di)=>{
    const chapters = domain.children || [];
    const totalLeaves = chapters.reduce((s,c)=>s+(c.children||[]).length, 0);
    html += `<div class="tree-domain" data-di="${di}">
      <div class="tree-domain-head"><span class="caret">▼</span>${escapeHtml(domain.name)}<span class="count">${chapters.length} 章 · ${totalLeaves} 点</span></div>
      <div class="tree-chapters">`;
    chapters.forEach((ch, ci)=>{
      html += `<div class="tree-chapter" data-di="${di}" data-ci="${ci}">
        <div class="tree-chapter-head"><span class="caret">▼</span>${escapeHtml(ch.name)}${ch.grade?`<span class="grade-tag">${escapeHtml(ch.grade)}</span>`:""}<span class="count">${(ch.children||[]).length}</span></div>
        <div class="tree-leaves">`;
      (ch.children||[]).forEach((leaf, li)=>{
        html += `<div class="tree-leaf">
          <div class="leaf-name">▸ ${escapeHtml(leaf.name)}</div>
          <div class="leaf-text">${processBlanks(leaf.detail)}</div>
          ${leaf.detail&&leaf.detail.mnemonic?`<div class="leaf-mnemonic">📌 ${escapeHtml(leaf.detail.mnemonic)}</div>`:""}
        </div>`;
      });
      html += `</div></div>`;
    });
    html += `</div></div>`;
  });
  html += `</div>`;
  root.innerHTML = html;
  bindBlanks(root);
  root.querySelectorAll(".tree-domain-head").forEach(h=>{
    h.addEventListener("click", ()=>h.parentElement.classList.toggle("collapsed"));
  });
  root.querySelectorAll(".tree-chapter-head").forEach(h=>{
    h.addEventListener("click", ()=>h.parentElement.classList.toggle("collapsed"));
  });
}

document.getElementById("viewSwitch").addEventListener("click", e=>{
  const b = e.target.closest(".vbtn"); if(!b) return;
  document.querySelectorAll("#viewSwitch .vbtn").forEach(x=>x.classList.remove("active"));
  b.classList.add("active");
  curView = b.dataset.view;
  if(curView === "map"){
    document.getElementById("knowledgeMap").style.display = "block";
    document.getElementById("knowledgeTree").style.display = "none";
    renderKnowledgeMap();
  } else {
    document.getElementById("knowledgeMap").style.display = "none";
    document.getElementById("knowledgeTree").style.display = "block";
    renderTreeView();
  }
});
document.getElementById("btnExpandAll").addEventListener("click", ()=>{
  if(curView === "tree"){
    document.querySelectorAll("#knowledgeTree .tree-domain, #knowledgeTree .tree-chapter")
      .forEach(el=>el.classList.remove("collapsed"));
  }
});
document.getElementById("btnCollapseAll").addEventListener("click", ()=>{
  if(curView === "tree"){
    document.querySelectorAll("#knowledgeTree .tree-chapter").forEach(el=>el.classList.add("collapsed"));
  }
});
document.getElementById("btnBlankMode").addEventListener("click", e=>{
  blankMode = !blankMode;
  e.target.textContent = "👀 半填空模式：" + (blankMode?"开":"关");
  if(curView === "tree") renderTreeView();
  const det = document.getElementById("nodeDetail");
  if(det.querySelector("h3") && det.querySelector(".leaf-text")) det.innerHTML = det.innerHTML; // unchanged
});

window.addEventListener("resize", ()=>{ if(knowledgeChart) knowledgeChart.resize(); });

// ============ Module 2 — Formula Handbook ============
let curFormulaCat = "全部";
let formulaHideMode = false;

function renderFormulas(){
  const cats = ["全部", ...new Set(formulas.map(f=>f.cat))];
  const catBox = document.getElementById("bookCats");
  catBox.innerHTML = cats.map(c=>`<button class="cat ${c===curFormulaCat?"active":""}" data-c="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join("");
  catBox.querySelectorAll(".cat").forEach(b=>{
    b.addEventListener("click",()=>{ curFormulaCat = b.dataset.c; renderFormulas(); });
  });
  const list = curFormulaCat === "全部" ? formulas : formulas.filter(f=>f.cat===curFormulaCat);
  const grid = document.getElementById("formulaGrid");
  if(list.length === 0){
    grid.innerHTML = `<div class="empty-tip">暂无该分类公式。</div>`;
  } else {
    grid.innerHTML = list.map(f=>{
      const ok = !!state.formulaMastery[f.id];
      return `<div class="formula-card ${ok?"mastered":""} ${formulaHideMode?"hide-mode":""}" data-id="${f.id}">
        <span class="fcat">${escapeHtml(f.cat)}</span>
        <div class="fname">${escapeHtml(f.name)}</div>
        <div class="fexpr">${escapeHtml(f.expr)}</div>
        ${f.note?`<div class="fnote">${escapeHtml(f.note)}</div>`:""}
        <div class="fmark">${ok?"✓ 已记住":"标记为已记住"}</div>
      </div>`;
    }).join("");
  }
  grid.querySelectorAll(".fmark").forEach(b=>{
    b.addEventListener("click",()=>{
      const id = b.parentElement.dataset.id;
      state.formulaMastery[id] = !state.formulaMastery[id];
      saveState(); renderFormulas();
    });
  });
  if(formulaHideMode){
    grid.querySelectorAll(".fexpr, .fnote").forEach(el=>{
      el.addEventListener("click", ()=>el.parentElement.classList.toggle("revealed"));
    });
  }
  document.getElementById("bookTotalNum").textContent = formulas.length;
  document.getElementById("bookMasteredNum").textContent = Object.values(state.formulaMastery).filter(Boolean).length;
}
document.getElementById("bookHideAll").addEventListener("click", e=>{
  formulaHideMode = !formulaHideMode;
  e.target.textContent = "👀 默写模式：" + (formulaHideMode?"开":"关");
  renderFormulas();
});

// ============ Module 3 — Daily Calculation ============
let dailySession = null;

function genCalcProblem(level){
  const r = (a,b)=>Math.floor(Math.random()*(b-a+1))+a;
  const choose = arr => arr[Math.floor(Math.random()*arr.length)];
  if(level === "basic"){
    const a = r(10,99), b = r(10,99);
    const op = choose(["+","-"]);
    const ans = op==="+" ? a+b : Math.max(a,b)-Math.min(a,b);
    return {q:`${Math.max(a,b)} ${op} ${Math.min(a,b)} = `, a:String(ans)};
  }
  if(level === "mid"){
    const t = r(1,4);
    if(t===1){ const a=r(2,9),b=r(11,99); return {q:`${a} × ${b} = `, a:String(a*b)}; }
    if(t===2){ const b=r(2,9),k=r(2,9),a=b*k+r(0,b-1); return {q:`${a} ÷ ${b} = (商 …… 余)`, a:`${Math.floor(a/b)}……${a%b}`}; }
    if(t===3){ const a=r(1,9)/10, b=r(1,9)/10; return {q:`${a.toFixed(1)} + ${b.toFixed(1)} = `, a:(a+b).toFixed(1)}; }
    const a=r(2,12),b=r(2,12),c=r(2,9); return {q:`${a} × ${b} - ${c} = `, a:String(a*b-c)};
  }
  // hard
  const t = r(1,4);
  if(t===1){ // 解方程 ax+b=c
    const x=r(2,12), a=r(2,9), b=r(1,30), c=a*x+b;
    return {q:`解方程 ${a}x + ${b} = ${c}, x = `, a:String(x)};
  }
  if(t===2){ // 分数加减 同分母
    const d=r(4,12), p=r(1,d-1), q=r(1,d-1);
    const sum = p+q, g = gcd(sum,d), s = sum/g+"/"+d/g;
    return {q:`${p}/${d} + ${q}/${d} = (最简）`, a:s};
  }
  if(t===3){ // 百分数
    const a=r(20,300), p=choose([10,15,20,25,30,40,50]);
    return {q:`${a} 的 ${p}% = `, a:String(Math.round(a*p)/100)};
  }
  // 圆面积
  const r1=r(2,12);
  return {q:`半径 ${r1} cm 的圆面积 = (π取3.14, cm²)`, a:(3.14*r1*r1).toFixed(2)};
}
function gcd(a,b){ return b?gcd(b,a%b):a; }

document.getElementById("dailyDiff").addEventListener("click", e=>{
  const b = e.target.closest("button"); if(!b) return;
  document.querySelectorAll("#dailyDiff button").forEach(x=>x.classList.remove("active"));
  b.classList.add("active");
});
document.getElementById("dailyCount").addEventListener("click", e=>{
  const b = e.target.closest("button"); if(!b) return;
  document.querySelectorAll("#dailyCount button").forEach(x=>x.classList.remove("active"));
  b.classList.add("active");
});
document.getElementById("dailyStart").addEventListener("click", ()=>{
  const level = document.querySelector("#dailyDiff button.active").dataset.d;
  const count = +document.querySelector("#dailyCount button.active").dataset.c;
  startDaily(level, count);
});

function startDaily(level, count){
  const items = Array.from({length:count}, ()=>genCalcProblem(level));
  dailySession = {items, startTs:Date.now(), level, submitted:false};
  const st = document.getElementById("dailyStage");
  st.innerHTML = items.map((it,i)=>`
    <div class="daily-q" data-i="${i}">
      <span class="qno">${i+1}</span>
      <span class="qbody">${escapeHtml(it.q)}</span>
      <input type="text" class="d-in" placeholder="答案">
      <span class="res"></span>
    </div>
  `).join("") + `
    <div class="daily-foot">
      <button class="btn primary" id="dailySubmit">📤 提交批改</button>
      <span class="score" id="dailyScore"></span>
    </div>
  `;
  document.getElementById("dailySubmit").addEventListener("click", submitDaily);
  startDailyTimer();
}

function startDailyTimer(){
  clearInterval(dailySession._timer);
  dailySession._timer = setInterval(()=>{
    if(dailySession.submitted){clearInterval(dailySession._timer);return}
    const sec = Math.floor((Date.now()-dailySession.startTs)/1000);
    document.getElementById("dailyTimer").textContent = sec+"″";
  }, 1000);
}

function normalizeAnswer(s){
  return String(s||"").trim().replace(/\s+/g,"").replace(/。/g,"").replace(/，/g,",");
}
function submitDaily(){
  if(!dailySession || dailySession.submitted) return;
  dailySession.submitted = true;
  let correct = 0;
  dailySession.items.forEach((it,i)=>{
    const row = document.querySelector(`.daily-q[data-i="${i}"]`);
    const inp = row.querySelector(".d-in");
    const user = normalizeAnswer(inp.value);
    const ans = normalizeAnswer(it.a);
    const ok = user === ans;
    if(ok) correct++;
    row.querySelector(".res").textContent = ok?"✓":"✗ "+it.a;
    row.querySelector(".res").className = "res "+(ok?"ok":"no");
    inp.disabled = true;
    if(!ok){
      addError({
        q: it.q + (ok?"":""),
        type: "calc",
        a: it.a,
        userA: inp.value,
        topic: "每日计算",
        reason: "careless",
        source: "daily"
      });
      const exp = document.createElement("div");
      exp.className = "exp";
      exp.textContent = `参考答案：${it.a}`;
      row.appendChild(exp);
    }
  });
  const dur = Math.floor((Date.now()-dailySession.startTs)/1000);
  const score = Math.round(correct/dailySession.items.length*100);
  document.getElementById("dailyScore").innerHTML = `成绩：${correct} / ${dailySession.items.length}（${score} 分）　用时 ${dur} 秒`;
  state.dailyHistory.push({date:todayStr(), score, total:dailySession.items.length, durationSec:dur});
  if(state.dailyHistory.length > 20) state.dailyHistory.shift();
  state.dailyDoneCount = (state.dailyDoneCount||0) + 1;
  state.quizCount = (state.quizCount||0) + 1;
  if(score > (state.bestScore||0)) state.bestScore = score;
  saveState();
  renderDailyHistory();
  toast(score===100?"🎉 全对！太棒了":"加油，错题已收入错题本");
}

function renderDailyHistory(){
  const box = document.getElementById("dailyHistoryBars");
  const recent = state.dailyHistory.slice(-7);
  if(recent.length === 0){
    box.innerHTML = `<div class="legend">还没有记录，开始你的第一次挑战吧～</div>`;
    return;
  }
  box.innerHTML = recent.map(r=>{
    const h = Math.max(8, r.score*0.8);
    return `<div class="h-bar" style="height:${h}%" data-val="${r.score}" title="${r.date} ${r.score}分"></div>`;
  }).join("");
}

// ============ Module 4 — Topic Practice ============
let topicSession = null;

function getAllTopics(){
  const set = new Set();
  quizPool.forEach(q=>{ if(q.topic) set.add(q.topic); });
  return [...set].sort();
}

function renderTopicSelect(){
  const sel = document.getElementById("topicSelect");
  if(sel.options.length <= 1){
    const topics = getAllTopics();
    const cur = sel.value;
    sel.innerHTML = `<option value="">— 选择专题 —</option>` +
      topics.map(t=>`<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
    if(cur) sel.value = cur;
  }
  let done=0, correct=0;
  Object.values(state.topicProgress||{}).forEach(p=>{ done+=p.done||0; correct+=p.correct||0; });
  document.getElementById("topicDoneNum").textContent = done;
  document.getElementById("topicAccNum").textContent = done?Math.round(correct/done*100)+"%":"—";
}

document.getElementById("topicStart").addEventListener("click", ()=>{
  const topic = document.getElementById("topicSelect").value;
  if(!topic){ toast("请先选择一个专题"); return; }
  const pool = quizPool.filter(q=>q.topic===topic);
  if(pool.length === 0){ toast("该专题暂无题目"); return; }
  const items = shuffle([...pool]).slice(0, Math.min(8, pool.length));
  topicSession = {topic, items};
  renderTopicQuestions();
});

function shuffle(arr){
  for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}
  return arr;
}

function renderTopicQuestions(){
  const stage = document.getElementById("topicStage");
  stage.innerHTML = topicSession.items.map((q,i)=>renderQuestionHTML(q,i,"topic")).join("") + `
    <div class="topic-foot">
      <button class="btn primary" id="topicSubmit">📤 提交批改</button>
      <span class="score" id="topicScore"></span>
    </div>
  `;
  bindQuestionInteractions(stage);
  document.getElementById("topicSubmit").addEventListener("click", submitTopic);
}

function renderQuestionHTML(q, i, src){
  let body = "";
  if(q.type === "choice"){
    body = `<div class="opts">${q.opts.map((o,oi)=>`
      <label><input type="radio" name="q${i}" value="${oi}"> ${escapeHtml(o)}</label>
    `).join("")}</div>`;
  } else if(q.type === "true"){
    body = `<div class="opts">
      <label><input type="radio" name="q${i}" value="1"> 正确 ✓</label>
      <label><input type="radio" name="q${i}" value="0"> 错误 ✗</label>
    </div>`;
  } else { // fill / calc
    body = `<input class="fillin" data-i="${i}" placeholder="输入答案">`;
  }
  return `<div class="topic-q" data-i="${i}" data-src="${src}">
    <div class="q-head"><span class="qtype">${typeLabel(q.type)}</span><span>${i+1}.</span></div>
    <div class="q-text">${escapeHtml(q.q)}</div>
    ${body}
    <div class="res"></div>
  </div>`;
}
function typeLabel(t){return {choice:"选择",fill:"填空",calc:"计算",true:"判断"}[t]||t}

function bindQuestionInteractions(scope){
  scope.querySelectorAll(".opts label").forEach(l=>{
    l.addEventListener("click", ()=>{
      const sib = l.parentElement.querySelectorAll("label");
      sib.forEach(x=>x.classList.remove("picked"));
      l.classList.add("picked");
    });
  });
}

function checkAnswer(q, picked){
  if(q.type === "choice") return parseInt(picked) === q.a;
  if(q.type === "true") return (picked === "1") === !!q.a;
  // fill / calc
  const u = normalizeAnswer(picked);
  if(Array.isArray(q.a)) return q.a.some(x=>normalizeAnswer(x)===u);
  return normalizeAnswer(q.a) === u;
}

function submitTopic(){
  let correct = 0;
  topicSession.items.forEach((q,i)=>{
    const row = document.querySelector(`#topicStage .topic-q[data-i="${i}"]`);
    let user = "";
    if(q.type === "choice" || q.type === "true"){
      const sel = row.querySelector('input[type="radio"]:checked');
      user = sel ? sel.value : "";
      row.querySelectorAll(".opts label").forEach((l,oi)=>{
        if(q.type === "choice" && oi === q.a) l.classList.add("correct");
        if(q.type === "true" && ((oi===0)===!!q.a)) l.classList.add("correct");
      });
      if(sel && !checkAnswer(q,user)) sel.parentElement.classList.add("wrong");
    } else {
      const inp = row.querySelector(".fillin");
      user = inp.value; inp.disabled = true;
    }
    const ok = user!=="" && checkAnswer(q,user);
    if(ok) correct++;
    row.querySelector(".res").innerHTML = ok?'<span class="ok">✓ 答对</span>':`<span class="no">✗ 参考：${escapeHtml(Array.isArray(q.a)?q.a[0]:String(q.a))}</span>`;
    if(!ok){
      // reason picker
      const rp = document.createElement("div");
      rp.className = "reason-pick show";
      rp.innerHTML = `<small>这道题错了，原因可能是：</small>
        <button data-r="careless">粗心</button>
        <button data-r="concept">概念不清</button>
        <button data-r="block">思路阻塞</button>`;
      row.appendChild(rp);
      rp.addEventListener("click", e=>{
        const b = e.target.closest("button"); if(!b) return;
        rp.querySelectorAll("button").forEach(x=>x.classList.remove("picked"));
        b.classList.add("picked");
        addError({
          q:q.q, type:q.type, opts:q.opts, a:q.a, exp:q.exp,
          topic:topicSession.topic, reason:b.dataset.r, source:"topic", userA:user
        });
        toast("已加入错题本");
      });
      // default add (without reason) if user navigates away
      addError({
        q:q.q, type:q.type, opts:q.opts, a:q.a, exp:q.exp,
        topic:topicSession.topic, reason:"careless", source:"topic", userA:user
      });
      if(q.exp){
        const exp = document.createElement("div");
        exp.className = "exp"; exp.textContent = "解析：" + q.exp;
        row.appendChild(exp);
      }
    }
  });
  document.getElementById("topicSubmit").disabled = true;
  const score = Math.round(correct/topicSession.items.length*100);
  document.getElementById("topicScore").innerHTML = `<b style="font-size:18px;color:var(--primary-dark)">${correct} / ${topicSession.items.length}（${score} 分）</b>`;
  // 进度
  const tp = state.topicProgress[topicSession.topic] || {done:0,correct:0};
  tp.done += topicSession.items.length;
  tp.correct += correct;
  state.topicProgress[topicSession.topic] = tp;
  state.quizCount = (state.quizCount||0) + 1;
  if(score > (state.bestScore||0)) state.bestScore = score;
  saveState();
  renderTopicSelect();
}

// ============ Module 5 — Error Notebook ============
let curErrorReason = "all";
function addError(e){
  // 去重：同一题不重复记录
  if(state.errorBook.some(x=>x.q===e.q && x.source===e.source)) return;
  e.ts = Date.now();
  e.id = "e_"+e.ts+"_"+Math.floor(Math.random()*1000);
  state.errorBook.unshift(e);
  if(state.errorBook.length > 200) state.errorBook.pop();
  saveState();
}
function renderErrorList(){
  const list = curErrorReason === "all" ?
    state.errorBook : state.errorBook.filter(e=>e.reason===curErrorReason);
  document.getElementById("errorTotalNum").textContent = state.errorBook.length;
  const root = document.getElementById("errorList");
  if(list.length === 0){
    root.innerHTML = `<div class="empty-tip">${state.errorBook.length===0?"还没有错题。继续努力～":"该原因下没有错题。"}</div>`;
    return;
  }
  root.innerHTML = list.map(e=>`
    <div class="error-card" data-id="${e.id}">
      <div class="e-head">
        <span class="e-reason">${reasonText(e.reason)}</span>
        <span class="e-topic">${escapeHtml(e.topic||"未分类")}</span>
        <span style="margin-left:auto">${new Date(e.ts).toLocaleDateString()}</span>
      </div>
      <div class="e-q">${escapeHtml(e.q)}</div>
      <div class="e-ans">你的答：${escapeHtml(e.userA||"（未作答）")}　|　正确答：${escapeHtml(Array.isArray(e.a)?e.a[0]:String(e.a))}</div>
      ${e.exp?`<div class="e-ans" style="color:#78350f;background:#fef9c3;padding:6px 10px;border-radius:6px">📘 ${escapeHtml(e.exp)}</div>`:""}
      <div class="e-actions">
        <button class="btn redo">🔁 重做一遍</button>
        <button class="btn rm">🗑️ 移除</button>
      </div>
    </div>
  `).join("");
  root.querySelectorAll(".redo").forEach(b=>b.addEventListener("click", e=>redoError(e.target.closest(".error-card").dataset.id)));
  root.querySelectorAll(".rm").forEach(b=>b.addEventListener("click", e=>removeError(e.target.closest(".error-card").dataset.id)));
}
function reasonText(r){return {careless:"粗心",concept:"概念不清",block:"思路阻塞"}[r]||"其他"}
function redoError(id){
  const e = state.errorBook.find(x=>x.id===id); if(!e) return;
  const ans = prompt(e.q+"\n请输入你的答案：");
  if(ans === null) return;
  const ok = checkAnswer(e, ans);
  if(ok){
    state.errorFixed = (state.errorFixed||0)+1;
    state.errorBook = state.errorBook.filter(x=>x.id!==id);
    saveState();
    renderErrorList();
    toast("🎉 答对！错题已移除");
  } else {
    toast("还差一点，再试试～ 答案: "+(Array.isArray(e.a)?e.a[0]:e.a));
  }
}
function removeError(id){
  state.errorBook = state.errorBook.filter(x=>x.id!==id);
  saveState();
  renderErrorList();
}
document.getElementById("errorReason").addEventListener("click", e=>{
  const b = e.target.closest("button"); if(!b) return;
  document.querySelectorAll("#errorReason button").forEach(x=>x.classList.remove("active"));
  b.classList.add("active");
  curErrorReason = b.dataset.r;
  renderErrorList();
});
document.getElementById("errorClear").addEventListener("click", ()=>{
  if(state.errorBook.length === 0){toast("已经是空的啦");return}
  if(!confirm("确认清空所有错题？此操作不可撤销。")) return;
  state.errorBook = []; saveState(); renderErrorList(); toast("错题本已清空");
});

// ============ Module 6 — Mock Exam ============
let examSession = null;

function renderExamPapers(){
  const root = document.getElementById("examPaperList");
  root.style.display = "grid";
  document.getElementById("examStage").style.display = "none";
  document.getElementById("examReport").style.display = "none";
  root.innerHTML = examPapers.map(p=>{
    const cnt = quizPool.filter(p.filter).length;
    return `<div class="exam-paper" data-id="${p.id}">
      <h4>📝 ${escapeHtml(p.title)}<span class="ept">${escapeHtml(p.year)}</span></h4>
      <p>题目：${cnt} 题（系统抽 20 题）</p>
      <p>限时：${p.totalMin} 分钟</p>
      <p style="color:var(--primary-dark);font-weight:500">点击开始 →</p>
    </div>`;
  }).join("");
  root.querySelectorAll(".exam-paper").forEach(p=>{
    p.addEventListener("click", ()=>startExam(p.dataset.id));
  });
}

function startExam(paperId){
  const paper = examPapers.find(p=>p.id===paperId); if(!paper) return;
  const pool = quizPool.filter(paper.filter);
  if(pool.length < 5){ toast("题量不足，请先做更多专题练习。"); return; }
  const items = shuffle([...pool]).slice(0, Math.min(20, pool.length));
  examSession = {paper, items, startTs:Date.now(), endTs:Date.now()+paper.totalMin*60*1000, submitted:false};
  document.getElementById("examPaperList").style.display = "none";
  const stage = document.getElementById("examStage");
  stage.style.display = "block";
  stage.innerHTML = `
    <div class="exam-bar">
      <div><b>${escapeHtml(paper.title)}</b>　${items.length} 题</div>
      <div class="timer" id="examTimer">--:--</div>
      <button class="btn primary" id="examSubmit">📤 交卷</button>
    </div>
    <div id="examQs"></div>
  `;
  document.getElementById("examQs").innerHTML = items.map((q,i)=>renderQuestionHTML(q,i,"exam")).join("");
  bindQuestionInteractions(document.getElementById("examQs"));
  document.getElementById("examSubmit").addEventListener("click", submitExam);
  examSession._timer = setInterval(updateExamTimer, 500);
  updateExamTimer();
}
function updateExamTimer(){
  const remain = Math.max(0, examSession.endTs - Date.now());
  const m = Math.floor(remain/60000), s = Math.floor((remain%60000)/1000);
  const t = document.getElementById("examTimer");
  if(!t) return;
  t.textContent = String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");
  if(remain < 60000) t.classList.add("warn");
  if(remain <= 0 && !examSession.submitted){ submitExam(); }
}
function submitExam(){
  if(!examSession || examSession.submitted) return;
  examSession.submitted = true;
  clearInterval(examSession._timer);
  const dur = Math.floor((Date.now()-examSession.startTs)/1000);
  let correct = 0;
  const perTopic = {};
  examSession.items.forEach((q,i)=>{
    const row = document.querySelector(`#examQs .topic-q[data-i="${i}"]`);
    let user = "";
    if(q.type === "choice" || q.type === "true"){
      const sel = row.querySelector('input[type="radio"]:checked');
      user = sel ? sel.value : "";
    } else {
      user = row.querySelector(".fillin").value;
    }
    const ok = user!=="" && checkAnswer(q,user);
    if(ok) correct++;
    const tp = perTopic[q.topic] = perTopic[q.topic] || {done:0,correct:0};
    tp.done++; if(ok) tp.correct++;
    if(!ok){
      addError({q:q.q,type:q.type,opts:q.opts,a:q.a,exp:q.exp,
        topic:q.topic,reason:"concept",source:"exam",userA:user});
    }
  });
  const score = Math.round(correct/examSession.items.length*100);
  state.examScores.push({paperId:examSession.paper.id, score, total:examSession.items.length, ts:Date.now(), perTopic, durationSec:dur});
  if(state.examScores.length > 10) state.examScores.shift();
  if(score > (state.examBestScore||0)) state.examBestScore = score;
  if(score > (state.bestScore||0)) state.bestScore = score;
  state.quizCount = (state.quizCount||0) + 1;
  saveState();
  // 报告
  document.getElementById("examStage").style.display = "none";
  const rep = document.getElementById("examReport");
  rep.style.display = "block";
  const minU = Math.floor(dur/60), secU = dur%60;
  rep.innerHTML = `
    <h3>📋 模拟考报告 — ${escapeHtml(examSession.paper.title)}</h3>
    <div class="score-big">${score} <span style="font-size:16px;color:var(--ink-2)">/ 100</span></div>
    <p>正确 ${correct} / ${examSession.items.length}　|　用时 ${minU}分${secU}秒</p>
    <h4>各专题正确率</h4>
    <div class="reason-bars">
      ${Object.entries(perTopic).map(([t,v])=>{
        const p = Math.round(v.correct/v.done*100);
        return `<div class="r-row"><span class="r-name">${escapeHtml(t)}</span>
          <div class="r-track"><div class="r-fill" style="width:${p}%"></div></div>
          <span style="min-width:50px;text-align:right">${v.correct}/${v.done}</span></div>`;
      }).join("")}
    </div>
    <div style="margin-top:14px"><button class="btn" id="examBack">← 返回试卷列表</button></div>
  `;
  document.getElementById("examBack").addEventListener("click", renderExamPapers);
  toast(score>=85?"🎉 出色！可以挑战更高难度":"再接再厉，错题已收入错题本");
}

// ============ Module 7 — Dashboard ============
function renderDashboard(){
  // 雷达图（六大模块掌握度）
  const domains = knowledgeData.children.map(d => d.name);
  const radar = domains.map(name=>{
    let done=0, correct=0;
    Object.entries(state.topicProgress||{}).forEach(([t,p])=>{
      // 简单关键字匹配
      if(matchDomain(t, name)){ done+=p.done; correct+=p.correct; }
    });
    const acc = done?Math.round(correct/done*100):0;
    return acc;
  });
  if(window.echarts){
    const el = document.getElementById("radarChart");
    const chart = echarts.init(el);
    chart.setOption({
      tooltip:{},
      radar:{
        indicator: domains.map(n=>({name:n, max:100})),
        radius:"65%"
      },
      series:[{type:"radar", data:[{value:radar, name:"正确率(%)",
        areaStyle:{color:"rgba(99,102,241,.25)"},
        lineStyle:{color:"#6366f1"},
        itemStyle:{color:"#6366f1"}
      }]}]
    });
    setTimeout(()=>chart.resize(), 80);
  }
  // 走势
  const accBars = document.getElementById("dashAccBars");
  const recent = state.dailyHistory.slice(-10);
  if(recent.length === 0) accBars.innerHTML = `<div class="legend">还没有记录</div>`;
  else accBars.innerHTML = recent.map(r=>`<div class="h-bar" style="height:${Math.max(8,r.score*0.8)}%" data-val="${r.score}"></div>`).join("");
  // 错题原因分布
  const counts = {careless:0, concept:0, block:0};
  state.errorBook.forEach(e=>{ if(counts[e.reason]!==undefined) counts[e.reason]++; });
  const max = Math.max(1, ...Object.values(counts));
  const rb = document.getElementById("reasonBars");
  rb.innerHTML = Object.entries({careless:"粗心",concept:"概念不清",block:"思路阻塞"}).map(([k,name])=>{
    const c = counts[k];
    return `<div class="r-row"><span class="r-name">${name}</span>
      <div class="r-track"><div class="r-fill" style="width:${c/max*100}%"></div></div>
      <span style="min-width:30px;text-align:right">${c}</span></div>`;
  }).join("");
  // 薄弱题集
  const weak = state.errorBook.slice(0,10);
  document.getElementById("weakList").innerHTML = weak.length === 0 ?
    `<li style="color:var(--ink-3);list-style:none">暂无错题</li>` :
    weak.map(e=>`<li><b>${escapeHtml(e.topic||"")}</b> · ${escapeHtml(e.q)}　<small style="color:var(--accent)">参考：${escapeHtml(Array.isArray(e.a)?e.a[0]:String(e.a))}</small></li>`).join("");
  // 昵称
  const wn = document.getElementById("watcherName");
  wn.value = state.watcherName||"";
  wn.onblur = ()=>{ state.watcherName = wn.value; saveState(); };
}
function matchDomain(topic, domainName){
  if(/数与运算/.test(domainName)) return /加|减|乘|除|计算|分数|小数|百分|整数|大数|因数|倍数|质数|合数|余数/.test(topic);
  if(/代数初步/.test(domainName)) return /方程|代数|字母|比例|正比例|反比例|比$|未知数/.test(topic);
  if(/几何图形/.test(domainName)) return /图形|周长|面积|体积|角|圆|长方|正方|三角|梯形|圆柱|圆锥|平行|垂直|对称|旋转|平移|位置|方向|观察/.test(topic);
  if(/统计与概率/.test(domainName)) return /统计|条形|折线|扇形|平均数|可能性|概率/.test(topic);
  if(/量率与单位/.test(domainName)) return /单位|长度|质量|时间|人民币|公顷|面积单位|体积单位|克|吨|千克|克和千克|时分秒|年月日/.test(topic);
  if(/生活应用/.test(domainName)) return /广角|搭配|植树|鸽巢|鸡兔|集合|找次品|优化|沏茶|烙饼|推理|生活|实践/.test(topic);
  return false;
}

// ============ Module 8 — Check-in Wall ============
function renderCheckin(){
  document.getElementById("streakBig").textContent = state.streakDays||0;
  document.getElementById("streakNum").textContent = state.streakDays||0;
  document.getElementById("quizCountBig").textContent = state.quizCount||0;
  document.getElementById("bestScoreBig").textContent = state.bestScore||0;
  // 目标
  document.getElementById("goalCurrent").textContent = state.weeklyGoal? "🎯 当前目标：" + state.weeklyGoal : "";
  // 勋章
  const badges = document.getElementById("badgeGrid");
  badges.innerHTML = badgeDefs.map(b=>{
    const ok = b.check(state);
    return `<div class="badge ${ok?"unlocked":""}">
      <div class="b-icon">${b.icon}</div>
      <div class="b-name">${b.name}</div>
      <div class="b-desc">${b.desc}</div>
    </div>`;
  }).join("");
  // 日历
  renderCalendar();
}
function renderCalendar(){
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  document.getElementById("calMonthLabel").textContent = `${y}年${m+1}月打卡`;
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m+1, 0).getDate();
  const dates = [];
  for(let i=0;i<first;i++) dates.push("");
  for(let d=1; d<=days; d++) dates.push(d);
  const checked = new Set(state.checkInDates||[]);
  const today = todayStr();
  document.getElementById("calDays").innerHTML = dates.map(d=>{
    if(d === "") return `<div></div>`;
    const ds = `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const stamped = checked.has(ds);
    return `<div class="d ${stamped?"stamp":""} ${ds===today?"today":""}">${stamped?"✓":d}</div>`;
  }).join("");
  const monthCount = (state.checkInDates||[]).filter(d=>d.startsWith(`${y}-${String(m+1).padStart(2,"0")}`)).length;
  document.getElementById("stampCount").textContent = `已盖章 ${monthCount} 个`;
}
document.getElementById("checkInBtn").addEventListener("click", ()=>{
  const today = todayStr();
  if(state.checkInDates.includes(today)){ toast("今天已经打过卡啦"); return; }
  state.checkInDates.push(today);
  // 计算连续天数
  const sorted = [...state.checkInDates].sort();
  let streak = 1;
  const dt = new Date();
  for(let i=1;i<60;i++){
    dt.setDate(dt.getDate()-1);
    const ds = dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0")+"-"+String(dt.getDate()).padStart(2,"0");
    if(sorted.includes(ds)) streak++; else break;
  }
  state.streakDays = streak;
  state.lastCheckIn = today;
  saveState();
  document.getElementById("checkMsg").textContent = pickEncourage(streak);
  toast("🎉 打卡成功！连续打卡 "+streak+" 天");
  renderCheckin();
});
document.getElementById("goalSave").addEventListener("click", ()=>{
  const v = document.getElementById("goalInput").value.trim();
  if(!v){ toast("请填写目标内容"); return; }
  state.weeklyGoal = v;
  document.getElementById("goalInput").value = "";
  saveState();
  renderCheckin();
  toast("🎯 目标已保存，加油！");
});
function pickEncourage(streak){
  const arr = [
    "聪明在于学习，天才在于积累。",
    "每日一练，水滴石穿。",
    "把今天的努力，留给明天的自己。",
    "数学是逻辑的舞蹈，你跳得越来越好啦！",
    "连续打卡的小小坚持，成就大大的未来。"
  ];
  if(streak >= 30) return "🏅 连续 30 天！你是真正的复习王者！";
  if(streak >= 7) return "🔥 一周不间断！习惯已经形成！";
  return "📚 " + arr[Math.floor(Math.random()*arr.length)];
}

// ============ 启动 ============
function init(){
  document.getElementById("streakNum").textContent = state.streakDays||0;
  renderKnowledgeMap();
  // 校验 streak（昨天没打卡则归零）
  if(state.lastCheckIn){
    const d = new Date(state.lastCheckIn);
    const diff = Math.floor((Date.now()-d.getTime())/86400000);
    if(diff > 1){ state.streakDays = 0; saveState(); document.getElementById("streakNum").textContent = 0; }
  }
}
init();
