// =========================================================================
// 14. TAB: 比較（年度比較・活動バランス・月別/累計比較・比較インサイト・スタイル推移）
//     v135: セトリ未記録年(2020年)の「未記録」扱い＆平均分母除外、投稿媒体別比較、
//           全5ソース統合コラボ(配信/動画/歌枠・LIVE/イベント共演/リリース)、常時配信リンク合算
// =========================================================================
let archiveSelectedMetric = 'hours'; // 'hours' | 'full' | 'short' | 'events' | 'collab' | 'songs'
let archiveLastStreamStyleMode = 'time';
let archiveLastFullStyleMode = 'fullType';
let archiveLastShortStyleMode = 'shortCat';
let archiveLastEventStyleMode = 'eventType';
let archiveLastCollabStyleMode = 'collabSource';
let archiveLastSongStyleMode = 'setlistType';

const ARCHIVE_METRIC_META = {
  hours:  { key: 'hours',  label: '配信時間',   unit: 'h',  fixed1: true,  colorA: '#e11d48', colorB: '#0284c7' },
  full:   { key: 'full',   label: 'Full動画',   unit: '本', fixed1: false, colorA: '#e11d48', colorB: '#0284c7' },
  short:  { key: 'short',  label: 'Short動画',  unit: '本', fixed1: false, colorA: '#e11d48', colorB: '#0284c7' },
  events: { key: 'events', label: 'イベント',   unit: '回', fixed1: false, colorA: '#e11d48', colorB: '#0284c7' },
  collab: { key: 'collab', label: 'コラボ',     unit: '件', fixed1: false, colorA: '#e11d48', colorB: '#0284c7' },
  songs:  { key: 'songs',  label: '歌唱曲数',   unit: '曲', fixed1: false, colorA: '#e11d48', colorB: '#0284c7' }
};

const ARCHIVE_STYLE_SUBMODES = {
  hours:  [
    { mode: 'time',      label: '時間帯別' },
    { mode: 'dow',       label: '曜日別' },
    { mode: 'streamTag', label: '配信種別' },
    { mode: 'duration',  label: '時間枠別' }
  ],
  full:   [
    { mode: 'fullType',     label: '動画種別' },
    { mode: 'fullPlatform', label: '投稿媒体別' }
  ],
  short:  [
    { mode: 'shortCat',      label: '動画種別' },
    { mode: 'shortPlatform', label: '投稿媒体別' }
  ],
  events: [
    { mode: 'eventType',    label: 'イベント種別' },
    { mode: 'eventChannel', label: '開催形式' }
  ],
  collab: [
    { mode: 'collabSource', label: 'コラボ形態別' }
  ],
  songs:  [
    { mode: 'setlistType',   label: '歌唱種別' },
    { mode: 'setlistChorus', label: 'フル/ワンコーラス' }
  ]
};

const ARCHIVE_COLLAB_SOURCES = [
  { key: 'stream',  label: '配信',       color: '#7c5cc4' },
  { key: 'video',   label: '動画',       color: '#4f65c7' },
  { key: 'singing', label: '歌枠・LIVE', color: '#de9e2b' },
  { key: 'event',   label: 'イベント共演', color: '#cf4a55' },
  { key: 'release', label: 'リリース',   color: '#b05ca6' }
];

const ARCHIVE_DOW_DEFS = [
  { key: '1', idx: 1, label: '月曜', color: '#4f65c7' },
  { key: '2', idx: 2, label: '火曜', color: '#cf4a55' },
  { key: '3', idx: 3, label: '水曜', color: '#2f84cf' },
  { key: '4', idx: 4, label: '木曜', color: '#2f9e74' },
  { key: '5', idx: 5, label: '金曜', color: '#de9e2b' },
  { key: '6', idx: 6, label: '土曜', color: '#7c5cc4' },
  { key: '0', idx: 0, label: '日曜', color: '#de7935' }
];

function getDefaultStyleModeForCategory(catKey) {
  if (catKey === 'hours') return archiveLastStreamStyleMode || 'time';
  if (catKey === 'full') return archiveLastFullStyleMode || 'fullType';
  if (catKey === 'short') return archiveLastShortStyleMode || 'shortCat';
  if (catKey === 'events') return archiveLastEventStyleMode || 'eventType';
  if (catKey === 'collab') return archiveLastCollabStyleMode || 'collabSource';
  if (catKey === 'songs') return archiveLastSongStyleMode || 'setlistType';
  return 'time';
}

function getCategoryForStyleMode(mode) {
  for (const [catKey, list] of Object.entries(ARCHIVE_STYLE_SUBMODES)) {
    if (list.some(x => x.mode === mode)) return catKey;
  }
  return 'hours';
}

let _archiveDuelActions = [];
function resetArchiveDuelActions() {
  _archiveDuelActions = [];
}
function registerArchiveDuelAction(fn) {
  if (typeof fn !== 'function') return '';
  const idx = _archiveDuelActions.length;
  _archiveDuelActions.push(fn);
  return `runArchiveDuelAction(${idx})`;
}
function runArchiveDuelAction(idx) {
  const fn = _archiveDuelActions[idx];
  if (typeof fn === 'function') fn();
}

// -------------------------------------------------------------------------
// 1. 配信リンク合算（linkId）対応セッション構築ヘルパー
// -------------------------------------------------------------------------
function buildArchiveStreamSessions() {
  const rawStreams = Array.isArray(appData.streams) ? appData.streams : [];
  const byLink = new Map();
  rawStreams.forEach(s => {
    if (!s) return;
    const lid = String(s.linkId || '').trim();
    if (lid) {
      if (!byLink.has(lid)) byLink.set(lid, []);
      byLink.get(lid).push(s);
    }
  });

  const seenLinkIds = new Set();
  const sessions = [];

  rawStreams.forEach(s => {
    if (!s) return;
    const lid = String(s.linkId || '').trim();
    if (lid && byLink.has(lid) && byLink.get(lid).length >= 2) {
      if (seenLinkIds.has(lid)) return;
      seenLinkIds.add(lid);
      const grp = byLink.get(lid).slice().sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
      const validParts = grp.filter(x => !x.isError);
      if (!validParts.length) return; // 全枠エラーのみの場合は有効配信に含めない
      const prim = validParts[0];
      const totSec = grp.reduce((acc, p) => acc + getStreamSeconds(p), 0);
      const tagSet = new Set();
      const colSet = new Set();
      grp.forEach(p => {
        (Array.isArray(p.tags) ? p.tags : []).forEach(t => { if (t) tagSet.add(t); });
        getStreamCollabPartners(p).forEach(c => { if (c) colSet.add(c); });
      });
      const tagsArr = Array.from(tagSet);
      const colsArr = Array.from(colSet);
      sessions.push({
        primary: prim,
        parts: grp,
        isMerged: grp.length >= 2,
        year: prim.year,
        month: prim.month,
        day: prim.day,
        hour: typeof prim.hour === 'number' ? prim.hour : 0,
        dow: typeof prim.dow === 'number' ? prim.dow : 0,
        dateStr: prim.dateStr || '',
        sortKey: String(prim.sortKey || ''),
        title: cleanSingleLineField(prim.title || '(無題)'),
        totalSeconds: totSec,
        tags: tagsArr,
        collabPartners: colsArr,
        hasCollab: colsArr.length > 0 || tagsArr.includes('コラボ')
      });
      return;
    }

    if (s.isError) return;
    const cols = getStreamCollabPartners(s);
    const tags = Array.isArray(s.tags) ? s.tags.slice() : [];
    sessions.push({
      primary: s,
      parts: [s],
      isMerged: false,
      year: s.year,
      month: s.month,
      day: s.day,
      hour: typeof s.hour === 'number' ? s.hour : 0,
      dow: typeof s.dow === 'number' ? s.dow : 0,
      dateStr: s.dateStr || '',
      sortKey: String(s.sortKey || ''),
      title: cleanSingleLineField(s.title || '(無題)'),
      totalSeconds: getStreamSeconds(s),
      tags,
      collabPartners: cols,
      hasCollab: cols.length > 0 || tags.includes('コラボ')
    });
  });

  return sessions;
}

// -------------------------------------------------------------------------
// 2. 全5ソース統合コラボ抽出＆専用詳細モーダル
//    形態：配信 / 動画(Full・Short・Youtube外部共演) / 歌枠・LIVE / イベント共演 / リリース
// -------------------------------------------------------------------------
let _archiveCollabModalState = { title: '', entries: [], sortOrder: 'desc', focusSource: 'all' };

function splitArchiveValidPartners(rawStr) {
  if (!rawStr) return [];
  const out = [];
  splitPersonNames(rawStr).forEach(raw => {
    const n = cleanSingleLineField(raw);
    if (!n || /^(-|－)$/.test(n) || /^(雪見|yukimi|ゆきみ)$/i.test(n)) return;
    if (!out.includes(n)) out.push(n);
  });
  return out;
}

function collectArchiveCollabEntries(yearsFilter = null, monthFilter = null, sourceKeyFilter = null, maxMonthCap = null) {
  const ySet = yearsFilter ? new Set((Array.isArray(yearsFilter) ? yearsFilter : [yearsFilter]).map(Number)) : null;
  const capM = Number(maxMonthCap);
  const hasCap = Number.isFinite(capM) && capM >= 1 && capM <= 11;
  const matchYear = y => !ySet || ySet.has(Number(y));
  const matchMonth = m => (!monthFilter || Number(m) === Number(monthFilter)) && (!hasCap || Number(m) <= capM);
  const rows = [];

  // 1) 配信（リンク枠を常時合算）
  if (!sourceKeyFilter || sourceKeyFilter === 'stream') {
    const sessions = buildArchiveStreamSessions();
    sessions.forEach(sess => {
      if (!sess.hasCollab || !matchYear(sess.year) || !matchMonth(sess.month)) return;
      const linkBadge = sess.isMerged ? renderStreamLinkBadge(sess.primary, true) : '';
      const tagBadges = sess.tags.slice(0, 3).map(t => renderColoredBadge(t, getStreamCatColor(t))).join(' ');
      rows.push({
        sourceKey: 'stream',
        sourceLabel: '配信',
        year: sess.year,
        month: sess.month,
        dateStr: sess.dateStr,
        dateOnly: String(sess.dateStr || '').split(' ')[0],
        sortKey: sess.sortKey,
        title: sess.title,
        subTitle: sess.isMerged ? `合計 ${formatSecondsHMS(sess.totalSeconds)}（${sess.parts.length}枠合算）` : formatSecondsHMS(sess.totalSeconds),
        thumbHtml: renderStreamThumbHtml(sess.primary.thumb, sess.title, sess.primary.thumbPos, sess.primary._uid),
        badgesHtml: [renderColoredBadge('配信', '#7c5cc4'), tagBadges, linkBadge].filter(Boolean).join(' '),
        partners: sess.collabPartners,
        rawParts: sess.parts,
        actionType: 'stream'
      });
    });
  }

  // 2) 動画（Fullコラボ ＋ Shortコラボ ＋ Youtube外部共演）
  if (!sourceKeyFilter || sourceKeyFilter === 'video') {
    (appData.fullVideos || []).forEach(v => {
      if (!v || isFullVideoExcluded(v) || !matchYear(v.year) || !matchMonth(v.month)) return;
      const ps = getVideoCollabPartners(v);
      const isColType = /collab|コラボ|合唱/i.test(String(v.type || ''));
      if (!ps.length && !isColType) return;
      const cleanT = cleanSingleLineField(v.title || '(無題)');
      rows.push({
        sourceKey: 'video',
        sourceLabel: '動画',
        year: v.year,
        month: v.month,
        dateStr: v.dateStr || '',
        dateOnly: String(v.dateStr || '').split(' ')[0],
        sortKey: String(v.sortKey || ''),
        title: cleanT,
        subTitle: v.platform || 'YouTube',
        thumbHtml: renderVideoThumbHtml(v.url, cleanT, v.thumbUrl, v.thumbPos, v._uid),
        badgesHtml: renderColoredBadge(`Full · ${v.type || 'Collab'}`, getFullTypeColor(v.type || 'Collab')),
        partners: ps,
        rawVideo: v,
        videoKind: 'full',
        actionType: 'video'
      });
    });

    (appData.shortVideos || []).forEach(v => {
      if (!v || v.isExcluded || !matchYear(v.year) || !matchMonth(v.month)) return;
      const ps = getVideoCollabPartners(v);
      if (!ps.length && !/collab|コラボ/i.test(String(v.category || ''))) return;
      const cleanT = cleanSingleLineField(v.title || '(無題)');
      rows.push({
        sourceKey: 'video',
        sourceLabel: '動画',
        year: v.year,
        month: v.month,
        dateStr: v.dateStr || '',
        dateOnly: String(v.dateStr || '').split(' ')[0],
        sortKey: String(v.sortKey || ''),
        title: cleanT,
        subTitle: v.platform || 'YouTube',
        thumbHtml: renderVideoThumbHtml(v.url, cleanT, v.thumbUrl, v.thumbPos, v._uid),
        badgesHtml: renderColoredBadge(`Short · ${v.category || 'Shortのみ'}`, getShortCatColor(v.category)),
        partners: ps,
        rawVideo: v,
        videoKind: 'short',
        actionType: 'video'
      });
    });

    (appData.youtubeVideos || []).forEach(v => {
      if (!v || v.isExcluded || !matchYear(v.year) || !matchMonth(v.month)) return;
      const ps = getYoutubeCollabPartners(v);
      if (!ps.length) return;
      const ch = normalizeYoutubeChannelName(v.channel);
      const cleanT = cleanSingleLineField(v.title || '(無題)');
      rows.push({
        sourceKey: 'video',
        sourceLabel: '動画',
        year: v.year,
        month: v.month,
        dateStr: v.dateStr || '',
        dateOnly: String(v.dateStr || '').split(' ')[0],
        sortKey: String(v.sortKey || ''),
        title: cleanT,
        subTitle: `Youtube（${ch}）`,
        thumbHtml: renderVideoThumbHtml(v.url, cleanT, v.thumbUrl, v.thumbPos, v._uid),
        badgesHtml: renderColoredBadge(`Youtube · ${ch}`, getYoutubeChannelColor(ch)),
        partners: ps,
        rawVideo: v,
        videoKind: 'youtube',
        actionType: 'youtube'
      });
    });
  }

  // 3) 歌枠・LIVE（Setlistコラボ歌唱枠）
  if (!sourceKeyFilter || sourceKeyFilter === 'singing') {
    const sessMap = new Map();
    (appData.setlist || []).forEach(r => {
      if (!r || isSetlistRowExcluded(r) || !matchYear(r.year) || !matchMonth(r.month) || !r.collab) return;
      const ps = splitArchiveValidPartners(r.collab);
      if (!ps.length) return;
      const dPart = String(r.dateStr || '').split(' ')[0];
      const normTp = normalizeSetlistType(r.type || '歌枠');
      const stTitle = cleanSingleLineField(r.streamTitle || '(無題)');
      const sKey = `${dPart}__${stTitle}__${normTp}`;
      if (!sessMap.has(sKey)) {
        sessMap.set(sKey, {
          year: r.year,
          month: r.month,
          dateStr: r.dateStr || '',
          dateOnly: dPart,
          sortKey: String(r.sortKey || ''),
          streamTitle: stTitle,
          normTp,
          partners: [],
          collabRows: []
        });
      }
      const entry = sessMap.get(sKey);
      entry.collabRows.push(r);
      ps.forEach(p => { if (!entry.partners.includes(p)) entry.partners.push(p); });
    });

    sessMap.forEach(sess => {
      const uniqTitles = [];
      sess.collabRows.forEach(x => {
        const t = cleanSingleLineField(x.title);
        if (t && !uniqTitles.includes(t)) uniqTitles.push(t);
      });
      const songPreview = uniqTitles.slice(0, 3).join(' / ') +
        (uniqTitles.length > 3 ? ` ほか${uniqTitles.length - 3}曲` : '');
      rows.push({
        sourceKey: 'singing',
        sourceLabel: '歌枠・LIVE',
        year: sess.year,
        month: sess.month,
        dateStr: sess.dateStr,
        dateOnly: sess.dateOnly,
        sortKey: sess.sortKey,
        title: sess.streamTitle,
        subTitle: `コラボ歌唱 ${sess.collabRows.length}曲：${songPreview}`,
        thumbHtml: '',
        badgesHtml: renderColoredBadge(`Setlist · ${sess.normTp}`, getSetlistTypeColor(sess.normTp)),
        partners: sess.partners,
        sessionMatch: { dateStr: sess.dateStr, streamTitle: sess.streamTitle, normTp: sess.normTp },
        actionType: 'setlistSession'
      });
    });
  }

  // 4) イベント共演（Eventコラボ欄）
  if (!sourceKeyFilter || sourceKeyFilter === 'event') {
    (appData.events || []).forEach(ev => {
      if (!ev || ev.isExcluded || !matchYear(ev.year) || !matchMonth(ev.month)) return;
      const ps = typeof getEventCollabPartners === 'function' ? getEventCollabPartners(ev) : splitArchiveValidPartners(ev.collab);
      if (!ps.length) return;
      const cleanT = cleanSingleLineField(ev.title || '(無題)');
      const tp = String(ev.type || 'Live').trim() || 'Live';
      const ch = ev.channel || classifyEventChannel(ev.title, ev.type);
      rows.push({
        sourceKey: 'event',
        sourceLabel: 'イベント共演',
        year: ev.year,
        month: ev.month,
        dateStr: ev.dateStr || '',
        dateOnly: String(ev.dateStr || '').split(' ')[0],
        sortKey: String(ev.sortKey || ''),
        title: cleanT,
        subTitle: ch,
        thumbHtml: ev.thumb ? renderStreamThumbHtml(ev.thumb, cleanT, ev.thumbPos, ev._uid) : '',
        badgesHtml: renderColoredBadge(`Event · ${tp}`, getEventTypeColor(tp)),
        partners: ps,
        rawEvent: ev,
        actionType: 'event'
      });
    });
  }

  // 5) リリース（収録曲ごとのコラボ）
  if (!sourceKeyFilter || sourceKeyFilter === 'release') {
    (appData.releases || []).forEach(rel => {
      if (!rel || rel.isExcluded || !matchYear(rel.year) || !matchMonth(rel.month)) return;
      const tp = String(rel.type || 'Album').trim() || 'Album';
      const cleanRelTitle = cleanSingleLineField(rel.title || '(無題)');
      const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
      tracks.forEach((tr, idx) => {
        const ps = splitArchiveValidPartners(tr.collab);
        if (!ps.length) return;
        const ordLbl = formatReleaseTrackOrderLabel(tr.order, idx + 1);
        const isSingleTrack = tracks.length === 1;
        const subTxt = isSingleTrack ? tp : `収録：${cleanRelTitle}（${ordLbl}）`;
        rows.push({
          sourceKey: 'release',
          sourceLabel: 'リリース',
          year: rel.year,
          month: rel.month,
          dateStr: rel.dateStr || '',
          dateOnly: String(rel.dateStr || '').split(' ')[0],
          sortKey: `${String(rel.sortKey || '')}_${String(idx + 1).padStart(2, '0')}`,
          title: cleanSingleLineField(tr.title || cleanRelTitle),
          subTitle: subTxt,
          thumbHtml: renderReleaseThumbHtml(rel.thumb, cleanRelTitle, rel.thumbPos, rel._uid, 'w-12 h-12', rel.url || ''),
          badgesHtml: [
            renderColoredBadge(`Release · ${tp}`, getReleaseTypeColor(tp)),
            (!isSingleTrack && ordLbl) ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200/80 font-mono text-[10px] font-bold">${escapeHtml(ordLbl)}</span>` : '',
            renderReleaseTrackEditionBadge(!!tr.isCdOnly, false)
          ].filter(Boolean).join(' '),
          partners: ps,
          rawRelease: rel,
          actionType: 'release'
        });
      });
    });
  }

  return rows;
}

function onArchiveCollabRowClick(rowIdx) {
  const list = _archiveCollabModalState._renderedRows || [];
  const item = list[rowIdx];
  if (!item) return;
  if (item.actionType === 'stream' && item.rawParts && item.rawParts.length) {
    showStreamDetailModal(`${item.dateStr} 配信詳細`, item.rawParts);
  } else if (item.actionType === 'video' && item.rawVideo) {
    openDirectRecordDetail(item.videoKind || 'full', item.rawVideo);
  } else if (item.actionType === 'youtube' && item.rawVideo) {
    openDirectRecordDetail('youtube', item.rawVideo);
  } else if (item.actionType === 'setlistSession' && item.sessionMatch) {
    const m = item.sessionMatch;
    const allSessionRows = (appData.setlist || []).filter(r =>
      r &&
      !isSetlistRowSessionExcluded(r) &&
      r.dateStr === m.dateStr &&
      cleanSingleLineField(r.streamTitle || '(無題)') === m.streamTitle &&
      normalizeSetlistType(r.type || '歌枠') === m.normTp
    );
    showSetlistDetailModal(`${m.dateStr} ${m.streamTitle}`, sortSessionSetlistRows(allSessionRows), { isSingleSession: true });
  } else if (item.actionType === 'event' && item.rawEvent) {
    showEventDetailModal(`${item.dateStr} イベント詳細`, [item.rawEvent]);
  } else if (item.actionType === 'release' && item.rawRelease) {
    openSingleReleaseModal(item.rawRelease._uid);
  }
}

function setArchiveCollabModalSourceFilter(srcKey) {
  _archiveCollabModalState.focusSource = srcKey || 'all';
  renderArchiveCollabDetailModalBody();
}

function toggleArchiveCollabModalSort() {
  _archiveCollabModalState.sortOrder = _archiveCollabModalState.sortOrder === 'desc' ? 'asc' : 'desc';
  renderArchiveCollabDetailModalBody();
}

function openArchiveCollabDetailModal(title, entries, focusSource = 'all') {
  _archiveCollabModalState = {
    title,
    entries: Array.isArray(entries) ? entries : [],
    sortOrder: 'desc',
    focusSource: focusSource || 'all',
    _renderedRows: []
  };
  renderArchiveCollabDetailModalBody();
}

function renderArchiveCollabDetailModalBody() {
  const st = _archiveCollabModalState;
  const allEntries = st.entries || [];
  const srcCounts = { all: allEntries.length };
  ARCHIVE_COLLAB_SOURCES.forEach(s => { srcCounts[s.key] = 0; });
  allEntries.forEach(e => {
    if (e && e.sourceKey) srcCounts[e.sourceKey] = (srcCounts[e.sourceKey] || 0) + 1;
  });

  if (st.focusSource !== 'all' && !srcCounts[st.focusSource]) {
    st.focusSource = 'all';
  }

  const filtered = allEntries
    .filter(e => st.focusSource === 'all' || e.sourceKey === st.focusSource)
    .slice()
    .sort((a, b) => compareSortKeyByOrder(a.sortKey, b.sortKey, st.sortOrder));
  st._renderedRows = filtered;

  const filterPillsHtml = [
    `<button type="button" onclick="setArchiveCollabModalSourceFilter('all')" class="${st.focusSource === 'all' ? 'seg-sm-on' : 'seg-sm-off'}">すべて (${srcCounts.all})</button>`,
    ...ARCHIVE_COLLAB_SOURCES
      .filter(s => (srcCounts[s.key] || 0) > 0)
      .map(s => `<button type="button" onclick="setArchiveCollabModalSourceFilter('${s.key}')" class="${st.focusSource === s.key ? 'seg-sm-on' : 'seg-sm-off'}">${escapeHtml(s.label)} (${srcCounts[s.key]})</button>`)
  ].join('');

  const sortArrow = st.sortOrder === 'asc' ? '↑' : '↓';
  const hasAnyThumb = filtered.some(r => !!r.thumbHtml);

  const bodyHtml = !filtered.length
    ? '<div class="py-8 text-center text-slate-400">該当するコラボ記録がありません</div>'
    : `<div class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 sec-divider-b">
          <div class="seg-wrap-sm">${filterPillsHtml}</div>
          <button type="button" onclick="toggleArchiveCollabModalSort()" class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">日付順 ${sortArrow}</button>
        </div>
        <div class="sec-table-wrap overflow-x-auto custom-scroll">
          <table class="detail-modal-table w-full text-left">
            <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
              <tr>
                ${hasAnyThumb ? '<th class="py-1.5 px-2 w-20"></th>' : ''}
                <th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleArchiveCollabModalSort()">日付 ${sortArrow}</th>
                <th class="py-1.5 px-2">形態 / 種別</th>
                <th class="py-1.5 px-2">タイトル</th>
                <th class="py-1.5 px-2">コラボ・共演相手</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${filtered.map((item, idx) => {
                const partnerChips = (item.partners && item.partners.length)
                  ? item.partners.map(p => `<button type="button" onclick="event.stopPropagation(); closeDetailModal(); jumpExplorerToCollab('${escapeJsAttr(p)}')" class="px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium collab-partner-tag hover:opacity-80 cursor-pointer" title="「${escapeHtml(p)}」のコラボ履歴を開く">${escapeHtml(p)} ▸</button>`).join(' ')
                  : '<span class="text-slate-300">-</span>';
                return `<tr onclick="onArchiveCollabRowClick(${idx})" class="hover:bg-purple-50/40 cursor-pointer">
                  ${hasAnyThumb ? `<td class="py-1.5 px-2 whitespace-nowrap">${item.thumbHtml || '<div class="w-12 h-9 rounded bg-slate-100 flex items-center justify-center text-[9px] font-bold text-slate-400">SETLIST</div>'}</td>` : ''}
                  <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(item.dateStr)}</td>
                  <td class="py-1.5 px-2 whitespace-nowrap"><div class="flex flex-wrap items-center gap-1">${item.badgesHtml}</div></td>
                  <td class="py-1.5 px-2 detail-title-cell">
                    <div class="font-bold text-slate-800 detail-title-clamp" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</div>
                    ${item.subTitle ? `<div class="text-[10px] text-slate-400 mt-0.5 truncate max-w-[20rem]" title="${escapeHtml(item.subTitle)}">${escapeHtml(item.subTitle)}</div>` : ''}
                  </td>
                  <td class="py-1.5 px-2"><div class="flex flex-wrap gap-1">${partnerChips}</div></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`;

  const breakParts = ARCHIVE_COLLAB_SOURCES
    .filter(s => (srcCounts[s.key] || 0) > 0)
    .map(s => `${s.label} ${srcCounts[s.key]}`);
  const countSub = breakParts.length > 1 ? `${filtered.length}件（${breakParts.join(' / ')}）` : `${filtered.length}件`;
  openDetailModal(st.title, countSub, bodyHtml);
}

// -------------------------------------------------------------------------
// 3. 年度別マトリクス集計（月別1〜12月 ＆ セトリ記録有無フラグ）
// -------------------------------------------------------------------------
function buildArchiveYearlyMatrix(yearsList, cutoffM = null) {
  const maxM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : 12;
  const matrix = {};
  yearsList.forEach(y => {
    matrix[y] = {
      streams: Array(12).fill(0),
      hoursSec: Array(12).fill(0),
      full: Array(12).fill(0),
      short: Array(12).fill(0),
      events: Array(12).fill(0),
      summaryEvents: Array(12).fill(0),
      collab: Array(12).fill(0),
      songs: Array(12).fill(0),
      hasSetlistRecord: isSetlistRecordedYear(y)
    };
  });

  // 配信時間（全枠実時間）
  (appData.streams || []).forEach(s => {
    if (!s || !matrix[s.year] || s.month < 1 || s.month > maxM) return;
    matrix[s.year].hoursSec[s.month - 1] += getStreamSeconds(s);
  });

  // 配信回数（リンク枠を常時合算）
  const streamSessions = buildArchiveStreamSessions();
  streamSessions.forEach(sess => {
    if (!matrix[sess.year] || sess.month < 1 || sess.month > maxM) return;
    matrix[sess.year].streams[sess.month - 1] += 1;
  });

  // Full動画
  (appData.fullVideos || []).forEach(v => {
    if (!v || isFullVideoExcluded(v) || !matrix[v.year] || v.month < 1 || v.month > maxM) return;
    matrix[v.year].full[v.month - 1] += 1;
  });

  // Short動画
  (appData.shortVideos || []).forEach(v => {
    if (!v || v.isExcluded || !matrix[v.year] || v.month < 1 || v.month > maxM) return;
    matrix[v.year].short[v.month - 1] += 1;
  });

  // イベント（レーダー＆サマリー用は特典会除外）
  (appData.events || []).forEach(ev => {
    if (!ev || ev.isExcluded || !matrix[ev.year] || ev.month < 1 || ev.month > maxM) return;
    if (!isTokutenkaiEvent(ev)) {
      matrix[ev.year].summaryEvents[ev.month - 1] += 1;
    }
    if (isRadarTargetEvent(ev)) {
      matrix[ev.year].events[ev.month - 1] += 1;
    }
  });

  // コラボ（全5ソース統合）
  const allCollabs = collectArchiveCollabEntries(yearsList, null, null, maxM < 12 ? maxM : null);
  allCollabs.forEach(c => {
    if (!matrix[c.year] || c.month < 1 || c.month > maxM) return;
    matrix[c.year].collab[c.month - 1] += 1;
  });

  // 歌唱曲数（除外・未歌唱を除く）
  (appData.setlist || []).forEach(r => {
    if (!r || isSetlistRowExcluded(r) || !matrix[r.year] || r.month < 1 || r.month > maxM) return;
    matrix[r.year].songs[r.month - 1] += 1;
  });

  return matrix;
}

function getArchiveYearPairSelection() {
  const yearsDesc = getAvailableYears();
  const selA = document.getElementById('cmpYearA');
  const selB = document.getElementById('cmpYearB');
  if (selA && !selA.options.length) {
    refreshYearSelectors();
  }
  const yA = Number(selA && selA.value) || yearsDesc[0] || new Date().getFullYear();
  const rawB = (selB && selB.value) || (yearsDesc[1] ? String(yearsDesc[1]) : 'avg_all');
  const isSingleYearB = rawB !== 'avg_all' && rawB !== 'avg_3y';
  let poolB = [];
  let labelB = '';
  let yB = null;

  if (rawB === 'avg_all') {
    const others = yearsDesc.filter(y => y !== yA);
    poolB = others.length ? others : [yA];
    labelB = '過去全年平均';
  } else if (rawB === 'avg_3y') {
    const others = yearsDesc.filter(y => y > 0 && y < yA).slice(0, 3);
    poolB = others.length ? others : (yearsDesc.filter(y => y !== yA).slice(0, 3));
    if (!poolB.length) poolB = [yA];
    labelB = '直近3年平均';
  } else {
    yB = Number(rawB) || yearsDesc[1] || yearsDesc[0];
    poolB = [yB];
    labelB = `${yB}年`;
  }

  // セットリスト系指標専用の比較母集団（2020年などのセトリ未記録年を平均分母から除外）
  const poolBForSongs = poolB.filter(y => isSetlistRecordedYear(y));
  const songsRecordedA = isSetlistRecordedYear(yA);
  const songsRecordedB = poolBForSongs.length > 0;

  return {
    yearsDesc,
    yA,
    labelA: `${yA}年`,
    rawB,
    yB,
    isSingleYearB,
    poolB,
    labelB,
    poolBForSongs,
    songsRecordedA,
    songsRecordedB
  };
}

// -------------------------------------------------------------------------
// 4. UIイベントハンドラ
// -------------------------------------------------------------------------
function onArchiveYearPairChange() {
  renderArchiveSection();
}

function setRadarScaleMode(mode) {
  radarScaleMode = mode === 'all' ? 'all' : 'pair';
  renderArchiveSection();
}

function setArchiveCompareMode(mode) {
  archiveCompareMode = mode === 'cumulative' ? 'cumulative' : 'monthly';
  renderArchiveSection();
}

function setArchiveInsightMode(mode) {
  archiveInsightMode = (mode === 'records' || mode === 'repertoire' || mode === 'milestone') ? mode : 'pace';
  renderArchiveSection();
}

function selectArchiveCategory(catKey) {
  if (!ARCHIVE_METRIC_META[catKey]) return;
  archiveSelectedMetric = catKey;
  styleShiftMode = getDefaultStyleModeForCategory(catKey);
  renderArchiveSection();
}

function setStyleShiftMode(mode) {
  styleShiftMode = mode;
  const cat = getCategoryForStyleMode(mode);
  archiveSelectedMetric = cat;
  if (cat === 'hours') archiveLastStreamStyleMode = mode;
  else if (cat === 'full') archiveLastFullStyleMode = mode;
  else if (cat === 'short') archiveLastShortStyleMode = mode;
  else if (cat === 'events') archiveLastEventStyleMode = mode;
  else if (cat === 'collab') archiveLastCollabStyleMode = mode;
  else if (cat === 'songs') archiveLastSongStyleMode = mode;
  renderArchiveSection();
}

function setStyleShiftUnitMode(unitMode) {
  styleShiftUnitMode = unitMode === 'percent' ? 'percent' : 'count';
  renderArchiveSection();
}

function syncArchiveButtonsUI() {
  ['all', 'pair'].forEach(m => {
    const b = document.getElementById(`radarScaleBtn-${m}`);
    if (b) b.className = radarScaleMode === m ? 'seg-sm-on' : 'seg-sm-off';
  });

  Object.keys(ARCHIVE_METRIC_META).forEach(k => {
    const b = document.getElementById(`cmpMetricBtn-${k}`);
    if (b) b.className = archiveSelectedMetric === k ? 'seg-sm-on' : 'seg-sm-off';
  });

  ['monthly', 'cumulative'].forEach(m => {
    const b = document.getElementById(`cmpModeBtn-${m}`);
    if (b) b.className = archiveCompareMode === m ? 'seg-sm-on' : 'seg-sm-off';
  });

  if (typeof syncFairCompareControlsUI === 'function') syncFairCompareControlsUI();
  ['pace', 'records', 'repertoire', 'milestone'].forEach(m => {
    const b = document.getElementById(`arcInsightBtn-${m}`);
    if (b) b.className = archiveInsightMode === m ? 'seg-sm-on' : 'seg-sm-off';
  });

  ['count', 'percent'].forEach(u => {
    const b1 = document.getElementById(`styleUnitBtn-${u}`);
    const b2 = document.getElementById(`styleUnitBtnTrend-${u}`);
    if (b1) b1.className = styleShiftUnitMode === u ? 'seg-sm-on' : 'seg-sm-off';
    if (b2) b2.className = styleShiftUnitMode === u ? 'seg-sm-on' : 'seg-sm-off';
  });

  const subModes = ARCHIVE_STYLE_SUBMODES[archiveSelectedMetric] || ARCHIVE_STYLE_SUBMODES.hours;
  if (!subModes.some(s => s.mode === styleShiftMode)) {
    styleShiftMode = getDefaultStyleModeForCategory(archiveSelectedMetric);
  }
  const subBtnsHtml = subModes.length > 1
    ? `<div class="seg-wrap-sm">${subModes.map(s =>
        `<button type="button" onclick="setStyleShiftMode('${s.mode}')" class="${styleShiftMode === s.mode ? 'seg-sm-on' : 'seg-sm-off'}">${escapeHtml(s.label)}</button>`
      ).join('')}</div>`
    : '';
  const pairSubEl = document.getElementById('styleSubModeBtnsPair');
  const trendSubEl = document.getElementById('styleSubModeBtnsTrend');
  if (pairSubEl) pairSubEl.innerHTML = subBtnsHtml;
  if (trendSubEl) trendSubEl.innerHTML = subBtnsHtml;
}

// -------------------------------------------------------------------------
// 5. メイン描画エントリ
// -------------------------------------------------------------------------
function renderArchiveSection() {
  const sel = getArchiveYearPairSelection();
  syncArchiveButtonsUI();
  const cutoffM = typeof getEffectiveFairCompareCutoffMonth === 'function'
    ? getEffectiveFairCompareCutoffMonth('archive')
    : null;
  const matrix = buildArchiveYearlyMatrix(sel.yearsDesc, cutoffM);

  renderArchiveRadarChart(sel, matrix, cutoffM);
  renderArchiveMonthlyCompareChart(sel, matrix, cutoffM);
  renderArchiveInsightsDuel(sel, matrix, cutoffM);
  renderArchiveStyleCharts(sel, cutoffM);
  renderArchiveYearlySummaryTable(sel.yearsDesc, matrix, cutoffM);
}

// -------------------------------------------------------------------------
// 6. 1段目左：活動バランス（6軸レーダーチャート）
// -------------------------------------------------------------------------
function getMetricAnnualTotalForPool(matrix, yearsPool, metricKey, songsPoolOverride = null) {
  const effectivePool = metricKey === 'songs'
    ? (songsPoolOverride !== null ? songsPoolOverride : yearsPool.filter(y => matrix[y] && matrix[y].hasSetlistRecord))
    : yearsPool;
  if (!effectivePool || !effectivePool.length) return null; // 未記録
  const sum = effectivePool.reduce((acc, y) => {
    const m = matrix[y];
    if (!m) return acc;
    if (metricKey === 'hours') {
      return acc + (m.hoursSec.reduce((a, b) => a + b, 0) / 3600);
    }
    const arr = m[metricKey] || [];
    return acc + arr.reduce((a, b) => a + b, 0);
  }, 0);
  return sum / effectivePool.length;
}

function renderArchiveRadarChart(sel, matrix, cutoffM = null) {
  const spanTag = cutoffM ? ` (${formatFairCompareSpanBadge(cutoffM)})` : '';
  const axes = [
    { key: 'hours',  label: '配信時間',   unit: 'h',  fixed1: true },
    { key: 'full',   label: 'Full動画',   unit: '本', fixed1: false },
    { key: 'short',  label: 'Short動画',  unit: '本', fixed1: false },
    { key: 'events', label: 'イベント',   unit: '回', fixed1: false },
    { key: 'collab', label: 'コラボ',     unit: '件', fixed1: false },
    { key: 'songs',  label: '歌唱曲数',   unit: '曲', fixed1: false }
  ];

  const rawA = axes.map(ax => getMetricAnnualTotalForPool(matrix, [sel.yA], ax.key));
  const rawB = axes.map(ax => getMetricAnnualTotalForPool(matrix, sel.poolB, ax.key, sel.poolBForSongs));

  const maxPerAxis = axes.map((ax, idx) => {
    if (radarScaleMode === 'all') {
      const allVals = sel.yearsDesc
        .map(y => getMetricAnnualTotalForPool(matrix, [y], ax.key))
        .filter(v => v !== null && Number.isFinite(v));
      return Math.max(1, ...allVals);
    }
    return Math.max(1, rawA[idx] || 0, rawB[idx] || 0);
  });

  const normA = rawA.map((v, i) => v === null ? 0 : Math.min(100, Math.round(((v || 0) / maxPerAxis[i]) * 1000) / 10));
  const normB = rawB.map((v, i) => v === null ? 0 : Math.min(100, Math.round(((v || 0) / maxPerAxis[i]) * 1000) / 10));

  const dark = isDarkMode();
  const labels = axes.map(ax => ax.key === archiveSelectedMetric ? `▸ ${ax.label}` : ax.label);

  const fmtRawVal = (val, ax, isUnrec) => {
    if (isUnrec || val === null) return '未記録';
    if (ax.fixed1) return `${val.toFixed(1)}${ax.unit}`;
    return `${Math.round(val * 10) / 10}${ax.unit}`;
  };

  createChart('archiveRadar', 'chartArchiveRadar', {
    type: 'radar',
    data: {
      labels,
      datasets: [
        {
          label: `${sel.labelA}${spanTag}`,
          data: normA,
          backgroundColor: dark ? 'rgba(244, 63, 94, 0.24)' : 'rgba(225, 29, 72, 0.18)',
          borderColor: dark ? '#fb7185' : '#e11d48',
          pointBackgroundColor: dark ? '#fb7185' : '#e11d48',
          borderWidth: 2.2,
          pointRadius: 3.8,
          pointHoverRadius: 5.5
        },
        {
          label: `${sel.labelB}${spanTag}`,
          data: normB,
          backgroundColor: dark ? 'rgba(56, 189, 248, 0.20)' : 'rgba(2, 132, 199, 0.15)',
          borderColor: dark ? '#38bdf8' : '#0284c7',
          pointBackgroundColor: dark ? '#38bdf8' : '#0284c7',
          borderWidth: 2,
          borderDash: sel.isSingleYearB ? [] : [4, 3],
          pointRadius: 3.4,
          pointHoverRadius: 5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      onClick: (evt, elements, chart) => {
        if (elements && elements.length > 0) {
          const el = elements[0];
          const ax = axes[el.index];
          if (!ax) return;
          selectArchiveCategory(ax.key);
          const isDatasetA = el.datasetIndex === 0;
          const targetYears = isDatasetA ? [sel.yA] : sel.poolB;
          const targetLbl = isDatasetA ? sel.labelA : sel.labelB;
          openArchiveMetricItemsModal(ax.key, targetYears, null, targetLbl, null, cutoffM);
          return;
        }
        // ラベル付近クリックでも指標切替できるようにする
        const scale = chart.scales && chart.scales.r;
        if (!scale || !evt) return;
        const rect = chart.canvas.getBoundingClientRect();
        const x = (evt.native ? evt.native.clientX : evt.x) - rect.left;
        const y = (evt.native ? evt.native.clientY : evt.y) - rect.top;
        const dx = x - scale.xCenter;
        const dy = y - scale.yCenter;
        let angle = Math.atan2(dy, dx) + Math.PI / 2;
        if (angle < 0) angle += Math.PI * 2;
        const idx = Math.round((angle / (Math.PI * 2)) * axes.length) % axes.length;
        if (axes[idx]) selectArchiveCategory(axes[idx].key);
      },
      scales: {
        r: {
          min: 0,
          max: 100,
          ticks: { display: false, stepSize: 25 },
          grid: { color: dark ? '#2a2244' : '#ebe5f7' },
          angleLines: { color: dark ? '#2a2244' : '#ebe5f7' },
          pointLabels: {
            font: { size: 11.5, weight: '700', family: '"Inter", "Noto Sans JP", sans-serif' },
            color: (ctx) => {
              const ax = axes[ctx.index];
              if (ax && ax.key === archiveSelectedMetric) {
                return dark ? '#e9d5ff' : '#6b21a8';
              }
              return dark ? '#cbd5e1' : '#475569';
            }
          }
        }
      },
      plugins: {
        legend: {
          position: 'top',
          labels: { boxWidth: 12, font: { size: 11, weight: '700' } }
        },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const ax = axes[ctx.dataIndex];
              const isA = ctx.datasetIndex === 0;
              const rawVal = isA ? rawA[ctx.dataIndex] : rawB[ctx.dataIndex];
              const unrec = ax.key === 'songs' && (isA ? !sel.songsRecordedA : !sel.songsRecordedB);
              const subNote = (!isA && !sel.isSingleYearB && ax.key === 'songs' && sel.songsRecordedB && sel.poolBForSongs.length !== sel.poolB.length)
                ? `（※記録${sel.poolBForSongs.length}か年平均）`
                : '';
              return `${ctx.dataset.label}: ${fmtRawVal(rawVal, ax, unrec)}${subNote}`;
            }
          }
        }
      }
    }
  });
}

function openArchiveMetricItemsModal(metricKey, targetYears, monthNum, scopeLabel, groupPairInfo = null, maxMonthCap = null) {
  const yrs = (Array.isArray(targetYears) ? targetYears : [targetYears]).map(Number);
  const ySet = new Set(yrs);
  const capM = Number(maxMonthCap);
  const hasCap = !monthNum && Number.isFinite(capM) && capM >= 1 && capM <= 11;
  const mMatch = item => monthNum
    ? Number(item.month) === Number(monthNum)
    : (!hasCap || (Number(item.month) || 1) <= capM);
  const mTitlePrefix = monthNum
    ? `${scopeLabel}（${monthNum}月）`
    : (hasCap ? `${scopeLabel}（${formatFairCompareSpanBadge(capM)}）` : scopeLabel);

  if (metricKey === 'hours') {
    const streams = (appData.streams || []).filter(s => s && ySet.has(s.year) && mMatch(s));
    showStreamDetailModal(`${mTitlePrefix} 配信一覧`, streams, groupPairInfo || {});
  } else if (metricKey === 'full') {
    const vids = (appData.fullVideos || []).filter(v => v && !isFullVideoExcluded(v) && ySet.has(v.year) && mMatch(v));
    showVideoDetailModal(`${mTitlePrefix} Full動画一覧`, vids, 'full', groupPairInfo || {});
  } else if (metricKey === 'short') {
    const vids = (appData.shortVideos || []).filter(v => v && !v.isExcluded && ySet.has(v.year) && mMatch(v));
    showVideoDetailModal(`${mTitlePrefix} Short動画一覧`, vids, 'short', groupPairInfo || {});
  } else if (metricKey === 'events') {
    const evs = (appData.events || []).filter(e => e && !e.isExcluded && isRadarTargetEvent(e) && ySet.has(e.year) && mMatch(e));
    showEventDetailModal(`${mTitlePrefix} イベント一覧`, evs, groupPairInfo || {});
  } else if (metricKey === 'collab') {
    const entries = collectArchiveCollabEntries(yrs, monthNum, null, hasCap ? capM : null);
    openArchiveCollabDetailModal(`${mTitlePrefix} コラボ・共演一覧`, entries, 'all');
  } else if (metricKey === 'songs') {
    const songs = (appData.setlist || []).filter(r => r && !isSetlistRowExcluded(r) && ySet.has(r.year) && mMatch(r));
    if (!songs.length && yrs.every(y => !isSetlistRecordedYear(y))) {
      showToast(`${scopeLabel} はセットリスト未記録の年度です`);
      return;
    }
    showUniqueSongsDetailModal(`${mTitlePrefix} 歌唱曲一覧`, songs, groupPairInfo || {});
  }
}

// -------------------------------------------------------------------------
// 7. 1段目右：月別 / 累計比較チャート ＆ 3列比較スタッツバー
// -------------------------------------------------------------------------
function getMonthlySeriesForPool(matrix, yearsPool, metricKey, songsPoolOverride = null) {
  const effectivePool = metricKey === 'songs'
    ? (songsPoolOverride !== null ? songsPoolOverride : yearsPool.filter(y => matrix[y] && matrix[y].hasSetlistRecord))
    : yearsPool;
  if (!effectivePool || !effectivePool.length) {
    return { unrecorded: true, monthly: Array(12).fill(null), total: null };
  }
  const monthly = Array.from({ length: 12 }, (_, mIdx) => {
    const sum = effectivePool.reduce((acc, y) => {
      const m = matrix[y];
      if (!m) return acc;
      if (metricKey === 'hours') return acc + (m.hoursSec[mIdx] / 3600);
      return acc + ((m[metricKey] && m[metricKey][mIdx]) || 0);
    }, 0);
    const avg = sum / effectivePool.length;
    return Math.round(avg * 10) / 10;
  });
  const rawTotal = effectivePool.reduce((acc, y) => {
    const m = matrix[y];
    if (!m) return acc;
    if (metricKey === 'hours') return acc + (m.hoursSec.reduce((a, b) => a + b, 0) / 3600);
    return acc + ((m[metricKey] || []).reduce((a, b) => a + b, 0));
  }, 0) / effectivePool.length;

  return { unrecorded: false, monthly, total: rawTotal };
}

function renderArchiveMonthlyCompareChart(sel, matrix, cutoffM = null) {
  const meta = ARCHIVE_METRIC_META[archiveSelectedMetric] || ARCHIVE_METRIC_META.hours;
  const isCum = archiveCompareMode === 'cumulative';
  const capM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : null;
  const spanSuffix = capM ? ` · ${formatFairCompareSpanBadge(capM)}` : '';
  const titleEl = document.getElementById('cmpMetricChartTitle');
  if (titleEl) {
    titleEl.textContent = `${meta.label}（${isCum ? '累計推移' : '月別比較'}${spanSuffix}）`;
  }

  const seriesA = getMonthlySeriesForPool(matrix, [sel.yA], meta.key);
  const seriesB = getMonthlySeriesForPool(matrix, sel.poolB, meta.key, sel.poolBForSongs);

  const toMonthlySliced = (arr, unrec) => {
    if (unrec) return Array(12).fill(null);
    return arr.map((v, idx) => (capM && idx >= capM) ? null : v);
  };

  const toCumulative = (arr, unrec) => {
    if (unrec) return Array(12).fill(null);
    let run = 0;
    return arr.map((v, idx) => {
      if (capM && idx >= capM) return null;
      run += (Number(v) || 0);
      return Math.round(run * 10) / 10;
    });
  };

  const dataA = isCum ? toCumulative(seriesA.monthly, seriesA.unrecorded) : toMonthlySliced(seriesA.monthly, seriesA.unrecorded);
  const dataB = isCum ? toCumulative(seriesB.monthly, seriesB.unrecorded) : toMonthlySliced(seriesB.monthly, seriesB.unrecorded);

  // 上部3列サマリーバー描画（未記録の場合は 0 ではなく「未記録」と明示）
  const statsBar = document.getElementById('cmpStatsBar');
  if (statsBar) {
    const fmtTotal = (sObj, isAvgPool) => {
      if (sObj.unrecorded || sObj.total === null) return '未記録';
      if (meta.fixed1 || isAvgPool) return `${(Math.round(sObj.total * 10) / 10).toFixed(meta.fixed1 ? 1 : (Number.isInteger(Math.round(sObj.total * 10) / 10) ? 0 : 1))}${meta.unit}`;
      return `${Math.round(sObj.total).toLocaleString()}${meta.unit}`;
    };

    let diffHtml = '';
    if (seriesA.unrecorded || seriesB.unrecorded) {
      diffHtml = `<span class="inline-block px-2 py-0.5 rounded-[3px] text-[11px] font-bold cmp-diff-even">比較対象外（未記録）</span>`;
    } else {
      const diff = seriesA.total - seriesB.total;
      const absDiff = Math.abs(diff);
      const sign = diff > 0.04 ? '+' : (diff < -0.04 ? '-' : '±');
      const diffValStr = (meta.fixed1 || !sel.isSingleYearB)
        ? `${sign}${absDiff.toFixed(1)}${meta.unit}`
        : `${sign}${Math.round(absDiff).toLocaleString()}${meta.unit}`;
      const pctStr = seriesB.total > 0.01
        ? ` (${diff >= 0 ? '+' : ''}${Math.round((diff / seriesB.total) * 100)}%)`
        : '';
      const cls = diff > 0.04 ? 'cmp-diff-up' : (diff < -0.04 ? 'cmp-diff-down' : 'cmp-diff-even');
      diffHtml = `<span class="inline-block px-2 py-0.5 rounded-[3px] font-mono text-[11px] font-bold ${cls}">${escapeHtml(diffValStr + pctStr)}</span>`;
    }

    const avgNoteB = (!sel.isSingleYearB && meta.key === 'songs' && !seriesB.unrecorded && sel.poolBForSongs.length !== sel.poolB.length)
      ? `<span class="block text-[9.5px] text-slate-400 font-normal">※記録${sel.poolBForSongs.length}か年平均</span>`
      : '';

    statsBar.innerHTML = `
      <div class="px-2">
        <div class="text-[10.5px] font-bold text-rose-600">${escapeHtml(sel.labelA)}</div>
        <div class="font-mono text-sm font-black ${seriesA.unrecorded ? 'text-slate-400 font-sans text-xs' : 'text-slate-900'} mt-0.5">${escapeHtml(fmtTotal(seriesA, false))}</div>
      </div>
      <div class="px-2 flex flex-col items-center justify-center">
        <div class="text-[10px] font-bold text-slate-400 mb-0.5">差分 (${escapeHtml(sel.labelA)} - ${escapeHtml(sel.labelB)}${capM ? ` · ${capM === 1 ? '1月' : `1〜${capM}月`}` : ''})</div>
        ${diffHtml}
      </div>
      <div class="px-2">
        <div class="text-[10.5px] font-bold text-sky-600">${escapeHtml(sel.labelB)}</div>
        <div class="font-mono text-sm font-black ${seriesB.unrecorded ? 'text-slate-400 font-sans text-xs' : 'text-slate-900'} mt-0.5">${escapeHtml(fmtTotal(seriesB, !sel.isSingleYearB))}${avgNoteB}</div>
      </div>
    `;
  }

  const dark = isDarkMode();
  const labels = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);
  const dsLabelA = seriesA.unrecorded ? `${sel.labelA} (未記録)` : sel.labelA;
  const dsLabelB = seriesB.unrecorded ? `${sel.labelB} (未記録)` : sel.labelB;

  createChart('archiveCompare', 'chartArchiveCompare', {
    type: isCum ? 'line' : 'bar',
    data: {
      labels,
      datasets: [
        {
          label: dsLabelA,
          data: dataA,
          backgroundColor: isCum ? 'rgba(225, 29, 72, 0.12)' : (dark ? '#fb7185' : '#e11d48'),
          borderColor: dark ? '#fb7185' : '#e11d48',
          pointBackgroundColor: dark ? '#fb7185' : '#e11d48',
          borderWidth: isCum ? 2.4 : 0,
          tension: 0.25,
          fill: isCum
        },
        {
          label: dsLabelB,
          data: dataB,
          backgroundColor: isCum ? 'rgba(2, 132, 199, 0.10)' : (dark ? '#38bdf8' : '#0284c7'),
          borderColor: dark ? '#38bdf8' : '#0284c7',
          pointBackgroundColor: dark ? '#38bdf8' : '#0284c7',
          borderWidth: isCum ? 2.2 : 0,
          borderDash: (isCum && !sel.isSingleYearB) ? [5, 3] : [],
          tension: 0.25,
          fill: isCum
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      onClick: (evt, elements) => {
        if (!elements || !elements.length) return;
        const m = elements[0].index + 1;
        if (capM && m > capM) return;
        const clickedDs = elements[0].datasetIndex;
        const yrsA = [sel.yA];
        const yrsB = meta.key === 'songs' ? sel.poolBForSongs : sel.poolB;
        if (meta.key === 'collab') {
          const targetYrs = sel.isSingleYearB ? [sel.yA, sel.yB] : (clickedDs === 0 ? yrsA : yrsB);
          const lbl = sel.isSingleYearB ? `${sel.labelA} / ${sel.labelB}` : (clickedDs === 0 ? sel.labelA : sel.labelB);
          openArchiveMetricItemsModal('collab', targetYrs, m, lbl);
          return;
        }
        if (sel.isSingleYearB) {
          const getItemsForY = (y) => {
            if (meta.key === 'hours') return (appData.streams || []).filter(s => s && s.year === y && s.month === m);
            if (meta.key === 'full') return (appData.fullVideos || []).filter(v => v && !isFullVideoExcluded(v) && v.year === y && v.month === m);
            if (meta.key === 'short') return (appData.shortVideos || []).filter(v => v && !v.isExcluded && v.year === y && v.month === m);
            if (meta.key === 'events') return (appData.events || []).filter(e => e && !e.isExcluded && isRadarTargetEvent(e) && e.year === y && e.month === m);
            if (meta.key === 'songs') return (appData.setlist || []).filter(r => r && !isSetlistRowExcluded(r) && r.year === y && r.month === m);
            return [];
          };
          const itemsA = getItemsForY(sel.yA);
          const itemsB = getItemsForY(sel.yB);
          const groups = [
            { label: `${sel.yA}年${m}月`, color: '#e11d48', items: itemsA },
            { label: `${sel.yB}年${m}月`, color: '#0284c7', items: itemsB }
          ];
          const focusLabel = clickedDs === 0 ? `${sel.yA}年${m}月` : `${sel.yB}年${m}月`;
          openArchiveMetricItemsModal(meta.key, [sel.yA, sel.yB], m, `${sel.yA}年 vs ${sel.yB}年`, { groups, focusLabel });
        } else {
          const targetYrs = clickedDs === 0 ? yrsA : yrsB;
          const lbl = clickedDs === 0 ? sel.labelA : sel.labelB;
          openArchiveMetricItemsModal(meta.key, targetYrs, m, lbl);
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10.5, weight: '700' } } },
        y: { beginAtZero: true, ticks: { font: { size: 10.5 } } }
      },
      plugins: {
        legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11, weight: '700' } } },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const isA = ctx.datasetIndex === 0;
              const unrec = isA ? seriesA.unrecorded : seriesB.unrecorded;
              if (unrec || ctx.parsed.y === null) return `${ctx.dataset.label}: 未記録`;
              const v = ctx.parsed.y;
              const valStr = meta.fixed1 ? v.toFixed(1) : String(Math.round(v * 10) / 10);
              return `${ctx.dataset.label}: ${valStr}${meta.unit}`;
            }
          }
        }
      }
    }
  });
}

// -------------------------------------------------------------------------
// 8. 2段目左：比較インサイト（ペース / 最高記録 / 楽曲・共演）
// -------------------------------------------------------------------------
function getYearActiveMonthsDivisorForArchive(yearNum, cutoffM = null) {
  const endM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : 12;
  const span = computeUnifiedPeriodSpan(String(yearNum), endM);
  return Math.max(0.1, (span && span.activeMonthsDiv) || endM);
}

function computeSingleYearPaceStats(yearNum, cutoffM = null) {
  const capM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : null;
  const mOk = it => !capM || (Number(it.month) || 1) <= capM;
  const mDiv = getYearActiveMonthsDivisorForArchive(yearNum, capM);
  const sessions = buildArchiveStreamSessions().filter(s => s.year === yearNum && mOk(s));
  const rawYearStreams = (appData.streams || []).filter(s => s && s.year === yearNum && mOk(s));
  const totalSec = rawYearStreams.reduce((a, b) => a + getStreamSeconds(b), 0);
  const totalHours = totalSec / 3600;
  const streamCnt = sessions.length;
  const avgStreamSec = streamCnt > 0 ? Math.round(totalSec / streamCnt) : 0;

  const fulls = (appData.fullVideos || []).filter(v => v && !isFullVideoExcluded(v) && v.year === yearNum && mOk(v));
  const shorts = (appData.shortVideos || []).filter(v => v && !v.isExcluded && v.year === yearNum && mOk(v));
  const collabs = collectArchiveCollabEntries([yearNum], null, null, capM);

  const hasSl = isSetlistRecordedYear(yearNum);
  const validSl = hasSl ? (appData.setlist || []).filter(r => r && r.year === yearNum && !isSetlistRowExcluded(r) && mOk(r)) : [];
  const singSessCnt = hasSl
    ? new Set(validSl.map(r => `${String(r.dateStr || '').split(' ')[0]}__${cleanSingleLineField(r.streamTitle || '')}__${normalizeSetlistType(r.type)}`)).size
    : 0;

  return {
    year: yearNum,
    mDiv,
    streamCnt,
    streamsPerMonth: streamCnt / mDiv,
    totalHours,
    hoursPerMonth: totalHours / mDiv,
    avgStreamSec,
    videosTotal: fulls.length + shorts.length,
    fullCnt: fulls.length,
    shortCnt: shorts.length,
    videosPerMonth: (fulls.length + shorts.length) / mDiv,
    collabCnt: collabs.length,
    hasSetlist: hasSl,
    songsCnt: validSl.length,
    songsPerMonth: hasSl ? (validSl.length / mDiv) : null,
    songsPerSess: hasSl ? (singSessCnt > 0 ? (validSl.length / singSessCnt) : 0) : null,
    singSessCnt
  };
}

function computeSingleYearRecordsStats(yearNum, cutoffM = null) {
  const capM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : null;
  const maxM = capM || 12;
  const mOk = it => !capM || (Number(it.month) || 1) <= capM;

  const sessions = buildArchiveStreamSessions().filter(s => s.year === yearNum && mOk(s));
  let longestSess = null;
  sessions.forEach(s => {
    if (!longestSess || s.totalSeconds > longestSess.totalSeconds) {
      longestSess = s;
    }
  });

  // 月間ピーク配信時間
  const mSec = Array(12).fill(0);
  (appData.streams || []).forEach(s => {
    if (s && s.year === yearNum && s.month >= 1 && s.month <= maxM) {
      mSec[s.month - 1] += getStreamSeconds(s);
    }
  });
  let bestMonthIdx = 0;
  for (let idx = 0; idx < maxM; idx++) {
    if (mSec[idx] > mSec[bestMonthIdx]) bestMonthIdx = idx;
  }

  // 最長連続配信日数（開始日基準）
  const dayUtcs = Array.from(new Set(
    sessions
      .filter(s => s.month && s.day)
      .map(s => Date.UTC(s.year, s.month - 1, s.day))
  )).sort((a, b) => a - b);
  let maxStreak = 0, curStreak = 0, prevUtc = null;
  let bestStartUtc = null, bestEndUtc = null, curStartUtc = null;
  dayUtcs.forEach(u => {
    if (prevUtc !== null && (u - prevUtc === 86400000)) {
      curStreak += 1;
    } else {
      curStreak = 1;
      curStartUtc = u;
    }
    if (curStreak > maxStreak) {
      maxStreak = curStreak;
      bestStartUtc = curStartUtc;
      bestEndUtc = u;
    }
    prevUtc = u;
  });
  const fmtUtcMD = u => {
    if (!u) return '';
    const d = new Date(u);
    return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
  };
  const streakSub = maxStreak >= 2 ? `${fmtUtcMD(bestStartUtc)}〜${fmtUtcMD(bestEndUtc)}` : '';

  // 最多歌唱枠 ＆ 初披露曲数
  const hasSl = isSetlistRecordedYear(yearNum);
  let bestSl = { count: 0, title: '', fullTitle: '', rows: [] };
  let debutRows = [];

  if (hasSl) {
    const slRows = (appData.setlist || []).filter(r => r && r.year === yearNum && !isSetlistRowExcluded(r) && mOk(r));
    const sessMap = {};
    slRows.forEach(r => {
      const tp = normalizeSetlistType(r.type);
      const st = cleanSingleLineField(r.streamTitle || '(無題)');
      const k = `${r.dateStr}__${st}__${tp}`;
      if (!sessMap[k]) sessMap[k] = { dateStr: r.dateStr, title: st, tp, rows: [] };
      sessMap[k].rows.push(r);
    });
    Object.values(sessMap).forEach(s => {
      if (s.rows.length > bestSl.count) {
        bestSl = {
          count: s.rows.length,
          title: `${s.dateStr} ${s.title}`,
          fullTitle: `${s.dateStr} ${s.title} (${s.tp})`,
          rows: sortSessionSetlistRows(s.rows)
        };
      }
    });
    debutRows = getYearDebutSetlistRows(yearNum, capM);
  }
  const debutKeySet = new Set(debutRows.map(r => getUniqueSongModalKey(r)).filter(Boolean));
  const debutAllYearRows = hasSl
    ? (appData.setlist || []).filter(r => r && r.year === yearNum && !isSetlistRowExcluded(r) && mOk(r) && debutKeySet.has(getUniqueSongModalKey(r)))
    : [];

  return {
    year: yearNum,
    longestSess,
    longestSec: longestSess ? longestSess.totalSeconds : 0,
    peakMonth: bestMonthIdx + 1,
    peakMonthHours: mSec[bestMonthIdx] / 3600,
    maxStreak,
    streakSub,
    hasSetlist: hasSl,
    bestSl,
    debutRows,
    debutAllYearRows
  };
}

function getYearDebutSetlistRows(yearNum, cutoffM = null) {
  const capM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : null;
  const priorKeys = new Set();
  (appData.setlist || []).forEach(r => {
    if (!r || isSetlistRowExcluded(r) || r.year >= yearNum) return;
    const k = getUniqueSongModalKey(r);
    if (k) priorKeys.add(k);
  });
  const curSorted = (appData.setlist || [])
    .filter(r => r && !isSetlistRowExcluded(r) && r.year === yearNum && (!capM || (Number(r.month) || 1) <= capM))
    .slice()
    .sort((a, b) => compareSetlistRowsByDateAndOrder(a, b, 'asc'));
  const seenInYear = new Set();
  const debuts = [];
  curSorted.forEach(r => {
    const k = getUniqueSongModalKey(r);
    if (!k || priorKeys.has(k) || seenInYear.has(k)) return;
    seenInYear.add(k);
    debuts.push(r);
  });
  return debuts;
}

function collectYearPartnerCounts(yearsPool, cutoffM = null) {
  const entries = collectArchiveCollabEntries(yearsPool, null, null, cutoffM);
  // 同日の「配信＋歌枠セトリ」または「イベント＋LIVEセトリ」での同一相手の重複加算を抑止し、活動実態に合った共演回数を算出
  const seenDayPartnerForStreamOrEvent = new Set();
  const partnerCounts = {};
  const partnerEntriesMap = {};

  // まず配信・イベント・動画・リリースを登録
  const ordered = entries.slice().sort((a, b) => {
    const priA = a.sourceKey === 'singing' ? 1 : 0;
    const priB = b.sourceKey === 'singing' ? 1 : 0;
    return priA - priB;
  });

  ordered.forEach(ent => {
    (ent.partners || []).forEach(p => {
      if (!partnerEntriesMap[p]) partnerEntriesMap[p] = [];
      partnerEntriesMap[p].push(ent);

      const dayKey = `${ent.dateOnly}__${p}`;
      if (ent.sourceKey === 'stream' || ent.sourceKey === 'event') {
        seenDayPartnerForStreamOrEvent.add(dayKey);
        partnerCounts[p] = (partnerCounts[p] || 0) + 1;
      } else if (ent.sourceKey === 'singing') {
        if (!seenDayPartnerForStreamOrEvent.has(dayKey)) {
          seenDayPartnerForStreamOrEvent.add(dayKey);
          partnerCounts[p] = (partnerCounts[p] || 0) + 1;
        }
      } else {
        partnerCounts[p] = (partnerCounts[p] || 0) + 1;
      }
    });
  });

  const sorted = Object.entries(partnerCounts)
    .map(([name, count]) => ({ name, count, entries: partnerEntriesMap[name] || [] }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'));

  return { totalPartners: sorted.length, topList: sorted };
}

function renderDuelRowHtml({ label, valAStr, subA = '', actA = '', valBStr, subB = '', actB = '', diffNum = null, diffStr = '', unrecorded = false }) {
  let badgeCls = 'cmp-diff-even';
  let badgeTxt = diffStr || '±0';
  if (unrecorded) {
    badgeCls = 'cmp-diff-even';
    badgeTxt = '未記録';
  } else if (diffNum !== null) {
    if (diffNum > 0.001) badgeCls = 'cmp-diff-up';
    else if (diffNum < -0.001) badgeCls = 'cmp-diff-down';
  }

  const cellA = actA
    ? `<button type="button" onclick="${actA}" class="text-left group cursor-pointer">
        <div class="font-mono text-xs sm:text-[13px] font-black text-slate-900 group-hover:text-rose-600 group-hover:underline transition-colors">${escapeHtml(valAStr)}</div>
        ${subA ? `<div class="text-[10px] text-slate-400 truncate max-w-[9.5rem]" title="${escapeHtml(subA)}">${escapeHtml(subA)}</div>` : ''}
      </button>`
    : `<div>
        <div class="font-mono text-xs sm:text-[13px] font-black ${valAStr === '未記録' ? 'text-slate-400 font-sans' : 'text-slate-900'}">${escapeHtml(valAStr)}</div>
        ${subA ? `<div class="text-[10px] text-slate-400 truncate max-w-[9.5rem]" title="${escapeHtml(subA)}">${escapeHtml(subA)}</div>` : ''}
      </div>`;

  const cellB = actB
    ? `<button type="button" onclick="${actB}" class="text-right group cursor-pointer ml-auto block">
        <div class="font-mono text-xs sm:text-[13px] font-black text-slate-900 group-hover:text-sky-600 group-hover:underline transition-colors">${escapeHtml(valBStr)}</div>
        ${subB ? `<div class="text-[10px] text-slate-400 truncate max-w-[9.5rem] ml-auto" title="${escapeHtml(subB)}">${escapeHtml(subB)}</div>` : ''}
      </button>`
    : `<div class="text-right">
        <div class="font-mono text-xs sm:text-[13px] font-black ${valBStr === '未記録' ? 'text-slate-400 font-sans' : 'text-slate-900'}">${escapeHtml(valBStr)}</div>
        ${subB ? `<div class="text-[10px] text-slate-400 truncate max-w-[9.5rem] ml-auto" title="${escapeHtml(subB)}">${escapeHtml(subB)}</div>` : ''}
      </div>`;

  return `<div class="py-2 px-1 grid grid-cols-12 items-center gap-1.5 text-xs">
    <div class="col-span-4 min-w-0">${cellA}</div>
    <div class="col-span-4 text-center flex flex-col items-center justify-center min-w-0">
      <div class="text-[10.5px] font-bold text-slate-500 truncate max-w-full">${escapeHtml(label)}</div>
      <span class="mt-0.5 px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-bold ${badgeCls}">${escapeHtml(badgeTxt)}</span>
    </div>
    <div class="col-span-4 min-w-0 flex justify-end">${cellB}</div>
  </div>`;
}

function renderArchiveInsightsDuel(sel, matrix, cutoffM = null) {
  const wrap = document.getElementById('archiveRecordDuelWrap');
  if (!wrap) return;
  resetArchiveDuelActions();
  const regAct = registerArchiveDuelAction;

  const capM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : null;
  const spanBadgeTxt = capM ? formatFairCompareSpanBadge(capM) : '';
  const periodPrefix = capM ? (capM === 1 ? '1月' : `1〜${capM}月`) : '年間';

  const hdrCenterHtml = spanBadgeTxt
    ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 text-purple-700 text-[10px] font-bold">${escapeHtml(spanBadgeTxt)}</span>`
    : `<span class="text-[10px] text-slate-400 font-semibold">vs</span>`;

  const hdrBar = `<div class="flex items-center justify-between text-[11px] font-bold pb-1.5 sec-divider-b">
    <span class="text-rose-600">${escapeHtml(sel.labelA)}</span>
    ${hdrCenterHtml}
    <span class="text-sky-600">${escapeHtml(sel.labelB)}</span>
  </div>`;

  // モード4: Record（主な出来事・達成記録の比較、同月時点スイッチ連動）
  if (archiveInsightMode === 'milestone') {
    const recsA = getYearRecordMilestones([sel.yA], capM);
    const recsPerYearB = sel.poolB.map(y => getYearRecordMilestones([y], capM));
    const avgRecB = recsPerYearB.length
      ? recsPerYearB.reduce((acc, arr) => acc + arr.length, 0) / recsPerYearB.length
      : 0;
    const recsPooledB = getYearRecordMilestones(sel.poolB, capM).slice().sort((a, b) =>
      sel.isSingleYearB
        ? String(a.sortKey || '').localeCompare(String(b.sortKey || ''))
        : String(b.sortKey || '').localeCompare(String(a.sortKey || ''))
    );

    const diffCnt = recsA.length - (sel.isSingleYearB ? recsPooledB.length : avgRecB);
    const diffStr = sel.isSingleYearB
      ? `${recsA.length - recsPooledB.length >= 0 ? '+' : ''}${recsA.length - recsPooledB.length}件`
      : `${diffCnt >= 0 ? '+' : '-'}${Math.abs(diffCnt).toFixed(1)}件`;

    const countRowHtml = renderDuelRowHtml({
      label: capM ? `${periodPrefix}のRecord` : '年間Record件数',
      valAStr: `${recsA.length}件`,
      subA: capM ? spanBadgeTxt : '出来事・達成記録',
      valBStr: sel.isSingleYearB ? `${recsPooledB.length}件` : `${avgRecB.toFixed(1)}件`,
      subB: sel.isSingleYearB ? (capM ? spanBadgeTxt : '出来事・達成記録') : `期間計 ${recsPooledB.length}件`,
      diffNum: diffCnt,
      diffStr
    });

    const renderMilestoneColHtml = (items, showYearPrefix, isLeft) => {
      if (!items.length) {
        return `<div class="py-4 text-center text-[10.5px] text-slate-400">${capM ? `${periodPrefix}の記録なし` : '記録なし'}</div>`;
      }
      const accentDateCls = isLeft ? 'text-rose-600' : 'text-sky-600';
      return items.map(rec => {
        const rawDate = String(rec.dateStr || '').split(' ')[0];
        const shortDate = showYearPrefix ? rawDate : rawDate.replace(/^\d{4}\//, '');
        const memo = cleanSingleLineField(rec.note || '');
        return `<button type="button" onclick="openRecordDetailByUid('${escapeJsAttr(rec._uid)}')" class="w-full text-left p-1.5 rounded-[4px] hover:bg-purple-50/60 border border-transparent hover:border-purple-200/70 transition cursor-pointer group">
          <div class="flex items-center justify-between gap-1 text-[10px]">
            <span class="font-mono font-bold ${accentDateCls}">${escapeHtml(shortDate)}</span>
            ${memo ? `<span class="px-1.5 py-0 rounded-[2px] bg-amber-50 text-amber-700 text-[9.5px] font-bold truncate max-w-[6.5rem]">${escapeHtml(memo)}</span>` : ''}
          </div>
          <div class="text-[11px] font-bold text-slate-800 group-hover:text-purple-700 leading-snug mt-0.5 break-words">${escapeHtml(cleanSingleLineField(rec.title || '(無題)'))}</div>
        </button>`;
      }).join('');
    };

    const listGridHtml = `<div class="mt-2 pt-2 sec-divider-t">
      <div class="text-[10.5px] font-bold text-slate-500 mb-1.5">主な出来事・節目記録（クリックで詳細${capM ? ` · ${spanBadgeTxt}` : ''}）</div>
      <div class="grid grid-cols-2 gap-2.5 divide-x divide-slate-100 max-h-60 overflow-y-auto custom-scroll pr-0.5">
        <div class="space-y-1">${renderMilestoneColHtml(recsA, false, true)}</div>
        <div class="pl-2.5 space-y-1">${renderMilestoneColHtml(recsPooledB, !sel.isSingleYearB, false)}</div>
      </div>
    </div>`;

    wrap.innerHTML = `${hdrBar}<div class="divide-y divide-slate-100">${countRowHtml}</div>${listGridHtml}`;
    return;
  }

  if (archiveInsightMode === 'pace') {
    const stA = computeSingleYearPaceStats(sel.yA, capM);
    const listB = sel.poolB.map(y => computeSingleYearPaceStats(y, capM));
    const avgOf = (arr, fn) => arr.length ? arr.reduce((a, x) => a + fn(x), 0) / arr.length : 0;

    const bStreamsPerM = avgOf(listB, x => x.streamsPerMonth);
    const bHoursPerM = avgOf(listB, x => x.hoursPerMonth);
    const bAvgSec = Math.round(avgOf(listB, x => x.avgStreamSec));
    const bVidsPerM = avgOf(listB, x => x.videosPerMonth);
    const bCollabCnt = avgOf(listB, x => x.collabCnt);

    const slListB = listB.filter(x => x.hasSetlist);
    const bHasSl = slListB.length > 0;
    const bSongsPerM = bHasSl ? avgOf(slListB, x => x.songsPerMonth) : null;
    const bSongsPerSess = bHasSl ? avgOf(slListB, x => x.songsPerSess) : null;

    const fmtSigned = (d, dec = 1, unit = '') => `${d >= 0 ? '+' : '-'}${Math.abs(d).toFixed(dec)}${unit}`;
    const secDiff = stA.avgStreamSec - bAvgSec;
    const absMin = Math.round(Math.abs(secDiff) / 60);
    const secDiffStr = absMin === 0 ? '±0分' : `${secDiff >= 0 ? '+' : '-'}${absMin}分`;

    const rowsHtml = [
      renderDuelRowHtml({
        label: '月平均配信回数',
        valAStr: `${stA.streamsPerMonth.toFixed(1)}回/月`,
        subA: `${periodPrefix} ${stA.streamCnt}回`,
        actA: regAct(() => openArchiveMetricItemsModal('hours', [sel.yA], null, sel.labelA, null, capM)),
        valBStr: `${bStreamsPerM.toFixed(1)}回/月`,
        subB: sel.isSingleYearB ? `${periodPrefix} ${listB[0].streamCnt}回` : `${sel.poolB.length}か年平均`,
        actB: sel.isSingleYearB ? regAct(() => openArchiveMetricItemsModal('hours', [sel.yB], null, sel.labelB, null, capM)) : '',
        diffNum: stA.streamsPerMonth - bStreamsPerM,
        diffStr: fmtSigned(stA.streamsPerMonth - bStreamsPerM, 1, '回')
      }),
      renderDuelRowHtml({
        label: '月平均配信時間',
        valAStr: `${stA.hoursPerMonth.toFixed(1)}h/月`,
        subA: `合計 ${stA.totalHours.toFixed(1)}h`,
        valBStr: `${bHoursPerM.toFixed(1)}h/月`,
        subB: sel.isSingleYearB ? `合計 ${listB[0].totalHours.toFixed(1)}h` : `${sel.poolB.length}か年平均`,
        diffNum: stA.hoursPerMonth - bHoursPerM,
        diffStr: fmtSigned(stA.hoursPerMonth - bHoursPerM, 1, 'h')
      }),
      renderDuelRowHtml({
        label: '1回平均配信時間',
        valAStr: formatSecondsHMS(stA.avgStreamSec),
        valBStr: formatSecondsHMS(bAvgSec),
        diffNum: secDiff,
        diffStr: secDiffStr
      }),
      renderDuelRowHtml({
        label: '月平均動画投稿',
        valAStr: `${stA.videosPerMonth.toFixed(1)}本/月`,
        subA: `Full ${stA.fullCnt} / Short ${stA.shortCnt}`,
        valBStr: `${bVidsPerM.toFixed(1)}本/月`,
        subB: sel.isSingleYearB ? `Full ${listB[0].fullCnt} / Short ${listB[0].shortCnt}` : `${sel.poolB.length}か年平均`,
        diffNum: stA.videosPerMonth - bVidsPerM,
        diffStr: fmtSigned(stA.videosPerMonth - bVidsPerM, 1, '本')
      }),
      renderDuelRowHtml({
        label: capM ? `${periodPrefix}コラボ・共演` : '年間コラボ・共演',
        valAStr: `${stA.collabCnt}件`,
        subA: '全5形態合計',
        actA: stA.collabCnt > 0 ? regAct(() => openArchiveMetricItemsModal('collab', [sel.yA], null, sel.labelA, null, capM)) : '',
        valBStr: sel.isSingleYearB ? `${Math.round(bCollabCnt)}件` : `${bCollabCnt.toFixed(1)}件`,
        subB: sel.isSingleYearB ? '全5形態合計' : `${sel.poolB.length}か年平均`,
        actB: (sel.isSingleYearB && bCollabCnt > 0) ? regAct(() => openArchiveMetricItemsModal('collab', [sel.yB], null, sel.labelB, null, capM)) : '',
        diffNum: stA.collabCnt - bCollabCnt,
        diffStr: sel.isSingleYearB ? `${stA.collabCnt - Math.round(bCollabCnt) >= 0 ? '+' : ''}${stA.collabCnt - Math.round(bCollabCnt)}件` : fmtSigned(stA.collabCnt - bCollabCnt, 1, '件')
      }),
      renderDuelRowHtml({
        label: '月平均歌唱曲数',
        valAStr: stA.hasSetlist ? `${stA.songsPerMonth.toFixed(1)}曲/月` : '未記録',
        subA: stA.hasSetlist ? `${periodPrefix} ${stA.songsCnt}曲 (${stA.singSessCnt}枠)` : 'セトリ未記録年',
        actA: (stA.hasSetlist && stA.songsCnt > 0) ? regAct(() => openArchiveMetricItemsModal('songs', [sel.yA], null, sel.labelA, null, capM)) : '',
        valBStr: bHasSl ? `${bSongsPerM.toFixed(1)}曲/月` : '未記録',
        subB: bHasSl ? (sel.isSingleYearB ? `${periodPrefix} ${slListB[0].songsCnt}曲 (${slListB[0].singSessCnt}枠)` : `記録${slListB.length}か年平均`) : 'セトリ未記録年',
        actB: (sel.isSingleYearB && bHasSl && slListB[0].songsCnt > 0) ? regAct(() => openArchiveMetricItemsModal('songs', [sel.yB], null, sel.labelB, null, capM)) : '',
        unrecorded: !stA.hasSetlist || !bHasSl,
        diffNum: (stA.hasSetlist && bHasSl) ? (stA.songsPerMonth - bSongsPerM) : null,
        diffStr: (stA.hasSetlist && bHasSl) ? fmtSigned(stA.songsPerMonth - bSongsPerM, 1, '曲') : '未記録'
      }),
      renderDuelRowHtml({
        label: '1枠平均歌唱曲数',
        valAStr: stA.hasSetlist ? `${stA.songsPerSess.toFixed(1)}曲/枠` : '未記録',
        valBStr: bHasSl ? `${bSongsPerSess.toFixed(1)}曲/枠` : '未記録',
        unrecorded: !stA.hasSetlist || !bHasSl,
        diffNum: (stA.hasSetlist && bHasSl) ? (stA.songsPerSess - bSongsPerSess) : null,
        diffStr: (stA.hasSetlist && bHasSl) ? fmtSigned(stA.songsPerSess - bSongsPerSess, 1, '曲') : '未記録'
      })
    ].join('');

    wrap.innerHTML = `${hdrBar}<div class="divide-y divide-slate-100">${rowsHtml}</div>`;
    return;
  }

  if (archiveInsightMode === 'records') {
    const recA = computeSingleYearRecordsStats(sel.yA, capM);
    const recListB = sel.poolB.map(y => computeSingleYearRecordsStats(y, capM));
    const avgOf = (arr, fn) => arr.length ? arr.reduce((a, x) => a + fn(x), 0) / arr.length : 0;

    const bLongestSec = sel.isSingleYearB
      ? recListB[0].longestSec
      : Math.round(avgOf(recListB, x => x.longestSec));
    const bPeakHours = avgOf(recListB, x => x.peakMonthHours);
    const bStreak = avgOf(recListB, x => x.maxStreak);

    const slRecB = recListB.filter(x => x.hasSetlist);
    const bHasSl = slRecB.length > 0;
    const bBestSlCnt = bHasSl ? avgOf(slRecB, x => x.bestSl.count) : null;
    const bDebutCnt = bHasSl ? avgOf(slRecB, x => x.debutRows.length) : null;

    const longDiff = recA.longestSec - bLongestSec;
    const longDiffMin = Math.round(Math.abs(longDiff) / 60);
    const longDiffStr = longDiffMin === 0 ? '±0分' : `${longDiff >= 0 ? '+' : '-'}${longDiffMin}分`;

    const subLongA = recA.longestSess
      ? `${recA.longestSess.isMerged ? `🔗${recA.longestSess.parts.length}枠 ` : ''}${recA.longestSess.title}`
      : '';
    const subLongB = (sel.isSingleYearB && recListB[0].longestSess)
      ? `${recListB[0].longestSess.isMerged ? `🔗${recListB[0].longestSess.parts.length}枠 ` : ''}${recListB[0].longestSess.title}`
      : `${sel.poolB.length}か年平均`;

    const debutTitleA = `${sel.yA}年${capM ? `（${spanBadgeTxt}）` : ''} 初披露曲一覧`;
    const debutTitleB = `${sel.yB}年${capM ? `（${spanBadgeTxt}）` : ''} 初披露曲一覧`;

    const rowsHtml = [
      renderDuelRowHtml({
        label: '最長配信枠',
        valAStr: formatSecondsHMS(recA.longestSec),
        subA: subLongA,
        actA: recA.longestSess ? regAct(() => showStreamDetailModal(`${recA.longestSess.dateStr} 最長配信詳細`, recA.longestSess.parts)) : '',
        valBStr: formatSecondsHMS(bLongestSec),
        subB: subLongB,
        actB: (sel.isSingleYearB && recListB[0].longestSess) ? regAct(() => showStreamDetailModal(`${recListB[0].longestSess.dateStr} 最長配信詳細`, recListB[0].longestSess.parts)) : '',
        diffNum: longDiff,
        diffStr: longDiffStr
      }),
      renderDuelRowHtml({
        label: '月間最多配信時間',
        valAStr: `${recA.peakMonthHours.toFixed(1)}h`,
        subA: `${sel.yA}年${recA.peakMonth}月`,
        actA: regAct(() => openArchiveMetricItemsModal('hours', [sel.yA], recA.peakMonth, sel.labelA)),
        valBStr: `${bPeakHours.toFixed(1)}h`,
        subB: sel.isSingleYearB ? `${sel.yB}年${recListB[0].peakMonth}月` : `${sel.poolB.length}か年平均`,
        actB: sel.isSingleYearB ? regAct(() => openArchiveMetricItemsModal('hours', [sel.yB], recListB[0].peakMonth, sel.labelB)) : '',
        diffNum: recA.peakMonthHours - bPeakHours,
        diffStr: `${recA.peakMonthHours - bPeakHours >= 0 ? '+' : '-'}${Math.abs(recA.peakMonthHours - bPeakHours).toFixed(1)}h`
      }),
      renderDuelRowHtml({
        label: '最長連続配信日数',
        valAStr: `${recA.maxStreak}日`,
        subA: recA.streakSub,
        valBStr: sel.isSingleYearB ? `${recListB[0].maxStreak}日` : `${bStreak.toFixed(1)}日`,
        subB: sel.isSingleYearB ? recListB[0].streakSub : `${sel.poolB.length}か年平均`,
        diffNum: recA.maxStreak - bStreak,
        diffStr: sel.isSingleYearB
          ? `${recA.maxStreak - recListB[0].maxStreak >= 0 ? '+' : ''}${recA.maxStreak - recListB[0].maxStreak}日`
          : `${recA.maxStreak - bStreak >= 0 ? '+' : '-'}${Math.abs(recA.maxStreak - bStreak).toFixed(1)}日`
      }),
      renderDuelRowHtml({
        label: '1枠最多歌唱曲数',
        valAStr: recA.hasSetlist ? `${recA.bestSl.count}曲` : '未記録',
        subA: recA.hasSetlist ? recA.bestSl.title : 'セトリ未記録年',
        actA: (recA.hasSetlist && recA.bestSl.rows.length) ? regAct(() => showSetlistDetailModal(recA.bestSl.fullTitle, recA.bestSl.rows, { isSingleSession: true })) : '',
        valBStr: bHasSl ? (sel.isSingleYearB ? `${slRecB[0].bestSl.count}曲` : `${bBestSlCnt.toFixed(1)}曲`) : '未記録',
        subB: bHasSl ? (sel.isSingleYearB ? slRecB[0].bestSl.title : `記録${slRecB.length}か年平均`) : 'セトリ未記録年',
        actB: (sel.isSingleYearB && bHasSl && slRecB[0].bestSl.rows.length) ? regAct(() => showSetlistDetailModal(slRecB[0].bestSl.fullTitle, slRecB[0].bestSl.rows, { isSingleSession: true })) : '',
        unrecorded: !recA.hasSetlist || !bHasSl,
        diffNum: (recA.hasSetlist && bHasSl) ? (recA.bestSl.count - bBestSlCnt) : null,
        diffStr: (recA.hasSetlist && bHasSl)
          ? (sel.isSingleYearB ? `${recA.bestSl.count - slRecB[0].bestSl.count >= 0 ? '+' : ''}${recA.bestSl.count - slRecB[0].bestSl.count}曲` : `${recA.bestSl.count - bBestSlCnt >= 0 ? '+' : '-'}${Math.abs(recA.bestSl.count - bBestSlCnt).toFixed(1)}曲`)
          : '未記録'
      }),
      renderDuelRowHtml({
        label: capM ? `${periodPrefix}初披露曲数` : '年間初披露曲数',
        valAStr: recA.hasSetlist ? `${recA.debutRows.length}曲` : '未記録',
        subA: recA.hasSetlist ? '過去未歌唱の新規曲' : 'セトリ未記録年',
        actA: (recA.hasSetlist && recA.debutRows.length) ? regAct(() => showUniqueSongsDetailModal(debutTitleA, recA.debutAllYearRows, { defaultSort: 'date_asc' })) : '',
        valBStr: bHasSl ? (sel.isSingleYearB ? `${slRecB[0].debutRows.length}曲` : `${bDebutCnt.toFixed(1)}曲`) : '未記録',
        subB: bHasSl ? (sel.isSingleYearB ? '過去未歌唱の新規曲' : `記録${slRecB.length}か年平均`) : 'セトリ未記録年',
        actB: (sel.isSingleYearB && bHasSl && slRecB[0].debutRows.length) ? regAct(() => showUniqueSongsDetailModal(debutTitleB, slRecB[0].debutAllYearRows, { defaultSort: 'date_asc' })) : '',
        unrecorded: !recA.hasSetlist || !bHasSl,
        diffNum: (recA.hasSetlist && bHasSl) ? (recA.debutRows.length - bDebutCnt) : null,
        diffStr: (recA.hasSetlist && bHasSl)
          ? (sel.isSingleYearB ? `${recA.debutRows.length - slRecB[0].debutRows.length >= 0 ? '+' : ''}${recA.debutRows.length - slRecB[0].debutRows.length}曲` : `${recA.debutRows.length - bDebutCnt >= 0 ? '+' : '-'}${Math.abs(recA.debutRows.length - bDebutCnt).toFixed(1)}曲`)
          : '未記録'
      })
    ].join('');

    const msA = getYearRecordMilestones([sel.yA], capM);
    const msB = sel.isSingleYearB ? getYearRecordMilestones([sel.yB], capM) : [];
    const msPreviewHtml = (msA.length || msB.length)
      ? `<div class="mt-2 pt-2 sec-divider-t flex items-center justify-between gap-2 text-[10.5px]">
          <span class="text-slate-500 truncate">Record（節目）：<span class="font-bold text-rose-600">${msA.length}件</span>${sel.isSingleYearB ? ` / <span class="font-bold text-sky-600">${msB.length}件</span>` : ''}</span>
          <button type="button" onclick="setArchiveInsightMode('milestone')" class="font-bold text-purple-700 hover:underline cursor-pointer shrink-0">Record比較を見る ▸</button>
        </div>`
      : '';

    wrap.innerHTML = `${hdrBar}<div class="divide-y divide-slate-100">${rowsHtml}</div>${msPreviewHtml}`;
    return;
  }

  // モード3: 楽曲・共演（レパートリー比較 ＆ 全5ソース統合の共演相手比較）
  const mOkSl = r => !capM || (Number(r.month) || 1) <= capM;
  const rowsA = sel.songsRecordedA
    ? (appData.setlist || []).filter(r => r && !isSetlistRowExcluded(r) && r.year === sel.yA && mOkSl(r))
    : [];
  const uniqMapA = new Map();
  rowsA.forEach(r => {
    const k = getUniqueSongModalKey(r);
    if (k) {
      if (!uniqMapA.has(k)) uniqMapA.set(k, []);
      uniqMapA.get(k).push(r);
    }
  });

  const repCountsB = sel.poolBForSongs.map(y => {
    const rs = (appData.setlist || []).filter(r => r && !isSetlistRowExcluded(r) && r.year === y && mOkSl(r));
    const keys = new Set(rs.map(getUniqueSongModalKey).filter(Boolean));
    return { year: y, rows: rs, uniqCnt: keys.size, keys };
  });
  const bHasSl = repCountsB.length > 0;
  const avgUniqB = bHasSl ? (repCountsB.reduce((a, x) => a + x.uniqCnt, 0) / repCountsB.length) : null;

  const pStatsA = collectYearPartnerCounts([sel.yA], capM);
  const pStatsPerYearB = sel.poolB.map(y => collectYearPartnerCounts([y], capM));
  const avgPartnersB = pStatsPerYearB.length
    ? pStatsPerYearB.reduce((a, x) => a + x.totalPartners, 0) / pStatsPerYearB.length
    : 0;
  const pStatsPooledB = collectYearPartnerCounts(sel.poolB, capM);

  const scopeSuf = capM ? `（${spanBadgeTxt}）` : '';
  let overlapBoxHtml = '';
  if (!sel.songsRecordedA || !bHasSl) {
    const unrecYearLbl = !sel.songsRecordedA ? sel.labelA : sel.labelB;
    overlapBoxHtml = `<div class="mt-2 p-2.5 rounded-[4px] arc-unrec-note text-[11px]">
      ※ <span class="font-bold">${escapeHtml(unrecYearLbl)}</span> はセットリスト未記録のため、レパートリー共通曲・単独曲の比較対象外です。
    </div>`;
  } else {
    const rowsPoolB = (appData.setlist || []).filter(r => r && !isSetlistRowExcluded(r) && sel.poolBForSongs.includes(r.year) && mOkSl(r));
    const uniqMapB = new Map();
    rowsPoolB.forEach(r => {
      const k = getUniqueSongModalKey(r);
      if (k) {
        if (!uniqMapB.has(k)) uniqMapB.set(k, []);
        uniqMapB.get(k).push(r);
      }
    });
    const onlyARows = [];
    const sharedRows = [];
    const onlyBRows = [];
    let onlyACnt = 0, sharedCnt = 0, onlyBCnt = 0;

    uniqMapA.forEach((rList, k) => {
      if (uniqMapB.has(k)) {
        sharedCnt += 1;
        sharedRows.push(...rList);
        if (sel.yA !== sel.yB || !sel.isSingleYearB) {
          (uniqMapB.get(k) || []).forEach(rb => {
            if (!sharedRows.includes(rb)) sharedRows.push(rb);
          });
        }
      } else {
        onlyACnt += 1;
        onlyARows.push(...rList);
      }
    });
    uniqMapB.forEach((rList, k) => {
      if (!uniqMapA.has(k)) {
        onlyBCnt += 1;
        onlyBRows.push(...rList);
      }
    });

    const sharedOpts = (sel.isSingleYearB && sel.yA === sel.yB)
      ? {}
      : { compareSides: { labelA: sel.labelA, yearsA: [sel.yA], labelB: sel.labelB, yearsB: sel.poolBForSongs } };

    const actOnlyA = onlyACnt > 0 ? regAct(() => showUniqueSongsDetailModal(`${sel.labelA}のみ歌唱（${sel.labelB}未歌唱）${scopeSuf}`, onlyARows)) : '';
    const actShared = sharedCnt > 0 ? regAct(() => showUniqueSongsDetailModal(`${sel.labelA} ＆ ${sel.labelB} 共通歌唱曲${scopeSuf}`, sharedRows, sharedOpts)) : '';
    const actOnlyB = onlyBCnt > 0 ? regAct(() => showUniqueSongsDetailModal(`${sel.labelB}のみ歌唱（${sel.labelA}未歌唱）${scopeSuf}`, onlyBRows)) : '';

    overlapBoxHtml = `<div class="mt-2 pt-2 sec-divider-t">
      <div class="text-[10.5px] font-bold text-slate-500 mb-1.5">レパートリー重なり（クリックで曲一覧）</div>
      <div class="grid grid-cols-3 gap-2 text-center text-[11px]">
        <button type="button" ${actOnlyA ? `onclick="${actOnlyA}"` : 'disabled'} class="arc-overlap-card arc-overlap-a ${actOnlyA ? 'cursor-pointer' : 'opacity-50'}">
          <div class="text-[10px] font-bold text-rose-600 truncate">${escapeHtml(sel.labelA)}のみ</div>
          <div class="font-mono text-xs sm:text-[13px] font-black text-slate-900 mt-0.5">${onlyACnt}曲</div>
        </button>
        <button type="button" ${actShared ? `onclick="${actShared}"` : 'disabled'} class="arc-overlap-card arc-overlap-shared ${actShared ? 'cursor-pointer' : 'opacity-50'}">
          <div class="text-[10px] font-bold text-purple-700 truncate">共通曲</div>
          <div class="font-mono text-xs sm:text-[13px] font-black text-slate-900 mt-0.5">${sharedCnt}曲</div>
        </button>
        <button type="button" ${actOnlyB ? `onclick="${actOnlyB}"` : 'disabled'} class="arc-overlap-card arc-overlap-b ${actOnlyB ? 'cursor-pointer' : 'opacity-50'}">
          <div class="text-[10px] font-bold text-sky-600 truncate">${escapeHtml(sel.labelB)}のみ</div>
          <div class="font-mono text-xs sm:text-[13px] font-black text-slate-900 mt-0.5">${onlyBCnt}曲</div>
        </button>
      </div>
    </div>`;
  }

  const topA = pStatsA.topList.slice(0, 4);
  const topB = pStatsPooledB.topList.slice(0, 4);
  const renderPartnerMiniList = (arr, isLeft) => {
    if (!arr.length) return '<div class="text-[10.5px] text-slate-400">記録なし</div>';
    return arr.map(p => {
      const act = regAct(() => openArchiveCollabDetailModal(`「${p.name}」コラボ・共演内訳${scopeSuf}`, p.entries, 'all'));
      return `<button type="button" onclick="${act}" class="w-full flex items-center justify-between gap-1 py-0.5 px-1 rounded hover:bg-purple-50/60 text-[11px] cursor-pointer">
        <span class="font-bold text-slate-700 truncate">${escapeHtml(p.name)}</span>
        <span class="font-mono text-[10.5px] font-bold ${isLeft ? 'text-rose-600' : 'text-sky-600'} shrink-0">${p.count}回</span>
      </button>`;
    }).join('');
  };

  const topRowsHtml = [
    renderDuelRowHtml({
      label: capM ? `${periodPrefix}レパートリー` : '年間レパートリー',
      valAStr: sel.songsRecordedA ? `${uniqMapA.size}曲` : '未記録',
      subA: sel.songsRecordedA ? `延べ ${rowsA.length}回` : 'セトリ未記録年',
      actA: (sel.songsRecordedA && rowsA.length) ? regAct(() => showUniqueSongsDetailModal(`${sel.labelA}${scopeSuf} レパートリー一覧`, rowsA)) : '',
      valBStr: bHasSl ? (sel.isSingleYearB ? `${repCountsB[0].uniqCnt}曲` : `${avgUniqB.toFixed(1)}曲`) : '未記録',
      subB: bHasSl ? (sel.isSingleYearB ? `延べ ${repCountsB[0].rows.length}回` : `記録${repCountsB.length}か年平均`) : 'セトリ未記録年',
      actB: (sel.isSingleYearB && bHasSl && repCountsB[0].rows.length) ? regAct(() => showUniqueSongsDetailModal(`${sel.labelB}${scopeSuf} レパートリー一覧`, repCountsB[0].rows)) : '',
      unrecorded: !sel.songsRecordedA || !bHasSl,
      diffNum: (sel.songsRecordedA && bHasSl) ? (uniqMapA.size - avgUniqB) : null,
      diffStr: (sel.songsRecordedA && bHasSl)
        ? (sel.isSingleYearB ? `${uniqMapA.size - repCountsB[0].uniqCnt >= 0 ? '+' : ''}${uniqMapA.size - repCountsB[0].uniqCnt}曲` : `${uniqMapA.size - avgUniqB >= 0 ? '+' : '-'}${Math.abs(uniqMapA.size - avgUniqB).toFixed(1)}曲`)
        : '未記録'
    }),
    renderDuelRowHtml({
      label: 'コラボ・共演人数',
      valAStr: `${pStatsA.totalPartners}名`,
      subA: '配信・動画・歌・現場・CD',
      valBStr: sel.isSingleYearB ? `${pStatsPerYearB[0].totalPartners}名` : `${avgPartnersB.toFixed(1)}名`,
      subB: sel.isSingleYearB ? '配信・動画・歌・現場・CD' : `期間計 ${pStatsPooledB.totalPartners}名`,
      diffNum: pStatsA.totalPartners - avgPartnersB,
      diffStr: sel.isSingleYearB
        ? `${pStatsA.totalPartners - pStatsPerYearB[0].totalPartners >= 0 ? '+' : ''}${pStatsA.totalPartners - pStatsPerYearB[0].totalPartners}名`
        : `${pStatsA.totalPartners - avgPartnersB >= 0 ? '+' : '-'}${Math.abs(pStatsA.totalPartners - avgPartnersB).toFixed(1)}名`
    })
  ].join('');

  const partnersCompareHtml = `<div class="mt-2 pt-2 sec-divider-t">
    <div class="text-[10.5px] font-bold text-slate-500 mb-1">主な共演相手（全5形態統合・クリックで内訳）</div>
    <div class="grid grid-cols-2 gap-3 divide-x divide-slate-100">
      <div class="space-y-0.5">${renderPartnerMiniList(topA, true)}</div>
      <div class="pl-3 space-y-0.5">${renderPartnerMiniList(topB, false)}</div>
    </div>
  </div>`;

  wrap.innerHTML = `${hdrBar}<div class="divide-y divide-slate-100">${topRowsHtml}</div>${overlapBoxHtml}${partnersCompareHtml}`;
}

// -------------------------------------------------------------------------
// 9. 2段目右 ＆ 3段目右：スタイル比較（2か年対比 ＆ 全年推移）
// -------------------------------------------------------------------------
function buildArchiveStyleDistribution(yearsAsc, cutoffM = null) {
  const mode = styleShiftMode;
  const capM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : null;
  const mOk = it => !capM || (Number(it.month) || 1) <= capM;
  const countByYearCat = {};
  const totalBaseByYear = {};
  yearsAsc.forEach(y => {
    countByYearCat[y] = {};
    totalBaseByYear[y] = 0;
  });

  let categories = [];
  let unit = '件';
  let heading = 'スタイル比較';

  const streamSessions = buildArchiveStreamSessions().filter(mOk);

  if (mode === 'time') {
    heading = '配信時間帯の比較';
    unit = '回';
    categories = TIME_BANDS.map(b => ({ key: b.key, label: b.label, color: b.color }));
    streamSessions.forEach(s => {
      if (!countByYearCat[s.year]) return;
      const k = getTimeBandKey(s.hour);
      countByYearCat[s.year][k] = (countByYearCat[s.year][k] || 0) + 1;
      totalBaseByYear[s.year] += 1;
    });
  } else if (mode === 'dow') {
    heading = '配信曜日の比較';
    unit = '回';
    categories = ARCHIVE_DOW_DEFS.map(d => ({ key: d.key, label: d.label, color: d.color }));
    streamSessions.forEach(s => {
      if (!countByYearCat[s.year]) return;
      const k = String(s.dow);
      countByYearCat[s.year][k] = (countByYearCat[s.year][k] || 0) + 1;
      totalBaseByYear[s.year] += 1;
    });
  } else if (mode === 'streamTag') {
    heading = '配信種別タグの比較';
    unit = '回';
    const tagTotals = {};
    streamSessions.forEach(s => {
      if (!countByYearCat[s.year]) return;
      const tList = s.tags.length ? s.tags : ['雑談'];
      tList.forEach(t => {
        tagTotals[t] = (tagTotals[t] || 0) + 1;
        countByYearCat[s.year][t] = (countByYearCat[s.year][t] || 0) + 1;
      });
    });
    const topTags = Object.entries(tagTotals).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([t]) => t);
    categories = (topTags.length ? topTags : ['雑談', '歌枠', 'ゲーム', '企画']).map(t => ({
      key: t, label: t, color: getStreamCatColor(t)
    }));
    yearsAsc.forEach(y => {
      totalBaseByYear[y] = categories.reduce((acc, c) => acc + (countByYearCat[y][c.key] || 0), 0);
    });
  } else if (mode === 'duration') {
    heading = '配信時間枠の比較';
    unit = '回';
    categories = DURATION_BANDS.map(b => ({ key: b.key, label: b.label, color: b.color }));
    streamSessions.forEach(s => {
      if (!countByYearCat[s.year]) return;
      const k = getDurationBandKey(s.totalSeconds);
      countByYearCat[s.year][k] = (countByYearCat[s.year][k] || 0) + 1;
      totalBaseByYear[s.year] += 1;
    });
  } else if (mode === 'fullType') {
    heading = 'Full動画 種別の比較';
    unit = '本';
    const typeTotals = {};
    (appData.fullVideos || []).forEach(v => {
      if (!v || isFullVideoExcluded(v) || !countByYearCat[v.year] || !mOk(v)) return;
      const tp = String(v.type || 'Solo').trim() || 'Solo';
      typeTotals[tp] = (typeTotals[tp] || 0) + 1;
      countByYearCat[v.year][tp] = (countByYearCat[v.year][tp] || 0) + 1;
      totalBaseByYear[v.year] += 1;
    });
    const ordered = ['Solo', 'Collab', 'Original', 'Live Action', 'Vocaloid'].filter(t => typeTotals[t]);
    Object.keys(typeTotals).forEach(t => { if (!ordered.includes(t)) ordered.push(t); });
    categories = (ordered.length ? ordered : ['Solo', 'Collab', 'Original']).map(t => ({
      key: t, label: t, color: getFullTypeColor(t)
    }));
  } else if (mode === 'fullPlatform') {
    heading = 'Full動画 投稿媒体別の比較';
    unit = '本';
    const platTotals = {};
    (appData.fullVideos || []).forEach(v => {
      if (!v || isFullVideoExcluded(v) || !countByYearCat[v.year] || !mOk(v)) return;
      const plats = extractNormalizedVideoPlatforms(v);
      plats.forEach(p => {
        platTotals[p] = (platTotals[p] || 0) + 1;
        countByYearCat[v.year][p] = (countByYearCat[v.year][p] || 0) + 1;
      });
    });
    const ordered = STANDARD_VIDEO_PLATFORM_ORDER.filter(p => platTotals[p]);
    Object.keys(platTotals).forEach(p => { if (!ordered.includes(p)) ordered.push(p); });
    categories = (ordered.length ? ordered : ['YouTube', 'ニコニコ']).map(p => ({
      key: p, label: p, color: getVideoPlatformColor(p)
    }));
    yearsAsc.forEach(y => {
      totalBaseByYear[y] = categories.reduce((acc, c) => acc + (countByYearCat[y][c.key] || 0), 0);
    });
  } else if (mode === 'shortCat') {
    heading = 'Short動画 種別の比較';
    unit = '本';
    const catTotals = {};
    (appData.shortVideos || []).forEach(v => {
      if (!v || v.isExcluded || !countByYearCat[v.year] || !mOk(v)) return;
      const c = String(v.category || 'Shortのみ').trim() || 'Shortのみ';
      catTotals[c] = (catTotals[c] || 0) + 1;
      countByYearCat[v.year][c] = (countByYearCat[v.year][c] || 0) + 1;
      totalBaseByYear[v.year] += 1;
    });
    const ordered = ['Shortのみ', 'Full関連'].filter(c => catTotals[c]);
    Object.keys(catTotals).forEach(c => { if (!ordered.includes(c)) ordered.push(c); });
    categories = (ordered.length ? ordered : ['Shortのみ', 'Full関連']).map(c => ({
      key: c, label: c, color: getShortCatColor(c)
    }));
  } else if (mode === 'shortPlatform') {
    heading = 'Short動画 投稿媒体別の比較';
    unit = '本';
    const platTotals = {};
    (appData.shortVideos || []).forEach(v => {
      if (!v || v.isExcluded || !countByYearCat[v.year] || !mOk(v)) return;
      const plats = extractNormalizedVideoPlatforms(v);
      plats.forEach(p => {
        platTotals[p] = (platTotals[p] || 0) + 1;
        countByYearCat[v.year][p] = (countByYearCat[v.year][p] || 0) + 1;
      });
    });
    const ordered = STANDARD_VIDEO_PLATFORM_ORDER.filter(p => platTotals[p]);
    Object.keys(platTotals).forEach(p => { if (!ordered.includes(p)) ordered.push(p); });
    categories = (ordered.length ? ordered : ['YouTube', 'TikTok', 'Instagram']).map(p => ({
      key: p, label: p, color: getVideoPlatformColor(p)
    }));
    yearsAsc.forEach(y => {
      totalBaseByYear[y] = categories.reduce((acc, c) => acc + (countByYearCat[y][c.key] || 0), 0);
    });
  } else if (mode === 'eventType') {
    heading = 'イベント種別の比較';
    unit = '回';
    const tpTotals = {};
    (appData.events || []).forEach(ev => {
      if (!ev || ev.isExcluded || !countByYearCat[ev.year] || !mOk(ev)) return;
      const tp = String(ev.type || 'Live').trim() || 'Live';
      tpTotals[tp] = (tpTotals[tp] || 0) + 1;
      countByYearCat[ev.year][tp] = (countByYearCat[ev.year][tp] || 0) + 1;
      totalBaseByYear[ev.year] += 1;
    });
    const tps = Object.entries(tpTotals).sort((a, b) => b[1] - a[1]).map(([t]) => t);
    categories = (tps.length ? tps : ['Live', 'Online Live', 'リリイベ', '特典会']).map(tp => ({
      key: tp, label: tp, color: getEventTypeColor(tp)
    }));
  } else if (mode === 'eventChannel') {
    heading = 'イベント開催形式の比較';
    unit = '回';
    categories = [
      { key: 'リアル', label: 'リアル', color: '#cf4a55' },
      { key: 'オンライン', label: 'オンライン', color: '#2f84cf' }
    ];
    (appData.events || []).forEach(ev => {
      if (!ev || ev.isExcluded || !countByYearCat[ev.year] || !mOk(ev)) return;
      const ch = ev.channel || classifyEventChannel(ev.title, ev.type);
      const k = /オンライン|online/i.test(ch) ? 'オンライン' : 'リアル';
      countByYearCat[ev.year][k] = (countByYearCat[ev.year][k] || 0) + 1;
      totalBaseByYear[ev.year] += 1;
    });
  } else if (mode === 'collabSource') {
    heading = 'コラボ形態別の比較';
    unit = '件';
    categories = ARCHIVE_COLLAB_SOURCES.map(s => ({ key: s.key, label: s.label, color: s.color }));
    const allCollabs = collectArchiveCollabEntries(yearsAsc, null, null, capM);
    allCollabs.forEach(c => {
      if (!countByYearCat[c.year]) return;
      countByYearCat[c.year][c.sourceKey] = (countByYearCat[c.year][c.sourceKey] || 0) + 1;
      totalBaseByYear[c.year] += 1;
    });
  } else if (mode === 'setlistType') {
    heading = '歌唱種別の比較';
    unit = '曲';
    const gMap = {};
    (appData.setlist || []).forEach(r => {
      if (!r || isSetlistRowExcluded(r) || !countByYearCat[r.year] || !mOk(r)) return;
      const tp = normalizeSetlistType(r.type || '歌枠');
      gMap[tp] = (gMap[tp] || 0) + 1;
      countByYearCat[r.year][tp] = (countByYearCat[r.year][tp] || 0) + 1;
      totalBaseByYear[r.year] += 1;
    });
    const tps = Object.entries(gMap).sort((a, b) => b[1] - a[1]).map(([t]) => t);
    categories = (tps.length ? tps : ['歌枠', 'カラオケ', 'LIVE (solo)', 'LIVE (Comp)', 'LIVE (Guest)']).map(tp => ({
      key: tp, label: tp, color: getSetlistTypeColor(tp)
    }));
  } else if (mode === 'setlistChorus') {
    heading = '歌唱サイズ（フル / ワンコーラス）比較';
    unit = '曲';
    categories = [
      { key: 'full',      label: 'フルコーラス', color: '#7c5cc4' },
      { key: 'oneChorus', label: 'ワンコーラス', color: '#de9e2b' }
    ];
    (appData.setlist || []).forEach(r => {
      if (!r || isSetlistRowExcluded(r) || !countByYearCat[r.year] || !mOk(r)) return;
      const ck = r.isOneChorus ? 'oneChorus' : 'full';
      countByYearCat[r.year][ck] = (countByYearCat[r.year][ck] || 0) + 1;
      totalBaseByYear[r.year] += 1;
    });
  }

  return { heading, unit, categories, countByYearCat, totalBaseByYear };
}

function openArchiveStyleCategoryModal(catObj, targetYears, scopeLabel, cutoffM = null) {
  const mode = styleShiftMode;
  const yrs = (Array.isArray(targetYears) ? targetYears : [targetYears]).map(Number);
  const ySet = new Set(yrs);
  const capM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : null;
  const mOk = it => !capM || (Number(it.month) || 1) <= capM;
  const scopeWithCap = capM ? `${scopeLabel}（${formatFairCompareSpanBadge(capM)}）` : scopeLabel;
  const titlePrefix = `${scopeWithCap}「${catObj.label}」`;

  if (mode === 'collabSource') {
    const entries = collectArchiveCollabEntries(yrs, null, catObj.key, capM);
    openArchiveCollabDetailModal(`${titlePrefix} コラボ一覧`, entries, catObj.key);
    return;
  }

  if (mode === 'time' || mode === 'dow' || mode === 'streamTag' || mode === 'duration') {
    const sessions = buildArchiveStreamSessions().filter(s => ySet.has(s.year) && mOk(s));
    const matched = sessions.filter(s => {
      if (mode === 'time') return getTimeBandKey(s.hour) === catObj.key;
      if (mode === 'dow') return String(s.dow) === String(catObj.key);
      if (mode === 'streamTag') {
        const ts = s.tags.length ? s.tags : ['雑談'];
        return ts.includes(catObj.key);
      }
      if (mode === 'duration') return getDurationBandKey(s.totalSeconds) === catObj.key;
      return false;
    });
    const rawParts = [];
    matched.forEach(s => s.parts.forEach(p => { if (!rawParts.includes(p)) rawParts.push(p); }));
    showStreamDetailModal(`${titlePrefix} 配信一覧`, rawParts);
    return;
  }

  if (mode === 'fullType' || mode === 'fullPlatform') {
    const vids = (appData.fullVideos || []).filter(v => {
      if (!v || isFullVideoExcluded(v) || !ySet.has(v.year) || !mOk(v)) return false;
      if (mode === 'fullType') return (String(v.type || 'Solo').trim() || 'Solo') === catObj.key;
      return extractNormalizedVideoPlatforms(v).includes(catObj.key);
    });
    showVideoDetailModal(`${titlePrefix} Full動画一覧`, vids, 'full');
    return;
  }

  if (mode === 'shortCat' || mode === 'shortPlatform') {
    const vids = (appData.shortVideos || []).filter(v => {
      if (!v || v.isExcluded || !ySet.has(v.year) || !mOk(v)) return false;
      if (mode === 'shortCat') return (String(v.category || 'Shortのみ').trim() || 'Shortのみ') === catObj.key;
      return extractNormalizedVideoPlatforms(v).includes(catObj.key);
    });
    showVideoDetailModal(`${titlePrefix} Short動画一覧`, vids, 'short');
    return;
  }

  if (mode === 'eventType' || mode === 'eventChannel') {
    const evs = (appData.events || []).filter(ev => {
      if (!ev || ev.isExcluded || !ySet.has(ev.year) || !mOk(ev)) return false;
      if (mode === 'eventType') return (String(ev.type || 'Live').trim() || 'Live') === catObj.key;
      const ch = ev.channel || classifyEventChannel(ev.title, ev.type);
      const k = /オンライン|online/i.test(ch) ? 'オンライン' : 'リアル';
      return k === catObj.key;
    });
    showEventDetailModal(`${titlePrefix} イベント一覧`, evs);
    return;
  }

  if (mode === 'setlistType' || mode === 'setlistChorus') {
    if (yrs.every(y => !isSetlistRecordedYear(y))) {
      showToast(`${scopeLabel} はセットリスト未記録の年度です`);
      return;
    }
    const rows = (appData.setlist || []).filter(r => {
      if (!r || isSetlistRowExcluded(r) || !ySet.has(r.year) || !mOk(r)) return false;
      if (mode === 'setlistType') return normalizeSetlistType(r.type || '歌枠') === catObj.key;
      return (r.isOneChorus ? 'oneChorus' : 'full') === catObj.key;
    });
    showUniqueSongsDetailModal(`${titlePrefix} 歌唱曲一覧`, rows);
  }
}

function renderArchiveStyleCharts(sel, cutoffM = null) {
  const capM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : null;
  const spanSuffix = capM ? ` · ${formatFairCompareSpanBadge(capM)}` : '';
  const yearsAsc = sel.yearsDesc.slice().sort((a, b) => a - b);
  const dist = buildArchiveStyleDistribution(yearsAsc, capM);
  const isPct = styleShiftUnitMode === 'percent';
  const isSongStyle = styleShiftMode === 'setlistType' || styleShiftMode === 'setlistChorus';

  const headingEl = document.getElementById('styleShiftHeading');
  const trendHeadingEl = document.getElementById('styleTrendSubTitle');
  const badgeEl = document.getElementById('stylePairBadge');
  if (headingEl) headingEl.textContent = dist.heading;
  if (trendHeadingEl) trendHeadingEl.textContent = `年別スタイル推移（${dist.heading.replace(/の比較$/, '')}${spanSuffix}）`;

  const poolForStyleB = isSongStyle ? sel.poolBForSongs : sel.poolB;
  const unrecA = isSongStyle && !sel.songsRecordedA;
  const unrecB = isSongStyle && !sel.songsRecordedB;

  if (badgeEl) {
    if (unrecA || unrecB) {
      badgeEl.textContent = `${unrecA ? sel.labelA : sel.labelB}: 未記録${spanSuffix}`;
    } else {
      badgeEl.textContent = `${sel.labelA} vs ${sel.labelB}${spanSuffix}`;
    }
  }

  const getPoolCatAvg = (pool, catKey) => {
    if (!pool.length) return 0;
    const sum = pool.reduce((acc, y) => acc + ((dist.countByYearCat[y] && dist.countByYearCat[y][catKey]) || 0), 0);
    return sum / pool.length;
  };
  const getPoolTotalSum = (pool) => {
    if (!pool.length) return 0;
    return dist.categories.reduce((acc, c) => acc + getPoolCatAvg(pool, c.key), 0);
  };

  const sumA = unrecA ? 0 : getPoolTotalSum([sel.yA]);
  const sumB = unrecB ? 0 : getPoolTotalSum(poolForStyleB);

  const valsA = dist.categories.map(c => {
    if (unrecA) return null;
    const raw = getPoolCatAvg([sel.yA], c.key);
    if (isPct) return sumA > 0 ? Math.round((raw / sumA) * 1000) / 10 : 0;
    return Math.round(raw * 10) / 10;
  });

  const valsB = dist.categories.map(c => {
    if (unrecB) return null;
    const raw = getPoolCatAvg(poolForStyleB, c.key);
    if (isPct) return sumB > 0 ? Math.round((raw / sumB) * 1000) / 10 : 0;
    return Math.round(raw * 10) / 10;
  });

  // カテゴリ数に応じて横棒グラフの高さを自動調整
  const pairWrap = document.getElementById('styleComparePairWrap');
  if (pairWrap) {
    const px = Math.max(210, dist.categories.length * 34 + 54);
    pairWrap.style.height = `${px}px`;
  }

  const dark = isDarkMode();
  createChart('styleComparePair', 'chartStyleComparePair', {
    type: 'bar',
    data: {
      labels: dist.categories.map(c => c.label),
      datasets: [
        {
          label: unrecA ? `${sel.labelA} (未記録)` : sel.labelA,
          data: valsA,
          backgroundColor: dark ? '#fb7185' : '#e11d48'
        },
        {
          label: unrecB ? `${sel.labelB} (未記録)` : sel.labelB,
          data: valsB,
          backgroundColor: dark ? '#38bdf8' : '#0284c7'
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', axis: 'y', intersect: false },
      onClick: (evt, elements) => {
        if (!elements || !elements.length) return;
        const catObj = dist.categories[elements[0].index];
        if (!catObj) return;
        const isA = elements[0].datasetIndex === 0;
        const yrs = isA ? [sel.yA] : poolForStyleB;
        const lbl = isA ? sel.labelA : sel.labelB;
        openArchiveStyleCategoryModal(catObj, yrs, lbl, capM);
      },
      scales: {
        x: {
          beginAtZero: true,
          max: isPct ? 100 : undefined,
          ticks: {
            font: { size: 10 },
            callback: v => isPct ? `${v}%` : v
          }
        },
        y: {
          grid: { display: false },
          ticks: { font: { size: 11, weight: '700' } }
        }
      },
      plugins: {
        legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11, weight: '700' } } },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const isA = ctx.datasetIndex === 0;
              if ((isA && unrecA) || (!isA && unrecB) || ctx.parsed.x === null) {
                return `${ctx.dataset.label}: 未記録`;
              }
              const cat = dist.categories[ctx.dataIndex];
              const rawCnt = isA ? getPoolCatAvg([sel.yA], cat.key) : getPoolCatAvg(poolForStyleB, cat.key);
              const rawStr = Number.isInteger(Math.round(rawCnt * 10) / 10) ? String(Math.round(rawCnt)) : rawCnt.toFixed(1);
              if (isPct) {
                return `${ctx.dataset.label}: ${ctx.parsed.x.toFixed(1)}%（${rawStr}${dist.unit}）`;
              }
              return `${ctx.dataset.label}: ${rawStr}${dist.unit}`;
            }
          }
        }
      }
    }
  });

  // 3段目右：年別スタイル推移（積み上げ棒グラフ）
  const xLabels = yearsAsc.map(y => (isSongStyle && !isSetlistRecordedYear(y)) ? `${y}年(未記録)` : `${y}年`);
  const trendDatasets = dist.categories.map(cat => ({
    label: cat.label,
    backgroundColor: cat.color,
    data: yearsAsc.map(y => {
      if (isSongStyle && !isSetlistRecordedYear(y)) return null;
      const raw = (dist.countByYearCat[y] && dist.countByYearCat[y][cat.key]) || 0;
      if (!isPct) return raw;
      const tot = dist.totalBaseByYear[y] || 0;
      return tot > 0 ? Math.round((raw / tot) * 1000) / 10 : 0;
    })
  }));

  createChart('styleYearlyTrend', 'chartStyleYearlyTrend', {
    type: 'bar',
    data: {
      labels: xLabels,
      datasets: trendDatasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      onClick: (evt, elements) => {
        if (!elements || !elements.length) return;
        const el = elements[0];
        const y = yearsAsc[el.index];
        const catObj = dist.categories[el.datasetIndex];
        if (y && catObj) {
          openArchiveStyleCategoryModal(catObj, [y], `${y}年`, capM);
        }
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10.5, weight: '700' } } },
        y: {
          stacked: true,
          beginAtZero: true,
          max: isPct ? 100 : undefined,
          ticks: {
            font: { size: 10 },
            callback: v => isPct ? `${v}%` : v
          }
        }
      },
      plugins: {
        legend: { position: 'top', labels: { boxWidth: 11, font: { size: 10.5, weight: '700' } } },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const y = yearsAsc[ctx.dataIndex];
              if (isSongStyle && !isSetlistRecordedYear(y)) {
                return `${ctx.dataset.label}: 未記録`;
              }
              const cat = dist.categories[ctx.datasetIndex];
              const raw = (dist.countByYearCat[y] && dist.countByYearCat[y][cat.key]) || 0;
              if (isPct) {
                return `${ctx.dataset.label}: ${(ctx.parsed.y || 0).toFixed(1)}%（${raw}${dist.unit}）`;
              }
              return `${ctx.dataset.label}: ${raw}${dist.unit}`;
            }
          }
        }
      }
    }
  });
}

// -------------------------------------------------------------------------
// 10. 3段目左：年度別サマリー表（2020年セトリは「未記録」表示・常時リンク合算）
// -------------------------------------------------------------------------
function renderArchiveYearlySummaryTable(yearsDesc, matrix, cutoffM = null) {
  const headingEl = document.getElementById('archiveYearlySummaryHeading');
  if (headingEl) {
    headingEl.textContent = cutoffM ? `年度別サマリー（${formatFairCompareSpanBadge(cutoffM)}）` : '年度別サマリー';
  }
  const wrap = document.getElementById('archiveYearlySummaryTableWrap');
  if (!wrap) return;
  const yearsAsc = yearsDesc.slice().sort((a, b) => a - b);
  const rawCountsByYear = {};
  yearsAsc.forEach(y => {
    rawCountsByYear[y] = { streams: 0, full: 0, short: 0, songs: 0, events: 0, hasSetlistRecord: isSetlistRecordedYear(y) };
  });
  (appData.streams || []).forEach(s => { if (s && rawCountsByYear[s.year]) rawCountsByYear[s.year].streams += 1; });
  (appData.fullVideos || []).forEach(v => { if (v && rawCountsByYear[v.year]) rawCountsByYear[v.year].full += 1; });
  (appData.shortVideos || []).forEach(v => { if (v && rawCountsByYear[v.year]) rawCountsByYear[v.year].short += 1; });
  (appData.setlist || []).forEach(r => { if (r && rawCountsByYear[r.year]) rawCountsByYear[r.year].songs += 1; });
  (appData.events || []).forEach(e => { if (e && rawCountsByYear[e.year]) rawCountsByYear[e.year].events += 1; });

  const rows = yearsAsc.map(y => {
    const m = matrix[y] || {};
    const raw = rawCountsByYear[y] || { streams: 0, full: 0, short: 0, songs: 0, events: 0, hasSetlistRecord: false };
    const streams = (m.streams || []).reduce((a, b) => a + b, 0);
    const hoursSec = (m.hoursSec || []).reduce((a, b) => a + b, 0);
    return {
      y,
      raw,
      hours: Math.round((hoursSec / 3600) * 10) / 10,
      avgSec: streams > 0 ? Math.round(hoursSec / streams) : 0,
      full: (m.full || []).reduce((a, b) => a + b, 0),
      short: (m.short || []).reduce((a, b) => a + b, 0),
      songs: raw.hasSetlistRecord ? (m.songs || []).reduce((a, b) => a + b, 0) : null,
      events: (m.summaryEvents || m.events || []).reduce((a, b) => a + b, 0)
    };
  });

  const maxMap = {};
  ['hours', 'avgSec', 'full', 'short', 'songs', 'events'].forEach(k => {
    maxMap[k] = Math.max(0, ...rows.map(r => (r[k] === null ? 0 : r[k])));
  });

  const cell = (val, maxVal, disp, hasRawData, emptyLabel = 'データなし') => {
    if (!hasRawData || val === null) {
      return `<span class="font-sans text-[10px] text-slate-400">${escapeHtml(emptyLabel)}</span>`;
    }
    if (val > 0 && val === maxVal) {
      return `<span class="inline-flex items-center gap-0.5 font-black text-purple-700"><span>👑</span><span>${escapeHtml(disp)}</span></span>`;
    }
    return `<span class="text-slate-700">${escapeHtml(disp)}</span>`;
  };

  const avgTip = 'リンク枠合算後の1枠平均配信時間';

  wrap.innerHTML = `<table class="w-full text-[11px] text-right border-collapse">
    <thead class="bg-purple-50 text-purple-950">
      <tr>
        <th class="py-1.5 px-2 text-left rounded-tl-lg whitespace-nowrap">年度</th>
        <th class="py-1.5 px-2 whitespace-nowrap">総配信時間</th>
        <th class="py-1.5 px-2 whitespace-nowrap" title="${escapeHtml(avgTip)}">1回平均</th>
        <th class="py-1.5 px-2 whitespace-nowrap">Full動画</th>
        <th class="py-1.5 px-2 whitespace-nowrap">Short動画</th>
        <th class="py-1.5 px-2 whitespace-nowrap">歌唱曲数</th>
        <th class="py-1.5 px-2 rounded-tr-lg whitespace-nowrap" title="特典会を除くイベント回数">イベント*</th>
      </tr>
    </thead>
    <tbody class="divide-y divide-slate-100 font-mono">
      ${rows.slice().reverse().map(r => `<tr class="hover:bg-purple-50/40">
        <td class="py-1.5 px-2 text-left font-black text-slate-800 whitespace-nowrap">${r.y}年</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.hours, maxMap.hours, `${r.hours.toFixed(1)}h`, r.raw.streams > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.avgSec, maxMap.avgSec, r.avgSec > 0 ? formatSecondsHMS(r.avgSec) : '0:00:00', r.raw.streams > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.full, maxMap.full, `${r.full}本`, r.raw.full > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.short, maxMap.short, `${r.short}本`, r.raw.short > 0)}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.songs, maxMap.songs, r.songs !== null ? `${r.songs}曲` : '', r.raw.hasSetlistRecord, '未記録')}</td>
        <td class="py-1.5 px-2 whitespace-nowrap">${cell(r.events, maxMap.events, `${r.events}回`, r.raw.events > 0)}</td>
      </tr>`).join('')}
    </tbody>
  </table>`;
}
