// =========================================================================
// 16. TAB 7: 📅 自動連携カレンダー（Excelデータ自動マッピング）
// =========================================================================
function isAutoCalMobileViewport() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia) return window.matchMedia('(max-width: 767px)').matches;
  return window.innerWidth < 768;
}
let autoCalViewMode = 'month'; // 'month' | 'year'
let autoCalCompactMode = isAutoCalMobileViewport(); // true: 1行コンパクト表示, false: 通常表示(サムネ切替可)
let autoCalCompactModeManual = false;
let autoCalYear = 2026;
let autoCalMonth = new Date().getMonth() + 1;
let autoCalFilterOpen = false;
let autoCalThumbPanelOpen = false;
let autoCalFullscreen = false;
let autoCalHolidays = {};
let autoCalHolidaysLoaded = false;

const autoCalHiddenSources = new Set(); // 'full' | 'short' | 'event' | 'stream'
const autoCalHiddenStreamTags = new Set(); // 配信タグ単位の非表示管理

// サムネイル表示の種別・配信タグ別制御（デフォルト：雑談・歌枠・スペース・YoutubeLiveはサムネOFF）
const AUTO_CAL_DEFAULT_THUMB_HIDDEN_TAGS = ['雑談', '歌枠', 'スペース', 'youtubelive'];
function normalizeCalTagKey(tag) {
  return String(tag || '').trim().toLowerCase();
}
const autoCalThumbHiddenSources = new Set(); // 'full' | 'short' | 'event' | 'stream'
const autoCalThumbHiddenStreamTags = new Set(AUTO_CAL_DEFAULT_THUMB_HIDDEN_TAGS);

const AUTO_CAL_SOURCES = [
  { key: 'stream', label: '配信',      emoji: '🎙️', color: '#9333ea' },
  { key: 'full',   label: 'Full動画',  emoji: '🎵', color: '#d946ef' },
  { key: 'short',  label: 'Short動画', emoji: '💿', color: '#0ea5e9' },
  { key: 'event',  label: 'イベント',  emoji: '⭐', color: '#ec4899' }
];

async function autoCalFetchHolidays(targetYear = null) {
  try {
    if (!autoCalHolidaysLoaded) {
      autoCalHolidaysLoaded = true;
      const res = await fetch('https://holidays-jp.github.io/api/v1/date.json');
      if (res.ok) Object.assign(autoCalHolidays, await res.json());
      const yearsToFetch = [2020, 2021, 2022, 2023, 2024, 2025];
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
  if (txt) txt.textContent = autoCalFullscreen ? '全画面終了' : '全画面';
  if (btn) {
    btn.className = autoCalFullscreen
      ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-700 bg-purple-700 hover:bg-purple-800 text-[11px] font-bold text-white cursor-pointer whitespace-nowrap shrink-0 shadow-sm'
      : 'inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-800 cursor-pointer whitespace-nowrap shrink-0';
  }
}

function setAutoCalFullscreen(flag) {
  autoCalFullscreen = !!flag;
  syncAutoCalFullscreenUI();
}

function toggleAutoCalFullscreen() {
  setAutoCalFullscreen(!autoCalFullscreen);
}

window.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || !autoCalFullscreen) return;
  const lb = document.getElementById('imageLightboxOverlay');
  if (lb && !lb.classList.contains('hidden')) {
    lb.classList.add('hidden');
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

function toggleAutoCalThumbPanel() {
  autoCalThumbPanelOpen = !autoCalThumbPanelOpen;
  if (autoCalThumbPanelOpen && autoCalFilterOpen) {
    autoCalFilterOpen = false;
    const fp = document.getElementById('autoCalFilterPanel');
    const fc = document.getElementById('autoCalFilterChevron');
    if (fp) fp.classList.add('hidden');
    if (fc) fc.textContent = '▼';
  }
  const panel = document.getElementById('autoCalThumbPanel');
  const chev = document.getElementById('autoCalThumbChevron');
  if (panel) panel.classList.toggle('hidden', !autoCalThumbPanelOpen);
  if (chev) chev.textContent = autoCalThumbPanelOpen ? '▲' : '▼';
}

function shouldShowAutoCalItemThumb(it) {
  if (!it || it.isExcluded) return false;
  if (autoCalThumbHiddenSources.has(it.source)) return false;
  if (it.source === 'stream') {
    const tags = Array.isArray(it.tags) ? it.tags : [];
    if (tags.length > 0 && tags.every(t => autoCalThumbHiddenStreamTags.has(normalizeCalTagKey(t)))) {
      return false;
    }
  }
  return true;
}

function autoCalToggleThumbSource(srcKey) {
  if (autoCalThumbHiddenSources.has(srcKey)) autoCalThumbHiddenSources.delete(srcKey);
  else autoCalThumbHiddenSources.add(srcKey);
  renderAutoCalThumbFilters();
  renderAutoCalBody();
}

function autoCalToggleThumbStreamTag(tag) {
  const key = normalizeCalTagKey(tag);
  if (autoCalThumbHiddenStreamTags.has(key)) {
    autoCalThumbHiddenStreamTags.delete(key);
    // 配信タグサムネをONにしたら、大分類の「配信」サムネも自動でONにする
    autoCalThumbHiddenSources.delete('stream');
  } else {
    autoCalThumbHiddenStreamTags.add(key);
  }
  renderAutoCalThumbFilters();
  renderAutoCalBody();
}

function autoCalApplyThumbPreset(preset) {
  autoCalThumbHiddenSources.clear();
  autoCalThumbHiddenStreamTags.clear();
  if (preset === 'none') {
    AUTO_CAL_SOURCES.forEach(s => autoCalThumbHiddenSources.add(s.key));
    const rawItems = getAutoCalYearRawItems(autoCalYear);
    rawItems.filter(it => it.source === 'stream').forEach(it => {
      (it.tags || []).forEach(t => autoCalThumbHiddenStreamTags.add(normalizeCalTagKey(t)));
    });
  } else if (preset === 'default' || preset === 'no_chat') {
    AUTO_CAL_DEFAULT_THUMB_HIDDEN_TAGS.forEach(k => autoCalThumbHiddenStreamTags.add(k));
  } else if (preset === 'works_events') {
    autoCalThumbHiddenSources.add('stream');
  }
  renderAutoCalThumbFilters();
  renderAutoCalBody();
}

function getAutoCalItemThumbUrl(it) {
  if (!it || !it.raw) return '';
  if (it.source === 'stream' || it.source === 'event') {
    return String(it.raw.thumb || '').trim();
  }
  if (it.source === 'full' || it.source === 'short') {
    if (typeof getVideoThumbnailInfo === 'function') {
      const info = getVideoThumbnailInfo(it.raw.url, it.raw.thumbUrl);
      return String(info.thumbUrl || '').trim();
    }
    return String(it.raw.thumbUrl || '').trim();
  }
  return '';
}

function renderAutoCalThumbFilters() {
  const rawItems = getAutoCalYearRawItems(autoCalYear);

  const srcWrap = document.getElementById('autoCalThumbSourceFilters');
  if (srcWrap) {
    srcWrap.innerHTML = AUTO_CAL_SOURCES.map(src => {
      const thumbCnt = rawItems.filter(it => !it.isExcluded && it.source === src.key && getAutoCalItemThumbUrl(it) !== '').length;
      const hidden = autoCalThumbHiddenSources.has(src.key);
      const style = !hidden
        ? `background-color:${src.color}; color:#ffffff; border:1px solid ${src.color};`
        : `background-color:transparent; color:${getReadableTagTextColor(src.color)}; border:1px solid ${src.color}55; opacity:0.55;`;
      return `<button type="button" onclick="autoCalToggleThumbSource('${src.key}')" class="px-2.5 py-0.5 rounded-[3px] text-[11px] font-bold cursor-pointer" style="${style}">${escapeHtml(src.label)} (${thumbCnt})</button>`;
    }).join('');
  }

  const tagWrap = document.getElementById('autoCalThumbStreamTagFilters');
  if (tagWrap) {
    const tagCounts = {};
    const tagThumbCounts = {};
    rawItems.filter(it => it.source === 'stream').forEach(it => {
      const hasThumb = !it.isExcluded && getAutoCalItemThumbUrl(it) !== '';
      (it.tags || []).forEach(t => {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
        if (hasThumb) tagThumbCounts[t] = (tagThumbCounts[t] || 0) + 1;
      });
    });
    const tagEntries = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
    tagWrap.innerHTML = tagEntries.length
      ? tagEntries.map(([tag]) => {
          const hidden = autoCalThumbHiddenSources.has('stream') || autoCalThumbHiddenStreamTags.has(normalizeCalTagKey(tag));
          const c = getStreamCatColor(tag);
          const tCnt = tagThumbCounts[tag] || 0;
          const style = !hidden
            ? `background-color:${c}; color:#ffffff; border:1px solid ${c};`
            : `background-color:transparent; color:${getReadableTagTextColor(c)}; border:1px solid ${c}55; opacity:0.55;`;
          const safeTag = escapeJsAttr(tag);
          return `<button type="button" onclick="autoCalToggleThumbStreamTag('${safeTag}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${style}">${escapeHtml(tag)} (${tCnt})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">配信データなし</span>';
  }

  const btnText = document.getElementById('autoCalThumbBtnText');
  const toggleBtn = document.getElementById('autoCalThumbToggleBtn');
  if (btnText) {
    const streamTagSet = new Set();
    rawItems.filter(it => it.source === 'stream').forEach(it => { (it.tags || []).forEach(t => streamTagSet.add(t)); });
    const streamTags = Array.from(streamTagSet);

    let onCount = 0;
    let offCount = 0;
    AUTO_CAL_SOURCES.filter(s => s.key !== 'stream').forEach(s => {
      if (autoCalThumbHiddenSources.has(s.key)) offCount += 1;
      else onCount += 1;
    });
    if (streamTags.length > 0) {
      streamTags.forEach(tag => {
        const isOff = autoCalThumbHiddenSources.has('stream') || autoCalThumbHiddenStreamTags.has(normalizeCalTagKey(tag));
        if (isOff) offCount += 1;
        else onCount += 1;
      });
    } else {
      if (autoCalThumbHiddenSources.has('stream')) offCount += 1;
      else onCount += 1;
    }

    if (offCount === 0) btnText.textContent = `サムネ (${onCount}件ON)`;
    else if (onCount === 0) btnText.textContent = `サムネ (${offCount}件OFF)`;
    else btnText.textContent = `サムネ (ON ${onCount} / OFF ${offCount})`;

    if (toggleBtn) {
      const hiddenCls = autoCalCompactMode ? 'hidden ' : '';
      toggleBtn.className = hiddenCls + (onCount === 0
        ? 'inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-slate-500 cursor-pointer whitespace-nowrap shrink-0'
        : 'inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-purple-200 bg-purple-50/70 hover:bg-purple-100 text-[11px] font-bold text-purple-800 cursor-pointer whitespace-nowrap shrink-0');
    }
  }
}

// ライトモード用：背景色（日曜ピンク・土曜ブルー等）と混ざってグレーに濁らないよう白ベースの不透明パステル色を生成
function blendHexWithWhite(hex, ratio = 0.10) {
  const m = String(hex || '#7c3aed').trim().match(/^#?([0-9a-fA-F]{6})/);
  if (!m) return '#f5f2ff';
  const raw = m[1];
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  const mix = c => Math.round(255 * (1 - ratio) + c * ratio).toString(16).padStart(2, '0');
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}

// コンパクト表示用の色・種別バッジ判定（雑談＝エメラルド、Full＝パープル、Short＝ブルー、Event＝ローズ、ゲーム＝シアン、歌枠＝アンバー、企画＝ピンク）
const AUTO_CAL_COMPACT_PALETTE = {
  full:    { badge: 'Full',   color: '#7c3aed', lightBg: '#f4f0ff', darkBg: 'rgba(139, 92, 246, 0.20)' },
  short:   { badge: 'Short',  color: '#2563eb', lightBg: '#ecf3ff', darkBg: 'rgba(59, 130, 246, 0.20)' },
  event:   { badge: 'Live',   color: '#e11d48', lightBg: '#fff0f3', darkBg: 'rgba(244, 63, 94, 0.20)' },
  chat:    { badge: '雑談',   color: '#10b981', lightBg: '#ecfdf5', darkBg: 'rgba(16, 185, 129, 0.18)' },
  game:    { badge: 'ゲーム', color: '#06b6d4', lightBg: '#ecfeff', darkBg: 'rgba(6, 182, 212, 0.18)' },
  singing: { badge: '歌枠',   color: '#f59e0b', lightBg: '#fffbeb', darkBg: 'rgba(245, 158, 11, 0.18)' },
  project: { badge: '企画',   color: '#ec4899', lightBg: '#fdf2f8', darkBg: 'rgba(236, 72, 153, 0.18)' }
};

function getCompactEventBadgeLabel(ev) {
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

function getCompactCalItemMeta(it) {
  if (!it) return AUTO_CAL_COMPACT_PALETTE.chat;
  if (it.source === 'full') return AUTO_CAL_COMPACT_PALETTE.full;
  if (it.source === 'short') return AUTO_CAL_COMPACT_PALETTE.short;
  if (it.source === 'event') {
    return { ...AUTO_CAL_COMPACT_PALETTE.event, badge: getCompactEventBadgeLabel(it.raw) };
  }
  // 配信：歌枠 / ゲーム / 雑談（スペース・YoutubeLive含む） / 企画（それ以外の全部）
  const tags = Array.isArray(it.tags) ? it.tags : [];
  if (tags.some(t => /歌枠|カラオケ|弾き語り/i.test(t)) || (it.raw && typeof isSingingStream === 'function' && isSingingStream(it.raw))) {
    return AUTO_CAL_COMPACT_PALETTE.singing;
  }
  if (tags.some(t => /ゲーム/i.test(t))) {
    return AUTO_CAL_COMPACT_PALETTE.game;
  }
  const CHAT_EQUIV_TAG_RE = /^(雑談|スペース|space|youtubelive|youtube\s*live)$/i;
  const NEUTRAL_META_TAG_RE = /^(別枠|削除済)$/i;
  const hasProjectTag = tags.some(t => {
    const s = String(t || '').trim();
    return s !== '' && !CHAT_EQUIV_TAG_RE.test(s) && !NEUTRAL_META_TAG_RE.test(s);
  });
  if (!hasProjectTag) {
    return AUTO_CAL_COMPACT_PALETTE.chat;
  }
  return AUTO_CAL_COMPACT_PALETTE.project;
}

function renderAutoCalCompactChipHtml(it) {
  const isExcl = !!it.isExcluded;
  const meta = getCompactCalItemMeta(it);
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
    : `background-color:${meta.color}; color:#ffffff;`;
  const titleCls = isExcl
    ? 'line-through text-slate-400 font-medium'
    : 'font-semibold text-slate-800';

  return `<button type="button" onclick="event.stopPropagation(); openAutoCalItemDetail('${escapeJsAttr(it.uid)}')" class="cal-item-chip-compact w-full${isExcl ? ' cal-item-excluded' : ''}" style="${chipStyle}" title="[${escapeHtml(meta.badge)}] ${safeTitle}${safeSub ? ` (${safeSub}${tipSuffix})` : tipSuffix}">
    <span class="cal-compact-badge" style="${badgeStyle}">${escapeHtml(meta.badge)}</span>
    <span class="min-w-0 flex-1 truncate ${titleCls}">${safeTitle}</span>
  </button>`;
}

function renderAutoCalChipHtml(it, isYearView = false) {
  if (autoCalCompactMode) {
    return renderAutoCalCompactChipHtml(it);
  }
  const isExcl = !!it.isExcluded;
  const thumbSrc = (!isExcl && shouldShowAutoCalItemThumb(it)) ? getAutoCalItemThumbUrl(it) : '';
  const safeTitle = escapeHtml(it.title);
  const safeSub = escapeHtml(it.sub);
  const safeTypeSub = escapeHtml(it.typeSub || it.sub);
  const collabInlineHtml = it.collabRaw
    ? `<span class="text-slate-400 mx-0.5">·</span><span class="cal-collab-sub">コラボ:${escapeHtml(it.collabRaw)}</span>`
    : '';
  const tipSuffix = isExcl ? ' · 回数除外' : '';
  const normalBg = isDarkMode() ? `${it.color}22` : blendHexWithWhite(it.color, 0.10);
  const style = isExcl ? '' : `background-color:${normalBg}; color:${it.color}; border-left-color:${it.color};`;

  if (thumbSrc) {
    const safeSrc = escapeHtml(thumbSrc);
    const thumbPos = (it.raw && it.raw.thumbPos && typeof normalizeThumbPos === 'function')
      ? `object-position:${normalizeThumbPos(it.raw.thumbPos)};`
      : '';
    if (isYearView) {
      return `<button type="button" onclick="event.stopPropagation(); openAutoCalItemDetail('${escapeJsAttr(it.uid)}')" class="cal-item-chip-thumb w-full" style="${style}" title="${safeTitle} (${safeSub})">
        <div class="cal-thumb-box"><img src="${safeSrc}" alt="${safeTitle}" loading="lazy" referrerpolicy="no-referrer" style="${thumbPos}" onerror="this.parentElement.style.display='none'" /></div>
        <div class="flex items-start gap-1 min-w-0">
          <span class="shrink-0 leading-tight">${it.emoji}</span>
          <span class="cal-title-ellipsis font-bold text-slate-800 flex-1">${safeTitle}</span>
        </div>
      </button>`;
    }
    return `<button type="button" onclick="event.stopPropagation(); openAutoCalItemDetail('${escapeJsAttr(it.uid)}')" class="cal-item-chip-thumb w-full" style="${style}" title="${safeTitle} (${safeSub})">
      <div class="cal-thumb-box"><img src="${safeSrc}" alt="${safeTitle}" loading="lazy" referrerpolicy="no-referrer" style="${thumbPos}" onerror="this.parentElement.style.display='none'" /></div>
      <div class="flex items-start gap-1 min-w-0">
        <span class="shrink-0 leading-tight">${it.emoji}</span>
        <div class="min-w-0 flex-1">
          <div class="font-bold text-slate-800 leading-snug line-clamp-2">${safeTitle}</div>
          <div class="text-[9px] truncate"><span class="opacity-80">${safeTypeSub}</span>${collabInlineHtml}</div>
        </div>
      </div>
    </button>`;
  }

  const exclChipCls = isExcl ? ' cal-item-excluded' : '';
  const titleCls = isExcl ? 'line-through text-slate-400 font-semibold' : 'font-bold text-slate-800';

  if (isYearView) {
    return `<button type="button" onclick="event.stopPropagation(); openAutoCalItemDetail('${escapeJsAttr(it.uid)}')" class="cal-item-chip w-full${exclChipCls}" style="${style}" title="${safeTitle} (${safeSub}${tipSuffix})">
      <span class="shrink-0 leading-tight ${isExcl ? 'opacity-60' : ''}">${it.emoji}</span>
      <span class="cal-title-ellipsis ${titleCls} flex-1">${safeTitle}</span>
    </button>`;
  }
  return `<button type="button" onclick="event.stopPropagation(); openAutoCalItemDetail('${escapeJsAttr(it.uid)}')" class="cal-item-chip w-full${exclChipCls}" style="${style}" title="${safeTitle} (${safeSub}${tipSuffix})">
    <span class="shrink-0 leading-tight ${isExcl ? 'opacity-60' : ''}">${it.emoji}</span>
    <div class="min-w-0 flex-1">
      <div class="${titleCls} leading-snug line-clamp-2">${safeTitle}</div>
      <div class="text-[9px] truncate"><span class="opacity-80">${safeTypeSub}</span>${collabInlineHtml}${isExcl ? '<span class="opacity-80"> · 除外</span>' : ''}</div>
    </div>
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
  if (autoCalCompactMode && autoCalThumbPanelOpen) {
    autoCalThumbPanelOpen = false;
    const tp = document.getElementById('autoCalThumbPanel');
    const tc = document.getElementById('autoCalThumbChevron');
    if (tp) tp.classList.add('hidden');
    if (tc) tc.textContent = '▼';
  }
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

function toggleAutoCalFilterPanel() {
  autoCalFilterOpen = !autoCalFilterOpen;
  if (autoCalFilterOpen && autoCalThumbPanelOpen) {
    autoCalThumbPanelOpen = false;
    const tp = document.getElementById('autoCalThumbPanel');
    const tc = document.getElementById('autoCalThumbChevron');
    if (tp) tp.classList.add('hidden');
    if (tc) tc.textContent = '▼';
  }
  const panel = document.getElementById('autoCalFilterPanel');
  const chev = document.getElementById('autoCalFilterChevron');
  if (panel) panel.classList.toggle('hidden', !autoCalFilterOpen);
  if (chev) chev.textContent = autoCalFilterOpen ? '▲' : '▼';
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

  // 1. 配信（Streaming）：回数除外も含めて取得（除外は斜線入り・サムネ非表示）
  (appData.streams || []).forEach(s => {
    if (s.year !== year) return;
    const tags = (s.tags && s.tags.length) ? s.tags : ['雑談'];
    const primaryTag = tags[0];
    const mm = String(s.month).padStart(2, '0');
    const dd = String(s.day).padStart(2, '0');
    const timePart = (s.dateStr && s.dateStr.includes(' ')) ? s.dateStr.split(' ')[1] : '';
    const streamCollabs = getStreamCollabPartners(s);
    registerItem({
      uid: s._uid,
      source: 'stream',
      isExcluded: !!s.isError,
      dateKey: `${year}-${mm}-${dd}`,
      year: s.year, month: s.month, day: s.day,
      sortKey: s.sortKey || `${year}${mm}${dd}0000`,
      title: s.title,
      typeSub: [timePart, tags.join('/')].filter(Boolean).join(' · '),
      collabRaw: streamCollabs.join(', '),
      sub: [timePart, tags.join('/'), streamCollabs.length ? `コラボ:${streamCollabs.join(', ')}` : ''].filter(Boolean).join(' · '),
      tags,
      emoji: tags.some(t => /歌枠|カラオケ/i.test(t)) ? '🎤' : (tags.some(t => /ゲーム/i.test(t)) ? '🎮' : '🎙️'),
      color: getStreamCatColor(primaryTag),
      raw: s,
      _collabSet: new Set(streamCollabs)
    });
  });

  // 2. Full動画（Song）：回数除外も含めて取得（除外は斜線入り・サムネ非表示）
  (appData.fullVideos || []).forEach(v => {
    if (v.year !== year) return;
    const mm = String(v.month).padStart(2, '0');
    const dd = String(v.day).padStart(2, '0');
    const vidCollabs = getVideoCollabPartners(v);
    registerItem({
      uid: v._uid,
      source: 'full',
      isExcluded: isFullVideoExcluded(v),
      dateKey: `${year}-${mm}-${dd}`,
      year: v.year, month: v.month, day: v.day,
      sortKey: `${year}${mm}${dd}0001`,
      title: v.title,
      typeSub: v.type || 'Solo',
      collabRaw: vidCollabs.join(', '),
      sub: [v.type || 'Solo', vidCollabs.length ? `コラボ:${vidCollabs.join(', ')}` : ''].filter(Boolean).join(' · '),
      tags: [],
      emoji: '🎵',
      color: getFullTypeColor(v.type),
      raw: v,
      _collabSet: new Set(vidCollabs)
    });
  });

  // 3. Short動画（Short）：回数除外も含めて取得（除外は斜線入り・サムネ非表示）
  (appData.shortVideos || []).forEach(v => {
    if (v.year !== year) return;
    const mm = String(v.month).padStart(2, '0');
    const dd = String(v.day).padStart(2, '0');
    const vidCollabs = getVideoCollabPartners(v);
    registerItem({
      uid: v._uid,
      source: 'short',
      isExcluded: !!v.isExcluded,
      dateKey: `${year}-${mm}-${dd}`,
      year: v.year, month: v.month, day: v.day,
      sortKey: `${year}${mm}${dd}0002`,
      title: v.title,
      typeSub: v.category || 'Shortのみ',
      collabRaw: vidCollabs.join(', '),
      sub: [v.category || 'Shortのみ', vidCollabs.length ? `コラボ:${vidCollabs.join(', ')}` : ''].filter(Boolean).join(' · '),
      tags: [],
      emoji: '💿',
      color: getShortCatColor(v.category),
      raw: v,
      _collabSet: new Set(vidCollabs)
    });
  });

  // 4. イベント（Ivent）
  (appData.events || []).forEach(e => {
    if (e.year !== year) return;
    const mm = String(e.month).padStart(2, '0');
    const dd = String(e.day).padStart(2, '0');
    const evCollabs = splitPersonNames(e.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
    registerItem({
      uid: e._uid,
      source: 'event',
      isExcluded: !!e.isExcluded,
      dateKey: `${year}-${mm}-${dd}`,
      year: e.year, month: e.month, day: e.day,
      sortKey: `${year}${mm}${dd}0000`,
      title: e.title,
      typeSub: e.type || 'イベント',
      collabRaw: evCollabs.join(', '),
      sub: e.type || 'イベント',
      tags: [],
      emoji: '⭐',
      color: getEventTypeColor(e.type),
      raw: e,
      _collabSet: new Set(evCollabs)
    });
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
    if (autoCalHiddenSources.has(it.source)) return false;
    if (it.source === 'stream') {
      const allTagsHidden = it.tags.length > 0 && it.tags.every(t => autoCalHiddenStreamTags.has(t));
      if (allTagsHidden) return false;
    }
    if (qTokens.length > 0) {
      const hay = normalizeCalSearchText(`${it.title} ${it.sub} ${(it.tags || []).join(' ')} ${it.searchCollab || ''}`);
      if (!qTokens.every(tok => hay.includes(tok))) return false;
    }
    return true;
  });
}

function autoCalToggleSource(srcKey) {
  if (autoCalHiddenSources.has(srcKey)) autoCalHiddenSources.delete(srcKey);
  else autoCalHiddenSources.add(srcKey);
  renderAutoCalFilters();
  renderAutoCalBody();
}

function autoCalToggleStreamTag(tag) {
  if (autoCalHiddenStreamTags.has(tag)) {
    autoCalHiddenStreamTags.delete(tag);
    // 配信タグをONにしたら、大分類の「配信」も自動でONにする
    autoCalHiddenSources.delete('stream');
  } else {
    autoCalHiddenStreamTags.add(tag);
  }
  renderAutoCalFilters();
  renderAutoCalBody();
}

function autoCalApplyPreset(preset) {
  autoCalHiddenSources.clear();
  autoCalHiddenStreamTags.clear();
  if (preset === 'none') {
    AUTO_CAL_SOURCES.forEach(s => autoCalHiddenSources.add(s.key));
    const rawItems = getAutoCalYearRawItems(autoCalYear);
    rawItems.filter(it => it.source === 'stream').forEach(it => {
      (it.tags || []).forEach(t => autoCalHiddenStreamTags.add(t));
    });
  } else if (preset === 'no_chat') {
    autoCalHiddenStreamTags.add('雑談');
  } else if (preset === 'works_events') {
    autoCalHiddenSources.add('stream');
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

  if (autoCalCompactMode && autoCalThumbPanelOpen) {
    autoCalThumbPanelOpen = false;
    const tp = document.getElementById('autoCalThumbPanel');
    const tc = document.getElementById('autoCalThumbChevron');
    if (tp) tp.classList.add('hidden');
    if (tc) tc.textContent = '▼';
  }
  const thumbToggleBtn = document.getElementById('autoCalThumbToggleBtn');
  if (thumbToggleBtn) thumbToggleBtn.classList.toggle('hidden', autoCalCompactMode);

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

  const srcWrap = document.getElementById('autoCalSourceFilters');
  if (srcWrap) {
    srcWrap.innerHTML = AUTO_CAL_SOURCES.map(src => {
      const cnt = rawItems.filter(it => it.source === src.key).length;
      const hidden = autoCalHiddenSources.has(src.key);
      const style = !hidden
        ? `background-color:${src.color}; color:#ffffff; border:1px solid ${src.color};`
        : `background-color:transparent; color:${getReadableTagTextColor(src.color)}; border:1px solid ${src.color}55; opacity:0.55;`;
      return `<button type="button" onclick="autoCalToggleSource('${src.key}')" class="px-2.5 py-0.5 rounded-[3px] text-[11px] font-bold cursor-pointer" style="${style}">${escapeHtml(src.label)} (${cnt})</button>`;
    }).join('');
  }

  const tagWrap = document.getElementById('autoCalStreamTagFilters');
  if (tagWrap) {
    const tagCounts = {};
    rawItems.filter(it => it.source === 'stream').forEach(it => { (it.tags || []).forEach(t => { tagCounts[t] = (tagCounts[t] || 0) + 1; }); });
    const tagEntries = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
    tagWrap.innerHTML = tagEntries.length
      ? tagEntries.map(([tag, cnt]) => {
          const hidden = autoCalHiddenStreamTags.has(tag);
          const c = getStreamCatColor(tag);
          const style = !hidden
            ? `background-color:${c}; color:#ffffff; border:1px solid ${c};`
            : `background-color:transparent; color:${getReadableTagTextColor(c)}; border:1px solid ${c}55; opacity:0.55;`;
          const safeTag = escapeJsAttr(tag);
          return `<button type="button" onclick="autoCalToggleStreamTag('${safeTag}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${style}">${escapeHtml(tag)} (${cnt})</button>`;
        }).join('')
      : '<span class="text-[10px] text-slate-400">配信データなし</span>';
  }

  const filterBtnText = document.getElementById('autoCalFilterBtnText');
  if (filterBtnText) {
    const hiddenCount = autoCalHiddenSources.size + autoCalHiddenStreamTags.size;
    filterBtnText.textContent = hiddenCount > 0 ? `フィルター (${hiddenCount}件OFF)` : 'フィルター';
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
    arr.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  });

  container.innerHTML = autoCalViewMode === 'month'
    ? buildAutoCalMonthHtml(autoCalYear, autoCalMonth)
    : buildAutoCalYearHtml(autoCalYear);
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
          let thumbHtml = '';
          if (!isExcl) {
            if ((it.source === 'stream' || it.source === 'event') && it.raw && String(it.raw.thumb || '').trim()) {
              thumbHtml = renderStreamThumbHtml(it.raw.thumb, it.title, it.raw.thumbPos, it.raw._uid);
            } else if ((it.source === 'full' || it.source === 'short') && it.raw && (String(it.raw.url || '').trim() || String(it.raw.thumbUrl || '').trim())) {
              thumbHtml = renderVideoThumbHtml(it.raw.url, it.title, it.raw.thumbUrl, it.raw.thumbPos, it.raw._uid);
            }
          }
          const cleanTitle = String(it.title || '').replace(/\r?\n+/g, ' ').trim();
          return `<div onclick="openAutoCalItemDetail('${escapeJsAttr(it.uid)}')" class="py-2.5 px-1.5 flex items-center gap-2.5 hover:bg-purple-50/40 cursor-pointer transition ${isExcl ? 'opacity-65' : ''}" title="クリックで詳細を表示">
            ${thumbHtml}
            <div class="min-w-0 flex-1">
              <div class="flex items-start gap-1.5">
                <span class="text-sm shrink-0">${it.emoji}</span>
                <div class="detail-title-clamp font-bold text-slate-800" title="${escapeHtml(cleanTitle)}">${renderExcludedTitleHtml(cleanTitle, isExcl, '回数除外')}</div>
              </div>
              <div class="mt-1 flex flex-wrap items-center gap-1.5">
                ${renderColoredBadge(it.typeSub || it.sub, it.color)}
                ${it.collabRaw ? renderCollabPartnerBadge(it.collabRaw) : ''}
                ${(() => {
                  if (it.source === 'stream' && it.raw && typeof getStreamLinkedSetlist === 'function') {
                    const sl = getStreamLinkedSetlist(it.raw);
                    if (sl.length > 0) {
                      return `<button type="button" onclick="event.stopPropagation(); openStreamSetlistModal('${escapeJsAttr(it.raw._uid)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${sl.length}) ›</button>`;
                    }
                  } else if (it.source === 'event' && it.raw && typeof getEventLinkedSetlistByDate === 'function') {
                    const sl = getEventLinkedSetlistByDate(it.raw.dateStr, it.raw);
                    if (sl.length > 0) {
                      return `<button type="button" onclick="event.stopPropagation(); openEventSetlistModal('${escapeJsAttr(it.raw.dateStr)}', '${escapeJsAttr(cleanTitle)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${sl.length}) ›</button>`;
                    }
                  }
                  return '';
                })()}
              </div>
            </div>
            <span class="text-xs font-bold text-purple-600 shrink-0">詳細 ›</span>
          </div>`;
        }).join('')}
      </div>`
    : '<div class="py-8 text-center text-slate-400">この日の活動データはありません</div>';

  openDetailModal(titleStr, `${items.length}件`, html);
}
