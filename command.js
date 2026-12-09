import { SQUAD } from './extensions.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v = '') => String(v).replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

const TASK_KEY = 'milano-command-tasks-v1';
const LOG_KEY = 'milano-command-log-v1';

const STATUS = [
  { id: 'pending', label: '待命', color: '#859199' },
  { id: 'active', label: '执行中', color: '#5fd8ff' },
  { id: 'paused', label: '暂缓', color: '#e7bd75' },
  { id: 'done', label: '完成', color: '#7fe0a8' }
];
const PRIORITY = [
  { id: 'high', label: '紧急', color: '#f27b50' },
  { id: 'normal', label: '常规', color: '#b98cff' },
  { id: 'low', label: '低优先', color: '#7a8b92' }
];

let tasks = read(TASK_KEY, null);
let logs = read(LOG_KEY, []);
let filter = 'all';
let sortMode = 'newest';
let ctx = {};

function seed() {
  const base = Date.now() - 86400000;
  return [
    { id: 'm1', title: '回收莫拉格星灵球', desc: '潜入神殿遗址，取回被封存的宇宙灵球，避免落入罗南之手。', status: 'done', priority: 'high', assignee: 'quill', sector: '莫拉格星', createdAt: base, updatedAt: base + 3600000, history: [{ ts: base, text: '任务创建' }, { ts: base + 1800000, text: '状态 → 执行中' }, { ts: base + 3600000, text: '状态 → 完成' }] },
    { id: 'm2', title: '修复米兰诺号主推进器', desc: '更换左翼矢量喷嘴的能量导管，校准跃迁坐标模块。', status: 'active', priority: 'high', assignee: 'rocket', sector: '米兰诺号', createdAt: base + 7200000, updatedAt: base + 9000000, history: [{ ts: base + 7200000, text: '任务创建' }, { ts: base + 9000000, text: '状态 → 执行中' }] },
    { id: 'm3', title: '绘制克里边境星图', desc: '整理新星军团巡逻路线，标注潜在封锁区。', status: 'pending', priority: 'normal', assignee: 'nebula', sector: '克里边境', createdAt: base + 10800000, updatedAt: base + 10800000, history: [{ ts: base + 10800000, text: '任务创建' }] },
    { id: 'm4', title: '整理 Awesome Mix Vol.2', desc: '为返程航段重录磁带 B 面，检查随身听机械按键。', status: 'paused', priority: 'low', assignee: 'quill', sector: '地球', createdAt: base + 14400000, updatedAt: base + 16200000, history: [{ ts: base + 14400000, text: '任务创建' }, { ts: base + 16200000, text: '状态 → 暂缓' }] },
    { id: 'm5', title: '格鲁特幼苗培育日志', desc: '记录新枝生长速度，调整船舱光照周期。', status: 'active', priority: 'normal', assignee: 'groot', sector: '米兰诺号', createdAt: base + 18000000, updatedAt: base + 19800000, history: [{ ts: base + 18000000, text: '任务创建' }, { ts: base + 19800000, text: '状态 → 执行中' }] }
  ];
}

if (!Array.isArray(tasks)) {
  tasks = seed();
  write(TASK_KEY, tasks);
  logs = tasks.flatMap(t => t.history.map(h => ({ ts: h.ts, task: t.title, text: h.text }))).sort((a, b) => a.ts - b.ts);
  write(LOG_KEY, logs);
}

const statusOf = id => STATUS.find(s => s.id === id) || STATUS[0];
const priorityOf = id => PRIORITY.find(p => p.id === id) || PRIORITY[1];
const memberOf = id => SQUAD.find(m => m.id === id);
const fmtTime = ts => {
  const d = new Date(ts);
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function persist() {
  const ok = write(TASK_KEY, tasks) && write(LOG_KEY, logs);
  if (!ok) ctx.showToast?.('本地存储写入失败');
  return ok;
}

function log(task, text) {
  logs.push({ ts: Date.now(), task, text });
  if (logs.length > 200) logs = logs.slice(-200);
}

function renderStats() {
  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'done').length;
  const active = tasks.filter(t => t.status === 'active').length;
  const rate = total ? Math.round(done / total * 100) : 0;
  $('#cmdStats').innerHTML = [
    { label: '任务总数', value: String(total).padStart(2, '0'), tone: 'neutral' },
    { label: '执行中', value: String(active).padStart(2, '0'), tone: 'blue' },
    { label: '已完成', value: String(done).padStart(2, '0'), tone: 'green' },
    { label: '完成率', value: `${rate}%`, tone: 'orange' }
  ].map(s => `<div class="cmd-stat ${s.tone}"><span>${s.label}</span><strong>${s.value}</strong></div>`).join('');
  $('#cmdProgressBar').style.width = `${rate}%`;
  const counts = STATUS.map(s => ({ ...s, n: tasks.filter(t => t.status === s.id).length })).filter(s => s.n);
  $('#cmdStatusBreakdown').innerHTML = counts.length
    ? counts.map(s => `<div class="cmd-break-row"><i style="background:${s.color}"></i><span>${s.label}</span><b>${s.n}</b></div>`).join('')
    : '<div class="cmd-break-empty">暂无任务</div>';
}

function visibleTasks() {
  let list = filter === 'all' ? [...tasks] : tasks.filter(t => t.status === filter);
  const pw = { high: 0, normal: 1, low: 2 };
  if (sortMode === 'priority') list.sort((a, b) => pw[a.priority] - pw[b.priority] || b.updatedAt - a.updatedAt);
  else if (sortMode === 'assignee') list.sort((a, b) => (a.assignee || 'zz').localeCompare(b.assignee || 'zz') || b.updatedAt - a.updatedAt);
  else list.sort((a, b) => b.updatedAt - a.updatedAt);
  return list;
}

function renderList() {
  const list = visibleTasks();
  $$('#cmdFilters button').forEach(b => b.classList.toggle('active', b.dataset.cmdFilter === filter));
  $('#cmdSort').textContent = sortMode === 'priority' ? '优先级排序' : sortMode === 'assignee' ? '按负责人' : '最近更新';
  $('#cmdCount').textContent = `${list.length} / ${tasks.length} 项任务`;
  if (!list.length) {
    $('#cmdTaskList').innerHTML = '<div class="cmd-empty"><div class="empty-orbit">✦</div><h3>这片星域暂无任务</h3><p>切换筛选条件，或在上方新建一条任务。</p></div>';
    return;
  }
  $('#cmdTaskList').innerHTML = list.map(t => {
    const s = statusOf(t.status), p = priorityOf(t.priority), m = memberOf(t.assignee);
    return `<article class="cmd-task ${t.status === 'done' ? 'is-done' : ''}" data-cmd-id="${esc(t.id)}" style="--task-color:${s.color}">
      <div class="cmd-task-head">
        <span class="cmd-priority" style="--p-color:${p.color}"><i></i>${p.label}</span>
        <span class="cmd-sector">${esc(t.sector || '未指定星区')}</span>
        <span class="cmd-updated">${fmtTime(t.updatedAt)}</span>
      </div>
      <h3>${esc(t.title)}</h3>
      <p class="cmd-desc">${esc(t.desc || '暂无任务描述')}</p>
      <div class="cmd-history">${(t.history || []).slice(-3).map(h => `<span><i></i>${fmtTime(h.ts)} ${esc(h.text)}</span>`).join('')}</div>
      <div class="cmd-task-foot">
        <label class="cmd-field"><span>负责人</span><select data-cmd-assignee="${esc(t.id)}">
          <option value="">未分配</option>
          ${SQUAD.map(x => `<option value="${x.id}" ${x.id === t.assignee ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}
        </select></label>
        <label class="cmd-field"><span>状态</span><select data-cmd-status="${esc(t.id)}">
          ${STATUS.map(x => `<option value="${x.id}" ${x.id === t.status ? 'selected' : ''}>${x.label}</option>`).join('')}
        </select></label>
        <button class="cmd-status-chip" data-cmd-cycle="${esc(t.id)}" title="快捷切换到下一状态">${s.label}</button>
        <button class="cmd-delete" data-cmd-delete="${esc(t.id)}" aria-label="删除任务"><svg><use href="#i-trash"/></svg></button>
      </div>
      ${m ? `<div class="cmd-assignee-tag" style="--m-color:${m.color}">${esc(m.name)} · ${esc(m.role)}</div>` : ''}
    </article>`;
  }).join('');
}

function renderTimeline() {
  const list = [...logs].sort((a, b) => b.ts - a.ts).slice(0, 24);
  $('#cmdTimeline').innerHTML = list.length
    ? list.map(e => `<div class="cmd-log"><i></i><div><span>${fmtTime(e.ts)}</span><b>${esc(e.task)}</b><p>${esc(e.text)}</p></div></div>`).join('')
    : '<div class="cmd-break-empty">还没有操作记录</div>';
}

function renderAll() { renderStats(); renderList(); renderTimeline(); }

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function reportData() {
  const total = tasks.length, done = tasks.filter(t => t.status === 'done').length;
  return {
    app: 'MILANO ARCHIVE · 银河任务指挥中心',
    exportedAt: new Date().toISOString(),
    total, done, active: tasks.filter(t => t.status === 'active').length,
    pending: tasks.filter(t => t.status === 'pending').length,
    paused: tasks.filter(t => t.status === 'paused').length,
    rate: total ? Math.round(done / total * 100) : 0,
    tasks: tasks.map(t => ({ ...t, statusLabel: statusOf(t.status).label, priorityLabel: priorityOf(t.priority).label, assigneeName: memberOf(t.assignee)?.name || '未分配' })),
    logs
  };
}

function exportHtml() {
  const d = reportData();
  const rows = d.tasks.map(t => `<tr><td>${esc(t.title)}</td><td>${esc(t.statusLabel)}</td><td>${esc(t.priorityLabel)}</td><td>${esc(t.assigneeName)}</td><td>${esc(t.sector || '')}</td><td>${esc(t.desc || '')}</td></tr>`).join('');
  const logRows = [...logs].sort((a, b) => b.ts - a.ts).slice(0, 40).map(e => `<tr><td>${fmtTime(e.ts)}</td><td>${esc(e.task)}</td><td>${esc(e.text)}</td></tr>`).join('');
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>银河任务指挥报告</title><style>body{background:#0b1116;color:#e9e7de;font-family:system-ui,sans-serif;margin:0;padding:40px}h1{color:#f27b50}h2{margin-top:36px;font-size:18px;color:#cdd5cf;border-bottom:1px solid #29343b;padding-bottom:8px}p{color:#859199;font-size:12px}.cards{display:flex;gap:14px;margin:20px 0}.cards div{background:#111a21;border:1px solid #29343b;padding:16px 22px;min-width:110px}.cards strong{display:block;font-size:26px;color:#fff}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:14px}th,td{text-align:left;padding:9px;border-bottom:1px solid #29343b}th{color:#f27b50}footer{margin-top:36px;color:#56646c;font-size:11px}</style></head><body>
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
    '# 银河任务指挥报告', '', `- 导出时间：${new Date().toLocaleString('zh-CN')}`,
    `- 任务总数：${d.total}　执行中：${d.active}　已完成：${d.done}　完成率：${d.rate}%`, '',
    '## 任务清单', '', '| 任务 | 状态 | 优先级 | 负责人 | 星区 |', '| --- | --- | --- | --- | --- |',
    ...d.tasks.map(t => `| ${t.title} | ${t.statusLabel} | ${t.priorityLabel} | ${t.assigneeName} | ${t.sector || '-'} |`),
    '', '## 操作时间线', '',
    ...[...logs].sort((a, b) => b.ts - a.ts).slice(0, 40).map(e => `- ${fmtTime(e.ts)}　**${e.task}**　${e.text}`),
    '', '> MILANO ARCHIVE 非官方粉丝项目 · 本地数据导出'
  ];
  download('galaxy-command-report.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  ctx.showToast?.('Markdown 报告已导出');
}

function changeStatus(id, next, source) {
  const t = tasks.find(x => x.id === id);
  if (!t || t.status === next) return;
  const old = statusOf(t.status).label;
  t.status = next; t.updatedAt = Date.now();
  t.history.push({ ts: t.updatedAt, text: `状态 → ${statusOf(next).label}` });
  log(t.title, `状态由「${old}」→「${statusOf(next).label}」${source}`);
  persist(); renderAll();
}

function bind() {
  $('#cmdForm').addEventListener('submit', e => {
    e.preventDefault();
    const title = $('#cmdTitle').value.trim();
    if (!title) { ctx.showToast?.('请填写任务名称'); return; }
    const now = Date.now();
    const t = {
      id: `m${now}-${Math.random().toString(36).slice(2, 6)}`,
      title, desc: $('#cmdDesc').value.trim(),
      priority: $('#cmdPriority').value, assignee: $('#cmdAssignee').value,
      sector: $('#cmdSector').value.trim() || '未指定星区',
      status: 'pending', createdAt: now, updatedAt: now,
      history: [{ ts: now, text: '任务创建' }]
    };
    tasks.unshift(t);
    log(title, '新建任务');
    persist(); renderAll();
    $('#cmdForm').reset();
    ctx.showToast?.(`任务「${title}」已加入指挥中心`);
  });
  $('#cmdFilters').addEventListener('click', e => {
    const b = e.target.closest('[data-cmd-filter]');
    if (!b) return;
    filter = b.dataset.cmdFilter; renderList();
  });
  $('#cmdSort').addEventListener('click', () => {
    sortMode = sortMode === 'newest' ? 'priority' : sortMode === 'priority' ? 'assignee' : 'newest';
    renderList();
  });
  $('#cmdTaskList').addEventListener('click', e => {
    const del = e.target.closest('[data-cmd-delete]');
    if (del) {
      const id = del.dataset.cmdDelete;
      const t = tasks.find(x => x.id === id);
      if (!t || !window.confirm(`确定删除任务「${t.title}」？`)) return;
      tasks = tasks.filter(x => x.id !== id);
      log(t.title, '任务删除');
      persist(); renderAll();
      ctx.showToast?.('任务已删除');
      return;
    }
    const cyc = e.target.closest('[data-cmd-cycle]');
    if (cyc) {
      const t = tasks.find(x => x.id === cyc.dataset.cmdCycle);
      if (!t) return;
      const i = STATUS.findIndex(s => s.id === t.status);
      changeStatus(t.id, STATUS[(i + 1) % STATUS.length].id, '（快捷切换）');
      return;
    }
  });
  $('#cmdTaskList').addEventListener('change', e => {
    const st = e.target.closest('[data-cmd-status]');
    if (st) { changeStatus(st.dataset.cmdStatus, st.value, ''); return; }
    const as = e.target.closest('[data-cmd-assignee]');
    if (as) {
      const t = tasks.find(x => x.id === as.dataset.cmdAssignee);
      if (!t || t.assignee === as.value) return;
      t.assignee = as.value; t.updatedAt = Date.now();
      const name = memberOf(as.value)?.name || '未分配';
      t.history.push({ ts: t.updatedAt, text: `负责人 → ${name}` });
      log(t.title, `负责人变更为「${name}」`);
      persist(); renderAll();
    }
  });
  $('#cmdExportHtml').addEventListener('click', exportHtml);
  $('#cmdExportJson').addEventListener('click', exportJson);
  $('#cmdExportMd').addEventListener('click', exportMarkdown);
  $('#cmdReset').addEventListener('click', () => {
    if (!window.confirm('确定清空所有任务与操作记录，恢复为初始示例数据？')) return;
    tasks = seed();
    logs = tasks.flatMap(t => t.history.map(h => ({ ts: h.ts, task: t.title, text: h.text }))).sort((a, b) => a.ts - b.ts);
    filter = 'all'; sortMode = 'newest';
    persist(); renderAll();
    ctx.showToast?.('已恢复初始任务数据');
  });
}

export function renderCommand() { renderAll(); }

export function initCommand(context) {
  ctx = context;
  $('#cmdAssignee').innerHTML = '<option value="">未分配</option>' + SQUAD.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
  bind();
  renderAll();
}
