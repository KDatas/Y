// =========================================================================
// 14.2 TAB: Youtube（雪見サブ・モノパレ・モノパレサブ ＋ 外部出演動画管理・除外チェック）
// =========================================================================
let ytSubExternalChannelFilter = 'all';
let _ytBrowserSyncRunning = false;

function getYoutubeScopedBaseList() {
  const allList = Array.isArray(appData.youtubeVideos) ? appData.youtubeVideos : [];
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
  ytKindFilter = kind || 'all';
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

function toggleYoutubeExcludeCheckMode() {
  ytExcludeCheckMode = !ytExcludeCheckMode;
  renderYoutubeSection();
}

function toggleYoutubeSyncPanel() {
  ytSyncPanelOpen = !ytSyncPanelOpen;
  const panel = document.getElementById('ytChannelSyncPanel');
  const btn = document.getElementById('ytSyncPanelToggleBtn');
  if (panel) panel.classList.toggle('hidden', !ytSyncPanelOpen);
  if (btn) {
    btn.className = ytSyncPanelOpen
      ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-700 bg-purple-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shadow-xs'
      : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-purple-800 text-[11px] font-bold cursor-pointer whitespace-nowrap';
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

function toggleYoutubeItemExcluded(uid, fromLightbox = false) {
  const list = Array.isArray(appData.youtubeVideos) ? appData.youtubeVideos : [];
  const item = list.find(v => v && v._uid === uid);
  if (!item) return;
  item.isExcluded = !item.isExcluded;
  saveStateToLocal();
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
  if (fromLightbox) {
    const lb = document.getElementById('imageLightboxOverlay');
    if (lb && !lb.classList.contains('hidden')) {
      openDirectRecordDetail('youtube', item);
    }
  }
  showToast(item.isExcluded ? '☑ 除外扱いにしました（カレンダーからも非表示）' : '✓ 除外を解除しました');
}

function bulkSetYoutubeVisibleExcluded(flag) {
  const targets = Array.isArray(window._ytCurrentFilteredItems) ? window._ytCurrentFilteredItems : [];
  const toChange = targets.filter(v => v && !!v.isExcluded !== !!flag);
  if (!toChange.length) {
    showToast(flag ? '表示中の動画はすべて除外済みです' : '表示中に除外済みの動画はありません');
    return;
  }
  const actionLbl = flag ? '除外扱い' : '除外解除';
  if (!window.confirm(`現在絞り込み表示中の ${toChange.length}件 を一括で「${actionLbl}」にしますか？`)) return;
  toChange.forEach(v => { v.isExcluded = !!flag; });
  saveStateToLocal();
  if (typeof window.markPendingChanges === 'function') window.markPendingChanges(toChange.length);
  renderYoutubeSection();
  showToast(`${toChange.length}件を一括で${actionLbl}にしました`);
}

function openYoutubeCardAction(uid) {
  if (ytExcludeCheckMode) {
    toggleYoutubeItemExcluded(uid, false);
    return;
  }
  const item = (appData.youtubeVideos || []).find(v => v && v._uid === uid);
  if (!item) return;
  openDirectRecordDetail('youtube', item);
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

  const checkModeBtn = document.getElementById('ytExcludeModeBtn');
  if (checkModeBtn) {
    checkModeBtn.className = ytExcludeCheckMode
      ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-amber-500 bg-amber-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shadow-xs'
      : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-purple-800 text-[11px] font-bold cursor-pointer whitespace-nowrap';
    checkModeBtn.textContent = ytExcludeCheckMode ? '☑ 除外チェック中（クリックで切替）' : '☑ 除外チェック';
  }

  const bulkBar = document.getElementById('ytExcludeModeBanner');
  if (bulkBar) {
    bulkBar.classList.toggle('hidden', !ytExcludeCheckMode);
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

  // チャンネル別集計（有効動画数 / 総数）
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

  // 上部サマリーバッジ ＋ 実際のYouTubeチャンネルへの外部リンク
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

  // チャンネル切替ピルバー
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

  // その他・出演 選択時の個別チャンネルサブピル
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

  // 区分ボタンの更新
  const kindWrap = document.getElementById('ytKindFilterBar');
  if (kindWrap) {
    const baseForKind = (ytShowExcluded || ytExcludeCheckMode) ? byChannel : byChannel.filter(v => !v.isExcluded);
    const kCnt = { all: baseForKind.length, '動画': 0, 'Shorts': 0, '配信': 0 };
    baseForKind.forEach(v => {
      const k = normalizeYoutubeVideoKind(v.kind, v.url);
      kCnt[k] = (kCnt[k] || 0) + 1;
    });
    const kDefs = [
      { key: 'all', label: `全区分 (${kCnt.all})` },
      { key: '動画', label: `動画 (${kCnt['動画']})` },
      { key: 'Shorts', label: `Shorts (${kCnt['Shorts']})` },
      { key: '配信', label: `配信 (${kCnt['配信']})` }
    ];
    kindWrap.innerHTML = kDefs.map(d =>
      `<button type="button" onclick="setYoutubeKindFilter('${escapeJsAttr(d.key)}')" class="${ytKindFilter === d.key ? 'seg-sm-on' : 'seg-sm-off'}">${escapeHtml(d.label)}</button>`
    ).join('');
  }

  // 除外表示チェックボックスの件数ラベル更新
  const exclInChCnt = byChannel.filter(v => v.isExcluded).length;
  const showExclChk = document.getElementById('ytShowExcludedCheckbox');
  const showExclLbl = document.getElementById('ytShowExcludedLabel');
  const effectiveShowExcluded = ytShowExcluded || ytExcludeCheckMode;
  if (showExclChk) {
    showExclChk.checked = effectiveShowExcluded;
    showExclChk.disabled = ytExcludeCheckMode;
  }
  if (showExclLbl) {
    showExclLbl.textContent = `除外済を表示 (${exclInChCnt})`;
  }

  // 単一年表示時の月別ピルバー
  const monthBar = document.getElementById('ytMonthPillsWrap');
  const showMonthBar = ytPeriodScope === 'year' && isSingleYearSelected();
  if (monthBar) {
    if (showMonthBar) {
      const baseForMonth = byChannel
        .filter(v => effectiveShowExcluded || !v.isExcluded)
        .filter(v => ytKindFilter === 'all' || normalizeYoutubeVideoKind(v.kind, v.url) === ytKindFilter);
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

  let filtered = byChannel.filter(v => {
    if (!effectiveShowExcluded && v.isExcluded) return false;
    if (ytKindFilter !== 'all' && normalizeYoutubeVideoKind(v.kind, v.url) !== ytKindFilter) return false;
    if (showMonthBar && ytMonthFilter !== 'all' && Number(v.month) !== Number(ytMonthFilter)) return false;
    if (qTokens.length > 0) {
      const hay = `${v.title || ''} ${v.channel || ''} ${v.kind || ''} ${v.collab || ''} ${v.note || ''} ${v.dateStr || ''}`.normalize('NFKC').toLowerCase();
      if (!qTokens.every(t => hay.includes(t))) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const skA = String(a.sortKey || '');
    const skB = String(b.sortKey || '');
    return sortOrders.youtube === 'desc' ? skB.localeCompare(skA) : skA.localeCompare(skB);
  });

  window._ytCurrentFilteredItems = filtered;

  const countBadge = document.getElementById('ytFilteredCountBadge');
  if (countBadge) {
    const validInFiltered = filtered.filter(v => !v.isExcluded).length;
    countBadge.textContent = validInFiltered === filtered.length
      ? `${filtered.length}本`
      : `${validInFiltered}本 (全${filtered.length}件)`;
  }

  if (!filtered.length) {
    const totalAll = (appData.youtubeVideos || []).length;
    if (totalAll === 0) {
      container.innerHTML = `<div class="py-14 text-center space-y-2.5">
        <div class="text-xs font-bold text-slate-500">Youtubeチャンネル動画データがまだ読み込まれていません</div>
        <div class="text-[11px] text-slate-400 leading-relaxed">フォルダ内の <span class="font-mono font-bold text-purple-700">YouTubeチャンネル動画を取得.bat</span> を実行して全動画を一括取得するか、<br />右上の「<button type="button" onclick="toggleYoutubeSyncPanel()" class="text-purple-700 font-bold underline cursor-pointer">チャンネル取得</button>」または右下の「<button type="button" onclick="openCreateModal('youtube')" class="text-purple-700 font-bold underline cursor-pointer">＋ 新規登録</button>」から追加できます。</div>
      </div>`;
    } else {
      container.innerHTML = `<div class="py-12 text-center text-xs text-slate-400">条件に一致する動画がありません${(!effectiveShowExcluded && exclInChCnt > 0) ? `（除外済 ${exclInChCnt}件 — 「除外済を表示」で表示できます）` : ''}</div>`;
    }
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
    const vKind = normalizeYoutubeVideoKind(v.kind, v.url);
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
           <span class="px-2.5 py-0.5 rounded-full bg-slate-900/85 text-white text-[10px] font-bold">☑ 除外済</span>
         </div>`
      : '';

    const kindBadgeHtml = vKind !== '動画'
      ? `<span class="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[9px] font-bold">${escapeHtml(vKind === 'Shorts' ? 'SHORTS' : 'LIVE')}</span>`
      : '';

    const checkBtnCls = isExcl
      ? 'bg-rose-600 text-white border-rose-500 opacity-100'
      : (ytExcludeCheckMode
          ? 'bg-slate-900/80 text-white border-white/40 opacity-100 hover:bg-rose-600'
          : 'bg-slate-900/70 text-slate-100 border-white/25 opacity-0 group-hover:opacity-100 hover:bg-rose-600');

    const subMeta = [timePart, v.note || ''].filter(Boolean).join(' · ');
    const cardBorderCls = ytExcludeCheckMode
      ? (isExcl ? 'border-rose-300 ring-1 ring-rose-300/70 opacity-65' : 'border-amber-300 hover:border-amber-500')
      : (isExcl ? 'border-slate-200 opacity-65' : 'border-purple-100/90 hover:border-purple-300');

    return `<div onclick="openYoutubeCardAction('${uid}')" class="group mv-gallery-card rounded-2xl overflow-hidden bg-white border ${cardBorderCls} shadow-sm hover:shadow-md transition cursor-pointer flex flex-col">
      <div class="relative w-full aspect-video bg-slate-900/10 overflow-hidden shrink-0">
        ${thumbInnerHtml}
        ${exclOverlayHtml}
        <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white shadow-sm" style="background-color:${chCol};">${escapeHtml(ch)}</span>
        <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/70 text-white text-[10px] font-mono font-bold backdrop-blur-xs">${escapeHtml(dateOnly)}</span>
        ${kindBadgeHtml}
        <button type="button" onclick="event.stopPropagation(); toggleYoutubeItemExcluded('${uid}', false)" class="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold transition cursor-pointer ${checkBtnCls}" title="チェックで一覧・カレンダーから除外 / 解除">
          <span>${isExcl ? '☑ 除外済' : '☐ 除外'}</span>
        </button>
      </div>
      <div class="p-2.5 flex-1 flex flex-col justify-between">
        <div>
          <div class="text-xs leading-snug log-title-clamp ${isExcl ? 'line-through text-slate-400 font-semibold' : 'font-extrabold text-slate-800'}" title="${safeTitle}">${safeTitle}</div>
          ${subMeta ? `<div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(subMeta)}">${escapeHtml(subMeta)}</div>` : ''}
          ${partners.length ? `<div class="text-[10px] cal-collab-sub truncate mt-0.5">共演: ${escapeHtml(partners.join(', '))}</div>` : ''}
        </div>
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
            <th class="py-2 px-2.5 text-center w-14" title="チェックを入れると一覧・カレンダー表示から除外します">除外</th>
            <th class="py-2 px-2 w-24"></th>
            <th class="py-2 px-2.5 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleSortOrder('youtube')">投稿日 ⇅</th>
            <th class="py-2 px-2.5">チャンネル</th>
            <th class="py-2 px-2">区分</th>
            <th class="py-2 px-2.5">タイトル</th>
            <th class="py-2 px-2.5">共演 / メモ</th>
            <th class="py-2 px-2 text-right">操作</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${items.map(v => {
            const uid = escapeJsAttr(v._uid);
            const isExcl = !!v.isExcluded;
            const ch = normalizeYoutubeChannelName(v.channel);
            const vKind = normalizeYoutubeVideoKind(v.kind, v.url);
            const cleanTitle = cleanSingleLineField(v.title || '(無題)');
            const vidUrl = String(v.url || '').trim();
            const titleInner = renderExcludedTitleHtml(cleanTitle, isExcl, '除外済');
            const titleHtml = vidUrl
              ? `<a href="${escapeHtml(vidUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline inline-flex items-center gap-1">${titleInner}<span class="text-[10px] text-purple-500 shrink-0">↗</span></a>`
              : titleInner;
            const noteParts = [
              v.collab ? renderCollabPartnerBadge(v.collab) : '',
              v.note ? `<span class="text-[10.5px] text-slate-400">${escapeHtml(v.note)}</span>` : ''
            ].filter(Boolean).join(' ');

            return `<tr onclick="openYoutubeCardAction('${uid}')" class="hover:bg-purple-50/40 cursor-pointer transition ${isExcl ? 'bg-slate-50/80 text-slate-400 opacity-70' : ''}">
              <td class="py-1.5 px-2.5 text-center whitespace-nowrap" onclick="event.stopPropagation()">
                <input type="checkbox" ${isExcl ? 'checked' : ''} onchange="toggleYoutubeItemExcluded('${uid}', false)" class="rounded border-purple-300 text-rose-600 focus:ring-rose-400 w-4 h-4 cursor-pointer" title="チェックで除外扱いにする" />
              </td>
              <td class="py-1.5 px-2 w-24 whitespace-nowrap">${renderVideoThumbHtml(vidUrl, cleanTitle, v.thumbUrl, v.thumbPos, v._uid)}</td>
              <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(v.dateStr)}</td>
              <td class="py-1.5 px-2.5 whitespace-nowrap">${renderColoredBadge(ch, getYoutubeChannelColor(ch))}</td>
              <td class="py-1.5 px-2 whitespace-nowrap">${renderColoredBadge(vKind, getYoutubeKindColor(vKind))}</td>
              <td class="py-1.5 px-2.5 detail-title-cell">${titleHtml}</td>
              <td class="py-1.5 px-2.5 whitespace-nowrap" onclick="event.stopPropagation()">${noteParts || '<span class="text-slate-300">-</span>'}</td>
              <td class="py-1.5 px-2 text-right whitespace-nowrap" onclick="event.stopPropagation()">
                <button type="button" onclick="openEditModal('youtube', '${uid}', false)" class="px-2 py-0.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer">編集</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

// -------------------------------------------------------------------------
// ブラウザ上での3チャンネル一括同期（YouTube Data API v3 全件取得 ／ RSS最新取得）
// -------------------------------------------------------------------------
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
      if ((raw.kind === 'Shorts' || raw.kind === '配信') && existing.kind !== raw.kind) {
        existing.kind = raw.kind;
        existing.url = raw.kind === 'Shorts'
          ? `https://www.youtube.com/shorts/${raw.videoId}`
          : `https://www.youtube.com/watch?v=${raw.videoId}`;
        changed = true;
      }
      if (changed) updated += 1;
    } else {
      const url = raw.kind === 'Shorts'
        ? `https://www.youtube.com/shorts/${raw.videoId}`
        : `https://www.youtube.com/watch?v=${raw.videoId}`;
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
        kind: normalizeYoutubeVideoKind(raw.kind, url),
        url,
        isExcluded: false
      };
      appData.youtubeVideos.push(newRec);
      byYtId.set(raw.videoId, newRec);
      added += 1;
    }
  });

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
          const isShort = href.includes('/shorts/') || /#shorts\b/i.test(titleTxt);
          fetched.push({
            videoId: vid,
            title: titleTxt,
            channel: chDef.key,
            channelId: cid,
            kind: isShort ? 'Shorts' : '動画',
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
      // YouTube Data API v3 による3チャンネル全過去動画一括取得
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
        const cid = chItem.id || chDef.channelId;
        const uploadsPid = chItem.contentDetails && chItem.contentDetails.relatedPlaylists && chItem.contentDetails.relatedPlaylists.uploads;
        if (!uploadsPid) continue;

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
            let kind = '動画';
            if (live && (live.actualStartTime || live.scheduledStartTime)) {
              kind = '配信';
            } else if ((durSec > 0 && durSec <= 62) || /#shorts\b/i.test(`${titleTxt} ${descTxt}`)) {
              kind = 'Shorts';
            }
            fetched.push({
              videoId: vIt.id,
              title: titleTxt,
              channel: chDef.key,
              channelId: cid,
              kind,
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
    saveStateToLocal();
    refreshYearSelectors();
    updateLoadedStatusUI();
    renderAll();
    if (added + updated > 0 && typeof window.markPendingChanges === 'function') {
      window.markPendingChanges(added + updated);
    }
    setYoutubeSyncStatus(`✓ 同期完了：新規 ${added}件 追加 ／ ${updated}件 更新（計 ${(appData.youtubeVideos || []).length}件・右下から保存できます）`, 'ok');
    showToast(`Youtube動画を同期しました（新規 ${added}件）`);
  } catch (err) {
    console.error('Youtube sync error:', err);
    setYoutubeSyncStatus(`⚠️ 取得エラー：${err && err.message ? err.message : '通信に失敗しました'}`, 'warn');
  } finally {
    _ytBrowserSyncRunning = false;
  }
}
