// =========================================================================
// 19. 右下集約型：新規登録 ＆ 既存データ検索・編集・削除・即時JSON出力 (v57)
// =========================================================================
(function () {
  let modalMode = 'create'; // 'create' | 'finder' | 'edit'
  let editOpenedFromFinder = false;
  let currentModalKind = 'stream'; // 'stream' | 'full' | 'short' | 'event' | 'setlist'
  let finderKind = 'stream';
  let currentEditEventChannel = 'リアル';
  let isEventChannelManual = false;
  let isShortExcludeManual = false;
  let createSessionAddedCount = 0;
  let pendingChangesCount = 0;
  let slBuilderRows = [];
  let activeSuggestInput = null;
  let activeSuggestIdx = -1;
  let currentSuggestItems = [];
  let editingSetlistSession = null;
  let finderSetlistSessionsList = [];
  let collabMergeSelectedSet = new Set();
  let collabMergeSortMode = 'variant'; // 'variant' | 'count' | 'name'
  let isCollabTargetManual = false;
  let variantFixSubMode = 'collab'; // 'collab' | 'song' | 'credit'
  let creditVariantRoleFilter = 'all'; // 'all' | 'music' | 'illustration' | 'movie' | 'mix'
  let collabCatalogCache = [];
  let collabVariantGroupsCache = [];
  let songMergeSelectedSet = new Set();
  let isSongTargetManual = false;
  let songCatalogCache = [];
  let songVariantGroupsCache = [];
  let creditMergeSelectedSet = new Set();
  let isCreditTargetManual = false;
  let creditCatalogCache = [];
  let creditVariantGroupsCache = [];

  const CREDIT_VARIANT_ROLE_META = {
    music:        { key: 'music',        label: 'Music',  badgeCls: 'bg-purple-50 text-purple-700 border border-purple-200/80' },
    illustration: { key: 'illustration', label: 'Illust', badgeCls: 'bg-pink-50 text-pink-700 border border-pink-200/80' },
    movie:        { key: 'movie',        label: 'Movie',  badgeCls: 'bg-sky-50 text-sky-700 border border-sky-200/80' },
    mix:          { key: 'mix',          label: 'MIX',    badgeCls: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80' }
  };
  let ignoredVariantGroupsCache = [];
  let showIgnoredVariantsPanel = false;
  let isStreamFinderLinkMode = false;
  let finderStreamLinkSelectedUids = new Set();
  let isStreamFinderSeriesMode = false;
  let finderSeriesEditSubMode = 'groups'; // 'groups' (シリーズ一覧) | 'streams' (配信枠ごと：シリーズ / それ以外)
  let finderSeriesGroupFilter = 'all';    // 'all' | 'game' | 'project' | 'excluded'
  let finderSeriesGroupSort = 'latest';   // 'latest' | 'count_desc' | 'count_asc' | 'hours' | 'name'
  let finderSeriesSelectedGroupKeys = new Set();
  let _finderCurrentSeriesGroups = [];
  let finderStreamSeriesSelectedUids = new Set();
  let finderStreamSeriesFilter = 'all';
  let _finderCurrentStreamsFiltered = [];
  let editingStreamLinkedUids = new Set();
  let isCollabCandidateDeleteMode = false;
  let currentEditYoutubeKind = '動画';
  let currentEditYoutubeCategory = '';
  let isYoutubeCategoryManual = false;
  let showAllReleaseTrackComments = false;
  let _finderCurrentYoutubeFiltered = [];
  let showAllCollabQuickPills = false;

  const KIND_META = {
    stream:  { label: 'Streaming', short: '配信' },
    full:    { label: 'Full',      short: 'Full動画' },
    short:   { label: 'Short',     short: 'Short動画' },
    event:   { label: 'Event',     short: 'イベント' },
    setlist: { label: 'Setlist',   short: 'セットリスト' },
    release: { label: 'Release',   short: 'リリース' },
    youtube: { label: 'Youtube',   short: 'Youtube' },
    record:  { label: 'Record',    short: 'Record' },
    notice:  { label: 'メンテ・備考', short: 'メンテ・備考' }
  };

  function el(id) {
    return document.getElementById(id);
  }

  function setHidden(id, hidden) {
    const node = el(id);
    if (node) node.classList.toggle('hidden', !!hidden);
  }

  function getDefaultDateStr() {
    const now = new Date();
    const ty = now.getFullYear();
    const tm = now.getMonth() + 1;
    const td = now.getDate();
    if (typeof isAllYearsSelected === 'function' && !isAllYearsSelected()) {
      const selYs = getSelectedYearsList();
      if (selYs.length && !selYs.includes(ty)) {
        const sy = selYs[selYs.length - 1];
        const maxD = new Date(sy, tm, 0).getDate();
        return `${sy}-${String(tm).padStart(2, '0')}-${String(Math.min(td, maxD)).padStart(2, '0')}`;
      }
    }
    return `${ty}-${String(tm).padStart(2, '0')}-${String(td).padStart(2, '0')}`;
  }

  function inferDefaultKindFromTab() {
    if (typeof activeTab === 'undefined') return 'stream';
    if (activeTab === 'event') return 'event';
    if (activeTab === 'music') {
      return (typeof musicGalleryScope !== 'undefined' && musicGalleryScope === 'short') ? 'short' : 'full';
    }
    if (activeTab === 'singing') return 'setlist';
    if (activeTab === 'release') return 'release';
    if (activeTab === 'youtube') return 'youtube';
    if (activeTab === 'calendar') return 'record';
    if (activeTab === 'explorer') {
      if (typeof explorerMode !== 'undefined') {
        if (explorerMode === 'collab') return 'stream';
        if (explorerMode === 'credit') return 'full';
      }
      return 'setlist';
    }
    return 'stream';
  }

  function getDefaultYoutubeChannelForCreate() {
    if (typeof selectedYoutubeChannels !== 'undefined' && selectedYoutubeChannels.size === 1) {
      const only = Array.from(selectedYoutubeChannels)[0];
      if (only && only !== 'other') return only;
    }
    return '雪見サブ';
  }

  // -----------------------------------------------------------------------
  // 1. 未出力変更カウンター（右下フッター内に控えめに表示）
  // -----------------------------------------------------------------------
  window.markPendingChanges = function (delta = 1) {
    pendingChangesCount = Math.max(1, pendingChangesCount + (Number(delta) || 1));
    if (typeof setHasUnexportedLocalEdits === 'function') setHasUnexportedLocalEdits(true);
    if (typeof saveStateToLocal === 'function') saveStateToLocal(true);
    updatePendingChangesUI();
  };

  window.clearPendingChanges = function () {
    pendingChangesCount = 0;
    if (typeof setHasUnexportedLocalEdits === 'function') setHasUnexportedLocalEdits(false);
    updatePendingChangesUI();
  };

  window.dismissPendingChangesBar = function () {
    setHidden('pendingChangesBar', true);
  };

  function updatePendingChangesUI() {
    const bar = el('pendingChangesBar');
    const cntEl = el('pendingChangesCountText');
    if (cntEl) cntEl.textContent = String(pendingChangesCount);
    if (bar) bar.classList.toggle('hidden', pendingChangesCount <= 0);
  }

  window.addEventListener('beforeunload', (e) => {
    if (pendingChangesCount > 0) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  function wrapExportFunctions() {
    if (typeof window.exportStateJson === 'function') {
      const origExport = window.exportStateJson;
      window.exportStateJson = function () {
        origExport.apply(this, arguments);
        clearPendingChanges();
      };
    }
    if (typeof window.saveToProjectFolder === 'function') {
      const origFolder = window.saveToProjectFolder;
      window.saveToProjectFolder = async function () {
        await origFolder.apply(this, arguments);
        clearPendingChanges();
      };
    }
    if (typeof window.reloadHostedDefaultData === 'function') {
      const origReload = window.reloadHostedDefaultData;
      window.reloadHostedDefaultData = async function () {
        await origReload.apply(this, arguments);
        clearPendingChanges();
      };
    }
    if (typeof window.clearEditThumb === 'function') {
      const origClearThumb = window.clearEditThumb;
      window.clearEditThumb = function () {
        origClearThumb.apply(this, arguments);
        refreshVideoUrlAutoPreview();
      };
    }
  }

  // -----------------------------------------------------------------------
  // 2. モーダルDOM（新規登録 ＆ 既存データ検索・編集 統合モーダル）
  // -----------------------------------------------------------------------
  function upgradeEditModalDom() {
    const modal = el('editModal');
    if (!modal) return;

    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-purple-100 overflow-hidden" onclick="event.stopPropagation()">
        <!-- ヘッダー：新規登録 ⇄ 既存データ編集 切替 -->
        <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-slate-100 bg-purple-50/60 shrink-0">
          <div class="flex flex-wrap items-center gap-2.5">
            <div class="seg-wrap">
              <button type="button" id="modalRootBtn-create" onclick="switchModalRootMode('create')" class="seg-btn-on">＋ 新規登録</button>
              <button type="button" id="modalRootBtn-finder" onclick="switchModalRootMode('finder')" class="seg-btn-off">✎ データ編集</button>
            </div>
            <span id="editModalHeading" class="hidden text-xs font-bold text-slate-500"></span>
            <span id="createSessionBadge" class="hidden px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold"></span>
          </div>
          <button type="button" onclick="closeEditModal()" class="w-8 h-8 rounded-full hover:bg-purple-100 text-slate-500 font-bold text-lg flex items-center justify-center cursor-pointer">×</button>
        </div>

        <!-- 既存データ検索ビュー（データ編集モード時） -->
        <div id="editFinderView" class="hidden flex-1 flex flex-col min-h-0 overflow-hidden">
          <div class="px-4 py-3 border-b border-slate-100 space-y-2.5 shrink-0">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div id="finderKindTabsBar" class="seg-wrap">
                <button type="button" id="finderKindTab-stream" onclick="setFinderKind('stream')" class="seg-btn-on">Streaming</button>
                <button type="button" id="finderKindTab-setlist" onclick="setFinderKind('setlist')" class="seg-btn-off">Setlist</button>
                <button type="button" id="finderKindTab-event" onclick="setFinderKind('event')" class="seg-btn-off">Event</button>
                <button type="button" id="finderKindTab-full" onclick="setFinderKind('full')" class="seg-btn-off">Full</button>
                <button type="button" id="finderKindTab-short" onclick="setFinderKind('short')" class="seg-btn-off">Short</button>
                <button type="button" id="finderKindTab-release" onclick="setFinderKind('release')" class="seg-btn-off">Release</button>
                <button type="button" id="finderKindTab-youtube" onclick="setFinderKind('youtube')" class="seg-btn-off">Youtube</button>
                <button type="button" id="finderKindTab-record" onclick="setFinderKind('record')" class="seg-btn-off">Record</button>
                <button type="button" id="finderKindTab-notice" onclick="setFinderKind('notice')" class="seg-btn-off">メンテ・備考</button>
                <button type="button" id="finderKindTab-collab" onclick="setFinderKind('collab')" class="seg-btn-off">表記ゆれ修正</button>
              </div>
              <span id="finderCountBadge" class="text-[11px] font-bold text-slate-400 font-mono">0件</span>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <div id="variantFixSubModeWrap" class="hidden seg-wrap-sm seg-wrap-nowrap shrink-0">
                <button type="button" id="varSubBtn-collab" onclick="setVariantFixSubMode('collab')" class="seg-sm-on">コラボ名</button>
                <button type="button" id="varSubBtn-song" onclick="setVariantFixSubMode('song')" class="seg-sm-off">曲名</button>
                <button type="button" id="varSubBtn-credit" onclick="setVariantFixSubMode('credit')" class="seg-sm-off">クレジット</button>
              </div>
              <div id="creditVariantRoleWrap" class="hidden seg-wrap-sm seg-wrap-nowrap shrink-0" title="担当パートで絞り込み">
                <button type="button" id="crVarRoleBtn-all" onclick="setCreditVariantRoleFilter('all')" class="seg-sm-on">すべて</button>
                <button type="button" id="crVarRoleBtn-music" onclick="setCreditVariantRoleFilter('music')" class="seg-sm-off">Music</button>
                <button type="button" id="crVarRoleBtn-illustration" onclick="setCreditVariantRoleFilter('illustration')" class="seg-sm-off">Illust</button>
                <button type="button" id="crVarRoleBtn-movie" onclick="setCreditVariantRoleFilter('movie')" class="seg-sm-off">Movie</button>
                <button type="button" id="crVarRoleBtn-mix" onclick="setCreditVariantRoleFilter('mix')" class="seg-sm-off">MIX</button>
              </div>
              <select id="finderYearSelect" onchange="renderEditFinderList()" class="px-2.5 py-1.5 rounded-xl border border-purple-200 text-xs font-bold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer"></select>
              <input id="finderSearchInput" type="text" oninput="renderEditFinderList()" placeholder="タイトル・日付・タグで検索..." class="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl border border-purple-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-400" />
              <select id="collabMergeSortSelect" onchange="onCollabMergeSortChange(this.value)" class="hidden px-2.5 py-1.5 rounded-[3px] border border-purple-200 text-xs font-bold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer">
                <option value="variant">表記ゆれ候補を優先</option>
                <option value="count">件数・回数が多い順</option>
                <option value="name">名前順（五十音・ABC）</option>
              </select>
              <label id="finderNoThumbWrap" class="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer select-none whitespace-nowrap">
                <input id="finderNoThumbOnly" type="checkbox" onchange="renderEditFinderList()" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer" />
                <span>サムネ未設定</span>
              </label>
              <label id="finderNoStreamUrlWrap" class="hidden inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer select-none whitespace-nowrap" title="配信アーカイブURLが未設定の枠のみ表示">
                <input id="finderNoStreamUrlOnly" type="checkbox" onchange="renderEditFinderList()" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer" />
                <span>URL未設定</span>
              </label>
              <label id="finderNoVideoTimeWrap" class="hidden inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer select-none whitespace-nowrap" title="投稿時刻（HH:MM）が未設定の動画のみ表示">
                <input id="finderNoVideoTimeOnly" type="checkbox" onchange="renderEditFinderList()" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer" />
                <span>時刻未設定</span>
              </label>
              <label id="finderNoOrderWrap" class="hidden inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer select-none whitespace-nowrap" title="曲順が入っていない曲を含むセットリスト枠のみ表示">
                <input id="finderNoOrderOnly" type="checkbox" onchange="renderEditFinderList()" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer" />
                <span>曲順未入力</span>
              </label>
              <select id="finderYtChannelSelect" onchange="renderEditFinderList()" class="hidden px-2 py-1.5 rounded-xl border border-purple-200 text-xs font-bold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer">
                <option value="all">全チャンネル</option>
                <option value="雪見サブ">雪見サブ</option>
                <option value="モノパレ">モノパレ</option>
                <option value="モノパレサブ">モノパレサブ</option>
                <option value="other">その他・出演</option>
              </select>
              <select id="finderYtCategorySelect" onchange="renderEditFinderList()" class="hidden px-2 py-1.5 rounded-xl border border-purple-200 text-xs font-bold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer" title="主要な分類で絞り込み">
                <option value="all">全分類</option>
                <option value="kind:動画">動画（すべて）</option>
                <option value="cat:実写動画">├ 実写動画</option>
                <option value="cat:ライブ映像">├ ライブ映像</option>
                <option value="cat:配信">├ 配信</option>
                <option value="kind:Teaser">Teaser</option>
                <option value="kind:Short">Short</option>
                <option value="cat:オリジナル">オリジナル</option>
                <option value="cat:歌ってみた">歌ってみた</option>
              </select>
              <select id="finderYtExclSelect" onchange="renderEditFinderList()" class="hidden px-2 py-1.5 rounded-xl border border-purple-200 text-xs font-bold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer">
                <option value="all">すべて表示</option>
                <option value="active">表示中のみ</option>
                <option value="excluded">除外済のみ</option>
              </select>
              <button type="button" id="finderStreamLinkModeBtn" onclick="toggleFinderStreamLinkMode()" class="px-2.5 py-1.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 cursor-pointer whitespace-nowrap" title="取り直し枠・接続エラーつなぎ直し枠を複数選択してリンク付けします">🔗 枠リンク</button>
              <button type="button" id="finderStreamSeriesModeBtn" onclick="toggleFinderStreamSeriesMode()" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 cursor-pointer whitespace-nowrap" title="ゲームタイトル・企画シリーズの手動割り当て・統合・改名を行います"><svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg><span>シリーズ編集</span></button>
            </div>

            <!-- Youtube 専用：データ編集内での除外一括チェック操作バー -->
            <div id="finderYoutubeBulkBar" class="hidden py-1.5 px-2.5 rounded-[3px] bg-purple-50/70 border border-purple-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span class="font-bold text-slate-600">左のチェックボックスで一覧・カレンダー表示から除外できます</span>
              <div class="flex items-center gap-1.5 ml-auto">
                <button type="button" onclick="bulkSetFinderYoutubeExcluded(true)" class="px-2 py-0.5 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10.5px] font-bold cursor-pointer whitespace-nowrap">表示中を一括除外</button>
                <button type="button" onclick="bulkSetFinderYoutubeExcluded(false)" class="px-2 py-0.5 rounded-[3px] border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10.5px] font-bold cursor-pointer whitespace-nowrap">一括解除</button>
              </div>
            </div>

            <!-- Streaming 専用：一覧からの複数枠一括リンク設定バー -->
            <div id="finderStreamLinkPanel" class="hidden p-2.5 rounded-[3px] bg-purple-50/70 border border-purple-200 space-y-1.5 text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span id="finderStreamLinkSummary" class="text-[11px] font-bold text-slate-700">リンクしたい配信枠（part1・part2やつなぎ直し枠）に2件以上チェックを入れてください</span>
                <div class="flex items-center gap-1.5 ml-auto">
                  <button type="button" onclick="clearFinderStreamLinkSelection()" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white text-[10.5px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer">選択クリア</button>
                  <button type="button" onclick="unlinkSelectedFinderStreams()" class="px-2.5 py-1 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[10.5px] font-bold text-rose-600 cursor-pointer">リンク解除</button>
                  <button type="button" onclick="linkSelectedFinderStreams()" class="px-3 py-1 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold cursor-pointer">選択枠をリンク</button>
                </div>
              </div>
            </div>

            <!-- Streaming 専用：シリーズ一括編集 ＆ 配信枠（シリーズ / それ以外）振り分けパネル -->
            <div id="finderStreamSeriesPanel" class="hidden p-2.5 rounded-[3px] bg-purple-50/70 border border-purple-200 space-y-2 text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="seg-wrap-sm">
                  <button type="button" id="fSerSubBtn-groups" onclick="setFinderSeriesEditSubMode('groups')" class="seg-sm-on">シリーズ一覧（一括削除・統合）</button>
                  <button type="button" id="fSerSubBtn-streams" onclick="setFinderSeriesEditSubMode('streams')" class="seg-sm-off">配信枠ごと（シリーズ / それ以外）</button>
                </div>
                <span class="text-[10px] text-slate-400">※シリーズ削除を行っても配信ログ自体は消えません（それ以外になります）</span>
              </div>

              <!-- モードA：シリーズ単位での一括削除・統合・区分変更ツールバー -->
              <div id="finderSeriesGroupsToolbar" class="space-y-2 pt-1.5 border-t border-purple-200/60">
                <div class="flex flex-wrap items-center justify-between gap-1.5">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <select id="finderSeriesGroupFilterSelect" onchange="onFinderSeriesGroupFilterChange(this.value)" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white text-[11px] font-bold text-purple-900 cursor-pointer">
                      <option value="all">すべてのシリーズ</option>
                      <option value="game">ゲームのみ</option>
                      <option value="project">企画のみ</option>
                      <option value="excluded">除外済（復元）</option>
                    </select>
                    <select id="finderSeriesGroupSortSelect" onchange="onFinderSeriesGroupSortChange(this.value)" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white text-[11px] font-bold text-slate-700 cursor-pointer">
                      <option value="latest">最終配信：新しい順</option>
                      <option value="count_desc">枠数：多い順</option>
                      <option value="count_asc">枠数：少ない順</option>
                      <option value="hours">合計時間：長い順</option>
                      <option value="name">シリーズ名順</option>
                    </select>
                    <span id="finderSeriesGroupsSummary" class="text-[10.5px] font-bold text-slate-600 ml-0.5">削除・統合したいシリーズにチェックを入れてください</span>
                  </div>
                  <div class="flex flex-wrap items-center gap-1 shrink-0 ml-auto">
                    <button type="button" onclick="selectAllVisibleFinderSeriesGroups()" class="px-2 py-0.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">表示中を全選択</button>
                    <button type="button" onclick="clearFinderSeriesGroupsSelection()" class="px-2 py-0.5 rounded-[3px] border border-slate-200 bg-white text-[10.5px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer whitespace-nowrap">選択クリア</button>
                  </div>
                </div>

                <div id="finderSeriesGroupsNormalActions" class="flex flex-wrap items-center gap-1.5">
                  <button type="button" onclick="bulkDeleteSelectedFinderSeriesGroups()" class="px-3 py-1 rounded-[3px] border border-rose-300 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0" title="チェックしたシリーズをシリーズ一覧から外し、それ以外の配信に戻します">選択シリーズを一括削除</button>
                  <button type="button" onclick="bulkSetFinderSeriesGroupsCat('game')" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-cyan-700 cursor-pointer whitespace-nowrap shrink-0">ゲームに変更</button>
                  <button type="button" onclick="bulkSetFinderSeriesGroupsCat('project')" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-pink-700 cursor-pointer whitespace-nowrap shrink-0">企画に変更</button>
                  <input id="finderSeriesGroupMergeInput" type="text" list="dlStreamSeriesNames" placeholder="統合・改名後のシリーズ名（各行の「基準名」で引用可）..." class="flex-1 min-w-[160px] px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  <select id="finderSeriesGroupMergeCat" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white text-[11px] font-bold text-slate-700 cursor-pointer shrink-0">
                    <option value="">区分維持</option>
                    <option value="game">ゲーム</option>
                    <option value="project">企画</option>
                  </select>
                  <button type="button" onclick="executeFinderSeriesGroupsMerge()" class="px-2.5 py-1 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0">一括統合・改名</button>
                </div>

                <div id="finderSeriesGroupsExcludedActions" class="hidden flex items-center justify-between gap-2">
                  <span class="text-[11px] font-bold text-slate-600">シリーズから外した項目です。チェックして復元すると再びシリーズとして表示されます。</span>
                  <button type="button" onclick="bulkRestoreSelectedFinderSeriesGroups()" class="px-3 py-1 rounded-[3px] bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0">選択項目を一括復元</button>
                </div>
              </div>

              <!-- モードB：配信枠ごとの「シリーズ / それ以外」振り分けツールバー -->
              <div id="finderSeriesStreamsToolbar" class="hidden space-y-2 pt-1.5 border-t border-purple-200/60">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5 flex-1 min-w-[200px]">
                    <span class="text-[11px] font-bold text-slate-600 shrink-0">区分絞り込み:</span>
                    <select id="finderSeriesFilterSelect" onchange="onFinderSeriesFilterChange(this.value)" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white text-[11px] font-bold text-purple-900 cursor-pointer max-w-[260px]"></select>
                    <span id="finderStreamSeriesSummary" class="text-[10.5px] font-bold text-slate-500 ml-1">変更したい配信枠にチェックを入れてください</span>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="selectAllVisibleFinderStreamSeries()" class="px-2 py-0.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer">表示中を全選択</button>
                    <button type="button" onclick="clearFinderStreamSeriesSelection()" class="px-2 py-0.5 rounded-[3px] border border-slate-200 bg-white text-[10.5px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer">選択クリア</button>
                  </div>
                </div>

                <div id="finderSeriesRenameBar" class="hidden pt-1.5 border-t border-purple-200/60 flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                  <span class="text-[10.5px] font-bold text-purple-800 shrink-0">選択中シリーズ:</span>
                  <input id="finderSeriesRenameInput" type="text" list="dlStreamSeriesNames" placeholder="新しいシリーズ名（既存名を入れると統合）" class="flex-1 min-w-[140px] px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  <select id="finderSeriesRenameCat" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white text-[11px] font-bold text-slate-700 cursor-pointer shrink-0">
                    <option value="game">ゲーム</option>
                    <option value="project">企画</option>
                  </select>
                  <button type="button" onclick="applyFinderSeriesGroupRename()" class="px-2.5 py-1 rounded-[3px] bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0">名前・区分を変更</button>
                  <button type="button" onclick="deleteCurrentFilteredStreamSeriesGroup()" class="px-2.5 py-1 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0" title="このシリーズを一覧から外し、それ以外の配信に戻します">シリーズ削除</button>
                </div>

                <div class="pt-1.5 border-t border-purple-200/60 flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                  <input id="finderSeriesAssignInput" type="text" list="dlStreamSeriesNames" placeholder="割り当てるシリーズ名を入力または候補から選択..." class="flex-1 min-w-[150px] px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  <select id="finderSeriesAssignCat" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white text-[11px] font-bold text-slate-700 cursor-pointer shrink-0">
                    <option value="">区分：自動</option>
                    <option value="game">ゲーム</option>
                    <option value="project">企画</option>
                  </select>
                  <button type="button" onclick="assignSeriesToSelectedFinderStreams()" class="px-3 py-1 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0">シリーズに設定</button>
                  <button type="button" onclick="excludeSelectedFinderStreamsFromSeries()" class="px-2 py-1 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[10.5px] font-bold text-rose-600 cursor-pointer whitespace-nowrap shrink-0" title="チェックした配信枠をシリーズから外し、それ以外にします">それ以外にする</button>
                  <button type="button" onclick="resetSelectedFinderStreamsSeries()" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-bold text-slate-600 cursor-pointer whitespace-nowrap shrink-0" title="手動設定を解除して自動判定に戻します">自動に戻す</button>
                </div>
              </div>
            </div>

            <!-- 表記ゆれ修正専用（コラボ名 / セトリ曲名 共通）：候補チップ ＆ 一括統一フォーム -->
            <div id="collabMergePanel" class="hidden space-y-2 pt-0.5">
              <div id="collabVariantGroupsWrap" class="hidden flex flex-wrap items-center gap-1.5"></div>
              <div class="p-2.5 rounded-[3px] bg-purple-50/60 border border-purple-200 space-y-2 text-xs">
                <div class="flex items-center justify-between gap-2 text-[11px]">
                  <span id="collabMergeSelectionSummary" class="font-bold text-slate-600 truncate">変更・統一したい項目にチェックを入れてください（複数選択可）</span>
                  <button type="button" id="collabMergeClearSelBtn" onclick="clearCollabMergeSelection()" class="hidden text-[10.5px] font-bold text-slate-500 hover:text-purple-700 underline cursor-pointer shrink-0">選択解除</button>
                </div>
                <div class="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                  <input id="collabMergeTargetInput" type="text" list="dlCollabPartners" oninput="onCollabMergeTargetManualInput()" placeholder="統一後の名前を入力（各行の「基準にする」で引用可）" class="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-[3px] border border-purple-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  <button type="button" onclick="executeCollabNameMerge()" class="px-3.5 py-1.5 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0">一括統一</button>
                  <button type="button" id="collabMergeDeleteSelBtn" onclick="deleteSelectedCollabNames()" class="px-2.5 py-1.5 rounded-[3px] bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0" title="チェックしたコラボ名を全データのコラボ欄から消去">選択名を削除</button>
                </div>
              </div>
            </div>
          </div>

          <div id="finderResultsList" class="flex-1 overflow-y-auto custom-scroll divide-y divide-slate-100 px-4 py-1 text-xs"></div>

          <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
            <span id="finderFooterHintText">編集したい項目をクリックしてください</span>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="saveToProjectFolder()" class="px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-purple-100 border border-purple-200 text-indigo-700 font-bold cursor-pointer">フォルダ保存</button>
              <button type="button" onclick="exportStateJson()" class="px-2.5 py-1 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold cursor-pointer">JSON出力</button>
            </div>
          </div>
        </div>

        <!-- フォームビュー（新規登録 ＆ 個別編集 共通） -->
        <div id="editFormView" class="flex-1 flex flex-col min-h-0 overflow-hidden">
          <!-- 新規登録時の種別タブ -->
          <div id="createKindTabsWrap" class="px-4 py-2.5 border-b border-slate-100 shrink-0">
            <div id="createKindTabsBar" class="seg-wrap">
              <button type="button" id="createKindTab-stream" onclick="switchCreateModalKind('stream')" class="seg-btn-on">Streaming</button>
              <button type="button" id="createKindTab-setlist" onclick="switchCreateModalKind('setlist')" class="seg-btn-off">Setlist</button>
              <button type="button" id="createKindTab-event" onclick="switchCreateModalKind('event')" class="seg-btn-off">Event</button>
              <button type="button" id="createKindTab-full" onclick="switchCreateModalKind('full')" class="seg-btn-off">Full</button>
              <button type="button" id="createKindTab-short" onclick="switchCreateModalKind('short')" class="seg-btn-off">Short</button>
              <button type="button" id="createKindTab-release" onclick="switchCreateModalKind('release')" class="seg-btn-off">Release</button>
              <button type="button" id="createKindTab-youtube" onclick="switchCreateModalKind('youtube')" class="seg-btn-off">Youtube</button>
              <button type="button" id="createKindTab-record" onclick="switchCreateModalKind('record')" class="seg-btn-off">Record</button>
              <button type="button" id="createKindTab-notice" onclick="switchCreateModalKind('notice')" class="seg-btn-off">メンテ・備考</button>
            </div>
          </div>

          <!-- 検索一覧から編集を開いた時の戻るバー -->
          <div id="editBackToFinderBar" class="hidden px-4 py-2 border-b border-slate-100 flex items-center justify-between text-xs shrink-0">
            <button type="button" onclick="returnToEditFinder()" class="font-bold text-purple-700 hover:underline cursor-pointer">← 検索一覧に戻る</button>
            <span id="editingTargetKindBadge" class="text-[11px] font-bold text-slate-500"></span>
          </div>

          <!-- スクロール可能な入力フォーム本体 -->
          <div class="p-4 sm:p-5 space-y-3 text-xs overflow-y-auto custom-scroll flex-1">
            <!-- サンプルデータ表示中の誤混入防止バナー -->
            <div id="editSampleWarnBanner" class="hidden rounded-xl p-2.5 bg-amber-50 border border-amber-200/70 text-amber-700 space-y-1.5">
              <div class="font-bold text-[11px]">現在サンプルデータが表示されています</div>
              <div class="text-[10px] leading-relaxed">既存の <span class="font-mono font-bold">default_data.json</span> に追記したい場合は、登録前に読み込んでください。</div>
              <div>
                <input id="modalPreloadJsonInput" type="file" accept=".json,.xlsx,.csv" multiple class="hidden" onchange="onModalPreloadFiles(this)" />
                <button type="button" onclick="document.getElementById('modalPreloadJsonInput').click()" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-800 font-bold text-[10px] hover:bg-amber-100/50 cursor-pointer">default_data.json を読み込む</button>
              </div>
            </div>

            <!-- 日付・時刻・配信時間（全角・半角どちらでも入力可 → 自動で半角に統一） -->
            <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div id="editDateCol" class="sm:col-span-5">
                <label id="editFieldDateLabel" class="block font-bold text-slate-600 mb-1">日付</label>
                <div class="relative flex items-center">
                  <input id="editFieldDate" type="text" inputmode="numeric" autocomplete="off" placeholder="2026/12/30" class="w-full pl-2.5 pr-8 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono" title="全角・半角どちらでも入力可（例: 2026/12/30, 20261230）" />
                  <button type="button" onclick="openEditNativePicker('editFieldDate', 'editFieldDateNativePicker', 'date')" class="absolute right-2 text-slate-400 hover:text-purple-600 cursor-pointer p-0.5" title="カレンダーから選択" tabindex="-1">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  </button>
                  <input id="editFieldDateNativePicker" type="date" tabindex="-1" class="absolute right-1 bottom-1 w-0 h-0 opacity-0 pointer-events-none" onchange="onEditNativePickerChange('editFieldDate', this, 'date')" />
                </div>
              </div>
              <div id="editTimeCol" class="sm:col-span-3 hidden">
                <div class="flex items-center justify-between gap-1 mb-1">
                  <label id="editFieldTimeLabel" class="block font-bold text-slate-600">開始時刻</label>
                  <button type="button" id="editClearTimeBtn" onclick="clearEditVideoTime()" class="hidden text-[10px] font-bold text-slate-400 hover:text-rose-600 cursor-pointer">クリア</button>
                </div>
                <div class="relative flex items-center">
                  <input id="editFieldTime" type="text" inputmode="numeric" autocomplete="off" placeholder="21:00" value="21:00" class="w-full pl-2.5 pr-7 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono" title="全角・半角どちらでも入力可（例: 21:30, ２１：３０, 2130）" />
                  <button type="button" onclick="openEditNativePicker('editFieldTime', 'editFieldTimeNativePicker', 'time')" class="absolute right-2 text-slate-400 hover:text-purple-600 cursor-pointer p-0.5" title="時刻を選択" tabindex="-1">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  </button>
                  <input id="editFieldTimeNativePicker" type="time" step="60" tabindex="-1" class="absolute right-1 bottom-1 w-0 h-0 opacity-0 pointer-events-none" onchange="onEditNativePickerChange('editFieldTime', this, 'time')" />
                </div>
              </div>
              <div id="editDurationCol" class="sm:col-span-4 hidden">
                <label class="block font-bold text-slate-600 mb-1" title="全角数字や 1:46:12 / １：４６：１２ の一括入力・貼り付けにも対応">配信時間 (時:分:秒)</label>
                <div class="flex items-center gap-1">
                  <input id="editDurH" type="text" inputmode="numeric" autocomplete="off" placeholder="0" onpaste="onEditDurationPaste(event)" class="w-full px-1.5 py-1.5 rounded-xl border border-purple-200 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-400" title="時間（全角・半角可）" />
                  <span class="font-bold text-slate-400">:</span>
                  <input id="editDurM" type="text" inputmode="numeric" autocomplete="off" placeholder="00" onpaste="onEditDurationPaste(event)" class="w-full px-1.5 py-1.5 rounded-xl border border-purple-200 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-400" title="分（全角・半角可）" />
                  <span class="font-bold text-slate-400">:</span>
                  <input id="editDurS" type="text" inputmode="numeric" autocomplete="off" placeholder="00" onpaste="onEditDurationPaste(event)" class="w-full px-1.5 py-1.5 rounded-xl border border-purple-200 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-400" title="秒（全角・半角可）" />
                </div>
              </div>
            </div>

            <!-- Setlist 専用：配信 / LIVE タイトル -->
            <div id="editStreamTitleWrap" class="hidden">
              <label class="block font-bold text-slate-600 mb-1">配信 / LIVE タイトル</label>
              <input id="editFieldStreamTitle" type="text" list="dlStreamLiveTitles" placeholder="例：【歌枠】夜まったり歌枠" class="w-full px-3 py-2 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
            </div>

            <!-- タイトル / 曲名 -->
            <div id="editSingleTitleWrap">
              <label id="editFieldTitleLabel" class="block font-bold text-slate-600 mb-1">タイトル</label>
              <input id="editFieldTitle" type="text" oninput="onEditTitleInput()" placeholder="タイトルを入力..." class="w-full px-3 py-2 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
            </div>

            <!-- Setlist 新規登録・セッション編集共通：複数曲ビルダー（候補選択・曲順手打ち対応） -->
            <div id="editBulkSongsWrap" class="hidden space-y-2">
              <div id="slBuilderRoot" class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <label id="slBuilderListHeading" class="font-bold text-slate-600">歌唱曲リスト</label>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <button type="button" id="slBuilderCopyTitleBtn" onclick="fillFirstTrackFromReleaseTitle()" class="hidden px-2 py-0.5 rounded-[3px] border border-fuchsia-200 bg-fuchsia-50 hover:bg-fuchsia-100 text-[10.5px] font-bold text-fuchsia-800 cursor-pointer" title="Single等の場合に上のリリース名を1曲目へコピーします">タイトルを1曲目に反映</button>
                    <button type="button" id="slBuilderToggleAllCommentsBtn" onclick="toggleAllReleaseTrackComments()" class="hidden px-2 py-0.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-800 cursor-pointer" title="全収録曲の曲ごとコメント入力欄を一括で表示・非表示します">💬 曲コメント欄</button>
                    <button type="button" onclick="autoNumberSlBuilderRows()" class="px-2 py-0.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-800 cursor-pointer" title="上から1, 2, 3...と連番を入力">1から連番</button>
                    <button type="button" onclick="clearSlBuilderOrders()" class="px-2 py-0.5 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-50 text-[10.5px] font-bold text-slate-500 cursor-pointer" title="すべての曲順を空欄（曲順なし）にする">曲順クリア</button>
                    <button type="button" onclick="clearAllSlBuilderRows()" class="px-2 py-0.5 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[10.5px] font-bold text-rose-600 cursor-pointer" title="入力中の曲リストをすべて一括消去して空にします">曲一括消去</button>
                    <button type="button" onclick="toggleSlBuilderPastePanel()" class="px-2 py-0.5 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-[10.5px] font-bold text-purple-800 cursor-pointer">テキスト一括貼付</button>
                  </div>
                </div>
                <div id="slBuilderPastePanel" class="hidden p-2.5 rounded-[4px] bg-slate-50 border border-purple-200/80 space-y-1.5">
                  <textarea id="slBuilderPasteInput" rows="3" placeholder="1行に1曲ずつ貼り付け（例：「1. 少女レイ」「EN1. 夏の半券」のように番号付きで貼ると曲順もそのまま反映されます）" class="w-full px-2.5 py-1.5 border border-purple-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-400"></textarea>
                  <div class="flex flex-wrap justify-end gap-1.5">
                    <button type="button" onclick="toggleSlBuilderPastePanel(false)" class="px-2.5 py-1 rounded-[3px] border border-slate-200 bg-white text-[11px] font-bold text-slate-600 cursor-pointer">閉じる</button>
                    <button type="button" onclick="applySlBuilderBulkPaste(true)" class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-[11px] font-bold cursor-pointer" title="既存の曲リストを消去して貼り付けた曲で置き換えます">上書きで反映</button>
                    <button type="button" onclick="applySlBuilderBulkPaste(false)" class="px-2.5 py-1 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold cursor-pointer" title="既存の曲リストの末尾に追加します">行リストに反映</button>
                  </div>
                </div>
                <div id="slBuilderRowsWrap" class="space-y-1.5"></div>
                <div class="flex items-center pt-0.5">
                  <button type="button" onclick="addSlBuilderRow(true)" class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-[11px] font-bold text-purple-800 cursor-pointer">＋ 曲を追加</button>
                </div>
              </div>
            </div>

            <!-- 種別 / タグ ＋ クイック選択ピル（Recordは種別分け不要のため非表示） -->
            <div id="editTagSectionWrap">
              <label id="editFieldTagLabel" class="block font-bold text-slate-600 mb-1">種別 / タグ</label>
              <input id="editFieldTags" type="text" oninput="onEditTagsManualInput()" class="w-full px-3 py-2 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
              <div id="editQuickTagPills" class="flex flex-wrap gap-1 mt-1.5"></div>
            </div>

            <!-- Youtube 専用：動画区分・主要分類（動画 / 実写動画 / Teaser / Short / ライブ映像 / 配信 / オリジナル / 歌ってみた） -->
            <div id="editYoutubeKindWrap" class="hidden">
              <label class="block font-bold text-slate-600 mb-1">区分・主要分類</label>
              <div class="seg-wrap">
                <button type="button" id="editYtKindBtn-video" onclick="setEditYoutubeKind('動画', true)" class="seg-btn-on">動画</button>
                <button type="button" id="editYtKindBtn-liveaction" onclick="setEditYoutubeKind('実写動画', true)" class="seg-btn-off">実写動画</button>
                <button type="button" id="editYtKindBtn-teaser" onclick="setEditYoutubeKind('Teaser', true)" class="seg-btn-off">Teaser</button>
                <button type="button" id="editYtKindBtn-short" onclick="setEditYoutubeKind('Short', true)" class="seg-btn-off">Short</button>
                <button type="button" id="editYtKindBtn-livemovie" onclick="setEditYoutubeKind('ライブ映像', true)" class="seg-btn-off">ライブ映像</button>
                <button type="button" id="editYtKindBtn-stream" onclick="setEditYoutubeKind('配信', true)" class="seg-btn-off">配信</button>
                <button type="button" id="editYtKindBtn-orig" onclick="setEditYoutubeKind('オリジナル', true)" class="seg-btn-off">オリジナル</button>
                <button type="button" id="editYtKindBtn-cover" onclick="setEditYoutubeKind('歌ってみた', true)" class="seg-btn-off">歌ってみた</button>
              </div>
            </div>

            <!-- Streaming / Short / Setlist 用：複数人コラボ選択・入力欄 -->
            <div id="editCollabPartnerWrap" class="hidden">
              <div class="flex items-center justify-between gap-2 mb-1">
                <label id="editFieldCollabLabel" class="block font-bold text-slate-600">コラボ（複数人選択・カンマ区切り可・ソロ時は空欄）</label>
                <button type="button" id="collabCandDeleteToggleBtn" onclick="toggleCollabCandidateDeleteMode()" class="hidden px-2 py-0.5 rounded-[3px] border border-slate-200 bg-white hover:bg-rose-50 text-[10px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer whitespace-nowrap">登録名の削除</button>
              </div>
              <div class="flex items-center gap-1.5">
                <div class="relative flex-1 min-w-0">
                  <input id="editFieldCollab" type="text" autocomplete="off" placeholder="例：青木葉, ふぉるて（複数人を候補から連続選択可）" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
                <button type="button" id="editApplyCollabAllBtn" onclick="applySessionCollabToAllSlRows()" class="hidden px-2.5 py-1.5 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-[11px] font-bold text-purple-800 cursor-pointer whitespace-nowrap" title="入力したコラボを上の全曲欄に一括反映">全曲に反映</button>
              </div>
              <div id="editCollabQuickPills" class="flex flex-wrap items-center gap-1 mt-1.5"></div>
            </div>

            <!-- Event 専用：リアル / オンライン形式切替 -->
            <div id="editChannelWrap" class="hidden">
              <label class="block font-bold text-slate-600 mb-1">開催形式</label>
              <div class="seg-wrap">
                <button type="button" id="editChBtn-real" onclick="setEditEventChannel('リアル', true)" class="seg-btn-on">リアル</button>
                <button type="button" id="editChBtn-online" onclick="setEditEventChannel('オンライン', true)" class="seg-btn-off">オンライン</button>
              </div>
            </div>

            <!-- Full / Short 専用：URL・媒体・クレジット -->
            <div id="editVideoFieldsWrap" class="hidden space-y-2.5 pt-2 border-t border-slate-100">
              <div>
                <label id="editFieldUrlLabel" class="block font-bold text-slate-600 mb-1">動画URL（YouTube / ニコニコはサムネ自動取得・未入力の投稿時刻はbat実行時に自動追加）</label>
                <input id="editFieldUrl" type="url" oninput="onEditVideoUrlInput()" placeholder="https://www.youtube.com/watch?v=... / https://www.nicovideo.jp/watch/sm..." class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono text-[11px]" />
              </div>

              <div id="editMusicPlatformGrid" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="block font-bold text-slate-600 mb-1">Music</label>
                  <div class="relative">
                    <input id="editFieldComposer" type="text" autocomplete="off" placeholder="複数はカンマ区切り" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  </div>
                </div>
                <div>
                  <label class="block font-bold text-slate-600 mb-1">投稿媒体</label>
                  <input id="editFieldPlatform" type="text" oninput="onEditPlatformManualInput()" placeholder="YouTube" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  <div id="editPlatformPills" class="flex flex-wrap gap-1 mt-1"></div>
                </div>
              </div>

              <div id="editOrigUrlWrap">
                <label class="block font-bold text-slate-600 mb-1">本家URL（任意・インデックスの楽曲カルテに表示）</label>
                <input id="editFieldOrigUrl" type="url" placeholder="https://www.youtube.com/watch?v=... / https://www.nicovideo.jp/watch/sm..." class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono text-[11px]" />
              </div>

              <div id="editFullCreditsWrap" class="hidden space-y-2.5">
                <div>
                  <div class="flex items-center justify-between gap-2 mb-1">
                    <label class="block font-bold text-slate-600">Vocal（雪見＋コラボ時は複数選択可）</label>
                    <button type="button" id="vocalCandDeleteToggleBtn" onclick="toggleCollabCandidateDeleteMode()" class="hidden px-2 py-0.5 rounded-[3px] border border-slate-200 bg-white hover:bg-rose-50 text-[10px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer whitespace-nowrap">登録名の削除</button>
                  </div>
                  <div class="relative">
                    <input id="editFieldVocal" type="text" autocomplete="off" placeholder="雪見（コラボ時は 雪見, 相手名）" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  </div>
                  <div id="editVocalQuickPills" class="flex flex-wrap items-center gap-1 mt-1.5"></div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label class="block font-bold text-slate-600 mb-1">Illust</label>
                    <div class="relative">
                      <input id="editFieldIllustrator" type="text" autocomplete="off" placeholder="Illust担当" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                    </div>
                  </div>
                  <div>
                    <label class="block font-bold text-slate-600 mb-1">Movie</label>
                    <div class="relative">
                      <input id="editFieldMovie" type="text" autocomplete="off" placeholder="Movie担当" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                    </div>
                  </div>
                  <div>
                    <label class="block font-bold text-slate-600 mb-1">MIX</label>
                    <div class="relative">
                      <input id="editFieldMix" type="text" autocomplete="off" placeholder="MIX担当" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Release 専用：特設/配信URL・ジャケットIllustration -->
            <div id="editReleaseFieldsWrap" class="hidden space-y-2.5 pt-2 border-t border-slate-100">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="block font-bold text-slate-600 mb-1">特設・配信・販売URL（任意）</label>
                  <input id="editFieldRelUrl" type="url" placeholder="https://..." class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono text-[11px]" />
                </div>
                <div>
                  <label class="block font-bold text-slate-600 mb-1">Illust（ジャケット絵師・任意）</label>
                  <div class="relative">
                    <input id="editFieldRelIllustrator" type="text" autocomplete="off" placeholder="Illust担当（複数はカンマ区切り）" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  </div>
                </div>
              </div>
            </div>

            <!-- Record 専用：期間終了日・終了時刻（複数日やメンテ時間帯などの場合のみ）・関連URL -->
            <div id="editRecordFieldsWrap" class="hidden space-y-2.5 pt-2 border-t border-slate-100">
              <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div class="sm:col-span-5">
                  <div class="flex items-center justify-between gap-1 mb-1">
                    <label class="block font-bold text-slate-600">終了日（期間記録のみ・任意）</label>
                    <button type="button" onclick="clearEditRecordEndFields()" class="text-[10px] font-bold text-slate-400 hover:text-rose-600 cursor-pointer">クリア</button>
                  </div>
                  <div class="relative flex items-center">
                    <input id="editFieldRecEndDate" type="text" inputmode="numeric" autocomplete="off" placeholder="2026/12/31" class="w-full pl-2.5 pr-8 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono" title="全角・半角どちらでも入力可" />
                    <button type="button" onclick="openEditNativePicker('editFieldRecEndDate', 'editFieldRecEndDateNativePicker', 'date')" class="absolute right-2 text-slate-400 hover:text-purple-600 cursor-pointer p-0.5" title="カレンダーから選択" tabindex="-1">
                      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    </button>
                    <input id="editFieldRecEndDateNativePicker" type="date" tabindex="-1" class="absolute right-1 bottom-1 w-0 h-0 opacity-0 pointer-events-none" onchange="onEditNativePickerChange('editFieldRecEndDate', this, 'date')" />
                  </div>
                </div>
                <div class="sm:col-span-3">
                  <label class="block font-bold text-slate-600 mb-1">終了時刻（任意）</label>
                  <div class="relative flex items-center">
                    <input id="editFieldRecEndTime" type="text" inputmode="numeric" autocomplete="off" placeholder="18:00" class="w-full pl-2.5 pr-7 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono" title="全角・半角どちらでも入力可（例: 18:00, １８：００, 1800）" />
                    <button type="button" onclick="openEditNativePicker('editFieldRecEndTime', 'editFieldRecEndTimeNativePicker', 'time')" class="absolute right-2 text-slate-400 hover:text-purple-600 cursor-pointer p-0.5" title="時刻を選択" tabindex="-1">
                      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    </button>
                    <input id="editFieldRecEndTimeNativePicker" type="time" step="60" tabindex="-1" class="absolute right-1 bottom-1 w-0 h-0 opacity-0 pointer-events-none" onchange="onEditNativePickerChange('editFieldRecEndTime', this, 'time')" />
                  </div>
                </div>
                <div class="sm:col-span-4">
                  <label class="block font-bold text-slate-600 mb-1">関連URL（任意）</label>
                  <input id="editFieldRecUrl" type="url" placeholder="https://..." class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono text-[11px]" />
                </div>
              </div>
            </div>

            <!-- 全データ種別共通：メモ欄（Record時は Memo として詳細モーダルに表示 ＋ クイック入力ボタン対応） -->
            <div id="editNoteWrap">
              <label id="editFieldNoteLabel" class="block font-bold text-slate-600 mb-1">メモ（任意）</label>
              <input id="editFieldNote" type="text" oninput="onEditNoteManualInput()" placeholder="例：記念枠・企画内容・特記事項など" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
              <div id="editRecordMemoQuickPills" class="hidden flex flex-wrap gap-1 mt-1.5"></div>
            </div>

            <!-- 単一Setlist曲編集時のワンコーラス・未歌唱フラグ -->
            <div id="editSingleOneChorusWrap" class="hidden flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1">
              <label class="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input id="editFieldOneChorus" type="checkbox" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-4 h-4 cursor-pointer" />
                <span>ワンコーラスのみ歌唱</span>
              </label>
              <label class="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer" title="コラボ歌枠などで雪見さんが歌っていない曲（回数・楽曲リストにはカウントせず、セットリスト上にのみ記録を残します）">
                <input id="editFieldNotSung" type="checkbox" class="rounded border-amber-400 text-amber-600 focus:ring-amber-400 w-4 h-4 cursor-pointer" />
                <span>未歌唱（セットリスト記録のみ）</span>
              </label>
            </div>

            <!-- 回数除外フラグ（既存機能そのまま維持） -->
            <div id="editFieldFlagWrap" class="flex items-center gap-2 pt-1">
              <input id="editFieldFlag" type="checkbox" onchange="onEditExcludeFlagChanged()" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-4 h-4 cursor-pointer" />
              <label id="editFieldFlagLabel" for="editFieldFlag" class="font-bold text-slate-700 cursor-pointer">回数カウントから除外する</label>
            </div>

            <!-- Streaming 専用：ゲーム・企画シリーズ手動設定（空欄時は自動判定） -->
            <div id="editStreamSeriesWrap" class="hidden pt-2 border-t border-slate-100 space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <label for="editFieldStreamSeries" class="inline-flex items-center gap-1.5 font-bold text-slate-600"><svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg><span>ゲーム・企画シリーズ（空欄で自動判定）</span></label>
                <span id="editStreamSeriesAutoHint" class="text-[10.5px] font-bold text-purple-600"></span>
              </div>
              <div class="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                <input id="editFieldStreamSeries" type="text" list="dlStreamSeriesNames" oninput="updateEditStreamSeriesAutoHint()" placeholder="例：ダンガンロンパ / お悩み相談 / 朝マック・実食レビュー" class="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border border-purple-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-400" />
                <select id="editFieldStreamSeriesCat" onchange="updateEditStreamSeriesAutoHint()" class="px-2.5 py-1.5 rounded-xl border border-purple-200 bg-white text-xs font-bold text-slate-700 cursor-pointer shrink-0">
                  <option value="">区分：自動</option>
                  <option value="game">ゲーム</option>
                  <option value="project">企画</option>
                </select>
              </div>
              <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer select-none">
                <input id="editFieldStreamSeriesExcl" type="checkbox" onchange="updateEditStreamSeriesAutoHint()" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer" />
                <span>シリーズに含めない（それ以外にする）</span>
              </label>
            </div>

            <!-- Streaming 専用：長時間枠取り直し・接続エラーつなぎ直しリンク設定 -->
            <div id="editStreamLinkWrap" class="hidden pt-2 border-t border-slate-100 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <label class="font-bold text-slate-600">🔗 配信リンク（枠取り直し・つなぎ直し合算用）</label>
                <span id="editStreamLinkTotalBadge" class="hidden px-2 py-0.5 rounded-[2px] text-[10.5px] font-mono font-bold stream-link-tag"></span>
              </div>
              <div id="editStreamLinkedCurrentList" class="space-y-1"></div>
              <div class="space-y-1.5">
                <input id="editStreamLinkSearchInput" type="text" oninput="renderEditStreamLinkCandidates()" placeholder="前後の配信を自動表示中（別日の配信はタイトル・日付で検索）..." class="w-full px-2.5 py-1.5 rounded-[3px] border border-purple-200 bg-white text-[11px] focus:outline-none focus:ring-2 focus:ring-purple-400" />
                <div id="editStreamLinkCandidatesList" class="max-h-32 overflow-y-auto custom-scroll divide-y divide-slate-100 border border-purple-200 rounded-[3px] bg-white text-[11px]"></div>
              </div>
            </div>

            <!-- サムネイル設定（画像未設定時は空の枠を作らない） -->
            <div id="editFieldThumbWrap" class="pt-2 border-t border-slate-100 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label id="editThumbLabel" class="block font-bold text-slate-600">サムネイル画像</label>
                <span id="editThumbDragHint" class="hidden text-[10px] font-bold text-purple-600">ドラッグで表示位置を調整</span>
              </div>
              <div id="editThumbPreviewBox" class="hidden relative w-full aspect-video rounded-none bg-slate-100 overflow-hidden flex items-center justify-center select-none"></div>
              <div class="flex flex-wrap items-center gap-1.5">
                <input id="editThumbFileInput" type="file" accept="image/*" class="hidden" onchange="onEditThumbFileSelected(this)" />
                <button type="button" onclick="pasteEditThumbFromClipboard()" class="flex-1 px-2.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px] shadow-sm cursor-pointer text-center whitespace-nowrap">コピペ貼付 (Ctrl+V)</button>
                <button type="button" onclick="document.getElementById('editThumbFileInput').click()" class="flex-1 px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 font-bold text-[11px] cursor-pointer text-center whitespace-nowrap">ファイル選択</button>
                <button type="button" id="editThumbResetPosBtn" onclick="resetEditThumbPos()" class="hidden px-2 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold text-[10px] cursor-pointer whitespace-nowrap">中央</button>
                <button type="button" id="editThumbClearBtn" onclick="clearEditThumb()" class="hidden px-2 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-bold text-[10px] cursor-pointer whitespace-nowrap">解除</button>
              </div>
              <p id="editThumbInfoText" class="text-[10px] text-slate-400">この画面で Ctrl+V を押すとクリップボードの画像を貼り付けできます（高画質WebP・最大幅1280pxで保存）。</p>
            </div>
          </div>

          <!-- フッターアクション -->
          <div class="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div>
              <button type="button" id="editDeleteBtn" onclick="deleteCurrentEditItem()" class="hidden px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-xs font-bold cursor-pointer">削除</button>
            </div>
            <div class="flex flex-wrap items-center justify-end gap-1.5 ml-auto">
              <button type="button" onclick="closeEditModal()" class="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-white cursor-pointer">閉じる</button>
              <button type="button" id="editContinueBtn" onclick="saveEditModal('continue')" class="px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-xs font-bold cursor-pointer">+ 続けて追加</button>
              <button type="button" id="editBackSaveBtn" onclick="saveEditModal('back_finder')" class="hidden px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-xs font-bold cursor-pointer">保存して一覧へ</button>
              <button type="button" id="editSaveOnlyBtn" onclick="saveEditModal('stay')" class="px-3 py-1.5 rounded-xl border border-purple-200 bg-white hover:bg-purple-50 text-purple-800 text-xs font-bold cursor-pointer">反映のみ</button>
              <button type="button" id="editSaveFolderBtn" onclick="saveEditModal('save_folder')" class="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-purple-100 border border-purple-200 text-indigo-700 text-xs font-bold cursor-pointer">フォルダ保存</button>
              <button type="button" id="editSaveExportBtn" onclick="saveEditModal('export_json')" class="px-3.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold shadow-sm cursor-pointer">JSON出力</button>
            </div>
          </div>
        </div>

        <datalist id="dlComposers"></datalist>
        <datalist id="dlIllustrators"></datalist>
        <datalist id="dlMovies"></datalist>
        <datalist id="dlMixers"></datalist>
        <datalist id="dlStreamLiveTitles"></datalist>
        <datalist id="dlCollabPartners"></datalist>
        <datalist id="dlMergeSongTitles"></datalist>
        <datalist id="dlMergeCreditNames"></datalist>
        <datalist id="dlStreamSeriesNames"></datalist>
      </div>
    `;

    const box = el('editThumbPreviewBox');
    if (box) {
      ['dragenter', 'dragover'].forEach(evName => {
        box.addEventListener(evName, (ev) => {
          if (typeof isEditThumbPasteActive === 'function' && !isEditThumbPasteActive()) return;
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
        if (typeof isEditThumbPasteActive === 'function' && !isEditThumbPasteActive()) return;
        const files = Array.from((ev.dataTransfer && ev.dataTransfer.files) || []);
        const imgFile = files.find(f => f && String(f.type || '').startsWith('image/'));
        if (imgFile && typeof processEditThumbBlob === 'function') {
          processEditThumbBlob(imgFile, 'ドロップ画像');
        }
      });
    }
    bindAllStaticMultiPersonInputs();
  }

  // 編集モーダルの検索画面表示中は Ctrl+V 画像貼付を誤発火させない
  const origIsPasteActive = window.isEditThumbPasteActive;
  window.isEditThumbPasteActive = function () {
    if (modalMode === 'finder') return false;
    return typeof origIsPasteActive === 'function' ? origIsPasteActive() : false;
  };

  function getEditFormFallbackYear() {
    const curPrimary = typeof parseFormDateYMD === 'function' ? parseFormDateYMD(el('editFieldDate')?.value || '') : null;
    if (curPrimary && curPrimary.year) return curPrimary.year;
    if (typeof isAllYearsSelected === 'function' && !isAllYearsSelected()) {
      const ys = getSelectedYearsList();
      if (ys.length) return ys[ys.length - 1];
    }
    return new Date().getFullYear();
  }

  function setEditDateFieldValue(inputId, rawDateStr) {
    const inp = el(inputId);
    const picker = el(`${inputId}NativePicker`);
    if (!inp) return;
    delete inp.dataset.autoFilledFromX;
    const parsed = typeof parseFormDateYMD === 'function' ? parseFormDateYMD(rawDateStr, getEditFormFallbackYear()) : null;
    if (parsed) {
      inp.value = parsed.slashStr;
      if (picker) picker.value = parsed.isoKey;
    } else {
      const clean = typeof toHalfWidthAscii === 'function' ? toHalfWidthAscii(rawDateStr).trim() : String(rawDateStr || '').trim();
      inp.value = clean;
      if (picker) picker.value = '';
    }
  }

  function setEditTimeFieldValue(inputId, rawTimeStr) {
    const inp = el(inputId);
    const picker = el(`${inputId}NativePicker`);
    if (!inp) return;
    delete inp.dataset.autoFilledFromX;
    const norm = typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(rawTimeStr) : String(rawTimeStr || '').trim();
    inp.value = norm;
    if (picker) picker.value = norm;
  }

  function commitDateTextInput(inp, isPrimaryDate = false) {
    if (!inp) return;
    const raw = inp.value;
    if (!String(raw || '').trim()) {
      inp.value = '';
      const pk = el(`${inp.id}NativePicker`);
      if (pk) pk.value = '';
      if (isPrimaryDate) onEditDateChanged();
      return;
    }
    const parsed = typeof parseFormDateYMD === 'function' ? parseFormDateYMD(raw, getEditFormFallbackYear()) : null;
    if (parsed) {
      inp.value = parsed.slashStr;
      const pk = el(`${inp.id}NativePicker`);
      if (pk) pk.value = parsed.isoKey;
      if (isPrimaryDate) onEditDateChanged();
    } else if (typeof toHalfWidthAscii === 'function') {
      inp.value = toHalfWidthAscii(raw).trim();
    }
  }

  function commitTimeTextInput(inp) {
    if (!inp) return;
    const raw = inp.value;
    if (!String(raw || '').trim()) {
      inp.value = '';
      const pk = el(`${inp.id}NativePicker`);
      if (pk) pk.value = '';
      return;
    }
    const norm = typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(raw) : '';
    if (norm) {
      inp.value = norm;
      const pk = el(`${inp.id}NativePicker`);
      if (pk) pk.value = norm;
    } else if (typeof toHalfWidthAscii === 'function') {
      inp.value = toHalfWidthAscii(raw).trim();
    }
  }

  function tryApplyCompoundDurationText(rawText) {
    const s = (typeof toHalfWidthAscii === 'function' ? toHalfWidthAscii(rawText) : String(rawText || '')).trim();
    if (!s) return false;
    const colonM = s.match(/^(\d+)\s*:\s*(\d{1,2})(?:\s*:\s*(\d{1,2}))?$/);
    if (colonM) {
      if (el('editDurH')) el('editDurH').value = String(parseInt(colonM[1], 10) || 0);
      if (el('editDurM')) el('editDurM').value = String(parseInt(colonM[2], 10) || 0);
      if (el('editDurS')) el('editDurS').value = String(colonM[3] != null ? (parseInt(colonM[3], 10) || 0) : 0);
      if (currentModalKind === 'stream') renderEditStreamLinkSection();
      return true;
    }
    if (/[時間分秒hms]/i.test(s)) {
      const unitM = s.match(/^(?:(\d+)\s*(?:時間|h))?\s*(?:(\d+)\s*(?:分|m))?\s*(?:(\d+)\s*(?:秒|s))?$/i);
      if (unitM && (unitM[1] || unitM[2] || unitM[3])) {
        if (el('editDurH')) el('editDurH').value = String(parseInt(unitM[1] || '0', 10) || 0);
        if (el('editDurM')) el('editDurM').value = String(parseInt(unitM[2] || '0', 10) || 0);
        if (el('editDurS')) el('editDurS').value = String(parseInt(unitM[3] || '0', 10) || 0);
        if (currentModalKind === 'stream') renderEditStreamLinkSection();
        return true;
      }
    }
    return false;
  }

  window.openEditNativePicker = function (textInputId, pickerId, mode) {
    const inp = el(textInputId);
    const picker = el(pickerId);
    if (!picker) return;
    if (mode === 'date' && inp) {
      const parsed = typeof parseFormDateYMD === 'function' ? parseFormDateYMD(inp.value, getEditFormFallbackYear()) : null;
      if (parsed) picker.value = parsed.isoKey;
    } else if (mode === 'time' && inp) {
      const norm = typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(inp.value) : '';
      if (norm) picker.value = norm;
    }
    try {
      if (typeof picker.showPicker === 'function') {
        picker.showPicker();
        return;
      }
    } catch (e) {}
    picker.click();
  };

  window.onEditNativePickerChange = function (textInputId, pickerEl, mode) {
    if (!pickerEl) return;
    if (mode === 'date') {
      setEditDateFieldValue(textInputId, pickerEl.value);
      if (textInputId === 'editFieldDate') onEditDateChanged();
    } else {
      setEditTimeFieldValue(textInputId, pickerEl.value);
    }
  };

  window.clearEditRecordEndFields = function () {
    setEditDateFieldValue('editFieldRecEndDate', '');
    setEditTimeFieldValue('editFieldRecEndTime', '');
  };

  window.onEditExcludeFlagChanged = function () {
    isShortExcludeManual = true;
  };

  // -----------------------------------------------------------------------
  // 3. 右下フッターのみに編集・登録導線を集約（他タブやヘッダーには一切出さない）
  // -----------------------------------------------------------------------
  function setupBottomRightControls() {
    const footer = document.querySelector('footer');
    if (!footer) return;

    // 未出力変更バーもフッター内（右下メニューの直上）に控えめに配置
    if (!el('pendingChangesBar')) {
      const bar = document.createElement('div');
      bar.id = 'pendingChangesBar';
      bar.className = 'hidden mb-3 py-2.5 px-3.5 rounded-[2px] bg-purple-50/90 border border-purple-200 flex flex-wrap items-center justify-between gap-2 text-xs';
      bar.innerHTML = `
        <div class="flex items-center gap-2 font-bold text-slate-700">
          <span class="px-2 py-0.5 rounded-[3px] bg-purple-700 text-white text-[10px] font-bold">未出力 <span id="pendingChangesCountText">0</span>件</span>
          <span>追加・編集したデータがあります（リロード前に保存してください）</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" onclick="saveToProjectFolder()" class="px-2.5 py-1 rounded-[3px] bg-white hover:bg-purple-100 border border-purple-200 text-purple-800 text-[11px] font-bold cursor-pointer">フォルダ保存（画像分離）</button>
          <button type="button" onclick="exportStateJson()" class="px-3 py-1 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold cursor-pointer">JSON出力</button>
          <button type="button" onclick="dismissPendingChangesBar()" class="px-1.5 py-0.5 rounded-[3px] text-slate-400 hover:text-slate-600 font-bold cursor-pointer" title="閉じる">×</button>
        </div>
      `;
      footer.insertBefore(bar, footer.firstChild);
    }

    // データ管理パネル内のショートカット
    const impPanel = el('importerPanel');
    if (impPanel) {
      const saveFolderBtn = impPanel.querySelector('button[onclick="saveToProjectFolder()"]');
      const btnRow = saveFolderBtn ? saveFolderBtn.parentElement : null;
      if (btnRow && !el('impCreateBtn')) {
        const bEdit = document.createElement('button');
        bEdit.id = 'impEditBtn';
        bEdit.type = 'button';
        bEdit.onclick = () => openManageEditModal();
        bEdit.className = 'bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 px-2.5 py-1 rounded-[3px] text-[11px] font-bold cursor-pointer';
        bEdit.textContent = '✎ データ編集';
        btnRow.insertBefore(bEdit, btnRow.firstChild);

        const bAdd = document.createElement('button');
        bAdd.id = 'impCreateBtn';
        bAdd.type = 'button';
        bAdd.onclick = () => openCreateModal();
        bAdd.className = 'bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 px-2.5 py-1 rounded-[3px] text-[11px] font-bold cursor-pointer';
        bAdd.textContent = '＋ 新規登録';
        btnRow.insertBefore(bAdd, btnRow.firstChild);
      }
    }
  }

  // -----------------------------------------------------------------------
  // 4. 既存データ検索・選択ビュー（データ編集モード）
  // -----------------------------------------------------------------------
  function refreshFinderYearOptions() {
    const sel = el('finderYearSelect');
    if (!sel) return;
    const years = typeof getAvailableYears === 'function' ? getAvailableYears() : [2026];
    const prev = sel.value;
    sel.innerHTML = `<option value="all">全期間</option>` +
      years.map(y => `<option value="${y}">${y}年</option>`).join('');
    if (prev && (prev === 'all' || years.includes(Number(prev)))) {
      sel.value = prev;
    } else if (typeof isSingleYearSelected === 'function' && isSingleYearSelected() && years.includes(getSelectedYearsList()[0])) {
      sel.value = String(getSelectedYearsList()[0]);
    } else {
      sel.value = 'all';
    }
  }

  function updateRootModeTabButtons() {
    const isFinderOrEdit = modalMode === 'finder' || modalMode === 'edit';
    if (el('modalRootBtn-create')) el('modalRootBtn-create').className = !isFinderOrEdit ? 'seg-btn-on' : 'seg-btn-off';
    if (el('modalRootBtn-finder')) el('modalRootBtn-finder').className = isFinderOrEdit ? 'seg-btn-on' : 'seg-btn-off';
  }

  window.switchModalRootMode = function (targetMode) {
    if (targetMode === 'finder') {
      openManageEditModal(finderKind, true);
    } else {
      openCreateModal(currentModalKind, {}, true);
    }
  };

  window.openManageEditModal = function (defaultKind = null, keepModalOpen = false, opts = {}) {
    modalMode = 'finder';
    editOpenedFromFinder = true;
    currentEditTarget = null;
    editingSetlistSession = null;
    if (!keepModalOpen && !defaultKind && typeof activeTab !== 'undefined' && activeTab === 'explorer' && typeof explorerMode !== 'undefined') {
      variantFixSubMode = (explorerMode === 'song' || explorerMode === 'credit') ? explorerMode : 'collab';
    }
    const wantSeriesMgr = !!(
      (opts && opts.openSeriesManager) ||
      (!keepModalOpen && !defaultKind && typeof activeTab !== 'undefined' && activeTab === 'streaming' && typeof streamBottomFrameMode !== 'undefined' && streamBottomFrameMode === 'series')
    );
    finderKind = defaultKind || (keepModalOpen ? finderKind : inferDefaultKindFromTab()) || 'stream';

    if (wantSeriesMgr && finderKind === 'stream') {
      isStreamFinderSeriesMode = true;
      isStreamFinderLinkMode = false;
      finderSeriesEditSubMode = 'groups';
      if (typeof streamSeriesCatFilter !== 'undefined' && (streamSeriesCatFilter === 'game' || streamSeriesCatFilter === 'project')) {
        finderSeriesGroupFilter = streamSeriesCatFilter;
      } else if (finderSeriesGroupFilter === 'excluded') {
        finderSeriesGroupFilter = 'all';
      }
      populateDatalists();
    }

    updateRootModeTabButtons();
    setHidden('editFinderView', false);
    setHidden('editFormView', true);

    refreshFinderYearOptions();
    if (wantSeriesMgr && finderKind === 'stream') {
      const ySel = el('finderYearSelect');
      if (ySel && (typeof streamSeriesPeriodScope === 'undefined' || streamSeriesPeriodScope === 'all')) {
        ySel.value = 'all';
      }
    }
    setFinderKind(finderKind);

    if (!keepModalOpen) {
      el('editModal').classList.remove('hidden');
    }
  };

  function syncVariantFixSubModeUI() {
    const isSong = variantFixSubMode === 'song';
    const isCredit = variantFixSubMode === 'credit';
    const isCollab = !isSong && !isCredit;
    if (el('varSubBtn-collab')) el('varSubBtn-collab').className = isCollab ? 'seg-sm-on' : 'seg-sm-off';
    if (el('varSubBtn-song')) el('varSubBtn-song').className = isSong ? 'seg-sm-on' : 'seg-sm-off';
    if (el('varSubBtn-credit')) el('varSubBtn-credit').className = isCredit ? 'seg-sm-on' : 'seg-sm-off';

    const showCreditRoles = finderKind === 'collab' && isCredit;
    setHidden('creditVariantRoleWrap', !showCreditRoles);
    if (showCreditRoles) {
      ['all', 'music', 'illustration', 'movie', 'mix'].forEach(rk => {
        const b = el(`crVarRoleBtn-${rk}`);
        if (b) b.className = creditVariantRoleFilter === rk ? 'seg-sm-on' : 'seg-sm-off';
      });
    }

    const delSelBtn = el('collabMergeDeleteSelBtn');
    if (delSelBtn) {
      delSelBtn.classList.toggle('hidden', isSong);
      delSelBtn.title = isCredit
        ? 'チェックしたクレジット名を全データのクレジット欄から消去'
        : 'チェックしたコラボ名を全データのコラボ欄から消去';
    }

    const tgtInp = el('collabMergeTargetInput');
    if (tgtInp) {
      const dlId = isSong ? 'dlMergeSongTitles' : (isCredit ? 'dlMergeCreditNames' : 'dlCollabPartners');
      tgtInp.setAttribute('list', dlId);
      tgtInp.placeholder = isSong
        ? '統一後の曲名を入力（各行の「基準にする」で引用可）'
        : (isCredit
            ? '統一後のクレジット名を入力（カンマ区切りで複数人への分割も可）'
            : '統一後の名前を入力（各行の「基準にする」で引用可）');
    }

    if (finderKind === 'collab') {
      const sInp = el('finderSearchInput');
      if (sInp) {
        sInp.placeholder = isSong
          ? '曲名で絞り込み（Setlist・Release）...'
          : (isCredit ? 'クリエイター名・曲名で絞り込み...' : 'コラボ名で絞り込み...');
      }
      const footHint = el('finderFooterHintText');
      if (footHint) {
        footHint.textContent = isSong
          ? 'Setlist・Release 内の曲名の表記ゆれを一括で統一します（内訳クリックで該当一覧へ移動）'
          : (isCredit
              ? 'Full・Short・Release の制作クレジット（Music / Illust / Movie / MIX）を一括で名寄せします'
              : '配信・Full・Short・Setlist・Release を一括で名寄せします（内訳クリックで該当一覧へ移動）');
      }
    }
  }

  window.setVariantFixSubMode = function (subMode) {
    variantFixSubMode = (subMode === 'song' || subMode === 'credit') ? subMode : 'collab';
    const tgtInp = el('collabMergeTargetInput');
    if (tgtInp) tgtInp.value = '';
    if (variantFixSubMode === 'song') isSongTargetManual = false;
    else if (variantFixSubMode === 'credit') isCreditTargetManual = false;
    else isCollabTargetManual = false;
    syncVariantFixSubModeUI();
    renderEditFinderList();
  };

  window.setCreditVariantRoleFilter = function (roleKey) {
    creditVariantRoleFilter = ['music', 'illustration', 'movie', 'mix'].includes(roleKey) ? roleKey : 'all';
    syncVariantFixSubModeUI();
    renderEditFinderList();
  };

  function syncFinderStreamLinkModeUI() {
    const btn = el('finderStreamLinkModeBtn');
    const panel = el('finderStreamLinkPanel');
    const showBtn = finderKind === 'stream';
    if (btn) {
      btn.classList.toggle('hidden', !showBtn);
      btn.className = (!showBtn ? 'hidden ' : '') + (isStreamFinderLinkMode
        ? 'px-2.5 py-1.5 rounded-[3px] border border-purple-700 bg-purple-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap'
        : 'px-2.5 py-1.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 cursor-pointer whitespace-nowrap');
    }
    if (panel) {
      panel.classList.toggle('hidden', !(showBtn && isStreamFinderLinkMode));
    }
    updateFinderStreamLinkSummary();
  }

  function updateFinderStreamLinkSummary() {
    const sumEl = el('finderStreamLinkSummary');
    if (!sumEl) return;
    const uids = Array.from(finderStreamLinkSelectedUids);
    if (!uids.length) {
      sumEl.textContent = 'リンクしたい配信枠（part1・part2やつなぎ直し枠）に2件以上チェックを入れてください';
      return;
    }
    const items = (appData.streams || []).filter(s => s && finderStreamLinkSelectedUids.has(s._uid));
    const totSec = items.reduce((a, s) => a + getStreamSeconds(s), 0);
    sumEl.textContent = `選択中：${items.length}枠（合計 ${formatSecondsHMS(totSec)} / ${formatHours1Dec(totSec)}h）`;
  }

  window.toggleFinderStreamLinkMode = function () {
    isStreamFinderLinkMode = !isStreamFinderLinkMode;
    if (isStreamFinderLinkMode && isStreamFinderSeriesMode) {
      isStreamFinderSeriesMode = false;
      finderStreamSeriesSelectedUids.clear();
      syncFinderStreamSeriesModeUI();
    }
    if (!isStreamFinderLinkMode) finderStreamLinkSelectedUids.clear();
    syncFinderStreamLinkModeUI();
    renderEditFinderList();
  };

  window.toggleFinderStreamLinkRow = function (uid, ev) {
    if (ev) ev.stopPropagation();
    if (!uid) return;
    if (finderStreamLinkSelectedUids.has(uid)) finderStreamLinkSelectedUids.delete(uid);
    else finderStreamLinkSelectedUids.add(uid);
    updateFinderStreamLinkSummary();
    renderEditFinderList();
  };

  window.clearFinderStreamLinkSelection = function () {
    finderStreamLinkSelectedUids.clear();
    updateFinderStreamLinkSummary();
    renderEditFinderList();
  };

  window.linkSelectedFinderStreams = function () {
    const selectedStreams = (appData.streams || []).filter(s => s && finderStreamLinkSelectedUids.has(s._uid));
    if (selectedStreams.length < 2) {
      showToast('リンクする配信枠を2件以上チェックしてください');
      return;
    }
    // 選択枠の中に既存リンクグループがあれば同じグループへ統合
    const existingLinkIds = Array.from(new Set(selectedStreams.map(s => s.linkId).filter(Boolean)));
    const targetLinkId = existingLinkIds[0] || makeUid('lnk');
    (appData.streams || []).forEach(s => {
      if (!s) return;
      if (finderStreamLinkSelectedUids.has(s._uid) || (s.linkId && existingLinkIds.includes(s.linkId))) {
        s.linkId = targetLinkId;
      }
    });
    cleanupOrphanStreamLinks(appData.streams);
    const linkedGrp = (appData.streams || []).filter(s => s && s.linkId === targetLinkId);
    const totSec = linkedGrp.reduce((a, x) => a + getStreamSeconds(x), 0);
    finderStreamLinkSelectedUids.clear();
    saveStateToLocal();
    renderAll();
    markPendingChanges(linkedGrp.length);
    updateFinderStreamLinkSummary();
    renderEditFinderList();
    showToast(`🔗 ${linkedGrp.length}枠をリンクしました（合計 ${formatSecondsHMS(totSec)}）`);
  };

  window.unlinkSelectedFinderStreams = function () {
    const selectedStreams = (appData.streams || []).filter(s => s && finderStreamLinkSelectedUids.has(s._uid) && s.linkId);
    if (!selectedStreams.length) {
      showToast('リンク解除する配信枠にチェックを入れてください');
      return;
    }
    selectedStreams.forEach(s => { delete s.linkId; });
    cleanupOrphanStreamLinks(appData.streams);
    finderStreamLinkSelectedUids.clear();
    saveStateToLocal();
    renderAll();
    markPendingChanges(selectedStreams.length);
    updateFinderStreamLinkSummary();
    renderEditFinderList();
    showToast(`リンクを解除しました（${selectedStreams.length}枠）`);
  };

  window.unlinkSingleFinderStreamGroup = function (uid, ev) {
    if (ev) ev.stopPropagation();
    const target = (appData.streams || []).find(s => s && s._uid === uid);
    if (!target || !target.linkId) return;
    const grp = getLinkedStreamGroup(target);
    if (!window.confirm(`この配信リンク（${grp.length}枠連結）を解除しますか？\n※配信データ自体は削除されません。`)) return;
    grp.forEach(s => { delete s.linkId; });
    cleanupOrphanStreamLinks(appData.streams);
    saveStateToLocal();
    renderAll();
    markPendingChanges(grp.length);
    renderEditFinderList();
    showToast('配信リンクを解除しました');
  };

  function syncFinderStreamSeriesModeUI() {
    const btn = el('finderStreamSeriesModeBtn');
    const panel = el('finderStreamSeriesPanel');
    const showBtn = finderKind === 'stream';
    if (btn) {
      btn.classList.toggle('hidden', !showBtn);
      btn.className = (!showBtn ? 'hidden ' : 'inline-flex items-center gap-1 ') + (isStreamFinderSeriesMode
        ? 'px-2.5 py-1.5 rounded-[3px] border border-purple-700 bg-purple-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap'
        : 'px-2.5 py-1.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 cursor-pointer whitespace-nowrap');
    }
    if (panel) {
      panel.classList.toggle('hidden', !(showBtn && isStreamFinderSeriesMode));
    }

    const isGroupsSub = finderSeriesEditSubMode === 'groups';
    if (el('fSerSubBtn-groups')) el('fSerSubBtn-groups').className = isGroupsSub ? 'seg-sm-on' : 'seg-sm-off';
    if (el('fSerSubBtn-streams')) el('fSerSubBtn-streams').className = !isGroupsSub ? 'seg-sm-on' : 'seg-sm-off';
    setHidden('finderSeriesGroupsToolbar', !isGroupsSub);
    setHidden('finderSeriesStreamsToolbar', isGroupsSub);
    setHidden('finderNoThumbWrap', finderKind === 'setlist' || finderKind === 'collab' || (showBtn && isStreamFinderSeriesMode && isGroupsSub));
    setHidden('finderNoStreamUrlWrap', finderKind !== 'stream' || (isStreamFinderSeriesMode && isGroupsSub));

    const isExclView = isGroupsSub && finderSeriesGroupFilter === 'excluded';
    setHidden('finderSeriesGroupsNormalActions', isExclView);
    setHidden('finderSeriesGroupsExcludedActions', !isExclView);

    if (!['all', 'game', 'project', 'excluded'].includes(finderSeriesGroupFilter)) {
      finderSeriesGroupFilter = 'all';
    }
    const gfSel = el('finderSeriesGroupFilterSelect');
    if (gfSel) {
      const yVal = el('finderYearSelect')?.value || 'all';
      const exclList = typeof buildExcludedStreamSeriesSummaryList === 'function'
        ? buildExcludedStreamSeriesSummaryList(yVal)
        : [];
      const exclOpt = gfSel.querySelector('option[value="excluded"]');
      if (exclOpt) exclOpt.textContent = `除外済（${exclList.length}）`;
      gfSel.value = finderSeriesGroupFilter;
    }
    const gsSel = el('finderSeriesGroupSortSelect');
    if (gsSel) gsSel.value = finderSeriesGroupSort;

    if (showBtn && isStreamFinderSeriesMode && !isGroupsSub) {
      refreshFinderSeriesFilterOptions();
    }
    updateFinderStreamSeriesSummary();
    updateFinderSeriesGroupsSummary();
  }

  function refreshFinderSeriesFilterOptions() {
    const sel = el('finderSeriesFilterSelect');
    if (!sel) return;
    const catalog = typeof buildStreamSeriesCatalog === 'function'
      ? buildStreamSeriesCatalog({ scope: 'all' })
      : [];
    catalog.sort((a, b) => b.episodeCount - a.episodeCount || b.totalSeconds - a.totalSeconds || a.name.localeCompare(b.name, 'ja'));

    const opts = [
      '<option value="all">すべての配信</option>',
      '<option value="__series__">シリーズ</option>',
      '<option value="__other__">それ以外</option>',
      ...catalog.map(g => {
        const val = `ser:${g.name}`;
        const catMark = g.category === 'game' ? '[ゲーム]' : '[企画]';
        return `<option value="${escapeHtml(val)}">${catMark} ${escapeHtml(g.name)} (${g.episodeCount}枠)</option>`;
      })
    ];
    sel.innerHTML = opts.join('');
    const validVals = new Set(['all', '__series__', '__other__', ...catalog.map(g => `ser:${g.name}`)]);
    if (!validVals.has(finderStreamSeriesFilter)) {
      finderStreamSeriesFilter = 'all';
    }
    sel.value = finderStreamSeriesFilter;

    const renameBar = el('finderSeriesRenameBar');
    if (renameBar) {
      if (finderStreamSeriesFilter.startsWith('ser:')) {
        const targetName = finderStreamSeriesFilter.slice(4);
        const hitGrp = catalog.find(g => g.name === targetName);
        renameBar.classList.remove('hidden');
        const rInp = el('finderSeriesRenameInput');
        const rCat = el('finderSeriesRenameCat');
        if (rInp) rInp.value = targetName;
        if (rCat && hitGrp) rCat.value = hitGrp.category === 'game' ? 'game' : 'project';
        const assignInp = el('finderSeriesAssignInput');
        if (assignInp && !assignInp.value.trim()) assignInp.value = targetName;
      } else {
        renameBar.classList.add('hidden');
      }
    }
  }

  function updateFinderStreamSeriesSummary() {
    const sumEl = el('finderStreamSeriesSummary');
    if (!sumEl) return;
    const cnt = finderStreamSeriesSelectedUids.size;
    if (!cnt) {
      sumEl.textContent = '変更したい配信枠にチェックを入れてください';
      return;
    }
    const items = (appData.streams || []).filter(s => s && finderStreamSeriesSelectedUids.has(s._uid));
    const totSec = items.reduce((a, s) => a + getStreamSeconds(s), 0);
    sumEl.textContent = `選択中：${items.length}枠（計 ${formatHours1Dec(totSec)}h）`;
  }

  function updateFinderSeriesGroupsSummary() {
    const sumEl = el('finderSeriesGroupsSummary');
    if (!sumEl) return;
    const cnt = finderSeriesSelectedGroupKeys.size;
    if (!cnt) {
      sumEl.textContent = finderSeriesGroupFilter === 'excluded'
        ? '復元したい項目にチェックを入れてください'
        : '削除・統合したいシリーズにチェックを入れてください';
      return;
    }
    const hitGroups = (_finderCurrentSeriesGroups || []).filter(g => g && finderSeriesSelectedGroupKeys.has(g.key));
    const totFrames = hitGroups.reduce((a, g) => a + (g.episodeCount || 0), 0);
    sumEl.textContent = totFrames > 0
      ? `選択中：${cnt}件（計 ${totFrames}枠）`
      : `選択中：${cnt}件`;
  }

  window.setFinderSeriesEditSubMode = function (subMode) {
    finderSeriesEditSubMode = subMode === 'streams' ? 'streams' : 'groups';
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
  };

  window.onFinderSeriesGroupFilterChange = function (val) {
    finderSeriesGroupFilter = val || 'all';
    finderSeriesSelectedGroupKeys.clear();
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
  };

  window.onFinderSeriesGroupSortChange = function (val) {
    finderSeriesGroupSort = val || 'latest';
    renderEditFinderList();
  };

  window.toggleFinderSeriesGroupRowByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const g = _finderCurrentSeriesGroups && _finderCurrentSeriesGroups[idx];
    if (!g || !g.key) return;
    if (finderSeriesSelectedGroupKeys.has(g.key)) finderSeriesSelectedGroupKeys.delete(g.key);
    else finderSeriesSelectedGroupKeys.add(g.key);
    updateFinderSeriesGroupsSummary();
    renderEditFinderList();
  };

  window.selectAllVisibleFinderSeriesGroups = function () {
    (_finderCurrentSeriesGroups || []).forEach(g => {
      if (g && g.key) finderSeriesSelectedGroupKeys.add(g.key);
    });
    updateFinderSeriesGroupsSummary();
    renderEditFinderList();
  };

  window.clearFinderSeriesGroupsSelection = function () {
    finderSeriesSelectedGroupKeys.clear();
    updateFinderSeriesGroupsSummary();
    renderEditFinderList();
  };

  window.pickFinderSeriesMergeTargetByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const g = _finderCurrentSeriesGroups && _finderCurrentSeriesGroups[idx];
    if (!g) return;
    const inp = el('finderSeriesGroupMergeInput');
    if (inp) {
      inp.value = g.name;
      inp.focus();
    }
    const catSel = el('finderSeriesGroupMergeCat');
    if (catSel && (g.category === 'game' || g.category === 'project')) {
      catSel.value = g.category;
    }
    finderSeriesSelectedGroupKeys.add(g.key);
    updateFinderSeriesGroupsSummary();
    renderEditFinderList();
  };

  window.jumpFinderToSeriesStreamsByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const g = _finderCurrentSeriesGroups && _finderCurrentSeriesGroups[idx];
    if (!g) return;
    finderSeriesEditSubMode = 'streams';
    finderStreamSeriesFilter = `ser:${g.name}`;
    finderStreamSeriesSelectedUids.clear();
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
  };

  window.deleteSingleFinderSeriesGroupByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const g = _finderCurrentSeriesGroups && _finderCurrentSeriesGroups[idx];
    if (!g || typeof excludeStreamSeriesGroups !== 'function') return;
    const yVal = el('finderYearSelect')?.value || 'all';
    const res = excludeStreamSeriesGroups([g.name], yVal);
    finderSeriesSelectedGroupKeys.delete(g.key);
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(Math.max(1, res.streamCount));
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(`「${g.name}」をシリーズ一覧から削除（除外）しました`);
  };

  window.bulkDeleteSelectedFinderSeriesGroups = function () {
    const selected = (_finderCurrentSeriesGroups || []).filter(g => g && finderSeriesSelectedGroupKeys.has(g.key));
    if (!selected.length) {
      showToast('削除（除外）するシリーズにチェックを入れてください');
      return;
    }
    if (selected.length >= 10) {
      const totFrames = selected.reduce((a, g) => a + (g.episodeCount || 0), 0);
      if (!window.confirm(`選択した ${selected.length}件 のシリーズ（計 ${totFrames}枠）をシリーズ一覧から一括削除（除外）しますか？\n※配信ログ自体は削除されず、「削除・除外済」からいつでも復元できます。`)) {
        return;
      }
    }
    const yVal = el('finderYearSelect')?.value || 'all';
    const names = selected.map(g => g.name);
    const res = typeof excludeStreamSeriesGroups === 'function'
      ? excludeStreamSeriesGroups(names, yVal)
      : { seriesCount: names.length, streamCount: names.length };
    finderSeriesSelectedGroupKeys.clear();
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(Math.max(1, res.streamCount));
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(`${res.seriesCount}件のシリーズ（計${res.streamCount}枠）を一括削除（除外）しました`);
  };

  window.restoreSingleFinderSeriesGroupByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const g = _finderCurrentSeriesGroups && _finderCurrentSeriesGroups[idx];
    if (!g || typeof restoreExcludedStreamSeriesGroups !== 'function') return;
    const yVal = el('finderYearSelect')?.value || 'all';
    const cnt = restoreExcludedStreamSeriesGroups([g.key], yVal);
    finderSeriesSelectedGroupKeys.delete(g.key);
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(cnt);
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(`「${g.name}」をシリーズ一覧に復元しました`);
  };

  window.bulkRestoreSelectedFinderSeriesGroups = function () {
    const selectedKeys = Array.from(finderSeriesSelectedGroupKeys);
    if (!selectedKeys.length) {
      showToast('復元する項目にチェックを入れてください');
      return;
    }
    const yVal = el('finderYearSelect')?.value || 'all';
    const cnt = typeof restoreExcludedStreamSeriesGroups === 'function'
      ? restoreExcludedStreamSeriesGroups(selectedKeys, yVal)
      : 0;
    finderSeriesSelectedGroupKeys.clear();
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(Math.max(1, cnt));
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(`${selectedKeys.length}件をシリーズ一覧に復元しました`);
  };

  window.executeFinderSeriesGroupsMerge = function () {
    const selected = (_finderCurrentSeriesGroups || []).filter(g => g && finderSeriesSelectedGroupKeys.has(g.key));
    if (!selected.length) {
      showToast('統合・改名するシリーズにチェックを入れてください');
      return;
    }
    const dstName = cleanSingleLineField(el('finderSeriesGroupMergeInput')?.value || '');
    const dstCat = el('finderSeriesGroupMergeCat')?.value || '';
    if (!dstName) {
      showToast('統合・変更後のシリーズ名を入力してください');
      el('finderSeriesGroupMergeInput')?.focus();
      return;
    }
    const cnt = typeof mergeMultipleStreamSeriesGroups === 'function'
      ? mergeMultipleStreamSeriesGroups(selected.map(g => g.name), dstName, dstCat)
      : 0;
    finderSeriesSelectedGroupKeys.clear();
    if (el('finderSeriesGroupMergeInput')) el('finderSeriesGroupMergeInput').value = '';
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(Math.max(1, cnt));
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(`${selected.length}件のシリーズを「${dstName}」へ統合・変更しました`);
  };

  window.bulkSetFinderSeriesGroupsCat = function (targetCat) {
    const selected = (_finderCurrentSeriesGroups || []).filter(g => g && finderSeriesSelectedGroupKeys.has(g.key));
    if (!selected.length) {
      showToast('区分を変更するシリーズにチェックを入れてください');
      return;
    }
    const cnt = typeof bulkUpdateStreamSeriesCategory === 'function'
      ? bulkUpdateStreamSeriesCategory(selected.map(g => g.name), targetCat)
      : 0;
    finderSeriesSelectedGroupKeys.clear();
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(Math.max(1, cnt));
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(`${selected.length}件のシリーズ区分を「${targetCat === 'game' ? 'ゲーム' : '企画'}」に変更しました`);
  };

  window.deleteCurrentFilteredStreamSeriesGroup = function () {
    if (!finderStreamSeriesFilter.startsWith('ser:')) return;
    const targetName = finderStreamSeriesFilter.slice(4);
    if (!targetName || typeof excludeStreamSeriesGroups !== 'function') return;
    const res = excludeStreamSeriesGroups([targetName], 'all');
    finderStreamSeriesFilter = 'all';
    finderStreamSeriesSelectedUids.clear();
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(Math.max(1, res.streamCount));
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(`「${targetName}」をシリーズ一覧から削除（除外）しました`);
  };

  window.toggleFinderStreamSeriesMode = function () {
    isStreamFinderSeriesMode = !isStreamFinderSeriesMode;
    if (isStreamFinderSeriesMode && isStreamFinderLinkMode) {
      isStreamFinderLinkMode = false;
      finderStreamLinkSelectedUids.clear();
      syncFinderStreamLinkModeUI();
    }
    if (!isStreamFinderSeriesMode) {
      finderStreamSeriesSelectedUids.clear();
      finderSeriesSelectedGroupKeys.clear();
    } else {
      populateDatalists();
    }
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
  };

  window.onFinderSeriesFilterChange = function (val) {
    finderStreamSeriesFilter = val || 'all';
    finderStreamSeriesSelectedUids.clear();
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
  };

  window.toggleFinderStreamSeriesRow = function (uid, ev) {
    if (ev) ev.stopPropagation();
    if (!uid) return;
    if (finderStreamSeriesSelectedUids.has(uid)) finderStreamSeriesSelectedUids.delete(uid);
    else finderStreamSeriesSelectedUids.add(uid);
    updateFinderStreamSeriesSummary();
    renderEditFinderList();
  };

  window.selectAllVisibleFinderStreamSeries = function () {
    (_finderCurrentStreamsFiltered || []).forEach(s => {
      if (s && s._uid) finderStreamSeriesSelectedUids.add(s._uid);
    });
    updateFinderStreamSeriesSummary();
    renderEditFinderList();
  };

  window.clearFinderStreamSeriesSelection = function () {
    finderStreamSeriesSelectedUids.clear();
    updateFinderStreamSeriesSummary();
    renderEditFinderList();
  };

  window.assignSeriesToSelectedFinderStreams = function () {
    const seriesName = cleanSingleLineField(el('finderSeriesAssignInput')?.value || '');
    const seriesCat = el('finderSeriesAssignCat')?.value || '';
    if (!seriesName) {
      showToast('割り当てるシリーズ名を入力してください');
      el('finderSeriesAssignInput')?.focus();
      return;
    }
    const targets = (appData.streams || []).filter(s => s && finderStreamSeriesSelectedUids.has(s._uid));
    if (!targets.length) {
      showToast('シリーズを設定する配信枠にチェックを入れてください');
      return;
    }
    if (typeof ensureStreamSeriesMetaStore === 'function') {
      const ms = ensureStreamSeriesMetaStore();
      if (ms[seriesName]) delete ms[seriesName].hidden;
      if ((seriesCat === 'game' || seriesCat === 'project')) {
        if (!ms[seriesName]) ms[seriesName] = {};
        ms[seriesName].category = seriesCat;
      }
    }
    targets.forEach(s => {
      delete s.seriesExcluded;
      s.series = seriesName;
      if (seriesCat === 'game' || seriesCat === 'project') s.seriesCat = seriesCat;
      else delete s.seriesCat;
    });
    finderStreamSeriesSelectedUids.clear();
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(targets.length);
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(`${targets.length}枠を「${seriesName}」に設定しました`);
  };

  window.excludeSelectedFinderStreamsFromSeries = function () {
    const targets = (appData.streams || []).filter(s => s && finderStreamSeriesSelectedUids.has(s._uid));
    if (!targets.length) {
      showToast('シリーズから外す配信枠にチェックを入れてください');
      return;
    }
    targets.forEach(s => {
      delete s.series;
      delete s.seriesCat;
      s.seriesExcluded = true;
    });
    finderStreamSeriesSelectedUids.clear();
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(targets.length);
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(`${targets.length}枠をシリーズから外しました（それ以外）`);
  };

  window.resetSelectedFinderStreamsSeries = function () {
    const targets = (appData.streams || []).filter(s => s && finderStreamSeriesSelectedUids.has(s._uid));
    if (!targets.length) {
      showToast('自動判定に戻す配信枠にチェックを入れてください');
      return;
    }
    targets.forEach(s => {
      delete s.series;
      delete s.seriesCat;
      delete s.seriesExcluded;
    });
    finderStreamSeriesSelectedUids.clear();
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(targets.length);
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(`${targets.length}枠をシリーズ自動判定に戻しました`);
  };

  window.applyFinderSeriesGroupRename = function () {
    if (!finderStreamSeriesFilter.startsWith('ser:')) return;
    const oldName = finderStreamSeriesFilter.slice(4);
    const newName = cleanSingleLineField(el('finderSeriesRenameInput')?.value || '');
    const newCat = el('finderSeriesRenameCat')?.value || 'game';
    if (!newName) {
      showToast('変更後のシリーズ名を入力してください');
      el('finderSeriesRenameInput')?.focus();
      return;
    }
    const cnt = typeof renameOrUpdateStreamSeriesGroup === 'function'
      ? renameOrUpdateStreamSeriesGroup(oldName, newName, newCat)
      : 0;
    finderStreamSeriesFilter = `ser:${newName}`;
    populateDatalists();
    saveStateToLocal(true);
    renderAll();
    markPendingChanges(cnt || 1);
    syncFinderStreamSeriesModeUI();
    renderEditFinderList();
    showToast(oldName === newName
      ? `「${newName}」の区分を${newCat === 'game' ? 'ゲーム' : '企画'}に更新しました`
      : `「${oldName}」を「${newName}」へ変更・統合しました`);
  };

  window.setFinderKind = function (kind) {
    finderKind = kind;
    ['stream', 'full', 'short', 'event', 'setlist', 'release', 'youtube', 'record', 'notice', 'collab'].forEach(k => {
      const b = el(`finderKindTab-${k}`);
      if (b) b.className = k === kind ? 'seg-btn-on' : 'seg-btn-off';
    });
    const isVariantMode = kind === 'collab';
    setHidden('variantFixSubModeWrap', !isVariantMode);
    if (!isVariantMode) setHidden('creditVariantRoleWrap', true);
    setHidden('finderYearSelect', isVariantMode);
    setHidden('finderNoThumbWrap', kind === 'setlist' || isVariantMode);
    setHidden('finderNoStreamUrlWrap', kind !== 'stream');
    setHidden('finderNoOrderWrap', kind !== 'setlist');
    setHidden('finderNoVideoTimeWrap', !(kind === 'full' || kind === 'short' || kind === 'youtube'));
    setHidden('finderYtChannelSelect', kind !== 'youtube');
    setHidden('finderYtCategorySelect', kind !== 'youtube');
    setHidden('finderYtExclSelect', kind !== 'youtube');
    setHidden('finderYoutubeBulkBar', kind !== 'youtube');
    setHidden('collabMergeSortSelect', !isVariantMode);
    setHidden('collabMergePanel', !isVariantMode);
    syncFinderStreamLinkModeUI();
    syncFinderStreamSeriesModeUI();
    const sInp = el('finderSearchInput');
    if (sInp && !isVariantMode) {
      sInp.placeholder = 'タイトル・日付・タグで検索...';
    }
    const footHint = el('finderFooterHintText');
    if (footHint && !isVariantMode) {
      footHint.textContent = '編集したい項目をクリックしてください';
    }
    syncVariantFixSubModeUI();
    renderEditFinderList();
  };

  // -----------------------------------------------------------------------
  // 4.5 表記ゆれ修正（コラボ名 4データソース名寄せ ＆ セトリ曲名 一括統一）
  // -----------------------------------------------------------------------
  function isExcludedSelfOrEmptyPerson(rawName) {
    const n = String(rawName || '').trim();
    if (!n || /^(-|－)$/.test(n)) return true;
    if (/^(雪見|yukimi|ゆきみ)$/i.test(n)) return true;
    return false;
  }

  function normalizePersonVariantKey(str) {
    let s = String(str || '').normalize('NFKC').trim().toLowerCase();
    s = s.replace(/^[@＠]+/, '');
    s = s.replace(/[（(][^）)]*(?:敬称略|ゲスト|guest|コラボ)[^）)]*[）)]$/i, '').trim();
    s = s.replace(/(?:さん|くん|君|ちゃん|たん|様|さま|氏|殿|先生|先輩)+$/i, '').trim();
    s = s.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    s = s.replace(/[\s\u3000・･_]+/g, '');
    return s;
  }

  function hasTrailingHonorific(str) {
    return /(?:さん|くん|君|ちゃん|たん|様|さま|氏|殿|先生|先輩)$/i.test(String(str || '').normalize('NFKC').trim());
  }

  function collectCollabCatalogAndVariants() {
    const map = {};
    const ensure = (name) => {
      if (!map[name]) {
        map[name] = {
          name,
          normKey: normalizePersonVariantKey(name),
          streamCount: 0,
          fullCount: 0,
          shortCount: 0,
          setlistCount: 0,
          eventCount: 0,
          releaseCount: 0,
          youtubeCount: 0,
          setlistSessions: new Set(),
          totalRecords: 0,
          inVariantGroup: false
        };
      }
      return map[name];
    };

    (appData.streams || []).forEach(s => {
      if (!s || !s.collab) return;
      const uniq = Array.from(new Set(splitPersonNames(s.collab).filter(n => !isExcludedSelfOrEmptyPerson(n))));
      uniq.forEach(n => {
        const rec = ensure(n);
        rec.streamCount += 1;
        rec.totalRecords += 1;
      });
    });

    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      const names = [];
      [v.vocal, v.collab].forEach(src => {
        splitPersonNames(src || '').forEach(n => {
          if (!isExcludedSelfOrEmptyPerson(n) && !names.includes(n)) names.push(n);
        });
      });
      names.forEach(n => {
        const rec = ensure(n);
        rec.fullCount += 1;
        rec.totalRecords += 1;
      });
    });

    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      const names = [];
      [v.collab, v.vocal].forEach(src => {
        splitPersonNames(src || '').forEach(n => {
          if (!isExcludedSelfOrEmptyPerson(n) && !names.includes(n)) names.push(n);
        });
      });
      names.forEach(n => {
        const rec = ensure(n);
        rec.shortCount += 1;
        rec.totalRecords += 1;
      });
    });

    (appData.setlist || []).forEach(r => {
      if (!r || !r.collab || isSetlistRowNotSung(r)) return;
      const uniq = Array.from(new Set(splitPersonNames(r.collab).filter(n => !isExcludedSelfOrEmptyPerson(n))));
      const sessKey = `${r.dateStr || ''}__${r.streamTitle || ''}`;
      uniq.forEach(n => {
        const rec = ensure(n);
        rec.setlistCount += 1;
        rec.setlistSessions.add(sessKey);
        rec.totalRecords += 1;
      });
    });

    (appData.events || []).forEach(ev => {
      if (!ev || !ev.collab) return;
      const uniq = Array.from(new Set(splitPersonNames(ev.collab).filter(n => !isExcludedSelfOrEmptyPerson(n))));
      uniq.forEach(n => {
        const rec = ensure(n);
        rec.eventCount += 1;
        rec.totalRecords += 1;
      });
    });

    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      const names = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
      names.filter(n => !isExcludedSelfOrEmptyPerson(n)).forEach(n => {
        const rec = ensure(n);
        rec.releaseCount += 1;
        rec.totalRecords += 1;
      });
    });

    (appData.youtubeVideos || []).forEach(v => {
      if (!v || !v.collab) return;
      const uniq = Array.from(new Set(splitPersonNames(v.collab).filter(n => !isExcludedSelfOrEmptyPerson(n))));
      uniq.forEach(n => {
        const rec = ensure(n);
        rec.youtubeCount += 1;
        rec.totalRecords += 1;
      });
    });

    const entries = Object.values(map).map(e => ({
      ...e,
      setlistSessionCount: e.setlistSessions.size,
      activityWeight: e.streamCount + e.fullCount + e.shortCount + e.setlistSessions.size + e.eventCount + e.releaseCount + e.youtubeCount
    }));

    const byNorm = {};
    entries.forEach(e => {
      if (!e.normKey) return;
      if (!byNorm[e.normKey]) byNorm[e.normKey] = [];
      byNorm[e.normKey].push(e);
    });

    const variantGroups = [];
    const ignoredGroups = [];
    Object.values(byNorm).forEach(grp => {
      if (grp.length < 2) return;
      const sortedGrp = grp.slice().sort((a, b) => {
        if (b.activityWeight !== a.activityWeight) return b.activityWeight - a.activityWeight;
        const aHon = hasTrailingHonorific(a.name) ? 1 : 0;
        const bHon = hasTrailingHonorific(b.name) ? 1 : 0;
        if (aHon !== bHon) return aHon - bHon;
        return b.totalRecords - a.totalRecords || a.name.localeCompare(b.name, 'ja');
      });
      const sig = makeVariantIgnoreSignature(sortedGrp.map(x => x.name));
      const grpObj = {
        sig,
        canonical: sortedGrp[0].name,
        names: sortedGrp.map(x => x.name),
        label: sortedGrp.map(x => x.name).join(' / '),
        totalWeight: sortedGrp.reduce((acc, x) => acc + x.activityWeight, 0)
      };
      if (isVariantGroupIgnored('collab', sig)) {
        ignoredGroups.push(grpObj);
        return;
      }
      sortedGrp.forEach(item => {
        item.inVariantGroup = true;
        item.variantGroupSig = sig;
      });
      variantGroups.push(grpObj);
    });
    variantGroups.sort((a, b) => b.totalWeight - a.totalWeight);

    return { entries, variantGroups, ignoredGroups };
  }

  function isEmptyCreditPlaceholder(rawName) {
    const n = cleanSingleLineField(rawName);
    return !n || /^(-|－)$/.test(n);
  }

  function normalizeCreditVariantKey(str) {
    let s = String(str || '').normalize('NFKC').trim().toLowerCase();
    s = s.replace(/^[@＠]+/, '');
    s = s.replace(/[（(][^）)]*(?:敬称略)[^）)]*[）)]$/i, '').trim();
    s = s.replace(/(?:さん|くん|君|ちゃん|たん|様|さま|氏|殿|先生|先輩)+$/i, '').trim();
    s = s.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    s = s.replace(/[\s\u3000・･_.\-ー。!！?？☆彡★♪]+/g, '');
    return s;
  }

  function normalizeCreditGroupKey(str) {
    const fullKey = normalizeCreditVariantKey(str);
    const raw = String(str || '').normalize('NFKC').trim();
    const stripped = raw.replace(/\s*[（(][^）)]+[）)]\s*$/, '').trim();
    if (stripped && stripped !== raw) {
      const baseKey = normalizeCreditVariantKey(stripped);
      if (baseKey.length >= 2) return baseKey;
    }
    return fullKey;
  }

  function collectCreditCatalogAndVariants() {
    const map = {};
    const ensure = (rawName) => {
      const name = cleanSingleLineField(rawName);
      if (isEmptyCreditPlaceholder(name)) return null;
      if (!map[name]) {
        map[name] = {
          name,
          normKey: normalizeCreditVariantKey(name),
          groupKey: normalizeCreditGroupKey(name),
          roleWorkSets: {
            music: new Set(),
            illustration: new Set(),
            movie: new Set(),
            mix: new Set()
          },
          fullUids: new Set(),
          shortUids: new Set(),
          releaseUids: new Set(),
          workTitlesSet: new Set(),
          latestDateStr: '',
          latestSortKey: '',
          inVariantGroup: false,
          variantGroupSig: ''
        };
      }
      return map[name];
    };

    const registerRole = (sourceKind, item, roleKey, rawVal) => {
      const s = cleanSingleLineField(rawVal);
      if (isEmptyCreditPlaceholder(s)) return;
      const names = Array.from(new Set(splitPersonNames(s).map(cleanSingleLineField).filter(n => !isEmptyCreditPlaceholder(n))));
      if (!names.length) return;
      const uid = item._uid || `${sourceKind}_${item.sortKey || ''}_${item.title || ''}`;
      const workTitle = cleanSingleLineField(item.title || '');
      const sk = String(item.sortKey || '').slice(0, 8);
      const ds = String(item.dateStr || '').split(' ')[0];

      names.forEach(n => {
        const rec = ensure(n);
        if (!rec) return;
        rec.roleWorkSets[roleKey].add(`${sourceKind}:${uid}`);
        if (sourceKind === 'full') rec.fullUids.add(uid);
        else if (sourceKind === 'short') rec.shortUids.add(uid);
        else if (sourceKind === 'release') rec.releaseUids.add(uid);
        if (workTitle) rec.workTitlesSet.add(workTitle);
        if (sk && sk >= rec.latestSortKey) {
          rec.latestSortKey = sk;
          rec.latestDateStr = ds;
        }
      });
    };

    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      registerRole('full', v, 'music', v.composer);
      registerRole('full', v, 'illustration', v.illustrator);
      registerRole('full', v, 'movie', v.movie);
      registerRole('full', v, 'mix', v.mix);
    });

    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      registerRole('short', v, 'music', v.composer);
      registerRole('short', v, 'illustration', v.illustrator);
      registerRole('short', v, 'movie', v.movie);
      registerRole('short', v, 'mix', v.mix);
    });

    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      registerRole('release', rel, 'illustration', rel.illustrator);
      getReleaseEffectiveTracks(rel).forEach(tr => {
        if (tr && tr.composer) {
          registerRole('release', rel, 'music', tr.composer);
          const trTitle = cleanSingleLineField(tr.title || '');
          if (trTitle) {
            splitPersonNames(tr.composer).map(cleanSingleLineField).forEach(n => {
              if (map[n]) map[n].workTitlesSet.add(trTitle);
            });
          }
        }
      });
    });

    const entries = Object.values(map).map(e => {
      const roleCounts = {
        music: e.roleWorkSets.music.size,
        illustration: e.roleWorkSets.illustration.size,
        movie: e.roleWorkSets.movie.size,
        mix: e.roleWorkSets.mix.size
      };
      const fullCount = e.fullUids.size;
      const shortCount = e.shortUids.size;
      const releaseCount = e.releaseUids.size;
      const totalWorks = fullCount + shortCount + releaseCount;
      const totalRoleAssignments = roleCounts.music + roleCounts.illustration + roleCounts.movie + roleCounts.mix;
      return {
        name: e.name,
        normKey: e.normKey,
        groupKey: e.groupKey,
        roleCounts,
        fullCount,
        shortCount,
        releaseCount,
        totalRecords: totalRoleAssignments,
        activityWeight: totalWorks,
        workTitlesList: Array.from(e.workTitlesSet),
        latestDateStr: e.latestDateStr,
        latestSortKey: e.latestSortKey,
        inVariantGroup: false,
        variantGroupSig: ''
      };
    });

    const byGroup = {};
    entries.forEach(e => {
      const gk = e.groupKey || e.normKey;
      if (!gk) return;
      if (!byGroup[gk]) byGroup[gk] = [];
      byGroup[gk].push(e);
    });

    const variantGroups = [];
    const ignoredGroups = [];
    Object.values(byGroup).forEach(grp => {
      if (grp.length < 2) return;
      const sortedGrp = grp.slice().sort((a, b) => {
        if (b.activityWeight !== a.activityWeight) return b.activityWeight - a.activityWeight;
        const aHon = hasTrailingHonorific(a.name) ? 1 : 0;
        const bHon = hasTrailingHonorific(b.name) ? 1 : 0;
        if (aHon !== bHon) return aHon - bHon;
        if (b.totalRecords !== a.totalRecords) return b.totalRecords - a.totalRecords;
        return b.latestSortKey.localeCompare(a.latestSortKey) || a.name.localeCompare(b.name, 'ja');
      });
      const sig = makeVariantIgnoreSignature(sortedGrp.map(x => x.name));
      const rolesSet = new Set();
      sortedGrp.forEach(it => {
        ['music', 'illustration', 'movie', 'mix'].forEach(rk => {
          if (it.roleCounts[rk] > 0) rolesSet.add(rk);
        });
      });
      const grpObj = {
        sig,
        canonical: sortedGrp[0].name,
        names: sortedGrp.map(x => x.name),
        label: sortedGrp.map(x => x.name).join(' / '),
        rolesSet,
        totalWeight: sortedGrp.reduce((acc, x) => acc + x.activityWeight, 0)
      };
      if (isVariantGroupIgnored('credit', sig)) {
        ignoredGroups.push(grpObj);
        return;
      }
      sortedGrp.forEach(item => {
        item.inVariantGroup = true;
        item.variantGroupSig = sig;
      });
      variantGroups.push(grpObj);
    });
    variantGroups.sort((a, b) => b.totalWeight - a.totalWeight);

    return { entries, variantGroups, ignoredGroups };
  }

  // Short動画タイトルから末尾の #Shorts 等を除いた純粋な曲名を抽出
  function extractCleanShortSongTitle(rawTitle) {
    const s = cleanSingleLineField(rawTitle);
    if (!s) return '';
    const stripped = s.replace(/\s*#shorts?\b.*$/i, '').trim();
    return stripped || s;
  }

  // セトリ曲名の表記ゆれ検出用キー（記号・スペース・かなカナ差・末尾の副題括弧・#Shortsを吸収）
  function normalizeSongVariantGroupKey(title) {
    const raw = extractCleanShortSongTitle(title);
    if (!raw) return '';
    const strict = normalizeSongMatchKey(raw)
      .replace(/[♪♫♬♩☆★♡♥❤♦♣♠■□◆◇●○◎△▲▽▼※†‡°]+/g, '');
    let stripped = raw
      .replace(/\s*【[^】]+】\s*$/g, '')
      .replace(/\s*[（(][^）)]*(?:ver\.?|version|arrange|cover|short|shorts|inst|feat\.?|ft\.?|歌ってみた|カバー)[^）)]*[）)]\s*$/gi, '')
      .trim();
    const baseKey = normalizeSongMatchKey(stripped)
      .replace(/[♪♫♬♩☆★♡♥❤♦♣♠■□◆◇●○◎△▲▽▼※†‡°]+/g, '');
    if (baseKey.length >= 3) return baseKey;
    return strict;
  }

  function collectSongCatalogAndVariants() {
    const mvTitlesSet = new Set();
    const mvByVariantKey = {};
    (appData.fullVideos || []).forEach(v => {
      const t = cleanSingleLineField(v && v.title);
      if (!t) return;
      mvTitlesSet.add(t);
      const vk = normalizeSongVariantGroupKey(t);
      if (vk && !mvByVariantKey[vk]) mvByVariantKey[vk] = t;
    });

    const shortTitlesSet = new Set();
    const shortByVariantKey = {};
    (appData.shortVideos || []).forEach(v => {
      const t = extractCleanShortSongTitle(v && v.title);
      if (!t) return;
      shortTitlesSet.add(t);
      const vk = normalizeSongVariantGroupKey(t);
      if (vk && !shortByVariantKey[vk]) shortByVariantKey[vk] = t;
    });

    const relTitlesSet = new Set();
    const relByVariantKey = {};
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      getReleaseEffectiveTracks(rel).forEach(tr => {
        const t = cleanSingleLineField(tr && tr.title);
        if (!t) return;
        relTitlesSet.add(t);
        const vk = normalizeSongVariantGroupKey(t);
        if (vk && !relByVariantKey[vk]) relByVariantKey[vk] = t;
      });
    });

    const map = {};
    const ensureEntry = (title) => {
      if (!map[title]) {
        map[title] = {
          name: title,
          normKey: normalizeSongVariantGroupKey(title),
          setlistCount: 0,
          releaseTrackCount: 0,
          totalRecords: 0,
          sessions: new Set(),
          releaseUids: new Set(),
          releaseNames: new Set(),
          typeCounts: {},
          latestDateStr: '',
          latestSortKey: '',
          mvExactMatch: mvTitlesSet.has(title),
          shortExactMatch: shortTitlesSet.has(title),
          relExactMatch: relTitlesSet.has(title),
          mvSuggestedTitle: '',
          shortSuggestedTitle: '',
          relSuggestedTitle: '',
          inVariantGroup: false
        };
      }
      return map[title];
    };

    (appData.setlist || []).forEach(r => {
      if (!r || isSetlistRowNotSung(r)) return;
      const title = String(r.title || '').trim();
      if (!title) return;
      const rec = ensureEntry(title);
      rec.setlistCount += 1;
      rec.totalRecords += 1;
      rec.sessions.add(`${r.dateStr || ''}__${r.streamTitle || ''}`);
      const tp = normalizeSetlistType(r.type);
      rec.typeCounts[tp] = (rec.typeCounts[tp] || 0) + 1;
      const sk = String(r.sortKey || '').slice(0, 8);
      if (sk && sk >= rec.latestSortKey) {
        rec.latestSortKey = sk;
        rec.latestDateStr = String(r.dateStr || '').split(' ')[0];
      }
    });

    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      const relName = cleanSingleLineField(rel.title || '(無題)');
      const sk = String(rel.sortKey || '').slice(0, 8);
      const ds = String(rel.dateStr || '').split(' ')[0];
      getReleaseEffectiveTracks(rel).forEach(tr => {
        const title = cleanSingleLineField(tr && tr.title);
        if (!title) return;
        const rec = ensureEntry(title);
        rec.releaseTrackCount += 1;
        rec.totalRecords += 1;
        if (rel._uid) rec.releaseUids.add(rel._uid);
        if (relName) rec.releaseNames.add(relName);
        if (sk && sk >= rec.latestSortKey) {
          rec.latestSortKey = sk;
          rec.latestDateStr = ds;
        }
      });
    });

    const entries = Object.values(map).map(e => ({
      ...e,
      sessionCount: e.sessions.size,
      releaseCount: e.releaseUids.size,
      releaseNamesList: Array.from(e.releaseNames),
      activityWeight: e.setlistCount + e.releaseUids.size
    }));

    const byNorm = {};
    entries.forEach(e => {
      if (!e.normKey) return;
      if (!byNorm[e.normKey]) byNorm[e.normKey] = [];
      byNorm[e.normKey].push(e);
    });

    const variantGroups = [];
    const ignoredGroups = [];
    Object.entries(byNorm).forEach(([vk, grp]) => {
      const mvCand = mvByVariantKey[vk] || '';
      const shortCand = shortByVariantKey[vk] || '';
      const relCand = relByVariantKey[vk] || '';
      if (grp.length >= 2) {
        const sortedGrp = grp.slice().sort((a, b) => {
          if (a.mvExactMatch !== b.mvExactMatch) return a.mvExactMatch ? -1 : 1;
          if (a.relExactMatch !== b.relExactMatch) return a.relExactMatch ? -1 : 1;
          if (a.shortExactMatch !== b.shortExactMatch) return a.shortExactMatch ? -1 : 1;
          if (b.totalRecords !== a.totalRecords) return b.totalRecords - a.totalRecords;
          return b.latestSortKey.localeCompare(a.latestSortKey) || a.name.localeCompare(b.name, 'ja');
        });
        const sigTokens = sortedGrp.map(x => x.name);
        if (mvCand && !sigTokens.includes(mvCand)) sigTokens.push(`MV:${mvCand}`);
        if (relCand && relCand !== mvCand && !sigTokens.includes(relCand)) sigTokens.push(`Release:${relCand}`);
        if (shortCand && shortCand !== mvCand && shortCand !== relCand && !sigTokens.includes(shortCand)) sigTokens.push(`Short:${shortCand}`);
        const sig = makeVariantIgnoreSignature(sigTokens);
        const topHasAuthMatch = sortedGrp[0].mvExactMatch || sortedGrp[0].relExactMatch || sortedGrp[0].shortExactMatch;
        const canonical = topHasAuthMatch ? sortedGrp[0].name : (mvCand || relCand || shortCand || sortedGrp[0].name);
        const grpObj = {
          sig,
          canonical,
          names: sortedGrp.map(x => x.name),
          label: sortedGrp.map(x => x.name).join(' / '),
          totalWeight: sortedGrp.reduce((acc, x) => acc + x.totalRecords, 0)
        };
        if (isVariantGroupIgnored('song', sig)) {
          ignoredGroups.push(grpObj);
          return;
        }
        sortedGrp.forEach(item => {
          item.inVariantGroup = true;
          item.variantGroupSig = sig;
          if (mvCand && mvCand !== item.name) item.mvSuggestedTitle = mvCand;
          if (relCand && relCand !== item.name && relCand !== mvCand) item.relSuggestedTitle = relCand;
          if (shortCand && shortCand !== item.name && shortCand !== mvCand && shortCand !== relCand) item.shortSuggestedTitle = shortCand;
        });
        variantGroups.push(grpObj);
      } else if (grp.length === 1) {
        const item = grp[0];
        let flaggedPrimary = false;

        // 1. Full動画(MV)タイトルとの表記差チェック
        if (mvCand && item.name !== mvCand) {
          const mvSig = makeVariantIgnoreSignature([item.name, `MV:${mvCand}`]);
          const mvGrpObj = {
            sig: mvSig,
            canonical: mvCand,
            names: [item.name],
            label: `${item.name} ⇄ MV:${mvCand}`,
            totalWeight: item.totalRecords
          };
          if (isVariantGroupIgnored('song', mvSig)) {
            ignoredGroups.push(mvGrpObj);
          } else {
            item.inVariantGroup = true;
            item.variantGroupSig = mvSig;
            item.mvSuggestedTitle = mvCand;
            variantGroups.push(mvGrpObj);
            flaggedPrimary = true;
          }
        }

        // 2. Release収録曲タイトルとの表記差チェック
        if (relCand && item.name !== relCand && relCand !== mvCand && !item.mvExactMatch) {
          const relSig = makeVariantIgnoreSignature([item.name, `Release:${relCand}`]);
          const relGrpObj = {
            sig: relSig,
            canonical: relCand,
            names: [item.name],
            label: `${item.name} ⇄ Release:${relCand}`,
            totalWeight: item.totalRecords
          };
          if (isVariantGroupIgnored('song', relSig)) {
            ignoredGroups.push(relGrpObj);
          } else {
            item.relSuggestedTitle = relCand;
            if (!flaggedPrimary) {
              item.inVariantGroup = true;
              item.variantGroupSig = relSig;
              variantGroups.push(relGrpObj);
              flaggedPrimary = true;
            }
          }
        }

        // 3. Short動画タイトルとの表記差チェック（FullまたはReleaseと既に完全一致している曲は不要な候補を出さない）
        if (shortCand && item.name !== shortCand && shortCand !== mvCand && shortCand !== relCand && !item.mvExactMatch && !item.relExactMatch) {
          const shSig = makeVariantIgnoreSignature([item.name, `Short:${shortCand}`]);
          const shGrpObj = {
            sig: shSig,
            canonical: shortCand,
            names: [item.name],
            label: `${item.name} ⇄ Short:${shortCand}`,
            totalWeight: item.totalRecords
          };
          if (isVariantGroupIgnored('song', shSig)) {
            ignoredGroups.push(shGrpObj);
          } else {
            item.shortSuggestedTitle = shortCand;
            if (!flaggedPrimary) {
              item.inVariantGroup = true;
              item.variantGroupSig = shSig;
              variantGroups.push(shGrpObj);
            }
          }
        }
      }
    });
    variantGroups.sort((a, b) => b.totalWeight - a.totalWeight);

    return { entries, variantGroups, ignoredGroups };
  }

  function getActiveVariantSubModeState() {
    if (variantFixSubMode === 'song') {
      return {
        mode: 'song',
        selectedSet: songMergeSelectedSet,
        isManual: isSongTargetManual,
        setManual: v => { isSongTargetManual = v; },
        catalogCache: songCatalogCache,
        variantGroupsCache: songVariantGroupsCache
      };
    }
    if (variantFixSubMode === 'credit') {
      return {
        mode: 'credit',
        selectedSet: creditMergeSelectedSet,
        isManual: isCreditTargetManual,
        setManual: v => { isCreditTargetManual = v; },
        catalogCache: creditCatalogCache,
        variantGroupsCache: creditVariantGroupsCache
      };
    }
    return {
      mode: 'collab',
      selectedSet: collabMergeSelectedSet,
      isManual: isCollabTargetManual,
      setManual: v => { isCollabTargetManual = v; },
      catalogCache: collabCatalogCache,
      variantGroupsCache: collabVariantGroupsCache
    };
  }

  function updateCollabMergeSummaryBar() {
    const sumEl = el('collabMergeSelectionSummary');
    const clrBtn = el('collabMergeClearSelBtn');
    const inp = el('collabMergeTargetInput');
    const st = getActiveVariantSubModeState();
    const isSong = st.mode === 'song';
    const isCredit = st.mode === 'credit';

    const selectedArr = Array.from(st.selectedSet);
    if (clrBtn) clrBtn.classList.toggle('hidden', selectedArr.length === 0);
    if (sumEl) {
      if (!selectedArr.length) {
        sumEl.textContent = isSong
          ? '変更・統一したい曲名にチェックを入れてください（Setlist・Release収録曲の改名・統合が可能）'
          : (isCredit
              ? '変更・統一したいクレジット名にチェックを入れてください（1名の改名・複数表記の統合どちらも可）'
              : '変更・統一したいコラボ名にチェックを入れてください（複数選択可）');
      } else {
        const preview = selectedArr.slice(0, 3).join(' / ') + (selectedArr.length > 3 ? ` ほか${selectedArr.length - 3}件` : '');
        sumEl.textContent = `選択中 (${selectedArr.length}${isSong ? '曲' : '名'})：${preview}`;
      }
    }
    if (inp && !st.isManual) {
      if (!selectedArr.length) {
        inp.value = '';
      } else {
        const selectedEntries = st.catalogCache.filter(e => st.selectedSet.has(e.name));
        if (selectedEntries.length) {
          if (isSong) {
            selectedEntries.sort((a, b) => {
              if (a.mvExactMatch !== b.mvExactMatch) return a.mvExactMatch ? -1 : 1;
              if (a.relExactMatch !== b.relExactMatch) return a.relExactMatch ? -1 : 1;
              if (a.shortExactMatch !== b.shortExactMatch) return a.shortExactMatch ? -1 : 1;
              return b.totalRecords - a.totalRecords || a.name.localeCompare(b.name, 'ja');
            });
            const top = selectedEntries[0];
            if (top.mvExactMatch || top.relExactMatch || top.shortExactMatch) {
              inp.value = top.name;
            } else if (selectedEntries.length === 1 && (top.mvSuggestedTitle || top.relSuggestedTitle || top.shortSuggestedTitle)) {
              inp.value = top.mvSuggestedTitle || top.relSuggestedTitle || top.shortSuggestedTitle;
            } else {
              inp.value = top.name;
            }
          } else {
            selectedEntries.sort((a, b) => {
              if (b.activityWeight !== a.activityWeight) return b.activityWeight - a.activityWeight;
              const aHon = hasTrailingHonorific(a.name) ? 1 : 0;
              const bHon = hasTrailingHonorific(b.name) ? 1 : 0;
              if (aHon !== bHon) return aHon - bHon;
              return b.totalRecords - a.totalRecords || a.name.localeCompare(b.name, 'ja');
            });
            inp.value = selectedEntries[0].name;
          }
        }
      }
    }
  }

  window.onCollabMergeSortChange = function (val) {
    collabMergeSortMode = val || 'variant';
    renderEditFinderList();
  };

  window.onCollabMergeTargetManualInput = function () {
    const v = (el('collabMergeTargetInput')?.value || '').trim();
    getActiveVariantSubModeState().setManual(v !== '');
  };

  window.clearCollabMergeSelection = function () {
    const st = getActiveVariantSubModeState();
    st.selectedSet.clear();
    st.setManual(false);
    if (el('collabMergeTargetInput')) el('collabMergeTargetInput').value = '';
    renderEditFinderList();
  };

  window.toggleCollabMergeRow = function (idx) {
    const st = getActiveVariantSubModeState();
    const entry = st.catalogCache[idx];
    if (!entry) return;
    if (st.selectedSet.has(entry.name)) st.selectedSet.delete(entry.name);
    else st.selectedSet.add(entry.name);
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  window.setCollabMergeCanonicalByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const st = getActiveVariantSubModeState();
    const entry = st.catalogCache[idx];
    if (!entry) return;
    st.selectedSet.add(entry.name);
    st.setManual(true);
    const inp = el('collabMergeTargetInput');
    if (inp) inp.value = entry.name;
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  window.applyMvSuggestedSongTitleByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = songCatalogCache[idx];
    if (!entry || !entry.mvSuggestedTitle) return;
    songMergeSelectedSet.add(entry.name);
    isSongTargetManual = true;
    const inp = el('collabMergeTargetInput');
    if (inp) inp.value = entry.mvSuggestedTitle;
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  window.applyShortSuggestedSongTitleByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = songCatalogCache[idx];
    if (!entry || !entry.shortSuggestedTitle) return;
    songMergeSelectedSet.add(entry.name);
    isSongTargetManual = true;
    const inp = el('collabMergeTargetInput');
    if (inp) inp.value = entry.shortSuggestedTitle;
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  window.applyRelSuggestedSongTitleByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = songCatalogCache[idx];
    if (!entry || !entry.relSuggestedTitle) return;
    songMergeSelectedSet.add(entry.name);
    isSongTargetManual = true;
    const inp = el('collabMergeTargetInput');
    if (inp) inp.value = entry.relSuggestedTitle;
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  function addIgnoredVariantSignature(subMode, sig, labelForToast = '') {
    if (!sig) return;
    const store = ensureIgnoredVariantsStore();
    const list = subMode === 'song' ? store.song : (subMode === 'credit' ? store.credit : store.collab);
    if (!list.includes(sig)) {
      list.push(sig);
    }
    const activeSet = subMode === 'song' ? songMergeSelectedSet : (subMode === 'credit' ? creditMergeSelectedSet : collabMergeSelectedSet);
    sig.split('||').forEach(tok => {
      activeSet.delete(tok);
      if (tok.startsWith('MV:')) activeSet.delete(tok.slice(3));
      if (tok.startsWith('Short:')) activeSet.delete(tok.slice(6));
      if (tok.startsWith('Release:')) activeSet.delete(tok.slice(8));
    });
    saveStateToLocal();
    markPendingChanges(1);
    renderEditFinderList();
    showToast(labelForToast ? `「${labelForToast}」を表記ゆれ候補から除きました` : '表記ゆれ候補から除きました');
  }

  window.ignoreVariantGroupByIdx = function (grpIdx, ev) {
    if (ev) ev.stopPropagation();
    const st = getActiveVariantSubModeState();
    const grp = st.variantGroupsCache[grpIdx];
    if (!grp || !grp.sig) return;
    addIgnoredVariantSignature(st.mode, grp.sig, grp.label);
  };

  window.ignoreVariantByEntryIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const st = getActiveVariantSubModeState();
    const entry = st.catalogCache[idx];
    if (!entry || !entry.variantGroupSig) return;
    addIgnoredVariantSignature(st.mode, entry.variantGroupSig, entry.name);
  };

  window.toggleIgnoredVariantsPanel = function () {
    showIgnoredVariantsPanel = !showIgnoredVariantsPanel;
    renderEditFinderList();
  };

  window.restoreIgnoredVariantByIdx = function (igIdx) {
    const grp = ignoredVariantGroupsCache[igIdx];
    if (!grp || !grp.sig) return;
    const store = ensureIgnoredVariantsStore();
    const key = variantFixSubMode === 'song' ? 'song' : (variantFixSubMode === 'credit' ? 'credit' : 'collab');
    store[key] = (store[key] || []).filter(s => s !== grp.sig);
    if (!store[key].length) showIgnoredVariantsPanel = false;
    saveStateToLocal();
    markPendingChanges(1);
    renderEditFinderList();
    showToast(`「${grp.label}」を表記ゆれ候補に戻しました`);
  };

  function buildVariantGroupsHeaderHtml(variantGroups, ignoredGroups) {
    ignoredVariantGroupsCache = ignoredGroups || [];
    const hasActive = variantGroups.length > 0;
    const hasIgnored = ignoredVariantGroupsCache.length > 0;
    if (!hasActive && !hasIgnored) return '';

    const dismissTip = variantFixSubMode === 'song' ? '別アレンジ等のため表記ゆれ候補から除く' : '別人等のため表記ゆれ候補から除く';
    let html = '<div class="w-full space-y-1.5">';
    html += '<div class="flex flex-wrap items-center gap-1.5">';
    if (hasActive) {
      html += `<span class="text-[10.5px] font-bold text-amber-700 shrink-0">表記ゆれ候補：</span>`;
      html += variantGroups.map((grp, gIdx) => {
        const label = grp.label || grp.names.join(' / ');
        return `<span class="variant-chip-group">
          <button type="button" onclick="selectCollabVariantGroup(${gIdx})" class="variant-chip-main" title="クリックで選択し「${escapeHtml(grp.canonical)}」を統一後にセット">${escapeHtml(label)}</button>
          <button type="button" onclick="ignoreVariantGroupByIdx(${gIdx}, event)" class="variant-chip-dismiss" title="${dismissTip}">×</button>
        </span>`;
      }).join('');
    } else {
      html += `<span class="text-[10.5px] font-semibold text-slate-400">未処理の表記ゆれ候補はありません</span>`;
    }

    if (hasIgnored) {
      html += `<button type="button" onclick="toggleIgnoredVariantsPanel()" class="ml-auto px-2 py-0.5 rounded-[3px] border border-slate-200 bg-white hover:bg-purple-50 text-[10px] font-bold text-slate-500 cursor-pointer whitespace-nowrap">候補除外済 (${ignoredVariantGroupsCache.length}組) ${showIgnoredVariantsPanel ? '▴' : '▾'}</button>`;
    }
    html += '</div>';

    if (hasIgnored && showIgnoredVariantsPanel) {
      html += `<div class="p-2 rounded-[3px] bg-slate-50 border border-slate-200/80 flex flex-wrap items-center gap-1.5">
        <span class="text-[10px] font-bold text-slate-500 shrink-0">除外中（クリックで候補に戻す）：</span>
        ${ignoredVariantGroupsCache.map((grp, igIdx) => `
          <button type="button" onclick="restoreIgnoredVariantByIdx(${igIdx})" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-white hover:bg-purple-50 border border-slate-200 text-[10px] font-semibold text-slate-600 cursor-pointer" title="クリックで表記ゆれ候補に戻す">
            <span>${escapeHtml(grp.label)}</span>
            <span class="text-purple-700 font-bold">戻す</span>
          </button>
        `).join('')}
      </div>`;
    }
    html += '</div>';
    return html;
  }

  window.selectCollabVariantGroup = function (grpIdx) {
    const st = getActiveVariantSubModeState();
    const grp = st.variantGroupsCache[grpIdx];
    if (!grp) return;
    st.selectedSet.clear();
    (grp.names || []).forEach(n => st.selectedSet.add(n));
    st.setManual(true);
    const inp = el('collabMergeTargetInput');
    if (inp) inp.value = grp.canonical;
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  window.jumpFinderToCollabSource = function (idx, targetKind, ev) {
    if (ev) ev.stopPropagation();
    const st = getActiveVariantSubModeState();
    const entry = st.catalogCache[idx];
    if (!entry) return;
    const ySel = el('finderYearSelect');
    if (ySel) ySel.value = 'all';
    const sInp = el('finderSearchInput');
    if (sInp) sInp.value = entry.name;
    setFinderKind(targetKind);
  };

  function replacePersonNamesInField(rawStr, oldNamesSet, targetName) {
    const orig = String(rawStr == null ? '' : rawStr);
    if (!orig.trim()) return { changed: false, value: orig };
    const tokens = splitPersonNames(orig);
    if (!tokens.length) return { changed: false, value: orig };

    let hitOld = false;
    let renamedAny = false;
    const mapped = [];
    tokens.forEach(tok => {
      if (oldNamesSet.has(tok)) {
        hitOld = true;
        if (tok !== targetName) renamedAny = true;
        if (!mapped.includes(targetName)) mapped.push(targetName);
      } else {
        if (!mapped.includes(tok)) mapped.push(tok);
      }
    });

    if (!hitOld) return { changed: false, value: orig };
    const hadDuplicateCollapse = mapped.length < tokens.length;
    if (!renamedAny && !hadDuplicateCollapse) return { changed: false, value: orig };
    return { changed: true, value: mapped.join(', ') };
  }

  function replaceCreditNamesInField(rawStr, oldNamesSet, targetTokens) {
    const orig = String(rawStr == null ? '' : rawStr);
    if (!orig.trim()) return { changed: false, value: orig };
    const tokens = splitPersonNames(orig);
    if (!tokens.length) return { changed: false, value: orig };

    let hitOld = false;
    const mapped = [];
    tokens.forEach(tok => {
      if (oldNamesSet.has(tok)) {
        hitOld = true;
        targetTokens.forEach(tt => {
          if (tt && !mapped.includes(tt)) mapped.push(tt);
        });
      } else {
        if (!mapped.includes(tok)) mapped.push(tok);
      }
    });

    if (!hitOld) return { changed: false, value: orig };
    const nextVal = mapped.join(', ');
    if (nextVal === tokens.join(', ') && tokens.length === mapped.length && tokens.every((t, i) => t === mapped[i])) {
      return { changed: false, value: orig };
    }
    return { changed: true, value: nextVal };
  }

  window.executeCollabNameMerge = function () {
    if (variantFixSubMode === 'song') {
      if (!songMergeSelectedSet.size) {
        showToast('変更・統一したい曲名にチェックを入れてください');
        return;
      }
      const targetTitle = (el('collabMergeTargetInput')?.value || '').replace(/[\r\n]+/g, ' ').trim();
      if (!targetTitle) {
        showToast('統一後の曲名を入力してください');
        el('collabMergeTargetInput')?.focus();
        return;
      }

      let cntSetlist = 0;
      const affectedSessions = new Set();
      (appData.setlist || []).forEach(r => {
        if (!r) return;
        const cur = String(r.title || '').trim();
        if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
          cntSetlist += 1;
          affectedSessions.add(`${r.dateStr || ''}__${r.streamTitle || ''}`);
        }
      });

      let cntReleaseTracks = 0;
      const affectedReleases = new Set();
      (appData.releases || []).forEach(rel => {
        if (!rel) return;
        if (Array.isArray(rel.tracks) && rel.tracks.length > 0) {
          rel.tracks.forEach(tr => {
            const cur = cleanSingleLineField(tr && tr.title);
            if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
              cntReleaseTracks += 1;
              affectedReleases.add(rel._uid || rel.title);
            }
          });
        } else if (rel.title && /single|シングル|digital|配信/i.test(String(rel.type || ''))) {
          const cur = cleanSingleLineField(rel.title);
          if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
            cntReleaseTracks += 1;
            affectedReleases.add(rel._uid || rel.title);
          }
        }
      });

      const totalUpdated = cntSetlist + cntReleaseTracks;
      if (totalUpdated === 0) {
        showToast('すでに統一後の曲名と一致しているため変更対象がありません');
        return;
      }

      const fromTitles = Array.from(songMergeSelectedSet).filter(t => t !== targetTitle);
      const fromLabel = fromTitles.join(' / ');
      const targetSummaryParts = [];
      if (cntSetlist > 0) targetSummaryParts.push(`Setlist ${cntSetlist}曲（${affectedSessions.size}枠）`);
      if (cntReleaseTracks > 0) targetSummaryParts.push(`Release ${cntReleaseTracks}曲（${affectedReleases.size}作）`);
      const ok = window.confirm(
        `以下の曲名を「${targetTitle}」へ一括統一しますか？\n\n` +
        `変更前：${fromLabel}\n` +
        `統一後：${targetTitle}\n` +
        `更新対象：${targetSummaryParts.join(' ／ ')}`
      );
      if (!ok) return;

      if (typeof migrateSongMetaKey === 'function') {
        fromTitles.forEach(oldT => migrateSongMetaKey(oldT, targetTitle));
      }
      (appData.setlist || []).forEach(r => {
        if (!r) return;
        const cur = String(r.title || '').trim();
        if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
          r.title = targetTitle;
        }
      });
      (appData.releases || []).forEach(rel => {
        if (!rel) return;
        if (Array.isArray(rel.tracks) && rel.tracks.length > 0) {
          const prevTrack0Title = cleanSingleLineField(rel.tracks[0] && rel.tracks[0].title);
          const wasSingleSameTitle = rel.tracks.length === 1 && cleanSingleLineField(rel.title) === prevTrack0Title;
          let track0Renamed = false;
          rel.tracks.forEach((tr, tIdx) => {
            const cur = cleanSingleLineField(tr && tr.title);
            if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
              tr.title = targetTitle;
              if (tIdx === 0) track0Renamed = true;
            }
          });
          if (track0Renamed && wasSingleSameTitle && /single|シングル|digital|配信/i.test(String(rel.type || ''))) {
            rel.title = targetTitle;
          }
        } else if (rel.title && /single|シングル|digital|配信/i.test(String(rel.type || ''))) {
          const cur = cleanSingleLineField(rel.title);
          if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
            rel.title = targetTitle;
          }
        }
      });

      songMergeSelectedSet.clear();
      isSongTargetManual = false;
      if (el('collabMergeTargetInput')) el('collabMergeTargetInput').value = '';

      saveStateToLocal();
      populateDatalists();
      renderAll();
      markPendingChanges(totalUpdated);
      renderEditFinderList();
      showToast(`曲名を「${targetTitle}」に統一しました（${targetSummaryParts.join('・')}）`);
      return;
    }

    if (variantFixSubMode === 'credit') {
      if (!creditMergeSelectedSet.size) {
        showToast('変更・統一したいクレジット名にチェックを入れてください');
        return;
      }
      const rawTarget = (el('collabMergeTargetInput')?.value || '').replace(/[\r\n]+/g, ' ').trim();
      const targetTokens = Array.from(new Set(splitPersonNames(rawTarget).map(cleanSingleLineField).filter(n => !isEmptyCreditPlaceholder(n))));
      if (!targetTokens.length) {
        showToast('統一後のクレジット名を入力してください');
        el('collabMergeTargetInput')?.focus();
        return;
      }
      const targetDisplay = targetTokens.join(', ');

      let cntFull = 0, cntShort = 0, cntRelease = 0;
      const roleHitCounts = { music: 0, illustration: 0, movie: 0, mix: 0 };

      (appData.fullVideos || []).forEach(v => {
        if (!v) return;
        const cMusic = replaceCreditNamesInField(v.composer, creditMergeSelectedSet, targetTokens).changed;
        const cIllust = replaceCreditNamesInField(v.illustrator, creditMergeSelectedSet, targetTokens).changed;
        const cMovie = replaceCreditNamesInField(v.movie, creditMergeSelectedSet, targetTokens).changed;
        const cMix = replaceCreditNamesInField(v.mix, creditMergeSelectedSet, targetTokens).changed;
        if (cMusic) roleHitCounts.music += 1;
        if (cIllust) roleHitCounts.illustration += 1;
        if (cMovie) roleHitCounts.movie += 1;
        if (cMix) roleHitCounts.mix += 1;
        if (cMusic || cIllust || cMovie || cMix) cntFull += 1;
      });

      (appData.shortVideos || []).forEach(v => {
        if (!v) return;
        const cMusic = replaceCreditNamesInField(v.composer, creditMergeSelectedSet, targetTokens).changed;
        const cIllust = replaceCreditNamesInField(v.illustrator, creditMergeSelectedSet, targetTokens).changed;
        const cMovie = replaceCreditNamesInField(v.movie, creditMergeSelectedSet, targetTokens).changed;
        const cMix = replaceCreditNamesInField(v.mix, creditMergeSelectedSet, targetTokens).changed;
        if (cMusic) roleHitCounts.music += 1;
        if (cIllust) roleHitCounts.illustration += 1;
        if (cMovie) roleHitCounts.movie += 1;
        if (cMix) roleHitCounts.mix += 1;
        if (cMusic || cIllust || cMovie || cMix) cntShort += 1;
      });

      (appData.releases || []).forEach(rel => {
        if (!rel) return;
        let hitRel = false;
        if (replaceCreditNamesInField(rel.illustrator, creditMergeSelectedSet, targetTokens).changed) {
          roleHitCounts.illustration += 1;
          hitRel = true;
        }
        (rel.tracks || []).forEach(tr => {
          if (tr && replaceCreditNamesInField(tr.composer, creditMergeSelectedSet, targetTokens).changed) {
            roleHitCounts.music += 1;
            hitRel = true;
          }
        });
        if (hitRel) cntRelease += 1;
      });

      const totalChanged = cntFull + cntShort + cntRelease;
      if (totalChanged === 0) {
        showToast('すでに統一後のクレジット名と一致しているため変更対象がありません');
        return;
      }

      const fromNames = Array.from(creditMergeSelectedSet).filter(n => n !== targetDisplay);
      const fromLabel = fromNames.length ? fromNames.join(' / ') : Array.from(creditMergeSelectedSet).join(' / ');
      const detailParts = [
        cntFull ? `Full ${cntFull}件` : '',
        cntShort ? `Short ${cntShort}件` : '',
        cntRelease ? `Release ${cntRelease}作` : ''
      ].filter(Boolean).join(' / ');
      const roleParts = [
        roleHitCounts.music ? `Music ${roleHitCounts.music}` : '',
        roleHitCounts.illustration ? `Illust ${roleHitCounts.illustration}` : '',
        roleHitCounts.movie ? `Movie ${roleHitCounts.movie}` : '',
        roleHitCounts.mix ? `MIX ${roleHitCounts.mix}` : ''
      ].filter(Boolean).join('・');

      const ok = window.confirm(
        `以下のクレジット名を「${targetDisplay}」へ一括統一しますか？\n\n` +
        `変更前：${fromLabel}\n` +
        `統一後：${targetDisplay}\n` +
        `更新対象：計${totalChanged}件（${detailParts}${roleParts ? ` ／ ${roleParts}` : ''}）`
      );
      if (!ok) return;

      const applyField = (obj, key) => {
        if (!obj || !obj[key]) return;
        const res = replaceCreditNamesInField(obj[key], creditMergeSelectedSet, targetTokens);
        if (res.changed) obj[key] = res.value;
      };

      (appData.fullVideos || []).forEach(v => {
        applyField(v, 'composer');
        applyField(v, 'illustrator');
        applyField(v, 'movie');
        applyField(v, 'mix');
      });
      (appData.shortVideos || []).forEach(v => {
        applyField(v, 'composer');
        applyField(v, 'illustrator');
        applyField(v, 'movie');
        applyField(v, 'mix');
      });
      (appData.releases || []).forEach(rel => {
        if (!rel) return;
        applyField(rel, 'illustrator');
        (rel.tracks || []).forEach(tr => applyField(tr, 'composer'));
      });

      ['editFieldComposer', 'editFieldIllustrator', 'editFieldMovie', 'editFieldMix', 'editFieldRelIllustrator'].forEach(id => {
        const node = el(id);
        if (node && node.value) {
          const r = replaceCreditNamesInField(node.value, creditMergeSelectedSet, targetTokens);
          if (r.changed) node.value = r.value;
        }
      });

      creditMergeSelectedSet.clear();
      isCreditTargetManual = false;
      if (el('collabMergeTargetInput')) el('collabMergeTargetInput').value = '';

      saveStateToLocal();
      populateDatalists();
      renderAll();
      markPendingChanges(totalChanged);
      renderEditFinderList();
      showToast(`クレジット名を「${targetDisplay}」に統一しました（計${totalChanged}件更新）`);
      return;
    }

    if (!collabMergeSelectedSet.size) {
      showToast('変更・統一したいコラボ名にチェックを入れてください');
      return;
    }
    const rawTarget = (el('collabMergeTargetInput')?.value || '').trim();
    const targetName = rawTarget.replace(/[,、\r\n]+/g, ' ').trim();
    if (!targetName) {
      showToast('統一後の名前を入力してください');
      el('collabMergeTargetInput')?.focus();
      return;
    }

    let cntStream = 0, cntFull = 0, cntShort = 0, cntSetlist = 0, cntEvent = 0, cntRelease = 0, cntYoutube = 0;
    (appData.streams || []).forEach(s => {
      if (s && replacePersonNamesInField(s.collab, collabMergeSelectedSet, targetName).changed) cntStream += 1;
    });
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      const c1 = replacePersonNamesInField(v.vocal, collabMergeSelectedSet, targetName).changed;
      const c2 = replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName).changed;
      if (c1 || c2) cntFull += 1;
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      const c1 = replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName).changed;
      const c2 = replacePersonNamesInField(v.vocal, collabMergeSelectedSet, targetName).changed;
      if (c1 || c2) cntShort += 1;
    });
    (appData.setlist || []).forEach(r => {
      if (r && replacePersonNamesInField(r.collab, collabMergeSelectedSet, targetName).changed) cntSetlist += 1;
    });
    (appData.events || []).forEach(e => {
      if (e && replacePersonNamesInField(e.collab, collabMergeSelectedSet, targetName).changed) cntEvent += 1;
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      let hit = replacePersonNamesInField(rel.collab, collabMergeSelectedSet, targetName).changed;
      (rel.tracks || []).forEach(tr => {
        if (tr && replacePersonNamesInField(tr.collab, collabMergeSelectedSet, targetName).changed) hit = true;
      });
      if (hit) cntRelease += 1;
    });
    (appData.youtubeVideos || []).forEach(v => {
      if (v && replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName).changed) cntYoutube += 1;
    });

    const totalChanged = cntStream + cntFull + cntShort + cntSetlist + cntEvent + cntRelease + cntYoutube;
    if (totalChanged === 0) {
      showToast('すでに統一後の名前と一致しているため変更対象がありません');
      return;
    }

    const fromNames = Array.from(collabMergeSelectedSet).filter(n => n !== targetName);
    const fromLabel = fromNames.length ? fromNames.join(' / ') : targetName;
    const detailParts = [
      cntStream ? `配信 ${cntStream}件` : '',
      cntFull ? `Full ${cntFull}件` : '',
      cntShort ? `Short ${cntShort}件` : '',
      cntSetlist ? `Setlist ${cntSetlist}曲` : '',
      cntEvent ? `Event ${cntEvent}件` : '',
      cntRelease ? `Release ${cntRelease}作` : '',
      cntYoutube ? `Youtube ${cntYoutube}件` : ''
    ].filter(Boolean).join(' / ');

    const ok = window.confirm(
      `以下のコラボ名を「${targetName}」へ一括統一しますか？\n\n` +
      `変更前：${fromLabel}\n` +
      `統一後：${targetName}\n` +
      `更新対象：計${totalChanged}件（${detailParts}）`
    );
    if (!ok) return;

    (appData.streams || []).forEach(s => {
      if (!s || !s.collab) return;
      const res = replacePersonNamesInField(s.collab, collabMergeSelectedSet, targetName);
      if (res.changed) s.collab = res.value;
    });
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      if (v.vocal) {
        const r1 = replacePersonNamesInField(v.vocal, collabMergeSelectedSet, targetName);
        if (r1.changed) v.vocal = r1.value;
      }
      if (v.collab) {
        const r2 = replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName);
        if (r2.changed) v.collab = r2.value;
      }
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      if (v.collab) {
        const r1 = replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName);
        if (r1.changed) v.collab = r1.value;
      }
      if (v.vocal) {
        const r2 = replacePersonNamesInField(v.vocal, collabMergeSelectedSet, targetName);
        if (r2.changed) v.vocal = r2.value;
      }
    });
    (appData.setlist || []).forEach(r => {
      if (!r || !r.collab) return;
      const res = replacePersonNamesInField(r.collab, collabMergeSelectedSet, targetName);
      if (res.changed) r.collab = res.value;
    });
    (appData.events || []).forEach(e => {
      if (!e || !e.collab) return;
      const res = replacePersonNamesInField(e.collab, collabMergeSelectedSet, targetName);
      if (res.changed) e.collab = res.value;
    });
    (appData.youtubeVideos || []).forEach(v => {
      if (!v || !v.collab) return;
      const res = replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName);
      if (res.changed) v.collab = res.value;
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      if (rel.collab) {
        const rr = replacePersonNamesInField(rel.collab, collabMergeSelectedSet, targetName);
        if (rr.changed) rel.collab = rr.value;
      }
      (rel.tracks || []).forEach(tr => {
        if (tr && tr.collab) {
          const rt = replacePersonNamesInField(tr.collab, collabMergeSelectedSet, targetName);
          if (rt.changed) tr.collab = rt.value;
        }
      });
    });

    collabMergeSelectedSet.clear();
    isCollabTargetManual = false;
    if (el('collabMergeTargetInput')) el('collabMergeTargetInput').value = '';

    saveStateToLocal();
    populateDatalists();
    renderAll();
    markPendingChanges(totalChanged);
    renderCollabQuickPills();
    renderEditFinderList();
    showToast(`コラボ名を「${targetName}」に統一しました（計${totalChanged}件更新）`);
  };

  function stripDeletedNamesFromStr(rawStr, delSet, ensureYukimi = false) {
    const orig = String(rawStr == null ? '' : rawStr);
    if (!orig.trim()) return { changed: false, value: ensureYukimi ? '雪見' : '' };
    const tokens = splitPersonNames(orig);
    const kept = tokens.filter(t => !delSet.has(t));
    if (kept.length === tokens.length) return { changed: false, value: orig };
    if (ensureYukimi) {
      return { changed: true, value: ensureYukimiInVocalStr(kept.join(', ')) };
    }
    return { changed: true, value: kept.join(', ') };
  }

  function deleteRegisteredCollabNames(namesArray) {
    const cleanTargets = Array.from(new Set((namesArray || []).map(s => String(s || '').trim()).filter(s => !isExcludedSelfOrEmptyPerson(s))));
    if (!cleanTargets.length) return false;
    const delSet = new Set(cleanTargets);

    let cntStream = 0, cntFull = 0, cntShort = 0, cntSetlist = 0, cntEvent = 0, cntRelease = 0, cntYoutube = 0;
    (appData.streams || []).forEach(s => {
      if (s && stripDeletedNamesFromStr(s.collab, delSet, false).changed) cntStream += 1;
    });
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      const c1 = stripDeletedNamesFromStr(v.vocal, delSet, true).changed;
      const c2 = stripDeletedNamesFromStr(v.collab, delSet, false).changed;
      if (c1 || c2) cntFull += 1;
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      const c1 = stripDeletedNamesFromStr(v.collab, delSet, false).changed;
      const c2 = stripDeletedNamesFromStr(v.vocal, delSet, false).changed;
      if (c1 || c2) cntShort += 1;
    });
    (appData.setlist || []).forEach(r => {
      if (r && stripDeletedNamesFromStr(r.collab, delSet, false).changed) cntSetlist += 1;
    });
    (appData.events || []).forEach(e => {
      if (e && stripDeletedNamesFromStr(e.collab, delSet, false).changed) cntEvent += 1;
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      let hit = stripDeletedNamesFromStr(rel.collab, delSet, false).changed;
      (rel.tracks || []).forEach(tr => {
        if (tr && stripDeletedNamesFromStr(tr.collab, delSet, false).changed) hit = true;
      });
      if (hit) cntRelease += 1;
    });
    (appData.youtubeVideos || []).forEach(v => {
      if (v && stripDeletedNamesFromStr(v.collab, delSet, false).changed) cntYoutube += 1;
    });

    const totalAffected = cntStream + cntFull + cntShort + cntSetlist + cntEvent + cntRelease + cntYoutube;
    const labelStr = cleanTargets.length <= 4 ? cleanTargets.join(' / ') : `${cleanTargets.slice(0, 4).join(' / ')} ほか${cleanTargets.length - 4}名`;
    const detailParts = [
      cntStream ? `配信 ${cntStream}件` : '',
      cntFull ? `Full ${cntFull}件` : '',
      cntShort ? `Short ${cntShort}件` : '',
      cntSetlist ? `Setlist ${cntSetlist}曲` : '',
      cntEvent ? `Event ${cntEvent}件` : '',
      cntRelease ? `Release ${cntRelease}作` : '',
      cntYoutube ? `Youtube ${cntYoutube}件` : ''
    ].filter(Boolean).join(' / ');

    const msg = totalAffected > 0
      ? `登録済みのコラボ名「${labelStr}」を全データから削除しますか？\n\n` +
        `更新対象：計${totalAffected}件（${detailParts}）\n` +
        `※配信や動画・曲データ自体は削除されず、コラボ（Vocal）欄からこの名前のみ消去されます。`
      : `「${labelStr}」を入力欄・候補から消去しますか？`;

    if (!window.confirm(msg)) return false;

    (appData.streams || []).forEach(s => {
      if (!s || !s.collab) return;
      const res = stripDeletedNamesFromStr(s.collab, delSet, false);
      if (res.changed) {
        if (res.value) s.collab = res.value;
        else delete s.collab;
      }
    });
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      if (v.vocal) {
        const r1 = stripDeletedNamesFromStr(v.vocal, delSet, true);
        if (r1.changed) v.vocal = r1.value;
      }
      if (v.collab) {
        const r2 = stripDeletedNamesFromStr(v.collab, delSet, false);
        if (r2.changed) {
          if (r2.value) v.collab = r2.value;
          else delete v.collab;
        }
      }
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      if (v.collab) {
        const r1 = stripDeletedNamesFromStr(v.collab, delSet, false);
        if (r1.changed) {
          if (r1.value) v.collab = r1.value;
          else delete v.collab;
        }
      }
      if (v.vocal) {
        const r2 = stripDeletedNamesFromStr(v.vocal, delSet, false);
        if (r2.changed) {
          if (r2.value) v.vocal = r2.value;
          else delete v.vocal;
        }
      }
    });
    (appData.setlist || []).forEach(r => {
      if (!r || !r.collab) return;
      const res = stripDeletedNamesFromStr(r.collab, delSet, false);
      if (res.changed) {
        if (res.value) r.collab = res.value;
        else delete r.collab;
      }
    });
    (appData.youtubeVideos || []).forEach(v => {
      if (!v || !v.collab) return;
      const res = stripDeletedNamesFromStr(v.collab, delSet, false);
      if (res.changed) {
        if (res.value) v.collab = res.value;
        else delete v.collab;
      }
    });
    (appData.events || []).forEach(e => {
      if (!e || !e.collab) return;
      const res = stripDeletedNamesFromStr(e.collab, delSet, false);
      if (res.changed) {
        if (res.value) e.collab = res.value;
        else delete e.collab;
      }
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      if (rel.collab) {
        const rr = stripDeletedNamesFromStr(rel.collab, delSet, false);
        if (rr.changed) rel.collab = rr.value || '';
      }
      (rel.tracks || []).forEach(tr => {
        if (tr && tr.collab) {
          const rt = stripDeletedNamesFromStr(tr.collab, delSet, false);
          if (rt.changed) {
            if (rt.value) tr.collab = rt.value;
            else delete tr.collab;
          }
        }
      });
    });

    const colInp = el('editFieldCollab');
    if (colInp && colInp.value) {
      const rc = stripDeletedNamesFromStr(colInp.value, delSet, false);
      if (rc.changed) colInp.value = rc.value;
    }
    const vocInp = el('editFieldVocal');
    if (vocInp && vocInp.value) {
      const rv = stripDeletedNamesFromStr(vocInp.value, delSet, true);
      if (rv.changed) vocInp.value = rv.value;
    }
    let slRowChanged = false;
    slBuilderRows.forEach(row => {
      if (row && row.collab) {
        const rr = stripDeletedNamesFromStr(row.collab, delSet, false);
        if (rr.changed) {
          row.collab = rr.value;
          slRowChanged = true;
        }
      }
    });
    if (slRowChanged) renderSlBuilderRows();

    cleanTargets.forEach(n => collabMergeSelectedSet.delete(n));
    const targetInp = el('collabMergeTargetInput');
    if (targetInp && delSet.has(targetInp.value.trim())) {
      targetInp.value = '';
      isCollabTargetManual = false;
    }

    if (totalAffected > 0) {
      saveStateToLocal();
      populateDatalists();
      renderAll();
      markPendingChanges(totalAffected);
    } else {
      populateDatalists();
    }
    renderCollabQuickPills();
    if (modalMode === 'finder' && finderKind === 'collab') {
      renderEditFinderList();
    }
    showToast(`コラボ名「${labelStr}」を削除しました${totalAffected > 0 ? `（計${totalAffected}件更新）` : ''}`);
    return true;
  }

  function deleteRegisteredCreditNames(namesArray) {
    const cleanTargets = Array.from(new Set((namesArray || []).map(cleanSingleLineField).filter(s => !isEmptyCreditPlaceholder(s))));
    if (!cleanTargets.length) return false;
    const delSet = new Set(cleanTargets);

    let cntFull = 0, cntShort = 0, cntRelease = 0;
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      if (['composer', 'illustrator', 'movie', 'mix'].some(k => stripDeletedNamesFromStr(v[k], delSet, false).changed)) cntFull += 1;
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      if (['composer', 'illustrator', 'movie', 'mix'].some(k => stripDeletedNamesFromStr(v[k], delSet, false).changed)) cntShort += 1;
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      let hit = stripDeletedNamesFromStr(rel.illustrator, delSet, false).changed;
      (rel.tracks || []).forEach(tr => {
        if (tr && stripDeletedNamesFromStr(tr.composer, delSet, false).changed) hit = true;
      });
      if (hit) cntRelease += 1;
    });

    const totalAffected = cntFull + cntShort + cntRelease;
    const labelStr = cleanTargets.length <= 4 ? cleanTargets.join(' / ') : `${cleanTargets.slice(0, 4).join(' / ')} ほか${cleanTargets.length - 4}名`;
    const detailParts = [
      cntFull ? `Full ${cntFull}件` : '',
      cntShort ? `Short ${cntShort}件` : '',
      cntRelease ? `Release ${cntRelease}作` : ''
    ].filter(Boolean).join(' / ');

    const msg = totalAffected > 0
      ? `登録済みのクレジット名「${labelStr}」を全データから消去しますか？\n\n` +
        `更新対象：計${totalAffected}件（${detailParts}）\n` +
        `※動画やリリースデータ自体は削除されず、該当クレジット欄からこの名前のみ消去されます。`
      : `「${labelStr}」を候補から消去しますか？`;

    if (!window.confirm(msg)) return false;

    const stripObjField = (obj, key, keepEmptyStr = true) => {
      if (!obj || !obj[key]) return;
      const res = stripDeletedNamesFromStr(obj[key], delSet, false);
      if (res.changed) {
        if (res.value) obj[key] = res.value;
        else if (keepEmptyStr) obj[key] = '';
        else delete obj[key];
      }
    };

    (appData.fullVideos || []).forEach(v => {
      ['composer', 'illustrator', 'movie', 'mix'].forEach(k => stripObjField(v, k, true));
    });
    (appData.shortVideos || []).forEach(v => {
      stripObjField(v, 'composer', true);
      ['illustrator', 'movie', 'mix'].forEach(k => stripObjField(v, k, false));
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      stripObjField(rel, 'illustrator', true);
      (rel.tracks || []).forEach(tr => stripObjField(tr, 'composer', false));
    });

    ['editFieldComposer', 'editFieldIllustrator', 'editFieldMovie', 'editFieldMix', 'editFieldRelIllustrator'].forEach(id => {
      const node = el(id);
      if (node && node.value) {
        const r = stripDeletedNamesFromStr(node.value, delSet, false);
        if (r.changed) node.value = r.value;
      }
    });

    cleanTargets.forEach(n => creditMergeSelectedSet.delete(n));
    const targetInp = el('collabMergeTargetInput');
    if (targetInp && delSet.has(targetInp.value.trim())) {
      targetInp.value = '';
      isCreditTargetManual = false;
    }

    if (totalAffected > 0) {
      saveStateToLocal();
      populateDatalists();
      renderAll();
      markPendingChanges(totalAffected);
    } else {
      populateDatalists();
    }
    if (modalMode === 'finder' && finderKind === 'collab') {
      renderEditFinderList();
    }
    showToast(`クレジット名「${labelStr}」を削除しました${totalAffected > 0 ? `（計${totalAffected}件更新）` : ''}`);
    return true;
  }

  window.deleteSingleCreditNameByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = creditCatalogCache[idx];
    if (!entry) return;
    deleteRegisteredCreditNames([entry.name]);
  };

  window.deleteSingleCollabNameByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = collabCatalogCache[idx];
    if (!entry) return;
    deleteRegisteredCollabNames([entry.name]);
  };

  window.deleteSelectedCollabNames = function () {
    if (variantFixSubMode === 'credit') {
      if (!creditMergeSelectedSet.size) {
        showToast('削除したいクレジット名にチェックを入れてください');
        return;
      }
      deleteRegisteredCreditNames(Array.from(creditMergeSelectedSet));
      return;
    }
    if (!collabMergeSelectedSet.size) {
      showToast('削除したいコラボ名にチェックを入れてください');
      return;
    }
    deleteRegisteredCollabNames(Array.from(collabMergeSelectedSet));
  };

  function hasRecordThumb(kind, item) {
    if (!item) return false;
    if (kind === 'stream' || kind === 'event' || kind === 'release' || kind === 'record' || kind === 'notice') return !!String(item.thumb || '').trim();
    if (kind === 'full' || kind === 'short' || kind === 'youtube') {
      if (String(item.thumbUrl || '').trim()) return true;
      const info = typeof getVideoThumbnailInfo === 'function' ? getVideoThumbnailInfo(item.url, '') : { thumbUrl: '' };
      return !!String(info.thumbUrl || '').trim();
    }
    return false;
  }

  window.renderEditFinderList = function () {
    const listEl = el('finderResultsList');
    const cntBadge = el('finderCountBadge');
    if (!listEl) return;

    if (finderKind === 'collab') {
      syncVariantFixSubModeUI();

      // サブモード C: 制作クレジット（Music / Illust / Movie / MIX）の表記ゆれ修正
      if (variantFixSubMode === 'credit') {
        const { entries, variantGroups, ignoredGroups } = collectCreditCatalogAndVariants();

        const existingCreditSet = new Set(entries.map(e => e.name));
        Array.from(creditMergeSelectedSet).forEach(n => {
          if (!existingCreditSet.has(n)) creditMergeSelectedSet.delete(n);
        });

        const roleFilter = creditVariantRoleFilter;
        const scopedVariantGroups = roleFilter === 'all'
          ? variantGroups
          : variantGroups.filter(g => g.rolesSet && g.rolesSet.has(roleFilter));
        const scopedIgnoredGroups = roleFilter === 'all'
          ? ignoredGroups
          : ignoredGroups.filter(g => g.rolesSet && g.rolesSet.has(roleFilter));
        creditVariantGroupsCache = scopedVariantGroups;

        const activeGroupSigs = new Set(scopedVariantGroups.map(g => g.sig));

        const varWrap = el('collabVariantGroupsWrap');
        if (varWrap) {
          const hdrHtml = buildVariantGroupsHeaderHtml(scopedVariantGroups, scopedIgnoredGroups);
          if (hdrHtml) {
            varWrap.classList.remove('hidden');
            varWrap.innerHTML = hdrHtml;
          } else {
            varWrap.classList.add('hidden');
            varWrap.innerHTML = '';
          }
        }

        const q = (el('finderSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();
        const qNorm = normalizeCreditVariantKey(q);
        const filtered = entries.filter(e => {
          if (roleFilter !== 'all') {
            const hasRole = (e.roleCounts[roleFilter] || 0) > 0;
            const inRoleVariantGrp = e.variantGroupSig && activeGroupSigs.has(e.variantGroupSig);
            if (!hasRole && !inRoleVariantGrp) return false;
          }
          if (!q) return true;
          const workHay = (e.workTitlesList || []).join(' ').normalize('NFKC').toLowerCase();
          return e.name.normalize('NFKC').toLowerCase().includes(q) || workHay.includes(q) || (qNorm && e.normKey.includes(qNorm));
        });

        filtered.sort((a, b) => {
          if (collabMergeSortMode === 'name') {
            return a.name.localeCompare(b.name, 'ja');
          }
          if (collabMergeSortMode === 'variant') {
            const aIn = a.inVariantGroup && (roleFilter === 'all' || activeGroupSigs.has(a.variantGroupSig));
            const bIn = b.inVariantGroup && (roleFilter === 'all' || activeGroupSigs.has(b.variantGroupSig));
            if (aIn !== bIn) return aIn ? -1 : 1;
            if (aIn && bIn && a.groupKey !== b.groupKey) {
              return a.groupKey.localeCompare(b.groupKey, 'ja');
            }
          }
          const aScore = roleFilter === 'all' ? a.activityWeight : (a.roleCounts[roleFilter] || 0);
          const bScore = roleFilter === 'all' ? b.activityWeight : (b.roleCounts[roleFilter] || 0);
          return bScore - aScore || b.activityWeight - a.activityWeight || b.totalRecords - a.totalRecords || a.name.localeCompare(b.name, 'ja');
        });

        creditCatalogCache = filtered;
        updateCollabMergeSummaryBar();

        if (cntBadge) {
          cntBadge.textContent = `${filtered.length}名${scopedVariantGroups.length ? `（候補${scopedVariantGroups.length}組）` : ''}`;
        }

        if (!filtered.length) {
          listEl.innerHTML = `<div class="py-10 text-center text-slate-400">${entries.length ? '該当するクレジット名がありません' : '登録済みのクレジットがまだありません'}</div>`;
          return;
        }

        const currentTargetVal = (el('collabMergeTargetInput')?.value || '').trim();
        listEl.innerHTML = filtered.map((entry, idx) => {
          const checked = creditMergeSelectedSet.has(entry.name);
          const isTarget = currentTargetVal !== '' && currentTargetVal === entry.name;
          const rowBg = checked ? 'bg-purple-50/70' : 'hover:bg-purple-50/40';
          const isFlagged = entry.inVariantGroup && (roleFilter === 'all' || activeGroupSigs.has(entry.variantGroupSig));

          const roleBadges = ['music', 'illustration', 'movie', 'mix']
            .filter(rk => entry.roleCounts[rk] > 0)
            .map(rk => {
              const rm = CREDIT_VARIANT_ROLE_META[rk];
              return `<span class="px-1.5 py-0.5 rounded-[2px] ${rm.badgeCls} text-[9.5px] font-bold font-mono shrink-0">${rm.label} ${entry.roleCounts[rk]}</span>`;
            })
            .join('');

          const srcBadges = [
            entry.fullCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'full', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでFull動画を検索">Full ${entry.fullCount}</button>` : '',
            entry.shortCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'short', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでShort動画を検索">Short ${entry.shortCount}</button>` : '',
            entry.releaseCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'release', event)" class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-700 border border-fuchsia-200/70 text-[10px] font-mono cursor-pointer" title="クリックでReleaseを検索">Release ${entry.releaseCount}作</button>` : ''
          ].filter(Boolean).join('');

          const samplePreview = (entry.workTitlesList || []).slice(0, 3).join(' / ') + ((entry.workTitlesList || []).length > 3 ? ' …' : '');

          return `<div onclick="toggleCollabMergeRow(${idx})" class="w-full py-2 px-2 ${rowBg} flex items-center justify-between gap-2.5 cursor-pointer transition">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation(); toggleCollabMergeRow(${idx})" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-bold text-slate-800 break-all">${escapeHtml(entry.name)}</span>
                  ${isFlagged ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-700 border border-amber-200/70 text-[9.5px] font-bold shrink-0">表記ゆれ候補</span>` : ''}
                  ${roleBadges}
                  ${isTarget ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-700 text-white text-[9.5px] font-bold shrink-0">統一先</span>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                  ${srcBadges}
                  ${samplePreview ? `<span class="truncate max-w-[16rem]" title="${escapeHtml((entry.workTitlesList || []).join(' / '))}">${escapeHtml(samplePreview)}</span>` : ''}
                  ${entry.latestDateStr ? `<span class="font-mono shrink-0">最新: ${escapeHtml(entry.latestDateStr)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${isFlagged && entry.variantGroupSig ? `<button type="button" onclick="ignoreVariantByEntryIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 text-[10px] font-bold cursor-pointer whitespace-nowrap" title="別人等のため表記ゆれ候補から除く">候補除外</button>` : ''}
              <button type="button" onclick="setCollabMergeCanonicalByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border ${isTarget ? 'border-purple-700 bg-purple-700 text-white' : 'border-purple-200 bg-white hover:bg-purple-50 text-purple-700'} text-[10.5px] font-bold cursor-pointer whitespace-nowrap" title="この名前を「統一後のクレジット名」欄にセット">基準にする</button>
              <button type="button" onclick="deleteSingleCreditNameByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10.5px] font-bold cursor-pointer whitespace-nowrap" title="間違って登録したこのクレジット名を全データから消去">削除</button>
            </div>
          </div>`;
        }).join('');
        return;
      }

      // サブモード B: 曲名の表記ゆれ修正
      if (variantFixSubMode === 'song') {
        const { entries, variantGroups, ignoredGroups } = collectSongCatalogAndVariants();
        songVariantGroupsCache = variantGroups;

        const existingSongSet = new Set(entries.map(e => e.name));
        Array.from(songMergeSelectedSet).forEach(n => {
          if (!existingSongSet.has(n)) songMergeSelectedSet.delete(n);
        });

        const varWrap = el('collabVariantGroupsWrap');
        if (varWrap) {
          const hdrHtml = buildVariantGroupsHeaderHtml(variantGroups, ignoredGroups);
          if (hdrHtml) {
            varWrap.classList.remove('hidden');
            varWrap.innerHTML = hdrHtml;
          } else {
            varWrap.classList.add('hidden');
            varWrap.innerHTML = '';
          }
        }

        const q = (el('finderSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();
        const qNorm = normalizeSongVariantGroupKey(q);
        const filtered = entries.filter(e => {
          if (!q) return true;
          const relHay = (e.releaseNamesList || []).join(' ').normalize('NFKC').toLowerCase();
          return e.name.normalize('NFKC').toLowerCase().includes(q) || relHay.includes(q) || (qNorm && e.normKey.includes(qNorm));
        });

        filtered.sort((a, b) => {
          if (collabMergeSortMode === 'name') {
            return a.name.localeCompare(b.name, 'ja');
          }
          if (collabMergeSortMode === 'variant') {
            if (a.inVariantGroup !== b.inVariantGroup) return a.inVariantGroup ? -1 : 1;
            if (a.inVariantGroup && b.inVariantGroup && a.normKey !== b.normKey) {
              return a.normKey.localeCompare(b.normKey, 'ja');
            }
          }
          return b.totalRecords - a.totalRecords || b.latestSortKey.localeCompare(a.latestSortKey) || a.name.localeCompare(b.name, 'ja');
        });

        songCatalogCache = filtered;
        updateCollabMergeSummaryBar();

        if (cntBadge) {
          cntBadge.textContent = `${filtered.length}曲${variantGroups.length ? `（候補${variantGroups.length}組）` : ''}`;
        }

        if (!filtered.length) {
          listEl.innerHTML = `<div class="py-10 text-center text-slate-400">${entries.length ? '該当する曲名がありません' : '登録済みの曲データがまだありません'}</div>`;
          return;
        }

        const currentTargetVal = (el('collabMergeTargetInput')?.value || '').trim();
        listEl.innerHTML = filtered.map((entry, idx) => {
          const checked = songMergeSelectedSet.has(entry.name);
          const isTarget = currentTargetVal !== '' && currentTargetVal === entry.name;
          const rowBg = checked ? 'bg-purple-50/70' : 'hover:bg-purple-50/40';
          const typeBreakStr = Object.entries(entry.typeCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([tp, c]) => `${tp} ${c}`)
            .join(' · ');

          return `<div onclick="toggleCollabMergeRow(${idx})" class="w-full py-2 px-2 ${rowBg} flex items-center justify-between gap-2.5 cursor-pointer transition">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation(); toggleCollabMergeRow(${idx})" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-bold text-slate-800 break-all">${escapeHtml(entry.name)}</span>
                  ${entry.inVariantGroup ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-700 border border-amber-200/70 text-[9.5px] font-bold shrink-0">表記ゆれ候補</span>` : ''}
                  ${entry.mvExactMatch ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[9.5px] font-bold shrink-0">MV曲一致</span>` : ''}
                  ${entry.shortExactMatch ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200/80 text-[9.5px] font-bold shrink-0">Short曲一致</span>` : ''}
                  ${entry.relExactMatch ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 text-purple-700 border border-purple-200/80 text-[9.5px] font-bold shrink-0">Release曲一致</span>` : ''}
                  ${entry.mvSuggestedTitle ? `<button type="button" onclick="applyMvSuggestedSongTitleByIdx(${idx}, event)" class="px-1.5 py-0.5 rounded-[2px] bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[9.5px] font-bold cursor-pointer shrink-0" title="クリックでMV表記「${escapeHtml(entry.mvSuggestedTitle)}」を統一後にセット">MV表記: ${escapeHtml(entry.mvSuggestedTitle)}</button>` : ''}
                  ${entry.relSuggestedTitle ? `<button type="button" onclick="applyRelSuggestedSongTitleByIdx(${idx}, event)" class="px-1.5 py-0.5 rounded-[2px] bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[9.5px] font-bold cursor-pointer shrink-0" title="クリックでRelease表記「${escapeHtml(entry.relSuggestedTitle)}」を統一後にセット">Release表記: ${escapeHtml(entry.relSuggestedTitle)}</button>` : ''}
                  ${entry.shortSuggestedTitle ? `<button type="button" onclick="applyShortSuggestedSongTitleByIdx(${idx}, event)" class="px-1.5 py-0.5 rounded-[2px] bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[9.5px] font-bold cursor-pointer shrink-0" title="クリックでShort表記「${escapeHtml(entry.shortSuggestedTitle)}」を統一後にセット">Short表記: ${escapeHtml(entry.shortSuggestedTitle)}</button>` : ''}
                  ${isTarget ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-700 text-white text-[9.5px] font-bold shrink-0">統一先</span>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                  ${entry.setlistCount > 0 ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'setlist', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでこの曲を含むSetlistを検索">Setlist ${entry.sessionCount}枠 (${entry.setlistCount}回)</button>` : ''}
                  ${entry.releaseCount > 0 ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'release', event)" class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-700 border border-fuchsia-200/70 text-[10px] font-mono cursor-pointer" title="クリックでこの曲を収録したRelease（${escapeHtml((entry.releaseNamesList || []).join(' / '))}）を検索">Release ${entry.releaseCount}作${entry.releaseNamesList && entry.releaseNamesList.length ? ` (${escapeHtml(entry.releaseNamesList[0])}${entry.releaseNamesList.length > 1 ? '…' : ''})` : ''}</button>` : ''}
                  ${typeBreakStr ? `<span>${escapeHtml(typeBreakStr)}</span>` : ''}
                  ${entry.latestDateStr ? `<span class="font-mono">最終: ${escapeHtml(entry.latestDateStr)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${(() => {
                const hasOrig = typeof getSongOrigUrl === 'function' && !!getSongOrigUrl(entry.name);
                return `<button type="button" onclick="promptEditSongOrigUrlByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border ${hasOrig ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'border-slate-200 bg-white text-slate-500 hover:bg-purple-50 hover:text-purple-700'} text-[10px] font-bold cursor-pointer whitespace-nowrap" title="この曲の本家動画・原曲URLを登録・編集">${hasOrig ? '本家URL済 ✓' : '＋本家URL'}</button>`;
              })()}
              ${entry.inVariantGroup && entry.variantGroupSig ? `<button type="button" onclick="ignoreVariantByEntryIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 text-[10px] font-bold cursor-pointer whitespace-nowrap" title="別アレンジ等のため表記ゆれ候補から除く">候補除外</button>` : ''}
              <button type="button" onclick="setCollabMergeCanonicalByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border ${isTarget ? 'border-purple-700 bg-purple-700 text-white' : 'border-purple-200 bg-white hover:bg-purple-50 text-purple-700'} text-[10.5px] font-bold cursor-pointer whitespace-nowrap" title="この曲名を「統一後の曲名」欄にセット">基準にする</button>
            </div>
          </div>`;
        }).join('');
        return;
      }

      // サブモード A: コラボ名の名寄せ
      const { entries, variantGroups, ignoredGroups } = collectCollabCatalogAndVariants();
      collabVariantGroupsCache = variantGroups;

      const existingNameSet = new Set(entries.map(e => e.name));
      Array.from(collabMergeSelectedSet).forEach(n => {
        if (!existingNameSet.has(n)) collabMergeSelectedSet.delete(n);
      });

      const varWrap = el('collabVariantGroupsWrap');
      if (varWrap) {
        const hdrHtml = buildVariantGroupsHeaderHtml(variantGroups, ignoredGroups);
        if (hdrHtml) {
          varWrap.classList.remove('hidden');
          varWrap.innerHTML = hdrHtml;
        } else {
          varWrap.classList.add('hidden');
          varWrap.innerHTML = '';
        }
      }

      const q = (el('finderSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();
      const filtered = entries.filter(e => {
        if (!q) return true;
        return e.name.normalize('NFKC').toLowerCase().includes(q) || e.normKey.includes(q);
      });

      filtered.sort((a, b) => {
        if (collabMergeSortMode === 'name') {
          return a.name.localeCompare(b.name, 'ja');
        }
        if (collabMergeSortMode === 'variant') {
          if (a.inVariantGroup !== b.inVariantGroup) return a.inVariantGroup ? -1 : 1;
          if (a.inVariantGroup && b.inVariantGroup && a.normKey !== b.normKey) {
            return a.normKey.localeCompare(b.normKey, 'ja');
          }
        }
        return b.activityWeight - a.activityWeight || b.totalRecords - a.totalRecords || a.name.localeCompare(b.name, 'ja');
      });

      collabCatalogCache = filtered;
      updateCollabMergeSummaryBar();

      if (cntBadge) {
        cntBadge.textContent = `${filtered.length}名${variantGroups.length ? `（候補${variantGroups.length}組）` : ''}`;
      }

      if (!filtered.length) {
        listEl.innerHTML = `<div class="py-10 text-center text-slate-400">${entries.length ? '該当するコラボ名がありません' : '登録済みのコラボ名がまだありません'}</div>`;
        return;
      }

      const currentTargetVal = (el('collabMergeTargetInput')?.value || '').trim();
      listEl.innerHTML = filtered.map((entry, idx) => {
        const checked = collabMergeSelectedSet.has(entry.name);
        const isTarget = currentTargetVal !== '' && currentTargetVal === entry.name;
        const rowBg = checked ? 'bg-purple-50/70' : 'hover:bg-purple-50/40';
        const srcBadges = [
          entry.streamCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'stream', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックで配信データを検索">配信 ${entry.streamCount}</button>` : '',
          entry.fullCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'full', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでFull動画を検索">Full ${entry.fullCount}</button>` : '',
          entry.shortCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'short', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでShort動画を検索">Short ${entry.shortCount}</button>` : '',
          entry.setlistCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'setlist', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでSetlistを検索">Setlist ${entry.setlistSessionCount}枠 (${entry.setlistCount}曲)</button>` : '',
          entry.eventCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'event', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでEventを検索">Event ${entry.eventCount}</button>` : '',
          entry.releaseCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'release', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでReleaseを検索">Release ${entry.releaseCount}作</button>` : '',
          entry.youtubeCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'youtube', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでYoutube動画を検索">Youtube ${entry.youtubeCount}</button>` : ''
        ].filter(Boolean).join('');

        return `<div onclick="toggleCollabMergeRow(${idx})" class="w-full py-2 px-2 ${rowBg} flex items-center justify-between gap-2.5 cursor-pointer transition">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation(); toggleCollabMergeRow(${idx})" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-bold text-slate-800 break-all">${escapeHtml(entry.name)}</span>
                ${entry.inVariantGroup ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-700 border border-amber-200/70 text-[9.5px] font-bold shrink-0">表記ゆれ候補</span>` : ''}
                ${isTarget ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-700 text-white text-[9.5px] font-bold shrink-0">統一先</span>` : ''}
              </div>
              <div class="flex flex-wrap items-center gap-1 mt-1">${srcBadges}</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${entry.inVariantGroup && entry.variantGroupSig ? `<button type="button" onclick="ignoreVariantByEntryIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 text-[10px] font-bold cursor-pointer whitespace-nowrap" title="別人等のため表記ゆれ候補から除く">候補除外</button>` : ''}
            <button type="button" onclick="setCollabMergeCanonicalByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border ${isTarget ? 'border-purple-700 bg-purple-700 text-white' : 'border-purple-200 bg-white hover:bg-purple-50 text-purple-700'} text-[10.5px] font-bold cursor-pointer whitespace-nowrap" title="この名前を「統一後の名前」欄にセット">基準にする</button>
            <button type="button" onclick="deleteSingleCollabNameByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10.5px] font-bold cursor-pointer whitespace-nowrap" title="間違って登録したこの名前を全データのコラボ欄から消去">削除</button>
          </div>
        </div>`;
      }).join('');
      return;
    }

    if (finderKind === 'setlist') {
      const yVal = el('finderYearSelect')?.value || 'all';
      const q = (el('finderSearchInput')?.value || '').trim().toLowerCase();
      const sessMap = {};
      (appData.setlist || []).forEach(r => {
        if (!r) return;
        if (yVal !== 'all' && Number(r.year) !== Number(yVal)) return;
        const tp = normalizeSetlistType(r.type);
        const stTitle = cleanSingleLineField(r.streamTitle) || '(無題)';
        const key = `${r.dateStr}__${stTitle}__${tp}`;
        if (!sessMap[key]) {
          sessMap[key] = {
            key, year: r.year, month: r.month, day: r.day,
            dateStr: r.dateStr || '', sortKey: String(r.sortKey || ''),
            streamTitle: stTitle, type: tp, rows: []
          };
        }
        sessMap[key].rows.push(r);
      });

      const noOrderOnly = !!el('finderNoOrderOnly')?.checked;
      const sessions = Object.values(sessMap)
        .filter(s => !noOrderOnly || !s.rows.every(hasValidTrackOrder))
        .filter(s => !q || `${s.dateStr} ${s.streamTitle} ${s.type} ${s.rows.map(x => `${x.title} ${x.collab || ''} ${x.note || ''}`).join(' ')}`.toLowerCase().includes(q))
        .sort((a, b) => b.sortKey.localeCompare(a.sortKey) || a.streamTitle.localeCompare(b.streamTitle, 'ja'));

      if (cntBadge) cntBadge.textContent = `${sessions.length}件`;
      if (!sessions.length) {
        finderSetlistSessionsList = [];
        listEl.innerHTML = '<div class="py-10 text-center text-slate-400">該当するセットリストがありません</div>';
        return;
      }

      finderSetlistSessionsList = sessions;
      listEl.innerHTML = sessions.map((s, sIdx) => {
        const sortedRows = sortSessionSetlistRows(s.rows);
        const ordCnt = sortedRows.filter(hasValidTrackOrder).length;
        const allHaveOrd = sortedRows.length > 0 && ordCnt === sortedRows.length;
        const partialOrd = ordCnt > 0 && ordCnt < sortedRows.length;
        const oneCnt = sortedRows.filter(r => r && r.isOneChorus).length;
        const notSungCnt = sortedRows.filter(r => isSetlistRowNotSung(r)).length;
        const sungCnt = sortedRows.length - notSungCnt;
        const sessCollabs = Array.from(new Set(sortedRows.flatMap(r => r && r.collab ? splitPersonNames(r.collab) : [])));
        const allExcl = sortedRows.every(r => isSetlistRowSessionExcluded(r));
        const previewSongs = sortedRows.slice(0, 4).map(r => cleanSingleLineField(r.title)).filter(Boolean).join(' / ') + (sortedRows.length > 4 ? ' …' : '');
        return `<button type="button" onclick="openEditSetlistSessionByIdx(${sIdx})" class="w-full py-2.5 px-2 hover:bg-purple-50/60 flex items-center justify-between gap-3 text-left transition cursor-pointer rounded-[3px]">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 flex-wrap text-[10.5px] text-slate-400 font-mono">
              <span>${escapeHtml(s.dateStr)}</span>
              <span class="font-sans font-bold text-purple-700">${escapeHtml(s.type)}</span>
              <span class="font-sans font-bold text-slate-500">${notSungCnt > 0 ? `${sungCnt}曲 (全${s.rows.length}曲)` : `${s.rows.length}曲`}</span>
              ${allHaveOrd ? '<span class="font-sans font-bold text-emerald-600">曲順あり</span>' : (partialOrd ? `<span class="font-sans font-bold text-amber-600">曲順一部のみ(${ordCnt}/${sortedRows.length})</span>` : '<span class="font-sans text-slate-400">曲順なし</span>')}
              ${oneCnt > 0 ? `<span class="font-sans">${renderOneChorusBadge(true, `ワンコーラス×${oneCnt}`)}</span>` : ''}
              ${notSungCnt > 0 ? `<span class="font-sans">${renderNotSungBadge(true, `未歌唱×${notSungCnt}`)}</span>` : ''}
              ${sessCollabs.length ? `<span class="font-sans">${renderCollabPartnerBadge(sessCollabs.join(', '))}</span>` : ''}
              ${allExcl ? '<span class="font-sans font-bold text-rose-500">(除外)</span>' : ''}
            </div>
            <div class="font-bold text-slate-800 truncate mt-0.5 ${allExcl ? 'line-through opacity-60' : ''}">${escapeHtml(s.streamTitle)}</div>
            ${previewSongs ? `<div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(previewSongs)}</div>` : ''}
          </div>
          <span class="text-purple-700 font-bold text-[11px] shrink-0">編集 ›</span>
        </button>`;
      }).join('');
      return;
    }

    if (finderKind === 'stream' && isStreamFinderSeriesMode && finderSeriesEditSubMode === 'groups') {
      syncFinderStreamSeriesModeUI();
      const yVal = el('finderYearSelect')?.value || 'all';
      const qNorm = (el('finderSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();

      if (finderSeriesGroupFilter === 'excluded') {
        const exclRaw = typeof buildExcludedStreamSeriesSummaryList === 'function'
          ? buildExcludedStreamSeriesSummaryList(yVal)
          : [];
        const exclFiltered = qNorm ? exclRaw.filter(g => g.searchHay && g.searchHay.includes(qNorm)) : exclRaw;
        _finderCurrentSeriesGroups = exclFiltered;
        updateFinderSeriesGroupsSummary();
        if (cntBadge) cntBadge.textContent = `${exclFiltered.length}件`;
        if (!exclFiltered.length) {
          listEl.innerHTML = `<div class="py-10 text-center text-slate-400">削除・除外されたシリーズはありません</div>`;
          return;
        }
        listEl.innerHTML = exclFiltered.map((g, idx) => {
          const checked = finderSeriesSelectedGroupKeys.has(g.key);
          const catLabel = g.category === 'game' ? 'ゲーム' : '企画';
          const catColor = g.category === 'game' ? '#0891b2' : '#db2777';
          const sampleTitles = (g.streams || []).slice(0, 2).map(s => cleanSingleLineField(s.title || '')).filter(Boolean).join(' ／ ');
          const dateSpan = g.firstDateStr && g.latestDateStr
            ? (g.firstDateStr === g.latestDateStr ? g.firstDateStr : `${g.firstDateStr}〜${g.latestDateStr}`)
            : '';
          return `<div onclick="toggleFinderSeriesGroupRowByIdx(${idx}, event)" class="w-full py-2 px-2 ${checked ? 'bg-purple-50/80' : 'hover:bg-purple-50/50'} flex items-center justify-between gap-2.5 text-left transition cursor-pointer rounded-[3px]">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <input type="checkbox" ${checked ? 'checked' : ''} onclick="toggleFinderSeriesGroupRowByIdx(${idx}, event)" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${renderColoredBadge(catLabel, catColor)}
                  <span class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 text-slate-500 font-mono text-[10px] font-bold">${g.episodeCount}枠</span>
                  ${dateSpan ? `<span class="font-mono text-[10px] text-slate-400">${escapeHtml(dateSpan)}</span>` : ''}
                  <span class="px-1.5 py-0.5 rounded-[2px] bg-rose-50 text-rose-600 border border-rose-200 text-[9.5px] font-bold">除外済</span>
                </div>
                <div class="font-bold text-slate-800 truncate mt-0.5">${escapeHtml(g.name)}</div>
                ${sampleTitles ? `<div class="text-[10.5px] text-slate-400 truncate mt-0.5">枠タイトル: ${escapeHtml(sampleTitles)}</div>` : ''}
              </div>
            </div>
            <button type="button" onclick="restoreSingleFinderSeriesGroupByIdx(${idx}, event)" class="px-2.5 py-1 rounded-[3px] border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[10.5px] cursor-pointer whitespace-nowrap shrink-0">復元</button>
          </div>`;
        }).join('');
        return;
      }

      let groups = typeof buildStreamSeriesCatalog === 'function'
        ? buildStreamSeriesCatalog({ scope: 'all' })
        : [];
      if (yVal !== 'all') {
        const yNum = Number(yVal);
        groups = groups.filter(g => (g.sessions || []).some(sess => Number(sess.year) === yNum));
      }
      groups = groups.filter(g => {
        if (finderSeriesGroupFilter === 'game' && g.category !== 'game') return false;
        if (finderSeriesGroupFilter === 'project' && g.category !== 'project') return false;
        if (qNorm && !(g.searchHay && g.searchHay.includes(qNorm))) return false;
        return true;
      });

      groups.sort((a, b) => {
        if (finderSeriesGroupSort === 'count_asc') {
          return a.episodeCount - b.episodeCount || b.latestSortKey.localeCompare(a.latestSortKey) || a.name.localeCompare(b.name, 'ja');
        }
        if (finderSeriesGroupSort === 'count_desc') {
          return b.episodeCount - a.episodeCount || b.totalSeconds - a.totalSeconds || a.name.localeCompare(b.name, 'ja');
        }
        if (finderSeriesGroupSort === 'hours') {
          return b.totalSeconds - a.totalSeconds || b.episodeCount - a.episodeCount || a.name.localeCompare(b.name, 'ja');
        }
        if (finderSeriesGroupSort === 'name') {
          return a.name.localeCompare(b.name, 'ja');
        }
        return b.latestSortKey.localeCompare(a.latestSortKey) || b.totalSeconds - a.totalSeconds;
      });

      _finderCurrentSeriesGroups = groups;
      updateFinderSeriesGroupsSummary();
      if (cntBadge) cntBadge.textContent = `${groups.length}シリーズ`;

      if (!groups.length) {
        listEl.innerHTML = `<div class="py-10 text-center text-slate-400">該当するシリーズがありません</div>`;
        return;
      }

      listEl.innerHTML = groups.map((g, idx) => {
        const checked = finderSeriesSelectedGroupKeys.has(g.key);
        const catLabel = g.category === 'game' ? 'ゲーム' : '企画';
        const catColor = g.category === 'game' ? '#0891b2' : '#db2777';
        const hrs = formatHours1Dec(g.totalSeconds);
        const dateSpan = g.firstDateStr === g.latestDateStr
          ? g.firstDateStr
          : `${g.firstDateStr}〜${g.latestDateStr}`;
        const sampleTitles = (g.sessions || []).slice(0, 2).map(s => s.title).filter(Boolean).join(' ／ ');
        const frameBadgeCls = 'bg-purple-50 text-purple-800 border border-purple-200/70';

        return `<div onclick="toggleFinderSeriesGroupRowByIdx(${idx}, event)" class="w-full py-2 px-2 ${checked ? 'bg-purple-50/80' : 'hover:bg-purple-50/50'} flex items-center justify-between gap-2.5 text-left transition cursor-pointer rounded-[3px]">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <input type="checkbox" ${checked ? 'checked' : ''} onclick="toggleFinderSeriesGroupRowByIdx(${idx}, event)" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                ${renderColoredBadge(catLabel, catColor)}
                <span class="px-1.5 py-0.5 rounded-[2px] ${frameBadgeCls} font-mono text-[10px] font-bold">全${g.episodeCount}枠</span>
                <span class="font-mono text-[10.5px] font-bold text-slate-600">${hrs}h</span>
                <span class="font-mono text-[10px] text-slate-400">${escapeHtml(dateSpan)}</span>
                ${g.hasManual ? '<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-100 text-purple-800 text-[9.5px] font-bold">手動設定</span>' : ''}
              </div>
              <div class="font-bold text-slate-800 truncate mt-0.5" title="${escapeHtml(g.name)}">${escapeHtml(g.name)}</div>
              ${sampleTitles && sampleTitles !== g.name ? `<div class="text-[10.5px] text-slate-400 truncate mt-0.5" title="${escapeHtml(sampleTitles)}">枠: ${escapeHtml(sampleTitles)}</div>` : ''}
            </div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" onclick="pickFinderSeriesMergeTargetByIdx(${idx}, event)" class="px-2 py-0.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-purple-700 font-bold text-[10px] cursor-pointer whitespace-nowrap" title="統合・改名の基準名として入力欄に引用します">基準名</button>
            <button type="button" onclick="jumpFinderToSeriesStreamsByIdx(${idx}, event)" class="px-2 py-0.5 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 font-bold text-[10px] cursor-pointer whitespace-nowrap" title="このシリーズに含まれる配信枠を個別表示します">枠一覧</button>
            <button type="button" onclick="deleteSingleFinderSeriesGroupByIdx(${idx}, event)" class="px-2 py-0.5 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[10px] cursor-pointer whitespace-nowrap" title="このシリーズを一覧から削除（除外）します">削除</button>
          </div>
        </div>`;
      }).join('');
      return;
    }

    const mapKey = { stream: 'streams', full: 'fullVideos', short: 'shortVideos', event: 'events', setlist: 'setlist', release: 'releases', youtube: 'youtubeVideos', record: 'records', notice: 'notices' }[finderKind];
    const rawArr = (appData && Array.isArray(appData[mapKey])) ? appData[mapKey] : [];
    const yVal = el('finderYearSelect')?.value || 'all';
    const q = (el('finderSearchInput')?.value || '').trim().toLowerCase();
    const noThumbOnly = finderKind !== 'setlist' && !!el('finderNoThumbOnly')?.checked;
    const noStreamUrlOnly = finderKind === 'stream' && !!el('finderNoStreamUrlOnly')?.checked;
    const noVideoTimeOnly = (finderKind === 'full' || finderKind === 'short' || finderKind === 'youtube') && !!el('finderNoVideoTimeOnly')?.checked;

    const ytChVal = finderKind === 'youtube' ? (el('finderYtChannelSelect')?.value || 'all') : 'all';
    const ytCatVal = finderKind === 'youtube' ? (el('finderYtCategorySelect')?.value || 'all') : 'all';
    const ytExclVal = finderKind === 'youtube' ? (el('finderYtExclSelect')?.value || 'all') : 'all';
    const seriesFreqMap = (finderKind === 'stream' && typeof buildGlobalStreamSeriesAutoFreqMap === 'function')
      ? buildGlobalStreamSeriesAutoFreqMap()
      : null;

    const filtered = rawArr.filter(item => {
      if (!item) return false;
      if (yVal !== 'all' && Number(item.year) !== Number(yVal)) return false;
      if (finderKind === 'youtube') {
        const normCh = normalizeYoutubeChannelName(item.channel);
        if (ytChVal === 'other') {
          if (isPresetYoutubeChannel(normCh)) return false;
        } else if (ytChVal !== 'all' && normCh !== ytChVal) {
          return false;
        }
        if (ytCatVal.startsWith('kind:')) {
          const wantK = ytCatVal.slice(5);
          if (normalizeYoutubeVideoKind(item.kind, item.url, item.title, item.category) !== wantK) return false;
        } else if (ytCatVal.startsWith('cat:')) {
          const wantC = ytCatVal.slice(4);
          if ((item.category || '') !== wantC) return false;
        }
        if (ytExclVal === 'active' && item.isExcluded) return false;
        if (ytExclVal === 'excluded' && !item.isExcluded) return false;
      }
      if (finderKind === 'stream' && isStreamFinderSeriesMode && finderStreamSeriesFilter !== 'all') {
        const sInfo = typeof resolveEffectiveStreamSeriesInfo === 'function'
          ? resolveEffectiveStreamSeriesInfo(item, seriesFreqMap)
          : null;
        if (finderStreamSeriesFilter === '__series__' && !sInfo) return false;
        if (finderStreamSeriesFilter === '__other__' && sInfo) return false;
        if (finderStreamSeriesFilter.startsWith('ser:')) {
          const wantSer = finderStreamSeriesFilter.slice(4);
          if (!sInfo || sInfo.name !== wantSer) return false;
        }
      }
      if (noThumbOnly && hasRecordThumb(finderKind, item)) return false;
      if (noStreamUrlOnly && String(item.url || '').trim() !== '') return false;
      if (noVideoTimeOnly && extractVideoTimePart(item) !== '') return false;
      if (q) {
        const sInfoForQ = (finderKind === 'stream' && typeof resolveEffectiveStreamSeriesInfo === 'function')
          ? resolveEffectiveStreamSeriesInfo(item, seriesFreqMap)
          : null;
        const hay = [
          item.title, item.dateStr, item.streamTitle, item.type, item.category, item.channel, item.kind, (finderKind === 'youtube' ? getYoutubeDisplayBadgeLabel(item) : ''),
          item.url, item.composer, item.illustrator, item.movie, item.mix, item.note, item.vocal, item.collab, item.endDateStr, item.series, (sInfoForQ ? sInfoForQ.name : ''),
          Array.isArray(item.tags) ? item.tags.join(' ') : '',
          Array.isArray(item.tracks) ? item.tracks.map(t => `${t.title || ''} ${t.composer || ''} ${t.collab || ''} ${t.comment || ''} ${t.isCdOnly ? 'cd限定' : 'デジタル'}`).join(' ') : ''
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => String(b.sortKey || '').localeCompare(String(a.sortKey || '')));

    if (finderKind === 'youtube') _finderCurrentYoutubeFiltered = filtered;
    if (finderKind === 'stream') _finderCurrentStreamsFiltered = filtered;
    if (cntBadge) cntBadge.textContent = `${filtered.length}件`;

    if (!filtered.length) {
      listEl.innerHTML = `<div class="py-10 text-center text-slate-400">該当するデータがありません</div>`;
      return;
    }

    listEl.innerHTML = filtered.map(item => {
      const uid = escapeJsAttr(item._uid);
      const title = escapeHtml(String(item.title || '(無題)').replace(/\r?\n+/g, ' ').trim());
      const dateStr = escapeHtml(item.dateStr || '');
      let subBadge = '';
      let collabBadgeHtml = '';
      if (finderKind === 'stream') {
        subBadge = escapeHtml((item.tags || []).join('・'));
        const stCols = typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(item) : splitPersonNames(item.collab || '');
        if (stCols.length) collabBadgeHtml = renderCollabPartnerBadge(stCols.join(', '));
      } else if (finderKind === 'full') {
        subBadge = escapeHtml(item.type || 'Solo');
        const fCols = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(item) : [];
        if (fCols.length) collabBadgeHtml = renderCollabPartnerBadge(fCols.join(', '));
      } else if (finderKind === 'short') {
        subBadge = escapeHtml(item.category || 'Shortのみ');
        const sCols = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(item) : splitPersonNames(item.collab || '');
        if (sCols.length) collabBadgeHtml = renderCollabPartnerBadge(sCols.join(', '));
      } else if (finderKind === 'event') {
        subBadge = escapeHtml(item.type || 'イベント');
        const evCols = typeof getEventCollabPartners === 'function' ? getEventCollabPartners(item) : splitPersonNames(item.collab || '');
        if (evCols.length) collabBadgeHtml = renderCollabPartnerBadge(evCols.join(', '));
      } else if (finderKind === 'setlist') {
        subBadge = escapeHtml(`${normalizeSetlistType(item.type)} · ${item.streamTitle || ''}`);
        if (item.collab) collabBadgeHtml = renderCollabPartnerBadge(item.collab);
      } else if (finderKind === 'release') {
        const trs = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(item) : [];
        subBadge = escapeHtml(`${item.type || 'Album'}${trs.length ? ` · ${trs.length}曲` : ''}`);
        const rCols = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(item) : [];
        if (rCols.length) collabBadgeHtml = renderCollabPartnerBadge(rCols.join(', '));
      } else if (finderKind === 'record' || finderKind === 'notice') {
        const rangeTxt = (item.endDateStr && item.endDateStr !== String(item.dateStr || '').split(' ')[0])
          ? `→ ${item.endDateStr}${item.endTime ? ` ${item.endTime}` : ''}`
          : (item.endTime ? `→ ${item.endTime}` : '');
        const tpPrefix = finderKind === 'notice' ? (item.type || 'メンテ') : '';
        const memoPreview = item.note ? `Memo: ${item.note}` : '';
        subBadge = escapeHtml([tpPrefix, rangeTxt, memoPreview].filter(Boolean).join(' · '));
      } else if (finderKind === 'youtube') {
        const ch = normalizeYoutubeChannelName(item.channel);
        const dispLbl = getYoutubeDisplayBadgeLabel(item);
        subBadge = escapeHtml(`${ch} · ${dispLbl}`);
        const yCols = splitPersonNames(item.collab || '').filter(n => !isExcludedSelfOrEmptyPerson(n));
        if (yCols.length) collabBadgeHtml = renderCollabPartnerBadge(yCols.join(', '));
      }

      const thumbOk = finderKind !== 'setlist' && hasRecordThumb(finderKind, item);
      const excl = (finderKind === 'stream' && item.isError) ||
                   (finderKind === 'full' && isFullVideoExcluded(item)) ||
                   (finderKind === 'short' && item.isExcluded) ||
                   (finderKind === 'setlist' && isSetlistRowSessionExcluded(item)) ||
                   (finderKind === 'release' && !!item.isExcluded) ||
                   (finderKind === 'youtube' && !!item.isExcluded) ||
                   (finderKind === 'record' && !!item.isExcluded) ||
                   (finderKind === 'notice' && !!item.isExcluded);

      const streamLinkBadgeHtml = finderKind === 'stream' ? renderStreamLinkBadge(item, true) : '';
      const durBadgeHtml = finderKind === 'stream' ? `<span class="text-slate-400">${formatSecondsHMS(getStreamSeconds(item))}</span>` : '';
      const streamSeriesInfo = (finderKind === 'stream' && typeof resolveEffectiveStreamSeriesInfo === 'function')
        ? resolveEffectiveStreamSeriesInfo(item, seriesFreqMap)
        : null;
      const streamSeriesBadgeHtml = (finderKind === 'stream' && streamSeriesInfo)
        ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] ${streamSeriesInfo.isManual ? 'bg-purple-100 text-purple-800 border border-purple-300' : 'bg-cyan-50 text-cyan-800 border border-cyan-200/80'} text-[9.5px] font-sans font-bold"><svg class="w-2.5 h-2.5 shrink-0 opacity-85" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg><span>${escapeHtml(streamSeriesInfo.name)}</span></span>`
        : '';

      if (finderKind === 'stream' && isStreamFinderSeriesMode) {
        const checked = finderStreamSeriesSelectedUids.has(item._uid);
        return `<div onclick="toggleFinderStreamSeriesRow('${uid}', event)" class="w-full py-2.5 px-2 ${checked ? 'bg-purple-50/80' : 'hover:bg-purple-50/50'} flex items-center justify-between gap-3 text-left transition cursor-pointer rounded-[3px]">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <input type="checkbox" ${checked ? 'checked' : ''} onclick="toggleFinderStreamSeriesRow('${uid}', event)" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 flex-wrap text-[10.5px] text-slate-400 font-mono">
                <span>${dateStr}</span>
                ${durBadgeHtml}
                ${subBadge ? `<span class="font-sans font-bold text-purple-700 truncate">${subBadge}</span>` : ''}
                ${streamSeriesBadgeHtml}
                ${collabBadgeHtml ? `<span class="font-sans">${collabBadgeHtml}</span>` : ''}
                ${excl ? `<span class="font-sans font-bold text-rose-500">(回数除外)</span>` : ''}
              </div>
              <div class="font-bold text-slate-800 truncate mt-0.5 ${excl ? 'line-through opacity-60' : ''}">${title}</div>
            </div>
          </div>
          <button type="button" onclick="event.stopPropagation(); openEditModal('stream', '${uid}', true)" class="px-2 py-0.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-purple-700 font-bold text-[10.5px] cursor-pointer shrink-0">編集 ›</button>
        </div>`;
      }

      if (finderKind === 'stream' && isStreamFinderLinkMode) {
        const checked = finderStreamLinkSelectedUids.has(item._uid);
        return `<div onclick="toggleFinderStreamLinkRow('${uid}', event)" class="w-full py-2.5 px-2 ${checked ? 'bg-indigo-50/70' : 'hover:bg-purple-50/60'} flex items-center justify-between gap-3 text-left transition cursor-pointer rounded-[3px]">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <input type="checkbox" ${checked ? 'checked' : ''} onclick="toggleFinderStreamLinkRow('${uid}', event)" class="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 flex-wrap text-[10.5px] text-slate-400 font-mono">
                <span>${dateStr}</span>
                ${durBadgeHtml}
                ${subBadge ? `<span class="font-sans font-bold text-purple-700 truncate">${subBadge}</span>` : ''}
                ${collabBadgeHtml ? `<span class="font-sans">${collabBadgeHtml}</span>` : ''}
                ${streamSeriesBadgeHtml}
            ${streamLinkBadgeHtml ? `<span class="font-sans">${streamLinkBadgeHtml}</span>` : ''}
                ${excl ? `<span class="font-sans font-bold text-rose-500">(回数除外)</span>` : ''}
              </div>
              <div class="font-bold text-slate-800 truncate mt-0.5 ${excl ? 'line-through opacity-60' : ''}">${title}</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${streamLinkBadgeHtml ? `<button type="button" onclick="unlinkSingleFinderStreamGroup('${uid}', event)" class="px-2 py-0.5 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[10px] font-bold text-rose-600 cursor-pointer">解除</button>` : ''}
            <button type="button" onclick="event.stopPropagation(); openEditModal('stream', '${uid}', true)" class="px-2 py-0.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-purple-700 font-bold text-[10.5px] cursor-pointer">編集 ›</button>
          </div>
        </div>`;
      }

      if (finderKind === 'youtube') {
        return `<div onclick="openEditModal('youtube', '${uid}', true)" class="w-full py-2 px-2 hover:bg-purple-50/60 flex items-center justify-between gap-2.5 text-left transition cursor-pointer rounded-lg">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <label onclick="event.stopPropagation()" class="inline-flex items-center gap-1 px-1.5 py-1 rounded-[3px] border ${excl ? 'border-rose-300 bg-rose-50 text-rose-700' : 'border-slate-200 bg-white text-slate-500 hover:border-purple-300'} text-[10px] font-bold cursor-pointer shrink-0 select-none" title="チェックを入れると一覧・カレンダー表示から除外します">
              <input type="checkbox" ${excl ? 'checked' : ''} onchange="toggleYoutubeItemExcluded('${uid}')" class="rounded border-purple-300 text-rose-600 focus:ring-rose-400 w-3.5 h-3.5 cursor-pointer" />
              <span>除外</span>
            </label>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 flex-wrap text-[10.5px] text-slate-400 font-mono">
                <span>${dateStr}</span>
                ${subBadge ? `<span class="font-sans font-bold text-purple-700 truncate">${subBadge}</span>` : ''}
                ${collabBadgeHtml ? `<span class="font-sans">${collabBadgeHtml}</span>` : ''}
                ${excl ? `<span class="font-sans font-bold text-rose-500">(除外済)</span>` : ''}
              </div>
              <div class="font-bold text-slate-800 truncate mt-0.5 ${excl ? 'line-through opacity-60' : ''}">${title}</div>
              ${item.note ? `<div class="text-[10px] text-slate-400 truncate mt-0.5">メモ: ${escapeHtml(item.note)}</div>` : ''}
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="text-purple-700 font-bold text-[11px]">編集 ›</span>
          </div>
        </div>`;
      }

      return `<button type="button" onclick="openEditModal('${finderKind}', '${uid}', true)" class="w-full py-2.5 px-2 hover:bg-purple-50/60 flex items-center justify-between gap-3 text-left transition cursor-pointer rounded-lg">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 flex-wrap text-[10.5px] text-slate-400 font-mono">
            <span>${dateStr}</span>
            ${durBadgeHtml}
            ${subBadge ? `<span class="font-sans font-bold text-purple-700 truncate">${subBadge}</span>` : ''}
            ${collabBadgeHtml ? `<span class="font-sans">${collabBadgeHtml}</span>` : ''}
            ${streamLinkBadgeHtml ? `<span class="font-sans">${streamLinkBadgeHtml}</span>` : ''}
            ${excl ? `<span class="font-sans font-bold text-rose-500">(除外)</span>` : ''}
          </div>
          <div class="font-bold text-slate-800 truncate mt-0.5 ${excl ? 'line-through opacity-60' : ''}">${title}</div>
          ${item.note ? `<div class="text-[10px] text-slate-400 truncate mt-0.5">メモ: ${escapeHtml(item.note)}</div>` : ''}
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${(finderKind === 'stream' && String(item.url || '').trim())
            ? `<a href="${escapeHtml(String(item.url).trim())}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="px-1.5 py-0.5 rounded bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[10px] font-bold" title="登録済みの配信アーカイブURLを別タブで開く">URL済 ↗</a>`
            : ''}
          ${finderKind !== 'setlist' ? (thumbOk
            ? `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold">サムネ済</span>`
            : `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-400 text-[10px] font-bold">未設定</span>`
          ) : ''}
          <span class="text-purple-700 font-bold text-[11px]">編集 ›</span>
        </div>
      </button>`;
    }).join('');
  };

  window.bulkSetFinderYoutubeExcluded = function (flag) {
    const targets = Array.isArray(_finderCurrentYoutubeFiltered) ? _finderCurrentYoutubeFiltered : [];
    const toChange = targets.filter(v => v && !!v.isExcluded !== !!flag);
    if (!toChange.length) {
      showToast(flag ? '絞り込み中の動画はすべて除外済みです' : '絞り込み中に除外済みの動画はありません');
      return;
    }
    const lbl = flag ? '除外扱い' : '除外解除';
    if (!window.confirm(`現在一覧に表示されている ${toChange.length}件 を一括で「${lbl}」にしますか？`)) return;
    toChange.forEach(v => { v.isExcluded = !!flag; v.manualExclude = true; });
    saveStateToLocal();
    renderAll();
    markPendingChanges(toChange.length);
    renderEditFinderList();
    showToast(`${toChange.length}件を一括で${lbl}にしました`);
  };

  window.promptEditSongOrigUrlByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = songCatalogCache && songCatalogCache[idx];
    if (!entry) return;
    const curUrl = typeof getSongOrigUrl === 'function' ? getSongOrigUrl(entry.name) : '';
    const nextRaw = window.prompt(`「${entry.name}」の本家URLを入力してください（空欄にしてOKで削除）：`, curUrl || '');
    if (nextRaw === null) return;
    const trimmed = nextRaw.trim();
    if (trimmed && !/^https?:\/\//i.test(trimmed)) {
      showToast('⚠️ URLは http:// または https:// から入力してください');
      return;
    }
    const changed = typeof setSongOrigUrl === 'function' ? setSongOrigUrl(entry.name, trimmed) : false;
    if (changed) {
      saveStateToLocal();
      renderAll();
      markPendingChanges(1);
      renderEditFinderList();
      showToast(trimmed ? `「${entry.name}」の本家URLを保存しました` : `「${entry.name}」の本家URLを削除しました`);
    }
  };

  window.returnToEditFinder = function () {
    openManageEditModal(finderKind, true);
  };

  // -----------------------------------------------------------------------
  // 5. フォーム候補補完・クイック選択ピル・プレビュー連動
  // -----------------------------------------------------------------------
  function populateDatalists() {
    const fill = (dlId, values) => {
      const node = el(dlId);
      if (!node) return;
      const uniq = Array.from(new Set(values.filter(Boolean)));
      node.innerHTML = uniq.map(v => `<option value="${escapeHtml(v)}"></option>`).join('');
    };

    const composers = [], illusts = [], movies = [], mixers = [];
    (appData.fullVideos || []).forEach(v => {
      splitPersonNames(v.composer).forEach(x => composers.push(x));
      splitPersonNames(v.illustrator).forEach(x => illusts.push(x));
      splitPersonNames(v.movie).forEach(x => movies.push(x));
      splitPersonNames(v.mix).forEach(x => mixers.push(x));
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      splitPersonNames(v.composer).forEach(x => composers.push(x));
      splitPersonNames(v.illustrator).forEach(x => illusts.push(x));
      splitPersonNames(v.movie).forEach(x => movies.push(x));
      splitPersonNames(v.mix).forEach(x => mixers.push(x));
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      splitPersonNames(rel.illustrator).forEach(x => illusts.push(x));
      getReleaseEffectiveTracks(rel).forEach(tr => {
        splitPersonNames(tr.composer).forEach(x => composers.push(x));
      });
    });
    const collabPartners = [];
    (appData.streams || []).forEach(s => splitPersonNames(s && s.collab).forEach(x => collabPartners.push(x)));
    (appData.setlist || []).forEach(r => splitPersonNames(r && r.collab).forEach(x => collabPartners.push(x)));
    (appData.shortVideos || []).forEach(v => splitPersonNames(v && v.collab).forEach(x => collabPartners.push(x)));
    (appData.events || []).forEach(e => splitPersonNames(e && e.collab).forEach(x => collabPartners.push(x)));
    (appData.youtubeVideos || []).forEach(v => splitPersonNames(v && v.collab).forEach(x => collabPartners.push(x)));
    (appData.fullVideos || []).forEach(v => {
      splitPersonNames(v && v.vocal).forEach(x => {
        if (x && !/^(雪見|yukimi|ゆきみ)$/i.test(x)) collabPartners.push(x);
      });
    });
    fill('dlComposers', composers);
    fill('dlIllustrators', illusts);
    fill('dlMovies', movies);
    fill('dlMixers', mixers);
    const allSongTitles = [];
    (appData.fullVideos || []).forEach(v => { if (v && v.title) allSongTitles.push(String(v.title).trim()); });
    (appData.setlist || []).forEach(r => { if (r && !isSetlistRowNotSung(r) && r.title) allSongTitles.push(String(r.title).trim()); });
    (appData.releases || []).forEach(rel => getReleaseEffectiveTracks(rel).forEach(tr => { if (tr.title) allSongTitles.push(tr.title); }));
    fill('dlCollabPartners', collabPartners);
    fill('dlMergeSongTitles', allSongTitles);
    fill('dlMergeCreditNames', [...composers, ...illusts, ...movies, ...mixers]);
    if (typeof getAllKnownStreamSeriesNames === 'function') fill('dlStreamSeriesNames', getAllKnownStreamSeriesNames());
    updateStreamLiveTitleSuggestions();
  }

  // -----------------------------------------------------------------------
  // 5.2 複数人コラボ＆クレジット候補選択（2人目以降も候補から連続選択＋誤登録名の削除）
  // -----------------------------------------------------------------------
  function buildPersonCreditCatalog(fieldName) {
    const counts = {};
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      splitPersonNames(v[fieldName] || '').forEach(n => {
        if (!n || /^(-|－)$/.test(n)) return;
        counts[n] = (counts[n] || 0) + 1;
      });
    });
    if (fieldName === 'composer') {
      (appData.shortVideos || []).forEach(v => {
        if (!v) return;
        splitPersonNames(v.composer || '').forEach(n => {
          if (!n || /^(-|－)$/.test(n)) return;
          counts[n] = (counts[n] || 0) + 1;
        });
      });
      (appData.releases || []).forEach(rel => {
        getReleaseEffectiveTracks(rel).forEach(tr => {
          splitPersonNames(tr.composer || '').forEach(n => {
            if (!n || /^(-|－)$/.test(n)) return;
            counts[n] = (counts[n] || 0) + 1;
          });
        });
      });
    }
    if (fieldName === 'illustrator') {
      (appData.releases || []).forEach(rel => {
        if (!rel) return;
        splitPersonNames(rel.illustrator || '').forEach(n => {
          if (!n || /^(-|－)$/.test(n)) return;
          counts[n] = (counts[n] || 0) + 1;
        });
      });
    }
    return Object.entries(counts)
      .map(([name, count]) => ({
        name,
        count,
        unit: '曲',
        normKey: normalizePersonVariantKey(name),
        lower: name.toLowerCase()
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'));
  }

  function getSortedRegisteredCollabEntries() {
    const { entries } = collectCollabCatalogAndVariants();
    return entries
      .map(e => ({
        name: e.name,
        count: e.activityWeight,
        unit: '回',
        normKey: e.normKey || normalizePersonVariantKey(e.name),
        lower: e.name.toLowerCase()
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'));
  }

  window.toggleCollabCandidateDeleteMode = function () {
    isCollabCandidateDeleteMode = !isCollabCandidateDeleteMode;
    renderCollabQuickPills();
  };

  window.toggleShowAllCollabQuickPills = function () {
    showAllCollabQuickPills = !showAllCollabQuickPills;
    renderCollabQuickPills();
  };

  window.onCollabQuickPillClick = function (targetFieldId, name) {
    if (isCollabCandidateDeleteMode) {
      deleteRegisteredCollabNames([name]);
      return;
    }
    const inp = el(targetFieldId);
    if (!inp) return;
    const isVocal = targetFieldId === 'editFieldVocal';
    const curTokens = splitPersonNames(inp.value).filter(n => !isExcludedSelfOrEmptyPerson(n));
    const idx = curTokens.indexOf(name);
    if (idx >= 0) curTokens.splice(idx, 1);
    else curTokens.push(name);

    inp.value = isVocal
      ? ensureYukimiInVocalStr(curTokens.join(', '))
      : curTokens.join(', ');
    renderCollabQuickPills();
  };

  function renderCollabQuickPillsForField(inputId, wrapId, delToggleBtnId) {
    const wrap = el(wrapId);
    const inp = el(inputId);
    const delBtn = el(delToggleBtnId);
    if (!wrap || !inp) return;

    const catalog = getSortedRegisteredCollabEntries();
    const regNames = catalog.map(c => c.name);
    const regCountMap = {};
    catalog.forEach(c => { regCountMap[c.name] = c.count; });

    const curPartners = splitPersonNames(inp.value).filter(n => !isExcludedSelfOrEmptyPerson(n));

    if (delBtn) {
      delBtn.classList.toggle('hidden', regNames.length === 0);
      if (isCollabCandidateDeleteMode) {
        delBtn.textContent = '削除モード終了';
        delBtn.className = 'px-2 py-0.5 rounded-[3px] border border-rose-300 bg-rose-50 text-[10px] font-bold text-rose-700 cursor-pointer whitespace-nowrap';
      } else {
        delBtn.textContent = '登録名の削除';
        delBtn.className = 'px-2 py-0.5 rounded-[3px] border border-slate-200 bg-white hover:bg-rose-50 text-[10px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer whitespace-nowrap';
      }
    }

    if (isCollabCandidateDeleteMode && regNames.length === 0) {
      isCollabCandidateDeleteMode = false;
    }

    // 選択中の名前（未保存の新規手打ち名も含む）を先頭、その後に未選択の登録済み候補を表示
    const unselectedReg = regNames.filter(n => !curPartners.includes(n));
    const maxUnselected = showAllCollabQuickPills ? unselectedReg.length : 14;
    const shownUnselected = unselectedReg.slice(0, maxUnselected);
    const hiddenRemain = unselectedReg.length - shownUnselected.length;

    if (!curPartners.length && !regNames.length) {
      wrap.innerHTML = '';
      return;
    }

    let html = '';
    if (isCollabCandidateDeleteMode) {
      html += `<div class="w-full text-[10px] font-bold text-rose-600 mb-0.5">間違って登録した名前をクリックすると、全データのコラボ欄・候補一覧から消去します：</div>`;
      html += regNames.map(name => {
        const safeJs = escapeJsAttr(name);
        const cnt = regCountMap[name] || 0;
        return `<button type="button" onclick="onCollabQuickPillClick('${inputId}', '${safeJs}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-[10.5px] font-bold cursor-pointer transition" title="クリックで「${escapeHtml(name)}」を全データから削除"><span>${escapeHtml(name)}</span><span class="font-mono text-[9.5px] opacity-75">(${cnt})</span><span>×</span></button>`;
      }).join('');
    } else {
      curPartners.forEach(name => {
        const safeJs = escapeJsAttr(name);
        html += `<button type="button" onclick="onCollabQuickPillClick('${inputId}', '${safeJs}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white border border-purple-700 text-[10.5px] font-bold cursor-pointer transition" title="クリックでこの項目から外す"><span>✓ ${escapeHtml(name)}</span><span class="opacity-80">×</span></button>`;
      });
      shownUnselected.forEach(name => {
        const safeJs = escapeJsAttr(name);
        html += `<button type="button" onclick="onCollabQuickPillClick('${inputId}', '${safeJs}')" class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-[3px] bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-[10.5px] font-bold cursor-pointer transition" title="クリックでコラボに追加"><span>＋ ${escapeHtml(name)}</span></button>`;
      });
      if (hiddenRemain > 0) {
        html += `<button type="button" onclick="toggleShowAllCollabQuickPills()" class="px-2 py-0.5 rounded-[3px] bg-slate-100 hover:bg-purple-50 text-slate-600 text-[10px] font-bold cursor-pointer">＋他${hiddenRemain}名を表示</button>`;
      } else if (showAllCollabQuickPills && unselectedReg.length > 14) {
        html += `<button type="button" onclick="toggleShowAllCollabQuickPills()" class="px-2 py-0.5 rounded-[3px] bg-slate-100 hover:bg-purple-50 text-slate-600 text-[10px] font-bold cursor-pointer">折りたたむ</button>`;
      }
    }
    wrap.innerHTML = html;
  }

  function renderCollabQuickPills() {
    renderCollabQuickPillsForField('editFieldCollab', 'editCollabQuickPills', 'collabCandDeleteToggleBtn');
    renderCollabQuickPillsForField('editFieldVocal', 'editVocalQuickPills', 'vocalCandDeleteToggleBtn');
  }

  function bindMultiPersonSuggestEvents(inputEl, getCatalogFn, opts = {}) {
    if (!inputEl || inputEl._multiSuggestBound) return;
    inputEl._multiSuggestBound = true;

    const preserveYukimi = !!opts.preserveYukimi;
    const allowDeleteCandidate = !!opts.allowDeleteCandidate;
    const alignRight = !!opts.alignRight;
    const minMenuWidth = opts.minMenuWidth || 0;
    const onValueChange = typeof opts.onValueChange === 'function' ? opts.onValueChange : null;

    let isTypingFilter = false;
    let filterQuery = '';

    const openMenu = () => {
      closeSongSuggestDropdown();
      const catalog = getCatalogFn() || [];
      if (!catalog.length) return;

      const curSelected = splitPersonNames(inputEl.value).filter(n => preserveYukimi ? !isExcludedSelfOrEmptyPerson(n) : Boolean(n));
      const curSet = new Set(curSelected);

      let matches = catalog;
      if (isTypingFilter && filterQuery) {
        const qLow = filterQuery.toLowerCase();
        const qNorm = normalizePersonVariantKey(filterQuery);
        matches = catalog.filter(c =>
          c.lower.includes(qLow) || (qNorm && c.normKey.includes(qNorm))
        ).sort((a, b) => {
          const aStarts = a.lower.startsWith(qLow) || (qNorm && a.normKey.startsWith(qNorm)) ? 1 : 0;
          const bStarts = b.lower.startsWith(qLow) || (qNorm && b.normKey.startsWith(qNorm)) ? 1 : 0;
          if (bStarts !== aStarts) return bStarts - aStarts;
          return b.count - a.count || a.name.localeCompare(b.name, 'ja');
        });
      }

      const top = matches.slice(0, 24);
      if (!top.length) return;

      activeSuggestInput = inputEl;
      currentSuggestItems = top;
      activeSuggestIdx = -1;

      const menu = document.createElement('div');
      menu.className = 'sl-suggest-dropdown custom-scroll';
      if (minMenuWidth > 0) {
        menu.style.minWidth = `${minMenuWidth}px`;
      }
      if (alignRight) {
        menu.style.right = '0';
        menu.style.left = 'auto';
      }

      menu.innerHTML = top.map((item, idx) => {
        const selected = curSet.has(item.name);
        const checkMark = selected
          ? `<span class="inline-flex items-center justify-center w-4 h-4 rounded-[2px] bg-purple-700 text-white text-[10px] font-bold shrink-0">✓</span>`
          : `<span class="inline-flex items-center justify-center w-4 h-4 rounded-[2px] border border-purple-200 text-transparent text-[10px] shrink-0">✓</span>`;
        const delBtnHtml = allowDeleteCandidate
          ? `<button type="button" data-del-idx="${idx}" class="collab-suggest-del" title="間違って登録した「${escapeHtml(item.name)}」を全データから削除">×</button>`
          : '';
        return `<div data-srow="${idx}" class="collab-suggest-row">
          <button type="button" data-spick="${idx}" class="collab-suggest-pick">
            <span class="flex items-center gap-2 min-w-0">
              ${checkMark}
              <span class="font-bold truncate ${selected ? 'text-purple-700' : ''}">${escapeHtml(item.name)}</span>
            </span>
            <span class="text-[10px] font-mono text-slate-400 shrink-0">${item.count}${escapeHtml(item.unit || '回')}</span>
          </button>
          ${delBtnHtml}
        </div>`;
      }).join('');

      const applyCandidate = (chosenName) => {
        let nextList = [];
        if (isTypingFilter) {
          // 最後のカンマ以降の途中入力文字を選択名に置き換え、それ以前の名前はすべて維持
          const rawParts = String(inputEl.value || '').split(/[,、]/);
          const committedRaw = rawParts.slice(0, -1).join(', ');
          const baseTokens = splitPersonNames(committedRaw).filter(n => preserveYukimi ? !isExcludedSelfOrEmptyPerson(n) : Boolean(n));
          nextList = baseTokens.slice();
          if (!nextList.includes(chosenName)) nextList.push(chosenName);
        } else {
          const baseTokens = splitPersonNames(inputEl.value).filter(n => preserveYukimi ? !isExcludedSelfOrEmptyPerson(n) : Boolean(n));
          const pos = baseTokens.indexOf(chosenName);
          if (pos >= 0) baseTokens.splice(pos, 1);
          else baseTokens.push(chosenName);
          nextList = baseTokens;
        }

        inputEl.value = preserveYukimi
          ? ensureYukimiInVocalStr(nextList.join(', '))
          : Array.from(new Set(nextList)).join(', ');

        isTypingFilter = false;
        filterQuery = '';
        if (onValueChange) onValueChange(inputEl.value);
        openMenu();
      };

      menu.querySelectorAll('[data-spick]').forEach(btn => {
        const idx = Number(btn.getAttribute('data-spick'));
        btn.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
          if (top[idx]) applyCandidate(top[idx].name);
        });
      });

      menu.querySelectorAll('[data-del-idx]').forEach(delBtn => {
        const idx = Number(delBtn.getAttribute('data-del-idx'));
        delBtn.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (top[idx]) {
            const deleted = deleteRegisteredCollabNames([top[idx].name]);
            if (deleted && document.activeElement === inputEl) {
              openMenu();
            }
          }
        });
      });

      inputEl._applyActiveMultiSuggest = () => {
        if (activeSuggestIdx >= 0 && top[activeSuggestIdx]) {
          applyCandidate(top[activeSuggestIdx].name);
          return true;
        }
        return false;
      };

      const host = inputEl.parentElement;
      if (host) {
        host.classList.add('relative');
        host.appendChild(menu);
      }
    };

    const highlightMultiRow = (menu) => {
      menu.querySelectorAll('.collab-suggest-row').forEach((rowEl, idx) => {
        rowEl.classList.toggle('is-active', idx === activeSuggestIdx);
        if (idx === activeSuggestIdx) rowEl.scrollIntoView({ block: 'nearest' });
      });
    };

    inputEl.addEventListener('focus', () => {
      isTypingFilter = false;
      filterQuery = '';
      openMenu();
    });

    inputEl.addEventListener('click', () => {
      const host = inputEl.parentElement;
      if (host && !host.querySelector('.sl-suggest-dropdown')) {
        isTypingFilter = false;
        filterQuery = '';
        openMenu();
      }
    });

    inputEl.addEventListener('input', () => {
      const val = String(inputEl.value || '');
      const segs = val.split(/[,、]/);
      const tail = (segs[segs.length - 1] || '').trim();
      if (!tail || (preserveYukimi && /^(雪見|yukimi|ゆきみ)$/i.test(tail) && segs.length === 1)) {
        isTypingFilter = false;
        filterQuery = '';
      } else {
        isTypingFilter = true;
        filterQuery = tail;
      }
      if (onValueChange) onValueChange(val);
      openMenu();
    });

    inputEl.addEventListener('blur', () => {
      setTimeout(() => {
        if (activeSuggestInput === inputEl) closeSongSuggestDropdown();
        // 末尾の余分なカンマ・空白を整える
        const raw = String(inputEl.value || '').trim();
        if (preserveYukimi) {
          inputEl.value = ensureYukimiInVocalStr(raw);
        } else if (raw) {
          inputEl.value = Array.from(new Set(splitPersonNames(raw))).join(', ');
        }
        if (onValueChange) onValueChange(inputEl.value);
      }, 130);
    });

    inputEl.addEventListener('keydown', (ev) => {
      const host = inputEl.parentElement;
      const menu = host && host.querySelector('.sl-suggest-dropdown');
      if (ev.key === 'ArrowDown' && menu && currentSuggestItems.length) {
        ev.preventDefault();
        activeSuggestIdx = (activeSuggestIdx + 1) % currentSuggestItems.length;
        highlightMultiRow(menu);
      } else if (ev.key === 'ArrowUp' && menu && currentSuggestItems.length) {
        ev.preventDefault();
        activeSuggestIdx = (activeSuggestIdx - 1 + currentSuggestItems.length) % currentSuggestItems.length;
        highlightMultiRow(menu);
      } else if (ev.key === 'Escape' && menu) {
        ev.preventDefault();
        closeSongSuggestDropdown();
      } else if (ev.key === 'Enter' && menu) {
        ev.preventDefault();
        if (typeof inputEl._applyActiveMultiSuggest === 'function' && inputEl._applyActiveMultiSuggest()) {
          return;
        }
        closeSongSuggestDropdown();
      }
    });
  }

  function bindAllStaticMultiPersonInputs() {
    [['editFieldDate', true], ['editFieldRecEndDate', false]].forEach(([id, isPrimary]) => {
      const dInp = el(id);
      if (dInp && !dInp._fwDateBound) {
        dInp._fwDateBound = true;
        dInp.addEventListener('compositionend', () => commitDateTextInput(dInp, isPrimary));
        dInp.addEventListener('blur', () => commitDateTextInput(dInp, isPrimary));
        dInp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' && !ev.isComposing) {
            commitDateTextInput(dInp, isPrimary);
          }
        });
      }
    });

    ['editFieldTime', 'editFieldRecEndTime'].forEach(id => {
      const tInp = el(id);
      if (tInp && !tInp._fwTimeBound) {
        tInp._fwTimeBound = true;
        tInp.addEventListener('compositionend', () => commitTimeTextInput(tInp));
        tInp.addEventListener('blur', () => commitTimeTextInput(tInp));
        tInp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' && !ev.isComposing) {
            commitTimeTextInput(tInp);
          }
        });
      }
    });

    ['editDurH', 'editDurM', 'editDurS'].forEach(id => {
      const dInp = el(id);
      if (dInp && !dInp._durLinkBound) {
        dInp._durLinkBound = true;
        const sanitizeDurTyping = (finalize) => {
          if (tryApplyCompoundDurationText(dInp.value)) return;
          const half = typeof toHalfWidthAscii === 'function' ? toHalfWidthAscii(dInp.value) : dInp.value;
          const digits = half.replace(/[^0-9]/g, '').slice(0, 3);
          const nextVal = digits === '' ? '' : (finalize ? String(parseInt(digits, 10) || 0) : digits);
          if (dInp.value !== nextVal) dInp.value = nextVal;
          if (currentModalKind === 'stream') renderEditStreamLinkSection();
        };
        dInp.addEventListener('input', (ev) => {
          if (ev.isComposing) {
            if (currentModalKind === 'stream') renderEditStreamLinkSection();
            return;
          }
          sanitizeDurTyping(false);
        });
        dInp.addEventListener('compositionend', () => sanitizeDurTyping(true));
        dInp.addEventListener('blur', () => sanitizeDurTyping(true));
        dInp.addEventListener('keydown', (ev) => {
          if (ev.isComposing) return;
          if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
            ev.preventDefault();
            const cur = parseInt((typeof toHalfWidthAscii === 'function' ? toHalfWidthAscii(dInp.value) : dInp.value), 10) || 0;
            const maxV = id === 'editDurH' ? 999 : 59;
            const next = ev.key === 'ArrowUp' ? Math.min(maxV, cur + 1) : Math.max(0, cur - 1);
            dInp.value = String(next);
            if (currentModalKind === 'stream') renderEditStreamLinkSection();
          } else if (ev.key === 'Enter') {
            sanitizeDurTyping(true);
          }
        });
      }
    });
    bindMultiPersonSuggestEvents(el('editFieldCollab'), getSortedRegisteredCollabEntries, {
      preserveYukimi: false,
      allowDeleteCandidate: true,
      onValueChange: () => renderCollabQuickPills()
    });
    bindMultiPersonSuggestEvents(el('editFieldVocal'), getSortedRegisteredCollabEntries, {
      preserveYukimi: true,
      allowDeleteCandidate: true,
      onValueChange: () => renderCollabQuickPills()
    });
    bindMultiPersonSuggestEvents(el('editFieldComposer'), () => buildPersonCreditCatalog('composer'), {
      preserveYukimi: false,
      allowDeleteCandidate: false
    });
    bindMultiPersonSuggestEvents(el('editFieldIllustrator'), () => buildPersonCreditCatalog('illustrator'), {
      preserveYukimi: false,
      allowDeleteCandidate: false
    });
    bindMultiPersonSuggestEvents(el('editFieldMovie'), () => buildPersonCreditCatalog('movie'), {
      preserveYukimi: false,
      allowDeleteCandidate: false
    });
    bindMultiPersonSuggestEvents(el('editFieldMix'), () => buildPersonCreditCatalog('mix'), {
      preserveYukimi: false,
      allowDeleteCandidate: false
    });
    bindMultiPersonSuggestEvents(el('editFieldRelIllustrator'), () => buildPersonCreditCatalog('illustrator'), {
      preserveYukimi: false,
      allowDeleteCandidate: false
    });
  }

  function updateStreamLiveTitleSuggestions() {
    const parsedDt = typeof parseFormDateYMD === 'function' ? parseFormDateYMD(el('editFieldDate')?.value || '', getEditFormFallbackYear()) : null;
    const dateVal = parsedDt ? parsedDt.slashStr : '';
    const titles = [];
    if (dateVal) {
      (appData.streams || []).forEach(s => {
        if (String(s.dateStr || '').startsWith(dateVal)) titles.push(s.title);
      });
      (appData.events || []).forEach(e => {
        if (e.dateStr === dateVal) titles.push(e.title);
      });
    }
    (appData.setlist || []).slice(-60).reverse().forEach(r => {
      if (r.streamTitle) titles.push(r.streamTitle);
    });
    const node = el('dlStreamLiveTitles');
    if (node) {
      const uniq = Array.from(new Set(titles.filter(Boolean))).slice(0, 50);
      node.innerHTML = uniq.map(v => `<option value="${escapeHtml(v)}"></option>`).join('');
    }
  }

  // -----------------------------------------------------------------------
  // 5.8 個別配信フォーム内の配信リンク（枠取り直し・つなぎ直し）設定UI
  // -----------------------------------------------------------------------
  function parseHalfWidthInt(val) {
    const s = typeof toHalfWidthAscii === 'function' ? toHalfWidthAscii(val) : String(val || '');
    const digits = s.replace(/[^0-9]/g, '');
    return digits ? (parseInt(digits, 10) || 0) : 0;
  }

  function getFormInputDurationSeconds() {
    const durH = Math.max(0, parseHalfWidthInt(el('editDurH')?.value));
    const durM = Math.max(0, parseHalfWidthInt(el('editDurM')?.value));
    const durS = Math.max(0, parseHalfWidthInt(el('editDurS')?.value));
    return durH * 3600 + durM * 60 + durS;
  }

  function renderEditStreamLinkSection() {
    if (currentModalKind !== 'stream') return;
    const curListEl = el('editStreamLinkedCurrentList');
    const badgeEl = el('editStreamLinkTotalBadge');
    if (!curListEl) return;

    const selfUid = (modalMode === 'edit' && currentEditTarget && currentEditTarget.kind === 'stream')
      ? currentEditTarget.uid
      : '';
    const linkedPartners = (appData.streams || [])
      .filter(s => s && s._uid !== selfUid && editingStreamLinkedUids.has(s._uid))
      .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    if (badgeEl) {
      if (linkedPartners.length > 0) {
        const totSec = getFormInputDurationSeconds() + linkedPartners.reduce((a, s) => a + getStreamSeconds(s), 0);
        badgeEl.textContent = `計${linkedPartners.length + 1}枠連結 ／ 合算 ${formatSecondsHMS(totSec)} (${formatHours1Dec(totSec)}h)`;
        badgeEl.classList.remove('hidden');
      } else {
        badgeEl.classList.add('hidden');
        badgeEl.textContent = '';
      }
    }

    if (!linkedPartners.length) {
      curListEl.innerHTML = `<div class="text-[10.5px] text-slate-400">リンク中の配信枠はありません（下の候補から取り直し枠・つなぎ直し枠を追加できます）</div>`;
    } else {
      curListEl.innerHTML = linkedPartners.map(s => {
        const safeUid = escapeJsAttr(s._uid);
        return `<div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[3px] bg-purple-50/70 border border-purple-200 text-[11px]">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
              <span>${escapeHtml(s.dateStr)}</span>
              <span>(${formatSecondsHMS(getStreamSeconds(s))})</span>
              ${s.isError ? `<span class="font-sans font-bold text-rose-500">回数除外</span>` : ''}
            </div>
            <div class="font-bold text-slate-800 truncate">${escapeHtml(s.title)}</div>
          </div>
          <button type="button" onclick="removeEditStreamLinkPartner('${safeUid}')" class="px-2 py-0.5 rounded-[2px] bg-white hover:bg-rose-50 border border-slate-200 text-rose-600 text-[10px] font-bold cursor-pointer shrink-0">解除 ×</button>
        </div>`;
      }).join('');
    }

    renderEditStreamLinkCandidates();
  }

  window.renderEditStreamLinkCandidates = function () {
    const candEl = el('editStreamLinkCandidatesList');
    if (!candEl || currentModalKind !== 'stream') return;

    const selfUid = (modalMode === 'edit' && currentEditTarget && currentEditTarget.kind === 'stream')
      ? currentEditTarget.uid
      : '';
    const q = (el('editStreamLinkSearchInput')?.value || '').trim().toLowerCase();
    const parsedBaseDt = typeof parseFormDateYMD === 'function' ? parseFormDateYMD(el('editFieldDate')?.value || '', getEditFormFallbackYear()) : null;
    const baseUtc = parsedBaseDt ? Date.UTC(parsedBaseDt.year, parsedBaseDt.month - 1, parsedBaseDt.day) : null;

    let candidates = [];
    if (q) {
      candidates = (appData.streams || [])
        .filter(s => s && s._uid !== selfUid && !editingStreamLinkedUids.has(s._uid))
        .filter(s => `${s.dateStr} ${s.title} ${(s.tags || []).join(' ')} ${s.collab || ''}`.toLowerCase().includes(q))
        .sort((a, b) => String(b.sortKey || '').localeCompare(String(a.sortKey || '')))
        .slice(0, 20);
    } else if (baseUtc !== null) {
      // 配信日の前後2日以内（長時間日またぎ・つなぎ直し）を日付が近い順に表示
      candidates = (appData.streams || [])
        .filter(s => {
          if (!s || s._uid === selfUid || editingStreamLinkedUids.has(s._uid)) return false;
          const sUtc = Date.UTC(s.year, (s.month || 1) - 1, s.day || 1);
          return Math.abs(sUtc - baseUtc) <= 2 * 86400000;
        })
        .sort((a, b) => String(b.sortKey || '').localeCompare(String(a.sortKey || '')))
        .slice(0, 12);
    }

    if (!candidates.length) {
      candEl.innerHTML = `<div class="py-2.5 px-2 text-center text-[10.5px] text-slate-400">${q ? '該当する配信が見つかりません' : '前後2日以内の他枠はありません（検索欄で別日の配信を検索できます）'}</div>`;
      return;
    }

    candEl.innerHTML = candidates.map(s => {
      const safeUid = escapeJsAttr(s._uid);
      const grp = s.linkId ? getLinkedStreamGroup(s) : [];
      const grpHint = grp.length >= 2 ? ` · 🔗既リンク(${grp.length}枠)` : '';
      return `<div class="flex items-center justify-between gap-2 px-2.5 py-1.5 hover:bg-purple-50/50">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap font-mono text-[10px] text-slate-500">
            <span>${escapeHtml(s.dateStr)} · ${formatSecondsHMS(getStreamSeconds(s))}</span>
            ${s.isError ? `<span class="font-sans font-bold text-rose-500">回数除外</span>` : ''}
            ${grpHint ? `<span class="font-sans text-purple-700 font-semibold">${escapeHtml(grpHint.replace(/^\s*·\s*/, ''))}</span>` : ''}
          </div>
          <div class="font-bold text-slate-800 truncate">${escapeHtml(s.title)}</div>
        </div>
        <button type="button" onclick="addEditStreamLinkPartner('${safeUid}')" class="px-2 py-0.5 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-[10px] font-bold cursor-pointer shrink-0">＋ リンク</button>
      </div>`;
    }).join('');
  };

  window.addEditStreamLinkPartner = function (uid) {
    const target = (appData.streams || []).find(s => s && s._uid === uid);
    if (!target) return;
    const selfUid = (modalMode === 'edit' && currentEditTarget && currentEditTarget.kind === 'stream')
      ? currentEditTarget.uid
      : '';
    // 相手が既に別枠とリンクしている場合はそのグループ全員をまとめて追加
    const grp = getLinkedStreamGroup(target);
    grp.forEach(s => {
      if (s && s._uid !== selfUid) editingStreamLinkedUids.add(s._uid);
    });
    renderEditStreamLinkSection();
  };

  window.removeEditStreamLinkPartner = function (uid) {
    editingStreamLinkedUids.delete(uid);
    renderEditStreamLinkSection();
  };

  window.onEditDateChanged = function () {
    updateStreamLiveTitleSuggestions();
    if (currentModalKind === 'stream') renderEditStreamLinkCandidates();
  };

  window.onEditDurationPaste = function (ev) {
    const cd = ev.clipboardData || window.clipboardData;
    const txt = cd ? (cd.getData('text') || '') : '';
    if (tryApplyCompoundDurationText(txt)) {
      ev.preventDefault();
    }
  };

  function getQuickTagCandidates(kind) {
    if (kind === 'stream') {
      const base = ['雑談', '企画', 'ゲーム', '歌枠', 'コラボ', 'カメラ', '飲酒', 'スペース', '告知', '別枠', '参加型企画', 'YouTubeLive', '凸待ち'];
      const extra = [];
      (appData.streams || []).forEach(s => (s.tags || []).forEach(t => { if (t && !base.includes(t)) extra.push(t); }));
      return [...base, ...Array.from(new Set(extra))];
    }
    if (kind === 'full') {
      const base = ['Solo', 'Collab', 'Original', 'Live action'];
      const extra = [];
      (appData.fullVideos || []).forEach(v => { if (v.type && !base.includes(v.type)) extra.push(v.type); });
      return [...base, ...Array.from(new Set(extra))];
    }
    if (kind === 'short') return ['Shortのみ', 'Full関連'];
    if (kind === 'event') {
      const base = ['ライブ', 'LIVE (Guest)', 'ワンマン', '対バン', 'リリイベ', 'ファンミ', '特典会', 'オンラインライブ'];
      const extra = [];
      (appData.events || []).forEach(e => { if (e.type && !base.includes(e.type)) extra.push(e.type); });
      return [...base, ...Array.from(new Set(extra))];
    }
    if (kind === 'release') {
      const base = ['Album', 'Mini Album', 'EP', 'Single', 'Compilation'];
      const extra = [];
      (appData.releases || []).forEach(r => { if (r && r.type && !base.includes(r.type)) extra.push(r.type); });
      return [...base, ...Array.from(new Set(extra))];
    }
    if (kind === 'youtube') {
      const base = ['雪見サブ', 'モノパレ', 'モノパレサブ', '外部出演'];
      const extra = [];
      (appData.youtubeVideos || []).forEach(v => {
        const ch = normalizeYoutubeChannelName(v && v.channel);
        if (ch && !base.includes(ch)) extra.push(ch);
      });
      return [...base, ...Array.from(new Set(extra))];
    }
    if (kind === 'record') return [];
    if (kind === 'notice') {
      const base = ['メンテ', 'お知らせ', '休止', '予定', '障害', '備考'];
      const extra = [];
      (appData.notices || []).forEach(n => { if (n && n.type && !base.includes(n.type)) extra.push(n.type); });
      return [...base, ...Array.from(new Set(extra))];
    }
    return ['歌枠', 'カラオケ', 'LIVE (solo)', 'LIVE (Comp)', 'LIVE (Guest)'];
  }

  function getTagPillColor(kind, label) {
    if (kind === 'stream') return getStreamCatColor(label);
    if (kind === 'full') return getFullTypeColor(label);
    if (kind === 'short') return getShortCatColor(label);
    if (kind === 'event') return getEventTypeColor(label);
    if (kind === 'release') return getReleaseTypeColor(label);
    if (kind === 'youtube') return getYoutubeChannelColor(label);
    if (kind === 'notice') return typeof getNoticeTypeColor === 'function' ? getNoticeTypeColor(label) : '#64748b';
    return getSetlistTypeColor(label);
  }

  function renderQuickTagPills() {
    const wrap = el('editQuickTagPills');
    const inp = el('editFieldTags');
    if (!wrap || !inp) return;

    const cands = getQuickTagCandidates(currentModalKind);
    const curVal = inp.value.trim();
    const curList = currentModalKind === 'stream' ? splitMultiValues(curVal) : [curVal];

    wrap.innerHTML = cands.map(tag => {
      const active = curList.includes(tag);
      const col = getTagPillColor(currentModalKind, tag);
      const fg = typeof getContrastBadgeFgColor === 'function' ? getContrastBadgeFgColor(col) : '#ffffff';
      const idleTxt = typeof getReadableTagTextColor === 'function' ? getReadableTagTextColor(col) : col;
      const style = active
        ? `background-color:${col}; color:${fg}; border:1px solid ${col};`
        : `background-color:${col}15; color:${idleTxt}; border:1px solid ${col}44;`;
      const safeJs = escapeJsAttr(tag);
      return `<button type="button" onclick="onEditQuickTagClick('${safeJs}')" class="rounded-full font-bold transition cursor-pointer hover:opacity-85" style="${style}">${escapeHtml(tag)}</button>`;
    }).join('');
  }

  window.onEditQuickTagClick = function (tag) {
    const inp = el('editFieldTags');
    if (!inp) return;
    if (currentModalKind === 'stream') {
      const list = splitMultiValues(inp.value);
      const idx = list.indexOf(tag);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(tag);
      inp.value = list.join(', ');
    } else {
      inp.value = tag;
      if (currentModalKind === 'event' && !isEventChannelManual) {
        setEditEventChannel(classifyEventChannel(el('editFieldTitle')?.value || '', tag), false);
      }
    }
    renderQuickTagPills();
  };

  const RECORD_MEMO_QUICK_PRESETS = ['記念・達成', '開始・開設', '誕生日・周年', 'グッズ・企画', 'お知らせ'];

  function renderRecordMemoQuickPills() {
    const wrap = el('editRecordMemoQuickPills');
    const inp = el('editFieldNote');
    if (!wrap || !inp) return;
    if (currentModalKind !== 'record') {
      wrap.classList.add('hidden');
      wrap.innerHTML = '';
      return;
    }
    wrap.classList.remove('hidden');
    const curVal = inp.value.trim();
    const dark = typeof isDarkMode === 'function' && isDarkMode();
    const activeBg = dark ? '#facc15' : '#ca8a04';
    const activeFg = dark ? '#1e1b2e' : '#ffffff';
    const idleStyle = dark
      ? 'background-color:rgba(250,204,21,0.12); color:#fef08a; border:1px solid rgba(250,204,21,0.38);'
      : 'background-color:#fefce8; color:#854d0e; border:1px solid #fde047;';

    wrap.innerHTML = RECORD_MEMO_QUICK_PRESETS.map(word => {
      const isHit = curVal === word || curVal.startsWith(`${word} · `) || curVal.endsWith(` · ${word}`) || curVal.includes(` · ${word} · `);
      const style = isHit
        ? `background-color:${activeBg}; color:${activeFg}; border:1px solid ${activeBg};`
        : idleStyle;
      return `<button type="button" onclick="onRecordMemoQuickPillClick('${escapeJsAttr(word)}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer hover:opacity-85" style="${style}">${escapeHtml(word)}</button>`;
    }).join('');
  }

  window.onRecordMemoQuickPillClick = function (word) {
    const inp = el('editFieldNote');
    if (!inp) return;
    const parts = inp.value.split(/\s*·\s*/).map(s => s.trim()).filter(Boolean);
    const idx = parts.indexOf(word);
    if (idx >= 0) {
      parts.splice(idx, 1);
    } else {
      parts.unshift(word);
    }
    inp.value = parts.join(' · ');
    renderRecordMemoQuickPills();
  };

  window.onEditNoteManualInput = function () {
    if (currentModalKind === 'record') {
      renderRecordMemoQuickPills();
    }
  };

  window.updateEditStreamSeriesAutoHint = function () {
    const hintEl = el('editStreamSeriesAutoHint');
    if (!hintEl) return;
    if (currentModalKind !== 'stream') {
      hintEl.textContent = '';
      return;
    }
    const excl = !!el('editFieldStreamSeriesExcl')?.checked;
    const manualVal = cleanSingleLineField(el('editFieldStreamSeries')?.value || '');
    if (excl) {
      hintEl.textContent = '現在：それ以外（シリーズ対象外）';
      return;
    }
    if (manualVal) {
      const catVal = el('editFieldStreamSeriesCat')?.value || '';
      const catTxt = catVal === 'game' ? 'ゲーム' : (catVal === 'project' ? '企画' : '自動区分');
      hintEl.textContent = `手動指定：${manualVal}（${catTxt}）`;
      return;
    }
    if (typeof inferAutoStreamSeriesCandidate === 'function') {
      const fakeStream = {
        title: el('editFieldTitle')?.value || '',
        tags: splitMultiValues(el('editFieldTags')?.value || '')
      };
      const freq = typeof buildGlobalStreamSeriesAutoFreqMap === 'function' ? buildGlobalStreamSeriesAutoFreqMap() : null;
      const resolved = typeof resolveEffectiveStreamSeriesInfo === 'function'
        ? resolveEffectiveStreamSeriesInfo(fakeStream, freq)
        : inferAutoStreamSeriesCandidate(fakeStream);
      if (resolved && resolved.name) {
        hintEl.textContent = `自動判定：${resolved.name}（${resolved.category === 'game' ? 'ゲーム' : '企画'}）`;
      } else {
        hintEl.textContent = '自動判定：それ以外';
      }
    }
  };

  window.onEditTagsManualInput = function () {
    if (currentModalKind === 'event' && !isEventChannelManual) {
      setEditEventChannel(classifyEventChannel(el('editFieldTitle')?.value || '', el('editFieldTags')?.value || ''), false);
    }
    renderQuickTagPills();
    if (currentModalKind === 'stream') updateEditStreamSeriesAutoHint();
  };

  window.onEditTitleInput = function () {
    if (currentModalKind === 'event' && !isEventChannelManual) {
      setEditEventChannel(classifyEventChannel(el('editFieldTitle')?.value || '', el('editFieldTags')?.value || ''), false);
    }
    if (currentModalKind === 'stream') {
      updateEditStreamSeriesAutoHint();
    }
    if ((currentModalKind === 'full' || currentModalKind === 'short') && modalMode === 'create') {
      const origInp = el('editFieldOrigUrl');
      if (origInp && !origInp.value.trim() && typeof getSongOrigUrl === 'function') {
        const existingOrig = getSongOrigUrl(el('editFieldTitle')?.value || '');
        if (existingOrig) origInp.value = existingOrig;
      }
    }
  };

  window.setEditYoutubeKind = function (kOrCat, manual = false) {
    const prevCat = currentEditYoutubeCategory;
    const normCat = normalizeYoutubeMajorCategory(kOrCat);
    if (normCat === 'Short') {
      currentEditYoutubeKind = 'Short';
      currentEditYoutubeCategory = 'Short';
    } else if (normCat === 'Teaser' || /^teaser$/i.test(String(kOrCat || ''))) {
      currentEditYoutubeKind = 'Teaser';
      currentEditYoutubeCategory = 'Teaser';
    } else if (normCat) {
      currentEditYoutubeKind = '動画';
      currentEditYoutubeCategory = normCat;
    } else {
      currentEditYoutubeKind = '動画';
      currentEditYoutubeCategory = '';
    }
    if (manual) {
      isYoutubeCategoryManual = true;
      const flagInp = el('editFieldFlag');
      if (flagInp) {
        if (isYoutubeMusicTabCategory(currentEditYoutubeCategory)) {
          flagInp.checked = true;
        } else if (isYoutubeMusicTabCategory(prevCat)) {
          flagInp.checked = false;
        }
      }
    }
    const selKey = currentEditYoutubeCategory || '動画';
    const btnMap = {
      '動画': 'editYtKindBtn-video',
      '実写動画': 'editYtKindBtn-liveaction',
      'Teaser': 'editYtKindBtn-teaser',
      'Short': 'editYtKindBtn-short',
      'ライブ映像': 'editYtKindBtn-livemovie',
      '配信': 'editYtKindBtn-stream',
      'オリジナル': 'editYtKindBtn-orig',
      '歌ってみた': 'editYtKindBtn-cover'
    };
    Object.entries(btnMap).forEach(([key, btnId]) => {
      const b = el(btnId);
      if (b) b.className = key === selKey ? 'seg-btn-on' : 'seg-btn-off';
    });
  };

  window.setEditEventChannel = function (ch, manual = false) {
    currentEditEventChannel = ch === 'オンライン' ? 'オンライン' : 'リアル';
    if (manual) isEventChannelManual = true;
    if (el('editChBtn-real')) el('editChBtn-real').className = currentEditEventChannel === 'リアル' ? 'seg-btn-on' : 'seg-btn-off';
    if (el('editChBtn-online')) el('editChBtn-online').className = currentEditEventChannel === 'オンライン' ? 'seg-btn-on' : 'seg-btn-off';
  };

  function renderPlatformPills() {
    const wrap = el('editPlatformPills');
    const inp = el('editFieldPlatform');
    if (!wrap || !inp) return;
    const cands = currentModalKind === 'short' ? ['YouTube', 'TikTok', 'Instagram', 'X'] : ['YouTube', 'ニコニコ', 'X'];
    const cur = splitMultiValues(inp.value);
    wrap.innerHTML = cands.map(p => {
      const active = cur.some(x => x.toLowerCase() === p.toLowerCase());
      const cls = active
        ? 'rounded-md bg-purple-700 text-white font-bold cursor-pointer'
        : 'rounded-md bg-purple-50 text-purple-800 border border-purple-200 font-bold cursor-pointer hover:bg-purple-100';
      return `<button type="button" onclick="onEditPlatformPillClick('${escapeJsAttr(p)}')" class="${cls}">${p}</button>`;
    }).join('');
  }

  function syncShortXOnlyFlag() {
    if (currentModalKind !== 'short' || modalMode !== 'create' || isShortExcludeManual) return;
    const plats = splitMultiValues(el('editFieldPlatform')?.value || '').map(p => p.toLowerCase());
    const isXOnly = plats.length > 0 && plats.every(p => p === 'x' || p === 'twitter' || p === 'x(twitter)');
    if (el('editFieldFlag')) el('editFieldFlag').checked = isXOnly;
  }

  window.onEditPlatformPillClick = function (plat) {
    const inp = el('editFieldPlatform');
    if (!inp) return;
    const list = splitMultiValues(inp.value);
    const idx = list.findIndex(x => x.toLowerCase() === plat.toLowerCase());
    if (idx >= 0) list.splice(idx, 1);
    else list.push(plat);
    inp.value = list.join(', ');
    renderPlatformPills();
    syncShortXOnlyFlag();
  };

  window.onEditPlatformManualInput = function () {
    renderPlatformPills();
    syncShortXOnlyFlag();
  };

  let _xThumbFetchSeq = 0;

  function parseXPostUrlParts(rawUrl) {
    const m = String(rawUrl || '').trim().match(/(?:x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com|fixupx\.com|fixvx\.com)\/(?:([^/\s?#]+)\/status|i\/status|i\/web\/status)\/(\d+)/i);
    if (!m) return null;
    const rawUser = String(m[1] || '').trim();
    const user = /^(?:|i|web|intent|share)$/i.test(rawUser) ? '' : rawUser;
    return { user, id: m[2] };
  }

  function isValidXThumbMediaUrl(u) {
    const s = String(u || '').trim();
    if (!/^https?:\/\//i.test(s)) return false;
    if (/video\.twimg\.com|\/profile_images\/|\/profile_banners\/|\/default_profile_images\/|\/emoji\//i.test(s)) return false;
    const pathOnly = s.split('?')[0].toLowerCase();
    if (/\.(?:mp4|m3u8|webm|mov|mp3|m4a)$/.test(pathOnly)) return false;
    return true;
  }

  function formatUtcMsToJstParts(tsMs) {
    if (!Number.isFinite(tsMs) || tsMs < 1262304000000 || tsMs > 4102444800000) return null;
    const jst = new Date(tsMs + 9 * 3600 * 1000);
    const y = jst.getUTCFullYear();
    const m = String(jst.getUTCMonth() + 1).padStart(2, '0');
    const d = String(jst.getUTCDate()).padStart(2, '0');
    const hh = String(jst.getUTCHours()).padStart(2, '0');
    const mm = String(jst.getUTCMinutes()).padStart(2, '0');
    return { slashDate: `${y}/${m}/${d}`, isoDate: `${y}-${m}-${d}`, time: `${hh}:${mm}` };
  }

  function parseAnyApiTweetTimestampToJst(rawVal) {
    if (rawVal === null || rawVal === undefined || rawVal === '') return null;
    if (typeof rawVal === 'number' || /^\d{10,13}$/.test(String(rawVal).trim())) {
      let num = Number(rawVal);
      if (num < 1e12) num *= 1000;
      return formatUtcMsToJstParts(num);
    }
    const parsedMs = Date.parse(String(rawVal).trim());
    return Number.isFinite(parsedMs) ? formatUtcMsToJstParts(parsedMs) : null;
  }

  function maybeAutoFillModalXPostDateTime(jstParts, allowRefineAutoFilled = false) {
    if (!jstParts || !jstParts.time) return;
    const timeInp = el('editFieldTime');
    if (timeInp) {
      const curT = String(timeInp.value || '').trim();
      if (!curT || (allowRefineAutoFilled && timeInp.dataset.autoFilledFromX === '1')) {
        setEditTimeFieldValue('editFieldTime', jstParts.time);
        timeInp.dataset.autoFilledFromX = '1';
      }
    }
    if (modalMode === 'create') {
      const dateInp = el('editFieldDate');
      if (dateInp) {
        const curD = String(dateInp.value || '').trim().replace(/-/g, '/');
        const defD = String(getDefaultDateStr() || '').trim().replace(/-/g, '/');
        if (!curD || curD === defD || (allowRefineAutoFilled && dateInp.dataset.autoFilledFromX === '1')) {
          setEditDateFieldValue('editFieldDate', jstParts.slashDate);
          dateInp.dataset.autoFilledFromX = '1';
        }
      }
    }
  }

  async function tryAutoFetchXPostThumbIntoModal(xParts, expectedRawUrl, reqSeq) {
    const tweetId = xParts.id;
    const userSeg = xParts.user || 'i';
    const vxUserSeg = xParts.user || 'Twitter';
    const syndToken = ((Number(tweetId) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '') || 'x';
    const firstValid = (arr) => (arr || []).map(x => String(x || '').trim()).find(isValidXThumbMediaUrl) || '';

    // まず Snowflake Post ID から即座に投稿時刻（JST）を自動補完
    if (typeof decodeXSnowflakePostJst === 'function') {
      const sfParts = decodeXSnowflakePostJst(expectedRawUrl);
      if (sfParts) maybeAutoFillModalXPostDateTime(sfParts, false);
    }

    const endpoints = [
      {
        url: `https://api.fxtwitter.com/${encodeURIComponent(userSeg)}/status/${tweetId}`,
        pick: (d) => {
          const tw = d && d.tweet;
          const media = tw && tw.media;
          const cands = [];
          if (media) {
            (media.videos || []).forEach(v => { if (v) cands.push(v.thumbnail_url, v.poster); });
            (media.all || []).forEach(m => { if (m) cands.push(m.thumbnail_url, m.poster, m.url); });
            (media.photos || []).forEach(p => { if (p) cands.push(p.url); });
          }
          const dt = tw ? (parseAnyApiTweetTimestampToJst(tw.created_timestamp) || parseAnyApiTweetTimestampToJst(tw.created_at)) : null;
          return { thumb: firstValid(cands), dt };
        }
      },
      {
        url: `https://api.vxtwitter.com/${encodeURIComponent(vxUserSeg)}/status/${tweetId}`,
        pick: (d) => {
          if (!d) return { thumb: '', dt: null };
          const cands = [];
          (d.media_extended || []).forEach(m => { if (m) cands.push(m.thumbnail_url, m.image, m.url); });
          (d.mediaURLs || []).forEach(u => cands.push(u));
          const dt = parseAnyApiTweetTimestampToJst(d.date_epoch) || parseAnyApiTweetTimestampToJst(d.date);
          return { thumb: firstValid(cands), dt };
        }
      },
      {
        url: `https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&lang=ja&token=${syndToken}`,
        pick: (d) => {
          if (!d) return { thumb: '', dt: null };
          const cands = [];
          (d.mediaDetails || []).forEach(m => { if (m) cands.push(m.media_url_https, m.media_url); });
          if (d.video && d.video.poster) cands.push(d.video.poster);
          (d.photos || []).forEach(p => { if (p) cands.push(p.url); });
          const dt = parseAnyApiTweetTimestampToJst(d.created_at);
          return { thumb: firstValid(cands), dt };
        }
      }
    ];

    let mediaThumbUrl = '';
    for (const ep of endpoints) {
      try {
        const res = await fetch(ep.url, { mode: 'cors', credentials: 'omit' });
        if (!res.ok) continue;
        const data = await res.json();
        const picked = ep.pick(data) || { thumb: '', dt: null };
        if (reqSeq === _xThumbFetchSeq && (el('editFieldUrl')?.value || '').trim() === expectedRawUrl && picked.dt) {
          maybeAutoFillModalXPostDateTime(picked.dt, true);
        }
        if (picked.thumb) {
          mediaThumbUrl = String(picked.thumb).trim();
          break;
        }
      } catch (e) {}
    }

    if (reqSeq !== _xThumbFetchSeq || currentEditThumbValue) return;
    if ((el('editFieldUrl')?.value || '').trim() !== expectedRawUrl) return;

    if (!mediaThumbUrl) {
      updateEditThumbPreviewUI('', 'XのURLから直接取得できませんでした。「XのShortサムネを自動取得.bat」を実行するか、Ctrl+V で画像を貼り付けできます。');
      return;
    }

    try {
      const imgRes = await fetch(mediaThumbUrl, { mode: 'cors', credentials: 'omit' });
      if (!imgRes.ok) throw new Error('img fetch failed');
      const blob = await imgRes.blob();
      if (reqSeq !== _xThumbFetchSeq || currentEditThumbValue) return;
      if ((el('editFieldUrl')?.value || '').trim() !== expectedRawUrl) return;
      if (blob && blob.size > 0 && typeof processEditThumbBlob === 'function') {
        processEditThumbBlob(blob, 'X投稿サムネ');
        return;
      }
    } catch (e) {}

    updateEditThumbPreviewUI('', 'X画像の読込がブラウザに制限されました。「XのShortサムネを自動取得.bat」を実行するか、Ctrl+V で画像を貼り付けできます。');
  }

  window.refreshVideoUrlAutoPreview = function () {
    if (currentModalKind !== 'full' && currentModalKind !== 'short' && currentModalKind !== 'youtube') return;
    if (currentEditThumbValue) return;
    const rawUrl = (el('editFieldUrl')?.value || '').trim();
    const box = el('editThumbPreviewBox');
    const infoEl = el('editThumbInfoText');
    if (!box) return;
    const info = typeof getVideoThumbnailInfo === 'function' ? getVideoThumbnailInfo(rawUrl, '') : { thumbUrl: '' };
    if (info && info.thumbUrl) {
      _xThumbFetchSeq += 1;
      box.classList.remove('hidden');
      box.innerHTML = `
        <img src="${escapeHtml(info.thumbUrl)}" alt="auto preview" referrerpolicy="no-referrer" class="w-full h-full object-cover select-none" />
        <span class="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-bold">URLから自動取得</span>
      `;
      if (infoEl) infoEl.textContent = '動画URLからサムネイルを自動取得します（独自画像にする場合のみ Ctrl+V で貼付）。';
      return;
    }

    const xParts = parseXPostUrlParts(rawUrl);
    if (xParts && xParts.id) {
      const seq = ++_xThumbFetchSeq;
      updateEditThumbPreviewUI('', 'X（旧Twitter）の投稿URLからサムネイルを自動取得しています...');
      tryAutoFetchXPostThumbIntoModal(xParts, rawUrl, seq);
      return;
    }

    _xThumbFetchSeq += 1;
    updateEditThumbPreviewUI('', 'YouTube / ニコニコ / X はURL入力で自動取得を試みます（一括取得は「XのShortサムネを自動取得.bat」、手動は Ctrl+V 貼付）。');
  };

  window.clearEditVideoTime = function () {
    setEditTimeFieldValue('editFieldTime', '');
  };

  window.onEditVideoUrlInput = function () {
    const rawUrl = (el('editFieldUrl')?.value || '').trim();
    if (currentModalKind === 'youtube') {
      const uLow = rawUrl.toLowerCase();
      if (!isYoutubeCategoryManual) {
        if (uLow.includes('/shorts/')) setEditYoutubeKind('Short', false);
        else if (uLow.includes('/live/')) setEditYoutubeKind('配信', false);
      }
    }
    if ((currentModalKind === 'full' || currentModalKind === 'short' || currentModalKind === 'youtube') && typeof decodeXSnowflakePostJst === 'function') {
      const sfParts = decodeXSnowflakePostJst(rawUrl);
      if (sfParts) maybeAutoFillModalXPostDateTime(sfParts, false);
    }
    refreshVideoUrlAutoPreview();
  };

  window.onModalPreloadFiles = async function (input) {
    if (!input || !input.files || !input.files.length) return;
    await handleFilesSelected(input.files);
    setHidden('editSampleWarnBanner', !appData.isSample);
    populateDatalists();
    renderQuickTagPills();
  };

  // -----------------------------------------------------------------------
  // 6. フォームレイアウト切替（新規登録 / 個別編集）
  // -----------------------------------------------------------------------
  function configureModalFieldsForKind(kind) {
    currentModalKind = kind;
    updateRootModeTabButtons();
    setHidden('editFinderView', true);
    setHidden('editFormView', false);

    ['stream', 'full', 'short', 'event', 'setlist', 'release', 'youtube', 'record', 'notice'].forEach(k => {
      const b = el(`createKindTab-${k}`);
      if (b) b.className = k === kind ? 'seg-btn-on' : 'seg-btn-off';
    });

    const isCreate = modalMode === 'create';
    setHidden('createKindTabsWrap', !isCreate);
    setHidden('editBackToFinderBar', isCreate || !editOpenedFromFinder);
    setHidden('editDeleteBtn', isCreate);
    setHidden('editContinueBtn', !isCreate);
    setHidden('editBackSaveBtn', isCreate || !editOpenedFromFinder);
    setHidden('editSampleWarnBanner', !appData.isSample);

    el('editSaveOnlyBtn').textContent = '反映のみ';
    el('editSaveExportBtn').textContent = 'JSON出力';

    const showTimeCol = kind === 'stream' || kind === 'full' || kind === 'short' || kind === 'youtube' || kind === 'record' || kind === 'notice';
    setHidden('editTimeCol', !showTimeCol);
    setHidden('editDurationCol', kind !== 'stream');
    setHidden('editClearTimeBtn', !(kind === 'full' || kind === 'short' || kind === 'youtube' || kind === 'record' || kind === 'notice'));
    if (el('editFieldTimeLabel')) {
      el('editFieldTimeLabel').textContent = kind === 'stream' ? '開始時刻' : ((kind === 'record' || kind === 'notice') ? '開始時刻（任意）' : '投稿時刻（任意）');
    }
    el('editTimeCol').className = kind === 'stream' ? 'sm:col-span-3' : (showTimeCol ? 'sm:col-span-4' : 'sm:col-span-3 hidden');
    el('editDateCol').className = kind === 'stream' ? 'sm:col-span-5' : 'sm:col-span-6';
    el('editFieldDateLabel').textContent =
      kind === 'stream' ? '配信日' : (kind === 'event' ? '開催日' : (kind === 'release' ? 'リリース日' : (kind === 'notice' ? '開始日 / 日付' : ((kind === 'setlist' || kind === 'record') ? '日付' : '投稿日'))));

    const isSlSessionBuilder = kind === 'setlist' && (isCreate || !!editingSetlistSession);
    const useTrackBuilder = isSlSessionBuilder || kind === 'release';
    setHidden('editStreamTitleWrap', kind !== 'setlist');
    setHidden('editBulkSongsWrap', !useTrackBuilder);
    setHidden('editSingleTitleWrap', isSlSessionBuilder);

    const builderHeading = el('slBuilderListHeading');
    if (builderHeading) {
      builderHeading.textContent = kind === 'release' ? '収録曲' : '歌唱曲リスト';
    }
    setHidden('slBuilderCopyTitleBtn', kind !== 'release');
    setHidden('slBuilderToggleAllCommentsBtn', kind !== 'release');

    const titleLabels = {
      stream:  ['配信タイトル', '例：【雑談】夜まったり雑談枠'],
      full:    ['曲名 / タイトル', '例：少女レイ'],
      short:   ['タイトル', '例：少女レイ #Shorts'],
      event:   ['イベント名', '例：雪見 ワンマンライブ 2026'],
      setlist: ['曲名', '例：少女レイ'],
      release: ['リリース名 / タイトル', '例：1st Full Album「シエレトワール」 / 少女レイ'],
      youtube: ['動画タイトル', '例：【雪見サブ】動画タイトル / ゲスト出演企画名'],
      record:  ['Record名 / 記録内容', '例：チャンネル登録9万人 / サブチャンネル開始 / 誕生日'],
      notice:  ['内容 / タイトル', '例：ツイキャスメンテナンス / 配信休止期間 / お知らせ']
    };
    el('editFieldTitleLabel').textContent = titleLabels[kind][0];
    el('editFieldTitle').placeholder = titleLabels[kind][1];

    const tagLabels = {
      stream:  '種別タグ（複数選択可・カンマ区切り）',
      full:    '種別（Solo / Collab / Original / Live action）',
      short:   '分類（Shortのみ / Full関連）',
      event:   '種別（ライブ / リリイベ / ファンミ / 特典会 等）',
      setlist: '種別（歌枠 / カラオケ / LIVE (solo) / LIVE (Comp) / LIVE (Guest)）',
      release: 'リリース種別（Album / Mini Album / EP / Single / Compilation 等）',
      youtube: 'チャンネル名（雪見サブ / モノパレ / モノパレサブ または出演先チャンネル名を自由入力）',
      record:  '分類（Record / 記念・達成 / 開始・開設 / 誕生日・周年 / グッズ・企画 等）',
      notice:  '区分バッジ（メンテ / お知らせ / 休止 / 予定 / 障害 / 備考 等・自由入力可）'
    };
    setHidden('editTagSectionWrap', kind === 'record');
    setHidden('editYoutubeKindWrap', kind !== 'youtube');
    if (tagLabels[kind]) el('editFieldTagLabel').textContent = tagLabels[kind];

    const showCollabWrap = kind === 'stream' || kind === 'setlist' || kind === 'short' || kind === 'event' || kind === 'youtube';
    setHidden('editCollabPartnerWrap', !showCollabWrap);
    if (showCollabWrap) {
      const colLbl = el('editFieldCollabLabel');
      if (colLbl) {
        colLbl.textContent = isSlSessionBuilder
          ? 'コラボ（枠全体で共通の場合に入力・曲ごとの個別入力も可）'
          : (kind === 'event' ? 'コラボ・共演（複数人はカンマ区切り・ソロ時は空欄）' : 'コラボ（複数人はカンマ区切り・ソロ時は空欄）');
      }
      setHidden('editApplyCollabAllBtn', !isSlSessionBuilder);
    }
    setHidden('editSingleOneChorusWrap', !(kind === 'setlist' && !isSlSessionBuilder));

    setHidden('editChannelWrap', kind !== 'event');
    setHidden('editVideoFieldsWrap', !(kind === 'stream' || kind === 'full' || kind === 'short' || kind === 'youtube'));
    setHidden('editMusicPlatformGrid', !(kind === 'full' || kind === 'short'));
    setHidden('editOrigUrlWrap', !(kind === 'full' || kind === 'short'));
    if (el('editFieldUrlLabel')) {
      el('editFieldUrlLabel').textContent = kind === 'stream'
        ? '配信・アーカイブURL（任意・「ツイキャスURLを取得.bat」で過去枠も一括自動反映可）'
        : '動画URL（YouTube / ニコニコはサムネ自動取得・未入力の投稿時刻はbat実行時に自動追加）';
    }
    if (el('editFieldUrl')) {
      el('editFieldUrl').placeholder = kind === 'stream'
        ? 'https://twitcasting.tv/yukimin_2525/movie/... / https://www.youtube.com/watch?v=...'
        : 'https://www.youtube.com/watch?v=... / https://www.nicovideo.jp/watch/sm...';
    }
    setHidden('editFullCreditsWrap', kind !== 'full');
    setHidden('editReleaseFieldsWrap', kind !== 'release');
    setHidden('editRecordFieldsWrap', !(kind === 'record' || kind === 'notice'));
    setHidden('editNoteWrap', false);
    const noteLabelEl = el('editFieldNoteLabel');
    const noteInpEl = el('editFieldNote');
    if (noteLabelEl) {
      noteLabelEl.textContent = kind === 'release' ? 'メモ・仕様（任意）' : ((kind === 'record' || kind === 'notice') ? 'Memo（任意・詳細モーダルに表示）' : 'メモ（任意）');
    }
    if (noteInpEl) {
      const notePlaceholders = {
        stream:  '例：記念枠・企画内容・振り返りメモなど',
        full:    '例：周年オリジナル曲・制作メモ・特記事項など',
        short:   '例：切り抜き元・ダンス・投稿メモなど',
        event:   '例：会場名・昼夜2部制・出演メモなど',
        setlist: '例：アカペラ・キー変更・枠メモなど',
        release: '例：初回限定盤 / 全8曲 / BOOTH通販・各種サブスク配信',
        youtube: '例：ゲスト出演企画・コラボメモ・特記事項など',
        record:  '例：新企画スタート・達成記録の詳細・特記事項など',
        notice:  '例：メンテナンス時間帯の影響・代替配信場所・補足メモなど'
      };
      noteInpEl.placeholder = notePlaceholders[kind] || 'メモを入力（任意）';
    }
    setHidden('editFieldFlagWrap', kind === 'event');
    setHidden('editStreamSeriesWrap', kind !== 'stream');
    setHidden('editStreamLinkWrap', kind !== 'stream');
    if (kind === 'stream') {
      renderEditStreamLinkSection();
      updateEditStreamSeriesAutoHint();
    }
    setHidden('editFieldThumbWrap', kind === 'setlist');

    // Release 選択時はジャケット画像プレビュー枠を 1:1 正方形（aspect-square）に切り替える
    const thumbBox = el('editThumbPreviewBox');
    const thumbLbl = el('editThumbLabel');
    const thumbInfo = el('editThumbInfoText');
    if (thumbBox) {
      const wasHidden = thumbBox.classList.contains('hidden');
      if (kind === 'release') {
        thumbBox.className = (wasHidden ? 'hidden ' : '') + 'relative w-44 sm:w-52 mx-auto aspect-square rounded-none bg-slate-100 overflow-hidden flex items-center justify-center select-none';
      } else {
        thumbBox.className = (wasHidden ? 'hidden ' : '') + 'relative w-full aspect-video rounded-none bg-slate-100 overflow-hidden flex items-center justify-center select-none';
      }
    }
    if (thumbLbl) {
      thumbLbl.textContent = kind === 'release' ? 'ジャケット画像（正方形 1:1）' : 'サムネイル画像';
    }
    if (thumbInfo && !currentEditThumbValue) {
      thumbInfo.textContent = kind === 'release'
        ? 'この画面で Ctrl+V を押すと正方形ジャケット画像を貼り付けできます（非正方形画像もドラッグで位置調整可・高画質WebP保存）。'
        : 'この画面で Ctrl+V を押すとクリップボードの画像を貼り付けできます（高画質WebP・最大幅1280pxで保存）。';
    }

    const flagLabels = {
      stream:  '配信回数カウントから除外する（接続エラー等）',
      full:    '本数カウントから除外する（XFD・ドキュメンタリー等）',
      short:   '本数カウントから除外する（Xのみ投稿等）',
      setlist: '歌唱回数カウントから除外する',
      release: 'リリース作品数カウントから除外する（特典盤・再販等）',
      youtube: '一覧・カレンダー表示から除外する（他メンバー単独動画等）',
      record:  'グレー表示にする（除外・参考記録）',
      notice:  'グレー・斜線表示にする（無効化・終了済）'
    };
    if (flagLabels[kind]) el('editFieldFlagLabel').textContent = flagLabels[kind];

    renderQuickTagPills();
    renderRecordMemoQuickPills();
    renderCollabQuickPills();
    if (kind === 'full' || kind === 'short') renderPlatformPills();
  }

  function updateSessionBadgeUI() {
    const badge = el('createSessionBadge');
    if (!badge) return;
    if (modalMode === 'create' && createSessionAddedCount > 0) {
      badge.textContent = `今回 ${createSessionAddedCount}件追加済`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  // -----------------------------------------------------------------------
  // 6.5 セットリスト複数曲ビルダー（既存曲サジェスト・表記チェック・曲順手打ち）
  // -----------------------------------------------------------------------
  function normalizeSongMatchKey(str) {
    return String(str || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60))
      .replace(/[\s\u3000・･,，、.．~〜!！?？"'”’\x60´\-ー_()/／\\【】\[\]「」『』]+/g, '');
  }

  function buildRegisteredSongCatalog() {
    const exactCounts = {};
    const videoTitlesSet = new Set();
    const releaseTitlesSet = new Set();
    (appData.setlist || []).forEach(r => {
      if (!r || isSetlistRowExcluded(r)) return;
      const t = String(r.title || '').trim();
      if (!t) return;
      exactCounts[t] = (exactCounts[t] || 0) + 1;
    });
    (appData.fullVideos || []).forEach(v => {
      const t = cleanSingleLineField(v && v.title);
      if (!t) return;
      videoTitlesSet.add(t);
      if (!(t in exactCounts)) exactCounts[t] = 0;
    });
    (appData.shortVideos || []).forEach(v => {
      const t = extractCleanShortSongTitle(v && v.title);
      if (!t) return;
      videoTitlesSet.add(t);
      if (!(t in exactCounts)) exactCounts[t] = 0;
    });
    (appData.releases || []).forEach(rel => {
      getReleaseEffectiveTracks(rel).forEach(tr => {
        const t = cleanSingleLineField(tr && tr.title);
        if (!t) return;
        releaseTitlesSet.add(t);
        if (!(t in exactCounts)) exactCounts[t] = 0;
      });
    });

    const entries = Object.entries(exactCounts).map(([title, count]) => ({
      title,
      count,
      inVideo: videoTitlesSet.has(title),
      inRelease: releaseTitlesSet.has(title),
      normKey: normalizeSongMatchKey(title),
      lower: title.toLowerCase()
    })).sort((a, b) => b.count - a.count || (b.inVideo ? 1 : 0) - (a.inVideo ? 1 : 0) || (b.inRelease ? 1 : 0) - (a.inRelease ? 1 : 0) || a.title.localeCompare(b.title, 'ja'));

    const byNorm = {};
    entries.forEach(e => { if (e.normKey && !byNorm[e.normKey]) byNorm[e.normKey] = e.title; });
    return { exactCounts, videoTitlesSet, releaseTitlesSet, entries, byNorm };
  }

  function parsePastedSetlistLine(rawLine) {
    const s = String(rawLine || '').trim();
    if (!s) return null;
    const m = s.match(/^(?:#)?((?:EN|EC|アンコール)\s*\d*|\d{1,3}(?:\.\d+)?)\s*[.．:：、)\]\s-]+\s*(.+)$/i);
    if (m && m[2] && m[2].trim()) {
      return { order: m[1].trim().normalize('NFKC'), title: m[2].trim() };
    }
    return { order: '', title: s };
  }

  function buildSongMatchStatusHtml(rawVal, fixFnName, rowIdx = null) {
    const val = String(rawVal || '').trim();
    if (!val) return '';
    const cat = buildRegisteredSongCatalog();
    if (val in cat.exactCounts) {
      const cnt = cat.exactCounts[val];
      const zeroLbl = (cat.releaseTitlesSet.has(val) && !cat.videoTitlesSet.has(val)) ? 'Release曲一致' : '動画曲一致';
      return `<span class="text-[10px] font-bold text-purple-600 whitespace-nowrap">${cnt > 0 ? `登録済 (${cnt}回)` : zeroLbl}</span>`;
    }
    const nk = normalizeSongMatchKey(val);
    const canonical = nk && cat.byNorm[nk];
    if (canonical && canonical !== val && !isSongVariantPairIgnored(val, canonical)) {
      const safeCanJs = escapeJsAttr(canonical);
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
      matches = cat.entries.filter(e => e.lower.includes(qLower) || (qNorm && e.normKey.includes(qNorm))).sort((a, b) => {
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

  function highlightSuggestOption(menu) {
    menu.querySelectorAll('.sl-suggest-item').forEach((itemEl, idx) => {
      itemEl.classList.toggle('is-active', idx === activeSuggestIdx);
      if (idx === activeSuggestIdx) itemEl.scrollIntoView({ block: 'nearest' });
    });
  }

  function bindSongSuggestEvents(inputEl, onSelect, isEnabledFn = () => true, onEnterNextRow = null) {
    inputEl.addEventListener('focus', () => { if (isEnabledFn()) openSongSuggestDropdown(inputEl, onSelect); });
    inputEl.addEventListener('input', () => { if (isEnabledFn()) openSongSuggestDropdown(inputEl, onSelect); });
    inputEl.addEventListener('blur', () => { setTimeout(() => { if (activeSuggestInput === inputEl) closeSongSuggestDropdown(); }, 120); });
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

  function isSequentialNumericOrders(rows) {
    if (!rows.length) return false;
    return rows.every((r, i) => String(r.order || '').trim() === String(i + 1));
  }

  function resetSlBuilder(defaultCount = 3) {
    showAllReleaseTrackComments = false;
    slBuilderRows = Array.from({ length: defaultCount }, (_, idx) => ({ _uid: '', order: currentModalKind === 'release' ? String(idx + 1) : '', title: '', composer: '', collab: '', comment: '', showComment: false, isOneChorus: false, isNotSung: false, isCdOnly: false }));
    renderSlBuilderRows();
  }

  window.applySessionCollabToAllSlRows = function () {
    const val = (el('editFieldCollab')?.value || '').trim();
    slBuilderRows.forEach(r => { r.collab = val; });
    renderSlBuilderRows();
    showToast(val ? `全曲のコラボに「${val}」を反映しました` : '全曲のコラボをクリアしました');
  };

  window.fillFirstTrackFromReleaseTitle = function () {
    const raw = cleanSingleLineField(el('editFieldTitle')?.value || '');
    if (!raw) {
      showToast('先にリリース名 / タイトルを入力してください');
      el('editFieldTitle')?.focus();
      return;
    }
    const quoted = raw.match(/「([^」]+)」/);
    const songTitle = quoted ? quoted[1].trim() : raw;
    if (!slBuilderRows.length) {
      slBuilderRows.push({ _uid: '', order: '1', title: songTitle, composer: '', collab: '', comment: '', showComment: false, isOneChorus: false, isNotSung: false, isCdOnly: false });
    } else {
      slBuilderRows[0].title = songTitle;
      if (!String(slBuilderRows[0].order || '').trim()) slBuilderRows[0].order = '1';
    }
    renderSlBuilderRows();
    showToast(`1曲目に「${songTitle}」をセットしました`);
  };

  window.autoNumberSlBuilderRows = function () {
    slBuilderRows.forEach((r, i) => { r.order = String(i + 1); });
    renderSlBuilderRows();
  };

  window.clearSlBuilderOrders = function () {
    slBuilderRows.forEach(r => { r.order = ''; });
    renderSlBuilderRows();
  };

  window.clearAllSlBuilderRows = function () {
    const filledCnt = slBuilderRows.filter(r => String((r && r.title) || '').trim() !== '').length;
    if (filledCnt > 0) {
      if (!window.confirm(`入力中の曲リスト（${filledCnt}曲）をすべて消去しますか？\n※保存ボタンを押すまでは元データは変更されません。`)) {
        return;
      }
    }
    resetSlBuilder(1);
    const firstInp = document.querySelector('#slBuilderRowsWrap input[data-sl-title="0"]');
    if (firstInp) firstInp.focus();
    if (filledCnt > 0) showToast(`曲リスト（${filledCnt}曲）を一括消去しました`);
  };

  window.toggleSlBuilderPastePanel = function (force) {
    const p = el('slBuilderPastePanel');
    if (!p) return;
    const next = typeof force === 'boolean' ? force : p.classList.contains('hidden');
    p.classList.toggle('hidden', !next);
    if (next) el('slBuilderPasteInput')?.focus();
  };

  window.applySlBuilderBulkPaste = function (overwrite = false) {
    const inp = el('slBuilderPasteInput');
    if (!inp) return;
    const parsedLines = String(inp.value || '').split(/[\r\n]+/).map(parsePastedSetlistLine).filter(Boolean);
    if (!parsedLines.length) return;
    const cat = buildRegisteredSongCatalog();
    const mapped = parsedLines.map((item, idx) => {
      let t = item.title;
      if (!(t in cat.exactCounts)) {
        const nk = normalizeSongMatchKey(t);
        if (nk && cat.byNorm[nk]) t = cat.byNorm[nk];
      }
      const ord = item.order || (currentModalKind === 'release' && overwrite ? String(idx + 1) : '');
      return { _uid: '', order: ord, title: t, composer: '', collab: '', comment: '', showComment: false, isOneChorus: false, isNotSung: false, isCdOnly: false };
    });
    if (overwrite) {
      slBuilderRows = mapped;
    } else {
      const existingNonEmpty = slBuilderRows.filter(r => String(r.title || '').trim());
      const hadSeq = existingNonEmpty.length > 0 && isSequentialNumericOrders(existingNonEmpty);
      const anyPastedOrder = mapped.some(r => r.order !== '');
      if (hadSeq && !anyPastedOrder) {
        mapped.forEach((r, i) => { r.order = String(existingNonEmpty.length + i + 1); });
      }
      slBuilderRows = [...existingNonEmpty, ...mapped];
    }
    inp.value = '';
    toggleSlBuilderPastePanel(false);
    renderSlBuilderRows();
  };

  window.addSlBuilderRow = function (focusNew = false) {
    let nextOrd = '';
    if (slBuilderRows.length > 0) {
      const prevOrd = String(slBuilderRows[slBuilderRows.length - 1].order || '').trim();
      if (/^\d+$/.test(prevOrd)) nextOrd = String(parseInt(prevOrd, 10) + 1);
    }
    slBuilderRows.push({ _uid: '', order: nextOrd || (currentModalKind === 'release' ? String(slBuilderRows.length + 1) : ''), title: '', composer: '', collab: '', comment: '', showComment: showAllReleaseTrackComments, isOneChorus: false, isNotSung: false, isCdOnly: false });
    renderSlBuilderRows();
    if (focusNew) {
      const inputs = document.querySelectorAll('#slBuilderRowsWrap input[data-sl-title]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    }
  };

  window.moveSlBuilderRow = function (idx, delta) {
    const target = idx + delta;
    if (target < 0 || target >= slBuilderRows.length) return;
    const wasSeq = isSequentialNumericOrders(slBuilderRows);
    const tmp = slBuilderRows[idx];
    slBuilderRows[idx] = slBuilderRows[target];
    slBuilderRows[target] = tmp;
    if (wasSeq) slBuilderRows.forEach((r, i) => { r.order = String(i + 1); });
    renderSlBuilderRows();
  };

  window.removeSlBuilderRow = function (idx) {
    const wasSeq = isSequentialNumericOrders(slBuilderRows);
    if (slBuilderRows.length <= 1) {
      slBuilderRows[0] = { _uid: '', order: currentModalKind === 'release' ? '1' : '', title: '', composer: '', collab: '', comment: '', showComment: showAllReleaseTrackComments, isOneChorus: false, isNotSung: false, isCdOnly: false };
    } else {
      slBuilderRows.splice(idx, 1);
      if (wasSeq) slBuilderRows.forEach((r, i) => { r.order = String(i + 1); });
    }
    renderSlBuilderRows();
  };

  window.toggleAllReleaseTrackComments = function () {
    showAllReleaseTrackComments = !showAllReleaseTrackComments;
    slBuilderRows.forEach(r => {
      if (r) r.showComment = showAllReleaseTrackComments || !!String(r.comment || '').trim();
    });
    renderSlBuilderRows();
  };

  window.toggleSlBuilderRowComment = function (idx) {
    if (!slBuilderRows[idx]) return;
    const currentlyShown = !!(slBuilderRows[idx].showComment || showAllReleaseTrackComments || String(slBuilderRows[idx].comment || '').trim());
    if (currentlyShown && !String(slBuilderRows[idx].comment || '').trim()) {
      slBuilderRows[idx].showComment = false;
      if (showAllReleaseTrackComments) showAllReleaseTrackComments = false;
    } else {
      slBuilderRows[idx].showComment = !slBuilderRows[idx].showComment;
    }
    renderSlBuilderRows();
    if (slBuilderRows[idx].showComment) {
      const cInp = document.querySelector(`#slBuilderRowsWrap input[data-sl-comment="${idx}"]`);
      if (cInp) cInp.focus();
    }
  };

  window.setSlBuilderRowCdOnly = function (idx, flag) {
    if (!slBuilderRows[idx]) return;
    const isCd = !!flag;
    slBuilderRows[idx].isCdOnly = isCd;
    const wrap = el('slBuilderRowsWrap');
    if (wrap) {
      const btnDig = wrap.querySelector(`button[data-sl-ed-dig="${idx}"]`);
      const btnCd = wrap.querySelector(`button[data-sl-ed-cd="${idx}"]`);
      if (btnDig && btnCd) {
        btnDig.className = `tr-ed-btn ${!isCd ? 'tr-ed-dig-on' : 'tr-ed-off'}`;
        btnCd.className = `tr-ed-btn ${isCd ? 'tr-ed-cd-on' : 'tr-ed-off'}`;
        return;
      }
    }
    renderSlBuilderRows();
  };

  window.applyRowCanonicalSong = function (idx, canonical) {
    if (!slBuilderRows[idx]) return;
    slBuilderRows[idx].title = canonical;
    renderSlBuilderRows();
  };

  function renderSlBuilderRows() {
    const wrap = el('slBuilderRowsWrap');
    if (!wrap) return;
    closeSongSuggestDropdown();

    const isReleaseMode = currentModalKind === 'release';
    const allCmtBtn = el('slBuilderToggleAllCommentsBtn');
    if (allCmtBtn && isReleaseMode) {
      allCmtBtn.textContent = showAllReleaseTrackComments ? '💬 曲コメント欄を閉じる' : '💬 曲コメント欄';
      allCmtBtn.className = showAllReleaseTrackComments
        ? 'px-2 py-0.5 rounded-[3px] border border-purple-700 bg-purple-700 text-[10.5px] font-bold text-white cursor-pointer'
        : 'px-2 py-0.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-800 cursor-pointer';
    }

    wrap.innerHTML = slBuilderRows.map((row, idx) => {
      const hasComment = !!String(row.comment || '').trim();
      const showCommentRow = isReleaseMode && (hasComment || !!row.showComment || showAllReleaseTrackComments);
      return `
      <div class="space-y-1">
        <div class="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
          <input type="text" inputmode="numeric" data-sl-order="${idx}" value="${escapeHtml(String(row.order == null ? '' : row.order))}" placeholder="${isReleaseMode ? 'Tr.' : '曲順'}" class="w-10 sm:w-11 px-1 py-1.5 border border-purple-200 text-center font-mono text-xs focus:outline-none focus:ring-2 focus:ring-purple-400 shrink-0" title="${isReleaseMode ? 'トラック番号（例: 1, 2, Disc2-1）' : '曲順を手打ち入力（空欄で曲順なし・例: 1, 2, EN1）'}" />
          <div class="relative flex-1 min-w-[115px]">
            <input type="text" data-sl-title="${idx}" value="${escapeHtml(row.title)}" placeholder="${idx + 1}曲目のタイトル（候補から選択可）" class="w-full px-2.5 py-1.5 border border-purple-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-400" autocomplete="off" />
          </div>
          <div data-sl-status="${idx}" class="shrink-0">${(!isReleaseMode && row.isNotSung) ? '<span class="text-[10px] font-bold text-amber-600 whitespace-nowrap">集計対象外</span>' : buildSongMatchStatusHtml(row.title, 'applyRowCanonicalSong', idx)}</div>
          ${isReleaseMode
            ? `<div class="relative w-20 sm:w-24 shrink-0"><input type="text" autocomplete="off" data-sl-composer="${idx}" value="${escapeHtml(String(row.composer || ''))}" placeholder="Music(任意)" class="w-full px-2 py-1.5 border border-purple-200 text-[11px] focus:outline-none focus:ring-2 focus:ring-purple-400" title="この曲のMusic担当（任意）" /></div>`
            : ''}
          <div class="relative w-20 sm:w-24 shrink-0"><input type="text" autocomplete="off" data-sl-collab="${idx}" value="${escapeHtml(String(row.collab || ''))}" placeholder="コラボ(複数可)" class="w-full px-2 py-1.5 border border-purple-200 text-[11px] focus:outline-none focus:ring-2 focus:ring-purple-400" title="この曲のコラボ（候補から複数人選択・カンマ区切り可）" /></div>
          ${isReleaseMode
            ? `<div class="tr-ed-wrap shrink-0" title="この曲の収録形態（デジタル配信あり / CD限定）">
                <button type="button" data-sl-ed-dig="${idx}" onclick="setSlBuilderRowCdOnly(${idx}, false)" class="tr-ed-btn ${!row.isCdOnly ? 'tr-ed-dig-on' : 'tr-ed-off'}">デジタル</button>
                <button type="button" data-sl-ed-cd="${idx}" onclick="setSlBuilderRowCdOnly(${idx}, true)" class="tr-ed-btn ${row.isCdOnly ? 'tr-ed-cd-on' : 'tr-ed-off'}">CD限定</button>
              </div>
              <button type="button" data-sl-cmt-btn="${idx}" onclick="toggleSlBuilderRowComment(${idx})" class="px-1.5 py-1 rounded-[3px] border ${hasComment ? 'border-purple-400 bg-purple-100 text-purple-800' : (showCommentRow ? 'border-purple-300 bg-purple-50 text-purple-700' : 'border-slate-200 bg-white text-slate-400 hover:text-purple-700 hover:border-purple-200')} text-[10.5px] font-bold cursor-pointer shrink-0 transition" title="この曲のコメント・メモを入力">${hasComment ? '💬済' : '💬'}</button>`
            : `<label class="inline-flex items-center gap-1 px-1.5 py-1.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50/50 text-[10px] font-bold text-slate-600 cursor-pointer shrink-0 select-none whitespace-nowrap" title="ワンコーラス歌唱の場合はチェック">
                <input type="checkbox" data-sl-onechorus="${idx}" ${row.isOneChorus ? 'checked' : ''} class="rounded border-purple-300 text-purple-600 w-3.5 h-3.5 cursor-pointer" />
                <span>ワンコーラス</span>
              </label>
              <label data-sl-notsung-lbl="${idx}" class="inline-flex items-center gap-1 px-1.5 py-1.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50/50 text-[10px] font-bold text-slate-600 cursor-pointer shrink-0 select-none whitespace-nowrap ${row.isNotSung ? 'sl-notsung-chk-on' : ''}" title="コラボ歌枠などで雪見さんが歌っていない曲（回数や楽曲リストにはカウントせず、セットリスト上にのみ記録を残します）">
                <input type="checkbox" data-sl-notsung="${idx}" ${row.isNotSung ? 'checked' : ''} class="rounded border-amber-400 text-amber-600 w-3.5 h-3.5 cursor-pointer" />
                <span>未歌唱</span>
              </label>`}
          <div class="flex items-center gap-0.5 shrink-0">
            <button type="button" onclick="moveSlBuilderRow(${idx}, -1)" class="w-5 h-6 rounded-[3px] hover:bg-purple-50 text-slate-400 hover:text-purple-700 font-bold text-xs cursor-pointer" title="上へ">↑</button>
            <button type="button" onclick="moveSlBuilderRow(${idx}, 1)" class="w-5 h-6 rounded-[3px] hover:bg-purple-50 text-slate-400 hover:text-purple-700 font-bold text-xs cursor-pointer" title="下へ">↓</button>
            <button type="button" onclick="removeSlBuilderRow(${idx})" class="w-5 h-6 rounded-[3px] hover:bg-rose-50 text-slate-400 hover:text-rose-600 font-bold text-xs cursor-pointer" title="行を削除">×</button>
          </div>
        </div>
        ${showCommentRow
          ? `<div class="pl-11 sm:pl-12 pr-1 flex items-center gap-1.5">
              <span class="text-[10px] font-bold text-purple-500 shrink-0">└ コメント:</span>
              <input type="text" data-sl-comment="${idx}" value="${escapeHtml(String(row.comment || ''))}" placeholder="この曲のコメント・ライナーノーツ・収録メモを入力（任意）..." class="flex-1 min-w-0 px-2.5 py-1 rounded-[3px] border border-purple-200/90 bg-purple-50/30 text-[11px] focus:outline-none focus:ring-2 focus:ring-purple-400" />
            </div>`
          : ''}
      </div>`;
    }).join('');

    wrap.querySelectorAll('input[data-sl-order]').forEach(inp => {
      const idx = Number(inp.getAttribute('data-sl-order'));
      const syncOrder = (updateDom) => {
        const half = typeof toHalfWidthAscii === 'function' ? toHalfWidthAscii(inp.value) : inp.value;
        if (updateDom && inp.value !== half) inp.value = half;
        if (slBuilderRows[idx]) slBuilderRows[idx].order = half.trim();
      };
      inp.addEventListener('input', (ev) => syncOrder(!ev.isComposing));
      inp.addEventListener('compositionend', () => syncOrder(true));
      inp.addEventListener('blur', () => syncOrder(true));
    });
    wrap.querySelectorAll('input[data-sl-collab]').forEach(inp => {
      const idx = Number(inp.getAttribute('data-sl-collab'));
      inp.addEventListener('input', () => { slBuilderRows[idx].collab = inp.value; });
      bindMultiPersonSuggestEvents(inp, getSortedRegisteredCollabEntries, {
        preserveYukimi: false,
        allowDeleteCandidate: true,
        minMenuWidth: 220,
        alignRight: true,
        onValueChange: (val) => { if (slBuilderRows[idx]) slBuilderRows[idx].collab = val; }
      });
    });
    wrap.querySelectorAll('input[data-sl-composer]').forEach(inp => {
      const idx = Number(inp.getAttribute('data-sl-composer'));
      inp.addEventListener('input', () => { slBuilderRows[idx].composer = inp.value; });
      bindMultiPersonSuggestEvents(inp, () => buildPersonCreditCatalog('composer'), {
        preserveYukimi: false,
        allowDeleteCandidate: false,
        minMenuWidth: 200,
        alignRight: true,
        onValueChange: (val) => { if (slBuilderRows[idx]) slBuilderRows[idx].composer = val; }
      });
    });
    wrap.querySelectorAll('input[data-sl-onechorus]').forEach(chk => {
      const idx = Number(chk.getAttribute('data-sl-onechorus'));
      chk.addEventListener('change', () => { slBuilderRows[idx].isOneChorus = !!chk.checked; });
    });
    wrap.querySelectorAll('input[data-sl-notsung]').forEach(chk => {
      const idx = Number(chk.getAttribute('data-sl-notsung'));
      chk.addEventListener('change', () => {
        if (!slBuilderRows[idx]) return;
        slBuilderRows[idx].isNotSung = !!chk.checked;
        const lbl = wrap.querySelector(`label[data-sl-notsung-lbl="${idx}"]`);
        if (lbl) lbl.classList.toggle('sl-notsung-chk-on', !!chk.checked);
        const statusBox = wrap.querySelector(`[data-sl-status="${idx}"]`);
        if (statusBox) {
          statusBox.innerHTML = chk.checked
            ? '<span class="text-[10px] font-bold text-amber-600 whitespace-nowrap">集計対象外</span>'
            : buildSongMatchStatusHtml(slBuilderRows[idx].title, 'applyRowCanonicalSong', idx);
        }
      });
    });
    wrap.querySelectorAll('input[data-sl-comment]').forEach(inp => {
      const idx = Number(inp.getAttribute('data-sl-comment'));
      inp.addEventListener('input', () => {
        if (!slBuilderRows[idx]) return;
        slBuilderRows[idx].comment = inp.value;
        const cBtn = wrap.querySelector(`button[data-sl-cmt-btn="${idx}"]`);
        if (cBtn) {
          const hasC = !!inp.value.trim();
          cBtn.textContent = hasC ? '💬済' : '💬';
          cBtn.className = `px-1.5 py-1 rounded-[3px] border ${hasC ? 'border-purple-400 bg-purple-100 text-purple-800' : 'border-purple-300 bg-purple-50 text-purple-700'} text-[10.5px] font-bold cursor-pointer shrink-0 transition`;
        }
      });
    });

    const titleInputs = wrap.querySelectorAll('input[data-sl-title]');
    titleInputs.forEach((inp, idx) => {
      const statusBox = wrap.querySelector(`[data-sl-status="${idx}"]`);
      inp.addEventListener('input', () => {
        slBuilderRows[idx].title = inp.value;
        if (statusBox) statusBox.innerHTML = (!isReleaseMode && slBuilderRows[idx].isNotSung) ? '<span class="text-[10px] font-bold text-amber-600 whitespace-nowrap">集計対象外</span>' : buildSongMatchStatusHtml(inp.value, 'applyRowCanonicalSong', idx);
      });
      bindSongSuggestEvents(
        inp,
        (selectedTitle) => {
          inp.value = selectedTitle;
          slBuilderRows[idx].title = selectedTitle;
          if (statusBox) statusBox.innerHTML = (!isReleaseMode && slBuilderRows[idx].isNotSung) ? '<span class="text-[10px] font-bold text-amber-600 whitespace-nowrap">集計対象外</span>' : buildSongMatchStatusHtml(selectedTitle, 'applyRowCanonicalSong', idx);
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

  }

  function openEditSetlistSessionObj(sess) {
    if (!sess || !sess.rows || !sess.rows.length) return;

    sess.rows.forEach(r => {
      if (r && !r._uid) r._uid = makeUid('sl');
    });

    const cleanStreamTitle = cleanSingleLineField(sess.streamTitle) || '(無題)';
    const sessNote = sess.rows.map(r => cleanSingleLineField(r && r.note)).find(Boolean) || '';
    editingSetlistSession = {
      origUids: new Set(sess.rows.map(r => r._uid).filter(Boolean)),
      origRowRefs: new Set(sess.rows),
      origKey: sess.key,
      origDateStr: sess.dateStr,
      origStreamTitle: cleanStreamTitle,
      origType: sess.type,
      origNote: sessNote
    };

    const firstRow = sess.rows[0];
    openEditModal('setlist', firstRow._uid, true);
    if (el('editFieldNote')) el('editFieldNote').value = sessNote;

    const badgeEl = el('editingTargetKindBadge');
    if (badgeEl) badgeEl.textContent = `Setlist（${sess.dateStr} · ${sess.rows.length}曲）を編集中`;

    const stTitleInp = el('editFieldStreamTitle');
    if (stTitleInp) stTitleInp.value = cleanStreamTitle;
    const flagChk = el('editFieldFlag');
    if (flagChk) flagChk.checked = sess.rows.every(r => isSetlistRowSessionExcluded(r));

    if (el('editFieldCollab')) el('editFieldCollab').value = '';
    const sortedRows = sortSessionSetlistRows(sess.rows);
    slBuilderRows = sortedRows.map(r => ({
      _uid: r._uid || '',
      order: hasValidTrackOrder(r) ? String(r.trackOrder) : '',
      title: cleanSingleLineField(r.title),
      collab: cleanSingleLineField(r.collab),
      note: cleanSingleLineField(r.note),
      isOneChorus: !!r.isOneChorus,
      isNotSung: !!r.isNotSung
    }));
    renderSlBuilderRows();
  }

  window.openEditSetlistSessionByIdx = function (idx) {
    const sess = finderSetlistSessionsList && finderSetlistSessionsList[idx];
    if (!sess) return;
    openEditSetlistSessionObj(sess);
  };

  // -----------------------------------------------------------------------
  // 7. 新規登録を開く / 個別編集を開く
  // -----------------------------------------------------------------------
  window.openCreateModal = function (defaultKind = null, prefill = {}, keepModalOpen = false) {
    modalMode = 'create';
    editOpenedFromFinder = false;
    currentEditTarget = null;
    editingSetlistSession = null;
    createSessionAddedCount = 0;
    updateSessionBadgeUI();
    populateDatalists();

    const kind = defaultKind || inferDefaultKindFromTab();

    setEditDateFieldValue('editFieldDate', prefill.dateKey || getDefaultDateStr());
    setEditTimeFieldValue('editFieldTime', prefill.time || (kind === 'stream' ? '21:00' : ''));
    el('editDurH').value = '';
    el('editDurM').value = '';
    el('editDurS').value = '';
    el('editFieldTitle').value = '';
    el('editFieldStreamTitle').value = '';
    el('editFieldUrl').value = '';
    if (el('editFieldOrigUrl')) el('editFieldOrigUrl').value = '';
    el('editFieldComposer').value = '';
    el('editFieldPlatform').value = 'YouTube';
    el('editFieldVocal').value = '雪見';
    el('editFieldIllustrator').value = '';
    el('editFieldMovie').value = '';
    el('editFieldMix').value = '';
    if (el('editFieldRelUrl')) el('editFieldRelUrl').value = '';
    if (el('editFieldRelIllustrator')) el('editFieldRelIllustrator').value = '';
    setEditDateFieldValue('editFieldRecEndDate', prefill.endDateKey || '');
    setEditTimeFieldValue('editFieldRecEndTime', prefill.endTime || '');
    if (el('editFieldRecUrl')) el('editFieldRecUrl').value = '';
    if (el('editFieldNote')) el('editFieldNote').value = prefill.note || '';
    if (el('editFieldCollab')) el('editFieldCollab').value = '';
    if (el('editFieldOneChorus')) el('editFieldOneChorus').checked = false;
    if (el('editFieldNotSung')) el('editFieldNotSung').checked = false;
    el('editFieldFlag').checked = false;
    isEventChannelManual = false;
    isShortExcludeManual = false;
    isYoutubeCategoryManual = false;
    isCollabCandidateDeleteMode = false;
    showAllCollabQuickPills = false;
    editingStreamLinkedUids.clear();
    if (el('editStreamLinkSearchInput')) el('editStreamLinkSearchInput').value = '';
    if (el('editFieldStreamSeries')) el('editFieldStreamSeries').value = '';
    if (el('editFieldStreamSeriesCat')) el('editFieldStreamSeriesCat').value = '';
    if (el('editFieldStreamSeriesExcl')) el('editFieldStreamSeriesExcl').checked = false;

    const defaultTags = { stream: '雑談', full: 'Solo', short: 'Shortのみ', event: 'ライブ', setlist: '歌枠', release: 'Album', youtube: getDefaultYoutubeChannelForCreate(), record: 'Record', notice: 'メンテ' };
    el('editFieldTags').value = defaultTags[kind] || '';
    setEditEventChannel('リアル', false);
    setEditYoutubeKind(prefill.category || prefill.kind || '動画', false);

    currentEditThumbValue = '';
    if (el('editThumbFileInput')) el('editThumbFileInput').value = '';
    updateEditThumbPreviewUI('', '');
    updateStreamLiveTitleSuggestions();

    configureModalFieldsForKind(kind);
    resetSlBuilder(kind === 'release' ? 2 : 3);
    if (kind === 'full' || kind === 'short' || kind === 'youtube') refreshVideoUrlAutoPreview();

    if (!keepModalOpen) {
      el('editModal').classList.remove('hidden');
    }
  };

  window.switchCreateModalKind = function (kind) {
    if (modalMode !== 'create') return;
    editingSetlistSession = null;
    const defaultTags = { stream: '雑談', full: 'Solo', short: 'Shortのみ', event: 'ライブ', setlist: '歌枠', release: 'Album', youtube: getDefaultYoutubeChannelForCreate(), record: 'Record', notice: 'メンテ' };
    el('editFieldTags').value = defaultTags[kind] || '';
    el('editFieldFlag').checked = false;
    isEventChannelManual = false;
    isShortExcludeManual = false;
    isYoutubeCategoryManual = false;
    if (kind === 'event') setEditEventChannel('リアル', false);
    if (kind === 'youtube') setEditYoutubeKind('動画', false);
    if ((kind === 'full' || kind === 'short') && !el('editFieldPlatform').value.trim()) {
      el('editFieldPlatform').value = 'YouTube';
    }
    if (kind === 'stream' && !el('editFieldTime').value) {
      setEditTimeFieldValue('editFieldTime', '21:00');
    } else if ((kind === 'full' || kind === 'short' || kind === 'youtube' || kind === 'record' || kind === 'notice') && el('editFieldTime').value === '21:00') {
      setEditTimeFieldValue('editFieldTime', '');
    }
    configureModalFieldsForKind(kind);
    if ((kind === 'setlist' || kind === 'release') && (!slBuilderRows.length || slBuilderRows.every(r => !r.title))) {
      resetSlBuilder(kind === 'release' ? 2 : 3);
    } else if (kind === 'setlist' || kind === 'release') {
      renderSlBuilderRows();
    }
    if (kind === 'full' || kind === 'short' || kind === 'youtube') refreshVideoUrlAutoPreview();
    else updateEditThumbPreviewUI(currentEditThumbValue, '');
  };

  window.openEditModal = function (kind, uid, fromFinder = false) {
    let item = null;
    if (kind === 'stream') item = appData.streams.find(x => x._uid === uid);
    else if (kind === 'full') item = appData.fullVideos.find(x => x._uid === uid);
    else if (kind === 'short') item = appData.shortVideos.find(x => x._uid === uid);
    else if (kind === 'event') item = appData.events.find(x => x._uid === uid);
    else if (kind === 'setlist') item = appData.setlist.find(x => x._uid === uid);
    else if (kind === 'release') item = (appData.releases || []).find(x => x._uid === uid);
    else if (kind === 'youtube') item = (appData.youtubeVideos || []).find(x => x._uid === uid);
    else if (kind === 'record') item = (appData.records || []).find(x => x._uid === uid);
    else if (kind === 'notice') item = (appData.notices || []).find(x => x._uid === uid);
    if (!item) return;

    modalMode = 'edit';
    editOpenedFromFinder = !!fromFinder;
    finderKind = kind;
    currentEditTarget = { kind, uid };
    if (kind !== 'setlist') editingSetlistSession = null;
    createSessionAddedCount = 0;
    updateSessionBadgeUI();
    populateDatalists();

    const meta = KIND_META[kind] || KIND_META.stream;
    const badgeEl = el('editingTargetKindBadge');
    if (badgeEl) badgeEl.textContent = `${meta.label}（${item.dateStr || ''}）を編集中`;

    const y = item.year || new Date().getFullYear();
    const m = String(item.month || 1).padStart(2, '0');
    const d = String(item.day || 1).padStart(2, '0');
    setEditDateFieldValue('editFieldDate', `${y}/${m}/${d}`);

    if (kind === 'stream') {
      const timePart = (item.dateStr && item.dateStr.includes(' '))
        ? item.dateStr.split(' ')[1]
        : `${String(item.hour || 0).padStart(2, '0')}:00`;
      setEditTimeFieldValue('editFieldTime', timePart);
      const sec = getStreamSeconds(item);
      el('editDurH').value = String(Math.floor(sec / 3600));
      el('editDurM').value = String(Math.floor((sec % 3600) / 60));
      el('editDurS').value = String(sec % 60);
    } else if (kind === 'full' || kind === 'short' || kind === 'youtube') {
      setEditTimeFieldValue('editFieldTime', typeof extractVideoTimePart === 'function' ? extractVideoTimePart(item) : '');
    } else if (kind === 'record' || kind === 'notice') {
      setEditTimeFieldValue('editFieldTime', item.time || '');
    }

    el('editFieldTitle').value = item.title || '';
    el('editFieldStreamTitle').value = item.streamTitle || '';
    el('editFieldUrl').value = item.url || '';
    if (el('editFieldOrigUrl')) {
      el('editFieldOrigUrl').value = (item.origUrl || (typeof getSongOrigUrl === 'function' ? getSongOrigUrl(item.title || '') : '')) || '';
    }
    el('editFieldComposer').value = item.composer || '';
    el('editFieldPlatform').value = item.platform || 'YouTube';
    el('editFieldVocal').value = ensureYukimiInVocalStr(item.vocal || item.collab || '雪見');
    el('editFieldIllustrator').value = item.illustrator || '';
    el('editFieldMovie').value = item.movie || '';
    el('editFieldMix').value = item.mix || '';
    if (el('editFieldRelUrl')) el('editFieldRelUrl').value = item.url || '';
    if (el('editFieldRelIllustrator')) el('editFieldRelIllustrator').value = item.illustrator || '';
    setEditDateFieldValue(
      'editFieldRecEndDate',
      (item.endYear && item.endMonth && item.endDay)
        ? `${item.endYear}/${String(item.endMonth).padStart(2, '0')}/${String(item.endDay).padStart(2, '0')}`
        : ''
    );
    setEditTimeFieldValue('editFieldRecEndTime', item.endTime || '');
    if (el('editFieldRecUrl')) el('editFieldRecUrl').value = item.url || '';
    if (el('editFieldNote')) el('editFieldNote').value = item.note || '';
    if (el('editFieldCollab')) el('editFieldCollab').value = item.collab || '';
    if (el('editFieldOneChorus')) el('editFieldOneChorus').checked = !!item.isOneChorus;
    if (el('editFieldNotSung')) el('editFieldNotSung').checked = !!item.isNotSung;
    if (el('editFieldStreamSeries')) el('editFieldStreamSeries').value = (kind === 'stream' && item.series) ? item.series : '';
    if (el('editFieldStreamSeriesCat')) el('editFieldStreamSeriesCat').value = (kind === 'stream' && (item.seriesCat === 'game' || item.seriesCat === 'project')) ? item.seriesCat : '';
    if (el('editFieldStreamSeriesExcl')) el('editFieldStreamSeriesExcl').checked = !!(kind === 'stream' && item.seriesExcluded);

    isEventChannelManual = true;
    isShortExcludeManual = true;
    isYoutubeCategoryManual = !!(item && item.manualCategory);
    isCollabCandidateDeleteMode = false;
    showAllCollabQuickPills = false;

    editingStreamLinkedUids.clear();
    if (el('editStreamLinkSearchInput')) el('editStreamLinkSearchInput').value = '';
    if (kind === 'stream') {
      const linkedGrp = getLinkedStreamGroup(item);
      linkedGrp.forEach(s => {
        if (s && s._uid !== item._uid) editingStreamLinkedUids.add(s._uid);
      });
      el('editFieldTags').value = (item.tags || []).join(', ');
      el('editFieldFlag').checked = !!item.isError;
      currentEditThumbValue = String(item.thumb || '').trim();
      updateEditThumbPreviewUI(currentEditThumbValue, '', item.thumbPos || '50% 50%');
    } else if (kind === 'full') {
      el('editFieldTags').value = item.type || 'Solo';
      el('editFieldFlag').checked = isFullVideoExcluded(item);
      currentEditThumbValue = String(item.thumbUrl || '').trim();
      updateEditThumbPreviewUI(currentEditThumbValue, '', item.thumbPos || '50% 50%');
    } else if (kind === 'short') {
      el('editFieldTags').value = item.category || 'Shortのみ';
      el('editFieldFlag').checked = !!item.isExcluded;
      currentEditThumbValue = String(item.thumbUrl || '').trim();
      updateEditThumbPreviewUI(currentEditThumbValue, '', item.thumbPos || '50% 50%');
    } else if (kind === 'event') {
      el('editFieldTags').value = item.type || 'ライブ';
      setEditEventChannel(item.channel || classifyEventChannel(item.title, item.type), true);
      currentEditThumbValue = String(item.thumb || '').trim();
      updateEditThumbPreviewUI(currentEditThumbValue, '', item.thumbPos || '50% 50%');
    } else if (kind === 'setlist') {
      el('editFieldTags').value = normalizeSetlistType(item.type);
      el('editFieldFlag').checked = isSetlistRowSessionExcluded(item);
      currentEditThumbValue = '';
    } else if (kind === 'release') {
      el('editFieldTags').value = item.type || 'Album';
      el('editFieldFlag').checked = !!item.isExcluded;
      currentEditThumbValue = String(item.thumb || '').trim();
      showAllReleaseTrackComments = false;
      const rawTracks = Array.isArray(item.tracks) ? item.tracks : [];
      slBuilderRows = rawTracks.length
        ? rawTracks.map((tr, idx) => {
            const cmt = cleanSingleLineField(tr.comment || tr.note);
            return {
              _uid: '',
              order: tr.order !== undefined && tr.order !== null ? String(tr.order) : String(idx + 1),
              title: cleanSingleLineField(tr.title),
              composer: cleanSingleLineField(tr.composer),
              collab: cleanSingleLineField(tr.collab),
              comment: cmt,
              showComment: !!cmt,
              isOneChorus: false,
              isCdOnly: !!tr.isCdOnly
            };
          })
        : [{ _uid: '', order: '1', title: '', composer: '', collab: '', comment: '', showComment: false, isOneChorus: false, isNotSung: false, isCdOnly: false }];
    } else if (kind === 'youtube') {
      el('editFieldTags').value = normalizeYoutubeChannelName(item.channel);
      setEditYoutubeKind(item.category || normalizeYoutubeVideoKind(item.kind, item.url, item.title, item.category), false);
      el('editFieldFlag').checked = !!item.isExcluded;
      currentEditThumbValue = String(item.thumbUrl || '').trim();
      updateEditThumbPreviewUI(currentEditThumbValue, '', item.thumbPos || '50% 50%');
    } else if (kind === 'record') {
      el('editFieldTags').value = item.type || 'Record';
      el('editFieldFlag').checked = !!item.isExcluded;
      currentEditThumbValue = String(item.thumb || '').trim();
      updateEditThumbPreviewUI(currentEditThumbValue, '', item.thumbPos || '50% 50%');
    } else if (kind === 'notice') {
      el('editFieldTags').value = item.type || 'メンテ';
      el('editFieldFlag').checked = !!item.isExcluded;
      currentEditThumbValue = String(item.thumb || '').trim();
      updateEditThumbPreviewUI(currentEditThumbValue, '', item.thumbPos || '50% 50%');
    }

    if (el('editThumbFileInput')) el('editThumbFileInput').value = '';
    configureModalFieldsForKind(kind);
    if (kind === 'release') {
      renderSlBuilderRows();
      updateEditThumbPreviewUI(currentEditThumbValue, '', item.thumbPos || '50% 50%');
    } else if ((kind === 'full' || kind === 'short' || kind === 'youtube') && !currentEditThumbValue) {
      refreshVideoUrlAutoPreview();
    }

    el('editModal').classList.remove('hidden');
  };

  // -----------------------------------------------------------------------
  // 8. 保存・連続追加・一覧復帰・削除・JSON出力
  // -----------------------------------------------------------------------
  window.saveEditModal = async function (afterAction = 'stay') {
    const kind = modalMode === 'create' ? currentModalKind : (currentEditTarget && currentEditTarget.kind);
    if (!kind) return;

    const isCreate = modalMode === 'create';
    const titleVal = cleanSingleLineField(el('editFieldTitle')?.value || '');
    const isSlSessionEdit = (kind === 'setlist' && !isCreate && !!editingSetlistSession);
    const sessionCollabDefault = Array.from(new Set(splitPersonNames(el('editFieldCollab')?.value || '').filter(n => !isExcludedSelfOrEmptyPerson(n)))).join(', ');
    const validSlBuilderRows = ((kind === 'setlist' && (isCreate || isSlSessionEdit)) || kind === 'release')
      ? slBuilderRows.map((r, rIdx) => ({
          _uid: r._uid || '',
          title: String(r.title || '').replace(/[\r\n]+/g, ' ').trim(),
          order: parseTrackOrderInput(r.order) ?? (kind === 'release' ? (rIdx + 1) : null),
          composer: cleanSingleLineField(r.composer || ''),
          comment: cleanSingleLineField(r.comment || ''),
          note: cleanSingleLineField(r.note || ''),
          collab: Array.from(new Set(splitPersonNames(String(r.collab || '').trim() || (kind === 'setlist' ? sessionCollabDefault : '')).filter(n => !isExcludedSelfOrEmptyPerson(n)))).join(', '),
          isOneChorus: !!r.isOneChorus,
          isNotSung: !!r.isNotSung,
          isCdOnly: !!r.isCdOnly
        })).filter(r => r.title !== '')
      : [];

    if (isCreate && createSessionAddedCount > 0 && (afterAction === 'export_json' || afterAction === 'save_folder')) {
      const isEmptyForm = (kind === 'setlist') ? validSlBuilderRows.length === 0 : !titleVal;
      if (isEmptyForm) {
        closeEditModal();
        if (afterAction === 'save_folder') await saveToProjectFolder();
        else exportStateJson();
        return;
      }
    }

    const parsedMainDate = typeof parseFormDateYMD === 'function'
      ? parseFormDateYMD(el('editFieldDate')?.value || '', getEditFormFallbackYear())
      : null;
    if (!parsedMainDate) {
      showToast('有効な日付を入力してください（例: 2026/12/30）');
      el('editFieldDate')?.focus();
      return;
    }
    setEditDateFieldValue('editFieldDate', parsedMainDate.slashStr);
    const year = parsedMainDate.year;
    const month = parsedMainDate.month;
    const day = parsedMainDate.day;
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');

    if (kind === 'setlist' && (isCreate || isSlSessionEdit)) {
      if (!validSlBuilderRows.length) {
        showToast('歌唱曲リストを1曲以上入力してください');
        const firstInp = document.querySelector('#slBuilderRowsWrap input[data-sl-title="0"]');
        if (firstInp) firstInp.focus();
        return;
      }
    } else if (!titleVal) {
      showToast('タイトルを入力してください');
      el('editFieldTitle')?.focus();
      return;
    }

    if (appData.isSample) {
      const ok = window.confirm(
        '現在サンプルデータが表示されています。\n' +
        'サンプルをクリアして新規データとして登録しますか？\n\n' +
        '※既存の default_data.json に追記したい場合は「キャンセル」を押し、先に default_data.json を読み込んでください。'
      );
      if (!ok) return;
      appData.streams = [];
      appData.fullVideos = [];
      appData.shortVideos = [];
      appData.setlist = [];
      appData.events = [];
      appData.releases = [];
      appData.records = [];
      appData.notices = [];
      appData.youtubeVideos = [];
      appData.songMeta = {};
      appData.loadedFlags = { streaming: false, song: false, short: false, setlist: false, event: false, release: false, record: false, notice: false, youtube: false };
      appData.isSample = false;
    }

    const tagsVal = (el('editFieldTags')?.value || '').trim();
    const flagVal = !!el('editFieldFlag')?.checked;
    const noteVal = cleanSingleLineField(el('editFieldNote')?.value || '');
    const posStr = typeof getCurrentEditThumbPosStr === 'function' ? getCurrentEditThumbPosStr() : '50% 50%';
    let changedCount = 1;

    const applyThumbField = (obj, propName) => {
      if (currentEditThumbValue) {
        obj[propName] = currentEditThumbValue;
        if (posStr !== '50% 50%') obj.thumbPos = posStr;
        else delete obj.thumbPos;
      } else {
        delete obj[propName];
        delete obj.thumbPos;
      }
    };

    if (kind === 'stream') {
      tryApplyCompoundDurationText(el('editDurH')?.value || '');
      const normStreamTime = (typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(el('editFieldTime')?.value || '') : '') || '21:00';
      setEditTimeFieldValue('editFieldTime', normStreamTime);
      const tm = normStreamTime.match(/^(\d{1,2}):(\d{1,2})/);
      const hour = tm ? Math.min(23, Math.max(0, Number(tm[1]))) : 21;
      const minute = tm ? Math.min(59, Math.max(0, Number(tm[2]))) : 0;
      const hh = String(hour).padStart(2, '0');
      const mn = String(minute).padStart(2, '0');

      const durH = Math.max(0, parseHalfWidthInt(el('editDurH')?.value));
      const durM = Math.max(0, parseHalfWidthInt(el('editDurM')?.value));
      const durS = Math.max(0, parseHalfWidthInt(el('editDurS')?.value));
      const seconds = durH * 3600 + durM * 60 + durS;
      const hours = Math.round((seconds / 3600) * 1000) / 1000;
      const parsedTags = splitMultiValues(tagsVal);

      const streamCollabVal = Array.from(new Set(splitPersonNames(el('editFieldCollab')?.value || '').filter(n => !isExcludedSelfOrEmptyPerson(n)))).join(', ');
      const fields = {
        year, month, day, hour,
        dow: new Date(year, month - 1, day).getDay(),
        dateStr: `${year}/${mm}/${dd} ${hh}:${mn}`,
        sortKey: `${year}${mm}${dd}${hh}${mn}`,
        title: titleVal,
        tags: parsedTags.length ? parsedTags : ['雑談'],
        seconds,
        hours,
        isError: flagVal
      };
      const streamUrlVal = cleanSingleLineField(el('editFieldUrl')?.value || '');
      const manualSeriesName = cleanSingleLineField(el('editFieldStreamSeries')?.value || '');
      const manualSeriesCat = el('editFieldStreamSeriesCat')?.value || '';
      const manualSeriesExcl = !!el('editFieldStreamSeriesExcl')?.checked;

      if (streamUrlVal) fields.url = streamUrlVal;
      if (streamCollabVal) fields.collab = streamCollabVal;
      if (noteVal) fields.note = noteVal;
      if (manualSeriesExcl) {
        fields.seriesExcluded = true;
      } else if (manualSeriesName) {
        fields.series = manualSeriesName;
        if (manualSeriesCat === 'game' || manualSeriesCat === 'project') {
          fields.seriesCat = manualSeriesCat;
        }
      }

      let savedStreamRec = null;
      const prevLinkedPartners = (!isCreate && currentEditTarget)
        ? getLinkedStreamGroup(currentEditTarget.uid).filter(s => s && s._uid !== currentEditTarget.uid)
        : [];

      if (isCreate) {
        const rec = { _uid: makeUid('st'), ...fields };
        applyThumbField(rec, 'thumb');
        appData.streams.push(rec);
        savedStreamRec = rec;
      } else {
        const item = appData.streams.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          Object.assign(item, fields);
          if (!streamUrlVal) delete item.url;
          if (!streamCollabVal) delete item.collab;
          if (!noteVal) delete item.note;
          if (manualSeriesExcl) {
            delete item.series;
            delete item.seriesCat;
          } else {
            delete item.seriesExcluded;
            if (!manualSeriesName) {
              delete item.series;
              delete item.seriesCat;
            } else if (manualSeriesCat !== 'game' && manualSeriesCat !== 'project') {
              delete item.seriesCat;
            }
          }
          applyThumbField(item, 'thumb');
          savedStreamRec = item;
        }
      }

      if (savedStreamRec) {
        // 今回解除された相手枠からlinkIdを外す
        prevLinkedPartners.forEach(p => {
          if (!editingStreamLinkedUids.has(p._uid)) {
            delete p.linkId;
          }
        });
        const nextPartners = (appData.streams || []).filter(s => s && s._uid !== savedStreamRec._uid && editingStreamLinkedUids.has(s._uid));
        if (nextPartners.length > 0) {
          const existingIds = Array.from(new Set([savedStreamRec.linkId, ...nextPartners.map(s => s.linkId)].filter(Boolean)));
          const sharedId = existingIds[0] || makeUid('lnk');
          savedStreamRec.linkId = sharedId;
          nextPartners.forEach(s => { s.linkId = sharedId; });
        } else {
          delete savedStreamRec.linkId;
        }
        cleanupOrphanStreamLinks(appData.streams);
      }
      appData.loadedFlags.streaming = true;
    } else if (kind === 'full') {
      const vidTime = typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(el('editFieldTime')?.value || '') : (typeof normalizeVideoTimeHHMM === 'function' ? normalizeVideoTimeHHMM(el('editFieldTime')?.value || '') : '');
      const fields = {
        year, month, day,
        dateStr: vidTime ? `${year}/${mm}/${dd} ${vidTime}` : `${year}/${mm}/${dd}`,
        sortKey: vidTime ? `${year}${mm}${dd}${vidTime.replace(':', '')}` : `${year}${mm}${dd}`,
        title: titleVal,
        url: (el('editFieldUrl')?.value || '').trim(),
        illustrator: (el('editFieldIllustrator')?.value || '').trim(),
        mix: (el('editFieldMix')?.value || '').trim(),
        movie: (el('editFieldMovie')?.value || '').trim(),
        composer: (el('editFieldComposer')?.value || '').trim(),
        vocal: ensureYukimiInVocalStr(el('editFieldVocal')?.value || '雪見'),
        platform: (el('editFieldPlatform')?.value || '').trim() || 'YouTube',
        type: tagsVal || 'Solo',
        isExcluded: flagVal
      };
      const origUrlVal = (el('editFieldOrigUrl')?.value || '').trim();
      if (vidTime) fields.time = vidTime;
      if (origUrlVal) fields.origUrl = origUrlVal;
      if (noteVal) fields.note = noteVal;
      if (isCreate) {
        const rec = { _uid: makeUid('fv'), ...fields };
        applyThumbField(rec, 'thumbUrl');
        appData.fullVideos.push(rec);
        if (origUrlVal && typeof setSongOrigUrl === 'function') setSongOrigUrl(titleVal, origUrlVal);
      } else {
        const item = appData.fullVideos.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          Object.assign(item, fields);
          if (!vidTime) {
            delete item.time;
            if (parseXPostUrlParts(fields.url)) item.manualNoTime = true;
          } else {
            delete item.manualNoTime;
          }
          if (!origUrlVal) delete item.origUrl;
          if (!noteVal) delete item.note;
          applyThumbField(item, 'thumbUrl');
        }
        if (typeof setSongOrigUrl === 'function') setSongOrigUrl(titleVal, origUrlVal);
      }
      appData.loadedFlags.song = true;
    } else if (kind === 'short') {
      const vidTime = typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(el('editFieldTime')?.value || '') : (typeof normalizeVideoTimeHHMM === 'function' ? normalizeVideoTimeHHMM(el('editFieldTime')?.value || '') : '');
      const shortCollabVal = Array.from(new Set(splitPersonNames(el('editFieldCollab')?.value || '').filter(n => !isExcludedSelfOrEmptyPerson(n)))).join(', ');
      const fields = {
        year, month, day,
        dateStr: vidTime ? `${year}/${mm}/${dd} ${vidTime}` : `${year}/${mm}/${dd}`,
        sortKey: vidTime ? `${year}${mm}${dd}${vidTime.replace(':', '')}` : `${year}${mm}${dd}`,
        title: titleVal,
        url: (el('editFieldUrl')?.value || '').trim(),
        composer: (el('editFieldComposer')?.value || '').trim(),
        platform: (el('editFieldPlatform')?.value || '').trim() || 'YouTube',
        category: tagsVal === 'Full関連' ? 'Full関連' : 'Shortのみ',
        isExcluded: flagVal
      };
      const origUrlVal = (el('editFieldOrigUrl')?.value || '').trim();
      if (vidTime) fields.time = vidTime;
      if (origUrlVal) fields.origUrl = origUrlVal;
      if (shortCollabVal) fields.collab = shortCollabVal;
      if (noteVal) fields.note = noteVal;
      if (isCreate) {
        const rec = { _uid: makeUid('sv'), ...fields };
        applyThumbField(rec, 'thumbUrl');
        appData.shortVideos.push(rec);
        if (origUrlVal && typeof setSongOrigUrl === 'function') setSongOrigUrl(titleVal, origUrlVal);
      } else {
        const item = appData.shortVideos.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          Object.assign(item, fields);
          if (!vidTime) {
            delete item.time;
            if (parseXPostUrlParts(fields.url)) item.manualNoTime = true;
          } else {
            delete item.manualNoTime;
          }
          if (!origUrlVal) delete item.origUrl;
          if (!shortCollabVal) delete item.collab;
          if (!noteVal) delete item.note;
          applyThumbField(item, 'thumbUrl');
        }
        if (typeof setSongOrigUrl === 'function') setSongOrigUrl(titleVal, origUrlVal);
      }
      appData.loadedFlags.short = true;
    } else if (kind === 'event') {
      const eventCollabVal = Array.from(new Set(splitPersonNames(el('editFieldCollab')?.value || '').filter(n => !isExcludedSelfOrEmptyPerson(n)))).join(', ');
      const fields = {
        year, month, day,
        dateStr: `${year}/${mm}/${dd}`,
        sortKey: `${year}${mm}${dd}`,
        title: titleVal,
        type: tagsVal || 'ライブ',
        channel: currentEditEventChannel === 'オンライン' ? 'オンライン' : 'リアル'
      };
      if (eventCollabVal) fields.collab = eventCollabVal;
      if (noteVal) fields.note = noteVal;
      if (isCreate) {
        const rec = { _uid: makeUid('ev'), ...fields };
        applyThumbField(rec, 'thumb');
        appData.events.push(rec);
      } else {
        const item = appData.events.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          Object.assign(item, fields);
          if (!eventCollabVal) delete item.collab;
          if (!noteVal) delete item.note;
          applyThumbField(item, 'thumb');
        }
      }
      appData.loadedFlags.event = true;
    } else if (kind === 'setlist') {
      const normTp = normalizeSetlistType(tagsVal || '歌枠');
      const stTitle = cleanSingleLineField(el('editFieldStreamTitle')?.value || '') || '(無題)';
      if (isCreate) {
        validSlBuilderRows.forEach(r => {
          const rec = {
            _uid: makeUid('sl'),
            year, month, day,
            dateStr: `${year}/${mm}/${dd}`,
            sortKey: `${year}${mm}${dd}`,
            streamTitle: stTitle,
            type: normTp,
            title: r.title,
            url: '',
            isExcluded: flagVal
          };
          if (r.order !== null) rec.trackOrder = r.order;
          if (r.collab) rec.collab = r.collab;
          if (r.isOneChorus) rec.isOneChorus = true;
          if (r.isNotSung) rec.isNotSung = true;
          if (noteVal) rec.note = noteVal;
          appData.setlist.push(rec);
        });
        changedCount = validSlBuilderRows.length;
      } else if (isSlSessionEdit) {
        const origSet = editingSetlistSession.origUids;
        const origRefs = editingSetlistSession.origRowRefs || new Set();
        const isOrigRow = x => x && (origSet.has(x._uid) || origRefs.has(x));
        const prevList = appData.setlist || [];
        let insertPos = prevList.findIndex(isOrigRow);
        if (insertPos < 0) insertPos = prevList.length;

        const remaining = prevList.filter(x => !isOrigRow(x));
        const newRecords = validSlBuilderRows.map(r => {
          const rec = {
            _uid: r._uid || makeUid('sl'),
            year, month, day,
            dateStr: `${year}/${mm}/${dd}`,
            sortKey: `${year}${mm}${dd}`,
            streamTitle: stTitle,
            type: normTp,
            title: r.title,
            url: '',
            isExcluded: flagVal
          };
          if (r.order !== null) rec.trackOrder = r.order;
          if (r.collab) rec.collab = r.collab;
          if (r.isOneChorus) rec.isOneChorus = true;
          if (r.isNotSung) rec.isNotSung = true;
          const noteChanged = noteVal !== (editingSetlistSession.origNote || '');
          const rowNote = noteChanged ? noteVal : (r.note || noteVal);
          if (rowNote) rec.note = rowNote;
          return rec;
        });

        const clampedPos = Math.min(insertPos, remaining.length);
        remaining.splice(clampedPos, 0, ...newRecords);
        appData.setlist = remaining;
        changedCount = newRecords.length;
        editingSetlistSession = null;
      } else {
        const item = appData.setlist.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          const singleCollab = Array.from(new Set(splitPersonNames(el('editFieldCollab')?.value || '').filter(n => !isExcludedSelfOrEmptyPerson(n)))).join(', ');
          const singleOneChorus = !!el('editFieldOneChorus')?.checked;
          const singleNotSung = !!el('editFieldNotSung')?.checked;
          Object.assign(item, {
            year, month, day,
            dateStr: `${year}/${mm}/${dd}`,
            sortKey: `${year}${mm}${dd}`,
            title: titleVal,
            type: normTp,
            streamTitle: stTitle,
            isExcluded: flagVal
          });
          if (singleCollab) item.collab = singleCollab;
          else delete item.collab;
          if (singleOneChorus) item.isOneChorus = true;
          else delete item.isOneChorus;
          if (singleNotSung) item.isNotSung = true;
          else delete item.isNotSung;
          if (noteVal) item.note = noteVal;
          else delete item.note;
        }
      }
      appData.loadedFlags.setlist = true;
    } else if (kind === 'release') {
      if (!Array.isArray(appData.releases)) appData.releases = [];
      const relTracks = validSlBuilderRows.map((r, idx) => {
        const tr = {
          order: r.order !== null ? r.order : (idx + 1),
          title: r.title
        };
        if (r.composer) tr.composer = r.composer;
        if (r.collab) tr.collab = r.collab;
        if (r.comment) tr.comment = r.comment;
        if (r.isCdOnly) tr.isCdOnly = true;
        return tr;
      });
      const fields = {
        year, month, day,
        dateStr: `${year}/${mm}/${dd}`,
        sortKey: `${year}${mm}${dd}`,
        title: titleVal,
        type: tagsVal || 'Album',
        url: (el('editFieldRelUrl')?.value || '').trim(),
        illustrator: cleanSingleLineField(el('editFieldRelIllustrator')?.value || ''),
        note: noteVal,
        isExcluded: flagVal,
        tracks: relTracks
      };
      if (isCreate) {
        const rec = { _uid: makeUid('rel'), ...fields };
        applyThumbField(rec, 'thumb');
        appData.releases.push(rec);
      } else {
        const item = appData.releases.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          Object.assign(item, fields);
          delete item.collab;
          applyThumbField(item, 'thumb');
        }
      }
      appData.loadedFlags.release = true;
    } else if (kind === 'record') {
      if (!Array.isArray(appData.records)) appData.records = [];
      const tStr = typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(el('editFieldTime')?.value || '') : '';
      const parsedEndDt = typeof parseFormDateYMD === 'function' ? parseFormDateYMD(el('editFieldRecEndDate')?.value || '', year) : null;
      const etStr = typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(el('editFieldRecEndTime')?.value || '') : '';
      const recUrlVal = (el('editFieldRecUrl')?.value || '').trim();

      const fields = {
        year, month, day,
        dateStr: tStr ? `${year}/${mm}/${dd} ${tStr}` : `${year}/${mm}/${dd}`,
        sortKey: tStr ? `${year}${mm}${dd}${tStr.replace(':', '')}` : `${year}${mm}${dd}`,
        title: titleVal,
        type: 'Record',
        isExcluded: flagVal
      };
      if (tStr) fields.time = tStr;
      if (parsedEndDt) {
        const ey = parsedEndDt.year, em = parsedEndDt.month, ed = parsedEndDt.day;
        if (Date.UTC(ey, em - 1, ed) >= Date.UTC(year, month - 1, day)) {
          fields.endYear = ey;
          fields.endMonth = em;
          fields.endDay = ed;
          fields.endDateStr = `${ey}/${String(em).padStart(2, '0')}/${String(ed).padStart(2, '0')}`;
        }
      }
      if (etStr) fields.endTime = etStr;
      if (recUrlVal) fields.url = recUrlVal;
      if (noteVal) fields.note = noteVal;

      if (isCreate) {
        const rec = { _uid: makeUid('rec'), ...fields };
        applyThumbField(rec, 'thumb');
        appData.records.push(rec);
      } else {
        const item = appData.records.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          ['time', 'endYear', 'endMonth', 'endDay', 'endDateStr', 'endTime', 'url', 'note'].forEach(k => delete item[k]);
          Object.assign(item, fields);
          applyThumbField(item, 'thumb');
        }
      }
      appData.loadedFlags.record = true;
    } else if (kind === 'notice') {
      if (!Array.isArray(appData.notices)) appData.notices = [];
      const tStr = typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(el('editFieldTime')?.value || '') : '';
      const parsedEndDt = typeof parseFormDateYMD === 'function' ? parseFormDateYMD(el('editFieldRecEndDate')?.value || '', year) : null;
      const etStr = typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(el('editFieldRecEndTime')?.value || '') : '';
      const recUrlVal = (el('editFieldRecUrl')?.value || '').trim();
      const noticeTypeVal = cleanSingleLineField(tagsVal || 'メンテ') || 'メンテ';

      const fields = {
        year, month, day,
        dateStr: tStr ? `${year}/${mm}/${dd} ${tStr}` : `${year}/${mm}/${dd}`,
        sortKey: tStr ? `${year}${mm}${dd}${tStr.replace(':', '')}` : `${year}${mm}${dd}`,
        title: titleVal,
        type: noticeTypeVal,
        isExcluded: flagVal
      };
      if (tStr) fields.time = tStr;
      if (parsedEndDt) {
        const ey = parsedEndDt.year, em = parsedEndDt.month, ed = parsedEndDt.day;
        if (Date.UTC(ey, em - 1, ed) >= Date.UTC(year, month - 1, day)) {
          fields.endYear = ey;
          fields.endMonth = em;
          fields.endDay = ed;
          fields.endDateStr = `${ey}/${String(em).padStart(2, '0')}/${String(ed).padStart(2, '0')}`;
        }
      }
      if (etStr) fields.endTime = etStr;
      if (recUrlVal) fields.url = recUrlVal;
      if (noteVal) fields.note = noteVal;

      if (isCreate) {
        const rec = { _uid: makeUid('ntc'), ...fields };
        applyThumbField(rec, 'thumb');
        appData.notices.push(rec);
      } else {
        const item = appData.notices.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          ['time', 'endYear', 'endMonth', 'endDay', 'endDateStr', 'endTime', 'url', 'note'].forEach(k => delete item[k]);
          Object.assign(item, fields);
          applyThumbField(item, 'thumb');
        }
      }
      appData.loadedFlags.notice = true;
    } else if (kind === 'youtube') {
      if (!Array.isArray(appData.youtubeVideos)) appData.youtubeVideos = [];
      const vidTime = typeof normalizeFormTimeInputStr === 'function' ? normalizeFormTimeInputStr(el('editFieldTime')?.value || '') : '';
      const urlVal = (el('editFieldUrl')?.value || '').trim();
      const chVal = normalizeYoutubeChannelName(tagsVal || '雪見サブ');
      let ytKindVal = currentEditYoutubeKind;
      let ytCatVal = currentEditYoutubeCategory;
      if (!isYoutubeCategoryManual && isCreate) {
        const autoRes = resolveYoutubeKindAndCategory({ title: titleVal, url: urlVal, channel: chVal, kind: ytKindVal, category: ytCatVal });
        ytKindVal = autoRes.kind;
        ytCatVal = autoRes.category;
      } else {
        ytKindVal = ytCatVal === 'Short' ? 'Short' : (ytCatVal === 'Teaser' ? 'Teaser' : normalizeYoutubeVideoKind(ytKindVal, urlVal, titleVal, ytCatVal));
      }
      const ytCollabVal = Array.from(new Set(splitPersonNames(el('editFieldCollab')?.value || '').filter(n => !isExcludedSelfOrEmptyPerson(n)))).join(', ');
      const fields = {
        year, month, day,
        dateStr: vidTime ? `${year}/${mm}/${dd} ${vidTime}` : `${year}/${mm}/${dd}`,
        sortKey: vidTime ? `${year}${mm}${dd}${vidTime.replace(':', '')}` : `${year}${mm}${dd}`,
        title: titleVal,
        channel: chVal,
        kind: ytKindVal,
        url: urlVal,
        isExcluded: flagVal
      };
      if (ytCatVal) fields.category = ytCatVal;
      if (isYoutubeCategoryManual || !isCreate) fields.manualCategory = true;
      if (isShortExcludeManual || !isCreate || flagVal) fields.manualExclude = true;
      if (vidTime) fields.time = vidTime;
      if (ytCollabVal) fields.collab = ytCollabVal;
      if (noteVal) fields.note = noteVal;

      if (isCreate) {
        const rec = { _uid: makeUid('yt'), ...fields };
        applyThumbField(rec, 'thumbUrl');
        appData.youtubeVideos.push(rec);
      } else {
        const item = appData.youtubeVideos.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          ['time', 'collab', 'note', 'category', 'manualNoTime'].forEach(k => delete item[k]);
          Object.assign(item, fields);
          if (!vidTime && parseXPostUrlParts(urlVal)) item.manualNoTime = true;
          applyThumbField(item, 'thumbUrl');
        }
      }
      appData.loadedFlags.youtube = true;
    }

    if (typeof isAllYearsSelected === 'function' && !isAllYearsSelected() && year >= MIN_VISUAL_YEAR) {
      const curYs = getSelectedYearsList();
      if (!curYs.includes(year)) {
        selectedYear = curYs.length > 1
          ? [...curYs, year].sort((a, b) => a - b).join(',')
          : String(year);
      }
    }
    if (typeof autoCalYear !== 'undefined') {
      autoCalYear = year;
      autoCalMonth = month;
    }

    saveStateToLocal();
    refreshYearSelectors();
    updateLoadedStatusUI();
    if (typeof updateEmbeddedThumbCountBadge === 'function') updateEmbeddedThumbCountBadge();
    renderAll();
    markPendingChanges(changedCount);

    const meta = KIND_META[kind] || KIND_META.stream;

    if (afterAction === 'continue' && isCreate) {
      createSessionAddedCount += changedCount;
      updateSessionBadgeUI();
      populateDatalists();
      el('editFieldTitle').value = '';
      if (el('editFieldCollab')) el('editFieldCollab').value = '';
      if (el('editFieldVocal')) el('editFieldVocal').value = '雪見';
      if (el('editFieldOneChorus')) el('editFieldOneChorus').checked = false;
    if (el('editFieldNotSung')) el('editFieldNotSung').checked = false;
      renderCollabQuickPills();
      el('editFieldUrl').value = '';
      if (el('editFieldOrigUrl')) el('editFieldOrigUrl').value = '';
        if (kind === 'full' || kind === 'short' || kind === 'youtube' || kind === 'record' || kind === 'notice') setEditTimeFieldValue('editFieldTime', '');
      if (el('editFieldRelUrl')) el('editFieldRelUrl').value = '';
      clearEditRecordEndFields();
      if (el('editFieldRecUrl')) el('editFieldRecUrl').value = '';
      if (el('editFieldRelIllustrator')) el('editFieldRelIllustrator').value = '';
      if (el('editFieldNote')) el('editFieldNote').value = '';
      if (kind === 'record') renderRecordMemoQuickPills();
      el('editDurH').value = '';
      el('editDurM').value = '';
      el('editDurS').value = '';
      editingStreamLinkedUids.clear();
      if (el('editStreamLinkSearchInput')) el('editStreamLinkSearchInput').value = '';
      if (kind === 'stream') renderEditStreamLinkSection();
      currentEditThumbValue = '';
      if (el('editThumbFileInput')) el('editThumbFileInput').value = '';
      if (kind === 'full' || kind === 'short' || kind === 'youtube') refreshVideoUrlAutoPreview();
      else updateEditThumbPreviewUI('', '');
      if (kind === 'setlist') {
        resetSlBuilder(3);
        const firstInp = document.querySelector('#slBuilderRowsWrap input[data-sl-title="0"]');
        if (firstInp) firstInp.focus();
      } else if (kind === 'release') {
        resetSlBuilder(2);
        el('editFieldTitle')?.focus();
      } else {
        el('editFieldTitle')?.focus();
      }
      showToast(`${meta.label} を追加しました（続けて入力できます）`);
      return;
    }

    if (afterAction === 'back_finder' && !isCreate) {
      showToast(`${meta.label} を更新しました`);
      openManageEditModal(finderKind, true);
      return;
    }

    closeEditModal();

    if (afterAction === 'export_json') {
      exportStateJson();
      showToast(`${meta.label} を保存して default_data.json を出力しました`);
    } else if (afterAction === 'save_folder') {
      await saveToProjectFolder();
    } else {
      showToast(`${meta.label} を${isCreate ? '登録' : '更新'}しました（右下から保存できます）`);
    }
  };

  window.deleteCurrentEditItem = function () {
    if (editingSetlistSession) {
      const stTitle = (el('editFieldStreamTitle')?.value || editingSetlistSession.origStreamTitle || '(無題)').trim();
      const cnt = editingSetlistSession.origUids.size;
      if (!window.confirm(`セットリスト「${stTitle}」（${editingSetlistSession.origDateStr}・${cnt}曲）を削除しますか？`)) return;

      const origSet = editingSetlistSession.origUids;
      const origRefs = editingSetlistSession.origRowRefs || new Set();
      appData.setlist = (appData.setlist || []).filter(x => !(x && (origSet.has(x._uid) || origRefs.has(x))));
      editingSetlistSession = null;

      saveStateToLocal();
      refreshYearSelectors();
      updateLoadedStatusUI();
      renderAll();
      markPendingChanges(cnt);
      showToast(`セットリスト（${cnt}曲）を削除しました`);
      openManageEditModal('setlist', true);
      return;
    }

    if (modalMode !== 'edit' || !currentEditTarget) return;
    const { kind, uid } = currentEditTarget;
    const meta = KIND_META[kind] || KIND_META.stream;
    const titleVal = (el('editFieldTitle')?.value || '').trim();
    if (!window.confirm(`この${meta.short}データ「${titleVal}」を削除しますか？`)) return;

    const mapKey = { stream: 'streams', full: 'fullVideos', short: 'shortVideos', event: 'events', setlist: 'setlist', release: 'releases', youtube: 'youtubeVideos', record: 'records', notice: 'notices' }[kind];
    if (mapKey && Array.isArray(appData[mapKey])) {
      appData[mapKey] = appData[mapKey].filter(x => x._uid !== uid);
      if (kind === 'stream') cleanupOrphanStreamLinks(appData.streams);
    }

    saveStateToLocal();
    refreshYearSelectors();
    updateLoadedStatusUI();
    if (typeof updateEmbeddedThumbCountBadge === 'function') updateEmbeddedThumbCountBadge();
    renderAll();
    markPendingChanges(1);
    showToast(`${meta.short}データを削除しました`);

    if (editOpenedFromFinder) {
      openManageEditModal(finderKind, true);
    } else {
      closeEditModal();
    }
  };

  function initV57BottomRightHub() {
    upgradeEditModalDom();
    setupBottomRightControls();
    wrapExportFunctions();
    if (typeof hasUnexportedLocalEdits === 'function' && hasUnexportedLocalEdits()) {
      pendingChangesCount = Math.max(1, pendingChangesCount);
      updatePendingChangesUI();
    }
    if (typeof window.closeEditModal === 'function') {
      const origClose = window.closeEditModal;
      window.closeEditModal = function () {
        editingSetlistSession = null;
        closeSongSuggestDropdown();
        return origClose.apply(this, arguments);
      };
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initV57BottomRightHub);
  } else {
    initV57BottomRightHub();
  }
})();
