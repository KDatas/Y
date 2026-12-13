// =========================================================================
// 4. アプリケーション状態管理＆JSON自動保存・復元
// =========================================================================
const STORAGE_KEY = 'yukimi_activity_report_state_v2';
const sampleDefault = buildSampleData();

let appData = {
  isSample: true,
  loadedFlags: { streaming: false, song: false, short: false, setlist: false, event: false },
  streams: sampleDefault.streams,
  fullVideos: sampleDefault.fullVideos,
  shortVideos: sampleDefault.shortVideos,
  setlist: sampleDefault.setlist,
  events: sampleDefault.events,
  ignoredVariants: { song: [], collab: [] }
};

let selectedYear = '2026';
let activeTab = 'overview';
let overviewChartMode = 'compare';
let radarScaleMode = 'pair';
let styleShiftMode = 'time';
let archiveCompareMode = 'monthly';
let styleShiftUnitMode = 'count';
let streamViewMode = 'time';
let streamHeatmapRowAxis = 'time';
let streamHeatmapColAxis = 'dow';
let streamHeatmapMetric = 'count';
let streamLogSortBy = 'date';
let streamStreakMode = 'start';
let streamSummaryAvgMode = 'overall';
let streamTop10Mode = 'longest';
let streamTop10MergeLinked = true;
let setlistLogNoOrderOnly = false;
let streamLegendAllHidden = false;
let streamLogMonthFilter = 'all';
let streamLogViewMode = 'list';        // 'list' | 'gallery'
let streamGalleryCols = 5;             // 3 | 4 | 5
let streamGalleryThumbOnly = false;    // サムネありのみ絞り込み
let selectedStreamLogTags = new Set(); // 配信ログ種別フィルター（複数選択・空で全表示）
let selectedStreamLogTimes = new Set();// 配信ログ時間帯フィルター（複数選択・空で全表示）
let setlistLogMonthFilter = 'all';
let eventLogTypeFilter = 'all';
let fullLogMonthFilter = 'all';
let shortLogMonthFilter = 'all';
let activeCreditKey = 'composer';
let musicRankingMode = 'collab';
let musicViewMode = 'list';          // 'list' | 'gallery'
let musicGalleryScope = 'all';       // 'full' | 'short' | 'all'
let musicGallerySeasonGroup = false;  // 季節（四半期）グルーピング ON/OFF
let musicGalleryCols = 5;            // 3 | 4 | 5
let musicGallerySort = 'desc';       // 'desc' | 'asc'
let setlistAnalyticsScope = 'stream';
let setlistDisplayMode = 'unique';
let selectedSetlistTypes = new Set();
let sortOrders = { event: 'desc', full: 'desc', short: 'desc', stream: 'desc', setlist: 'desc', setlistLog: 'desc' };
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
        ignoredVariants: parsed.ignoredVariants || { song: [], collab: [] }
      };
      sanitizeLoadedDataCollections(appData);
      return true;
    }
  } catch (e) {
    console.warn('localStorage load failed:', e);
  }
  return false;
}

function exportStateJson() {
  try {
    const blob = new Blob([JSON.stringify(appData)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dt = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `default_data.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('💾 JSONバックアップを保存しました');
  } catch (e) {
    showToast('JSON出力に失敗しました');
  }
}

function openResetConfirmModal() {
  document.getElementById('resetModal').classList.remove('hidden');
}
function closeResetConfirmModal() {
  document.getElementById('resetModal').classList.add('hidden');
}
function executeResetData() {
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  const def = buildSampleData();
  appData = {
    isSample: true,
    loadedFlags: { streaming: false, song: false, short: false, setlist: false, event: false },
    streams: def.streams,
    fullVideos: def.fullVideos,
    shortVideos: def.shortVideos,
    setlist: def.setlist,
    events: def.events,
    ignoredVariants: { song: [], collab: [] }
  };
  selectedSetlistTypes.clear();
  closeResetConfirmModal();
  refreshYearSelectors();
  updateLoadedStatusUI();
  renderAll();
  showToast('🗑️ 初期サンプルデータに戻しました');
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
      (parsed.events || []).length;

    if (totalCount === 0) return false;

    appData = {
      isSample: false,
      loadedFlags: parsed.loadedFlags || {
        streaming: (parsed.streams || []).length > 0,
        song: (parsed.fullVideos || []).length > 0,
        short: (parsed.shortVideos || []).length > 0,
        setlist: (parsed.setlist || []).length > 0,
        event: (parsed.events || []).length > 0
      },
      streams: parsed.streams || [],
      fullVideos: (parsed.fullVideos || []).map(v => ({
        ...v,
        isExcluded: typeof v.isExcluded === 'boolean' ? v.isExcluded : isFullVideoExcluded(v)
      })),
      shortVideos: parsed.shortVideos || [],
      setlist: (parsed.setlist || []).map(r => ({ ...r, type: normalizeSetlistType(r.type) })),
      events: parsed.events || [],
      ignoredVariants: parsed.ignoredVariants || { song: [], collab: [] }
    };
    sanitizeLoadedDataCollections(appData);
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
  ['streams', 'events', 'fullVideos', 'shortVideos'].forEach(key => {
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

  const jsonStr = JSON.stringify(cloned);
  const jsonBytes = new TextEncoder().encode(jsonStr);

  return {
    cleanedData: cloned,
    jsonStr,
    jsonBytes,
    imageFiles
  };
}

// 純JS 無圧縮ZIP (STORE) 生成器（外部ライブラリ不要・UTF-8ファイル名対応）
let _crc32Table = null;
function calcCrc32(bytes) {
  if (!_crc32Table) {
    _crc32Table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      _crc32Table[i] = c >>> 0;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) {
    crc = _crc32Table[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function buildStoreZipBlob(entries) {
  // entries: [{ path: 'data/default_data.json', bytes: Uint8Array }]
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | ((now.getSeconds() >> 1) & 0x1F);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0x0F) << 5) | (now.getDate() & 0x1F);

  entries.forEach(entry => {
    const nameBytes = encoder.encode(entry.path.replace(/\\/g, '/'));
    const data = entry.bytes;
    const crc = calcCrc32(data);
    const size = data.length;

    // Local File Header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);       // version needed
    lv.setUint16(6, 0x0800, true);   // UTF-8 flag
    lv.setUint16(8, 0, true);        // compression: STORE
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, data);

    // Central Directory Header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);       // version made by
    cv.setUint16(6, 20, true);       // version needed
    cv.setUint16(8, 0x0800, true);   // UTF-8 flag
    cv.setUint16(10, 0, true);       // STORE
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + size;
  });

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
}

function exportSeparatedZip() {
  try {
    const plan = buildSeparatedExportPlan(appData);
    const zipEntries = [
      { path: 'data/default_data.json', bytes: plan.jsonBytes },
      ...plan.imageFiles.map(f => ({ path: f.relPath, bytes: f.bytes }))
    ];
    const blob = buildStoreZipBlob(zipEntries);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dt = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    a.href = url;
    a.download = `yukimi_data_and_thumbs_${dt}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    const kb = Math.round(plan.jsonBytes.length / 1024);
    const logEl = document.getElementById('importDebugLog');
    if (logEl) {
      logEl.innerHTML = `<div>📦 ZIP書き出し完了：画像 ${plan.imageFiles.length}枚を分離 ＋ 軽量JSON (${kb}KB)</div>` +
        `<div class="text-slate-400">作業フォルダ（C:\\Users\\X71254\\Documents\\Y 等）にそのまま上書き解凍してご利用ください。</div>`;
      logEl.classList.remove('hidden');
    }
    showToast(`📦 画像${plan.imageFiles.length}枚＋軽量JSONをZIP出力しました！`);
  } catch (e) {
    console.error('ZIP export failed:', e);
    showToast('⚠️ ZIP出力に失敗しました');
  }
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
  // File System Access API が使えない環境（file:// 直接起動や未対応ブラウザ）はZIP出力へフォールバック
  const canUseDirPicker = typeof window.showDirectoryPicker === 'function' && window.isSecureContext;
  if (!canUseDirPicker) {
    showToast('ℹ️ この開き方では直接書込できないため、画像分離ZIPを出力します');
    exportSeparatedZip();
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
    showToast('⚠️ フォルダ直接保存できなかったため、画像分離ZIPを出力します');
    exportSeparatedZip();
  }
}
