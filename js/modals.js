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
}

function openDetailModal(title, countText, bodyHtml) {
  document.getElementById('detailModalTitle').textContent = title;
  document.getElementById('detailModalCount').textContent = countText;
  document.getElementById('detailModalBody').innerHTML = bodyHtml;
  document.getElementById('detailModal').classList.remove('hidden');
}

function closeDetailModal() {
  document.getElementById('detailModal').classList.add('hidden');
}

function openImageLightbox(src, caption = '', linkUrl = '') {
  let lb = document.getElementById('imageLightboxOverlay');
  if (!lb) {
    lb = document.createElement('div');
    lb.id = 'imageLightboxOverlay';
    lb.className = 'fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4';
    lb.onclick = () => lb.classList.add('hidden');
    lb.innerHTML = `<div class="max-w-3xl w-full flex flex-col items-center gap-2" onclick="event.stopPropagation()">
      <img id="imageLightboxImg" src="" alt="" referrerpolicy="no-referrer" class="max-h-[80vh] max-w-full rounded-xl shadow-2xl border border-white/20 object-contain bg-black" />
      <div class="flex items-center justify-between gap-2 w-full max-w-2xl px-1 text-white text-xs">
        <span id="imageLightboxCaption" class="font-bold truncate"></span>
        <div class="flex items-center gap-1.5 shrink-0">
          <a id="imageLightboxLink" href="#" target="_blank" rel="noopener noreferrer" class="hidden px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold transition">動画を開く ↗</a>
          <button type="button" onclick="document.getElementById('imageLightboxOverlay').classList.add('hidden')" class="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-bold cursor-pointer">閉じる ×</button>
        </div>
      </div>
    </div>`;
    document.body.appendChild(lb);
  }
  document.getElementById('imageLightboxImg').src = src;
  document.getElementById('imageLightboxCaption').textContent = caption || '';
  const linkEl = document.getElementById('imageLightboxLink');
  if (linkEl) {
    if (linkUrl) {
      linkEl.href = linkUrl;
      linkEl.classList.remove('hidden');
    } else {
      linkEl.classList.add('hidden');
    }
  }
  lb.classList.remove('hidden');
}

function normalizeOneLineText(str) {
  return String(str == null ? '' : str).replace(/\r?\n+/g, ' ').trim();
}

function getModalDisplayColor(hex) {
  if (!hex) return '#9333ea';
  return (!isDarkMode() && typeof softenColorForLightMode === 'function')
    ? softenColorForLightMode(hex)
    : hex;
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
  return `<button type="button" onclick="toggleDetailModalSortOrder()" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 transition cursor-pointer whitespace-nowrap shrink-0" title="日付の昇順・降順を切り替え">${label}</button>`;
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

  const focusIdx = focusLabel
    ? activeGroups.findIndex(g => g.label === focusLabel)
    : -1;

  const navBtnsHtml = activeGroups.length > 1
    ? activeGroups.map((g, idx) => {
        const c = getModalDisplayColor(g.color || '#9333ea');
        const badgeTxt = typeof getBadgeTextFn === 'function' ? getBadgeTextFn(g) : `${g.items.length}件`;
        const isFocus = idx === focusIdx;
        const borderStyle = isFocus ? `border:2px solid ${c};` : `border:1px solid ${c}44;`;
        return `<button type="button" onclick="scrollToDetailModalGroup(${idx}, true)" class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold transition hover:opacity-80 cursor-pointer whitespace-nowrap" style="background-color:${c}1a; color:${c}; ${borderStyle}">
          <span class="w-2 h-2 rounded-full shrink-0" style="background-color:${c};"></span>
          <span>${escapeHtml(g.label)}</span>
          <span class="font-mono font-black">${escapeHtml(badgeTxt)}</span>
        </button>`;
      }).join('')
    : '';

  const toolbarHtml = `<div class="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-100">
    <div class="flex flex-wrap items-center gap-1.5 min-w-0">${navBtnsHtml}</div>
    ${renderDetailModalSortBtnHtml(sortOrder)}
  </div>`;

  const sectionsHtml = activeGroups.map((g, idx) => {
    const c = getModalDisplayColor(g.color || '#9333ea');
    const badgeTxt = typeof getBadgeTextFn === 'function' ? getBadgeTextFn(g) : `${g.items.length}件`;
    return `<div id="detailModalGroup-${idx}" class="rounded-xl p-2.5 bg-slate-50/80 border border-slate-100">
      <div class="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-slate-100 px-0.5">
        <span class="inline-flex items-center gap-1.5 text-xs font-black text-purple-700 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:${c};"></span>
          <span class="truncate">${escapeHtml(g.label)}</span>
        </span>
        <span class="px-2 py-0.5 rounded-full bg-purple-100/70 text-purple-700 text-[10px] font-bold font-mono whitespace-nowrap shrink-0">${escapeHtml(badgeTxt)}</span>
      </div>
      <div class="bg-white rounded-lg border border-slate-100 overflow-hidden">
        ${renderTableFn(g.items)}
      </div>
    </div>`;
  }).join('');

  return {
    html: `${toolbarHtml}<div class="space-y-3">${sectionsHtml}</div>`,
    focusIdx
  };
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
      return `<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr>${hasAnyThumb ? '<th class="py-1.5 px-2"></th>' : ''}<th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">日時${dateArrow}</th><th class="py-1.5 px-2">タイトル</th><th class="py-1.5 px-2">タグ</th><th class="py-1.5 px-2 text-right">時間</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(s => {
              const cleanTitle = normalizeOneLineText(s.title);
              return `<tr class="hover:bg-purple-50/40 ${s.isError ? 'bg-slate-50/80 text-slate-400' : ''}">
                ${hasAnyThumb ? `<td class="py-1.5 px-2 w-24 sm:w-28 whitespace-nowrap">${renderStreamThumbHtml(s.thumb, cleanTitle, s.thumbPos)}</td>` : ''}
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(s.dateStr)}</td>
                <td class="py-1.5 px-2 detail-title-cell"><div class="detail-title-clamp" title="${escapeHtml(cleanTitle)}">${renderExcludedTitleHtml(cleanTitle, !!s.isError, '回数除外')}</div></td>
                <td class="py-1.5 px-2 whitespace-nowrap"><div class="flex flex-nowrap gap-1">${(s.tags || []).map(t => renderColoredBadge(t, getStreamCatColor(t))).join('')}</div></td>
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
          return `${g.items.length}件 / ${formatHours1Dec(sec)}h`;
        },
        sortOrder,
        focusLabel
      );
      html = grouped.html || (renderFlatDetailSortToolbar(sortOrder) + renderRowsTable(sorted));
      focusIdxToScroll = grouped.focusIdx;
    } else {
      html = (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + renderRowsTable(sorted);
    }
    const activeGroupCnt = (opts && Array.isArray(opts.groups)) ? opts.groups.filter(g => g && g.items && g.items.length > 0).length : 0;
    const grpSuffix = activeGroupCnt > 0 ? `（${activeGroupCnt}区分）` : '';
    openDetailModal(title, `${sorted.length}件${grpSuffix} ／ 合計 ${formatSecondsHMS(totalSec)} (${formatHours1Dec(totalSec)}h)`, html);
  } else if (kind === 'video') {
    const sorted = (list || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
    const validCnt = sorted.filter(v => mode === 'full' ? !isFullVideoExcluded(v) : !v.isExcluded).length;

    const renderRowsTable = (items) => {
      const rows = (items || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
      return `<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr><th class="py-1.5 px-2"></th><th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">投稿日${dateArrow}</th><th class="py-1.5 px-2">タイトル</th><th class="py-1.5 px-2">種別/分類</th><th class="py-1.5 px-2">作曲者</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(v => {
              const excluded = mode === 'full' ? isFullVideoExcluded(v) : !!v.isExcluded;
              const vidUrl = String(v.url || '').trim();
              const cleanTitle = normalizeOneLineText(v.title);
              const titleInner = renderExcludedTitleHtml(cleanTitle, excluded, '回数除外');
              const titleHtml = vidUrl
                ? `<a href="${escapeHtml(vidUrl)}" target="_blank" rel="noopener noreferrer" class="hover:underline block" title="${escapeHtml(cleanTitle)}"><div class="detail-title-clamp">${titleInner} <span class="text-[10px] text-purple-500">↗</span></div></a>`
                : `<div class="detail-title-clamp" title="${escapeHtml(cleanTitle)}">${titleInner}</div>`;
              return `<tr class="hover:bg-purple-50/40 ${excluded ? 'bg-slate-50/80 text-slate-400' : ''}">
                <td class="py-1.5 px-2 w-24 sm:w-28 whitespace-nowrap">${renderVideoThumbHtml(vidUrl, cleanTitle, v.thumbUrl)}</td>
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(v.dateStr)}</td>
                <td class="py-1.5 px-2 detail-title-cell">${titleHtml}</td>
                <td class="py-1.5 px-2 whitespace-nowrap">${mode === 'full' ? renderColoredBadge(v.type || 'Solo', getFullTypeColor(v.type)) : renderColoredBadge(v.category || 'Shortのみ', getShortCatColor(v.category))}</td>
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
          const vc = (g.items || []).filter(v => mode === 'full' ? !isFullVideoExcluded(v) : !v.isExcluded).length;
          return vc === g.items.length ? `${g.items.length}本` : `${vc}本 (全${g.items.length}件)`;
        },
        sortOrder,
        focusLabel
      );
      html = grouped.html || (renderFlatDetailSortToolbar(sortOrder) + renderRowsTable(sorted));
      focusIdxToScroll = grouped.focusIdx;
    } else if (opts && opts.groupByMonth) {
      const groups = {};
      sorted.forEach(v => {
        const k = `${v.year}年${v.month}月`;
        if (!groups[k]) groups[k] = [];
        groups[k].push(v);
      });
      const entries = Object.entries(groups);
      const bar = sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '';
      if (entries.length > 1) {
        html = `${bar}<div class="space-y-3">${entries.map(([ym, items]) => `
          <div class="rounded-xl p-2.5 bg-slate-50/80 border border-slate-100">
            <div class="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100 px-0.5">
              <span class="text-xs font-black text-purple-700">📅 ${escapeHtml(ym)}</span>
              <span class="px-2 py-0.5 rounded-full bg-purple-100/70 text-purple-700 text-[10px] font-bold">${items.length}本</span>
            </div>
            <div class="bg-white rounded-lg border border-slate-100 overflow-hidden">${renderRowsTable(items)}</div>
          </div>
        `).join('')}</div>`;
      } else {
        html = bar + renderRowsTable(sorted);
      }
    } else {
      html = (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + renderRowsTable(sorted);
    }
    const activeGroupCnt = (opts && Array.isArray(opts.groups)) ? opts.groups.filter(g => g && g.items && g.items.length > 0).length : 0;
    const grpSuffix = activeGroupCnt > 0 ? `（${activeGroupCnt}区分）` : '';
    const countText = (validCnt === sorted.length ? `${sorted.length}本` : `${validCnt}本（除外含む全${sorted.length}件）`) + grpSuffix;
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
              const chColor = ch === 'リアル' ? '#ec4899' : '#0ea5e9';
              const linked = (typeof getEventLinkedSetlistByDate === 'function') ? getEventLinkedSetlistByDate(e.dateStr, e) : [];
              const cleanTitle = normalizeOneLineText(e.title);
              const safeDate = escapeHtml(e.dateStr).replace(/'/g, "\\'");
              const safeTitle = escapeHtml(cleanTitle).replace(/'/g, "\\'");
              const slBtn = linked.length
                ? `<button type="button" onclick="openEventSetlistModal('${safeDate}', '${safeTitle}')" class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-50 text-pink-700 border border-pink-100 hover:bg-purple-100 cursor-pointer whitespace-nowrap">🎤 Setlist (${linked.length})</button>`
                : '<span class="text-slate-300">-</span>';
              const dateKey = `${e.year}-${String(e.month).padStart(2, '0')}-${String(e.day).padStart(2, '0')}`;
              const dow = new Date(e.year, e.month - 1, e.day).getDay();
              const holName = (typeof autoCalHolidays !== 'undefined' && autoCalHolidays[dateKey]) ? autoCalHolidays[dateKey] : '';
              const holHtml = holName
                ? `<div class="mt-0.5"><span class="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold font-sans bg-rose-50 text-rose-600 border border-rose-100 whitespace-nowrap">🎌 ${escapeHtml(holName)}</span></div>`
                : '';
              return `<tr class="hover:bg-purple-50/40">
                ${hasAnyThumb ? `<td class="py-1.5 px-2 w-24 sm:w-28 whitespace-nowrap">${renderStreamThumbHtml(e.thumb, cleanTitle, e.thumbPos)}</td>` : ''}
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap"><div>${escapeHtml(e.dateStr)} (${dows[dow]})</div>${holHtml}</td>
                <td class="py-1.5 px-2 detail-title-cell font-bold text-slate-800"><div class="detail-title-clamp" title="${escapeHtml(cleanTitle)}">${escapeHtml(cleanTitle)}</div></td>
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
      const groups = {};
      sorted.forEach(e => {
        const k = `${e.year}年${e.month}月`;
        if (!groups[k]) groups[k] = [];
        groups[k].push(e);
      });
      const entries = Object.entries(groups);
      const bar = sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '';
      if (entries.length > 1) {
        html = `${bar}<div class="space-y-3">${entries.map(([ym, items]) => `
          <div class="rounded-xl p-2.5 bg-slate-50/80 border border-slate-100">
            <div class="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100 px-0.5">
              <span class="text-xs font-black text-purple-700">📅 ${escapeHtml(ym)}</span>
              <span class="px-2 py-0.5 rounded-full bg-purple-100/70 text-purple-700 text-[10px] font-bold">${items.length}回</span>
            </div>
            <div class="bg-white rounded-lg border border-slate-100 overflow-hidden">${renderEvTable(items)}</div>
          </div>
        `).join('')}</div>`;
      } else {
        html = bar + renderEvTable(sorted);
      }
    } else {
      html = (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + renderEvTable(sorted);
    }
    const activeGroupCnt = (opts && Array.isArray(opts.groups)) ? opts.groups.filter(g => g && g.items && g.items.length > 0).length : 0;
    openDetailModal(title, `${sorted.length}件${activeGroupCnt > 0 ? `（${activeGroupCnt}区分）` : ''}`, html);
  } else if (kind === 'setlist') {
    const sorted = (list || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));

    const renderRowsTable = (items) => {
      const rows = (items || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
      return `<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr><th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">日付${dateArrow}</th><th class="py-1.5 px-2">曲名</th><th class="py-1.5 px-2">種別</th><th class="py-1.5 px-2">配信 / LIVE</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(r => {
              const excluded = isSetlistRowExcluded(r);
              const cleanSong = normalizeOneLineText(r.title);
              const cleanStream = normalizeOneLineText(r.streamTitle);
              return `<tr class="hover:bg-purple-50/40 ${excluded ? 'bg-slate-50/80 text-slate-400' : ''}">
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(r.dateStr)}</td>
                <td class="py-1.5 px-2 detail-title-cell"><div class="detail-title-clamp" title="${escapeHtml(cleanSong)}">${renderExcludedTitleHtml(cleanSong, excluded, '回数除外')}</div></td>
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
      const grouped = renderGroupedDetailModalSections(
        opts.groups,
        renderRowsTable,
        g => `${g.items.length}曲`,
        sortOrder,
        focusLabel
      );
      html = grouped.html || (renderFlatDetailSortToolbar(sortOrder) + renderRowsTable(sorted));
      focusIdxToScroll = grouped.focusIdx;
    } else {
      html = (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + renderRowsTable(sorted);
    }
    const activeGroupCnt = (opts && Array.isArray(opts.groups)) ? opts.groups.filter(g => g && g.items && g.items.length > 0).length : 0;
    openDetailModal(title, `${sorted.length}曲${activeGroupCnt > 0 ? `（${activeGroupCnt}区分）` : ''}`, html);
  } else if (kind === 'setlistSessions') {
    const sessions = buildSetlistSessionsList(list, sortOrder);

    const renderSessTable = (items) => {
      const sessRows = buildSetlistSessionsList(items, sortOrder);
      return `<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr><th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">日付${dateArrow}</th><th class="py-1.5 px-2">配信 / LIVE タイトル</th><th class="py-1.5 px-2">種別</th><th class="py-1.5 px-2 text-right">曲数</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${sessRows.map(s => {
              const cleanTitle = normalizeOneLineText(s.streamTitle);
              return `<tr class="hover:bg-purple-50/40">
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(s.dateStr)}</td>
                <td class="py-1.5 px-2 detail-title-cell font-bold text-slate-800"><div class="detail-title-clamp" title="${escapeHtml(cleanTitle)}">${escapeHtml(cleanTitle)}</div></td>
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

function showEventDetailModal(title, list, opts = {}) {
  detailModalState = { kind: 'event', title, list: list || [], mode: '', opts: opts || {}, sortOrder: 'desc' };
  renderCurrentDetailModal(false);
}

function showSetlistDetailModal(title, list, opts = {}) {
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
        songsCount: 0
      };
    }
    sessMap[key].songsCount += 1;
  });
  return Object.values(sessMap).sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
}

function showSetlistSessionsDetailModal(title, list, opts = {}) {
  detailModalState = { kind: 'setlistSessions', title, list: list || [], mode: '', opts: opts || {}, sortOrder: 'desc' };
  renderCurrentDetailModal(false);
}

// レパートリー・初披露・定番曲・レア曲クリック用：重複を除いた一意の曲リスト
let uniqueSongsModalState = { title: '', list: [], sortMode: 'count' };

function setUniqueSongsModalSort(mode) {
  uniqueSongsModalState.sortMode = mode;
  renderUniqueSongsDetailModal();
}

function toggleUniqueSongsModalDateSort() {
  const next = uniqueSongsModalState.sortMode === 'date_desc' ? 'date_asc' : 'date_desc';
  setUniqueSongsModalSort(next);
}

function showUniqueSongsDetailModal(title, list) {
  uniqueSongsModalState = { title, list: list || [], sortMode: 'count' };
  renderUniqueSongsDetailModal();
}

function renderUniqueSongsDetailModal() {
  const { title, list, sortMode } = uniqueSongsModalState;
  const map = {};
  list.forEach(r => {
    const k = String(r.title || '').trim();
    if (!k) return;
    if (!map[k]) map[k] = [];
    map[k].push(r);
  });

  const entries = Object.entries(map).map(([songTitle, rows]) => {
    const latest = rows.slice().sort((a, b) => b.sortKey.localeCompare(a.sortKey))[0];
    return { songTitle, rows, latest };
  });

  entries.sort((a, b) => {
    if (sortMode === 'date_desc') {
      return b.latest.sortKey.localeCompare(a.latest.sortKey)
        || b.rows.length - a.rows.length
        || a.songTitle.localeCompare(b.songTitle, 'ja');
    }
    if (sortMode === 'date_asc') {
      return a.latest.sortKey.localeCompare(b.latest.sortKey)
        || b.rows.length - a.rows.length
        || a.songTitle.localeCompare(b.songTitle, 'ja');
    }
    return b.rows.length - a.rows.length
      || b.latest.sortKey.localeCompare(a.latest.sortKey)
      || a.songTitle.localeCompare(b.songTitle, 'ja');
  });

  const activeBtnCls = 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-700 text-white shadow-sm transition cursor-pointer';
  const idleBtnCls = 'px-2.5 py-1 rounded-lg text-[11px] font-bold text-purple-800 hover:bg-purple-100 transition cursor-pointer';
  const dateArrow = sortMode === 'date_desc' ? ' ↓' : (sortMode === 'date_asc' ? ' ↑' : ' ⇅');
  const countArrow = sortMode === 'count' ? ' ↓' : ' ⇅';

  const toolbarHtml = entries.length
    ? `<div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <span class="text-[11px] text-slate-400">列見出しクリックでも並び替えできます</span>
        <div class="inline-flex items-center gap-1 bg-purple-50 p-0.5 rounded-xl border border-purple-100">
          <button type="button" onclick="setUniqueSongsModalSort('count')" class="${sortMode === 'count' ? activeBtnCls : idleBtnCls}">回数順</button>
          <button type="button" onclick="setUniqueSongsModalSort('date_desc')" class="${sortMode === 'date_desc' ? activeBtnCls : idleBtnCls}">最新歌唱日 ↓</button>
          <button type="button" onclick="setUniqueSongsModalSort('date_asc')" class="${sortMode === 'date_asc' ? activeBtnCls : idleBtnCls}">最新歌唱日 ↑</button>
        </div>
      </div>`
    : '';

  const html = entries.length
    ? `${toolbarHtml}<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
            <tr>
              <th class="py-1.5 px-2">曲名</th>
              <th class="py-1.5 px-2 text-center cursor-pointer hover:bg-purple-100 select-none whitespace-nowrap" onclick="setUniqueSongsModalSort('count')">回数${countArrow}</th>
              <th class="py-1.5 px-2">種別内訳</th>
              <th class="py-1.5 px-2 text-right cursor-pointer hover:bg-purple-100 select-none whitespace-nowrap" onclick="toggleUniqueSongsModalDateSort()">最新歌唱日${dateArrow}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${entries.map(({ songTitle, rows, latest }) => {
              const typeCounts = {};
              rows.forEach(r => {
                const tp = normalizeSetlistType(r.type);
                typeCounts[tp] = (typeCounts[tp] || 0) + 1;
              });
              const badgesHtml = Object.entries(typeCounts)
                .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
                .map(([tp, cnt]) => {
                  const tc = getSetlistTypeColor(tp);
                  return `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap" style="background-color:${tc}1a; color:${tc}; border:1px solid ${tc}44;">${escapeHtml(tp)} ${cnt}</span>`;
                }).join('');
              return `<tr class="hover:bg-purple-50/40">
                <td class="py-1.5 px-2 detail-title-cell font-bold text-slate-800"><div class="detail-title-clamp" title="${escapeHtml(normalizeOneLineText(songTitle))}">${escapeHtml(normalizeOneLineText(songTitle))}</div></td>
                <td class="py-1.5 px-2 text-center whitespace-nowrap"><span class="px-1.5 py-0.5 rounded-md text-[10px] font-black bg-purple-100/70 text-purple-700 border border-purple-200">×${rows.length}</span></td>
                <td class="py-1.5 px-2 whitespace-nowrap"><div class="flex flex-nowrap gap-1">${badgesHtml}</div></td>
                <td class="py-1.5 px-2 font-mono text-right text-slate-500 whitespace-nowrap">${escapeHtml(latest.dateStr)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`
    : '<div class="py-8 text-center text-slate-400">該当する曲がありません</div>';
  openDetailModal(title, `${entries.length}曲（延べ ${list.length}回）`, html);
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
    const boxRatio = (boxRect.width && boxRect.height) ? (boxRect.width / boxRect.height) : (16 / 9);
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
      const posCss = `${Math.round(currentEditThumbPosX)}% ${Math.round(currentEditThumbPosY)}%`;
      box.innerHTML = `<img src="${escapeHtml(src)}" alt="preview" draggable="false" style="object-position:${posCss};" class="w-full h-full object-cover pointer-events-none select-none" />
        <span id="editThumbPosBadge" class="hidden absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-slate-900/70 text-white text-[10px] font-mono pointer-events-none">表示位置 ${Math.round(currentEditThumbPosX)}% / ${Math.round(currentEditThumbPosY)}%</span>`;
      const imgEl = box.querySelector('img');
      setupEditThumbDrag(box, imgEl);
    } else {
      box.innerHTML = '<span>No Image</span><span class="text-[10px] font-normal opacity-80 mt-0.5">Ctrl+V で貼り付け / 画像ドロップ</span>';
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
        const maxW = 320;
        const maxH = 960;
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
        ctx.drawImage(img, 0, 0, w, h);
        let dataUrl = canvas.toDataURL('image/webp', 0.75);
        if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        }
        currentEditThumbValue = dataUrl;
        currentEditThumbPosX = 50;
        currentEditThumbPosY = 50;
        const kb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
        const isTall = (h / Math.max(1, w)) > (9 / 16 + 0.03);
        const guide = isTall
          ? `${sourceLabel}を軽量化しました（${w}×${h}px / 約${kb}KB）。上の画像を上下にドラッグして表示範囲を選んでください。`
          : `${sourceLabel}を軽量化しました（${w}×${h}px / 約${kb}KB）。「保存して反映」で確定します。`;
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

function openEditModal(kind, uid) {
  let item = null;
  if (kind === 'stream') item = appData.streams.find(x => x._uid === uid);
  else if (kind === 'full') item = appData.fullVideos.find(x => x._uid === uid);
  else if (kind === 'short') item = appData.shortVideos.find(x => x._uid === uid);
  else if (kind === 'event') item = appData.events.find(x => x._uid === uid);
  else if (kind === 'setlist') item = appData.setlist.find(x => x._uid === uid);
  if (!item) return;

  currentEditTarget = { kind, uid };
  const titleInput = document.getElementById('editFieldTitle');
  const tagsInput = document.getElementById('editFieldTags');
  const tagLabel = document.getElementById('editFieldTagLabel');
  const extraWrap = document.getElementById('editFieldExtraWrap');
  const extraLabel = document.getElementById('editFieldExtraLabel');
  const extraInput = document.getElementById('editFieldExtra');
  const flagWrap = document.getElementById('editFieldFlagWrap');
  const flagInput = document.getElementById('editFieldFlag');
  const flagLabel = document.getElementById('editFieldFlagLabel');

  const thumbWrap = document.getElementById('editFieldThumbWrap');
  const thumbFileInp = document.getElementById('editThumbFileInput');

  titleInput.value = item.title || '';
  extraWrap.classList.add('hidden');
  flagWrap.classList.add('hidden');
  if (thumbWrap) thumbWrap.classList.add('hidden');
  if (thumbFileInp) thumbFileInp.value = '';
  currentEditThumbValue = '';

  if (kind === 'stream') {
    document.getElementById('editModalHeading').textContent = '✏️ 配信ログを編集';
    tagLabel.textContent = '種別タグ（カンマ区切り）';
    tagsInput.value = (item.tags || []).join(', ');
    flagWrap.classList.remove('hidden');
    flagLabel.textContent = '配信回数カウントから除外する（接続エラー等）';
    flagInput.checked = !!item.isError;
    if (thumbWrap) {
      thumbWrap.classList.remove('hidden');
      currentEditThumbValue = String(item.thumb || '').trim();
      updateEditThumbPreviewUI(
        currentEditThumbValue,
        '選択した画像は自動で軽量サイズ（幅320px）に圧縮し、JSON内に直接保存されます。縦長画像はプレビューをドラッグして表示位置を調整できます。',
        item.thumbPos || '50% 50%'
      );
    }
  } else if (kind === 'full') {
    document.getElementById('editModalHeading').textContent = '✏️ Full動画を編集';
    tagLabel.textContent = '種別 (Solo / Original / Collab / Live action)';
    tagsInput.value = item.type || 'Solo';
    extraWrap.classList.remove('hidden');
    extraLabel.textContent = '作曲者';
    extraInput.value = item.composer || '';
    flagWrap.classList.remove('hidden');
    flagLabel.textContent = '本数カウントから除外する（作曲者未記入など）';
    flagInput.checked = isFullVideoExcluded(item);
  } else if (kind === 'short') {
    document.getElementById('editModalHeading').textContent = '✏️ Short動画を編集';
    tagLabel.textContent = '分類 (Full関連 / Shortのみ)';
    tagsInput.value = item.category || 'Shortのみ';
    extraWrap.classList.remove('hidden');
    extraLabel.textContent = '作曲者';
    extraInput.value = item.composer || '';
    flagWrap.classList.remove('hidden');
    flagLabel.textContent = '本数カウントから除外する（Xのみ投稿等）';
    flagInput.checked = !!item.isExcluded;
  } else if (kind === 'event') {
    document.getElementById('editModalHeading').textContent = '✏️ イベントを編集';
    tagLabel.textContent = '種別（ライブ / リリイベ / ファンミ / 特典会 等）';
    tagsInput.value = item.type || '';
    extraWrap.classList.remove('hidden');
    extraLabel.textContent = '区分（リアル / オンライン）';
    extraInput.value = item.channel || classifyEventChannel(item.title, item.type);
    if (thumbWrap) {
      thumbWrap.classList.remove('hidden');
      currentEditThumbValue = String(item.thumb || '').trim();
      updateEditThumbPreviewUI(
        currentEditThumbValue,
        '選択した画像は自動で軽量サイズ（幅320px）に圧縮し、JSON内に直接保存されます。縦長画像はプレビューをドラッグして表示位置を調整できます。',
        item.thumbPos || '50% 50%'
      );
    }
  } else if (kind === 'setlist') {
    document.getElementById('editModalHeading').textContent = '✏️ セトリ曲を編集';
    tagLabel.textContent = '種別（歌枠 / LIVE (solo) / LIVE (Comp) / LIVE (Guest) / カラオケ 等）';
    tagsInput.value = normalizeSetlistType(item.type);
    extraWrap.classList.remove('hidden');
    extraLabel.textContent = '配信・LIVEタイトル';
    extraInput.value = item.streamTitle || '';
    flagWrap.classList.remove('hidden');
    flagLabel.textContent = '回数カウントから除外する';
    flagInput.checked = isSetlistRowExcluded(item);
  }

  document.getElementById('editModal').classList.remove('hidden');
}

function closeEditModal() {
  currentEditTarget = null;
  document.getElementById('editModal').classList.add('hidden');
}

function saveEditModal() {
  if (!currentEditTarget) return;
  const { kind, uid } = currentEditTarget;
  const titleVal = document.getElementById('editFieldTitle').value.trim();
  const tagsVal = document.getElementById('editFieldTags').value.trim();
  const extraVal = document.getElementById('editFieldExtra').value.trim();
  const flagVal = document.getElementById('editFieldFlag').checked;

  if (kind === 'stream') {
    const item = appData.streams.find(x => x._uid === uid);
    if (item) {
      item.title = titleVal || item.title;
      const parsedTags = splitMultiValues(tagsVal);
      item.tags = parsedTags.length ? parsedTags : ['雑談'];
      item.isError = flagVal;
      if (currentEditThumbValue) {
        item.thumb = currentEditThumbValue;
        const posStr = getCurrentEditThumbPosStr();
        if (posStr !== '50% 50%') item.thumbPos = posStr;
        else delete item.thumbPos;
      } else {
        delete item.thumb;
        delete item.thumbPos;
      }
    }
  } else if (kind === 'full') {
    const item = appData.fullVideos.find(x => x._uid === uid);
    if (item) {
      item.title = titleVal || item.title;
      item.type = tagsVal || 'Solo';
      item.composer = extraVal;
      item.isExcluded = flagVal;
    }
  } else if (kind === 'short') {
    const item = appData.shortVideos.find(x => x._uid === uid);
    if (item) {
      item.title = titleVal || item.title;
      item.category = tagsVal || 'Shortのみ';
      item.composer = extraVal;
      item.isExcluded = flagVal;
    }
  } else if (kind === 'event') {
    const item = appData.events.find(x => x._uid === uid);
    if (item) {
      item.title = titleVal || item.title;
      item.type = tagsVal || 'その他';
      item.channel = extraVal === 'オンライン' ? 'オンライン' : 'リアル';
      if (currentEditThumbValue) {
        item.thumb = currentEditThumbValue;
        const posStr = getCurrentEditThumbPosStr();
        if (posStr !== '50% 50%') item.thumbPos = posStr;
        else delete item.thumbPos;
      } else {
        delete item.thumb;
        delete item.thumbPos;
      }
    }
  } else if (kind === 'setlist') {
    const item = appData.setlist.find(x => x._uid === uid);
    if (item) {
      item.title = titleVal || item.title;
      item.type = normalizeSetlistType(tagsVal || '歌枠');
      item.streamTitle = extraVal || item.streamTitle;
      item.isExcluded = flagVal;
    }
  }

  saveStateToLocal();
  if (typeof updateEmbeddedThumbCountBadge === 'function') updateEmbeddedThumbCountBadge();
  closeEditModal();
  renderAll();
  showToast('💾 変更を保存して反映しました');
}

