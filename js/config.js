// =========================================================================
// 1. カラー定義＆共通ユーティリティ
// =========================================================================
const MIN_VISUAL_YEAR = 2020;
const THEME_STORAGE_KEY = 'yukimi_report_theme_mode_v1';
let _systemThemeMqBound = false;

function getSystemPrefersDark() {
  return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

function isDarkMode() {
  return document.documentElement.classList.contains('dark');
}

function applyThemeMode(mode) {
  const dark = mode === 'dark';
  document.documentElement.classList.toggle('dark', dark);
  const btnEl = document.getElementById('themeToggleBtn');
  if (btnEl) {
    const nextLabel = dark ? 'Lightモードに切替' : 'Darkモードに切替';
    btnEl.title = nextLabel;
    btnEl.setAttribute('aria-label', nextLabel);
  }

  if (typeof Chart !== 'undefined' && Chart.defaults) {
    Chart.defaults.color = dark ? '#cbd5e1' : '#475569';
    Chart.defaults.borderColor = dark ? '#2f264f' : '#e2e8f0';
  }
}

function initThemeMode() {
  // 過去に保存された固定テーマ設定をクリアし、起動時は常にPC・端末のOS設定をデフォルト表示とする
  try { localStorage.removeItem(THEME_STORAGE_KEY); } catch (e) {}
  applyThemeMode(getSystemPrefersDark() ? 'dark' : 'light');

  if (!_systemThemeMqBound && typeof window !== 'undefined' && window.matchMedia) {
    _systemThemeMqBound = true;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSysChange = e => {
      applyThemeMode(e.matches ? 'dark' : 'light');
      if (typeof renderAll === 'function') renderAll();
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onSysChange);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(onSysChange);
    }
  }
}

function toggleThemeMode() {
  const next = isDarkMode() ? 'light' : 'dark';
  applyThemeMode(next);
  if (typeof renderAll === 'function') renderAll();
  showToast(next === 'dark' ? 'Darkに切り替えました' : 'Lightに切り替えました');
}

const PALETTE = [
  '#7c5cc4', '#2f84cf', '#1ba3a8', '#de9e2b', '#2f9e74',
  '#4f65c7', '#cf4a55', '#de7935', '#b05ca6', '#5aa3cf',
  '#c99a64', '#2b877c', '#6c5ce7', '#96568a', '#b89440'
];

const FULL_TYPE_COLORS = {
  'Solo': '#7c5cc4',
  'Original': '#cf4a55',
  'Collab': '#2f84cf',
  'Live action': '#2f9e74',
  'MV': '#de7935',
  'Cover': '#4f65c7'
};

const SHORT_CAT_COLORS = {
  'Full関連': '#2f84cf',
  'Shortのみ': '#9b5de5'
};

const FIXED_STREAM_CAT_COLORS = {
  '雑談': '#7c5cc4',
  'ゲーム': '#2f84cf',
  'コラボ': '#1ba3a8',
  '歌枠': '#de9e2b',
  'カメラ': '#4f65c7',
  '企画': '#2f9e74',
  'YouTubeLive': '#cf4a55',
  'スペース': '#5aa3cf',
  'マシュマロ': '#c99a64',
  '告知': '#de7935',
  '凸待ち': '#b05ca6',
  '別枠': '#64748b',
  '飲酒': '#96568a',
  '参加型企画': '#2b877c'
};

const FIXED_EVENT_TYPE_COLORS = {
  'ライブ': '#cf4a55',
  'LIVE': '#cf4a55',
  'LIVE (Guest)': '#de7935',
  'ゲストライブ': '#de7935',
  'ワンマン': '#a33b4c',
  'リリイベ': '#de9e2b',
  'ファンミ': '#2f9e74',
  '特典会': '#2f84cf',
  'オンラインライブ': '#4f65c7',
  'オンライン特典会': '#1ba3a8',
  '対バン': '#7c5cc4'
};

const FIXED_SETLIST_TYPE_COLORS = {
  '歌枠': '#7c5cc4',
  'LIVE': '#cf4a55',
  'LIVE (solo)': '#cf4a55',
  'LIVE (Comp)': '#1ba3a8',
  'LIVE (Guest)': '#2f84cf',
  'ライブ': '#cf4a55',
  'カラオケ': '#de9e2b',
  '弾き語り': '#2f9e74',
  'コラボ歌枠': '#4f65c7'
};

const TIME_BANDS = [
  { key: 'midnight', label: '深夜 (0-4時)', short: '深夜', color: '#3b82c4' },
  { key: 'night',    label: '夜 (19-23時)', short: '夜',   color: '#8b62cc' },
  { key: 'evening',  label: '夕方 (16-18時)', short: '夕方', color: '#cf4a55' },
  { key: 'day',      label: '昼 (10-15時)', short: '昼',   color: '#de7935' },
  { key: 'morning',  label: '朝 (5-9時)',   short: '朝',   color: '#dec054' }
];

function normalizeColorLookupKey(str) {
  return String(str || '').trim().toLowerCase().replace(/[\s_（）()\-]+/g, '');
}

function hashColor(str) {
  const s = String(str || 'その他');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h) + s.charCodeAt(i);
  return PALETTE[Math.abs(h) % PALETTE.length];
}

function getStreamCatColor(tag) {
  const k = String(tag || 'その他').trim();
  if (FIXED_STREAM_CAT_COLORS[k]) return FIXED_STREAM_CAT_COLORS[k];
  const norm = normalizeColorLookupKey(k);
  if (norm === 'youtubelive' || norm === 'ytlive') return '#cf4a55';
  if (norm === 'space') return '#5aa3cf';
  for (const [key, val] of Object.entries(FIXED_STREAM_CAT_COLORS)) {
    if (normalizeColorLookupKey(key) === norm) return val;
  }
  return hashColor(k);
}

function getFullTypeColor(type) {
  const k = String(type || 'Solo').trim();
  if (FULL_TYPE_COLORS[k]) return FULL_TYPE_COLORS[k];
  const norm = normalizeColorLookupKey(k);
  for (const [key, val] of Object.entries(FULL_TYPE_COLORS)) {
    if (normalizeColorLookupKey(key) === norm) return val;
  }
  return hashColor(k);
}

function getShortCatColor(cat) {
  const k = String(cat || 'Shortのみ').trim();
  return SHORT_CAT_COLORS[k] || hashColor(k);
}

function getEventTypeColor(type) {
  const k = String(type || 'その他').trim();
  if (FIXED_EVENT_TYPE_COLORS[k]) return FIXED_EVENT_TYPE_COLORS[k];
  const norm = normalizeColorLookupKey(k);
  for (const [key, val] of Object.entries(FIXED_EVENT_TYPE_COLORS)) {
    if (normalizeColorLookupKey(key) === norm) return val;
  }
  return hashColor(k);
}

function isRadarTargetEvent(ev) {
  if (!ev) return false;
  const type = String(ev.type || '').trim();
  const title = String(ev.title || '').trim();
  const targetRegex = /ライブ|live|ワンマン|対バン|スリーマン|ツーマン|ツアー|リリイベ|リリースイベント|ファンミ|ファンミーティング|fan\s*meeting/i;
  if (/特典会|サイン会|チェキ会|トーク会/i.test(type) && !targetRegex.test(type)) {
    return false;
  }
  return targetRegex.test(`${type} ${title}`);
}

function isTokutenkaiEvent(ev) {
  if (!ev) return false;
  const type = String(ev.type || '').trim();
  return /特典会/i.test(type);
}

function normalizeSetlistType(rawType) {
  const s = String(rawType || '').trim();
  if (!s) return '歌枠';
  const normalized = s.replace(/（/g, '(').replace(/）/g, ')').replace(/\s+/g, ' ').trim();
  if (/live|ライブ/i.test(normalized)) {
    if (/solo|ソロ/i.test(normalized)) return 'LIVE (solo)';
    if (/guest|ゲスト/i.test(normalized)) return 'LIVE (Guest)';
    if (/comp|コンピ|コラボ|対バン/i.test(normalized)) return 'LIVE (Comp)';
    if (/^live$/i.test(normalized)) return 'LIVE';
  }
  return normalized;
}

function getSetlistTypeColor(type) {
  const k = normalizeSetlistType(type);
  if (FIXED_SETLIST_TYPE_COLORS[k]) return FIXED_SETLIST_TYPE_COLORS[k];
  if (/live|ライブ/i.test(k)) {
    if (/guest/i.test(k)) return '#2f84cf';
    if (/comp/i.test(k)) return '#1ba3a8';
    return '#cf4a55';
  }
  const norm = normalizeColorLookupKey(k);
  for (const [key, val] of Object.entries(FIXED_SETLIST_TYPE_COLORS)) {
    if (normalizeColorLookupKey(key) === norm) return val;
  }
  return hashColor(k);
}

function isSetlistRowNotSung(row) {
  return !!(row && row.isNotSung);
}

function isSetlistRowSessionExcluded(row) {
  if (!row) return true;
  if (row.isExcluded) return true;
  const fullText = `${row.type || ''} ${row.streamTitle || ''} ${row.title || ''}`;
  return /接続エラー/i.test(fullText);
}

function isSetlistRowExcluded(row) {
  if (isSetlistRowSessionExcluded(row)) return true;
  if (isSetlistRowNotSung(row)) return true;
  return false;
}

function isFullVideoExcluded(v) {
  if (!v) return true;
  if (typeof v.isExcluded === 'boolean') return v.isExcluded;
  const comp = String(v.composer || '').trim();
  return comp === '' || comp === '-' || comp === '－';
}

function renderExcludedTitleHtml(title, isExcluded, reasonLabel = '回数除外') {
  if (!isExcluded) {
    return `<span class="font-bold text-slate-800">${escapeHtml(title)}</span>`;
  }
  return `<span class="line-through text-slate-400">${escapeHtml(title)}</span> <span class="text-[9px] text-rose-500 font-semibold whitespace-nowrap">(${escapeHtml(reasonLabel)})</span>`;
}

function matchesSetlistScopeRaw(row, scope) {
  if (!row) return false;
  const type = normalizeSetlistType(row.type || '歌枠');

  const isLive = /live|ライブ/i.test(type);
  if (scope === 'all') return true;
  if (scope === 'stream') return !isLive;
  if (scope === 'live_all') return isLive;
  if (scope === 'live_solo') return isLive && /solo|ソロ/i.test(type);
  if (scope === 'live_comp') return isLive && /comp|コンピ|guest|ゲスト/i.test(type);
  return true;
}

function matchesSetlistScope(row, scope) {
  if (!row || isSetlistRowExcluded(row)) return false;
  return matchesSetlistScopeRaw(row, scope);
}

function getSetlistScopeMeta(scope) {
  const map = {
    stream:    { label: '歌枠（カラオケ含む）', short: '歌枠・カラオケ', color: '#7c5cc4' },
    live_all:  { label: 'LIVE（すべて）',       short: 'LIVE',          color: '#cf4a55' },
    live_solo: { label: 'LIVE (solo)',         short: 'LIVE (solo)',   color: '#cf4a55' },
    live_comp: { label: 'LIVE (Comp・Guest)',  short: 'LIVE (Comp・Guest)', color: '#1ba3a8' },
    all:       { label: '全種別',              short: '全種別',         color: '#4f65c7' }
  };
  return map[scope] || map.stream;
}

const DURATION_BANDS = [
  { key: 'd_30m',  label: '〜30m',  maxSec: 30 * 60,  color: '#1ba3a8' },
  { key: 'd_1h',   label: '30m〜',  maxSec: 60 * 60,  color: '#2f9e74' },
  { key: 'd_1_5h', label: '1h〜',   maxSec: 90 * 60,  color: '#2f84cf' },
  { key: 'd_2h',   label: '1.5h〜', maxSec: 120 * 60, color: '#7c5cc4' },
  { key: 'd_3h',   label: '2h〜',   maxSec: 180 * 60, color: '#de9e2b' },
  { key: 'd_4h',   label: '3h〜',   maxSec: 240 * 60, color: '#b05ca6' },
  { key: 'd_6h',   label: '4h〜',   maxSec: 360 * 60, color: '#de7935' },
  { key: 'd_8h',   label: '6h〜',   maxSec: 480 * 60, color: '#cf4a55' },
  { key: 'd_over', label: '8h〜',   maxSec: Infinity, color: '#8f3b45' }
];

function getDurationBandKey(sec) {
  const s = Math.max(0, Number(sec) || 0);
  for (const b of DURATION_BANDS) {
    if (s <= b.maxSec) return b.key;
  }
  return 'd_over';
}

function getTimeBandKey(hour) {
  const h = Number(hour);
  if (isNaN(h)) return 'night';
  if (h >= 5 && h <= 9) return 'morning';
  if (h >= 10 && h <= 15) return 'day';
  if (h >= 16 && h <= 18) return 'evening';
  if (h >= 19 && h <= 23) return 'night';
  return 'midnight';
}

function isSingingStream(st) {
  if (!st || st.isError) return false;
  const title = String(st.title || '');
  if (/接続エラー/i.test(title)) return false;
  const tags = Array.isArray(st.tags) ? st.tags : [];
  if (/live|ライブ/i.test(tags.join(' ')) && !/歌枠/i.test(tags.join(' '))) return false;
  return tags.some(t => /歌枠|カラオケ|弾き語り/i.test(t)) || /歌枠/i.test(title);
}

function classifyEventChannel(title, type) {
  const text = `${type || ''} ${title || ''}`;
  if (/オンライン|online|特典会|ネット|配信|リモート|通話|チェキチャ/i.test(text)) {
    return 'オンライン';
  }
  return 'リアル';
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// HTMLのダブルクォート属性内（onclick="fn('...')" 等）のJSシングルクォート文字列リテラル用エスケープ
function escapeJsAttr(str) {
  const jsEscaped = String(str == null ? '' : str)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return jsEscaped
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function cleanSingleLineField(val) {
  if (val == null) return '';
  return String(val).replace(/[\r\n\u2028\u2029]+/g, ' ').trim();
}

function toHalfWidthAscii(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .normalize('NFKC')
    .replace(/[：]/g, ':')
    .replace(/[／]/g, '/')
    .replace(/[−ー―‐]/g, '-')
    .replace(/[．。](?=\d)/g, '.')
    .replace(/\u3000/g, ' ');
}

function normalizeVideoTimeHHMM(raw) {
  const s = toHalfWidthAscii(raw).trim();
  if (!s) return '';
  const m = s.match(/^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/);
  if (!m) return '';
  let hh = Number(m[1]);
  const mn = Number(m[2]);
  if (hh === 24 && mn === 0) hh = 0;
  if (!Number.isFinite(hh) || !Number.isFinite(mn) || hh < 0 || hh > 23 || mn < 0 || mn > 59) return '';
  return `${String(hh).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
}

function normalizeFormTimeInputStr(raw) {
  let s = toHalfWidthAscii(raw).trim();
  if (!s) return '';
  // 「21時30分」「21時」「9時5分」形式
  const hmJa = s.match(/^(\d{1,2})\s*時(?:\s*(\d{1,2})\s*分?)?$/);
  if (hmJa) {
    let hh = Number(hmJa[1]);
    const mn = hmJa[2] !== undefined ? Number(hmJa[2]) : 0;
    if (hh === 24 && mn === 0) hh = 0;
    if (hh >= 0 && hh <= 23 && mn >= 0 && mn <= 59) {
      return `${String(hh).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
    }
  }
  // 「21:30」「21.30」「21-30」「9:5」形式
  const hmSep = s.match(/^(\d{1,2})[:.\-](\d{1,2})(?:[:.\-]\d{1,2})?$/);
  if (hmSep) {
    let hh = Number(hmSep[1]);
    const mn = Number(hmSep[2]);
    if (hh === 24 && mn === 0) hh = 0;
    if (hh >= 0 && hh <= 23 && mn >= 0 && mn <= 59) {
      return `${String(hh).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
    }
  }
  // 「2130」「0930」「930」「21」のような数字のみ入力
  if (/^\d{1,4}$/.test(s)) {
    let hh = -1, mn = -1;
    if (s.length <= 2) {
      hh = Number(s);
      mn = 0;
    } else if (s.length === 3) {
      hh = Number(s.slice(0, 1));
      mn = Number(s.slice(1));
    } else {
      hh = Number(s.slice(0, 2));
      mn = Number(s.slice(2));
    }
    if (hh === 24 && mn === 0) hh = 0;
    if (hh >= 0 && hh <= 23 && mn >= 0 && mn <= 59) {
      return `${String(hh).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
    }
  }
  return '';
}

function parseFormDateYMD(raw, fallbackYear = null) {
  let s = toHalfWidthAscii(raw).trim();
  if (!s) return null;
  let y = 0, m = 0, d = 0;
  const fullM = s.match(/^(\d{4})\s*[\/\-.年]\s*(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})\s*日?$/);
  if (fullM) {
    y = Number(fullM[1]);
    m = Number(fullM[2]);
    d = Number(fullM[3]);
  } else if (/^\d{8}$/.test(s)) {
    y = Number(s.slice(0, 4));
    m = Number(s.slice(4, 6));
    d = Number(s.slice(6, 8));
  } else if (fallbackYear) {
    const shortM = s.match(/^(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})\s*日?$/);
    if (shortM) {
      y = Number(fallbackYear);
      m = Number(shortM[1]);
      d = Number(shortM[2]);
    } else if (/^\d{3,4}$/.test(s)) {
      y = Number(fallbackYear);
      m = s.length === 3 ? Number(s.slice(0, 1)) : Number(s.slice(0, 2));
      d = s.length === 3 ? Number(s.slice(1)) : Number(s.slice(2));
    }
  }
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  return {
    year: y,
    month: m,
    day: d,
    isoKey: `${y}-${mm}-${dd}`,
    slashStr: `${y}/${mm}/${dd}`
  };
}

function normalizeHalfWidthDecimalStr(raw) {
  let s = toHalfWidthAscii(raw).replace(/[^0-9.]/g, '');
  const dotIdx = s.indexOf('.');
  if (dotIdx >= 0) {
    s = s.slice(0, dotIdx + 1) + s.slice(dotIdx + 1).replace(/\./g, '');
  }
  return s;
}

function extractVideoTimePart(v) {
  if (!v || typeof v !== 'object') return '';
  const direct = normalizeVideoTimeHHMM(v.time);
  if (direct) return direct;
  const ds = String(v.dateStr || '').trim();
  if (ds.includes(' ')) {
    const part = normalizeVideoTimeHHMM(ds.split(/\s+/)[1]);
    if (part) return part;
  }
  const sk = String(v.sortKey || '').trim();
  if (/^\d{12}$/.test(sk)) {
    return normalizeVideoTimeHHMM(`${sk.slice(8, 10)}:${sk.slice(10, 12)}`);
  }
  return '';
}

function syncVideoDateTimeFields(v) {
  if (!v || typeof v !== 'object' || !v.year || !v.month || !v.day) return;
  const mm = String(v.month).padStart(2, '0');
  const dd = String(v.day).padStart(2, '0');
  const t = extractVideoTimePart(v);
  if (t) {
    v.time = t;
    v.dateStr = `${v.year}/${mm}/${dd} ${t}`;
    v.sortKey = `${v.year}${mm}${dd}${t.replace(':', '')}`;
  } else {
    delete v.time;
    v.dateStr = `${v.year}/${mm}/${dd}`;
    v.sortKey = `${v.year}${mm}${dd}`;
  }
}

function convertIsoTimestampToJstParts(isoStr) {
  const s = String(isoStr || '').trim();
  if (!s || !/T\d{2}:\d{2}/.test(s)) return null;
  const dt = new Date(s);
  if (isNaN(dt.getTime())) return null;
  const jstMs = dt.getTime() + 9 * 3600 * 1000;
  const jst = new Date(jstMs);
  const y = jst.getUTCFullYear();
  const m = jst.getUTCMonth() + 1;
  const d = jst.getUTCDate();
  const hh = String(jst.getUTCHours()).padStart(2, '0');
  const mn = String(jst.getUTCMinutes()).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  return {
    year: y,
    month: m,
    day: d,
    dateKey: `${y}-${mm}-${dd}`,
    dateSlash: `${y}/${mm}/${dd}`,
    timeStr: `${hh}:${mn}`
  };
}

function sanitizeLoadedDataCollections(dataObj) {
  if (!dataObj || typeof dataObj !== 'object') return dataObj;
  const seenUids = new Set();
  const ensureUniqueUid = (item, prefix) => {
    let u = cleanSingleLineField(item._uid);
    if (!u || seenUids.has(u)) {
      do {
        u = makeUid(prefix);
      } while (seenUids.has(u));
    }
    seenUids.add(u);
    item._uid = u;
  };

  const cleanFields = (item, fields) => {
    fields.forEach(f => {
      if (typeof item[f] === 'string') {
        item[f] = cleanSingleLineField(item[f]);
      }
    });
  };

  if (Array.isArray(dataObj.streams)) {
    dataObj.streams.forEach(s => {
      if (!s || typeof s !== 'object') return;
      ensureUniqueUid(s, 'st');
      cleanFields(s, ['title', 'dateStr', 'sortKey', 'collab', 'linkId', 'note', 'series', 'seriesCat', 'url']);
      if (!s.note) delete s.note;
      if (!s.linkId) delete s.linkId;
      if (!s.url) delete s.url;
      if (!s.series) delete s.series;
      if (s.seriesCat !== 'game' && s.seriesCat !== 'project') delete s.seriesCat;
      if (s.seriesExcluded) s.seriesExcluded = true;
      else delete s.seriesExcluded;
      if (Array.isArray(s.tags)) {
        s.tags = s.tags.map(cleanSingleLineField).filter(Boolean);
      }
    });
    cleanupOrphanStreamLinks(dataObj.streams);
  }
  if (!dataObj.streamSeriesMeta || typeof dataObj.streamSeriesMeta !== 'object' || Array.isArray(dataObj.streamSeriesMeta)) {
    dataObj.streamSeriesMeta = {};
  }
  const rawIv = (dataObj.ignoredVariants && typeof dataObj.ignoredVariants === 'object') ? dataObj.ignoredVariants : {};
  dataObj.ignoredVariants = {
    song: Array.isArray(rawIv.song) ? Array.from(new Set(rawIv.song.map(cleanSingleLineField).filter(Boolean))) : [],
    collab: Array.isArray(rawIv.collab) ? Array.from(new Set(rawIv.collab.map(cleanSingleLineField).filter(Boolean))) : [],
    credit: Array.isArray(rawIv.credit) ? Array.from(new Set(rawIv.credit.map(cleanSingleLineField).filter(Boolean))) : []
  };
  if (Array.isArray(dataObj.fullVideos)) {
    dataObj.fullVideos.forEach(v => {
      if (!v || typeof v !== 'object') return;
      ensureUniqueUid(v, 'fv');
      cleanFields(v, ['title', 'dateStr', 'sortKey', 'time', 'type', 'composer', 'vocal', 'collab', 'illustrator', 'movie', 'mix', 'platform', 'url', 'origUrl', 'note']);
      v.platform = normalizeVideoPlatformField(v.platform, v.url);
      if (!v.note) delete v.note;
      if (!v.origUrl) delete v.origUrl;
      syncVideoDateTimeFields(v);
    });
  }
  if (Array.isArray(dataObj.shortVideos)) {
    dataObj.shortVideos.forEach(v => {
      if (!v || typeof v !== 'object') return;
      ensureUniqueUid(v, 'sv');
      cleanFields(v, ['title', 'dateStr', 'sortKey', 'time', 'category', 'composer', 'illustrator', 'movie', 'mix', 'vocal', 'collab', 'platform', 'url', 'origUrl', 'note']);
      v.platform = normalizeVideoPlatformField(v.platform, v.url);
      if (!v.note) delete v.note;
      if (!v.origUrl) delete v.origUrl;
      syncVideoDateTimeFields(v);
    });
  }
  if (!Array.isArray(dataObj.youtubeVideos)) {
    dataObj.youtubeVideos = [];
  } else {
    const fullSongYtIds = new Map();
    const liveActionYtIds = new Set();
    (Array.isArray(dataObj.fullVideos) ? dataObj.fullVideos : []).forEach(fv => {
      if (!fv || !fv.url) return;
      const vid = extractYouTubeVideoId(fv.url);
      if (!vid) return;
      const fType = String(fv.type || '').trim();
      if (/^live\s*action$/i.test(fType)) {
        liveActionYtIds.add(vid);
        return;
      }
      fullSongYtIds.set(vid, /^original$/i.test(fType) ? 'オリジナル' : '歌ってみた');
    });

    let restoredV127AutoExclCount = 0;
    dataObj.youtubeVideos.forEach(v => {
      if (!v || typeof v !== 'object') return;
      ensureUniqueUid(v, 'yt');
      cleanFields(v, ['title', 'dateStr', 'sortKey', 'time', 'channel', 'channelId', 'kind', 'category', 'collab', 'url', 'note']);
      v.channel = normalizeYoutubeChannelName(v.channel);
      const vid = extractYouTubeVideoId(v.url || '');
      const songTabCat = vid ? (fullSongYtIds.get(vid) || '') : '';

      // v127で自動上書きされた「重複」や「/ mono palette.」「踊ってみた」「Live action」由来の誤分類をクリーンアップ
      if (!v.manualCategory) {
        if (v.category === '重複') {
          delete v.category;
        } else if ((v.category === '歌ってみた' || v.category === 'オリジナル') && !songTabCat) {
          const tStr = String(v.title || '').trim();
          const hasExplicitSongTitle = YT_COVER_SONG_TITLE_RE.test(tStr) || YT_ORIG_MV_TITLE_RE.test(tStr);
          const wasV127OverBroad = (vid && liveActionYtIds.has(vid)) || /踊ってみた/i.test(tStr) || YT_VARIETY_OR_SENTENCE_HINT_RE.test(tStr);
          if (!hasExplicitSongTitle && wasV127OverBroad) {
            delete v.category;
          }
        }
      }

      const resolved = resolveYoutubeKindAndCategory(v, songTabCat);
      v.kind = resolved.kind;
      if (resolved.category) v.category = resolved.category;
      else delete v.category;

      if (v.manualExclude) {
        // 編集画面で手動設定された除外／非除外は常に最優先で尊重する
        v.isExcluded = !!v.isExcluded;
      } else if (isYoutubeMusicTabCategory(v.category)) {
        v.isExcluded = true;
      } else {
        // 手動除外されておらず、かつ楽曲カテゴリ（オリジナル・歌ってみた）でもない動画（実写・企画・配信・ライブ映像・Teaser・Short等）は
        // v127で自動除外になっていた分も含めて非除外（表示）に復元する
        if (v.isExcluded) {
          v.isExcluded = false;
          restoredV127AutoExclCount += 1;
        } else {
          v.isExcluded = false;
        }
      }

      if (!v.manualExclude) delete v.manualExclude;
      if (!v.manualCategory) delete v.manualCategory;
      if (!v.note) delete v.note;
      if (!v.collab) delete v.collab;
      if (!v.channelId) delete v.channelId;
      if ((!v.year || !v.month || !v.day) && v.dateStr) {
        const dm = String(v.dateStr).match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
        if (dm) {
          v.year = Number(dm[1]);
          v.month = Number(dm[2]);
          v.day = Number(dm[3]);
        }
      }
      syncVideoDateTimeFields(v);
    });
    if (restoredV127AutoExclCount > 0) {
      dataObj._restoredYoutubeAutoExclCount = restoredV127AutoExclCount;
    }
  }
  if (Array.isArray(dataObj.setlist)) {
    dataObj.setlist.forEach(r => {
      if (!r || typeof r !== 'object') return;
      ensureUniqueUid(r, 'sl');
      cleanFields(r, ['title', 'streamTitle', 'dateStr', 'sortKey', 'collab', 'url', 'note']);
      if (!r.note) delete r.note;
      if (r.isNotSung) r.isNotSung = true;
      else delete r.isNotSung;
      r.type = normalizeSetlistType(cleanSingleLineField(r.type || '歌枠'));
      if (!r.streamTitle) r.streamTitle = '(無題)';
    });
  }
  if (Array.isArray(dataObj.events)) {
    dataObj.events.forEach(e => {
      if (!e || typeof e !== 'object') return;
      ensureUniqueUid(e, 'ev');
      cleanFields(e, ['title', 'dateStr', 'sortKey', 'type', 'channel', 'collab', 'note']);
      if (!e.note) delete e.note;
      if (!e.collab) delete e.collab;
    });
  }
  if (!Array.isArray(dataObj.releases)) {
    dataObj.releases = [];
  } else {
    dataObj.releases.forEach(rel => {
      if (!rel || typeof rel !== 'object') return;
      ensureUniqueUid(rel, 'rel');
      cleanFields(rel, ['title', 'dateStr', 'sortKey', 'type', 'collab', 'illustrator', 'url', 'note']);
      if (Array.isArray(rel.tracks)) {
        rel.tracks = rel.tracks
          .filter(t => t && typeof t === 'object')
          .map((t, idx) => {
            const ord = t.order !== undefined && t.order !== null && String(t.order).trim() !== ''
              ? parseTrackOrderInput(t.order) || String(t.order).trim()
              : (idx + 1);
            const rec = {
              order: ord,
              title: cleanSingleLineField(t.title)
            };
            const comp = cleanSingleLineField(t.composer);
            const col = cleanSingleLineField(t.collab);
            const cmt = cleanSingleLineField(t.comment || t.note);
            if (comp) rec.composer = comp;
            if (col) rec.collab = col;
            if (cmt) rec.comment = cmt;
            if (t.isCdOnly) rec.isCdOnly = true;
            return rec;
          })
          .filter(t => t.title !== '');
        // 1曲のみのリリースで旧作品全体のcollabのみ入っていた場合は1曲目のcollabへ引き継ぐ（複数曲アルバムは曲ごとの判定を厳守）
        if (rel.tracks.length === 1 && !rel.tracks[0].collab && rel.collab) {
          rel.tracks[0].collab = rel.collab;
        }
      } else {
        rel.tracks = [];
      }
    });
    const repairedSingles = repairCorruptedSingleReleaseTitles(dataObj);
    if (repairedSingles > 0) {
      dataObj._repairedSingleTitlesCount = repairedSingles;
    }
  }
  if (!Array.isArray(dataObj.records)) {
    dataObj.records = [];
  } else {
    dataObj.records.forEach(rec => {
      if (!rec || typeof rec !== 'object') return;
      ensureUniqueUid(rec, 'rec');
      cleanFields(rec, ['title', 'dateStr', 'sortKey', 'time', 'endDateStr', 'endTime', 'type', 'url', 'note']);
      if (rec.type && !/^record$/i.test(rec.type)) {
        if (!rec.note) {
          rec.note = rec.type;
        } else if (!rec.note.includes(rec.type)) {
          rec.note = `${rec.type} · ${rec.note}`;
        }
      }
      rec.type = 'Record';
      if (!rec.note) delete rec.note;
      if (!rec.url) delete rec.url;
      if (!rec.time) delete rec.time;
      if (!rec.endTime) delete rec.endTime;
      if (!rec.year || !rec.month || !rec.day) {
        const m = String(rec.dateStr || '').match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
        if (m) {
          rec.year = Number(m[1]);
          rec.month = Number(m[2]);
          rec.day = Number(m[3]);
        }
      }
      if (rec.year && rec.month && rec.day) {
        const mm = String(rec.month).padStart(2, '0');
        const dd = String(rec.day).padStart(2, '0');
        const tm = (rec.time && /^\d{1,2}:\d{2}$/.test(rec.time))
          ? rec.time.split(':').map(x => x.padStart(2, '0')).join(':')
          : '';
        if (tm) rec.time = tm;
        rec.dateStr = tm ? `${rec.year}/${mm}/${dd} ${tm}` : `${rec.year}/${mm}/${dd}`;
        rec.sortKey = tm ? `${rec.year}${mm}${dd}${tm.replace(':', '')}` : `${rec.year}${mm}${dd}`;
      }
      if (rec.endDateStr) {
        const em = String(rec.endDateStr).match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
        if (em) {
          rec.endYear = Number(em[1]);
          rec.endMonth = Number(em[2]);
          rec.endDay = Number(em[3]);
          const emm = String(rec.endMonth).padStart(2, '0');
          const edd = String(rec.endDay).padStart(2, '0');
          const etm = (rec.endTime && /^\d{1,2}:\d{2}$/.test(rec.endTime))
            ? rec.endTime.split(':').map(x => x.padStart(2, '0')).join(':')
            : '';
          if (etm) rec.endTime = etm;
          rec.endDateStr = `${rec.endYear}/${emm}/${edd}`;
        } else {
          delete rec.endDateStr;
          delete rec.endYear;
          delete rec.endMonth;
          delete rec.endDay;
          delete rec.endTime;
        }
      } else {
        delete rec.endYear;
        delete rec.endMonth;
        delete rec.endDay;
      }
    });
  }
  const hadExplicitNoticesArray = Array.isArray(dataObj.notices);
  if (!Array.isArray(dataObj.notices)) {
    dataObj.notices = [];
  }
  // 旧データで Record に仮登録されていたメンテナンス項目（ツイキャスメンテナンス等）を専用カテゴリ「メンテ・備考」へ自動分離
  if (!hadExplicitNoticesArray && dataObj.notices.length === 0 && Array.isArray(dataObj.records) && dataObj.records.length > 0) {
    const keptRecords = [];
    dataObj.records.forEach(rec => {
      if (rec && (rec._uid === 'rec_my2qqo7c_iqh4j' || /メンテナンス/.test(String(rec.title || '')))) {
        const migrated = { ...rec };
        migrated.type = 'メンテ';
        migrated.isExcluded = false;
        if (migrated.note === 'お知らせ') delete migrated.note;
        dataObj.notices.push(migrated);
      } else {
        keptRecords.push(rec);
      }
    });
    dataObj.records = keptRecords;
    if (dataObj.notices.length > 0 && dataObj.loadedFlags && typeof dataObj.loadedFlags === 'object') {
      dataObj.loadedFlags.notice = true;
    }
  }
  dataObj.notices.forEach(nt => {
    if (!nt || typeof nt !== 'object') return;
    ensureUniqueUid(nt, 'ntc');
    cleanFields(nt, ['title', 'dateStr', 'sortKey', 'time', 'endDateStr', 'endTime', 'type', 'url', 'note']);
    nt.type = nt.type || 'メンテ';
    if (!nt.note) delete nt.note;
    if (!nt.url) delete nt.url;
    if (!nt.time) delete nt.time;
    if (!nt.endTime) delete nt.endTime;
    if (!nt.year || !nt.month || !nt.day) {
      const m = String(nt.dateStr || '').match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
      if (m) {
        nt.year = Number(m[1]);
        nt.month = Number(m[2]);
        nt.day = Number(m[3]);
      }
    }
    if (nt.year && nt.month && nt.day) {
      const mm = String(nt.month).padStart(2, '0');
      const dd = String(nt.day).padStart(2, '0');
      const tm = (nt.time && /^\d{1,2}:\d{2}$/.test(nt.time))
        ? nt.time.split(':').map(x => x.padStart(2, '0')).join(':')
        : '';
      if (tm) nt.time = tm;
      nt.dateStr = tm ? `${nt.year}/${mm}/${dd} ${tm}` : `${nt.year}/${mm}/${dd}`;
      nt.sortKey = tm ? `${nt.year}${mm}${dd}${tm.replace(':', '')}` : `${nt.year}${mm}${dd}`;
    }
    if (nt.endDateStr) {
      const em = String(nt.endDateStr).match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
      if (em) {
        nt.endYear = Number(em[1]);
        nt.endMonth = Number(em[2]);
        nt.endDay = Number(em[3]);
        const emm = String(nt.endMonth).padStart(2, '0');
        const edd = String(nt.endDay).padStart(2, '0');
        const etm = (nt.endTime && /^\d{1,2}:\d{2}$/.test(nt.endTime))
          ? nt.endTime.split(':').map(x => x.padStart(2, '0')).join(':')
          : '';
        if (etm) nt.endTime = etm;
        nt.endDateStr = `${nt.endYear}/${emm}/${edd}`;
      } else {
        delete nt.endDateStr;
        delete nt.endYear;
        delete nt.endMonth;
        delete nt.endDay;
        delete nt.endTime;
      }
    } else if (nt.endYear && nt.endMonth && nt.endDay) {
      nt.endDateStr = `${nt.endYear}/${String(nt.endMonth).padStart(2, '0')}/${String(nt.endDay).padStart(2, '0')}`;
    } else {
      delete nt.endYear;
      delete nt.endMonth;
      delete nt.endDay;
      delete nt.endDateStr;
    }
  });

  if (!dataObj.songMeta || typeof dataObj.songMeta !== 'object' || Array.isArray(dataObj.songMeta)) {
    dataObj.songMeta = {};
  } else {
    const cleanedMeta = {};
    Object.entries(dataObj.songMeta).forEach(([rawKey, val]) => {
      const k = normalizeSongCrossKey(rawKey);
      if (!k) return;
      const origUrl = typeof val === 'string'
        ? val.trim()
        : (val && typeof val === 'object' ? String(val.origUrl || '').trim() : '');
      if (!origUrl) return;
      const titleHint = (val && typeof val === 'object' && val.title) ? cleanSingleLineField(val.title) : '';
      cleanedMeta[k] = titleHint ? { origUrl, title: titleHint } : { origUrl };
    });
    dataObj.songMeta = cleanedMeta;
  }
  [...(dataObj.fullVideos || []), ...(dataObj.shortVideos || [])].forEach(v => {
    if (!v || !v.origUrl || !v.title) return;
    const k = normalizeSongCrossKey(v.title);
    if (k && !dataObj.songMeta[k]) {
      dataObj.songMeta[k] = { origUrl: String(v.origUrl).trim(), title: cleanSingleLineField(v.title) };
    }
  });
  return dataObj;
}

function getReadableTagTextColor(hex) {
  const m = String(hex || '#9333ea').trim().match(/^#?([0-9a-fA-F]{6})/);
  if (!m) return isDarkMode() ? '#d8b4fe' : '#6b21a8';
  const raw = m[1];
  let r = parseInt(raw.slice(0, 2), 16);
  let g = parseInt(raw.slice(2, 4), 16);
  let b = parseInt(raw.slice(4, 6), 16);
  if (isDarkMode()) {
    r = Math.round(r + (255 - r) * 0.38);
    g = Math.round(g + (255 - g) * 0.38);
    b = Math.round(b + (255 - b) * 0.38);
  } else {
    r = Math.round(r * 0.82);
    g = Math.round(g * 0.82);
    b = Math.round(b * 0.82);
  }
  return `rgb(${r}, ${g}, ${b})`;
}

function renderColoredBadge(label, hexColor) {
  const baseHex = hexColor || '#7c5cc4';
  const dotCol = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(baseHex) : baseHex;
  const txtCol = getReadableTagTextColor(baseHex);
  return `<span class="inline-flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap" style="color:${txtCol};"><span class="w-2 h-2 rounded-[1.5px] shrink-0" style="background-color:${dotCol};"></span><span>${escapeHtml(label)}</span></span>`;
}

function buildFlatMonthPillsHtml(counts, totalCount, currentVal, fnName, compact = false) {
  const baseCls = compact ? 'text-[10.5px] px-1.5 py-1' : 'text-[11px] px-2 py-1';
  const activeCls = `${baseCls} font-bold text-purple-700 border-b-2 border-purple-600 cursor-pointer whitespace-nowrap`;
  const idleCls = `${baseCls} font-bold text-slate-600 hover:text-purple-700 border-b-2 border-transparent cursor-pointer whitespace-nowrap`;
  const emptyCls = `${baseCls} font-semibold text-slate-400 opacity-50 border-b-2 border-transparent cursor-pointer whitespace-nowrap`;

  let html = `<button type="button" onclick="${fnName}('all')" class="${currentVal === 'all' ? activeCls : idleCls}">全月 (${totalCount})</button>`;
  for (let m = 1; m <= 12; m++) {
    const cnt = counts[m] || 0;
    const isSel = String(currentVal) === String(m);
    const cls = isSel ? activeCls : (cnt > 0 ? idleCls : emptyCls);
    html += `<button type="button" onclick="${fnName}('${m}')" class="${cls}">${m}月</button>`;
  }
  return html;
}

function parseTrackOrderInput(raw) {
  const s = toHalfWidthAscii(raw == null ? '' : raw).trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    return n > 0 ? n : null;
  }
  return s;
}

function hasValidTrackOrder(r) {
  if (!r || r.trackOrder === undefined || r.trackOrder === null) return false;
  if (typeof r.trackOrder === 'number') return Number.isFinite(r.trackOrder) && r.trackOrder > 0;
  return String(r.trackOrder).trim() !== '';
}

function formatTrackOrderBadge(r) {
  if (!hasValidTrackOrder(r)) return '';
  const v = r.trackOrder;
  if (typeof v === 'number' || /^\d+$/.test(String(v).trim())) return `#${v}`;
  return String(v).trim();
}

function compareTrackOrderOnly(a, b) {
  const aHas = hasValidTrackOrder(a);
  const bHas = hasValidTrackOrder(b);
  if (!aHas && !bHas) return 0;
  if (aHas && !bHas) return -1;
  if (!aHas && bHas) return 1;
  const aStr = String(a.trackOrder).trim();
  const bStr = String(b.trackOrder).trim();
  const aNum = /^\d+(?:\.\d+)?$/.test(aStr) ? Number(aStr) : null;
  const bNum = /^\d+(?:\.\d+)?$/.test(bStr) ? Number(bStr) : null;
  if (aNum !== null && bNum !== null) return aNum - bNum;
  if (aNum !== null && bNum === null) return -1;
  if (aNum === null && bNum !== null) return 1;
  return aStr.localeCompare(bStr, 'ja', { numeric: true });
}

function sortSessionSetlistRows(rows) {
  const arr = (rows || []).slice();
  if (!arr.some(hasValidTrackOrder)) return arr;
  return arr.sort(compareTrackOrderOnly);
}

function compareSetlistRowsByDateAndOrder(a, b, sortOrder = 'desc') {
  const skA = String((a && a.sortKey) || '');
  const skB = String((b && b.sortKey) || '');
  const cmp = sortOrder === 'asc' ? skA.localeCompare(skB) : skB.localeCompare(skA);
  if (cmp !== 0) return cmp;
  const stCmp = String((a && a.streamTitle) || '').localeCompare(String((b && b.streamTitle) || ''), 'ja');
  if (stCmp !== 0) return stCmp;
  return compareTrackOrderOnly(a, b);
}

function formatSecondsHMS(totalSec) {
  const sec = Math.max(0, Math.round(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatHours1Dec(totalSec) {
  const h = (Math.max(0, Number(totalSec) || 0)) / 3600;
  return h.toFixed(1);
}

function getStreamSeconds(st) {
  if (st && typeof st.seconds === 'number' && !isNaN(st.seconds)) {
    return Math.max(0, Math.round(st.seconds));
  }
  return Math.max(0, Math.round((Number(st && st.hours) || 0) * 3600));
}

function showToast(msg) {
  const el = document.getElementById('toastEl');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
}

function makeUid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function splitMultiValues(str) {
  return String(str || '')
    .split(/[,、\/／\n]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

// 人物名・クレジット用（「/」「／」は別名・読み併記のため区切り文字にしない）
function splitPersonNames(str) {
  return String(str || '')
    .split(/[,、\n]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

function extractYouTubeVideoId(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  return m ? m[1] : '';
}

function extractNicoVideoNum(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  const m = s.match(/(?:nico\.ms\/|nicovideo\.jp\/watch\/)(?:sm|nm|so)?(\d+)/i);
  return m ? m[1] : '';
}

function extractNicoVideoIdWithPrefix(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  const m = s.match(/(?:nico\.ms\/|nicovideo\.jp\/watch\/)((?:sm|nm|so)?\d+)/i);
  return m ? m[1].toLowerCase() : '';
}

function getVideoThumbnailInfo(rawUrl, customThumbUrl = '') {
  const url = String(rawUrl || '').trim();
  const customThumb = String(customThumbUrl || '').trim();
  if (!url && !customThumb) return { thumbUrl: '', largeThumbUrl: '', platform: 'none', linkUrl: '' };

  const ytId = extractYouTubeVideoId(url);
  if (ytId) {
    return {
      thumbUrl: customThumb || `https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`,
      largeThumbUrl: customThumb || `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      platform: 'youtube',
      linkUrl: url
    };
  }
  const nicoNum = extractNicoVideoNum(url);
  if (nicoNum) {
    const tUrl = customThumb || `https://nicovideo.cdn.nimg.jp/thumbnails/${nicoNum}/${nicoNum}`;
    return {
      thumbUrl: tUrl,
      largeThumbUrl: tUrl,
      platform: 'niconico',
      linkUrl: url
    };
  }
  if (/^https?:\/\/(?:x\.com|twitter\.com)\//i.test(url)) {
    return { thumbUrl: customThumb, largeThumbUrl: customThumb, platform: 'x', linkUrl: url };
  }
  if (/^https?:\/\//i.test(url)) {
    return { thumbUrl: customThumb, largeThumbUrl: customThumb, platform: 'web', linkUrl: url };
  }
  return { thumbUrl: customThumb, largeThumbUrl: customThumb, platform: 'none', linkUrl: '' };
}

function renderVideoThumbHtml(rawUrl, title = '', customThumbUrl = '', thumbPos = '', recordUid = '') {
  const info = getVideoThumbnailInfo(rawUrl, customThumbUrl);
  const safeTitle = escapeHtml(title || '動画サムネイル');
  const fallbackLabelMap = {
    youtube: '▶ YouTube',
    niconico: '📺 ニコニコ',
    x: '𝕏 X動画',
    web: '🔗 リンク',
    none: 'No Image'
  };
  const fbLabel = fallbackLabelMap[info.platform] || 'No Image';
  const safeHref = escapeHtml(info.linkUrl);
  const safeTitleJs = escapeJsAttr(title || '動画サムネイル');
  const safeHrefJs = escapeJsAttr(info.linkUrl);
  const safeUidJs = escapeJsAttr(recordUid || '');

  if (!info.linkUrl && !info.thumbUrl) {
    if (recordUid) {
      return `<button type="button" onclick="event.stopPropagation(); openImageLightbox('', '${safeTitleJs}', '', '${safeUidJs}')" title="クリックでクレジットを表示" class="modal-thumb-sharp w-20 h-11 sm:w-24 sm:h-14 rounded-none bg-slate-100 hover:bg-purple-50 flex flex-col items-center justify-center text-[9px] font-bold text-slate-500 shrink-0 cursor-pointer"><span>No Image</span><span class="text-[8px] opacity-75">詳細</span></button>`;
    }
    return `<div class="modal-thumb-sharp w-20 h-11 sm:w-24 sm:h-14 rounded-none bg-slate-100 flex items-center justify-center text-[9px] font-bold text-slate-400 shrink-0 select-none">No URL</div>`;
  }

  if (!info.thumbUrl) {
    return `<button type="button" onclick="event.stopPropagation(); openImageLightbox('', '${safeTitleJs}', '${safeHrefJs}', '${safeUidJs}')" title="クリックでクレジット・詳細を表示" class="modal-thumb-sharp w-20 h-11 sm:w-24 sm:h-14 rounded-none bg-purple-50 hover:bg-purple-100 flex flex-col items-center justify-center text-[10px] font-bold text-purple-700 shrink-0 transition cursor-pointer">
      <span>${fbLabel}</span>
      <span class="text-[8px] opacity-70">詳細・開く</span>
    </button>`;
  }

  const safeSrc = escapeHtml(info.thumbUrl);
  const safeLargeJs = escapeJsAttr(info.largeThumbUrl || info.thumbUrl);
  const posStyle = thumbPos ? `object-position:${normalizeThumbPos(thumbPos)};` : '';
  return `<div class="modal-thumb-sharp relative w-20 h-11 sm:w-24 sm:h-14 rounded-none overflow-hidden bg-transparent shrink-0">
    <button type="button" onclick="event.stopPropagation(); openImageLightbox('${safeLargeJs}', '${safeTitleJs}', '${safeHrefJs}', '${safeUidJs}')" title="クリックで拡大・クレジット表示" class="group block w-full h-full rounded-none cursor-pointer">
      <img src="${safeSrc}" alt="${safeTitle}" loading="lazy" referrerpolicy="no-referrer" style="${posStyle}" class="w-full h-full rounded-none object-cover group-hover:scale-105 transition duration-200" onerror="this.parentElement.classList.add('hidden'); if(this.parentElement.nextElementSibling) this.parentElement.nextElementSibling.classList.remove('hidden');" />
    </button>
    <button type="button" onclick="event.stopPropagation(); openImageLightbox('', '${safeTitleJs}', '${safeHrefJs}', '${safeUidJs}')" class="hidden w-full h-full rounded-none flex flex-col items-center justify-center bg-purple-50 hover:bg-purple-100 text-[10px] font-bold text-purple-700 transition cursor-pointer">
      <span>${fbLabel}</span>
      <span class="text-[8px] opacity-70">詳細・開く</span>
    </button>
  </div>`;
}

function normalizeThumbPos(pos) {
  const s = String(pos || '').trim();
  const m = s.match(/^(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/);
  if (!m) return '50% 50%';
  const x = Math.max(0, Math.min(100, Number(m[1])));
  const y = Math.max(0, Math.min(100, Number(m[2])));
  return `${Math.round(x)}% ${Math.round(y)}%`;
}

function renderStreamThumbHtml(thumbPath, title = '', thumbPos = '', recordUid = '') {
  const src = String(thumbPath || '').trim();
  const safeTitle = escapeHtml(title || '配信サムネイル');
  const safeTitleJs = escapeJsAttr(title || '配信サムネイル');
  const safeUidJs = escapeJsAttr(recordUid || '');
  if (!src) {
    if (recordUid) {
      return `<button type="button" onclick="event.stopPropagation(); openImageLightbox('', '${safeTitleJs}', '', '${safeUidJs}')" title="クリックで詳細を表示" class="modal-thumb-sharp w-20 h-11 sm:w-24 sm:h-14 rounded-none bg-slate-100 hover:bg-purple-50 flex flex-col items-center justify-center text-[9px] font-bold text-slate-400 shrink-0 cursor-pointer"><span>No Image</span></button>`;
    }
    return `<div class="modal-thumb-sharp w-20 h-11 sm:w-24 sm:h-14 rounded-none bg-slate-100 flex items-center justify-center text-[9px] font-bold text-slate-400 shrink-0 select-none">No Image</div>`;
  }
  const safeSrc = escapeHtml(src);
  const safeSrcJs = escapeJsAttr(src);
  const posStyle = thumbPos ? `object-position:${normalizeThumbPos(thumbPos)};` : '';
  return `<button type="button" onclick="event.stopPropagation(); openImageLightbox('${safeSrcJs}', '${safeTitleJs}', '', '${safeUidJs}')" title="クリックで拡大・詳細表示" class="modal-thumb-sharp group relative block w-20 h-11 sm:w-24 sm:h-14 rounded-none overflow-hidden bg-transparent shrink-0 cursor-pointer">
    <img src="${safeSrc}" alt="${safeTitle}" loading="lazy" style="${posStyle}" class="w-full h-full rounded-none object-cover group-hover:scale-105 transition duration-200" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
    <div class="hidden w-full h-full flex items-center justify-center bg-slate-100 text-[9px] font-bold text-slate-400">No Image</div>
  </button>`;
}

function formatSecondsJaHM(totalSec) {
  const totalMin = Math.max(0, Math.round((Number(totalSec) || 0) / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${m}分`;
  return `${h}時間${String(m).padStart(2, '0')}分`;
}

function renderOneChorusBadge(isOneChorus, labelText = 'ワンコーラス') {
  if (!isOneChorus) return '';
  return `<span class="inline-flex items-center px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-medium sl-onechorus-tag whitespace-nowrap shrink-0">${escapeHtml(labelText)}</span>`;
}

function renderNotSungBadge(isNotSung, labelText = '未歌唱') {
  if (!isNotSung) return '';
  return `<span class="inline-flex items-center px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-semibold sl-notsung-tag whitespace-nowrap shrink-0" title="未歌唱（歌唱回数・楽曲リスト集計対象外）">${escapeHtml(labelText)}</span>`;
}

function formatSetlistTrackCountLabel(rows) {
  const arr = Array.isArray(rows) ? rows : [];
  if (!arr.length) return '0曲';
  const nonSessionExcl = arr.filter(r => !isSetlistRowSessionExcluded(r));
  const notSungCnt = nonSessionExcl.filter(r => isSetlistRowNotSung(r)).length;
  if (notSungCnt > 0) {
    const sungCnt = nonSessionExcl.length - notSungCnt;
    return `${sungCnt}曲（全${arr.length}曲）`;
  }
  return `${arr.length}曲`;
}

function renderCollabPartnerBadge(collabStr) {
  const s = String(collabStr || '').trim();
  if (!s) return '';
  return `<span class="inline-flex items-center px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag whitespace-nowrap" title="コラボ: ${escapeHtml(s)}">コラボ: ${escapeHtml(s)}</span>`;
}

// 配信サマリーとResult画像で100%同一の期間日数（現時点までの全暦日数）を算出
function computeUnifiedPeriodSpan(yearVal, endMonthVal = 12) {
  const isAll = yearVal === 'all';
  const parsedYears = (!isAll && typeof parseYearSpecList === 'function')
    ? parseYearSpecList(yearVal)
    : (!isAll && Number(yearVal) ? [Number(yearVal)] : []);
  const isMulti = !isAll && parsedYears.length > 1;
  const endM = (isAll || isMulti) ? 12 : Math.max(1, Math.min(12, Number(endMonthVal) || 12));

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const todayUtc = Date.UTC(todayYear, now.getMonth(), now.getDate());

  const fmtKey = (utc) => {
    const d = new Date(utc);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  };

  const computeSingleYearSeg = (targetYear, mLimit) => {
    const sUtc = Date.UTC(targetYear, 0, 1);
    const periodEndUtc = Date.UTC(targetYear, mLimit, 0);
    const yearTotalDays = ((targetYear % 4 === 0 && targetYear % 100 !== 0) || targetYear % 400 === 0) ? 366 : 365;
    if (targetYear < todayYear || (targetYear === todayYear && mLimit < todayMonth)) {
      const eUtc = periodEndUtc;
      const days = Math.max(1, Math.floor((eUtc - sUtc) / 86400000) + 1);
      return { startUtc: sUtc, endUtc: eUtc, spanDays: days, activeMonthsDiv: mLimit, barDiv: mLimit };
    }
    let eUtc;
    if (targetYear === todayYear) {
      eUtc = Math.min(todayUtc, periodEndUtc);
    } else {
      let maxFutureUtc = sUtc;
      [...(appData.streams || []), ...(appData.fullVideos || []), ...(appData.shortVideos || []), ...(appData.setlist || []), ...(appData.events || [])].forEach(x => {
        if (x && x.year === targetYear && x.month && x.month <= mLimit) {
          const t = Date.UTC(targetYear, x.month - 1, x.day || 1);
          if (t > maxFutureUtc) maxFutureUtc = t;
        }
      });
      eUtc = Math.min(maxFutureUtc, periodEndUtc);
    }
    if (eUtc < sUtc) eUtc = sUtc;
    const days = Math.max(1, Math.floor((eUtc - sUtc) / 86400000) + 1);
    const mDiv = Math.max(0.1, 12 * (days / yearTotalDays));
    const bDiv = targetYear === todayYear ? Math.max(1, Math.min(mLimit, todayMonth)) : mLimit;
    return { startUtc: sUtc, endUtc: eUtc, spanDays: days, activeMonthsDiv: mDiv, barDiv: bDiv };
  };

  if (!isAll && parsedYears.length === 1) {
    const targetYear = parsedYears[0];
    const seg = computeSingleYearSeg(targetYear, endM);
    const spanLabel = endM === 12 ? `${targetYear}年` : `1〜${endM}月`;
    return {
      startUtc: seg.startUtc,
      endUtc: seg.endUtc,
      segments: [{ startUtc: seg.startUtc, endUtc: seg.endUtc }],
      rangeStart: fmtKey(seg.startUtc),
      rangeEnd: fmtKey(seg.endUtc),
      spanDays: seg.spanDays,
      activeMonthsDiv: seg.activeMonthsDiv,
      barDiv: seg.barDiv,
      spanLabel
    };
  }

  if (isMulti) {
    const segs = parsedYears.map(y => computeSingleYearSeg(y, 12));
    const totalDays = segs.reduce((a, s) => a + s.spanDays, 0);
    const totalMonths = segs.reduce((a, s) => a + s.activeMonthsDiv, 0);
    const firstStart = segs[0].startUtc;
    const lastEnd = segs[segs.length - 1].endUtc;
    const spanLabel = typeof formatYearSpecLabel === 'function' ? formatYearSpecLabel(parsedYears, true) : `${parsedYears.join('・')}年`;
    return {
      startUtc: firstStart,
      endUtc: lastEnd,
      segments: segs.map(s => ({ startUtc: s.startUtc, endUtc: s.endUtc })),
      rangeStart: fmtKey(firstStart),
      rangeEnd: fmtKey(lastEnd),
      spanDays: Math.max(1, totalDays),
      activeMonthsDiv: Math.max(0.1, totalMonths),
      barDiv: 12,
      spanLabel
    };
  }

  // 全期間（all）：最古データ日 〜 今日（現時点）までの全暦日数
  const allItems = [
    ...(appData.streams || []),
    ...(appData.fullVideos || []),
    ...(appData.shortVideos || []),
    ...(appData.setlist || []),
    ...(appData.events || [])
  ];
  let minUtc = Infinity;
  const ySet = new Set();
  allItems.forEach(x => {
    if (!x || !x.year || !x.month) return;
    if (x.year >= MIN_VISUAL_YEAR) ySet.add(x.year);
    const t = Date.UTC(x.year, x.month - 1, x.day || 1);
    if (t <= todayUtc && t < minUtc) minUtc = t;
  });
  const startUtc = minUtc !== Infinity ? minUtc : todayUtc;
  const endUtc = Math.max(startUtc, todayUtc);
  const yrCnt = Math.max(1, ySet.size);
  const spanLabel = `全${yrCnt}年間`;
  const spanDays = Math.max(1, Math.floor((endUtc - startUtc) / 86400000) + 1);
  const activeMonthsDiv = Math.max(1, spanDays / (365.2425 / 12));
  return {
    startUtc,
    endUtc,
    segments: [{ startUtc, endUtc }],
    rangeStart: fmtKey(startUtc),
    rangeEnd: fmtKey(endUtc),
    spanDays,
    activeMonthsDiv,
    barDiv: 12,
    spanLabel
  };
}

function getStreamCollabPartners(s) {
  if (!s) return [];
  const res = [];
  splitPersonNames(s.collab || '').forEach(raw => {
    const n = raw.trim();
    if (!n || /^(-|－)$/.test(n)) return;
    if (/^(雪見|yukimi|ゆきみ)$/i.test(n)) return;
    if (!res.includes(n)) res.push(n);
  });
  return res;
}

function getVideoCollabPartners(v) {
  if (!v) return [];
  const res = [];
  [v.collab, v.vocal].forEach(src => {
    splitPersonNames(src || '').forEach(raw => {
      const n = raw.trim();
      if (!n || /^(-|－)$/.test(n)) return;
      if (/^(雪見|yukimi|ゆきみ)$/i.test(n)) return;
      if (!res.includes(n)) res.push(n);
    });
  });
  return res;
}

function getVideoVocalNames(v) {
  const res = ['雪見'];
  if (!v) return res;
  [v.vocal, v.collab].forEach(src => {
    splitPersonNames(src || '').forEach(raw => {
      const n = raw.trim();
      if (!n || /^(-|－)$/.test(n)) return;
      if (/^(雪見|yukimi|ゆきみ)$/i.test(n)) return;
      if (!res.includes(n)) res.push(n);
    });
  });
  return res;
}

function ensureYukimiInVocalStr(rawStr) {
  const res = ['雪見'];
  splitPersonNames(rawStr || '').forEach(raw => {
    const n = raw.trim();
    if (!n || /^(-|－)$/.test(n)) return;
    if (/^(雪見|yukimi|ゆきみ)$/i.test(n)) return;
    if (!res.includes(n)) res.push(n);
  });
  return res.join(', ');
}

// 1枠しか属していない孤立linkIdを自動整理
function cleanupOrphanStreamLinks(streamsArr) {
  const arr = Array.isArray(streamsArr) ? streamsArr : ((typeof appData !== 'undefined' && appData && appData.streams) || []);
  const counts = {};
  arr.forEach(s => {
    if (s && s.linkId) {
      counts[s.linkId] = (counts[s.linkId] || 0) + 1;
    }
  });
  arr.forEach(s => {
    if (s && s.linkId && (counts[s.linkId] || 0) < 2) {
      delete s.linkId;
    }
  });
}

// 指定した配信（または_uid）とリンクされた全配信枠を時系列順（sortKey昇順）で返す
function getLinkedStreamGroup(streamOrUid) {
  const streams = (typeof appData !== 'undefined' && appData && Array.isArray(appData.streams)) ? appData.streams : [];
  const target = typeof streamOrUid === 'string'
    ? streams.find(x => x && x._uid === streamOrUid)
    : streamOrUid;
  if (!target) return [];
  const lid = String(target.linkId || '').trim();
  if (!lid) return [target];
  const group = streams.filter(x => x && x.linkId === lid);
  if (group.length < 2) return [target];
  return group.slice().sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
}

function renderStreamLinkBadge(stream, showTotal = true) {
  if (!stream || !stream.linkId) return '';
  const grp = getLinkedStreamGroup(stream);
  if (grp.length < 2) return '';
  const totSec = grp.reduce((acc, s) => acc + getStreamSeconds(s), 0);
  const idx = grp.findIndex(x => x._uid === stream._uid);
  const partStr = idx >= 0 ? `${idx + 1}/${grp.length}枠` : `${grp.length}枠連結`;
  const text = showTotal ? `🔗 ${partStr} (計${formatSecondsHMS(totSec)})` : `🔗 ${partStr}`;
  const tip = grp.map((x, i) => `[${i + 1}] ${x.dateStr} ${x.title} (${formatSecondsHMS(getStreamSeconds(x))}${x.isError ? '・回数除外' : ''})`).join('\n');
  return `<span class="inline-flex items-center px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium stream-link-tag whitespace-nowrap shrink-0" title="${escapeHtml(tip)}">${escapeHtml(text)}</span>`;
}

// 表記ゆれ候補除外用の署名生成＆判定ヘルパー
function ensureIgnoredVariantsStore() {
  if (typeof appData === 'undefined' || !appData) return { song: [], collab: [], credit: [] };
  if (!appData.ignoredVariants || typeof appData.ignoredVariants !== 'object') {
    appData.ignoredVariants = { song: [], collab: [], credit: [] };
  }
  if (!Array.isArray(appData.ignoredVariants.song)) appData.ignoredVariants.song = [];
  if (!Array.isArray(appData.ignoredVariants.collab)) appData.ignoredVariants.collab = [];
  if (!Array.isArray(appData.ignoredVariants.credit)) appData.ignoredVariants.credit = [];
  return appData.ignoredVariants;
}

function makeVariantIgnoreSignature(tokensArr) {
  return Array.from(new Set((tokensArr || []).map(s => cleanSingleLineField(s)).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, 'ja'))
    .join('||');
}

function isVariantGroupIgnored(subMode, sig) {
  if (!sig) return false;
  const store = ensureIgnoredVariantsStore();
  const list = subMode === 'song' ? store.song : (subMode === 'credit' ? store.credit : store.collab);
  return list.includes(sig);
}

function isSongVariantPairIgnored(rawTitle, canonicalTitle) {
  const a = cleanSingleLineField(rawTitle);
  const b = cleanSingleLineField(canonicalTitle);
  if (!a || !b || a === b) return false;
  const store = ensureIgnoredVariantsStore();
  const sigPlain = makeVariantIgnoreSignature([a, b]);
  const sigMv = makeVariantIgnoreSignature([a, `MV:${b}`]);
  const sigShort = makeVariantIgnoreSignature([a, `Short:${b}`]);
  if (store.song.includes(sigPlain) || store.song.includes(sigMv) || store.song.includes(sigShort)) return true;
  // 3件以上のグループ除外に含まれている場合もカバー
  return store.song.some(savedSig => {
    const parts = savedSig.split('||');
    return parts.includes(a) && (parts.includes(b) || parts.includes(`MV:${b}`) || parts.includes(`Short:${b}`));
  });
}

// -------------------------------------------------------------------------
// 配信（歌枠・カラオケ等）と Setlist の自動紐づけヘルパー（日付インデックスによる高速照合）
// -------------------------------------------------------------------------
let _streamSetlistDateIdxCache = null;
let _streamSetlistDateIdxScheduled = false;

function normalizeStreamSetlistMatchTitle(raw) {
  return cleanSingleLineField(raw)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\u3000!！?？「」『』【】()（）\[\]・.,、。~〜ー\-_…'"\x60\/／]+/g, '');
}

function isSingingCandidateStream(st) {
  if (!st || st.isError) return false;
  const title = String(st.title || '');
  if (/接続エラー/i.test(title)) return false;
  const tags = Array.isArray(st.tags) ? st.tags : [];
  if (tags.some(t => /歌枠|カラオケ|弾き語り/i.test(t))) return true;
  if (/live|ライブ/i.test(tags.join(' '))) return false;
  return /歌枠|カラオケ|弾き語り/i.test(title);
}

function getStreamSetlistDateIndex() {
  if (_streamSetlistDateIdxCache) return _streamSetlistDateIdxCache;
  const slByDate = {};
  const setlists = (typeof appData !== 'undefined' && appData && Array.isArray(appData.setlist)) ? appData.setlist : [];
  setlists.forEach(r => {
    if (!r || isSetlistRowSessionExcluded(r)) return;
    const tp = normalizeSetlistType(r.type);
    // LIVE系セトリはEvent側に紐づくため配信歌枠の紐づけ対象から除外
    if (/live|ライブ/i.test(tp)) return;
    const d = String(r.dateStr || '').split(' ')[0];
    if (!d) return;
    if (!slByDate[d]) slByDate[d] = [];
    slByDate[d].push(r);
  });

  const streamsByDate = {};
  const streams = (typeof appData !== 'undefined' && appData && Array.isArray(appData.streams)) ? appData.streams : [];
  streams.forEach(s => {
    if (!s) return;
    const d = String(s.dateStr || '').split(' ')[0];
    if (!d) return;
    if (!streamsByDate[d]) streamsByDate[d] = [];
    streamsByDate[d].push(s);
  });

  _streamSetlistDateIdxCache = { slByDate, streamsByDate };
  if (!_streamSetlistDateIdxScheduled && typeof requestAnimationFrame === 'function') {
    _streamSetlistDateIdxScheduled = true;
    requestAnimationFrame(() => {
      _streamSetlistDateIdxCache = null;
      _streamSetlistDateIdxScheduled = false;
    });
  }
  return _streamSetlistDateIdxCache;
}

function getStreamLinkedSetlist(streamObj) {
  if (!streamObj) return [];
  const sDate = String(streamObj.dateStr || '').split(' ')[0];
  if (!sDate) return [];
  const idx = getStreamSetlistDateIndex();
  const sameDaySl = idx.slByDate[sDate];
  if (!sameDaySl || !sameDaySl.length) return [];

  const sameDayStreams = idx.streamsByDate[sDate] || [streamObj];
  const sNorm = normalizeStreamSetlistMatchTitle(streamObj.title);

  // 1. タイトル完全一致（正規化後）を最優先
  if (sNorm) {
    const exactRows = sameDaySl.filter(r => normalizeStreamSetlistMatchTitle(r.streamTitle) === sNorm);
    if (exactRows.length > 0) {
      if (streamObj.isError) {
        const validHasSameTitle = sameDayStreams.some(other =>
          other && other._uid !== streamObj._uid && !other.isError &&
          normalizeStreamSetlistMatchTitle(other.title) === sNorm
        );
        if (validHasSameTitle) return [];
      }
      return exactRows;
    }
  }

  if (streamObj.isError) return [];

  // 他枠にタイトル完全一致で既に割り当て済みのセトリ行を除外
  const otherStreamNorms = new Set(
    sameDayStreams
      .filter(other => other && other._uid !== streamObj._uid && !other.isError)
      .map(other => normalizeStreamSetlistMatchTitle(other.title))
      .filter(Boolean)
  );
  const unclaimedSl = sameDaySl.filter(r => {
    const rn = normalizeStreamSetlistMatchTitle(r.streamTitle);
    return !rn || !otherStreamNorms.has(rn);
  });
  if (!unclaimedSl.length) return [];

  // 2. 部分タイトル一致（4文字以上）
  if (sNorm.length >= 4) {
    const partialRows = unclaimedSl.filter(r => {
      const rn = normalizeStreamSetlistMatchTitle(r.streamTitle);
      return rn.length >= 4 && (sNorm.includes(rn) || rn.includes(sNorm));
    });
    if (partialRows.length > 0) return partialRows;
  }

  // 3. 同日の歌枠系配信へのフォールバック（雑談・ゲーム等の非歌枠には誤紐づけしない）
  if (!isSingingCandidateStream(streamObj)) return [];

  const unlinkedSingingStreams = sameDayStreams.filter(other => {
    if (!other || !isSingingCandidateStream(other)) return false;
    const on = normalizeStreamSetlistMatchTitle(other.title);
    const hasOwnExact = on && sameDaySl.some(r => normalizeStreamSetlistMatchTitle(r.streamTitle) === on);
    return !hasOwnExact;
  });

  if (unlinkedSingingStreams.length === 1 && unlinkedSingingStreams[0]._uid === streamObj._uid) {
    return unclaimedSl;
  }
  return [];
}

function getStreamGroupLinkedSetlist(streamOrUid) {
  const grp = getLinkedStreamGroup(streamOrUid);
  if (!grp.length) return [];
  const seen = new Set();
  const out = [];
  grp.forEach(s => {
    getStreamLinkedSetlist(s).forEach(r => {
      const key = r._uid || `${r.dateStr}_${r.streamTitle}_${r.title}_${r.trackOrder || ''}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(r);
      }
    });
  });
  return out;
}

function buildLinkedSetlistSectionsHtml(songs, fallbackTitle = 'Setlist') {
  if (!Array.isArray(songs) || !songs.length) return '';
  const grouped = {};
  songs.forEach(r => {
    const stTitle = cleanSingleLineField(r.streamTitle || fallbackTitle || 'Setlist') || 'Setlist';
    if (!grouped[stTitle]) grouped[stTitle] = [];
    grouped[stTitle].push(r);
  });
  const sections = Object.entries(grouped);
  return `<div class="space-y-4">
    ${sections.map(([stTitle, rawRows]) => {
      const rows = sortSessionSetlistRows(rawRows);
      const dateDisp = cleanSingleLineField(rows[0] && rows[0].dateStr);
      return `<div>
        <div class="flex items-center justify-between gap-2 pb-1.5 mb-1 sec-divider-b">
          <span class="text-xs font-bold text-purple-700 truncate">${escapeHtml(stTitle)}${sections.length > 1 && dateDisp ? ` (${escapeHtml(dateDisp)})` : ''}</span>
          <span class="text-[11px] font-mono font-bold text-slate-400 shrink-0">${escapeHtml(formatSetlistTrackCountLabel(rows))}</span>
        </div>
        <div class="divide-y divide-slate-100">
          ${rows.map(r => {
            const notSung = isSetlistRowNotSung(r);
            return `
            <div class="flex items-center justify-between gap-3 py-1.5 px-1 text-xs hover:bg-purple-50/40 ${notSung ? 'opacity-80' : ''}">
              <div class="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
                ${hasValidTrackOrder(r) ? `<span class="min-w-[28px] shrink-0 font-mono text-[11px] font-bold ${notSung ? 'text-slate-400' : 'text-purple-600'} text-right">${escapeHtml(formatTrackOrderBadge(r))}</span>` : ''}
                <span class="${notSung ? 'font-semibold text-slate-500' : 'font-bold text-slate-800'} detail-title-clamp min-w-0">${escapeHtml(cleanSingleLineField(r.title))}</span>
                ${renderNotSungBadge(notSung)}
                ${renderOneChorusBadge(r.isOneChorus)}
                ${renderCollabPartnerBadge(r.collab)}
              </div>
              ${renderColoredBadge(normalizeSetlistType(r.type), getSetlistTypeColor(r.type))}
            </div>`;
          }).join('')}
        </div>
      </div>`;
    }).join('')}
  </div>`;
}

function openStreamSetlistModal(streamUid) {
  const streams = (typeof appData !== 'undefined' && appData && Array.isArray(appData.streams)) ? appData.streams : [];
  const s = streams.find(x => x && x._uid === streamUid);
  if (!s) return;
  let songs = getStreamLinkedSetlist(s);
  if (!songs.length && s.linkId) {
    songs = getStreamGroupLinkedSetlist(s);
  }
  const sDate = String(s.dateStr || '').split(' ')[0];
  const cleanTitle = cleanSingleLineField(s.title) || '歌枠';
  const html = songs.length
    ? buildLinkedSetlistSectionsHtml(songs, cleanTitle)
    : '<div class="py-8 text-center text-slate-400">該当するSetlistデータがありません</div>';
  if (typeof openDetailModal === 'function') {
    openDetailModal(`${sDate} ${cleanTitle} Setlist`, formatSetlistTrackCountLabel(songs), html);
  }
}

// -------------------------------------------------------------------------
// リリース（正方形ジャケット描画 ＆ 収録曲⇔楽曲名クロスリンク用ヘルパー）
// -------------------------------------------------------------------------
const FIXED_RELEASE_TYPE_COLORS = {
  'Album': '#b05ca6',
  'Full Album': '#b05ca6',
  'Mini Album': '#7c5cc4',
  'EP': '#4f65c7',
  'Single': '#2f84cf',
  'Digital': '#1ba3a8',
  'Digital Single': '#1ba3a8',
  'Compilation': '#de7935',
  'Blu-ray / DVD': '#2b877c',
  'Other': '#64748b'
};

function getReleaseTypeColor(type) {
  const k = String(type || 'Album').trim();
  if (!k) return '#b05ca6';
  const norm = normalizeColorLookupKey(k);
  for (const [key, val] of Object.entries(FIXED_RELEASE_TYPE_COLORS)) {
    if (normalizeColorLookupKey(key) === norm) return val;
  }
  if (/album|アルバム/i.test(k)) return '#b05ca6';
  if (/ep/i.test(k)) return '#4f65c7';
  if (/single|シングル/i.test(k)) return '#2f84cf';
  if (/digital|配信/i.test(k)) return '#1ba3a8';
  if (/comp|コンピ|参加/i.test(k)) return '#de7935';
  return hashColor(k);
}

function normalizeSongCrossKey(rawTitle) {
  const orig = String(rawTitle || '').normalize('NFKC').trim();
  if (!orig) return '';
  let s = orig.toLowerCase();
  s = s.replace(/[（(][^）)]*(?:cover|solo|collab|original|live|short|mv|ver\.?|version|arrange|inst|歌ってみた|カバー|オリジナル)[^）)]*[）)]/gi, '');
  s = s.replace(/【[^】]*(?:歌ってみた|カバー|オリジナル|short|mv)[^】]*】/gi, '');
  s = s.replace(/#\s*shorts?\b/gi, '');
  s = s.replace(/\bshorts?\b/gi, '');
  s = s.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
  s = s.replace(/[\s\u3000\r\n!！?？「」『』【】()（）\[\]・.,、。~〜ー\-_…'"\x60\/／♪♫♬♩☆★♡♥❤]+/g, '');
  return s || orig.toLowerCase().replace(/[\s\u3000]+/g, '');
}

function formatReleaseTrackOrderLabel(ord, fallbackIdx = 0) {
  if (ord === null || ord === undefined || String(ord).trim() === '') {
    return fallbackIdx > 0 ? `Tr.${String(fallbackIdx).padStart(2, '0')}` : '';
  }
  const s = String(ord).trim().normalize('NFKC');
  if (/^\d+$/.test(s)) return `Tr.${s.padStart(2, '0')}`;
  return s;
}

function getReleaseEffectiveTracks(rel) {
  if (!rel) return [];
  if (Array.isArray(rel.tracks) && rel.tracks.length > 0) {
    return rel.tracks
      .map((t, idx) => ({
        order: (t && t.order !== undefined && t.order !== null && String(t.order).trim() !== '') ? t.order : (idx + 1),
        title: cleanSingleLineField(t && t.title),
        collab: cleanSingleLineField(t && t.collab),
        composer: cleanSingleLineField(t && t.composer),
        comment: cleanSingleLineField(t && (t.comment || t.note)),
        isCdOnly: !!(t && t.isCdOnly),
        isImplicit: false
      }))
      .filter(t => t.title !== '');
  }
  // Single 等で収録曲行が未入力の場合はリリースタイトル自体を1曲目（デジタル）として自動認識
  if (rel.title && /single|シングル|digital|配信/i.test(String(rel.type || ''))) {
    return [{
      order: 1,
      title: cleanSingleLineField(rel.title),
      collab: cleanSingleLineField(rel.collab || ''),
      composer: '',
      comment: '',
      isCdOnly: false,
      isImplicit: true
    }];
  }
  return [];
}

function renderReleaseTrackEditionBadge(isCdOnly, showDigitalBadge = false) {
  if (isCdOnly) {
    return `<span class="inline-flex items-center gap-1 pl-1.5 pr-2 py-0.5 text-[9px] leading-tight font-bold rel-cdonly-tag whitespace-nowrap shrink-0" title="CD限定収録（デジタル未配信）"><svg class="w-2.5 h-2.5 shrink-0 opacity-85" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6"/></svg><span>CD限定</span></span>`;
  }
  if (showDigitalBadge) {
    return `<span class="inline-flex items-center px-2 py-0.5 text-[9px] leading-tight font-bold rel-digital-tag whitespace-nowrap shrink-0" title="デジタル配信あり">デジタル</span>`;
  }
  return '';
}

function getReleaseCollabPartners(rel) {
  if (!rel) return [];
  const set = new Set();
  // アルバム等のコラボ判定は曲ごと（各収録曲の t.collab）のみで判定する
  getReleaseEffectiveTracks(rel).forEach(t => {
    splitPersonNames(t.collab || '').forEach(n => {
      const c = cleanSingleLineField(n);
      if (c && !/^(-|－)$/.test(c) && !/^(雪見|yukimi|ゆきみ)$/i.test(c)) set.add(c);
    });
  });
  return Array.from(set);
}

let _songLinkedReleasesMapCache = null;
let _songLinkedReleasesScheduled = false;

function getSongLinkedReleasesMap() {
  if (_songLinkedReleasesMapCache) return _songLinkedReleasesMapCache;
  const map = {};
  const releases = (typeof appData !== 'undefined' && appData && Array.isArray(appData.releases)) ? appData.releases : [];
  releases.forEach(rel => {
    if (!rel) return;
    const tracks = getReleaseEffectiveTracks(rel);
    tracks.forEach((tr, idx) => {
      const k = normalizeSongCrossKey(tr.title);
      if (!k) return;
      if (!map[k]) map[k] = [];
      const existing = map[k].find(x => x.release._uid === rel._uid);
      const ordLbl = formatReleaseTrackOrderLabel(tr.order, idx + 1);
      if (existing) {
        if (ordLbl && !existing.orderLabels.includes(ordLbl)) existing.orderLabels.push(ordLbl);
        if (tr.comment && !existing.trackComments.includes(tr.comment)) existing.trackComments.push(tr.comment);
        if (tr.isCdOnly) existing.hasCdOnly = true;
        else existing.hasDigital = true;
      } else {
        map[k].push({
          release: rel,
          track: tr,
          orderLabels: ordLbl ? [ordLbl] : [],
          trackComments: tr.comment ? [tr.comment] : [],
          hasCdOnly: !!tr.isCdOnly,
          hasDigital: !tr.isCdOnly
        });
      }
    });
  });
  Object.values(map).forEach(arr => {
    arr.sort((a, b) => String(b.release.sortKey || '').localeCompare(String(a.release.sortKey || '')));
  });
  _songLinkedReleasesMapCache = map;
  if (!_songLinkedReleasesScheduled && typeof requestAnimationFrame === 'function') {
    _songLinkedReleasesScheduled = true;
    requestAnimationFrame(() => {
      _songLinkedReleasesMapCache = null;
      _songLinkedReleasesScheduled = false;
    });
  }
  return map;
}

function getLinkedReleasesForSongTitle(rawSongTitle) {
  const k = normalizeSongCrossKey(rawSongTitle);
  if (!k) return [];
  const map = getSongLinkedReleasesMap();
  return map[k] || [];
}

function renderReleaseThumbHtml(thumbPath, title = '', thumbPos = '', recordUid = '', sizeCls = 'w-14 h-14 sm:w-16 sm:h-16', linkUrl = '') {
  const src = String(thumbPath || '').trim();
  const safeTitle = escapeHtml(title || 'ジャケット画像');
  const safeTitleJs = escapeJsAttr(title || 'ジャケット画像');
  const safeUidJs = escapeJsAttr(recordUid || '');
  const safeLinkJs = escapeJsAttr(linkUrl || '');
  if (!src) {
    if (recordUid) {
      return `<button type="button" onclick="event.stopPropagation(); openImageLightbox('', '${safeTitleJs}', '${safeLinkJs}', '${safeUidJs}')" title="クリックでリリース詳細を表示" class="modal-thumb-sharp ${sizeCls} aspect-square rounded-none bg-fuchsia-50/80 hover:bg-fuchsia-100/80 flex flex-col items-center justify-center text-[9px] font-bold text-fuchsia-700 shrink-0 cursor-pointer"><span>RELEASE</span></button>`;
    }
    return `<div class="modal-thumb-sharp ${sizeCls} aspect-square rounded-none bg-fuchsia-50/60 flex items-center justify-center text-[9px] font-bold text-fuchsia-600 shrink-0 select-none">RELEASE</div>`;
  }
  const safeSrc = escapeHtml(src);
  const safeSrcJs = escapeJsAttr(src);
  const posStyle = thumbPos ? `object-position:${normalizeThumbPos(thumbPos)};` : '';
  return `<button type="button" onclick="event.stopPropagation(); openImageLightbox('${safeSrcJs}', '${safeTitleJs}', '${safeLinkJs}', '${safeUidJs}')" title="クリックでジャケット拡大・収録曲表示" class="modal-thumb-sharp group relative block ${sizeCls} aspect-square rounded-none overflow-hidden bg-transparent shrink-0 cursor-pointer">
    <img src="${safeSrc}" alt="${safeTitle}" loading="lazy" style="${posStyle}" class="w-full h-full rounded-none object-cover group-hover:scale-105 transition duration-200" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
    <div class="hidden w-full h-full flex items-center justify-center bg-fuchsia-50/80 text-[9px] font-bold text-fuchsia-700">RELEASE</div>
  </button>`;
}

function renderCalModalReleaseThumbHtml(thumbPath, title = '', thumbPos = '', recordUid = '', linkUrl = '') {
  const src = String(thumbPath || '').trim();
  const safeTitle = escapeHtml(title || 'ジャケット画像');
  const safeTitleJs = escapeJsAttr(title || 'ジャケット画像');
  const safeUidJs = escapeJsAttr(recordUid || '');
  const safeLinkJs = escapeJsAttr(linkUrl || '');
  if (!src) return '';
  const safeSrc = escapeHtml(src);
  const safeSrcJs = escapeJsAttr(src);
  const posStyle = thumbPos ? `object-position:${normalizeThumbPos(thumbPos)};` : '';
  return `<button type="button" onclick="event.stopPropagation(); openImageLightbox('${safeSrcJs}', '${safeTitleJs}', '${safeLinkJs}', '${safeUidJs}')" title="クリックでジャケット拡大・収録曲表示" class="modal-thumb-sharp group relative flex items-center justify-center w-20 h-11 sm:w-24 sm:h-14 rounded-none overflow-hidden bg-slate-900/5 dark:bg-black/35 shrink-0 cursor-pointer">
    <span class="h-full aspect-square overflow-hidden block shrink-0">
      <img src="${safeSrc}" alt="${safeTitle}" loading="lazy" style="${posStyle}" class="w-full h-full rounded-none object-cover group-hover:scale-105 transition duration-200" onerror="this.closest('button').style.display='none';" />
    </span>
  </button>`;
}

function renderModalTwoLineDateTimeHtml(rawDateStr) {
  const str = String(rawDateStr || '').trim();
  if (!str) return '-';
  const spIdx = str.indexOf(' ');
  if (spIdx === -1) return escapeHtml(str);
  const datePart = str.slice(0, spIdx).trim();
  const timePart = str.slice(spIdx + 1).trim();
  if (!timePart) return escapeHtml(datePart);
  return `<div class="leading-tight">${escapeHtml(datePart)}</div><div class="text-[10.5px] text-slate-400 leading-tight mt-0.5">${escapeHtml(timePart)}</div>`;
}

function getContrastBadgeFgColor(hex) {
  const m = String(hex || '').trim().match(/^#?([0-9a-fA-F]{6})/);
  if (!m) return '#ffffff';
  const raw = m[1];
  const toLin = c => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const r = toLin(parseInt(raw.slice(0, 2), 16));
  const g = toLin(parseInt(raw.slice(2, 4), 16));
  const b = toLin(parseInt(raw.slice(4, 6), 16));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.58 ? '#0f172a' : '#ffffff';
}

function formatRecordDateRangeDisplay(rec) {
  if (!rec) return '';
  const startBase = String(rec.dateStr || '').trim();
  const hasEndDay = !!(rec.endYear && rec.endMonth && rec.endDay);
  const endDayStr = hasEndDay
    ? `${rec.endYear}/${String(rec.endMonth).padStart(2, '0')}/${String(rec.endDay).padStart(2, '0')}`
    : '';
  const startDayOnly = startBase.split(' ')[0];
  const endTime = String(rec.endTime || '').trim();
  if (endDayStr && endDayStr !== startDayOnly) {
    return `${startBase} → ${endDayStr}${endTime ? ` ${endTime}` : ''}`;
  }
  if (endTime) {
    return `${startBase} → ${endTime}`;
  }
  return startBase;
}

function getEventCollabPartners(ev) {
  if (!ev || !ev.collab) return [];
  return Array.from(new Set(
    splitPersonNames(ev.collab)
      .map(n => cleanSingleLineField(n))
      .filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n))
  ));
}

function getSongOrigUrl(rawTitleOrKey) {
  if (typeof appData === 'undefined' || !appData) return '';
  const k = normalizeSongCrossKey(rawTitleOrKey);
  if (!k) return '';
  const sm = appData.songMeta;
  if (sm && typeof sm === 'object' && sm[k]) {
    const u = typeof sm[k] === 'string' ? sm[k].trim() : String(sm[k].origUrl || '').trim();
    if (u) return u;
  }
  const fHit = (appData.fullVideos || []).find(v => v && v.origUrl && normalizeSongCrossKey(v.title) === k);
  if (fHit && fHit.origUrl) return String(fHit.origUrl).trim();
  const sHit = (appData.shortVideos || []).find(v => v && v.origUrl && normalizeSongCrossKey(v.title) === k);
  if (sHit && sHit.origUrl) return String(sHit.origUrl).trim();
  return '';
}

function setSongOrigUrl(rawTitle, rawUrl) {
  if (typeof appData === 'undefined' || !appData) return false;
  const k = normalizeSongCrossKey(rawTitle);
  if (!k) return false;
  if (!appData.songMeta || typeof appData.songMeta !== 'object' || Array.isArray(appData.songMeta)) {
    appData.songMeta = {};
  }
  const cleanU = String(rawUrl || '').trim();
  const cleanT = cleanSingleLineField(rawTitle);
  const prevU = getSongOrigUrl(k);
  if (!cleanU) {
    delete appData.songMeta[k];
    (appData.fullVideos || []).forEach(v => { if (v && normalizeSongCrossKey(v.title) === k) delete v.origUrl; });
    (appData.shortVideos || []).forEach(v => { if (v && normalizeSongCrossKey(v.title) === k) delete v.origUrl; });
    return prevU !== '';
  }
  appData.songMeta[k] = cleanT ? { origUrl: cleanU, title: cleanT } : { origUrl: cleanU };
  return prevU !== cleanU;
}

function migrateSongMetaKey(oldTitle, newTitle) {
  if (typeof appData === 'undefined' || !appData || !appData.songMeta) return;
  const oldK = normalizeSongCrossKey(oldTitle);
  const newK = normalizeSongCrossKey(newTitle);
  if (!oldK || !newK || oldK === newK) return;
  if (appData.songMeta[oldK]) {
    if (!appData.songMeta[newK]) {
      const u = typeof appData.songMeta[oldK] === 'string' ? appData.songMeta[oldK] : (appData.songMeta[oldK].origUrl || '');
      if (u) appData.songMeta[newK] = { origUrl: u, title: cleanSingleLineField(newTitle) };
    }
    delete appData.songMeta[oldK];
  }
}

// -------------------------------------------------------------------------
// Youtube タブ（3チャンネル＋外部出演チャンネル共通定義＆カラー）
// -------------------------------------------------------------------------
const YOUTUBE_PRESET_CHANNELS = [
  {
    key: '雪見サブ',
    label: '雪見サブ',
    handle: '@yukimi_sub',
    channelId: '',
    url: 'https://www.youtube.com/@yukimi_sub',
    color: '#7c5cc4'
  },
  {
    key: 'モノパレ',
    label: 'モノパレ',
    handle: '',
    channelId: 'UCqKNjHiBE4TBmZzn07XmzBQ',
    url: 'https://www.youtube.com/channel/UCqKNjHiBE4TBmZzn07XmzBQ',
    color: '#cf4a55'
  },
  {
    key: 'モノパレサブ',
    label: 'モノパレサブ',
    handle: '@ものぱれのさぶ',
    channelId: '',
    url: 'https://www.youtube.com/@%E3%82%82%E3%81%AE%E3%81%B1%E3%82%8C%E3%81%AE%E3%81%95%E3%81%B6',
    color: '#de7935'
  }
];

const FIXED_YOUTUBE_CHANNEL_COLORS = {
  '雪見サブ': '#7c5cc4',
  'モノパレ': '#cf4a55',
  'モノパレサブ': '#de7935',
  '外部出演': '#2f84cf'
};

function repairCorruptedSingleReleaseTitles(dataObj) {
  if (!dataObj || !Array.isArray(dataObj.releases)) return 0;
  const isSingleLikeType = tp => /^(single|シングル|digital|digital\s*single|配信|配信シングル)$/i.test(String(tp || '').trim());

  // 1) 1曲収録のSingleで同一の rel.title が複数作品に重複しているケース（表記ゆれ一括統一バグの痕跡）を検出
  const singleTitleCounts = {};
  dataObj.releases.forEach(rel => {
    if (!rel || !isSingleLikeType(rel.type)) return;
    if (!Array.isArray(rel.tracks) || rel.tracks.length !== 1) return;
    const rt = cleanSingleLineField(rel.title);
    if (rt) singleTitleCounts[rt] = (singleTitleCounts[rt] || 0) + 1;
  });

  // 2) 他曲の曲名リスト（単一Singleでも別曲名に上書きされていた場合の判定用）
  const knownOtherSongKeys = new Set();
  (Array.isArray(dataObj.setlist) ? dataObj.setlist : []).forEach(r => {
    if (!r || r.isNotSung) return;
    const k = normalizeSongCrossKey(r.title);
    if (k) knownOtherSongKeys.add(k);
  });
  (Array.isArray(dataObj.fullVideos) ? dataObj.fullVideos : []).forEach(v => {
    const k = normalizeSongCrossKey(v && v.title);
    if (k) knownOtherSongKeys.add(k);
  });
  dataObj.releases.forEach(rel => {
    if (!rel || !Array.isArray(rel.tracks)) return;
    rel.tracks.forEach(tr => {
      const k = normalizeSongCrossKey(tr && tr.title);
      if (k) knownOtherSongKeys.add(k);
    });
  });

  let repaired = 0;
  dataObj.releases.forEach(rel => {
    if (!rel || !isSingleLikeType(rel.type)) return;
    if (!Array.isArray(rel.tracks) || rel.tracks.length !== 1) return;
    const rt = cleanSingleLineField(rel.title);
    const tt = cleanSingleLineField(rel.tracks[0] && rel.tracks[0].title);
    if (!tt || rt === tt) return;

    // 「1st Single『曲名』」のように作品タイトル内に1曲目名が含まれている正当な表記はそのまま保持
    const normRt = rt.normalize('NFKC').toLowerCase();
    const normTt = tt.normalize('NFKC').toLowerCase();
    const crossRt = normalizeSongCrossKey(rt);
    const crossTt = normalizeSongCrossKey(tt);
    if ((normTt && normRt.includes(normTt)) || (crossTt && crossRt.includes(crossTt))) {
      return;
    }

    const isDuplicatedAcrossSingles = (singleTitleCounts[rt] || 0) >= 2;
    const isOverwrittenWithAnotherSong = crossRt && crossRt !== crossTt && knownOtherSongKeys.has(crossRt);
    if (isDuplicatedAcrossSingles || isOverwrittenWithAnotherSong) {
      rel.title = tt;
      repaired += 1;
    }
  });
  return repaired;
}

const FIXED_YOUTUBE_KIND_COLORS = {
  '動画': '#4f65c7',
  'Teaser': '#de9e2b',
  'Short': '#b05ca6',
  '実写動画': '#2f9e74',
  'ライブ映像': '#cf4a55',
  '配信': '#1ba3a8',
  'オリジナル': '#64748b',
  '歌ってみた': '#64748b'
};

const YT_TEASER_TITLE_RE = /(?:\bteaser\b|ティザー|ティーザー|\bxfd\b|クロスフェード|cross\s*fade|\btrailer\b|トレーラー|トレイラー|全曲試聴|試聴動画|視聴動画|告知pv|告知映像|情報解禁|(?:tv|15秒|30秒|アルバム|シングル)cm|cm映像|spot映像)/i;
const YT_LIVE_ACTION_TITLE_RE = /(?:【[^】]*実写[^】]*】|実写動画|実写企画|オフショット|メイキング|\bvlog\b)/i;
const YT_LIVE_MOVIE_TITLE_RE = /(?:【[^】]*(?:live|ライブ)映像[^】]*】|(?:live|ライブ)映像|\blive\s*movie\b)/i;
const YT_NON_SONG_GUARD_RE = /(?:歌枠|生放送|生配信|ラジオ|実写|ドッキリ|罰ゲーム|縛り|耐久|カラオケ|ゲーム|質問|雑談|切り抜き|同時視聴|解説|メイキング|目隠し|やってみた|踊ってみた)/i;
const YT_VARIETY_OR_SENTENCE_HINT_RE = /(?:実写|企画|ドッキリ|検証|罰ゲーム|密着|裏側|メイキング|オフショット|質問|雑談|旅行|料理|選手権|決定戦|ルーティン|抜き打ち|開封|紹介|重大発表|お知らせ|報告|今後について|最後の動画|卒業|切り抜き|名場面|傑作選|総集編|生放送|生配信|記念配信|突破配信|ラジオ|歌枠|[。！？!?]|ｗｗ)/i;
const YT_COVER_SONG_TITLE_RE = /(?:歌ってみた|歌わせていただきました|(?:|[【(\[／/\s])cover(?:|[】)\]\s.・!！])|【\s*カバー\s*】|カバー曲|【\s*合唱\s*】)/i;
const YT_ORIG_MV_TITLE_RE = /(?:【\s*mv\s*】|\[mv\]|\(mv\)|\bmusic\s*video\b|【\s*オリジナル(?:曲|楽曲)?\s*】|\boriginal\s*song\b)/i;
const YT_STREAM_TITLE_RE = /(?:生放送|生配信|配信アーカイブ|公式ラジオ)/i;

function normalizeYoutubeChannelName(rawCh) {
  const s = cleanSingleLineField(rawCh || '');
  if (!s) return '雪見サブ';
  const low = s.toLowerCase().replace(/\s+/g, '');
  if (low === '@yukimi_sub' || low === 'yukimi_sub' || /雪見.*サブ/.test(s)) return '雪見サブ';
  if (low === '@ものぱれのさぶ' || /ものぱれのさぶ|モノパレサブ|monopale.*sub/i.test(s)) return 'モノパレサブ';
  if (low === 'monopalette.' || low === 'monopalette' || low === 'ものぱれ' || low === 'モノパレ') return 'モノパレ';
  return s;
}

function isPresetYoutubeChannel(ch) {
  const norm = normalizeYoutubeChannelName(ch);
  return YOUTUBE_PRESET_CHANNELS.some(c => c.key === norm);
}

function getYoutubeChannelColor(ch) {
  const norm = normalizeYoutubeChannelName(ch);
  if (FIXED_YOUTUBE_CHANNEL_COLORS[norm]) return FIXED_YOUTUBE_CHANNEL_COLORS[norm];
  return '#2f84cf';
}

function normalizeYoutubeMajorCategory(rawCat) {
  const s = cleanSingleLineField(rawCat || '');
  if (!s) return '';
  const low = s.toLowerCase();
  if (low === 'short' || low === 'shorts' || low === 'ショート') return 'Short';
  if (low === 'teaser' || low === 'ティザー' || low === 'xfd' || low === 'クロスフェード') return 'Teaser';
  if (low === '実写' || low === '実写動画' || low === 'バラエティ') return '実写動画';
  if (low === 'ライブ映像' || low === 'live映像' || low === 'live') return 'ライブ映像';
  if (low === '配信' || low === '生放送' || low === 'アーカイブ' || low === 'ラジオ' || low === 'stream') return '配信';
  if (low === 'オリジナル' || low === 'オリジナル曲' || low === 'original' || low === 'mv') return 'オリジナル';
  if (low === '歌ってみた' || low === 'cover' || low === 'カバー') return '歌ってみた';
  return '';
}

function isYoutubeMusicTabCategory(cat) {
  return cat === 'オリジナル' || cat === '歌ってみた';
}

function normalizeYoutubeVideoKind(rawKind, rawUrl = '', rawTitle = '', rawCategory = '') {
  const k = String(rawKind || '').trim().toLowerCase();
  const c = normalizeYoutubeMajorCategory(rawCategory || rawKind);
  const u = String(rawUrl || '').trim().toLowerCase();
  const t = String(rawTitle || '').trim();
  if (k === 'short' || k === 'shorts' || c === 'Short' || u.includes('/shorts/') || /#shorts?\b/i.test(t)) {
    return 'Short';
  }
  if (k === 'teaser' || c === 'Teaser' || YT_TEASER_TITLE_RE.test(t)) {
    return 'Teaser';
  }
  return '動画';
}

function resolveYoutubeKindAndCategory(v, songTabCatHint = '') {
  const rawKindStr = String((v && v.kind) || '').trim();
  const rawCatNorm = normalizeYoutubeMajorCategory(v && v.category) || normalizeYoutubeMajorCategory(rawKindStr);
  const url = String((v && v.url) || '').trim();
  const uLow = url.toLowerCase();
  const title = String((v && v.title) || '').trim();
  const isPreCh = isPresetYoutubeChannel(v && v.channel);

  if (v && v.manualCategory && rawCatNorm) {
    const mKind = rawCatNorm === 'Short' ? 'Short' : (rawCatNorm === 'Teaser' ? 'Teaser' : '動画');
    return { kind: mKind, category: rawCatNorm };
  }
  if (v && v.manualCategory && !rawCatNorm) {
    const mKind = /^teaser$/i.test(rawKindStr) ? 'Teaser' : (/^shorts?$/i.test(rawKindStr) ? 'Short' : '動画');
    return { kind: mKind, category: mKind === '動画' ? '' : mKind };
  }

  // 1. Short
  if (/^shorts?$/i.test(rawKindStr) || rawCatNorm === 'Short' || uLow.includes('/shorts/') || /#shorts?\b/i.test(title)) {
    return { kind: 'Short', category: 'Short' };
  }

  // 2. Teaser
  if (/^teaser$/i.test(rawKindStr) || rawCatNorm === 'Teaser' || YT_TEASER_TITLE_RE.test(title)) {
    return { kind: 'Teaser', category: 'Teaser' };
  }

  // 3. 実写動画 / ライブ映像
  if (rawCatNorm === '実写動画' || YT_LIVE_ACTION_TITLE_RE.test(title)) {
    return { kind: '動画', category: '実写動画' };
  }
  if (rawCatNorm === 'ライブ映像' || YT_LIVE_MOVIE_TITLE_RE.test(title)) {
    return { kind: '動画', category: 'ライブ映像' };
  }

  // 4. オリジナル / 歌ってみた（明確な楽曲動画のみ初期除外候補とし、それ以外は手動除外に委ねる）
  if (rawCatNorm === '歌ってみた' || rawCatNorm === 'オリジナル') {
    return { kind: '動画', category: rawCatNorm };
  }
  if (isPreCh) {
    if (songTabCatHint) {
      return { kind: '動画', category: songTabCatHint };
    }
    const wasStreamTab = /^(配信|live|stream|アーカイブ)$/i.test(rawKindStr) || rawCatNorm === '配信';
    if (!wasStreamTab && !YT_NON_SONG_GUARD_RE.test(title)) {
      if (YT_COVER_SONG_TITLE_RE.test(title)) {
        return { kind: '動画', category: '歌ってみた' };
      }
      if (YT_ORIG_MV_TITLE_RE.test(title)) {
        return { kind: '動画', category: 'オリジナル' };
      }
    }
  }

  // 5. 配信アーカイブ / 通常動画
  if (rawCatNorm === '配信' || /^(配信|live|stream|アーカイブ)$/i.test(rawKindStr) || YT_STREAM_TITLE_RE.test(title)) {
    return { kind: '動画', category: '配信' };
  }

  return { kind: '動画', category: '' };
}

function getYoutubeDisplayBadgeLabel(v) {
  if (!v) return '動画';
  if (v.kind === 'Short') return 'Short';
  if (v.kind === 'Teaser') return 'Teaser';
  if (v.category && v.category !== 'Short' && v.category !== 'Teaser') {
    return v.category;
  }
  return '動画';
}

function getYoutubeKindColor(kindOrCat) {
  const s = String(kindOrCat || '').trim();
  if (FIXED_YOUTUBE_KIND_COLORS[s]) return FIXED_YOUTUBE_KIND_COLORS[s];
  const norm = normalizeYoutubeVideoKind(s);
  return FIXED_YOUTUBE_KIND_COLORS[norm] || '#4f65c7';
}

// -------------------------------------------------------------------------
// 投稿媒体名の表記ゆれ自動統合（Youtube / YouTube → YouTube、ニコニコ動画 → ニコニコ 等）
// ＆ セットリスト記録有無・Youtube外部共演抽出ヘルパー
// -------------------------------------------------------------------------
const FIXED_VIDEO_PLATFORM_COLORS = {
  'YouTube': '#cf4a55',
  'TikTok': '#1ba3a8',
  'Instagram': '#b05ca6',
  'ニコニコ': '#4f65c7',
  'X': '#475569',
  'bilibili': '#2f84cf'
};

const STANDARD_VIDEO_PLATFORM_ORDER = ['YouTube', 'TikTok', 'Instagram', 'ニコニコ', 'X', 'bilibili'];

function normalizeVideoPlatformName(rawPlat) {
  const s = cleanSingleLineField(rawPlat || '');
  if (!s) return '';
  const low = s.toLowerCase().replace(/\s+/g, '');
  if (low === 'youtube' || low === 'yt' || low === 'ようつべ' || low === 'ユーチューブ') return 'YouTube';
  if (low === 'tiktok' || low === 'ティックトック') return 'TikTok';
  if (low === 'instagram' || low === 'ig' || low === 'insta' || low === 'インスタ' || low === 'インスタグラム') return 'Instagram';
  if (low === 'ニコニコ動画' || low === 'ニコニコ' || low === 'ニコ動' || low === 'niconico' || low === 'nicovideo') return 'ニコニコ';
  if (low === 'x' || low === 'twitter' || low === 'x(twitter)' || low === 'ツイッター') return 'X';
  if (low === 'bilibili' || low === 'ビリビリ' || low === 'ビリビリ動画') return 'bilibili';
  return s;
}

function inferVideoPlatformFromUrl(rawUrl) {
  const u = String(rawUrl || '').trim().toLowerCase();
  if (!u) return 'YouTube';
  if (u.includes('nicovideo.jp') || u.includes('nico.ms')) return 'ニコニコ';
  if (u.includes('tiktok.com')) return 'TikTok';
  if (u.includes('instagram.com')) return 'Instagram';
  if (u.includes('x.com/') || u.includes('twitter.com/')) return 'X';
  if (u.includes('bilibili.com')) return 'bilibili';
  return 'YouTube';
}

function extractNormalizedVideoPlatforms(v) {
  if (!v) return ['YouTube'];
  const rawTokens = splitMultiValues(v.platform || '');
  const uniq = [];
  rawTokens.forEach(tok => {
    const norm = normalizeVideoPlatformName(tok);
    if (norm && !/^(-|－)$/.test(norm) && !uniq.includes(norm)) {
      uniq.push(norm);
    }
  });
  if (!uniq.length) {
    uniq.push(inferVideoPlatformFromUrl(v.url || ''));
  }
  uniq.sort((a, b) => {
    const ia = STANDARD_VIDEO_PLATFORM_ORDER.indexOf(a);
    const ib = STANDARD_VIDEO_PLATFORM_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'ja');
  });
  return uniq;
}

function normalizeVideoPlatformField(rawStr, fallbackUrl = '') {
  const list = extractNormalizedVideoPlatforms({ platform: rawStr, url: fallbackUrl });
  return list.join(', ');
}

function getVideoPlatformColor(plat) {
  const norm = normalizeVideoPlatformName(plat) || 'YouTube';
  return FIXED_VIDEO_PLATFORM_COLORS[norm] || hashColor(norm);
}

function isSetlistRecordedYear(yearNum) {
  const y = Number(yearNum);
  if (!Number.isFinite(y)) return false;
  const arr = (typeof appData !== 'undefined' && appData && Array.isArray(appData.setlist)) ? appData.setlist : [];
  return arr.some(r => r && Number(r.year) === y);
}

function getYoutubeCollabPartners(v) {
  if (!v || !v.collab) return [];
  const res = [];
  splitPersonNames(v.collab).forEach(raw => {
    const c = cleanSingleLineField(raw);
    if (!c || /^(-|－)$/.test(c)) return;
    if (/^(雪見|yukimi|ゆきみ)$/i.test(c)) return;
    if (!res.includes(c)) res.push(c);
  });
  return res;
}

// -------------------------------------------------------------------------
// 同月時点（1〜N月）フェア比較 ＆ Record（出来事・達成記録）共通ヘルパー
// -------------------------------------------------------------------------
function detectLatestRecordedMonthForYear(yearNum) {
  const y = Number(yearNum);
  if (!Number.isFinite(y)) return 12;
  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const todayUtc = Date.UTC(todayYear, now.getMonth(), now.getDate());

  let maxPastOrTodayM = 0;
  let maxAnyM = 0;
  const cols = [
    appData.streams,
    appData.fullVideos,
    appData.shortVideos,
    appData.setlist,
    appData.events,
    appData.releases,
    appData.youtubeVideos,
    appData.records
  ];
  cols.forEach(arr => {
    (Array.isArray(arr) ? arr : []).forEach(it => {
      if (!it || Number(it.year) !== y || it.isExcluded || it.isError || it.isNotSung) return;
      const m = Number(it.month) || 0;
      if (m < 1 || m > 12) return;
      if (m > maxAnyM) maxAnyM = m;
      if (y === todayYear) {
        const itemUtc = Date.UTC(y, m - 1, Number(it.day) || 1);
        if (itemUtc <= todayUtc && m > maxPastOrTodayM) maxPastOrTodayM = m;
      } else if (m > maxPastOrTodayM) {
        maxPastOrTodayM = m;
      }
    });
  });

  if (y === todayYear) {
    if (maxPastOrTodayM > 0) return Math.min(12, Math.max(maxPastOrTodayM, todayMonth));
    return todayMonth;
  }
  return maxAnyM > 0 ? maxAnyM : 12;
}

function getFairCompareReferenceYear(contextTab = null) {
  const tab = contextTab || (typeof activeTab !== 'undefined' ? activeTab : 'overview');
  const avail = typeof getAvailableYears === 'function' ? getAvailableYears() : [new Date().getFullYear()];
  if (tab === 'archive') {
    const selA = document.getElementById('cmpYearA');
    const yA = Number(selA && selA.value);
    if (Number.isFinite(yA) && yA >= MIN_VISUAL_YEAR) return yA;
  }
  if (typeof isSingleYearSelected === 'function' && isSingleYearSelected()) {
    const selYs = getSelectedYearsList();
    if (selYs && selYs.length) return selYs[0];
  }
  if (typeof isAllYearsSelected === 'function' && !isAllYearsSelected() && typeof getSelectedYearsList === 'function') {
    const selYs = getSelectedYearsList();
    if (selYs && selYs.length) return selYs[selYs.length - 1];
  }
  return avail[0] || new Date().getFullYear();
}

function resolveFairCompareAutoMonth(refYear) {
  const y = Number(refYear) || new Date().getFullYear();
  const latestM = detectLatestRecordedMonthForYear(y);
  if (latestM >= 1 && latestM < 12) {
    return { month: latestM, isAutoInProgress: true, refYear: y };
  }
  const now = new Date();
  if (y === now.getFullYear() && (now.getMonth() + 1) < 12) {
    return { month: now.getMonth() + 1, isAutoInProgress: true, refYear: y };
  }
  return { month: 6, isAutoInProgress: false, refYear: y };
}

function getEffectiveFairCompareCutoffMonth(contextTab = null) {
  if (typeof fairCompareEnabled === 'undefined' || !fairCompareEnabled) return null;
  const manualM = Number(typeof fairCompareMonth !== 'undefined' ? fairCompareMonth : 0);
  if (manualM >= 1 && manualM <= 11) return manualM;
  const refY = getFairCompareReferenceYear(contextTab);
  return resolveFairCompareAutoMonth(refY).month;
}

function formatFairCompareSpanBadge(cutoffM) {
  const m = Number(cutoffM);
  if (!m || m >= 12) return '';
  return m === 1 ? '1月時点' : `1〜${m}月時点`;
}

function syncFairCompareControlsUI() {
  const on = typeof fairCompareEnabled !== 'undefined' && !!fairCompareEnabled;
  const curVal = String(typeof fairCompareMonth !== 'undefined' ? (Number(fairCompareMonth) || 0) : 0);

  [
    ['arcFairCmpBtn', 'arcFairCmpMonthSelect', 'archive'],
    ['ovFairCmpBtn', 'ovFairCmpMonthSelect', 'overview']
  ].forEach(([btnId, selId, ctxTab]) => {
    const btn = document.getElementById(btnId);
    const sel = document.getElementById(selId);
    const refY = getFairCompareReferenceYear(ctxTab);
    const autoInfo = resolveFairCompareAutoMonth(refY);
    const effM = on ? getEffectiveFairCompareCutoffMonth(ctxTab) : null;

    if (btn) {
      btn.className = on ? 'fair-cmp-btn-on' : 'fair-cmp-btn-off';
      const iconSvg = `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/></svg>`;
      btn.innerHTML = `${iconSvg}<span>同月時点${on && effM ? `: ${effM === 1 ? '1月' : `1〜${effM}月`}` : ': OFF'}</span>`;
    }

    if (sel) {
      sel.classList.toggle('hidden', !on);
      const autoLabel = autoInfo.isAutoInProgress
        ? `自動（${autoInfo.refYear}年最新: ${autoInfo.month === 1 ? '1月' : `1〜${autoInfo.month}月`}）`
        : '自動（上半期: 1〜6月）';
      const optsHtml = [
        `<option value="0">${escapeHtml(autoLabel)}</option>`,
        ...Array.from({ length: 11 }, (_, idx) => {
          const m = idx + 1;
          const lbl = m === 1 ? '1月のみ' : `1〜${m}月`;
          return `<option value="${m}">${lbl}</option>`;
        })
      ].join('');
      if (sel.innerHTML !== optsHtml) {
        sel.innerHTML = optsHtml;
      }
      sel.value = (Number(curVal) >= 1 && Number(curVal) <= 11) ? curVal : '0';
    }
  });
}

function toggleFairCompareMode() {
  fairCompareEnabled = !fairCompareEnabled;
  syncFairCompareControlsUI();
  if (typeof activeTab !== 'undefined') {
    if (activeTab === 'archive' && typeof renderArchiveSection === 'function') renderArchiveSection();
    else if (activeTab === 'overview' && typeof renderOverviewSection === 'function') renderOverviewSection();
  }
  const effM = getEffectiveFairCompareCutoffMonth();
  showToast(fairCompareEnabled
    ? `同月時点フェア比較（${formatFairCompareSpanBadge(effM)}）をONにしました`
    : '同月時点フェア比較をOFF（通年比較）にしました');
}

function setFairCompareMonth(val) {
  const n = Number(val);
  fairCompareMonth = (Number.isFinite(n) && n >= 1 && n <= 11) ? Math.floor(n) : 0;
  fairCompareEnabled = true;
  syncFairCompareControlsUI();
  if (typeof activeTab !== 'undefined') {
    if (activeTab === 'archive' && typeof renderArchiveSection === 'function') renderArchiveSection();
    else if (activeTab === 'overview' && typeof renderOverviewSection === 'function') renderOverviewSection();
  }
  const effM = getEffectiveFairCompareCutoffMonth();
  showToast(`比較期間を「${formatFairCompareSpanBadge(effM)}」に揃えました`);
}

function getYearRecordMilestones(yearsPool, cutoffM = null) {
  const yrs = Array.isArray(yearsPool) ? yearsPool.map(Number) : [Number(yearsPool)];
  const ySet = new Set(yrs.filter(Number.isFinite));
  const cap = Number(cutoffM);
  const hasCap = Number.isFinite(cap) && cap >= 1 && cap <= 11;
  return (Array.isArray(appData.records) ? appData.records : [])
    .filter(rec => {
      if (!rec || rec.isExcluded) return false;
      if (ySet.size > 0 && !ySet.has(Number(rec.year))) return false;
      if (hasCap && (Number(rec.month) || 1) > cap) return false;
      return true;
    })
    .slice()
    .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
}

function openRecordDetailByUid(recUid) {
  const rec = (Array.isArray(appData.records) ? appData.records : []).find(x => x && x._uid === recUid);
  if (!rec) return;
  if (typeof openDirectRecordDetail === 'function') {
    openDirectRecordDetail('record', rec);
  }
}

function getNoticeTypeColor(tp) {
  const s = String(tp || '').trim();
  if (/障害|不具合|緊急/.test(s)) return '#e11d48';
  if (/休止|休み/.test(s)) return '#0284c7';
  if (/予定/.test(s)) return '#0d9488';
  if (/お知らせ/.test(s)) return '#6366f1';
  return '#64748b';
}

function resolveStreamArchiveUrl(streamOrUid) {
  const st = typeof streamOrUid === 'string'
    ? (appData && Array.isArray(appData.streams) ? appData.streams : []).find(x => x && x._uid === streamOrUid)
    : streamOrUid;
  if (!st) return '';
  const direct = String(st.url || '').trim();
  if (direct) return direct;
  if (st.linkId && typeof getLinkedStreamGroup === 'function') {
    const grp = getLinkedStreamGroup(st);
    const withUrl = grp.find(x => x && String(x.url || '').trim());
    if (withUrl) return String(withUrl.url).trim();
  }
  return '';
}

function getStreamArchiveOpenLabel(urlStr) {
  const u = String(urlStr || '').toLowerCase();
  if (u.includes('twitcasting.tv')) return 'ツイキャスを開く ↗';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'YouTubeを開く ↗';
  if (u.includes('nicovideo.jp') || u.includes('nico.ms')) return 'ニコ生を開く ↗';
  if (u.includes('x.com') || u.includes('twitter.com')) return 'スペースを開く ↗';
  return '配信を開く ↗';
}
