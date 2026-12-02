import { assets, artwork } from './data.js';
import { MilanoGameEnhanced as MilanoGame } from './game-next.js';
import { initForum, renderForum, setForumQuery, closeForumModal, forumCount } from './forum.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const STORAGE = { favorites: 'milano-favorites-v1', uploads: 'milano-uploads-v1' };
const readStorage = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const saveStorage = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const escapeHTML = (value = '') => String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));

let favorites = new Set(readStorage(STORAGE.favorites, []));
let uploads = readStorage(STORAGE.uploads, []);
let activeCategory = '全部';
let activeView = 'library';
let sortNewest = true;
let currentModalId = null;
let selectedFile = null;
let toastTimer;

const allAssets = () => [...uploads, ...assets];
const getAsset = id => allAssets().find(asset => asset.id === id);
const icon = name => `<svg><use href="#i-${name}"/></svg>`;

function showToast(message) {
  const toast = $('#toast');
  $('span', toast).textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

function assetPreview(asset, modal = false) {
  if (asset.uploaded) {
    if (asset.fileType.startsWith('image/')) return `<img src="${asset.data}" alt="${escapeHTML(asset.title)}"/>`;
    if (asset.fileType.startsWith('video/')) return `<video src="${asset.data}" ${modal ? 'controls autoplay muted' : 'muted'}></video>`;
    if (asset.fileType.startsWith('audio/')) return `${artwork('mixtape')}${modal ? `<audio src="${asset.data}" controls></audio>` : ''}`;
  }
  if (asset.id === 'custom') return artwork('mask');
  return artwork(asset.id);
}

function cardTemplate(asset, index) {
  const favorite = favorites.has(asset.id);
  return `<article class="asset-card" data-id="${asset.id}" style="animation-delay:${Math.min(index * 35, 240)}ms">
    <button class="asset-art" data-open="${asset.id}" aria-label="查看 ${escapeHTML(asset.title)} 详情">
      ${assetPreview(asset)}<span class="asset-index">N° ${escapeHTML(asset.number)}</span><span class="asset-view">VIEW ARCHIVE ${icon('arrow')}</span>${asset.uploaded ? '<span class="uploaded-chip">MY SALVAGE</span>' : ''}
    </button>
    <button class="favorite-button ${favorite ? 'active' : ''}" data-favorite="${asset.id}" aria-label="${favorite ? '取消收藏' : '收藏'} ${escapeHTML(asset.title)}">${icon('heart')}</button>
    <div class="asset-info">
      <div class="asset-type"><span>${escapeHTML(asset.kind)}</span><span>${escapeHTML(asset.year)}</span></div>
      <h3>${escapeHTML(asset.title)}</h3><p>${escapeHTML(asset.subtitle)}</p>
      <div class="asset-bottom"><div class="asset-tags">${asset.tags.slice(0, 2).map(tag => `<span>${escapeHTML(tag)}</span>`).join('')}</div><button class="card-open" data-open="${asset.id}">档案详情${icon('chevron')}</button>${asset.uploaded ? `<button class="card-delete" data-delete="${asset.id}" aria-label="删除 ${escapeHTML(asset.title)}">${icon('trash')}</button>` : ''}</div>
    </div>
  </article>`;
}

function filteredAssets() {
  const query = $('#searchInput').value.trim().toLowerCase();
  let list = allAssets().filter(asset => {
    const categoryMatch = activeCategory === '全部' || asset.category === activeCategory;
    const text = `${asset.title} ${asset.subtitle} ${asset.kind} ${asset.tags.join(' ')}`.toLowerCase();
    return categoryMatch && text.includes(query);
  });
  if (!sortNewest) list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'));
  return list;
}

function renderLibrary() {
  const list = filteredAssets();
  $('#assetGrid').innerHTML = list.map(cardTemplate).join('');
  $('#assetGrid').hidden = list.length === 0;
  $('#emptyState').hidden = list.length !== 0;
  $('#resultCount').textContent = String(list.length).padStart(2, '0');
}

function renderFavorites() {
  const list = allAssets().filter(asset => favorites.has(asset.id));
  $('#favoritesGrid').innerHTML = list.map(cardTemplate).join('');
  $('#favoritesGrid').hidden = list.length === 0;
  $('#favoritesEmpty').hidden = list.length !== 0;
  $('#favoriteBigCount').textContent = String(list.length).padStart(2, '0');
}

function updateCounts() {
  const total = allAssets().length;
  $('#navAssetCount').textContent = String(total).padStart(2, '0');
  $('#heroAssetCount').textContent = String(total).padStart(2, '0');
  $('#navFavoriteCount').textContent = String(favorites.size).padStart(2, '0');
  $('#favoriteBigCount').textContent = String(favorites.size).padStart(2, '0');
  $('#navForumCount').textContent = String(forumCount()).padStart(2, '0');
}

function renderAll() {
  updateCounts();
  renderLibrary();
  renderFavorites();
  renderForum();
  if (currentModalId) updateModalFavorite();
}

function toggleFavorite(id) {
  const asset = getAsset(id);
  if (!asset) return;
  if (favorites.has(id)) {
    favorites.delete(id);
    showToast(`已从收藏舱移除「${asset.title}」`);
  } else {
    favorites.add(id);
    showToast(`「${asset.title}」已收入收藏舱`);
  }
  saveStorage(STORAGE.favorites, [...favorites]);
  renderAll();
}

function switchView(view) {
  if (!['library', 'favorites', 'game', 'forum', 'about'].includes(view)) return;
  const previousView = activeView;
  activeView = view;
  if (view === 'forum' || previousView === 'forum') {
    $('#searchInput').value = '';
    setForumQuery('');
  }
  $$('.view').forEach(el => el.classList.toggle('active', el.id === `${view}View`));
  $$('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === view));
  const labels = { library: '素材打捞舱', favorites: '我的收藏', game: '星爵模拟器', forum: '银河论坛', about: '关于档案' };
  $('#breadcrumbCurrent').textContent = labels[view];
  $('#searchInput').placeholder = view === 'forum' ? '搜索星爵评论、呼号或关键词…' : '搜索装备、场景、音乐…';
  document.title = `${labels[view]} — MILANO ARCHIVE`;
  $('#sidebar').classList.remove('open');
  game.setActive(view === 'game');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (view === 'favorites') renderFavorites();
  if (view === 'forum') renderForum();
  if (view === 'library') renderLibrary();
}

function openAsset(id) {
  const asset = getAsset(id);
  if (!asset) return;
  currentModalId = id;
  $('#modalArt').innerHTML = assetPreview(asset, true);
  $('#modalType').textContent = `${asset.kind} / ${asset.category} / N° ${asset.number}`;
  $('#modalTitle').textContent = asset.title;
  $('#modalDescription').textContent = asset.description;
  $('#modalTags').innerHTML = asset.tags.map(tag => `<span># ${escapeHTML(tag)}</span>`).join('');
  $('#modalSpecs').innerHTML = Object.entries(asset.specs).map(([key, value]) => `<div><dt>${escapeHTML(key)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('');
  updateModalFavorite();
  $('#assetModal').hidden = false;
  document.body.style.overflow = 'hidden';
  $('#modalClose').focus();
}

function closeAsset() {
  $('#assetModal').hidden = true;
  const video = $('#modalArt video');
  if (video) video.pause();
  currentModalId = null;
  document.body.style.overflow = '';
}

function updateModalFavorite() {
  const active = favorites.has(currentModalId);
  $('#modalFavorite').classList.toggle('active', active);
  $('#modalFavorite span').textContent = active ? '已收藏' : '收藏';
  $('#modalFavorite').setAttribute('aria-pressed', String(active));
}

function downloadAsset(asset) {
  if (!asset) return;
  const link = document.createElement('a');
  if (asset.uploaded) {
    link.href = asset.data;
    link.download = asset.fileName || asset.title;
  } else if (asset.id === 'quill') {
    const text = `MILANO ARCHIVE / PERSONNEL FILE\n\n${asset.title}\n${asset.subtitle}\n\n${asset.description}\n\n时间线（粉丝简明整理）\n• 地球童年：彼得·奎尔在美国密苏里州长大，随身听与磁带成为他和故乡之间的重要纽带。\n• 掠夺者时期：离开地球后在宇宙中成长，获得“星爵”称号，并学会驾驶飞船与使用元素双枪。\n• 米兰诺号：拥有自己的 M-Ship，以地球流行文化为飞船和装备命名。\n• 银河护卫队：与卡魔拉、德拉克斯、火箭和格鲁特结成团队，从逐利 outlaw 逐渐成为愿意守护他人的伙伴。\n\n标签：${asset.tags.join(' / ')}\n\n非官方粉丝整理，仅供学习交流。角色及名称归原权利方所有。`;
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    link.download = 'MILANO-Peter-Quill-档案.txt';
  } else {
    link.href = URL.createObjectURL(new Blob([artwork(asset.id)], { type: 'image/svg+xml;charset=utf-8' }));
    link.download = `MILANO-${asset.id}-original-fan-art.svg`;
  }
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (link.href.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  showToast('档案已打包，正在下载');
}

function openUpload() {
  $('#uploadModal').hidden = false;
  document.body.style.overflow = 'hidden';
  setTimeout(() => $('#uploadName').focus(), 50);
}

function closeUpload() {
  $('#uploadModal').hidden = true;
  document.body.style.overflow = '';
}

function chooseFile(file) {
  if (!file) return;
  if (!file.type.match(/^(image|audio|video)\//)) { showToast('请选择图片、音频或视频文件'); return; }
  if (file.size > 2 * 1024 * 1024) { showToast('文件超过 2 MB，请压缩后再上传'); return; }
  selectedFile = file;
  $('#selectedFileName').textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`;
  if (!$('#uploadName').value) $('#uploadName').value = file.name.replace(/\.[^.]+$/, '').slice(0, 30);
}

function handleUpload(event) {
  event.preventDefault();
  if (!selectedFile) { showToast('先选择一份要上传的素材'); return; }
  const title = $('#uploadName').value.trim();
  if (!title) return;
  const reader = new FileReader();
  reader.onload = () => {
    const now = Date.now();
    const category = $('#uploadCategory').value;
    const item = {
      id: `upload-${now}`, title, subtitle: `PERSONAL SALVAGE / ${selectedFile.name}`, category,
      kind: selectedFile.type.startsWith('image/') ? '我的图像' : selectedFile.type.startsWith('audio/') ? '我的音频' : '我的视频',
      year: String(new Date().getFullYear()), number: String(allAssets().length + 1).padStart(3, '0'),
      description: '由你带回米兰诺号的个人素材。此文件仅保存在当前浏览器的本地存储中，不会上传到任何服务器。',
      tags: ['我的上传', category], specs: { 文件名: selectedFile.name, 大小: `${(selectedFile.size / 1024).toFixed(0)} KB`, 存储: '浏览器本地' },
      uploaded: true, data: reader.result, fileType: selectedFile.type, fileName: selectedFile.name
    };
    uploads.unshift(item);
    if (!saveStorage(STORAGE.uploads, uploads)) {
      uploads.shift();
      showToast('浏览器存储空间不足，请上传更小的文件');
      return;
    }
    selectedFile = null;
    $('#uploadForm').reset();
    $('#selectedFileName').textContent = '';
    closeUpload();
    activeCategory = '全部';
    $('#searchInput').value = '';
    $$('#filterTabs button').forEach(button => button.classList.toggle('active', button.dataset.category === '全部'));
    renderAll();
    switchView('library');
    showToast(`「${title}」已收入素材舱`);
    setTimeout(() => $('#archiveSection').scrollIntoView({ behavior: 'smooth' }), 250);
  };
  reader.onerror = () => showToast('文件读取失败，请再试一次');
  reader.readAsDataURL(selectedFile);
}

function deleteUpload(id) {
  const item = getAsset(id);
  if (!item?.uploaded || !window.confirm(`确定从本地素材舱删除「${item.title}」吗？`)) return;
  uploads = uploads.filter(asset => asset.id !== id);
  favorites.delete(id);
  saveStorage(STORAGE.uploads, uploads);
  saveStorage(STORAGE.favorites, [...favorites]);
  renderAll();
  showToast('本地上传素材已删除');
}

// Original ambient synth: no copyrighted recordings are used.
let mixContext, mixTimer, mixStep = 0;
const mixButton = $('#mixButton');
async function toggleMix() {
  if (!mixContext) mixContext = new (window.AudioContext || window.webkitAudioContext)();
  if (mixContext.state === 'suspended') await mixContext.resume();
  const playing = $('.sidebar-mix').classList.toggle('playing');
  if (playing) {
    mixButton.querySelector('use').setAttribute('href', '#i-pause');
    mixButton.querySelector('span').textContent = '暂停磁带';
    const notes = [110, 164.81, 220, 146.83, 110, 196, 246.94, 164.81];
    const playNote = () => {
      const now = mixContext.currentTime;
      const osc = mixContext.createOscillator();
      const gain = mixContext.createGain();
      const filter = mixContext.createBiquadFilter();
      osc.type = mixStep % 4 === 0 ? 'triangle' : 'sine';
      osc.frequency.value = notes[mixStep % notes.length];
      filter.type = 'lowpass'; filter.frequency.value = 720;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(.055, now + .04);
      gain.gain.exponentialRampToValueAtTime(.001, now + .7);
      osc.connect(filter).connect(gain).connect(mixContext.destination);
      osc.start(now); osc.stop(now + .75);
      if (mixStep % 4 === 0) {
        const bass = mixContext.createOscillator(); const bassGain = mixContext.createGain();
        bass.type = 'sine'; bass.frequency.value = notes[mixStep % notes.length] / 2;
        bassGain.gain.setValueAtTime(.04, now); bassGain.gain.exponentialRampToValueAtTime(.001, now + 1.1);
        bass.connect(bassGain).connect(mixContext.destination); bass.start(now); bass.stop(now + 1.2);
      }
      mixStep++;
    };
    playNote(); mixTimer = setInterval(playNote, 420);
  } else {
    clearInterval(mixTimer);
    mixButton.querySelector('use').setAttribute('href', '#i-play');
    mixButton.querySelector('span').textContent = '播放磁带';
  }
}

let bossAnnounceTimer;
function showBossAnnouncement(tag, title, subtitle, tone = 'start') {
  const announce = $('#bossAnnounce');
  $('#bossAnnounceTag').textContent = tag;
  $('#bossAnnounceTitle').textContent = title;
  $('#bossAnnounceSubtitle').textContent = subtitle;
  announce.dataset.tone = tone;
  announce.hidden = false;
  announce.style.animation = 'none';
  void announce.offsetWidth;
  announce.style.animation = '';
  clearTimeout(bossAnnounceTimer);
  bossAnnounceTimer = setTimeout(() => { announce.hidden = true; }, 2800);
}

function resetBossUI() {
  clearTimeout(bossAnnounceTimer);
  $('#bossAnnounce').hidden = true;
  $('#bossHud').hidden = true;
  $('#bossHud').dataset.phase = '1';
  $('#bossHud').classList.remove('defeated');
  $('#bossPhaseText').textContent = 'PHASE 01';
  $('#bossHealthBar').style.width = '100%';
  $('#bossHealthText').textContent = '100%';
  $('#gameStage').classList.remove('boss-active');
}

const game = new MilanoGame($('#gameCanvas'), {
  onUpdate: state => {
    $('#healthText').textContent = Math.ceil(state.health);
    $('#healthBar').style.width = `${state.health}%`;
    $('#energyText').textContent = Math.ceil(state.energy);
    $('#energyBar').style.width = `${state.energy}%`;
    $('#scoreText').textContent = String(state.score).padStart(6, '0');
    $('#killsText').textContent = String(state.kills).padStart(2, '0');
    $('#comboText').textContent = state.combo > 1 ? `COMBO × ${state.combo}` : '';
    const boss = state.boss;
    const bossHud = $('#bossHud');
    if (boss) {
      const percent = Math.max(0, Math.min(100, boss.hp / boss.maxHp * 100));
      bossHud.hidden = false;
      bossHud.dataset.phase = String(boss.phase);
      bossHud.classList.toggle('defeated', boss.dead);
      $('#bossHealthBar').style.width = boss.dead ? '0%' : `${percent}%`;
      $('#bossHealthText').textContent = boss.dead ? '0%' : `${Math.ceil(percent)}%`;
      $('#bossPhaseText').textContent = boss.dead ? 'CORE COLLAPSE' : `PHASE 0${boss.phase}`;
    } else bossHud.hidden = true;
    $('#gameStatusText').textContent = state.bossActive && state.status === 'running' ? 'BOSS FIGHT' : state.bossDefeated && state.status === 'running' ? 'TARGET DOWN' : state.status === 'running' ? 'IN FLIGHT' : state.status === 'paused' ? 'PAUSED' : state.status === 'idle' ? 'STANDBY' : 'MISSION END';
  },
  onBossStart: () => {
    const bossHud = $('#bossHud');
    bossHud.hidden = false;
    bossHud.dataset.phase = '1';
    bossHud.classList.remove('defeated');
    $('#bossPhaseText').textContent = 'PHASE 01';
    $('#bossHealthBar').style.width = '100%';
    $('#bossHealthText').textContent = '100%';
    $('#gameStage').classList.add('boss-active');
    $('#gameStatusText').textContent = 'BOSS FIGHT';
    showBossAnnouncement('FINAL BOSS · ORIGINAL FAN ART', '无限泰坦', '六颗宝石，已经开始发光', 'start');
    showToast('12 架无人机已清除，最终 Boss 登场');
  },
  onBossPhase: phase => {
    $('#bossHud').dataset.phase = String(phase);
    $('#bossPhaseText').textContent = `PHASE 0${phase}`;
    showBossAnnouncement(`PHASE 0${phase}`, phase === 3 ? '无限核心过载' : '宝石共鸣增强', phase === 3 ? '所有攻击模式启动' : '攻击速度与弹幕密度提升', 'phase');
    showToast(`无限泰坦进入第 ${phase} 阶段`);
  },
  onBossDefeated: () => {
    $('#bossHealthBar').style.width = '0%';
    $('#bossHealthText').textContent = '0%';
    $('#bossPhaseText').textContent = 'CORE COLLAPSE';
    $('#bossHud').classList.add('defeated');
    showBossAnnouncement('INFINITY CORE COLLAPSE', '无限核心崩塌', '六颗宝石失去同步，银河暂时安全了', 'defeat');
    showToast('最终 Boss 已被击败');
  },
  onPause: paused => { $('#pauseOverlay').hidden = !paused; },
  onEnd: result => {
    $('#bossAnnounce').hidden = true;
    $('#bossHud').hidden = true;
    $('#gameStage').classList.remove('boss-active');
    $('#gameEndOverlay').hidden = false;
    $('#endChip').textContent = result.won ? 'BOSS DEFEATED' : 'MISSION FAILED';
    $('#endTitle').textContent = result.won ? '无限手套也挡不住你。' : '嘿，传奇也会失手。';
    $('#endDescription').textContent = result.won ? `12 架无人机与最终 Boss「无限泰坦」已清除。干得漂亮，Star-Lord！${result.accuracy >= 50 ? ' 枪法和舞步一样漂亮。' : ' 下次试着少开几枪，多耍点帅。'}` : '生命值耗尽，米兰诺号已经把你接回船舱。调整节奏，再试一次。';
    $('#endScore').textContent = result.score.toLocaleString();
    $('#endAccuracy').textContent = `${result.accuracy}%`;
    $('#endTime').textContent = `${Math.floor(result.elapsed / 60)}:${String(Math.floor(result.elapsed % 60)).padStart(2, '0')}`;
  },
  onStart: () => {
    $('#gameStartOverlay').hidden = true;
    $('#gameEndOverlay').hidden = true;
    $('#pauseOverlay').hidden = true;
    resetBossUI();
  }
});

// Diagnostic handle for browser-based gameplay verification.
window.milanoGame = game;

// Navigation and library events
$$('[data-view]').forEach(button => button.addEventListener('click', () => switchView(button.dataset.view)));
$$('[data-view-link]').forEach(button => button.addEventListener('click', () => switchView(button.dataset.viewLink)));
$('.brand').addEventListener('keydown', event => { if (event.key === 'Enter') switchView('library'); });
$('#menuButton').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
$('#exploreButton').addEventListener('click', () => $('#archiveSection').scrollIntoView({ behavior: 'smooth' }));
$('#searchInput').addEventListener('input', event => {
  if (activeView === 'forum') {
    setForumQuery(event.target.value);
    renderForum();
    return;
  }
  if (activeView !== 'library') switchView('library');
  renderLibrary();
});
$('#filterTabs').addEventListener('click', event => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  activeCategory = button.dataset.category;
  $$('#filterTabs button').forEach(el => el.classList.toggle('active', el === button));
  renderLibrary();
});
$('#sortButton').addEventListener('click', () => {
  sortNewest = !sortNewest;
  $('#sortButton').innerHTML = sortNewest ? '最新收录 <span>↓</span>' : '按名称排序 <span>↗</span>';
  renderLibrary();
});
$('#emptyReset').addEventListener('click', () => {
  activeCategory = '全部'; $('#searchInput').value = '';
  $$('#filterTabs button').forEach(button => button.classList.toggle('active', button.dataset.category === '全部'));
  renderLibrary();
});

function handleGridClick(event) {
  const favoriteButton = event.target.closest('[data-favorite]');
  const openButton = event.target.closest('[data-open]');
  const deleteButton = event.target.closest('[data-delete]');
  if (favoriteButton) toggleFavorite(favoriteButton.dataset.favorite);
  else if (deleteButton) deleteUpload(deleteButton.dataset.delete);
  else if (openButton) openAsset(openButton.dataset.open);
}
$('#assetGrid').addEventListener('click', handleGridClick);
$('#favoritesGrid').addEventListener('click', handleGridClick);
$('#modalClose').addEventListener('click', closeAsset);
$('#assetModal').addEventListener('click', event => { if (event.target === $('#assetModal')) closeAsset(); });
$('#modalFavorite').addEventListener('click', () => toggleFavorite(currentModalId));
$('#downloadButton').addEventListener('click', () => downloadAsset(getAsset(currentModalId)));

// Upload interactions
$('#uploadButton').addEventListener('click', openUpload);
$('#uploadClose').addEventListener('click', closeUpload);
$('#uploadCancel').addEventListener('click', closeUpload);
$('#uploadModal').addEventListener('click', event => { if (event.target === $('#uploadModal')) closeUpload(); });
$('#uploadForm').addEventListener('submit', handleUpload);
$('#dropFileInput').addEventListener('change', event => chooseFile(event.target.files[0]));
['dragenter', 'dragover'].forEach(type => $('#dropZone').addEventListener(type, event => { event.preventDefault(); $('#dropZone').classList.add('dragging'); }));
['dragleave', 'drop'].forEach(type => $('#dropZone').addEventListener(type, event => { event.preventDefault(); $('#dropZone').classList.remove('dragging'); }));
$('#dropZone').addEventListener('drop', event => chooseFile(event.dataTransfer.files[0]));

// Game controls
$('#startGameButton').addEventListener('click', () => game.start());
$('#restartGameButton').addEventListener('click', () => game.start());
$('#pauseRestartButton').addEventListener('click', () => game.start());
$('#resumeButton').addEventListener('click', () => game.togglePause());
$('#pauseButton').addEventListener('click', () => game.togglePause());
$('#endLibraryButton').addEventListener('click', () => switchView('library'));
$('#soundButton').addEventListener('click', () => {
  const enabled = game.toggleSound();
  $('#soundButton use').setAttribute('href', enabled ? '#i-volume' : '#i-muted');
  showToast(enabled ? '游戏音效已开启' : '游戏音效已静音');
});
$('#fullscreenButton').addEventListener('click', async () => {
  try { if (!document.fullscreenElement) await $('#gameStage').requestFullscreen(); else await document.exitFullscreen(); }
  catch { showToast('当前浏览器不支持全屏模式'); }
});
mixButton.addEventListener('click', toggleMix);

document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); $('#searchInput').focus(); }
  if (event.key === 'Escape') {
    if (!$('#assetModal').hidden) closeAsset();
    if (!$('#uploadModal').hidden) closeUpload();
    if (!$('#commentModal').hidden) closeForumModal();
    $('#sidebar').classList.remove('open');
  }
});

initForum({ showToast });
renderAll();
