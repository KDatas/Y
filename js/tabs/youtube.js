// =========================================================================
// 14.2 TAB: Youtube（雪見サブ・モノパレ・モノパレサブ ＋ 外部出演動画 閲覧専用ビュー）
//       ※オリジナル・歌ってみたは別途「動画」タブで管理のため非表示
//       ※区分：[ すべて | 動画 | Teaser | Short ] ＋ チャンネル主要再生リスト分類対応
// =========================================================================
let ytSubExternalChannelFilter = 'all';
let _ytBrowserSyncRunning = false;

function getYoutubeScopedBaseList() {
  const allList = (Array.isArray(appData.youtubeVideos) ? appData.youtubeVideos : []).filter(Boolean);
  if (ytPeriodScope === 'year' && !isAllYearsSelected()) {
    return filterBySelectedYear(allList);
  }
  return allList.slice();
}

function setYoutubePeriodScope(scope) {
  ytPeriodScope = scope === 'year' ? 'year' : 'all';
  ytMonthFilter = 'all';
  renderYoutubeSection();
}

function setYoutubeChannelFilter(ch) {
  ytChannelFilter = ch || 'all';
  if (ytChannelFilter !== 'other') {
    ytSubExternalChannelFilter = 'all';
  }
  renderYoutubeSection();
}

function setYoutubeExternalSubFilter(ch) {
  ytSubExternalChannelFilter = ch || 'all';
  renderYoutubeBodyOnly();
}

function setYoutubeKindFilter(kind) {
  const allowed = ['all', '動画', 'Teaser', 'Short'];
  ytKindFilter = allowed.includes(kind) ? kind : 'all';
  renderYoutubeBodyOnly();
}

function setYoutubeMonthFilter(m) {
  ytMonthFilter = m || 'all';
  renderYoutubeBodyOnly();
}

function setYoutubeViewMode(mode) {
  ytViewMode = mode === 'list' ? 'list' : 'gallery';
  renderYoutubeSection();
}

function setYoutubeGalleryCols(cols) {
  ytGalleryCols = (cols === 4 || cols === 6) ? cols : 5;
  [4, 5, 6].forEach(n => {
    const b = document.getElementById(`ytGalColBtn-${n}`);
    if (b) b.className = n === ytGalleryCols ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderYoutubeBodyOnly();
}

function toggleYoutubeShowExcluded(checked) {
  ytShowExcluded = !!checked;
  renderYoutubeBodyOnly();
}

function openSingleYoutubeModal(uid) {
  const item = (appData.youtubeVideos || []).find(v => v && v._uid === uid);
  if (!item) return;
  openDirectRecordDetail('youtube', item);
}

// 右下「✎ データ編集 → Youtube」専用の除外トグル（手動操作フラグを保持）
function toggleYoutubeItemExcluded(uid) {
  const list = Array.isArray(appData.youtubeVideos) ? appData.youtubeVideos : [];
  const item = list.find(v => v && v._uid === uid);
  if (!item) return;
  item.isExcluded = !item.isExcluded;
  item.manualExclude = true;
  saveStateToLocal(true);
  if (typeof window.markPendingChanges === 'function') window.markPendingChanges(1);

  if (activeTab === 'youtube') {
    renderYoutubeSection();
  } else if (activeTab === 'calendar' && typeof renderAutoCalendarSection === 'function') {
    renderAutoCalendarSection();
  }
  if (typeof window.renderEditFinderList === 'function') {
    const em = document.getElementById('editModal');
    if (em && !em.classList.contains('hidden')) {
      window.renderEditFinderList();
    }
  }
  showToast(item.isExcluded ? '☑ 除外扱いにしました（カレンダーからも非表示）' : '✓ 除外を解除しました');
}

function matchesYoutubeChannelFilter(v, filterVal) {
  const ch = normalizeYoutubeChannelName(v && v.channel);
  if (!filterVal || filterVal === 'all') return true;
  if (filterVal === 'other') {
    if (isPresetYoutubeChannel(ch)) return false;
    if (ytSubExternalChannelFilter !== 'all' && ch !== ytSubExternalChannelFilter) return false;
    return true;
  }
  return ch === filterVal;
}

function renderYoutubeSection() {
  if (!['all', '動画', 'Teaser', 'Short'].includes(ytKindFilter)) {
    ytKindFilter = 'all';
  }

  const scopeBtnYear = document.getElementById('ytScopeBtn-year');
  const scopeBtnAll = document.getElementById('ytScopeBtn-all');
  if (scopeBtnYear) {
    const yrLbl = isAllYearsSelected() ? '対象年' : `${formatSelectedYearsLabel(true)}のみ`;
    scopeBtnYear.textContent = yrLbl;
    scopeBtnYear.className = ytPeriodScope === 'year' ? 'seg-sm-on' : 'seg-sm-off';
  }
  if (scopeBtnAll) {
    scopeBtnAll.className = ytPeriodScope === 'all' ? 'seg-sm-on' : 'seg-sm-off';
  }

  const vGalBtn = document.getElementById('ytViewBtn-gallery');
  const vListBtn = document.getElementById('ytViewBtn-list');
  if (vGalBtn) vGalBtn.className = ytViewMode === 'gallery' ? 'seg-btn-on' : 'seg-btn-off';
  if (vListBtn) vListBtn.className = ytViewMode === 'list' ? 'seg-btn-on' : 'seg-btn-off';

  const colCtrl = document.getElementById('ytGallerySizeControls');
  if (colCtrl) colCtrl.classList.toggle('hidden', ytViewMode !== 'gallery');
  [4, 5, 6].forEach(n => {
    const b = document.getElementById(`ytGalColBtn-${n}`);
    if (b) b.className = n === ytGalleryCols ? 'seg-sm-on' : 'seg-sm-off';
  });

  const sortBtn = document.getElementById('sortBtn-youtube');
  if (sortBtn) {
    sortBtn.textContent = sortOrders.youtube === 'desc' ? '日付：降順 ↓' : '日付：昇順 ↑';
  }

  const scopedAll = getYoutubeScopedBaseList();
  const activeScoped = scopedAll.filter(v => !v.isExcluded);
  const exclScopedCnt = scopedAll.length - activeScoped.length;

  const kpiTotalEl = document.getElementById('ytKpiTotal');
  if (kpiTotalEl) kpiTotalEl.textContent = String(activeScoped.length);

  const kpiExclNoteEl = document.getElementById('ytKpiExclNote');
  if (kpiExclNoteEl) {
    kpiExclNoteEl.textContent = exclScopedCnt > 0 ? `（除外 ${exclScopedCnt}件）` : '';
  }

  const chCounts = { '雪見サブ': 0, 'モノパレ': 0, 'モノパレサブ': 0, other: 0 };
  const chTotalIncludingExcl = { '雪見サブ': 0, 'モノパレ': 0, 'モノパレサブ': 0, other: 0 };
  const externalChMap = {};

  scopedAll.forEach(v => {
    if (!v) return;
    const ch = normalizeYoutubeChannelName(v.channel);
    const isPre = isPresetYoutubeChannel(ch);
    const bucket = isPre ? ch : 'other';
    chTotalIncludingExcl[bucket] = (chTotalIncludingExcl[bucket] || 0) + 1;
    if (!v.isExcluded) {
      chCounts[bucket] = (chCounts[bucket] || 0) + 1;
    }
    if (!isPre) {
      if (!externalChMap[ch]) externalChMap[ch] = { valid: 0, total: 0 };
      externalChMap[ch].total += 1;
      if (!v.isExcluded) externalChMap[ch].valid += 1;
    }
  });

  const summaryBadgesEl = document.getElementById('ytChannelSummaryBadges');
  if (summaryBadgesEl) {
    const presetBadges = YOUTUBE_PRESET_CHANNELS.map(c => {
      const cnt = chCounts[c.key] || 0;
      const safeKeyJs = escapeJsAttr(c.key);
      return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-slate-50/80 border border-purple-100">
        <button type="button" onclick="setYoutubeChannelFilter('${safeKeyJs}')" class="inline-flex items-center gap-1 hover:underline cursor-pointer" title="「${escapeHtml(c.label)}」で絞り込み">
          ${renderColoredBadge(c.label, c.color)}
          <span class="text-xs font-bold font-mono text-slate-700">${cnt}本</span>
        </button>
        <a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer" class="text-[10px] font-bold text-slate-400 hover:text-purple-600 pl-0.5" title="YouTubeで「${escapeHtml(c.label)}」チャンネルを開く">↗</a>
      </span>`;
    });
    if (chTotalIncludingExcl.other > 0) {
      presetBadges.push(`<button type="button" onclick="setYoutubeChannelFilter('other')" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-slate-50/80 border border-purple-100 hover:underline cursor-pointer" title="その他・外部出演動画で絞り込み">
        ${renderColoredBadge('その他・出演', '#2f84cf')}
        <span class="text-xs font-bold font-mono text-slate-700">${chCounts.other}本</span>
      </button>`);
    }
    summaryBadgesEl.innerHTML = presetBadges.join('');
  }

  const chTabsWrap = document.getElementById('ytChannelFilterBar');
  if (chTabsWrap) {
    const tabs = [
      { key: 'all', label: `すべて (${activeScoped.length})` },
      { key: '雪見サブ', label: `雪見サブ (${chCounts['雪見サブ']})` },
      { key: 'モノパレ', label: `モノパレ (${chCounts['モノパレ']})` },
      { key: 'モノパレサブ', label: `モノパレサブ (${chCounts['モノパレサブ']})` },
      { key: 'other', label: `その他・出演 (${chCounts.other})` }
    ];
    chTabsWrap.innerHTML = tabs.map(t => {
      const on = ytChannelFilter === t.key;
      return `<button type="button" onclick="setYoutubeChannelFilter('${escapeJsAttr(t.key)}')" class="${on ? 'seg-btn-on' : 'seg-btn-off'}">${escapeHtml(t.label)}</button>`;
    }).join('');
  }

  const extSubWrap = document.getElementById('ytExternalSubPillsWrap');
  if (extSubWrap) {
    const extEntries = Object.entries(externalChMap).sort((a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0], 'ja'));
    if (ytChannelFilter === 'other' && extEntries.length > 0) {
      if (ytSubExternalChannelFilter !== 'all' && !externalChMap[ytSubExternalChannelFilter]) {
        ytSubExternalChannelFilter = 'all';
      }
      extSubWrap.classList.remove('hidden');
      extSubWrap.innerHTML = `<span class="text-[10.5px] font-bold text-slate-500 mr-1">出演先：</span>` +
        `<button type="button" onclick="setYoutubeExternalSubFilter('all')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer ${ytSubExternalChannelFilter === 'all' ? 'bg-purple-700 text-white' : 'bg-purple-50 text-purple-800 hover:bg-purple-100'}">すべて (${chCounts.other})</button>` +
        extEntries.map(([chName, obj]) => {
          const on = ytSubExternalChannelFilter === chName;
          return `<button type="button" onclick="setYoutubeExternalSubFilter('${escapeJsAttr(chName)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer ${on ? 'bg-purple-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-purple-50'}">${escapeHtml(chName)} (${obj.valid})</button>`;
        }).join('');
    } else {
      extSubWrap.classList.add('hidden');
      extSubWrap.innerHTML = '';
    }
  }

  renderYoutubeBodyOnly();
}

function renderYoutubeBodyOnly() {
  const container = document.getElementById('youtubeBodyContainer');
  if (!container) return;

  const scopedAll = getYoutubeScopedBaseList();
  const byChannel = scopedAll.filter(v => matchesYoutubeChannelFilter(v, ytChannelFilter));

  // 区分ボタン：[ すべて | 動画 | Teaser | Short ]
  const kindWrap = document.getElementById('ytKindFilterBar');
  if (kindWrap) {
    const baseForKind = ytShowExcluded ? byChannel : byChannel.filter(v => !v.isExcluded);
    const kCnt = { all: baseForKind.length, '動画': 0, 'Teaser': 0, 'Short': 0 };
    baseForKind.forEach(v => {
      const k = normalizeYoutubeVideoKind(v.kind, v.url, v.title, v.category);
      kCnt[k] = (kCnt[k] || 0) + 1;
    });
    const kDefs = [
      { key: 'all', label: `すべて (${kCnt.all})` },
      { key: '動画', label: `動画 (${kCnt['動画']})` },
      { key: 'Teaser', label: `Teaser (${kCnt['Teaser']})` },
      { key: 'Short', label: `Short (${kCnt['Short']})` }
    ];
    kindWrap.innerHTML = kDefs.map(d =>
      `<button type="button" onclick="setYoutubeKindFilter('${escapeJsAttr(d.key)}')" class="${ytKindFilter === d.key ? 'seg-sm-on' : 'seg-sm-off'}">${escapeHtml(d.label)}</button>`
    ).join('');
  }

  const exclInChCnt = byChannel.filter(v => v.isExcluded).length;
  const showExclWrap = document.getElementById('ytShowExcludedWrap');
  const showExclChk = document.getElementById('ytShowExcludedCheckbox');
  const showExclLbl = document.getElementById('ytShowExcludedLabel');
  if (showExclWrap) {
    showExclWrap.classList.toggle('hidden', exclInChCnt === 0 && !ytShowExcluded);
  }
  if (showExclChk) {
    showExclChk.checked = ytShowExcluded;
  }
  if (showExclLbl) {
    showExclLbl.textContent = `除外済も表示 (${exclInChCnt})`;
  }

  const monthBar = document.getElementById('ytMonthPillsWrap');
  const showMonthBar = ytPeriodScope === 'year' && isSingleYearSelected();
  if (monthBar) {
    if (showMonthBar) {
      const baseForMonth = byChannel
        .filter(v => ytShowExcluded || !v.isExcluded)
        .filter(v => ytKindFilter === 'all' || normalizeYoutubeVideoKind(v.kind, v.url, v.title, v.category) === ytKindFilter);
      const mCounts = {};
      baseForMonth.forEach(v => {
        if (v.month >= 1 && v.month <= 12) mCounts[v.month] = (mCounts[v.month] || 0) + 1;
      });
      monthBar.classList.remove('hidden');
      monthBar.innerHTML = buildFlatMonthPillsHtml(mCounts, baseForMonth.length, ytMonthFilter, 'setYoutubeMonthFilter', true);
    } else {
      monthBar.classList.add('hidden');
      monthBar.innerHTML = '';
      if (ytMonthFilter !== 'all') ytMonthFilter = 'all';
    }
  }

  const qRaw = (document.getElementById('youtubeSearchInput')?.value || '').trim();
  const qTokens = qRaw.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);

  const filtered = byChannel.filter(v => {
    if (!ytShowExcluded && v.isExcluded) return false;
    if (ytKindFilter !== 'all' && normalizeYoutubeVideoKind(v.kind, v.url, v.title, v.category) !== ytKindFilter) return false;
    if (showMonthBar && ytMonthFilter !== 'all' && Number(v.month) !== Number(ytMonthFilter)) return false;
    if (qTokens.length > 0) {
      const dispBadge = getYoutubeDisplayBadgeLabel(v);
      const hay = `${v.title || ''} ${v.channel || ''} ${v.kind || ''} ${v.category || ''} ${dispBadge} ${v.collab || ''} ${v.note || ''} ${v.dateStr || ''}`.normalize('NFKC').toLowerCase();
      if (!qTokens.every(t => hay.includes(t))) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const skA = String(a.sortKey || '');
    const skB = String(b.sortKey || '');
    return sortOrders.youtube === 'desc' ? skB.localeCompare(skA) : skA.localeCompare(skB);
  });

  const countBadge = document.getElementById('ytFilteredCountBadge');
  if (countBadge) {
    const validInFiltered = filtered.filter(v => !v.isExcluded).length;
    countBadge.textContent = validInFiltered === filtered.length
      ? `${filtered.length}本`
      : `${validInFiltered}本 (全${filtered.length}件)`;
  }

  if (!filtered.length) {
    container.innerHTML = `<div class="py-12 text-center text-xs text-slate-400">該当する動画がありません</div>`;
    return;
  }

  if (ytViewMode === 'list') {
    container.innerHTML = renderYoutubeListHtml(filtered);
  } else {
    container.innerHTML = renderYoutubeGalleryHtml(filtered);
  }
}

function renderYoutubeGalleryHtml(items) {
  const gridColsCls = ytGalleryCols === 4
    ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
    : (ytGalleryCols === 6
      ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6'
      : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-5');

  const cardsHtml = items.map(v => {
    const uid = escapeJsAttr(v._uid);
    const ch = normalizeYoutubeChannelName(v.channel);
    const chCol = getYoutubeChannelColor(ch);
    const badgeCol = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(chCol) : chCol;
    const dispLabel = getYoutubeDisplayBadgeLabel(v);
    const cleanTitle = cleanSingleLineField(v.title || '(無題)');
    const safeTitle = escapeHtml(cleanTitle);
    const info = getVideoThumbnailInfo(v.url, v.thumbUrl);
    const thumbSrc = info.thumbUrl || '';
    const posStyle = v.thumbPos ? `object-position:${normalizeThumbPos(v.thumbPos)};` : '';
    const dateOnly = String(v.dateStr || '').split(' ')[0];
    const timePart = extractVideoTimePart(v);
    const isExcl = !!v.isExcluded;
    const partners = splitPersonNames(v.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));

    const thumbInnerHtml = thumbSrc
      ? `<img src="${escapeHtml(thumbSrc)}" alt="${safeTitle}" loading="lazy" referrerpolicy="no-referrer" style="${posStyle}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
         <div class="hidden w-full h-full flex flex-col items-center justify-center mv-thumb-fallback">
           <span class="text-[10px] font-bold opacity-75">${escapeHtml(ch)}</span>
         </div>`
      : `<div class="w-full h-full flex flex-col items-center justify-center mv-thumb-fallback">
           <span class="text-[10px] font-bold opacity-75">${escapeHtml(ch)}</span>
         </div>`;

    const exclOverlayHtml = isExcl
      ? `<div class="absolute inset-0 mv-excl-overlay flex items-center justify-center pointer-events-none">
           <span class="px-2 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-bold">除外済</span>
         </div>`
      : '';

    const cornerTagText = dispLabel === 'Short'
      ? 'SHORT'
      : (dispLabel === 'Teaser' ? 'TEASER' : (dispLabel !== '動画' ? dispLabel : ''));
    const kindBadgeHtml = cornerTagText
      ? `<span class="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[9px] font-bold">${escapeHtml(cornerTagText)}</span>`
      : '';

    const subMeta = [timePart, v.note || ''].filter(Boolean).join(' · ');

    return `<div onclick="openSingleYoutubeModal('${uid}')" class="group mv-gallery-card rounded-2xl overflow-hidden bg-white border border-purple-100/90 hover:border-purple-300 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col ${isExcl ? 'opacity-70' : ''}">
      <div class="relative w-full aspect-video bg-slate-900/10 overflow-hidden shrink-0">
        ${thumbInnerHtml}
        ${exclOverlayHtml}
        <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shadow-sm" style="background-color:${badgeCol};">${escapeHtml(ch)}</span>
        <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/70 text-white text-[10px] font-mono font-bold backdrop-blur-xs">${escapeHtml(dateOnly)}</span>
        ${kindBadgeHtml}
      </div>
      <div class="p-2.5 flex-1">
        <div class="text-xs leading-snug log-title-clamp ${isExcl ? 'line-through text-slate-400 font-semibold' : 'font-extrabold text-slate-800'}" title="${safeTitle}">${safeTitle}</div>
        ${subMeta ? `<div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(subMeta)}">${escapeHtml(subMeta)}</div>` : ''}
        ${partners.length ? `<div class="text-[10px] cal-collab-sub truncate mt-0.5">共演: ${escapeHtml(partners.join(', '))}</div>` : ''}
      </div>
    </div>`;
  }).join('');

  return `<div class="max-h-[74vh] overflow-y-auto custom-scroll pr-1"><div class="grid ${gridColsCls} gap-3">${cardsHtml}</div></div>`;
}

function renderYoutubeListHtml(items) {
  return `<div class="sec-table-wrap">
    <div class="overflow-x-auto max-h-[72vh] custom-scroll">
      <table class="w-full text-xs text-left">
        <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
          <tr>
            <th class="py-2 px-2 w-24"></th>
            <th class="py-2 px-2.5 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleSortOrder('youtube')">投稿日 ⇅</th>
            <th class="py-2 px-2.5">チャンネル</th>
            <th class="py-2 px-2">区分</th>
            <th class="py-2 px-2.5">タイトル</th>
            <th class="py-2 px-2.5">共演 / メモ</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${items.map(v => {
            const uid = escapeJsAttr(v._uid);
            const isExcl = !!v.isExcluded;
            const ch = normalizeYoutubeChannelName(v.channel);
            const dispLabel = getYoutubeDisplayBadgeLabel(v);
            const cleanTitle = cleanSingleLineField(v.title || '(無題)');
            const vidUrl = String(v.url || '').trim();
            const titleInner = renderExcludedTitleHtml(cleanTitle, isExcl, '除外済');
            const titleHtml = vidUrl
              ? `<a href="${escapeHtml(vidUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline inline-flex items-center gap-1">${titleInner}<span class="text-[10px] text-purple-500 shrink-0">↗</span></a>`
              : titleInner;
            const ytPartners = typeof getYoutubeCollabPartners === 'function'
              ? getYoutubeCollabPartners(v)
              : splitPersonNames(v.collab || '').filter(n => n && !/^(-|－)$/.test(n) && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
            const partnerLinksHtml = ytPartners.map(p =>
              `<button type="button" onclick="event.stopPropagation(); jumpExplorerToCollab('${escapeJsAttr(p)}')" class="px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer" title="「${escapeHtml(p)}」のコラボカルテを開く">${escapeHtml(p)} ▸</button>`
            ).join(' ');
            const noteParts = [
              partnerLinksHtml,
              v.note ? `<span class="text-[10.5px] text-slate-400">${escapeHtml(v.note)}</span>` : ''
            ].filter(Boolean).join(' ');

            return `<tr onclick="openSingleYoutubeModal('${uid}')" class="hover:bg-purple-50/40 cursor-pointer transition ${isExcl ? 'bg-slate-50/80 text-slate-400 opacity-70' : ''}">
              <td class="py-1.5 px-2 w-24 whitespace-nowrap">${renderVideoThumbHtml(vidUrl, cleanTitle, v.thumbUrl, v.thumbPos, v._uid)}</td>
              <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(v.dateStr)}</td>
              <td class="py-1.5 px-2.5 whitespace-nowrap">${renderColoredBadge(ch, getYoutubeChannelColor(ch))}</td>
              <td class="py-1.5 px-2 whitespace-nowrap">${renderColoredBadge(dispLabel, getYoutubeKindColor(dispLabel))}</td>
              <td class="py-1.5 px-2.5 detail-title-cell">${titleHtml}</td>
              <td class="py-1.5 px-2.5 whitespace-nowrap" onclick="event.stopPropagation()">${noteParts || '<span class="text-slate-300">-</span>'}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

// -------------------------------------------------------------------------
// 右下「⚙ データ管理」パネル内でのYouTube 3チャンネル同期機能（主要再生リスト分類対応）
// -------------------------------------------------------------------------
function toggleImporterYoutubeSyncPanel() {
  ytSyncPanelOpen = !ytSyncPanelOpen;
  const panel = document.getElementById('impYoutubeSyncPanel');
  const btn = document.getElementById('impYoutubeSyncToggleBtn');
  if (panel) panel.classList.toggle('hidden', !ytSyncPanelOpen);
  if (btn) {
    btn.className = ytSyncPanelOpen
      ? 'bg-purple-700 text-white px-2.5 py-1 rounded-[3px] text-[11px] font-bold cursor-pointer'
      : 'bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 px-2.5 py-1 rounded-[3px] text-[11px] font-bold cursor-pointer';
  }
  if (ytSyncPanelOpen) {
    const keyInp = document.getElementById('ytTabApiKeyInput');
    if (keyInp) {
      try {
        keyInp.value = String(localStorage.getItem('yukimi_yt_data_api_key_v1') || '').trim();
      } catch (e) {}
    }
  }
}

function setYoutubeSyncStatus(msg, tone = 'info') {
  const el = document.getElementById('ytSyncStatusText');
  if (!el) return;
  if (!msg) {
    el.textContent = '';
    el.classList.add('hidden');
    return;
  }
  const clsMap = {
    ok: 'text-[11px] font-bold text-emerald-600',
    warn: 'text-[11px] font-bold text-amber-600',
    loading: 'text-[11px] font-bold text-purple-600',
    info: 'text-[11px] font-semibold text-slate-500'
  };
  el.className = clsMap[tone] || clsMap.info;
  el.textContent = msg;
  el.classList.remove('hidden');
}

function saveYoutubeTabApiKey() {
  const inp = document.getElementById('ytTabApiKeyInput');
  const val = String((inp && inp.value) || '').trim();
  try {
    if (val) localStorage.setItem('yukimi_yt_data_api_key_v1', val);
    else localStorage.removeItem('yukimi_yt_data_api_key_v1');
  } catch (e) {}
  showToast(val ? 'YouTube APIキーをブラウザに保存しました' : 'YouTube APIキーを消去しました');
}

function parseIso8601DurationSec(isoDur) {
  const m = String(isoDur || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return 0;
  return (Number(m[1] || 0) * 3600) + (Number(m[2] || 0) * 60) + Number(m[3] || 0);
}

function classifyYoutubePlaylistTitleToMajor(plTitle) {
  const s = String(plTitle || '').trim();
  if (!s) return '';
  if (/^(アップロード動画|人気の動画|最新の動画|uploads?|popular\s*videos?|再生リスト|playlists?|メンバー限定|members?\s*only)$/i.test(s)) {
    return '';
  }
  if (/teaser|ティザー|ティーザー|xfd|クロスフェード|cross\s*fade|trailer|トレーラー|トレイラー|試聴|視聴動画|告知|spot|cm\b|pv集/i.test(s)) {
    return 'Teaser';
  }
  if (/shorts?|ショート/i.test(s)) {
    return 'Short';
  }
  if (/実写|バラエティ|企画|オフショット|メイキング|making|vlog|日常|旅行|料理|ゲーム実況/i.test(s)) {
    return '実写動画';
  }
  if (/歌ってみた|cover|カバー|合唱|歌コレ/i.test(s)) {
    return '歌ってみた';
  }
  if (/live\s*(?:映像|movie|video|digest)|ライブ映像|ワンマン.*映像|ライブ動画/i.test(s)) {
    return 'ライブ映像';
  }
  if (/オリジナル|original|music\s*video|\bmv\b|楽曲/i.test(s)) {
    return 'オリジナル';
  }
  if (/生放送|生配信|配信アーカイブ|アーカイブ|ラジオ|radio|トーク/i.test(s)) {
    return '配信';
  }
  return '';
}

function mergeFetchedYoutubeVideosIntoAppData(fetchedList) {
  if (!Array.isArray(appData.youtubeVideos)) appData.youtubeVideos = [];
  const byYtId = new Map();
  appData.youtubeVideos.forEach(v => {
    if (!v) return;
    const vid = extractYouTubeVideoId(v.url || '');
    if (vid) byYtId.set(vid, v);
  });

  let added = 0;
  let updated = 0;

  fetchedList.forEach(raw => {
    if (!raw || !raw.videoId || !raw.year) return;
    const existing = byYtId.get(raw.videoId);
    const mm = String(raw.month).padStart(2, '0');
    const dd = String(raw.day).padStart(2, '0');
    const tStr = raw.timeStr || '';
    const dateStr = tStr ? `${raw.year}/${mm}/${dd} ${tStr}` : `${raw.year}/${mm}/${dd}`;
    const sortKey = tStr ? `${raw.year}${mm}${dd}${tStr.replace(':', '')}` : `${raw.year}${mm}${dd}`;
    const baseUrl = raw.kind === 'Short'
      ? `https://www.youtube.com/shorts/${raw.videoId}`
      : `https://www.youtube.com/watch?v=${raw.videoId}`;

    const resolved = resolveYoutubeKindAndCategory({
      title: raw.title,
      url: baseUrl,
      channel: raw.channel,
      kind: raw.kind,
      category: raw.category || ''
    });

    if (existing) {
      let changed = false;
      if (!existing.time && tStr) {
        existing.year = raw.year;
        existing.month = raw.month;
        existing.day = raw.day;
        existing.time = tStr;
        existing.dateStr = dateStr;
        existing.sortKey = sortKey;
        changed = true;
      }
      if (raw.title && existing.title !== raw.title) {
        existing.title = raw.title;
        changed = true;
      }
      if (raw.channelId && !existing.channelId) {
        existing.channelId = raw.channelId;
        changed = true;
      }
      if (!existing.manualCategory) {
        if (resolved.kind !== existing.kind) {
          existing.kind = resolved.kind;
          existing.url = resolved.kind === 'Short'
            ? `https://www.youtube.com/shorts/${raw.videoId}`
            : `https://www.youtube.com/watch?v=${raw.videoId}`;
          changed = true;
        }
        const prevCat = existing.category || '';
        if (resolved.category !== prevCat) {
          if (resolved.category) existing.category = resolved.category;
          else delete existing.category;
          changed = true;
        }
      }
      if (!existing.manualExclude && isYoutubeMusicTabCategory(existing.category) && !existing.isExcluded) {
        existing.isExcluded = true;
        changed = true;
      }
      if (changed) updated += 1;
    } else {
      const finalUrl = resolved.kind === 'Short'
        ? `https://www.youtube.com/shorts/${raw.videoId}`
        : `https://www.youtube.com/watch?v=${raw.videoId}`;
      const autoExcl = isYoutubeMusicTabCategory(resolved.category);
      const newRec = {
        _uid: makeUid('yt'),
        year: raw.year,
        month: raw.month,
        day: raw.day,
        ...(tStr ? { time: tStr } : {}),
        dateStr,
        sortKey,
        title: cleanSingleLineField(raw.title || '(無題)'),
        channel: normalizeYoutubeChannelName(raw.channel),
        ...(raw.channelId ? { channelId: raw.channelId } : {}),
        kind: resolved.kind,
        ...(resolved.category ? { category: resolved.category } : {}),
        url: finalUrl,
        isExcluded: autoExcl
      };
      appData.youtubeVideos.push(newRec);
      byYtId.set(raw.videoId, newRec);
      added += 1;
    }
  });

  sanitizeLoadedDataCollections(appData);
  appData.loadedFlags.youtube = true;
  return { added, updated };
}

async function fetchTextViaYoutubeCorsProxy(targetUrl, timeoutMs = 8000) {
  const proxies = [
    u => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
    u => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`
  ];
  for (const build of proxies) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(build(targetUrl), ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' });
      if (timer) clearTimeout(timer);
      if (res.ok) {
        const txt = await res.text();
        if (txt && txt.length > 50) return txt;
      }
    } catch (e) {
      if (timer) clearTimeout(timer);
    }
  }
  return '';
}

async function resolvePresetChannelIdViaProxy(chDef) {
  if (chDef.channelId) return chDef.channelId;
  const cacheKey = `yukimi_yt_cid_${chDef.key}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached && /^UC[A-Za-z0-9_-]{22}$/.test(cached)) return cached;
  } catch (e) {}
  const html = await fetchTextViaYoutubeCorsProxy(chDef.url, 9000);
  if (!html) return '';
  const m = html.match(/"externalId"\s*:\s*"(UC[A-Za-z0-9_-]{22})"/) ||
            html.match(/channel_id=(UC[A-Za-z0-9_-]{22})/) ||
            html.match(/"channelId"\s*:\s*"(UC[A-Za-z0-9_-]{22})"/);
  if (m && m[1]) {
    try { localStorage.setItem(cacheKey, m[1]); } catch (e) {}
    return m[1];
  }
  return '';
}

async function syncYoutubeChannelsInBrowser(mode = 'api_all') {
  if (_ytBrowserSyncRunning) return;
  const keyInp = document.getElementById('ytTabApiKeyInput');
  let apiKey = '';
  try {
    apiKey = String((keyInp && keyInp.value) || localStorage.getItem('yukimi_yt_data_api_key_v1') || '').trim();
    if (keyInp && keyInp.value.trim()) {
      localStorage.setItem('yukimi_yt_data_api_key_v1', apiKey);
    }
  } catch (e) {}

  if (mode === 'api_all' && !apiKey) {
    setYoutubeSyncStatus('⚠️ ブラウザ上で過去動画を全件一括取得するには、上の欄に YouTube Data APIキーを入力するか、キー不要の「YouTubeチャンネル動画を取得.bat」を実行してください。', 'warn');
    if (keyInp) keyInp.focus();
    return;
  }

  _ytBrowserSyncRunning = true;
  const fetched = [];

  try {
    if (mode === 'rss_latest') {
      setYoutubeSyncStatus('3チャンネルの最新投稿フィードを取得中...', 'loading');
      for (const chDef of YOUTUBE_PRESET_CHANNELS) {
        const cid = await resolvePresetChannelIdViaProxy(chDef);
        if (!cid) continue;
        const xmlText = await fetchTextViaYoutubeCorsProxy(`https://www.youtube.com/feeds/videos.xml?channel_id=${cid}`, 8000);
        if (!xmlText) continue;
        const parser = new DOMParser();
        const doc = parser.parseFromString(xmlText, 'application/xml');
        const entries = Array.from(doc.getElementsByTagName('entry'));
        entries.forEach(ent => {
          const vidNode = ent.getElementsByTagName('yt:videoId')[0] || ent.getElementsByTagName('videoId')[0];
          const titleNode = ent.getElementsByTagName('title')[0];
          const pubNode = ent.getElementsByTagName('published')[0];
          const linkNode = ent.getElementsByTagName('link')[0];
          const vid = vidNode ? vidNode.textContent.trim() : '';
          const pub = pubNode ? pubNode.textContent.trim() : '';
          const parts = convertIsoTimestampToJstParts(pub);
          if (!vid || !parts) return;
          const href = (linkNode && linkNode.getAttribute('href')) || '';
          const titleTxt = titleNode ? titleNode.textContent.trim() : '';
          const isShort = href.includes('/shorts/') || /#shorts?\b/i.test(titleTxt);
          fetched.push({
            videoId: vid,
            title: titleTxt,
            channel: chDef.key,
            channelId: cid,
            kind: isShort ? 'Short' : '動画',
            year: parts.year,
            month: parts.month,
            day: parts.day,
            timeStr: parts.timeStr
          });
        });
      }
      if (!fetched.length) {
        setYoutubeSyncStatus('⚠️ ブラウザ経由でのRSS取得が制限されました。「YouTubeチャンネル動画を取得.bat」を実行すると確実に取り込めます。', 'warn');
        _ytBrowserSyncRunning = false;
        return;
      }
    } else {
      for (const chDef of YOUTUBE_PRESET_CHANNELS) {
        setYoutubeSyncStatus(`「${chDef.label}」のチャンネル情報を取得中...`, 'loading');
        let targetCid = chDef.channelId || '';
        const chQuery = targetCid
          ? `id=${encodeURIComponent(targetCid)}`
          : `forHandle=${encodeURIComponent(chDef.handle.replace(/^@/, ''))}`;
        let chRes = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=contentDetails,snippet&${chQuery}&key=${encodeURIComponent(apiKey)}`, { cache: 'no-store' });
        if (!chRes.ok) {
          throw new Error(`APIエラー (${chRes.status})：APIキーまたはクォータを確認してください`);
        }
        let chJson = await chRes.json();
        let chItem = chJson && Array.isArray(chJson.items) && chJson.items[0];
        if (!chItem && !targetCid) {
          targetCid = await resolvePresetChannelIdViaProxy(chDef);
          if (targetCid) {
            chRes = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=contentDetails,snippet&id=${encodeURIComponent(targetCid)}&key=${encodeURIComponent(apiKey)}`, { cache: 'no-store' });
            if (chRes.ok) {
              chJson = await chRes.json();
              chItem = chJson && Array.isArray(chJson.items) && chJson.items[0];
            }
          }
        }
        if (!chItem) continue;
        const cid = chItem.id || targetCid;
        const uploadsPid = chItem.contentDetails && chItem.contentDetails.relatedPlaylists && chItem.contentDetails.relatedPlaylists.uploads;
        if (!uploadsPid) continue;

        // チャンネルの主要再生リストを取得して videoId -> majorCategory マップを構築
        const plCatByVid = new Map();
        const plPriority = ['Teaser', 'Short', '実写動画', 'ライブ映像', '歌ってみた', 'オリジナル', '配信'];
        try {
          setYoutubeSyncStatus(`「${chDef.label}」の主要再生リストを取得中...`, 'loading');
          const plsRes = await fetch(`https://www.googleapis.com/youtube/v3/playlists?part=snippet&channelId=${encodeURIComponent(cid)}&maxResults=50&key=${encodeURIComponent(apiKey)}`, { cache: 'no-store' });
          if (plsRes.ok) {
            const plsJson = await plsRes.json();
            for (const pl of (plsJson.items || [])) {
              const majorCat = classifyYoutubePlaylistTitleToMajor(pl && pl.snippet && pl.snippet.title);
              if (!majorCat || !pl.id) continue;
              let plToken = '';
              let guard = 0;
              while (guard < 25) {
                guard += 1;
                const pliUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&playlistId=${encodeURIComponent(pl.id)}&maxResults=50${plToken ? `&pageToken=${encodeURIComponent(plToken)}` : ''}&key=${encodeURIComponent(apiKey)}`;
                const pliRes = await fetch(pliUrl, { cache: 'no-store' });
                if (!pliRes.ok) break;
                const pliJson = await pliRes.json();
                (pliJson.items || []).forEach(it => {
                  const vid = it && it.contentDetails && it.contentDetails.videoId;
                  if (!vid) return;
                  const prev = plCatByVid.get(vid);
                  if (!prev || plPriority.indexOf(majorCat) < plPriority.indexOf(prev)) {
                    plCatByVid.set(vid, majorCat);
                  }
                });
                if (!pliJson.nextPageToken) break;
                plToken = pliJson.nextPageToken;
              }
            }
          }
        } catch (e) {}

        const videoIds = [];
        let pageToken = '';
        let pageNum = 0;
        while (pageNum < 150) {
          pageNum += 1;
          setYoutubeSyncStatus(`「${chDef.label}」の動画一覧を取得中... (${videoIds.length}件)`, 'loading');
          const plUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails,snippet&playlistId=${encodeURIComponent(uploadsPid)}&maxResults=50${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}&key=${encodeURIComponent(apiKey)}`;
          const plRes = await fetch(plUrl, { cache: 'no-store' });
          if (!plRes.ok) break;
          const plJson = await plRes.json();
          (plJson.items || []).forEach(it => {
            const vid = it && it.contentDetails && it.contentDetails.videoId;
            if (vid) videoIds.push(vid);
          });
          if (!plJson.nextPageToken) break;
          pageToken = plJson.nextPageToken;
        }

        for (let i = 0; i < videoIds.length; i += 50) {
          const chunk = videoIds.slice(i, i + 50);
          setYoutubeSyncStatus(`「${chDef.label}」の詳細日時を取得中... (${Math.min(i + 50, videoIds.length)} / ${videoIds.length}件)`, 'loading');
          const vUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,liveStreamingDetails&id=${encodeURIComponent(chunk.join(','))}&key=${encodeURIComponent(apiKey)}`;
          const vRes = await fetch(vUrl, { cache: 'no-store' });
          if (!vRes.ok) continue;
          const vJson = await vRes.json();
          (vJson.items || []).forEach(vIt => {
            const snip = vIt.snippet || {};
            const live = vIt.liveStreamingDetails || null;
            const cDet = vIt.contentDetails || {};
            const iso = (live && (live.actualStartTime || live.scheduledStartTime)) || snip.publishedAt || '';
            const parts = convertIsoTimestampToJstParts(iso);
            if (!parts) return;
            const durSec = parseIso8601DurationSec(cDet.duration);
            const titleTxt = snip.title || '';
            const descTxt = snip.description || '';
            const plMajor = plCatByVid.get(vIt.id) || '';

            let kind = '動画';
            let cat = plMajor;
            if ((durSec > 0 && durSec <= 62 && /#shorts?\b/i.test(`${titleTxt} ${descTxt}`)) || plMajor === 'Short') {
              kind = 'Short';
              cat = 'Short';
            } else if (plMajor === 'Teaser' || YT_TEASER_TITLE_RE.test(titleTxt)) {
              kind = 'Teaser';
              cat = 'Teaser';
            } else if (!cat && live && (live.actualStartTime || live.scheduledStartTime) && durSec >= 900) {
              // プレミア公開された数分のMV・実写動画と区別し、15分以上の配信アーカイブのみ配信と判定
              cat = '配信';
            }

            fetched.push({
              videoId: vIt.id,
              title: titleTxt,
              channel: chDef.key,
              channelId: cid,
              kind,
              category: cat,
              year: parts.year,
              month: parts.month,
              day: parts.day,
              timeStr: parts.timeStr
            });
          });
        }
      }
    }

    if (appData.isSample && fetched.length > 0) {
      appData.youtubeVideos = [];
      appData.isSample = false;
    }

    const { added, updated } = mergeFetchedYoutubeVideosIntoAppData(fetched);
    saveStateToLocal(added + updated > 0);
    refreshYearSelectors();
    updateLoadedStatusUI();
    renderAll();
    if (added + updated > 0 && typeof window.markPendingChanges === 'function') {
      window.markPendingChanges(added + updated);
    }
    setYoutubeSyncStatus(`✓ 同期完了：新規 ${added}件 追加 ／ ${updated}件 更新（計 ${(appData.youtubeVideos || []).length}件）`, 'ok');
    showToast(`Youtube動画を同期しました（新規 ${added}件）`);
  } catch (err) {
    console.error('Youtube sync error:', err);
    setYoutubeSyncStatus(`⚠️ 取得エラー：${err && err.message ? err.message : '通信に失敗しました'}`, 'warn');
  } finally {
    _ytBrowserSyncRunning = false;
  }
}
