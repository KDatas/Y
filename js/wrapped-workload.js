// =========================================================================
// 18.5 Result 追加ページ：作業量・時間換算（拡大24hバー ＋ 構成リング＆活動内訳 ＋ 年換算・1日換算テーブル）
// =========================================================================
const WORKLOAD_STORAGE_KEY = 'yukimi_workload_sim_params_v1';

const WORKLOAD_CUSTOM_PALETTE = ['#0f766e', '#6d28d9', '#be185d', '#1d4ed8', '#a16207'];

const WORKLOAD_DEFAULT_PARAMS = {
  sleepPerDay: 10,
  fullPerVideo: 20,
  shortPerVideo: 5,
  livePerEvent: 120,
  liveGuestPerEvent: 30,
  relEventPerEvent: 24,
  tokutenPerEvent: 16,
  origPerSong: 50,
  coverPerSong: 20,
  lessonPerMonth: 2,
  lessonPerSession: 5,
  dayBasis: 'full_year', // 'full_year' (通年365/366日基準) | 'elapsed' (実経過日数基準)
  customItems: [{ name: '', hours: '', unit: 'total' }] // unit: 'total' | 'month' | 'day'
};

let workloadSimParams = loadWorkloadSimParams();
let workloadSimCollapsed = false;
let workloadShowSongDetail = false;

function cloneDefaultCustomItems() {
  return [{ name: '', hours: '', unit: 'total' }];
}

function sanitizeCustomItemsList(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return cloneDefaultCustomItems();
  const cleaned = rawList.slice(0, 5).map(it => {
    if (!it || typeof it !== 'object') return { name: '', hours: '', unit: 'total' };
    const name = String(it.name || '').replace(/[\r\n]+/g, ' ').slice(0, 24);
    const unit = (it.unit === 'month' || it.unit === 'day') ? it.unit : 'total';
    let hours = '';
    if (it.hours !== '' && it.hours !== null && it.hours !== undefined) {
      const n = Number(it.hours);
      if (Number.isFinite(n) && n >= 0) hours = String(Math.min(9999, n));
    }
    return { name, hours, unit };
  });
  return cleaned.length ? cleaned : cloneDefaultCustomItems();
}

function loadWorkloadSimParams() {
  const base = {
    ...WORKLOAD_DEFAULT_PARAMS,
    customItems: cloneDefaultCustomItems()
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
      } else if (k === 'customItems') {
        base.customItems = sanitizeCustomItemsList(parsed.customItems);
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

// ポップオーバー外側クリックで「リリース曲の判定内訳」を閉じる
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

function collectWorkloadReleaseAndFullStats(releasesInPeriod, fullsInPeriod) {
  const allFullVideoKeyMap = new Map();
  (appData.fullVideos || []).forEach(v => {
    if (!v || isFullVideoExcluded(v)) return;
    const k = normalizeSongCrossKey(v.title);
    if (k && !allFullVideoKeyMap.has(k)) {
      allFullVideoKeyMap.set(k, cleanSingleLineField(v.title));
    }
  });

  const sortedRels = (releasesInPeriod || []).slice().sort((a, b) =>
    String(a.sortKey || '').localeCompare(String(b.sortKey || ''))
  );

  const trackGroupMap = new Map();
  sortedRels.forEach(rel => {
    if (!rel || rel.isExcluded) return;
    const relTitle = cleanSingleLineField(rel.title || '(無題)');
    const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
    tracks.forEach(tr => {
      const tTitle = cleanSingleLineField(tr && tr.title);
      if (!tTitle) return;
      const k = normalizeSongCrossKey(tTitle);
      if (!k) return;
      if (!trackGroupMap.has(k)) {
        trackGroupMap.set(k, {
          key: k,
          title: tTitle,
          isOriginal: false,
          composers: new Set(),
          releaseTitles: new Set(),
          hasFullVideo: allFullVideoKeyMap.has(k),
          matchedFullTitle: allFullVideoKeyMap.get(k) || ''
        });
      }
      const entry = trackGroupMap.get(k);
      if (relTitle) entry.releaseTitles.add(relTitle);
      splitPersonNames(tr.composer || '').forEach(c => {
        const cn = cleanSingleLineField(c);
        if (!cn || /^(-|－)$/.test(cn)) return;
        entry.composers.add(cn);
        if (/^(雪見|yukimi|ゆきみ)$/i.test(cn)) {
          entry.isOriginal = true;
        }
      });
    });
  });

  // オリジナル曲はアルバム（リリース）投稿を優先して計上し、重複するFull動画はFull動画側から除外
  const origIncluded = [];
  const origReleaseKeySet = new Set();
  const coverIncluded = [];
  const coverExcludedFull = [];

  trackGroupMap.forEach(entry => {
    const rec = {
      key: entry.key,
      title: entry.title,
      composersStr: Array.from(entry.composers).join(', '),
      releasesStr: Array.from(entry.releaseTitles).join(' / '),
      hasFullVideo: entry.hasFullVideo,
      matchedFullTitle: entry.matchedFullTitle
    };
    if (entry.isOriginal) {
      origIncluded.push(rec);
      origReleaseKeySet.add(entry.key);
    } else {
      if (entry.hasFullVideo) coverExcludedFull.push(rec);
      else coverIncluded.push(rec);
    }
  });

  const fullIncluded = [];
  const fullExcludedForOrig = [];
  (fullsInPeriod || []).forEach(v => {
    const k = normalizeSongCrossKey(v.title);
    if (k && origReleaseKeySet.has(k)) {
      fullExcludedForOrig.push(v);
    } else {
      fullIncluded.push(v);
    }
  });

  return {
    totalUniqueReleaseTracks: trackGroupMap.size,
    origIncluded,
    coverIncluded,
    coverExcludedFull,
    fullIncluded,
    fullExcludedForOrig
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

function computeSingleCustomItemHours(ci, spanDays, monthsCount) {
  if (!ci || ci.hours === '' || ci.hours === null || ci.hours === undefined) return 0;
  const raw = parseFloat(ci.hours);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  if (ci.unit === 'day') return raw * spanDays;
  if (ci.unit === 'month') return raw * monthsCount;
  return raw;
}

function collectWrappedWorkloadData(yearVal, endMonthVal) {
  const p = workloadSimParams;
  if (!Array.isArray(p.customItems) || !p.customItems.length) {
    p.customItems = cloneDefaultCustomItems();
  }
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

  const fullsRaw = filterFn(appData.fullVideos).filter(v => !isFullVideoExcluded(v));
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
  const relSongStats = collectWorkloadReleaseAndFullStats(releasesInPeriod, fullsRaw);

  const periodTotalHours = spanDays * 24;

  const fullCountEffective = relSongStats.fullIncluded.length;
  const fullExclOrigCnt = relSongStats.fullExcludedForOrig.length;

  const fullHours = fullCountEffective * p.fullPerVideo;
  const shortHours = shorts.length * p.shortPerVideo;
  const liveHours = liveEvents.length * p.livePerEvent;
  const liveGuestHours = liveGuestEvents.length * p.liveGuestPerEvent;
  const relEventHours = relEvents.length * p.relEventPerEvent;
  const tokutenHours = tokutenEvents.length * p.tokutenPerEvent;
  const origHours = relSongStats.origIncluded.length * p.origPerSong;
  const coverHours = relSongStats.coverIncluded.length * p.coverPerSong;
  const lessonHours = p.lessonPerMonth * p.lessonPerSession * monthsCount;
  const sleepHours = spanDays * p.sleepPerDay;

  const monthsDisp = Number.isInteger(Math.round(monthsCount * 10) / 10)
    ? String(Math.round(monthsCount))
    : monthsCount.toFixed(1);

  // 全バー内ラベルを白色（#ffffff）に完全統一できるようコントラスト比4.1以上を保証した深みのある配色パレット
  const activityItems = [
    {
      key: 'stream',
      label: '配信',
      shortLabel: '配信',
      color: '#7c3aed',
      hours: streamHours
    },
    {
      key: 'live',
      label: 'Live',
      shortLabel: 'Live',
      color: '#dc2626',
      hours: liveHours
    },
    {
      key: 'live_guest',
      label: 'Live (Guest)',
      shortLabel: 'Live(Guest)',
      color: '#c2410c',
      hours: liveGuestHours
    },
    {
      key: 'relevent',
      label: 'リリイベ',
      shortLabel: 'リリイベ',
      color: '#b45309',
      hours: relEventHours
    },
    {
      key: 'tokuten',
      label: '特典会',
      shortLabel: '特典会',
      color: '#0284c7',
      hours: tokutenHours
    },
    {
      key: 'full',
      label: 'Full動画',
      shortLabel: 'Full動画',
      color: '#2563eb',
      hours: fullHours
    },
    {
      key: 'short',
      label: 'Short動画',
      shortLabel: 'Short動画',
      color: '#047857',
      hours: shortHours
    },
    {
      key: 'orig',
      label: 'オリジナル曲',
      shortLabel: 'オリ曲',
      color: '#c026d3',
      hours: origHours
    },
    {
      key: 'cover',
      label: 'カバー曲（新録）',
      shortLabel: 'カバー曲',
      color: '#db2777',
      hours: coverHours
    },
    {
      key: 'lesson',
      label: 'レッスン',
      shortLabel: 'レッスン',
      color: '#4d7c0f',
      hours: lessonHours
    }
  ];

  // その他（任意追加項目）：空白または0hのものは計算・表・グラフに一切反映しない
  let activeCustomCount = 0;
  const customComputedHoursByIdx = [];
  p.customItems.forEach((ci, idx) => {
    const ch = computeSingleCustomItemHours(ci, spanDays, monthsCount);
    customComputedHoursByIdx.push(ch);
    if (ch <= 0) return;
    activeCustomCount += 1;
    const rawName = String((ci && ci.name) || '').trim();
    const dispName = rawName || (p.customItems.length > 1 ? `その他${activeCustomCount}` : 'その他');
    const shortName = dispName.length > 8 ? `${dispName.slice(0, 7)}…` : dispName;
    activityItems.push({
      key: `custom_${idx}`,
      isCustom: true,
      label: dispName,
      shortLabel: shortName,
      color: WORKLOAD_CUSTOM_PALETTE[idx % WORKLOAD_CUSTOM_PALETTE.length],
      hours: ch
    });
  });

  activityItems.forEach(it => {
    it.pct = periodTotalHours > 0 ? (it.hours / periodTotalHours) * 100 : 0;
    it.daysEquiv = it.hours / 24;
    it.dailyHM = formatDailyMinutesJa(it.hours, spanDays, true);
    it.dailyShortHM = formatDailyMinutesJa(it.hours, spanDays, false);
  });

  const activityTotalHours = activityItems.reduce((acc, it) => acc + it.hours, 0);
  const activityPct = periodTotalHours > 0 ? (activityTotalHours / periodTotalHours) * 100 : 0;
  const sleepPct = periodTotalHours > 0 ? (sleepHours / periodTotalHours) * 100 : 0;

  activityItems.forEach(it => {
    it.shareOfActivityPct = activityTotalHours > 0 ? (it.hours / activityTotalHours) * 100 : 0;
  });

  const usedTotalHours = activityTotalHours + sleepHours;
  const usedPct = periodTotalHours > 0 ? (usedTotalHours / periodTotalHours) * 100 : 0;
  const isOverflow = usedTotalHours > periodTotalHours + 0.05;
  const remainHours = isOverflow ? 0 : Math.max(0, periodTotalHours - usedTotalHours);
  const remainPct = periodTotalHours > 0 ? (remainHours / periodTotalHours) * 100 : 0;
  const overHours = isOverflow ? (usedTotalHours - periodTotalHours) : 0;
  const overPct = periodTotalHours > 0 ? (overHours / periodTotalHours) * 100 : 0;

  const awakeHoursTotal = Math.max(0, periodTotalHours - sleepHours);
  const awakePerDay = Math.max(0, 24 - p.sleepPerDay);
  const awakeActivityPct = awakeHoursTotal > 0 ? (activityTotalHours / awakeHoursTotal) * 100 : 0;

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
    label: '残り（生活・自由時間）',
    shortLabel: '残り',
    colorLight: '#64748b',
    colorDark: '#332b4f',
    hours: remainHours,
    pct: remainPct,
    daysEquiv: remainHours / 24,
    dailyHM: formatDailyMinutesJa(remainHours, spanDays, true),
    dailyShortHM: formatDailyMinutesJa(remainHours, spanDays, false)
  };

  return {
    params: p,
    customComputedHoursByIdx,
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
    fullRawCount: fullsRaw.length,
    fullCount: fullCountEffective,
    fullExclOrigCnt,
    shortCount: shorts.length,
    liveCount: liveEvents.length,
    liveGuestCount: liveGuestEvents.length,
    relEventCount: relEvents.length,
    tokutenCount: tokutenEvents.length,
    relSongStats,
    activityItems,
    sleepItem,
    remainItem,
    activityTotalHours,
    activityPct,
    activityDaysEquiv: activityTotalHours / 24,
    activityDailyHM: formatDailyMinutesJa(activityTotalHours, spanDays, true),
    awakePerDay,
    awakeActivityPct,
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
// シミュレーション設定パネル（操作UI・その他任意項目・フローティング判定内訳）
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
    customItems: cloneDefaultCustomItems()
  };
  saveWorkloadSimParams();
  renderWrappedCanvas();
  if (typeof showToast === 'function') showToast('想定時間・その他項目を初期値に戻しました');
}

function onWorkloadParamInput(paramKey, rawVal) {
  if (!(paramKey in WORKLOAD_DEFAULT_PARAMS) || paramKey === 'dayBasis' || paramKey === 'customItems') return;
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

function onWorkloadCustomItemInput(idx, field, rawVal) {
  if (!Array.isArray(workloadSimParams.customItems) || !workloadSimParams.customItems[idx]) return;
  const target = workloadSimParams.customItems[idx];
  if (field === 'name') {
    target.name = String(rawVal || '').replace(/[\r\n]+/g, ' ').slice(0, 24);
  } else if (field === 'unit') {
    target.unit = (rawVal === 'month' || rawVal === 'day') ? rawVal : 'total';
  } else if (field === 'hours') {
    const s = String(rawVal == null ? '' : rawVal).trim();
    if (s === '') {
      target.hours = '';
    } else {
      const n = parseFloat(s);
      target.hours = (!Number.isFinite(n) || n < 0) ? '' : String(Math.min(9999, n));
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

function addWorkloadCustomItem() {
  if (!Array.isArray(workloadSimParams.customItems)) {
    workloadSimParams.customItems = cloneDefaultCustomItems();
  }
  if (workloadSimParams.customItems.length >= 5) {
    if (typeof showToast === 'function') showToast('その他項目は最大5件まで追加できます');
    return;
  }
  workloadSimParams.customItems.push({ name: '', hours: '', unit: 'total' });
  saveWorkloadSimParams();
  const yVal = wrappedYearValue || selectedYear;
  renderWorkloadSimBarUI(collectWrappedWorkloadData(yVal, wrappedEndMonth));
}

function removeWorkloadCustomItem(idx) {
  if (!Array.isArray(workloadSimParams.customItems)) return;
  if (workloadSimParams.customItems.length <= 1) {
    workloadSimParams.customItems[0] = { name: '', hours: '', unit: 'total' };
  } else {
    workloadSimParams.customItems.splice(idx, 1);
  }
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
    : `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ 残り 1日 ${d.remainItem.dailyHM}`);
  setTxt('wlSimRes-sleep', `計 ${formatWorkloadHoursVal(d.sleepItem.hours)}h (${d.sleepItem.pct.toFixed(1)}%)`);
  const byKey = {};
  d.activityItems.forEach(it => { byKey[it.key] = it; });
  ['live', 'live_guest', 'relevent', 'tokuten', 'full', 'short', 'orig', 'cover', 'lesson'].forEach(k => {
    if (byKey[k]) {
      setTxt(`wlSimRes-${k}`, `計 ${formatWorkloadHoursVal(byKey[k].hours)}h (${byKey[k].pct.toFixed(1)}%)`);
    }
  });
  (d.customComputedHoursByIdx || []).forEach((ch, idx) => {
    const pct = d.periodTotalHours > 0 ? (ch / d.periodTotalHours) * 100 : 0;
    setTxt(`wlSimRes-custom-${idx}`, ch > 0 ? `計 ${formatWorkloadHoursVal(ch)}h (${pct.toFixed(1)}%)` : '未入力(反映なし)');
  });
}

function renderWorkloadSimBarUI(d) {
  const wrap = document.getElementById('wrappedWorkloadSimBar');
  if (!wrap) return;

  const p = d.params;
  const byKey = {};
  d.activityItems.forEach(it => { byKey[it.key] = it; });
  const rs = d.relSongStats;

  const summaryHdrTxt = d.isOverflow
    ? `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ ⚡ 1日 +${d.overDailyHM} オーバー！`
    : `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ 残り 1日 ${d.remainItem.dailyHM}`;

  const basisSwitchHtml = d.canSwitchBasis ? `
    <div class="seg-wrap-sm seg-wrap-nowrap" title="年間の総時間（分母）の計算基準">
      <button type="button" onclick="setWorkloadDayBasis('full_year')" class="${p.dayBasis === 'full_year' ? 'seg-sm-on' : 'seg-sm-off'}">通年基準 (${d.spanDays}日)</button>
      <button type="button" onclick="setWorkloadDayBasis('elapsed')" class="${p.dayBasis === 'elapsed' ? 'seg-sm-on' : 'seg-sm-off'}">経過日数基準</button>
    </div>
  ` : '';

  const renderSongList = (arr, emptyMsg, extraNoteFn = null) => arr.length
    ? arr.map(s => {
        const note = typeof extraNoteFn === 'function' ? extraNoteFn(s) : '';
        return `<span class="wl-song-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold" title="収録: ${escapeHtml(s.releasesStr)}${s.composersStr ? ` / Music: ${escapeHtml(s.composersStr)}` : ''}"><span>${escapeHtml(s.title)}</span>${note}</span>`;
      }).join('')
    : `<span class="text-[10.5px] text-slate-400">${emptyMsg}</span>`;

  // ボタン直下に重なって開くフローティング・ポップオーバー（カード群の下に隠れない）
  const songPopoverHtml = `
    <div id="wlSongDetailPopover" onclick="event.stopPropagation()" class="${workloadShowSongDetail ? '' : 'hidden '}wl-song-popover absolute right-0 top-full mt-1.5 w-[min(92vw,640px)] max-h-80 overflow-y-auto custom-scroll rounded-xl p-3 z-50 text-[11px] space-y-2">
      <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-purple-200/60">
        <span class="font-bold text-slate-800">リリース収録曲のオリジナル／カバー判定内訳</span>
        <button type="button" onclick="closeWorkloadSongDetail(event)" class="w-6 h-6 rounded-full hover:bg-purple-100 text-slate-400 hover:text-purple-700 font-bold text-sm flex items-center justify-center cursor-pointer" title="閉じる">×</button>
      </div>
      <div class="space-y-1">
        <div class="font-bold text-fuchsia-600">● オリジナル曲 対象 (${rs.origIncluded.length}曲・アルバム優先で計上):</div>
        <div class="flex flex-wrap gap-1">${renderSongList(rs.origIncluded, '該当なし', s => s.hasFullVideo ? '<span class="text-[9.5px] font-bold text-sky-600">[Full動画側から重複除外]</span>' : '')}</div>
      </div>
      <div class="space-y-1 pt-1.5 border-t border-slate-200/60">
        <div class="font-bold text-pink-600">● カバー曲 対象 (${rs.coverIncluded.length}曲・アルバム新録):</div>
        <div class="flex flex-wrap gap-1">${renderSongList(rs.coverIncluded, '該当なし')}</div>
      </div>
      <div class="space-y-1 pt-1.5 border-t border-slate-200/60">
        <div class="font-bold text-slate-500">カバー曲 Full動画投稿済のため除外 (${rs.coverExcludedFull.length}曲・Full動画側で計上):</div>
        <div class="flex flex-wrap gap-1">${renderSongList(rs.coverExcludedFull, '除外曲なし')}</div>
      </div>
    </div>
  `;

  const simDot = col => `<span class="inline-block w-2.5 h-2.5 rounded-[2px] shrink-0" style="background-color:${col};"></span>`;

  const customCardsHtml = (p.customItems || []).map((ci, idx) => {
    const ch = d.customComputedHoursByIdx[idx] || 0;
    const pct = d.periodTotalHours > 0 ? (ch / d.periodTotalHours) * 100 : 0;
    const col = WORKLOAD_CUSTOM_PALETTE[idx % WORKLOAD_CUSTOM_PALETTE.length];
    const resTxt = ch > 0 ? `計 ${formatWorkloadHoursVal(ch)}h (${pct.toFixed(1)}%)` : '未入力(反映なし)';
    const canAdd = idx === p.customItems.length - 1 && p.customItems.length < 5;
    const showClearOrDel = p.customItems.length > 1 || ci.name || ci.hours;
    return `
      <div class="wl-sim-card">
        <div class="flex items-center justify-between gap-1">
          <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot(col)}<span>その他${p.customItems.length > 1 ? (idx + 1) : ''}</span></span>
          <div class="flex items-center gap-1">
            <span id="wlSimRes-custom-${idx}" class="font-mono text-[9.5px] font-bold text-slate-500">${escapeHtml(resTxt)}</span>
            ${canAdd ? `<button type="button" onclick="addWorkloadCustomItem()" class="px-1.5 py-0 rounded bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 font-bold text-[9.5px] cursor-pointer" title="その他項目をもう1つ追加">＋</button>` : ''}
            ${showClearOrDel ? `<button type="button" onclick="removeWorkloadCustomItem(${idx})" class="px-1 py-0 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 font-bold text-[10px] cursor-pointer" title="${p.customItems.length > 1 ? 'この項目を削除' : '空欄にクリア'}">×</button>` : ''}
          </div>
        </div>
        <div class="flex items-center gap-1">
          <input type="text" value="${escapeHtml(ci.name || '')}" placeholder="項目名(空欄で無視)" oninput="onWorkloadCustomItemInput(${idx}, 'name', this.value)" class="wl-custom-name-input flex-1" />
          <select onchange="onWorkloadCustomItemInput(${idx}, 'unit', this.value)" class="wl-custom-unit-select shrink-0" title="時間の単位">
            <option value="total" ${ci.unit === 'total' ? 'selected' : ''}>計</option>
            <option value="month" ${ci.unit === 'month' ? 'selected' : ''}>月</option>
            <option value="day" ${ci.unit === 'day' ? 'selected' : ''}>日</option>
          </select>
          <input type="number" step="1" min="0" max="9999" value="${escapeHtml(String(ci.hours == null ? '' : ci.hours))}" placeholder="-" oninput="onWorkloadCustomItemInput(${idx}, 'hours', this.value)" class="wl-sim-input" style="width:46px;" />
          <span class="text-[10px] font-bold text-slate-600">h</span>
        </div>
      </div>
    `;
  }).join('');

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
            リリース曲の判定内訳 (オリ${rs.origIncluded.length}・カバー${rs.coverIncluded.length}) ▾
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
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#b45309')}<span>リリイベ</span></span>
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
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#2563eb')}<span>Full動画</span></span>
            <span id="wlSimRes-full" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.full.hours)}h (${byKey.full.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500 truncate" title="${d.fullExclOrigCnt > 0 ? `全${d.fullRawCount}本中、リリース収録オリジナル曲と重複する${d.fullExclOrigCnt}本を除外` : 'Full動画本数'}">${d.fullCount}本${d.fullExclOrigCnt > 0 ? `<span class="text-slate-400">(オリ${d.fullExclOrigCnt}除)</span>` : ''} ×</span>
            <label class="inline-flex items-center gap-1 shrink-0"><input type="number" step="1" min="0" max="999" value="${formatParamNum(p.fullPerVideo)}" oninput="onWorkloadParamInput('fullPerVideo', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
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
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#c026d3')}<span>オリジナル曲</span></span>
            <span id="wlSimRes-orig" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.orig.hours)}h (${byKey.orig.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500 truncate" title="リリース収録オリジナル曲（アルバム優先で計上・重複Full動画はFull側から除外）">${rs.origIncluded.length}曲<span class="text-slate-400">(アルバム優先)</span></span>
            <label class="inline-flex items-center gap-1 shrink-0"><input type="number" step="5" min="0" max="999" value="${formatParamNum(p.origPerSong)}" oninput="onWorkloadParamInput('origPerSong', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#db2777')}<span>カバー曲</span></span>
            <span id="wlSimRes-cover" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.cover.hours)}h (${byKey.cover.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500 truncate" title="リリース収録カバー曲（Full動画投稿済 ${rs.coverExcludedFull.length}曲を除外）">${rs.coverIncluded.length}曲<span class="text-slate-400">(Full済${rs.coverExcludedFull.length}除)</span></span>
            <label class="inline-flex items-center gap-1 shrink-0"><input type="number" step="2" min="0" max="999" value="${formatParamNum(p.coverPerSong)}" oninput="onWorkloadParamInput('coverPerSong', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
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
// Canvas インフォグラフィック描画（統一白ラベル・拡大24hスケジュール・構成リング＆内訳バー・年換算表）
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

function relaxHorizontalBoxes(boxes, minX, maxX, gap = 6) {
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
// セクション①：拡大版 1日（24時間）換算 タイムスケジュール（統一白ラベル ＋ 引き出し線コールアウト）
// -------------------------------------------------------------------------
function drawWorkload24hScheduleSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const badgeTxt = d.isOverflow
    ? `計 ${d.usedDailyHM} / 日（+${d.overDailyHM} 超過）`
    : `活動 ${d.activityDailyHM} / 睡眠 ${d.sleepItem.dailyHM} / 残り ${d.remainItem.dailyHM}`;

  drawWorkloadSectionTitle(ctx, x, y, w, '1日（24時間）換算 タイムスケジュール', badgeTxt, th, compact);

  const segments = [
    ...d.activityItems.filter(it => it.hours > 0),
    ...(d.sleepItem.hours > 0 ? [d.sleepItem] : []),
    ...(!d.isOverflow && d.remainItem.hours > 0 ? [d.remainItem] : [])
  ];
  const denomHours = d.isOverflow ? Math.max(d.periodTotalHours, d.usedTotalHours) : d.periodTotalHours;

  const minInsideW = compact ? 68 : 82;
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

  const pillFontPx = compact ? 11 : 12.2;
  const pillH = compact ? 22 : 25;
  ctx.font = `700 ${pillFontPx}px ${fontFam}`;

  const prepareCalloutTiers = (list, maxTiers) => {
    if (!list.length) return [];
    const tiers = Array.from({ length: maxTiers }, () => []);
    list.forEach((g, idx) => {
      const txt = `${g.seg.shortLabel} ${g.seg.dailyShortHM} (${g.seg.pct.toFixed(1)}%)`;
      const boxW = Math.min(w * 0.48, 20 + ctx.measureText(txt).width + 12);
      const tIdx = maxTiers > 1 ? (idx % maxTiers) : 0;
      tiers[tIdx].push({
        ...g,
        text: txt,
        w: boxW,
        h: pillH,
        x: g.anchorX - boxW / 2
      });
    });
    const nonEmpty = tiers.filter(t => t.length > 0);
    nonEmpty.forEach(tierBoxes => relaxHorizontalBoxes(tierBoxes, x, x + w, 8));
    return nonEmpty;
  };

  const upperMaxT = upperCallouts.length >= 5 ? 3 : (upperCallouts.length >= 2 ? 2 : 1);
  const lowerMaxT = lowerCallouts.length >= 5 ? 3 : (lowerCallouts.length >= 2 ? 2 : 1);
  const upperTiers = prepareCalloutTiers(upperCallouts, upperMaxT);
  const lowerTiers = prepareCalloutTiers(lowerCallouts, lowerMaxT);

  // 棒グラフを大きく・太く描画し、上下余白の中央に美しく配置
  const barH = compact ? 52 : 68;
  const titleBottomY = y + (compact ? 26 : 32);
  const tierStep = pillH + (compact ? 5 : 7);
  const topNeeded = upperTiers.length * tierStep + (compact ? 10 : 16);
  const botNeeded = (compact ? 20 : 24) + lowerTiers.length * tierStep + (compact ? 8 : 14);
  const freeExtra = Math.max(0, (y + h - titleBottomY) - (topNeeded + barH + botNeeded));
  const barY = Math.round(titleBottomY + topNeeded + freeExtra * 0.45);

  // 1. メイン24時間バー本体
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
      ctx.fillRect(g.sx, barY, 1.6, barH);
    }

    if (g.showInside) {
      const inFont = compact ? 11.8 : 13.8;
      ctx.font = `700 ${inFont}px ${fontFam}`;
      if (g.segW >= (compact ? 128 : 150)) {
        // 幅に余裕があるセグメントは2段表示（上：項目名＋時間、下：割合%）でさらに見やすく
        drawUnifiedWhiteBarLabel(ctx, fitCanvasText(ctx, `${g.seg.shortLabel} ${g.seg.dailyShortHM}`, g.segW - 10), g.sx + g.segW / 2, barY + barH * 0.37, inFont, fontFam);
        drawUnifiedWhiteBarLabel(ctx, `(${g.seg.pct.toFixed(1)}%)`, g.sx + g.segW / 2, barY + barH * 0.71, compact ? 10.2 : 11.8, fontFam);
      } else {
        const oneLine = fitCanvasText(ctx, `${g.seg.shortLabel} ${g.seg.dailyShortHM}`, g.segW - 8);
        drawUnifiedWhiteBarLabel(ctx, oneLine, g.sx + g.segW / 2, barY + barH / 2 + 0.5, inFont, fontFam);
      }
    }
  });
  ctx.restore();

  // 24h超過時の24時間境界ライン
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

  // 2. 時間目盛り（0h〜24h）
  const axisY = barY + barH + 6;
  ctx.fillStyle = th.ink2;
  ctx.font = `700 ${compact ? 10.5 : 11.8}px ${fontFam}`;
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

  // 3. 引き出し線（コールアウト）＆統一カラーラベルピル
  const drawCalloutPillAndLine = (box, pillY, isUpper) => {
    const col = getWorkloadItemDrawColor(box.seg, th);
    const anchorY = isUpper ? (barY + 4) : (barY + barH - 4);
    const stemY = isUpper ? (barY - 8) : (axisY + (compact ? 16 : 19));
    const pillEdgeY = isUpper ? (pillY + box.h) : pillY;
    const targetX = Math.max(box.x + 12, Math.min(box.x + box.w - 12, box.anchorX));

    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(box.anchorX, anchorY);
    ctx.lineTo(box.anchorX, stemY);
    ctx.lineTo(targetX, pillEdgeY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(box.anchorX, anchorY, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = col;
    ctx.stroke();

    fillStrokeCard(ctx, box.x, pillY, box.w, box.h, 5, th.calloutBg, col, 1.5);
    fillStrokeCard(ctx, box.x + 6, pillY + (box.h - 10) / 2, 10, 10, 2.5, col, null, 0);
    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${pillFontPx}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitCanvasText(ctx, box.text, box.w - 24), box.x + 20, pillY + box.h / 2 + 0.5);
    ctx.restore();
  };

  upperTiers.forEach((tierBoxes, tIdx) => {
    const distFromBar = (tIdx + 1) * tierStep + (compact ? 7 : 10);
    const pillY = barY - distFromBar;
    tierBoxes.forEach(box => drawCalloutPillAndLine(box, pillY, true));
  });

  lowerTiers.forEach((tierBoxes, tIdx) => {
    const pillY = axisY + (compact ? 20 : 24) + tIdx * tierStep;
    if (pillY + pillH <= y + h + 6) {
      tierBoxes.forEach(box => drawCalloutPillAndLine(box, pillY, false));
    }
  });
}

// -------------------------------------------------------------------------
// セクション②：全体構成リング（24h目盛り付ドーナツ） ＆ 活動・制作時間の内訳ランキング横棒グラフ
// -------------------------------------------------------------------------
function drawWorkloadRingAndRankingSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const secBadge = d.awakePerDay > 0
    ? `起床活動枠（1日${formatParamNum(d.awakePerDay)}h）の ${d.awakeActivityPct.toFixed(1)}% が活動`
    : `活動合計 ${formatWorkloadHoursVal(d.activityTotalHours)}h`;
  drawWorkloadSectionTitle(ctx, x, y, w, '年間・1日の時間構成比 ＆ 活動時間の内訳ランキング', secBadge, th, compact);

  const bodyTop = y + (compact ? 28 : 36);
  const bodyH = h - (bodyTop - y);

  // 左：24hクロックドーナツリング ／ 右：活動内訳ランキング横バー
  const ringPaneW = Math.round(w * (compact ? 0.34 : 0.35));
  const rankPaneX = x + ringPaneW + (compact ? 14 : 22);
  const rankPaneW = x + w - rankPaneX;

  // --- 1) 24hクロックドーナツリング ---
  const ringCx = x + ringPaneW / 2;
  const ringCy = bodyTop + bodyH / 2 - (compact ? 2 : 4);
  const outerR = Math.max(58, Math.min(ringPaneW * 0.41, bodyH * 0.42));
  const innerR = Math.round(outerR * 0.64);

  const ringSegments = [
    ...d.activityItems.filter(it => it.hours > 0),
    ...(d.sleepItem.hours > 0 ? [d.sleepItem] : []),
    ...(!d.isOverflow && d.remainItem.hours > 0 ? [d.remainItem] : [])
  ];
  const ringDenom = Math.max(1, ringSegments.reduce((a, s) => a + s.hours, 0));

  let curAngle = -Math.PI / 2;
  ringSegments.forEach(seg => {
    const sweep = (seg.hours / ringDenom) * Math.PI * 2;
    if (sweep <= 0.002) return;
    ctx.beginPath();
    ctx.arc(ringCx, ringCy, outerR, curAngle, curAngle + sweep);
    ctx.arc(ringCx, ringCy, innerR, curAngle + sweep, curAngle, true);
    ctx.closePath();
    ctx.fillStyle = getWorkloadItemDrawColor(seg, th);
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = th.pageBg;
    ctx.stroke();
    curAngle += sweep;
  });

  // 外周の時計目盛り（0h / 6h / 12h / 18h）
  if (!d.isOverflow) {
    const clockMarks = [
      { lbl: '0h', ang: -Math.PI / 2, align: 'center', base: 'bottom', dx: 0, dy: -5 },
      { lbl: '6h', ang: 0, align: 'left', base: 'middle', dx: 6, dy: 0 },
      { lbl: '12h', ang: Math.PI / 2, align: 'center', base: 'top', dx: 0, dy: 5 },
      { lbl: '18h', ang: Math.PI, align: 'right', base: 'middle', dx: -6, dy: 0 }
    ];
    ctx.fillStyle = th.mutedInk;
    ctx.font = `700 ${compact ? 9.5 : 10.5}px ${fontFam}`;
    clockMarks.forEach(cm => {
      const mx = ringCx + Math.cos(cm.ang) * outerR;
      const my = ringCy + Math.sin(cm.ang) * outerR;
      ctx.textAlign = cm.align;
      ctx.textBaseline = cm.base;
      ctx.fillText(cm.lbl, mx + cm.dx, my + cm.dy);
    });
  }

  // ドーナツ中央の集計テキスト
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = th.ink2;
  ctx.font = `700 ${compact ? 10.5 : 12}px ${fontFam}`;
  ctx.fillText('活動・制作', ringCx, ringCy - outerR * 0.27);

  ctx.fillStyle = th.ink1;
  ctx.font = `800 ${compact ? 21 : 26}px ${fontFam}`;
  ctx.fillText(`${d.activityPct.toFixed(1)}%`, ringCx, ringCy + 1);

  ctx.fillStyle = th.isDark ? '#c084fc' : '#7c3aed';
  ctx.font = `700 ${compact ? 10.5 : 12}px ${fontFam}`;
  ctx.fillText(`丸 ${d.activityDaysEquiv.toFixed(1)} 日分`, ringCx, ringCy + outerR * 0.27);

  // --- 2) 右隣：活動・制作の内訳ランキング（睡眠・残りを除いた純粋な活動時間の比較バー） ---
  const rankedActs = d.activityItems
    .filter(it => it.hours > 0)
    .slice()
    .sort((a, b) => b.hours - a.hours);

  ctx.fillStyle = th.ink2;
  ctx.font = `700 ${compact ? 11 : 12.5}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`活動・制作の内訳比較（計 ${formatWorkloadHoursVal(d.activityTotalHours)}h ＝ 100%）`, rankPaneX, bodyTop);

  if (!rankedActs.length) {
    ctx.fillStyle = th.mutedInk;
    ctx.font = `600 12px ${fontFam}`;
    ctx.fillText('活動データがありません', rankPaneX, bodyTop + 32);
    return;
  }

  const listTop = bodyTop + (compact ? 20 : 25);
  const listAvailH = bodyH - (compact ? 22 : 28);
  const nItems = rankedActs.length;
  const rowStep = Math.min(compact ? 30 : 38, listAvailH / Math.max(1, nItems));
  const barThick = Math.max(compact ? 14 : 18, Math.min(compact ? 20 : 25, Math.floor(rowStep * 0.68)));

  const nameColW = compact ? 96 : 114;
  const valColW = compact ? 116 : 134;
  const trackX = rankPaneX + nameColW;
  const trackW = Math.max(80, rankPaneW - nameColW - valColW - 6);
  const maxActH = Math.max(1, rankedActs[0].hours);

  rankedActs.forEach((it, idx) => {
    const ry = listTop + idx * rowStep + (rowStep - barThick) / 2;
    const midY = ry + barThick / 2;
    const col = getWorkloadItemDrawColor(it, th);

    // 色ドット＋項目名
    const dotSz = compact ? 8.5 : 10;
    fillStrokeCard(ctx, rankPaneX, midY - dotSz / 2, dotSz, dotSz, 2.5, col, null, 0);
    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${compact ? 11 : 12.6}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitCanvasText(ctx, it.shortLabel, nameColW - dotSz - 8), rankPaneX + dotSz + 5, midY + 0.5);

    // バー背景＆本体（統一白ラベルで活動内シェア%を表示）
    fillStrokeCard(ctx, trackX, ry, trackW, barThick, 4, th.rowTrackBg, null, 0);
    const fillW = Math.max(5, Math.round((it.hours / maxActH) * trackW));
    fillStrokeCard(ctx, trackX, ry, fillW, barThick, 4, col, null, 0);

    if (fillW >= (compact ? 44 : 50)) {
      drawUnifiedWhiteBarLabel(ctx, `${it.shareOfActivityPct.toFixed(1)}%`, trackX + fillW / 2, midY + 0.5, compact ? 9.8 : 11, fontFam);
    }

    // 右端：時間 ＆ 日数換算
    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${compact ? 11 : 12.6}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${formatWorkloadHoursVal(it.hours)}h (${it.daysEquiv.toFixed(1)}日)`, rankPaneX + rankPaneW, midY + 0.5);
  });
}

// -------------------------------------------------------------------------
// セクション③：年換算・1日換算 サマリー表（算出根拠列なし・右詰めコンパクト・大文字）
// -------------------------------------------------------------------------
function drawWorkloadSummaryTableSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const hdrBadge = `基準：${d.spanDays.toLocaleString()}日（${d.periodTotalHours.toLocaleString()}h）`;
  drawWorkloadSectionTitle(ctx, x, y, w, '年間・1日換算 サマリー表', hdrBadge, th, compact);

  const tblTop = y + (compact ? 25 : 32);
  const hdrRowH = compact ? 24 : 30;
  const noteAreaH = compact ? 22 : 32;
  const totalRowsCount = d.activityItems.length + 3; // 活動項目 + 活動合計 + 睡眠 + 残り/超過
  const availRowsH = h - (tblTop - y) - hdrRowH - noteAreaH;
  const rowH = Math.max(compact ? 25 : 40, Math.floor(availRowsH / totalRowsCount));

  // 算出根拠列を廃止し、年換算（時間・日数）と割合・1日換算を大きな文字で右側にすっきり整列
  const colItemX = x + 8;
  const colHoursRight = x + Math.round(w * 0.48);
  const colDaysRight = x + Math.round(w * 0.65);
  const colPctRight = x + Math.round(w * 0.80);
  const colDailyRight = x + w - 8;

  const isAnnualSpan = !d.isAll && !d.isMulti && d.endM === 12;
  const hoursColHdr = isAnnualSpan ? '年間時間' : '期間時間';
  const daysColHdr = isAnnualSpan ? '年換算(日)' : '日数換算';

  // テーブルヘッダー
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
  const maxItemHours = Math.max(1, ...d.activityItems.map(it => it.hours), d.sleepItem.hours, d.remainItem.hours);

  const fontPx = compact ? (totalRowsCount >= 14 ? 12.2 : 12.8) : (totalRowsCount >= 15 ? 14.5 : 15.8);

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

    const midY = curY + rowH / 2;

    if (rowCfg.dotColor) {
      const dotSz = compact ? 10 : 13;
      fillStrokeCard(ctx, colItemX + 2, midY - dotSz / 2, dotSz, dotSz, 3, rowCfg.dotColor, rowCfg.dotBorder || null, rowCfg.dotBorder ? 1 : 0);
    }

    ctx.fillStyle = rowCfg.textColor || th.ink1;
    ctx.font = `${isBoldRow ? '800' : '700'} ${fontPx}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelStartX = rowCfg.dotColor ? (colItemX + (compact ? 18 : 22)) : (colItemX + 4);
    const maxLabelW = (colHoursRight - (compact ? 76 : 94)) - labelStartX;
    ctx.fillText(fitCanvasText(ctx, rowCfg.label, Math.max(80, maxLabelW)), labelStartX, midY);

    // 年間時間 ＋ 比例ミニバー
    ctx.textAlign = 'right';
    ctx.fillText(`${formatWorkloadHoursVal(rowCfg.hours)}h`, colHoursRight, rowCfg.barColor ? (midY - (compact ? 3 : 4.5)) : midY);

    if (rowCfg.barColor && rowCfg.hours > 0) {
      const barMaxW = compact ? 64 : 84;
      const bw = Math.max(3, Math.min(barMaxW, Math.round((rowCfg.hours / maxItemHours) * barMaxW)));
      const bx = colHoursRight - barMaxW;
      const by = midY + (compact ? 6.5 : 9);
      ctx.fillStyle = th.isDark ? '#261f40' : '#e2e8f0';
      ctx.fillRect(bx, by, barMaxW, 4);
      ctx.fillStyle = rowCfg.barColor;
      ctx.fillRect(colHoursRight - bw, by, bw, 4);
    }

    // 年換算（日）
    ctx.fillStyle = rowCfg.daysColor || rowCfg.textColor || th.ink2;
    ctx.fillText(rowCfg.daysText, colDaysRight, midY);

    // 割合 (%)
    ctx.fillStyle = rowCfg.textColor || th.ink1;
    ctx.fillText(rowCfg.pctText, colPctRight, midY);

    // 1日換算
    ctx.fillText(rowCfg.dailyText, colDailyRight, midY);

    curY += rowH;
  };

  // 1. 活動項目
  d.activityItems.forEach(it => {
    const c = getWorkloadItemDrawColor(it, th);
    drawRow({
      dotColor: c,
      barColor: c,
      label: it.label,
      hours: it.hours,
      daysText: `${it.daysEquiv.toFixed(1)}日`,
      pctText: `${it.pct.toFixed(1)}%`,
      dailyText: it.dailyHM
    });
  });

  // 2. 活動・制作 合計（小計ハイライト行）
  const actSubBg = th.isDark ? 'rgba(168, 85, 247, 0.22)' : '#f3e8ff';
  const actSubCol = th.isDark ? '#f3e8ff' : '#581c87';
  drawRow({
    dotColor: null,
    barColor: null,
    label: '活動・制作 合計（睡眠除く）',
    hours: d.activityTotalHours,
    daysText: `${d.activityDaysEquiv.toFixed(1)}日`,
    pctText: `${d.activityPct.toFixed(1)}%`,
    dailyText: d.activityDailyHM,
    textColor: actSubCol
  }, actSubBg, true);

  // 3. 睡眠
  const sleepCol = getWorkloadItemDrawColor(d.sleepItem, th);
  drawRow({
    dotColor: sleepCol,
    barColor: sleepCol,
    label: d.sleepItem.label,
    hours: d.sleepItem.hours,
    daysText: `${d.sleepItem.daysEquiv.toFixed(1)}日`,
    pctText: `${d.sleepItem.pct.toFixed(1)}%`,
    dailyText: d.sleepItem.dailyHM
  });

  // 4. 残り（生活・自由時間） または 24時間超過分
  if (!d.isOverflow) {
    const remCol = getWorkloadItemDrawColor(d.remainItem, th);
    drawRow({
      dotColor: remCol,
      dotBorder: th.divider,
      barColor: remCol,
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
      barColor: null,
      label: '⚡ 24時間枠 オーバー分',
      hours: d.overHours,
      daysText: `+${d.overDaysEquiv.toFixed(1)}日`,
      pctText: `+${d.overPct.toFixed(1)}%`,
      dailyText: `+${d.overDailyHM}`,
      textColor: overCol
    }, overBg, true);
  }

  // 下部注記
  const noteY = curY + (compact ? 5 : 8);
  ctx.fillStyle = th.mutedInk;
  ctx.font = `600 ${compact ? 9.5 : 10.8}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const noteText = '※配信は実測時間、他は設定時間に基づく試算値。年換算(日)＝24時間換算の丸日数。オリジナル曲はアルバム優先計上（重複Fullは除外）。';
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
  const kpis = [
    {
      label: '総活動・制作時間（睡眠除く）',
      color: th.isDark ? '#c084fc' : '#7c3aed',
      val: formatWorkloadHoursVal(d.activityTotalHours),
      unit: '時間',
      badge: `期間の ${d.activityPct.toFixed(1)}%`,
      badgeBg: th.badgeBg,
      badgeFg: th.badgeText,
      sub1: `24時間換算 丸${d.activityDaysEquiv.toFixed(1)}日分（基準 ${d.spanDays.toLocaleString()}日 / ${d.periodTotalHours.toLocaleString()}h）`,
      sub2: `実測配信 ${d.streamHours.toFixed(1)}h ＋ 制作・準備・イベント等 ${formatWorkloadHoursVal(nonStreamHours)}h`
    },
    {
      label: '1日あたり活動時間',
      color: th.isDark ? '#f472b6' : '#db2777',
      val: d.activityDailyHM,
      unit: '/ 日',
      badge: d.awakePerDay > 0 ? `活動可能枠の ${d.awakeActivityPct.toFixed(1)}%` : '',
      badgeBg: th.badgeBg,
      badgeFg: th.badgeText,
      sub1: `毎日欠かさず ${d.activityDailyHM} 活動・制作している計算`,
      sub2: d.awakePerDay > 0
        ? `睡眠を除いた起きている時間（1日${formatParamNum(d.awakePerDay)}h）のうち ${d.awakeActivityPct.toFixed(1)}%`
        : `1日24時間のうち ${d.activityPct.toFixed(1)}%`
    },
    {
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
          label: '残り（生活・自由時間）',
          color: th.isDark ? '#2dd4bf' : '#0f766e',
          val: d.remainItem.dailyHM,
          unit: '/ 日',
          badge: `残り ${d.remainItem.pct.toFixed(1)}%`,
          badgeBg: th.isDark ? '#132e2b' : '#ccfbf1',
          badgeFg: th.isDark ? '#5eead4' : '#0f766e',
          sub1: `期間残り ${formatWorkloadHoursVal(d.remainItem.hours)}時間（丸${d.remainItem.daysEquiv.toFixed(1)}日分）`,
          sub2: '食事・移動・家事・休息などの生活自由時間'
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
    // 左ビジュアルを60%へ拡大（24h棒グラフを大きく表示）、右テーブルを40%へ右詰めして大文字表示
    const leftW = Math.round((contentW - colPad * 2) * 0.60);
    const divX = Math.round(pad + leftW + colPad) + 0.5;
    const rightX = divX + colPad;
    const rightW = W - pad - rightX;

    const topLeftH = 385;
    const rowPad = 16;
    const midLeftY = Math.round(gridTop + topLeftH + rowPad) + 0.5;
    const botLeftY = midLeftY + rowPad;
    const botLeftH = footDivY - 10 - botLeftY;

    drawWorkload24hScheduleSection(ctx, pad, gridTop, leftW, topLeftH, d, th, false);
    drawWorkloadRingAndRankingSection(ctx, pad, botLeftY, leftW, botLeftH, d, th, false);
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
    const sec1H = 268;
    const padY = 10;
    const divY1 = Math.round(gridTop + sec1H + padY) + 0.5;
    const sec2Y = divY1 + padY;
    const sec2H = 290;
    const divY2 = Math.round(sec2Y + sec2H + padY) + 0.5;
    const sec3Y = divY2 + padY;
    const sec3H = footDivY - 8 - sec3Y;

    drawWorkload24hScheduleSection(ctx, pad, gridTop, contentW, sec1H, d, th, true);
    drawWorkloadRingAndRankingSection(ctx, pad, sec2Y, contentW, sec2H, d, th, true);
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
