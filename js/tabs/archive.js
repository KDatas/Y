// =========================================================================
// 14. TAB 6: 比較（月別比較＋6軸レーダー＋活動スタイル変化）
// =========================================================================
function renderArchiveSection() {
  renderArchiveComparison();
}

function setArchiveCompareMode(mode) {
  archiveCompareMode = mode;
  const bM = document.getElementById('cmpModeBtn-monthly');
  const bC = document.getElementById('cmpModeBtn-cumulative');
  if (bM) bM.className = mode === 'monthly' ? 'seg-sm-on' : 'seg-sm-off';
  if (bC) bC.className = mode === 'cumulative' ? 'seg-sm-on' : 'seg-sm-off';
  const titleEl = document.getElementById('cmpMetricChartTitle');
  if (titleEl) titleEl.textContent = mode === 'cumulative' ? '累計比較' : '月別比較';
  renderArchiveComparison();
}

function setStyleShiftUnitMode(mode) {
  styleShiftUnitMode = mode;
  ['styleUnitBtn-count', 'styleUnitBtnTrend-count'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.className = mode === 'count' ? 'seg-sm-on' : 'seg-sm-off';
  });
  ['styleUnitBtn-percent', 'styleUnitBtnTrend-percent'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.className = mode === 'percent' ? 'seg-sm-on' : 'seg-sm-off';
  });
  const hEl = document.getElementById('styleShiftHeading');
  if (hEl) hEl.textContent = mode === 'percent' ? 'スタイル比較（割合）' : 'スタイル比較';
  const subEl = document.getElementById('styleTrendSubTitle');
  if (subEl) subEl.textContent = mode === 'percent' ? '年別構成比（2020年〜）' : '年別スタイル推移（2020年〜）';
  renderArchiveComparison();
}

function setRadarScaleMode(mode) {
  radarScaleMode = mode;
  document.getElementById('radarScaleBtn-all').className = mode === 'all' ? 'seg-sm-on' : 'seg-sm-off';
  document.getElementById('radarScaleBtn-pair').className = mode === 'pair' ? 'seg-sm-on' : 'seg-sm-off';
  renderArchiveComparison();
}

function setStyleShiftMode(mode) {
  styleShiftMode = mode;
  const s1 = document.getElementById('styleModeSelectPair');
  const s2 = document.getElementById('styleModeSelectTrend');
  if (s1) s1.value = mode;
  if (s2) s2.value = mode;
  renderArchiveComparison();
}

function renderArchiveComparison() {
  const years = getAvailableYears();
  if (!years.length) return;
  const matrix = buildMonthlyMatrix(years);

  const selA = document.getElementById('cmpYearA');
  const selB = document.getElementById('cmpYearB');
  const selMetric = document.getElementById('cmpMetric');
  if (!selA || !selB || !selMetric) return;

  const yA = Number(selA.value) || years[0];
  const valB = selB.value || (years.length > 1 ? String(years[1]) : String(years[0]));
  const metric = selMetric.value || 'hours';

  let poolB = [];
  let labelB = '';
  if (valB === 'avg_all') {
    poolB = years.filter(y => y !== yA);
    if (!poolB.length) poolB = [yA];
    labelB = '過去全年平均';
  } else if (valB === 'avg_3y') {
    const prevs = years.filter(y => y < yA).slice(0, 3);
    poolB = prevs.length ? prevs : years.filter(y => y !== yA).slice(0, 3);
    if (!poolB.length) poolB = [yA];
    labelB = `直近${poolB.length}年平均`;
  } else {
    const yBNum = Number(valB);
    poolB = [years.includes(yBNum) ? yBNum : years[0]];
    labelB = `${poolB[0]}年`;
  }

  const metricMeta = {
    hours:   { label: '配信時間',     unit: 'h',  fixed1: true  },
    streams: { label: '配信回数',     unit: '回', fixed1: false },
    full:    { label: 'Full動画',     unit: '本', fixed1: false },
    short:   { label: 'Short動画',    unit: '本', fixed1: false },
    singing: { label: '歌枠回数',     unit: '回', fixed1: false },
    songs:   { label: '歌唱曲数',     unit: '曲', fixed1: false },
    events:  { label: 'イベント回数', unit: '回', fixed1: false }
  }[metric] || { label: '配信時間', unit: 'h', fixed1: true };

  const arrA = (matrix[yA] && matrix[yA][metric]) ? matrix[yA][metric].slice() : Array(12).fill(0);
  const arrB = Array.from({ length: 12 }, (_, mi) => {
    const sum = poolB.reduce((acc, y) => acc + ((matrix[y] && matrix[y][metric] && matrix[y][metric][mi]) || 0), 0);
    return Math.round((sum / Math.max(1, poolB.length)) * 10) / 10;
  });

  let lastActiveM = 0;
  for (let i = 11; i >= 0; i--) {
    if ((matrix[yA]?.hoursSec[i] || 0) > 0 || (matrix[yA]?.streams[i] || 0) > 0 || (matrix[yA]?.full[i] || 0) > 0 || (matrix[yA]?.events[i] || 0) > 0) {
      lastActiveM = i + 1;
      break;
    }
  }
  const cmpMonths = lastActiveM || 12;
  const sumA = arrA.slice(0, cmpMonths).reduce((a, b) => a + b, 0);
  const sumBSame = arrB.slice(0, cmpMonths).reduce((a, b) => a + b, 0);
  const sumBAll = arrB.reduce((a, b) => a + b, 0);
  const fmtVal = v => metricMeta.fixed1 ? v.toFixed(1) : (Number.isInteger(v) ? String(v) : v.toFixed(1));

  let pctText = '-';
  let pctColor = 'text-slate-500';
  if (sumBSame > 0) {
    const pct = ((sumA - sumBSame) / sumBSame) * 100;
    pctText = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
    pctColor = pct >= 0 ? 'text-emerald-600' : 'text-rose-500';
  } else if (sumA > 0) {
    pctText = '+100%↑';
    pctColor = 'text-emerald-600';
  }

  const statsBar = document.getElementById('cmpStatsBar');
  if (statsBar) {
    statsBar.innerHTML = `
      <div>
        <div class="text-[10px] text-slate-400 font-bold">${yA}年</div>
        <div class="text-sm font-black text-purple-700">${fmtVal(sumA)}${metricMeta.unit}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400 font-bold">${escapeHtml(labelB)}</div>
        <div class="text-sm font-black text-sky-600">${fmtVal(sumBAll)}${metricMeta.unit}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400 font-bold">同期間 比</div>
        <div class="text-sm font-black ${pctColor}">${pctText}</div>
      </div>
    `;
  }

  const monthsLabel = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);
  const toCumArr = arr => { let acc = 0; return arr.map(v => { acc += v; return Math.round(acc * 10) / 10; }); };
  const isCumCmp = archiveCompareMode === 'cumulative';
  const cmpDatasets = isCumCmp
    ? [
        {
          label: `${yA}年 累計`,
          data: toCumArr(arrA),
          borderColor: '#9333ea',
          backgroundColor: 'rgba(147, 51, 234, 0.16)',
          borderWidth: 2.5,
          pointRadius: 3,
          tension: 0,
          fill: true
        },
        {
          label: `${labelB} 累計`,
          data: toCumArr(arrB),
          borderColor: '#0ea5e9',
          backgroundColor: 'rgba(14, 165, 233, 0.08)',
          borderWidth: 2.2,
          borderDash: [4, 3],
          pointRadius: 2.5,
          tension: 0,
          fill: false
        }
      ]
    : [
        { label: `${yA}年`, data: arrA, backgroundColor: '#9333ea', borderRadius: 0, maxBarThickness: 18 },
        { label: labelB, data: arrB, backgroundColor: '#0ea5e9', borderRadius: 0, maxBarThickness: 18 }
      ];

  createChart('archiveCompare', 'chartArchiveCompare', {
    type: isCumCmp ? 'line' : 'bar',
    data: {
      labels: monthsLabel,
      datasets: cmpDatasets
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const m = elems[0].index + 1;
        const pairs = [
          { idx: 0, label: `${yA}年`, color: '#9333ea', years: [yA] },
          { idx: 1, label: labelB, color: '#0ea5e9', years: poolB }
        ].filter(p => !chart || chart.isDatasetVisible(p.idx));

        const getItems = (yrs) => {
          if (metric === 'full') return appData.fullVideos.filter(v => yrs.includes(v.year) && v.month === m);
          if (metric === 'short') return appData.shortVideos.filter(v => yrs.includes(v.year) && v.month === m);
          if (metric === 'singing') return appData.streams.filter(s => yrs.includes(s.year) && s.month === m && isSingingStream(s));
          if (metric === 'songs') return appData.setlist.filter(r => !isSetlistRowExcluded(r) && yrs.includes(r.year) && r.month === m);
          if (metric === 'events') return appData.events.filter(e => yrs.includes(e.year) && e.month === m);
          return appData.streams.filter(s => yrs.includes(s.year) && s.month === m);
        };

        const clickedPair = pairs.find(p => p.idx === elems[0].datasetIndex);
        const focusLabel = clickedPair ? clickedPair.label : '';
        const groups = pairs.map(p => ({ label: p.label, color: p.color, items: getItems(p.years) })).filter(g => g.items.length > 0);
        const allItems = Array.from(new Set(groups.flatMap(g => g.items)));
        if (metric === 'full') {
          showVideoDetailModal(`${m}月 Full動画比較一覧`, allItems, 'full', { groups, focusLabel });
        } else if (metric === 'short') {
          showVideoDetailModal(`${m}月 Short動画比較一覧`, allItems, 'short', { groups, focusLabel });
        } else if (metric === 'singing') {
          showStreamDetailModal(`${m}月 歌枠比較一覧`, allItems, { groups, focusLabel });
        } else if (metric === 'songs') {
          showSetlistDetailModal(`${m}月 歌唱曲比較一覧`, allItems, { groups, focusLabel });
        } else if (metric === 'events') {
          showEventDetailModal(`${m}月 イベント比較一覧`, allItems, { groups, focusLabel });
        } else {
          showStreamDetailModal(`${m}月 配信比較一覧`, allItems, { groups, focusLabel });
        }
      },
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const v = Number(ctx.parsed.y) || 0;
              return `${ctx.dataset.label}: ${fmtVal(v)}${metricMeta.unit}`;
            }
          }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { beginAtZero: true, ticks: { font: { size: 10 } }, grid: { color: '#f1f5f9' } }
      }
    }
  });

  const radarAxes = [
    { key: 'hours',       label: '配信時間',              unit: 'h',  fixed1: true  },
    { key: 'streams',     label: '配信回数',              unit: '回', fixed1: false },
    { key: 'full',        label: 'Full動画',              unit: '本', fixed1: false },
    { key: 'short',       label: 'Short動画',             unit: '本', fixed1: false },
    { key: 'songs',       label: '歌枠・歌唱曲数',         unit: '曲', fixed1: false },
    { key: 'radarEvents', label: 'イベント', unit: '回', fixed1: false }
  ];

  const getYearTotal = (y, k) => {
    if (!matrix[y] || !matrix[y][k]) return 0;
    const s = matrix[y][k].reduce((a, b) => a + b, 0);
    return Math.round(s * 10) / 10;
  };

  const rawA = radarAxes.map(ax => getYearTotal(yA, ax.key));
  const rawB = radarAxes.map(ax => {
    const s = poolB.reduce((acc, y) => acc + getYearTotal(y, ax.key), 0);
    return Math.round((s / Math.max(1, poolB.length)) * 10) / 10;
  });
  const maxAll = radarAxes.map(ax => Math.max(1, ...years.map(y => getYearTotal(y, ax.key))));
  const maxPair = radarAxes.map((_, idx) => Math.max(1, rawA[idx], rawB[idx]));
  const baseMax = radarScaleMode === 'pair' ? maxPair : maxAll;

  const scoreA = rawA.map((v, i) => Math.min(100, Math.round((v / baseMax[i]) * 100)));
  const scoreB = rawB.map((v, i) => Math.min(100, Math.round((v / baseMax[i]) * 100)));

  createChart('archiveRadar', 'chartArchiveRadar', {
    type: 'radar',
    data: {
      labels: radarAxes.map(a => a.label),
      datasets: [
        {
          label: `${yA}年`,
          data: scoreA,
          borderColor: '#9333ea',
          backgroundColor: 'rgba(147, 51, 234, 0.22)',
          borderWidth: 2,
          pointBackgroundColor: '#9333ea',
          pointRadius: 3
        },
        {
          label: labelB,
          data: scoreB,
          borderColor: '#0ea5e9',
          backgroundColor: 'rgba(14, 165, 233, 0.16)',
          borderWidth: 2,
          borderDash: [4, 3],
          pointBackgroundColor: '#0ea5e9',
          pointRadius: 3
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems) => {
        if (!elems.length) return;
        const idx = elems[0].index;
        const dsIdx = elems[0].datasetIndex;
        const ax = radarAxes[idx];
        const targetYears = dsIdx === 0 ? [yA] : poolB;
        const targetLbl = dsIdx === 0 ? `${yA}年` : labelB;
        if (ax.key === 'full') {
          showVideoDetailModal(`${targetLbl} Full動画一覧`, appData.fullVideos.filter(v => targetYears.includes(v.year)), 'full');
        } else if (ax.key === 'short') {
          showVideoDetailModal(`${targetLbl} Short動画一覧`, appData.shortVideos.filter(v => targetYears.includes(v.year)), 'short');
        } else if (ax.key === 'songs') {
          showSetlistDetailModal(`${targetLbl} 歌唱曲一覧`, appData.setlist.filter(r => !isSetlistRowExcluded(r) && targetYears.includes(r.year)));
        } else if (ax.key === 'radarEvents') {
          showEventDetailModal(`${targetLbl} イベント一覧`, appData.events.filter(e => targetYears.includes(e.year) && isRadarTargetEvent(e)));
        } else {
          showStreamDetailModal(`${targetLbl} 配信一覧`, appData.streams.filter(s => targetYears.includes(s.year)));
        }
      },
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const idx = ctx.dataIndex;
              const ax = radarAxes[idx];
              const val = ctx.datasetIndex === 0 ? rawA[idx] : rawB[idx];
              const valStr = ax.fixed1 ? val.toFixed(1) : (Number.isInteger(val) ? val : val.toFixed(1));
              return `${ctx.dataset.label}: ${ctx.parsed.r}%（${valStr}${ax.unit}）`;
            }
          }
        }
      },
      scales: {
        r: {
          beginAtZero: true,
          min: 0,
          max: 100,
          ticks: { stepSize: 25, font: { size: 9 }, backdropColor: 'transparent' },
          pointLabels: { font: { size: 10, weight: 'bold' }, color: '#334155' },
          grid: { color: '#e2e8f0' },
          angleLines: { color: '#e2e8f0' }
        }
      }
    }
  });

  renderStyleShiftCharts(years, yA, poolB, labelB);
  renderArchiveRecordDuel(yA, poolB, labelB, matrix);
  renderArchiveYearlySummaryTable(years, matrix);
}

function renderStyleShiftCharts(yearsDesc, yA, poolB, labelB) {
  const yearsAsc = yearsDesc.slice().sort((a, b) => a - b);
  const badgeEl = document.getElementById('stylePairBadge');
  if (badgeEl) badgeEl.textContent = `${yA}年 vs ${labelB}`;

  let categories = [];
  let unit = '回';
  const countByYearCat = {};
  yearsAsc.forEach(y => { countByYearCat[y] = {}; });

  if (styleShiftMode === 'time') {
    unit = '回';
    const orderedBands = TIME_BANDS.slice().reverse();
    categories = orderedBands.map(tb => ({ key: tb.key, label: tb.label, color: tb.color }));
    appData.streams.forEach(s => {
      if (s.isError || !countByYearCat[s.year]) return;
      const k = getTimeBandKey(s.hour);
      countByYearCat[s.year][k] = (countByYearCat[s.year][k] || 0) + 1;
    });
  } else if (styleShiftMode === 'duration') {
    unit = '回';
    const globalDurCnt = {};
    appData.streams.forEach(s => {
      if (s.isError || !countByYearCat[s.year]) return;
      const k = getDurationBandKey(getStreamSeconds(s));
      globalDurCnt[k] = (globalDurCnt[k] || 0) + 1;
      countByYearCat[s.year][k] = (countByYearCat[s.year][k] || 0) + 1;
    });
    const activeBands = DURATION_BANDS.filter(b => (globalDurCnt[b.key] || 0) > 0);
    categories = (activeBands.length ? activeBands : DURATION_BANDS.slice(0, 5)).map(b => ({
      key: b.key, label: b.label, color: b.color
    }));
  } else if (styleShiftMode === 'streamCat') {
    unit = '件';
    const globalTagCnt = {};
    appData.streams.forEach(s => {
      if (s.isError || !countByYearCat[s.year]) return;
      const tags = (s.tags && s.tags.length ? s.tags : ['雑談']);
      tags.forEach(t => {
        const k = String(t || '').trim() || '雑談';
        globalTagCnt[k] = (globalTagCnt[k] || 0) + 1;
        countByYearCat[s.year][k] = (countByYearCat[s.year][k] || 0) + 1;
      });
    });
    const allTags = Object.entries(globalTagCnt)
      .sort((a, b) => b[1] - a[1])
      .map(([t]) => t);
    categories = (allTags.length ? allTags : ['雑談']).map(t => ({
      key: t, label: t, color: getStreamCatColor(t)
    }));
  } else if (styleShiftMode === 'eventChannel') {
    unit = '回';
    const globalEvTypeCnt = {};
    appData.events.forEach(e => {
      if (!countByYearCat[e.year]) return;
      const tp = String(e.type || '').trim() || 'その他';
      globalEvTypeCnt[tp] = (globalEvTypeCnt[tp] || 0) + 1;
      countByYearCat[e.year][tp] = (countByYearCat[e.year][tp] || 0) + 1;
    });
    const allEvTypes = Object.entries(globalEvTypeCnt)
      .sort((a, b) => b[1] - a[1])
      .map(([tp]) => tp);
    categories = (allEvTypes.length ? allEvTypes : ['ライブ', 'リリイベ', 'ファンミ', '特典会']).map(tp => ({
      key: tp, label: tp, color: getEventTypeColor(tp)
    }));
  } else if (styleShiftMode === 'fullType') {
    unit = '本';
    const globalTypeCnt = {};
    appData.fullVideos.forEach(v => {
      if (isFullVideoExcluded(v) || !countByYearCat[v.year]) return;
      const tp = (v.type || 'Solo').trim();
      globalTypeCnt[tp] = (globalTypeCnt[tp] || 0) + 1;
      countByYearCat[v.year][tp] = (countByYearCat[v.year][tp] || 0) + 1;
    });
    const sortedTypes = Object.entries(globalTypeCnt).sort((a, b) => b[1] - a[1]).map(([tp]) => tp);
    categories = (sortedTypes.length ? sortedTypes : ['Solo', 'Collab', 'Original', 'Live action']).map(tp => ({
      key: tp, label: tp, color: getFullTypeColor(tp)
    }));
  }

  const calcPoolStats = (yrList) => {
    const rawCounts = categories.map(cat =>
      yrList.reduce((sum, y) => sum + ((countByYearCat[y] && countByYearCat[y][cat.key]) || 0), 0)
    );
    const total = rawCounts.reduce((a, b) => a + b, 0);
    const pcts = rawCounts.map(c => (total > 0 ? Math.round((c / total) * 1000) / 10 : 0));
    const avgCounts = rawCounts.map(c => Math.round((c / Math.max(1, yrList.length)) * 10) / 10);
    return { pcts, rawCounts, avgCounts, total };
  };

  const statsA = calcPoolStats([yA]);
  const statsB = calcPoolStats(poolB);
  const isPctMode = styleShiftUnitMode === 'percent';
  const dispUnit = isPctMode ? '%' : unit;
  const valsA = isPctMode ? statsA.pcts : statsA.rawCounts;
  const valsB = isPctMode ? statsB.pcts : (poolB.length > 1 ? statsB.avgCounts : statsB.rawCounts);

  // 選択された2年度で両方0の項目は除外してスッキリ表示
  const pairActiveIndices = [];
  for (let i = 0; i < categories.length; i++) {
    if ((statsA.rawCounts[i] || 0) > 0 || (statsB.rawCounts[i] || 0) > 0) {
      pairActiveIndices.push(i);
    }
  }
  const pairCategories = pairActiveIndices.length ? pairActiveIndices.map(i => categories[i]) : categories;
  const pairValsA = pairActiveIndices.length ? pairActiveIndices.map(i => valsA[i]) : valsA;
  const pairValsB = pairActiveIndices.length ? pairActiveIndices.map(i => valsB[i]) : valsB;
  const pairIdxMap = pairActiveIndices.length ? pairActiveIndices : categories.map((_, i) => i);

  const pairWrap = document.getElementById('styleComparePairWrap');
  if (pairWrap) {
    pairWrap.style.height = `${Math.max(224, pairCategories.length * 30)}px`;
  }

  const getStyleItems = (targetYears, catObj) => {
    if (styleShiftMode === 'time') {
      return appData.streams.filter(s =>
        !s.isError && targetYears.includes(s.year) && (!catObj || getTimeBandKey(s.hour) === catObj.key)
      );
    } else if (styleShiftMode === 'duration') {
      return appData.streams.filter(s =>
        !s.isError && targetYears.includes(s.year) && (!catObj || getDurationBandKey(getStreamSeconds(s)) === catObj.key)
      );
    } else if (styleShiftMode === 'streamCat') {
      return appData.streams.filter(s => {
        if (s.isError || !targetYears.includes(s.year)) return false;
        if (!catObj) return true;
        const tags = (s.tags && s.tags.length ? s.tags : ['雑談']).map(t => String(t || '').trim() || '雑談');
        return tags.includes(catObj.key);
      });
    } else if (styleShiftMode === 'eventChannel') {
      return appData.events.filter(e => {
        if (!targetYears.includes(e.year)) return false;
        if (!catObj) return true;
        const tp = String(e.type || '').trim() || 'その他';
        return tp === catObj.key;
      });
    } else if (styleShiftMode === 'fullType') {
      return appData.fullVideos.filter(v =>
        targetYears.includes(v.year) && (!catObj || (v.type || 'Solo').trim() === catObj.key)
      );
    }
    return [];
  };

  const showStyleGroupedModal = (modalTitle, groups, focusLabel = '') => {
    const activeGroups = (groups || []).filter(g => g.items && g.items.length > 0);
    const allItems = Array.from(new Set(activeGroups.flatMap(g => g.items)));
    if (styleShiftMode === 'eventChannel') {
      showEventDetailModal(modalTitle, allItems, { groups: activeGroups, focusLabel });
    } else if (styleShiftMode === 'fullType') {
      showVideoDetailModal(modalTitle, allItems, 'full', { groups: activeGroups, focusLabel });
    } else {
      showStreamDetailModal(modalTitle, allItems, { groups: activeGroups, focusLabel });
    }
  };

  createChart('styleComparePair', 'chartStyleComparePair', {
    type: 'bar',
    data: {
      labels: pairCategories.map(c => c.label),
      datasets: [
        { label: `${yA}年`, data: pairValsA, backgroundColor: '#9333ea', borderRadius: 0, maxBarThickness: 14 },
        { label: labelB, data: pairValsB, backgroundColor: '#0ea5e9', borderRadius: 0, maxBarThickness: 14 }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const catObj = pairCategories[elems[0].index];
        const pairs = [
          { idx: 0, label: `${yA}年`, color: '#9333ea', years: [yA] },
          { idx: 1, label: labelB, color: '#0ea5e9', years: poolB }
        ].filter(p => !chart || chart.isDatasetVisible(p.idx));
        const groups = pairs.map(p => ({
          label: p.label,
          color: p.color,
          items: getStyleItems(p.years, catObj)
        }));
        const clickedPair = pairs.find(p => p.idx === elems[0].datasetIndex);
        const focusLabel = clickedPair ? clickedPair.label : '';
        const iconMap = { time: '', duration: '', streamCat: '', eventChannel: '', fullType: '' };
        showStyleGroupedModal(`${iconMap[styleShiftMode] || ''} 「${catObj.label}」比較一覧`, groups, focusLabel);
      },
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const idx = pairIdxMap[ctx.dataIndex];
              const val = Number(ctx.parsed.x) || 0;
              if (isPctMode) {
                const diff = Math.round((valsA[idx] - valsB[idx]) * 10) / 10;
                const rawVal = ctx.datasetIndex === 0 ? statsA.rawCounts[idx] : (poolB.length > 1 ? statsB.avgCounts[idx] : statsB.rawCounts[idx]);
                return ctx.datasetIndex === 0
                  ? `${ctx.dataset.label}: ${val}%（差 ${diff >= 0 ? '+' : ''}${diff}pt / ${rawVal}${unit}）`
                  : `${ctx.dataset.label}: ${val}%（${rawVal}${unit}）`;
              }
              if (ctx.datasetIndex === 0) {
                const diff = Math.round((valsA[idx] - valsB[idx]) * 10) / 10;
                const diffStr = `${diff >= 0 ? '+' : ''}${diff}${unit}`;
                return `${ctx.dataset.label}: ${val}${unit}（差 ${diffStr} / 割合 ${statsA.pcts[idx]}%）`;
              }
              const prefix = poolB.length > 1 ? '年平均 ' : '';
              return `${ctx.dataset.label}: ${prefix}${val}${unit}（割合 ${statsB.pcts[idx]}%）`;
            }
          }
        }
      },
      scales: {
        x: { beginAtZero: true, max: isPctMode ? 100 : undefined, ticks: { font: { size: 10 }, callback: v => `${v}${dispUnit}` }, grid: { color: '#e2e8f0' } },
        y: { grid: { display: false }, ticks: { font: { size: 10, weight: 'bold' }, color: '#334155', autoSkip: false } }
      }
    }
  });

  const yearlyTotals = yearsAsc.map(y =>
    categories.reduce((sum, cat) => sum + ((countByYearCat[y] && countByYearCat[y][cat.key]) || 0), 0)
  );
  const trendCategories = styleShiftMode === 'time' ? categories.slice().reverse() : categories;
  const trendDatasets = trendCategories.map(cat => ({
    label: cat.label,
    data: yearsAsc.map((y, yi) => {
      const raw = (countByYearCat[y] && countByYearCat[y][cat.key]) || 0;
      if (!isPctMode) return raw;
      const tot = yearlyTotals[yi];
      return tot > 0 ? Math.round((raw / tot) * 1000) / 10 : 0;
    }),
    backgroundColor: cat.color,
    borderRadius: 0,
    maxBarThickness: 32
  }));

  createChart('styleYearlyTrend', 'chartStyleYearlyTrend', {
    type: 'bar',
    data: { labels: yearsAsc.map(y => `${y}年`), datasets: trendDatasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const y = yearsAsc[elems[0].index];
        const visibleTrend = trendCategories
          .map((catObj, idx) => ({ catObj, idx }))
          .filter(({ idx }) => !chart || chart.isDatasetVisible(idx));
        if (styleShiftMode === 'time') visibleTrend.reverse();
        const groups = visibleTrend.map(({ catObj }) => ({
          label: catObj.label,
          color: catObj.color,
          items: getStyleItems([y], catObj)
        }));
        const modeTitleMap = {
          time: '時間帯別 配信一覧',
          duration: '配信時間別 一覧',
          streamCat: 'カテゴリ別 配信一覧',
          eventChannel: 'イベント種別 一覧',
          fullType: '動画種別 Full一覧'
        };
        const clickedCat = trendCategories[elems[0].datasetIndex];
        const focusLabel = clickedCat ? clickedCat.label : '';
        showStyleGroupedModal(`${y}年 ${modeTitleMap[styleShiftMode] || '詳細一覧'}`, groups, focusLabel);
      },
      plugins: {
        legend: { position: 'bottom', reverse: styleShiftMode === 'time', labels: { font: { size: 10 }, boxWidth: 10 } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const yi = ctx.dataIndex;
              const y = yearsAsc[yi];
              const catObj = trendCategories[ctx.datasetIndex];
              const raw = (countByYearCat[y] && catObj && countByYearCat[y][catObj.key]) || 0;
              const tot = yearlyTotals[yi];
              const pct = tot > 0 ? Math.round((raw / tot) * 1000) / 10 : 0;
              return isPctMode
                ? `${ctx.dataset.label}: ${pct}%（${raw}${unit}）`
                : `${ctx.dataset.label}: ${raw}${unit}（${pct}%）`;
            }
          }
        }
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { stacked: true, beginAtZero: true, max: isPctMode ? 100 : undefined, ticks: { font: { size: 10 }, callback: v => `${v}${dispUnit}` }, grid: { color: '#e2e8f0' } }
      }
    }
  });
}

function calcYearStreakDays(yearNum) {
  const valid = (appData.streams || []).filter(s => s.year === yearNum && !s.isError);
  if (!valid.length) return 0;
  const daySet = new Set(valid.map(s => `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`));
  const sorted = Array.from(daySet).sort();
  let best = 0, cur = 0, prevT = null;
  sorted.forEach(dk => {
    const [y, m, d] = dk.split('-').map(Number);
    const t = Date.UTC(y, m - 1, d);
    if (prevT !== null && (t - prevT) === 86400000) cur += 1;
    else cur = 1;
    if (cur > best) best = cur;
    prevT = t;
  });
  return best;
}

function calcYearDebutSongsCount(yearNum) {
  const curSongs = new Set(
    (appData.setlist || []).filter(r => !isSetlistRowExcluded(r) && r.year === yearNum).map(r => r.title.trim())
  );
  if (!curSongs.size) return 0;
  const pastSongs = new Set(
    (appData.setlist || []).filter(r => !isSetlistRowExcluded(r) && r.year < yearNum).map(r => r.title.trim())
  );
  let cnt = 0;
  curSongs.forEach(t => { if (!pastSongs.has(t)) cnt += 1; });
  return cnt;
}

function renderArchiveRecordDuel(yA, poolB, labelB, matrix) {
  const wrap = document.getElementById('archiveRecordDuelWrap');
  const badge = document.getElementById('recordDuelBadge');
  if (!wrap) return;
  if (badge) badge.textContent = `${yA}年 vs ${labelB}`;

  const getPoolMetric = (yrList, fn) => {
    const vals = yrList.map(fn);
    const avg = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
    return Math.round(avg * 10) / 10;
  };

  const getLongestSec = y => {
    const list = (appData.streams || []).filter(s => s.year === y && !s.isError);
    return list.length ? Math.max(...list.map(getStreamSeconds)) : 0;
  };
  const getMaxMonthHours = y => {
    const arr = (matrix[y] && matrix[y].hours) || [];
    return arr.length ? Math.max(...arr) : 0;
  };
  const getMaxDayStreams = y => {
    const dayCnt = {};
    (appData.streams || []).filter(s => s.year === y && !s.isError).forEach(s => {
      const k = `${s.month}-${s.day}`;
      dayCnt[k] = (dayCnt[k] || 0) + 1;
    });
    const vals = Object.values(dayCnt);
    return vals.length ? Math.max(...vals) : 0;
  };
  const getMaxMonthFull = y => {
    const arr = (matrix[y] && matrix[y].full) || [];
    return arr.length ? Math.max(...arr) : 0;
  };

  const cards = [
    {
      title: '最長配信時間',
      valA: getLongestSec(yA),
      valB: getPoolMetric(poolB, getLongestSec),
      fmt: v => formatSecondsHMS(Math.round(v))
    },
    {
      title: '最長連続配信',
      valA: calcYearStreakDays(yA),
      valB: getPoolMetric(poolB, calcYearStreakDays),
      fmt: v => `${Number.isInteger(v) ? v : v.toFixed(1)}日`
    },
    {
      title: '月間最多配信時間',
      valA: getMaxMonthHours(yA),
      valB: getPoolMetric(poolB, getMaxMonthHours),
      fmt: v => `${Number(v).toFixed(1)}h`
    },
    {
      title: '1日最多配信回数',
      valA: getMaxDayStreams(yA),
      valB: getPoolMetric(poolB, getMaxDayStreams),
      fmt: v => `${Number.isInteger(v) ? v : v.toFixed(1)}回`
    },
    {
      title: '月間最多Full動画',
      valA: getMaxMonthFull(yA),
      valB: getPoolMetric(poolB, getMaxMonthFull),
      fmt: v => `${Number.isInteger(v) ? v : v.toFixed(1)}本`
    },
    {
      title: '🆕 年間初披露曲数',
      valA: calcYearDebutSongsCount(yA),
      valB: getPoolMetric(poolB, calcYearDebutSongsCount),
      fmt: v => `${Number.isInteger(v) ? v : v.toFixed(1)}曲`
    }
  ];

  wrap.innerHTML = `
    <div class="col-span-2 divide-y divide-purple-200/40 text-xs">
      <div class="grid grid-cols-12 pb-1.5 text-[10.5px] font-bold text-slate-400">
        <div class="col-span-5">項目</div>
        <div class="col-span-3 text-right text-purple-700">${yA}年</div>
        <div class="col-span-4 text-right text-sky-600 truncate pl-2">${escapeHtml(labelB)}</div>
      </div>
      ${cards.map(c => `
        <div class="grid grid-cols-12 py-2 items-baseline">
          <div class="col-span-5 font-bold text-slate-700 truncate pr-2">${c.title}</div>
          <div class="col-span-3 text-right font-bold font-mono text-slate-900">${c.fmt(c.valA)}</div>
          <div class="col-span-4 text-right font-bold font-mono text-slate-600 pl-2">${c.fmt(c.valB)}</div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderArchiveYearlySummaryTable(yearsDesc, matrix) {
  const wrap = document.getElementById('archiveYearlySummaryTableWrap');
  if (!wrap) return;
  const yearsAsc = yearsDesc.slice().sort((a, b) => a - b);

  // 年ごとの生データ登録件数（カウント除外含む）を集計し、「カウント除外で0」と「未登録（データなし）」を区別
  const rawCountsByYear = {};
  yearsAsc.forEach(y => {
    rawCountsByYear[y] = { streams: 0, full: 0, short: 0, singingRaw: 0, songs: 0, events: 0 };
  });
  (appData.streams || []).forEach(s => {
    if (s && rawCountsByYear[s.year]) {
      rawCountsByYear[s.year].streams += 1;
      const tags = Array.isArray(s.tags) ? s.tags : [];
      if (tags.some(t => /歌枠|カラオケ|弾き語り/i.test(t)) || /歌枠/i.test(String(s.title || ''))) {
        rawCountsByYear[s.year].singingRaw += 1;
      }
    }
  });
  (appData.fullVideos || []).forEach(v => { if (v && rawCountsByYear[v.year]) rawCountsByYear[v.year].full += 1; });
  (appData.shortVideos || []).forEach(v => { if (v && rawCountsByYear[v.year]) rawCountsByYear[v.year].short += 1; });
  (appData.setlist || []).forEach(r => { if (r && rawCountsByYear[r.year]) rawCountsByYear[r.year].songs += 1; });
  (appData.events || []).forEach(e => { if (e && rawCountsByYear[e.year]) rawCountsByYear[e.year].events += 1; });

  const rows = yearsAsc.map(y => {
    const m = matrix[y] || {};
    const raw = rawCountsByYear[y] || { streams: 0, full: 0, short: 0, singingRaw: 0, songs: 0, events: 0 };
    const streams = (m.streams || []).reduce((a, b) => a + b, 0);
    const hoursSec = (m.hoursSec || []).reduce((a, b) => a + b, 0);
    const hours = Math.round((hoursSec / 3600) * 10) / 10;
    const avgSec = streams > 0 ? Math.round(hoursSec / streams) : 0;
    const full = (m.full || []).reduce((a, b) => a + b, 0);
    const short = (m.short || []).reduce((a, b) => a + b, 0);
    const singing = (m.singing || []).reduce((a, b) => a + b, 0);
    const songs = (m.songs || []).reduce((a, b) => a + b, 0);
    const events = (m.summaryEvents || m.events || []).reduce((a, b) => a + b, 0);
    return { y, raw, streams, hours, avgSec, full, short, singing, songs, events };
  });

  const maxMap = {};
  ['streams', 'hours', 'avgSec', 'full', 'short', 'singing', 'songs', 'events'].forEach(k => {
    maxMap[k] = Math.max(0, ...rows.map(r => r[k]));
  });

  const cell = (val, maxVal, disp, hasRawData) => {
    if (!hasRawData) {
      return `<span class="font-sans text-[10px] text-slate-400">データなし</span>`;
    }
    const isTop = val > 0 && val === maxVal;
    return isTop
      ? `<span class="inline-flex items-center gap-0.5 font-black text-purple-700"><span>👑</span><span>${disp}</span></span>`
      : `<span class="text-slate-700">${disp}</span>`;
  };

  wrap.innerHTML = `<table class="w-full text-[11px] text-right border-collapse">
    <thead class="bg-purple-50 text-purple-950">
      <tr>
        <th class="py-1.5 px-2 text-left rounded-tl-lg whitespace-nowrap">年度</th>
        <th class="py-1.5 px-2 whitespace-nowrap">配信回数</th>
        <th class="py-1.5 px-2 whitespace-nowrap">総配信時間</th>
        <th class="py-1.5 px-2 whitespace-nowrap">1回平均</th>
        <th class="py-1.5 px-2 whitespace-nowrap">Full動画</th>
        <th class="py-1.5 px-2 whitespace-nowrap">Short動画</th>
        <th class="py-1.5 px-2 whitespace-nowrap">歌枠回数</th>
        <th class="py-1.5 px-2 whitespace-nowrap">歌唱曲数</th>
        <th class="py-1.5 px-2 rounded-tr-lg whitespace-nowrap" title="特典会を除くイベント回数">イベント*</th>
      </tr>
    </thead>
    <tbody class="divide-y divide-slate-100 font-mono">
      ${rows.slice().reverse().map(r => `<tr class="hover:bg-purple-50/40">
        <td class="py-1.5 px-2 text-left font-black text-slate-800 whitespace-nowrap">${r.y}年</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.streams, maxMap.streams, `${r.streams}回`, r.raw.streams > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.hours, maxMap.hours, `${r.hours.toFixed(1)}h`, r.raw.streams > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.avgSec, maxMap.avgSec, r.avgSec > 0 ? formatSecondsHMS(r.avgSec) : '0:00:00', r.raw.streams > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.full, maxMap.full, `${r.full}本`, r.raw.full > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.short, maxMap.short, `${r.short}本`, r.raw.short > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.singing, maxMap.singing, `${r.singing}回`, r.raw.streams > 0 || r.raw.singingRaw > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.songs, maxMap.songs, `${r.songs}曲`, r.raw.songs > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.events, maxMap.events, `${r.events}回`, r.raw.events > 0)}</td>
      </tr>`).join('')}
    </tbody>
  </table>`;
}
