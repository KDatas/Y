// =========================================================================
// 4. アプリケーション状態管理＆JSON自動保存・復元
// =========================================================================
const STORAGE_KEY = 'yukimi_activity_report_state_v2';
const UNEXPORTED_EDITS_KEY = 'yukimi_has_unexported_edits_v1';
const LOCAL_SYNCED_DATA_HASH_KEY = 'yukimi_local_synced_data_hash_v1';
const CUSTOM_FIELD_OPTIONS_KEY = 'yukimi_custom_field_options_v1';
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
  streamGroupMeta: {},
  monthlyHighlights: {},
  ignoredVariants: { song: [], collab: [], credit: [] },
  customFieldOptions: {}
};

function resolveCurrentCalendarDefaultYear() {
  const currentY = new Date().getFullYear();
  const avail = (typeof getAvailableYears === 'function' ? getAvailableYears() : [])
    .map(Number)
    .filter(Number.isFinite);
  if (!avail.length || avail.includes(currentY)) return currentY;
  const pastOrCur = avail.filter(y => y <= currentY);
  return pastOrCur.length > 0 ? Math.max(...pastOrCur) : Math.max(...avail);
}

let selectedYear = String(new Date().getFullYear());
let activeTab = 'overview';
let overviewSubMode = 'monthly';     // 'monthly' (月別推移) | 'compare' (年度比較) | 'history' (歴代推移)
let overviewChartMode = 'compare';
let radarScaleMode = 'all';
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
  let hadTransient = !!(dataObj._repairedSingleTitlesCount || dataObj._restoredYoutubeAutoExclCount);
  delete dataObj._repairedSingleTitlesCount;
  delete dataObj._restoredYoutubeAutoExclCount;
  if (Array.isArray(dataObj.streams)) {
    dataObj.streams.forEach(s => {
      if (s && (s._localArcEdited || s._maskedLinkCont)) {
        delete s._localArcEdited;
        delete s._maskedLinkCont;
        hadTransient = true;
      }
    });
  }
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

function normalizeCustomFieldOptionsMap(rawMap) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  Object.entries(rawMap).forEach(([scopeKey, val]) => {
    const sk = String(scopeKey || '').trim();
    if (!sk || !val || typeof val !== 'object') return;
    const added = Array.from(new Set((Array.isArray(val.added) ? val.added : []).map(x => String(x || '').trim()).filter(Boolean)));
    const removed = Array.from(new Set((Array.isArray(val.removed) ? val.removed : []).map(x => String(x || '').trim()).filter(Boolean)))
      .filter(x => !added.includes(x));
    if (added.length > 0 || removed.length > 0) {
      out[sk] = { added, removed };
    }
  });
  return out;
}

function syncCustomFieldOptionsWithLocalStorage(targetData, preferLocalOverlay = true) {
  if (!targetData || typeof targetData !== 'object') return;
  const fromData = normalizeCustomFieldOptionsMap(targetData.customFieldOptions);
  let fromLs = {};
  try {
    const rawLs = localStorage.getItem(CUSTOM_FIELD_OPTIONS_KEY);
    if (rawLs) fromLs = normalizeCustomFieldOptionsMap(JSON.parse(rawLs));
  } catch (e) {}

  const merged = { ...fromData };
  if (preferLocalOverlay) {
    Object.entries(fromLs).forEach(([sk, cfg]) => {
      if (!merged[sk]) {
        merged[sk] = { added: cfg.added.slice(), removed: cfg.removed.slice() };
      } else {
        const addSet = new Set([...(merged[sk].added || []), ...(cfg.added || [])]);
        const remSet = new Set([...(merged[sk].removed || []), ...(cfg.removed || [])]);
        addSet.forEach(v => remSet.delete(v));
        merged[sk] = { added: Array.from(addSet), removed: Array.from(remSet) };
      }
    });
  }
  targetData.customFieldOptions = normalizeCustomFieldOptionsMap(merged);
  try {
    if (Object.keys(targetData.customFieldOptions).length > 0) {
      localStorage.setItem(CUSTOM_FIELD_OPTIONS_KEY, JSON.stringify(targetData.customFieldOptions));
    }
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
      if (k === 'releases' && Array.isArray(it.tracks)) {
        for (let ti = 0; ti < it.tracks.length; ti++) {
          const tr = it.tracks[ti];
          if (!tr) continue;
          if (tr.isNotSung) exclCnt += 1;
          metaChecksum = (metaChecksum * 31 + (tr.title ? tr.title.length : 0) + (tr.isCdOnly ? 7 : 0) + (tr.isNotSung ? 13 : 0) + (tr.comment ? tr.comment.length : 0)) >>> 0;
        }
      }
      const u = typeof it.url === 'string' ? it.url.trim() : '';
      if (u) {
        urlCnt += 1;
        urlChecksum = (urlChecksum * 31 + u.length + u.charCodeAt(u.length - 1)) >>> 0;
      }
      const tm = typeof it.time === 'string' ? it.time.trim() : '';
      const th = typeof it.thumbUrl === 'string' ? it.thumbUrl.trim() : (typeof it.thumb === 'string' ? it.thumb.trim() : '');
      const arcSt = typeof it.archiveStatus === 'string' ? it.archiveStatus.trim() : '';
      if (tm || th || arcSt) {
        metaChecksum = (metaChecksum * 33 + sk.length + (tm ? tm.charCodeAt(tm.length - 1) : 0) + (th ? th.length : 0) + (arcSt ? arcSt.charCodeAt(0) * 7 : 0)) >>> 0;
      }
    }
    return `${k}:${arr.length}:${exclCnt}:${urlCnt}:${urlChecksum.toString(36)}:${metaChecksum.toString(36)}:${maxSk}`;
  });
  let smSig = '0';
  if (dataObj.songMeta && typeof dataObj.songMeta === 'object') {
    const smKeys = Object.keys(dataObj.songMeta).sort();
    let smh = smKeys.length;
    smKeys.forEach(k => {
      const v = dataObj.songMeta[k];
      const u = typeof v === 'string' ? v : ((v && typeof v === 'object' && v.origUrl) ? String(v.origUrl) : JSON.stringify(v || ''));
      const s = `${k}=${u}`;
      for (let i = 0; i < s.length; i++) smh = (smh * 31 + s.charCodeAt(i)) >>> 0;
    });
    smSig = `${smKeys.length}_${smh.toString(36)}`;
  }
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
  let cfoSig = '0';
  if (dataObj.customFieldOptions && typeof dataObj.customFieldOptions === 'object') {
    const cKeys = Object.keys(dataObj.customFieldOptions).sort();
    let ch = cKeys.length;
    cKeys.forEach(k => {
      const m = dataObj.customFieldOptions[k] || {};
      const aStr = Array.isArray(m.added) ? m.added.join(',') : '';
      const rStr = Array.isArray(m.removed) ? m.removed.join(',') : '';
      const s = `${k}+${aStr}-${rStr}`;
      for (let i = 0; i < s.length; i++) ch = (ch * 31 + s.charCodeAt(i)) >>> 0;
    });
    cfoSig = `${cKeys.length}_${ch.toString(36)}`;
  }
  let sgmSig = '0';
  if (dataObj.streamGroupMeta && typeof dataObj.streamGroupMeta === 'object') {
    const gKeys = Object.keys(dataObj.streamGroupMeta).sort();
    let gh = gKeys.length;
    gKeys.forEach(k => {
      const m = dataObj.streamGroupMeta[k] || {};
      const s = `${k}:${m.hidden ? 1 : 0}:${m.renamedTo || ''}`;
      for (let i = 0; i < s.length; i++) gh = (gh * 31 + s.charCodeAt(i)) >>> 0;
    });
    sgmSig = `${gKeys.length}_${gh.toString(36)}`;
  }
  let serExclCnt = 0;
  let serManualCnt = 0;
  let grpManualCnt = 0;
  (Array.isArray(dataObj.streams) ? dataObj.streams : []).forEach(s => {
    if (!s) return;
    if (s.seriesExcluded) serExclCnt += 1;
    if (Array.isArray(s.seriesList) && s.seriesList.length) serManualCnt += s.seriesList.length;
    else if (s.series) serManualCnt += 1;
    if (s.groupExcluded) grpManualCnt += 17;
    if (Array.isArray(s.groups) && s.groups.length) grpManualCnt += s.groups.length;
  });
  return `${parts.join('|')}|sm:${smSig}|ssm:${ssmSig}:${serExclCnt}:${serManualCnt}|sgm:${sgmSig}:${grpManualCnt}|cfo:${cfoSig}`;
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
        const hArcSt = typeof hs.archiveStatus === 'string' ? hs.archiveStatus.trim() : '';
        const lArcSt = typeof loc.archiveStatus === 'string' ? loc.archiveStatus.trim() : '';
        if (!loc._localArcEdited && hArcSt !== lArcSt) {
          if (hArcSt) loc.archiveStatus = hArcSt;
          else delete loc.archiveStatus;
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
    const clearedKeys = (typeof window !== 'undefined' && window.__clearedSongMetaKeys instanceof Set)
      ? window.__clearedSongMetaKeys
      : null;
    Object.entries(hostedData.songMeta).forEach(([k, v]) => {
      if (!k || !v || targetData.songMeta[k]) return;
      const normK = normKeyTitle(k);
      if (clearedKeys && (clearedKeys.has(k) || (normK && clearedKeys.has(normK)))) return;
      targetData.songMeta[k] = v;
      merged += 1;
    });
  }

  return merged;
}

function saveStateToLocal(isUserEdit = false) {
  try {
    if (appData && appData.customFieldOptions && typeof appData.customFieldOptions === 'object') {
      appData.customFieldOptions = normalizeCustomFieldOptionsMap(appData.customFieldOptions);
      localStorage.setItem(CUSTOM_FIELD_OPTIONS_KEY, JSON.stringify(appData.customFieldOptions));
    }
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
        streamGroupMeta: parsed.streamGroupMeta || {},
        monthlyHighlights: parsed.monthlyHighlights || {},
        ignoredVariants: parsed.ignoredVariants || { song: [], collab: [], credit: [] },
        customFieldOptions: normalizeCustomFieldOptionsMap(parsed.customFieldOptions)
      };
      syncCustomFieldOptionsWithLocalStorage(appData, true);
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
        if (hv.origUrl && !loc.origUrl && !loc.manualNoOrigUrl) {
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
      streamGroupMeta: parsed.streamGroupMeta || {},
      monthlyHighlights: parsed.monthlyHighlights || {},
      ignoredVariants: parsed.ignoredVariants || { song: [], collab: [], credit: [] },
      customFieldOptions: normalizeCustomFieldOptionsMap(parsed.customFieldOptions)
    };
    syncCustomFieldOptionsWithLocalStorage(appData, isLocalEnvironment() || hasUnexportedLocalEdits());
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

// -------------------------------------------------------------------------
// 4-C. SHA-256 ハッシュ計算 ＆ data/version.json 自動更新
// -------------------------------------------------------------------------
function sha256HexPureJsFallback(bytes) {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  const msgLen = bytes.length;
  const bitLenHi = Math.floor((msgLen * 8) / 0x100000000);
  const bitLenLo = (msgLen * 8) >>> 0;
  const padLen = ((msgLen + 9 + 63) & ~63);
  const buf = new Uint8Array(padLen);
  buf.set(bytes);
  buf[msgLen] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(padLen - 8, bitLenHi, false);
  dv.setUint32(padLen - 4, bitLenLo, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const W = new Uint32Array(64);

  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ ((~e) & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map(v => v.toString(16).padStart(8, '0')).join('');
}

async function computeSha256Hex(uint8Bytes) {
  const bytes = uint8Bytes instanceof Uint8Array ? uint8Bytes : new Uint8Array(uint8Bytes);
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    try {
      const digestBuf = await crypto.subtle.digest('SHA-256', bytes);
      const arr = new Uint8Array(digestBuf);
      let hex = '';
      for (let i = 0; i < arr.length; i++) hex += arr[i].toString(16).padStart(2, '0');
      return hex;
    } catch (e) {}
  }
  return sha256HexPureJsFallback(bytes);
}

function formatCurrentJstVersionMeta() {
  const nowJstMs = Date.now() + 9 * 3600 * 1000;
  const d = new Date(nowJstMs);
  const Y = d.getUTCFullYear();
  const M = String(d.getUTCMonth() + 1).padStart(2, '0');
  const D = String(d.getUTCDate()).padStart(2, '0');
  const h = String(d.getUTCHours()).padStart(2, '0');
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  const s = String(d.getUTCSeconds()).padStart(2, '0');
  return {
    stamp14: `${Y}${M}${D}${h}${m}${s}`,
    isoJst: `${Y}-${M}-${D}T${h}:${m}:${s}+09:00`
  };
}

async function readTextFileFromDirHandleIfPresent(rootDirHandle, pathParts) {
  try {
    let dir = rootDirHandle;
    for (let i = 0; i < pathParts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(pathParts[i], { create: false });
    }
    const fh = await dir.getFileHandle(pathParts[pathParts.length - 1], { create: false });
    const file = await fh.getFile();
    return await file.text();
  } catch (e) {
    return '';
  }
}

async function computeProjectCodeHashFromDirHandle(rootDirHandle) {
  const chunks = [];
  let totalLen = 0;
  const enc = new TextEncoder();

  async function walkCodeDir(dirHandle, relPrefix) {
    const entries = [];
    for await (const [name, handle] of dirHandle.entries()) {
      entries.push([name, handle]);
    }
    entries.sort((a, b) => (a[0] < b[0] ? -1 : (a[0] > b[0] ? 1 : 0)));

    for (const [name, handle] of entries) {
      if (name.startsWith('.') || name === '_unused_thumbs' || name === 'images' || name === 'data' || name === 'node_modules') {
        continue;
      }
      const rel = relPrefix ? `${relPrefix}/${name}` : name;
      if (handle.kind === 'directory') {
        await walkCodeDir(handle, rel);
      } else if (handle.kind === 'file' && /\.(?:html|css|js)$/i.test(name)) {
        const f = await handle.getFile();
        const relBytes = enc.encode(rel);
        const fBytes = new Uint8Array(await f.arrayBuffer());
        chunks.push(relBytes, fBytes);
        totalLen += relBytes.length + fBytes.length;
      }
    }
  }

  try {
    await walkCodeDir(rootDirHandle, '');
    if (!totalLen) return '';
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    return (await computeSha256Hex(merged)).slice(0, 12);
  } catch (e) {
    return '';
  }
}

async function buildAndWriteUpdatedVersionJson(dirHandle, dataJsonBytes) {
  const dataHash = (await computeSha256Hex(dataJsonBytes)).slice(0, 12);
  const jstNow = formatCurrentJstVersionMeta();

  let existingVerObj = {};
  const rawVerTxt = await readTextFileFromDirHandleIfPresent(dirHandle, ['data', 'version.json']);
  if (rawVerTxt) {
    try { existingVerObj = JSON.parse(rawVerTxt) || {}; } catch (e) {}
  } else if (/^https?:$/i.test(String((typeof location !== 'undefined' && location.protocol) || ''))) {
    try {
      const vr = await fetch(`./data/version.json?_cb=${Date.now()}`, { cache: 'no-store' });
      if (vr.ok) existingVerObj = (await vr.json()) || {};
    } catch (e) {}
  }

  // index.html 側の app-build-version と一致させておくことで、データのみ更新時の不要なHTMLハードリロードを防止しつつ dataHash で即時データ更新を検知させる
  let diskHtmlBuildVer = '';
  const indexHtmlTxt = await readTextFileFromDirHandleIfPresent(dirHandle, ['index.html']);
  if (indexHtmlTxt) {
    const m = indexHtmlTxt.match(/<meta\s+name="app-build-version"\s+content="([^"]+)"/i) ||
              indexHtmlTxt.match(/window\.__APP_BUILD_VERSION__\s*=\s*'([^']+)'/);
    if (m && m[1]) diskHtmlBuildVer = String(m[1]).trim();
  }

  const versionStr =
    diskHtmlBuildVer ||
    String(existingVerObj.version || '').trim() ||
    String((typeof window !== 'undefined' && window.__APP_BUILD_VERSION__) || '').trim() ||
    jstNow.stamp14;

  let codeHash = String(existingVerObj.codeHash || '').trim();
  if (!codeHash) {
    codeHash = (await computeProjectCodeHashFromDirHandle(dirHandle)) || '000000000000';
  }

  const contentHashInput = new TextEncoder().encode(`${dataHash}:${codeHash}`);
  const contentHash = (await computeSha256Hex(contentHashInput)).slice(0, 12);

  const verObj = {
    version: versionStr,
    dataHash,
    codeHash,
    contentHash,
    updatedAt: jstNow.isoJst
  };

  const verBytes = new TextEncoder().encode(JSON.stringify(verObj) + '\n');
  await writeBytesToSubPath(dirHandle, ['data', 'version.json'], verBytes);
  return verObj;
}

// -------------------------------------------------------------------------
// 4-D. 未使用サムネイル画像（孤立ファイル）の自動診断・一覧確認・退避／削除
// -------------------------------------------------------------------------
const THUMB_IMAGE_EXT_RE = /\.(?:webp|jpe?g|png|gif|avif|svg)$/i;
let _lastUnusedThumbsScan = null; // { dirHandle, unusedItems: [...], usedCount, usedBytes, totalUnusedBytes }
const _unusedThumbsSelectedPaths = new Set();
let _unusedThumbsPreviewUrls = [];

function normalizeThumbRelPathForMatch(rawVal) {
  if (!rawVal || typeof rawVal !== 'string') return '';
  let s = rawVal.trim();
  if (!s || s.startsWith('data:')) return '';
  s = s.replace(/\\/g, '/');
  try { s = decodeURIComponent(s); } catch (e) {}
  s = s.split('?')[0].split('#')[0].trim();
  while (s.startsWith('./')) s = s.slice(2);
  s = s.replace(/^\/+/, '');
  if (/^images\/thumbs\//i.test(s)) {
    const parts = s.split('/').filter(p => p && p !== '.');
    if (parts.length >= 3) return `images/thumbs/${parts.slice(2).join('/')}`;
  }
  const m = s.match(/images\/thumbs\/[^?#"'\s\\]+/i);
  if (m) {
    const parts = m[0].replace(/\\/g, '/').split('/').filter(p => p && p !== '.');
    if (parts.length >= 3) return `images/thumbs/${parts.slice(2).join('/')}`;
  }
  return '';
}

function collectReferencedThumbRelPathsSet(dataObj) {
  const lowerSet = new Set();
  const walk = (node) => {
    if (!node) return;
    if (typeof node === 'string') {
      const norm = normalizeThumbRelPathForMatch(node);
      if (norm) lowerSet.add(norm.toLowerCase());
      return;
    }
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) walk(node[i]);
      return;
    }
    if (typeof node === 'object') {
      const vals = Object.values(node);
      for (let i = 0; i < vals.length; i++) walk(vals[i]);
    }
  };
  walk(dataObj);
  return lowerSet;
}

function formatBytesCompactLabel(bytes) {
  const b = Math.max(0, Number(bytes) || 0);
  if (b === 0) return '0 KB';
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(b / 1024)).toLocaleString('ja-JP')} KB`;
}

function updateUnusedThumbCountBadgeUI() {
  const badge = document.getElementById('unusedThumbCountBadge');
  if (!badge) return;
  if (_lastUnusedThumbsScan && _lastUnusedThumbsScan.unusedItems.length > 0) {
    const n = _lastUnusedThumbsScan.unusedItems.length;
    const sz = formatBytesCompactLabel(_lastUnusedThumbsScan.totalUnusedBytes);
    badge.textContent = `未使用サムネ：${n}枚 (${sz}) · 整理`;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

async function ensureProjectDirectoryHandle() {
  const canUseDirPicker = typeof window.showDirectoryPicker === 'function' && window.isSecureContext;
  if (!canUseDirPicker) {
    showToast('⚠️ この開き方ではフォルダ操作に対応していません（localhost または「データ取得・管理.bat」をご利用ください）');
    return null;
  }
  let dirHandle = cachedProjectDirHandle;
  if (dirHandle) {
    try {
      let perm = await dirHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') perm = await dirHandle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') dirHandle = null;
    } catch (e) {
      dirHandle = null;
    }
  }
  if (!dirHandle) {
    dirHandle = await window.showDirectoryPicker({
      id: 'yukimi-report-project-dir',
      mode: 'readwrite'
    });
    let looksLikeProject = false;
    try { await dirHandle.getFileHandle('index.html'); looksLikeProject = true; } catch (e) {}
    if (!looksLikeProject) {
      try { await dirHandle.getDirectoryHandle('data'); looksLikeProject = true; } catch (e) {}
    }
    if (!looksLikeProject) {
      const ok = window.confirm(`選択されたフォルダ「${dirHandle.name}」には index.html や data フォルダが見当たりません。\nこのまま続行しますか？`);
      if (!ok) return null;
    }
    cachedProjectDirHandle = dirHandle;
  }
  return dirHandle;
}

async function scanUnusedThumbsInProjectDir(dirHandle, primaryDataObj, extraDataObj = null) {
  const refsLower = collectReferencedThumbRelPathsSet(primaryDataObj);
  if (extraDataObj) {
    collectReferencedThumbRelPathsSet(extraDataObj).forEach(p => refsLower.add(p));
  }

  const unusedItems = [];
  let usedCount = 0;
  let usedBytes = 0;
  let totalUnusedBytes = 0;

  let thumbsDir = null;
  try {
    const imgDir = await dirHandle.getDirectoryHandle('images', { create: false });
    thumbsDir = await imgDir.getDirectoryHandle('thumbs', { create: false });
  } catch (e) {
    thumbsDir = null;
  }

  async function walkThumbs(curDirHandle, subParts) {
    for await (const [name, handle] of curDirHandle.entries()) {
      if (!name || name.startsWith('.') || /^(?:thumbs\.db|desktop\.ini)$/i.test(name)) continue;
      if (handle.kind === 'directory') {
        await walkThumbs(handle, [...subParts, name]);
      } else if (handle.kind === 'file' && THUMB_IMAGE_EXT_RE.test(name)) {
        const relUnderThumbs = [...subParts, name].join('/');
        const relPath = `images/thumbs/${relUnderThumbs}`;
        const file = await handle.getFile();
        const sz = file.size || 0;
        if (refsLower.has(relPath.toLowerCase())) {
          usedCount += 1;
          usedBytes += sz;
        } else {
          totalUnusedBytes += sz;
          unusedItems.push({
            relPath,
            relUnderThumbs,
            subParts: [...subParts],
            fileName: name,
            parentDirHandle: curDirHandle,
            fileHandle: handle,
            sizeBytes: sz,
            lastModified: file.lastModified || 0
          });
        }
      }
    }
  }

  if (thumbsDir) {
    await walkThumbs(thumbsDir, []);
  }

  unusedItems.sort((a, b) => a.relPath.localeCompare(b.relPath));
  _lastUnusedThumbsScan = {
    dirHandle,
    thumbsDir,
    unusedItems,
    usedCount,
    usedBytes,
    totalUnusedBytes
  };
  _unusedThumbsSelectedPaths.clear();
  unusedItems.forEach(it => _unusedThumbsSelectedPaths.add(it.relPath));
  updateUnusedThumbCountBadgeUI();
  return _lastUnusedThumbsScan;
}

function revokeUnusedThumbsPreviewUrls() {
  _unusedThumbsPreviewUrls.forEach(u => {
    try { URL.revokeObjectURL(u); } catch (e) {}
  });
  _unusedThumbsPreviewUrls = [];
}

function updateUnusedThumbsSelectionHeaderUI() {
  const stEl = document.getElementById('unusedThumbsSelectedStatus');
  const qBtn = document.getElementById('unusedThumbsQuarantineBtn');
  const dBtn = document.getElementById('unusedThumbsDeleteBtn');
  const scan = _lastUnusedThumbsScan;
  if (!scan) return;

  let selCnt = 0;
  let selBytes = 0;
  scan.unusedItems.forEach(it => {
    if (_unusedThumbsSelectedPaths.has(it.relPath)) {
      selCnt += 1;
      selBytes += it.sizeBytes;
    }
  });

  if (stEl) {
    stEl.textContent = scan.unusedItems.length > 0
      ? `選択中: ${selCnt} / ${scan.unusedItems.length}枚 (${formatBytesCompactLabel(selBytes)})`
      : '孤立ファイルなし';
  }
  const disabled = selCnt === 0;
  [qBtn, dBtn].forEach(btn => {
    if (!btn) return;
    btn.disabled = disabled;
    btn.classList.toggle('opacity-40', disabled);
    btn.classList.toggle('pointer-events-none', disabled);
  });
}

async function renderUnusedThumbsModalContent() {
  revokeUnusedThumbsPreviewUrls();
  const sumEl = document.getElementById('unusedThumbsModalSummary');
  const listEl = document.getElementById('unusedThumbsListBody');
  const scan = _lastUnusedThumbsScan;
  if (!listEl || !scan) return;

  if (sumEl) {
    sumEl.textContent = `フォルダ: ${scan.dirHandle.name} ／ 使用中: ${scan.usedCount}枚 (${formatBytesCompactLabel(scan.usedBytes)}) ／ 未使用: ${scan.unusedItems.length}枚 (${formatBytesCompactLabel(scan.totalUnusedBytes)})`;
  }

  updateUnusedThumbsSelectionHeaderUI();

  if (scan.unusedItems.length === 0) {
    listEl.innerHTML = `
      <div class="py-12 text-center space-y-1.5">
        <div class="text-sm font-bold text-emerald-600">✓ 未使用のサムネイル画像はありません</div>
        <div class="text-[11px] text-slate-400">images/thumbs/ 内の全 ${scan.usedCount}枚の画像はすべて現在のデータから参照されています。</div>
      </div>`;
    return;
  }

  const rowsHtml = [];
  for (let idx = 0; idx < scan.unusedItems.length; idx++) {
    const it = scan.unusedItems[idx];
    let previewUrl = '';
    try {
      const f = await it.fileHandle.getFile();
      previewUrl = URL.createObjectURL(f);
      _unusedThumbsPreviewUrls.push(previewUrl);
    } catch (e) {}
    const checked = _unusedThumbsSelectedPaths.has(it.relPath);
    const dtTxt = it.lastModified ? new Date(it.lastModified).toLocaleDateString('ja-JP') : '';
    const safePathAttr = it.relPath.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    rowsHtml.push(`
      <label class="flex items-center gap-3 py-2 px-1.5 hover:bg-purple-50/50 cursor-pointer select-none rounded">
        <input type="checkbox" data-unused-rel="${escapeHtml(it.relPath)}" ${checked ? 'checked' : ''} onchange="toggleUnusedThumbSelection('${safePathAttr}', this.checked)" class="rounded border-purple-300 text-purple-600 w-4 h-4 cursor-pointer shrink-0" />
        <div class="w-16 h-9 rounded-[2px] bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
          ${previewUrl ? `<img src="${escapeHtml(previewUrl)}" alt="" class="w-full h-full object-cover" />` : '<span class="text-[9px] text-slate-400">No Img</span>'}
        </div>
        <div class="min-w-0 flex-1">
          <div class="font-mono text-[11px] font-bold text-slate-800 truncate" title="${escapeHtml(it.relPath)}">${escapeHtml(it.relPath)}</div>
          <div class="text-[10.5px] text-slate-400 font-mono">${formatBytesCompactLabel(it.sizeBytes)}${dtTxt ? ` · 更新: ${escapeHtml(dtTxt)}` : ''}</div>
        </div>
      </label>
    `);
  }
  listEl.innerHTML = rowsHtml.join('');
}

window.toggleUnusedThumbSelection = function (relPath, checked) {
  if (!relPath) return;
  if (checked) _unusedThumbsSelectedPaths.add(relPath);
  else _unusedThumbsSelectedPaths.delete(relPath);
  updateUnusedThumbsSelectionHeaderUI();
};

window.selectAllUnusedThumbs = function (selectAll) {
  const scan = _lastUnusedThumbsScan;
  if (!scan) return;
  _unusedThumbsSelectedPaths.clear();
  if (selectAll) {
    scan.unusedItems.forEach(it => _unusedThumbsSelectedPaths.add(it.relPath));
  }
  const listEl = document.getElementById('unusedThumbsListBody');
  if (listEl) {
    listEl.querySelectorAll('input[type="checkbox"][data-unused-rel]').forEach(cb => {
      cb.checked = !!selectAll;
    });
  }
  updateUnusedThumbsSelectionHeaderUI();
};

window.closeUnusedThumbsModal = function () {
  revokeUnusedThumbsPreviewUrls();
  document.getElementById('unusedThumbsModal')?.classList.add('hidden');
};

window.openUnusedThumbsCleanup = async function (forceRescan = false) {
  try {
    let dirHandle = (_lastUnusedThumbsScan && _lastUnusedThumbsScan.dirHandle) || cachedProjectDirHandle;
    if (!dirHandle || forceRescan) {
      dirHandle = await ensureProjectDirectoryHandle();
      if (!dirHandle) return;
    }

    if (!_lastUnusedThumbsScan || forceRescan || _lastUnusedThumbsScan.dirHandle !== dirHandle) {
      let diskData = null;
      const diskJsonTxt = await readTextFileFromDirHandleIfPresent(dirHandle, ['data', 'default_data.json']);
      if (diskJsonTxt) {
        try { diskData = JSON.parse(diskJsonTxt); } catch (e) {}
      }
      // ディスク上の default_data.json と現在のメモリ内 appData の両方を参照元として保護（未保存画像も誤検出しない）
      await scanUnusedThumbsInProjectDir(dirHandle, diskData || appData, appData);
    }

    await renderUnusedThumbsModalContent();
    document.getElementById('unusedThumbsModal')?.classList.remove('hidden');
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    console.error('Unused thumbs scan failed:', err);
    showToast('⚠️ 未使用サムネイルのスキャンに失敗しました');
  }
};

async function cleanupEmptyYearDirsInThumbs(thumbsDirHandle) {
  if (!thumbsDirHandle) return;
  try {
    const subDirs = [];
    for await (const [name, handle] of thumbsDirHandle.entries()) {
      if (handle.kind === 'directory') subDirs.push([name, handle]);
    }
    for (const [dirName, subHandle] of subDirs) {
      let hasAnyVisible = false;
      for await (const [childName] of subHandle.entries()) {
        if (!/^(?:thumbs\.db|desktop\.ini)$/i.test(childName)) {
          hasAnyVisible = true;
          break;
        }
      }
      if (!hasAnyVisible) {
        try { await thumbsDirHandle.removeEntry(dirName, { recursive: true }); } catch (e) {}
      }
    }
  } catch (e) {}
}

window.executeUnusedThumbsCleanup = async function (mode) {
  const scan = _lastUnusedThumbsScan;
  if (!scan || !scan.dirHandle) return;
  const targets = scan.unusedItems.filter(it => _unusedThumbsSelectedPaths.has(it.relPath));
  if (!targets.length) return;

  const totalBytes = targets.reduce((acc, it) => acc + it.sizeBytes, 0);
  const sizeLbl = formatBytesCompactLabel(totalBytes);

  if (mode === 'delete') {
    const ok = window.confirm(`選択した ${targets.length}枚（${sizeLbl}）の未使用サムネイル画像を images/thumbs/ から完全に削除しますか？\n※元に戻す可能性が少しでもある場合は「_unused_thumbs へ退避」を推奨します。`);
    if (!ok) return;
  }

  try {
    const jstStamp = formatCurrentJstVersionMeta().stamp14;
    const quarantineFolderStamp = `${jstStamp.slice(0, 8)}_${jstStamp.slice(8)}`;

    if (mode === 'quarantine') {
      // Git公開リポジトリを肥大化させないよう _unused_thumbs/.gitignore (*) を自動生成
      await writeBytesToSubPath(scan.dirHandle, ['_unused_thumbs', '.gitignore'], new TextEncoder().encode('*\n'));
    }

    let processed = 0;
    for (const it of targets) {
      if (mode === 'quarantine') {
        const f = await it.fileHandle.getFile();
        const bytes = new Uint8Array(await f.arrayBuffer());
        await writeBytesToSubPath(
          scan.dirHandle,
          ['_unused_thumbs', quarantineFolderStamp, ...it.subParts, it.fileName],
          bytes
        );
      }
      await it.parentDirHandle.removeEntry(it.fileName);
      processed += 1;
    }

    await cleanupEmptyYearDirsInThumbs(scan.thumbsDir);

    // 再スキャンして表示と件数バッジを最新化
    let diskData = null;
    const diskJsonTxt = await readTextFileFromDirHandleIfPresent(scan.dirHandle, ['data', 'default_data.json']);
    if (diskJsonTxt) {
      try { diskData = JSON.parse(diskJsonTxt); } catch (e) {}
    }
    await scanUnusedThumbsInProjectDir(scan.dirHandle, diskData || appData, appData);
    await renderUnusedThumbsModalContent();

    if (mode === 'quarantine') {
      showToast(`📁 ${processed}枚（${sizeLbl}）を _unused_thumbs/${quarantineFolderStamp}/ へ退避しました`);
    } else {
      showToast(`🗑 ${processed}枚（${sizeLbl}）の未使用サムネイルを削除しました`);
    }

    if (_lastUnusedThumbsScan && _lastUnusedThumbsScan.unusedItems.length === 0) {
      closeUnusedThumbsModal();
    }
  } catch (err) {
    console.error('Unused thumbs cleanup error:', err);
    showToast('⚠️ 未使用サムネイルの整理中にエラーが発生しました');
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      const m = document.getElementById('unusedThumbsModal');
      if (m && !m.classList.contains('hidden')) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        closeUnusedThumbsModal();
      }
    }
  }, true);
}

function syncSeparatedThumbPathsIntoLiveAppData(cleanedData) {
  if (!appData || !cleanedData) return;
  ['streams', 'events', 'releases', 'records', 'notices', 'youtubeVideos', 'fullVideos', 'shortVideos'].forEach(colKey => {
    const liveArr = appData[colKey];
    const cleanArr = cleanedData[colKey];
    if (!Array.isArray(liveArr) || !Array.isArray(cleanArr) || liveArr.length !== cleanArr.length) return;
    for (let i = 0; i < liveArr.length; i++) {
      const lv = liveArr[i];
      const cv = cleanArr[i];
      if (!lv || !cv) continue;
      ['thumb', 'thumbUrl'].forEach(f => {
        if (typeof lv[f] === 'string' && lv[f].startsWith('data:image/') && typeof cv[f] === 'string' && !cv[f].startsWith('data:image/')) {
          lv[f] = cv[f];
        }
      });
    }
  });

  if (cleanedData.monthlyHighlights && typeof cleanedData.monthlyHighlights === 'object') {
    appData.monthlyHighlights = JSON.parse(JSON.stringify(cleanedData.monthlyHighlights));
    try {
      const compactHl = {};
      Object.entries(appData.monthlyHighlights).forEach(([k, v]) => {
        if (!v || typeof v !== 'object') return;
        const hd = String(v.heading || '').trim();
        const tx = String(v.text || '').trim();
        const imgs = Array.isArray(v.images) ? v.images.filter(im => im && String(im.src || '').trim()) : [];
        const addSk = Array.isArray(v.addedStreamKeys) ? v.addedStreamKeys.filter(Boolean) : [];
        const remSk = Array.isArray(v.removedStreamKeys) ? v.removedStreamKeys.filter(Boolean) : [];
        const addYk = Array.isArray(v.addedYoutubeKeys) ? v.addedYoutubeKeys.filter(Boolean) : [];
        const remYk = Array.isArray(v.removedYoutubeKeys) ? v.removedYoutubeKeys.filter(Boolean) : [];
        if (hd || tx || imgs.length > 0 || addSk.length > 0 || remSk.length > 0 || addYk.length > 0 || remYk.length > 0) {
          const rec = { heading: hd, text: v.text || '', images: imgs };
          if (addSk.length > 0) rec.addedStreamKeys = addSk;
          if (remSk.length > 0) rec.removedStreamKeys = remSk;
          if (addYk.length > 0) rec.addedYoutubeKeys = addYk;
          if (remYk.length > 0) rec.removedYoutubeKeys = remYk;
          compactHl[k] = rec;
        }
      });
      localStorage.setItem('yukimi_cal_exp_highlights_v1', JSON.stringify(compactHl));
    } catch (e) {}
  }
  updateEmbeddedThumbCountBadge();
}

async function saveToProjectFolder() {
  const canUseDirPicker = typeof window.showDirectoryPicker === 'function' && window.isSecureContext;
  if (!canUseDirPicker) {
    showToast('⚠️ この開き方ではフォルダ直接保存に対応していません。「JSON出力」をご利用ください');
    return;
  }

  try {
    const dirHandle = await ensureProjectDirectoryHandle();
    if (!dirHandle) return;

    // Result画面を開いていないセッションでも localStorage 内の月次ハイライト編集分を確実に統合
    try {
      const rawHl = localStorage.getItem('yukimi_cal_exp_highlights_v1');
      if (rawHl) {
        const parsedHl = JSON.parse(rawHl);
        if (parsedHl && typeof parsedHl === 'object' && !Array.isArray(parsedHl)) {
          if (!appData.monthlyHighlights || typeof appData.monthlyHighlights !== 'object') {
            appData.monthlyHighlights = {};
          }
          Object.entries(parsedHl).forEach(([k, val]) => {
            if (!appData.monthlyHighlights[k] && val && typeof val === 'object') {
              appData.monthlyHighlights[k] = val;
            }
          });
        }
      }
    } catch (e) {}

    if (/^https?:$/i.test(String(location.protocol || ''))) {
      try {
        const hRes = await fetch(`./data/default_data.json?_cb=${Date.now()}`, { cache: 'no-store' });
        if (hRes.ok) {
          const diskJson = await hRes.json();
          mergeStreamAndRecordUrlsFromHosted(appData, diskJson);
          if (diskJson && diskJson.monthlyHighlights && typeof diskJson.monthlyHighlights === 'object') {
            if (!appData.monthlyHighlights || typeof appData.monthlyHighlights !== 'object') {
              appData.monthlyHighlights = {};
            }
            Object.entries(diskJson.monthlyHighlights).forEach(([k, val]) => {
              if (!appData.monthlyHighlights[k] && val && typeof val === 'object') {
                appData.monthlyHighlights[k] = val;
              }
            });
          }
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
    syncCustomFieldOptionsWithLocalStorage(appData, true);
    const plan = buildSeparatedExportPlan(appData);

    // 1. 埋め込み画像を images/thumbs/{year}/ へ直接書き出し
    for (const imgFile of plan.imageFiles) {
      await writeBytesToSubPath(dirHandle, imgFile.parts, imgFile.bytes);
    }

    // 2. 軽量化された data/default_data.json を直接書き出し
    await writeBytesToSubPath(dirHandle, ['data', 'default_data.json'], plan.jsonBytes);

    // 3. data/version.json の dataHash / contentHash / updatedAt を自動計算して同時更新
    const verObj = await buildAndWriteUpdatedVersionJson(dirHandle, plan.jsonBytes);

    // 4. メモリ上の埋め込み画像パスとキャッシュハッシュ状態を同期
    if (isLocalEnvironment()) {
      syncSeparatedThumbPathsIntoLiveAppData(plan.cleanedData);
    }
    if (typeof window !== 'undefined') {
      window.__REMOTE_DATA_HASH__ = verObj.dataHash;
      window.__LOADED_DATA_HASH__ = verObj.dataHash;
      window.__LOADED_DATA_SIGNATURE__ = computeLoadedDataSignature(appData);
    }
    setHasUnexportedLocalEdits(false);
    if (isLocalEnvironment()) {
      try {
        localStorage.setItem(LOCAL_SYNCED_DATA_HASH_KEY, verObj.dataHash);
        localStorage.setItem(STORAGE_KEY, plan.jsonStr);
      } catch (e) {}
    }

    // 5. images/thumbs/ 内の未使用サムネイル（孤立ファイル）を自動診断
    const orphanScan = await scanUnusedThumbsInProjectDir(dirHandle, plan.cleanedData);
    const unusedCnt = orphanScan.unusedItems.length;
    const unusedSz = formatBytesCompactLabel(orphanScan.totalUnusedBytes);

    const kb = Math.round(plan.jsonBytes.length / 1024);
    const logEl = document.getElementById('importDebugLog');
    if (logEl) {
      const orphanLogLine = unusedCnt > 0
        ? `<div class="text-rose-600 font-bold">・未使用サムネイル検出：${unusedCnt}枚（${unusedSz}） <button type="button" onclick="openUnusedThumbsCleanup()" class="ml-1.5 px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-sans text-[10px] font-bold cursor-pointer">一覧確認・整理</button></div>`
        : `<div class="text-emerald-600">・サムネイル診断：孤立ファイルなし（使用中 ${orphanScan.usedCount}枚）</div>`;

      logEl.innerHTML =
        `<div>📂 フォルダ「${escapeHtml(dirHandle.name)}」へ直接保存完了！</div>` +
        `<div>・画像分離書き出し：${plan.imageFiles.length}枚（images/thumbs/）</div>` +
        `<div>・軽量JSON上書き：data/default_data.json（約${kb}KB）</div>` +
        `<div>・バージョン更新：data/version.json（dataHash: ${escapeHtml(verObj.dataHash)}）</div>` +
        orphanLogLine +
        `<div class="text-slate-400">※ 公開サイトへ反映するには「更新して公開.bat」をダブルクリック（または git push）してください。</div>`;
      logEl.classList.remove('hidden');
    }

    if (unusedCnt > 0) {
      showToast(`📂 保存＋version.json更新完了！（未使用サムネ ${unusedCnt}枚あり → データ管理から整理可）`);
    } else {
      showToast(`📂 保存完了！画像${plan.imageFiles.length}枚を分離＋JSON・version.jsonを更新しました`);
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return; // ユーザーがキャンセル
    console.error('Direct folder save failed:', err);
    cachedProjectDirHandle = null;
    showToast('⚠️ フォルダへの直接保存に失敗しました（フォルダ選択やアクセス権限を確認してください）');
  }
}
