// =========================================================================
// 16. TAB 7: 自動連携カレンダー（通常・コンパクト共通7分類カラー＆タグバッジ ＋ 基本/詳細2段階フィルター）
// =========================================================================
function isAutoCalMobileViewport() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia) return window.matchMedia('(max-width: 767px)').matches;
  return window.innerWidth < 768;
}
let autoCalViewMode = 'month'; // 'month' | 'year'
let autoCalCompactMode = isAutoCalMobileViewport(); // true: 1行コンパクト表示, false: 通常表示(サムネ切替可)
let autoCalCompactModeManual = false;
let autoCalYear = new Date().getFullYear();
let autoCalMonth = new Date().getMonth() + 1;
let autoCalFilterOpen = false;
let autoCalFineFilterOpen = false;
let autoCalThumbPanelOpen = false;
let autoCalThumbFineOpen = false;
let autoCalFullscreen = false;
let autoCalFsToolsOpen = false;
let autoCalHolidays = {};
let autoCalHolidaysLoaded = false;

// 通常・コンパクト共通の7基本分類（雑談＝エメラルド、ゲーム＝シアン、歌枠＝アンバー、企画＝ピンク、Full＝パープル、Short＝ブルー、イベント＝ローズ）
const AUTO_CAL_BASE_CATS = [
  { key: 'chat',    label: '雑談',     badge: '雑談',    color: '#059669', darkColor: '#10b981', badgeBgDark: '#059669', badgeFgLight: '#ffffff', badgeFgDark: '#ffffff', lightBg: '#ecfdf5', darkBg: 'rgba(16, 185, 129, 0.18)' },
  { key: 'game',    label: 'ゲーム',   badge: 'ゲーム',  color: '#0891b2', darkColor: '#06b6d4', badgeBgDark: '#0891b2', badgeFgLight: '#ffffff', badgeFgDark: '#ffffff', lightBg: '#ecfeff', darkBg: 'rgba(6, 182, 212, 0.18)' },
  { key: 'singing', label: '歌枠',     badge: '歌枠',    color: '#eb8f07', darkColor: '#f59e0b', badgeBgDark: '#eb8f07', badgeFgLight: '#ffffff', badgeFgDark: '#ffffff', metaColorLight: '#b45309', metaColorDark: '#fcd34d', lightBg: '#fffbeb', darkBg: 'rgba(245, 158, 11, 0.18)' },
  { key: 'project', label: '企画',     badge: '企画',    color: '#db2777', darkColor: '#ec4899', badgeBgDark: '#db2777', badgeFgLight: '#ffffff', badgeFgDark: '#ffffff', lightBg: '#fdf2f8', darkBg: 'rgba(236, 72, 153, 0.18)' },
  { key: 'event',   label: 'イベント', badge: 'Live',    color: '#e11d48', lightBg: '#fff0f3', darkBg: 'rgba(244, 63, 94, 0.20)' },
  { key: 'full',    label: 'Full',     badge: 'Full',    color: '#7c3aed', lightBg: '#f4f0ff', darkBg: 'rgba(139, 92, 246, 0.20)' },
  { key: 'short',   label: 'Short',    badge: 'Short',   color: '#2563eb', lightBg: '#ecf3ff', darkBg: 'rgba(59, 130, 246, 0.20)' },
  { key: 'release', label: 'Release',  badge: 'Release', color: '#c026d3', lightBg: '#fdf4ff', darkBg: 'rgba(192, 38, 211, 0.20)' },
  { key: 'youtube', label: 'Youtube',  badge: 'Youtube', color: '#1e293b', darkColor: '#e2e8f0', badgeFgLight: '#ffffff', badgeFgDark: '#0f172a', metaColorLight: '#334155', metaColorDark: '#e2e8f0', lightBg: '#f1f5f9', darkBg: 'rgba(226, 232, 240, 0.15)' },
  { key: 'record',  label: 'Record',   badge: 'Record',  color: '#b45309', darkColor: '#facc15', badgeFgLight: '#ffffff', badgeFgDark: '#1e1b2e', metaColorLight: '#92400e', metaColorDark: '#fef08a', lightBg: '#fefce8', darkBg: 'rgba(250, 204, 21, 0.16)' },
  { key: 'notice',  label: 'メンテ・備考', badge: 'メンテ', color: '#64748b', darkColor: '#94a3b8', badgeFgLight: '#ffffff', badgeFgDark: '#0f172a', metaColorLight: '#475569', metaColorDark: '#cbd5e1', lightBg: '#f1f5f9', darkBg: 'rgba(148, 163, 184, 0.16)' }
];

const AUTO_CAL_BASE_CAT_MAP = {};
AUTO_CAL_BASE_CATS.forEach(c => { AUTO_CAL_BASE_CAT_MAP[c.key] = c; });

// 表示フィルター状態（基本7分類 ＋ 細かい分類3系統）
const autoCalHiddenBaseCats = new Set();   // 'chat' | 'game' | 'singing' | 'project' | 'full' | 'short' | 'event'
const autoCalHiddenStreamTags = new Set(); // 個別配信タグ
const autoCalHiddenEventTypes = new Set(); // 個別イベント種別（Live / リリイベ / 特典会 / オンライン 等）
const autoCalHiddenVideoTypes = new Set(); // 個別動画区分（Full: Solo / Short: Full関連 等）
const autoCalHiddenReleaseTypes = new Set(); // 個別リリース種別（Album / Single / EP 等）
const autoCalHiddenYoutubeChannels = new Set(); // 個別Youtubeチャンネル（雪見サブ / モノパレ 等）

// サムネイル表示状態（初期設定：雑談・歌枠はサムネOFF、ゲーム・企画・Full・Short・イベントはサムネON）
const AUTO_CAL_DEFAULT_THUMB_HIDDEN_CATS = ['chat', 'singing'];
const autoCalThumbHiddenBaseCats = new Set(AUTO_CAL_DEFAULT_THUMB_HIDDEN_CATS);
const autoCalThumbHiddenStreamTags = new Set();
const autoCalThumbHiddenEventTypes = new Set();
const autoCalThumbHiddenVideoTypes = new Set();
const autoCalThumbHiddenReleaseTypes = new Set();
const autoCalThumbHiddenYoutubeChannels = new Set();

function getCalEventBadgeLabel(ev) {
  if (!ev) return 'Event';
  const tp = String(ev.type || '').trim();
  const ch = String(ev.channel || '').trim() || (typeof classifyEventChannel === 'function' ? classifyEventChannel(ev.title, ev.type) : '');
  if (/オンライン|online/i.test(tp)) return 'オンライン';
  if (/リリイベ|リリース/i.test(tp)) return 'リリイベ';
  if (/特典会|チェキ|サイン|お話会|トーク会/i.test(tp)) return tp || '特典会';
  if (/ファンミ/i.test(tp)) return 'ファンミ';
  if (ch === 'オンライン' && (!tp || tp === 'その他' || /^live$|^ライブ$/i.test(tp))) return 'オンライン';
  if (/^live$|^ライブ$/i.test(tp)) return 'Live';
  if (tp && tp !== 'その他') return tp;
  if (ch === 'オンライン') return 'オンライン';
  return 'Live';
}

function resolveCalStreamBaseCatKey(tags, rawStream) {
  const arr = Array.isArray(tags) ? tags : [];
  if (arr.some(t => /歌枠|カラオケ|弾き語り/i.test(t)) || (rawStream && typeof isSingingStream === 'function' && isSingingStream(rawStream))) {
    return 'singing';
  }
  if (arr.some(t => /ゲーム/i.test(t))) {
    return 'game';
  }
  const CHAT_EQUIV_TAG_RE = /^(雑談|スペース|space|youtubelive|youtube\s*live)$/i;
  const NEUTRAL_META_TAG_RE = /^(別枠|削除済)$/i;
  const hasProjectTag = arr.some(t => {
    const s = String(t || '').trim();
    return s !== '' && !CHAT_EQUIV_TAG_RE.test(s) && !NEUTRAL_META_TAG_RE.test(s);
  });
  return hasProjectTag ? 'project' : 'chat';
}

function resolveCalCatThemeColor(cat) {
  if (!cat) return '#10b981';
  return (isDarkMode() && cat.darkColor) ? cat.darkColor : cat.color;
}

function getCalItemUnifiedMeta(it) {
  const base = (it && AUTO_CAL_BASE_CAT_MAP[it.baseCat]) || AUTO_CAL_BASE_CAT_MAP.chat;
  const dark = isDarkMode();
  const hasCustomNoticeColor = it && it.source === 'notice' && it.color && it.color !== base.color;
  const activeColor = hasCustomNoticeColor
    ? it.color
    : ((dark && base.darkColor) ? base.darkColor : base.color);
  const badgeBg = hasCustomNoticeColor
    ? it.color
    : (dark ? (base.badgeBgDark || activeColor) : (base.badgeBgLight || base.color));
  const badgeFg = hasCustomNoticeColor
    ? (typeof getContrastBadgeFgColor === 'function' ? getContrastBadgeFgColor(badgeBg) : '#ffffff')
    : (dark ? (base.badgeFgDark || '#ffffff') : (base.badgeFgLight || '#ffffff'));
  const metaTextColor = dark
    ? (base.metaColorDark || getReadableTagTextColor(activeColor))
    : (base.metaColorLight || getReadableTagTextColor(activeColor));
  return {
    ...base,
    color: activeColor,
    badgeBg,
    badgeFg,
    metaTextColor,
    badge: (it && it.badgeLabel) || base.badge
  };
}

async function autoCalFetchHolidays(targetYear = null) {
  try {
    if (!autoCalHolidaysLoaded) {
      autoCalHolidaysLoaded = true;
      const res = await fetch('https://holidays-jp.github.io/api/v1/date.json');
      if (res.ok) Object.assign(autoCalHolidays, await res.json());
      const curHolMaxY = new Date().getFullYear() + 1;
      const yearsToFetch = [];
      for (let y = MIN_VISUAL_YEAR; y <= curHolMaxY; y++) yearsToFetch.push(y);
      for (const y of yearsToFetch) {
        try {
          const ry = await fetch(`https://holidays-jp.github.io/api/v1/${y}/date.json`);
          if (ry.ok) Object.assign(autoCalHolidays, await ry.json());
        } catch (e) {}
      }
    }
    if (targetYear) {
      const ry = await fetch(`https://holidays-jp.github.io/api/v1/${targetYear}/date.json`);
      if (ry.ok) Object.assign(autoCalHolidays, await ry.json());
    }
  } catch (e) {
    console.warn('祝日データの取得をスキップしました:', e);
  }
  if (activeTab === 'calendar') {
    renderAutoCalBody();
  }
}

function updateAutoCalFsToolsBtnUI() {
  const toolsBtn = document.getElementById('autoCalFsToolsBtn');
  const toolsBadge = document.getElementById('autoCalFsToolsBadge');
  const toolsChev = document.getElementById('autoCalFsToolsChevron');
  const drawer = document.getElementById('autoCalToolsDrawer');
  const thumbPanel = document.getElementById('autoCalThumbPanel');

  if (drawer) {
    drawer.classList.toggle('hidden', !autoCalFsToolsOpen);
  }
  if (thumbPanel) {
    thumbPanel.classList.toggle('hidden', !!autoCalCompactMode);
  }
  if (toolsChev) {
    toolsChev.textContent = autoCalFsToolsOpen ? '▲' : '▼';
  }

  const qVal = (document.getElementById('autoCalSearchInput')?.value || '').trim();
  const clearBtn = document.getElementById('autoCalSearchClearBtn');
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', !qVal);
  }

  const fineOff = autoCalHiddenStreamTags.size + autoCalHiddenEventTypes.size + autoCalHiddenVideoTypes.size + autoCalHiddenReleaseTypes.size + autoCalHiddenYoutubeChannels.size;
  const filterOffCnt = autoCalHiddenBaseCats.size + fineOff;
  const activeIndicators = [];
  if (qVal) activeIndicators.push('検索');
  if (filterOffCnt > 0) activeIndicators.push(`${filterOffCnt}OFF`);

  if (toolsBadge) {
    if (activeIndicators.length > 0) {
      toolsBadge.textContent = activeIndicators.join('·');
      toolsBadge.classList.remove('hidden');
    } else {
      toolsBadge.textContent = '';
      toolsBadge.classList.add('hidden');
    }
  }
  if (toolsBtn) {
    const hasHighlight = autoCalFsToolsOpen || activeIndicators.length > 0;
    toolsBtn.className = hasHighlight
      ? 'inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-purple-300 bg-purple-50 hover:bg-purple-100 text-[11px] font-bold text-purple-800 cursor-pointer whitespace-nowrap shrink-0'
      : 'inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-800 cursor-pointer whitespace-nowrap shrink-0';
  }
}

function clearAutoCalSearchInput() {
  const inp = document.getElementById('autoCalSearchInput');
  if (inp) {
    inp.value = '';
    renderAutoCalBody();
    inp.focus();
  }
}

function toggleAutoCalFsTools(evt) {
  if (evt) evt.stopPropagation();
  autoCalFsToolsOpen = !autoCalFsToolsOpen;
  updateAutoCalFsToolsBtnUI();
}

function syncAutoCalFullscreenUI() {
  const sec = document.getElementById('tab-calendar');
  const btn = document.getElementById('autoCalFullscreenBtn');
  const txt = document.getElementById('autoCalFullscreenText');
  const icExpand = document.getElementById('autoCalFsIconExpand');
  const icShrink = document.getElementById('autoCalFsIconShrink');

  if (sec) sec.classList.toggle('cal-fullscreen-active', autoCalFullscreen);
  document.body.classList.toggle('cal-fs-body-lock', autoCalFullscreen);

  if (icExpand) icExpand.classList.toggle('hidden', autoCalFullscreen);
  if (icShrink) icShrink.classList.toggle('hidden', !autoCalFullscreen);
  if (txt) {
    txt.textContent = autoCalFullscreen ? '終了' : '全画面';
  }
  if (btn) {
    btn.className = autoCalFullscreen
      ? 'inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-purple-700 bg-purple-700 hover:bg-purple-800 text-[11px] font-bold text-white cursor-pointer whitespace-nowrap shrink-0 shadow-sm'
      : 'inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-800 cursor-pointer whitespace-nowrap shrink-0';
  }
  updateAutoCalFsToolsBtnUI();
}

function setAutoCalFullscreen(flag) {
  autoCalFullscreen = !!flag;
  autoCalFsToolsOpen = false;
  syncAutoCalFullscreenUI();
}

function toggleAutoCalFullscreen() {
  setAutoCalFullscreen(!autoCalFullscreen);
}

document.addEventListener('click', (ev) => {
  if (!autoCalFsToolsOpen) return;
  const headerOuter = document.getElementById('autoCalHeaderOuter');
  if (headerOuter && !headerOuter.contains(ev.target)) {
    autoCalFsToolsOpen = false;
    updateAutoCalFsToolsBtnUI();
  }
});

window.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  const qs = document.getElementById('quickSearchModal');
  if (qs && !qs.classList.contains('hidden')) {
    if (typeof closeQuickSearchModal === 'function') closeQuickSearchModal();
    return;
  }
  if (autoCalFsToolsOpen) {
    autoCalFsToolsOpen = false;
    updateAutoCalFsToolsBtnUI();
    return;
  }
  if (!autoCalFullscreen) return;
  const lb = document.getElementById('imageLightboxOverlay');
  if (lb && !lb.classList.contains('hidden')) {
    if (typeof closeImageLightbox === 'function') closeImageLightbox();
    else lb.classList.add('hidden');
    return;
  }
  const dm = document.getElementById('detailModal');
  if (dm && !dm.classList.contains('hidden')) {
    if (typeof closeDetailModal === 'function') closeDetailModal();
    return;
  }
  const em = document.getElementById('editModal');
  if (em && !em.classList.contains('hidden')) return;
  const wm = document.getElementById('wrappedModal');
  if (wm && !wm.classList.contains('hidden')) return;
  setAutoCalFullscreen(false);
});

// -------------------------------------------------------------------------
// サムネイル表示制御（基本分類 ＋ 細かい分類）
// -------------------------------------------------------------------------
function toggleAutoCalThumbFinePanel() {
  autoCalThumbFineOpen = !autoCalThumbFineOpen;
  renderAutoCalThumbFilters();
}

function shouldShowAutoCalItemThumb(it) {
  if (!it || it.isExcluded) return false;
  if (autoCalThumbHiddenBaseCats.has(it.baseCat)) return false;
  if (it.source === 'stream') {
    const tags = Array.isArray(it.tags) ? it.tags : [];
    if (autoCalThumbHiddenStreamTags.size > 0 && tags.some(t => autoCalThumbHiddenStreamTags.has(t))) {
      return false;
    }
  } else if (it.source === 'event') {
    if (it.fineEventKey && autoCalThumbHiddenEventTypes.has(it.fineEventKey)) return false;
  } else if (it.source === 'full' || it.source === 'short') {
    if (it.fineVideoKey && autoCalThumbHiddenVideoTypes.has(it.fineVideoKey)) return false;
  } else if (it.source === 'release') {
    if (it.fineReleaseKey && autoCalThumbHiddenReleaseTypes.has(it.fineReleaseKey)) return false;
  } else if (it.source === 'youtube') {
    if (it.fineYoutubeKey && autoCalThumbHiddenYoutubeChannels.has(it.fineYoutubeKey)) return false;
  }
  return true;
}

function autoCalToggleThumbBaseCat(catKey) {
  if (autoCalThumbHiddenBaseCats.has(catKey)) {
    autoCalThumbHiddenBaseCats.delete(catKey);
    if (catKey === 'event') autoCalThumbHiddenEventTypes.clear();
    else if (catKey === 'release') autoCalThumbHiddenReleaseTypes.clear();
    else if (catKey === 'youtube') autoCalThumbHiddenYoutubeChannels.clear();
    else if (catKey === 'full' || catKey === 'short') {
      const prefix = catKey === 'full' ? 'Full: ' : 'Short: ';
      Array.from(autoCalThumbHiddenVideoTypes).forEach(k => {
        if (k.startsWith(prefix)) autoCalThumbHiddenVideoTypes.delete(k);
      });
    }
  } else {
    autoCalThumbHiddenBaseCats.add(catKey);
  }
  renderAutoCalThumbFilters();
  renderAutoCalBody();
}

function autoCalToggleThumbStreamTag(tag) {
  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const relatedBaseCats = Array.from(new Set(
    rawItems.filter(it => it.source === 'stream' && (it.tags || []).includes(tag)).map(it => it.baseCat)
  ));
  const allRelatedBaseHidden = relatedBaseCats.length > 0 && relatedBaseCats.every(c => autoCalThumbHiddenBaseCats.has(c));

  if (autoCalThumbHiddenStreamTags.has(tag) || allRelatedBaseHidden) {
    autoCalThumbHiddenStreamTags.delete(tag);
    relatedBaseCats.forEach(c => autoCalThumbHiddenBaseCats.delete(c));
  } else {
    autoCalThumbHiddenStreamTags.add(tag);
  }
  renderAutoCalThumbFilters();
  renderAutoCalBody();
}

function autoCalToggleThumbEventType(evKey) {
  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const allEvKeys = Array.from(new Set(rawItems.filter(it => it.source === 'event').map(it => it.fineEventKey).filter(Boolean)));
  if (autoCalThumbHiddenBaseCats.has('event')) {
    autoCalThumbHiddenBaseCats.delete('event');
    allEvKeys.forEach(k => {
      if (k !== evKey) autoCalThumbHiddenEventTypes.add(k);
      else autoCalThumbHiddenEventTypes.delete(k);
    });
  } else if (autoCalThumbHiddenEventTypes.has(evKey)) {
    autoCalThumbHiddenEventTypes.delete(evKey);
  } else {
    autoCalThumbHiddenEventTypes.add(evKey);
  }
  renderAutoCalThumbFilters();
  renderAutoCalBody();
}

function autoCalToggleThumbVideoType(vidKey) {
  const isFull = vidKey.startsWith('Full: ');
  const baseKey = isFull ? 'full' : 'short';
  const prefix = isFull ? 'Full: ' : 'Short: ';
  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const siblingKeys = Array.from(new Set(
    rawItems.filter(it => it.source === baseKey).map(it => it.fineVideoKey).filter(k => k && k.startsWith(prefix))
  ));
  if (autoCalThumbHiddenBaseCats.has(baseKey)) {
    autoCalThumbHiddenBaseCats.delete(baseKey);
    siblingKeys.forEach(k => {
      if (k !== vidKey) autoCalThumbHiddenVideoTypes.add(k);
      else autoCalThumbHiddenVideoTypes.delete(k);
    });
  } else if (autoCalThumbHiddenVideoTypes.has(vidKey)) {
    autoCalThumbHiddenVideoTypes.delete(vidKey);
  } else {
    autoCalThumbHiddenVideoTypes.add(vidKey);
  }
  renderAutoCalThumbFilters();
  renderAutoCalBody();
}

function autoCalToggleThumbReleaseType(relKey) {
  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const allRelKeys = Array.from(new Set(rawItems.filter(it => it.source === 'release').map(it => it.fineReleaseKey).filter(Boolean)));
  if (autoCalThumbHiddenBaseCats.has('release')) {
    autoCalThumbHiddenBaseCats.delete('release');
    allRelKeys.forEach(k => {
      if (k !== relKey) autoCalThumbHiddenReleaseTypes.add(k);
      else autoCalThumbHiddenReleaseTypes.delete(k);
    });
  } else if (autoCalThumbHiddenReleaseTypes.has(relKey)) {
    autoCalThumbHiddenReleaseTypes.delete(relKey);
  } else {
    autoCalThumbHiddenReleaseTypes.add(relKey);
  }
  renderAutoCalThumbFilters();
  renderAutoCalBody();
}

function autoCalToggleThumbYoutubeChannel(chKey) {
  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const allYtKeys = Array.from(new Set(rawItems.filter(it => it.source === 'youtube').map(it => it.fineYoutubeKey).filter(Boolean)));
  if (autoCalThumbHiddenBaseCats.has('youtube')) {
    autoCalThumbHiddenBaseCats.delete('youtube');
    allYtKeys.forEach(k => {
      if (k !== chKey) autoCalThumbHiddenYoutubeChannels.add(k);
      else autoCalThumbHiddenYoutubeChannels.delete(k);
    });
  } else if (autoCalThumbHiddenYoutubeChannels.has(chKey)) {
    autoCalThumbHiddenYoutubeChannels.delete(chKey);
  } else {
    autoCalThumbHiddenYoutubeChannels.add(chKey);
  }
  renderAutoCalThumbFilters();
  renderAutoCalBody();
}

function autoCalApplyThumbPreset(preset) {
  autoCalThumbHiddenBaseCats.clear();
  autoCalThumbHiddenStreamTags.clear();
  autoCalThumbHiddenEventTypes.clear();
  autoCalThumbHiddenVideoTypes.clear();
  autoCalThumbHiddenReleaseTypes.clear();
  autoCalThumbHiddenYoutubeChannels.clear();
  if (preset === 'none') {
    AUTO_CAL_BASE_CATS.forEach(c => autoCalThumbHiddenBaseCats.add(c.key));
  } else if (preset === 'default' || preset === 'no_chat') {
    AUTO_CAL_DEFAULT_THUMB_HIDDEN_CATS.forEach(k => autoCalThumbHiddenBaseCats.add(k));
  } else if (preset === 'works_events') {
    ['chat', 'game', 'singing', 'project'].forEach(k => autoCalThumbHiddenBaseCats.add(k));
  }
  renderAutoCalThumbFilters();
  renderAutoCalBody();
}

function getAutoCalItemThumbUrl(it) {
  if (!it || !it.raw) return '';
  if (it.source === 'stream' || it.source === 'event' || it.source === 'release' || it.source === 'record' || it.source === 'notice') {
    return String(it.raw.thumb || '').trim();
  }
  if (it.source === 'full' || it.source === 'short' || it.source === 'youtube') {
    if (typeof getVideoThumbnailInfo === 'function') {
      const info = getVideoThumbnailInfo(it.raw.url, it.raw.thumbUrl);
      return String(info.thumbUrl || '').trim();
    }
    return String(it.raw.thumbUrl || '').trim();
  }
  return '';
}

function buildCalFilterPillStyle(color, isActive) {
  const fg = typeof getContrastBadgeFgColor === 'function' ? getContrastBadgeFgColor(color) : '#ffffff';
  return isActive
    ? `background-color:${color}; color:${fg}; border:1px solid ${color};`
    : `background-color:transparent; color:${getReadableTagTextColor(color)}; border:1px solid ${color}55; opacity:0.52;`;
}

function renderAutoCalThumbFilters() {
  const rawItems = getAutoCalYearRawItems(autoCalYear);

  const baseWrap = document.getElementById('autoCalThumbBaseFilters');
  if (baseWrap) {
    baseWrap.innerHTML = AUTO_CAL_BASE_CATS.map(cat => {
      const thumbCnt = rawItems.filter(it => !it.isExcluded && it.baseCat === cat.key && getAutoCalItemThumbUrl(it) !== '').length;
      const active = !autoCalThumbHiddenBaseCats.has(cat.key);
      return `<button type="button" onclick="autoCalToggleThumbBaseCat('${cat.key}')" class="px-2.5 py-0.5 rounded-[3px] text-[11px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(resolveCalCatThemeColor(cat), active)}">${escapeHtml(cat.label)} (${thumbCnt})</button>`;
    }).join('');
  }

  const fineWrap = document.getElementById('autoCalThumbFineWrap');
  if (fineWrap) fineWrap.classList.toggle('hidden', !autoCalThumbFineOpen);
  const fineBtn = document.getElementById('autoCalThumbFineToggleBtn');
  const fineOffCount = autoCalThumbHiddenStreamTags.size + autoCalThumbHiddenEventTypes.size + autoCalThumbHiddenVideoTypes.size + autoCalThumbHiddenReleaseTypes.size + autoCalThumbHiddenYoutubeChannels.size;
  if (fineBtn) {
    fineBtn.textContent = `＋ 細かい分類${fineOffCount > 0 ? ` (${fineOffCount}件OFF)` : ''} ${autoCalThumbFineOpen ? '▴' : '▾'}`;
  }

  const tagWrap = document.getElementById('autoCalThumbStreamTagFilters');
  if (tagWrap) {
    const tagCounts = {};
    const tagThumbCounts = {};
    const tagBaseCats = {};
    rawItems.filter(it => it.source === 'stream').forEach(it => {
      const hasThumb = !it.isExcluded && getAutoCalItemThumbUrl(it) !== '';
      (it.tags || []).forEach(t => {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
        if (hasThumb) tagThumbCounts[t] = (tagThumbCounts[t] || 0) + 1;
        if (!tagBaseCats[t]) tagBaseCats[t] = new Set();
        tagBaseCats[t].add(it.baseCat);
      });
    });
    const tagEntries = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
    tagWrap.innerHTML = tagEntries.length
      ? tagEntries.map(([tag]) => {
          const bSet = tagBaseCats[tag] || new Set();
          const baseAllOff = bSet.size > 0 && Array.from(bSet).every(c => autoCalThumbHiddenBaseCats.has(c));
          const active = !baseAllOff && !autoCalThumbHiddenStreamTags.has(tag);
          const c = getStreamCatColor(tag);
          const tCnt = tagThumbCounts[tag] || 0;
          return `<button type="button" onclick="autoCalToggleThumbStreamTag('${escapeJsAttr(tag)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(c, active)}">${escapeHtml(tag)} (${tCnt})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">データなし</span>';
  }

  const evWrap = document.getElementById('autoCalThumbEventTypeFilters');
  if (evWrap) {
    const evCounts = {};
    const evThumbCounts = {};
    rawItems.filter(it => it.source === 'event').forEach(it => {
      const k = it.fineEventKey;
      if (!k) return;
      evCounts[k] = (evCounts[k] || 0) + 1;
      if (!it.isExcluded && getAutoCalItemThumbUrl(it) !== '') evThumbCounts[k] = (evThumbCounts[k] || 0) + 1;
    });
    const evEntries = Object.entries(evCounts).sort((a, b) => b[1] - a[1]);
    evWrap.innerHTML = evEntries.length
      ? evEntries.map(([k]) => {
          const evCol = getEventTypeColor(k);
          const active = !autoCalThumbHiddenBaseCats.has('event') && !autoCalThumbHiddenEventTypes.has(k);
          return `<button type="button" onclick="autoCalToggleThumbEventType('${escapeJsAttr(k)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(evCol, active)}">${escapeHtml(k)} (${evThumbCounts[k] || 0})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">データなし</span>';
  }

  const vidWrap = document.getElementById('autoCalThumbVideoTypeFilters');
  if (vidWrap) {
    const vidCounts = {};
    const vidThumbCounts = {};
    rawItems.filter(it => it.source === 'full' || it.source === 'short').forEach(it => {
      const k = it.fineVideoKey;
      if (!k) return;
      vidCounts[k] = (vidCounts[k] || 0) + 1;
      if (!it.isExcluded && getAutoCalItemThumbUrl(it) !== '') vidThumbCounts[k] = (vidThumbCounts[k] || 0) + 1;
    });
    const vidEntries = Object.entries(vidCounts).sort((a, b) => a[0].localeCompare(b[0], 'ja'));
    vidWrap.innerHTML = vidEntries.length
      ? vidEntries.map(([k]) => {
          const isFull = k.startsWith('Full: ');
          const bKey = isFull ? 'full' : 'short';
          const subTp = k.replace(/^(?:Full|Short):\s*/, '');
          const col = isFull ? getFullTypeColor(subTp) : getShortCatColor(subTp);
          const active = !autoCalThumbHiddenBaseCats.has(bKey) && !autoCalThumbHiddenVideoTypes.has(k);
          return `<button type="button" onclick="autoCalToggleThumbVideoType('${escapeJsAttr(k)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(col, active)}">${escapeHtml(k)} (${vidThumbCounts[k] || 0})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">データなし</span>';
  }

  const relWrap = document.getElementById('autoCalThumbReleaseTypeFilters');
  if (relWrap) {
    const relCounts = {};
    const relThumbCounts = {};
    rawItems.filter(it => it.source === 'release').forEach(it => {
      const k = it.fineReleaseKey;
      if (!k) return;
      relCounts[k] = (relCounts[k] || 0) + 1;
      if (!it.isExcluded && getAutoCalItemThumbUrl(it) !== '') relThumbCounts[k] = (relThumbCounts[k] || 0) + 1;
    });
    const relEntries = Object.entries(relCounts).sort((a, b) => b[1] - a[1]);
    relWrap.innerHTML = relEntries.length
      ? relEntries.map(([k]) => {
          const relCol = getReleaseTypeColor(k);
          const active = !autoCalThumbHiddenBaseCats.has('release') && !autoCalThumbHiddenReleaseTypes.has(k);
          return `<button type="button" onclick="autoCalToggleThumbReleaseType('${escapeJsAttr(k)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(relCol, active)}">${escapeHtml(k)} (${relThumbCounts[k] || 0})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">データなし</span>';
  }

  const ytWrap = document.getElementById('autoCalThumbYoutubeChannelFilters');
  if (ytWrap) {
    const ytCounts = {};
    const ytThumbCounts = {};
    rawItems.filter(it => it.source === 'youtube').forEach(it => {
      const k = it.fineYoutubeKey;
      if (!k) return;
      ytCounts[k] = (ytCounts[k] || 0) + 1;
      if (!it.isExcluded && getAutoCalItemThumbUrl(it) !== '') ytThumbCounts[k] = (ytThumbCounts[k] || 0) + 1;
    });
    const ytEntries = Object.entries(ytCounts).sort((a, b) => b[1] - a[1]);
    ytWrap.innerHTML = ytEntries.length
      ? ytEntries.map(([k]) => {
          const ytCol = getYoutubeChannelColor(k);
          const active = !autoCalThumbHiddenBaseCats.has('youtube') && !autoCalThumbHiddenYoutubeChannels.has(k);
          return `<button type="button" onclick="autoCalToggleThumbYoutubeChannel('${escapeJsAttr(k)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(ytCol, active)}">${escapeHtml(k)} (${ytThumbCounts[k] || 0})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">データなし</span>';
  }

  const thumbStatus = document.getElementById('autoCalThumbStatusSpan');
  if (thumbStatus) {
    let onCount = 0;
    let offCount = 0;
    AUTO_CAL_BASE_CATS.forEach(c => {
      if (autoCalThumbHiddenBaseCats.has(c.key)) offCount += 1;
      else onCount += 1;
    });
    if (offCount === 0 && fineOffCount === 0) thumbStatus.textContent = '全ON';
    else if (onCount === 0) thumbStatus.textContent = '全OFF';
    else thumbStatus.textContent = `ON ${onCount} / OFF ${offCount + fineOffCount}`;
  }
}

// -------------------------------------------------------------------------
// カレンダー予定チップ描画（通常・コンパクト共通カラー＆タグバッジ・アイコン廃止）
// -------------------------------------------------------------------------
function renderAutoCalCompactChipHtml(it) {
  const isExcl = !!it.isExcluded;
  const meta = getCalItemUnifiedMeta(it);
  const cleanTitle = cleanSingleLineField(it.title || '(無題)');
  const safeTitle = escapeHtml(cleanTitle);
  const safeSub = escapeHtml(it.sub || '');
  const tipSuffix = isExcl ? ' · 回数除外' : '';
  const bgCol = isDarkMode() ? meta.darkBg : meta.lightBg;
  const chipStyle = isExcl
    ? ''
    : `background-color:${bgCol}; border-left-color:${meta.color};`;
  const badgeStyle = isExcl
    ? 'background-color:#94a3b8; color:#ffffff;'
    : `background-color:${meta.badgeBg || meta.color}; color:${meta.badgeFg || '#ffffff'};`;
  const titleCls = isExcl
    ? 'line-through text-slate-400 font-medium'
    : 'font-semibold text-slate-800';

  return `<button type="button" onclick="event.stopPropagation(); openAutoCalItemDetail('${escapeJsAttr(it.uid)}')" class="cal-item-chip-compact w-full${isExcl ? ' cal-item-excluded' : ''}" style="${chipStyle}" title="[${escapeHtml(meta.badge)}] ${safeTitle}${safeSub ? ` (${safeSub}${tipSuffix})` : tipSuffix}">
    <span class="cal-compact-badge" style="${badgeStyle}">${escapeHtml(meta.badge)}</span>
    <span class="min-w-0 flex-1 truncate ${titleCls}">${safeTitle}</span>
  </button>`;
}

function buildAutoCalChipTopMetaText(it) {
  if (!it) return '';
  if (it.source === 'stream') {
    const ds = String((it.raw && it.raw.dateStr) || '');
    return ds.includes(' ') ? ds.split(' ')[1] : '';
  }
  if (it.source === 'full' || it.source === 'short' || it.source === 'youtube') {
    return (it.raw && typeof extractVideoTimePart === 'function')
      ? extractVideoTimePart(it.raw)
      : '';
  }
  if (it.source === 'record' || it.source === 'notice') {
    return String(it.typeSub || '').trim();
  }
  // event / release 等はバッジのみで判別できるためカレンダー枠上に種別・形式は表示しない
  return '';
}

function renderAutoCalChipHtml(it, isYearView = false) {
  if (autoCalCompactMode) {
    return renderAutoCalCompactChipHtml(it);
  }
  const isExcl = !!it.isExcluded;
  const meta = getCalItemUnifiedMeta(it);
  const thumbSrc = (!isExcl && shouldShowAutoCalItemThumb(it)) ? getAutoCalItemThumbUrl(it) : '';
  const cleanTitle = cleanSingleLineField(it.title || '(無題)');
  const safeTitle = escapeHtml(cleanTitle);
  const safeSub = escapeHtml(it.sub || '');
  const topMetaText = buildAutoCalChipTopMetaText(it);
  const safeTopMeta = escapeHtml(topMetaText);
  const collabSep = safeTopMeta ? '<span class="text-slate-400 mx-0.5">·</span>' : '';
  const collabInlineHtml = it.collabRaw
    ? `${collabSep}<span class="cal-collab-sub">コラボ:${escapeHtml(it.collabRaw)}</span>`
    : '';
  const exclInlineHtml = isExcl
    ? `${(safeTopMeta || it.collabRaw) ? '<span class="opacity-70 mx-0.5">·</span>' : ''}<span class="opacity-85">除外</span>`
    : '';
  const tipSuffix = isExcl ? ' · 回数除外' : '';
  const bgCol = isDarkMode() ? meta.darkBg : meta.lightBg;
  const subTxtColor = meta.metaTextColor || getReadableTagTextColor(meta.color);
  const style = isExcl ? '' : `background-color:${bgCol}; border-left-color:${meta.color};`;
  const badgeStyle = isExcl
    ? 'background-color:#94a3b8; color:#ffffff;'
    : `background-color:${meta.badgeBg || meta.color}; color:${meta.badgeFg || '#ffffff'};`;
  const badgeHtml = `<span class="cal-compact-badge shrink-0" style="${badgeStyle}">${escapeHtml(meta.badge)}</span>`;
  const titleCls = isExcl ? 'line-through text-slate-400 font-semibold' : 'font-bold text-slate-800';
  const topRowHtml = `<div class="flex items-center gap-1 min-w-0 mb-0.5">
    ${badgeHtml}
    ${(safeTopMeta || collabInlineHtml || exclInlineHtml)
      ? `<div class="text-[9.5px] leading-none truncate min-w-0 flex-1 font-medium" style="${isExcl ? '' : `color:${subTxtColor};`}"><span class="opacity-95">${safeTopMeta}</span>${collabInlineHtml}${exclInlineHtml}</div>`
      : ''}
  </div>`;
  const titleBlockCls = isYearView
    ? `cal-title-ellipsis ${titleCls} w-full`
    : `${titleCls} leading-snug line-clamp-2 w-full`;

  if (thumbSrc) {
    const safeSrc = escapeHtml(thumbSrc);
    const thumbPos = (it.raw && it.raw.thumbPos && typeof normalizeThumbPos === 'function')
      ? `object-position:${normalizeThumbPos(it.raw.thumbPos)};`
      : '';
    const thumbBoxHtml = it.source === 'release'
      ? `<div class="cal-thumb-box cal-thumb-release"><span class="cal-release-inner-sq"><img src="${safeSrc}" alt="${safeTitle}" loading="lazy" referrerpolicy="no-referrer" style="${thumbPos}" onerror="this.closest('.cal-thumb-box').style.display='none'" /></span></div>`
      : `<div class="cal-thumb-box"><img src="${safeSrc}" alt="${safeTitle}" loading="lazy" referrerpolicy="no-referrer" style="${thumbPos}" onerror="this.parentElement.style.display='none'" /></div>`;
    return `<button type="button" onclick="event.stopPropagation(); openAutoCalItemDetail('${escapeJsAttr(it.uid)}')" class="cal-item-chip-thumb w-full" style="${style}" title="[${escapeHtml(meta.badge)}] ${safeTitle}${safeSub ? ` (${safeSub})` : ''}">
      ${thumbBoxHtml}
      ${topRowHtml}
      <div class="${titleBlockCls}">${safeTitle}</div>
    </button>`;
  }

  const exclChipCls = isExcl ? ' cal-item-excluded' : '';
  return `<button type="button" onclick="event.stopPropagation(); openAutoCalItemDetail('${escapeJsAttr(it.uid)}')" class="cal-item-chip w-full${exclChipCls}" style="${style}" title="[${escapeHtml(meta.badge)}] ${safeTitle}${safeSub ? ` (${safeSub}${tipSuffix})` : tipSuffix}">
    ${topRowHtml}
    <div class="${titleBlockCls}">${safeTitle}</div>
  </button>`;
}

function autoCalDrillIntoMonth(m) {
  autoCalSelectMonth(m);
  setAutoCalViewMode('month');
}

function setAutoCalViewMode(mode) {
  autoCalViewMode = mode === 'year' ? 'year' : 'month';
  renderAutoCalendarSection();
}

function setAutoCalCompactMode(isCompact) {
  autoCalCompactModeManual = true;
  autoCalCompactMode = !!isCompact;
  renderAutoCalendarSection();
}

async function autoCalChangeYear(delta) {
  autoCalYear += delta;
  await autoCalFetchHolidays(autoCalYear);
  renderAutoCalendarSection();
}

async function autoCalChangeMonth(delta) {
  autoCalMonth += delta;
  if (autoCalMonth < 1) {
    autoCalMonth = 12;
    autoCalYear -= 1;
    await autoCalFetchHolidays(autoCalYear);
  } else if (autoCalMonth > 12) {
    autoCalMonth = 1;
    autoCalYear += 1;
    await autoCalFetchHolidays(autoCalYear);
  }
  renderAutoCalendarSection();
}

function autoCalSelectMonth(m) {
  autoCalMonth = m;
  renderAutoCalendarSection();
}

// -------------------------------------------------------------------------
// 表示フィルター制御（基本7分類 ＋ 細かい分類）
// -------------------------------------------------------------------------
function toggleAutoCalFinePanel() {
  autoCalFineFilterOpen = !autoCalFineFilterOpen;
  renderAutoCalFilters();
}

function normalizeCalSearchText(str) {
  return String(str || '').normalize('NFKC').toLowerCase();
}

function getAutoCalYearRawItems(year) {
  const items = [];
  const itemsByDate = {};
  const registerItem = (it) => {
    items.push(it);
    if (!itemsByDate[it.dateKey]) itemsByDate[it.dateKey] = [];
    itemsByDate[it.dateKey].push(it);
  };

  // 1. 配信（Streaming）
  (appData.streams || []).forEach(s => {
    if (s.year !== year) return;
    const tags = (s.tags && s.tags.length) ? s.tags : ['雑談'];
    const baseCat = resolveCalStreamBaseCatKey(tags, s);
    const baseMeta = AUTO_CAL_BASE_CAT_MAP[baseCat] || AUTO_CAL_BASE_CAT_MAP.chat;
    const mm = String(s.month).padStart(2, '0');
    const dd = String(s.day).padStart(2, '0');
    const timePart = (s.dateStr && s.dateStr.includes(' ')) ? s.dateStr.split(' ')[1] : '';
    const streamCollabs = getStreamCollabPartners(s);
    registerItem({
      uid: s._uid,
      source: 'stream',
      baseCat,
      badgeLabel: baseMeta.badge,
      isExcluded: !!s.isError,
      dateKey: `${year}-${mm}-${dd}`,
      year: s.year, month: s.month, day: s.day,
      sortKey: s.sortKey || `${year}${mm}${dd}0000`,
      title: s.title,
      typeSub: [timePart, tags.join('/')].filter(Boolean).join(' · '),
      collabRaw: streamCollabs.join(', '),
      sub: [timePart, tags.join('/'), streamCollabs.length ? `コラボ:${streamCollabs.join(', ')}` : ''].filter(Boolean).join(' · '),
      tags,
      color: baseMeta.color,
      raw: s,
      _collabSet: new Set(streamCollabs)
    });
  });

  // 2. Full動画（Song）
  (appData.fullVideos || []).forEach(v => {
    if (v.year !== year) return;
    const mm = String(v.month).padStart(2, '0');
    const dd = String(v.day).padStart(2, '0');
    const vidCollabs = getVideoCollabPartners(v);
    const vType = String(v.type || 'Solo').trim() || 'Solo';
    const vTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(v) : '';
    const baseMeta = AUTO_CAL_BASE_CAT_MAP.full;
    registerItem({
      uid: v._uid,
      source: 'full',
      baseCat: 'full',
      badgeLabel: 'Full',
      fineVideoKey: `Full: ${vType}`,
      isExcluded: isFullVideoExcluded(v),
      dateKey: `${year}-${mm}-${dd}`,
      year: v.year, month: v.month, day: v.day,
      sortKey: vTime ? `${year}${mm}${dd}${vTime.replace(':', '')}` : `${year}${mm}${dd}0001`,
      title: v.title,
      typeSub: [vTime, vType].filter(Boolean).join(' · '),
      collabRaw: vidCollabs.join(', '),
      sub: [vTime, vType, vidCollabs.length ? `コラボ:${vidCollabs.join(', ')}` : ''].filter(Boolean).join(' · '),
      tags: [],
      color: baseMeta.color,
      raw: v,
      _collabSet: new Set(vidCollabs)
    });
  });

  // 3. Short動画（Short）
  (appData.shortVideos || []).forEach(v => {
    if (v.year !== year) return;
    const mm = String(v.month).padStart(2, '0');
    const dd = String(v.day).padStart(2, '0');
    const vidCollabs = getVideoCollabPartners(v);
    const vCat = v.category === 'Full関連' ? 'Full関連' : 'Shortのみ';
    const vTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(v) : '';
    const baseMeta = AUTO_CAL_BASE_CAT_MAP.short;
    registerItem({
      uid: v._uid,
      source: 'short',
      baseCat: 'short',
      badgeLabel: 'Short',
      fineVideoKey: `Short: ${vCat}`,
      isExcluded: !!v.isExcluded,
      dateKey: `${year}-${mm}-${dd}`,
      year: v.year, month: v.month, day: v.day,
      sortKey: vTime ? `${year}${mm}${dd}${vTime.replace(':', '')}` : `${year}${mm}${dd}0002`,
      title: v.title,
      typeSub: [vTime, vCat].filter(Boolean).join(' · '),
      collabRaw: vidCollabs.join(', '),
      sub: [vTime, vCat, vidCollabs.length ? `コラボ:${vidCollabs.join(', ')}` : ''].filter(Boolean).join(' · '),
      tags: [],
      color: baseMeta.color,
      raw: v,
      _collabSet: new Set(vidCollabs)
    });
  });

  // 4. イベント（Event）
  (appData.events || []).forEach(e => {
    if (e.year !== year) return;
    const mm = String(e.month).padStart(2, '0');
    const dd = String(e.day).padStart(2, '0');
    const evCollabs = typeof getEventCollabPartners === 'function'
      ? getEventCollabPartners(e)
      : splitPersonNames(e.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
    const badgeLbl = getCalEventBadgeLabel(e);
    const baseMeta = AUTO_CAL_BASE_CAT_MAP.event;
    registerItem({
      uid: e._uid,
      source: 'event',
      baseCat: 'event',
      badgeLabel: badgeLbl,
      fineEventKey: badgeLbl,
      isExcluded: !!e.isExcluded,
      dateKey: `${year}-${mm}-${dd}`,
      year: e.year, month: e.month, day: e.day,
      sortKey: `${year}${mm}${dd}0000`,
      title: e.title,
      typeSub: e.type || badgeLbl,
      collabRaw: evCollabs.join(', '),
      sub: [e.type || badgeLbl, evCollabs.length ? `コラボ:${evCollabs.join(', ')}` : ''].filter(Boolean).join(' · '),
      tags: [],
      color: baseMeta.color,
      raw: e,
      _collabSet: new Set(evCollabs)
    });
  });

  // 4.5 リリース（Release）：正方形ジャケット ＆ 収録曲検索ヒット対応
  (appData.releases || []).forEach(rel => {
    if (!rel || rel.year !== year) return;
    const mm = String(rel.month).padStart(2, '0');
    const dd = String(rel.day).padStart(2, '0');
    const relCollabs = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
    const rType = String(rel.type || 'Album').trim() || 'Album';
    const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
    const dispRelTitle = (tracks.length === 1 && tracks[0].title) ? tracks[0].title : rel.title;
    const baseMeta = AUTO_CAL_BASE_CAT_MAP.release;
    const typeSubText = [rType, tracks.length ? `${tracks.length}曲` : ''].filter(Boolean).join(' · ');
    registerItem({
      uid: rel._uid,
      source: 'release',
      baseCat: 'release',
      badgeLabel: 'Release',
      fineReleaseKey: rType,
      isExcluded: !!rel.isExcluded,
      dateKey: `${year}-${mm}-${dd}`,
      year: rel.year, month: rel.month, day: rel.day,
      sortKey: `${year}${mm}${dd}0000`,
      title: dispRelTitle,
      typeSub: typeSubText,
      collabRaw: relCollabs.join(', '),
      sub: [typeSubText, relCollabs.length ? `参加:${relCollabs.join(', ')}` : ''].filter(Boolean).join(' · '),
      tags: [],
      tracksSearch: [rel.title || '', ...tracks.map(t => `${t.title} ${t.composer || ''} ${t.comment || ''} ${t.isCdOnly ? 'CD限定' : 'デジタル'}`)].join(' '),
      color: baseMeta.color,
      raw: rel,
      _collabSet: new Set(relCollabs)
    });
  });

  // 4.6 Youtubeチャンネル動画・出演動画（編集画面で除外になっていないものはすべてカレンダーに表示）
  (appData.youtubeVideos || []).forEach(v => {
    if (!v || v.isExcluded || v.year !== year) return;
    const mm = String(v.month).padStart(2, '0');
    const dd = String(v.day).padStart(2, '0');
    const ch = normalizeYoutubeChannelName(v.channel);
    const vDisp = typeof getYoutubeDisplayBadgeLabel === 'function' ? getYoutubeDisplayBadgeLabel(v) : normalizeYoutubeVideoKind(v.kind, v.url, v.title, v.category);
    const vTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(v) : '';
    const ytCollabs = splitPersonNames(v.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
    const baseMeta = AUTO_CAL_BASE_CAT_MAP.youtube;
    const typeSubText = [vTime, ch, vDisp !== '動画' ? vDisp : ''].filter(Boolean).join(' · ');
    registerItem({
      uid: v._uid,
      source: 'youtube',
      baseCat: 'youtube',
      badgeLabel: 'Youtube',
      fineYoutubeKey: ch,
      isExcluded: false,
      dateKey: `${year}-${mm}-${dd}`,
      year: v.year, month: v.month, day: v.day,
      sortKey: vTime ? `${year}${mm}${dd}${vTime.replace(':', '')}` : `${year}${mm}${dd}0003`,
      title: v.title,
      typeSub: typeSubText,
      collabRaw: ytCollabs.join(', '),
      sub: [typeSubText, ytCollabs.length ? `共演:${ytCollabs.join(', ')}` : ''].filter(Boolean).join(' · '),
      tags: [],
      color: baseMeta.color,
      raw: v,
      _collabSet: new Set(ytCollabs)
    });
  });

  // 4.8 節目・活動記録（Record）：種別分けは行わず、詳細はモーダル内の Memo として表示
  (appData.records || []).forEach(rec => {
    if (!rec || !rec.year || !rec.month || !rec.day) return;
    const baseMeta = AUTO_CAL_BASE_CAT_MAP.record;
    const startUtc = Date.UTC(rec.year, rec.month - 1, rec.day);
    const hasEnd = !!(rec.endYear && rec.endMonth && rec.endDay);
    const rawEndUtc = hasEnd ? Date.UTC(rec.endYear, rec.endMonth - 1, rec.endDay) : startUtc;
    const endUtc = (rawEndUtc >= startUtc && (rawEndUtc - startUtc) <= 60 * 86400000) ? rawEndUtc : startUtc;

    const yearStartUtc = Date.UTC(year, 0, 1);
    const yearEndUtc = Date.UTC(year, 11, 31);
    if (endUtc < yearStartUtc || startUtc > yearEndUtc) return;

    const clampStart = Math.max(startUtc, yearStartUtc);
    const clampEnd = Math.min(endUtc, yearEndUtc);
    const isMultiDay = endUtc > startUtc;
    const rangeShort = isMultiDay
      ? `${rec.month}/${rec.day}〜${rec.endMonth}/${rec.endDay}`
      : '';
    const timeLabel = rec.time
      ? (rec.endTime && !isMultiDay ? `${rec.time}〜${rec.endTime}` : `${rec.time}${isMultiDay ? '〜' : ''}`)
      : '';
    const memoStr = String(rec.note || '').trim();

    for (let curUtc = clampStart, spanIdx = 0; curUtc <= clampEnd; curUtc += 86400000, spanIdx++) {
      const dtObj = new Date(curUtc);
      const cy = dtObj.getUTCFullYear();
      const cm = dtObj.getUTCMonth() + 1;
      const cd = dtObj.getUTCDate();
      const mm = String(cm).padStart(2, '0');
      const dd = String(cd).padStart(2, '0');
      const isFirstDay = curUtc === startUtc;
      const dayTimePart = isFirstDay ? timeLabel : (curUtc === endUtc && rec.endTime ? `〜${rec.endTime}` : '');
      const metaParts = [dayTimePart, rangeShort].filter(Boolean);
      const subParts = [...metaParts, memoStr ? `Memo: ${memoStr}` : ''].filter(Boolean);
      registerItem({
        uid: spanIdx === 0 ? rec._uid : `${rec._uid}__d${spanIdx}`,
        source: 'record',
        baseCat: 'record',
        badgeLabel: 'Record',
        isExcluded: !!rec.isExcluded,
        dateKey: `${cy}-${mm}-${dd}`,
        year: cy, month: cm, day: cd,
        sortKey: (isFirstDay && rec.time) ? `${cy}${mm}${dd}${rec.time.replace(':', '')}` : `${cy}${mm}${dd}0000`,
        title: rec.title,
        typeSub: metaParts.join(' · '),
        recordMemo: memoStr,
        collabRaw: '',
        sub: subParts.join(' · '),
        tags: [],
        color: baseMeta.color,
        raw: rec,
        _collabSet: new Set()
      });
    }
  });

  // 4.9 メンテ・備考（Recordとは独立したメンテナンス期間・休止・お知らせ登録）
  (appData.notices || []).forEach(nt => {
    if (!nt || !nt.year || !nt.month || !nt.day) return;
    const baseMeta = AUTO_CAL_BASE_CAT_MAP.notice || { color: '#64748b' };
    const startUtc = Date.UTC(nt.year, nt.month - 1, nt.day);
    const hasEnd = !!(nt.endYear && nt.endMonth && nt.endDay);
    const rawEndUtc = hasEnd ? Date.UTC(nt.endYear, nt.endMonth - 1, nt.endDay) : startUtc;
    const endUtc = (rawEndUtc >= startUtc && (rawEndUtc - startUtc) <= 90 * 86400000) ? rawEndUtc : startUtc;

    const yearStartUtc = Date.UTC(year, 0, 1);
    const yearEndUtc = Date.UTC(year, 11, 31);
    if (endUtc < yearStartUtc || startUtc > yearEndUtc) return;

    const clampStart = Math.max(startUtc, yearStartUtc);
    const clampEnd = Math.min(endUtc, yearEndUtc);
    const isMultiDay = endUtc > startUtc;
    const rangeShort = isMultiDay
      ? `${nt.month}/${nt.day}〜${nt.endMonth}/${nt.endDay}`
      : '';
    const timeLabel = nt.time
      ? (nt.endTime && !isMultiDay ? `${nt.time}〜${nt.endTime}` : `${nt.time}${isMultiDay ? '〜' : ''}`)
      : '';
    const memoStr = String(nt.note || '').trim();
    const badgeLbl = String(nt.type || 'メンテ').trim() || 'メンテ';
    const itemCol = typeof getNoticeTypeColor === 'function' ? getNoticeTypeColor(badgeLbl) : baseMeta.color;

    for (let curUtc = clampStart, spanIdx = 0; curUtc <= clampEnd; curUtc += 86400000, spanIdx++) {
      const dtObj = new Date(curUtc);
      const cy = dtObj.getUTCFullYear();
      const cm = dtObj.getUTCMonth() + 1;
      const cd = dtObj.getUTCDate();
      const mm = String(cm).padStart(2, '0');
      const dd = String(cd).padStart(2, '0');
      const isFirstDay = curUtc === startUtc;
      const dayTimePart = isFirstDay ? timeLabel : (curUtc === endUtc && nt.endTime ? `〜${nt.endTime}` : '');
      const metaParts = [dayTimePart, rangeShort].filter(Boolean);
      const subParts = [...metaParts, memoStr ? `Memo: ${memoStr}` : ''].filter(Boolean);
      registerItem({
        uid: spanIdx === 0 ? nt._uid : `${nt._uid}__d${spanIdx}`,
        source: 'notice',
        baseCat: 'notice',
        badgeLabel: badgeLbl,
        isExcluded: !!nt.isExcluded,
        dateKey: `${cy}-${mm}-${dd}`,
        year: cy, month: cm, day: cd,
        sortKey: (isFirstDay && nt.time) ? `${cy}${mm}${dd}${nt.time.replace(':', '')}` : `${cy}${mm}${dd}0001`,
        title: nt.title,
        typeSub: metaParts.join(' · '),
        recordMemo: memoStr,
        collabRaw: '',
        sub: subParts.join(' · '),
        tags: [badgeLbl],
        color: itemCol,
        raw: nt,
        _collabSet: new Set()
      });
    }
  });

  // 5. 同日の Setlist コラボ欄を該当する配信・イベント予定へ自動紐づけ（カレンダー検索ヒット用）
  const normMatchTitle = str => String(str || '').normalize('NFKC').replace(/[\s\u3000]+/g, '').toLowerCase();
  (appData.setlist || []).forEach(r => {
    if (!r || r.year !== year || !r.collab) return;
    const partners = splitPersonNames(r.collab)
      .map(n => n.trim())
      .filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
    if (!partners.length) return;

    const mm = String(r.month).padStart(2, '0');
    const dd = String(r.day).padStart(2, '0');
    const dk = `${year}-${mm}-${dd}`;
    const dayItems = itemsByDate[dk];
    if (!dayItems || !dayItems.length) return;

    const dayStreams = dayItems.filter(it => it.source === 'stream');
    const dayEvents = dayItems.filter(it => it.source === 'event');
    const stNorm = normMatchTitle(r.streamTitle);
    let targets = [];

    if (stNorm && stNorm !== '(無題)') {
      targets = [...dayStreams, ...dayEvents].filter(it => {
        const itNorm = normMatchTitle(it.title);
        return itNorm && (itNorm === stNorm || (stNorm.length >= 3 && itNorm.includes(stNorm)) || (itNorm.length >= 3 && stNorm.includes(itNorm)));
      });
    }

    if (!targets.length) {
      const isLiveType = /live|ライブ/i.test(normalizeSetlistType(r.type));
      if (isLiveType) {
        const nonTokuten = dayEvents.filter(it => !isTokutenkaiEvent(it.raw));
        if (nonTokuten.length) targets = nonTokuten;
        else if (dayEvents.length) targets = dayEvents;
        else {
          const singSt = dayStreams.filter(it => isSingingStream(it.raw));
          targets = singSt.length ? singSt : dayStreams;
        }
      } else {
        const singSt = dayStreams.filter(it => isSingingStream(it.raw));
        if (singSt.length) targets = singSt;
        else if (dayStreams.length) targets = dayStreams;
        else targets = dayEvents;
      }
    }

    targets.forEach(tgt => {
      partners.forEach(p => tgt._collabSet.add(p));
    });
  });

  items.forEach(it => {
    it.searchCollab = Array.from(it._collabSet).join(' ');
    delete it._collabSet;
  });

  return items;
}

function filterAutoCalItems(rawItems) {
  const qRaw = (document.getElementById('autoCalSearchInput')?.value || '').trim();
  const qTokens = normalizeCalSearchText(qRaw).split(/\s+/).filter(Boolean);
  return rawItems.filter(it => {
    if (autoCalHiddenBaseCats.has(it.baseCat)) return false;
    if (it.source === 'stream') {
      if (autoCalHiddenStreamTags.size > 0 && (it.tags || []).some(t => autoCalHiddenStreamTags.has(t))) {
        return false;
      }
    } else if (it.source === 'event') {
      if (it.fineEventKey && autoCalHiddenEventTypes.has(it.fineEventKey)) return false;
    } else if (it.source === 'full' || it.source === 'short') {
      if (it.fineVideoKey && autoCalHiddenVideoTypes.has(it.fineVideoKey)) return false;
    } else if (it.source === 'release') {
      if (it.fineReleaseKey && autoCalHiddenReleaseTypes.has(it.fineReleaseKey)) return false;
    } else if (it.source === 'youtube') {
      if (it.fineYoutubeKey && autoCalHiddenYoutubeChannels.has(it.fineYoutubeKey)) return false;
    }
    if (qTokens.length > 0) {
      const noteStr = (it.raw && it.raw.note) ? it.raw.note : '';
      const hay = normalizeCalSearchText(`${it.badgeLabel || ''} ${it.title} ${it.sub} ${(it.tags || []).join(' ')} ${it.searchCollab || ''} ${it.tracksSearch || ''} ${noteStr}`);
      if (!qTokens.every(tok => hay.includes(tok))) return false;
    }
    return true;
  });
}

function autoCalToggleBaseCat(catKey) {
  if (autoCalHiddenBaseCats.has(catKey)) {
    autoCalHiddenBaseCats.delete(catKey);
    if (catKey === 'event') autoCalHiddenEventTypes.clear();
    else if (catKey === 'release') autoCalHiddenReleaseTypes.clear();
    else if (catKey === 'youtube') autoCalHiddenYoutubeChannels.clear();
    else if (catKey === 'full' || catKey === 'short') {
      const prefix = catKey === 'full' ? 'Full: ' : 'Short: ';
      Array.from(autoCalHiddenVideoTypes).forEach(k => {
        if (k.startsWith(prefix)) autoCalHiddenVideoTypes.delete(k);
      });
    }
  } else {
    autoCalHiddenBaseCats.add(catKey);
  }
  renderAutoCalFilters();
  renderAutoCalBody();
}

function autoCalToggleStreamTag(tag) {
  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const relatedBaseCats = Array.from(new Set(
    rawItems.filter(it => it.source === 'stream' && (it.tags || []).includes(tag)).map(it => it.baseCat)
  ));
  const allRelatedBaseHidden = relatedBaseCats.length > 0 && relatedBaseCats.every(c => autoCalHiddenBaseCats.has(c));

  if (autoCalHiddenStreamTags.has(tag) || allRelatedBaseHidden) {
    autoCalHiddenStreamTags.delete(tag);
    relatedBaseCats.forEach(c => autoCalHiddenBaseCats.delete(c));
  } else {
    autoCalHiddenStreamTags.add(tag);
  }
  renderAutoCalFilters();
  renderAutoCalBody();
}

function autoCalToggleEventType(evKey) {
  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const allEvKeys = Array.from(new Set(rawItems.filter(it => it.source === 'event').map(it => it.fineEventKey).filter(Boolean)));
  if (autoCalHiddenBaseCats.has('event')) {
    autoCalHiddenBaseCats.delete('event');
    allEvKeys.forEach(k => {
      if (k !== evKey) autoCalHiddenEventTypes.add(k);
      else autoCalHiddenEventTypes.delete(k);
    });
  } else if (autoCalHiddenEventTypes.has(evKey)) {
    autoCalHiddenEventTypes.delete(evKey);
  } else {
    autoCalHiddenEventTypes.add(evKey);
  }
  renderAutoCalFilters();
  renderAutoCalBody();
}

function autoCalToggleVideoType(vidKey) {
  const isFull = vidKey.startsWith('Full: ');
  const baseKey = isFull ? 'full' : 'short';
  const prefix = isFull ? 'Full: ' : 'Short: ';
  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const siblingKeys = Array.from(new Set(
    rawItems.filter(it => it.source === baseKey).map(it => it.fineVideoKey).filter(k => k && k.startsWith(prefix))
  ));
  if (autoCalHiddenBaseCats.has(baseKey)) {
    autoCalHiddenBaseCats.delete(baseKey);
    siblingKeys.forEach(k => {
      if (k !== vidKey) autoCalHiddenVideoTypes.add(k);
      else autoCalHiddenVideoTypes.delete(k);
    });
  } else if (autoCalHiddenVideoTypes.has(vidKey)) {
    autoCalHiddenVideoTypes.delete(vidKey);
  } else {
    autoCalHiddenVideoTypes.add(vidKey);
  }
  renderAutoCalFilters();
  renderAutoCalBody();
}

function autoCalToggleReleaseType(relKey) {
  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const allRelKeys = Array.from(new Set(rawItems.filter(it => it.source === 'release').map(it => it.fineReleaseKey).filter(Boolean)));
  if (autoCalHiddenBaseCats.has('release')) {
    autoCalHiddenBaseCats.delete('release');
    allRelKeys.forEach(k => {
      if (k !== relKey) autoCalHiddenReleaseTypes.add(k);
      else autoCalHiddenReleaseTypes.delete(k);
    });
  } else if (autoCalHiddenReleaseTypes.has(relKey)) {
    autoCalHiddenReleaseTypes.delete(relKey);
  } else {
    autoCalHiddenReleaseTypes.add(relKey);
  }
  renderAutoCalFilters();
  renderAutoCalBody();
}

function autoCalToggleYoutubeChannel(chKey) {
  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const allYtKeys = Array.from(new Set(rawItems.filter(it => it.source === 'youtube').map(it => it.fineYoutubeKey).filter(Boolean)));
  if (autoCalHiddenBaseCats.has('youtube')) {
    autoCalHiddenBaseCats.delete('youtube');
    allYtKeys.forEach(k => {
      if (k !== chKey) autoCalHiddenYoutubeChannels.add(k);
      else autoCalHiddenYoutubeChannels.delete(k);
    });
  } else if (autoCalHiddenYoutubeChannels.has(chKey)) {
    autoCalHiddenYoutubeChannels.delete(chKey);
  } else {
    autoCalHiddenYoutubeChannels.add(chKey);
  }
  renderAutoCalFilters();
  renderAutoCalBody();
}

function autoCalApplyPreset(preset) {
  autoCalHiddenBaseCats.clear();
  autoCalHiddenStreamTags.clear();
  autoCalHiddenEventTypes.clear();
  autoCalHiddenVideoTypes.clear();
  autoCalHiddenReleaseTypes.clear();
  autoCalHiddenYoutubeChannels.clear();
  if (preset === 'none') {
    AUTO_CAL_BASE_CATS.forEach(c => autoCalHiddenBaseCats.add(c.key));
  } else if (preset === 'no_chat') {
    autoCalHiddenBaseCats.add('chat');
  } else if (preset === 'works_events') {
    ['chat', 'game', 'singing', 'project'].forEach(k => autoCalHiddenBaseCats.add(k));
  } else if (preset === 'streams_only') {
    ['full', 'short', 'event', 'release', 'youtube', 'record', 'notice'].forEach(k => autoCalHiddenBaseCats.add(k));
  }
  renderAutoCalFilters();
  renderAutoCalBody();
}

function renderAutoCalendarSection() {
  if (!autoCalCompactModeManual) {
    autoCalCompactMode = isAutoCalMobileViewport();
  }
  autoCalFetchHolidays(autoCalYear);

  const yearLabel = document.getElementById('autoCalYearLabel');
  if (yearLabel) yearLabel.textContent = `${autoCalYear}年`;

  ['month', 'year'].forEach(m => {
    const b = document.getElementById(`autoCalViewBtn-${m}`);
    if (b) b.className = autoCalViewMode === m ? 'seg-btn-on' : 'seg-btn-off';
  });
  const btnNormal = document.getElementById('autoCalStyleBtn-normal');
  const btnCompact = document.getElementById('autoCalStyleBtn-compact');
  if (btnNormal) btnNormal.className = !autoCalCompactMode ? 'seg-btn-on' : 'seg-btn-off';
  if (btnCompact) btnCompact.className = autoCalCompactMode ? 'seg-btn-on' : 'seg-btn-off';

  const isMonthGrid = autoCalViewMode === 'month';
  const monthNavWrap = document.getElementById('calMonthNavWrap');
  if (monthNavWrap) monthNavWrap.classList.toggle('hidden', !isMonthGrid);

  const tp = document.getElementById('autoCalThumbPanel');
  if (tp) tp.classList.toggle('hidden', !!autoCalCompactMode);

  const monthPillsEl = document.getElementById('autoCalMonthPills');
  if (monthPillsEl) {
    monthPillsEl.innerHTML = Array.from({ length: 12 }, (_, i) => {
      const m = i + 1;
      const active = m === autoCalMonth;
      const cls = active
        ? 'px-1.5 py-0.5 text-[11px] font-bold text-purple-700 border-b-2 border-purple-600 cursor-pointer whitespace-nowrap shrink-0'
        : 'px-1.5 py-0.5 text-[11px] font-bold text-slate-600 hover:text-purple-700 border-b-2 border-transparent cursor-pointer whitespace-nowrap shrink-0';
      return `<button type="button" ${active ? 'data-cal-month-active="1"' : ''} onclick="autoCalSelectMonth(${m})" class="${cls}">${m}月</button>`;
    }).join('');
    requestAnimationFrame(() => {
      const activeBtn = monthPillsEl.querySelector('[data-cal-month-active="1"]');
      if (activeBtn && monthPillsEl.scrollWidth > monthPillsEl.clientWidth) {
        const targetLeft = activeBtn.offsetLeft - (monthPillsEl.clientWidth - activeBtn.offsetWidth) / 2;
        monthPillsEl.scrollLeft = Math.max(0, targetLeft);
      }
    });
  }

  syncAutoCalFullscreenUI();
  renderAutoCalThumbFilters();
  renderAutoCalFilters();
  renderAutoCalBody();
}

function renderAutoCalFilters() {
  const rawItems = getAutoCalYearRawItems(autoCalYear);

  const baseWrap = document.getElementById('autoCalBaseFilters');
  if (baseWrap) {
    baseWrap.innerHTML = AUTO_CAL_BASE_CATS.map(cat => {
      const cnt = rawItems.filter(it => it.baseCat === cat.key).length;
      const active = !autoCalHiddenBaseCats.has(cat.key);
      return `<button type="button" onclick="autoCalToggleBaseCat('${cat.key}')" class="px-2.5 py-0.5 rounded-[3px] text-[11px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(resolveCalCatThemeColor(cat), active)}">${escapeHtml(cat.label)} (${cnt})</button>`;
    }).join('');
  }

  const fineWrap = document.getElementById('autoCalFineWrap');
  if (fineWrap) fineWrap.classList.toggle('hidden', !autoCalFineFilterOpen);
  const fineOffCount = autoCalHiddenStreamTags.size + autoCalHiddenEventTypes.size + autoCalHiddenVideoTypes.size + autoCalHiddenReleaseTypes.size + autoCalHiddenYoutubeChannels.size;
  const fineBtn = document.getElementById('autoCalFineToggleBtn');
  if (fineBtn) {
    fineBtn.textContent = `＋ 細かい分類${fineOffCount > 0 ? ` (${fineOffCount}件OFF)` : ''} ${autoCalFineFilterOpen ? '▴' : '▾'}`;
  }

  const tagWrap = document.getElementById('autoCalStreamTagFilters');
  if (tagWrap) {
    const tagCounts = {};
    const tagBaseCats = {};
    rawItems.filter(it => it.source === 'stream').forEach(it => {
      (it.tags || []).forEach(t => {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
        if (!tagBaseCats[t]) tagBaseCats[t] = new Set();
        tagBaseCats[t].add(it.baseCat);
      });
    });
    const tagEntries = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
    tagWrap.innerHTML = tagEntries.length
      ? tagEntries.map(([tag, cnt]) => {
          const bSet = tagBaseCats[tag] || new Set();
          const baseAllOff = bSet.size > 0 && Array.from(bSet).every(c => autoCalHiddenBaseCats.has(c));
          const active = !baseAllOff && !autoCalHiddenStreamTags.has(tag);
          const c = getStreamCatColor(tag);
          return `<button type="button" onclick="autoCalToggleStreamTag('${escapeJsAttr(tag)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(c, active)}">${escapeHtml(tag)} (${cnt})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">データなし</span>';
  }

  const evWrap = document.getElementById('autoCalEventTypeFilters');
  if (evWrap) {
    const evCounts = {};
    rawItems.filter(it => it.source === 'event').forEach(it => {
      const k = it.fineEventKey;
      if (k) evCounts[k] = (evCounts[k] || 0) + 1;
    });
    const evEntries = Object.entries(evCounts).sort((a, b) => b[1] - a[1]);
    evWrap.innerHTML = evEntries.length
      ? evEntries.map(([k, cnt]) => {
          const evCol = getEventTypeColor(k);
          const active = !autoCalHiddenBaseCats.has('event') && !autoCalHiddenEventTypes.has(k);
          return `<button type="button" onclick="autoCalToggleEventType('${escapeJsAttr(k)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(evCol, active)}">${escapeHtml(k)} (${cnt})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">データなし</span>';
  }

  const vidWrap = document.getElementById('autoCalVideoTypeFilters');
  if (vidWrap) {
    const vidCounts = {};
    rawItems.filter(it => it.source === 'full' || it.source === 'short').forEach(it => {
      const k = it.fineVideoKey;
      if (k) vidCounts[k] = (vidCounts[k] || 0) + 1;
    });
    const vidEntries = Object.entries(vidCounts).sort((a, b) => a[0].localeCompare(b[0], 'ja'));
    vidWrap.innerHTML = vidEntries.length
      ? vidEntries.map(([k, cnt]) => {
          const isFull = k.startsWith('Full: ');
          const bKey = isFull ? 'full' : 'short';
          const subTp = k.replace(/^(?:Full|Short):\s*/, '');
          const col = isFull ? getFullTypeColor(subTp) : getShortCatColor(subTp);
          const active = !autoCalHiddenBaseCats.has(bKey) && !autoCalHiddenVideoTypes.has(k);
          return `<button type="button" onclick="autoCalToggleVideoType('${escapeJsAttr(k)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(col, active)}">${escapeHtml(k)} (${cnt})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">データなし</span>';
  }

  const relWrap = document.getElementById('autoCalReleaseTypeFilters');
  if (relWrap) {
    const relCounts = {};
    rawItems.filter(it => it.source === 'release').forEach(it => {
      const k = it.fineReleaseKey;
      if (k) relCounts[k] = (relCounts[k] || 0) + 1;
    });
    const relEntries = Object.entries(relCounts).sort((a, b) => b[1] - a[1]);
    relWrap.innerHTML = relEntries.length
      ? relEntries.map(([k, cnt]) => {
          const relCol = getReleaseTypeColor(k);
          const active = !autoCalHiddenBaseCats.has('release') && !autoCalHiddenReleaseTypes.has(k);
          return `<button type="button" onclick="autoCalToggleReleaseType('${escapeJsAttr(k)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(relCol, active)}">${escapeHtml(k)} (${cnt})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">データなし</span>';
  }

  const ytWrap = document.getElementById('autoCalYoutubeChannelFilters');
  if (ytWrap) {
    const ytCounts = {};
    rawItems.filter(it => it.source === 'youtube').forEach(it => {
      const k = it.fineYoutubeKey;
      if (k) ytCounts[k] = (ytCounts[k] || 0) + 1;
    });
    const ytEntries = Object.entries(ytCounts).sort((a, b) => b[1] - a[1]);
    ytWrap.innerHTML = ytEntries.length
      ? ytEntries.map(([k, cnt]) => {
          const ytCol = getYoutubeChannelColor(k);
          const active = !autoCalHiddenBaseCats.has('youtube') && !autoCalHiddenYoutubeChannels.has(k);
          return `<button type="button" onclick="autoCalToggleYoutubeChannel('${escapeJsAttr(k)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${buildCalFilterPillStyle(ytCol, active)}">${escapeHtml(k)} (${cnt})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">データなし</span>';
  }

  const filterStatus = document.getElementById('autoCalFilterStatusSpan');
  if (filterStatus) {
    const hiddenCount = autoCalHiddenBaseCats.size + fineOffCount;
    filterStatus.textContent = hiddenCount > 0 ? `${hiddenCount}件OFF` : '全ON';
  }
}

function renderAutoCalBody() {
  const container = document.getElementById('autoCalBodyContainer');
  if (!container) return;

  const rawItems = getAutoCalYearRawItems(autoCalYear);
  const visibleItems = filterAutoCalItems(rawItems);

  window._autoCalItemsByUid = {};
  window._autoCalItemsByDate = {};
  visibleItems.forEach(it => {
    window._autoCalItemsByUid[it.uid] = it;
    if (!window._autoCalItemsByDate[it.dateKey]) window._autoCalItemsByDate[it.dateKey] = [];
    window._autoCalItemsByDate[it.dateKey].push(it);
  });
  Object.values(window._autoCalItemsByDate).forEach(arr => {
    arr.sort((a, b) => {
      // Record（節目・記念）と Release は同日セルの上段に表示
      const prio = x => x.source === 'record' ? 0 : (x.source === 'release' ? 1 : (x.source === 'notice' ? 2 : 3));
      const pA = prio(a);
      const pB = prio(b);
      if (pA !== pB) return pA - pB;
      return a.sortKey.localeCompare(b.sortKey);
    });
  });

  container.innerHTML = autoCalViewMode === 'month'
    ? buildAutoCalMonthHtml(autoCalYear, autoCalMonth)
    : buildAutoCalYearHtml(autoCalYear);
  updateAutoCalFsToolsBtnUI();
}

function buildAutoCalMonthHtml(year, month) {
  const firstDow = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const dows = ['日', '月', '火', '水', '木', '金', '土'];

  const compactTblCls = autoCalCompactMode ? ' cal-is-compact' : '';
  let html = `<table class="cal-month-table${compactTblCls} text-xs">
    <thead>
      <tr>`;
  dows.forEach((d, idx) => {
    const colCls = idx === 0 ? 'text-rose-600' : (idx === 6 ? 'text-sky-600' : '');
    html += `<th class="cal-sticky-dow py-2 px-1 text-center font-black ${colCls}">${d}</th>`;
  });
  html += `</tr></thead><tbody>`;

  let day = 1;
  const totalCells = Math.ceil((firstDow + daysInMonth) / 7) * 7;
  for (let cellIdx = 0; cellIdx < totalCells; cellIdx++) {
    if (cellIdx % 7 === 0) html += `<tr>`;
    const dow = cellIdx % 7;

    const isCompact = autoCalCompactMode;
    const cellHeightCls = isCompact ? 'h-20 p-1' : 'h-28 p-1.5';
    const listGapCls = isCompact ? 'space-y-0.5' : 'space-y-1';

    if (cellIdx < firstDow || day > daysInMonth) {
      html += `<td class="cal-hatch ${isCompact ? 'h-20' : 'h-28'} align-top"></td>`;
    } else {
      const d = day++;
      const mm = String(month).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const dateKey = `${year}-${mm}-${dd}`;
      const holName = autoCalHolidays[dateKey];
      const isRed = dow === 0 || !!holName;
      const isBlue = !isRed && dow === 6;
      const bgCls = isRed ? 'cal-sun' : (isBlue ? 'cal-sat' : '');
      const numCls = isRed ? 'text-rose-600' : (isBlue ? 'text-sky-600' : 'text-slate-700');
      const dayItems = (window._autoCalItemsByDate && window._autoCalItemsByDate[dateKey]) || [];

      html += `<td class="cal-month-cell ${cellHeightCls} align-top transition cursor-pointer ${bgCls}" onclick="openAutoCalDayModal('${dateKey}')" title="${year}/${mm}/${dd} の活動一覧を表示">
        <div class="flex items-center justify-between gap-1 ${isCompact ? 'mb-0.5' : 'mb-1'}">
          <span class="font-black ${isCompact ? 'text-[11px]' : 'text-xs'} hover:underline ${numCls}">${d}</span>
          ${holName ? `<span class="cal-hol-label text-[9px] font-bold text-rose-500 truncate text-right">${escapeHtml(holName)}</span>` : ''}
        </div>
        <div class="${listGapCls}">
          ${dayItems.map(it => renderAutoCalChipHtml(it, false)).join('')}
        </div>
      </td>`;
    }
    if (cellIdx % 7 === 6) html += `</tr>`;
  }
  html += `</tbody></table>`;
  return html;
}

function buildAutoCalYearHtml(year) {
  const isCompact = autoCalCompactMode;
  let html = `<table class="cal-table${isCompact ? ' cal-is-compact' : ''} text-xs border-collapse">
    <colgroup>
      <col style="width:38px;" />
      ${Array.from({ length: 12 }, () => '<col style="width:156px;" />').join('')}
    </colgroup>
    <thead>
      <tr>
        <th class="cal-sticky-corner py-2 px-1 text-center font-black">日</th>`;
  for (let m = 1; m <= 12; m++) {
    html += `<th class="cal-sticky-month py-2 px-2 text-center font-black border-l border-purple-100 cursor-pointer hover:underline" onclick="autoCalDrillIntoMonth(${m})" title="${m}月の月間表示へ切替">${m}月</th>`;
  }
  html += `</tr></thead><tbody>`;

  for (let d = 1; d <= 31; d++) {
    const isMilestone = d % 5 === 0;
    const rowCls = isMilestone ? 'cal-milestone-row' : '';
    const dayNumCls = isMilestone ? 'font-black text-purple-700' : 'font-bold text-slate-600';
    html += `<tr class="${rowCls}">
      <th class="cal-sticky-day py-1.5 px-1 text-center font-mono text-[11px] border-t border-slate-100 ${dayNumCls}">${d}</th>`;

    for (let m = 1; m <= 12; m++) {
      const dateObj = new Date(year, m - 1, d);
      const isValid = dateObj.getFullYear() === year && dateObj.getMonth() === m - 1 && dateObj.getDate() === d;
      if (!isValid) {
        html += `<td class="cal-hatch border-t border-l border-slate-100"></td>`;
        continue;
      }

      const mm = String(m).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const dateKey = `${year}-${mm}-${dd}`;
      const dow = dateObj.getDay();
      const holName = autoCalHolidays[dateKey];
      const isRed = dow === 0 || !!holName;
      const isBlue = !isRed && dow === 6;
      const bgCls = isRed ? 'cal-sun' : (isBlue ? 'cal-sat' : '');
      const dayItems = (window._autoCalItemsByDate && window._autoCalItemsByDate[dateKey]) || [];

      html += `<td class="cal-cell-valid border-t border-l border-slate-100 p-1 align-top cursor-pointer ${bgCls}" onclick="openAutoCalDayModal('${dateKey}')">
        ${holName ? `<div class="cal-hol-label text-[9px] font-bold text-rose-500 text-right truncate mb-0.5">${escapeHtml(holName)}</div>` : ''}
        <div class="${isCompact ? 'space-y-0.5' : 'space-y-1'}">
          ${dayItems.map(it => renderAutoCalChipHtml(it, true)).join('')}
        </div>
      </td>`;
    }
    html += `</tr>`;
  }
  html += `</tbody></table>`;
  return html;
}

function openAutoCalItemDetail(uid) {
  const it = window._autoCalItemsByUid && window._autoCalItemsByUid[uid];
  if (!it || !it.raw) return;
  openDirectRecordDetail(it.source, it.raw);
}

function openAutoCalDayModal(dateKey) {
  const items = (window._autoCalItemsByDate && window._autoCalItemsByDate[dateKey]) || [];
  const [y, m, d] = dateKey.split('-').map(Number);
  const dows = ['日', '月', '火', '水', '木', '金', '土'];
  const dowStr = dows[new Date(y, m - 1, d).getDay()];
  const holName = autoCalHolidays[dateKey];
  const titleStr = `${y}年${m}月${d}日 (${dowStr})${holName ? ` · ${holName}` : ''}`;

  const html = items.length
    ? `<div class="divide-y divide-slate-100">
        ${items.map(it => {
          const isExcl = !!it.isExcluded;
          const meta = getCalItemUnifiedMeta(it);
          const badgeStyle = isExcl
            ? 'background-color:#94a3b8; color:#ffffff;'
            : `background-color:${meta.badgeBg || meta.color}; color:${meta.badgeFg || '#ffffff'};`;
          let thumbHtml = '';
          if (!isExcl) {
            if (it.source === 'release' && it.raw && String(it.raw.thumb || '').trim()) {
              thumbHtml = renderCalModalReleaseThumbHtml(it.raw.thumb, it.title, it.raw.thumbPos, it.raw._uid, it.raw.url || '');
            } else if ((it.source === 'stream' || it.source === 'event' || it.source === 'record' || it.source === 'notice') && it.raw && String(it.raw.thumb || '').trim()) {
              thumbHtml = renderStreamThumbHtml(it.raw.thumb, it.title, it.raw.thumbPos, it.raw._uid);
            } else if ((it.source === 'full' || it.source === 'short' || it.source === 'youtube') && it.raw && (String(it.raw.url || '').trim() || String(it.raw.thumbUrl || '').trim())) {
              thumbHtml = renderVideoThumbHtml(it.raw.url, it.title, it.raw.thumbUrl, it.raw.thumbPos, it.raw._uid);
            }
          }
          const cleanTitle = String(it.title || '').replace(/\r?\n+/g, ' ').trim();
          return `<div onclick="openAutoCalItemDetail('${escapeJsAttr(it.uid)}')" class="py-2.5 px-1.5 flex items-center gap-2.5 hover:bg-purple-50/40 cursor-pointer transition ${isExcl ? 'opacity-65' : ''}" title="クリックで詳細を表示">
            ${thumbHtml}
            <div class="min-w-0 flex-1">
              <div class="flex items-start gap-1.5">
                <span class="cal-compact-badge mt-0.5" style="${badgeStyle}">${escapeHtml(meta.badge)}</span>
                <div class="detail-title-clamp font-bold text-slate-800" title="${escapeHtml(cleanTitle)}">${renderExcludedTitleHtml(cleanTitle, isExcl, '回数除外')}</div>
              </div>
              ${(it.source === 'record' || it.source === 'notice')
                ? `${it.typeSub ? `<div class="mt-0.5 text-[10.5px] font-mono font-semibold text-slate-500">${escapeHtml(it.typeSub)}</div>` : ''}${it.recordMemo ? `<div class="mt-1 flex items-baseline gap-1.5 text-[11px] text-slate-600 leading-relaxed"><span class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 text-slate-600 font-mono font-bold text-[9.5px] shrink-0">Memo</span><span class="break-words">${escapeHtml(it.recordMemo)}</span></div>` : ''}`
                : `<div class="mt-1 flex flex-wrap items-center gap-1.5">
                ${renderColoredBadge(it.typeSub || it.sub, meta.color)}
                ${it.collabRaw ? renderCollabPartnerBadge(it.collabRaw) : ''}`}
                ${(() => {
                  const btns = [];
                  if (it.source === 'stream' && it.raw) {
                    const arcUrl = typeof resolveStreamArchiveUrl === 'function' ? resolveStreamArchiveUrl(it.raw) : String(it.raw.url || '').trim();
                    if (arcUrl) {
                      btns.push(`<a href="${escapeHtml(arcUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-[3px] text-[10px] font-bold ev-setlist-btn transition whitespace-nowrap">アーカイブ ↗</a>`);
                    }
                    if (typeof getStreamLinkedSetlist === 'function') {
                      const sl = getStreamLinkedSetlist(it.raw);
                      if (sl.length > 0) {
                        btns.push(`<button type="button" onclick="event.stopPropagation(); openStreamSetlistModal('${escapeJsAttr(it.raw._uid)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${sl.length}) ›</button>`);
                      }
                    }
                    return btns.join('');
                  } else if (it.source === 'event' && it.raw && typeof getEventLinkedSetlistByDate === 'function') {
                    if (String(it.raw.url || '').trim()) {
                      btns.push(`<a href="${escapeHtml(String(it.raw.url).trim())}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-[3px] text-[10px] font-bold ev-setlist-btn transition whitespace-nowrap">詳細リンク ↗</a>`);
                    }
                    const sl = getEventLinkedSetlistByDate(it.raw.dateStr, it.raw);
                    if (sl.length > 0) {
                      btns.push(`<button type="button" onclick="event.stopPropagation(); openEventSetlistModal('${escapeJsAttr(it.raw.dateStr)}', '${escapeJsAttr(cleanTitle)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${sl.length}) ›</button>`);
                    }
                    return btns.join('');
                  } else if (it.source === 'release' && it.raw && typeof openSingleReleaseModal === 'function') {
                    const trs = getReleaseEffectiveTracks(it.raw);
                    if (trs.length > 0) {
                      return `<button type="button" onclick="event.stopPropagation(); openSingleReleaseModal('${escapeJsAttr(it.raw._uid)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">収録曲 (${trs.length}) ›</button>`;
                    }
                  }
                  return '';
                })()}
              ${(it.source === 'record' || it.source === 'notice') ? '' : '</div>'}
            </div>
            <span class="text-xs font-bold text-purple-600 shrink-0">詳細 ›</span>
          </div>`;
        }).join('')}
      </div>`
    : '<div class="py-8 text-center text-slate-400">データなし</div>';

  openDetailModal(titleStr, `${items.length}件`, html);
}
