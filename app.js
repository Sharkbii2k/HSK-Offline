const LEVELS = ['HSK1', 'HSK2', 'HSK3', 'HSK4', 'HSK5', 'HSK6'];
const STROKE_BASICS = [
  { symbol: '一', title: 'Nét ngang', note: 'Viết từ trái sang phải.' },
  { symbol: '丨', title: 'Nét sổ', note: 'Viết từ trên xuống dưới.' },
  { symbol: '丿', title: 'Nét phẩy', note: 'Hạ nhẹ từ phải xuống trái.' },
  { symbol: '丶', title: 'Nét chấm', note: 'Chạm nhanh, dứt gọn.' },
  { symbol: '㇏', title: 'Nét mác', note: 'Xuống trái rồi hất nhẹ.' },
  { symbol: '乛', title: 'Nét gập', note: 'Đổi hướng tại điểm gập.' },
];

const state = {
  currentScreen: 'home',
  summary: null,
  dataCache: { vocab: {}, speaking: {}, reading: {}, writing: {} },
  vocab: { level: 'HSK1', rows: [], search: '', inputs: {}, showHanzi: true, showPinyin: true, page: 1, pageSize: 50 },
  speaking: { level: 'HSK1', lessons: [], filtered: [], search: '', index: 0, timer: null },
  reading: { level: 'HSK1', lessons: [], filtered: [], search: '', index: 0, speaking: false },
  writing: { level: 'HSK1', lessons: [], filtered: [], search: '', index: 0 },
  progress: { words: [], speak: [], read: [], write: [] }
};

const intro = document.getElementById('intro');
const introProgress = document.getElementById('introProgress');
const introPercent = document.getElementById('introPercent');
const app = document.getElementById('app');
const drawer = document.getElementById('drawer');
const drawerBackdrop = document.getElementById('drawerBackdrop');
const menuButton = document.getElementById('menuButton');
const drawerLinks = document.querySelectorAll('.drawer-link');
const screenButtons = document.querySelectorAll('[data-open-screen]');

const vocabLevel = document.getElementById('vocabLevel');
const vocabSearch = document.getElementById('vocabSearch');
const vocabPageSize = document.getElementById('vocabPageSize');
const vocabPrevPage = document.getElementById('vocabPrevPage');
const vocabNextPage = document.getElementById('vocabNextPage');
const vocabPageInfo = document.getElementById('vocabPageInfo');
const toggleHanzi = document.getElementById('toggleHanzi');
const togglePinyin = document.getElementById('togglePinyin');
const vocabBody = document.getElementById('vocabBody');

const speakingLevel = document.getElementById('speakingLevel');
const speakingSearch = document.getElementById('speakingSearch');
const shadowVietnamese = document.getElementById('shadowVietnamese');
const shadowCountdown = document.getElementById('shadowCountdown');
const shadowReveal = document.getElementById('shadowReveal');
const shadowHanzi = document.getElementById('shadowHanzi');
const shadowPinyin = document.getElementById('shadowPinyin');
const speakPrev = document.getElementById('speakPrev');
const speakReplay = document.getElementById('speakReplay');
const speakNext = document.getElementById('speakNext');
const speakingMeta = document.getElementById('speakingMeta');

const readingLevel = document.getElementById('readingLevel');
const readingSearch = document.getElementById('readingSearch');
const readingLesson = document.getElementById('readingLesson');
const readingTitle = document.getElementById('readingTitle');
const readingMeta = document.getElementById('readingMeta');
const readingHanzi = document.getElementById('readingHanzi');
const readingPinyin = document.getElementById('readingPinyin');
const readingMeaning = document.getElementById('readingMeaning');
const readingPlayAudio = document.getElementById('readingPlayAudio');

const writingLevel = document.getElementById('writingLevel');
const writingSearch = document.getElementById('writingSearch');
const writingChar = document.getElementById('writingChar');
const writingBigChar = document.getElementById('writingBigChar');
const writingPinyin = document.getElementById('writingPinyin');
const writingMeaning = document.getElementById('writingMeaning');
const writingLevelTag = document.getElementById('writingLevelTag');
const writingRadical = document.getElementById('writingRadical');
const writingStrokeCount = document.getElementById('writingStrokeCount');
const writingExplain = document.getElementById('writingExplain');
const writingSteps = document.getElementById('writingSteps');
const writingParts = document.getElementById('writingParts');
const strokeBasics = document.getElementById('strokeBasics');

const statWords = document.getElementById('statWords');
const statSpeak = document.getElementById('statSpeak');
const statRead = document.getElementById('statRead');
const statWrite = document.getElementById('statWrite');
const homeVocabCount = document.getElementById('homeVocabCount');
const homeSpeakingCount = document.getElementById('homeSpeakingCount');
const homeReadingCount = document.getElementById('homeReadingCount');
const homeWritingCount = document.getElementById('homeWritingCount');

function saveProgress() {
  localStorage.setItem('hsk-master-pro-study-progress', JSON.stringify(state.progress));
}
function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem('hsk-master-pro-study-progress') || '{}');
    ['words', 'speak', 'read', 'write'].forEach((key) => {
      state.progress[key] = Array.isArray(raw[key]) ? raw[key] : [];
    });
  } catch (_) {}
}
function markProgress(type, value) {
  if (!value) return;
  if (!state.progress[type].includes(value)) {
    state.progress[type].push(value);
    saveProgress();
    updateStats();
  }
}
function updateStats() {
  statWords.textContent = String(state.progress.words.length);
  statSpeak.textContent = String(state.progress.speak.length);
  statRead.textContent = String(state.progress.read.length);
  statWrite.textContent = String(state.progress.write.length);
}

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Không tải được ${path}`);
  return response.json();
}
function fillLevelSelect(select, current) {
  select.innerHTML = LEVELS.map((level) => `<option value="${level}" ${level === current ? 'selected' : ''}>${level}</option>`).join('');
}
function safeText(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
function normalize(value) { return String(value || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
function splitParagraphs(text) { return String(text || '').split(/\n+/).filter(Boolean); }
function chooseChineseVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = speechSynthesis.getVoices();
  return voices.find((v) => /zh-CN/i.test(v.lang) && /(Siri|Tingting|Xiaoxiao|Chinese)/i.test(v.name))
    || voices.find((v) => /zh-(CN|TW|HK)/i.test(v.lang))
    || null;
}
function speakChinese(text, onEnd) {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  const voice = chooseChineseVoice();
  if (voice) utterance.voice = voice;
  utterance.rate = 0.92;
  if (onEnd) utterance.onend = onEnd;
  speechSynthesis.speak(utterance);
}

function openDrawer() {
  drawer.classList.remove('closed');
  drawer.classList.add('open');
  drawerBackdrop.classList.remove('hidden');
}
function closeDrawer() {
  drawer.classList.remove('open');
  drawer.classList.add('closed');
  drawerBackdrop.classList.add('hidden');
}
function openScreen(screen) {
  state.currentScreen = screen;
  document.querySelectorAll('.screen').forEach((section) => section.classList.toggle('active', section.id === `screen-${screen}`));
  drawerLinks.forEach((button) => button.classList.toggle('active', button.dataset.screen === screen));
  closeDrawer();
}

async function ensureSummary() {
  if (!state.summary) state.summary = await loadJson('data/summary.json');
  const findCount = (group, level) => state.summary[group].find((item) => item.level === level)?.count || 0;
  homeVocabCount.textContent = `Full ${findCount('vocabulary', 'HSK6') ? '9,750 từ HSK' : 'dữ liệu'} HSK1-HSK6`;
  homeSpeakingCount.textContent = `Shadowing ${state.summary.speaking.reduce((a, b) => a + b.count, 0).toLocaleString('vi-VN')} câu`;
  homeReadingCount.textContent = `${state.summary.reading.reduce((a, b) => a + b.count, 0).toLocaleString('vi-VN')} bài đọc`;
  homeWritingCount.textContent = `${state.summary.writing.reduce((a, b) => a + b.count, 0).toLocaleString('vi-VN')} bài viết`;
}

async function loadVocabLevel(level) {
  const key = level.toLowerCase();
  if (!state.dataCache.vocab[key]) state.dataCache.vocab[key] = await loadJson(`data/hsk/${key}.json`);
  state.vocab.rows = state.dataCache.vocab[key].words || [];
  state.vocab.page = 1;
  renderVocabTable();
}
function renderVocabTable() {
  const query = normalize(state.vocab.search);
  const filtered = state.vocab.rows.filter((item) => {
    const hay = normalize(`${item.hanzi} ${item.pinyin} ${item.meaningVi} ${(item.meaningViFull || []).join(' ')} ${(item.lookupTerms || []).join(' ')}`);
    return !query || hay.includes(query);
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / state.vocab.pageSize));
  if (state.vocab.page > totalPages) state.vocab.page = totalPages;
  const start = (state.vocab.page - 1) * state.vocab.pageSize;
  const pageRows = filtered.slice(start, start + state.vocab.pageSize);
  vocabPageInfo.textContent = `Trang ${state.vocab.page} / ${totalPages} • ${filtered.length.toLocaleString('vi-VN')} từ`;
  vocabPrevPage.disabled = state.vocab.page <= 1;
  vocabNextPage.disabled = state.vocab.page >= totalPages;
  vocabBody.innerHTML = pageRows.map((item) => {
    const inputValue = state.vocab.inputs[item.order] || '';
    const trimmed = inputValue.replace(/\s+/g, '').trim();
    let resultCls = 'pending';
    let resultText = 'Đoán Xem';
    if (trimmed) {
      const accepted = (item.acceptedInputs || [item.hanzi]).map((v) => String(v).replace(/\s+/g, '').trim());
      if (accepted.includes(trimmed)) { resultCls = 'correct'; resultText = 'Đúng'; }
      else { resultCls = 'wrong'; resultText = 'Sai rồi'; }
    }
    return `<tr>
      <td class="col-stt">${item.order}</td>
      <td class="vocab-hanzi">${state.vocab.showHanzi ? safeText(item.hanzi) : '••••'}</td>
      <td class="vocab-pinyin">${state.vocab.showPinyin ? safeText(item.pinyin) : '••••••'}</td>
      <td>${safeText(item.meaningVi)}</td>
      <td><input class="vocab-input ${resultCls}" data-order="${item.order}" value="${safeText(inputValue)}" placeholder="Nhập Hán tự..." autocomplete="off" spellcheck="false" /></td>
      <td><span class="result-pill ${resultCls}">${resultText}</span></td>
    </tr>`;
  }).join('') || `<tr><td colspan="6" class="no-data">Không có từ nào khớp tìm kiếm.</td></tr>`;

  document.querySelectorAll('.vocab-input').forEach((input) => {
    input.addEventListener('input', (event) => {
      const order = event.currentTarget.dataset.order;
      state.vocab.inputs[order] = event.currentTarget.value;
      const entry = state.vocab.rows.find((item) => String(item.order) === String(order));
      if (entry) {
        const accepted = (entry.acceptedInputs || [entry.hanzi]).map((v) => String(v).replace(/\s+/g, '').trim());
        if (accepted.includes(String(event.currentTarget.value).replace(/\s+/g, '').trim())) {
          markProgress('words', `${state.vocab.level}:${entry.order}`);
        }
      }
      renderVocabTable();
    });
  });
}

async function loadSpeakingLevel(level) {
  const key = level.toLowerCase();
  if (!state.dataCache.speaking[key]) state.dataCache.speaking[key] = await loadJson(`data/speaking/${key}.json`);
  state.speaking.lessons = state.dataCache.speaking[key].lessons || [];
  filterSpeaking();
}
function filterSpeaking() {
  const query = normalize(state.speaking.search);
  state.speaking.filtered = state.speaking.lessons.filter((item) => normalize(`${item.title} ${item.vietnamese} ${item.hanzi} ${item.pinyin}`).includes(query));
  state.speaking.index = 0;
  renderSpeaking(true);
}
function renderSpeaking(reset = true) {
  clearTimeout(state.speaking.timer);
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const lesson = state.speaking.filtered[state.speaking.index];
  if (!lesson) {
    shadowVietnamese.textContent = 'Không có câu phù hợp.';
    shadowCountdown.textContent = '—';
    shadowReveal.classList.add('hidden');
    speakingMeta.textContent = '0 / 0';
    return;
  }
  speakingMeta.textContent = `Câu ${state.speaking.index + 1} / ${state.speaking.filtered.length.toLocaleString('vi-VN')}`;
  shadowVietnamese.textContent = lesson.vietnamese;
  shadowReveal.classList.add('hidden');
  let count = 3;
  const tick = () => {
    if (count === 0) {
      shadowCountdown.textContent = '✓';
      shadowHanzi.textContent = lesson.hanzi;
      shadowPinyin.textContent = lesson.pinyin;
      shadowReveal.classList.remove('hidden');
      speakChinese(lesson.hanzi);
      markProgress('speak', lesson.id || `${state.speaking.level}:${state.speaking.index}`);
      return;
    }
    shadowCountdown.textContent = String(count);
    count -= 1;
    state.speaking.timer = setTimeout(tick, 1000);
  };
  if (reset) tick();
  else {
    shadowCountdown.textContent = '✓';
    shadowHanzi.textContent = lesson.hanzi;
    shadowPinyin.textContent = lesson.pinyin;
    shadowReveal.classList.remove('hidden');
  }
}

async function loadReadingLevel(level) {
  const key = level.toLowerCase();
  if (!state.dataCache.reading[key]) state.dataCache.reading[key] = await loadJson(`data/reading/${key}.json`);
  state.reading.lessons = state.dataCache.reading[key].lessons || [];
  filterReading();
}
function filterReading() {
  const query = normalize(state.reading.search);
  state.reading.filtered = state.reading.lessons.filter((item) => normalize(`${item.title} ${item.meta} ${item.hanzi} ${(item.focusWords || []).join(' ')}`).includes(query));
  state.reading.index = 0;
  renderReadingLessonOptions();
  renderReading();
}
function renderReadingLessonOptions() {
  readingLesson.innerHTML = state.reading.filtered.map((item, index) => `<option value="${index}">${safeText(item.title)}</option>`).join('');
}
function renderReading() {
  if ('speechSynthesis' in window && !state.reading.speaking) readingPlayAudio.textContent = '▶ Phát audio';
  const lesson = state.reading.filtered[state.reading.index];
  if (!lesson) {
    readingTitle.textContent = 'Không có bài đọc phù hợp';
    readingMeta.textContent = '';
    readingHanzi.textContent = '';
    readingPinyin.textContent = '';
    readingMeaning.textContent = '';
    return;
  }
  readingLesson.value = String(state.reading.index);
  readingTitle.textContent = lesson.title;
  readingMeta.textContent = lesson.meta || `${lesson.level} · Bài đọc`;
  readingHanzi.innerHTML = splitParagraphs(lesson.hanzi).map((line) => `<p>${safeText(line)}</p>`).join('');
  readingPinyin.innerHTML = splitParagraphs(lesson.pinyin).map((line) => `<p>${safeText(line)}</p>`).join('');
  readingMeaning.innerHTML = splitParagraphs(lesson.meaning).map((line) => `<p>${safeText(line)}</p>`).join('');
  markProgress('read', lesson.id || `${state.reading.level}:${state.reading.index}`);
}

async function loadWritingLevel(level) {
  const key = level.toLowerCase();
  if (!state.dataCache.writing[key]) state.dataCache.writing[key] = await loadJson(`data/writing/${key}.json`);
  state.writing.lessons = state.dataCache.writing[key].lessons || [];
  filterWriting();
}
function filterWriting() {
  const query = normalize(state.writing.search);
  state.writing.filtered = state.writing.lessons.filter((item) => normalize(`${item.title} ${item.hanzi} ${item.pinyin} ${item.meaning} ${item.explain} ${(item.examples || []).join(' ')}`).includes(query));
  state.writing.index = 0;
  renderWritingOptions();
  renderWriting();
}
function renderWritingOptions() {
  writingChar.innerHTML = state.writing.filtered.map((item, index) => `<option value="${index}">${safeText(item.title || item.hanzi)}</option>`).join('');
}
function renderWriting() {
  const lesson = state.writing.filtered[state.writing.index];
  if (!lesson) {
    writingBigChar.textContent = '—';
    writingPinyin.textContent = '';
    writingMeaning.textContent = '';
    writingLevelTag.textContent = '';
    writingRadical.textContent = '';
    writingStrokeCount.textContent = '';
    writingExplain.textContent = 'Không có bài viết phù hợp.';
    writingSteps.innerHTML = '';
    writingParts.innerHTML = '';
    return;
  }
  writingChar.value = String(state.writing.index);
  writingBigChar.textContent = lesson.hanzi;
  writingPinyin.textContent = lesson.pinyin;
  writingMeaning.textContent = lesson.meaning;
  writingLevelTag.textContent = lesson.level;
  writingRadical.textContent = `Bộ thủ: ${lesson.radical || '—'}`;
  writingStrokeCount.textContent = `Số nét: ${lesson.charCount || lesson.strokeCount || '—'}`;
  writingExplain.textContent = lesson.explain;
  writingSteps.innerHTML = (lesson.steps || []).map((step) => `<li>${safeText(step)}</li>`).join('');
  writingParts.innerHTML = (lesson.parts || []).map((part) => `<span class="tag">${safeText(part)}</span>`).join('');
  markProgress('write', lesson.id || `${state.writing.level}:${state.writing.index}`);
}

function renderStrokeBasics() {
  strokeBasics.innerHTML = STROKE_BASICS.map((item) => `<div class="stroke-item"><div class="stroke-char">${item.symbol}</div><div class="stroke-name">${item.title}</div><div class="stroke-note">${item.note}</div></div>`).join('');
}

function startIntro() {
  let progress = 0;
  const timer = setInterval(() => {
    progress = Math.min(100, progress + 4);
    introProgress.style.width = `${progress}%`;
    introPercent.textContent = `${progress}%`;
    if (progress >= 100) {
      clearInterval(timer);
      setTimeout(() => {
        intro.classList.add('hidden');
        app.classList.remove('hidden');
      }, 250);
    }
  }, 90);
}

function bindEvents() {
  menuButton.addEventListener('click', openDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);
  drawerLinks.forEach((button) => button.addEventListener('click', () => openScreen(button.dataset.screen)));
  screenButtons.forEach((button) => button.addEventListener('click', () => openScreen(button.dataset.openScreen)));

  vocabLevel.addEventListener('change', async (event) => { state.vocab.level = event.target.value; await loadVocabLevel(state.vocab.level); });
  vocabSearch.addEventListener('input', (event) => { state.vocab.search = event.target.value; state.vocab.page = 1; renderVocabTable(); });
  vocabPageSize.addEventListener('change', (event) => { state.vocab.pageSize = Number(event.target.value) || 50; state.vocab.page = 1; renderVocabTable(); });
  toggleHanzi.addEventListener('change', (event) => { state.vocab.showHanzi = event.target.checked; renderVocabTable(); });
  togglePinyin.addEventListener('change', (event) => { state.vocab.showPinyin = event.target.checked; renderVocabTable(); });
  vocabPrevPage.addEventListener('click', () => { state.vocab.page = Math.max(1, state.vocab.page - 1); renderVocabTable(); });
  vocabNextPage.addEventListener('click', () => { state.vocab.page += 1; renderVocabTable(); });

  speakingLevel.addEventListener('change', async (event) => { state.speaking.level = event.target.value; await loadSpeakingLevel(state.speaking.level); });
  speakingSearch.addEventListener('input', (event) => { state.speaking.search = event.target.value; filterSpeaking(); });
  speakPrev.addEventListener('click', () => { state.speaking.index = Math.max(0, state.speaking.index - 1); renderSpeaking(true); });
  speakNext.addEventListener('click', () => { state.speaking.index = Math.min(state.speaking.filtered.length - 1, state.speaking.index + 1); renderSpeaking(true); });
  speakReplay.addEventListener('click', () => {
    const lesson = state.speaking.filtered[state.speaking.index];
    if (!lesson) return;
    shadowHanzi.textContent = lesson.hanzi;
    shadowPinyin.textContent = lesson.pinyin;
    shadowReveal.classList.remove('hidden');
    speakChinese(lesson.hanzi);
  });

  readingLevel.addEventListener('change', async (event) => { state.reading.level = event.target.value; await loadReadingLevel(state.reading.level); });
  readingSearch.addEventListener('input', (event) => { state.reading.search = event.target.value; filterReading(); });
  readingLesson.addEventListener('change', (event) => { state.reading.index = Number(event.target.value) || 0; renderReading(); });
  readingPlayAudio.addEventListener('click', () => {
    const lesson = state.reading.filtered[state.reading.index];
    if (!lesson) return;
    if ('speechSynthesis' in window && speechSynthesis.speaking) {
      speechSynthesis.cancel();
      state.reading.speaking = false;
      readingPlayAudio.textContent = '▶ Phát audio';
      return;
    }
    state.reading.speaking = true;
    readingPlayAudio.textContent = '⏸ Dừng';
    speakChinese(lesson.hanzi, () => { state.reading.speaking = false; readingPlayAudio.textContent = '▶ Phát audio'; });
  });

  writingLevel.addEventListener('change', async (event) => { state.writing.level = event.target.value; await loadWritingLevel(state.writing.level); });
  writingSearch.addEventListener('input', (event) => { state.writing.search = event.target.value; filterWriting(); });
  writingChar.addEventListener('change', (event) => { state.writing.index = Number(event.target.value) || 0; renderWriting(); });
}

async function init() {
  loadProgress();
  updateStats();
  fillLevelSelect(vocabLevel, state.vocab.level);
  fillLevelSelect(speakingLevel, state.speaking.level);
  fillLevelSelect(readingLevel, state.reading.level);
  fillLevelSelect(writingLevel, state.writing.level);
  renderStrokeBasics();
  bindEvents();
  await ensureSummary();
  await Promise.all([
    loadVocabLevel(state.vocab.level),
    loadSpeakingLevel(state.speaking.level),
    loadReadingLevel(state.reading.level),
    loadWritingLevel(state.writing.level),
  ]);
  startIntro();
}

init().catch((error) => {
  console.error(error);
  alert('Không thể khởi động bản study-only. Hãy chạy web bằng localhost hoặc GitHub Pages để các file JSON được tải đúng.');
});
