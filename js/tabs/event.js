// =========================================================================
// 10. TAB 2: イベント
// =========================================================================
function renderEventSection() {
  if (typeof autoCalFetchHolidays === "function") {
    if (isAllYearsSelected()) autoCalFetchHolidays(null);
    else getSelectedYearsList().forEach(y => autoCalFetchHolidays(y));
  }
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
          const safeJs = escapeJsAttr(tp);
          return `<button type="button" onclick="openEventTypeModal('${safeJs}')" class="inline-flex items-center gap-1.5 px-1.5 py-0.5 hover:underline cursor-pointer">${renderColoredBadge(tp, getEventTypeColor(tp))}<span class="text-xs font-bold font-mono text-slate-700">${cnt}回</span></button>`;
        }).join('<span class="text-slate-300">/</span>')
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
        showEventDetailModal(`イベント種別「${tp}」一覧`, events.filter(e => (e.type || 'その他') === tp));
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
    borderRadius: 0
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
        showEventDetailModal(`${m}月 イベント一覧（種別別）`, matched, { groups, focusLabel: clickedLabel });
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
  showEventDetailModal(`イベント種別「${tp}」一覧`, events.filter(e => (e.type || 'その他') === tp));
}

function setEventLogTypeFilter(tp) {
  eventLogTypeFilter = tp;
  renderEventTable();
}

function renderEventLogTypePills(yearEvents) {
  const wrap = document.getElementById('eventLogTypePills');
  if (!wrap) return;
  const counts = {};
  (yearEvents || []).forEach(e => {
    const tp = e.type || 'その他';
    counts[tp] = (counts[tp] || 0) + 1;
  });
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (eventLogTypeFilter !== 'all' && !counts[eventLogTypeFilter]) eventLogTypeFilter = 'all';

  const allActive = eventLogTypeFilter === 'all';
  let html = `<button type="button" onclick="setEventLogTypeFilter('all')" class="px-2 py-1 text-[11px] font-bold border-b-2 ${allActive ? 'text-purple-700 border-purple-600' : 'text-slate-600 border-transparent hover:text-purple-700'} cursor-pointer">すべて (${(yearEvents || []).length})</button>`;
  entries.forEach(([tp, cnt]) => {
    const active = eventLogTypeFilter === tp;
    const c = getEventTypeColor(tp);
    const dc = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(c) : c;
    const safeTp = escapeJsAttr(tp);
    const bdr = active ? `border-bottom:2px solid ${dc};` : 'border-bottom:2px solid transparent; opacity:0.75;';
    html += `<button type="button" onclick="setEventLogTypeFilter('${safeTp}')" class="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold hover:opacity-100 cursor-pointer" style="${bdr}">${renderColoredBadge(tp, c)}<span class="font-mono text-slate-500">(${cnt})</span></button>`;
  });
  wrap.innerHTML = html;
}

function getEventLinkedSetlistByDate(dateStr, eventObj = null) {
  if (!dateStr) return [];
  if (eventObj && isTokutenkaiEvent(eventObj)) return [];
  return (appData.setlist || []).filter(r => {
    if (isSetlistRowSessionExcluded(r) || r.dateStr !== dateStr) return false;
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
    ? `<div class="space-y-5">
        ${sections.map(([stTitle, rawRows]) => {
          const rows = sortSessionSetlistRows(rawRows);
          return `<div>
            <div class="flex items-center justify-between gap-2 pb-1.5 mb-1 sec-divider-b">
              <span class="text-xs font-bold text-purple-700 truncate">${escapeHtml(stTitle)}</span>
              <span class="text-[11px] font-mono font-bold text-slate-400 shrink-0">${escapeHtml(formatSetlistTrackCountLabel(rows))}</span>
            </div>
            <div class="divide-y divide-slate-100">
              ${rows.map(r => {
                const notSung = isSetlistRowNotSung(r);
                return `
                <div class="flex items-center justify-between gap-3 py-1.5 px-1 text-xs hover:bg-purple-50/40 ${notSung ? 'opacity-80' : ''}">
                  <div class="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
                    ${hasValidTrackOrder(r) ? `<span class="min-w-[28px] shrink-0 font-mono text-[11px] font-bold ${notSung ? 'text-slate-400' : 'text-purple-600'} text-right">${escapeHtml(formatTrackOrderBadge(r))}</span>` : ''}
                    <span class="${notSung ? 'font-semibold text-slate-500' : 'font-bold text-slate-800'} detail-title-clamp min-w-0">${escapeHtml(String(r.title || '').replace(/\r?\n+/g, ' '))}</span>
                    ${renderNotSungBadge(notSung)}
                    ${renderOneChorusBadge(r.isOneChorus)}
                    ${renderCollabPartnerBadge(r.collab)}
                  </div>
                  ${renderColoredBadge(normalizeSetlistType(r.type), getSetlistTypeColor(r.type))}
                </div>`;
              }).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>`
    : '<div class="py-8 text-center text-slate-400">該当するSetlistデータがありません</div>';

  openDetailModal(`${dateStr} ${eventTitle} Setlist`, formatSetlistTrackCountLabel(songs), html);
}

function openEventDowModal(dowIdx, dowLabel) {
  const list = (window._eventDowGroupsCache && window._eventDowGroupsCache[dowIdx]) || [];
  showEventDetailModal(`${dowLabel}曜日 開催イベント一覧`, list);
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
  if (isSingleYearSelected()) {
    const activeMSet = new Set(events.map(e => e.month));
    totalTargetMonths = 12;
    for (let m = 1; m <= 12; m++) {
      if (activeMSet.has(m)) activeMonthsCnt += 1;
      else zeroMonthLabels.push(`${m}月`);
    }
  } else {
    const targetYears = isAllYearsSelected()
      ? (() => {
          const ys = Array.from(new Set(events.map(e => e.year))).sort((a, b) => a - b);
          if (!ys.length) return [];
          const res = [];
          for (let y = ys[0]; y <= ys[ys.length - 1]; y++) res.push(y);
          return res;
        })()
      : getSelectedYearsList();
    const activeYmSet = new Set(events.map(e => `${e.year}-${e.month}`));
    totalTargetMonths = 0;
    targetYears.forEach(y => {
      for (let m = 1; m <= 12; m++) {
        totalTargetMonths += 1;
        if (activeYmSet.has(`${y}-${m}`)) activeMonthsCnt += 1;
        else zeroMonthLabels.push(`${y}/${m}月`);
      }
    });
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
    <div class="md:col-span-7 md:pr-5">
      <div class="flex items-center justify-between mb-2.5">
        <span class="text-xs font-bold text-slate-800">開催曜日別の傾向</span>
        <span class="text-[11px] font-bold text-pink-700">土日 ${weekendCnt}回 (${weekendPct}%) / 平日 ${events.length - weekendCnt}回</span>
      </div>
      <div class="grid grid-cols-7 divide-x divide-purple-200/50 text-center py-1">
        ${dowIdxOrder.map((dIdx, i) => {
          const cnt = dowGroups[dIdx].length;
          const pct = Math.round((cnt / maxDowCnt) * 100);
          const lblCls = dIdx === 6 ? 'text-sky-600' : (dIdx === 0 ? 'text-rose-600' : 'text-slate-500');
          const barCol = dIdx === 6 ? '#0ea5e9' : (dIdx === 0 ? '#ec4899' : '#9333ea');
          return `<button type="button" onclick="openEventDowModal(${dIdx}, '${dows[i]}')" class="px-1.5 py-1 hover:bg-purple-50/60 transition cursor-pointer">
            <div class="text-[10px] font-bold ${lblCls}">${dows[i]}</div>
            <div class="text-sm font-bold text-slate-800 mt-0.5">${cnt}</div>
            <div class="w-full h-1 bg-purple-100/70 rounded-full mt-1.5 overflow-hidden">
              <div style="width:${cnt > 0 ? Math.max(15, pct) : 0}%; background-color:${typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(barCol) : barCol};" class="h-full rounded-full"></div>
            </div>
          </button>`;
        }).join('')}
      </div>
    </div>

    <div class="md:col-span-5 md:pl-5 md:border-l sec-divider-r flex flex-col justify-between gap-3">
      <div class="grid grid-cols-2 divide-x divide-purple-200/50">
        <div onclick="showEventDetailModal('最多開催月：${escapeJsAttr(topMonthLabel)}', window._eventTopMonthCache.list, { groupByMonth: true })" class="pr-3 hover:opacity-80 transition cursor-pointer">
          <div class="flex items-center justify-between text-[11px] font-bold text-pink-700">
            <span>最多開催月</span><span>${maxMonthCnt}回 ›</span>
          </div>
          <div class="mt-1 text-sm font-bold text-slate-900 truncate" title="${escapeHtml(topMonthEntries.map(x => x[0]).join(' / '))}">${escapeHtml(topMonthLabel)}</div>
        </div>
        <div class="pl-3">
          <div class="flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>開催なし月</span><span class="font-mono font-bold text-slate-700">${zeroMonthsCnt}か月</span>
          </div>
          <div class="mt-1 text-xs font-bold text-slate-600 truncate" title="${escapeHtml(zeroMonthLabels.join('・'))}">${escapeHtml(zeroMonthSub)}</div>
        </div>
      </div>

      <div class="pt-2.5 sec-divider-t space-y-1.5">
        <div class="flex items-center justify-between text-[11px] font-bold">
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
    .filter(e => !q || `${e.title} ${e.type} ${e.dateStr} ${e.collab || ''} ${e.note || ''}`.toLowerCase().includes(q))
    .sort((a, b) => sortOrders.event === 'desc' ? b.sortKey.localeCompare(a.sortKey) : a.sortKey.localeCompare(b.sortKey));
  const tbody = document.getElementById('eventTableBody');
  if (!tbody) return;
  if (!events.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-slate-400">該当するイベントデータがありません</td></tr>';
    return;
  }
  tbody.innerHTML = events.map(e => {
    const ch = e.channel || classifyEventChannel(e.title, e.type);
    const linkedSongs = getEventLinkedSetlistByDate(e.dateStr, e);
    const safeDate = escapeJsAttr(e.dateStr);
    const safeTitle = escapeJsAttr(cleanSingleLineField(e.title));
    const setlistCellHtml = linkedSongs.length
      ? `<button type="button" onclick="openEventSetlistModal('${safeDate}', '${safeTitle}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[11px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${linkedSongs.length}) ›</button>`
      : `<span class="text-[10px] text-slate-300">-</span>`;
    const cleanT = String(e.title || '').replace(/\r?\n+/g, ' ').trim();
    return `<tr onclick="openSingleEventModal('${escapeJsAttr(e._uid)}')" class="hover:bg-purple-50/40 cursor-pointer">
      <td class="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(e.dateStr)}</td>
      <td class="py-2 px-3 font-bold text-slate-800 log-title-cell"><div class="flex items-center gap-1.5 flex-wrap"><div class="log-title-clamp" title="${escapeHtml(cleanT)}">${escapeHtml(cleanT)}</div>${e.collab ? `<span onclick="event.stopPropagation()">${renderCollabPartnerBadge(e.collab)}</span>` : ''}</div>${e.note ? `<div class="text-[10px] font-normal text-slate-400 mt-0.5 truncate">${escapeHtml(e.note)}</div>` : ''}</td>
      <td class="py-2 px-3">${renderColoredBadge(e.type || 'その他', getEventTypeColor(e.type))}</td>
      <td class="py-2 px-3 whitespace-nowrap" onclick="event.stopPropagation()">${setlistCellHtml}</td>
      <td class="py-2 px-3 text-[11px] text-slate-400 whitespace-nowrap">${escapeHtml(ch)}</td>
    </tr>`;
  }).join('');
}

function openSingleEventModal(uid) {
  const e = (appData.events || []).find(x => x._uid === uid);
  if (!e) return;
  showEventDetailModal(`${e.dateStr} イベント詳細`, [e]);
}
