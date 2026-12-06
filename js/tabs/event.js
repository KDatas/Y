// =========================================================================
// 10. TAB 2: 🎪 イベント
// =========================================================================
function renderEventSection() {
  if (typeof autoCalFetchHolidays === "function") autoCalFetchHolidays(selectedYear !== "all" ? Number(selectedYear) : null);
  const events = filterBySelectedYear(appData.events);
  const realEvs = events.filter(e => (e.channel || classifyEventChannel(e.title, e.type)) === 'リアル');
  const netEvs = events.filter(e => (e.channel || classifyEventChannel(e.title, e.type)) !== 'リアル');
  const tot = events.length;

  document.getElementById('evKpiTotal').textContent = tot;
  document.getElementById('badgeEventCount').textContent = `${tot}回`;

  const refEl = document.getElementById('evChannelRef');
  if (refEl) {
    const realPct = tot ? Math.round((realEvs.length / tot) * 100) : 0;
    const netPct = tot ? Math.round((netEvs.length / tot) * 100) : 0;
    refEl.textContent = `参考：リアル ${realEvs.length}回 (${realPct}%) / オンライン ${netEvs.length}回 (${netPct}%)`;
  }

  const typeMap = {};
  events.forEach(e => { const t = e.type || 'その他'; typeMap[t] = (typeMap[t] || 0) + 1; });
  const typeEntries = Object.entries(typeMap).sort((a, b) => b[1] - a[1]);

  const badgesEl = document.getElementById('evTypeSummaryBadges');
  if (badgesEl) {
    badgesEl.innerHTML = typeEntries.length
      ? typeEntries.map(([tp, cnt]) => {
          const c = getEventTypeColor(tp);
          const pct = tot ? Math.round((cnt / tot) * 100) : 0;
          return `<button onclick="openEventTypeModal('${escapeHtml(tp).replace(/'/g, "\\'")}')" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition hover:opacity-80 cursor-pointer" style="background-color:${c}18; color:${c}; border:1px solid ${c}44;">
            <span>${escapeHtml(tp)}</span>
            <span class="font-black">${cnt}回</span>
            <span class="text-[10px] opacity-75">(${pct}%)</span>
          </button>`;
        }).join('')
      : '<span class="text-xs text-slate-400">データなし</span>';
  }

  createChart('eventType', 'chartEventType', {
    type: 'doughnut',
    data: {
      labels: typeEntries.length ? typeEntries.map(x => x[0]) : ['データなし'],
      datasets: [{
        data: typeEntries.length ? typeEntries.map(x => x[1]) : [1],
        backgroundColor: typeEntries.length ? typeEntries.map(x => getEventTypeColor(x[0])) : ['#e2e8f0'],
        borderWidth: 1
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '62%',
      onClick: (evt, elems) => {
        if (!elems.length || !typeEntries.length) return;
        const tp = typeEntries[elems[0].index][0];
        showEventDetailModal(`🏷️ イベント種別「${tp}」一覧`, events.filter(e => (e.type || 'その他') === tp));
      },
      plugins: {
        centerText: { label: '合計', unit: '回' },
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } }
      }
    }
  });

  const months = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);
  const activeTypes = typeEntries.length ? typeEntries.map(x => x[0]) : ['ライブ'];
  const evMonthlyDS = activeTypes.map(tp => ({
    label: tp,
    data: Array.from({ length: 12 }, (_, mi) => events.filter(e => (e.type || 'その他') === tp && e.month === mi + 1).length),
    backgroundColor: getEventTypeColor(tp),
    borderRadius: 3
  }));
  createChart('eventMonthly', 'chartEventMonthly', {
    type: 'bar',
    data: { labels: months, datasets: evMonthlyDS },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const m = elems[0].index + 1;
        const monthList = events.filter(e => e.month === m);
        const groups = evMonthlyDS
          .map((ds, idx) => ({ ds, idx }))
          .filter(({ idx }) => !chart || chart.isDatasetVisible(idx))
          .map(({ ds }) => ({
            label: ds.label,
            color: ds.backgroundColor,
            items: monthList.filter(e => (e.type || 'その他') === ds.label)
          }))
          .filter(g => g.items.length > 0);
        const matched = groups.flatMap(g => g.items);
        const clickedLabel = (evMonthlyDS[elems[0].datasetIndex] && evMonthlyDS[elems[0].datasetIndex].label) || '';
        showEventDetailModal(`📅 ${m}月 イベント一覧（種別別）`, matched, { groups, focusLabel: clickedLabel });
      },
      plugins: {
        barTotal: { enabled: true, unit: '回', summaryElId: 'badgeEventCount' },
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } }
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 } }, grid: { color: '#f1f5f9' } }
      }
    }
  });

  renderEventTrendSummary(events);
  renderEventTable();
}

function openEventTypeModal(tp) {
  const events = filterBySelectedYear(appData.events);
  showEventDetailModal(`🏷️ イベント種別「${tp}」一覧`, events.filter(e => (e.type || 'その他') === tp));
}

function setEventLogTypeFilter(tp) {
  eventLogTypeFilter = tp;
  renderEventTable();
}

function renderEventLogTypePills(yearEvents) {
  const wrap = document.getElementById('eventLogTypePills');
  if (!wrap) return;
  const counts = {};
  yearEvents.forEach(e => {
    const tp = e.type || 'その他';
    counts[tp] = (counts[tp] || 0) + 1;
  });
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (eventLogTypeFilter !== 'all' && !counts[eventLogTypeFilter]) {
    eventLogTypeFilter = 'all';
  }

  const allActive = eventLogTypeFilter === 'all';
  const allCls = allActive
    ? 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-700 text-white shadow-sm transition cursor-pointer'
    : 'px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-800 hover:bg-purple-100 transition cursor-pointer';

  let html = `<button type="button" onclick="setEventLogTypeFilter('all')" class="${allCls}">すべて (${yearEvents.length})</button>`;
  entries.forEach(([tp, cnt]) => {
    const active = eventLogTypeFilter === tp;
    const c = getEventTypeColor(tp);
    const style = active
      ? `background-color:${c}; color:#fff; border:1px solid ${c};`
      : `background-color:${c}15; color:${c}; border:1px solid ${c}44;`;
    const safeTp = escapeHtml(tp).replace(/'/g, "\'");
    html += `<button type="button" onclick="setEventLogTypeFilter('${safeTp}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer hover:opacity-85" style="${style}">${escapeHtml(tp)} (${cnt})</button>`;
  });
  wrap.innerHTML = html;
}

function getEventLinkedSetlistByDate(dateStr, eventObj = null) {
  if (!dateStr) return [];
  if (eventObj && isTokutenkaiEvent(eventObj)) return [];
  return (appData.setlist || []).filter(r => {
    if (isSetlistRowExcluded(r) || r.dateStr !== dateStr) return false;
    const tp = normalizeSetlistType(r.type);
    // 歌枠・カラオケ等の配信セトリがイベントに誤紐づけされないよう除外
    if (/歌枠|カラオケ|弾き語り/i.test(tp)) return false;
    return true;
  });
}

function openEventSetlistModal(dateStr, eventTitle) {
  const songs = getEventLinkedSetlistByDate(dateStr);
  const grouped = {};
  songs.forEach(r => {
    const stTitle = (r.streamTitle || eventTitle || 'Setlist').trim();
    if (!grouped[stTitle]) grouped[stTitle] = [];
    grouped[stTitle].push(r);
  });

  const sections = Object.entries(grouped).sort((a, b) => a[0].localeCompare(b[0], 'ja', { numeric: true }));
  const html = sections.length
    ? `<div class="space-y-3">
        ${sections.map(([stTitle, rows]) => `
          <div class="rounded-xl p-2.5 bg-slate-50/80 border border-slate-100">
            <div class="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-slate-100">
              <span class="text-xs font-black text-purple-700 truncate">🎤 ${escapeHtml(stTitle)}</span>
              <span class="px-2 py-0.5 rounded-full bg-purple-100/70 text-purple-700 text-[10px] font-bold shrink-0">${rows.length}曲</span>
            </div>
            <div class="overflow-x-auto custom-scroll bg-white rounded-lg border border-slate-100">
              <div class="divide-y divide-slate-100">
                ${rows.map(r => `
                  <div class="flex items-center justify-between gap-3 px-2.5 py-1.5 text-[11px] hover:bg-purple-50/40">
                    <span class="font-bold text-slate-800 detail-title-clamp min-w-0 flex-1" title="${escapeHtml(String(r.title || '').replace(/\r?\n+/g, ' '))}">${escapeHtml(String(r.title || '').replace(/\r?\n+/g, ' '))}</span>
                    ${renderColoredBadge(normalizeSetlistType(r.type), getSetlistTypeColor(r.type))}
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        `).join('')}
      </div>`
    : '<div class="py-8 text-center text-slate-400">該当するSetlistデータがありません</div>';

  openDetailModal(`🎤 ${dateStr} ${eventTitle} Setlist`, `${songs.length}曲（${sections.length}部構成）`, html);
}

function openEventDowModal(dowIdx, dowLabel) {
  const list = (window._eventDowGroupsCache && window._eventDowGroupsCache[dowIdx]) || [];
  showEventDetailModal(`🗓️ ${dowLabel}曜日 開催イベント一覧`, list);
}

function renderEventTrendSummary(events) {
  const wrap = document.getElementById('eventTrendSummaryWrap');
  if (!wrap) return;
  if (!events.length) {
    wrap.innerHTML = '';
    return;
  }

  // 1. 曜日別傾向（クリックで詳細表示）
  const dows = ['月', '火', '水', '木', '金', '土', '日'];
  const dowIdxOrder = [1, 2, 3, 4, 5, 6, 0];
  const dowGroups = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  let weekendCnt = 0;
  events.forEach(e => {
    const d = new Date(e.year, e.month - 1, e.day).getDay();
    dowGroups[d].push(e);
    if (d === 0 || d === 6) weekendCnt += 1;
  });
  window._eventDowGroupsCache = dowGroups;
  const weekendPct = Math.round((weekendCnt / events.length) * 100);
  const maxDowCnt = Math.max(1, ...Object.values(dowGroups).map(a => a.length));

  // 2. 最多開催月（同率複数対応）＆ イベントがなかった月
  const monthGroups = {};
  events.forEach(e => {
    const k = `${e.year}年${e.month}月`;
    if (!monthGroups[k]) monthGroups[k] = [];
    monthGroups[k].push(e);
  });
  const monthEntries = Object.entries(monthGroups).sort((a, b) => b[1].length - a[1].length || b[0].localeCompare(a[0]));
  const maxMonthCnt = monthEntries.length ? monthEntries[0][1].length : 0;
  const topMonthEntries = monthEntries.filter(x => x[1].length === maxMonthCnt);
  const topMonthAllEvents = topMonthEntries.flatMap(x => x[1]);
  const topMonthLabel = topMonthEntries.length === 1
    ? topMonthEntries[0][0]
    : `${topMonthEntries[0][0]} ほか計${topMonthEntries.length}か月`;
  window._eventTopMonthCache = { label: topMonthLabel, list: topMonthAllEvents };

  // 対象期間の「開催あり月」vs「開催なし月」
  let activeMonthsCnt = 0;
  let zeroMonthLabels = [];
  let totalTargetMonths = 12;
  if (selectedYear !== 'all') {
    const y = Number(selectedYear);
    const activeMSet = new Set(events.map(e => e.month));
    const maxM = Math.max(12, ...Array.from(activeMSet));
    totalTargetMonths = 12;
    for (let m = 1; m <= 12; m++) {
      if (activeMSet.has(m)) activeMonthsCnt += 1;
      else zeroMonthLabels.push(`${m}月`);
    }
  } else {
    const yearsSet = new Set(events.map(e => e.year));
    const minY = Math.min(...yearsSet);
    const maxY = Math.max(...yearsSet);
    const activeYmSet = new Set(events.map(e => `${e.year}-${e.month}`));
    totalTargetMonths = 0;
    for (let y = minY; y <= maxY; y++) {
      for (let m = 1; m <= 12; m++) {
        totalTargetMonths += 1;
        if (activeYmSet.has(`${y}-${m}`)) activeMonthsCnt += 1;
        else zeroMonthLabels.push(`${y}/${m}月`);
      }
    }
  }
  const zeroMonthsCnt = totalTargetMonths - activeMonthsCnt;
  const activeMonthPct = totalTargetMonths > 0 ? Math.round((activeMonthsCnt / totalTargetMonths) * 100) : 0;
  const zeroMonthSub = zeroMonthsCnt === 0
    ? '毎月開催！'
    : (zeroMonthLabels.length <= 4 ? zeroMonthLabels.join('・') : `${zeroMonthLabels.slice(0, 3).join('・')} ほか`);

  // 平均開催間隔
  let avgIntervalStr = '-';
  if (events.length >= 2) {
    const times = events.map(e => Date.UTC(e.year, e.month - 1, e.day)).sort((a, b) => a - b);
    let sumDays = 0;
    for (let i = 1; i < times.length; i++) sumDays += (times[i] - times[i - 1]) / 86400000;
    avgIntervalStr = (sumDays / (times.length - 1)).toFixed(1);
  }

  wrap.innerHTML = `
    <div class="md:col-span-7 bg-white rounded-2xl p-3 card-shadow border border-purple-100/80">
      <div class="flex items-center justify-between mb-2">
        <span class="text-xs font-black text-slate-800">🗓️ 開催曜日別の傾向</span>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-pink-50 text-pink-700">土日 ${weekendCnt}回 (${weekendPct}%) / 平日 ${events.length - weekendCnt}回</span>
      </div>
      <div class="grid grid-cols-7 gap-1.5 text-center">
        ${dowIdxOrder.map((dIdx, i) => {
          const cnt = dowGroups[dIdx].length;
          const pct = Math.round((cnt / maxDowCnt) * 100);
          const lblCls = dIdx === 6 ? 'text-sky-600' : (dIdx === 0 ? 'text-rose-600' : 'text-slate-600');
          const barCol = dIdx === 6 ? '#0ea5e9' : (dIdx === 0 ? '#ec4899' : '#9333ea');
          return `<button type="button" onclick="openEventDowModal(${dIdx}, '${dows[i]}')" class="rounded-lg p-1.5 bg-slate-50/80 hover:bg-purple-50 border border-slate-100 hover:border-purple-300 transition cursor-pointer">
            <div class="text-[10px] font-black ${lblCls}">${dows[i]}</div>
            <div class="text-xs font-black text-slate-800 mt-0.5">${cnt}</div>
            <div class="w-full h-1 bg-purple-100/70 rounded-full mt-1 overflow-hidden">
              <div style="width:${cnt > 0 ? Math.max(15, pct) : 0}%; background-color:${barCol};" class="h-full rounded-full"></div>
            </div>
          </button>`;
        }).join('')}
      </div>
    </div>

    <div class="md:col-span-5 bg-white rounded-2xl p-3 card-shadow border border-purple-100/80 flex flex-col justify-between gap-2">
      <div class="grid grid-cols-2 gap-2">
        <div onclick="showEventDetailModal('🔥 最多開催月：${escapeHtml(topMonthLabel)}', window._eventTopMonthCache.list, { groupByMonth: true })" class="rounded-xl p-2 bg-pink-50 border border-pink-100 hover:border-purple-300 transition cursor-pointer">
          <div class="flex items-center justify-between text-[10px] font-bold text-pink-700">
            <span>🔥 最多開催月</span><span>${maxMonthCnt}回 ›</span>
          </div>
          <div class="mt-0.5 text-xs sm:text-sm font-black text-slate-900 truncate" title="${escapeHtml(topMonthEntries.map(x => x[0]).join(' / '))}">${escapeHtml(topMonthLabel)}</div>
        </div>
        <div class="rounded-xl p-2 bg-slate-50/90 border border-slate-100">
          <div class="flex items-center justify-between text-[10px] font-bold text-slate-500">
            <span>🌙 開催なし月</span><span class="font-mono font-black text-slate-700">${zeroMonthsCnt}か月</span>
          </div>
          <div class="mt-0.5 text-[11px] font-bold text-slate-600 truncate" title="${escapeHtml(zeroMonthLabels.join('・'))}">${escapeHtml(zeroMonthSub)}</div>
        </div>
      </div>

      <div class="rounded-xl px-2.5 py-1.5 bg-purple-50/60 border border-purple-100 space-y-1">
        <div class="flex items-center justify-between text-[10px] font-bold">
          <span class="text-purple-700">開催あり ${activeMonthsCnt}か月 (${activeMonthPct}%) / なし ${zeroMonthsCnt}か月</span>
          <span class="font-mono text-slate-500">平均間隔 ${avgIntervalStr}日</span>
        </div>
        <div class="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden flex">
          <div style="width:${activeMonthPct}%;" class="bg-purple-600 h-full"></div>
        </div>
      </div>
    </div>
  `;
}

function renderEventTable() {
  const yearEvents = filterBySelectedYear(appData.events);
  renderEventLogTypePills(yearEvents);

  const q = (document.getElementById('eventSearchInput')?.value || '').trim().toLowerCase();
  const events = yearEvents
    .filter(e => eventLogTypeFilter === 'all' || (e.type || 'その他') === eventLogTypeFilter)
    .filter(e => !q || `${e.title} ${e.type} ${e.dateStr}`.toLowerCase().includes(q))
    .sort((a, b) =>
      sortOrders.event === 'desc' ? b.sortKey.localeCompare(a.sortKey) : a.sortKey.localeCompare(b.sortKey)
    );
  const tbody = document.getElementById('eventTableBody');
  if (!tbody) return;
  if (!events.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400">該当するイベントデータがありません</td></tr>';
    return;
  }
  tbody.innerHTML = events.map(e => {
    const ch = e.channel || classifyEventChannel(e.title, e.type);
    const linkedSongs = getEventLinkedSetlistByDate(e.dateStr, e);
    const safeDate = escapeHtml(e.dateStr).replace(/'/g, "\'");
    const safeTitle = escapeHtml(e.title).replace(/'/g, "\'");
    const setlistCellHtml = linkedSongs.length
      ? `<button type="button" onclick="openEventSetlistModal('${safeDate}', '${safeTitle}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-50 text-pink-700 border border-pink-100 hover:bg-purple-100 transition cursor-pointer whitespace-nowrap" title="クリックで当日のSetlistを表示">🎤 Setlist (${linkedSongs.length}) ›</button>`
      : `<span class="text-[10px] text-slate-300">-</span>`;
    return `<tr onclick="openSingleEventModal('${e._uid}')" class="hover:bg-purple-50/40 cursor-pointer transition" title="クリックでイベント詳細を表示">
      <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(e.dateStr)}</td>
      <td class="py-1.5 px-2.5 font-bold text-slate-800 log-title-cell"><div class="log-title-clamp" title="${escapeHtml(String(e.title || '').replace(/\r?\n+/g, ' ').trim())}">${escapeHtml(String(e.title || '').replace(/\r?\n+/g, ' ').trim())}</div></td>
      <td class="py-1.5 px-2.5">${renderColoredBadge(e.type || 'その他', getEventTypeColor(e.type))}</td>
      <td class="py-1.5 px-2.5 whitespace-nowrap" onclick="event.stopPropagation()">${setlistCellHtml}</td>
      <td class="py-1.5 px-2.5 text-[11px] text-slate-400 whitespace-nowrap">${escapeHtml(ch)}</td>
      <td class="py-1.5 px-2 text-center"><button onclick="event.stopPropagation(); openEditModal('event','${e._uid}')" class="text-slate-400 hover:text-purple-700 cursor-pointer" title="編集">✏️</button></td>
    </tr>`;
  }).join('');
}

function openSingleEventModal(uid) {
  const e = (appData.events || []).find(x => x._uid === uid);
  if (!e) return;
  showEventDetailModal(`⭐ ${e.dateStr} イベント詳細`, [e]);
}
