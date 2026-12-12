const paths = {
  cell: '<circle cx="12" cy="12" r="9"/><circle cx="13" cy="11" r="3"/><path d="M5 12h2m4 5h2m4-3 1 1"/>',
  home: '<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/>',
  book: '<path d="M12 5v16m0-16C8 2 5 3 3 4v15c3-1 6-1 9 2 3-3 6-3 9-2V4c-2-1-5-2-9 1Z"/>',
  exam: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2m-6 6h6m-6 4h6m-6 4h3"/>',
  wrong: '<path d="M3 12a9 9 0 1 1 2 6m-2-2v4h4m5-12v4l3 2"/>',
  star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
  bank: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 3 2 2-1 3 2 3 3-1 3 3 3-1 1-3 3-1 2-3-2-2 1-3-2-3-3 1-3-3Z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6 6-6-6 6-6"/>',
  bolt: '<path d="m13 2-8 12h6l-1 8 9-12h-6Z"/>',
  shuffle: '<path d="M3 6h3c4 0 7 12 11 12h4m-4-4 4 4-4 4M3 18h3c1.4 0 2.7-1.5 4-3.5M14 8.5c1-1.5 2-2.5 3-2.5h4m-4-4 4 4-4 4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  chart: '<path d="M3 3v18h18M7 16l4-5 4 2 5-7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>'
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
const html = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const page = document.querySelector('#main');
const modal = document.querySelector('#modal');
const pages = {
  home: ['学习首页', 'home'], practice: ['专项练习', 'book'], exam: ['模拟考试', 'exam'],
  wrong: ['错题本', 'wrong'], favorites: ['收藏夹', 'star'], bank: ['题库管理', 'bank'],
  settings: ['学习设置', 'settings']
};
let state = newState();
let storageAvailable = true;
try {
  const saved = JSON.parse(localStorage.getItem(STATE_KEY));
  if (saved) {
    state = normalizeState(saved);
    state.session = restoreSession(saved.session, new Set([...BUILTIN, ...state.imported].map(q => q.id)));
  }
} catch {
  storageAvailable = false;
}
let view = state.session ? 'session' : 'home';
let sessionOrigin = state.session?.origin || 'practice';
let summary = null;
let currentTab = 'chapter';
let openReview = new Set();
let examConfig = { chapter: '', type: '', count: 25, points: 4, minutes: 40 };
let toastTimeout;

const questions = () => [...BUILTIN, ...state.imported];
const records = () => latestRecords(state.records);
const favorites = () => new Set(state.favorites);
const lookup = () => new Map(questions().map(q => [q.id, q]));
const chapterName = id => CHAPTERS[id - 1]?.title || '全部章节';
const percent = (n, d) => d ? Math.round(n / d * 100) : 0;
const pad = number => String(number).padStart(2, '0');
const activeQuestions = () => questions().filter(q => q.status === 'active');
const isExam = () => state.session?.mode === 'exam';

function save() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
    storageAvailable = true;
  } catch {
    if (storageAvailable) toast('本机存储不可写，本次记录仅保留在当前页面。');
    storageAvailable = false;
  }
}

function toast(message) {
  const container = document.querySelector('#toast');
  container.textContent = message;
  container.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => { container.hidden = true; }, 3600);
}

function button(label, action, classes = 'secondary', symbol = '', value = '') {
  return `<button type="button" class="btn ${classes}" data-action="${action}" data-value="${html(value)}">${symbol ? icon(symbol) : ''}${label}</button>`;
}

function nav(target, label, symbol) {
  const selected = view === target || ((view === 'session' || view === 'summary') && target === sessionOrigin);
  return `<button type="button" class="nav-item ${selected ? 'selected' : ''}" data-action="go" data-value="${target}" ${selected ? 'aria-current="page"' : ''}>${icon(symbol)}<span>${label}</span>${target === 'wrong' && wrongQuestions().length ? `<small>${wrongQuestions().length}</small>` : ''}</button>`;
}

function chrome() {
  document.querySelector('#sidebar').innerHTML = `
    <button type="button" class="brand" data-action="go" data-value="home">
      <span class="logo">${icon('cell')}</span><span><strong>细胞练习室</strong><small>CELL BIOLOGY</small></span>
    </button>
    <nav aria-label="主导航">
      <div class="nav-group">学习</div>
      ${['home', 'practice', 'exam'].map(k => nav(k, ...pages[k])).join('')}
      <div class="nav-group">复盘</div>
      ${['wrong', 'favorites'].map(k => nav(k, ...pages[k])).join('')}
      <div class="nav-group">管理</div>
      ${['bank', 'settings'].map(k => nav(k, ...pages[k])).join('')}
    </nav>
    <div class="edition"><span>${icon('book')}</span><div><b>细胞生物学 · 第 5 版</b><small>丁明孝等 · 高等教育出版社</small></div></div>`;
  const current = pages[view]?.[0] || (view === 'session' ? state.session.title : '练习结果');
  document.querySelector('#topbar').innerHTML = `
    <div class="breadcrumb"><button type="button" aria-label="切换导航" aria-controls="sidebar" class="icon-btn menu" data-action="menu">${icon('menu')}</button><span>学习空间</span><span class="divider">/</span><b>${html(current)}</b></div>
    <span class="local-status"><i></i>${storageAvailable ? '记录保存于本机' : '本机存储不可用'}</span>`;
}

function stat(label, value, detail, theme, symbol) {
  return `<div class="stat panel"><span class="stat-icon ${theme}">${icon(symbol)}</span><div><div class="stat-label">${label}</div><strong>${value}</strong><small>${detail}</small></div></div>`;
}

function wrongQuestions() {
  const last = records();
  return questions().filter(q => last.get(q.id)?.correct === false);
}

function chapterCard(chapter, pool, last, act) {
  const answered = pool.filter(q => last.has(q.id)).length;
  return `<button type="button" class="chapter-card panel" data-action="${act}" data-value="${chapter.id}">
    <span class="chapter-num">${pad(chapter.id)}</span><span class="chapter-text"><b>${chapter.title}</b><small>${chapter.topics}</small>
      ${answered ? `<span class="track mini"><i style="--width:${percent(answered, pool.length)}%"></i></span>` : ''}
    </span><span class="chapter-count">${answered ? `${answered} / ` : ''}${pool.length} 题</span><span class="chapter-arrow">${icon('arrow')}</span>
  </button>`;
}

function home() {
  const studied = records();
  const active = activeQuestions();
  const autoIds = new Set(active.filter(q => AUTO_TYPES.includes(q.type)).map(q => q.id));
  const first = new Map();
  for (const r of state.records) {
    if (autoIds.has(r.id) && r.correct !== null && !first.has(r.id)) first.set(r.id, r.correct);
  }
  const today = new Set(state.records.filter(r => dateKey(new Date(r.time)) === dateKey()).map(r => r.id)).size;
  const completedChapters = CHAPTERS.filter(ch => {
    const pool = active.filter(q => q.chapter === ch.id);
    return pool.length && pool.every(q => studied.has(q.id));
  }).length;
  const progress = Math.min(100, percent(today, state.goal));
  return `
    <div class="dashboard-top">
      <section class="hero">
        <div class="hero-content">
          <div class="hero-tag">${icon('book')} 丁明孝《细胞生物学》第 5 版</div>
          <h1>细胞生物学刷题</h1>
          <p>按教材章节练习，答后看解析。<br>用错题回练和限时模拟巩固知识。</p>
          <div class="actions">${button('开始练习', 'quick', 'primary', 'bolt', 'new')}${button('随机刷题', 'quick', 'hero-secondary', 'shuffle', 'random')}</div>
        </div>
      </section>
      <section class="goal panel">
        <div class="split"><h2>${icon('target')} 今日目标</h2><button type="button" class="icon-btn" data-action="goal" aria-label="修改今日目标">${icon('settings')}</button></div>
        <div class="goal-ring" style="--progress:${progress}%"><div><strong>${today}<small> / ${state.goal}</small></strong><span>今日已练</span></div></div>
        <p>${today < state.goal ? `再练 ${state.goal - today} 道不同的题即可达标` : '今日目标已完成'}</p>
        <button class="text-btn" data-action="goal">调整每日目标 ${icon('arrow')}</button>
      </section>
    </div>
    <section class="stats" aria-label="学习概览">
      ${stat('题库总量', questions().length, '道题', 'purple', 'layers')}
      ${stat('已练题目', studied.size, '道题', 'blue', 'check')}
      ${stat('首次正确率', first.size ? percent([...first.values()].filter(Boolean).length, first.size) + '%' : '—', first.size ? `${first.size} 道已评分题` : '暂无作答', 'green', 'chart')}
      ${stat('已练完章节', completedChapters, '/ 16 章', 'orange', 'book')}
    </section>
    <section class="section">
      <div class="section-head split"><div><h2>教材章节</h2><p>按第五版目录顺序练习</p></div>${button('专项练习', 'go', 'secondary', 'arrow', 'practice')}</div>
      <div class="chapter-grid">${CHAPTERS.map(ch => chapterCard(ch, active.filter(q => q.chapter === ch.id), studied, 'open-chapter')).join('')}</div>
    </section>`;
}

function chapterOptions(value) {
  return '<option value="">全部章节</option>' + CHAPTERS.map(ch =>
    `<option value="${ch.id}" ${String(ch.id) === String(value) ? 'selected' : ''}>第 ${ch.id} 章 · ${ch.title}</option>`).join('');
}

function typeOptions(value, keys = Object.keys(TYPES)) {
  return '<option value="">全部题型</option>' + keys.map(type =>
    `<option value="${type}" ${type === value ? 'selected' : ''}>${TYPES[type]}</option>`).join('');
}

function filtered({ skip } = {}) {
  const { chapter, type, status, query } = state.filters;
  const last = records();
  const term = query.trim().toLowerCase();
  return activeQuestions().filter(q =>
    (skip === 'chapter' || !chapter || Number(chapter) === q.chapter) &&
    (skip === 'type' || !type || type === q.type) &&
    (status === 'all' || (status === 'answered') === last.has(q.id)) &&
    (!term || [q.stem, q.topic, q.options.map(o => o.text).join(' ')].join(' ').toLowerCase().includes(term))
  );
}

function questionRows(items, action = 'one') {
  return `<div class="question-list">${items.map(q =>
    `<button type="button" class="question-row" data-action="${action}" data-value="${html(q.id)}">
      <span class="badge">${TYPES[q.type]}</span><span class="row-text"><b>${html(q.stem)}</b><small>第 ${q.chapter} 章 · ${html(q.topic)}</small></span>${icon('arrow')}
    </button>`).join('')}</div>`;
}

function filterResults() {
  const pool = filtered();
  const last = records();
  const typeBase = filtered({ skip: 'type' });
  const chapterBase = filtered({ skip: 'chapter' });
  return `
    <div class="split result-actions"><p><strong>${pool.length}</strong> 道可练</p>
    <div class="actions">${button('只练未做', 'start-filter', 'secondary', 'bolt', 'new')}${button('随机练习', 'start-filter', 'secondary', 'shuffle', 'random')}${button('顺序练习', 'start-filter', 'primary', 'arrow', 'order')}</div></div>
    ${currentTab === 'chapter' ? `<div class="chapter-grid condensed">${CHAPTERS.map(ch => chapterCard(ch, chapterBase.filter(q => q.chapter === ch.id), last, 'filter-chapter')).join('')}</div>` :
      `<div class="type-grid">${Object.keys(TYPES).map(type => `<button class="type-card ${state.filters.type === type ? 'active' : ''}" data-action="filter-type" data-value="${type}"><b>${TYPES[type]}</b><small>${typeBase.filter(q => q.type === type).length} 题</small></button>`).join('')}</div>`}
    <div class="section-head"><h2>题目列表</h2></div>
    ${pool.length ? questionRows(pool) : '<div class="empty">当前筛选范围内没有题目。</div>'}`;
}

function heading(title, description) {
  return `<div class="page-head"><h1>${title}</h1><p>${description}</p></div>`;
}

function practice() {
  const filters = state.filters;
  return `${heading('专项练习', '章节和题型可组合筛选，练习只从当前题目范围出题。')}
    <section class="panel filter-panel">
      <div class="tabs" aria-label="查题方式">${button('按章节', 'tab', currentTab === 'chapter' ? 'tab active' : 'tab', 'book', 'chapter')}${button('按题型', 'tab', currentTab === 'type' ? 'tab active' : 'tab', 'layers', 'type')}</div>
      <div class="form-grid filters">
        <label>教材章节<select id="filter-chapter">${chapterOptions(filters.chapter)}</select></label>
        <label>题型<select id="filter-type">${typeOptions(filters.type)}</select></label>
        <label>作答状态<select id="filter-status">${[['all','全部'],['new','未做'],['answered','已做']].map(([value,label]) => `<option value="${value}" ${filters.status === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        <label>关键词<input type="search" id="filter-query" value="${html(filters.query)}" placeholder="搜索题干或选项" maxlength="200"></label>
      </div>
    </section>
    <div id="filter-results">${filterResults()}</div>`;
}

function examPool(config = examConfig) {
  return activeQuestions().filter(q => AUTO_TYPES.includes(q.type) &&
    (!config.chapter || q.chapter === Number(config.chapter)) && (!config.type || q.type === config.type));
}

function examDetails() {
  return `可选 ${examPool().length} 题 · 试卷满分 ${examConfig.count * examConfig.points} 分`;
}

function exam() {
  return `${heading('模拟考试', '限时作答，交卷后查看得分、答案与解析。')}
    <section class="panel padded">
      <div class="split"><h2>组卷设置</h2><div class="actions">${button('100 分预设', 'preset', 'secondary', '', '100')}${button('150 分预设', 'preset', 'secondary', '', '150')}</div></div>
      <form id="exam-form">
        <div class="form-grid exam-form">
          <label>教材章节<select name="chapter">${chapterOptions(examConfig.chapter)}</select></label>
          <label>题型<select name="type">${typeOptions(examConfig.type, AUTO_TYPES)}</select></label>
          <label>题量<input type="number" name="count" value="${examConfig.count}" min="1" max="300" required></label>
          <label>每题分值<input type="number" name="points" value="${examConfig.points}" min="1" max="100" required></label>
          <label>时长（分钟）<input type="number" name="minutes" value="${examConfig.minutes}" min="1" max="240" required></label>
        </div>
        <div class="split"><p id="exam-details" class="muted">${examDetails()}</p><button class="btn primary">${icon('clock')} 开始考试</button></div>
      </form>
    </section>`;
}

function collection(kind) {
  const marked = favorites();
  const items = kind === 'wrong' ? wrongQuestions() : questions().filter(q => marked.has(q.id));
  const message = kind === 'wrong' ? '最近一次练习答错的题会出现在这里，答对后自动移出。' : '收藏重点题，集中回顾容易忘的知识点。';
  return `${heading(pages[kind][0], message)}<section class="panel padded">
    <div class="split"><h2>共 ${items.length} 题</h2>${items.length ? button('开始复习', 'collection', 'primary', 'arrow', kind) : ''}</div>
    ${items.length ? questionRows(items) : `<div class="empty">${kind === 'wrong' ? '当前没有待复习的错题。' : '在答题页点击「收藏」可添加题目。'}</div>`}
    </section>`;
}

function library() {
  return `${heading('题库管理', '导入自有题库，或查看需要确认的题。')}
    <section class="panel padded"><div class="split"><h2>题库库存</h2><div class="actions">
      ${button('下载模板', 'template', 'secondary')}${button('导入 JSON', 'choose-bank', 'primary')}
    </div></div><p class="muted">内置 ${BUILTIN.length} 题 · 已导入 ${state.imported.length} 题 · 待确认 ${state.imported.filter(q => q.status === 'review').length} 题</p>
    <p class="muted">支持八种题型，章名与第五版一致。同一导入 ID 可更新原题。</p>
    <input type="file" id="bank-file" accept=".json,application/json" hidden></section>
    ${state.imported.length ? `<div class="section-head"><h2>已导入的题目</h2></div>${questionRows(state.imported)}` : ''}`;
}

function settings() {
  return `${heading('学习设置', '管理每日进度，并备份本地学习数据。')}
    <section class="panel padded settings-row"><div><h2>每日练习目标</h2><p>每天练习 ${state.goal} 道不同的题。</p></div>${button('调整目标', 'goal', 'secondary', 'target')}</section>
    <section class="panel padded settings-row"><div><h2>学习备份</h2><p>包含作答记录、收藏、导入题库和偏好。</p></div><div class="actions">${button('导出备份', 'backup', 'primary')}${button('恢复备份', 'choose-backup', 'secondary')}</div>
      <input type="file" id="backup-file" accept=".json,application/json" hidden></section>
    <section class="panel padded"><h2>内容与来源</h2><p class="muted">内置题目为原创练习，未经过任课教师逐题审定。</p><p class="resource-links"><a href="https://www.hep.com.cn/book/show/0c30a13d-2478-427e-bbef-718d068e0f5d" target="_blank" rel="noopener">教材目录</a><a href="https://github.com/WASD0515/biochem-practice" target="_blank" rel="noopener">参考项目</a></p></section>`;
}

function reference(q, correct) {
  const answer = CHOICE_TYPES.includes(q.type)
    ? q.options.filter(o => q.answer.includes(o.key)).map(o => `${o.key}. ${o.text}`)
    : q.type === 'fill' ? q.answer.map((slot, i) => `第 ${i + 1} 空 · ${slot.join(' / ')}`) : q.answer;
  return `<div class="feedback ${correct === true ? 'right' : correct === false ? 'incorrect' : ''}">
    <b>${correct === true ? '回答正确' : correct === false ? '本题未答对' : '参考答案'}</b>
    <ul>${(answer.length ? answer : ['题库未提供可核对的答案。']).map(part => `<li>${html(part)}</li>`).join('')}</ul>
    ${q.explanation ? `<p>${html(q.explanation)}</p>` : ''}</div>`;
}

function currentQuestion() {
  const session = state.session;
  return lookup().get(session.ids[session.index]);
}

function inputArea(q, entry, locked) {
  const response = entry?.response || [];
  if (CHOICE_TYPES.includes(q.type)) {
    return `<fieldset class="options"><legend>${q.type === 'multiple' ? '选择所有符合题意的选项' : '请选择一个选项'}</legend>
      ${q.options.map(o => `<label class="option ${locked && q.answer.includes(o.key) ? 'right' : ''} ${locked && response.includes(o.key) && !q.answer.includes(o.key) ? 'incorrect' : ''}">
        <input type="${q.type === 'multiple' ? 'checkbox' : 'radio'}" name="choice" value="${html(o.key)}" ${response.includes(o.key) ? 'checked' : ''} ${locked ? 'disabled' : ''}>
        <span class="option-key">${html(o.key)}</span><span>${html(o.text)}</span></label>`).join('')}</fieldset>`;
  }
  if (q.type === 'fill' && q.answer.length) {
    return `<div class="fill-fields">${q.answer.map((_, i) => `<label>第 ${i + 1} 空<input name="fill" type="text" autocomplete="off" value="${html(response[i])}" ${locked ? 'disabled' : ''}></label>`).join('')}</div>`;
  }
  return q.type === 'flashcard' ? '' : `<label class="written">我的作答<textarea name="written" rows="4" ${locked ? 'disabled' : ''} placeholder="输入你的答案">${html(response[0])}</textarea></label>`;
}

function sessionPage() {
  const session = state.session;
  const q = currentQuestion();
  const inExam = isExam();
  const entry = session.answers[q.id];
  const revealed = !inExam && entry?.revealed;
  const bookmarked = favorites().has(q.id);
  const auto = AUTO_TYPES.includes(q.type) && q.status === 'active';
  return `<div class="session">
    <div class="split session-top">${button(inExam ? '退出考试' : '结束练习', 'exit', 'secondary', 'back')}
      <b>${html(session.title)}</b>
      ${inExam ? '<span id="exam-timer" class="timer" aria-label="考试剩余时间"></span>' : `<span class="badge">第 ${session.index + 1} / ${session.ids.length} 题</span>`}
    </div>
    <div class="track"><i style="--width:${percent(session.index + 1, session.ids.length)}%"></i></div>
    <section class="panel question-panel">
      <div class="split question-meta"><div class="actions"><span class="badge">${TYPES[q.type]}</span><span class="muted">第 ${q.chapter} 章 · ${q.topic}</span></div>
        ${button(bookmarked ? '已收藏' : '收藏', 'favorite', bookmarked ? 'secondary marked' : 'secondary', 'star')}</div>
      <h1>${html(q.stem)}</h1>
      ${q.status === 'review' ? `<p class="review-note">待确认 · ${html(q.reviewReason || '请结合教材核对，再按掌握程度自评。')}</p>` : ''}
      <form id="answer-form">
        ${inputArea(q, entry, revealed)}
        ${!inExam && !revealed ? `<button class="btn primary answer-submit">${auto ? '提交答案' : '查看参考答案'} ${icon('arrow')}</button>` : ''}
      </form>
      ${revealed ? reference(q, entry.correct) : ''}
      ${revealed && !auto && !entry.scored ? `<div class="actions self-review">${button('已掌握', 'self', 'primary', 'check', 'yes')}${button('还需复习', 'self', 'secondary', 'wrong', 'no')}</div>` : ''}
      <div class="split session-controls">
        <div class="actions">
          ${session.index > 0 ? button('上一题', 'step', 'secondary', 'back', '-1') : ''}
          ${session.index < session.ids.length - 1 ? button('下一题', 'step', 'secondary', 'arrow', '1') : ''}
        </div>
        ${inExam ? button('交卷', 'submit-exam', 'primary', 'check') : session.index === session.ids.length - 1 ? button('查看结果', 'finish', 'secondary', 'check') : ''}</div>
    </section>
    ${inExam ? `<div class="panel padded answer-map"><h2>答题卡</h2><div>${session.ids.map((id, i) => `<button class="number ${i === session.index ? 'current' : ''} ${session.answers[id]?.response.some(Boolean) ? 'answered' : ''}" data-action="jump" data-value="${i}" aria-label="第 ${i + 1} 题">${i + 1}</button>`).join('')}</div></div>` : ''}
  </div>`;
}

function results() {
  const correct = summary.items.filter(item => item.correct === true).length;
  const graded = summary.items.filter(item => typeof item.correct === 'boolean').length;
  const answered = summary.items.filter(item => item.response?.some(Boolean) || item.scored).length;
  return `${heading(summary.mode === 'exam' ? '考试结果' : '练习结果', html(summary.title))}
    <section class="panel padded result-panel">
      <div><span>${summary.mode === 'exam' ? '得分' : '已掌握'}</span><strong>${summary.mode === 'exam' ? correct * summary.points : correct}<small> / ${summary.mode === 'exam' ? summary.items.length * summary.points : graded}</small></strong></div>
      <div><span>已作答</span><strong>${answered}<small> / ${summary.items.length}</small></strong></div>
      <div><span>正确率</span><strong>${graded ? percent(correct, graded) + '%' : '—'}</strong></div>
      ${button('返回' + pages[sessionOrigin][0], 'go', 'primary', 'arrow', sessionOrigin)}
    </section>
    <div class="section-head"><h2>逐题回顾</h2></div>
    <div class="review-list">${summary.items.map((item, i) => {
      const { q, response, correct } = item;
      const result = item.scored || response?.some(Boolean) ? correct === true ? '正确 / 掌握' : correct === false ? '答错 / 待复习' : '未自评' : '未作答';
      const own = CHOICE_TYPES.includes(q.type) ? response?.map(key => q.options.find(o => o.key === key)?.text || key) : response;
      return `<details class="panel review-item" data-review="${i}" ${openReview.has(i) ? 'open' : ''}><summary><span class="badge">${TYPES[q.type]}</span><b>${i + 1}. ${html(q.stem)}</b><small>${result}</small></summary>
        <p>你的作答 · ${html(own?.filter(Boolean).join(' / ') || '—')}</p>${reference(q, correct)}</details>`;
    }).join('')}</div>`;
}

function render(focus = false) {
  chrome();
  page.innerHTML = ({
    home, practice, exam, wrong: () => collection('wrong'), favorites: () => collection('favorites'),
    bank: library, settings, session: sessionPage, summary: results
  })[view]();
  if (focus) {
    window.scrollTo(0, 0);
    page.focus({ preventScroll: true });
  }
  timer();
}

function go(target) {
  document.body.classList.remove('menu-open');
  if (state.session) {
    confirmDialog('离开当前答题？', isExam() ? '离开后本次模拟考试记录将结束，已填写的答案不会计入得分。' : '已提交的练习记录会保留。', '离开', () => {
      state.session = null;
      save();
      go(target);
    });
    return;
  }
  view = target;
  render(true);
}

function launch(pool, title, options = {}) {
  if (!pool.length) { toast('当前范围没有可练习的题。'); return; }
  sessionOrigin = view;
  state.session = {
    mode: options.mode || 'practice', origin: view, title, ids: pool.map(q => q.id),
    index: 0, answers: {}, deadline: options.deadline, points: options.points
  };
  view = 'session';
  save();
  render(true);
}

function readResponse() {
  const form = document.querySelector('#answer-form');
  if (!form) return [];
  const fields = new FormData(form);
  return [...fields.getAll('choice'), ...fields.getAll('fill'), ...fields.getAll('written')].map(value => value.trim());
}

function rememberResponse(response = readResponse()) {
  const session = state.session;
  const q = currentQuestion();
  if (session.answers[q.id]?.revealed) return;
  session.answers[q.id] = { response };
  save();
}

function addRecord(q, correct, mode) {
  state.records.push({ id: q.id, correct, mode, time: Date.now() });
}

function checkAnswer() {
  const session = state.session;
  const q = currentQuestion();
  if (isExam() || session.answers[q.id]?.revealed) return;
  const response = readResponse();
  const auto = AUTO_TYPES.includes(q.type) && q.status === 'active';
  if (auto && (!response.length || response.some(value => !value))) {
    toast('请完成本题作答。');
    return;
  }
  const correct = grade(q, response);
  session.answers[q.id] = { response, correct, revealed: true, scored: auto };
  if (auto) addRecord(q, correct, session.mode);
  save();
  render();
  page.querySelector('.feedback')?.scrollIntoView({ block: 'nearest' });
}

function moveTo(index) {
  rememberResponse();
  state.session.index = index;
  save();
  render(true);
}

function finish() {
  const session = state.session;
  if (!session) return;
  rememberResponse();
  const byId = lookup();
  const items = session.ids.map(id => {
    const q = byId.get(id);
    const entry = session.answers[id] || {};
    const response = entry.response || [];
    if (session.mode === 'exam') {
      const correct = Boolean(grade(q, response));
      if (response.some(Boolean)) addRecord(q, correct, 'exam');
      return { q, response, correct };
    }
    return { q, response, correct: entry.correct, scored: entry.scored };
  });
  summary = { mode: session.mode, title: session.title, points: session.points, items };
  openReview = new Set();
  state.session = null;
  if (modal.open) modal.close();
  save();
  view = 'summary';
  render(true);
}

function timer() {
  if (!isExam()) return;
  const remaining = Math.max(0, Math.ceil((state.session.deadline - Date.now()) / 1000));
  const output = document.querySelector('#exam-timer');
  if (output) output.textContent = `${pad(Math.floor(remaining / 60))}:${pad(remaining % 60)}`;
  if (!remaining) { finish(); toast('时间到，试卷已自动提交。'); }
}

function showDialog(title, body) {
  modal.innerHTML = `<div class="split"><h2 id="dialog-title">${title}</h2><button type="button" aria-label="关闭" class="icon-btn" data-action="close" autofocus>${icon('close')}</button></div>${body}`;
  modal.setAttribute('aria-labelledby', 'dialog-title');
  if (!modal.open) modal.showModal();
}

function confirmDialog(title, message, label, callback) {
  showDialog(title, `<p>${html(message)}</p><div class="actions">${button('取消', 'close')}${button(label, 'confirm', 'primary')}</div>`);
  modal.querySelector('[data-action="confirm"]').onclick = () => { modal.close(); callback(); };
}

function goalDialog() {
  showDialog('修改每日目标', `<form id="goal-form"><label>每天练习题数<input name="goal" type="number" value="${state.goal}" min="1" max="500" required></label><div class="actions">${button('取消', 'close')}<button class="btn primary">保存目标</button></div></form>`);
}

function download(filename, data) {
  const json = JSON.stringify(data, null, 2);
  if (window.CellPracticeAndroid?.saveJson) {
    window.CellPracticeAndroid.saveJson(filename, json);
    return;
  }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function formConfig(form) {
  const values = Object.fromEntries(new FormData(form));
  return {
    chapter: values.chapter, type: values.type, count: Number(values.count),
    points: Number(values.points), minutes: Number(values.minutes)
  };
}

async function readFile(input) {
  const file = input.files[0];
  if (!file) return;
  input.value = '';
  try {
    if (file.size > 20 * 1024 * 1024) throw new Error('文件超过 20 MB。');
    const data = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
    if (input.id === 'backup-file') {
      if (data.kind !== 'cell-biology-practice' || data.version !== 1) throw new Error('请使用本应用导出的学习备份。');
      const restored = normalizeState(data.state);
      confirmDialog('恢复学习备份？', '当前的题库、记录与收藏会被备份中的数据替换。', '恢复备份', () => {
        state = restored;
        save();
        render();
        toast('学习备份已恢复。');
      });
      return;
    }
    const imported = parseBank(data);
    const existing = new Map(state.imported.map(q => [q.id, q]));
    const invalidated = new Set();
    let updated = 0;
    const signature = q => JSON.stringify([q.chapter, q.type, q.stem, q.options, q.answer, q.status]);
    for (const q of imported) {
      const prior = existing.get(q.id);
      if (prior) {
        updated++;
        if (signature(prior) !== signature(q)) invalidated.add(q.id);
      }
      existing.set(q.id, q);
    }
    state.imported = [...existing.values()];
    state.records = state.records.filter(r => !invalidated.has(r.id));
    save();
    render();
    toast(`新增 ${imported.length - updated} 题，更新 ${updated} 题。`);
  } catch (error) {
    toast(error instanceof SyntaxError ? '文件不是有效的 UTF-8 JSON。' : error.message);
  }
}

document.addEventListener('submit', event => {
  const form = event.target;
  event.preventDefault();
  if (form.id === 'goal-form') {
    state.goal = Number(new FormData(form).get('goal'));
    modal.close();
    save();
    render();
  } else if (form.id === 'answer-form') {
    checkAnswer();
  } else if (form.id === 'exam-form') {
    examConfig = formConfig(form);
    const pool = examPool();
    if (pool.length < examConfig.count) { toast(`当前范围只有 ${pool.length} 题，请减少题量或扩大范围。`); return; }
    launch(shuffle(pool).slice(0, examConfig.count), `模拟考试 · ${chapterName(examConfig.chapter)}`, {
      mode: 'exam', points: examConfig.points, deadline: Date.now() + examConfig.minutes * 60000
    });
  }
});

function onField(event) {
  const control = event.target;
  if (control.id.startsWith('filter-')) {
    state.filters[control.id.slice(7)] = control.value;
    save();
    document.querySelector('#filter-results').innerHTML = filterResults();
  } else if (control.form?.id === 'exam-form') {
    examConfig = formConfig(control.form);
    document.querySelector('#exam-details').textContent = examDetails();
  } else if (control.form?.id === 'answer-form') {
    rememberResponse();
    if (isExam()) {
      const current = document.querySelector('.number.current');
      current?.classList.toggle('answered', readResponse().some(Boolean));
    }
  }
}
document.addEventListener('input', onField);
document.addEventListener('change', event => {
  if (event.target.type === 'file') void readFile(event.target);
});
page.addEventListener('toggle', event => {
  const index = event.target.dataset?.review;
  if (index === undefined) return;
  if (event.target.open) openReview.add(Number(index));
  else openReview.delete(Number(index));
}, true);

document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, value } = control.dataset;
  switch (action) {
    case 'menu': document.body.classList.toggle('menu-open'); break;
    case 'go': go(value); break;
    case 'goal': goalDialog(); break;
    case 'close': modal.close(); break;
    case 'tab': currentTab = value; render(); break;
    case 'open-chapter':
      state.filters = { ...newState().filters, chapter: value };
      currentTab = 'chapter';
      save();
      go('practice');
      break;
    case 'filter-chapter':
    case 'filter-type': {
      const key = action === 'filter-chapter' ? 'chapter' : 'type';
      state.filters[key] = state.filters[key] === value ? '' : value;
      save();
      render();
      break;
    }
    case 'quick': {
      const all = activeQuestions();
      const last = records();
      const remaining = all.filter(q => !last.has(q.id));
      launch(value === 'random' ? shuffle(all) : remaining.length ? remaining : all, value === 'random' ? '全书随机练习' : '全书顺序练习');
      break;
    }
    case 'start-filter': {
      const items = filtered();
      const last = records();
      const pool = value === 'new' ? items.filter(q => !last.has(q.id)) : value === 'random' ? shuffle(items) : items;
      launch(pool, `${chapterName(state.filters.chapter)} · ${TYPES[state.filters.type] || '混合题型'}`);
      break;
    }
    case 'one': {
      const q = lookup().get(value);
      if (q) launch([q], q.topic);
      break;
    }
    case 'collection': {
      const marked = favorites();
      launch(value === 'wrong' ? wrongQuestions() : questions().filter(q => marked.has(q.id)), pages[value][0] + '复习');
      break;
    }
    case 'preset':
      examConfig = { ...examConfig, count: value === '100' ? 25 : 30, points: value === '100' ? 4 : 5, minutes: value === '100' ? 40 : 60 };
      render();
      break;
    case 'step': moveTo(state.session.index + Number(value)); break;
    case 'jump': moveTo(Number(value)); break;
    case 'exit': if (isExam()) go('exam'); else finish(); break;
    case 'finish': finish(); break;
    case 'submit-exam': {
      rememberResponse();
      const count = Object.values(state.session.answers).filter(entry => entry.response.some(Boolean)).length;
      confirmDialog('确认交卷？', `已填写 ${count} / ${state.session.ids.length} 题。交卷后可查看得分。`, '确认交卷', finish);
      break;
    }
    case 'self': {
      const q = currentQuestion();
      const entry = state.session.answers[q.id];
      if (entry?.revealed && !entry.scored) {
        entry.scored = true;
        entry.correct = value === 'yes';
        addRecord(q, entry.correct, 'practice');
        save();
        render();
      }
      break;
    }
    case 'favorite': {
      const id = currentQuestion().id;
      const marked = favorites();
      if (marked.has(id)) marked.delete(id);
      else marked.add(id);
      state.favorites = [...marked];
      save();
      control.innerHTML = icon('star') + (marked.has(id) ? '已收藏' : '收藏');
      control.classList.toggle('marked', marked.has(id));
      break;
    }
    case 'choose-bank': document.querySelector('#bank-file').click(); break;
    case 'choose-backup': document.querySelector('#backup-file').click(); break;
    case 'backup':
      download('cell-biology-backup.json', { kind: 'cell-biology-practice', version: 1, state: { ...state, session: null } });
      break;
    case 'template': {
      const examples = Object.keys(TYPES).map(type => {
        const { chapter, ...q } = BUILTIN.find(item => item.type === type);
        return { ...q, id: `teacher-example-${type}`, source: '模板示例（导入前请替换）' };
      });
      download('cell-biology-bank-template.json', { version: 'teacher-v1', questions: examples });
      break;
    }
  }
});

render();
setInterval(timer, 500);
if (!window.CellPracticeAndroid && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* Direct online use remains available. */ });
}
