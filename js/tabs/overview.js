// =========================================================================
// 9. TAB 1: 年間推移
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
      ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-[11px] font-bold text-purple-700 bg-purple-50/70 hover:bg-purple-100 border border-purple-200/70 cursor-pointer'
      : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-[11px] font-bold text-slate-500 hover:text-purple-700 hover:bg-purple-50 border border-purple-200/40 cursor-pointer';
  }
}

function alignGuidePopover() {
  const wrap = document.getElementById('guidePopoverWrap');
  const pop = document.getElementById('guidePopover');
  if (!wrap || !pop) return;
  if (window.innerWidth < 640) {
    pop.style.left = '';
    pop.style.right = '';
    return;
  }
  const rect = wrap.getBoundingClientRect();
  const popW = Math.min(320, window.innerWidth - 24);
  const margin = 12;
  // 右端揃えで画面左端からはみ出さない場合は右端揃え、はみ出す場合はボタン左端基準＋画面内クランプ
  let desiredVpLeft = rect.right - popW;
  if (desiredVpLeft < margin) {
    desiredVpLeft = Math.min(rect.left, window.innerWidth - popW - margin);
  }
  desiredVpLeft = Math.max(margin, Math.min(window.innerWidth - popW - margin, desiredVpLeft));
  pop.style.right = 'auto';
  pop.style.left = `${Math.round(desiredVpLeft - rect.left)}px`;
}

function toggleGuidePopover(evt) {
  if (evt) evt.stopPropagation();
  const pop = document.getElementById('guidePopover');
  if (!pop) return;
  const willShow = pop.classList.contains('hidden');
  if (willShow) alignGuidePopover();
  pop.classList.toggle('hidden');
}

window.addEventListener('resize', () => {
  const pop = document.getElementById('guidePopover');
  if (pop && !pop.classList.contains('hidden')) alignGuidePopover();
});

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('guidePopoverWrap');
  const pop = document.getElementById('guidePopover');
  if (wrap && pop && !wrap.contains(e.target)) {
    pop.classList.add('hidden');
  }
});

let overviewAllYearsState = 'default'; // 'default' | 'all' | 'none'

function updateOverviewAllYearsBtn() {
  ['default', 'all', 'none'].forEach(st => {
    const b = document.getElementById(`ovYearPresetBtn-${st}`);
    if (b) b.className = overviewAllYearsState === st ? 'seg-btn-on' : 'seg-btn-off';
  });
}

function setOverviewAllYearsState(state) {
  overviewAllYearsState = state;
  updateOverviewAllYearsBtn();
  renderOverviewSection();
}

function setOverviewChartMode(mode) {
  overviewChartMode = mode;
  document.getElementById('ovModeBtn-compare').className = mode === 'compare' ? 'seg-btn-on' : 'seg-btn-off';
  document.getElementById('ovModeBtn-cumulative').className = mode === 'cumulative' ? 'seg-btn-on' : 'seg-btn-off';
  const descEl = document.getElementById('overviewModeDesc');
  if (descEl) {
    descEl.textContent = mode === 'compare'
      ? '初期表示は対象年＋直近1年（凡例クリックで他の過去年も重ねて表示できます）'
      : '1月〜12月の年間累計推移（凡例クリックで他の過去年も重ねて表示できます）';
  }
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
      summaryEvents: Array(12).fill(0)
    };
  });

  appData.streams.forEach(s => {
    if (!matrix[s.year] || s.month < 1 || s.month > 12) return;
    const mi = s.month - 1;
    matrix[s.year].hoursSec[mi] += getStreamSeconds(s);
    if (!s.isError) matrix[s.year].streams[mi] += 1;
    if (isSingingStream(s)) matrix[s.year].singing[mi] += 1;
  });
  years.forEach(y => {
    for (let i = 0; i < 12; i++) {
      matrix[y].hours[i] = Math.round((matrix[y].hoursSec[i] / 3600) * 10) / 10;
    }
  });
  appData.fullVideos.forEach(v => {
    if (!isFullVideoExcluded(v) && matrix[v.year] && v.month >= 1 && v.month <= 12) {
      matrix[v.year].full[v.month - 1] += 1;
    }
  });
  appData.shortVideos.forEach(v => {
    if (!v.isExcluded && matrix[v.year] && v.month >= 1 && v.month <= 12) matrix[v.year].short[v.month - 1] += 1;
  });
  appData.setlist.forEach(r => {
    if (!isSetlistRowExcluded(r) && matrix[r.year] && r.month >= 1 && r.month <= 12) matrix[r.year].songs[r.month - 1] += 1;
  });
  appData.events.forEach(e => {
    if (matrix[e.year] && e.month >= 1 && e.month <= 12) {
      matrix[e.year].events[e.month - 1] += 1;
      if (isRadarTargetEvent(e)) matrix[e.year].radarEvents[e.month - 1] += 1;
      if (!isTokutenkaiEvent(e)) matrix[e.year].summaryEvents[e.month - 1] += 1;
    }
  });

  return matrix;
}

function renderOverviewSection() {
  updateOverviewAllYearsBtn();
  const years = getAvailableYears();
  const matrix = buildMonthlyMatrix(years);
  const isAllSel = isAllYearsSelected();
  const selYearsAsc = isAllSel ? years.slice().sort((a, b) => a - b) : getSelectedYearsList();
  const isMultiOrAll = isAllSel || selYearsAsc.length > 1;
  const targetYear = selYearsAsc[selYearsAsc.length - 1] || years[0];
  const yearsAsc = years.slice().sort((a, b) => a - b);
  const pastYearsAsc = yearsAsc.filter(y => y !== targetYear);
  const monthsLabel = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);

  const yearLineColors = {
    2020: '#06b6d4',
    2021: '#10b981',
    2022: '#f59e0b',
    2023: '#ef4444',
    2024: '#3b82f6',
    2025: '#8b5cf6',
    2026: '#ec4899'
  };
  const getYearLineColor = (y) => yearLineColors[y] || hashColor(`${y}年`);
  const hasYearData = (y, key) => matrix[y] && matrix[y][key].some(v => v > 0);

  const configs = [
    { chartKey: 'ov_streams', key: 'streams', canvas: 'chartOvStreams', badge: 'ovStreamsBadge', color: '#9333ea', unit: '回', fixed1: false, title: '配信回数' },
    { chartKey: 'ov_hours',   key: 'hours',   canvas: 'chartOvHours',   badge: 'ovHoursBadge',   color: '#6366f1', unit: 'h',  fixed1: true,  title: '配信時間' },
    { chartKey: 'ov_singing', key: 'singing', canvas: 'chartOvSinging', badge: 'ovSingingBadge', color: '#f59e0b', unit: '回', fixed1: false, title: '歌枠数' },
    { chartKey: 'ov_events',  key: 'events',  canvas: 'chartOvEvents',  badge: 'ovEventsBadge',  color: '#e11d48', unit: '回', fixed1: false, title: 'イベント' },
    { chartKey: 'ov_full',    key: 'full',    canvas: 'chartOvFull',    badge: 'ovFullBadge',    color: '#d946ef', unit: '本', fixed1: false, title: 'Full動画' },
    { chartKey: 'ov_short',   key: 'short',   canvas: 'chartOvShort',   badge: 'ovShortBadge',   color: '#ec4899', unit: '本', fixed1: false, title: 'Short動画' }
  ];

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
      badgeEl.textContent = `合計：${sumStr}${cfg.unit} / 月平均：${avgStr}${cfg.unit}`;
    }

    const datasets = [];
    const multiLabel = isAllSel ? '全期間' : formatSelectedYearsLabel(true);
    const selYearSet = new Set(selYearsAsc);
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
        ? yearsAsc.filter(y => hasYearData(y, cfg.key))
        : pastYearsAsc.filter(y => hasYearData(y, cfg.key));
      const defaultVisibleYear = lineYears.length ? lineYears[lineYears.length - 1] : null;

      lineYears.forEach((y, idx) => {
        const lc = getYearLineColor(y);
        const isDefaultVisible = (!isAllSel && isMultiOrAll)
          ? selYearSet.has(y)
          : (y === defaultVisibleYear);
        const isLineVisible = overviewAllYearsState === 'all'
          ? true
          : (overviewAllYearsState === 'none' ? false : isDefaultVisible);
        datasets.push({
          type: 'line',
          label: `${y}年`,
          data: matrix[y][cfg.key],
          borderColor: lc,
          backgroundColor: lc,
          borderWidth: isDefaultVisible ? 2.2 : 1.8,
          borderDash: isDefaultVisible ? [4, 3] : [],
          pointRadius: 2.5,
          pointHoverRadius: 4,
          pointBackgroundColor: lc,
          tension: 0,
          fill: false,
          hidden: !isLineVisible,
          order: 1,
          _dsIdx: idx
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
        const activeAllYears = yearsAsc.filter(y => hasYearData(y, cfg.key));
        const latestAllYear = activeAllYears.length ? activeAllYears[activeAllYears.length - 1] : null;
        activeAllYears.forEach(y => {
          const lc = getYearLineColor(y);
          const defVis = !isAllSel ? selYearSet.has(y) : (y === latestAllYear);
          datasets.push({
            type: 'line',
            label: `${y}年 累計`,
            data: toCum(matrix[y][cfg.key]),
            borderColor: lc,
            backgroundColor: lc,
            borderWidth: 1.8,
            borderDash: [4, 3],
            pointRadius: 2,
            tension: 0,
            fill: false,
            hidden: overviewAllYearsState === 'all' ? false : (overviewAllYearsState === 'none' ? true : !defVis),
            order: 1
          });
        });
      } else {
        const activeYearsAsc = yearsAsc.filter(y => y === targetYear || hasYearData(y, cfg.key));
        const pastActiveAsc = activeYearsAsc.filter(y => y !== targetYear);
        const defaultVisiblePast = pastActiveAsc.length ? pastActiveAsc[pastActiveAsc.length - 1] : null;
        activeYearsAsc.forEach(y => {
          const isTarget = y === targetYear;
          const isDefaultVisible = isTarget || y === defaultVisiblePast;
          const isLineVisible = isTarget
            ? true
            : (overviewAllYearsState === 'all' ? true : (overviewAllYearsState === 'none' ? false : isDefaultVisible));
          const lc = isTarget ? cfg.color : getYearLineColor(y);
          datasets.push({
            type: 'line',
            label: `${y}年 累計`,
            data: toCum(matrix[y][cfg.key]),
            borderColor: lc,
            backgroundColor: isTarget ? `${cfg.color}22` : lc,
            borderWidth: isTarget ? 2.8 : 2,
            borderDash: isTarget ? [] : [4, 3],
            pointRadius: isTarget ? 3 : 2.5,
            pointHoverRadius: 4,
            tension: 0,
            fill: isTarget,
            hidden: !isLineVisible,
            order: isTarget ? 0 : 1
          });
        });
      }
    }

    createChart(cfg.chartKey, cfg.canvas, {
      type: 'bar',
      data: { labels: monthsLabel, datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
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
              label: ctx => {
                const v = Number(ctx.parsed.y) || 0;
                const vStr = cfg.fixed1 ? v.toFixed(1) : String(Math.round(v * 10) / 10);
                return `${ctx.dataset.label}: ${vStr}${cfg.unit}`;
              }
            }
          },
          legend: {
            position: 'bottom',
            labels: { font: { size: 10 }, boxWidth: 10 }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 10 } } },
          y: { beginAtZero: true, grace: '8%', ticks: { font: { size: 10 } }, grid: { color: '#f1f5f9' } }
        }
      }
    });
  });
}
