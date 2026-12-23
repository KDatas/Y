// =========================================================================
// 18. Result 画像出力（HTMLと統一したフラット＆線区分Canvas描画）
// =========================================================================
let wrappedPage = 'summary';     // 'summary' (活動サマリー) | 'workload' (作業量・時間換算)
let wrappedLayout = 'landscape'; // 'landscape' (16:9) | 'portrait' (4:5)
let wrappedTheme = 'light';      // 'light' | 'dark'
let wrappedShowAvgLine = true;
let wrappedYearValue = null;
let wrappedEndMonth = 12;

const FLAT_RESULT_THEMES = {
  light: {
    isDark: false,
    pageBg: '#ffffff',
    headerTitle: '#3f3356',
    headerSub: '#8c7da6',
    divider: 'rgba(196, 181, 253, 0.78)',
    gridLine: '#efeaf9',
    ink1: '#1e1b2e',
    ink2: '#475569',
    ink3: '#64748b',
    badgeBg: '#ede9fe',
    badgeText: '#6b21a8',
    shortBadgeBg: '#fae8ff',
    shortBadgeText: '#a21caf',
    songBadgeBg: '#fef3c7',
    songBadgeText: '#b45309',
    avgLine: '#d97706',
    kpiColors: ['#9333ea', '#6366f1', '#d97706', '#e11d48', '#7c3aed', '#2563eb']
  },
  dark: {
    isDark: true,
    pageBg: '#0e0c18',
    headerTitle: '#f1f5f9',
    headerSub: '#7c89a3',
    divider: '#2d254c',
    gridLine: '#241e3a',
    ink1: '#f8fafc',
    ink2: '#cbd5e1',
    ink3: '#94a3b8',
    badgeBg: '#261c42',
    badgeText: '#d8b4fe',
    shortBadgeBg: '#32183d',
    shortBadgeText: '#f0abfc',
    songBadgeBg: '#332512',
    songBadgeText: '#fcd34d',
    avgLine: '#fbbf24',
    kpiColors: ['#9d7fd1', '#7d8fd6', '#dbb65c', '#d1737a', '#8c86cf', '#6ba0d4']
  }
};

function openWrappedModal() {
  const modal = document.getElementById('wrappedModal');
  if (!modal) return;
  wrappedTheme = isDarkMode() ? 'dark' : 'light';
  const sel = document.getElementById('wrappedYearSelect');
  const years = getAvailableYears();
  const isMultiGlobal = typeof isMultiYearsSelected === 'function' && isMultiYearsSelected();
  const multiOptHtml = isMultiGlobal
    ? `<option value="${escapeHtml(String(selectedYear))}">${escapeHtml(formatSelectedYearsLabel(false))}（選択中）</option>`
    : '';
  if (sel) {
    sel.innerHTML = multiOptHtml +
      years.map(y => `<option value="${y}">${y}年</option>`).join('') +
      `<option value="all">全期間</option>`;
    wrappedYearValue = (selectedYear === 'all' || isMultiGlobal || (isSingleYearSelected() && years.includes(getSelectedYearsList()[0])))
      ? String(selectedYear)
      : String(years[0]);
    sel.value = wrappedYearValue;
  } else {
    wrappedYearValue = String(selectedYear);
  }
  const mSel = document.getElementById('wrappedEndMonthSelect');
  if (mSel) {
    mSel.value = String(wrappedEndMonth || 12);
    const hideEndM = wrappedYearValue === 'all' || parseYearSpecList(wrappedYearValue).length > 1;
    mSel.classList.toggle('hidden', hideEndM);
  }
  updateWrappedControlButtons();
  modal.classList.remove('hidden');
  renderWrappedCanvas();
}

function closeWrappedModal() {
  const modal = document.getElementById('wrappedModal');
  if (modal) modal.classList.add('hidden');
}

function onWrappedYearChange() {
  const sel = document.getElementById('wrappedYearSelect');
  if (sel) wrappedYearValue = sel.value;
  const mSel = document.getElementById('wrappedEndMonthSelect');
  if (mSel) mSel.classList.toggle('hidden', wrappedYearValue === 'all' || parseYearSpecList(wrappedYearValue).length > 1);
  renderWrappedCanvas();
}

function onWrappedEndMonthChange() {
  const mSel = document.getElementById('wrappedEndMonthSelect');
  if (mSel) wrappedEndMonth = Math.max(1, Math.min(12, Number(mSel.value) || 12));
  renderWrappedCanvas();
}

function setWrappedPage(page) {
  wrappedPage = page === 'workload' ? 'workload' : 'summary';
  updateWrappedControlButtons();
  renderWrappedCanvas();
}

function setWrappedLayout(layout) {
  wrappedLayout = layout === 'portrait' ? 'portrait' : 'landscape';
  updateWrappedControlButtons();
  renderWrappedCanvas();
}

function setWrappedTheme(theme) {
  wrappedTheme = theme === 'dark' ? 'dark' : 'light';
  updateWrappedControlButtons();
  renderWrappedCanvas();
}

function toggleWrappedAvgLine() {
  wrappedShowAvgLine = !wrappedShowAvgLine;
  updateWrappedControlButtons();
  renderWrappedCanvas();
}

function updateWrappedControlButtons() {
  const isWorkload = wrappedPage === 'workload';
  const bSum = document.getElementById('wrPageBtn-summary');
  const bWl = document.getElementById('wrPageBtn-workload');
  if (bSum) bSum.className = !isWorkload ? 'seg-btn-on' : 'seg-btn-off';
  if (bWl) bWl.className = isWorkload ? 'seg-btn-on' : 'seg-btn-off';

  const bL = document.getElementById('wrLayoutBtn-landscape');
  const bP = document.getElementById('wrLayoutBtn-portrait');
  if (bL) bL.className = wrappedLayout === 'landscape' ? 'seg-btn-on' : 'seg-btn-off';
  if (bP) bP.className = wrappedLayout === 'portrait' ? 'seg-btn-on' : 'seg-btn-off';

  const curTheme = wrappedTheme === 'dark' ? 'dark' : 'light';
  const bLight = document.getElementById('wrThemeBtn-light');
  const bDark = document.getElementById('wrThemeBtn-dark');
  if (bLight) bLight.className = curTheme === 'light' ? 'seg-btn-on' : 'seg-btn-off';
  if (bDark) bDark.className = curTheme === 'dark' ? 'seg-btn-on' : 'seg-btn-off';

  const bAvg = document.getElementById('wrAvgToggleBtn');
  if (bAvg) {
    const baseCls = wrappedShowAvgLine
      ? 'px-2.5 py-1 rounded-[3px] text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-300 cursor-pointer whitespace-nowrap'
      : 'px-2.5 py-1 rounded-[3px] text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200 cursor-pointer whitespace-nowrap';
    bAvg.className = isWorkload ? `${baseCls} hidden` : baseCls;
    bAvg.textContent = wrappedShowAvgLine ? '平均線：ON' : '平均線：OFF';
  }

  const simBar = document.getElementById('wrappedWorkloadSimBar');
  if (simBar) simBar.classList.toggle('hidden', !isWorkload);
  const unitWrap = document.getElementById('wrWlKpiUnitWrap');
  if (unitWrap) unitWrap.classList.toggle('hidden', !isWorkload);
  if (isWorkload && typeof syncWorkloadHighlightUnitButtons === 'function') syncWorkloadHighlightUnitButtons();
}

function formatSecondsJaFull(totalSec) {
  const sec = Math.max(0, Math.round(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h.toLocaleString()}時間${String(m).padStart(2, '0')}分${String(s).padStart(2, '0')}秒`;
}

function formatPaceText(count, spanDays, unit) {
  if (!count || count <= 0) return '記録なし';
  const daysPer = spanDays / count;
  if (daysPer < 1.0) {
    return `1日平均 ${(count / Math.max(1, spanDays)).toFixed(1)}${unit}`;
  }
  return `約${daysPer.toFixed(1)}日に1${unit}`;
}

function buildWrappedStackedSeries(items, getTypeFn, getColorFn) {
  const totalsByType = {};
  const monthlyByType = {};
  const monthlyTotals = Array(12).fill(0);

  items.forEach(item => {
    if (!item || item.month < 1 || item.month > 12) return;
    const tp = getTypeFn(item);
    totalsByType[tp] = (totalsByType[tp] || 0) + 1;
    if (!monthlyByType[tp]) monthlyByType[tp] = Array(12).fill(0);
    monthlyByType[tp][item.month - 1] += 1;
    monthlyTotals[item.month - 1] += 1;
  });

  const sortedTypes = Object.entries(totalsByType).sort((a, b) => b[1] - a[1]);
  const series = sortedTypes.map(([label, total]) => ({
    label,
    total,
    color: getColorFn(label),
    data: monthlyByType[label] || Array(12).fill(0)
  }));

  return { series, monthlyTotals };
}

function buildWrappedStreamTimeSeries(streams) {
  const monthlySecByBand = {};
  const totalSecByBand = {};
  const monthlyTotalSec = Array(12).fill(0);

  TIME_BANDS.forEach(tb => {
    monthlySecByBand[tb.key] = Array(12).fill(0);
    totalSecByBand[tb.key] = 0;
  });

  streams.forEach(s => {
    if (!s || s.month < 1 || s.month > 12) return;
    const sec = getStreamSeconds(s);
    const bk = getTimeBandKey(s.hour);
    if (!monthlySecByBand[bk]) monthlySecByBand[bk] = Array(12).fill(0);
    monthlySecByBand[bk][s.month - 1] += sec;
    totalSecByBand[bk] = (totalSecByBand[bk] || 0) + sec;
    monthlyTotalSec[s.month - 1] += sec;
  });

  const monthlyTotals = monthlyTotalSec.map(sec => Math.round((sec / 3600) * 10) / 10);

  // 棒グラフ積み上げ順（下から：深夜 → 夜 → 夕方 → 昼 → 朝、配信タブと統一）
  const stackSeries = TIME_BANDS
    .filter(tb => (totalSecByBand[tb.key] || 0) > 0)
    .map(tb => ({
      key: tb.key,
      label: tb.short,
      total: Math.round((totalSecByBand[tb.key] / 3600) * 10) / 10,
      color: tb.color,
      data: monthlySecByBand[tb.key].map(sec => sec / 3600)
    }));

  // 凡例表示順（左から：朝 → 昼 → 夕方 → 夜 → 深夜）
  const legendSeries = stackSeries.slice().reverse();

  return { series: stackSeries, legendSeries, monthlyTotals };
}

function buildWrappedStreamCountSeries(validStreams) {
  const monthlyCntByBand = {};
  const totalCntByBand = {};
  const monthlyTotals = Array(12).fill(0);

  TIME_BANDS.forEach(tb => {
    monthlyCntByBand[tb.key] = Array(12).fill(0);
    totalCntByBand[tb.key] = 0;
  });

  validStreams.forEach(s => {
    if (!s || s.month < 1 || s.month > 12) return;
    const bk = getTimeBandKey(s.hour);
    if (!monthlyCntByBand[bk]) monthlyCntByBand[bk] = Array(12).fill(0);
    monthlyCntByBand[bk][s.month - 1] += 1;
    totalCntByBand[bk] = (totalCntByBand[bk] || 0) + 1;
    monthlyTotals[s.month - 1] += 1;
  });

  const stackSeries = TIME_BANDS
    .filter(tb => (totalCntByBand[tb.key] || 0) > 0)
    .map(tb => ({
      key: tb.key,
      label: tb.short,
      total: totalCntByBand[tb.key],
      color: tb.color,
      data: monthlyCntByBand[tb.key]
    }));

  const legendSeries = stackSeries.slice().reverse();
  return { series: stackSeries, legendSeries, monthlyTotals };
}

function classifyWrappedSingingStreamType(s) {
  const tags = Array.isArray(s && s.tags) ? s.tags : [];
  const text = `${tags.join(' ')} ${(s && s.title) || ''}`;
  if (/カラオケ/i.test(text)) return 'カラオケ';
  if (/弾き語り/i.test(text)) return '弾き語り';
  if (tags.some(t => /コラボ/i.test(t)) || String((s && s.collab) || '').trim() !== '') return 'コラボ歌枠';
  return '歌枠';
}

function getWrappedSingingStreamColor(tp) {
  if (typeof getSetlistTypeColor === 'function') {
    return getSetlistTypeColor(tp);
  }
  const map = {
    '歌枠': '#9333ea',
    'カラオケ': '#f59e0b',
    'コラボ歌枠': '#6366f1',
    '弾き語り': '#10b981'
  };
  return map[tp] || '#9333ea';
}

function collectWrappedMetrics(yearVal, endMonthVal = 12) {
  const isAll = yearVal === 'all';
  const parsedYears = (!isAll && typeof parseYearSpecList === 'function') ? parseYearSpecList(yearVal) : (!isAll && Number(yearVal) ? [Number(yearVal)] : []);
  const isMulti = !isAll && parsedYears.length > 1;
  const singleYear = (!isAll && parsedYears.length >= 1) ? parsedYears[parsedYears.length - 1] : (Number(yearVal) || new Date().getFullYear());
  const multiTitle = isMulti && typeof formatYearSpecLabel === 'function' ? formatYearSpecLabel(parsedYears, false) : `${parsedYears.join('・')}年`;
  const targetYearSet = new Set(parsedYears.length ? parsedYears : (singleYear ? [singleYear] : []));
  const endM = (isAll || isMulti) ? 12 : Math.max(1, Math.min(12, Number(endMonthVal) || 12));
  const filterFn = arr => (arr || []).filter(x => {
    if (!x) return false;
    if (isAll) return true;
    return targetYearSet.has(x.year) && x.month >= 1 && x.month <= endM;
  });

  const streams = filterFn(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  const fulls = filterFn(appData.fullVideos).filter(v => !isFullVideoExcluded(v));
  const shorts = filterFn(appData.shortVideos).filter(v => !v.isExcluded);
  const singingStreams = streams.filter(isSingingStream);
  const setlists = filterFn(appData.setlist).filter(r => !isSetlistRowExcluded(r));
  const eventsAll = filterFn(appData.events);

  const totalSec = streams.reduce((a, b) => a + getStreamSeconds(b), 0);
  const totalHours = totalSec / 3600;
  const avgSecPerStream = validStreams.length ? Math.round(totalSec / validStreams.length) : 0;

  // 対象期間の日数・月数（配信サマリーと完全統一：現時点までの全暦日数で算出）
  const spanInfo = computeUnifiedPeriodSpan(yearVal, endM);
  const spanDays = spanInfo.spanDays;
  const activeMonthsDiv = spanInfo.activeMonthsDiv;
  const spanLabel = spanInfo.spanLabel;
  const barDiv = spanInfo.barDiv;

  const daysEquiv = totalHours / 24;
  const spanTotalHours = spanDays * 24;
  const yearSharePct = spanTotalHours > 0 ? (totalHours / spanTotalHours) * 100 : 0;
  const dailyAvgSec = Math.round(totalSec / Math.max(1, spanDays));

  // 1. 配信回数 ＆ 配信時間 月別・時間帯別（朝〜深夜）積み上げ集計
  const streamCountChart = buildWrappedStreamCountSeries(validStreams);
  const streamChart = buildWrappedStreamTimeSeries(streams);

  // 1.5 歌枠数 月別・種別（歌枠 / コラボ歌枠 / カラオケ / 弾き語り）積み上げ集計
  const singingChart = buildWrappedStackedSeries(
    singingStreams,
    classifyWrappedSingingStreamType,
    getWrappedSingingStreamColor
  );
  const singingSetlists = setlists.filter(r => !/live|ライブ/i.test(normalizeSetlistType(r.type)));

  // 2. イベント（特典会含む）月別・種別積み上げ集計
  const eventChart = buildWrappedStackedSeries(
    eventsAll,
    e => String(e.type || 'その他').trim() || 'その他',
    getEventTypeColor
  );

  // 3. Full動画 月別・種別積み上げ集計
  const fullChart = buildWrappedStackedSeries(
    fulls,
    v => String(v.type || 'Solo').trim() || 'Solo',
    getFullTypeColor
  );

  // 4. Short動画 月別・分類積み上げ集計
  const shortChart = buildWrappedStackedSeries(
    shorts,
    v => v.category === 'Full関連' ? 'Full関連' : 'Shortのみ',
    getShortCatColor
  );

  const calcChartAvg = (monthlyTotals, totalVal) => {
    if (isAll || isMulti) {
      const activeBars = monthlyTotals.filter(v => v > 0).length;
      return activeBars > 0 ? monthlyTotals.reduce((a, b) => a + b, 0) / activeBars : 0;
    }
    return barDiv > 0 ? totalVal / barDiv : 0;
  };

  const daySet = new Set(validStreams.map(s => `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`));
  const sortedDays = Array.from(daySet).sort();
  let bestStreak = 0, curStreak = 0, prevT = null;
  sortedDays.forEach(dk => {
    const [y, m, d] = dk.split('-').map(Number);
    const t = Date.UTC(y, m - 1, d);
    if (prevT !== null && (t - prevT) === 86400000) curStreak += 1;
    else curStreak = 1;
    if (curStreak > bestStreak) bestStreak = curStreak;
    prevT = t;
  });

  const subTitle = isAll
    ? '全期間 活動まとめレポート'
    : (isMulti
        ? `${multiTitle} 活動まとめレポート`
        : (endM < 12 ? `${singleYear}年 1〜${endM}月 活動まとめレポート` : `${singleYear}年 年間活動まとめレポート`));

  return {
    isAll,
    isMulti,
    endM,
    activeEndMonth: (isAll || isMulti) ? 12 : endM,
    spanDays,
    spanLabel,
    yearLabel: isAll ? 'ALL TIME' : (isMulti ? multiTitle : `${singleYear}`),
    subTitle,
    // 配信
    totalSec,
    totalHours,
    totalHMSJa: formatSecondsJaFull(totalSec),
    avgSecPerStream,
    streamCount: validStreams.length,
    streamMonthlyAvg: validStreams.length / Math.max(1, activeMonthsDiv),
    hoursMonthlyAvg: totalHours / Math.max(1, activeMonthsDiv),
    daysEquiv,
    yearSharePct,
    dailyAvgJa: formatSecondsJaHM(dailyAvgSec),
    streamPaceText: formatPaceText(validStreams.length, spanDays, '回'),
    singingCount: singingStreams.length,
    singingMonthlyAvg: singingStreams.length / Math.max(1, activeMonthsDiv),
    singingPaceText: formatPaceText(singingStreams.length, spanDays, '回'),
    songsTotalCount: setlists.length,
    singingStreamSongsCount: singingSetlists.length,
    bestStreak,
    streamCountChart,
    streamCountChartAvg: calcChartAvg(streamCountChart.monthlyTotals, validStreams.length),
    streamChart,
    streamChartAvg: calcChartAvg(streamChart.monthlyTotals, totalHours),
    singingChart,
    singingChartAvg: calcChartAvg(singingChart.monthlyTotals, singingStreams.length),
    // イベント（特典会含む）
    eventCount: eventsAll.length,
    eventMonthlyAvg: eventsAll.length / Math.max(1, activeMonthsDiv),
    eventChart,
    eventChartAvg: calcChartAvg(eventChart.monthlyTotals, eventsAll.length),
    // Full動画
    fullCount: fulls.length,
    fullMonthlyAvg: fulls.length / Math.max(1, activeMonthsDiv),
    fullPaceText: formatPaceText(fulls.length, spanDays, '本'),
    fullChart,
    fullChartAvg: calcChartAvg(fullChart.monthlyTotals, fulls.length),
    // Short動画
    shortCount: shorts.length,
    shortMonthlyAvg: shorts.length / Math.max(1, activeMonthsDiv),
    shortPaceText: formatPaceText(shorts.length, spanDays, '本'),
    shortFullRelCount: shorts.filter(v => v.category === 'Full関連').length,
    shortOnlyCount: shorts.filter(v => v.category !== 'Full関連').length,
    shortChart,
    shortChartAvg: calcChartAvg(shortChart.monthlyTotals, shorts.length),
    avgLabelPrefix: (isAll || isMulti) ? '合算平均' : '月平均'
  };
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fillStrokeCard(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1.5) {
  drawRoundedRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function fitCanvasText(ctx, str, maxWidth) {
  const s = String(str == null ? '' : str).replace(/\r?\n+/g, ' ').trim();
  if (!s) return '';
  if (ctx.measureText(s).width <= maxWidth) return s;
  let lo = 0, hi = s.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(s.slice(0, mid) + '…').width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return s.slice(0, Math.max(1, lo)) + '…';
}

// =========================================================================
// フラットKPI＆線区分2×2グラフ描画
// =========================================================================
function drawResultKpiBlock(ctx, kx, ky, colW, k, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  ctx.fillStyle = k.color;
  ctx.font = `700 ${compact ? 12 : 13}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(k.label, kx, ky);

  if (k.badge) {
    ctx.font = `700 ${compact ? 9.8 : 10.5}px ${fontFam}`;
    const bw = ctx.measureText(k.badge).width + 10;
    const bh = compact ? 16 : 18;
    const bx = kx + colW - bw;
    fillStrokeCard(ctx, bx, ky - 1, bw, bh, 3, k.badgeBg, null, 0);
    ctx.fillStyle = k.badgeFg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(k.badge, bx + bw / 2, ky - 1 + bh / 2 + 0.5);
  }

  const numY = ky + (compact ? 18 : 21);
  ctx.fillStyle = th.ink1;
  ctx.font = `700 ${compact ? 27 : 33}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(k.val, kx, numY);
  const vw = ctx.measureText(k.val).width;

  ctx.fillStyle = th.ink2;
  ctx.font = `700 ${compact ? 11.5 : 13}px ${fontFam}`;
  ctx.fillText(k.unit, kx + vw + 5, numY + (compact ? 12 : 16));

  const sub1Y = numY + (compact ? 33 : 41);
  ctx.fillStyle = th.ink2;
  ctx.font = `600 ${compact ? 10.5 : 11.2}px ${fontFam}`;
  ctx.fillText(fitCanvasText(ctx, k.sub1 || '', colW), kx, sub1Y);

  const sub2Y = sub1Y + (compact ? 15 : 17);
  if (k.sub2) {
    ctx.fillStyle = th.ink3;
    ctx.font = `600 ${compact ? 10 : 10.8}px ${fontFam}`;
    ctx.fillText(fitCanvasText(ctx, k.sub2, colW), kx, sub2Y);
  }

  const barY = sub2Y + (compact ? 16 : 19);
  ctx.fillStyle = k.color;
  ctx.fillRect(kx, barY, colW, 2.5);
  return barY + 2.5;
}

function drawFlatSectionChart(ctx, x, y, w, h, cfg, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  let badgeW = 0;
  if (cfg.badgeText) {
    ctx.font = `700 ${compact ? 10 : 11}px ${fontFam}`;
    badgeW = ctx.measureText(cfg.badgeText).width + 12;
    const bh = compact ? 19 : 21;
    const bx = x + w - badgeW;
    fillStrokeCard(ctx, bx, y - 1, badgeW, bh, 3, th.badgeBg, null, 0);
    ctx.fillStyle = th.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.badgeText, bx + badgeW / 2, y - 1 + bh / 2 + 0.5);
  }

  ctx.fillStyle = th.ink1;
  ctx.font = `700 ${compact ? 14 : 16}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const maxTitleW = Math.max(80, w - badgeW - 8);
  ctx.fillText(fitCanvasText(ctx, cfg.title, maxTitleW), x, y);

  const legY = y + (compact ? 23 : 27);
  const stackSeries = (cfg.series || []).map(s => ({
    ...s,
    drawColor: (!th.isDark && typeof softenColorForLightMode === 'function') ? softenColorForLightMode(s.color) : s.color
  }));
  const legendList = (cfg.legendSeries || cfg.series || []).map(s => ({
    ...s,
    drawColor: (!th.isDark && typeof softenColorForLightMode === 'function') ? softenColorForLightMode(s.color) : s.color
  }));

  if (legendList.length > 0) {
    let lx = x;
    const maxLx = x + w;
    ctx.font = `600 ${compact ? 9.8 : 10.8}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (let i = 0; i < legendList.length; i++) {
      const s = legendList[i];
      const valLbl = cfg.fixed1 ? `${Math.round(s.total)}h` : String(s.total);
      const txt = `${s.label} (${valLbl})`;
      const need = 10 + ctx.measureText(txt).width + 9;
      if (lx + need > maxLx && i > 0) break;
      fillStrokeCard(ctx, lx, legY + 2, 7, 7, 1.5, s.drawColor, null, 0);
      ctx.fillStyle = th.ink2;
      ctx.fillText(txt, lx + 9.5, legY);
      lx += need;
    }
  }

  const activeEndM = Math.max(1, Math.min(12, cfg.activeEndMonth || 12));
  const plotX = x + 2;
  const plotY = y + (compact ? 48 : 56);
  const plotW = w - 4;
  const plotH = h - (compact ? 70 : 80);

  const totals = (cfg.monthlyTotals || Array(12).fill(0)).map((v, idx) => idx < activeEndM ? v : 0);
  const maxValData = Math.max(0, ...totals);
  const maxNeeded = Math.max(cfg.minYMax || 4, maxValData * 1.16, (wrappedShowAvgLine && cfg.avgVal > 0) ? cfg.avgVal * 1.25 : 0);
  const yMax = cfg.fixed1 ? Math.ceil(maxNeeded / 10) * 10 : Math.max(4, Math.ceil(maxNeeded));

  ctx.strokeStyle = th.gridLine;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const gy = Math.round(plotY + plotH - (plotH * i) / 3) + 0.5;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  }

  const slotW = plotW / 12;
  let barW = Math.round(Math.min(compact ? 22 : 28, slotW * 0.58));
  if (barW % 2 !== 0) barW -= 1;
  const plotBottom = Math.round(plotY + plotH);

  for (let mi = 0; mi < 12; mi++) {
    const tot = mi < activeEndM ? (totals[mi] || 0) : 0;
    const cx = Math.round(plotX + slotW * mi + slotW / 2);
    const bx = cx - barW / 2;

    if (tot > 0) {
      const totalH = Math.max(5, Math.round((tot / yMax) * plotH));
      const topY = plotBottom - totalH;

      if (stackSeries.length > 0) {
        const activeSegs = stackSeries.filter(s => (s.data[mi] || 0) > 0);
        const segSum = activeSegs.reduce((acc, s) => acc + (s.data[mi] || 0), 0) || tot;
        let curBottom = plotBottom;
        let accVal = 0;
        activeSegs.forEach((s, sIdx) => {
          accVal += (s.data[mi] || 0);
          const nextTop = (sIdx === activeSegs.length - 1)
            ? topY
            : Math.round(plotBottom - (accVal / segSum) * totalH);
          const segH = Math.max(0, curBottom - nextTop);
          if (segH > 0) {
            ctx.fillStyle = s.drawColor;
            ctx.fillRect(bx, nextTop, barW, segH);
          }
          curBottom = nextTop;
        });
      } else {
        ctx.fillStyle = th.kpiColors[0];
        ctx.fillRect(bx, topY, barW, totalH);
      }

      ctx.fillStyle = th.ink2;
      ctx.font = `700 ${compact ? 10 : 11.5}px ${fontFam}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(cfg.fixed1 ? tot.toFixed(0) : String(tot), cx, topY - 2.5);
    }

    ctx.fillStyle = th.ink3;
    ctx.font = `600 ${compact ? 10 : 11}px ${fontFam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${mi + 1}月`, cx, plotY + plotH + 5);
  }

  if (wrappedShowAvgLine && cfg.avgVal > 0) {
    const yAvg = plotY + plotH - (cfg.avgVal / yMax) * plotH;
    const avgEndX = plotX + slotW * activeEndM;
    ctx.save();
    ctx.strokeStyle = th.avgLine;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(plotX, yAvg);
    ctx.lineTo(avgEndX, yAvg);
    ctx.stroke();
    ctx.restore();
  }
}

function renderWrappedCanvas() {
  const canvas = document.getElementById('wrappedCanvas');
  if (!canvas) return;
  if (wrappedPage === 'workload' && typeof renderWrappedWorkloadPage === 'function') {
    renderWrappedWorkloadPage(canvas);
    return;
  }
  const yVal = wrappedYearValue || selectedYear;
  const m = collectWrappedMetrics(yVal, wrappedEndMonth);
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
  const reportHeading = m.isAll ? '全期間 Report' : (m.isMulti ? `${formatYearSpecLabel(yVal, false)} Report` : (m.endM < 12 ? `${yVal}年 1〜${m.endM}月 Report` : `${yVal}年 Report`));

  ctx.fillStyle = th.headerTitle;
  ctx.font = `700 ${isLandscape ? 25 : 21}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(reportHeading, pad, hdrH / 2 + 2);

  ctx.fillStyle = th.headerSub;
  ctx.font = `700 ${isLandscape ? 12.5 : 11}px ${fontFam}`;
  ctx.textAlign = 'right';
  ctx.fillText('YUKIMI ACTIVITY REPORT', W - pad, hdrH / 2 + 2);

  ctx.strokeStyle = th.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, hdrH + 0.5);
  ctx.lineTo(W - pad, hdrH + 0.5);
  ctx.stroke();

  const avgPerStreamJa = typeof formatSecondsJaHM === 'function' ? formatSecondsJaHM(m.avgSecPerStream) : formatSecondsHMS(m.avgSecPerStream);
  const avgPerStreamHrs = (m.avgSecPerStream / 3600).toFixed(1);
  const dailyAvgHrs = (m.totalHours / Math.max(1, m.spanDays)).toFixed(1);
  const evBreakStr = m.eventChart.series.length ? m.eventChart.series.map(s => `${s.label} ${s.total}`).join(' / ') : '内訳：-';
  const fullBreakStr = m.fullChart.series.length ? m.fullChart.series.map(s => `${s.label} ${s.total}`).join(' / ') : '内訳：-';
  const shortBreakStr = m.shortChart.series.length ? m.shortChart.series.map(s => `${s.label} ${s.total}`).join(' / ') : '内訳：-';
  const singingBreakStr = m.singingChart.series.length ? m.singingChart.series.map(s => `${s.label} ${s.total}`).join(' / ') : '内訳：-';

  const kpis = [
    {
      label: '配信回数', color: th.kpiColors[0], val: m.streamCount.toLocaleString(), unit: '回',
      sub1: `月平均 ${m.streamMonthlyAvg.toFixed(1)}回 / ${m.streamPaceText}`,
      sub2: `1回平均 ${avgPerStreamJa} (${avgPerStreamHrs}h)`
    },
    {
      label: '総配信時間', color: th.kpiColors[1],
      val: m.totalHours.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }), unit: '時間',
      sub1: `月平均 ${m.hoursMonthlyAvg.toFixed(1)}h / 1日平均 ${m.dailyAvgJa} (${dailyAvgHrs}h)`,
      sub2: `日換算 丸${m.daysEquiv.toFixed(1)}日分（${m.spanLabel}の${m.yearSharePct.toFixed(1)}%）`
    },
    {
      label: '歌枠回数', color: th.kpiColors[2],
      val: m.singingCount.toLocaleString(), unit: '回',
      badge: `計${m.songsTotalCount}曲`, badgeBg: th.songBadgeBg, badgeFg: th.songBadgeText,
      sub1: `月平均 ${m.singingMonthlyAvg.toFixed(1)}回${m.singingPaceText ? ` / ${m.singingPaceText}` : ''}`,
      sub2: singingBreakStr
    },
    {
      label: 'イベント', color: th.kpiColors[3], val: m.eventCount.toLocaleString(), unit: '回',
      sub1: `月平均 ${m.eventMonthlyAvg.toFixed(1)}回`,
      sub2: evBreakStr
    },
    {
      label: 'Full動画', color: th.kpiColors[4],
      val: m.fullCount.toLocaleString(), unit: '本',
      sub1: `月平均 ${m.fullMonthlyAvg.toFixed(1)}本${m.fullPaceText ? ` / ${m.fullPaceText}` : ''}`,
      sub2: fullBreakStr
    },
    {
      label: 'Short動画', color: th.kpiColors[5],
      val: m.shortCount.toLocaleString(), unit: '本',
      sub1: `月平均 ${m.shortMonthlyAvg.toFixed(1)}本${m.shortPaceText ? ` / ${m.shortPaceText}` : ''}`,
      sub2: shortBreakStr
    }
  ];

  const contentW = W - pad * 2;
  let kpiBottomY = 0;

  if (isLandscape) {
    const kpiTopY = hdrH + 15;
    const kpiGap = 20;
    const kpiColW = (contentW - kpiGap * 5) / 6;
    kpis.forEach((k, idx) => {
      kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, pad + idx * (kpiColW + kpiGap), kpiTopY, kpiColW, k, th, false));
    });
  } else {
    const row1Y = hdrH + 13;
    const gapX = 18;
    const thirdW = (contentW - gapX * 2) / 3;
    let row1Bot = 0;
    for (let i = 0; i < 3; i++) {
      row1Bot = Math.max(row1Bot, drawResultKpiBlock(ctx, pad + i * (thirdW + gapX), row1Y, thirdW, kpis[i], th, true));
    }
    const row2Y = row1Bot + 13;
    for (let i = 0; i < 3; i++) {
      kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, pad + i * (thirdW + gapX), row2Y, thirdW, kpis[i + 3], th, true));
    }
  }

  const chartStreamCount = {
    title: '月別 配信回数', badgeText: `合計：${m.streamCount}回 / ${m.avgLabelPrefix}：${m.streamCountChartAvg.toFixed(1)}回`,
    monthlyTotals: m.streamCountChart.monthlyTotals, activeEndMonth: m.activeEndMonth, avgVal: m.streamCountChartAvg,
    fixed1: false, minYMax: 8, series: m.streamCountChart.series, legendSeries: m.streamCountChart.legendSeries
  };
  const chartStreamHours = {
    title: '月別 配信時間 (h)', badgeText: `合計：${m.totalHours.toFixed(1)}h / ${m.avgLabelPrefix}：${m.streamChartAvg.toFixed(1)}h`,
    monthlyTotals: m.streamChart.monthlyTotals, activeEndMonth: m.activeEndMonth, avgVal: m.streamChartAvg,
    fixed1: true, minYMax: 20, series: m.streamChart.series, legendSeries: m.streamChart.legendSeries
  };
  const chartSinging = {
    title: '月別 歌枠数', badgeText: `合計：${m.singingCount}回 / ${m.avgLabelPrefix}：${m.singingChartAvg.toFixed(1)}回`,
    monthlyTotals: m.singingChart.monthlyTotals, activeEndMonth: m.activeEndMonth, avgVal: m.singingChartAvg,
    fixed1: false, minYMax: 4, series: m.singingChart.series
  };
  const chartEvent = {
    title: '月別 イベント推移', badgeText: `合計：${m.eventCount}回 / ${m.avgLabelPrefix}：${m.eventChartAvg.toFixed(1)}回`,
    monthlyTotals: m.eventChart.monthlyTotals, activeEndMonth: m.activeEndMonth, avgVal: m.eventChartAvg,
    fixed1: false, minYMax: 4, series: m.eventChart.series
  };
  const chartFull = {
    title: '月別 Full投稿数', badgeText: `合計：${m.fullCount}本 / ${m.avgLabelPrefix}：${m.fullChartAvg.toFixed(1)}本`,
    monthlyTotals: m.fullChart.monthlyTotals, activeEndMonth: m.activeEndMonth, avgVal: m.fullChartAvg,
    fixed1: false, minYMax: 4, series: m.fullChart.series
  };
  const chartShort = {
    title: '月別 Short投稿数', badgeText: `合計：${m.shortCount}本 / ${m.avgLabelPrefix}：${m.shortChartAvg.toFixed(1)}本`,
    monthlyTotals: m.shortChart.monthlyTotals, activeEndMonth: m.activeEndMonth, avgVal: m.shortChartAvg,
    fixed1: false, minYMax: 5, series: m.shortChart.series
  };

  const gridTop = Math.round(kpiBottomY + (isLandscape ? 20 : 18));
  const footDivY = H - (isLandscape ? 34 : 32) + 0.5;
  const gridAvailH = footDivY - gridTop - (isLandscape ? 12 : 10);

  if (isLandscape) {
    // 16:9 横：3列 × 2段（上段：配信回数・配信時間・歌枠数 ／ 下段：イベント・Full・Short — KPI順と完全対応）
    const colPad = 20;
    const rowPad = 18;
    const chartW = (contentW - colPad * 4) / 3;
    const chartH = (gridAvailH - rowPad * 2) / 2;

    const divX1 = Math.round(pad + chartW + colPad) + 0.5;
    const divX2 = Math.round(divX1 + colPad + chartW + colPad) + 0.5;
    const midY = Math.round(gridTop + chartH + rowPad) + 0.5;

    const colXs = [pad, divX1 + colPad, divX2 + colPad];
    const topRowCharts = [chartStreamCount, chartStreamHours, chartSinging];
    const botRowCharts = [chartEvent, chartFull, chartShort];

    topRowCharts.forEach((ch, ci) => drawFlatSectionChart(ctx, colXs[ci], gridTop, chartW, chartH, ch, th, false));
    botRowCharts.forEach((ch, ci) => drawFlatSectionChart(ctx, colXs[ci], midY + rowPad, chartW, chartH, ch, th, false));

    ctx.strokeStyle = th.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    [divX1, divX2].forEach(dx => {
      ctx.moveTo(dx, gridTop);
      ctx.lineTo(dx, midY - 8);
      ctx.moveTo(dx, midY + 8);
      ctx.lineTo(dx, footDivY - 8);
    });
    ctx.moveTo(pad, midY);
    ctx.lineTo(W - pad, midY);
    ctx.moveTo(pad, footDivY);
    ctx.lineTo(W - pad, footDivY);
    ctx.stroke();
  } else {
    // 4:5 縦：2列 × 3段（1段目：配信回数・配信時間 ／ 2段目：歌枠数・イベント ／ 3段目：Full・Short — 年間推移＆KPI順と完全対応）
    const colPad = 18;
    const rowPad = 14;
    const chartW = (contentW - colPad * 2) / 2;
    const chartH = (gridAvailH - rowPad * 4) / 3;

    const midX = Math.round(W / 2) + 0.5;
    const divY1 = Math.round(gridTop + chartH + rowPad) + 0.5;
    const divY2 = Math.round(divY1 + rowPad + chartH + rowPad) + 0.5;

    const rowYs = [gridTop, divY1 + rowPad, divY2 + rowPad];
    const rowsCharts = [
      [chartStreamCount, chartStreamHours],
      [chartSinging, chartEvent],
      [chartFull, chartShort]
    ];

    rowsCharts.forEach((pair, ri) => {
      drawFlatSectionChart(ctx, pad, rowYs[ri], chartW, chartH, pair[0], th, true);
      drawFlatSectionChart(ctx, midX + colPad, rowYs[ri], chartW, chartH, pair[1], th, true);
    });

    ctx.strokeStyle = th.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midX, gridTop);
    ctx.lineTo(midX, divY1 - 6);
    ctx.moveTo(midX, divY1 + 6);
    ctx.lineTo(midX, divY2 - 6);
    ctx.moveTo(midX, divY2 + 6);
    ctx.lineTo(midX, footDivY - 8);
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

function downloadWrappedPng() {
  const canvas = document.getElementById('wrappedCanvas');
  if (!canvas) return;
  try {
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const rawYLbl = wrappedYearValue === 'all' ? 'all' : String(wrappedYearValue || selectedYear).replace(/,/g, '-');
    const isMultiWrap = wrappedYearValue !== 'all' && parseYearSpecList(wrappedYearValue || selectedYear).length > 1;
    const yLbl = rawYLbl;
    const mSuffix = (wrappedYearValue !== 'all' && !isMultiWrap && wrappedEndMonth < 12) ? `_1-${wrappedEndMonth}m` : '';
    a.href = url;
    const filePrefix = wrappedPage === 'workload' ? 'yukimi_workload' : 'yukimi_wrapped';
    a.download = `${filePrefix}_${yLbl}${mSuffix}_${wrappedLayout}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('Result画像を保存しました');
  } catch (e) {
    console.error('PNG export failed:', e);
    showToast('⚠️ 画像の書き出しに失敗しました');
  }
}
