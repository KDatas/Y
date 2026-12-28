// =========================================================================
// 15. ソート切替・詳細モーダル・データ編集モーダル
// =========================================================================
function toggleSortOrder(key) {
  sortOrders[key] = sortOrders[key] === 'desc' ? 'asc' : 'desc';
  const btn = document.getElementById(`sortBtn-${key}`);
  if (btn) {
    btn.textContent = sortOrders[key] === 'desc' ? '日付：降順 ↓' : '日付：昇順 ↑';
  }
  if (key === 'event') renderEventTable();
  else if (key === 'full' || key === 'short') renderMusicTablesOnly();
  else if (key === 'stream') { streamLogSortBy = 'date'; updateStreamDurationSortBtn(); renderStreamLogsTable(); }
  else if (key === 'setlist') filterSetlistDisplay();
  else if (key === 'setlistLog') renderSetlistLogsTable();
  else if (key === 'release' && typeof renderReleaseBodyOnly === 'function') renderReleaseBodyOnly();
  else if (key === 'youtube' && typeof renderYoutubeBodyOnly === 'function') renderYoutubeBodyOnly();
}

function openDetailModal(title, countText, bodyHtml) {
  if (!detailModalState || detailModalState.kind !== 'release' || !Array.isArray(detailModalState.list) || detailModalState.list.length !== 1) {
    window._activeSingleReleaseModalUid = '';
  }
  document.getElementById('detailModalTitle').textContent = title;
  document.getElementById('detailModalCount').textContent = countText;
  document.getElementById('detailModalBody').innerHTML = bodyHtml;
  document.getElementById('detailModal').classList.remove('hidden');
}

window._activeSingleReleaseModalUid = '';

function closeDetailModal() {
  window._activeSingleReleaseModalUid = '';
  document.getElementById('detailModal').classList.add('hidden');
}

function closeImageLightbox() {
  const lb = document.getElementById('imageLightboxOverlay');
  if (lb) lb.classList.add('hidden');
}

function returnToUniqueSongsModal() {
  if (typeof window.__routerBackFromDetailHistory === 'function' && window.__routerBackFromDetailHistory()) {
    return;
  }
  renderUniqueSongsDetailModal(true);
}

function findRecordForLightbox(recordUid, src, linkUrl) {
  if (recordUid) {
    const pools = [
      ['full', appData.fullVideos || []],
      ['short', appData.shortVideos || []],
      ['stream', appData.streams || []],
      ['event', appData.events || []],
      ['release', appData.releases || []],
      ['record', appData.records || []],
      ['notice', appData.notices || []],
      ['youtube', appData.youtubeVideos || []]
    ];
    for (const [kind, arr] of pools) {
      const hit = arr.find(x => x && x._uid === recordUid);
      if (hit) return { kind, item: hit };
    }
  }
  if (linkUrl) {
    const fv = (appData.fullVideos || []).find(x => x && String(x.url || '').trim() === linkUrl);
    if (fv) return { kind: 'full', item: fv };
    const sv = (appData.shortVideos || []).find(x => x && String(x.url || '').trim() === linkUrl);
    if (sv) return { kind: 'short', item: sv };
    const yv = (appData.youtubeVideos || []).find(x => x && String(x.url || '').trim() === linkUrl);
    if (yv) return { kind: 'youtube', item: yv };
    const st = (appData.streams || []).find(x => x && String(x.url || '').trim() === linkUrl);
    if (st) return { kind: 'stream', item: st };
    const ev = (appData.events || []).find(x => x && String(x.url || '').trim() === linkUrl);
    if (ev) return { kind: 'event', item: ev };
  }
  if (src) {
    const st = (appData.streams || []).find(x => x && String(x.thumb || '').trim() === src);
    if (st) return { kind: 'stream', item: st };
    const ev = (appData.events || []).find(x => x && String(x.thumb || '').trim() === src);
    if (ev) return { kind: 'event', item: ev };
    const rel = (appData.releases || []).find(x => x && String(x.thumb || '').trim() === src);
    if (rel) return { kind: 'release', item: rel };
    const rec = (appData.records || []).find(x => x && String(x.thumb || '').trim() === src);
    if (rec) return { kind: 'record', item: rec };
    const ntc = (appData.notices || []).find(x => x && String(x.thumb || '').trim() === src);
    if (ntc) return { kind: 'notice', item: ntc };
  }
  return null;
}

function buildLightboxCreditsHtml(found) {
  if (!found || !found.item) return { subMeta: '', creditsHtml: '', extraHtml: '' };
  const { kind, item } = found;
  const cleanVal = v => {
    const s = String(v || '').trim();
    return (!s || s === '-' || s === '－') ? '' : s;
  };
  const credits = [];
  let subParts = [];
  let extraHtml = '';

  if (kind === 'full') {
    subParts = [item.dateStr, item.type || 'Solo', cleanVal(item.platform)].filter(Boolean);
    if (isFullVideoExcluded(item)) subParts.push('回数除外');
    const comp = cleanVal(item.composer);
    const vocals = getVideoVocalNames(item);
    const illust = cleanVal(item.illustrator);
    const movie = cleanVal(item.movie);
    const mix = cleanVal(item.mix);
    if (comp) credits.push(['Music', comp]);
    credits.push(['Vocal', vocals.join(', ')]);
    if (illust) credits.push(['Illust', illust]);
    if (movie) credits.push(['Movie', movie]);
    if (mix) credits.push(['MIX', mix]);
    const note = cleanVal(item.note);
    if (note) credits.push(['メモ', note]);
    if (typeof getLinkedReleasesForSongTitle === 'function') {
      const linkedRels = getLinkedReleasesForSongTitle(item.title);
      if (linkedRels.length > 0) {
        extraHtml = `<div class="pt-2 border-t border-white/10 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="text-slate-400 shrink-0">収録リリース:</span>
          ${linkedRels.map(({ release: rel, orderLabels, hasCdOnly, hasDigital }) => {
            const edNote = (hasCdOnly && !hasDigital) ? ' · CD限定' : '';
            const ordParts = [...(orderLabels || [])];
            const ord = ordParts.length ? ` (${ordParts.join(',')}${edNote})` : (edNote ? ' (CD限定)' : '');
            return `<button type="button" onclick="closeImageLightbox(); openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="px-2 py-0.5 rounded-[2px] bg-fuchsia-600/80 hover:bg-fuchsia-500 text-white font-bold cursor-pointer">${escapeHtml(cleanSingleLineField(rel.title))}${escapeHtml(ord)} ›</button>`;
          }).join('')}
        </div>`;
      }
    }
  } else if (kind === 'short') {
    subParts = [item.dateStr, item.category || 'Shortのみ', cleanVal(item.platform)].filter(Boolean);
    if (item.isExcluded) subParts.push('回数除外');
    const comp = cleanVal(item.composer);
    const vocals = getVideoVocalNames(item);
    const illust = cleanVal(item.illustrator);
    const movie = cleanVal(item.movie);
    const mix = cleanVal(item.mix);
    if (comp) credits.push(['Music', comp]);
    credits.push(['Vocal', vocals.join(', ')]);
    if (illust) credits.push(['Illust', illust]);
    if (movie) credits.push(['Movie', movie]);
    if (mix) credits.push(['MIX', mix]);
    const note = cleanVal(item.note);
    if (note) credits.push(['メモ', note]);
    if (typeof getLinkedReleasesForSongTitle === 'function') {
      const linkedRels = getLinkedReleasesForSongTitle(item.title);
      if (linkedRels.length > 0) {
        extraHtml = `<div class="pt-2 border-t border-white/10 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="text-slate-400 shrink-0">収録リリース:</span>
          ${linkedRels.map(({ release: rel, orderLabels, hasCdOnly, hasDigital }) => {
            const edNote = (hasCdOnly && !hasDigital) ? ' · CD限定' : '';
            const ordParts = [...(orderLabels || [])];
            const ord = ordParts.length ? ` (${ordParts.join(',')}${edNote})` : (edNote ? ' (CD限定)' : '');
            return `<button type="button" onclick="closeImageLightbox(); openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="px-2 py-0.5 rounded-[2px] bg-fuchsia-600/80 hover:bg-fuchsia-500 text-white font-bold cursor-pointer">${escapeHtml(cleanSingleLineField(rel.title))}${escapeHtml(ord)} ›</button>`;
          }).join('')}
        </div>`;
      }
    }
  } else if (kind === 'stream') {
    subParts = [item.dateStr, formatSecondsHMS(getStreamSeconds(item)), (item.tags || []).join(' / ')].filter(Boolean);
    if (item.isError) subParts.push('回数除外');
    const collabs = getStreamCollabPartners(item);
    if (collabs.length) credits.push(['コラボ', collabs.join(', ')]);
    const stNote = cleanVal(item.note);
    if (stNote) credits.push(['メモ', stNote]);

    const grp = typeof getLinkedStreamGroup === 'function' ? getLinkedStreamGroup(item) : [item];
    if (grp.length >= 2) {
      const totSec = grp.reduce((a, s) => a + getStreamSeconds(s), 0);
      extraHtml = `<div class="pt-2 border-t border-white/10 space-y-1 text-[11px]">
        <div class="font-bold text-purple-300">🔗 リンク配信（${grp.length}枠連結 ／ 合計 ${formatSecondsHMS(totSec)}）</div>
        <div class="space-y-0.5 text-slate-300">
          ${grp.map((s, idx) => {
            const pUrl = String((s && s.url) || '').trim();
            const pLabel = `${idx + 1}. ${escapeHtml(s.dateStr)} ${escapeHtml(normalizeOneLineText(s.title))}${s.isError ? ' (回数除外)' : ''}`;
            const pInner = pUrl
              ? `<a href="${escapeHtml(pUrl)}" target="_blank" rel="noopener noreferrer" class="truncate text-purple-200 hover:text-white hover:underline">${pLabel} <span class="text-[10px]">↗</span></a>`
              : `<span class="truncate">${pLabel}</span>`;
            return `<div class="flex items-center justify-between gap-2 ${s._uid === item._uid ? 'text-white font-semibold' : 'opacity-85'}">
              ${pInner}
              <span class="font-mono shrink-0">${formatSecondsHMS(getStreamSeconds(s))}</span>
            </div>`;
          }).join('')}
        </div>
      </div>`;
    }

    const linkedStreamSongs = typeof getStreamGroupLinkedSetlist === 'function'
      ? getStreamGroupLinkedSetlist(item)
      : [];
    if (linkedStreamSongs.length > 0) {
      const safeUid = escapeJsAttr(item._uid);
      extraHtml += `<div class="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
        <span class="text-slate-300">この配信のセットリスト：${escapeHtml(formatSetlistTrackCountLabel(linkedStreamSongs))}</span>
        <button type="button" onclick="closeImageLightbox(); openStreamSetlistModal('${safeUid}')" class="px-2.5 py-1 rounded-[3px] bg-purple-600 hover:bg-purple-500 text-white font-bold cursor-pointer">Setlist (${linkedStreamSongs.length}) を開く ›</button>
      </div>`;
    }
  } else if (kind === 'event') {
    const ch = item.channel || (typeof classifyEventChannel === 'function' ? classifyEventChannel(item.title, item.type) : '');
    subParts = [item.dateStr, item.type || 'イベント', ch].filter(Boolean);
    const evCollabs = splitPersonNames(item.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
    if (evCollabs.length) credits.push(['共演', evCollabs.join(', ')]);
    const evNote = cleanVal(item.note);
    if (evNote) credits.push(['メモ', evNote]);

    const linkedSongs = typeof getEventLinkedSetlistByDate === 'function'
      ? getEventLinkedSetlistByDate(item.dateStr, item)
      : [];
    if (linkedSongs.length > 0) {
      const safeDate = escapeJsAttr(item.dateStr);
      const safeTitle = escapeJsAttr(normalizeOneLineText(item.title));
      extraHtml = `<div class="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
        <span class="text-slate-300">当日のセットリスト：${escapeHtml(formatSetlistTrackCountLabel(linkedSongs))}</span>
        <button type="button" onclick="closeImageLightbox(); openEventSetlistModal('${safeDate}', '${safeTitle}')" class="px-2.5 py-1 rounded-[3px] bg-purple-600 hover:bg-purple-500 text-white font-bold cursor-pointer">Setlist (${linkedSongs.length}) を開く ›</button>
      </div>`;
    }
  } else if (kind === 'release') {
    const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(item) : [];
    const isSingleTrack = tracks.length === 1;
    const lbTrackSummary = tracks.length >= 2
      ? `全${tracks.length}曲`
      : (isSingleTrack && tracks[0].isCdOnly ? 'CD限定' : '');
    subParts = [item.dateStr, item.type || 'Release', lbTrackSummary].filter(Boolean);
    if (item.isExcluded) subParts.push('回数除外');
    const trComp = isSingleTrack ? cleanVal(tracks[0].composer) : '';
    const trComment = isSingleTrack ? cleanVal(tracks[0].comment) : '';
    const illust = cleanVal(item.illustrator);
    const relCollabs = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(item) : [];
    const note = cleanVal(item.note);
    if (trComp) credits.push(['Music', trComp]);
    if (illust) credits.push(['Illust', illust]);
    if (relCollabs.length) credits.push(['参加・コラボ', relCollabs.join(', ')]);
    if (note) credits.push(['メモ', note]);
    if (trComment) credits.push(['コメント', trComment]);

    if (isSingleTrack) {
      const songTitle = tracks[0].title || normalizeOneLineText(item.title);
      extraHtml = `<div class="pt-2 border-t border-white/10 flex items-center justify-end gap-2 text-[11px]">
        <button type="button" onclick="closeImageLightbox(); jumpExplorerToSong('${escapeJsAttr(songTitle)}')" class="px-2.5 py-1 rounded-[3px] bg-purple-600 hover:bg-purple-500 text-white font-bold cursor-pointer">楽曲カルテを開く ›</button>
      </div>`;
    } else if (tracks.length >= 2) {
      const safeUid = escapeJsAttr(item._uid);
      const previewList = tracks.slice(0, 6).map((t, idx) =>
        `<button type="button" onclick="closeImageLightbox(); jumpExplorerToSong('${escapeJsAttr(t.title)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-white/10 hover:bg-purple-600/80 text-slate-200 hover:text-white text-[10.5px] font-semibold cursor-pointer transition" title="クリックで楽曲カルテを開く"><span class="font-mono text-[9.5px] opacity-70">${idx + 1}.</span><span>${escapeHtml(t.title)}</span>${t.isCdOnly ? '<span class="px-1 py-0 rounded-[2px] bg-teal-500/30 text-teal-200 border border-teal-400/40 rounded-full px-1.5 text-[9px] font-bold">CD限定</span>' : ''}</button>`
      ).join('');
      extraHtml = `<div class="pt-2 border-t border-white/10 space-y-2 text-[11px]">
        <div class="flex items-center justify-between gap-2">
          <span class="text-slate-300 font-bold">収録曲</span>
          <button type="button" onclick="closeImageLightbox(); openSingleReleaseModal('${safeUid}')" class="px-2.5 py-1 rounded-[3px] bg-purple-600 hover:bg-purple-500 text-white font-bold cursor-pointer">収録曲一覧を開く ›</button>
        </div>
        <div class="flex flex-wrap gap-1.5">${previewList}${tracks.length > 6 ? `<span class="text-[10px] text-slate-400 self-center">ほか${tracks.length - 6}曲</span>` : ''}</div>
      </div>`;
    }
  } else if (kind === 'record' || kind === 'notice') {
    const rangeDisp = typeof formatRecordDateRangeDisplay === 'function' ? formatRecordDateRangeDisplay(item) : (item.dateStr || '');
    const kindBadge = kind === 'notice' ? (String(item.type || 'メンテ').trim() || 'メンテ') : 'Record';
    subParts = [kindBadge, rangeDisp].filter(Boolean);
    if (item.isExcluded) subParts.push('除外');
    const note = cleanVal(item.note);
    extraHtml = note
      ? `<div class="pt-2 border-t border-white/10 space-y-1 text-xs">
          <div class="text-[10.5px] font-mono font-bold text-amber-300">Memo</div>
          <div class="text-slate-100 leading-relaxed whitespace-pre-wrap break-words">${escapeHtml(note)}</div>
        </div>`
      : '';
  } else if (kind === 'youtube') {
    const ch = normalizeYoutubeChannelName(item.channel);
    const vDisp = typeof getYoutubeDisplayBadgeLabel === 'function' ? getYoutubeDisplayBadgeLabel(item) : normalizeYoutubeVideoKind(item.kind, item.url, item.title, item.category);
    subParts = [item.dateStr, ch, vDisp].filter(Boolean);
    if (item.isExcluded) subParts.push('除外済');
    const cols = splitPersonNames(item.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
    if (cols.length) credits.push(['共演・コラボ', cols.join(', ')]);
    const note = cleanVal(item.note);
    if (note) credits.push(['メモ', note]);
    if (cols.length) {
      extraHtml = `<div class="pt-2 border-t border-white/10 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span class="text-slate-400 shrink-0">コラボカルテ:</span>
        ${cols.map(p => `<button type="button" onclick="closeImageLightbox(); jumpExplorerToCollab('${escapeJsAttr(p)}')" class="px-2 py-0.5 rounded-[2px] bg-purple-600/85 hover:bg-purple-500 text-white font-bold cursor-pointer">${escapeHtml(p)} ›</button>`).join('')}
      </div>`;
    }
  }

  const creditsHtml = credits.length
    ? credits.map(([lbl, val]) =>
        `<span class="inline-flex items-baseline gap-1"><span class="text-slate-400">${escapeHtml(lbl)}:</span><span class="text-slate-300 font-normal">${escapeHtml(val)}</span></span>`
      ).join('<span class="text-slate-600">·</span>')
    : '';

  return { subMeta: subParts.join(' · '), creditsHtml, extraHtml };
}

function openImageLightbox(src, caption = '', linkUrl = '', recordUid = '') {
  let lb = document.getElementById('imageLightboxOverlay');
  if (!lb) {
    lb = document.createElement('div');
    lb.id = 'imageLightboxOverlay';
    lb.className = 'fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4';
    lb.onclick = () => closeImageLightbox();
    lb.innerHTML = `<div class="max-w-3xl w-full flex flex-col items-center gap-2.5" onclick="event.stopPropagation()">
      <img id="imageLightboxImg" src="" alt="" referrerpolicy="no-referrer" class="max-h-[72vh] max-w-full rounded-none shadow-2xl object-contain bg-black" onerror="this.classList.add('hidden')" />
      <div class="w-full max-w-2xl bg-slate-900/95 border border-white/15 px-4 py-3 text-white text-xs space-y-2">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div id="imageLightboxCaption" class="font-bold text-sm text-white break-words"></div>
            <div id="imageLightboxSubMeta" class="text-[11px] text-slate-400 mt-0.5"></div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <a id="imageLightboxLink" href="#" target="_blank" rel="noopener noreferrer" class="hidden px-3 py-1 rounded-[3px] bg-purple-600 hover:bg-purple-500 text-white font-bold transition">動画を開く ↗</a>
            <button type="button" onclick="closeImageLightbox()" class="px-3 py-1 rounded-[3px] bg-white/15 hover:bg-white/25 font-bold cursor-pointer">閉じる ×</button>
          </div>
        </div>
        <div id="imageLightboxCredits" class="hidden pt-2 border-t border-white/10 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]"></div>
        <div id="imageLightboxExtra" class="hidden"></div>
      </div>
    </div>`;
    document.body.appendChild(lb);
  }

  const imgEl = document.getElementById('imageLightboxImg');
  if (src) {
    imgEl.src = src;
    imgEl.classList.remove('hidden');
  } else {
    imgEl.src = '';
    imgEl.classList.add('hidden');
  }
  document.getElementById('imageLightboxCaption').textContent = caption || '';

  const found = findRecordForLightbox(recordUid, src, linkUrl);
  const { subMeta, creditsHtml, extraHtml } = buildLightboxCreditsHtml(found);
  const subEl = document.getElementById('imageLightboxSubMeta');
  if (subEl) {
    subEl.textContent = subMeta;
    subEl.classList.toggle('hidden', !subMeta);
  }
  const credEl = document.getElementById('imageLightboxCredits');
  if (credEl) {
    credEl.innerHTML = creditsHtml;
    credEl.classList.toggle('hidden', !creditsHtml);
  }
  const extraEl = document.getElementById('imageLightboxExtra');
  if (extraEl) {
    extraEl.innerHTML = extraHtml || '';
    extraEl.classList.toggle('hidden', !extraHtml);
  }

  let effectiveLinkUrl = String(linkUrl || '').trim();
  if (!effectiveLinkUrl && found && found.item) {
    if (found.kind === 'stream' && typeof resolveStreamArchiveUrl === 'function') {
      effectiveLinkUrl = resolveStreamArchiveUrl(found.item);
    } else if (found.item.url) {
      effectiveLinkUrl = String(found.item.url).trim();
    }
  }
  const linkEl = document.getElementById('imageLightboxLink');
  if (linkEl) {
    if (effectiveLinkUrl) {
      linkEl.href = effectiveLinkUrl;
      if (found && found.kind === 'stream') {
        linkEl.textContent = typeof getStreamArchiveOpenLabel === 'function' ? getStreamArchiveOpenLabel(effectiveLinkUrl) : '配信を開く ↗';
      } else if (found && found.kind === 'release') {
        linkEl.textContent = '特設・配信を開く ↗';
      } else if (found && (found.kind === 'record' || found.kind === 'notice' || found.kind === 'event')) {
        linkEl.textContent = '関連リンクを開く ↗';
      } else {
        linkEl.textContent = '動画を開く ↗';
      }
      linkEl.classList.remove('hidden');
    } else {
      linkEl.classList.add('hidden');
    }
  }
  lb.classList.remove('hidden');
}

function openDirectRecordDetail(sourceKind, rawItem) {
  if (!rawItem) return;
  const cleanTitle = normalizeOneLineText(rawItem.title || '(無題)');
  if (sourceKind === 'full' || sourceKind === 'short' || sourceKind === 'youtube') {
    const info = typeof getVideoThumbnailInfo === 'function'
      ? getVideoThumbnailInfo(rawItem.url, rawItem.thumbUrl)
      : { largeThumbUrl: rawItem.thumbUrl || '', thumbUrl: rawItem.thumbUrl || '', linkUrl: rawItem.url || '' };
    const src = String(info.largeThumbUrl || info.thumbUrl || '').trim();
    const linkUrl = String(info.linkUrl || rawItem.url || '').trim();
    openImageLightbox(src, cleanTitle, linkUrl, rawItem._uid || '');
  } else if (sourceKind === 'stream' || sourceKind === 'event' || sourceKind === 'release' || sourceKind === 'record' || sourceKind === 'notice') {
    const src = String(rawItem.thumb || '').trim();
    const linkUrl = sourceKind === 'stream' && typeof resolveStreamArchiveUrl === 'function'
      ? resolveStreamArchiveUrl(rawItem)
      : String(rawItem.url || '').trim();
    let dispTitle = cleanTitle;
    if (sourceKind === 'release' && typeof getReleaseEffectiveTracks === 'function') {
      const trs = getReleaseEffectiveTracks(rawItem);
      if (trs.length === 1 && trs[0].title) dispTitle = normalizeOneLineText(trs[0].title);
    }
    openImageLightbox(src, dispTitle, linkUrl, rawItem._uid || '');
  }
}

function normalizeOneLineText(str) {
  return String(str == null ? '' : str).replace(/\r?\n+/g, ' ').trim();
}

function getModalDisplayColor(hex) {
  const base = hex || '#7c5cc4';
  return typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(base) : base;
}

let detailModalState = null;

function compareSortKeyByOrder(aKey, bKey, sortOrder) {
  const a = String(aKey || '');
  const b = String(bKey || '');
  return sortOrder === 'asc' ? a.localeCompare(b) : b.localeCompare(a);
}

function toggleDetailModalSortOrder() {
  if (!detailModalState) return;
  detailModalState.sortOrder = detailModalState.sortOrder === 'desc' ? 'asc' : 'desc';
  const bodyEl = document.getElementById('detailModalBody');
  const prevScrollTop = bodyEl ? bodyEl.scrollTop : 0;
  renderCurrentDetailModal(true);
  if (bodyEl) {
    requestAnimationFrame(() => {
      bodyEl.scrollTop = prevScrollTop;
    });
  }
}

function renderDetailModalSortBtnHtml(sortOrder) {
  const label = sortOrder === 'asc' ? '日付：昇順 ↑' : '日付：降順 ↓';
  return `<button type="button" onclick="toggleDetailModalSortOrder()" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 cursor-pointer whitespace-nowrap shrink-0" title="日付の昇順・降順を切り替え">${label}</button>`;
}

function scrollToDetailModalGroup(idx, highlight = true) {
  const bodyEl = document.getElementById('detailModalBody');
  const el = document.getElementById(`detailModalGroup-${idx}`);
  if (!bodyEl || !el) return;
  const bodyRect = bodyEl.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  const targetTop = Math.max(0, bodyEl.scrollTop + (elRect.top - bodyRect.top) - 8);
  bodyEl.scrollTo({ top: targetTop, behavior: 'smooth' });

  if (highlight) {
    el.classList.add('detail-group-highlight');
    clearTimeout(el._hlTimer);
    el._hlTimer = setTimeout(() => {
      el.classList.remove('detail-group-highlight');
    }, 1500);
  }
}

function renderGroupedDetailModalSections(groups, renderTableFn, getBadgeTextFn, sortOrder = 'desc', focusLabel = '') {
  const activeGroups = (groups || []).filter(g => g && Array.isArray(g.items) && g.items.length > 0);
  if (!activeGroups.length) return { html: '', focusIdx: -1 };

  const focusIdx = focusLabel ? activeGroups.findIndex(g => g.label === focusLabel) : -1;

  const navBtnsHtml = activeGroups.length > 1
    ? activeGroups.map((g, idx) => {
        const dotCol = getModalDisplayColor(g.color || '#9333ea');
        const txtCol = getReadableTagTextColor(g.color || '#9333ea');
        const badgeTxt = typeof getBadgeTextFn === 'function' ? getBadgeTextFn(g) : `${g.items.length}件`;
        const isFocus = idx === focusIdx;
        const bdrStyle = isFocus ? `border-bottom:2px solid ${dotCol};` : 'border-bottom:2px solid transparent;';
        return `<button type="button" onclick="scrollToDetailModalGroup(${idx}, true)" class="inline-flex items-center gap-1.5 px-1.5 py-1 text-[11px] font-bold hover:opacity-80 cursor-pointer whitespace-nowrap" style="color:${txtCol}; ${bdrStyle}">
          <span class="w-2 h-2 rounded-[1.5px] shrink-0" style="background-color:${dotCol};"></span>
          <span>${escapeHtml(g.label)}</span>
          <span class="font-mono text-slate-500">${escapeHtml(badgeTxt)}</span>
        </button>`;
      }).join('')
    : '';

  const toolbarHtml = `<div class="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 sec-divider-b">
    <div class="flex flex-wrap items-center gap-2 min-w-0">${navBtnsHtml}</div>
    ${renderDetailModalSortBtnHtml(sortOrder)}
  </div>`;

  const sectionsHtml = activeGroups.map((g, idx) => {
    const dotCol = getModalDisplayColor(g.color || '#9333ea');
    const txtCol = getReadableTagTextColor(g.color || '#9333ea');
    const badgeTxt = typeof getBadgeTextFn === 'function' ? getBadgeTextFn(g) : `${g.items.length}件`;
    return `<div id="detailModalGroup-${idx}" class="space-y-1.5">
      <div class="flex items-baseline justify-between gap-2 pb-1.5 sec-divider-b">
        <span class="inline-flex items-center gap-2 text-xs font-bold min-w-0" style="color:${txtCol};">
          <span class="w-1 h-3.5 rounded-[1px] shrink-0" style="background-color:${dotCol};"></span>
          <span class="truncate">${escapeHtml(g.label)}</span>
        </span>
        <span class="text-[11px] font-bold font-mono text-slate-500 whitespace-nowrap shrink-0">${escapeHtml(badgeTxt)}</span>
      </div>
      <div class="sec-table-wrap">${renderTableFn(g.items)}</div>
    </div>`;
  }).join('');

  return { html: `${toolbarHtml}<div class="space-y-6">${sectionsHtml}</div>`, focusIdx };
}

function renderFlatDetailSortToolbar(sortOrder) {
  return `<div class="flex items-center justify-end mb-2">
    ${renderDetailModalSortBtnHtml(sortOrder)}
  </div>`;
}

function renderCurrentDetailModal(skipAutoScroll = false) {
  if (!detailModalState) return;
  const { kind, title, list, mode, opts, sortOrder } = detailModalState;
  const dateArrow = sortOrder === 'asc' ? ' ↑' : ' ↓';
  const focusLabel = (opts && opts.focusLabel) ? String(opts.focusLabel) : '';
  let focusIdxToScroll = -1;

  if (kind === 'stream') {
    const sorted = (list || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
    const totalSec = sorted.reduce((a, b) => a + getStreamSeconds(b), 0);

    const renderRowsTable = (items) => {
      const rows = (items || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
      const hasAnyThumb = rows.some(s => s && String(s.thumb || '').trim() !== '');
      const hasAnySetlist = typeof getStreamLinkedSetlist === 'function' && rows.some(s => getStreamLinkedSetlist(s).length > 0);
      return `<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr>${hasAnyThumb ? '<th class="py-1.5 px-2"></th>' : ''}<th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">日時${dateArrow}</th><th class="py-1.5 px-2">タイトル</th><th class="py-1.5 px-2">タグ</th>${hasAnySetlist ? '<th class="py-1.5 px-2">Setlist</th>' : ''}<th class="py-1.5 px-2 text-right">時間</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(s => {
              const cleanTitle = normalizeOneLineText(s.title);
              const linkedSl = hasAnySetlist ? getStreamLinkedSetlist(s) : [];
              const slBtnHtml = linkedSl.length
                ? `<button type="button" onclick="openStreamSetlistModal('${escapeJsAttr(s._uid)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${linkedSl.length}) ›</button>`
                : '<span class="text-slate-300">-</span>';
              return `<tr onclick="openSingleStreamModal('${escapeJsAttr(s._uid)}')" class="hover:bg-purple-50/40 cursor-pointer ${s.isError ? 'bg-slate-50/80 text-slate-400' : ''}">
                ${hasAnyThumb ? `<td class="py-1.5 px-2 w-24 sm:w-28 whitespace-nowrap">${renderStreamThumbHtml(s.thumb, cleanTitle, s.thumbPos, s._uid)}</td>` : ''}
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(s.dateStr)}</td>
                <td class="py-1.5 px-2 detail-title-cell">${(() => {
                  const stUrl = typeof resolveStreamArchiveUrl === 'function' ? resolveStreamArchiveUrl(s) : String(s.url || '').trim();
                  const titleInner = renderExcludedTitleHtml(cleanTitle, !!s.isError, '回数除外');
                  const titleHtml = stUrl
                    ? `<a href="${escapeHtml(stUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline block" title="${escapeHtml(cleanTitle)}"><div class="detail-title-clamp">${titleInner} <span class="text-[10px] text-purple-500">↗</span></div></a>`
                    : `<div class="detail-title-clamp" title="${escapeHtml(cleanTitle)}">${titleInner}</div>`;
                  return `<div class="flex items-center gap-1.5 flex-wrap">${titleHtml}${renderCollabPartnerBadge(s.collab)}${renderStreamLinkBadge(s, false)}</div>${s.note ? `<div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(normalizeOneLineText(s.note))}</div>` : ''}`;
                })()}</td>
                <td class="py-1.5 px-2 whitespace-nowrap"><div class="flex flex-nowrap gap-1">${(s.tags || []).map(t => renderColoredBadge(t, getStreamCatColor(t))).join('')}</div></td>
                ${hasAnySetlist ? `<td class="py-1.5 px-2 whitespace-nowrap">${slBtnHtml}</td>` : ''}
                <td class="py-1.5 px-2 font-mono text-right whitespace-nowrap text-slate-600">${formatSecondsHMS(getStreamSeconds(s))}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
    };

    let html = '';
    if (!sorted.length) {
      html = '<div class="py-8 text-center text-slate-400">該当する配信データがありません</div>';
    } else if (opts && Array.isArray(opts.groups) && opts.groups.length) {
      const grouped = renderGroupedDetailModalSections(
        opts.groups,
        renderRowsTable,
        g => {
          const sec = (g.items || []).reduce((a, b) => a + getStreamSeconds(b), 0);
          const validCnt = (g.items || []).filter(s => !s.isError).length;
          const cntLbl = validCnt === g.items.length ? `${g.items.length}回` : `${validCnt}回 (全${g.items.length}件)`;
          return `${cntLbl} / ${formatHours1Dec(sec)}h`;
        },
        sortOrder,
        focusLabel
      );
      html = grouped.html || (renderFlatDetailSortToolbar(sortOrder) + renderRowsTable(sorted));
      focusIdxToScroll = grouped.focusIdx;
    } else {
      const isSingleSession = sorted.length === 1 || (sorted.length > 1 && sorted[0].linkId && sorted.every(x => x.linkId === sorted[0].linkId));
      let inlineSetlistHtml = '';
      if (isSingleSession && typeof getStreamGroupLinkedSetlist === 'function' && typeof buildLinkedSetlistSectionsHtml === 'function') {
        const inlineSongs = sorted.length === 1 ? getStreamLinkedSetlist(sorted[0]) : getStreamGroupLinkedSetlist(sorted[0]);
        if (inlineSongs.length > 0) {
          inlineSetlistHtml = `<div class="mt-4 pt-3 sec-divider-t">
            <div class="text-[11px] font-bold text-slate-500 mb-2">歌唱セットリスト</div>
            ${buildLinkedSetlistSectionsHtml(inlineSongs, normalizeOneLineText(sorted[0].title))}
          </div>`;
        }
      }
      html = (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + renderRowsTable(sorted) + inlineSetlistHtml;
    }
    const activeGroupCnt = (opts && Array.isArray(opts.groups)) ? opts.groups.filter(g => g && g.items && g.items.length > 0).length : 0;
    const grpSuffix = activeGroupCnt > 0 ? `（${activeGroupCnt}区分）` : '';
    const validStreamCnt = sorted.filter(s => !s.isError).length;
    const streamCntLabel = validStreamCnt === sorted.length
      ? `${sorted.length}回`
      : `${validStreamCnt}回（除外含む全${sorted.length}件）`;
    openDetailModal(title, `${streamCntLabel}${grpSuffix} ／ 合計 ${formatSecondsHMS(totalSec)} (${formatHours1Dec(totalSec)}h)`, html);
  } else if (kind === 'video') {
    const isItemFull = (v) => {
      if (v && v._videoMode) return v._videoMode === 'full';
      if (mode === 'full') return true;
      if (mode === 'short') return false;
      const uidStr = String((v && v._uid) || '');
      if (uidStr.startsWith('fv')) return true;
      if (uidStr.startsWith('sv')) return false;
      return (appData.fullVideos || []).includes(v);
    };
    const isItemExcluded = (v) => isItemFull(v) ? isFullVideoExcluded(v) : !!(v && v.isExcluded);

    const sorted = (list || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
    const validItems = sorted.filter(v => !isItemExcluded(v));
    const validCnt = validItems.length;

    const renderRowsTable = (items) => {
      const rows = (items || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
      return `<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr><th class="py-1.5 px-2"></th><th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">投稿日${dateArrow}</th><th class="py-1.5 px-2">タイトル</th><th class="py-1.5 px-2">種別/分類</th><th class="py-1.5 px-2">Music</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(v => {
              const itemFull = isItemFull(v);
              const excluded = isItemExcluded(v);
              const vidUrl = String(v.url || '').trim();
              const cleanTitle = normalizeOneLineText(v.title);
              const titleInner = renderExcludedTitleHtml(cleanTitle, excluded, '回数除外');
              const titleHtml = vidUrl
                ? `<a href="${escapeHtml(vidUrl)}" target="_blank" rel="noopener noreferrer" class="hover:underline block" title="${escapeHtml(cleanTitle)}"><div class="detail-title-clamp">${titleInner} <span class="text-[10px] text-purple-500">↗</span></div></a>`
                : `<div class="detail-title-clamp" title="${escapeHtml(cleanTitle)}">${titleInner}</div>`;
              const badgeHtml = mode === 'all'
                ? (itemFull
                    ? renderColoredBadge(`Full · ${v.type || 'Solo'}`, getFullTypeColor(v.type))
                    : renderColoredBadge(`Short · ${v.category || 'Shortのみ'}`, getShortCatColor(v.category)))
                : (itemFull
                    ? renderColoredBadge(v.type || 'Solo', getFullTypeColor(v.type))
                    : renderColoredBadge(v.category || 'Shortのみ', getShortCatColor(v.category)));
              return `<tr class="hover:bg-purple-50/40 ${excluded ? 'bg-slate-50/80 text-slate-400' : ''}">
                <td class="py-1.5 px-2 w-24 sm:w-28 whitespace-nowrap">${renderVideoThumbHtml(vidUrl, cleanTitle, v.thumbUrl, v.thumbPos, v._uid)}</td>
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(v.dateStr)}</td>
                <td class="py-1.5 px-2 detail-title-cell">${titleHtml}${v.note ? `<div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(normalizeOneLineText(v.note))}</div>` : ''}</td>
                <td class="py-1.5 px-2 whitespace-nowrap">${badgeHtml}</td>
                <td class="py-1.5 px-2 text-slate-600 whitespace-nowrap">${escapeHtml(normalizeOneLineText(v.composer || '-'))}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
    };

    let html = '';
    if (!sorted.length) {
      html = '<div class="py-8 text-center text-slate-400">該当する動画データがありません</div>';
    } else if (opts && Array.isArray(opts.groups) && opts.groups.length) {
      const grouped = renderGroupedDetailModalSections(
        opts.groups,
        renderRowsTable,
        g => {
          const vc = (g.items || []).filter(v => !isItemExcluded(v)).length;
          return vc === g.items.length ? `${g.items.length}本` : `${vc}本 (全${g.items.length}件)`;
        },
        sortOrder,
        focusLabel
      );
      html = grouped.html || (renderFlatDetailSortToolbar(sortOrder) + renderRowsTable(sorted));
      focusIdxToScroll = grouped.focusIdx;
    } else if (opts && opts.groupByMonth) {
      const ymMap = {};
      sorted.forEach(v => {
        const k = `${v.year}年${v.month}月`;
        if (!ymMap[k]) ymMap[k] = [];
        ymMap[k].push(v);
      });
      const ymGroups = Object.entries(ymMap).map(([label, items]) => ({ label, color: '#7c5cc4', items }));
      if (ymGroups.length > 1) {
        const grouped = renderGroupedDetailModalSections(ymGroups, renderRowsTable, g => `${g.items.length}本`, sortOrder, '');
        html = grouped.html;
      } else {
        html = (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + `<div class="sec-table-wrap">${renderRowsTable(sorted)}</div>`;
      }
    } else {
      html = (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + renderRowsTable(sorted);
    }
    let countText = '';
    if (mode === 'all') {
      const validFullCnt = validItems.filter(v => isItemFull(v)).length;
      const validShortCnt = validCnt - validFullCnt;
      const exclNote = validCnt !== sorted.length ? ` · 除外含む全${sorted.length}件` : '';
      countText = `${validCnt}本（Full ${validFullCnt} / Short ${validShortCnt}${exclNote}）`;
    } else {
      const activeGroupCnt = (opts && Array.isArray(opts.groups)) ? opts.groups.filter(g => g && g.items && g.items.length > 0).length : 0;
      const grpSuffix = activeGroupCnt > 0 ? `（${activeGroupCnt}区分）` : '';
      countText = (validCnt === sorted.length ? `${sorted.length}本` : `${validCnt}本（除外含む全${sorted.length}件）`) + grpSuffix;
    }
    openDetailModal(title, countText, html);
  } else if (kind === 'event') {
    const sorted = (list || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
    const dows = ['日', '月', '火', '水', '木', '金', '土'];

    const renderEvTable = (items) => {
      const rows = (items || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
      const hasAnyThumb = rows.some(e => e && String(e.thumb || '').trim() !== '');
      return `<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr>${hasAnyThumb ? '<th class="py-1.5 px-2"></th>' : ''}<th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">日付${dateArrow}</th><th class="py-1.5 px-2">タイトル</th><th class="py-1.5 px-2">区分</th><th class="py-1.5 px-2">種別</th><th class="py-1.5 px-2">Setlist</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(e => {
              const ch = e.channel || classifyEventChannel(e.title, e.type);
              const chColor = ch === 'リアル' ? '#cf4a55' : '#2f84cf';
              const linked = (typeof getEventLinkedSetlistByDate === 'function') ? getEventLinkedSetlistByDate(e.dateStr, e) : [];
              const cleanTitle = normalizeOneLineText(e.title);
              const safeDate = escapeJsAttr(e.dateStr);
              const safeTitle = escapeJsAttr(cleanTitle);
              const slBtn = linked.length
                ? `<button type="button" onclick="openEventSetlistModal('${safeDate}', '${safeTitle}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${linked.length}) ›</button>`
                : '<span class="text-slate-300">-</span>';
              const dateKey = `${e.year}-${String(e.month).padStart(2, '0')}-${String(e.day).padStart(2, '0')}`;
              const dow = new Date(e.year, e.month - 1, e.day).getDay();
              const holName = (typeof autoCalHolidays !== 'undefined' && autoCalHolidays[dateKey]) ? autoCalHolidays[dateKey] : '';
              const holHtml = holName
                ? `<div class="mt-0.5"><span class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold font-sans bg-rose-50 text-rose-600 border border-rose-100 whitespace-nowrap">🎌 ${escapeHtml(holName)}</span></div>`
                : '';
              return `<tr class="hover:bg-purple-50/40">
                ${hasAnyThumb ? `<td class="py-1.5 px-2 w-24 sm:w-28 whitespace-nowrap">${renderStreamThumbHtml(e.thumb, cleanTitle, e.thumbPos, e._uid)}</td>` : ''}
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap"><div>${escapeHtml(e.dateStr)} (${dows[dow]})</div>${holHtml}</td>
                <td class="py-1.5 px-2 detail-title-cell font-bold text-slate-800"><div class="flex items-center gap-1.5 flex-wrap"><div class="detail-title-clamp" title="${escapeHtml(cleanTitle)}">${escapeHtml(cleanTitle)}</div>${renderCollabPartnerBadge(e.collab)}</div>${e.note ? `<div class="text-[10px] font-normal text-slate-400 mt-0.5">${escapeHtml(normalizeOneLineText(e.note))}</div>` : ''}</td>
                <td class="py-1.5 px-2 whitespace-nowrap">${renderColoredBadge(ch, chColor)}</td>
                <td class="py-1.5 px-2 whitespace-nowrap">${renderColoredBadge(e.type || 'その他', getEventTypeColor(e.type))}</td>
                <td class="py-1.5 px-2 whitespace-nowrap">${slBtn}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
    };

    let html = '';
    if (!sorted.length) {
      html = '<div class="py-8 text-center text-slate-400">該当するイベントデータがありません</div>';
    } else if (opts && Array.isArray(opts.groups) && opts.groups.length) {
      const grouped = renderGroupedDetailModalSections(
        opts.groups,
        renderEvTable,
        g => `${g.items.length}回`,
        sortOrder,
        focusLabel
      );
      html = grouped.html || (renderFlatDetailSortToolbar(sortOrder) + renderEvTable(sorted));
      focusIdxToScroll = grouped.focusIdx;
    } else if (opts && opts.groupByMonth) {
      const ymMap = {};
      sorted.forEach(e => {
        const k = `${e.year}年${e.month}月`;
        if (!ymMap[k]) ymMap[k] = [];
        ymMap[k].push(e);
      });
      const ymGroups = Object.entries(ymMap).map(([label, items]) => ({ label, color: '#7c5cc4', items }));
      if (ymGroups.length > 1) {
        const grouped = renderGroupedDetailModalSections(ymGroups, renderEvTable, g => `${g.items.length}回`, sortOrder, '');
        html = grouped.html;
      } else {
        html = (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + `<div class="sec-table-wrap">${renderEvTable(sorted)}</div>`;
      }
    } else {
      html = (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + renderEvTable(sorted);
    }
    const activeGroupCnt = (opts && Array.isArray(opts.groups)) ? opts.groups.filter(g => g && g.items && g.items.length > 0).length : 0;
    openDetailModal(title, `${sorted.length}件${activeGroupCnt > 0 ? `（${activeGroupCnt}区分）` : ''}`, html);
  } else if (kind === 'release') {
    const sorted = (list || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
    let html = '';
    if (!sorted.length) {
      html = '<div class="py-8 text-center text-slate-400">該当するリリースデータがありません</div>';
    } else if (sorted.length === 1) {
      const rel = sorted[0];
      window._activeSingleReleaseModalUid = (rel && rel._uid) ? String(rel._uid) : '';
      const cleanTitle = normalizeOneLineText(rel.title);
      const tp = String(rel.type || 'Album').trim() || 'Album';
      const tpCol = getReleaseTypeColor(tp);
      const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
      const isSingleTrack = tracks.length === 1;
      const singleSongTitle = isSingleTrack ? (tracks[0].title || cleanTitle) : cleanTitle;
      const urlStr = String(rel.url || '').trim();
      const illusts = splitPersonNames(rel.illustrator || '').filter(n => n && !/^(-|－)$/.test(n));
      const composers = isSingleTrack ? splitPersonNames(tracks[0].composer || '').filter(n => n && !/^(-|－)$/.test(n)) : [];
      const mergedCollabs = isSingleTrack
        ? splitPersonNames(tracks[0].collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n))
        : [];

      html = `<div class="space-y-4">
        <div class="flex flex-col sm:flex-row items-start gap-4 ${tracks.length >= 2 ? 'pb-3 sec-divider-b' : ''}">
          ${renderReleaseThumbHtml(rel.thumb, singleSongTitle, rel.thumbPos, rel._uid, 'w-28 h-28 sm:w-32 sm:h-32', urlStr)}
          <div class="min-w-0 flex-1 space-y-1.5 w-full">
            <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <div class="flex items-center gap-2 flex-wrap min-w-0">
                <div class="text-sm sm:text-base font-bold text-slate-900 break-words">
                  ${isSingleTrack
                    ? `<button type="button" onclick="closeDetailModal(); jumpExplorerToSong('${escapeJsAttr(singleSongTitle)}')" class="hover:text-purple-700 hover:underline text-left cursor-pointer">${renderExcludedTitleHtml(singleSongTitle, !!rel.isExcluded, '回数除外')}</button>`
                    : renderExcludedTitleHtml(cleanTitle, !!rel.isExcluded, '回数除外')}
                </div>
                ${isSingleTrack ? renderReleaseTrackEditionBadge(tracks[0].isCdOnly, false) : ''}
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
                <span class="font-mono text-xs font-bold text-slate-500">${escapeHtml(rel.dateStr || '')}</span>
                ${renderColoredBadge(tp, tpCol)}
                ${(!isSingleTrack && tracks.length) ? `<span class="text-xs font-mono font-bold text-slate-400">全${tracks.length}曲</span>` : ''}
              </div>
            </div>
            ${(composers.length || illusts.length || rel.note) ? `<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
              ${composers.length ? `<span><span class="text-slate-400">Music:</span> ${composers.map(c => `<button type="button" onclick="closeDetailModal(); jumpExplorerToCreator('${escapeJsAttr(c)}', 'music')" class="font-bold text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`).join(', ')}</span>` : ''}
              ${illusts.length ? `<span><span class="text-slate-400">Illust:</span> ${illusts.map(c => `<button type="button" onclick="closeDetailModal(); jumpExplorerToCreator('${escapeJsAttr(c)}', 'illustration')" class="font-bold text-purple-700 hover:underline cursor-pointer">${escapeHtml(c)}</button>`).join(', ')}</span>` : ''}
              ${rel.note ? `<span class="text-slate-500">${escapeHtml(rel.note)}</span>` : ''}
            </div>` : ''}
            ${mergedCollabs.length ? `<div class="flex flex-wrap items-center gap-1 text-xs"><span class="text-slate-400 mr-0.5">コラボ:</span>${mergedCollabs.map(p => `<button type="button" onclick="closeDetailModal(); jumpExplorerToCollab('${escapeJsAttr(p)}')" class="px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer">${escapeHtml(p)} ▸</button>`).join('')}</div>` : ''}
            ${(isSingleTrack && tracks[0].comment) ? `<div class="px-2.5 py-1 rounded-[2px] rel-track-comment-box text-xs leading-relaxed break-words">${escapeHtml(tracks[0].comment)}</div>` : ''}
            <div class="pt-1 flex flex-wrap items-center gap-2">
              ${urlStr ? `<a href="${escapeHtml(urlStr)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold">特設・配信ページを開く ↗</a>` : ''}
              ${isSingleTrack ? `<button type="button" onclick="closeDetailModal(); jumpExplorerToSong('${escapeJsAttr(singleSongTitle)}')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-[11px] font-bold cursor-pointer">楽曲カルテを開く ▸</button>` : ''}
            </div>
          </div>
        </div>
        ${tracks.length >= 2 ? `
          <div>
            <div class="text-[11px] font-bold text-slate-500 mb-1.5">収録曲</div>
            <div class="divide-y divide-slate-100 sec-table-wrap">
              ${tracks.map((tr, idx) => {
                const ordLbl = formatReleaseTrackOrderLabel(tr.order, idx + 1);
                const trCollabs = splitPersonNames(tr.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
                return `<div class="py-2 px-2 flex items-start justify-between gap-3 hover:bg-purple-50/40">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2.5 min-w-0 flex-wrap">
                      <span class="w-10 font-mono text-[11px] font-bold text-purple-600 shrink-0">${escapeHtml(ordLbl)}</span>
                      <button type="button" onclick="closeDetailModal(); jumpExplorerToSong('${escapeJsAttr(tr.title)}')" class="font-bold text-xs text-slate-800 hover:text-purple-700 hover:underline text-left cursor-pointer">${escapeHtml(tr.title)}</button>
                      ${renderReleaseTrackEditionBadge(tr.isCdOnly, false)}
                      ${tr.composer ? `<span class="text-[10.5px] text-slate-400">Music: ${escapeHtml(tr.composer)}</span>` : ''}
                    </div>
                    ${trCollabs.length ? `<div class="pl-12 mt-1 flex flex-wrap items-center gap-1"><span class="text-[10px] text-slate-400">コラボ:</span>${trCollabs.map(p => `<button type="button" onclick="closeDetailModal(); jumpExplorerToCollab('${escapeJsAttr(p)}')" class="px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer">${escapeHtml(p)} ▸</button>`).join('')}</div>` : ''}
                    ${tr.comment ? `<div class="ml-12 mt-1 px-2 py-0.5 rounded-[2px] rel-track-comment-box text-[11px] leading-relaxed break-words">${escapeHtml(tr.comment)}</div>` : ''}
                  </div>
                  <button type="button" onclick="closeDetailModal(); jumpExplorerToSong('${escapeJsAttr(tr.title)}')" class="text-[10.5px] font-bold text-purple-700 hover:underline shrink-0 cursor-pointer pt-0.5">楽曲カルテ ▸</button>
                </div>`;
              }).join('')}
            </div>
          </div>
        ` : (!tracks.length ? '<div class="py-4 text-center text-slate-400">収録曲リストは未登録です</div>' : '')}
      </div>`;
    } else {
      html = (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + `<div class="sec-table-wrap overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr><th class="py-1.5 px-2 w-14"></th><th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">リリース日${dateArrow}</th><th class="py-1.5 px-2">タイトル</th><th class="py-1.5 px-2">種別</th><th class="py-1.5 px-2 text-right">収録曲</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${sorted.map(rel => {
              const cleanTitle = normalizeOneLineText(rel.title);
              const tp = String(rel.type || 'Album').trim() || 'Album';
              const trs = getReleaseEffectiveTracks(rel);
              const dispTitle = (trs.length === 1 && trs[0].title) ? normalizeOneLineText(trs[0].title) : cleanTitle;
              return `<tr onclick="openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="hover:bg-purple-50/40 cursor-pointer">
                <td class="py-1.5 px-2 w-14 whitespace-nowrap">${renderReleaseThumbHtml(rel.thumb, dispTitle, rel.thumbPos, rel._uid, 'w-11 h-11', rel.url || '')}</td>
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(rel.dateStr || '')}</td>
                <td class="py-1.5 px-2 detail-title-cell font-bold text-slate-800"><div class="detail-title-clamp">${escapeHtml(dispTitle)}</div></td>
                <td class="py-1.5 px-2 whitespace-nowrap">${renderColoredBadge(tp, getReleaseTypeColor(tp))}</td>
                <td class="py-1.5 px-2 font-mono text-right whitespace-nowrap text-purple-700 font-bold">${trs.length}曲 ›</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
    }
    openDetailModal(title, `${sorted.length}作`, html);
  } else if (kind === 'setlist') {
    const sorted = (list || []).slice().sort((a, b) => compareSetlistRowsByDateAndOrder(a, b, sortOrder));

    const renderRowsTable = (items) => {
      const rows = (items || []).slice().sort((a, b) => compareSetlistRowsByDateAndOrder(a, b, sortOrder));
      const showOrderCol = rows.some(hasValidTrackOrder);
      const showCollabCol = rows.some(r => r && String(r.collab || '').trim() !== '');
      return `<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="text-purple-950 whitespace-nowrap">
            <tr>
              <th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">日付${dateArrow}</th>
              ${showOrderCol ? '<th class="py-1.5 px-2 text-center w-12">曲順</th>' : ''}
              <th class="py-1.5 px-2">曲名</th>
              ${showCollabCol ? '<th class="py-1.5 px-2">コラボ</th>' : ''}
              <th class="py-1.5 px-2">種別</th>
              <th class="py-1.5 px-2">配信 / LIVE</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(r => {
              const sessExcluded = isSetlistRowSessionExcluded(r);
              const notSung = !sessExcluded && isSetlistRowNotSung(r);
              const cleanSong = normalizeOneLineText(r.title);
              const cleanStream = normalizeOneLineText(r.streamTitle);
              const ordTxt = hasValidTrackOrder(r) ? formatTrackOrderBadge(r) : '-';
              const songTitleHtml = sessExcluded
                ? renderExcludedTitleHtml(cleanSong, true, '回数除外')
                : (notSung
                    ? `<span class="font-semibold text-slate-500">${escapeHtml(cleanSong)}</span>`
                    : `<span class="font-bold text-slate-800">${escapeHtml(cleanSong)}</span>`);
              return `<tr class="hover:bg-purple-50/40 ${sessExcluded ? 'bg-slate-50/80 text-slate-400' : (notSung ? 'opacity-80' : '')}">
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(r.dateStr)}</td>
                ${showOrderCol ? `<td class="py-1.5 px-2 font-mono text-center text-[11px] font-bold ${hasValidTrackOrder(r) ? (notSung ? 'text-slate-400' : 'text-purple-700') : 'text-slate-300'}">${escapeHtml(ordTxt)}</td>` : ''}
                <td class="py-1.5 px-2 detail-title-cell">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <div class="detail-title-clamp" title="${escapeHtml(cleanSong)}">${songTitleHtml}</div>
                    ${renderNotSungBadge(notSung)}
                    ${renderOneChorusBadge(r.isOneChorus)}
                  </div>${r.note ? `<div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(normalizeOneLineText(r.note))}</div>` : ''}
                </td>
                ${showCollabCol ? `<td class="py-1.5 px-2 whitespace-nowrap">${r.collab ? `<span class="text-slate-600">${escapeHtml(normalizeOneLineText(r.collab))}</span>` : '<span class="text-slate-300">-</span>'}</td>` : ''}
                <td class="py-1.5 px-2 whitespace-nowrap">${renderColoredBadge(normalizeSetlistType(r.type), getSetlistTypeColor(r.type))}</td>
                <td class="py-1.5 px-2 detail-title-cell text-slate-600"><div class="detail-title-clamp" title="${escapeHtml(cleanStream)}">${escapeHtml(cleanStream)}</div></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
    };

    let html = '';
    if (!sorted.length) {
      html = '<div class="py-8 text-center text-slate-400">該当するセットリストデータがありません</div>';
    } else if (opts && Array.isArray(opts.groups) && opts.groups.length) {
      const grouped = renderGroupedDetailModalSections(opts.groups, renderRowsTable, g => formatSetlistTrackCountLabel(g.items), sortOrder, focusLabel);
      html = grouped.html || (renderFlatDetailSortToolbar(sortOrder) + `<div class="sec-table-wrap">${renderRowsTable(sorted)}</div>`);
      focusIdxToScroll = grouped.focusIdx;
    } else {
      const backBtnHtml = (opts && opts.backToUniqueModal)
        ? `<div class="mb-2"><button type="button" onclick="returnToUniqueSongsModal()" class="text-xs font-bold text-purple-700 hover:underline cursor-pointer">← 曲一覧に戻る</button></div>`
        : '';
      html = backBtnHtml + (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + `<div class="sec-table-wrap">${renderRowsTable(sorted)}</div>`;
    }
    const activeGroupCnt = (opts && Array.isArray(opts.groups)) ? opts.groups.filter(g => g && g.items && g.items.length > 0).length : 0;
    openDetailModal(title, `${formatSetlistTrackCountLabel(sorted)}${activeGroupCnt > 0 ? `（${activeGroupCnt}区分）` : ''}`, html);
  } else if (kind === 'setlistSessions') {
    const sessions = buildSetlistSessionsList(list, sortOrder);

    const renderSessTable = (items) => {
      const sessRows = buildSetlistSessionsList(items, sortOrder);
      const showCollabCol = sessRows.some(s => s.collabs && s.collabs.length > 0);
      return `<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr><th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">日付${dateArrow}</th><th class="py-1.5 px-2">配信 / LIVE タイトル</th>${showCollabCol ? '<th class="py-1.5 px-2">コラボ</th>' : ''}<th class="py-1.5 px-2">種別</th><th class="py-1.5 px-2 text-right">曲数</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${sessRows.map(s => {
              const cleanTitle = normalizeOneLineText(s.streamTitle);
              const colTxt = (s.collabs && s.collabs.length) ? s.collabs.join(', ') : '';
              return `<tr class="hover:bg-purple-50/40">
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(s.dateStr)}</td>
                <td class="py-1.5 px-2 detail-title-cell font-bold text-slate-800"><div class="detail-title-clamp" title="${escapeHtml(cleanTitle)}">${escapeHtml(cleanTitle)}</div></td>
                ${showCollabCol ? `<td class="py-1.5 px-2 whitespace-nowrap">${colTxt ? `<span class="text-slate-600">${escapeHtml(colTxt)}</span>` : '<span class="text-slate-300">-</span>'}</td>` : ''}
                <td class="py-1.5 px-2 whitespace-nowrap">${renderColoredBadge(s.type, getSetlistTypeColor(s.type))}</td>
                <td class="py-1.5 px-2 font-mono text-right whitespace-nowrap text-slate-600">${s.songsCount}曲</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
    };

    let html = '';
    if (!sessions.length) {
      html = '<div class="py-8 text-center text-slate-400">該当する開催データがありません</div>';
    } else if (opts && Array.isArray(opts.groups) && opts.groups.length) {
      const grouped = renderGroupedDetailModalSections(
        opts.groups,
        renderSessTable,
        g => `${buildSetlistSessionsList(g.items, sortOrder).length}回 / ${g.items.length}曲`,
        sortOrder,
        focusLabel
      );
      html = grouped.html || (renderFlatDetailSortToolbar(sortOrder) + renderSessTable(list));
      focusIdxToScroll = grouped.focusIdx;
    } else {
      html = (sessions.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + renderSessTable(list);
    }
    const activeGroupCnt = (opts && Array.isArray(opts.groups)) ? opts.groups.filter(g => g && g.items && g.items.length > 0).length : 0;
    openDetailModal(title, `${sessions.length}回${activeGroupCnt > 0 ? `（${activeGroupCnt}区分）` : ''}`, html);
  }

  if (!skipAutoScroll) {
    const bodyEl = document.getElementById('detailModalBody');
    if (bodyEl) bodyEl.scrollTop = 0;
    if (focusIdxToScroll >= 0) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          scrollToDetailModalGroup(focusIdxToScroll, true);
        });
      });
    }
  }
}

function showStreamDetailModal(title, list, opts = {}) {
  detailModalState = { kind: 'stream', title, list: list || [], mode: '', opts: opts || {}, sortOrder: 'desc' };
  renderCurrentDetailModal(false);
}

function showVideoDetailModal(title, list, mode, opts = {}) {
  detailModalState = { kind: 'video', title, list: list || [], mode, opts: opts || {}, sortOrder: 'desc' };
  renderCurrentDetailModal(false);
}

function showReleaseDetailModal(title, list, opts = {}) {
  detailModalState = { kind: 'release', title, list: list || [], mode: '', opts: opts || {}, sortOrder: 'desc' };
  renderCurrentDetailModal(false);
}

function showEventDetailModal(title, list, opts = {}) {
  detailModalState = { kind: 'event', title, list: list || [], mode: '', opts: opts || {}, sortOrder: 'desc' };
  renderCurrentDetailModal(false);
}

function getUniqueSongModalKey(r) {
  if (!r) return '';
  const clean = cleanSingleLineField(r.title || '');
  if (!clean) return '';
  const cross = typeof normalizeSongCrossKey === 'function' ? normalizeSongCrossKey(clean) : '';
  return cross || clean.normalize('NFKC').toLowerCase();
}

function shouldRedirectSetlistModalToUnique(title, list, opts) {
  if (opts && (opts.backToUniqueModal || opts.forceRawRows || opts.isSingleSession)) return false;
  const t = String(title || '');
  if (/歌唱履歴/.test(t)) return false;
  if (opts && Array.isArray(opts.groups) && opts.groups.length > 0) return true;
  if (/一覧|初披露|レパートリー|共通|のみ歌唱/.test(t)) return true;

  const validRows = (Array.isArray(list) ? list : []).filter(r => r && !isSetlistRowExcluded(r));
  if (validRows.length <= 1) return false;

  // 1曲のみの歌唱履歴表示か判定
  const songKeys = new Set(validRows.map(getUniqueSongModalKey).filter(Boolean));
  if (songKeys.size <= 1) return false;

  // 単一枠（同一日付＋同一配信/LIVEタイトル）のセットリスト表示か判定
  const sessKeys = new Set(
    validRows.map(r => `${String(r.dateStr || '').split(' ')[0]}__${cleanSingleLineField(r.streamTitle || '')}`)
  );
  if (sessKeys.size <= 1) return false;

  return true;
}

function showSetlistDetailModal(title, list, opts = {}) {
  if (shouldRedirectSetlistModalToUnique(title, list, opts)) {
    showUniqueSongsDetailModal(title, list, opts);
    return;
  }
  detailModalState = { kind: 'setlist', title, list: list || [], mode: '', opts: opts || {}, sortOrder: 'desc' };
  renderCurrentDetailModal(false);
}

function buildSetlistSessionsList(list, sortOrder = 'desc') {
  const sessMap = {};
  (list || []).forEach(r => {
    const tp = normalizeSetlistType(r.type);
    const key = `${r.dateStr}_${r.streamTitle}_${tp}`;
    if (!sessMap[key]) {
      sessMap[key] = {
        dateStr: r.dateStr,
        sortKey: r.sortKey,
        streamTitle: r.streamTitle,
        type: tp,
        songsCount: 0,
        collabs: []
      };
    }
    if (!isSetlistRowExcluded(r)) sessMap[key].songsCount += 1;
    if (r.collab) {
      splitPersonNames(r.collab).forEach(n => {
        if (n && !sessMap[key].collabs.includes(n)) sessMap[key].collabs.push(n);
      });
    }
  });
  return Object.values(sessMap).sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
}

function showSetlistSessionsDetailModal(title, list, opts = {}) {
  detailModalState = { kind: 'setlistSessions', title, list: list || [], mode: '', opts: opts || {}, sortOrder: 'desc' };
  renderCurrentDetailModal(false);
}

// レパートリー・初披露・共通曲・単独曲・月別/年間歌唱曲一覧すべて共通：重複を除いた一意の曲リスト（1曲1行）
let uniqueSongsModalState = { title: '', list: [], sortMode: 'count_desc', opts: {} };

function setUniqueSongsModalSort(mode) {
  uniqueSongsModalState.sortMode = mode;
  renderUniqueSongsDetailModal(true);
}

function toggleUniqueSongsModalDateSort() {
  setUniqueSongsModalSort(uniqueSongsModalState.sortMode === 'date_desc' ? 'date_asc' : 'date_desc');
}

function toggleUniqueSongsModalCountSort() {
  setUniqueSongsModalSort(uniqueSongsModalState.sortMode === 'count_desc' ? 'count_asc' : 'count_desc');
}

function openUniqueModalSongHistory(songKeyOrTitle) {
  const entry = (window._uniqueModalEntryMap && window._uniqueModalEntryMap[songKeyOrTitle]) || null;
  if (entry) {
    showSetlistDetailModal(`「${entry.songTitle}」歌唱履歴`, entry.rows, { backToUniqueModal: true });
    return;
  }
  const rows = (window._uniqueModalMap && window._uniqueModalMap[songKeyOrTitle]) || [];
  showSetlistDetailModal(`「${songKeyOrTitle}」歌唱履歴`, rows, { backToUniqueModal: true });
}

function buildDeduplicatedSongEntries(rawList, sortMode, compareSides = null) {
  const validRows = (Array.isArray(rawList) ? rawList : []).filter(r => r && !isSetlistRowExcluded(r));
  const byKey = new Map();

  validRows.forEach(r => {
    const key = getUniqueSongModalKey(r);
    if (!key) return;
    if (!byKey.has(key)) {
      byKey.set(key, { key, rows: [], titleFreq: {} });
    }
    const bucket = byKey.get(key);
    bucket.rows.push(r);
    const cleanT = cleanSingleLineField(r.title || '');
    if (cleanT) {
      bucket.titleFreq[cleanT] = (bucket.titleFreq[cleanT] || 0) + 1;
    }
  });

  const ySetA = (compareSides && Array.isArray(compareSides.yearsA)) ? new Set(compareSides.yearsA.map(Number)) : null;
  const ySetB = (compareSides && Array.isArray(compareSides.yearsB)) ? new Set(compareSides.yearsB.map(Number)) : null;

  const entries = Array.from(byKey.values()).map(bucket => {
    const sortedDesc = bucket.rows.slice().sort((a, b) => String(b.sortKey || '').localeCompare(String(a.sortKey || '')));
    const latest = sortedDesc[0];
    const bestTitle = Object.entries(bucket.titleFreq)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))[0];
    const songTitle = (bestTitle && bestTitle[0]) || cleanSingleLineField((latest && latest.title) || '(無題)');
    const cntA = ySetA ? bucket.rows.filter(r => ySetA.has(Number(r.year))).length : 0;
    const cntB = ySetB ? bucket.rows.filter(r => ySetB.has(Number(r.year))).length : 0;
    return {
      key: bucket.key,
      songTitle,
      rows: bucket.rows,
      latest,
      cntA,
      cntB
    };
  });

  entries.sort((a, b) => {
    const latestA = String((a.latest && a.latest.sortKey) || '');
    const latestB = String((b.latest && b.latest.sortKey) || '');
    if (sortMode === 'count_asc') {
      return a.rows.length - b.rows.length || latestB.localeCompare(latestA) || a.songTitle.localeCompare(b.songTitle, 'ja');
    }
    if (sortMode === 'date_desc') {
      return latestB.localeCompare(latestA) || b.rows.length - a.rows.length || a.songTitle.localeCompare(b.songTitle, 'ja');
    }
    if (sortMode === 'date_asc') {
      return latestA.localeCompare(latestB) || b.rows.length - a.rows.length || a.songTitle.localeCompare(b.songTitle, 'ja');
    }
    return b.rows.length - a.rows.length || (b.cntA - a.cntA) || latestB.localeCompare(latestA) || a.songTitle.localeCompare(b.songTitle, 'ja');
  });

  return { entries, validRowsCount: validRows.length };
}

function showUniqueSongsDetailModal(title, list, opts = {}) {
  const defaultSort = (opts && opts.defaultSort) ? opts.defaultSort : 'count_desc';
  uniqueSongsModalState = { title, list: list || [], sortMode: defaultSort, opts: opts || {} };
  renderUniqueSongsDetailModal(false);
}

function renderUniqueSongsDetailModal(skipAutoScroll = false) {
  const { title, list, opts } = uniqueSongsModalState;
  const sortMode = uniqueSongsModalState.sortMode === 'count' ? 'count_desc' : (uniqueSongsModalState.sortMode || 'count_desc');
  const compareSides = (opts && opts.compareSides) ? opts.compareSides : null;
  const hasGroups = !!(opts && Array.isArray(opts.groups) && opts.groups.some(g => g && Array.isArray(g.items) && g.items.length > 0));
  const focusLabel = (opts && opts.focusLabel) ? String(opts.focusLabel) : '';

  const dateArrow = sortMode === 'date_desc' ? ' ↓' : (sortMode === 'date_asc' ? ' ↑' : ' ⇅');
  const countArrow = sortMode === 'count_desc' ? ' ↓' : (sortMode === 'count_asc' ? ' ↑' : ' ⇅');

  window._uniqueModalMap = {};
  window._uniqueModalEntryMap = {};

  const buildSortSegHtml = () => `<div class="seg-wrap-sm">
    <button type="button" onclick="setUniqueSongsModalSort('count_desc')" class="${sortMode === 'count_desc' ? 'seg-sm-on' : 'seg-sm-off'}">回数：多い順</button>
    <button type="button" onclick="setUniqueSongsModalSort('count_asc')" class="${sortMode === 'count_asc' ? 'seg-sm-on' : 'seg-sm-off'}">回数：少ない順</button>
    <button type="button" onclick="setUniqueSongsModalSort('date_desc')" class="${sortMode === 'date_desc' ? 'seg-sm-on' : 'seg-sm-off'}">最終歌唱日：新しい順</button>
    <button type="button" onclick="setUniqueSongsModalSort('date_asc')" class="${sortMode === 'date_asc' ? 'seg-sm-on' : 'seg-sm-off'}">最終歌唱日：古い順</button>
  </div>`;

  const renderUniqueTableHtml = (entries, scopePrefix = '') => {
    if (!entries.length) {
      return '<div class="py-6 text-center text-slate-400">該当する曲がありません</div>';
    }
    const showCollabCol = entries.some(({ rows }) => rows.some(r => r && String(r.collab || '').trim() !== ''));
    const countColHeader = compareSides
      ? `回数（<span class="text-rose-600">${escapeHtml(compareSides.labelA)}</span> / <span class="text-sky-600">${escapeHtml(compareSides.labelB)}</span>）${countArrow}`
      : `回数${countArrow}`;

    return `<div class="overflow-x-auto custom-scroll">
      <table class="detail-modal-table w-full text-left">
        <thead class="text-purple-950 sticky top-0 z-10 whitespace-nowrap">
          <tr>
            <th class="py-1.5 px-2">曲名</th>
            <th class="py-1.5 px-2 text-center cursor-pointer hover:bg-purple-100 select-none" onclick="toggleUniqueSongsModalCountSort()">${countColHeader}</th>
            ${showCollabCol ? '<th class="py-1.5 px-2">コラボ</th>' : ''}
            <th class="py-1.5 px-2">種別内訳</th>
            <th class="py-1.5 px-2 text-right cursor-pointer hover:bg-purple-100 select-none" onclick="toggleUniqueSongsModalDateSort()">最終歌唱日${dateArrow}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${entries.map(entry => {
            const { songTitle, rows, latest, cntA, cntB } = entry;
            const lookupKey = scopePrefix ? `${scopePrefix}__${entry.key}` : entry.key;
            window._uniqueModalEntryMap[lookupKey] = entry;
            window._uniqueModalMap[songTitle] = rows;

            const typeCounts = {};
            rows.forEach(r => {
              const tp = normalizeSetlistType(r.type);
              typeCounts[tp] = (typeCounts[tp] || 0) + 1;
            });
            const badgesHtml = Object.entries(typeCounts)
              .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
              .map(([tp, cnt]) => `${renderColoredBadge(tp, getSetlistTypeColor(tp))}<span class="text-[10px] font-mono text-slate-500 ml-0.5">${cnt}</span>`)
              .join('<span class="mx-1.5 text-slate-300">/</span>');
            const safeLookup = escapeJsAttr(lookupKey);
            const oneCnt = rows.filter(r => r && r.isOneChorus).length;
            const oneBadge = oneCnt === 0 ? '' : (oneCnt === rows.length ? renderOneChorusBadge(true) : renderOneChorusBadge(true, `ワンコーラス×${oneCnt}`));
            const collabs = [];
            rows.forEach(r => {
              if (r && r.collab) {
                splitPersonNames(r.collab).forEach(n => {
                  if (n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n.trim()) && !collabs.includes(n.trim())) collabs.push(n.trim());
                });
              }
            });

            const countCellHtml = compareSides
              ? `<span class="text-rose-600">×${cntA}</span><span class="mx-1 text-slate-400 font-normal">/</span><span class="text-sky-600">×${cntB}</span>`
              : `×${rows.length}`;

            return `<tr onclick="openUniqueModalSongHistory('${safeLookup}')" class="hover:bg-purple-50/50 cursor-pointer">
              <td class="py-1.5 px-2 detail-title-cell font-bold text-slate-800">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <div class="detail-title-clamp">${escapeHtml(normalizeOneLineText(songTitle))}</div>
                  ${oneBadge}
                </div>
              </td>
              <td class="py-1.5 px-2 text-center font-mono font-bold text-purple-700 whitespace-nowrap">${countCellHtml}</td>
              ${showCollabCol ? `<td class="py-1.5 px-2 whitespace-nowrap">${collabs.length ? `<span class="text-slate-600">${escapeHtml(collabs.join(', '))}</span>` : '<span class="text-slate-300">-</span>'}</td>` : ''}
              <td class="py-1.5 px-2 whitespace-nowrap"><div class="flex items-center flex-nowrap">${badgesHtml}</div></td>
              <td class="py-1.5 px-2 font-mono text-right text-slate-500 whitespace-nowrap">${escapeHtml((latest && latest.dateStr) || '')}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
  };

  if (hasGroups) {
    const activeGroups = opts.groups
      .map((g, gIdx) => {
        const built = buildDeduplicatedSongEntries((g && g.items) || [], sortMode, null);
        return {
          ...g,
          gIdx,
          entries: built.entries,
          validRowsCount: built.validRowsCount
        };
      })
      .filter(g => g.entries.length > 0);

    if (!activeGroups.length) {
      openDetailModal(title, '0曲', '<div class="py-8 text-center text-slate-400">該当する曲がありません</div>');
      return;
    }

    const focusIdx = focusLabel ? activeGroups.findIndex(g => g.label === focusLabel) : -1;
    const fmtGrpBadge = g => g.validRowsCount > g.entries.length
      ? `${g.entries.length}曲（延べ${g.validRowsCount}回）`
      : `${g.entries.length}曲`;

    const navBtnsHtml = activeGroups.length > 1
      ? activeGroups.map((g, idx) => {
          const dotCol = getModalDisplayColor(g.color || '#9333ea');
          const txtCol = getReadableTagTextColor(g.color || '#9333ea');
          const isFocus = idx === focusIdx;
          const bdrStyle = isFocus ? `border-bottom:2px solid ${dotCol};` : 'border-bottom:2px solid transparent;';
          return `<button type="button" onclick="scrollToDetailModalGroup(${idx}, true)" class="inline-flex items-center gap-1.5 px-1.5 py-1 text-[11px] font-bold hover:opacity-80 cursor-pointer whitespace-nowrap" style="color:${txtCol}; ${bdrStyle}">
            <span class="w-2 h-2 rounded-[1.5px] shrink-0" style="background-color:${dotCol};"></span>
            <span>${escapeHtml(g.label)}</span>
            <span class="font-mono text-slate-500">${escapeHtml(fmtGrpBadge(g))}</span>
          </button>`;
        }).join('')
      : '<span class="text-[11px] text-slate-400">行をクリックすると歌唱履歴を表示します</span>';

    const toolbarHtml = `<div class="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 sec-divider-b">
      <div class="flex flex-wrap items-center gap-2 min-w-0">${navBtnsHtml}</div>
      ${buildSortSegHtml()}
    </div>`;

    const sectionsHtml = activeGroups.map((g, idx) => {
      const dotCol = getModalDisplayColor(g.color || '#9333ea');
      const txtCol = getReadableTagTextColor(g.color || '#9333ea');
      return `<div id="detailModalGroup-${idx}" class="space-y-1.5">
        <div class="flex items-baseline justify-between gap-2 pb-1.5 sec-divider-b">
          <span class="inline-flex items-center gap-2 text-xs font-bold min-w-0" style="color:${txtCol};">
            <span class="w-1 h-3.5 rounded-[1px] shrink-0" style="background-color:${dotCol};"></span>
            <span class="truncate">${escapeHtml(g.label)}</span>
          </span>
          <span class="text-[11px] font-bold font-mono text-slate-500 whitespace-nowrap shrink-0">${escapeHtml(fmtGrpBadge(g))}</span>
        </div>
        <div class="sec-table-wrap">${renderUniqueTableHtml(g.entries, `grp${idx}`)}</div>
      </div>`;
    }).join('');

    const pooledAll = buildDeduplicatedSongEntries(activeGroups.flatMap(g => g.items || []), sortMode, null);
    openDetailModal(
      title,
      `${pooledAll.entries.length}曲（${activeGroups.length}区分・延べ${pooledAll.validRowsCount}回）`,
      `${toolbarHtml}<div class="space-y-6">${sectionsHtml}</div>`
    );

    if (!skipAutoScroll) {
      const bodyEl = document.getElementById('detailModalBody');
      if (bodyEl) bodyEl.scrollTop = 0;
      if (focusIdx >= 0) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            scrollToDetailModalGroup(focusIdx, true);
          });
        });
      }
    }
    return;
  }

  const { entries, validRowsCount } = buildDeduplicatedSongEntries(list, sortMode, compareSides);
  const toolbarHtml = entries.length
    ? `<div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <span class="text-[11px] text-slate-400">行をクリックすると歌唱履歴を表示します</span>
        ${buildSortSegHtml()}
      </div>`
    : '';

  const html = entries.length
    ? `${toolbarHtml}<div class="sec-table-wrap">${renderUniqueTableHtml(entries, '')}</div>`
    : '<div class="py-8 text-center text-slate-400">該当する曲がありません</div>';

  let headerCountStr = `${entries.length}曲（延べ ${validRowsCount}回）`;
  if (compareSides) {
    const sumA = entries.reduce((acc, e) => acc + e.cntA, 0);
    const sumB = entries.reduce((acc, e) => acc + e.cntB, 0);
    headerCountStr = `${entries.length}曲（${compareSides.labelA} 延べ${sumA}回 ／ ${compareSides.labelB} 延べ${sumB}回）`;
  } else if (validRowsCount === entries.length) {
    headerCountStr = `${entries.length}曲`;
  }

  openDetailModal(title, headerCountStr, html);
  if (!skipAutoScroll) {
    const bodyEl = document.getElementById('detailModalBody');
    if (bodyEl) bodyEl.scrollTop = 0;
  }
}

let currentEditThumbValue = '';
let currentEditThumbPosX = 50;
let currentEditThumbPosY = 50;

function parseThumbPosXY(posStr) {
  const m = String(posStr || '').trim().match(/^(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/);
  if (!m) return { x: 50, y: 50 };
  return {
    x: Math.max(0, Math.min(100, Number(m[1]))),
    y: Math.max(0, Math.min(100, Number(m[2])))
  };
}

function getCurrentEditThumbPosStr() {
  const x = Math.round(currentEditThumbPosX);
  const y = Math.round(currentEditThumbPosY);
  return `${x}% ${y}%`;
}

function resetEditThumbPos() {
  currentEditThumbPosX = 50;
  currentEditThumbPosY = 50;
  const box = document.getElementById('editThumbPreviewBox');
  const img = box ? box.querySelector('img') : null;
  if (img) img.style.objectPosition = '50% 50%';
  updateEditThumbPosIndicator();
}

function updateEditThumbPosIndicator() {
  const badge = document.getElementById('editThumbPosBadge');
  if (badge) {
    badge.textContent = `表示位置 ${Math.round(currentEditThumbPosX)}% / ${Math.round(currentEditThumbPosY)}%`;
  }
}

function setupEditThumbDrag(box, imgEl) {
  if (!box || !imgEl) return;
  const hintEl = document.getElementById('editThumbDragHint');
  const resetBtn = document.getElementById('editThumbResetPosBtn');

  const evaluateDraggable = () => {
    const natW = imgEl.naturalWidth || 0;
    const natH = imgEl.naturalHeight || 0;
    if (!natW || !natH) return;
    const boxRect = box.getBoundingClientRect();
    const fallbackRatio = box.classList.contains('aspect-square') ? 1 : (16 / 9);
    const boxRatio = (boxRect.width && boxRect.height) ? (boxRect.width / boxRect.height) : fallbackRatio;
    const imgRatio = natW / natH;
    const canDragY = imgRatio < boxRatio - 0.03;
    const canDragX = imgRatio > boxRatio + 0.03;
    const canDrag = canDragY || canDragX;

    box.classList.toggle('thumb-crop-draggable', canDrag);
    if (hintEl) {
      hintEl.classList.toggle('hidden', !canDrag);
      if (canDragY) hintEl.textContent = '↕️ 上下にドラッグして表示範囲を調整';
      else if (canDragX) hintEl.textContent = '↔️ 左右にドラッグして表示範囲を調整';
    }
    if (resetBtn) resetBtn.classList.toggle('hidden', !canDrag);
    const badge = document.getElementById('editThumbPosBadge');
    if (badge) badge.classList.toggle('hidden', !canDrag);
  };

  if (imgEl.complete && imgEl.naturalWidth) {
    evaluateDraggable();
  } else {
    imgEl.addEventListener('load', evaluateDraggable, { once: true });
  }

  let dragging = false;
  let startClientX = 0;
  let startClientY = 0;
  let startPosX = 50;
  let startPosY = 50;
  let overflowX = 0;
  let overflowY = 0;

  box.onpointerdown = (ev) => {
    if (!box.classList.contains('thumb-crop-draggable')) return;
    const natW = imgEl.naturalWidth || 0;
    const natH = imgEl.naturalHeight || 0;
    if (!natW || !natH) return;
    const rect = box.getBoundingClientRect();
    const boxRatio = rect.width / Math.max(1, rect.height);
    const imgRatio = natW / natH;

    if (imgRatio < boxRatio) {
      const renderedH = rect.width / imgRatio;
      overflowY = Math.max(0, renderedH - rect.height);
      overflowX = 0;
    } else {
      const renderedW = rect.height * imgRatio;
      overflowX = Math.max(0, renderedW - rect.width);
      overflowY = 0;
    }
    if (overflowX < 1 && overflowY < 1) return;

    dragging = true;
    startClientX = ev.clientX;
    startClientY = ev.clientY;
    startPosX = currentEditThumbPosX;
    startPosY = currentEditThumbPosY;
    if (typeof box.setPointerCapture === 'function') {
      try { box.setPointerCapture(ev.pointerId); } catch (e) {}
    }
    ev.preventDefault();
  };

  box.onpointermove = (ev) => {
    if (!dragging) return;
    const dx = ev.clientX - startClientX;
    const dy = ev.clientY - startClientY;
    if (overflowY >= 1) {
      currentEditThumbPosY = Math.max(0, Math.min(100, startPosY - (dy / overflowY) * 100));
    }
    if (overflowX >= 1) {
      currentEditThumbPosX = Math.max(0, Math.min(100, startPosX - (dx / overflowX) * 100));
    }
    imgEl.style.objectPosition = `${currentEditThumbPosX.toFixed(1)}% ${currentEditThumbPosY.toFixed(1)}%`;
    updateEditThumbPosIndicator();
    ev.preventDefault();
  };

  const endDrag = (ev) => {
    if (!dragging) return;
    dragging = false;
    if (typeof box.releasePointerCapture === 'function') {
      try { box.releasePointerCapture(ev.pointerId); } catch (e) {}
    }
  };
  box.onpointerup = endDrag;
  box.onpointercancel = endDrag;
}

function updateEditThumbPreviewUI(src, infoText = '', posStr = '') {
  const box = document.getElementById('editThumbPreviewBox');
  const clearBtn = document.getElementById('editThumbClearBtn');
  const resetBtn = document.getElementById('editThumbResetPosBtn');
  const hintEl = document.getElementById('editThumbDragHint');
  const infoEl = document.getElementById('editThumbInfoText');

  if (posStr) {
    const parsed = parseThumbPosXY(posStr);
    currentEditThumbPosX = parsed.x;
    currentEditThumbPosY = parsed.y;
  } else if (!src) {
    currentEditThumbPosX = 50;
    currentEditThumbPosY = 50;
  }

  if (box) {
    box.onpointerdown = null;
    box.onpointermove = null;
    box.onpointerup = null;
    box.onpointercancel = null;
    box.classList.remove('thumb-crop-draggable');
    if (src) {
      box.classList.remove('hidden');
      const posCss = `${Math.round(currentEditThumbPosX)}% ${Math.round(currentEditThumbPosY)}%`;
      box.innerHTML = `<img src="${escapeHtml(src)}" alt="preview" draggable="false" style="object-position:${posCss};" class="w-full h-full object-cover pointer-events-none select-none" />
        <span id="editThumbPosBadge" class="hidden absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-slate-900/70 text-white text-[10px] font-mono pointer-events-none">表示位置 ${Math.round(currentEditThumbPosX)}% / ${Math.round(currentEditThumbPosY)}%</span>`;
      const imgEl = box.querySelector('img');
      setupEditThumbDrag(box, imgEl);
    } else {
      box.classList.add('hidden');
      box.innerHTML = '';
      if (hintEl) hintEl.classList.add('hidden');
      if (resetBtn) resetBtn.classList.add('hidden');
    }
  }
  if (clearBtn) clearBtn.classList.toggle('hidden', !src);
  if (infoEl && infoText) infoEl.textContent = infoText;
}

function clearEditThumb() {
  currentEditThumbValue = '';
  currentEditThumbPosX = 50;
  currentEditThumbPosY = 50;
  const inp = document.getElementById('editThumbFileInput');
  if (inp) inp.value = '';
  updateEditThumbPreviewUI('', 'サムネイルを解除しました（「保存して反映」で確定します）。');
}

function processEditThumbBlob(blob, sourceLabel = '画像') {
  if (!blob) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxW = 1280;
        const maxH = 1920;
        let w = img.width;
        let h = img.height;
        if (w > maxW) {
          h = Math.max(1, Math.round(h * (maxW / w)));
          w = maxW;
        }
        if (h > maxH) {
          w = Math.max(1, Math.round(w * (maxH / h)));
          h = maxH;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        let dataUrl = canvas.toDataURL('image/webp', 0.92);
        if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        }
        currentEditThumbValue = dataUrl;
        currentEditThumbPosX = 50;
        currentEditThumbPosY = 50;
        const kb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
        const boxEl = document.getElementById('editThumbPreviewBox');
        const isSquareBox = !!(boxEl && boxEl.classList.contains('aspect-square'));
        const targetRatio = isSquareBox ? 1 : (16 / 9);
        const imgRatio = w / Math.max(1, h);
        const needsCropDrag = Math.abs(imgRatio - targetRatio) > 0.04;
        const guide = needsCropDrag
          ? `${sourceLabel}を高画質WebPで読み込みました（${w}×${h}px / 約${kb}KB）。${isSquareBox ? '正方形枠' : 'プレビュー枠'}をドラッグして表示位置を調整できます。`
          : `${sourceLabel}を高画質WebPで読み込みました（${w}×${h}px / 約${kb}KB）。フォルダ保存時に外部WebPファイルとして出力されます。`;
        updateEditThumbPreviewUI(dataUrl, guide, '50% 50%');
        showToast(`🖼️ ${sourceLabel}を貼り付けました（約${kb}KB）`);
      } catch (err) {
        console.error('Thumb compress error:', err);
        showToast('⚠️ 画像の読み込みに失敗しました');
      }
    };
    img.onerror = () => showToast('⚠️ 画像を開けませんでした');
    img.src = reader.result;
  };
  reader.readAsDataURL(blob);
}

function onEditThumbFileSelected(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  processEditThumbBlob(file, '選択画像');
}

async function pasteEditThumbFromClipboard() {
  if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
    showToast('📋 Ctrl + V キーで画像を貼り付けてください');
    return;
  }
  try {
    const clipItems = await navigator.clipboard.read();
    for (const item of clipItems) {
      const imgType = (item.types || []).find(t => t.startsWith('image/'));
      if (imgType) {
        const blob = await item.getType(imgType);
        processEditThumbBlob(blob, 'クリップボード画像');
        return;
      }
    }
    showToast('⚠️ クリップボードに画像が見つかりません');
  } catch (err) {
    console.warn('Clipboard read fallback:', err);
    showToast('📋 この画面で Ctrl + V を押して貼り付けてください');
  }
}

function isEditThumbPasteActive() {
  const modal = document.getElementById('editModal');
  const wrap = document.getElementById('editFieldThumbWrap');
  return !!(modal && !modal.classList.contains('hidden') && wrap && !wrap.classList.contains('hidden'));
}

// 編集モーダル表示中：Ctrl+V / Cmd+V でクリップボードの画像をそのまま貼り付け
document.addEventListener('paste', (ev) => {
  if (!isEditThumbPasteActive()) return;
  const cd = ev.clipboardData || window.clipboardData;
  if (!cd) return;

  const items = Array.from(cd.items || []);
  const imgItem = items.find(it => it && it.kind === 'file' && String(it.type || '').startsWith('image/'));
  if (imgItem) {
    const blob = imgItem.getAsFile();
    if (blob) {
      ev.preventDefault();
      processEditThumbBlob(blob, 'コピペ画像');
      return;
    }
  }
  const files = Array.from(cd.files || []);
  const imgFile = files.find(f => f && String(f.type || '').startsWith('image/'));
  if (imgFile) {
    ev.preventDefault();
    processEditThumbBlob(imgFile, 'コピペ画像');
  }
});

// 編集モーダルのプレビュー枠：画像のドラッグ＆ドロップにも対応
window.addEventListener('DOMContentLoaded', () => {
  const box = document.getElementById('editThumbPreviewBox');
  if (!box) return;
  ['dragenter', 'dragover'].forEach(evName => {
    box.addEventListener(evName, (ev) => {
      if (!isEditThumbPasteActive()) return;
      ev.preventDefault();
      box.classList.add('drop-active');
    });
  });
  ['dragleave', 'drop'].forEach(evName => {
    box.addEventListener(evName, (ev) => {
      ev.preventDefault();
      box.classList.remove('drop-active');
    });
  });
  box.addEventListener('drop', (ev) => {
    if (!isEditThumbPasteActive()) return;
    const files = Array.from((ev.dataTransfer && ev.dataTransfer.files) || []);
    const imgFile = files.find(f => f && String(f.type || '').startsWith('image/'));
    if (imgFile) {
      processEditThumbBlob(imgFile, 'ドロップ画像');
    } else {
      showToast('⚠️ 画像ファイルをドロップしてください');
    }
  });
});

function closeEditModal() {
  currentEditTarget = null;
  const modal = document.getElementById('editModal');
  if (modal) modal.classList.add('hidden');
}
