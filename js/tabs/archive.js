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

let _arcInsightActionCache = {};

function setArchiveInsightMode(mode) {
  archiveInsightMode = (mode === 'records' || mode === 'repertoire') ? mode : 'pace';
  ['pace', 'records', 'repertoire'].forEach(m => {
    const b = document.getElementById(`arcInsightBtn-${m}`);
    if (b) b.className = m === archiveInsightMode ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderArchiveComparison();
}

function triggerArchiveInsightAction(actionKey) {
  const fn = _arcInsightActionCache && _arcInsightActionCache[actionKey];
  if (typeof fn === 'function') fn();
}

function getArchiveYearElapsedSpan(yearNum) {
  const isLeap = (yearNum % 4 === 0 && yearNum % 100 !== 0) || (yearNum % 400 === 0);
  const fullDays = isLeap ? 366 : 365;
  const maxYearInData = Math.max(
    yearNum,
    ...(appData.streams || []).map(x => x.year || 0),
    ...(appData.fullVideos || []).map(x => x.year || 0),
    ...(appData.shortVideos || []).map(x => x.year || 0),
    ...(appData.setlist || []).map(x => x.year || 0),
    ...(appData.events || []).map(x => x.year || 0)
  );
  // 過去完了年は通年（365/366日・12ヶ月）、最新進行年はデータ内の最終活動日までの経過日数で公平に算出
  if (yearNum < maxYearInData) {
    return { spanDays: fullDays, monthDiv: 12 };
  }
  let latestMonth = 1, latestDay = 1;
  const scan = arr => {
    (arr || []).forEach(it => {
      if (it && it.year === yearNum && it.month && it.day) {
        if (it.month > latestMonth || (it.month === latestMonth && it.day > latestDay)) {
          latestMonth = it.month;
          latestDay = it.day;
        }
      }
    });
  };
  scan(appData.streams);
  scan(appData.fullVideos);
  scan(appData.shortVideos);
  scan(appData.setlist);
  scan(appData.events);
  if (latestMonth === 12 && latestDay >= 28) {
    return { spanDays: fullDays, monthDiv: 12 };
  }
  const elapsedMs = Date.UTC(yearNum, latestMonth - 1, latestDay) - Date.UTC(yearNum, 0, 1);
  const spanDays = Math.max(1, Math.min(fullDays, Math.floor(elapsedMs / 86400000) + 1));
  const monthDiv = Math.max(1, getActiveMonthDivisor(
    (appData.streams || []).filter(x => x.year === yearNum),
    (appData.fullVideos || []).filter(x => x.year === yearNum),
    (appData.shortVideos || []).filter(x => x.year === yearNum),
    (appData.setlist || []).filter(x => x.year === yearNum),
    (appData.events || []).filter(x => x.year === yearNum)
  ));
  return { spanDays, monthDiv };
}

function calcYearBestStreakInfo(yearNum) {
  const valid = (appData.streams || []).filter(s => s && s.year === yearNum && !s.isError);
  if (!valid.length) return { days: 0, startKey: '', endKey: '', label: '-' };
  const daySet = new Set(valid.map(s => `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`));
  const sorted = Array.from(daySet).sort();
  let best = 0, bestStart = '', bestEnd = '';
  let cur = 0, curStart = '', prevT = null;
  sorted.forEach(dk => {
    const [y, m, d] = dk.split('-').map(Number);
    const t = Date.UTC(y, m - 1, d);
    if (prevT !== null && (t - prevT) === 86400000) {
      cur += 1;
    } else {
      cur = 1;
      curStart = dk;
    }
    if (cur > best) {
      best = cur;
      bestStart = curStart;
      bestEnd = dk;
    }
    prevT = t;
  });
  const fmtMd = dk => dk ? dk.slice(5).replace('-', '/') : '';
  return {
    days: best,
    startKey: bestStart,
    endKey: bestEnd,
    label: best >= 2 ? `${fmtMd(bestStart)}〜${fmtMd(bestEnd)}` : fmtMd(bestStart)
  };
}

function getYearDebutSetlistRows(yearNum) {
  const pastKeys = new Set();
  (appData.setlist || []).forEach(r => {
    if (!r || isSetlistRowExcluded(r) || r.year >= yearNum) return;
    const k = normalizeSongCrossKey(r.title);
    if (k) pastKeys.add(k);
  });
  const seenCur = new Set();
  const debutRows = [];
  const curSorted = (appData.setlist || [])
    .filter(r => r && !isSetlistRowExcluded(r) && r.year === yearNum)
    .slice()
    .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
  curSorted.forEach(r => {
    const k = normalizeSongCrossKey(r.title);
    if (!k || pastKeys.has(k) || seenCur.has(k)) return;
    seenCur.add(k);
    debutRows.push(r);
  });
  return debutRows;
}

function collectArchiveYearCollabSet(yearsList) {
  const ySet = new Set(yearsList);
  const partners = new Set();
  const addClean = arr => {
    (arr || []).forEach(n => {
      const c = cleanSingleLineField(n);
      if (c && !/^(-|－)$/.test(c) && !/^(雪見|yukimi|ゆきみ)$/i.test(c)) partners.add(c);
    });
  };
  (appData.streams || []).forEach(s => {
    if (s && !s.isError && ySet.has(s.year)) addClean(getStreamCollabPartners(s));
  });
  (appData.fullVideos || []).forEach(v => {
    if (v && !isFullVideoExcluded(v) && ySet.has(v.year)) addClean(getVideoCollabPartners(v));
  });
  (appData.shortVideos || []).forEach(v => {
    if (v && !v.isExcluded && ySet.has(v.year)) addClean(getVideoCollabPartners(v));
  });
  (appData.setlist || []).forEach(r => {
    if (r && !isSetlistRowExcluded(r) && ySet.has(r.year) && r.collab) addClean(splitPersonNames(r.collab));
  });
  (appData.releases || []).forEach(rel => {
    if (rel && !rel.isExcluded && ySet.has(rel.year) && typeof getReleaseCollabPartners === 'function') {
      addClean(getReleaseCollabPartners(rel));
    }
  });
  return partners;
}

function renderArchiveRecordDuel(yA, poolB, labelB, matrix) {
  const wrap = document.getElementById('archiveRecordDuelWrap');
  const badge = document.getElementById('recordDuelBadge');
  if (!wrap) return;
  if (badge) badge.textContent = `${yA}年 vs ${labelB}`;

  ['pace', 'records', 'repertoire'].forEach(m => {
    const b = document.getElementById(`arcInsightBtn-${m}`);
    if (b) b.className = m === archiveInsightMode ? 'seg-sm-on' : 'seg-sm-off';
  });

  _arcInsightActionCache = {};
  let actSeq = 0;
  const regAct = fn => {
    if (typeof fn !== 'function') return '';
    const k = `act_${++actSeq}`;
    _arcInsightActionCache[k] = fn;
    return k;
  };

  const isSingleYearB = poolB.length === 1;
  const yB = poolB[0];

  // =======================================================================
  // モード1：ペース・密度（年途中でも公平に活動リズム＆稼働密度を比較）
  // =======================================================================
  if (archiveInsightMode === 'pace') {
    const calcYearPaceStats = y => {
      const { spanDays, monthDiv } = getArchiveYearElapsedSpan(y);
      const validStreams = (appData.streams || []).filter(s => s && s.year === y && !s.isError);
      const activeDayCount = new Set(validStreams.map(s => `${s.month}-${s.day}`)).size;
      const activeDayPct = (activeDayCount / Math.max(1, spanDays)) * 100;

      // リンク枠を1セッションに合算した1回平均時間
      const seenLink = new Set();
      let sessionCount = 0;
      let totalStreamSec = 0;
      validStreams.forEach(s => {
        totalStreamSec += getStreamSeconds(s);
        if (s.linkId) {
          if (!seenLink.has(s.linkId)) {
            seenLink.add(s.linkId);
            sessionCount += 1;
          }
        } else {
          sessionCount += 1;
        }
      });
      const avgSessionSec = sessionCount > 0 ? (totalStreamSec / sessionCount) : 0;
      const avgDailySec = totalStreamSec / Math.max(1, spanDays);

      const validFulls = (appData.fullVideos || []).filter(v => v && v.year === y && !isFullVideoExcluded(v));
      const validShorts = (appData.shortVideos || []).filter(v => v && v.year === y && !v.isExcluded);
      const totalVids = validFulls.length + validShorts.length;
      const vidsPerMonth = totalVids / Math.max(1, monthDiv);
      const daysPerVid = totalVids > 0 ? (spanDays / totalVids) : 0;

      const validSetlist = (appData.setlist || []).filter(r => r && r.year === y && !isSetlistRowExcluded(r));
      const singSessCnt = new Set(validSetlist.map(r => `${r.dateStr}__${r.streamTitle || ''}__${normalizeSetlistType(r.type)}`)).size;
      const songsPerMonth = validSetlist.length / Math.max(1, monthDiv);
      const songsPerSess = singSessCnt > 0 ? (validSetlist.length / singSessCnt) : 0;

      const collabCount = collectArchiveYearCollabSet([y]).size;

      return {
        spanDays, monthDiv,
        activeDayPct, activeDayCount,
        avgSessionSec, sessionCount,
        avgDailySec,
        vidsPerMonth, totalVids, daysPerVid,
        songsPerMonth, totalSongs: validSetlist.length, songsPerSess,
        collabCount
      };
    };

    const stA = calcYearPaceStats(yA);
    const listB = poolB.map(calcYearPaceStats);
    const avgOfB = key => listB.reduce((acc, x) => acc + (x[key] || 0), 0) / Math.max(1, listB.length);
    const stB = isSingleYearB ? listB[0] : {
      activeDayPct: avgOfB('activeDayPct'),
      activeDayCount: Math.round(avgOfB('activeDayCount')),
      spanDays: Math.round(avgOfB('spanDays')),
      avgSessionSec: avgOfB('avgSessionSec'),
      avgDailySec: avgOfB('avgDailySec'),
      vidsPerMonth: avgOfB('vidsPerMonth'),
      totalVids: Math.round(avgOfB('totalVids')),
      daysPerVid: avgOfB('daysPerVid'),
      songsPerMonth: avgOfB('songsPerMonth'),
      songsPerSess: avgOfB('songsPerSess'),
      collabCount: Math.round(avgOfB('collabCount'))
    };

    const fmtMinDiff = diffSec => {
      const m = Math.round(diffSec / 60);
      if (m === 0) return { txt: '±0分', cls: 'cmp-diff-even' };
      return { txt: `${m > 0 ? '+' : ''}${m}分`, cls: m > 0 ? 'cmp-diff-up' : 'cmp-diff-down' };
    };
    const fmtNumDiff = (diff, unit, digits = 1) => {
      const rounded = Number(diff.toFixed(digits));
      if (Math.abs(rounded) < (digits === 0 ? 1 : 0.1)) return { txt: `±0${unit}`, cls: 'cmp-diff-even' };
      const str = digits === 0 ? String(Math.round(diff)) : rounded.toFixed(digits);
      return { txt: `${rounded > 0 ? '+' : ''}${str}${unit}`, cls: rounded > 0 ? 'cmp-diff-up' : 'cmp-diff-down' };
    };

    const paceRows = [
      {
        title: '配信稼働率（配信日数）',
        valA: stA.activeDayPct,
        valB: stB.activeDayPct,
        dispA: `${stA.activeDayPct.toFixed(1)}%`,
        subA: `${stA.activeDayCount}日 / ${stA.spanDays}日`,
        dispB: `${stB.activeDayPct.toFixed(1)}%`,
        subB: `${stB.activeDayCount}日${isSingleYearB ? '' : '/年'}`,
        diff: fmtNumDiff(stA.activeDayPct - stB.activeDayPct, 'pt', 1),
        actA: regAct(() => showStreamDetailModal(`${yA}年 配信一覧`, (appData.streams || []).filter(s => s.year === yA))),
        actB: regAct(() => showStreamDetailModal(`${labelB} 配信一覧`, (appData.streams || []).filter(s => poolB.includes(s.year))))
      },
      {
        title: '1枠あたり平均配信時間',
        valA: stA.avgSessionSec,
        valB: stB.avgSessionSec,
        dispA: formatSecondsJaHM(stA.avgSessionSec),
        subA: `${(stA.avgSessionSec / 3600).toFixed(1)}h / 枠`,
        dispB: formatSecondsJaHM(stB.avgSessionSec),
        subB: `${(stB.avgSessionSec / 3600).toFixed(1)}h / 枠`,
        diff: fmtMinDiff(stA.avgSessionSec - stB.avgSessionSec),
        actA: regAct(() => showStreamDetailModal(`${yA}年 配信一覧`, (appData.streams || []).filter(s => s.year === yA))),
        actB: regAct(() => showStreamDetailModal(`${labelB} 配信一覧`, (appData.streams || []).filter(s => poolB.includes(s.year))))
      },
      {
        title: '1日あたり平均配信時間',
        valA: stA.avgDailySec,
        valB: stB.avgDailySec,
        dispA: formatSecondsJaHM(stA.avgDailySec),
        subA: `日平均 ${(stA.avgDailySec / 3600).toFixed(2)}h`,
        dispB: formatSecondsJaHM(stB.avgDailySec),
        subB: `日平均 ${(stB.avgDailySec / 3600).toFixed(2)}h`,
        diff: fmtMinDiff(stA.avgDailySec - stB.avgDailySec),
        actA: '',
        actB: ''
      },
      {
        title: '動画投稿ペース (Full+Short)',
        valA: stA.vidsPerMonth,
        valB: stB.vidsPerMonth,
        dispA: `月${stA.vidsPerMonth.toFixed(1)}本`,
        subA: stA.daysPerVid > 0 ? `${stA.daysPerVid.toFixed(1)}日に1本` : '0本',
        dispB: `月${stB.vidsPerMonth.toFixed(1)}本`,
        subB: stB.daysPerVid > 0 ? `${stB.daysPerVid.toFixed(1)}日に1本` : '0本',
        diff: fmtNumDiff(stA.vidsPerMonth - stB.vidsPerMonth, '本/月', 1),
        actA: regAct(() => showVideoDetailModal(`${yA}年 Full動画一覧`, (appData.fullVideos || []).filter(v => v.year === yA), 'full')),
        actB: regAct(() => showVideoDetailModal(`${labelB} Full動画一覧`, (appData.fullVideos || []).filter(v => poolB.includes(v.year)), 'full'))
      },
      {
        title: '歌唱ペース（歌枠・LIVE）',
        valA: stA.songsPerMonth,
        valB: stB.songsPerMonth,
        dispA: `月${stA.songsPerMonth.toFixed(1)}曲`,
        subA: stA.songsPerSess > 0 ? `1枠平均 ${stA.songsPerSess.toFixed(1)}曲` : '-',
        dispB: `月${stB.songsPerMonth.toFixed(1)}曲`,
        subB: stB.songsPerSess > 0 ? `1枠平均 ${stB.songsPerSess.toFixed(1)}曲` : '-',
        diff: fmtNumDiff(stA.songsPerMonth - stB.songsPerMonth, '曲/月', 1),
        actA: regAct(() => showSetlistDetailModal(`${yA}年 歌唱曲一覧`, (appData.setlist || []).filter(r => !isSetlistRowExcluded(r) && r.year === yA))),
        actB: regAct(() => showSetlistDetailModal(`${labelB} 歌唱曲一覧`, (appData.setlist || []).filter(r => !isSetlistRowExcluded(r) && poolB.includes(r.year))))
      },
      {
        title: 'コラボ共演人数（ユニーク）',
        valA: stA.collabCount,
        valB: stB.collabCount,
        dispA: `${stA.collabCount}名`,
        subA: '詳細を見る ›',
        dispB: `${stB.collabCount}名`,
        subB: isSingleYearB ? '詳細を見る ›' : '年平均',
        diff: fmtNumDiff(stA.collabCount - stB.collabCount, '名', 0),
        actA: regAct(() => setArchiveInsightMode('repertoire')),
        actB: regAct(() => setArchiveInsightMode('repertoire'))
      }
    ];

    wrap.innerHTML = `
      <div class="divide-y divide-purple-200/40 text-xs">
        <div class="grid grid-cols-12 pb-1 text-[10.5px] font-bold text-slate-400 items-center">
          <div class="col-span-5">指標</div>
          <div class="col-span-3 text-right text-purple-700">${yA}年</div>
          <div class="col-span-4 text-right text-sky-600 truncate pl-2">${escapeHtml(labelB)}</div>
        </div>
        ${paceRows.map(r => {
          const clickA = r.actA ? `onclick="triggerArchiveInsightAction('${r.actA}')" class="col-span-3 text-right hover:bg-purple-50/50 rounded px-1 -mx-1 cursor-pointer transition"` : 'class="col-span-3 text-right"';
          const clickB = r.actB ? `onclick="triggerArchiveInsightAction('${r.actB}')" class="col-span-4 text-right pl-2 hover:bg-sky-50/50 rounded px-1 -mx-1 cursor-pointer transition"` : 'class="col-span-4 text-right pl-2"';
          return `<div class="py-2">
            <div class="grid grid-cols-12 items-baseline">
              <div class="col-span-5 pr-1.5 min-w-0">
                <div class="font-bold text-slate-700 truncate" title="${escapeHtml(r.title)}">${escapeHtml(r.title)}</div>
                <span class="inline-block mt-0.5 px-1.5 py-0 rounded-[2px] text-[9.5px] font-mono font-bold ${r.diff.cls}">${escapeHtml(r.diff.txt)}</span>
              </div>
              <div ${clickA}>
                <div class="font-bold font-mono text-slate-900">${escapeHtml(r.dispA)}</div>
                <div class="text-[9.5px] text-slate-400 truncate">${escapeHtml(r.subA)}</div>
              </div>
              <div ${clickB}>
                <div class="font-bold font-mono text-slate-600">${escapeHtml(r.dispB)}</div>
                <div class="text-[9.5px] text-slate-400 truncate">${escapeHtml(r.subB)}</div>
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>
    `;
    return;
  }

  // =======================================================================
  // モード2：最高記録（具体名・日付・対象月付き ＆ クリックで該当データを表示）
  // =======================================================================
  if (archiveInsightMode === 'records') {
    const getLongestSession = y => {
      const valid = (appData.streams || []).filter(s => s && s.year === y && !s.isError);
      if (!valid.length) return { sec: 0, label: '-', items: [] };
      const seenLnk = new Set();
      let bestSec = 0, bestLabel = '-', bestItems = [];
      valid.forEach(s => {
        if (s.linkId) {
          if (seenLnk.has(s.linkId)) return;
          seenLnk.add(s.linkId);
          const grp = getLinkedStreamGroup(s).filter(x => !x.isError);
          const tot = grp.reduce((a, x) => a + getStreamSeconds(x), 0);
          if (tot > bestSec) {
            bestSec = tot;
            const dStr = String(grp[0].dateStr || '').split(' ')[0].slice(5);
            bestLabel = `${dStr} ${cleanSingleLineField(grp[0].title)}`;
            bestItems = grp;
          }
        } else {
          const sec = getStreamSeconds(s);
          if (sec > bestSec) {
            bestSec = sec;
            const dStr = String(s.dateStr || '').split(' ')[0].slice(5);
            bestLabel = `${dStr} ${cleanSingleLineField(s.title)}`;
            bestItems = [s];
          }
        }
      });
      return { sec: bestSec, label: bestLabel, items: bestItems };
    };

    const getBestStreamMonth = y => {
      const arr = (matrix[y] && matrix[y].hours) || [];
      if (!arr.length) return { hours: 0, month: 0, label: '-' };
      let bestH = 0, bestM = 0;
      arr.forEach((h, idx) => { if (h > bestH) { bestH = h; bestM = idx + 1; } });
      return { hours: bestH, month: bestM, label: bestM ? `${bestM}月` : '-' };
    };

    const getBestVideoMonth = y => {
      const fArr = (matrix[y] && matrix[y].full) || [];
      const sArr = (matrix[y] && matrix[y].short) || [];
      let bestCnt = 0, bestM = 0, bestSub = '-';
      for (let i = 0; i < 12; i++) {
        const f = fArr[i] || 0;
        const s = sArr[i] || 0;
        if (f + s > bestCnt) {
          bestCnt = f + s;
          bestM = i + 1;
          bestSub = `${bestM}月 (Full${f}/Short${s})`;
        }
      }
      return { count: bestCnt, month: bestM, label: bestCnt > 0 ? bestSub : '-' };
    };

    const getBestSetlistSession = y => {
      const rows = (appData.setlist || []).filter(r => r && r.year === y && !isSetlistRowExcluded(r));
      if (!rows.length) return { count: 0, label: '-', rows: [] };
      const map = {};
      rows.forEach(r => {
        const st = cleanSingleLineField(r.streamTitle) || '(無題)';
        const tp = normalizeSetlistType(r.type);
        const k = `${r.dateStr}__${st}__${tp}`;
        if (!map[k]) map[k] = { dateStr: r.dateStr, title: st, rows: [] };
        map[k].rows.push(r);
      });
      const best = Object.values(map).sort((a, b) => b.rows.length - a.rows.length)[0];
      return {
        count: best.rows.length,
        label: `${String(best.dateStr || '').slice(5)} ${best.title}`,
        fullTitle: `${best.dateStr} ${best.title}`,
        rows: sortSessionSetlistRows(best.rows)
      };
    };

    const longA = getLongestSession(yA);
    const longListB = poolB.map(getLongestSession);
    const longValB = isSingleYearB ? longListB[0].sec : (longListB.reduce((a, x) => a + x.sec, 0) / Math.max(1, longListB.length));

    const strkA = calcYearBestStreakInfo(yA);
    const strkListB = poolB.map(calcYearBestStreakInfo);
    const strkValB = isSingleYearB ? strkListB[0].days : (strkListB.reduce((a, x) => a + x.days, 0) / Math.max(1, strkListB.length));

    const mHrsA = getBestStreamMonth(yA);
    const mHrsListB = poolB.map(getBestStreamMonth);
    const mHrsValB = isSingleYearB ? mHrsListB[0].hours : (mHrsListB.reduce((a, x) => a + x.hours, 0) / Math.max(1, mHrsListB.length));

    const mVidA = getBestVideoMonth(yA);
    const mVidListB = poolB.map(getBestVideoMonth);
    const mVidValB = isSingleYearB ? mVidListB[0].count : (mVidListB.reduce((a, x) => a + x.count, 0) / Math.max(1, mVidListB.length));

    const bSlA = getBestSetlistSession(yA);
    const bSlListB = poolB.map(getBestSetlistSession);
    const bSlValB = isSingleYearB ? bSlListB[0].count : (bSlListB.reduce((a, x) => a + x.count, 0) / Math.max(1, bSlListB.length));

    const debRowsA = getYearDebutSetlistRows(yA);
    const debRowsListB = poolB.map(getYearDebutSetlistRows);
    const debValB = isSingleYearB ? debRowsListB[0].length : (debRowsListB.reduce((a, x) => a + x.length, 0) / Math.max(1, debRowsListB.length));

    const fmtIntOr1 = (v, u) => `${Number.isInteger(v) ? v : Number(v).toFixed(1)}${u}`;

    const recRows = [
      {
        title: '最長配信枠',
        valA: longA.sec, valB: longValB,
        dispA: formatSecondsHMS(Math.round(longA.sec)), subA: longA.label,
        dispB: formatSecondsHMS(Math.round(longValB)), subB: isSingleYearB ? longListB[0].label : '年平均',
        actA: longA.items.length ? regAct(() => showStreamDetailModal(`${yA}年 最長配信枠`, longA.items)) : '',
        actB: (isSingleYearB && longListB[0].items.length) ? regAct(() => showStreamDetailModal(`${yB}年 最長配信枠`, longListB[0].items)) : ''
      },
      {
        title: '最長連続配信',
        valA: strkA.days, valB: strkValB,
        dispA: fmtIntOr1(strkA.days, '日'), subA: strkA.label,
        dispB: fmtIntOr1(strkValB, '日'), subB: isSingleYearB ? strkListB[0].label : '年平均',
        actA: strkA.days > 0 ? regAct(() => {
          const list = (appData.streams || []).filter(s => {
            if (!s || s.year !== yA || s.isError) return false;
            const dk = `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;
            return dk >= strkA.startKey && dk <= strkA.endKey;
          });
          showStreamDetailModal(`${yA}年 最長連続配信（${strkA.days}日間）`, list);
        }) : '',
        actB: (isSingleYearB && strkListB[0].days > 0) ? regAct(() => {
          const sb = strkListB[0];
          const list = (appData.streams || []).filter(s => {
            if (!s || s.year !== yB || s.isError) return false;
            const dk = `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;
            return dk >= sb.startKey && dk <= sb.endKey;
          });
          showStreamDetailModal(`${yB}年 最長連続配信（${sb.days}日間）`, list);
        }) : ''
      },
      {
        title: '月間最多配信時間',
        valA: mHrsA.hours, valB: mHrsValB,
        dispA: `${mHrsA.hours.toFixed(1)}h`, subA: mHrsA.label,
        dispB: `${Number(mHrsValB).toFixed(1)}h`, subB: isSingleYearB ? mHrsListB[0].label : '年平均',
        actA: mHrsA.month ? regAct(() => showStreamDetailModal(`${yA}年${mHrsA.month}月 配信一覧`, (appData.streams || []).filter(s => s.year === yA && s.month === mHrsA.month))) : '',
        actB: (isSingleYearB && mHrsListB[0].month) ? regAct(() => showStreamDetailModal(`${yB}年${mHrsListB[0].month}月 配信一覧`, (appData.streams || []).filter(s => s.year === yB && s.month === mHrsListB[0].month))) : ''
      },
      {
        title: '月間最多動画投稿',
        valA: mVidA.count, valB: mVidValB,
        dispA: fmtIntOr1(mVidA.count, '本'), subA: mVidA.label,
        dispB: fmtIntOr1(mVidValB, '本'), subB: isSingleYearB ? mVidListB[0].label : '年平均',
        actA: mVidA.month ? regAct(() => showVideoDetailModal(`${yA}年${mVidA.month}月 Full動画`, (appData.fullVideos || []).filter(v => v.year === yA && v.month === mVidA.month), 'full')) : '',
        actB: (isSingleYearB && mVidListB[0].month) ? regAct(() => showVideoDetailModal(`${yB}年${mVidListB[0].month}月 Full動画`, (appData.fullVideos || []).filter(v => v.year === yB && v.month === mVidListB[0].month), 'full')) : ''
      },
      {
        title: '1枠最多歌唱曲数',
        valA: bSlA.count, valB: bSlValB,
        dispA: fmtIntOr1(bSlA.count, '曲'), subA: bSlA.label,
        dispB: fmtIntOr1(bSlValB, '曲'), subB: isSingleYearB ? bSlListB[0].label : '年平均',
        actA: bSlA.rows.length ? regAct(() => showSetlistDetailModal(bSlA.fullTitle, bSlA.rows)) : '',
        actB: (isSingleYearB && bSlListB[0].rows.length) ? regAct(() => showSetlistDetailModal(bSlListB[0].fullTitle, bSlListB[0].rows)) : ''
      },
      {
        title: '年間初披露曲数',
        valA: debRowsA.length, valB: debValB,
        dispA: fmtIntOr1(debRowsA.length, '曲'), subA: debRowsA.length ? '一覧を見る ›' : '-',
        dispB: fmtIntOr1(debValB, '曲'), subB: (isSingleYearB && debRowsListB[0].length) ? '一覧を見る ›' : (isSingleYearB ? '-' : '年平均'),
        actA: debRowsA.length ? regAct(() => showSetlistDetailModal(`${yA}年 初披露曲一覧（${debRowsA.length}曲）`, debRowsA)) : '',
        actB: (isSingleYearB && debRowsListB[0].length) ? regAct(() => showSetlistDetailModal(`${yB}年 初披露曲一覧（${debRowsListB[0].length}曲）`, debRowsListB[0])) : ''
      }
    ];

    wrap.innerHTML = `
      <div class="divide-y divide-purple-200/40 text-xs">
        <div class="grid grid-cols-12 pb-1 text-[10.5px] font-bold text-slate-400 items-center">
          <div class="col-span-4">項目（クリックで詳細）</div>
          <div class="col-span-4 text-right text-purple-700">${yA}年</div>
          <div class="col-span-4 text-right text-sky-600 truncate pl-2">${escapeHtml(labelB)}</div>
        </div>
        ${recRows.map(r => {
          const winA = r.valA > r.valB;
          const winB = r.valB > r.valA;
          const clickA = r.actA ? `onclick="triggerArchiveInsightAction('${r.actA}')" class="col-span-4 text-right pl-1 hover:bg-purple-50/50 rounded px-1 -mx-1 cursor-pointer transition"` : 'class="col-span-4 text-right pl-1"';
          const clickB = r.actB ? `onclick="triggerArchiveInsightAction('${r.actB}')" class="col-span-4 text-right pl-2 hover:bg-sky-50/50 rounded px-1 -mx-1 cursor-pointer transition"` : 'class="col-span-4 text-right pl-2"';
          return `<div class="py-2">
            <div class="grid grid-cols-12 items-baseline">
              <div class="col-span-4 font-bold text-slate-700 truncate pr-1" title="${escapeHtml(r.title)}">${escapeHtml(r.title)}</div>
              <div ${clickA}>
                <div class="font-bold font-mono ${winA ? 'text-purple-700' : 'text-slate-800'}">${escapeHtml(r.dispA)}</div>
                <div class="text-[9.5px] text-slate-400 truncate" title="${escapeHtml(r.subA)}">${escapeHtml(r.subA)}</div>
              </div>
              <div ${clickB}>
                <div class="font-bold font-mono ${winB ? 'text-sky-600' : 'text-slate-600'}">${escapeHtml(r.dispB)}</div>
                <div class="text-[9.5px] text-slate-400 truncate" title="${escapeHtml(r.subB)}">${escapeHtml(r.subB)}</div>
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>
    `;
    return;
  }

  // =======================================================================
  // モード3：楽曲・共演（2期間のレパートリー継続・新規曲・TOP曲・コラボ相手の変化）
  // =======================================================================
  const buildSongMapForYears = yrList => {
    const ySet = new Set(yrList);
    const map = {};
    (appData.setlist || []).forEach(r => {
      if (!r || isSetlistRowExcluded(r) || !ySet.has(r.year)) return;
      const t = cleanSingleLineField(r.title);
      const k = normalizeSongCrossKey(t);
      if (!k) return;
      if (!map[k]) map[k] = { key: k, title: t, rows: [] };
      map[k].rows.push(r);
    });
    return map;
  };

  const songsMapA = buildSongMapForYears([yA]);
  const songsMapB = buildSongMapForYears(poolB);
  const allSongKeys = new Set([...Object.keys(songsMapA), ...Object.keys(songsMapB)]);

  const sharedSongs = [];
  const onlyASongs = [];
  const onlyBSongs = [];
  allSongKeys.forEach(k => {
    const inA = !!songsMapA[k];
    const inB = !!songsMapB[k];
    if (inA && inB) sharedSongs.push({ title: songsMapA[k].title, rowsA: songsMapA[k].rows, rowsB: songsMapB[k].rows });
    else if (inA) onlyASongs.push(songsMapA[k]);
    else if (inB) onlyBSongs.push(songsMapB[k]);
  });

  const actOnlyA = onlyASongs.length ? regAct(() => showSetlistDetailModal(
    `${yA}年のみ歌唱（${labelB}未歌唱：${onlyASongs.length}曲）`,
    onlyASongs.flatMap(x => x.rows),
    { defaultView: 'song' }
  )) : '';
  const actShared = sharedSongs.length ? regAct(() => showSetlistDetailModal(
    `${yA}年 ＆ ${labelB} 共通の定番曲（${sharedSongs.length}曲・${yA}年歌唱分）`,
    sharedSongs.flatMap(x => x.rowsA),
    { defaultView: 'song' }
  )) : '';
  const actOnlyB = onlyBSongs.length ? regAct(() => showSetlistDetailModal(
    `${labelB}のみ歌唱（${yA}年未歌唱：${onlyBSongs.length}曲）`,
    onlyBSongs.flatMap(x => x.rows),
    { defaultView: 'song' }
  )) : '';

  const top3A = Object.values(songsMapA).sort((a, b) => b.rows.length - a.rows.length || a.title.localeCompare(b.title, 'ja')).slice(0, 3);
  const top3B = Object.values(songsMapB).sort((a, b) => b.rows.length - a.rows.length || a.title.localeCompare(b.title, 'ja')).slice(0, 3);

  const collabsA = collectArchiveYearCollabSet([yA]);
  const collabsB = collectArchiveYearCollabSet(poolB);
  const sharedCollabs = Array.from(collabsA).filter(n => collabsB.has(n));
  const newCollabsA = Array.from(collabsA).filter(n => !collabsB.has(n));

  const renderCollabMiniChips = (arr, limit = 6) => {
    if (!arr.length) return '<span class="text-[10px] text-slate-400">なし</span>';
    const shown = arr.slice(0, limit).map(n =>
      `<button type="button" onclick="jumpExplorerToCollab('${escapeJsAttr(n)}')" class="px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer">${escapeHtml(n)} ▸</button>`
    ).join('');
    const rest = arr.length > limit ? `<span class="text-[9.5px] text-slate-400 self-center">ほか${arr.length - limit}名</span>` : '';
    return `${shown}${rest}`;
  };

  wrap.innerHTML = `
    <div class="space-y-3 text-xs">
      <div class="space-y-1.5 pb-2.5 sec-divider-b">
        <div class="flex items-center justify-between text-[10.5px] font-bold text-slate-500">
          <span>歌唱レパートリー比較（クリックで曲一覧）</span>
          <span class="font-mono text-slate-400">計${allSongKeys.size}曲</span>
        </div>
        <div class="grid grid-cols-3 gap-1.5 pt-0.5 text-center">
          <button type="button" ${actOnlyA ? `onclick="triggerArchiveInsightAction('${actOnlyA}')"` : ''} class="py-1.5 px-1 rounded-[3px] border border-purple-200/80 hover:bg-purple-50/50 transition ${actOnlyA ? 'cursor-pointer' : 'opacity-60'}">
            <div class="text-[9.5px] font-bold text-purple-700 truncate">${yA}年のみ</div>
            <div class="font-mono font-bold text-sm text-slate-900">${onlyASongs.length}<span class="text-[10px] font-normal text-slate-500 ml-0.5">曲</span></div>
          </button>
          <button type="button" ${actShared ? `onclick="triggerArchiveInsightAction('${actShared}')"` : ''} class="py-1.5 px-1 rounded-[3px] border border-indigo-200/80 hover:bg-indigo-50/50 transition ${actShared ? 'cursor-pointer' : 'opacity-60'}">
            <div class="text-[9.5px] font-bold text-indigo-600 truncate">両方で歌唱</div>
            <div class="font-mono font-bold text-sm text-slate-900">${sharedSongs.length}<span class="text-[10px] font-normal text-slate-500 ml-0.5">曲</span></div>
          </button>
          <button type="button" ${actOnlyB ? `onclick="triggerArchiveInsightAction('${actOnlyB}')"` : ''} class="py-1.5 px-1 rounded-[3px] border border-sky-200/80 hover:bg-sky-50/50 transition ${actOnlyB ? 'cursor-pointer' : 'opacity-60'}">
            <div class="text-[9.5px] font-bold text-sky-600 truncate">${escapeHtml(labelB)}のみ</div>
            <div class="font-mono font-bold text-sm text-slate-900">${onlyBSongs.length}<span class="text-[10px] font-normal text-slate-500 ml-0.5">曲</span></div>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3 pb-2.5 sec-divider-b">
        <div class="min-w-0">
          <div class="text-[10px] font-bold text-purple-700 mb-1">${yA}年 最多歌唱 TOP3</div>
          <div class="space-y-1">
            ${top3A.length ? top3A.map((s, i) => `
              <div class="flex items-center justify-between gap-1 text-[11px]">
                <button type="button" onclick="jumpExplorerToSong('${escapeJsAttr(s.title)}')" class="truncate font-bold text-slate-700 hover:text-purple-700 hover:underline text-left cursor-pointer" title="${escapeHtml(s.title)}">${i + 1}. ${escapeHtml(s.title)}</button>
                <span class="font-mono text-[10px] font-bold text-purple-700 shrink-0">${s.rows.length}回</span>
              </div>
            `).join('') : '<div class="text-[10px] text-slate-400">データなし</div>'}
          </div>
        </div>
        <div class="min-w-0 pl-2 border-l sec-divider-r">
          <div class="text-[10px] font-bold text-sky-600 mb-1 truncate">${escapeHtml(labelB)} 最多歌唱 TOP3</div>
          <div class="space-y-1">
            ${top3B.length ? top3B.map((s, i) => `
              <div class="flex items-center justify-between gap-1 text-[11px]">
                <button type="button" onclick="jumpExplorerToSong('${escapeJsAttr(s.title)}')" class="truncate font-bold text-slate-600 hover:text-sky-700 hover:underline text-left cursor-pointer" title="${escapeHtml(s.title)}">${i + 1}. ${escapeHtml(s.title)}</button>
                <span class="font-mono text-[10px] font-bold text-sky-600 shrink-0">${s.rows.length}回</span>
              </div>
            `).join('') : '<div class="text-[10px] text-slate-400">データなし</div>'}
          </div>
        </div>
      </div>

      <div class="space-y-1.5">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[10px] font-bold text-slate-500 shrink-0">継続共演 (${sharedCollabs.length}名):</span>
          <div class="flex flex-wrap gap-1">${renderCollabMiniChips(sharedCollabs, 5)}</div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[10px] font-bold text-purple-700 shrink-0">${yA}年 新規・復活 (${newCollabsA.length}名):</span>
          <div class="flex flex-wrap gap-1">${renderCollabMiniChips(newCollabsA, 5)}</div>
        </div>
      </div>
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
