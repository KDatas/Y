// =========================================================================
// 12. TAB 4: 配信
// =========================================================================
function onHeatmapAxisChange(changedSide) {
  const rowSel = document.getElementById('hmRowAxisSelect');
  const colSel = document.getElementById('hmColAxisSelect');
  if (!rowSel || !colSel) return;

  const newRow = rowSel.value;
  const newCol = colSel.value;
  if (newRow === newCol) {
    // 同じ軸を選んだ場合は自動で入れ替え
    if (changedSide === 'row') {
      colSel.value = streamHeatmapRowAxis;
    } else {
      rowSel.value = streamHeatmapColAxis;
    }
  }
  streamHeatmapRowAxis = rowSel.value;
  streamHeatmapColAxis = colSel.value;
  hiddenHeatmapRowKeys.clear();
  hiddenHeatmapColKeys.clear();

  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  const catMap = {};
  validStreams.forEach(s => {
    (s.tags && s.tags.length ? s.tags : ['その他']).forEach(t => { catMap[t] = (catMap[t] || 0) + 1; });
  });
  const catEntries = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
  renderStreamHeatmap(validStreams, catEntries);
  syncStreamMonthlyModeButtonsUI();
}

let streamMonthlyMode = 'time';   // 'time' (時間帯) | 'duration' (枠の長さ) | 'category' (カテゴリ)
let streamDonutMode = 'category'; // 初期表示は画像と同じ「配信カテゴリ構成比」、ボタン切替時に連動

function buildStreamCatEntries(validStreams) {
  const catMap = {};
  (validStreams || []).forEach(s => {
    (s.tags && s.tags.length ? s.tags : ['その他']).forEach(t => {
      catMap[t] = (catMap[t] || 0) + 1;
    });
  });
  return {
    catMap,
    catEntries: Object.entries(catMap).sort((a, b) => b[1] - a[1])
  };
}

function isStreamingChartsAtInitialDefault() {
  return (
    streamMonthlyMode === 'time' &&
    streamDonutMode === 'category' &&
    streamHeatmapRowAxis === 'time' &&
    streamHeatmapColAxis === 'dow' &&
    streamHeatmapMetric === 'count' &&
    hiddenHeatmapRowKeys.size === 0 &&
    hiddenHeatmapColKeys.size === 0
  );
}

function syncStreamMonthlyModeButtonsUI() {
  ['time', 'duration', 'category'].forEach(m => {
    const btn = document.getElementById(`stMonthlyModeBtn-${m}`);
    if (btn) btn.className = m === streamMonthlyMode ? 'seg-btn-on' : 'seg-btn-off';
  });
  const resetBtn = document.getElementById('stResetDefaultBtn');
  if (resetBtn) {
    const atDefault = isStreamingChartsAtInitialDefault();
    resetBtn.disabled = atDefault;
    resetBtn.className = atDefault
      ? 'px-2.5 py-1 rounded-[3px] border border-slate-200 bg-white text-[11px] font-bold text-slate-400 opacity-55 cursor-default whitespace-nowrap transition'
      : 'px-2.5 py-1 rounded-[3px] border border-purple-300 bg-purple-50 hover:bg-purple-100 text-[11px] font-bold text-purple-700 cursor-pointer whitespace-nowrap transition';
  }
}

function resetStreamingChartsToDefault() {
  streamMonthlyMode = 'time';
  streamDonutMode = 'category';
  streamHeatmapRowAxis = 'time';
  streamHeatmapColAxis = 'dow';
  streamHeatmapMetric = 'count';
  hiddenHeatmapRowKeys.clear();
  hiddenHeatmapColKeys.clear();

  const bCnt = document.getElementById('hmMetricBtn-count');
  const bHrs = document.getElementById('hmMetricBtn-hours');
  if (bCnt) bCnt.className = 'seg-sm-on';
  if (bHrs) bHrs.className = 'seg-sm-off';

  syncStreamMonthlyModeButtonsUI();

  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  const mDiv = getActiveMonthDivisor(streams, [], [], [], []);
  const { catEntries } = buildStreamCatEntries(validStreams);

  renderStreamMonthlyChartsOnly(streams, validStreams, mDiv);
  renderStreamDonutChart(validStreams, catEntries);
  renderStreamHeatmap(validStreams, catEntries);
  syncStreamMonthlyModeButtonsUI();
}

function setStreamMonthlyMode(mode) {
  const next = (mode === 'duration' || mode === 'category') ? mode : 'time';
  if (streamMonthlyMode === next && streamDonutMode === next && streamHeatmapRowAxis === next) {
    return;
  }
  streamMonthlyMode = next;
  streamDonutMode = next;

  // ヒートマップの行軸も連動切替（列軸が同じ軸だった場合は「曜日」へ自動退避）
  streamHeatmapRowAxis = next;
  if (streamHeatmapColAxis === next) {
    streamHeatmapColAxis = 'dow';
  }
  hiddenHeatmapRowKeys.clear();
  hiddenHeatmapColKeys.clear();

  syncStreamMonthlyModeButtonsUI();

  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  const mDiv = getActiveMonthDivisor(streams, [], [], [], []);
  const { catEntries } = buildStreamCatEntries(validStreams);

  renderStreamMonthlyChartsOnly(streams, validStreams, mDiv);
  renderStreamDonutChart(validStreams, catEntries);
  renderStreamHeatmap(validStreams, catEntries);
}

function getStreamPrimaryCategoryTag(s) {
  const rawTags = Array.isArray(s && s.tags)
    ? s.tags.map(t => String(t || '').trim()).filter(Boolean)
    : [];
  if (!rawTags.length) return '雑談';
  const nonMeta = rawTags.filter(t => !/^(別枠|削除済)$/i.test(t));
  return (nonMeta.length ? nonMeta[0] : rawTags[0]) || '雑談';
}

function renderStreamDonutChart(validStreams, catEntries) {
  const catTitleEl = document.getElementById('streamCatTitle');
  let titleText = '配信カテゴリ構成比';
  let centerLabel = '延べ';
  let centerUnit = '件';
  let entries = []; // { key, label, count, color, filterFn, modalTitle }

  if (streamDonutMode === 'time') {
    titleText = '配信時間帯構成比';
    centerLabel = '合計';
    centerUnit = '回';
    const orderedBands = TIME_BANDS.slice().reverse();
    orderedBands.forEach(tb => {
      const cnt = validStreams.filter(s => getTimeBandKey(s.hour) === tb.key).length;
      if (cnt > 0) {
        entries.push({
          key: tb.key,
          label: tb.label,
          count: cnt,
          color: tb.color,
          modalTitle: `配信時間帯「${tb.label}」一覧`,
          filterFn: s => getTimeBandKey(s.hour) === tb.key
        });
      }
    });
  } else if (streamDonutMode === 'duration') {
    titleText = '配信枠の長さ構成比';
    centerLabel = '合計';
    centerUnit = '回';
    DURATION_BANDS.forEach(db => {
      const cnt = validStreams.filter(s => getDurationBandKey(getStreamSeconds(s)) === db.key).length;
      if (cnt > 0) {
        entries.push({
          key: db.key,
          label: db.label,
          count: cnt,
          color: db.color,
          modalTitle: `枠の長さ「${db.label}」一覧`,
          filterFn: s => getDurationBandKey(getStreamSeconds(s)) === db.key
        });
      }
    });
  } else {
    titleText = '配信カテゴリ構成比';
    centerLabel = '延べ';
    centerUnit = '件';
    (catEntries || []).forEach(([tag, cnt]) => {
      if (cnt > 0) {
        entries.push({
          key: tag,
          label: tag,
          count: cnt,
          color: getStreamCatColor(tag),
          modalTitle: `配信カテゴリ「${tag}」一覧`,
          filterFn: s => (s.tags && s.tags.length ? s.tags : ['その他']).includes(tag)
        });
      }
    });
  }

  if (catTitleEl) catTitleEl.textContent = titleText;

  const hasData = entries.length > 0;
  const donutLabels = hasData ? entries.map(e => e.label) : ['データなし'];
  const donutVals = hasData ? entries.map(e => e.count) : [1];
  const donutCols = hasData ? entries.map(e => e.color) : ['#e2e8f0'];
  const totalCount = hasData ? entries.reduce((sum, e) => sum + e.count, 0) : 0;

  createChart('streamCat', 'chartStreamCat', {
    type: 'doughnut',
    data: {
      labels: donutLabels,
      datasets: [{ data: donutVals, backgroundColor: donutCols, borderWidth: 1 }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '58%',
      onClick: (evt, elems) => {
        if (!elems.length || !hasData) return;
        const picked = entries[elems[0].index];
        if (!picked) return;
        showStreamDetailModal(picked.modalTitle, validStreams.filter(picked.filterFn));
      },
      plugins: {
        centerText: { label: centerLabel, unit: centerUnit },
        legend: { display: false },
        tooltip: {
          enabled: hasData,
          callbacks: {
            label: ctx => {
              const v = Number(ctx.parsed) || 0;
              const pct = totalCount > 0 ? ((v / totalCount) * 100).toFixed(1) : '0.0';
              return `${ctx.label}: ${v}${centerUnit} (${pct}%)`;
            }
          }
        }
      }
    }
  });
  renderCustomLegend('legendStreamCat', 'streamCat', donutLabels, donutVals, donutCols);
}

function renderStreamMonthlyChartsOnly(preStreams = null, preValidStreams = null, preMDiv = null) {
  const streams = preStreams || filterBySelectedYear(appData.streams);
  const validStreams = preValidStreams || streams.filter(s => !s.isError);
  const mDiv = preMDiv !== null ? preMDiv : getActiveMonthDivisor(streams, [], [], [], []);
  const months = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);

  syncStreamMonthlyModeButtonsUI();

  const countTitleEl = document.getElementById('streamCountChartTitle');
  const hoursTitleEl = document.getElementById('streamHoursChartTitle');
  if (countTitleEl) countTitleEl.textContent = '月別 配信回数';
  if (hoursTitleEl) hoursTitleEl.textContent = '月別 配信時間 (h)';

  let seriesDefs = [];
  let reverseLegend = false;
  let modalModeSuffix = '時間帯別';

  if (streamMonthlyMode === 'duration') {
    modalModeSuffix = '枠の長さ別';
    reverseLegend = false;
    const activeDurBands = DURATION_BANDS.filter(db =>
      streams.some(s => getDurationBandKey(getStreamSeconds(s)) === db.key)
    );
    const useBands = activeDurBands.length ? activeDurBands : DURATION_BANDS.slice(0, 5);
    seriesDefs = useBands.map(db => ({
      label: db.label,
      color: db.color,
      match: s => getDurationBandKey(getStreamSeconds(s)) === db.key
    }));
  } else if (streamMonthlyMode === 'category') {
    modalModeSuffix = 'カテゴリ別';
    reverseLegend = false;
    const primaryCnt = {};
    streams.forEach(s => {
      const pt = getStreamPrimaryCategoryTag(s);
      primaryCnt[pt] = (primaryCnt[pt] || 0) + (s.isError ? 0.001 : 1);
    });
    const orderedCats = Object.entries(primaryCnt)
      .sort((a, b) => b[1] - a[1])
      .map(([t]) => t);
    const useCats = orderedCats.length ? orderedCats : ['雑談'];
    seriesDefs = useCats.map(tag => ({
      label: tag,
      color: getStreamCatColor(tag),
      match: s => getStreamPrimaryCategoryTag(s) === tag
    }));
  } else {
    modalModeSuffix = '時間帯別';
    reverseLegend = true;
    const activeTimeBands = TIME_BANDS.filter(tb =>
      streams.some(s => getTimeBandKey(s.hour) === tb.key)
    );
    const useTimeBands = activeTimeBands.length ? activeTimeBands : TIME_BANDS;
    seriesDefs = useTimeBands.map(tb => ({
      label: tb.label,
      color: tb.color,
      match: s => getTimeBandKey(s.hour) === tb.key
    }));
  }

  const countDS = seriesDefs.map(def => ({
    label: def.label,
    data: Array.from({ length: 12 }, (_, mi) =>
      validStreams.filter(s => s.month === mi + 1 && def.match(s)).length
    ),
    backgroundColor: def.color,
    borderRadius: 0,
    _filterFn: def.match
  }));

  const hoursDS = seriesDefs.map(def => ({
    label: def.label,
    data: Array.from({ length: 12 }, (_, mi) => {
      const sec = streams
        .filter(s => s.month === mi + 1 && def.match(s))
        .reduce((a, b) => a + getStreamSeconds(b), 0);
      return Math.round((sec / 3600) * 10) / 10;
    }),
    backgroundColor: def.color,
    borderRadius: 0,
    _filterFn: def.match
  }));

  const handleMonthlyBarClick = (datasets, elems, chart) => {
    if (!elems.length) return;
    const m = elems[0].index + 1;
    const monthList = streams.filter(s => s.month === m);
    let orderedDS = datasets.map((ds, idx) => ({ ds, idx }))
      .filter(({ idx }) => !chart || chart.isDatasetVisible(idx));
    if (reverseLegend) orderedDS = orderedDS.reverse();
    const groups = orderedDS.map(({ ds }) => ({
      label: ds.label,
      color: ds.backgroundColor,
      items: typeof ds._filterFn === 'function' ? monthList.filter(ds._filterFn) : monthList
    })).filter(g => g.items.length > 0);
    const matchedSet = new Set();
    groups.forEach(g => g.items.forEach(item => matchedSet.add(item)));
    const clickedLabel = (datasets[elems[0].datasetIndex] && datasets[elems[0].datasetIndex].label) || '';
    showStreamDetailModal(`${m}月 配信一覧（${modalModeSuffix}）`, Array.from(matchedSet), { groups, focusLabel: clickedLabel });
  };

  createChart('streamMonthly', 'chartStreamMonthly', {
    type: 'bar',
    data: { labels: months, datasets: countDS },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems, chart) => handleMonthlyBarClick(countDS, elems, chart),
      plugins: {
        barTotal: { enabled: true, unit: '回', summaryElId: 'streamMonthlySummary', monthDiv: mDiv },
        legend: {
          display: true,
          position: 'bottom',
          reverse: reverseLegend,
          labels: { font: { size: 10 }, boxWidth: 10 }
        }
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { stacked: true, beginAtZero: true, ticks: { font: { size: 10 } }, grid: { color: '#f1f5f9' } }
      }
    }
  });

  createChart('streamHoursMonthly', 'chartStreamHoursMonthly', {
    type: 'bar',
    data: { labels: months, datasets: hoursDS },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems, chart) => handleMonthlyBarClick(hoursDS, elems, chart),
      plugins: {
        barTotal: { enabled: true, fixed1: true, unit: 'h', summaryElId: 'streamHoursSummary', monthDiv: mDiv },
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${(Number(ctx.parsed.y) || 0).toFixed(1)}h`
          }
        },
        legend: {
          display: true,
          position: 'bottom',
          reverse: reverseLegend,
          labels: { font: { size: 10 }, boxWidth: 10 }
        }
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { stacked: true, beginAtZero: true, ticks: { font: { size: 10 } }, grid: { color: '#f1f5f9' } }
      }
    }
  });
}

function renderStreamingSection() {
  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  const mDiv = getActiveMonthDivisor(streams, [], [], [], []);
  const { catMap, catEntries } = buildStreamCatEntries(validStreams);

  // 1段目：左＝月別 配信回数 ／ 右＝月別 配信時間 (h)
  renderStreamMonthlyChartsOnly(streams, validStreams, mDiv);

  // 2段目左：構成比ドーナツチャート（初期表示＝カテゴリ、以降はボタン切替に連動）
  renderStreamDonutChart(validStreams, catEntries);

  // 配信サマリーカード（ミニ記録4枚）＆配信時間 TOP10
  renderStreamSummaryCards(streams, validStreams);
  renderStreamTopDuration(streams, validStreams);

  // -----------------------------------------------------------------------
  // 2段目右：ヒートマップ（モード連動 ＋ 総数モード時は軸を自由切替）
  // -----------------------------------------------------------------------
  renderStreamHeatmap(validStreams, catEntries);

  // -----------------------------------------------------------------------
  // 3段目：配信詳細ログ（種別・時間帯チェックボックス複数選択）
  // -----------------------------------------------------------------------
  // 年度変更等で存在しないタグが選択状態に残っていたら整理
  Array.from(selectedStreamLogTags).forEach(t => {
    if (!catMap[t]) selectedStreamLogTags.delete(t);
  });
  window._streamLogAllTagsCache = catEntries.map(([t]) => t);
  const sListWrap = document.getElementById('streamLogListViewWrap');
  const sGalWrap = document.getElementById('streamLogGalleryViewWrap');
  const sGalCtrls = document.getElementById('streamGalleryControls');
  if (sListWrap) sListWrap.classList.toggle('hidden', streamLogViewMode !== 'list');
  if (sGalWrap) sGalWrap.classList.toggle('hidden', streamLogViewMode !== 'gallery');
  if (sGalCtrls) sGalCtrls.classList.toggle('hidden', streamLogViewMode !== 'gallery');
  const sBtnList = document.getElementById('streamLogViewBtn-list');
  const sBtnGal = document.getElementById('streamLogViewBtn-gallery');
  if (sBtnList) sBtnList.className = streamLogViewMode === 'list' ? 'seg-btn-on' : 'seg-btn-off';
  if (sBtnGal) sBtnGal.className = streamLogViewMode === 'gallery' ? 'seg-btn-on' : 'seg-btn-off';
  [4, 5, 6].forEach(n => {
    const cb = document.getElementById(`stGalColBtn-${n}`);
    if (cb) cb.className = n === streamGalleryCols ? 'seg-sm-on' : 'seg-sm-off';
  });

  renderStreamLogFilterDropdowns(streams, catEntries);
  renderStreamLogsTable();
}

function getHeatmapAxisItems(axisKey, validStreams, catEntries) {
  if (axisKey === 'dow') {
    const dows = [
      { key: '1', label: '月', short: '月', dowIdx: 1 },
      { key: '2', label: '火', short: '火', dowIdx: 2 },
      { key: '3', label: '水', short: '水', dowIdx: 3 },
      { key: '4', label: '木', short: '木', dowIdx: 4 },
      { key: '5', label: '金', short: '金', dowIdx: 5 },
      { key: '6', label: '土', short: '土', dowIdx: 6, isSat: true },
      { key: '0', label: '日', short: '日', dowIdx: 0, isSun: true }
    ];
    return {
      axisName: '曜日',
      items: dows.map(d => ({
        key: d.key,
        label: d.label,
        isSat: !!d.isSat,
        isSun: !!d.isSun,
        match: s => s.dow === d.dowIdx
      }))
    };
  }
  if (axisKey === 'time') {
    const active = TIME_BANDS.slice().reverse().filter(b =>
      validStreams.some(s => getTimeBandKey(s.hour) === b.key)
    );
    return {
      axisName: '時間帯',
      items: active.map(b => ({
        key: b.key,
        label: b.label,
        match: s => getTimeBandKey(s.hour) === b.key
      }))
    };
  }
  if (axisKey === 'duration') {
    const active = DURATION_BANDS.filter(b =>
      validStreams.some(s => getDurationBandKey(getStreamSeconds(s)) === b.key)
    );
    return {
      axisName: '配信時間',
      items: active.map(db => ({
        key: db.key,
        label: db.label,
        match: s => getDurationBandKey(getStreamSeconds(s)) === db.key
      }))
    };
  }
  // category
  const allTags = (catEntries || []).map(x => x[0]);
  return {
    axisName: '配信種別',
    items: (allTags.length ? allTags : ['雑談']).map(t => ({
      key: t,
      label: t,
      match: s => (s.tags && s.tags.length ? s.tags : ['その他']).includes(t)
    }))
  };
}

const hiddenHeatmapRowKeys = new Set();
const hiddenHeatmapColKeys = new Set();

function toggleHeatmapRowHidden(key) {
  if (hiddenHeatmapRowKeys.has(key)) hiddenHeatmapRowKeys.delete(key);
  else hiddenHeatmapRowKeys.add(key);
  rerenderStreamHeatmapOnly();
}

function toggleHeatmapColHidden(key) {
  if (hiddenHeatmapColKeys.has(key)) hiddenHeatmapColKeys.delete(key);
  else hiddenHeatmapColKeys.add(key);
  rerenderStreamHeatmapOnly();
}

function resetHeatmapHiddenItems() {
  hiddenHeatmapRowKeys.clear();
  hiddenHeatmapColKeys.clear();
  rerenderStreamHeatmapOnly();
}

function rerenderStreamHeatmapOnly() {
  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  const catMap = {};
  validStreams.forEach(s => {
    (s.tags && s.tags.length ? s.tags : ['その他']).forEach(t => { catMap[t] = (catMap[t] || 0) + 1; });
  });
  const catEntries = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
  renderStreamHeatmap(validStreams, catEntries);
}

function renderStreamHeatmap(validStreams, catEntries) {
  const container = document.getElementById('heatmapContainer');
  const titleEl = document.getElementById('streamHeatmapTitle');
  const axisWrap = document.getElementById('streamHeatmapAxisWrap');
  if (!container) return;

  let rowAxisKey = 'time';
  let colAxisKey = 'dow';

  if (axisWrap) axisWrap.classList.remove('hidden');
  const rowSel = document.getElementById('hmRowAxisSelect');
  const colSel = document.getElementById('hmColAxisSelect');
  if (rowSel) rowSel.value = streamHeatmapRowAxis;
  if (colSel) colSel.value = streamHeatmapColAxis;
  rowAxisKey = streamHeatmapRowAxis;
  colAxisKey = streamHeatmapColAxis;

  const rowDef = getHeatmapAxisItems(rowAxisKey, validStreams, catEntries);
  const colDef = getHeatmapAxisItems(colAxisKey, validStreams, catEntries);

  if (titleEl) {
    titleEl.textContent = '配信ヒートマップ';
  }

  const grid = {};
  let maxVal = 0;

  rowDef.items.forEach(r => {
    grid[r.key] = {};
    colDef.items.forEach(c => { grid[r.key][c.key] = []; });
  });

  validStreams.forEach(s => {
    rowDef.items.forEach(r => {
      if (!r.match(s)) return;
      colDef.items.forEach(c => {
        if (c.match(s)) {
          grid[r.key][c.key].push(s);
          if (grid[r.key][c.key].length > maxVal) maxVal = grid[r.key][c.key].length;
        }
      });
    });
  });

  const isHoursMetric = streamHeatmapMetric === 'hours';
  const getCellVal = (arr) => {
    if (!arr || !arr.length) return 0;
    if (!isHoursMetric) return arr.length;
    const sec = arr.reduce((a, b) => a + getStreamSeconds(b), 0);
    return Math.round((sec / 3600) * 10) / 10;
  };

  const visibleRows = rowDef.items.filter(r => !hiddenHeatmapRowKeys.has(r.key));
  const visibleCols = colDef.items.filter(c => !hiddenHeatmapColKeys.has(c.key));

  // 非ゼロの全セル値を昇順ソートし、等量分配（分位数）で5段階ランク付け（表示中のみ）
  const nonZeroVals = [];
  visibleRows.forEach(r => {
    visibleCols.forEach(c => {
      const v = getCellVal(grid[r.key][c.key]);
      if (v > 0) nonZeroVals.push(v);
    });
  });
  nonZeroVals.sort((a, b) => a - b);

  const getHeatStyle = (val) => {
    if (val === 0) return { cls: 'heatmap-zero-hatch', style: '' };
    const total = nonZeroVals.length;
    let pct = 1;
    if (total > 1) {
      const firstIdx = nonZeroVals.indexOf(val);
      const lastIdx = nonZeroVals.lastIndexOf(val);
      const avgRank = (firstIdx + lastIdx) / 2;
      pct = avgRank / (total - 1);
    }
    let alpha = 0.16;
    if (pct >= 0.8) alpha = 0.92;
    else if (pct >= 0.6) alpha = 0.72;
    else if (pct >= 0.4) alpha = 0.52;
    else if (pct >= 0.2) alpha = 0.34;
    const txt = alpha >= 0.52 ? 'text-white' : 'text-purple-950';
    return { cls: `${txt} border border-purple-200/50`, style: `background-color:rgba(147,51,234,${alpha});` };
  };

  window._heatmapGridCache = grid;

  const colCount = visibleCols.length;
  const colWidthPx = colAxisKey === 'category' ? 76 : (colAxisKey === 'time' ? 88 : 54);
  const useFixedCols = colCount > 7 || colAxisKey === 'category';
  const tableCls = useFixedCols
    ? 'table-fixed text-[11px] border-separate border-spacing-1'
    : 'w-full table-fixed text-[11px] border-separate border-spacing-1';
  const tableStyle = useFixedCols ? `width:${96 + colCount * colWidthPx}px;` : '';

  const hiddenRowItems = rowDef.items.filter(r => hiddenHeatmapRowKeys.has(r.key));
  const hiddenColItems = colDef.items.filter(c => hiddenHeatmapColKeys.has(c.key));
  let hiddenBarHtml = '';
  if (hiddenRowItems.length || hiddenColItems.length) {
    hiddenBarHtml = `<div class="flex flex-wrap items-center gap-1 mb-1.5 px-1 text-[10px]">
      <span class="text-slate-400 font-bold">非表示中：</span>
      ${hiddenRowItems.map(r => `<button type="button" onclick="toggleHeatmapRowHidden('${escapeJsAttr(r.key)}')" class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 line-through hover:bg-purple-100 hover:text-purple-700 transition cursor-pointer" title="クリックで再表示">${escapeHtml(r.label)}</button>`).join('')}
      ${hiddenColItems.map(c => `<button type="button" onclick="toggleHeatmapColHidden('${escapeJsAttr(c.key)}')" class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 line-through hover:bg-purple-100 hover:text-purple-700 transition cursor-pointer" title="クリックで再表示">${escapeHtml(c.label)}</button>`).join('')}
      <button type="button" onclick="resetHeatmapHiddenItems()" class="ml-auto px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-bold hover:bg-purple-100 transition cursor-pointer">すべて表示</button>
    </div>`;
  }

  let html = hiddenBarHtml + `<table class="${tableCls}" style="${tableStyle}"><colgroup><col style="width:96px;" />${visibleCols.map(() => `<col style="${useFixedCols ? `width:${colWidthPx}px;` : ''}" />`).join('')}</colgroup><thead><tr><th class="sticky top-0 left-0 z-20 hm-sticky-bg text-left text-slate-400 font-bold px-1 py-1 whitespace-nowrap truncate">${escapeHtml(rowDef.axisName)}</th>`;
  visibleCols.forEach(c => {
    const safeCKey = escapeJsAttr(c.key);
    const thCls = c.isSat
      ? 'text-sky-600 border-b-2 border-sky-400/70'
      : (c.isSun ? 'text-rose-600 border-b-2 border-rose-400/70' : 'text-slate-600');
    html += `<th onclick="toggleHeatmapColHidden('${safeCKey}')" class="sticky top-0 z-10 hm-sticky-bg text-center font-black py-1 px-1 whitespace-nowrap truncate cursor-pointer hover:opacity-60 transition ${thCls}" title="クリックで「${escapeHtml(c.label)}」を非表示">${escapeHtml(c.label)}</th>`;
  });
  html += `</tr></thead><tbody>`;

  visibleRows.forEach(r => {
    const safeRKey = escapeJsAttr(r.key);
    const safeRLabel = escapeJsAttr(r.label);
    const rowTdCls = r.isSat
      ? 'text-sky-600 border-l-2 border-sky-400/70 pl-1.5 pr-1'
      : (r.isSun ? 'text-rose-600 border-l-2 border-rose-400/70 pl-1.5 pr-1' : 'text-slate-600 pr-1');

    html += `<tr><td onclick="toggleHeatmapRowHidden('${safeRKey}')" class="sticky left-0 z-10 hm-sticky-bg font-bold whitespace-nowrap truncate text-[10px] cursor-pointer hover:opacity-60 transition ${rowTdCls}" title="クリックで「${escapeHtml(r.label)}」を非表示">${escapeHtml(r.label)}</td>`;
    visibleCols.forEach(c => {
      const safeCKey = escapeJsAttr(c.key);
      const safeCLabel = escapeJsAttr(c.label);
      const val = getCellVal(grid[r.key][c.key]);
      const st = getHeatStyle(val);
      const dispText = isHoursMetric ? (val > 0 ? val.toFixed(1) : '0') : String(val);
      html += `<td class="text-center"><button onclick="openHeatmapCell('${safeRKey}', '${safeCKey}', '${safeRLabel}', '${safeCLabel}')" class="w-full py-1.5 px-1 rounded-lg font-black transition hover:scale-105 cursor-pointer ${st.cls}" style="${st.style}">${dispText}</button></td>`;
    });
    html += `</tr>`;
  });
  html += `</tbody></table>`;
  container.innerHTML = html;
  syncStreamMonthlyModeButtonsUI();
}

function openHeatmapCell(rowKey, colKey, rowLabel, colLabel) {
  const list = (window._heatmapGridCache && window._heatmapGridCache[rowKey] && window._heatmapGridCache[rowKey][colKey]) || [];
  showStreamDetailModal(`${rowLabel} × ${colLabel} の配信一覧`, list);
}

function setStreamLogMonthFilter(m) {
  streamLogMonthFilter = m;
  renderStreamLogsTable();
}

function renderStreamLogMonthPills(yearStreams) {
  const wrap = document.getElementById('streamLogMonthPills');
  if (!wrap) return;
  const counts = {};
  (yearStreams || []).forEach(s => {
    if (s.month >= 1 && s.month <= 12) counts[s.month] = (counts[s.month] || 0) + 1;
  });
  wrap.innerHTML = buildFlatMonthPillsHtml(counts, (yearStreams || []).length, streamLogMonthFilter, 'setStreamLogMonthFilter', false);
}

function setStreamLogViewMode(mode) {
  streamLogViewMode = mode === 'gallery' ? 'gallery' : 'list';
  const listWrap = document.getElementById('streamLogListViewWrap');
  const galWrap = document.getElementById('streamLogGalleryViewWrap');
  const galCtrls = document.getElementById('streamGalleryControls');
  if (listWrap) listWrap.classList.toggle('hidden', streamLogViewMode !== 'list');
  if (galWrap) galWrap.classList.toggle('hidden', streamLogViewMode !== 'gallery');
  if (galCtrls) galCtrls.classList.toggle('hidden', streamLogViewMode !== 'gallery');

  const bList = document.getElementById('streamLogViewBtn-list');
  const bGal = document.getElementById('streamLogViewBtn-gallery');
  if (bList) bList.className = streamLogViewMode === 'list' ? 'seg-btn-on' : 'seg-btn-off';
  if (bGal) bGal.className = streamLogViewMode === 'gallery' ? 'seg-btn-on' : 'seg-btn-off';

  renderStreamLogsTable();
}

function setStreamGalleryCols(cols) {
  streamGalleryCols = cols;
  [4, 5, 6].forEach(n => {
    const b = document.getElementById(`stGalColBtn-${n}`);
    if (b) b.className = n === cols ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderStreamLogsTable();
}

function toggleStreamGalleryThumbOnly() {
  streamGalleryThumbOnly = !streamGalleryThumbOnly;
  const b = document.getElementById('stGalThumbOnlyBtn');
  if (b) {
    b.className = streamGalleryThumbOnly
      ? 'px-2 py-0.5 rounded-lg bg-purple-700 text-white text-[10px] font-bold shadow-sm transition cursor-pointer whitespace-nowrap'
      : 'px-2 py-0.5 rounded-lg border border-purple-200 text-[10px] font-bold text-purple-700 hover:bg-purple-50 transition cursor-pointer whitespace-nowrap';
  }
  renderStreamLogsTable();
}

function renderStreamLogsGallery(list) {
  const wrap = document.getElementById('streamLogGalleryViewWrap');
  if (!wrap) return;

  const items = streamGalleryThumbOnly
    ? list.filter(s => s && String(s.thumb || '').trim() !== '')
    : list;

  if (!items.length) {
    wrap.innerHTML = `<div class="py-10 text-center text-xs text-slate-400">${streamGalleryThumbOnly ? 'サムネイル付きの該当配信がありません' : '該当する配信ログがありません'}</div>`;
    return;
  }

  const gridColsCls = streamGalleryCols === 4
    ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
    : (streamGalleryCols === 6
      ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6'
      : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-5');

  wrap.innerHTML = `<div class="grid ${gridColsCls} gap-3">${items.map(s => {
    const cleanTitle = String(s.title || '').replace(/\r?\n+/g, ' ').trim();
    const safeTitle = escapeHtml(cleanTitle);
    const tags = (s.tags && s.tags.length) ? s.tags : ['雑談'];
    const primaryTag = tags[0];
    const bc = getStreamCatColor(primaryTag);
    const thumbSrc = String(s.thumb || '').trim();
    const posStyle = s.thumbPos ? `object-position:${normalizeThumbPos(s.thumbPos)};` : '';
    const emoji = tags.some(t => /歌枠|カラオケ/i.test(t)) ? '' : (tags.some(t => /ゲーム/i.test(t)) ? '' : '');
    const dateParts = String(s.dateStr || '').split(' ');
    const dateOnly = dateParts[0] || '';
    const timeOnly = dateParts[1] || '';
    const durText = formatSecondsHMS(getStreamSeconds(s));
    const linkedGrp = s.linkId ? getLinkedStreamGroup(s) : [];
    const linkInfoTxt = linkedGrp.length >= 2
      ? `🔗${linkedGrp.length}枠(計${formatSecondsHMS(linkedGrp.reduce((a, x) => a + getStreamSeconds(x), 0))})`
      : '';
    const linkedSl = getStreamLinkedSetlist(s);
    const setlistTxt = linkedSl.length ? `Setlist (${linkedSl.length})` : '';
    const baseSubParts = [timeOnly, tags.join(' · ')].filter(Boolean).join(' · ');
    const subParts = [baseSubParts, setlistTxt, s.collab ? `コラボ: ${s.collab}` : '', linkInfoTxt, s.note || ''].filter(Boolean).join(' · ');

    const subHtmlSegments = [];
    if (baseSubParts) subHtmlSegments.push(`<span>${escapeHtml(baseSubParts)}</span>`);
    if (linkedSl.length) {
      subHtmlSegments.push(`<span onclick="event.stopPropagation(); openStreamSetlistModal('${escapeJsAttr(s._uid)}')" class="cal-setlist-sub cursor-pointer" title="クリックでセットリスト（${linkedSl.length}曲）を表示">Setlist (${linkedSl.length}) ›</span>`);
    }
    if (s.collab) subHtmlSegments.push(`<span class="cal-collab-sub">コラボ: ${escapeHtml(s.collab)}</span>`);
    if (linkInfoTxt) subHtmlSegments.push(`<span class="text-purple-600 font-bold">${escapeHtml(linkInfoTxt)}</span>`);
    if (s.note) subHtmlSegments.push(`<span>${escapeHtml(s.note)}</span>`);

    const subLineHtml = subHtmlSegments.length
      ? `<div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(subParts)}">${subHtmlSegments.join(' · ')}</div>`
      : '';

    const thumbAreaHtml = thumbSrc
      ? `<img src="${escapeHtml(thumbSrc)}" alt="${safeTitle}" loading="lazy" style="${posStyle}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
         <div class="hidden w-full h-full flex flex-col items-center justify-center mv-thumb-fallback">
           <span class="text-2xl opacity-70">${emoji}</span>
           <span class="text-[10px] font-bold opacity-75 mt-1">${escapeHtml(primaryTag)}</span>
         </div>`
      : `<div class="w-full h-full flex flex-col items-center justify-center mv-thumb-fallback">
           <span class="text-2xl opacity-70">${emoji}</span>
           <span class="text-[10px] font-bold opacity-75 mt-1">${escapeHtml(primaryTag)}</span>
         </div>`;

    const exclOverlayHtml = s.isError
      ? `<div class="absolute inset-0 mv-excl-overlay flex items-center justify-center">
           <span class="px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-bold">回数除外</span>
         </div>`
      : '';

    return `<div onclick="openSingleStreamModal('${escapeJsAttr(s._uid)}')" class="group mv-gallery-card rounded-2xl overflow-hidden bg-white border border-purple-100/90 hover:border-purple-300 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col ${s.isError ? 'opacity-75' : ''}">
      <div class="relative w-full aspect-video bg-slate-900/10 overflow-hidden shrink-0">
        ${thumbAreaHtml}
        ${exclOverlayHtml}
        <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shadow-sm" style="background-color:${bc};">${escapeHtml(primaryTag)}</span>
        <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/70 text-white text-[10px] font-mono font-bold backdrop-blur-xs">${escapeHtml(dateOnly)}</span>
        <span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-mono font-bold">${escapeHtml(durText)}</span>
      </div>
      <div class="p-2.5 flex-1">
        <div class="text-xs leading-snug log-title-clamp ${s.isError ? 'line-through text-slate-400 font-semibold' : 'font-extrabold text-slate-800'}" title="${safeTitle}">${safeTitle}</div>
        ${subLineHtml}
      </div>
    </div>`;
  }).join('')}</div>`;
}

function toggleStreamLogFilterMenu(kind, evt) {
  if (evt) evt.stopPropagation();
  const tagMenu = document.getElementById('logTagFilterMenu');
  const timeMenu = document.getElementById('logTimeFilterMenu');
  if (kind === 'tag') {
    if (timeMenu) timeMenu.classList.add('hidden');
    if (tagMenu) tagMenu.classList.toggle('hidden');
  } else {
    if (tagMenu) tagMenu.classList.add('hidden');
    if (timeMenu) timeMenu.classList.toggle('hidden');
  }
}

document.addEventListener('click', (e) => {
  const tagWrap = document.getElementById('logTagFilterWrap');
  const tagMenu = document.getElementById('logTagFilterMenu');
  if (tagWrap && tagMenu && !tagWrap.contains(e.target)) {
    tagMenu.classList.add('hidden');
  }
  const timeWrap = document.getElementById('logTimeFilterWrap');
  const timeMenu = document.getElementById('logTimeFilterMenu');
  if (timeWrap && timeMenu && !timeWrap.contains(e.target)) {
    timeMenu.classList.add('hidden');
  }
});

function renderStreamLogFilterDropdowns(yearStreams, catEntries) {
  const tagListEl = document.getElementById('logTagFilterList');
  if (tagListEl) {
    tagListEl.innerHTML = (catEntries || []).length
      ? catEntries.map(([tag, cnt]) => {
          const checked = selectedStreamLogTags.has(tag);
          const col = getStreamCatColor(tag);
          const safeTagJs = escapeJsAttr(tag);
          return `<label class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-purple-50 cursor-pointer select-none">
            <span class="flex items-center gap-1.5 min-w-0">
              <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleStreamLogTagOption('${safeTagJs}')" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
              <span class="w-2 h-2 rounded-full shrink-0" style="background-color:${typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(col) : col};"></span>
              <span class="truncate font-bold text-slate-700">${escapeHtml(tag)}</span>
            </span>
            <span class="text-[10px] font-mono text-slate-400 shrink-0">${cnt}</span>
          </label>`;
        }).join('')
      : '<div class="py-3 text-center text-slate-400 text-[10px]">データなし</div>';
  }

  const timeListEl = document.getElementById('logTimeFilterList');
  if (timeListEl) {
    const timeCounts = {};
    (yearStreams || []).forEach(s => {
      const tk = getTimeBandKey(s.hour);
      timeCounts[tk] = (timeCounts[tk] || 0) + 1;
    });
    const orderedBands = TIME_BANDS.slice().reverse(); // 朝 → 昼 → 夕方 → 夜 → 深夜
    timeListEl.innerHTML = orderedBands.map(tb => {
      const checked = selectedStreamLogTimes.has(tb.key);
      const cnt = timeCounts[tb.key] || 0;
      return `<label class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-purple-50 cursor-pointer select-none">
        <span class="flex items-center gap-1.5 min-w-0">
          <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleStreamLogTimeOption('${tb.key}')" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
          <span class="w-2 h-2 rounded-full shrink-0" style="background-color:${typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(tb.color) : tb.color};"></span>
          <span class="truncate font-bold text-slate-700">${escapeHtml(tb.label)}</span>
        </span>
        <span class="text-[10px] font-mono text-slate-400 shrink-0">${cnt}</span>
      </label>`;
    }).join('');
  }

  updateStreamLogFilterBtnLabels();
}

function updateStreamLogFilterBtnLabels() {
  const activeCls = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-700 text-[11px] font-bold text-white bg-purple-700 hover:bg-purple-800 shadow-sm transition cursor-pointer whitespace-nowrap';
  const idleCls = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-200 text-[11px] font-bold text-slate-700 bg-white hover:bg-purple-50 transition cursor-pointer whitespace-nowrap';

  const tagBtn = document.getElementById('logTagFilterBtn');
  const tagText = document.getElementById('logTagFilterBtnText');
  if (tagBtn && tagText) {
    const sz = selectedStreamLogTags.size;
    if (sz === 0) {
      tagText.textContent = 'すべての種別';
      tagBtn.className = idleCls;
    } else if (sz === 1) {
      tagText.textContent = Array.from(selectedStreamLogTags)[0];
      tagBtn.className = activeCls;
    } else {
      tagText.textContent = `種別 (${sz}件)`;
      tagBtn.className = activeCls;
    }
  }

  const timeBtn = document.getElementById('logTimeFilterBtn');
  const timeText = document.getElementById('logTimeFilterBtnText');
  if (timeBtn && timeText) {
    const sz = selectedStreamLogTimes.size;
    if (sz === 0) {
      timeText.textContent = 'すべての時間帯';
      timeBtn.className = idleCls;
    } else if (sz === 1) {
      const k = Array.from(selectedStreamLogTimes)[0];
      const tb = TIME_BANDS.find(b => b.key === k);
      timeText.textContent = tb ? tb.short : k;
      timeBtn.className = activeCls;
    } else {
      timeText.textContent = `時間帯 (${sz}件)`;
      timeBtn.className = activeCls;
    }
  }
}

function refreshStreamLogDropdownAndTable() {
  const yearStreams = filterBySelectedYear(appData.streams);
  const validStreams = yearStreams.filter(s => !s.isError);
  const catMap = {};
  validStreams.forEach(s => {
    (s.tags && s.tags.length ? s.tags : ['その他']).forEach(t => { catMap[t] = (catMap[t] || 0) + 1; });
  });
  const catEntries = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
  renderStreamLogFilterDropdowns(yearStreams, catEntries);
  renderStreamLogsTable();
}

function toggleStreamLogTagOption(tag) {
  if (selectedStreamLogTags.has(tag)) selectedStreamLogTags.delete(tag);
  else selectedStreamLogTags.add(tag);
  updateStreamLogFilterBtnLabels();
  renderStreamLogsTable();
}

function clearStreamLogTags() {
  selectedStreamLogTags.clear();
  refreshStreamLogDropdownAndTable();
}

function selectAllStreamLogTags() {
  (window._streamLogAllTagsCache || []).forEach(t => selectedStreamLogTags.add(t));
  refreshStreamLogDropdownAndTable();
}

function toggleStreamLogTimeOption(timeKey) {
  if (selectedStreamLogTimes.has(timeKey)) selectedStreamLogTimes.delete(timeKey);
  else selectedStreamLogTimes.add(timeKey);
  updateStreamLogFilterBtnLabels();
  renderStreamLogsTable();
}

function clearStreamLogTimes() {
  selectedStreamLogTimes.clear();
  refreshStreamLogDropdownAndTable();
}

function selectAllStreamLogTimes() {
  TIME_BANDS.forEach(tb => selectedStreamLogTimes.add(tb.key));
  refreshStreamLogDropdownAndTable();
}

function renderStreamLogsTable() {
  const yearStreams = filterBySelectedYear(appData.streams);
  const q = (document.getElementById('logSearchInput')?.value || '').trim().toLowerCase();

  const preMonthList = yearStreams
    .filter(s => selectedStreamLogTags.size === 0 || (s.tags || []).some(t => selectedStreamLogTags.has(t)))
    .filter(s => selectedStreamLogTimes.size === 0 || selectedStreamLogTimes.has(getTimeBandKey(s.hour)))
    .filter(s => !q || `${s.title} ${(s.tags || []).join(' ')} ${s.collab || ''} ${s.linkId ? 'リンク 連結' : ''}`.toLowerCase().includes(q));

  renderStreamLogMonthPills(preMonthList);

  const list = preMonthList
    .filter(s => streamLogMonthFilter === 'all' || String(s.month) === String(streamLogMonthFilter))
    .sort((a, b) => {
      if (streamLogSortBy === 'duration_desc') {
        return getStreamSeconds(b) - getStreamSeconds(a) || b.sortKey.localeCompare(a.sortKey);
      }
      if (streamLogSortBy === 'duration_asc') {
        return getStreamSeconds(a) - getStreamSeconds(b) || b.sortKey.localeCompare(a.sortKey);
      }
      return sortOrders.stream === 'desc' ? b.sortKey.localeCompare(a.sortKey) : a.sortKey.localeCompare(b.sortKey);
    });

  if (streamLogViewMode === 'gallery') {
    renderStreamLogsGallery(list);
    return;
  }

  const tbody = document.getElementById('streamLogsTableBody');
  if (!tbody) return;
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-slate-400">該当する配信ログがありません</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(s => {
    const cleanTitle = String(s.title || '').replace(/\r?\n+/g, ' ').trim();
    const linkedSongs = getStreamLinkedSetlist(s);
    const setlistCellHtml = linkedSongs.length
      ? `<button type="button" onclick="openStreamSetlistModal('${escapeJsAttr(s._uid)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${linkedSongs.length}) ›</button>`
      : `<span class="text-[10px] text-slate-300">-</span>`;
    return `
    <tr onclick="openSingleStreamModal('${escapeJsAttr(s._uid)}')" class="hover:bg-purple-50/40 cursor-pointer transition ${s.isError ? 'bg-slate-50/80 text-slate-400' : ''}" title="クリックで配信詳細を表示">
      <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(s.dateStr)}</td>
      <td class="py-1.5 px-2 log-title-cell">
        <div class="flex items-center gap-1.5 flex-wrap">
          <div class="log-title-clamp" title="${escapeHtml(cleanTitle)}">${renderExcludedTitleHtml(cleanTitle, !!s.isError, '回数除外')}</div>
          ${renderCollabPartnerBadge(s.collab)}
          ${renderStreamLinkBadge(s, true)}
        </div>${s.note ? `<div class="text-[10px] text-slate-400 mt-0.5 truncate">${escapeHtml(s.note)}</div>` : ''}
      </td>
      <td class="py-1.5 px-2 whitespace-nowrap"><div class="flex flex-nowrap gap-1">${(s.tags || []).map(t => renderColoredBadge(t, getStreamCatColor(t))).join('')}</div></td>
      <td class="py-1.5 px-2 whitespace-nowrap" onclick="event.stopPropagation()">${setlistCellHtml}</td>
      <td class="py-1.5 px-2 font-mono text-right whitespace-nowrap text-slate-600">${formatSecondsHMS(getStreamSeconds(s))}</td>
    </tr>
  `;
  }).join('');
}

function setStreamHeatmapMetric(metric) {
  streamHeatmapMetric = metric;
  const bCnt = document.getElementById('hmMetricBtn-count');
  const bHrs = document.getElementById('hmMetricBtn-hours');
  if (bCnt) bCnt.className = metric === 'count' ? 'seg-sm-on' : 'seg-sm-off';
  if (bHrs) bHrs.className = metric === 'hours' ? 'seg-sm-on' : 'seg-sm-off';

  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  const catMap = {};
  validStreams.forEach(s => {
    (s.tags && s.tags.length ? s.tags : ['その他']).forEach(t => { catMap[t] = (catMap[t] || 0) + 1; });
  });
  const catEntries = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
  renderStreamHeatmap(validStreams, catEntries);
}

function updateStreamDurationSortBtn() {
  const btn = document.getElementById('sortBtn-streamDur');
  if (!btn) return;
  if (streamLogSortBy === 'duration_desc') {
    btn.textContent = '時間：長い順 ↓';
    btn.className = 'px-2 py-1 rounded-lg bg-purple-700 text-white text-[11px] font-bold shadow-sm cursor-pointer';
  } else if (streamLogSortBy === 'duration_asc') {
    btn.textContent = '時間：短い順 ↑';
    btn.className = 'px-2 py-1 rounded-lg bg-purple-700 text-white text-[11px] font-bold shadow-sm cursor-pointer';
  } else {
    btn.textContent = '時間順';
    btn.className = 'px-2 py-1 rounded-lg border border-purple-200 text-[11px] font-bold text-purple-700 hover:bg-purple-50 cursor-pointer';
  }
}

function toggleStreamDurationSort() {
  if (streamLogSortBy === 'duration_desc') streamLogSortBy = 'duration_asc';
  else if (streamLogSortBy === 'duration_asc') streamLogSortBy = 'date';
  else streamLogSortBy = 'duration_desc';
  updateStreamDurationSortBtn();
  renderStreamLogsTable();
}

function setStreamStreakMode(mode) {
  streamStreakMode = mode;
  const bS = document.getElementById('streakModeBtn-start');
  const bC = document.getElementById('streakModeBtn-cross');
  if (bS) bS.className = mode === 'start' ? 'seg-sm-on' : 'seg-sm-off';
  if (bC) bC.className = mode === 'cross' ? 'seg-sm-on' : 'seg-sm-off';

  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  renderStreamSummaryCards(streams, validStreams);
}

function updateStreamTop10LinkMergeBtn() {
  const btn = document.getElementById('stRankLinkMergeBtn');
  if (!btn) return;
  const isSingleRank = streamTop10Mode === 'longest' || streamTop10Mode === 'shortest';
  btn.classList.toggle('hidden', !isSingleRank);
  if (streamTop10MergeLinked) {
    btn.textContent = 'リンク合算：ON';
    btn.className = (isSingleRank ? '' : 'hidden ') + 'px-2 py-0.5 rounded-[3px] border border-purple-200 bg-purple-50 text-purple-700 text-[10.5px] font-bold cursor-pointer whitespace-nowrap';
  } else {
    btn.textContent = 'リンク合算：OFF';
    btn.className = (isSingleRank ? '' : 'hidden ') + 'px-2 py-0.5 rounded-[3px] border border-slate-200 bg-white text-slate-500 hover:bg-purple-50 text-[10.5px] font-bold cursor-pointer whitespace-nowrap';
  }
}

function toggleStreamTop10LinkMerge() {
  streamTop10MergeLinked = !streamTop10MergeLinked;
  updateStreamTop10LinkMergeBtn();
  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  renderStreamTopDuration(streams, validStreams);
}

function setStreamTop10Mode(mode) {
  streamTop10Mode = mode;
  ['longest', 'shortest', 'dayHours', 'dayCount'].forEach(m => {
    const b = document.getElementById(`stRankBtn-${m}`);
    if (b) b.className = m === mode ? 'seg-sm-on' : 'seg-sm-off';
  });
  updateStreamTop10LinkMergeBtn();
  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  renderStreamTopDuration(streams, validStreams);
}

function formatDateKeyUTC(utcMs) {
  const dt = new Date(utcMs);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getStreamActiveDateKeys(s, includeCross) {
  const startKey = `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;
  if (!includeCross) return [startKey];

  const timePart = (s.dateStr && s.dateStr.includes(' ')) ? s.dateStr.split(' ')[1] : '';
  const hm = timePart.split(':').map(Number);
  const startH = (!isNaN(hm[0]) ? hm[0] : (Number(s.hour) || 0));
  const startM = (!isNaN(hm[1]) ? hm[1] : 0);
  const durSec = getStreamSeconds(s);
  const startUTC = Date.UTC(s.year, s.month - 1, s.day, startH, startM, 0);
  const endUTC = startUTC + durSec * 1000;

  const keys = [startKey];
  let curDayUTC = Date.UTC(s.year, s.month - 1, s.day);
  const endDayObj = new Date(endUTC);
  const endDayUTC = Date.UTC(endDayObj.getUTCFullYear(), endDayObj.getUTCMonth(), endDayObj.getUTCDate());
  while (curDayUTC < endDayUTC) {
    curDayUTC += 86400000;
    const nextKey = formatDateKeyUTC(curDayUTC);
    const nextYear = Number(nextKey.slice(0, 4));
    if (isAllYearsSelected() || getSelectedYearsList().includes(nextYear)) {
      keys.push(nextKey);
    }
  }
  return keys;
}

function showOffDaysModal() {
  const cache = window._streamSummaryCache;
  if (!cache) return;
  const offDays = cache.offDays || [];
  const dows = ['日', '月', '火', '水', '木', '金', '土'];
  const modeLbl = streamStreakMode === 'cross' ? '日またぎ含む' : '開始日基準';

  const byMonth = {};
  offDays.forEach(dk => {
    const [y, m, d] = dk.split('-').map(Number);
    const ymKey = `${y}年${m}月`;
    if (!byMonth[ymKey]) byMonth[ymKey] = [];
    byMonth[ymKey].push({ y, m, d, dk });
  });

  const html = offDays.length
    ? `<div class="pb-2.5 mb-1 sec-divider-b text-[11px] text-slate-400">集計対象期間：${escapeHtml(cache.rangeStart.replace(/-/g, '/'))} 〜 ${escapeHtml(cache.rangeEnd.replace(/-/g, '/'))}（${modeLbl}）</div>
       <div class="divide-y divide-slate-100">
        ${Object.entries(byMonth).map(([ymLabel, days]) => `
          <div class="py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-4">
            <div class="sm:w-32 shrink-0 flex items-baseline justify-between sm:justify-start gap-2">
              <span class="text-xs font-bold text-purple-700">${escapeHtml(ymLabel)}</span>
              <span class="text-[11px] font-mono font-bold text-slate-400">${days.length}日</span>
            </div>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 flex-1 font-mono text-xs">
              ${days.map(({ y, m, d }) => {
                const dow = new Date(y, m - 1, d).getDay();
                const dowCls = dow === 0 ? 'text-rose-500' : (dow === 6 ? 'text-sky-500' : 'text-slate-400');
                return `<span class="inline-flex items-baseline gap-0.5 whitespace-nowrap"><span class="font-bold text-slate-700">${m}/${String(d).padStart(2, '0')}</span><span class="text-[10px] font-bold ${dowCls}">(${dows[dow]})</span></span>`;
              }).join('')}
            </div>
          </div>
        `).join('')}
      </div>`
    : '<div class="py-8 text-center text-slate-400">配信していなかった日はありません</div>';

  openDetailModal(`配信していなかった日一覧（${modeLbl}）`, `${offDays.length}日`, html);
}

function renderStreamSummaryCards(allStreams, validStreams) {
  const wrap = document.getElementById('streamSummaryCards');
  if (!wrap) return;

  if (!allStreams.length) {
    wrap.innerHTML = '<div class="py-8 text-center text-xs text-slate-400">データなし</div>';
    return;
  }

  const includeCross = streamStreakMode === 'cross';

  // 1. 合計時間・1回あたり平均配信時間
  const totalSec = allStreams.reduce((a, b) => a + getStreamSeconds(b), 0);
  const avgSec = Math.round(totalSec / Math.max(1, validStreams.length));

  // 2. 日別マップ（連続配信＆お休み日数用）
  const activeDayMap = {};
  const startDayMap = {};
  validStreams.forEach(s => {
    const sk = `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;
    if (!startDayMap[sk]) startDayMap[sk] = [];
    startDayMap[sk].push(s);

    const keys = getStreamActiveDateKeys(s, includeCross);
    keys.forEach(k => {
      if (!activeDayMap[k]) activeDayMap[k] = [];
      if (!activeDayMap[k].includes(s)) activeDayMap[k].push(s);
    });
  });

  const sortedActiveDays = Object.keys(activeDayMap).sort();
  let bestStreak = 0, curStreak = 0;
  let bestStart = '', bestEnd = '', curStart = '';
  let prevTime = null;
  sortedActiveDays.forEach(dk => {
    const [y, m, d] = dk.split('-').map(Number);
    const t = Date.UTC(y, m - 1, d);
    if (prevTime !== null && (t - prevTime) === 86400000) {
      curStreak += 1;
    } else {
      curStreak = 1;
      curStart = dk;
    }
    if (curStreak > bestStreak) {
      bestStreak = curStreak;
      bestStart = curStart;
      bestEnd = dk;
    }
    prevTime = t;
  });
  const streakStreamsSet = new Set();
  sortedActiveDays
    .filter(dk => dk >= bestStart && dk <= bestEnd)
    .forEach(dk => activeDayMap[dk].forEach(s => streakStreamsSet.add(s)));
  const streakStreams = Array.from(streakStreamsSet);

  // 3. 対象期間の全暦日数（Resultと完全統一：現時点までの配信有無にかかわらず全日数）
  const spanInfo = computeUnifiedPeriodSpan(selectedYear, 12);
  const rangeStart = spanInfo.rangeStart;
  const rangeEnd = spanInfo.rangeEnd;
  const offDays = [];
  let totalSpanDays = 0;
  const spanSegs = Array.isArray(spanInfo.segments) && spanInfo.segments.length
    ? spanInfo.segments
    : [{ startUtc: spanInfo.startUtc, endUtc: spanInfo.endUtc }];
  spanSegs.forEach(seg => {
    let curT = seg.startUtc;
    while (curT <= seg.endUtc) {
      totalSpanDays += 1;
      const dk = formatDateKeyUTC(curT);
      if (!activeDayMap[dk]) offDays.push(dk);
      curT += 86400000;
    }
  });
  const activeDaysCount = Math.max(0, totalSpanDays - offDays.length);
  const activeRate = totalSpanDays > 0 ? Math.round((activeDaysCount / totalSpanDays) * 100) : 0;
  const offRate = Math.max(0, 100 - activeRate);

  // 4. 1日最多配信回数
  const dayEntries = Object.entries(startDayMap).sort((a, b) => b[1].length - a[1].length || b[0].localeCompare(a[0]));
  const maxDayCnt = dayEntries.length ? dayEntries[0][1].length : 0;
  const maxDayEntries = dayEntries.filter(e => e[1].length === maxDayCnt);
  const maxDayAllStreams = maxDayEntries.flatMap(e => e[1]);

  // 5. 1日平均時間・回数（現時点までの全暦日数ベースでResultと完全統一）
  const dailyAvgSec = Math.round(totalSec / Math.max(1, totalSpanDays));
  const dailyAvgHrs = ((totalSec / 3600) / Math.max(1, totalSpanDays)).toFixed(1);
  const dailyAvgCount = (validStreams.length / Math.max(1, totalSpanDays)).toFixed(1);
  const mDivForAvg = spanInfo.activeMonthsDiv;

  // 6. 種別ごとの平均（バーなし・2列コンパクト・配信ログと同一の種別表記）
  const catStatsMap = {};
  validStreams.forEach(s => {
    const sec = getStreamSeconds(s);
    (s.tags && s.tags.length ? s.tags : ['その他']).forEach(t => {
      if (!catStatsMap[t]) catStatsMap[t] = { cnt: 0, sec: 0 };
      catStatsMap[t].cnt += 1;
      catStatsMap[t].sec += sec;
    });
  });
  const catAvgEntries = Object.entries(catStatsMap).sort((a, b) => b[1].cnt - a[1].cnt);

  let avgAreaContentHtml = '';
  if (streamSummaryAvgMode === 'category') {
    avgAreaContentHtml = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0 max-h-40 overflow-y-auto custom-scroll sec-divider-t pr-0.5">
      ${catAvgEntries.map(([tag, st]) => {
        const monthlyCnt = (st.cnt / Math.max(0.1, mDivForAvg)).toFixed(1);
        const avgH = formatHours1Dec(st.sec / Math.max(1, st.cnt));
        const safeTagJs = escapeJsAttr(tag);
        return `<div onclick="openStreamSummaryCatModal('${safeTagJs}')" class="py-1.5 px-1 sec-divider-b flex items-center justify-between gap-2 hover:bg-purple-50/40 cursor-pointer" title="クリックで「${escapeHtml(tag)}」の配信一覧を表示（計${st.cnt}回）">
          <div class="min-w-0 truncate">${renderColoredBadge(tag, getStreamCatColor(tag))}</div>
          <div class="text-[10.5px] font-mono text-slate-400 whitespace-nowrap shrink-0">
            <span class="font-bold text-slate-800">${monthlyCnt}</span>回/月<span class="mx-1 text-slate-300">/</span><span class="font-bold text-slate-700">${avgH}</span>h/回
          </div>
        </div>`;
      }).join('')}
    </div>`;
  } else {
    avgAreaContentHtml = `<div class="grid grid-cols-2 divide-x divide-purple-200/50 pt-1">
      <div class="pr-3">
        <div class="text-[10.5px] font-bold text-purple-700">1回あたり平均</div>
        <div class="mt-0.5 flex items-baseline gap-1.5 flex-wrap">
          <span class="text-base sm:text-lg font-bold font-mono text-slate-900">${formatSecondsJaHM(avgSec)}</span>
          <span class="text-[11px] font-mono text-slate-400">(${formatHours1Dec(avgSec)}h)</span>
        </div>
      </div>
      <div class="pl-3">
        <div class="text-[10.5px] font-bold text-indigo-600">1日あたり平均（全${totalSpanDays}日）</div>
        <div class="mt-0.5 flex items-baseline gap-1.5 flex-wrap">
          <span class="text-base sm:text-lg font-bold font-mono text-slate-900">${formatSecondsJaHM(dailyAvgSec)}</span>
          <span class="text-[11px] font-mono text-slate-400">(${dailyAvgHrs}h · ${dailyAvgCount}回/日)</span>
        </div>
      </div>
    </div>`;
  }

  // フラットな2分割セグメント稼働バー（端正な角丸2px・隙間2px・落ち着いたコントラスト）
  let meterBarSegsHtml = '';
  if (activeDaysCount > 0 && offDays.length > 0) {
    meterBarSegsHtml = `
      <div style="width:${activeRate}%;" class="h-full rounded-[2px] st-meter-on-bar"></div>
      <div class="flex-1 h-full rounded-[2px] st-meter-off-bar"></div>
    `;
  } else if (activeDaysCount > 0) {
    meterBarSegsHtml = `<div class="w-full h-full rounded-[2px] st-meter-on-bar"></div>`;
  } else {
    meterBarSegsHtml = `<div class="w-full h-full rounded-[2px] st-meter-off-bar"></div>`;
  }

  window._streamSummaryCache = {
    streakStreams, bestStart, bestEnd,
    maxDayCnt, maxDayEntries, maxDayAllStreams,
    offDays, rangeStart, rangeEnd,
    validStreams
  };

  wrap.innerHTML = `
    <div class="grid grid-cols-2 divide-x divide-purple-200/50 pb-3 sec-divider-b">
      <div onclick="showStreamDetailModal('最長連続配信 (${bestStart.replace(/-/g, "/")}〜${bestEnd.replace(/-/g, "/")})', window._streamSummaryCache.streakStreams)" class="pr-3 hover:opacity-80 transition cursor-pointer">
        <div class="flex items-center justify-between text-[11px] font-bold text-purple-700">
          <span>最長連続配信</span><span class="text-[10px]">詳細 ›</span>
        </div>
        <div class="mt-1 flex items-baseline justify-between gap-1">
          <div><span class="text-2xl font-bold text-slate-900">${bestStreak}</span><span class="text-xs font-bold text-slate-500 ml-0.5">日</span></div>
          <span class="text-[10px] font-mono text-slate-400 truncate">${bestStart.slice(5).replace('-', '/')}〜${bestEnd.slice(5).replace('-', '/')}</span>
        </div>
      </div>

      <div onclick="showOffDaysModal()" class="pl-3 hover:opacity-80 transition cursor-pointer">
        <div class="flex items-center justify-between text-[11px] font-bold text-emerald-700">
          <span>配信なし日数</span><span class="text-[10px]">日付 ›</span>
        </div>
        <div class="mt-1 flex items-baseline justify-between gap-1">
          <div><span class="text-2xl font-bold text-slate-900">${offDays.length}</span><span class="text-xs font-bold text-slate-500 ml-0.5">日</span></div>
          <span class="text-[10px] font-mono text-slate-400 truncate">全${totalSpanDays}日中</span>
        </div>
      </div>
    </div>

    <div class="py-3 sec-divider-b space-y-1.5">
      <div class="flex items-center justify-between gap-2 text-[11px]">
        <span class="inline-flex items-center gap-1.5 font-bold text-slate-700">
          <span class="w-2 h-2 rounded-[1.5px] st-meter-on-bar shrink-0"></span>
          <span>配信あり</span>
          <span class="font-mono text-slate-900">${activeDaysCount}日</span>
          <span class="font-mono text-[10px] text-slate-400">(${activeRate}%)</span>
        </span>
        <button type="button" onclick="showOffDaysModal()" class="inline-flex items-center gap-1.5 font-bold text-slate-500 hover:text-purple-700 cursor-pointer">
          <span class="w-2 h-2 rounded-[1.5px] st-meter-off-dot shrink-0"></span>
          <span>配信なし</span>
          <span class="font-mono text-slate-700">${offDays.length}日</span>
          <span class="font-mono text-[10px] text-slate-400">(${offRate}%)</span>
        </button>
      </div>
      <div class="w-full h-2 flex items-center gap-[2px]">${meterBarSegsHtml}</div>
    </div>

    <div class="pt-1 space-y-2">
      <div class="flex items-center justify-between gap-1">
        <span class="text-[11px] font-bold text-slate-500">平均データ</span>
        <div class="seg-wrap-sm">
          <button type="button" onclick="setStreamSummaryAvgMode('overall')" class="${streamSummaryAvgMode === 'overall' ? 'seg-sm-on' : 'seg-sm-off'}">1回・1日平均</button>
          <button type="button" onclick="setStreamSummaryAvgMode('category')" class="${streamSummaryAvgMode === 'category' ? 'seg-sm-on' : 'seg-sm-off'}">種別平均</button>
        </div>
      </div>
      ${avgAreaContentHtml}
    </div>
  `;
}

function openStreamSummaryCatModal(tag) {
  const list = ((window._streamSummaryCache && window._streamSummaryCache.validStreams) || [])
    .filter(s => ((s.tags && s.tags.length ? s.tags : ['その他'])).includes(tag));
  showStreamDetailModal(`配信種別「${tag}」一覧`, list);
}

function renderStreamTopDuration(allStreams, validStreams) {
  const wrap = document.getElementById('streamTopDurationWrap');
  const titleEl = document.getElementById('streamTop10Title');
  updateStreamTop10LinkMergeBtn();
  if (!wrap) return;

  const titleMap = {
    longest:  '配信ランキング TOP10（最長）',
    shortest: '配信ランキング TOP10（最短）',
    dayHours: '配信ランキング TOP10（1日合計時間）',
    dayCount: '配信ランキング TOP10（1日最多回数）'
  };
  if (titleEl) titleEl.textContent = titleMap[streamTop10Mode] || titleMap.longest;

  const rawList = Array.isArray(allStreams) ? allStreams : [];
  const validList = Array.isArray(validStreams) ? validStreams : [];

  // なにも登録がない場合は「データなし」
  if (!rawList.length) {
    wrap.innerHTML = '<div class="py-8 text-center text-xs text-slate-400">データなし</div>';
    return;
  }

  let rows = [];
  let barColor = '#7c3aed';

  if (streamTop10Mode === 'longest' || streamTop10Mode === 'shortest') {
    const entries = [];
    const coveredUids = new Set();

    if (streamTop10MergeLinked) {
      const seenLinkIds = new Set();
      validList.forEach(s => {
        const lid = String(s.linkId || '').trim();
        if (lid) {
          if (seenLinkIds.has(lid)) return;
          seenLinkIds.add(lid);
          const grp = getLinkedStreamGroup(s);
          if (grp.length >= 2) {
            grp.forEach(x => coveredUids.add(x._uid));
            const totalSec = grp.reduce((acc, x) => acc + getStreamSeconds(x), 0);
            if (totalSec <= 0) return;
            const first = grp[0];
            const last = grp[grp.length - 1];
            const dFirst = String(first.dateStr || '').split(' ')[0];
            const dLast = String(last.dateStr || '').split(' ')[0];
            const dateRange = (dFirst && dLast && dFirst !== dLast)
              ? `${dFirst}〜${dLast.slice(5)}`
              : dFirst;
            entries.push({
              sec: totalSec,
              isZeroExcluded: false,
              sortKey: String(first.sortKey || ''),
              label: first.title,
              linkCount: grp.length,
              sub: `${dateRange} (${grp.length}枠合算)`,
              items: grp
            });
            return;
          }
        }
        coveredUids.add(s._uid);
        const sec = getStreamSeconds(s);
        if (sec > 0) {
          entries.push({
            sec,
            isZeroExcluded: false,
            sortKey: String(s.sortKey || ''),
            label: s.title,
            linkCount: 1,
            sub: String(s.dateStr || '').split(' ')[0],
            items: [s]
          });
        }
      });
    } else {
      validList.forEach(s => {
        coveredUids.add(s._uid);
        const sec = getStreamSeconds(s);
        if (sec > 0) {
          entries.push({
            sec,
            isZeroExcluded: false,
            sortKey: String(s.sortKey || ''),
            label: s.title,
            linkCount: 1,
            sub: String(s.dateStr || '').split(' ')[0],
            items: [s]
          });
        }
      });
    }

    const sorted = entries.sort((a, b) =>
      streamTop10Mode === 'longest'
        ? (b.sec - a.sec || b.sortKey.localeCompare(a.sortKey))
        : (a.sec - b.sec || b.sortKey.localeCompare(a.sortKey))
    );

    barColor = streamTop10Mode === 'longest' ? '#7c3aed' : '#0ea5e9';
    const maxSec = sorted.length ? Math.max(1, ...sorted.slice(0, 10).map(e => e.sec)) : 1;
    let rank = 1;
    for (let i = 0; i < sorted.length; i++) {
      const cur = sorted[i];
      if (i > 0 && cur.sec !== sorted[i - 1].sec) rank = i + 1;
      if (rank > 10) break;
      rows.push({
        rank,
        isZeroExcluded: false,
        label: cur.label,
        linkCount: cur.linkCount,
        sub: cur.sub,
        valText: formatSecondsHMS(cur.sec),
        pct: Math.max(10, Math.round((cur.sec / maxSec) * 100)),
        modalTitle: `${titleMap[streamTop10Mode].replace(/^[^\s]+\s/, '')} ${rank}位${cur.linkCount >= 2 ? `（🔗 ${cur.linkCount}枠合算）` : ''}`,
        items: cur.items
      });
    }

    // カウント除外のみの枠が残っていてTOP10に空きがある場合（またはカウント除外のみ登録されている場合）は0回として末尾に表示
    if (rows.length < 10) {
      const exclOnly = rawList
        .filter(s => s && s.isError && !coveredUids.has(s._uid))
        .slice()
        .sort((a, b) => String(b.sortKey || '').localeCompare(String(a.sortKey || '')));
      for (let i = 0; i < exclOnly.length && rows.length < 10; i++) {
        const s = exclOnly[i];
        rows.push({
          rank: '-',
          isZeroExcluded: true,
          label: s.title,
          linkCount: 1,
          sub: `${String(s.dateStr || '').split(' ')[0]} (カウント除外)`,
          valText: '0回',
          pct: 0,
          modalTitle: `${s.dateStr} 配信詳細（カウント除外）`,
          items: [s]
        });
      }
    }
  } else {
    const dayMap = {};
    rawList.forEach(s => {
      const dk = `${s.year}/${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}`;
      if (!dayMap[dk]) dayMap[dk] = [];
      dayMap[dk].push(s);
    });
    const dayEntries = Object.entries(dayMap).map(([dk, list]) => {
      const validCnt = list.filter(x => !x.isError).length;
      const validSec = list.filter(x => !x.isError).reduce((a, b) => a + getStreamSeconds(b), 0);
      const rawSec = list.reduce((a, b) => a + getStreamSeconds(b), 0);
      return {
        dk,
        list,
        validCnt,
        validSec,
        rawSec
      };
    });

    if (streamTop10Mode === 'dayHours') {
      barColor = '#ec4899';
      dayEntries.sort((a, b) =>
        (b.validCnt > 0 ? 1 : 0) - (a.validCnt > 0 ? 1 : 0) ||
        b.validSec - a.validSec ||
        b.rawSec - a.rawSec ||
        b.dk.localeCompare(a.dk)
      );
      const maxSec = Math.max(1, dayEntries[0]?.validSec || 1);
      let rank = 1;
      for (let i = 0; i < dayEntries.length; i++) {
        const d = dayEntries[i];
        const isZero = d.validCnt === 0;
        if (!isZero && i > 0 && d.validSec !== dayEntries[i - 1].validSec) rank = i + 1;
        if (!isZero && rank > 10) break;
        if (isZero && rows.length >= 10) break;
        rows.push({
          rank: isZero ? '-' : rank,
          isZeroExcluded: isZero,
          label: `${d.dk}（${d.validCnt}回配信）`,
          linkCount: 1,
          sub: d.list.map(x => x.title).join(' / '),
          valText: isZero ? '0回' : formatSecondsHMS(d.validSec),
          pct: (!isZero && d.validSec > 0) ? Math.max(10, Math.round((d.validSec / maxSec) * 100)) : 0,
          modalTitle: `${d.dk} の配信一覧`,
          items: d.list
        });
      }
    } else {
      barColor = '#6366f1';
      dayEntries.sort((a, b) => b.validCnt - a.validCnt || b.validSec - a.validSec || b.dk.localeCompare(a.dk));
      const maxCnt = Math.max(1, dayEntries[0]?.validCnt || 1);
      let rank = 1;
      for (let i = 0; i < dayEntries.length; i++) {
        const d = dayEntries[i];
        const isZero = d.validCnt === 0;
        if (!isZero && i > 0 && d.validCnt !== dayEntries[i - 1].validCnt) rank = i + 1;
        if (!isZero && rank > 10) break;
        if (isZero && rows.length >= 10) break;
        rows.push({
          rank: isZero ? '-' : rank,
          isZeroExcluded: isZero,
          label: isZero ? `${d.dk}（カウント除外）` : `${d.dk}（計 ${formatHours1Dec(d.validSec)}h）`,
          linkCount: 1,
          sub: d.list.map(x => x.title).join(' / '),
          valText: `${d.validCnt}回`,
          pct: !isZero ? Math.max(10, Math.round((d.validCnt / maxCnt) * 100)) : 0,
          modalTitle: `${d.dk} の配信一覧（${d.validCnt}回）`,
          items: d.list
        });
      }
    }
  }

  if (!rows.length) {
    wrap.innerHTML = '<div class="py-8 text-center text-xs text-slate-400">データなし</div>';
    return;
  }

  window._streamTop10RowsCache = rows;

  wrap.innerHTML = rows.map((r, idx) => {
    let rankBadgeStyle = 'background-color:#f3e8ff; color:#7e22ce;';
    if (r.isZeroExcluded) rankBadgeStyle = 'background-color:#f1f5f9; color:#94a3b8;';
    else if (r.rank === 1) rankBadgeStyle = 'background-color:#eab308; color:#ffffff; box-shadow:0 1px 3px rgba(234,179,8,0.45);';
    else if (r.rank === 2) rankBadgeStyle = 'background-color:#94a3b8; color:#ffffff; box-shadow:0 1px 3px rgba(148,163,184,0.45);';
    else if (r.rank === 3) rankBadgeStyle = 'background-color:#b45309; color:#ffffff; box-shadow:0 1px 3px rgba(180,83,9,0.4);';
    const linkBadgeHtml = r.linkCount >= 2
      ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-bold stream-link-tag shrink-0">🔗 ${r.linkCount}枠合算</span>`
      : '';
    const valColorCls = r.isZeroExcluded ? 'text-slate-400' : 'text-purple-700';

    return `<button type="button" onclick="openStreamTop10Row(${idx})" class="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-purple-50 transition text-left cursor-pointer">
      <span class="w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-black shrink-0" style="${rankBadgeStyle}">${r.rank}</span>
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="font-bold ${r.isZeroExcluded ? 'text-slate-500' : 'text-slate-800'} truncate">${escapeHtml(r.label)}</span>
            ${linkBadgeHtml}
          </div>
          <span class="font-mono font-black ${valColorCls} shrink-0">${escapeHtml(r.valText)}</span>
        </div>
        <div class="flex items-center justify-between gap-2 mt-0.5">
          <div class="flex-1 h-1.5 bg-purple-100/70 rounded-full overflow-hidden">
            <div style="width:${r.pct}%; background-color:${typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(barColor) : barColor};" class="h-full rounded-full"></div>
          </div>
          <span class="text-[10px] text-slate-400 truncate max-w-[165px]">${escapeHtml(r.sub)}</span>
        </div>
      </div>
    </button>`;
  }).join('');
}

function openStreamTop10Row(idx) {
  const row = window._streamTop10RowsCache && window._streamTop10RowsCache[idx];
  if (!row) return;
  showStreamDetailModal(row.modalTitle, row.items);
}

function setStreamSummaryAvgMode(mode) {
  streamSummaryAvgMode = mode;
  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  renderStreamSummaryCards(streams, validStreams);
}

function openSingleStreamModal(uid) {
  const s = (appData.streams || []).find(x => x._uid === uid);
  if (!s) return;
  const grp = getLinkedStreamGroup(s);
  if (grp.length >= 2) {
    showStreamDetailModal(`${grp[0].dateStr} リンク配信詳細（🔗 ${grp.length}枠連結）`, grp);
    return;
  }
  showStreamDetailModal(`${s.dateStr} 配信詳細`, [s]);
}
