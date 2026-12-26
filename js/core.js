// =========================================================================
// 6. 年度一覧取得・複数年セレクタ更新・フィルタリング
// =========================================================================
function getAvailableYears() {
  const ySet = new Set();
  [appData.streams, appData.fullVideos, appData.shortVideos, appData.setlist, appData.events, appData.releases, appData.records, appData.youtubeVideos].forEach(arr => {
    (arr || []).forEach(item => {
      if (item && typeof item.year === 'number' && item.year >= MIN_VISUAL_YEAR) {
        ySet.add(item.year);
      }
    });
  });
  const realYear = Math.max(MIN_VISUAL_YEAR, new Date().getFullYear());
  const maxDataY = ySet.size ? Math.max(...ySet) : realYear;
  const maxY = Math.max(maxDataY, realYear);
  for (let y = MIN_VISUAL_YEAR; y <= maxY; y++) {
    ySet.add(y);
  }
  return Array.from(ySet).sort((a, b) => b - a);
}

function resolveStartupDefaultYear() {
  const realY = Math.max(MIN_VISUAL_YEAR, new Date().getFullYear());
  const dataYears = new Set();
  [appData.streams, appData.fullVideos, appData.shortVideos, appData.setlist, appData.events, appData.releases, appData.records, appData.youtubeVideos].forEach(arr => {
    (arr || []).forEach(item => {
      if (item && typeof item.year === 'number' && item.year >= MIN_VISUAL_YEAR) {
        dataYears.add(item.year);
      }
    });
  });
  if (!dataYears.size) return realY;
  if (dataYears.has(realY)) return realY;
  const pastOrCur = Array.from(dataYears).filter(y => y <= realY);
  return pastOrCur.length ? Math.max(...pastOrCur) : Math.max(...dataYears);
}

function parseYearSpecList(spec) {
  if (!spec || spec === 'all') return [];
  if (Array.isArray(spec)) {
    return Array.from(new Set(spec.map(Number).filter(y => Number.isFinite(y) && y >= MIN_VISUAL_YEAR))).sort((a, b) => a - b);
  }
  return Array.from(new Set(
    String(spec)
      .split(',')
      .map(s => Number(s.trim()))
      .filter(y => Number.isFinite(y) && y >= MIN_VISUAL_YEAR)
  )).sort((a, b) => a - b);
}

function isAllYearsSelected() {
  return selectedYear === 'all';
}

function getSelectedYearsList() {
  const availDesc = getAvailableYears();
  const availAsc = availDesc.slice().sort((a, b) => a - b);
  if (selectedYear === 'all') return availAsc;
  const availSet = new Set(availAsc);
  const parsed = parseYearSpecList(selectedYear).filter(y => availSet.has(y));
  return parsed.length ? parsed : [availDesc[0] || new Date().getFullYear()];
}

function isSingleYearSelected() {
  return !isAllYearsSelected() && getSelectedYearsList().length === 1;
}

function isMultiYearsSelected() {
  return !isAllYearsSelected() && getSelectedYearsList().length > 1;
}

function formatYearSpecLabel(spec, short = false) {
  if (!spec || spec === 'all') return '全期間';
  const ys = parseYearSpecList(spec);
  if (!ys.length) return '全期間';
  if (ys.length === 1) return `${ys[0]}年`;
  if (ys.length >= 3 && (ys[ys.length - 1] - ys[0] === ys.length - 1)) {
    return `${ys[0]}〜${ys[ys.length - 1]}年`;
  }
  if (short && ys.length >= 4) {
    return `${ys[0]}・${ys[1]}ほか計${ys.length}年`;
  }
  return `${ys.join('・')}年`;
}

function formatSelectedYearsLabel(short = false) {
  return isAllYearsSelected() ? '全期間' : formatYearSpecLabel(getSelectedYearsList(), short);
}

function renderYearFilterDropdownUI() {
  const yearsDesc = getAvailableYears();
  const btnTextEl = document.getElementById('yearFilterBtnText');
  const listEl = document.getElementById('yearFilterMenuList');
  const isAll = isAllYearsSelected();
  const selList = getSelectedYearsList();
  const selSet = new Set(selList);

  if (btnTextEl) {
    btnTextEl.textContent = isAll ? '対象：全期間' : `対象：${formatSelectedYearsLabel(true)}`;
  }
  if (!listEl) return;

  const yearRowsHtml = yearsDesc.map(y => {
    const checked = isAll || selSet.has(y);
    const isOnlyThis = !isAll && selSet.size === 1 && selSet.has(y);
    return `<div class="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg ${checked ? 'bg-purple-50/70' : 'hover:bg-purple-50/40'} transition">
      <label class="flex items-center gap-2 flex-1 min-w-0 cursor-pointer select-none py-0.5">
        <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleTargetYearOption(${y})" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
        <span class="font-bold ${checked ? 'text-purple-900' : 'text-slate-600'}">${y}年</span>
      </label>
      <button type="button" onclick="selectSingleTargetYear(${y}, event)" class="px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold ${isOnlyThis ? 'bg-purple-700 text-white' : 'border border-purple-200 bg-white text-purple-700 hover:bg-purple-100'} cursor-pointer shrink-0" title="${y}年のみを選択">のみ</button>
    </div>`;
  }).join('');

  const allRowHtml = `<div class="pt-1 mt-1 border-t border-slate-100">
    <button type="button" onclick="selectTargetYearAll(true)" class="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left font-bold ${isAll ? 'bg-purple-700 text-white' : 'text-slate-700 hover:bg-purple-50'} transition cursor-pointer">
      <span>全期間（全年度）</span>
      ${isAll ? '<span class="text-[10px]">選択中</span>' : `<span class="text-[10px] font-mono opacity-65">${yearsDesc.length}年間</span>`}
    </button>
  </div>`;

  listEl.innerHTML = yearRowsHtml + allRowHtml;
}

function toggleYearFilterMenu(evt) {
  if (evt) evt.stopPropagation();
  const menu = document.getElementById('yearFilterMenu');
  if (!menu) return;
  const willOpen = menu.classList.contains('hidden');
  if (willOpen) renderYearFilterDropdownUI();
  menu.classList.toggle('hidden', !willOpen);
}

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('yearFilterWrap');
  const menu = document.getElementById('yearFilterMenu');
  if (wrap && menu && !wrap.contains(e.target)) {
    menu.classList.add('hidden');
  }
});

function applySelectedYearSpec(nextSpec, closeMenu = false) {
  selectedYear = nextSpec;
  const selList = getSelectedYearsList();
  const latestSel = selList[selList.length - 1];
  if (!isAllYearsSelected() && latestSel) {
    autoCalYear = latestSel;
    const selA = document.getElementById('cmpYearA');
    if (selA && isSingleYearSelected() && Array.from(selA.options).some(o => Number(o.value) === latestSel)) {
      selA.value = String(latestSel);
    }
  }
  renderYearFilterDropdownUI();
  if (closeMenu) {
    const menu = document.getElementById('yearFilterMenu');
    if (menu) menu.classList.add('hidden');
  }
  renderAll();
}

function toggleTargetYearOption(yearNum) {
  const y = Number(yearNum);
  const availAsc = getAvailableYears().slice().sort((a, b) => a - b);
  let curSet;
  if (isAllYearsSelected()) {
    curSet = new Set(availAsc);
    curSet.delete(y);
  } else {
    curSet = new Set(getSelectedYearsList());
    if (curSet.has(y)) {
      if (curSet.size <= 1) {
        renderYearFilterDropdownUI();
        if (typeof showToast === 'function') showToast('少なくとも1つの年を選択してください');
        return;
      }
      curSet.delete(y);
    } else {
      curSet.add(y);
    }
  }
  const nextList = Array.from(curSet).sort((a, b) => a - b);
  applySelectedYearSpec(nextList.join(','), false);
}

function selectSingleTargetYear(yearNum, evt) {
  if (evt) evt.stopPropagation();
  applySelectedYearSpec(String(Number(yearNum)), true);
}

function selectTargetYearAll(closeMenu = false) {
  applySelectedYearSpec('all', !!closeMenu);
}

function selectLatestTargetYearOnly() {
  const years = getAvailableYears();
  applySelectedYearSpec(String(years[0] || new Date().getFullYear()), true);
}

function refreshYearSelectors() {
  const years = getAvailableYears();
  if (selectedYear !== 'all') {
    const valid = parseYearSpecList(selectedYear).filter(y => years.includes(y));
    selectedYear = valid.length ? valid.join(',') : String(years[0]);
  }
  renderYearFilterDropdownUI();

  const selA = document.getElementById('cmpYearA');
  const selB = document.getElementById('cmpYearB');
  if (selA && selB) {
    const prevA = selA.value;
    const prevB = selB.value;
    selA.innerHTML = years.map(y => `<option value="${y}">${y}年</option>`).join('');
    selB.innerHTML = years.map(y => `<option value="${y}">${y}年</option>`).join('') +
      `<option value="avg_all">過去全年平均 (2020年〜)</option>` +
      `<option value="avg_3y">直近3年平均</option>`;
    const primarySelY = isSingleYearSelected() ? String(getSelectedYearsList()[0]) : '';
    selA.value = (primarySelY && years.includes(Number(primarySelY)))
      ? primarySelY
      : (years.includes(Number(prevA)) ? prevA : String(years[0]));
    if (prevB && (prevB === 'avg_all' || prevB === 'avg_3y' || years.includes(Number(prevB)))) {
      selB.value = prevB;
    } else {
      selB.value = years.length > 1 ? String(years[1]) : String(years[0]);
    }
  }
}

function filterBySelectedYear(arr) {
  if (!Array.isArray(arr)) return [];
  if (isAllYearsSelected()) return arr.slice();
  const ySet = new Set(getSelectedYearsList());
  return arr.filter(item => item && ySet.has(item.year));
}

function isLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
}

function getSingleYearMonthDivisor(y, allItems, todayYear, todayUtc) {
  if (!y || isNaN(y)) return 12;
  if (y < todayYear) return 12;
  const yearStartUtc = Date.UTC(y, 0, 1);
  const yearTotalDays = isLeapYear(y) ? 366 : 365;
  let latestUtc = -Infinity;
  allItems.forEach(x => {
    if (!x || x.year !== y || !x.month) return;
    const d = x.day || 1;
    const t = Date.UTC(y, x.month - 1, d);
    if (y === todayYear && t > todayUtc) return;
    if (t > latestUtc) latestUtc = t;
  });
  if (latestUtc === -Infinity) {
    latestUtc = y === todayYear ? todayUtc : Date.UTC(y, 11, 31);
  }
  const elapsedDays = Math.min(yearTotalDays, Math.max(1, Math.floor((latestUtc - yearStartUtc) / 86400000) + 1));
  return 12 * (elapsedDays / yearTotalDays);
}

function getActiveMonthDivisor(streams, fulls, shorts, setlists, events) {
  const now = new Date();
  const todayYear = now.getFullYear();
  const todayUtc = Date.UTC(todayYear, now.getMonth(), now.getDate());
  const allItems = [
    ...(appData.streams || []),
    ...(appData.fullVideos || []),
    ...(appData.shortVideos || []),
    ...(appData.setlist || []),
    ...(appData.events || []),
    ...(appData.releases || [])
  ];

  // 全期間：最古データ日〜最新データ日（今日以前）の総日数を平均1か月日数(365.2425/12)で換算
  if (isAllYearsSelected()) {
    let minUtc = Infinity;
    let maxUtc = -Infinity;
    allItems.forEach(x => {
      if (!x || !x.year || !x.month) return;
      const d = x.day || 1;
      const t = Date.UTC(x.year, x.month - 1, d);
      if (t <= todayUtc) {
        if (t < minUtc) minUtc = t;
        if (t > maxUtc) maxUtc = t;
      }
    });
    if (minUtc === Infinity || maxUtc === -Infinity) {
      const ymSet = new Set();
      [...streams, ...fulls, ...shorts, ...setlists, ...events].forEach(x => {
        if (x && x.year && x.month) ymSet.add(`${x.year}-${x.month}`);
      });
      return Math.max(1, ymSet.size);
    }
    const totalDays = Math.max(1, Math.floor((maxUtc - minUtc) / 86400000) + 1);
    return totalDays / (365.2425 / 12);
  }

  const selYears = getSelectedYearsList();
  const totalMonths = selYears.reduce((sum, y) => sum + getSingleYearMonthDivisor(y, allItems, todayYear, todayUtc), 0);
  return Math.max(0.1, totalMonths);
}

// =========================================================================
// 7. タブ切替＆全体レンダリング
// =========================================================================
function switchTab(tabId) {
  if (tabId !== 'calendar' && typeof setAutoCalFullscreen === 'function') {
    setAutoCalFullscreen(false);
  }
  activeTab = tabId;
  const tabs = ['overview', 'event', 'music', 'streaming', 'singing', 'release', 'youtube', 'archive', 'calendar', 'explorer'];
  tabs.forEach(t => {
    const sec = document.getElementById(`tab-${t}`);
    const btn = document.getElementById(`tabBtn-${t}`);
    if (sec) sec.classList.toggle('hidden', t !== tabId);
    if (btn) {
      btn.className = t === tabId
        ? 'nav-tab-on'
        : 'nav-tab-off';
    }
  });
  renderActiveTab();
}

function renderAll() {
  const titleEl = document.getElementById('reportTitle');
  if (titleEl) {
    titleEl.textContent = isAllYearsSelected() ? '全期間 Report' : `${formatSelectedYearsLabel(false)} Report`;
    renderYearFilterDropdownUI();
  }
  const sb = document.getElementById('sampleDataNotice');
  if (sb) sb.classList.toggle('hidden', !(appData && appData.isSample));
  renderTopKPIs();
  renderActiveTab();
}

function renderActiveTab() {
  try {
    if (activeTab === 'overview') renderOverviewSection();
    else if (activeTab === 'event') renderEventSection();
    else if (activeTab === 'music') renderMusicSection();
    else if (activeTab === 'streaming') renderStreamingSection();
    else if (activeTab === 'singing') renderSingingSection();
    else if (activeTab === 'release') renderReleaseSection();
    else if (activeTab === 'youtube' && typeof renderYoutubeSection === 'function') renderYoutubeSection();
    else if (activeTab === 'archive') renderArchiveSection();
    else if (activeTab === 'calendar') renderAutoCalendarSection();
    else if (activeTab === 'explorer') renderExplorerSection();
  } catch (e) {
    console.error('Render error in tab:', activeTab, e);
  }
}

// =========================================================================
// 8. 上部KPIカード描画
// =========================================================================
function renderTopKPIs() {
  const streams = filterBySelectedYear(appData.streams);
  const validStreams = streams.filter(s => !s.isError);
  const totalSec = streams.reduce((a, b) => a + getStreamSeconds(b), 0);
  const fulls = filterBySelectedYear(appData.fullVideos).filter(v => !isFullVideoExcluded(v));
  const shorts = filterBySelectedYear(appData.shortVideos).filter(s => !s.isExcluded);
  const setlists = filterBySelectedYear(appData.setlist).filter(r => !isSetlistRowExcluded(r));
  const events = filterBySelectedYear(appData.events);

  const mDiv = getActiveMonthDivisor(streams, fulls, shorts, setlists, events);
  const isSingleYear = isSingleYearSelected();
  const showForecast = isSingleYear && mDiv < 11.98;

  document.getElementById('kpiStreams').textContent = validStreams.length.toLocaleString();
  const sAvg = (validStreams.length / mDiv).toFixed(1);
  document.getElementById('kpiStreamsSub').textContent = showForecast
    ? `月平均 ${sAvg}回 / 年間予測 ${Math.round((validStreams.length / mDiv) * 12)}回`
    : `月平均 ${sAvg}回`;

  const totalH = Number(formatHours1Dec(totalSec));
  document.getElementById('kpiHours').textContent = totalH.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const hAvg = (totalH / mDiv).toFixed(1);
  const kpiHoursSub = document.getElementById('kpiHoursSub');
  kpiHoursSub.textContent = showForecast
    ? `月平均 ${hAvg}h / 年間予測 ${((totalH / mDiv) * 12).toFixed(1)}h`
    : `月平均 ${hAvg}h`;
  kpiHoursSub.title = `合計 ${formatSecondsHMS(totalSec)}`;

  document.getElementById('kpiEvents').textContent = events.length.toLocaleString();
  const evTypeCounts = {};
  events.forEach(e => {
    const tp = String(e.type || '').trim() || 'その他';
    evTypeCounts[tp] = (evTypeCounts[tp] || 0) + 1;
  });
  const evBreakdownText = Object.entries(evTypeCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([tp, cnt]) => `${tp} ${cnt}`)
    .join(' / ');
  const evBrk = document.getElementById('kpiEventsBreakdown');
  evBrk.textContent = events.length ? evBreakdownText : '内訳：-';
  evBrk.title = events.length ? evBreakdownText : '内訳：-';

  document.getElementById('kpiFullVideos').textContent = fulls.length.toLocaleString();
  const fAvg = (fulls.length / mDiv).toFixed(1);
  document.getElementById('kpiFullSub').textContent = showForecast
    ? `月平均 ${fAvg}本 / 年間予測 ${Math.round((fulls.length / mDiv) * 12)}本`
    : `月平均 ${fAvg}本`;

  const kpiShortEl = document.getElementById('kpiShortVideos');
  if (kpiShortEl) kpiShortEl.textContent = shorts.length.toLocaleString();
  const shAvg = (shorts.length / mDiv).toFixed(1);
  const kpiShortSub = document.getElementById('kpiShortSub');
  if (kpiShortSub) {
    kpiShortSub.textContent = showForecast
      ? `月平均 ${shAvg}本 / 年間予測 ${Math.round((shorts.length / mDiv) * 12)}本`
      : `月平均 ${shAvg}本`;
  }

  const singingStreams = streams.filter(isSingingStream);
  const kpiSingingEl = document.getElementById('kpiSinging');
  if (kpiSingingEl) kpiSingingEl.textContent = singingStreams.length.toLocaleString();
  const kpiSongsBadgeEl = document.getElementById('kpiSongsBadge');
  if (kpiSongsBadgeEl) kpiSongsBadgeEl.textContent = `計${setlists.length}曲`;
  const sgAvg = (singingStreams.length / mDiv).toFixed(1);
  const kpiSingingSub = document.getElementById('kpiSingingSub');
  if (kpiSingingSub) {
    kpiSingingSub.textContent = showForecast
      ? `月平均 ${sgAvg}回 / 年間予測 ${Math.round((singingStreams.length / mDiv) * 12)}回`
      : `月平均 ${sgAvg}回`;
  }
}
