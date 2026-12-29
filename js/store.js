// =========================================================================
// 4. アプリケーション状態管理＆JSON自動保存・復元
// =========================================================================
const STORAGE_KEY = 'yukimi_activity_report_state_v2';
const UNEXPORTED_EDITS_KEY = 'yukimi_has_unexported_edits_v1';
const LOCAL_SYNCED_DATA_HASH_KEY = 'yukimi_local_synced_data_hash_v1';
const sampleDefault = buildSampleData();

let appData = {
  isSample: true,
  loadedFlags: { streaming: false, song: false, short: false, setlist: false, event: false, release: false, record: false, notice: false, youtube: false },
  streams: sampleDefault.streams,
  fullVideos: sampleDefault.fullVideos,
  shortVideos: sampleDefault.shortVideos,
  setlist: sampleDefault.setlist,
  events: sampleDefault.events,
  releases: sampleDefault.releases || [],
  records: sampleDefault.records || [],
  notices: sampleDefault.notices || [],
  youtubeVideos: sampleDefault.youtubeVideos || [],
  songMeta: {},
  streamSeriesMeta: {},
  monthlyHighlights: {},
  ignoredVariants: { song: [], collab: [], credit: [] }
};

let selectedYear = '2026';
let activeTab = 'overview';
let overviewSubMode = 'monthly';     // 'monthly' (月別推移) | 'compare' (年度比較) | 'history' (歴代推移)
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
let setlistBottomFrameMode = 'songs'; // 'songs' (楽曲一覧) | 'logs' (歌唱ログ)
let selectedSetlistTypes = new Set();
let releasePeriodScope = 'year';     // 'year' (上部の対象年と連動) | 'all' (全期間ディスコグラフィ)
let releaseViewMode = 'card';        // 'card' | 'jacket' | 'list'
let releaseJacketCols = 5;           // 4 (大) | 5 (中・デフォ) | 6 (小)
let releaseTypeFilter = 'all';
let selectedReleaseTypes = new Set(); // リリース種別複数選択（空＝全表示）
let ytPeriodScope = 'all';               // 'year' (対象年連動) | 'all' (全期間)
let selectedYoutubeChannels = new Set(); // Youtubeチャンネル複数選択（空＝全表示）
let selectedYoutubeKinds = new Set();    // Youtube種別複数選択（空＝全表示）
let ytMonthFilter = 'all';
let ytViewMode = 'gallery';          // 'gallery' | 'list'
let ytGalleryCols = 5;               // 4 (大) | 5 (中) | 6 (小)
let ytShowExcluded = false;          // 除外チェック済み動画も表示するか
let archiveInsightMode = 'pace';     // 'pace' (密度・テンポ) | 'records' (ピーク・継続) | 'repertoire' (新規・定着)
let fairCompareEnabled = false;      // 同月時点（1〜N月）フェア比較スイッチ（比較・年間推移・Record連動）
let fairCompareMonth = 0;            // 0 = 自動（基準年の最新記録月 / 全12ヶ月記録済時は上半期6月）, 1〜11 = 指定月
let sortOrders = { event: 'desc', full: 'desc', short: 'desc', stream: 'desc', setlist: 'desc', setlistLog: 'desc', release: 'desc', youtube: 'desc' };
let currentEditTarget = null;

function decodeXSnowflakePostJst(rawUrl) {
  const m = String(rawUrl || '').trim().match(/(?:x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com|fixupx\.com|fixvx\.com)\/(?:[^/\s?#]+\/status|i\/status|i\/web\/status)\/(\d{17,20})/i);
  if (!m) return null;
  try {
    if (typeof BigInt !== 'function') return null;
    const tid = BigInt(m[1]);
    if (tid < 29700859247640576n) return null;
    const tsMs = Number(tid >> 22n) + 1288834974657;
    if (!Number.isFinite(tsMs) || tsMs < 1262304000000 || tsMs > 4102444800000) return null;
    const jstDate = new Date(tsMs + 9 * 3600 * 1000);
    const year = jstDate.getUTCFullYear();
    const month = jstDate.getUTCMonth() + 1;
    const day = jstDate.getUTCDate();
    const hh = String(jstDate.getUTCHours()).padStart(2, '0');
    const mm = String(jstDate.getUTCMinutes()).padStart(2, '0');
    return {
      year,
      month,
      day,
      slashDate: `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`,
      time: `${hh}:${mm}`
    };
  } catch (e) {
    return null;
  }
}

function backfillMissingXVideoPostTimes(dataObj) {
  if (!dataObj || typeof dataObj !== 'object') return 0;
  let updated = 0;
  ['shortVideos', 'fullVideos', 'youtubeVideos'].forEach(colKey => {
    const arr = Array.isArray(dataObj[colKey]) ? dataObj[colKey] : [];
    arr.forEach(v => {
      if (!v || typeof v !== 'object' || v.manualNoTime) return;
      const curTime = typeof extractVideoTimePart === 'function'
        ? extractVideoTimePart(v)
        : String(v.time || '').trim();
      if (curTime) return;
      const decoded = decodeXSnowflakePostJst(v.url);
      if (!decoded || !decoded.time) return;
      const vy = Number(v.year) || 0;
      const vm = Number(v.month) || 0;
      const vd = Number(v.day) || 0;
      if (vy >= 2000 && vm >= 1 && vd >= 1) {
        const diffDays = Math.abs(Date.UTC(vy, vm - 1, vd) - Date.UTC(decoded.year, decoded.month - 1, decoded.day)) / 86400000;
        if (diffDays > 1.5) return;
      } else {
        v.year = decoded.year;
        v.month = decoded.month;
        v.day = decoded.day;
      }
      v.time = decoded.time;
      if (typeof syncVideoDateTimeFields === 'function') {
        syncVideoDateTimeFields(v);
      } else {
        const yStr = String(v.year);
        const mStr = String(v.month).padStart(2, '0');
        const dStr = String(v.day).padStart(2, '0');
        v.dateStr = `${yStr}/${mStr}/${dStr} ${decoded.time}`;
        v.sortKey = `${yStr}${mStr}${dStr}${decoded.time.replace(':', '')}`;
      }
      updated += 1;
    });
  });
  return updated;
}

function clearTransientSanitizeFlags(dataObj) {
  if (!dataObj || typeof dataObj !== 'object') return false;
  const hadTransient = !!(dataObj._repairedSingleTitlesCount || dataObj._restoredYoutubeAutoExclCount);
  delete dataObj._repairedSingleTitlesCount;
  delete dataObj._restoredYoutubeAutoExclCount;
  return hadTransient;
}

function isLocalEnvironment() {
  const proto = String((typeof location !== 'undefined' && location.protocol) || '').toLowerCase();
  if (proto === 'file:') return true;
  const host = String((typeof location !== 'undefined' && location.hostname) || '').toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    /^192\.168\./.test(host) ||
    /^10\./.test(host)
  );
}

function hasUnexportedLocalEdits() {
  try {
    return localStorage.getItem(UNEXPORTED_EDITS_KEY) === '1';
  } catch (e) {
    return false;
  }
}

function setHasUnexportedLocalEdits(flag) {
  try {
    if (flag) localStorage.setItem(UNEXPORTED_EDITS_KEY, '1');
    else localStorage.removeItem(UNEXPORTED_EDITS_KEY);
  } catch (e) {}
}

function computeLoadedDataSignature(dataObj) {
  if (!dataObj || typeof dataObj !== 'object') return '';
  const cols = ['streams', 'fullVideos', 'shortVideos', 'setlist', 'events', 'releases', 'records', 'notices', 'youtubeVideos'];
  const parts = cols.map(k => {
    const arr = Array.isArray(dataObj[k]) ? dataObj[k] : [];
    let maxSk = '';
    let exclCnt = 0;
    let urlCnt = 0;
    let urlChecksum = 0;
    let metaChecksum = 0;
    for (let i = 0; i < arr.length; i++) {
      const it = arr[i];
      if (!it) continue;
      const sk = String(it.sortKey || '');
      if (sk > maxSk) maxSk = sk;
      if (it.isExcluded || it.isError || it.isNotSung) exclCnt += 1;
      const u = typeof it.url === 'string' ? it.url.trim() : '';
      if (u) {
        urlCnt += 1;
        urlChecksum = (urlChecksum * 31 + u.length + u.charCodeAt(u.length - 1)) >>> 0;
      }
      const tm = typeof it.time === 'string' ? it.time.trim() : '';
      const th = typeof it.thumbUrl === 'string' ? it.thumbUrl.trim() : (typeof it.thumb === 'string' ? it.thumb.trim() : '');
      if (tm || th) {
        metaChecksum = (metaChecksum * 33 + sk.length + (tm ? tm.charCodeAt(tm.length - 1) : 0) + (th ? th.length : 0)) >>> 0;
      }
    }
    return `${k}:${arr.length}:${exclCnt}:${urlCnt}:${urlChecksum.toString(36)}:${metaChecksum.toString(36)}:${maxSk}`;
  });
  const smCnt = (dataObj.songMeta && typeof dataObj.songMeta === 'object') ? Object.keys(dataObj.songMeta).length : 0;
  let ssmSig = '0';
  if (dataObj.streamSeriesMeta && typeof dataObj.streamSeriesMeta === 'object') {
    const keys = Object.keys(dataObj.streamSeriesMeta).sort();
    let h = keys.length;
    keys.forEach(k => {
      const m = dataObj.streamSeriesMeta[k] || {};
      const s = `${k}:${m.hidden ? 1 : 0}:${m.category || ''}:${m.renamedTo || ''}`;
      for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    });
    ssmSig = `${keys.length}_${h.toString(36)}`;
  }
  let serExclCnt = 0;
  let serManualCnt = 0;
  (Array.isArray(dataObj.streams) ? dataObj.streams : []).forEach(s => {
    if (!s) return;
    if (s.seriesExcluded) serExclCnt += 1;
    if (s.series) serManualCnt += 1;
  });
  return `${parts.join('|')}|sm:${smCnt}|ssm:${ssmSig}:${serExclCnt}:${serManualCnt}`;
}

function mergeStreamAndRecordUrlsFromHosted(targetData, hostedData) {
  if (!targetData || !hostedData) return 0;
  let merged = 0;
  const normKeyTitle = str => String(str || '').normalize('NFKC').toLowerCase().replace(/[\s\u3000・･,，、.．~〜!！?？"'”’\-ー_()/【】\[\]「」『』…]+/g, '');

  const hostedStreams = Array.isArray(hostedData.streams) ? hostedData.streams : [];
  const localStreams = Array.isArray(targetData.streams) ? targetData.streams : [];
  if (hostedStreams.length > 0 && localStreams.length > 0) {
    const byUid = new Map();
    const bySkTitle = new Map();
    const bySkCounts = new Map();
    const bySkSingle = new Map();

    localStreams.forEach(ls => {
      if (!ls || typeof ls !== 'object') return;
      if (ls._uid) byUid.set(String(ls._uid), ls);
      const sk = String(ls.sortKey || '');
      const nt = normKeyTitle(ls.title);
      if (sk && nt) bySkTitle.set(`${sk}__${nt}`, ls);
      if (sk) {
        bySkCounts.set(sk, (bySkCounts.get(sk) || 0) + 1);
        bySkSingle.set(sk, ls);
      }
    });

    const byUrl = new Map();
    localStreams.forEach(ls => {
      const lu = ls && typeof ls.url === 'string' ? ls.url.trim() : '';
      if (lu) byUrl.set(lu, ls);
    });

    hostedStreams.forEach(hs => {
      if (!hs || typeof hs !== 'object') return;
      const hUrl = typeof hs.url === 'string' ? hs.url.trim() : '';
      const sk = String(hs.sortKey || '');
      const nt = normKeyTitle(hs.title);
      const loc =
        (hs._uid && byUid.get(String(hs._uid))) ||
        (hUrl && byUrl.get(hUrl)) ||
        (sk && nt && bySkTitle.get(`${sk}__${nt}`)) ||
        (sk && bySkCounts.get(sk) === 1 ? bySkSingle.get(sk) : null);
      if (loc) {
        if (hUrl && !String(loc.url || '').trim()) {
          loc.url = hUrl;
          merged += 1;
        }
        const hSec = Number(hs.seconds) || 0;
        const lSec = Number(loc.seconds) || 0;
        if (hSec > 0 && lSec === 0) {
          loc.year = hs.year;
          loc.month = hs.month;
          loc.day = hs.day;
          loc.hour = hs.hour;
          loc.dow = hs.dow;
          loc.dateStr = hs.dateStr;
          loc.sortKey = hs.sortKey;
          loc.seconds = hs.seconds;
          loc.hours = hs.hours;
          merged += 1;
        }
      } else if (hUrl) {
        const phIdx = localStreams.findIndex(ls =>
          ls && (Number(ls.seconds) || 0) === 0 && !String(ls.url || '').trim() &&
          String(ls.sortKey || '').slice(0, 8) === sk.slice(0, 8) &&
          normKeyTitle(ls.title) === nt
        );
        if (phIdx >= 0) {
          const ph = localStreams[phIdx];
          ph.year = hs.year; ph.month = hs.month; ph.day = hs.day; ph.hour = hs.hour; ph.dow = hs.dow;
          ph.dateStr = hs.dateStr; ph.sortKey = hs.sortKey;
          ph.seconds = hs.seconds; ph.hours = hs.hours; ph.url = hUrl;
          merged += 1;
        } else {
          localStreams.push(hs);
          if (hs._uid) byUid.set(String(hs._uid), hs);
          byUrl.set(hUrl, hs);
          if (targetData.loadedFlags) targetData.loadedFlags.streaming = true;
          merged += 1;
        }
      }
    });
  }

  ['events', 'releases'].forEach(colKey => {
    const hArr = Array.isArray(hostedData[colKey]) ? hostedData[colKey] : [];
    const lArr = Array.isArray(targetData[colKey]) ? targetData[colKey] : [];
    if (!hArr.length || !lArr.length) return;
    const lMap = new Map();
    lArr.forEach(it => {
      if (!it) return;
      if (it._uid) lMap.set(`uid:${it._uid}`, it);
      const skt = `${it.sortKey || ''}__${normKeyTitle(it.title)}`;
      if (!lMap.has(skt)) lMap.set(skt, it);
    });
    hArr.forEach(hit => {
      if (!hit || !String(hit.url || '').trim()) return;
      const loc = (hit._uid && lMap.get(`uid:${hit._uid}`)) || lMap.get(`${hit.sortKey || ''}__${normKeyTitle(hit.title)}`);
      if (loc && !String(loc.url || '').trim()) {
        loc.url = String(hit.url).trim();
        merged += 1;
      }
    });
  });

  if (hostedData.songMeta && typeof hostedData.songMeta === 'object' && !Array.isArray(hostedData.songMeta)) {
    if (!targetData.songMeta || typeof targetData.songMeta !== 'object' || Array.isArray(targetData.songMeta)) {
      targetData.songMeta = {};
    }
    Object.entries(hostedData.songMeta).forEach(([k, v]) => {
      if (k && v && !targetData.songMeta[k]) {
        targetData.songMeta[k] = v;
        merged += 1;
      }
    });
  }

  return merged;
}

function saveStateToLocal(isUserEdit = false) {
  try {
    if (appData.isSample) return;
    if (isUserEdit) {
      setHasUnexportedLocalEdits(true);
    }
    // 公開サイト（スマホ閲覧等）では未出力の編集作業中以外 localStorage にデータを保持せず、毎回サーバーの最新JSONを優先する
    if (!isLocalEnvironment() && !isUserEdit && !hasUnexportedLocalEdits()) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    const st = document.getElementById('autoSaveStatus');
    if (st) st.textContent = `自動保存済 (${new Date().toLocaleTimeString('ja-JP')})`;
  } catch (e) {
    console.warn('localStorage save skipped:', e);
  }
}

function loadStateFromLocal() {
  try {
    // 公開サイト（GitHub Pages等）で未保存の編集作業がない場合は、古いlocalStorageキャッシュを破棄して常にサーバーの最新JSONを読み込む
    if (!isLocalEnvironment() && !hasUnexportedLocalEdits()) {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      return false;
    }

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
        notices: parsed.notices || [],
        youtubeVideos: parsed.youtubeVideos || [],
        songMeta: parsed.songMeta || {},
        streamSeriesMeta: parsed.streamSeriesMeta || {},
        monthlyHighlights: parsed.monthlyHighlights || {},
        ignoredVariants: parsed.ignoredVariants || { song: [], collab: [], credit: [] }
      };
      sanitizeLoadedDataCollections(appData);
      const filledXTimes = backfillMissingXVideoPostTimes(appData);
      const hadTransient = clearTransientSanitizeFlags(appData);
      window.__LOADED_DATA_SIGNATURE__ = computeLoadedDataSignature(appData);
      if (hadTransient || filledXTimes > 0) saveStateToLocal(false);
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
    if (String((typeof location !== 'undefined' && location.protocol) || '').toLowerCase() === 'file:') return;

    // ローカルサーバー (localhost) で未出力の編集がない場合、bat実行等でディスク側の version.json (dataHash) が更新されていれば丸ごと最新JSONへ同期
    if (isLocalEnvironment() && !hasUnexportedLocalEdits()) {
      try {
        const vRes = await fetch(`./data/version.json?_cb=${Date.now()}`, { cache: 'no-store' });
        if (vRes.ok) {
          const vObj = await vRes.json();
          const diskHash = vObj && vObj.dataHash ? String(vObj.dataHash) : '';
          const lastSyncedHash = localStorage.getItem(LOCAL_SYNCED_DATA_HASH_KEY) || '';
          if (diskHash && (!lastSyncedHash || diskHash !== lastSyncedHash)) {
            const ok = await loadHostedDefaultData(true);
            if (ok) {
              localStorage.setItem(LOCAL_SYNCED_DATA_HASH_KEY, diskHash);
              localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
              if (typeof refreshYearSelectors === 'function') refreshYearSelectors();
              if (typeof updateLoadedStatusUI === 'function') updateLoadedStatusUI();
              if (typeof renderAll === 'function') renderAll();
              return;
            }
          }
        }
      } catch (e) {}
    }

    const res = await fetch(`./data/default_data.json?_cb=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', 'Pragma': 'no-cache' }
    });
    if (!res.ok) return;
    const hosted = await res.json();
    if (!hosted || typeof hosted !== 'object' || !appData || appData.isSample) return;

    const extractXPostId = rawUrl => {
      const m = String(rawUrl || '').match(/(?:x\.com|twitter\.com)\/(?:[^/\s]+\/status|i\/status|i\/web\/status)\/(\d+)/i);
      return m ? m[1] : '';
    };

    const getVideoIdentityKey = v => {
      if (!v || typeof v !== 'object') return '';
      const ytId = typeof extractYouTubeVideoId === 'function' ? extractYouTubeVideoId(v.url || '') : '';
      if (ytId) return `yt:${ytId}`;
      const nicoId = typeof extractNicoVideoIdWithPrefix === 'function' ? extractNicoVideoIdWithPrefix(v.url || '') : '';
      if (nicoId) return `nc:${nicoId}`;
      const xId = extractXPostId(v.url || '');
      if (xId) return `x:${xId}`;
      if (v._uid) return `uid:${v._uid}`;
      return `${String(v.sortKey || '').slice(0, 8)}__${v.title || ''}`;
    };

    let changed = 0;

    // 1) Full動画・Short動画：bat実行で新規追加された動画 ＆ 投稿時刻 (HH:MM) ＆ Full関連昇格を localStorage 側へ自動同期
    [['fullVideos', 'song'], ['shortVideos', 'short']].forEach(([colKey, flagKey]) => {
      const hostedArr = Array.isArray(hosted[colKey]) ? hosted[colKey] : [];
      if (!hostedArr.length) return;
      if (!Array.isArray(appData[colKey])) appData[colKey] = [];
      const localArr = appData[colKey];
      const localMap = new Map();
      localArr.forEach(lv => {
        const k = getVideoIdentityKey(lv);
        if (k) localMap.set(k, lv);
      });
      hostedArr.forEach(hv => {
        if (!hv || typeof hv !== 'object') return;
        const k = getVideoIdentityKey(hv);
        const loc = k ? localMap.get(k) : null;
        if (!loc) {
          localArr.push(hv);
          if (k) localMap.set(k, hv);
          if (appData.loadedFlags) appData.loadedFlags[flagKey] = true;
          changed += 1;
          return;
        }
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
        if (colKey === 'shortVideos' && hv.category === 'Full関連' && loc.category === 'Shortのみ') {
          loc.category = 'Full関連';
          changed += 1;
        }
        if (hv.origUrl && !loc.origUrl) {
          loc.origUrl = hv.origUrl;
          changed += 1;
        }
        if (hv.thumbUrl && !String(loc.thumbUrl || '').trim()) {
          loc.thumbUrl = hv.thumbUrl;
          if (hv.thumbPos && !loc.thumbPos) loc.thumbPos = hv.thumbPos;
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
          if (hv.thumbUrl && !String(loc.thumbUrl || '').trim()) {
            loc.thumbUrl = hv.thumbUrl;
            if (hv.thumbPos && !loc.thumbPos) loc.thumbPos = hv.thumbPos;
            changed += 1;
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

    changed += mergeStreamAndRecordUrlsFromHosted(appData, hosted);

    if (!isLocalEnvironment() && hasUnexportedLocalEdits()) {
      const tempHosted = {
        ...hosted,
        fullVideos: Array.isArray(hosted.fullVideos) ? hosted.fullVideos : [],
        setlist: Array.isArray(hosted.setlist) ? hosted.setlist : []
      };
      sanitizeLoadedDataCollections(tempHosted);
      if (computeLoadedDataSignature(appData) === computeLoadedDataSignature(tempHosted)) {
        setHasUnexportedLocalEdits(false);
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      }
    }

    if (changed > 0) {
      sanitizeLoadedDataCollections(appData);
      clearTransientSanitizeFlags(appData);
      window.__LOADED_DATA_SIGNATURE__ = computeLoadedDataSignature(appData);
      saveStateToLocal(false);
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
    setHasUnexportedLocalEdits(false);
    if (isLocalEnvironment() && !appData.isSample) {
      try { localStorage.setItem(STORAGE_KEY, jsonStr); } catch (e) {}
    } else {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    }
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
    const verToken = (typeof window !== 'undefined' && (window.__REMOTE_DATA_HASH__ || window.__APP_BUILD_VERSION__)) || '';
    const qs = verToken ? `v=${encodeURIComponent(verToken)}&_cb=${Date.now()}` : `_cb=${Date.now()}`;
    const res = await fetch(`./data/default_data.json?${qs}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache'
      }
    });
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
      (parsed.notices || []).length +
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
        notice: (parsed.notices || []).length > 0,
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
      notices: parsed.notices || [],
      youtubeVideos: parsed.youtubeVideos || [],
      songMeta: parsed.songMeta || {},
      streamSeriesMeta: parsed.streamSeriesMeta || {},
      monthlyHighlights: parsed.monthlyHighlights || {},
      ignoredVariants: parsed.ignoredVariants || { song: [], collab: [], credit: [] }
    };
    sanitizeLoadedDataCollections(appData);
    backfillMissingXVideoPostTimes(appData);
    clearTransientSanitizeFlags(appData);
    window.__LOADED_DATA_SIGNATURE__ = computeLoadedDataSignature(appData);
    if (typeof window !== 'undefined' && window.__REMOTE_DATA_HASH__) {
      window.__LOADED_DATA_HASH__ = String(window.__REMOTE_DATA_HASH__);
      if (isLocalEnvironment()) {
        try { localStorage.setItem(LOCAL_SYNCED_DATA_HASH_KEY, String(window.__REMOTE_DATA_HASH__)); } catch (e) {}
      }
    }
    if (!isLocalEnvironment() && !hasUnexportedLocalEdits()) {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    }
    return true;
  } catch (e) {
    // ローカル file:// 直接起動時などは静かにスキップ
    return false;
  }
}

async function reloadHostedDefaultData() {
  setHasUnexportedLocalEdits(false);
  try {
    if (/^https?:$/i.test(String(location.protocol || ''))) {
      const vRes = await fetch(`./data/version.json?_cb=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', 'Pragma': 'no-cache' }
      });
      if (vRes.ok) {
        const vInfo = await vRes.json();
        if (vInfo && vInfo.dataHash) window.__REMOTE_DATA_HASH__ = String(vInfo.dataHash);
        if (
          vInfo &&
          vInfo.version &&
          window.__APP_BUILD_VERSION__ &&
          String(vInfo.version) !== String(window.__APP_BUILD_VERSION__) &&
          typeof window.__triggerHardVersionReload === 'function'
        ) {
          if (window.__triggerHardVersionReload(String(vInfo.version), true)) return;
        }
      }
    }
  } catch (e) {}

  const ok = await loadHostedDefaultData(true);
  if (ok) {
    selectedSetlistTypes.clear();
    if (isLocalEnvironment()) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appData)); } catch (e) {}
    } else {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    }
    refreshYearSelectors();
    updateLoadedStatusUI();
    renderAll();
    showToast('🔄 最新データ（default_data.json）を読み込みました');
  } else {
    showToast('⚠️ ./data/default_data.json にデータが見つかりません');
  }
}

// -------------------------------------------------------------------------
// 4-A2. スマホ・ブラウザ復帰時の古いキャッシュ検知＆自動スーパーリフレッシュ
// -------------------------------------------------------------------------
let _lastRemoteFreshnessCheckAt = 0;
let _remoteFreshnessCheckInFlight = false;

async function checkRemoteBuildAndDataFreshness(opts = {}) {
  const isResume = !!opts.isResume;
  const forceDataCheck = !!opts.forceDataCheck;
  if (_remoteFreshnessCheckInFlight) return;
  if (!/^https?:$/i.test(String((typeof location !== 'undefined' && location.protocol) || ''))) return;

  const now = Date.now();
  if (isResume && !forceDataCheck && now - _lastRemoteFreshnessCheckAt < 15000) return;
  _lastRemoteFreshnessCheckAt = now;
  _remoteFreshnessCheckInFlight = true;

  try {
    let remoteVer = '';
    let remoteDataHash = '';
    try {
      const vRes = await fetch(`./data/version.json?_cb=${now}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', 'Pragma': 'no-cache' }
      });
      if (vRes.ok) {
        const vObj = await vRes.json();
        if (vObj && typeof vObj === 'object') {
          remoteVer = String(vObj.version || '').trim();
          remoteDataHash = String(vObj.dataHash || '').trim();
          if (remoteDataHash) window.__REMOTE_DATA_HASH__ = remoteDataHash;
        }
      }
    } catch (e) {}

    // 1) HTML / JS / CSS のビルドバージョンがサーバー側より古い場合はキャッシュ回避パラメータ付きで即リロード
    if (
      remoteVer &&
      typeof window !== 'undefined' &&
      window.__APP_BUILD_VERSION__ &&
      remoteVer !== String(window.__APP_BUILD_VERSION__)
    ) {
      if (typeof window.__triggerHardVersionReload === 'function') {
        const redirected = window.__triggerHardVersionReload(remoteVer, false);
        if (redirected) return;
      }
    }

    // 2) タブ復帰時・bfcache復元時、または dataHash が変化していた場合は最新 default_data.json を再取得して画面を更新
    const hashDiffers = !!(remoteDataHash && window.__LOADED_DATA_HASH__ && remoteDataHash !== String(window.__LOADED_DATA_HASH__));
    const missingInitialHash = !!(remoteDataHash && !window.__LOADED_DATA_HASH__);
    if (missingInitialHash && !isResume && !forceDataCheck) {
      window.__LOADED_DATA_HASH__ = remoteDataHash;
      return;
    }

    if (hashDiffers || forceDataCheck || (isResume && !remoteDataHash)) {
      if (hasUnexportedLocalEdits()) {
        if (remoteDataHash) window.__LOADED_DATA_HASH__ = remoteDataHash;
        await syncYoutubeFromHostedJsonIfRicher();
        return;
      }
      if (isLocalEnvironment() && !hashDiffers && !forceDataCheck) return;
      const prevSig = window.__LOADED_DATA_SIGNATURE__ || '';
      const ok = await loadHostedDefaultData(true);
      if (remoteDataHash) window.__LOADED_DATA_HASH__ = remoteDataHash;
      if (ok && (window.__LOADED_DATA_SIGNATURE__ !== prevSig || forceDataCheck)) {
        if (typeof refreshYearSelectors === 'function') refreshYearSelectors();
        if (typeof updateLoadedStatusUI === 'function') updateLoadedStatusUI();
        if (typeof renderAll === 'function') renderAll();
      }
    }
  } finally {
    _remoteFreshnessCheckInFlight = false;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pageshow', (ev) => {
    if (ev && ev.persisted) {
      checkRemoteBuildAndDataFreshness({ isResume: true, forceDataCheck: true });
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkRemoteBuildAndDataFreshness({ isResume: true });
    }
  });
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      checkRemoteBuildAndDataFreshness({ isResume: false });
    }, 600);
  });
}

// =========================================================================
// 4-B. 埋め込み画像の外部ファイル分離（作業フォルダ直接保存 ＆ ZIP出力）
// =========================================================================
let cachedProjectDirHandle = null;

function countEmbeddedThumbsInData(dataObj) {
  let cnt = 0;
  ['streams', 'events', 'releases', 'records', 'notices', 'youtubeVideos', 'fullVideos', 'shortVideos'].forEach(key => {
    (dataObj && Array.isArray(dataObj[key]) ? dataObj[key] : []).forEach(item => {
      if (!item || typeof item !== 'object') return;
      ['thumb', 'thumbUrl'].forEach(field => {
        if (typeof item[field] === 'string' && item[field].startsWith('data:image/')) {
          cnt += 1;
        }
      });
    });
  });
  if (dataObj && dataObj.monthlyHighlights && typeof dataObj.monthlyHighlights === 'object') {
    Object.values(dataObj.monthlyHighlights).forEach(entry => {
      (entry && Array.isArray(entry.images) ? entry.images : []).forEach(im => {
        if (im && typeof im.src === 'string' && im.src.startsWith('data:image/')) cnt += 1;
      });
    });
  }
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
  processAnyField(cloned.notices, 'ntc');
  processAnyField(cloned.youtubeVideos, 'yt');

  if (cloned.monthlyHighlights && typeof cloned.monthlyHighlights === 'object') {
    Object.entries(cloned.monthlyHighlights).forEach(([ymKey, entry]) => {
      if (!entry || !Array.isArray(entry.images)) return;
      const yearStr = String(ymKey.split('-')[0] || 'unknown').replace(/[^0-9A-Za-z_-]/g, '') || 'unknown';
      const cleanYm = String(ymKey).replace(/[^0-9A-Za-z_-]/g, '') || 'ym';
      entry.images.forEach((im, idx) => {
        if (!im || typeof im.src !== 'string' || !im.src.startsWith('data:image/')) return;
        const parsed = parseImageDataUrlToBytes(im.src);
        if (!parsed) return;
        let relPath = `images/thumbs/${yearStr}/hl_${cleanYm}_${idx + 1}.${parsed.ext}`;
        let seq = 2;
        while (usedPaths.has(relPath)) {
          relPath = `images/thumbs/${yearStr}/hl_${cleanYm}_${idx + 1}_${seq}.${parsed.ext}`;
          seq += 1;
        }
        usedPaths.add(relPath);
        im.src = `./${relPath}`;
        imageFiles.push({
          relPath,
          parts: ['images', 'thumbs', yearStr, relPath.split('/').pop()],
          bytes: parsed.bytes
        });
      });
    });
  }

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

    if (/^https?:$/i.test(String(location.protocol || ''))) {
      try {
        const hRes = await fetch(`./data/default_data.json?_cb=${Date.now()}`, { cache: 'no-store' });
        if (hRes.ok) {
          const diskJson = await hRes.json();
          mergeStreamAndRecordUrlsFromHosted(appData, diskJson);
          [['fullVideos', 'song'], ['shortVideos', 'short'], ['youtubeVideos', 'youtube']].forEach(([colKey, flagKey]) => {
            const dArr = Array.isArray(diskJson[colKey]) ? diskJson[colKey] : [];
            if (!dArr.length) return;
            if (!Array.isArray(appData[colKey])) appData[colKey] = [];
            const getDiskMergeKey = v => {
              if (!v) return '';
              const yt = typeof extractYouTubeVideoId === 'function' && extractYouTubeVideoId(v.url);
              if (yt) return `yt:${yt}`;
              const xm = String(v.url || '').match(/(?:x\.com|twitter\.com)\/(?:[^/\s]+\/status|i\/status|i\/web\/status)\/(\d+)/i);
              if (xm) return `x:${xm[1]}`;
              return v._uid ? `uid:${v._uid}` : '';
            };
            const existMap = new Map();
            appData[colKey].forEach(v => {
              const k = getDiskMergeKey(v);
              if (k) existMap.set(k, v);
              if (v && v._uid) existMap.set(`uid:${v._uid}`, v);
            });
            dArr.forEach(dv => {
              const key = getDiskMergeKey(dv);
              const existing = (key && existMap.get(key)) || (dv && dv._uid && existMap.get(`uid:${dv._uid}`)) || null;
              if (dv && key && !existing) {
                appData[colKey].push(dv);
                existMap.set(key, dv);
                if (appData.loadedFlags) appData.loadedFlags[flagKey] = true;
              } else if (existing && dv) {
                if (dv.thumbUrl && !String(existing.thumbUrl || '').trim()) {
                  existing.thumbUrl = dv.thumbUrl;
                  if (dv.thumbPos && !existing.thumbPos) existing.thumbPos = dv.thumbPos;
                }
                const dTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(dv) : String(dv.time || '').trim();
                const eTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(existing) : String(existing.time || '').trim();
                if (dTime && !eTime && !existing.manualNoTime) {
                  existing.time = dTime;
                  if (typeof syncVideoDateTimeFields === 'function') syncVideoDateTimeFields(existing);
                }
              }
            });
          });
        }
      } catch (e) {}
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
    setHasUnexportedLocalEdits(false);
    if (isLocalEnvironment()) {
      try { localStorage.setItem(STORAGE_KEY, plan.jsonStr); } catch (e) {}
    }
    showToast(`📂 保存完了！画像${plan.imageFiles.length}枚を分離＋軽量JSONを書き込みました`);
  } catch (err) {
    if (err && err.name === 'AbortError') return; // ユーザーがキャンセル
    console.error('Direct folder save failed:', err);
    cachedProjectDirHandle = null;
    showToast('⚠️ フォルダへの直接保存に失敗しました（フォルダ選択やアクセス権限を確認してください）');
  }
}
