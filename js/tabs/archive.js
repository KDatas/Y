const ARCHIVE_YEAR_A_COLOR = '#cf4a55';
const ARCHIVE_YEAR_A_FILL_LINE = 'rgba(207, 74, 85, 0.16)';
const ARCHIVE_YEAR_A_FILL_RADAR = 'rgba(207, 74, 85, 0.22)';
const ARCHIVE_YEAR_B_COLOR = '#2f84cf';
const ARCHIVE_YEAR_B_FILL_LINE = 'rgba(47, 132, 207, 0.09)';
const ARCHIVE_YEAR_B_FILL_RADAR = 'rgba(47, 132, 207, 0.17)';

let archiveSelectedMetric = 'hours'; // 'hours' | 'full' | 'short' | 'events' | 'collab' | 'songs'
let archiveLastStreamStyleMode = 'time';
let archiveLastEventStyleMode = 'eventChannel';
let archiveLastSongStyleMode = 'setlistType';

const ARCHIVE_CATEGORY_STYLE_OPTIONS = {
  hours:  [{ mode: 'time', label: '時間帯' }, { mode: 'duration', label: '枠の長さ' }, { mode: 'streamCat', label: 'カテゴリ' }],
  full:   [{ mode: 'fullType', label: 'Full種別' }],
  short:  [{ mode: 'shortCat', label: 'Short分類' }],
  events: [{ mode: 'eventChannel', label: 'イベント種別' }, { mode: 'eventFormat', label: '開催形式' }],
  collab: [{ mode: 'collabSource', label: 'コラボ区分' }],
  songs:  [{ mode: 'setlistType', label: '歌唱種別' }, { mode: 'setlistChorus', label: 'フル/ワンコーラス' }]
};

function resolveStyleModeForArchiveCategory(catKey) {
  if (catKey === 'hours') return archiveLastStreamStyleMode || 'time';
  if (catKey === 'full') return 'fullType';
  if (catKey === 'short') return 'shortCat';
  if (catKey === 'events') return archiveLastEventStyleMode || 'eventChannel';
  if (catKey === 'collab') return 'collabSource';
  if (catKey === 'songs') return archiveLastSongStyleMode || 'setlistType';
  return 'time';
}

function syncArchiveMetricButtonsUI() {
  ['hours', 'full', 'short', 'events', 'collab', 'songs'].forEach(k => {
    const btn = document.getElementById(`cmpMetricBtn-${k}`);
    if (btn) btn.className = k === archiveSelectedMetric ? 'seg-sm-on' : 'seg-sm-off';
  });
}

function syncArchiveStyleSubModeButtonsUI() {
  const opts = ARCHIVE_CATEGORY_STYLE_OPTIONS[archiveSelectedMetric] || ARCHIVE_CATEGORY_STYLE_OPTIONS.hours;
  if (!opts.some(o => o.mode === styleShiftMode)) styleShiftMode = resolveStyleModeForArchiveCategory(archiveSelectedMetric);
  const html = opts.length === 1
    ? `<span class="px-2 py-0.5 rounded-[3px] bg-purple-100 text-purple-800 border border-purple-200 text-[10.5px] font-bold whitespace-nowrap">${escapeHtml(opts[0].label)}</span>`
    : `<div class="seg-wrap-sm seg-wrap-nowrap">${opts.map(o => `<button type="button" onclick="setStyleShiftMode('${o.mode}')" class="${o.mode === styleShiftMode ? 'seg-sm-on' : 'seg-sm-off'}">${escapeHtml(o.label)}</button>`).join('')}</div>`;
  ['styleSubModeBtnsPair', 'styleSubModeBtnsTrend'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  });
}

let _archiveCollabModalCtx = null;

function toggleArchiveCollabModalSort() {
  if (!_archiveCollabModalCtx) return;
  _archiveCollabModalCtx.sortDir = _archiveCollabModalCtx.sortDir === 'asc' ? 'desc' : 'asc';
  renderArchiveCollabActivityModalBody();
}

function openArchiveCollabActivityModal(modalTitle, targetYears, monthFilter = null, sourceKeyFilter = null) {
  _archiveCollabModalCtx = {
    modalTitle,
    targetYears: Array.isArray(targetYears) ? targetYears.slice() : [],
    monthFilter,
    sourceKeyFilter,
    sortDir: 'desc'
  };
  renderArchiveCollabActivityModalBody();
}

function renderArchiveCollabActivityModalBody() {
  if (!_archiveCollabModalCtx) return;
  const { modalTitle, targetYears, monthFilter, sourceKeyFilter, sortDir } = _archiveCollabModalCtx;
  const ySet = new Set(targetYears);
  const matchMonth = x => monthFilter === null || x.month === monthFilter;
  const rows = [];
  const catCounts = { stream: 0, full: 0, short: 0, event: 0, release: 0, singing: 0 };

  if (!sourceKeyFilter || sourceKeyFilter === 'stream') {
    (appData.streams || []).forEach(s => {
      if (!s || s.isError || !ySet.has(s.year) || !matchMonth(s)) return;
      const ps = typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(s) : [];
      if (!ps.length) return;
      catCounts.stream += 1;
      const subTags = (s.tags || []).filter(t => t && t !== 'コラボ');
      const tagBadges = [
        renderColoredBadge('配信', '#9333ea'),
        ...subTags.map(t => renderColoredBadge(t, getStreamCatColor(t)))
      ].join('');
      rows.push({
        sortKey: String(s.sortKey || ''),
        dateStr: s.dateStr || '',
        typeBadgesHtml: `<div class="flex flex-wrap items-center gap-1">${tagBadges}</div>`,
        titleHtml: `<div class="font-bold text-slate-800 detail-title-clamp">${escapeHtml(cleanSingleLineField(s.title || '(無題)'))}</div>`,
        partnersStr: ps.join(', '),
        onclickJs: `closeDetailModal(); openDirectRecordDetail('stream', appData.streams.find(x => x._uid === '${escapeJsAttr(s._uid)}'))`
      });
    });
  }

  if (!sourceKeyFilter || sourceKeyFilter === 'full') {
    (appData.fullVideos || []).forEach(v => {
      if (!v || isFullVideoExcluded(v) || !ySet.has(v.year) || !matchMonth(v)) return;
      const ps = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : [];
      if (!ps.length) return;
      catCounts.full += 1;
      const tp = String(v.type || 'Collab').trim() || 'Collab';
      rows.push({
        sortKey: String(v.sortKey || ''),
        dateStr: v.dateStr || '',
        typeBadgesHtml: renderColoredBadge(`Full · ${tp}`, getFullTypeColor(tp)),
        titleHtml: `<div class="font-bold text-slate-800 detail-title-clamp">${escapeHtml(cleanSingleLineField(v.title || '(無題)'))}</div>`,
        partnersStr: ps.join(', '),
        onclickJs: `closeDetailModal(); openSingleVideoModal('full', '${escapeJsAttr(v._uid)}')`
      });
    });
  }

  if (!sourceKeyFilter || sourceKeyFilter === 'short') {
    (appData.shortVideos || []).forEach(v => {
      if (!v || v.isExcluded || !ySet.has(v.year) || !matchMonth(v)) return;
      const ps = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : [];
      if (!ps.length) return;
      catCounts.short += 1;
      const cat = String(v.category || 'Shortのみ').trim() || 'Shortのみ';
      rows.push({
        sortKey: String(v.sortKey || ''),
        dateStr: v.dateStr || '',
        typeBadgesHtml: renderColoredBadge(`Short · ${cat}`, getShortCatColor(cat)),
        titleHtml: `<div class="font-bold text-slate-800 detail-title-clamp">${escapeHtml(cleanSingleLineField(v.title || '(無題)'))}</div>`,
        partnersStr: ps.join(', '),
        onclickJs: `closeDetailModal(); openSingleVideoModal('short', '${escapeJsAttr(v._uid)}')`
      });
    });
  }

  if (!sourceKeyFilter || sourceKeyFilter === 'event') {
    (appData.events || []).forEach(e => {
      if (!e || e.isExcluded || !ySet.has(e.year) || !matchMonth(e)) return;
      const ps = typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e) : [];
      if (!ps.length) return;
      catCounts.event += 1;
      const tp = String(e.type || 'ライブ').trim() || 'ライブ';
      rows.push({
        sortKey: String(e.sortKey || ''),
        dateStr: e.dateStr || '',
        typeBadgesHtml: renderColoredBadge(`Event · ${tp}`, getEventTypeColor(tp)),
        titleHtml: `<div class="font-bold text-slate-800 detail-title-clamp">${escapeHtml(cleanSingleLineField(e.title || '(無題)'))}</div>`,
        partnersStr: ps.join(', '),
        onclickJs: `closeDetailModal(); openSingleEventModal('${escapeJsAttr(e._uid)}')`
      });
    });
  }

  if (!sourceKeyFilter || sourceKeyFilter === 'release') {
    (appData.releases || []).forEach(rel => {
      if (!rel || rel.isExcluded || !ySet.has(rel.year) || !matchMonth(rel)) return;
      const tp = String(rel.type || 'Album').trim() || 'Album';
      const cleanRelTitle = cleanSingleLineField(rel.title || '(無題)');
      const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
      tracks.forEach((tr, idx) => {
        const ps = splitPersonNames(tr.collab || '')
          .map(n => cleanSingleLineField(n))
          .filter(c => c && !/^(-|－)$/.test(c) && !/^(雪見|yukimi|ゆきみ)$/i.test(c));
        if (!ps.length) return;
        catCounts.release += 1;
        const ordLbl = typeof formatReleaseTrackOrderLabel === 'function' ? formatReleaseTrackOrderLabel(tr.order, idx + 1) : '';
        const isSameSingle = tracks.length === 1 && normalizeSongCrossKey(tr.title) === normalizeSongCrossKey(cleanRelTitle);
        const typeBadges = [
          renderColoredBadge(`Release · ${tp}`, getReleaseTypeColor(tp)),
          (!isSameSingle && ordLbl) ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200/80 font-mono text-[10px] font-bold">${escapeHtml(ordLbl)}</span>` : '',
          typeof renderReleaseTrackEditionBadge === 'function' ? renderReleaseTrackEditionBadge(!!tr.isCdOnly, false) : ''
        ].filter(Boolean).join('');
        const titleBlock = isSameSingle
          ? `<div class="font-bold text-slate-800 detail-title-clamp">${escapeHtml(tr.title)}</div>`
          : `<div class="font-bold text-slate-800 detail-title-clamp">${escapeHtml(tr.title)}</div><div class="text-[10px] text-slate-400 truncate max-w-[18rem]">収録：${escapeHtml(cleanRelTitle)}</div>`;
        rows.push({
          sortKey: `${String(rel.sortKey || '')}_${String(idx + 1).padStart(2, '0')}`,
          dateStr: rel.dateStr || '',
          typeBadgesHtml: `<div class="flex flex-wrap items-center gap-1">${typeBadges}</div>`,
          titleHtml: titleBlock,
          partnersStr: ps.join(', '),
          onclickJs: `closeDetailModal(); openSingleReleaseModal('${escapeJsAttr(rel._uid)}')`
        });
      });
    });
  }

  if (!sourceKeyFilter || sourceKeyFilter === 'singing') {
    const streamCollabDates = new Set(
      (appData.streams || [])
        .filter(s => s && !s.isError && typeof getStreamCollabPartners === 'function' && getStreamCollabPartners(s).length > 0)
        .map(s => String(s.dateStr || '').split(' ')[0])
    );
    const sessMap = new Map();
    (appData.setlist || []).forEach(r => {
      if (!r || isSetlistRowExcluded(r) || !ySet.has(r.year) || !matchMonth(r) || !r.collab) return;
      const ps = splitPersonNames(r.collab)
        .map(n => cleanSingleLineField(n))
        .filter(c => c && !/^(-|－)$/.test(c) && !/^(雪見|yukimi|ゆきみ)$/i.test(c));
      if (!ps.length) return;
      const dPart = String(r.dateStr || '').split(' ')[0];
      const hasEventSameDate = !sourceKeyFilter && dPart && (appData.events || []).some(e => e && !e.isExcluded && String(e.dateStr || '').split(' ')[0] === dPart && (typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e).length > 0 : false));
      if (!sourceKeyFilter && dPart && (streamCollabDates.has(dPart) || hasEventSameDate)) return;
      const sKey = `${dPart}__${cleanSingleLineField(r.streamTitle) || ''}__${normalizeSetlistType(r.type)}`;
      if (!sessMap.has(sKey)) {
        sessMap.set(sKey, { r, partners: new Set() });
      }
      ps.forEach(p => sessMap.get(sKey).partners.add(p));
    });
    sessMap.forEach(({ r, partners }) => {
      catCounts.singing += 1;
      const normTp = normalizeSetlistType(r.type || '歌枠');
      rows.push({
        sortKey: String(r.sortKey || ''),
        dateStr: r.dateStr || '',
        typeBadgesHtml: renderColoredBadge(`Setlist · ${normTp}`, getSetlistTypeColor(normTp)),
        titleHtml: `<div class="font-bold text-slate-800 detail-title-clamp">${escapeHtml(cleanSingleLineField(r.streamTitle || r.title || '(無題)'))}</div>`,
        partnersStr: Array.from(partners).join(', '),
        onclickJs: `closeDetailModal(); switchTab('singing')`
      });
    });
  }

  rows.sort((a, b) => sortDir === 'asc'
    ? a.sortKey.localeCompare(b.sortKey)
    : b.sortKey.localeCompare(a.sortKey));

  const dateArrow = sortDir === 'asc' ? ' ↑' : ' ↓';
  const summaryParts = [
    catCounts.stream > 0 ? `配信 ${catCounts.stream}` : '',
    catCounts.full > 0 ? `Full ${catCounts.full}` : '',
    catCounts.short > 0 ? `Short ${catCounts.short}` : '',
    catCounts.event > 0 ? `Event ${catCounts.event}` : '',
    catCounts.release > 0 ? `Release ${catCounts.release}` : '',
    catCounts.singing > 0 ? `Setlist ${catCounts.singing}` : ''
  ].filter(Boolean);
  const countHeaderStr = (!sourceKeyFilter && summaryParts.length > 1)
    ? `${rows.length}件（${summaryParts.join(' / ')}）`
    : `${rows.length}件`;

  const bodyHtml = rows.length
    ? `<div class="sec-table-wrap overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left text-xs">
          <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
            <tr>
              <th class="py-1.5 px-2.5 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleArchiveCollabModalSort()">日時${dateArrow}</th>
              <th class="py-1.5 px-2.5">種別</th>
              <th class="py-1.5 px-2.5">タイトル</th>
              <th class="py-1.5 px-2.5">コラボ相手</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(it => `<tr onclick="${it.onclickJs}" class="hover:bg-purple-50/40 cursor-pointer">
              <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(it.dateStr)}</td>
              <td class="py-1.5 px-2.5 whitespace-nowrap">${it.typeBadgesHtml}</td>
              <td class="py-1.5 px-2.5 detail-title-cell">${it.titleHtml}</td>
              <td class="py-1.5 px-2.5 whitespace-nowrap">${renderCollabPartnerBadge(it.partnersStr)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`
    : '<div class="py-8 text-center text-slate-400">該当するコラボデータがありません</div>';
  openDetailModal(modalTitle, countHeaderStr, bodyHtml);
}

function renderArchiveSection() { renderArchiveComparison(); }

function getArchiveContextState() {
  const years = getAvailableYears();
  if (!years.length) return null;
  const matrix = buildMonthlyMatrix(years);
  const selA = document.getElementById('cmpYearA'), selB = document.getElementById('cmpYearB');
  if (!selA || !selB) return null;
  const yA = Number(selA.value) || years[0];
  const valB = selB.value || (years.length > 1 ? String(years[1]) : String(years[0]));
  const metric = archiveSelectedMetric || 'hours';
  let poolB = [], labelB = '';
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
  return { years, matrix, yA, poolB, labelB, metric };
}

function renderArchiveMonthlyCompareSection(ctxState) {
  const st = ctxState || getArchiveContextState();
  if (!st) return;
  const { matrix, yA, poolB, labelB, metric } = st;
  syncArchiveMetricButtonsUI();

  const metricMeta = {
    hours:  { label: '配信時間',     unit: 'h',  fixed1: true  },
    full:   { label: 'Full動画',     unit: '本', fixed1: false },
    short:  { label: 'Short動画',    unit: '本', fixed1: false },
    events: { label: 'イベント回数', unit: '回', fixed1: false },
    collab: { label: 'コラボ件数',   unit: '件', fixed1: false },
    songs:  { label: '歌唱曲数',     unit: '曲', fixed1: false }
  }[metric] || { label: '配信時間', unit: 'h', fixed1: true };

  const titleEl = document.getElementById('cmpMetricChartTitle');
  if (titleEl) titleEl.textContent = `${archiveCompareMode === 'cumulative' ? '累計比較' : '月別比較'}（${metricMeta.label}）`;

  const arrA = (matrix[yA] && matrix[yA][metric]) ? matrix[yA][metric].slice() : Array(12).fill(0);
  const arrB = Array.from({ length: 12 }, (_, mi) =>
    Math.round((poolB.reduce((acc, y) => acc + ((matrix[y] && matrix[y][metric] && matrix[y][metric][mi]) || 0), 0) / Math.max(1, poolB.length)) * 10) / 10
  );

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
        <div class="text-sm font-black text-rose-600">${fmtVal(sumA)}${metricMeta.unit}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400 font-bold">${escapeHtml(labelB)}</div>
        <div class="text-sm font-black text-sky-600">${fmtVal(sumBAll)}${metricMeta.unit}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400 font-bold">同期間 比</div>
        <div class="text-sm font-black ${pctColor}">${pctText}</div>
      </div>`;
  }

  const monthsLabel = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);
  const toCumArr = arr => { let acc = 0; return arr.map(v => { acc += v; return Math.round(acc * 10) / 10; }); };
  const isCumCmp = archiveCompareMode === 'cumulative';
  const cmpDatasets = isCumCmp
    ? [
        { label: `${yA}年 累計`, data: toCumArr(arrA), borderColor: ARCHIVE_YEAR_A_COLOR, backgroundColor: ARCHIVE_YEAR_A_FILL_LINE, borderWidth: 2.5, pointRadius: 3, tension: 0, fill: true },
        { label: `${labelB} 累計`, data: toCumArr(arrB), borderColor: ARCHIVE_YEAR_B_COLOR, backgroundColor: ARCHIVE_YEAR_B_FILL_LINE, borderWidth: 2.2, borderDash: [4, 3], pointRadius: 2.5, tension: 0, fill: false }
      ]
    : [
        { label: `${yA}年`, data: arrA, backgroundColor: ARCHIVE_YEAR_A_COLOR, borderRadius: 0, maxBarThickness: 18 },
        { label: labelB, data: arrB, backgroundColor: ARCHIVE_YEAR_B_COLOR, borderRadius: 0, maxBarThickness: 18 }
      ];

  createChart('archiveCompare', 'chartArchiveCompare', {
    type: isCumCmp ? 'line' : 'bar',
    data: { labels: monthsLabel, datasets: cmpDatasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const m = elems[0].index + 1;
        const pairs = [
          { idx: 0, label: `${yA}年`, color: ARCHIVE_YEAR_A_COLOR, years: [yA] },
          { idx: 1, label: labelB, color: ARCHIVE_YEAR_B_COLOR, years: poolB }
        ].filter(p => !chart || chart.isDatasetVisible(p.idx));
        const clickedPair = pairs.find(p => p.idx === elems[0].datasetIndex) || pairs[0];
        if (metric === 'collab') {
          const targetYrs = clickedPair ? clickedPair.years : [yA, ...poolB];
          const lbl = clickedPair ? clickedPair.label : `${yA}年・${labelB}`;
          openArchiveCollabActivityModal(`${lbl} ${m}月 コラボ活動一覧`, targetYrs, m, null);
          return;
        }
        const getItems = yrs =>
          metric === 'full' ? appData.fullVideos.filter(v => yrs.includes(v.year) && v.month === m)
          : metric === 'short' ? appData.shortVideos.filter(v => yrs.includes(v.year) && v.month === m)
          : metric === 'songs' ? appData.setlist.filter(r => !isSetlistRowExcluded(r) && yrs.includes(r.year) && r.month === m)
          : metric === 'events' ? appData.events.filter(e => yrs.includes(e.year) && e.month === m)
          : appData.streams.filter(s => yrs.includes(s.year) && s.month === m);
        const groups = pairs.map(p => ({ label: p.label, color: p.color, items: getItems(p.years) })).filter(g => g.items.length > 0);
        const allItems = Array.from(new Set(groups.flatMap(g => g.items)));
        const focusLabel = (clickedPair && clickedPair.label) || '';
        if (metric === 'full') showVideoDetailModal(`${m}月 Full動画比較一覧`, allItems, 'full', { groups, focusLabel });
        else if (metric === 'short') showVideoDetailModal(`${m}月 Short動画比較一覧`, allItems, 'short', { groups, focusLabel });
        else if (metric === 'songs') showSetlistDetailModal(`${m}月 歌唱曲比較一覧`, allItems, { groups, focusLabel });
        else if (metric === 'events') showEventDetailModal(`${m}月 イベント比較一覧`, allItems, { groups, focusLabel });
        else showStreamDetailModal(`${m}月 配信比較一覧`, allItems, { groups, focusLabel });
      },
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } },
        tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${fmtVal(Number(ctx.parsed.y) || 0)}${metricMeta.unit}` } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10 } } },
        y: { beginAtZero: true, ticks: { font: { size: 10 } }, grid: { color: '#f1f5f9' } }
      }
    }
  });
}

const archiveRadarAxisPillPlugin = {
  id: 'archiveRadarAxisPills',
  afterDraw(chart) {
    const rScale = chart.scales && chart.scales.r;
    const axes = chart._archiveRadarAxes;
    if (!rScale || !Array.isArray(axes) || !axes.length) return;
    const items = rScale._pointLabelItems;
    if (!Array.isArray(items) || items.length !== axes.length) return;
    const ctx = chart.ctx;
    const dark = isDarkMode();
    const fontFam = '"Inter", "Noto Sans JP", sans-serif';
    const rects = [];

    ctx.save();
    items.forEach((pt, idx) => {
      const ax = axes[idx];
      if (!pt || !ax) return;
      const isSelected = ax.metricKey === archiveSelectedMetric;
      const cx = (pt.left + pt.right) / 2;
      const cy = (pt.top + pt.bottom) / 2;
      ctx.font = `700 11px ${fontFam}`;
      const pw = Math.max(ctx.measureText(ax.label).width + 16, (pt.right - pt.left) + 12);
      const ph = Math.max(22, (pt.bottom - pt.top) + 6);
      const px = cx - pw / 2;
      const py = cy - ph / 2;
      rects.push({ metricKey: ax.metricKey, idx, x: px, y: py, w: pw, h: ph });

      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(px, py, pw, ph, 5);
      else ctx.rect(px, py, pw, ph);

      if (isSelected) {
        ctx.fillStyle = dark ? '#9333ea' : '#7c3aed';
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = dark ? '#d8b4fe' : '#6d28d9';
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
      } else {
        ctx.fillStyle = dark ? '#1f1936' : '#faf5ff';
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = dark ? '#4c3a75' : '#d8b4fe';
        ctx.stroke();
        ctx.fillStyle = dark ? '#e9d5ff' : '#581c87';
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ax.label, cx, cy + 0.5);
    });
    ctx.restore();
    chart._archiveAxisPillRects = rects;
  }
};

function findHitRadarAxisPill(chart, x, y, pad = 6) {
  const rects = (chart && chart._archiveAxisPillRects) || [];
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad) return r;
  }
  return null;
}

function renderArchiveRadarSection(ctxState) {
  const st = ctxState || getArchiveContextState();
  if (!st) return;
  const { years, matrix, yA, poolB, labelB } = st;

  // 正六角形でバランス良く大きく広がる6項目（配信時間・Full動画・Short動画・イベント・コラボ・歌唱曲数）
  const radarAxes = [
    { key: 'hours',       metricKey: 'hours',  label: '配信時間',  unit: 'h',  fixed1: true  },
    { key: 'full',        metricKey: 'full',   label: 'Full動画',  unit: '本', fixed1: false },
    { key: 'short',       metricKey: 'short',  label: 'Short動画', unit: '本', fixed1: false },
    { key: 'radarEvents', metricKey: 'events', label: 'イベント',  unit: '回', fixed1: false },
    { key: 'collab',      metricKey: 'collab', label: 'コラボ',    unit: '件', fixed1: false },
    { key: 'songs',       metricKey: 'songs',  label: '歌唱曲数',  unit: '曲', fixed1: false }
  ];

  const getYearTotal = (y, k) => (!matrix[y] || !matrix[y][k]) ? 0 : Math.round(matrix[y][k].reduce((a, b) => a + b, 0) * 10) / 10;
  const rawA = radarAxes.map(ax => getYearTotal(yA, ax.key));
  const rawB = radarAxes.map(ax => Math.round(poolB.reduce((acc, y) => acc + getYearTotal(y, ax.key), 0) / Math.max(1, poolB.length) * 10) / 10);
  const maxAll = radarAxes.map(ax => Math.max(1, ...years.map(y => getYearTotal(y, ax.key))));
  const maxPair = radarAxes.map((_, idx) => Math.max(1, rawA[idx], rawB[idx]));
  const baseMax = radarScaleMode === 'pair' ? maxPair : maxAll;
  const scoreA = rawA.map((v, i) => Math.min(100, Math.round((v / baseMax[i]) * 100)));
  const scoreB = rawB.map((v, i) => Math.min(100, Math.round((v / baseMax[i]) * 100)));

  createChart('archiveRadar', 'chartArchiveRadar', {
    type: 'radar',
    plugins: [archiveRadarAxisPillPlugin],
    data: {
      labels: radarAxes.map(a => a.label),
      datasets: [
        {
          label: `${yA}年`,
          data: scoreA,
          borderColor: ARCHIVE_YEAR_A_COLOR,
          backgroundColor: ARCHIVE_YEAR_A_FILL_RADAR,
          borderWidth: 2.3,
          pointBackgroundColor: ARCHIVE_YEAR_A_COLOR,
          pointRadius: 3.8
        },
        {
          label: labelB,
          data: scoreB,
          borderColor: ARCHIVE_YEAR_B_COLOR,
          backgroundColor: ARCHIVE_YEAR_B_FILL_RADAR,
          borderWidth: 2.1,
          borderDash: [4, 3],
          pointBackgroundColor: ARCHIVE_YEAR_B_COLOR,
          pointRadius: 3.5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 4, bottom: 4, left: 10, right: 10 } },
      onHover: (evt, elems, chart) => {
        const t = evt && evt.native && evt.native.target;
        if (!t) return;
        const hit = (evt.x != null && evt.y != null) ? findHitRadarAxisPill(chart, evt.x, evt.y, 6) : null;
        t.style.cursor = (hit || (elems && elems.length)) ? 'pointer' : 'default';
      },
      onClick: (evt, elems, chart) => {
        const hit = (evt && evt.x != null && evt.y != null) ? findHitRadarAxisPill(chart, evt.x, evt.y, 8) : null;
        if (hit) { selectArchiveCategory(hit.metricKey); return; }
        if (!elems || !elems.length) return;
        const ax = radarAxes[elems[0].index];
        if (!ax) return;
        if (ax.metricKey !== archiveSelectedMetric) { selectArchiveCategory(ax.metricKey); return; }
        const dsIdx = elems[0].datasetIndex;
        const targetYears = dsIdx === 0 ? [yA] : poolB;
        const targetLbl = dsIdx === 0 ? `${yA}年` : labelB;
        if (ax.key === 'full') showVideoDetailModal(`${targetLbl} Full動画一覧`, appData.fullVideos.filter(v => targetYears.includes(v.year)), 'full');
        else if (ax.key === 'short') showVideoDetailModal(`${targetLbl} Short動画一覧`, appData.shortVideos.filter(v => targetYears.includes(v.year)), 'short');
        else if (ax.key === 'songs') showSetlistDetailModal(`${targetLbl} 歌唱曲一覧`, appData.setlist.filter(r => !isSetlistRowExcluded(r) && targetYears.includes(r.year)));
        else if (ax.key === 'radarEvents') showEventDetailModal(`${targetLbl} イベント一覧`, appData.events.filter(e => targetYears.includes(e.year) && isRadarTargetEvent(e)));
        else if (ax.key === 'collab') openArchiveCollabActivityModal(`${targetLbl} コラボ活動一覧`, targetYears, null, null);
        else showStreamDetailModal(`${targetLbl} 配信一覧`, appData.streams.filter(s => targetYears.includes(s.year)));
      },
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: { font: { size: 10.5, weight: 'bold' }, boxWidth: 10, padding: 6 }
        },
        tooltip: {
          callbacks: {
            label: ctx => {
              const ax = radarAxes[ctx.dataIndex];
              const val = ctx.datasetIndex === 0 ? rawA[ctx.dataIndex] : rawB[ctx.dataIndex];
              return `${ctx.dataset.label}: ${ctx.parsed.r}%（${ax.fixed1 ? val.toFixed(1) : (Number.isInteger(val) ? val : val.toFixed(1))}${ax.unit}）`;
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
          pointLabels: { font: { size: 11, weight: 'bold' }, padding: 7, color: '#334155' },
          grid: { color: '#e2e8f0' },
          angleLines: { color: '#e2e8f0' }
        }
      }
    }
  });

  if (chartInstances && chartInstances.archiveRadar) {
    chartInstances.archiveRadar._archiveRadarAxes = radarAxes;
    chartInstances.archiveRadar.draw();
  }
}

function selectArchiveCategory(catKey) {
  if (!['hours', 'full', 'short', 'events', 'collab', 'songs'].includes(catKey)) return;
  archiveSelectedMetric = catKey;
  styleShiftMode = resolveStyleModeForArchiveCategory(catKey);
  syncArchiveMetricButtonsUI();
  syncArchiveStyleSubModeButtonsUI();
  if (chartInstances && chartInstances.archiveRadar) chartInstances.archiveRadar.update('none');
  const st = getArchiveContextState();
  if (!st) return;
  renderArchiveMonthlyCompareSection(st);
  renderStyleShiftCharts(st.years, st.yA, st.poolB, st.labelB, 'both');
}

function setArchiveCompareMode(mode) {
  archiveCompareMode = mode;
  const bM = document.getElementById('cmpModeBtn-monthly'), bC = document.getElementById('cmpModeBtn-cumulative');
  if (bM) bM.className = mode === 'monthly' ? 'seg-sm-on' : 'seg-sm-off';
  if (bC) bC.className = mode === 'cumulative' ? 'seg-sm-on' : 'seg-sm-off';
  renderArchiveMonthlyCompareSection();
}

function setRadarScaleMode(mode) {
  radarScaleMode = mode;
  const bAll = document.getElementById('radarScaleBtn-all'), bPair = document.getElementById('radarScaleBtn-pair');
  if (bAll) bAll.className = mode === 'all' ? 'seg-sm-on' : 'seg-sm-off';
  if (bPair) bPair.className = mode === 'pair' ? 'seg-sm-on' : 'seg-sm-off';
  renderArchiveRadarSection();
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
  const hEl = document.getElementById('styleShiftHeading'), subEl = document.getElementById('styleTrendSubTitle');
  if (hEl) hEl.textContent = mode === 'percent' ? 'スタイル比較（割合）' : 'スタイル比較';
  if (subEl) subEl.textContent = mode === 'percent' ? '年別構成比（2020年〜）' : '年別スタイル推移';
  const st = getArchiveContextState();
  if (st) renderStyleShiftCharts(st.years, st.yA, st.poolB, st.labelB, 'both');
}

function setStyleShiftMode(mode) {
  styleShiftMode = mode;
  if (mode === 'time' || mode === 'duration' || mode === 'streamCat') archiveLastStreamStyleMode = mode;
  else if (mode === 'eventChannel' || mode === 'eventFormat') archiveLastEventStyleMode = mode;
  else if (mode === 'setlistType' || mode === 'setlistChorus') archiveLastSongStyleMode = mode;
  syncArchiveStyleSubModeButtonsUI();
  const st = getArchiveContextState();
  if (st) renderStyleShiftCharts(st.years, st.yA, st.poolB, st.labelB, 'both');
}

function onArchiveYearPairChange() {
  const st = getArchiveContextState();
  if (!st) return;
  renderArchiveMonthlyCompareSection(st);
  renderArchiveRadarSection(st);
  renderStyleShiftCharts(st.years, st.yA, st.poolB, st.labelB, 'pairOnly');
  renderArchiveRecordDuel(st.yA, st.poolB, st.labelB, st.matrix);
}

function renderArchiveComparison() {
  const st = getArchiveContextState();
  if (!st) return;
  syncArchiveMetricButtonsUI();
  syncArchiveStyleSubModeButtonsUI();
  renderArchiveMonthlyCompareSection(st);
  renderArchiveRadarSection(st);
  renderStyleShiftCharts(st.years, st.yA, st.poolB, st.labelB, 'both');
  renderArchiveRecordDuel(st.yA, st.poolB, st.labelB, st.matrix);
  renderArchiveYearlySummaryTable(st.years, st.matrix);
}

function renderStyleShiftCharts(yearsDesc, yA, poolB, labelB, targetScope = 'both') {
  const yearsAsc = yearsDesc.slice().sort((a, b) => a - b);
  const badgeEl = document.getElementById('stylePairBadge');
  if (badgeEl) badgeEl.textContent = `${yA}年 vs ${labelB}`;
  syncArchiveStyleSubModeButtonsUI();

  let categories = [], unit = '回';
  const countByYearCat = {};
  yearsAsc.forEach(y => { countByYearCat[y] = {}; });

  if (styleShiftMode === 'time') {
    unit = '回';
    categories = TIME_BANDS.slice().reverse().map(tb => ({ key: tb.key, label: tb.label, color: tb.color }));
    appData.streams.forEach(s => { if (!s.isError && countByYearCat[s.year]) { const k = getTimeBandKey(s.hour); countByYearCat[s.year][k] = (countByYearCat[s.year][k] || 0) + 1; } });
  } else if (styleShiftMode === 'duration') {
    unit = '回';
    const gMap = {};
    appData.streams.forEach(s => { if (!s.isError && countByYearCat[s.year]) { const k = getDurationBandKey(getStreamSeconds(s)); gMap[k] = (gMap[k] || 0) + 1; countByYearCat[s.year][k] = (countByYearCat[s.year][k] || 0) + 1; } });
    const act = DURATION_BANDS.filter(b => (gMap[b.key] || 0) > 0);
    categories = (act.length ? act : DURATION_BANDS.slice(0, 5)).map(b => ({ key: b.key, label: b.label, color: b.color }));
  } else if (styleShiftMode === 'streamCat') {
    unit = '件';
    const gMap = {};
    appData.streams.forEach(s => { if (!s.isError && countByYearCat[s.year]) (s.tags && s.tags.length ? s.tags : ['雑談']).forEach(t => { const k = String(t || '').trim() || '雑談'; gMap[k] = (gMap[k] || 0) + 1; countByYearCat[s.year][k] = (countByYearCat[s.year][k] || 0) + 1; }); });
    const tags = Object.entries(gMap).sort((a, b) => b[1] - a[1]).map(([t]) => t);
    categories = (tags.length ? tags : ['雑談']).map(t => ({ key: t, label: t, color: getStreamCatColor(t) }));
  } else if (styleShiftMode === 'eventChannel') {
    unit = '回';
    const gMap = {};
    appData.events.forEach(e => { if (!e.isExcluded && countByYearCat[e.year]) { const tp = String(e.type || '').trim() || 'その他'; gMap[tp] = (gMap[tp] || 0) + 1; countByYearCat[e.year][tp] = (countByYearCat[e.year][tp] || 0) + 1; } });
    const tps = Object.entries(gMap).sort((a, b) => b[1] - a[1]).map(([tp]) => tp);
    categories = (tps.length ? tps : ['ライブ', 'リリイベ', 'ファンミ', '特典会']).map(tp => ({ key: tp, label: tp, color: getEventTypeColor(tp) }));
  } else if (styleShiftMode === 'eventFormat') {
    unit = '回';
    categories = [{ key: 'リアル', label: 'リアル', color: '#cf4a55' }, { key: 'オンライン', label: 'オンライン', color: '#2f84cf' }];
    appData.events.forEach(e => { if (!e.isExcluded && countByYearCat[e.year]) { const ch = (e.channel || classifyEventChannel(e.title, e.type)) === 'リアル' ? 'リアル' : 'オンライン'; countByYearCat[e.year][ch] = (countByYearCat[e.year][ch] || 0) + 1; } });
  } else if (styleShiftMode === 'fullType') {
    unit = '本';
    const gMap = {};
    appData.fullVideos.forEach(v => { if (!isFullVideoExcluded(v) && countByYearCat[v.year]) { const tp = (v.type || 'Solo').trim(); gMap[tp] = (gMap[tp] || 0) + 1; countByYearCat[v.year][tp] = (countByYearCat[v.year][tp] || 0) + 1; } });
    const tps = Object.entries(gMap).sort((a, b) => b[1] - a[1]).map(([tp]) => tp);
    categories = (tps.length ? tps : ['Solo', 'Collab', 'Original', 'Live action']).map(tp => ({ key: tp, label: tp, color: getFullTypeColor(tp) }));
  } else if (styleShiftMode === 'shortCat') {
    unit = '本';
    categories = ['Full関連', 'Shortのみ'].map(c => ({ key: c, label: c, color: getShortCatColor(c) }));
    appData.shortVideos.forEach(v => { if (!v.isExcluded && countByYearCat[v.year]) { const c = v.category === 'Full関連' ? 'Full関連' : 'Shortのみ'; countByYearCat[v.year][c] = (countByYearCat[v.year][c] || 0) + 1; } });
  } else if (styleShiftMode === 'collabSource') {
    unit = '件';
    categories = [
      { key: 'stream',  label: '配信コラボ',       color: '#7c5cc4' },
      { key: 'full',    label: 'Full動画コラボ',   color: '#4f65c7' },
      { key: 'short',   label: 'Short動画コラボ',  color: '#2f84cf' },
      { key: 'event',   label: 'イベントコラボ',   color: '#cf4a55' },
      { key: 'release', label: 'リリース曲コラボ', color: '#b05ca6' },
      { key: 'singing', label: '歌枠・LIVEコラボ', color: '#de9e2b' }
    ];
    const streamCollabDates = new Set();
    (appData.streams || []).forEach(s => {
      if (!s || s.isError || !countByYearCat[s.year]) return;
      if (typeof getStreamCollabPartners === 'function' && getStreamCollabPartners(s).length > 0) {
        countByYearCat[s.year].stream = (countByYearCat[s.year].stream || 0) + 1;
        const dPart = String(s.dateStr || '').split(' ')[0];
        if (dPart) streamCollabDates.add(dPart);
      }
    });
    (appData.fullVideos || []).forEach(v => {
      if (!v || isFullVideoExcluded(v) || !countByYearCat[v.year]) return;
      if (typeof getVideoCollabPartners === 'function' && getVideoCollabPartners(v).length > 0) {
        countByYearCat[v.year].full = (countByYearCat[v.year].full || 0) + 1;
      }
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v || v.isExcluded || !countByYearCat[v.year]) return;
      if (typeof getVideoCollabPartners === 'function' && getVideoCollabPartners(v).length > 0) {
        countByYearCat[v.year].short = (countByYearCat[v.year].short || 0) + 1;
      }
    });
    (appData.releases || []).forEach(rel => {
      if (!rel || rel.isExcluded || !countByYearCat[rel.year]) return;
      const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
      tracks.forEach(tr => {
        const ps = splitPersonNames(tr.collab || '').filter(n => {
          const c = cleanSingleLineField(n);
          return c && !/^(-|－)$/.test(c) && !/^(雪見|yukimi|ゆきみ)$/i.test(c);
        });
        if (ps.length > 0) {
          countByYearCat[rel.year].release = (countByYearCat[rel.year].release || 0) + 1;
        }
      });
    });
    const eventCollabDates = new Set();
    (appData.events || []).forEach(e => {
      if (!e || e.isExcluded || !countByYearCat[e.year]) return;
      const ps = typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e) : [];
      if (ps.length > 0) {
        countByYearCat[e.year].event = (countByYearCat[e.year].event || 0) + 1;
        const dPart = String(e.dateStr || '').split(' ')[0];
        if (dPart) eventCollabDates.add(dPart);
      }
    });
    const seenSl = new Set();
    (appData.setlist || []).forEach(r => {
      if (!r || isSetlistRowExcluded(r) || !countByYearCat[r.year] || !r.collab) return;
      const ps = splitPersonNames(r.collab).filter(n => { const c = cleanSingleLineField(n); return c && !/^(-|－)$/.test(c) && !/^(雪見|yukimi|ゆきみ)$/i.test(c); });
      if (!ps.length) return;
      const dPart = String(r.dateStr || '').split(' ')[0];
      const sKey = `${dPart}__${cleanSingleLineField(r.streamTitle) || ''}__${normalizeSetlistType(r.type)}`;
      if (seenSl.has(sKey)) return;
      seenSl.add(sKey);
      if (!dPart || (!streamCollabDates.has(dPart) && !eventCollabDates.has(dPart))) {
        countByYearCat[r.year].singing = (countByYearCat[r.year].singing || 0) + 1;
      }
    });
  } else if (styleShiftMode === 'setlistType') {
    unit = '曲';
    const gMap = {};
    appData.setlist.forEach(r => { if (!isSetlistRowExcluded(r) && countByYearCat[r.year]) { const tp = normalizeSetlistType(r.type || '歌枠'); gMap[tp] = (gMap[tp] || 0) + 1; countByYearCat[r.year][tp] = (countByYearCat[r.year][tp] || 0) + 1; } });
    const tps = Object.entries(gMap).sort((a, b) => b[1] - a[1]).map(([tp]) => tp);
    categories = (tps.length ? tps : ['歌枠', 'カラオケ', 'LIVE (solo)', 'LIVE (Comp)', 'LIVE (Guest)']).map(tp => ({ key: tp, label: tp, color: getSetlistTypeColor(tp) }));
  } else if (styleShiftMode === 'setlistChorus') {
    unit = '曲';
    categories = [{ key: 'full', label: 'フル歌唱', color: '#7c5cc4' }, { key: 'oneChorus', label: 'ワンコーラス', color: '#de9e2b' }];
    appData.setlist.forEach(r => { if (!isSetlistRowExcluded(r) && countByYearCat[r.year]) { const ck = r.isOneChorus ? 'oneChorus' : 'full'; countByYearCat[r.year][ck] = (countByYearCat[r.year][ck] || 0) + 1; } });
  }

  const calcPoolStats = yrList => {
    const rawCounts = categories.map(cat => yrList.reduce((sum, y) => sum + ((countByYearCat[y] && countByYearCat[y][cat.key]) || 0), 0));
    const total = rawCounts.reduce((a, b) => a + b, 0);
    return {
      pcts: rawCounts.map(c => total > 0 ? Math.round((c / total) * 1000) / 10 : 0),
      rawCounts,
      avgCounts: rawCounts.map(c => Math.round((c / Math.max(1, yrList.length)) * 10) / 10),
      total
    };
  };
  const statsA = calcPoolStats([yA]), statsB = calcPoolStats(poolB);
  const isPctMode = styleShiftUnitMode === 'percent', dispUnit = isPctMode ? '%' : unit;
  const valsA = isPctMode ? statsA.pcts : statsA.rawCounts, valsB = isPctMode ? statsB.pcts : (poolB.length > 1 ? statsB.avgCounts : statsB.rawCounts);
  const pairActiveIndices = categories.map((_, i) => i).filter(i => (statsA.rawCounts[i] || 0) > 0 || (statsB.rawCounts[i] || 0) > 0);
  const pairCategories = pairActiveIndices.length ? pairActiveIndices.map(i => categories[i]) : categories;
  const pairValsA = pairActiveIndices.length ? pairActiveIndices.map(i => valsA[i]) : valsA;
  const pairValsB = pairActiveIndices.length ? pairActiveIndices.map(i => valsB[i]) : valsB;
  const pairIdxMap = pairActiveIndices.length ? pairActiveIndices : categories.map((_, i) => i);
  const pairWrap = document.getElementById('styleComparePairWrap');
  if (pairWrap) pairWrap.style.height = `${Math.max(224, pairCategories.length * 30)}px`;

  const getStyleItems = (targetYears, catObj) => {
    if (styleShiftMode === 'time') return appData.streams.filter(s => !s.isError && targetYears.includes(s.year) && (!catObj || getTimeBandKey(s.hour) === catObj.key));
    if (styleShiftMode === 'duration') return appData.streams.filter(s => !s.isError && targetYears.includes(s.year) && (!catObj || getDurationBandKey(getStreamSeconds(s)) === catObj.key));
    if (styleShiftMode === 'streamCat') return appData.streams.filter(s => !s.isError && targetYears.includes(s.year) && (!catObj || (s.tags && s.tags.length ? s.tags : ['雑談']).map(t => String(t || '').trim() || '雑談').includes(catObj.key)));
    if (styleShiftMode === 'eventChannel') return appData.events.filter(e => !e.isExcluded && targetYears.includes(e.year) && (!catObj || (String(e.type || '').trim() || 'その他') === catObj.key));
    if (styleShiftMode === 'eventFormat') return appData.events.filter(e => !e.isExcluded && targetYears.includes(e.year) && (!catObj || ((e.channel || classifyEventChannel(e.title, e.type)) === 'リアル' ? 'リアル' : 'オンライン') === catObj.key));
    if (styleShiftMode === 'fullType') return appData.fullVideos.filter(v => !isFullVideoExcluded(v) && targetYears.includes(v.year) && (!catObj || (v.type || 'Solo').trim() === catObj.key));
    if (styleShiftMode === 'shortCat') return appData.shortVideos.filter(v => !v.isExcluded && targetYears.includes(v.year) && (!catObj || (v.category === 'Full関連' ? 'Full関連' : 'Shortのみ') === catObj.key));
    if (styleShiftMode === 'setlistType') return appData.setlist.filter(r => !isSetlistRowExcluded(r) && targetYears.includes(r.year) && (!catObj || normalizeSetlistType(r.type || '歌枠') === catObj.key));
    if (styleShiftMode === 'setlistChorus') return appData.setlist.filter(r => !isSetlistRowExcluded(r) && targetYears.includes(r.year) && (!catObj || (r.isOneChorus ? 'oneChorus' : 'full') === catObj.key));
    return [];
  };

  const showStyleGroupedModal = (modalTitle, groups, focusLabel = '') => {
    const activeGroups = (groups || []).filter(g => g.items && g.items.length > 0);
    const allItems = Array.from(new Set(activeGroups.flatMap(g => g.items)));
    if (styleShiftMode === 'eventChannel' || styleShiftMode === 'eventFormat') showEventDetailModal(modalTitle, allItems, { groups: activeGroups, focusLabel });
    else if (styleShiftMode === 'fullType') showVideoDetailModal(modalTitle, allItems, 'full', { groups: activeGroups, focusLabel });
    else if (styleShiftMode === 'shortCat') showVideoDetailModal(modalTitle, allItems, 'short', { groups: activeGroups, focusLabel });
    else if (styleShiftMode === 'setlistType' || styleShiftMode === 'setlistChorus') showSetlistDetailModal(modalTitle, allItems, { groups: activeGroups, focusLabel });
    else showStreamDetailModal(modalTitle, allItems, { groups: activeGroups, focusLabel });
  };

  if (targetScope !== 'trendOnly') createChart('styleComparePair', 'chartStyleComparePair', {
    type: 'bar',
    data: {
      labels: pairCategories.map(c => c.label),
      datasets: [
        { label: `${yA}年`, data: pairValsA, backgroundColor: ARCHIVE_YEAR_A_COLOR, borderRadius: 0, maxBarThickness: 14 },
        { label: labelB, data: pairValsB, backgroundColor: ARCHIVE_YEAR_B_COLOR, borderRadius: 0, maxBarThickness: 14 }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const catObj = pairCategories[elems[0].index];
        const pairs = [
          { idx: 0, label: `${yA}年`, color: ARCHIVE_YEAR_A_COLOR, years: [yA] },
          { idx: 1, label: labelB, color: ARCHIVE_YEAR_B_COLOR, years: poolB }
        ].filter(p => !chart || chart.isDatasetVisible(p.idx));
        const clickedPair = pairs.find(p => p.idx === elems[0].datasetIndex) || pairs[0];
        if (styleShiftMode === 'collabSource') {
          const targetYrs = clickedPair ? clickedPair.years : [yA, ...poolB];
          const lbl = clickedPair ? clickedPair.label : `${yA}年・${labelB}`;
          openArchiveCollabActivityModal(`${lbl} 「${catObj.label}」一覧`, targetYrs, null, catObj.key);
          return;
        }
        const groups = pairs.map(p => ({ label: p.label, color: p.color, items: getStyleItems(p.years, catObj) }));
        showStyleGroupedModal(`「${catObj.label}」比較一覧`, groups, (clickedPair && clickedPair.label) || '');
      },
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 10 } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const idx = pairIdxMap[ctx.dataIndex], val = Number(ctx.parsed.x) || 0;
              if (isPctMode) {
                const diff = Math.round((valsA[idx] - valsB[idx]) * 10) / 10;
                const rawVal = ctx.datasetIndex === 0 ? statsA.rawCounts[idx] : (poolB.length > 1 ? statsB.avgCounts[idx] : statsB.rawCounts[idx]);
                return ctx.datasetIndex === 0
                  ? `${ctx.dataset.label}: ${val}%（差 ${diff >= 0 ? '+' : ''}${diff}pt / ${rawVal}${unit}）`
                  : `${ctx.dataset.label}: ${val}%（${rawVal}${unit}）`;
              }
              if (ctx.datasetIndex === 0) {
                const diff = Math.round((valsA[idx] - valsB[idx]) * 10) / 10;
                return `${ctx.dataset.label}: ${val}${unit}（差 ${diff >= 0 ? '+' : ''}${diff}${unit} / 割合 ${statsA.pcts[idx]}%）`;
              }
              return `${ctx.dataset.label}: ${poolB.length > 1 ? '年平均 ' : ''}${val}${unit}（割合 ${statsB.pcts[idx]}%）`;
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

  const yearlyTotals = yearsAsc.map(y => categories.reduce((sum, cat) => sum + ((countByYearCat[y] && countByYearCat[y][cat.key]) || 0), 0));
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

  if (targetScope !== 'pairOnly') createChart('styleYearlyTrend', 'chartStyleYearlyTrend', {
    type: 'bar',
    data: { labels: yearsAsc.map(y => `${y}年`), datasets: trendDatasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      onClick: (evt, elems, chart) => {
        if (!elems.length) return;
        const y = yearsAsc[elems[0].index];
        const clickedCat = trendCategories[elems[0].datasetIndex];
        if (styleShiftMode === 'collabSource') {
          openArchiveCollabActivityModal(`${y}年 「${clickedCat ? clickedCat.label : 'コラボ'}」一覧`, [y], null, clickedCat ? clickedCat.key : null);
          return;
        }
        const visibleTrend = trendCategories.map((catObj, idx) => ({ catObj, idx })).filter(({ idx }) => !chart || chart.isDatasetVisible(idx));
        if (styleShiftMode === 'time') visibleTrend.reverse();
        const groups = visibleTrend.map(({ catObj }) => ({ label: catObj.label, color: catObj.color, items: getStyleItems([y], catObj) }));
        const modeTitleMap = {
          time: '時間帯別 配信一覧',
          duration: '枠の長さ別 配信一覧',
          streamCat: 'カテゴリ別 配信一覧',
          eventChannel: 'イベント種別 一覧',
          eventFormat: '開催形式別 イベント一覧',
          fullType: '動画種別 Full一覧',
          shortCat: '分類別 Short一覧',
          setlistType: '種別別 歌唱曲一覧',
          setlistChorus: 'サイズ別 歌唱曲一覧'
        };
        showStyleGroupedModal(`${y}年 ${modeTitleMap[styleShiftMode] || '詳細一覧'}`, groups, (clickedCat && clickedCat.label) || '');
      },
      plugins: {
        legend: { position: 'bottom', reverse: styleShiftMode === 'time', labels: { font: { size: 10 }, boxWidth: 10 } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const yi = ctx.dataIndex, y = yearsAsc[yi], catObj = trendCategories[ctx.datasetIndex];
              const raw = (countByYearCat[y] && catObj && countByYearCat[y][catObj.key]) || 0;
              const tot = yearlyTotals[yi], pct = tot > 0 ? Math.round((raw / tot) * 1000) / 10 : 0;
              return isPctMode ? `${ctx.dataset.label}: ${pct}%（${raw}${unit}）` : `${ctx.dataset.label}: ${raw}${unit}（${pct}%）`;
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
  // 比較インサイトのみ更新（他のグラフは一切再描画しない）
  const st = getArchiveContextState();
  if (st) renderArchiveRecordDuel(st.yA, st.poolB, st.labelB, st.matrix);
}

function triggerArchiveInsightAction(actionKey) {
  const fn = _arcInsightActionCache && _arcInsightActionCache[actionKey];
  if (typeof fn === 'function') fn();
}

function getArchiveYearElapsedSpan(yearNum) {
  const isLeap = (yearNum % 4 === 0 && yearNum % 100 !== 0) || (yearNum % 400 === 0);
  const fullDays = isLeap ? 366 : 365;
  const now = new Date();
  const todayYear = now.getFullYear();
  if (yearNum < todayYear) {
    return { spanDays: fullDays, monthDiv: 12 };
  }
  let latestMonth = yearNum === todayYear ? (now.getMonth() + 1) : 1;
  let latestDay = yearNum === todayYear ? now.getDate() : 1;
  const todayUtc = Date.UTC(todayYear, now.getMonth(), now.getDate());
  const scan = arr => {
    (arr || []).forEach(it => {
      if (it && it.year === yearNum && it.month && it.day) {
        const t = Date.UTC(yearNum, it.month - 1, it.day);
        if (yearNum === todayYear && t > todayUtc) return;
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
  const monthDiv = Math.max(0.1, 12 * (spanDays / fullDays));
  return { spanDays, monthDiv };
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

function collectArchiveYearCollabCounts(yearsList) {
  const ySet = new Set(yearsList);
  const counts = {};
  const streamDateByPartner = {};
  const addPartner = (rawName, inc = 1) => {
    const c = cleanSingleLineField(rawName);
    if (!c || /^(-|－)$/.test(c) || /^(雪見|yukimi|ゆきみ)$/i.test(c)) return '';
    counts[c] = (counts[c] || 0) + inc;
    return c;
  };

  (appData.streams || []).forEach(s => {
    if (!s || s.isError || !ySet.has(s.year)) return;
    const dPart = String(s.dateStr || '').split(' ')[0];
    getStreamCollabPartners(s).forEach(n => {
      const c = addPartner(n, 1);
      if (c && dPart) {
        if (!streamDateByPartner[c]) streamDateByPartner[c] = new Set();
        streamDateByPartner[c].add(dPart);
      }
    });
  });

  (appData.fullVideos || []).forEach(v => {
    if (!v || isFullVideoExcluded(v) || !ySet.has(v.year)) return;
    getVideoCollabPartners(v).forEach(n => addPartner(n, 1));
  });

  (appData.shortVideos || []).forEach(v => {
    if (!v || v.isExcluded || !ySet.has(v.year)) return;
    getVideoCollabPartners(v).forEach(n => addPartner(n, 1));
  });

  const seenSetlistSess = new Set();
  (appData.setlist || []).forEach(r => {
    if (!r || isSetlistRowExcluded(r) || !ySet.has(r.year) || !r.collab) return;
    const sessKey = `${r.dateStr || ''}__${cleanSingleLineField(r.streamTitle) || ''}__${normalizeSetlistType(r.type)}`;
    const dPart = String(r.dateStr || '').split(' ')[0];
    splitPersonNames(r.collab).forEach(n => {
      const c = cleanSingleLineField(n);
      if (!c || /^(-|－)$/.test(c) || /^(雪見|yukimi|ゆきみ)$/i.test(c)) return;
      const pSess = `${c}@@${sessKey}`;
      if (seenSetlistSess.has(pSess)) return;
      seenSetlistSess.add(pSess);
      const alreadyCountedInStream = streamDateByPartner[c] && streamDateByPartner[c].has(dPart);
      addPartner(c, alreadyCountedInStream ? 0 : 1);
    });
  });

  (appData.events || []).forEach(e => {
    if (!e || e.isExcluded || !ySet.has(e.year)) return;
    const dPart = String(e.dateStr || '').split(' ')[0];
    const ps = typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e) : [];
    ps.forEach(n => {
      const c = addPartner(n, 1);
      if (c && dPart) {
        if (!streamDateByPartner[c]) streamDateByPartner[c] = new Set();
        streamDateByPartner[c].add(dPart);
      }
    });
  });

  (appData.releases || []).forEach(rel => {
    if (!rel || rel.isExcluded || !ySet.has(rel.year)) return;
    const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
    tracks.forEach(tr => {
      splitPersonNames(tr.collab || '').forEach(n => addPartner(n, 1));
    });
  });

  return counts;
}

function renderArchiveRecordDuel(yA, poolB, labelB, matrix) {
  const wrap = document.getElementById('archiveRecordDuelWrap');
  if (!wrap) return;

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

  const openArchiveCombinedVideos = (modalTitle, yearsArr, monthFilter = null) => {
    const ySet = new Set(yearsArr);
    const fList = (appData.fullVideos || []).filter(v => v && ySet.has(v.year) && (monthFilter === null || v.month === monthFilter));
    const sList = (appData.shortVideos || []).filter(v => v && ySet.has(v.year) && (monthFilter === null || v.month === monthFilter));
    const combined = [...fList, ...sList];
    const groups = [
      { label: 'Full動画', color: '#7c3aed', items: fList },
      { label: 'Short動画', color: '#2563eb', items: sList }
    ].filter(g => g.items.length > 0);
    showVideoDetailModal(modalTitle, combined, 'all', groups.length > 1 ? { groups } : {});
  };

  // =======================================================================
  // モード1：ペース（厳選4項目・括弧説明なし・コンパクト表示）
  // =======================================================================
  if (archiveInsightMode === 'pace') {
    const calcYearPaceStats = y => {
      const { spanDays, monthDiv } = getArchiveYearElapsedSpan(y);
      const validStreams = (appData.streams || []).filter(s => s && s.year === y && !s.isError);
      const totalStreamSec = validStreams.reduce((acc, s) => acc + getStreamSeconds(s), 0);
      const avgDailySec = totalStreamSec / Math.max(1, spanDays);

      const validFulls = (appData.fullVideos || []).filter(v => v && v.year === y && !isFullVideoExcluded(v));
      const validShorts = (appData.shortVideos || []).filter(v => v && v.year === y && !v.isExcluded);
      const totalVids = validFulls.length + validShorts.length;
      const vidsPerMonth = totalVids / Math.max(0.1, monthDiv);
      const daysPerVid = totalVids > 0 ? (spanDays / totalVids) : 0;

      const validSetlist = (appData.setlist || []).filter(r => r && r.year === y && !isSetlistRowExcluded(r));
      const singSessCnt = new Set(validSetlist.map(r => `${r.dateStr}__${r.streamTitle || ''}__${normalizeSetlistType(r.type)}`)).size;
      const songsPerMonth = validSetlist.length / Math.max(0.1, monthDiv);
      const songsPerSess = singSessCnt > 0 ? (validSetlist.length / singSessCnt) : 0;

      const collabCount = Object.keys(collectArchiveYearCollabCounts([y])).length;

      return {
        avgDailySec,
        vidsPerMonth, daysPerVid,
        songsPerMonth, songsPerSess,
        collabCount
      };
    };

    const stA = calcYearPaceStats(yA);
    const listB = poolB.map(calcYearPaceStats);
    const avgOfB = key => listB.reduce((acc, x) => acc + (x[key] || 0), 0) / Math.max(1, listB.length);
    const stB = isSingleYearB ? listB[0] : {
      avgDailySec: avgOfB('avgDailySec'),
      vidsPerMonth: avgOfB('vidsPerMonth'),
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
        title: '1日あたり平均配信時間',
        dispA: formatSecondsJaHM(stA.avgDailySec),
        subA: `${(stA.avgDailySec / 3600).toFixed(2)}h / 日`,
        dispB: formatSecondsJaHM(stB.avgDailySec),
        subB: `${(stB.avgDailySec / 3600).toFixed(2)}h / 日`,
        diff: fmtMinDiff(stA.avgDailySec - stB.avgDailySec),
        actA: regAct(() => showStreamDetailModal(`${yA}年 配信一覧`, (appData.streams || []).filter(s => s.year === yA))),
        actB: regAct(() => showStreamDetailModal(`${labelB} 配信一覧`, (appData.streams || []).filter(s => poolB.includes(s.year))))
      },
      {
        title: '動画投稿ペース',
        dispA: `月${stA.vidsPerMonth.toFixed(1)}本`,
        subA: stA.daysPerVid > 0 ? `${stA.daysPerVid.toFixed(1)}日に1本` : '0本',
        dispB: `月${stB.vidsPerMonth.toFixed(1)}本`,
        subB: stB.daysPerVid > 0 ? `${stB.daysPerVid.toFixed(1)}日に1本` : '0本',
        diff: fmtNumDiff(stA.vidsPerMonth - stB.vidsPerMonth, '本/月', 1),
        actA: regAct(() => openArchiveCombinedVideos(`${yA}年 投稿動画一覧`, [yA])),
        actB: regAct(() => openArchiveCombinedVideos(`${labelB} 投稿動画一覧`, poolB))
      },
      {
        title: '歌唱ペース',
        dispA: `月${stA.songsPerMonth.toFixed(1)}曲`,
        subA: stA.songsPerSess > 0 ? `1枠平均 ${stA.songsPerSess.toFixed(1)}曲` : '-',
        dispB: `月${stB.songsPerMonth.toFixed(1)}曲`,
        subB: stB.songsPerSess > 0 ? `1枠平均 ${stB.songsPerSess.toFixed(1)}曲` : '-',
        diff: fmtNumDiff(stA.songsPerMonth - stB.songsPerMonth, '曲/月', 1),
        actA: regAct(() => showSetlistDetailModal(`${yA}年 歌唱曲一覧`, (appData.setlist || []).filter(r => !isSetlistRowExcluded(r) && r.year === yA))),
        actB: regAct(() => showSetlistDetailModal(`${labelB} 歌唱曲一覧`, (appData.setlist || []).filter(r => !isSetlistRowExcluded(r) && poolB.includes(r.year))))
      },
      {
        title: 'コラボ共演人数',
        dispA: `${stA.collabCount}名`,
        subA: '内訳を見る ›',
        dispB: `${stB.collabCount}名`,
        subB: isSingleYearB ? '内訳を見る ›' : '年平均',
        diff: fmtNumDiff(stA.collabCount - stB.collabCount, '名', 0),
        actA: regAct(() => setArchiveInsightMode('repertoire')),
        actB: regAct(() => setArchiveInsightMode('repertoire'))
      }
    ];

    wrap.innerHTML = `
      <div class="divide-y divide-purple-200/40 text-xs">
        <div class="grid grid-cols-12 pb-1 text-[10.5px] font-bold text-slate-400 items-center">
          <div class="col-span-5">指標</div>
          <div class="col-span-3 text-right text-rose-600">${yA}年</div>
          <div class="col-span-4 text-right text-sky-600 truncate pl-2">${escapeHtml(labelB)}</div>
        </div>
        ${paceRows.map(r => {
          const clickA = r.actA ? `onclick="triggerArchiveInsightAction('${r.actA}')" class="col-span-3 text-right hover:bg-rose-50/50 rounded px-1 -mx-1 cursor-pointer transition"` : 'class="col-span-3 text-right"';
          const clickB = r.actB ? `onclick="triggerArchiveInsightAction('${r.actB}')" class="col-span-4 text-right pl-2 hover:bg-sky-50/50 rounded px-1 -mx-1 cursor-pointer transition"` : 'class="col-span-4 text-right pl-2"';
          return `<div class="py-1.5">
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
  // モード2：最高記録（厳選5項目・括弧説明なし・クリックで詳細）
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
          bestSub = `${bestM}月 · Full ${f} / Short ${s}`;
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

    const openMonthVideos = (yr, mo) => {
      openArchiveCombinedVideos(`${yr}年${mo}月 投稿動画一覧`, [yr], mo);
    };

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
        actA: mVidA.month ? regAct(() => openMonthVideos(yA, mVidA.month)) : '',
        actB: (isSingleYearB && mVidListB[0].month) ? regAct(() => openMonthVideos(yB, mVidListB[0].month)) : ''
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
        actA: debRowsA.length ? regAct(() => showSetlistDetailModal(`${yA}年 初披露曲一覧`, debRowsA)) : '',
        actB: (isSingleYearB && debRowsListB[0].length) ? regAct(() => showSetlistDetailModal(`${yB}年 初披露曲一覧`, debRowsListB[0])) : ''
      }
    ];

    wrap.innerHTML = `
      <div class="divide-y divide-purple-200/40 text-xs">
        <div class="grid grid-cols-12 pb-1 text-[10.5px] font-bold text-slate-400 items-center">
          <div class="col-span-4">項目</div>
          <div class="col-span-4 text-right text-rose-600">${yA}年</div>
          <div class="col-span-4 text-right text-sky-600 truncate pl-2">${escapeHtml(labelB)}</div>
        </div>
        ${recRows.map(r => {
          const winA = r.valA > r.valB;
          const winB = r.valB > r.valA;
          const clickA = r.actA ? `onclick="triggerArchiveInsightAction('${r.actA}')" class="col-span-4 text-right pl-1 hover:bg-rose-50/50 rounded px-1 -mx-1 cursor-pointer transition"` : 'class="col-span-4 text-right pl-1"';
          const clickB = r.actB ? `onclick="triggerArchiveInsightAction('${r.actB}')" class="col-span-4 text-right pl-2 hover:bg-sky-50/50 rounded px-1 -mx-1 cursor-pointer transition"` : 'class="col-span-4 text-right pl-2"';
          return `<div class="py-1.5">
            <div class="grid grid-cols-12 items-baseline">
              <div class="col-span-4 font-bold text-slate-700 truncate pr-1" title="${escapeHtml(r.title)}">${escapeHtml(r.title)}</div>
              <div ${clickA}>
                <div class="font-bold font-mono ${winA ? 'text-rose-600' : 'text-slate-800'}">${escapeHtml(r.dispA)}</div>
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
  // モード3：楽曲・共演（レパートリー3区分 ＋ コラボ相手3区分を全員分かりやすく表示）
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
    `${yA}年のみ歌唱した曲`,
    onlyASongs.flatMap(x => x.rows),
    { defaultView: 'song' }
  )) : '';
  const actShared = sharedSongs.length ? regAct(() => showSetlistDetailModal(
    `${yA}年・${labelB} 両方で歌唱した曲`,
    sharedSongs.flatMap(x => x.rowsA),
    { defaultView: 'song' }
  )) : '';
  const actOnlyB = onlyBSongs.length ? regAct(() => showSetlistDetailModal(
    `${labelB}のみ歌唱した曲`,
    onlyBSongs.flatMap(x => x.rows),
    { defaultView: 'song' }
  )) : '';

  const countsA = collectArchiveYearCollabCounts([yA]);
  const countsB = collectArchiveYearCollabCounts(poolB);
  const namesA = Object.keys(countsA);
  const namesB = Object.keys(countsB);
  const allCollabNames = Array.from(new Set([...namesA, ...namesB]));

  const sharedCollabs = allCollabNames
    .filter(n => (countsA[n] !== undefined) && (countsB[n] !== undefined))
    .sort((a, b) => ((countsA[b] || 0) + (countsB[b] || 0)) - ((countsA[a] || 0) + (countsB[a] || 0)) || a.localeCompare(b, 'ja'));
  const onlyACollabs = allCollabNames
    .filter(n => (countsA[n] !== undefined) && (countsB[n] === undefined))
    .sort((a, b) => (countsA[b] || 0) - (countsA[a] || 0) || a.localeCompare(b, 'ja'));
  const onlyBCollabs = allCollabNames
    .filter(n => (countsA[n] === undefined) && (countsB[n] !== undefined))
    .sort((a, b) => (countsB[b] || 0) - (countsB[a] || 0) || a.localeCompare(b, 'ja'));

  const renderPartnerTags = (arr, modeKey) => {
    if (!arr.length) return '<span class="text-[10px] text-slate-400">なし</span>';
    return arr.map(n => {
      const cA = countsA[n] || 0;
      const cB = countsB[n] || 0;
      const tip = modeKey === 'both'
        ? `${yA}年: ${cA}回 / ${labelB}: ${cB}回`
        : (modeKey === 'onlyA' ? `${yA}年: ${cA}回` : `${labelB}: ${cB}回`);
      const subCnt = modeKey === 'both'
        ? `${cA}/${cB}`
        : String(modeKey === 'onlyA' ? cA : cB);
      return `<button type="button" onclick="jumpExplorerToCollab('${escapeJsAttr(n)}')" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer" title="${escapeHtml(n)}（${escapeHtml(tip)}）"><span>${escapeHtml(n)}</span><span class="font-mono text-[9px] opacity-70">${escapeHtml(subCnt)}</span></button>`;
    }).join('');
  };

  wrap.innerHTML = `
    <div class="space-y-3 text-xs">
      <div class="space-y-1.5 pb-2.5 sec-divider-b">
        <div class="flex items-center justify-between text-[10.5px] font-bold text-slate-500">
          <span>歌唱レパートリー</span>
          <span class="font-mono text-slate-400">計${allSongKeys.size}曲</span>
        </div>
        <div class="grid grid-cols-3 gap-1.5 text-center">
          <button type="button" ${actOnlyA ? `onclick="triggerArchiveInsightAction('${actOnlyA}')"` : ''} class="py-1.5 px-1 rounded-[3px] border border-rose-200/80 hover:bg-rose-50/50 transition ${actOnlyA ? 'cursor-pointer' : 'opacity-60'}">
            <div class="text-[9.5px] font-bold text-rose-600 truncate">${yA}年のみ</div>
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

      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2 text-[10.5px] font-bold text-slate-500">
          <span>コラボ相手</span>
          <span class="font-mono"><span class="text-rose-600">${yA}年 ${namesA.length}名</span><span class="text-slate-300 mx-1">/</span><span class="text-sky-600">${escapeHtml(labelB)} ${namesB.length}名</span></span>
        </div>
        <div class="max-h-52 overflow-y-auto custom-scroll pr-0.5 space-y-2">
          <div class="space-y-1">
            <div class="flex items-center justify-between text-[10px]">
              <span class="font-bold text-indigo-600">両方で共演</span>
              <span class="font-mono font-bold text-slate-500">${sharedCollabs.length}名</span>
            </div>
            <div class="flex flex-wrap gap-1">${renderPartnerTags(sharedCollabs, 'both')}</div>
          </div>

          <div class="pt-1.5 border-t border-slate-100 space-y-1">
            <div class="flex items-center justify-between text-[10px]">
              <span class="font-bold text-rose-600">${yA}年のみ</span>
              <span class="font-mono font-bold text-slate-500">${onlyACollabs.length}名</span>
            </div>
            <div class="flex flex-wrap gap-1">${renderPartnerTags(onlyACollabs, 'onlyA')}</div>
          </div>

          <div class="pt-1.5 border-t border-slate-100 space-y-1">
            <div class="flex items-center justify-between text-[10px]">
              <span class="font-bold text-sky-600">${escapeHtml(labelB)}のみ</span>
              <span class="font-mono font-bold text-slate-500">${onlyBCollabs.length}名</span>
            </div>
            <div class="flex flex-wrap gap-1">${renderPartnerTags(onlyBCollabs, 'onlyB')}</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderArchiveYearlySummaryTable(yearsDesc, matrix) {
  const wrap = document.getElementById('archiveYearlySummaryTableWrap');
  if (!wrap) return;
  const yearsAsc = yearsDesc.slice().sort((a, b) => a - b);
  const rawCountsByYear = {};
  yearsAsc.forEach(y => { rawCountsByYear[y] = { streams: 0, full: 0, short: 0, songs: 0, events: 0 }; });
  (appData.streams || []).forEach(s => { if (s && rawCountsByYear[s.year]) rawCountsByYear[s.year].streams += 1; });
  (appData.fullVideos || []).forEach(v => { if (v && rawCountsByYear[v.year]) rawCountsByYear[v.year].full += 1; });
  (appData.shortVideos || []).forEach(v => { if (v && rawCountsByYear[v.year]) rawCountsByYear[v.year].short += 1; });
  (appData.setlist || []).forEach(r => { if (r && rawCountsByYear[r.year]) rawCountsByYear[r.year].songs += 1; });
  (appData.events || []).forEach(e => { if (e && rawCountsByYear[e.year]) rawCountsByYear[e.year].events += 1; });

  const rows = yearsAsc.map(y => {
    const m = matrix[y] || {}, raw = rawCountsByYear[y] || { streams: 0, full: 0, short: 0, songs: 0, events: 0 };
    const streams = (m.streams || []).reduce((a, b) => a + b, 0), hoursSec = (m.hoursSec || []).reduce((a, b) => a + b, 0);
    return { y, raw, hours: Math.round((hoursSec / 3600) * 10) / 10, avgSec: streams > 0 ? Math.round(hoursSec / streams) : 0, full: (m.full || []).reduce((a, b) => a + b, 0), short: (m.short || []).reduce((a, b) => a + b, 0), songs: (m.songs || []).reduce((a, b) => a + b, 0), events: (m.summaryEvents || m.events || []).reduce((a, b) => a + b, 0) };
  });
  const maxMap = {};
  ['hours', 'avgSec', 'full', 'short', 'songs', 'events'].forEach(k => { maxMap[k] = Math.max(0, ...rows.map(r => r[k])); });
  const cell = (val, maxVal, disp, hasRawData) => !hasRawData ? '<span class="font-sans text-[10px] text-slate-400">データなし</span>' : (val > 0 && val === maxVal ? `<span class="inline-flex items-center gap-0.5 font-black text-purple-700"><span>👑</span><span>${disp}</span></span>` : `<span class="text-slate-700">${disp}</span>`);

  wrap.innerHTML = `<table class="w-full text-[11px] text-right border-collapse"><thead class="bg-purple-50 text-purple-950"><tr><th class="py-1.5 px-2 text-left rounded-tl-lg whitespace-nowrap">年度</th><th class="py-1.5 px-2 whitespace-nowrap">総配信時間</th><th class="py-1.5 px-2 whitespace-nowrap">1回平均</th><th class="py-1.5 px-2 whitespace-nowrap">Full動画</th><th class="py-1.5 px-2 whitespace-nowrap">Short動画</th><th class="py-1.5 px-2 whitespace-nowrap">歌唱曲数</th><th class="py-1.5 px-2 rounded-tr-lg whitespace-nowrap" title="特典会を除くイベント回数">イベント*</th></tr></thead><tbody class="divide-y divide-slate-100 font-mono">${rows.slice().reverse().map(r => `<tr class="hover:bg-purple-50/40"><td class="py-1.5 px-2 text-left font-black text-slate-800 whitespace-nowrap">${r.y}年</td><td class="py-1.5 px-2 whitespace-nowrap">${cell(r.hours, maxMap.hours, `${r.hours.toFixed(1)}h`, r.raw.streams > 0)}</td><td class="py-1.5 px-2 whitespace-nowrap">${cell(r.avgSec, maxMap.avgSec, r.avgSec > 0 ? formatSecondsHMS(r.avgSec) : '0:00:00', r.raw.streams > 0)}</td><td class="py-1.5 px-2 whitespace-nowrap">${cell(r.full, maxMap.full, `${r.full}本`, r.raw.full > 0)}</td><td class="py-1.5 px-2 whitespace-nowrap">${cell(r.short, maxMap.short, `${r.short}本`, r.raw.short > 0)}</td><td class="py-1.5 px-2 whitespace-nowrap">${cell(r.songs, maxMap.songs, `${r.songs}曲`, r.raw.songs > 0)}</td><td class="py-1.5 px-2 whitespace-nowrap">${cell(r.events, maxMap.events, `${r.events}回`, r.raw.events > 0)}</td></tr>`).join('')}</tbody></table>`;
}
