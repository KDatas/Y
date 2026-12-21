// =========================================================================
// 18.5 Result 追加ページ：作業量・時間換算（1年間 ＆ 1日24時間換算インフォグラフィック）
// =========================================================================
const WORKLOAD_STORAGE_KEY = 'yukimi_workload_sim_params_v1';

const WORKLOAD_DEFAULT_PARAMS = {
  sleepPerDay: 10,
  fullPerVideo: 20,
  shortPerVideo: 5,
  livePerEvent: 120,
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
      } else {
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

function collectWorkloadReleaseSongStats(releasesInPeriod) {
  const fullVideoKeyMap = new Map();
  (appData.fullVideos || []).forEach(v => {
    if (!v || isFullVideoExcluded(v)) return;
    const k = normalizeSongCrossKey(v.title);
    if (k && !fullVideoKeyMap.has(k)) {
      fullVideoKeyMap.set(k, cleanSingleLineField(v.title));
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
          hasFullVideo: fullVideoKeyMap.has(k),
          matchedFullTitle: fullVideoKeyMap.get(k) || ''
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

  const origIncluded = [];
  const origExcludedFull = [];
  const coverIncluded = [];
  const coverExcludedFull = [];

  trackGroupMap.forEach(entry => {
    const rec = {
      title: entry.title,
      composersStr: Array.from(entry.composers).join(', '),
      releasesStr: Array.from(entry.releaseTitles).join(' / '),
      matchedFullTitle: entry.matchedFullTitle
    };
    if (entry.isOriginal) {
      if (entry.hasFullVideo) origExcludedFull.push(rec);
      else origIncluded.push(rec);
    } else {
      if (entry.hasFullVideo) coverExcludedFull.push(rec);
      else coverIncluded.push(rec);
    }
  });

  return {
    totalUniqueReleaseTracks: trackGroupMap.size,
    origIncluded,
    origExcludedFull,
    coverIncluded,
    coverExcludedFull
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

  const fulls = filterFn(appData.fullVideos).filter(v => !isFullVideoExcluded(v));
  const shorts = filterFn(appData.shortVideos).filter(v => !v.isExcluded);

  const eventsInPeriod = filterFn(appData.events).filter(e => !e.isExcluded);
  const tokutenEvents = eventsInPeriod.filter(e => isTokutenkaiEvent(e));
  const liveEvents = eventsInPeriod.filter(e => !isTokutenkaiEvent(e));

  const releasesInPeriod = filterFn(appData.releases).filter(r => !r.isExcluded);
  const relSongStats = collectWorkloadReleaseSongStats(releasesInPeriod);

  const periodTotalHours = spanDays * 24;

  const fullHours = fulls.length * p.fullPerVideo;
  const shortHours = shorts.length * p.shortPerVideo;
  const liveHours = liveEvents.length * p.livePerEvent;
  const tokutenHours = tokutenEvents.length * p.tokutenPerEvent;
  const origHours = relSongStats.origIncluded.length * p.origPerSong;
  const coverHours = relSongStats.coverIncluded.length * p.coverPerSong;
  const lessonSessionsTotal = Math.round(p.lessonPerMonth * monthsCount * 10) / 10;
  const lessonHours = p.lessonPerMonth * p.lessonPerSession * monthsCount;
  const sleepHours = spanDays * p.sleepPerDay;

  const origExclCnt = relSongStats.origExcludedFull.length;
  const coverExclCnt = relSongStats.coverExcludedFull.length;
  const monthsDisp = Number.isInteger(Math.round(monthsCount * 10) / 10)
    ? String(Math.round(monthsCount))
    : monthsCount.toFixed(1);

  const activityItems = [
    {
      key: 'stream',
      label: '配信',
      shortLabel: '配信',
      colorLight: '#9333ea',
      colorDark: '#a855f7',
      countText: `${validStreams.length.toLocaleString()}回`,
      basisText: `実測（配信 ${validStreams.length.toLocaleString()}回）`,
      hours: streamHours
    },
    {
      key: 'live',
      label: 'Live・イベント',
      shortLabel: 'Live',
      colorLight: '#e11d48',
      colorDark: '#fb7185',
      countText: `${liveEvents.length}回`,
      basisText: `${liveEvents.length}回 × ${formatParamNum(p.livePerEvent)}h`,
      hours: liveHours
    },
    {
      key: 'tokuten',
      label: '特典会',
      shortLabel: '特典会',
      colorLight: '#0ea5e9',
      colorDark: '#38bdf8',
      countText: `${tokutenEvents.length}回`,
      basisText: `${tokutenEvents.length}回 × ${formatParamNum(p.tokutenPerEvent)}h`,
      hours: tokutenHours
    },
    {
      key: 'full',
      label: 'Full動画',
      shortLabel: 'Full',
      colorLight: '#7c3aed',
      colorDark: '#c084fc',
      countText: `${fulls.length}本`,
      basisText: `${fulls.length}本 × ${formatParamNum(p.fullPerVideo)}h`,
      hours: fullHours
    },
    {
      key: 'short',
      label: 'Short動画',
      shortLabel: 'Short',
      colorLight: '#2563eb',
      colorDark: '#60a5fa',
      countText: `${shorts.length}本`,
      basisText: `${shorts.length}本 × ${formatParamNum(p.shortPerVideo)}h`,
      hours: shortHours
    },
    {
      key: 'orig',
      label: 'オリジナル曲（新録）',
      shortLabel: 'オリ曲',
      colorLight: '#c026d3',
      colorDark: '#e879f9',
      countText: `${relSongStats.origIncluded.length}曲`,
      basisText: `${relSongStats.origIncluded.length}曲 × ${formatParamNum(p.origPerSong)}h${origExclCnt > 0 ? `（Full済${origExclCnt}曲除外）` : ''}`,
      hours: origHours,
      excludedCount: origExclCnt
    },
    {
      key: 'cover',
      label: 'カバー曲（新録）',
      shortLabel: 'カバー曲',
      colorLight: '#ec4899',
      colorDark: '#f472b6',
      countText: `${relSongStats.coverIncluded.length}曲`,
      basisText: `${relSongStats.coverIncluded.length}曲 × ${formatParamNum(p.coverPerSong)}h${coverExclCnt > 0 ? `（Full済${coverExclCnt}曲除外）` : ''}`,
      hours: coverHours,
      excludedCount: coverExclCnt
    },
    {
      key: 'lesson',
      label: 'レッスン',
      shortLabel: 'レッスン',
      colorLight: '#10b981',
      colorDark: '#34d399',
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
    colorLight: '#6366f1',
    colorDark: '#818cf8',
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
    colorLight: '#cbd5e1',
    colorDark: '#332b4f',
    textColorLight: '#64748b',
    textColorDark: '#94a3b8',
    basisText: '100% − (活動＋睡眠)',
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
    fullCount: fulls.length,
    shortCount: shorts.length,
    liveCount: liveEvents.length,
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
  ['full', 'short', 'live', 'tokuten', 'orig', 'cover', 'lesson'].forEach(k => {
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
  const totalExcl = rs.origExcludedFull.length + rs.coverExcludedFull.length;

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
    const renderSongList = (arr, emptyMsg, badgeHtml = '') => arr.length
      ? arr.map(s => `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-white border border-purple-200/80 text-[10px] font-semibold text-slate-700" title="収録: ${escapeHtml(s.releasesStr)}${s.composersStr ? ` / Music: ${escapeHtml(s.composersStr)}` : ''}">${badgeHtml}<span>${escapeHtml(s.title)}</span></span>`).join('')
      : `<span class="text-[10px] text-slate-400">${emptyMsg}</span>`;

    songDetailDrawerHtml = `
      <div class="mt-2 p-2.5 rounded-lg bg-white/90 border border-purple-200/80 space-y-1.5 text-[10.5px]">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-bold text-fuchsia-700 shrink-0">● オリジナル曲 対象 (${rs.origIncluded.length}曲):</span>
          <div class="flex flex-wrap gap-1">${renderSongList(rs.origIncluded, '該当なし')}</div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="font-bold text-pink-600 shrink-0">● カバー曲 対象 (${rs.coverIncluded.length}曲):</span>
          <div class="flex flex-wrap gap-1">${renderSongList(rs.coverIncluded, '該当なし')}</div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
          <span class="font-bold text-slate-500 shrink-0">Full動画投稿済のため除外 (${totalExcl}曲):</span>
          <div class="flex flex-wrap gap-1">
            ${renderSongList(rs.origExcludedFull, '', '<span class="text-[9px] font-bold text-fuchsia-600">[オリ]</span>')}
            ${renderSongList(rs.coverExcludedFull, totalExcl === 0 ? '除外曲なし' : '', '<span class="text-[9px] font-bold text-pink-600">[カバー]</span>')}
          </div>
        </div>
      </div>
    `;
  }

  wrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" onclick="toggleWorkloadSimCollapse()" class="inline-flex items-center gap-1 font-bold text-slate-800 hover:text-purple-700 cursor-pointer">
          <span class="text-[10px] text-purple-700">${workloadSimCollapsed ? '▶' : '▼'}</span>
          <span>想定作業時間の設定（黄色枠は自由に変更可・PNG画像には写りません）</span>
        </button>
        <span id="wlSimHdrSummary" class="px-2 py-0.5 rounded-[3px] bg-purple-100/80 text-purple-800 font-mono font-bold text-[10.5px]">${escapeHtml(summaryHdrTxt)}</span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 ml-auto">
        ${basisSwitchHtml}
        <button type="button" onclick="toggleWorkloadSongDetail()" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">
          リリース曲の判定内訳 (${rs.origIncluded.length + rs.coverIncluded.length}曲 / Full済除外${totalExcl}曲) ${workloadShowSongDetail ? '▴' : '▾'}
        </button>
        <button type="button" onclick="resetWorkloadParams()" class="px-2.5 py-1 rounded-[3px] border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[10.5px] font-bold text-amber-800 cursor-pointer whitespace-nowrap">初期値に戻す</button>
      </div>
    </div>

    ${workloadSimCollapsed ? '' : `
      <div class="mt-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="font-bold text-purple-700 text-[11px]">● 配信（実測）</span>
            <span class="font-mono text-[10px] text-slate-400">${d.streamCount.toLocaleString()}回</span>
          </div>
          <div class="flex items-center justify-between gap-1 pt-0.5">
            <span class="text-[10px] text-slate-500">実測時間を自動反映</span>
            <span class="font-mono font-bold text-[11px] text-slate-800">${d.streamHours.toFixed(1)}h (${byKey.stream.pct.toFixed(1)}%)</span>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="font-bold text-indigo-600 text-[11px]">● 睡眠</span>
            <span id="wlSimRes-sleep" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(d.sleepItem.hours)}h (${d.sleepItem.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.spanDays}日 × 1日</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="0.5" min="0" max="24" value="${formatParamNum(p.sleepPerDay)}" oninput="onWorkloadParamInput('sleepPerDay', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="font-bold text-violet-700 text-[11px]">● Full動画</span>
            <span id="wlSimRes-full" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.full.hours)}h (${byKey.full.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.fullCount}本 × 1本</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="1" min="0" max="999" value="${formatParamNum(p.fullPerVideo)}" oninput="onWorkloadParamInput('fullPerVideo', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="font-bold text-blue-600 text-[11px]">● Short動画</span>
            <span id="wlSimRes-short" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.short.hours)}h (${byKey.short.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.shortCount}本 × 1本</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="0.5" min="0" max="999" value="${formatParamNum(p.shortPerVideo)}" oninput="onWorkloadParamInput('shortPerVideo', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="font-bold text-rose-600 text-[11px]">● Live（特典会除）</span>
            <span id="wlSimRes-live" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.live.hours)}h (${byKey.live.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.liveCount}回 × 1回</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="5" min="0" max="999" value="${formatParamNum(p.livePerEvent)}" oninput="onWorkloadParamInput('livePerEvent', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="font-bold text-sky-600 text-[11px]">● 特典会</span>
            <span id="wlSimRes-tokuten" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.tokuten.hours)}h (${byKey.tokuten.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500">${d.tokutenCount}回 × 1回</span>
            <label class="inline-flex items-center gap-1"><input type="number" step="1" min="0" max="999" value="${formatParamNum(p.tokutenPerEvent)}" oninput="onWorkloadParamInput('tokutenPerEvent', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="font-bold text-fuchsia-700 text-[11px]">● オリジナル曲</span>
            <span id="wlSimRes-orig" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.orig.hours)}h (${byKey.orig.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500 truncate" title="Musicに雪見を含むリリース曲（Full動画投稿済 ${rs.origExcludedFull.length}曲を除外）">${rs.origIncluded.length}曲<span class="text-slate-400">(Full済${rs.origExcludedFull.length}除外)</span></span>
            <label class="inline-flex items-center gap-1 shrink-0"><input type="number" step="5" min="0" max="999" value="${formatParamNum(p.origPerSong)}" oninput="onWorkloadParamInput('origPerSong', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card">
          <div class="flex items-center justify-between gap-1">
            <span class="font-bold text-pink-600 text-[11px]">● カバー曲</span>
            <span id="wlSimRes-cover" class="font-mono text-[10px] font-bold text-slate-500">計 ${formatWorkloadHoursVal(byKey.cover.hours)}h (${byKey.cover.pct.toFixed(1)}%)</span>
          </div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-500 truncate" title="Musicが雪見以外のリリース曲（Full動画投稿済 ${rs.coverExcludedFull.length}曲を除外）">${rs.coverIncluded.length}曲<span class="text-slate-400">(Full済${rs.coverExcludedFull.length}除外)</span></span>
            <label class="inline-flex items-center gap-1 shrink-0"><input type="number" step="2" min="0" max="999" value="${formatParamNum(p.coverPerSong)}" oninput="onWorkloadParamInput('coverPerSong', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>
          </div>
        </div>

        <div class="wl-sim-card col-span-2 sm:col-span-1 lg:col-span-2">
          <div class="flex items-center justify-between gap-1">
            <span class="font-bold text-emerald-600 text-[11px]">● レッスン（${d.monthsDisp}ヶ月換算）</span>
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
// Canvas インフォグラフィック描画（16:9 横 ＆ 4:5 縦 両対応）
// =========================================================================
function allocateGridCellCounts(segments, totalCells) {
  const positive = segments.filter(s => s.weight > 0);
  if (!positive.length) return [];
  const weightSum = positive.reduce((a, s) => a + s.weight, 0);
  if (weightSum <= 0) return [];

  const raw = positive.map(s => {
    const exact = (s.weight / weightSum) * totalCells;
    const fl = Math.floor(exact);
    return { seg: s, exact, count: fl, rem: exact - fl };
  });

  // 0.35マス以上ある有効項目が0マスに潰れないよう最低1マスを保証
  raw.forEach(r => {
    if (r.count === 0 && r.exact >= 0.35) {
      r.count = 1;
      r.rem = -1;
    }
  });

  let curSum = raw.reduce((a, r) => a + r.count, 0);
  if (curSum < totalCells) {
    const byRemDesc = raw.slice().sort((a, b) => b.rem - a.rem);
    let i = 0;
    while (curSum < totalCells && byRemDesc.length > 0) {
      byRemDesc[i % byRemDesc.length].count += 1;
      curSum += 1;
      i += 1;
    }
  } else if (curSum > totalCells) {
    const byCntDesc = raw.slice().sort((a, b) => b.count - a.count);
    let i = 0;
    while (curSum > totalCells && byCntDesc.length > 0) {
      const target = byCntDesc[i % byCntDesc.length];
      if (target.count > 1) {
        target.count -= 1;
        curSum -= 1;
      }
      i += 1;
      if (i > totalCells * 3) break;
    }
  }

  return raw.filter(r => r.count > 0).map(r => ({ ...r.seg, cells: r.count }));
}

function getWorkloadItemDrawColor(item, th) {
  const raw = th.isDark ? item.colorDark : item.colorLight;
  if (item.key === 'remain') return raw;
  return (!th.isDark && typeof softenColorForLightMode === 'function')
    ? softenColorForLightMode(raw)
    : raw;
}

function drawWorkloadSectionTitle(ctx, x, y, w, title, badgeText, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  let badgeW = 0;
  if (badgeText) {
    ctx.font = `700 ${compact ? 10 : 11}px ${fontFam}`;
    badgeW = ctx.measureText(badgeText).width + 14;
    const bh = compact ? 19 : 21;
    const bx = x + w - badgeW;
    fillStrokeCard(ctx, bx, y - 1, badgeW, bh, 3, th.badgeBg, null, 0);
    ctx.fillStyle = th.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + badgeW / 2, y - 1 + bh / 2 + 0.5);
  }
  ctx.fillStyle = th.ink1;
  ctx.font = `700 ${compact ? 14 : 15.5}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fitCanvasText(ctx, title, Math.max(80, w - badgeW - 10)), x, y);
}

function drawWorkload24hScheduleSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const badgeTxt = d.isOverflow
    ? `計 ${d.usedDailyHM} / 日（+${d.overDailyHM} 超過）`
    : `活動 ${d.activityDailyHM} / 睡眠 ${d.sleepItem.dailyHM} / 残り ${d.remainItem.dailyHM}`;

  drawWorkloadSectionTitle(ctx, x, y, w, '1日（24時間）換算 タイムスケジュール', badgeTxt, th, compact);

  const barY = y + (compact ? 28 : 34);
  const barH = compact ? 34 : 44;
  const segments = [
    ...d.activityItems.filter(it => it.hours > 0),
    ...(d.sleepItem.hours > 0 ? [d.sleepItem] : []),
    ...(!d.isOverflow && d.remainItem.hours > 0 ? [d.remainItem] : [])
  ];

  const denomHours = d.isOverflow ? Math.max(d.periodTotalHours, d.usedTotalHours) : d.periodTotalHours;

  ctx.save();
  drawRoundedRectPath(ctx, x, barY, w, barH, 5);
  ctx.fillStyle = th.isDark ? '#1a152e' : '#f1f5f9';
  ctx.fill();
  ctx.clip();

  let curX = x;
  segments.forEach((seg, idx) => {
    const segW = idx === segments.length - 1
      ? Math.max(0, x + w - curX)
      : Math.max(0, (seg.hours / Math.max(1, denomHours)) * w);
    if (segW <= 0.3) return;
    ctx.fillStyle = getWorkloadItemDrawColor(seg, th);
    ctx.fillRect(curX, barY, segW, barH);

    if (idx > 0 && segW > 2) {
      ctx.fillStyle = th.pageBg;
      ctx.fillRect(curX, barY, 1.2, barH);
    }

    if (segW >= (compact ? 54 : 64)) {
      const isLightRemain = !th.isDark && seg.key === 'remain';
      ctx.fillStyle = isLightRemain ? '#334155' : (th.isDark && seg.key === 'remain' ? '#cbd5e1' : '#ffffff');
      ctx.font = `700 ${compact ? 10 : 11}px ${fontFam}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lbl = segW >= 105 ? `${seg.shortLabel} ${seg.dailyShortHM}` : seg.shortLabel;
      ctx.fillText(fitCanvasText(ctx, lbl, segW - 8), curX + segW / 2, barY + barH / 2 + 0.5);
    }
    curX += segW;
  });
  ctx.restore();

  // 24h超過時は24時間の境界ラインをバー上に明示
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
    ctx.fillStyle = th.isDark ? '#fbbf24' : '#dc2626';
    ctx.font = `700 9.5px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('24h上限', mark24X - 3, barY + barH + 3);
    ctx.restore();
  }

  // 時間メモリ軸
  const axisY = barY + barH + 5;
  ctx.fillStyle = th.ink3;
  ctx.font = `600 ${compact ? 9.5 : 10.5}px ${fontFam}`;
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
    ctx.fillStyle = th.isDark ? '#fda4af' : '#e11d48';
    ctx.font = `700 ${compact ? 10 : 10.5}px ${fontFam}`;
    ctx.fillText(`⚡ 並行作業込み 計 ${maxDailyH}h / 日（24時間を +${d.overDailyHM} オーバー！）`, x + w, axisY);
  }

  // コンパクト凡例（2行まで自動折り返し）
  let lx = x;
  let ly = axisY + (compact ? 18 : 22);
  const lineStep = compact ? 16 : 19;
  const maxLegendY = y + h - 12;
  ctx.font = `600 ${compact ? 9.8 : 10.5}px ${fontFam}`;
  ctx.textBaseline = 'top';

  segments.forEach(seg => {
    const col = getWorkloadItemDrawColor(seg, th);
    const txt = `${seg.shortLabel} ${seg.dailyShortHM} (${seg.pct.toFixed(1)}%)`;
    const itemW = 11 + ctx.measureText(txt).width + 12;
    if (lx + itemW > x + w && lx > x) {
      lx = x;
      ly += lineStep;
    }
    if (ly > maxLegendY) return;
    fillStrokeCard(ctx, lx, ly + 2, 8, 8, 2, col, seg.key === 'remain' ? th.divider : null, seg.key === 'remain' ? 1 : 0);
    ctx.fillStyle = th.ink2;
    ctx.textAlign = 'left';
    ctx.fillText(txt, lx + 11, ly);
    lx += itemW;
  });
}

function drawWorkload365DaysGridSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const normalizeTo365 = d.spanDays > 400;
  const totalCells = normalizeTo365 ? 365 : d.spanDays;

  const gridTitle = normalizeTo365
    ? '1年（365日）換算 カレンダーグリッド（1マス＝丸1日・24時間）'
    : `期間（${totalCells}日）換算 カレンダーグリッド（1マス＝丸1日・24時間）`;
  const gridBadge = d.isOverflow
    ? `活動 丸${d.activityDaysEquiv.toFixed(1)}日分（+${d.overDaysEquiv.toFixed(1)}日超過）`
    : `活動 丸${d.activityDaysEquiv.toFixed(1)}日 / 睡眠 ${d.sleepItem.daysEquiv.toFixed(1)}日 / 残り ${d.remainItem.daysEquiv.toFixed(1)}日`;

  drawWorkloadSectionTitle(ctx, x, y, w, gridTitle, gridBadge, th, compact);

  const rawSegments = [
    ...d.activityItems.filter(it => it.hours > 0).map(it => ({ ...it, weight: it.hours })),
    ...(d.sleepItem.hours > 0 ? [{ ...d.sleepItem, weight: d.sleepItem.hours }] : []),
    ...(!d.isOverflow && d.remainItem.hours > 0 ? [{ ...d.remainItem, weight: d.remainItem.hours }] : [])
  ];
  const allocated = allocateGridCellCounts(rawSegments, totalCells);

  const cellColors = [];
  const cellStrokeFlags = [];
  allocated.forEach(seg => {
    const c = getWorkloadItemDrawColor(seg, th);
    const isRem = seg.key === 'remain';
    for (let i = 0; i < seg.cells; i++) {
      cellColors.push(c);
      cellStrokeFlags.push(isRem);
    }
  });
  while (cellColors.length < totalCells) {
    cellColors.push(getWorkloadItemDrawColor(d.remainItem, th));
    cellStrokeFlags.push(true);
  }

  const cols = compact ? 37 : 25;
  const rows = Math.ceil(totalCells / cols);
  const gridTopY = y + (compact ? 28 : 34);
  const footerLegendH = compact ? 24 : 46;
  const availGridH = Math.max(80, h - (gridTopY - y) - footerLegendH);

  const gap = compact ? 4 : 5;
  const cellW = Math.floor((w - gap * (cols - 1)) / cols);
  const cellH = Math.floor((availGridH - gap * (rows - 1)) / rows);
  const actualGridW = cellW * cols + gap * (cols - 1);
  const startX = x + Math.max(0, Math.floor((w - actualGridW) / 2));

  for (let idx = 0; idx < totalCells; idx++) {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const cx = startX + c * (cellW + gap);
    const cy = gridTopY + r * (cellH + gap);
    fillStrokeCard(
      ctx,
      cx,
      cy,
      cellW,
      cellH,
      compact ? 2.5 : 3.5,
      cellColors[idx],
      cellStrokeFlags[idx] ? th.divider : null,
      cellStrokeFlags[idx] ? 0.8 : 0
    );
  }

  // 下部：日数換算サマリー凡例
  const actualGridBottom = gridTopY + rows * cellH + (rows - 1) * gap;
  let lx = startX;
  let ly = actualGridBottom + (compact ? 7 : 10);
  ctx.font = `600 ${compact ? 9.5 : 10.5}px ${fontFam}`;
  ctx.textBaseline = 'top';

  allocated.forEach(seg => {
    const daysVal = normalizeTo365
      ? ((seg.hours / Math.max(1, d.periodTotalHours)) * 365).toFixed(1)
      : seg.daysEquiv.toFixed(1);
    const txt = `${seg.shortLabel} ${daysVal}日`;
    const needW = 11 + ctx.measureText(txt).width + 11;
    if (lx + needW > startX + actualGridW && lx > startX) {
      lx = startX;
      ly += compact ? 14 : 17;
    }
    if (ly > y + h - 10) return;
    const col = getWorkloadItemDrawColor(seg, th);
    fillStrokeCard(ctx, lx, ly + 2, 8, 8, 2, col, seg.key === 'remain' ? th.divider : null, seg.key === 'remain' ? 1 : 0);
    ctx.fillStyle = th.ink2;
    ctx.textAlign = 'left';
    ctx.fillText(txt, lx + 11, ly);
    lx += needW;
  });
}

function drawWorkloadBreakdownTableSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  const hdrBadge = `基準：${d.spanDays.toLocaleString()}日（${d.periodTotalHours.toLocaleString()}h）`;
  drawWorkloadSectionTitle(ctx, x, y, w, '項目別 作業時間・割合・1日換算 明細', hdrBadge, th, compact);

  const tblTop = y + (compact ? 27 : 34);
  const hdrRowH = compact ? 24 : 28;
  const noteAreaH = compact ? 30 : 42;
  const totalRowsCount = d.activityItems.length + 3; // 8項目 + 活動合計 + 睡眠 + 残り/超過
  const availRowsH = h - (tblTop - y) - hdrRowH - noteAreaH;
  const rowH = Math.max(compact ? 32 : 42, Math.floor(availRowsH / totalRowsCount));

  const colItemX = x + 4;
  const colBasisX = x + Math.round(w * (compact ? 0.25 : 0.25));
  const colHoursRight = x + Math.round(w * 0.71);
  const colPctRight = x + Math.round(w * 0.83);
  const colDailyRight = x + w - 4;

  // テーブルヘッダー
  fillStrokeCard(ctx, x, tblTop, w, hdrRowH, 3, th.badgeBg, null, 0);
  ctx.fillStyle = th.badgeText;
  ctx.font = `700 ${compact ? 10 : 11}px ${fontFam}`;
  ctx.textBaseline = 'middle';
  const hdrMidY = tblTop + hdrRowH / 2 + 0.5;
  ctx.textAlign = 'left';
  ctx.fillText('項目', colItemX + 4, hdrMidY);
  ctx.fillText('回数・算出根拠', colBasisX, hdrMidY);
  ctx.textAlign = 'right';
  ctx.fillText('年間・期間時間', colHoursRight, hdrMidY);
  ctx.fillText('割合', colPctRight, hdrMidY);
  ctx.fillText('1日換算', colDailyRight, hdrMidY);

  let curY = tblTop + hdrRowH;
  const maxItemHours = Math.max(1, ...d.activityItems.map(it => it.hours), d.sleepItem.hours, d.remainItem.hours);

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
      fillStrokeCard(ctx, colItemX + 2, midY - 5, 10, 10, 2.5, rowCfg.dotColor, rowCfg.dotBorder || null, rowCfg.dotBorder ? 1 : 0);
    }

    ctx.fillStyle = rowCfg.titleColor || th.ink1;
    ctx.font = `${isBoldRow ? '800' : '700'} ${compact ? 11.2 : 12.5}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelStartX = rowCfg.dotColor ? (colItemX + 18) : (colItemX + 4);
    ctx.fillText(fitCanvasText(ctx, rowCfg.label, colBasisX - labelStartX - 8), labelStartX, midY);

    ctx.fillStyle = rowCfg.basisColor || th.ink3;
    ctx.font = `600 ${compact ? 10 : 11}px ${fontFam}`;
    const maxBasisW = (colHoursRight - 92) - colBasisX;
    ctx.fillText(fitCanvasText(ctx, rowCfg.basisText || '', Math.max(60, maxBasisW)), colBasisX, midY);

    // 時間 ＋ ミニ横バー
    ctx.fillStyle = rowCfg.valColor || th.ink1;
    ctx.font = `700 ${compact ? 11.5 : 13}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${formatWorkloadHoursVal(rowCfg.hours)}h`, colHoursRight, rowCfg.barColor ? (midY - (compact ? 4 : 5)) : midY);

    if (rowCfg.barColor && rowCfg.hours > 0) {
      const barMaxW = compact ? 74 : 88;
      const bw = Math.max(3, Math.min(barMaxW, Math.round((rowCfg.hours / maxItemHours) * barMaxW)));
      const bx = colHoursRight - barMaxW;
      const by = midY + (compact ? 6 : 7);
      ctx.fillStyle = th.isDark ? '#251e3d' : '#efeaf9';
      ctx.fillRect(bx, by, barMaxW, 4);
      ctx.fillStyle = rowCfg.barColor;
      ctx.fillRect(colHoursRight - bw, by, bw, 4);
    }

    // 割合 (%)
    ctx.fillStyle = rowCfg.pctColor || th.ink2;
    ctx.font = `700 ${compact ? 11.2 : 12.5}px ${fontFam}`;
    ctx.fillText(`${rowCfg.pctText}`, colPctRight, midY);

    // 1日換算
    ctx.fillStyle = rowCfg.dailyColor || th.ink1;
    ctx.font = `700 ${compact ? 11.2 : 12.5}px ${fontFam}`;
    ctx.fillText(rowCfg.dailyText, colDailyRight, midY);

    curY += rowH;
  };

  // 1. 活動8項目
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
  const actSubBg = th.isDark ? 'rgba(168, 85, 247, 0.14)' : '#f5f3ff';
  const actSubCol = th.isDark ? '#e9d5ff' : '#6b21a8';
  drawRow({
    dotColor: null,
    barColor: null,
    label: '活動・制作 合計（睡眠除く）',
    basisText: d.awakePerDay > 0 ? `起きている時間（1日${formatParamNum(d.awakePerDay)}h）の ${d.awakeActivityPct.toFixed(1)}%` : '全8項目の合計作業時間',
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
      basisText: `丸${d.remainItem.daysEquiv.toFixed(1)}日分（食事・移動・休息など）`,
      hours: d.remainItem.hours,
      pctText: `${d.remainItem.pct.toFixed(1)}%`,
      dailyText: d.remainItem.dailyHM
    });
  } else {
    const overBg = th.isDark ? 'rgba(244, 63, 94, 0.16)' : '#fff1f2';
    const overCol = th.isDark ? '#fda4af' : '#be123c';
    drawRow({
      dotColor: th.isDark ? '#fb7185' : '#e11d48',
      barColor: null,
      label: '⚡ 24時間枠 オーバー分（並行作業）',
      basisText: `活動＋睡眠 計 ${d.usedPct.toFixed(1)}%（自由時間 0h）`,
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
  const noteY = curY + (compact ? 8 : 11);
  const totalExcl = d.relSongStats.origExcludedFull.length + d.relSongStats.coverExcludedFull.length;
  const exclNote = totalExcl > 0
    ? `リリース新録曲はMusic担当（雪見＝オリジナル／他＝カバー）で判定し、Full動画投稿済の${totalExcl}曲は重複防止のため除外。`
    : 'リリース新録曲はMusic担当（雪見＝オリジナル／他＝カバー）で自動判定（Full動画投稿済の曲は除外）。';
  ctx.fillStyle = th.ink3;
  ctx.font = `600 ${compact ? 9.3 : 10.2}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fitCanvasText(ctx, `※配信は実測時間、その他の項目は設定した想定作業時間に基づく試算値。${exclNote}`, w), x, noteY);
}

function drawWrappedWorkloadCanvas(canvas, d) {
  const thKey = wrappedTheme === 'dark' ? 'dark' : 'light';
  const th = FLAT_RESULT_THEMES[thKey];
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';

  const isLandscape = wrappedLayout === 'landscape';
  const W = isLandscape ? 1920 : 1080;
  const H = isLandscape ? 1080 : 1350;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = th.pageBg;
  ctx.fillRect(0, 0, W, H);

  const pad = isLandscape ? 44 : 34;
  const hdrH = isLandscape ? 60 : 52;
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
      color: th.kpiColors[0],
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
      color: th.kpiColors[4],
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
      color: th.kpiColors[1],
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
          color: th.kpiColors[3],
          val: `+${d.overDailyHM}`,
          unit: '/ 日',
          badge: `総計 ${d.usedPct.toFixed(1)}%`,
          badgeBg: th.isDark ? '#4c1d2e' : '#ffe4e6',
          badgeFg: th.isDark ? '#fda4af' : '#be123c',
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
    const kpiTopY = hdrH + 15;
    const kpiGap = 24;
    const kpiColW = (contentW - kpiGap * 3) / 4;
    kpis.forEach((k, idx) => {
      kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, pad + idx * (kpiColW + kpiGap), kpiTopY, kpiColW, k, th, false));
    });
  } else {
    const row1Y = hdrH + 13;
    const gapX = 20;
    const halfW = (contentW - gapX) / 2;
    let row1Bot = 0;
    for (let i = 0; i < 2; i++) {
      row1Bot = Math.max(row1Bot, drawResultKpiBlock(ctx, pad + i * (halfW + gapX), row1Y, halfW, kpis[i], th, true));
    }
    const row2Y = row1Bot + 13;
    for (let i = 0; i < 2; i++) {
      kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, pad + i * (halfW + gapX), row2Y, halfW, kpis[i + 2], th, true));
    }
  }

  const gridTop = Math.round(kpiBottomY + (isLandscape ? 22 : 16));
  const footDivY = H - (isLandscape ? 34 : 32) + 0.5;
  const availH = footDivY - gridTop - (isLandscape ? 12 : 10);

  if (isLandscape) {
    const colPad = 24;
    const leftW = Math.round((contentW - colPad * 2) * 0.46);
    const divX = Math.round(pad + leftW + colPad) + 0.5;
    const rightX = divX + colPad;
    const rightW = W - pad - rightX;

    const topLeftH = 225;
    const rowPad = 18;
    const midLeftY = Math.round(gridTop + topLeftH + rowPad) + 0.5;
    const botLeftY = midLeftY + rowPad;
    const botLeftH = footDivY - 12 - botLeftY;

    drawWorkload24hScheduleSection(ctx, pad, gridTop, leftW, topLeftH, d, th, false);
    drawWorkload365DaysGridSection(ctx, pad, botLeftY, leftW, botLeftH, d, th, false);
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
    const sec1H = 152;
    const padY = 13;
    const divY1 = Math.round(gridTop + sec1H + padY) + 0.5;
    const sec2Y = divY1 + padY;
    const sec2H = 250;
    const divY2 = Math.round(sec2Y + sec2H + padY) + 0.5;
    const sec3Y = divY2 + padY;
    const sec3H = footDivY - 10 - sec3Y;

    drawWorkload24hScheduleSection(ctx, pad, gridTop, contentW, sec1H, d, th, true);
    drawWorkload365DaysGridSection(ctx, pad, sec2Y, contentW, sec2H, d, th, true);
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

  ctx.fillStyle = th.ink3;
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
