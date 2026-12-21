// =========================================================================
// 18.5 Result 追加ページ：作業量・時間換算（案①大分類24hバー ＋ フル幅活動内訳ランキング ＋ バーなし年換算・1日換算表）
// =========================================================================
const WORKLOAD_STORAGE_KEY = 'yukimi_workload_sim_params_v2';

const WORKLOAD_CUSTOM_COLORS = {
  activity: ['#0e7490', '#6d28d9'],
  private: ['#0f766e', '#be185d']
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
    { name: '', hours: '', unit: 'day', category: 'private' },
    { name: '', hours: '', unit: 'day', category: 'private' }
  ]
};

let workloadSimParams = loadWorkloadSimParams();
let workloadSimCollapsed = false;
let workloadShowSongDetail = false;

function cloneDefaultCustomSlots() {
  return [
    { name: '', hours: '', unit: 'day', category: 'private' },
    { name: '', hours: '', unit: 'day', category: 'private' }
  ];
}

function sanitizeCustomSlots(rawList) {
  const def = cloneDefaultCustomSlots();
  if (!Array.isArray(rawList)) return def;
  return [0, 1].map(idx => {
    const it = rawList[idx];
    if (!it || typeof it !== 'object') return def[idx];
    const name = String(it.name || '').replace(/[\r\n]+/g, ' ').slice(0, 24);
    const unit = (it.unit === 'total' || it.unit === 'month' || it.unit === 'day') ? it.unit : 'day';
    const category = it.category === 'activity' ? 'activity' : 'private';
    let hours = '';
    if (it.hours !== '' && it.hours !== null && it.hours !== undefined) {
      const n = Number(it.hours);
      if (Number.isFinite(n) && n >= 0) hours = String(Math.min(9999, n));
    }
    return { name, hours, unit, category };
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
      const monthsCount = endM;
      const spanLabel = endM === 12 ? `${y}年` : `${y}年 1〜${endM}月`;
      return { isAll, isMulti, parsedYears, endM, spanDays, monthsCount, spanLabel, canSwitchBasis: true };
    }
    if (isMulti) {
      const spanDays = parsedYears.reduce((acc, y) => acc + (isLeapYearNum(y) ? 366 : 365), 0);
      const monthsCount = parsedYears.length * 12;
      const spanLabel = typeof formatYearSpecLabel === 'function'
        ? formatYearSpecLabel(parsedYears, false)
        : `${parsedYears.join('・')}年`;
      return { isAll, isMulti, parsedYears, endM: 12, spanDays, monthsCount, spanLabel, canSwitchBasis: true };
    }
  }

  const uSpan = computeUnifiedPeriodSpan(yearVal, endM);
  return {
    isAll,
    isMulti,
    parsedYears,
    endM,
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

// Full動画とリリース収録曲を「オリジナル曲」と「カバー曲」の2枠に統合（重複計上を自動防止）
function collectUnifiedOriginalAndCoverSongs(releasesInPeriod, fullsInPeriod, isAll, parsedYears) {
  const minSelectedYear = (!isAll && parsedYears.length) ? Math.min(...parsedYears) : 0;

  // 全期間のFull動画キー（リリース収録曲がFull動画投稿済かどうかの照合用）
  const allFullKeySet = new Set();
  const allOrigKeySet = new Set();
  (appData.fullVideos || []).forEach(v => {
    if (!v || isFullVideoExcluded(v)) return;
    const k = normalizeSongCrossKey(v.title);
    if (!k) return;
    allFullKeySet.add(k);
    if (/original|オリジナル/i.test(String(v.type || '')) || hasYukimiComposerName(v.composer)) {
      allOrigKeySet.add(k);
    }
  });

  // 全期間のRelease収録曲からオリジナル判定キー＆過去年発表済キーを収集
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

  // 対象期間内のリリース収録曲をユニーク化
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

  // 1. 対象期間内のFull動画を「オリジナル曲」と「カバー曲」に振り分け
  const origFromFull = [];
  const coverFromFull = [];
  const periodFullKeySet = new Set();

  (fullsInPeriod || []).forEach(v => {
    const cleanT = cleanSingleLineField(v.title || '(無題)');
    const k = normalizeSongCrossKey(cleanT);
    if (k) periodFullKeySet.add(k);
    const isOrig = /original|オリジナル/i.test(String(v.type || '')) || hasYukimiComposerName(v.composer) || (k && allOrigKeySet.has(k));
    const alsoInPeriodRel = k && periodRelTrackMap.has(k);
    const rec = {
      title: cleanT,
      sourceLabel: alsoInPeriodRel ? 'Full＋Release統合' : 'Full動画',
      detailTip: `${v.dateStr || ''} Full (${v.type || 'Solo'})${v.composer ? ` / Music: ${v.composer}` : ''}`
    };
    if (isOrig) origFromFull.push(rec);
    else coverFromFull.push(rec);
  });

  // 2. 対象期間内のリリース収録曲のうち、Full動画未投稿（かつ過去リリース未収録）の新録曲を加算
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

  const origList = [...origFromFull, ...origFromRelOnly];
  const coverList = [...coverFromFull, ...coverFromRelOnly];

  return {
    origList,
    origFullCount: origFromFull.length,
    origRelOnlyCount: origFromRelOnly.length,
    coverList,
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
  if (!slot || slot.hours === '' || slot.hours === null || slot.hours === undefined) return 0;
  const raw = parseFloat(slot.hours);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  if (slot.unit === 'day') return raw * spanDays;
  if (slot.unit === 'month') return raw * monthsCount;
  return raw;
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
  const streamSec = streamsAll.reduce((acc, s) => acc + getStreamSeconds(s), 0);
  const streamHours = streamSec / 3600;

  const fullsInPeriod = filterFn(appData.fullVideos).filter(v => !isFullVideoExcluded(v));
  const shorts = filterFn(appData.shortVideos).filter(v => !v.isExcluded);

  const guestLiveDateSet = buildGuestLiveDateSet();
  const eventsInPeriod = filterFn(appData.events).filter(e => !e.isExcluded);
  const liveEvents = [];
  const liveGuestEvents = [];
  const relEvents = [];
  const tokutenEvents = [];
  eventsInPeriod.forEach(ev => {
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

  const monthsDisp = Number.isInteger(Math.round(monthsCount * 10) / 10)
    ? String(Math.round(monthsCount))
    : monthsCount.toFixed(1);

  // 全バー内ラベルを白色（#ffffff）に統一できるようコントラスト比4.1以上を保証した配色
  const activityItems = [
    { key: 'stream',     groupKey: 'stream',     label: '配信',           shortLabel: '配信',         color: '#7c3aed', hours: streamHours },
    { key: 'orig',       groupKey: 'production', label: 'オリジナル曲',   shortLabel: 'オリジナル曲', color: '#c026d3', hours: origHours },
    { key: 'cover',      groupKey: 'production', label: 'カバー曲',       shortLabel: 'カバー曲',     color: '#2563eb', hours: coverHours },
    { key: 'short',      groupKey: 'production', label: 'Short動画',      shortLabel: 'Short動画',    color: '#047857', hours: shortHours },
    { key: 'live',       groupKey: 'event',      label: 'Live',           shortLabel: 'Live',         color: '#dc2626', hours: liveHours },
    { key: 'live_guest', groupKey: 'event',      label: 'Live (Guest)',   shortLabel: 'Live(Guest)',  color: '#c2410c', hours: liveGuestHours },
    { key: 'relevent',   groupKey: 'event',      label: 'リリイベ',       shortLabel: 'リリイベ',     color: '#a16207', hours: relEventHours },
    { key: 'tokuten',    groupKey: 'event',      label: '特典会',         shortLabel: '特典会',       color: '#0284c7', hours: tokutenHours },
    { key: 'lesson',     groupKey: 'other_act',  label: 'レッスン',       shortLabel: 'レッスン',     color: '#4d7c0f', hours: lessonHours }
  ];

  // その他①・②：空白または0hは計算・グラフ・表に一切反映しない。[活動 | 私生活] に応じて振り分け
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
    const col = isAct ? WORKLOAD_CUSTOM_COLORS.activity[idx % 2] : WORKLOAD_CUSTOM_COLORS.private[idx % 2];
    const obj = {
      key: `custom_${idx}`,
      isCustom: true,
      customCategory: slot.category,
      groupKey: isAct ? 'other_act' : 'private',
      label: dispName,
      shortLabel: shortName,
      color: col,
      hours: ch
    };
    if (isAct) activityItems.push(obj);
    else privateCustomItems.push(obj);
  });

  const decorateMetrics = (it) => {
    it.pct = periodTotalHours > 0 ? (it.hours / periodTotalHours) * 100 : 0;
    it.daysEquiv = it.hours / 24;
    it.dailyHM = formatDailyMinutesJa(it.hours, spanDays, true);
    it.dailyShortHM = formatDailyMinutesJa(it.hours, spanDays, false);
  };

  activityItems.forEach(decorateMetrics);
  privateCustomItems.forEach(decorateMetrics);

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

  const awakeHoursTotal = Math.max(0, periodTotalHours - sleepHours);
  const awakePerDay = Math.max(0, 24 - p.sleepPerDay);
  const awakeActivityPct = awakeHoursTotal > 0 ? (activityTotalHours / awakeHoursTotal) * 100 : 0;
  const awakePrivatePct = awakeHoursTotal > 0 ? (privateCustomTotalHours / awakeHoursTotal) * 100 : 0;
  const awakeRemainPct = awakeHoursTotal > 0 ? (remainHours / awakeHoursTotal) * 100 : 0;

  const sleepItem = {
    key: 'sleep',
    label: '睡眠',
    shortLabel: '睡眠',
    color: '#3730a3',
    hours: sleepHours,
    pct: sleepPct,
    daysEquiv: sleepHours / 24,
    dailyHM: formatDailyMinutesJa(sleepHours, spanDays, true),
    dailyShortHM: formatDailyMinutesJa(sleepHours, spanDays, false)
  };

  const remainItem = {
    key: 'remain',
    label: '残り（自由時間）',
    shortLabel: '残り自由',
    colorLight: '#64748b',
    colorDark: '#332b4f',
    hours: remainHours,
    pct: remainPct,
    daysEquiv: remainHours / 24,
    dailyHM: formatDailyMinutesJa(remainHours, spanDays, true),
    dailyShortHM: formatDailyMinutesJa(remainHours, spanDays, false)
  };

  // 左上（案①）：1日（24時間）生活タイムスケジュール用の大分類セグメント構築
  const prodHours = origHours + coverHours + shortHours;
  const eventHours = liveHours + liveGuestHours + relEventHours + tokutenHours;
  const otherActHours = activityItems.filter(it => it.groupKey === 'other_act').reduce((a, it) => a + it.hours, 0);
  const otherActNames = activityItems.filter(it => it.groupKey === 'other_act' && it.hours > 0).map(it => it.shortLabel);
  const otherActLabel = otherActNames.length === 1 ? otherActNames[0] : 'レッスン・他';

  const scheduleGroups = [
    { key: 'g_stream', label: '配信',           shortLabel: '配信',           color: '#7c3aed', hours: streamHours },
    { key: 'g_prod',   label: '楽曲・動画制作', shortLabel: '楽曲・動画制作', color: '#2563eb', hours: prodHours },
    { key: 'g_event',  label: 'Live・イベント', shortLabel: 'Live・イベント', color: '#dc2626', hours: eventHours },
    { key: 'g_other',  label: otherActLabel,    shortLabel: otherActLabel,    color: '#4d7c0f', hours: otherActHours },
    ...privateCustomItems.map(pi => ({
      key: `g_${pi.key}`,
      label: pi.label,
      shortLabel: pi.shortLabel,
      color: pi.color,
      hours: pi.hours
    }))
  ].filter(g => g.hours > 0);

  scheduleGroups.forEach(decorateMetrics);
  if (sleepItem.hours > 0) scheduleGroups.push(sleepItem);
  if (!isOverflow && remainItem.hours > 0) scheduleGroups.push(remainItem);

  return {
    params: p,
    customComputedHours,
    isAll,
    isMulti,
    endM,
    spanDays,
    monthsCount,
    monthsDisp,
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
    privateCustomDailyHM: formatDailyMinutesJa(privateCustomTotalHours, spanDays, true),
    privateCustomShortHM: formatDailyMinutesJa(privateCustomTotalHours, spanDays, false),
    awakeHoursTotal,
    awakePerDay,
    awakeActivityPct,
    awakePrivatePct,
    awakeRemainPct,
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
// シミュレーション設定パネル（6列×2段＝計12枠ピッタリ配置）
// =========================================================================
function toggleWorkloadSimCollapse() {
  workloadSimCollapsed = !workloadSimCollapsed;
  const yVal = wrappedYearValue || selectedYear;
  renderWorkloadSimBarUI(collectWrappedWorkloadData(yVal, wrappedEndMonth));
}

function toggleWorkloadSongDetail(evt) {
  if (evt) evt.stopPropagation();
  workloadShowSongDetail = !workloadShowSongDetail;
  const pop = document.getElementById('wlSongDetailPopover');
  if (pop) {
    pop.classList.toggle('hidden', !workloadShowSongDetail);
  } else {
    const yVal = wrappedYearValue || selectedYear;
    renderWorkloadSimBarUI(collectWrappedWorkloadData(yVal, wrappedEndMonth));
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

function onWorkloadParamInput(paramKey, rawVal) {
  if (!(paramKey in WORKLOAD_DEFAULT_PARAMS) || paramKey === 'dayBasis' || paramKey === 'customSlots') return;
  const parsed = parseFloat(rawVal);
  const val = (!Number.isFinite(parsed) || parsed < 0) ? 0 : Math.min(9999, parsed);
  workloadSimParams[paramKey] = val;
  saveWorkloadSimParams();

  const canvas = document.getElementById('wrappedCanvas');
  if (!canvas) return;
  const yVal = wrappedYearValue || selectedYear;
  const data = collectWrappedWorkloadData(yVal, wrappedEndMonth);
  updateWorkloadSimDynamicBadges(data);
  drawWrappedWorkloadCanvas(canvas, data);
}

function onWorkloadCustomSlotInput(idx, field, rawVal) {
  workloadSimParams.customSlots = sanitizeCustomSlots(workloadSimParams.customSlots);
  const slot = workloadSimParams.customSlots[idx];
  if (!slot) return;

  if (field === 'name') {
    slot.name = String(rawVal || '').replace(/[\r\n]+/g, ' ').slice(0, 24);
  } else if (field === 'unit') {
    slot.unit = (rawVal === 'total' || rawVal === 'month' || rawVal === 'day') ? rawVal : 'day';
  } else if (field === 'hours') {
    const s = String(rawVal == null ? '' : rawVal).trim();
    if (s === '') {
      slot.hours = '';
    } else {
      const n = parseFloat(s);
      slot.hours = (!Number.isFinite(n) || n < 0) ? '' : String(Math.min(9999, n));
    }
  }
  saveWorkloadSimParams();

  const canvas = document.getElementById('wrappedCanvas');
  if (!canvas) return;
  const yVal = wrappedYearValue || selectedYear;
  const data = collectWrappedWorkloadData(yVal, wrappedEndMonth);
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
    ? `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ ⚡ 1日 +${d.overDailyHM} オーバー！`
    : `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ 残り自由 1日 ${d.remainItem.dailyHM}`);
  setTxt('wlSimRes-sleep', `計 ${formatWorkloadHoursVal(d.sleepItem.hours)}h (${d.sleepItem.pct.toFixed(1)}%)`);
  const byKey = {};
  d.activityItems.forEach(it => { byKey[it.key] = it; });
  ['live', 'live_guest', 'relevent', 'tokuten', 'orig', 'cover', 'short', 'lesson'].forEach(k => {
    if (byKey[k]) {
      setTxt(`wlSimRes-${k}`, `計 ${formatWorkloadHoursVal(byKey[k].hours)}h (${byKey[k].pct.toFixed(1)}%)`);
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
  const byKey = {};
  d.activityItems.forEach(it => { byKey[it.key] = it; });
  const ss = d.songStats;

  const summaryHdrTxt = d.isOverflow
    ? `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ ⚡ 1日 +${d.overDailyHM} オーバー！`
    : `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ 残り自由 1日 ${d.remainItem.dailyHM}`;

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
        <div class="font-bold text-fuchsia-600">● オリジナル曲 計 ${ss.origList.length}曲（Full動画 ${ss.origFullCount} ＋ リリース新録 ${ss.origRelOnlyCount}）:</div>
        <div class="flex flex-wrap gap-1">${renderSongChips(ss.origList, '該当なし')}</div>
      </div>
      <div class="space-y-1 pt-1.5 border-t border-slate-200/60">
        <div class="font-bold text-blue-600">● カバー曲 計 ${ss.coverList.length}曲（Full動画 ${ss.coverFullCount} ＋ リリース新録 ${ss.coverRelOnlyCount}）:</div>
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

  const simDot = col => `<span class="inline-block w-2.5 h-2.5 rounded-[2px] shrink-0" style="background-color:${col};"></span>`;

  const customPlaceholderNames = ['例: 食事', '例: ジム'];
  const customCardsHtml = [0, 1].map(idx => {
    const slot = p.customSlots[idx];
    const isAct = slot.category === 'activity';
    const col = isAct ? WORKLOAD_CUSTOM_COLORS.activity[idx] : WORKLOAD_CUSTOM_COLORS.private[idx];
    const ch = d.customComputedHours[idx] || 0;
    const pct = d.periodTotalHours > 0 ? (ch / d.periodTotalHours) * 100 : 0;
    const resTxt = ch > 0 ? `${formatWorkloadHoursVal(ch)}h (${pct.toFixed(1)}%)` : '未入力';
    const hasVal = !!(slot.name || slot.hours);
    return `
      <div class="wl-sim-card">
        <div class="flex items-center justify-between gap-1">
          <div class="flex items-center gap-1 min-w-0">
            ${simDot(col)}
            <span class="font-bold text-slate-800 text-[10.5px] whitespace-nowrap">その他${idx + 1}</span>
            <div class="wl-cat-toggle shrink-0" title="活動・制作に含めるか、私生活（プライベート）として計上するかを選択">
              <button type="button" onclick="setWorkloadCustomSlotCategory(${idx}, 'activity')" class="wl-cat-btn ${isAct ? 'wl-cat-act-on' : 'wl-cat-off'}">活動</button>
              <button type="button" onclick="setWorkloadCustomSlotCategory(${idx}, 'private')" class="wl-cat-btn ${!isAct ? 'wl-cat-priv-on' : 'wl-cat-off'}">私生活</button>
            </div>
          </div>
          <div class="flex items-center gap-0.5 shrink-0">
            <span id="wlSimRes-custom-${idx}" class="font-mono text-[9.5px] font-bold text-slate-500">${escapeHtml(resTxt)}</span>
            ${hasVal ? `<button type="button" onclick="clearWorkloadCustomSlot(${idx})" class="px-1 py-0 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 font-bold text-[10px] cursor-pointer" title="空欄にクリア">×</button>` : ''}
          </div>
        </div>
        <div class="flex items-center gap-1">
          <input type="text" value="${escapeHtml(slot.name || '')}" placeholder="${customPlaceholderNames[idx]}" oninput="onWorkloadCustomSlotInput(${idx}, 'name', this.value)" class="wl-custom-name-input flex-1" />
          <select onchange="onWorkloadCustomSlotInput(${idx}, 'unit', this.value)" class="wl-custom-unit-select shrink-0" title="時間の単位">
            <option value="day" ${slot.unit === 'day' ? 'selected' : ''}>日</option>
            <option value="month" ${slot.unit === 'month' ? 'selected' : ''}>月</option>
            <option value="total" ${slot.unit === 'total' ? 'selected' : ''}>計</option>
          </select>
          <input type="number" step="0.5" min="0" max="9999" value="${escapeHtml(String(slot.hours == null ? '' : slot.hours))}" placeholder="-" oninput="onWorkloadCustomSlotInput(${idx}, 'hours', this.value)" class="wl-sim-input" style="width:44px;" />
          <span class="text-[10px] font-bold text-slate-600">h</span>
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

  wrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" onclick="toggleWorkloadSimCollapse()" class="inline-flex items-center gap-1 font-bold text-slate-800 hover:text-purple-700 cursor-pointer">
          <span class="text-[10px] text-purple-700">${workloadSimCollapsed ? '▶' : '▼'}</span>
          <span>想定作業時間の設定（黄色枠は自由に変更可・PNG画像には写りません）</span>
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
        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#7c3aed')}<span>配信（実測）</span></span>
            <span class="font-mono text-[10px] text-slate-400">${d.streamCount.toLocaleString()}回</span>
          </div>
          <div class="flex items-center justify-between gap-1 pt-0.5">
            <span class="text-[10px] text-slate-500">実測時間</span>
            <span class="font-mono font-bold text-[11px] text-slate-800">${d.streamHours.toFixed(1)}h (${byKey.stream.pct.toFixed(1)}%)</span>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#dc2626')}<span>Live</span></span>
            <span id="wlSimRes-live" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.live.hours)}h (${byKey.live.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.liveCount}回 × 1回</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="5" min="0" max="999" value="${formatParamNum(p.livePerEvent)}" oninput="onWorkloadParamInput('livePerEvent', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#c2410c')}<span>Live (Guest)</span></span>
            <span id="wlSimRes-live_guest" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.live_guest.hours)}h (${byKey.live_guest.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.liveGuestCount}回 × 1回</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="5" min="0" max="999" value="${formatParamNum(p.liveGuestPerEvent)}" oninput="onWorkloadParamInput('liveGuestPerEvent', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#a16207')}<span>リリイベ</span></span>
            <span id="wlSimRes-relevent" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.relevent.hours)}h (${byKey.relevent.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.relEventCount}回 × 1回</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="2" min="0" max="999" value="${formatParamNum(p.relEventPerEvent)}" oninput="onWorkloadParamInput('relEventPerEvent', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#0284c7')}<span>特典会</span></span>
            <span id="wlSimRes-tokuten" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.tokuten.hours)}h (${byKey.tokuten.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.tokutenCount}回 × 1回</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="1" min="0" max="999" value="${formatParamNum(p.tokutenPerEvent)}" oninput="onWorkloadParamInput('tokutenPerEvent', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#3730a3')}<span>睡眠</span></span>
            <span id="wlSimRes-sleep" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(d.sleepItem.hours)}h (${d.sleepItem.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.spanDays}日 × 1日</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="0.5" min="0" max="24" value="${formatParamNum(p.sleepPerDay)}" oninput="onWorkloadParamInput('sleepPerDay', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#c026d3')}<span>オリジナル曲</span></span>
            <span id="wlSimRes-orig" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.orig.hours)}h (${byKey.orig.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500 truncate" title="Full動画のOriginal曲＋リリース収録オリジナル曲（重複統合済）">${escapeHtml(origSubLabel)}</span>
            <label class="inline-flex items-center gap-1 shrink-0"><input type="number" step="5" min="0" max="999" value="${formatParamNum(p.origPerSong)}" oninput="onWorkloadParamInput('origPerSong', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#2563eb')}<span>カバー曲</span></span>
            <span id="wlSimRes-cover" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.cover.hours)}h (${byKey.cover.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500 truncate" title="Fullカバー動画（Solo/Collab等）＋リリース収録の新録カバー曲（重複統合済）">${escapeHtml(coverSubLabel)}</span>
            <label class="inline-flex items-center gap-1 shrink-0"><input type="number" step="2" min="0" max="999" value="${formatParamNum(p.coverPerSong)}" oninput="onWorkloadParamInput('coverPerSong', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#047857')}<span>Short動画</span></span>
            <span id="wlSimRes-short" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.short.hours)}h (${byKey.short.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.shortCount}本 × 1本</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="0.5" min="0" max="999" value="${formatParamNum(p.shortPerVideo)}" oninput="onWorkloadParamInput('shortPerVideo', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#4d7c0f')}<span>レッスン</span></span>
            <span id="wlSimRes-lesson" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.lesson.hours)}h (${byKey.lesson.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <label class="inline-flex items-center gap-0.5"><span class="text-[9.5px] text-slate-500">月</span><input type="number" step="0.5" min="0" max="99" value="${formatParamNum(p.lessonPerMonth)}" oninput="onWorkloadParamInput('lessonPerMonth', this.value)" class="wl-sim-input" style="width:40px;" /><span class="text-[9.5px] text-slate-500">回×</span></label>
            <label class="inline-flex items-center gap-0.5"><input type="number" step="0.5" min="0" max="99" value="${formatParamNum(p.lessonPerSession)}" oninput="onWorkloadParamInput('lessonPerSession', this.value)" class="wl-sim-input" style="width:40px;" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        ${customCardsHtml}
      </div>
    `}
  `;
}

// =========================================================================
// Canvas インフォグラフィック描画（案①大分類24hバー ＋ フル幅活動内訳ランキング ＋ バーなし年換算表）
// =========================================================================
function buildWorkloadCanvasTheme(baseTh) {
  if (baseTh.isDark) {
    return {
      ...baseTh,
      ink1: '#ffffff',
      ink2: '#e2e8f0',
      ink3: '#cbd5e1',
      mutedInk: '#94a3b8',
      gridLine: '#2d2648',
      divider: '#382e5c',
      calloutBg: '#1a1530',
      rowTrackBg: '#1c1733'
    };
  }
  return {
    ...baseTh,
    ink1: '#0f172a',
    ink2: '#334155',
    ink3: '#475569',
    mutedInk: '#64748b',
    gridLine: '#e2e8f0',
    divider: '#cbd5e1',
    calloutBg: '#ffffff',
    rowTrackBg: '#f1f5f9'
  };
}

function getWorkloadItemDrawColor(item, th) {
  if (item.key === 'remain') {
    return th.isDark ? item.colorDark : item.colorLight;
  }
  return item.color;
}

function drawUnifiedWhiteBarLabel(ctx, text, cx, cy, fontPx, fontFam) {
  ctx.save();
  ctx.font = `700 ${fontPx}px ${fontFam}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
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
    const prev = boxes[i - 1];
    if (boxes[i].x < prev.x + prev.w + gap) {
      boxes[i].x = prev.x + prev.w + gap;
    }
  }
  if (boxes[boxes.length - 1].x + boxes[boxes.length - 1].w > maxX) {
    boxes[boxes.length - 1].x = Math.max(minX, maxX - boxes[boxes.length - 1].w);
    for (let i = boxes.length - 2; i >= 0; i--) {
      const nxt = boxes[i + 1];
      if (boxes[i].x + boxes[i].w + gap > nxt.x) {
        boxes[i].x = Math.max(minX, nxt.x - gap - boxes[i].w);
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
    const bx = x + w - badgeW;
    fillStrokeCard(ctx, bx, y - 1, badgeW, bh, 3, th.badgeBg, null, 0);
    ctx.fillStyle = th.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + badgeW / 2, y - 1 + bh / 2 + 0.5);
  }
  ctx.fillStyle = th.ink1;
  ctx.font = `700 ${compact ? 14.5 : 17}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fitCanvasText(ctx, title, Math.max(80, w - badgeW - 10)), x, y);
}

// -------------------------------------------------------------------------
// セクション①（左上・案①）：1日（24時間）の生活タイムスケジュール（大分類まとめ ＋ 起床時間の内訳サブバー）
// -------------------------------------------------------------------------
function drawWorkload24hGroupedSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const privPart = d.privateCustomTotalHours > 0 ? ` / 私生活 ${d.privateCustomShortHM}` : '';
  const badgeTxt = d.isOverflow
    ? `計 ${d.usedDailyHM} / 日（+${d.overDailyHM} 超過）`
    : `活動 ${d.activityDailyHM}${privPart} / 睡眠 ${d.sleepItem.dailyHM} / 残り ${d.remainItem.dailyHM}`;

  drawWorkloadSectionTitle(ctx, x, y, w, '1日（24時間）の生活タイムスケジュール', badgeTxt, th, compact);

  const segments = d.scheduleGroups;
  const denomHours = d.isOverflow ? Math.max(d.periodTotalHours, d.usedTotalHours) : d.periodTotalHours;

  const minInsideW = compact ? 74 : 88;
  let curCalcX = x;
  const segGeoms = segments.map((seg, idx) => {
    const segW = idx === segments.length - 1
      ? Math.max(0, x + w - curCalcX)
      : Math.max(0, (seg.hours / Math.max(1, denomHours)) * w);
    const sx = curCalcX;
    curCalcX += segW;
    return {
      seg,
      sx,
      segW,
      anchorX: sx + segW / 2,
      showInside: segW >= minInsideW
    };
  }).filter(g => g.segW > 0.2);

  const narrowGeoms = segGeoms.filter(g => !g.showInside);
  const upperCallouts = [];
  const lowerCallouts = [];
  narrowGeoms.forEach((g, i) => {
    if (i % 2 === 0) upperCallouts.push(g);
    else lowerCallouts.push(g);
  });

  const pillFontPx = compact ? 10.8 : 12;
  const pillH = compact ? 21 : 24;
  ctx.font = `700 ${pillFontPx}px ${fontFam}`;

  const prepareSingleRowCallouts = (list) => {
    if (!list.length) return [];
    const boxes = list.map(g => {
      const txt = `${g.seg.shortLabel} ${g.seg.dailyShortHM} (${g.seg.pct.toFixed(1)}%)`;
      const boxW = Math.min(w * 0.48, 20 + ctx.measureText(txt).width + 12);
      return { ...g, text: txt, w: boxW, h: pillH, x: g.anchorX - boxW / 2 };
    });
    relaxHorizontalBoxes(boxes, x, x + w, 8);
    return boxes;
  };

  const upperBoxes = prepareSingleRowCallouts(upperCallouts);
  const lowerBoxes = prepareSingleRowCallouts(lowerCallouts);

  const titleBottomY = y + (compact ? 25 : 30);
  const barH = compact ? 50 : 66;
  const topSpace = upperBoxes.length > 0 ? (pillH + (compact ? 11 : 14)) : (compact ? 8 : 12);
  const barY = titleBottomY + topSpace;

  // 1. 24時間メインバー描画（大分類でスッキリ大きく表示）
  ctx.save();
  drawRoundedRectPath(ctx, x, barY, w, barH, 6);
  ctx.fillStyle = th.rowTrackBg;
  ctx.fill();
  ctx.clip();

  segGeoms.forEach((g, idx) => {
    const col = getWorkloadItemDrawColor(g.seg, th);
    ctx.fillStyle = col;
    ctx.fillRect(g.sx, barY, g.segW, barH);

    if (idx > 0) {
      ctx.fillStyle = th.pageBg;
      ctx.fillRect(g.sx, barY, 1.8, barH);
    }

    if (g.showInside) {
      const inFont = compact ? 11.5 : 13.5;
      ctx.font = `700 ${inFont}px ${fontFam}`;
      if (g.segW >= (compact ? 124 : 148)) {
        drawUnifiedWhiteBarLabel(ctx, fitCanvasText(ctx, g.seg.shortLabel, g.segW - 10), g.sx + g.segW / 2, barY + barH * 0.36, inFont, fontFam);
        drawUnifiedWhiteBarLabel(ctx, `${g.seg.dailyShortHM} (${g.seg.pct.toFixed(1)}%)`, g.sx + g.segW / 2, barY + barH * 0.71, compact ? 10.2 : 12, fontFam);
      } else {
        const oneLine = fitCanvasText(ctx, `${g.seg.shortLabel} ${g.seg.dailyShortHM}`, g.segW - 8);
        drawUnifiedWhiteBarLabel(ctx, oneLine, g.sx + g.segW / 2, barY + barH / 2 + 0.5, inFont, fontFam);
      }
    }
  });
  ctx.restore();

  if (d.isOverflow && denomHours > 0) {
    const mark24X = Math.round(x + (d.periodTotalHours / denomHours) * w) + 0.5;
    ctx.save();
    ctx.strokeStyle = th.isDark ? '#fbbf24' : '#dc2626';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(mark24X, barY - 6);
    ctx.lineTo(mark24X, barY + barH + 14);
    ctx.stroke();
    ctx.restore();
  }

  // 2. 0h〜24h メモリ軸
  const axisY = barY + barH + 5;
  ctx.fillStyle = th.ink2;
  ctx.font = `700 ${compact ? 10.2 : 11.5}px ${fontFam}`;
  ctx.textBaseline = 'top';
  if (!d.isOverflow) {
    const ticks = [0, 3, 6, 9, 12, 15, 18, 21, 24];
    ticks.forEach((hr, ti) => {
      const tx = x + (hr / 24) * w;
      ctx.textAlign = ti === 0 ? 'left' : (ti === ticks.length - 1 ? 'right' : 'center');
      ctx.fillText(`${hr}h`, tx, axisY);
    });
  } else {
    const maxDailyH = (d.usedTotalHours / Math.max(1, d.spanDays)).toFixed(1);
    ctx.textAlign = 'left';
    ctx.fillText('0h', x, axisY);
    ctx.textAlign = 'right';
    ctx.fillStyle = th.isDark ? '#fda4af' : '#dc2626';
    ctx.fillText(`⚡ 並行作業込み 計 ${maxDailyH}h / 日（24時間を +${d.overDailyHM} オーバー！）`, x + w, axisY);
  }

  // 3. 狭いセグメントのみ引き出し線コールアウト描画
  const drawCallout = (box, pillY, isUpper) => {
    const col = getWorkloadItemDrawColor(box.seg, th);
    const anchorY = isUpper ? (barY + 4) : (barY + barH - 4);
    const stemY = isUpper ? (barY - 6) : (axisY + (compact ? 15 : 18));
    const pillEdgeY = isUpper ? (pillY + box.h) : pillY;
    const targetX = Math.max(box.x + 12, Math.min(box.x + box.w - 12, box.anchorX));

    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(box.anchorX, anchorY);
    ctx.lineTo(box.anchorX, stemY);
    ctx.lineTo(targetX, pillEdgeY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(box.anchorX, anchorY, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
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

  upperBoxes.forEach(box => drawCallout(box, barY - pillH - (compact ? 8 : 10), true));
  const lowerPillY = axisY + (compact ? 18 : 21);
  lowerBoxes.forEach(box => drawCallout(box, lowerPillY, false));

  // 4. 下段サブバー：睡眠を除いた「起きている時間（起床活動枠）」に対する割合バー
  if (d.awakePerDay > 0) {
    const afterMainY = lowerBoxes.length > 0 ? (lowerPillY + pillH + (compact ? 10 : 14)) : (axisY + (compact ? 22 : 28));
    if (afterMainY + (compact ? 38 : 48) <= y + h + 4) {
      ctx.fillStyle = th.ink2;
      ctx.font = `700 ${compact ? 10.8 : 12.2}px ${fontFam}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`睡眠を除いた「起きている時間（1日 ${formatParamNum(d.awakePerDay)}時間）」の配分`, x, afterMainY);

      ctx.fillStyle = th.isDark ? '#c084fc' : '#7c3aed';
      ctx.textAlign = 'right';
      ctx.fillText(
        d.isOverflow
          ? `活動が起床枠の ${d.awakeActivityPct.toFixed(1)}%（+${d.overDailyHM} 超過）`
          : `活動 ${d.awakeActivityPct.toFixed(1)}% ／ 私生活・自由 ${(100 - d.awakeActivityPct).toFixed(1)}%`,
        x + w,
        afterMainY
      );

      const subBarY = afterMainY + (compact ? 16 : 20);
      const subBarH = compact ? 22 : 28;
      const awakeDenom = Math.max(1, d.activityTotalHours + d.privateCustomTotalHours + d.remainHours);
      const awakeSegs = [
        { label: `活動・制作 ${d.activityDailyHM} (${d.awakeActivityPct.toFixed(1)}%)`, short: `活動 ${d.awakeActivityPct.toFixed(1)}%`, color: '#7c3aed', hours: d.activityTotalHours },
        ...(d.privateCustomTotalHours > 0 ? [{
          label: `私生活 ${d.privateCustomShortHM} (${d.awakePrivatePct.toFixed(1)}%)`,
          short: `私生活 ${d.awakePrivatePct.toFixed(1)}%`,
          color: '#0f766e',
          hours: d.privateCustomTotalHours
        }] : []),
        ...(!d.isOverflow && d.remainHours > 0 ? [{
          label: `残り自由 ${d.remainItem.dailyShortHM} (${d.awakeRemainPct.toFixed(1)}%)`,
          short: `残り ${d.awakeRemainPct.toFixed(1)}%`,
          color: getWorkloadItemDrawColor(d.remainItem, th),
          hours: d.remainHours
        }] : [])
      ].filter(s => s.hours > 0);

      ctx.save();
      drawRoundedRectPath(ctx, x, subBarY, w, subBarH, 5);
      ctx.fillStyle = th.rowTrackBg;
      ctx.fill();
      ctx.clip();

      let sx = x;
      awakeSegs.forEach((s, idx) => {
        const sw = idx === awakeSegs.length - 1
          ? Math.max(0, x + w - sx)
          : Math.max(0, (s.hours / awakeDenom) * w);
        if (sw <= 0.2) return;
        ctx.fillStyle = s.color;
        ctx.fillRect(sx, subBarY, sw, subBarH);
        if (idx > 0) {
          ctx.fillStyle = th.pageBg;
          ctx.fillRect(sx, subBarY, 1.5, subBarH);
        }
        if (sw >= (compact ? 70 : 84)) {
          const sf = compact ? 10 : 11.5;
          ctx.font = `700 ${sf}px ${fontFam}`;
          const lbl = sw >= (compact ? 175 : 210) ? s.label : s.short;
          drawUnifiedWhiteBarLabel(ctx, fitCanvasText(ctx, lbl, sw - 8), sx + sw / 2, subBarY + subBarH / 2 + 0.5, sf, fontFam);
        }
        sx += sw;
      });
      ctx.restore();
    }
  }
}

// -------------------------------------------------------------------------
// セクション②（左下）：フル幅・活動・制作時間の内訳ランキング（円グラフを廃止し横幅100%で比較）
// -------------------------------------------------------------------------
function drawWorkloadActivityRankingSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const secBadge = `活動合計 ${formatWorkloadHoursVal(d.activityTotalHours)}h（丸${d.activityDaysEquiv.toFixed(1)}日分）＝ 100%`;
  drawWorkloadSectionTitle(ctx, x, y, w, '活動・制作時間の内訳ランキング（睡眠・私生活を除く活動比率）', secBadge, th, compact);

  const rankedActs = d.activityItems
    .filter(it => it.hours > 0)
    .slice()
    .sort((a, b) => b.hours - a.hours);

  const bodyTop = y + (compact ? 27 : 35);
  const bodyH = h - (bodyTop - y);

  if (!rankedActs.length) {
    ctx.fillStyle = th.mutedInk;
    ctx.font = `600 13px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('活動データがありません', x, bodyTop + 20);
    return;
  }

  const nItems = rankedActs.length;
  const rowStep = Math.min(compact ? 31 : 46, bodyH / Math.max(1, nItems));
  const barThick = Math.max(compact ? 16 : 22, Math.min(compact ? 22 : 30, Math.floor(rowStep * 0.70)));

  const nameColW = compact ? 128 : 154;
  const valColW = compact ? 205 : 244;
  const trackX = x + nameColW;
  const trackW = Math.max(120, w - nameColW - valColW - 10);
  const maxActH = Math.max(1, rankedActs[0].hours);

  rankedActs.forEach((it, idx) => {
    const ry = bodyTop + idx * rowStep + (rowStep - barThick) / 2;
    const midY = ry + barThick / 2;
    const col = getWorkloadItemDrawColor(it, th);

    // 順位＋色ドット＋項目名
    ctx.fillStyle = th.mutedInk;
    ctx.font = `700 ${compact ? 10.5 : 12}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${idx + 1}.`, x + (compact ? 16 : 19), midY + 0.5);

    const dotSz = compact ? 10 : 12;
    const dotX = x + (compact ? 22 : 26);
    fillStrokeCard(ctx, dotX, midY - dotSz / 2, dotSz, dotSz, 3, col, null, 0);

    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${compact ? 12 : 14}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.fillText(fitCanvasText(ctx, it.label, nameColW - (dotX - x) - dotSz - 8), dotX + dotSz + 6, midY + 0.5);

    // 横バー本体（統一白ラベルで活動内シェア%を表示）
    fillStrokeCard(ctx, trackX, ry, trackW, barThick, 5, th.rowTrackBg, null, 0);
    const fillW = Math.max(6, Math.round((it.hours / maxActH) * trackW));
    fillStrokeCard(ctx, trackX, ry, fillW, barThick, 5, col, null, 0);

    const pctTxt = `${it.shareOfActivityPct.toFixed(1)}%`;
    if (fillW >= (compact ? 50 : 58)) {
      drawUnifiedWhiteBarLabel(ctx, pctTxt, trackX + fillW / 2, midY + 0.5, compact ? 10.5 : 12, fontFam);
    } else {
      ctx.fillStyle = th.ink2;
      ctx.font = `700 ${compact ? 10.2 : 11.5}px ${fontFam}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(pctTxt, trackX + fillW + 7, midY + 0.5);
    }

    // 右端：年間時間・丸日数・1日平均
    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${compact ? 11.8 : 13.6}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${formatWorkloadHoursVal(it.hours)}h (${it.daysEquiv.toFixed(1)}日 / 日${it.dailyShortHM})`,
      x + w,
      midY + 0.5
    );
  });
}

// -------------------------------------------------------------------------
// セクション③（右）：年間・1日換算 サマリー表（ミニバー廃止・活動／生活2ブロック整理・大文字）
// -------------------------------------------------------------------------
function drawWorkloadSummaryTableSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const hdrBadge = `基準：${d.spanDays.toLocaleString()}日（${d.periodTotalHours.toLocaleString()}h）`;
  drawWorkloadSectionTitle(ctx, x, y, w, '年間・1日換算 サマリー表', hdrBadge, th, compact);

  const tblTop = y + (compact ? 25 : 32);
  const hdrRowH = compact ? 24 : 30;
  const noteAreaH = compact ? 22 : 30;
  const lifeRowsCount = 1 + d.privateCustomItems.length + 1; // 睡眠 + 私生活その他(0〜2) + 残り/超過
  const totalRowsCount = d.activityItems.length + 1 + lifeRowsCount;
  const availRowsH = h - (tblTop - y) - hdrRowH - noteAreaH;
  const rowH = Math.max(compact ? 24 : 38, Math.floor(availRowsH / totalRowsCount));

  const colItemX = x + 8;
  const colHoursRight = x + Math.round(w * 0.48);
  const colDaysRight = x + Math.round(w * 0.65);
  const colPctRight = x + Math.round(w * 0.80);
  const colDailyRight = x + w - 8;

  const isAnnualSpan = !d.isAll && !d.isMulti && d.endM === 12;
  const hoursColHdr = isAnnualSpan ? '年間時間' : '期間時間';
  const daysColHdr = isAnnualSpan ? '年換算(日)' : '日数換算';

  fillStrokeCard(ctx, x, tblTop, w, hdrRowH, 4, th.badgeBg, null, 0);
  ctx.fillStyle = th.badgeText;
  ctx.font = `700 ${compact ? 11.2 : 13}px ${fontFam}`;
  ctx.textBaseline = 'middle';
  const hdrMidY = tblTop + hdrRowH / 2 + 0.5;
  ctx.textAlign = 'left';
  ctx.fillText('項目', colItemX + 4, hdrMidY);
  ctx.textAlign = 'right';
  ctx.fillText(hoursColHdr, colHoursRight, hdrMidY);
  ctx.fillText(daysColHdr, colDaysRight, hdrMidY);
  ctx.fillText('割合', colPctRight, hdrMidY);
  ctx.fillText('1日換算', colDailyRight, hdrMidY);

  let curY = tblTop + hdrRowH;
  const fontPx = compact ? (totalRowsCount >= 13 ? 12.2 : 13) : (totalRowsCount >= 14 ? 14.8 : 15.8);

  const drawRow = (rowCfg, isHighlightBg = null, isBoldRow = false) => {
    if (isHighlightBg) {
      ctx.fillStyle = isHighlightBg;
      ctx.fillRect(x, curY, w, rowH);
    }

    ctx.strokeStyle = th.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, Math.round(curY + rowH) + 0.5);
    ctx.lineTo(x + w, Math.round(curY + rowH) + 0.5);
    ctx.stroke();

    const midY = curY + rowH / 2 + 0.5;

    if (rowCfg.dotColor) {
      const dotSz = compact ? 10 : 12.5;
      fillStrokeCard(ctx, colItemX + 2, midY - dotSz / 2 - 0.5, dotSz, dotSz, 3, rowCfg.dotColor, rowCfg.dotBorder || null, rowCfg.dotBorder ? 1 : 0);
    }

    ctx.fillStyle = rowCfg.textColor || th.ink1;
    ctx.font = `${isBoldRow ? '800' : '700'} ${fontPx}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelStartX = rowCfg.dotColor ? (colItemX + (compact ? 18 : 21)) : (colItemX + 4);
    const maxLabelW = (colHoursRight - (compact ? 70 : 88)) - labelStartX;
    ctx.fillText(fitCanvasText(ctx, rowCfg.label, Math.max(80, maxLabelW)), labelStartX, midY);

    ctx.textAlign = 'right';
    ctx.fillText(`${formatWorkloadHoursVal(rowCfg.hours)}h`, colHoursRight, midY);

    ctx.fillStyle = rowCfg.textColor || th.ink2;
    ctx.fillText(rowCfg.daysText, colDaysRight, midY);

    ctx.fillStyle = rowCfg.textColor || th.ink1;
    ctx.fillText(rowCfg.pctText, colPctRight, midY);
    ctx.fillText(rowCfg.dailyText, colDailyRight, midY);

    curY += rowH;
  };

  // 1. 【活動・制作】ブロック
  d.activityItems.forEach(it => {
    drawRow({
      dotColor: getWorkloadItemDrawColor(it, th),
      label: it.label,
      hours: it.hours,
      daysText: `${it.daysEquiv.toFixed(1)}日`,
      pctText: `${it.pct.toFixed(1)}%`,
      dailyText: it.dailyHM
    });
  });

  // 2. 活動・制作 合計（境界ハイライト行）
  const actSubBg = th.isDark ? 'rgba(168, 85, 247, 0.22)' : '#f3e8ff';
  const actSubCol = th.isDark ? '#f3e8ff' : '#581c87';
  drawRow({
    dotColor: null,
    label: '活動・制作 合計',
    hours: d.activityTotalHours,
    daysText: `${d.activityDaysEquiv.toFixed(1)}日`,
    pctText: `${d.activityPct.toFixed(1)}%`,
    dailyText: d.activityDailyHM,
    textColor: actSubCol
  }, actSubBg, true);

  // 3. 【生活・プライベート】ブロック：睡眠 ＋ 私生活その他（食事・ジム等） ＋ 残り自由時間
  drawRow({
    dotColor: getWorkloadItemDrawColor(d.sleepItem, th),
    label: d.sleepItem.label,
    hours: d.sleepItem.hours,
    daysText: `${d.sleepItem.daysEquiv.toFixed(1)}日`,
    pctText: `${d.sleepItem.pct.toFixed(1)}%`,
    dailyText: d.sleepItem.dailyHM
  });

  d.privateCustomItems.forEach(pi => {
    drawRow({
      dotColor: getWorkloadItemDrawColor(pi, th),
      label: `${pi.label}（私生活）`,
      hours: pi.hours,
      daysText: `${pi.daysEquiv.toFixed(1)}日`,
      pctText: `${pi.pct.toFixed(1)}%`,
      dailyText: pi.dailyHM
    });
  });

  if (!d.isOverflow) {
    drawRow({
      dotColor: getWorkloadItemDrawColor(d.remainItem, th),
      dotBorder: th.divider,
      label: d.remainItem.label,
      hours: d.remainItem.hours,
      daysText: `${d.remainItem.daysEquiv.toFixed(1)}日`,
      pctText: `${d.remainItem.pct.toFixed(1)}%`,
      dailyText: d.remainItem.dailyHM
    });
  } else {
    const overBg = th.isDark ? 'rgba(244, 63, 94, 0.22)' : '#ffe4e6';
    const overCol = th.isDark ? '#fecdd3' : '#be123c';
    drawRow({
      dotColor: th.isDark ? '#fb7185' : '#dc2626',
      label: '⚡ 24時間枠 オーバー分',
      hours: d.overHours,
      daysText: `+${d.overDaysEquiv.toFixed(1)}日`,
      pctText: `+${d.overPct.toFixed(1)}%`,
      dailyText: `+${d.overDailyHM}`,
      textColor: overCol
    }, overBg, true);
  }

  const noteY = curY + (compact ? 5 : 8);
  ctx.fillStyle = th.mutedInk;
  ctx.font = `600 ${compact ? 9.5 : 10.6}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const noteText = '※配信は実測時間、他は設定時間に基づく試算値。オリジナル曲・カバー曲はFull動画とリリース収録曲を重複統合して算出。';
  ctx.fillText(fitCanvasText(ctx, noteText, w), x, noteY);
}

function drawWrappedWorkloadCanvas(canvas, d) {
  const thKey = wrappedTheme === 'dark' ? 'dark' : 'light';
  const th = buildWorkloadCanvasTheme(FLAT_RESULT_THEMES[thKey]);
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
  const reportHeading = `${periodHeading} 作業量・時間換算 Report`;

  ctx.fillStyle = th.headerTitle;
  ctx.font = `700 ${isLandscape ? 25 : 21}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(reportHeading, pad, hdrH / 2 + 2);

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

  const nonStreamHours = Math.max(0, d.activityTotalHours - d.streamHours);
  const hasPriv = d.privateCustomTotalHours > 0;
  const lifeTotalHours = d.sleepItem.hours + d.privateCustomTotalHours;
  const lifeTotalPct = d.sleepItem.pct + d.privateCustomPct;
  const privNamesStr = d.privateCustomItems.map(pi => pi.shortLabel).join('・');

  const kpis = [
    {
      label: '総活動・制作時間（睡眠・私生活除く）',
      color: th.isDark ? '#c084fc' : '#7c3aed',
      val: formatWorkloadHoursVal(d.activityTotalHours),
      unit: '時間',
      badge: `期間の ${d.activityPct.toFixed(1)}%`,
      badgeBg: th.badgeBg,
      badgeFg: th.badgeText,
      sub1: `24時間換算 丸${d.activityDaysEquiv.toFixed(1)}日分（基準 ${d.spanDays.toLocaleString()}日 / ${d.periodTotalHours.toLocaleString()}h）`,
      sub2: `実測配信 ${d.streamHours.toFixed(1)}h ＋ 楽曲・動画・イベント等 ${formatWorkloadHoursVal(nonStreamHours)}h`
    },
    {
      label: '1日あたり活動時間',
      color: th.isDark ? '#f472b6' : '#db2777',
      val: d.activityDailyHM,
      unit: '/ 日',
      badge: d.awakePerDay > 0 ? `起床時間の ${d.awakeActivityPct.toFixed(1)}%` : '',
      badgeBg: th.badgeBg,
      badgeFg: th.badgeText,
      sub1: `毎日欠かさず ${d.activityDailyHM} 活動・制作している計算`,
      sub2: d.awakePerDay > 0
        ? `睡眠を除いた起きている時間（1日${formatParamNum(d.awakePerDay)}h）のうち ${d.awakeActivityPct.toFixed(1)}%`
        : `1日24時間のうち ${d.activityPct.toFixed(1)}%`
    },
    hasPriv
      ? {
          label: '睡眠 ＋ 私生活（設定項目）',
          color: th.isDark ? '#818cf8' : '#3730a3',
          val: formatWorkloadHoursVal(lifeTotalHours),
          unit: '時間',
          badge: `期間の ${lifeTotalPct.toFixed(1)}%`,
          badgeBg: th.badgeBg,
          badgeFg: th.badgeText,
          sub1: `1日計 ${formatDailyMinutesJa(lifeTotalHours, d.spanDays, true)}（睡眠 ${d.sleepItem.dailyShortHM} ＋ ${privNamesStr} ${d.privateCustomShortHM}）`,
          sub2: `睡眠 ${formatWorkloadHoursVal(d.sleepItem.hours)}h ／ ${privNamesStr} ${formatWorkloadHoursVal(d.privateCustomTotalHours)}h`
        }
      : {
          label: '睡眠時間（設定値）',
          color: th.isDark ? '#818cf8' : '#3730a3',
          val: formatWorkloadHoursVal(d.sleepItem.hours),
          unit: '時間',
          badge: `期間の ${d.sleepItem.pct.toFixed(1)}%`,
          badgeBg: th.badgeBg,
          badgeFg: th.badgeText,
          sub1: `1日あたり ${d.sleepItem.dailyHM}（${formatParamNum(d.params.sleepPerDay)}h × ${d.spanDays.toLocaleString()}日）`,
          sub2: `24時間換算 丸${d.sleepItem.daysEquiv.toFixed(1)}日分`
        },
    d.isOverflow
      ? {
          label: '24時間枠 オーバー（並行作業）',
          color: th.isDark ? '#fb7185' : '#dc2626',
          val: `+${d.overDailyHM}`,
          unit: '/ 日',
          badge: `総計 ${d.usedPct.toFixed(1)}%`,
          badgeBg: th.isDark ? '#4c1d2e' : '#ffe4e6',
          badgeFg: th.isDark ? '#fecdd3' : '#be123c',
          sub1: '1日24時間をオーバー！（並行作業ゾーン！）',
          sub2: `期間合計 +${formatWorkloadHoursVal(d.overHours)}時間 超過（残り自由時間 0h）`
        }
      : {
          label: '残り（自由時間）',
          color: th.isDark ? '#2dd4bf' : '#0f766e',
          val: d.remainItem.dailyHM,
          unit: '/ 日',
          badge: `残り ${d.remainItem.pct.toFixed(1)}%`,
          badgeBg: th.isDark ? '#132e2b' : '#ccfbf1',
          badgeFg: th.isDark ? '#5eead4' : '#0f766e',
          sub1: `期間残り ${formatWorkloadHoursVal(d.remainItem.hours)}時間（丸${d.remainItem.daysEquiv.toFixed(1)}日分）`,
          sub2: hasPriv ? '睡眠・指定した私生活以外の自由・休息時間' : '食事・移動・家事・休息などの生活自由時間'
        }
  ];

  const contentW = W - pad * 2;
  let kpiBottomY = 0;

  if (isLandscape) {
    const kpiTopY = hdrH + 13;
    const kpiGap = 22;
    const kpiColW = (contentW - kpiGap * 3) / 4;
    kpis.forEach((k, idx) => {
      kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, pad + idx * (kpiColW + kpiGap), kpiTopY, kpiColW, k, th, false));
    });
  } else {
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
  }

  const gridTop = Math.round(kpiBottomY + (isLandscape ? 18 : 14));
  const footDivY = H - (isLandscape ? 32 : 30) + 0.5;
  const availH = footDivY - gridTop - (isLandscape ? 10 : 8);

  if (isLandscape) {
    const colPad = 22;
    const leftW = Math.round((contentW - colPad * 2) * 0.60);
    const divX = Math.round(pad + leftW + colPad) + 0.5;
    const rightX = divX + colPad;
    const rightW = W - pad - rightX;

    const topLeftH = 318;
    const rowPad = 16;
    const midLeftY = Math.round(gridTop + topLeftH + rowPad) + 0.5;
    const botLeftY = midLeftY + rowPad;
    const botLeftH = footDivY - 10 - botLeftY;

    drawWorkload24hGroupedSection(ctx, pad, gridTop, leftW, topLeftH, d, th, false);
    drawWorkloadActivityRankingSection(ctx, pad, botLeftY, leftW, botLeftH, d, th, false);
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
    const sec1H = 236;
    const padY = 10;
    const divY1 = Math.round(gridTop + sec1H + padY) + 0.5;
    const sec2Y = divY1 + padY;
    const sec2H = 312;
    const divY2 = Math.round(sec2Y + sec2H + padY) + 0.5;
    const sec3Y = divY2 + padY;
    const sec3H = footDivY - 8 - sec3Y;

    drawWorkload24hGroupedSection(ctx, pad, gridTop, contentW, sec1H, d, th, true);
    drawWorkloadActivityRankingSection(ctx, pad, sec2Y, contentW, sec2H, d, th, true);
    drawWorkloadSummaryTableSection(ctx, pad, sec3Y, contentW, sec3H, d, th, true);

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
  const yVal = wrappedYearValue || selectedYear;
  const data = collectWrappedWorkloadData(yVal, wrappedEndMonth);
  renderWorkloadSimBarUI(data);
  drawWrappedWorkloadCanvas(canvas, data);
}
