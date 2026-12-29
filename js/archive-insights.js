// =========================================================================
// 比較インサイト全面再構築 ＆ 歴代推移「年度別サマリー」スクロールなし整列 (v165)
// - Recordの件数比較を廃止し、他グラフ（レーダー・月別比較・スタイル比較）と重複しない
//   「1. 密度・テンポ」「2. ピーク・継続」「3. 新規・定着」の3視点へ再設計
// =========================================================================
(function bindReconstructedArchiveInsightsAndHistoryFit() {
  const VALID_INSIGHT_MODES = ['pace', 'records', 'repertoire'];
  let _insightDrillStore = {};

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

  function renderDiffPillHtml(diffVal, formattedText, higherIsUp = true, neutralThreshold = 0.001) {
    if (!Number.isFinite(diffVal) || Math.abs(diffVal) <= neutralThreshold) {
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold cmp-diff-even">±0</span>`;
    }
    const isUp = higherIsUp ? diffVal > 0 : diffVal < 0;
    const cls = isUp ? 'cmp-diff-up' : 'cmp-diff-down';
    return `<span class="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold ${cls}">${escapeHtml(formattedText)}</span>`;
  }

  function computeElapsedDaysForYear(yearNum, cutoffM) {
    const y = Number(yearNum);
    const capM = (cutoffM && cutoffM >= 1 && cutoffM <= 11) ? Number(cutoffM) : 12;
    if (typeof computeUnifiedPeriodSpan === 'function') {
      const sp = computeUnifiedPeriodSpan(String(y), capM);
      if (sp && Number(sp.totalDays) > 0) return Number(sp.totalDays);
    }
    const now = new Date();
    const start = new Date(y, 0, 1);
    const endOfCap = new Date(y, capM, 0);
    const effEnd = (y === now.getFullYear() && now < endOfCap) ? now : endOfCap;
    if (effEnd < start) return 1;
    return Math.max(1, Math.floor((effEnd - start) / 86400000) + 1);
  }

  function collectYearAnalytics(yearNum, cutoffM) {
    const y = Number(yearNum);
    const capM = (cutoffM && cutoffM >= 1 && cutoffM <= 11) ? Number(cutoffM) : 12;
    const inPeriod = (it) => it && Number(it.year) === y && (Number(it.month) || 1) <= capM;
    const toDateKey = (m, d) => `${y}-${String(m || 1).padStart(2, '0')}-${String(d || 1).padStart(2, '0')}`;
    const toMD = (m, d) => `${String(m || 1).padStart(2, '0')}/${String(d || 1).padStart(2, '0')}`;

    const elapsedDays = computeElapsedDaysForYear(y, capM);

    // 1) 配信（連結枠 linkId を統合して1枠単位の実態を算出）
    const rawStreams = (appData.streams || []).filter(s => inPeriod(s) && !s.isError);
    const linkedGroups = new Map();
    const effectiveStreams = [];
    const streamDaysSet = new Set();
    const dayActivityCount = {};
    const addDayAct = (m, d) => {
      if (!m || !d) return;
      const k = toDateKey(m, d);
      dayActivityCount[k] = (dayActivityCount[k] || 0) + 1;
    };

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
          addDayAct(s.month, s.day);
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
        addDayAct(s.month, s.day);
      }
    });

    const totalStreamSec = effectiveStreams.reduce((acc, g) => acc + g.totalSec, 0);
    const effStreamCnt = effectiveStreams.length;
    const avgStreamSec = effStreamCnt > 0 ? totalStreamSec / effStreamCnt : 0;
    const streamsPerWeek = (effStreamCnt / Math.max(1, elapsedDays)) * 7;

    // 最長配信枠
    let longestStream = null;
    effectiveStreams.forEach(g => {
      if (!longestStream || g.totalSec > longestStream.totalSec) {
        longestStream = g;
      }
    });

    // 最長連続配信日数（ストリーク）
    const sortedStreamDates = Array.from(streamDaysSet).sort();
    let bestStreakLen = 0;
    let bestStreakStart = '';
    let bestStreakEnd = '';
    if (sortedStreamDates.length > 0) {
      let curStart = sortedStreamDates[0];
      let curPrev = sortedStreamDates[0];
      let curLen = 1;
      for (let i = 1; i < sortedStreamDates.length; i++) {
        const dPrev = new Date(curPrev + 'T00:00:00');
        const dCur = new Date(sortedStreamDates[i] + 'T00:00:00');
        const diffD = Math.round((dCur - dPrev) / 86400000);
        if (diffD === 1) {
          curLen += 1;
          curPrev = sortedStreamDates[i];
        } else {
          if (curLen > bestStreakLen) {
            bestStreakLen = curLen;
            bestStreakStart = curStart;
            bestStreakEnd = curPrev;
          }
          curStart = sortedStreamDates[i];
          curPrev = sortedStreamDates[i];
          curLen = 1;
        }
      }
      if (curLen > bestStreakLen) {
        bestStreakLen = curLen;
        bestStreakStart = curStart;
        bestStreakEnd = curPrev;
      }
    }
    const streakStreams = bestStreakLen > 0
      ? rawStreams.filter(s => {
          const dk = toDateKey(s.month, s.day);
          return dk >= bestStreakStart && dk <= bestStreakEnd;
        })
      : [];

    // 月間ピーク稼働（最多配信時間月）
    let peakMonthIdx = -1;
    let peakMonthSec = 0;
    for (let m = 0; m < capM; m++) {
      if (byMonthSec[m] > peakMonthSec) {
        peakMonthSec = byMonthSec[m];
        peakMonthIdx = m;
      }
    }

    // 2) 動画（Full + Short）・イベント・リリース（Recordや備考は比較指標に含めない）
    const fullVids = (appData.fullVideos || []).filter(v => inPeriod(v) && !(typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded));
    const shortVids = (appData.shortVideos || []).filter(v => inPeriod(v) && !v.isExcluded);
    const events = (appData.events || []).filter(e => inPeriod(e) && !e.isExcluded);
    const releases = (appData.releases || []).filter(rel => inPeriod(rel) && !rel.isExcluded);
    const ytVids = (appData.youtubeVideos || []).filter(v => inPeriod(v) && !v.isExcluded);

    fullVids.forEach(v => addDayAct(v.month, v.day));
    shortVids.forEach(v => addDayAct(v.month, v.day));
    events.forEach(e => addDayAct(e.month, e.day));
    releases.forEach(r => addDayAct(r.month, r.day));

    const activeDaysCount = Object.keys(dayActivityCount).length;
    const activeDayRate = (activeDaysCount / Math.max(1, elapsedDays)) * 100;
    const multiActDaysCount = Object.values(dayActivityCount).filter(cnt => cnt >= 2).length;
    const maxActsInOneDay = Object.values(dayActivityCount).reduce((mx, c) => Math.max(mx, c), 0);

    const totalMainVideos = fullVids.length + shortVids.length;
    const videoIntervalDays = totalMainVideos > 0 ? (elapsedDays / totalMainVideos) : null;
    const fullIntervalDays = fullVids.length > 0 ? (elapsedDays / fullVids.length) : null;

    // 3) セットリスト（歌枠1枠平均・1枠最多歌唱・ユニークレパートリー）
    const rawSetlist = (appData.setlist || []).filter(r => inPeriod(r));
    const validSetlist = rawSetlist.filter(r => !(typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : (r.isExcluded || r.isNotSung)));
    const hasSetlistRecord = validSetlist.length > 0;

    const streamSessionsMap = new Map();
    const allSessionsMap = new Map();
    const uniqueSongsMap = new Map(); // crossKey -> { title, rows }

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

    let maxSongsSession = null;
    allSessionsMap.forEach(sess => {
      if (!maxSongsSession || sess.rows.length > maxSongsSession.rows.length) {
        maxSongsSession = sess;
      }
    });

    // 過去年（< y）に一度でも歌われた曲キー集合（初披露曲カウント用）
    const priorSongKeys = new Set();
    (appData.setlist || []).forEach(r => {
      if (!r || Number(r.year) >= y) return;
      if (typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : (r.isExcluded || r.isNotSung)) return;
      const sc = cleanSingleLineField(r.title || '');
      if (!sc) return;
      const ck = (typeof normalizeSongCrossKey === 'function' && normalizeSongCrossKey(sc)) || sc.normalize('NFKC').toLowerCase();
      if (ck) priorSongKeys.add(ck);
    });

    // 4) 全活動横断の共演者マップ（name -> { name, count, cats: Set }）＆ 初共演判定用の過去共演者集合
    const collabMap = new Map();
    const registerCollab = (rawNamesArr, catLabel) => {
      (rawNamesArr || []).forEach(rawN => {
        const n = cleanSingleLineField(rawN);
        if (isSelfPersonName(n)) return;
        if (!collabMap.has(n)) collabMap.set(n, { name: n, count: 0, cats: new Set() });
        const rec = collabMap.get(n);
        rec.count += 1;
        rec.cats.add(catLabel);
      });
    };

    effectiveStreams.forEach(g => {
      const ps = typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(g.primary) : splitPersonNames(g.primary.collab || '');
      registerCollab(ps, '配信');
    });
    fullVids.forEach(v => registerCollab(typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : splitPersonNames(v.vocal || ''), 'Full'));
    shortVids.forEach(v => registerCollab(typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : splitPersonNames(v.collab || ''), 'Short'));
    events.forEach(e => registerCollab(typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e) : splitPersonNames(e.collab || ''), 'イベント'));
    releases.forEach(rel => registerCollab(typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [], 'Release'));
    ytVids.forEach(v => registerCollab(typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : splitPersonNames(v.collab || ''), 'YouTube'));
    // Setlist のコラボは配信（歌枠）やイベント（Live）と重複するため年度比較では集計しない

    const priorCollabs = new Set();
    const addPriorNames = (arr) => (arr || []).forEach(n => { const c = cleanSingleLineField(n); if (!isSelfPersonName(c)) priorCollabs.add(c); });
    (appData.streams || []).forEach(s => { if (s && Number(s.year) < y && !s.isError) addPriorNames(typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(s) : splitPersonNames(s.collab || '')); });
    (appData.fullVideos || []).forEach(v => { if (v && Number(v.year) < y && !(typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : v.isExcluded)) addPriorNames(typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : splitPersonNames(v.vocal || '')); });
    (appData.shortVideos || []).forEach(v => { if (v && Number(v.year) < y && !v.isExcluded) addPriorNames(typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : splitPersonNames(v.collab || '')); });
    (appData.events || []).forEach(e => { if (e && Number(e.year) < y && !e.isExcluded) addPriorNames(typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e) : splitPersonNames(e.collab || '')); });
    (appData.releases || []).forEach(rel => { if (rel && Number(rel.year) < y && !rel.isExcluded) addPriorNames(typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : []); });
    (appData.youtubeVideos || []).forEach(v => { if (v && Number(v.year) < y && !v.isExcluded) addPriorNames(typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : splitPersonNames(v.collab || '')); });

    return {
      year: y,
      capM,
      elapsedDays,
      rawStreams,
      effStreamCnt,
      totalStreamSec,
      avgStreamSec,
      streamsPerWeek,
      activeDaysCount,
      activeDayRate,
      multiActDaysCount,
      maxActsInOneDay,
      fullVids,
      shortVids,
      totalMainVideos,
      videoIntervalDays,
      fullIntervalDays,
      rawSetlist,
      validSetlist,
      hasSetlistRecord,
      singSessionCnt,
      avgSongsPerSingingStream,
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
      maxSongsSession,
      uniqueSongsMap,
      priorSongKeys,
      collabMap,
      priorCollabs,
      toMD
    };
  }

  function syncInsightModeButtonsUI() {
    if (!VALID_INSIGHT_MODES.includes(archiveInsightMode)) {
      archiveInsightMode = 'pace';
    }
    VALID_INSIGHT_MODES.forEach(m => {
      const btn = document.getElementById(`arcInsightBtn-${m}`);
      if (btn) btn.className = archiveInsightMode === m ? 'seg-sm-on' : 'seg-sm-off';
    });
  }

  function renderReconstructedArchiveInsightPanel() {
    syncInsightModeButtonsUI();
    const wrap = document.getElementById('archiveRecordDuelWrap');
    if (!wrap) return;

    const selA = document.getElementById('cmpYearA');
    const selB = document.getElementById('cmpYearB');
    const yA = Number(selA && selA.value);
    const yB = Number(selB && selB.value);
    if (!Number.isFinite(yA) || !Number.isFinite(yB) || yA < 2000 || yB < 2000) {
      return;
    }

    const effCutoff = (typeof fairCompareEnabled !== 'undefined' && fairCompareEnabled && typeof getEffectiveFairCompareCutoffMonth === 'function')
      ? (getEffectiveFairCompareCutoffMonth('archive') || 12)
      : 12;

    const stA = collectYearAnalytics(yA, effCutoff);
    const stB = collectYearAnalytics(yB, effCutoff);
    _insightDrillStore = { stA, stB, yA, yB, effCutoff };

    const spanBadgeHtml = effCutoff < 12
      ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 text-purple-700 font-mono text-[10px] font-bold">1〜${effCutoff}月 同月時点</span>`
      : `<span class="text-[10.5px] font-bold text-slate-400">vs</span>`;

    const headerBarHtml = `
      <div class="flex items-center justify-between gap-2 pb-1.5 sec-divider-b text-xs">
        <span class="font-bold text-rose-600">${yA}年</span>
        ${spanBadgeHtml}
        <span class="font-bold text-sky-600">${yB}年</span>
      </div>`;

    // -----------------------------------------------------------------------
    // モード1：密度・テンポ（合計値と重複しない比率・平均・間隔の比較）
    // -----------------------------------------------------------------------
    if (archiveInsightMode === 'pace') {
      const rateDiff = stA.activeDayRate - stB.activeDayRate;
      const freqA = stA.activeDaysCount > 0 ? `${(stA.elapsedDays / stA.activeDaysCount).toFixed(1)}日に1日` : '-';
      const freqB = stB.activeDaysCount > 0 ? `${(stB.elapsedDays / stB.activeDaysCount).toFixed(1)}日に1日` : '-';

      const avgSecDiff = stA.avgStreamSec - stB.avgStreamSec;
      const absSecDiff = Math.round(Math.abs(avgSecDiff));
      const secDiffSign = avgSecDiff > 0 ? '+' : '-';
      const secDiffTxt = absSecDiff >= 3600
        ? `${secDiffSign}${Math.floor(absSecDiff / 3600)}h${String(Math.floor((absSecDiff % 3600) / 60)).padStart(2, '0')}m`
        : `${secDiffSign}${Math.floor(absSecDiff / 60)}m${String(absSecDiff % 60).padStart(2, '0')}s`;

      let vidDiffHtml = '<span class="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold cmp-diff-even">-</span>';
      if (stA.videoIntervalDays !== null && stB.videoIntervalDays !== null) {
        const ivDiff = stA.videoIntervalDays - stB.videoIntervalDays;
        const ivTxt = ivDiff < 0 ? `${Math.abs(ivDiff).toFixed(1)}日短縮` : `+${ivDiff.toFixed(1)}日`;
        vidDiffHtml = renderDiffPillHtml(ivDiff, ivTxt, false, 0.08);
      }

      let singDiffHtml = '<span class="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold cmp-diff-even">-</span>';
      if (stA.avgSongsPerSingingStream !== null && stB.avgSongsPerSingingStream !== null) {
        const sgDiff = stA.avgSongsPerSingingStream - stB.avgSongsPerSingingStream;
        singDiffHtml = renderDiffPillHtml(sgDiff, `${sgDiff > 0 ? '+' : ''}${sgDiff.toFixed(1)}曲`, true, 0.08);
      }

      const multiRateA = stA.activeDaysCount > 0 ? ((stA.multiActDaysCount / stA.activeDaysCount) * 100).toFixed(0) : '0';
      const multiRateB = stB.activeDaysCount > 0 ? ((stB.multiActDaysCount / stB.activeDaysCount) * 100).toFixed(0) : '0';
      const multiDiff = stA.multiActDaysCount - stB.multiActDaysCount;

      const rows = [
        {
          label: '稼働日カバー率',
          valA: `${stA.activeDayRate.toFixed(1)}%`,
          subA: `${stA.activeDaysCount}日 (${freqA})`,
          valB: `${stB.activeDayRate.toFixed(1)}%`,
          subB: `${stB.activeDaysCount}日 (${freqB})`,
          diffHtml: renderDiffPillHtml(rateDiff, `${rateDiff > 0 ? '+' : ''}${rateDiff.toFixed(1)}pt`, true, 0.08),
          actA: "openArcInsightDrill('all_streams', 'A')",
          actB: "openArcInsightDrill('all_streams', 'B')"
        },
        {
          label: '1枠平均配信時間',
          valA: stA.effStreamCnt > 0 ? formatSecToHMS(stA.avgStreamSec) : '-',
          subA: `週平均 ${stA.streamsPerWeek.toFixed(1)}枠`,
          valB: stB.effStreamCnt > 0 ? formatSecToHMS(stB.avgStreamSec) : '-',
          subB: `週平均 ${stB.streamsPerWeek.toFixed(1)}枠`,
          diffHtml: (stA.effStreamCnt > 0 && stB.effStreamCnt > 0) ? renderDiffPillHtml(avgSecDiff, secDiffTxt, true, 30) : '<span class="cmp-diff-even px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold">-</span>',
          actA: "openArcInsightDrill('all_streams', 'A')",
          actB: "openArcInsightDrill('all_streams', 'B')"
        },
        {
          label: '歌枠1回あたり曲数',
          valA: stA.avgSongsPerSingingStream !== null ? `${stA.avgSongsPerSingingStream.toFixed(1)}曲/枠` : (stA.hasSetlistRecord ? '-' : '未記録'),
          subA: stA.singSessionCnt > 0 ? `歌枠セトリ ${stA.singSessionCnt}枠` : '対象枠なし',
          valB: stB.avgSongsPerSingingStream !== null ? `${stB.avgSongsPerSingingStream.toFixed(1)}曲/枠` : (stB.hasSetlistRecord ? '-' : '未記録'),
          subB: stB.singSessionCnt > 0 ? `歌枠セトリ ${stB.singSessionCnt}枠` : '対象枠なし',
          diffHtml: singDiffHtml,
          actA: stA.singSessionCnt > 0 ? "openArcInsightDrill('sing_sessions', 'A')" : '',
          actB: stB.singSessionCnt > 0 ? "openArcInsightDrill('sing_sessions', 'B')" : ''
        },
        {
          label: '動画投稿テンポ',
          valA: stA.videoIntervalDays !== null ? `${stA.videoIntervalDays.toFixed(1)}日に1本` : '投稿なし',
          subA: stA.fullIntervalDays !== null ? `Full: ${stA.fullIntervalDays.toFixed(1)}日おき` : 'Full: 0本',
          valB: stB.videoIntervalDays !== null ? `${stB.videoIntervalDays.toFixed(1)}日に1本` : '投稿なし',
          subB: stB.fullIntervalDays !== null ? `Full: ${stB.fullIntervalDays.toFixed(1)}日おき` : 'Full: 0本',
          diffHtml: vidDiffHtml,
          actA: "openArcInsightDrill('videos', 'A')",
          actB: "openArcInsightDrill('videos', 'B')"
        },
        {
          label: 'マルチ稼働日 (1日2件+)',
          valA: `${stA.multiActDaysCount}日`,
          subA: `稼働日の${multiRateA}% (最大${stA.maxActsInOneDay}件)`,
          valB: `${stB.multiActDaysCount}日`,
          subB: `稼働日の${multiRateB}% (最大${stB.maxActsInOneDay}件)`,
          diffHtml: renderDiffPillHtml(multiDiff, `${multiDiff > 0 ? '+' : ''}${multiDiff}日`, true, 0.4),
          actA: '',
          actB: ''
        }
      ];

      wrap.innerHTML = `${headerBarHtml}
        <div class="pt-0.5">
          ${rows.map(r => `
            <div class="arc-ins-row grid grid-cols-12 items-center gap-1">
              <div class="col-span-4 min-w-0">
                ${r.actA
                  ? `<button type="button" onclick="${r.actA}" class="arc-ins-side-btn text-left w-full cursor-pointer">
                      <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valA)}</div>
                      <div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(r.subA)}</div>
                    </button>`
                  : `<div>
                      <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valA)}</div>
                      <div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(r.subA)}</div>
                    </div>`}
              </div>
              <div class="col-span-4 text-center flex flex-col items-center justify-center gap-0.5">
                <span class="text-[10.5px] font-bold text-slate-500 leading-tight">${escapeHtml(r.label)}</span>
                ${r.diffHtml}
              </div>
              <div class="col-span-4 min-w-0 text-right">
                ${r.actB
                  ? `<button type="button" onclick="${r.actB}" class="arc-ins-side-btn text-right w-full cursor-pointer">
                      <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valB)}</div>
                      <div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(r.subB)}</div>
                    </button>`
                  : `<div>
                      <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valB)}</div>
                      <div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(r.subB)}</div>
                    </div>`}
              </div>
            </div>
          `).join('')}
        </div>`;
      return;
    }

    // -----------------------------------------------------------------------
    // モード2：ピーク・継続（単発最高記録・ストリーク・集中月の比較）
    // -----------------------------------------------------------------------
    if (archiveInsightMode === 'records') {
      const fmtLongestSub = (st) => {
        if (!st.longestStream) return '記録なし';
        const p = st.longestStream.primary;
        return `${st.toMD(p.month, p.day)} ${cleanSingleLineField(p.title || '')}`;
      };
      const fmtStreakSub = (st) => {
        if (!st.bestStreakLen) return '記録なし';
        const sMD = st.bestStreakStart.slice(5).replace('-', '/');
        const eMD = st.bestStreakEnd.slice(5).replace('-', '/');
        return sMD === eMD ? `${sMD} (${st.streakStreams.length}枠)` : `${sMD}〜${eMD} (${st.streakStreams.length}枠)`;
      };

      const longDiffSec = (stA.longestStream ? stA.longestStream.totalSec : 0) - (stB.longestStream ? stB.longestStream.totalSec : 0);
      const longDiffAbsMin = Math.round(Math.abs(longDiffSec) / 60);
      const longDiffSign = longDiffSec > 0 ? '+' : '-';
      const longDiffTxt = longDiffAbsMin >= 60
        ? `${longDiffSign}${Math.floor(longDiffAbsMin / 60)}h${String(longDiffAbsMin % 60).padStart(2, '0')}m`
        : `${longDiffSign}${longDiffAbsMin}m`;

      const streakDiff = stA.bestStreakLen - stB.bestStreakLen;
      const peakHrA = stA.peakMonthSec / 3600;
      const peakHrB = stB.peakMonthSec / 3600;
      const peakHrDiff = peakHrA - peakHrB;

      const maxSongCntA = stA.maxSongsSession ? stA.maxSongsSession.rows.length : 0;
      const maxSongCntB = stB.maxSongsSession ? stB.maxSongsSession.rows.length : 0;
      const maxSongDiff = maxSongCntA - maxSongCntB;

      const peakRows = [
        {
          label: '最長配信枠',
          valA: stA.longestStream ? formatSecToHMJP(stA.longestStream.totalSec) : '-',
          subA: fmtLongestSub(stA),
          valB: stB.longestStream ? formatSecToHMJP(stB.longestStream.totalSec) : '-',
          subB: fmtLongestSub(stB),
          diffHtml: (stA.longestStream && stB.longestStream) ? renderDiffPillHtml(longDiffSec, longDiffTxt, true, 60) : '<span class="cmp-diff-even px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold">-</span>',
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
          diffHtml: (stA.peakMonthIdx >= 0 && stB.peakMonthIdx >= 0) ? renderDiffPillHtml(peakHrDiff, `${peakHrDiff > 0 ? '+' : ''}${peakHrDiff.toFixed(1)}h`, true, 0.08) : '<span class="cmp-diff-even px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold">-</span>',
          actA: stA.peakMonthIdx >= 0 ? "openArcInsightDrill('peak_month', 'A')" : '',
          actB: stB.peakMonthIdx >= 0 ? "openArcInsightDrill('peak_month', 'B')" : ''
        },
        {
          label: '1枠の最多歌唱曲数',
          valA: stA.maxSongsSession ? `${maxSongCntA}曲` : (stA.hasSetlistRecord ? '-' : '未記録'),
          subA: stA.maxSongsSession ? `${stA.toMD(stA.maxSongsSession.month, stA.maxSongsSession.day)} ${stA.maxSongsSession.title}` : 'セトリ記録なし',
          valB: stB.maxSongsSession ? `${maxSongCntB}曲` : (stB.hasSetlistRecord ? '-' : '未記録'),
          subB: stB.maxSongsSession ? `${stB.toMD(stB.maxSongsSession.month, stB.maxSongsSession.day)} ${stB.maxSongsSession.title}` : 'セトリ記録なし',
          diffHtml: (stA.maxSongsSession && stB.maxSongsSession) ? renderDiffPillHtml(maxSongDiff, `${maxSongDiff > 0 ? '+' : ''}${maxSongDiff}曲`, true, 0.4) : '<span class="cmp-diff-even px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold">-</span>',
          actA: stA.maxSongsSession ? "openArcInsightDrill('max_songs_session', 'A')" : '',
          actB: stB.maxSongsSession ? "openArcInsightDrill('max_songs_session', 'B')" : ''
        }
      ];

      wrap.innerHTML = `${headerBarHtml}
        <div class="pt-0.5">
          ${peakRows.map(r => `
            <div class="arc-ins-row grid grid-cols-12 items-center gap-1">
              <div class="col-span-4 min-w-0">
                <button type="button" ${r.actA ? `onclick="${r.actA}"` : 'disabled'} class="arc-ins-side-btn text-left w-full ${r.actA ? 'cursor-pointer' : 'cursor-default'}">
                  <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valA)}</div>
                  <div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(r.subA)}">${escapeHtml(r.subA)}</div>
                </button>
              </div>
              <div class="col-span-4 text-center flex flex-col items-center justify-center gap-0.5">
                <span class="text-[10.5px] font-bold text-slate-500 leading-tight">${escapeHtml(r.label)}</span>
                ${r.diffHtml}
              </div>
              <div class="col-span-4 min-w-0 text-right">
                <button type="button" ${r.actB ? `onclick="${r.actB}"` : 'disabled'} class="arc-ins-side-btn text-right w-full ${r.actB ? 'cursor-pointer' : 'cursor-default'}">
                  <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valB)}</div>
                  <div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(r.subB)}">${escapeHtml(r.subB)}</div>
                </button>
              </div>
            </div>
          `).join('')}
        </div>`;
      return;
    }

    // -----------------------------------------------------------------------
    // モード3：新規・定着（レパートリー＆共演者の初登場・定番重なり）
    // -----------------------------------------------------------------------
    const songsOnlyA = [];
    const songsShared = [];
    const songsOnlyB = [];
    let debutCntA = 0;
    let debutCntB = 0;

    stA.uniqueSongsMap.forEach((v, k) => {
      if (!stA.priorSongKeys.has(k)) debutCntA += 1;
      if (stB.uniqueSongsMap.has(k)) {
        songsShared.push([...v.rows, ...stB.uniqueSongsMap.get(k).rows]);
      } else {
        songsOnlyA.push(...v.rows);
      }
    });
    stB.uniqueSongsMap.forEach((v, k) => {
      if (!stB.priorSongKeys.has(k)) debutCntB += 1;
      if (!stA.uniqueSongsMap.has(k)) {
        songsOnlyB.push(...v.rows);
      }
    });

    const cntSongOnlyA = Array.from(stA.uniqueSongsMap.keys()).filter(k => !stB.uniqueSongsMap.has(k)).length;
    const cntSongShared = songsShared.length;
    const cntSongOnlyB = Array.from(stB.uniqueSongsMap.keys()).filter(k => !stA.uniqueSongsMap.has(k)).length;
    const unionSongs = cntSongOnlyA + cntSongShared + cntSongOnlyB;
    const songOverlapPct = unionSongs > 0 ? Math.round((cntSongShared / unionSongs) * 100) : 0;

    const collabOnlyA = [];
    const collabShared = [];
    const collabOnlyB = [];
    let firstCollabCntA = 0;
    let firstCollabCntB = 0;

    stA.collabMap.forEach((recA, name) => {
      if (!stA.priorCollabs.has(name)) firstCollabCntA += 1;
      if (stB.collabMap.has(name)) {
        const recB = stB.collabMap.get(name);
        collabShared.push({ name, cntA: recA.count, cntB: recB.count, cats: new Set([...recA.cats, ...recB.cats]) });
      } else {
        collabOnlyA.push({ name, cntA: recA.count, cntB: 0, isDebut: !stA.priorCollabs.has(name), cats: recA.cats });
      }
    });
    stB.collabMap.forEach((recB, name) => {
      if (!stB.priorCollabs.has(name)) firstCollabCntB += 1;
      if (!stA.collabMap.has(name)) {
        collabOnlyB.push({ name, cntA: 0, cntB: recB.count, isDebut: !stB.priorCollabs.has(name), cats: recB.cats });
      }
    });

    collabOnlyA.sort((a, b) => b.cntA - a.cntA || a.name.localeCompare(b.name, 'ja'));
    collabShared.sort((a, b) => (b.cntA + b.cntB) - (a.cntA + a.cntB) || a.name.localeCompare(b.name, 'ja'));
    collabOnlyB.sort((a, b) => b.cntB - a.cntB || a.name.localeCompare(b.name, 'ja'));

    _insightDrillStore.songsRows = { onlyA: songsOnlyA, shared: songsShared.flat(), onlyB: songsOnlyB };
    _insightDrillStore.collabs = { onlyA: collabOnlyA, shared: collabShared, onlyB: collabOnlyB };

    const unrecNoteHtml = (!stA.hasSetlistRecord || !stB.hasSetlistRecord)
      ? `<div class="mt-1 px-2 py-1 rounded-[3px] arc-unrec-note text-[10.5px]">※ ${!stA.hasSetlistRecord && !stB.hasSetlistRecord ? '両年とも' : (!stA.hasSetlistRecord ? `${yA}年は` : `${yB}年は`)}セットリスト未記録のため曲比較は参考値です</div>`
      : '';

    const previewNames = (arr) => arr.length ? arr.slice(0, 2).map(x => x.name).join('・') + (arr.length > 2 ? ' ほか' : '') : '該当なし';

    wrap.innerHTML = `${headerBarHtml}
      <div class="space-y-3 pt-2">
        <!-- 1) 歌唱レパートリーの新規開拓と定番曲 -->
        <div>
          <div class="flex items-center justify-between text-[11px] mb-1.5">
            <span class="font-bold text-slate-700">歌唱レパートリー（初披露・定番の重なり）</span>
            <span class="font-mono text-[10px] text-slate-400">初披露 ${yA}:${debutCntA}曲 / ${yB}:${debutCntB}曲</span>
          </div>
          <div class="grid grid-cols-3 gap-2 text-center">
            <button type="button" ${cntSongOnlyA > 0 ? `onclick="openArcInsightDrill('songs_onlyA', 'A')"` : 'disabled'} class="arc-overlap-card arc-overlap-a ${cntSongOnlyA > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-rose-600">${yA}のみ歌唱</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${cntSongOnlyA}<span class="text-[10px] font-sans ml-0.5">曲</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5">計${stA.uniqueSongsMap.size}曲中</div>
            </button>
            <button type="button" ${cntSongShared > 0 ? `onclick="openArcInsightDrill('songs_shared', 'AB')"` : 'disabled'} class="arc-overlap-card arc-overlap-shared ${cntSongShared > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-purple-700">両年とも歌唱</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${cntSongShared}<span class="text-[10px] font-sans ml-0.5">曲</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5">共通率 ${songOverlapPct}%</div>
            </button>
            <button type="button" ${cntSongOnlyB > 0 ? `onclick="openArcInsightDrill('songs_onlyB', 'B')"` : 'disabled'} class="arc-overlap-card arc-overlap-b ${cntSongOnlyB > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-sky-600">${yB}のみ歌唱</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${cntSongOnlyB}<span class="text-[10px] font-sans ml-0.5">曲</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5">計${stB.uniqueSongsMap.size}曲中</div>
            </button>
          </div>
          ${unrecNoteHtml}
        </div>

        <!-- 2) 全活動横断コラボ・共演相手の新規と継続 -->
        <div>
          <div class="flex items-center justify-between text-[11px] mb-1.5">
            <span class="font-bold text-slate-700">コラボ・共演相手（全活動横断）</span>
            <span class="font-mono text-[10px] text-slate-400">初共演 ${yA}:${firstCollabCntA}名 / ${yB}:${firstCollabCntB}名</span>
          </div>
          <div class="grid grid-cols-3 gap-2 text-center">
            <button type="button" ${collabOnlyA.length > 0 ? `onclick="openArcInsightDrill('collab_onlyA', 'A')"` : 'disabled'} class="arc-overlap-card arc-overlap-a ${collabOnlyA.length > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-rose-600">${yA}のみ共演</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${collabOnlyA.length}<span class="text-[10px] font-sans ml-0.5">名</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5" title="${escapeHtml(previewNames(collabOnlyA))}">${escapeHtml(previewNames(collabOnlyA))}</div>
            </button>
            <button type="button" ${collabShared.length > 0 ? `onclick="openArcInsightDrill('collab_shared', 'AB')"` : 'disabled'} class="arc-overlap-card arc-overlap-shared ${collabShared.length > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-purple-700">両年とも共演</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${collabShared.length}<span class="text-[10px] font-sans ml-0.5">名</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5" title="${escapeHtml(previewNames(collabShared))}">${escapeHtml(previewNames(collabShared))}</div>
            </button>
            <button type="button" ${collabOnlyB.length > 0 ? `onclick="openArcInsightDrill('collab_onlyB', 'B')"` : 'disabled'} class="arc-overlap-card arc-overlap-b ${collabOnlyB.length > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-sky-600">${yB}のみ共演</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${collabOnlyB.length}<span class="text-[10px] font-sans ml-0.5">名</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5" title="${escapeHtml(previewNames(collabOnlyB))}">${escapeHtml(previewNames(collabOnlyB))}</div>
            </button>
          </div>
        </div>

      </div>`;
  }

  window.openArcInsightDrill = function (kind, side) {
    const ctx = _insightDrillStore;
    if (!ctx || !ctx.stA || !ctx.stB) return;
    const st = side === 'B' ? ctx.stB : ctx.stA;
    const yr = side === 'B' ? ctx.yB : ctx.yA;
    const spanTxt = ctx.effCutoff < 12 ? ` (1〜${ctx.effCutoff}月)` : '';

    if (kind === 'all_streams' && typeof showStreamDetailModal === 'function') {
      showStreamDetailModal(`${yr}年${spanTxt} 配信一覧`, st.rawStreams);
    } else if (kind === 'videos' && typeof showVideoDetailModal === 'function') {
      const combined = [...st.fullVids, ...st.shortVids];
      showVideoDetailModal(`${yr}年${spanTxt} 投稿動画（Full / Short）`, combined, 'all');
    } else if (kind === 'sing_sessions' && typeof showSetlistSessionsDetailModal === 'function') {
      const streamRows = st.validSetlist.filter(r =>
        typeof matchesSetlistScope === 'function' ? matchesSetlistScope(r, 'stream') : !/live|ライブ/i.test(r.type || '')
      );
      showSetlistSessionsDetailModal(`${yr}年${spanTxt} 歌枠セットリスト枠`, streamRows);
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
    } else if ((kind === 'collab_onlyA' || kind === 'collab_shared' || kind === 'collab_onlyB') && typeof openDetailModal === 'function') {
      const cb = ctx.collabs || {};
      const list = kind === 'collab_onlyA' ? (cb.onlyA || []) : (kind === 'collab_onlyB' ? (cb.onlyB || []) : (cb.shared || []));
      const modalTitle = kind === 'collab_onlyA'
        ? `${ctx.yA}年${spanTxt}のみ共演した相手`
        : (kind === 'collab_onlyB' ? `${ctx.yB}年${spanTxt}のみ共演した相手` : `${ctx.yA}年・${ctx.yB}年 両年とも共演した相手`);
      const html = `<div class="sec-table-wrap overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr>
              <th class="py-1.5 px-2.5">コラボ・共演相手</th>
              <th class="py-1.5 px-2.5 text-center">${ctx.yA}年</th>
              <th class="py-1.5 px-2.5 text-center">${ctx.yB}年</th>
              <th class="py-1.5 px-2.5">共演カテゴリ</th>
              <th class="py-1.5 px-2.5 text-right">カルテ</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${list.map(it => `<tr onclick="closeDetailModal(); jumpExplorerToCollab('${escapeJsAttr(it.name)}')" class="hover:bg-purple-50/40 cursor-pointer">
              <td class="py-1.5 px-2.5 font-bold text-slate-800 whitespace-nowrap">
                ${escapeHtml(it.name)}
                ${it.isDebut ? '<span class="ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-700 border border-amber-200/80 text-[9.5px] font-bold">初共演</span>' : ''}
              </td>
              <td class="py-1.5 px-2.5 text-center font-mono font-bold text-rose-600">${it.cntA ? `${it.cntA}件` : '-'}</td>
              <td class="py-1.5 px-2.5 text-center font-mono font-bold text-sky-600">${it.cntB ? `${it.cntB}件` : '-'}</td>
              <td class="py-1.5 px-2.5 text-slate-500 text-[11px] whitespace-nowrap">${escapeHtml(Array.from(it.cats || []).join(' · '))}</td>
              <td class="py-1.5 px-2.5 text-right font-bold text-purple-700 text-[11px] whitespace-nowrap">コラボカルテ ▸</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
      openDetailModal(modalTitle, `${list.length}名`, html);
    }
  };

  function attachArchiveEnhancementHooks() {
    window.setArchiveInsightMode = function (mode) {
      archiveInsightMode = VALID_INSIGHT_MODES.includes(mode) ? mode : 'pace';
      renderReconstructedArchiveInsightPanel();
    };

    ['renderArchiveSection', 'onArchiveYearPairChange', 'toggleFairCompareMode', 'setFairCompareMonth'].forEach(fnName => {
      if (typeof window[fnName] === 'function' && !window[fnName].__v165ArcHooked) {
        const orig = window[fnName];
        const wrapped = function () {
          const res = orig.apply(this, arguments);
          try {
            normalizeYearlySummaryTableFit();
            renderReconstructedArchiveInsightPanel();
          } catch (e) {
            console.warn('Archive v165 hook error:', e);
          }
          return res;
        };
        wrapped.__v165ArcHooked = true;
        window[fnName] = wrapped;
      }
    });

    try {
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
// 年度比較・歴代推移のKPI順整列 ＆ コラボ集計からのSetlist重複除外 (v172)
// - Setlist（歌枠・LIVE）のコラボは配信やイベント(Live)と重複するため、年度比較・歴代推移のコラボから除外
// - 活動バランス(レーダーチャート)の軸順もKPI順（配信時間→歌唱曲数→イベント→Full動画→Short動画→コラボ）に統一
// =========================================================================
(function bindArchiveKpiOrderAndNoSetlistCollab() {
  const KPI_METRIC_KEY_ORDER = ['hours', 'songs', 'events', 'full', 'short', 'collab'];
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
      // 歌唱曲数（曲数・形態・フル/ワンコーラス）は完全に保ったまま、collab のみ空にしてコラボ重複集計を防止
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
    // 既存のカスタムフラグを引き継ぐ
    Object.keys(orig).forEach(k => {
      if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
    });
    window[fnName] = wrapped;
  }

  function discoverAndWrapArchiveCollabGlobals() {
    reorderArchiveMetricMetaKeysInPlace();

    // 1) archive.js の主要公開エントリ関数をラップ
    [
      'renderArchiveSection',
      'selectArchiveCategory',
      'setArchiveCompareMode',
      'setStyleShiftMode',
      'setStyleShiftUnitMode',
      'setRadarScaleMode',
      'onArchiveYearPairChange'
    ].forEach(wrapFnWithNoSetlistCollab);

    // 2) archive.js 内のコラボ収集・コラボ詳細モーダル描画・モーダル内ソート関数を自動検出してラップ
    //    （「コラボ・共演一覧」「イベント共演」等を含み、インデックス(explorer)ではないトップレベル関数）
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
      if (src.includes('expDetailPane') || src.includes('explorerCollabFilter') || src.includes('bindArchiveKpiOrderAndNoSetlistCollab')) return;

      const isArchiveCollabFn =
        src.includes('コラボ・共演一覧') ||
        src.includes('イベント共演') ||
        (src.includes('歌枠・LIVE') && (src.includes('appData.setlist') || src.includes('コラボ歌唱') || src.includes('detailModal')));

      if (isArchiveCollabFn) {
        wrapFnWithNoSetlistCollab(name);
      } else if (
        // 歌唱曲数（songs）専用のスタイル内訳描画関数が別関数として存在し、ソロ/コラボ歌唱内訳を描画する場合は本来のsetlistを参照可能にする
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

  function getRadarLabelKpiRank(rawLabel) {
    const s = String(Array.isArray(rawLabel) ? rawLabel.join(' ') : (rawLabel || '')).replace(/\s+/g, '');
    if (/配信時間|配信/.test(s)) return 0;
    if (/歌唱曲数|歌枠|セットリスト/.test(s)) return 1;
    if (/イベント/.test(s)) return 2;
    if (/Full/i.test(s)) return 3;
    if (/Short/i.test(s)) return 4;
    if (/コラボ/.test(s)) return 5;
    return 99;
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
    if (!isMoved) return;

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

    if (config.options && typeof config.options.onClick === 'function' && !config.options.onClick.__v172RadarPermuted) {
      const origClick = config.options.onClick;
      const permutedClick = function (evt, elements, chart) {
        const mappedEls = Array.isArray(elements)
          ? elements.map(el => (el && typeof el.index === 'number' && perm[el.index] !== undefined)
              ? Object.assign(Object.create(Object.getPrototypeOf(el)), el, { index: perm[el.index] })
              : el)
          : elements;
        return origClick.call(this, evt, mappedEls, chart);
      };
      permutedClick.__v172RadarPermuted = true;
      config.options.onClick = permutedClick;
    }

    const cbObj = config.options && config.options.plugins && config.options.plugins.tooltip && config.options.plugins.tooltip.callbacks;
    if (cbObj && typeof cbObj === 'object') {
      const remapCtx = (ctx) => {
        if (!ctx || typeof ctx.dataIndex !== 'number' || perm[ctx.dataIndex] === undefined) return ctx;
        return Object.create(ctx, {
          dataIndex: { value: perm[ctx.dataIndex], enumerable: true }
        });
      };
      ['label', 'afterLabel', 'beforeLabel'].forEach(cbKey => {
        if (typeof cbObj[cbKey] === 'function' && !cbObj[cbKey].__v172RadarPermuted) {
          const origCb = cbObj[cbKey];
          const wrappedCb = function (ctx) {
            return origCb.call(this, remapCtx(ctx));
          };
          wrappedCb.__v172RadarPermuted = true;
          cbObj[cbKey] = wrappedCb;
        }
      });
    }
  }

  function attachChartAndModalCollabHooks() {
    if (typeof window.createChart === 'function' && !window.createChart.__v172ArcCollabHooked) {
      const origCreateChart = window.createChart;
      const wrappedCreateChart = function (key, canvasId, config) {
        try {
          if (canvasId === 'chartArchiveRadar') {
            permuteRadarChartToKpiOrder(config);
          }

          // 年度比較・歴代推移のコラボ内訳グラフから 0件の「歌枠・LIVE / Setlist」凡例を除外
          if (
            (canvasId === 'chartStyleComparePair' || canvasId === 'chartStyleYearlyTrend') &&
            typeof archiveSelectedMetric !== 'undefined' &&
            archiveSelectedMetric === 'collab' &&
            config && config.data && Array.isArray(config.data.datasets)
          ) {
            config.data.datasets = config.data.datasets.filter(ds => {
              const lbl = String((ds && ds.label) || '').trim();
              if (!/^(歌枠・LIVE|歌枠|セットリスト|セトリ|Setlist)$/i.test(lbl)) return true;
              const sum = (Array.isArray(ds.data) ? ds.data : []).reduce((a, v) => a + (Number(v) || 0), 0);
              return sum > 0;
            });
          }

          // 4つの比較・歴代グラフ上のクリック操作（詳細モーダル起動）でも Setlist コラボを集計外に保つ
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
        return origCreateChart.apply(this, arguments);
      };
      wrappedCreateChart.__v172ArcCollabHooked = true;
      window.createChart = wrappedCreateChart;
    }

    // 「コラボ・共演一覧」モーダルの件数内訳テキストに「歌枠・LIVE 0」が残る場合は綺麗に整形
    if (typeof window.openDetailModal === 'function' && !window.openDetailModal.__v172CollabCountHooked) {
      const origOpenDetail = window.openDetailModal;
      const wrappedOpenDetail = function (title, countText, bodyHtml) {
        let nextCount = countText;
        if (typeof title === 'string' && title.includes('コラボ・共演') && typeof nextCount === 'string') {
          nextCount = nextCount
            .replace(/\s*\/\s*歌枠・LIVE\s*0(?=[)\s/])/g, '')
            .replace(/(?<=[(])\s*歌枠・LIVE\s*0\s*\/\s*/g, '')
            .replace(/\(\s*歌枠・LIVE\s*0\s*\)/g, '');
        }
        return origOpenDetail.call(this, title, nextCount, bodyHtml);
      };
      wrappedOpenDetail.__v172CollabCountHooked = true;
      window.openDetailModal = wrappedOpenDetail;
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
