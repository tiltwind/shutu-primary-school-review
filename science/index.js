/* ===================== State ===================== */
const STATE_KEY = "shutu_science_state_v1";
const state = loadState();

function loadState(){
  try{
    const raw = localStorage.getItem(STATE_KEY);
    if(!raw) return defaultState();
    return Object.assign(defaultState(), JSON.parse(raw));
  }catch(e){return defaultState()}
}
function defaultState(){
  return {
    cardStatus:{},        // id -> "ok" | "no"
    arenaTotal:0,
    arenaScoreHistory:[],
    theatreSubmits:0,
    theatreIdeas:[],      // {who,txt}
    quizHistory:[],       // [{score,total,date}]
    bestScore:0,
    quizCount:0,
    maxCombo:0,
    mapClicks:0,
    masteredNodes:{},     // path -> 1
    weakTopics:{},        // domain -> wrong count
    streakDays:0,
    lastCheckin:null,     // YYYY-MM-DD
    stamps:[],            // [YYYY-MM-DD]
    studyMinutes:{},      // YYYY-MM-DD -> minutes
    sessionStart: Date.now()
  };
}
function saveState(){ localStorage.setItem(STATE_KEY, JSON.stringify(state)); }

/* ===================== Tabs ===================== */
const tabsEl = document.getElementById("tabs");
const modules = {
  map:document.getElementById("m-map"),
  cards:document.getElementById("m-cards"),
  arena:document.getElementById("m-arena"),
  theatre:document.getElementById("m-theatre"),
  quiz:document.getElementById("m-quiz"),
  passport:document.getElementById("m-passport"),
  dash:document.getElementById("m-dash"),
};
tabsEl.addEventListener("click", e=>{
  const btn = e.target.closest("button[data-tab]");
  if(!btn) return;
  setTab(btn.dataset.tab);
});
function setTab(name){
  Array.from(tabsEl.querySelectorAll("button")).forEach(b=>b.classList.toggle("active",b.dataset.tab===name));
  Object.entries(modules).forEach(([k,el])=>el.classList.toggle("active",k===name));
  if(name==="map" && !window._mapInited) initMap();
  if(name==="passport") refreshPassport();
  if(name==="dash") refreshDashboard();
  // record check-in for today
  recordCheckin();
}
document.getElementById("passportMini").onclick = ()=>setTab("passport");

/* ===================== Knowledge Map (ECharts) ===================== */
let chart, blankMode=false, currentView="map";
function buildPaths(node, path=[], paths=[]){
  const here = [...path,node.name];
  if(!node.children) paths.push(here);
  else node.children.forEach(c=>buildPaths(c, here, paths));
  return paths;
}
const allPaths = buildPaths(knowledgeData);

function initMap(){
  window._mapInited = true;
  chart = echarts.init(document.getElementById("knowledgeMap"));
  renderMap(true);
  // mastery total = number of leaf nodes
  document.getElementById("masteryTotal").textContent = allPaths.length;
  chart.on("click", params=>{
    if(!params.data || !params.data.detail) {
      // expand/collapse default behavior of tree
      return;
    }
    showNode(params.data);
  });
  document.getElementById("btnExpandAll").onclick = ()=>{
    if(currentView==="map") renderMap(false);
    else expandAllTree();
  };
  document.getElementById("btnCollapseAll").onclick = ()=>{
    if(currentView==="map") renderMap(true);
    else collapseAllTree();
  };
  document.getElementById("btnBlankMode").onclick = e=>{
    blankMode = !blankMode;
    e.target.classList.toggle("active", blankMode);
    e.target.textContent = "👀 半填空模式：" + (blankMode?"开":"关");
    if(currentView==="tree" && window._treeInited) renderTree();
  };
  document.getElementById("viewSwitch").addEventListener("click", e=>{
    const b = e.target.closest(".vbtn");
    if(!b) return;
    switchView(b.dataset.view);
  });
  window.addEventListener("resize", ()=>{ if(chart) chart.resize(); });
}

function switchView(view){
  if(view===currentView) return;
  currentView = view;
  document.querySelectorAll("#viewSwitch .vbtn").forEach(b=>{
    b.classList.toggle("active", b.dataset.view===view);
  });
  const mapEl = document.getElementById("knowledgeMap");
  const treeEl = document.getElementById("knowledgeTree");
  const detailEl = document.getElementById("nodeDetail");
  const legend = document.getElementById("viewLegend");
  if(view==="map"){
    mapEl.style.display = "block";
    treeEl.style.display = "none";
    detailEl.style.display = "block";
    if(legend) legend.textContent = "💡 提示：双击中心节点可重置视图";
    if(chart) chart.resize();
  }else{
    mapEl.style.display = "none";
    treeEl.style.display = "block";
    detailEl.style.display = "none";
    if(legend) legend.textContent = "💡 提示：点击领域 / 章节标题可展开收起";
    // re-render so mastery state changes made in map view are reflected
    renderTree();
  }
}

function countLeaves(node){
  if(!node.children || !node.children.length) return 1;
  return node.children.reduce((s,c)=>s+countLeaves(c),0);
}
function escapeAttr(s){
  return String(s)
    .replace(/&/g,"&amp;").replace(/"/g,"&quot;")
    .replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

function renderTree(){
  window._treeInited = true;
  const root = document.getElementById("knowledgeTree");
  const domains = (knowledgeData.children||[]);
  const totalChapters = domains.reduce((s,d)=>s+(d.children||[]).length,0);
  const totalLeaves = countLeaves(knowledgeData);
  const masteredCount = Object.values(state.masteredNodes||{}).filter(Boolean).length;
  let html = `<div class="tree-summary">
    <span class="pill">📚 ${domains.length} 个领域</span>
    <span class="pill">📖 ${totalChapters} 个章节</span>
    <span class="pill">🔖 ${totalLeaves} 个知识点</span>
    <span class="pill">✅ 已掌握 ${masteredCount} / ${totalLeaves}</span>
    <span class="hint">点击标题展开收起　·　点击右上"标记"记录已掌握</span>
  </div>`;
  if(!domains.length){
    html += `<div class="tree-empty">暂无知识点数据</div>`;
    root.innerHTML = html;
    return;
  }
  html += `<div class="tree-domains">`;
  domains.forEach((d,di)=>{
    const color = (d.itemStyle && d.itemStyle.color) || "#64748b";
    const chapters = d.children||[];
    const leafCount = countLeaves(d);
    html += `<div class="tree-domain" data-di="${di}" style="border-top:3px solid ${color}">
      <div class="tree-domain-head" style="color:${color}">
        <span class="caret">▼</span> ${d.name}
        <span class="count">${chapters.length} 章 · ${leafCount} 知识点</span>
      </div>
      <div class="tree-chapters">
        ${chapters.length ? chapters.map((ch,ci)=>renderTreeChapter(ch,di,ci,color)).join("") : '<div class="tree-empty" style="padding:14px">本领域暂无内容</div>'}
      </div>
    </div>`;
  });
  html += `</div>`;
  root.innerHTML = html;
  attachTreeHandlers();
}

function renderTreeChapter(ch, di, ci, color){
  const leaves = ch.children || [];
  return `<div class="tree-chapter" data-di="${di}" data-ci="${ci}">
    <div class="tree-chapter-head">
      <span class="caret">▼</span> ${ch.name}
      <span class="count">${leaves.length} 个</span>
    </div>
    <div class="tree-leaves">
      ${leaves.map(leaf=>renderTreeLeaf(leaf,color)).join("")}
    </div>
  </div>`;
}

function renderTreeLeaf(leaf, color){
  const det = leaf.detail || {};
  const mastered = state.masteredNodes[leaf.name] ? "mastered" : "";
  let text = det.text || "";
  if(text && blankMode && det.blanks){
    det.blanks.forEach(b=>{
      const re = new RegExp(b.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"g");
      text = text.replace(re, `<span class="blank" tabindex="0">${b}</span>`);
    });
  }
  return `<div class="tree-leaf ${mastered}" data-leaf="${escapeAttr(leaf.name)}">
    <div class="leaf-name">
      <span class="dot" style="color:${color}">●</span>
      <span>${leaf.name}</span>
      <button class="leaf-mark" type="button">${mastered?"✓ 已掌握":"☐ 标记"}</button>
    </div>
    ${text ? `<div class="leaf-text">${text}</div>` : ""}
    ${det.mnemonic ? `<div class="leaf-mnemonic">📝 ${det.mnemonic}</div>` : ""}
  </div>`;
}

function attachTreeHandlers(){
  const root = document.getElementById("knowledgeTree");
  root.querySelectorAll(".tree-domain-head").forEach(h=>{
    h.onclick = ()=>h.parentElement.classList.toggle("collapsed");
  });
  root.querySelectorAll(".tree-chapter-head").forEach(h=>{
    h.onclick = ()=>h.parentElement.classList.toggle("collapsed");
  });
  root.querySelectorAll(".leaf-mark").forEach(b=>{
    b.onclick = e=>{
      e.stopPropagation();
      const leafEl = b.closest(".tree-leaf");
      const key = leafEl.dataset.leaf;
      const isMastered = !!state.masteredNodes[key];
      state.masteredNodes[key] = isMastered ? 0 : 1;
      saveState();
      leafEl.classList.toggle("mastered", !isMastered);
      b.textContent = !isMastered ? "✓ 已掌握" : "☐ 标记";
      // update summary count without full re-render
      const total = countLeaves(knowledgeData);
      const masteredCount = Object.values(state.masteredNodes||{}).filter(Boolean).length;
      const pill = root.querySelector(".tree-summary .pill:nth-child(4)");
      if(pill) pill.textContent = `✅ 已掌握 ${masteredCount} / ${total}`;
      refreshPassport();
    };
  });
  root.querySelectorAll(".blank").forEach(b=>{
    b.addEventListener("click", ()=>b.classList.toggle("revealed"));
    b.addEventListener("mouseenter", ()=>b.classList.add("revealed"));
  });
}

function expandAllTree(){
  document.querySelectorAll("#knowledgeTree .tree-domain, #knowledgeTree .tree-chapter")
    .forEach(el=>el.classList.remove("collapsed"));
}
function collapseAllTree(){
  // collapse chapters but keep domains open so the top-level structure stays visible
  document.querySelectorAll("#knowledgeTree .tree-chapter")
    .forEach(el=>el.classList.add("collapsed"));
  document.querySelectorAll("#knowledgeTree .tree-domain")
    .forEach(el=>el.classList.remove("collapsed"));
}
function renderMap(collapse){
  function transform(node, depth){
    const o = {name:node.name, itemStyle:node.itemStyle, detail:node.detail};
    if(node.children){
      o.children = node.children.map(c=>transform(c, depth+1));
      if(collapse && depth>=1) o.collapsed = true;
    }
    return o;
  }
  const data = transform(knowledgeData, 0);
  chart.setOption({
    tooltip:{trigger:"item",triggerOn:"mousemove"},
    series:[{
      type:"tree",
      data:[data],
      top:"3%",bottom:"3%",left:"12%",right:"22%",
      symbol:"emptyCircle",symbolSize:9,
      orient:"LR",
      expandAndCollapse:true,
      initialTreeDepth:1,
      animationDurationUpdate:500,
      label:{position:"left",verticalAlign:"middle",align:"right",fontSize:13,color:"#0f172a"},
      leaves:{label:{position:"right",align:"left",color:"#1e3a8a"}},
      lineStyle:{color:"#94a3b8",curveness:0.4},
      emphasis:{focus:"descendant"}
    }]
  }, true);
}
function showNode(d){
  state.mapClicks = (state.mapClicks||0)+1;
  saveState();
  const det = d.detail || {};
  let html = `<h3>${d.name}</h3>`;
  if(det.text){
    let t = det.text;
    if(blankMode && det.blanks){
      det.blanks.forEach(b=>{
        const re = new RegExp(b.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"g");
        t = t.replace(re, `<span class="blank" tabindex="0">${b}</span>`);
      });
    }
    html += `<p>${t}</p>`;
  }
  if(det.mnemonic) html += `<div class="mnemonic">📝 口诀提示：${det.mnemonic}</div>`;
  // Mark mastered button
  const path = d.name;
  const mastered = state.masteredNodes[path];
  html += `<div style="margin-top:10px"><button class="btn" id="btnMaster" style="border:0;background:${mastered?'var(--accent-2)':'var(--primary)'};color:#fff;padding:6px 12px;border-radius:8px;cursor:pointer">${mastered?'✅ 已掌握':'☐ 标记已掌握'}</button></div>`;
  const el = document.getElementById("nodeDetail");
  el.innerHTML = html;
  // Attach blank reveal
  el.querySelectorAll(".blank").forEach(b=>{
    b.addEventListener("click",()=>b.classList.toggle("revealed"));
    b.addEventListener("mouseenter",()=>b.classList.add("revealed"));
  });
  el.querySelector("#btnMaster").onclick = ()=>{
    state.masteredNodes[path] = mastered ? 0 : 1;
    saveState();
    showNode(d);
    refreshPassport();
  };
}

/* ===================== Cards (Module 2) ===================== */
function renderCardFilter(){
  const filterBar = document.getElementById("cardFilter");
  const cats = ["全部","已掌握","未掌握（错题本）","物质","生命","地球","工程"];
  filterBar.innerHTML = cats.map((c,i)=>`<span class="chip ${i===0?'active':''}" data-cat="${c}">${c}</span>`).join("");
  filterBar.addEventListener("click",e=>{
    const ch = e.target.closest(".chip"); if(!ch) return;
    filterBar.querySelectorAll(".chip").forEach(x=>x.classList.remove("active"));
    ch.classList.add("active");
    renderCards(ch.dataset.cat);
  });
}
function renderCards(filter="全部"){
  const grid = document.getElementById("cardGrid");
  grid.innerHTML = "";
  experiments.forEach(e=>{
    const status = state.cardStatus[e.id]; // ok / no
    if(filter==="已掌握" && status!=="ok") return;
    if(filter==="未掌握（错题本）" && status!=="no") return;
    if(["物质","生命","地球","工程"].includes(filter) && e.domain!==filter) return;
    const card = document.createElement("div");
    card.className = "exp-card "+(status==="ok"?"mastered":(status==="no"?"wrong":""));
    card.innerHTML = `
      <h4>${e.icon} ${e.title} <span style="font-size:11px;color:var(--ink-2);margin-left:auto">${e.grade}</span></h4>
      <div class="materials">${e.mat.map(m=>`<span class="mat">${m}</span>`).join("")}</div>
      <p class="question">❓ ${e.question}</p>
      <details>
        <summary>💭 我的假设 / 查看结论</summary>
        <textarea rows="2" placeholder="先写下自己的假设..." style="width:100%;border:1px solid var(--line);border-radius:6px;padding:6px;font-family:inherit;margin-top:6px"></textarea>
        <div class="conclusion">✅ ${e.conclusion}</div>
        <div class="controls-table">
          <b>变量控制</b>　改变：${e.vars.change} ；测量：${e.vars.measure} ；保持：${e.vars.keep}
        </div>
      </details>
      <div class="actions">
        <button class="ok ${status==='ok'?'on':''}" data-act="ok">😊 已掌握</button>
        <button class="no ${status==='no'?'on':''}" data-act="no">😅 未掌握</button>
      </div>
    `;
    card.querySelector("[data-act=ok]").onclick = ()=>{state.cardStatus[e.id]="ok";saveState();renderCards(filter);refreshPassport()};
    card.querySelector("[data-act=no]").onclick = ()=>{state.cardStatus[e.id]="no";saveState();renderCards(filter);bumpWeak(e.domain);refreshPassport()};
    grid.appendChild(card);
  });
  if(grid.children.length===0){
    grid.innerHTML = `<div style="grid-column:1/-1;color:var(--ink-2);text-align:center;padding:40px">暂无符合条件的实验卡</div>`;
  }
}

function bumpWeak(d){
  state.weakTopics[d] = (state.weakTopics[d]||0)+1;
  saveState();
}

/* ===================== Concept Arena (Module 3) ===================== */
let arenaCurrent = [];
function pickArena(){
  const shuffled = [...arenaPairs].sort(()=>Math.random()-0.5);
  return shuffled.slice(0,3);
}
function renderArena(){
  arenaCurrent = pickArena();
  document.getElementById("arenaScore").textContent = "0";
  document.getElementById("arenaTotal").textContent = arenaCurrent.reduce((s,p)=>s+p.leftFeats.length+p.rightFeats.length,0);
  document.getElementById("arenaFeedback").className = "feedback";
  document.getElementById("arenaFeedback").textContent = "";
  const board = document.getElementById("arenaBoard");
  board.innerHTML = "";
  arenaCurrent.forEach((p,i)=>{
    const wrap = document.createElement("div");
    wrap.style.gridColumn = "1 / -1";
    wrap.innerHTML = `<h3 style="color:var(--ink);margin:6px 0 8px 0">${i+1}. ${p.topic}</h3>`;
    board.appendChild(wrap);
    const left = document.createElement("div");
    left.className="bubble left";
    left.innerHTML = `<h3>${p.left.emoji} ${p.left.name}</h3><div class="drop-zone" data-side="L" data-pair="${i}"></div>`;
    const right = document.createElement("div");
    right.className="bubble right";
    right.innerHTML = `<h3>${p.right.emoji} ${p.right.name}</h3><div class="drop-zone" data-side="R" data-pair="${i}"></div>`;
    board.appendChild(left); board.appendChild(right);
  });
  // pool
  const pool = document.getElementById("featurePool");
  pool.innerHTML = "<small style='color:var(--ink-2);margin-right:8px'>把下面的特征拖到正确的概念中：</small>";
  const all = [];
  arenaCurrent.forEach((p,i)=>{
    p.leftFeats.forEach(t=>all.push({pair:i,side:"L",text:t}));
    p.rightFeats.forEach(t=>all.push({pair:i,side:"R",text:t}));
  });
  all.sort(()=>Math.random()-0.5);
  all.forEach((f,idx)=>{
    const el = document.createElement("span");
    el.className = "feature";
    el.draggable = true;
    el.dataset.pair = f.pair; el.dataset.side = f.side;
    el.dataset.id = "f"+idx;
    el.textContent = f.text;
    el.addEventListener("dragstart", ev=>{
      ev.dataTransfer.setData("text/plain", el.dataset.id);
      el.classList.add("dragging");
    });
    el.addEventListener("dragend", ()=>el.classList.remove("dragging"));
    pool.appendChild(el);
  });
  // dropzones
  document.querySelectorAll(".drop-zone").forEach(dz=>{
    dz.addEventListener("dragover", e=>{e.preventDefault(); dz.style.background="#fef9c3"});
    dz.addEventListener("dragleave", ()=>dz.style.background="");
    dz.addEventListener("drop", e=>{
      e.preventDefault(); dz.style.background="";
      const id = e.dataTransfer.getData("text/plain");
      const node = document.querySelector(`.feature[data-id="${id}"]`);
      if(!node) return;
      node.classList.add("placed");
      dz.appendChild(node);
    });
  });
}
document.getElementById("arenaCheck").onclick = ()=>{
  let score=0,total=0;
  document.querySelectorAll(".drop-zone").forEach(dz=>{
    const pair = +dz.dataset.pair, side = dz.dataset.side;
    Array.from(dz.children).forEach(node=>{
      total++;
      if(+node.dataset.pair===pair && node.dataset.side===side){
        score++; node.classList.add("correct"); node.classList.remove("wrong");
      }else{
        node.classList.add("wrong"); node.classList.remove("correct");
      }
    });
  });
  document.querySelectorAll("#featurePool .feature:not(.placed)").forEach(n=>n.classList.add("wrong"));
  document.getElementById("arenaScore").textContent = score;
  state.arenaTotal = (state.arenaTotal||0)+score;
  saveState();
  const fb = document.getElementById("arenaFeedback");
  if(score === total){
    fb.className = "feedback ok";
    fb.textContent = `🎉 完美通关！${score}/${total}　已解锁“快速判断”关。`;
    document.getElementById("quickJudge").style.display = "block";
    renderQuickJudge();
  }else if(score/total>=0.7){
    fb.className = "feedback ok";
    fb.textContent = `👍 不错！${score}/${total}，再接再厉~`;
    document.getElementById("quickJudge").style.display = "block";
    renderQuickJudge();
  }else{
    fb.className = "feedback bad";
    fb.textContent = `😅 ${score}/${total}，看看红色标记，再想想哦。`;
  }
  refreshPassport();
};
document.getElementById("arenaNew").onclick = renderArena;

function renderQuickJudge(){
  const wrap = document.getElementById("quickJudgeQs");
  const sample = [...quickJudgeQs].sort(()=>Math.random()-0.5).slice(0,5);
  wrap.innerHTML = sample.map((q,i)=>`
    <div class="qrow" style="margin:8px 0">
      <span>${i+1}. ${q.q}</span>
      <span>
        <button data-i="${i}" data-a="true">✔ 正确</button>
        <button data-i="${i}" data-a="false">✘ 错误</button>
      </span>
    </div>
  `).join("");
  wrap.querySelectorAll("button").forEach(btn=>{
    btn.onclick = ()=>{
      const i = +btn.dataset.i;
      const got = btn.dataset.a === "true";
      const ok = got === sample[i].a;
      btn.classList.add(ok?"right":"wrong");
      if(ok){state.arenaTotal=(state.arenaTotal||0)+2;saveState();}
      btn.disabled = true;
    };
  });
}

/* ===================== Theatre (Module 4) ===================== */
function renderTheatre(){
  const list = document.getElementById("sceneList");
  list.innerHTML = "";
  scenes.forEach((s,si)=>{
    const el = document.createElement("div");
    el.className = "scene";
    el.innerHTML = `
      <div class="scene-head"><div class="emoji">${s.emoji}</div><h3>${s.title}</h3></div>
      <p class="story">${s.story}</p>
      ${s.qs.map((q,qi)=>`
        <div class="q-block">
          <h5>问题 ${qi+1}：${q.q}</h5>
          <textarea placeholder="先写下你的想法..." data-s="${si}" data-q="${qi}"></textarea>
          <div class="reveal">👁 查看范例答案</div>
          <div class="answer">参考：${q.ex}</div>
        </div>
      `).join("")}
      <div class="like">
        <button data-s="${si}" data-act="submit">📤 提交我的想法</button>
        <button data-s="${si}" data-act="like">👍 加油</button>
      </div>
    `;
    list.appendChild(el);
  });
  list.querySelectorAll(".reveal").forEach(r=>{
    r.onclick = ()=>r.nextElementSibling.classList.toggle("show");
  });
  list.querySelectorAll("button[data-act=submit]").forEach(b=>{
    b.onclick = ()=>{
      const si = +b.dataset.s;
      const text = Array.from(list.querySelectorAll(`textarea[data-s="${si}"]`)).map(t=>t.value.trim()).filter(Boolean).join("；");
      if(!text){ toast("先写一些想法再提交吧~"); return; }
      state.theatreSubmits = (state.theatreSubmits||0)+1;
      state.theatreIdeas.unshift({who:"我",txt:text.slice(0,80)});
      state.theatreIdeas = state.theatreIdeas.slice(0,8);
      saveState();
      toast("✨ 已提交，添加到想法墙！");
      renderIdeas();
      refreshPassport();
    };
  });
  list.querySelectorAll("button[data-act=like]").forEach(b=>{
    b.onclick = ()=>{ b.textContent = "👍 加油 +1"; };
  });
  renderIdeas();
}
function renderIdeas(){
  const w = document.getElementById("ideasWall");
  const ideas = (state.theatreIdeas && state.theatreIdeas.length) ? state.theatreIdeas : initialIdeas;
  w.innerHTML = ideas.map(i=>`<div class="idea"><b>${i.who}：</b>${i.txt}</div>`).join("");
}

/* ===================== Quiz (Module 5) ===================== */
let quizMode = "daily";
let quiz = null;

document.getElementById("quizModes").addEventListener("click", e=>{
  const b = e.target.closest("button[data-mode]"); if(!b) return;
  document.querySelectorAll("#quizModes button").forEach(x=>x.classList.remove("active"));
  b.classList.add("active");
  quizMode = b.dataset.mode;
  startQuiz();
});

function pickQuestions(){
  const shuffled = [...quizPool].sort(()=>Math.random()-0.5);
  if(quizMode === "daily") return shuffled.slice(0,10);
  if(quizMode === "challenge") return shuffled.slice(0,15);
  if(quizMode === "chapter"){
    // sequence by domain
    const order = ["物质","生命","地球","工程"];
    const out = [];
    order.forEach(d=>{
      out.push(...shuffled.filter(q=>q.d===d).slice(0,3));
    });
    return out;
  }
  return shuffled.slice(0,10);
}

function startQuiz(){
  quiz = {qs:pickQuestions(), idx:0, score:0, combo:0, maxCombo:0, wrong:[], answeredAt:Date.now()};
  renderQuiz();
}
function renderQuiz(){
  const stage = document.getElementById("quizPanel");
  if(!quiz){quiz={qs:pickQuestions(),idx:0,score:0,combo:0,maxCombo:0,wrong:[]}}
  if(quiz.idx >= quiz.qs.length){return finishQuiz()}
  const q = quiz.qs[quiz.idx];
  const total = quiz.qs.length;
  let body = "";
  if(q.type === "choice"){
    body = `<div class="quiz-options" id="qOpts">
      ${q.opts.map((o,i)=>`<button data-i="${i}">${String.fromCharCode(65+i)}. ${o}</button>`).join("")}
    </div>`;
  }else if(q.type === "fill"){
    body = `<div>${q.a.map((_,i)=>`<input class="quiz-input" data-i="${i}" placeholder="第 ${i+1} 空" style="margin-bottom:6px">`).join("")}</div>`;
  }else if(q.type === "true"){
    body = `<div class="quiz-options" id="qOpts">
      <button data-a="true">✔ 对</button><button data-a="false">✘ 错</button>
    </div>`;
  }else if(q.type === "order"){
    body = `<ul class="order-list" id="orderList">
      ${[...q.items].sort(()=>Math.random()-0.5).map(t=>`<li draggable="true">${t}</li>`).join("")}
    </ul>
    <p style="font-size:12px;color:var(--ink-2);margin-top:6px">💡 拖动条目改变顺序</p>`;
  }
  const typeMap = {choice:"选择题",fill:"填空题",true:"判断题",order:"排序题"};
  stage.innerHTML = `
    <div class="quiz-top">
      <div>第 <b>${quiz.idx+1}</b> / ${total} 题　<span style="color:var(--ink-2)">${typeMap[q.type]}　·　${q.d}科学</span></div>
      <div>得分 <b>${quiz.score}</b>　连击 <span class="stars">${"⭐".repeat(quiz.combo)}</span>　<span class="quiz-timer" id="qTimer">45</span>s</div>
    </div>
    <div class="quiz-progress"><span style="width:${(quiz.idx/total)*100}%"></span></div>
    <div class="quiz-question">${q.q}</div>
    ${body}
    <div class="quiz-actions">
      <button id="qSubmit">提交本题</button>
      <button class="alt" id="qSkip">跳过</button>
    </div>
  `;
  if(q.type==="order") attachOrderDnd();
  startTimer();
  document.getElementById("qSubmit").onclick = ()=>submitAnswer(q);
  document.getElementById("qSkip").onclick = ()=>{quiz.combo=0;nextQuestion()};
}

let timerHandle = null;
function startTimer(){
  let t = 45;
  clearInterval(timerHandle);
  const tEl = document.getElementById("qTimer");
  timerHandle = setInterval(()=>{
    t--;
    if(tEl) tEl.textContent = t;
    if(t<=0){
      clearInterval(timerHandle);
      quiz.combo = 0;
      toast("⏰ 时间到，自动跳到下一题");
      nextQuestion();
    }
  },1000);
}

function attachOrderDnd(){
  const list = document.getElementById("orderList");
  let dragged = null;
  list.querySelectorAll("li").forEach(li=>{
    li.addEventListener("dragstart",()=>{dragged=li;li.classList.add("dragging")});
    li.addEventListener("dragend",()=>{li.classList.remove("dragging")});
    li.addEventListener("dragover",e=>{
      e.preventDefault();
      const after = e.clientY > li.getBoundingClientRect().top + li.offsetHeight/2;
      if(dragged && dragged!==li){
        list.insertBefore(dragged, after?li.nextSibling:li);
      }
    });
  });
}

function submitAnswer(q){
  clearInterval(timerHandle);
  let correct = false;
  if(q.type === "choice"){
    const sel = document.querySelector("#qOpts button.sel") || document.querySelector("#qOpts button:focus");
    // try data-collected from clicked
    const picked = window._pickedChoice;
    correct = picked === q.a;
    document.querySelectorAll("#qOpts button").forEach((b,i)=>{
      if(i===q.a) b.classList.add("right");
      if(i===picked && i!==q.a) b.classList.add("wrong");
    });
  }else if(q.type === "fill"){
    const ins = Array.from(document.querySelectorAll("input.quiz-input"));
    const ok = ins.every((inp,i)=>inp.value.trim() === q.a[i]);
    correct = ok;
    ins.forEach((inp,i)=>{
      inp.style.borderColor = inp.value.trim()===q.a[i]?"var(--accent-2)":"var(--pink)";
      if(inp.value.trim()!==q.a[i]) inp.value = `${inp.value} ➜ ${q.a[i]}`;
    });
  }else if(q.type === "true"){
    const got = window._pickedTrue;
    correct = got === q.a;
    document.querySelectorAll("#qOpts button").forEach(b=>{
      const ans = b.dataset.a === "true";
      if(ans === q.a) b.classList.add("right");
      if(ans === got && got !== q.a) b.classList.add("wrong");
    });
  }else if(q.type === "order"){
    const items = Array.from(document.querySelectorAll("#orderList li")).map(li=>li.textContent);
    correct = items.every((t,i)=>t===q.items[i]);
    if(!correct){
      const list = document.getElementById("orderList");
      list.innerHTML = q.items.map(t=>`<li style="background:#dcfce7">${t}</li>`).join("");
    }
  }
  if(correct){
    quiz.score += 10;
    quiz.combo += 1;
    quiz.maxCombo = Math.max(quiz.maxCombo, quiz.combo);
    burst("🎉");
  }else{
    quiz.combo = 0;
    quiz.wrong.push({q:q.q, exp:q.exp || (q.a.join? "答案："+q.a.join(", ") : (q.items?"顺序："+q.items.join("→"):""))});
    bumpWeak(q.d);
  }
  setTimeout(nextQuestion, correct?700:1400);
}
function nextQuestion(){
  quiz.idx++;
  renderQuiz();
}
function finishQuiz(){
  // record
  const total = quiz.qs.length * 10;
  const pct = Math.round(quiz.score/total*100);
  state.quizCount = (state.quizCount||0)+1;
  state.bestScore = Math.max(state.bestScore||0, pct);
  state.maxCombo = Math.max(state.maxCombo||0, quiz.maxCombo);
  state.quizHistory.unshift({score:pct,date:new Date().toISOString().slice(0,10)});
  state.quizHistory = state.quizHistory.slice(0,5);
  // record study time (rough)
  const today = new Date().toISOString().slice(0,10);
  state.studyMinutes[today] = (state.studyMinutes[today]||0) + 5;
  saveState();
  refreshHistory();
  refreshPassport();
  document.getElementById("quizPanel").innerHTML = `
    <div class="quiz-result">
      <h3>🎯 测验完成</h3>
      <div class="big-score">${pct}</div>
      <p>总得分 ${quiz.score} / ${total}　|　最高连击 ${quiz.maxCombo}</p>
      ${quiz.wrong.length?`<div style="text-align:left;margin-top:14px;background:#fff7ed;padding:14px;border-radius:10px">
        <h4 style="margin-top:0">📕 错题解析</h4>
        ${quiz.wrong.map(w=>`<div style="margin:6px 0"><b>·</b> ${w.q}<div style="font-size:13px;color:var(--ink-2)">解析：${w.exp}</div></div>`).join("")}
      </div>`:'<p style="color:var(--accent-2)">🎉 全对！太厉害了！</p>'}
      <div style="margin-top:14px"><button class="quiz-actions" onclick="startQuiz()" style="border:0;background:var(--primary);color:#fff;padding:10px 20px;border-radius:10px;cursor:pointer">🔁 再来一组</button></div>
    </div>
  `;
}

document.addEventListener("click", e=>{
  // record choice picks for choice/true questions (since buttons are dynamic)
  const opt = e.target.closest("#qOpts button");
  if(!opt) return;
  if(opt.dataset.i!==undefined){
    document.querySelectorAll("#qOpts button").forEach(b=>b.classList.remove("sel"));
    opt.classList.add("sel");
    window._pickedChoice = +opt.dataset.i;
  }
  if(opt.dataset.a!==undefined){
    document.querySelectorAll("#qOpts button").forEach(b=>b.classList.remove("sel"));
    opt.classList.add("sel");
    window._pickedTrue = (opt.dataset.a === "true");
  }
});

function burst(em){
  const el = document.createElement("div");
  el.className = "combo-burst";
  el.textContent = em;
  el.style.left = (window.innerWidth/2-24)+"px";
  el.style.top = (window.innerHeight/3)+"px";
  document.body.appendChild(el);
  setTimeout(()=>el.remove(),1100);
}

function refreshHistory(){
  const bars = document.getElementById("historyBars");
  const dashBars = document.getElementById("dashHistoryBars");
  const data = (state.quizHistory||[]).slice().reverse();
  for(let i=data.length;i<5;i++) data.push({score:0,date:""});
  const html = data.map(d=>`<div class="b" style="height:${Math.max(4,d.score)}%">${d.score?d.score:""}</div>`).join("");
  if(bars) bars.innerHTML = html;
  if(dashBars) dashBars.innerHTML = html;
}

/* ===================== Passport (Module 6) ===================== */
function refreshPassport(){
  const masteredCount = Object.values(state.masteredNodes||{}).filter(Boolean).length;
  document.getElementById("masteryCount").textContent = masteredCount;
  const total = allPaths.length;
  document.getElementById("masteryTotal").textContent = total;
  document.getElementById("masteryBar").style.width = total? (masteredCount/total*100)+"%" : "0%";
  document.getElementById("quizCount").textContent = state.quizCount||0;
  document.getElementById("bestScore").textContent = state.bestScore||0;
  document.getElementById("streakDays").textContent = state.streakDays||0;
  // badges
  const grid = document.getElementById("badgeGrid");
  grid.innerHTML = badgeDefs.map(b=>{
    const ok = b.check(state);
    return `<div class="badge ${ok?'':'locked'}">
      <div class="icon">${b.icon}</div>
      <h5>${b.name}</h5>
      <p>${b.desc}</p>
    </div>`;
  }).join("");
  // calendar
  buildCalendar();
  // reward
  const rew = document.getElementById("rewardBox");
  if(state.streakDays >= 7){
    rew.classList.add("unlocked");
    rew.innerHTML = "🎁 你已连续打卡 ≥ 7 天！解锁奖励：<a href='https://www.bilibili.com/' target='_blank'>科学小魔术视频</a> + 电子奖状（请截图保存）。";
  } else {
    rew.classList.remove("unlocked");
    rew.innerHTML = `还差 <b>${7-(state.streakDays||0)}</b> 天连续打卡，可解锁“科学小魔术”视频奖励 🪄`;
  }
}
function buildCalendar(){
  const cal = document.getElementById("calDays");
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  document.getElementById("calMonthLabel").textContent = `${y}年${m+1}月 打卡`;
  const first = new Date(y,m,1);
  const last = new Date(y,m+1,0);
  const startW = first.getDay();
  const days = last.getDate();
  const headers = ["日","一","二","三","四","五","六"].map(h=>`<div class="h">${h}</div>`).join("");
  const stamps = new Set(state.stamps||[]);
  let cells = "";
  for(let i=0;i<startW;i++) cells += `<div></div>`;
  for(let d=1;d<=days;d++){
    const ds = `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const cls = (stamps.has(ds)?"d stamp":"d") + (ds===now.toISOString().slice(0,10)?" today":"");
    cells += `<div class="${cls}">${d}</div>`;
  }
  cal.innerHTML = headers + cells;
  document.getElementById("stampCount").textContent = `已盖章 ${(state.stamps||[]).filter(s=>s.startsWith(`${y}-${String(m+1).padStart(2,"0")}`)).length} 个`;
}
function recordCheckin(){
  const today = new Date().toISOString().slice(0,10);
  if(state.lastCheckin === today) return;
  const yesterday = new Date(Date.now()-86400000).toISOString().slice(0,10);
  if(state.lastCheckin === yesterday) state.streakDays = (state.streakDays||0)+1;
  else state.streakDays = 1;
  state.lastCheckin = today;
  if(!state.stamps.includes(today)) state.stamps.push(today);
  state.studyMinutes[today] = (state.studyMinutes[today]||0)+1;
  saveState();
}

/* ===================== Dashboard (Module 7) ===================== */
function refreshDashboard(){
  // Heatmap: split chapters into a grid based on weakTopics + cardStatus + masteredNodes
  const heat = document.getElementById("heatmap");
  // collect topics
  const items = [];
  // weak from quiz
  Object.entries(state.weakTopics||{}).forEach(([k,v])=>items.push({name:k+"科学",weight:v}));
  // wrong cards
  experiments.forEach(e=>{
    if(state.cardStatus[e.id]==="no") items.push({name:e.title,weight:2});
  });
  // pad with all leaf nodes that not mastered
  allPaths.forEach(p=>{
    const leaf = p[p.length-1];
    if(!state.masteredNodes[leaf]) items.push({name:leaf,weight:0.5});
  });
  // unique-ish merge
  const merged = {};
  items.forEach(it=>{merged[it.name]=(merged[it.name]||0)+it.weight});
  const sorted = Object.entries(merged).sort((a,b)=>b[1]-a[1]).slice(0,16);
  const max = Math.max(...sorted.map(s=>s[1]),1);
  heat.innerHTML = sorted.map(([n,w])=>{
    const intensity = Math.min(1, w/max);
    const bg = `rgba(236,72,153,${0.15+0.7*intensity})`;
    const color = intensity>0.5?"#fff":"#1e3a8a";
    return `<div class="cell" style="background:${bg};color:${color}" title="错误/未掌握 ${w.toFixed(1)} 分">${n.slice(0,4)}</div>`;
  }).join("") || `<div style="grid-column:1/-1;color:var(--ink-2);padding:14px;text-align:center">暂时还没有薄弱知识点 👍</div>`;

  // study bars 7d
  const bars = document.getElementById("studyBars");
  const days = [];
  for(let i=6;i>=0;i--){
    const d = new Date(Date.now()-i*86400000).toISOString().slice(0,10);
    days.push({d, m: state.studyMinutes[d]||0});
  }
  const maxM = Math.max(...days.map(d=>d.m),1);
  bars.innerHTML = days.map(d=>`
    <div class="b" style="height:${(d.m/maxM)*100}%" title="${d.d} ${d.m}分钟">
      <small>${d.d.slice(5)}</small>
    </div>`).join("");

  // history
  refreshHistory();

  // weak list
  const weak = document.getElementById("weakList");
  const wl = sorted.slice(0,8).map(([n,w])=>`<li>${n}<span style="color:var(--ink-2);font-size:12px">（建议复习强度 ${"⚠️".repeat(Math.min(3,Math.ceil(w)))}）</span></li>`).join("");
  weak.innerHTML = wl || "<li>暂无</li>";
}

/* ===================== Toast ===================== */
function toast(msg){
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(()=>t.classList.remove("show"),2200);
}

/* ===================== Init ===================== */
renderCardFilter();
renderCards();
renderArena();
renderTheatre();
startQuiz();
initMap();
refreshHistory();
refreshPassport();
recordCheckin();
