// =========================================================================
// 14.5 TAB: インデックス（楽曲・コラボ相手の横断検索 ＋ おまけ：制作クレジット検索）
// =========================================================================
let explorerMode = 'song';               // 'song' | 'collab' | 'credit'
let explorerPeriodScope = 'all';         // 'all' | 'year'

let explorerSongFilter = 'all';          // 'all' | 'live' | 'stream' | 'karaoke' | 'full' | 'short' | 'collab'
let explorerSongSort = 'count_desc';     // 'count_desc' | 'latest_desc' | 'first_asc' | 'live_desc' | 'name_asc'

let explorerCollabFilter = 'all';        // 'all' | 'video' | 'stream' | 'singing'
let explorerCollabSort = 'total_desc';   // 'total_desc' | 'latest_desc' | 'first_asc' | 'hours_desc' | 'name_asc'

let explorerCreditFilter = 'all';        // 'all' | 'music' | 'illustration' | 'movie' | 'mix'
let explorerCreditSort = 'count_desc';   // 'count_desc' | 'latest_desc' | 'first_asc' | 'name_asc'

let explorerSelectedSongKey = '';
let explorerSelectedPartnerName = '';
let explorerSelectedCreatorName = '';

let explorerSongHistScope = 'all';       // 'all' | 'live' | 'stream'
let explorerSongHistPosFilter = 'all';   // 'all' | 'first' | 'early' | 'mid' | 'late' | 'last' | 'en'
let explorerSongHistSortBy = 'date';     // 'date' | 'order'
let explorerSongHistSortDir = 'desc';    // 'desc' | 'asc'

let explorerCollabDetailCat = 'all';     // 'all' | 'video' | 'stream' | 'singing'
let explorerCollabDetailSort = 'desc';   // 'desc' | 'asc'
let explorerCollabCollapsedSecs = new Set(); // 'video' | 'stream' | 'singing'

let explorerCreditDetailRole = 'all';    // 'all' | 'music' | 'illustration' | 'movie' | 'mix'
let explorerCreditDetailCat = 'all';     // 'all' | 'full' | 'short' | 'release'
let explorerCreditDetailSort = 'desc';   // 'desc' | 'asc'
let explorerCreditCollapsedSecs = new Set(); // 'full' | 'short' | 'release'

let _expSongCatalogCache = [];
let _expSongKeySetCache = new Set();
let _expSongFilteredCache = [];
let _expCollabCatalogCache = [];
let _expCollabFilteredCache = [];
let _expCreditCatalogCache = [];
let _expCreditFilteredCache = [];
let _expSessionMetaMap = {};
let _expCurrentSongSetlistRows = [];
let _expCurrentCollabSetlistRows = [];

function isExplorerSelfPerson(raw) {
  const n = String(raw || '').trim();
  if (!n || /^(-|－)$/.test(n)) return true;
  return /^(雪見|yukimi|ゆきみ)$/i.test(n);
}

function normalizeExplorerSongKey(rawTitle) {
  const orig = String(rawTitle || '').normalize('NFKC').trim();
  if (!orig) return '';
  let s = orig.toLowerCase();
  s = s.replace(/[（(][^）)]*(?:cover|solo|collab|original|live|short|mv|ver\.?|version|arrange|inst|歌ってみた|カバー|オリジナル)[^）)]*[）)]/gi, '');
  s = s.replace(/【[^】]*(?:歌ってみた|カバー|オリジナル|short|mv)[^】]*】/gi, '');
  s = s.replace(/#\s*shorts?\b/gi, '');
  s = s.replace(/\bshorts?\b/gi, '');
  s = s.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
  s = s.replace(/[\s\u3000\r\n!！?？「」『』【】()（）\[\]・.,、。~〜ー\-_…'"\x60\/／♪♫♬♩☆★♡♥❤]+/g, '');
  if (!s) {
    return orig.toLowerCase().replace(/[\s\u3000]+/g, '');
  }
  return s;
}

function isExplorerLiveSetlistType(tp) {
  return /live|ライブ/i.test(normalizeSetlistType(tp || '歌枠'));
}

function parseNumericMainTrackOrder(ord) {
  if (ord === null || ord === undefined) return null;
  if (typeof ord === 'number') return (Number.isFinite(ord) && ord > 0) ? ord : null;
  const s = String(ord).trim().normalize('NFKC');
  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    return n > 0 ? n : null;
  }
  const m = s.match(/^m[-_]?0*(\d+)$/i);
  if (m) {
    const n = parseInt(m[1], 10);
    return n > 0 ? n : null;
  }
  return null;
}

function isEncoreTrackOrder(ord) {
  if (ord === null || ord === undefined) return false;
  return /^(?:en|enc|encore|アンコール)/i.test(String(ord).trim().normalize('NFKC'));
}

function getExplorerSessionKey(r) {
  if (!r) return '';
  const tp = normalizeSetlistType(r.type);
  const st = cleanSingleLineField(r.streamTitle) || '(無題)';
  return `${r.dateStr || ''}__${st}__${tp}`;
}

// 各枠（歌枠・LIVE）の総曲数・曲順完備状況を事前解析し、ラスト曲判定や「#3 / 12」表示に利用
function buildExplorerSessionMetaMap() {
  const map = {};
  (appData.setlist || []).forEach(r => {
    if (!r || isSetlistRowSessionExcluded(r)) return;
    const sk = getExplorerSessionKey(r);
    if (!sk) return;
    if (!map[sk]) {
      map[sk] = {
        totalValidSongs: 0,
        mainSetSongs: 0,
        orderedMainSongs: 0,
        encoreSongs: 0,
        maxMainNum: 0
      };
    }
    const m = map[sk];
    m.totalValidSongs += 1;
    if (isEncoreTrackOrder(r.trackOrder)) {
      m.encoreSongs += 1;
    } else {
      m.mainSetSongs += 1;
      const num = parseNumericMainTrackOrder(r.trackOrder);
      if (num !== null) {
        m.orderedMainSongs += 1;
        if (num > m.maxMainNum) m.maxMainNum = num;
      }
    }
  });
  Object.values(map).forEach(m => {
    // その枠の本編曲がすべて曲順入力済み（2曲以上）なら、maxMainNum を確実な「本編ラスト（トリ）」と判定できる
    m.isMainFullyOrdered = m.mainSetSongs >= 2 && m.orderedMainSongs === m.mainSetSongs && m.maxMainNum >= 2;
  });
  return map;
}

const EXPLORER_TRACK_POS_ORDER = ['first', 'early', 'mid', 'late', 'last', 'en', 'unentered'];
const EXPLORER_TRACK_POS_META = {
  first: {
    key: 'first', label: '1番目', desc: 'セットリスト1曲目',
    chipIdle: 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100',
    chipActive: 'bg-purple-700 text-white border-purple-700 shadow-xs',
    cellCls: 'text-purple-700 font-bold'
  },
  early: {
    key: 'early', label: '前半', desc: '本編前半（1曲目・ラスト除く上1/3）',
    chipIdle: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100',
    chipActive: 'bg-sky-600 text-white border-sky-600 shadow-xs',
    cellCls: 'text-sky-700 font-bold'
  },
  mid: {
    key: 'mid', label: '中盤', desc: '本編中盤（中央1/3）',
    chipIdle: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
    chipActive: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    cellCls: 'text-emerald-700 font-bold'
  },
  late: {
    key: 'late', label: '終盤', desc: '本編終盤（1曲目・ラスト除く下1/3）',
    chipIdle: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
    chipActive: 'bg-amber-600 text-white border-amber-600 shadow-xs',
    cellCls: 'text-amber-700 font-bold'
  },
  last: {
    key: 'last', label: 'ラスト', desc: '本編ラスト（トリ）',
    chipIdle: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100',
    chipActive: 'bg-indigo-600 text-white border-indigo-600 shadow-xs',
    cellCls: 'text-indigo-600 font-bold'
  },
  en: {
    key: 'en', label: 'EN', desc: 'アンコール',
    chipIdle: 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100',
    chipActive: 'bg-rose-600 text-white border-rose-600 shadow-xs',
    cellCls: 'text-rose-600 font-bold'
  },
  unentered: {
    key: 'unentered', label: '未入力', desc: '曲順未入力',
    chipIdle: 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200',
    chipActive: 'bg-slate-600 text-white border-slate-600 shadow-xs',
    cellCls: 'text-slate-300'
  }
};

// セットリスト全体の曲順割合から 1番目 / 前半 / 中盤 / 終盤 / ラスト / EN / 未入力 を判定
function getRowPositionFlags(r) {
  if (!r || !hasValidTrackOrder(r)) {
    return { posKey: 'unentered', posLabel: '未入力', mainSetTotal: null };
  }
  if (isEncoreTrackOrder(r.trackOrder)) {
    return { posKey: 'en', posLabel: 'EN', mainSetTotal: null };
  }
  const num = parseNumericMainTrackOrder(r.trackOrder);
  const sm = _expSessionMetaMap[getExplorerSessionKey(r)];
  const mainSetTotal = (sm && sm.isMainFullyOrdered) ? Math.max(sm.mainSetSongs, sm.maxMainNum) : null;

  if (num === 1) {
    return { posKey: 'first', posLabel: '1番目', mainSetTotal };
  }
  if (num !== null && mainSetTotal !== null && mainSetTotal >= 2) {
    if (num >= mainSetTotal) {
      return { posKey: 'last', posLabel: 'ラスト', mainSetTotal };
    }
    if (mainSetTotal >= 3 && num > 1 && num < mainSetTotal) {
      // 1番目とラストを除いた本編中間曲 (2 .. N-1) の位置割合を3等分（整数演算で浮動小数点誤差なし）
      const lhs = 3 * (2 * num - 3);
      const span = mainSetTotal - 2;
      if (lhs < 2 * span) {
        return { posKey: 'early', posLabel: '前半', mainSetTotal };
      }
      if (lhs < 4 * span) {
        return { posKey: 'mid', posLabel: '中盤', mainSetTotal };
      }
      return { posKey: 'late', posLabel: '終盤', mainSetTotal };
    }
  }
  return { posKey: '', posLabel: '', mainSetTotal };
}

function getTrackOrderSortRank(r) {
  if (!r || !hasValidTrackOrder(r)) return 999999;
  if (isEncoreTrackOrder(r.trackOrder)) {
    const s = String(r.trackOrder).trim().normalize('NFKC');
    const m = s.match(/(\d+)/);
    return 10000 + (m ? parseInt(m[1], 10) : 1);
  }
  const num = parseNumericMainTrackOrder(r.trackOrder);
  if (num !== null) return num;
  return 50000;
}

function filterExplorerArrayByScope(arr) {
  const list = Array.isArray(arr) ? arr : [];
  if (explorerPeriodScope === 'year' && !isAllYearsSelected()) {
    const ySet = new Set(getSelectedYearsList());
    return list.filter(x => x && ySet.has(x.year));
  }
  return list.slice();
}

// =========================================================================
// 1. 楽曲カタログ構築（Setlist歌唱曲 ＋ Full/Short投稿動画を統合、Full/Shortは回数カウントなし）
// =========================================================================
function buildExplorerSongCatalog() {
  const setlists = filterExplorerArrayByScope(appData.setlist);
  const fulls = filterExplorerArrayByScope(appData.fullVideos);
  const shorts = filterExplorerArrayByScope(appData.shortVideos);
  const releases = filterExplorerArrayByScope(appData.releases);

  // 期間絞り込み時でも楽曲クレジット（Music等）が欠けないよう全期間の動画クレジットも参照マップ化
  const videoCreditsBySongKey = {};
  const collectVidCredits = (v) => {
    if (!v) return;
    const t = cleanSingleLineField(v.title);
    const k = normalizeExplorerSongKey(t);
    if (!k) return;
    if (!videoCreditsBySongKey[k]) {
      videoCreditsBySongKey[k] = { composers: new Set(), illustrators: new Set(), movies: new Set(), mixers: new Set() };
    }
    const bucket = videoCreditsBySongKey[k];
    const addClean = (raw, setObj) => {
      const s = cleanSingleLineField(raw);
      if (!s || s === '-' || s === '－') return;
      splitPersonNames(s).forEach(n => { if (n) setObj.add(n.trim()); });
    };
    addClean(v.composer, bucket.composers);
    addClean(v.illustrator, bucket.illustrators);
    addClean(v.movie, bucket.movies);
    addClean(v.mix, bucket.mixers);
  };
  (appData.fullVideos || []).forEach(collectVidCredits);
  (appData.shortVideos || []).forEach(collectVidCredits);
  (appData.releases || []).forEach(rel => {
    if (!rel) return;
    getReleaseEffectiveTracks(rel).forEach(tr => {
      const k = normalizeExplorerSongKey(tr.title);
      if (!k) return;
      if (!videoCreditsBySongKey[k]) {
        videoCreditsBySongKey[k] = { composers: new Set(), illustrators: new Set(), movies: new Set(), mixers: new Set() };
      }
      const bucket = videoCreditsBySongKey[k];
      if (tr.composer && !/^(-|－)$/.test(tr.composer)) {
        splitPersonNames(tr.composer).forEach(n => { if (n) bucket.composers.add(n.trim()); });
      }
      if (rel.illustrator && !/^(-|－)$/.test(rel.illustrator)) {
        splitPersonNames(rel.illustrator).forEach(n => { if (n) bucket.illustrators.add(n.trim()); });
      }
    });
  });

  const map = {};
  const ensureGroup = (key) => {
    if (!map[key]) {
      map[key] = {
        key,
        displayTitle: '',
        slTitleCounts: {},
        allTitlesSet: new Set(),
        collabsSet: new Set(),
        setlistRows: [],
        fullVideos: [],
        shortVideos: [],
        releaseEntries: [],
        validSetlistCount: 0,
        liveCount: 0,
        streamSingCount: 0,
        karaokeCount: 0,
        posCounts: { first: 0, early: 0, mid: 0, late: 0, last: 0, en: 0, unentered: 0 },
        posClassifiedTotal: 0,
        yearCounts: {},
        // LIVE・歌枠での初披露・最終歌唱
        firstDateStr: '',
        firstSortKey: '',
        firstType: '',
        firstContext: '',
        latestDateStr: '',
        latestSortKey: '',
        latestType: '',
        latestContext: '',
        // 動画投稿も含めた全体ソート・一覧日付用
        firstActivityDateStr: '',
        firstActivitySortKey: '',
        latestActivityDateStr: '',
        latestActivitySortKey: ''
      };
    }
    return map[key];
  };

  const updateActivityBounds = (grp, dateStr, sortKey) => {
    const sk = String(sortKey || '').slice(0, 8);
    const ds = String(dateStr || '').split(' ')[0];
    if (!sk || !ds) return;
    if (!grp.firstActivitySortKey || sk < grp.firstActivitySortKey) {
      grp.firstActivitySortKey = sk;
      grp.firstActivityDateStr = ds;
    }
    if (!grp.latestActivitySortKey || sk >= grp.latestActivitySortKey) {
      grp.latestActivitySortKey = sk;
      grp.latestActivityDateStr = ds;
    }
  };

  setlists.forEach(r => {
    if (!r || isSetlistRowNotSung(r)) return;
    const t = cleanSingleLineField(r.title);
    if (!t) return;
    const k = normalizeExplorerSongKey(t);
    if (!k) return;
    const grp = ensureGroup(k);
    grp.allTitlesSet.add(t);
    grp.slTitleCounts[t] = (grp.slTitleCounts[t] || 0) + 1;
    grp.setlistRows.push(r);

    const tp = normalizeSetlistType(r.type);
    if (!isSetlistRowExcluded(r)) {
      grp.validSetlistCount += 1;
      if (r.year && r.year >= MIN_VISUAL_YEAR) {
        grp.yearCounts[r.year] = (grp.yearCounts[r.year] || 0) + 1;
      }
      if (isExplorerLiveSetlistType(tp)) grp.liveCount += 1;
      else if (tp === 'カラオケ') grp.karaokeCount += 1;
      else grp.streamSingCount += 1;

      const pos = getRowPositionFlags(r);
      if (pos.posKey && grp.posCounts[pos.posKey] !== undefined) {
        grp.posCounts[pos.posKey] += 1;
        if (pos.posKey !== 'unentered') {
          grp.posClassifiedTotal += 1;
        }
      }

      const sk = String(r.sortKey || '').slice(0, 8);
      const ds = String(r.dateStr || '').split(' ')[0];
      const ordPrefix = hasValidTrackOrder(r) ? `${formatTrackOrderBadge(r)} · ` : '';
      const ctx = `${ordPrefix}${cleanSingleLineField(r.streamTitle) || tp}`;
      if (sk && ds) {
        if (!grp.firstSortKey || sk < grp.firstSortKey) {
          grp.firstSortKey = sk;
          grp.firstDateStr = ds;
          grp.firstType = tp;
          grp.firstContext = ctx;
        }
        if (!grp.latestSortKey || sk >= grp.latestSortKey) {
          grp.latestSortKey = sk;
          grp.latestDateStr = ds;
          grp.latestType = tp;
          grp.latestContext = ctx;
        }
      }
      updateActivityBounds(grp, r.dateStr, r.sortKey);
    }

    if (r.collab) {
      splitPersonNames(r.collab).forEach(p => {
        if (!isExplorerSelfPerson(p)) grp.collabsSet.add(p.trim());
      });
    }
  });

  fulls.forEach(v => {
    if (!v) return;
    const t = cleanSingleLineField(v.title);
    if (!t) return;
    const k = normalizeExplorerSongKey(t);
    if (!k) return;
    const grp = ensureGroup(k);
    grp.allTitlesSet.add(t);
    grp.fullVideos.push(v);
    getVideoCollabPartners(v).forEach(p => grp.collabsSet.add(p));
    if (!isFullVideoExcluded(v)) {
      updateActivityBounds(grp, v.dateStr, v.sortKey);
    }
  });

  shorts.forEach(v => {
    if (!v) return;
    const t = cleanSingleLineField(v.title);
    if (!t) return;
    const k = normalizeExplorerSongKey(t);
    if (!k) return;
    const grp = ensureGroup(k);
    grp.allTitlesSet.add(t);
    grp.shortVideos.push(v);
    getVideoCollabPartners(v).forEach(p => grp.collabsSet.add(p));
    if (!v.isExcluded) {
      updateActivityBounds(grp, v.dateStr, v.sortKey);
    }
  });

  releases.forEach(rel => {
    if (!rel) return;
    const tracks = getReleaseEffectiveTracks(rel);
    tracks.forEach((tr, idx) => {
      const t = cleanSingleLineField(tr.title);
      if (!t) return;
      const k = normalizeExplorerSongKey(t);
      if (!k) return;
      const grp = ensureGroup(k);
      grp.allTitlesSet.add(t);
      const ordLbl = formatReleaseTrackOrderLabel(tr.order, idx + 1);
      const trCollabs = splitPersonNames(tr.collab || '').map(p => p.trim()).filter(p => !isExplorerSelfPerson(p));
      const trCmt = cleanSingleLineField(tr.comment || '');
      const existing = grp.releaseEntries.find(x => x.release._uid === rel._uid);
      if (existing) {
        if (ordLbl && !existing.orderLabels.includes(ordLbl)) existing.orderLabels.push(ordLbl);
        if (trCmt && !existing.trackComments.includes(trCmt)) existing.trackComments.push(trCmt);
        if (tr.isCdOnly) existing.hasCdOnly = true;
        else existing.hasDigital = true;
        trCollabs.forEach(p => {
          if (!existing.trackCollabs.includes(p)) existing.trackCollabs.push(p);
        });
      } else {
        grp.releaseEntries.push({
          release: rel,
          track: tr,
          orderLabels: ordLbl ? [ordLbl] : [],
          trackCollabs: [...trCollabs],
          trackComments: trCmt ? [trCmt] : [],
          hasCdOnly: !!tr.isCdOnly,
          hasDigital: !tr.isCdOnly
        });
      }
      // コラボアルバム収録曲でも曲ごとのコラボ指定（tr.collab）のみでコラボ判定する
      trCollabs.forEach(p => grp.collabsSet.add(p));
      if (!rel.isExcluded) {
        updateActivityBounds(grp, rel.dateStr, rel.sortKey);
      }
    });
  });

  const list = Object.values(map).map(grp => {
    const slEntries = Object.entries(grp.slTitleCounts).sort((a, b) => b[1] - a[1]);
    if (slEntries.length) {
      grp.displayTitle = slEntries[0][0];
    } else if (grp.releaseEntries.length) {
      grp.displayTitle = cleanSingleLineField(grp.releaseEntries[0].track.title);
    } else if (grp.fullVideos.length) {
      grp.displayTitle = cleanSingleLineField(grp.fullVideos[0].title);
    } else if (grp.shortVideos.length) {
      grp.displayTitle = cleanSingleLineField(grp.shortVideos[0].title);
    } else {
      grp.displayTitle = Array.from(grp.allTitlesSet)[0] || '(無題)';
    }

    if (!grp.latestActivitySortKey) {
      [...grp.setlistRows, ...grp.fullVideos, ...grp.shortVideos, ...grp.releaseEntries.map(e => e.release)].forEach(it => {
        updateActivityBounds(grp, it.dateStr, it.sortKey);
      });
    }

    grp.hasFull = grp.fullVideos.length > 0;
    grp.hasShort = grp.shortVideos.length > 0;
    grp.hasRelease = grp.releaseEntries.length > 0;

    const vc = videoCreditsBySongKey[grp.key];
    grp.composers = vc ? Array.from(vc.composers) : [];
    grp.illustrators = vc ? Array.from(vc.illustrators) : [];
    grp.movies = vc ? Array.from(vc.movies) : [];
    grp.mixers = vc ? Array.from(vc.mixers) : [];
    grp.collabs = Array.from(grp.collabsSet);
    grp.origUrl = typeof getSongOrigUrl === 'function'
      ? (getSongOrigUrl(grp.displayTitle) || getSongOrigUrl(grp.key))
      : '';

    const searchParts = [
      grp.displayTitle,
      ...Array.from(grp.allTitlesSet),
      ...grp.composers,
      ...grp.illustrators,
      ...grp.movies,
      ...grp.mixers,
      ...grp.collabs,
      grp.hasFull ? 'full mv' : '',
      grp.hasShort ? 'short shorts' : '',
      grp.hasRelease ? 'release album single ep リリース 収録' : '',
      ...grp.releaseEntries.map(e => `${e.release.title || ''} ${e.release.type || ''} ${e.release.dateStr || ''} ${(e.trackComments || []).join(' ')} ${e.hasCdOnly ? 'cd限定 cdのみ' : ''} ${e.hasDigital ? 'デジタル 配信' : ''}`),
      ...grp.fullVideos.map(v => `${v.title || ''} ${v.dateStr || ''} ${v.type || ''} ${v.platform || ''} ${v.note || ''}`),
      ...grp.shortVideos.map(v => `${v.title || ''} ${v.dateStr || ''} ${v.category || ''} ${v.platform || ''} ${v.note || ''}`),
      ...grp.setlistRows.map(r => `${r.streamTitle || ''} ${r.dateStr || ''} ${r.trackOrder || ''} ${r.note || ''}`)
    ];
    grp.searchHay = searchParts.join(' ').normalize('NFKC').toLowerCase();
    return grp;
  });

  _expSongKeySetCache = new Set(list.map(g => g.key));
  return list;
}

// =========================================================================
// 2. コラボ相手カタログ構築
// =========================================================================
function buildExplorerCollabCatalog() {
  const streams = filterExplorerArrayByScope(appData.streams);
  const fulls = filterExplorerArrayByScope(appData.fullVideos);
  const shorts = filterExplorerArrayByScope(appData.shortVideos);
  const youtubeVids = filterExplorerArrayByScope(appData.youtubeVideos);
  const setlists = filterExplorerArrayByScope(appData.setlist);
  const events = filterExplorerArrayByScope(appData.events);
  const releases = filterExplorerArrayByScope(appData.releases);

  const map = {};
  const ensurePartner = (name) => {
    const clean = cleanSingleLineField(name);
    if (!clean || isExplorerSelfPerson(clean)) return null;
    if (!map[clean]) {
      map[clean] = {
        name: clean,
        normKey: clean.normalize('NFKC').toLowerCase(),
        streams: [],
        fullVideos: [],
        shortVideos: [],
        youtubeVideos: [],
        setlistRows: [],
        events: [],
        releases: [],
        setlistSessionKeys: new Set(),
        yearCounts: {},
        totalStreamSec: 0,
        firstDateStr: '',
        firstSortKey: '',
        firstTypeLabel: '',
        firstTypeColor: '',
        latestDateStr: '',
        latestSortKey: '',
        latestTypeLabel: '',
        latestTypeColor: ''
      };
    }
    return map[clean];
  };

  const recordBoundsAndYear = (rec, year, dateStr, sortKey, typeLabel = '', typeColor = '', countYear = true) => {
    if (countYear && year && year >= MIN_VISUAL_YEAR) {
      rec.yearCounts[year] = (rec.yearCounts[year] || 0) + 1;
    }
    const sk = String(sortKey || '').slice(0, 8);
    const ds = String(dateStr || '').split(' ')[0];
    if (!sk || !ds) return;
    if (!rec.firstSortKey || sk < rec.firstSortKey) {
      rec.firstSortKey = sk;
      rec.firstDateStr = ds;
      rec.firstTypeLabel = typeLabel;
      rec.firstTypeColor = typeColor;
    }
    if (!rec.latestSortKey || sk >= rec.latestSortKey) {
      rec.latestSortKey = sk;
      rec.latestDateStr = ds;
      rec.latestTypeLabel = typeLabel;
      rec.latestTypeColor = typeColor;
    }
  };

  streams.forEach(s => {
    if (!s) return;
    const partners = getStreamCollabPartners(s);
    const primaryTag = (s.tags && s.tags.length) ? s.tags[0] : '配信';
    partners.forEach(p => {
      const rec = ensurePartner(p);
      if (!rec) return;
      rec.streams.push(s);
      rec.totalStreamSec += getStreamSeconds(s);
      if (!s.isError) recordBoundsAndYear(rec, s.year, s.dateStr, s.sortKey, `配信(${primaryTag})`, getStreamCatColor(primaryTag), true);
    });
  });

  fulls.forEach(v => {
    if (!v) return;
    const partners = getVideoCollabPartners(v);
    partners.forEach(p => {
      const rec = ensurePartner(p);
      if (!rec) return;
      rec.fullVideos.push(v);
      if (!isFullVideoExcluded(v)) recordBoundsAndYear(rec, v.year, v.dateStr, v.sortKey, 'Full', '#7c3aed', true);
    });
  });

  shorts.forEach(v => {
    if (!v) return;
    const partners = getVideoCollabPartners(v);
    partners.forEach(p => {
      const rec = ensurePartner(p);
      if (!rec) return;
      rec.shortVideos.push(v);
      if (!v.isExcluded) recordBoundsAndYear(rec, v.year, v.dateStr, v.sortKey, 'Short', '#2563eb', true);
    });
  });

  youtubeVids.forEach(v => {
    if (!v || v.isExcluded) return;
    const partners = typeof getYoutubeCollabPartners === 'function'
      ? getYoutubeCollabPartners(v)
      : splitPersonNames(v.collab || '').map(x => cleanSingleLineField(x)).filter(x => !isExplorerSelfPerson(x));
    if (!partners.length) return;
    const ch = normalizeYoutubeChannelName(v.channel);
    partners.forEach(p => {
      const rec = ensurePartner(p);
      if (!rec) return;
      if (!rec.youtubeVideos.includes(v)) rec.youtubeVideos.push(v);
      recordBoundsAndYear(rec, v.year, v.dateStr, v.sortKey, `Youtube(${ch})`, getYoutubeChannelColor(ch), true);
    });
  });

  setlists.forEach(r => {
    if (!r || !r.collab || isSetlistRowNotSung(r)) return;
    const partners = Array.from(new Set(splitPersonNames(r.collab).map(x => x.trim()).filter(x => !isExplorerSelfPerson(x))));
    if (!partners.length) return;
    const sessKey = getExplorerSessionKey(r);
    const normTp = normalizeSetlistType(r.type);
    partners.forEach(p => {
      const rec = ensurePartner(p);
      if (!rec) return;
      rec.setlistRows.push(r);
      const isNewSess = !rec.setlistSessionKeys.has(sessKey);
      rec.setlistSessionKeys.add(sessKey);
      if (isNewSess && !isSetlistRowExcluded(r)) {
        const hasSameDayStream = rec.streams.some(s => String(s.dateStr || '').startsWith(String(r.dateStr || '')));
        recordBoundsAndYear(rec, r.year, r.dateStr, r.sortKey, normTp, getSetlistTypeColor(normTp), !hasSameDayStream);
      }
    });
  });

  events.forEach(ev => {
    if (!ev) return;
    const partners = typeof getEventCollabPartners === 'function' ? getEventCollabPartners(ev) : [];
    partners.forEach(p => {
      const rec = ensurePartner(p);
      if (!rec) return;
      if (!rec.events.includes(ev)) rec.events.push(ev);
      if (!ev.isExcluded) {
        const hasSameDaySetlist = rec.setlistRows.some(r => String(r.dateStr || '').split(' ')[0] === String(ev.dateStr || '').split(' ')[0]);
        recordBoundsAndYear(rec, ev.year, ev.dateStr, ev.sortKey, ev.type || 'Event', getEventTypeColor(ev.type), !hasSameDaySetlist);
      }
    });
  });

  releases.forEach(rel => {
    if (!rel) return;
    const partners = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
    partners.forEach(p => {
      const rec = ensurePartner(p);
      if (!rec) return;
      if (!Array.isArray(rec.releases)) rec.releases = [];
      if (!rec.releases.includes(rel)) rec.releases.push(rel);
      if (!rel.isExcluded) recordBoundsAndYear(rec, rel.year, rel.dateStr, rel.sortKey, 'Release', '#c026d3', true);
    });
  });

  return Object.values(map).map(rec => {
    if (!rec.latestSortKey) {
      [...rec.streams, ...rec.fullVideos, ...rec.shortVideos, ...rec.youtubeVideos, ...rec.setlistRows, ...rec.events, ...rec.releases].forEach(it => {
        recordBoundsAndYear(rec, it.year, it.dateStr, it.sortKey);
      });
    }
    rec.validStreamCount = rec.streams.filter(s => !s.isError).length;
    rec.youtubeCount = Array.isArray(rec.youtubeVideos) ? rec.youtubeVideos.length : 0;
    rec.videoCount = rec.fullVideos.length + rec.shortVideos.length + rec.youtubeCount;
    rec.setlistSessionCount = rec.setlistSessionKeys.size;
    rec.setlistSongCount = rec.setlistRows.filter(r => !isSetlistRowExcluded(r)).length;
    rec.eventCount = Array.isArray(rec.events) ? rec.events.length : 0;

    const streamDates = new Set(rec.streams.map(s => String(s.dateStr || '').split(' ')[0]));
    const eventDates = new Set(rec.events.map(ev => String(ev.dateStr || '').split(' ')[0]));
    let extraSingSessions = 0;
    rec.setlistSessionKeys.forEach(sk => {
      const dPart = sk.split('__')[0];
      if (!streamDates.has(dPart) && !eventDates.has(dPart)) extraSingSessions += 1;
    });
    rec.releaseCount = Array.isArray(rec.releases) ? rec.releases.length : 0;
    rec.totalActivityCount = rec.videoCount + rec.streams.length + rec.eventCount + extraSingSessions + rec.releaseCount;

    const searchParts = [
      rec.name,
      ...rec.fullVideos.map(v => `${v.title || ''} ${v.composer || ''}`),
      ...rec.shortVideos.map(v => `${v.title || ''} ${v.composer || ''}`),
      ...rec.youtubeVideos.map(v => `${v.title || ''} ${v.channel || ''} ${v.note || ''}`),
      ...rec.streams.map(s => `${s.title || ''} ${(s.tags || []).join(' ')}`),
      ...rec.setlistRows.map(r => `${r.title || ''} ${r.streamTitle || ''}`),
      ...rec.events.map(ev => `${ev.title || ''} ${ev.type || ''}`),
      ...rec.releases.map(rel => `${rel.title || ''} ${rel.type || ''}`)
    ];
    rec.searchHay = searchParts.join(' ').normalize('NFKC').toLowerCase();
    return rec;
  });
}

// =========================================================================
// 3. おまけ：制作クレジット（Music / Illustration / Movie / MIX）カタログ構築
// =========================================================================
const EXPLORER_CREDIT_ROLE_META = {
  music:        { key: 'music',        label: 'Music',        color: '#9333ea' },
  illustration: { key: 'illustration', label: 'Illust',       color: '#ec4899' },
  movie:        { key: 'movie',        label: 'Movie',        color: '#06b6d4' },
  mix:          { key: 'mix',          label: 'MIX',          color: '#10b981' }
};

function buildExplorerCreditCatalog() {
  const fulls = filterExplorerArrayByScope(appData.fullVideos);
  const shorts = filterExplorerArrayByScope(appData.shortVideos);
  const releases = filterExplorerArrayByScope(appData.releases);

  const map = {};
  const ensureCreator = (rawName) => {
    const clean = cleanSingleLineField(rawName);
    if (!clean || clean === '-' || clean === '－') return null;
    if (!map[clean]) {
      map[clean] = {
        name: clean,
        worksByUid: {}, // uid -> { mode: 'full'|'short', item, roles: Set }
        roleCounts: { music: 0, illustration: 0, movie: 0, mix: 0 },
        yearCounts: {},
        firstDateStr: '',
        firstSortKey: '',
        firstTypeLabel: '',
        firstTypeColor: '',
        latestDateStr: '',
        latestSortKey: '',
        latestTypeLabel: '',
        latestTypeColor: ''
      };
    }
    return map[clean];
  };

  const registerVideoRole = (mode, v, roleKey, rawFieldVal, trackMeta = null) => {
    const s = cleanSingleLineField(rawFieldVal);
    if (!s || s === '-' || s === '－') return;
    const names = Array.from(new Set(splitPersonNames(s).map(x => x.trim()).filter(x => x && x !== '-' && x !== '－')));
    names.forEach(name => {
      const rec = ensureCreator(name);
      if (!rec) return;
      const uid = v._uid || `${mode}_${v.sortKey}_${v.title}`;
      const isFirstRoleOnVideo = !rec.worksByUid[uid];
      if (!rec.worksByUid[uid]) {
        rec.worksByUid[uid] = { mode, item: v, roles: new Set(), matchedTracks: [], sortKey: String(v.sortKey || '') };
      }
      if (!rec.worksByUid[uid].roles.has(roleKey)) {
        rec.worksByUid[uid].roles.add(roleKey);
        rec.roleCounts[roleKey] += 1;
      }
      if (trackMeta && trackMeta.title) {
        const tmKey = `${trackMeta.orderLabel || ''}__${trackMeta.title}`;
        if (!rec.worksByUid[uid].matchedTracks.some(x => `${x.orderLabel || ''}__${x.title}` === tmKey)) {
          rec.worksByUid[uid].matchedTracks.push(trackMeta);
        }
      }
      const isExcl = mode === 'full' ? isFullVideoExcluded(v) : !!v.isExcluded;
      if (isFirstRoleOnVideo && !isExcl) {
        if (v.year && v.year >= MIN_VISUAL_YEAR) {
          rec.yearCounts[v.year] = (rec.yearCounts[v.year] || 0) + 1;
        }
        const sk = String(v.sortKey || '').slice(0, 8);
        const ds = String(v.dateStr || '').split(' ')[0];
        const mLabel = mode === 'full' ? 'Full' : (mode === 'release' ? 'Release' : 'Short');
        const mCol = mode === 'full' ? '#7c3aed' : (mode === 'release' ? '#c026d3' : '#2563eb');
        if (sk && ds) {
          if (!rec.firstSortKey || sk < rec.firstSortKey) {
            rec.firstSortKey = sk; rec.firstDateStr = ds;
            rec.firstTypeLabel = mLabel; rec.firstTypeColor = mCol;
          }
          if (!rec.latestSortKey || sk >= rec.latestSortKey) {
            rec.latestSortKey = sk; rec.latestDateStr = ds;
            rec.latestTypeLabel = mLabel; rec.latestTypeColor = mCol;
          }
        }
      }
    });
  };

  fulls.forEach(v => {
    if (!v) return;
    registerVideoRole('full', v, 'music', v.composer);
    registerVideoRole('full', v, 'illustration', v.illustrator);
    registerVideoRole('full', v, 'movie', v.movie);
    registerVideoRole('full', v, 'mix', v.mix);
  });

  shorts.forEach(v => {
    if (!v) return;
    registerVideoRole('short', v, 'music', v.composer);
    registerVideoRole('short', v, 'illustration', v.illustrator);
    registerVideoRole('short', v, 'movie', v.movie);
    registerVideoRole('short', v, 'mix', v.mix);
  });

  releases.forEach(rel => {
    if (!rel) return;
    registerVideoRole('release', rel, 'illustration', rel.illustrator);
    const tracks = getReleaseEffectiveTracks(rel);
    tracks.forEach((tr, idx) => {
      if (tr.composer) {
        registerVideoRole('release', rel, 'music', tr.composer, {
          order: tr.order,
          orderLabel: formatReleaseTrackOrderLabel(tr.order, idx + 1),
          title: tr.title,
          collab: tr.collab || '',
          isCdOnly: !!tr.isCdOnly
        });
      }
    });
  });

  return Object.values(map).map(rec => {
    rec.works = Object.values(rec.worksByUid).map(w => ({
      ...w,
      rolesList: ['music', 'illustration', 'movie', 'mix'].filter(rk => w.roles.has(rk))
    }));
    if (!rec.latestSortKey && rec.works.length) {
      rec.works.forEach(({ item: v }) => {
        const sk = String(v.sortKey || '').slice(0, 8);
        const ds = String(v.dateStr || '').split(' ')[0];
        if (sk && ds) {
          if (!rec.firstSortKey || sk < rec.firstSortKey) { rec.firstSortKey = sk; rec.firstDateStr = ds; }
          if (!rec.latestSortKey || sk > rec.latestSortKey) { rec.latestSortKey = sk; rec.latestDateStr = ds; }
        }
      });
    }
    rec.fullWorkCount = rec.works.filter(w => w.mode === 'full').length;
    rec.shortWorkCount = rec.works.filter(w => w.mode === 'short').length;
    rec.releaseWorkCount = rec.works.filter(w => w.mode === 'release').length;
    rec.totalWorkCount = rec.works.length;
    const roleLabels = ['music', 'illustration', 'movie', 'mix']
      .filter(rk => rec.roleCounts[rk] > 0)
      .map(rk => EXPLORER_CREDIT_ROLE_META[rk].label);
    rec.searchHay = [
      rec.name,
      ...roleLabels,
      rec.roleCounts.illustration > 0 ? 'illustration illust' : '',
      ...rec.works.map(w => `${w.item.title || ''} ${w.item.dateStr || ''} ${(w.matchedTracks || []).map(t => t.title).join(' ')}`)
    ].join(' ').normalize('NFKC').toLowerCase();
    return rec;
  });
}

// =========================================================================
// UI切替・イベントハンドラ
// =========================================================================
function syncExplorerTopControlsUI() {
  const bSong = document.getElementById('expModeBtn-song');
  const bCollab = document.getElementById('expModeBtn-collab');
  const bCredit = document.getElementById('expModeBtn-credit');
  if (bSong) bSong.className = explorerMode === 'song' ? 'seg-btn-on' : 'seg-btn-off';
  if (bCollab) bCollab.className = explorerMode === 'collab' ? 'seg-btn-on' : 'seg-btn-off';
  if (bCredit) {
    bCredit.className = explorerMode === 'credit'
      ? 'px-2.5 py-1 rounded-[3px] border border-purple-700 bg-purple-700 text-[11px] font-bold text-white transition cursor-pointer'
      : 'px-2.5 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-purple-50 text-[11px] font-semibold text-slate-500 hover:text-purple-700 transition cursor-pointer';
  }

  const bAll = document.getElementById('expScopeBtn-all');
  const bYear = document.getElementById('expScopeBtn-year');
  if (bAll) bAll.className = explorerPeriodScope === 'all' ? 'seg-sm-on' : 'seg-sm-off';
  if (bYear) {
    bYear.className = explorerPeriodScope === 'year' ? 'seg-sm-on' : 'seg-sm-off';
    bYear.textContent = isAllYearsSelected() ? '対象年のみ' : `${formatSelectedYearsLabel(true)}のみ`;
  }

  const sInp = document.getElementById('expSearchInput');
  if (sInp) {
    sInp.placeholder = explorerMode === 'song'
      ? '曲名・Music・LIVE/配信タイトルで検索...'
      : (explorerMode === 'collab'
          ? 'コラボ相手名・動画・配信・曲名で検索...'
          : 'クリエイター名・曲名で検索...');
  }
  const clrBtn = document.getElementById('expSearchClearBtn');
  if (clrBtn && sInp) {
    clrBtn.classList.toggle('hidden', !sInp.value.trim());
  }

  const pillsWrap = document.getElementById('expFilterPillsWrap');
  if (pillsWrap) {
    let defs = [];
    let curFilter = 'all';
    if (explorerMode === 'song') {
      curFilter = explorerSongFilter;
      defs = [
        { key: 'all',     label: 'すべて' },
        { key: 'live',    label: 'LIVE' },
        { key: 'stream',  label: '歌枠' },
        { key: 'karaoke', label: 'カラオケ' },
        { key: 'full',    label: 'Full' },
        { key: 'short',   label: 'Short' },
        { key: 'release', label: 'Release' },
        { key: 'collab',  label: 'コラボ' }
      ];
    } else if (explorerMode === 'collab') {
      curFilter = explorerCollabFilter;
      defs = [
        { key: 'all',     label: 'すべて' },
        { key: 'video',   label: '動画あり' },
        { key: 'stream',  label: '配信あり' },
        { key: 'singing', label: '歌唱あり' },
        { key: 'youtube', label: 'Youtube' },
        { key: 'event',   label: 'Event' },
        { key: 'release', label: 'Release' }
      ];
    } else {
      curFilter = explorerCreditFilter;
      defs = [
        { key: 'all',          label: 'すべて' },
        { key: 'music',        label: 'Music' },
        { key: 'illustration', label: 'Illust' },
        { key: 'movie',        label: 'Movie' },
        { key: 'mix',          label: 'MIX' }
      ];
    }
    pillsWrap.innerHTML = `<div class="seg-wrap-sm">${defs.map(d =>
      `<button type="button" onclick="setExplorerSubFilter('${d.key}')" class="${curFilter === d.key ? 'seg-sm-on' : 'seg-sm-off'}">${escapeHtml(d.label)}</button>`
    ).join('')}</div>`;
  }

  const sortSel = document.getElementById('expSortSelect');
  if (sortSel) {
    let opts = [];
    let curSort = '';
    if (explorerMode === 'song') {
      curSort = explorerSongSort;
      opts = [
        { val: 'count_desc',  label: '歌唱回数：多い順' },
        { val: 'latest_desc', label: '最終歌唱：新しい順' },
        { val: 'first_asc',   label: '初披露：古い順' },
        { val: 'live_desc',   label: 'LIVE回数：多い順' },
        { val: 'name_asc',    label: '曲名順' }
      ];
    } else if (explorerMode === 'collab') {
      curSort = explorerCollabSort;
      opts = [
        { val: 'total_desc',  label: '共演数：多い順' },
        { val: 'latest_desc', label: '最終共演：新しい順' },
        { val: 'first_asc',   label: '初共演：古い順' },
        { val: 'hours_desc',  label: '配信時間：長い順' },
        { val: 'name_asc',    label: '名前順' }
      ];
    } else {
      curSort = explorerCreditSort;
      opts = [
        { val: 'count_desc',  label: '担当数：多い順' },
        { val: 'latest_desc', label: '最新投稿：新しい順' },
        { val: 'first_asc',   label: '初担当：古い順' },
        { val: 'name_asc',    label: '名前順' }
      ];
    }
    sortSel.innerHTML = opts.map(o => `<option value="${o.val}">${escapeHtml(o.label)}</option>`).join('');
    sortSel.value = opts.some(o => o.val === curSort) ? curSort : opts[0].val;
  }
}

function setExplorerMode(mode) {
  explorerMode = (mode === 'collab' || mode === 'credit') ? mode : 'song';
  renderExplorerSection();
}

function setExplorerPeriodScope(scope) {
  explorerPeriodScope = scope === 'year' ? 'year' : 'all';
  renderExplorerSection();
}

function setExplorerSubFilter(filterKey) {
  if (explorerMode === 'song') explorerSongFilter = filterKey;
  else if (explorerMode === 'collab') explorerCollabFilter = filterKey;
  else explorerCreditFilter = filterKey;
  renderExplorerDirectoryAndDetail();
}

function onExplorerSortChange(val) {
  if (explorerMode === 'song') explorerSongSort = val;
  else if (explorerMode === 'collab') explorerCollabSort = val;
  else explorerCreditSort = val;
  renderExplorerDirectoryAndDetail();
}

function onExplorerSearchInput() {
  const sInp = document.getElementById('expSearchInput');
  const clrBtn = document.getElementById('expSearchClearBtn');
  if (clrBtn && sInp) clrBtn.classList.toggle('hidden', !sInp.value.trim());
  renderExplorerDirectoryAndDetail();
}

function clearExplorerSearch() {
  const sInp = document.getElementById('expSearchInput');
  if (sInp) sInp.value = '';
  const clrBtn = document.getElementById('expSearchClearBtn');
  if (clrBtn) clrBtn.classList.add('hidden');
  renderExplorerDirectoryAndDetail();
}

function selectExplorerItemByIdx(idx) {
  if (explorerMode === 'song') {
    const item = _expSongFilteredCache[idx];
    if (!item) return;
    explorerSelectedSongKey = item.key;
    explorerSongHistPosFilter = 'all';
  } else if (explorerMode === 'collab') {
    const item = _expCollabFilteredCache[idx];
    if (!item) return;
    explorerSelectedPartnerName = item.name;
    explorerCollabCollapsedSecs.clear();
  } else {
    const item = _expCreditFilteredCache[idx];
    if (!item) return;
    explorerSelectedCreatorName = item.name;
    explorerCreditCollapsedSecs.clear();
  }
  renderExplorerDirectoryAndDetail(false);
  if (window.innerWidth < 1024) {
    const pane = document.getElementById('expDetailPane');
    if (pane) pane.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function jumpExplorerToCollab(partnerName) {
  const clean = cleanSingleLineField(partnerName);
  if (!clean) return;
  explorerMode = 'collab';
  explorerCollabFilter = 'all';
  explorerCollabDetailCat = 'all';
  explorerCollabCollapsedSecs.clear();
  explorerSelectedPartnerName = clean;
  const sInp = document.getElementById('expSearchInput');
  if (sInp) sInp.value = '';
  if (activeTab !== 'explorer') switchTab('explorer');
  else renderExplorerSection();
}

function jumpExplorerToSong(rawSongTitle) {
  const key = normalizeExplorerSongKey(rawSongTitle);
  if (!key) return;
  explorerMode = 'song';
  explorerSongFilter = 'all';
  explorerSongHistScope = 'all';
  explorerSongHistPosFilter = 'all';
  explorerSelectedSongKey = key;
  const sInp = document.getElementById('expSearchInput');
  if (sInp) sInp.value = '';
  if (activeTab !== 'explorer') switchTab('explorer');
  else renderExplorerSection();
}

function jumpExplorerToCreator(creatorName, roleFilter = 'all') {
  const clean = cleanSingleLineField(creatorName);
  if (!clean) return;
  explorerMode = 'credit';
  explorerCreditFilter = roleFilter || 'all';
  explorerCreditDetailRole = 'all';
  explorerCreditDetailCat = 'all';
  explorerCreditCollapsedSecs.clear();
  explorerSelectedCreatorName = clean;
  const sInp = document.getElementById('expSearchInput');
  if (sInp) sInp.value = '';
  if (activeTab !== 'explorer') switchTab('explorer');
  else renderExplorerSection();
}

function setExplorerSongHistScope(sc) {
  explorerSongHistScope = sc;
  renderExplorerDetailPaneOnly();
}

function setExplorerSongHistPosFilter(pf) {
  explorerSongHistPosFilter = (pf !== 'all' && explorerSongHistPosFilter === pf) ? 'all' : pf;
  renderExplorerDetailPaneOnly();
}

function toggleExplorerSongHistDateSort() {
  if (explorerSongHistSortBy === 'date') {
    explorerSongHistSortDir = explorerSongHistSortDir === 'desc' ? 'asc' : 'desc';
  } else {
    explorerSongHistSortBy = 'date';
    explorerSongHistSortDir = 'desc';
  }
  renderExplorerDetailPaneOnly();
}

function toggleExplorerSongHistOrderSort() {
  if (explorerSongHistSortBy === 'order') {
    explorerSongHistSortDir = explorerSongHistSortDir === 'asc' ? 'desc' : 'asc';
  } else {
    explorerSongHistSortBy = 'order';
    explorerSongHistSortDir = 'asc';
  }
  renderExplorerDetailPaneOnly();
}

function setExplorerCollabDetailCat(cat) {
  explorerCollabDetailCat = cat;
  if (cat !== 'all') {
    explorerCollabCollapsedSecs.delete(cat);
  }
  renderExplorerDetailPaneOnly();
}

function toggleExplorerCollabSectionCollapse(secKey) {
  if (explorerCollabCollapsedSecs.has(secKey)) {
    explorerCollabCollapsedSecs.delete(secKey);
  } else {
    explorerCollabCollapsedSecs.add(secKey);
  }
  renderExplorerDetailPaneOnly();
}

function toggleExplorerCollabDetailSort() {
  explorerCollabDetailSort = explorerCollabDetailSort === 'desc' ? 'asc' : 'desc';
  renderExplorerDetailPaneOnly();
}

function setExplorerCreditDetailRole(rk) {
  explorerCreditDetailRole = rk;
  renderExplorerDetailPaneOnly();
}

function setExplorerCreditDetailCat(cat) {
  explorerCreditDetailCat = ['full', 'short', 'release'].includes(cat) ? cat : 'all';
  if (explorerCreditDetailCat !== 'all') {
    explorerCreditCollapsedSecs.delete(explorerCreditDetailCat);
  }
  renderExplorerDetailPaneOnly();
}

function toggleExplorerCreditSectionCollapse(secKey) {
  if (explorerCreditCollapsedSecs.has(secKey)) {
    explorerCreditCollapsedSecs.delete(secKey);
  } else {
    explorerCreditCollapsedSecs.add(secKey);
  }
  renderExplorerDetailPaneOnly();
}

function toggleExplorerCreditDetailSort() {
  explorerCreditDetailSort = explorerCreditDetailSort === 'desc' ? 'asc' : 'desc';
  renderExplorerDetailPaneOnly();
}

function openExplorerSetlistSessionModal(rowIdx, fromCollab = false) {
  const row = fromCollab ? _expCurrentCollabSetlistRows[rowIdx] : _expCurrentSongSetlistRows[rowIdx];
  if (!row) return;
  const tp = normalizeSetlistType(row.type);
  const stTitle = cleanSingleLineField(row.streamTitle) || '(無題)';
  const sessionSongs = (appData.setlist || []).filter(r =>
    r &&
    r.dateStr === row.dateStr &&
    (cleanSingleLineField(r.streamTitle) || '(無題)') === stTitle &&
    normalizeSetlistType(r.type) === tp
  );
  showSetlistDetailModal(`${row.dateStr} ${stTitle}`, sortSessionSetlistRows(sessionSongs.length ? sessionSongs : [row]));
}

function openExplorerVideoDirectDetail(mode, uid) {
  const pool = mode === 'full'
    ? (appData.fullVideos || [])
    : (mode === 'youtube' ? (appData.youtubeVideos || []) : (appData.shortVideos || []));
  const v = pool.find(x => x && x._uid === uid);
  if (!v) return;
  if (typeof openDirectRecordDetail === 'function') {
    openDirectRecordDetail(mode, v);
  } else if (mode === 'youtube' && typeof openSingleYoutubeModal === 'function') {
    openSingleYoutubeModal(uid);
  } else {
    openSingleVideoModal(mode, uid);
  }
}

// =========================================================================
// メイン描画
// =========================================================================
function renderExplorerSection() {
  _expSessionMetaMap = buildExplorerSessionMetaMap();
  _expSongCatalogCache = buildExplorerSongCatalog();
  _expCollabCatalogCache = buildExplorerCollabCatalog();
  _expCreditCatalogCache = buildExplorerCreditCatalog();
  renderExplorerDirectoryAndDetail(true);
}

function renderExplorerDirectoryAndDetail(rebuildControls = true) {
  if (rebuildControls) syncExplorerTopControlsUI();

  const qRaw = (document.getElementById('expSearchInput')?.value || '').trim();
  const qTokens = qRaw.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  const qSongKey = qRaw ? normalizeExplorerSongKey(qRaw) : '';

  const totalBadge = document.getElementById('expTotalCountBadge');
  const dirEl = document.getElementById('expDirectoryList');
  if (!dirEl) return;

  if (explorerMode === 'song') {
    let list = _expSongCatalogCache.filter(g => {
      if (explorerSongFilter === 'live' && g.liveCount === 0) return false;
      if (explorerSongFilter === 'stream' && g.streamSingCount === 0) return false;
      if (explorerSongFilter === 'karaoke' && g.karaokeCount === 0) return false;
      if (explorerSongFilter === 'full' && !g.hasFull) return false;
      if (explorerSongFilter === 'short' && !g.hasShort) return false;
      if (explorerSongFilter === 'release' && !g.hasRelease) return false;
      if (explorerSongFilter === 'collab' && g.collabs.length === 0) return false;
      if (qTokens.length) {
        const hitTokens = qTokens.every(tok => g.searchHay.includes(tok));
        const hitNorm = qSongKey && g.key.includes(qSongKey);
        if (!hitTokens && !hitNorm) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (explorerSongSort === 'latest_desc') {
        const la = a.latestSortKey || a.latestActivitySortKey || '';
        const lb = b.latestSortKey || b.latestActivitySortKey || '';
        return lb.localeCompare(la) || b.validSetlistCount - a.validSetlistCount || a.displayTitle.localeCompare(b.displayTitle, 'ja');
      }
      if (explorerSongSort === 'first_asc') {
        const fa = a.firstSortKey || a.firstActivitySortKey || '99999999';
        const fb = b.firstSortKey || b.firstActivitySortKey || '99999999';
        return fa.localeCompare(fb) || b.validSetlistCount - a.validSetlistCount || a.displayTitle.localeCompare(b.displayTitle, 'ja');
      }
      if (explorerSongSort === 'live_desc') {
        return b.liveCount - a.liveCount || b.validSetlistCount - a.validSetlistCount || a.displayTitle.localeCompare(b.displayTitle, 'ja');
      }
      if (explorerSongSort === 'name_asc') {
        return a.displayTitle.localeCompare(b.displayTitle, 'ja');
      }
      const la = a.latestSortKey || a.latestActivitySortKey || '';
      const lb = b.latestSortKey || b.latestActivitySortKey || '';
      return b.validSetlistCount - a.validSetlistCount || lb.localeCompare(la) || a.displayTitle.localeCompare(b.displayTitle, 'ja');
    });

    _expSongFilteredCache = list;
    if (totalBadge) {
      totalBadge.textContent = list.length === _expSongCatalogCache.length
        ? `全 ${list.length}曲`
        : `${list.length} / ${_expSongCatalogCache.length}曲`;
    }

    if (!list.some(g => g.key === explorerSelectedSongKey)) {
      explorerSelectedSongKey = list.length ? list[0].key : '';
    }

    if (!list.length) {
      dirEl.innerHTML = `<div class="py-10 text-center text-xs text-slate-400">条件に一致する楽曲がありません</div>`;
    } else {
      dirEl.innerHTML = list.map((g, idx) => {
        const active = g.key === explorerSelectedSongKey;
        const tags = [];
        if (g.liveCount > 0) tags.push(`<span class="text-rose-600 font-bold">LIVE ${g.liveCount}</span>`);
        if (g.streamSingCount > 0) tags.push(`<span class="text-purple-700 font-semibold">歌枠 ${g.streamSingCount}</span>`);
        if (g.karaokeCount > 0) tags.push(`<span class="text-amber-600 font-semibold">カラオケ ${g.karaokeCount}</span>`);
        // Full・Shortは項目ラベルのみ表示（回数カウントは表示しない）
        if (g.hasFull) tags.push(`<span class="text-violet-700 font-bold">Full</span>`);
        if (g.hasShort) tags.push(`<span class="text-blue-600 font-semibold">Short</span>`);
        if (g.hasRelease) {
          const onlyCd = g.releaseEntries.every(e => e.hasCdOnly && !e.hasDigital);
          tags.push(`<span class="text-fuchsia-600 font-bold">Release${onlyCd ? '(CD限定)' : ''}</span>`);
        }

        const dispDate = g.latestDateStr || g.latestActivityDateStr || '';
        const countHtml = g.validSetlistCount > 0
          ? `<span class="text-[11px] font-mono font-bold text-purple-700 shrink-0">×${g.validSetlistCount}</span>`
          : '';

        return `<button type="button" onclick="selectExplorerItemByIdx(${idx})" class="w-full py-2 px-2 text-left transition cursor-pointer ${active ? 'exp-dir-item-active' : 'hover:bg-purple-50/40'}">
          <div class="flex items-baseline justify-between gap-2">
            <span class="text-xs font-bold text-slate-800 truncate">${escapeHtml(g.displayTitle)}</span>
            ${countHtml}
          </div>
          <div class="flex items-center justify-between gap-2 mt-0.5 text-[10px]">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 truncate">${tags.join('<span class="text-slate-300">·</span>') || '<span class="text-slate-400">-</span>'}</div>
            <span class="font-mono text-slate-400 shrink-0">${escapeHtml(dispDate)}</span>
          </div>
        </button>`;
      }).join('');
    }
  } else if (explorerMode === 'collab') {
    let list = _expCollabCatalogCache.filter(c => {
      if (explorerCollabFilter === 'video' && c.videoCount === 0) return false;
      if (explorerCollabFilter === 'stream' && c.streams.length === 0) return false;
      if (explorerCollabFilter === 'singing' && c.setlistRows.length === 0) return false;
      if (explorerCollabFilter === 'youtube' && !(c.youtubeCount > 0)) return false;
      if (explorerCollabFilter === 'event' && c.eventCount === 0) return false;
      if (explorerCollabFilter === 'release' && c.releaseCount === 0) return false;
      if (qTokens.length) {
        if (!qTokens.every(tok => c.searchHay.includes(tok))) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (explorerCollabSort === 'latest_desc') {
        return b.latestSortKey.localeCompare(a.latestSortKey) || b.totalActivityCount - a.totalActivityCount || a.name.localeCompare(b.name, 'ja');
      }
      if (explorerCollabSort === 'first_asc') {
        const fa = a.firstSortKey || '99999999';
        const fb = b.firstSortKey || '99999999';
        return fa.localeCompare(fb) || b.totalActivityCount - a.totalActivityCount || a.name.localeCompare(b.name, 'ja');
      }
      if (explorerCollabSort === 'hours_desc') {
        return b.totalStreamSec - a.totalStreamSec || b.totalActivityCount - a.totalActivityCount || a.name.localeCompare(b.name, 'ja');
      }
      if (explorerCollabSort === 'name_asc') {
        return a.name.localeCompare(b.name, 'ja');
      }
      return b.totalActivityCount - a.totalActivityCount || b.setlistSongCount - a.setlistSongCount || b.latestSortKey.localeCompare(a.latestSortKey) || a.name.localeCompare(b.name, 'ja');
    });

    _expCollabFilteredCache = list;
    if (totalBadge) {
      totalBadge.textContent = list.length === _expCollabCatalogCache.length
        ? `全 ${list.length}名`
        : `${list.length} / ${_expCollabCatalogCache.length}名`;
    }

    if (!list.some(c => c.name === explorerSelectedPartnerName)) {
      explorerSelectedPartnerName = list.length ? list[0].name : '';
    }

    if (!list.length) {
      dirEl.innerHTML = `<div class="py-10 text-center text-xs text-slate-400">条件に一致するコラボ相手がいません</div>`;
    } else {
      dirEl.innerHTML = list.map((c, idx) => {
        const active = c.name === explorerSelectedPartnerName;
        const parts = [];
        if (c.fullVideos.length > 0) parts.push(`<span class="text-violet-700 font-bold">Full ${c.fullVideos.length}</span>`);
        if (c.shortVideos.length > 0) parts.push(`<span class="text-blue-600 font-semibold">Short ${c.shortVideos.length}</span>`);
        if (c.youtubeCount > 0) parts.push(`<span class="text-sky-600 font-bold">Youtube ${c.youtubeCount}</span>`);
        if (c.streams.length > 0) parts.push(`<span class="text-purple-700 font-semibold">配信 ${c.streams.length}</span>`);
        if (c.setlistSongCount > 0) parts.push(`<span class="text-amber-700 font-semibold">歌唱 ${c.setlistSongCount}曲</span>`);
        if (c.eventCount > 0) parts.push(`<span class="text-rose-600 font-bold">Event ${c.eventCount}</span>`);
        if (c.releaseCount > 0) parts.push(`<span class="text-fuchsia-600 font-bold">Release ${c.releaseCount}</span>`);

        return `<button type="button" onclick="selectExplorerItemByIdx(${idx})" class="w-full py-2 px-2 text-left transition cursor-pointer ${active ? 'exp-dir-item-active' : 'hover:bg-purple-50/40'}">
          <div class="flex items-baseline justify-between gap-2">
            <span class="text-xs font-bold text-slate-800 truncate">${escapeHtml(c.name)}</span>
            <span class="text-[11px] font-mono font-bold text-purple-700 shrink-0">計${c.totalActivityCount}件</span>
          </div>
          <div class="flex items-center justify-between gap-2 mt-0.5 text-[10px]">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 truncate">${parts.join('<span class="text-slate-300">·</span>') || '<span class="text-slate-400">-</span>'}</div>
            <span class="font-mono text-slate-400 shrink-0">${escapeHtml(c.latestDateStr || '')}</span>
          </div>
        </button>`;
      }).join('');
    }
  } else {
    // 制作クレジット（おまけ検索）
    let list = _expCreditCatalogCache.filter(cr => {
      if (explorerCreditFilter !== 'all' && !(cr.roleCounts[explorerCreditFilter] > 0)) return false;
      if (qTokens.length) {
        if (!qTokens.every(tok => cr.searchHay.includes(tok))) return false;
      }
      return true;
    });

    const getSortWorkCnt = cr => explorerCreditFilter === 'all' ? cr.totalWorkCount : (cr.roleCounts[explorerCreditFilter] || 0);
    list.sort((a, b) => {
      if (explorerCreditSort === 'latest_desc') {
        return b.latestSortKey.localeCompare(a.latestSortKey) || getSortWorkCnt(b) - getSortWorkCnt(a) || a.name.localeCompare(b.name, 'ja');
      }
      if (explorerCreditSort === 'first_asc') {
        const fa = a.firstSortKey || '99999999';
        const fb = b.firstSortKey || '99999999';
        return fa.localeCompare(fb) || getSortWorkCnt(b) - getSortWorkCnt(a) || a.name.localeCompare(b.name, 'ja');
      }
      if (explorerCreditSort === 'name_asc') {
        return a.name.localeCompare(b.name, 'ja');
      }
      return getSortWorkCnt(b) - getSortWorkCnt(a) || b.totalWorkCount - a.totalWorkCount || b.latestSortKey.localeCompare(a.latestSortKey) || a.name.localeCompare(b.name, 'ja');
    });

    _expCreditFilteredCache = list;
    if (totalBadge) {
      totalBadge.textContent = list.length === _expCreditCatalogCache.length
        ? `全 ${list.length}名`
        : `${list.length} / ${_expCreditCatalogCache.length}名`;
    }

    if (!list.some(cr => cr.name === explorerSelectedCreatorName)) {
      explorerSelectedCreatorName = list.length ? list[0].name : '';
    }

    if (!list.length) {
      dirEl.innerHTML = `<div class="py-10 text-center text-xs text-slate-400">条件に一致するクリエイターがいません</div>`;
    } else {
      dirEl.innerHTML = list.map((cr, idx) => {
        const active = cr.name === explorerSelectedCreatorName;
        const parts = [];
        if (cr.roleCounts.music > 0) parts.push(`<span class="text-purple-700 font-semibold">Music ${cr.roleCounts.music}</span>`);
        if (cr.roleCounts.illustration > 0) parts.push(`<span class="text-pink-600 font-semibold">Illust ${cr.roleCounts.illustration}</span>`);
        if (cr.roleCounts.movie > 0) parts.push(`<span class="text-sky-600 font-semibold">Movie ${cr.roleCounts.movie}</span>`);
        if (cr.roleCounts.mix > 0) parts.push(`<span class="text-emerald-600 font-semibold">MIX ${cr.roleCounts.mix}</span>`);

        const cntVal = explorerCreditFilter === 'all' ? cr.totalWorkCount : cr.roleCounts[explorerCreditFilter];
        return `<button type="button" onclick="selectExplorerItemByIdx(${idx})" class="w-full py-2 px-2 text-left transition cursor-pointer ${active ? 'exp-dir-item-active' : 'hover:bg-purple-50/40'}">
          <div class="flex items-baseline justify-between gap-2">
            <span class="text-xs font-bold text-slate-800 truncate">${escapeHtml(cr.name)}</span>
            <span class="text-[11px] font-mono font-bold text-purple-700 shrink-0">${cntVal}作</span>
          </div>
          <div class="flex items-center justify-between gap-2 mt-0.5 text-[10px]">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 truncate">${parts.join('<span class="text-slate-300">·</span>')}</div>
            <span class="font-mono text-slate-400 shrink-0">${escapeHtml(cr.latestDateStr || '')}</span>
          </div>
        </button>`;
      }).join('');
    }
  }

  renderExplorerDetailPaneOnly();
}

function renderExplorerDetailPaneOnly() {
  const pane = document.getElementById('expDetailPane');
  if (!pane) return;

  if (explorerMode === 'song') {
    const song = _expSongCatalogCache.find(g => g.key === explorerSelectedSongKey);
    if (!song) {
      pane.innerHTML = `<div class="py-16 text-center text-xs text-slate-400">左の一覧から楽曲を選択してください</div>`;
      return;
    }
    pane.innerHTML = buildExplorerSongDetailHtml(song);
  } else if (explorerMode === 'collab') {
    const partner = _expCollabCatalogCache.find(c => c.name === explorerSelectedPartnerName);
    if (!partner) {
      pane.innerHTML = `<div class="py-16 text-center text-xs text-slate-400">左の一覧からコラボ相手を選択してください</div>`;
      return;
    }
    pane.innerHTML = buildExplorerCollabDetailHtml(partner);
  } else {
    const creator = _expCreditCatalogCache.find(cr => cr.name === explorerSelectedCreatorName);
    if (!creator) {
      pane.innerHTML = `<div class="py-16 text-center text-xs text-slate-400">左の一覧からクリエイターを選択してください</div>`;
      return;
    }
    pane.innerHTML = buildExplorerCreatorDetailHtml(creator);
  }
}

// =========================================================================
// 右ペイン①：楽曲カルテ HTML構築（LIVE・歌枠の歌唱日・曲順にフォーカス）
// =========================================================================

function buildExplorerSongDetailHtml(song) {
  const aliasTitles = Array.from(song.allTitlesSet).filter(t => t !== song.displayTitle);

  const breakParts = [];
  if (song.liveCount > 0) breakParts.push(`LIVE ${song.liveCount}`);
  if (song.streamSingCount > 0) breakParts.push(`歌枠 ${song.streamSingCount}`);
  if (song.karaokeCount > 0) breakParts.push(`カラオケ ${song.karaokeCount}`);
  const breakText = breakParts.length ? breakParts.join(' / ') : '歌唱記録なし';

  const yearChips = Object.entries(song.yearCounts)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([yr, cnt]) => `<span class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 text-slate-600 font-mono text-[10px] font-semibold">${yr}: ${cnt}</span>`)
    .join('');

  // Musicクレジット ＆ 本家URLリンク（カルテ上からワンクリックで開閉・編集可能）
  const musicCreditHtml = song.composers.length
    ? `<span class="inline-flex flex-wrap items-center gap-1 text-xs text-slate-500 shrink-0">
        <span class="font-semibold">Music:</span>
        ${song.composers.map(c =>
          `<button type="button" onclick="jumpExplorerToCreator('${escapeJsAttr(c)}', 'music')" class="font-bold text-slate-700 hover:text-purple-700 hover:underline cursor-pointer" title="「${escapeHtml(c)}」の担当作品一覧を開く">${escapeHtml(c)}</button>`
        ).join('<span>, </span>')}
      </span>`
    : '';

  const origUrl = String(song.origUrl || '').trim();
  const origPlatformHint = /youtu\.be|youtube\.com/i.test(origUrl)
    ? 'YouTube'
    : (/nicovideo\.jp|nico\.ms/i.test(origUrl) ? 'ニコニコ' : '');
  const origBtnLabel = origPlatformHint ? `本家 (${origPlatformHint}) ↗` : '本家URL ↗';

  const origUrlLinkHtml = origUrl
    ? `<a href="${escapeHtml(origUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-[11px] font-bold text-purple-700 transition whitespace-nowrap shrink-0" title="本家動画・原曲を開く">${escapeHtml(origBtnLabel)}</a>`
    : '';

  // セットリスト曲順割合に基づく曲順実績バッジ（1番目 / 前半 / 中盤 / 終盤 / ラスト / EN）＆ コラボ相手チップ
  const posCounts = song.posCounts || {};
  const posTotal = song.posClassifiedTotal || 0;
  const posBadges = EXPLORER_TRACK_POS_ORDER
    .filter(pk => (posCounts[pk] || 0) > 0)
    .map(pk => {
      const cnt = posCounts[pk];
      const meta = EXPLORER_TRACK_POS_META[pk];
      const isSelected = explorerSongHistPosFilter === pk;
      const cls = isSelected ? meta.chipActive : meta.chipIdle;
      let tip = '';
      if (pk === 'unentered') {
        const allValid = Math.max(1, song.validSetlistCount || cnt);
        const pctAll = Math.round((cnt / allValid) * 100);
        tip = `${meta.desc}：${cnt}回（全${song.validSetlistCount || cnt}回中 ${pctAll}%・クリックで履歴を絞り込み）`;
      } else {
        const pct = posTotal > 0 ? Math.round((cnt / posTotal) * 100) : 0;
        tip = `${meta.desc}：${cnt}回（曲順記録${posTotal}回中 ${pct}%・クリックで履歴を絞り込み）`;
      }
      return `<button type="button" onclick="setExplorerSongHistPosFilter('${pk}')" class="px-2 py-0.5 rounded-[2px] border text-[10px] font-bold transition cursor-pointer ${cls}" title="${escapeHtml(tip)}">${escapeHtml(meta.label)} ${cnt}回</button>`;
    });

  const metaTagsRowParts = [];
  if (posBadges.length > 0) {
    metaTagsRowParts.push(`<div class="inline-flex flex-wrap items-center gap-1.5"><span class="text-[10.5px] font-bold text-slate-500">曲順実績：</span>${posBadges.join('')}</div>`);
  }
  if (song.collabs.length > 0) {
    metaTagsRowParts.push(`<div class="inline-flex flex-wrap items-center gap-1.5"><span class="text-[10.5px] font-bold text-slate-500">コラボ共演：</span>${song.collabs.map(p =>
      `<button type="button" onclick="jumpExplorerToCollab('${escapeJsAttr(p)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[10.5px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer" title="クリックで「${escapeHtml(p)}」のコラボ履歴を開く"><span>${escapeHtml(p)}</span><span class="text-[9px] opacity-75">▸</span></button>`
    ).join('')}</div>`);
  }
  const extraBadgesRowHtml = metaTagsRowParts.length
    ? `<div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1">${metaTagsRowParts.join('')}</div>`
    : '';

  // 0. 収録リリース（正方形ジャケット ＆ トラック番号 ＆ 詳細連動）
  const releaseEntries = (song.releaseEntries || []).slice().sort((a, b) =>
    String(b.release.sortKey || '').localeCompare(String(a.release.sortKey || ''))
  );
  let releasesSectionHtml = '';
  if (releaseEntries.length > 0) {
    releasesSectionHtml = `
      <div class="space-y-1.5 pb-3.5 sec-divider-b">
        <div class="flex items-center justify-between gap-2">
          <h4 class="text-xs sm:text-sm font-bold text-slate-800">収録リリース</h4>
        </div>
        <div class="sec-table-wrap">
          <div class="exp-table-scroll max-h-56 custom-scroll">
            <table class="w-full text-[11px] text-left">
              <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
                <tr>
                  <th class="py-1.5 px-2 w-16"></th>
                  <th class="py-1.5 px-2">リリース日</th>
                  <th class="py-1.5 px-2">種別 / 曲順</th>
                  <th class="py-1.5 px-2">リリース名</th>
                  <th class="py-1.5 px-2">クレジット / 備考</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${releaseEntries.map(({ release: rel, track: tr, orderLabels, trackCollabs, trackComments, hasCdOnly, hasDigital }) => {
                  const excl = !!rel.isExcluded;
                  const cleanRelTitle = cleanSingleLineField(rel.title || '(無題)');
                  const relUrl = String(rel.url || '').trim();
                  const tp = String(rel.type || 'Album').trim() || 'Album';
                  const ordText = (orderLabels && orderLabels.length) ? orderLabels.join(', ') : '';
                  const edBadgesHtml = [
                    hasDigital ? renderReleaseTrackEditionBadge(false, true) : '',
                    hasCdOnly ? renderReleaseTrackEditionBadge(true, false) : ''
                  ].filter(Boolean).join('');
                  const titleInner = renderExcludedTitleHtml(cleanRelTitle, excl, '回数除外');
                  const titleCell = relUrl
                    ? `<a href="${escapeHtml(relUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline inline-flex items-center gap-1">${titleInner}<span class="text-[10px] text-purple-500">↗</span></a>`
                    : titleInner;
                  const songTrackCollabStr = (Array.isArray(trackCollabs) && trackCollabs.length)
                    ? trackCollabs.join(', ')
                    : (tr && tr.collab ? tr.collab : '');
                  const trCommentStr = (Array.isArray(trackComments) && trackComments.length)
                    ? trackComments.join(' / ')
                    : cleanSingleLineField((tr && tr.comment) || '');
                  const metaLine1 = [
                    tr && tr.composer ? `Music: ${tr.composer}` : '',
                    rel.illustrator ? `Illust: ${rel.illustrator}` : ''
                  ].filter(Boolean).join(' · ');
                  const metaLine2 = [
                    songTrackCollabStr ? `コラボ: ${songTrackCollabStr}` : '',
                    rel.note || ''
                  ].filter(Boolean).join(' · ');

                  return `<tr onclick="openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="hover:bg-purple-50/40 cursor-pointer ${excl ? 'opacity-65' : ''}" title="クリックでリリースの全収録曲・詳細を表示">
                    <td class="py-1.5 px-2 w-16 whitespace-nowrap">${renderReleaseThumbHtml(rel.thumb, cleanRelTitle, rel.thumbPos, rel._uid, 'w-12 h-12', relUrl)}</td>
                    <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(rel.dateStr || '')}</td>
                    <td class="py-1.5 px-2 whitespace-nowrap">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        ${renderColoredBadge(`Release · ${tp}`, getReleaseTypeColor(tp))}
                        ${ordText ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200/80 font-mono text-[10px] font-bold">${escapeHtml(ordText)}</span>` : ''}
                        ${edBadgesHtml}
                      </div>
                    </td>
                    <td class="py-1.5 px-2 detail-title-cell font-bold text-slate-800">
                      <div>${titleCell}</div>
                      ${trCommentStr ? `<div class="mt-0.5 px-1.5 py-0.5 rounded-[2px] rel-track-comment-box text-[10.5px] font-normal leading-snug break-words">${escapeHtml(trCommentStr)}</div>` : ''}
                    </td>
                    <td class="py-1.5 px-2 text-slate-600 whitespace-nowrap">
                      ${metaLine1 ? `<div class="truncate max-w-[16rem]" title="${escapeHtml(metaLine1)}">${escapeHtml(metaLine1)}</div>` : ''}
                      ${metaLine2 ? `<div class="text-[10px] text-slate-400 truncate max-w-[16rem] ${metaLine1 ? 'mt-0.5' : ''}" title="${escapeHtml(metaLine2)}">${escapeHtml(metaLine2)}</div>` : ''}
                      ${(!metaLine1 && !metaLine2 && !trCommentStr) ? '<span class="text-slate-300">-</span>' : ''}
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  // 1. 投稿動画（Full / Short 項目自体は表示し、本数カウント表示は省く）
  const allVideos = [
    ...song.fullVideos.map(v => ({ mode: 'full', item: v })),
    ...song.shortVideos.map(v => ({ mode: 'short', item: v }))
  ].sort((a, b) => String(b.item.sortKey || '').localeCompare(String(a.item.sortKey || '')));

  let videosSectionHtml = '';
  if (allVideos.length > 0) {
    videosSectionHtml = `
      <div class="space-y-1.5 pb-3.5 sec-divider-b">
        <div class="flex items-center justify-between gap-2">
          <h4 class="text-xs sm:text-sm font-bold text-slate-800">投稿動画</h4>
        </div>
        <div class="sec-table-wrap">
          <div class="exp-table-scroll max-h-64 custom-scroll">
            <table class="w-full text-[11px] text-left">
              <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
                <tr>
                  <th class="py-1.5 px-2 w-24"></th>
                  <th class="py-1.5 px-2">投稿日</th>
                  <th class="py-1.5 px-2">区分</th>
                  <th class="py-1.5 px-2">タイトル</th>
                  <th class="py-1.5 px-2">Vocal / 媒体</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${allVideos.map(({ mode, item: v }) => {
                  const excl = mode === 'full' ? isFullVideoExcluded(v) : !!v.isExcluded;
                  const cleanTitle = cleanSingleLineField(v.title);
                  const vidUrl = String(v.url || '').trim();
                  const vocals = getVideoVocalNames(v).join(', ');
                  const badgeHtml = mode === 'full'
                    ? renderColoredBadge(`Full · ${v.type || 'Solo'}`, getFullTypeColor(v.type))
                    : renderColoredBadge(`Short · ${v.category || 'Shortのみ'}`, getShortCatColor(v.category));
                  const titleInner = renderExcludedTitleHtml(cleanTitle, excl, '回数除外');
                  const titleCell = vidUrl
                    ? `<a href="${escapeHtml(vidUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline inline-flex items-center gap-1">${titleInner}<span class="text-[10px] text-purple-500">↗</span></a>`
                    : titleInner;
                  return `<tr onclick="openExplorerVideoDirectDetail('${mode}', '${escapeJsAttr(v._uid)}')" class="hover:bg-purple-50/40 cursor-pointer ${excl ? 'opacity-65' : ''}" title="クリックで動画詳細・クレジットを表示">
                    <td class="py-1.5 px-2 w-24 whitespace-nowrap">${renderVideoThumbHtml(vidUrl, cleanTitle, v.thumbUrl, v.thumbPos, v._uid)}</td>
                    <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(v.dateStr)}</td>
                    <td class="py-1.5 px-2 whitespace-nowrap">${badgeHtml}</td>
                    <td class="py-1.5 px-2 detail-title-cell">${titleCell}</td>
                    <td class="py-1.5 px-2 text-slate-600 whitespace-nowrap">
                      <div class="truncate max-w-[12rem]" title="Vocal: ${escapeHtml(vocals)}">${escapeHtml(vocals)}</div>
                      ${v.platform ? `<div class="text-[10px] text-slate-400">${escapeHtml(v.platform)}</div>` : ''}
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  // 2. LIVE・歌枠 歌唱履歴テーブル
  const totalSlRows = song.setlistRows.length;
  const liveRowsCnt = song.setlistRows.filter(r => isExplorerLiveSetlistType(r.type)).length;
  const streamRowsCnt = totalSlRows - liveRowsCnt;
  const activePosFilterKeys = EXPLORER_TRACK_POS_ORDER.filter(pk => (posCounts[pk] || 0) > 0 || explorerSongHistPosFilter === pk);

  let filteredRows = song.setlistRows.filter(r => {
    if (explorerSongHistScope === 'live' && !isExplorerLiveSetlistType(r.type)) return false;
    if (explorerSongHistScope === 'stream' && isExplorerLiveSetlistType(r.type)) return false;
    if (explorerSongHistPosFilter !== 'all') {
      const pos = getRowPositionFlags(r);
      if (pos.posKey !== explorerSongHistPosFilter) return false;
    }
    return true;
  });

  filteredRows.sort((a, b) => {
    if (explorerSongHistSortBy === 'order') {
      const ra = getTrackOrderSortRank(a);
      const rb = getTrackOrderSortRank(b);
      if (ra !== rb) {
        if (ra === 999999) return 1;
        if (rb === 999999) return -1;
        return explorerSongHistSortDir === 'asc' ? (ra - rb) : (rb - ra);
      }
      return compareSetlistRowsByDateAndOrder(a, b, 'desc');
    }
    return compareSetlistRowsByDateAndOrder(a, b, explorerSongHistSortDir);
  });
  _expCurrentSongSetlistRows = filteredRows;

  const dateArrow = explorerSongHistSortBy === 'date' ? (explorerSongHistSortDir === 'desc' ? '↓' : '↑') : '⇅';
  const orderArrow = explorerSongHistSortBy === 'order' ? (explorerSongHistSortDir === 'asc' ? '↑' : '↓') : '⇅';

  const setlistSectionHtml = `
    <div class="space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <h4 class="text-xs sm:text-sm font-bold text-slate-800">LIVE・歌枠 歌唱履歴</h4>
          <div class="seg-wrap-sm">
            <button type="button" onclick="setExplorerSongHistScope('all')" class="${explorerSongHistScope === 'all' ? 'seg-sm-on' : 'seg-sm-off'}">すべて (${totalSlRows})</button>
            <button type="button" onclick="setExplorerSongHistScope('live')" class="${explorerSongHistScope === 'live' ? 'seg-sm-on' : 'seg-sm-off'}">LIVE (${liveRowsCnt})</button>
            <button type="button" onclick="setExplorerSongHistScope('stream')" class="${explorerSongHistScope === 'stream' ? 'seg-sm-on' : 'seg-sm-off'}">歌枠・カラオケ (${streamRowsCnt})</button>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          ${activePosFilterKeys.length > 0 ? `
            <div class="seg-wrap-sm">
              <button type="button" onclick="setExplorerSongHistPosFilter('all')" class="${explorerSongHistPosFilter === 'all' ? 'seg-sm-on' : 'seg-sm-off'}">全曲順</button>
              ${activePosFilterKeys.map(pk => `<button type="button" onclick="setExplorerSongHistPosFilter('${pk}')" class="${explorerSongHistPosFilter === pk ? 'seg-sm-on' : 'seg-sm-off'}">${escapeHtml(EXPLORER_TRACK_POS_META[pk].label)}</button>`).join('')}
            </div>
          ` : ''}
          <button type="button" onclick="toggleExplorerSongHistDateSort()" class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">日付 ${dateArrow}</button>
        </div>
      </div>

      ${filteredRows.length ? `
        <div class="sec-table-wrap">
          <div class="exp-table-scroll max-h-[58vh] custom-scroll">
          <table class="w-full text-[11px] text-left">
            <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
              <tr>
                <th class="py-2 px-2.5 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleExplorerSongHistDateSort()">日付 ${dateArrow}</th>
                <th class="py-2 px-2 text-center w-20 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleExplorerSongHistOrderSort()" title="クリックで曲順で並び替え">曲順 ${orderArrow}</th>
                <th class="py-2 px-2.5">種別</th>
                <th class="py-2 px-2.5">配信 / LIVE タイトル</th>
                <th class="py-2 px-2.5">コラボ / 備考</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${filteredRows.map((r, rIdx) => {
                const excl = isSetlistRowExcluded(r);
                const hasOrd = hasValidTrackOrder(r);
                const ordTxt = hasOrd ? formatTrackOrderBadge(r) : '-';
                const pos = getRowPositionFlags(r);
                const ordCls = !hasOrd
                  ? 'text-slate-300'
                  : ((pos.posKey && EXPLORER_TRACK_POS_META[pos.posKey]) ? EXPLORER_TRACK_POS_META[pos.posKey].cellCls : 'text-purple-700 font-bold');
                const ordTitleAttr = (hasOrd && pos.posLabel)
                  ? ` title="${escapeHtml(ordTxt)}${pos.mainSetTotal ? ` / ${pos.mainSetTotal}曲` : ''}（${escapeHtml(pos.posLabel)}）"`
                  : '';
                const totalSuffixHtml = (hasOrd && pos.mainSetTotal)
                  ? `<span class="text-[9.5px] text-slate-400 font-normal ml-0.5">/${pos.mainSetTotal}</span>`
                  : '';
                const stTitle = cleanSingleLineField(r.streamTitle) || '(無題)';
                const partners = splitPersonNames(r.collab || '').filter(p => !isExplorerSelfPerson(p));
                const partnerLinks = partners.map(p =>
                  `<button type="button" onclick="event.stopPropagation(); jumpExplorerToCollab('${escapeJsAttr(p)}')" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer" title="「${escapeHtml(p)}」のコラボ履歴を開く">${escapeHtml(p)} ▸</button>`
                ).join(' ');
                const noteHtml = [partnerLinks, renderOneChorusBadge(r.isOneChorus)].filter(Boolean).join(' ');

                return `<tr onclick="openExplorerSetlistSessionModal(${rIdx}, false)" class="hover:bg-purple-50/40 cursor-pointer transition ${excl ? 'bg-slate-50/80 text-slate-400' : ''}" title="クリックでこの日のセットリスト全体を表示">
                  <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(r.dateStr)}</td>
                  <td class="py-1.5 px-2 font-mono text-center whitespace-nowrap ${ordCls}"${ordTitleAttr}>${escapeHtml(ordTxt)}${totalSuffixHtml}</td>
                  <td class="py-1.5 px-2.5 whitespace-nowrap">${renderColoredBadge(normalizeSetlistType(r.type), getSetlistTypeColor(r.type))}</td>
                  <td class="py-1.5 px-2.5 detail-title-cell">
                    <div class="detail-title-clamp font-semibold text-slate-800" title="${escapeHtml(stTitle)}">${renderExcludedTitleHtml(stTitle, excl, '回数除外')}</div>
                  </td>
                  <td class="py-1.5 px-2.5 whitespace-nowrap">${noteHtml || '<span class="text-slate-300">-</span>'}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
          </div>
        </div>
      ` : `<div class="py-8 text-center text-xs text-slate-400">${totalSlRows === 0 ? 'LIVE・歌枠での歌唱記録はありません' : '絞り込み条件に一致する歌唱履歴がありません'}</div>`}
    </div>`;

  return `
    <div class="pb-3.5 sec-divider-b space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0">
          <h3 class="text-base sm:text-lg font-bold text-slate-900 break-words">${escapeHtml(song.displayTitle)}</h3>
          ${aliasTitles.length ? `<div class="text-[10.5px] text-slate-400 mt-0.5">関連表記：${escapeHtml(aliasTitles.join(' / '))}</div>` : ''}
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
          ${musicCreditHtml}
          ${origUrlLinkHtml}
          <button type="button" onclick="copyCurrentShareUrl('「${escapeJsAttr(song.displayTitle)}」')" class="share-url-btn" title="この楽曲カルテの共有URLをコピー"><svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span>URLコピー</span></button>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <div class="pr-2 sm:border-r sec-divider-r">
          <div class="text-[10.5px] font-bold text-purple-600">総歌唱回数</div>
          <div class="mt-0.5 flex items-baseline gap-1">
            <span class="text-lg font-bold text-slate-900">${song.validSetlistCount}</span>
            <span class="text-[11px] font-bold text-slate-500">回</span>
          </div>
          <div class="text-[10px] text-slate-400 truncate" title="${escapeHtml(breakText)}">${escapeHtml(breakText)}</div>
        </div>

        <div class="pr-2 sm:border-r sec-divider-r">
          <div class="text-[10.5px] font-bold text-indigo-600">初披露</div>
          <div class="mt-0.5 flex flex-wrap items-center gap-1.5">
            <span class="text-sm font-mono font-bold text-slate-900">${escapeHtml(song.firstDateStr || '-')}</span>
            ${song.firstType ? renderColoredBadge(song.firstType, getSetlistTypeColor(song.firstType)) : ''}
          </div>
          <div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(song.firstContext || '')}">${escapeHtml(song.firstContext || '-')}</div>
        </div>

        <div class="pr-2 sm:border-r sec-divider-r">
          <div class="text-[10.5px] font-bold text-fuchsia-600">最終歌唱</div>
          <div class="mt-0.5 flex flex-wrap items-center gap-1.5">
            <span class="text-sm font-mono font-bold text-slate-900">${escapeHtml(song.latestDateStr || '-')}</span>
            ${song.latestType ? renderColoredBadge(song.latestType, getSetlistTypeColor(song.latestType)) : ''}
          </div>
          <div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(song.latestContext || '')}">${escapeHtml(song.latestContext || '-')}</div>
        </div>

        <div>
          <div class="text-[10.5px] font-bold text-rose-600">年別歌唱数</div>
          <div class="mt-1 flex flex-wrap gap-1">${yearChips || '<span class="text-[10px] text-slate-400">-</span>'}</div>
        </div>
      </div>

      ${extraBadgesRowHtml}
    </div>

    ${releasesSectionHtml}
    ${videosSectionHtml}
    ${setlistSectionHtml}
  `;
}

// =========================================================================
// 右ペイン②：コラボ相手カルテ HTML構築
// =========================================================================
function buildExplorerCollabDetailHtml(partner) {
  const innerQ = (document.getElementById('expCollabInnerSearch')?.value || '').trim().normalize('NFKC').toLowerCase();
  const sortDir = explorerCollabDetailSort;
  const sortArrow = sortDir === 'desc' ? '↓' : '↑';
  const cmpKey = (a, b) => sortDir === 'desc'
    ? String(b.sortKey || '').localeCompare(String(a.sortKey || ''))
    : String(a.sortKey || '').localeCompare(String(b.sortKey || ''));

  const totalHrs = (partner.totalStreamSec / 3600).toFixed(1);
  const yearChips = Object.entries(partner.yearCounts)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([yr, cnt]) => `<span class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 text-slate-600 font-mono text-[10px] font-semibold">${yr}: ${cnt}</span>`)
    .join('');

  const allPartnerVideos = [
    ...partner.fullVideos.map(v => ({ mode: 'full', item: v, sortKey: v.sortKey })),
    ...partner.shortVideos.map(v => ({ mode: 'short', item: v, sortKey: v.sortKey })),
    ...(partner.youtubeVideos || []).map(v => ({ mode: 'youtube', item: v, sortKey: v.sortKey }))
  ].filter(({ item: v }) => {
    if (!innerQ) return true;
    return `${v.title || ''} ${v.composer || ''} ${v.vocal || ''} ${v.collab || ''} ${v.channel || ''} ${v.note || ''} ${v.dateStr || ''}`.normalize('NFKC').toLowerCase().includes(innerQ);
  }).sort(cmpKey);

  const filteredStreams = partner.streams.filter(s => {
    if (!innerQ) return true;
    return `${s.title || ''} ${(s.tags || []).join(' ')} ${s.collab || ''} ${s.dateStr || ''}`.normalize('NFKC').toLowerCase().includes(innerQ);
  }).sort(cmpKey);

  const filteredSetlists = partner.setlistRows.filter(r => {
    if (!innerQ) return true;
    return `${r.title || ''} ${r.streamTitle || ''} ${r.type || ''} ${r.collab || ''} ${r.dateStr || ''}`.normalize('NFKC').toLowerCase().includes(innerQ);
  }).sort((a, b) => compareSetlistRowsByDateAndOrder(a, b, sortDir));
  _expCurrentCollabSetlistRows = filteredSetlists;

  const filteredEvents = (partner.events || []).filter(ev => {
    if (!innerQ) return true;
    return `${ev.title || ''} ${ev.type || ''} ${ev.collab || ''} ${ev.note || ''} ${ev.dateStr || ''}`.normalize('NFKC').toLowerCase().includes(innerQ);
  }).sort(cmpKey);

  const filteredReleases = (partner.releases || []).filter(rel => {
    if (!innerQ) return true;
    const trText = getReleaseEffectiveTracks(rel).map(t => `${t.title} ${t.collab || ''}`).join(' ');
    return `${rel.title || ''} ${rel.type || ''} ${rel.dateStr || ''} ${trText}`.normalize('NFKC').toLowerCase().includes(innerQ);
  }).sort(cmpKey);

  const isAllCat = explorerCollabDetailCat === 'all';
  const showEvents = (isAllCat || explorerCollabDetailCat === 'event') && filteredEvents.length > 0;
  const showReleases = (isAllCat || explorerCollabDetailCat === 'release') && filteredReleases.length > 0;
  const showVideos = (isAllCat || explorerCollabDetailCat === 'video') && allPartnerVideos.length > 0;
  const showStreams = (isAllCat || explorerCollabDetailCat === 'stream') && filteredStreams.length > 0;
  const showSingings = (isAllCat || explorerCollabDetailCat === 'singing') && filteredSetlists.length > 0;

  const visibleSecCnt = (showEvents ? 1 : 0) + (showReleases ? 1 : 0) + (showVideos ? 1 : 0) + (showStreams ? 1 : 0) + (showSingings ? 1 : 0);
  const eventCollapsed = isAllCat && visibleSecCnt > 1 && explorerCollabCollapsedSecs.has('event');
  const releaseCollapsed = isAllCat && visibleSecCnt > 1 && explorerCollabCollapsedSecs.has('release');
  const videoCollapsed = isAllCat && visibleSecCnt > 1 && explorerCollabCollapsedSecs.has('video');
  const streamCollapsed = isAllCat && visibleSecCnt > 1 && explorerCollabCollapsedSecs.has('stream');
  const singingCollapsed = isAllCat && visibleSecCnt > 1 && explorerCollabCollapsedSecs.has('singing');

  const openSecCnt =
    (showEvents && !eventCollapsed ? 1 : 0) +
    (showReleases && !releaseCollapsed ? 1 : 0) +
    (showVideos && !videoCollapsed ? 1 : 0) +
    (showStreams && !streamCollapsed ? 1 : 0) +
    (showSingings && !singingCollapsed ? 1 : 0);

  // サムネサイズは1分類表示時と同じ大きいサイズ(w-24)に常時統一しつつ、複数表示時は枠の高さのみ調整
  const tableMaxHCls = (!isAllCat || visibleSecCnt <= 1 || openSecCnt <= 1)
    ? 'max-h-[58vh]'
    : (openSecCnt === 2 ? 'max-h-60' : 'max-h-48 sm:max-h-52');
  const compactMultiCls = '';
  const rowPyCls = 'py-1.5';
  const thumbColWCls = 'w-24';

  const buildCollabSecHeader = (secKey, titleText, catKey) => {
    if (!isAllCat || visibleSecCnt <= 1) {
      return `<div class="flex items-center justify-between">
        <h4 class="text-xs sm:text-sm font-bold text-slate-800">${escapeHtml(titleText)}</h4>
      </div>`;
    }
    const isCollapsed = explorerCollabCollapsedSecs.has(secKey);
    return `<div class="flex items-center justify-between gap-2">
      <button type="button" onclick="toggleExplorerCollabSectionCollapse('${secKey}')" class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800 hover:text-purple-700 cursor-pointer text-left" title="クリックでこのセクションを開閉">
        <span class="text-[10px] text-purple-600 w-3 inline-block">${isCollapsed ? '▶' : '▼'}</span>
        <span>${escapeHtml(titleText)}</span>
      </button>
      <button type="button" onclick="setExplorerCollabDetailCat('${catKey}')" class="px-2 py-0.5 rounded-[2px] text-[10px] font-bold text-purple-700 hover:bg-purple-50 cursor-pointer whitespace-nowrap shrink-0" title="このカテゴリのみ大きく表示">単体で見る ▸</button>
    </div>`;
  };

  const videosBlockHtml = showVideos ? `
    <div class="space-y-1.5 pb-3 sec-divider-b">
      ${buildCollabSecHeader('video', `コラボ投稿動画（${allPartnerVideos.length}本）`, 'video')}
      ${videoCollapsed ? '' : `
      <div class="sec-table-wrap${compactMultiCls}">
        <div class="exp-table-scroll ${tableMaxHCls} custom-scroll">
          <table class="w-full text-[11px] text-left">
            <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
              <tr>
                <th class="py-1.5 px-2 ${thumbColWCls}"></th>
                <th class="py-1.5 px-2">投稿日</th>
                <th class="py-1.5 px-2">区分</th>
                <th class="py-1.5 px-2">曲名 / タイトル</th>
                <th class="py-1.5 px-2">Music / 共演</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${allPartnerVideos.map(({ mode, item: v }) => {
                const isYt = mode === 'youtube';
                const excl = mode === 'full' ? isFullVideoExcluded(v) : !!v.isExcluded;
                const cleanTitle = cleanSingleLineField(v.title);
                const vidUrl = String(v.url || '').trim();
                const coMembers = isYt
                  ? (typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : splitPersonNames(v.collab || '')).filter(p => !isExplorerSelfPerson(p) && p !== partner.name)
                  : getVideoCollabPartners(v).filter(p => p !== partner.name);
                const hasSlHistory = !isYt && _expSongKeySetCache.has(normalizeExplorerSongKey(cleanTitle));
                const ytCh = isYt ? normalizeYoutubeChannelName(v.channel) : '';
                const ytDispKind = isYt ? (typeof getYoutubeDisplayBadgeLabel === 'function' ? getYoutubeDisplayBadgeLabel(v) : (v.kind || '動画')) : '';
                const badgeHtml = isYt
                  ? renderColoredBadge(`Youtube · ${ytCh}`, getYoutubeChannelColor(ytCh))
                  : (mode === 'full'
                      ? renderColoredBadge(`Full · ${v.type || 'Collab'}`, getFullTypeColor(v.type || 'Collab'))
                      : renderColoredBadge(`Short · ${v.category || 'Shortのみ'}`, getShortCatColor(v.category)));
                const titleInner = renderExcludedTitleHtml(cleanTitle, excl, isYt ? '除外済' : '回数除外');
                const rightPrimaryText = isYt ? ytDispKind : (v.composer || '-');
                return `<tr onclick="openExplorerVideoDirectDetail('${mode}', '${escapeJsAttr(v._uid)}')" class="hover:bg-purple-50/40 cursor-pointer ${excl ? 'opacity-65' : ''}">
                  <td class="${rowPyCls} px-2 ${thumbColWCls} whitespace-nowrap">${renderVideoThumbHtml(vidUrl, cleanTitle, v.thumbUrl, v.thumbPos, v._uid)}</td>
                  <td class="${rowPyCls} px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(v.dateStr)}</td>
                  <td class="${rowPyCls} px-2 whitespace-nowrap">${badgeHtml}</td>
                  <td class="${rowPyCls} px-2 detail-title-cell">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      ${vidUrl ? `<a href="${escapeHtml(vidUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline">${titleInner} <span class="text-[10px] text-purple-500">↗</span></a>` : titleInner}
                      ${hasSlHistory ? `<button type="button" onclick="event.stopPropagation(); jumpExplorerToSong('${escapeJsAttr(cleanTitle)}')" class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[9.5px] font-bold cursor-pointer whitespace-nowrap" title="この曲の楽曲カルテを開く">楽曲履歴 ▸</button>` : ''}
                    </div>
                  </td>
                  <td class="${rowPyCls} px-2 text-slate-600 whitespace-nowrap">
                    <div>${escapeHtml(rightPrimaryText)}</div>
                    ${coMembers.length ? `<div class="text-[10px] text-slate-400 truncate max-w-[11rem]" title="他共演: ${escapeHtml(coMembers.join(', '))}">他: ${escapeHtml(coMembers.join(', '))}</div>` : ''}
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`}
    </div>` : '';

  const hasAnyStreamThumb = filteredStreams.some(s => s && String(s.thumb || '').trim() !== '');
  const streamsBlockHtml = showStreams ? `
    <div class="space-y-1.5 pb-3 ${showSingings ? 'sec-divider-b' : ''}">
      ${buildCollabSecHeader('stream', `コラボ配信（${filteredStreams.length}枠）`, 'stream')}
      ${streamCollapsed ? '' : `
      <div class="sec-table-wrap${compactMultiCls}">
        <div class="exp-table-scroll ${tableMaxHCls} custom-scroll">
          <table class="w-full text-[11px] text-left">
            <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
              <tr>
                ${hasAnyStreamThumb ? `<th class="py-1.5 px-2 ${thumbColWCls}"></th>` : ''}
                <th class="py-1.5 px-2.5">日時</th>
                <th class="py-1.5 px-2.5">配信タイトル</th>
                <th class="py-1.5 px-2.5">タグ</th>
                <th class="py-1.5 px-2.5 text-right">時間</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${filteredStreams.map(s => {
                const cleanTitle = cleanSingleLineField(s.title);
                const coMembers = getStreamCollabPartners(s).filter(p => p !== partner.name);
                return `<tr onclick="openSingleStreamModal('${escapeJsAttr(s._uid)}')" class="hover:bg-purple-50/40 cursor-pointer ${s.isError ? 'bg-slate-50/80 text-slate-400' : ''}">
                  ${hasAnyStreamThumb ? `<td class="${rowPyCls} px-2 ${thumbColWCls} whitespace-nowrap">${renderStreamThumbHtml(s.thumb, cleanTitle, s.thumbPos, s._uid)}</td>` : ''}
                  <td class="${rowPyCls} px-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(s.dateStr)}</td>
                  <td class="${rowPyCls} px-2.5 detail-title-cell">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <div class="detail-title-clamp" title="${escapeHtml(cleanTitle)}">${renderExcludedTitleHtml(cleanTitle, !!s.isError, '回数除外')}</div>
                      ${renderStreamLinkBadge(s, true)}
                      ${(() => {
                        const sl = getStreamLinkedSetlist(s);
                        return sl.length
                          ? `<button type="button" onclick="event.stopPropagation(); openStreamSetlistModal('${escapeJsAttr(s._uid)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${sl.length}) ›</button>`
                          : '';
                      })()}
                    </div>
                    ${coMembers.length ? `<div class="text-[10px] text-slate-400 mt-0.5">他メンバー: ${escapeHtml(coMembers.join(', '))}</div>` : ''}
                  </td>
                  <td class="${rowPyCls} px-2.5 whitespace-nowrap"><div class="flex flex-nowrap gap-1">${(s.tags || []).map(t => renderColoredBadge(t, getStreamCatColor(t))).join('')}</div></td>
                  <td class="${rowPyCls} px-2.5 font-mono text-right text-slate-600 whitespace-nowrap">${formatSecondsHMS(getStreamSeconds(s))}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`}
    </div>` : '';

  const singingsBlockHtml = showSingings ? `
    <div class="space-y-1.5">
      ${buildCollabSecHeader('singing', `LIVE・歌枠 コラボ歌唱曲（${filteredSetlists.length}曲）`, 'singing')}
      ${singingCollapsed ? '' : `
      <div class="sec-table-wrap">
        <div class="exp-table-scroll ${tableMaxHCls} custom-scroll">
          <table class="w-full text-[11px] text-left">
            <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
              <tr>
                <th class="py-1.5 px-2.5">日付</th>
                <th class="py-1.5 px-2 text-center w-16">曲順</th>
                <th class="py-1.5 px-2.5">曲名</th>
                <th class="py-1.5 px-2.5">種別</th>
                <th class="py-1.5 px-2.5">配信 / LIVE タイトル</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${filteredSetlists.map((r, rIdx) => {
                const excl = isSetlistRowExcluded(r);
                const hasOrd = hasValidTrackOrder(r);
                const ordTxt = hasOrd ? formatTrackOrderBadge(r) : '-';
                const pos = getRowPositionFlags(r);
                const ordCls = !hasOrd ? 'text-slate-300' : ((pos.posKey && EXPLORER_TRACK_POS_META[pos.posKey]) ? EXPLORER_TRACK_POS_META[pos.posKey].cellCls : 'text-purple-700 font-bold');
                const totalSuffixHtml = (hasOrd && pos.mainSetTotal) ? `<span class="text-[9.5px] text-slate-400 font-normal ml-0.5">/${pos.mainSetTotal}</span>` : '';
                const cleanSong = cleanSingleLineField(r.title);
                const cleanStream = cleanSingleLineField(r.streamTitle) || '(無題)';
                const coMembers = splitPersonNames(r.collab || '').filter(p => !isExplorerSelfPerson(p) && p !== partner.name);

                return `<tr onclick="openExplorerSetlistSessionModal(${rIdx}, true)" class="hover:bg-purple-50/40 cursor-pointer ${excl ? 'bg-slate-50/80 text-slate-400' : ''}" title="クリックでこの日のセットリスト全体を表示">
                  <td class="${rowPyCls} px-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(r.dateStr)}</td>
                  <td class="${rowPyCls} px-2 font-mono text-center whitespace-nowrap ${ordCls}">${escapeHtml(ordTxt)}${totalSuffixHtml}</td>
                  <td class="${rowPyCls} px-2.5 detail-title-cell">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <button type="button" onclick="event.stopPropagation(); jumpExplorerToSong('${escapeJsAttr(cleanSong)}')" class="font-bold text-slate-800 hover:text-purple-700 hover:underline text-left cursor-pointer" title="クリックで「${escapeHtml(cleanSong)}」の楽曲履歴へ移動">${renderExcludedTitleHtml(cleanSong, excl, '回数除外')}</button>
                      ${renderOneChorusBadge(r.isOneChorus)}
                    </div>
                    ${coMembers.length ? `<div class="text-[10px] text-slate-400">他: ${escapeHtml(coMembers.join(', '))}</div>` : ''}
                  </td>
                  <td class="${rowPyCls} px-2.5 whitespace-nowrap">${renderColoredBadge(normalizeSetlistType(r.type), getSetlistTypeColor(r.type))}</td>
                  <td class="${rowPyCls} px-2.5 detail-title-cell text-slate-600"><div class="detail-title-clamp" title="${escapeHtml(cleanStream)}">${escapeHtml(cleanStream)}</div></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`}
    </div>` : '';

  const releasesBlockHtml = showReleases ? `
    <div class="space-y-1.5">
      ${buildCollabSecHeader('release', `参加リリース（${filteredReleases.length}作）`, 'release')}
      ${releaseCollapsed ? '' : `
      <div class="sec-table-wrap">
        <div class="exp-table-scroll ${tableMaxHCls} custom-scroll">
          <table class="w-full text-[11px] text-left">
            <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
              <tr>
                <th class="py-1.5 px-2 w-16"></th>
                <th class="py-1.5 px-2">リリース日</th>
                <th class="py-1.5 px-2">種別</th>
                <th class="py-1.5 px-2">リリース名</th>
                <th class="py-1.5 px-2">関連収録曲</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${filteredReleases.map(rel => {
                const cleanTitle = cleanSingleLineField(rel.title || '(無題)');
                const tp = String(rel.type || 'Album').trim() || 'Album';
                const tracks = getReleaseEffectiveTracks(rel);
                const dispTracks = tracks.filter(t => splitPersonNames(t.collab || '').map(x => x.trim()).includes(partner.name));
                return `<tr onclick="openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="hover:bg-purple-50/40 cursor-pointer">
                  <td class="py-1.5 px-2 w-16 whitespace-nowrap">${renderReleaseThumbHtml(rel.thumb, cleanTitle, rel.thumbPos, rel._uid, 'w-12 h-12', rel.url || '')}</td>
                  <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(rel.dateStr || '')}</td>
                  <td class="py-1.5 px-2 whitespace-nowrap">${renderColoredBadge(`Release · ${tp}`, getReleaseTypeColor(tp))}</td>
                  <td class="py-1.5 px-2 detail-title-cell font-bold text-slate-800">${escapeHtml(cleanTitle)}</td>
                  <td class="py-1.5 px-2 whitespace-nowrap">
                    <div class="flex flex-wrap gap-1">
                      ${dispTracks.map(t => `<button type="button" onclick="event.stopPropagation(); jumpExplorerToSong('${escapeJsAttr(t.title)}')" class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[9.5px] font-bold cursor-pointer">${escapeHtml(t.title)} ▸</button>`).join('') || '<span class="text-slate-300">-</span>'}
                    </div>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`}
    </div>` : '';

  const hasAnyEventThumb = filteredEvents.some(ev => ev && String(ev.thumb || '').trim() !== '');
  const eventsBlockHtml = showEvents ? `
    <div class="space-y-1.5 pb-3 sec-divider-b">
      ${buildCollabSecHeader('event', `共演イベント（${filteredEvents.length}件）`, 'event')}
      ${eventCollapsed ? '' : `
      <div class="sec-table-wrap">
        <div class="exp-table-scroll ${tableMaxHCls} custom-scroll">
          <table class="w-full text-[11px] text-left">
            <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
              <tr>
                ${hasAnyEventThumb ? `<th class="py-1.5 px-2 ${thumbColWCls}"></th>` : ''}
                <th class="py-1.5 px-2.5">開催日</th>
                <th class="py-1.5 px-2.5">種別</th>
                <th class="py-1.5 px-2.5">イベント名</th>
                <th class="py-1.5 px-2.5">Setlist / 形式</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${filteredEvents.map(ev => {
                const cleanTitle = cleanSingleLineField(ev.title || '(無題)');
                const ch = ev.channel || classifyEventChannel(ev.title, ev.type);
                const coMembers = (typeof getEventCollabPartners === 'function' ? getEventCollabPartners(ev) : []).filter(p => p !== partner.name);
                const linkedSl = typeof getEventLinkedSetlistByDate === 'function' ? getEventLinkedSetlistByDate(ev.dateStr, ev) : [];
                return `<tr onclick="openSingleEventModal('${escapeJsAttr(ev._uid)}')" class="hover:bg-purple-50/40 cursor-pointer">
                  ${hasAnyEventThumb ? `<td class="${rowPyCls} px-2 ${thumbColWCls} whitespace-nowrap">${renderStreamThumbHtml(ev.thumb, cleanTitle, ev.thumbPos, ev._uid)}</td>` : ''}
                  <td class="${rowPyCls} px-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(ev.dateStr || '')}</td>
                  <td class="${rowPyCls} px-2.5 whitespace-nowrap">${renderColoredBadge(ev.type || 'ライブ', getEventTypeColor(ev.type))}</td>
                  <td class="${rowPyCls} px-2.5 detail-title-cell">
                    <div class="font-bold text-slate-800 detail-title-clamp" title="${escapeHtml(cleanTitle)}">${escapeHtml(cleanTitle)}</div>
                    ${coMembers.length ? `<div class="text-[10px] text-slate-400 mt-0.5">他共演: ${escapeHtml(coMembers.join(', '))}</div>` : ''}
                  </td>
                  <td class="${rowPyCls} px-2.5 whitespace-nowrap">
                    <div class="flex items-center gap-1.5">
                      ${linkedSl.length ? `<button type="button" onclick="event.stopPropagation(); openEventSetlistModal('${escapeJsAttr(ev.dateStr)}', '${escapeJsAttr(cleanTitle)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${linkedSl.length}) ›</button>` : ''}
                      <span class="text-[10.5px] text-slate-400">${escapeHtml(ch)}</span>
                    </div>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`}
    </div>` : '';

  const nothingShown = !showEvents && !showReleases && !showVideos && !showStreams && !showSingings;

  return `
    <div class="pb-3 sec-divider-b space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-base sm:text-lg font-bold text-slate-900">${escapeHtml(partner.name)}</h3>
        <div class="flex flex-wrap items-center gap-2 ml-auto">
          <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
            <span>初共演</span>
            <span class="font-mono text-slate-600 font-semibold">${escapeHtml(partner.firstDateStr || '-')}</span>
            ${partner.firstTypeLabel ? renderColoredBadge(partner.firstTypeLabel, partner.firstTypeColor || '#7c3aed') : ''}
            <span class="mx-0.5">〜</span>
            <span>最新</span>
            <span class="font-mono text-slate-600 font-semibold">${escapeHtml(partner.latestDateStr || '-')}</span>
            ${partner.latestTypeLabel ? renderColoredBadge(partner.latestTypeLabel, partner.latestTypeColor || '#7c3aed') : ''}
          </div>
          <button type="button" onclick="copyCurrentShareUrl('「${escapeJsAttr(partner.name)}」コラボ履歴')" class="share-url-btn" title="このコラボ相手カルテの共有URLをコピー"><svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span>URLコピー</span></button>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-0.5">
        <div class="pr-2 sm:border-r sec-divider-r">
          <div class="text-[10.5px] font-bold text-fuchsia-600">コラボ動画</div>
          <div class="mt-0.5 flex items-baseline gap-1">
            <span class="text-lg font-bold text-slate-900">${partner.videoCount}</span>
            <span class="text-[11px] font-bold text-slate-500">本</span>
          </div>
          <div class="text-[10px] text-slate-400">Full ${partner.fullVideos.length} / Short ${partner.shortVideos.length}${partner.youtubeCount ? ` / Youtube ${partner.youtubeCount}` : ''}</div>
        </div>

        <div class="pr-2 sm:border-r sec-divider-r">
          <div class="text-[10.5px] font-bold text-purple-600">コラボ配信</div>
          <div class="mt-0.5 flex items-baseline gap-1">
            <span class="text-lg font-bold text-slate-900">${partner.validStreamCount}</span>
            <span class="text-[11px] font-bold text-slate-500">回</span>
          </div>
          <div class="text-[10px] text-slate-400">合計 ${totalHrs}時間</div>
        </div>

        <div class="pr-2 sm:border-r sec-divider-r">
          <div class="text-[10.5px] font-bold text-amber-600">LIVE・歌枠 共演</div>
          <div class="mt-0.5 flex items-baseline gap-1">
            <span class="text-lg font-bold text-slate-900">${partner.setlistSongCount}</span>
            <span class="text-[11px] font-bold text-slate-500">曲</span>
          </div>
          <div class="text-[10px] text-slate-400">${partner.setlistSessionCount}枠で共演</div>
        </div>

        <div>
          <div class="text-[10.5px] font-bold text-indigo-600">年別共演内訳</div>
          <div class="mt-1 flex flex-wrap gap-1">${yearChips || '<span class="text-[10px] text-slate-400">-</span>'}</div>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="seg-wrap-sm">
        <button type="button" onclick="setExplorerCollabDetailCat('all')" class="${explorerCollabDetailCat === 'all' ? 'seg-sm-on' : 'seg-sm-off'}">すべて</button>
        <button type="button" onclick="setExplorerCollabDetailCat('video')" class="${explorerCollabDetailCat === 'video' ? 'seg-sm-on' : 'seg-sm-off'}">動画 (${partner.videoCount})</button>
        <button type="button" onclick="setExplorerCollabDetailCat('stream')" class="${explorerCollabDetailCat === 'stream' ? 'seg-sm-on' : 'seg-sm-off'}">配信 (${partner.streams.length})</button>
        <button type="button" onclick="setExplorerCollabDetailCat('singing')" class="${explorerCollabDetailCat === 'singing' ? 'seg-sm-on' : 'seg-sm-off'}">歌唱曲 (${partner.setlistRows.length})</button>
        ${partner.eventCount > 0 ? `<button type="button" onclick="setExplorerCollabDetailCat('event')" class="${explorerCollabDetailCat === 'event' ? 'seg-sm-on' : 'seg-sm-off'}">Event (${partner.eventCount})</button>` : ''}
        ${partner.releaseCount > 0 ? `<button type="button" onclick="setExplorerCollabDetailCat('release')" class="${explorerCollabDetailCat === 'release' ? 'seg-sm-on' : 'seg-sm-off'}">Release (${partner.releaseCount})</button>` : ''}
      </div>
      <div class="flex items-center gap-1.5 ml-auto">
        <input id="expCollabInnerSearch" type="text" value="${escapeHtml(innerQ)}" oninput="onExplorerCollabInnerSearch(this)" placeholder="活動内を絞り込み..." class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white text-[11px] focus:outline-none focus:ring-2 focus:ring-purple-300 w-32 sm:w-44" />
        <button type="button" onclick="toggleExplorerCollabDetailSort()" class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">日付：${sortDir === 'desc' ? '降順' : '昇順'} ${sortArrow}</button>
      </div>
    </div>

    ${nothingShown ? '<div class="py-12 text-center text-xs text-slate-400">該当するコラボデータがありません</div>' : ''}
    <div class="space-y-3">
      ${eventsBlockHtml}
      ${releasesBlockHtml}
      ${videosBlockHtml}
      ${streamsBlockHtml}
      ${singingsBlockHtml}
    </div>
  `;
}

// =========================================================================
// 右ペイン③：制作クレジット（おまけ検索）クリエイター詳細 HTML構築
// =========================================================================
function buildExplorerCreatorDetailHtml(creator) {
  const sortDir = explorerCreditDetailSort;
  const sortArrow = sortDir === 'desc' ? '↓' : '↑';
  const cmpWork = (a, b) => sortDir === 'desc'
    ? String(b.sortKey || '').localeCompare(String(a.sortKey || ''))
    : String(a.sortKey || '').localeCompare(String(b.sortKey || ''));

  const roleBreakParts = ['music', 'illustration', 'movie', 'mix']
    .filter(rk => creator.roleCounts[rk] > 0)
    .map(rk => `${EXPLORER_CREDIT_ROLE_META[rk].label} ${creator.roleCounts[rk]}`);

  const yearChips = Object.entries(creator.yearCounts)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([yr, cnt]) => `<span class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 text-slate-600 font-mono text-[10px] font-semibold">${yr}: ${cnt}</span>`)
    .join('');

  const activeRoles = ['music', 'illustration', 'movie', 'mix'].filter(rk => creator.roleCounts[rk] > 0);
  const effectiveRoleFilter = (explorerCreditDetailRole !== 'all' && creator.roleCounts[explorerCreditDetailRole] > 0)
    ? explorerCreditDetailRole
    : 'all';

  const worksRoleFiltered = creator.works
    .filter(w => effectiveRoleFilter === 'all' || w.roles.has(effectiveRoleFilter))
    .slice()
    .sort(cmpWork);

  const fullWorks = worksRoleFiltered.filter(w => w.mode === 'full');
  const shortWorks = worksRoleFiltered.filter(w => w.mode === 'short');
  const releaseWorks = worksRoleFiltered.filter(w => w.mode === 'release');

  const availableCats = [
    ...(fullWorks.length ? ['full'] : []),
    ...(shortWorks.length ? ['short'] : []),
    ...(releaseWorks.length ? ['release'] : [])
  ];
  const effectiveCat = (explorerCreditDetailCat !== 'all' && availableCats.includes(explorerCreditDetailCat))
    ? explorerCreditDetailCat
    : 'all';
  const isAllCat = effectiveCat === 'all';

  const showFull = (isAllCat || effectiveCat === 'full') && fullWorks.length > 0;
  const showShort = (isAllCat || effectiveCat === 'short') && shortWorks.length > 0;
  const showRelease = (isAllCat || effectiveCat === 'release') && releaseWorks.length > 0;

  const visibleSecCnt = (showFull ? 1 : 0) + (showShort ? 1 : 0) + (showRelease ? 1 : 0);
  const fullCollapsed = isAllCat && visibleSecCnt > 1 && explorerCreditCollapsedSecs.has('full');
  const shortCollapsed = isAllCat && visibleSecCnt > 1 && explorerCreditCollapsedSecs.has('short');
  const releaseCollapsed = isAllCat && visibleSecCnt > 1 && explorerCreditCollapsedSecs.has('release');

  const openSecCnt =
    (showFull && !fullCollapsed ? 1 : 0) +
    (showShort && !shortCollapsed ? 1 : 0) +
    (showRelease && !releaseCollapsed ? 1 : 0);

  const tableMaxHCls = (!isAllCat || visibleSecCnt <= 1 || openSecCnt <= 1)
    ? 'max-h-[58vh]'
    : (openSecCnt === 2 ? 'max-h-64' : 'max-h-52');

  const buildCreditSecHeader = (secKey, titleText, catKey) => {
    if (!isAllCat || visibleSecCnt <= 1) {
      return `<div class="flex items-center justify-between">
        <h4 class="text-xs sm:text-sm font-bold text-slate-800">${escapeHtml(titleText)}</h4>
      </div>`;
    }
    const isCollapsed = explorerCreditCollapsedSecs.has(secKey);
    return `<div class="flex items-center justify-between gap-2">
      <button type="button" onclick="toggleExplorerCreditSectionCollapse('${secKey}')" class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800 hover:text-purple-700 cursor-pointer text-left" title="クリックでこのセクションを開閉">
        <span class="text-[10px] text-purple-600 w-3 inline-block">${isCollapsed ? '▶' : '▼'}</span>
        <span>${escapeHtml(titleText)}</span>
      </button>
      <button type="button" onclick="setExplorerCreditDetailCat('${catKey}')" class="px-2 py-0.5 rounded-[2px] text-[10px] font-bold text-purple-700 hover:bg-purple-50 cursor-pointer whitespace-nowrap shrink-0" title="この項目のみ大きく表示">単体で見る ▸</button>
    </div>`;
  };

  const renderVideoWorksTable = (items, modeKey) => `
    <div class="sec-table-wrap">
      <div class="exp-table-scroll ${tableMaxHCls} custom-scroll">
        <table class="w-full text-[11px] text-left">
          <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
            <tr>
              <th class="py-1.5 px-2 w-24"></th>
              <th class="py-1.5 px-2">投稿日</th>
              <th class="py-1.5 px-2">担当パート</th>
              <th class="py-1.5 px-2">曲名 / タイトル</th>
              <th class="py-1.5 px-2">${modeKey === 'full' ? '種別 / Vocal' : '分類 / Vocal'}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${items.map(({ item: v, rolesList }) => {
              const excl = modeKey === 'full' ? isFullVideoExcluded(v) : !!v.isExcluded;
              const cleanTitle = cleanSingleLineField(v.title);
              const vidUrl = String(v.url || '').trim();
              const hasSlHistory = _expSongKeySetCache.has(normalizeExplorerSongKey(cleanTitle));
              const dispRoles = effectiveRoleFilter === 'all' ? rolesList : rolesList.filter(rk => rk === effectiveRoleFilter);
              const roleBadges = dispRoles.map(rk => renderColoredBadge(EXPLORER_CREDIT_ROLE_META[rk].label, EXPLORER_CREDIT_ROLE_META[rk].color)).join(' ');
              const typeBadge = modeKey === 'full'
                ? renderColoredBadge(v.type || 'Solo', getFullTypeColor(v.type))
                : renderColoredBadge(v.category || 'Shortのみ', getShortCatColor(v.category));
              const vocals = getVideoVocalNames(v).join(', ');
              const titleInner = renderExcludedTitleHtml(cleanTitle, excl, '回数除外');

              return `<tr onclick="openExplorerVideoDirectDetail('${modeKey}', '${escapeJsAttr(v._uid)}')" class="hover:bg-purple-50/40 cursor-pointer ${excl ? 'opacity-65' : ''}" title="クリックで動画詳細・クレジットを表示">
                <td class="py-1.5 px-2 w-24 whitespace-nowrap">${renderVideoThumbHtml(vidUrl, cleanTitle, v.thumbUrl, v.thumbPos, v._uid)}</td>
                <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(v.dateStr)}</td>
                <td class="py-1.5 px-2 whitespace-nowrap"><div class="flex flex-wrap gap-1">${roleBadges}</div></td>
                <td class="py-1.5 px-2 detail-title-cell">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    ${vidUrl ? `<a href="${escapeHtml(vidUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline">${titleInner} <span class="text-[10px] text-purple-500">↗</span></a>` : titleInner}
                    ${hasSlHistory ? `<button type="button" onclick="event.stopPropagation(); jumpExplorerToSong('${escapeJsAttr(cleanTitle)}')" class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[9.5px] font-bold cursor-pointer whitespace-nowrap" title="この曲の楽曲カルテを開く">楽曲履歴 ▸</button>` : ''}
                  </div>
                </td>
                <td class="py-1.5 px-2 text-slate-600 whitespace-nowrap">
                  <div>${typeBadge}</div>
                  <div class="text-[10px] text-slate-400 truncate max-w-[11rem] mt-0.5" title="Vocal: ${escapeHtml(vocals)}">${escapeHtml(vocals)}</div>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>`;

  const fullBlockHtml = showFull ? `
    <div class="space-y-1.5 ${showShort || showRelease ? 'pb-3 sec-divider-b' : ''}">
      ${buildCreditSecHeader('full', `Full動画（${fullWorks.length}本）`, 'full')}
      ${fullCollapsed ? '' : renderVideoWorksTable(fullWorks, 'full')}
    </div>` : '';

  const shortBlockHtml = showShort ? `
    <div class="space-y-1.5 ${showRelease ? 'pb-3 sec-divider-b' : ''}">
      ${buildCreditSecHeader('short', `Short動画（${shortWorks.length}本）`, 'short')}
      ${shortCollapsed ? '' : renderVideoWorksTable(shortWorks, 'short')}
    </div>` : '';

  const releaseBlockHtml = showRelease ? `
    <div class="space-y-1.5">
      ${buildCreditSecHeader('release', `Release（${releaseWorks.length}作）`, 'release')}
      ${releaseCollapsed ? '' : `
      <div class="sec-table-wrap">
        <div class="exp-table-scroll ${tableMaxHCls} custom-scroll">
          <table class="w-full text-[11px] text-left">
            <thead class="bg-purple-50 text-purple-950 sticky top-0 z-10 whitespace-nowrap">
              <tr>
                <th class="py-1.5 px-2 w-16"></th>
                <th class="py-1.5 px-2">リリース日</th>
                <th class="py-1.5 px-2">担当パート</th>
                <th class="py-1.5 px-2">担当曲 / リリース名</th>
                <th class="py-1.5 px-2">種別 / Vocal</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${releaseWorks.map(({ item: rel, rolesList, matchedTracks }) => {
                const excl = !!rel.isExcluded;
                const cleanRelTitle = cleanSingleLineField(rel.title || '(無題)');
                const relUrl = String(rel.url || '').trim();
                const tp = String(rel.type || 'Album').trim() || 'Album';
                const dispRoles = effectiveRoleFilter === 'all' ? rolesList : rolesList.filter(rk => rk === effectiveRoleFilter);
                const roleBadges = dispRoles.map(rk => renderColoredBadge(EXPLORER_CREDIT_ROLE_META[rk].label, EXPLORER_CREDIT_ROLE_META[rk].color)).join(' ');
                const allRelTracks = getReleaseEffectiveTracks(rel);
                const showTracks = (effectiveRoleFilter !== 'illustration' && Array.isArray(matchedTracks) && matchedTracks.length > 0)
                  ? matchedTracks
                  : [];

                let titleCellHtml = '';
                let vocalSummary = '雪見';

                if (showTracks.length > 0) {
                  const isSingleSameName = allRelTracks.length === 1 && showTracks.length === 1 && normalizeExplorerSongKey(showTracks[0].title) === normalizeExplorerSongKey(cleanRelTitle);
                  const trCollabSet = new Set();
                  showTracks.forEach(tr => {
                    splitPersonNames(tr.collab || '').map(p => p.trim()).filter(p => !isExplorerSelfPerson(p)).forEach(p => trCollabSet.add(p));
                  });
                  vocalSummary = trCollabSet.size > 0 ? `雪見, ${Array.from(trCollabSet).join(', ')}` : '雪見';

                  if (isSingleSameName) {
                    const st = showTracks[0];
                    const hasSongEntry = _expSongKeySetCache.has(normalizeExplorerSongKey(st.title));
                    const sInner = renderExcludedTitleHtml(st.title, excl, '回数除外');
                    titleCellHtml = `<div class="flex items-center gap-1.5 flex-wrap">
                      ${relUrl ? `<a href="${escapeHtml(relUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="font-bold text-slate-800 hover:underline">${sInner} <span class="text-[10px] text-purple-500">↗</span></a>` : `<span class="font-bold text-slate-800">${sInner}</span>`}
                      ${renderReleaseTrackEditionBadge(st.isCdOnly, false)}
                      ${hasSongEntry ? `<button type="button" onclick="event.stopPropagation(); jumpExplorerToSong('${escapeJsAttr(st.title)}')" class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[9.5px] font-bold cursor-pointer whitespace-nowrap" title="この曲の楽曲カルテを開く">楽曲履歴 ▸</button>` : ''}
                    </div>`;
                  } else {
                    const tracksHtml = showTracks.map(tr => {
                      const hasSongEntry = _expSongKeySetCache.has(normalizeExplorerSongKey(tr.title));
                      return `<div class="flex items-center gap-1.5 flex-wrap">
                        ${tr.orderLabel ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200/80 font-mono text-[10px] font-bold shrink-0">${escapeHtml(tr.orderLabel)}</span>` : ''}
                        <span class="font-bold text-slate-800">${escapeHtml(tr.title)}</span>
                        ${renderReleaseTrackEditionBadge(tr.isCdOnly, false)}
                        ${hasSongEntry ? `<button type="button" onclick="event.stopPropagation(); jumpExplorerToSong('${escapeJsAttr(tr.title)}')" class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[9.5px] font-bold cursor-pointer whitespace-nowrap" title="この曲の楽曲カルテを開く">楽曲履歴 ▸</button>` : ''}
                      </div>`;
                    }).join('<div class="mt-1"></div>');

                    const relSubInner = renderExcludedTitleHtml(cleanRelTitle, excl, '回数除外');
                    const relSubHtml = relUrl
                      ? `<a href="${escapeHtml(relUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline">${relSubInner} <span class="text-[10px] text-purple-500">↗</span></a>`
                      : relSubInner;
                    titleCellHtml = `<div class="space-y-0.5">
                      <div>${tracksHtml}</div>
                      <div class="text-[10px] text-slate-400">収録：${relSubHtml}</div>
                    </div>`;
                  }
                } else {
                  const relInner = renderExcludedTitleHtml(cleanRelTitle, excl, '回数除外');
                  titleCellHtml = `<div class="space-y-0.5">
                    <div class="font-bold text-slate-800">
                      ${relUrl ? `<a href="${escapeHtml(relUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline">${relInner} <span class="text-[10px] text-purple-500">↗</span></a>` : relInner}
                    </div>
                    ${allRelTracks.length >= 2 ? `<div class="text-[10px] text-slate-400">ジャケット担当（全${allRelTracks.length}曲）</div>` : ''}
                  </div>`;
                  if (allRelTracks.length === 1) {
                    const rcs = getReleaseCollabPartners(rel);
                    vocalSummary = rcs.length ? `雪見, ${rcs.join(', ')}` : '雪見';
                  } else {
                    vocalSummary = allRelTracks.length ? `全${allRelTracks.length}曲` : '雪見';
                  }
                }

                return `<tr onclick="openSingleReleaseModal('${escapeJsAttr(rel._uid)}')" class="hover:bg-purple-50/40 cursor-pointer ${excl ? 'opacity-65' : ''}" title="クリックでリリースの全収録曲・詳細を表示">
                  <td class="py-1.5 px-2 w-16 whitespace-nowrap">${renderReleaseThumbHtml(rel.thumb, cleanRelTitle, rel.thumbPos, rel._uid, 'w-12 h-12', relUrl)}</td>
                  <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(rel.dateStr || '')}</td>
                  <td class="py-1.5 px-2 whitespace-nowrap"><div class="flex flex-wrap gap-1">${roleBadges}</div></td>
                  <td class="py-1.5 px-2 detail-title-cell">${titleCellHtml}</td>
                  <td class="py-1.5 px-2 text-slate-600 whitespace-nowrap">
                    <div>${renderColoredBadge(tp, getReleaseTypeColor(tp))}</div>
                    <div class="text-[10px] text-slate-400 truncate max-w-[11rem] mt-0.5" title="${escapeHtml(vocalSummary)}">${escapeHtml(vocalSummary)}</div>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`}
    </div>` : '';

  const nothingShown = !showFull && !showShort && !showRelease;

  return `
    <div class="pb-3.5 sec-divider-b space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-base sm:text-lg font-bold text-slate-900">${escapeHtml(creator.name)}</h3>
        <div class="flex flex-wrap items-center gap-2 ml-auto">
          <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
            <span>初担当</span>
            <span class="font-mono text-slate-600 font-semibold">${escapeHtml(creator.firstDateStr || '-')}</span>
            ${creator.firstTypeLabel ? renderColoredBadge(creator.firstTypeLabel, creator.firstTypeColor || '#7c3aed') : ''}
            <span class="mx-0.5">〜</span>
            <span>最新</span>
            <span class="font-mono text-slate-600 font-semibold">${escapeHtml(creator.latestDateStr || '-')}</span>
            ${creator.latestTypeLabel ? renderColoredBadge(creator.latestTypeLabel, creator.latestTypeColor || '#7c3aed') : ''}
          </div>
          <button type="button" onclick="copyCurrentShareUrl('「${escapeJsAttr(creator.name)}」担当作品')" class="share-url-btn" title="このクリエイターカルテの共有URLをコピー"><svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span>URLコピー</span></button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <div class="pr-2 sm:border-r sec-divider-r">
          <div class="text-[10.5px] font-bold text-purple-600">担当作品数</div>
          <div class="mt-0.5 flex items-baseline gap-1">
            <span class="text-lg font-bold text-slate-900">${creator.totalWorkCount}</span>
            <span class="text-[11px] font-bold text-slate-500">作</span>
          </div>
          <div class="text-[10px] text-slate-400">Full ${creator.fullWorkCount} / Short ${creator.shortWorkCount}${creator.releaseWorkCount ? ` / Release ${creator.releaseWorkCount}` : ''}</div>
        </div>

        <div class="pr-2 sm:border-r sec-divider-r">
          <div class="text-[10.5px] font-bold text-fuchsia-600">担当パート内訳</div>
          <div class="mt-1 text-xs font-bold text-slate-800">${escapeHtml(roleBreakParts.join(' / ') || '-')}</div>
        </div>

        <div>
          <div class="text-[10.5px] font-bold text-indigo-600">年別担当数</div>
          <div class="mt-1 flex flex-wrap gap-1">${yearChips || '<span class="text-[10px] text-slate-400">-</span>'}</div>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        ${availableCats.length > 1 ? `
          <div class="seg-wrap-sm">
            <button type="button" onclick="setExplorerCreditDetailCat('all')" class="${effectiveCat === 'all' ? 'seg-sm-on' : 'seg-sm-off'}">すべて (${worksRoleFiltered.length})</button>
            ${fullWorks.length > 0 ? `<button type="button" onclick="setExplorerCreditDetailCat('full')" class="${effectiveCat === 'full' ? 'seg-sm-on' : 'seg-sm-off'}">Full (${fullWorks.length})</button>` : ''}
            ${shortWorks.length > 0 ? `<button type="button" onclick="setExplorerCreditDetailCat('short')" class="${effectiveCat === 'short' ? 'seg-sm-on' : 'seg-sm-off'}">Short (${shortWorks.length})</button>` : ''}
            ${releaseWorks.length > 0 ? `<button type="button" onclick="setExplorerCreditDetailCat('release')" class="${effectiveCat === 'release' ? 'seg-sm-on' : 'seg-sm-off'}">Release (${releaseWorks.length})</button>` : ''}
          </div>
        ` : ''}
        ${activeRoles.length > 1 ? `
          <div class="seg-wrap-sm">
            <button type="button" onclick="setExplorerCreditDetailRole('all')" class="${effectiveRoleFilter === 'all' ? 'seg-sm-on' : 'seg-sm-off'}">全パート (${creator.totalWorkCount})</button>
            ${activeRoles.map(rk => `<button type="button" onclick="setExplorerCreditDetailRole('${rk}')" class="${effectiveRoleFilter === rk ? 'seg-sm-on' : 'seg-sm-off'}">${escapeHtml(EXPLORER_CREDIT_ROLE_META[rk].label)} (${creator.roleCounts[rk]})</button>`).join('')}
          </div>
        ` : ''}
      </div>
      <button type="button" onclick="toggleExplorerCreditDetailSort()" class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap ml-auto">日付：${sortDir === 'desc' ? '降順' : '昇順'} ${sortArrow}</button>
    </div>

    ${nothingShown ? '<div class="py-12 text-center text-xs text-slate-400">該当する担当データがありません</div>' : ''}
    <div class="space-y-3">
      ${fullBlockHtml}
      ${shortBlockHtml}
      ${releaseBlockHtml}
    </div>
  `;
}

function onExplorerCollabInnerSearch(inpEl) {
  const pos = inpEl ? inpEl.selectionStart : null;
  renderExplorerDetailPaneOnly();
  const nextInp = document.getElementById('expCollabInnerSearch');
  if (nextInp) {
    nextInp.focus();
    if (pos !== null) {
      try { nextInp.setSelectionRange(pos, pos); } catch (e) {}
    }
  }
}
