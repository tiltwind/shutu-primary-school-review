/* ===================== Schema (skeleton) =====================
 * data.js 只定义结构，不包含数据。
 * 各册具体内容由 data-grade-<1-6>-v<1-2>.js 提取自 markdown/<年级><上下册>-review.md 后填充。
 *
 * 数据结构约定：
 * - knowledgeData: 思维导图根节点。children 为四大领域，每个领域 children 由各册补充章节。
 *     章节: {name, children:[{name, detail:{text, mnemonic, blanks?}}]}
 * - experiments:   实验卡片数组。{id, grade, domain, title, mat, question, hypo, conclusion, vars, icon}
 * - arenaPairs:    概念擂台数组。{topic, left:{name,emoji}, right:{name,emoji}, leftFeats[], rightFeats[]}
 * - quickJudgeQs:  快速判断数组。{q, a}
 * - scenes:        生活微剧场数组。{emoji, title, story, qs:[{q, ex}]}
 * - quizPool:      闯关测验题库。{type:"choice|fill|true|order", d, q, ...}
 *     choice: {opts[], a:idx, exp}
 *     fill:   {a:[]}
 *     true:   {a:bool, exp}
 *     order:  {items[]}
 * - initialIdeas:  想法墙数组。{who, txt}
 * - badgeDefs:     勋章配置（功能配置，非内容数据）。
 */

// —— 知识地图骨架（四大领域，章节由各册添加）——
const knowledgeData = {
  name: "🔬 小学科学",
  children: [
    {name:"🧪 物质科学",   itemStyle:{color:"#3b82f6"}, children:[]},
    {name:"🌱 生命科学",   itemStyle:{color:"#22c55e"}, children:[]},
    {name:"🌍 地球与宇宙", itemStyle:{color:"#0ea5e9"}, children:[]},
    {name:"🛠️ 工程与技术", itemStyle:{color:"#fb923c"}, children:[]}
  ]
};

// —— 数据填充辅助：在指定领域下新增一个章节（已存在则合并叶子节点）——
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
const experiments  = [];
const arenaPairs   = [];
const quickJudgeQs = [];
const scenes       = [];
const quizPool     = [];
const initialIdeas = [];

// —— 勋章定义（功能性配置，与内容数据分离）——
const badgeDefs = [
  {id:"b1",icon:"🕵️",name:"实验侦探",desc:"完成 5 张实验卡",check:s=>Object.keys(s.cardStatus||{}).filter(k=>s.cardStatus[k]==="ok").length>=5},
  {id:"b2",icon:"🧠",name:"概念大师",desc:"概念擂台累计满 30 分",check:s=>(s.arenaTotal||0)>=30},
  {id:"b3",icon:"🌎",name:"生活科学家",desc:"在 3 个微剧场提交答案",check:s=>(s.theatreSubmits||0)>=3},
  {id:"b4",icon:"🎯",name:"满分小将",desc:"测验单次得 100 分",check:s=>(s.bestScore||0)>=100},
  {id:"b5",icon:"🔥",name:"连击高手",desc:"测验最高连击 ≥5",check:s=>(s.maxCombo||0)>=5},
  {id:"b6",icon:"📚",name:"知识地图通",desc:"展开知识点 20 个",check:s=>(s.mapClicks||0)>=20},
  {id:"b7",icon:"📅",name:"打卡达人",desc:"连续打卡 7 天",check:s=>(s.streakDays||0)>=7},
  {id:"b8",icon:"🏆",name:"全能学霸",desc:"以上勋章解锁 5 个",check:s=>countUnlocked(s)>=5}
];

function countUnlocked(s){
  return badgeDefs.slice(0,7).filter(b=>b.check(s)).length;
}
