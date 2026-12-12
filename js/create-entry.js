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

  const KIND_META = {
    stream:  { label: 'Streaming', short: '配信' },
    full:    { label: 'Full',      short: 'Full動画' },
    short:   { label: 'Short',     short: 'Short動画' },
    event:   { label: 'Event',     short: 'イベント' },
    setlist: { label: 'Setlist',   short: 'セットリスト' }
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
    if (typeof selectedYear !== 'undefined' && selectedYear !== 'all') {
      const sy = Number(selectedYear);
      if (sy && sy !== ty) {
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
    return 'stream';
  }

  // -----------------------------------------------------------------------
  // 1. 未出力変更カウンター（右下フッター内に控えめに表示）
  // -----------------------------------------------------------------------
  window.markPendingChanges = function (delta = 1) {
    pendingChangesCount = Math.max(1, pendingChangesCount + (Number(delta) || 1));
    updatePendingChangesUI();
  };

  window.clearPendingChanges = function () {
    pendingChangesCount = 0;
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
    if (typeof window.exportSeparatedZip === 'function') {
      const origZip = window.exportSeparatedZip;
      window.exportSeparatedZip = function () {
        origZip.apply(this, arguments);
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
    if (typeof window.executeResetData === 'function') {
      const origReset = window.executeResetData;
      window.executeResetData = function () {
        origReset.apply(this, arguments);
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
      <div class="bg-white rounded-2xl max-w-xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-purple-100 overflow-hidden" onclick="event.stopPropagation()">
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
                <button type="button" id="finderKindTab-full" onclick="setFinderKind('full')" class="seg-btn-off">Full</button>
                <button type="button" id="finderKindTab-short" onclick="setFinderKind('short')" class="seg-btn-off">Short</button>
                <button type="button" id="finderKindTab-event" onclick="setFinderKind('event')" class="seg-btn-off">Event</button>
                <button type="button" id="finderKindTab-setlist" onclick="setFinderKind('setlist')" class="seg-btn-off">Setlist</button>
              </div>
              <span id="finderCountBadge" class="text-[11px] font-bold text-slate-400 font-mono">0件</span>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <select id="finderYearSelect" onchange="renderEditFinderList()" class="px-2.5 py-1.5 rounded-xl border border-purple-200 text-xs font-bold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer"></select>
              <input id="finderSearchInput" type="text" oninput="renderEditFinderList()" placeholder="タイトル・日付・タグで検索..." class="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl border border-purple-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-400" />
              <label id="finderNoThumbWrap" class="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer select-none whitespace-nowrap">
                <input id="finderNoThumbOnly" type="checkbox" onchange="renderEditFinderList()" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer" />
                <span>サムネ未設定</span>
              </label>
            </div>
          </div>

          <div id="finderResultsList" class="flex-1 overflow-y-auto custom-scroll divide-y divide-slate-100 px-4 py-1 text-xs"></div>

          <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
            <span>編集したい項目をクリックしてください</span>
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
              <button type="button" id="createKindTab-full" onclick="switchCreateModalKind('full')" class="seg-btn-off">Full</button>
              <button type="button" id="createKindTab-short" onclick="switchCreateModalKind('short')" class="seg-btn-off">Short</button>
              <button type="button" id="createKindTab-event" onclick="switchCreateModalKind('event')" class="seg-btn-off">Event</button>
              <button type="button" id="createKindTab-setlist" onclick="switchCreateModalKind('setlist')" class="seg-btn-off">Setlist</button>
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

            <!-- 日付・時刻・配信時間 -->
            <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div id="editDateCol" class="sm:col-span-5">
                <label id="editFieldDateLabel" class="block font-bold text-slate-600 mb-1">日付</label>
                <input id="editFieldDate" type="date" onchange="onEditDateChanged()" class="w-full px-2.5 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono" />
              </div>
              <div id="editTimeCol" class="sm:col-span-3 hidden">
                <label class="block font-bold text-slate-600 mb-1">開始時刻</label>
                <input id="editFieldTime" type="time" step="60" value="21:00" class="w-full px-2.5 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono" />
              </div>
              <div id="editDurationCol" class="sm:col-span-4 hidden">
                <label class="block font-bold text-slate-600 mb-1" title="1:46:12 のようなテキストをそのまま貼り付け可能です">配信時間 (時:分:秒)</label>
                <div class="flex items-center gap-1">
                  <input id="editDurH" type="number" min="0" max="99" placeholder="0" onpaste="onEditDurationPaste(event)" class="w-full px-1.5 py-1.5 rounded-xl border border-purple-200 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-400" title="時間" />
                  <span class="font-bold text-slate-400">:</span>
                  <input id="editDurM" type="number" min="0" max="59" placeholder="00" onpaste="onEditDurationPaste(event)" class="w-full px-1.5 py-1.5 rounded-xl border border-purple-200 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-400" title="分" />
                  <span class="font-bold text-slate-400">:</span>
                  <input id="editDurS" type="number" min="0" max="59" placeholder="00" onpaste="onEditDurationPaste(event)" class="w-full px-1.5 py-1.5 rounded-xl border border-purple-200 text-center font-mono focus:outline-none focus:ring-2 focus:ring-purple-400" title="秒" />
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

            <!-- Setlist 新規一括登録専用：複数曲テキストエリア -->
            <div id="editBulkSongsWrap" class="hidden">
              <label class="block font-bold text-slate-600 mb-1">歌唱曲リスト（1行に1曲ずつ・複数曲一括登録）</label>
              <textarea id="editFieldBulkSongs" rows="4" placeholder="少女レイ&#10;夏の半券&#10;シエレトワール" class="w-full px-3 py-2 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 leading-relaxed"></textarea>
            </div>

            <!-- 種別 / タグ ＋ クイック選択ピル -->
            <div>
              <label id="editFieldTagLabel" class="block font-bold text-slate-600 mb-1">種別 / タグ</label>
              <input id="editFieldTags" type="text" oninput="onEditTagsManualInput()" class="w-full px-3 py-2 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
              <div id="editQuickTagPills" class="flex flex-wrap gap-1 mt-1.5"></div>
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
                <label class="block font-bold text-slate-600 mb-1">動画URL（YouTube / ニコニコはサムネ自動取得）</label>
                <input id="editFieldUrl" type="url" oninput="refreshVideoUrlAutoPreview()" placeholder="https://www.youtube.com/watch?v=..." class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono text-[11px]" />
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="block font-bold text-slate-600 mb-1">作曲者</label>
                  <input id="editFieldComposer" type="text" list="dlComposers" placeholder="複数はカンマ区切り" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
                <div>
                  <label class="block font-bold text-slate-600 mb-1">投稿媒体</label>
                  <input id="editFieldPlatform" type="text" oninput="onEditPlatformManualInput()" placeholder="YouTube" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                  <div id="editPlatformPills" class="flex flex-wrap gap-1 mt-1"></div>
                </div>
              </div>

              <div id="editFullCreditsWrap" class="hidden grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="block font-bold text-slate-600 mb-1">Vocal（コラボ相手）</label>
                  <input id="editFieldVocal" type="text" placeholder="雪見（コラボ時は 雪見, 相手名）" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
                <div>
                  <label class="block font-bold text-slate-600 mb-1">絵師 (Illust)</label>
                  <input id="editFieldIllustrator" type="text" list="dlIllustrators" placeholder="イラスト担当" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
                <div>
                  <label class="block font-bold text-slate-600 mb-1">動画 (Movie)</label>
                  <input id="editFieldMovie" type="text" list="dlMovies" placeholder="動画担当" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
                <div>
                  <label class="block font-bold text-slate-600 mb-1">MIX</label>
                  <input id="editFieldMix" type="text" list="dlMixers" placeholder="MIX担当" class="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                </div>
              </div>
            </div>

            <div id="editFieldExtraWrap" class="hidden"><input id="editFieldExtra" type="text" /></div>

            <!-- 回数除外フラグ -->
            <div id="editFieldFlagWrap" class="flex items-center gap-2 pt-1">
              <input id="editFieldFlag" type="checkbox" onchange="onEditExcludeFlagChanged()" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-4 h-4 cursor-pointer" />
              <label id="editFieldFlagLabel" for="editFieldFlag" class="font-bold text-slate-700 cursor-pointer">回数カウントから除外する</label>
            </div>

            <!-- サムネイル設定（画像未設定時は空の枠を作らない） -->
            <div id="editFieldThumbWrap" class="pt-2 border-t border-slate-100 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label id="editThumbLabel" class="block font-bold text-slate-600">サムネイル画像</label>
                <span id="editThumbDragHint" class="hidden text-[10px] font-bold text-purple-600">ドラッグで表示位置を調整</span>
              </div>
              <div id="editThumbPreviewBox" class="hidden relative w-full aspect-video rounded-xl bg-slate-100 border border-purple-200/90 overflow-hidden flex items-center justify-center select-none"></div>
              <div class="flex flex-wrap items-center gap-1.5">
                <input id="editThumbFileInput" type="file" accept="image/*" class="hidden" onchange="onEditThumbFileSelected(this)" />
                <button type="button" onclick="pasteEditThumbFromClipboard()" class="flex-1 px-2.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px] shadow-sm cursor-pointer text-center whitespace-nowrap">コピペ貼付 (Ctrl+V)</button>
                <button type="button" onclick="document.getElementById('editThumbFileInput').click()" class="flex-1 px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 font-bold text-[11px] cursor-pointer text-center whitespace-nowrap">ファイル選択</button>
                <button type="button" id="editThumbResetPosBtn" onclick="resetEditThumbPos()" class="hidden px-2 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 font-bold text-[10px] cursor-pointer whitespace-nowrap">中央</button>
                <button type="button" id="editThumbClearBtn" onclick="clearEditThumb()" class="hidden px-2 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-bold text-[10px] cursor-pointer whitespace-nowrap">解除</button>
              </div>
              <p id="editThumbInfoText" class="text-[10px] text-slate-400">この画面で Ctrl+V を押すとクリップボードの画像を貼り付けできます（自動で幅320pxへ軽量化）。</p>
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
  }

  // 編集モーダルの検索画面表示中は Ctrl+V 画像貼付を誤発火させない
  const origIsPasteActive = window.isEditThumbPasteActive;
  window.isEditThumbPasteActive = function () {
    if (modalMode === 'finder') return false;
    return typeof origIsPasteActive === 'function' ? origIsPasteActive() : false;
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
      bar.className = 'hidden mb-3 py-2.5 px-3.5 rounded-xl bg-purple-50/90 border border-purple-200 flex flex-wrap items-center justify-between gap-2 text-xs';
      bar.innerHTML = `
        <div class="flex items-center gap-2 font-bold text-slate-700">
          <span class="px-2 py-0.5 rounded-md bg-purple-700 text-white text-[10px] font-bold">未出力 <span id="pendingChangesCountText">0</span>件</span>
          <span>追加・編集したデータがあります（リロード前に保存してください）</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" onclick="saveToProjectFolder()" class="px-2.5 py-1 rounded-lg bg-white hover:bg-purple-100 border border-purple-200 text-purple-800 text-[11px] font-bold cursor-pointer">フォルダ保存（画像分離）</button>
          <button type="button" onclick="exportStateJson()" class="px-3 py-1 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold cursor-pointer">JSON出力</button>
          <button type="button" onclick="dismissPendingChangesBar()" class="px-1.5 py-0.5 text-slate-400 hover:text-slate-600 font-bold cursor-pointer" title="閉じる">×</button>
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
        bEdit.className = 'bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer';
        bEdit.textContent = '✎ データ編集';
        btnRow.insertBefore(bEdit, btnRow.firstChild);

        const bAdd = document.createElement('button');
        bAdd.id = 'impCreateBtn';
        bAdd.type = 'button';
        bAdd.onclick = () => openCreateModal();
        bAdd.className = 'bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer';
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
    } else if (typeof selectedYear !== 'undefined' && (selectedYear === 'all' || years.includes(Number(selectedYear)))) {
      sel.value = String(selectedYear);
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

  window.openManageEditModal = function (defaultKind = null, keepModalOpen = false) {
    modalMode = 'finder';
    editOpenedFromFinder = true;
    currentEditTarget = null;
    finderKind = defaultKind || finderKind || inferDefaultKindFromTab();

    updateRootModeTabButtons();
    setHidden('editFinderView', false);
    setHidden('editFormView', true);

    refreshFinderYearOptions();
    setFinderKind(finderKind);

    if (!keepModalOpen) {
      el('editModal').classList.remove('hidden');
    }
  };

  window.setFinderKind = function (kind) {
    finderKind = kind;
    ['stream', 'full', 'short', 'event', 'setlist'].forEach(k => {
      const b = el(`finderKindTab-${k}`);
      if (b) b.className = k === kind ? 'seg-btn-on' : 'seg-btn-off';
    });
    setHidden('finderNoThumbWrap', kind === 'setlist');
    renderEditFinderList();
  };

  function hasRecordThumb(kind, item) {
    if (!item) return false;
    if (kind === 'stream' || kind === 'event') return !!String(item.thumb || '').trim();
    if (kind === 'full' || kind === 'short') {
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

    const mapKey = { stream: 'streams', full: 'fullVideos', short: 'shortVideos', event: 'events', setlist: 'setlist' }[finderKind];
    const rawArr = (appData && Array.isArray(appData[mapKey])) ? appData[mapKey] : [];
    const yVal = el('finderYearSelect')?.value || 'all';
    const q = (el('finderSearchInput')?.value || '').trim().toLowerCase();
    const noThumbOnly = finderKind !== 'setlist' && !!el('finderNoThumbOnly')?.checked;

    const filtered = rawArr.filter(item => {
      if (!item) return false;
      if (yVal !== 'all' && Number(item.year) !== Number(yVal)) return false;
      if (noThumbOnly && hasRecordThumb(finderKind, item)) return false;
      if (q) {
        const hay = [
          item.title, item.dateStr, item.streamTitle, item.type, item.category,
          item.composer, item.vocal, Array.isArray(item.tags) ? item.tags.join(' ') : ''
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => String(b.sortKey || '').localeCompare(String(a.sortKey || '')));

    if (cntBadge) cntBadge.textContent = `${filtered.length}件`;

    if (!filtered.length) {
      listEl.innerHTML = `<div class="py-10 text-center text-slate-400">該当するデータがありません</div>`;
      return;
    }

    const shown = filtered.slice(0, 150);
    listEl.innerHTML = shown.map(item => {
      const uid = escapeHtml(item._uid);
      const title = escapeHtml(String(item.title || '(無題)').replace(/\r?\n+/g, ' ').trim());
      const dateStr = escapeHtml(item.dateStr || '');
      let subBadge = '';
      if (finderKind === 'stream') subBadge = escapeHtml((item.tags || []).join('・'));
      else if (finderKind === 'full') subBadge = escapeHtml(item.type || 'Solo');
      else if (finderKind === 'short') subBadge = escapeHtml(item.category || 'Shortのみ');
      else if (finderKind === 'event') subBadge = escapeHtml(item.type || 'イベント');
      else if (finderKind === 'setlist') subBadge = escapeHtml(`${normalizeSetlistType(item.type)} · ${item.streamTitle || ''}`);

      const thumbOk = finderKind !== 'setlist' && hasRecordThumb(finderKind, item);
      const excl = (finderKind === 'stream' && item.isError) ||
                   (finderKind === 'full' && isFullVideoExcluded(item)) ||
                   (finderKind === 'short' && item.isExcluded) ||
                   (finderKind === 'setlist' && isSetlistRowExcluded(item));

      return `<button type="button" onclick="openEditModal('${finderKind}', '${uid}', true)" class="w-full py-2.5 px-2 hover:bg-purple-50/60 flex items-center justify-between gap-3 text-left transition cursor-pointer rounded-lg">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 text-[10.5px] text-slate-400 font-mono">
            <span>${dateStr}</span>
            ${subBadge ? `<span class="font-sans font-bold text-purple-700 truncate">${subBadge}</span>` : ''}
            ${excl ? `<span class="font-sans font-bold text-rose-500">(除外)</span>` : ''}
          </div>
          <div class="font-bold text-slate-800 truncate mt-0.5 ${excl ? 'line-through opacity-60' : ''}">${title}</div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          ${finderKind !== 'setlist' ? (thumbOk
            ? `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold">サムネ済</span>`
            : `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-400 text-[10px] font-bold">未設定</span>`
          ) : ''}
          <span class="text-purple-700 font-bold text-[11px]">編集 ›</span>
        </div>
      </button>`;
    }).join('') + (filtered.length > 150 ? `<div class="py-2.5 text-center text-[11px] text-slate-400">上位150件を表示中（検索で絞り込めます）</div>` : '');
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
      const uniq = Array.from(new Set(values.filter(Boolean))).slice(0, 120);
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
      splitPersonNames(v.composer).forEach(x => composers.push(x));
    });
    fill('dlComposers', composers);
    fill('dlIllustrators', illusts);
    fill('dlMovies', movies);
    fill('dlMixers', mixers);
    updateStreamLiveTitleSuggestions();
  }

  function updateStreamLiveTitleSuggestions() {
    const dateVal = (el('editFieldDate')?.value || '').replace(/-/g, '/');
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

  window.onEditDateChanged = function () {
    updateStreamLiveTitleSuggestions();
  };

  window.onEditDurationPaste = function (ev) {
    const cd = ev.clipboardData || window.clipboardData;
    const txt = cd ? (cd.getData('text') || '') : '';
    const m = txt.trim().match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
    if (!m) return;
    ev.preventDefault();
    el('editDurH').value = String(parseInt(m[1], 10) || 0);
    el('editDurM').value = String(parseInt(m[2], 10) || 0);
    el('editDurS').value = String(m[3] != null ? (parseInt(m[3], 10) || 0) : 0);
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
      const base = ['ライブ', 'ワンマン', '対バン', 'リリイベ', 'ファンミ', '特典会', 'オンラインライブ'];
      const extra = [];
      (appData.events || []).forEach(e => { if (e.type && !base.includes(e.type)) extra.push(e.type); });
      return [...base, ...Array.from(new Set(extra))];
    }
    return ['歌枠', 'カラオケ', 'LIVE (solo)', 'LIVE (Comp)', 'LIVE (Guest)'];
  }

  function getTagPillColor(kind, label) {
    if (kind === 'stream') return getStreamCatColor(label);
    if (kind === 'full') return getFullTypeColor(label);
    if (kind === 'short') return getShortCatColor(label);
    if (kind === 'event') return getEventTypeColor(label);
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
      const style = active
        ? `background-color:${col}; color:#ffffff; border:1px solid ${col};`
        : `background-color:${col}15; color:${col}; border:1px solid ${col}44;`;
      const safeJs = escapeHtml(tag).replace(/'/g, "\\'");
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

  window.onEditTagsManualInput = function () {
    if (currentModalKind === 'event' && !isEventChannelManual) {
      setEditEventChannel(classifyEventChannel(el('editFieldTitle')?.value || '', el('editFieldTags')?.value || ''), false);
    }
    renderQuickTagPills();
  };

  window.onEditTitleInput = function () {
    if (currentModalKind === 'event' && !isEventChannelManual) {
      setEditEventChannel(classifyEventChannel(el('editFieldTitle')?.value || '', el('editFieldTags')?.value || ''), false);
    }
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
    const cands = currentModalKind === 'short' ? ['YouTube', 'TikTok', 'X'] : ['YouTube', 'ニコニコ', 'X'];
    const cur = splitMultiValues(inp.value);
    wrap.innerHTML = cands.map(p => {
      const active = cur.some(x => x.toLowerCase() === p.toLowerCase());
      const cls = active
        ? 'rounded-md bg-purple-700 text-white font-bold cursor-pointer'
        : 'rounded-md bg-purple-50 text-purple-800 border border-purple-200 font-bold cursor-pointer hover:bg-purple-100';
      return `<button type="button" onclick="onEditPlatformPillClick('${p}')" class="${cls}">${p}</button>`;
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

  window.refreshVideoUrlAutoPreview = function () {
    if (currentModalKind !== 'full' && currentModalKind !== 'short') return;
    if (currentEditThumbValue) return;
    const rawUrl = (el('editFieldUrl')?.value || '').trim();
    const box = el('editThumbPreviewBox');
    const infoEl = el('editThumbInfoText');
    if (!box) return;
    const info = typeof getVideoThumbnailInfo === 'function' ? getVideoThumbnailInfo(rawUrl, '') : { thumbUrl: '' };
    if (info && info.thumbUrl) {
      box.classList.remove('hidden');
      box.innerHTML = `
        <img src="${escapeHtml(info.thumbUrl)}" alt="auto preview" referrerpolicy="no-referrer" class="w-full h-full object-cover select-none" />
        <span class="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-bold">URLから自動取得</span>
      `;
      if (infoEl) infoEl.textContent = '動画URLからサムネイルを自動取得します（独自画像にする場合のみ Ctrl+V で貼付）。';
    } else {
      updateEditThumbPreviewUI('', 'YouTube / ニコニコはURL入力で自動取得されます。X / TikTok等は Ctrl+V で画像を貼り付けできます。');
    }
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
    setHidden('editFinderView', false);
    setHidden('editFinderView', true);
    setHidden('editFormView', false);

    ['stream', 'full', 'short', 'event', 'setlist'].forEach(k => {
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

    setHidden('editTimeCol', kind !== 'stream');
    setHidden('editDurationCol', kind !== 'stream');
    el('editDateCol').className = kind === 'stream' ? 'sm:col-span-5' : 'sm:col-span-6';
    el('editFieldDateLabel').textContent =
      kind === 'stream' ? '配信日' : (kind === 'event' ? '開催日' : (kind === 'setlist' ? '日付' : '投稿日'));

    setHidden('editStreamTitleWrap', kind !== 'setlist');
    setHidden('editBulkSongsWrap', !(kind === 'setlist' && isCreate));
    setHidden('editSingleTitleWrap', kind === 'setlist' && isCreate);

    const titleLabels = {
      stream:  ['配信タイトル', '例：【雑談】夜まったり雑談枠'],
      full:    ['曲名 / タイトル', '例：少女レイ'],
      short:   ['タイトル', '例：少女レイ #Shorts'],
      event:   ['イベント名', '例：雪見 ワンマンライブ 2026'],
      setlist: ['曲名', '例：少女レイ']
    };
    el('editFieldTitleLabel').textContent = titleLabels[kind][0];
    el('editFieldTitle').placeholder = titleLabels[kind][1];

    const tagLabels = {
      stream:  '種別タグ（複数選択可・カンマ区切り）',
      full:    '種別（Solo / Collab / Original / Live action）',
      short:   '分類（Shortのみ / Full関連）',
      event:   '種別（ライブ / リリイベ / ファンミ / 特典会 等）',
      setlist: '種別（歌枠 / カラオケ / LIVE (solo) / LIVE (Comp) / LIVE (Guest)）'
    };
    el('editFieldTagLabel').textContent = tagLabels[kind];

    setHidden('editChannelWrap', kind !== 'event');
    setHidden('editVideoFieldsWrap', !(kind === 'full' || kind === 'short'));
    setHidden('editFullCreditsWrap', kind !== 'full');
    setHidden('editFieldFlagWrap', kind === 'event');
    setHidden('editFieldThumbWrap', kind === 'setlist');

    const flagLabels = {
      stream:  '配信回数カウントから除外する（接続エラー等）',
      full:    '本数カウントから除外する（XFD・ドキュメンタリー等）',
      short:   '本数カウントから除外する（Xのみ投稿等）',
      setlist: '歌唱回数カウントから除外する'
    };
    if (flagLabels[kind]) el('editFieldFlagLabel').textContent = flagLabels[kind];

    renderQuickTagPills();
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
  // 7. 新規登録を開く / 個別編集を開く
  // -----------------------------------------------------------------------
  window.openCreateModal = function (defaultKind = null, prefill = {}, keepModalOpen = false) {
    modalMode = 'create';
    editOpenedFromFinder = false;
    currentEditTarget = null;
    createSessionAddedCount = 0;
    updateSessionBadgeUI();
    populateDatalists();

    const kind = defaultKind || inferDefaultKindFromTab();

    el('editFieldDate').value = prefill.dateKey || getDefaultDateStr();
    el('editFieldTime').value = prefill.time || '21:00';
    el('editDurH').value = '';
    el('editDurM').value = '';
    el('editDurS').value = '';
    el('editFieldTitle').value = '';
    el('editFieldStreamTitle').value = '';
    el('editFieldBulkSongs').value = '';
    el('editFieldUrl').value = '';
    el('editFieldComposer').value = '';
    el('editFieldPlatform').value = 'YouTube';
    el('editFieldVocal').value = '雪見';
    el('editFieldIllustrator').value = '';
    el('editFieldMovie').value = '';
    el('editFieldMix').value = '';
    el('editFieldFlag').checked = false;
    isEventChannelManual = false;
    isShortExcludeManual = false;

    const defaultTags = { stream: '雑談', full: 'Solo', short: 'Shortのみ', event: 'ライブ', setlist: '歌枠' };
    el('editFieldTags').value = defaultTags[kind] || '';
    setEditEventChannel('リアル', false);

    currentEditThumbValue = '';
    if (el('editThumbFileInput')) el('editThumbFileInput').value = '';
    updateEditThumbPreviewUI('', '');
    updateStreamLiveTitleSuggestions();

    configureModalFieldsForKind(kind);
    if (kind === 'full' || kind === 'short') refreshVideoUrlAutoPreview();

    if (!keepModalOpen) {
      el('editModal').classList.remove('hidden');
    }
  };

  window.switchCreateModalKind = function (kind) {
    if (modalMode !== 'create') return;
    const defaultTags = { stream: '雑談', full: 'Solo', short: 'Shortのみ', event: 'ライブ', setlist: '歌枠' };
    el('editFieldTags').value = defaultTags[kind] || '';
    el('editFieldFlag').checked = false;
    isEventChannelManual = false;
    isShortExcludeManual = false;
    if (kind === 'event') setEditEventChannel('リアル', false);
    if ((kind === 'full' || kind === 'short') && !el('editFieldPlatform').value.trim()) {
      el('editFieldPlatform').value = 'YouTube';
    }
    configureModalFieldsForKind(kind);
    if (kind === 'full' || kind === 'short') refreshVideoUrlAutoPreview();
    else updateEditThumbPreviewUI(currentEditThumbValue, '');
  };

  window.openEditModal = function (kind, uid, fromFinder = false) {
    let item = null;
    if (kind === 'stream') item = appData.streams.find(x => x._uid === uid);
    else if (kind === 'full') item = appData.fullVideos.find(x => x._uid === uid);
    else if (kind === 'short') item = appData.shortVideos.find(x => x._uid === uid);
    else if (kind === 'event') item = appData.events.find(x => x._uid === uid);
    else if (kind === 'setlist') item = appData.setlist.find(x => x._uid === uid);
    if (!item) return;

    modalMode = 'edit';
    editOpenedFromFinder = !!fromFinder;
    finderKind = kind;
    currentEditTarget = { kind, uid };
    createSessionAddedCount = 0;
    updateSessionBadgeUI();
    populateDatalists();

    const meta = KIND_META[kind] || KIND_META.stream;
    const badgeEl = el('editingTargetKindBadge');
    if (badgeEl) badgeEl.textContent = `${meta.label}（${item.dateStr || ''}）を編集中`;

    const y = item.year || new Date().getFullYear();
    const m = String(item.month || 1).padStart(2, '0');
    const d = String(item.day || 1).padStart(2, '0');
    el('editFieldDate').value = `${y}-${m}-${d}`;

    if (kind === 'stream') {
      const timePart = (item.dateStr && item.dateStr.includes(' '))
        ? item.dateStr.split(' ')[1]
        : `${String(item.hour || 0).padStart(2, '0')}:00`;
      el('editFieldTime').value = timePart;
      const sec = getStreamSeconds(item);
      el('editDurH').value = String(Math.floor(sec / 3600));
      el('editDurM').value = String(Math.floor((sec % 3600) / 60));
      el('editDurS').value = String(sec % 60);
    }

    el('editFieldTitle').value = item.title || '';
    el('editFieldStreamTitle').value = item.streamTitle || '';
    el('editFieldBulkSongs').value = '';
    el('editFieldUrl').value = item.url || '';
    el('editFieldComposer').value = item.composer || '';
    el('editFieldPlatform').value = item.platform || 'YouTube';
    el('editFieldVocal').value = item.vocal || '雪見';
    el('editFieldIllustrator').value = item.illustrator || '';
    el('editFieldMovie').value = item.movie || '';
    el('editFieldMix').value = item.mix || '';

    isEventChannelManual = true;
    isShortExcludeManual = true;

    if (kind === 'stream') {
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
      el('editFieldFlag').checked = isSetlistRowExcluded(item);
      currentEditThumbValue = '';
    }

    if (el('editThumbFileInput')) el('editThumbFileInput').value = '';
    configureModalFieldsForKind(kind);
    if ((kind === 'full' || kind === 'short') && !currentEditThumbValue) {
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
    const titleVal = (el('editFieldTitle')?.value || '').trim();
    const bulkSongsRaw = (el('editFieldBulkSongs')?.value || '').trim();

    if (isCreate && createSessionAddedCount > 0 && (afterAction === 'export_json' || afterAction === 'save_folder')) {
      const isEmptyForm = (kind === 'setlist') ? !bulkSongsRaw : !titleVal;
      if (isEmptyForm) {
        closeEditModal();
        if (afterAction === 'save_folder') await saveToProjectFolder();
        else exportStateJson();
        return;
      }
    }

    const dateRaw = (el('editFieldDate')?.value || '').trim();
    const dm = dateRaw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!dm) {
      showToast('日付を選択してください');
      el('editFieldDate')?.focus();
      return;
    }
    const year = Number(dm[1]);
    const month = Number(dm[2]);
    const day = Number(dm[3]);
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');

    if (kind === 'setlist' && isCreate) {
      if (!bulkSongsRaw) {
        showToast('歌唱曲リストを入力してください');
        el('editFieldBulkSongs')?.focus();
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
      appData.loadedFlags = { streaming: false, song: false, short: false, setlist: false, event: false };
      appData.isSample = false;
    }

    const tagsVal = (el('editFieldTags')?.value || '').trim();
    const flagVal = !!el('editFieldFlag')?.checked;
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
      const timeRaw = (el('editFieldTime')?.value || '21:00').trim();
      const tm = timeRaw.match(/^(\d{1,2}):(\d{1,2})/);
      const hour = tm ? Math.min(23, Math.max(0, Number(tm[1]))) : 21;
      const minute = tm ? Math.min(59, Math.max(0, Number(tm[2]))) : 0;
      const hh = String(hour).padStart(2, '0');
      const mn = String(minute).padStart(2, '0');

      const durH = Math.max(0, parseInt(el('editDurH')?.value, 10) || 0);
      const durM = Math.max(0, parseInt(el('editDurM')?.value, 10) || 0);
      const durS = Math.max(0, parseInt(el('editDurS')?.value, 10) || 0);
      const seconds = durH * 3600 + durM * 60 + durS;
      const hours = Math.round((seconds / 3600) * 1000) / 1000;
      const parsedTags = splitMultiValues(tagsVal);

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

      if (isCreate) {
        const rec = { _uid: makeUid('st'), ...fields };
        applyThumbField(rec, 'thumb');
        appData.streams.push(rec);
      } else {
        const item = appData.streams.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          Object.assign(item, fields);
          applyThumbField(item, 'thumb');
        }
      }
      appData.loadedFlags.streaming = true;
    } else if (kind === 'full') {
      const fields = {
        year, month, day,
        dateStr: `${year}/${mm}/${dd}`,
        sortKey: `${year}${mm}${dd}`,
        title: titleVal,
        url: (el('editFieldUrl')?.value || '').trim(),
        illustrator: (el('editFieldIllustrator')?.value || '').trim(),
        mix: (el('editFieldMix')?.value || '').trim(),
        movie: (el('editFieldMovie')?.value || '').trim(),
        composer: (el('editFieldComposer')?.value || '').trim(),
        vocal: (el('editFieldVocal')?.value || '').trim() || '雪見',
        platform: (el('editFieldPlatform')?.value || '').trim() || 'YouTube',
        type: tagsVal || 'Solo',
        isExcluded: flagVal
      };
      if (isCreate) {
        const rec = { _uid: makeUid('fv'), ...fields };
        applyThumbField(rec, 'thumbUrl');
        appData.fullVideos.push(rec);
      } else {
        const item = appData.fullVideos.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          Object.assign(item, fields);
          applyThumbField(item, 'thumbUrl');
        }
      }
      appData.loadedFlags.song = true;
    } else if (kind === 'short') {
      const fields = {
        year, month, day,
        dateStr: `${year}/${mm}/${dd}`,
        sortKey: `${year}${mm}${dd}`,
        title: titleVal,
        url: (el('editFieldUrl')?.value || '').trim(),
        composer: (el('editFieldComposer')?.value || '').trim(),
        platform: (el('editFieldPlatform')?.value || '').trim() || 'YouTube',
        category: tagsVal === 'Full関連' ? 'Full関連' : 'Shortのみ',
        isExcluded: flagVal
      };
      if (isCreate) {
        const rec = { _uid: makeUid('sv'), ...fields };
        applyThumbField(rec, 'thumbUrl');
        appData.shortVideos.push(rec);
      } else {
        const item = appData.shortVideos.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          Object.assign(item, fields);
          applyThumbField(item, 'thumbUrl');
        }
      }
      appData.loadedFlags.short = true;
    } else if (kind === 'event') {
      const fields = {
        year, month, day,
        dateStr: `${year}/${mm}/${dd}`,
        sortKey: `${year}${mm}${dd}`,
        title: titleVal,
        type: tagsVal || 'ライブ',
        channel: currentEditEventChannel === 'オンライン' ? 'オンライン' : 'リアル'
      };
      if (isCreate) {
        const rec = { _uid: makeUid('ev'), ...fields };
        applyThumbField(rec, 'thumb');
        appData.events.push(rec);
      } else {
        const item = appData.events.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          Object.assign(item, fields);
          applyThumbField(item, 'thumb');
        }
      }
      appData.loadedFlags.event = true;
    } else if (kind === 'setlist') {
      const normTp = normalizeSetlistType(tagsVal || '歌枠');
      const stTitle = (el('editFieldStreamTitle')?.value || '').trim() || '(無題)';
      if (isCreate) {
        const songs = bulkSongsRaw.split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
        songs.forEach(songTitle => {
          appData.setlist.push({
            _uid: makeUid('sl'),
            year, month, day,
            dateStr: `${year}/${mm}/${dd}`,
            sortKey: `${year}${mm}${dd}`,
            streamTitle: stTitle,
            type: normTp,
            title: songTitle,
            url: '',
            isExcluded: flagVal
          });
        });
        changedCount = songs.length;
      } else {
        const item = appData.setlist.find(x => x._uid === currentEditTarget.uid);
        if (item) {
          Object.assign(item, {
            year, month, day,
            dateStr: `${year}/${mm}/${dd}`,
            sortKey: `${year}${mm}${dd}`,
            title: titleVal,
            type: normTp,
            streamTitle: stTitle,
            isExcluded: flagVal
          });
        }
      }
      appData.loadedFlags.setlist = true;
    }

    if (typeof selectedYear !== 'undefined' && selectedYear !== 'all' && Number(selectedYear) !== year && year >= MIN_VISUAL_YEAR) {
      selectedYear = String(year);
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
      el('editFieldBulkSongs').value = '';
      el('editFieldUrl').value = '';
      el('editDurH').value = '';
      el('editDurM').value = '';
      el('editDurS').value = '';
      currentEditThumbValue = '';
      if (el('editThumbFileInput')) el('editThumbFileInput').value = '';
      if (kind === 'full' || kind === 'short') refreshVideoUrlAutoPreview();
      else updateEditThumbPreviewUI('', '');
      (kind === 'setlist' ? el('editFieldBulkSongs') : el('editFieldTitle'))?.focus();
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
    if (modalMode !== 'edit' || !currentEditTarget) return;
    const { kind, uid } = currentEditTarget;
    const meta = KIND_META[kind] || KIND_META.stream;
    const titleVal = (el('editFieldTitle')?.value || '').trim();
    if (!window.confirm(`この${meta.short}データ「${titleVal}」を削除しますか？`)) return;

    const mapKey = { stream: 'streams', full: 'fullVideos', short: 'shortVideos', event: 'events', setlist: 'setlist' }[kind];
    if (mapKey && Array.isArray(appData[mapKey])) {
      appData[mapKey] = appData[mapKey].filter(x => x._uid !== uid);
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
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initV57BottomRightHub);
  } else {
    initV57BottomRightHub();
  }
})();
