// =========================================================================
// 11. TAB 3: 動画・ショート
// =========================================================================
function switchCreditRanking(key) {
  activeCreditKey = key;
  ['composer', 'illustrator', 'movie', 'mix'].forEach(k => {
    const b = document.getElementById(`crBtn-${k}`);
    if (b) b.className = k === key ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderFullCreditChart();
}

function renderCustomLegend(containerId, chartKey, labels, counts, colors) {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (!labels.length || labels[0] === 'データなし') {
    el.innerHTML = '<div class="text-slate-400 text-center py-4">データなし</div>';
    return;
  }
  el.innerHTML = labels.map((lb, idx) => `
    <button onclick="toggleDoughnutSlice('${chartKey}', ${idx}, this)" class="w-full flex items-center justify-between gap-1 px-1.5 py-0.5 rounded hover:bg-purple-50 text-left transition cursor-pointer">
      <span class="flex items-center gap-1.5 min-w-0">
        <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(colors[idx]) : colors[idx]};"></span>
        <span class="truncate text-slate-700 font-semibold">${escapeHtml(lb)}</span>
      </span>
      <span class="font-bold text-slate-500 shrink-0">${counts[idx]}</span>
    </button>
  `).join('');
}

function toggleDoughnutSlice(chartKey, idx, btnEl) {
  const ch = chartInstances[chartKey];
  if (!ch) return;
  ch.toggleDataVisibility(idx);
  ch.update();
  if (btnEl) btnEl.classList.toggle('opacity-40');
  if (btnEl) btnEl.classList.toggle('line-through');
}

function renderMusicSection() {
  const fullsAll = filterBySelectedYear(appData.fullVideos);
  const fulls = fullsAll.filter(v => !isFullVideoExcluded(v));
  const shortsAll = filterBySelectedYear(appData.shortVideos);
  const shorts = shortsAll.filter(s => !s.isExcluded);
  const months = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);
  const mDiv = getActiveMonthDivisor([], fulls, shorts, [], []);

  const fullTypeOrder = ['Solo', 'Collab', 'Original', 'Live action', 'Cover', 'MV'];
  const fullTypes = Array.from(new Set(fulls.map(v => v.type || 'Solo'))).sort((a, b) => {
    const ia = fullTypeOrder.indexOf(a);
    const ib = fullTypeOrder.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const fullMonthlyDS = (fullTypes.length ? fullTypes : ['Solo']).map(tp => ({
    label: tp,
    data: Array.from({ length: 12 }, (_, mi) => fulls.filter(v => (v.type || 'Solo') === tp && v.month === mi + 1).length),
    backgroundColor: getFullTypeColor(tp),
    borderRadius: 0
  }));
  createChart('fullMonthly', 'chartFullMonthly', {
    type: 'bar',
    data: { labels: months, datasets: fullMonthlyDS },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const m = elems[0].index + 1;
        const monthList = fullsAll.filter(v => v.month === m);
        const groups = fullMonthlyDS
          .map((ds, idx) => ({ ds, idx }))
          .filter(({ idx }) => !chart || chart.isDatasetVisible(idx))
          .map(({ ds }) => ({
            label: ds.label,
            color: ds.backgroundColor,
            items: monthList.filter(v => (v.type || 'Solo') === ds.label)
          }))
          .filter(g => g.items.length > 0);
        const matched = groups.flatMap(g => g.items);
        const clickedLabel = (fullMonthlyDS[elems[0].datasetIndex] && fullMonthlyDS[elems[0].datasetIndex].label) || '';
        showVideoDetailModal(`${m}月 Full動画一覧（種別別）`, matched, 'full', { groups, focusLabel: clickedLabel });
      },
      plugins: {
        barTotal: { enabled: true, unit: '本', summaryElId: 'fullMonthlySummary', monthDiv: mDiv },
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } }
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 } }, grid: { color: '#f1f5f9' } }
      }
    }
  });

  const ftMap = {};
  fulls.forEach(v => { const t = v.type || 'Solo'; ftMap[t] = (ftMap[t] || 0) + 1; });
  const ftEntries = Object.entries(ftMap).sort((a, b) => b[1] - a[1]);
  createChart('fullType', 'chartFullType', {
    type: 'doughnut',
    data: {
      labels: ftEntries.length ? ftEntries.map(x => x[0]) : ['データなし'],
      datasets: [{
        data: ftEntries.length ? ftEntries.map(x => x[1]) : [1],
        backgroundColor: ftEntries.length ? ftEntries.map(x => getFullTypeColor(x[0])) : ['#e2e8f0'],
        borderWidth: 1
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '60%',
      onClick: (evt, elems) => {
        if (!elems.length || !ftEntries.length) return;
        const tp = ftEntries[elems[0].index][0];
        showVideoDetailModal(`Full動画「${tp}」一覧`, fullsAll.filter(v => (v.type || 'Solo') === tp), 'full');
      },
      plugins: {
        centerText: { label: '合計', unit: '本' },
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } }
      }
    }
  });

  renderFullCreditChart();

  const shortCats = ['Full関連', 'Shortのみ'];
  const shortMonthlyDS = shortCats.map(cat => ({
    label: cat,
    data: Array.from({ length: 12 }, (_, mi) => shorts.filter(v => v.category === cat && v.month === mi + 1).length),
    backgroundColor: getShortCatColor(cat),
    borderRadius: 0
  }));
  createChart('shortMonthly', 'chartShortMonthly', {
    type: 'bar',
    data: { labels: months, datasets: shortMonthlyDS },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const m = elems[0].index + 1;
        const monthList = shortsAll.filter(v => v.month === m);
        const groups = shortMonthlyDS
          .map((ds, idx) => ({ ds, idx }))
          .filter(({ idx }) => !chart || chart.isDatasetVisible(idx))
          .map(({ ds }) => ({
            label: ds.label,
            color: ds.backgroundColor,
            items: monthList.filter(v => v.category === ds.label)
          }))
          .filter(g => g.items.length > 0);
        const matched = groups.flatMap(g => g.items);
        const clickedLabel = (shortMonthlyDS[elems[0].datasetIndex] && shortMonthlyDS[elems[0].datasetIndex].label) || '';
        showVideoDetailModal(`${m}月 Short動画一覧（分類別）`, matched, 'short', { groups, focusLabel: clickedLabel });
      },
      plugins: {
        barTotal: { enabled: true, unit: '本', summaryElId: 'shortMonthlySummary', monthDiv: mDiv },
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } }
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 } }, grid: { color: '#f1f5f9' } }
      }
    }
  });

  const scCounts = shortCats.map(c => shorts.filter(v => v.category === c).length);
  const hasSh = shorts.length > 0;
  createChart('shortType', 'chartShortType', {
    type: 'doughnut',
    data: {
      labels: hasSh ? shortCats : ['データなし'],
      datasets: [{
        data: hasSh ? scCounts : [1],
        backgroundColor: hasSh ? shortCats.map(getShortCatColor) : ['#e2e8f0'],
        borderWidth: 1
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '60%',
      onClick: (evt, elems) => {
        if (!elems.length || !hasSh) return;
        const cat = shortCats[elems[0].index];
        showVideoDetailModal(`Short「${cat}」一覧`, shortsAll.filter(v => v.category === cat), 'short');
      },
      plugins: {
        centerText: { label: '合計', unit: '本' },
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } }
      }
    }
  });

  const shCompMap = {};
  shorts.forEach(v => {
    splitPersonNames(v.composer).forEach(c => { shCompMap[c] = (shCompMap[c] || 0) + 1; });
  });
  const shCompEntries = Object.entries(shCompMap).sort((a, b) => b[1] - a[1]);
  const shLabels = shCompEntries.length ? shCompEntries.map(x => x[0]) : ['データなし'];
  const shVals = shCompEntries.length ? shCompEntries.map(x => x[1]) : [1];
  const shCols = shCompEntries.length ? shLabels.map(hashColor) : ['#e2e8f0'];
  createChart('shortComposers', 'chartShortComposers', {
    type: 'doughnut',
    data: { labels: shLabels, datasets: [{ data: shVals, backgroundColor: shCols, borderWidth: 1 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '58%',
      onClick: (evt, elems) => {
        if (!elems.length || !shCompEntries.length) return;
        const comp = shLabels[elems[0].index];
        showVideoDetailModal(`Short Music「${comp}」一覧`, shorts.filter(v => splitPersonNames(v.composer).includes(comp)), 'short');
      },
      plugins: { centerText: { label: '合計', unit: '本' }, legend: { display: false } }
    }
  });
  renderCustomLegend('legendShortComposers', 'shortComposers', shLabels, shVals, shCols);

  const mListWrap = document.getElementById('musicListViewWrap');
  const mGalWrap = document.getElementById('musicGalleryViewWrap');
  const mGalCtrls = document.getElementById('musicGalleryControls');
  if (mListWrap) mListWrap.classList.toggle('hidden', musicViewMode !== 'list');
  if (mGalWrap) mGalWrap.classList.toggle('hidden', musicViewMode !== 'gallery');
  if (mGalCtrls) mGalCtrls.classList.toggle('hidden', musicViewMode !== 'gallery');
  const mBtnList = document.getElementById('musicViewBtn-list');
  const mBtnGal = document.getElementById('musicViewBtn-gallery');
  if (mBtnList) mBtnList.className = musicViewMode === 'list' ? 'seg-btn-on' : 'seg-btn-off';
  if (mBtnGal) mBtnGal.className = musicViewMode === 'gallery' ? 'seg-btn-on' : 'seg-btn-off';
  [4, 5, 6].forEach(n => {
    const cb = document.getElementById(`mvGalColBtn-${n}`);
    if (cb) cb.className = n === musicGalleryCols ? 'seg-sm-on' : 'seg-sm-off';
  });

  renderMusicTablesOnly();
  renderMusicGallery();
  renderMusicPaceSummary(fulls, shorts);
  renderMusicCollabRanking(filterBySelectedYear(appData.fullVideos));
}

function renderFullCreditChart() {
  const fulls = filterBySelectedYear(appData.fullVideos).filter(v => !isFullVideoExcluded(v));
  const map = {};
  fulls.forEach(v => {
    splitPersonNames(v[activeCreditKey]).forEach(name => { map[name] = (map[name] || 0) + 1; });
  });
  const entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
  const labels = entries.length ? entries.map(x => x[0]) : ['データなし'];
  const vals = entries.length ? entries.map(x => x[1]) : [1];
  const cols = entries.length ? labels.map(hashColor) : ['#e2e8f0'];

  createChart('fullCredits', 'chartFullCredits', {
    type: 'doughnut',
    data: { labels, datasets: [{ data: vals, backgroundColor: cols, borderWidth: 1 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '58%',
      onClick: (evt, elems) => {
        if (!elems.length || !entries.length) return;
        const name = labels[elems[0].index];
        showVideoDetailModal(`クレジット「${name}」関連Full動画`, fulls.filter(v => splitPersonNames(v[activeCreditKey]).includes(name)), 'full');
      },
      plugins: { centerText: { label: '合計', unit: '本' }, legend: { display: false } }
    }
  });
  renderCustomLegend('legendFullCredits', 'fullCredits', labels, vals, cols);
}

function setFullLogMonthFilter(m) {
  fullLogMonthFilter = m;
  renderMusicTablesOnly();
}

function setShortLogMonthFilter(m) {
  shortLogMonthFilter = m;
  renderMusicTablesOnly();
}

function renderVideoMonthPills(containerId, items, currentVal, fnName) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  const counts = {};
  (items || []).forEach(v => {
    if (v.month >= 1 && v.month <= 12) counts[v.month] = (counts[v.month] || 0) + 1;
  });
  wrap.innerHTML = buildFlatMonthPillsHtml(counts, (items || []).length, currentVal, fnName, true);
}

function renderMusicTablesOnly() {
  const yearFulls = filterBySelectedYear(appData.fullVideos);
  renderVideoMonthPills('fullLogMonthPills', yearFulls, fullLogMonthFilter, 'setFullLogMonthFilter');

  const fq = (document.getElementById('fullSearchInput')?.value || '').trim().toLowerCase();
  const fulls = yearFulls
    .filter(v => fullLogMonthFilter === 'all' || String(v.month) === String(fullLogMonthFilter))
    .filter(v => !fq || `${v.title} ${v.composer} ${v.vocal} ${v.type}`.toLowerCase().includes(fq))
    .sort((a, b) => sortOrders.full === 'desc' ? b.sortKey.localeCompare(a.sortKey) : a.sortKey.localeCompare(b.sortKey));

  const ftb = document.getElementById('fullTableBody');
  if (ftb) {
    ftb.innerHTML = fulls.length ? fulls.map(v => {
      const excluded = isFullVideoExcluded(v);
      const partners = getVideoCollabPartners(v);
      const cleanTitle = String(v.title || '').replace(/\r?\n+/g, ' ').trim();
      return `<tr onclick="openSingleVideoModal('full','${escapeJsAttr(v._uid)}')" class="hover:bg-purple-50/40 cursor-pointer transition ${excluded ? 'bg-slate-50/80 text-slate-400' : ''}" title="クリックでサムネ付き詳細を表示">
        <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(v.dateStr)}</td>
        <td class="py-1.5 px-2 log-title-cell-compact"><div class="log-title-clamp" title="${escapeHtml(cleanTitle)}">${renderExcludedTitleHtml(cleanTitle, excluded, '回数除外')}</div></td>
        <td class="py-1.5 px-2">${renderColoredBadge(v.type || 'Solo', getFullTypeColor(v.type))}</td>
        <td class="py-1.5 px-2 text-slate-600 whitespace-nowrap">
          <div>${escapeHtml(v.composer || '-')}</div>
          ${partners.length ? `<div class="text-[10px] text-slate-400 truncate max-w-[12rem]" title="コラボ: ${escapeHtml(partners.join(', '))}">コラボ: ${escapeHtml(partners.join(', '))}</div>` : ''}
        </td>
      </tr>`;
    }).join('') : '<tr><td colspan="4" class="py-6 text-center text-slate-400">該当するFull動画がありません</td></tr>';
  }

  const yearShorts = filterBySelectedYear(appData.shortVideos);
  renderVideoMonthPills('shortLogMonthPills', yearShorts, shortLogMonthFilter, 'setShortLogMonthFilter');

  const sq = (document.getElementById('shortSearchInput')?.value || '').trim().toLowerCase();
  const shorts = yearShorts
    .filter(v => shortLogMonthFilter === 'all' || String(v.month) === String(shortLogMonthFilter))
    .filter(v => !sq || `${v.title} ${v.composer} ${v.platform} ${v.collab || ''}`.toLowerCase().includes(sq))
    .sort((a, b) => sortOrders.short === 'desc' ? b.sortKey.localeCompare(a.sortKey) : a.sortKey.localeCompare(b.sortKey));

  const stb = document.getElementById('shortTableBody');
  if (stb) {
    stb.innerHTML = shorts.length ? shorts.map(v => {
      const partners = getVideoCollabPartners(v);
      const cleanTitle = String(v.title || '').replace(/\r?\n+/g, ' ').trim();
      return `<tr onclick="openSingleVideoModal('short','${escapeJsAttr(v._uid)}')" class="hover:bg-fuchsia-50/40 cursor-pointer transition ${v.isExcluded ? 'bg-slate-50/80 text-slate-400' : ''}" title="クリックでサムネ付き詳細を表示">
        <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(v.dateStr)}</td>
        <td class="py-1.5 px-2 log-title-cell-compact"><div class="log-title-clamp" title="${escapeHtml(cleanTitle)}">${renderExcludedTitleHtml(cleanTitle, !!v.isExcluded, '回数除外')}</div></td>
        <td class="py-1.5 px-2">${renderColoredBadge(v.category, getShortCatColor(v.category))}</td>
        <td class="py-1.5 px-2 text-slate-600 whitespace-nowrap">
          <div>${escapeHtml(v.composer || '-')}</div>
          ${partners.length ? `<div class="text-[10px] text-slate-400 truncate max-w-[12rem]" title="コラボ: ${escapeHtml(partners.join(', '))}">コラボ: ${escapeHtml(partners.join(', '))}</div>` : ''}
          ${v.platform ? `<div class="text-[10px] text-slate-400">${escapeHtml(v.platform)}</div>` : ''}
        </td>
      </tr>`;
    }).join('') : '<tr><td colspan="4" class="py-6 text-center text-slate-400">該当するShort動画がありません</td></tr>';
  }
}

function calcAveragePostIntervalDays(items) {
  if (!items || items.length < 2) return null;
  const times = items
    .map(v => Date.UTC(v.year, v.month - 1, v.day))
    .sort((a, b) => a - b);
  let sumDays = 0;
  for (let i = 1; i < times.length; i++) {
    sumDays += (times[i] - times[i - 1]) / 86400000;
  }
  return (sumDays / (times.length - 1)).toFixed(1);
}

function setMusicRankingMode(mode) {
  musicRankingMode = mode;
  ['collab', 'composer', 'illustrator', 'movie', 'mix'].forEach(m => {
    const b = document.getElementById(`mRankBtn-${m}`);
    if (b) b.className = m === mode ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderMusicCollabRanking(filterBySelectedYear(appData.fullVideos));
}

function renderMusicPaceSummary(fulls, shorts) {
  const wrap = document.getElementById('musicPaceSummaryWrap');
  if (!wrap) return;

  if (!fulls.length && !shorts.length) {
    wrap.innerHTML = '<div class="py-8 text-center text-xs text-slate-400">動画データがありません</div>';
    return;
  }

  const fullInterval = calcAveragePostIntervalDays(fulls);
  const shortInterval = calcAveragePostIntervalDays(shorts);

  // Full動画の最長連続投稿月数
  const ymSet = new Set(fulls.map(v => v.year * 12 + (v.month - 1)));
  const sortedYm = Array.from(ymSet).sort((a, b) => a - b);
  let bestMonthStreak = 0, curStreak = 0;
  for (let i = 0; i < sortedYm.length; i++) {
    if (i > 0 && sortedYm[i] === sortedYm[i - 1] + 1) curStreak += 1;
    else curStreak = 1;
    if (curStreak > bestMonthStreak) bestMonthStreak = curStreak;
  }

  // 同月最多投稿記録（Full動画・同率複数対応）
  const monthGroups = {};
  fulls.forEach(v => {
    const k = `${v.year}年${v.month}月`;
    if (!monthGroups[k]) monthGroups[k] = [];
    monthGroups[k].push(v);
  });
  const fullMonthEntries = Object.entries(monthGroups).sort((a, b) => b[1].length - a[1].length || b[0].localeCompare(a[0]));
  const maxFullCnt = fullMonthEntries.length ? fullMonthEntries[0][1].length : 0;
  const topFullEntries = fullMonthEntries.filter(x => x[1].length === maxFullCnt);
  const topFullLabel = topFullEntries.length === 1
    ? topFullEntries[0][0]
    : `${topFullEntries[0][0]} ほか計${topFullEntries.length}か月`;
  const topFullAllList = topFullEntries.flatMap(x => x[1]);

  // 同月最多投稿記録（Short動画・同率複数対応）
  const shortMonthGroups = {};
  shorts.forEach(v => {
    const k = `${v.year}年${v.month}月`;
    if (!shortMonthGroups[k]) shortMonthGroups[k] = [];
    shortMonthGroups[k].push(v);
  });
  const shortMonthEntries = Object.entries(shortMonthGroups).sort((a, b) => b[1].length - a[1].length || b[0].localeCompare(a[0]));
  const maxShortCnt = shortMonthEntries.length ? shortMonthEntries[0][1].length : 0;
  const topShortEntries = shortMonthEntries.filter(x => x[1].length === maxShortCnt);
  const topShortLabel = topShortEntries.length === 1
    ? topShortEntries[0][0]
    : `${topShortEntries[0][0]} ほか計${topShortEntries.length}か月`;
  const topShortAllList = topShortEntries.flatMap(x => x[1]);

  // Full vs Short 本数比率バー
  const totalVids = fulls.length + shorts.length;
  const fullPct = totalVids > 0 ? Math.round((fulls.length / totalVids) * 100) : 0;
  const shortPct = totalVids > 0 ? 100 - fullPct : 0;

  window._musicPaceCache = {
    topFullLabel, topFullAllList,
    topShortLabel, topShortAllList
  };

  wrap.innerHTML = `
    <div class="grid grid-cols-2 divide-x divide-purple-200/50 pb-3 sec-divider-b">
      <div class="pr-3">
        <div class="text-[11px] font-bold text-purple-700">Full 平均投稿間隔</div>
        <div class="mt-0.5 flex items-baseline gap-1">
          <span class="text-2xl font-bold text-slate-900 font-mono">${fullInterval !== null ? fullInterval : '-'}</span>
          <span class="text-xs font-bold text-slate-500">日 / 本</span>
        </div>
        <div class="text-[10px] text-slate-400 mt-0.5">連続投稿 ${bestMonthStreak}か月 / 計${fulls.length}本</div>
      </div>

      <div class="pl-3">
        <div class="text-[11px] font-bold text-fuchsia-700">Short 平均投稿間隔</div>
        <div class="mt-0.5 flex items-baseline gap-1">
          <span class="text-2xl font-bold text-slate-900 font-mono">${shortInterval !== null ? shortInterval : '-'}</span>
          <span class="text-xs font-bold text-slate-500">日 / 本</span>
        </div>
        <div class="text-[10px] text-slate-400 mt-0.5">対象 ${shorts.length}本</div>
      </div>
    </div>

    <div class="py-3 sec-divider-b">
      <div class="flex items-center justify-between text-[11px] font-bold mb-1.5">
        <span class="text-purple-700">Full ${fulls.length}本 (${fullPct}%)</span>
        <span class="text-fuchsia-600">Short ${shorts.length}本 (${shortPct}%)</span>
      </div>
      <div class="w-full h-2 rounded-full bg-fuchsia-500 overflow-hidden flex">
        <div style="width:${fullPct}%;" class="bg-purple-600 h-full"></div>
      </div>
    </div>

    <div class="divide-y divide-purple-200/40 text-xs">
      ${topFullEntries.length ? `
        <div onclick="showVideoDetailModal('Full 同月最多：${escapeJsAttr(topFullLabel)}', window._musicPaceCache.topFullAllList, 'full', { groupByMonth: true })" class="py-2 flex items-center justify-between gap-2 hover:bg-purple-50/50 px-1 rounded transition cursor-pointer" title="${escapeHtml(topFullEntries.map(x => x[0]).join(' / '))}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="shrink-0 font-bold text-purple-700">Full最多月</span>
            <span class="truncate font-bold text-slate-800">${escapeHtml(topFullLabel)}</span>
          </div>
          <span class="shrink-0 font-bold text-purple-700">${maxFullCnt}本 ›</span>
        </div>
      ` : ''}

      ${topShortEntries.length ? `
        <div onclick="showVideoDetailModal('Short 同月最多：${escapeJsAttr(topShortLabel)}', window._musicPaceCache.topShortAllList, 'short', { groupByMonth: true })" class="py-2 flex items-center justify-between gap-2 hover:bg-purple-50/50 px-1 rounded transition cursor-pointer" title="${escapeHtml(topShortEntries.map(x => x[0]).join(' / '))}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="shrink-0 font-bold text-fuchsia-700">Short最多月</span>
            <span class="truncate font-bold text-slate-800">${escapeHtml(topShortLabel)}</span>
          </div>
          <span class="shrink-0 font-bold text-fuchsia-700">${maxShortCnt}本 ›</span>
        </div>
      ` : ''}
    </div>
  `;
}

function renderMusicCollabRanking(allYearFulls) {
  const wrap = document.getElementById('musicCollabRankingWrap');
  const badge = document.getElementById('musicCollabCountBadge');
  const titleEl = document.getElementById('musicRankingTitle');
  if (!wrap) return;

  const modeMeta = {
    collab:      { title: 'コラボランキング',        field: 'vocal',       barCol: '#2f84cf', unit: '曲', excludeSelf: true  },
    composer:    { title: 'Musicランキング',         field: 'composer',    barCol: '#7c5cc4', unit: '曲', excludeSelf: false },
    illustrator: { title: 'Illustランキング',       field: 'illustrator', barCol: '#b05ca6', unit: '作', excludeSelf: false },
    movie:       { title: 'Movieランキング',         field: 'movie',       barCol: '#1ba3a8', unit: '作', excludeSelf: false },
    mix:         { title: 'MIXランキング',           field: 'mix',         barCol: '#2f9e74', unit: '作', excludeSelf: false }
  }[musicRankingMode] || { title: 'コラボランキング', field: 'vocal', barCol: '#2f84cf', unit: '曲', excludeSelf: true };

  if (titleEl) titleEl.textContent = modeMeta.title;

  const partnerAllMap = {};
  const partnerValidCount = {};
  (allYearFulls || []).forEach(v => {
    if (!v) return;
    const isExcl = isFullVideoExcluded(v);
    const names = splitPersonNames(v[modeMeta.field] || '');
    names.forEach(raw => {
      const n = raw.trim();
      if (!n || /^(-|－)$/.test(n)) return;
      if (modeMeta.excludeSelf && /^(雪見|yukimi|ゆきみ)$/i.test(n)) return;
      if (!partnerAllMap[n]) {
        partnerAllMap[n] = [];
        partnerValidCount[n] = 0;
      }
      if (!partnerAllMap[n].includes(v)) {
        partnerAllMap[n].push(v);
        if (!isExcl) partnerValidCount[n] += 1;
      }
    });
  });

  const sorted = Object.keys(partnerAllMap)
    .map(name => ({
      name,
      videos: partnerAllMap[name],
      validCount: partnerValidCount[name] || 0
    }))
    .sort((a, b) => b.validCount - a.validCount || b.videos.length - a.videos.length || a.name.localeCompare(b.name, 'ja'));

  if (!sorted.length) {
    if (badge) badge.textContent = 'データなし';
    wrap.innerHTML = `<div class="py-8 text-center text-xs text-slate-400">データなし</div>`;
    return;
  }

  const validPeopleCnt = sorted.filter(x => x.validCount > 0).length;
  if (badge) badge.textContent = `${validPeopleCnt > 0 ? validPeopleCnt : 0}人`;

  window._musicCollabMap = partnerAllMap;
  const maxCnt = sorted[0].validCount;
  let rank = 1;
  const items = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i].validCount < sorted[i - 1].validCount) rank = i + 1;
    if (rank > 10) break;
    items.push({ rank, ...sorted[i] });
  }

  wrap.innerHTML = items.map(it => {
    const pct = (maxCnt > 0 && it.validCount > 0) ? Math.max(10, Math.round((it.validCount / maxCnt) * 100)) : 0;
    let rankBadgeStyle = 'background-color:#f3e8ff; color:#7e22ce;';
    if (it.validCount === 0) rankBadgeStyle = 'background-color:#f1f5f9; color:#94a3b8;';
    else if (it.rank === 1) rankBadgeStyle = 'background-color:#eab308; color:#ffffff; box-shadow:0 1px 3px rgba(234,179,8,0.45);';
    else if (it.rank === 2) rankBadgeStyle = 'background-color:#94a3b8; color:#ffffff; box-shadow:0 1px 3px rgba(148,163,184,0.45);';
    else if (it.rank === 3) rankBadgeStyle = 'background-color:#b45309; color:#ffffff; box-shadow:0 1px 3px rgba(180,83,9,0.4);';
    const safeName = escapeJsAttr(it.name);
    const cntColorCls = it.validCount > 0 ? 'text-purple-700' : 'text-slate-400';
    return `<button type="button" onclick="showVideoDetailModal('${modeMeta.title}「${safeName}」一覧', window._musicCollabMap['${safeName}'], 'full')" class="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-purple-50 transition text-left cursor-pointer">
      <span class="w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-black shrink-0" style="${rankBadgeStyle}">${it.validCount > 0 ? it.rank : '-'}</span>
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-bold ${it.validCount > 0 ? 'text-slate-800' : 'text-slate-500'} truncate">${escapeHtml(it.name)}</span>
          <span class="font-black ${cntColorCls} shrink-0">${it.validCount}${modeMeta.unit}</span>
        </div>
        <div class="w-full h-1.5 bg-purple-100/70 rounded-full mt-0.5 overflow-hidden">
          <div style="width:${pct}%; background-color:${typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(modeMeta.barCol) : modeMeta.barCol};" class="h-full rounded-full"></div>
        </div>
      </div>
    </button>`;
  }).join('');
}

function openSingleVideoModal(mode, uid) {
  const arr = mode === 'full' ? (appData.fullVideos || []) : (appData.shortVideos || []);
  const v = arr.find(x => x._uid === uid);
  if (!v) return;
  const label = mode === 'full' ? `${v.dateStr} Full動画詳細` : `${v.dateStr} Short動画詳細`;
  showVideoDetailModal(label, [v], mode);
}

// =========================================================================
// MVジャケット風ギャラリー表示（動画・ショートタブ）
// =========================================================================
function setMusicViewMode(mode) {
  musicViewMode = mode === 'gallery' ? 'gallery' : 'list';
  const listWrap = document.getElementById('musicListViewWrap');
  const galWrap = document.getElementById('musicGalleryViewWrap');
  const galCtrls = document.getElementById('musicGalleryControls');
  if (listWrap) listWrap.classList.toggle('hidden', musicViewMode !== 'list');
  if (galWrap) galWrap.classList.toggle('hidden', musicViewMode !== 'gallery');
  if (galCtrls) galCtrls.classList.toggle('hidden', musicViewMode !== 'gallery');

  const bList = document.getElementById('musicViewBtn-list');
  const bGal = document.getElementById('musicViewBtn-gallery');
  if (bList) bList.className = musicViewMode === 'list' ? 'seg-btn-on' : 'seg-btn-off';
  if (bGal) bGal.className = musicViewMode === 'gallery' ? 'seg-btn-on' : 'seg-btn-off';

  if (musicViewMode === 'gallery') renderMusicGallery();
}

function setMusicGalleryScope(scope) {
  musicGalleryScope = scope;
  ['full', 'short', 'all'].forEach(sc => {
    const b = document.getElementById(`mvGalScopeBtn-${sc}`);
    if (b) b.className = sc === scope ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderMusicGallery();
}

function setMusicGalleryCols(cols) {
  musicGalleryCols = cols;
  [4, 5, 6].forEach(n => {
    const b = document.getElementById(`mvGalColBtn-${n}`);
    if (b) b.className = n === cols ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderMusicGallery();
}

function toggleMusicGallerySort() {
  musicGallerySort = musicGallerySort === 'desc' ? 'asc' : 'desc';
  const b = document.getElementById('mvGalSortBtn');
  if (b) b.textContent = musicGallerySort === 'desc' ? '日付：降順 ↓' : '日付：昇順 ↑';
  renderMusicGallery();
}

function renderMusicGallery() {
  const wrap = document.getElementById('musicGalleryGridContainer');
  const badge = document.getElementById('mvGalCountBadge');
  if (!wrap) return;

  const q = (document.getElementById('mvGalSearchInput')?.value || '').trim().toLowerCase();
  const yearFulls = filterBySelectedYear(appData.fullVideos);
  const yearShorts = filterBySelectedYear(appData.shortVideos);

  let items = [];
  if (musicGalleryScope === 'full' || musicGalleryScope === 'all') {
    items.push(...yearFulls.map(v => {
      const partners = getVideoCollabPartners(v);
      return {
        mode: 'full',
        uid: v._uid,
        year: v.year,
        month: v.month,
        dateStr: String(v.dateStr || '').split(' ')[0],
        sortKey: v.sortKey,
        title: String(v.title || '').replace(/\r?\n+/g, ' ').trim(),
        badgeLabel: v.type || 'Solo',
        badgeColor: getFullTypeColor(v.type),
        subLine: [extractVideoTimePart(v), v.composer ? `Music:${v.composer}` : (v.movie ? `Movie:${v.movie}` : (v.illustrator ? `Illust:${v.illustrator}` : '')), v.note || ''].filter(Boolean).join(' · '),
        collabLine: partners.length ? `コラボ: ${partners.join(', ')}` : '',
        url: v.url || '',
        thumbUrl: v.thumbUrl || '',
        thumbPos: v.thumbPos || '',
        isExcluded: isFullVideoExcluded(v),
        raw: v
      };
    }));
  }
  if (musicGalleryScope === 'short' || musicGalleryScope === 'all') {
    items.push(...yearShorts.map(v => {
      const partners = getVideoCollabPartners(v);
      return {
        mode: 'short',
        uid: v._uid,
        year: v.year,
        month: v.month,
        dateStr: String(v.dateStr || '').split(' ')[0],
        sortKey: v.sortKey,
        title: String(v.title || '').replace(/\r?\n+/g, ' ').trim(),
        badgeLabel: v.category || 'Shortのみ',
        badgeColor: getShortCatColor(v.category),
        subLine: [extractVideoTimePart(v), v.composer ? `Music:${v.composer}` : '', v.note || ''].filter(Boolean).join(' · '),
        collabLine: partners.length ? `コラボ: ${partners.join(', ')}` : '',
        url: v.url || '',
        thumbUrl: v.thumbUrl || '',
        thumbPos: v.thumbPos || '',
        isExcluded: !!v.isExcluded,
        raw: v
      };
    }));
  }

  if (q) {
    items = items.filter(it =>
      `${it.title} ${it.badgeLabel} ${it.subLine} ${it.collabLine} ${it.dateStr}`.toLowerCase().includes(q)
    );
  }

  items.sort((a, b) =>
    musicGallerySort === 'desc'
      ? b.sortKey.localeCompare(a.sortKey)
      : a.sortKey.localeCompare(b.sortKey)
  );

  const validCnt = items.filter(it => !it.isExcluded).length;
  if (badge) {
    badge.textContent = validCnt === items.length ? `${items.length}本` : `${validCnt}本 (全${items.length}件)`;
  }

  if (!items.length) {
    wrap.innerHTML = '<div class="py-12 text-center text-xs text-slate-400">該当する動画がありません</div>';
    return;
  }

  const gridColsCls = musicGalleryCols === 4
    ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
    : (musicGalleryCols === 6
      ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6'
      : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-5');

  const renderCard = (it) => {
    const info = getVideoThumbnailInfo(it.url, it.thumbUrl);
    const thumbSrc = info.thumbUrl || '';
    const safeTitle = escapeHtml(it.title);
    const bc = it.badgeColor || '#9333ea';

    const posStyle = it.thumbPos ? `object-position:${normalizeThumbPos(it.thumbPos)};` : '';
    const thumbAreaHtml = thumbSrc
      ? `<img src="${escapeHtml(thumbSrc)}" alt="${safeTitle}" loading="lazy" referrerpolicy="no-referrer" style="${posStyle}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
         <div class="hidden w-full h-full flex flex-col items-center justify-center mv-thumb-fallback">
           <span class="text-[10px] font-bold opacity-75 mt-1">${escapeHtml(it.badgeLabel)}</span>
         </div>`
      : `<div class="w-full h-full flex flex-col items-center justify-center mv-thumb-fallback">
           <span class="text-[10px] font-bold opacity-75 mt-1">${escapeHtml(it.badgeLabel)}</span>
         </div>`;

    const exclOverlayHtml = it.isExcluded
      ? `<div class="absolute inset-0 mv-excl-overlay flex items-center justify-center">
           <span class="px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-bold">回数除外</span>
         </div>`
      : '';

    return `<div onclick="openSingleVideoModal('${escapeJsAttr(it.mode)}','${escapeJsAttr(it.uid)}')" class="group mv-gallery-card rounded-2xl overflow-hidden bg-white border border-purple-100/90 hover:border-purple-300 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col ${it.isExcluded ? 'opacity-75' : ''}">
      <div class="relative w-full aspect-video bg-slate-900/10 overflow-hidden shrink-0">
        ${thumbAreaHtml}
        ${exclOverlayHtml}
        <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shadow-sm" style="background-color:${bc};">${escapeHtml(it.badgeLabel)}</span>
        <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/70 text-white text-[10px] font-mono font-bold backdrop-blur-xs">${escapeHtml(it.dateStr)}</span>
        ${musicGalleryScope === 'all' ? `<span class="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[9px] font-bold">${it.mode === 'full' ? 'FULL' : 'SHORT'}</span>` : ''}
      </div>
      <div class="p-2.5 flex-1">
        <div class="text-xs leading-snug log-title-clamp ${it.isExcluded ? 'line-through text-slate-400 font-semibold' : 'font-extrabold text-slate-800'}" title="${safeTitle}">${safeTitle}</div>
        ${it.subLine ? `<div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(it.subLine)}">${escapeHtml(it.subLine)}</div>` : ''}
        ${it.collabLine ? `<div class="text-[10px] cal-collab-sub truncate mt-0.5" title="${escapeHtml(it.collabLine)}">${escapeHtml(it.collabLine)}</div>` : ''}
      </div>
    </div>`;
  };

  wrap.innerHTML = `<div class="grid ${gridColsCls} gap-3">${items.map(renderCard).join('')}</div>`;
}
