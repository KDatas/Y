// =========================================================================
// 18.5 Result 追加ページ：作業量・時間換算（1年間12行バー ＆ 1日24時間引き出し線インフォグラフィック）
// =========================================================================
const WORKLOAD_STORAGE_KEY = 'yukimi_workload_sim_params_v1';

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
  dayBasis: 'full_year' // 'full_year' (通年365/366日基準) | 'elapsed' (実経過日数基準)
};

let workloadSimParams = loadWorkloadSimParams();
let workloadSimCollapsed = false;
let workloadShowSongDetail = false;

function loadWorkloadSimParams() {
  const base = { ...WORKLOAD_DEFAULT_PARAMS };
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

function isLeapYearNum(y) {
  return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
}

function getContrastTextForHex(hexColor) {
  const m = String(hexColor || '').trim().match(/^#?([0-9a-fA-F]{6})/);
  if (!m) return '#ffffff';
  const raw = m[1];
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLin(parseInt(raw.slice(0, 2), 16));
  const g = toLin(parseInt(raw.slice(2, 4), 16));
  const b = toLin(parseInt(raw.slice(4, 6), 16));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const whiteContrast = 1.05 / (lum + 0.05);
  return whiteContrast >= 4.1 ? '#ffffff' : '#0f172a';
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
  // 全期間のFull動画キー辞書（カバー曲の重複除外判定用）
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

  // オリジナル曲はアルバム（リリース）側を優先して全曲カウントし、Full動画側から重複分を除外する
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

  // 対象期間のFull動画のうち、同期間のリリース「オリジナル曲」と重複する動画をFull動画側から除外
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

function collectWrappedWorkloadData(yearVal, endMonthVal) {
  const p = workloadSimParams;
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
  const lessonSessionsTotal = Math.round(p.lessonPerMonth * monthsCount * 10) / 10;
  const lessonHours = p.lessonPerMonth * p.lessonPerSession * monthsCount;
  const sleepHours = spanDays * p.sleepPerDay;

  const coverExclCnt = relSongStats.coverExcludedFull.length;
  const monthsDisp = Number.isInteger(Math.round(monthsCount * 10) / 10)
    ? String(Math.round(monthsCount))
    : monthsCount.toFixed(1);

  // 色相を広く分散させた高識別12色パレット（バー内文字色は自動コントラスト判定）
  const activityItems = [
    {
      key: 'stream',
      label: '配信',
      shortLabel: '配信',
      color: '#7c3aed',
      countText: `${validStreams.length.toLocaleString()}回`,
      basisText: `実測（${validStreams.length.toLocaleString()}回）`,
      hours: streamHours
    },
    {
      key: 'live',
      label: 'Live',
      shortLabel: 'Live',
      color: '#dc2626',
      countText: `${liveEvents.length}回`,
      basisText: `${liveEvents.length}回 × ${formatParamNum(p.livePerEvent)}h`,
      hours: liveHours
    },
    {
      key: 'live_guest',
      label: 'Live (Guest)',
      shortLabel: 'Live(Guest)',
      color: '#f97316',
      countText: `${liveGuestEvents.length}回`,
      basisText: `${liveGuestEvents.length}回 × ${formatParamNum(p.liveGuestPerEvent)}h`,
      hours: liveGuestHours
    },
    {
      key: 'relevent',
      label: 'リリイベ',
      shortLabel: 'リリイベ',
      color: '#eab308',
      countText: `${relEvents.length}回`,
      basisText: `${relEvents.length}回 × ${formatParamNum(p.relEventPerEvent)}h`,
      hours: relEventHours
    },
    {
      key: 'tokuten',
      label: '特典会',
      shortLabel: '特典会',
      color: '#22d3ee',
      countText: `${tokutenEvents.length}回`,
      basisText: `${tokutenEvents.length}回 × ${formatParamNum(p.tokutenPerEvent)}h`,
      hours: tokutenHours
    },
    {
      key: 'full',
      label: 'Full動画',
      shortLabel: 'Full動画',
      color: '#2563eb',
      countText: `${fullCountEffective}本`,
      basisText: `${fullCountEffective}本 × ${formatParamNum(p.fullPerVideo)}h${fullExclOrigCnt > 0 ? `（オリ曲優先${fullExclOrigCnt}本除）` : ''}`,
      hours: fullHours,
      excludedCount: fullExclOrigCnt
    },
    {
      key: 'short',
      label: 'Short動画',
      shortLabel: 'Short動画',
      color: '#10b981',
      countText: `${shorts.length}本`,
      basisText: `${shorts.length}本 × ${formatParamNum(p.shortPerVideo)}h`,
      hours: shortHours
    },
    {
      key: 'orig',
      label: 'オリジナル曲',
      shortLabel: 'オリ曲',
      color: '#d946ef',
      countText: `${relSongStats.origIncluded.length}曲`,
      basisText: `${relSongStats.origIncluded.length}曲 × ${formatParamNum(p.origPerSong)}h（アルバム優先）`,
      hours: origHours
    },
    {
      key: 'cover',
      label: 'カバー曲（新録）',
      shortLabel: 'カバー曲',
      color: '#fb7185',
      countText: `${relSongStats.coverIncluded.length}曲`,
      basisText: `${relSongStats.coverIncluded.length}曲 × ${formatParamNum(p.coverPerSong)}h${coverExclCnt > 0 ? `（Full済${coverExclCnt}曲除）` : ''}`,
      hours: coverHours,
      excludedCount: coverExclCnt
    },
    {
      key: 'lesson',
      label: 'レッスン',
      shortLabel: 'レッスン',
      color: '#84cc16',
      countText: `計${formatParamNum(lessonSessionsTotal)}回`,
      basisText: `月${formatParamNum(p.lessonPerMonth)}回 × ${formatParamNum(p.lessonPerSession)}h × ${monthsDisp}ヶ月`,
      hours: lessonHours
    }
  ];

  activityItems.forEach(it => {
    it.pct = periodTotalHours > 0 ? (it.hours / periodTotalHours) * 100 : 0;
    it.daysEquiv = it.hours / 24;
    it.dailyHM = formatDailyMinutesJa(it.hours, spanDays, true);
    it.dailyShortHM = formatDailyMinutesJa(it.hours, spanDays, false);
    it.barTextColor = getContrastTextForHex(it.color);
  });

  const activityTotalHours = activityItems.reduce((acc, it) => acc + it.hours, 0);
  const activityPct = periodTotalHours > 0 ? (activityTotalHours / periodTotalHours) * 100 : 0;
  const sleepPct = periodTotalHours > 0 ? (sleepHours / periodTotalHours) * 100 : 0;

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
    color: '#4338ca',
    barTextColor: '#ffffff',
    basisText: `${spanDays.toLocaleString()}日 × ${formatParamNum(p.sleepPerDay)}h`,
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
    colorLight: '#e2e8f0',
    colorDark: '#2b2445',
    basisText: `丸${(remainHours / 24).toFixed(1)}日分（食事・移動・休息など）`,
    hours: remainHours,
    pct: remainPct,
    daysEquiv: remainHours / 24,
    dailyHM: formatDailyMinutesJa(remainHours, spanDays, true),
    dailyShortHM: formatDailyMinutesJa(remainHours, spanDays, false)
  };

  return {
    params: { ...p },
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
// シミュレーション設定パネル（操作UI・リアルタイム反映）
// =========================================================================
function toggleWorkloadSimCollapse() {
  workloadSimCollapsed = !workloadSimCollapsed;
  const yVal = wrappedYearValue || selectedYear;
  renderWorkloadSimBarUI(collectWrappedWorkloadData(yVal, wrappedEndMonth));
}

function toggleWorkloadSongDetail() {
  workloadShowSongDetail = !workloadShowSongDetail;
  const yVal = wrappedYearValue || selectedYear;
  renderWorkloadSimBarUI(collectWrappedWorkloadData(yVal, wrappedEndMonth));
}

function setWorkloadDayBasis(mode) {
  workloadSimParams.dayBasis = mode === 'elapsed' ? 'elapsed' : 'full_year';
  saveWorkloadSimParams();
  renderWrappedCanvas();
}

function resetWorkloadParams() {
  workloadSimParams = { ...WORKLOAD_DEFAULT_PARAMS };
  saveWorkloadSimParams();
  renderWrappedCanvas();
  if (typeof showToast === 'function') showToast('想定時間をデフォルト値に戻しました');
}

function onWorkloadParamInput(paramKey, rawVal) {
  if (!(paramKey in WORKLOAD_DEFAULT_PARAMS) || paramKey === 'dayBasis') return;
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

  let songDetailDrawerHtml = '';
  if (workloadShowSongDetail) {
    const renderSongList = (arr, emptyMsg, extraNoteFn = null) => arr.length
      ? arr.map(s => {
          const note = typeof extraNoteFn === 'function' ? extraNoteFn(s) : '';
          return `<span class="wl-song-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold" title="収録: ${escapeHtml(s.releasesStr)}${s.composersStr ? ` / Music: ${escapeHtml(s.composersStr)}` : ''}"><span>${escapeHtml(s.title)}</span>${note}</span>`;
        }).join('')
      : `<span class="text-[10.5px] text-slate-400">${emptyMsg}</span>`;

    songDetailDrawerHtml = `
      <div class="wl-song-drawer mt-2 p-2.5 rounded-lg space-y-1.5 text-[11px]">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-bold text-fuchsia-600 shrink-0">● オリジナル曲 対象 (${rs.origIncluded.length}曲・アルバム優先):</span>
          <div class="flex flex-wrap gap-1">${renderSongList(rs.origIncluded, '該当なし', s => s.hasFullVideo ? '<span class="text-[9.5px] font-bold text-sky-600">[Full側から重複除外]</span>' : '')}</div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-bold text-rose-500 shrink-0">● カバー曲 対象 (${rs.coverIncluded.length}曲・アルバム新録):</span>
          <div class="flex flex-wrap gap-1">${renderSongList(rs.coverIncluded, '該当なし')}</div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
          <span class="font-bold text-slate-500 shrink-0">カバー曲 Full動画投稿済のため除外 (${rs.coverExcludedFull.length}曲・Full動画側で計上):</span>
          <div class="flex flex-wrap gap-1">${renderSongList(rs.coverExcludedFull, '除外曲なし')}</div>
        </div>
      </div>
    `;
  }

  const simDot = col => `<span class="inline-block w-2.5 h-2.5 rounded-[2px] shrink-0" style="background-color:${col};"></span>`;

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
        <button type="button" onclick="toggleWorkloadSongDetail()" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">
          リリース曲の判定内訳 (オリ${rs.origIncluded.length}・カバー${rs.coverIncluded.length}) ${workloadShowSongDetail ? '▴' : '▾'}
        </button>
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
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#f97316')}<span>Live (Guest)</span></span>
            <span id="wlSimRes-live_guest" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.live_guest.hours)}h (${byKey.live_guest.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.liveGuestCount}回 × 1回</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="5" min="0" max="999" value="${formatParamNum(p.liveGuestPerEvent)}" oninput="onWorkloadParamInput('liveGuestPerEvent', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#eab308')}<span>リリイベ</span></span>
            <span id="wlSimRes-relevent" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.relevent.hours)}h (${byKey.relevent.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.relEventCount}回 × 1回</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="2" min="0" max="999" value="${formatParamNum(p.relEventPerEvent)}" oninput="onWorkloadParamInput('relEventPerEvent', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#22d3ee')}<span>特典会</span></span>
            <span id="wlSimRes-tokuten" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.tokuten.hours)}h (${byKey.tokuten.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.tokutenCount}回 × 1回</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="1" min="0" max="999" value="${formatParamNum(p.tokutenPerEvent)}" oninput="onWorkloadParamInput('tokutenPerEvent', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#4338ca')}<span>睡眠</span></span>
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
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#10b981')}<span>Short動画</span></span>
            <span id="wlSimRes-short" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.short.hours)}h (${byKey.short.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.shortCount}本 × 1本</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="0.5" min="0" max="999" value="${formatParamNum(p.shortPerVideo)}" oninput="onWorkloadParamInput('shortPerVideo', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#d946ef')}<span>オリジナル曲</span></span>
            <span id="wlSimRes-orig" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.orig.hours)}h (${byKey.orig.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500 truncate" title="リリース収録オリジナル曲（アルバム優先で計上・重複Full動画はFull側から除外）">${rs.origIncluded.length}曲<span class="text-slate-400">(アルバム優先)</span></span>
            <label class="inline-flex items-center gap-1 shrink-0"><input type="number" step="5" min="0" max="999" value="${formatParamNum(p.origPerSong)}" oninput="onWorkloadParamInput('origPerSong', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#fb7185')}<span>カバー曲</span></span>
            <span id="wlSimRes-cover" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.cover.hours)}h (${byKey.cover.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500 truncate" title="リリース収録カバー曲（Full動画投稿済 ${rs.coverExcludedFull.length}曲を除外）">${rs.coverIncluded.length}曲<span class="text-slate-400">(Full済${rs.coverExcludedFull.length}除)</span></span>
            <label class="inline-flex items-center gap-1 shrink-0"><input type="number" step="2" min="0" max="999" value="${formatParamNum(p.coverPerSong)}" oninput="onWorkloadParamInput('coverPerSong', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card col-span-2">
          <div class="flex items-center justify-between gap-1">
            <span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[11px]">${simDot('#84cc16')}<span>レッスン（${d.monthsDisp}ヶ月換算）</span></span>
            <span id="wlSimRes-lesson" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.lesson.hours)}h (${byKey.lesson.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <label class="inline-flex items-center gap-1"><span class="text-[10px] text-slate-500">月あたり</span><input type="number" step="0.5" min="0" max="99" value="${formatParamNum(p.lessonPerMonth)}" oninput="onWorkloadParamInput('lessonPerMonth', this.value)" class="wl-sim-input" style="width:48px;" /><span class="text-[10px] font-bold text-slate-600">回</span></label>
            <label class="inline-flex items-center gap-1"><span class="text-[10px] text-slate-500">× 1回</span><input type="number" step="0.5" min="0" max="99" value="${formatParamNum(p.lessonPerSession)}" oninput="onWorkloadParamInput('lessonPerSession', this.value)" class="wl-sim-input" style="width:48px;" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>
      </div>
    `}
    ${songDetailDrawerHtml}
  `;
}

// =========================================================================
// Canvas インフォグラフィック描画（高コントラスト配色・引き出し線・12行年間バー・大文字テーブル）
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
      calloutBg: '#19152e',
      rowTrackBg: '#18142b'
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

function getWorkloadItemBarTextColor(item, th) {
  if (item.key === 'remain') {
    return th.isDark ? '#e2e8f0' : '#1e293b';
  }
  return item.barTextColor || getContrastTextForHex(item.color);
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
    ctx.font = `700 ${compact ? 10.5 : 11.5}px ${fontFam}`;
    badgeW = ctx.measureText(badgeText).width + 14;
    const bh = compact ? 20 : 22;
    const bx = x + w - badgeW;
    fillStrokeCard(ctx, bx, y - 1, badgeW, bh, 3, th.badgeBg, null, 0);
    ctx.fillStyle = th.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + badgeW / 2, y - 1 + bh / 2 + 0.5);
  }
  ctx.fillStyle = th.ink1;
  ctx.font = `700 ${compact ? 14 : 16}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fitCanvasText(ctx, title, Math.max(80, w - badgeW - 10)), x, y);
}

// -------------------------------------------------------------------------
// セクション①：1日（24時間）換算 タイムスケジュール（引き出し線コールアウト付き）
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

  // 各セグメントのX座標と幅を先に計算し、バー内表示 vs 引き出し線コールアウトを判定
  const minInsideW = compact ? 60 : 72;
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

  const pillFontPx = compact ? 10 : 11;
  const pillH = compact ? 19 : 21;
  ctx.font = `700 ${pillFontPx}px ${fontFam}`;

  const prepareCalloutTiers = (list, maxTiers) => {
    if (!list.length) return [];
    const tiers = Array.from({ length: maxTiers }, () => []);
    list.forEach((g, idx) => {
      const txt = `${g.seg.shortLabel} ${g.seg.dailyShortHM} (${g.seg.pct.toFixed(1)}%)`;
      const boxW = Math.min(w * 0.48, 17 + ctx.measureText(txt).width + 10);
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
    nonEmpty.forEach(tierBoxes => relaxHorizontalBoxes(tierBoxes, x, x + w, 6));
    return nonEmpty;
  };

  const upperTiers = prepareCalloutTiers(upperCallouts, upperCallouts.length >= 3 ? 2 : 1);
  const lowerTiers = prepareCalloutTiers(lowerCallouts, lowerCallouts.length >= 3 ? 2 : 1);

  const barH = compact ? 36 : 44;
  const topReserve = upperTiers.length === 2 ? (compact ? 54 : 62) : (upperTiers.length === 1 ? (compact ? 32 : 38) : (compact ? 10 : 14));
  const barY = y + (compact ? 24 : 28) + topReserve;

  // 1. メイン24時間バー本体を描画
  ctx.save();
  drawRoundedRectPath(ctx, x, barY, w, barH, 5);
  ctx.fillStyle = th.rowTrackBg;
  ctx.fill();
  ctx.clip();

  segGeoms.forEach((g, idx) => {
    const col = getWorkloadItemDrawColor(g.seg, th);
    ctx.fillStyle = col;
    ctx.fillRect(g.sx, barY, g.segW, barH);

    if (idx > 0) {
      ctx.fillStyle = th.pageBg;
      ctx.fillRect(g.sx, barY, 1.3, barH);
    }

    if (g.showInside) {
      ctx.fillStyle = getWorkloadItemBarTextColor(g.seg, th);
      ctx.font = `700 ${compact ? 11 : 12.5}px ${fontFam}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fullTxt = g.segW >= (compact ? 135 : 160)
        ? `${g.seg.shortLabel} ${g.seg.dailyShortHM} (${g.seg.pct.toFixed(1)}%)`
        : `${g.seg.shortLabel} ${g.seg.dailyShortHM}`;
      ctx.fillText(fitCanvasText(ctx, fullTxt, g.segW - 8), g.sx + g.segW / 2, barY + barH / 2 + 0.5);
    }
  });
  ctx.restore();

  // 24h超過時は24時間境界ラインを表示
  if (d.isOverflow && denomHours > 0) {
    const mark24X = Math.round(x + (d.periodTotalHours / denomHours) * w) + 0.5;
    ctx.save();
    ctx.strokeStyle = th.isDark ? '#fbbf24' : '#dc2626';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(mark24X, barY - 4);
    ctx.lineTo(mark24X, barY + barH + 12);
    ctx.stroke();
    ctx.restore();
  }

  // 2. 時間目盛り（0h〜24h）
  const axisY = barY + barH + 5;
  ctx.fillStyle = th.ink2;
  ctx.font = `700 ${compact ? 10 : 11}px ${fontFam}`;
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

  // 3. 引き出し線（コールアウト）＆凡例ピル描画
  const drawCalloutPillAndLine = (box, pillY, isUpper) => {
    const col = getWorkloadItemDrawColor(box.seg, th);
    const anchorY = isUpper ? (barY + 3) : (barY + barH - 3);
    const stemY = isUpper ? (barY - 6) : (axisY + (compact ? 14 : 16));
    const pillEdgeY = isUpper ? (pillY + box.h) : pillY;
    const targetX = Math.max(box.x + 10, Math.min(box.x + box.w - 10, box.anchorX));

    // 引き出し線（バー起点→折れ点→ピル接続点）
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(box.anchorX, anchorY);
    ctx.lineTo(box.anchorX, stemY);
    ctx.lineTo(targetX, pillEdgeY);
    ctx.stroke();

    // 起点ドット
    ctx.beginPath();
    ctx.arc(box.anchorX, anchorY, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = col;
    ctx.stroke();

    // コールアウトピル
    fillStrokeCard(ctx, box.x, pillY, box.w, box.h, 4, th.calloutBg, col, 1.3);
    fillStrokeCard(ctx, box.x + 5, pillY + (box.h - 8) / 2, 8, 8, 2, col, null, 0);
    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${pillFontPx}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitCanvasText(ctx, box.text, box.w - 20), box.x + 16, pillY + box.h / 2 + 0.5);
    ctx.restore();
  };

  // 上側コールアウト（tier 0 がバーに近い段、tier 1 がその上の段）
  upperTiers.forEach((tierBoxes, tIdx) => {
    const distFromBar = (tIdx + 1) * (pillH + (compact ? 4 : 5)) + (compact ? 6 : 8);
    const pillY = barY - distFromBar;
    tierBoxes.forEach(box => drawCalloutPillAndLine(box, pillY, true));
  });

  // 下側コールアウト（時間目盛りの下）
  lowerTiers.forEach((tierBoxes, tIdx) => {
    const pillY = axisY + (compact ? 17 : 20) + tIdx * (pillH + (compact ? 4 : 5));
    if (pillY + pillH <= y + h + 4) {
      tierBoxes.forEach(box => drawCalloutPillAndLine(box, pillY, false));
    }
  });
}

// -------------------------------------------------------------------------
// セクション②：1年間（12行横バー）換算チャート（各バー内に項目名＋日数を直接表示）
// -------------------------------------------------------------------------
function drawWorkload12MonthBarsSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const rowCapDays = d.spanDays / 12;
  const rowCapLabel = Math.abs(rowCapDays - Math.round(rowCapDays)) < 0.08
    ? `${Math.round(rowCapDays)}日`
    : `${rowCapDays.toFixed(1)}日`;

  const secTitle = d.spanDays >= 350 && d.spanDays <= 366
    ? `1年間（12ヶ月換算バー）時間配分（1行＝約${rowCapLabel}・丸24時間換算）`
    : `期間（${d.spanDays.toLocaleString()}日＝12分割バー）時間配分（1行＝約${rowCapLabel}）`;
  const secBadge = d.isOverflow
    ? `活動 丸${d.activityDaysEquiv.toFixed(1)}日分（+${d.overDaysEquiv.toFixed(1)}日超過）`
    : `活動 丸${d.activityDaysEquiv.toFixed(1)}日 / 睡眠 ${d.sleepItem.daysEquiv.toFixed(1)}日 / 残り ${d.remainItem.daysEquiv.toFixed(1)}日`;

  drawWorkloadSectionTitle(ctx, x, y, w, secTitle, secBadge, th, compact);

  const sourceItems = [
    ...d.activityItems.filter(it => it.hours > 0),
    ...(d.sleepItem.hours > 0 ? [d.sleepItem] : []),
    ...(!d.isOverflow && d.remainItem.hours > 0 ? [d.remainItem] : [])
  ];

  // 12行（1ヶ月目〜12ヶ月目）に先頭から順番に日数を流し込む
  const queue = sourceItems.map(it => ({
    item: it,
    remDays: it.daysEquiv,
    totalDays: it.daysEquiv
  }));

  const rowsData = [];
  let qIdx = 0;
  const primaryRowByKey = {}; // 各項目が最も広く表示される代表行を記録

  for (let r = 0; r < 12; r++) {
    let remCap = rowCapDays;
    const rowSegs = [];
    while (remCap > 1e-5 && qIdx < queue.length) {
      const cur = queue[qIdx];
      const take = Math.min(remCap, cur.remDays);
      if (take > 1e-5) {
        rowSegs.push({
          item: cur.item,
          days: take,
          totalDays: cur.totalDays,
          rowIdx: r
        });
        const prevBest = primaryRowByKey[cur.item.key];
        if (!prevBest || take > prevBest.days) {
          primaryRowByKey[cur.item.key] = { rowIdx: r, days: take };
        }
      }
      cur.remDays -= take;
      remCap -= take;
      if (cur.remDays <= 1e-5) qIdx += 1;
    }
    rowsData.push(rowSegs);
  }

  const labelColW = compact ? 54 : 64;
  const barX = x + labelColW;
  const barW = w - labelColW;
  const topY = y + (compact ? 26 : 34);
  const overflowNoteH = d.isOverflow ? (compact ? 20 : 24) : 0;
  const availBarsH = h - (topY - y) - overflowNoteH - 2;
  const rowGap = compact ? 4.5 : 8.5;
  const barH = Math.max(compact ? 17 : 26, Math.floor((availBarsH - rowGap * 11) / 12));

  rowsData.forEach((rowSegs, rIdx) => {
    const ry = Math.round(topY + rIdx * (barH + rowGap));

    // 左ラベル（1ヶ月目〜12ヶ月目）
    ctx.fillStyle = th.ink2;
    ctx.font = `700 ${compact ? 10 : 11.5}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${rIdx + 1}ヶ月目`, x, ry + barH / 2 + 0.5);

    // バー背景＆クリップ描画
    ctx.save();
    drawRoundedRectPath(ctx, barX, ry, barW, barH, compact ? 3.5 : 4.5);
    ctx.fillStyle = th.rowTrackBg;
    ctx.fill();
    ctx.clip();

    const tinyCalloutsInRow = [];
    let sx = barX;
    rowSegs.forEach((seg, sIdx) => {
      const sw = (sIdx === rowSegs.length - 1 && Math.abs((sx + (seg.days / Math.max(0.01, rowCapDays)) * barW) - (barX + barW)) < 3)
        ? Math.max(0, barX + barW - sx)
        : Math.max(0, (seg.days / Math.max(0.01, rowCapDays)) * barW);
      if (sw <= 0.2) return;

      const col = getWorkloadItemDrawColor(seg.item, th);
      ctx.fillStyle = col;
      ctx.fillRect(sx, ry, sw, barH);

      if (sIdx > 0) {
        ctx.fillStyle = th.pageBg;
        ctx.fillRect(sx, ry, 1.4, barH);
      }

      const isPrimary = primaryRowByKey[seg.item.key] && primaryRowByKey[seg.item.key].rowIdx === rIdx;
      const spansMultiRows = seg.totalDays > seg.days + 0.15;

      // バー内部への項目名＋日数描画
      if (sw >= (compact ? 46 : 54)) {
        ctx.fillStyle = getWorkloadItemBarTextColor(seg.item, th);
        const fontPx = sw >= (compact ? 80 : 96) ? (compact ? 10.5 : 12.5) : (compact ? 9.5 : 11);
        ctx.font = `700 ${fontPx}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        let lbl = `${seg.item.shortLabel} ${seg.days.toFixed(1)}日`;
        if (isPrimary && spansMultiRows && sw >= (compact ? 150 : 185)) {
          lbl = `${seg.item.shortLabel} ${seg.days.toFixed(1)}日（計${seg.totalDays.toFixed(1)}日）`;
        }
        ctx.fillText(fitCanvasText(ctx, lbl, sw - 6), sx + sw / 2, ry + barH / 2 + 0.5);
      } else if (isPrimary) {
        // 単独で幅が54px未満の小規模項目はバー上縁にミニピルを重ねて必ず読めるようにする
        tinyCalloutsInRow.push({
          seg,
          anchorX: sx + sw / 2
        });
      }

      sx += sw;
    });
    ctx.restore();

    // 枠線（残り領域も含め輪郭をくっきり表示）
    drawRoundedRectPath(ctx, barX, ry, barW, barH, compact ? 3.5 : 4.5);
    ctx.strokeStyle = th.divider;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // 幅が狭い単独項目のミニラベルピル描画（同一行内の重なり防止付き）
    if (tinyCalloutsInRow.length > 0) {
      const mFont = compact ? 9 : 10;
      ctx.font = `700 ${mFont}px ${fontFam}`;
      const boxes = tinyCalloutsInRow.map(tc => {
        const txt = `${tc.seg.item.shortLabel} ${tc.seg.totalDays.toFixed(1)}日`;
        const bw = 13 + ctx.measureText(txt).width + 8;
        return {
          ...tc,
          text: txt,
          w: bw,
          h: compact ? 15 : 17,
          x: tc.anchorX - bw / 2
        };
      });
      relaxHorizontalBoxes(boxes, barX + 2, barX + barW - 2, 4);
      boxes.forEach(b => {
        const col = getWorkloadItemDrawColor(b.seg.item, th);
        const py = ry + (barH - b.h) / 2;
        fillStrokeCard(ctx, b.x, py, b.w, b.h, 3, th.calloutBg, col, 1.3);
        fillStrokeCard(ctx, b.x + 4, py + (b.h - 6) / 2, 6, 6, 1.5, col, null, 0);
        ctx.fillStyle = th.ink1;
        ctx.font = `700 ${mFont}px ${fontFam}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.text, b.x + 13, py + b.h / 2 + 0.5);
      });
    }
  });

  // 24h超過時の年間オーバー日数表示
  if (d.isOverflow) {
    const overY = Math.round(topY + 12 * (barH + rowGap)) + 1;
    ctx.fillStyle = th.isDark ? '#fda4af' : '#dc2626';
    ctx.font = `700 ${compact ? 10.5 : 12}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(`⚡ 12ヶ月（${d.spanDays}日）枠を +${d.overDaysEquiv.toFixed(1)}日分（+${formatWorkloadHoursVal(d.overHours)}h）オーバー！`, x + w, overY);
  }
}

// -------------------------------------------------------------------------
// セクション③：項目別 作業時間・割合・1日換算 明細テーブル（右詰めコンパクト＆大文字）
// -------------------------------------------------------------------------
function drawWorkloadBreakdownTableSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const hdrBadge = `基準：${d.spanDays.toLocaleString()}日（${d.periodTotalHours.toLocaleString()}h）`;
  drawWorkloadSectionTitle(ctx, x, y, w, '項目別 作業時間・割合・1日換算 明細', hdrBadge, th, compact);

  const tblTop = y + (compact ? 25 : 32);
  const hdrRowH = compact ? 23 : 29;
  const noteAreaH = compact ? 24 : 34;
  const totalRowsCount = d.activityItems.length + 3; // 10活動項目 + 活動合計 + 睡眠 + 残り/超過
  const availRowsH = h - (tblTop - y) - hdrRowH - noteAreaH;
  const rowH = Math.max(compact ? 27 : 44, Math.floor(availRowsH / totalRowsCount));

  // 余白を詰めて視線移動を短くしたカラム座標
  const colItemX = x + 6;
  const colBasisX = x + Math.round(w * (compact ? 0.25 : 0.26));
  const colHoursRight = x + Math.round(w * (compact ? 0.72 : 0.72));
  const colPctRight = x + Math.round(w * (compact ? 0.84 : 0.84));
  const colDailyRight = x + w - 6;

  // テーブルヘッダー
  fillStrokeCard(ctx, x, tblTop, w, hdrRowH, 3, th.badgeBg, null, 0);
  ctx.fillStyle = th.badgeText;
  ctx.font = `700 ${compact ? 11 : 12.5}px ${fontFam}`;
  ctx.textBaseline = 'middle';
  const hdrMidY = tblTop + hdrRowH / 2 + 0.5;
  ctx.textAlign = 'left';
  ctx.fillText('項目', colItemX + 4, hdrMidY);
  ctx.fillText('回数・算出根拠', colBasisX, hdrMidY);
  ctx.textAlign = 'right';
  ctx.fillText('時間', colHoursRight, hdrMidY);
  ctx.fillText('割合', colPctRight, hdrMidY);
  ctx.fillText('1日換算', colDailyRight, hdrMidY);

  let curY = tblTop + hdrRowH;
  const maxItemHours = Math.max(1, ...d.activityItems.map(it => it.hours), d.sleepItem.hours, d.remainItem.hours);

  const itemFontPx = compact ? 12.3 : 14.8;
  const basisFontPx = compact ? 11 : 12.6;
  const numFontPx = compact ? 12.5 : 15;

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
      const dotSz = compact ? 10 : 12;
      fillStrokeCard(ctx, colItemX + 2, midY - dotSz / 2, dotSz, dotSz, 3, rowCfg.dotColor, rowCfg.dotBorder || null, rowCfg.dotBorder ? 1 : 0);
    }

    ctx.fillStyle = rowCfg.titleColor || th.ink1;
    ctx.font = `${isBoldRow ? '800' : '700'} ${itemFontPx}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelStartX = rowCfg.dotColor ? (colItemX + (compact ? 17 : 20)) : (colItemX + 4);
    ctx.fillText(fitCanvasText(ctx, rowCfg.label, colBasisX - labelStartX - 8), labelStartX, midY);

    ctx.fillStyle = rowCfg.basisColor || th.ink2;
    ctx.font = `600 ${basisFontPx}px ${fontFam}`;
    const barReserveW = compact ? 72 : 88;
    const maxBasisW = (colHoursRight - barReserveW - 8) - colBasisX;
    ctx.fillText(fitCanvasText(ctx, rowCfg.basisText || '', Math.max(60, maxBasisW)), colBasisX, midY);

    // 時間 ＋ ミニ横バー
    ctx.fillStyle = rowCfg.valColor || th.ink1;
    ctx.font = `700 ${numFontPx}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${formatWorkloadHoursVal(rowCfg.hours)}h`, colHoursRight, rowCfg.barColor ? (midY - (compact ? 3.5 : 5)) : midY);

    if (rowCfg.barColor && rowCfg.hours > 0) {
      const barMaxW = compact ? 64 : 78;
      const bw = Math.max(3, Math.min(barMaxW, Math.round((rowCfg.hours / maxItemHours) * barMaxW)));
      const bx = colHoursRight - barMaxW;
      const by = midY + (compact ? 6.5 : 8.5);
      ctx.fillStyle = th.isDark ? '#261f40' : '#e2e8f0';
      ctx.fillRect(bx, by, barMaxW, 4);
      ctx.fillStyle = rowCfg.barColor;
      ctx.fillRect(colHoursRight - bw, by, bw, 4);
    }

    // 割合 (%)
    ctx.fillStyle = rowCfg.pctColor || th.ink1;
    ctx.font = `700 ${itemFontPx}px ${fontFam}`;
    ctx.fillText(rowCfg.pctText, colPctRight, midY);

    // 1日換算
    ctx.fillStyle = rowCfg.dailyColor || th.ink1;
    ctx.font = `700 ${itemFontPx}px ${fontFam}`;
    ctx.fillText(rowCfg.dailyText, colDailyRight, midY);

    curY += rowH;
  };

  // 1. 活動10項目
  d.activityItems.forEach(it => {
    const c = getWorkloadItemDrawColor(it, th);
    drawRow({
      dotColor: c,
      barColor: c,
      label: it.label,
      basisText: it.basisText,
      hours: it.hours,
      pctText: `${it.pct.toFixed(1)}%`,
      dailyText: it.dailyHM
    });
  });

  // 2. 活動・制作 合計（小計ハイライト行）
  const actSubBg = th.isDark ? 'rgba(168, 85, 247, 0.20)' : '#f3e8ff';
  const actSubCol = th.isDark ? '#f3e8ff' : '#581c87';
  drawRow({
    dotColor: null,
    barColor: null,
    label: '活動・制作 合計（睡眠除く）',
    basisText: d.awakePerDay > 0 ? `活動可能枠（1日${formatParamNum(d.awakePerDay)}h）の ${d.awakeActivityPct.toFixed(1)}%` : '全10項目の合計作業時間',
    hours: d.activityTotalHours,
    pctText: `${d.activityPct.toFixed(1)}%`,
    dailyText: d.activityDailyHM,
    titleColor: actSubCol,
    basisColor: actSubCol,
    valColor: actSubCol,
    pctColor: actSubCol,
    dailyColor: actSubCol
  }, actSubBg, true);

  // 3. 睡眠
  const sleepCol = getWorkloadItemDrawColor(d.sleepItem, th);
  drawRow({
    dotColor: sleepCol,
    barColor: sleepCol,
    label: d.sleepItem.label,
    basisText: d.sleepItem.basisText,
    hours: d.sleepItem.hours,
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
      basisText: d.remainItem.basisText,
      hours: d.remainItem.hours,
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
      basisText: `活動＋睡眠 計 ${d.usedPct.toFixed(1)}%（並行作業）`,
      hours: d.overHours,
      pctText: `+${d.overPct.toFixed(1)}%`,
      dailyText: `+${d.overDailyHM}`,
      titleColor: overCol,
      basisColor: overCol,
      valColor: overCol,
      pctColor: overCol,
      dailyColor: overCol
    }, overBg, true);
  }

  // 下部注記
  const noteY = curY + (compact ? 6 : 9);
  ctx.fillStyle = th.mutedInk;
  ctx.font = `600 ${compact ? 9.5 : 11}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const noteText = '※配信は実測時間、他は設定時間に基づく試算値。オリジナル曲はアルバム収録を優先計上（重複Full動画はFull側から除外）、カバー新録曲はFull投稿済を除外。';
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
      color: th.isDark ? '#818cf8' : '#4338ca',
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
          color: th.isDark ? '#2dd4bf' : '#0d9488',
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
    // 左ビジュアル54% ／ 右明細テーブル46%（表の横幅を右に詰めて大文字で読みやすく配置）
    const leftW = Math.round((contentW - colPad * 2) * 0.54);
    const divX = Math.round(pad + leftW + colPad) + 0.5;
    const rightX = divX + colPad;
    const rightW = W - pad - rightX;

    const topLeftH = 262;
    const rowPad = 15;
    const midLeftY = Math.round(gridTop + topLeftH + rowPad) + 0.5;
    const botLeftY = midLeftY + rowPad;
    const botLeftH = footDivY - 10 - botLeftY;

    drawWorkload24hScheduleSection(ctx, pad, gridTop, leftW, topLeftH, d, th, false);
    drawWorkload12MonthBarsSection(ctx, pad, botLeftY, leftW, botLeftH, d, th, false);
    drawWorkloadBreakdownTableSection(ctx, rightX, gridTop, rightW, availH, d, th, false);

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
    const sec1H = 212;
    const padY = 10;
    const divY1 = Math.round(gridTop + sec1H + padY) + 0.5;
    const sec2Y = divY1 + padY;
    const sec2H = 330;
    const divY2 = Math.round(sec2Y + sec2H + padY) + 0.5;
    const sec3Y = divY2 + padY;
    const sec3H = footDivY - 8 - sec3Y;

    drawWorkload24hScheduleSection(ctx, pad, gridTop, contentW, sec1H, d, th, true);
    drawWorkload12MonthBarsSection(ctx, pad, sec2Y, contentW, sec2H, d, th, true);
    drawWorkloadBreakdownTableSection(ctx, pad, sec3Y, contentW, sec3H, d, th, true);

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
