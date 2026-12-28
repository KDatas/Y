// =========================================================================
// Youtube タブ（雪見サブ・モノパレ・モノパレサブ・外部出演動画）v153
// - 上部リンク行を廃止してコンパクトな2段構成に統一
// - チャンネル切替・種別切替ともにチェックボックス式の複数選択ドロップダウン
// =========================================================================
let ytSubExternalChannelFilter = 'all';

const YT_CHANNEL_OPTIONS = [
  { key: '雪見サブ', label: '雪見サブ' },
  { key: 'モノパレ', label: 'モノパレ' },
  { key: 'モノパレサブ', label: 'モノパレサブ' },
  { key: 'other', label: 'その他・出演' }
];

const YT_KIND_OPTIONS_ORDER = ['動画', '実写動画', 'ライブ映像', '配信', 'Teaser', 'Short', 'オリジナル', '歌ってみた'];

function getYoutubeItemDisplayKind(v) {
  if (!v) return '動画';
  if (typeof getYoutubeDisplayBadgeLabel === 'function') {
    return getYoutubeDisplayBadgeLabel(v) || '動画';
  }
  return normalizeYoutubeVideoKind(v.kind, v.url, v.title, v.category) || '動画';
}

function getYoutubeItemChannelBucketKey(v) {
  const ch = normalizeYoutubeChannelName(v && v.channel);
  return isPresetYoutubeChannel(ch) ? ch : 'other';
}

function getYoutubeChannelOptionColor(chKey) {
  if (chKey === 'other') {
    return (typeof FIXED_YOUTUBE_CHANNEL_COLORS !== 'undefined' && FIXED_YOUTUBE_CHANNEL_COLORS['外部出演']) || '#2f84cf';
  }
  return typeof getYoutubeChannelColor === 'function' ? getYoutubeChannelColor(chKey) : '#7c5cc4';
}

function getYoutubeChannelOptionLabel(chKey) {
  const hit = YT_CHANNEL_OPTIONS.find(o => o.key === chKey);
  return hit ? hit.label : chKey;
}

function syncLegacyYtChannelFilterVar() {
  ytChannelFilter = selectedYoutubeChannels.size === 1
    ? Array.from(selectedYoutubeChannels)[0]
    : 'all';
  if (!selectedYoutubeChannels.has('other') || selectedYoutubeChannels.size !== 1) {
    ytSubExternalChannelFilter = 'all';
  }
}

function getYoutubePeriodFilteredRawList() {
  const all = Array.isArray(appData.youtubeVideos) ? appData.youtubeVideos : [];
  if (ytPeriodScope === 'year' && typeof isAllYearsSelected === 'function' && !isAllYearsSelected()) {
    const ySet = new Set(getSelectedYearsList());
    return all.filter(v => v && ySet.has(Number(v.year)));
  }
  return all.filter(Boolean);
}

function setYoutubePeriodScope(scope) {
  ytPeriodScope = scope === 'year' ? 'year' : 'all';
  ytMonthFilter = 'all';
  renderYoutubeSection();
}

function setYoutubeChannelFilter(chVal) {
  selectedYoutubeChannels.clear();
  if (chVal && chVal !== 'all') {
    String(chVal).split(',').map(s => s.trim()).filter(Boolean).forEach(c => selectedYoutubeChannels.add(c));
  }
  syncLegacyYtChannelFilterVar();
  renderYoutubeSection();
}

function setYoutubeExternalSubFilter(subCh) {
  ytSubExternalChannelFilter = subCh || 'all';
  renderYoutubeSection();
}

function setYoutubeKindFilter(kindVal) {
  selectedYoutubeKinds.clear();
  if (kindVal && kindVal !== 'all') {
    String(kindVal).split(',').map(s => s.trim()).filter(Boolean).forEach(k => selectedYoutubeKinds.add(k));
  }
  ytKindFilter = selectedYoutubeKinds.size === 1 ? Array.from(selectedYoutubeKinds)[0] : 'all';
  renderYoutubeBodyOnly();
}

function setYoutubeMonthFilter(m) {
  ytMonthFilter = m || 'all';
  renderYoutubeBodyOnly();
}

function setYoutubeViewMode(mode) {
  ytViewMode = mode === 'list' ? 'list' : 'gallery';
  ['list', 'gallery'].forEach(m => {
    const b = document.getElementById(`ytViewBtn-${m}`);
    if (b) b.className = m === ytViewMode ? 'seg-btn-on' : 'seg-btn-off';
  });
  const sizeCtrl = document.getElementById('ytGallerySizeControls');
  if (sizeCtrl) sizeCtrl.classList.toggle('hidden', ytViewMode !== 'gallery');
  renderYoutubeBodyOnly();
}

function setYoutubeGalleryCols(cols) {
  ytGalleryCols = [4, 5, 6].includes(Number(cols)) ? Number(cols) : 5;
  [4, 5, 6].forEach(n => {
    const b = document.getElementById(`ytGalColBtn-${n}`);
    if (b) b.className = n === ytGalleryCols ? 'seg-sm-on' : 'seg-sm-off';
  });
  renderYoutubeBodyOnly();
}

function toggleYoutubeShowExcluded(checked) {
  ytShowExcluded = !!checked;
  renderYoutubeSection();
}

function toggleYoutubeChannelFilterMenu(ev) {
  if (ev) ev.stopPropagation();
  const chMenu = document.getElementById('ytChannelFilterMenu');
  const kindMenu = document.getElementById('ytKindFilterMenu');
  if (kindMenu) kindMenu.classList.add('hidden');
  if (chMenu) chMenu.classList.toggle('hidden');
}

function toggleYoutubeChannelOption(chKey) {
  if (!chKey) return;
  if (selectedYoutubeChannels.has(chKey)) selectedYoutubeChannels.delete(chKey);
  else selectedYoutubeChannels.add(chKey);
  syncLegacyYtChannelFilterVar();
  renderYoutubeSection();
}

function selectAllYoutubeChannels() {
  selectedYoutubeChannels.clear();
  YT_CHANNEL_OPTIONS.forEach(o => selectedYoutubeChannels.add(o.key));
  syncLegacyYtChannelFilterVar();
  renderYoutubeSection();
}

function clearYoutubeChannels() {
  selectedYoutubeChannels.clear();
  syncLegacyYtChannelFilterVar();
  renderYoutubeSection();
}

function toggleYoutubeKindFilterMenu(ev) {
  if (ev) ev.stopPropagation();
  const kindMenu = document.getElementById('ytKindFilterMenu');
  const chMenu = document.getElementById('ytChannelFilterMenu');
  if (chMenu) chMenu.classList.add('hidden');
  if (kindMenu) kindMenu.classList.toggle('hidden');
}

function toggleYoutubeKindOption(kindLabel) {
  if (!kindLabel) return;
  if (selectedYoutubeKinds.has(kindLabel)) selectedYoutubeKinds.delete(kindLabel);
  else selectedYoutubeKinds.add(kindLabel);
  ytKindFilter = selectedYoutubeKinds.size === 1 ? Array.from(selectedYoutubeKinds)[0] : 'all';
  renderYoutubeBodyOnly();
}

function selectAllYoutubeKinds() {
  const checkboxes = document.querySelectorAll('#ytKindFilterList input[type="checkbox"][data-yt-kind]');
  selectedYoutubeKinds.clear();
  checkboxes.forEach(cb => {
    if (cb.dataset.ytKind) selectedYoutubeKinds.add(cb.dataset.ytKind);
  });
  ytKindFilter = 'all';
  renderYoutubeBodyOnly();
}

function clearYoutubeKinds() {
  selectedYoutubeKinds.clear();
  ytKindFilter = 'all';
  renderYoutubeBodyOnly();
}

document.addEventListener('click', (ev) => {
  const chWrap = document.getElementById('ytChannelFilterWrap');
  const chMenu = document.getElementById('ytChannelFilterMenu');
  if (chMenu && !chMenu.classList.contains('hidden') && chWrap && !chWrap.contains(ev.target)) {
    chMenu.classList.add('hidden');
  }
  const kindWrap = document.getElementById('ytKindFilterWrap');
  const kindMenu = document.getElementById('ytKindFilterMenu');
  if (kindMenu && !kindMenu.classList.contains('hidden') && kindWrap && !kindWrap.contains(ev.target)) {
    kindMenu.classList.add('hidden');
  }
});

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
}

function getYoutubeChannelScopedList(periodList) {
  const base = periodList.filter(v => ytShowExcluded || !v.isExcluded);
  if (selectedYoutubeChannels.size === 0) return base;

  const chFiltered = base.filter(v => selectedYoutubeChannels.has(getYoutubeItemChannelBucketKey(v)));
  if (selectedYoutubeChannels.size === 1 && selectedYoutubeChannels.has('other') && ytSubExternalChannelFilter && ytSubExternalChannelFilter !== 'all') {
    return chFiltered.filter(v => normalizeYoutubeChannelName(v.channel) === ytSubExternalChannelFilter);
  }
  return chFiltered;
}

function renderYoutubeChannelFilterUI(periodList) {
  const base = periodList.filter(v => ytShowExcluded || !v.isExcluded);
  const counts = { '雪見サブ': 0, 'モノパレ': 0, 'モノパレサブ': 0, other: 0 };
  base.forEach(v => {
    const bk = getYoutubeItemChannelBucketKey(v);
    counts[bk] = (counts[bk] || 0) + 1;
  });

  const listEl = document.getElementById('ytChannelFilterList');
  if (listEl) {
    listEl.innerHTML = YT_CHANNEL_OPTIONS.map(opt => {
      const checked = selectedYoutubeChannels.has(opt.key);
      const col = getYoutubeChannelOptionColor(opt.key);
      const dotCol = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(col) : col;
      const cnt = counts[opt.key] || 0;
      return `<label class="flex items-center justify-between gap-2 px-2 py-1 rounded-md hover:bg-purple-50 cursor-pointer select-none">
        <span class="inline-flex items-center gap-1.5 min-w-0">
          <input type="checkbox" data-yt-channel="${escapeHtml(opt.key)}" ${checked ? 'checked' : ''} onchange="toggleYoutubeChannelOption('${escapeJsAttr(opt.key)}')" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
          <span class="w-2 h-2 rounded-[1.5px] shrink-0" style="background-color:${dotCol};"></span>
          <span class="font-bold text-slate-700 truncate">${escapeHtml(opt.label)}</span>
        </span>
        <span class="font-mono text-[10px] text-slate-400 shrink-0">${cnt}</span>
      </label>`;
    }).join('');
  }

  const btn = document.getElementById('ytChannelFilterBtn');
  const btnTxt = document.getElementById('ytChannelFilterBtnText');
  const selCnt = selectedYoutubeChannels.size;
  if (btnTxt) {
    if (selCnt === 0) {
      btnTxt.textContent = 'すべてのチャンネル';
    } else if (selCnt === 1) {
      const onlyKey = Array.from(selectedYoutubeChannels)[0];
      btnTxt.textContent = `チャンネル: ${getYoutubeChannelOptionLabel(onlyKey)}`;
    } else {
      btnTxt.textContent = `チャンネル (${selCnt}件)`;
    }
  }
  if (btn) {
    btn.className = selCnt > 0
      ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-600 text-[11px] font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer whitespace-nowrap'
      : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-200 text-[11px] font-bold text-slate-700 bg-white hover:bg-purple-50 cursor-pointer whitespace-nowrap';
  }
}

function renderYoutubeKindFilterUI(channelScopedList) {
  const counts = {};
  channelScopedList.forEach(v => {
    const k = getYoutubeItemDisplayKind(v);
    counts[k] = (counts[k] || 0) + 1;
  });

  const baseAlways = new Set(['動画', 'Teaser', 'Short']);
  const availableKinds = YT_KIND_OPTIONS_ORDER.filter(k => baseAlways.has(k) || (counts[k] || 0) > 0 || selectedYoutubeKinds.has(k));
  Object.keys(counts).forEach(k => {
    if (!availableKinds.includes(k)) availableKinds.push(k);
  });

  const listEl = document.getElementById('ytKindFilterList');
  if (listEl) {
    listEl.innerHTML = availableKinds.map(k => {
      const checked = selectedYoutubeKinds.has(k);
      const col = typeof getYoutubeKindColor === 'function' ? getYoutubeKindColor(k) : '#4f65c7';
      const dotCol = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(col) : col;
      const cnt = counts[k] || 0;
      return `<label class="flex items-center justify-between gap-2 px-2 py-1 rounded-md hover:bg-purple-50 cursor-pointer select-none">
        <span class="inline-flex items-center gap-1.5 min-w-0">
          <input type="checkbox" data-yt-kind="${escapeHtml(k)}" ${checked ? 'checked' : ''} onchange="toggleYoutubeKindOption('${escapeJsAttr(k)}')" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
          <span class="w-2 h-2 rounded-[1.5px] shrink-0" style="background-color:${dotCol};"></span>
          <span class="font-bold text-slate-700 truncate">${escapeHtml(k)}</span>
        </span>
        <span class="font-mono text-[10px] text-slate-400 shrink-0">${cnt}</span>
      </label>`;
    }).join('');
  }

  const btn = document.getElementById('ytKindFilterBtn');
  const btnTxt = document.getElementById('ytKindFilterBtnText');
  const selCnt = selectedYoutubeKinds.size;
  if (btnTxt) {
    btnTxt.textContent = selCnt === 0
      ? 'すべての種別'
      : (selCnt === 1 ? `種別: ${Array.from(selectedYoutubeKinds)[0]}` : `種別 (${selCnt}件)`);
  }
  if (btn) {
    btn.className = selCnt > 0
      ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-600 text-[11px] font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer whitespace-nowrap'
      : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-200 text-[11px] font-bold text-slate-700 bg-white hover:bg-purple-50 cursor-pointer whitespace-nowrap';
  }
}

function renderYoutubeSection() {
  if (ytChannelFilter && ytChannelFilter !== 'all' && selectedYoutubeChannels.size === 0) {
    String(ytChannelFilter).split(',').map(s => s.trim()).filter(Boolean).forEach(c => selectedYoutubeChannels.add(c));
  }
  if (ytKindFilter && ytKindFilter !== 'all' && selectedYoutubeKinds.size === 0) {
    String(ytKindFilter).split(',').map(s => s.trim()).filter(Boolean).forEach(k => selectedYoutubeKinds.add(k));
  }

  const scopeYearBtn = document.getElementById('ytScopeBtn-year');
  const scopeAllBtn = document.getElementById('ytScopeBtn-all');
  if (scopeYearBtn) {
    const yLbl = (typeof isAllYearsSelected === 'function' && isAllYearsSelected())
      ? '対象年連動'
      : `${typeof formatSelectedYearsLabel === 'function' ? formatSelectedYearsLabel() : selectedYear}のみ`;
    scopeYearBtn.textContent = yLbl;
    scopeYearBtn.className = ytPeriodScope === 'year' ? 'seg-sm-on' : 'seg-sm-off';
  }
  if (scopeAllBtn) scopeAllBtn.className = ytPeriodScope === 'all' ? 'seg-sm-on' : 'seg-sm-off';

  ['list', 'gallery'].forEach(m => {
    const b = document.getElementById(`ytViewBtn-${m}`);
    if (b) b.className = m === ytViewMode ? 'seg-btn-on' : 'seg-btn-off';
  });
  [4, 5, 6].forEach(n => {
    const b = document.getElementById(`ytGalColBtn-${n}`);
    if (b) b.className = n === ytGalleryCols ? 'seg-sm-on' : 'seg-sm-off';
  });
  const sizeCtrl = document.getElementById('ytGallerySizeControls');
  if (sizeCtrl) sizeCtrl.classList.toggle('hidden', ytViewMode !== 'gallery');

  const periodRaw = getYoutubePeriodFilteredRawList();
  const activeOnly = periodRaw.filter(v => !v.isExcluded);
  const exclCount = periodRaw.length - activeOnly.length;

  const exclWrap = document.getElementById('ytShowExcludedWrap');
  const exclChk = document.getElementById('ytShowExcludedCheckbox');
  const exclLbl = document.getElementById('ytShowExcludedLabel');
  if (exclWrap) exclWrap.classList.toggle('hidden', exclCount === 0 && !ytShowExcluded);
  if (exclChk) exclChk.checked = !!ytShowExcluded;
  if (exclLbl) exclLbl.textContent = `除外済も表示 (${exclCount})`;

  renderYoutubeChannelFilterUI(periodRaw);

  // 「その他・出演」単独選択時の出演先チャンネルサブピル
  const extWrap = document.getElementById('ytExternalSubPillsWrap');
  if (extWrap) {
    if (selectedYoutubeChannels.size === 1 && selectedYoutubeChannels.has('other')) {
      const extCounts = {};
      periodRaw.filter(v => (ytShowExcluded || !v.isExcluded) && !isPresetYoutubeChannel(normalizeYoutubeChannelName(v.channel))).forEach(v => {
        const ch = normalizeYoutubeChannelName(v.channel) || '外部チャンネル';
        extCounts[ch] = (extCounts[ch] || 0) + 1;
      });
      const extKeys = Object.keys(extCounts).sort((a, b) => extCounts[b] - extCounts[a] || a.localeCompare(b, 'ja'));
      if (extKeys.length > 1) {
        extWrap.classList.remove('hidden');
        const allExtCnt = Object.values(extCounts).reduce((a, b) => a + b, 0);
        extWrap.innerHTML = [
          `<button type="button" onclick="setYoutubeExternalSubFilter('all')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold border cursor-pointer ${ytSubExternalChannelFilter === 'all' ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-purple-200 hover:bg-purple-50'}">全出演先 (${allExtCnt})</button>`,
          ...extKeys.map(k => {
            const on = ytSubExternalChannelFilter === k;
            return `<button type="button" onclick="setYoutubeExternalSubFilter('${escapeJsAttr(k)}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold border cursor-pointer ${on ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-600 border-purple-200 hover:bg-purple-50'}">${escapeHtml(k)} (${extCounts[k]})</button>`;
          })
        ].join('');
      } else {
        extWrap.classList.add('hidden');
        extWrap.innerHTML = '';
      }
    } else {
      extWrap.classList.add('hidden');
      extWrap.innerHTML = '';
    }
  }

  renderYoutubeBodyOnly();
}

function renderYoutubeBodyOnly() {
  const periodRaw = getYoutubePeriodFilteredRawList();
  renderYoutubeChannelFilterUI(periodRaw);

  const chScoped = getYoutubeChannelScopedList(periodRaw);
  renderYoutubeKindFilterUI(chScoped);

  const kindFiltered = selectedYoutubeKinds.size > 0
    ? chScoped.filter(v => selectedYoutubeKinds.has(getYoutubeItemDisplayKind(v)))
    : chScoped;

  const monthCounts = {};
  kindFiltered.forEach(v => {
    const m = Number(v.month) || 0;
    if (m >= 1 && m <= 12) monthCounts[m] = (monthCounts[m] || 0) + 1;
  });
  const monthWrap = document.getElementById('ytMonthPillsWrap');
  if (monthWrap && typeof buildFlatMonthPillsHtml === 'function') {
    monthWrap.innerHTML = buildFlatMonthPillsHtml(monthCounts, kindFiltered.length, ytMonthFilter, 'setYoutubeMonthFilter');
  }

  const monthFiltered = ytMonthFilter === 'all'
    ? kindFiltered
    : kindFiltered.filter(v => String(v.month) === String(ytMonthFilter));

  const q = (document.getElementById('youtubeSearchInput')?.value || '').trim().toLowerCase();
  const searched = q
    ? monthFiltered.filter(v => {
        const hay = `${v.title || ''} ${v.channel || ''} ${getYoutubeItemDisplayKind(v)} ${v.collab || ''} ${v.note || ''} ${v.dateStr || ''}`.toLowerCase();
        return hay.includes(q);
      })
    : monthFiltered;

  const order = (sortOrders && sortOrders.youtube) || 'desc';
  const sortBtn = document.getElementById('sortBtn-youtube');
  if (sortBtn) sortBtn.textContent = order === 'asc' ? '日付：昇順 ↑' : '日付：降順 ↓';

  const sorted = searched.slice().sort((a, b) => {
    const skA = String(a.sortKey || '');
    const skB = String(b.sortKey || '');
    return order === 'asc' ? skA.localeCompare(skB) : skB.localeCompare(skA);
  });

  const cntBadge = document.getElementById('ytFilteredCountBadge');
  if (cntBadge) cntBadge.textContent = `${sorted.length}本`;

  const container = document.getElementById('youtubeBodyContainer');
  if (!container) return;

  if (!sorted.length) {
    container.innerHTML = '<div class="py-12 text-center text-xs text-slate-400">条件に一致するYouTube動画がありません</div>';
    return;
  }

  if (ytViewMode === 'gallery') {
    const gridCls = ytGalleryCols === 4
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5'
      : (ytGalleryCols === 6
          ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5'
          : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3');

    container.innerHTML = `<div class="max-h-[72vh] overflow-y-auto custom-scroll pr-1">
      <div class="grid ${gridCls}">
        ${sorted.map(v => {
          const uid = escapeJsAttr(v._uid);
          const isExcl = !!v.isExcluded;
          const cleanTitle = cleanSingleLineField(v.title || '(無題)');
          const ch = normalizeYoutubeChannelName(v.channel);
          const chCol = getYoutubeChannelColor(ch);
          const dispKind = getYoutubeItemDisplayKind(v);
          const kindCol = getYoutubeKindColor(dispKind);
          const info = getVideoThumbnailInfo(v.url, v.thumbUrl);
          const posStyle = v.thumbPos ? `object-position:${normalizeThumbPos(v.thumbPos)};` : '';
          const dateOnly = String(v.dateStr || '').split(' ')[0];
          const timePart = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(v) : '';
          const partners = typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : [];
          return `<div onclick="openSingleYoutubeModal('${uid}')" class="group mv-gallery-card rounded-2xl overflow-hidden bg-white border border-purple-100 cursor-pointer transition ${isExcl ? 'opacity-55' : ''}">
            <div class="relative aspect-video bg-slate-100 overflow-hidden">
              ${info.thumbUrl
                ? `<img src="${escapeHtml(info.thumbUrl)}" alt="${escapeHtml(cleanTitle)}" loading="lazy" referrerpolicy="no-referrer" style="${posStyle}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />`
                : `<div class="w-full h-full flex items-center justify-center text-[10px] font-bold text-slate-400">▶ YouTube</div>`}
              <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9.5px] font-bold text-white shadow-xs" style="background-color:${chCol};">${escapeHtml(ch)}</span>
              <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-slate-900/75 text-white font-mono text-[9.5px] font-bold">${escapeHtml(dateOnly)}</span>
              <span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 text-[9.5px] font-bold text-white shadow-xs" style="background-color:${kindCol};">${escapeHtml(dispKind)}</span>
            </div>
            <div>
              <div class="log-title-clamp font-bold text-xs text-slate-800 group-hover:text-purple-700" title="${escapeHtml(cleanTitle)}">${isExcl ? renderExcludedTitleHtml(cleanTitle, true, '除外済') : escapeHtml(cleanTitle)}</div>
              <div class="mt-0.5 text-[10px] text-slate-400 truncate">${escapeHtml([timePart, ch, dispKind, partners.length ? `共演: ${partners.join(', ')}` : ''].filter(Boolean).join(' · '))}</div>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
    return;
  }

  container.innerHTML = `<div class="sec-table-wrap">
    <div class="overflow-x-auto max-h-[72vh] custom-scroll">
      <table class="w-full text-[11px] text-left">
        <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
          <tr>
            <th class="py-2 px-2.5 w-24"></th>
            <th class="py-2 px-2.5 cursor-pointer hover:bg-purple-100" onclick="toggleSortOrder('youtube')">投稿日 ⇅</th>
            <th class="py-2 px-2.5">チャンネル</th>
            <th class="py-2 px-2.5">区分</th>
            <th class="py-2 px-2.5">タイトル</th>
            <th class="py-2 px-2.5">共演 / メモ</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${sorted.map(v => {
            const uid = escapeJsAttr(v._uid);
            const isExcl = !!v.isExcluded;
            const cleanTitle = cleanSingleLineField(v.title || '(無題)');
            const ch = normalizeYoutubeChannelName(v.channel);
            const dispKind = getYoutubeItemDisplayKind(v);
            const vidUrl = String(v.url || '').trim();
            const partners = typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : [];
            const titleInner = renderExcludedTitleHtml(cleanTitle, isExcl, '除外済');
            const memoParts = [
              partners.length ? renderCollabPartnerBadge(partners.join(', ')) : '',
              v.note ? `<span class="text-slate-500">${escapeHtml(v.note)}</span>` : ''
            ].filter(Boolean);
            return `<tr onclick="openSingleYoutubeModal('${uid}')" class="hover:bg-purple-50/40 cursor-pointer transition ${isExcl ? 'bg-slate-50/80 text-slate-400' : ''}">
              <td class="py-1.5 px-2.5 w-24 whitespace-nowrap">${renderVideoThumbHtml(vidUrl, cleanTitle, v.thumbUrl, v.thumbPos, v._uid)}</td>
              <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(v.dateStr)}</td>
              <td class="py-1.5 px-2.5 whitespace-nowrap">${renderColoredBadge(ch, getYoutubeChannelColor(ch))}</td>
              <td class="py-1.5 px-2.5 whitespace-nowrap">${renderColoredBadge(dispKind, getYoutubeKindColor(dispKind))}</td>
              <td class="py-1.5 px-2.5 log-title-cell">
                ${vidUrl
                  ? `<a href="${escapeHtml(vidUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline inline-block"><span class="log-title-clamp">${titleInner} <span class="text-[10px] text-purple-500">↗</span></span></a>`
                  : `<div class="log-title-clamp">${titleInner}</div>`}
              </td>
              <td class="py-1.5 px-2.5 text-slate-500">${memoParts.length ? `<div class="flex flex-wrap items-center gap-1.5">${memoParts.join('')}</div>` : '<span class="text-slate-300">-</span>'}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}
