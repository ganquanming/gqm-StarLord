import { assets, artwork } from './data.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHTML = (value = '') => String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
const readStorage = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };

const SCORE_KEY = 'milano-scores-v1';
let ctx = {};
let activeTimelineIndex = 0;
let activeCockpitId = 'console';

const TIMELINE = [
  { year: '1979', title: '最后一盘磁带', tag: '地球 · 起点', icon: 'music', color: '#d8a75b', desc: '在地球的最后一天，母亲把一盘写着“Awesome Mix”的磁带塞进他手里。多年以后，这盘磁带成了他与故乡唯一的连接。' },
  { year: '1988', title: '被掠夺者带走', tag: '离开地球', icon: 'arrow', color: '#a45249', desc: '彼得·奎尔被星际掠夺者约恩杜带走，在星海中长大，学会了开飞船、偷东西，以及在绝境里跳舞。' },
  { year: '2014', title: '莫拉格星的灵球', tag: '冒险开始', icon: 'orb', color: '#c06a5a', desc: '为了拿到传说中的宇宙灵球，他踏上莫拉格星。这一票把他卷进了足以改变银河命运的漩涡。' },
  { year: '2014', title: '银河护卫队成立', tag: '结盟', icon: 'squad', color: '#8fb6a8', desc: '星爵、卡魔拉、火箭、格鲁特与德拉克斯为了共同的目标走到一起。一支不太靠谱、却无可替代的队伍诞生了。' },
  { year: '2014', title: '罗南的威胁', tag: '第一场硬仗', icon: 'trophy', color: '#e7bd75', desc: '面对罗南与无限宝石的力量，护卫队用混音带、舞步与默契赢得了看似不可能的胜利。' },
  { year: '2017', title: '遇见伊戈', tag: '身世之谜', icon: 'timeline', color: '#6f9fa6', desc: '彼得终于见到了父亲，却发现所谓“父亲”的计划远比想象中残酷。他学会了接受自己真正的家人。' },
  { year: '2018', title: '无限战争', tag: '银河危机', icon: 'export', color: '#c06a5a', desc: '灭霸的响指让半个宇宙灰飞烟灭。星爵与护卫队面对最沉痛的失去，仍然选择继续战斗。' },
  { year: '2023', title: '再次出航', tag: '未完待续', icon: 'game', color: '#f27b50', desc: '故事仍在继续。米兰诺号的引擎再次点火，银河里永远有新的旅程等着这支队伍。' }
];

const SQUAD = [
  { id: 'quill', name: '彼得·奎尔', code: 'STAR-LORD', role: '队长 / 战术指挥', weapon: '双持元素枪', color: '#d66c52', art: 'mask', quote: '“我是星爵，宝贝。”', desc: '来自地球的掠夺者，靠磁带、舞步和临场发挥带领队伍。擅长在混乱中找到突破口。' },
  { id: 'gamora', name: '卡魔拉', code: 'GAMORA', role: '刺客 / 近战主力', weapon: '双刃', color: '#8fb6a8', art: 'gamora-blades', quote: '“我不需要被拯救。”', desc: '宇宙中最致命的女人之一。身手敏捷、意志坚定，是队伍里最可靠的战斗力。' },
  { id: 'rocket', name: '火箭', code: 'ROCKET RACCOON', role: '工程师 / 火力支援', weapon: '重型离子炮', color: '#c08a55', art: 'rocket-rifle', quote: '“我有计划！其实没有。”', desc: '嘴硬心软的浣熊发明家。能造出任何东西，包括麻烦。重型武器是他的最爱。' },
  { id: 'groot', name: '格鲁特', code: 'GROOT', role: '前排 / 多功能', weapon: '树枝躯体', color: '#8aa36a', art: 'groot-sapling', quote: '“我是格鲁特。”', desc: '一棵会说话的树。能生长、能挡伤害、能伸出枝条帮忙。语言天赋有限，存在感满分。' },
  { id: 'drax', name: '德拉克斯', code: 'DRAX THE DESTROYER', role: '重装 / 近战', weapon: '双匕', color: '#9e6f8e', art: 'drax-daggers', quote: '“我擅长打架。”', desc: '把“直接”当作信条的毁灭者。不懂隐喻，只懂冲上去解决眼前的敌人。' },
  { id: 'nebula', name: '星云', code: 'NEBULA', role: '战术 / 支援', weapon: '机械义肢', color: '#9aa7b8', art: 'orb', quote: '“我不欠任何人。”', desc: '从黑暗中走出的战士。带着伤痕与骄傲加入队伍，成为可靠的战友。' }
];

const COCKPIT = [
  { id: 'console', label: '主控制台', x: 50, y: 58, art: 'console', title: '主控制台', desc: '驾驶舱的核心。飞行姿态、引擎状态和武器系统都在这里集中显示。', specs: { 布局: '三屏分区', 主色: '深空蓝 / 信号橙', 用途: '飞行与战斗控制' } },
  { id: 'navigation', label: '导航星图', x: 27, y: 38, art: 'milano', title: '导航星图', desc: '跃迁坐标与航线规划的核心界面。可以把Destination设置成“随便哪里，只要够远”。', specs: { 功能: '跃迁坐标计算', 精度: '星系级', 备注: ' occasionally 会听磁带分心' } },
  { id: 'engine', label: '引擎推进', x: 73, y: 38, art: 'boots', title: '引擎推进系统', desc: '米兰诺号的双引擎提供大气层内外飞行能力。喷射口亮起时，就该抓紧座椅了。', specs: { 类型: '双引擎矢量推进', 模式: '巡航 / 冲刺', 特点: '安静、可靠、偶尔耍帅' } },
  { id: 'tape', label: '磁带播放器', x: 38, y: 76, art: 'walkman', title: '磁带播放器', desc: '驾驶舱里最重要的“非必要”设备。没有它，星爵可能连方向盘都握不稳。', specs: { 格式: 'Awesome Mix 卡带', 内容: '仅原创合成音', 音量: '足够盖过警报' } },
  { id: 'shield', label: '护盾系统', x: 62, y: 76, art: 'nova-helmet', title: '护盾与防御', desc: '面对陨石、追兵和偶尔的“外交失误”，护盾系统负责把大家安全带回来。', specs: { 类型: '能量偏导护盾', 强度: '中等级别', 弱点: '不敌无限宝石' } }
];

const RADIO_PROGRAMS = [
  { name: 'Deep Space Mix', meta: 'ORIGINAL SYNTH · SIDE A', art: 'mixtape', notes: [110, 164.81, 220, 146.83, 110, 196, 246.94, 164.81], wave: 'sine', tempo: 420 },
  { name: 'Milano Cruise', meta: 'ORIGINAL SYNTH · SIDE B', art: 'mixtape-b', notes: [130.81, 196, 261.63, 174.61, 130.81, 233.08, 293.66, 196], wave: 'triangle', tempo: 360 },
  { name: 'Outlaw Signal', meta: 'ORIGINAL SYNTH · SIDE C', art: 'ravager-crest', notes: [98, 146.83, 196, 130.81, 98, 174.61, 220, 146.83], wave: 'sawtooth', tempo: 480 }
];

function getScores() {
  return readStorage(SCORE_KEY, []);
}

function formatDate(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function formatTime(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function download(filename, content, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderTimeline() {
  $('#timelineTrack').innerHTML = TIMELINE.map((item, i) => `
    <button class="timeline-node ${i === activeTimelineIndex ? 'active' : ''}" data-timeline="${i}" style="--node-color:${item.color}">
      <span class="timeline-year">${item.year}</span>
      <span class="timeline-marker"></span>
      <span class="timeline-title">${escapeHTML(item.title)}</span>
      <span class="timeline-tag">${escapeHTML(item.tag)}</span>
    </button>`).join('');
  const item = TIMELINE[activeTimelineIndex];
  $('#timelineDetail').innerHTML = `
    <div class="timeline-detail-head"><span>${item.year}</span><h2>${escapeHTML(item.title)}</h2><div class="timeline-detail-tag">${escapeHTML(item.tag)}</div></div>
    <div class="timeline-detail-art">${artwork(item.icon === 'orb' ? 'orb' : item.icon === 'squad' ? 'quill' : item.icon === 'music' ? 'mixtape' : item.icon === 'trophy' ? 'mask' : 'milano')}</div>
    <p>${escapeHTML(item.desc)}</p>
    <div class="timeline-detail-nav"><button class="secondary-button" data-timeline-nav="prev" ${activeTimelineIndex === 0 ? 'disabled' : ''}>← 上一节点</button><button class="secondary-button" data-timeline-nav="next" ${activeTimelineIndex === TIMELINE.length - 1 ? 'disabled' : ''}>下一节点 →</button></div>`;
}

function renderSquad() {
  $('#squadGrid').innerHTML = SQUAD.map((member, i) => `
    <article class="squad-card" data-squad="${i}" style="--member-color:${member.color};animation-delay:${Math.min(i * 40, 240)}ms">
      <div class="squad-art">${artwork(member.art)}</div>
      <div class="squad-info"><div class="squad-code">${escapeHTML(member.code)}</div><h3>${escapeHTML(member.name)}</h3><div class="squad-role">${escapeHTML(member.role)}</div><p>${escapeHTML(member.desc)}</p><div class="squad-quote">${escapeHTML(member.quote)}</div><div class="squad-weapon">武器 · ${escapeHTML(member.weapon)}</div></div>
    </article>`).join('');
}

function renderCockpit() {
  const item = COCKPIT.find(x => x.id === activeCockpitId) || COCKPIT[0];
  $('#cockpitScreen').innerHTML = `
    ${artwork('milano')}
    <div class="cockpit-hotspots">${COCKPIT.map(point => `<button class="cockpit-hotspot ${point.id === item.id ? 'active' : ''}" data-cockpit="${point.id}" style="left:${point.x}%;top:${point.y}%" title="${escapeHTML(point.label)}"><i></i><span>${escapeHTML(point.label)}</span></button>`).join('')}</div>`;
  $('#cockpitTitle').textContent = item.title;
  $('#cockpitDescription').textContent = item.desc;
  $('#cockpitSpecs').innerHTML = Object.entries(item.specs).map(([k, v]) => `<div><dt>${escapeHTML(k)}</dt><dd>${escapeHTML(v)}</dd></div>`).join('');
  $('#cockpitHints').innerHTML = COCKPIT.map(p => `<button class="cockpit-hint ${p.id === item.id ? 'active' : ''}" data-cockpit="${p.id}">${escapeHTML(p.label)}</button>`).join('');
}

function renderScores() {
  const scores = getScores();
  $('#scoresTable').innerHTML = scores.length ? `
    <div class="scores-head"><span>排名</span><span>结果</span><span>得分</span><span>命中率</span><span>用时</span><span>日期</span></div>
    ${scores.map((s, i) => `<div class="scores-row ${i < 3 ? 'top' : ''}"><span class="scores-rank">${String(i + 1).padStart(2, '0')}</span><span class="scores-result ${s.won ? 'win' : ''}">${s.won ? '通关' : '任务失败'}</span><span class="scores-score">${Number(s.score || 0).toLocaleString()}</span><span>${Number(s.accuracy || 0)}%</span><span>${formatTime(s.elapsed)}</span><span>${formatDate(s.ts)}</span></div>`).join('')}` : `
    <div class="scores-empty"><div class="empty-orbit">✦</div><h3>还没有战绩</h3><p>去星爵模拟器打一局，成绩会自动出现在这里。</p><button class="primary-button" data-view-link="game">启动模拟器<svg><use href="#i-arrow"/></svg></button></div>`;
}

function renderRadio() {
  const idx = ctx.getRadioIndex?.() ?? 0;
  const program = RADIO_PROGRAMS[idx];
  const playing = ctx.isRadioPlaying?.() ?? false;
  $('#radioCover').innerHTML = artwork(program.art);
  $('#radioTrackName').textContent = program.name;
  $('#radioTrackMeta').textContent = program.meta;
  $('#radioToggle use').setAttribute('href', playing ? '#i-pause' : '#i-play');
  $('#radioToggle span').textContent = playing ? '暂停电台' : '播放电台';
  $('#radioVisualizer').classList.toggle('playing', playing);
}

function renderExport() {
  const favIds = readStorage('milano-favorites-v1', []);
  const uploads = readStorage('milano-uploads-v1', []);
  const list = [...uploads, ...assets].filter(a => favIds.includes(a.id));
  $('#exportCount').textContent = `${list.length} 份素材`;
  $('#exportPreview').innerHTML = list.length ? `
    <div class="export-preview-grid">${list.slice(0, 6).map(a => `<div class="export-preview-item"><div class="export-preview-art">${a.uploaded && a.fileType?.startsWith('image/') ? `<img src="${a.data}" alt=""/>` : artwork(a.id)}</div><span>${escapeHTML(a.title)}</span></div>`).join('')}</div>
    ${list.length > 6 ? `<div class="export-preview-more">还有 ${list.length - 6} 份素材未显示…</div>` : ''}` : `
    <div class="export-preview-empty">收藏夹还是空的。去素材打捞舱挑几件战利品吧。</div>`;
  window.__milanoExportList = list;
}

function setTimeline(index) {
  activeTimelineIndex = Math.max(0, Math.min(TIMELINE.length - 1, index));
  renderTimeline();
}

function setCockpit(id) {
  if (COCKPIT.some(p => p.id === id)) { activeCockpitId = id; renderCockpit(); }
}

function recordScore(result) {
  const scores = getScores();
  scores.push({
    score: Number(result.score || 0),
    accuracy: Number(result.accuracy || 0),
    elapsed: Number(result.elapsed || 0),
    won: Boolean(result.won),
    bossDefeated: Boolean(result.bossDefeated || result.won),
    ts: Date.now()
  });
  scores.sort((a, b) => b.score - a.score);
  localStorage.setItem(SCORE_KEY, JSON.stringify(scores.slice(0, 50)));
  renderScores();
}

function bindEvents() {
  $('#timelineTrack').addEventListener('click', e => {
    const btn = e.target.closest('[data-timeline]');
    if (btn) setTimeline(Number(btn.dataset.timeline));
  });
  $('#timelineDetail').addEventListener('click', e => {
    const btn = e.target.closest('[data-timeline-nav]');
    if (btn) setTimeline(activeTimelineIndex + (btn.dataset.timelineNav === 'next' ? 1 : -1));
  });
  $('#squadGrid').addEventListener('click', e => {
    const card = e.target.closest('[data-squad]');
    if (!card) return;
    const member = SQUAD[Number(card.dataset.squad)];
    ctx.showToast?.(`${member.name} — ${member.role}`);
  });
  $('#cockpitScreen').addEventListener('click', e => {
    const btn = e.target.closest('[data-cockpit]');
    if (btn) setCockpit(btn.dataset.cockpit);
  });
  $('#cockpitHints').addEventListener('click', e => {
    const btn = e.target.closest('[data-cockpit]');
    if (btn) setCockpit(btn.dataset.cockpit);
  });
  $('#scoresClear').addEventListener('click', () => {
    if (!getScores().length) { ctx.showToast?.('战绩榜已经是空的'); return; }
    if (window.confirm('确定清空所有本机战绩？此操作无法撤销。')) {
      localStorage.removeItem(SCORE_KEY);
      renderScores();
      ctx.showToast?.('本机战绩已清空');
    }
  });
  $('#radioToggle').addEventListener('click', async () => { await ctx.toggleRadio?.(); renderRadio(); });
  $('#radioNext').addEventListener('click', async () => { await ctx.nextRadio?.(); renderRadio(); });
  $('#exportHtml').addEventListener('click', () => {
    const list = window.__milanoExportList || [];
    if (!list.length) { ctx.showToast?.('还没有收藏可以导出'); return; }
    const cards = list.map(a => `
      <article><div class="art">${a.uploaded && a.fileType?.startsWith('image/') ? `<img src="${a.data}" alt=""/>` : artwork(a.id)}</div>
      <h3>${escapeHTML(a.title)}</h3><p>${escapeHTML(a.subtitle || '')}</p><p>${escapeHTML(a.description || '')}</p></article>`).join('');
    const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>MILANO ARCHIVE · 我的收藏册</title><style>body{background:#0b1116;color:#e9e7de;font-family:system-ui,sans-serif;margin:0;padding:40px}h1{color:#f27b50}p{color:#859199}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:20px}article{background:#111a21;border:1px solid #29343b;padding:16px}.art svg,.art img{width:100%;aspect-ratio:1;object-fit:cover}h3{color:#fff}footer{margin-top:40px;color:#56646c;font-size:12px}</style></head><body><h1>MILANO ARCHIVE · 我的收藏册</h1><p>粉丝学习用途 · 原创示意素材 · 非官方作品</p><div class="grid">${cards}</div><footer>exported ${new Date().toLocaleString('zh-CN')}</footer></body></html>`;
    download('milano-collection.html', html, 'text/html;charset=utf-8');
    ctx.showToast?.(`已导出 ${list.length} 份素材的收藏册`);
  });
  $('#exportJson').addEventListener('click', () => {
    const list = window.__milanoExportList || [];
    if (!list.length) { ctx.showToast?.('还没有收藏可以导出'); return; }
    const data = { app: 'MILANO ARCHIVE', version: '2.1.0', exportedAt: new Date().toISOString(), count: list.length, assets: list.map(a => ({ id: a.id, title: a.title, subtitle: a.subtitle, category: a.category, kind: a.kind, description: a.description, tags: a.tags })) };
    download('milano-collection.json', JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
    ctx.showToast?.(`已导出 ${list.length} 份素材的 JSON 备份`);
  });
}

export function renderExtensionView(view) {
  if (view === 'timeline') renderTimeline();
  if (view === 'squad') renderSquad();
  if (view === 'cockpit') renderCockpit();
  if (view === 'scores') renderScores();
  if (view === 'radio') renderRadio();
  if (view === 'export') renderExport();
}

export function refreshRadioView() { renderRadio(); }

export function initExtensions(context) {
  ctx = context;
  bindEvents();
  renderTimeline();
  renderSquad();
  renderCockpit();
  renderScores();
  renderRadio();
  renderExport();
}

export { recordScore, RADIO_PROGRAMS, SQUAD };
