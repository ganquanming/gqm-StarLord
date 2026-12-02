const FORUM_KEY = 'milano-forum-comments-v1';
const FORUM_LIKES_KEY = 'milano-forum-likes-v1';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHTML = (value = '') => String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
const icon = name => `<svg><use href="#i-${name}"/></svg>`;
const readStorage = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const saveStorage = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const avatarColors = ['#d87552', '#7fa8a5', '#c49a62', '#8d7ba5', '#8ba36c', '#b76d76'];

function seedComments() {
  const now = Date.now();
  const hour = 3600000;
  return [
    { id: 'seed-1', author: '地球唱片员', tag: '装备与磁带', rating: 5, text: '星爵最厉害的武器其实不是元素枪，是那盘从地球带来的磁带。每次音乐响起，他都像一个把故乡别在腰上的小孩。', createdAt: now - 2 * hour, likes: 42, mine: false, replies: [
      { id: 'reply-1', author: '米兰诺号导航员', text: '同意，磁带一响，整个银河都有了节拍。', createdAt: now - 1.5 * hour, mine: false },
      { id: 'reply-2', author: '橙色目镜收藏家', text: '而且他的随身听比很多飞船系统还可靠。', createdAt: now - hour, mine: false }
    ] },
    { id: 'seed-2', author: 'Knowhere 观测员', tag: '角色魅力', rating: 5, text: '他不是那种一本正经拯救宇宙的英雄。会嘴硬、会跑偏、会把严肃时刻变成舞步，但关键时刻从不把伙伴丢下。', createdAt: now - 8 * hour, likes: 36, mine: false, replies: [
      { id: 'reply-3', author: '银河路人甲', text: '“不完美”反而让他更像一个真实的人。', createdAt: now - 6 * hour, mine: false }
    ] },
    { id: 'seed-3', author: '莫拉格星旅人', tag: '名场面', rating: 4, text: '一边听歌一边穿过废墟的开场，基本定义了这个角色的全部气质：危险、好笑，而且帅得毫不自觉。', createdAt: now - 22 * hour, likes: 28, mine: false, replies: [] },
    { id: 'seed-4', author: '掠夺者实习生', tag: '护卫队', rating: 5, text: '最喜欢看他和其他护卫队成员拌嘴。嘴上谁也不服谁，真遇到麻烦却永远第一个回头。', createdAt: now - 30 * hour, likes: 24, mine: false, replies: [] },
    { id: 'seed-5', author: '双枪维修工', tag: '玩法建议', rating: 4, text: '希望模拟器以后能加一个“磁带连击”：跟着节奏命中目标，让喷气背包和元素枪都踩在鼓点上。', createdAt: now - 42 * hour, likes: 19, mine: false, replies: [] },
    { id: 'seed-6', author: '银河吐槽电台', tag: '善意吐槽', rating: 3, text: '星爵的计划通常只有两成靠谱，剩下八成全靠临场发挥和队友兜底。但说真的，没有他这趟旅程会无聊很多。', createdAt: now - 54 * hour, likes: 17, mine: false, replies: [] }
  ];
}

let comments = readStorage(FORUM_KEY, null);
if (!Array.isArray(comments)) comments = seedComments();
let likedComments = new Set(readStorage(FORUM_LIKES_KEY, []));
let forumFilter = '全部';
let forumSort = '最新';
let forumQuery = '';
let selectedRating = 5;
let activeCommentId = null;
let showToast = () => {};

const uid = prefix => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const saveComments = () => saveStorage(FORUM_KEY, comments);
const saveLikes = () => saveStorage(FORUM_LIKES_KEY, [...likedComments]);

function timeAgo(timestamp) {
  const diff = Math.max(0, Date.now() - timestamp);
  const minute = 60000, hour = 3600000, day = 86400000;
  if (diff < minute) return '刚刚';
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < day * 7) return `${Math.floor(diff / day)} 天前`;
  return new Date(timestamp).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
}

function avatarColor(name) {
  const value = [...name].reduce((sum, char) => sum + char.codePointAt(0), 0);
  return avatarColors[value % avatarColors.length];
}

function starsMarkup(rating) {
  return `<span class="star-row" aria-label="好感度 ${rating} / 5">${[1, 2, 3, 4, 5].map(value => `<i class="${value <= rating ? 'filled' : ''}">★</i>`).join('')}</span>`;
}

function commentTemplate(comment) {
  const liked = likedComments.has(comment.id);
  const initial = escapeHTML([...comment.author][0] || '星');
  const replyPreview = comment.replies?.length ? `<div class="reply-preview">${icon('reply')}<span><b>${escapeHTML(comment.replies[0].author)}：</b>${escapeHTML(comment.replies[0].text)}</span></div>` : '';
  return `<article class="comment-card" data-comment-id="${escapeHTML(comment.id)}">
    <div class="comment-accent" style="background:${avatarColor(comment.author)}"></div>
    <header class="comment-head">
      <div class="comment-avatar" style="--avatar-color:${avatarColor(comment.author)}">${initial}</div>
      <div class="comment-identity"><strong>${escapeHTML(comment.author)}</strong><span>${escapeHTML(comment.tag)}</span></div>
      <time>${timeAgo(comment.createdAt)}</time>
    </header>
    <div class="comment-rating">${starsMarkup(comment.rating)}<span>好感度 ${comment.rating}/5</span></div>
    <p class="comment-text">${escapeHTML(comment.text)}</p>
    ${replyPreview}
    <footer class="comment-actions">
      <button class="comment-action like ${liked ? 'active' : ''}" data-like="${escapeHTML(comment.id)}" aria-pressed="${liked}">${icon('heart')}<span>${comment.likes}</span> 认同</button>
      <button class="comment-action" data-open-comment="${escapeHTML(comment.id)}">${icon('reply')}<span>${comment.replies?.length || 0}</span> 条回复</button>
      <button class="comment-action discussion-link" data-open-comment="${escapeHTML(comment.id)}">进入讨论${icon('chevron')}</button>
      ${comment.mine ? `<button class="comment-action delete" data-delete-comment="${escapeHTML(comment.id)}" aria-label="删除这条评论">${icon('trash')}</button>` : ''}
    </footer>
  </article>`;
}

function filteredComments() {
  const query = forumQuery.trim().toLowerCase();
  const list = comments.filter(comment => {
    const categoryMatch = forumFilter === '全部' || comment.tag === forumFilter;
    const haystack = `${comment.author} ${comment.tag} ${comment.text} ${(comment.replies || []).map(reply => `${reply.author} ${reply.text}`).join(' ')}`.toLowerCase();
    return categoryMatch && (!query || haystack.includes(query));
  });
  return [...list].sort((a, b) => forumSort === '最热' ? b.likes - a.likes || b.createdAt - a.createdAt : b.createdAt - a.createdAt);
}

export function forumCount() { return comments.length; }

export function setForumQuery(value) { forumQuery = value || ''; }

export function renderForum() {
  if (!$('#forumView')) return;
  const list = filteredComments();
  $('#forumList').innerHTML = list.map(commentTemplate).join('');
  $('#forumList').hidden = list.length === 0;
  $('#forumEmpty').hidden = list.length !== 0;
  $('#forumResultCount').textContent = String(list.length).padStart(2, '0');
  $('#forumTotalCount').textContent = String(comments.length).padStart(2, '0');
  $('#navForumCount').textContent = String(comments.length).padStart(2, '0');
  const average = comments.length ? (comments.reduce((sum, item) => sum + item.rating, 0) / comments.length).toFixed(1) : '0.0';
  $('#forumAverageRating').textContent = average;
  const today = new Date().toDateString();
  $('#forumTodayCount').textContent = String(comments.filter(item => new Date(item.createdAt).toDateString() === today).length).padStart(2, '0');
  $('#forumSort').innerHTML = forumSort === '最新' ? '最新评论 <span>↓</span>' : '最热评论 <span>↑</span>';
  $$('#forumFilters button').forEach(button => button.classList.toggle('active', button.dataset.forumFilter === forumFilter));
}

function renderCommentDetail() {
  const comment = comments.find(item => item.id === activeCommentId);
  if (!comment) return;
  const replies = comment.replies || [];
  $('#commentModalContent').innerHTML = `<div class="thread-origin">
      <div class="comment-head"><div class="comment-avatar" style="--avatar-color:${avatarColor(comment.author)}">${escapeHTML([...comment.author][0] || '星')}</div><div class="comment-identity"><strong>${escapeHTML(comment.author)}</strong><span>${escapeHTML(comment.tag)} · ${timeAgo(comment.createdAt)}</span></div></div>
      <div class="comment-rating">${starsMarkup(comment.rating)}<span>好感度 ${comment.rating}/5</span></div>
      <p class="comment-text">${escapeHTML(comment.text)}</p>
    </div>
    <div class="thread-divider"><span>${replies.length} 条银河回音</span><i></i></div>
    <div class="reply-list">${replies.length ? replies.map(reply => `<article class="reply-item"><div class="comment-avatar small" style="--avatar-color:${avatarColor(reply.author)}">${escapeHTML([...reply.author][0] || '星')}</div><div><div class="reply-meta"><strong>${escapeHTML(reply.author)}</strong><time>${timeAgo(reply.createdAt)}</time></div><p>${escapeHTML(reply.text)}</p></div></article>`).join('') : '<div class="no-replies">还没有回音，来留下第一条吧。</div>'}</div>
    <form class="reply-form" id="replyForm"><label>加入讨论<input id="replyAuthor" maxlength="16" placeholder="你的呼号" required/></label><label>回音内容<textarea id="replyText" maxlength="180" placeholder="礼貌讨论，别把银河吵醒了…" required></textarea></label><button type="submit" class="primary-button">${icon('send')}发送回音</button></form>`;
  $('#replyForm').addEventListener('submit', submitReply);
}

function openComment(id) {
  activeCommentId = id;
  renderCommentDetail();
  $('#commentModal').hidden = false;
  document.body.style.overflow = 'hidden';
  $('#commentModalClose').focus();
}

export function closeForumModal() {
  $('#commentModal').hidden = true;
  activeCommentId = null;
  document.body.style.overflow = '';
}

function submitComment(event) {
  event.preventDefault();
  const author = $('#forumAuthor').value.trim() || '银河旅人';
  const tag = $('#forumTag').value;
  const text = $('#forumText').value.trim();
  if (text.length < 4) { showToast('评论至少写 4 个字吧'); return; }
  const comment = { id: uid('comment'), author: author.slice(0, 16), tag, rating: selectedRating, text: text.slice(0, 280), createdAt: Date.now(), likes: 0, mine: true, replies: [] };
  comments.unshift(comment);
  if (!saveComments()) { comments.shift(); showToast('本地存储空间不足，评论未保存'); return; }
  event.target.reset();
  selectedRating = 5;
  $('#forumRating').value = '5';
  $$('#forumRatingPicker button').forEach(button => button.classList.toggle('active', Number(button.dataset.rating) <= 5));
  $('#forumCharCount').textContent = '0 / 280';
  forumFilter = '全部'; forumQuery = '';
  const globalSearch = $('#searchInput'); if (globalSearch) globalSearch.value = '';
  renderForum();
  showToast('你的星爵评论已贴上评论墙');
}

function submitReply(event) {
  event.preventDefault();
  const comment = comments.find(item => item.id === activeCommentId);
  if (!comment) return;
  const author = $('#replyAuthor').value.trim() || '银河旅人';
  const text = $('#replyText').value.trim();
  if (text.length < 2) { showToast('回音至少写 2 个字吧'); return; }
  comment.replies = comment.replies || [];
  comment.replies.push({ id: uid('reply'), author: author.slice(0, 16), text: text.slice(0, 180), createdAt: Date.now(), mine: true });
  if (!saveComments()) { comment.replies.pop(); showToast('本地存储空间不足，回音未保存'); return; }
  renderForum();
  renderCommentDetail();
  showToast('回音已发送到银河');
}

function toggleLike(id) {
  const comment = comments.find(item => item.id === id);
  if (!comment) return;
  const liked = likedComments.has(id);
  comment.likes = Math.max(0, comment.likes + (liked ? -1 : 1));
  liked ? likedComments.delete(id) : likedComments.add(id);
  if (!saveComments() || !saveLikes()) {
    comment.likes += liked ? 1 : -1;
    liked ? likedComments.add(id) : likedComments.delete(id);
    showToast('操作保存失败，请稍后再试');
    return;
  }
  renderForum();
  if (!$(`#commentModal`).hidden && activeCommentId === id) renderCommentDetail();
}

function deleteComment(id) {
  const comment = comments.find(item => item.id === id);
  if (!comment?.mine || !window.confirm(`确定删除「${comment.author}」的这条评论吗？`)) return;
  comments = comments.filter(item => item.id !== id);
  likedComments.delete(id);
  saveComments(); saveLikes();
  if (activeCommentId === id) closeForumModal();
  renderForum();
  showToast('评论已从本地评论墙移除');
}

export function initForum(options = {}) {
  showToast = options.showToast || showToast;
  $('#forumForm').addEventListener('submit', submitComment);
  $('#forumText').addEventListener('input', event => { $('#forumCharCount').textContent = `${event.target.value.length} / 280`; });
  $('#forumRatingPicker').addEventListener('click', event => {
    const button = event.target.closest('[data-rating]');
    if (!button) return;
    selectedRating = Number(button.dataset.rating);
    $('#forumRating').value = String(selectedRating);
    $$('#forumRatingPicker button').forEach(item => item.classList.toggle('active', Number(item.dataset.rating) <= selectedRating));
  });
  $('#forumFilters').addEventListener('click', event => {
    const button = event.target.closest('[data-forum-filter]');
    if (!button) return;
    forumFilter = button.dataset.forumFilter;
    renderForum();
  });
  $('#forumSort').addEventListener('click', () => { forumSort = forumSort === '最新' ? '最热' : '最新'; renderForum(); });
  $('#forumReset').addEventListener('click', () => {
    forumFilter = '全部'; forumQuery = '';
    const globalSearch = $('#searchInput'); if (globalSearch) globalSearch.value = '';
    setForumQuery('');
    renderForum();
  });
  $('#forumList').addEventListener('click', event => {
    const likeButton = event.target.closest('[data-like]');
    const openButton = event.target.closest('[data-open-comment]');
    const deleteButton = event.target.closest('[data-delete-comment]');
    if (likeButton) toggleLike(likeButton.dataset.like);
    else if (deleteButton) deleteComment(deleteButton.dataset.deleteComment);
    else if (openButton) openComment(openButton.dataset.openComment);
  });
  $('#commentModalClose').addEventListener('click', closeForumModal);
  $('#commentModal').addEventListener('click', event => { if (event.target === $('#commentModal')) closeForumModal(); });
  renderForum();
}
