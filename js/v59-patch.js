// =========================================================================
// v60 統合アップデートモジュール
// - 未出力バーのダークモード配色・コントラスト修正
// - カレンダー・一覧・ログの角丸ボックス枠／楕円カプセル枠を廃止し線区分へ統一
// - 棒グラフクリック時の詳細モーダルから入れ子ボックスを廃止
// - Result画像：Lightタイトル色緩和 ＋ 1回平均(何時間か)・1日平均・日換算を表示
// - ハイライトの色ごとのバーを「文字の下」へ配置
// - セットリスト候補サジェスト（表記ブレ防止）・曲順設定・選択年度未歌唱リスト
// =========================================================================
(function () {
  // -----------------------------------------------------------------------
  // 1. スタイル定義（ダークモード補正・角丸枠と楕円ピルの解消・フラット線区分）
  // -----------------------------------------------------------------------
  const oldStyle = document.getElementById('v59-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'v59-styles';
  styleEl.textContent = `
    /* ダークモード時の未定義だった淡色背景クラスをすべてカバー */
    html.dark .bg-purple-50\\/90,
    html.dark .bg-purple-50\\/50,
    html.dark .bg-purple-50\\/40,
    html.dark .bg-purple-100 { background-color: #261c42 !important; }
    html.dark .bg-slate-100 { background-color: #211c36 !important; }
    html.dark .bg-amber-100,
    html.dark .bg-amber-100\\/50 { background-color: #3b2a14 !important; color: #fde68a !important; }
    html.dark .bg-rose-100 { background-color: #3d1828 !important; }
    html.dark .bg-fuchsia-100,
    html.dark .bg-fuchsia-50\\/40 { background-color: #32183d !important; }

    /* 未出力（未反映）バー：ライト／ダーク両対応のフラット高コントラスト配色 */
    #pendingChangesBar {
      border-radius: 2px !important;
      border-top: 1px solid rgba(196, 181, 253, 0.7) !important;
      border-right: 1px solid rgba(196, 181, 253, 0.7) !important;
      border-bottom: 1px solid rgba(196, 181, 253, 0.7) !important;
      border-left: 3px solid #7c5cc4 !important;
      background-color: #efeaf9 !important;
    }
    #pendingChangesBar .text-slate-700,
    #pendingChangesBar .text-slate-800 {
      color: #1e1b2e !important;
    }
    #pendingChangesBar .bg-purple-700,
    #pendingChangesBar .bg-purple-700 span {
      color: #ffffff !important;
    }
    html.dark #pendingChangesBar {
      background-color: #211938 !important;
      border-top-color: #3f3166 !important;
      border-right-color: #3f3166 !important;
      border-bottom-color: #3f3166 !important;
      border-left-color: #a855f7 !important;
    }
    html.dark #pendingChangesBar .text-slate-700,
    html.dark #pendingChangesBar .text-slate-800 {
      color: #f8fafc !important;
    }
    html.dark #pendingChangesBar .bg-purple-700,
    html.dark #pendingChangesBar .bg-purple-700 span {
      color: #ffffff !important;
    }

    /* 表・カレンダーの外枠：4辺の丸い枠をなくし、上下の水平線のみで区分 */
    .sec-table-wrap {
      background-color: transparent !important;
      border-left: none !important;
      border-right: none !important;
      border-top: 1px solid rgba(196, 181, 253, 0.65) !important;
      border-bottom: 1px solid rgba(196, 181, 253, 0.65) !important;
      border-radius: 0 !important;
    }
    html.dark .sec-table-wrap {
      background-color: transparent !important;
      border-top-color: #2d254c !important;
      border-bottom-color: #2d254c !important;
    }
    .sec-table-wrap thead,
    .detail-modal-table thead {
      background-color: #ece9f6 !important;
      border-bottom: 1px solid rgba(196, 181, 253, 0.7) !important;
    }
    html.dark .sec-table-wrap thead,
    html.dark .detail-modal-table thead {
      background-color: #171329 !important;
      border-bottom: 1px solid #2d254c !important;
    }
    .sec-table-wrap th,
    .detail-modal-table th {
      border-radius: 0 !important;
    }

    /* セグメント切替・検索欄・ソートボタンの過度な丸みを抑えてシャープ(3px)に統一 */
    .seg-wrap,
    .seg-wrap-sm {
      border-radius: 3px !important;
    }
    .seg-wrap > button,
    .seg-btn-on,
    .seg-btn-off,
    .seg-wrap-sm > button,
    .seg-sm-on,
    .seg-sm-off {
      border-radius: 2px !important;
    }
    main input[type="text"],
    main select,
    #tab-calendar button,
    #tab-calendar input,
    #editModal input[type="text"],
    #editModal input[type="date"],
    #editModal input[type="time"],
    #editModal input[type="number"],
    #editModal input[type="url"],
    #editModal textarea,
    #editModal select {
      border-radius: 3px !important;
    }
    button[id^="sortBtn-"],
    #mvGalSortBtn,
    #stGalThumbOnlyBtn,
    #logTagFilterBtn,
    #logTimeFilterBtn {
      border-radius: 3px !important;
    }

    /* カレンダー内の予定チップ：4辺の丸枠をやめ、左端カラーライン＋フラット背景に統一 */
    .cal-item-chip,
    .cal-item-chip-thumb {
      border-radius: 2px !important;
      border-top: none !important;
      border-right: none !important;
      border-bottom: none !important;
      border-left-width: 2.5px !important;
      border-left-style: solid !important;
    }
    .cal-thumb-box {
      border-radius: 2px !important;
    }

    /* ギャラリーカード：外側の丸いカード枠を廃止し、サムネ(角3px)＋直下テキストへ整理 */
    .mv-gallery-card {
      background-color: transparent !important;
      border: none !important;
      border-radius: 0 !important;
      box-shadow: none !important;
    }
    .mv-gallery-card > div:first-child {
      border-radius: 3px !important;
    }
    .mv-gallery-card > div:first-child span {
      border-radius: 2px !important;
    }
    .mv-gallery-card > div:last-child {
      padding: 6px 2px 4px 2px !important;
    }

    /* モーダル外枠の過度な丸みを抑える */
    #detailModal > div,
    #wrappedModal > div,
    #editModal > div,
    #resetModal > div {
      border-radius: 6px !important;
    }

    /* セットリスト候補サジェストドロップダウン */
    .sl-suggest-dropdown {
      position: absolute;
      left: 0;
      right: 0;
      top: calc(100% + 2px);
      z-index: 70;
      max-height: 196px;
      overflow-y: auto;
      background-color: #ffffff;
      border: 1px solid #d8b4fe;
      border-radius: 4px;
      box-shadow: 0 10px 24px -6px rgba(15, 23, 42, 0.18);
    }
    html.dark .sl-suggest-dropdown {
      background-color: #1e1833;
      border-color: #4c3a75;
      box-shadow: 0 10px 24px -6px rgba(0, 0, 0, 0.65);
    }
    .sl-suggest-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
      padding: 6px 10px;
      font-size: 11.5px;
      text-align: left;
      cursor: pointer;
    }
    .sl-suggest-item:hover,
    .sl-suggest-item.is-active {
      background-color: #f3e8ff;
      color: #581c87;
    }
    html.dark .sl-suggest-item:hover,
    html.dark .sl-suggest-item.is-active {
      background-color: #322454;
      color: #f3e8ff;
    }
  `;
  document.head.appendChild(styleEl);

  // -----------------------------------------------------------------------
  // 2. カラー文字の視認性調整 ＆ 楕円枠なしの種別表示（renderColoredBadge）
  // -----------------------------------------------------------------------
  function getReadableTagTextColor(hex) {
    const m = String(hex || '#9333ea').trim().match(/^#?([0-9a-fA-F]{6})/);
    if (!m) return isDarkMode() ? '#d8b4fe' : '#6b21a8';
    const raw = m[1];
    let r = parseInt(raw.slice(0, 2), 16);
    let g = parseInt(raw.slice(2, 4), 16);
    let b = parseInt(raw.slice(4, 6), 16);
    if (isDarkMode()) {
      r = Math.round(r + (255 - r) * 0.38);
      g = Math.round(g + (255 - g) * 0.38);
      b = Math.round(b + (255 - b) * 0.38);
    } else {
      r = Math.round(r * 0.82);
      g = Math.round(g * 0.82);
      b = Math.round(b * 0.82);
    }
    return `rgb(${r}, ${g}, ${b})`;
  }

  window.renderColoredBadge = function (label, hexColor) {
    const dotCol = (!isDarkMode() && typeof softenColorForLightMode === 'function')
      ? softenColorForLightMode(hexColor || '#9333ea')
      : (hexColor || '#9333ea');
    const txtCol = getReadableTagTextColor(hexColor || '#9333ea');
    return `<span class="inline-flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap" style="color:${txtCol};"><span class="w-2 h-2 rounded-[1.5px] shrink-0" style="background-color:${dotCol};"></span><span>${escapeHtml(label)}</span></span>`;
  };

  // -----------------------------------------------------------------------
  // 3. 静的DOMの初期アップデート（ハイライト下線化・カレンダー・セトリ・Result）
  // -----------------------------------------------------------------------
  function upgradeStaticDom() {
    const titleEl = document.getElementById('reportTitle');
    if (titleEl) {
      titleEl.textContent = (typeof selectedYear !== 'undefined' && selectedYear === 'all')
        ? '全期間 Report'
        : `${(typeof selectedYear !== 'undefined' ? selectedYear : 2026)}年 Report`;
    }
    ['yearFilterSelect', 'wrappedOpenBtn', 'themeToggleBtn'].forEach(id => {
      const node = document.getElementById(id);
      if (node) {
        node.classList.remove('rounded-xl');
        node.classList.add('rounded-md');
      }
    });

    // ハイライト（#kpiSection）：色ごとのバーを見出しの上（border-t-2）から文字の下（border-b-2）へ配置
    const kpiSec = document.getElementById('kpiSection');
    if (kpiSec) {
      kpiSec.classList.add('pb-1');
      const borderPairs = [
        ['border-t-2', 'border-b-2'],
        ['pt-2.5', 'pb-2.5']
      ];
      Array.from(kpiSec.children).forEach(col => {
        borderPairs.forEach(([fromCls, toCls]) => {
          if (col.classList.contains(fromCls)) {
            col.classList.remove(fromCls);
            col.classList.add(toCls);
          }
        });
      });
      ['kpiShortBadge', 'kpiSongsBadge'].forEach(id => {
        const b = document.getElementById(id);
        if (b) {
          b.classList.remove('rounded-full', 'rounded-md');
          b.classList.add('rounded-[2px]');
        }
      });
    }

    // タブバー右端：「ハイライト」＆「操作ヒント」
    const kpiBtn = document.getElementById('kpiToggleBtn');
    if (kpiBtn) {
      kpiBtn.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-[11px] font-bold text-purple-700 bg-purple-50/70 hover:bg-purple-100 border border-purple-200/70 cursor-pointer';
    }
    const guideWrap = document.getElementById('guidePopoverWrap');
    if (guideWrap) {
      const gBtn = guideWrap.querySelector('button');
      if (gBtn) {
        gBtn.textContent = '操作ヒント';
        gBtn.setAttribute('aria-label', '操作ヒント');
        gBtn.className = 'inline-flex items-center px-2.5 py-1 rounded-[3px] text-[11px] font-bold text-slate-600 hover:text-purple-700 hover:bg-purple-50 border border-purple-200/50 cursor-pointer';
      }
    }

    // グラフ右上などの丸ピルバッジの丸みを抑える（プログレスバーは除外）
    document.querySelectorAll('main span.rounded-full').forEach(sp => {
      if (sp.classList.contains('h-full') || sp.classList.contains('w-full')) return;
      sp.classList.remove('rounded-full');
      sp.classList.add('rounded-[3px]');
    });

    // 未出力バー内のボタン角丸もシャープに整える
    const pendingBar = document.getElementById('pendingChangesBar');
    if (pendingBar) {
      pendingBar.querySelectorAll('button, span').forEach(el => {
        el.classList.remove('rounded-xl', 'rounded-lg', 'rounded-md');
        if (el.tagName === 'BUTTON' || el.classList.contains('bg-purple-700')) {
          el.classList.add('rounded-[3px]');
        }
      });
    }

    // カレンダー上部ツールバー：アイコン除去＆丸カプセル解消
    const calThumbBtn = document.getElementById('autoCalThumbToggleBtn');
    if (calThumbBtn) {
      const txtSpan = document.getElementById('autoCalThumbBtnText');
      const chevSpan = document.getElementById('autoCalThumbChevron');
      calThumbBtn.innerHTML = '';
      if (txtSpan) calThumbBtn.appendChild(txtSpan);
      if (chevSpan) calThumbBtn.appendChild(chevSpan);
      calThumbBtn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-xs font-bold text-purple-800 cursor-pointer whitespace-nowrap';
    }
    const calFilterBtn = document.getElementById('autoCalFilterToggleBtn');
    if (calFilterBtn) {
      const txtSpan = document.getElementById('autoCalFilterBtnText');
      const chevSpan = document.getElementById('autoCalFilterChevron');
      calFilterBtn.innerHTML = '';
      if (txtSpan) calFilterBtn.appendChild(txtSpan);
      if (chevSpan) calFilterBtn.appendChild(chevSpan);
      calFilterBtn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-xs font-bold text-purple-800 cursor-pointer whitespace-nowrap';
    }
    const calYearLbl = document.getElementById('autoCalYearLabel');
    if (calYearLbl && calYearLbl.parentElement) {
      calYearLbl.parentElement.className = 'inline-flex items-center gap-0.5 shrink-0';
    }
    const calMonthNav = document.getElementById('calMonthNavWrap');
    if (calMonthNav) {
      const isHidden = calMonthNav.classList.contains('hidden');
      calMonthNav.className = (isHidden ? 'hidden ' : '') + 'flex items-center gap-0.5 max-w-full min-w-0';
    }
    const calSearch = document.getElementById('autoCalSearchInput');
    if (calSearch) {
      calSearch.className = 'px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white text-[11px] focus:outline-none focus:ring-2 focus:ring-purple-300 w-36 sm:w-44';
      const topRow = calSearch.closest('.flex.flex-wrap.items-center.justify-between');
      if (topRow) topRow.classList.add('pb-2.5', 'sec-divider-b');
    }

    // セットリスト一覧：「未歌唱（過去曲）」モードボタン＆ソートメニュー
    const slAllBtn = document.getElementById('slModeBtn-all');
    if (slAllBtn && slAllBtn.parentElement && !document.getElementById('slModeBtn-unsung')) {
      const unsungBtn = document.createElement('button');
      unsungBtn.type = 'button';
      unsungBtn.id = 'slModeBtn-unsung';
      unsungBtn.className = 'seg-btn-off';
      unsungBtn.textContent = '未歌唱（過去曲）';
      unsungBtn.onclick = () => setSetlistMode('unsung');
      slAllBtn.parentElement.appendChild(unsungBtn);
    }
    const oldSlSortBtn = document.getElementById('sortBtn-setlist');
    if (oldSlSortBtn && !document.getElementById('setlistSortSelect')) {
      const sel = document.createElement('select');
      sel.id = 'setlistSortSelect';
      sel.onchange = () => onSetlistSortSelectChange(sel.value);
      sel.className = 'px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white text-[11px] font-bold text-purple-800 focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer';
      oldSlSortBtn.replaceWith(sel);
    }

    // Resultモーダルのテーマ切替ボタンを Light / Dark の2択に統一
    const royalBtn = document.getElementById('wrThemeBtn-royal');
    if (royalBtn && royalBtn.parentElement) {
      royalBtn.parentElement.innerHTML = `
        <button type="button" id="wrThemeBtn-light" onclick="setWrappedTheme('light')" class="seg-btn-on">Light</button>
        <button type="button" id="wrThemeBtn-dark" onclick="setWrappedTheme('dark')" class="seg-btn-off">Dark</button>
      `;
    }
  }

  // -----------------------------------------------------------------------
  // 4. 月別切替バー・イベント一覧の丸枠解消（下線タブ化）
  // -----------------------------------------------------------------------
  function buildFlatMonthPillsHtml(counts, totalCount, currentVal, fnName, compact = false) {
    const baseCls = compact ? 'text-[10.5px] px-1.5 py-1' : 'text-[11px] px-2 py-1';
    const activeCls = `${baseCls} font-bold text-purple-700 border-b-2 border-purple-600 cursor-pointer whitespace-nowrap`;
    const idleCls = `${baseCls} font-bold text-slate-600 hover:text-purple-700 border-b-2 border-transparent cursor-pointer whitespace-nowrap`;
    const emptyCls = `${baseCls} font-semibold text-slate-400 opacity-50 border-b-2 border-transparent cursor-pointer whitespace-nowrap`;

    let html = `<button type="button" onclick="${fnName}('all')" class="${currentVal === 'all' ? activeCls : idleCls}">全月 (${totalCount})</button>`;
    for (let m = 1; m <= 12; m++) {
      const cnt = counts[m] || 0;
      const isSel = String(currentVal) === String(m);
      const cls = isSel ? activeCls : (cnt > 0 ? idleCls : emptyCls);
      html += `<button type="button" onclick="${fnName}('${m}')" class="${cls}">${m}月</button>`;
    }
    return html;
  }

  window.renderVideoMonthPills = function (containerId, items, currentVal, fnName) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    const counts = {};
    (items || []).forEach(v => {
      if (v.month >= 1 && v.month <= 12) counts[v.month] = (counts[v.month] || 0) + 1;
    });
    wrap.innerHTML = buildFlatMonthPillsHtml(counts, (items || []).length, currentVal, fnName, true);
  };

  window.renderStreamLogMonthPills = function (yearStreams) {
    const wrap = document.getElementById('streamLogMonthPills');
    if (!wrap) return;
    const counts = {};
    (yearStreams || []).forEach(s => {
      if (s.month >= 1 && s.month <= 12) counts[s.month] = (counts[s.month] || 0) + 1;
    });
    wrap.innerHTML = buildFlatMonthPillsHtml(counts, (yearStreams || []).length, streamLogMonthFilter, 'setStreamLogMonthFilter', false);
  };

  window.renderSetlistLogMonthPills = function (sessions) {
    const wrap = document.getElementById('setlistLogMonthPills');
    if (!wrap) return;
    const counts = {};
    (sessions || []).forEach(s => {
      if (s.month >= 1 && s.month <= 12) counts[s.month] = (counts[s.month] || 0) + 1;
    });
    wrap.innerHTML = buildFlatMonthPillsHtml(counts, (sessions || []).length, setlistLogMonthFilter, 'setSetlistLogMonthFilter', false);
  };

  // イベントタブ上部内訳・一覧フィルター・Setlistボタンの楕円枠もすべてフラット化
  const origRenderEventSection = window.renderEventSection;
  if (typeof origRenderEventSection === 'function') {
    window.renderEventSection = function () {
      origRenderEventSection.apply(this, arguments);
      const badgesEl = document.getElementById('evTypeSummaryBadges');
      if (badgesEl) {
        const events = filterBySelectedYear(appData.events);
        const typeMap = {};
        events.forEach(e => { const k = e.type || 'その他'; typeMap[k] = (typeMap[k] || 0) + 1; });
        const entries = Object.entries(typeMap).sort((a, b) => b[1] - a[1]);
        badgesEl.innerHTML = entries.length
          ? entries.map(([tp, cnt]) => {
              const safeJs = escapeHtml(tp).replace(/'/g, "\\'");
              return `<button type="button" onclick="openEventTypeModal('${safeJs}')" class="inline-flex items-center gap-1.5 px-1.5 py-0.5 hover:underline cursor-pointer">${renderColoredBadge(tp, getEventTypeColor(tp))}<span class="text-xs font-bold font-mono text-slate-700">${cnt}回</span></button>`;
            }).join('<span class="text-slate-300">/</span>')
          : '<span class="text-xs text-slate-400">データなし</span>';
      }
    };
  }

  window.renderEventLogTypePills = function (yearEvents) {
    const wrap = document.getElementById('eventLogTypePills');
    if (!wrap) return;
    const counts = {};
    (yearEvents || []).forEach(e => {
      const tp = e.type || 'その他';
      counts[tp] = (counts[tp] || 0) + 1;
    });
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (eventLogTypeFilter !== 'all' && !counts[eventLogTypeFilter]) eventLogTypeFilter = 'all';

    const allActive = eventLogTypeFilter === 'all';
    let html = `<button type="button" onclick="setEventLogTypeFilter('all')" class="px-2 py-1 text-[11px] font-bold border-b-2 ${allActive ? 'text-purple-700 border-purple-600' : 'text-slate-600 border-transparent hover:text-purple-700'} cursor-pointer">すべて (${(yearEvents || []).length})</button>`;
    entries.forEach(([tp, cnt]) => {
      const active = eventLogTypeFilter === tp;
      const c = getEventTypeColor(tp);
      const safeTp = escapeHtml(tp).replace(/'/g, "\\'");
      const bdr = active ? `border-bottom:2px solid ${c};` : 'border-bottom:2px solid transparent; opacity:0.75;';
      html += `<button type="button" onclick="setEventLogTypeFilter('${safeTp}')" class="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold hover:opacity-100 cursor-pointer" style="${bdr}">${renderColoredBadge(tp, c)}<span class="font-mono text-slate-500">(${cnt})</span></button>`;
    });
    wrap.innerHTML = html;
  };

  window.renderEventTable = function () {
    const yearEvents = filterBySelectedYear(appData.events);
    renderEventLogTypePills(yearEvents);
    const q = (document.getElementById('eventSearchInput')?.value || '').trim().toLowerCase();
    const events = yearEvents
      .filter(e => eventLogTypeFilter === 'all' || (e.type || 'その他') === eventLogTypeFilter)
      .filter(e => !q || `${e.title} ${e.type} ${e.dateStr}`.toLowerCase().includes(q))
      .sort((a, b) => sortOrders.event === 'desc' ? b.sortKey.localeCompare(a.sortKey) : a.sortKey.localeCompare(b.sortKey));
    const tbody = document.getElementById('eventTableBody');
    if (!tbody) return;
    if (!events.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-slate-400">該当するイベントデータがありません</td></tr>';
      return;
    }
    tbody.innerHTML = events.map(e => {
      const ch = e.channel || classifyEventChannel(e.title, e.type);
      const linkedSongs = getEventLinkedSetlistByDate(e.dateStr, e);
      const safeDate = escapeHtml(e.dateStr).replace(/'/g, "\\'");
      const safeTitle = escapeHtml(e.title).replace(/'/g, "\\'");
      const setlistCellHtml = linkedSongs.length
        ? `<button type="button" onclick="openEventSetlistModal('${safeDate}', '${safeTitle}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[11px] font-bold text-pink-600 bg-pink-50/80 hover:bg-purple-100 cursor-pointer whitespace-nowrap">Setlist (${linkedSongs.length}) ›</button>`
        : `<span class="text-[10px] text-slate-300">-</span>`;
      const cleanT = String(e.title || '').replace(/\r?\n+/g, ' ').trim();
      return `<tr onclick="openSingleEventModal('${e._uid}')" class="hover:bg-purple-50/40 cursor-pointer">
        <td class="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(e.dateStr)}</td>
        <td class="py-2 px-3 font-bold text-slate-800 log-title-cell"><div class="log-title-clamp" title="${escapeHtml(cleanT)}">${escapeHtml(cleanT)}</div></td>
        <td class="py-2 px-3">${renderColoredBadge(e.type || 'その他', getEventTypeColor(e.type))}</td>
        <td class="py-2 px-3 whitespace-nowrap" onclick="event.stopPropagation()">${setlistCellHtml}</td>
        <td class="py-2 px-3 text-[11px] text-slate-400 whitespace-nowrap">${escapeHtml(ch)}</td>
      </tr>`;
    }).join('');
  };

  // -----------------------------------------------------------------------
  // 5. 「●●年 Report」タイトル連動 ＆ ハイライト開閉ボタンスタイル
  // -----------------------------------------------------------------------
  window.renderAll = function () {
    const titleEl = document.getElementById('reportTitle');
    if (titleEl) {
      titleEl.textContent = selectedYear === 'all' ? '全期間 Report' : `${selectedYear}年 Report`;
    }
    const sb = document.getElementById('sampleDataNotice');
    if (sb) sb.classList.toggle('hidden', !(appData && appData.isSample));
    renderTopKPIs();
    renderActiveTab();
  };

  window.toggleKpiSection = function () {
    isKpiVisible = !isKpiVisible;
    const sec = document.getElementById('kpiSection');
    const chev = document.getElementById('kpiToggleChevron');
    const btn = document.getElementById('kpiToggleBtn');
    if (sec) sec.classList.toggle('hidden', !isKpiVisible);
    if (chev) chev.textContent = isKpiVisible ? '▲' : '▼';
    if (btn) {
      btn.className = isKpiVisible
        ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-[11px] font-bold text-purple-700 bg-purple-50/70 hover:bg-purple-100 border border-purple-200/70 cursor-pointer'
        : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-[11px] font-bold text-slate-500 hover:text-purple-700 hover:bg-purple-50 border border-purple-200/40 cursor-pointer';
    }
  };

  // -----------------------------------------------------------------------
  // 6. カレンダー：フィルターアイコン除去・角丸解消・フラットチップ化
  // -----------------------------------------------------------------------
  window.renderAutoCalThumbFilters = function () {
    const rawItems = getAutoCalYearRawItems(autoCalYear);

    const srcWrap = document.getElementById('autoCalThumbSourceFilters');
    if (srcWrap) {
      srcWrap.innerHTML = AUTO_CAL_SOURCES.map(src => {
        const thumbCnt = rawItems.filter(it => !it.isExcluded && it.source === src.key && getAutoCalItemThumbUrl(it) !== '').length;
        const hidden = autoCalThumbHiddenSources.has(src.key);
        const style = !hidden
          ? `background-color:${src.color}; color:#ffffff; border:1px solid ${src.color};`
          : `background-color:transparent; color:${getReadableTagTextColor(src.color)}; border:1px solid ${src.color}55; opacity:0.55;`;
        return `<button type="button" onclick="autoCalToggleThumbSource('${src.key}')" class="px-2.5 py-0.5 rounded-[3px] text-[11px] font-bold cursor-pointer" style="${style}">${escapeHtml(src.label)} (${thumbCnt})</button>`;
      }).join('');
    }

    const tagWrap = document.getElementById('autoCalThumbStreamTagFilters');
    if (tagWrap) {
      const tagCounts = {};
      const tagThumbCounts = {};
      rawItems.filter(it => it.source === 'stream').forEach(it => {
        const hasThumb = !it.isExcluded && getAutoCalItemThumbUrl(it) !== '';
        (it.tags || []).forEach(t => {
          tagCounts[t] = (tagCounts[t] || 0) + 1;
          if (hasThumb) tagThumbCounts[t] = (tagThumbCounts[t] || 0) + 1;
        });
      });
      const tagEntries = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
      tagWrap.innerHTML = tagEntries.length
        ? tagEntries.map(([tag]) => {
            const hidden = autoCalThumbHiddenSources.has('stream') || autoCalThumbHiddenStreamTags.has(normalizeCalTagKey(tag));
            const c = getStreamCatColor(tag);
            const tCnt = tagThumbCounts[tag] || 0;
            const style = !hidden
              ? `background-color:${c}; color:#ffffff; border:1px solid ${c};`
              : `background-color:transparent; color:${getReadableTagTextColor(c)}; border:1px solid ${c}55; opacity:0.55;`;
            const safeTag = escapeHtml(tag).replace(/'/g, "\\'");
            return `<button type="button" onclick="autoCalToggleThumbStreamTag('${safeTag}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${style}">${escapeHtml(tag)} (${tCnt})</button>`;
          }).join('')
        : '<span class="text-[10px] text-slate-400">配信データなし</span>';
    }

    const btnText = document.getElementById('autoCalThumbBtnText');
    const toggleBtn = document.getElementById('autoCalThumbToggleBtn');
    if (btnText) {
      const allSrcOff = AUTO_CAL_SOURCES.every(s => autoCalThumbHiddenSources.has(s.key));
      const hiddenTotal = autoCalThumbHiddenSources.size + autoCalThumbHiddenStreamTags.size;
      const isDefaultState =
        autoCalThumbHiddenSources.size === 0 &&
        autoCalThumbHiddenStreamTags.size === AUTO_CAL_DEFAULT_THUMB_HIDDEN_TAGS.length &&
        AUTO_CAL_DEFAULT_THUMB_HIDDEN_TAGS.every(k => autoCalThumbHiddenStreamTags.has(k));
      if (allSrcOff) btnText.textContent = 'サムネ (OFF)';
      else if (hiddenTotal === 0) btnText.textContent = 'サムネ (全ON)';
      else if (isDefaultState) btnText.textContent = 'サムネ (初期設定)';
      else if (autoCalThumbHiddenSources.size === 1 && autoCalThumbHiddenSources.has('stream') && autoCalThumbHiddenStreamTags.size === 0) {
        btnText.textContent = 'サムネ (動画・イベント)';
      } else {
        btnText.textContent = `サムネ (${hiddenTotal}件OFF)`;
      }
      if (toggleBtn) {
        toggleBtn.className = allSrcOff
          ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-xs font-bold text-slate-500 cursor-pointer whitespace-nowrap'
          : 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-purple-50/70 hover:bg-purple-100 text-xs font-bold text-purple-800 cursor-pointer whitespace-nowrap';
      }
    }
  };

  window.renderAutoCalFilters = function () {
    const rawItems = getAutoCalYearRawItems(autoCalYear);

    const srcWrap = document.getElementById('autoCalSourceFilters');
    if (srcWrap) {
      srcWrap.innerHTML = AUTO_CAL_SOURCES.map(src => {
        const cnt = rawItems.filter(it => it.source === src.key).length;
        const hidden = autoCalHiddenSources.has(src.key);
        const style = !hidden
          ? `background-color:${src.color}; color:#ffffff; border:1px solid ${src.color};`
          : `background-color:transparent; color:${getReadableTagTextColor(src.color)}; border:1px solid ${src.color}55; opacity:0.55;`;
        return `<button type="button" onclick="autoCalToggleSource('${src.key}')" class="px-2.5 py-0.5 rounded-[3px] text-[11px] font-bold cursor-pointer" style="${style}">${escapeHtml(src.label)} (${cnt})</button>`;
      }).join('');
    }

    const tagWrap = document.getElementById('autoCalStreamTagFilters');
    if (tagWrap) {
      const tagCounts = {};
      rawItems.filter(it => it.source === 'stream').forEach(it => {
        (it.tags || []).forEach(t => { tagCounts[t] = (tagCounts[t] || 0) + 1; });
      });
      const tagEntries = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
      tagWrap.innerHTML = tagEntries.length
        ? tagEntries.map(([tag, cnt]) => {
            const hidden = autoCalHiddenStreamTags.has(tag);
            const c = getStreamCatColor(tag);
            const style = !hidden
              ? `background-color:${c}; color:#ffffff; border:1px solid ${c};`
              : `background-color:transparent; color:${getReadableTagTextColor(c)}; border:1px solid ${c}55; opacity:0.55;`;
            const safeTag = escapeHtml(tag).replace(/'/g, "\\'");
            return `<button type="button" onclick="autoCalToggleStreamTag('${safeTag}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer" style="${style}">${escapeHtml(tag)} (${cnt})</button>`;
          }).join('')
        : '<span class="text-[10px] text-slate-400">配信データなし</span>';
    }

    const filterBtnText = document.getElementById('autoCalFilterBtnText');
    if (filterBtnText) {
      const hiddenCount = autoCalHiddenSources.size + autoCalHiddenStreamTags.size;
      filterBtnText.textContent = hiddenCount > 0 ? `フィルター (${hiddenCount}件OFF)` : 'フィルター';
    }
  };

  window.renderAutoCalendarSection = function () {
    autoCalFetchHolidays(autoCalYear);
    const yearLabel = document.getElementById('autoCalYearLabel');
    if (yearLabel) yearLabel.textContent = `${autoCalYear}年`;

    const monthNavWrap = document.getElementById('calMonthNavWrap');
    if (monthNavWrap) monthNavWrap.classList.toggle('hidden', autoCalViewMode !== 'month');

    const monthPillsEl = document.getElementById('autoCalMonthPills');
    if (monthPillsEl) {
      monthPillsEl.innerHTML = Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        const active = m === autoCalMonth;
        const cls = active
          ? 'px-2 py-0.5 text-[11px] font-bold text-purple-700 border-b-2 border-purple-600 cursor-pointer whitespace-nowrap'
          : 'px-2 py-0.5 text-[11px] font-bold text-slate-600 hover:text-purple-700 border-b-2 border-transparent cursor-pointer whitespace-nowrap';
        return `<button type="button" onclick="autoCalSelectMonth(${m})" class="${cls}">${m}月</button>`;
      }).join('');
    }

    renderAutoCalThumbFilters();
    renderAutoCalFilters();
    renderAutoCalBody();
  };

  window.openAutoCalDayModal = function (dateKey) {
    const items = (window._autoCalItemsByDate && window._autoCalItemsByDate[dateKey]) || [];
    const [y, m, d] = dateKey.split('-').map(Number);
    const dows = ['日', '月', '火', '水', '木', '金', '土'];
    const dowStr = dows[new Date(y, m - 1, d).getDay()];
    const holName = autoCalHolidays[dateKey];
    const titleStr = `${y}年${m}月${d}日 (${dowStr})${holName ? ` · ${holName}` : ''}`;

    const html = items.length
      ? `<div class="divide-y divide-slate-100">
          ${items.map(it => {
            const isExcl = !!it.isExcluded;
            let thumbHtml = '';
            if (!isExcl) {
              if ((it.source === 'stream' || it.source === 'event') && it.raw && String(it.raw.thumb || '').trim()) {
                thumbHtml = renderStreamThumbHtml(it.raw.thumb, it.title, it.raw.thumbPos);
              } else if ((it.source === 'full' || it.source === 'short') && it.raw && (String(it.raw.url || '').trim() || String(it.raw.thumbUrl || '').trim())) {
                thumbHtml = renderVideoThumbHtml(it.raw.url, it.title, it.raw.thumbUrl, it.raw.thumbPos);
              }
            }
            const cleanTitle = String(it.title || '').replace(/\r?\n+/g, ' ').trim();
            return `<div class="py-2.5 px-1 flex items-center gap-2.5 ${isExcl ? 'opacity-65' : ''}">
              ${thumbHtml}
              <div class="min-w-0 flex-1">
                <div class="flex items-start gap-1.5">
                  <span class="text-sm shrink-0">${it.emoji}</span>
                  <div class="detail-title-clamp font-bold text-slate-800" title="${escapeHtml(cleanTitle)}">${renderExcludedTitleHtml(cleanTitle, isExcl, '回数除外')}</div>
                </div>
                <div class="mt-1 flex flex-wrap items-center gap-2">
                  ${renderColoredBadge(it.sub, it.color)}
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>`
      : '<div class="py-8 text-center text-slate-400">この日の活動データはありません</div>';

    openDetailModal(titleStr, `${items.length}件`, html);
  };

  // -----------------------------------------------------------------------
  // 7. 棒グラフクリック時などの詳細モーダル：入れ子ボックスと楕円枠を全廃
  // -----------------------------------------------------------------------
  window.renderDetailModalSortBtnHtml = function (sortOrder) {
    const label = sortOrder === 'asc' ? '日付：昇順 ↑' : '日付：降順 ↓';
    return `<button type="button" onclick="toggleDetailModalSortOrder()" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 cursor-pointer whitespace-nowrap shrink-0">${label}</button>`;
  };

  window.renderGroupedDetailModalSections = function (groups, renderTableFn, getBadgeTextFn, sortOrder = 'desc', focusLabel = '') {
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
        <div class="sec-table-wrap">
          ${renderTableFn(g.items)}
        </div>
      </div>`;
    }).join('');

    return {
      html: `${toolbarHtml}<div class="space-y-6">${sectionsHtml}</div>`,
      focusIdx
    };
  };

  window.showOffDaysModal = function () {
    const cache = window._streamSummaryCache;
    if (!cache) return;
    const offDays = cache.offDays || [];
    const dows = ['日', '月', '火', '水', '木', '金', '土'];
    const modeLbl = streamStreakMode === 'cross' ? '日またぎ含む' : '開始日基準';

    const byMonth = {};
    offDays.forEach(dk => {
      const [y, m, d] = dk.split('-').map(Number);
      const ymKey = `${y}年${m}月`;
      if (!byMonth[ymKey]) byMonth[ymKey] = [];
      byMonth[ymKey].push({ y, m, d, dk });
    });

    const html = offDays.length
      ? `<div class="pb-2.5 mb-1 sec-divider-b text-[11px] text-slate-400">集計対象期間：${escapeHtml(cache.rangeStart.replace(/-/g, '/'))} 〜 ${escapeHtml(cache.rangeEnd.replace(/-/g, '/'))}（${modeLbl}）</div>
         <div class="divide-y divide-slate-100">
          ${Object.entries(byMonth).map(([ymLabel, days]) => `
            <div class="py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-4">
              <div class="sm:w-32 shrink-0 flex items-baseline justify-between sm:justify-start gap-2">
                <span class="text-xs font-bold text-purple-700">${escapeHtml(ymLabel)}</span>
                <span class="text-[11px] font-mono font-bold text-slate-400">${days.length}日</span>
              </div>
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1 flex-1 font-mono text-xs">
                ${days.map(({ y, m, d }) => {
                  const dow = new Date(y, m - 1, d).getDay();
                  const dowCls = dow === 0 ? 'text-rose-500' : (dow === 6 ? 'text-sky-500' : 'text-slate-400');
                  return `<span class="inline-flex items-baseline gap-0.5 whitespace-nowrap"><span class="font-bold text-slate-700">${m}/${String(d).padStart(2, '0')}</span><span class="text-[10px] font-bold ${dowCls}">(${dows[dow]})</span></span>`;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>`
      : '<div class="py-8 text-center text-slate-400">配信していなかった日はありません</div>';

    openDetailModal(`配信していなかった日一覧（${modeLbl}）`, `${offDays.length}日`, html);
  };

  // -----------------------------------------------------------------------
  // 8. 曲順ソートヘルパー ＆ Setlist関連モーダル
  // -----------------------------------------------------------------------
  function hasValidTrackOrder(r) {
    return r && typeof r.trackOrder === 'number' && Number.isFinite(r.trackOrder) && r.trackOrder > 0;
  }

  function compareTrackOrderOnly(a, b) {
    const aHas = hasValidTrackOrder(a);
    const bHas = hasValidTrackOrder(b);
    if (aHas && bHas) return a.trackOrder - b.trackOrder;
    if (aHas) return -1;
    if (bHas) return 1;
    return 0;
  }

  function sortSessionSetlistRows(rows) {
    const arr = (rows || []).slice();
    if (!arr.some(hasValidTrackOrder)) return arr;
    return arr.sort(compareTrackOrderOnly);
  }

  function compareSetlistRowsByDateAndOrder(a, b, sortOrder = 'desc') {
    const skA = String((a && a.sortKey) || '');
    const skB = String((b && b.sortKey) || '');
    const cmp = sortOrder === 'asc' ? skA.localeCompare(skB) : skB.localeCompare(skA);
    if (cmp !== 0) return cmp;
    const stCmp = String((a && a.streamTitle) || '').localeCompare(String((b && b.streamTitle) || ''), 'ja');
    if (stCmp !== 0) return stCmp;
    return compareTrackOrderOnly(a, b);
  }

  window.openEventSetlistModal = function (dateStr, eventTitle) {
    const songs = getEventLinkedSetlistByDate(dateStr);
    const grouped = {};
    songs.forEach(r => {
      const stTitle = (r.streamTitle || eventTitle || 'Setlist').trim();
      if (!grouped[stTitle]) grouped[stTitle] = [];
      grouped[stTitle].push(r);
    });

    const sections = Object.entries(grouped).sort((a, b) => a[0].localeCompare(b[0], 'ja', { numeric: true }));
    const html = sections.length
      ? `<div class="space-y-5">
          ${sections.map(([stTitle, rawRows]) => {
            const rows = sortSessionSetlistRows(rawRows);
            return `<div>
              <div class="flex items-center justify-between gap-2 pb-1.5 mb-1 sec-divider-b">
                <span class="text-xs font-bold text-purple-700 truncate">${escapeHtml(stTitle)}</span>
                <span class="text-[11px] font-mono font-bold text-slate-400 shrink-0">${rows.length}曲</span>
              </div>
              <div class="divide-y divide-slate-100">
                ${rows.map(r => `
                  <div class="flex items-center justify-between gap-3 py-1.5 px-1 text-xs hover:bg-purple-50/40">
                    <div class="flex items-baseline gap-2 min-w-0 flex-1">
                      ${hasValidTrackOrder(r) ? `<span class="w-6 shrink-0 font-mono text-[11px] font-bold text-purple-600 text-right">#${r.trackOrder}</span>` : ''}
                      <span class="font-bold text-slate-800 detail-title-clamp min-w-0 flex-1">${escapeHtml(String(r.title || '').replace(/\r?\n+/g, ' '))}</span>
                    </div>
                    ${renderColoredBadge(normalizeSetlistType(r.type), getSetlistTypeColor(r.type))}
                  </div>
                `).join('')}
              </div>
            </div>`;
          }).join('')}
        </div>`
      : '<div class="py-8 text-center text-slate-400">該当するSetlistデータがありません</div>';

    openDetailModal(`${dateStr} ${eventTitle} Setlist`, `${songs.length}曲`, html);
  };

  const origRenderCurrentDetailModal = window.renderCurrentDetailModal;
  window.renderCurrentDetailModal = function (skipAutoScroll = false) {
    if (!detailModalState) return;

    if (detailModalState.opts && detailModalState.opts.groupByMonth && (detailModalState.kind === 'video' || detailModalState.kind === 'event')) {
      const { list, sortOrder } = detailModalState;
      const sorted = (list || []).slice().sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, sortOrder));
      const ymMap = {};
      sorted.forEach(item => {
        const k = `${item.year}年${item.month}月`;
        if (!ymMap[k]) ymMap[k] = [];
        ymMap[k].push(item);
      });
      const groups = Object.entries(ymMap).map(([label, items]) => ({ label, color: '#7c5cc4', items }));
      const cloneOpts = { ...detailModalState.opts, groupByMonth: false, groups };
      const savedOpts = detailModalState.opts;
      detailModalState.opts = cloneOpts;
      const res = origRenderCurrentDetailModal.call(this, skipAutoScroll);
      detailModalState.opts = savedOpts;
      return res;
    }

    if (detailModalState.kind !== 'setlist') {
      return origRenderCurrentDetailModal.apply(this, arguments);
    }

    const { title, list, opts, sortOrder } = detailModalState;
    const dateArrow = sortOrder === 'asc' ? ' ↑' : ' ↓';
    const focusLabel = (opts && opts.focusLabel) ? String(opts.focusLabel) : '';
    const sorted = (list || []).slice().sort((a, b) => compareSetlistRowsByDateAndOrder(a, b, sortOrder));

    const renderRowsTable = (items) => {
      const rows = (items || []).slice().sort((a, b) => compareSetlistRowsByDateAndOrder(a, b, sortOrder));
      const showOrderCol = rows.some(hasValidTrackOrder);
      return `<div class="overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="text-purple-950 whitespace-nowrap">
            <tr>
              <th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleDetailModalSortOrder()">日付${dateArrow}</th>
              ${showOrderCol ? '<th class="py-1.5 px-2 text-center w-12">曲順</th>' : ''}
              <th class="py-1.5 px-2">曲名</th>
              <th class="py-1.5 px-2">種別</th>
              <th class="py-1.5 px-2">配信 / LIVE</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(r => {
              const excluded = isSetlistRowExcluded(r);
              const cleanSong = normalizeOneLineText(r.title);
              const cleanStream = normalizeOneLineText(r.streamTitle);
              const ordTxt = hasValidTrackOrder(r) ? `#${r.trackOrder}` : '-';
              return `<tr class="hover:bg-purple-50/40 ${excluded ? 'bg-slate-50/80 text-slate-400' : ''}">
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(r.dateStr)}</td>
                ${showOrderCol ? `<td class="py-1.5 px-2 font-mono text-center text-[11px] font-bold ${hasValidTrackOrder(r) ? 'text-purple-700' : 'text-slate-300'}">${ordTxt}</td>` : ''}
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
    let focusIdxToScroll = -1;
    if (!sorted.length) {
      html = '<div class="py-8 text-center text-slate-400">該当するセットリストデータがありません</div>';
    } else if (opts && Array.isArray(opts.groups) && opts.groups.length) {
      const grouped = renderGroupedDetailModalSections(opts.groups, renderRowsTable, g => `${g.items.length}曲`, sortOrder, focusLabel);
      html = grouped.html || (renderFlatDetailSortToolbar(sortOrder) + `<div class="sec-table-wrap">${renderRowsTable(sorted)}</div>`);
      focusIdxToScroll = grouped.focusIdx;
    } else {
      const backBtnHtml = (opts && opts.backToUniqueModal)
        ? `<div class="mb-2"><button type="button" onclick="renderUniqueSongsDetailModal()" class="text-xs font-bold text-purple-700 hover:underline cursor-pointer">← 曲一覧に戻る</button></div>`
        : '';
      html = backBtnHtml + (sorted.length > 1 ? renderFlatDetailSortToolbar(sortOrder) : '') + `<div class="sec-table-wrap">${renderRowsTable(sorted)}</div>`;
    }
    const activeGroupCnt = (opts && Array.isArray(opts.groups)) ? opts.groups.filter(g => g && g.items && g.items.length > 0).length : 0;
    openDetailModal(title, `${sorted.length}曲${activeGroupCnt > 0 ? `（${activeGroupCnt}区分）` : ''}`, html);

    if (!skipAutoScroll) {
      const bodyEl = document.getElementById('detailModalBody');
      if (bodyEl) bodyEl.scrollTop = 0;
      if (focusIdxToScroll >= 0) {
        requestAnimationFrame(() => requestAnimationFrame(() => scrollToDetailModalGroup(focusIdxToScroll, true)));
      }
    }
  };

  window.showUniqueSongsDetailModal = function (title, list) {
    uniqueSongsModalState = { title, list: list || [], sortMode: 'count_desc' };
    renderUniqueSongsDetailModal();
  };

  window.setUniqueSongsModalSort = function (mode) {
    uniqueSongsModalState.sortMode = mode;
    renderUniqueSongsDetailModal();
  };

  window.toggleUniqueSongsModalDateSort = function () {
    const next = uniqueSongsModalState.sortMode === 'date_desc' ? 'date_asc' : 'date_desc';
    setUniqueSongsModalSort(next);
  };

  window.toggleUniqueSongsModalCountSort = function () {
    const next = uniqueSongsModalState.sortMode === 'count_desc' ? 'count_asc' : 'count_desc';
    setUniqueSongsModalSort(next);
  };

  window.openUniqueModalSongHistory = function (songTitle) {
    const rows = (window._uniqueModalMap && window._uniqueModalMap[songTitle]) || [];
    showSetlistDetailModal(`「${songTitle}」歌唱履歴`, rows, { backToUniqueModal: true });
  };

  window.renderUniqueSongsDetailModal = function () {
    const { title, list } = uniqueSongsModalState;
    const sortMode = uniqueSongsModalState.sortMode === 'count' ? 'count_desc' : (uniqueSongsModalState.sortMode || 'count_desc');
    const map = {};
    (list || []).forEach(r => {
      const k = String(r.title || '').trim();
      if (!k) return;
      if (!map[k]) map[k] = [];
      map[k].push(r);
    });
    window._uniqueModalMap = map;

    const entries = Object.entries(map).map(([songTitle, rows]) => {
      const latest = rows.slice().sort((a, b) => b.sortKey.localeCompare(a.sortKey))[0];
      return { songTitle, rows, latest };
    });

    entries.sort((a, b) => {
      if (sortMode === 'count_asc') {
        return a.rows.length - b.rows.length || b.latest.sortKey.localeCompare(a.latest.sortKey) || a.songTitle.localeCompare(b.songTitle, 'ja');
      }
      if (sortMode === 'date_desc') {
        return b.latest.sortKey.localeCompare(a.latest.sortKey) || b.rows.length - a.rows.length || a.songTitle.localeCompare(b.songTitle, 'ja');
      }
      if (sortMode === 'date_asc') {
        return a.latest.sortKey.localeCompare(b.latest.sortKey) || b.rows.length - a.rows.length || a.songTitle.localeCompare(b.songTitle, 'ja');
      }
      return b.rows.length - a.rows.length || b.latest.sortKey.localeCompare(a.latest.sortKey) || a.songTitle.localeCompare(b.songTitle, 'ja');
    });

    const dateArrow = sortMode === 'date_desc' ? ' ↓' : (sortMode === 'date_asc' ? ' ↑' : ' ⇅');
    const countArrow = sortMode === 'count_desc' ? ' ↓' : (sortMode === 'count_asc' ? ' ↑' : ' ⇅');

    const toolbarHtml = entries.length
      ? `<div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span class="text-[11px] text-slate-400">行をクリックすると歌唱履歴を表示します</span>
          <div class="seg-wrap-sm">
            <button type="button" onclick="setUniqueSongsModalSort('count_desc')" class="${sortMode === 'count_desc' ? 'seg-sm-on' : 'seg-sm-off'}">回数：多い順</button>
            <button type="button" onclick="setUniqueSongsModalSort('count_asc')" class="${sortMode === 'count_asc' ? 'seg-sm-on' : 'seg-sm-off'}">回数：少ない順</button>
            <button type="button" onclick="setUniqueSongsModalSort('date_desc')" class="${sortMode === 'date_desc' ? 'seg-sm-on' : 'seg-sm-off'}">最終歌唱日：新しい順</button>
            <button type="button" onclick="setUniqueSongsModalSort('date_asc')" class="${sortMode === 'date_asc' ? 'seg-sm-on' : 'seg-sm-off'}">最終歌唱日：古い順</button>
          </div>
        </div>`
      : '';

    const html = entries.length
      ? `${toolbarHtml}<div class="sec-table-wrap overflow-x-auto custom-scroll">
          <table class="detail-modal-table w-full text-left">
            <thead class="text-purple-950 sticky top-0 z-10 whitespace-nowrap">
              <tr>
                <th class="py-1.5 px-2">曲名</th>
                <th class="py-1.5 px-2 text-center cursor-pointer hover:bg-purple-100 select-none" onclick="toggleUniqueSongsModalCountSort()">回数${countArrow}</th>
                <th class="py-1.5 px-2">種別内訳</th>
                <th class="py-1.5 px-2 text-right cursor-pointer hover:bg-purple-100 select-none" onclick="toggleUniqueSongsModalDateSort()">最終歌唱日${dateArrow}</th>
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
                  .map(([tp, cnt]) => `${renderColoredBadge(tp, getSetlistTypeColor(tp))}<span class="text-[10px] font-mono text-slate-500 ml-0.5">${cnt}</span>`)
                  .join('<span class="mx-1.5 text-slate-300">/</span>');
                const safeJs = escapeHtml(songTitle).replace(/'/g, "\\'");
                return `<tr onclick="openUniqueModalSongHistory('${safeJs}')" class="hover:bg-purple-50/50 cursor-pointer">
                  <td class="py-1.5 px-2 detail-title-cell font-bold text-slate-800"><div class="detail-title-clamp">${escapeHtml(normalizeOneLineText(songTitle))}</div></td>
                  <td class="py-1.5 px-2 text-center font-mono font-bold text-purple-700 whitespace-nowrap">×${rows.length}</td>
                  <td class="py-1.5 px-2 whitespace-nowrap"><div class="flex items-center flex-nowrap">${badgesHtml}</div></td>
                  <td class="py-1.5 px-2 font-mono text-right text-slate-500 whitespace-nowrap">${escapeHtml(latest.dateStr)}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`
      : '<div class="py-8 text-center text-slate-400">該当する曲がありません</div>';
    openDetailModal(title, `${entries.length}曲（延べ ${list.length}回）`, html);
  };

  // -----------------------------------------------------------------------
  // 9. セットリストタブ：未歌唱（過去曲）＆フラット一覧（浮きカード枠なし）
  // -----------------------------------------------------------------------
  let setlistSortCriterion = 'year_count_desc';

  function syncSetlistSortSelectOptions() {
    const sel = document.getElementById('setlistSortSelect');
    if (!sel) return;
    const isAllYear = selectedYear === 'all';
    let opts = [];
    if (setlistDisplayMode === 'all') {
      opts = [
        { val: 'date_desc', label: '歌唱日：新しい順' },
        { val: 'date_asc',  label: '歌唱日：古い順' }
      ];
    } else if (setlistDisplayMode === 'unsung') {
      opts = [
        { val: 'total_count_desc', label: '今までの回数：多い順' },
        { val: 'total_count_asc',  label: '今までの回数：少ない順' },
        { val: 'last_date_desc',   label: '最終歌唱日：新しい順' },
        { val: 'last_date_asc',    label: '最終歌唱日：古い順' }
      ];
    } else {
      opts = [
        ...(isAllYear ? [] : [{ val: 'year_count_desc', label: `${selectedYear}年の回数：多い順` }]),
        { val: 'total_count_desc', label: '今までの回数：多い順' },
        { val: 'total_count_asc',  label: '今までの回数：少ない順' },
        { val: 'last_date_desc',   label: '最終歌唱日：新しい順' },
        { val: 'last_date_asc',    label: '最終歌唱日：古い順' }
      ];
    }
    if (!opts.some(o => o.val === setlistSortCriterion)) {
      setlistSortCriterion = opts[0].val;
    }
    sel.innerHTML = opts.map(o => `<option value="${o.val}">${escapeHtml(o.label)}</option>`).join('');
    sel.value = setlistSortCriterion;
  }

  window.onSetlistSortSelectChange = function (val) {
    setlistSortCriterion = val;
    if (val === 'date_asc') sortOrders.setlist = 'asc';
    if (val === 'date_desc') sortOrders.setlist = 'desc';
    filterSetlistDisplay();
  };

  window.setSetlistMode = function (mode) {
    setlistDisplayMode = mode;
    ['unique', 'all', 'unsung'].forEach(m => {
      const btn = document.getElementById(`slModeBtn-${m}`);
      if (btn) btn.className = m === mode ? 'seg-btn-on' : 'seg-btn-off';
    });
    syncSetlistSortSelectOptions();
    filterSetlistDisplay();
  };

  window.renderSetlistTypeFilterBar = function (setlists) {
    const bar = document.getElementById('setlistTypeFilterBar');
    if (!bar) return;
    const pool = (appData.setlist || []).filter(r => !isSetlistRowExcluded(r) && matchesSetlistScope(r, setlistAnalyticsScope));
    const counts = {};
    (selectedYear === 'all' ? pool : setlists).forEach(r => {
      const tp = normalizeSetlistType(r.type);
      counts[tp] = (counts[tp] || 0) + 1;
    });
    pool.forEach(r => {
      const tp = normalizeSetlistType(r.type);
      if (!(tp in counts)) counts[tp] = 0;
    });
    const types = Object.keys(counts);
    if (selectedSetlistTypes.size === 0) types.forEach(t => selectedSetlistTypes.add(t));

    bar.innerHTML = types.map(tp => {
      const active = selectedSetlistTypes.has(tp);
      const c = getSetlistTypeColor(tp);
      const bdr = active ? `border-bottom:2px solid ${c};` : 'border-bottom:2px solid transparent; opacity:0.5;';
      return `<button type="button" onclick="toggleSetlistTypeFilter('${escapeHtml(tp).replace(/'/g, "\\'")}')" class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold cursor-pointer hover:opacity-100" style="${bdr}">${renderColoredBadge(tp, c)}<span class="font-mono text-slate-500">(${counts[tp]})</span></button>`;
    }).join('');
  };

  window.renderSetlistSummaryAndTop10 = function () {
    const meta = getSetlistScopeMeta(setlistAnalyticsScope);
    const allValidScoped = (appData.setlist || []).filter(r => !isSetlistRowExcluded(r) && matchesSetlistScope(r, setlistAnalyticsScope));
    const scoped = filterBySelectedYear(allValidScoped);

    const unsungBtn = document.getElementById('slModeBtn-unsung');
    if (unsungBtn) {
      unsungBtn.textContent = selectedYear === 'all' ? '未歌唱（過去曲）' : `${selectedYear}年未歌唱`;
    }

    const sumHeading = document.getElementById('setlistSummaryHeading');
    if (sumHeading) sumHeading.textContent = `レパートリー＆初披露（${meta.short}）`;
    const topHeading = document.getElementById('topSungHeading');
    if (topHeading) topHeading.textContent = `最多歌唱曲 TOP10（${meta.short}）`;

    const songMap = {};
    const sessMap = {};
    scoped.forEach(r => {
      const key = String(r.title || '').trim();
      if (!key) return;
      if (!songMap[key]) songMap[key] = [];
      songMap[key].push(r);
      const sk = `${r.dateStr}_${r.streamTitle}_${normalizeSetlistType(r.type)}`;
      if (!sessMap[sk]) sessMap[sk] = { dateStr: r.dateStr, streamTitle: r.streamTitle, type: normalizeSetlistType(r.type), songs: [] };
      sessMap[sk].songs.push(r);
    });

    const uniqueSongs = Object.keys(songMap);
    const totalSongs = scoped.length;
    const stapleSongs = uniqueSongs.filter(k => songMap[k].length >= 2);
    const rareSongs = uniqueSongs.filter(k => songMap[k].length === 1);
    const staplePct = uniqueSongs.length ? Math.round((stapleSongs.length / uniqueSongs.length) * 100) : 0;
    const rarePct = uniqueSongs.length ? 100 - staplePct : 0;

    let debutSongs = [];
    let debutLabel = '初披露';
    let unsungRowsFlat = [];
    let unsungSongCnt = 0;

    if (selectedYear !== 'all') {
      const y = Number(selectedYear);
      debutLabel = `${y}年初披露`;
      const pastRows = allValidScoped.filter(r => r.year < y);
      const pastMap = {};
      pastRows.forEach(r => {
        const k = String(r.title || '').trim();
        if (!k) return;
        if (!pastMap[k]) pastMap[k] = [];
        pastMap[k].push(r);
      });
      const pastSongSet = new Set(Object.keys(pastMap));
      debutSongs = uniqueSongs.filter(k => !pastSongSet.has(k));

      const sungThisYearSet = new Set(uniqueSongs);
      const unsungTitles = Object.keys(pastMap).filter(k => !sungThisYearSet.has(k));
      unsungSongCnt = unsungTitles.length;
      unsungRowsFlat = unsungTitles.flatMap(k => pastMap[k]);
    } else {
      debutLabel = 'レア曲(1回)';
      debutSongs = rareSongs;
    }
    const debutPct = uniqueSongs.length ? ((debutSongs.length / uniqueSongs.length) * 100).toFixed(1) : '0.0';

    const avgByType = {};
    Object.values(sessMap).forEach(s => {
      if (!avgByType[s.type]) avgByType[s.type] = { sess: 0, songs: 0 };
      avgByType[s.type].sess += 1;
      avgByType[s.type].songs += s.songs.length;
    });
    const avgBadgesHtml = Object.entries(avgByType).map(([tp, v]) => {
      const avg = (v.songs / Math.max(1, v.sess)).toFixed(1);
      return `<span class="inline-flex items-center gap-1">${renderColoredBadge(tp, getSetlistTypeColor(tp))}<span class="font-mono font-bold text-slate-600">${avg}曲</span></span>`;
    }).join('<span class="text-slate-300 mx-1">/</span>');

    const maxSess = Object.values(sessMap).sort((a, b) => b.songs.length - a.songs.length)[0] || null;
    if (maxSess) maxSess.songs = sortSessionSetlistRows(maxSess.songs);

    window._slSummaryCache = {
      allScoped: scoped,
      debutRows: debutSongs.flatMap(k => songMap[k]),
      unsungRows: unsungRowsFlat,
      stapleRows: stapleSongs.flatMap(k => songMap[k]),
      rareRows: rareSongs.flatMap(k => songMap[k]),
      maxSess
    };

    const wrap = document.getElementById('setlistSummaryCardWrap');
    if (wrap) {
      if (!totalSongs && !unsungSongCnt) {
        wrap.innerHTML = `<div class="py-10 text-center text-xs text-slate-400">${escapeHtml(meta.label)} のデータがありません</div>`;
      } else {
        const topGridCols = selectedYear !== 'all' ? 'grid-cols-3' : 'grid-cols-2';
        const unsungColHtml = selectedYear !== 'all'
          ? `<div onclick="showUniqueSongsDetailModal('${escapeHtml(String(selectedYear))}年未歌唱の過去曲（${escapeHtml(meta.short)}）', window._slSummaryCache.unsungRows)" class="pl-3 hover:opacity-80 cursor-pointer" title="過去に歌唱履歴があり、${escapeHtml(String(selectedYear))}年にまだ1回も歌っていない曲">
              <div class="text-[11px] font-bold text-amber-600">${escapeHtml(String(selectedYear))}年未歌唱</div>
              <div class="mt-1 flex items-baseline justify-between gap-1">
                <div><span class="text-2xl font-bold text-slate-900">${unsungSongCnt}</span><span class="text-xs font-bold text-slate-500 ml-0.5">曲</span></div>
                <span class="text-[10px] font-bold text-amber-600">一覧 ›</span>
              </div>
            </div>`
          : '';

        wrap.innerHTML = `
          <div class="grid ${topGridCols} divide-x divide-purple-200/50 pb-3 sec-divider-b">
            <div onclick="showUniqueSongsDetailModal('${escapeHtml(meta.label)} レパートリー一覧', window._slSummaryCache.allScoped)" class="pr-3 hover:opacity-80 cursor-pointer">
              <div class="text-[11px] font-bold text-purple-700">レパートリー数</div>
              <div class="mt-1 flex items-baseline justify-between gap-1">
                <div><span class="text-2xl font-bold text-slate-900">${uniqueSongs.length}</span><span class="text-xs font-bold text-slate-500 ml-0.5">曲</span></div>
                <span class="text-[10px] font-semibold text-slate-400">延べ${totalSongs}曲</span>
              </div>
            </div>
            <div onclick="showUniqueSongsDetailModal('${escapeHtml(debutLabel)} 一覧', window._slSummaryCache.debutRows)" class="${selectedYear !== 'all' ? 'px-3' : 'pl-3'} hover:opacity-80 cursor-pointer">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-bold text-emerald-700 truncate">${escapeHtml(debutLabel)}</span>
                <span class="text-[10px] font-mono font-bold text-emerald-700">${debutPct}%</span>
              </div>
              <div class="mt-1 flex items-baseline justify-between gap-1">
                <div><span class="text-2xl font-bold text-slate-900">${debutSongs.length}</span><span class="text-xs font-bold text-slate-500 ml-0.5">曲</span></div>
                <span class="text-[10px] font-bold text-emerald-700">一覧 ›</span>
              </div>
            </div>
            ${unsungColHtml}
          </div>

          <div class="py-3 sec-divider-b">
            <div class="flex items-center justify-between text-[11px] font-bold mb-1.5">
              <button type="button" onclick="showUniqueSongsDetailModal('定番曲(2回〜) 一覧', window._slSummaryCache.stapleRows)" class="text-purple-700 hover:underline cursor-pointer">定番曲(2回〜) ${stapleSongs.length}曲 (${staplePct}%)</button>
              <button type="button" onclick="showUniqueSongsDetailModal('レア曲(1回) 一覧', window._slSummaryCache.rareRows)" class="text-pink-600 hover:underline cursor-pointer">レア曲(1回) ${rareSongs.length}曲 (${rarePct}%)</button>
            </div>
            <div class="w-full h-2 rounded-full bg-pink-500 overflow-hidden flex">
              <div style="width:${staplePct}%;" class="bg-purple-600 h-full"></div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 text-[11px] py-1">
            <span class="font-bold text-slate-500">1回平均：</span>
            ${avgBadgesHtml || '<span class="text-slate-400">-</span>'}
          </div>

          ${maxSess ? `
            <div onclick="showSetlistDetailModal('最多回：${escapeHtml(maxSess.streamTitle)}', window._slSummaryCache.maxSess.songs)" class="pt-2.5 sec-divider-t flex items-center justify-between gap-2 hover:opacity-80 cursor-pointer">
              <div class="flex items-center gap-2 min-w-0 text-xs">
                <span class="shrink-0 font-bold text-purple-700">最多回</span>
                <span class="truncate font-bold text-slate-800">${escapeHtml(maxSess.streamTitle)}</span>
              </div>
              <span class="shrink-0 text-xs font-bold text-purple-700">${maxSess.songs.length}曲 ›</span>
            </div>
          ` : ''}
        `;
      }
    }

    const sortedSongs = Object.entries(songMap).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'ja'));
    const topList = [];
    let rank = 1;
    for (let i = 0; i < sortedSongs.length; i++) {
      if (i > 0 && sortedSongs[i][1].length < sortedSongs[i - 1][1].length) rank = i + 1;
      if (rank > 10) break;
      topList.push({ rank, title: sortedSongs[i][0], rows: sortedSongs[i][1] });
    }
    window._slTop10Map = songMap;

    const topWrap = document.getElementById('topSungTableWrap');
    if (topWrap) {
      if (!topList.length) {
        topWrap.innerHTML = `<div class="py-10 text-center text-xs text-slate-400">ランキングデータがありません</div>`;
      } else {
        const maxCnt = topList[0].rows.length;
        topWrap.innerHTML = `<div class="space-y-1">${topList.map(item => {
          const pct = Math.max(8, Math.round((item.rows.length / maxCnt) * 100));
          let rankBadgeStyle = 'background-color:#f3e8ff; color:#7e22ce;';
          if (item.rank === 1) rankBadgeStyle = 'background-color:#eab308; color:#ffffff;';
          else if (item.rank === 2) rankBadgeStyle = 'background-color:#94a3b8; color:#ffffff;';
          else if (item.rank === 3) rankBadgeStyle = 'background-color:#b45309; color:#ffffff;';
          return `<button type="button" onclick="openSongHistoryModal('${escapeHtml(item.title).replace(/'/g, "\\'")}')" class="w-full flex items-center gap-2 px-2 py-1.5 rounded-[3px] hover:bg-purple-50 text-left cursor-pointer">
            <span class="w-5 h-5 rounded-[3px] inline-flex items-center justify-center text-[11px] font-bold shrink-0" style="${rankBadgeStyle}">${item.rank}</span>
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span class="font-bold text-slate-800 truncate">${escapeHtml(item.title)}</span>
                <span class="font-bold text-purple-700 shrink-0">${item.rows.length}回</span>
              </div>
              <div class="w-full h-1.5 bg-purple-100/70 rounded-full mt-0.5 overflow-hidden">
                <div style="width:${pct}%; background-color:${meta.color};" class="h-full rounded-full"></div>
              </div>
            </div>
          </button>`;
        }).join('')}</div>`;
      }
    }
  };

  window.filterSetlistDisplay = function () {
    syncSetlistSortSelectOptions();
    const q = (document.getElementById('setlistSearchInput')?.value || '').trim().toLowerCase();
    const grid = document.getElementById('setlistCardsGrid');
    const badge = document.getElementById('setlistCountBadge');
    if (!grid) return;

    grid.className = 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-0 sec-divider-t max-h-80 overflow-y-auto custom-scroll pr-1';

    const allScopedByType = (appData.setlist || [])
      .filter(r => matchesSetlistScope(r, setlistAnalyticsScope))
      .filter(r => selectedSetlistTypes.size === 0 || selectedSetlistTypes.has(normalizeSetlistType(r.type)));

    const allValidScopedByType = allScopedByType.filter(r => !isSetlistRowExcluded(r));

    const allTimeMap = {};
    allValidScopedByType.forEach(r => {
      const k = String(r.title || '').trim();
      if (!k) return;
      if (!allTimeMap[k]) allTimeMap[k] = [];
      allTimeMap[k].push(r);
    });

    const sortSongEntries = (entries) => {
      return entries.sort((a, b) => {
        if (setlistSortCriterion === 'year_count_desc') {
          return b.rows.length - a.rows.length
            || b.totalRows.length - a.totalRows.length
            || b.latest.sortKey.localeCompare(a.latest.sortKey)
            || a.title.localeCompare(b.title, 'ja');
        }
        if (setlistSortCriterion === 'total_count_desc') {
          return b.totalRows.length - a.totalRows.length
            || b.latest.sortKey.localeCompare(a.latest.sortKey)
            || a.title.localeCompare(b.title, 'ja');
        }
        if (setlistSortCriterion === 'total_count_asc') {
          return a.totalRows.length - b.totalRows.length
            || b.latest.sortKey.localeCompare(a.latest.sortKey)
            || a.title.localeCompare(b.title, 'ja');
        }
        if (setlistSortCriterion === 'last_date_desc') {
          return b.latest.sortKey.localeCompare(a.latest.sortKey)
            || b.totalRows.length - a.totalRows.length
            || a.title.localeCompare(b.title, 'ja');
        }
        if (setlistSortCriterion === 'last_date_asc') {
          return a.latest.sortKey.localeCompare(b.latest.sortKey)
            || b.totalRows.length - a.totalRows.length
            || a.title.localeCompare(b.title, 'ja');
        }
        return b.rows.length - a.rows.length || a.title.localeCompare(b.title, 'ja');
      });
    };

    const buildTypeSummaryInline = (rows) => {
      const typeCounts = {};
      rows.forEach(r => {
        const tp = normalizeSetlistType(r.type);
        typeCounts[tp] = (typeCounts[tp] || 0) + 1;
      });
      return Object.entries(typeCounts)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
        .map(([tp, cnt]) => `${renderColoredBadge(tp, getSetlistTypeColor(tp))}<span class="text-[10px] font-mono text-slate-400 ml-0.5">${cnt}</span>`)
        .join('<span class="mx-1 text-slate-300">·</span>');
    };

    if (setlistDisplayMode === 'unsung') {
      if (selectedYear === 'all') {
        if (badge) badge.textContent = '0曲';
        grid.innerHTML = '<div class="col-span-full py-8 text-center text-xs text-slate-400">右上の年度選択で特定の年（2026年など）を選ぶと、過去に歌った曲のうちその年に未歌唱の曲を表示します</div>';
        return;
      }
      const y = Number(selectedYear);
      const sungInYear = new Set(
        allValidScopedByType.filter(r => r.year === y).map(r => String(r.title || '').trim())
      );
      const pastMap = {};
      allValidScopedByType.filter(r => r.year < y).forEach(r => {
        const k = String(r.title || '').trim();
        if (!k || sungInYear.has(k)) return;
        if (!pastMap[k]) pastMap[k] = [];
        pastMap[k].push(r);
      });

      const entries = Object.entries(pastMap)
        .filter(([title, rows]) => !q || `${title} ${rows.map(x => x.streamTitle).join(' ')}`.toLowerCase().includes(q))
        .map(([title, pastRows]) => {
          const latest = pastRows.slice().sort((a, b) => b.sortKey.localeCompare(a.sortKey))[0];
          return { title, rows: pastRows, totalRows: pastRows, latest };
        });

      sortSongEntries(entries);
      if (badge) badge.textContent = `未歌唱 ${entries.length}曲`;
      window._slUniqueMap = pastMap;

      grid.innerHTML = entries.length ? entries.map(({ title, totalRows, latest }) => {
        const safeTitleJs = escapeHtml(title).replace(/'/g, "\\'");
        return `<div onclick="showSetlistDetailModal('「${safeTitleJs}」過去歌唱履歴', window._slUniqueMap['${safeTitleJs}'])" class="py-2 px-1 sec-divider-b hover:bg-purple-50/40 cursor-pointer flex flex-col justify-between gap-1">
          <div class="flex items-baseline justify-between gap-2">
            <span class="text-xs font-bold text-slate-800 truncate" title="${escapeHtml(title)}">${escapeHtml(title)}</span>
            <span class="text-[11px] font-mono font-bold text-amber-600 shrink-0">通算×${totalRows.length}</span>
          </div>
          <div class="flex items-center justify-between gap-2 text-[10px]">
            <div class="flex items-center flex-wrap">${buildTypeSummaryInline(totalRows)}</div>
            <span class="font-mono text-slate-400 shrink-0">${escapeHtml(latest.dateStr)}</span>
          </div>
        </div>`;
      }).join('') : `<div class="col-span-full py-8 text-center text-xs text-slate-400">${y}年に未歌唱の過去曲はありません</div>`;
      return;
    }

    const filteredYearAll = filterBySelectedYear(allScopedByType)
      .filter(r => !q || `${r.title} ${r.streamTitle} ${r.type}`.toLowerCase().includes(q));
    const filteredValid = filteredYearAll.filter(r => !isSetlistRowExcluded(r));

    if (setlistDisplayMode === 'unique') {
      const map = {};
      filteredValid.forEach(r => {
        const k = String(r.title || '').trim();
        if (!k) return;
        if (!map[k]) map[k] = [];
        map[k].push(r);
      });
      const entries = Object.entries(map).map(([title, rows]) => {
        const totalRows = allTimeMap[title] || rows;
        const latestPool = (setlistSortCriterion.startsWith('total_') || setlistSortCriterion.startsWith('last_'))
          ? totalRows
          : rows;
        const latest = latestPool.slice().sort((a, b) => b.sortKey.localeCompare(a.sortKey))[0];
        return { title, rows, totalRows, latest };
      });

      sortSongEntries(entries);
      if (badge) badge.textContent = `${entries.length}曲 (延べ${filteredValid.length}曲)`;
      window._slUniqueMap = allTimeMap;

      grid.innerHTML = entries.length ? entries.map(({ title, rows, totalRows, latest }) => {
        const safeTitleJs = escapeHtml(title).replace(/'/g, "\\'");
        const showTotalSub = selectedYear !== 'all' && totalRows.length !== rows.length;
        return `<div onclick="showSetlistDetailModal('「${safeTitleJs}」歌唱履歴', window._slUniqueMap['${safeTitleJs}'])" class="py-2 px-1 sec-divider-b hover:bg-purple-50/40 cursor-pointer flex flex-col justify-between gap-1">
          <div class="flex items-baseline justify-between gap-2">
            <span class="text-xs font-bold text-slate-800 truncate" title="${escapeHtml(title)}">${escapeHtml(title)}</span>
            <span class="text-[11px] font-mono font-bold text-purple-700 shrink-0">×${rows.length}${showTotalSub ? `<span class="text-[10px] text-slate-400 font-normal ml-1">(通算${totalRows.length})</span>` : ''}</span>
          </div>
          <div class="flex items-center justify-between gap-2 text-[10px]">
            <div class="flex items-center flex-wrap">${buildTypeSummaryInline(rows)}</div>
            <span class="font-mono text-slate-400 shrink-0">${escapeHtml(latest.dateStr)}</span>
          </div>
        </div>`;
      }).join('') : '<div class="col-span-full py-8 text-center text-xs text-slate-400">該当する曲がありません</div>';
      return;
    }

    const orderDir = setlistSortCriterion === 'date_asc' ? 'asc' : 'desc';
    const sorted = filteredYearAll.slice().sort((a, b) => compareSetlistRowsByDateAndOrder(a, b, orderDir));
    if (badge) badge.textContent = `${filteredValid.length}曲`;
    grid.innerHTML = sorted.length ? sorted.map(r => {
      const excluded = isSetlistRowExcluded(r);
      return `<div class="py-2 px-1 sec-divider-b flex flex-col justify-between gap-1 ${excluded ? 'opacity-60' : ''}">
        <div class="flex items-baseline justify-between gap-1.5">
          <span class="text-xs truncate">${renderExcludedTitleHtml(r.title, excluded, '回数除外')}</span>
          ${hasValidTrackOrder(r) ? `<span class="font-mono text-[10px] font-bold text-purple-600 shrink-0">#${r.trackOrder}</span>` : ''}
        </div>
        <div class="flex items-center justify-between gap-2 text-[10px]">
          ${renderColoredBadge(normalizeSetlistType(r.type), getSetlistTypeColor(r.type))}
          <span class="font-mono text-slate-400 shrink-0">${escapeHtml(r.dateStr)}</span>
        </div>
        <div class="text-[10px] text-slate-500 truncate">${escapeHtml(r.streamTitle)}</div>
      </div>`;
    }).join('') : '<div class="col-span-full py-8 text-center text-xs text-slate-400">該当する曲がありません</div>';
  };

  window.openSetlistLogSessionModal = function (sessKey) {
    const sess = window._setlistLogSessionMap && window._setlistLogSessionMap[sessKey];
    if (!sess) return;
    showSetlistDetailModal(`${sess.dateStr} ${sess.streamTitle}`, sortSessionSetlistRows(sess.songs));
  };

  // -----------------------------------------------------------------------
  // 10. Result 画像出力：Lightモードのタイトル緩和・下線ハイライト・配信時間換算フル表示
  // -----------------------------------------------------------------------
  const FLAT_RESULT_THEMES = {
    light: {
      isDark: false,
      pageBg: '#f5f4f8',
      headerTitle: '#3f3356',
      headerSub: '#8c7da6',
      divider: 'rgba(196, 181, 253, 0.78)',
      gridLine: '#e6e3f0',
      ink1: '#1e1b2e',
      ink2: '#475569',
      ink3: '#64748b',
      badgeBg: '#ede9fe',
      badgeText: '#6b21a8',
      shortBadgeBg: '#fae8ff',
      shortBadgeText: '#a21caf',
      songBadgeBg: '#fef3c7',
      songBadgeText: '#b45309',
      avgLine: '#d97706',
      kpiColors: ['#7c5cc4', '#6366f1', '#c026d3', '#db2777', '#e11d48']
    },
    dark: {
      isDark: true,
      pageBg: '#0e0c18',
      headerTitle: '#f1f5f9',
      headerSub: '#7c89a3',
      divider: '#2d254c',
      gridLine: '#241e3a',
      ink1: '#f8fafc',
      ink2: '#cbd5e1',
      ink3: '#94a3b8',
      badgeBg: '#261c42',
      badgeText: '#d8b4fe',
      shortBadgeBg: '#32183d',
      shortBadgeText: '#f0abfc',
      songBadgeBg: '#332512',
      songBadgeText: '#fcd34d',
      avgLine: '#fbbf24',
      kpiColors: ['#a855f7', '#818cf8', '#e879f9', '#f472b6', '#fb7185']
    }
  };

  window.openWrappedModal = function () {
    const modal = document.getElementById('wrappedModal');
    if (!modal) return;
    wrappedTheme = isDarkMode() ? 'dark' : 'light';
    const sel = document.getElementById('wrappedYearSelect');
    const years = getAvailableYears();
    if (sel) {
      sel.innerHTML = years.map(y => `<option value="${y}">${y}年</option>`).join('') +
        `<option value="all">全期間</option>`;
      wrappedYearValue = (selectedYear === 'all' || years.includes(Number(selectedYear)))
        ? String(selectedYear)
        : String(years[0]);
      sel.value = wrappedYearValue;
    } else {
      wrappedYearValue = String(selectedYear);
    }
    const mSel = document.getElementById('wrappedEndMonthSelect');
    if (mSel) {
      mSel.value = String(wrappedEndMonth || 12);
      mSel.classList.toggle('hidden', wrappedYearValue === 'all');
    }
    updateWrappedControlButtons();
    modal.classList.remove('hidden');
    renderWrappedCanvas();
  };

  window.setWrappedTheme = function (theme) {
    wrappedTheme = theme === 'dark' ? 'dark' : 'light';
    updateWrappedControlButtons();
    renderWrappedCanvas();
  };

  window.updateWrappedControlButtons = function () {
    const bL = document.getElementById('wrLayoutBtn-landscape');
    const bP = document.getElementById('wrLayoutBtn-portrait');
    if (bL) bL.className = wrappedLayout === 'landscape' ? 'seg-btn-on' : 'seg-btn-off';
    if (bP) bP.className = wrappedLayout === 'portrait' ? 'seg-btn-on' : 'seg-btn-off';

    const curTheme = wrappedTheme === 'dark' ? 'dark' : 'light';
    const bLight = document.getElementById('wrThemeBtn-light');
    const bDark = document.getElementById('wrThemeBtn-dark');
    if (bLight) bLight.className = curTheme === 'light' ? 'seg-btn-on' : 'seg-btn-off';
    if (bDark) bDark.className = curTheme === 'dark' ? 'seg-btn-on' : 'seg-btn-off';

    const bAvg = document.getElementById('wrAvgToggleBtn');
    if (bAvg) {
      bAvg.className = wrappedShowAvgLine
        ? 'px-2.5 py-1 rounded-[3px] text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-300 cursor-pointer whitespace-nowrap'
        : 'px-2.5 py-1 rounded-[3px] text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200 cursor-pointer whitespace-nowrap';
      bAvg.textContent = wrappedShowAvgLine ? '平均線：ON' : '平均線：OFF';
    }
  };

  function drawResultKpiBlock(ctx, kx, ky, colW, k, th, compact) {
    const fontFam = '"Inter", "Noto Sans JP", sans-serif';

    ctx.fillStyle = k.color;
    ctx.font = `700 ${compact ? 12.5 : 13.5}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(k.label, kx, ky);

    if (k.badge) {
      ctx.font = `700 ${compact ? 10 : 11}px ${fontFam}`;
      const bw = ctx.measureText(k.badge).width + 10;
      const bh = compact ? 17 : 19;
      const bx = kx + colW - bw;
      fillStrokeCard(ctx, bx, ky - 1, bw, bh, 3, k.badgeBg, null, 0);
      ctx.fillStyle = k.badgeFg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(k.badge, bx + bw / 2, ky - 1 + bh / 2 + 0.5);
    }

    const numY = ky + (compact ? 20 : 22);
    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${compact ? 30 : 35}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(k.val, kx, numY);
    const vw = ctx.measureText(k.val).width;

    ctx.fillStyle = th.ink2;
    ctx.font = `700 ${compact ? 12 : 13.5}px ${fontFam}`;
    ctx.fillText(k.unit, kx + vw + 5, numY + (compact ? 14 : 17));

    const sub1Y = numY + (compact ? 37 : 44);
    ctx.fillStyle = th.ink2;
    ctx.font = `600 ${compact ? 11 : 11.8}px ${fontFam}`;
    ctx.fillText(fitCanvasText(ctx, k.sub1 || '', colW), kx, sub1Y);

    const sub2Y = sub1Y + (compact ? 16 : 18);
    if (k.sub2) {
      ctx.fillStyle = th.ink3;
      ctx.font = `600 ${compact ? 10.5 : 11.5}px ${fontFam}`;
      ctx.fillText(fitCanvasText(ctx, k.sub2, colW), kx, sub2Y);
    }

    const barY = sub2Y + (compact ? 18 : 21);
    ctx.fillStyle = k.color;
    ctx.fillRect(kx, barY, colW, 2.5);
    return barY + 2.5;
  }

  function drawFlatSectionChart(ctx, x, y, w, h, cfg, th, compact) {
    const fontFam = '"Inter", "Noto Sans JP", sans-serif';

    ctx.fillStyle = th.ink1;
    ctx.font = `700 ${compact ? 15.5 : 17.5}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(cfg.title, x, y);

    if (cfg.badgeText) {
      ctx.font = `700 ${compact ? 11 : 12}px ${fontFam}`;
      const bw = ctx.measureText(cfg.badgeText).width + 14;
      const bh = compact ? 21 : 23;
      const bx = x + w - bw;
      fillStrokeCard(ctx, bx, y - 1, bw, bh, 3, th.badgeBg, null, 0);
      ctx.fillStyle = th.badgeText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.badgeText, bx + bw / 2, y - 1 + bh / 2 + 0.5);
    }

    const legY = y + (compact ? 26 : 30);
    const stackSeries = (cfg.series || []).map(s => ({
      ...s,
      drawColor: (!th.isDark && typeof softenColorForLightMode === 'function') ? softenColorForLightMode(s.color) : s.color
    }));
    const legendList = (cfg.legendSeries || cfg.series || []).map(s => ({
      ...s,
      drawColor: (!th.isDark && typeof softenColorForLightMode === 'function') ? softenColorForLightMode(s.color) : s.color
    }));

    if (legendList.length > 0) {
      let lx = x;
      const maxLx = x + w;
      ctx.font = `600 ${compact ? 10.5 : 11.5}px ${fontFam}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (let i = 0; i < legendList.length; i++) {
        const s = legendList[i];
        const valLbl = cfg.fixed1 ? `${Math.round(s.total)}h` : String(s.total);
        const txt = `${s.label} (${valLbl})`;
        const need = 11 + ctx.measureText(txt).width + 11;
        if (lx + need > maxLx && i > 0) break;
        fillStrokeCard(ctx, lx, legY + 2, 7.5, 7.5, 1.5, s.drawColor, null, 0);
        ctx.fillStyle = th.ink2;
        ctx.fillText(txt, lx + 11, legY);
        lx += need;
      }
    }

    const activeEndM = Math.max(1, Math.min(12, cfg.activeEndMonth || 12));
    const plotX = x + 2;
    const plotY = y + (compact ? 54 : 62);
    const plotW = w - 4;
    const plotH = h - (compact ? 78 : 88);

    const totals = (cfg.monthlyTotals || Array(12).fill(0)).map((v, idx) => idx < activeEndM ? v : 0);
    const maxValData = Math.max(0, ...totals);
    const maxNeeded = Math.max(
      cfg.minYMax || 4,
      maxValData * 1.16,
      (wrappedShowAvgLine && cfg.avgVal > 0) ? cfg.avgVal * 1.25 : 0
    );
    const yMax = cfg.fixed1 ? Math.ceil(maxNeeded / 10) * 10 : Math.max(4, Math.ceil(maxNeeded));

    ctx.strokeStyle = th.gridLine;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const gy = Math.round(plotY + plotH - (plotH * i) / 3) + 0.5;
      ctx.beginPath();
      ctx.moveTo(plotX, gy);
      ctx.lineTo(plotX + plotW, gy);
      ctx.stroke();
    }

    const slotW = plotW / 12;
    const barW = Math.min(compact ? 24 : 38, slotW * 0.58);

    for (let mi = 0; mi < 12; mi++) {
      const tot = mi < activeEndM ? (totals[mi] || 0) : 0;
      const cx = plotX + slotW * mi + slotW / 2;
      const bx = cx - barW / 2;

      if (tot > 0) {
        const totalH = Math.max(5, (tot / yMax) * plotH);
        const topY = plotY + plotH - totalH;

        if (stackSeries.length > 0) {
          const segSum = stackSeries.reduce((acc, s) => acc + (s.data[mi] || 0), 0) || tot;
          ctx.save();
          drawRoundedRectPath(ctx, bx, topY, barW, totalH, 2.5);
          ctx.clip();
          let curBottom = plotY + plotH;
          stackSeries.forEach(s => {
            const v = s.data[mi] || 0;
            if (v <= 0) return;
            const segH = (v / segSum) * totalH;
            ctx.fillStyle = s.drawColor;
            ctx.fillRect(bx, curBottom - segH, barW, segH + 0.6);
            curBottom -= segH;
          });
          ctx.restore();
        } else {
          fillStrokeCard(ctx, bx, topY, barW, totalH, 2.5, th.kpiColors[0], null, 0);
        }

        ctx.fillStyle = th.ink2;
        ctx.font = `700 ${compact ? 11 : 12.5}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(cfg.fixed1 ? tot.toFixed(0) : String(tot), cx, topY - 3);
      }

      ctx.fillStyle = th.ink3;
      ctx.font = `600 ${compact ? 11 : 12}px ${fontFam}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`${mi + 1}月`, cx, plotY + plotH + 6);
    }

    if (wrappedShowAvgLine && cfg.avgVal > 0) {
      const yAvg = plotY + plotH - (cfg.avgVal / yMax) * plotH;
      const avgEndX = plotX + slotW * activeEndM;
      ctx.save();
      ctx.strokeStyle = th.avgLine;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(plotX, yAvg);
      ctx.lineTo(avgEndX, yAvg);
      ctx.stroke();
      ctx.restore();
    }
  }

  window.renderWrappedCanvas = function () {
    const canvas = document.getElementById('wrappedCanvas');
    if (!canvas) return;
    const yVal = wrappedYearValue || selectedYear;
    const m = collectWrappedMetrics(yVal, wrappedEndMonth);
    const thKey = wrappedTheme === 'dark' ? 'dark' : 'light';
    const th = FLAT_RESULT_THEMES[thKey];
    const fontFam = '"Inter", "Noto Sans JP", sans-serif';

    const isLandscape = wrappedLayout === 'landscape';
    const W = isLandscape ? 1920 : 1080;
    const H = isLandscape ? 1080 : 1350;
    canvas.width = W;
    canvas.height = H;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = th.pageBg;
    ctx.fillRect(0, 0, W, H);

    const pad = isLandscape ? 48 : 36;
    const hdrH = isLandscape ? 66 : 58;

    const reportHeading = m.isAll
      ? '全期間 Report'
      : (m.endM < 12 ? `${yVal}年 1〜${m.endM}月 Report` : `${yVal}年 Report`);

    ctx.fillStyle = th.headerTitle;
    ctx.font = `700 ${isLandscape ? 26 : 22}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(reportHeading, pad, hdrH / 2 + 2);

    ctx.fillStyle = th.headerSub;
    ctx.font = `700 ${isLandscape ? 12.5 : 11}px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.fillText('YUKIMI ACTIVITY REPORT', W - pad, hdrH / 2 + 2);

    ctx.strokeStyle = th.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, hdrH + 0.5);
    ctx.lineTo(W - pad, hdrH + 0.5);
    ctx.stroke();

    const setlistFiltered = (appData.setlist || []).filter(r => {
      if (!r || isSetlistRowExcluded(r)) return false;
      if (m.isAll) return true;
      return r.year === Number(yVal) && r.month >= 1 && r.month <= m.endM;
    });
    const repertoireCnt = new Set(setlistFiltered.map(r => String(r.title || '').trim()).filter(Boolean)).size;
    const estMonthsDiv = (m.streamCount > 0 && m.streamMonthlyAvg > 0)
      ? (m.streamCount / m.streamMonthlyAvg)
      : (m.isAll ? Math.max(1, m.spanDays / 30.436875) : Math.max(1, m.endM));
    const singingAvg = (m.singingCount / Math.max(0.1, estMonthsDiv)).toFixed(1);
    const avgPerStreamJa = typeof formatSecondsJaHM === 'function' ? formatSecondsJaHM(m.avgSecPerStream) : formatSecondsHMS(m.avgSecPerStream);
    const avgPerStreamHrs = (m.avgSecPerStream / 3600).toFixed(1);
    const dailyAvgHrs = (m.totalHours / Math.max(1, m.spanDays)).toFixed(1);
    const evBreakStr = m.eventChart.series.length
      ? m.eventChart.series.map(s => `${s.label} ${s.total}`).join(' / ')
      : '内訳：-';
    const fullBreakStr = m.fullChart.series.length
      ? m.fullChart.series.map(s => `${s.label} ${s.total}`).join(' / ')
      : '内訳：-';

    const kpis = [
      {
        label: '配信回数',
        color: th.kpiColors[0],
        val: m.streamCount.toLocaleString(),
        unit: '回',
        sub1: `月平均 ${m.streamMonthlyAvg.toFixed(1)}回 / ${m.streamPaceText}`,
        sub2: `1回平均 ${avgPerStreamJa} (${avgPerStreamHrs}h)`
      },
      {
        label: '総配信時間',
        color: th.kpiColors[1],
        val: m.totalHours.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
        unit: '時間',
        sub1: `月平均 ${m.hoursMonthlyAvg.toFixed(1)}h / 1日平均 ${m.dailyAvgJa} (${dailyAvgHrs}h)`,
        sub2: `日換算 丸${m.daysEquiv.toFixed(1)}日分（${m.spanLabel}の${m.yearSharePct.toFixed(1)}%）`
      },
      {
        label: 'Full動画',
        color: th.kpiColors[2],
        badge: `Short ${m.shortCount}本`,
        badgeBg: th.shortBadgeBg,
        badgeFg: th.shortBadgeText,
        val: m.fullCount.toLocaleString(),
        unit: '本',
        sub1: `月平均 ${m.fullMonthlyAvg.toFixed(1)}本${m.fullPaceText ? ` / ${m.fullPaceText}` : ''}`,
        sub2: fullBreakStr
      },
      {
        label: '歌枠回数',
        color: th.kpiColors[3],
        badge: `計${m.songsTotalCount}曲`,
        badgeBg: th.songBadgeBg,
        badgeFg: th.songBadgeText,
        val: m.singingCount.toLocaleString(),
        unit: '回',
        sub1: `月平均 ${singingAvg}回 / レパートリー ${repertoireCnt}曲`,
        sub2: m.singingCount > 0 ? `1枠平均 ${(m.songsTotalCount / m.singingCount).toFixed(1)}曲` : '記録なし'
      },
      {
        label: 'イベント',
        color: th.kpiColors[4],
        val: m.eventCount.toLocaleString(),
        unit: '回',
        sub1: `月平均 ${m.eventMonthlyAvg.toFixed(1)}回`,
        sub2: evBreakStr
      }
    ];

    const contentW = W - pad * 2;
    let kpiBottomY = 0;

    if (isLandscape) {
      const kpiTopY = hdrH + 18;
      const kpiGap = 28;
      const kpiColW = (contentW - kpiGap * 4) / 5;
      kpis.forEach((k, idx) => {
        const kx = pad + idx * (kpiColW + kpiGap);
        kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, kx, kpiTopY, kpiColW, k, th, false));
      });
    } else {
      const row1Y = hdrH + 16;
      const gapX = 24;
      const halfW = (contentW - gapX) / 2;
      let row1Bot = 0;
      row1Bot = Math.max(row1Bot, drawResultKpiBlock(ctx, pad, row1Y, halfW, kpis[0], th, true));
      row1Bot = Math.max(row1Bot, drawResultKpiBlock(ctx, pad + halfW + gapX, row1Y, halfW, kpis[1], th, true));

      const row2Y = row1Bot + 16;
      const thirdW = (contentW - gapX * 2) / 3;
      for (let i = 0; i < 3; i++) {
        const kx = pad + i * (thirdW + gapX);
        kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, kx, row2Y, thirdW, kpis[i + 2], th, true));
      }
    }

    const chartStream = {
      title: '月別 配信時間 (h)',
      badgeText: `合計：${m.totalHours.toFixed(1)}h / ${m.avgLabelPrefix}：${m.streamChartAvg.toFixed(1)}h`,
      monthlyTotals: m.streamChart.monthlyTotals,
      activeEndMonth: m.activeEndMonth,
      avgVal: m.streamChartAvg,
      fixed1: true,
      minYMax: 20,
      series: m.streamChart.series,
      legendSeries: m.streamChart.legendSeries
    };
    const chartFull = {
      title: '月別 Full投稿数',
      badgeText: `合計：${m.fullCount}本 / ${m.avgLabelPrefix}：${m.fullChartAvg.toFixed(1)}本`,
      monthlyTotals: m.fullChart.monthlyTotals,
      activeEndMonth: m.activeEndMonth,
      avgVal: m.fullChartAvg,
      fixed1: false,
      minYMax: 4,
      series: m.fullChart.series
    };
    const chartEvent = {
      title: '月別 イベント推移',
      badgeText: `合計：${m.eventCount}回 / ${m.avgLabelPrefix}：${m.eventChartAvg.toFixed(1)}回`,
      monthlyTotals: m.eventChart.monthlyTotals,
      activeEndMonth: m.activeEndMonth,
      avgVal: m.eventChartAvg,
      fixed1: false,
      minYMax: 4,
      series: m.eventChart.series
    };
    const chartShort = {
      title: '月別 Short投稿数',
      badgeText: `合計：${m.shortCount}本 / ${m.avgLabelPrefix}：${m.shortChartAvg.toFixed(1)}本`,
      monthlyTotals: m.shortChart.monthlyTotals,
      activeEndMonth: m.activeEndMonth,
      avgVal: m.shortChartAvg,
      fixed1: false,
      minYMax: 5,
      series: m.shortChart.series
    };

    const gridTop = Math.round(kpiBottomY + (isLandscape ? 24 : 22));
    const footDivY = H - (isLandscape ? 36 : 34) + 0.5;
    const gridAvailH = footDivY - gridTop - (isLandscape ? 14 : 12);
    const colPad = isLandscape ? 28 : 20;
    const rowPad = isLandscape ? 20 : 18;
    const chartW = (contentW - colPad * 2) / 2;
    const chartH = (gridAvailH - rowPad * 2) / 2;
    const midX = Math.round(W / 2) + 0.5;
    const midY = Math.round(gridTop + chartH + rowPad) + 0.5;

    const compactChart = !isLandscape;
    drawFlatSectionChart(ctx, pad, gridTop, chartW, chartH, chartStream, th, compactChart);
    drawFlatSectionChart(ctx, midX + colPad, gridTop, chartW, chartH, chartFull, th, compactChart);
    drawFlatSectionChart(ctx, pad, midY + rowPad, chartW, chartH, chartEvent, th, compactChart);
    drawFlatSectionChart(ctx, midX + colPad, midY + rowPad, chartW, chartH, chartShort, th, compactChart);

    ctx.strokeStyle = th.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midX, gridTop);
    ctx.lineTo(midX, midY - 8);
    ctx.moveTo(midX, midY + 8);
    ctx.lineTo(midX, footDivY - 10);
    ctx.moveTo(pad, midY);
    ctx.lineTo(W - pad, midY);
    ctx.moveTo(pad, footDivY);
    ctx.lineTo(W - pad, footDivY);
    ctx.stroke();

    ctx.fillStyle = th.ink3;
    ctx.font = `600 11px ${fontFam}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(new Date().toISOString().slice(0, 10).replace(/-/g, '/'), W - pad, (footDivY + H) / 2);
  };

  // -----------------------------------------------------------------------
  // 11. セットリスト新規登録＆編集：既存曲サジェスト（表記ブレ防止）＋曲順ビルダー
  // -----------------------------------------------------------------------
  let slBuilderRows = [];
  let slBuilderUseOrder = true;
  let activeSuggestInput = null;
  let activeSuggestIdx = -1;
  let currentSuggestItems = [];
  let pendingNewSetlistOrders = null;
  let pendingEditSetlistOrder = null;

  function normalizeSongMatchKey(str) {
    return String(str || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60))
      .replace(/[\s\u3000・･,，、.．~〜!！?？"'”’\x60´\-ー_()/／\\【】\[\]「」『』]+/g, '');
  }

  function buildRegisteredSongCatalog() {
    const exactCounts = {};
    (appData.setlist || []).forEach(r => {
      const t = String((r && r.title) || '').trim();
      if (!t) return;
      exactCounts[t] = (exactCounts[t] || 0) + 1;
    });
    (appData.fullVideos || []).forEach(v => {
      const t = String((v && v.title) || '').trim();
      if (t && !(t in exactCounts)) exactCounts[t] = 0;
    });

    const entries = Object.entries(exactCounts).map(([title, count]) => ({
      title,
      count,
      normKey: normalizeSongMatchKey(title),
      lower: title.toLowerCase()
    })).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, 'ja'));

    const byNorm = {};
    entries.forEach(e => {
      if (!e.normKey) return;
      if (!byNorm[e.normKey]) byNorm[e.normKey] = e.title;
    });
    return { exactCounts, entries, byNorm };
  }

  function stripLeadingTrackNumber(line) {
    return String(line || '').trim().replace(/^(?:M|m|#)?\s*\d{1,3}\s*[.．:：、)\]\s-]+\s*/, '').trim();
  }

  function initSetlistBuilderDom() {
    const bulkWrap = document.getElementById('editBulkSongsWrap');
    const origTextarea = document.getElementById('editFieldBulkSongs');
    if (bulkWrap && origTextarea && !document.getElementById('slBuilderRoot')) {
      origTextarea.classList.add('hidden');
      const labelEl = bulkWrap.querySelector('label');
      if (labelEl) labelEl.classList.add('hidden');

      const root = document.createElement('div');
      root.id = 'slBuilderRoot';
      root.className = 'space-y-2';
      root.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label class="font-bold text-slate-600">歌唱曲リスト（過去登録曲の候補選択・表記チェック対応）</label>
          <div class="flex items-center gap-2.5">
            <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-700 cursor-pointer select-none">
              <input id="slBuilderUseOrderChk" type="checkbox" checked onchange="onSlBuilderUseOrderToggle(this.checked)" class="rounded border-purple-300 text-purple-600 w-3.5 h-3.5 cursor-pointer" />
              <span>曲順を設定</span>
            </label>
            <button type="button" onclick="toggleSlBuilderPastePanel()" class="px-2 py-0.5 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-[10.5px] font-bold text-purple-800 cursor-pointer">テキスト一括貼付</button>
          </div>
        </div>

        <div id="slBuilderPastePanel" class="hidden p-2.5 rounded-[4px] bg-slate-50 border border-purple-200/80 space-y-1.5">
          <textarea id="slBuilderPasteInput" rows="3" placeholder="1行に1曲ずつ貼り付け（先頭の番号は自動除去し、既存曲と表記が近いものは自動で既存表記に揃えます）" class="w-full px-2.5 py-1.5 border border-purple-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-400"></textarea>
          <div class="flex justify-end gap-1.5">
            <button type="button" onclick="toggleSlBuilderPastePanel(false)" class="px-2.5 py-1 rounded-[3px] border border-slate-200 bg-white text-[11px] font-bold text-slate-600 cursor-pointer">閉じる</button>
            <button type="button" onclick="applySlBuilderBulkPaste()" class="px-2.5 py-1 rounded-[3px] bg-purple-700 text-white text-[11px] font-bold cursor-pointer">行リストに反映</button>
          </div>
        </div>

        <div id="slBuilderRowsWrap" class="space-y-1.5"></div>

        <div class="flex items-center justify-between pt-0.5">
          <button type="button" onclick="addSlBuilderRow(true)" class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-[11px] font-bold text-purple-800 cursor-pointer">＋ 曲を追加</button>
          <span class="text-[10px] text-slate-400">Enterキーで次の行へ移動・追加できます</span>
        </div>
      `;
      bulkWrap.appendChild(root);
    }

    const singleWrap = document.getElementById('editSingleTitleWrap');
    const titleInp = document.getElementById('editFieldTitle');
    if (singleWrap && titleInp && !document.getElementById('editSingleSongHint')) {
      singleWrap.classList.add('relative');
      const hintDiv = document.createElement('div');
      hintDiv.id = 'editSingleSongHint';
      hintDiv.className = 'mt-1 text-[10.5px]';
      singleWrap.appendChild(hintDiv);

      const orderWrap = document.createElement('div');
      orderWrap.id = 'editTrackOrderWrap';
      orderWrap.className = 'hidden';
      orderWrap.innerHTML = `
        <label class="block font-bold text-slate-600 mb-1">曲順（任意・空欄で曲順なし）</label>
        <input id="editFieldTrackOrder" type="number" min="1" max="999" placeholder="未設定（曲順なし）" class="w-36 px-2.5 py-1.5 border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono" />
      `;
      singleWrap.insertAdjacentElement('afterend', orderWrap);

      bindSongSuggestEvents(titleInp, (selectedTitle) => {
        titleInp.value = selectedTitle;
        updateSingleEditSongHint();
      }, () => {
        const ordWrap = document.getElementById('editTrackOrderWrap');
        return ordWrap && !ordWrap.classList.contains('hidden');
      });
      titleInp.addEventListener('input', updateSingleEditSongHint);
    }
  }

  function updateSingleEditSongHint() {
    const hintDiv = document.getElementById('editSingleSongHint');
    const ordWrap = document.getElementById('editTrackOrderWrap');
    const titleInp = document.getElementById('editFieldTitle');
    if (!hintDiv || !titleInp) return;
    if (!ordWrap || ordWrap.classList.contains('hidden')) {
      hintDiv.innerHTML = '';
      return;
    }
    hintDiv.innerHTML = buildSongMatchStatusHtml(titleInp.value, 'applySingleEditCanonicalSong');
  }

  window.applySingleEditCanonicalSong = function (canonical) {
    const titleInp = document.getElementById('editFieldTitle');
    if (titleInp) {
      titleInp.value = canonical;
      updateSingleEditSongHint();
    }
  };

  function buildSongMatchStatusHtml(rawVal, fixFnName, rowIdx = null) {
    const val = String(rawVal || '').trim();
    if (!val) return '';
    const cat = buildRegisteredSongCatalog();
    if (val in cat.exactCounts) {
      const cnt = cat.exactCounts[val];
      return `<span class="text-[10px] font-bold text-purple-600 whitespace-nowrap">${cnt > 0 ? `登録済 (${cnt}回)` : '動画曲一致'}</span>`;
    }
    const nk = normalizeSongMatchKey(val);
    const canonical = nk && cat.byNorm[nk];
    if (canonical && canonical !== val) {
      const safeCanJs = escapeHtml(canonical).replace(/'/g, "\\'");
      const argStr = rowIdx !== null ? `${rowIdx}, '${safeCanJs}'` : `'${safeCanJs}'`;
      return `<button type="button" onclick="${fixFnName}(${argStr})" class="px-1.5 py-0.5 rounded-[3px] bg-amber-100 hover:bg-amber-200 text-amber-800 border border-amber-300 text-[10px] font-bold whitespace-nowrap cursor-pointer" title="クリックで既存登録曲の表記に統一">表記候補: ${escapeHtml(canonical)}</button>`;
    }
    return `<span class="text-[10px] font-bold text-emerald-600 whitespace-nowrap">新規曲</span>`;
  }

  function closeSongSuggestDropdown() {
    document.querySelectorAll('.sl-suggest-dropdown').forEach(d => d.remove());
    activeSuggestInput = null;
    activeSuggestIdx = -1;
    currentSuggestItems = [];
  }

  function openSongSuggestDropdown(inputEl, onSelect) {
    closeSongSuggestDropdown();
    const qRaw = String(inputEl.value || '').trim();
    const qLower = qRaw.toLowerCase();
    const qNorm = normalizeSongMatchKey(qRaw);
    const cat = buildRegisteredSongCatalog();

    let matches = cat.entries;
    if (qRaw) {
      matches = cat.entries.filter(e =>
        e.lower.includes(qLower) || (qNorm && e.normKey.includes(qNorm))
      ).sort((a, b) => {
        const aStarts = a.lower.startsWith(qLower) || (qNorm && a.normKey.startsWith(qNorm)) ? 1 : 0;
        const bStarts = b.lower.startsWith(qLower) || (qNorm && b.normKey.startsWith(qNorm)) ? 1 : 0;
        if (bStarts !== aStarts) return bStarts - aStarts;
        return b.count - a.count || a.title.localeCompare(b.title, 'ja');
      });
    }
    const top = matches.slice(0, 18);
    if (!top.length || (top.length === 1 && top[0].title === qRaw)) return;

    activeSuggestInput = inputEl;
    currentSuggestItems = top;
    activeSuggestIdx = -1;

    const menu = document.createElement('div');
    menu.className = 'sl-suggest-dropdown custom-scroll';
    menu.innerHTML = top.map((item, idx) => `
      <button type="button" data-sidx="${idx}" class="sl-suggest-item">
        <span class="font-bold truncate">${escapeHtml(item.title)}</span>
        <span class="text-[10px] font-mono text-slate-400 shrink-0">${item.count > 0 ? `過去${item.count}回` : 'MV曲'}</span>
      </button>
    `).join('');

    menu.querySelectorAll('.sl-suggest-item').forEach((btn, idx) => {
      btn.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        onSelect(top[idx].title);
        closeSongSuggestDropdown();
      });
    });

    const host = inputEl.parentElement;
    if (host) {
      host.classList.add('relative');
      host.appendChild(menu);
    }
  }

  function bindSongSuggestEvents(inputEl, onSelect, isEnabledFn = () => true, onEnterNextRow = null) {
    inputEl.addEventListener('focus', () => {
      if (isEnabledFn()) openSongSuggestDropdown(inputEl, onSelect);
    });
    inputEl.addEventListener('input', () => {
      if (isEnabledFn()) openSongSuggestDropdown(inputEl, onSelect);
    });
    inputEl.addEventListener('blur', () => {
      setTimeout(() => {
        if (activeSuggestInput === inputEl) closeSongSuggestDropdown();
      }, 120);
    });
    inputEl.addEventListener('keydown', (ev) => {
      if (!isEnabledFn()) return;
      const menu = inputEl.parentElement && inputEl.parentElement.querySelector('.sl-suggest-dropdown');
      if (ev.key === 'ArrowDown' && menu && currentSuggestItems.length) {
        ev.preventDefault();
        activeSuggestIdx = (activeSuggestIdx + 1) % currentSuggestItems.length;
        highlightSuggestOption(menu);
      } else if (ev.key === 'ArrowUp' && menu && currentSuggestItems.length) {
        ev.preventDefault();
        activeSuggestIdx = (activeSuggestIdx - 1 + currentSuggestItems.length) % currentSuggestItems.length;
        highlightSuggestOption(menu);
      } else if (ev.key === 'Escape' && menu) {
        ev.preventDefault();
        closeSongSuggestDropdown();
      } else if (ev.key === 'Enter') {
        if (menu && activeSuggestIdx >= 0 && currentSuggestItems[activeSuggestIdx]) {
          ev.preventDefault();
          onSelect(currentSuggestItems[activeSuggestIdx].title);
          closeSongSuggestDropdown();
        } else if (typeof onEnterNextRow === 'function') {
          ev.preventDefault();
          closeSongSuggestDropdown();
          onEnterNextRow();
        }
      }
    });
  }

  function highlightSuggestOption(menu) {
    const items = menu.querySelectorAll('.sl-suggest-item');
    items.forEach((el, idx) => {
      el.classList.toggle('is-active', idx === activeSuggestIdx);
      if (idx === activeSuggestIdx) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function resetSlBuilder(defaultCount = 3) {
    slBuilderUseOrder = true;
    const chk = document.getElementById('slBuilderUseOrderChk');
    if (chk) chk.checked = true;
    slBuilderRows = Array.from({ length: defaultCount }, (_, i) => ({ order: i + 1, title: '' }));
    renderSlBuilderRows();
  }

  function syncHiddenBulkTextarea() {
    const ta = document.getElementById('editFieldBulkSongs');
    if (ta) {
      ta.value = slBuilderRows.map(r => String(r.title || '').replace(/[\r\n]+/g, ' ').trim()).filter(Boolean).join('\n');
    }
  }

  window.onSlBuilderUseOrderToggle = function (checked) {
    slBuilderUseOrder = !!checked;
    if (slBuilderUseOrder) {
      slBuilderRows.forEach((r, i) => {
        if (!r.order || r.order < 1) r.order = i + 1;
      });
    }
    renderSlBuilderRows();
  };

  window.toggleSlBuilderPastePanel = function (force) {
    const p = document.getElementById('slBuilderPastePanel');
    if (!p) return;
    const next = typeof force === 'boolean' ? force : p.classList.contains('hidden');
    p.classList.toggle('hidden', !next);
    if (next) document.getElementById('slBuilderPasteInput')?.focus();
  };

  window.applySlBuilderBulkPaste = function () {
    const inp = document.getElementById('slBuilderPasteInput');
    if (!inp) return;
    const lines = String(inp.value || '').split(/[\r\n]+/).map(stripLeadingTrackNumber).filter(Boolean);
    if (!lines.length) return;
    const cat = buildRegisteredSongCatalog();
    const mapped = lines.map(raw => {
      if (raw in cat.exactCounts) return raw;
      const nk = normalizeSongMatchKey(raw);
      return (nk && cat.byNorm[nk]) ? cat.byNorm[nk] : raw;
    });
    const existingNonEmpty = slBuilderRows.filter(r => String(r.title || '').trim());
    const combined = [...existingNonEmpty.map(r => r.title), ...mapped];
    slBuilderRows = combined.map((t, idx) => ({ order: idx + 1, title: t }));
    inp.value = '';
    toggleSlBuilderPastePanel(false);
    renderSlBuilderRows();
  };

  window.addSlBuilderRow = function (focusNew = false) {
    const nextOrd = slBuilderRows.length + 1;
    slBuilderRows.push({ order: nextOrd, title: '' });
    renderSlBuilderRows();
    if (focusNew) {
      const inputs = document.querySelectorAll('#slBuilderRowsWrap input[data-sl-title]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    }
  };

  window.moveSlBuilderRow = function (idx, delta) {
    const target = idx + delta;
    if (target < 0 || target >= slBuilderRows.length) return;
    const tmp = slBuilderRows[idx];
    slBuilderRows[idx] = slBuilderRows[target];
    slBuilderRows[target] = tmp;
    slBuilderRows.forEach((r, i) => { r.order = i + 1; });
    renderSlBuilderRows();
  };

  window.removeSlBuilderRow = function (idx) {
    if (slBuilderRows.length <= 1) {
      slBuilderRows[0] = { order: 1, title: '' };
    } else {
      slBuilderRows.splice(idx, 1);
      slBuilderRows.forEach((r, i) => { r.order = i + 1; });
    }
    renderSlBuilderRows();
  };

  window.applyRowCanonicalSong = function (idx, canonical) {
    if (!slBuilderRows[idx]) return;
    slBuilderRows[idx].title = canonical;
    renderSlBuilderRows();
  };

  function renderSlBuilderRows() {
    const wrap = document.getElementById('slBuilderRowsWrap');
    if (!wrap) return;
    closeSongSuggestDropdown();

    wrap.innerHTML = slBuilderRows.map((row, idx) => `
      <div class="flex items-center gap-1.5">
        ${slBuilderUseOrder ? `
          <input type="number" min="1" max="999" data-sl-order="${idx}" value="${row.order || (idx + 1)}" class="w-12 px-1.5 py-1.5 border border-purple-200 text-center font-mono text-xs focus:outline-none focus:ring-2 focus:ring-purple-400 shrink-0" title="曲順" />
        ` : ''}
        <div class="relative flex-1 min-w-0">
          <input type="text" data-sl-title="${idx}" value="${escapeHtml(row.title)}" placeholder="${idx + 1}曲目のタイトルを入力（候補から選択可）" class="w-full px-2.5 py-1.5 border border-purple-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-400" autocomplete="off" />
        </div>
        <div data-sl-status="${idx}" class="shrink-0">${buildSongMatchStatusHtml(row.title, 'applyRowCanonicalSong', idx)}</div>
        <div class="flex items-center gap-0.5 shrink-0">
          <button type="button" onclick="moveSlBuilderRow(${idx}, -1)" class="w-6 h-6 rounded-[3px] hover:bg-purple-50 text-slate-400 hover:text-purple-700 font-bold text-xs cursor-pointer" title="上へ">↑</button>
          <button type="button" onclick="moveSlBuilderRow(${idx}, 1)" class="w-6 h-6 rounded-[3px] hover:bg-purple-50 text-slate-400 hover:text-purple-700 font-bold text-xs cursor-pointer" title="下へ">↓</button>
          <button type="button" onclick="removeSlBuilderRow(${idx})" class="w-6 h-6 rounded-[3px] hover:bg-rose-50 text-slate-400 hover:text-rose-600 font-bold text-xs cursor-pointer" title="行を削除">×</button>
        </div>
      </div>
    `).join('');

    wrap.querySelectorAll('input[data-sl-order]').forEach(inp => {
      const idx = Number(inp.getAttribute('data-sl-order'));
      inp.addEventListener('input', () => {
        slBuilderRows[idx].order = Math.max(1, parseInt(inp.value, 10) || (idx + 1));
      });
    });

    const titleInputs = wrap.querySelectorAll('input[data-sl-title]');
    titleInputs.forEach((inp, idx) => {
      const statusBox = wrap.querySelector(`[data-sl-status="${idx}"]`);
      inp.addEventListener('input', () => {
        slBuilderRows[idx].title = inp.value;
        if (statusBox) statusBox.innerHTML = buildSongMatchStatusHtml(inp.value, 'applyRowCanonicalSong', idx);
        syncHiddenBulkTextarea();
      });
      bindSongSuggestEvents(
        inp,
        (selectedTitle) => {
          inp.value = selectedTitle;
          slBuilderRows[idx].title = selectedTitle;
          if (statusBox) statusBox.innerHTML = buildSongMatchStatusHtml(selectedTitle, 'applyRowCanonicalSong', idx);
          syncHiddenBulkTextarea();
          if (idx + 1 < titleInputs.length) titleInputs[idx + 1].focus();
          else addSlBuilderRow(true);
        },
        () => true,
        () => {
          if (idx + 1 < titleInputs.length) titleInputs[idx + 1].focus();
          else addSlBuilderRow(true);
        }
      );
    });

    syncHiddenBulkTextarea();
  }

  function hookCreateEntryFunctions() {
    initSetlistBuilderDom();

    const origOpenCreate = window.openCreateModal;
    if (typeof origOpenCreate === 'function') {
      window.openCreateModal = function () {
        const res = origOpenCreate.apply(this, arguments);
        const ordWrap = document.getElementById('editTrackOrderWrap');
        if (ordWrap) ordWrap.classList.add('hidden');
        const hintDiv = document.getElementById('editSingleSongHint');
        if (hintDiv) hintDiv.innerHTML = '';
        resetSlBuilder(3);
        return res;
      };
    }

    const origSwitchKind = window.switchCreateModalKind;
    if (typeof origSwitchKind === 'function') {
      window.switchCreateModalKind = function (kind) {
        const res = origSwitchKind.apply(this, arguments);
        const ordWrap = document.getElementById('editTrackOrderWrap');
        if (ordWrap) ordWrap.classList.add('hidden');
        if (kind === 'setlist' && (!slBuilderRows.length || slBuilderRows.every(r => !r.title))) {
          resetSlBuilder(3);
        }
        return res;
      };
    }

    const origOpenEdit = window.openEditModal;
    if (typeof origOpenEdit === 'function') {
      window.openEditModal = function (kind, uid) {
        const res = origOpenEdit.apply(this, arguments);
        const ordWrap = document.getElementById('editTrackOrderWrap');
        const ordInp = document.getElementById('editFieldTrackOrder');
        if (ordWrap) ordWrap.classList.toggle('hidden', kind !== 'setlist');
        if (kind === 'setlist') {
          const item = (appData.setlist || []).find(x => x._uid === uid);
          if (ordInp) ordInp.value = hasValidTrackOrder(item) ? String(item.trackOrder) : '';
          updateSingleEditSongHint();
        } else {
          const hintDiv = document.getElementById('editSingleSongHint');
          if (hintDiv) hintDiv.innerHTML = '';
        }
        return res;
      };
    }

    const origSaveState = window.saveStateToLocal;
    if (typeof origSaveState === 'function') {
      window.saveStateToLocal = function () {
        if (Array.isArray(pendingNewSetlistOrders) && pendingNewSetlistOrders.length > 0) {
          const n = pendingNewSetlistOrders.length;
          const arr = appData.setlist || [];
          const startIdx = Math.max(0, arr.length - n);
          for (let i = 0; i < n; i++) {
            const targetRow = arr[startIdx + i];
            const ord = pendingNewSetlistOrders[i];
            if (targetRow) {
              if (typeof ord === 'number' && ord > 0) targetRow.trackOrder = ord;
              else delete targetRow.trackOrder;
            }
          }
          pendingNewSetlistOrders = null;
        }
        if (pendingEditSetlistOrder && pendingEditSetlistOrder.uid) {
          const item = (appData.setlist || []).find(x => x._uid === pendingEditSetlistOrder.uid);
          if (item) {
            if (typeof pendingEditSetlistOrder.order === 'number' && pendingEditSetlistOrder.order > 0) {
              item.trackOrder = pendingEditSetlistOrder.order;
            } else {
              delete item.trackOrder;
            }
          }
          pendingEditSetlistOrder = null;
        }
        return origSaveState.apply(this, arguments);
      };
    }

    const origSaveModal = window.saveEditModal;
    if (typeof origSaveModal === 'function') {
      window.saveEditModal = async function (afterAction = 'stay') {
        const bulkWrap = document.getElementById('editBulkSongsWrap');
        const isBulkSetlistCreate = bulkWrap && !bulkWrap.classList.contains('hidden');

        try {
          if (isBulkSetlistCreate) {
            const validRows = slBuilderRows
              .map((r, idx) => ({
                title: String(r.title || '').replace(/[\r\n]+/g, ' ').trim(),
                order: slBuilderUseOrder ? (Math.max(1, parseInt(r.order, 10) || (idx + 1))) : null
              }))
              .filter(r => r.title !== '');

            const ta = document.getElementById('editFieldBulkSongs');
            if (ta) ta.value = validRows.map(r => r.title).join('\n');
            pendingNewSetlistOrders = validRows.length > 0 ? validRows.map(r => r.order) : null;

            const prevLen = (appData.setlist || []).length;
            const res = await origSaveModal.apply(this, arguments);
            const addedNow = (appData.setlist || []).length > prevLen;

            if (!validRows.length && !document.getElementById('editModal')?.classList.contains('hidden')) {
              const firstInp = document.querySelector('#slBuilderRowsWrap input[data-sl-title="0"]');
              if (firstInp) firstInp.focus();
            } else if (afterAction === 'continue' && addedNow) {
              resetSlBuilder(3);
              const firstInp = document.querySelector('#slBuilderRowsWrap input[data-sl-title="0"]');
              if (firstInp) firstInp.focus();
            }
            return res;
          }

          if (currentEditTarget && currentEditTarget.kind === 'setlist') {
            const ordVal = parseInt(document.getElementById('editFieldTrackOrder')?.value, 10);
            pendingEditSetlistOrder = {
              uid: currentEditTarget.uid,
              order: (Number.isFinite(ordVal) && ordVal > 0) ? ordVal : null
            };
          }
          return await origSaveModal.apply(this, arguments);
        } finally {
          pendingNewSetlistOrders = null;
          pendingEditSetlistOrder = null;
        }
      };
    }

    const origRenderFinder = window.renderEditFinderList;
    if (typeof origRenderFinder === 'function') {
      window.renderEditFinderList = function () {
        origRenderFinder.apply(this, arguments);
        const listEl = document.getElementById('finderResultsList');
        if (!listEl) return;
        listEl.querySelectorAll('button[onclick*="openEditModal(\'setlist\'"]').forEach(btn => {
          const m = (btn.getAttribute('onclick') || '').match(/openEditModal\('setlist',\s*'([^']+)'/);
          if (!m) return;
          const item = (appData.setlist || []).find(x => x._uid === m[1]);
          if (hasValidTrackOrder(item)) {
            const metaSpan = btn.querySelector('.font-mono');
            if (metaSpan && !metaSpan.querySelector('.sl-ord-tag')) {
              const tag = document.createElement('span');
              tag.className = 'sl-ord-tag font-mono font-bold text-purple-600';
              tag.textContent = `#${item.trackOrder}`;
              metaSpan.appendChild(tag);
            }
          }
        });
      };
    }
  }

  upgradeStaticDom();

  function onReadyV60() {
    upgradeStaticDom();
    hookCreateEntryFunctions();
    renderAll();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', onReadyV60);
  } else {
    setTimeout(onReadyV60, 0);
  }
})();
