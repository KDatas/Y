// =========================================================================
// 4. アプリケーション状態管理＆JSON自動保存・復元
// =========================================================================
const STORAGE_KEY = 'yukimi_activity_report_state_v2';
const sampleDefault = buildSampleData();

let appData = {
  isSample: true,
  loadedFlags: { streaming: false, song: false, short: false, setlist: false, event: false, release: false, record: false, youtube: false },
  streams: sampleDefault.streams,
  fullVideos: sampleDefault.fullVideos,
  shortVideos: sampleDefault.shortVideos,
  setlist: sampleDefault.setlist,
  events: sampleDefault.events,
  releases: sampleDefault.releases || [],
  records: sampleDefault.records || [],
  youtubeVideos: sampleDefault.youtubeVideos || [],
  songMeta: {},
  ignoredVariants: { song: [], collab: [], credit: [] }
};

let selectedYear = '2026';
let activeTab = 'overview';
let overviewChartMode = 'compare';
let radarScaleMode = 'pair';
let styleShiftMode = 'time';
let archiveCompareMode = 'monthly';
let styleShiftUnitMode = 'count';
let streamHeatmapRowAxis = 'time';
let streamHeatmapColAxis = 'dow';
let streamHeatmapMetric = 'count';
let streamLogSortBy = 'date';
let streamStreakMode = 'start';
let streamSummaryAvgMode = 'overall';
let streamTop10Mode = 'longest';
let streamTop10MergeLinked = true;
let setlistLogNoOrderOnly = false;
let streamLogMonthFilter = 'all';
let streamLogViewMode = 'gallery';        // 'list' | 'gallery'
let streamGalleryCols = 5;             // 4 (大) | 5 (中・デフォ) | 6 (小)
let streamGalleryThumbOnly = false;    // サムネありのみ絞り込み
let selectedStreamLogTags = new Set(); // 配信ログ種別フィルター（複数選択・空で全表示）
let selectedStreamLogTimes = new Set();// 配信ログ時間帯フィルター（複数選択・空で全表示）
let setlistLogMonthFilter = 'all';
let eventLogTypeFilter = 'all';
let fullLogMonthFilter = 'all';
let shortLogMonthFilter = 'all';
let activeCreditKey = 'composer';
let musicRankingMode = 'collab';
let musicViewMode = 'gallery';          // 'list' | 'gallery'
let musicGalleryScope = 'all';       // 'full' | 'short' | 'all'
let musicGalleryCols = 5;            // 4 (大) | 5 (中・デフォ) | 6 (小)
let musicGallerySort = 'desc';       // 'desc' | 'asc'
let setlistAnalyticsScope = 'stream';
let setlistDisplayMode = 'unique';
let selectedSetlistTypes = new Set();
let releasePeriodScope = 'year';     // 'year' (上部の対象年と連動) | 'all' (全期間ディスコグラフィ)
let releaseViewMode = 'card';        // 'card' | 'jacket' | 'list'
let releaseJacketCols = 5;           // 4 (大) | 5 (中・デフォ) | 6 (小)
let releaseTypeFilter = 'all';
let ytPeriodScope = 'all';           // 'year' (対象年連動) | 'all' (全期間・過去動画も一覧しやすいよう初期値は全期間)
let ytChannelFilter = 'all';         // 'all' | '雪見サブ' | 'モノパレ' | 'モノパレサブ' | 'other' | 個別外部チャンネル名
let ytKindFilter = 'all';            // 'all' | '動画' | 'Teaser' | 'Short'
let ytMonthFilter = 'all';
let ytViewMode = 'gallery';          // 'gallery' | 'list'
let ytGalleryCols = 5;               // 4 (大) | 5 (中) | 6 (小)
let ytShowExcluded = false;          // 除外チェック済み動画も表示するか
let ytSyncPanelOpen = false;         // データ管理内のYouTube同期パネル開閉
let archiveInsightMode = 'pace';     // 'pace' | 'records' | 'repertoire'
let sortOrders = { event: 'desc', full: 'desc', short: 'desc', stream: 'desc', setlist: 'desc', setlistLog: 'desc', release: 'desc', youtube: 'desc' };
let currentEditTarget = null;

function saveStateToLocal() {
  try {
    if (appData.isSample) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    const st = document.getElementById('autoSaveStatus');
    if (st) st.textContent = `自動保存済 (${new Date().toLocaleTimeString('ja-JP')})`;
  } catch (e) {
    console.warn('localStorage save skipped:', e);
  }
}

function loadStateFromLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.streams)) {
      appData = {
        isSample: false,
        loadedFlags: parsed.loadedFlags || { streaming: true, song: true, short: true, setlist: true, event: true },
        streams: parsed.streams || [],
        fullVideos: (parsed.fullVideos || []).map(v => ({
          ...v,
          isExcluded: typeof v.isExcluded === 'boolean' ? v.isExcluded : isFullVideoExcluded(v)
        })),
        shortVideos: parsed.shortVideos || [],
        setlist: (parsed.setlist || []).map(r => ({ ...r, type: normalizeSetlistType(r.type) })),
        events: parsed.events || [],
        releases: parsed.releases || [],
        records: parsed.records || [],
        youtubeVideos: parsed.youtubeVideos || [],
        songMeta: parsed.songMeta || {},
        ignoredVariants: parsed.ignoredVariants || { song: [], collab: [], credit: [] }
      };
      sanitizeLoadedDataCollections(appData);
      if (appData._repairedSingleTitlesCount || appData._restoredYoutubeAutoExclCount) {
        delete appData._repairedSingleTitlesCount;
        delete appData._restoredYoutubeAutoExclCount;
        saveStateToLocal();
      }
      syncYoutubeFromHostedJsonIfRicher();
      return true;
    }
  } catch (e) {
    console.warn('localStorage load failed:', e);
  }
  return false;
}

async function syncYoutubeFromHostedJsonIfRicher() {
  try {
    const res = await fetch(`./data/default_data.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const hosted = await res.json();
    if (!hosted || typeof hosted !== 'object' || !appData || appData.isSample) return;

    const getVideoIdentityKey = v => {
      if (!v || typeof v !== 'object') return '';
      const ytId = typeof extractYouTubeVideoId === 'function' ? extractYouTubeVideoId(v.url || '') : '';
      if (ytId) return `yt:${ytId}`;
      const nicoId = typeof extractNicoVideoIdWithPrefix === 'function' ? extractNicoVideoIdWithPrefix(v.url || '') : '';
      if (nicoId) return `nc:${nicoId}`;
      if (v._uid) return `uid:${v._uid}`;
      return `${String(v.sortKey || '').slice(0, 8)}__${v.title || ''}`;
    };

    let changed = 0;

    // 1) Full動画・Short動画：bat実行で補完された投稿時刻 (HH:MM) を localStorage 側へ自動同期
    [['fullVideos', 'fv'], ['shortVideos', 'sv']].forEach(([colKey]) => {
      const hostedArr = Array.isArray(hosted[colKey]) ? hosted[colKey] : [];
      const localArr = Array.isArray(appData[colKey]) ? appData[colKey] : [];
      if (!hostedArr.length || !localArr.length) return;
      const localMap = new Map();
      localArr.forEach(lv => {
        const k = getVideoIdentityKey(lv);
        if (k) localMap.set(k, lv);
      });
      hostedArr.forEach(hv => {
        if (!hv || typeof hv !== 'object') return;
        const hTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(hv) : '';
        if (!hTime) return;
        const loc = localMap.get(getVideoIdentityKey(hv));
        if (!loc) return;
        const lTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(loc) : '';
        if (!lTime) {
          if (hv.year && hv.month && hv.day) {
            loc.year = hv.year;
            loc.month = hv.month;
            loc.day = hv.day;
          }
          loc.time = hTime;
          if (typeof syncVideoDateTimeFields === 'function') syncVideoDateTimeFields(loc);
          changed += 1;
        }
      });
    });

    // 2) Youtube動画：bat実行で追加されたチャンネル動画・再生リスト分類・投稿時刻を自動同期
    const hostedYt = Array.isArray(hosted.youtubeVideos) ? hosted.youtubeVideos : [];
    if (hostedYt.length > 0) {
      const localYt = Array.isArray(appData.youtubeVideos) ? appData.youtubeVideos : [];
      const byKey = new Map();
      localYt.forEach(v => {
        const k = getVideoIdentityKey(v);
        if (k) byKey.set(k, v);
      });

      hostedYt.forEach(hv => {
        if (!hv || typeof hv !== 'object') return;
        const k = getVideoIdentityKey(hv);
        if (!k) return;
        const loc = byKey.get(k);
        if (!loc) {
          localYt.push(hv);
          byKey.set(k, hv);
          changed += 1;
        } else {
          const hTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(hv) : '';
          const lTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(loc) : '';
          if (hTime && !lTime) {
            if (hv.year && hv.month && hv.day) {
              loc.year = hv.year;
              loc.month = hv.month;
              loc.day = hv.day;
            }
            loc.time = hTime;
            if (typeof syncVideoDateTimeFields === 'function') syncVideoDateTimeFields(loc);
            changed += 1;
          }
          if (!loc.manualCategory) {
            const hCat = (hv.category && hv.category !== '重複') ? hv.category : '';
            const lCat = loc.category || '';
            if (hCat !== lCat) {
              if (hCat) loc.category = hCat;
              else delete loc.category;
              changed += 1;
            }
            if (hv.kind && hv.kind !== loc.kind) {
              loc.kind = hv.kind;
              changed += 1;
            }
          }
          if (!loc.manualExclude) {
            if (hv.manualExclude) {
              loc.isExcluded = !!hv.isExcluded;
              loc.manualExclude = true;
              changed += 1;
            } else if (!hv.isExcluded && loc.isExcluded && !isYoutubeMusicTabCategory(loc.category)) {
              loc.isExcluded = false;
              changed += 1;
            }
          }
        }
      });
      appData.youtubeVideos = localYt;
      if (!appData.loadedFlags) appData.loadedFlags = {};
      if (localYt.length > 0) appData.loadedFlags.youtube = true;
    }

    if (changed > 0) {
      sanitizeLoadedDataCollections(appData);
      delete appData._repairedSingleTitlesCount;
      delete appData._restoredYoutubeAutoExclCount;
      saveStateToLocal();
      if (typeof refreshYearSelectors === 'function') refreshYearSelectors();
      if (typeof updateLoadedStatusUI === 'function') updateLoadedStatusUI();
      if (typeof renderAll === 'function') renderAll();
    }
  } catch (e) {}
}

function exportStateJson() {
  try {
    const jsonStr = JSON.stringify(appData);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'default_data.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast('💾 JSONバックアップを保存しました');
    return true;
  } catch (e) {
    console.error('exportStateJson error:', e);
    showToast('JSON出力に失敗しました');
    return false;
  }
}

async function loadHostedDefaultData(forceOverwrite = false) {
  try {
    const res = await fetch(`./data/default_data.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return false;
    const parsed = await res.json();
    if (!parsed || !Array.isArray(parsed.streams)) return false;

    const totalCount =
      (parsed.streams || []).length +
      (parsed.fullVideos || []).length +
      (parsed.shortVideos || []).length +
      (parsed.setlist || []).length +
      (parsed.events || []).length +
      (parsed.releases || []).length +
      (parsed.records || []).length +
      (parsed.youtubeVideos || []).length;

    if (totalCount === 0) return false;

    appData = {
      isSample: false,
      loadedFlags: parsed.loadedFlags || {
        streaming: (parsed.streams || []).length > 0,
        song: (parsed.fullVideos || []).length > 0,
        short: (parsed.shortVideos || []).length > 0,
        setlist: (parsed.setlist || []).length > 0,
        event: (parsed.events || []).length > 0,
        release: (parsed.releases || []).length > 0,
        record: (parsed.records || []).length > 0,
        youtube: (parsed.youtubeVideos || []).length > 0
      },
      streams: parsed.streams || [],
      fullVideos: (parsed.fullVideos || []).map(v => ({
        ...v,
        isExcluded: typeof v.isExcluded === 'boolean' ? v.isExcluded : isFullVideoExcluded(v)
      })),
      shortVideos: parsed.shortVideos || [],
      setlist: (parsed.setlist || []).map(r => ({ ...r, type: normalizeSetlistType(r.type) })),
      events: parsed.events || [],
      releases: parsed.releases || [],
      records: parsed.records || [],
      youtubeVideos: parsed.youtubeVideos || [],
      songMeta: parsed.songMeta || {},
      ignoredVariants: parsed.ignoredVariants || { song: [], collab: [], credit: [] }
    };
    sanitizeLoadedDataCollections(appData);
    delete appData._repairedSingleTitlesCount;
    delete appData._restoredYoutubeAutoExclCount;
    return true;
  } catch (e) {
    // ローカル file:// 直接起動時などは静かにスキップ
    return false;
  }
}

async function reloadHostedDefaultData() {
  const ok = await loadHostedDefaultData(true);
  if (ok) {
    selectedSetlistTypes.clear();
    saveStateToLocal();
    refreshYearSelectors();
    updateLoadedStatusUI();
    renderAll();
    showToast('🔄 公開データ（default_data.json）を読み込みました');
  } else {
    showToast('⚠️ ./data/default_data.json にデータが見つかりません');
  }
}

// =========================================================================
// 4-B. 埋め込み画像の外部ファイル分離（作業フォルダ直接保存 ＆ ZIP出力）
// =========================================================================
let cachedProjectDirHandle = null;

function countEmbeddedThumbsInData(dataObj) {
  let cnt = 0;
  ['streams', 'events', 'releases', 'records', 'youtubeVideos', 'fullVideos', 'shortVideos'].forEach(key => {
    (dataObj && Array.isArray(dataObj[key]) ? dataObj[key] : []).forEach(item => {
      if (!item || typeof item !== 'object') return;
      ['thumb', 'thumbUrl'].forEach(field => {
        if (typeof item[field] === 'string' && item[field].startsWith('data:image/')) {
          cnt += 1;
        }
      });
    });
  });
  return cnt;
}

function updateEmbeddedThumbCountBadge() {
  const badge = document.getElementById('embeddedThumbCountBadge');
  if (!badge) return;
  const cnt = countEmbeddedThumbsInData(appData);
  if (cnt > 0) {
    badge.textContent = `JSON内埋め込み画像：${cnt}件（分離保存で軽量化できます）`;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

function parseImageDataUrlToBytes(dataUrl) {
  const m = String(dataUrl || '').match(/^data:image\/([a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) return null;
  const mimeSub = m[1].toLowerCase();
  const extMap = { webp: 'webp', jpeg: 'jpg', jpg: 'jpg', png: 'png', gif: 'gif', avif: 'avif' };
  const ext = extMap[mimeSub] || 'webp';
  const binStr = atob(m[2]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return { ext, bytes };
}

function buildSeparatedExportPlan(sourceData) {
  const cloned = JSON.parse(JSON.stringify(sourceData));
  const imageFiles = []; // { relPath: 'images/thumbs/2026/...webp', parts: ['images','thumbs','2026','file.webp'], bytes: Uint8Array }
  const usedPaths = new Set();

  const processAnyField = (arr, fallbackPrefix) => {
    if (!Array.isArray(arr)) return;
    arr.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      ['thumb', 'thumbUrl'].forEach(field => {
        if (typeof item[field] !== 'string' || !item[field].startsWith('data:image/')) return;
        const parsed = parseImageDataUrlToBytes(item[field]);
        if (!parsed) return;
        const yearStr = String(item.year || 'unknown').replace(/[^0-9A-Za-z_-]/g, '') || 'unknown';
        const sk = String(item.sortKey || 'nodate').replace(/[^0-9A-Za-z_-]/g, '') || 'nodate';
        const uid = String(item._uid || `${fallbackPrefix}_${idx}`).replace(/[^0-9A-Za-z_-]/g, '') || `${fallbackPrefix}_${idx}`;
        let baseName = `${sk}_${uid}`;
        let relPath = `images/thumbs/${yearStr}/${baseName}.${parsed.ext}`;
        let seq = 2;
        while (usedPaths.has(relPath)) {
          relPath = `images/thumbs/${yearStr}/${baseName}_${seq}.${parsed.ext}`;
          seq += 1;
        }
        usedPaths.add(relPath);
        item[field] = `./${relPath}`;
        imageFiles.push({
          relPath,
          parts: ['images', 'thumbs', yearStr, relPath.split('/').pop()],
          bytes: parsed.bytes
        });
      });
    });
  };

  processAnyField(cloned.streams, 'st');
  processAnyField(cloned.events, 'ev');
  processAnyField(cloned.fullVideos, 'fv');
  processAnyField(cloned.shortVideos, 'sv');
  processAnyField(cloned.releases, 'rel');
  processAnyField(cloned.records, 'rec');
  processAnyField(cloned.youtubeVideos, 'yt');

  const jsonStr = JSON.stringify(cloned);
  const jsonBytes = new TextEncoder().encode(jsonStr);

  return {
    cleanedData: cloned,
    jsonStr,
    jsonBytes,
    imageFiles
  };
}

async function writeBytesToSubPath(rootDirHandle, pathParts, bytes) {
  let dir = rootDirHandle;
  for (let i = 0; i < pathParts.length - 1; i++) {
    dir = await dir.getDirectoryHandle(pathParts[i], { create: true });
  }
  const fileHandle = await dir.getFileHandle(pathParts[pathParts.length - 1], { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(bytes);
  await writable.close();
}

async function saveToProjectFolder() {
  const canUseDirPicker = typeof window.showDirectoryPicker === 'function' && window.isSecureContext;
  if (!canUseDirPicker) {
    showToast('⚠️ この開き方ではフォルダ直接保存に対応していません。「JSON出力」をご利用ください');
    return;
  }

  try {
    let dirHandle = cachedProjectDirHandle;
    if (dirHandle) {
      let perm = await dirHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') {
        perm = await dirHandle.requestPermission({ mode: 'readwrite' });
      }
      if (perm !== 'granted') dirHandle = null;
    }

    if (!dirHandle) {
      dirHandle = await window.showDirectoryPicker({
        id: 'yukimi-report-project-dir',
        mode: 'readwrite'
      });
      // 作業フォルダらしさチェック（index.html または data フォルダの有無）
      let looksLikeProject = false;
      try { await dirHandle.getFileHandle('index.html'); looksLikeProject = true; } catch (e) {}
      if (!looksLikeProject) {
        try { await dirHandle.getDirectoryHandle('data'); looksLikeProject = true; } catch (e) {}
      }
      if (!looksLikeProject) {
        const ok = window.confirm(`選択されたフォルダ「${dirHandle.name}」には index.html や data フォルダが見当たりません。\nこのまま data/default_data.json と images/thumbs/ を作成して保存しますか？`);
        if (!ok) return;
      }
      cachedProjectDirHandle = dirHandle;
    }

    const plan = buildSeparatedExportPlan(appData);

    // 1. 埋め込み画像を images/thumbs/{year}/ へ直接書き出し
    for (const imgFile of plan.imageFiles) {
      await writeBytesToSubPath(dirHandle, imgFile.parts, imgFile.bytes);
    }

    // 2. 軽量化された data/default_data.json を直接書き出し
    await writeBytesToSubPath(dirHandle, ['data', 'default_data.json'], plan.jsonBytes);

    const kb = Math.round(plan.jsonBytes.length / 1024);
    const logEl = document.getElementById('importDebugLog');
    if (logEl) {
      logEl.innerHTML = `<div>📂 フォルダ「${escapeHtml(dirHandle.name)}」へ直接保存完了！</div>` +
        `<div>・画像分離書き出し：${plan.imageFiles.length}枚（images/thumbs/）</div>` +
        `<div>・軽量JSON上書き：data/default_data.json（約${kb}KB）</div>` +
        `<div class="text-slate-400">※ 公開サイトへ反映するには「更新して公開.bat」をダブルクリック（または git push）してください。</div>`;
      logEl.classList.remove('hidden');
    }
    showToast(`📂 保存完了！画像${plan.imageFiles.length}枚を分離＋軽量JSONを書き込みました`);
  } catch (err) {
    if (err && err.name === 'AbortError') return; // ユーザーがキャンセル
    console.error('Direct folder save failed:', err);
    cachedProjectDirHandle = null;
    showToast('⚠️ フォルダへの直接保存に失敗しました（フォルダ選択やアクセス権限を確認してください）');
  }
}
