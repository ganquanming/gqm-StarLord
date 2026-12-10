import { SQUAD } from './extensions.js';

const $ = (selector, root = document) => root.querySelector(selector);

const STATUS = [
  { id: 'pending', label: '待命', color: '#859199' },
  { id: 'active', label: '执行中', color: '#5fd8ff' },
  { id: 'paused', label: '暂缓', color: '#e7bd75' },
  { id: 'done', label: '完成', color: '#7fe0a8' }
];
const PRIORITY = [
  { id: 'high', label: '紧急', color: '#f27b50', weight: 0 },
  { id: 'normal', label: '常规', color: '#b98cff', weight: 1 },
  { id: 'low', label: '低优先', color: '#7a8b92', weight: 2 }
];
const TASK_KEY = 'milano-command-tasks-v1';
const LOG_KEY = 'milano-command-log-v1';

let tasks = [];
let logs = [];
let filter = 'all';
let sortMode = 'newest';
let ctx = {};

/* ===== 工具 ===== */
const esc = (value = '') => String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));

/* ===== 数据层 ===== */
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

function seed() {
  const base = Date.now() - 86400000;
  return [
    { id: 'm1', title: '回收莫拉格星灵球', desc: '潜入神殿遗址，取回被封存的宇宙灵球。', status: 'done', priority: 'high', assignee: 'quill', sector: '莫拉格星', createdAt: base, updatedAt: base + 3600000, history: [{ ts: base, text: '任务创建' }, { ts: base + 1800000, text: '状态 → 执行中' }, { ts: base + 3600000, text: '状态 → 完成' }] },
    { id: 'm2', title: '修复米兰诺号主推进器', desc: '更换左翼矢量喷嘴的能量导管。', status: 'active', priority: 'high', assignee: 'rocket', sector: '米兰诺号', createdAt: base + 7200000, updatedAt: base + 9000000, history: [{ ts: base + 7200000, text: '任务创建' }, { ts: base + 9000000, text: '状态 → 执行中' }] },
    { id: 'm3', title: '绘制克里边境星图', desc: '整理巡逻路线，标注潜在封锁区。', status: 'pending', priority: 'normal', assignee: 'nebula', sector: '克里边境', createdAt: base + 10800000, updatedAt: base + 10800000, history: [{ ts: base + 10800000, text: '任务创建' }] },
    { id: 'm4', title: '整理 Awesome Mix Vol.2', desc: '为返程航段重录磁带 B 面。', status: 'paused', priority: 'low', assignee: 'quill', sector: '地球', createdAt: base + 14400000, updatedAt: base + 16200000, history: [{ ts: base + 14400000, text: '任务创建' }, { ts: base + 16200000, text: '状态 → 暂缓' }] },
    { id: 'm5', title: '格鲁特幼苗培育日志', desc: '记录新枝生长速度，调整光照周期。', status: 'active', priority: 'normal', assignee: 'groot', sector: '米兰诺号', createdAt: base + 18000000, updatedAt: base + 19800000, history: [{ ts: base + 18000000, text: '任务创建' }, { ts: base + 19800000, text: '状态 → 执行中' }] }
  ];
}

function persist() {
  const okTasks = write(TASK_KEY, tasks);
  const okLogs = write(LOG_KEY, logs);
  if (!okTasks || !okLogs) ctx.showToast?.('本地存储写入失败');
  return okTasks && okLogs;
}

/* ===== 领域层 ===== */
function statusOf(id) { return STATUS.find(s => s.id === id) || STATUS[0]; }
function priorityOf(id) { return PRIORITY.find(p => p.id === id) || PRIORITY[1]; }
function memberOf(id) { return SQUAD.find(m => m.id === id); }

function fmtTime(ts) {
  const d = new Date(ts);
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function log(task, text) {
  logs.push({ ts: Date.now(), task, text });
  if (logs.length > 200) logs = logs.slice(-200);
}

function changeStatus(id, next, source) {
  const task = tasks.find(t => t.id === id);
  if (!task || task.status === next || !STATUS.some(s => s.id === next)) return;
  const oldLabel = statusOf(task.status).label;
  task.status = next;
  task.updatedAt = Date.now();
  task.history.push({ ts: task.updatedAt, text: `状态 → ${statusOf(next).label}` });
  log(task.title, `状态由「${oldLabel}」→「${statusOf(next).label}」${source || ''}`);
  persist();
  renderAll();
}

function assignMember(id, memberId) {
  const task = tasks.find(t => t.id === id);
  if (!task || task.assignee === memberId) return;
  task.assignee = memberId;
  task.updatedAt = Date.now();
  const name = memberOf(memberId)?.name || '未分配';
  task.history.push({ ts: task.updatedAt, text: `负责人 → ${name}` });
  log(task.title, `负责人变更为「${name}」`);
  persist();
  renderAll();
}

function getStats() {
  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'done').length;
  return {
    total,
    active: tasks.filter(t => t.status === 'active').length,
    done,
    rate: total ? Math.floor(done / total * 100) : 0
  };
}

function visibleTasks() {
  let list = filter === 'all' ? [...tasks] : tasks.filter(t => t.status === filter);
  if (sortMode === 'priority') {
    list.sort((a, b) => priorityOf(a.priority).weight - priorityOf(b.priority).weight || b.updatedAt - a.updatedAt);
  } else if (sortMode === 'assignee') {
    list.sort((a, b) => (a.assignee || 'zz').localeCompare(b.assignee || 'zz') || b.updatedAt - a.updatedAt);
  } else {
    list.sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return list;
}

/* ===== 渲染层 ===== */
function renderStats() {
  const s = getStats();
  $('#cmdStats').innerHTML = [
    { label: '任务总数', value: String(s.total).padStart(2, '0'), tone: 'neutral' },
    { label: '执行中', value: String(s.active).padStart(2, '0'), tone: 'blue' },
    { label: '已完成', value: String(s.done).padStart(2, '0'), tone: 'green' },
    { label: '完成率', value: `${s.rate}%`, tone: 'orange' }
  ].map(item => `<div class="cmd-stat ${item.tone}"><span>${item.label}</span><strong>${item.value}</strong></div>`).join('');
  $('#cmdProgressBar').style.width = `${s.rate}%`;
  const counts = STATUS.map(st => ({ ...st, n: tasks.filter(t => t.status === st.id).length })).filter(st => st.n);
  $('#cmdStatusBreakdown').innerHTML = counts.length
    ? counts.map(st => `<div class="cmd-break-row"><i style="background:${st.color}"></i><span>${st.label}</span><b>${st.n}</b></div>`).join('')
    : '<div class="cmd-break-empty">暂无任务</div>';
}

function renderList() {
  const list = visibleTasks();
  $$('#cmdFilters [data-cmd-filter]').forEach(btn => btn.classList.toggle('active', btn.dataset.cmdFilter === filter));
  const sortLabels = { newest: '最近更新', priority: '优先级排序', assignee: '按负责人' };
  $('#cmdSort').innerHTML = `${sortLabels[sortMode]} <span>↓</span>`;
  $('#cmdCount').textContent = `${list.length} / ${tasks.length} 项任务`;
  if (!list.length) {
    $('#cmdTaskList').innerHTML = '<div class="cmd-empty"><div class="empty-orbit">✦</div><h3>这片星域暂无任务</h3><p>切换筛选条件，或在上方新建一条任务。</p></div>';
    return;
  }
  $('#cmdTaskList').innerHTML = list.map(task => {
    const st = statusOf(task.status);
    const pr = priorityOf(task.priority);
    const member = memberOf(task.assignee);
    return `<article class="cmd-task ${task.status === 'done' ? 'is-done' : ''}" data-cmd-id="${esc(task.id)}" style="--task-color:${st.color}">
      <div class="cmd-task-head">
        <span class="cmd-priority" style="--p-color:${pr.color}"><i></i>${pr.label}</span>
        <span class="cmd-sector">${esc(task.sector || '未指定星区')}</span>
        <span class="cmd-updated">${fmtTime(task.updatedAt)}</span>
      </div>
      <h3>${esc(task.title)}</h3>
      <p class="cmd-desc">${esc(task.desc || '暂无任务描述')}</p>
      <div class="cmd-history">${(task.history || []).slice(-3).map(h => `<span><i></i>${fmtTime(h.ts)} ${esc(h.text)}</span>`).join('')}</div>
      <div class="cmd-task-foot">
        <label class="cmd-field"><span>负责人</span><select data-cmd-assignee="${esc(task.id)}">
          <option value="">未分配</option>
          ${SQUAD.map(m => `<option value="${m.id}" ${m.id === task.assignee ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
        </select></label>
        <label class="cmd-field"><span>状态</span><select data-cmd-status="${esc(task.id)}">
          ${STATUS.map(s => `<option value="${s.id}" ${s.id === task.status ? 'selected' : ''}>${s.label}</option>`).join('')}
        </select></label>
        <button class="cmd-status-chip" data-cmd-cycle="${esc(task.id)}" title="切换到下一状态">${st.label}</button>
        <button class="cmd-delete" data-cmd-delete="${esc(task.id)}" aria-label="删除任务"><svg><use href="#i-trash"/></svg></button>
      </div>
      ${member ? `<div class="cmd-assignee-tag" style="--m-color:${member.color}">${esc(member.name)} · ${esc(member.role)}</div>` : ''}
    </article>`;
  }).join('');
}

function renderTimeline() {
  const recent = [...logs].sort((a, b) => b.ts - a.ts).slice(0, 24);
  $('#cmdTimeline').innerHTML = recent.length
    ? recent.map(e => `<div class="cmd-log"><i></i><div><span>${fmtTime(e.ts)}</span><b>${esc(e.task)}</b><p>${esc(e.text)}</p></div></div>`).join('')
    : '<div class="cmd-break-empty">还没有操作记录</div>';
}

function renderAll() {
  renderStats();
  renderList();
  renderTimeline();
}

/* ===== 导出层 ===== */
function reportData() {
  const stats = getStats();
  return {
    app: 'MILANO ARCHIVE · 银河任务指挥中心',
    exportedAt: new Date().toISOString(),
    total: stats.total,
    done: stats.done,
    active: stats.active,
    pending: tasks.filter(t => t.status === 'pending').length,
    paused: tasks.filter(t => t.status === 'paused').length,
    rate: stats.rate,
    tasks: tasks.map(t => ({ ...t, statusLabel: statusOf(t.status).label, priorityLabel: priorityOf(t.priority).label, assigneeName: memberOf(t.assignee)?.name || '未分配' })),
    logs
  };
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportHtml() {
  const d = reportData();
  const rows = d.tasks.map(t => `<tr><td>${esc(t.title)}</td><td>${esc(t.statusLabel)}</td><td>${esc(t.priorityLabel)}</td><td>${esc(t.assigneeName)}</td><td>${esc(t.sector || '')}</td><td>${esc(t.desc || '')}</td></tr>`).join('');
  const logRows = [...d.logs].sort((a, b) => b.ts - a.ts).slice(0, 40).map(e => `<tr><td>${fmtTime(e.ts)}</td><td>${esc(e.task)}</td><td>${esc(e.text)}</td></tr>`).join('');
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>银河任务指挥报告</title><style>body{background:#0b1116;color:#e9e7de;font-family:system-ui,sans-serif;margin:0;padding:40px}h1{color:#f27b50}h2{margin-top:36px;font-size:18px;border-bottom:1px solid #29343b;padding-bottom:8px}p{color:#859199;font-size:12px}.cards{display:flex;gap:14px;margin:20px 0}.cards div{background:#111a21;border:1px solid #29343b;padding:16px 22px;min-width:110px}.cards strong{display:block;font-size:26px;color:#fff}table{width:100%;border-collapse:collapse;font-size:12px}th,td{text-align:left;padding:9px;border-bottom:1px solid #29343b}th{color:#f27b50}footer{margin-top:36px;color:#56646c;font-size:11px}</style></head><body>
<h1>银河任务指挥报告</h1><p>MILANO ARCHIVE · 非官方粉丝项目 · 导出时间 ${new Date().toLocaleString('zh-CN')}</p>
<div class="cards"><div>任务总数<strong>${d.total}</strong></div><div>执行中<strong>${d.active}</strong></div><div>已完成<strong>${d.done}</strong></div><div>完成率<strong>${d.rate}%</strong></div></div>
<h2>任务清单</h2><table><thead><tr><th>任务</th><th>状态</th><th>优先级</th><th>负责人</th><th>星区</th><th>描述</th></tr></thead><tbody>${rows}</tbody></table>
<h2>操作时间线（最近 40 条）</h2><table><thead><tr><th>时间</th><th>任务</th><th>事件</th></tr></thead><tbody>${logRows}</tbody></table>
<footer>本报告由本地数据生成，未上传至任何服务器。</footer></body></html>`;
  download('galaxy-command-report.html', html, 'text/html;charset=utf-8');
  ctx.showToast?.('HTML 指挥报告已导出');
}

function exportJson() {
  download('galaxy-command-report.json', JSON.stringify(reportData(), null, 2), 'application/json;charset=utf-8');
  ctx.showToast?.('JSON 数据已导出');
}

function exportMarkdown() {
  const d = reportData();
  const lines = [
    '# 银河任务指挥报告', '',
    `- 导出时间：${new Date().toLocaleString('zh-CN')}`,
    `- 任务总数：${d.total}　执行中：${d.active}　已完成：${d.done}　完成率：${d.rate}%`, '',
    '## 任务清单', '', '| 任务 | 状态 | 优先级 | 负责人 | 星区 |', '| --- | --- | --- | --- | --- |',
    ...d.tasks.map(t => `| ${t.title} | ${t.statusLabel} | ${t.priorityLabel} | ${t.assigneeName} | ${t.sector || '-'} |`),
    '', '## 操作时间线', '',
    ...[...d.logs].sort((a, b) => b.ts - a.ts).slice(0, 40).map(e => `- ${fmtTime(e.ts)}　**${e.task}**　${e.text}`),
    '', '> MILANO ARCHIVE 非官方粉丝项目 · 本地数据导出'
  ];
  download('galaxy-command-report.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  ctx.showToast?.('Markdown 报告已导出');
}

/* ===== 入口层 ===== */
function bind() {
  $('#cmdForm').addEventListener('submit', e => {
    e.preventDefault();
    const title = $('#cmdTitle').value.trim();
    if (!title) { ctx.showToast?.('请填写任务名称'); return; }
    const now = Date.now();
    const task = {
      id: `m${now}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      desc: $('#cmdDesc').value.trim(),
      status: 'pending',
      priority: $('#cmdPriority').value,
      assignee: $('#cmdAssignee').value,
      sector: $('#cmdSector').value.trim() || '未指定星区',
      createdAt: now,
      updatedAt: now,
      history: [{ ts: now, text: '任务创建' }]
    };
    tasks.unshift(task);
    log(title, '新建任务');
    persist();
    renderAll();
    $('#cmdForm').reset();
    ctx.showToast?.(`任务「${title}」已加入指挥中心`);
  });

  $('#cmdFilters').addEventListener('click', e => {
    const btn = e.target.closest('[data-cmd-filter]');
    if (!btn) return;
    filter = btn.dataset.cmdFilter;
    renderAll();
  });

  $('#cmdSort').addEventListener('click', () => {
    sortMode = sortMode === 'newest' ? 'priority' : sortMode === 'priority' ? 'assignee' : 'newest';
    renderAll();
  });

  $('#cmdTaskList').addEventListener('click', e => {
    const del = e.target.closest('[data-cmd-delete]');
    if (del) {
      const task = tasks.find(t => t.id === del.dataset.cmdDelete);
      if (!task || !window.confirm(`确定删除任务「${task.title}」？`)) return;
      tasks = tasks.filter(t => t.id !== task.id);
      log(task.title, '任务删除');
      persist();
      renderAll();
      return;
    }
    const cycle = e.target.closest('[data-cmd-cycle]');
    if (cycle) {
      const task = tasks.find(t => t.id === cycle.dataset.cmdCycle);
      if (!task) return;
      const i = STATUS.findIndex(s => s.id === task.status);
      changeStatus(task.id, STATUS[(i + 1) % STATUS.length].id, '（快捷切换）');
    }
  });

  $('#cmdTaskList').addEventListener('change', e => {
    const statusSelect = e.target.closest('[data-cmd-status]');
    if (statusSelect) { changeStatus(statusSelect.dataset.cmdStatus, statusSelect.value, ''); return; }
    const assigneeSelect = e.target.closest('[data-cmd-assignee]');
    if (assigneeSelect) { assignMember(assigneeSelect.dataset.cmdAssignee, assigneeSelect.value); }
  });

  $('#cmdExportHtml').addEventListener('click', exportHtml);
  $('#cmdExportJson').addEventListener('click', exportJson);
  $('#cmdExportMd').addEventListener('click', exportMarkdown);

  $('#cmdReset').addEventListener('click', () => {
    if (!window.confirm('确定清空所有任务与操作记录，恢复为初始示例数据？')) return;
    tasks = seed();
    logs = tasks.flatMap(t => t.history.map(h => ({ ts: h.ts, task: t.title, text: h.text }))).sort((a, b) => a.ts - b.ts);
    filter = 'all';
    sortMode = 'newest';
    persist();
    renderAll();
  });
}

export function initCommand(context) {
  ctx = context;
  const storedTasks = read(TASK_KEY, null);
  const storedLogs = read(LOG_KEY, null);
  if (Array.isArray(storedTasks)) {
    tasks = storedTasks;
    logs = Array.isArray(storedLogs) ? storedLogs : [];
  } else {
    tasks = seed();
    logs = tasks.flatMap(t => t.history.map(h => ({ ts: h.ts, task: t.title, text: h.text }))).sort((a, b) => a.ts - b.ts);
    persist();
  }
  $('#cmdAssignee').innerHTML = '<option value="">未分配</option>' + SQUAD.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
  bind();
  renderAll();
}

export function renderCommand() {
  renderAll();
}
