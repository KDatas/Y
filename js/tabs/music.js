// =========================================================================
// 11. TAB 3: 🎵 動画・ショート
// =========================================================================
function switchCreditRanking(key) {
  activeCreditKey = key;
  ['composer', 'illustrator', 'movie', 'mix'].forEach(k => {
    const b = document.getElementById(`crBtn-${k}`);
    if (b) {
      b.className = k === key
        ? 'px-1.5 py-0.5 rounded-md bg-purple-700 text-white cursor-pointer'
        : 'px-1.5 py-0.5 rounded-md text-purple-700 hover:bg-purple-100 cursor-pointer';
    }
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
        <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${(!isDarkMode() && typeof softenColorForLightMode === 'function') ? softenColorForLightMode(colors[idx]) : colors[idx]};"></span>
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

  const fullTypes = Array.from(new Set(fulls.map(v => v.type || 'Solo')));
  const fullMonthlyDS = (fullTypes.length ? fullTypes : ['Solo']).map(tp => ({
    label: tp,
    data: Array.from({ length: 12 }, (_, mi) => fulls.filter(v => (v.type || 'Solo') === tp && v.month === mi + 1).length),
    backgroundColor: getFullTypeColor(tp),
    borderRadius: 3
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
        showVideoDetailModal(`🎵 ${m}月 Full動画一覧（種別別）`, matched, 'full', { groups, focusLabel: clickedLabel });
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
        showVideoDetailModal(`🎨 Full動画「${tp}」一覧`, fullsAll.filter(v => (v.type || 'Solo') === tp), 'full');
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
    borderRadius: 3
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
        showVideoDetailModal(`💿 ${m}月 Short動画一覧（分類別）`, matched, 'short', { groups, focusLabel: clickedLabel });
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
        showVideoDetailModal(`🏷️ Short「${cat}」一覧`, shortsAll.filter(v => v.category === cat), 'short');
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
        showVideoDetailModal(`🎼 Short 作曲者「${comp}」一覧`, shorts.filter(v => splitPersonNames(v.composer).includes(comp)), 'short');
      },
      plugins: { centerText: { label: '合計', unit: '本' }, legend: { display: false } }
    }
  });
  renderCustomLegend('legendShortComposers', 'shortComposers', shLabels, shVals, shCols);

  renderMusicTablesOnly();
  renderMusicGallery();
  renderMusicPaceSummary(fulls, shorts);
  renderMusicCollabRanking(fulls);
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
        showVideoDetailModal(`✨ クレジット「${name}」関連Full動画`, fulls.filter(v => splitPersonNames(v[activeCreditKey]).includes(name)), 'full');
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
  items.forEach(v => {
    if (v.month >= 1 && v.month <= 12) counts[v.month] = (counts[v.month] || 0) + 1;
  });
  const activeCls = 'px-1.5 py-0.5 rounded-lg text-[10px] font-black bg-purple-700 text-white shadow-sm transition cursor-pointer';
  const idleCls = 'px-1.5 py-0.5 rounded-lg text-[10px] font-bold bg-purple-50 text-purple-800 hover:bg-purple-100 transition cursor-pointer';
  const emptyCls = 'px-1.5 py-0.5 rounded-lg text-[10px] font-semibold text-slate-400 hover:bg-slate-50 transition cursor-pointer opacity-60';

  let html = `<button type="button" onclick="${fnName}('all')" class="${currentVal === 'all' ? activeCls : idleCls}">全月 (${items.length})</button>`;
  for (let m = 1; m <= 12; m++) {
    const cnt = counts[m] || 0;
    const isSel = String(currentVal) === String(m);
    const cls = isSel ? activeCls : (cnt > 0 ? idleCls : emptyCls);
    html += `<button type="button" onclick="${fnName}('${m}')" class="${cls}">${m}月</button>`;
  }
  wrap.innerHTML = html;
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
      return `<tr onclick="openSingleVideoModal('full','${v._uid}')" class="hover:bg-purple-50/40 cursor-pointer transition ${excluded ? 'bg-slate-50/80 text-slate-400' : ''}" title="クリックでサムネ付き詳細を表示">
        <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(v.dateStr)}</td>
        <td class="py-1.5 px-2 log-title-cell-compact"><div class="log-title-clamp" title="${escapeHtml(String(v.title || '').replace(/\r?\n+/g, ' ').trim())}">${renderExcludedTitleHtml(String(v.title || '').replace(/\r?\n+/g, ' ').trim(), excluded, '回数除外')}</div><div class="text-[10px] text-slate-400 truncate max-w-[15rem]" title="${escapeHtml(v.vocal || '')}">${escapeHtml(v.vocal || '')}</div></td>
        <td class="py-1.5 px-2">${renderColoredBadge(v.type || 'Solo', getFullTypeColor(v.type))}</td>
        <td class="py-1.5 px-2 text-slate-600 whitespace-nowrap">${escapeHtml(v.composer || '-')}</td>
        <td class="py-1.5 px-1.5 text-center"><button onclick="event.stopPropagation(); openEditModal('full','${v._uid}')" class="text-slate-400 hover:text-purple-700 cursor-pointer">✏️</button></td>
      </tr>`;
    }).join('') : '<tr><td colspan="5" class="py-6 text-center text-slate-400">該当するFull動画がありません</td></tr>';
  }

  const yearShorts = filterBySelectedYear(appData.shortVideos);
  renderVideoMonthPills('shortLogMonthPills', yearShorts, shortLogMonthFilter, 'setShortLogMonthFilter');

  const sq = (document.getElementById('shortSearchInput')?.value || '').trim().toLowerCase();
  const shorts = yearShorts
    .filter(v => shortLogMonthFilter === 'all' || String(v.month) === String(shortLogMonthFilter))
    .filter(v => !sq || `${v.title} ${v.composer} ${v.platform}`.toLowerCase().includes(sq))
    .sort((a, b) => sortOrders.short === 'desc' ? b.sortKey.localeCompare(a.sortKey) : a.sortKey.localeCompare(b.sortKey));

  const stb = document.getElementById('shortTableBody');
  if (stb) {
    stb.innerHTML = shorts.length ? shorts.map(v => `
      <tr onclick="openSingleVideoModal('short','${v._uid}')" class="hover:bg-fuchsia-50/40 cursor-pointer transition ${v.isExcluded ? 'bg-slate-50/80 text-slate-400' : ''}" title="クリックでサムネ付き詳細を表示">
        <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(v.dateStr)}</td>
        <td class="py-1.5 px-2 log-title-cell-compact"><div class="log-title-clamp" title="${escapeHtml(String(v.title || '').replace(/\r?\n+/g, ' ').trim())}">${renderExcludedTitleHtml(String(v.title || '').replace(/\r?\n+/g, ' ').trim(), !!v.isExcluded, '回数除外')}</div></td>
        <td class="py-1.5 px-2">${renderColoredBadge(v.category, getShortCatColor(v.category))}</td>
        <td class="py-1.5 px-2 text-slate-600 whitespace-nowrap"><div>${escapeHtml(v.composer || '-')}</div><div class="text-[10px] text-slate-400">${escapeHtml(v.platform || '')}</div></td>
        <td class="py-1.5 px-1.5 text-center"><button onclick="event.stopPropagation(); openEditModal('short','${v._uid}')" class="text-slate-400 hover:text-purple-700 cursor-pointer">✏️</button></td>
      </tr>
    `).join('') : '<tr><td colspan="5" class="py-6 text-center text-slate-400">該当するShort動画がありません</td></tr>';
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
  const activeCls = 'px-2 py-0.5 rounded-md bg-purple-700 text-white shadow-sm transition cursor-pointer';
  const idleCls = 'px-2 py-0.5 rounded-md text-purple-800 hover:bg-purple-100 transition cursor-pointer';
  ['collab', 'composer', 'illustrator', 'movie', 'mix'].forEach(m => {
    const b = document.getElementById(`mRankBtn-${m}`);
    if (b) b.className = m === mode ? activeCls : idleCls;
  });
  const fulls = filterBySelectedYear(appData.fullVideos).filter(v => !isFullVideoExcluded(v));
  renderMusicCollabRanking(fulls);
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
    <div class="grid grid-cols-2 gap-2">
      <div class="rounded-xl p-2.5 bg-purple-50/70 border border-purple-100">
        <div class="text-[11px] font-bold text-purple-700">🎵 Full 平均投稿間隔</div>
        <div class="mt-0.5 flex items-baseline gap-1">
          <span class="text-xl sm:text-2xl font-black text-slate-900 font-mono">${fullInterval !== null ? fullInterval : '-'}</span>
          <span class="text-xs font-bold text-slate-500">日 / 本</span>
        </div>
        <div class="text-[10px] text-slate-400 mt-0.5">連続投稿 ${bestMonthStreak}か月 / 計${fulls.length}本</div>
      </div>

      <div class="rounded-xl p-2.5 bg-fuchsia-50 border border-purple-100">
        <div class="text-[11px] font-bold text-fuchsia-700">💿 Short 平均投稿間隔</div>
        <div class="mt-0.5 flex items-baseline gap-1">
          <span class="text-xl sm:text-2xl font-black text-slate-900 font-mono">${shortInterval !== null ? shortInterval : '-'}</span>
          <span class="text-xs font-bold text-slate-500">日 / 本</span>
        </div>
        <div class="text-[10px] text-slate-400 mt-0.5">対象 ${shorts.length}本</div>
      </div>
    </div>

    <div class="rounded-xl p-2 bg-slate-50/90 border border-slate-100">
      <div class="flex items-center justify-between text-[10px] font-bold mb-1">
        <span class="text-purple-700">🎵 Full ${fulls.length}本 (${fullPct}%)</span>
        <span class="text-fuchsia-600">💿 Short ${shorts.length}本 (${shortPct}%)</span>
      </div>
      <div class="w-full h-2 rounded-full bg-fuchsia-500 overflow-hidden flex">
        <div style="width:${fullPct}%;" class="bg-purple-600 h-full"></div>
      </div>
    </div>

    <div class="space-y-1.5">
      ${topFullEntries.length ? `
        <div onclick="showVideoDetailModal('🎵 Full 同月最多：${escapeHtml(topFullLabel)}', window._musicPaceCache.topFullAllList, 'full', { groupByMonth: true })" class="rounded-xl px-3 py-2 bg-purple-50/60 border border-purple-100 hover:border-purple-300 flex items-center justify-between gap-2 transition cursor-pointer" title="${escapeHtml(topFullEntries.map(x => x[0]).join(' / '))}">
          <div class="flex items-center gap-1.5 min-w-0 text-xs">
            <span class="shrink-0 font-black text-purple-700">🔥 Full最多月</span>
            <span class="truncate font-bold text-slate-800">${escapeHtml(topFullLabel)}</span>
          </div>
          <span class="shrink-0 text-xs font-black text-purple-700">${maxFullCnt}本 ›</span>
        </div>
      ` : ''}

      ${topShortEntries.length ? `
        <div onclick="showVideoDetailModal('💿 Short 同月最多：${escapeHtml(topShortLabel)}', window._musicPaceCache.topShortAllList, 'short', { groupByMonth: true })" class="rounded-xl px-3 py-2 bg-slate-50/90 border border-slate-100 hover:border-purple-300 flex items-center justify-between gap-2 transition cursor-pointer" title="${escapeHtml(topShortEntries.map(x => x[0]).join(' / '))}">
          <div class="flex items-center gap-1.5 min-w-0 text-xs">
            <span class="shrink-0 font-black text-fuchsia-700">⚡ Short最多月</span>
            <span class="truncate font-bold text-slate-800">${escapeHtml(topShortLabel)}</span>
          </div>
          <span class="shrink-0 text-xs font-black text-fuchsia-700">${maxShortCnt}本 ›</span>
        </div>
      ` : ''}
    </div>
  `;
}

function renderMusicCollabRanking(fulls) {
  const wrap = document.getElementById('musicCollabRankingWrap');
  const badge = document.getElementById('musicCollabCountBadge');
  const titleEl = document.getElementById('musicRankingTitle');
  if (!wrap) return;

  const modeMeta = {
    collab:      { title: '🤝 コラボ相手ランキング', field: 'vocal',       barCol: '#3b82f6', unit: '曲', empty: 'コラボ共演データがありません', excludeSelf: true  },
    composer:    { title: '🎼 作曲者ランキング',     field: 'composer',    barCol: '#9333ea', unit: '曲', empty: '作曲者データがありません',     excludeSelf: false },
    illustrator: { title: '🎨 絵師ランキング',       field: 'illustrator', barCol: '#ec4899', unit: '作', empty: 'イラスト制作データがありません', excludeSelf: false },
    movie:       { title: '🎬 動画師ランキング',     field: 'movie',       barCol: '#06b6d4', unit: '作', empty: '動画制作データがありません',   excludeSelf: false },
    mix:         { title: '🎚️ MIX師ランキング',     field: 'mix',         barCol: '#10b981', unit: '作', empty: 'MIXデータがありません',        excludeSelf: false }
  }[musicRankingMode] || { title: '🤝 コラボ相手ランキング', field: 'vocal', barCol: '#3b82f6', unit: '曲', empty: 'データがありません', excludeSelf: true };

  if (titleEl) titleEl.textContent = modeMeta.title;

  const partnerMap = {};
  fulls.forEach(v => {
    const names = splitPersonNames(v[modeMeta.field] || '');
    names.forEach(raw => {
      const n = raw.trim();
      if (!n || /^(-|－)$/.test(n)) return;
      if (modeMeta.excludeSelf && /^(雪見|yukimi|ゆきみ)$/i.test(n)) return;
      if (!partnerMap[n]) partnerMap[n] = [];
      if (!partnerMap[n].includes(v)) partnerMap[n].push(v);
    });
  });

  const sorted = Object.entries(partnerMap).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'ja'));
  if (badge) badge.textContent = `${sorted.length}人`;

  if (!sorted.length) {
    wrap.innerHTML = `<div class="py-8 text-center text-xs text-slate-400">対象期間の${modeMeta.empty}</div>`;
    return;
  }

  window._musicCollabMap = partnerMap;
  const maxCnt = sorted[0][1].length;
  let rank = 1;
  const items = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i][1].length < sorted[i - 1][1].length) rank = i + 1;
    if (rank > 10) break;
    items.push({ rank, name: sorted[i][0], videos: sorted[i][1] });
  }

  wrap.innerHTML = items.map(it => {
    const pct = Math.max(10, Math.round((it.videos.length / maxCnt) * 100));
    let rankBadgeStyle = 'background-color:#f3e8ff; color:#7e22ce;';
    if (it.rank === 1) rankBadgeStyle = 'background-color:#eab308; color:#ffffff; box-shadow:0 1px 3px rgba(234,179,8,0.45);';
    else if (it.rank === 2) rankBadgeStyle = 'background-color:#94a3b8; color:#ffffff; box-shadow:0 1px 3px rgba(148,163,184,0.45);';
    else if (it.rank === 3) rankBadgeStyle = 'background-color:#b45309; color:#ffffff; box-shadow:0 1px 3px rgba(180,83,9,0.4);';
    const safeName = escapeHtml(it.name).replace(/'/g, "\'");
    return `<button type="button" onclick="showVideoDetailModal('${modeMeta.title}「${safeName}」一覧', window._musicCollabMap['${safeName}'], 'full')" class="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-purple-50 transition text-left cursor-pointer">
      <span class="w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-black shrink-0" style="${rankBadgeStyle}">${it.rank}</span>
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-bold text-slate-800 truncate">${escapeHtml(it.name)}</span>
          <span class="font-black text-purple-700 shrink-0">${it.videos.length}${modeMeta.unit}</span>
        </div>
        <div class="w-full h-1.5 bg-purple-100/70 rounded-full mt-0.5 overflow-hidden">
          <div style="width:${pct}%; background-color:${modeMeta.barCol};" class="h-full rounded-full"></div>
        </div>
      </div>
    </button>`;
  }).join('');
}

function openSingleVideoModal(mode, uid) {
  const arr = mode === 'full' ? (appData.fullVideos || []) : (appData.shortVideos || []);
  const v = arr.find(x => x._uid === uid);
  if (!v) return;
  const label = mode === 'full' ? `🎵 ${v.dateStr} Full動画詳細` : `💿 ${v.dateStr} Short動画詳細`;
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

  const activeCls = 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-700 text-white shadow-sm transition cursor-pointer whitespace-nowrap';
  const idleCls = 'px-2.5 py-1 rounded-lg text-[11px] font-bold text-purple-800 hover:bg-purple-100 transition cursor-pointer whitespace-nowrap';
  const bList = document.getElementById('musicViewBtn-list');
  const bGal = document.getElementById('musicViewBtn-gallery');
  if (bList) bList.className = musicViewMode === 'list' ? activeCls : idleCls;
  if (bGal) bGal.className = musicViewMode === 'gallery' ? activeCls : idleCls;

  if (musicViewMode === 'gallery') renderMusicGallery();
}

function setMusicGalleryScope(scope) {
  musicGalleryScope = scope;
  const activeCls = 'px-2 py-0.5 rounded-md bg-purple-700 text-white shadow-sm transition cursor-pointer';
  const idleCls = 'px-2 py-0.5 rounded-md text-purple-800 hover:bg-purple-100 transition cursor-pointer';
  ['full', 'short', 'all'].forEach(sc => {
    const b = document.getElementById(`mvGalScopeBtn-${sc}`);
    if (b) b.className = sc === scope ? activeCls : idleCls;
  });
  renderMusicGallery();
}

function toggleMusicGallerySeasonGroup() {
  musicGallerySeasonGroup = !musicGallerySeasonGroup;
  const b = document.getElementById('mvGalSeasonBtn');
  if (b) {
    b.className = musicGallerySeasonGroup
      ? 'px-2 py-1 rounded-lg text-[11px] font-bold bg-purple-700 text-white shadow-sm transition cursor-pointer whitespace-nowrap'
      : 'px-2 py-1 rounded-lg text-[11px] font-bold border border-purple-200 text-purple-700 hover:bg-purple-50 transition cursor-pointer whitespace-nowrap';
  }
  renderMusicGallery();
}

function setMusicGalleryCols(cols) {
  musicGalleryCols = cols;
  const activeCls = 'px-1.5 py-0.5 rounded-md bg-purple-700 text-white shadow-sm transition cursor-pointer';
  const idleCls = 'px-1.5 py-0.5 rounded-md text-purple-800 hover:bg-purple-100 transition cursor-pointer';
  [3, 4, 5].forEach(n => {
    const b = document.getElementById(`mvGalColBtn-${n}`);
    if (b) b.className = n === cols ? activeCls : idleCls;
  });
  renderMusicGallery();
}

function toggleMusicGallerySort() {
  musicGallerySort = musicGallerySort === 'desc' ? 'asc' : 'desc';
  const b = document.getElementById('mvGalSortBtn');
  if (b) b.textContent = musicGallerySort === 'desc' ? '日付：降順 ↓' : '日付：昇順 ↑';
  renderMusicGallery();
}

function normalizeMusicCrossTitle(raw) {
  let s = String(raw || '').toLowerCase();
  // 括弧内の補足を除去（例: (Cover), (Solo), (Collab), 【歌ってみた】等）
  s = s.replace(/[（(][^）)]*(?:cover|solo|collab|original|live|short|mv|ver|歌ってみた|カバー|オリジナル)[^）)]*[）)]/gi, '');
  s = s.replace(/【[^】]*(?:歌ってみた|カバー|オリジナル|short|mv)[^】]*】/gi, '');
  s = s.replace(/\bshort\b/gi, '');
  s = s.replace(/[\s\u3000\r\n!！?？「」『』【】()（）\[\]・.,、。~〜ー\-_…'"\x60\/／]+/g, '');
  return s;
}

function getMusicGallerySeasonMeta(month) {
  if (month >= 1 && month <= 3) return { key: 'Q1', order: 1, label: '❄️ 1〜3月（冬〜早春）' };
  if (month >= 4 && month <= 6) return { key: 'Q2', order: 2, label: '🌸 4〜6月（春〜初夏）' };
  if (month >= 7 && month <= 9) return { key: 'Q3', order: 3, label: '🌻 7〜9月（夏）' };
  return { key: 'Q4', order: 4, label: '🍁 10〜12月（秋〜冬）' };
}

function openGalleryCrossSetlist(normKey, displayTitle) {
  const rows = (window._musicGalSetlistMap && window._musicGalSetlistMap[normKey]) || [];
  if (!rows.length) return;
  showSetlistDetailModal(`🎤 「${displayTitle}」 歌唱履歴`, rows);
}

function renderMusicGallery() {
  const wrap = document.getElementById('musicGalleryGridContainer');
  const badge = document.getElementById('mvGalCountBadge');
  if (!wrap) return;

  const q = (document.getElementById('mvGalSearchInput')?.value || '').trim().toLowerCase();
  const yearFulls = filterBySelectedYear(appData.fullVideos);
  const yearShorts = filterBySelectedYear(appData.shortVideos);

  // Setlist & Short クロス集計マップ構築
  const slRows = filterBySelectedYear(appData.setlist).filter(r => !isSetlistRowExcluded(r));
  const slMap = {};
  slRows.forEach(r => {
    const k = normalizeMusicCrossTitle(r.title);
    if (!k) return;
    if (!slMap[k]) slMap[k] = [];
    slMap[k].push(r);
  });
  window._musicGalSetlistMap = slMap;

  const shortCountByNorm = {};
  yearShorts.filter(s => !s.isExcluded).forEach(s => {
    const k = normalizeMusicCrossTitle(s.title);
    if (!k) return;
    shortCountByNorm[k] = (shortCountByNorm[k] || 0) + 1;
  });

  let items = [];
  if (musicGalleryScope === 'full' || musicGalleryScope === 'all') {
    items.push(...yearFulls.map(v => ({
      mode: 'full',
      uid: v._uid,
      year: v.year,
      month: v.month,
      dateStr: v.dateStr,
      sortKey: v.sortKey,
      title: String(v.title || '').replace(/\r?\n+/g, ' ').trim(),
      badgeLabel: v.type || 'Solo',
      badgeColor: getFullTypeColor(v.type),
      subLine: v.composer ? `作曲:${v.composer}` : (v.movie ? `動画:${v.movie}` : (v.illustrator ? `絵:${v.illustrator}` : '')),
      url: v.url || '',
      thumbUrl: v.thumbUrl || '',
      isExcluded: isFullVideoExcluded(v),
      raw: v
    })));
  }
  if (musicGalleryScope === 'short' || musicGalleryScope === 'all') {
    items.push(...yearShorts.map(v => ({
      mode: 'short',
      uid: v._uid,
      year: v.year,
      month: v.month,
      dateStr: v.dateStr,
      sortKey: v.sortKey,
      title: String(v.title || '').replace(/\r?\n+/g, ' ').trim(),
      badgeLabel: v.category || 'Shortのみ',
      badgeColor: getShortCatColor(v.category),
      subLine: v.composer ? `作曲:${v.composer}` : '',
      url: v.url || '',
      thumbUrl: v.thumbUrl || '',
      isExcluded: !!v.isExcluded,
      raw: v
    })));
  }

  if (q) {
    items = items.filter(it =>
      `${it.title} ${it.badgeLabel} ${it.subLine} ${it.dateStr}`.toLowerCase().includes(q)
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

  const gridColsCls = musicGalleryCols === 3
    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    : (musicGalleryCols === 5
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4');

  const renderCard = (it) => {
    const info = getVideoThumbnailInfo(it.url, it.thumbUrl);
    const thumbSrc = info.thumbUrl || '';
    const safeTitle = escapeHtml(it.title);
    const bc = it.badgeColor || '#9333ea';

    const thumbAreaHtml = thumbSrc
      ? `<img src="${escapeHtml(thumbSrc)}" alt="${safeTitle}" loading="lazy" referrerpolicy="no-referrer" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
         <div class="hidden w-full h-full flex flex-col items-center justify-center mv-thumb-fallback">
           <span class="text-2xl opacity-70">${it.mode === 'full' ? '🎵' : '💿'}</span>
           <span class="text-[10px] font-bold opacity-75 mt-1">${escapeHtml(it.badgeLabel)}</span>
         </div>`
      : `<div class="w-full h-full flex flex-col items-center justify-center mv-thumb-fallback">
           <span class="text-2xl opacity-70">${it.mode === 'full' ? '🎵' : '💿'}</span>
           <span class="text-[10px] font-bold opacity-75 mt-1">${escapeHtml(it.badgeLabel)}</span>
         </div>`;

    const exclOverlayHtml = it.isExcluded
      ? `<div class="absolute inset-0 mv-excl-overlay flex items-center justify-center">
           <span class="px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-bold">回数除外</span>
         </div>`
      : '';

    return `<div onclick="openSingleVideoModal('${it.mode}','${it.uid}')" class="group mv-gallery-card rounded-2xl overflow-hidden bg-white border border-purple-100/90 hover:border-purple-300 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col ${it.isExcluded ? 'opacity-75' : ''}">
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
      </div>
    </div>`;
  };

  if (!musicGallerySeasonGroup) {
    wrap.innerHTML = `<div class="grid ${gridColsCls} gap-3">${items.map(renderCard).join('')}</div>`;
    return;
  }

  // 季節グルーピング（全期間モード時は年度別グルーピング）
  const sections = [];
  if (selectedYear === 'all') {
    const byYear = {};
    items.forEach(it => {
      if (!byYear[it.year]) byYear[it.year] = [];
      byYear[it.year].push(it);
    });
    const yKeys = Object.keys(byYear).map(Number).sort((a, b) => musicGallerySort === 'desc' ? b - a : a - b);
    yKeys.forEach(y => {
      sections.push({ label: `📅 ${y}年`, items: byYear[y] });
    });
  } else {
    const bySeason = {};
    items.forEach(it => {
      const sm = getMusicGallerySeasonMeta(it.month);
      if (!bySeason[sm.key]) bySeason[sm.key] = { meta: sm, items: [] };
      bySeason[sm.key].items.push(it);
    });
    Object.values(bySeason)
      .sort((a, b) => musicGallerySort === 'desc' ? b.meta.order - a.meta.order : a.meta.order - b.meta.order)
      .forEach(sec => {
        sections.push({ label: sec.meta.label, items: sec.items });
      });
  }

  wrap.innerHTML = `<div class="space-y-4">
    ${sections.map(sec => {
      const vc = sec.items.filter(x => !x.isExcluded).length;
      return `<div>
        <div class="flex items-center justify-between gap-2 mb-2 pb-1 border-b border-purple-100">
          <span class="text-xs font-black text-purple-800">${escapeHtml(sec.label)}</span>
          <span class="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold">${vc === sec.items.length ? `${sec.items.length}本` : `${vc}本 (全${sec.items.length}件)`}</span>
        </div>
        <div class="grid ${gridColsCls} gap-3">
          ${sec.items.map(renderCard).join('')}
        </div>
      </div>`;
    }).join('')}
  </div>`;
}
