// =========================================================================
// 13. TAB 5: セットリスト
// =========================================================================
let setlistSortCriterion = 'year_count_desc';
let setlistChorusFilter = 'all'; // 'all' | 'full' | 'one'

function matchesSetlistChorusFilter(row) {
  if (!row) return false;
  if (setlistChorusFilter === 'full') return !row.isOneChorus;
  if (setlistChorusFilter === 'one') return !!row.isOneChorus;
  return true;
}

function setSetlistChorusFilter(mode) {
  setlistChorusFilter = mode;
  ['all', 'full', 'one'].forEach(m => {
    const btn = document.getElementById(`slChorusBtn-${m}`);
    if (btn) btn.className = m === mode ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderSingingSection();
}

function setSetlistAnalyticsScope(scope) {
  setlistAnalyticsScope = scope;
  ['stream', 'live_all', 'live_solo', 'live_comp', 'all'].forEach(sc => {
    const btn = document.getElementById(`slScopeBtn-${sc}`);
    if (btn) btn.className = sc === scope ? 'seg-btn-on' : 'seg-btn-off';
  });
  selectedSetlistTypes.clear();
  renderSingingSection();
}

function syncSetlistSortSelectOptions() {
  const sel = document.getElementById('setlistSortSelect');
  if (!sel) return;
  let opts = [];
  if (setlistDisplayMode === 'all') {
    opts = [
      { val: 'date_desc', label: '歌唱日：新しい順' },
      { val: 'date_asc',  label: '歌唱日：古い順' }
    ];
  } else if (setlistDisplayMode === 'unsung') {
    opts = [
      { val: 'total_count_desc', label: '今までの回数：多い順' },
      { val: 'total_count_asc',  label: '今までの回数：少ない順' },
      { val: 'last_date_desc',   label: '最終歌唱日：新しい順' },
      { val: 'last_date_asc',    label: '最終歌唱日：古い順' }
    ];
  } else {
    opts = [
      { val: 'year_count_desc', label: '回数：多い順' },
      { val: 'year_count_asc',  label: '回数：少ない順' },
      { val: 'last_date_desc',  label: '最終歌唱日：新しい順' },
      { val: 'last_date_asc',   label: '最終歌唱日：古い順' }
    ];
  }
  if (!opts.some(o => o.val === setlistSortCriterion)) {
    setlistSortCriterion = opts[0].val;
  }
  sel.innerHTML = opts.map(o => `<option value="${o.val}">${escapeHtml(o.label)}</option>`).join('');
  sel.value = setlistSortCriterion;
}

function onSetlistSortSelectChange(val) {
  setlistSortCriterion = val;
  if (val === 'date_asc') sortOrders.setlist = 'asc';
  if (val === 'date_desc') sortOrders.setlist = 'desc';
  filterSetlistDisplay();
}

function setSetlistMode(mode) {
  setlistDisplayMode = mode;
  ['unique', 'all', 'unsung'].forEach(m => {
    const btn = document.getElementById(`slModeBtn-${m}`);
    if (btn) btn.className = m === mode ? 'seg-btn-on' : 'seg-btn-off';
  });
  syncSetlistSortSelectOptions();
  filterSetlistDisplay();
}

function renderSingingSection() {
  const setlists = filterBySelectedYear(appData.setlist)
    .filter(r => matchesSetlistScope(r, setlistAnalyticsScope) && matchesSetlistChorusFilter(r));
  const mDiv = getActiveMonthDivisor(filterBySelectedYear(appData.streams), [], [], setlists, []);
  const months = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);
  const types = Array.from(new Set(setlists.map(r => normalizeSetlistType(r.type))));
  const activeTypes = types.length ? types : ['歌枠'];

  const sessDS = activeTypes.map(tp => ({
    label: tp,
    data: Array.from({ length: 12 }, (_, mi) => {
      const sessKeys = new Set();
      setlists.forEach(r => {
        if (normalizeSetlistType(r.type) === tp && r.month === mi + 1) {
          sessKeys.add(`${r.dateStr}_${r.streamTitle}`);
        }
      });
      return sessKeys.size;
    }),
    backgroundColor: getSetlistTypeColor(tp),
    borderRadius: 0
  }));
  createChart('slSessMonthly', 'chartSetlistSessionsMonthly', {
    type: 'bar',
    data: { labels: months, datasets: sessDS },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const m = elems[0].index + 1;
        const monthList = setlists.filter(r => r.month === m);
        const groups = sessDS
          .map((ds, idx) => ({ ds, idx }))
          .filter(({ idx }) => !chart || chart.isDatasetVisible(idx))
          .map(({ ds }) => ({
            label: ds.label,
            color: ds.backgroundColor,
            items: monthList.filter(r => normalizeSetlistType(r.type) === ds.label)
          }))
          .filter(g => g.items.length > 0);
        const matched = groups.flatMap(g => g.items);
        const clickedLabel = (sessDS[elems[0].datasetIndex] && sessDS[elems[0].datasetIndex].label) || '';
        showSetlistSessionsDetailModal(`${m}月 開催配信・LIVE一覧（種別別）`, matched, { groups, focusLabel: clickedLabel });
      },
      plugins: {
        barTotal: { enabled: true, unit: '回', summaryElId: 'setlistSessionsMonthlyBadge', monthDiv: mDiv },
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } }
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 } }, grid: { color: '#f1f5f9' } }
      }
    }
  });

  const songsDS = activeTypes.map(tp => ({
    label: tp,
    data: Array.from({ length: 12 }, (_, mi) => setlists.filter(r => normalizeSetlistType(r.type) === tp && r.month === mi + 1).length),
    backgroundColor: getSetlistTypeColor(tp),
    borderRadius: 0
  }));
  createChart('slSongsMonthly', 'chartSetlistMonthly', {
    type: 'bar',
    data: { labels: months, datasets: songsDS },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const m = elems[0].index + 1;
        const monthList = setlists.filter(r => r.month === m);
        const groups = songsDS
          .map((ds, idx) => ({ ds, idx }))
          .filter(({ idx }) => !chart || chart.isDatasetVisible(idx))
          .map(({ ds }) => ({
            label: ds.label,
            color: ds.backgroundColor,
            items: monthList.filter(r => normalizeSetlistType(r.type) === ds.label)
          }))
          .filter(g => g.items.length > 0);
        const matched = groups.flatMap(g => g.items);
        const clickedLabel = (songsDS[elems[0].datasetIndex] && songsDS[elems[0].datasetIndex].label) || '';
        showSetlistDetailModal(`${m}月 歌唱曲一覧（種別別）`, matched, { groups, focusLabel: clickedLabel });
      },
      plugins: {
        barTotal: { enabled: true, unit: '曲', summaryElId: 'setlistMonthlyBadge', monthDiv: mDiv },
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } }
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { stacked: true, beginAtZero: true, ticks: { font: { size: 10 } }, grid: { color: '#f1f5f9' } }
      }
    }
  });

  renderSetlistSummaryAndTop10();
  renderSetlistTypeFilterBar(setlists);
  filterSetlistDisplay();
  renderSetlistLogsTable();
}

function renderSetlistSummaryAndTop10() {
  const meta = getSetlistScopeMeta(setlistAnalyticsScope);
  const allRawScoped = (appData.setlist || [])
    .filter(r => matchesSetlistScopeRaw(r, setlistAnalyticsScope) && matchesSetlistChorusFilter(r));
  const rawScoped = filterBySelectedYear(allRawScoped);
  const allValidScoped = allRawScoped.filter(r => !isSetlistRowExcluded(r));
  const scoped = rawScoped.filter(r => !isSetlistRowExcluded(r));

  const unsungBtn = document.getElementById('slModeBtn-unsung');
  const selLabel = formatSelectedYearsLabel(true);
  const isAllSel = isAllYearsSelected();
  if (unsungBtn) unsungBtn.textContent = isAllSel ? '未歌唱（過去曲）' : `${selLabel}未歌唱`;

  const chorusSuffix = setlistChorusFilter === 'one' ? ' · ワンコーラス' : (setlistChorusFilter === 'full' ? ' · フルのみ' : '');
  const sumHeading = document.getElementById('setlistSummaryHeading');
  if (sumHeading) sumHeading.textContent = `レパートリー＆初披露（${meta.short}${chorusSuffix}）`;
  const topHeading = document.getElementById('topSungHeading');
  if (topHeading) topHeading.textContent = `最多歌唱曲 TOP10（${meta.short}${chorusSuffix}）`;

  const songMap = {};
  const sessMap = {};
  scoped.forEach(r => {
    const key = String(r.title || '').trim();
    if (!key) return;
    if (!songMap[key]) songMap[key] = [];
    songMap[key].push(r);
    const sk = `${r.dateStr}_${r.streamTitle}_${normalizeSetlistType(r.type)}`;
    if (!sessMap[sk]) sessMap[sk] = { dateStr: r.dateStr, streamTitle: r.streamTitle, type: normalizeSetlistType(r.type), songs: [] };
    sessMap[sk].songs.push(r);
  });

  const uniqueSongs = Object.keys(songMap);
  const totalSongs = scoped.length;
  const stapleSongs = uniqueSongs.filter(k => songMap[k].length >= 2);
  const rareSongs = uniqueSongs.filter(k => songMap[k].length === 1);
  const staplePct = uniqueSongs.length ? Math.round((stapleSongs.length / uniqueSongs.length) * 100) : 0;
  const rarePct = uniqueSongs.length ? 100 - staplePct : 0;

  let debutSongs = [];
  let debutLabel = '初披露';
  let unsungRowsFlat = [];
  let unsungSongCnt = 0;

  if (!isAllSel) {
    const selYs = getSelectedYearsList();
    const selSet = new Set(selYs);
    const minSelY = Math.min(...selYs);
    const maxSelY = Math.max(...selYs);
    debutLabel = `${selLabel}初披露`;
    const beforeMinRows = allValidScoped.filter(r => r.year < minSelY);
    const beforeMinSet = new Set(beforeMinRows.map(r => String(r.title || '').trim()).filter(Boolean));
    debutSongs = uniqueSongs.filter(k => !beforeMinSet.has(k));

    const pastMap = {};
    allValidScoped.filter(r => r.year < maxSelY && !selSet.has(r.year)).forEach(r => {
      const k = String(r.title || '').trim();
      if (!k) return;
      if (!pastMap[k]) pastMap[k] = [];
      pastMap[k].push(r);
    });
    const sungInSelSet = new Set(uniqueSongs);
    const unsungTitles = Object.keys(pastMap).filter(k => !sungInSelSet.has(k));
    unsungSongCnt = unsungTitles.length;
    unsungRowsFlat = unsungTitles.flatMap(k => pastMap[k]);
  } else {
    debutLabel = 'レア曲(1回)';
    debutSongs = rareSongs;
  }
  const debutPct = uniqueSongs.length ? ((debutSongs.length / uniqueSongs.length) * 100).toFixed(1) : '0.0';

  const avgByType = {};
  Object.values(sessMap).forEach(s => {
    if (!avgByType[s.type]) avgByType[s.type] = { sess: 0, songs: 0 };
    avgByType[s.type].sess += 1;
    avgByType[s.type].songs += s.songs.length;
  });
  const avgBadgesHtml = Object.entries(avgByType).map(([tp, v]) => {
    const avg = (v.songs / Math.max(1, v.sess)).toFixed(1);
    return `<span class="inline-flex items-center gap-1">${renderColoredBadge(tp, getSetlistTypeColor(tp))}<span class="font-mono font-bold text-slate-600">${avg}曲</span></span>`;
  }).join('<span class="text-slate-300 mx-1">/</span>');

  const maxSess = Object.values(sessMap).sort((a, b) => b.songs.length - a.songs.length)[0] || null;
  if (maxSess) maxSess.songs = sortSessionSetlistRows(maxSess.songs);

  window._slSummaryCache = {
    allScoped: scoped,
    debutRows: debutSongs.flatMap(k => songMap[k]),
    unsungRows: unsungRowsFlat,
    stapleRows: stapleSongs.flatMap(k => songMap[k]),
    rareRows: rareSongs.flatMap(k => songMap[k]),
    maxSess
  };

  let stapleBarHtml = '';
  if (stapleSongs.length > 0 && rareSongs.length > 0) {
    stapleBarHtml = `<div style="width:${staplePct}%;" class="h-full rounded-[2px] st-meter-on-bar"></div><div class="flex-1 h-full rounded-[2px] st-meter-off-bar"></div>`;
  } else if (stapleSongs.length > 0) {
    stapleBarHtml = `<div class="w-full h-full rounded-[2px] st-meter-on-bar"></div>`;
  } else {
    stapleBarHtml = `<div class="w-full h-full rounded-[2px] st-meter-off-bar"></div>`;
  }

  const wrap = document.getElementById('setlistSummaryCardWrap');
  if (wrap) {
    if (!rawScoped.length && !unsungSongCnt) {
      wrap.innerHTML = `<div class="py-10 text-center text-xs text-slate-400">データなし</div>`;
    } else {
      const topGridCols = !isAllSel ? 'grid-cols-3' : 'grid-cols-2';
      const unsungColHtml = !isAllSel
        ? `<div onclick="showUniqueSongsDetailModal('${escapeJsAttr(selLabel)}未歌唱の過去曲（${escapeJsAttr(meta.short)}）', window._slSummaryCache.unsungRows)" class="pl-3 hover:opacity-80 cursor-pointer" title="過去に歌唱履歴があり、${escapeHtml(selLabel)}にまだ1回も歌っていない曲">
            <div class="text-[11px] font-bold text-amber-600 truncate">${escapeHtml(selLabel)}未歌唱</div>
            <div class="mt-1 flex items-baseline justify-between gap-1">
              <div><span class="text-2xl font-bold text-slate-900">${unsungSongCnt}</span><span class="text-xs font-bold text-slate-500 ml-0.5">曲</span></div>
              <span class="text-[10px] font-bold text-amber-600">一覧 ›</span>
            </div>
          </div>`
        : '';

      wrap.innerHTML = `
        <div class="grid ${topGridCols} divide-x divide-purple-200/50 pb-3 sec-divider-b">
          <div onclick="showUniqueSongsDetailModal('${escapeJsAttr(meta.label)} レパートリー一覧', window._slSummaryCache.allScoped)" class="pr-3 hover:opacity-80 cursor-pointer">
            <div class="text-[11px] font-bold text-purple-700">レパートリー数</div>
            <div class="mt-1 flex items-baseline justify-between gap-1">
              <div><span class="text-2xl font-bold text-slate-900">${uniqueSongs.length}</span><span class="text-xs font-bold text-slate-500 ml-0.5">曲</span></div>
              <span class="text-[10px] font-semibold text-slate-400">延べ${totalSongs}曲</span>
            </div>
          </div>
          <div onclick="showUniqueSongsDetailModal('${escapeJsAttr(debutLabel)} 一覧', window._slSummaryCache.debutRows)" class="${!isAllSel ? 'px-3' : 'pl-3'} hover:opacity-80 cursor-pointer">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[11px] font-bold text-emerald-700 truncate">${escapeHtml(debutLabel)}</span>
              <span class="text-[10px] font-mono font-bold text-emerald-700">${debutPct}%</span>
            </div>
            <div class="mt-1 flex items-baseline justify-between gap-1">
              <div><span class="text-2xl font-bold text-slate-900">${debutSongs.length}</span><span class="text-xs font-bold text-slate-500 ml-0.5">曲</span></div>
              <span class="text-[10px] font-bold text-emerald-700">一覧 ›</span>
            </div>
          </div>
          ${unsungColHtml}
        </div>
        <div class="py-3 sec-divider-b">
          <div class="flex items-center justify-between text-[11px] font-bold mb-1.5">
            <button type="button" onclick="showUniqueSongsDetailModal('定番曲(2回〜) 一覧', window._slSummaryCache.stapleRows)" class="inline-flex items-center gap-1.5 text-slate-700 hover:text-purple-700 cursor-pointer"><span class="w-2 h-2 rounded-[1.5px] st-meter-on-bar shrink-0"></span><span>定番曲(2回〜) ${stapleSongs.length}曲 (${staplePct}%)</span></button>
            <button type="button" onclick="showUniqueSongsDetailModal('レア曲(1回) 一覧', window._slSummaryCache.rareRows)" class="inline-flex items-center gap-1.5 text-slate-500 hover:text-purple-700 cursor-pointer"><span class="w-2 h-2 rounded-[1.5px] st-meter-off-dot shrink-0"></span><span>レア曲(1回) ${rareSongs.length}曲 (${rarePct}%)</span></button>
          </div>
          <div class="w-full h-2 flex items-center gap-[2px]">${stapleBarHtml}</div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 text-[11px] py-1">
          <span class="font-bold text-slate-500">1回平均：</span>${avgBadgesHtml || '<span class="text-slate-400">-</span>'}
        </div>
        ${maxSess ? `
          <div onclick="openSlSummaryMaxSession()" class="pt-2.5 sec-divider-t flex items-center justify-between gap-2 hover:opacity-80 cursor-pointer">
            <div class="flex items-center gap-2 min-w-0 text-xs">
              <span class="shrink-0 font-bold text-purple-700">最多回</span>
              <span class="truncate font-bold text-slate-800">${escapeHtml(maxSess.streamTitle)}</span>
            </div>
            <span class="shrink-0 text-xs font-bold text-purple-700">${maxSess.songs.length}曲 ›</span>
          </div>` : ''}
      `;
    }
  }

  const rawSongAllMap = {};
  rawScoped.forEach(r => {
    const key = String(r.title || '').trim();
    if (!key) return;
    if (!rawSongAllMap[key]) rawSongAllMap[key] = [];
    rawSongAllMap[key].push(r);
  });

  const sortedSongs = Object.keys(rawSongAllMap)
    .map(title => ({
      title,
      allRows: rawSongAllMap[title],
      validCount: (songMap[title] || []).length
    }))
    .sort((a, b) => b.validCount - a.validCount || b.allRows.length - a.allRows.length || a.title.localeCompare(b.title, 'ja'));

  const topList = [];
  let rank = 1;
  for (let i = 0; i < sortedSongs.length; i++) {
    if (i > 0 && sortedSongs[i].validCount < sortedSongs[i - 1].validCount) rank = i + 1;
    if (rank > 10) break;
    topList.push({ rank, ...sortedSongs[i] });
  }
  window._slTop10Map = rawSongAllMap;

  const topWrap = document.getElementById('topSungTableWrap');
  if (topWrap) {
    if (!rawScoped.length || !topList.length) {
      topWrap.innerHTML = `<div class="py-10 text-center text-xs text-slate-400">データなし</div>`;
    } else {
      const maxCnt = topList[0].validCount;
      topWrap.innerHTML = `<div class="space-y-1">${topList.map(item => {
        const isZero = item.validCount === 0;
        const pct = (!isZero && maxCnt > 0) ? Math.max(8, Math.round((item.validCount / maxCnt) * 100)) : 0;
        let rankBadgeStyle = 'background-color:#f3e8ff; color:#7e22ce;';
        if (isZero) rankBadgeStyle = 'background-color:#f1f5f9; color:#94a3b8;';
        else if (item.rank === 1) rankBadgeStyle = 'background-color:#eab308; color:#ffffff;';
        else if (item.rank === 2) rankBadgeStyle = 'background-color:#94a3b8; color:#ffffff;';
        else if (item.rank === 3) rankBadgeStyle = 'background-color:#b45309; color:#ffffff;';
        return `<button type="button" onclick="openSongHistoryModal('${escapeJsAttr(item.title)}')" class="w-full flex items-center gap-2 px-2 py-1.5 rounded-[3px] hover:bg-purple-50 text-left cursor-pointer">
          <span class="w-5 h-5 rounded-[3px] inline-flex items-center justify-center text-[11px] font-bold shrink-0" style="${rankBadgeStyle}">${isZero ? '-' : item.rank}</span>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="font-bold ${isZero ? 'text-slate-500' : 'text-slate-800'} truncate">${escapeHtml(item.title)}</span>
              <span class="font-bold ${isZero ? 'text-slate-400' : 'text-purple-700'} shrink-0">${item.validCount}回</span>
            </div>
            <div class="w-full h-1.5 bg-purple-100/70 rounded-full mt-0.5 overflow-hidden"><div style="width:${pct}%; background-color:${typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(meta.color) : meta.color};" class="h-full rounded-full"></div></div>
          </div>
        </button>`;
      }).join('')}</div>`;
    }
  }
}

function openSongHistoryModal(songTitle) {
  const rows = (window._slTop10Map && window._slTop10Map[songTitle]) || [];
  showSetlistDetailModal(`「${songTitle}」 歌唱履歴`, rows);
}

function renderSetlistTypeFilterBar(setlists) {
  const bar = document.getElementById('setlistTypeFilterBar');
  if (!bar) return;
  const pool = (appData.setlist || [])
    .filter(r => !isSetlistRowExcluded(r) && matchesSetlistScope(r, setlistAnalyticsScope) && matchesSetlistChorusFilter(r));
  const counts = {};
  (isAllYearsSelected() ? pool : setlists).forEach(r => {
    const tp = normalizeSetlistType(r.type);
    counts[tp] = (counts[tp] || 0) + 1;
  });
  pool.forEach(r => {
    const tp = normalizeSetlistType(r.type);
    if (!(tp in counts)) counts[tp] = 0;
  });
  const types = Object.keys(counts);
  if (selectedSetlistTypes.size === 0) types.forEach(t => selectedSetlistTypes.add(t));

  bar.innerHTML = types.map(tp => {
    const active = selectedSetlistTypes.has(tp);
    const c = getSetlistTypeColor(tp);
    const dc = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(c) : c;
    const bdr = active ? `border-bottom:2px solid ${dc};` : 'border-bottom:2px solid transparent; opacity:0.5;';
    return `<button type="button" onclick="toggleSetlistTypeFilter('${escapeJsAttr(tp)}')" class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold cursor-pointer hover:opacity-100" style="${bdr}">${renderColoredBadge(tp, c)}<span class="font-mono text-slate-500">(${counts[tp]})</span></button>`;
  }).join('');
}

function toggleSetlistTypeFilter(tp) {
  if (selectedSetlistTypes.has(tp)) {
    if (selectedSetlistTypes.size > 1) selectedSetlistTypes.delete(tp);
  } else {
    selectedSetlistTypes.add(tp);
  }
  renderSetlistTypeFilterBar(
    filterBySelectedYear(appData.setlist)
      .filter(r => matchesSetlistScope(r, setlistAnalyticsScope) && matchesSetlistChorusFilter(r))
  );
  filterSetlistDisplay();
  renderSetlistLogsTable();
}

function filterSetlistDisplay() {
  syncSetlistSortSelectOptions();
  const q = (document.getElementById('setlistSearchInput')?.value || '').trim().toLowerCase();
  const grid = document.getElementById('setlistCardsGrid');
  const badge = document.getElementById('setlistCountBadge');
  if (!grid) return;

  grid.className = 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-0 sec-divider-t max-h-80 overflow-y-auto custom-scroll pr-1';

  const allScopedByType = (appData.setlist || [])
    .filter(r => matchesSetlistScopeRaw(r, setlistAnalyticsScope) && matchesSetlistChorusFilter(r))
    .filter(r => selectedSetlistTypes.size === 0 || selectedSetlistTypes.has(normalizeSetlistType(r.type)));
  const allValidScopedByType = allScopedByType.filter(r => !isSetlistRowExcluded(r));

  const sortSongEntries = (entries) => {
    return entries.sort((a, b) => {
      if (setlistSortCriterion === 'year_count_desc') return b.rows.length - a.rows.length || b.latest.sortKey.localeCompare(a.latest.sortKey) || a.title.localeCompare(b.title, 'ja');
      if (setlistSortCriterion === 'year_count_asc') return a.rows.length - b.rows.length || b.latest.sortKey.localeCompare(a.latest.sortKey) || a.title.localeCompare(b.title, 'ja');
      if (setlistSortCriterion === 'total_count_desc') return b.totalRows.length - a.totalRows.length || b.latest.sortKey.localeCompare(a.latest.sortKey) || a.title.localeCompare(b.title, 'ja');
      if (setlistSortCriterion === 'total_count_asc') return a.totalRows.length - b.totalRows.length || b.latest.sortKey.localeCompare(a.latest.sortKey) || a.title.localeCompare(b.title, 'ja');
      if (setlistSortCriterion === 'last_date_desc') return b.latest.sortKey.localeCompare(a.latest.sortKey) || b.totalRows.length - a.totalRows.length || a.title.localeCompare(b.title, 'ja');
      if (setlistSortCriterion === 'last_date_asc') return a.latest.sortKey.localeCompare(b.latest.sortKey) || b.totalRows.length - a.totalRows.length || a.title.localeCompare(b.title, 'ja');
      return b.rows.length - a.rows.length || a.title.localeCompare(b.title, 'ja');
    });
  };

  const buildTypeSummaryInline = (rows, songTitle = '') => {
    const typeCounts = {};
    rows.forEach(r => { const tp = normalizeSetlistType(r.type); typeCounts[tp] = (typeCounts[tp] || 0) + 1; });
    const parts = Object.entries(typeCounts)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
      .map(([tp, cnt]) => `${renderColoredBadge(tp, getSetlistTypeColor(tp))}<span class="text-[10px] font-mono text-slate-400 ml-0.5">${cnt}</span>`);
    if (songTitle && typeof getLinkedReleasesForSongTitle === 'function') {
      const rels = getLinkedReleasesForSongTitle(songTitle);
      if (rels.length > 0) {
        const firstRel = rels[0].release;
        parts.push(`<button type="button" onclick="event.stopPropagation(); openSingleReleaseModal('${escapeJsAttr(firstRel._uid)}')" class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-700 border border-fuchsia-200/80 text-[9.5px] font-bold cursor-pointer" title="収録リリース：${escapeHtml(cleanSingleLineField(firstRel.title))}">Release</button>`);
      }
    }
    return parts.join('<span class="mx-1 text-slate-300">·</span>');
  };

  if (setlistDisplayMode === 'unsung') {
    if (isAllYearsSelected()) {
      if (badge) badge.textContent = '0曲';
      grid.innerHTML = '<div class="col-span-full py-8 text-center text-xs text-slate-400">右上の対象年選択で年を選ぶと、過去に歌った曲のうち選択年に未歌唱の曲を表示します</div>';
      return;
    }
    const selYs = getSelectedYearsList();
    const selSet = new Set(selYs);
    const maxSelY = Math.max(...selYs);
    const selLbl = formatSelectedYearsLabel(true);
    const sungInYear = new Set(allValidScopedByType.filter(r => selSet.has(r.year)).map(r => String(r.title || '').trim()));
    const pastMap = {};
    allValidScopedByType.filter(r => r.year < maxSelY && !selSet.has(r.year)).forEach(r => {
      const k = String(r.title || '').trim();
      if (!k || sungInYear.has(k)) return;
      if (!pastMap[k]) pastMap[k] = [];
      pastMap[k].push(r);
    });

    const entries = Object.entries(pastMap)
      .filter(([title, rows]) => !q || `${title} ${rows.map(x => `${x.streamTitle} ${x.collab || ''}`).join(' ')}`.toLowerCase().includes(q))
      .map(([title, pastRows]) => ({
        title,
        rows: pastRows,
        totalRows: pastRows,
        latest: pastRows.slice().sort((a, b) => b.sortKey.localeCompare(a.sortKey))[0]
      }));

    sortSongEntries(entries);
    if (badge) badge.textContent = `未歌唱 ${entries.length}曲`;
    window._slUniqueMap = pastMap;
    window._slUniqueEntries = entries;

    grid.innerHTML = entries.length ? entries.map(({ title, totalRows, latest }, idx) => {
      return `<div onclick="openSetlistUniqueCardByIdx(${idx}, true)" class="py-2 px-1 sec-divider-b hover:bg-purple-50/40 cursor-pointer flex flex-col justify-between gap-1">
        <div class="flex items-baseline justify-between gap-2">
          <span class="text-xs font-bold text-slate-800 truncate" title="${escapeHtml(title)}">${escapeHtml(title)}</span>
          <span class="text-[11px] font-mono font-bold text-amber-600 shrink-0">×${totalRows.length}</span>
        </div>
        <div class="flex items-center justify-between gap-2 text-[10px]">
          <div class="flex items-center flex-wrap">${buildTypeSummaryInline(totalRows, title)}</div>
          <span class="font-mono text-slate-400 shrink-0">${escapeHtml(latest.dateStr)}</span>
        </div>
      </div>`;
    }).join('') : `<div class="col-span-full py-8 text-center text-xs text-slate-400">${escapeHtml(selLbl)}に未歌唱の過去曲はありません</div>`;
    return;
  }

  const filteredYearAll = filterBySelectedYear(allScopedByType)
    .filter(r => !q || `${r.title} ${r.streamTitle} ${r.type} ${r.collab || ''} ${r.note || ''} ${r.isOneChorus ? 'ワンコーラス' : ''}`.toLowerCase().includes(q));
  const filteredValid = filteredYearAll.filter(r => !isSetlistRowExcluded(r));

  if (setlistDisplayMode === 'unique') {
    const map = {};
    filteredValid.forEach(r => {
      const k = String(r.title || '').trim();
      if (!k) return;
      if (!map[k]) map[k] = [];
      map[k].push(r);
    });
    const entries = Object.entries(map).map(([title, rows]) => ({
      title,
      rows,
      totalRows: rows,
      latest: rows.slice().sort((a, b) => b.sortKey.localeCompare(a.sortKey))[0]
    }));

    sortSongEntries(entries);
    if (badge) badge.textContent = `${entries.length}曲 (延べ${filteredValid.length}曲)`;
    window._slUniqueMap = map;
    window._slUniqueEntries = entries;

    grid.innerHTML = entries.length ? entries.map(({ title, rows, latest }, idx) => {
      return `<div onclick="openSetlistUniqueCardByIdx(${idx}, false)" class="py-2 px-1 sec-divider-b hover:bg-purple-50/40 cursor-pointer flex flex-col justify-between gap-1">
        <div class="flex items-baseline justify-between gap-2">
          <span class="text-xs font-bold text-slate-800 truncate" title="${escapeHtml(title)}">${escapeHtml(title)}</span>
          <span class="text-[11px] font-mono font-bold text-purple-700 shrink-0">×${rows.length}</span>
        </div>
        <div class="flex items-center justify-between gap-2 text-[10px]">
          <div class="flex items-center flex-wrap">${buildTypeSummaryInline(rows, title)}</div>
          <span class="font-mono text-slate-400 shrink-0">${escapeHtml(latest.dateStr)}</span>
        </div>
      </div>`;
    }).join('') : '<div class="col-span-full py-8 text-center text-xs text-slate-400">該当する曲がありません</div>';
    return;
  }

  const orderDir = setlistSortCriterion === 'date_asc' ? 'asc' : 'desc';
  const sorted = filteredYearAll.slice().sort((a, b) => compareSetlistRowsByDateAndOrder(a, b, orderDir));
  if (badge) badge.textContent = `${filteredValid.length}曲`;
  grid.innerHTML = sorted.length ? sorted.map(r => {
    const excluded = isSetlistRowExcluded(r);
    return `<div class="py-2 px-1 sec-divider-b flex flex-col justify-between gap-1 ${excluded ? 'opacity-60' : ''}">
      <div class="flex items-baseline justify-between gap-1.5">
        <span class="text-xs truncate">${renderExcludedTitleHtml(r.title, excluded, '回数除外')}</span>
        ${hasValidTrackOrder(r) ? `<span class="font-mono text-[10px] font-bold text-purple-600 shrink-0">${escapeHtml(formatTrackOrderBadge(r))}</span>` : ''}
      </div>
      <div class="flex items-center justify-between gap-2 text-[10px]">
        ${renderColoredBadge(normalizeSetlistType(r.type), getSetlistTypeColor(r.type))}
        <span class="font-mono text-slate-400 shrink-0">${escapeHtml(r.dateStr)}</span>
      </div>
      <div class="text-[10px] text-slate-500 truncate">${escapeHtml(r.streamTitle)}</div>
    </div>`;
  }).join('') : '<div class="col-span-full py-8 text-center text-xs text-slate-400">該当する曲がありません</div>';
}

function setSetlistLogMonthFilter(m) {
  setlistLogMonthFilter = m;
  renderSetlistLogsTable();
}

function renderSetlistLogMonthPills(sessions) {
  const wrap = document.getElementById('setlistLogMonthPills');
  if (!wrap) return;
  const counts = {};
  (sessions || []).forEach(s => {
    if (s.month >= 1 && s.month <= 12) counts[s.month] = (counts[s.month] || 0) + 1;
  });
  wrap.innerHTML = buildFlatMonthPillsHtml(counts, (sessions || []).length, setlistLogMonthFilter, 'setSetlistLogMonthFilter', false);
}

function updateSetlistLogNoOrderBtn() {
  const btn = document.getElementById('setlistLogNoOrderBtn');
  if (!btn) return;
  if (setlistLogNoOrderOnly) {
    btn.className = 'px-2.5 py-1 rounded-[3px] bg-purple-700 text-white border border-purple-700 text-[11px] font-bold cursor-pointer whitespace-nowrap';
  } else {
    btn.className = 'px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white text-[11px] font-bold text-slate-600 hover:bg-purple-50 cursor-pointer whitespace-nowrap';
  }
}

function toggleSetlistLogNoOrderOnly() {
  setlistLogNoOrderOnly = !setlistLogNoOrderOnly;
  updateSetlistLogNoOrderBtn();
  renderSetlistLogsTable();
}

function renderSetlistLogsTable() {
  updateSetlistLogNoOrderBtn();
  const validRows = filterBySelectedYear(appData.setlist)
    .filter(r => matchesSetlistScope(r, setlistAnalyticsScope) && matchesSetlistChorusFilter(r))
    .filter(r => selectedSetlistTypes.size === 0 || selectedSetlistTypes.has(normalizeSetlistType(r.type)));

  const sessMap = {};
  validRows.forEach(r => {
    const tp = normalizeSetlistType(r.type);
    const cleanSt = cleanSingleLineField(r.streamTitle) || '(無題)';
    const key = `${r.dateStr}_${cleanSt}_${tp}`;
    if (!sessMap[key]) {
      sessMap[key] = {
        key,
        dateStr: r.dateStr,
        sortKey: r.sortKey,
        month: r.month,
        streamTitle: cleanSt,
        type: tp,
        songs: []
      };
    }
    sessMap[key].songs.push(r);
  });
  const allSessions = Object.values(sessMap);
  renderSetlistLogMonthPills(allSessions);

  const q = (document.getElementById('setlistLogSearchInput')?.value || '').trim().toLowerCase();

  const filtered = allSessions
    .filter(s => !setlistLogNoOrderOnly || !s.songs.every(hasValidTrackOrder))
    .filter(s => setlistLogMonthFilter === 'all' || String(s.month) === String(setlistLogMonthFilter))
    .filter(s => !q || `${s.streamTitle} ${s.type} ${s.songs.map(x => `${x.title} ${x.collab || ''}`).join(' ')}`.toLowerCase().includes(q))
    .sort((a, b) => sortOrders.setlistLog === 'desc'
      ? b.sortKey.localeCompare(a.sortKey)
      : a.sortKey.localeCompare(b.sortKey));

  window._setlistLogSessionsList = filtered;

  const tbody = document.getElementById('setlistLogsTableBody');
  if (!tbody) return;
  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="py-6 text-center text-slate-400">該当するセットリストログがありません</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map((s, idx) => {
    const cleanTitle = cleanSingleLineField(s.streamTitle);
    return `<tr onclick="openSetlistLogSessionByIdx(${idx})" class="hover:bg-purple-50/50 transition cursor-pointer" title="クリックで歌唱曲一覧を表示">
      <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(s.dateStr)}</td>
      <td class="py-1.5 px-2 font-bold text-slate-800 log-title-cell"><div class="log-title-clamp" title="${escapeHtml(cleanTitle)}">${escapeHtml(cleanTitle)}</div></td>
      <td class="py-1.5 px-2 whitespace-nowrap">${renderColoredBadge(s.type, getSetlistTypeColor(s.type))}</td>
      <td class="py-1.5 px-2 font-mono text-right whitespace-nowrap font-bold text-purple-700">${s.songs.length}曲 ›</td>
    </tr>`;
  }).join('');
}

function openSlSummaryMaxSession() {
  const maxSess = window._slSummaryCache && window._slSummaryCache.maxSess;
  if (!maxSess) return;
  showSetlistDetailModal(`最多回：${cleanSingleLineField(maxSess.streamTitle)}`, maxSess.songs);
}

function openSetlistUniqueCardByIdx(idx, isUnsung = false) {
  const entry = window._slUniqueEntries && window._slUniqueEntries[idx];
  if (!entry) return;
  const rows = isUnsung ? entry.totalRows : entry.rows;
  const suffix = isUnsung ? '過去歌唱履歴' : '歌唱履歴';
  showSetlistDetailModal(`「${entry.title}」${suffix}`, rows);
}

function openSetlistLogSessionByIdx(idx) {
  const sess = window._setlistLogSessionsList && window._setlistLogSessionsList[idx];
  if (!sess) return;
  showSetlistDetailModal(`${sess.dateStr} ${cleanSingleLineField(sess.streamTitle)}`, sortSessionSetlistRows(sess.songs));
}
