// =========================================================================
// 13.5 TAB: リリース（ディスコグラフィ・正方形ジャケット ＆ 曲ごとのコメント・インデックス連携）
// =========================================================================
function getReleaseScopedBaseList() {
  const allList = Array.isArray(appData.releases) ? appData.releases : [];
  if (releasePeriodScope === 'year' && !isAllYearsSelected()) {
    return filterBySelectedYear(allList);
  }
  return allList.slice();
}

function setReleasePeriodScope(scope) {
  releasePeriodScope = scope === 'all' ? 'all' : 'year';
  renderReleaseSection();
}

function setReleaseViewMode(mode) {
  releaseViewMode = (mode === 'jacket' || mode === 'list') ? mode : 'card';
  renderReleaseSection();
}

function setReleaseJacketCols(cols) {
  releaseJacketCols = (cols === 4 || cols === 6) ? cols : 5;
  [4, 5, 6].forEach(n => {
    const b = document.getElementById(`relJkColBtn-${n}`);
    if (b) b.className = n === releaseJacketCols ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderReleaseBodyOnly();
}

function setReleaseTypeFilter(tp) {
  releaseTypeFilter = tp || 'all';
  renderReleaseSection();
}

function openReleaseTypeModal(tp) {
  const scoped = getReleaseScopedBaseList();
  const matched = scoped.filter(r => String(r.type || 'Album').trim() === tp);
  showReleaseDetailModal(`リリース種別「${tp}」一覧`, matched);
}

function openSingleReleaseModal(uid) {
  const rel = (appData.releases || []).find(r => r && r._uid === uid);
  if (!rel) return;
  showReleaseDetailModal(`${rel.dateStr || ''} リリース詳細`, [rel]);
}

function renderReleaseSection() {
  const scopeBtnYear = document.getElementById('relScopeBtn-year');
  const scopeBtnAll = document.getElementById('relScopeBtn-all');
  if (scopeBtnYear) {
    scopeBtnYear.textContent = isAllYearsSelected() ? '対象年' : `${formatSelectedYearsLabel(true)}のみ`;
    scopeBtnYear.className = releasePeriodScope === 'year' ? 'seg-sm-on' : 'seg-sm-off';
  }
  if (scopeBtnAll) {
    scopeBtnAll.className = releasePeriodScope === 'all' ? 'seg-sm-on' : 'seg-sm-off';
  }

  ['card', 'jacket', 'list'].forEach(m => {
    const b = document.getElementById(`relViewBtn-${m}`);
    if (b) b.className = releaseViewMode === m ? 'seg-btn-on' : 'seg-btn-off';
  });

  const jkCtrl = document.getElementById('releaseJacketControls');
  if (jkCtrl) jkCtrl.classList.toggle('hidden', releaseViewMode !== 'jacket');
  [4, 5, 6].forEach(n => {
    const b = document.getElementById(`relJkColBtn-${n}`);
    if (b) b.className = n === releaseJacketCols ? 'seg-sm-on' : 'seg-sm-off';
  });

  const sortBtn = document.getElementById('sortBtn-release');
  if (sortBtn) {
    sortBtn.textContent = sortOrders.release === 'desc' ? '日付：降順 ↓' : '日付：昇順 ↑';
  }

  const scopedAll = getReleaseScopedBaseList();
  const validReleases = scopedAll.filter(r => r && !r.isExcluded);

  let totalTrackCnt = 0;
  const uniqSongKeys = new Set();
  const typeCounts = {};

  validReleases.forEach(rel => {
    const tp = String(rel.type || 'Album').trim() || 'Album';
    typeCounts[tp] = (typeCounts[tp] || 0) + 1;
    const tracks = getReleaseEffectiveTracks(rel);
    totalTrackCnt += tracks.length;
    tracks.forEach(tr => {
      const k = normalizeSongCrossKey(tr.title);
      if (k) uniqSongKeys.add(k);
    });
  });

  const kpiTotalEl = document.getElementById('relKpiTotal');
  if (kpiTotalEl) kpiTotalEl.textContent = String(validReleases.length);

  const kpiSongsEl = document.getElementById('relKpiSongs');
  if (kpiSongsEl) kpiSongsEl.textContent = String(totalTrackCnt);

  const kpiUniqEl = document.getElementById('relKpiUniqueSongs');
  if (kpiUniqEl) {
    kpiUniqEl.textContent = (uniqSongKeys.size > 0 && uniqSongKeys.size !== totalTrackCnt)
      ? `曲（${uniqSongKeys.size}種）`
      : '曲';
  }

  const typeEntries = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
  const badgesEl = document.getElementById('relTypeSummaryBadges');
  if (badgesEl) {
    badgesEl.innerHTML = typeEntries.length
      ? typeEntries.map(([tp, cnt]) => {
          const safeTp = escapeJsAttr(tp);
          return `<button type="button" onclick="openReleaseTypeModal('${safeTp}')" class="inline-flex items-center gap-1.5 px-1.5 py-0.5 hover:underline cursor-pointer">${renderColoredBadge(tp, getReleaseTypeColor(tp))}<span class="text-xs font-bold font-mono text-slate-700">${cnt}作</span></button>`;
        }).join('<span class="text-slate-300">/</span>')
      : '<span class="text-xs text-slate-400">データなし</span>';
  }

  const allTypeCounts = {};
  scopedAll.forEach(rel => {
    if (!rel) return;
    const tp = String(rel.type || 'Album').trim() || 'Album';
    allTypeCounts[tp] = (allTypeCounts[tp] || 0) + 1;
  });
  if (releaseTypeFilter !== 'all' && !allTypeCounts[releaseTypeFilter]) {
    releaseTypeFilter = 'all';
  }

  const pillsEl = document.getElementById('releaseLogTypePills');
  if (pillsEl) {
    const pillEntries = Object.entries(allTypeCounts).sort((a, b) => b[1] - a[1]);
    const allActive = releaseTypeFilter === 'all';
    let pHtml = `<button type="button" onclick="setReleaseTypeFilter('all')" class="px-2 py-1 text-[11px] font-bold border-b-2 ${allActive ? 'text-purple-700 border-purple-600' : 'text-slate-600 border-transparent hover:text-purple-700'} cursor-pointer">すべて (${scopedAll.length})</button>`;
    pillEntries.forEach(([tp, cnt]) => {
      const active = releaseTypeFilter === tp;
      const c = getReleaseTypeColor(tp);
      const dc = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(c) : c;
      const bdr = active ? `border-bottom:2px solid ${dc};` : 'border-bottom:2px solid transparent; opacity:0.75;';
      pHtml += `<button type="button" onclick="setReleaseTypeFilter('${escapeJsAttr(tp)}')" class="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold hover:opacity-100 cursor-pointer" style="${bdr}">${renderColoredBadge(tp, c)}<span class="font-mono text-slate-500">(${cnt})</span></button>`;
    });
    pillsEl.innerHTML = pHtml;
  }

  renderReleaseBodyOnly();
}

function renderReleaseBodyOnly() {
  const container = document.getElementById('releaseBodyContainer');
  if (!container) return;

  const scopedAll = getReleaseScopedBaseList();
  const qRaw = (document.getElementById('releaseSearchInput')?.value || '').trim();
  const qTokens = qRaw.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);

  const filtered = scopedAll.filter(rel => {
    if (!rel) return false;
    const tp = String(rel.type || 'Album').trim() || 'Album';
    if (releaseTypeFilter !== 'all' && tp !== releaseTypeFilter) return false;
    if (qTokens.length > 0) {
      const tracks = getReleaseEffectiveTracks(rel);
      const trHay = tracks.map(t => `${t.title || ''} ${t.composer || ''} ${t.collab || ''} ${t.comment || ''} ${t.isCdOnly ? 'cd限定' : 'デジタル'}`).join(' ');
      const hay = `${rel.title || ''} ${tp} ${rel.dateStr || ''} ${rel.illustrator || ''} ${rel.note || ''} ${trHay}`.normalize('NFKC').toLowerCase();
      if (!qTokens.every(tok => hay.includes(tok))) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const skA = String(a.sortKey || '');
    const skB = String(b.sortKey || '');
    return sortOrders.release === 'desc' ? skB.localeCompare(skA) : skA.localeCompare(skB);
  });

  if (!filtered.length) {
    container.innerHTML = `<div class="py-12 text-center text-xs text-slate-400">該当するリリース作品がありません</div>`;
    return;
  }

  if (releaseViewMode === 'jacket') {
    container.innerHTML = renderReleaseJacketGridHtml(filtered);
  } else if (releaseViewMode === 'list') {
    container.innerHTML = renderReleaseListTableHtml(filtered);
  } else {
    container.innerHTML = renderReleaseCardsHtml(filtered);
  }
}

function renderReleaseCardsHtml(items) {
  return `<div class="divide-y divide-slate-200/70 dark:divide-purple-900/30">
    ${items.map(rel => {
      const excl = !!rel.isExcluded;
      const cleanTitle = cleanSingleLineField(rel.title || '(無題)');
      const tp = String(rel.type || 'Album').trim() || 'Album';
      const tpCol = getReleaseTypeColor(tp);
      const urlStr = String(rel.url || '').trim();
      const tracks = getReleaseEffectiveTracks(rel);
      const isSingleTrack = tracks.length === 1;
      const singleSongTitle = isSingleTrack ? (tracks[0].title || cleanTitle) : cleanTitle;
      const illusts = splitPersonNames(rel.illustrator || '').filter(n => n && !/^(-|－)$/.test(n));
      const singleComposers = isSingleTrack ? splitPersonNames(tracks[0].composer || '').filter(n => n && !/^(-|－)$/.test(n)) : [];
      const singleCollabs = isSingleTrack
        ? splitPersonNames(tracks[0].collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n))
        : [];
      const singleComment = isSingleTrack ? cleanSingleLineField(tracks[0].comment || '') : '';
      const use2Col = tracks.length >= 4;
      const isEven = tracks.length % 2 === 0;

      const trackListHtml = tracks.length >= 2 ? `
        <div class="pt-2.5 mt-2 sec-divider-t">
          <div class="rel-track-grid ${use2Col ? `rel-track-grid-2col grid grid-cols-1 md:grid-cols-2 gap-x-6${isEven ? ' is-even' : ''}` : 'grid grid-cols-1'}">
            ${tracks.map((tr, idx) => {
              const ordLbl = formatReleaseTrackOrderLabel(tr.order, idx + 1);
              const trComposers = splitPersonNames(tr.composer || '').filter(n => n && !/^(-|－)$/.test(n));
              const trCollabs = splitPersonNames(tr.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
              const trComment = cleanSingleLineField(tr.comment || '');
              return `<div class="rel-track-row py-1.5 px-1 hover:bg-purple-50/40 transition">
                <div class="flex items-baseline justify-between gap-2 min-w-0">
                  <div class="flex items-baseline gap-2 min-w-0 flex-1 flex-wrap">
                    <span class="w-9 font-mono text-[10.5px] font-bold text-purple-600 shrink-0">${escapeHtml(ordLbl)}</span>
                    <button type="button" onclick="jumpExplorerToSong('${escapeJsAttr(tr.title)}')" class="text-xs font-bold text-slate-800 hover:text-purple-700 hover:underline text-left cursor-pointer break-words" title="「${escapeHtml(tr.title)}」の楽曲カルテを開く">${escapeHtml(tr.title)}</button>
                    ${renderReleaseTrackEditionBadge(tr.isCdOnly, false)}
                    ${trCollabs.length ? trCollabs.map(p => `<button type="button" onclick="jumpExplorerToCollab('${escapeJsAttr(p)}')" class="px-1.5 py-0 rounded-[2px] text-[9.5px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer">${escapeHtml(p)}</button>`).join('') : ''}
                  </div>
                  ${trComposers.length ? `<div class="text-[10px] text-slate-400 shrink-0 truncate max-w-[10rem]" title="Music: ${escapeHtml(trComposers.join(', '))}">Music: ${trComposers.map(c => `<button type="button" onclick="jumpExplorerToCreator('${escapeJsAttr(c)}', 'music')" class="hover:text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`).join(', ')}</div>` : ''}
                </div>
                ${trComment ? `<div class="ml-11 mt-1 px-2 py-0.5 rounded-[2px] rel-track-comment-box text-[10.5px] leading-relaxed break-words">${escapeHtml(trComment)}</div>` : ''}
              </div>`;
            }).join('')}
          </div>
        </div>
      ` : '';

      return `<article class="py-4 first:pt-1 ${excl ? 'opacity-65' : ''}">
        <div class="flex flex-col sm:flex-row items-start gap-4">
          ${renderReleaseThumbHtml(rel.thumb, singleSongTitle, rel.thumbPos, rel._uid, 'w-28 h-28 sm:w-36 sm:h-36', urlStr)}
          <div class="min-w-0 flex-1 w-full">
            <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <div class="flex items-center gap-2 flex-wrap min-w-0">
                <h3 class="text-sm sm:text-base font-bold text-slate-900 break-words">
                  <button type="button" onclick="openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="hover:text-purple-700 hover:underline text-left cursor-pointer">${renderExcludedTitleHtml(singleSongTitle, excl, '回数除外')}</button>
                </h3>
                ${isSingleTrack ? renderReleaseTrackEditionBadge(tracks[0].isCdOnly, false) : ''}
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
                <span class="font-mono text-xs font-bold text-slate-500">${escapeHtml(rel.dateStr || '')}</span>
                ${renderColoredBadge(tp, tpCol)}
                ${tracks.length >= 2 ? `<span class="text-xs font-mono font-bold text-slate-400">全${tracks.length}曲</span>` : ''}
              </div>
            </div>

            ${(singleComposers.length || illusts.length || singleCollabs.length || rel.note || urlStr || isSingleTrack) ? `
              <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                ${singleComposers.length ? `<span><span class="text-slate-400">Music:</span> ${singleComposers.map(c => `<button type="button" onclick="jumpExplorerToCreator('${escapeJsAttr(c)}', 'music')" class="font-bold text-slate-700 hover:text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`).join(', ')}</span>` : ''}
                ${illusts.length ? `<span><span class="text-slate-400">Illust:</span> ${illusts.map(c => `<button type="button" onclick="jumpExplorerToCreator('${escapeJsAttr(c)}', 'illustration')" class="font-bold text-slate-700 hover:text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`).join(', ')}</span>` : ''}
                ${singleCollabs.length ? `<span class="inline-flex flex-wrap items-center gap-1"><span class="text-slate-400">コラボ:</span>${singleCollabs.map(p => `<button type="button" onclick="jumpExplorerToCollab('${escapeJsAttr(p)}')" class="px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer">${escapeHtml(p)} ▸</button>`).join('')}</span>` : ''}
                ${rel.note ? `<span class="text-slate-500">${escapeHtml(rel.note)}</span>` : ''}
                <span class="inline-flex items-center gap-2 ml-auto">
                  ${isSingleTrack ? `<button type="button" onclick="jumpExplorerToSong('${escapeJsAttr(singleSongTitle)}')" class="text-[11px] font-bold text-purple-700 hover:underline cursor-pointer">楽曲カルテ ▸</button>` : ''}
                  ${urlStr ? `<a href="${escapeHtml(urlStr)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-bold text-purple-700 hover:underline">特設・配信 ↗</a>` : ''}
                </span>
              </div>
            ` : ''}

            ${singleComment ? `<div class="mt-2 px-2.5 py-1 rounded-[2px] rel-track-comment-box text-[11px] leading-relaxed break-words">${escapeHtml(singleComment)}</div>` : ''}
            ${trackListHtml}
          </div>
        </div>
      </article>`;
    }).join('')}
  </div>`;
}

function renderReleaseJacketGridHtml(items) {
  const gridColsCls = releaseJacketCols === 4
    ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
    : (releaseJacketCols === 6
      ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6'
      : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5');

  return `<div class="grid ${gridColsCls} gap-3.5">
    ${items.map(rel => {
      const excl = !!rel.isExcluded;
      const cleanTitle = cleanSingleLineField(rel.title || '(無題)');
      const tp = String(rel.type || 'Album').trim() || 'Album';
      const tpCol = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(getReleaseTypeColor(tp)) : getReleaseTypeColor(tp);
      const tracks = getReleaseEffectiveTracks(rel);
      const dispTitle = (tracks.length === 1 && tracks[0].title) ? tracks[0].title : cleanTitle;
      const safeTitle = escapeHtml(dispTitle);
      const src = String(rel.thumb || '').trim();
      const posStyle = rel.thumbPos ? `object-position:${normalizeThumbPos(rel.thumbPos)};` : '';

      const imgHtml = src
        ? `<img src="${escapeHtml(src)}" alt="${safeTitle}" loading="lazy" style="${posStyle}" class="group-hover:scale-105 transition duration-300" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
           <div class="hidden absolute inset-0 flex items-center justify-center bg-fuchsia-50/80 dark:bg-purple-950/50 text-xs font-bold text-fuchsia-700">RELEASE</div>`
        : `<div class="absolute inset-0 flex items-center justify-center bg-fuchsia-50/80 dark:bg-purple-950/50 text-xs font-bold text-fuchsia-700">RELEASE</div>`;

      return `<div onclick="openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="group mv-gallery-card overflow-hidden bg-white border border-purple-100/90 hover:border-purple-300 shadow-xs hover:shadow-md transition cursor-pointer flex flex-col ${excl ? 'opacity-65' : ''}">
        <div class="rel-jacket-box">
          ${imgHtml}
          <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shadow-xs" style="background-color:${tpCol};">${escapeHtml(tp)}</span>
          ${tracks.length >= 2 ? `<span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-mono font-bold">${tracks.length}曲</span>` : ''}
        </div>
        <div class="p-2.5 flex-1">
          <div class="text-[10px] font-mono text-slate-400">${escapeHtml(rel.dateStr || '')}</div>
          <div class="text-xs leading-snug log-title-clamp mt-0.5 ${excl ? 'line-through text-slate-400 font-semibold' : 'font-extrabold text-slate-800'}" title="${safeTitle}">${safeTitle}</div>
        </div>
      </div>`;
    }).join('')}
  </div>`;
}

function renderReleaseListTableHtml(items) {
  return `<div class="sec-table-wrap">
    <div class="overflow-x-auto max-h-[72vh] custom-scroll">
      <table class="w-full text-xs text-left">
        <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
          <tr>
            <th class="py-2 px-2 w-16"></th>
            <th class="py-2 px-2.5 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleSortOrder('release')">リリース日 ⇅</th>
            <th class="py-2 px-2.5">種別</th>
            <th class="py-2 px-2.5">タイトル</th>
            <th class="py-2 px-2.5">収録曲 / クレジット</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${items.map(rel => {
            const excl = !!rel.isExcluded;
            const cleanTitle = cleanSingleLineField(rel.title || '(無題)');
            const tp = String(rel.type || 'Album').trim() || 'Album';
            const urlStr = String(rel.url || '').trim();
            const tracks = getReleaseEffectiveTracks(rel);
            const dispTitle = (tracks.length === 1 && tracks[0].title) ? tracks[0].title : cleanTitle;
            const collabs = getReleaseCollabPartners(rel);
            const commentCnt = tracks.filter(t => t.comment).length;
            const titleInner = renderExcludedTitleHtml(dispTitle, excl, '回数除外');

            return `<tr onclick="openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="hover:bg-purple-50/40 cursor-pointer ${excl ? 'opacity-65' : ''}">
              <td class="py-1.5 px-2 w-16 whitespace-nowrap">${renderReleaseThumbHtml(rel.thumb, dispTitle, rel.thumbPos, rel._uid, 'w-12 h-12', urlStr)}</td>
              <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(rel.dateStr || '')}</td>
              <td class="py-1.5 px-2.5 whitespace-nowrap">${renderColoredBadge(tp, getReleaseTypeColor(tp))}</td>
              <td class="py-1.5 px-2.5 detail-title-cell font-bold text-slate-800">
                <div>${urlStr ? `<a href="${escapeHtml(urlStr)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline">${titleInner} <span class="text-[10px] text-purple-500">↗</span></a>` : titleInner}</div>
                ${rel.note ? `<div class="text-[10px] font-normal text-slate-400 mt-0.5">${escapeHtml(rel.note)}</div>` : ''}
              </td>
              <td class="py-1.5 px-2.5 text-slate-600 whitespace-nowrap">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-mono font-bold text-purple-700">${tracks.length}曲</span>
                  ${commentCnt > 0 ? `<span class="px-1.5 py-0 rounded-[2px] bg-purple-50 text-purple-700 border border-purple-200/70 text-[9.5px] font-bold">曲コメント×${commentCnt}</span>` : ''}
                  ${rel.illustrator ? `<span class="text-[10.5px] text-slate-400">Illust: ${escapeHtml(rel.illustrator)}</span>` : ''}
                  ${collabs.length ? renderCollabPartnerBadge(collabs.join(', ')) : ''}
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}
