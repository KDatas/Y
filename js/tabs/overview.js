// =========================================================================
// 9. TAB 1: 年間推移（比較年の一括表示切替 ＆ 表示中の折れ線年の合計・月平均表示）
// =========================================================================
let isKpiVisible = true;
function toggleKpiSection() {
  isKpiVisible = !isKpiVisible;
  const sec = document.getElementById('kpiSection');
  const chev = document.getElementById('kpiToggleChevron');
  const btn = document.getElementById('kpiToggleBtn');
  if (sec) sec.classList.toggle('hidden', !isKpiVisible);
  if (chev) chev.textContent = isKpiVisible ? '▲' : '▼';
  if (btn) {
    btn.className = isKpiVisible
      ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-[11px] font-bold text-purple-700 bg-purple-50/70 hover:bg-purple-100 border border-purple-200/70 cursor-pointer whitespace-nowrap'
      : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-[11px] font-bold text-slate-500 hover:text-purple-700 hover:bg-purple-50 border border-purple-200/40 cursor-pointer whitespace-nowrap';
  }
}

function toggleGuidePopover(evt) {
  if (evt) evt.stopPropagation();
  const pop = document.getElementById('guidePopover');
  if (pop) pop.classList.toggle('hidden');
}

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('guidePopoverWrap');
  const pop = document.getElementById('guidePopover');
  if (wrap && pop && !wrap.contains(e.target)) {
    pop.classList.add('hidden');
  }
});

let overviewAllYearsState = 'default'; // 'default' | 'all' | 'none' | 'custom'
let overviewCustomYears = new Set();

const OVERVIEW_YEAR_LINE_COLORS = {
  2020: '#1ba3a8',
  2021: '#2f9e74',
  2022: '#de9e2b',
  2023: '#de7935',
  2024: '#4f65c7',
  2025: '#2f84cf',
  2026: '#cf4a55',
  2027: '#9b5de5',
  2028: '#2b877c',
  2029: '#b05ca6',
  2030: '#5aa3cf'
};

function getOverviewYearLineColor(y) {
  return OVERVIEW_YEAR_LINE_COLORS[y] || hashColor(`${y}年`);
}

function getOverviewComparisonContext() {
  const years = getAvailableYears();
  const isAllSel = isAllYearsSelected();
  const selYearsAsc = isAllSel ? years.slice().sort((a, b) => a - b) : getSelectedYearsList();
  const isMultiOrAll = isAllSel || selYearsAsc.length > 1;
  const targetYear = selYearsAsc[selYearsAsc.length - 1] || years[0];
  const yearsAsc = years.slice().sort((a, b) => a - b);
  const candidateYearsAsc = isMultiOrAll
    ? yearsAsc
    : yearsAsc.filter(y => y !== targetYear);
  const candidateYearsDesc = candidateYearsAsc.slice().reverse();
  const selYearSet = new Set(selYearsAsc);
  const defaultYear = candidateYearsDesc.length ? candidateYearsDesc[0] : null;
  return {
    years,
    yearsAsc,
    isAllSel,
    selYearsAsc,
    selYearSet,
    isMultiOrAll,
    targetYear,
    candidateYearsAsc,
    candidateYearsDesc,
    defaultYear
  };
}

function resolveOverviewActiveYearsSet(ctx) {
  const cands = ctx.candidateYearsAsc;
  if (!cands.length) return new Set();
  if (overviewAllYearsState === 'all') return new Set(cands);
  if (overviewAllYearsState === 'none') return new Set();
  if (overviewAllYearsState === 'custom') {
    const filtered = cands.filter(y => overviewCustomYears.has(y));
    return new Set(filtered);
  }
  // 'default'
  if (!ctx.isAllSel && ctx.isMultiOrAll) {
    return new Set(cands.filter(y => ctx.selYearSet.has(y)));
  }
  return ctx.defaultYear ? new Set([ctx.defaultYear]) : new Set();
}

function updateOverviewAllYearsBtn() {
  ['default', 'all', 'none'].forEach(st => {
    const b = document.getElementById(`ovYearPresetBtn-${st}`);
    if (b) b.className = overviewAllYearsState === st ? 'seg-btn-on' : 'seg-btn-off';
  });
}

function setOverviewAllYearsState(state) {
  overviewAllYearsState = state;
  const ctx = getOverviewComparisonContext();
  overviewCustomYears = resolveOverviewActiveYearsSet(ctx);
  updateOverviewAllYearsBtn();
  renderOverviewSection();
}

function toggleOverviewBatchYear(yearNum) {
  const y = Number(yearNum);
  const ctx = getOverviewComparisonContext();
  const curSet = resolveOverviewActiveYearsSet(ctx);
  if (curSet.has(y)) {
    curSet.delete(y);
  } else {
    curSet.add(y);
  }
  overviewCustomYears = new Set(curSet);
  if (curSet.size === 0) {
    overviewAllYearsState = 'none';
  } else if (ctx.candidateYearsAsc.length > 0 && ctx.candidateYearsAsc.every(cy => curSet.has(cy))) {
    overviewAllYearsState = 'all';
  } else if (!ctx.isMultiOrAll && curSet.size === 1 && ctx.defaultYear && curSet.has(ctx.defaultYear)) {
    overviewAllYearsState = 'default';
  } else {
    overviewAllYearsState = 'custom';
  }
  updateOverviewAllYearsBtn();
  renderOverviewSection();
}

function renderOverviewBatchYearPills(ctx, activeYearSet) {
  const bar = document.getElementById('ovYearBatchBar');
  const wrap = document.getElementById('ovYearBatchPills');
  if (!wrap) return;
  if (!ctx.candidateYearsDesc.length) {
    if (bar) bar.classList.add('hidden');
    wrap.innerHTML = '';
    return;
  }
  if (bar) bar.classList.remove('hidden');
  const dark = isDarkMode();
  wrap.innerHTML = ctx.candidateYearsDesc.map(y => {
    const rawCol = getOverviewYearLineColor(y);
    const col = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(rawCol, dark) : rawCol;
    const isOn = activeYearSet.has(y);
    const styleStr = isOn
      ? (dark
          ? `background-color:${rawCol}2b; border:1.5px solid ${rawCol}; color:#f8fafc;`
          : `background-color:${rawCol}18; border:1.5px solid ${col}; color:#1e1b2e;`)
      : (dark
          ? 'background-color:#1c1732; border:1px solid #352c57; color:#94a3b8; opacity:0.82;'
          : 'background-color:#f8fafc; border:1px solid #e2e8f0; color:#64748b; opacity:0.88;');
    const dotStyle = isOn
      ? `background-color:${col};`
      : `background-color:${dark ? '#64748b' : '#cbd5e1'};`;
    return `<button type="button" onclick="toggleOverviewBatchYear(${y})" class="ov-year-pill" style="${styleStr}" title="全6グラフの「${y}年」折れ線を一括で表示／非表示">
      <span class="w-2 h-2 rounded-full shrink-0" style="${dotStyle}"></span>
      <span>${y}年</span>
    </button>`;
  }).join('');
}

function setOverviewChartMode(mode) {
  overviewChartMode = mode;
  document.getElementById('ovModeBtn-compare').className = mode === 'compare' ? 'seg-btn-on' : 'seg-btn-off';
  document.getElementById('ovModeBtn-cumulative').className = mode === 'cumulative' ? 'seg-btn-on' : 'seg-btn-off';
  renderOverviewSection();
}

function buildMonthlyMatrix(years) {
  const matrix = {};
  years.forEach(y => {
    matrix[y] = {
      hoursSec: Array(12).fill(0),
      hours: Array(12).fill(0),
      streams: Array(12).fill(0),
      full: Array(12).fill(0),
      short: Array(12).fill(0),
      singing: Array(12).fill(0),
      songs: Array(12).fill(0),
      events: Array(12).fill(0),
      radarEvents: Array(12).fill(0),
      summaryEvents: Array(12).fill(0),
      collab: Array(12).fill(0)
    };
  });

  const collabStreamDates = new Set();

  (appData.streams || []).forEach(s => {
    if (!s || !matrix[s.year] || s.month < 1 || s.month > 12) return;
    const mi = s.month - 1;
    matrix[s.year].hoursSec[mi] += getStreamSeconds(s);
    if (!s.isError) {
      matrix[s.year].streams[mi] += 1;
      if (typeof getStreamCollabPartners === 'function' && getStreamCollabPartners(s).length > 0) {
        matrix[s.year].collab[mi] += 1;
        const dPart = String(s.dateStr || '').split(' ')[0];
        if (dPart) collabStreamDates.add(dPart);
      }
    }
    if (isSingingStream(s)) matrix[s.year].singing[mi] += 1;
  });

  years.forEach(y => {
    for (let i = 0; i < 12; i++) {
      matrix[y].hours[i] = Math.round((matrix[y].hoursSec[i] / 3600) * 10) / 10;
    }
  });

  (appData.fullVideos || []).forEach(v => {
    if (!v || isFullVideoExcluded(v) || !matrix[v.year] || v.month < 1 || v.month > 12) return;
    const mi = v.month - 1;
    matrix[v.year].full[mi] += 1;
    if (typeof getVideoCollabPartners === 'function' && getVideoCollabPartners(v).length > 0) {
      matrix[v.year].collab[mi] += 1;
    }
  });

  (appData.shortVideos || []).forEach(v => {
    if (!v || v.isExcluded || !matrix[v.year] || v.month < 1 || v.month > 12) return;
    const mi = v.month - 1;
    matrix[v.year].short[mi] += 1;
    if (typeof getVideoCollabPartners === 'function' && getVideoCollabPartners(v).length > 0) {
      matrix[v.year].collab[mi] += 1;
    }
  });

  const seenCollabSlSessions = new Set();
  (appData.setlist || []).forEach(r => {
    if (!r || isSetlistRowExcluded(r) || !matrix[r.year] || r.month < 1 || r.month > 12) return;
    const mi = r.month - 1;
    matrix[r.year].songs[mi] += 1;
    if (r.collab && String(r.collab).trim()) {
      const partners = splitPersonNames(r.collab).filter(n => {
        const c = cleanSingleLineField(n);
        return c && !/^(-|－)$/.test(c) && !/^(雪見|yukimi|ゆきみ)$/i.test(c);
      });
      if (partners.length > 0) {
        const dPart = String(r.dateStr || '').split(' ')[0];
        const sessKey = `${dPart}__${cleanSingleLineField(r.streamTitle) || ''}__${normalizeSetlistType(r.type)}`;
        if (!seenCollabSlSessions.has(sessKey)) {
          seenCollabSlSessions.add(sessKey);
          if (!dPart || !collabStreamDates.has(dPart)) {
            matrix[r.year].collab[mi] += 1;
          }
        }
      }
    }
  });

  const collabLiveSetlistDates = new Set();
  seenCollabSlSessions.forEach(sk => {
    const dPart = sk.split('__')[0];
    if (dPart) collabLiveSetlistDates.add(dPart);
  });

  (appData.events || []).forEach(e => {
    if (!e || e.isExcluded || !matrix[e.year] || e.month < 1 || e.month > 12) return;
    const mi = e.month - 1;
    matrix[e.year].events[mi] += 1;
    if (isRadarTargetEvent(e)) matrix[e.year].radarEvents[mi] += 1;
    if (!isTokutenkaiEvent(e)) matrix[e.year].summaryEvents[mi] += 1;
    const evPartners = typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e) : [];
    if (evPartners.length > 0) {
      const dPart = String(e.dateStr || '').split(' ')[0];
      if (!dPart || !collabLiveSetlistDates.has(dPart)) {
        matrix[e.year].collab[mi] += 1;
      }
    }
  });

  (appData.releases || []).forEach(rel => {
    if (!rel || rel.isExcluded || !matrix[rel.year] || rel.month < 1 || rel.month > 12) return;
    const mi = rel.month - 1;
    const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
    tracks.forEach(tr => {
      const ps = splitPersonNames(tr.collab || '').filter(n => {
        const c = cleanSingleLineField(n);
        return c && !/^(-|－)$/.test(c) && !/^(雪見|yukimi|ゆきみ)$/i.test(c);
      });
      if (ps.length > 0) {
        matrix[rel.year].collab[mi] += 1;
      }
    });
  });

  return matrix;
}

function renderOverviewChartLineSummaryUI(cfg, matrix, mDivByYear, chartInstance, datasetsList) {
  const wrap = document.getElementById(cfg.lineStatsId);
  if (!wrap) return;
  const visibleYears = [];
  (datasetsList || []).forEach((ds, idx) => {
    if (!ds || !ds._lineYear) return;
    const isVis = chartInstance ? chartInstance.isDatasetVisible(idx) : !ds.hidden;
    if (isVis && !visibleYears.includes(ds._lineYear)) {
      visibleYears.push(ds._lineYear);
    }
  });

  if (!visibleYears.length) {
    wrap.innerHTML = '';
    return;
  }

  visibleYears.sort((a, b) => b - a);
  const dark = isDarkMode();
  const compactMode = visibleYears.length >= 2;

  wrap.innerHTML = visibleYears.map(y => {
    const arr = (matrix[y] && matrix[y][cfg.key]) || [];
    const sumY = arr.reduce((a, b) => a + b, 0);
    const mDivY = Math.max(0.1, mDivByYear[y] || 12);
    const sumStr = cfg.fixed1 ? sumY.toFixed(1) : String(Math.round(sumY * 10) / 10);
    const avgStr = (sumY / mDivY).toFixed(1);
    const rawCol = getOverviewYearLineColor(y);
    const col = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(rawCol, dark) : rawCol;
    const chipStyle = dark
      ? `background-color:${rawCol}22; border:1px solid ${rawCol}88; color:#e2e8f0;`
      : `background-color:${rawCol}12; border:1px solid ${col}99; color:#334155;`;
    const txt = compactMode
      ? `${y}年：計${sumStr}${cfg.unit} / 月${avgStr}${cfg.unit}`
      : `${y}年 合計：${sumStr}${cfg.unit} / 月平均：${avgStr}${cfg.unit}`;
    return `<span class="ov-line-stat-chip font-mono" style="${chipStyle}">
      <span class="inline-block w-2.5 h-0.5 shrink-0" style="background-color:${col};"></span>
      <span>${escapeHtml(txt)}</span>
    </span>`;
  }).join('');
}

function renderOverviewSection() {
  updateOverviewAllYearsBtn();
  const ctx = getOverviewComparisonContext();
  const { years, yearsAsc, isAllSel, selYearsAsc, isMultiOrAll, targetYear } = ctx;
  const matrix = buildMonthlyMatrix(years);
  const activeYearSet = resolveOverviewActiveYearsSet(ctx);
  renderOverviewBatchYearPills(ctx, activeYearSet);

  const monthsLabel = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);
  const hasYearData = (y, key) => matrix[y] && matrix[y][key].some(v => v > 0);

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayUtc = Date.UTC(todayYear, now.getMonth(), now.getDate());
  const allItemsForDiv = [
    ...(appData.streams || []),
    ...(appData.fullVideos || []),
    ...(appData.shortVideos || []),
    ...(appData.setlist || []),
    ...(appData.events || []),
    ...(appData.releases || [])
  ];
  const mDivByYear = {};
  years.forEach(y => {
    mDivByYear[y] = Math.max(0.1, getSingleYearMonthDivisor(y, allItemsForDiv, todayYear, todayUtc));
  });

  const configs = [
    { chartKey: 'ov_streams', key: 'streams', canvas: 'chartOvStreams', badge: 'ovStreamsBadge', lineStatsId: 'ovStreamsLineStats', color: '#7c5cc4', unit: '回', fixed1: false, title: '配信回数' },
    { chartKey: 'ov_hours',   key: 'hours',   canvas: 'chartOvHours',   badge: 'ovHoursBadge',   lineStatsId: 'ovHoursLineStats',   color: '#4f65c7', unit: 'h',  fixed1: true,  title: '配信時間' },
    { chartKey: 'ov_singing', key: 'singing', canvas: 'chartOvSinging', badge: 'ovSingingBadge', lineStatsId: 'ovSingingLineStats', color: '#de9e2b', unit: '回', fixed1: false, title: '歌枠数' },
    { chartKey: 'ov_events',  key: 'events',  canvas: 'chartOvEvents',  badge: 'ovEventsBadge',  lineStatsId: 'ovEventsLineStats',  color: '#cf4a55', unit: '回', fixed1: false, title: 'イベント' },
    { chartKey: 'ov_full',    key: 'full',    canvas: 'chartOvFull',    badge: 'ovFullBadge',    lineStatsId: 'ovFullLineStats',    color: '#6c5ce7', unit: '本', fixed1: false, title: 'Full動画' },
    { chartKey: 'ov_short',   key: 'short',   canvas: 'chartOvShort',   badge: 'ovShortBadge',   lineStatsId: 'ovShortLineStats',   color: '#2f84cf', unit: '本', fixed1: false, title: 'Short動画' }
  ];

  const multiLabel = isAllSel ? '全期間' : formatSelectedYearsLabel(true);
  const barYearPrefix = isMultiOrAll ? `${multiLabel} ` : `${targetYear}年 `;

  configs.forEach(cfg => {
    const curArr = isMultiOrAll
      ? Array.from({ length: 12 }, (_, mi) => Math.round(selYearsAsc.reduce((s, y) => s + ((matrix[y] && matrix[y][cfg.key][mi]) || 0), 0) * 10) / 10)
      : matrix[targetYear][cfg.key].slice();

    const sumCur = curArr.reduce((a, b) => a + b, 0);
    const badgeEl = document.getElementById(cfg.badge);
    if (badgeEl) {
      const mDiv = getActiveMonthDivisor(
        filterBySelectedYear(appData.streams),
        filterBySelectedYear(appData.fullVideos),
        filterBySelectedYear(appData.shortVideos),
        filterBySelectedYear(appData.setlist),
        filterBySelectedYear(appData.events)
      );
      const sumStr = cfg.fixed1 ? sumCur.toFixed(1) : String(Math.round(sumCur * 10) / 10);
      const avgStr = (sumCur / Math.max(1, mDiv)).toFixed(1);
      badgeEl.textContent = `${barYearPrefix}合計：${sumStr}${cfg.unit} / 月平均：${avgStr}${cfg.unit}`;
    }

    const datasets = [];
    if (overviewChartMode === 'compare') {
      datasets.push({
        type: 'bar',
        label: isAllSel ? '全期間合計' : (isMultiOrAll ? `${multiLabel} 合計` : `${targetYear}年`),
        data: curArr,
        backgroundColor: cfg.color,
        borderRadius: 0,
        maxBarThickness: 26,
        order: 2
      });

      const lineYears = isMultiOrAll
        ? yearsAsc.filter(y => hasYearData(y, cfg.key) || activeYearSet.has(y))
        : ctx.candidateYearsAsc.filter(y => hasYearData(y, cfg.key) || activeYearSet.has(y));

      lineYears.forEach((y, idx) => {
        const lc = getOverviewYearLineColor(y);
        const isLineVisible = activeYearSet.has(y);
        const isLatestRef = y === ctx.defaultYear;
        datasets.push({
          type: 'line',
          label: `${y}年`,
          data: matrix[y] ? matrix[y][cfg.key] : Array(12).fill(0),
          borderColor: lc,
          backgroundColor: lc,
          borderWidth: isLatestRef ? 2.3 : 1.9,
          borderDash: isLatestRef ? [4, 3] : [],
          pointRadius: 2.5,
          pointHoverRadius: 4,
          pointBackgroundColor: lc,
          tension: 0,
          fill: false,
          hidden: !isLineVisible,
          order: 1,
          _dsIdx: idx,
          _lineYear: y
        });
      });
    } else {
      const toCum = arr => { let acc = 0; return arr.map(v => { acc += v; return Math.round(acc * 10) / 10; }); };
      if (isMultiOrAll) {
        datasets.push({
          type: 'line',
          label: isAllSel ? '全期間累計' : `${multiLabel} 累計`,
          data: toCum(curArr),
          borderColor: cfg.color,
          backgroundColor: `${cfg.color}20`,
          borderWidth: 2.5,
          pointRadius: 3,
          tension: 0,
          fill: true,
          order: 0
        });
        const activeAllYears = yearsAsc.filter(y => hasYearData(y, cfg.key) || activeYearSet.has(y));
        activeAllYears.forEach(y => {
          const lc = getOverviewYearLineColor(y);
          datasets.push({
            type: 'line',
            label: `${y}年 累計`,
            data: toCum(matrix[y] ? matrix[y][cfg.key] : Array(12).fill(0)),
            borderColor: lc,
            backgroundColor: lc,
            borderWidth: 1.9,
            borderDash: [4, 3],
            pointRadius: 2,
            tension: 0,
            fill: false,
            hidden: !activeYearSet.has(y),
            order: 1,
            _lineYear: y
          });
        });
      } else {
        const activeYearsAsc = yearsAsc.filter(y => y === targetYear || hasYearData(y, cfg.key) || activeYearSet.has(y));
        activeYearsAsc.forEach(y => {
          const isTarget = y === targetYear;
          const isLineVisible = isTarget ? true : activeYearSet.has(y);
          const lc = isTarget ? cfg.color : getOverviewYearLineColor(y);
          datasets.push({
            type: 'line',
            label: `${y}年 累計`,
            data: toCum(matrix[y] ? matrix[y][cfg.key] : Array(12).fill(0)),
            borderColor: lc,
            backgroundColor: isTarget ? `${cfg.color}22` : lc,
            borderWidth: isTarget ? 2.8 : 2,
            borderDash: isTarget ? [] : [4, 3],
            pointRadius: isTarget ? 3 : 2.5,
            pointHoverRadius: 4,
            tension: 0,
            fill: isTarget,
            hidden: !isLineVisible,
            order: isTarget ? 0 : 1,
            _lineYear: isTarget ? null : y
          });
        });
      }
    }

    createChart(cfg.chartKey, cfg.canvas, {
      type: 'bar',
      data: { labels: monthsLabel, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (evt, elems) => {
          if (!elems.length) return;
          const m = elems[0].index + 1;
          const ds = datasets[elems[0].datasetIndex];
          const ymMatch = ds && ds.label ? ds.label.match(/^(\d{4})年/) : null;
          const clickedYear = ymMatch ? Number(ymMatch[1]) : null;
          const targetYears = clickedYear ? [clickedYear] : selYearsAsc;
          const lbl = clickedYear ? `${clickedYear}年${m}月` : `${multiLabel} ${m}月`;
          if (cfg.key === 'full') {
            showVideoDetailModal(`${lbl} Full動画一覧`, appData.fullVideos.filter(v => targetYears.includes(v.year) && v.month === m), 'full');
          } else if (cfg.key === 'short') {
            showVideoDetailModal(`${lbl} Short動画一覧`, appData.shortVideos.filter(v => targetYears.includes(v.year) && v.month === m), 'short');
          } else if (cfg.key === 'events') {
            showEventDetailModal(`${lbl} イベント一覧`, appData.events.filter(e => targetYears.includes(e.year) && e.month === m));
          } else if (cfg.key === 'singing') {
            showStreamDetailModal(`${lbl} 歌枠一覧`, appData.streams.filter(s => targetYears.includes(s.year) && s.month === m && isSingingStream(s)));
          } else {
            showStreamDetailModal(`${lbl} 配信一覧`, appData.streams.filter(s => targetYears.includes(s.year) && s.month === m));
          }
        },
        plugins: {
          barCenterLabel: {
            enabled: overviewChartMode === 'compare',
            fixed1: cfg.fixed1
          },
          tooltip: {
            callbacks: {
              label: tCtx => {
                const v = Number(tCtx.parsed.y) || 0;
                const vStr = cfg.fixed1 ? v.toFixed(1) : String(Math.round(v * 10) / 10);
                return `${tCtx.dataset.label}: ${vStr}${cfg.unit}`;
              }
            }
          },
          legend: {
            position: 'bottom',
            labels: { font: { size: 10 }, boxWidth: 10 },
            onClick: (evt, legendItem, legend) => {
              const defaultClick = Chart.defaults.plugins.legend.onClick;
              if (typeof defaultClick === 'function') {
                defaultClick.call(legend, evt, legendItem, legend);
              }
              renderOverviewChartLineSummaryUI(cfg, matrix, mDivByYear, legend.chart, datasets);
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 10 } } },
          y: { beginAtZero: true, grace: '8%', ticks: { font: { size: 10 } }, grid: { color: '#f1f5f9' } }
        }
      }
    });

    renderOverviewChartLineSummaryUI(cfg, matrix, mDivByYear, chartInstances[cfg.chartKey], datasets);
  });
}
