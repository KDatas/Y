// =========================================================================
// Result統合 月次活動報告定型文 ＆ 画像付き1枚「活動ハイライト」描画・編集モジュール (v180)
// - js/cal-export.js から活動ハイライト描画・注目配信選択・追加画像(Ctrl+V)管理を独立分離
// =========================================================================
(function () {
  const shared = window.__calExpShared;
  if (!shared) return;

  const {
    A4_SHORT_PT, A4_LONG_PT, WIDE_16_9_W_PT, WIDE_16_9_H_PT,
    CAL_EXP_PALETTES, MONTH_EN_NAMES, DOW_JA,
    el, hexToRgba, drawSharpRoundedRect, drawTintedCategoryPill,
    truncateCanvasText, wrapCanvasTextLines, extractItemTimeHHMM,
    resolveCatThemeSpec, drawExcludedStrikethrough, resolveExportHolidayName,
    getEffectiveHeadingText, drawExportHeaderBarPt, getSortedSelectedMonths
  } = shared;

  const HL_LOCAL_STORAGE_KEY = 'yukimi_cal_exp_highlights_v1';
  const HL_MAX_CUSTOM_IMAGES = 6;
  const DEFAULT_FIXED_PHRASE_TEMPLATE =
    '{month}月の活動についてご連絡失礼いたします。フル動画本数{full}本、ショート動画{short}本、配信回数{streams}回、配信時間{duration}でした。{month}月もありがとうございました、お疲れさまでした。';

  const SPLIT_GRID_PRESETS = {
    15: { cols: 3, rows: 5, cap: 15 },
    24: { cols: 4, rows: 6, cap: 24 }
  };

  function normalizeSplitLimitPreset(val) {
    const n = Number(val);
    if (n === 15 || n === 12) return 15;
    return 24;
  }

  const DEFAULT_HL_OPTS = {
    streams: false,
    events: true,
    fullVideos: false,
    shortVideos: false,
    releases: true,
    youtubeVideos: false,
    records: true,
    hiddenYoutubeChannels: [],
    imgFit: 'smart',    // 'smart' (全体表示・文字切れなし) | 'cover' (枠いっぱい)
    pageMode: 'split',  // 'single' (1枚に収める) | 'split' (1P目が埋まったら2P目へ移る自動分割)
    splitLimit: 24,     // 15 (3x5) | 24 (4x6)
    collapsed: true
  };
  const calExpHlOpts = { ...DEFAULT_HL_OPTS, hiddenYoutubeChannels: [] };
  let fixedPhraseTemplate = DEFAULT_FIXED_PHRASE_TEMPLATE;
  let isPhraseTemplateBarOpen = false;
  let _phraseTplSaveTimer = null;

  let calExpHlEditingMonth = null;
  let calExpHlStreamPickerOpen = false;
  let calExpHlStreamPickerFilter = 'all';    // 'all' | 'selected'
  let calExpHlStreamCatFilter = 'all';       // 'all' | 'project' | 'game' | 'singing' | 'chat'
  let calExpHlStreamThumbOnly = false;
  let calExpHlYoutubePickerOpen = false;
  let calExpHlYoutubePickerFilter = 'all';   // 'all' | 'selected'
  let calExpHlYoutubeKindFilter = 'all';     // 'all' | 'video' | 'short' | 'stream'
  let _hlNoteDebounceTimer = null;
  let _hlPreloadGen = 0;
  const _exportImageCache = new Map(); // src -> HTMLImageElement | null

  function loadHighlightPrefsFromShared() {
    if (typeof shared.readCalExportPrefsRaw !== 'function') return;
    const saved = shared.readCalExportPrefsRaw();
    if (!saved) return;
    if (saved.hlOpts && typeof saved.hlOpts === 'object') {
      ['streams', 'events', 'fullVideos', 'shortVideos', 'releases', 'youtubeVideos', 'records', 'collapsed'].forEach(k => {
        if (typeof saved.hlOpts[k] === 'boolean') calExpHlOpts[k] = saved.hlOpts[k];
      });
      if (Array.isArray(saved.hlOpts.hiddenYoutubeChannels)) {
        calExpHlOpts.hiddenYoutubeChannels = Array.from(new Set(saved.hlOpts.hiddenYoutubeChannels.map(s => String(s || '').trim()).filter(Boolean)));
      }
      if (saved.hlOpts.imgFit === 'smart' || saved.hlOpts.imgFit === 'cover') {
        calExpHlOpts.imgFit = saved.hlOpts.imgFit;
      }
      if (saved.hlOpts.pageMode === 'single' || saved.hlOpts.pageMode === 'split') {
        calExpHlOpts.pageMode = saved.hlOpts.pageMode;
      }
      if (saved.hlOpts.splitLimit !== undefined) {
        calExpHlOpts.splitLimit = normalizeSplitLimitPreset(saved.hlOpts.splitLimit);
      }
    }
    if (typeof saved.phraseTemplate === 'string' && saved.phraseTemplate.trim()) {
      fixedPhraseTemplate = saved.phraseTemplate;
    }
  }

  function persistHighlightPrefsToShared() {
    if (typeof shared.saveCalExportPreferences === 'function') {
      shared.saveCalExportPreferences({
        hlOpts: { ...calExpHlOpts, hiddenYoutubeChannels: [...(calExpHlOpts.hiddenYoutubeChannels || [])] },
        phraseTemplate: fixedPhraseTemplate
      });
    }
  }

  loadHighlightPrefsFromShared();

  // -------------------------------------------------------------------------
  // 2.5) 月次活動報告の定型文集計 ＆ 1枚シート「活動ハイライト」（画像付き）描画エンジン
  // -------------------------------------------------------------------------
  function formatSecondsToJaHMS(totalSeconds) {
    const tot = Math.max(0, Math.round(Number(totalSeconds) || 0));
    const h = Math.floor(tot / 3600);
    const m = Math.floor((tot % 3600) / 60);
    const s = tot % 60;
    return `${h}時間${m}分${s}秒`;
  }

  function computeMonthOfficialReportStats(year, month) {
    const y = Number(year);
    const m = Number(month);
    const activeDays = new Set();
    let streamCount = 0;
    let singingCount = 0;
    let totalStreamSeconds = 0;
    const seenLinkIds = new Set();

    (appData.streams || []).forEach(s => {
      if (!s || Number(s.year) !== y || Number(s.month) !== m || s.isError) return;
      const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(s) : Math.round((Number(s.hours) || 0) * 3600);
      totalStreamSeconds += sec;
      if (s.day) activeDays.add(Number(s.day));
      const lid = String(s.linkId || '').trim();
      if (lid) {
        if (seenLinkIds.has(lid)) return;
        seenLinkIds.add(lid);
      }
      streamCount += 1;
      const isSing = (typeof isSingingStream === 'function' && isSingingStream(s)) ||
        (Array.isArray(s.tags) && s.tags.some(t => /歌枠|カラオケ|弾き語り/i.test(t)));
      if (isSing) singingCount += 1;
    });

    let songTrackCount = 0;
    (appData.setlist || []).forEach(r => {
      if (!r || Number(r.year) !== y || Number(r.month) !== m) return;
      if (typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : (r.isExcluded || r.isNotSung)) return;
      songTrackCount += 1;
    });

    const fullCount = (appData.fullVideos || []).filter(v => {
      if (!v || Number(v.year) !== y || Number(v.month) !== m) return false;
      const excl = typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded;
      if (!excl && v.day) activeDays.add(Number(v.day));
      return !excl;
    }).length;

    const shortCount = (appData.shortVideos || []).filter(v => {
      if (!v || Number(v.year) !== y || Number(v.month) !== m || v.isExcluded) return false;
      if (v.day) activeDays.add(Number(v.day));
      return true;
    }).length;

    const eventCount = (appData.events || []).filter(e => {
      if (!e || Number(e.year) !== y || Number(e.month) !== m || e.isExcluded) return false;
      if (e.day) activeDays.add(Number(e.day));
      return true;
    }).length;

    const releaseCount = (appData.releases || []).filter(r => {
      if (!r || Number(r.year) !== y || Number(r.month) !== m || r.isExcluded) return false;
      if (r.day) activeDays.add(Number(r.day));
      return true;
    }).length;

    const youtubeCount = (appData.youtubeVideos || []).filter(v => {
      if (!v || Number(v.year) !== y || Number(v.month) !== m || v.isExcluded) return false;
      if (v.day) activeDays.add(Number(v.day));
      return true;
    }).length;

    return {
      year: y,
      month: m,
      fullCount,
      shortCount,
      youtubeCount,
      streamCount,
      singingCount,
      songTrackCount,
      totalStreamSeconds,
      durationJa: formatSecondsToJaHMS(totalStreamSeconds),
      eventCount,
      releaseCount,
      activeDaysCount: activeDays.size
    };
  }

  function buildMonthlyFixedPhraseText(year, month) {
    const st = computeMonthOfficialReportStats(year, month);
    const mNum = Number(month);
    const yNum = Number(year);
    const hours1Dec = (st.totalStreamSeconds / 3600).toFixed(1);
    const tpl = String(fixedPhraseTemplate || '').trim() ? fixedPhraseTemplate : DEFAULT_FIXED_PHRASE_TEMPLATE;
    const tokenMap = {
      year: String(yNum),
      month: String(mNum),
      mm: String(mNum).padStart(2, '0'),
      full: String(st.fullCount),
      short: String(st.shortCount),
      streams: String(st.streamCount),
      duration: st.durationJa,
      hours: hours1Dec,
      singing: String(st.singingCount),
      songs: String(st.songTrackCount),
      events: String(st.eventCount),
      releases: String(st.releaseCount),
      youtube: String(st.youtubeCount),
      activeDays: String(st.activeDaysCount)
    };
    return tpl.replace(/\{(year|month|mm|full|short|youtube|streams|duration|hours|singing|songs|events|releases|activeDays)\}/g, (_, key) =>
      Object.prototype.hasOwnProperty.call(tokenMap, key) ? tokenMap[key] : `{${key}}`
    );
  }

  function buildSelectedMonthsFixedPhraseText() {
    const y = shared.getState().calExpYear;
    const months = getSortedSelectedMonths();
    return months.map(m => buildMonthlyFixedPhraseText(y, m)).join('\n\n');
  }

  function getHighlightYmKey(year, month) {
    return `${Number(year)}-${String(Number(month)).padStart(2, '0')}`;
  }

  function ensureMonthlyHighlightsStore() {
    if (!appData.monthlyHighlights || typeof appData.monthlyHighlights !== 'object' || Array.isArray(appData.monthlyHighlights)) {
      appData.monthlyHighlights = {};
    }
    try {
      const raw = localStorage.getItem(HL_LOCAL_STORAGE_KEY);
      if (raw) {
        const localMap = JSON.parse(raw);
        if (localMap && typeof localMap === 'object' && !Array.isArray(localMap)) {
          Object.entries(localMap).forEach(([k, val]) => {
            if (!appData.monthlyHighlights[k] && val && typeof val === 'object') {
              appData.monthlyHighlights[k] = val;
            }
          });
        }
      }
    } catch (e) {}
    return appData.monthlyHighlights;
  }

  function resolveStreamEffectiveThumb(s) {
    if (!s) return '';
    const direct = String(s.thumb || '').trim();
    if (direct) return direct;
    if (s.url && typeof getVideoThumbnailInfo === 'function') {
      const info = getVideoThumbnailInfo(s.url, '');
      if (info && info.thumbUrl) return String(info.thumbUrl).trim();
    }
    return '';
  }

  function getHighlightStreamKey(s) {
    if (!s || typeof s !== 'object') return '';
    const lid = String(s.linkId || '').trim();
    if (lid) return `lnk:${lid}`;
    const u = String(s.url || '').trim();
    if (u) return `u:${u}`;
    const sk = String(s.sortKey || '').trim();
    const t = typeof cleanSingleLineField === 'function'
      ? cleanSingleLineField(s.title || '')
      : String(s.title || '').trim();
    if (sk || t) return `st:${sk}__${t}`;
    return s._uid ? `id:${s._uid}` : '';
  }

  function isDefaultNotableStream(s) {
    if (!s) return false;
    const hasThumb = !!resolveStreamEffectiveThumb(s);
    const tags = Array.isArray(s.tags) ? s.tags : [];
    // サムネイル付きの「企画・コラボ・ゲーム・記念・誕生日・凸待ち・カメラ」配信をデフォルト対象とする
    return !!(hasThumb && tags.some(t => /企画|コラボ|ゲーム|記念|誕生日|凸待ち|カメラ/.test(t)));
  }

  function getMonthHighlightEntry(year, month) {
    const store = ensureMonthlyHighlightsStore();
    const key = getHighlightYmKey(year, month);
    if (!store[key] || typeof store[key] !== 'object') {
      store[key] = {
        heading: '',
        text: '',
        images: [],
        addedStreamKeys: [],
        removedStreamKeys: [],
        addedYoutubeKeys: [],
        removedYoutubeKeys: []
      };
    }
    if (!Array.isArray(store[key].images)) store[key].images = [];
    if (!Array.isArray(store[key].addedStreamKeys)) store[key].addedStreamKeys = [];
    if (!Array.isArray(store[key].removedStreamKeys)) store[key].removedStreamKeys = [];
    if (!Array.isArray(store[key].addedYoutubeKeys)) store[key].addedYoutubeKeys = [];
    if (!Array.isArray(store[key].removedYoutubeKeys)) store[key].removedYoutubeKeys = [];
    return store[key];
  }

  function resolveYoutubeChannelLabel(v) {
    if (!v) return '雪見サブ';
    if (typeof normalizeYoutubeChannelName === 'function') {
      return normalizeYoutubeChannelName(v.channel);
    }
    const raw = String(v.channel || '').trim();
    return raw || '雪見サブ';
  }

  function getAllKnownYoutubeChannelsForHighlight() {
    const base = ['雪見サブ', 'モノパレ', 'モノパレサブ', '外部出演'];
    const extra = new Set();
    (appData.youtubeVideos || []).forEach(v => {
      if (!v) return;
      const ch = resolveYoutubeChannelLabel(v);
      if (ch && !base.includes(ch)) extra.add(ch);
    });
    return [...base, ...Array.from(extra)];
  }

  function getHighlightYoutubeKey(v) {
    if (!v || typeof v !== 'object') return '';
    const u = String(v.url || '').trim();
    if (u) return `u:${u}`;
    const sk = String(v.sortKey || '').trim();
    const t = typeof cleanSingleLineField === 'function'
      ? cleanSingleLineField(v.title || '')
      : String(v.title || '').trim();
    if (sk || t) return `yt:${sk}__${t}`;
    return v._uid ? `id:${v._uid}` : '';
  }

  function isDefaultSelectedYoutube(v) {
    if (!v || v.isExcluded) return false;
    const ch = resolveYoutubeChannelLabel(v);
    const hiddenChs = Array.isArray(calExpHlOpts.hiddenYoutubeChannels) ? calExpHlOpts.hiddenYoutubeChannels : [];
    return !hiddenChs.includes(ch);
  }

  function isYoutubeSelectedForHighlight(v, hlEntry) {
    if (!v) return false;
    const key = getHighlightYoutubeKey(v);
    const entry = hlEntry || {};
    const added = Array.isArray(entry.addedYoutubeKeys) ? entry.addedYoutubeKeys : [];
    const removed = Array.isArray(entry.removedYoutubeKeys) ? entry.removedYoutubeKeys : [];
    if (key && removed.includes(key)) return false;
    if (key && added.includes(key)) return true;
    return isDefaultSelectedYoutube(v);
  }

  function getMonthCandidateYoutubeForHighlight(year, month) {
    const y = Number(year);
    const m = Number(month);
    const includeExcl = !!shared.getState().calExpOpts.showExcluded;
    return (appData.youtubeVideos || [])
      .filter(v => v && Number(v.year) === y && Number(v.month) === m && (includeExcl || !v.isExcluded))
      .slice()
      .sort((a, b) => (Number(a.day) - Number(b.day)) || String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
  }

  function isStreamSelectedForHighlight(s, hlEntry) {
    if (!s) return false;
    const key = getHighlightStreamKey(s);
    const legacyUrlKeys = Array.isArray(s._mergedUrls) && s._mergedUrls.length
      ? s._mergedUrls.map(u => `u:${u}`)
      : (String(s.url || '').trim() ? [`u:${String(s.url || '').trim()}`] : []);
    const entry = hlEntry || {};
    const added = Array.isArray(entry.addedStreamKeys) ? entry.addedStreamKeys : [];
    const removed = Array.isArray(entry.removedStreamKeys) ? entry.removedStreamKeys : [];
    if ((key && removed.includes(key)) || legacyUrlKeys.some(uk => removed.includes(uk))) return false;
    if ((key && added.includes(key)) || legacyUrlKeys.some(uk => added.includes(uk))) return true;
    return isDefaultNotableStream(s);
  }

  function getMonthCandidateStreamsForHighlight(year, month) {
    const y = Number(year);
    const m = Number(month);
    const includeExcl = !!shared.getState().calExpOpts.showExcluded;
    const allStreams = Array.isArray(appData.streams) ? appData.streams : [];

    // 全期間から同一 linkId グループを構築し、リンク結合内に回数除外されていない枠（!isError && !isExcluded）が
    // 存在する場合は常に回数除外されていない本枠を代表（タイトル・サムネ・日時・通常表示）として採用する
    const globalByLinkId = new Map();
    allStreams.forEach(s => {
      if (!s) return;
      const lid = String(s.linkId || '').trim();
      if (!lid) return;
      if (!globalByLinkId.has(lid)) globalByLinkId.set(lid, []);
      globalByLinkId.get(lid).push(s);
    });
    globalByLinkId.forEach(grp => {
      grp.sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
    });

    const seenLinks = new Set();
    const merged = [];

    allStreams.forEach(s => {
      if (!s) return;
      const lid = String(s.linkId || '').trim();

      if (!lid || !globalByLinkId.has(lid) || globalByLinkId.get(lid).length <= 1) {
        if (Number(s.year) !== y || Number(s.month) !== m) return;
        if (!includeExcl && (s.isError || s.isExcluded)) return;
        merged.push(s);
        return;
      }

      if (seenLinks.has(lid)) return;
      seenLinks.add(lid);

      const grp = globalByLinkId.get(lid);
      const activeGrp = grp.filter(p => p && !p.isError && !p.isExcluded);
      if (activeGrp.length === 0 && !includeExcl) return;

      const sourceGrp = activeGrp.length > 0 ? activeGrp : grp;
      const prim = sourceGrp[0];
      if (!prim || Number(prim.year) !== y || Number(prim.month) !== m) return;

      const thumbHolder =
        sourceGrp.find(p => String(p.thumb || '').trim()) ||
        sourceGrp.find(p => resolveStreamEffectiveThumb(p)) ||
        grp.find(p => String(p.thumb || '').trim()) ||
        grp.find(p => resolveStreamEffectiveThumb(p)) ||
        prim;

      const unionTags = Array.from(new Set(
        [...sourceGrp, ...grp].flatMap(p => (Array.isArray(p.tags) ? p.tags : []))
      ));
      const unionCollab = Array.from(new Set(
        [...sourceGrp, ...grp].map(p => String(p.collab || '').trim()).filter(Boolean)
      )).join(', ');
      const mergedNote = String(
        prim.note ||
        sourceGrp.map(p => String(p.note || '').trim()).find(Boolean) ||
        grp.map(p => String(p.note || '').trim()).find(Boolean) ||
        ''
      ).trim();
      const mergedUrls = Array.from(new Set(
        grp.map(p => String(p.url || '').trim()).filter(Boolean)
      ));

      merged.push({
        ...prim,
        isError: activeGrp.length > 0 ? false : !!prim.isError,
        isExcluded: activeGrp.length > 0 ? false : !!prim.isExcluded,
        thumb: thumbHolder.thumb || prim.thumb || '',
        thumbPos: thumbHolder.thumbPos || prim.thumbPos || '',
        url: prim.url || sourceGrp.map(p => String(p.url || '').trim()).find(Boolean) || thumbHolder.url || '',
        tags: unionTags.length ? unionTags : prim.tags,
        collab: unionCollab || prim.collab || '',
        note: mergedNote,
        _mergedUrls: mergedUrls
      });
    });

    merged.sort((a, b) => (Number(a.day) - Number(b.day)) || String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
    return merged;
  }

  function persistMonthlyHighlightsStore() {
    try {
      const store = ensureMonthlyHighlightsStore();
      const compact = {};
      Object.entries(store).forEach(([k, v]) => {
        if (!v || typeof v !== 'object') return;
        const hd = String(v.heading || '').trim();
        const tx = String(v.text || '').trim();
        const imgs = Array.isArray(v.images) ? v.images.filter(im => im && String(im.src || '').trim()) : [];
        const addSk = Array.isArray(v.addedStreamKeys) ? Array.from(new Set(v.addedStreamKeys.filter(Boolean))) : [];
        const remSk = Array.isArray(v.removedStreamKeys) ? Array.from(new Set(v.removedStreamKeys.filter(Boolean))) : [];
        const addYk = Array.isArray(v.addedYoutubeKeys) ? Array.from(new Set(v.addedYoutubeKeys.filter(Boolean))) : [];
        const remYk = Array.isArray(v.removedYoutubeKeys) ? Array.from(new Set(v.removedYoutubeKeys.filter(Boolean))) : [];
        if (hd || tx || imgs.length > 0 || addSk.length > 0 || remSk.length > 0 || addYk.length > 0 || remYk.length > 0) {
          const rec = { heading: hd, text: v.text || '', images: imgs };
          if (addSk.length > 0) rec.addedStreamKeys = addSk;
          if (remSk.length > 0) rec.removedStreamKeys = remSk;
          if (addYk.length > 0) rec.addedYoutubeKeys = addYk;
          if (remYk.length > 0) rec.removedYoutubeKeys = remYk;
          compact[k] = rec;
        }
      });
      localStorage.setItem(HL_LOCAL_STORAGE_KEY, JSON.stringify(compact));
      if (typeof saveStateToLocal === 'function' && !appData.isSample) {
        saveStateToLocal(true);
      }
      if (typeof updateEmbeddedThumbCountBadge === 'function') {
        updateEmbeddedThumbCountBadge();
      }
    } catch (e) {}
  }

  function getActiveHlEditMonth() {
    const months = getSortedSelectedMonths();
    if (!calExpHlEditingMonth || !months.includes(Number(calExpHlEditingMonth))) {
      calExpHlEditingMonth = months[0] || shared.getState().calExpMonth || 1;
    }
    return Number(calExpHlEditingMonth);
  }

  function verifyImageCanvasSafe(img) {
    try {
      const tc = document.createElement('canvas');
      tc.width = 1;
      tc.height = 1;
      tc.getContext('2d').drawImage(img, 0, 0, 1, 1);
      tc.toDataURL('image/png');
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadSafeExportImage(rawSrc) {
    const src = String(rawSrc || '').trim();
    if (!src) return Promise.resolve(null);
    if (_exportImageCache.has(src)) return Promise.resolve(_exportImageCache.get(src));

    return new Promise(resolve => {
      const finalizeWithUrl = (urlToLoad, revokeAfter, allowFallbackNull) => {
        const img = new Image();
        if (/^https?:/i.test(urlToLoad)) img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (revokeAfter) { try { URL.revokeObjectURL(urlToLoad); } catch (e) {} }
          if (img.naturalWidth > 0 && img.naturalHeight > 0 && verifyImageCanvasSafe(img)) {
            _exportImageCache.set(src, img);
            resolve(img);
          } else {
            if (allowFallbackNull) _exportImageCache.set(src, null);
            resolve(null);
          }
        };
        img.onerror = () => {
          if (revokeAfter) { try { URL.revokeObjectURL(urlToLoad); } catch (e) {} }
          if (allowFallbackNull) _exportImageCache.set(src, null);
          resolve(null);
        };
        img.src = urlToLoad;
      };

      if (/^https?:/i.test(src)) {
        fetch(src, { mode: 'cors', credentials: 'omit' })
          .then(r => (r.ok ? r.blob() : Promise.reject(new Error('http'))))
          .then(blob => finalizeWithUrl(URL.createObjectURL(blob), true, true))
          .catch(() => finalizeWithUrl(src, false, true));
      } else {
        finalizeWithUrl(src, false, true);
      }
    });
  }

  function collectMonthHighlightPayload(year, month) {
    const y = Number(year);
    const m = Number(month);
    const mmStr = String(m).padStart(2, '0');
    const includeExcl = !!shared.getState().calExpOpts.showExcluded;
    const hlEntry = getMonthHighlightEntry(y, m);
    const topicCards = [];
    const recordCards = [];

    if (calExpHlOpts.events) {
      (appData.events || []).forEach(e => {
        if (!e || Number(e.year) !== y || Number(e.month) !== m) return;
        if (!includeExcl && e.isExcluded) return;
        const ddStr = String(e.day || 1).padStart(2, '0');
        const dow = DOW_JA[new Date(y, m - 1, e.day || 1).getDay()];
        const hol = resolveExportHolidayName(y, m, e.day || 1);
        const partners = typeof getEventCollabPartners === 'function'
          ? getEventCollabPartners(e)
          : (typeof splitPersonNames === 'function' ? splitPersonNames(e.collab || '').filter(n => n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n.trim())) : []);
        const linkedSl = typeof getEventLinkedSetlistByDate === 'function'
          ? getEventLinkedSetlistByDate(e.dateStr, e)
          : [];
        const tp = String(e.type || 'イベント').trim() || 'イベント';
        topicCards.push({
          kind: 'event',
          catKey: 'event',
          customHex: '',
          day: Number(e.day) || 1,
          sortKey: String(e.sortKey || ''),
          dateText: `${mmStr}/${ddStr}(${dow})${hol ? ` · ${hol}` : ''}`,
          badgeText: tp,
          accentHex: '#e11d48',
          title: typeof cleanSingleLineField === 'function' ? cleanSingleLineField(e.title || '(無題)') : String(e.title || '(無題)').trim(),
          metaText: [
            partners.length ? `共演: ${partners.join(', ')}` : '',
            linkedSl.length ? `Setlist ${linkedSl.length}曲` : ''
          ].filter(Boolean).join('  ·  '),
          noteText: String(e.note || '').trim(),
          imgSrc: String(e.thumb || '').trim(),
          thumbPos: e.thumbPos || '50% 50%',
          isExcluded: !!e.isExcluded
        });
      });
    }

    if (calExpHlOpts.releases) {
      (appData.releases || []).forEach(rel => {
        if (!rel || Number(rel.year) !== y || Number(rel.month) !== m) return;
        if (!includeExcl && rel.isExcluded) return;
        const ddStr = String(rel.day || 1).padStart(2, '0');
        const dow = DOW_JA[new Date(y, m - 1, rel.day || 1).getDay()];
        const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
        const dispTitle = (tracks.length === 1 && tracks[0].title) ? tracks[0].title : (rel.title || '(無題)');
        const partners = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
        const rType = String(rel.type || 'Album').trim() || 'Album';
        topicCards.push({
          kind: 'release',
          catKey: 'release',
          customHex: '',
          day: Number(rel.day) || 1,
          sortKey: String(rel.sortKey || ''),
          dateText: `${mmStr}/${ddStr}(${dow})`,
          badgeText: `Release · ${rType}`,
          accentHex: '#c026d3',
          title: typeof cleanSingleLineField === 'function' ? cleanSingleLineField(dispTitle) : String(dispTitle).trim(),
          metaText: [
            tracks.length >= 2 ? `全${tracks.length}曲` : '',
            rel.illustrator ? `Illust: ${rel.illustrator}` : '',
            partners.length ? `参加: ${partners.join(', ')}` : ''
          ].filter(Boolean).join('  ·  '),
          noteText: String(rel.note || (tracks.length >= 2 ? `収録: ${tracks.slice(0, 6).map(t => t.title).join(' / ')}` : '')).trim(),
          imgSrc: String(rel.thumb || '').trim(),
          thumbPos: rel.thumbPos || '50% 50%',
          isExcluded: !!rel.isExcluded
        });
      });
    }

    if (calExpHlOpts.fullVideos) {
      (appData.fullVideos || []).forEach(v => {
        if (!v || Number(v.year) !== y || Number(v.month) !== m) return;
        const excl = typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded;
        if (!includeExcl && excl) return;
        const ddStr = String(v.day || 1).padStart(2, '0');
        const dow = DOW_JA[new Date(y, m - 1, v.day || 1).getDay()];
        const tInfo = typeof getVideoThumbnailInfo === 'function' ? getVideoThumbnailInfo(v.url, v.thumbUrl) : { thumbUrl: v.thumbUrl || '' };
        const partners = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : [];
        topicCards.push({
          kind: 'full',
          catKey: 'full',
          customHex: '',
          day: Number(v.day) || 1,
          sortKey: String(v.sortKey || ''),
          dateText: `${mmStr}/${ddStr}(${dow})`,
          badgeText: `Full · ${v.type || 'Solo'}`,
          accentHex: '#7c3aed',
          title: typeof cleanSingleLineField === 'function' ? cleanSingleLineField(v.title || '(無題)') : String(v.title || '(無題)').trim(),
          metaText: [
            v.composer ? `Music: ${v.composer}` : '',
            partners.length ? `共演: ${partners.join(', ')}` : ''
          ].filter(Boolean).join('  ·  '),
          noteText: String(v.note || '').trim(),
          imgSrc: String((tInfo && tInfo.thumbUrl) || '').trim(),
          thumbPos: v.thumbPos || '50% 50%',
          isExcluded: excl
        });
      });
    }

    if (calExpHlOpts.shortVideos) {
      (appData.shortVideos || []).forEach(v => {
        if (!v || Number(v.year) !== y || Number(v.month) !== m) return;
        const excl = !!v.isExcluded;
        if (!includeExcl && excl) return;
        const ddStr = String(v.day || 1).padStart(2, '0');
        const dow = DOW_JA[new Date(y, m - 1, v.day || 1).getDay()];
        const tInfo = typeof getVideoThumbnailInfo === 'function' ? getVideoThumbnailInfo(v.url, v.thumbUrl) : { thumbUrl: v.thumbUrl || '' };
        const partners = typeof getVideoCollabPartners === 'function'
          ? getVideoCollabPartners(v)
          : (typeof splitPersonNames === 'function' ? splitPersonNames(v.collab || '').filter(n => n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n.trim())) : []);
        const isFullRel = v.category === 'Full関連';
        topicCards.push({
          kind: 'short',
          catKey: 'short',
          customHex: '',
          day: Number(v.day) || 1,
          sortKey: String(v.sortKey || ''),
          dateText: `${mmStr}/${ddStr}(${dow})`,
          badgeText: 'Short',
          accentHex: '#2563eb',
          title: typeof cleanSingleLineField === 'function' ? cleanSingleLineField(v.title || '(無題)') : String(v.title || '(無題)').trim(),
          metaText: [
            isFullRel ? 'Full関連' : '',
            v.composer ? `Music: ${v.composer}` : '',
            partners.length ? `共演: ${partners.join(', ')}` : ''
          ].filter(Boolean).join('  ·  '),
          noteText: String(v.note || '').trim(),
          imgSrc: String((tInfo && tInfo.thumbUrl) || v.thumbUrl || '').trim(),
          thumbPos: v.thumbPos || '50% 50%',
          isExcluded: excl
        });
      });
    }

    if (calExpHlOpts.streams) {
      getMonthCandidateStreamsForHighlight(y, m).forEach(s => {
        if (!isStreamSelectedForHighlight(s, hlEntry)) return;
        const thumb = resolveStreamEffectiveThumb(s);
        const tags = Array.isArray(s.tags) && s.tags.length ? s.tags : ['配信'];
        const mainTag = tags[0] || '配信';
        const stCatKey = typeof resolveCalStreamBaseCatKey === 'function'
          ? resolveCalStreamBaseCatKey(tags, s)
          : (/ゲーム/.test(mainTag) ? 'game' : (/歌枠|カラオケ|弾き語り/.test(mainTag) ? 'singing' : 'project'));
        const tagHex = typeof getStreamCatColor === 'function' ? getStreamCatColor(mainTag) : '';
        const usePresetCat = /^(雑談|ゲーム|歌枠|企画)$/.test(mainTag);
        const partners = typeof getStreamCollabPartners === 'function'
          ? getStreamCollabPartners(s)
          : (typeof splitPersonNames === 'function' ? splitPersonNames(s.collab || '').filter(n => n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n.trim())) : []);
        const ddStr = String(s.day || 1).padStart(2, '0');
        const dow = DOW_JA[new Date(y, m - 1, s.day || 1).getDay()];
        topicCards.push({
          kind: 'stream',
          catKey: stCatKey,
          customHex: usePresetCat ? '' : tagHex,
          day: Number(s.day) || 1,
          sortKey: String(s.sortKey || ''),
          dateText: `${mmStr}/${ddStr}(${dow})`,
          badgeText: mainTag,
          accentHex: tagHex || '#db2777',
          title: typeof cleanSingleLineField === 'function' ? cleanSingleLineField(s.title || '(無題)') : String(s.title || '(無題)').trim(),
          metaText: [
            tags.length > 1 ? tags.slice(1).join(' / ') : '',
            partners.length ? `共演: ${partners.join(', ')}` : ''
          ].filter(Boolean).join('  ·  '),
          noteText: String(s.note || '').trim(),
          imgSrc: thumb,
          thumbPos: s.thumbPos || '50% 50%',
          isExcluded: !!(s.isError || s.isExcluded)
        });
      });
    }

    if (calExpHlOpts.youtubeVideos) {
      getMonthCandidateYoutubeForHighlight(y, m).forEach(v => {
        if (!isYoutubeSelectedForHighlight(v, hlEntry)) return;
        const ddStr = String(v.day || 1).padStart(2, '0');
        const dow = DOW_JA[new Date(y, m - 1, v.day || 1).getDay()];
        const tInfo = typeof getVideoThumbnailInfo === 'function' ? getVideoThumbnailInfo(v.url, v.thumbUrl) : { thumbUrl: v.thumbUrl || '' };
        const ch = resolveYoutubeChannelLabel(v);
        const dispKind = typeof getYoutubeDisplayBadgeLabel === 'function'
          ? getYoutubeDisplayBadgeLabel(v)
          : (typeof normalizeYoutubeVideoKind === 'function'
              ? normalizeYoutubeVideoKind(v.kind, v.url, v.title, v.category)
              : String(v.category || v.kind || '動画').trim());
        const partners = typeof getYoutubeCollabPartners === 'function'
          ? getYoutubeCollabPartners(v)
          : (typeof splitPersonNames === 'function' ? splitPersonNames(v.collab || '').filter(n => n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n.trim())) : []);
        const vTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(v) : '';
        const effSortKey = String(v.sortKey || '').trim() || `${y}${mmStr}${ddStr}${vTime ? vTime.replace(':', '') : '0003'}`;
        topicCards.push({
          kind: 'youtube',
          catKey: 'youtube',
          customHex: '',
          day: Number(v.day) || 1,
          sortKey: effSortKey,
          dateText: `${mmStr}/${ddStr}(${dow})`,
          badgeText: 'Youtube',
          accentHex: '#475569',
          title: typeof cleanSingleLineField === 'function' ? cleanSingleLineField(v.title || '(無題)') : String(v.title || '(無題)').trim(),
          metaText: [
            ch,
            (dispKind && dispKind !== '動画') ? dispKind : '',
            partners.length ? `共演: ${partners.join(', ')}` : ''
          ].filter(Boolean).join('  ·  '),
          noteText: String(v.note || '').trim(),
          imgSrc: String((tInfo && tInfo.thumbUrl) || v.thumbUrl || '').trim(),
          thumbPos: v.thumbPos || '50% 50%',
          isExcluded: !!v.isExcluded
        });
      });
    }

    if (calExpHlOpts.records) {
      const mStartUtc = Date.UTC(y, m - 1, 1);
      const mEndUtc = Date.UTC(y, m, 0);
      // Record・メンテ・備考はサムネイルの有無にかかわらず全て備考欄に配置（細かい分類バッジなし）
      const collectSpanEntries = (arr, isNotice) => {
        (arr || []).forEach(item => {
          if (!item || !item.year || !item.month || !item.day) return;
          if (!includeExcl && item.isExcluded) return;
          const sUtc = Date.UTC(item.year, item.month - 1, item.day);
          const eUtc = (item.endYear && item.endMonth && item.endDay)
            ? Date.UTC(item.endYear, item.endMonth - 1, item.endDay)
            : sUtc;
          if (eUtc < mStartUtc || sUtc > mEndUtc) return;
          const dateRange = eUtc > sUtc
            ? `${item.month}/${item.day}〜${item.endMonth}/${item.endDay}`
            : `${mmStr}/${String(item.day).padStart(2, '0')}`;
          recordCards.push({
            kind: isNotice ? 'notice' : 'record',
            day: Number(item.day) || 1,
            sortKey: String(item.sortKey || ''),
            dateText: dateRange,
            title: typeof cleanSingleLineField === 'function' ? cleanSingleLineField(item.title || '(無題)') : String(item.title || '(無題)').trim(),
            noteText: String(item.note || '').trim(),
            isExcluded: !!item.isExcluded
          });
        });
      };
      collectSpanEntries(appData.records, false);
      collectSpanEntries(appData.notices, true);
      recordCards.sort((a, b) => (a.day - b.day) || a.sortKey.localeCompare(b.sortKey));
    }

    const kindRank = { event: 1, release: 2, full: 3, short: 4, youtube: 5, stream: 6 };
    topicCards.sort((a, b) =>
      (a.day - b.day) ||
      a.sortKey.localeCompare(b.sortKey) ||
      ((kindRank[a.kind] || 9) - (kindRank[b.kind] || 9))
    );

    const customText = String(hlEntry.text || '').replace(/\r\n/g, '\n').trim();
    const customHeading = String(hlEntry.heading || '').trim() || 'その他ご報告・活動メモ';
    const customImages = (hlEntry.images || []).filter(im => im && String(im.src || '').trim()).slice(0, HL_MAX_CUSTOM_IMAGES);

    return {
      topicCards,
      recordCards,
      customHeading,
      customText,
      customImages
    };
  }

  function collectPendingHighlightImageUrls() {
    if (!shared.getState().selectedCalExpTypes.has('highlight')) return [];
    const months = getSortedSelectedMonths();
    const urls = new Set();
    months.forEach(m => {
      const payload = collectMonthHighlightPayload(shared.getState().calExpYear, m);
      payload.topicCards.forEach(c => { if (c.imgSrc) urls.add(c.imgSrc); });
      payload.customImages.forEach(im => { if (im.src) urls.add(im.src); });
    });
    return Array.from(urls).filter(u => !_exportImageCache.has(u));
  }

  function preloadHighlightImagesForSelectedMonths() {
    const missing = collectPendingHighlightImageUrls();
    if (!missing.length) return Promise.resolve(false);
    return Promise.all(missing.map(u => loadSafeExportImage(u))).then(() => true);
  }

  function parseThumbObjectPos(thumbPosStr) {
    const m = String(thumbPosStr || '').match(/(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%/);
    if (!m) return { px: 0.5, py: 0.5 };
    return {
      px: Math.max(0, Math.min(1, Number(m[1]) / 100)),
      py: Math.max(0, Math.min(1, Number(m[2]) / 100))
    };
  }

  function drawCanvasFittedImage(ctx, img, x, y, w, h, radius, fitMode, thumbPosStr, isDark, accentHex) {
    if (w <= 2 || h <= 2) return;
    ctx.save();
    drawSharpRoundedRect(ctx, x, y, w, h, radius);
    ctx.clip();

    ctx.fillStyle = isDark ? '#121520' : '#f1f5f9';
    ctx.fillRect(x, y, w, h);

    if (!img || !img.naturalWidth || !img.naturalHeight) {
      ctx.fillStyle = hexToRgba(accentHex || '#7c3aed', isDark ? 0.16 : 0.10);
      ctx.fillRect(x, y, w, h);
      ctx.restore();
      return;
    }

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const imgRatio = iw / ih;
    const boxRatio = w / h;
    const pos = parseThumbObjectPos(thumbPosStr);

    // YouTubeの 4:3 サムネイル (hqdefault 480x360 / sddefault 640x480) を 16:9 枠に描画する際は上下黒帯のみを除去して横幅100%表示
    const isYt43LetterboxInto169 =
      Math.abs(boxRatio - (16 / 9)) < 0.04 &&
      ((iw === 480 && ih === 360) || (iw === 640 && ih === 480));

    // 'smart' モードではアスペクト比が大きく異なるフライヤー・縦長・正方形画像は背景ぼかし風トーン＋全体収容で文字切れを防ぐ
    const ratioDiff = Math.max(imgRatio / boxRatio, boxRatio / imgRatio);
    const useContain = !isYt43LetterboxInto169 && fitMode === 'smart' && ratioDiff > 1.16;

    if (useContain) {
      // 背面に淡く拡大画像を敷いて余白の違和感をなくす
      const bgScale = Math.max(w / iw, h / ih) * 1.06;
      const bgW = iw * bgScale;
      const bgH = ih * bgScale;
      ctx.save();
      ctx.globalAlpha = isDark ? 0.22 : 0.18;
      ctx.drawImage(img, x + (w - bgW) / 2, y + (h - bgH) / 2, bgW, bgH);
      ctx.restore();

      ctx.fillStyle = isDark ? 'rgba(15, 18, 28, 0.45)' : 'rgba(248, 250, 252, 0.42)';
      ctx.fillRect(x, y, w, h);

      const pad = Math.min(3.5, Math.min(w, h) * 0.03);
      const availW = Math.max(2, w - pad * 2);
      const availH = Math.max(2, h - pad * 2);
      const scale = Math.min(availW / iw, availH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = x + (w - dw) / 2;
      const dy = y + (h - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      const scale = Math.max(w / iw, h / ih);
      const sw = w / scale;
      const sh = h / scale;
      const sx = Math.max(0, Math.min(iw - sw, (iw - sw) * pos.px));
      const sy = Math.max(0, Math.min(ih - sh, (ih - sh) * pos.py));
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    }

    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
    ctx.lineWidth = 0.6;
    drawSharpRoundedRect(ctx, x, y, w, h, radius);
    ctx.stroke();
    ctx.restore();
  }

  function wrapMultilineParagraphs(ctx, rawText, maxW, maxTotalLines) {
    const paragraphs = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const rawLine = paragraphs[pIdx];
      const trimmed = rawLine.trim();
      if (!trimmed) {
        if (out.length > 0 && out[out.length - 1].kind !== 'spacer') {
          out.push({ kind: 'spacer', text: '' });
        }
        continue;
      }
      const isHeading = /^[■◆▶●✦【]/.test(trimmed);
      const bulletM = trimmed.match(/^([・･\-*]\s*)/);
      const isBullet = !isHeading && !!bulletM;
      const bodyStr = isBullet ? trimmed.slice(bulletM[1].length).trim() : trimmed;
      const indentPt = isBullet ? 10.5 : 0;
      const availW = Math.max(30, maxW - indentPt);

      const wrapped = wrapCanvasTextLines(ctx, bodyStr, availW, Math.max(1, maxTotalLines - out.length));
      for (let wIdx = 0; wIdx < wrapped.length; wIdx++) {
        if (out.length >= maxTotalLines) break;
        const isLastAllowed = out.length === maxTotalLines - 1 && (wIdx < wrapped.length - 1 || pIdx < paragraphs.length - 1);
        let lnTxt = wrapped[wIdx];
        if (isLastAllowed && !lnTxt.endsWith('…')) {
          lnTxt = truncateCanvasText(ctx, lnTxt + '…', availW);
        }
        out.push({
          kind: isHeading ? 'heading' : (isBullet ? (wIdx === 0 ? 'bullet' : 'bullet_cont') : 'normal'),
          text: lnTxt,
          indentPt
        });
      }
      if (out.length >= maxTotalLines) break;
    }
    while (out.length && out[out.length - 1].kind === 'spacer') out.pop();
    return out;
  }

  function drawHighlightSectionTitle(ctx, x, y, widthPt, titleText, countBadgeText, pal, isDark) {
    ctx.save();
    drawSharpRoundedRect(ctx, x, y + 1.5, 2.6, 12.2, 1.0);
    ctx.fillStyle = pal.headerBrandBar;
    ctx.fill();

    ctx.font = '700 10.5px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerFg;
    ctx.textBaseline = 'middle';
    const tx = x + 7.2;
    const midY = y + 7.6;
    ctx.fillText(titleText, tx, midY);

    if (countBadgeText) {
      const tw = ctx.measureText(titleText).width;
      ctx.font = '700 8.3px "Inter", "Noto Sans JP", sans-serif';
      const bw = Math.ceil(ctx.measureText(countBadgeText).width) + 9;
      const bx = tx + tw + 6;
      drawSharpRoundedRect(ctx, bx, midY - 6.0, bw, 12.0, 2.0);
      ctx.fillStyle = isDark ? 'rgba(139, 92, 246, 0.18)' : 'rgba(109, 40, 217, 0.08)';
      ctx.fill();
      ctx.fillStyle = isDark ? '#c4b5fd' : '#6d28d9';
      ctx.textAlign = 'center';
      ctx.fillText(countBadgeText, bx + bw / 2, midY + 0.2);
      ctx.textAlign = 'left';
    }

    ctx.strokeStyle = pal.gridStrongLine;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(x, y + 16.5);
    ctx.lineTo(x + widthPt, y + 16.5);
    ctx.stroke();
    ctx.restore();
    return 16.5;
  }

  function resolveHighlightTypoForBudget(cols, availInnerH) {
    if (availInnerH >= 54 && cols <= 3) {
      const titlePt = cols === 1 ? 10.4 : 9.2;
      const titleLead = cols === 1 ? 12.8 : 11.3;
      return {
        pillPt: 7.8, pillH: 11.2, datePt: 8.3,
        titlePt, titleLead, subPt: 8.1, subLead: 10.0, hdrGap: 2.2,
        needText3H: 11.2 + 2.2 + 3 * titleLead
      };
    }
    if (availInnerH >= 45 && cols <= 4) {
      return {
        pillPt: 7.3, pillH: 10.4, datePt: 7.9,
        titlePt: 8.6, titleLead: 10.4, subPt: 7.7, subLead: 9.5, hdrGap: 1.8,
        needText3H: 10.4 + 1.8 + 3 * 10.4
      };
    }
    if (availInnerH >= 39) {
      return {
        pillPt: 7.0, pillH: 9.8, datePt: 7.5,
        titlePt: 8.2, titleLead: 9.6, subPt: 7.4, subLead: 8.9, hdrGap: 1.5,
        needText3H: 9.8 + 1.5 + 3 * 9.6
      };
    }
    const scaleK = Math.max(0.62, Math.min(1.0, availInnerH / 39.0));
    const pillH = Math.round(9.6 * scaleK * 10) / 10;
    const hdrGap = Math.round(1.4 * scaleK * 10) / 10;
    const titleLead = Math.round(9.4 * scaleK * 10) / 10;
    return {
      pillPt: Math.round(6.9 * scaleK * 10) / 10,
      pillH,
      datePt: Math.round(7.4 * scaleK * 10) / 10,
      titlePt: Math.round(8.0 * scaleK * 10) / 10,
      titleLead,
      subPt: Math.round(7.2 * scaleK * 10) / 10,
      subLead: Math.round(8.6 * scaleK * 10) / 10,
      hdrGap,
      needText3H: pillH + hdrGap + 3 * titleLead
    };
  }

  function resolveExactHighlightGridMetrics(cols, rows, contentW, availBodyH, isFixedPage, expandToFill) {
    const safeCols = Math.max(1, Number(cols) || 1);
    const safeRows = Math.max(1, Number(rows) || 1);
    const colGap = safeCols >= 5 ? 11.0 : (safeCols === 4 ? 13.0 : (safeCols === 3 ? 15.0 : 18.0));
    const colW = (contentW - colGap * (safeCols - 1)) / safeCols;
    const innerGap = safeCols >= 5 ? 5.5 : (safeCols === 4 ? 6.5 : 8.0);
    const thumbShare = safeCols >= 5 ? 0.40 : (safeCols >= 3 ? 0.41 : (safeCols === 2 ? 0.38 : 0.32));
    const targetImgW = colW * thumbShare;

    if (!isFixedPage) {
      const imgW = targetImgW;
      const imgH = imgW * (9 / 16);
      const typo = resolveHighlightTypoForBudget(safeCols, Math.max(imgH, 48));
      const rowPadY = safeCols >= 5 ? 4.8 : 5.8;
      const rowH = Math.max(imgH, typo.needText3H) + rowPadY * 2;
      return { cols: safeCols, rows: safeRows, colGap, colW, rowH, rowPadY, imgW, imgH, innerGap, ...typo };
    }

    const maxFitRowH = Math.max(24, availBodyH / safeRows);
    const basePadY = maxFitRowH < 42 ? 2.4 : (maxFitRowH < 54 ? 3.4 : (maxFitRowH < 68 ? 4.4 : 5.4));
    const availInnerH = Math.max(16, maxFitRowH - basePadY * 2);
    const typo = resolveHighlightTypoForBudget(safeCols, availInnerH);

    const imgW = Math.min(targetImgW, availInnerH * (16 / 9));
    const imgH = imgW * (9 / 16);

    const contentNeedH = Math.max(imgH, typo.needText3H);
    const naturalRowH = contentNeedH + basePadY * 2;
    const maxStretchAdd = expandToFill ? (safeRows >= 5 ? 36.0 : (safeRows >= 3 ? 16.0 : 6.0)) : 5.0;
    const rowH = Math.min(maxFitRowH, Math.max(naturalRowH, Math.min(maxFitRowH, naturalRowH + maxStretchAdd)));
    return { cols: safeCols, rows: safeRows, colGap, colW, rowH, rowPadY: basePadY, imgW, imgH, innerGap, ...typo };
  }

  function resolveHighlightTopicGridLayout(tCnt, contentW, availBodyH, isFixedPage, expandToFill) {
    if (tCnt <= 0) {
      return {
        cols: 1, rows: 0, colGap: 14, colW: contentW,
        rowH: 0, rowPadY: 4, imgW: 0, imgH: 0, innerGap: 7,
        pillPt: 7.4, pillH: 10.5, datePt: 8.0,
        titlePt: 8.8, titleLead: 10.6, subPt: 7.8, subLead: 9.6, hdrGap: 1.8
      };
    }

    // 項目数に応じた基本列数（1〜2件:1列 / 3〜8件:2列 / 9〜15件:3列 / 16〜28件:4列 / 29〜40件:5列 / 41件〜:6列）
    const baseColsByCount =
      tCnt <= 2 ? 1 :
      tCnt <= 8 ? 2 :
      tCnt <= 15 ? 3 :
      tCnt <= 28 ? 4 :
      tCnt <= 40 ? 5 : 6;

    const computeForCols = (c) => resolveExactHighlightGridMetrics(c, Math.ceil(tCnt / c), contentW, availBodyH, isFixedPage, expandToFill);

    if (!isFixedPage) {
      return computeForCols(Math.min(tCnt, baseColsByCount));
    }

    const minCols = Math.min(tCnt, baseColsByCount);
    const maxCols = Math.min(tCnt, 6);
    let chosen = computeForCols(minCols);
    for (let c = minCols + 1; c <= maxCols; c++) {
      const cand = computeForCols(c);
      const chosenInner = chosen.rowH - chosen.rowPadY * 2;
      if (chosenInner + 0.5 < chosen.needText3H || chosen.rowH < 42 || cand.imgH > chosen.imgH * 1.08) {
        chosen = cand;
      }
    }
    return chosen;
  }

  function buildTopicLinesForThumbBudget(ctx, card, availW, maxTextBodyH, titleFontSpec, titlePt, titleLead, subFontSpec, subPt, subLead) {
    const rawTitle = String(card.title || '(無題)').trim() || '(無題)';
    const rawMeta = String(card.metaText || '').trim();
    const rawNote = String(card.noteText || '').trim();
    const hasMeta = rawMeta.length > 0;
    const hasNote = rawNote.length > 0;
    const hasSub = hasMeta || hasNote;

    // サムネ縦幅からバッジ行（pillH + hdrGap）を引いた残り高さ（maxTextBodyH）に収まる最大行数を計算
    // 最終行の下端は lineLead ではなくフォント実高（titlePt / subPt）で判定するため、サムネ下端ぴったりまで文字を表示可能
    const minFallbackH = titleLead * 2 + (hasSub ? (0.5 + subPt) : titlePt);
    const budgetH = Math.max(minFallbackH, Number(maxTextBodyH) || 0) + 0.9;

    let maxTitleAllowed;
    if (!hasSub) {
      // タイトルのみ：(N - 1) * titleLead + titlePt <= budgetH
      maxTitleAllowed = Math.max(3, Math.min(8, 1 + Math.max(0, Math.floor((budgetH - titlePt) / titleLead))));
    } else {
      // サブ情報あり：最低1行分のサブ領域（0.5 + subPt）を確保した上で、残りの縦幅すべてをタイトル折り返し上限に開放
      const availForTitle = Math.max(titleLead * 2, budgetH - 0.5 - subPt);
      maxTitleAllowed = Math.max(2, Math.min(7, Math.floor(availForTitle / titleLead)));
    }

    ctx.font = titleFontSpec;
    const titleLines = wrapCanvasTextLines(ctx, rawTitle, availW, maxTitleAllowed);
    const usedByTitle = titleLines.length * titleLead;

    let metaLines = [];
    let noteLines = [];

    if (hasSub) {
      const remForSubH = budgetH - usedByTitle - 0.5;
      const remSubLines = remForSubH >= subPt
        ? Math.max(1, Math.min(5, 1 + Math.max(0, Math.floor((remForSubH - subPt) / subLead))))
        : 1;
      ctx.font = subFontSpec;
      if (hasMeta && hasNote) {
        if (remSubLines >= 2) {
          const metaCap = Math.max(1, remSubLines - 1);
          metaLines = wrapCanvasTextLines(ctx, rawMeta, availW, metaCap);
          const remAfterMeta = Math.max(1, remSubLines - metaLines.length);
          noteLines = wrapCanvasTextLines(ctx, rawNote, availW, remAfterMeta);
        } else {
          metaLines = wrapCanvasTextLines(ctx, `${rawMeta} · ${rawNote}`, availW, 1);
        }
      } else if (hasMeta) {
        metaLines = wrapCanvasTextLines(ctx, rawMeta, availW, remSubLines);
      } else if (hasNote) {
        noteLines = wrapCanvasTextLines(ctx, rawNote, availW, remSubLines);
      }
    }

    const totalSubLines = metaLines.length + noteLines.length;
    const drawnTextH = totalSubLines > 0
      ? (usedByTitle + 0.5 + (totalSubLines - 1) * subLead + subPt)
      : (titleLines.length > 0 ? ((titleLines.length - 1) * titleLead + titlePt) : 0);

    return { titleLines, metaLines, noteLines, drawnTextH };
  }

  function getHighlightPageFrameMetrics(sizeMode) {
    const isWide = sizeMode === '16_9';
    const isA4 = sizeMode === 'a4';
    const isFixedPage = isWide || isA4;
    const widthPt = isWide ? WIDE_16_9_W_PT : A4_LONG_PT;
    const fixedHeightPt = isWide ? WIDE_16_9_H_PT : A4_SHORT_PT;
    const headerHPt = isWide ? 46 : 48;
    const padX = 16;
    const padTop = isWide ? 8.5 : 9.5;
    const padBottom = isWide ? 9.5 : 10.5;
    const contentW = widthPt - padX * 2;
    const secHeadH = 16.5;
    const blockGap = 10.0;
    const fullInnerH = fixedHeightPt - headerHPt - padTop - padBottom;
    const fullTopicBodyH = fullInnerH - secHeadH;
    return {
      isWide, isA4, isFixedPage,
      widthPt, fixedHeightPt, headerHPt,
      padX, padTop, padBottom, contentW,
      secHeadH, blockGap, fullInnerH, fullTopicBodyH
    };
  }

  function measureHighlightTrailingLayout(payload, frame, maxAllowedCustomSectionH, compactForCohab = false) {
    const records = (payload && payload.recordCards) || [];
    const customText = String((payload && payload.customText) || '');
    const customImgs = (payload && payload.customImages) || [];
    const hasCustomText = customText.length > 0;
    const hasCustomImgs = customImgs.length > 0;
    const hasCustomSec = hasCustomText || hasCustomImgs;

    let recCols = records.length >= 5 ? 3 : (records.length >= 2 ? 2 : 1);
    let recRows = records.length > 0
      ? (frame.isFixedPage ? Math.min(4, Math.ceil(records.length / recCols)) : Math.ceil(records.length / recCols))
      : 0;
    let recRowH = compactForCohab
      ? (recRows >= 3 ? 15.2 : 16.6)
      : (recRows >= 3 ? 17.5 : 19.5);
    const recordsBlockH = records.length > 0 ? (frame.secHeadH + recRows * recRowH) : 0;

    let noteFontPt = compactForCohab ? 8.9 : 9.6;
    let noteLeadPt = compactForCohab ? 12.4 : 14.2;
    let customBodyH = 0;
    const gapBetweenTrailing = compactForCohab ? 6.5 : frame.blockGap;

    if (hasCustomSec) {
      const mCtx = document.createElement('canvas').getContext('2d');
      mCtx.font = `500 ${noteFontPt}px "Noto Sans JP", "Inter", sans-serif`;
      const textBoxW = (hasCustomText && hasCustomImgs) ? (frame.contentW * 0.54 - 14) : (frame.contentW - 6);
      const maxProbeLines = frame.isFixedPage ? 22 : 28;
      const lines = hasCustomText ? wrapMultilineParagraphs(mCtx, customText, textBoxW, maxProbeLines) : [];
      const textNeedH = lines.length > 0 ? (lines.length * noteLeadPt + (compactForCohab ? 8 : 12)) : 0;
      const imgNeedH = hasCustomImgs
        ? (compactForCohab
            ? (customImgs.length === 1 ? 112 : (customImgs.length <= 2 ? 102 : 136))
            : (customImgs.length === 1 ? 180 : (customImgs.length <= 2 ? 150 : (customImgs.length <= 4 ? 210 : 220))))
        : 0;
      const minBoxH = compactForCohab ? 34 : (frame.isFixedPage ? 56 : 60);
      const naturalBodyH = Math.max(textNeedH, imgNeedH, minBoxH);

      if (frame.isFixedPage && Number.isFinite(maxAllowedCustomSectionH)) {
        const capBodyH = Math.max(32, maxAllowedCustomSectionH - frame.secHeadH);
        customBodyH = Math.min(naturalBodyH, capBodyH);
      } else {
        customBodyH = naturalBodyH;
      }

      if (customBodyH > 0 && customBodyH < 100) {
        noteFontPt = 8.9;
        noteLeadPt = 12.4;
      }
    }

    const customBlockH = hasCustomSec ? (frame.secHeadH + customBodyH) : 0;
    let totalTrailingH = 0;
    if (recordsBlockH > 0 && customBlockH > 0) {
      totalTrailingH = recordsBlockH + gapBetweenTrailing + customBlockH;
    } else {
      totalTrailingH = recordsBlockH + customBlockH;
    }

    return {
      recCols,
      recRows,
      recRowH,
      recordsBlockH,
      hasCustomText,
      hasCustomImgs,
      hasCustomSec,
      customBodyH,
      customBlockH,
      noteFontPt,
      noteLeadPt,
      gapBetweenTrailing,
      totalTrailingH
    };
  }

  function planHighlightPageSlices(fullPayload, sizeMode) {
    const effSize = ['auto', 'a4', '16_9'].includes(sizeMode) ? sizeMode : 'auto';
    const frame = getHighlightPageFrameMetrics(effSize);
    const allTopics = (fullPayload && fullPayload.topicCards) || [];
    const tTotal = allTopics.length;

    const cohabMaxCustomSecH = frame.isFixedPage ? Math.max(52, frame.fullInnerH * 0.44) : Infinity;
    const normalTrailInfo = measureHighlightTrailingLayout(fullPayload, frame, cohabMaxCustomSecH, false);
    const compactTrailInfo = measureHighlightTrailingLayout(fullPayload, frame, cohabMaxCustomSecH, true);
    const hasTrailing = normalTrailInfo.totalTrailingH > 0;

    if (calExpHlOpts.pageMode !== 'split' || tTotal === 0) {
      return [{
        payload: fullPayload,
        rangeStart: tTotal > 0 ? 1 : 0,
        rangeEnd: tTotal,
        totalTopicsCount: tTotal,
        totalTopicPages: tTotal > 0 ? 1 : 0,
        sharedTopicGrid: null,
        cohabCompactTrailing: false,
        unifiedAutoHeightPt: null
      }];
    }

    const limitKey = normalizeSplitLimitPreset(calExpHlOpts.splitLimit);
    const preset = SPLIT_GRID_PRESETS[limitKey] || SPLIT_GRID_PRESETS[24];
    const fullCap = preset.cols * preset.rows; // 3×5 = 15件 または 4×6 = 24件

    // 全ページ共通のマスターグリッド（備考がない満杯ページの基準寸法）
    const masterGrid = resolveExactHighlightGridMetrics(
      preset.cols,
      preset.rows,
      frame.contentW,
      frame.fullTopicBodyH,
      frame.isFixedPage,
      frame.isFixedPage
    );

    // 1ページ目が満杯 (fullCap) になったら2ページ目・3ページ目へ順送り
    const chosenCounts = [];
    let rem = tTotal;
    while (rem > 0) {
      const take = Math.min(fullCap, rem);
      chosenCounts.push(take);
      rem -= take;
    }

    const totalTopicPages = chosenCounts.length;
    const lastCnt = chosenCounts[chosenCounts.length - 1];
    const lastActualRows = lastCnt > 0 ? Math.ceil(lastCnt / preset.cols) : 0;
    const lastTopicsAtMasterH = lastActualRows > 0 ? (frame.secHeadH + lastActualRows * masterGrid.rowH) : 0;
    const fullPageTopicsH = frame.secHeadH + preset.rows * masterGrid.rowH;

    // 備考や活動メモがある場合、サムネ下の余白スペースを調整して最終トピックページ（1P目、または2P・3P目）に備考まで収める
    let separateTrailingPage = false;
    let lastPageGrid = masterGrid;
    let useCompactTrailing = false;

    if (hasTrailing && lastActualRows > 0) {
      if (frame.isFixedPage) {
        if (lastTopicsAtMasterH + frame.blockGap + normalTrailInfo.totalTrailingH <= frame.fullInnerH + 0.5) {
          // Stage 1: masterGrid のままでも備考まで余裕で同一ページに収まる場合
          separateTrailingPage = false;
          lastPageGrid = masterGrid;
          useCompactTrailing = false;
        } else {
          // Stage 2: サムネサイズ（masterGrid.imgW / imgH）を維持したまま、サムネ下の空白スペースを詰めて収める
          const cohabGap = 6.5;
          const minPadY = 2.6;
          const noShrinkMinRowH = Math.max(masterGrid.imgH, masterGrid.needText3H) + minPadY * 2;
          const noShrinkTopicsH = frame.secHeadH + lastActualRows * noShrinkMinRowH;

          if (noShrinkTopicsH + cohabGap + normalTrailInfo.totalTrailingH <= frame.fullInnerH + 0.5) {
            const availBody = frame.fullInnerH - cohabGap - normalTrailInfo.totalTrailingH - frame.secHeadH;
            const fitRowH = Math.min(masterGrid.rowH, Math.max(noShrinkMinRowH, availBody / lastActualRows));
            lastPageGrid = {
              ...masterGrid,
              rowH: fitRowH,
              rowPadY: Math.min(masterGrid.rowPadY, Math.max(minPadY, (fitRowH - masterGrid.imgH) / 2))
            };
            separateTrailingPage = false;
            useCompactTrailing = false;
          } else if (noShrinkTopicsH + cohabGap + compactTrailInfo.totalTrailingH <= frame.fullInnerH + 0.5) {
            const availBody = frame.fullInnerH - cohabGap - compactTrailInfo.totalTrailingH - frame.secHeadH;
            const fitRowH = Math.min(masterGrid.rowH, Math.max(noShrinkMinRowH, availBody / lastActualRows));
            lastPageGrid = {
              ...masterGrid,
              rowH: fitRowH,
              rowPadY: Math.min(masterGrid.rowPadY, Math.max(minPadY, (fitRowH - masterGrid.imgH) / 2))
            };
            separateTrailingPage = false;
            useCompactTrailing = true;
          } else {
            // Stage 3: 備考＋長文メモ等でさらに高さが必要な場合は行高・サムネも可読範囲でコンパクト化して同一ページへ収容
            const minCohabRowH = preset.cols <= 3 ? 42.0 : 37.0;
            const minCohabTopicsH = frame.secHeadH + lastActualRows * minCohabRowH;
            if (minCohabTopicsH + cohabGap + compactTrailInfo.totalTrailingH <= frame.fullInnerH + 0.5) {
              const availBody = Math.max(
                lastActualRows * minCohabRowH,
                frame.fullInnerH - cohabGap - compactTrailInfo.totalTrailingH - frame.secHeadH
              );
              const fitted = resolveExactHighlightGridMetrics(
                preset.cols,
                lastActualRows,
                frame.contentW,
                availBody,
                true,
                false
              );
              lastPageGrid = {
                ...fitted,
                imgW: Math.min(masterGrid.imgW, fitted.imgW),
                imgH: Math.min(masterGrid.imgH, fitted.imgH)
              };
              separateTrailingPage = false;
              useCompactTrailing = true;
            } else {
              separateTrailingPage = true;
            }
          }
        }
      } else {
        // 可変（auto）サイズ時は備考のみの別ページを作らず、最終トピックページ（1Pまたは2P・3P目）に備考まで一体収容
        separateTrailingPage = false;
        useCompactTrailing = false;
      }
    }

    let cursor = 0;
    const slices = chosenCounts.map((cnt, idx) => {
      const subItems = allTopics.slice(cursor, cursor + cnt);
      const startNo = cursor + 1;
      const endNo = cursor + subItems.length;
      cursor = endNo;
      const isLastTopicPage = idx === chosenCounts.length - 1;
      const attachTrailingHere = isLastTopicPage && hasTrailing && !separateTrailingPage;
      return {
        payload: {
          topicCards: subItems,
          recordCards: attachTrailingHere ? fullPayload.recordCards : [],
          customHeading: fullPayload.customHeading,
          customText: attachTrailingHere ? fullPayload.customText : '',
          customImages: attachTrailingHere ? fullPayload.customImages : []
        },
        rangeStart: startNo,
        rangeEnd: endNo,
        totalTopicsCount: tTotal,
        totalTopicPages,
        sharedTopicGrid: attachTrailingHere ? lastPageGrid : masterGrid,
        cohabCompactTrailing: attachTrailingHere && useCompactTrailing,
        unifiedAutoHeightPt: null
      };
    });

    if (hasTrailing && separateTrailingPage) {
      slices.push({
        payload: {
          topicCards: [],
          recordCards: fullPayload.recordCards,
          customHeading: fullPayload.customHeading,
          customText: fullPayload.customText,
          customImages: fullPayload.customImages
        },
        rangeStart: 0,
        rangeEnd: 0,
        totalTopicsCount: tTotal,
        totalTopicPages,
        sharedTopicGrid: masterGrid,
        cohabCompactTrailing: false,
        unifiedAutoHeightPt: null
      });
    }

    // 可変（auto）モードで複数ページに分割された場合、全ページのシート外寸高さを揃える
    if (!frame.isFixedPage && slices.length >= 2) {
      const fullAutoPageH = Math.max(360, Math.ceil(frame.headerHPt + frame.padTop + fullPageTopicsH + frame.padBottom));
      const naturalHeights = slices.map(sl => {
        const g = sl.sharedTopicGrid || masterGrid;
        const scCnt = sl.payload.topicCards.length;
        const scRows = scCnt > 0 ? Math.ceil(scCnt / g.cols) : 0;
        const scTopicsH = scCnt > 0 ? (frame.secHeadH + scRows * g.rowH) : 0;
        const scTrail = measureHighlightTrailingLayout(sl.payload, frame, Infinity, false);
        let bodySum = scTopicsH + scTrail.totalTrailingH;
        if (scTopicsH > 0 && scTrail.totalTrailingH > 0) bodySum += frame.blockGap;
        return Math.max(360, Math.ceil(frame.headerHPt + frame.padTop + bodySum + frame.padBottom));
      });
      const unifiedH = Math.max(fullAutoPageH, ...naturalHeights);
      slices.forEach(sl => { sl.unifiedAutoHeightPt = unifiedH; });
    }

    return slices;
  }

  function renderHighlightScheduleSliceCanvas(year, month, isDark, sizeMode, renderScale, st, payload, sliceMeta) {
    const pal = isDark ? CAL_EXP_PALETTES.dark : CAL_EXP_PALETTES.light;
    const effSize = ['auto', 'a4', '16_9'].includes(sizeMode) ? sizeMode : 'auto';
    const frame = getHighlightPageFrameMetrics(effSize);
    const {
      isFixedPage, widthPt, fixedHeightPt, headerHPt,
      padX, padTop, padBottom, contentW, secHeadH, blockGap
    } = frame;
    const isCohabCompact = !!(sliceMeta && sliceMeta.cohabCompactTrailing);
    const effBlockGap = isCohabCompact ? 6.5 : blockGap;
    const fitMode = calExpHlOpts.imgFit || 'smart';

    const topics = payload.topicCards || [];
    const records = payload.recordCards || [];
    const customImgs = payload.customImages || [];
    const hasCustomText = String(payload.customText || '').length > 0;
    const hasCustomImgs = customImgs.length > 0;
    const hasCustomSec = hasCustomText || hasCustomImgs;

    const tCnt = topics.length;
    const activeBlocksCount =
      (tCnt > 0 ? 1 : 0) +
      (records.length > 0 ? 1 : 0) +
      (hasCustomSec ? 1 : 0);

    const sharedGrid = sliceMeta && sliceMeta.sharedTopicGrid;
    const onlyTopicsOnPage = tCnt > 0 && records.length === 0 && !hasCustomSec;

    let recCols = records.length >= 5 ? 3 : (records.length >= 2 ? 2 : 1);
    let recRows = records.length > 0
      ? (isFixedPage ? Math.min(4, Math.ceil(records.length / recCols)) : Math.ceil(records.length / recCols))
      : 0;
    let recRowH = isCohabCompact ? (recRows >= 3 ? 15.2 : 16.6) : (recRows >= 3 ? 17.5 : 19.5);
    let customBodyH = 0;
    let noteFontPt = isCohabCompact ? 8.9 : 9.6;
    let noteLeadPt = isCohabCompact ? 12.4 : 14.2;
    let topicGrid;

    if (sharedGrid) {
      const actualUsedRows = tCnt > 0 ? Math.ceil(tCnt / sharedGrid.cols) : 0;
      topicGrid = { ...sharedGrid, rows: actualUsedRows };

      const usedByTopicsAndRec =
        (tCnt > 0 ? (secHeadH + actualUsedRows * topicGrid.rowH) : 0) +
        (records.length > 0 ? (secHeadH + recRows * recRowH) : 0) +
        Math.max(0, activeBlocksCount - 1) * effBlockGap;
      const maxCustomSecH = isFixedPage
        ? Math.max(secHeadH + 32, frame.fullInnerH - usedByTopicsAndRec)
        : Infinity;
      const trailM = measureHighlightTrailingLayout(payload, frame, maxCustomSecH, isCohabCompact);
      recCols = trailM.recCols;
      recRows = trailM.recRows;
      recRowH = trailM.recRowH;
      customBodyH = trailM.customBodyH;
      noteFontPt = trailM.noteFontPt;
      noteLeadPt = trailM.noteLeadPt;
    } else if (!isFixedPage) {
      topicGrid = resolveHighlightTopicGridLayout(tCnt, contentW, 9999, false, false);
      const trailM = measureHighlightTrailingLayout(payload, frame, Infinity, false);
      recCols = trailM.recCols;
      recRows = trailM.recRows;
      recRowH = trailM.recRowH;
      customBodyH = trailM.customBodyH;
      noteFontPt = trailM.noteFontPt;
      noteLeadPt = trailM.noteLeadPt;
    } else {
      // 「1枚に収める」固定ページモード
      let remH = frame.fullInnerH - Math.max(0, activeBlocksCount - 1) * effBlockGap;
      if (records.length > 0) {
        remH -= (secHeadH + recRows * recRowH);
      }

      if (tCnt > 0 && hasCustomSec) {
        const preGrid = resolveHighlightTopicGridLayout(tCnt, contentW, remH * 0.68 - secHeadH, false, false);
        const topicNatural = secHeadH + preGrid.rows * preGrid.rowH;
        const trailProbe = measureHighlightTrailingLayout(
          { recordCards: [], customText: payload.customText, customImages: customImgs },
          frame,
          Infinity,
          true
        );
        const customNatural = Math.max(secHeadH + 48, trailProbe.customBlockH);

        const minCustomBudget = secHeadH + 38;
        const weightTopic = Math.max(90, topicNatural);
        const weightCustom = Math.max(64, customNatural);
        let topicBudget = Math.min(topicNatural + 12, remH * (weightTopic / (weightTopic + weightCustom)));
        topicBudget = Math.min(remH - minCustomBudget, Math.max(secHeadH + 42, topicBudget));

        topicGrid = resolveHighlightTopicGridLayout(tCnt, contentW, Math.max(36, topicBudget - secHeadH), true, false);
        const actualTopicUsed = secHeadH + topicGrid.rows * topicGrid.rowH;
        const customBudget = Math.max(minCustomBudget, remH - actualTopicUsed);
        customBodyH = Math.max(36, customBudget - secHeadH);
      } else if (tCnt > 0) {
        topicGrid = resolveHighlightTopicGridLayout(tCnt, contentW, Math.max(48, remH - secHeadH), true, onlyTopicsOnPage);
      } else if (hasCustomSec) {
        topicGrid = resolveHighlightTopicGridLayout(0, contentW, 9999, true, false);
        customBodyH = Math.max(70, remH - secHeadH);
      } else {
        topicGrid = resolveHighlightTopicGridLayout(0, contentW, 9999, true, false);
      }

      if (customBodyH > 0 && customBodyH < 100) {
        noteFontPt = 8.9;
        noteLeadPt = 12.4;
      }
    }

    const topicsBlockH = tCnt > 0 ? (secHeadH + topicGrid.rows * topicGrid.rowH) : 0;
    const recordsBlockH = records.length > 0 ? (secHeadH + recRows * recRowH) : 0;
    const customBlockH = hasCustomSec ? (secHeadH + customBodyH) : 0;

    let emptyBlockH = 0;
    if (tCnt === 0 && records.length === 0 && !hasCustomSec) {
      emptyBlockH = isFixedPage
        ? Math.max(120, fixedHeightPt - headerHPt - padTop - padBottom)
        : 150;
    }

    const sumBlocks =
      (topicsBlockH > 0 ? topicsBlockH : 0) +
      (recordsBlockH > 0 ? recordsBlockH : 0) +
      (customBlockH > 0 ? customBlockH : 0) +
      (emptyBlockH > 0 ? emptyBlockH : 0);
    const gapsTotal = Math.max(0, (activeBlocksCount + (emptyBlockH > 0 ? 1 : 0)) - 1) * effBlockGap;

    const naturalAutoH = Math.max(360, Math.ceil(headerHPt + padTop + sumBlocks + gapsTotal + padBottom));
    const heightPt = isFixedPage
      ? fixedHeightPt
      : ((sliceMeta && Number(sliceMeta.unifiedAutoHeightPt) > 0)
          ? Math.max(naturalAutoH, Number(sliceMeta.unifiedAutoHeightPt))
          : naturalAutoH);

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(widthPt * renderScale);
    canvas.height = Math.round(heightPt * renderScale);
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(renderScale, renderScale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, widthPt, heightPt);

    // 上部ヘッダーバー描画（KPI順バッジ）
    const pageSuffix = (sliceMeta && sliceMeta.totalPages > 1) ? ` (${sliceMeta.pageIndex + 1}/${sliceMeta.totalPages})` : '';
    const heading = `${year}年${month}月 ${getEffectiveHeadingText()} · 活動ハイライト${pageSuffix}`;
    const subLine = `${MONTH_EN_NAMES[month] || ''} ${year}  ·  配信 ${st.streamCount}回 (${st.durationJa}) / 歌枠 ${st.singingCount}回 / Event ${st.eventCount}回 / Full ${st.fullCount}本 / Short ${st.shortCount}本`;
    const makeHdrBadge = (catKey, customHex, text) => ({
      ...resolveCatThemeSpec(catKey, isDark, customHex),
      badgeText: text,
      label: text
    });
    const headerBadges = [
      st.streamCount > 0 ? makeHdrBadge('chat', '#6d28d9', `配信 ${st.streamCount}回`) : null,
      st.singingCount > 0 ? makeHdrBadge('singing', '', `歌枠 ${st.singingCount}回`) : null,
      st.eventCount > 0 ? makeHdrBadge('event', '', `Event ${st.eventCount}回`) : null,
      st.fullCount > 0 ? makeHdrBadge('full', '', `Full ${st.fullCount}本`) : null,
      st.shortCount > 0 ? makeHdrBadge('short', '', `Short ${st.shortCount}本`) : null,
      st.releaseCount > 0 ? makeHdrBadge('release', '', `Release ${st.releaseCount}作`) : null,
      (calExpHlOpts.youtubeVideos && st.youtubeCount > 0) ? makeHdrBadge('youtube', '', `Youtube ${st.youtubeCount}本`) : null
    ].filter(Boolean);
    drawExportHeaderBarPt(ctx, 0, widthPt, headerHPt, `${month}月`, heading, subLine, headerBadges, pal);

    let curY = headerHPt + padTop;

    // A) イベント・主要活動トピック（サムネ縦幅いっぱいの文字折り返し・上下均等パディング・備考共存時の余白自動調整）
    if (tCnt > 0) {
      const onlyEvents = topics.every(t => t.kind === 'event');
      const hasAnyEvent = topics.some(t => t.kind === 'event');
      const topicSecTitle = onlyEvents
        ? 'イベント・出演トピック'
        : (hasAnyEvent ? 'イベント・主要活動トピック' : '主要活動トピック');
      const countBadgeTxt = (sliceMeta && sliceMeta.totalTopicPages > 1 && sliceMeta.totalTopicsCount > tCnt)
        ? `${sliceMeta.rangeStart}–${sliceMeta.rangeEnd} / 全${sliceMeta.totalTopicsCount}件`
        : `${tCnt}件`;
      curY += drawHighlightSectionTitle(ctx, padX, curY, contentW, topicSecTitle, countBadgeTxt, pal, isDark);

      const {
        cols: topicCols, colGap, colW,
        rowH: topicRowH, rowPadY, imgW, imgH, innerGap,
        pillPt, pillH, datePt, titlePt, titleLead, subPt, subLead, hdrGap
      } = topicGrid;

      const safeTopicCols = Math.max(1, Number(topicCols) || 1);
      const actualUsedRows = Math.max(1, Math.ceil(tCnt / safeTopicCols));
      const usedTopicCols = Math.min(safeTopicCols, tCnt);
      const colPositions = [];
      for (let idx = 0; idx < tCnt; idx++) {
        colPositions.push({
          colIdx: idx % safeTopicCols,
          rowIdx: Math.floor(idx / safeTopicCols)
        });
      }

      const gridTopY = curY;
      const gridBottomY = gridTopY + actualUsedRows * topicRowH;

      if (usedTopicCols >= 2) {
        ctx.strokeStyle = pal.colDivider;
        ctx.lineWidth = 0.7;
        for (let cIdx = 1; cIdx < usedTopicCols; cIdx++) {
          const sharedRows = cIdx < tCnt ? (Math.floor((tCnt - 1 - cIdx) / safeTopicCols) + 1) : 0;
          if (sharedRows <= 0) continue;
          const divX = padX + cIdx * colW + (cIdx - 0.5) * colGap;
          ctx.beginPath();
          ctx.moveTo(divX, gridTopY);
          ctx.lineTo(divX, gridTopY + sharedRows * topicRowH);
          ctx.stroke();
        }
      }

      const titleFontSpec = `700 ${titlePt}px "Noto Sans JP", "Inter", sans-serif`;
      const metaFontSpec = `600 ${subPt}px "Noto Sans JP", "Inter", sans-serif`;
      const noteFontSpec = `500 ${subPt}px "Noto Sans JP", "Inter", sans-serif`;

      topics.forEach((card, idx) => {
        const pos = colPositions[idx] || { colIdx: idx % safeTopicCols, rowIdx: Math.floor(idx / safeTopicCols) };
        const colIdx = pos.colIdx;
        const rowIdx = pos.rowIdx;
        const colX = padX + colIdx * (colW + colGap);
        const rowY = gridTopY + rowIdx * topicRowH;

        const bSpec = card.isExcluded
          ? resolveCatThemeSpec('notice', isDark, '#64748b')
          : resolveCatThemeSpec(card.catKey || 'event', isDark, card.customHex || '');

        const loadedImg = card.imgSrc ? (_exportImageCache.get(card.imgSrc) || null) : null;
        const hasImgSlot = !!(card.imgSrc && imgW > 6 && imgH > 4);
        const tx = hasImgSlot ? (colX + imgW + innerGap) : colX;
        const availW = hasImgSlot ? Math.max(36, colX + colW - tx) : colW;

        // サムネ縦幅（imgH）または行内利用可能高さまで文字数を最大限表示
        const targetCardH = hasImgSlot ? imgH : Math.max(16, topicRowH - rowPadY * 2);
        const maxTextBodyH = Math.max(titleLead * 2, targetCardH - pillH - hdrGap);
        const { titleLines, metaLines, noteLines, drawnTextH } = buildTopicLinesForThumbBudget(
          ctx, card, availW, maxTextBodyH, titleFontSpec, titlePt, titleLead, metaFontSpec, subPt, subLead
        );

        // 行高に余裕がある場合もサムネ下だけに空白が偏らないよう上下余白を均等配分
        const actualContentH = Math.max(hasImgSlot ? imgH : 0, pillH + hdrGap + drawnTextH);
        const topY = rowY + Math.max(rowPadY, (topicRowH - actualContentH) / 2);

        if (hasImgSlot) {
          drawCanvasFittedImage(ctx, loadedImg, colX, topY, imgW, imgH, 1.8, fitMode, card.thumbPos, isDark, bSpec.accent);
        }

        let ty = topY;

        ctx.font = `700 ${pillPt}px "Inter", "Noto Sans JP", sans-serif`;
        const pillPadW = safeTopicCols >= 5 ? 6.5 : 8.0;
        const pillW = Math.min(availW * 0.56, Math.ceil(ctx.measureText(card.badgeText).width) + pillPadW);
        drawTintedCategoryPill(ctx, tx, ty, pillW, pillH, 1.8, { ...bSpec, badgeText: truncateCanvasText(ctx, card.badgeText, pillW - 3.2) }, pillPt);

        ctx.font = `600 ${datePt}px "Inter", "Noto Sans JP", sans-serif`;
        ctx.fillStyle = pal.textTime;
        ctx.textBaseline = 'middle';
        ctx.fillText(truncateCanvasText(ctx, card.dateText, Math.max(12, availW - pillW - 4.2)), tx + pillW + 4.2, ty + pillH / 2 + 0.2);

        ty += pillH + hdrGap;

        ctx.font = titleFontSpec;
        ctx.fillStyle = card.isExcluded ? pal.textMuted : pal.textMain;
        ctx.textBaseline = 'top';
        const strikeCol = hexToRgba(pal.textMuted, isDark ? 0.55 : 0.52);
        titleLines.forEach((ln, lIdx) => {
          const lineY = ty + lIdx * titleLead;
          ctx.fillText(ln, tx, lineY);
          if (card.isExcluded && ln) {
            drawExcludedStrikethrough(ctx, tx, lineY + titlePt * 0.54, ctx.measureText(ln).width, strikeCol);
          }
        });
        ty += titleLines.length * titleLead;

        if (metaLines.length > 0 || noteLines.length > 0) {
          ty += 0.5;
          if (metaLines.length > 0) {
            ctx.font = metaFontSpec;
            ctx.fillStyle = card.isExcluded ? pal.textMuted : (isDark ? '#c4b5fd' : '#5b21b6');
            metaLines.forEach((ln, lIdx) => {
              ctx.fillText(ln, tx, ty + lIdx * subLead);
            });
            ty += metaLines.length * subLead;
          }
          if (noteLines.length > 0) {
            ctx.font = noteFontSpec;
            ctx.fillStyle = pal.textMuted;
            noteLines.forEach((ln, lIdx) => {
              ctx.fillText(ln, tx, ty + lIdx * subLead);
            });
          }
        }

        ctx.strokeStyle = pal.rowLine;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(colX, rowY + topicRowH);
        ctx.lineTo(colX + colW, rowY + topicRowH);
        ctx.stroke();
      });

      curY = gridBottomY + effBlockGap;
    }

    // B) 備考（箱囲いを廃止し、縦横の細線で区分・左上から横方向順）
    if (records.length > 0) {
      curY += drawHighlightSectionTitle(ctx, padX, curY, contentW, '備考', `${records.length}件`, pal, isDark);
      const rColGap = 14;
      const maxShowRec = recRows * recCols;
      const visibleRecs = records.slice(0, maxShowRec);
      const effRecCols = visibleRecs.length <= 1 ? 1 : Math.min(recCols, visibleRecs.length);
      const effRecRows = Math.max(1, Math.ceil(visibleRecs.length / effRecCols));
      const rColW = (contentW - rColGap * (effRecCols - 1)) / effRecCols;
      const recTopY = curY;
      const recBottomY = recTopY + effRecRows * recRowH;

      if (effRecCols >= 2) {
        ctx.strokeStyle = pal.colDivider;
        ctx.lineWidth = 0.7;
        for (let cIdx = 1; cIdx < effRecCols; cIdx++) {
          const sharedRows = cIdx < visibleRecs.length ? (Math.floor((visibleRecs.length - 1 - cIdx) / effRecCols) + 1) : 0;
          if (sharedRows <= 0) continue;
          const divX = padX + cIdx * rColW + (cIdx - 0.5) * rColGap;
          ctx.beginPath();
          ctx.moveTo(divX, recTopY);
          ctx.lineTo(divX, recTopY + sharedRows * recRowH);
          ctx.stroke();
        }
      }

      visibleRecs.forEach((rec, idx) => {
        const cIdx = idx % effRecCols;
        const rIdx = Math.floor(idx / effRecCols);
        const rx = padX + cIdx * (rColW + rColGap);
        const ry = recTopY + rIdx * recRowH;

        const midY = ry + recRowH / 2;
        let curX = rx + 1;

        ctx.font = '600 8.2px "Inter", monospace';
        ctx.fillStyle = pal.textTime;
        ctx.textBaseline = 'middle';
        ctx.fillText(rec.dateText, curX, midY + 0.2);
        curX += Math.ceil(ctx.measureText(rec.dateText).width) + 7;

        const availTxtW = Math.max(20, rx + rColW - 2 - curX);
        ctx.font = '600 8.8px "Noto Sans JP", "Inter", sans-serif';
        ctx.fillStyle = rec.isExcluded ? pal.textMuted : pal.textMain;

        if (rec.noteText) {
          const titleW = ctx.measureText(rec.title).width;
          if (titleW + 24 < availTxtW) {
            ctx.fillText(rec.title, curX, midY + 0.2);
            ctx.font = '500 8.2px "Noto Sans JP", "Inter", sans-serif';
            ctx.fillStyle = pal.textMuted;
            ctx.fillText(truncateCanvasText(ctx, `—  ${rec.noteText}`, availTxtW - titleW - 6), curX + titleW + 6, midY + 0.2);
          } else {
            ctx.fillText(truncateCanvasText(ctx, `${rec.title}  —  ${rec.noteText}`, availTxtW), curX, midY + 0.2);
          }
        } else {
          ctx.fillText(truncateCanvasText(ctx, rec.title, availTxtW), curX, midY + 0.2);
        }

        ctx.strokeStyle = pal.rowLine;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(rx, ry + recRowH);
        ctx.lineTo(rx + rColW, ry + recRowH);
        ctx.stroke();
      });

      curY = recBottomY + effBlockGap;
    }

    // C) その他文章 ＆ 追加画像セクション（箱囲いを廃止し、上詰め＆縦線区切りで配置）
    if (hasCustomSec) {
      curY += drawHighlightSectionTitle(
        ctx,
        padX,
        curY,
        contentW,
        payload.customHeading,
        hasCustomImgs ? `写真・画像 ${customImgs.length}枚` : '',
        pal,
        isDark
      );

      const drawNoteLinesFlat = (bx, by, bw, bh) => {
        const inPadX = 2.0;
        const inPadY = 5.5;
        const maxLines = Math.max(1, Math.floor((bh - inPadY - 2) / noteLeadPt));
        ctx.font = `500 ${noteFontPt}px "Noto Sans JP", "Inter", sans-serif`;
        const pLines = wrapMultilineParagraphs(ctx, payload.customText, bw - inPadX * 2, maxLines);

        let ly = by + inPadY;
        pLines.forEach(ln => {
          if (ln.kind === 'spacer') {
            ly += noteLeadPt * 0.52;
            return;
          }
          if (ly + noteFontPt > by + bh - 1) return;
          ctx.textBaseline = 'top';
          if (ln.kind === 'heading') {
            ctx.font = `700 ${noteFontPt}px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = isDark ? '#d8b4fe' : '#5b21b6';
            ctx.fillText(ln.text, bx + inPadX, ly);
          } else {
            if (ln.kind === 'bullet') {
              ctx.fillStyle = pal.headerBrandBar;
              ctx.beginPath();
              ctx.arc(bx + inPadX + 3.5, ly + noteFontPt * 0.55, 1.8, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.font = `500 ${noteFontPt}px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = pal.textMain;
            ctx.fillText(ln.text, bx + inPadX + (ln.indentPt || 0), ly);
          }
          ly += noteLeadPt;
        });
      };

      const drawCustomGalleryFlat = (gx, gy, gw, gh) => {
        const n = customImgs.length;
        const topPad = 5.0;
        const effH = Math.max(24, gh - topPad);
        const gCols = n === 1 ? 1 : (n === 2 ? (gw >= effH * 1.35 ? 2 : 1) : (n <= 4 ? 2 : 3));
        const gRows = Math.ceil(n / gCols);
        const gGapX = 10;
        const gGapY = 6;
        const cellW = (gw - gGapX * (gCols - 1)) / gCols;
        const cellH = (effH - gGapY * (gRows - 1)) / gRows;

        if (gCols >= 2) {
          const usedGCols = Math.min(gCols, n);
          ctx.strokeStyle = pal.colDivider;
          ctx.lineWidth = 0.7;
          for (let cIdx = 1; cIdx < usedGCols; cIdx++) {
            const sharedRows = cIdx < n ? (Math.floor((n - 1 - cIdx) / gCols) + 1) : 0;
            if (sharedRows <= 0) continue;
            const divH = sharedRows * cellH + Math.max(0, sharedRows - 1) * gGapY;
            const divX = gx + cIdx * cellW + (cIdx - 0.5) * gGapX;
            ctx.beginPath();
            ctx.moveTo(divX, gy + topPad);
            ctx.lineTo(divX, gy + topPad + divH);
            ctx.stroke();
          }
        }

        customImgs.forEach((imObj, idx) => {
          const cIdx = idx % gCols;
          const rIdx = Math.floor(idx / gCols);
          const ix = gx + cIdx * (cellW + gGapX);
          const iy = gy + topPad + rIdx * (cellH + gGapY);
          const cap = String(imObj.caption || '').trim();
          const capH = cap ? 13.5 : 0;

          const loaded = _exportImageCache.get(imObj.src) || null;
          drawCanvasFittedImage(
            ctx,
            loaded,
            ix,
            iy,
            cellW,
            Math.max(16, cellH - capH),
            1.8,
            fitMode,
            '50% 50%',
            isDark,
            pal.headerBrandBar
          );

          if (cap && capH > 0) {
            ctx.font = '600 7.9px "Noto Sans JP", "Inter", sans-serif';
            ctx.fillStyle = pal.textMain;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(truncateCanvasText(ctx, cap, cellW - 4), ix + cellW / 2, iy + cellH - capH / 2 + 0.5);
            ctx.textAlign = 'left';
          }
        });
      };

      if (hasCustomText && hasCustomImgs) {
        const splitGap = 16;
        const leftW = Math.round(contentW * 0.54);
        const rightW = contentW - leftW - splitGap;
        drawNoteLinesFlat(padX, curY, leftW, customBodyH);

        const divX = padX + leftW + splitGap / 2;
        ctx.strokeStyle = pal.colDivider;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(divX, curY);
        ctx.lineTo(divX, curY + customBodyH);
        ctx.stroke();

        drawCustomGalleryFlat(padX + leftW + splitGap, curY, rightW, customBodyH);
      } else if (hasCustomText) {
        drawNoteLinesFlat(padX, curY, contentW, customBodyH);
      } else if (hasCustomImgs) {
        drawCustomGalleryFlat(padX, curY, contentW, customBodyH);
      }

      curY += customBodyH;
    }

    // D) イベントも備考も自由文章も空の月向けの案内（箱囲いなし）
    if (emptyBlockH > 0) {
      ctx.strokeStyle = pal.rowLine;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(padX, curY);
      ctx.lineTo(padX + contentW, curY);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 11px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(`${year}年${month}月のイベント・備考はまだ登録されていません`, padX + contentW / 2, curY + emptyBlockH / 2 - 9);
      ctx.font = '500 9.0px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.fillText('上部の「活動ハイライト設定」から注目配信の選択やその他文章・追加画像（Ctrl+V 貼付）を設定できます', padX + contentW / 2, curY + emptyBlockH / 2 + 10);
      ctx.textAlign = 'left';
    }

    ctx.restore();
    return canvas;
  }

  function estimateHighlightPagesForMonth(year, month) {
    const fullPayload = collectMonthHighlightPayload(year, month);
    const sizeMode = (shared.getState && shared.getState().calExpPreviewSize) || 'auto';
    return planHighlightPageSlices(fullPayload, sizeMode).length;
  }

  function buildHighlightSchedulePages(year, month, isDark, sizeMode, renderScale) {
    const st = computeMonthOfficialReportStats(year, month);
    const fullPayload = collectMonthHighlightPayload(year, month);
    const slices = planHighlightPageSlices(fullPayload, sizeMode);
    const totalPages = slices.length;
    return slices.map((sl, idx) =>
      renderHighlightScheduleSliceCanvas(year, month, isDark, sizeMode, renderScale, st, sl.payload, {
        pageIndex: idx,
        totalPages,
        rangeStart: sl.rangeStart,
        rangeEnd: sl.rangeEnd,
        totalTopicsCount: sl.totalTopicsCount,
        totalTopicPages: sl.totalTopicPages,
        sharedTopicGrid: sl.sharedTopicGrid,
        cohabCompactTrailing: !!sl.cohabCompactTrailing,
        unifiedAutoHeightPt: sl.unifiedAutoHeightPt
      })
    );
  }

  function buildHighlightSchedulePage(year, month, isDark, sizeMode, renderScale) {
    const pages = buildHighlightSchedulePages(year, month, isDark, sizeMode, renderScale);
    return pages[0];
  }

  function matchesStreamPickerCategory(s, catKey) {
    if (!s || catKey === 'all') return true;
    const tags = Array.isArray(s.tags) ? s.tags : [];
    const baseCat = typeof resolveCalStreamBaseCatKey === 'function'
      ? resolveCalStreamBaseCatKey(tags, s)
      : '';
    const hasCollab = !!(s.collab && String(s.collab).trim());
    if (catKey === 'singing') {
      return baseCat === 'singing' || tags.some(t => /歌枠|カラオケ|弾き語り/i.test(t));
    }
    if (catKey === 'game') {
      return baseCat === 'game' || tags.some(t => /ゲーム/i.test(t));
    }
    if (catKey === 'project') {
      return baseCat === 'project' || hasCollab || tags.some(t => /企画|コラボ|記念|誕生日|凸待ち|カメラ/i.test(t));
    }
    if (catKey === 'chat') {
      if (baseCat) return baseCat === 'chat' && !hasCollab;
      return !hasCollab && !tags.some(t => /歌枠|カラオケ|弾き語り|ゲーム|企画|コラボ|記念|誕生日|凸待ち|カメラ/i.test(t));
    }
    return true;
  }

  function renderCalExpHlStreamPickerUI(year, month, entry) {
    const cands = getMonthCandidateStreamsForHighlight(year, month);
    const selectedStreams = cands.filter(s => isStreamSelectedForHighlight(s, entry));
    const hasCustomStreamDiff =
      (Array.isArray(entry.addedStreamKeys) && entry.addedStreamKeys.length > 0) ||
      (Array.isArray(entry.removedStreamKeys) && entry.removedStreamKeys.length > 0);

    const pickBtn = el('calExpHlStreamPickBtn');
    if (pickBtn) {
      const mark = hasCustomStreamDiff ? '*' : '';
      pickBtn.textContent = `${selectedStreams.length}枠${mark}${calExpHlStreamPickerOpen ? '▲' : '▾'}`;
      pickBtn.className = calExpHlStreamPickerOpen ? 'hl-opt-subbtn-open' : 'hl-opt-subbtn';
    }

    const panel = el('calExpHlStreamPickerPanel');
    if (!panel) return;
    panel.classList.toggle('hidden', !calExpHlStreamPickerOpen);
    if (!calExpHlStreamPickerOpen) return;

    const pTitle = el('calExpHlStreamPickerTitle');
    if (pTitle) {
      pTitle.textContent = `${month}月配信 (${selectedStreams.length}/${cands.length})`;
    }
    const btnAll = el('calExpHlStFilterBtn-all');
    const btnSel = el('calExpHlStFilterBtn-selected');
    if (btnAll) {
      btnAll.textContent = `すべて(${cands.length})`;
      btnAll.className = calExpHlStreamPickerFilter === 'all' ? 'seg-sm-on' : 'seg-sm-off';
    }
    if (btnSel) {
      btnSel.textContent = `選択(${selectedStreams.length})`;
      btnSel.className = calExpHlStreamPickerFilter === 'selected' ? 'seg-sm-on' : 'seg-sm-off';
    }

    const catDefs = [
      { key: 'all',     label: '全種別' },
      { key: 'project', label: '企画・コラボ' },
      { key: 'game',    label: 'ゲーム' },
      { key: 'singing', label: '歌枠' },
      { key: 'chat',    label: '雑談' }
    ];
    catDefs.forEach(cd => {
      const b = el(`calExpHlStCatBtn-${cd.key}`);
      if (!b) return;
      const cnt = cd.key === 'all' ? cands.length : cands.filter(s => matchesStreamPickerCategory(s, cd.key)).length;
      b.textContent = cd.key === 'all' ? `${cd.label}` : `${cd.label} (${cnt})`;
      b.className = calExpHlStreamCatFilter === cd.key ? 'seg-sm-on' : 'seg-sm-off';
    });

    const thumbCnt = cands.filter(s => !!resolveStreamEffectiveThumb(s)).length;
    const thumbChk = el('calExpHlStThumbOnlyChk');
    const thumbLbl = el('calExpHlStThumbOnlyLabel');
    if (thumbChk) thumbChk.checked = !!calExpHlStreamThumbOnly;
    if (thumbLbl) thumbLbl.textContent = `サムネあり(${thumbCnt})`;

    window.renderCalExpHlStreamPickerList();
  }

  window.renderCalExpHlStreamPickerList = function () {
    const listEl = el('calExpHlStreamPickerList');
    if (!listEl) return;
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    const cands = getMonthCandidateStreamsForHighlight(shared.getState().calExpYear, editM);
    const q = String(el('calExpHlStreamSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();

    const filtered = cands.filter(s => {
      const sel = isStreamSelectedForHighlight(s, entry);
      if (calExpHlStreamPickerFilter === 'selected' && !sel) return false;
      if (calExpHlStreamCatFilter !== 'all' && !matchesStreamPickerCategory(s, calExpHlStreamCatFilter)) return false;
      if (calExpHlStreamThumbOnly && !resolveStreamEffectiveThumb(s)) return false;
      if (q) {
        const hay = `${s.dateStr || ''} ${(s.tags || []).join(' ')} ${s.title || ''} ${s.collab || ''}`.normalize('NFKC').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      listEl.innerHTML = `<div class="col-span-full py-4 text-center text-[11px] text-slate-400">${cands.length ? '絞り込み条件に一致する配信枠がありません' : 'この月の配信データがありません'}</div>`;
      return;
    }

    const mmStr = String(editM).padStart(2, '0');
    listEl.innerHTML = filtered.map(s => {
      const sel = isStreamSelectedForHighlight(s, entry);
      const isDef = isDefaultNotableStream(s);
      const ddStr = String(s.day || 1).padStart(2, '0');
      const tm = extractItemTimeHHMM(s);
      const tags = Array.isArray(s.tags) && s.tags.length ? s.tags : ['雑談'];
      const mainTag = tags[0] || '配信';
      const tagCol = typeof getStreamCatColor === 'function' ? getStreamCatColor(mainTag) : '#46a382';
      const hasThumb = !!resolveStreamEffectiveThumb(s);
      const cleanT = typeof cleanSingleLineField === 'function' ? cleanSingleLineField(s.title || '(無題)') : String(s.title || '(無題)').trim();
      const uidAttr = typeof escapeJsAttr === 'function' ? escapeJsAttr(s._uid) : String(s._uid || '');

      return `<label class="hl-st-pick-row ${sel ? 'is-selected bg-purple-50/90 border-purple-300 text-slate-900' : 'bg-white border-slate-200/80 text-slate-600 hover:bg-purple-50/40'} flex items-center gap-1.5 px-2 py-1 rounded border cursor-pointer select-none min-w-0">
        <input type="checkbox" ${sel ? 'checked' : ''} onchange="toggleCalExpHlStreamItem('${uidAttr}')" class="rounded border-purple-300 text-purple-600 w-3.5 h-3.5 cursor-pointer shrink-0" />
        <span class="font-mono text-[10px] text-slate-400 shrink-0">${mmStr}/${ddStr}${tm ? ` ${tm}` : ''}</span>
        <span class="px-1.5 py-0.2 rounded-[2px] text-[9.5px] font-bold text-white shrink-0" style="background-color:${tagCol};">${escapeHtml(mainTag)}</span>
        <span class="text-[11px] font-semibold truncate flex-1 min-w-0" title="${escapeHtml(cleanT)}">${escapeHtml(cleanT)}</span>
        ${hasThumb ? '<span class="text-[9.5px] text-purple-600 font-bold shrink-0" title="サムネイル画像あり">🖼</span>' : ''}
        ${isDef ? '<span class="px-1 py-0.2 rounded bg-amber-50 border border-amber-200 text-[9px] font-bold text-amber-700 shrink-0" title="デフォルト抽出対象">自動</span>' : ''}
      </label>`;
    }).join('');
  };

  function matchesYoutubePickerKind(v, kindFilter) {
    if (!v || kindFilter === 'all') return true;
    const normK = typeof normalizeYoutubeVideoKind === 'function'
      ? normalizeYoutubeVideoKind(v.kind, v.url, v.title, v.category)
      : String(v.kind || v.category || '動画').trim();
    if (kindFilter === 'short') return normK === 'Short' || /short/i.test(String(v.category || ''));
    if (kindFilter === 'stream') return normK === '配信' || /配信|live/i.test(String(v.category || ''));
    if (kindFilter === 'video') return normK !== 'Short' && normK !== '配信';
    return true;
  }

  function renderCalExpHlYoutubePickerUI(year, month, entry) {
    const cands = getMonthCandidateYoutubeForHighlight(year, month);
    const selectedVids = cands.filter(v => isYoutubeSelectedForHighlight(v, entry));
    const hiddenChs = Array.isArray(calExpHlOpts.hiddenYoutubeChannels) ? calExpHlOpts.hiddenYoutubeChannels : [];
    const hasCustomYtDiff =
      hiddenChs.length > 0 ||
      (Array.isArray(entry.addedYoutubeKeys) && entry.addedYoutubeKeys.length > 0) ||
      (Array.isArray(entry.removedYoutubeKeys) && entry.removedYoutubeKeys.length > 0);

    const pickBtn = el('calExpHlYoutubePickBtn');
    if (pickBtn) {
      const mark = hasCustomYtDiff ? '*' : '';
      pickBtn.textContent = `${selectedVids.length}本${mark}${calExpHlYoutubePickerOpen ? '▲' : '▾'}`;
      pickBtn.className = calExpHlYoutubePickerOpen ? 'hl-opt-subbtn-open' : 'hl-opt-subbtn';
    }

    const panel = el('calExpHlYoutubePickerPanel');
    if (!panel) return;
    panel.classList.toggle('hidden', !calExpHlYoutubePickerOpen);
    if (!calExpHlYoutubePickerOpen) return;

    const pTitle = el('calExpHlYoutubePickerTitle');
    if (pTitle) {
      pTitle.textContent = `${month}月Youtube (${selectedVids.length}/${cands.length})`;
    }

    const btnAll = el('calExpHlYtFilterBtn-all');
    const btnSel = el('calExpHlYtFilterBtn-selected');
    if (btnAll) {
      btnAll.textContent = `すべて(${cands.length})`;
      btnAll.className = calExpHlYoutubePickerFilter === 'all' ? 'seg-sm-on' : 'seg-sm-off';
    }
    if (btnSel) {
      btnSel.textContent = `選択(${selectedVids.length})`;
      btnSel.className = calExpHlYoutubePickerFilter === 'selected' ? 'seg-sm-on' : 'seg-sm-off';
    }

    const kindDefs = [
      { key: 'all',    label: '全種別' },
      { key: 'video',  label: '動画' },
      { key: 'short',  label: 'Short' },
      { key: 'stream', label: '配信' }
    ];
    kindDefs.forEach(kd => {
      const b = el(`calExpHlYtKindBtn-${kd.key}`);
      if (!b) return;
      const cnt = kd.key === 'all' ? cands.length : cands.filter(v => matchesYoutubePickerKind(v, kd.key)).length;
      b.textContent = kd.key === 'all' ? kd.label : `${kd.label} (${cnt})`;
      b.className = calExpHlYoutubeKindFilter === kd.key ? 'seg-sm-on' : 'seg-sm-off';
    });

    // チャンネル一括絞り込みピル（全月共通）
    const chWrap = el('calExpHlYoutubeChannelPills');
    if (chWrap) {
      const allChs = getAllKnownYoutubeChannelsForHighlight();
      const monthChCounts = {};
      cands.forEach(v => {
        const c = resolveYoutubeChannelLabel(v);
        monthChCounts[c] = (monthChCounts[c] || 0) + 1;
      });
      const pills = allChs.map(ch => {
        const isOn = !hiddenChs.includes(ch);
        const cnt = monthChCounts[ch] || 0;
        const safeCh = typeof escapeJsAttr === 'function' ? escapeJsAttr(ch) : ch.replace(/'/g, "\\'");
        return `<button type="button" onclick="toggleCalExpHlYoutubeChannel('${safeCh}')" class="${isOn ? 'hl-opt-pill-on' : 'hl-opt-pill-off'}">${isOn ? '☑' : '☐'}<span>${escapeHtml(ch)}${cnt > 0 ? ` (${cnt})` : ''}</span></button>`;
      });
      if (hiddenChs.length > 0) {
        pills.push(`<button type="button" onclick="selectAllCalExpHlYoutubeChannels()" class="px-1.5 py-0.5 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-[10px] font-bold text-purple-800 cursor-pointer">全CH表示</button>`);
      }
      chWrap.innerHTML = pills.join('');
    }

    window.renderCalExpHlYoutubePickerList();
  }

  window.renderCalExpHlYoutubePickerList = function () {
    const listEl = el('calExpHlYoutubePickerList');
    if (!listEl) return;
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    const cands = getMonthCandidateYoutubeForHighlight(shared.getState().calExpYear, editM);
    const q = String(el('calExpHlYoutubeSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();

    const filtered = cands.filter(v => {
      const sel = isYoutubeSelectedForHighlight(v, entry);
      if (calExpHlYoutubePickerFilter === 'selected' && !sel) return false;
      if (calExpHlYoutubeKindFilter !== 'all' && !matchesYoutubePickerKind(v, calExpHlYoutubeKindFilter)) return false;
      if (q) {
        const ch = resolveYoutubeChannelLabel(v);
        const hay = `${v.dateStr || ''} ${ch} ${v.category || ''} ${v.kind || ''} ${v.title || ''} ${v.collab || ''}`.normalize('NFKC').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      listEl.innerHTML = `<div class="col-span-full py-4 text-center text-[11px] text-slate-400">${cands.length ? '絞り込み条件に一致するYoutube動画がありません' : 'この月のYoutube動画データがありません'}</div>`;
      return;
    }

    const mmStr = String(editM).padStart(2, '0');
    listEl.innerHTML = filtered.map(v => {
      const sel = isYoutubeSelectedForHighlight(v, entry);
      const ddStr = String(v.day || 1).padStart(2, '0');
      const tm = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(v) : '';
      const ch = resolveYoutubeChannelLabel(v);
      const chCol = typeof getYoutubeChannelColor === 'function' ? getYoutubeChannelColor(ch) : '#475569';
      const dispKind = typeof getYoutubeDisplayBadgeLabel === 'function'
        ? getYoutubeDisplayBadgeLabel(v)
        : String(v.category || v.kind || '動画').trim();
      const cleanT = typeof cleanSingleLineField === 'function' ? cleanSingleLineField(v.title || '(無題)') : String(v.title || '(無題)').trim();
      const uidAttr = typeof escapeJsAttr === 'function' ? escapeJsAttr(v._uid) : String(v._uid || '');

      return `<label class="hl-st-pick-row ${sel ? 'is-selected bg-purple-50/90 border-purple-300 text-slate-900' : 'bg-white border-slate-200/80 text-slate-600 hover:bg-purple-50/40'} flex items-center gap-1.5 px-2 py-1 rounded border cursor-pointer select-none min-w-0">
        <input type="checkbox" ${sel ? 'checked' : ''} onchange="toggleCalExpHlYoutubeItem('${uidAttr}')" class="rounded border-purple-300 text-purple-600 w-3.5 h-3.5 cursor-pointer shrink-0" />
        <span class="font-mono text-[10px] text-slate-400 shrink-0">${mmStr}/${ddStr}${tm ? ` ${tm}` : ''}</span>
        <span class="px-1.5 py-0.2 rounded-[2px] text-[9.5px] font-bold text-white shrink-0" style="background-color:${chCol};">${escapeHtml(ch)}</span>
        <span class="text-[11px] font-semibold truncate flex-1 min-w-0" title="${escapeHtml(cleanT)}">${escapeHtml(cleanT)}</span>
        ${dispKind && dispKind !== '動画' ? `<span class="px-1 py-0.2 rounded bg-slate-100 text-[9px] font-bold text-slate-600 shrink-0">${escapeHtml(dispKind)}</span>` : ''}
        ${v.isExcluded ? '<span class="px-1 py-0.2 rounded bg-rose-50 border border-rose-200 text-[9px] font-bold text-rose-600 shrink-0">除外済</span>' : ''}
      </label>`;
    }).join('');
  };

  function syncPhraseTemplateBarUI() {
    const bar = el('calExpPhraseTemplateBar');
    if (!bar) return;
    bar.classList.toggle('hidden', !isPhraseTemplateBarOpen);

    const toggleImgBtn = el('calExpPhraseTplToggleBtn');
    if (toggleImgBtn) {
      toggleImgBtn.className = isPhraseTemplateBarOpen
        ? 'px-1.5 py-1.5 border-l border-purple-300 bg-purple-700 text-white text-[11px] font-bold cursor-pointer'
        : 'px-1.5 py-1.5 border-l border-purple-200/80 hover:bg-purple-100 text-purple-700 text-[11px] font-bold cursor-pointer';
    }
    const toggleTxtBtn = el('calExpTextPhraseEditBtn');
    if (toggleTxtBtn && !toggleTxtBtn.classList.contains('hidden')) {
      toggleTxtBtn.textContent = isPhraseTemplateBarOpen ? '✎ 定型文フォーマットを閉じる ▲' : '✎ 定型文フォーマット編集';
    }

    if (!isPhraseTemplateBarOpen) return;
    const inp = el('calExpPhraseTemplateInput');
    if (inp && document.activeElement !== inp) {
      inp.value = fixedPhraseTemplate;
    }
    const prevEl = el('calExpPhraseLivePreview');
    if (prevEl) {
      const months = getSortedSelectedMonths();
      const sampleM = months[0] || shared.getState().calExpMonth || 1;
      prevEl.textContent = buildMonthlyFixedPhraseText(shared.getState().calExpYear, sampleM);
    }
  }

  function syncHighlightEditorPanelUI() {
    const bar = el('calExpHighlightEditorBar');
    if (!bar) return;
    const showBar = shared.getState().calExpMode === 'image' && shared.getState().selectedCalExpTypes.has('highlight');
    bar.classList.toggle('hidden', !showBar);
    if (!showBar) return;

    const months = getSortedSelectedMonths();
    const editM = getActiveHlEditMonth();

    const badge = el('calExpHlEditMonthBadge');
    const sel = el('calExpHlEditMonthSelect');
    if (months.length <= 1) {
      if (badge) {
        badge.textContent = `${shared.getState().calExpYear}/${String(editM).padStart(2, '0')}`;
        badge.classList.remove('hidden');
      }
      if (sel) sel.classList.add('hidden');
    } else {
      if (badge) badge.classList.add('hidden');
      if (sel) {
        sel.classList.remove('hidden');
        sel.innerHTML = months.map(m => {
          const ent = getMonthHighlightEntry(shared.getState().calExpYear, m);
          const hasCustom = !!(
            String(ent.text || '').trim() ||
            (ent.images && ent.images.length) ||
            (ent.addedStreamKeys && ent.addedStreamKeys.length) ||
            (ent.removedStreamKeys && ent.removedStreamKeys.length) ||
            (ent.addedYoutubeKeys && ent.addedYoutubeKeys.length) ||
            (ent.removedYoutubeKeys && ent.removedYoutubeKeys.length)
          );
          return `<option value="${m}">${m}月編集${hasCustom ? '★' : ''}</option>`;
        }).join('');
        sel.value = String(editM);
      }
    }

    const optIds = [
      ['streams', 'calExpHlOptStreams', ' rounded-r-none border-r-0'],
      ['events', 'calExpHlOptEvents', ''],
      ['fullVideos', 'calExpHlOptFullVideos', ''],
      ['shortVideos', 'calExpHlOptShortVideos', ''],
      ['releases', 'calExpHlOptReleases', ''],
      ['youtubeVideos', 'calExpHlOptYoutubeVideos', ' rounded-r-none border-r-0'],
      ['records', 'calExpHlOptRecords', '']
    ];
    optIds.forEach(([key, chkId, extraCls]) => {
      const on = !!calExpHlOpts[key];
      const chk = el(chkId);
      if (chk) chk.checked = on;
      const pill = el(`calExpHlPill-${key}`);
      if (pill) pill.className = `${on ? 'hl-opt-pill-on' : 'hl-opt-pill-off'}${extraCls}`;
      const mk = el(`calExpHlMark-${key}`);
      if (mk) mk.textContent = on ? '☑' : '☐';
    });

    ['single', 'split'].forEach(k => {
      const b = el(`calExpHlPageModeBtn-${k}`);
      if (b) b.className = calExpHlOpts.pageMode === k ? 'seg-sm-on' : 'seg-sm-off';
    });
    const limSel = el('calExpHlSplitLimitSelect');
    if (limSel) {
      limSel.classList.toggle('hidden', calExpHlOpts.pageMode !== 'split');
      calExpHlOpts.splitLimit = normalizeSplitLimitPreset(calExpHlOpts.splitLimit);
      limSel.value = String(calExpHlOpts.splitLimit);
    }

    ['smart', 'cover'].forEach(k => {
      const b = el(`calExpHlFitBtn-${k}`);
      if (b) b.className = calExpHlOpts.imgFit === k ? 'seg-sm-on' : 'seg-sm-off';
    });

    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    renderCalExpHlStreamPickerUI(shared.getState().calExpYear, editM, entry);
    renderCalExpHlYoutubePickerUI(shared.getState().calExpYear, editM, entry);

    const bodyEl = el('calExpHighlightEditorBody');
    const colBtn = el('calExpHlCollapseBtn');
    const hasMonthNoteOrImg = !!(String(entry.text || '').trim() || (Array.isArray(entry.images) && entry.images.length > 0));
    if (bodyEl) bodyEl.classList.toggle('hidden', !!calExpHlOpts.collapsed);
    if (colBtn) {
      colBtn.textContent = calExpHlOpts.collapsed
        ? `文章・画像${hasMonthNoteOrImg ? '★' : ''} ▼`
        : `文章・画像 ▲`;
      colBtn.className = (!calExpHlOpts.collapsed || hasMonthNoteOrImg)
        ? 'px-2 py-0.5 rounded-[3px] border border-purple-400 bg-purple-100/80 hover:bg-purple-100 text-[10.5px] font-bold text-purple-900 cursor-pointer whitespace-nowrap'
        : 'px-2 py-0.5 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap';
    }

    const titleInp = el('calExpHlSecTitleInput');
    if (titleInp && document.activeElement !== titleInp) {
      titleInp.value = entry.heading || '';
    }
    const noteInp = el('calExpHlNoteInput');
    if (noteInp && document.activeElement !== noteInp) {
      noteInp.value = entry.text || '';
    }

    const imgs = Array.isArray(entry.images) ? entry.images : [];
    const cntBadge = el('calExpHlImgCountBadge');
    if (cntBadge) cntBadge.textContent = `${imgs.length} / ${HL_MAX_CUSTOM_IMAGES}枚`;

    const listWrap = el('calExpHlImgList');
    if (listWrap) {
      if (!imgs.length) {
        listWrap.innerHTML = '<div class="col-span-full py-2.5 px-2 rounded border border-dashed border-purple-200 text-center text-[10.5px] text-slate-400">フラスタ・グッズ・告知画像などを「＋画像を追加」または Ctrl+V で添付できます</div>';
      } else {
        listWrap.innerHTML = imgs.map((im, idx) => `
          <div class="flex items-center gap-1.5 p-1 rounded border border-purple-200/80 bg-white">
            <img src="${escapeHtml(im.src)}" alt="" class="w-9 h-9 rounded-[2px] object-cover bg-slate-100 shrink-0" />
            <input type="text" value="${escapeHtml(im.caption || '')}" oninput="onCalExpHlImgCaptionInput(${idx}, this.value)" placeholder="キャプション..." class="min-w-0 flex-1 px-1.5 py-0.5 rounded-[2px] border border-slate-200 text-[10.5px] focus:outline-none focus:border-purple-400" />
            <div class="flex flex-col items-center gap-0.5 shrink-0">
              ${imgs.length > 1 ? `<button type="button" onclick="moveCalExpHlImg(${idx}, -1)" class="text-[9px] leading-none text-slate-400 hover:text-purple-700 cursor-pointer" title="前へ">◀</button>` : ''}
              <button type="button" onclick="removeCalExpHlImg(${idx})" class="text-[11px] leading-none font-bold text-slate-400 hover:text-rose-600 cursor-pointer px-0.5" title="画像を削除">×</button>
            </div>
          </div>
        `).join('');
      }
    }
  }

  // -------------------------------------------------------------------------
  // 8) 活動ハイライト設定パネル操作 ＆ 画像圧縮・Ctrl+V クリップボード貼付ハンドラ
  // -------------------------------------------------------------------------
  function compressHighlightBlobToDataUrl(blob, maxDim = 1280) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        try { URL.revokeObjectURL(url); } catch (e) {}
        let w = img.naturalWidth || 1;
        let h = img.naturalHeight || 1;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        let dataUrl = cv.toDataURL('image/webp', 0.88);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = cv.toDataURL('image/jpeg', 0.90);
        }
        resolve(dataUrl);
      };
      img.onerror = (err) => {
        try { URL.revokeObjectURL(url); } catch (e) {}
        reject(err);
      };
      img.src = url;
    });
  }

  async function appendHighlightCustomImageBlobs(blobsList) {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    const remSlots = HL_MAX_CUSTOM_IMAGES - entry.images.length;
    if (remSlots <= 0) {
      if (typeof showToast === 'function') showToast(`追加画像は月ごとに最大${HL_MAX_CUSTOM_IMAGES}枚までです`);
      return;
    }
    const toProcess = Array.from(blobsList || []).filter(b => b && /^image\//i.test(b.type || '')).slice(0, remSlots);
    if (!toProcess.length) return;

    let added = 0;
    for (const blob of toProcess) {
      try {
        const dataUrl = await compressHighlightBlobToDataUrl(blob, 1280);
        await loadSafeExportImage(dataUrl);
        entry.images.push({ src: dataUrl, caption: '' });
        added += 1;
      } catch (e) {
        console.warn('Highlight image load failed:', e);
      }
    }
    if (added > 0) {
      persistMonthlyHighlightsStore();
      window.renderCalExportOutput();
      if (typeof showToast === 'function') showToast(`🖼 活動ハイライトに画像を${added}枚追加しました`);
    }
  }

  window.onCalExpHlEditMonthChange = function (val) {
    const m = Number(val);
    if (m >= 1 && m <= 12) {
      calExpHlEditingMonth = m;
      syncHighlightEditorPanelUI();
    }
  };

  window.toggleCalExpHlOpt = function (key, checked) {
    if (Object.prototype.hasOwnProperty.call(calExpHlOpts, key)) {
      calExpHlOpts[key] = !!checked;
      if (key === 'streams' && !checked) {
        calExpHlStreamPickerOpen = false;
      }
      if (key === 'youtubeVideos' && !checked) {
        calExpHlYoutubePickerOpen = false;
      }
      persistHighlightPrefsToShared();
      window.renderCalExportOutput();
    }
  };

  window.setCalExpHlPageMode = function (mode) {
    calExpHlOpts.pageMode = mode === 'split' ? 'split' : 'single';
    persistHighlightPrefsToShared();
    window.renderCalExportOutput();
  };

  window.setCalExpHlSplitLimit = function (val) {
    const n = Number(val);
    if (n === 15 || n === 24) {
      calExpHlOpts.splitLimit = n;
      persistHighlightPrefsToShared();
      window.renderCalExportOutput();
    }
  };

  window.toggleCalExpHlStreamPicker = function (forceState) {
    calExpHlStreamPickerOpen = typeof forceState === 'boolean' ? forceState : !calExpHlStreamPickerOpen;
    if (calExpHlStreamPickerOpen) {
      calExpHlYoutubePickerOpen = false;
    }
    if (calExpHlStreamPickerOpen && !calExpHlOpts.streams) {
      calExpHlOpts.streams = true;
      persistHighlightPrefsToShared();
      window.renderCalExportOutput();
      return;
    }
    syncHighlightEditorPanelUI();
  };

  window.toggleCalExpHlYoutubePicker = function (forceState) {
    calExpHlYoutubePickerOpen = typeof forceState === 'boolean' ? forceState : !calExpHlYoutubePickerOpen;
    if (calExpHlYoutubePickerOpen) {
      calExpHlStreamPickerOpen = false;
    }
    if (calExpHlYoutubePickerOpen && !calExpHlOpts.youtubeVideos) {
      calExpHlOpts.youtubeVideos = true;
      persistHighlightPrefsToShared();
      window.renderCalExportOutput();
      return;
    }
    syncHighlightEditorPanelUI();
  };

  window.setCalExpHlYoutubePickerFilter = function (mode) {
    calExpHlYoutubePickerFilter = mode === 'selected' ? 'selected' : 'all';
    syncHighlightEditorPanelUI();
  };

  window.setCalExpHlYoutubeKindFilter = function (kindKey) {
    calExpHlYoutubeKindFilter = ['all', 'video', 'short', 'stream'].includes(kindKey) ? kindKey : 'all';
    syncHighlightEditorPanelUI();
  };

  window.toggleCalExpHlYoutubeChannel = function (chName) {
    const ch = String(chName || '').trim();
    if (!ch) return;
    const arr = Array.isArray(calExpHlOpts.hiddenYoutubeChannels) ? [...calExpHlOpts.hiddenYoutubeChannels] : [];
    const idx = arr.indexOf(ch);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(ch);
    calExpHlOpts.hiddenYoutubeChannels = arr;
    if (!calExpHlOpts.youtubeVideos && idx >= 0) {
      calExpHlOpts.youtubeVideos = true;
    }
    persistHighlightPrefsToShared();
    window.renderCalExportOutput();
  };

  window.selectAllCalExpHlYoutubeChannels = function () {
    calExpHlOpts.hiddenYoutubeChannels = [];
    persistHighlightPrefsToShared();
    window.renderCalExportOutput();
  };

  window.toggleCalExpHlYoutubeItem = function (videoUid) {
    const editM = getActiveHlEditMonth();
    const cands = getMonthCandidateYoutubeForHighlight(shared.getState().calExpYear, editM);
    const target = cands.find(v => String(v._uid) === String(videoUid));
    if (!target) return;

    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    const key = getHighlightYoutubeKey(target);
    if (!key) return;
    const isDef = isDefaultSelectedYoutube(target);
    const currentlySelected = isYoutubeSelectedForHighlight(target, entry);

    if (currentlySelected) {
      entry.addedYoutubeKeys = entry.addedYoutubeKeys.filter(k => k !== key);
      if (isDef && !entry.removedYoutubeKeys.includes(key)) {
        entry.removedYoutubeKeys.push(key);
      }
    } else {
      entry.removedYoutubeKeys = entry.removedYoutubeKeys.filter(k => k !== key);
      if (!isDef && !entry.addedYoutubeKeys.includes(key)) {
        entry.addedYoutubeKeys.push(key);
      }
      if (!calExpHlOpts.youtubeVideos) {
        calExpHlOpts.youtubeVideos = true;
        persistHighlightPrefsToShared();
      }
    }

    persistMonthlyHighlightsStore();
    window.renderCalExportOutput();
  };

  window.resetCalExpHlYoutubeToDefault = function () {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    entry.addedYoutubeKeys = [];
    entry.removedYoutubeKeys = [];
    calExpHlOpts.hiddenYoutubeChannels = [];
    persistHighlightPrefsToShared();
    persistMonthlyHighlightsStore();
    window.renderCalExportOutput();
    if (typeof showToast === 'function') showToast('Youtube動画の選択をデフォルトに戻しました');
  };

  window.clearAllCalExpHlYoutube = function () {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    const cands = getMonthCandidateYoutubeForHighlight(shared.getState().calExpYear, editM);
    entry.addedYoutubeKeys = [];
    entry.removedYoutubeKeys = cands
      .filter(v => isDefaultSelectedYoutube(v))
      .map(v => getHighlightYoutubeKey(v))
      .filter(Boolean);
    persistMonthlyHighlightsStore();
    window.renderCalExportOutput();
  };

  window.setCalExpHlStreamPickerFilter = function (mode) {
    calExpHlStreamPickerFilter = mode === 'selected' ? 'selected' : 'all';
    syncHighlightEditorPanelUI();
  };

  window.setCalExpHlStreamCatFilter = function (catKey) {
    calExpHlStreamCatFilter = ['all', 'project', 'game', 'singing', 'chat'].includes(catKey) ? catKey : 'all';
    syncHighlightEditorPanelUI();
  };

  window.toggleCalExpHlStreamThumbOnly = function (checked) {
    calExpHlStreamThumbOnly = !!checked;
    syncHighlightEditorPanelUI();
  };

  window.toggleCalExpHlStreamItem = function (streamUid) {
    const editM = getActiveHlEditMonth();
    const cands = getMonthCandidateStreamsForHighlight(shared.getState().calExpYear, editM);
    const target = cands.find(s => String(s._uid) === String(streamUid));
    if (!target) return;

    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    const key = getHighlightStreamKey(target);
    if (!key) return;
    const isDef = isDefaultNotableStream(target);
    const currentlySelected = isStreamSelectedForHighlight(target, entry);

    if (currentlySelected) {
      entry.addedStreamKeys = entry.addedStreamKeys.filter(k => k !== key);
      if (isDef && !entry.removedStreamKeys.includes(key)) {
        entry.removedStreamKeys.push(key);
      }
    } else {
      entry.removedStreamKeys = entry.removedStreamKeys.filter(k => k !== key);
      if (!isDef && !entry.addedStreamKeys.includes(key)) {
        entry.addedStreamKeys.push(key);
      }
      if (!calExpHlOpts.streams) {
        calExpHlOpts.streams = true;
      }
    }

    persistMonthlyHighlightsStore();
    window.renderCalExportOutput();
  };

  window.resetCalExpHlStreamsToDefault = function () {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    entry.addedStreamKeys = [];
    entry.removedStreamKeys = [];
    persistMonthlyHighlightsStore();
    window.renderCalExportOutput();
    if (typeof showToast === 'function') showToast('注目配信の選択をデフォルトに戻しました');
  };

  window.clearAllCalExpHlStreams = function () {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    const cands = getMonthCandidateStreamsForHighlight(shared.getState().calExpYear, editM);
    entry.addedStreamKeys = [];
    entry.removedStreamKeys = cands
      .filter(s => isDefaultNotableStream(s))
      .map(s => getHighlightStreamKey(s))
      .filter(Boolean);
    persistMonthlyHighlightsStore();
    window.renderCalExportOutput();
  };

  window.setCalExpHlImgFit = function (mode) {
    calExpHlOpts.imgFit = mode === 'cover' ? 'cover' : 'smart';
    persistHighlightPrefsToShared();
    window.renderCalExportOutput();
  };

  window.toggleCalExpHlEditorCollapse = function () {
    calExpHlOpts.collapsed = !calExpHlOpts.collapsed;
    if (calExpHlOpts.collapsed) {
      calExpHlStreamPickerOpen = false;
      calExpHlYoutubePickerOpen = false;
    }
    persistHighlightPrefsToShared();
    syncHighlightEditorPanelUI();
  };

  window.copyCalExportFixedPhrase = async function () {
    const phrase = buildSelectedMonthsFixedPhraseText();
    const months = getSortedSelectedMonths();
    const label = months.length === 1 ? `${months[0]}月の活動報告定型文` : `${months.length}ヶ月分の活動報告定型文`;
    try {
      await navigator.clipboard.writeText(phrase);
      if (typeof showToast === 'function') showToast(`📋 ${label}をコピーしました`);
    } catch (e) {
      const tmp = document.createElement('textarea');
      tmp.value = phrase;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand('copy');
      tmp.remove();
      if (typeof showToast === 'function') showToast(`📋 ${label}をコピーしました`);
    }
  };

  window.toggleCalExpPhraseTemplateBar = function (forceState) {
    isPhraseTemplateBarOpen = typeof forceState === 'boolean' ? forceState : !isPhraseTemplateBarOpen;
    syncPhraseTemplateBarUI();
  };

  window.onCalExpPhraseTemplateInput = function () {
    const inp = el('calExpPhraseTemplateInput');
    if (!inp) return;
    fixedPhraseTemplate = inp.value;
    const prevEl = el('calExpPhraseLivePreview');
    if (prevEl) {
      const months = getSortedSelectedMonths();
      const sampleM = months[0] || shared.getState().calExpMonth || 1;
      prevEl.textContent = buildMonthlyFixedPhraseText(shared.getState().calExpYear, sampleM);
    }
    if (shared.getState().calExpMode === 'text') {
      window.renderCalExportOutput();
    }
    if (_phraseTplSaveTimer) clearTimeout(_phraseTplSaveTimer);
    _phraseTplSaveTimer = setTimeout(() => {
      persistHighlightPrefsToShared();
    }, 180);
  };

  window.insertCalExpPhraseToken = function (token) {
    const inp = el('calExpPhraseTemplateInput');
    if (!inp) return;
    const start = typeof inp.selectionStart === 'number' ? inp.selectionStart : inp.value.length;
    const end = typeof inp.selectionEnd === 'number' ? inp.selectionEnd : inp.value.length;
    const val = inp.value || '';
    inp.value = val.slice(0, start) + token + val.slice(end);
    fixedPhraseTemplate = inp.value;
    inp.focus();
    const pos = start + token.length;
    try { inp.setSelectionRange(pos, pos); } catch (e) {}
    window.onCalExpPhraseTemplateInput();
  };

  window.resetCalExpPhraseTemplate = function () {
    fixedPhraseTemplate = DEFAULT_FIXED_PHRASE_TEMPLATE;
    const inp = el('calExpPhraseTemplateInput');
    if (inp) inp.value = fixedPhraseTemplate;
    persistHighlightPrefsToShared();
    syncPhraseTemplateBarUI();
    if (shared.getState().calExpMode === 'text') {
      window.renderCalExportOutput();
    }
    if (typeof showToast === 'function') showToast('↺ 定型文を初期フォーマットに戻しました');
  };

  function scheduleHighlightPreviewRefresh() {
    if (_hlNoteDebounceTimer) clearTimeout(_hlNoteDebounceTimer);
    _hlNoteDebounceTimer = setTimeout(() => {
      _hlNoteDebounceTimer = null;
      persistMonthlyHighlightsStore();
      window.renderCalExportOutput();
    }, 140);
  }

  window.onCalExpHlSecTitleInput = function () {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    entry.heading = el('calExpHlSecTitleInput')?.value || '';
    scheduleHighlightPreviewRefresh();
  };

  window.onCalExpHlNoteInput = function () {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    entry.text = el('calExpHlNoteInput')?.value || '';
    scheduleHighlightPreviewRefresh();
  };

  window.insertCalExpHlTemplateText = function () {
    const editM = getActiveHlEditMonth();
    const phrase = buildMonthlyFixedPhraseText(shared.getState().calExpYear, editM);
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    const cur = String(entry.text || '').trim();
    entry.text = cur ? `${phrase}\n\n${cur}` : phrase;
    if (el('calExpHlNoteInput')) el('calExpHlNoteInput').value = entry.text;
    persistMonthlyHighlightsStore();
    window.renderCalExportOutput();
    if (typeof showToast === 'function') showToast(`📝 ${editM}月の活動報告定型文を挿入しました`);
  };

  window.copyCalExpMonthFixedPhrase = async function () {
    const editM = getActiveHlEditMonth();
    const phrase = buildMonthlyFixedPhraseText(shared.getState().calExpYear, editM);
    try {
      await navigator.clipboard.writeText(phrase);
      if (typeof showToast === 'function') showToast(`📋 ${editM}月の定型文をコピーしました`);
    } catch (e) {
      const tmp = document.createElement('textarea');
      tmp.value = phrase;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand('copy');
      tmp.remove();
      if (typeof showToast === 'function') showToast(`📋 ${editM}月の定型文をコピーしました`);
    }
  };

  window.clearCalExpHlNoteText = function () {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    entry.text = '';
    if (el('calExpHlNoteInput')) el('calExpHlNoteInput').value = '';
    persistMonthlyHighlightsStore();
    window.renderCalExportOutput();
  };

  window.onCalExpHlImgFilesSelected = async function (fileList) {
    if (!fileList || !fileList.length) return;
    await appendHighlightCustomImageBlobs(fileList);
    if (el('calExpHlImgFileInput')) el('calExpHlImgFileInput').value = '';
  };

  window.onCalExpHlImgCaptionInput = function (idx, val) {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    if (!entry.images[idx]) return;
    entry.images[idx].caption = String(val || '');
    scheduleHighlightPreviewRefresh();
  };

  window.moveCalExpHlImg = function (idx, delta) {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    const n = entry.images.length;
    if (n <= 1) return;
    const nextIdx = (idx + delta + n) % n;
    const tmp = entry.images[idx];
    entry.images[idx] = entry.images[nextIdx];
    entry.images[nextIdx] = tmp;
    persistMonthlyHighlightsStore();
    window.renderCalExportOutput();
  };

  window.removeCalExpHlImg = function (idx) {
    const editM = getActiveHlEditMonth();
    const entry = getMonthHighlightEntry(shared.getState().calExpYear, editM);
    if (!entry.images[idx]) return;
    entry.images.splice(idx, 1);
    persistMonthlyHighlightsStore();
    window.renderCalExportOutput();
  };

  // Result → カレンダー → 活動ハイライト表示中の Ctrl+V 画像貼り付けサポート
  window.addEventListener('paste', (ev) => {
    if (!shared.getState().isWrappedSchedulePage || shared.getState().calExpMode !== 'image' || !shared.getState().selectedCalExpTypes.has('highlight')) return;
    if (el('wrappedModal')?.classList.contains('hidden')) return;
    if (!el('editModal')?.classList.contains('hidden')) return;
    const items = ev.clipboardData && ev.clipboardData.items;
    if (!items) return;
    const imgBlobs = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it && it.kind === 'file' && /^image\//i.test(it.type || '')) {
        const f = it.getAsFile();
        if (f) imgBlobs.push(f);
      }
    }
    if (imgBlobs.length > 0) {
      ev.preventDefault();
      appendHighlightCustomImageBlobs(imgBlobs);
    }
  });

  // 選択パネル展開中に Esc キーを押した際は、Result全体を閉じる前に選択パネルのみを閉じる
  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (!calExpHlStreamPickerOpen && !calExpHlYoutubePickerOpen) return;
    if (!shared.getState().isWrappedSchedulePage || shared.getState().calExpMode !== 'image' || !shared.getState().selectedCalExpTypes.has('highlight')) return;
    if (el('wrappedModal')?.classList.contains('hidden')) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    calExpHlStreamPickerOpen = false;
    calExpHlYoutubePickerOpen = false;
    syncHighlightEditorPanelUI();
  }, true);

  window.__calExpHighlight = {
    buildMonthlyFixedPhraseText,
    getMonthHighlightEntry,
    buildHighlightSchedulePage,
    buildHighlightSchedulePages,
    estimateHighlightPagesForMonth,
    syncHighlightEditorPanelUI,
    syncPhraseTemplateBarUI,
    collectPendingHighlightImageUrls,
    preloadHighlightImagesForSelectedMonths,
    bumpPreloadGen: () => ++_hlPreloadGen,
    getPreloadGen: () => _hlPreloadGen,
    closeStreamPicker: () => {
      calExpHlStreamPickerOpen = false;
      calExpHlYoutubePickerOpen = false;
    },
    getPersistablePrefs: () => ({
      hlOpts: { ...calExpHlOpts, hiddenYoutubeChannels: [...(calExpHlOpts.hiddenYoutubeChannels || [])] },
      phraseTemplate: fixedPhraseTemplate
    }),
    resetHighlightPrefsToDefault: () => {
      Object.assign(calExpHlOpts, DEFAULT_HL_OPTS);
      calExpHlOpts.hiddenYoutubeChannels = [];
      calExpHlStreamPickerOpen = false;
      calExpHlStreamPickerFilter = 'all';
      calExpHlStreamCatFilter = 'all';
      calExpHlStreamThumbOnly = false;
      calExpHlYoutubePickerOpen = false;
      calExpHlYoutubePickerFilter = 'all';
      calExpHlYoutubeKindFilter = 'all';
    }
  };
})();
