// =========================================================================
// 5. Excel / CSV / JSON 読み込み＆パース
// =========================================================================
function toggleImporter() {
  const panel = document.getElementById('importerPanel');
  if (!panel) return;
  const willOpen = panel.classList.contains('hidden');
  panel.classList.toggle('hidden');
  if (willOpen) {
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function setupDragAndDrop() {
  const dz = document.getElementById('dropZone');
  if (!dz) return;
  ['dragenter', 'dragover'].forEach(ev => {
    dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drop-active'); });
  });
  ['dragleave', 'drop'].forEach(ev => {
    dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drop-active'); });
  });
  dz.addEventListener('drop', e => {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      handleFilesSelected(e.dataTransfer.files);
    }
  });
}

function getCellDisplayText(ws, rIdx, cIdx, fallbackVal) {
  if (ws && typeof XLSX !== 'undefined') {
    const cellRef = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
    const cell = ws[cellRef];
    if (cell) {
      if (typeof cell.w === 'string' && cell.w.trim() !== '') {
        if (cell.t === 'n' && cell.z && /[ymd]/i.test(cell.z) && !/[hHsS]/.test(cell.z)) {
          const parsed = XLSX.SSF ? XLSX.SSF.parse_date_code(cell.v) : null;
          if (parsed) {
            const hasYear = /y/i.test(cell.z);
            if (!hasYear) return `${parsed.m}/${parsed.d}`;
            return `${parsed.y}/${String(parsed.m).padStart(2, '0')}/${String(parsed.d).padStart(2, '0')}`;
          }
        }
        return cell.w.trim();
      }
      if (cell.v != null) return String(cell.v).trim();
    }
  }
  return fallbackVal == null ? '' : String(fallbackVal).trim();
}

function parseFlexibleDate(val) {
  if (val == null || val === '') return null;
  if (val instanceof Date && !isNaN(val.getTime())) {
    const h = val.getHours(), mn = val.getMinutes();
    return { year: val.getFullYear(), month: val.getMonth() + 1, day: val.getDate(), hour: h, minute: mn, hasTime: (h !== 0 || mn !== 0) };
  }
  if (typeof val === 'number' && val > 20000 && val < 90000) {
    const hasFrac = Math.abs(val - Math.round(val)) > 1e-6;
    const d = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (!isNaN(d.getTime())) {
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), hasTime: hasFrac };
    }
  }
  const s = String(val).trim();
  let m = s.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s*(\d{1,2})\s*[:：時]\s*(\d{1,2}))?/);
  if (m) {
    return { year: +m[1], month: +m[2], day: +m[3], hour: m[4] != null ? +m[4] : 12, minute: m[5] != null ? +m[5] : 0, hasTime: m[4] != null };
  }
  m = s.match(/(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2}))?/);
  if (m) {
    return { year: +m[1], month: +m[2], day: +m[3], hour: m[4] != null ? +m[4] : 12, minute: m[5] != null ? +m[5] : 0, hasTime: m[4] != null };
  }
  const dt = new Date(s);
  if (!isNaN(dt.getTime()) && dt.getFullYear() >= 2000) {
    return { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate(), hour: dt.getHours(), minute: dt.getMinutes(), hasTime: /\d{1,2}:\d{2}/.test(s) };
  }
  return null;
}

function parseFlexibleDateRange(val) {
  if (val == null || val === '') return null;
  if (val instanceof Date || typeof val === 'number') {
    const single = parseFlexibleDate(val);
    return single ? { start: single, end: null } : null;
  }
  const s = String(val).trim();
  const arrowParts = s.split(/\s*(?:→|->|⇒)\s*/);
  if (arrowParts.length >= 2) {
    const st = parseFlexibleDate(arrowParts[0]);
    if (!st) return null;
    const ed = parseFlexibleDate(arrowParts[1]);
    if (ed) return { start: st, end: ed };
    const tmOnly = arrowParts[1].match(/^(\d{1,2})\s*[:：時]\s*(\d{1,2})/);
    if (tmOnly) {
      return {
        start: st,
        end: { year: st.year, month: st.month, day: st.day, hour: +tmOnly[1], minute: +tmOnly[2], hasTime: true }
      };
    }
    return { start: st, end: null };
  }
  const single = parseFlexibleDate(s);
  return single ? { start: single, end: null } : null;
}

function parseDurationSeconds(val) {
  if (val == null || val === '') return 0;
  if (typeof val === 'number') {
    if (val > 0 && val < 1) return Math.round(val * 86400);
    return Math.max(0, Math.round(val));
  }
  const s = String(val).trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  const hms = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (hms) {
    return (+hms[1]) * 3600 + (+hms[2]) * 60 + (hms[3] ? +hms[3] : 0);
  }
  return 0;
}

function normalizeThumbMatchTitle(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\s\u3000\r\n]+/g, '')
    .replace(/[!！?？「」『』【】()（）\[\]・.,、。~〜ー\-_…]+/g, '');
}

function inheritStreamThumbs(newList, prevList) {
  if (!Array.isArray(prevList) || !prevList.length) return 0;
  const byDtTitle = new Map();
  const byDt = new Map();
  const byDayTitle = new Map();

  prevList.forEach(s => {
    if (!s) return;
    const thumb = String(s.thumb || '').trim();
    const linkId = String(s.linkId || '').trim();
    const collab = String(s.collab || '').trim();
    if (!thumb && !linkId && !collab) return;
    const rec = { thumb, thumbPos: String(s.thumbPos || '').trim(), linkId, collab };
    const sk = String(s.sortKey || '');
    const nt = normalizeThumbMatchTitle(s.title);
    if (sk && nt) byDtTitle.set(`${sk}__${nt}`, rec);
    if (sk && !byDt.has(sk)) byDt.set(sk, rec);
    if (sk.length >= 8 && nt) byDayTitle.set(`${sk.slice(0, 8)}__${nt}`, rec);
  });

  if (!byDtTitle.size && !byDt.size && !byDayTitle.size) return 0;

  let inherited = 0;
  newList.forEach(s => {
    const sk = String(s.sortKey || '');
    const nt = normalizeThumbMatchTitle(s.title);
    const hit =
      (sk && nt && byDtTitle.get(`${sk}__${nt}`)) ||
      (sk && byDt.get(sk)) ||
      (sk.length >= 8 && nt && byDayTitle.get(`${sk.slice(0, 8)}__${nt}`)) ||
      null;
    if (hit) {
      if (!s.thumb && hit.thumb) {
        s.thumb = hit.thumb;
        if (hit.thumbPos) s.thumbPos = hit.thumbPos;
        inherited += 1;
      }
      if (!s.linkId && hit.linkId) s.linkId = hit.linkId;
      if (!s.collab && hit.collab) s.collab = hit.collab;
    }
  });
  return inherited;
}

function inheritVideoThumbUrls(newList, prevList) {
  if (!Array.isArray(prevList) || !prevList.length) return 0;
  const byUrl = new Map();
  const byDayTitle = new Map();

  prevList.forEach(v => {
    if (!v) return;
    const tUrl = String(v.thumbUrl || '').trim();
    const vTime = typeof extractVideoTimePart === 'function' ? extractVideoTimePart(v) : String(v.time || '').trim();
    const note = String(v.note || '').trim();
    const collab = String(v.collab || '').trim();
    if (!tUrl && !vTime && !note && !collab) return;
    const rec = { thumbUrl: tUrl, thumbPos: String(v.thumbPos || '').trim(), time: vTime, note, collab };
    const url = String(v.url || '').trim();
    const dayKey = String(v.sortKey || '').slice(0, 8);
    const nt = normalizeThumbMatchTitle(v.title);
    if (url) byUrl.set(url, rec);
    if (dayKey && nt) byDayTitle.set(`${dayKey}__${nt}`, rec);
  });

  if (!byUrl.size && !byDayTitle.size) return 0;

  let inherited = 0;
  newList.forEach(v => {
    const url = String(v.url || '').trim();
    const dayKey = String(v.sortKey || '').slice(0, 8);
    const nt = normalizeThumbMatchTitle(v.title);
    const hit =
      (url && byUrl.get(url)) ||
      (dayKey && nt && byDayTitle.get(`${dayKey}__${nt}`)) ||
      null;
    if (!hit) return;
    if (!v.thumbUrl && hit.thumbUrl) {
      v.thumbUrl = hit.thumbUrl;
      if (hit.thumbPos) v.thumbPos = hit.thumbPos;
      inherited += 1;
    }
    if (!v.time && hit.time) {
      v.time = hit.time;
      if (typeof syncVideoDateTimeFields === 'function') syncVideoDateTimeFields(v);
    }
    if (!v.note && hit.note) v.note = hit.note;
    if (!v.collab && hit.collab) v.collab = hit.collab;
  });
  return inherited;
}

function inheritEventThumbs(newList, prevList) {
  if (!Array.isArray(prevList) || !prevList.length) return 0;
  const byDateTitle = new Map();
  const byDate = new Map();

  prevList.forEach(e => {
    if (!e) return;
    const thumb = String(e.thumb || '').trim();
    const collab = String(e.collab || '').trim();
    const note = String(e.note || '').trim();
    if (!thumb && !collab && !note) return;
    const rec = { thumb, thumbPos: String(e.thumbPos || '').trim(), collab, note };
    const sk = String(e.sortKey || '');
    const nt = normalizeThumbMatchTitle(e.title);
    if (sk && nt) byDateTitle.set(`${sk}__${nt}`, rec);
    if (sk && !byDate.has(sk)) byDate.set(sk, rec);
  });

  if (!byDateTitle.size && !byDate.size) return 0;

  let inherited = 0;
  newList.forEach(e => {
    const sk = String(e.sortKey || '');
    const nt = normalizeThumbMatchTitle(e.title);
    const hit =
      (sk && nt && byDateTitle.get(`${sk}__${nt}`)) ||
      (sk && byDate.get(sk)) ||
      null;
    if (!hit) return;
    if (!e.thumb && hit.thumb) {
      e.thumb = hit.thumb;
      if (hit.thumbPos) e.thumbPos = hit.thumbPos;
      inherited += 1;
    }
    if (!e.collab && hit.collab) e.collab = hit.collab;
    if (!e.note && hit.note) e.note = hit.note;
  });
  return inherited;
}

async function handleFilesSelected(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;

  const debugLines = [];
  let anyLoaded = false;

  if (appData.isSample) {
    const hasJson = files.some(f => f.name.toLowerCase().endsWith('.json'));
    if (!hasJson) {
      appData.streams = [];
      appData.fullVideos = [];
      appData.shortVideos = [];
      appData.setlist = [];
      appData.events = [];
      appData.releases = [];
      appData.records = [];
      appData.youtubeVideos = [];
      appData.songMeta = {};
      appData.isSample = false;
    }
  }

  for (const file of files) {
    try {
      const fname = file.name.toLowerCase();
      if (fname.endsWith('.json')) {
        const text = await file.text();
        const parsed = JSON.parse(text);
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
          anyLoaded = true;
          debugLines.push(`✅ JSON復元: ${file.name}`);
        }
        continue;
      }

      let wb;
      if (fname.endsWith('.csv')) {
        const text = await file.text();
        wb = XLSX.read(text, { type: 'string', raw: true });
      } else {
        const buf = await file.arrayBuffer();
        wb = XLSX.read(buf, { type: 'array', cellDates: false });
      }
      const sheetName = wb.SheetNames[0];
      const ws = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
      if (rows.length < 2) continue;

      if (/stream/i.test(fname)) {
        const parsed = parseStreamingRows(rows, ws);
        const kept = inheritStreamThumbs(parsed, appData.streams);
        appData.streams = parsed;
        appData.loadedFlags.streaming = true;
        anyLoaded = true;
        debugLines.push(`✅ Streaming: ${parsed.length}件${kept ? `（サムネ引継: ${kept}件）` : ''} (${file.name})`);
      } else if (/short/i.test(fname)) {
        const parsed = parseShortRows(rows, ws);
        const kept = inheritVideoThumbUrls(parsed, appData.shortVideos);
        appData.shortVideos = parsed;
        appData.loadedFlags.short = true;
        anyLoaded = true;
        debugLines.push(`✅ Short: ${parsed.length}件${kept ? `（サムネURL引継: ${kept}件）` : ''} (${file.name})`);
      } else if (/set\s*list|setlist/i.test(fname)) {
        const parsed = parseSetlistRows(rows, ws);
        appData.setlist = parsed;
        appData.loadedFlags.setlist = true;
        anyLoaded = true;
        debugLines.push(`✅ Set list: ${parsed.length}曲 (${file.name})`);
      } else if (/record|milestone|history/i.test(fname)) {
        const parsed = parseRecordRows(rows, ws, false);
        const kept = inheritEventThumbs(parsed, appData.records);
        appData.records = parsed;
        appData.loadedFlags.record = true;
        anyLoaded = true;
        debugLines.push(`✅ Record: ${parsed.length}件${kept ? `（画像引継: ${kept}件）` : ''} (${file.name})`);
      } else if (/ivent|event/i.test(fname)) {
        const parsed = parseEventRows(rows, ws);
        const kept = inheritEventThumbs(parsed, appData.events);
        appData.events = parsed;
        appData.loadedFlags.event = true;
        const recFromSheet = parseRecordRows(rows, ws, true);
        if (recFromSheet.length > 0) {
          inheritEventThumbs(recFromSheet, appData.records);
          const mergedMap = new Map();
          (appData.records || []).forEach(r => {
            if (r) mergedMap.set(`${String(r.sortKey || '').slice(0, 8)}__${normalizeThumbMatchTitle(r.title)}`, r);
          });
          recFromSheet.forEach(r => {
            mergedMap.set(`${String(r.sortKey || '').slice(0, 8)}__${normalizeThumbMatchTitle(r.title)}`, r);
          });
          appData.records = Array.from(mergedMap.values());
          appData.loadedFlags.record = true;
        }
        anyLoaded = true;
        debugLines.push(`✅ Ivent: ${parsed.length}件${recFromSheet.length ? ` ＋ Record抽出: ${recFromSheet.length}件` : ''}${kept ? `（サムネ引継: ${kept}件）` : ''} (${file.name})`);
      } else if (/release|discography|album/i.test(fname)) {
        const parsed = parseReleaseRows(rows, ws);
        const kept = inheritEventThumbs(parsed, appData.releases);
        appData.releases = parsed;
        appData.loadedFlags.release = true;
        anyLoaded = true;
        debugLines.push(`✅ Release: ${parsed.length}作${kept ? `（ジャケット引継: ${kept}件）` : ''} (${file.name})`);
      } else if (/youtube|yt_channel|channel_video/i.test(fname)) {
        const parsed = parseYoutubeChannelRows(rows, ws);
        const kept = inheritVideoThumbUrls(parsed, appData.youtubeVideos);
        appData.youtubeVideos = parsed;
        appData.loadedFlags.youtube = true;
        anyLoaded = true;
        debugLines.push(`✅ Youtube: ${parsed.length}件${kept ? `（サムネ引継: ${kept}件）` : ''} (${file.name})`);
      } else if (/song|full/i.test(fname)) {
        const parsed = parseSongRows(rows, ws);
        const kept = inheritVideoThumbUrls(parsed, appData.fullVideos);
        appData.fullVideos = parsed;
        appData.loadedFlags.song = true;
        anyLoaded = true;
        debugLines.push(`✅ Song (Full): ${parsed.length}件${kept ? `（サムネURL引継: ${kept}件）` : ''} (${file.name})`);
      } else {
        debugLines.push(`⚠️ 種別不明のためスキップ: ${file.name}`);
      }
    } catch (err) {
      console.error('File parse error:', file.name, err);
      debugLines.push(`❌ 読込エラー: ${file.name}`);
    }
  }

  const logEl = document.getElementById('importDebugLog');
  if (logEl && debugLines.length) {
    logEl.innerHTML = debugLines.map(l => `<div>${escapeHtml(l)}</div>`).join('');
    logEl.classList.remove('hidden');
  }

  if (anyLoaded) {
    sanitizeLoadedDataCollections(appData);
    appData.isSample = false;
    selectedSetlistTypes.clear();
    const hasNonJsonImport = Array.from(files || []).some(f => f && !String(f.name || '').toLowerCase().endsWith('.json'));
    saveStateToLocal(hasNonJsonImport || isLocalEnvironment());
    if (hasNonJsonImport && typeof window.markPendingChanges === 'function') {
      window.markPendingChanges(1);
    }
    refreshYearSelectors();
    updateLoadedStatusUI();
    renderAll();
    showToast('📁 データを読み込みました！');
  }
  document.getElementById('fileInput').value = '';
}

function parseStreamingRows(rows, ws) {
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || (!r[0] && !r[1])) continue;
    const dt = parseFlexibleDate(r[1]);
    if (!dt) continue;
    const title = getCellDisplayText(ws, i, 0, r[0]) || '(無題)';
    const errFlag = String(r[2] || '').trim();
    const isError = errFlag !== '' && !/^(0|false|no|なし|-)$/i.test(errFlag);
    const seconds = parseDurationSeconds(r[7]);
    const tags = splitMultiValues(r[8]);
    const mm = String(dt.month).padStart(2, '0');
    const dd = String(dt.day).padStart(2, '0');
    const hh = String(dt.hour).padStart(2, '0');
    const mn = String(dt.minute).padStart(2, '0');
    list.push({
      _uid: makeUid('st'),
      year: dt.year, month: dt.month, day: dt.day, hour: dt.hour,
      dow: new Date(dt.year, dt.month - 1, dt.day).getDay(),
      dateStr: `${dt.year}/${mm}/${dd} ${hh}:${mn}`,
      sortKey: `${dt.year}${mm}${dd}${hh}${mn}`,
      title,
      tags: tags.length ? tags : ['雑談'],
      seconds,
      hours: Math.round((seconds / 3600) * 1000) / 1000,
      isError
    });
  }
  return list;
}

function parseSongRows(rows, ws) {
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || !r[0]) continue;
    const title = getCellDisplayText(ws, i, 0, r[0]);
    const type = String(r[21] || 'Solo').trim() || 'Solo';
    if (/xfd|announce/i.test(`${title} ${type}`)) continue;
    const dt = parseFlexibleDate(r[16]);
    if (!dt) continue;
    const composer = String(r[9] || '').trim();
    const isNoComposer = composer === '' || composer === '-' || composer === '－';
    const mm = String(dt.month).padStart(2, '0');
    const dd = String(dt.day).padStart(2, '0');
    const tStr = dt.hasTime ? `${String(dt.hour).padStart(2, '0')}:${String(dt.minute).padStart(2, '0')}` : '';
    list.push({
      _uid: makeUid('fv'),
      year: dt.year, month: dt.month, day: dt.day,
      ...(tStr ? { time: tStr } : {}),
      dateStr: tStr ? `${dt.year}/${mm}/${dd} ${tStr}` : `${dt.year}/${mm}/${dd}`,
      sortKey: tStr ? `${dt.year}${mm}${dd}${tStr.replace(':', '')}` : `${dt.year}${mm}${dd}`,
      title,
      url: String(r[5] || '').trim(),
      illustrator: String(r[6] || '').trim(),
      mix: String(r[7] || '').trim(),
      movie: String(r[8] || '').trim(),
      composer,
      vocal: String(r[10] || '雪見').trim(),
      platform: String(r[14] || 'YouTube').trim(),
      type,
      isExcluded: isNoComposer
    });
  }
  return list;
}

function parseShortRows(rows, ws) {
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || !r[0]) continue;
    const title = getCellDisplayText(ws, i, 0, r[0]);
    if (/xfd|announce/i.test(title)) continue;
    const dt = parseFlexibleDate(r[7]);
    if (!dt) continue;
    const platform = String(r[5] || '').trim();
    const plats = splitMultiValues(platform).map(p => p.toLowerCase());
    const isXOnly = plats.length > 0 && plats.every(p => p === 'x' || p === 'twitter' || p === 'x(twitter)');
    const hasFullRel = String(r[10] || '').trim() !== '';
    const mm = String(dt.month).padStart(2, '0');
    const dd = String(dt.day).padStart(2, '0');
    const tStr = dt.hasTime ? `${String(dt.hour).padStart(2, '0')}:${String(dt.minute).padStart(2, '0')}` : '';
    list.push({
      _uid: makeUid('sv'),
      year: dt.year, month: dt.month, day: dt.day,
      ...(tStr ? { time: tStr } : {}),
      dateStr: tStr ? `${dt.year}/${mm}/${dd} ${tStr}` : `${dt.year}/${mm}/${dd}`,
      sortKey: tStr ? `${dt.year}${mm}${dd}${tStr.replace(':', '')}` : `${dt.year}${mm}${dd}`,
      title,
      url: String(r[2] || '').trim(),
      composer: String(r[3] || '').trim(),
      platform: platform || 'YouTube',
      category: hasFullRel ? 'Full関連' : 'Shortのみ',
      isExcluded: isXOnly
    });
  }
  return list;
}

function parseSetlistRows(rows, ws) {
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || (!r[0] && !r[3])) continue;
    const dt = parseFlexibleDate(r[1]);
    if (!dt) continue;
    const streamTitle = getCellDisplayText(ws, i, 0, r[0]) || '(無題)';
    const type = normalizeSetlistType(r[2] || '歌枠');
    const rawSongs = getCellDisplayText(ws, i, 3, r[3]);
    if (!rawSongs) continue;
    const songs = rawSongs.split(/[\r\n,]+/).map(s => s.trim()).filter(Boolean);
    const mm = String(dt.month).padStart(2, '0');
    const dd = String(dt.day).padStart(2, '0');
    songs.forEach(songTitle => {
      list.push({
        _uid: makeUid('sl'),
        year: dt.year, month: dt.month, day: dt.day,
        dateStr: `${dt.year}/${mm}/${dd}`,
        sortKey: `${dt.year}${mm}${dd}`,
        streamTitle,
        type,
        title: songTitle,
        url: ''
      });
    });
  }
  return list;
}

function hasRecordMultiSelectToken(rawTypeStr) {
  return splitMultiValues(rawTypeStr || '').some(t => /^record$/i.test(String(t || '').trim()));
}

function parseEventRows(rows, ws) {
  const list = [];
  const hdr = (rows[0] || []).map(x => String(x || '').trim().toLowerCase());
  const isNotionDateCol1 = hdr[1] === 'date' || (!hdr[3] && rows[1] && parseFlexibleDate(rows[1][1]) && !parseFlexibleDate(rows[1][3]));
  const collabCol = hdr.findIndex(h => /^(collab|collaborator|コラボ|共演|出演)$/.test(h));
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || !r[0]) continue;
    const title = getCellDisplayText(ws, i, 0, r[0]);
    const rawType = isNotionDateCol1 ? String(r[2] || 'その他').trim() : String(r[1] || 'その他').trim();
    if (/^(record|release)$/i.test(rawType) || hasRecordMultiSelectToken(rawType)) continue;
    const rawDateCell = isNotionDateCol1 ? (getCellDisplayText(ws, i, 1, r[1]) || r[1]) : r[3];
    const dt = parseFlexibleDate(rawDateCell);
    if (!dt) continue;
    const mm = String(dt.month).padStart(2, '0');
    const dd = String(dt.day).padStart(2, '0');
    const evObj = {
      _uid: makeUid('ev'),
      year: dt.year, month: dt.month, day: dt.day,
      dateStr: `${dt.year}/${mm}/${dd}`,
      sortKey: `${dt.year}${mm}${dd}`,
      title,
      type: rawType || 'その他',
      channel: classifyEventChannel(title, rawType || 'その他')
    };
    if (collabCol >= 0) {
      const colVal = cleanSingleLineField(getCellDisplayText(ws, i, collabCol, r[collabCol]));
      if (colVal && !/^(-|－)$/.test(colVal)) evObj.collab = colVal;
    }
    list.push(evObj);
  }
  return list;
}

function parseRecordRows(rows, ws, onlyRecordTagged = false) {
  const list = [];
  const hdr = (rows[0] || []).map(x => String(x || '').trim().toLowerCase());
  let dateCol = hdr.findIndex(h => /^(date|日付|日時|開始日)$/.test(h));
  let typeCol = hdr.findIndex(h => /^(multi-select|tags?|type|種別|分類|カテゴリ)$/.test(h));
  let noteCol = hdr.findIndex(h => /^(note|memo|メモ|備考|time)$/.test(h));
  let urlCol = hdr.findIndex(h => /^(url|link|リンク)$/.test(h));

  if (dateCol < 0) {
    // 列ヘッダーがない/異なる場合はデータ行から日付列を自動推定（Notion: col1=Date, col2=Multi-select / Ivent型: col1=Type, col3=Date）
    for (let probe = 1; probe < Math.min(rows.length, 10); probe++) {
      const pr = rows[probe];
      if (!pr) continue;
      if (parseFlexibleDate(getCellDisplayText(ws, probe, 1, pr[1]) || pr[1])) {
        dateCol = 1;
        if (typeCol < 0) typeCol = 2;
        if (noteCol < 0) noteCol = 3;
        break;
      }
      if (parseFlexibleDate(getCellDisplayText(ws, probe, 3, pr[3]) || pr[3])) {
        dateCol = 3;
        if (typeCol < 0) typeCol = 1;
        if (noteCol < 0) noteCol = 4;
        break;
      }
      if (parseFlexibleDate(getCellDisplayText(ws, probe, 2, pr[2]) || pr[2])) {
        dateCol = 2;
        if (typeCol < 0) typeCol = 1;
        if (noteCol < 0) noteCol = 3;
        break;
      }
    }
  }
  if (dateCol < 0) dateCol = 1;
  if (typeCol < 0) typeCol = dateCol === 1 ? 2 : 1;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || (!r[0] && !r[dateCol])) continue;
    const title = cleanSingleLineField(getCellDisplayText(ws, i, 0, r[0]));
    if (!title) continue;
    const rawTypeCell = typeCol >= 0 ? String(getCellDisplayText(ws, i, typeCol, r[typeCol]) || '').trim() : '';
    const tokens = splitMultiValues(rawTypeCell);
    const isRecTagged = hasRecordMultiSelectToken(rawTypeCell);
    if (onlyRecordTagged && !isRecTagged) continue;
    if (!onlyRecordTagged && /^(release)$/i.test(rawTypeCell)) continue;

    const rawDateText = getCellDisplayText(ws, i, dateCol, r[dateCol]) || r[dateCol];
    const range = parseFlexibleDateRange(rawDateText);
    if (!range || !range.start) continue;

    const dt = range.start;
    const mm = String(dt.month).padStart(2, '0');
    const dd = String(dt.day).padStart(2, '0');
    const tStr = dt.hasTime ? `${String(dt.hour).padStart(2, '0')}:${String(dt.minute).padStart(2, '0')}` : '';

    const nonRecTokens = tokens.filter(t => !/^record$/i.test(t));
    const extraTagMemo = nonRecTokens.join(', ');

    const rec = {
      _uid: makeUid('rec'),
      year: dt.year,
      month: dt.month,
      day: dt.day,
      ...(tStr ? { time: tStr } : {}),
      dateStr: tStr ? `${dt.year}/${mm}/${dd} ${tStr}` : `${dt.year}/${mm}/${dd}`,
      sortKey: tStr ? `${dt.year}${mm}${dd}${tStr.replace(':', '')}` : `${dt.year}${mm}${dd}`,
      title,
      type: 'Record',
      isExcluded: false
    };

    if (range.end) {
      const ed = range.end;
      const emm = String(ed.month).padStart(2, '0');
      const edd = String(ed.day).padStart(2, '0');
      const etStr = ed.hasTime ? `${String(ed.hour).padStart(2, '0')}:${String(ed.minute).padStart(2, '0')}` : '';
      const sameDay = ed.year === dt.year && ed.month === dt.month && ed.day === dt.day;
      if (!sameDay) {
        rec.endYear = ed.year;
        rec.endMonth = ed.month;
        rec.endDay = ed.day;
        rec.endDateStr = `${ed.year}/${emm}/${edd}`;
      }
      if (etStr) rec.endTime = etStr;
    }

    const colNoteVal = (noteCol >= 0 && noteCol !== dateCol && noteCol !== typeCol)
      ? cleanSingleLineField(getCellDisplayText(ws, i, noteCol, r[noteCol]))
      : '';
    const mergedMemo = [extraTagMemo, colNoteVal].filter(Boolean).join(' · ');
    if (mergedMemo) rec.note = mergedMemo;
    if (urlCol >= 0) {
      const uVal = String(getCellDisplayText(ws, i, urlCol, r[urlCol]) || '').trim();
      if (uVal) rec.url = uVal;
    }
    list.push(rec);
  }
  return list;
}

function parseReleaseRows(rows, ws) {
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || (!r[0] && !r[1])) continue;
    const title = getCellDisplayText(ws, i, 0, r[0]);
    if (!title) continue;
    const dt = parseFlexibleDate(r[2]) || parseFlexibleDate(r[3]) || parseFlexibleDate(r[1]);
    if (!dt) continue;
    const typeRaw = (!parseFlexibleDate(r[1]) && String(r[1] || '').trim()) ? String(r[1]).trim() : 'Album';
    const rawTracks = getCellDisplayText(ws, i, 3, r[3]);
    const tracks = (!parseFlexibleDate(r[3]) && rawTracks)
      ? rawTracks.split(/[\r\n,]+/).map(s => s.trim()).filter(Boolean).map((t, idx) => ({ order: idx + 1, title: t }))
      : [];
    const mm = String(dt.month).padStart(2, '0');
    const dd = String(dt.day).padStart(2, '0');
    list.push({
      _uid: makeUid('rel'),
      year: dt.year, month: dt.month, day: dt.day,
      dateStr: `${dt.year}/${mm}/${dd}`,
      sortKey: `${dt.year}${mm}${dd}`,
      title,
      type: typeRaw || 'Album',
      collab: String(r[4] || '').trim(),
      illustrator: String(r[5] || '').trim(),
      url: String(r[6] || '').trim(),
      note: String(r[7] || '').trim(),
      isExcluded: false,
      tracks
    });
  }
  return list;
}

function parseYoutubeChannelRows(rows, ws) {
  const list = [];
  const hdr = (rows[0] || []).map(x => String(x || '').trim().toLowerCase());
  const colTitle = Math.max(0, hdr.findIndex(h => /title|タイトル|動画名|name/.test(h)));
  const colDate = hdr.findIndex(h => /date|日付|投稿日|公開日/.test(h));
  const colCh = hdr.findIndex(h => /channel|チャンネル/.test(h));
  const colKind = hdr.findIndex(h => /kind|type|category|区分|種別|分類/.test(h));
  const colUrl = hdr.findIndex(h => /url|link|リンク/.test(h));
  const colCollab = hdr.findIndex(h => /collab|コラボ|共演/.test(h));
  const colNote = hdr.findIndex(h => /note|memo|メモ|備考/.test(h));
  const colExcl = hdr.findIndex(h => /excl|除外/.test(h));

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r) continue;
    const title = cleanSingleLineField(getCellDisplayText(ws, i, colTitle, r[colTitle]));
    if (!title) continue;
    const dIdx = colDate >= 0 ? colDate : 1;
    const dt = parseFlexibleDate(getCellDisplayText(ws, i, dIdx, r[dIdx]) || r[dIdx]);
    if (!dt) continue;
    const mm = String(dt.month).padStart(2, '0');
    const dd = String(dt.day).padStart(2, '0');
    const tStr = dt.hasTime ? `${String(dt.hour).padStart(2, '0')}:${String(dt.minute).padStart(2, '0')}` : '';
    const urlVal = colUrl >= 0 ? String(getCellDisplayText(ws, i, colUrl, r[colUrl]) || '').trim() : '';
    const chVal = colCh >= 0 ? normalizeYoutubeChannelName(getCellDisplayText(ws, i, colCh, r[colCh])) : '雪見サブ';
    const rawKindCell = colKind >= 0 ? getCellDisplayText(ws, i, colKind, r[colKind]) : '';
    const catVal = normalizeYoutubeMajorCategory(rawKindCell);
    const kindVal = normalizeYoutubeVideoKind(rawKindCell, urlVal, title, catVal);
    const exclRaw = colExcl >= 0 ? String(r[colExcl] || '').trim().toLowerCase() : '';
    const rec = {
      _uid: makeUid('yt'),
      year: dt.year,
      month: dt.month,
      day: dt.day,
      ...(tStr ? { time: tStr } : {}),
      dateStr: tStr ? `${dt.year}/${mm}/${dd} ${tStr}` : `${dt.year}/${mm}/${dd}`,
      sortKey: tStr ? `${dt.year}${mm}${dd}${tStr.replace(':', '')}` : `${dt.year}${mm}${dd}`,
      title,
      channel: chVal,
      kind: kindVal,
      ...(catVal ? { category: catVal } : {}),
      url: urlVal,
      isExcluded: /^(1|true|yes|除外|✓|✔)$/i.test(exclRaw)
    };
    if (colCollab >= 0) {
      const cVal = cleanSingleLineField(getCellDisplayText(ws, i, colCollab, r[colCollab]));
      if (cVal && !/^(-|－)$/.test(cVal)) rec.collab = cVal;
    }
    if (colNote >= 0) {
      const nVal = cleanSingleLineField(getCellDisplayText(ws, i, colNote, r[colNote]));
      if (nVal) rec.note = nVal;
    }
    list.push(rec);
  }
  return list;
}

function updateLoadedStatusUI() {
  const statusEl = document.getElementById('loadedFilesStatus');
  if (statusEl) {
    const items = [
      ['Streaming', appData.loadedFlags.streaming, appData.streams.length],
      ['Song', appData.loadedFlags.song, appData.fullVideos.length],
      ['Short', appData.loadedFlags.short, appData.shortVideos.length],
      ['Setlist', appData.loadedFlags.setlist, appData.setlist.length],
      ['Event', appData.loadedFlags.event, appData.events.length],
      ['Release', !!(appData.loadedFlags.release || (appData.releases && appData.releases.length && !appData.isSample)), (appData.releases || []).length],
      ['Record', !!(appData.loadedFlags.record || (appData.records && appData.records.length && !appData.isSample)), (appData.records || []).length],
      ['Youtube', !!(appData.loadedFlags.youtube || (appData.youtubeVideos && appData.youtubeVideos.length && !appData.isSample)), (appData.youtubeVideos || []).length]
    ];
    statusEl.innerHTML = items.map(([name, ok, cnt]) => {
      const cls = ok ? 'loaded-chip-ok font-bold' : 'loaded-chip-idle font-semibold';
      const dotCls = ok ? 'bg-emerald-500' : 'bg-slate-400';
      return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] text-[11px] ${cls}"><span class="w-1.5 h-1.5 rounded-full ${dotCls} shrink-0"></span><span>${name}</span><span class="font-mono opacity-90">${ok ? `読込済 (${cnt})` : '未読込'}</span></span>`;
    }).join('');
  }
  if (typeof updateEmbeddedThumbCountBadge === 'function') {
    updateEmbeddedThumbCountBadge();
  }
}
