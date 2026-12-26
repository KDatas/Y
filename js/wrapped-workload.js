// =========================================================================
// 18.5 Result 追加ページ：作業量・時間換算（鮮やか統一配色・ハイライト単位統一・大分類2層24hバー・右詰め年換算表）
// =========================================================================
const WORKLOAD_STORAGE_KEY = 'yukimi_workload_sim_params_v2';

const WORKLOAD_CUSTOM_COLORS = {
  activity: [
    { light: '#1ba3a8', dark: '#1ba3a8' },
    { light: '#6c5ce7', dark: '#6c5ce7' }
  ],
  private: [
    { light: '#2b877c', dark: '#2b877c' },
    { light: '#b05ca6', dark: '#b05ca6' }
  ]
};

const WORKLOAD_GROUP_META = {
  stream:     { key: 'stream',     label: '配信',           shortTag: '配信',           light: '#7c5cc4', dark: '#7c5cc4' },
  production: { key: 'production', label: '楽曲・動画制作', shortTag: '楽曲・動画',     light: '#2f84cf', dark: '#2f84cf' },
  event:      { key: 'event',      label: 'Live・イベント', shortTag: 'Live・イベント', light: '#cf4a55', dark: '#cf4a55' },
  other_act:  { key: 'other_act',  label: 'レッスン・他',   shortTag: 'レッスン・他',   light: '#2f9e74', dark: '#2f9e74' }
};

const WORKLOAD_DEFAULT_PARAMS = {
  sleepPerDay: 10,
  origPerSong: 120,
  coverPerSong: 20,
  shortPerVideo: 5,
  livePerEvent: 120,
  liveGuestPerEvent: 30,
  relEventPerEvent: 24,
  tokutenPerEvent: 16,
  lessonPerMonth: 2,
  lessonPerSession: 5,
  dayBasis: 'full_year', // 'full_year' (通年365/366日基準) | 'elapsed' (実経過日数基準)
  customSlots: [
    { name: '', unit: 'week', count: '', hours: '', category: 'private' },
    { name: '', unit: 'day',  count: '', hours: '', category: 'private' }
  ]
};

let workloadSimParams = loadWorkloadSimParams();
let workloadHighlightUnit = 'daily'; // 'daily' (1日あたり統一) | 'annual' (年間時間統一)
let workloadSimCollapsed = false;
let workloadShowSongDetail = false;

function cloneDefaultCustomSlots() {
  return [
    { name: '', unit: 'week', count: '', hours: '', category: 'private' },
    { name: '', unit: 'day',  count: '', hours: '', category: 'private' }
  ];
}

function sanitizePositiveInputStr(val, maxVal = 9999) {
  if (val === '' || val === null || val === undefined) return '';
  const norm = typeof normalizeHalfWidthDecimalStr === 'function'
    ? normalizeHalfWidthDecimalStr(val)
    : String(val).normalize('NFKC').replace(/[^0-9.]/g, '');
  if (!norm) return '';
  const n = Number(norm);
  if (!Number.isFinite(n) || n < 0) return '';
  return String(Math.min(maxVal, n));
}

function finalizeWorkloadHalfWidthInputEl(inpEl, maxVal = 999) {
  if (!inpEl) return;
  const raw = String(inpEl.value == null ? '' : inpEl.value).trim();
  if (!raw) {
    inpEl.value = '';
    return;
  }
  const clean = sanitizePositiveInputStr(raw, maxVal);
  inpEl.value = clean;
}

function onWorkloadSimInputKeydown(evt, inpEl, stepVal = 1, maxVal = 999) {
  if (!evt || evt.isComposing || !inpEl) return;
  if (evt.key === 'ArrowUp' || evt.key === 'ArrowDown') {
    evt.preventDefault();
    const cur = parseFloat(sanitizePositiveInputStr(inpEl.value, maxVal)) || 0;
    const st = Number(stepVal) || 1;
    const next = evt.key === 'ArrowUp'
      ? Math.min(maxVal, Math.round((cur + st) * 100) / 100)
      : Math.max(0, Math.round((cur - st) * 100) / 100);
    inpEl.value = String(next);
    inpEl.dispatchEvent(new Event('input', { bubbles: true }));
  } else if (evt.key === 'Enter') {
    finalizeWorkloadHalfWidthInputEl(inpEl, maxVal);
  }
}

function sanitizeCustomSlots(rawList) {
  const def = cloneDefaultCustomSlots();
  if (!Array.isArray(rawList)) return def;
  return [0, 1].map(idx => {
    const it = rawList[idx];
    if (!it || typeof it !== 'object') return def[idx];
    const name = String(it.name || '').replace(/[\r\n]+/g, ' ').slice(0, 24);
    const category = it.category === 'activity' ? 'activity' : 'private';
    let unit = (it.unit === 'month' || it.unit === 'week' || it.unit === 'day') ? it.unit : def[idx].unit;
    let count = '';
    let hours = '';
    if (it.count !== undefined) {
      count = sanitizePositiveInputStr(it.count, 999);
      hours = sanitizePositiveInputStr(it.hours, 999);
    } else if (it.hours !== '' && it.hours !== null && it.hours !== undefined) {
      const oldH = Number(it.hours);
      if (Number.isFinite(oldH) && oldH > 0 && (it.unit === 'month' || it.unit === 'week' || it.unit === 'day')) {
        unit = it.unit;
        count = '1';
        hours = sanitizePositiveInputStr(oldH, 999);
      }
    }
    return { name, unit, count, hours, category };
  });
}

function loadWorkloadSimParams() {
  const base = {
    ...WORKLOAD_DEFAULT_PARAMS,
    customSlots: cloneDefaultCustomSlots()
  };
  try {
    const raw = localStorage.getItem(WORKLOAD_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    Object.keys(WORKLOAD_DEFAULT_PARAMS).forEach(k => {
      if (k === 'dayBasis') {
        if (parsed.dayBasis === 'elapsed' || parsed.dayBasis === 'full_year') {
          base.dayBasis = parsed.dayBasis;
        }
      } else if (k === 'customSlots') {
        base.customSlots = sanitizeCustomSlots(parsed.customSlots);
      } else if (parsed[k] !== undefined && parsed[k] !== null && parsed[k] !== '') {
        const num = Number(parsed[k]);
        if (Number.isFinite(num) && num >= 0 && num <= 9999) {
          base[k] = num;
        }
      }
    });
  } catch (e) {}
  return base;
}

function saveWorkloadSimParams() {
  try {
    localStorage.setItem(WORKLOAD_STORAGE_KEY, JSON.stringify(workloadSimParams));
  } catch (e) {}
}

function syncWorkloadHighlightUnitButtons() {
  const bD = document.getElementById('wrWlUnitBtn-daily');
  const bA = document.getElementById('wrWlUnitBtn-annual');
  if (bD) bD.className = workloadHighlightUnit === 'daily' ? 'seg-btn-on' : 'seg-btn-off';
  if (bA) bA.className = workloadHighlightUnit === 'annual' ? 'seg-btn-on' : 'seg-btn-off';
}

function setWorkloadHighlightUnit(unit) {
  workloadHighlightUnit = unit === 'annual' ? 'annual' : 'daily';
  syncWorkloadHighlightUnitButtons();
  renderWrappedCanvas();
}

document.addEventListener('click', (ev) => {
  if (!workloadShowSongDetail) return;
  const wrap = document.getElementById('wlSongDetailPopoverWrap');
  if (wrap && !wrap.contains(ev.target)) {
    workloadShowSongDetail = false;
    const pop = document.getElementById('wlSongDetailPopover');
    if (pop) pop.classList.add('hidden');
  }
});

function isLeapYearNum(y) {
  return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
}

function hasYukimiComposerName(rawComposer) {
  return splitPersonNames(rawComposer || '').some(c =>
    /^(雪見|yukimi|ゆきみ)$/i.test(cleanSingleLineField(c))
  );
}

function computeWorkloadPeriodBasis(yearVal, endMonthVal, dayBasis) {
  const isAll = yearVal === 'all';
  const parsedYears = (!isAll && typeof parseYearSpecList === 'function')
    ? parseYearSpecList(yearVal)
    : (!isAll && Number(yearVal) ? [Number(yearVal)] : []);
  const isMulti = !isAll && parsedYears.length > 1;
  const endM = (isAll || isMulti) ? 12 : Math.max(1, Math.min(12, Number(endMonthVal) || 12));

  if (!isAll && dayBasis === 'full_year') {
    if (parsedYears.length === 1) {
      const y = parsedYears[0];
      const sUtc = Date.UTC(y, 0, 1);
      const eUtc = Date.UTC(y, endM, 0);
      const spanDays = Math.max(1, Math.floor((eUtc - sUtc) / 86400000) + 1);
      return {
        isAll, isMulti, parsedYears, endM, spanDays,
        monthsCount: endM,
        spanLabel: endM === 12 ? `${y}年` : `${y}年 1〜${endM}月`,
        canSwitchBasis: true
      };
    }
    if (isMulti) {
      const spanDays = parsedYears.reduce((acc, y) => acc + (isLeapYearNum(y) ? 366 : 365), 0);
      const spanLabel = typeof formatYearSpecLabel === 'function'
        ? formatYearSpecLabel(parsedYears, false)
        : `${parsedYears.join('・')}年`;
      return {
        isAll, isMulti, parsedYears, endM: 12, spanDays,
        monthsCount: parsedYears.length * 12,
        spanLabel,
        canSwitchBasis: true
      };
    }
  }

  const uSpan = computeUnifiedPeriodSpan(yearVal, endM);
  return {
    isAll, isMulti, parsedYears, endM,
    spanDays: Math.max(1, uSpan.spanDays),
    monthsCount: Math.max(0.1, uSpan.activeMonthsDiv),
    spanLabel: uSpan.spanLabel,
    canSwitchBasis: !isAll
  };
}

function buildGuestLiveDateSet() {
  const byDate = {};
  (appData.setlist || []).forEach(r => {
    if (!r || isSetlistRowExcluded(r) || !r.dateStr) return;
    const tp = normalizeSetlistType(r.type || '');
    if (!/live|ライブ/i.test(tp)) return;
    const d = String(r.dateStr).split(' ')[0];
    if (!byDate[d]) byDate[d] = { total: 0, guest: 0 };
    byDate[d].total += 1;
    if (/guest|ゲスト/i.test(tp)) byDate[d].guest += 1;
  });
  const guestDates = new Set();
  Object.entries(byDate).forEach(([d, info]) => {
    if (info.total > 0 && info.guest === info.total) guestDates.add(d);
  });
  return guestDates;
}

function classifyWorkloadEventBucket(ev, guestLiveDateSet) {
  if (!ev) return 'live';
  const tp = String(ev.type || '').trim();
  const title = String(ev.title || '').trim();
  const note = String(ev.note || '').trim();
  const combined = `${tp} ${title}`;

  if (isTokutenkaiEvent(ev) || /特典会|チェキ会|サイン会|お話会|トーク会/i.test(tp)) {
    return 'tokuten';
  }
  if (/リリイベ|リリースイベント|リリース記念/i.test(combined)) {
    return 'relevent';
  }
  const dPart = String(ev.dateStr || '').split(' ')[0];
  const isExplicitSoloOrFanmi = /ワンマン|solo|ソロ|ファンミ/i.test(combined);
  if (/guest|ゲスト/i.test(`${combined} ${note}`) || (!isExplicitSoloOrFanmi && dPart && guestLiveDateSet.has(dPart))) {
    return 'live_guest';
  }
  return 'live';
}

function collectUnifiedOriginalAndCoverSongs(releasesInPeriod, fullsInPeriod, isAll, parsedYears) {
  const minSelectedYear = (!isAll && parsedYears.length) ? Math.min(...parsedYears) : 0;

  const allFullKeySet = new Set();
  const allOrigKeySet = new Set();
  (appData.fullVideos || []).forEach(v => {
    if (!v || isFullVideoExcluded(v)) return;
    const k = normalizeSongCrossKey(v.title);
    if (!k) return;
    allFullKeySet.add(k);
    if (hasYukimiComposerName(v.composer)) {
      allOrigKeySet.add(k);
    }
  });

  const priorReleaseKeySet = new Set();
  (appData.releases || []).forEach(rel => {
    if (!rel || rel.isExcluded) return;
    const isPrior = !isAll && minSelectedYear > 0 && Number(rel.year) < minSelectedYear;
    const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
    tracks.forEach(tr => {
      const k = normalizeSongCrossKey(tr && tr.title);
      if (!k) return;
      if (hasYukimiComposerName(tr.composer)) allOrigKeySet.add(k);
      if (isPrior) priorReleaseKeySet.add(k);
    });
  });

  const periodRelTrackMap = new Map();
  const sortedRels = (releasesInPeriod || []).slice().sort((a, b) =>
    String(a.sortKey || '').localeCompare(String(b.sortKey || ''))
  );
  sortedRels.forEach(rel => {
    if (!rel || rel.isExcluded) return;
    const relTitle = cleanSingleLineField(rel.title || '(無題)');
    const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
    tracks.forEach(tr => {
      const tTitle = cleanSingleLineField(tr && tr.title);
      if (!tTitle) return;
      const k = normalizeSongCrossKey(tTitle);
      if (!k) return;
      if (!periodRelTrackMap.has(k)) {
        periodRelTrackMap.set(k, {
          key: k,
          title: tTitle,
          isOriginal: allOrigKeySet.has(k) || hasYukimiComposerName(tr.composer),
          composers: new Set(),
          releaseTitles: new Set()
        });
      }
      const entry = periodRelTrackMap.get(k);
      if (relTitle) entry.releaseTitles.add(relTitle);
      splitPersonNames(tr.composer || '').forEach(c => {
        const cn = cleanSingleLineField(c);
        if (cn && !/^(-|－)$/.test(cn)) entry.composers.add(cn);
      });
    });
  });

  const origFromFull = [];
  const coverFromFull = [];
  const periodFullKeySet = new Set();

  (fullsInPeriod || []).forEach(v => {
    const cleanT = cleanSingleLineField(v.title || '(無題)');
    const k = normalizeSongCrossKey(cleanT);
    if (k) periodFullKeySet.add(k);
    const isOrig = hasYukimiComposerName(v.composer) || (k && allOrigKeySet.has(k));
    const alsoInPeriodRel = k && periodRelTrackMap.has(k);
    const rec = {
      title: cleanT,
      sourceLabel: alsoInPeriodRel ? 'Full＋Release統合' : 'Full動画',
      detailTip: `${v.dateStr || ''} Full (${v.type || 'Solo'})${v.composer ? ` / Music: ${v.composer}` : ''}`
    };
    if (isOrig) origFromFull.push(rec);
    else coverFromFull.push(rec);
  });

  const origFromRelOnly = [];
  const coverFromRelOnly = [];
  const mergedOrPriorExcluded = [];

  periodRelTrackMap.forEach(entry => {
    const relStr = Array.from(entry.releaseTitles).join(' / ');
    const compStr = Array.from(entry.composers).join(', ');
    if (allFullKeySet.has(entry.key) || priorReleaseKeySet.has(entry.key)) {
      const reason = periodFullKeySet.has(entry.key)
        ? '同期間のFull動画と統合済'
        : (allFullKeySet.has(entry.key) ? 'Full動画投稿済のため除外' : '過去リリース収録済のため除外');
      mergedOrPriorExcluded.push({
        title: entry.title,
        isOriginal: entry.isOriginal,
        reason,
        detailTip: `収録: ${relStr}${compStr ? ` / Music: ${compStr}` : ''}（${reason}）`
      });
      return;
    }
    const rec = {
      title: entry.title,
      sourceLabel: 'リリース新録',
      detailTip: `収録: ${relStr}${compStr ? ` / Music: ${compStr}` : ''}`
    };
    if (entry.isOriginal) origFromRelOnly.push(rec);
    else coverFromRelOnly.push(rec);
  });

  return {
    origList: [...origFromFull, ...origFromRelOnly],
    origFullCount: origFromFull.length,
    origRelOnlyCount: origFromRelOnly.length,
    coverList: [...coverFromFull, ...coverFromRelOnly],
    coverFullCount: coverFromFull.length,
    coverRelOnlyCount: coverFromRelOnly.length,
    mergedOrPriorExcluded
  };
}

function formatDailyMinutesJa(hoursVal, spanDays, showZeroHour = false) {
  const totalMin = Math.max(0, Math.round(((Number(hoursVal) || 0) / Math.max(1, spanDays)) * 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0 && !showZeroHour) return `${m}分`;
  return `${h}時間${String(m).padStart(2, '0')}分`;
}

function formatWorkloadHoursVal(h) {
  const num = Math.max(0, Number(h) || 0);
  if (Math.abs(num - Math.round(num)) < 0.05) {
    return Math.round(num).toLocaleString();
  }
  return num.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function formatParamNum(n) {
  const num = Number(n) || 0;
  return Number.isInteger(num) ? String(num) : String(Math.round(num * 100) / 100);
}

function computeSingleCustomSlotHours(slot, spanDays, monthsCount) {
  if (!slot) return 0;
  if (slot.count === '' || slot.count === null || slot.count === undefined) return 0;
  if (slot.hours === '' || slot.hours === null || slot.hours === undefined) return 0;
  const cnt = parseFloat(slot.count);
  const dur = parseFloat(slot.hours);
  if (!Number.isFinite(cnt) || cnt <= 0 || !Number.isFinite(dur) || dur <= 0) return 0;
  const perPeriodHours = cnt * dur;
  if (slot.unit === 'day') return perPeriodHours * spanDays;
  if (slot.unit === 'week') return perPeriodHours * (spanDays / 7);
  return perPeriodHours * monthsCount;
}

function collectWrappedWorkloadData(yearVal, endMonthVal) {
  const p = workloadSimParams;
  p.customSlots = sanitizeCustomSlots(p.customSlots);

  const basis = computeWorkloadPeriodBasis(yearVal, endMonthVal, p.dayBasis);
  const { isAll, isMulti, parsedYears, endM, spanDays, monthsCount, spanLabel, canSwitchBasis } = basis;
  const targetYearSet = new Set(parsedYears);

  const filterFn = arr => (arr || []).filter(x => {
    if (!x) return false;
    if (isAll) return true;
    return targetYearSet.has(x.year) && x.month >= 1 && x.month <= endM;
  });

  const streamsAll = filterFn(appData.streams);
  const validStreams = streamsAll.filter(s => !s.isError);
  const streamHours = streamsAll.reduce((acc, s) => acc + getStreamSeconds(s), 0) / 3600;

  const fullsInPeriod = filterFn(appData.fullVideos).filter(v => !isFullVideoExcluded(v));
  const shorts = filterFn(appData.shortVideos).filter(v => !v.isExcluded);

  const guestLiveDateSet = buildGuestLiveDateSet();
  const liveEvents = [];
  const liveGuestEvents = [];
  const relEvents = [];
  const tokutenEvents = [];
  filterFn(appData.events).filter(e => !e.isExcluded).forEach(ev => {
    const bucket = classifyWorkloadEventBucket(ev, guestLiveDateSet);
    if (bucket === 'tokuten') tokutenEvents.push(ev);
    else if (bucket === 'relevent') relEvents.push(ev);
    else if (bucket === 'live_guest') liveGuestEvents.push(ev);
    else liveEvents.push(ev);
  });

  const releasesInPeriod = filterFn(appData.releases).filter(r => !r.isExcluded);
  const songStats = collectUnifiedOriginalAndCoverSongs(releasesInPeriod, fullsInPeriod, isAll, parsedYears);

  const periodTotalHours = spanDays * 24;
  const origCount = songStats.origList.length;
  const coverCount = songStats.coverList.length;

  const origHours = origCount * p.origPerSong;
  const coverHours = coverCount * p.coverPerSong;
  const shortHours = shorts.length * p.shortPerVideo;
  const liveHours = liveEvents.length * p.livePerEvent;
  const liveGuestHours = liveGuestEvents.length * p.liveGuestPerEvent;
  const relEventHours = relEvents.length * p.relEventPerEvent;
  const tokutenHours = tokutenEvents.length * p.tokutenPerEvent;
  const lessonHours = p.lessonPerMonth * p.lessonPerSession * monthsCount;
  const sleepHours = spanDays * p.sleepPerDay;

  // 渋い茶・えんじ・濃オリーブを廃し、Result 活動サマリーや各タブと統一した明るい鮮やかカラーパレット
  const activityItems = [
    { key: 'stream',     groupKey: 'stream',     label: '配信',         shortLabel: '配信',         light: '#7c5cc4', dark: '#7c5cc4', hours: streamHours },
    { key: 'orig',       groupKey: 'production', label: 'オリジナル曲', shortLabel: 'オリジナル曲', light: '#b05ca6', dark: '#b05ca6', hours: origHours },
    { key: 'cover',      groupKey: 'production', label: 'カバー曲',     shortLabel: 'カバー曲',     light: '#2f84cf', dark: '#2f84cf', hours: coverHours },
    { key: 'short',      groupKey: 'production', label: 'Short動画',    shortLabel: 'Short動画',    light: '#1ba3a8', dark: '#1ba3a8', hours: shortHours },
    { key: 'live',       groupKey: 'event',      label: 'Live',         shortLabel: 'Live',         light: '#cf4a55', dark: '#cf4a55', hours: liveHours },
    { key: 'live_guest', groupKey: 'event',      label: 'Live (Guest)', shortLabel: 'Live(Guest)',  light: '#de7935', dark: '#de7935', hours: liveGuestHours },
    { key: 'relevent',   groupKey: 'event',      label: 'リリイベ',     shortLabel: 'リリイベ',     light: '#de9e2b', dark: '#de9e2b', hours: relEventHours },
    { key: 'tokuten',    groupKey: 'event',      label: '特典会',       shortLabel: '特典会',       light: '#5aa3cf', dark: '#5aa3cf', hours: tokutenHours },
    { key: 'lesson',     groupKey: 'other_act',  label: 'レッスン',     shortLabel: 'レッスン',     light: '#2f9e74', dark: '#2f9e74', hours: lessonHours }
  ];

  const privateCustomItems = [];
  const customComputedHours = [0, 0];

  p.customSlots.forEach((slot, idx) => {
    const ch = computeSingleCustomSlotHours(slot, spanDays, monthsCount);
    customComputedHours[idx] = ch;
    if (ch <= 0) return;
    const isAct = slot.category === 'activity';
    const rawName = String(slot.name || '').trim();
    const dispName = rawName || (isAct ? `その他活動${idx + 1}` : `私生活${idx + 1}`);
    const shortName = dispName.length > 8 ? `${dispName.slice(0, 7)}…` : dispName;
    const pairList = isAct ? WORKLOAD_CUSTOM_COLORS.activity : WORKLOAD_CUSTOM_COLORS.private;
    const pair = pairList[idx % pairList.length];
    const obj = {
      key: `custom_${idx}`,
      isCustom: true,
      customCategory: slot.category,
      groupKey: isAct ? 'other_act' : 'private',
      label: dispName,
      shortLabel: shortName,
      light: pair.light,
      dark: pair.dark,
      hours: ch
    };
    if (isAct) activityItems.push(obj);
    else privateCustomItems.push(obj);
  });

  const decorate = (it) => {
    it.pct = periodTotalHours > 0 ? (it.hours / periodTotalHours) * 100 : 0;
    it.daysEquiv = it.hours / 24;
    it.dailyHM = formatDailyMinutesJa(it.hours, spanDays, true);
    it.dailyShortHM = formatDailyMinutesJa(it.hours, spanDays, false);
  };

  activityItems.forEach(decorate);
  privateCustomItems.forEach(decorate);

  const activityTotalHours = activityItems.reduce((acc, it) => acc + it.hours, 0);
  const activityPct = periodTotalHours > 0 ? (activityTotalHours / periodTotalHours) * 100 : 0;
  activityItems.forEach(it => {
    it.shareOfActivityPct = activityTotalHours > 0 ? (it.hours / activityTotalHours) * 100 : 0;
  });

  const privateCustomTotalHours = privateCustomItems.reduce((acc, it) => acc + it.hours, 0);
  const privateCustomPct = periodTotalHours > 0 ? (privateCustomTotalHours / periodTotalHours) * 100 : 0;
  const sleepPct = periodTotalHours > 0 ? (sleepHours / periodTotalHours) * 100 : 0;

  const usedTotalHours = activityTotalHours + sleepHours + privateCustomTotalHours;
  const usedPct = periodTotalHours > 0 ? (usedTotalHours / periodTotalHours) * 100 : 0;
  const isOverflow = usedTotalHours > periodTotalHours + 0.05;
  const remainHours = isOverflow ? 0 : Math.max(0, periodTotalHours - usedTotalHours);
  const remainPct = periodTotalHours > 0 ? (remainHours / periodTotalHours) * 100 : 0;
  const overHours = isOverflow ? (usedTotalHours - periodTotalHours) : 0;
  const overPct = periodTotalHours > 0 ? (overHours / periodTotalHours) * 100 : 0;

  const sleepItem = {
    key: 'sleep',
    label: '睡眠',
    shortLabel: '睡眠',
    light: '#6366f1',
    dark: '#6366f1',
    hours: sleepHours
  };
  decorate(sleepItem);

  const remainItem = {
    key: 'remain',
    label: '残り（自由時間）',
    shortLabel: '残り自由',
    light: '#dcd5f2',
    dark: '#2b2447',
    hours: remainHours
  };
  decorate(remainItem);

  const makeActGroupBlock = (gKey) => {
    const gm = WORKLOAD_GROUP_META[gKey];
    const subs = activityItems
      .filter(it => it.groupKey === gKey && it.hours > 0)
      .slice()
      .sort((a, b) => b.hours - a.hours);
    const sumH = subs.reduce((a, s) => a + s.hours, 0);
    if (sumH <= 0) return null;
    const isSingleSame = gKey === 'other_act' && subs.length === 1;
    const dispLbl = isSingleSame ? subs[0].shortLabel : gm.label;
    const blk = {
      key: `g_${gKey}`,
      groupKey: gKey,
      isCompositeGroup: gKey !== 'stream' && (subs.length >= 2 || gKey === 'production' || gKey === 'event'),
      label: dispLbl,
      shortLabel: dispLbl,
      light: isSingleSame ? subs[0].light : gm.light,
      dark: isSingleSame ? subs[0].dark : gm.dark,
      hours: sumH,
      subItems: subs
    };
    decorate(blk);
    return blk;
  };

  const scheduleGroups = [
    makeActGroupBlock('stream'),
    makeActGroupBlock('production'),
    makeActGroupBlock('event'),
    makeActGroupBlock('other_act'),
    ...privateCustomItems.map(pi => ({
      key: `g_${pi.key}`,
      groupKey: 'private',
      isCompositeGroup: false,
      label: pi.label,
      shortLabel: pi.shortLabel,
      light: pi.light,
      dark: pi.dark,
      hours: pi.hours,
      pct: pi.pct,
      daysEquiv: pi.daysEquiv,
      dailyHM: pi.dailyHM,
      dailyShortHM: pi.dailyShortHM,
      subItems: [pi]
    }))
  ].filter(Boolean);

  if (sleepItem.hours > 0) scheduleGroups.push({ ...sleepItem, isCompositeGroup: false, subItems: [] });
  if (!isOverflow && remainItem.hours > 0) scheduleGroups.push({ ...remainItem, isCompositeGroup: false, subItems: [] });

  return {
    params: p,
    customComputedHours,
    isAll,
    isMulti,
    endM,
    spanDays,
    monthsCount,
    spanLabel,
    canSwitchBasis,
    periodTotalHours,
    streamCount: validStreams.length,
    streamHours,
    origCount,
    coverCount,
    shortCount: shorts.length,
    liveCount: liveEvents.length,
    liveGuestCount: liveGuestEvents.length,
    relEventCount: relEvents.length,
    tokutenCount: tokutenEvents.length,
    songStats,
    activityItems,
    privateCustomItems,
    scheduleGroups,
    sleepItem,
    remainItem,
    activityTotalHours,
    activityPct,
    activityDaysEquiv: activityTotalHours / 24,
    activityDailyHM: formatDailyMinutesJa(activityTotalHours, spanDays, true),
    privateCustomTotalHours,
    privateCustomPct,
    privateCustomDaysEquiv: privateCustomTotalHours / 24,
    privateCustomDailyHM: formatDailyMinutesJa(privateCustomTotalHours, spanDays, true),
    privateCustomShortHM: formatDailyMinutesJa(privateCustomTotalHours, spanDays, false),
    awakePerDay: Math.max(0, 24 - p.sleepPerDay),
    usedTotalHours,
    usedPct,
    usedDailyHM: formatDailyMinutesJa(usedTotalHours, spanDays, true),
    isOverflow,
    remainHours,
    remainPct,
    overHours,
    overPct,
    overDaysEquiv: overHours / 24,
    overDailyHM: formatDailyMinutesJa(overHours, spanDays, false)
  };
}

// =========================================================================
// シミュレーション設定パネル
// =========================================================================
function toggleWorkloadSimCollapse() {
  workloadSimCollapsed = !workloadSimCollapsed;
  renderWorkloadSimBarUI(collectWrappedWorkloadData(wrappedYearValue || selectedYear, wrappedEndMonth));
}

function toggleWorkloadSongDetail(evt) {
  if (evt) evt.stopPropagation();
  workloadShowSongDetail = !workloadShowSongDetail;
  const pop = document.getElementById('wlSongDetailPopover');
  if (pop) {
    pop.classList.toggle('hidden', !workloadShowSongDetail);
  } else {
    renderWorkloadSimBarUI(collectWrappedWorkloadData(wrappedYearValue || selectedYear, wrappedEndMonth));
  }
}

function closeWorkloadSongDetail(evt) {
  if (evt) evt.stopPropagation();
  workloadShowSongDetail = false;
  const pop = document.getElementById('wlSongDetailPopover');
  if (pop) pop.classList.add('hidden');
}

function setWorkloadDayBasis(mode) {
  workloadSimParams.dayBasis = mode === 'elapsed' ? 'elapsed' : 'full_year';
  saveWorkloadSimParams();
  renderWrappedCanvas();
}

function resetWorkloadParams() {
  workloadSimParams = {
    ...WORKLOAD_DEFAULT_PARAMS,
    customSlots: cloneDefaultCustomSlots()
  };
  saveWorkloadSimParams();
  renderWrappedCanvas();
  if (typeof showToast === 'function') showToast('想定時間・その他枠を初期値に戻しました');
}

function onWorkloadParamInput(paramKey, rawVal, inpEl = null, evt = null) {
  if (!(paramKey in WORKLOAD_DEFAULT_PARAMS) || paramKey === 'dayBasis' || paramKey === 'customSlots') return;
  const norm = typeof normalizeHalfWidthDecimalStr === 'function' ? normalizeHalfWidthDecimalStr(rawVal) : String(rawVal || '').normalize('NFKC');
  if (inpEl && (!evt || !evt.isComposing) && inpEl.value !== norm && !/[.]$/.test(norm)) {
    if (rawVal !== norm) inpEl.value = norm;
  }
  const parsed = parseFloat(norm);
  workloadSimParams[paramKey] = (!Number.isFinite(parsed) || parsed < 0) ? 0 : Math.min(9999, parsed);
  saveWorkloadSimParams();

  const canvas = document.getElementById('wrappedCanvas');
  if (!canvas) return;
  const data = collectWrappedWorkloadData(wrappedYearValue || selectedYear, wrappedEndMonth);
  updateWorkloadSimDynamicBadges(data);
  drawWrappedWorkloadCanvas(canvas, data);
}

function onWorkloadCustomSlotInput(idx, field, rawVal, inpEl = null, evt = null) {
  workloadSimParams.customSlots = sanitizeCustomSlots(workloadSimParams.customSlots);
  const slot = workloadSimParams.customSlots[idx];
  if (!slot) return;

  if (field === 'name') {
    slot.name = String(rawVal || '').replace(/[\r\n]+/g, ' ').slice(0, 24);
  } else if (field === 'unit') {
    slot.unit = (rawVal === 'month' || rawVal === 'week' || rawVal === 'day') ? rawVal : 'week';
  } else if (field === 'count' || field === 'hours') {
    const norm = typeof normalizeHalfWidthDecimalStr === 'function' ? normalizeHalfWidthDecimalStr(rawVal) : String(rawVal == null ? '' : rawVal).trim();
    if (inpEl && (!evt || !evt.isComposing) && rawVal !== norm && !/[.]$/.test(norm)) {
      inpEl.value = norm;
    }
    slot[field] = norm === '' ? '' : sanitizePositiveInputStr(norm, 999);
  }
  saveWorkloadSimParams();

  const canvas = document.getElementById('wrappedCanvas');
  if (!canvas) return;
  const data = collectWrappedWorkloadData(wrappedYearValue || selectedYear, wrappedEndMonth);
  updateWorkloadSimDynamicBadges(data);
  drawWrappedWorkloadCanvas(canvas, data);
}

function setWorkloadCustomSlotCategory(idx, cat) {
  workloadSimParams.customSlots = sanitizeCustomSlots(workloadSimParams.customSlots);
  if (!workloadSimParams.customSlots[idx]) return;
  workloadSimParams.customSlots[idx].category = cat === 'activity' ? 'activity' : 'private';
  saveWorkloadSimParams();
  renderWrappedCanvas();
}

function clearWorkloadCustomSlot(idx) {
  workloadSimParams.customSlots = sanitizeCustomSlots(workloadSimParams.customSlots);
  if (!workloadSimParams.customSlots[idx]) return;
  workloadSimParams.customSlots[idx].name = '';
  workloadSimParams.customSlots[idx].count = '';
  workloadSimParams.customSlots[idx].hours = '';
  saveWorkloadSimParams();
  renderWrappedCanvas();
}

function updateWorkloadSimDynamicBadges(d) {
  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };
  setTxt('wlSimHdrSummary', d.isOverflow
    ? `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ ⚡ 1日 +${d.overDailyHM} オーバー`
    : `活動 1日 ${d.activityDailyHM} (${d.activityPct.toFixed(1)}%) ／ 残り自由 1日 ${d.remainItem.dailyHM}`);
  setTxt('wlSimRes-sleep', `${formatWorkloadHoursVal(d.sleepItem.hours)}h (${d.sleepItem.pct.toFixed(1)}%)`);
  const byKey = {};
  d.activityItems.forEach(it => { byKey[it.key] = it; });
  ['live', 'live_guest', 'relevent', 'tokuten', 'orig', 'cover', 'short', 'lesson'].forEach(k => {
    if (byKey[k]) {
      setTxt(`wlSimRes-${k}`, `${formatWorkloadHoursVal(byKey[k].hours)}h (${byKey[k].pct.toFixed(1)}%)`);
    }
  });
  [0, 1].forEach(idx => {
    const ch = d.customComputedHours[idx] || 0;
    const pct = d.periodTotalHours > 0 ? (ch / d.periodTotalHours) * 100 : 0;
    setTxt(`wlSimRes-custom-${idx}`, ch > 0 ? `${formatWorkloadHoursVal(ch)}h (${pct.toFixed(1)}%)` : '未入力');
  });
}

function renderWorkloadSimBarUI(d) {
  const wrap = document.getElementById('wrappedWorkloadSimBar');
  if (!wrap) return;

  const p = d.params;
  const ss = d.songStats;
  const byKey = {};
  d.activityItems.forEach(it => { byKey[it.key] = it; });

  const dark = isDarkMode();
  const colOf = (l, dk) => dark ? dk : (typeof softenColorForLightMode === 'function' ? softenColorForLightMode(l) : l);
  const simDot = col => `<span class="inline-block w-2.5 h-2.5 rounded-[2px] shrink-0" style="background-color:${col};"></span>`;

  const summaryHdrTxt = d.isOverflow
    ? `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ ⚡ 1日 +${d.overDailyHM} オーバー`
    : `活動 1日 ${d.activityDailyHM} (${d.activityPct.toFixed(1)}%) ／ 残り自由 1日 ${d.remainItem.dailyHM}`;

  const basisSwitchHtml = d.canSwitchBasis ? `
    <div class="seg-wrap-sm seg-wrap-nowrap" title="年間の総時間（分母）の計算基準">
      <button type="button" onclick="setWorkloadDayBasis('full_year')" class="${p.dayBasis === 'full_year' ? 'seg-sm-on' : 'seg-sm-off'}">通年基準 (${d.spanDays}日)</button>
      <button type="button" onclick="setWorkloadDayBasis('elapsed')" class="${p.dayBasis === 'elapsed' ? 'seg-sm-on' : 'seg-sm-off'}">経過日数基準</button>
    </div>
  ` : '';

  const renderSongChips = (arr, emptyMsg) => arr.length
    ? arr.map(s => `<span class="wl-song-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold" title="${escapeHtml(s.detailTip || '')}"><span>${escapeHtml(s.title)}</span>${s.sourceLabel === 'リリース新録' ? '<span class="text-[9px] font-bold text-pink-600">[新録]</span>' : (s.sourceLabel === 'Full＋Release統合' ? '<span class="text-[9px] font-bold text-purple-600">[統合]</span>' : '')}</span>`).join('')
    : `<span class="text-[10.5px] text-slate-400">${emptyMsg}</span>`;

  const renderExcludedChips = (arr) => arr.length
    ? arr.map(s => `<span class="wl-song-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-semibold opacity-85" title="${escapeHtml(s.detailTip || '')}"><span>${escapeHtml(s.title)}</span><span class="text-[9px] text-slate-400">[${escapeHtml(s.reason)}]</span></span>`).join('')
    : '<span class="text-[10.5px] text-slate-400">なし</span>';

  const songPopoverHtml = `
    <div id="wlSongDetailPopover" onclick="event.stopPropagation()" class="${workloadShowSongDetail ? '' : 'hidden '}wl-song-popover absolute right-0 top-full mt-1.5 w-[min(92vw,660px)] max-h-80 overflow-y-auto custom-scroll rounded-xl p-3 z-50 text-[11px] space-y-2">
      <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-purple-200/60">
        <span class="font-bold text-slate-800">オリジナル曲 ／ カバー曲（Full動画＋リリース統合）の判定内訳</span>
        <button type="button" onclick="closeWorkloadSongDetail(event)" class="w-6 h-6 rounded-full hover:bg-purple-100 text-slate-400 hover:text-purple-700 font-bold text-sm flex items-center justify-center cursor-pointer" title="閉じる">×</button>
      </div>
      <div class="space-y-1">
        <div class="font-bold text-fuchsia-600">● オリジナル曲（Music: 雪見） 計 ${ss.origList.length}曲（Full ${ss.origFullCount} ＋ 新録 ${ss.origRelOnlyCount}）:</div>
        <div class="flex flex-wrap gap-1">${renderSongChips(ss.origList, '該当なし')}</div>
      </div>
      <div class="space-y-1 pt-1.5 border-t border-slate-200/60">
        <div class="font-bold text-blue-600">● カバー曲（他者作曲含む） 計 ${ss.coverList.length}曲（Full ${ss.coverFullCount} ＋ 新録 ${ss.coverRelOnlyCount}）:</div>
        <div class="flex flex-wrap gap-1">${renderSongChips(ss.coverList, '該当なし')}</div>
      </div>
      ${ss.mergedOrPriorExcluded.length > 0 ? `
        <div class="space-y-1 pt-1.5 border-t border-slate-200/60">
          <div class="font-bold text-slate-500">重複防止のため統合・除外したリリース収録曲 (${ss.mergedOrPriorExcluded.length}曲):</div>
          <div class="flex flex-wrap gap-1">${renderExcludedChips(ss.mergedOrPriorExcluded)}</div>
        </div>
      ` : ''}
    </div>
  `;

  const customPlaceholderNames = ['例: ジム', '例: 食事'];
  const customCardsHtml = [0, 1].map(idx => {
    const slot = p.customSlots[idx];
    const isAct = slot.category === 'activity';
    const pairList = isAct ? WORKLOAD_CUSTOM_COLORS.activity : WORKLOAD_CUSTOM_COLORS.private;
    const pair = pairList[idx % pairList.length];
    const ch = d.customComputedHours[idx] || 0;
    const pct = d.periodTotalHours > 0 ? (ch / d.periodTotalHours) * 100 : 0;
    const resTxt = ch > 0 ? `${formatWorkloadHoursVal(ch)}h (${pct.toFixed(1)}%)` : '未入力';
    const hasVal = !!(slot.name || slot.count || slot.hours);
    return `
      <div class="wl-sim-card">
        <div class="flex items-center justify-between gap-1">
          <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[10.5px] whitespace-nowrap">${simDot(colOf(pair.light, pair.dark))}<span>その他${idx + 1}</span></span>
          <div class="flex items-center gap-1 shrink-0">
            <span id="wlSimRes-custom-${idx}" class="font-mono text-[9.5px] font-bold text-slate-500 whitespace-nowrap">${escapeHtml(resTxt)}</span>
            ${hasVal ? `<button type="button" onclick="clearWorkloadCustomSlot(${idx})" class="px-1 py-0 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 font-bold text-[10px] leading-none cursor-pointer" title="空欄にクリア">×</button>` : ''}
          </div>
        </div>
        <div class="flex items-center gap-1">
          <input type="text" value="${escapeHtml(slot.name || '')}" placeholder="${customPlaceholderNames[idx]}" oninput="onWorkloadCustomSlotInput(${idx}, 'name', this.value)" class="wl-custom-name-input flex-1 min-w-0" />
          <div class="wl-cat-toggle shrink-0" title="活動・制作に含めるか、私生活（プライベート）として計上するかを選択">
            <button type="button" onclick="setWorkloadCustomSlotCategory(${idx}, 'activity')" class="wl-cat-btn ${isAct ? 'wl-cat-act-on' : 'wl-cat-off'}">活動</button>
            <button type="button" onclick="setWorkloadCustomSlotCategory(${idx}, 'private')" class="wl-cat-btn ${!isAct ? 'wl-cat-priv-on' : 'wl-cat-off'}">私生活</button>
          </div>
        </div>
        <div class="flex items-center justify-between gap-0.5">
          <select onchange="onWorkloadCustomSlotInput(${idx}, 'unit', this.value)" class="wl-custom-unit-select shrink-0" title="頻度の単位（月・週・日）">
            <option value="month" ${slot.unit === 'month' ? 'selected' : ''}>月</option>
            <option value="week" ${slot.unit === 'week' ? 'selected' : ''}>週</option>
            <option value="day" ${slot.unit === 'day' ? 'selected' : ''}>日</option>
          </select>
          <label class="inline-flex items-center gap-0.5"><input type="text" inputmode="decimal" autocomplete="off" value="${escapeHtml(String(slot.count == null ? '' : slot.count))}" placeholder="-" oninput="onWorkloadCustomSlotInput(${idx}, 'count', this.value, this, event)" oncompositionend="finalizeWorkloadHalfWidthInputEl(this, 999); onWorkloadCustomSlotInput(${idx}, 'count', this.value, this, event)" onblur="finalizeWorkloadHalfWidthInputEl(this, 999); onWorkloadCustomSlotInput(${idx}, 'count', this.value, this, event)" onkeydown="onWorkloadSimInputKeydown(event, this, 0.5, 999)" class="wl-sim-input" style="width:36px; padding:2px 3px;" /><span class="text-[9.5px] text-slate-500 whitespace-nowrap">回×</span></label>
          <label class="inline-flex items-center gap-0.5"><input type="text" inputmode="decimal" autocomplete="off" value="${escapeHtml(String(slot.hours == null ? '' : slot.hours))}" placeholder="-" oninput="onWorkloadCustomSlotInput(${idx}, 'hours', this.value, this, event)" oncompositionend="finalizeWorkloadHalfWidthInputEl(this, 999); onWorkloadCustomSlotInput(${idx}, 'hours', this.value, this, event)" onblur="finalizeWorkloadHalfWidthInputEl(this, 999); onWorkloadCustomSlotInput(${idx}, 'hours', this.value, this, event)" onkeydown="onWorkloadSimInputKeydown(event, this, 0.5, 999)" class="wl-sim-input" style="width:38px; padding:2px 3px;" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
        </div>
      </div>
    `;
  }).join('');

  const origSubLabel = ss.origRelOnlyCount > 0
    ? `${d.origCount}曲(動画${ss.origFullCount}+新録${ss.origRelOnlyCount})`
    : `${d.origCount}曲 × 1曲`;
  const coverSubLabel = ss.coverRelOnlyCount > 0
    ? `${d.coverCount}曲(動画${ss.coverFullCount}+新録${ss.coverRelOnlyCount})`
    : `${d.coverCount}曲 × 1曲`;

  const simCardHtml = (dotCol, title, resId, badgeTxt, inputHtml) => `
    <div class="wl-sim-card">
      <div class="flex items-center justify-between gap-1">
        <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[10.5px] whitespace-nowrap">${simDot(dotCol)}<span>${title}</span></span>
        <span ${resId ? `id="${resId}" ` : ''}class="font-mono text-[9.5px] font-bold text-slate-500 whitespace-nowrap">${badgeTxt}</span>
      </div>
      <div class="flex items-center justify-between gap-1">${inputHtml}</div>
    </div>`;

  const numInp = (paramKey, step, val, subTxt, subTip = '') =>
    `<span class="text-[10px] text-slate-500 truncate"${subTip ? ` title="${escapeHtml(subTip)}"` : ''}>${escapeHtml(subTxt)}</span><label class="inline-flex items-center gap-1 shrink-0"><input type="text" inputmode="decimal" autocomplete="off" value="${formatParamNum(val)}" oninput="onWorkloadParamInput('${paramKey}', this.value, this, event)" oncompositionend="finalizeWorkloadHalfWidthInputEl(this, 999); onWorkloadParamInput('${paramKey}', this.value, this, event)" onblur="finalizeWorkloadHalfWidthInputEl(this, 999); onWorkloadParamInput('${paramKey}', this.value, this, event)" onkeydown="onWorkloadSimInputKeydown(event, this, ${step}, 999)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>`;

  wrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" onclick="toggleWorkloadSimCollapse()" class="inline-flex items-center gap-1 font-bold text-slate-800 hover:text-purple-700 cursor-pointer">
          <span class="text-[10px] text-purple-700">${workloadSimCollapsed ? '▶' : '▼'}</span>
          <span>想定作業時間の設定</span>
        </button>
        <span id="wlSimHdrSummary" class="wl-sim-summary-pill px-2 py-0.5 rounded-[3px] font-mono font-bold text-[10.5px]">${escapeHtml(summaryHdrTxt)}</span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 ml-auto">
        ${basisSwitchHtml}
        <div id="wlSongDetailPopoverWrap" class="relative">
          <button type="button" onclick="toggleWorkloadSongDetail(event)" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">
            楽曲判定の内訳 (オリ${d.origCount}・カバー${d.coverCount}) ▾
          </button>
          ${songPopoverHtml}
        </div>
        <button type="button" onclick="resetWorkloadParams()" class="px-2.5 py-1 rounded-[3px] border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[10.5px] font-bold text-amber-800 cursor-pointer whitespace-nowrap">初期値に戻す</button>
      </div>
    </div>
    ${workloadSimCollapsed ? '' : `
      <div class="mt-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
        ${simCardHtml(colOf(byKey.stream.light, byKey.stream.dark), '配信（実測）', '', `${d.streamCount.toLocaleString()}回`, `<span class="text-[10px] text-slate-500">実測時間</span><span class="font-mono font-bold text-[10.5px] text-slate-800">${d.streamHours.toFixed(1)}h (${byKey.stream.pct.toFixed(1)}%)</span>`)}
        ${simCardHtml(colOf(byKey.live.light, byKey.live.dark), 'Live', 'wlSimRes-live', `${formatWorkloadHoursVal(byKey.live.hours)}h (${byKey.live.pct.toFixed(1)}%)`, numInp('livePerEvent', 5, p.livePerEvent, `${d.liveCount}回 × 1回`))}
        ${simCardHtml(colOf(byKey.live_guest.light, byKey.live_guest.dark), 'Live(Guest)', 'wlSimRes-live_guest', `${formatWorkloadHoursVal(byKey.live_guest.hours)}h (${byKey.live_guest.pct.toFixed(1)}%)`, numInp('liveGuestPerEvent', 5, p.liveGuestPerEvent, `${d.liveGuestCount}回 × 1回`))}
        ${simCardHtml(colOf(byKey.relevent.light, byKey.relevent.dark), 'リリイベ', 'wlSimRes-relevent', `${formatWorkloadHoursVal(byKey.relevent.hours)}h (${byKey.relevent.pct.toFixed(1)}%)`, numInp('relEventPerEvent', 2, p.relEventPerEvent, `${d.relEventCount}回 × 1回`))}
        ${simCardHtml(colOf(byKey.tokuten.light, byKey.tokuten.dark), '特典会', 'wlSimRes-tokuten', `${formatWorkloadHoursVal(byKey.tokuten.hours)}h (${byKey.tokuten.pct.toFixed(1)}%)`, numInp('tokutenPerEvent', 1, p.tokutenPerEvent, `${d.tokutenCount}回 × 1回`))}
        ${simCardHtml(colOf(d.sleepItem.light, d.sleepItem.dark), '睡眠', 'wlSimRes-sleep', `${formatWorkloadHoursVal(d.sleepItem.hours)}h (${d.sleepItem.pct.toFixed(1)}%)`, numInp('sleepPerDay', 0.5, p.sleepPerDay, `${d.spanDays}日 × 1日`))}
        ${simCardHtml(colOf(byKey.orig.light, byKey.orig.dark), 'オリジナル曲', 'wlSimRes-orig', `${formatWorkloadHoursVal(byKey.orig.hours)}h (${byKey.orig.pct.toFixed(1)}%)`, numInp('origPerSong', 5, p.origPerSong, origSubLabel, 'Musicが雪見の楽曲（Full動画＋リリース統合）'))}
        ${simCardHtml(colOf(byKey.cover.light, byKey.cover.dark), 'カバー曲', 'wlSimRes-cover', `${formatWorkloadHoursVal(byKey.cover.hours)}h (${byKey.cover.pct.toFixed(1)}%)`, numInp('coverPerSong', 2, p.coverPerSong, coverSubLabel, 'カバー曲および他者作曲の楽曲（Full動画＋リリース統合）'))}
        ${simCardHtml(colOf(byKey.short.light, byKey.short.dark), 'Short動画', 'wlSimRes-short', `${formatWorkloadHoursVal(byKey.short.hours)}h (${byKey.short.pct.toFixed(1)}%)`, numInp('shortPerVideo', 0.5, p.shortPerVideo, `${d.shortCount}本 × 1本`))}
        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[10.5px] whitespace-nowrap">${simDot(colOf(byKey.lesson.light, byKey.lesson.dark))}<span>レッスン</span></span>
            <span id="wlSimRes-lesson" class="font-mono text-[9.5px] font-bold text-slate-500 whitespace-nowrap">${formatWorkloadHoursVal(byKey.lesson.hours)}h (${byKey.lesson.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1 pt-0.5">
            <label class="inline-flex items-center gap-0.5"><span class="text-[9.5px] text-slate-500">月</span><input type="text" inputmode="decimal" autocomplete="off" value="${formatParamNum(p.lessonPerMonth)}" oninput="onWorkloadParamInput('lessonPerMonth', this.value, this, event)" oncompositionend="finalizeWorkloadHalfWidthInputEl(this, 99); onWorkloadParamInput('lessonPerMonth', this.value, this, event)" onblur="finalizeWorkloadHalfWidthInputEl(this, 99); onWorkloadParamInput('lessonPerMonth', this.value, this, event)" onkeydown="onWorkloadSimInputKeydown(event, this, 0.5, 99)" class="wl-sim-input" style="width:40px;" /><span class="text-[9.5px] text-slate-500">回×</span></label>
            <label class="inline-flex items-center gap-0.5"><input type="text" inputmode="decimal" autocomplete="off" value="${formatParamNum(p.lessonPerSession)}" oninput="onWorkloadParamInput('lessonPerSession', this.value, this, event)" oncompositionend="finalizeWorkloadHalfWidthInputEl(this, 99); onWorkloadParamInput('lessonPerSession', this.value, this, event)" onblur="finalizeWorkloadHalfWidthInputEl(this, 99); onWorkloadParamInput('lessonPerSession', this.value, this, event)" onkeydown="onWorkloadSimInputKeydown(event, this, 0.5, 99)" class="wl-sim-input" style="width:40px;" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>
        ${customCardsHtml}
      </div>
    `}
  `;
}

// =========================================================================
// Canvas インフォグラフィック描画
// =========================================================================
function buildWorkloadCanvasTheme(baseTh) {
  if (baseTh.isDark) {
    return {
      ...baseTh,
      ink1: '#f8fafc',
      ink2: '#e2e8f0',
      ink3: '#cbd5e1',
      mutedInk: '#94a3b8',
      gridLine: '#2d254c',
      divider: '#362c59',
      calloutBg: '#19142c',
      rowTrackBg: '#1c1633',
      breakdownBoxBg: '#151126',
      barText: '#ffffff',
      barShadow: 'rgba(0, 0, 0, 0.45)'
    };
  }
  return {
    ...baseTh,
    ink1: '#1e1b2e',
    ink2: '#334155',
    ink3: '#475569',
    mutedInk: '#64748b',
    gridLine: '#eae4f7',
    divider: '#d8cef0',
    calloutBg: '#ffffff',
    rowTrackBg: '#f4f0fc',
    breakdownBoxBg: '#faf8ff',
    barText: '#1e1b2e',
    barShadow: 'rgba(255, 255, 255, 0.72)'
  };
}

function getWorkloadItemColor(item, th) {
  const raw = th.isDark ? item.dark : item.light;
  if (item.key === 'remain') return raw;
  return (!th.isDark && typeof softenColorForLightMode === 'function')
    ? softenColorForLightMode(raw)
    : raw;
}

function drawUnifiedBarText(ctx, text, cx, cy, fontPx, fontFam, th) {
  ctx.save();
  ctx.font = `700 ${fontPx}px ${fontFam}`;
  ctx.fillStyle = th.barText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = th.barShadow;
  ctx.shadowBlur = 2.5;
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

function relaxHorizontalBoxes(boxes, minX, maxX, gap = 8) {
  if (!boxes.length) return;
  boxes.sort((a, b) => a.anchorX - b.anchorX);
  boxes.forEach(b => {
    b.x = Math.max(minX, Math.min(maxX - b.w, b.anchorX - b.w / 2));
  });
  for (let i = 1; i < boxes.length; i++) {
    if (boxes[i].x < boxes[i - 1].x + boxes[i - 1].w + gap) {
      boxes[i].x = boxes[i - 1].x + boxes[i - 1].w + gap;
    }
  }
  if (boxes[boxes.length - 1].x + boxes[boxes.length - 1].w > maxX) {
    boxes[boxes.length - 1].x = Math.max(minX, maxX - boxes[boxes.length - 1].w);
    for (let i = boxes.length - 2; i >= 0; i--) {
      if (boxes[i].x + boxes[i].w + gap > boxes[i + 1].x) {
        boxes[i].x = Math.max(minX, boxes[i + 1].x - gap - boxes[i].w);
      }
    }
  }
}

function drawWorkloadSectionTitle(ctx, x, y, w, title, badgeText, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  let badgeW = 0;
  if (badgeText) {
    ctx.font = `700 ${compact ? 10.5 : 12}px ${fontFam}`;
    badgeW = ctx.measureText(badgeText).width + 16;
    const bh = compact ? 21 : 23;
    fillStrokeCard(ctx, x + w - badgeW, y - 1, badgeW, bh, 3, th.badgeBg, null, 0);
    ctx.fillStyle = th.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, x + w - badgeW / 2, y + bh / 2 - 0.5);
  }
  ctx.fillStyle = th.ink1;
  ctx.font = `700 ${compact ? 14.5 : 17}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fitCanvasText(ctx, title, Math.max(80, w - badgeW - 10)), x, y);
}

function drawWorkload24hGroupedSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const privPart = d.privateCustomTotalHours > 0 ? ` / 私生活 ${d.privateCustomShortHM}` : '';
  const badgeTxt = d.isOverflow
    ? `計 ${d.usedDailyHM} / 日（+${d.overDailyHM} 超過）`
    : `活動 ${d.activityDailyHM}${privPart} / 睡眠 ${d.sleepItem.dailyHM} / 残り ${d.remainItem.dailyHM}`;

  drawWorkloadSectionTitle(ctx, x, y, w, '1日（24時間）の生活タイムスケジュール', badgeTxt, th, compact);

  const segments = d.scheduleGroups;
  const denomHours = d.isOverflow ? Math.max(d.periodTotalHours, d.usedTotalHours) : d.periodTotalHours;
  const minInsideW = compact ? 68 : 80;
  let curCalcX = x;
  const segGeoms = segments.map((seg, idx) => {
    const segW = idx === segments.length - 1
      ? Math.max(0, x + w - curCalcX)
      : Math.max(0, (seg.hours / Math.max(1, denomHours)) * w);
    const sx = curCalcX;
    curCalcX += segW;
    return { seg, sx, segW, anchorX: sx + segW / 2, showInside: segW >= minInsideW };
  }).filter(g => g.segW > 0.2);

  const narrow = segGeoms.filter(g => !g.showInside);
  const upperCallouts = narrow.filter((_, i) => i % 2 === 0);
  const lowerCallouts = narrow.filter((_, i) => i % 2 === 1);
  const pillFontPx = compact ? 10.5 : 11.8;
  const pillH = compact ? 20 : 23;
  ctx.font = `700 ${pillFontPx}px ${fontFam}`;

  const prepTiers = (list) => {
    if (!list.length) return [];
    const tCnt = list.length >= 3 ? 2 : 1;
    const tiers = Array.from({ length: tCnt }, () => []);
    list.forEach((g, idx) => {
      const txt = `${g.seg.shortLabel} ${g.seg.dailyShortHM} (${g.seg.pct.toFixed(1)}%)`;
      const bw = Math.min(w * 0.48, 19 + ctx.measureText(txt).width + 12);
      tiers[idx % tCnt].push({ ...g, text: txt, w: bw, h: pillH, x: g.anchorX - bw / 2 });
    });
    const out = tiers.filter(t => t.length > 0);
    out.forEach(tb => relaxHorizontalBoxes(tb, x, x + w, 7));
    return out;
  };

  const upperTiers = prepTiers(upperCallouts);
  const lowerTiers = prepTiers(lowerCallouts);
  const titleBottomY = y + (compact ? 24 : 30);
  const tierStep = pillH + (compact ? 4 : 5);
  const barH = compact ? 54 : 70;
  const subStripH = compact ? 11 : 14;
  const barY = titleBottomY + (upperTiers.length ? upperTiers.length * tierStep + 8 : 12);

  ctx.save();
  drawRoundedRectPath(ctx, x, barY, w, barH, 6);
  ctx.fillStyle = th.rowTrackBg;
  ctx.fill();
  ctx.clip();

  segGeoms.forEach((g, idx) => {
    const col = getWorkloadItemColor(g.seg, th);
    const hasSub = g.seg.isCompositeGroup && Array.isArray(g.seg.subItems) && g.seg.subItems.length > 0;
    const mainH = hasSub ? (barH - subStripH) : barH;
    ctx.fillStyle = col;
    ctx.fillRect(g.sx, barY, g.segW, mainH);

    if (hasSub) {
      let subX = g.sx;
      const subSum = Math.max(0.001, g.seg.subItems.reduce((a, s) => a + s.hours, 0));
      g.seg.subItems.forEach((subIt, sIdx) => {
        const sw = sIdx === g.seg.subItems.length - 1
          ? Math.max(0, g.sx + g.segW - subX)
          : Math.max(0, (subIt.hours / subSum) * g.segW);
        ctx.fillStyle = getWorkloadItemColor(subIt, th);
        ctx.fillRect(subX, barY + mainH, sw, subStripH);
        if (sIdx > 0 && sw > 1.5) {
          ctx.fillStyle = th.pageBg;
          ctx.fillRect(subX, barY + mainH, 1.2, subStripH);
        }
        subX += sw;
      });
      ctx.fillStyle = th.pageBg;
      ctx.fillRect(g.sx, barY + mainH - 0.6, g.segW, 1.2);
    }

    if (idx > 0) {
      ctx.fillStyle = th.pageBg;
      ctx.fillRect(g.sx, barY, 1.8, barH);
    }

    if (g.showInside) {
      const timeAndPct = g.segW >= (compact ? 105 : 122)
        ? `${g.seg.dailyShortHM} (${g.seg.pct.toFixed(1)}%)`
        : g.seg.dailyShortHM;
      drawUnifiedBarText(ctx, fitCanvasText(ctx, g.seg.shortLabel, g.segW - 8), g.sx + g.segW / 2, barY + mainH * 0.35, compact ? 11 : 13, fontFam, th);
      drawUnifiedBarText(ctx, fitCanvasText(ctx, timeAndPct, g.segW - 6), g.sx + g.segW / 2, barY + mainH * 0.72, compact ? 9.8 : 11.4, fontFam, th);
    }
  });
  ctx.restore();

  if (d.isOverflow && denomHours > 0) {
    const mx = Math.round(x + (d.periodTotalHours / denomHours) * w) + 0.5;
    ctx.save();
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(mx, barY - 6);
    ctx.lineTo(mx, barY + barH + 14);
    ctx.stroke();
    ctx.restore();
  }

  const axisY = barY + barH + 5;
  ctx.fillStyle = th.ink2;
  ctx.font = `700 ${compact ? 10.2 : 11.5}px ${fontFam}`;
  ctx.textBaseline = 'top';
  if (!d.isOverflow) {
    [0, 3, 6, 9, 12, 15, 18, 21, 24].forEach((hr, ti) => {
      ctx.textAlign = ti === 0 ? 'left' : (ti === 8 ? 'right' : 'center');
      ctx.fillText(`${hr}h`, x + (hr / 24) * w, axisY);
    });
  } else {
    ctx.textAlign = 'left';
    ctx.fillText('0h', x, axisY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e11d48';
    ctx.fillText(`⚡ 並行作業込み 計 ${(d.usedTotalHours / Math.max(1, d.spanDays)).toFixed(1)}h / 日（24時間を +${d.overDailyHM} オーバー！）`, x + w, axisY);
  }

  const drawCallout = (box, pillY, isUpper) => {
    const col = getWorkloadItemColor(box.seg, th);
    const anchorY = isUpper ? (barY + 4) : (barY + barH - 3);
    const stemY = isUpper ? (barY - 5) : (axisY + (compact ? 14 : 17));
    const tx = Math.max(box.x + 11, Math.min(box.x + box.w - 11, box.anchorX));
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(box.anchorX, anchorY);
    ctx.lineTo(box.anchorX, stemY);
    ctx.lineTo(tx, isUpper ? (pillY + box.h) : pillY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(box.anchorX, anchorY, 3, 0, Math.PI * 2);
    ctx.fillStyle = th.calloutBg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = col;
    ctx.stroke();
    fillStrokeCard(ctx, box.x, pillY, box.w, box.h, 5, th.calloutBg, col, 1.4);
    fillStrokeCard(ctx, box.x + 6, pillY + (box.h - 9) / 2, 9, 9, 2, col, null, 0);
    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${pillFontPx}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitCanvasText(ctx, box.text, box.w - 22), box.x + 19, pillY + box.h / 2 + 0.5);
    ctx.restore();
  };

  upperTiers.forEach((tb, tIdx) => tb.forEach(box => drawCallout(box, barY - (tIdx + 1) * tierStep - 5, true)));
  let afterY = axisY + (compact ? 18 : 22);
  lowerTiers.forEach((tb, tIdx) => {
    const py = axisY + (compact ? 17 : 20) + tIdx * tierStep;
    tb.forEach(box => drawCallout(box, py, false));
    afterY = py + pillH + 9;
  });

  const compGroups = segments.filter(g => g.isCompositeGroup && g.subItems && g.subItems.length);
  if (compGroups.length) {
    const rowH = compact ? 19 : 23;
    const padY = compact ? 5 : 7;
    const boxH = compGroups.length * rowH + padY * 2;
    if (afterY + boxH <= y + h + 6) {
      fillStrokeCard(ctx, x, afterY, w, boxH, 5, th.breakdownBoxBg, th.gridLine, 1);
      compGroups.forEach((grp, gIdx) => {
        const ry = afterY + padY + gIdx * rowH + rowH / 2;
        let curLx = x + 10;
        const gCol = getWorkloadItemColor(grp, th);
        const gTxt = `${grp.shortLabel} ${grp.dailyShortHM}`;
        ctx.font = `700 ${compact ? 9.8 : 11}px ${fontFam}`;
        const gBw = ctx.measureText(gTxt).width + 16;
        const gBh = compact ? 15 : 18;
        fillStrokeCard(ctx, curLx, ry - gBh / 2, gBw, gBh, 3.5, gCol, null, 0);
        drawUnifiedBarText(ctx, gTxt, curLx + gBw / 2, ry + 0.5, compact ? 9.6 : 10.8, fontFam, th);
        curLx += gBw + 8;

        ctx.fillStyle = th.mutedInk;
        ctx.font = `700 ${compact ? 10 : 11}px ${fontFam}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('内訳：', curLx, ry + 0.5);
        curLx += ctx.measureText('内訳：').width + 4;

        grp.subItems.forEach((sub, sIdx) => {
          if (sIdx > 0) {
            ctx.fillStyle = th.mutedInk;
            ctx.fillText('＋', curLx, ry + 0.5);
            curLx += ctx.measureText('＋').width + 5;
          }
          const sTxt = `${sub.shortLabel} ${sub.dailyShortHM}`;
          ctx.font = `700 ${compact ? 10 : 11.2}px ${fontFam}`;
          const needW = 13 + ctx.measureText(sTxt).width;
          if (curLx + needW > x + w - 8) return;
          fillStrokeCard(ctx, curLx, ry - 4.5, 9, 9, 2, getWorkloadItemColor(sub, th), null, 0);
          ctx.fillStyle = th.ink1;
          ctx.fillText(sTxt, curLx + 13, ry + 0.5);
          curLx += needW + 7;
        });
      });
    }
  }
}

function drawWorkloadActivityRankingSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  drawWorkloadSectionTitle(ctx, x, y, w, '活動・制作時間の内訳ランキング', `活動合計 ${formatWorkloadHoursVal(d.activityTotalHours)}h（丸${d.activityDaysEquiv.toFixed(1)}日分）＝ 100%`, th, compact);
  const ranked = d.activityItems.filter(it => it.hours > 0).slice().sort((a, b) => b.hours - a.hours);
  const bodyTop = y + (compact ? 26 : 34);
  const bodyH = h - (bodyTop - y);
  if (!ranked.length) return;

  const otherCnt = ranked.filter(it => it.groupKey === 'other_act').length;
  const rowStep = Math.min(compact ? 31 : 46, bodyH / ranked.length);
  const barThick = Math.max(compact ? 16 : 22, Math.min(compact ? 22 : 30, Math.floor(rowStep * 0.70)));
  const nameColW = compact ? 174 : 212;
  const valColW = compact ? 202 : 242;
  const trackX = x + nameColW;
  const trackW = Math.max(110, w - nameColW - valColW - 10);
  const maxH = Math.max(1, ranked[0].hours);

  ranked.forEach((it, idx) => {
    const ry = bodyTop + idx * rowStep + (rowStep - barThick) / 2;
    const midY = ry + barThick / 2;
    const col = getWorkloadItemColor(it, th);

    ctx.fillStyle = th.mutedInk;
    ctx.font = `700 ${compact ? 10.5 : 12}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${idx + 1}.`, x + 19, midY + 0.5);
    fillStrokeCard(ctx, x + 25, midY - 6, 12, 12, 3, col, null, 0);

    const showTag = it.groupKey === 'production' || it.groupKey === 'event' || (it.groupKey === 'other_act' && otherCnt >= 2);
    let tagW = 0;
    let gm = null;
    if (showTag) {
      gm = WORKLOAD_GROUP_META[it.groupKey];
      ctx.font = `700 ${compact ? 8.5 : 9.5}px ${fontFam}`;
      tagW = ctx.measureText(gm.shortTag).width + 18;
    }

    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${compact ? 11.8 : 13.8}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.fillText(fitCanvasText(ctx, it.label, Math.max(54, trackX - 6 - tagW - (x + 43))), x + 43, midY + 0.5);

    if (showTag && gm) {
      const tagFont = compact ? 8.5 : 9.5;
      ctx.font = `700 ${tagFont}px ${fontFam}`;
      const tw = ctx.measureText(gm.shortTag).width + 10;
      const thTag = compact ? 14 : 16;
      fillStrokeCard(ctx, trackX - tw - 7, midY - thTag / 2, tw, thTag, 3, getWorkloadItemColor(gm, th), null, 0);
      drawUnifiedBarText(ctx, gm.shortTag, trackX - tw / 2 - 7, midY + 0.5, tagFont, fontFam, th);
    }

    fillStrokeCard(ctx, trackX, ry, trackW, barThick, 5, th.rowTrackBg, null, 0);
    const fillW = Math.max(6, Math.round((it.hours / maxH) * trackW));
    fillStrokeCard(ctx, trackX, ry, fillW, barThick, 5, col, null, 0);

    const pctTxt = `${it.shareOfActivityPct.toFixed(1)}%`;
    if (fillW >= 54) {
      drawUnifiedBarText(ctx, pctTxt, trackX + fillW / 2, midY + 0.5, compact ? 10.5 : 12, fontFam, th);
    } else {
      ctx.fillStyle = th.ink2;
      ctx.font = `700 11.5px ${fontFam}`;
      ctx.textAlign = 'left';
      ctx.fillText(pctTxt, trackX + fillW + 7, midY + 0.5);
    }

    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${compact ? 11.8 : 13.6}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${formatWorkloadHoursVal(it.hours)}h (${it.daysEquiv.toFixed(1)}日 / 日${it.dailyShortHM})`, x + w, midY + 0.5);
  });
}

function drawWorkloadSummaryTableSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  drawWorkloadSectionTitle(ctx, x, y, w, '年間・1日換算 サマリー表', `基準：${d.spanDays.toLocaleString()}日（${d.periodTotalHours.toLocaleString()}h）`, th, compact);

  const tblTop = y + (compact ? 25 : 32);
  const hdrRowH = compact ? 24 : 30;
  const noteAreaH = compact ? 22 : 30;
  const totalRows = d.activityItems.length + 1 + 1 + d.privateCustomItems.length + 1;
  const rowH = Math.max(compact ? 24 : 38, Math.floor((h - (tblTop - y) - hdrRowH - noteAreaH) / totalRows));

  const colItemX = x + 6;
  const colHoursR = x + Math.round(w * 0.45);
  const colDaysR = x + Math.round(w * 0.63);
  const colPctR = x + Math.round(w * 0.79);
  const colDailyR = x + w - 6;
  const isAnnual = !d.isAll && !d.isMulti && d.endM === 12;

  fillStrokeCard(ctx, x, tblTop, w, hdrRowH, 4, th.badgeBg, null, 0);
  ctx.fillStyle = th.badgeText;
  ctx.font = `700 ${compact ? 11 : 12.5}px ${fontFam}`;
  ctx.textBaseline = 'middle';
  const hMid = tblTop + hdrRowH / 2 + 0.5;
  ctx.textAlign = 'left';
  ctx.fillText('項目', colItemX + 4, hMid);
  ctx.textAlign = 'right';
  ctx.fillText(isAnnual ? '年間時間' : '期間時間', colHoursR, hMid);
  ctx.fillText(isAnnual ? '年換算(日)' : '日数換算', colDaysR, hMid);
  ctx.fillText('割合', colPctR, hMid);
  ctx.fillText('1日換算', colDailyR, hMid);

  let curY = tblTop + hdrRowH;
  const fontPx = compact ? 12 : 14.5;

  const drawRow = (cfg, hiBg = null, isBold = false) => {
    if (hiBg) {
      ctx.fillStyle = hiBg;
      ctx.fillRect(x, curY, w, rowH);
    }
    ctx.strokeStyle = th.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, Math.round(curY + rowH) + 0.5);
    ctx.lineTo(x + w, Math.round(curY + rowH) + 0.5);
    ctx.stroke();

    const midY = curY + rowH / 2 + 0.5;
    if (cfg.dotColor) {
      fillStrokeCard(ctx, colItemX + 2, midY - 6, 11, 11, 3, cfg.dotColor, null, 0);
    }
    ctx.fillStyle = cfg.textColor || th.ink1;
    ctx.font = `${isBold ? '800' : '700'} ${fontPx}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lx = cfg.dotColor ? (colItemX + 19) : (colItemX + 4);
    ctx.fillText(fitCanvasText(ctx, cfg.label, Math.max(70, colHoursR - 70 - lx)), lx, midY);

    ctx.textAlign = 'right';
    ctx.fillText(`${formatWorkloadHoursVal(cfg.hours)}h`, colHoursR, midY);
    ctx.fillStyle = cfg.textColor || th.ink2;
    ctx.fillText(cfg.daysText, colDaysR, midY);
    ctx.fillStyle = cfg.textColor || th.ink1;
    ctx.fillText(cfg.pctText, colPctR, midY);
    ctx.fillText(cfg.dailyText, colDailyR, midY);
    curY += rowH;
  };

  d.activityItems.forEach(it => drawRow({
    dotColor: getWorkloadItemColor(it, th),
    label: it.label,
    hours: it.hours,
    daysText: `${it.daysEquiv.toFixed(1)}日`,
    pctText: `${it.pct.toFixed(1)}%`,
    dailyText: it.dailyHM
  }));

  drawRow({
    label: '活動・制作 合計',
    hours: d.activityTotalHours,
    daysText: `${d.activityDaysEquiv.toFixed(1)}日`,
    pctText: `${d.activityPct.toFixed(1)}%`,
    dailyText: d.activityDailyHM,
    textColor: th.isDark ? '#f3e8ff' : '#6b21a8'
  }, th.isDark ? 'rgba(168, 85, 247, 0.22)' : '#f3e8ff', true);

  drawRow({
    dotColor: getWorkloadItemColor(d.sleepItem, th),
    label: d.sleepItem.label,
    hours: d.sleepItem.hours,
    daysText: `${d.sleepItem.daysEquiv.toFixed(1)}日`,
    pctText: `${d.sleepItem.pct.toFixed(1)}%`,
    dailyText: d.sleepItem.dailyHM
  });

  d.privateCustomItems.forEach(pi => drawRow({
    dotColor: getWorkloadItemColor(pi, th),
    label: `${pi.label}（私生活）`,
    hours: pi.hours,
    daysText: `${pi.daysEquiv.toFixed(1)}日`,
    pctText: `${pi.pct.toFixed(1)}%`,
    dailyText: pi.dailyHM
  }));

  if (!d.isOverflow) {
    drawRow({
      dotColor: getWorkloadItemColor(d.remainItem, th),
      label: d.remainItem.label,
      hours: d.remainItem.hours,
      daysText: `${d.remainItem.daysEquiv.toFixed(1)}日`,
      pctText: `${d.remainItem.pct.toFixed(1)}%`,
      dailyText: d.remainItem.dailyHM
    });
  } else {
    drawRow({
      dotColor: '#e11d48',
      label: '⚡ 24h オーバー分',
      hours: d.overHours,
      daysText: `+${d.overDaysEquiv.toFixed(1)}日`,
      pctText: `+${d.overPct.toFixed(1)}%`,
      dailyText: `+${d.overDailyHM}`,
      textColor: th.isDark ? '#fecdd3' : '#be123c'
    }, th.isDark ? 'rgba(244, 63, 94, 0.22)' : '#ffe4e6', true);
  }

  ctx.fillStyle = th.mutedInk;
  ctx.font = `600 ${compact ? 9.5 : 10.4}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fitCanvasText(ctx, '※配信は実測時間、他は想定時間による試算値。', w), x, curY + 7);
}

function formatCustomSlotAssumptionText(slot) {
  if (!slot) return '';
  const unitJa = slot.unit === 'day' ? '日' : (slot.unit === 'week' ? '週' : '月');
  return `${unitJa}${formatParamNum(slot.count)}回×${formatParamNum(slot.hours)}h`;
}

function buildWorkloadHighlightAssumptionChips(d, th) {
  const p = d.params;
  const byKey = {};
  d.activityItems.forEach(it => { byKey[it.key] = it; });
  const cOf = (it, fallback) => it ? getWorkloadItemColor(it, th) : fallback;

  const chips = [
    { label: '配信：実測', color: cOf(byKey.stream, '#7c5cc4') }
  ];
  if (d.origCount > 0 || p.origPerSong > 0) {
    chips.push({ label: `オリ曲：${formatParamNum(p.origPerSong)}h/曲`, color: cOf(byKey.orig, '#b05ca6') });
  }
  if (d.coverCount > 0 || p.coverPerSong > 0) {
    chips.push({ label: `カバー曲：${formatParamNum(p.coverPerSong)}h/曲`, color: cOf(byKey.cover, '#2f84cf') });
  }
  if (d.shortCount > 0 || p.shortPerVideo > 0) {
    chips.push({ label: `Short：${formatParamNum(p.shortPerVideo)}h/本`, color: cOf(byKey.short, '#1ba3a8') });
  }
  if (d.liveCount > 0 || p.livePerEvent > 0) {
    chips.push({ label: `Live：${formatParamNum(p.livePerEvent)}h/回`, color: cOf(byKey.live, '#cf4a55') });
  }
  if (d.liveGuestCount > 0) {
    chips.push({ label: `Guest：${formatParamNum(p.liveGuestPerEvent)}h/回`, color: cOf(byKey.live_guest, '#de7935') });
  }
  if (d.relEventCount > 0) {
    chips.push({ label: `リリイベ：${formatParamNum(p.relEventPerEvent)}h/回`, color: cOf(byKey.relevent, '#de9e2b') });
  }
  if (d.tokutenCount > 0) {
    chips.push({ label: `特典会：${formatParamNum(p.tokutenPerEvent)}h/回`, color: cOf(byKey.tokuten, '#5aa3cf') });
  }
  if (p.lessonPerMonth > 0 && p.lessonPerSession > 0) {
    chips.push({ label: `レッスン：月${formatParamNum(p.lessonPerMonth)}回×${formatParamNum(p.lessonPerSession)}h`, color: cOf(byKey.lesson, '#2f9e74') });
  }
  p.customSlots.forEach((slot, idx) => {
    const ch = d.customComputedHours[idx] || 0;
    if (ch <= 0) return;
    const isAct = slot.category === 'activity';
    const pairList = isAct ? WORKLOAD_CUSTOM_COLORS.activity : WORKLOAD_CUSTOM_COLORS.private;
    const pair = pairList[idx % pairList.length];
    const name = String(slot.name || '').trim() || (isAct ? `その他活動${idx + 1}` : `私生活${idx + 1}`);
    chips.push({
      label: `${name}：${formatCustomSlotAssumptionText(slot)}`,
      color: th.isDark ? pair.dark : (typeof softenColorForLightMode === 'function' ? softenColorForLightMode(pair.light) : pair.light)
    });
  });
  chips.push({ label: `睡眠：1日${formatParamNum(p.sleepPerDay)}h`, color: getWorkloadItemColor(d.sleepItem, th) });
  return chips;
}

function drawWorkloadHighlightAssumptionsStrip(ctx, x, y, w, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const chips = buildWorkloadHighlightAssumptionChips(d, th);
  const tagLabel = '計算の想定数値';
  const fontPx = compact ? 10.2 : 11.4;
  const lineH = compact ? 18 : 20;
  const padX = compact ? 9 : 12;
  const padY = compact ? 5 : 6;

  ctx.font = `700 ${compact ? 9.8 : 10.8}px ${fontFam}`;
  const hdrBadgeW = ctx.measureText(tagLabel).width + 14;
  const firstLineStartX = x + padX + hdrBadgeW + 10;
  const nextLineStartX = x + padX;
  const maxRightX = x + w - padX;

  ctx.font = `700 ${fontPx}px ${fontFam}`;
  const placed = [];
  let curX = firstLineStartX;
  let lineIdx = 0;

  chips.forEach(ch => {
    const itemW = 11 + ctx.measureText(ch.label).width + (compact ? 10 : 14);
    if (curX + itemW > maxRightX && curX > (lineIdx === 0 ? firstLineStartX : nextLineStartX)) {
      lineIdx += 1;
      curX = nextLineStartX;
    }
    placed.push({ ...ch, px: curX, lineIdx });
    curX += itemW;
  });

  const totalLines = lineIdx + 1;
  const boxH = padY * 2 + totalLines * lineH;
  fillStrokeCard(ctx, x, y, w, boxH, 5, th.breakdownBoxBg, th.gridLine, 1);

  // 左端「計算の想定数値」ラベルピル
  const hdrBadgeH = compact ? 16 : 18;
  const hdrBadgeY = y + padY + (lineH - hdrBadgeH) / 2;
  fillStrokeCard(ctx, x + padX, hdrBadgeY, hdrBadgeW, hdrBadgeH, 3.5, th.badgeBg, null, 0);
  ctx.fillStyle = th.badgeText;
  ctx.font = `700 ${compact ? 9.8 : 10.8}px ${fontFam}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagLabel, x + padX + hdrBadgeW / 2, hdrBadgeY + hdrBadgeH / 2 + 0.5);

  // 各項目の想定数値チップ
  ctx.font = `700 ${fontPx}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  placed.forEach(item => {
    const cy = y + padY + item.lineIdx * lineH + lineH / 2;
    fillStrokeCard(ctx, item.px, cy - 4, 8, 8, 2, item.color, null, 0);
    ctx.fillStyle = th.ink1;
    ctx.fillText(item.label, item.px + 11, cy + 0.5);
  });

  return y + boxH;
}

function drawWrappedWorkloadCanvas(canvas, d) {
  const th = buildWorkloadCanvasTheme(FLAT_RESULT_THEMES[wrappedTheme === 'dark' ? 'dark' : 'light']);
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const isLandscape = wrappedLayout === 'landscape';
  const W = isLandscape ? 1920 : 1080;
  const H = isLandscape ? 1080 : 1350;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = th.pageBg;
  ctx.fillRect(0, 0, W, H);

  const pad = isLandscape ? 40 : 32;
  const hdrH = isLandscape ? 56 : 50;
  const yVal = wrappedYearValue || selectedYear;
  const periodHeading = d.isAll
    ? '全期間'
    : (d.isMulti ? formatYearSpecLabel(yVal, false) : (d.endM < 12 ? `${yVal}年 1〜${d.endM}月` : `${yVal}年`));

  ctx.fillStyle = th.headerTitle;
  ctx.font = `700 ${isLandscape ? 25 : 21}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${periodHeading} 作業量・時間換算 Report`, pad, hdrH / 2 + 2);

  ctx.fillStyle = th.headerSub;
  ctx.font = `700 ${isLandscape ? 12.5 : 11}px ${fontFam}`;
  ctx.textAlign = 'right';
  ctx.fillText('YUKIMI ACTIVITY WORKLOAD & TIME SHARE', W - pad, hdrH / 2 + 2);

  ctx.strokeStyle = th.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, hdrH + 0.5);
  ctx.lineTo(W - pad, hdrH + 0.5);
  ctx.stroke();

  const isAnnualUnit = workloadHighlightUnit === 'annual';
  const hasPriv = d.privateCustomTotalHours > 0;
  const privNamesStr = d.privateCustomItems.map(pi => pi.shortLabel).join('・');
  const periodPrefix = (!d.isAll && !d.isMulti && d.endM === 12) ? '年間' : '期間';

  // 上部ハイライト：すべてのカードの単位表記（1日あたり or 年間時間）を完全統一
  const kpis = [
    {
      label: '活動・制作時間（睡眠・私生活除く）',
      color: th.isDark ? '#a855f7' : '#9333ea',
      val: isAnnualUnit ? formatWorkloadHoursVal(d.activityTotalHours) : d.activityDailyHM,
      unit: isAnnualUnit ? '時間' : '/ 日',
      badge: `${d.activityPct.toFixed(1)}%`,
      badgeBg: th.badgeBg,
      badgeFg: th.badgeText,
      sub1: isAnnualUnit
        ? `1日あたり ${d.activityDailyHM}（丸${d.activityDaysEquiv.toFixed(1)}日分）`
        : `${periodPrefix} ${formatWorkloadHoursVal(d.activityTotalHours)}h（丸${d.activityDaysEquiv.toFixed(1)}日分）`,
      sub2: `実測配信 ${d.streamHours.toFixed(1)}h ＋ 楽曲・動画・イベント等 ${formatWorkloadHoursVal(Math.max(0, d.activityTotalHours - d.streamHours))}h`
    },
    {
      label: '睡眠時間（設定値）',
      color: '#6366f1',
      val: isAnnualUnit ? formatWorkloadHoursVal(d.sleepItem.hours) : d.sleepItem.dailyHM,
      unit: isAnnualUnit ? '時間' : '/ 日',
      badge: `${d.sleepItem.pct.toFixed(1)}%`,
      badgeBg: th.badgeBg,
      badgeFg: th.badgeText,
      sub1: isAnnualUnit
        ? `1日あたり ${d.sleepItem.dailyHM}（丸${d.sleepItem.daysEquiv.toFixed(1)}日分）`
        : `${periodPrefix} ${formatWorkloadHoursVal(d.sleepItem.hours)}h（丸${d.sleepItem.daysEquiv.toFixed(1)}日分）`,
      sub2: `想定：1日 ${formatParamNum(d.params.sleepPerDay)}h × ${d.spanDays.toLocaleString()}日`
    },
    ...(hasPriv ? [{
      label: `私生活（${privNamesStr}）`,
      color: th.isDark ? '#2dd4bf' : '#0d9488',
      val: isAnnualUnit ? formatWorkloadHoursVal(d.privateCustomTotalHours) : d.privateCustomDailyHM,
      unit: isAnnualUnit ? '時間' : '/ 日',
      badge: `${d.privateCustomPct.toFixed(1)}%`,
      badgeBg: th.isDark ? '#132e2b' : '#ccfbf1',
      badgeFg: th.isDark ? '#5eead4' : '#0f766e',
      sub1: isAnnualUnit
        ? `1日あたり ${d.privateCustomDailyHM}（丸${d.privateCustomDaysEquiv.toFixed(1)}日分）`
        : `${periodPrefix} ${formatWorkloadHoursVal(d.privateCustomTotalHours)}h（丸${d.privateCustomDaysEquiv.toFixed(1)}日分）`,
      sub2: `想定：${d.params.customSlots.map((sl, si) => (d.customComputedHours[si] > 0 && sl.category === 'private') ? `${(String(sl.name || '').trim() || `私生活${si + 1}`)} ${formatCustomSlotAssumptionText(sl)}` : '').filter(Boolean).join(' ／ ')}`
    }] : []),
    d.isOverflow
      ? {
          label: '24時間枠 オーバー分',
          color: '#f43f5e',
          val: isAnnualUnit ? `+${formatWorkloadHoursVal(d.overHours)}` : `+${d.overDailyHM}`,
          unit: isAnnualUnit ? '時間' : '/ 日',
          badge: `総計 ${d.usedPct.toFixed(1)}%`,
          badgeBg: th.isDark ? '#4c1d2e' : '#ffe4e6',
          badgeFg: th.isDark ? '#fda4af' : '#be123c',
          sub1: isAnnualUnit
            ? `1日あたり +${d.overDailyHM} 超過（丸${d.overDaysEquiv.toFixed(1)}日分）`
            : `${periodPrefix} +${formatWorkloadHoursVal(d.overHours)}h 超過（丸${d.overDaysEquiv.toFixed(1)}日分）`,
          sub2: '1日24時間をオーバー！（並行作業ゾーン・残り自由 0h）'
        }
      : {
          label: '残り（自由時間）',
          color: th.isDark ? '#38bdf8' : '#0284c7',
          val: isAnnualUnit ? formatWorkloadHoursVal(d.remainHours) : d.remainItem.dailyHM,
          unit: isAnnualUnit ? '時間' : '/ 日',
          badge: `${d.remainPct.toFixed(1)}%`,
          badgeBg: th.isDark ? '#13283d' : '#e0f2fe',
          badgeFg: th.isDark ? '#7dd3fc' : '#0369a1',
          sub1: isAnnualUnit
            ? `1日あたり ${d.remainItem.dailyHM}（丸${d.remainItem.daysEquiv.toFixed(1)}日分）`
            : `${periodPrefix} ${formatWorkloadHoursVal(d.remainHours)}h（丸${d.remainItem.daysEquiv.toFixed(1)}日分）`,
          sub2: hasPriv ? '睡眠・設定した私生活以外の自由・休息時間' : '食事・移動・家事・休息などの生活自由時間'
        }
  ];

  const contentW = W - pad * 2;
  let kpiBottomY = 0;

  if (isLandscape) {
    const kpiTopY = hdrH + 13;
    const kpiGap = 22;
    const nK = kpis.length;
    const kpiColW = (contentW - kpiGap * (nK - 1)) / nK;
    kpis.forEach((k, idx) => {
      kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, pad + idx * (kpiColW + kpiGap), kpiTopY, kpiColW, k, th, false));
    });
  } else if (kpis.length === 4) {
    const row1Y = hdrH + 12;
    const gapX = 18;
    const halfW = (contentW - gapX) / 2;
    let row1Bot = 0;
    for (let i = 0; i < 2; i++) {
      row1Bot = Math.max(row1Bot, drawResultKpiBlock(ctx, pad + i * (halfW + gapX), row1Y, halfW, kpis[i], th, true));
    }
    const row2Y = row1Bot + 11;
    for (let i = 0; i < 2; i++) {
      kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, pad + i * (halfW + gapX), row2Y, halfW, kpis[i + 2], th, true));
    }
  } else {
    const row1Y = hdrH + 13;
    const gapX = 18;
    const thirdW = (contentW - gapX * 2) / 3;
    kpis.forEach((k, idx) => {
      kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, pad + idx * (thirdW + gapX), row1Y, thirdW, k, th, true));
    });
  }

  const assumeStripBottomY = drawWorkloadHighlightAssumptionsStrip(
    ctx,
    pad,
    Math.round(kpiBottomY + (isLandscape ? 9 : 8)),
    contentW,
    d,
    th,
    !isLandscape
  );

  const gridTop = Math.round(assumeStripBottomY + (isLandscape ? 14 : 11));
  const footDivY = H - (isLandscape ? 32 : 30) + 0.5;
  const availH = footDivY - gridTop - (isLandscape ? 10 : 8);

  if (isLandscape) {
    const colPad = 22;
    const leftW = Math.round((contentW - colPad * 2) * 0.64);
    const divX = Math.round(pad + leftW + colPad) + 0.5;
    const rightX = divX + colPad;
    const rightW = W - pad - rightX;

    const topLeftH = 292;
    const rowPad = 16;
    const midLeftY = Math.round(gridTop + topLeftH + rowPad) + 0.5;
    const botLeftY = midLeftY + rowPad;

    drawWorkload24hGroupedSection(ctx, pad, gridTop, leftW, topLeftH, d, th, false);
    drawWorkloadActivityRankingSection(ctx, pad, botLeftY, leftW, footDivY - 10 - botLeftY, d, th, false);
    drawWorkloadSummaryTableSection(ctx, rightX, gridTop, rightW, availH, d, th, false);

    ctx.strokeStyle = th.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(divX, gridTop);
    ctx.lineTo(divX, footDivY - 8);
    ctx.moveTo(pad, midLeftY);
    ctx.lineTo(divX - 10, midLeftY);
    ctx.moveTo(pad, footDivY);
    ctx.lineTo(W - pad, footDivY);
    ctx.stroke();
  } else {
    const sec1H = 220;
    const padY = 9;
    const divY1 = Math.round(gridTop + sec1H + padY) + 0.5;
    const sec2Y = divY1 + padY;
    const sec2H = 298;
    const divY2 = Math.round(sec2Y + sec2H + padY) + 0.5;
    const sec3Y = divY2 + padY;

    drawWorkload24hGroupedSection(ctx, pad, gridTop, contentW, sec1H, d, th, true);
    drawWorkloadActivityRankingSection(ctx, pad, sec2Y, contentW, sec2H, d, th, true);
    drawWorkloadSummaryTableSection(ctx, pad, sec3Y, contentW, footDivY - 8 - sec3Y, d, th, true);

    ctx.strokeStyle = th.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, divY1);
    ctx.lineTo(W - pad, divY1);
    ctx.moveTo(pad, divY2);
    ctx.lineTo(W - pad, divY2);
    ctx.moveTo(pad, footDivY);
    ctx.lineTo(W - pad, footDivY);
    ctx.stroke();
  }

  ctx.fillStyle = th.mutedInk;
  ctx.font = `600 11px ${fontFam}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(new Date().toISOString().slice(0, 10).replace(/-/g, '/'), W - pad, (footDivY + H) / 2);
}

function renderWrappedWorkloadPage(canvas) {
  const data = collectWrappedWorkloadData(wrappedYearValue || selectedYear, wrappedEndMonth);
  syncWorkloadHighlightUnitButtons();
  renderWorkloadSimBarUI(data);
  drawWrappedWorkloadCanvas(canvas, data);
}
