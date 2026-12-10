// =========================================================================
// 18. 年間まとめ画像「YUKIMI WRAPPED」1枚書き出し（高解像度Canvas描画）
// =========================================================================
let wrappedLayout = 'landscape'; // 'landscape' (16:9) | 'portrait' (4:5)
let wrappedTheme = 'royal';      // 'royal' | 'aurora' | 'crystal'
let wrappedShowAvgLine = true;
let wrappedYearValue = null;
let wrappedEndMonth = 12;

const WRAPPED_THEMES = {
  royal: {
    bgStops: ['#120826', '#24104a', '#160b2e'],
    orbA: 'rgba(168, 85, 247, 0.30)',
    orbB: 'rgba(236, 72, 153, 0.24)',
    orbC: 'rgba(56, 189, 248, 0.16)',
    cardBg: 'rgba(255, 255, 255, 0.065)',
    cardBorder: 'rgba(216, 180, 254, 0.20)',
    heroCardBg: 'rgba(147, 51, 234, 0.18)',
    heroCardBorder: 'rgba(216, 180, 254, 0.36)',
    divider: 'rgba(216, 180, 254, 0.20)',
    pillBg: 'rgba(255, 255, 255, 0.11)',
    pillText: '#f3e8ff',
    titleText: '#ffffff',
    subText: '#c4b5fd',
    mutedText: '#94a3b8',
    valueText: '#ffffff',
    accent1: '#c084fc',
    accent2: '#f472b6',
    accent3: '#38bdf8',
    accent4: '#fbbf24',
    accent5: '#34d399',
    barBase: 'rgba(192, 132, 252, 0.78)',
    barPeak: '#f472b6',
    barGrid: 'rgba(255, 255, 255, 0.10)',
    lineAvg: '#fbbf24'
  },
  aurora: {
    bgStops: ['#1e1b4b', '#4c1d95', '#831843'],
    orbA: 'rgba(56, 189, 248, 0.28)',
    orbB: 'rgba(244, 114, 182, 0.30)',
    orbC: 'rgba(167, 139, 250, 0.24)',
    cardBg: 'rgba(15, 23, 42, 0.30)',
    cardBorder: 'rgba(255, 255, 255, 0.22)',
    heroCardBg: 'rgba(255, 255, 255, 0.11)',
    heroCardBorder: 'rgba(249, 168, 212, 0.42)',
    divider: 'rgba(255, 255, 255, 0.22)',
    pillBg: 'rgba(255, 255, 255, 0.15)',
    pillText: '#ffffff',
    titleText: '#ffffff',
    subText: '#fbcfe8',
    mutedText: '#cbd5e1',
    valueText: '#ffffff',
    accent1: '#e879f9',
    accent2: '#38bdf8',
    accent3: '#fbbf24',
    accent4: '#f472b6',
    accent5: '#6ee7b7',
    barBase: 'rgba(232, 121, 249, 0.78)',
    barPeak: '#38bdf8',
    barGrid: 'rgba(255, 255, 255, 0.12)',
    lineAvg: '#fde047'
  },
  crystal: {
    bgStops: ['#faf5ff', '#f3e8ff', '#eff6ff'],
    orbA: 'rgba(168, 85, 247, 0.16)',
    orbB: 'rgba(236, 72, 153, 0.14)',
    orbC: 'rgba(14, 165, 233, 0.14)',
    cardBg: 'rgba(255, 255, 255, 0.90)',
    cardBorder: 'rgba(147, 51, 234, 0.18)',
    heroCardBg: 'rgba(255, 255, 255, 0.95)',
    heroCardBorder: 'rgba(147, 51, 234, 0.32)',
    divider: 'rgba(147, 51, 234, 0.16)',
    pillBg: 'rgba(147, 51, 234, 0.10)',
    pillText: '#6b21a8',
    titleText: '#1e1b2e',
    subText: '#6b21a8',
    mutedText: '#64748b',
    valueText: '#1e1b2e',
    accent1: '#7c3aed',
    accent2: '#db2777',
    accent3: '#0284c7',
    accent4: '#d97706',
    accent5: '#059669',
    barBase: 'rgba(124, 58, 237, 0.76)',
    barPeak: '#ec4899',
    barGrid: 'rgba(100, 116, 139, 0.15)',
    lineAvg: '#d97706'
  }
};

function openWrappedModal() {
  const modal = document.getElementById('wrappedModal');
  if (!modal) return;
  const sel = document.getElementById('wrappedYearSelect');
  const years = getAvailableYears();
  if (sel) {
    sel.innerHTML = years.map(y => `<option value="${y}">${y}年</option>`).join('') +
      `<option value="all">全期間（通算）</option>`;
    wrappedYearValue = (selectedYear === 'all' || years.includes(Number(selectedYear)))
      ? String(selectedYear)
      : String(years[0]);
    sel.value = wrappedYearValue;
  } else {
    wrappedYearValue = String(selectedYear);
  }
  const mSel = document.getElementById('wrappedEndMonthSelect');
  if (mSel) {
    mSel.value = String(wrappedEndMonth || 12);
    mSel.classList.toggle('hidden', wrappedYearValue === 'all');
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
  if (mSel) mSel.classList.toggle('hidden', wrappedYearValue === 'all');
  renderWrappedCanvas();
}

function onWrappedEndMonthChange() {
  const mSel = document.getElementById('wrappedEndMonthSelect');
  if (mSel) wrappedEndMonth = Math.max(1, Math.min(12, Number(mSel.value) || 12));
  renderWrappedCanvas();
}

function setWrappedLayout(layout) {
  wrappedLayout = layout === 'portrait' ? 'portrait' : 'landscape';
  updateWrappedControlButtons();
  renderWrappedCanvas();
}

function setWrappedTheme(theme) {
  if (WRAPPED_THEMES[theme]) wrappedTheme = theme;
  updateWrappedControlButtons();
  renderWrappedCanvas();
}

function toggleWrappedAvgLine() {
  wrappedShowAvgLine = !wrappedShowAvgLine;
  updateWrappedControlButtons();
  renderWrappedCanvas();
}

function updateWrappedControlButtons() {
  const activeCls = 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-700 text-white shadow-sm transition cursor-pointer whitespace-nowrap';
  const idleCls = 'px-2.5 py-1 rounded-lg text-[11px] font-bold text-purple-800 hover:bg-purple-100 transition cursor-pointer whitespace-nowrap';

  const bL = document.getElementById('wrLayoutBtn-landscape');
  const bP = document.getElementById('wrLayoutBtn-portrait');
  if (bL) bL.className = wrappedLayout === 'landscape' ? activeCls : idleCls;
  if (bP) bP.className = wrappedLayout === 'portrait' ? activeCls : idleCls;

  ['royal', 'aurora', 'crystal'].forEach(t => {
    const b = document.getElementById(`wrThemeBtn-${t}`);
    if (b) b.className = wrappedTheme === t ? activeCls : idleCls;
  });

  const bAvg = document.getElementById('wrAvgToggleBtn');
  if (bAvg) {
    bAvg.className = wrappedShowAvgLine
      ? 'px-2.5 py-1 rounded-xl text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 transition cursor-pointer whitespace-nowrap'
      : 'px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200 transition cursor-pointer whitespace-nowrap';
    bAvg.textContent = wrappedShowAvgLine ? '📏 平均線：ON' : '📏 平均線：OFF';
  }
}

function formatSecondsJaFull(totalSec) {
  const sec = Math.max(0, Math.round(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h.toLocaleString()}時間${String(m).padStart(2, '0')}分${String(s).padStart(2, '0')}秒`;
}

function formatSecondsJaHM(totalSec) {
  const totalMin = Math.max(0, Math.round((Number(totalSec) || 0) / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${m}分`;
  return `${h}時間${String(m).padStart(2, '0')}分`;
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

function collectWrappedMetrics(yearVal, endMonthVal = 12) {
  const isAll = yearVal === 'all';
  const targetYear = isAll ? null : Number(yearVal);
  const endM = isAll ? 12 : Math.max(1, Math.min(12, Number(endMonthVal) || 12));
  const filterFn = arr => (arr || []).filter(x => {
    if (!x) return false;
    if (isAll) return true;
    return x.year === targetYear && x.month >= 1 && x.month <= endM;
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

  // 対象期間の日数・月数
  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const todayUtc = Date.UTC(todayYear, now.getMonth(), now.getDate());
  const allCombined = [...streams, ...fulls, ...shorts, ...setlists, ...eventsAll];

  let spanDays = 365;
  let activeMonthsDiv = 12;
  let spanLabel = '1年間';
  let barDiv = 12;

  if (!isAll && targetYear) {
    spanLabel = endM === 12 ? `${targetYear}年` : `1〜${endM}月`;
    const yearStartUtc = Date.UTC(targetYear, 0, 1);
    const monthEndUtc = Date.UTC(targetYear, endM, 0);
    const periodFullDays = Math.max(1, Math.floor((monthEndUtc - yearStartUtc) / 86400000) + 1);

    if (targetYear < todayYear || (targetYear === todayYear && endM < todayMonth)) {
      spanDays = periodFullDays;
      activeMonthsDiv = endM;
      barDiv = endM;
    } else {
      const yearTotalDays = isLeapYear(targetYear) ? 366 : 365;
      let latestUtc = -Infinity;
      let maxM = 0;
      allCombined.forEach(x => {
        if (!x || x.year !== targetYear || !x.month || x.month > endM) return;
        const t = Date.UTC(targetYear, x.month - 1, x.day || 1);
        if (targetYear === todayYear && t > todayUtc) return;
        if (t > latestUtc) latestUtc = t;
        if (x.month > maxM) maxM = x.month;
      });
      if (latestUtc === -Infinity) {
        latestUtc = targetYear === todayYear ? Math.min(todayUtc, monthEndUtc) : monthEndUtc;
        maxM = targetYear === todayYear ? Math.min(todayMonth, endM) : endM;
      }
      spanDays = Math.min(periodFullDays, Math.max(1, Math.floor((latestUtc - yearStartUtc) / 86400000) + 1));
      activeMonthsDiv = Math.max(0.1, 12 * (spanDays / yearTotalDays));
      barDiv = Math.max(1, Math.min(endM, maxM || endM));
    }
  } else {
    let minUtc = Infinity;
    let maxUtc = -Infinity;
    const ySet = new Set();
    allCombined.forEach(x => {
      if (!x || !x.year || !x.month) return;
      if (x.year >= MIN_VISUAL_YEAR) ySet.add(x.year);
      const t = Date.UTC(x.year, x.month - 1, x.day || 1);
      if (t <= todayUtc) {
        if (t < minUtc) minUtc = t;
        if (t > maxUtc) maxUtc = t;
      }
    });
    const yrCnt = Math.max(1, ySet.size);
    spanLabel = `全${yrCnt}年間`;
    if (minUtc !== Infinity && maxUtc !== -Infinity) {
      spanDays = Math.max(1, Math.floor((maxUtc - minUtc) / 86400000) + 1);
    } else {
      spanDays = Math.round(yrCnt * 365.25);
    }
    activeMonthsDiv = Math.max(1, spanDays / (365.2425 / 12));
    barDiv = 12;
  }

  const daysEquiv = totalHours / 24;
  const spanTotalHours = spanDays * 24;
  const yearSharePct = spanTotalHours > 0 ? (totalHours / spanTotalHours) * 100 : 0;
  const dailyAvgSec = Math.round(totalSec / Math.max(1, spanDays));

  // 1. 配信 月別・時間帯別（朝〜深夜）積み上げ集計
  const streamChart = buildWrappedStreamTimeSeries(streams);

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
    if (isAll) {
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
    : (endM < 12 ? `${targetYear}年 1〜${endM}月 活動まとめレポート` : `${targetYear}年 年間活動まとめレポート`);

  return {
    isAll,
    endM,
    activeEndMonth: isAll ? 12 : endM,
    spanDays,
    spanLabel,
    yearLabel: isAll ? 'ALL TIME' : `${targetYear}`,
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
    songsTotalCount: setlists.length,
    bestStreak,
    streamChart,
    streamChartAvg: calcChartAvg(streamChart.monthlyTotals, totalHours),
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
    avgLabelPrefix: isAll ? '合算平均' : '月平均'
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

function drawWrappedBackground(ctx, W, H, th) {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, th.bgStops[0]);
  grad.addColorStop(0.52, th.bgStops[1]);
  grad.addColorStop(1, th.bgStops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const orbs = [
    { x: W * 0.14, y: H * 0.16, r: W * 0.34, col: th.orbA },
    { x: W * 0.86, y: H * 0.22, r: W * 0.32, col: th.orbB },
    { x: W * 0.55, y: H * 0.88, r: W * 0.36, col: th.orbC }
  ];
  orbs.forEach(o => {
    const rg = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
    rg.addColorStop(0, o.col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  });
}

// =========================================================================
// コンパクトKPIカード群（上下均等バランス配置）
// =========================================================================
function drawCompactStreamingKpi(ctx, x, y, w, h, m, th, compact = false) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  fillStrokeCard(ctx, x, y, w, h, 20, th.heroCardBg, th.heroCardBorder, 1.8);

  const px = compact ? 18 : 20;
  ctx.fillStyle = th.accent1;
  ctx.font = `800 ${compact ? 14 : 15}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('🎙️ 配信 STREAMING', x + px, y + 13);

  ctx.fillStyle = th.mutedText;
  ctx.font = `700 ${compact ? 11.5 : 12.5}px ${fontFam}`;
  ctx.textAlign = 'right';
  ctx.fillText(`月平均 ${m.streamMonthlyAvg.toFixed(1)}回 · ${m.hoursMonthlyAvg.toFixed(1)}h`, x + w - px, y + 15);

  const pH = compact ? 28 : 30;
  const pY = y + h - pH - 12;
  const valAreaTop = y + 34;
  const valAreaBot = pY - 8;
  const valCenterY = (valAreaTop + valAreaBot) / 2;
  const valY = Math.round(valCenterY - (compact ? 31 : 36));
  const splitX = x + Math.round(w * 0.58);

  // 左：総配信時間
  ctx.fillStyle = th.valueText;
  ctx.font = `900 ${compact ? 42 : 48}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const hrsStr = m.totalHours.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  ctx.fillText(hrsStr, x + px, valY);
  const hrsW = ctx.measureText(hrsStr).width;

  ctx.fillStyle = th.subText;
  ctx.font = `800 ${compact ? 16 : 18}px ${fontFam}`;
  ctx.fillText('時間', x + px + hrsW + 6, valY + (compact ? 21 : 24));

  ctx.fillStyle = th.accent1;
  ctx.font = `700 ${compact ? 12.5 : 13.5}px ${fontFam}`;
  ctx.fillText(m.totalHMSJa, x + px, valY + (compact ? 47 : 54));

  // 中央線
  ctx.strokeStyle = th.divider;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(splitX, valY + 4);
  ctx.lineTo(splitX, valY + (compact ? 62 : 70));
  ctx.stroke();

  // 右：配信回数
  const rx = splitX + (compact ? 16 : 18);
  ctx.fillStyle = th.valueText;
  ctx.font = `900 ${compact ? 40 : 46}px ${fontFam}`;
  const cntStr = m.streamCount.toLocaleString();
  ctx.fillText(cntStr, rx, valY + 1);
  const cntW = ctx.measureText(cntStr).width;

  ctx.fillStyle = th.subText;
  ctx.font = `800 ${compact ? 15 : 17}px ${fontFam}`;
  ctx.fillText('回', rx + cntW + 6, valY + (compact ? 21 : 24));

  ctx.fillStyle = th.mutedText;
  ctx.font = `700 ${compact ? 12 : 13}px ${fontFam}`;
  ctx.fillText(`1回平均 ${formatSecondsHMS(m.avgSecPerStream)}`, rx, valY + (compact ? 47 : 54));

  // 下段：3つの換算バッジ
  const pills = [
    `📅 丸${m.daysEquiv.toFixed(1)}日分`,
    `⏳ ${m.spanLabel}の ${m.yearSharePct.toFixed(1)}%`,
    `🕒 1日平均 ${m.dailyAvgJa}`
  ];
  const pGap = 8;
  const pW = (w - px * 2 - pGap * 2) / 3;

  pills.forEach((txt, idx) => {
    const bx = x + px + idx * (pW + pGap);
    fillStrokeCard(ctx, bx, pY, pW, pH, pH / 2, th.pillBg, th.cardBorder, 1);
    ctx.fillStyle = th.pillText;
    ctx.font = `800 ${compact ? 11.5 : 12.5}px ${fontFam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitCanvasText(ctx, txt, pW - 12), bx + pW / 2, pY + pH / 2 + 0.5);
  });
}

function layoutBreakdownRows(ctx, items, maxW, fontStr, maxRows = 2) {
  ctx.font = fontStr;
  const rows = [];
  let curRow = [];
  let curW = 0;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const lbl = `${it.label} ${it.valText}`;
    const itemW = 14 + ctx.measureText(lbl).width + 14;
    if (curRow.length > 0 && curW + itemW > maxW) {
      if (rows.length + 1 < maxRows) {
        rows.push(curRow);
        curRow = [{ ...it, lbl, itemW }];
        curW = itemW;
      } else {
        const restCnt = items.length - i;
        const moreTxt = `+他${restCnt}種`;
        curRow.push({ isMore: true, lbl: moreTxt, itemW: ctx.measureText(moreTxt).width + 6 });
        break;
      }
    } else {
      curRow.push({ ...it, lbl, itemW });
      curW += itemW;
    }
  }
  if (curRow.length) rows.push(curRow);
  return rows;
}

function drawCompactActivityKpi(ctx, x, y, w, h, opts, th, compact = false) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  fillStrokeCard(ctx, x, y, w, h, 20, th.cardBg, th.cardBorder, 1.5);

  const px = compact ? 18 : 18;
  // 1. ヘッダー行
  ctx.fillStyle = opts.accentColor;
  ctx.font = `800 ${compact ? 14.5 : 15}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(opts.title, x + px, y + 14);

  if (opts.topRight) {
    ctx.fillStyle = th.mutedText;
    ctx.font = `700 ${compact ? 12 : 12.5}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.fillText(opts.topRight, x + w - px, y + 16);
  }

  // 2. 下段内訳の必要行数を事前計測して、上下の領域比率を均等に最適化
  const items = opts.breakdownItems || [];
  const brkFontSize = compact ? 13 : 13;
  const brkFont = `700 ${brkFontSize}px ${fontFam}`;
  const brkRows = items.length ? layoutBreakdownRows(ctx, items, w - px * 2, brkFont, 2) : [];
  const footerH = brkRows.length >= 2 ? (compact ? 54 : 58) : (compact ? 40 : 44);
  const divY = y + h - footerH;

  // 3. 中央数値エリア（ヘッダー下〜仕切り線のちょうど縦中央に配置）
  const headerBottom = y + 36;
  const centerY = (headerBottom + divY) / 2;
  const numSize = compact ? 48 : 48;

  ctx.fillStyle = th.valueText;
  ctx.font = `900 ${numSize}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.valueStr, x + px, centerY + 1);
  const vw = ctx.measureText(opts.valueStr).width;

  ctx.fillStyle = th.mutedText;
  ctx.font = `800 ${compact ? 17 : 18}px ${fontFam}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.unit, x + px + vw + 7, centerY + 9);

  // 右側：ペース換算ピル（Full・Shortのみ、数値と完全に縦中央揃え）
  if (opts.pacePill) {
    ctx.font = `800 ${compact ? 13 : 12.5}px ${fontFam}`;
    const pText = `📆 ${opts.pacePill}`;
    const pW = Math.min(w - px * 2 - vw - 44, ctx.measureText(pText).width + 24);
    const pH = compact ? 32 : 30;
    const pX = x + w - px - pW;
    const pY = centerY - pH / 2;
    fillStrokeCard(ctx, pX, pY, pW, pH, pH / 2, th.pillBg, th.cardBorder, 1);
    ctx.fillStyle = th.pillText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitCanvasText(ctx, pText, pW - 14), pX + pW / 2, pY + pH / 2 + 0.5);
  }

  // 4. 仕切り線
  ctx.strokeStyle = th.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + px, divY);
  ctx.lineTo(x + w - px, divY);
  ctx.stroke();

  // 5. 下段：種別内訳（領域の縦中央に美しく配置）
  if (!brkRows.length) {
    ctx.fillStyle = th.mutedText;
    ctx.font = brkFont;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('データなし', x + px, divY + footerH / 2);
  } else {
    ctx.font = brkFont;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const maxRight = x + w - px;
    const rowStep = brkRows.length >= 2 ? 22 : 0;
    const firstRowCy = brkRows.length >= 2
      ? divY + footerH / 2 - rowStep / 2
      : divY + footerH / 2;

    brkRows.forEach((rowItems, rIdx) => {
      const cy = firstRowCy + rIdx * rowStep;
      let cx = x + px;
      rowItems.forEach(it => {
        if (it.isMore) {
          ctx.fillStyle = th.mutedText;
          ctx.fillText(it.lbl, cx, cy);
          return;
        }
        ctx.beginPath();
        ctx.arc(cx + 4.5, cy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = it.color || opts.accentColor;
        ctx.fill();

        ctx.fillStyle = th.titleText;
        const fitted = fitCanvasText(ctx, it.lbl, maxRight - (cx + 13));
        ctx.fillText(fitted, cx + 13, cy + 0.5);
        cx += 13 + ctx.measureText(fitted).width + 14;
      });
    });
  }
}

// =========================================================================
// 4大月別棒グラフ共通描画
// - 横軸ラベルは常に1月〜12月まで表示
// - 棒と平均値は選択された終了月（activeEndMonth）までで表示
// - 平均線は点線のみ描画（数値ラベルは右上のみ表示）
// =========================================================================
function drawMonthlyActivityChart(ctx, x, y, w, h, cfg, th, compact = false) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  fillStrokeCard(ctx, x, y, w, h, 22, th.cardBg, th.cardBorder, 1.5);

  const px = compact ? 18 : 24;
  ctx.fillStyle = th.titleText;
  ctx.font = `800 ${compact ? 16 : 18.5}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(cfg.title, x + px, y + (compact ? 15 : 18));

  if (cfg.avgVal > 0) {
    ctx.fillStyle = cfg.accentColor || th.accent2;
    ctx.font = `800 ${compact ? 12.5 : 14}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${cfg.avgLabelPrefix} ${cfg.avgVal.toFixed(1)}${cfg.unit}`, x + w - px, y + (compact ? 18 : 20));
  }

  // 2行目：ミニ凡例
  const legY = y + (compact ? 39 : 46);
  const stackSeries = Array.isArray(cfg.series) ? cfg.series : [];
  const legendList = Array.isArray(cfg.legendSeries) ? cfg.legendSeries : stackSeries;
  const hasStack = stackSeries.length > 0;

  if (legendList.length > 0) {
    let lx = x + px;
    const maxLx = x + w - px;
    ctx.font = `700 ${compact ? 11 : 12}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (let i = 0; i < legendList.length; i++) {
      const s = legendList[i];
      const valLbl = cfg.fixed1 ? `${Math.round(s.total)}h` : String(s.total);
      const txt = `${s.label} (${valLbl})`;
      const need = 12 + ctx.measureText(txt).width + 10;
      if (lx + need > maxLx && i > 0) break;
      ctx.beginPath();
      ctx.arc(lx + 4.5, legY + 6.5, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.fillStyle = th.mutedText;
      ctx.fillText(txt, lx + 11, legY);
      lx += 11 + ctx.measureText(txt).width + 10;
    }
  }

  // プロット領域（横軸ラベルは常に12か月固定、棒は activeEndMonth まで描画）
  const activeEndM = Math.max(1, Math.min(12, cfg.activeEndMonth || 12));
  const plotX = x + px + 4;
  const plotY = y + (compact ? 68 : 78);
  const plotW = w - (px + 4) * 2;
  const plotH = h - (compact ? 104 : 118);

  const totals = (cfg.monthlyTotals || Array(12).fill(0)).map((v, idx) => idx < activeEndM ? v : 0);
  const maxValData = Math.max(0, ...totals);
  const maxNeeded = Math.max(
    cfg.minYMax || 4,
    maxValData * 1.15,
    (wrappedShowAvgLine && cfg.avgVal > 0) ? cfg.avgVal * 1.25 : 0
  );
  const yMax = cfg.fixed1
    ? Math.ceil(maxNeeded / 10) * 10
    : Math.max(4, Math.ceil(maxNeeded));

  // 横グリッド線
  ctx.strokeStyle = th.barGrid;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const gy = plotY + plotH - (plotH * i) / 3;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  }

  const slotW = plotW / 12;
  const barW = Math.min(compact ? 25 : 40, slotW * 0.60);

  for (let mi = 0; mi < 12; mi++) {
    const tot = mi < activeEndM ? (totals[mi] || 0) : 0;
    const cx = plotX + slotW * mi + slotW / 2;
    const bx = cx - barW / 2;

    if (tot > 0) {
      const totalH = Math.max(6, (tot / yMax) * plotH);
      const topY = plotY + plotH - totalH;

      if (hasStack) {
        const segSum = stackSeries.reduce((acc, s) => acc + (s.data[mi] || 0), 0) || tot;
        ctx.save();
        drawRoundedRectPath(ctx, bx, topY, barW, totalH, Math.min(7, barW / 3));
        ctx.clip();
        let curBottom = plotY + plotH;
        stackSeries.forEach(s => {
          const v = s.data[mi] || 0;
          if (v <= 0) return;
          const segH = (v / segSum) * totalH;
          ctx.fillStyle = s.color;
          ctx.fillRect(bx, curBottom - segH, barW, segH + 0.6);
          curBottom -= segH;
        });
        ctx.restore();
      } else {
        drawRoundedRectPath(ctx, bx, topY, barW, totalH, Math.min(7, barW / 3));
        ctx.fillStyle = th.barBase;
        ctx.fill();
      }

      ctx.fillStyle = th.subText;
      ctx.font = `800 ${compact ? 11.5 : 13.5}px ${fontFam}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const valTxt = cfg.fixed1 ? tot.toFixed(0) : String(tot);
      ctx.fillText(valTxt, cx, topY - 4);
    }

    // 月ラベル（常に1月〜12月表示）
    ctx.fillStyle = th.mutedText;
    ctx.font = `700 ${compact ? 11.5 : 13.5}px ${fontFam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${mi + 1}月`, cx, plotY + plotH + 7);
  }

  // 平均線（点線のみ描画・ラベルバッジは右上表示に集約して棒数値との重なりを解消）
  if (wrappedShowAvgLine && cfg.avgVal > 0) {
    const yAvg = plotY + plotH - (cfg.avgVal / yMax) * plotH;
    const avgEndX = plotX + slotW * activeEndM;
    ctx.save();
    ctx.strokeStyle = th.lineAvg;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(plotX, yAvg);
    ctx.lineTo(avgEndX, yAvg);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

function renderWrappedCanvas() {
  const canvas = document.getElementById('wrappedCanvas');
  if (!canvas) return;
  const m = collectWrappedMetrics(wrappedYearValue || selectedYear, wrappedEndMonth);
  const th = WRAPPED_THEMES[wrappedTheme] || WRAPPED_THEMES.royal;
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';

  const isLandscape = wrappedLayout === 'landscape';
  const W = isLandscape ? 1920 : 1080;
  const H = isLandscape ? 1080 : 1350;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  drawWrappedBackground(ctx, W, H, th);

  const pad = isLandscape ? 42 : 34;

  // スッキリ1行ヘッダー（大タイトルなし：左にブランドピル、右に対象期間レポート名）
  const hdrY = isLandscape ? 26 : 22;
  const hdrH = 32;
  fillStrokeCard(ctx, pad, hdrY, 296, hdrH, hdrH / 2, th.pillBg, th.cardBorder, 1);
  ctx.fillStyle = th.pillText;
  ctx.font = `800 13.5px ${fontFam}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('💜 YUKIMI ACTIVITY ANALYTICS', pad + 148, hdrY + hdrH / 2 + 0.5);

  ctx.fillStyle = th.subText;
  ctx.font = `800 ${isLandscape ? 20 : 18}px ${fontFam}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(m.subTitle, W - pad, hdrY + hdrH / 2 + 0.5);

  // KPIカード用データ定義
  const eventKpiOpts = {
    title: '⭐ イベント',
    topRight: `月平均 ${m.eventMonthlyAvg.toFixed(1)}回`,
    valueStr: m.eventCount.toLocaleString(),
    unit: '回',
    accentColor: th.accent4,
    pacePill: '',
    breakdownItems: m.eventChart.series.map(s => ({ label: s.label, valText: `${s.total}回`, color: s.color }))
  };

  const fullKpiOpts = {
    title: '🎵 Full動画',
    topRight: `月平均 ${m.fullMonthlyAvg.toFixed(1)}本`,
    valueStr: m.fullCount.toLocaleString(),
    unit: '本',
    accentColor: th.accent2,
    pacePill: m.fullPaceText,
    breakdownItems: m.fullChart.series.map(s => ({ label: s.label, valText: `${s.total}本`, color: s.color }))
  };

  const shTot = Math.max(1, m.shortCount);
  const shFullPct = m.shortCount > 0 ? Math.round((m.shortFullRelCount / shTot) * 100) : 0;
  const shOnlyPct = m.shortCount > 0 ? 100 - shFullPct : 0;
  const shortKpiOpts = {
    title: '💿 Short動画',
    topRight: `月平均 ${m.shortMonthlyAvg.toFixed(1)}本`,
    valueStr: m.shortCount.toLocaleString(),
    unit: '本',
    accentColor: th.accent3,
    pacePill: m.shortPaceText,
    breakdownItems: [
      { label: 'Full関連', valText: `${m.shortFullRelCount}本(${shFullPct}%)`, color: getShortCatColor('Full関連') },
      { label: 'Shortのみ', valText: `${m.shortOnlyCount}本(${shOnlyPct}%)`, color: getShortCatColor('Shortのみ') }
    ]
  };

  // 4大月別棒グラフデータ定義
  const chartStream = {
    title: '⏱️ 月別 配信時間 (h)（時間帯別）',
    monthlyTotals: m.streamChart.monthlyTotals,
    activeEndMonth: m.activeEndMonth,
    avgVal: m.streamChartAvg,
    avgLabelPrefix: m.avgLabelPrefix,
    unit: 'h',
    fixed1: true,
    accentColor: th.accent1,
    minYMax: 20,
    series: m.streamChart.series,
    legendSeries: m.streamChart.legendSeries
  };

  const chartFull = {
    title: '🎵 月別 Full動画投稿数 (本)',
    monthlyTotals: m.fullChart.monthlyTotals,
    activeEndMonth: m.activeEndMonth,
    avgVal: m.fullChartAvg,
    avgLabelPrefix: m.avgLabelPrefix,
    unit: '本',
    fixed1: false,
    accentColor: th.accent2,
    minYMax: 4,
    series: m.fullChart.series
  };

  const chartEvent = {
    title: '⭐ 月別 イベント回数 (回)',
    monthlyTotals: m.eventChart.monthlyTotals,
    activeEndMonth: m.activeEndMonth,
    avgVal: m.eventChartAvg,
    avgLabelPrefix: m.avgLabelPrefix,
    unit: '回',
    fixed1: false,
    accentColor: th.accent4,
    minYMax: 4,
    series: m.eventChart.series
  };

  const chartShort = {
    title: '💿 月別 Short動画投稿数 (本)',
    monthlyTotals: m.shortChart.monthlyTotals,
    activeEndMonth: m.activeEndMonth,
    avgVal: m.shortChartAvg,
    avgLabelPrefix: m.avgLabelPrefix,
    unit: '本',
    fixed1: false,
    accentColor: th.accent3,
    minYMax: 5,
    series: m.shortChart.series
  };

  if (isLandscape) {
    // ---------------------------------------------------------------------
    // 16:9 横型レイアウト (1920 x 1080)
    // ---------------------------------------------------------------------
    const contentW = W - pad * 2;
    const gap = 16;

    const kpiY = hdrY + hdrH + 18;
    const kpiH = 180;
    const streamW = 620;
    const otherW = (contentW - streamW - gap * 3) / 3;

    drawCompactStreamingKpi(ctx, pad, kpiY, streamW, kpiH, m, th, false);
    drawCompactActivityKpi(ctx, pad + streamW + gap, kpiY, otherW, kpiH, eventKpiOpts, th, false);
    drawCompactActivityKpi(ctx, pad + streamW + gap * 2 + otherW, kpiY, otherW, kpiH, fullKpiOpts, th, false);
    drawCompactActivityKpi(ctx, pad + streamW + gap * 3 + otherW * 2, kpiY, otherW, kpiH, shortKpiOpts, th, false);

    const gridY = kpiY + kpiH + gap;
    const gridAvailH = H - gridY - 44;
    const chartH = (gridAvailH - gap) / 2;
    const chartW = (contentW - gap) / 2;

    drawMonthlyActivityChart(ctx, pad, gridY, chartW, chartH, chartStream, th, false);
    drawMonthlyActivityChart(ctx, pad + chartW + gap, gridY, chartW, chartH, chartFull, th, false);
    drawMonthlyActivityChart(ctx, pad, gridY + chartH + gap, chartW, chartH, chartEvent, th, false);
    drawMonthlyActivityChart(ctx, pad + chartW + gap, gridY + chartH + gap, chartW, chartH, chartShort, th, false);
  } else {
    // ---------------------------------------------------------------------
    // 4:5 縦型レイアウト (1080 x 1350)
    // 上段KPI：1段目(152px)=配信・Full動画 ／ 2段目(134px)=イベント・Short動画
    // 中下段2×2グラフ：左上:配信 / 右上:Full動画 / 左下:イベント / 右下:Short動画
    // ---------------------------------------------------------------------
    const contentW = W - pad * 2;
    const gap = 14;
    const halfW = (contentW - gap) / 2;

    const kpi1Y = hdrY + hdrH + 16;
    const kpi1H = 152;
    drawCompactStreamingKpi(ctx, pad, kpi1Y, halfW, kpi1H, m, th, true);
    drawCompactActivityKpi(ctx, pad + halfW + gap, kpi1Y, halfW, kpi1H, fullKpiOpts, th, true);

    const kpi2Y = kpi1Y + kpi1H + gap;
    const kpi2H = 136;
    drawCompactActivityKpi(ctx, pad, kpi2Y, halfW, kpi2H, eventKpiOpts, th, true);
    drawCompactActivityKpi(ctx, pad + halfW + gap, kpi2Y, halfW, kpi2H, shortKpiOpts, th, true);

    const gridY = kpi2Y + kpi2H + gap;
    const gridAvailH = H - gridY - 42;
    const chartH = (gridAvailH - gap) / 2;

    drawMonthlyActivityChart(ctx, pad, gridY, halfW, chartH, chartStream, th, true);
    drawMonthlyActivityChart(ctx, pad + halfW + gap, gridY, halfW, chartH, chartFull, th, true);
    drawMonthlyActivityChart(ctx, pad, gridY + chartH + gap, halfW, chartH, chartEvent, th, true);
    drawMonthlyActivityChart(ctx, pad + halfW + gap, gridY + chartH + gap, halfW, chartH, chartShort, th, true);
  }

  // フッター
  ctx.fillStyle = th.mutedText;
  ctx.font = `700 13.5px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('YUKIMI ACTIVITY ANALYTICS', pad, H - 14);

  ctx.textAlign = 'right';
  ctx.fillText(`Generated ${new Date().toISOString().slice(0, 10)}`, W - pad, H - 14);
}

function downloadWrappedPng() {
  const canvas = document.getElementById('wrappedCanvas');
  if (!canvas) return;
  try {
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const yLbl = wrappedYearValue === 'all' ? 'all' : (wrappedYearValue || selectedYear);
    const mSuffix = (wrappedYearValue !== 'all' && wrappedEndMonth < 12) ? `_1-${wrappedEndMonth}m` : '';
    a.href = url;
    a.download = `yukimi_wrapped_${yLbl}${mSuffix}_${wrappedLayout}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('📸 YUKIMI WRAPPED画像を保存しました！');
  } catch (e) {
    console.error('PNG export failed:', e);
    showToast('⚠️ 画像の書き出しに失敗しました');
  }
}
