// =========================================================================
// 全データ横断クイック検索モーダル（Ctrl+K / Cmd+K / / キー対応）(v164)
// - 配信・動画(Full/Short/Youtube)・セトリ(歌唱曲まとめ/枠別)・イベント・リリース・Recordを串刺し検索
// =========================================================================
(function bindGlobalQuickSearchModal() {
  const QS_CATEGORIES = [
    { key: 'all',     label: 'すべて' },
    { key: 'stream',  label: '配信' },
    { key: 'setlist', label: 'セトリ' },
    { key: 'event',   label: 'イベント' },
    { key: 'video',   label: '動画' },
    { key: 'release', label: 'リリース' },
    { key: 'record',  label: 'Record' }
  ];
  const QS_MAX_RENDER = 80;

  let qsCategory = 'all';
  let qsActiveIdx = 0;
  let qsCurrentResults = [];
  let qsCachedIndex = null;
  let qsCachedSig = '';

  function toHiraNormalized(str) {
    return String(str == null ? '' : str)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
  }

  function computeQuickSearchDataSig() {
    if (typeof appData === 'undefined' || !appData) return '';
    return [
      window.__LOADED_DATA_SIGNATURE__ || '',
      (appData.streams || []).length,
      (appData.fullVideos || []).length,
      (appData.shortVideos || []).length,
      (appData.youtubeVideos || []).length,
      (appData.setlist || []).length,
      (appData.events || []).length,
      (appData.releases || []).length,
      (appData.records || []).length,
      (appData.notices || []).length
    ].join(':');
  }

  function invalidateQuickSearchCache() {
    qsCachedIndex = null;
    qsCachedSig = '';
  }

  function buildQuickSearchCatalog() {
    const sig = computeQuickSearchDataSig();
    if (qsCachedIndex && qsCachedSig === sig) return qsCachedIndex;

    const entries = [];
    if (typeof appData === 'undefined' || !appData) return entries;

    // 1) 配信 (streams)
    const qsSeriesFreqMap = typeof buildGlobalStreamSeriesAutoFreqMap === 'function' ? buildGlobalStreamSeriesAutoFreqMap() : null;
    (appData.streams || []).forEach(s => {
      if (!s || s.isError) return;
      const title = cleanSingleLineField(s.title || '(無題)');
      const tags = Array.isArray(s.tags) && s.tags.length ? s.tags : ['雑談'];
      const mainTag = tags[0] || '配信';
      const serList = typeof resolveEffectiveStreamSeriesList === 'function'
        ? resolveEffectiveStreamSeriesList(s, qsSeriesFreqMap)
        : (typeof resolveEffectiveStreamSeriesInfo === 'function' && resolveEffectiveStreamSeriesInfo(s, qsSeriesFreqMap) ? [resolveEffectiveStreamSeriesInfo(s, qsSeriesFreqMap)] : []);
      const seriesNames = serList.map(x => x && x.name).filter(Boolean);
      const grpList = typeof resolveEffectiveStreamGroupsList === 'function' ? resolveEffectiveStreamGroupsList(s) : [];
      const groupNames = grpList.map(x => x && x.name).filter(Boolean);
      const partners = typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(s) : splitPersonNames(s.collab || '');
      const durMin = Math.round(((typeof getStreamSeconds === 'function' ? getStreamSeconds(s) : (Number(s.hours) || 0) * 3600)) / 60);
      const durStr = durMin >= 60 ? `${Math.floor(durMin / 60)}h${String(durMin % 60).padStart(2, '0')}m` : `${durMin}m`;
      const dateStr = String(s.dateStr || '');
      const subParts = [
        tags.join('・'),
        durMin > 0 ? durStr : '',
        groupNames.length ? `グループ:${groupNames.join(' / ')}` : '',
        seriesNames.length ? `シリーズ:${seriesNames.join(' / ')}` : '',
        partners.length ? `共演:${partners.join(', ')}` : ''
      ].filter(Boolean);

      entries.push({
        cat: 'stream',
        badge: mainTag,
        badgeColor: typeof getStreamCatColor === 'function' ? getStreamCatColor(mainTag) : '#059669',
        title,
        dateDisp: dateStr,
        sortKey: String(s.sortKey || '').padEnd(12, '0'),
        subText: subParts.join(' · '),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} ${tags.join(' ')} ${groupNames.join(' ')} ${seriesNames.join(' ')} ${partners.join(' ')} ${dateStr} ${dateStr.replace(/\//g, '-')} ${s.note || ''}`),
        raw: s,
        kind: 'stream'
      });
    });

    // 2A) 動画 - Full (fullVideos)
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      const isExcl = typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded;
      const title = cleanSingleLineField(v.title || '(無題)');
      const tp = cleanSingleLineField(v.type || 'Solo') || 'Solo';
      const partners = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : [];
      const credits = [
        v.composer ? `Music:${cleanSingleLineField(v.composer)}` : '',
        v.illustrator ? `Illust:${cleanSingleLineField(v.illustrator)}` : '',
        v.movie ? `Movie:${cleanSingleLineField(v.movie)}` : '',
        v.mix ? `MIX:${cleanSingleLineField(v.mix)}` : ''
      ].filter(Boolean);
      const dateDispStr = String(v.dateStr || '').trim();
      entries.push({
        cat: 'video',
        badge: `Full · ${tp}`,
        badgeColor: typeof getFullTypeColor === 'function' ? getFullTypeColor(tp) : '#7c3aed',
        title,
        isExcluded: isExcl,
        dateDisp: dateDispStr,
        sortKey: String(v.sortKey || '').padEnd(12, '0'),
        subText: [partners.length ? `共演:${partners.join(', ')}` : '', ...credits, cleanSingleLineField(v.note || '')].filter(Boolean).join(' · '),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} Full 歌ってみた MV ${tp} ${partners.join(' ')} ${v.vocal || ''} ${v.composer || ''} ${v.illustrator || ''} ${v.movie || ''} ${v.mix || ''} ${v.dateStr || ''} ${(v.dateStr || '').replace(/\//g, '-')} ${v.note || ''}`),
        raw: v,
        kind: 'full'
      });
    });

    // 2B) 動画 - Short (shortVideos)
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      const title = cleanSingleLineField(v.title || '(無題)');
      const tp = cleanSingleLineField(v.category || v.type || 'Short') || 'Short';
      const partners = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : [];
      const dateDispStr = String(v.dateStr || '').trim();
      entries.push({
        cat: 'video',
        badge: 'Short',
        badgeColor: '#2563eb',
        title,
        isExcluded: !!v.isExcluded,
        dateDisp: dateDispStr,
        sortKey: String(v.sortKey || '').padEnd(12, '0'),
        subText: [tp, v.composer ? `Music:${cleanSingleLineField(v.composer)}` : '', partners.length ? `共演:${partners.join(', ')}` : '', cleanSingleLineField(v.note || '')].filter(Boolean).join(' · '),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} Short ショート ${tp} ${partners.join(' ')} ${v.composer || ''} ${v.dateStr || ''} ${(v.dateStr || '').replace(/\//g, '-')} ${v.note || ''}`),
        raw: v,
        kind: 'short'
      });
    });

    // 2C) 動画 - Youtube (youtubeVideos)
    (appData.youtubeVideos || []).forEach(v => {
      if (!v || v.isExcluded) return;
      const title = cleanSingleLineField(v.title || '(無題)');
      const ch = typeof normalizeYoutubeChannelName === 'function' ? normalizeYoutubeChannelName(v.channel) : cleanSingleLineField(v.channel || 'YouTube');
      const dispKind = typeof getYoutubeDisplayBadgeLabel === 'function' ? getYoutubeDisplayBadgeLabel(v) : cleanSingleLineField(v.category || v.kind || '動画');
      const partners = typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : [];
      const dateDispStr = String(v.dateStr || '').trim();
      entries.push({
        cat: 'video',
        badge: ch,
        badgeColor: typeof getYoutubeChannelColor === 'function' ? getYoutubeChannelColor(ch) : '#475569',
        title,
        dateDisp: dateDispStr,
        sortKey: String(v.sortKey || '').padEnd(12, '0'),
        subText: [dispKind, partners.length ? `共演:${partners.join(', ')}` : '', cleanSingleLineField(v.note || '')].filter(Boolean).join(' · '),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} YouTube ${ch} ${dispKind} ${partners.join(' ')} ${v.dateStr || ''} ${(v.dateStr || '').replace(/\//g, '-')} ${v.note || ''}`),
        raw: v,
        kind: 'youtube'
      });
    });

    // 3) セトリ (A: 楽曲ごとの歌唱履歴まとめ ＋ B: 歌枠・LIVE枠ごとのセットリスト)
    const songBuckets = new Map();
    const sessionBuckets = new Map();
    (appData.setlist || []).forEach(r => {
      if (!r) return;
      const notSung = typeof isSetlistRowNotSung === 'function' ? isSetlistRowNotSung(r) : !!r.isNotSung;
      const sessExcl = typeof isSetlistRowSessionExcluded === 'function' ? isSetlistRowSessionExcluded(r) : !!r.isExcluded;
      if (notSung || sessExcl) return;

      const songTitle = cleanSingleLineField(r.title || '');
      const streamTitle = cleanSingleLineField(r.streamTitle || 'セットリスト');
      const tp = typeof normalizeSetlistType === 'function' ? normalizeSetlistType(r.type || '歌枠') : cleanSingleLineField(r.type || '歌枠');
      const dateOnly = String(r.dateStr || '').split(' ')[0];
      const sk = String(r.sortKey || '').padEnd(12, '0');

      if (songTitle) {
        const sKey = (typeof normalizeSongCrossKey === 'function' && normalizeSongCrossKey(songTitle)) || toHiraNormalized(songTitle);
        if (!songBuckets.has(sKey)) {
          songBuckets.set(sKey, { titleFreq: {}, rows: [], latestSk: '', latestDate: '', latestStream: '', collabs: new Set() });
        }
        const sb = songBuckets.get(sKey);
        sb.rows.push(r);
        sb.titleFreq[songTitle] = (sb.titleFreq[songTitle] || 0) + 1;
        if (sk >= sb.latestSk) {
          sb.latestSk = sk;
          sb.latestDate = dateOnly;
          sb.latestStream = streamTitle;
        }
        splitPersonNames(r.collab || '').forEach(p => {
          if (p && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(p.trim())) sb.collabs.add(p.trim());
        });
      }

      const sessKey = `${dateOnly}__${streamTitle}__${tp}`;
      if (!sessionBuckets.has(sessKey)) {
        sessionBuckets.set(sessKey, { dateOnly, streamTitle, tp, sortKey: sk, rows: [], songs: [], collabs: new Set() });
      }
      const sess = sessionBuckets.get(sessKey);
      sess.rows.push(r);
      if (songTitle) sess.songs.push(songTitle);
      splitPersonNames(r.collab || '').forEach(p => {
        if (p && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(p.trim())) sess.collabs.add(p.trim());
      });
    });

    songBuckets.forEach(sb => {
      const bestPair = Object.entries(sb.titleFreq).sort((a, b) => b[1] - a[1])[0];
      const dispSong = (bestPair && bestPair[0]) || cleanSingleLineField(sb.rows[0].title || '(無題)');
      const collabArr = Array.from(sb.collabs);
      entries.push({
        cat: 'setlist',
        badge: '歌唱曲',
        badgeColor: '#d97706',
        title: dispSong,
        dateDisp: `計${sb.rows.length}回 · 最終 ${sb.latestDate}`,
        sortKey: sb.latestSk,
        subText: [`最新枠: ${sb.latestStream}`, collabArr.length ? `共演: ${collabArr.join(', ')}` : ''].filter(Boolean).join(' · '),
        titleNorm: toHiraNormalized(dispSong),
        hayNorm: toHiraNormalized(`${dispSong} 歌唱曲 セトリ ${sb.latestStream} ${collabArr.join(' ')} ${sb.latestDate}`),
        rows: sb.rows,
        songTitle: dispSong,
        kind: 'setlist_song',
        excludeFromRecent: true
      });
    });

    sessionBuckets.forEach(sess => {
      const collabArr = Array.from(sess.collabs);
      entries.push({
        cat: 'setlist',
        badge: `セトリ · ${sess.tp}`,
        badgeColor: typeof getSetlistTypeColor === 'function' ? getSetlistTypeColor(sess.tp) : '#be185d',
        title: sess.streamTitle,
        dateDisp: sess.dateOnly,
        sortKey: sess.sortKey,
        subText: [`全${sess.songs.length}曲`, collabArr.length ? `共演:${collabArr.join(', ')}` : '', sess.songs.slice(0, 6).join(' / ')].filter(Boolean).join(' · '),
        songsList: sess.songs,
        titleNorm: toHiraNormalized(sess.streamTitle),
        hayNorm: toHiraNormalized(`${sess.streamTitle} セトリ セットリスト ${sess.tp} ${sess.dateOnly} ${sess.dateOnly.replace(/\//g, '-')} ${collabArr.join(' ')} ${sess.songs.join(' ')}`),
        rows: sess.rows,
        kind: 'setlist_session',
        excludeFromRecent: true
      });
    });

    // 4) イベント (events)
    (appData.events || []).forEach(e => {
      if (!e) return;
      const title = cleanSingleLineField(e.title || '(無題)');
      const tp = cleanSingleLineField(e.type || 'イベント') || 'イベント';
      const partners = typeof getEventCollabPartners === 'function'
        ? getEventCollabPartners(e)
        : splitPersonNames(e.collab || '').filter(n => n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n.trim()));
      const linked = typeof getEventLinkedSetlistByDate === 'function' ? getEventLinkedSetlistByDate(e.dateStr, e) : [];
      const linkedSongNames = linked.map(r => cleanSingleLineField(r && r.title)).filter(Boolean);
      entries.push({
        cat: 'event',
        badge: tp,
        badgeColor: typeof getEventTypeColor === 'function' ? getEventTypeColor(tp) : '#e11d48',
        title,
        isExcluded: !!e.isExcluded,
        dateDisp: String(e.dateStr || ''),
        sortKey: String(e.sortKey || '').padEnd(12, '0'),
        subText: [
          linked.length ? `Setlist ${linked.length}曲` : '',
          partners.length ? `共演:${partners.join(', ')}` : '',
          cleanSingleLineField(e.note || '')
        ].filter(Boolean).join(' · '),
        linkedCount: linked.length,
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} イベント ${tp} ${partners.join(' ')} ${e.dateStr || ''} ${(e.dateStr || '').replace(/\//g, '-')} ${e.note || ''} ${linkedSongNames.join(' ')}`),
        raw: e,
        kind: 'event'
      });
    });

    // 5) リリース (releases)
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      const tp = cleanSingleLineField(rel.type || 'Album') || 'Album';
      const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
      const notSungCnt = tracks.filter(t => t && t.isNotSung).length;
      const dispTitle = (tracks.length === 1 && tracks[0].title)
        ? cleanSingleLineField(tracks[0].title)
        : cleanSingleLineField(rel.title || '(無題)');
      const partners = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
      const trackTitles = tracks.map(t => t.title).filter(Boolean);
      const trackCredits = tracks.map(t => `${t.composer || ''} ${t.collab || ''} ${t.comment || ''}`).join(' ');
      entries.push({
        cat: 'release',
        badge: `Release · ${tp}`,
        badgeColor: typeof getReleaseTypeColor === 'function' ? getReleaseTypeColor(tp) : '#c026d3',
        title: dispTitle,
        isExcluded: !!rel.isExcluded,
        dateDisp: String(rel.dateStr || ''),
        sortKey: String(rel.sortKey || '').padEnd(12, '0'),
        subText: [
          tracks.length >= 2 ? (notSungCnt > 0 ? `${tracks.length - notSungCnt}曲(全${tracks.length}曲)` : `全${tracks.length}曲`) : '',
          rel.illustrator ? `Illust:${cleanSingleLineField(rel.illustrator)}` : '',
          partners.length ? `参加:${partners.join(', ')}` : '',
          tracks.length >= 2 ? trackTitles.slice(0, 5).join(' / ') : cleanSingleLineField(rel.note || '')
        ].filter(Boolean).join(' · '),
        tracksList: tracks,
        titleNorm: toHiraNormalized(dispTitle),
        hayNorm: toHiraNormalized(`${dispTitle} ${rel.title || ''} リリース ${tp} ${rel.illustrator || ''} ${rel.note || ''} ${rel.dateStr || ''} ${(rel.dateStr || '').replace(/\//g, '-')} ${trackTitles.join(' ')} ${trackCredits}`),
        raw: rel,
        kind: 'release'
      });
    });

    // 6) Record・備考 (records + notices)
    (appData.records || []).forEach(rec => {
      if (!rec) return;
      const title = cleanSingleLineField(rec.title || '(無題)');
      const rangeStr = typeof formatRecordDateRangeDisplay === 'function' ? formatRecordDateRangeDisplay(rec) : String(rec.dateStr || '');
      entries.push({
        cat: 'record',
        badge: 'Record',
        badgeColor: '#b45309',
        title,
        isExcluded: !!rec.isExcluded,
        dateDisp: rangeStr,
        sortKey: String(rec.sortKey || '').padEnd(12, '0'),
        subText: cleanSingleLineField(rec.note || ''),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} Record 記念 達成 ${rangeStr} ${rec.dateStr || ''} ${(rec.dateStr || '').replace(/\//g, '-')} ${rec.note || ''}`),
        raw: rec,
        kind: 'record'
      });
    });

    (appData.notices || []).forEach(nt => {
      if (!nt) return;
      const title = cleanSingleLineField(nt.title || '(無題)');
      const tp = cleanSingleLineField(nt.type || '備考') || '備考';
      const rangeStr = typeof formatRecordDateRangeDisplay === 'function' ? formatRecordDateRangeDisplay(nt) : String(nt.dateStr || '');
      entries.push({
        cat: 'record',
        badge: tp,
        badgeColor: typeof getNoticeTypeColor === 'function' ? getNoticeTypeColor(tp) : '#64748b',
        title,
        isExcluded: !!nt.isExcluded,
        dateDisp: rangeStr,
        sortKey: String(nt.sortKey || '').padEnd(12, '0'),
        subText: cleanSingleLineField(nt.note || ''),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} ${tp} 備考 メンテ ${rangeStr} ${nt.dateStr || ''} ${(nt.dateStr || '').replace(/\//g, '-')} ${nt.note || ''}`),
        raw: nt,
        kind: 'notice'
      });
    });

    qsCachedIndex = entries;
    qsCachedSig = sig;
    return entries;
  }

  function highlightQueryTokensHtml(text, rawTokens) {
    const src = String(text == null ? '' : text);
    if (!src || !rawTokens || !rawTokens.length) return escapeHtml(src);
    const normSrc = toHiraNormalized(src);
    if (normSrc.length !== src.length) return escapeHtml(src);

    const intervals = [];
    rawTokens.forEach(tok => {
      if (!tok) return;
      let start = 0;
      while (start < normSrc.length) {
        const idx = normSrc.indexOf(tok, start);
        if (idx < 0) break;
        intervals.push([idx, idx + tok.length]);
        start = idx + tok.length;
      }
    });
    if (!intervals.length) return escapeHtml(src);

    intervals.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    const merged = [intervals[0].slice()];
    for (let i = 1; i < intervals.length; i++) {
      const prev = merged[merged.length - 1];
      const cur = intervals[i];
      if (cur[0] <= prev[1]) prev[1] = Math.max(prev[1], cur[1]);
      else merged.push(cur.slice());
    }

    let out = '';
    let pos = 0;
    merged.forEach(([s, e]) => {
      if (s > pos) out += escapeHtml(src.slice(pos, s));
      out += `<mark class="qs-hl">${escapeHtml(src.slice(s, e))}</mark>`;
      pos = e;
    });
    if (pos < src.length) out += escapeHtml(src.slice(pos));
    return out;
  }

  function buildDynamicSubtitle(entry, normTokens) {
    if (!normTokens.length) return entry.subText || '';
    if (entry.kind === 'release' && Array.isArray(entry.tracksList) && entry.tracksList.length >= 2) {
      const hitTracks = entry.tracksList.filter(tr => {
        const tn = toHiraNormalized(`${tr.title || ''} ${tr.composer || ''} ${tr.collab || ''} ${tr.comment || ''}`);
        return normTokens.some(tok => tn.includes(tok));
      });
      if (hitTracks.length) {
        const trLabels = hitTracks.slice(0, 4).map((tr, i) => {
          const ord = typeof formatReleaseTrackOrderLabel === 'function' ? formatReleaseTrackOrderLabel(tr.order, i + 1) : '';
          return `${ord ? `${ord} ` : ''}${tr.title}${tr.isNotSung ? ' (未歌唱)' : ''}`;
        });
        return `一致収録曲: ${trLabels.join(' / ')}${hitTracks.length > 4 ? ` ほか${hitTracks.length - 4}曲` : ''}`;
      }
    }
    if (entry.kind === 'setlist_session' && Array.isArray(entry.songsList) && entry.songsList.length) {
      const hitSongs = entry.songsList.filter(sn => normTokens.some(tok => toHiraNormalized(sn).includes(tok)));
      if (hitSongs.length) {
        return `全${entry.songsList.length}曲 · 歌唱: ${hitSongs.slice(0, 5).join(' / ')}${hitSongs.length > 5 ? ` ほか${hitSongs.length - 5}曲` : ''}`;
      }
    }
    return entry.subText || '';
  }

  function renderQuickSearchModalContent() {
    const inp = document.getElementById('quickSearchInput');
    const clrBtn = document.getElementById('quickSearchClearBtn');
    const catBar = document.getElementById('quickSearchCatBar');
    const cntLbl = document.getElementById('quickSearchCountLabel');
    const listEl = document.getElementById('quickSearchResultsList');
    if (!listEl) return;

    const rawQ = (inp ? inp.value : '').trim();
    if (clrBtn) clrBtn.classList.toggle('hidden', !rawQ);

    const normTokens = toHiraNormalized(rawQ).split(/\s+/).filter(Boolean);
    const catalog = buildQuickSearchCatalog();

    let allMatched = [];
    if (!normTokens.length) {
      allMatched = catalog
        .filter(e => !e.excludeFromRecent && !e.isExcluded)
        .slice()
        .sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    } else {
      catalog.forEach(e => {
        for (let i = 0; i < normTokens.length; i++) {
          if (!e.hayNorm.includes(normTokens[i])) return;
        }
        let score = 0;
        const joinedQ = normTokens.join('');
        if (e.titleNorm === joinedQ) score += 120;
        else if (e.titleNorm.startsWith(normTokens[0])) score += 70;
        if (normTokens.every(t => e.titleNorm.includes(t))) score += 45;
        else if (normTokens.some(t => e.titleNorm.includes(t))) score += 20;
        if (e.kind === 'setlist_song' && score >= 45) score += 15;
        if (e.isExcluded) score -= 25;
        allMatched.push({ entry: e, score });
      });
      allMatched.sort((a, b) => (b.score - a.score) || b.entry.sortKey.localeCompare(a.entry.sortKey));
      allMatched = allMatched.map(x => x.entry);
    }

    const catCounts = { all: allMatched.length };
    QS_CATEGORIES.forEach(c => {
      if (c.key !== 'all') catCounts[c.key] = 0;
    });
    allMatched.forEach(e => {
      catCounts[e.cat] = (catCounts[e.cat] || 0) + 1;
    });

    if (catBar) {
      catBar.innerHTML = QS_CATEGORIES.map(c => {
        const on = qsCategory === c.key;
        const cnt = catCounts[c.key] || 0;
        return `<button type="button" onclick="setQuickSearchCategory('${c.key}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer transition whitespace-nowrap ${on ? 'qs-cat-pill-on' : 'qs-cat-pill-off'}">
          <span>${escapeHtml(c.label)}</span>${normTokens.length ? `<span class="ml-1 font-mono text-[9.5px] opacity-80">${cnt}</span>` : ''}
        </button>`;
      }).join('');
    }

    const catFiltered = qsCategory === 'all'
      ? allMatched
      : allMatched.filter(e => e.cat === qsCategory);

    const maxShow = normTokens.length ? QS_MAX_RENDER : 20;
    qsCurrentResults = catFiltered.slice(0, maxShow);
    if (qsActiveIdx >= qsCurrentResults.length) qsActiveIdx = Math.max(0, qsCurrentResults.length - 1);

    if (cntLbl) {
      cntLbl.textContent = normTokens.length
        ? (catFiltered.length > maxShow ? `${catFiltered.length}件中 上位${maxShow}件` : `${catFiltered.length}件ヒット`)
        : `最近の活動 ${qsCurrentResults.length}件`;
    }

    if (!qsCurrentResults.length) {
      listEl.innerHTML = `<div class="py-12 px-4 text-center text-xs text-slate-400">${normTokens.length ? '条件に一致するデータが見つかりませんでした' : '表示できるデータがありません'}</div>`;
      return;
    }

    listEl.innerHTML = qsCurrentResults.map((entry, idx) => {
      const isAct = idx === qsActiveIdx;
      const bCol = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(entry.badgeColor) : entry.badgeColor;
      const titleHtml = highlightQueryTokensHtml(entry.title, normTokens);
      const dynSub = buildDynamicSubtitle(entry, normTokens);
      const subHtml = dynSub ? highlightQueryTokensHtml(dynSub, normTokens) : '';

      let subActionBtn = '';
      if (entry.kind === 'setlist_song') {
        subActionBtn = `<button type="button" onclick="event.stopPropagation(); openQuickSearchSongCarte(${idx})" class="px-2 py-0.5 rounded-[2px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0">楽曲カルテ ▸</button>`;
      } else if (entry.kind === 'event' && entry.linkedCount > 0) {
        subActionBtn = `<button type="button" onclick="event.stopPropagation(); openQuickSearchSubSetlist(${idx})" class="px-2 py-0.5 rounded-[2px] ev-setlist-btn text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0">Setlist (${entry.linkedCount}) ›</button>`;
      } else if (entry.kind === 'stream' && entry.raw && typeof getStreamLinkedSetlist === 'function') {
        const sl = getStreamLinkedSetlist(entry.raw);
        if (sl.length > 0) {
          subActionBtn = `<button type="button" onclick="event.stopPropagation(); openQuickSearchSubSetlist(${idx})" class="px-2 py-0.5 rounded-[2px] ev-setlist-btn text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0">Setlist (${sl.length}) ›</button>`;
        }
      }

      return `<div data-qs-idx="${idx}" onclick="activateQuickSearchResult(${idx})" onmouseenter="setQuickSearchActiveIdx(${idx})" class="qs-result-row ${isAct ? 'is-active' : ''} px-3.5 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer ${entry.isExcluded ? 'opacity-60' : ''}">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-bold text-white leading-tight shrink-0" style="background-color:${bCol};">${escapeHtml(entry.badge)}</span>
            <span class="text-xs font-bold text-slate-800 break-words">${titleHtml}</span>
          </div>
          ${subHtml ? `<div class="mt-0.5 text-[10.5px] text-slate-500 truncate">${subHtml}</div>` : ''}
        </div>
        <div class="flex items-center gap-2 shrink-0">
          ${subActionBtn}
          <span class="font-mono text-[10.5px] text-slate-400 whitespace-nowrap">${escapeHtml(entry.dateDisp || '')}</span>
          <span class="text-xs font-bold text-purple-600">›</span>
        </div>
      </div>`;
    }).join('');
  }

  function syncActiveRowHighlightOnly() {
    const listEl = document.getElementById('quickSearchResultsList');
    if (!listEl) return;
    const rows = listEl.querySelectorAll('[data-qs-idx]');
    rows.forEach((row, i) => {
      row.classList.toggle('is-active', i === qsActiveIdx);
    });
  }

  window.openQuickSearchModal = function () {
    const modal = document.getElementById('quickSearchModal');
    if (!modal) return;
    invalidateQuickSearchCache();
    modal.classList.remove('hidden');
    qsActiveIdx = 0;
    renderQuickSearchModalContent();
    const inp = document.getElementById('quickSearchInput');
    if (inp) {
      requestAnimationFrame(() => {
        inp.focus();
        inp.select();
      });
    }
  };

  window.closeQuickSearchModal = function () {
    const modal = document.getElementById('quickSearchModal');
    if (modal) modal.classList.add('hidden');
  };

  window.clearQuickSearchInput = function () {
    const inp = document.getElementById('quickSearchInput');
    if (inp) {
      inp.value = '';
      inp.focus();
    }
    qsActiveIdx = 0;
    renderQuickSearchModalContent();
  };

  window.setQuickSearchCategory = function (catKey) {
    qsCategory = QS_CATEGORIES.some(c => c.key === catKey) ? catKey : 'all';
    qsActiveIdx = 0;
    renderQuickSearchModalContent();
    document.getElementById('quickSearchInput')?.focus();
  };

  window.setQuickSearchActiveIdx = function (idx) {
    const n = Number(idx);
    if (!Number.isFinite(n) || n < 0 || n >= qsCurrentResults.length) return;
    qsActiveIdx = n;
    syncActiveRowHighlightOnly();
  };

  window.onQuickSearchInput = function () {
    qsActiveIdx = 0;
    renderQuickSearchModalContent();
  };

  window.onQuickSearchKeyDown = function (ev) {
    if (!ev || ev.isComposing) return;
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (qsCurrentResults.length) {
        qsActiveIdx = (qsActiveIdx + 1) % qsCurrentResults.length;
        syncActiveRowHighlightOnly();
        document.querySelector(`#quickSearchResultsList [data-qs-idx="${qsActiveIdx}"]`)?.scrollIntoView({ block: 'nearest' });
      }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (qsCurrentResults.length) {
        qsActiveIdx = (qsActiveIdx - 1 + qsCurrentResults.length) % qsCurrentResults.length;
        syncActiveRowHighlightOnly();
        document.querySelector(`#quickSearchResultsList [data-qs-idx="${qsActiveIdx}"]`)?.scrollIntoView({ block: 'nearest' });
      }
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      if (qsCurrentResults.length) {
        window.activateQuickSearchResult(qsActiveIdx);
      }
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      window.closeQuickSearchModal();
    }
  };

  window.openQuickSearchSongCarte = function (idx) {
    const entry = qsCurrentResults[idx];
    if (!entry || !entry.songTitle) return;
    window.closeQuickSearchModal();
    if (typeof jumpExplorerToSong === 'function') {
      jumpExplorerToSong(entry.songTitle);
    }
  };

  window.openQuickSearchSubSetlist = function (idx) {
    const entry = qsCurrentResults[idx];
    if (!entry || !entry.raw) return;
    window.closeQuickSearchModal();
    if (entry.kind === 'event' && typeof openEventSetlistModal === 'function') {
      openEventSetlistModal(entry.raw.dateStr, cleanSingleLineField(entry.raw.title || ''));
    } else if (entry.kind === 'stream' && typeof openStreamSetlistModal === 'function') {
      openStreamSetlistModal(entry.raw._uid);
    }
  };

  window.activateQuickSearchResult = function (idx) {
    const entry = qsCurrentResults[idx];
    if (!entry) return;
    window.closeQuickSearchModal();

    if (entry.kind === 'stream' && entry.raw) {
      if (typeof openSingleStreamModal === 'function') openSingleStreamModal(entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('stream', entry.raw);
    } else if (entry.kind === 'full' && entry.raw) {
      if (typeof openSingleVideoModal === 'function') openSingleVideoModal('full', entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('full', entry.raw);
    } else if (entry.kind === 'short' && entry.raw) {
      if (typeof openSingleVideoModal === 'function') openSingleVideoModal('short', entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('short', entry.raw);
    } else if (entry.kind === 'youtube' && entry.raw) {
      if (typeof openSingleYoutubeModal === 'function') openSingleYoutubeModal(entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('youtube', entry.raw);
    } else if (entry.kind === 'setlist_song') {
      if (typeof showSetlistDetailModal === 'function') {
        showSetlistDetailModal(`「${entry.songTitle}」歌唱履歴`, entry.rows || [], { forceRawRows: true });
      } else if (typeof jumpExplorerToSong === 'function') {
        jumpExplorerToSong(entry.songTitle);
      }
    } else if (entry.kind === 'setlist_session') {
      if (typeof showSetlistDetailModal === 'function') {
        showSetlistDetailModal(`${entry.dateDisp} ${entry.title}`, entry.rows || [], { isSingleSession: true });
      }
    } else if (entry.kind === 'event' && entry.raw) {
      if (typeof openSingleEventModal === 'function') openSingleEventModal(entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('event', entry.raw);
    } else if (entry.kind === 'release' && entry.raw) {
      if (typeof openSingleReleaseModal === 'function') openSingleReleaseModal(entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('release', entry.raw);
    } else if ((entry.kind === 'record' || entry.kind === 'notice') && entry.raw) {
      if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail(entry.kind, entry.raw);
    }
  };

  // グローバルショートカット：Ctrl+K / Cmd+K および入力欄フォーカス外の「/」キー
  window.addEventListener('keydown', (ev) => {
    if (!ev || ev.isComposing) return;
    const isCmdK = (ev.ctrlKey || ev.metaKey) && !ev.altKey && String(ev.key || '').toLowerCase() === 'k';
    if (isCmdK) {
      const editM = document.getElementById('editModal');
      if (editM && !editM.classList.contains('hidden')) return;
      ev.preventDefault();
      const modal = document.getElementById('quickSearchModal');
      if (modal && !modal.classList.contains('hidden')) {
        window.closeQuickSearchModal();
      } else {
        window.openQuickSearchModal();
      }
      return;
    }

    if (ev.key === '/' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      const active = document.activeElement;
      const tag = active && active.tagName ? active.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (active && active.isContentEditable)) {
        return;
      }
      const editM = document.getElementById('editModal');
      if (editM && !editM.classList.contains('hidden')) return;
      const modal = document.getElementById('quickSearchModal');
      if (modal && !modal.classList.contains('hidden')) return;
      ev.preventDefault();
      window.openQuickSearchModal();
    }
  });

  function initQuickSearchShortcutBadge() {
    const kbd = document.getElementById('quickSearchShortcutKbd');
    if (kbd && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '')) {
      kbd.textContent = '⌘K';
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initQuickSearchShortcutBadge, { once: true });
  } else {
    initQuickSearchShortcutBadge();
  }
})();
