const STATE_KEY = 'cell-biology-practice-v1';
const newState = () => ({
  goal: 20, records: [], favorites: [], imported: [],
  filters: { chapter: '', type: '', status: 'all', query: '' }, session: null
});

function integer(value, min, max, fallback) {
  if (value === '' || value == null) return fallback;
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max ? number : fallback;
}

function normalize(value) {
  return String(value).normalize('NFKC').toLowerCase().replace(/[\s。.,，、]+/g, '');
}

function grade(question, response) {
  if (!AUTO_TYPES.includes(question.type) || question.status === 'review') return null;
  if (!Array.isArray(response)) return false;
  if (question.type === 'fill') {
    return question.answer.every((slot, i) => response[i] && slot.some(answer => normalize(answer) === normalize(response[i])));
  }
  return response.length === question.answer.length && question.answer.every(key => response.includes(key));
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function dateKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth(), date.getDate()].join('-');
}

function latestRecords(records) {
  return new Map(records.map(record => [record.id, record]));
}

function parseBank(input) {
  const entries = Array.isArray(input) ? input : input?.questions;
  if (!Array.isArray(entries) || !entries.length) throw new Error('题库需要包含非空的 questions 数组。');
  if (entries.length > 10000) throw new Error('一次最多导入 10000 道题。');
  const seen = new Set();
  const reserved = new Set(BUILTIN.map(q => q.id));
  const nonempty = value => typeof value === 'string' && value.trim();
  return entries.map((item, i) => {
    const fail = message => { throw new Error(`第 ${i + 1} 题：${message}`); };
    if (!item || typeof item !== 'object') fail('题目格式无效。');
    const { id, type, stem, answer } = item;
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(id) || reserved.has(id) || seen.has(id)) {
      fail('ID 无效、重复或与内置题撞号。');
    }
    seen.add(id);
    const chapter = item.topic != null
      ? CHAPTERS.find(row => row.title === item.topic)
      : CHAPTERS.find(row => row.id === Number(item.chapter));
    if (!chapter) fail('topic 须匹配第五版章名，也可以用 chapter 指定章号。');
    if (!Object.hasOwn(TYPES, type) || !nonempty(stem) || !Array.isArray(answer)) fail('题型、题干或答案无效。');
    const status = item.status ?? 'active';
    if (!['active', 'review'].includes(status)) fail('status 须为 active 或 review。');
    const options = type === 'judge' ? [{ key: 'A', text: '正确' }, { key: 'B', text: '错误' }]
      : CHOICE_TYPES.includes(type) ? item.options : [];
    if (CHOICE_TYPES.includes(type)) {
      if (!Array.isArray(options) || options.length < 2 || options.length > 26 ||
          options.some(option => !option || typeof option.key !== 'string' || !/^[A-Z]$/.test(option.key) || !nonempty(option.text)) ||
          new Set(options.map(option => option.key)).size !== options.length) fail('选项需要唯一的大写字母编号和正文。');
      if (new Set(answer).size !== answer.length || answer.some(key => !options.some(option => option.key === key)) ||
          (status === 'active' && (type === 'multiple' ? answer.length < 2 : answer.length !== 1))) fail('答案与选项或题型不匹配。');
    } else if ((status === 'active' && !answer.length) || answer.some(slot => type === 'fill'
      ? !Array.isArray(slot) || !slot.length || slot.some(value => !nonempty(value))
      : !nonempty(slot))) fail('请检查参考答案的格式。');
    return {
      id, topic: chapter.title, chapter: chapter.id, type, stem: stem.trim(), options,
      answer, status, explanation: String(item.explanation ?? ''), source: String(item.source ?? '导入题库'),
      reviewReason: String(item.reviewReason ?? '')
    };
  });
}

function normalizeState(input) {
  if (!input || typeof input !== 'object' || !Array.isArray(input.imported) ||
      !Array.isArray(input.records) || !Array.isArray(input.favorites)) throw new Error('学习备份格式无效。');
  const imported = input.imported.length ? parseBank(input.imported) : [];
  const ids = new Set([...BUILTIN, ...imported].map(q => q.id));
  const fields = input.filters || {};
  const filters = {
    chapter: String(integer(fields.chapter, 1, 16, '') || ''),
    type: Object.hasOwn(TYPES, fields.type) ? fields.type : '',
    status: ['all', 'new', 'answered'].includes(fields.status) ? fields.status : 'all',
    query: typeof fields.query === 'string' ? fields.query.slice(0, 200) : ''
  };
  const records = input.records.filter(r => r && ids.has(r.id) && [true, false, null].includes(r.correct) &&
    Number.isFinite(r.time) && r.time > 0 && r.time <= 8640000000000000);
  return {
    goal: integer(input.goal, 1, 500, 20), records,
    favorites: [...new Set(input.favorites.filter(id => ids.has(id)))], imported, filters, session: null
  };
}

function restoreSession(value, questionIds) {
  if (!value || !['practice', 'exam'].includes(value.mode) || !Array.isArray(value.ids) ||
      !value.ids.length || value.ids.some(id => !questionIds.has(id)) ||
      !Number.isInteger(value.index) || value.index < 0 || value.index >= value.ids.length ||
      typeof value.title !== 'string' || !value.answers || typeof value.answers !== 'object') return null;
  if (value.mode === 'exam' && (!Number.isFinite(value.deadline) || !Number.isInteger(value.points) || value.points <= 0)) return null;
  const answers = {};
  for (const id of value.ids) {
    const entry = value.answers[id];
    if (entry && typeof entry === 'object' && Array.isArray(entry.response) &&
        entry.response.every(part => typeof part === 'string') &&
        [true, false, null, undefined].includes(entry.correct)) answers[id] = entry;
  }
  return { ...value, answers };
}
