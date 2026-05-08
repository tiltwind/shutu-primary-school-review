/* ===================== 小学数学·毕业总复习 数据骨架 =====================
 * 各册具体内容由 data/data-grade-<1-6>-v<1-2>.js 提取自 markdown/<年级><上下册>-review.md 后填充。
 * 全部用户状态保存在 localStorage（key: mathReviewState_v1），无需登录。
 *
 * 数据结构约定：
 * - knowledgeData: 思维导图根节点。children 为六大模块，每个模块 children 由各册补充章节。
 *     章节: {name, grade, children:[{name, detail:{text, mnemonic, blanks?}}]}
 * - formulas:     公式与定义卡片。{id, cat, name, expr, note, blanks?}
 *     cat: 几何公式 / 数与运算 / 单位换算 / 比与比例 / 代数与方程 / 统计概率
 * - quizPool:     题库。{id, grade, topic, type, q, ...}
 *     type:choice {opts[], a:idx, exp}
 *     type:fill   {a:[], exp?}     (a 为可接受答案数组)
 *     type:true   {a:bool, exp}
 *     type:calc   {a:string, exp?} (纯计算题，规范化后比较)
 * - examPapers:   模拟考场。{id, title, year, totalMin, qIds:[]}
 * - lifeScenes:   生活应用场景（可选展示）。{emoji, title, story, qs:[{q, ex}]}
 * - badgeDefs:    勋章定义。
 */

// —— 知识地图骨架（六大模块，章节由各册添加）——
const knowledgeData = {
  name: "📐 小学数学",
  children: [
    {name:"🔢 数与运算",   itemStyle:{color:"#3b82f6"}, children:[]},
    {name:"📐 代数初步",   itemStyle:{color:"#8b5cf6"}, children:[]},
    {name:"📏 几何图形",   itemStyle:{color:"#22c55e"}, children:[]},
    {name:"📊 统计与概率", itemStyle:{color:"#fb923c"}, children:[]},
    {name:"⚖️ 量率与单位", itemStyle:{color:"#0ea5e9"}, children:[]},
    {name:"🎯 生活应用",   itemStyle:{color:"#ec4899"}, children:[]}
  ]
};

// —— 在指定模块下追加章节（已存在则合并叶子节点）——
function addChapter(domainKey, chapter) {
  const domain = knowledgeData.children.find(c => c.name.indexOf(domainKey) >= 0);
  if (!domain) return;
  const existing = domain.children.find(c => c.name === chapter.name);
  if (existing) {
    existing.children = (existing.children || []).concat(chapter.children || []);
  } else {
    domain.children.push(chapter);
  }
}

// —— 各类内容容器（由各册文件 push 数据）——
const formulas   = [];
const quizPool   = [];
const lifeScenes = [];

// —— 模拟考场（综合卷由本文件直接定义，题目从 quizPool 抽取）——
const examPapers = [
  {id:"mock1", title:"小学数学毕业模拟卷（一）", year:"综合", totalMin:90,
   filter:s => s.grade === "六下" || s.grade === "六上" || s.topic.indexOf("综合") >= 0},
  {id:"mock2", title:"计算与应用专项卷",        year:"专项", totalMin:60,
   filter:s => s.type === "calc" || s.type === "fill"},
  {id:"mock3", title:"几何图形专项卷",          year:"专项", totalMin:60,
   filter:s => /图形|周长|面积|体积|角|圆|正方|长方|三角|梯形|圆柱|圆锥|位置|方向/.test(s.topic)},
  {id:"mock4", title:"分数与百分数专项卷",      year:"专项", totalMin:60,
   filter:s => /分数|百分|比例|比$|倍|小数/.test(s.topic)}
];

// —— 勋章定义 ——
const badgeDefs = [
  {id:"b1", icon:"🧮", name:"计算小达人", desc:"完成 5 次每日计算闯关",   check:s=>(s.dailyDoneCount||0) >= 5},
  {id:"b2", icon:"💯", name:"百分小将",   desc:"任何一次测验得满分",       check:s=>(s.bestScore||0) >= 100},
  {id:"b3", icon:"🌳", name:"知识地图通", desc:"展开 20 个知识点",         check:s=>(s.mapClicks||0) >= 20},
  {id:"b4", icon:"📖", name:"公式背诵王", desc:"在公式手册标记 30 条已记忆", check:s=>countMastered(s.formulaMastery) >= 30},
  {id:"b5", icon:"🩹", name:"错题终结者", desc:"重做错题并通过 10 题",     check:s=>(s.errorFixed||0) >= 10},
  {id:"b6", icon:"⏱️", name:"考场速度王", desc:"模拟考一次得分≥85",        check:s=>(s.examBestScore||0) >= 85},
  {id:"b7", icon:"📅", name:"打卡达人",   desc:"连续打卡 7 天",            check:s=>(s.streakDays||0) >= 7},
  {id:"b8", icon:"🏆", name:"全能学霸",   desc:"以上勋章解锁 5 个",        check:s=>countUnlocked(s) >= 5}
];

function countMastered(obj){ return obj ? Object.values(obj).filter(v=>v).length : 0; }
function countUnlocked(s){ return badgeDefs.slice(0,7).filter(b=>b.check(s)).length; }
