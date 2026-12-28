// =========================================================================
// リリースタブ（1行コンパクト操作バー・種別チェックボックス複数選択・カード/ジャケット/リスト）v160
// =========================================================================
const RELEASE_TYPE_OPTIONS_ORDER = [
  'Album', 'Full Album', 'Mini Album', 'EP', 'Single', 'Digital', 'Digital Single', 'Compilation', 'Blu-ray / DVD', 'Other'
];

function getReleaseNormalizedType(rel) {
  return String((rel && rel.type) || 'Album').trim() || 'Album';
}

function getReleasePeriodScopedList() {
  const all = (Array.isArray(appData.releases) ? appData.releases : []).filter(r => r && !r.isExcluded);
  if (releasePeriodScope === 'year' && typeof isAllYearsSelected === 'function' && !isAllYearsSelected()) {
    const ySet = new Set(getSelectedYearsList());
    return all.filter(r => ySet.has(Number(r.year)));
  }
  return all;
}

function syncLegacyReleaseTypeFilterVar() {
  if (typeof selectedReleaseTypes === 'undefined') return;
  releaseTypeFilter = selectedReleaseTypes.size === 1 ? Array.from(selectedReleaseTypes)[0] : 'all';
}

function setReleasePeriodScope(scope) {
  releasePeriodScope = scope === 'all' ? 'all' : 'year';
  renderReleaseSection();
}

function setReleaseViewMode(mode) {
  releaseViewMode = ['card', 'jacket', 'list'].includes(mode) ? mode : 'card';
  ['card', 'jacket', 'list'].forEach(m => {
    const b = document.getElementById(`relViewBtn-${m}`);
    if (b) b.className = m === releaseViewMode ? 'seg-btn-on' : 'seg-btn-off';
  });
  const jkCtrl = document.getElementById('releaseJacketControls');
  if (jkCtrl) jkCtrl.classList.toggle('hidden', releaseViewMode !== 'jacket');
  renderReleaseBodyOnly();
}

function setReleaseJacketCols(cols) {
  releaseJacketCols = [4, 5, 6].includes(Number(cols)) ? Number(cols) : 5;
  [4, 5, 6].forEach(n => {
    const b = document.getElementById(`relJkColBtn-${n}`);
    if (b) b.className = n === releaseJacketCols ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderReleaseBodyOnly();
}

function setReleaseGalleryCols(cols) {
  setReleaseJacketCols(cols);
}

function setReleaseTypeFilter(typeVal) {
  if (typeof selectedReleaseTypes !== 'undefined') {
    selectedReleaseTypes.clear();
    if (typeVal && typeVal !== 'all') {
      String(typeVal).split(',').map(s => s.trim()).filter(Boolean).forEach(t => selectedReleaseTypes.add(t));
    }
  }
  syncLegacyReleaseTypeFilterVar();
  renderReleaseBodyOnly();
}

function toggleReleaseTypeFilterMenu(ev) {
  if (ev) ev.stopPropagation();
  const menu = document.getElementById('relTypeFilterMenu');
  if (menu) menu.classList.toggle('hidden');
}

function toggleReleaseTypeOption(tp) {
  if (!tp || typeof selectedReleaseTypes === 'undefined') return;
  if (selectedReleaseTypes.has(tp)) selectedReleaseTypes.delete(tp);
  else selectedReleaseTypes.add(tp);
  syncLegacyReleaseTypeFilterVar();
  renderReleaseBodyOnly();
}

function selectAllReleaseTypes() {
  if (typeof selectedReleaseTypes === 'undefined') return;
  const checkboxes = document.querySelectorAll('#relTypeFilterList input[type="checkbox"][data-rel-type]');
  selectedReleaseTypes.clear();
  checkboxes.forEach(cb => {
    if (cb.dataset.relType) selectedReleaseTypes.add(cb.dataset.relType);
  });
  syncLegacyReleaseTypeFilterVar();
  renderReleaseBodyOnly();
}

function clearReleaseTypes() {
  if (typeof selectedReleaseTypes !== 'undefined') selectedReleaseTypes.clear();
  syncLegacyReleaseTypeFilterVar();
  renderReleaseBodyOnly();
}

document.addEventListener('click', (ev) => {
  const wrap = document.getElementById('relTypeFilterWrap');
  const menu = document.getElementById('relTypeFilterMenu');
  if (menu && !menu.classList.contains('hidden') && wrap && !wrap.contains(ev.target)) {
    menu.classList.add('hidden');
  }
});

function openSingleReleaseModal(uid) {
  const item = (appData.releases || []).find(r => r && r._uid === uid);
  if (!item) return;
  const trs = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(item) : [];
  const dispTitle = (trs.length === 1 && trs[0].title)
    ? cleanSingleLineField(trs[0].title)
    : cleanSingleLineField(item.title || 'リリース詳細');
  if (typeof showReleaseDetailModal === 'function') {
    showReleaseDetailModal(dispTitle, [item]);
  } else if (typeof openDirectRecordDetail === 'function') {
    openDirectRecordDetail('release', item);
  }
}

function renderReleaseTypeFilterUI(periodList) {
  const selSet = typeof selectedReleaseTypes !== 'undefined' ? selectedReleaseTypes : new Set();
  const counts = {};
  periodList.forEach(r => {
    const tp = getReleaseNormalizedType(r);
    counts[tp] = (counts[tp] || 0) + 1;
  });

  const baseAlways = new Set(['Album', 'Mini Album', 'EP', 'Single']);
  const availableTypes = RELEASE_TYPE_OPTIONS_ORDER.filter(tp => baseAlways.has(tp) || (counts[tp] || 0) > 0 || selSet.has(tp));
  Object.keys(counts).forEach(tp => {
    if (!availableTypes.includes(tp)) availableTypes.push(tp);
  });

  const listEl = document.getElementById('relTypeFilterList');
  if (listEl) {
    listEl.innerHTML = availableTypes.map(tp => {
      const checked = selSet.has(tp);
      const col = typeof getReleaseTypeColor === 'function' ? getReleaseTypeColor(tp) : '#b05ca6';
      const dotCol = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(col) : col;
      const cnt = counts[tp] || 0;
      return `<label class="flex items-center justify-between gap-2 px-2 py-1 rounded-md hover:bg-purple-50 cursor-pointer select-none">
        <span class="inline-flex items-center gap-1.5 min-w-0">
          <input type="checkbox" data-rel-type="${escapeHtml(tp)}" ${checked ? 'checked' : ''} onchange="toggleReleaseTypeOption('${escapeJsAttr(tp)}')" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
          <span class="w-2 h-2 rounded-[1.5px] shrink-0" style="background-color:${dotCol};"></span>
          <span class="font-bold text-slate-700 truncate">${escapeHtml(tp)}</span>
        </span>
        <span class="font-mono text-[10px] text-slate-400 shrink-0">${cnt}</span>
      </label>`;
    }).join('');
  }

  const btn = document.getElementById('relTypeFilterBtn');
  const btnTxt = document.getElementById('relTypeFilterBtnText');
  const selCnt = selSet.size;
  if (btnTxt) {
    btnTxt.textContent = selCnt === 0
      ? 'すべての種別'
      : (selCnt === 1 ? `種別: ${Array.from(selSet)[0]}` : `種別 (${selCnt}件)`);
  }
  if (btn) {
    btn.className = selCnt > 0
      ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-600 text-[11px] font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer whitespace-nowrap'
      : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-200 text-[11px] font-bold text-slate-700 bg-white hover:bg-purple-50 cursor-pointer whitespace-nowrap';
  }
}

function renderReleaseSection() {
  if (typeof selectedReleaseTypes !== 'undefined' && releaseTypeFilter && releaseTypeFilter !== 'all' && selectedReleaseTypes.size === 0) {
    String(releaseTypeFilter).split(',').map(s => s.trim()).filter(Boolean).forEach(t => selectedReleaseTypes.add(t));
  }

  const scopeYearBtn = document.getElementById('relScopeBtn-year');
  const scopeAllBtn = document.getElementById('relScopeBtn-all');
  if (scopeYearBtn) {
    const yLbl = (typeof isAllYearsSelected === 'function' && isAllYearsSelected())
      ? '対象年連動'
      : `${typeof formatSelectedYearsLabel === 'function' ? formatSelectedYearsLabel() : selectedYear}のみ`;
    scopeYearBtn.textContent = yLbl;
    scopeYearBtn.className = releasePeriodScope === 'year' ? 'seg-sm-on' : 'seg-sm-off';
  }
  if (scopeAllBtn) scopeAllBtn.className = releasePeriodScope === 'all' ? 'seg-sm-on' : 'seg-sm-off';

  ['card', 'jacket', 'list'].forEach(m => {
    const b = document.getElementById(`relViewBtn-${m}`);
    if (b) b.className = m === releaseViewMode ? 'seg-btn-on' : 'seg-btn-off';
  });
  [4, 5, 6].forEach(n => {
    const b = document.getElementById(`relJkColBtn-${n}`);
    if (b) b.className = n === releaseJacketCols ? 'seg-sm-on' : 'seg-sm-off';
  });
  const jkCtrl = document.getElementById('releaseJacketControls');
  if (jkCtrl) jkCtrl.classList.toggle('hidden', releaseViewMode !== 'jacket');

  renderReleaseBodyOnly();
}

function renderReleaseBodyOnly() {
  const periodList = getReleasePeriodScopedList();
  renderReleaseTypeFilterUI(periodList);

  const selSet = typeof selectedReleaseTypes !== 'undefined' ? selectedReleaseTypes : new Set();
  const typeFiltered = selSet.size > 0
    ? periodList.filter(r => selSet.has(getReleaseNormalizedType(r)))
    : periodList;

  const q = (document.getElementById('releaseSearchInput')?.value || '').trim().toLowerCase();
  const searched = q
    ? typeFiltered.filter(r => {
        const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(r) : [];
        const trHay = tracks.map(t => `${t.title || ''} ${t.composer || ''} ${t.collab || ''} ${t.comment || ''} ${t.isCdOnly ? 'cd限定' : 'デジタル'}`).join(' ');
        const hay = `${r.title || ''} ${r.type || ''} ${r.illustrator || ''} ${r.note || ''} ${r.dateStr || ''} ${trHay}`.toLowerCase();
        return hay.includes(q);
      })
    : typeFiltered;

  const order = (sortOrders && sortOrders.release) || 'desc';
  const sortBtn = document.getElementById('sortBtn-release');
  if (sortBtn) sortBtn.textContent = order === 'asc' ? '日付：昇順 ↑' : '日付：降順 ↓';

  const sorted = searched.slice().sort((a, b) => {
    const skA = String(a.sortKey || '');
    const skB = String(b.sortKey || '');
    return order === 'asc' ? skA.localeCompare(skB) : skB.localeCompare(skA);
  });

  const totalSongs = sorted.reduce((acc, r) => acc + (typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(r).length : 0), 0);
  const cntBadge = document.getElementById('relFilteredCountBadge');
  if (cntBadge) cntBadge.textContent = `${sorted.length}作 · ${totalSongs}曲`;

  const container = document.getElementById('releaseBodyContainer');
  if (!container) return;

  if (!sorted.length) {
    container.innerHTML = '<div class="py-12 text-center text-xs text-slate-400">条件に一致するリリース作品がありません</div>';
    return;
  }

  if (releaseViewMode === 'jacket') {
    const gridCls = releaseJacketCols === 4
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4'
      : (releaseJacketCols === 6
          ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5'
          : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5');

    container.innerHTML = `<div class="max-h-[74vh] overflow-y-auto custom-scroll pr-1">
      <div class="grid ${gridCls}">
        ${sorted.map(rel => {
          const uid = escapeJsAttr(rel._uid);
          const tp = getReleaseNormalizedType(rel);
          const tpCol = getReleaseTypeColor(tp);
          const tracks = getReleaseEffectiveTracks(rel);
          const isSingle = tracks.length === 1;
          const dispTitle = (isSingle && tracks[0].title) ? cleanSingleLineField(tracks[0].title) : cleanSingleLineField(rel.title || '(無題)');
          const posStyle = rel.thumbPos ? `object-position:${normalizeThumbPos(rel.thumbPos)};` : '';
          const thumbSrc = String(rel.thumb || '').trim();
          return `<div onclick="openSingleReleaseModal('${uid}')" class="group mv-gallery-card cursor-pointer transition">
            <div class="rel-jacket-box">
              ${thumbSrc
                ? `<img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(dispTitle)}" loading="lazy" style="${posStyle}" class="group-hover:scale-105 transition duration-300" />`
                : `<div class="absolute inset-0 flex items-center justify-center bg-fuchsia-50/70 text-[11px] font-bold text-fuchsia-700">RELEASE</div>`}
              <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9.5px] font-bold text-white shadow-xs" style="background-color:${tpCol};">${escapeHtml(tp)}</span>
              <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-slate-900/75 text-white font-mono text-[9.5px] font-bold">${escapeHtml(rel.dateStr || '')}</span>
              ${tracks.length >= 2 ? `<span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 bg-slate-900/75 text-white font-mono text-[9.5px] font-bold">全${tracks.length}曲</span>` : ''}
            </div>
            <div>
              <div class="log-title-clamp font-bold text-xs text-slate-800 group-hover:text-purple-700" title="${escapeHtml(dispTitle)}">${escapeHtml(dispTitle)}</div>
              <div class="mt-0.5 text-[10px] text-slate-400 truncate">${escapeHtml([tp, tracks.length ? `${tracks.length}曲` : '', rel.note || ''].filter(Boolean).join(' · '))}</div>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
    return;
  }

  if (releaseViewMode === 'list') {
    container.innerHTML = `<div class="sec-table-wrap">
      <div class="overflow-x-auto max-h-[74vh] custom-scroll">
        <table class="w-full text-[11px] text-left">
          <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
            <tr>
              <th class="py-2 px-2.5 w-16"></th>
              <th class="py-2 px-2.5 cursor-pointer hover:bg-purple-100" onclick="toggleSortOrder('release')">リリース日 ⇅</th>
              <th class="py-2 px-2.5">種別</th>
              <th class="py-2 px-2.5">タイトル</th>
              <th class="py-2 px-2.5 text-right">収録曲</th>
              <th class="py-2 px-2.5">参加 / クレジット / メモ</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${sorted.map(rel => {
              const uid = escapeJsAttr(rel._uid);
              const tp = getReleaseNormalizedType(rel);
              const tracks = getReleaseEffectiveTracks(rel);
              const dispTitle = (tracks.length === 1 && tracks[0].title) ? cleanSingleLineField(tracks[0].title) : cleanSingleLineField(rel.title || '(無題)');
              const relUrl = String(rel.url || '').trim();
              const partners = getReleaseCollabPartners(rel);
              const metaParts = [
                partners.length ? renderCollabPartnerBadge(partners.join(', ')) : '',
                rel.illustrator ? `<span class="text-slate-500">Illust: ${escapeHtml(rel.illustrator)}</span>` : '',
                rel.note ? `<span class="text-slate-500">${escapeHtml(rel.note)}</span>` : ''
              ].filter(Boolean);
              return `<tr onclick="openSingleReleaseModal('${uid}')" class="hover:bg-purple-50/40 cursor-pointer transition">
                <td class="py-1.5 px-2.5 w-16 whitespace-nowrap">${renderReleaseThumbHtml(rel.thumb, dispTitle, rel.thumbPos, rel._uid, 'w-11 h-11', relUrl)}</td>
                <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(rel.dateStr || '')}</td>
                <td class="py-1.5 px-2.5 whitespace-nowrap">${renderColoredBadge(tp, getReleaseTypeColor(tp))}</td>
                <td class="py-1.5 px-2.5 log-title-cell font-bold text-slate-800">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    ${relUrl
                      ? `<a href="${escapeHtml(relUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline">${escapeHtml(dispTitle)} <span class="text-[10px] text-purple-500">↗</span></a>`
                      : `<span>${escapeHtml(dispTitle)}</span>`}
                    ${tracks.length === 1 ? renderReleaseTrackEditionBadge(tracks[0].isCdOnly, false) : ''}
                  </div>
                </td>
                <td class="py-1.5 px-2.5 font-mono font-bold text-right text-purple-700 whitespace-nowrap">${tracks.length}曲 ›</td>
                <td class="py-1.5 px-2.5 text-slate-500">${metaParts.length ? `<div class="flex flex-wrap items-center gap-1.5">${metaParts.join('')}</div>` : '<span class="text-slate-300">-</span>'}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
    return;
  }

  // カード表示（正方形ジャケット ＋ 作品情報 ＋ 2列収録曲グリッド）
  container.innerHTML = `<div class="divide-y divide-purple-100/80 sec-table-wrap px-1">
    ${sorted.map(rel => {
      const uid = escapeJsAttr(rel._uid);
      const tp = getReleaseNormalizedType(rel);
      const tpCol = getReleaseTypeColor(tp);
      const tracks = getReleaseEffectiveTracks(rel);
      const isSingle = tracks.length === 1;
      const cleanRelTitle = cleanSingleLineField(rel.title || '(無題)');
      const dispTitle = (isSingle && tracks[0].title) ? cleanSingleLineField(tracks[0].title) : cleanRelTitle;
      const relUrl = String(rel.url || '').trim();
      const illusts = splitPersonNames(rel.illustrator || '').filter(n => n && !/^(-|－)$/.test(n));
      const singleComposers = isSingle ? splitPersonNames(tracks[0].composer || '').filter(n => n && !/^(-|－)$/.test(n)) : [];
      const singleCollabs = isSingle
        ? splitPersonNames(tracks[0].collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n))
        : [];
      const useTwoCol = tracks.length >= 4;
      const isEvenTracks = tracks.length % 2 === 0;

      return `<article class="py-4 px-2 space-y-3">
        <div class="flex flex-col sm:flex-row items-start gap-3.5">
          ${renderReleaseThumbHtml(rel.thumb, dispTitle, rel.thumbPos, rel._uid, 'w-24 h-24 sm:w-28 sm:h-28', relUrl)}
          <div class="min-w-0 flex-1 space-y-1.5 w-full">
            <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <div class="flex items-center gap-2 flex-wrap min-w-0">
                <button type="button" onclick="openSingleReleaseModal('${uid}')" class="text-sm sm:text-base font-bold text-slate-900 hover:text-purple-700 hover:underline text-left cursor-pointer break-words">${escapeHtml(dispTitle)}</button>
                ${isSingle ? renderReleaseTrackEditionBadge(tracks[0].isCdOnly, false) : ''}
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
                <span class="font-mono text-xs font-bold text-slate-500">${escapeHtml(rel.dateStr || '')}</span>
                ${renderColoredBadge(tp, tpCol)}
                ${tracks.length >= 2 ? `<span class="text-xs font-mono font-bold text-slate-400">全${tracks.length}曲</span>` : ''}
              </div>
            </div>

            ${(singleComposers.length || illusts.length || rel.note) ? `<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              ${singleComposers.length ? `<span><span class="text-slate-400">Music:</span> ${singleComposers.map(c => `<button type="button" onclick="jumpExplorerToCreator('${escapeJsAttr(c)}', 'music')" class="font-bold text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`).join(', ')}</span>` : ''}
              ${illusts.length ? `<span><span class="text-slate-400">Illust:</span> ${illusts.map(c => `<button type="button" onclick="jumpExplorerToCreator('${escapeJsAttr(c)}', 'illustration')" class="font-bold text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`).join(', ')}</span>` : ''}
              ${rel.note ? `<span class="text-slate-500">${escapeHtml(rel.note)}</span>` : ''}
            </div>` : ''}

            ${singleCollabs.length ? `<div class="flex flex-wrap items-center gap-1 text-xs"><span class="text-slate-400 mr-0.5">コラボ:</span>${singleCollabs.map(p => `<button type="button" onclick="jumpExplorerToCollab('${escapeJsAttr(p)}')" class="px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer">${escapeHtml(p)} ▸</button>`).join('')}</div>` : ''}
            ${(isSingle && tracks[0].comment) ? `<div class="px-2.5 py-1 rounded-[2px] rel-track-comment-box text-xs leading-relaxed break-words">${escapeHtml(tracks[0].comment)}</div>` : ''}

            <div class="pt-0.5 flex flex-wrap items-center gap-2">
              ${relUrl ? `<a href="${escapeHtml(relUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold">特設・配信ページ ↗</a>` : ''}
              ${isSingle
                ? `<button type="button" onclick="jumpExplorerToSong('${escapeJsAttr(dispTitle)}')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-[11px] font-bold cursor-pointer">楽曲カルテ ▸</button>`
                : `<button type="button" onclick="openSingleReleaseModal('${uid}')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-purple-800 text-[11px] font-bold cursor-pointer">詳細モーダル ›</button>`}
            </div>
          </div>
        </div>

        ${tracks.length >= 2 ? `<div class="rel-track-grid grid grid-cols-1 ${useTwoCol ? `md:grid-cols-2 md:gap-x-6 rel-track-grid-2col${isEvenTracks ? ' is-even' : ''}` : ''}">
          ${tracks.map((tr, idx) => {
            const ordLbl = formatReleaseTrackOrderLabel(tr.order, idx + 1);
            const trCollabs = splitPersonNames(tr.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
            const trComposers = splitPersonNames(tr.composer || '').filter(n => n && !/^(-|－)$/.test(n));
            return `<div class="rel-track-row py-1.5 px-1.5 flex items-start justify-between gap-2 hover:bg-purple-50/40">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 min-w-0 flex-wrap">
                  <span class="w-9 font-mono text-[10.5px] font-bold text-purple-600 shrink-0">${escapeHtml(ordLbl)}</span>
                  <button type="button" onclick="jumpExplorerToSong('${escapeJsAttr(tr.title)}')" class="font-bold text-xs text-slate-800 hover:text-purple-700 hover:underline text-left cursor-pointer">${escapeHtml(tr.title)}</button>
                  ${renderReleaseTrackEditionBadge(tr.isCdOnly, false)}
                  ${trComposers.length ? `<span class="text-[10px] text-slate-400">Music: ${trComposers.map(c => `<button type="button" onclick="jumpExplorerToCreator('${escapeJsAttr(c)}', 'music')" class="hover:text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`).join(', ')}</span>` : ''}
                  ${trCollabs.map(p => `<button type="button" onclick="jumpExplorerToCollab('${escapeJsAttr(p)}')" class="px-1.5 py-0 rounded-[2px] text-[9.5px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer">${escapeHtml(p)} ▸</button>`).join('')}
                </div>
                ${tr.comment ? `<div class="ml-11 mt-1 px-2 py-0.5 rounded-[2px] rel-track-comment-box text-[10.5px] leading-relaxed break-words">${escapeHtml(tr.comment)}</div>` : ''}
              </div>
              <button type="button" onclick="jumpExplorerToSong('${escapeJsAttr(tr.title)}')" class="text-[10px] font-bold text-purple-700 hover:underline shrink-0 cursor-pointer pt-0.5">カルテ ▸</button>
            </div>`;
          }).join('')}
        </div>` : ''}
      </article>`;
    }).join('')}
  </div>`;
}
