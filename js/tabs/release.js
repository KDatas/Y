// =========================================================================
// 13.5 TAB: リリース（正方形ジャケット ＆ 収録曲⇔インデックス連携）
// =========================================================================
function setReleasePeriodScope(scope) {
  releasePeriodScope = scope === 'all' ? 'all' : 'year';
  renderReleaseSection();
}

function setReleaseViewMode(mode) {
  releaseViewMode = (mode === 'jacket' || mode === 'list') ? mode : 'card';
  ['card', 'jacket', 'list'].forEach(m => {
    const b = document.getElementById(`relViewBtn-${m}`);
    if (b) b.className = m === releaseViewMode ? 'seg-btn-on' : 'seg-btn-off';
  });
  const jkCtrls = document.getElementById('releaseJacketControls');
  if (jkCtrls) jkCtrls.classList.toggle('hidden', releaseViewMode !== 'jacket');
  renderReleaseBodyOnly();
}

function setReleaseJacketCols(cols) {
  releaseJacketCols = cols;
  [3, 4, 5].forEach(n => {
    const b = document.getElementById(`relJkColBtn-${n}`);
    if (b) b.className = n === cols ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderReleaseBodyOnly();
}

function setReleaseTypeFilter(tp) {
  releaseTypeFilter = tp || 'all';
  renderReleaseSection();
}

function getScopedReleases() {
  const all = Array.isArray(appData.releases) ? appData.releases : [];
  if (releasePeriodScope === 'year' && selectedYear !== 'all') {
    const y = Number(selectedYear);
    return all.filter(r => r && r.year === y);
  }
  return all.slice();
}

function buildReleaseSongActivityStatsMap() {
  const map = {};
  const ensure = (k) => {
    if (!map[k]) map[k] = { singCount: 0, hasFull: false, hasShort: false };
    return map[k];
  };
  (appData.setlist || []).forEach(r => {
    if (!r || isSetlistRowExcluded(r)) return;
    const k = normalizeSongCrossKey(r.title);
    if (k) ensure(k).singCount += 1;
  });
  (appData.fullVideos || []).forEach(v => {
    if (!v || isFullVideoExcluded(v)) return;
    const k = normalizeSongCrossKey(v.title);
    if (k) ensure(k).hasFull = true;
  });
  (appData.shortVideos || []).forEach(v => {
    if (!v || v.isExcluded) return;
    const k = normalizeSongCrossKey(v.title);
    if (k) ensure(k).hasShort = true;
  });
  return map;
}

function renderReleaseLogTypePills(scopedReleases) {
  const wrap = document.getElementById('releaseLogTypePills');
  if (!wrap) return;
  const counts = {};
  (scopedReleases || []).forEach(r => {
    const tp = String(r.type || 'Album').trim() || 'Album';
    counts[tp] = (counts[tp] || 0) + 1;
  });
  const types = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (releaseTypeFilter !== 'all' && !counts[releaseTypeFilter]) {
    releaseTypeFilter = 'all';
  }
  const activeCls = 'text-[11px] px-2.5 py-1 font-bold text-purple-700 border-b-2 border-purple-600 cursor-pointer whitespace-nowrap';
  const idleCls = 'text-[11px] px-2.5 py-1 font-bold text-slate-600 hover:text-purple-700 border-b-2 border-transparent cursor-pointer whitespace-nowrap';

  let html = `<button type="button" onclick="setReleaseTypeFilter('all')" class="${releaseTypeFilter === 'all' ? activeCls : idleCls}">すべて (${scopedReleases.length})</button>`;
  types.forEach(([tp, cnt]) => {
    const safeJs = escapeJsAttr(tp);
    html += `<button type="button" onclick="setReleaseTypeFilter('${safeJs}')" class="${releaseTypeFilter === tp ? activeCls : idleCls}">${escapeHtml(tp)} (${cnt})</button>`;
  });
  wrap.innerHTML = html;
}

function openSingleReleaseModal(uid) {
  const rel = (appData.releases || []).find(x => x && x._uid === uid);
  if (!rel) return;
  if (typeof showReleaseDetailModal === 'function') {
    showReleaseDetailModal(`${rel.dateStr} リリース詳細`, [rel]);
  }
}

function renderReleaseSection() {
  const bYear = document.getElementById('relScopeBtn-year');
  const bAll = document.getElementById('relScopeBtn-all');
  const effectiveAll = selectedYear === 'all' || releasePeriodScope === 'all';
  if (bYear) {
    bYear.textContent = selectedYear === 'all' ? '対象年のみ' : `${selectedYear}年のみ`;
    bYear.className = !effectiveAll ? 'seg-sm-on' : 'seg-sm-off';
    bYear.classList.toggle('hidden', selectedYear === 'all');
  }
  if (bAll) {
    bAll.className = effectiveAll ? 'seg-sm-on' : 'seg-sm-off';
  }

  ['card', 'jacket', 'list'].forEach(m => {
    const b = document.getElementById(`relViewBtn-${m}`);
    if (b) b.className = m === releaseViewMode ? 'seg-btn-on' : 'seg-btn-off';
  });
  [3, 4, 5].forEach(n => {
    const b = document.getElementById(`relJkColBtn-${n}`);
    if (b) b.className = n === releaseJacketCols ? 'seg-sm-on' : 'seg-sm-off';
  });
  const jkCtrls = document.getElementById('releaseJacketControls');
  if (jkCtrls) jkCtrls.classList.toggle('hidden', releaseViewMode !== 'jacket');

  const scoped = getScopedReleases();
  const validScoped = scoped.filter(r => !r.isExcluded);

  let totalTracks = 0;
  let cdOnlyTracks = 0;
  const uniqSongKeys = new Set();
  const typeMap = {};
  validScoped.forEach(r => {
    const tp = String(r.type || 'Album').trim() || 'Album';
    typeMap[tp] = (typeMap[tp] || 0) + 1;
    const tracks = getReleaseEffectiveTracks(r);
    totalTracks += tracks.length;
    tracks.forEach(t => {
      if (t.isCdOnly) cdOnlyTracks += 1;
      const k = normalizeSongCrossKey(t.title);
      if (k) uniqSongKeys.add(k);
    });
  });

  const kpiTotEl = document.getElementById('relKpiTotal');
  if (kpiTotEl) kpiTotEl.textContent = validScoped.length.toLocaleString();
  const kpiSongsEl = document.getElementById('relKpiSongs');
  if (kpiSongsEl) kpiSongsEl.textContent = totalTracks.toLocaleString();
  const kpiUniqEl = document.getElementById('relKpiUniqueSongs');
  if (kpiUniqEl) {
    const subMeta = [];
    if (totalTracks !== uniqSongKeys.size && uniqSongKeys.size > 0) subMeta.push(`ユニーク ${uniqSongKeys.size}曲`);
    if (cdOnlyTracks > 0) subMeta.push(`デジタル ${totalTracks - cdOnlyTracks} / CD限定 ${cdOnlyTracks}`);
    kpiUniqEl.textContent = subMeta.length ? `曲（${subMeta.join(' · ')}）` : '曲';
  }

  const typeEntries = Object.entries(typeMap).sort((a, b) => b[1] - a[1]);
  const badgesEl = document.getElementById('relTypeSummaryBadges');
  if (badgesEl) {
    badgesEl.innerHTML = typeEntries.length
      ? typeEntries.map(([tp, cnt]) => {
          const safeJs = escapeJsAttr(tp);
          return `<button type="button" onclick="setReleaseTypeFilter('${safeJs}')" class="inline-flex items-center gap-1.5 px-1.5 py-0.5 hover:underline cursor-pointer">${renderColoredBadge(tp, getReleaseTypeColor(tp))}<span class="text-xs font-bold font-mono text-slate-700">${cnt}作</span></button>`;
        }).join('<span class="text-slate-300">/</span>')
      : '<span class="text-xs text-slate-400">データなし</span>';
  }

  renderReleaseLogTypePills(scoped);
  renderReleaseBodyOnly();
}

function renderReleaseBodyOnly() {
  const container = document.getElementById('releaseBodyContainer');
  if (!container) return;

  const scoped = getScopedReleases();
  const q = (document.getElementById('releaseSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();
  const sortDir = (sortOrders && sortOrders.release) || 'desc';

  const filtered = scoped
    .filter(r => {
      if (!r) return false;
      const tp = String(r.type || 'Album').trim() || 'Album';
      if (releaseTypeFilter !== 'all' && tp !== releaseTypeFilter) return false;
      if (q) {
        const tracks = getReleaseEffectiveTracks(r);
        const hay = [
          r.title, tp, r.dateStr, r.collab, r.illustrator, r.note,
          ...tracks.map(t => `${t.title} ${t.composer || ''} ${t.collab || ''} ${t.isCdOnly ? 'cd限定 cdのみ' : 'デジタル 配信'}`)
        ].filter(Boolean).join(' ').normalize('NFKC').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => sortDir === 'desc'
      ? String(b.sortKey || '').localeCompare(String(a.sortKey || ''))
      : String(a.sortKey || '').localeCompare(String(b.sortKey || ''))
    );

  const allCount = Array.isArray(appData.releases) ? appData.releases.length : 0;
  if (!filtered.length) {
    if (allCount === 0) {
      container.innerHTML = `<div class="py-14 text-center space-y-2.5 sec-table-wrap">
        <div class="text-xs text-slate-400">登録済みのリリースがまだありません</div>
        <div>
          <button type="button" onclick="openCreateModal('release')" class="px-3.5 py-1.5 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer">＋ リリースを新規登録（正方形ジャケット対応）</button>
        </div>
      </div>`;
    } else if (releasePeriodScope === 'year' && selectedYear !== 'all' && scoped.length === 0) {
      container.innerHTML = `<div class="py-12 text-center space-y-2 sec-table-wrap">
        <div class="text-xs text-slate-400">${escapeHtml(String(selectedYear))}年のリリースデータはありません（他年度に計${allCount}作登録済）</div>
        <div>
          <button type="button" onclick="setReleasePeriodScope('all')" class="px-3 py-1 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold cursor-pointer">全期間のリリース (${allCount}作) を表示</button>
        </div>
      </div>`;
    } else {
      container.innerHTML = '<div class="py-12 text-center text-xs text-slate-400 sec-table-wrap">該当するリリースデータがありません</div>';
    }
    return;
  }

  const songStatsMap = buildReleaseSongActivityStatsMap();

  // -----------------------------------------------------------------------
  // モード1：カード表示（1:1正方形ジャケット ＋ クレジット ＋ 収録曲リスト）
  // -----------------------------------------------------------------------
  if (releaseViewMode === 'card') {
    container.innerHTML = `<div class="divide-y divide-purple-200/55 sec-table-wrap">
      ${filtered.map(rel => {
        const isExcl = !!rel.isExcluded;
        const cleanTitle = cleanSingleLineField(rel.title || '(無題)');
        const tp = String(rel.type || 'Album').trim() || 'Album';
        const tpCol = getReleaseTypeColor(tp);
        const tracks = getReleaseEffectiveTracks(rel);
        const urlStr = String(rel.url || '').trim();
        const illusts = splitPersonNames(rel.illustrator || '').filter(n => n && !/^(-|－)$/.test(n));
        const relCollabs = splitPersonNames(rel.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));

        const buildSongActivityBadges = (songName) => {
          const sk = normalizeSongCrossKey(songName);
          const st = sk ? songStatsMap[sk] : null;
          const b = [];
          if (st && st.hasFull) b.push(`<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 text-purple-700 border border-purple-200 text-[9.5px] font-bold shrink-0">Full</span>`);
          if (st && st.hasShort) b.push(`<span class="px-1.5 py-0.5 rounded-[2px] bg-sky-50 text-sky-700 border border-sky-200 text-[9.5px] font-bold shrink-0">Short</span>`);
          if (st && st.singCount > 0) b.push(`<span class="px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-700 border border-amber-200/80 text-[9.5px] font-bold font-mono shrink-0">歌唱 ${st.singCount}</span>`);
          return b.join('');
        };

        // 1曲のみのリリース（Single・1曲参加Compilation等）は情報が重複しないようシンプルに収録曲情報のみを表示
        if (tracks.length === 1) {
          const tr = tracks[0];
          const songTitle = tr.title || cleanTitle;
          const composers = splitPersonNames(tr.composer || '').filter(n => n && !/^(-|－)$/.test(n));
          const mergedCollabs = Array.from(new Set([
            ...splitPersonNames(tr.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n)),
            ...relCollabs
          ]));
          const singleMetaParts = [];
          if (composers.length) {
            singleMetaParts.push(`<span class="inline-flex items-center gap-1 text-[11px] text-slate-500"><span>Music:</span>${composers.map(c =>
              `<button type="button" onclick="jumpExplorerToCreator('${escapeJsAttr(c)}', 'music')" class="font-bold text-slate-700 hover:text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`
            ).join('<span>, </span>')}</span>`);
          }
          if (illusts.length) {
            singleMetaParts.push(`<span class="inline-flex items-center gap-1 text-[11px] text-slate-500"><span>Illustration:</span>${illusts.map(c =>
              `<button type="button" onclick="jumpExplorerToCreator('${escapeJsAttr(c)}', 'illustration')" class="font-bold text-slate-700 hover:text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`
            ).join('<span>, </span>')}</span>`);
          }
          if (mergedCollabs.length) {
            singleMetaParts.push(`<span class="inline-flex flex-wrap items-center gap-1">${mergedCollabs.map(p =>
              `<button type="button" onclick="jumpExplorerToCollab('${escapeJsAttr(p)}')" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer">${escapeHtml(p)} ▸</button>`
            ).join('')}</span>`);
          }
          if (rel.note) {
            singleMetaParts.push(`<span class="text-[11px] text-slate-500">${escapeHtml(rel.note)}</span>`);
          }
          const singleBadgesHtml = buildSongActivityBadges(songTitle);

          return `<div class="py-4 px-2 flex flex-col sm:flex-row items-start sm:items-center gap-4 ${isExcl ? 'opacity-70' : ''}">
            <div class="shrink-0">
              ${renderReleaseThumbHtml(rel.thumb, songTitle, rel.thumbPos, rel._uid, 'w-28 h-28 sm:w-32 sm:h-32', urlStr)}
            </div>
            <div class="min-w-0 flex-1 w-full">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-mono text-xs font-bold text-slate-500">${escapeHtml(rel.dateStr || '')}</span>
                  ${renderColoredBadge(tp, tpCol)}
                  ${renderReleaseTrackEditionBadge(tr.isCdOnly, false)}
                </div>
                <div class="flex items-center gap-1.5">
                  ${urlStr ? `<a href="${escapeHtml(urlStr)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-[3px] bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-[10.5px] font-bold whitespace-nowrap">特設・配信リンク ↗</a>` : ''}
                  <button type="button" onclick="openEditModal('release', '${escapeJsAttr(rel._uid)}')" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-slate-500 hover:text-purple-700 cursor-pointer whitespace-nowrap">編集</button>
                </div>
              </div>

              <div class="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <button type="button" onclick="jumpExplorerToSong('${escapeJsAttr(songTitle)}')" class="text-sm sm:text-base font-bold text-slate-900 hover:text-purple-700 hover:underline text-left break-words cursor-pointer" title="「${escapeHtml(songTitle)}」の楽曲カルテを開く">
                  ${renderExcludedTitleHtml(songTitle, isExcl, '回数除外')}
                </button>
                ${singleBadgesHtml ? `<div class="flex items-center gap-1 shrink-0">${singleBadgesHtml}</div>` : ''}
              </div>

              ${singleMetaParts.length ? `<div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">${singleMetaParts.join('')}</div>` : ''}
            </div>
          </div>`;
        }

        const creditsParts = [];
        if (illusts.length) {
          creditsParts.push(`<span class="inline-flex items-center gap-1 text-[11px] text-slate-500"><span>Illustration:</span>${illusts.map(c =>
            `<button type="button" onclick="jumpExplorerToCreator('${escapeJsAttr(c)}', 'illustration')" class="font-bold text-slate-700 hover:text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`
          ).join('<span>, </span>')}</span>`);
        }
        if (relCollabs.length) {
          creditsParts.push(`<span class="inline-flex flex-wrap items-center gap-1">${relCollabs.map(p =>
            `<button type="button" onclick="jumpExplorerToCollab('${escapeJsAttr(p)}')" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer">${escapeHtml(p)} ▸</button>`
          ).join('')}</span>`);
        }
        if (rel.note) {
          creditsParts.push(`<span class="text-[11px] text-slate-500">${escapeHtml(rel.note)}</span>`);
        }

        const trackRowsHtml = tracks.length
          ? `<div class="mt-2.5 pt-2 border-t border-slate-100">
              <div class="text-[10.5px] font-bold text-slate-400 mb-1">収録曲</div>
              <div class="grid grid-cols-1 ${tracks.length >= 4 ? 'md:grid-cols-2 md:gap-x-6' : ''} divide-y divide-slate-100/80">
                ${tracks.map((tr, idx) => {
                  const ordLbl = formatReleaseTrackOrderLabel(tr.order, idx + 1).replace(/^Tr\./, '');
                  const trCollabs = splitPersonNames(tr.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
                  const badgesHtml = buildSongActivityBadges(tr.title);
                  return `<div class="py-1.5 px-1 flex items-center justify-between gap-2 hover:bg-purple-50/40 transition">
                    <div class="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
                      <span class="w-6 font-mono text-[10.5px] font-bold text-slate-400 text-right shrink-0">${escapeHtml(ordLbl)}</span>
                      <button type="button" onclick="jumpExplorerToSong('${escapeJsAttr(tr.title)}')" class="font-bold text-xs text-slate-800 hover:text-purple-700 hover:underline text-left truncate cursor-pointer" title="「${escapeHtml(tr.title)}」の楽曲カルテを開く">${escapeHtml(tr.title)}</button>
                      ${renderReleaseTrackEditionBadge(tr.isCdOnly, false)}
                      ${tr.composer ? `<span class="text-[10px] text-slate-400">Music: ${escapeHtml(tr.composer)}</span>` : ''}
                      ${trCollabs.map(p => `<button type="button" onclick="jumpExplorerToCollab('${escapeJsAttr(p)}')" class="px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer">${escapeHtml(p)}</button>`).join('')}
                    </div>
                    <div class="flex items-center gap-1 shrink-0">${badgesHtml}</div>
                  </div>`;
                }).join('')}
              </div>
            </div>`
          : '';

        return `<div class="py-4 px-2 flex flex-col sm:flex-row items-start gap-4 ${isExcl ? 'opacity-70' : ''}">
          <div class="shrink-0">
            ${renderReleaseThumbHtml(rel.thumb, cleanTitle, rel.thumbPos, rel._uid, 'w-28 h-28 sm:w-36 sm:h-36', urlStr)}
          </div>
          <div class="min-w-0 flex-1 w-full">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-mono text-xs font-bold text-slate-500">${escapeHtml(rel.dateStr || '')}</span>
                ${renderColoredBadge(tp, tpCol)}
                ${(() => {
                  if (!tracks.length) return '';
                  const cdCnt = tracks.filter(t => t.isCdOnly).length;
                  const digCnt = tracks.length - cdCnt;
                  const brk = cdCnt > 0 ? (digCnt > 0 ? `（デジタル${digCnt}・CD限定${cdCnt}）` : '（CD限定）') : '';
                  return `<span class="text-[11px] font-mono font-bold text-slate-400">全${tracks.length}曲${brk}</span>`;
                })()}
              </div>
              <div class="flex items-center gap-1.5">
                ${urlStr ? `<a href="${escapeHtml(urlStr)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-[3px] bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-[10.5px] font-bold whitespace-nowrap">特設・配信リンク ↗</a>` : ''}
                <button type="button" onclick="openEditModal('release', '${escapeJsAttr(rel._uid)}')" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-slate-500 hover:text-purple-700 cursor-pointer whitespace-nowrap">編集</button>
              </div>
            </div>

            <h3 class="mt-1 text-sm sm:text-base font-bold text-slate-900 break-words">
              ${renderExcludedTitleHtml(cleanTitle, isExcl, '回数除外')}
            </h3>

            ${creditsParts.length ? `<div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">${creditsParts.join('')}</div>` : ''}
            ${trackRowsHtml}
          </div>
        </div>`;
      }).join('')}
    </div>`;
    return;
  }

  // -----------------------------------------------------------------------
  // モード2：ジャケットグリッド表示（1:1 正方形ジャケット一覧）
  // -----------------------------------------------------------------------
  if (releaseViewMode === 'jacket') {
    const gridColsCls = releaseJacketCols === 3
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-3'
      : (releaseJacketCols === 5
          ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-5'
          : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4');

    container.innerHTML = `<div class="grid ${gridColsCls} gap-4 pt-1">
      ${filtered.map(rel => {
        const isExcl = !!rel.isExcluded;
        const tracks = getReleaseEffectiveTracks(rel);
        const isSingleTrack = tracks.length === 1;
        const dispTitle = isSingleTrack ? (tracks[0].title || cleanSingleLineField(rel.title || '(無題)')) : cleanSingleLineField(rel.title || '(無題)');
        const safeTitle = escapeHtml(dispTitle);
        const tp = String(rel.type || 'Album').trim() || 'Album';
        const tpCol = getReleaseTypeColor(tp);
        const thumbSrc = String(rel.thumb || '').trim();
        const posStyle = rel.thumbPos ? `object-position:${normalizeThumbPos(rel.thumbPos)};` : '';
        const allCollabs = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
        const subParts = [
          tracks.length >= 2 ? `${tracks.length}曲` : '',
          (isSingleTrack && tracks[0].composer) ? `Music:${tracks[0].composer}` : '',
          allCollabs.length ? `参加:${allCollabs.join(', ')}` : '',
          rel.illustrator ? `Illust:${rel.illustrator}` : ''
        ].filter(Boolean).join(' · ');

        const imgArea = thumbSrc
          ? `<img src="${escapeHtml(thumbSrc)}" alt="${safeTitle}" loading="lazy" style="${posStyle}" class="group-hover:scale-105 transition duration-300" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
             <div class="hidden absolute inset-0 flex flex-col items-center justify-center mv-thumb-fallback">
               <span class="text-xs font-bold opacity-80">${escapeHtml(tp)}</span>
             </div>`
          : `<div class="absolute inset-0 flex flex-col items-center justify-center mv-thumb-fallback">
               <span class="text-xs font-bold opacity-80">${escapeHtml(tp)}</span>
             </div>`;

        return `<div onclick="openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="group mv-gallery-card cursor-pointer flex flex-col ${isExcl ? 'opacity-70' : ''}" title="クリックで詳細を表示">
          <div class="rel-jacket-box shrink-0">
            ${imgArea}
            ${isExcl ? `<div class="absolute inset-0 mv-excl-overlay flex items-center justify-center"><span class="px-2 py-0.5 rounded-[2px] bg-slate-900/75 text-white text-[10px] font-bold">回数除外</span></div>` : ''}
            <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-[2px] text-[10px] font-extrabold text-white shadow-sm" style="background-color:${tpCol};">${escapeHtml(tp)}</span>
            <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-[2px] bg-slate-900/70 text-white text-[10px] font-mono font-bold">${escapeHtml(rel.dateStr || '')}</span>
            ${tracks.length >= 2 ? `<span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-[2px] bg-slate-900/75 text-white text-[10px] font-mono font-bold">${tracks.length}曲</span>` : ''}
          </div>
          <div class="pt-2 px-0.5">
            <div class="text-xs leading-snug log-title-clamp ${isExcl ? 'line-through text-slate-400 font-semibold' : 'font-extrabold text-slate-800'}" title="${safeTitle}">${safeTitle}</div>
            ${subParts ? `<div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(subParts)}">${escapeHtml(subParts)}</div>` : ''}
          </div>
        </div>`;
      }).join('')}
    </div>`;
    return;
  }

  // -----------------------------------------------------------------------
  // モード3：リスト表示（正方形ミニサムネ付き一覧表）
  // -----------------------------------------------------------------------
  container.innerHTML = `<div class="sec-table-wrap">
    <div class="overflow-x-auto max-h-[70vh] custom-scroll">
      <table class="w-full text-xs text-left">
        <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
          <tr>
            <th class="py-2 px-3 w-16"></th>
            <th class="py-2 px-3 cursor-pointer hover:bg-purple-100" onclick="toggleSortOrder('release')">リリース日 ⇅</th>
            <th class="py-2 px-3">タイトル</th>
            <th class="py-2 px-3">種別</th>
            <th class="py-2 px-3">収録曲</th>
            <th class="py-2 px-3">クレジット / リンク</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${filtered.map(rel => {
            const isExcl = !!rel.isExcluded;
            const tracks = getReleaseEffectiveTracks(rel);
            const isSingleTrack = tracks.length === 1;
            const dispTitle = isSingleTrack ? (tracks[0].title || cleanSingleLineField(rel.title || '(無題)')) : cleanSingleLineField(rel.title || '(無題)');
            const tp = String(rel.type || 'Album').trim() || 'Album';
            const tpCol = getReleaseTypeColor(tp);
            const urlStr = String(rel.url || '').trim();
            const trackPreview = tracks.slice(0, 3).map(t => t.title).join(' / ') + (tracks.length > 3 ? ` ほか${tracks.length - 3}曲` : '');
            const allCollabs = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
            const credText = [
              (isSingleTrack && tracks[0].composer) ? `Music:${tracks[0].composer}` : '',
              rel.illustrator ? `Illust:${rel.illustrator}` : '',
              allCollabs.length ? `参加:${allCollabs.join(', ')}` : '',
              rel.note || ''
            ].filter(Boolean).join(' · ');

            return `<tr onclick="openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="hover:bg-purple-50/40 cursor-pointer transition ${isExcl ? 'opacity-65' : ''}" title="クリックで詳細を表示">
              <td class="py-1.5 px-3 w-16 whitespace-nowrap">${renderReleaseThumbHtml(rel.thumb, dispTitle, rel.thumbPos, rel._uid, 'w-12 h-12', urlStr)}</td>
              <td class="py-1.5 px-3 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(rel.dateStr || '')}</td>
              <td class="py-1.5 px-3 font-bold text-slate-800 log-title-cell">
                <div class="log-title-clamp" title="${escapeHtml(dispTitle)}">${renderExcludedTitleHtml(dispTitle, isExcl, '回数除外')}</div>
              </td>
              <td class="py-1.5 px-3 whitespace-nowrap">${renderColoredBadge(tp, tpCol)}</td>
              <td class="py-1.5 px-3 text-slate-600">
                ${(() => {
                  if (!tracks.length) return '<span class="text-slate-300">-</span>';
                  if (isSingleTrack) {
                    return `<div class="flex items-center gap-1 font-mono text-[11px] text-slate-500"><span>1曲</span>${renderReleaseTrackEditionBadge(tracks[0].isCdOnly, false)}</div>`;
                  }
                  const cdCnt = tracks.filter(t => t.isCdOnly).length;
                  const cdNote = cdCnt > 0 ? ` <span class="text-[10px] font-sans text-amber-600">(CD限定${cdCnt})</span>` : '';
                  return `<div class="font-bold text-purple-700 font-mono text-[11px]">${tracks.length}曲${cdNote}</div><div class="text-[10px] text-slate-400 truncate max-w-[16rem]" title="${escapeHtml(tracks.map(t => t.title + (t.isCdOnly ? ' [CD限定]' : '')).join(' / '))}">${escapeHtml(trackPreview)}</div>`;
                })()}
              </td>
              <td class="py-1.5 px-3 whitespace-nowrap text-[11px] text-slate-500">
                <div class="flex items-center gap-2">
                  ${credText ? `<span class="truncate max-w-[14rem]" title="${escapeHtml(credText)}">${escapeHtml(credText)}</span>` : '<span class="text-slate-300">-</span>'}
                  ${urlStr ? `<a href="${escapeHtml(urlStr)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="px-2 py-0.5 rounded-[2px] bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 text-[10px] font-bold">開く ↗</a>` : ''}
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}
