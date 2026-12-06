// =========================================================================
// 18. 年間まとめ画像「YUKIMI WRAPPED」1枚書き出し（高解像度Canvas描画）
// =========================================================================
let wrappedLayout = 'landscape'; // 'landscape' (16:9) | 'portrait' (4:5)
let wrappedTheme = 'royal';      // 'royal' | 'aurora' | 'crystal'
let wrappedShowAvgLine = true;
let wrappedYearValue = null;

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
    lineAvg: '#fbbf24',
    avgBadgeBg: 'rgba(15, 23, 42, 0.78)'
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
    lineAvg: '#fde047',
    avgBadgeBg: 'rgba(15, 23, 42, 0.78)'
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
    lineAvg: '#d97706',
    avgBadgeBg: 'rgba(255, 255, 255, 0.92)'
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

function collectWrappedMetrics(yearVal) {
  const isAll = yearVal === 'all';
  const targetYear = isAll ? null : Number(yearVal);
  const filterFn = arr => (arr || []).filter(x => isAll || x.year === targetYear);

  const streams = filterFn(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  const fulls = filterFn(appData.fullVideos).filter(v => !isFullVideoExcluded(v));
  const shorts = filterFn(appData.shortVideos).filter(v => !v.isExcluded);
  const singingStreams = streams.filter(isSingingStream);
  const setlists = filterFn(appData.setlist).filter(r => !isSetlistRowExcluded(r));
  // イベントは特典会も含めて集計
  const eventsAll = filterFn(appData.events);

  const totalSec = streams.reduce((a, b) => a + getStreamSeconds(b), 0);
  const totalHours = totalSec / 3600;
  const avgSecPerStream = validStreams.length ? Math.round(totalSec / validStreams.length) : 0;

  // 対象期間の日数・月数（進行中の年は最新データ日まで、過去年は丸1年）
  const now = new Date();
  const todayYear = now.getFullYear();
  const todayUtc = Date.UTC(todayYear, now.getMonth(), now.getDate());
  const allCombined = [...streams, ...fulls, ...shorts, ...setlists, ...eventsAll];

  let spanDays = 365;
  let activeMonthsDiv = 12;
  let spanLabel = '1年間';
  let latestMonthInYear = 12;

  if (!isAll && targetYear) {
    spanLabel = `${targetYear}年`;
    if (targetYear < todayYear) {
      spanDays = isLeapYear(targetYear) ? 366 : 365;
      activeMonthsDiv = 12;
      latestMonthInYear = 12;
    } else {
      const yearStartUtc = Date.UTC(targetYear, 0, 1);
      const yearTotalDays = isLeapYear(targetYear) ? 366 : 365;
      let latestUtc = -Infinity;
      let maxM = 0;
      allCombined.forEach(x => {
        if (!x || x.year !== targetYear || !x.month) return;
        const t = Date.UTC(targetYear, x.month - 1, x.day || 1);
        if (targetYear === todayYear && t > todayUtc) return;
        if (t > latestUtc) latestUtc = t;
        if (x.month > maxM) maxM = x.month;
      });
      if (latestUtc === -Infinity) {
        latestUtc = targetYear === todayYear ? todayUtc : Date.UTC(targetYear, 11, 31);
        maxM = targetYear === todayYear ? (now.getMonth() + 1) : 12;
      }
      spanDays = Math.min(yearTotalDays, Math.max(1, Math.floor((latestUtc - yearStartUtc) / 86400000) + 1));
      latestMonthInYear = Math.max(1, maxM);
      activeMonthsDiv = 12 * (spanDays / yearTotalDays);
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
  }

  const daysEquiv = totalHours / 24;
  const spanTotalHours = spanDays * 24;
  const yearSharePct = spanTotalHours > 0 ? (totalHours / spanTotalHours) * 100 : 0;
  const dailyAvgSec = Math.round(totalSec / Math.max(1, spanDays));

  // 1. 配信 月別集計
  const monthlySec = Array(12).fill(0);
  streams.forEach(s => {
    if (s.month >= 1 && s.month <= 12) monthlySec[s.month - 1] += getStreamSeconds(s);
  });
  const monthlyHours = monthlySec.map(sec => Math.round((sec / 3600) * 10) / 10);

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

  // グラフ平均線用の割数
  const calcChartAvg = (monthlyTotals, totalVal) => {
    if (isAll) {
      const activeBars = monthlyTotals.filter(v => v > 0).length;
      return activeBars > 0 ? monthlyTotals.reduce((a, b) => a + b, 0) / activeBars : 0;
    }
    const barDiv = targetYear < todayYear ? 12 : latestMonthInYear;
    return barDiv > 0 ? totalVal / barDiv : 0;
  };

  // 最長連続配信日数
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

  const isPartialYear = !isAll && targetYear >= todayYear && latestMonthInYear < 12;

  return {
    isAll,
    isPartialYear,
    latestMonthInYear,
    spanDays,
    spanLabel,
    yearLabel: isAll ? 'ALL TIME' : `${targetYear}`,
    subTitle: isAll
      ? '全期間 活動まとめレポート'
      : (isPartialYear ? `${targetYear}年 活動まとめレポート（〜${latestMonthInYear}月）` : `${targetYear}年 年間活動まとめレポート`),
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
    monthlyHours,
    streamChartAvg: calcChartAvg(monthlyHours, totalHours),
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
// コンパクトKPIカード群（上段：配信 → イベント → Full動画 → Short動画）
// =========================================================================
function drawCompactStreamingKpi(ctx, x, y, w, h, m, th, compact = false) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  fillStrokeCard(ctx, x, y, w, h, 20, th.heroCardBg, th.heroCardBorder, 1.8);

  const px = compact ? 16 : 20;
  ctx.fillStyle = th.accent1;
  ctx.font = `800 ${compact ? 14 : 15}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('🎙️ 配信 STREAMING', x + px, y + 13);

  ctx.fillStyle = th.mutedText;
  ctx.font = `700 ${compact ? 11.5 : 12.5}px ${fontFam}`;
  ctx.textAlign = 'right';
  ctx.fillText(`月平均 ${m.streamMonthlyAvg.toFixed(1)}回 · ${m.hoursMonthlyAvg.toFixed(1)}h`, x + w - px, y + 15);

  const valY = y + (compact ? 38 : 42);
  const splitX = x + Math.round(w * 0.59);

  // 左：総配信時間
  ctx.fillStyle = th.valueText;
  ctx.font = `900 ${compact ? 40 : 48}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const hrsStr = m.totalHours.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  ctx.fillText(hrsStr, x + px, valY);
  const hrsW = ctx.measureText(hrsStr).width;

  ctx.fillStyle = th.subText;
  ctx.font = `800 ${compact ? 16 : 18}px ${fontFam}`;
  ctx.fillText('時間', x + px + hrsW + 6, valY + (compact ? 19 : 24));

  ctx.fillStyle = th.accent1;
  ctx.font = `700 ${compact ? 12.5 : 13.5}px ${fontFam}`;
  ctx.fillText(m.totalHMSJa, x + px, valY + (compact ? 47 : 56));

  // 中央線
  ctx.strokeStyle = th.divider;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(splitX, valY + 4);
  ctx.lineTo(splitX, valY + (compact ? 64 : 74));
  ctx.stroke();

  // 右：配信回数
  const rx = splitX + (compact ? 14 : 18);
  ctx.fillStyle = th.valueText;
  ctx.font = `900 ${compact ? 38 : 46}px ${fontFam}`;
  const cntStr = m.streamCount.toLocaleString();
  ctx.fillText(cntStr, rx, valY + 2);
  const cntW = ctx.measureText(cntStr).width;

  ctx.fillStyle = th.subText;
  ctx.font = `800 ${compact ? 15 : 17}px ${fontFam}`;
  ctx.fillText('回', rx + cntW + 6, valY + (compact ? 19 : 24));

  ctx.fillStyle = th.mutedText;
  ctx.font = `700 ${compact ? 12 : 13}px ${fontFam}`;
  ctx.fillText(`1回平均 ${formatSecondsHMS(m.avgSecPerStream)}`, rx, valY + (compact ? 47 : 56));

  // 下段：3つの換算バッジ（約1/12表記なし）
  const pills = [
    `📅 丸${m.daysEquiv.toFixed(1)}日分`,
    `⏳ ${m.spanLabel}の ${m.yearSharePct.toFixed(1)}%`,
    `🕒 1日平均 ${m.dailyAvgJa}`
  ];
  const pGap = 8;
  const pW = (w - px * 2 - pGap * 2) / 3;
  const pH = compact ? 28 : 30;
  const pY = y + h - pH - 12;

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

function drawCompactActivityKpi(ctx, x, y, w, h, opts, th, compact = false) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  fillStrokeCard(ctx, x, y, w, h, 20, th.cardBg, th.cardBorder, 1.5);

  const px = compact ? 16 : 18;
  // ヘッダー
  ctx.fillStyle = opts.accentColor;
  ctx.font = `800 ${compact ? 14 : 15}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(opts.title, x + px, y + 13);

  if (opts.topRight) {
    ctx.fillStyle = th.mutedText;
    ctx.font = `700 ${compact ? 11.5 : 12}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.fillText(opts.topRight, x + w - px, y + 15);
  }

  // メイン数値
  const numY = y + (compact ? 38 : 42);
  ctx.fillStyle = th.valueText;
  ctx.font = `900 ${compact ? 42 : 48}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(opts.valueStr, x + px, numY);
  const vw = ctx.measureText(opts.valueStr).width;

  ctx.fillStyle = th.mutedText;
  ctx.font = `800 ${compact ? 16 : 18}px ${fontFam}`;
  ctx.fillText(opts.unit, x + px + vw + 6, numY + (compact ? 20 : 24));

  // 右側：ペース換算ピル（Full・Shortのみ表示、イベントは非表示）
  if (opts.pacePill) {
    ctx.font = `800 ${compact ? 12 : 12.5}px ${fontFam}`;
    const pText = `📆 ${opts.pacePill}`;
    const pW = Math.min(w - px * 2 - vw - 42, ctx.measureText(pText).width + 20);
    const pH = compact ? 28 : 30;
    const pX = x + w - px - pW;
    const pY = numY + (compact ? 10 : 12);
    fillStrokeCard(ctx, pX, pY, pW, pH, pH / 2, th.pillBg, th.cardBorder, 1);
    ctx.fillStyle = th.pillText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitCanvasText(ctx, pText, pW - 12), pX + pW / 2, pY + pH / 2 + 0.5);
  }

  // 仕切り線
  const subY = y + h - (compact ? 48 : 54);
  ctx.strokeStyle = th.divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + px, subY - 8);
  ctx.lineTo(x + w - px, subY - 8);
  ctx.stroke();

  // 下段：種別内訳（最大2行まで自動折り返しで全種別を見やすく表示）
  const items = opts.breakdownItems || [];
  if (!items.length) {
    ctx.fillStyle = th.mutedText;
    ctx.font = `700 ${compact ? 12 : 13}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('データなし', x + px, subY + 2);
  } else {
    let cx = x + px;
    let rowIdx = 0;
    const maxRows = 2;
    const lineStep = compact ? 20 : 22;
    const maxRight = x + w - px;
    ctx.font = `700 ${compact ? 12 : 13}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const lbl = `${it.label} ${it.valText}`;
      const itemW = 13 + ctx.measureText(lbl).width + 12;

      if (cx > x + px && cx + itemW > maxRight) {
        if (rowIdx + 1 < maxRows) {
          rowIdx += 1;
          cx = x + px;
        } else {
          const restCnt = items.length - i;
          const moreTxt = `+他${restCnt}種`;
          if (cx + ctx.measureText(moreTxt).width <= maxRight) {
            ctx.fillStyle = th.mutedText;
            ctx.fillText(moreTxt, cx, subY + 2 + rowIdx * lineStep);
          }
          break;
        }
      }

      const ry = subY + 2 + rowIdx * lineStep;
      ctx.beginPath();
      ctx.arc(cx + 5, ry + 7, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = it.color || opts.accentColor;
      ctx.fill();

      ctx.fillStyle = th.titleText;
      const fitted = fitCanvasText(ctx, lbl, maxRight - (cx + 13));
      ctx.fillText(fitted, cx + 13, ry);
      cx += 13 + ctx.measureText(fitted).width + 12;
    }
  }
}

// =========================================================================
// 4大月別棒グラフ共通描画（単色 ＆ 種別積み上げ両対応 ＋ 平均線 ＋ 凡例）
// =========================================================================
function drawMonthlyActivityChart(ctx, x, y, w, h, cfg, th, compact = false) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  fillStrokeCard(ctx, x, y, w, h, 22, th.cardBg, th.cardBorder, 1.5);

  const px = compact ? 18 : 24;
  // タイトル行
  ctx.fillStyle = th.titleText;
  ctx.font = `800 ${compact ? 16 : 18.5}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(cfg.title, x + px, y + (compact ? 15 : 18));

  // 右上：平均のみ表示（最多月表記は削除）
  if (cfg.avgVal > 0) {
    ctx.fillStyle = cfg.accentColor || th.accent2;
    ctx.font = `800 ${compact ? 12.5 : 14}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${cfg.avgLabelPrefix} ${cfg.avgVal.toFixed(1)}${cfg.unit}`, x + w - px, y + (compact ? 18 : 20));
  }

  // 2行目：ミニ凡例（積み上げ時）またはサブメモ（配信時）
  const legY = y + (compact ? 39 : 46);
  const hasLegend = Array.isArray(cfg.series) && cfg.series.length > 0;
  if (hasLegend) {
    let lx = x + px;
    const maxLx = x + w - px;
    ctx.font = `700 ${compact ? 11 : 12}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (let i = 0; i < cfg.series.length; i++) {
      const s = cfg.series[i];
      const txt = `${s.label} (${s.total})`;
      const need = 13 + ctx.measureText(txt).width + 12;
      if (lx + need > maxLx && i > 0) break;
      ctx.beginPath();
      ctx.arc(lx + 4.5, legY + 6.5, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.fillStyle = th.mutedText;
      ctx.fillText(txt, lx + 12, legY);
      lx += 12 + ctx.measureText(txt).width + 12;
    }
  } else if (cfg.subNote) {
    ctx.fillStyle = th.mutedText;
    ctx.font = `700 ${compact ? 11 : 12.5}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(fitCanvasText(ctx, cfg.subNote, w - px * 2), x + px, legY);
  }

  // プロット領域
  const plotX = x + px + 4;
  const plotY = y + (compact ? 68 : 78);
  const plotW = w - (px + 4) * 2;
  const plotH = h - (compact ? 104 : 118);

  const totals = cfg.monthlyTotals || Array(12).fill(0);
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
  const barW = Math.min(compact ? 24 : 38, slotW * 0.60);

  for (let mi = 0; mi < 12; mi++) {
    const tot = totals[mi] || 0;
    const cx = plotX + slotW * mi + slotW / 2;
    const bx = cx - barW / 2;
    const isTop = maxValData > 0 && tot === maxValData;

    if (tot > 0) {
      const totalH = Math.max(6, (tot / yMax) * plotH);
      const topY = plotY + plotH - totalH;

      if (hasLegend) {
        ctx.save();
        drawRoundedRectPath(ctx, bx, topY, barW, totalH, Math.min(7, barW / 3));
        ctx.clip();
        let curBottom = plotY + plotH;
        cfg.series.forEach(s => {
          const v = s.data[mi] || 0;
          if (v <= 0) return;
          const segH = (v / tot) * totalH;
          ctx.fillStyle = s.color;
          ctx.fillRect(bx, curBottom - segH, barW, segH + 0.6);
          curBottom -= segH;
        });
        ctx.restore();
      } else {
        drawRoundedRectPath(ctx, bx, topY, barW, totalH, Math.min(7, barW / 3));
        ctx.fillStyle = isTop ? th.barPeak : th.barBase;
        ctx.fill();
      }

      // 棒の上の数値ラベル
      ctx.fillStyle = (!hasLegend && isTop) ? th.barPeak : th.subText;
      ctx.font = `800 ${compact ? 11.5 : 13.5}px ${fontFam}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const valTxt = cfg.fixed1 ? tot.toFixed(0) : String(tot);
      ctx.fillText(valTxt, cx, topY - 4);
    }

    // 月ラベル
    ctx.fillStyle = th.mutedText;
    ctx.font = `700 ${compact ? 11.5 : 13.5}px ${fontFam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${mi + 1}月`, cx, plotY + plotH + 7);
  }

  // 平均線（4グラフすべて連動）
  if (wrappedShowAvgLine && cfg.avgVal > 0) {
    const yAvg = plotY + plotH - (cfg.avgVal / yMax) * plotH;
    ctx.save();
    ctx.strokeStyle = th.lineAvg;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(plotX, yAvg);
    ctx.lineTo(plotX + plotW, yAvg);
    ctx.stroke();
    ctx.setLineDash([]);

    const lbl = `${cfg.avgLabelPrefix} ${cfg.avgVal.toFixed(1)}${cfg.unit}`;
    ctx.font = `800 ${compact ? 11 : 12.5}px ${fontFam}`;
    const lw = ctx.measureText(lbl).width + 14;
    const lh = compact ? 19 : 21;
    const lx = plotX + plotW - lw;
    const ly = Math.max(plotY - 4, yAvg - lh - 4);
    fillStrokeCard(ctx, lx, ly, lw, lh, lh / 2, th.avgBadgeBg, th.lineAvg, 1);
    ctx.fillStyle = th.lineAvg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, lx + lw / 2, ly + lh / 2 + 0.5);
    ctx.restore();
  }
}

function renderWrappedCanvas() {
  const canvas = document.getElementById('wrappedCanvas');
  if (!canvas) return;
  const m = collectWrappedMetrics(wrappedYearValue || selectedYear);
  const th = WRAPPED_THEMES[wrappedTheme] || WRAPPED_THEMES.royal;
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';

  const isLandscape = wrappedLayout === 'landscape';
  const W = isLandscape ? 1920 : 1080;
  const H = isLandscape ? 1080 : 1350;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  drawWrappedBackground(ctx, W, H, th);

  const pad = isLandscape ? 44 : 36;

  // ヘッダー
  fillStrokeCard(ctx, pad, pad - 10, 296, 30, 15, th.pillBg, th.cardBorder, 1);
  ctx.fillStyle = th.pillText;
  ctx.font = `800 13.5px ${fontFam}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('💜 YUKIMI ACTIVITY ANALYTICS', pad + 148, pad + 5.5);

  ctx.fillStyle = th.titleText;
  ctx.font = `900 ${isLandscape ? 46 : 44}px ${fontFam}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${m.yearLabel} WRAPPED`, pad, pad + 26);

  ctx.fillStyle = th.subText;
  ctx.font = `700 ${isLandscape ? 18 : 16.5}px ${fontFam}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(m.subTitle, W - pad, pad + 40);

  // KPIカード用データ定義（並び順：配信 → イベント → Full動画 → Short動画）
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
  // 左上：配信 / 右上：Full動画 / 左下：イベント / 右下：Short動画
  const chartStream = {
    title: '⏱️ 月別 配信時間 (h)',
    subNote: `配信計 ${m.streamCount}回 (${m.streamPaceText}) · 歌枠 ${m.singingCount}回 (延べ${m.songsTotalCount}曲) · 最長連続 ${m.bestStreak}日`,
    monthlyTotals: m.monthlyHours,
    avgVal: m.streamChartAvg,
    avgLabelPrefix: m.avgLabelPrefix,
    unit: 'h',
    fixed1: true,
    accentColor: th.accent1,
    minYMax: 20,
    series: null
  };

  const chartFull = {
    title: '🎵 月別 Full動画投稿数 (本)',
    monthlyTotals: m.fullChart.monthlyTotals,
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
    // 上段KPI：配信 → イベント → Full動画 → Short動画
    // 中下段2×2グラフ：左上:配信 / 右上:Full動画 / 左下:イベント / 右下:Short動画
    // ---------------------------------------------------------------------
    const contentW = W - pad * 2; // 1832
    const gap = 16;

    const kpiY = 132;
    const kpiH = 180;
    const streamW = 620;
    const otherW = (contentW - streamW - gap * 3) / 3;

    drawCompactStreamingKpi(ctx, pad, kpiY, streamW, kpiH, m, th, false);
    drawCompactActivityKpi(ctx, pad + streamW + gap, kpiY, otherW, kpiH, eventKpiOpts, th, false);
    drawCompactActivityKpi(ctx, pad + streamW + gap * 2 + otherW, kpiY, otherW, kpiH, fullKpiOpts, th, false);
    drawCompactActivityKpi(ctx, pad + streamW + gap * 3 + otherW * 2, kpiY, otherW, kpiH, shortKpiOpts, th, false);

    const gridY = kpiY + kpiH + gap;
    const gridAvailH = H - gridY - 46;
    const chartH = (gridAvailH - gap) / 2;
    const chartW = (contentW - gap) / 2;

    drawMonthlyActivityChart(ctx, pad, gridY, chartW, chartH, chartStream, th, false);
    drawMonthlyActivityChart(ctx, pad + chartW + gap, gridY, chartW, chartH, chartFull, th, false);
    drawMonthlyActivityChart(ctx, pad, gridY + chartH + gap, chartW, chartH, chartEvent, th, false);
    drawMonthlyActivityChart(ctx, pad + chartW + gap, gridY + chartH + gap, chartW, chartH, chartShort, th, false);
  } else {
    // ---------------------------------------------------------------------
    // 4:5 縦型レイアウト (1080 x 1350)
    // 上段KPI：左上:配信 / 右上:イベント / 左下:Full動画 / 右下:Short動画
    // 中下段2×2グラフ：左上:配信 / 右上:Full動画 / 左下:イベント / 右下:Short動画
    // ---------------------------------------------------------------------
    const contentW = W - pad * 2; // 1008
    const gap = 14;
    const halfW = (contentW - gap) / 2;

    const kpiY = 126;
    const kpiH = 166;
    drawCompactStreamingKpi(ctx, pad, kpiY, halfW, kpiH, m, th, true);
    drawCompactActivityKpi(ctx, pad + halfW + gap, kpiY, halfW, kpiH, eventKpiOpts, th, true);
    drawCompactActivityKpi(ctx, pad, kpiY + kpiH + gap, halfW, kpiH, fullKpiOpts, th, true);
    drawCompactActivityKpi(ctx, pad + halfW + gap, kpiY + kpiH + gap, halfW, kpiH, shortKpiOpts, th, true);

    const gridY = kpiY + kpiH * 2 + gap * 2;
    const gridAvailH = H - gridY - 44;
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
  ctx.fillText(`YUKIMI ACTIVITY ANALYTICS · ${m.yearLabel} WRAPPED`, pad, H - 16);

  ctx.textAlign = 'right';
  ctx.fillText(`Generated ${new Date().toISOString().slice(0, 10)}`, W - pad, H - 16);
}

function downloadWrappedPng() {
  const canvas = document.getElementById('wrappedCanvas');
  if (!canvas) return;
  try {
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const yLbl = wrappedYearValue === 'all' ? 'all' : (wrappedYearValue || selectedYear);
    a.href = url;
    a.download = `yukimi_wrapped_${yLbl}_${wrappedLayout}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('📸 YUKIMI WRAPPED画像を保存しました！');
  } catch (e) {
    console.error('PNG export failed:', e);
    showToast('⚠️ 画像の書き出しに失敗しました');
  }
}
