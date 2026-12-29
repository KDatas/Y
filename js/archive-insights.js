// =========================================================================
// 年度比較 6分類インサイト ＆ レーダー連動補正 ＆ コラボSetlist重複完全除外 (v183)
// 1. 比較インサイトをチャートの6分類（配信・歌唱・イベント・Full・Short・コラボ）別に再構築し、チャート選択とも連動
// 2. 活動バランス（レーダーチャート）の頂点・軸ラベルクリック連動ズレを表示ラベル直接解決により完全解消
// 3. コラボ形態別棒グラフ（スタイル比較 / 年別スタイル推移）から「歌枠・LIVE」項目を軸ラベル・凡例とも完全削除
// =========================================================================
(function bindCategoryArchiveInsightsAndHistoryFit() {
  const INSIGHT_CATEGORY_KEYS = ['hours', 'songs', 'events', 'full', 'short', 'collab'];
  const LEGACY_MODE_MAP = { pace: 'hours', records: 'hours', repertoire: 'songs' };
  let _insightDrillStore = {};

  function normalizeInsightCategoryKey(rawMode) {
    const mapped = LEGACY_MODE_MAP[rawMode] || rawMode;
    if (INSIGHT_CATEGORY_KEYS.includes(mapped)) return mapped;
    if (typeof archiveSelectedMetric !== 'undefined' && INSIGHT_CATEGORY_KEYS.includes(archiveSelectedMetric)) {
      return archiveSelectedMetric;
    }
    return 'hours';
  }

  function normalizeYearlySummaryTableFit() {
    const wrap = document.getElementById('archiveYearlySummaryTableWrap');
    if (!wrap) return;
    wrap.querySelectorAll('div, table').forEach(node => {
      Array.from(node.classList).forEach(cls => {
        if (/^(?:min-w-|max-h-|overflow-x-auto|overflow-auto)/.test(cls)) {
          node.classList.remove(cls);
        }
      });
    });

    // KPIと同じ並び（年度 → 総配信時間 → 1回平均 → 歌唱曲数 → イベント* → Full動画 → Short動画）に列順を整列
    const tbl = wrap.querySelector('table');
    const headRow = tbl && tbl.querySelector('thead tr');
    if (tbl && headRow && headRow.children.length >= 5) {
      const ths = Array.from(headRow.children);
      const getColPriority = (th, origIdx) => {
        const txt = String(th.textContent || '').replace(/\s+/g, '');
        if (/^年度|^年$/.test(txt)) return 0;
        if (/配信回数/.test(txt)) return 1;
        if (/総配信時間|配信時間/.test(txt)) return 2;
        if (/1回平均|平均/.test(txt)) return 3;
        if (/歌唱曲数|歌枠|セットリスト/.test(txt)) return 4;
        if (/イベント/.test(txt)) return 5;
        if (/Full/i.test(txt)) return 6;
        if (/Short/i.test(txt)) return 7;
        if (/コラボ/.test(txt)) return 8;
        return 20 + origIdx;
      };
      const colOrder = ths
        .map((th, idx) => ({ idx, prio: getColPriority(th, idx) }))
        .sort((a, b) => (a.prio - b.prio) || (a.idx - b.idx))
        .map(x => x.idx);

      const isChanged = colOrder.some((srcIdx, dstIdx) => srcIdx !== dstIdx);
      if (isChanged) {
        tbl.querySelectorAll('tr').forEach(tr => {
          if (tr.children.length !== ths.length) return;
          const cells = Array.from(tr.children);
          colOrder.forEach(srcIdx => tr.appendChild(cells[srcIdx]));
        });
      }
    }
  }

  function isSelfPersonName(name) {
    const s = cleanSingleLineField(name || '');
    return !s || /^(-|－)$/.test(s) || /^(雪見|yukimi|ゆきみ)$/i.test(s);
  }

  function isTokutenkaiEvent(ev) {
    const tp = String((ev && ev.type) || '').trim();
    const tt = String((ev && ev.title) || '').trim();
    return /特典会|お話会|お話し会|チェキ|サイン会|握手|個別トーク/i.test(tp) || (!tp && /特典会|お話し会/.test(tt));
  }

  function isOnlineEventItem(ev) {
    const ch = String((ev && ev.channel) || '').trim() ||
      (typeof classifyEventChannel === 'function' ? classifyEventChannel(ev && ev.title, ev && ev.type) : '');
    const tp = String((ev && ev.type) || '').trim();
    return ch === 'オンライン' || /オンライン|online/i.test(tp);
  }

  function formatSecToHMS(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function formatSecToHMJP(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.round((s % 3600) / 60);
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    return `${m}m`;
  }

  function renderEvenPillHtml(txt = '±0') {
    return `<span class="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold cmp-diff-even">${escapeHtml(txt)}</span>`;
  }

  function renderDiffPillHtml(diffVal, formattedText, higherIsUp = true, neutralThreshold = 0.001) {
    if (!Number.isFinite(diffVal) || Math.abs(diffVal) <= neutralThreshold) {
      return renderEvenPillHtml('±0');
    }
    const isUp = higherIsUp ? diffVal > 0 : diffVal < 0;
    const cls = isUp ? 'cmp-diff-up' : 'cmp-diff-down';
    return `<span class="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold ${cls}">${escapeHtml(formattedText)}</span>`;
  }

  function safeSplitPersonList(rawVal) {
    if (!rawVal) return [];
    if (Array.isArray(rawVal)) return rawVal.map(x => cleanSingleLineField(x)).filter(Boolean);
    if (typeof splitPersonNames === 'function') {
      try {
        return safeSplitPersonList(String(rawVal)).map(x => cleanSingleLineField(x)).filter(Boolean);
      } catch (e) {}
    }
    return String(rawVal).split(/[,、/／・&＆+＋]+/).map(x => cleanSingleLineField(x)).filter(Boolean);
  }

  function computeElapsedDaysForYear(yearNum, cutoffM) {
    const y = Number(yearNum);
    const capM = (cutoffM && cutoffM >= 1 && cutoffM <= 11) ? Number(cutoffM) : 12;
    try {
      if (typeof computeUnifiedPeriodSpan === 'function') {
        const sp = computeUnifiedPeriodSpan(String(y), capM);
        if (sp && Number(sp.totalDays) > 0) return Number(sp.totalDays);
      }
    } catch (e) {}
    const now = new Date();
    const start = new Date(y, 0, 1);
    const endOfCap = new Date(y, capM, 0);
    const effEnd = (y === now.getFullYear() && now < endOfCap) ? now : endOfCap;
    if (effEnd < start) return 1;
    return Math.max(1, Math.floor((effEnd - start) / 86400000) + 1);
  }

  function computeSafeMonthDivisor(yearNum, cutoffM) {
    const y = Number(yearNum);
    const capM = (cutoffM && cutoffM >= 1 && cutoffM <= 11) ? Number(cutoffM) : 12;
    if (capM < 12) return Math.max(1, capM);
    try {
      if (typeof computeUnifiedPeriodSpan === 'function') {
        const sp = computeUnifiedPeriodSpan(String(y), 12);
        if (sp && Number(sp.activeMonthsDiv) > 0) return Math.max(1, Number(sp.activeMonthsDiv));
      }
    } catch (e) {}
    try {
      if (typeof getSingleYearMonthDivisor === 'function') {
        const d = Number(getSingleYearMonthDivisor(String(y)));
        if (Number.isFinite(d) && d > 0) return Math.max(1, d);
      }
    } catch (e) {}
    const now = new Date();
    return y === now.getFullYear() ? Math.max(1, now.getMonth() + 1) : 12;
  }

  function isShortXOnlyPost(v) {
    if (!v) return false;
    const rawPlat = String(v.platform || '').trim();
    const rawUrl = String(v.url || '').trim();
    const isXUrl = /(?:x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com)\//i.test(rawUrl);
    const isExplicitNonXUrl = /(?:youtu\.be|youtube\.com|tiktok\.com|instagram\.com|nicovideo\.jp|nico\.ms)\//i.test(rawUrl);

    if (rawPlat) {
      const plats = rawPlat
        .split(/[,、/／・&＆+＋]+/)
        .map(s => s.trim().toLowerCase())
        .filter(Boolean);
      if (plats.length > 0) {
        const allX = plats.every(p => /^(?:x|twitter|x\s*\(\s*twitter\s*\)|xのみ)$/i.test(p));
        if (allX) return true;
        const hasNonX = plats.some(p => /youtube|tiktok|instagram|nicovideo|ニコニコ|bilibili/i.test(p));
        if (hasNonX && !v.isExcluded) return false;
        if (v.isExcluded && isXUrl) return true;
        if (hasNonX && isExplicitNonXUrl) return false;
      }
    }
    if (v.isExcluded && !isExplicitNonXUrl) return true;
    if (!rawPlat && isXUrl) return true;
    return false;
  }

  function estimateVisualEm(str) {
    let w = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      w += s.charCodeAt(i) <= 0x00ff ? 0.56 : 1.0;
    }
    return w;
  }

  function clipByVisualEm(str, maxEm) {
    const s = String(str || '').trim();
    if (estimateVisualEm(s) <= maxEm) return s;
    let w = 0;
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const cw = s.charCodeAt(i) <= 0x00ff ? 0.56 : 1.0;
      if (w + cw > maxEm - 0.8) break;
      out += s[i];
      w += cw;
    }
    return `${out}…`;
  }

  function formatPeakItemsSubInfo(items, unitStr, alignRight = false) {
    const titles = (Array.isArray(items) ? items : [])
      .map(it => cleanSingleLineField((it && it.title) || ''))
      .filter(Boolean);
    if (!titles.length) {
      return { text: '記録なし', tooltip: '', html: escapeHtml('記録なし') };
    }
    const fullTooltip = titles.join(' ／ ');
    if (titles.length === 1) {
      return { text: titles[0], tooltip: fullTooltip, html: `<span class="truncate block">${escapeHtml(titles[0])}</span>` };
    }

    const n = titles.length;
    if (n === 2) {
      const t0 = estimateVisualEm(titles[0]) > 9.5 && estimateVisualEm(titles[0]) + estimateVisualEm(titles[1]) > 16.5
        ? clipByVisualEm(titles[0], 8.5)
        : titles[0];
      const joined = `${t0}・${titles[1]}`;
      return {
        text: joined,
        tooltip: fullTooltip,
        html: `<span class="truncate block">${escapeHtml(joined)}</span>`
      };
    }

    // 3件以上：先頭2件を確実に表示しつつ、右端の「他N本 / 他N件」が見切れないように固定配置
    const t0 = estimateVisualEm(titles[0]) > 8.5 ? clipByVisualEm(titles[0], 7.8) : titles[0];
    const t1 = clipByVisualEm(titles[1], 7.5);
    const leadPair = `${t0}・${t1}`;
    const restText = `他${n - 2}${unitStr}`;
    const alignCls = alignRight ? 'justify-end' : 'justify-start';
    return {
      text: `${leadPair} ${restText}`,
      tooltip: fullTooltip,
      html: `<span class="inline-flex items-center max-w-full ${alignCls}"><span class="truncate">${escapeHtml(leadPair)}</span><span class="shrink-0 ml-1">${escapeHtml(restText)}</span></span>`
    };
  }

  function findPeakMonthInfo(byMonthLists, capM) {
    let bestIdx = -1;
    let bestCnt = 0;
    for (let m = 0; m < capM; m++) {
      const cnt = (byMonthLists[m] || []).length;
      if (cnt > bestCnt) {
        bestCnt = cnt;
        bestIdx = m;
      }
    }
    return {
      monthIdx: bestIdx,
      count: bestCnt,
      items: bestIdx >= 0 ? byMonthLists[bestIdx] : []
    };
  }

  function collectYearAnalytics(yearNum, cutoffM) {
    const y = Number(yearNum);
    const capM = (cutoffM && cutoffM >= 1 && cutoffM <= 11) ? Number(cutoffM) : 12;
    const inPeriod = (it) => it && Number(it.year) === y && (Number(it.month) || 1) <= capM;
    const toDateKey = (m, d) => `${y}-${String(m || 1).padStart(2, '0')}-${String(d || 1).padStart(2, '0')}`;
    const toMD = (m, d) => `${String(m || 1).padStart(2, '0')}/${String(d || 1).padStart(2, '0')}`;

    const elapsedDays = computeElapsedDaysForYear(y, capM);

    // -----------------------------------------------------------------------
    // 1) 配信（連結枠 linkId を統合して1枠単位の実態を算出）
    // -----------------------------------------------------------------------
    const rawStreams = (appData.streams || []).filter(s => inPeriod(s) && !s.isError);
    const linkedGroups = new Map();
    const effectiveStreams = [];
    const streamDaysSet = new Set();
    const byMonthSec = new Array(12).fill(0);
    const byMonthCount = new Array(12).fill(0);
    const byMonthDays = Array.from({ length: 12 }, () => new Set());
    const byMonthStreams = Array.from({ length: 12 }, () => []);

    rawStreams.forEach(s => {
      const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(s) : Math.round((Number(s.hours) || 0) * 3600);
      const dk = toDateKey(s.month, s.day);
      streamDaysSet.add(dk);
      const mIdx = Math.max(0, Math.min(11, (Number(s.month) || 1) - 1));
      byMonthSec[mIdx] += sec;
      byMonthDays[mIdx].add(dk);
      byMonthStreams[mIdx].push(s);

      const lid = String(s.linkId || '').trim();
      if (lid) {
        if (!linkedGroups.has(lid)) {
          const grp = { primary: s, totalSec: sec, members: [s] };
          linkedGroups.set(lid, grp);
          effectiveStreams.push(grp);
          byMonthCount[mIdx] += 1;
        } else {
          const grp = linkedGroups.get(lid);
          grp.totalSec += sec;
          grp.members.push(s);
          if (String(s.sortKey || '') < String(grp.primary.sortKey || '')) {
            grp.primary = s;
          }
        }
      } else {
        effectiveStreams.push({ primary: s, totalSec: sec, members: [s] });
        byMonthCount[mIdx] += 1;
      }
    });

    const totalStreamSec = effectiveStreams.reduce((acc, g) => acc + g.totalSec, 0);
    const effStreamCnt = effectiveStreams.length;
    const avgStreamSec = effStreamCnt > 0 ? totalStreamSec / effStreamCnt : 0;
    const streamsPerWeek = (effStreamCnt / Math.max(1, elapsedDays)) * 7;
    const streamDaysCount = streamDaysSet.size;
    const streamDayRate = (streamDaysCount / Math.max(1, elapsedDays)) * 100;

    let longestStream = null;
    effectiveStreams.forEach(g => {
      if (!longestStream || g.totalSec > longestStream.totalSec) longestStream = g;
    });

    const sortedStreamDates = Array.from(streamDaysSet).sort();
    let bestStreakLen = 0, bestStreakStart = '', bestStreakEnd = '';
    if (sortedStreamDates.length > 0) {
      let curStart = sortedStreamDates[0], curPrev = sortedStreamDates[0], curLen = 1;
      for (let i = 1; i < sortedStreamDates.length; i++) {
        const diffD = Math.round((new Date(sortedStreamDates[i] + 'T00:00:00') - new Date(curPrev + 'T00:00:00')) / 86400000);
        if (diffD === 1) {
          curLen += 1;
          curPrev = sortedStreamDates[i];
        } else {
          if (curLen > bestStreakLen) { bestStreakLen = curLen; bestStreakStart = curStart; bestStreakEnd = curPrev; }
          curStart = sortedStreamDates[i]; curPrev = sortedStreamDates[i]; curLen = 1;
        }
      }
      if (curLen > bestStreakLen) { bestStreakLen = curLen; bestStreakStart = curStart; bestStreakEnd = curPrev; }
    }
    const streakStreams = bestStreakLen > 0
      ? rawStreams.filter(s => { const dk = toDateKey(s.month, s.day); return dk >= bestStreakStart && dk <= bestStreakEnd; })
      : [];

    let peakMonthIdx = -1, peakMonthSec = 0;
    for (let m = 0; m < capM; m++) {
      if (byMonthSec[m] > peakMonthSec) { peakMonthSec = byMonthSec[m]; peakMonthIdx = m; }
    }

    // -----------------------------------------------------------------------
    // 2) セットリスト・歌唱曲数（歌枠 / LIVE）
    // -----------------------------------------------------------------------
    const rawSetlist = (appData.setlist || []).filter(r => inPeriod(r));
    const validSetlist = rawSetlist.filter(r => !(typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : (r.isExcluded || r.isNotSung)));
    const hasSetlistRecord = validSetlist.length > 0;

    const streamSessionsMap = new Map();
    const liveSessionsMap = new Map();
    const allSessionsMap = new Map();
    const uniqueSongsMap = new Map();

    validSetlist.forEach(r => {
      const tp = typeof normalizeSetlistType === 'function' ? normalizeSetlistType(r.type || '歌枠') : String(r.type || '歌枠').trim();
      const dateOnly = String(r.dateStr || '').split(' ')[0];
      const stTitle = cleanSingleLineField(r.streamTitle || 'セットリスト');
      const sessKey = `${dateOnly}__${stTitle}__${tp}`;

      if (!allSessionsMap.has(sessKey)) {
        allSessionsMap.set(sessKey, { key: sessKey, dateOnly, month: r.month, day: r.day, title: stTitle, type: tp, rows: [] });
      }
      allSessionsMap.get(sessKey).rows.push(r);

      const isStreamScope = typeof matchesSetlistScope === 'function'
        ? matchesSetlistScope(r, 'stream')
        : !/live|ライブ/i.test(tp);
      if (isStreamScope) {
        if (!streamSessionsMap.has(sessKey)) streamSessionsMap.set(sessKey, []);
        streamSessionsMap.get(sessKey).push(r);
      } else {
        if (!liveSessionsMap.has(sessKey)) liveSessionsMap.set(sessKey, []);
        liveSessionsMap.get(sessKey).push(r);
      }

      const songClean = cleanSingleLineField(r.title || '');
      if (songClean) {
        const ck = (typeof normalizeSongCrossKey === 'function' && normalizeSongCrossKey(songClean)) || songClean.normalize('NFKC').toLowerCase();
        if (!uniqueSongsMap.has(ck)) uniqueSongsMap.set(ck, { key: ck, title: songClean, rows: [] });
        uniqueSongsMap.get(ck).rows.push(r);
      }
    });

    const singSessionCnt = streamSessionsMap.size;
    const singStreamSongsCnt = Array.from(streamSessionsMap.values()).reduce((a, arr) => a + arr.length, 0);
    const avgSongsPerSingingStream = singSessionCnt > 0 ? (singStreamSongsCnt / singSessionCnt) : null;

    const liveSessionCnt = liveSessionsMap.size;
    const liveSongsRows = Array.from(liveSessionsMap.values()).flat();
    const liveSongsCnt = liveSongsRows.length;

    let maxSongsSession = null;
    allSessionsMap.forEach(sess => {
      if (!maxSongsSession || sess.rows.length > maxSongsSession.rows.length) maxSongsSession = sess;
    });

    const priorSongKeys = new Set();
    (appData.setlist || []).forEach(r => {
      if (!r || Number(r.year) >= y) return;
      if (typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : (r.isExcluded || r.isNotSung)) return;
      const sc = cleanSingleLineField(r.title || '');
      if (!sc) return;
      const ck = (typeof normalizeSongCrossKey === 'function' && normalizeSongCrossKey(sc)) || sc.normalize('NFKC').toLowerCase();
      if (ck) priorSongKeys.add(ck);
    });

    const debutSongRows = [];
    let debutSongCount = 0;
    uniqueSongsMap.forEach((v, k) => {
      if (!priorSongKeys.has(k)) {
        debutSongCount += 1;
        debutSongRows.push(...v.rows);
      }
    });

    // -----------------------------------------------------------------------
    // 3) イベント（Event）
    // -----------------------------------------------------------------------
    const events = (appData.events || []).filter(e => inPeriod(e) && !e.isExcluded);
    const mainStageEvents = events.filter(e => !isTokutenkaiEvent(e));
    const tokutenEvents = events.filter(e => isTokutenkaiEvent(e));
    const onlineEvents = events.filter(e => isOnlineEventItem(e));
    const realEvents = events.filter(e => !isOnlineEventItem(e));
    const collabEvents = [];
    const eventPartnerCounts = {};
    const byMonthEvents = Array.from({ length: 12 }, () => []);

    events.forEach(e => {
      const mIdx = Math.max(0, Math.min(11, (Number(e.month) || 1) - 1));
      byMonthEvents[mIdx].push(e);
      const ps = typeof getEventCollabPartners === 'function'
        ? getEventCollabPartners(e)
        : safeSplitPersonList(e.collab || '').filter(n => !isSelfPersonName(n));
      const cleanPs = ps.map(p => cleanSingleLineField(p)).filter(p => !isSelfPersonName(p));
      if (cleanPs.length > 0) {
        collabEvents.push(e);
        cleanPs.forEach(p => { eventPartnerCounts[p] = (eventPartnerCounts[p] || 0) + 1; });
      }
    });
    const eventPartnersSorted = Object.entries(eventPartnerCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
    const peakEventMonth = findPeakMonthInfo(byMonthEvents, capM);

    // -----------------------------------------------------------------------
    // 4) Full動画（Song）
    // -----------------------------------------------------------------------
    const fullVids = (appData.fullVideos || []).filter(v => inPeriod(v) && !(typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded));
    const fullIntervalDays = fullVids.length > 0 ? (elapsedDays / fullVids.length) : null;
    const soloFullVids = [];
    const collabFullVids = [];
    const origFullVids = [];
    const fullPartnerCounts = {};
    const fullComposerCounts = {};
    const fullMixerCounts = {};
    const byMonthFull = Array.from({ length: 12 }, () => []);

    fullVids.forEach(v => {
      const mIdx = Math.max(0, Math.min(11, (Number(v.month) || 1) - 1));
      byMonthFull[mIdx].push(v);
      const tp = String(v.type || 'Solo').trim();
      const ps = (typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : safeSplitPersonList(v.vocal || ''))
        .map(p => cleanSingleLineField(p)).filter(p => !isSelfPersonName(p));
      if (/original|オリジナル/i.test(tp)) origFullVids.push(v);
      if (ps.length > 0 || /collab|コラボ/i.test(tp)) {
        collabFullVids.push(v);
        ps.forEach(p => { fullPartnerCounts[p] = (fullPartnerCounts[p] || 0) + 1; });
      } else {
        soloFullVids.push(v);
      }
      safeSplitPersonList(v.composer || '').map(p => cleanSingleLineField(p)).filter(p => p && !/^(-|－)$/.test(p)).forEach(c => {
        fullComposerCounts[c] = (fullComposerCounts[c] || 0) + 1;
      });
      safeSplitPersonList(v.mix || '').map(p => cleanSingleLineField(p)).filter(p => p && !/^(-|－)$/.test(p)).forEach(c => {
        fullMixerCounts[c] = (fullMixerCounts[c] || 0) + 1;
      });
    });
    const fullPartnersSorted = Object.entries(fullPartnerCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
    const fullComposersSorted = Object.entries(fullComposerCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
    const fullMixersSorted = Object.entries(fullMixerCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
    const peakFullMonth = findPeakMonthInfo(byMonthFull, capM);

    // -----------------------------------------------------------------------
    // 5) Short動画（Short：X以外の通常投稿 ＆ Xのみ投稿）
    // -----------------------------------------------------------------------
    const allPeriodShorts = (appData.shortVideos || []).filter(v => inPeriod(v));
    const xOnlyShortVids = allPeriodShorts.filter(v => isShortXOnlyPost(v));
    const shortVids = allPeriodShorts.filter(v => !isShortXOnlyPost(v) && !v.isExcluded);
    const shortIntervalDays = shortVids.length > 0 ? (elapsedDays / shortVids.length) : null;
    const shortOnlyVids = shortVids.filter(v => v.category !== 'Full関連');
    const shortFullRelVids = shortVids.filter(v => v.category === 'Full関連');
    const collabShortVids = [];
    const shortPartnerCounts = {};
    const byMonthShort = Array.from({ length: 12 }, () => []);

    shortVids.forEach(v => {
      const mIdx = Math.max(0, Math.min(11, (Number(v.month) || 1) - 1));
      byMonthShort[mIdx].push(v);
      const ps = (typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : safeSplitPersonList(v.collab || ''))
        .map(p => cleanSingleLineField(p)).filter(p => !isSelfPersonName(p));
      if (ps.length > 0) {
        collabShortVids.push(v);
        ps.forEach(p => { shortPartnerCounts[p] = (shortPartnerCounts[p] || 0) + 1; });
      }
    });
    const shortPartnersSorted = Object.entries(shortPartnerCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
    const peakShortMonth = findPeakMonthInfo(byMonthShort, capM);

    // -----------------------------------------------------------------------
    // 6) コラボ（Setlist重複除外：配信・Full・Short・イベント・Release・YouTube）
    // -----------------------------------------------------------------------
    const releases = (appData.releases || []).filter(rel => inPeriod(rel) && !rel.isExcluded);
    const ytVids = (appData.youtubeVideos || []).filter(v => inPeriod(v) && !v.isExcluded);

    const collabMap = new Map();
    const collabWorksRecords = []; // { year, month, dateStr, sortKey, cat, kind, uid, title, partners, raw }
    const collabByCatCnt = { stream: 0, video: 0, event: 0, release: 0, youtube: 0 };

    const registerCollabWork = (rawNamesArr, catLabel, bucketKey, sourceKind, workMeta) => {
      const cleanPs = Array.from(new Set(
        (rawNamesArr || []).map(rawN => cleanSingleLineField(rawN)).filter(n => !isSelfPersonName(n))
      ));
      if (!cleanPs.length) return;
      collabByCatCnt[bucketKey] = (collabByCatCnt[bucketKey] || 0) + 1;
      const effTracks = (sourceKind === 'release' && typeof getReleaseEffectiveTracks === 'function')
        ? getReleaseEffectiveTracks(workMeta)
        : (Array.isArray(workMeta.tracks) ? workMeta.tracks : []);
      const dispTitle = (sourceKind === 'release' && effTracks.length === 1 && effTracks[0] && effTracks[0].title)
        ? cleanSingleLineField(effTracks[0].title)
        : cleanSingleLineField(workMeta.title || (effTracks[0] && effTracks[0].title) || '(無題)');
      const workObj = {
        year: y,
        month: Number(workMeta.month) || 1,
        dateStr: workMeta.dateStr || '',
        sortKey: String(workMeta.sortKey || ''),
        cat: catLabel,
        kind: sourceKind,
        uid: String(workMeta._uid || ''),
        title: dispTitle,
        partners: cleanPs,
        raw: workMeta
      };
      collabWorksRecords.push(workObj);
      cleanPs.forEach(n => {
        if (!collabMap.has(n)) collabMap.set(n, { name: n, count: 0, cats: new Set(), works: [] });
        const rec = collabMap.get(n);
        rec.count += 1;
        rec.cats.add(catLabel);
        rec.works.push(workObj);
      });
    };

    effectiveStreams.forEach(g => {
      const members = Array.isArray(g.members) && g.members.length ? g.members : [g.primary];
      const ps = members.flatMap(m => (typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(m) : safeSplitPersonList((m && m.collab) || '')));
      const thumbHolder = members.find(m => m && String(m.thumb || '').trim()) || members.find(m => m && String(m.url || '').trim()) || g.primary;
      const unionTags = Array.from(new Set(members.flatMap(m => (m && Array.isArray(m.tags)) ? m.tags : [])));
      const mergedStreamMeta = (thumbHolder !== g.primary || unionTags.length)
        ? {
            ...g.primary,
            thumb: (g.primary && g.primary.thumb) || (thumbHolder && thumbHolder.thumb) || '',
            thumbPos: (g.primary && g.primary.thumbPos) || (thumbHolder && thumbHolder.thumbPos) || '',
            url: (g.primary && g.primary.url) || (thumbHolder && thumbHolder.url) || '',
            tags: unionTags.length ? unionTags : (g.primary && g.primary.tags)
          }
        : g.primary;
      registerCollabWork(ps, '配信', 'stream', 'stream', mergedStreamMeta);
    });
    fullVids.forEach(v => {
      const ps = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : safeSplitPersonList(v.vocal || '');
      registerCollabWork(ps, 'Full', 'video', 'full', v);
    });
    shortVids.forEach(v => {
      const ps = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : safeSplitPersonList(v.collab || '');
      registerCollabWork(ps, 'Short', 'video', 'short', v);
    });
    events.forEach(e => {
      const ps = typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e) : safeSplitPersonList(e.collab || '');
      registerCollabWork(ps, 'イベント', 'event', 'event', e);
    });
    releases.forEach(rel => {
      const ps = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
      registerCollabWork(ps, 'Release', 'release', 'release', rel);
    });
    ytVids.forEach(v => {
      const ps = typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : safeSplitPersonList(v.collab || '');
      registerCollabWork(ps, 'Youtube', 'youtube', 'youtube', v);
    });

    collabMap.forEach(rec => {
      rec.works.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    });

    collabWorksRecords.sort((a, b) => b.sortKey.localeCompare(a.sortKey));

    const priorCollabs = new Set();
    const addPriorNames = (arr) => (arr || []).forEach(n => { const c = cleanSingleLineField(n); if (!isSelfPersonName(c)) priorCollabs.add(c); });
    (appData.streams || []).forEach(s => { if (s && Number(s.year) < y && !s.isError) addPriorNames(typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(s) : safeSplitPersonList(s.collab || '')); });
    (appData.fullVideos || []).forEach(v => { if (v && Number(v.year) < y && !(typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : v.isExcluded)) addPriorNames(typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : safeSplitPersonList(v.vocal || '')); });
    (appData.shortVideos || []).forEach(v => { if (v && Number(v.year) < y && !v.isExcluded) addPriorNames(typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : safeSplitPersonList(v.collab || '')); });
    (appData.events || []).forEach(e => { if (e && Number(e.year) < y && !e.isExcluded) addPriorNames(typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e) : safeSplitPersonList(e.collab || '')); });
    (appData.releases || []).forEach(rel => { if (rel && Number(rel.year) < y && !rel.isExcluded) addPriorNames(typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : []); });
    (appData.youtubeVideos || []).forEach(v => { if (v && Number(v.year) < y && !v.isExcluded) addPriorNames(typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : safeSplitPersonList(v.collab || '')); });

    const collabPartnersSorted = Array.from(collabMap.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'));
    const debutCollabPartners = collabPartnersSorted.filter(rec => !priorCollabs.has(rec.name));

    return {
      year: y,
      capM,
      elapsedDays,
      toMD,
      // 1) 配信
      rawStreams,
      effStreamCnt,
      totalStreamSec,
      avgStreamSec,
      streamsPerWeek,
      streamDaysCount,
      streamDayRate,
      longestStream,
      bestStreakLen,
      bestStreakStart,
      bestStreakEnd,
      streakStreams,
      peakMonthIdx,
      peakMonthSec,
      peakMonthCount: peakMonthIdx >= 0 ? byMonthCount[peakMonthIdx] : 0,
      peakMonthDays: peakMonthIdx >= 0 ? byMonthDays[peakMonthIdx].size : 0,
      peakMonthStreams: peakMonthIdx >= 0 ? byMonthStreams[peakMonthIdx] : [],
      // 2) 歌唱
      rawSetlist,
      validSetlist,
      hasSetlistRecord,
      singSessionCnt,
      singStreamSongsCnt,
      avgSongsPerSingingStream,
      liveSessionCnt,
      liveSongsRows,
      liveSongsCnt,
      maxSongsSession,
      uniqueSongsMap,
      priorSongKeys,
      debutSongCount,
      debutSongRows,
      // 3) イベント
      events,
      mainStageEvents,
      tokutenEvents,
      onlineEvents,
      realEvents,
      collabEvents,
      eventPartnersSorted,
      peakEventMonth,
      // 4) Full動画
      fullVids,
      fullIntervalDays,
      soloFullVids,
      collabFullVids,
      origFullVids,
      fullPartnersSorted,
      fullComposersSorted,
      fullMixersSorted,
      peakFullMonth,
      // 5) Short動画
      shortVids,
      xOnlyShortVids,
      shortIntervalDays,
      shortOnlyVids,
      shortFullRelVids,
      collabShortVids,
      shortPartnersSorted,
      peakShortMonth,
      // 6) コラボ
      collabMap,
      collabPartnersSorted,
      debutCollabPartners,
      collabWorksRecords,
      collabByCatCnt,
      priorCollabs
    };
  }

  function syncInsightModeButtonsUI() {
    archiveInsightMode = normalizeInsightCategoryKey(typeof archiveInsightMode !== 'undefined' ? archiveInsightMode : '');
    INSIGHT_CATEGORY_KEYS.forEach(k => {
      const btn = document.getElementById(`arcInsightBtn-${k}`);
      if (btn) btn.className = archiveInsightMode === k ? 'seg-sm-on' : 'seg-sm-off';
    });
  }

  function renderPartnerNameBtnHtml(side, name, extraCls = '') {
    const safeNameAttr = escapeJsAttr(name);
    return `<button type="button" onclick="openArcPartnerYearCollabModal('${side}', '${safeNameAttr}')" class="arc-ins-name-btn ${extraCls}" title="クリックしてこの年の「${escapeHtml(name)}」とのコラボ一覧を表示">${escapeHtml(name)}</button>`;
  }

  function renderDuelRowsHtml(rows) {
    return `<div class="pt-0.5">
      ${rows.map(r => {
        const leftCellHtml = r.customSideHtmlA
          ? `<div class="text-left w-full min-w-0">${r.customSideHtmlA}</div>`
          : `<button type="button" ${r.actA ? `onclick="${r.actA}"` : 'disabled'} class="arc-ins-side-btn text-left w-full ${r.actA ? 'cursor-pointer' : 'cursor-default'}">
              <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valA)}</div>
              <div class="text-[10px] text-slate-400 mt-0.5 min-w-0 ${r.subHtmlA ? '' : 'truncate'}" title="${escapeHtml(r.subTitleA !== undefined ? r.subTitleA : (r.subA || ''))}">${r.subHtmlA || escapeHtml(r.subA || '')}</div>
            </button>`;

        const rightCellHtml = r.customSideHtmlB
          ? `<div class="text-right w-full min-w-0">${r.customSideHtmlB}</div>`
          : `<button type="button" ${r.actB ? `onclick="${r.actB}"` : 'disabled'} class="arc-ins-side-btn text-right w-full ${r.actB ? 'cursor-pointer' : 'cursor-default'}">
              <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valB)}</div>
              <div class="text-[10px] text-slate-400 mt-0.5 min-w-0 ${r.subHtmlB ? '' : 'truncate'}" title="${escapeHtml(r.subTitleB !== undefined ? r.subTitleB : (r.subB || ''))}">${r.subHtmlB || escapeHtml(r.subB || '')}</div>
            </button>`;

        return `
          <div class="arc-ins-row grid grid-cols-12 items-center gap-1">
            <div class="col-span-4 min-w-0">${leftCellHtml}</div>
            <div class="col-span-4 text-center flex flex-col items-center justify-center gap-0.5">
              <span class="text-[10.5px] font-bold text-slate-500 leading-tight">${escapeHtml(r.label)}</span>
              ${r.diffHtml}
            </div>
            <div class="col-span-4 min-w-0 text-right">${rightCellHtml}</div>
          </div>
        `;
      }).join('')}
    </div>`;
  }

  function renderReconstructedArchiveInsightPanel() {
    syncInsightModeButtonsUI();
    const wrap = document.getElementById('archiveRecordDuelWrap');
    if (!wrap) return;

    const selA = document.getElementById('cmpYearA');
    const selB = document.getElementById('cmpYearB');
    const yA = Number(selA && selA.value);
    const yB = Number(selB && selB.value);
    if (!Number.isFinite(yA) || !Number.isFinite(yB) || yA < 2000 || yB < 2000) return;

    const effCutoff = (typeof fairCompareEnabled !== 'undefined' && fairCompareEnabled && typeof getEffectiveFairCompareCutoffMonth === 'function')
      ? (getEffectiveFairCompareCutoffMonth('archive') || 12)
      : 12;

    const stA = collectYearAnalytics(yA, effCutoff);
    const stB = collectYearAnalytics(yB, effCutoff);

    // 共通の重なり集計（歌唱曲・コラボ相手）
    const songsOnlyA = [], songsShared = [], songsOnlyB = [];
    stA.uniqueSongsMap.forEach((v, k) => {
      if (stB.uniqueSongsMap.has(k)) songsShared.push([...v.rows, ...stB.uniqueSongsMap.get(k).rows]);
      else songsOnlyA.push(...v.rows);
    });
    stB.uniqueSongsMap.forEach((v, k) => {
      if (!stA.uniqueSongsMap.has(k)) songsOnlyB.push(...v.rows);
    });
    const cntSongOnlyA = Array.from(stA.uniqueSongsMap.keys()).filter(k => !stB.uniqueSongsMap.has(k)).length;
    const cntSongShared = songsShared.length;
    const cntSongOnlyB = Array.from(stB.uniqueSongsMap.keys()).filter(k => !stA.uniqueSongsMap.has(k)).length;
    const unionSongs = cntSongOnlyA + cntSongShared + cntSongOnlyB;
    const songOverlapPct = unionSongs > 0 ? Math.round((cntSongShared / unionSongs) * 100) : 0;

    const collabOnlyA = [], collabShared = [], collabOnlyB = [];
    stA.collabMap.forEach((recA, name) => {
      if (stB.collabMap.has(name)) {
        const recB = stB.collabMap.get(name);
        collabShared.push({ name, cntA: recA.count, cntB: recB.count, cats: new Set([...recA.cats, ...recB.cats]) });
      } else {
        collabOnlyA.push({ name, cntA: recA.count, cntB: 0, isDebut: !stA.priorCollabs.has(name), cats: recA.cats });
      }
    });
    stB.collabMap.forEach((recB, name) => {
      if (!stA.collabMap.has(name)) {
        collabOnlyB.push({ name, cntA: 0, cntB: recB.count, isDebut: !stB.priorCollabs.has(name), cats: recB.cats });
      }
    });
    collabOnlyA.sort((a, b) => b.cntA - a.cntA || a.name.localeCompare(b.name, 'ja'));
    collabShared.sort((a, b) => (b.cntA + b.cntB) - (a.cntA + a.cntB) || a.name.localeCompare(b.name, 'ja'));
    collabOnlyB.sort((a, b) => b.cntB - a.cntB || a.name.localeCompare(b.name, 'ja'));

    _insightDrillStore = {
      stA, stB, yA, yB, effCutoff,
      songsRows: { onlyA: songsOnlyA, shared: songsShared.flat(), onlyB: songsOnlyB },
      collabs: { onlyA: collabOnlyA, shared: collabShared, onlyB: collabOnlyB }
    };

    const spanBadgeHtml = effCutoff < 12
      ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 text-purple-700 font-mono text-[10px] font-bold">1〜${effCutoff}月 同月時点</span>`
      : `<span class="text-[10.5px] font-bold text-slate-400">vs</span>`;

    const headerBarHtml = `
      <div class="flex items-center justify-between gap-2 pb-1.5 sec-divider-b text-xs">
        <span class="font-bold text-rose-600">${yA}年</span>
        ${spanBadgeHtml}
        <span class="font-bold text-sky-600">${yB}年</span>
      </div>`;

    const mode = archiveInsightMode;

    // =======================================================================
    // 1. 配信（hours）
    // =======================================================================
    if (mode === 'hours') {
      const dayDiff = stA.streamDaysCount - stB.streamDaysCount;
      const freqA = stA.streamDaysCount > 0 ? `${(stA.elapsedDays / stA.streamDaysCount).toFixed(1)}日に1日` : '記録なし';
      const freqB = stB.streamDaysCount > 0 ? `${(stB.elapsedDays / stB.streamDaysCount).toFixed(1)}日に1日` : '記録なし';

      const avgSecDiff = stA.avgStreamSec - stB.avgStreamSec;
      const absSecDiff = Math.round(Math.abs(avgSecDiff));
      const secSign = avgSecDiff > 0 ? '+' : '-';
      const avgDiffTxt = absSecDiff >= 3600
        ? `${secSign}${Math.floor(absSecDiff / 3600)}h${String(Math.floor((absSecDiff % 3600) / 60)).padStart(2, '0')}m`
        : `${secSign}${Math.floor(absSecDiff / 60)}m${String(absSecDiff % 60).padStart(2, '0')}s`;

      const fmtLongestSub = (st) => st.longestStream
        ? `${st.toMD(st.longestStream.primary.month, st.longestStream.primary.day)} ${cleanSingleLineField(st.longestStream.primary.title || '')}`
        : '記録なし';
      const fmtStreakSub = (st) => {
        if (!st.bestStreakLen) return '記録なし';
        const sMD = st.bestStreakStart.slice(5).replace('-', '/');
        const eMD = st.bestStreakEnd.slice(5).replace('-', '/');
        return sMD === eMD ? `${sMD} (${st.streakStreams.length}枠)` : `${sMD}〜${eMD} (${st.streakStreams.length}枠)`;
      };

      const longDiffSec = (stA.longestStream ? stA.longestStream.totalSec : 0) - (stB.longestStream ? stB.longestStream.totalSec : 0);
      const longAbsMin = Math.round(Math.abs(longDiffSec) / 60);
      const longSign = longDiffSec > 0 ? '+' : '-';
      const longDiffTxt = longAbsMin >= 60
        ? `${longSign}${Math.floor(longAbsMin / 60)}h${String(longAbsMin % 60).padStart(2, '0')}m`
        : `${longSign}${longAbsMin}m`;

      const streakDiff = stA.bestStreakLen - stB.bestStreakLen;
      const peakHrA = stA.peakMonthSec / 3600;
      const peakHrB = stB.peakMonthSec / 3600;
      const peakHrDiff = peakHrA - peakHrB;

      const rows = [
        {
          label: '配信日数・稼働率',
          valA: `${stA.streamDaysCount}日 (${stA.streamDayRate.toFixed(0)}%)`,
          subA: `${stA.effStreamCnt}枠 · ${freqA}`,
          valB: `${stB.streamDaysCount}日 (${stB.streamDayRate.toFixed(0)}%)`,
          subB: `${stB.effStreamCnt}枠 · ${freqB}`,
          diffHtml: renderDiffPillHtml(dayDiff, `${dayDiff > 0 ? '+' : ''}${dayDiff}日`, true, 0.4),
          actA: stA.rawStreams.length ? "openArcInsightDrill('all_streams', 'A')" : '',
          actB: stB.rawStreams.length ? "openArcInsightDrill('all_streams', 'B')" : ''
        },
        {
          label: '1枠平均配信時間',
          valA: stA.effStreamCnt > 0 ? formatSecToHMS(stA.avgStreamSec) : '-',
          subA: `週平均 ${stA.streamsPerWeek.toFixed(1)}枠`,
          valB: stB.effStreamCnt > 0 ? formatSecToHMS(stB.avgStreamSec) : '-',
          subB: `週平均 ${stB.streamsPerWeek.toFixed(1)}枠`,
          diffHtml: (stA.effStreamCnt > 0 && stB.effStreamCnt > 0) ? renderDiffPillHtml(avgSecDiff, avgDiffTxt, true, 30) : renderEvenPillHtml('-'),
          actA: stA.rawStreams.length ? "openArcInsightDrill('all_streams', 'A')" : '',
          actB: stB.rawStreams.length ? "openArcInsightDrill('all_streams', 'B')" : ''
        },
        {
          label: '最長配信枠',
          valA: stA.longestStream ? formatSecToHMJP(stA.longestStream.totalSec) : '-',
          subA: fmtLongestSub(stA),
          valB: stB.longestStream ? formatSecToHMJP(stB.longestStream.totalSec) : '-',
          subB: fmtLongestSub(stB),
          diffHtml: (stA.longestStream && stB.longestStream) ? renderDiffPillHtml(longDiffSec, longDiffTxt, true, 60) : renderEvenPillHtml('-'),
          actA: stA.longestStream ? "openArcInsightDrill('longest_stream', 'A')" : '',
          actB: stB.longestStream ? "openArcInsightDrill('longest_stream', 'B')" : ''
        },
        {
          label: '最長連続配信',
          valA: stA.bestStreakLen > 0 ? `${stA.bestStreakLen}日連続` : '-',
          subA: fmtStreakSub(stA),
          valB: stB.bestStreakLen > 0 ? `${stB.bestStreakLen}日連続` : '-',
          subB: fmtStreakSub(stB),
          diffHtml: renderDiffPillHtml(streakDiff, `${streakDiff > 0 ? '+' : ''}${streakDiff}日`, true, 0.4),
          actA: stA.bestStreakLen > 0 ? "openArcInsightDrill('streak', 'A')" : '',
          actB: stB.bestStreakLen > 0 ? "openArcInsightDrill('streak', 'B')" : ''
        },
        {
          label: '月間ピーク配信量',
          valA: stA.peakMonthIdx >= 0 ? `${stA.peakMonthIdx + 1}月 (${peakHrA.toFixed(1)}h)` : '-',
          subA: stA.peakMonthIdx >= 0 ? `月間 ${stA.peakMonthCount}枠 · ${stA.peakMonthDays}日稼働` : '記録なし',
          valB: stB.peakMonthIdx >= 0 ? `${stB.peakMonthIdx + 1}月 (${peakHrB.toFixed(1)}h)` : '-',
          subB: stB.peakMonthIdx >= 0 ? `月間 ${stB.peakMonthCount}枠 · ${stB.peakMonthDays}日稼働` : '記録なし',
          diffHtml: (stA.peakMonthIdx >= 0 && stB.peakMonthIdx >= 0) ? renderDiffPillHtml(peakHrDiff, `${peakHrDiff > 0 ? '+' : ''}${peakHrDiff.toFixed(1)}h`, true, 0.08) : renderEvenPillHtml('-'),
          actA: stA.peakMonthIdx >= 0 ? "openArcInsightDrill('peak_month', 'A')" : '',
          actB: stB.peakMonthIdx >= 0 ? "openArcInsightDrill('peak_month', 'B')" : ''
        }
      ];

      wrap.innerHTML = `${headerBarHtml}${renderDuelRowsHtml(rows)}`;
      return;
    }

    // =======================================================================
    // 2. 歌唱曲数（songs）
    // =======================================================================
    if (mode === 'songs') {
      const uniqA = stA.uniqueSongsMap.size;
      const uniqB = stB.uniqueSongsMap.size;
      const uniqDiff = uniqA - uniqB;

      let singAvgDiffHtml = renderEvenPillHtml('-');
      if (stA.avgSongsPerSingingStream !== null && stB.avgSongsPerSingingStream !== null) {
        const sgDiff = stA.avgSongsPerSingingStream - stB.avgSongsPerSingingStream;
        singAvgDiffHtml = renderDiffPillHtml(sgDiff, `${sgDiff > 0 ? '+' : ''}${sgDiff.toFixed(1)}曲`, true, 0.08);
      }

      const maxSongCntA = stA.maxSongsSession ? stA.maxSongsSession.rows.length : 0;
      const maxSongCntB = stB.maxSongsSession ? stB.maxSongsSession.rows.length : 0;
      const maxSongDiff = maxSongCntA - maxSongCntB;
      const debutDiff = stA.debutSongCount - stB.debutSongCount;

      const rows = [
        {
          label: '歌唱ユニーク曲数',
          valA: stA.hasSetlistRecord ? `${uniqA}曲` : '未記録',
          subA: stA.hasSetlistRecord ? `延べ ${stA.validSetlist.length}回歌唱` : 'セトリ未記録',
          valB: stB.hasSetlistRecord ? `${uniqB}曲` : '未記録',
          subB: stB.hasSetlistRecord ? `延べ ${stB.validSetlist.length}回歌唱` : 'セトリ未記録',
          diffHtml: (stA.hasSetlistRecord && stB.hasSetlistRecord) ? renderDiffPillHtml(uniqDiff, `${uniqDiff > 0 ? '+' : ''}${uniqDiff}曲`, true, 0.4) : renderEvenPillHtml('-'),
          actA: uniqA > 0 ? "openArcInsightDrill('all_unique_songs', 'A')" : '',
          actB: uniqB > 0 ? "openArcInsightDrill('all_unique_songs', 'B')" : ''
        },
        {
          label: '歌枠1回あたり曲数',
          valA: stA.avgSongsPerSingingStream !== null ? `${stA.avgSongsPerSingingStream.toFixed(1)}曲/枠` : (stA.hasSetlistRecord ? '-' : '未記録'),
          subA: stA.singSessionCnt > 0 ? `歌枠セトリ ${stA.singSessionCnt}枠` : '対象枠なし',
          valB: stB.avgSongsPerSingingStream !== null ? `${stB.avgSongsPerSingingStream.toFixed(1)}曲/枠` : (stB.hasSetlistRecord ? '-' : '未記録'),
          subB: stB.singSessionCnt > 0 ? `歌枠セトリ ${stB.singSessionCnt}枠` : '対象枠なし',
          diffHtml: singAvgDiffHtml,
          actA: stA.singSessionCnt > 0 ? "openArcInsightDrill('sing_sessions', 'A')" : '',
          actB: stB.singSessionCnt > 0 ? "openArcInsightDrill('sing_sessions', 'B')" : ''
        },
        {
          label: '1枠の最多歌唱曲数',
          valA: stA.maxSongsSession ? `${maxSongCntA}曲` : (stA.hasSetlistRecord ? '-' : '未記録'),
          subA: stA.maxSongsSession ? `${stA.toMD(stA.maxSongsSession.month, stA.maxSongsSession.day)} ${stA.maxSongsSession.title}` : '記録なし',
          valB: stB.maxSongsSession ? `${maxSongCntB}曲` : (stB.hasSetlistRecord ? '-' : '未記録'),
          subB: stB.maxSongsSession ? `${stB.toMD(stB.maxSongsSession.month, stB.maxSongsSession.day)} ${stB.maxSongsSession.title}` : '記録なし',
          diffHtml: (stA.maxSongsSession && stB.maxSongsSession) ? renderDiffPillHtml(maxSongDiff, `${maxSongDiff > 0 ? '+' : ''}${maxSongDiff}曲`, true, 0.4) : renderEvenPillHtml('-'),
          actA: stA.maxSongsSession ? "openArcInsightDrill('max_songs_session', 'A')" : '',
          actB: stB.maxSongsSession ? "openArcInsightDrill('max_songs_session', 'B')" : ''
        },
        {
          label: '初披露曲数',
          valA: stA.hasSetlistRecord ? `${stA.debutSongCount}曲` : '未記録',
          subA: uniqA > 0 ? `ユニーク曲の ${Math.round((stA.debutSongCount / uniqA) * 100)}%` : '-',
          valB: stB.hasSetlistRecord ? `${stB.debutSongCount}曲` : '未記録',
          subB: uniqB > 0 ? `ユニーク曲の ${Math.round((stB.debutSongCount / uniqB) * 100)}%` : '-',
          diffHtml: (stA.hasSetlistRecord && stB.hasSetlistRecord) ? renderDiffPillHtml(debutDiff, `${debutDiff > 0 ? '+' : ''}${debutDiff}曲`, true, 0.4) : renderEvenPillHtml('-'),
          actA: stA.debutSongRows.length > 0 ? "openArcInsightDrill('debut_songs', 'A')" : '',
          actB: stB.debutSongRows.length > 0 ? "openArcInsightDrill('debut_songs', 'B')" : ''
        }
      ];

      const unrecNoteHtml = (!stA.hasSetlistRecord || !stB.hasSetlistRecord)
        ? `<div class="mt-1.5 px-2 py-1 rounded-[3px] arc-unrec-note text-[10.5px]">※ ${!stA.hasSetlistRecord && !stB.hasSetlistRecord ? '両年とも' : (!stA.hasSetlistRecord ? `${yA}年は` : `${yB}年は`)}セットリスト未記録のため参考値です</div>`
        : '';

      wrap.innerHTML = `${headerBarHtml}${renderDuelRowsHtml(rows)}
        <div class="pt-2 mt-1 sec-divider-t">
          <div class="grid grid-cols-3 gap-2 text-center">
            <button type="button" ${cntSongOnlyA > 0 ? `onclick="openArcInsightDrill('songs_onlyA', 'A')"` : 'disabled'} class="arc-overlap-card arc-overlap-a ${cntSongOnlyA > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-rose-600">${yA}のみ歌唱</div>
              <div class="text-xs sm:text-sm font-bold font-mono text-slate-900 mt-0.5">${cntSongOnlyA}<span class="text-[10px] font-sans ml-0.5">曲</span></div>
            </button>
            <button type="button" ${cntSongShared > 0 ? `onclick="openArcInsightDrill('songs_shared', 'AB')"` : 'disabled'} class="arc-overlap-card arc-overlap-shared ${cntSongShared > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-purple-700">両年とも歌唱</div>
              <div class="text-xs sm:text-sm font-bold font-mono text-slate-900 mt-0.5">${cntSongShared}<span class="text-[10px] font-sans ml-0.5">曲</span> <span class="text-[9.5px] font-normal text-slate-500">(${songOverlapPct}%)</span></div>
            </button>
            <button type="button" ${cntSongOnlyB > 0 ? `onclick="openArcInsightDrill('songs_onlyB', 'B')"` : 'disabled'} class="arc-overlap-card arc-overlap-b ${cntSongOnlyB > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-sky-600">${yB}のみ歌唱</div>
              <div class="text-xs sm:text-sm font-bold font-mono text-slate-900 mt-0.5">${cntSongOnlyB}<span class="text-[10px] font-sans ml-0.5">曲</span></div>
            </button>
          </div>
          ${unrecNoteHtml}
        </div>`;
      return;
    }

    // =======================================================================
    // 3. イベント（events）
    // =======================================================================
    if (mode === 'events') {
      const mainDiff = stA.mainStageEvents.length - stB.mainStageEvents.length;
      const evPartnerCntA = stA.eventPartnersSorted.length;
      const evPartnerCntB = stB.eventPartnersSorted.length;
      const evPartnerDiff = evPartnerCntA - evPartnerCntB;
      const liveSongDiff = stA.liveSongsCnt - stB.liveSongsCnt;
      const peakEvDiff = stA.peakEventMonth.count - stB.peakEventMonth.count;

      const buildEvPartnersSideHtml = (st, side) => {
        const cnt = st.eventPartnersSorted.length;
        const alignCls = side === 'B' ? 'text-right' : 'text-left';
        if (!cnt) {
          return `<div class="${alignCls}">
            <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">0名</div>
            <div class="text-[10px] text-slate-400 truncate mt-0.5">共演イベントなし</div>
          </div>`;
        }
        const topNames = st.eventPartnersSorted.slice(0, 2).map(x => renderPartnerNameBtnHtml(side, x[0], 'font-semibold text-slate-500')).join('・');
        const moreBtn = cnt > 2
          ? ` <button type="button" onclick="openArcInsightDrill('events_collab', '${side}')" class="arc-ins-name-btn text-slate-400">ほか</button>`
          : '';
        return `<div class="${alignCls}">
          <div><button type="button" onclick="openArcInsightDrill('events_collab', '${side}')" class="arc-ins-name-btn text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${cnt}名</button></div>
          <div class="text-[10px] text-slate-400 truncate mt-0.5">${st.collabEvents.length}公演 · ${topNames}${moreBtn}</div>
        </div>`;
      };

      const peakEvSubA = formatPeakItemsSubInfo(stA.peakEventMonth.items, '件', false);
      const peakEvSubB = formatPeakItemsSubInfo(stB.peakEventMonth.items, '件', true);

      const rows = [
        {
          label: 'ライブ・出演 (特典会除)',
          valA: `${stA.mainStageEvents.length}回`,
          subA: `全${stA.events.length}回 (特典会 ${stA.tokutenEvents.length}回)`,
          valB: `${stB.mainStageEvents.length}回`,
          subB: `全${stB.events.length}回 (特典会 ${stB.tokutenEvents.length}回)`,
          diffHtml: renderDiffPillHtml(mainDiff, `${mainDiff > 0 ? '+' : ''}${mainDiff}回`, true, 0.4),
          actA: stA.mainStageEvents.length ? "openArcInsightDrill('events_main', 'A')" : (stA.events.length ? "openArcInsightDrill('events_all', 'A')" : ''),
          actB: stB.mainStageEvents.length ? "openArcInsightDrill('events_main', 'B')" : (stB.events.length ? "openArcInsightDrill('events_all', 'B')" : '')
        },
        {
          label: 'イベント共演人数',
          customSideHtmlA: buildEvPartnersSideHtml(stA, 'A'),
          customSideHtmlB: buildEvPartnersSideHtml(stB, 'B'),
          diffHtml: renderDiffPillHtml(evPartnerDiff, `${evPartnerDiff > 0 ? '+' : ''}${evPartnerDiff}名`, true, 0.4)
        },
        {
          label: 'LIVE歌唱セトリ記録',
          valA: stA.liveSongsCnt > 0 ? `${stA.liveSongsCnt}曲` : '-',
          subA: stA.liveSessionCnt > 0 ? `LIVEセトリ ${stA.liveSessionCnt}公演` : 'セトリ記録なし',
          valB: stB.liveSongsCnt > 0 ? `${stB.liveSongsCnt}曲` : '-',
          subB: stB.liveSessionCnt > 0 ? `LIVEセトリ ${stB.liveSessionCnt}公演` : 'セトリ記録なし',
          diffHtml: (stA.liveSongsCnt > 0 || stB.liveSongsCnt > 0) ? renderDiffPillHtml(liveSongDiff, `${liveSongDiff > 0 ? '+' : ''}${liveSongDiff}曲`, true, 0.4) : renderEvenPillHtml('-'),
          actA: stA.liveSongsCnt > 0 ? "openArcInsightDrill('live_sessions', 'A')" : '',
          actB: stB.liveSongsCnt > 0 ? "openArcInsightDrill('live_sessions', 'B')" : ''
        },
        {
          label: '月間ピーク開催数',
          valA: stA.peakEventMonth.monthIdx >= 0 ? `${stA.peakEventMonth.monthIdx + 1}月 (${stA.peakEventMonth.count}回)` : '-',
          subHtmlA: peakEvSubA.html,
          subTitleA: peakEvSubA.tooltip,
          valB: stB.peakEventMonth.monthIdx >= 0 ? `${stB.peakEventMonth.monthIdx + 1}月 (${stB.peakEventMonth.count}回)` : '-',
          subHtmlB: peakEvSubB.html,
          subTitleB: peakEvSubB.tooltip,
          diffHtml: (stA.peakEventMonth.count > 0 || stB.peakEventMonth.count > 0) ? renderDiffPillHtml(peakEvDiff, `${peakEvDiff > 0 ? '+' : ''}${peakEvDiff}回`, true, 0.4) : renderEvenPillHtml('-'),
          actA: stA.peakEventMonth.items.length ? "openArcInsightDrill('events_peak', 'A')" : '',
          actB: stB.peakEventMonth.items.length ? "openArcInsightDrill('events_peak', 'B')" : ''
        }
      ];

      wrap.innerHTML = `${headerBarHtml}${renderDuelRowsHtml(rows)}`;
      return;
    }

    // =======================================================================
    // 4. Full動画（full — Musicクリエイター行を削除 ＆ ピーク月は複数曲＋他N本表示）
    // =======================================================================
    if (mode === 'full') {
      let fullIvDiffHtml = renderEvenPillHtml('-');
      if (stA.fullIntervalDays !== null && stB.fullIntervalDays !== null) {
        const ivDiff = stA.fullIntervalDays - stB.fullIntervalDays;
        const ivTxt = ivDiff < 0 ? `${Math.abs(ivDiff).toFixed(1)}日短縮` : `+${ivDiff.toFixed(1)}日`;
        fullIvDiffHtml = renderDiffPillHtml(ivDiff, ivTxt, false, 0.08);
      }

      const soloDiff = stA.soloFullVids.length - stB.soloFullVids.length;
      const colFullDiff = stA.collabFullVids.length - stB.collabFullVids.length;
      const peakFullDiff = stA.peakFullMonth.count - stB.peakFullMonth.count;

      const divMA = computeSafeMonthDivisor(yA, effCutoff);
      const divMB = computeSafeMonthDivisor(yB, effCutoff);

      const buildCollabFullSideHtml = (st, side) => {
        const cnt = st.collabFullVids.length;
        const pList = st.fullPartnersSorted;
        const alignCls = side === 'B' ? 'text-right' : 'text-left';
        if (!cnt) {
          return `<div class="${alignCls}">
            <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">0本</div>
            <div class="text-[10px] text-slate-400 truncate mt-0.5">共演なし</div>
          </div>`;
        }
        const namesHtml = pList.slice(0, 2).map(x => renderPartnerNameBtnHtml(side, x[0], 'font-semibold text-slate-500')).join('・');
        const subInner = pList.length
          ? `共演 ${pList.length}名 (${namesHtml}${pList.length > 2 ? ' ほか' : ''})`
          : '共演あり';
        return `<div class="${alignCls}">
          <div><button type="button" onclick="openArcInsightDrill('full_collab', '${side}')" class="arc-ins-name-btn text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${cnt}本</button></div>
          <div class="text-[10px] text-slate-400 truncate mt-0.5">${subInner}</div>
        </div>`;
      };

      const peakFullSubA = formatPeakItemsSubInfo(stA.peakFullMonth.items, '本', false);
      const peakFullSubB = formatPeakItemsSubInfo(stB.peakFullMonth.items, '本', true);

      const rows = [
        {
          label: 'Full投稿ペース',
          valA: stA.fullIntervalDays !== null ? `${stA.fullIntervalDays.toFixed(1)}日に1本` : '投稿なし',
          subA: `計${stA.fullVids.length}本 (月平均 ${(stA.fullVids.length / divMA).toFixed(1)}本)`,
          valB: stB.fullIntervalDays !== null ? `${stB.fullIntervalDays.toFixed(1)}日に1本` : '投稿なし',
          subB: `計${stB.fullVids.length}本 (月平均 ${(stB.fullVids.length / divMB).toFixed(1)}本)`,
          diffHtml: fullIvDiffHtml,
          actA: stA.fullVids.length ? "openArcInsightDrill('full_all', 'A')" : '',
          actB: stB.fullVids.length ? "openArcInsightDrill('full_all', 'B')" : ''
        },
        {
          label: 'ソロ作品数',
          valA: `${stA.soloFullVids.length}本`,
          subA: stA.fullVids.length ? `比率 ${Math.round((stA.soloFullVids.length / stA.fullVids.length) * 100)}%${stA.origFullVids.length ? ` · Orig ${stA.origFullVids.length}本` : ''}` : '-',
          valB: `${stB.soloFullVids.length}本`,
          subB: stB.fullVids.length ? `比率 ${Math.round((stB.soloFullVids.length / stB.fullVids.length) * 100)}%${stB.origFullVids.length ? ` · Orig ${stB.origFullVids.length}本` : ''}` : '-',
          diffHtml: renderDiffPillHtml(soloDiff, `${soloDiff > 0 ? '+' : ''}${soloDiff}本`, true, 0.4),
          actA: stA.soloFullVids.length ? "openArcInsightDrill('full_solo', 'A')" : '',
          actB: stB.soloFullVids.length ? "openArcInsightDrill('full_solo', 'B')" : ''
        },
        {
          label: 'コラボFull作品数',
          customSideHtmlA: buildCollabFullSideHtml(stA, 'A'),
          customSideHtmlB: buildCollabFullSideHtml(stB, 'B'),
          diffHtml: renderDiffPillHtml(colFullDiff, `${colFullDiff > 0 ? '+' : ''}${colFullDiff}本`, true, 0.4)
        },
        {
          label: '月間ピーク投稿数',
          valA: stA.peakFullMonth.monthIdx >= 0 ? `${stA.peakFullMonth.monthIdx + 1}月 (${stA.peakFullMonth.count}本)` : '-',
          subHtmlA: peakFullSubA.html,
          subTitleA: peakFullSubA.tooltip,
          valB: stB.peakFullMonth.monthIdx >= 0 ? `${stB.peakFullMonth.monthIdx + 1}月 (${stB.peakFullMonth.count}本)` : '-',
          subHtmlB: peakFullSubB.html,
          subTitleB: peakFullSubB.tooltip,
          diffHtml: (stA.peakFullMonth.count > 0 || stB.peakFullMonth.count > 0) ? renderDiffPillHtml(peakFullDiff, `${peakFullDiff > 0 ? '+' : ''}${peakFullDiff}本`, true, 0.4) : renderEvenPillHtml('-'),
          actA: stA.peakFullMonth.items.length ? "openArcInsightDrill('full_peak', 'A')" : '',
          actB: stB.peakFullMonth.items.length ? "openArcInsightDrill('full_peak', 'B')" : ''
        }
      ];

      wrap.innerHTML = `${headerBarHtml}${renderDuelRowsHtml(rows)}`;
      return;
    }

    // =======================================================================
    // 5. Short動画（short — X以外の投稿本数 ＆ Xのみ投稿本数 ＆ ピーク月複数曲表示）
    // =======================================================================
    if (mode === 'short') {
      let shortIvDiffHtml = renderEvenPillHtml('-');
      if (stA.shortIntervalDays !== null && stB.shortIntervalDays !== null) {
        const ivDiff = stA.shortIntervalDays - stB.shortIntervalDays;
        const ivTxt = ivDiff < 0 ? `${Math.abs(ivDiff).toFixed(1)}日短縮` : `+${ivDiff.toFixed(1)}日`;
        shortIvDiffHtml = renderDiffPillHtml(ivDiff, ivTxt, false, 0.08);
      }

      const nonXCntA = stA.shortVids.length;
      const nonXCntB = stB.shortVids.length;
      const nonXDiff = nonXCntA - nonXCntB;

      const xOnlyCntA = stA.xOnlyShortVids.length;
      const xOnlyCntB = stB.xOnlyShortVids.length;
      const xOnlyDiff = xOnlyCntA - xOnlyCntB;

      const allShortCntA = nonXCntA + xOnlyCntA;
      const allShortCntB = nonXCntB + xOnlyCntB;

      const peakShortDiff = stA.peakShortMonth.count - stB.peakShortMonth.count;

      const divMA = computeSafeMonthDivisor(yA, effCutoff);
      const divMB = computeSafeMonthDivisor(yB, effCutoff);

      const peakShortSubA = formatPeakItemsSubInfo(stA.peakShortMonth.items, '本', false);
      const peakShortSubB = formatPeakItemsSubInfo(stB.peakShortMonth.items, '本', true);

      const rows = [
        {
          label: 'Short投稿ペース',
          valA: stA.shortIntervalDays !== null ? `${stA.shortIntervalDays.toFixed(1)}日に1本` : '投稿なし',
          subA: `計${nonXCntA}本 (月平均 ${(nonXCntA / divMA).toFixed(1)}本)`,
          valB: stB.shortIntervalDays !== null ? `${stB.shortIntervalDays.toFixed(1)}日に1本` : '投稿なし',
          subB: `計${nonXCntB}本 (月平均 ${(nonXCntB / divMB).toFixed(1)}本)`,
          diffHtml: shortIvDiffHtml,
          actA: nonXCntA > 0 ? "openArcInsightDrill('short_all', 'A')" : '',
          actB: nonXCntB > 0 ? "openArcInsightDrill('short_all', 'B')" : ''
        },
        {
          label: 'X以外の投稿',
          valA: `${nonXCntA}本`,
          subA: allShortCntA > 0 ? `全${allShortCntA}本中 ${Math.round((nonXCntA / allShortCntA) * 100)}% (YouTube等)` : '-',
          valB: `${nonXCntB}本`,
          subB: allShortCntB > 0 ? `全${allShortCntB}本中 ${Math.round((nonXCntB / allShortCntB) * 100)}% (YouTube等)` : '-',
          diffHtml: renderDiffPillHtml(nonXDiff, `${nonXDiff > 0 ? '+' : ''}${nonXDiff}本`, true, 0.4),
          actA: nonXCntA > 0 ? "openArcInsightDrill('short_all', 'A')" : '',
          actB: nonXCntB > 0 ? "openArcInsightDrill('short_all', 'B')" : ''
        },
        {
          label: 'Xのみ投稿',
          valA: `${xOnlyCntA}本`,
          subA: xOnlyCntA > 0 ? `全${allShortCntA}本中 ${Math.round((xOnlyCntA / allShortCntA) * 100)}%` : '投稿なし',
          valB: `${xOnlyCntB}本`,
          subB: xOnlyCntB > 0 ? `全${allShortCntB}本中 ${Math.round((xOnlyCntB / allShortCntB) * 100)}%` : '投稿なし',
          diffHtml: renderDiffPillHtml(xOnlyDiff, `${xOnlyDiff > 0 ? '+' : ''}${xOnlyDiff}本`, true, 0.4),
          actA: xOnlyCntA > 0 ? "openArcInsightDrill('short_xonly', 'A')" : '',
          actB: xOnlyCntB > 0 ? "openArcInsightDrill('short_xonly', 'B')" : ''
        },
        {
          label: '月間ピーク投稿数',
          valA: stA.peakShortMonth.monthIdx >= 0 ? `${stA.peakShortMonth.monthIdx + 1}月 (${stA.peakShortMonth.count}本)` : '-',
          subHtmlA: peakShortSubA.html,
          subTitleA: peakShortSubA.tooltip,
          valB: stB.peakShortMonth.monthIdx >= 0 ? `${stB.peakShortMonth.monthIdx + 1}月 (${stB.peakShortMonth.count}本)` : '-',
          subHtmlB: peakShortSubB.html,
          subTitleB: peakShortSubB.tooltip,
          diffHtml: (stA.peakShortMonth.count > 0 || stB.peakShortMonth.count > 0) ? renderDiffPillHtml(peakShortDiff, `${peakShortDiff > 0 ? '+' : ''}${peakShortDiff}本`, true, 0.4) : renderEvenPillHtml('-'),
          actA: stA.peakShortMonth.items.length ? "openArcInsightDrill('short_peak', 'A')" : '',
          actB: stB.peakShortMonth.items.length ? "openArcInsightDrill('short_peak', 'B')" : ''
        }
      ];

      wrap.innerHTML = `${headerBarHtml}${renderDuelRowsHtml(rows)}`;
      return;
    }

    // =======================================================================
    // 6. コラボ（collab — 同数同一1位対応 ＆ 名前クリックでその年のコラボ内容モーダル表示）
    // =======================================================================
    const worksCntA = stA.collabWorksRecords.length;
    const worksCntB = stB.collabWorksRecords.length;
    const worksDiff = worksCntA - worksCntB;

    const partnerCntA = stA.collabMap.size;
    const partnerCntB = stB.collabMap.size;
    const partnerDiff = partnerCntA - partnerCntB;

    const debutPartnerCntA = stA.debutCollabPartners.length;
    const debutPartnerCntB = stB.debutCollabPartners.length;
    const debutPartnerDiff = debutPartnerCntA - debutPartnerCntB;

    const topPA = stA.collabPartnersSorted[0] || null;
    const topPB = stB.collabPartnersSorted[0] || null;
    const topDiff = (topPA ? topPA.count : 0) - (topPB ? topPB.count : 0);

    const fmtCatBreakdown = (st) => {
      const c = st.collabByCatCnt;
      return [
        c.stream ? `配信${c.stream}` : '',
        c.video ? `動画${c.video}` : '',
        c.event ? `Event${c.event}` : '',
        c.release ? `Rel${c.release}` : '',
        c.youtube ? `YT${c.youtube}` : ''
      ].filter(Boolean).join(' · ') || '記録なし';
    };

    const buildDebutCollabSideHtml = (st, side) => {
      const list = st.debutCollabPartners || [];
      const cnt = list.length;
      const alignCls = side === 'B' ? 'text-right' : 'text-left';
      if (!cnt) {
        return `<div class="${alignCls}">
          <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">0名</div>
          <div class="text-[10px] text-slate-400 truncate mt-0.5">該当なし</div>
        </div>`;
      }
      const namesHtml = list.slice(0, 2).map(x => renderPartnerNameBtnHtml(side, x.name, 'font-semibold text-slate-500')).join('・');
      const moreHtml = cnt > 2
        ? ` <button type="button" onclick="openArcInsightDrill('collab_debut', '${side}')" class="arc-ins-name-btn text-slate-400">ほか</button>`
        : '';
      return `<div class="${alignCls}">
        <div><button type="button" onclick="openArcInsightDrill('collab_debut', '${side}')" class="arc-ins-name-btn text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${cnt}名</button></div>
        <div class="text-[10px] text-slate-400 truncate mt-0.5">${namesHtml}${moreHtml}</div>
      </div>`;
    };

    const buildTopCollabPartnerSideHtml = (st, side) => {
      const sorted = st.collabPartnersSorted || [];
      const alignCls = side === 'B' ? 'text-right' : 'text-left';
      if (!sorted.length) {
        return `<div class="${alignCls}">
          <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">-</div>
          <div class="text-[10px] text-slate-400 truncate mt-0.5">記録なし</div>
        </div>`;
      }

      const maxCnt = sorted[0].count;
      const topTied = sorted.filter(p => p.count === maxCnt);
      const isTiedFirst = topTied.length >= 2;

      const shownFirst = topTied.slice(0, 3);
      const firstNamesHtml = shownFirst
        .map(p => renderPartnerNameBtnHtml(side, p.name, 'font-bold text-slate-900'))
        .join('<span class="text-slate-400 font-normal">・</span>');
      const extraFirstHtml = topTied.length > 3
        ? ` <button type="button" onclick="openArcInsightDrill('collab_all_partners', '${side}')" class="arc-ins-name-btn text-[11px] font-semibold text-purple-700">他${topTied.length - 3}名</button>`
        : '';

      // 次点グループ（1位が2名同数なら次は3位、1名なら2位）
      const nextIdx = topTied.length;
      let subLineHtml = '-';
      if (nextIdx < sorted.length) {
        const nextRank = nextIdx + 1;
        const nextCnt = sorted[nextIdx].count;
        const nextTied = sorted.filter(p => p.count === nextCnt);
        const shownNext = nextTied.slice(0, 2)
          .map(p => renderPartnerNameBtnHtml(side, p.name, 'font-semibold text-slate-500'))
          .join('・');
        const extraNext = nextTied.length > 2 ? ` 他${nextTied.length - 2}名` : '';
        const tiePrefix = isTiedFirst ? '<span class="font-bold text-purple-700">同一1位</span> · ' : '';
        subLineHtml = `${tiePrefix}${nextRank}位: ${shownNext}${escapeHtml(extraNext)} (${nextCnt}件)`;
      } else if (isTiedFirst) {
        subLineHtml = `<span class="font-bold text-purple-700">同一1位 (${topTied.length}名)</span>`;
      }

      return `<div class="${alignCls}">
        <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-snug break-words">
          ${firstNamesHtml}${extraFirstHtml} <span class="whitespace-nowrap">(${maxCnt}件)</span>
        </div>
        <div class="text-[10px] text-slate-400 truncate mt-0.5">${subLineHtml}</div>
      </div>`;
    };

    const collabRows = [
      {
        label: '総コラボ件数',
        valA: `${worksCntA}件`,
        subA: fmtCatBreakdown(stA),
        valB: `${worksCntB}件`,
        subB: fmtCatBreakdown(stB),
        diffHtml: renderDiffPillHtml(worksDiff, `${worksDiff > 0 ? '+' : ''}${worksDiff}件`, true, 0.4),
        actA: worksCntA > 0 ? "openArcInsightDrill('collab_works', 'A')" : '',
        actB: worksCntB > 0 ? "openArcInsightDrill('collab_works', 'B')" : ''
      },
      {
        label: '共演ユニーク人数',
        valA: `${partnerCntA}名`,
        subA: partnerCntA > 0 ? `初共演 ${debutPartnerCntA}名 (${Math.round((debutPartnerCntA / partnerCntA) * 100)}%)` : '-',
        valB: `${partnerCntB}名`,
        subB: partnerCntB > 0 ? `初共演 ${debutPartnerCntB}名 (${Math.round((debutPartnerCntB / partnerCntB) * 100)}%)` : '-',
        diffHtml: renderDiffPillHtml(partnerDiff, `${partnerDiff > 0 ? '+' : ''}${partnerDiff}名`, true, 0.4),
        actA: partnerCntA > 0 ? "openArcInsightDrill('collab_all_partners', 'A')" : '',
        actB: partnerCntB > 0 ? "openArcInsightDrill('collab_all_partners', 'B')" : ''
      },
      {
        label: '初共演の人数',
        customSideHtmlA: buildDebutCollabSideHtml(stA, 'A'),
        customSideHtmlB: buildDebutCollabSideHtml(stB, 'B'),
        diffHtml: renderDiffPillHtml(debutPartnerDiff, `${debutPartnerDiff > 0 ? '+' : ''}${debutPartnerDiff}名`, true, 0.4)
      },
      {
        label: '最多コラボ相手',
        customSideHtmlA: buildTopCollabPartnerSideHtml(stA, 'A'),
        customSideHtmlB: buildTopCollabPartnerSideHtml(stB, 'B'),
        diffHtml: (topPA && topPB) ? renderDiffPillHtml(topDiff, `${topDiff > 0 ? '+' : ''}${topDiff}件`, true, 0.4) : renderEvenPillHtml('-')
      }
    ];

    wrap.innerHTML = `${headerBarHtml}${renderDuelRowsHtml(collabRows)}
      <div class="pt-2 mt-1 sec-divider-t">
        <div class="grid grid-cols-3 gap-2 text-center">
          <button type="button" ${collabOnlyA.length > 0 ? `onclick="openArcInsightDrill('collab_onlyA', 'A')"` : 'disabled'} class="arc-overlap-card arc-overlap-a ${collabOnlyA.length > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
            <div class="text-[10px] font-bold text-rose-600">${yA}のみ共演</div>
            <div class="text-xs sm:text-sm font-bold font-mono text-slate-900 mt-0.5">${collabOnlyA.length}<span class="text-[10px] font-sans ml-0.5">名</span></div>
          </button>
          <button type="button" ${collabShared.length > 0 ? `onclick="openArcInsightDrill('collab_shared', 'AB')"` : 'disabled'} class="arc-overlap-card arc-overlap-shared ${collabShared.length > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
            <div class="text-[10px] font-bold text-purple-700">両年とも共演</div>
            <div class="text-xs sm:text-sm font-bold font-mono text-slate-900 mt-0.5">${collabShared.length}<span class="text-[10px] font-sans ml-0.5">名</span></div>
          </button>
          <button type="button" ${collabOnlyB.length > 0 ? `onclick="openArcInsightDrill('collab_onlyB', 'B')"` : 'disabled'} class="arc-overlap-card arc-overlap-b ${collabOnlyB.length > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
            <div class="text-[10px] font-bold text-sky-600">${yB}のみ共演</div>
            <div class="text-xs sm:text-sm font-bold font-mono text-slate-900 mt-0.5">${collabOnlyB.length}<span class="text-[10px] font-sans ml-0.5">名</span></div>
          </button>
        </div>
      </div>`;
  }

  const COLLAB_MODAL_CAT_DEFS = [
    { key: 'stream',  label: '配信',      shortLabel: '配信',      color: '#7c3aed' },
    { key: 'event',   label: 'イベント',  shortLabel: 'イベント',  color: '#e11d48' },
    { key: 'full',    label: 'Full動画',  shortLabel: 'Full',      color: '#6d28d9' },
    { key: 'short',   label: 'Short動画', shortLabel: 'Short',     color: '#2563eb' },
    { key: 'release', label: 'リリース',  shortLabel: 'Release',   color: '#c026d3' },
    { key: 'youtube', label: 'Youtube',   shortLabel: 'Youtube',   color: '#475569' }
  ];

  function resolveRecordThumbSrc(kind, rawItem) {
    if (!rawItem || typeof rawItem !== 'object') return '';
    if (kind === 'release') {
      return String(rawItem.thumb || rawItem.thumbUrl || '').trim();
    }
    if (kind === 'full' || kind === 'short' || kind === 'youtube') {
      const direct = String(rawItem.thumbUrl || rawItem.thumb || '').trim();
      if (typeof getVideoThumbnailInfo === 'function') {
        try {
          const inf = getVideoThumbnailInfo(rawItem.url || '', direct);
          if (inf && inf.thumbUrl) return String(inf.thumbUrl).trim();
        } catch (e) {}
      }
      return direct;
    }
    // stream / event / record / notice
    const direct = String(rawItem.thumb || rawItem.thumbUrl || '').trim();
    if (direct) return direct;
    if (kind === 'stream' && rawItem.linkId && typeof appData === 'object' && appData && Array.isArray(appData.streams)) {
      const sib = appData.streams.find(s => s && s.linkId === rawItem.linkId && String(s.thumb || '').trim());
      if (sib) return String(sib.thumb).trim();
    }
    if (rawItem.url && typeof getVideoThumbnailInfo === 'function') {
      try {
        const inf = getVideoThumbnailInfo(rawItem.url, '');
        if (inf && inf.thumbUrl) return String(inf.thumbUrl).trim();
      } catch (e) {}
    }
    return '';
  }

  function renderRecordModalThumbHtml(kind, rawItem, cleanTitle, fallbackLabel = '') {
    const title = cleanSingleLineField(cleanTitle || (rawItem && rawItem.title) || '');
    const uid = (rawItem && rawItem._uid) || '';
    const thumbPos = (rawItem && rawItem.thumbPos) || '50% 50%';
    const posStyle = (thumbPos && typeof normalizeThumbPos === 'function')
      ? `object-position:${normalizeThumbPos(thumbPos)};`
      : (thumbPos ? `object-position:${escapeHtml(thumbPos)};` : '');
    const src = resolveRecordThumbSrc(kind, rawItem);

    if (kind === 'release') {
      if (src) {
        if (typeof renderCalModalReleaseThumbHtml === 'function') {
          try {
            const h = renderCalModalReleaseThumbHtml(src, title, thumbPos, uid, '');
            if (h && /<img\b/i.test(h)) return h;
          } catch (e) {}
        }
        return `<div class="modal-thumb-sharp modal-thumb-release-sq"><img src="${escapeHtml(src)}" alt="${escapeHtml(title)}" loading="lazy" referrerpolicy="no-referrer" style="${posStyle}" class="w-full h-full object-cover" onerror="this.parentElement.style.visibility='hidden'" /></div>`;
      }
      return `<div class="modal-thumb-sharp modal-thumb-fallback-box">${escapeHtml(fallbackLabel || 'Release')}</div>`;
    }

    if (kind === 'full' || kind === 'short' || kind === 'youtube') {
      if (src && typeof renderVideoThumbHtml === 'function') {
        try {
          const h = renderVideoThumbHtml((rawItem && rawItem.url) || '', title, (rawItem && (rawItem.thumbUrl || rawItem.thumb)) || src, thumbPos, uid);
          if (h && /<img\b/i.test(h)) return h;
        } catch (e) {}
      }
      if (src && typeof renderStreamThumbHtml === 'function') {
        try {
          const h = renderStreamThumbHtml(src, title, thumbPos, uid);
          if (h && /<img\b/i.test(h)) return h;
        } catch (e) {}
      }
      if (src) {
        return `<div class="modal-thumb-sharp w-20 aspect-video bg-slate-100 overflow-hidden shrink-0"><img src="${escapeHtml(src)}" alt="${escapeHtml(title)}" loading="lazy" referrerpolicy="no-referrer" style="${posStyle}" class="w-full h-full object-cover" onerror="this.parentElement.style.visibility='hidden'" /></div>`;
      }
      return `<div class="modal-thumb-sharp modal-thumb-fallback-box">${escapeHtml(fallbackLabel || (kind === 'short' ? 'Short' : (kind === 'full' ? 'Full' : 'Video')))}</div>`;
    }

    // stream / event / record / notice
    if (src && typeof renderStreamThumbHtml === 'function') {
      try {
        const h = renderStreamThumbHtml(src, title, thumbPos, uid);
        if (h && /<img\b/i.test(h)) return h;
      } catch (e) {}
    }
    if (src) {
      return `<div class="modal-thumb-sharp w-20 aspect-video bg-slate-100 overflow-hidden shrink-0"><img src="${escapeHtml(src)}" alt="${escapeHtml(title)}" loading="lazy" referrerpolicy="no-referrer" style="${posStyle}" class="w-full h-full object-cover" onerror="this.parentElement.style.visibility='hidden'" /></div>`;
    }
    return `<div class="modal-thumb-sharp modal-thumb-fallback-box">${escapeHtml(fallbackLabel || (kind === 'event' ? 'Event' : 'Stream'))}</div>`;
  }

  function resolveCollabWorkSubBadgeHtml(w) {
    const raw = (w && w.raw) || {};
    const kind = (w && w.kind) || 'stream';
    let label = w.cat || '';
    let color = '#7c3aed';

    if (kind === 'stream') {
      const tags = Array.isArray(raw.tags) && raw.tags.length ? raw.tags : ['配信'];
      label = tags[0] || '配信';
      color = typeof getStreamCatColor === 'function' ? getStreamCatColor(label) : '#7c3aed';
    } else if (kind === 'event') {
      label = cleanSingleLineField(raw.type || 'ライブ') || 'ライブ';
      color = typeof getEventTypeColor === 'function' ? getEventTypeColor(label) : '#e11d48';
    } else if (kind === 'full') {
      label = cleanSingleLineField(raw.type || 'Collab') || 'Collab';
      color = typeof getFullTypeColor === 'function' ? getFullTypeColor(label) : '#6d28d9';
    } else if (kind === 'short') {
      label = raw.category === 'Full関連' ? 'Full関連' : 'Shortのみ';
      color = typeof getShortCatColor === 'function' ? getShortCatColor(label) : '#2563eb';
    } else if (kind === 'release') {
      label = cleanSingleLineField(raw.type || 'Album') || 'Album';
      color = typeof getReleaseTypeColor === 'function' ? getReleaseTypeColor(label) : '#c026d3';
    } else if (kind === 'youtube') {
      label = typeof normalizeYoutubeChannelName === 'function'
        ? normalizeYoutubeChannelName(raw.channel)
        : (cleanSingleLineField(raw.channel || 'Youtube') || 'Youtube');
      color = typeof getYoutubeChannelColor === 'function' ? getYoutubeChannelColor(label) : '#475569';
    }

    if (typeof renderColoredBadge === 'function') {
      return renderColoredBadge(label, color);
    }
    return `<span class="px-1.5 py-0.5 rounded-[2px] text-[10px] font-bold text-white whitespace-nowrap" style="background-color:${color};">${escapeHtml(label)}</span>`;
  }

  function openInsightVideoListModal(modalTitle, list, videoKind, forceCustomTable = false) {
    const items = Array.isArray(list) ? [...list].sort((a, b) => String(b.sortKey || '').localeCompare(String(a.sortKey || ''))) : [];
    const baseKind = videoKind === 'full' ? 'full' : 'short';
    if (!forceCustomTable && typeof showVideoDetailModal === 'function') {
      try {
        showVideoDetailModal(modalTitle, items, baseKind);
        const dm = document.getElementById('detailModal');
        if (dm && !dm.classList.contains('hidden')) return;
      } catch (e) {}
    }
    if (typeof openDetailModal !== 'function') return;
    const isFull = baseKind === 'full';
    const isXOnlyMode = videoKind === 'short_xonly';
    const html = `<div class="sec-table-wrap overflow-x-auto custom-scroll">
      <table class="detail-modal-table w-full text-left" data-has-thumbs="1">
        <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
          <tr>
            <th class="py-1.5 px-2 w-24"></th>
            <th class="py-1.5 px-2.5">投稿日</th>
            <th class="py-1.5 px-2.5">区分</th>
            <th class="py-1.5 px-2.5">タイトル</th>
            <th class="py-1.5 px-2.5">Music / 媒体</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${items.map(v => {
            const uid = escapeJsAttr(v._uid || '');
            const cleanT = cleanSingleLineField(v.title || '(無題)');
            const catLbl = isFull ? (v.type || 'Solo') : (v.category === 'Full関連' ? 'Full関連' : 'Shortのみ');
            const badge = isXOnlyMode ? `Xのみ · ${catLbl}` : catLbl;
            const ps = (typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : safeSplitPersonList(isFull ? v.vocal : v.collab))
              .filter(p => !isSelfPersonName(p));
            const subParts = [
              v.composer ? `Music: ${cleanSingleLineField(v.composer)}` : '',
              v.platform ? cleanSingleLineField(v.platform) : '',
              ps.length ? `共演: ${ps.join(', ')}` : ''
            ].filter(Boolean).join(' · ');
            const thumbHtml = renderRecordModalThumbHtml(baseKind, v, cleanT, isXOnlyMode ? 'X · Short' : 'Short');
            const rowAct = (uid && typeof openSingleVideoModal === 'function')
              ? `onclick="openSingleVideoModal('${baseKind}', '${uid}')" class="hover:bg-purple-50/40 cursor-pointer"`
              : '';
            return `<tr ${rowAct}>
              <td class="py-1.5 px-2 w-24 whitespace-nowrap">${thumbHtml}</td>
              <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(String(v.dateStr || '').split(' ')[0])}</td>
              <td class="py-1.5 px-2.5 font-bold ${isFull ? 'text-purple-700' : 'text-blue-600'} whitespace-nowrap">${escapeHtml(badge)}</td>
              <td class="py-1.5 px-2.5 detail-title-cell"><span class="font-bold text-slate-800 detail-title-clamp">${escapeHtml(cleanT)}</span></td>
              <td class="py-1.5 px-2.5 text-slate-500 text-[11px]">${escapeHtml(subParts || '-')}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
    openDetailModal(modalTitle, `${items.length}本`, html);
  }

  function buildCollabWorkRowOpenAttr(w) {
    const uid = escapeJsAttr((w && w.uid) || '');
    if (!uid || !w) return '';
    if (w.kind === 'stream' && typeof openSingleStreamModal === 'function') {
      return `onclick="openSingleStreamModal('${uid}')" class="hover:bg-purple-50/40 cursor-pointer"`;
    }
    if ((w.kind === 'full' || w.kind === 'short') && typeof openSingleVideoModal === 'function') {
      return `onclick="openSingleVideoModal('${w.kind}', '${uid}')" class="hover:bg-purple-50/40 cursor-pointer"`;
    }
    if (w.kind === 'event' && typeof openSingleEventModal === 'function') {
      return `onclick="openSingleEventModal('${uid}')" class="hover:bg-purple-50/40 cursor-pointer"`;
    }
    if (w.kind === 'release' && typeof openSingleReleaseModal === 'function') {
      return `onclick="openSingleReleaseModal('${uid}')" class="hover:bg-purple-50/40 cursor-pointer"`;
    }
    if (w.kind === 'youtube' && typeof openSingleYoutubeModal === 'function') {
      return `onclick="openSingleYoutubeModal('${uid}')" class="hover:bg-purple-50/40 cursor-pointer"`;
    }
    return '';
  }

  // コラボモーダル内：種別ピル切替 ＆ セクション開閉ハンドラ
  window.setArcCollabModalCatFilter = function (catKey) {
    const bodyEl = document.getElementById('detailModalBody');
    if (!bodyEl) return;
    const target = catKey || 'all';
    Array.from(bodyEl.querySelectorAll('[data-arc-collab-pill]')).forEach(btn => {
      const k = btn.getAttribute('data-arc-collab-pill');
      btn.className = k === target ? 'seg-sm-on' : 'seg-sm-off';
    });
    Array.from(bodyEl.querySelectorAll('[data-arc-collab-sec]')).forEach(sec => {
      const k = sec.getAttribute('data-arc-collab-sec');
      const show = target === 'all' || k === target;
      sec.classList.toggle('hidden', !show);
      if (show && target !== 'all') {
        const body = sec.querySelector('[data-arc-collab-sec-body]');
        const chev = sec.querySelector('[data-arc-collab-sec-chev]');
        if (body) body.classList.remove('hidden');
        if (chev) chev.textContent = '▾';
      }
    });
  };

  window.toggleArcCollabModalSec = function (catKey) {
    const bodyEl = document.getElementById('detailModalBody');
    if (!bodyEl) return;
    const sec = bodyEl.querySelector(`[data-arc-collab-sec="${catKey}"]`);
    if (!sec) return;
    const tblWrap = sec.querySelector('[data-arc-collab-sec-body]');
    const chev = sec.querySelector('[data-arc-collab-sec-chev]');
    if (!tblWrap) return;
    const willHide = !tblWrap.classList.contains('hidden');
    tblWrap.classList.toggle('hidden', willHide);
    if (chev) chev.textContent = willHide ? '▸' : '▾';
  };

  function renderClassifiedCollabWorksBodyHtml(worksList, opts = {}) {
    const works = Array.isArray(worksList) ? worksList : [];
    const showYearCol = !!opts.showYearCol;
    const focusPartner = cleanSingleLineField(opts.focusPartner || '');
    const defaultSide = opts.defaultSide || 'A';
    const backDrillKind = opts.backDrillKind || '';
    const backDrillSide = opts.backDrillSide || defaultSide;
    const topToolbarHtml = opts.topToolbarHtml || '';
    const yA = (_insightDrillStore && _insightDrillStore.yA) || null;
    const yB = (_insightDrillStore && _insightDrillStore.yB) || null;

    if (!works.length) {
      return `<div data-v193-collab-modal="1" class="space-y-2.5">
        ${topToolbarHtml}
        <div class="py-8 text-center text-slate-400">該当するコラボ記録がありません</div>
      </div>`;
    }

    const byKind = new Map();
    COLLAB_MODAL_CAT_DEFS.forEach(cd => byKind.set(cd.key, []));
    works.forEach(w => {
      const k = byKind.has(w.kind) ? w.kind : 'stream';
      byKind.get(k).push(w);
    });

    const activeCatDefs = COLLAB_MODAL_CAT_DEFS.filter(cd => (byKind.get(cd.key) || []).length > 0);
    const hasMultiCats = activeCatDefs.length >= 2;

    const filterBarHtml = hasMultiCats
      ? `<div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[10.5px] font-bold text-slate-500">種別：</span>
          <div class="seg-wrap-sm">
            <button type="button" data-arc-collab-pill="all" onclick="setArcCollabModalCatFilter('all')" class="seg-sm-on">すべて (${works.length})</button>
            ${activeCatDefs.map(cd => {
              const cnt = (byKind.get(cd.key) || []).length;
              return `<button type="button" data-arc-collab-pill="${cd.key}" onclick="setArcCollabModalCatFilter('${cd.key}')" class="seg-sm-off">${escapeHtml(cd.label)} (${cnt})</button>`;
            }).join('')}
          </div>
        </div>`
      : '';

    const partnerColHeader = focusPartner ? '同時共演' : '共演相手';

    const sectionsHtml = activeCatDefs.map(cd => {
      const items = (byKind.get(cd.key) || []).slice().sort((a, b) => String(b.sortKey || '').localeCompare(String(a.sortKey || '')));
      const anyThumb = items.some(w => !!resolveRecordThumbSrc(w.kind, w.raw));
      return `<div data-arc-collab-sec="${cd.key}" class="space-y-0">
        <button type="button" onclick="toggleArcCollabModalSec('${cd.key}')" class="modal-cat-sec-hdr">
          <span class="inline-flex items-center gap-2 min-w-0">
            <span class="w-1 h-3.5 rounded-[1px] shrink-0" style="background-color:${cd.color};"></span>
            <span class="text-xs font-bold text-slate-800">${escapeHtml(cd.label)}</span>
            <span class="px-1.5 py-0.5 rounded-[2px] bg-purple-100/80 text-purple-800 font-mono text-[10px] font-bold">${items.length}件</span>
          </span>
          <span data-arc-collab-sec-chev class="text-[11px] font-bold text-slate-400">▾</span>
        </button>
        <div data-arc-collab-sec-body class="sec-table-wrap overflow-x-auto custom-scroll" style="border-top:none !important;">
          <table class="detail-modal-table w-full text-left" data-has-thumbs="1">
            <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
              <tr>
                ${anyThumb ? '<th class="py-1.5 px-2 w-24"></th>' : ''}
                ${showYearCol ? '<th class="py-1.5 px-2.5">年</th>' : ''}
                <th class="py-1.5 px-2.5">日付</th>
                <th class="py-1.5 px-2.5">区分</th>
                <th class="py-1.5 px-2.5">タイトル</th>
                <th class="py-1.5 px-2.5">${partnerColHeader}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${items.map(w => {
                const thumbCell = anyThumb
                  ? `<td class="py-1.5 px-2 w-24 whitespace-nowrap">${renderRecordModalThumbHtml(w.kind, w.raw, w.title, cd.shortLabel)}</td>`
                  : '';
                const rowSide = (yB && Number(w.year) === Number(yB)) ? 'B' : ((yA && Number(w.year) === Number(yA)) ? 'A' : defaultSide);
                const dispPartners = focusPartner
                  ? (w.partners || []).filter(p => p !== focusPartner)
                  : (w.partners || []);
                const partnersHtml = dispPartners.length
                  ? dispPartners.map(p => `<button type="button" onclick="event.stopPropagation(); openArcPartnerYearCollabModal('${rowSide}', '${escapeJsAttr(p)}', '${escapeJsAttr(backDrillKind)}', '${escapeJsAttr(backDrillSide)}')" class="inline-block mr-1 mb-0.5 px-1.5 py-0.5 rounded bg-purple-50 hover:bg-purple-100 text-purple-800 text-[10.5px] font-bold cursor-pointer">${escapeHtml(p)} ▸</button>`).join('')
                  : '<span class="text-slate-300">-</span>';
                return `<tr ${buildCollabWorkRowOpenAttr(w)}>
                  ${thumbCell}
                  ${showYearCol ? `<td class="py-1.5 px-2.5 font-mono font-bold ${(yA && Number(w.year) === Number(yA)) ? 'text-rose-600' : 'text-sky-600'} whitespace-nowrap">${w.year}年</td>` : ''}
                  <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(String(w.dateStr || '').split(' ')[0])}</td>
                  <td class="py-1.5 px-2.5 whitespace-nowrap">${resolveCollabWorkSubBadgeHtml(w)}</td>
                  <td class="py-1.5 px-2.5 detail-title-cell"><span class="font-bold text-slate-800 detail-title-clamp">${escapeHtml(w.title)}</span></td>
                  <td class="py-1.5 px-2.5">${partnersHtml}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
    }).join('');

    return `<div data-v193-collab-modal="1" class="space-y-3">
      ${topToolbarHtml}
      ${filterBarHtml}
      <div class="space-y-3">${sectionsHtml}</div>
    </div>`;
  }

  function formatCollabModalCountBreakdown(works) {
    const counts = {};
    (works || []).forEach(w => { counts[w.kind] = (counts[w.kind] || 0) + 1; });
    const parts = COLLAB_MODAL_CAT_DEFS
      .filter(cd => counts[cd.key] > 0)
      .map(cd => `${cd.label} ${counts[cd.key]}`);
    return parts.length >= 2 ? `計${works.length}件（${parts.join(' / ')}）` : `${works.length}件`;
  }

  window.openArcPartnerYearCollabModal = function (side, partnerName, backDrillKind = '', backDrillSide = '') {
    if (typeof openDetailModal !== 'function') return;
    const ctx = _insightDrillStore;
    if (!ctx || !ctx.stA || !ctx.stB) return;

    const pName = cleanSingleLineField(partnerName || '');
    if (!pName) return;
    const spanTxt = ctx.effCutoff < 12 ? ` (1〜${ctx.effCutoff}月)` : '';

    let works = [];
    let modalTitle = '';
    const showYearCol = side === 'AB';

    if (side === 'AB') {
      const recA = ctx.stA.collabMap.get(pName);
      const recB = ctx.stB.collabMap.get(pName);
      works = [
        ...((recA && recA.works) || []),
        ...((recB && recB.works) || [])
      ].sort((a, b) => b.sortKey.localeCompare(a.sortKey));
      modalTitle = `${ctx.yA}年・${ctx.yB}年${spanTxt}「${pName}」コラボ一覧`;
    } else {
      const st = side === 'B' ? ctx.stB : ctx.stA;
      const yr = side === 'B' ? ctx.yB : ctx.yA;
      const rec = st.collabMap.get(pName);
      works = ((rec && rec.works) || []).slice().sort((a, b) => b.sortKey.localeCompare(a.sortKey));
      modalTitle = `${yr}年${spanTxt}「${pName}」コラボ一覧`;
    }

    const countLabel = formatCollabModalCountBreakdown(works);

    const backBtnHtml = backDrillKind
      ? `<button type="button" onclick="openArcInsightDrill('${escapeJsAttr(backDrillKind)}', '${escapeJsAttr(backDrillSide || side)}')" class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 cursor-pointer">◀ 一覧に戻る</button>`
      : '<span></span>';

    const karteBtnHtml = typeof jumpExplorerToCollab === 'function'
      ? `<button type="button" onclick="closeDetailModal(); jumpExplorerToCollab('${escapeJsAttr(pName)}')" class="px-2.5 py-1 rounded-[3px] border border-slate-200 bg-slate-50 hover:bg-purple-50 text-[10.5px] font-bold text-slate-600 hover:text-purple-700 cursor-pointer">通算コラボカルテを見る ▸</button>`
      : '';

    const topToolbarHtml = (backDrillKind || karteBtnHtml)
      ? `<div class="flex flex-wrap items-center justify-between gap-2">${backBtnHtml}${karteBtnHtml}</div>`
      : '';

    const html = renderClassifiedCollabWorksBodyHtml(works, {
      showYearCol,
      focusPartner: pName,
      defaultSide: side === 'B' ? 'B' : 'A',
      backDrillKind,
      backDrillSide: backDrillSide || side,
      topToolbarHtml
    });

    openDetailModal(modalTitle, countLabel, html);
  };

  function openPartnerListModal(modalTitle, list, yA, yB, singleSide = '', drillKind = '') {
    if (typeof openDetailModal !== 'function') return;
    const isSingle = singleSide === 'A' || singleSide === 'B';
    const html = `<div class="sec-table-wrap overflow-x-auto custom-scroll">
      <table class="detail-modal-table w-full text-left">
        <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
          <tr>
            <th class="py-1.5 px-2.5">コラボ・共演相手</th>
            ${isSingle
              ? `<th class="py-1.5 px-2.5 text-center">${singleSide === 'A' ? yA : yB}年</th>`
              : `<th class="py-1.5 px-2.5 text-center">${yA}年</th><th class="py-1.5 px-2.5 text-center">${yB}年</th>`}
            <th class="py-1.5 px-2.5">共演カテゴリ</th>
            <th class="py-1.5 px-2.5 text-right">内容 / カルテ</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${list.map(it => {
            const safeP = escapeJsAttr(it.name);
            const targetSide = isSingle ? singleSide : 'AB';
            const backSide = isSingle ? singleSide : 'AB';
            return `<tr onclick="openArcPartnerYearCollabModal('${targetSide}', '${safeP}', '${escapeJsAttr(drillKind)}', '${backSide}')" class="hover:bg-purple-50/40 cursor-pointer">
              <td class="py-1.5 px-2.5 font-bold text-slate-800 whitespace-nowrap">
                ${escapeHtml(it.name)}
                ${it.isDebut ? '<span class="ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-700 border border-amber-200/80 text-[9.5px] font-bold">初共演</span>' : ''}
              </td>
              ${isSingle
                ? `<td class="py-1.5 px-2.5 text-center font-mono font-bold ${singleSide === 'A' ? 'text-rose-600' : 'text-sky-600'}">${it.count || it.cntA || it.cntB || 0}件</td>`
                : `<td class="py-1.5 px-2.5 text-center font-mono font-bold text-rose-600">${it.cntA ? `<button type="button" onclick="event.stopPropagation(); openArcPartnerYearCollabModal('A', '${safeP}', '${escapeJsAttr(drillKind)}', 'AB')" class="hover:underline cursor-pointer">${it.cntA}件</button>` : '-'}</td><td class="py-1.5 px-2.5 text-center font-mono font-bold text-sky-600">${it.cntB ? `<button type="button" onclick="event.stopPropagation(); openArcPartnerYearCollabModal('B', '${safeP}', '${escapeJsAttr(drillKind)}', 'AB')" class="hover:underline cursor-pointer">${it.cntB}件</button>` : '-'}</td>`}
              <td class="py-1.5 px-2.5 text-slate-500 text-[11px] whitespace-nowrap">${escapeHtml(Array.from(it.cats || []).join(' · '))}</td>
              <td class="py-1.5 px-2.5 text-right whitespace-nowrap">
                <span class="font-bold text-purple-700 text-[11px] mr-2">内容一覧 ▸</span>
                <button type="button" onclick="event.stopPropagation(); closeDetailModal(); jumpExplorerToCollab('${safeP}')" class="px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-purple-50 text-[10px] font-semibold text-slate-500 hover:text-purple-700 cursor-pointer">カルテ</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
    openDetailModal(modalTitle, `${list.length}名`, html);
  }

  window.openArcInsightDrill = function (kind, side) {
    const ctx = _insightDrillStore;
    if (!ctx || !ctx.stA || !ctx.stB) return;
    const st = side === 'B' ? ctx.stB : ctx.stA;
    const yr = side === 'B' ? ctx.yB : ctx.yA;
    const spanTxt = ctx.effCutoff < 12 ? ` (1〜${ctx.effCutoff}月)` : '';

    // 1) 配信
    if (kind === 'all_streams' && typeof showStreamDetailModal === 'function') {
      showStreamDetailModal(`${yr}年${spanTxt} 配信一覧`, st.rawStreams);
    } else if (kind === 'longest_stream' && st.longestStream) {
      if (st.longestStream.members.length > 1 && typeof showStreamDetailModal === 'function') {
        showStreamDetailModal(`${yr}年 最長配信枠（連結 ${st.longestStream.members.length}枠）`, st.longestStream.members);
      } else if (typeof openSingleStreamModal === 'function') {
        openSingleStreamModal(st.longestStream.primary._uid);
      }
    } else if (kind === 'streak' && st.streakStreams.length && typeof showStreamDetailModal === 'function') {
      showStreamDetailModal(`${yr}年 最長連続配信（${st.bestStreakLen}日連続）`, st.streakStreams);
    } else if (kind === 'peak_month' && st.peakMonthStreams.length && typeof showStreamDetailModal === 'function') {
      showStreamDetailModal(`${yr}年${st.peakMonthIdx + 1}月 ピーク稼働配信`, st.peakMonthStreams);

    // 2) 歌唱曲数
    } else if (kind === 'all_unique_songs' && typeof showUniqueSongsDetailModal === 'function') {
      showUniqueSongsDetailModal(`${yr}年${spanTxt} 歌唱ユニーク楽曲一覧`, st.validSetlist);
    } else if (kind === 'debut_songs' && typeof showUniqueSongsDetailModal === 'function') {
      showUniqueSongsDetailModal(`${yr}年${spanTxt} 初披露楽曲一覧`, st.debutSongRows);
    } else if (kind === 'sing_sessions' && typeof showSetlistSessionsDetailModal === 'function') {
      const streamRows = st.validSetlist.filter(r =>
        typeof matchesSetlistScope === 'function' ? matchesSetlistScope(r, 'stream') : !/live|ライブ/i.test(r.type || '')
      );
      showSetlistSessionsDetailModal(`${yr}年${spanTxt} 歌枠セットリスト枠`, streamRows);
    } else if (kind === 'live_sessions' && typeof showSetlistSessionsDetailModal === 'function') {
      showSetlistSessionsDetailModal(`${yr}年${spanTxt} LIVE歌唱セットリスト公演`, st.liveSongsRows);
    } else if (kind === 'max_songs_session' && st.maxSongsSession && typeof showSetlistDetailModal === 'function') {
      showSetlistDetailModal(`${st.maxSongsSession.dateOnly} ${st.maxSongsSession.title}`, st.maxSongsSession.rows, { isSingleSession: true });
    } else if ((kind === 'songs_onlyA' || kind === 'songs_shared' || kind === 'songs_onlyB') && typeof showUniqueSongsDetailModal === 'function') {
      const sr = ctx.songsRows || {};
      if (kind === 'songs_onlyA') {
        showUniqueSongsDetailModal(`${ctx.yA}年${spanTxt}のみ歌唱した楽曲`, sr.onlyA || []);
      } else if (kind === 'songs_onlyB') {
        showUniqueSongsDetailModal(`${ctx.yB}年${spanTxt}のみ歌唱した楽曲`, sr.onlyB || []);
      } else {
        showUniqueSongsDetailModal(`${ctx.yA}年・${ctx.yB}年 両年とも歌唱した定番曲`, sr.shared || [], {
          compareSides: { labelA: `${ctx.yA}年`, labelB: `${ctx.yB}年`, yearsA: [ctx.yA], yearsB: [ctx.yB] }
        });
      }

    // 3) イベント
    } else if (kind.startsWith('events_')) {
      const evList =
        kind === 'events_main' ? st.mainStageEvents :
        kind === 'events_real' ? st.realEvents :
        kind === 'events_collab' ? st.collabEvents :
        kind === 'events_peak' ? st.peakEventMonth.items :
        st.events;
      const evTitle =
        kind === 'events_main' ? `${yr}年${spanTxt} ライブ・イベント出演（特典会除く）` :
        kind === 'events_real' ? `${yr}年${spanTxt} リアル現地開催イベント` :
        kind === 'events_collab' ? `${yr}年${spanTxt} 共演ありイベント一覧` :
        kind === 'events_peak' ? `${yr}年${st.peakEventMonth.monthIdx + 1}月 イベント一覧` :
        `${yr}年${spanTxt} イベント一覧`;
      if (typeof showEventDetailModal === 'function') {
        showEventDetailModal(evTitle, evList);
      } else if (typeof openDetailModal === 'function') {
        const anyThumb = evList.some(e => !!resolveRecordThumbSrc('event', e));
        const html = `<div class="sec-table-wrap overflow-x-auto custom-scroll">
          <table class="detail-modal-table w-full text-left" data-has-thumbs="1">
            <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
              <tr>
                ${anyThumb ? '<th class="py-1.5 px-2 w-24"></th>' : ''}
                <th class="py-1.5 px-2.5">開催日</th>
                <th class="py-1.5 px-2.5">種別</th>
                <th class="py-1.5 px-2.5">タイトル</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${evList.map(e => {
                const uid = escapeJsAttr(e._uid || '');
                const cleanT = cleanSingleLineField(e.title || '(無題)');
                const rowAct = (uid && typeof openSingleEventModal === 'function')
                  ? `onclick="openSingleEventModal('${uid}')" class="hover:bg-purple-50/40 cursor-pointer"`
                  : '';
                return `<tr ${rowAct}>
                  ${anyThumb ? `<td class="py-1.5 px-2 w-24 whitespace-nowrap">${renderRecordModalThumbHtml('event', e, cleanT, 'Event')}</td>` : ''}
                  <td class="py-1.5 px-2.5 font-mono text-slate-500 whitespace-nowrap">${escapeHtml(e.dateStr || '')}</td>
                  <td class="py-1.5 px-2.5 font-bold text-rose-600 whitespace-nowrap">${escapeHtml(e.type || 'イベント')}</td>
                  <td class="py-1.5 px-2.5 detail-title-cell"><span class="font-bold text-slate-800 detail-title-clamp">${escapeHtml(cleanT)}</span></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
        openDetailModal(evTitle, `${evList.length}件`, html);
      }

    // 4) Full動画
    } else if (kind.startsWith('full_')) {
      const fList =
        kind === 'full_solo' ? st.soloFullVids :
        kind === 'full_collab' ? st.collabFullVids :
        kind === 'full_peak' ? st.peakFullMonth.items :
        st.fullVids;
      const fTitle =
        kind === 'full_solo' ? `${yr}年${spanTxt} ソロ Full動画` :
        kind === 'full_collab' ? `${yr}年${spanTxt} コラボ Full動画` :
        kind === 'full_peak' ? `${yr}年${st.peakFullMonth.monthIdx + 1}月 Full動画` :
        `${yr}年${spanTxt} Full動画一覧`;
      openInsightVideoListModal(fTitle, fList, 'full');

    // 5) Short動画
    } else if (kind.startsWith('short_')) {
      if (kind === 'short_xonly') {
        openInsightVideoListModal(`${yr}年${spanTxt} Xのみ投稿 Short動画一覧`, st.xOnlyShortVids || [], 'short_xonly', true);
        return;
      }
      const sList =
        kind === 'short_only' ? st.shortOnlyVids :
        kind === 'short_fullrel' ? st.shortFullRelVids :
        kind === 'short_collab' ? st.collabShortVids :
        kind === 'short_peak' ? st.peakShortMonth.items :
        st.shortVids;
      const sTitle =
        kind === 'short_only' ? `${yr}年${spanTxt} Shortのみ動画` :
        kind === 'short_fullrel' ? `${yr}年${spanTxt} Full関連 Short動画` :
        kind === 'short_collab' ? `${yr}年${spanTxt} コラボ Short動画` :
        kind === 'short_peak' ? `${yr}年${st.peakShortMonth.monthIdx + 1}月 Short動画` :
        `${yr}年${spanTxt} X以外のShort動画一覧`;
      openInsightVideoListModal(sTitle, sList, 'short');

    // 6) コラボ（種別ごとに分類 ＆ サムネイル付き ＆ カッコ内のSetlist文言なし）
    } else if (kind === 'collab_works' && typeof openDetailModal === 'function') {
      const recs = st.collabWorksRecords || [];
      const effSide = side === 'B' ? 'B' : 'A';
      const html = renderClassifiedCollabWorksBodyHtml(recs, {
        showYearCol: false,
        defaultSide: effSide,
        backDrillKind: 'collab_works',
        backDrillSide: effSide
      });
      openDetailModal(`${yr}年${spanTxt} コラボ・共演一覧`, formatCollabModalCountBreakdown(recs), html);
    } else if (kind === 'collab_all_partners') {
      const effSide = side === 'B' ? 'B' : 'A';
      const list = st.collabPartnersSorted.map(rec => ({ ...rec, isDebut: !st.priorCollabs.has(rec.name) }));
      openPartnerListModal(`${yr}年${spanTxt} 共演相手一覧`, list, ctx.yA, ctx.yB, effSide, 'collab_all_partners');
    } else if (kind === 'collab_debut') {
      const effSide = side === 'B' ? 'B' : 'A';
      const list = st.debutCollabPartners.map(rec => ({ ...rec, isDebut: true }));
      openPartnerListModal(`${yr}年${spanTxt} 初共演の相手一覧`, list, ctx.yA, ctx.yB, effSide, 'collab_debut');
    } else if (kind === 'collab_onlyA' || kind === 'collab_shared' || kind === 'collab_onlyB') {
      const cb = ctx.collabs || {};
      const list = kind === 'collab_onlyA' ? (cb.onlyA || []) : (kind === 'collab_onlyB' ? (cb.onlyB || []) : (cb.shared || []));
      const singleSide = kind === 'collab_onlyA' ? 'A' : (kind === 'collab_onlyB' ? 'B' : '');
      const modalTitle = kind === 'collab_onlyA'
        ? `${ctx.yA}年${spanTxt}のみ共演した相手`
        : (kind === 'collab_onlyB' ? `${ctx.yB}年${spanTxt}のみ共演した相手` : `${ctx.yA}年・${ctx.yB}年 両年とも共演した相手`);
      openPartnerListModal(modalTitle, list, ctx.yA, ctx.yB, singleSide, kind);
    }
  };

  // チャートクリック等から開かれる「〇〇年(〇月) コラボ・共演一覧」も種別分類＋サムネイル付きモーダルへ自動アップグレード
  window.__buildClassifiedCollabModalForTitle = function (rawTitle) {
    const t = String(rawTitle || '').trim();
    const m = t.match(/^(\d{4})年(?:(\d{1,2})月)?(?:\s*\(1〜(\d{1,2})月\))?\s*コラボ・共演一覧/);
    if (!m) return null;
    const yr = Number(m[1]);
    const targetMonth = m[2] ? Number(m[2]) : 0;
    const capM = m[3] ? Number(m[3]) : (targetMonth > 0 ? 12 : (typeof getEffectiveFairCompareCutoffMonth === 'function' ? (getEffectiveFairCompareCutoffMonth('archive') || 12) : 12));
    const st = collectYearAnalytics(yr, capM);
    let works = st.collabWorksRecords || [];
    if (targetMonth >= 1 && targetMonth <= 12) {
      works = works.filter(w => Number(w.month) === targetMonth);
    }
    const side = (_insightDrillStore && Number(_insightDrillStore.yB) === yr) ? 'B' : 'A';
    return {
      countText: formatCollabModalCountBreakdown(works),
      bodyHtml: renderClassifiedCollabWorksBodyHtml(works, {
        showYearCol: false,
        defaultSide: side
      })
    };
  };

  let _syncingCategoryState = false;

  function attachArchiveEnhancementHooks() {
    // 比較インサイト側の6ボタン（配信〜コラボ）クリック時も、活動バランス・月別比較・スタイル比較を双方向連動で同時に切り替える
    window.setArchiveInsightMode = function (mode) {
      const nextCat = normalizeInsightCategoryKey(mode);
      archiveInsightMode = nextCat;
      if (!_syncingCategoryState && typeof window.selectArchiveCategory === 'function') {
        _syncingCategoryState = true;
        try {
          window.selectArchiveCategory(nextCat);
        } catch (e) {
          console.warn('selectArchiveCategory sync error:', e);
        } finally {
          _syncingCategoryState = false;
        }
      }
      try {
        renderReconstructedArchiveInsightPanel();
      } catch (e) {
        console.error('renderReconstructedArchiveInsightPanel error:', e);
      }
    };

    // 上部チャート（活動バランス／月別比較／歴代推移の6ボタン）でカテゴリを切り替えた際も、比較インサイトを同じ分類へ連動
    if (typeof window.selectArchiveCategory === 'function' && !window.selectArchiveCategory.__v185InsSyncHooked) {
      const origSelCat = window.selectArchiveCategory;
      const wrappedSelCat = function (catKey) {
        if (INSIGHT_CATEGORY_KEYS.includes(catKey)) {
          archiveInsightMode = catKey;
        }
        const res = origSelCat.apply(this, arguments);
        try {
          renderReconstructedArchiveInsightPanel();
        } catch (e) {
          console.error('Insight sync render error:', e);
        }
        return res;
      };
      wrappedSelCat.__v185InsSyncHooked = true;
      Object.keys(origSelCat).forEach(k => {
        if (k.startsWith('__') && !(k in wrappedSelCat)) wrappedSelCat[k] = origSelCat[k];
      });
      window.selectArchiveCategory = wrappedSelCat;
    }

    ['renderArchiveSection', 'onArchiveYearPairChange', 'toggleFairCompareMode', 'setFairCompareMonth'].forEach(fnName => {
      if (typeof window[fnName] === 'function' && !window[fnName].__v185ArcHooked) {
        const orig = window[fnName];
        const wrapped = function () {
          if (typeof archiveSelectedMetric !== 'undefined' && INSIGHT_CATEGORY_KEYS.includes(archiveSelectedMetric)) {
            archiveInsightMode = archiveSelectedMetric;
          }
          const res = orig.apply(this, arguments);
          try {
            normalizeYearlySummaryTableFit();
            renderReconstructedArchiveInsightPanel();
          } catch (e) {
            console.warn('Archive v185 hook error:', e);
          }
          return res;
        };
        wrapped.__v185ArcHooked = true;
        Object.keys(orig).forEach(k => {
          if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
        });
        window[fnName] = wrapped;
      }
    });

    try {
      if (typeof archiveSelectedMetric !== 'undefined' && INSIGHT_CATEGORY_KEYS.includes(archiveSelectedMetric)) {
        archiveInsightMode = archiveSelectedMetric;
      } else {
        archiveInsightMode = normalizeInsightCategoryKey(typeof archiveInsightMode !== 'undefined' ? archiveInsightMode : '');
      }
      normalizeYearlySummaryTableFit();
      renderReconstructedArchiveInsightPanel();
    } catch (e) {}
  }

  attachArchiveEnhancementHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachArchiveEnhancementHooks, { once: true });
  }
})();

// =========================================================================
// 年度比較・歴代推移のKPI順整列・レーダー連動補正・コラボSetlist重複完全除外 (v183)
// =========================================================================
(function bindArchiveKpiOrderAndNoSetlistCollab() {
  const KPI_METRIC_KEY_ORDER = ['hours', 'songs', 'events', 'full', 'short', 'collab'];
  const SETLIST_COLLAB_LABEL_RE = /^(?:歌枠[・･/\s]*(?:LIVE|ライブ)|歌枠|セットリスト|セトリ|Setlist)$/i;
  const ARCHIVE_CHART_CANVAS_IDS = new Set([
    'chartArchiveRadar',
    'chartArchiveCompare',
    'chartStyleComparePair',
    'chartStyleYearlyTrend'
  ]);

  let _maskDepth = 0;
  let _savedRealSetlist = null;

  function reorderArchiveMetricMetaKeysInPlace() {
    if (typeof ARCHIVE_METRIC_META !== 'object' || !ARCHIVE_METRIC_META) return;
    const curKeys = Object.keys(ARCHIVE_METRIC_META);
    const ordered = [
      ...KPI_METRIC_KEY_ORDER.filter(k => Object.prototype.hasOwnProperty.call(ARCHIVE_METRIC_META, k)),
      ...curKeys.filter(k => !KPI_METRIC_KEY_ORDER.includes(k))
    ];
    const changed = ordered.some((k, idx) => curKeys[idx] !== k);
    if (!changed) return;
    const snap = {};
    ordered.forEach(k => {
      snap[k] = ARCHIVE_METRIC_META[k];
      delete ARCHIVE_METRIC_META[k];
    });
    ordered.forEach(k => {
      ARCHIVE_METRIC_META[k] = snap[k];
    });
  }

  function runWithSetlistCollabCleared(fn, thisArg, args) {
    if (typeof appData === 'undefined' || !appData || !Array.isArray(appData.setlist)) {
      return fn.apply(thisArg, args);
    }
    if (_maskDepth === 0) {
      _savedRealSetlist = appData.setlist;
      appData.setlist = _savedRealSetlist.map(r => (r && r.collab) ? { ...r, collab: '' } : r);
    }
    _maskDepth += 1;
    try {
      return fn.apply(thisArg, args);
    } finally {
      _maskDepth -= 1;
      if (_maskDepth === 0 && _savedRealSetlist) {
        appData.setlist = _savedRealSetlist;
        _savedRealSetlist = null;
      }
    }
  }

  function wrapFnWithNoSetlistCollab(fnName) {
    if (typeof window[fnName] !== 'function' || window[fnName].__v172NoSlCollabWrapped) return;
    const orig = window[fnName];
    const wrapped = function () {
      reorderArchiveMetricMetaKeysInPlace();
      return runWithSetlistCollabCleared(orig, this, arguments);
    };
    wrapped.__v172NoSlCollabWrapped = true;
    Object.keys(orig).forEach(k => {
      if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
    });
    window[fnName] = wrapped;
  }

  function discoverAndWrapArchiveCollabGlobals() {
    reorderArchiveMetricMetaKeysInPlace();

    [
      'renderArchiveSection',
      'selectArchiveCategory',
      'setArchiveCompareMode',
      'setStyleShiftMode',
      'setStyleShiftUnitMode',
      'setRadarScaleMode',
      'onArchiveYearPairChange'
    ].forEach(wrapFnWithNoSetlistCollab);

    let propNames = [];
    try {
      propNames = Object.getOwnPropertyNames(window);
    } catch (e) {
      propNames = Object.keys(window);
    }

    propNames.forEach(name => {
      if (!name || /^(?:webkit|moz|ms|on[a-z])/.test(name)) return;
      if (/Explorer|QuickSearch|CalExp|AutoCal|Wrapped|CreateModal|EditModal|Finder/i.test(name)) return;
      let val;
      try { val = window[name]; } catch (e) { return; }
      if (typeof val !== 'function' || val.__v172NoSlCollabWrapped) return;

      let src = '';
      try { src = Function.prototype.toString.call(val); } catch (e) { return; }
      if (!src || src.includes('[native code]') || src.includes('__v172NoSlCollabWrapped')) return;
      if (src.includes('expDetailPane') || src.includes('explorerCollabFilter') || src.includes('bindArchiveKpiOrderAndNoSetlistCollab') || src.includes('bindCategoryArchiveInsightsAndHistoryFit')) return;

      const isArchiveCollabFn =
        src.includes('コラボ・共演一覧') ||
        src.includes('イベント共演') ||
        (src.includes('歌枠・LIVE') && (src.includes('appData.setlist') || src.includes('コラボ歌唱') || src.includes('detailModal')));

      if (isArchiveCollabFn) {
        wrapFnWithNoSetlistCollab(name);
      } else if (
        /Style/i.test(name) &&
        (src.includes('chartStyleComparePair') || src.includes('chartStyleYearlyTrend')) &&
        !val.__v172SongsStyleRestorer
      ) {
        const origStyleFn = val;
        const styleRestorer = function () {
          const isSongsCollabSub =
            typeof archiveSelectedMetric !== 'undefined' &&
            archiveSelectedMetric === 'songs' &&
            typeof styleShiftMode !== 'undefined' &&
            /collab|コラボ|solo|ソロ/i.test(String(styleShiftMode || ''));
          if (isSongsCollabSub && _maskDepth > 0 && _savedRealSetlist) {
            const curMasked = appData.setlist;
            appData.setlist = _savedRealSetlist;
            try {
              return origStyleFn.apply(this, arguments);
            } finally {
              appData.setlist = curMasked;
            }
          }
          return origStyleFn.apply(this, arguments);
        };
        styleRestorer.__v172SongsStyleRestorer = true;
        window[name] = styleRestorer;
      }
    });
  }

  function resolveMetricKeyFromRadarLabel(rawLabel) {
    const s = String(Array.isArray(rawLabel) ? rawLabel.join(' ') : (rawLabel || '')).replace(/\s+/g, '');
    if (/歌唱曲数|歌枠|セットリスト/.test(s)) return 'songs';
    if (/イベント/.test(s)) return 'events';
    if (/Full/i.test(s)) return 'full';
    if (/Short/i.test(s)) return 'short';
    if (/コラボ/.test(s)) return 'collab';
    if (/配信時間|配信/.test(s)) return 'hours';
    return '';
  }

  function getRadarLabelKpiRank(rawLabel) {
    const key = resolveMetricKeyFromRadarLabel(rawLabel);
    const idx = KPI_METRIC_KEY_ORDER.indexOf(key);
    return idx >= 0 ? idx : 99;
  }

  function extractChartEventCoords(evt, chart) {
    if (evt && typeof evt.x === 'number' && typeof evt.y === 'number') {
      return { x: evt.x, y: evt.y };
    }
    const nativeEvt = (evt && evt.native) || evt;
    if (nativeEvt && chart && chart.canvas) {
      const rect = chart.canvas.getBoundingClientRect();
      const clientX = nativeEvt.clientX !== undefined ? nativeEvt.clientX : (nativeEvt.touches && nativeEvt.touches[0] && nativeEvt.touches[0].clientX);
      const clientY = nativeEvt.clientY !== undefined ? nativeEvt.clientY : (nativeEvt.touches && nativeEvt.touches[0] && nativeEvt.touches[0].clientY);
      if (typeof clientX === 'number' && typeof clientY === 'number') {
        return { x: clientX - rect.left, y: clientY - rect.top };
      }
    }
    return null;
  }

  function detectRadarAxisIndexFromEvent(evt, elements, chart) {
    const labels = (chart && chart.data && Array.isArray(chart.data.labels)) ? chart.data.labels : [];
    const n = labels.length;
    if (!n) return -1;

    const coords = extractChartEventCoords(evt, chart);
    const rScale = chart && chart.scales && chart.scales.r;

    // 1) 外周の軸ラベル矩形（pointLabels:「配信時間」「歌唱曲数」「イベント」等）の直接クリックを最優先で判定
    if (coords && rScale && Array.isArray(rScale._pointLabelItems)) {
      const pad = 8;
      for (let i = 0; i < rScale._pointLabelItems.length; i++) {
        const box = rScale._pointLabelItems[i];
        if (!box) continue;
        if (
          coords.x >= (box.left - pad) &&
          coords.x <= (box.right + pad) &&
          coords.y >= (box.top - pad) &&
          coords.y <= (box.bottom + pad)
        ) {
          return i;
        }
      }
    }

    // 2) データ頂点（elements）がヒットしている場合はその表示インデックス
    if (Array.isArray(elements) && elements.length > 0 && typeof elements[0].index === 'number') {
      return elements[0].index;
    }

    // 3) レーダー軸線・網内部・ラベル周辺のクリックは中心からの時計回り角度で最も近い軸を特定
    if (coords && rScale && typeof rScale.xCenter === 'number' && typeof rScale.yCenter === 'number') {
      const dx = coords.x - rScale.xCenter;
      const dy = coords.y - rScale.yCenter;
      const dist = Math.hypot(dx, dy);
      const maxR = (Number(rScale.drawingArea) || 120) * 1.5;
      if (dist >= 6 && dist <= maxR) {
        const twoPi = Math.PI * 2;
        const startAngle = ((Number(rScale.options && rScale.options.startAngle) || 0) * Math.PI) / 180;
        const rawAngle = Math.atan2(dy, dx) + Math.PI / 2 - startAngle;
        const normAngle = ((rawAngle % twoPi) + twoPi) % twoPi;
        const step = twoPi / n;
        return Math.round(normAngle / step) % n;
      }
    }

    return -1;
  }

  function applyRadarActiveLabelStyleToOptions(optionsObj, fallbackLabelsGetter) {
    if (!optionsObj) return;
    if (!optionsObj.scales) optionsObj.scales = {};
    if (!optionsObj.scales.r) optionsObj.scales.r = {};
    const pl = optionsObj.scales.r.pointLabels || (optionsObj.scales.r.pointLabels = {});
    const baseFontObj = (typeof pl.font === 'object' && pl.font && !Array.isArray(pl.font)) ? { ...pl.font } : {};

    pl.color = function (ctx) {
      const lbls = (ctx && ctx.chart && ctx.chart.data && ctx.chart.data.labels) ||
        (typeof fallbackLabelsGetter === 'function' ? fallbackLabelsGetter() : []) || [];
      const curAct = (typeof archiveSelectedMetric !== 'undefined' && archiveSelectedMetric) ? archiveSelectedMetric : 'hours';
      const isAct = resolveMetricKeyFromRadarLabel(lbls[ctx.index]) === curAct;
      const dark = typeof isDarkMode === 'function' && isDarkMode();
      if (isAct) return dark ? '#d8b4fe' : '#7e22ce';
      return dark ? '#cbd5e1' : '#475569';
    };

    pl.font = function (ctx) {
      const lbls = (ctx && ctx.chart && ctx.chart.data && ctx.chart.data.labels) ||
        (typeof fallbackLabelsGetter === 'function' ? fallbackLabelsGetter() : []) || [];
      const curAct = (typeof archiveSelectedMetric !== 'undefined' && archiveSelectedMetric) ? archiveSelectedMetric : 'hours';
      const isAct = resolveMetricKeyFromRadarLabel(lbls[ctx.index]) === curAct;
      return {
        family: baseFontObj.family || "'Inter', 'Noto Sans JP', sans-serif",
        size: isAct ? 12 : (Number(baseFontObj.size) || 11),
        weight: isAct ? '700' : '600'
      };
    };
  }

  function permuteRadarChartToKpiOrder(config) {
    if (!config || !config.data || !Array.isArray(config.data.labels)) return;
    const labels = config.data.labels;
    const n = labels.length;
    if (n < 5) return;

    const perm = labels
      .map((lbl, oldIdx) => ({ oldIdx, rank: getRadarLabelKpiRank(lbl) }))
      .sort((a, b) => (a.rank - b.rank) || (a.oldIdx - b.oldIdx))
      .map(x => x.oldIdx);

    const isMoved = perm.some((oldIdx, newIdx) => oldIdx !== newIdx);
    if (isMoved) {
      config.data.labels = perm.map(i => labels[i]);
      (config.data.datasets || []).forEach(ds => {
        if (!ds || typeof ds !== 'object') return;
        Object.keys(ds).forEach(prop => {
          if (Array.isArray(ds[prop]) && ds[prop].length === n) {
            const origArr = ds[prop];
            ds[prop] = perm.map(i => origArr[i]);
          }
        });
      });

      const cbObj = config.options && config.options.plugins && config.options.plugins.tooltip && config.options.plugins.tooltip.callbacks;
      if (cbObj && typeof cbObj === 'object') {
        const remapCtx = (ctx) => {
          if (!ctx || typeof ctx.dataIndex !== 'number' || perm[ctx.dataIndex] === undefined) return ctx;
          return Object.create(ctx, {
            dataIndex: { value: perm[ctx.dataIndex], enumerable: true }
          });
        };
        ['label', 'afterLabel', 'beforeLabel'].forEach(cbKey => {
          if (typeof cbObj[cbKey] === 'function' && !cbObj[cbKey].__v183RadarPermuted) {
            const origCb = cbObj[cbKey];
            const wrappedCb = function (ctx) {
              return origCb.call(this, remapCtx(ctx));
            };
            wrappedCb.__v183RadarPermuted = true;
            cbObj[cbKey] = wrappedCb;
          }
        });
      }
    }

    // 選択中カテゴリと外周ラベルの「▸ 」マーカー・紫太字ハイライトを表示ラベル名ベースで完全一致させる
    const activeKey = (typeof archiveSelectedMetric !== 'undefined' && archiveSelectedMetric) ? archiveSelectedMetric : 'hours';
    config.data.labels = config.data.labels.map(rawLbl => {
      const baseTxt = String(Array.isArray(rawLbl) ? rawLbl.join(' ') : (rawLbl || '')).replace(/^\s*[▸▶►]\s*/, '').trim();
      const k = resolveMetricKeyFromRadarLabel(baseTxt);
      return k === activeKey ? `▸ ${baseTxt}` : baseTxt;
    });

    if (!config.options) config.options = {};
    applyRadarActiveLabelStyleToOptions(config.options, () => config.data.labels);

    // 旧配列インデックス依存を完全に断ち切り、クリックされた表示ラベル名から直接 selectArchiveCategory(metricKey) を呼び出す
    config.options.onClick = function (evt, elements, chart) {
      const targetChart = chart || this;
      const axisIdx = detectRadarAxisIndexFromEvent(evt, elements, targetChart);
      if (axisIdx < 0) return;
      const curLabels = (targetChart && targetChart.data && targetChart.data.labels) || config.data.labels || [];
      const metricKey = resolveMetricKeyFromRadarLabel(curLabels[axisIdx]);
      if (metricKey && typeof window.selectArchiveCategory === 'function') {
        window.selectArchiveCategory(metricKey);
      }
    };

    const origOnHover = config.options.onHover;
    config.options.onHover = function (evt, elements, chart) {
      const targetChart = chart || this;
      const axisIdx = detectRadarAxisIndexFromEvent(evt, elements, targetChart);
      if (targetChart && targetChart.canvas) {
        targetChart.canvas.style.cursor = axisIdx >= 0 ? 'pointer' : 'default';
      }
      if (typeof origOnHover === 'function') {
        return origOnHover.apply(this, arguments);
      }
    };
  }

  function stripSetlistFromCollabStyleCharts(canvasId, config) {
    if (
      (canvasId !== 'chartStyleComparePair' && canvasId !== 'chartStyleYearlyTrend') ||
      typeof archiveSelectedMetric === 'undefined' ||
      archiveSelectedMetric !== 'collab' ||
      !config || !config.data
    ) {
      return;
    }

    const cleanLblText = (raw) => String(Array.isArray(raw) ? raw.join('') : (raw || '')).trim();

    // 1) スタイル比較（chartStyleComparePair）：軸ラベル（config.data.labels）にある「歌枠・LIVE」項目をデータごと削除
    if (Array.isArray(config.data.labels) && config.data.labels.length > 0) {
      const origLabels = config.data.labels;
      const origLen = origLabels.length;
      const keptIndices = [];
      origLabels.forEach((lbl, idx) => {
        if (!SETLIST_COLLAB_LABEL_RE.test(cleanLblText(lbl))) {
          keptIndices.push(idx);
        }
      });

      if (keptIndices.length < origLen) {
        config.data.labels = keptIndices.map(i => origLabels[i]);
        (config.data.datasets || []).forEach(ds => {
          if (!ds || typeof ds !== 'object') return;
          Object.keys(ds).forEach(prop => {
            if (Array.isArray(ds[prop]) && ds[prop].length === origLen) {
              const origArr = ds[prop];
              ds[prop] = keptIndices.map(i => origArr[i]);
            }
          });
        });

        // バーのクリック時やツールチップ表示時に、後続項目（イベント共演など）のインデックスがずれないよう元のインデックスへリマップ
        if (config.options && typeof config.options.onClick === 'function' && !config.options.onClick.__v183CollabLabelRemapped) {
          const origClick = config.options.onClick;
          const remappedClick = function (evt, elements, chart) {
            const mappedEls = Array.isArray(elements)
              ? elements.map(el => (el && typeof el.index === 'number' && keptIndices[el.index] !== undefined)
                  ? Object.assign(Object.create(Object.getPrototypeOf(el)), el, { index: keptIndices[el.index] })
                  : el)
              : elements;
            return origClick.call(this, evt, mappedEls, chart);
          };
          remappedClick.__v183CollabLabelRemapped = true;
          config.options.onClick = remappedClick;
        }

        const cbObj = config.options && config.options.plugins && config.options.plugins.tooltip && config.options.plugins.tooltip.callbacks;
        if (cbObj && typeof cbObj === 'object') {
          const remapOneCtx = (ctx) => {
            if (!ctx || typeof ctx.dataIndex !== 'number' || keptIndices[ctx.dataIndex] === undefined) return ctx;
            return Object.create(ctx, {
              dataIndex: { value: keptIndices[ctx.dataIndex], enumerable: true }
            });
          };
          ['label', 'afterLabel', 'beforeLabel', 'footer'].forEach(cbKey => {
            if (typeof cbObj[cbKey] === 'function' && !cbObj[cbKey].__v183CollabLabelRemapped) {
              const origCb = cbObj[cbKey];
              const wrappedCb = function (arg) {
                const mappedArg = Array.isArray(arg) ? arg.map(remapOneCtx) : remapOneCtx(arg);
                return origCb.call(this, mappedArg);
              };
              wrappedCb.__v183CollabLabelRemapped = true;
              cbObj[cbKey] = wrappedCb;
            }
          });
        }
      }
    }

    // 2) 年別スタイル推移（chartStyleYearlyTrend 等）：データセット系列にある「歌枠・LIVE」を無条件で削除
    if (Array.isArray(config.data.datasets)) {
      const origDs = config.data.datasets;
      const keptDsIndices = [];
      origDs.forEach((ds, idx) => {
        if (!SETLIST_COLLAB_LABEL_RE.test(cleanLblText(ds && ds.label))) {
          keptDsIndices.push(idx);
        }
      });
      if (keptDsIndices.length < origDs.length) {
        config.data.datasets = keptDsIndices.map(i => origDs[i]);
        if (config.options && typeof config.options.onClick === 'function' && !config.options.onClick.__v183CollabDsRemapped) {
          const origClick = config.options.onClick;
          const remappedDsClick = function (evt, elements, chart) {
            const mappedEls = Array.isArray(elements)
              ? elements.map(el => (el && typeof el.datasetIndex === 'number' && keptDsIndices[el.datasetIndex] !== undefined)
                  ? Object.assign(Object.create(Object.getPrototypeOf(el)), el, { datasetIndex: keptDsIndices[el.datasetIndex] })
                  : el)
              : elements;
            return origClick.call(this, evt, mappedEls, chart);
          };
          remappedDsClick.__v183CollabDsRemapped = true;
          config.options.onClick = remappedDsClick;
        }
      }
    }
  }

  function attachChartAndModalCollabHooks() {
    if (typeof window.createChart === 'function' && !window.createChart.__v183ArcCollabHooked) {
      const origCreateChart = window.createChart;
      const wrappedCreateChart = function (key, canvasId, config) {
        try {
          if (canvasId === 'chartArchiveRadar') {
            permuteRadarChartToKpiOrder(config);
          }

          stripSetlistFromCollabStyleCharts(canvasId, config);

          if (ARCHIVE_CHART_CANVAS_IDS.has(canvasId) && config && config.options && typeof config.options.onClick === 'function') {
            if (!config.options.onClick.__v172NoSlClickWrapped) {
              const origOnClick = config.options.onClick;
              const wrappedOnClick = function () {
                return runWithSetlistCollabCleared(origOnClick, this, arguments);
              };
              wrappedOnClick.__v172NoSlClickWrapped = true;
              config.options.onClick = wrappedOnClick;
            }
          }
        } catch (e) {}
        const created = origCreateChart.apply(this, arguments);
        if (canvasId === 'chartArchiveRadar') {
          try {
            const ch = created || (typeof chartInstances === 'object' && chartInstances && chartInstances[key]);
            if (ch && ch.options) {
              applyRadarActiveLabelStyleToOptions(ch.options, () => (ch.data && ch.data.labels) || []);
              ch.update('none');
            }
          } catch (e) {}
        }
        return created;
      };
      wrappedCreateChart.__v183ArcCollabHooked = true;
      window.createChart = wrappedCreateChart;
    }

    if (typeof window.openDetailModal === 'function' && !window.openDetailModal.__v193CollabModalHooked) {
      const origOpenDetail = window.openDetailModal;
      const wrappedOpenDetail = function (title, countText, bodyHtml) {
        let nextTitle = typeof title === 'string'
          ? title.replace(/\s*[（(][^）)]*(?:Setlist|セットリスト|重複除外)[^）)]*[）)]/gi, '').trim()
          : title;
        let nextCount = countText;
        let nextBody = bodyHtml;

        if (typeof nextTitle === 'string' && nextTitle.includes('コラボ・共演')) {
          if (typeof nextCount === 'string') {
            nextCount = nextCount
              .replace(/\s*\/\s*歌枠・LIVE\s*0(?=[)\s/])/g, '')
              .replace(/(?<=[(])\s*歌枠・LIVE\s*0\s*\/\s*/g, '')
              .replace(/\(\s*歌枠・LIVE\s*0\s*\)/g, '');
          }
          if (
            !String(nextBody || '').includes('data-v193-collab-modal') &&
            typeof window.__buildClassifiedCollabModalForTitle === 'function'
          ) {
            try {
              const upgraded = window.__buildClassifiedCollabModalForTitle(nextTitle);
              if (upgraded) {
                nextCount = upgraded.countText;
                nextBody = upgraded.bodyHtml;
              }
            } catch (e) {}
          }
        }
        return origOpenDetail.call(this, nextTitle, nextCount, nextBody);
      };
      wrappedOpenDetail.__v193CollabModalHooked = true;
      wrappedOpenDetail.__v172CollabCountHooked = true;
      Object.keys(origOpenDetail).forEach(k => {
        if (k.startsWith('__') && !(k in wrappedOpenDetail)) wrappedOpenDetail[k] = origOpenDetail[k];
      });
      window.openDetailModal = wrappedOpenDetail;
    }

    if (typeof window.refreshAllChartThemes === 'function' && !window.refreshAllChartThemes.__v185RadarStyleHooked) {
      const origRefreshThemes = window.refreshAllChartThemes;
      const wrappedRefreshThemes = function () {
        const res = origRefreshThemes.apply(this, arguments);
        try {
          if (typeof chartInstances === 'object' && chartInstances) {
            Object.values(chartInstances).forEach(ch => {
              if (ch && ch.canvas && ch.canvas.id === 'chartArchiveRadar' && ch.options) {
                applyRadarActiveLabelStyleToOptions(ch.options, () => (ch.data && ch.data.labels) || []);
                ch.update('none');
              }
            });
          }
        } catch (e) {}
        return res;
      };
      wrappedRefreshThemes.__v185RadarStyleHooked = true;
      window.refreshAllChartThemes = wrappedRefreshThemes;
    }
  }

  discoverAndWrapArchiveCollabGlobals();
  attachChartAndModalCollabHooks();

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => {
      discoverAndWrapArchiveCollabGlobals();
      attachChartAndModalCollabHooks();
    }, { once: true });
  }
})();
