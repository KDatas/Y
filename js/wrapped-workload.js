const WORKLOAD_STORAGE_KEY = 'yukimi_workload_sim_params_v2';
const WORKLOAD_CUSTOM_COLORS = { activity: { light: '#0891b2', dark: '#22d3ee' }, private: { light: '#0d9488', dark: '#2dd4bf' } };
const WORKLOAD_GROUP_META = {
  stream:     { key: 'stream',     label: '配信',           shortTag: '配信',           light: '#8b5cf6', dark: '#a855f7' },
  production: { key: 'production', label: '楽曲・動画制作', shortTag: '楽曲・動画',     light: '#3b82f6', dark: '#60a5fa' },
  event:      { key: 'event',      label: 'Live・イベント', shortTag: 'Live・イベント', light: '#f43f5e', dark: '#fb7185' },
  other_act:  { key: 'other_act',  label: 'レッスン・他',   shortTag: 'レッスン・他',   light: '#10b981', dark: '#34d399' }
};
const WORKLOAD_DEFAULT_PARAMS = {
  sleepPerDay: 10, origPerSong: 120, coverPerSong: 20, shortPerVideo: 5,
  livePerEvent: 120, liveGuestPerEvent: 30, relEventPerEvent: 24, tokutenPerEvent: 16,
  lessonPerMonth: 2, lessonPerSession: 5, dayBasis: 'full_year',
  customSlots: [{ name: '', unit: 'week', count: '', hours: '', category: 'private' }, { name: '', unit: 'day', count: '', hours: '', category: 'private' }]
};
let workloadSimParams = loadWorkloadSimParams(), workloadHighlightUnit = 'daily', workloadSimCollapsed = false, workloadShowSongDetail = false;
function cloneDefaultCustomSlots() { return [{ name: '', unit: 'week', count: '', hours: '', category: 'private' }, { name: '', unit: 'day', count: '', hours: '', category: 'private' }]; }
function sanitizePositiveInputStr(val, maxVal = 9999) { if (val === '' || val === null || val === undefined) return ''; const n = Number(val); return (!Number.isFinite(n) || n < 0) ? '' : String(Math.min(maxVal, n)); }
function sanitizeCustomSlots(rawList) {
  const def = cloneDefaultCustomSlots(); if (!Array.isArray(rawList)) return def;
  return [0, 1].map(idx => {
    const it = rawList[idx]; if (!it || typeof it !== 'object') return def[idx];
    return { name: String(it.name || '').replace(/[\r\n]+/g, ' ').slice(0, 24), category: it.category === 'activity' ? 'activity' : 'private', unit: (it.unit === 'month' || it.unit === 'week' || it.unit === 'day') ? it.unit : def[idx].unit, count: sanitizePositiveInputStr(it.count, 999), hours: sanitizePositiveInputStr(it.hours, 999) };
  });
}
function loadWorkloadSimParams() {
  const base = { ...WORKLOAD_DEFAULT_PARAMS, customSlots: cloneDefaultCustomSlots() };
  try { const parsed = JSON.parse(localStorage.getItem(WORKLOAD_STORAGE_KEY) || 'null'); if (!parsed || typeof parsed !== 'object') return base; Object.keys(WORKLOAD_DEFAULT_PARAMS).forEach(k => { if (k === 'dayBasis') { if (parsed.dayBasis === 'elapsed' || parsed.dayBasis === 'full_year') base.dayBasis = parsed.dayBasis; } else if (k === 'customSlots') base.customSlots = sanitizeCustomSlots(parsed.customSlots); else if (parsed[k] !== undefined && parsed[k] !== null && parsed[k] !== '') { const n = Number(parsed[k]); if (Number.isFinite(n) && n >= 0 && n <= 9999) base[k] = n; } }); } catch (e) {}
  return base;
}
function saveWorkloadSimParams() { try { localStorage.setItem(WORKLOAD_STORAGE_KEY, JSON.stringify(workloadSimParams)); } catch (e) {} }
function syncWorkloadHighlightUnitButtons() { const bD = document.getElementById('wrWlUnitBtn-daily'), bA = document.getElementById('wrWlUnitBtn-annual'); if (bD) bD.className = workloadHighlightUnit === 'daily' ? 'seg-btn-on' : 'seg-btn-off'; if (bA) bA.className = workloadHighlightUnit === 'annual' ? 'seg-btn-on' : 'seg-btn-off'; }
function setWorkloadHighlightUnit(unit) { workloadHighlightUnit = unit === 'annual' ? 'annual' : 'daily'; syncWorkloadHighlightUnitButtons(); renderWrappedCanvas(); }
document.addEventListener('click', ev => { if (!workloadShowSongDetail) return; const w = document.getElementById('wlSongDetailPopoverWrap'); if (w && !w.contains(ev.target)) { workloadShowSongDetail = false; const p = document.getElementById('wlSongDetailPopover'); if (p) p.classList.add('hidden'); } });
function isLeapYearNum(y) { return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0); }
function hasYukimiComposerName(raw) { return splitPersonNames(raw || '').some(c => /^(雪見|yukimi|ゆきみ)$/i.test(cleanSingleLineField(c))); }
function computeWorkloadPeriodBasis(yearVal, endMonthVal, dayBasis) {
  const isAll = yearVal === 'all', parsedYears = (!isAll && typeof parseYearSpecList === 'function') ? parseYearSpecList(yearVal) : (!isAll && Number(yearVal) ? [Number(yearVal)] : []), isMulti = !isAll && parsedYears.length > 1, endM = (isAll || isMulti) ? 12 : Math.max(1, Math.min(12, Number(endMonthVal) || 12));
  if (!isAll && dayBasis === 'full_year') {
    if (parsedYears.length === 1) { const y = parsedYears[0]; return { isAll, isMulti, parsedYears, endM, spanDays: Math.max(1, Math.floor((Date.UTC(y, endM, 0) - Date.UTC(y, 0, 1)) / 86400000) + 1), monthsCount: endM, spanLabel: endM === 12 ? `${y}年` : `${y}年 1〜${endM}月`, canSwitchBasis: true }; }
    if (isMulti) return { isAll, isMulti, parsedYears, endM: 12, spanDays: parsedYears.reduce((a, y) => a + (isLeapYearNum(y) ? 366 : 365), 0), monthsCount: parsedYears.length * 12, spanLabel: typeof formatYearSpecLabel === 'function' ? formatYearSpecLabel(parsedYears, false) : `${parsedYears.join('・')}年`, canSwitchBasis: true };
  }
  const u = computeUnifiedPeriodSpan(yearVal, endM);
  return { isAll, isMulti, parsedYears, endM, spanDays: Math.max(1, u.spanDays), monthsCount: Math.max(0.1, u.activeMonthsDiv), spanLabel: u.spanLabel, canSwitchBasis: !isAll };
}
function buildGuestLiveDateSet() {
  const byDate = {};
  (appData.setlist || []).forEach(r => { if (!r || isSetlistRowExcluded(r) || !r.dateStr) return; const tp = normalizeSetlistType(r.type || ''); if (!/live|ライブ/i.test(tp)) return; const d = String(r.dateStr).split(' ')[0]; if (!byDate[d]) byDate[d] = { total: 0, guest: 0 }; byDate[d].total += 1; if (/guest|ゲスト/i.test(tp)) byDate[d].guest += 1; });
  const set = new Set(); Object.entries(byDate).forEach(([d, info]) => { if (info.total > 0 && info.guest === info.total) set.add(d); }); return set;
}
function classifyWorkloadEventBucket(ev, guestDates) {
  if (!ev) return 'live';
  const tp = String(ev.type || '').trim(), title = String(ev.title || '').trim(), note = String(ev.note || '').trim(), comb = `${tp} ${title}`;
  if (isTokutenkaiEvent(ev) || /特典会|チェキ会|サイン会|お話会|トーク会/i.test(tp)) return 'tokuten';
  if (/リリイベ|リリースイベント|リリース記念/i.test(comb)) return 'relevent';
  const d = String(ev.dateStr || '').split(' ')[0];
  if (/guest|ゲスト/i.test(`${comb} ${note}`) || (!/ワンマン|solo|ソロ|ファンミ/i.test(comb) && d && guestDates.has(d))) return 'live_guest';
  return 'live';
}
function collectUnifiedOriginalAndCoverSongs(releasesInPeriod, fullsInPeriod, isAll, parsedYears) {
  const minY = (!isAll && parsedYears.length) ? Math.min(...parsedYears) : 0, allFullKeySet = new Set(), allOrigKeySet = new Set();
  (appData.fullVideos || []).forEach(v => { if (!v || isFullVideoExcluded(v)) return; const k = normalizeSongCrossKey(v.title); if (!k) return; allFullKeySet.add(k); if (/original|オリジナル/i.test(String(v.type || '')) || hasYukimiComposerName(v.composer)) allOrigKeySet.add(k); });
  const priorRelKeySet = new Set();
  (appData.releases || []).forEach(rel => { if (!rel || rel.isExcluded) return; const isPrior = !isAll && minY > 0 && Number(rel.year) < minY; (typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : []).forEach(tr => { const k = normalizeSongCrossKey(tr && tr.title); if (!k) return; if (hasYukimiComposerName(tr.composer)) allOrigKeySet.add(k); if (isPrior) priorRelKeySet.add(k); }); });
  const relMap = new Map();
  (releasesInPeriod || []).slice().sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || ''))).forEach(rel => {
    if (!rel || rel.isExcluded) return; const rt = cleanSingleLineField(rel.title || '(無題)');
    (typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : []).forEach(tr => {
      const tt = cleanSingleLineField(tr && tr.title); const k = normalizeSongCrossKey(tt); if (!k) return;
      if (!relMap.has(k)) relMap.set(k, { key: k, title: tt, isOriginal: allOrigKeySet.has(k) || hasYukimiComposerName(tr.composer), composers: new Set(), releaseTitles: new Set() });
      const e = relMap.get(k); if (rt) e.releaseTitles.add(rt); splitPersonNames(tr.composer || '').forEach(c => { const cn = cleanSingleLineField(c); if (cn && !/^(-|－)$/.test(cn)) e.composers.add(cn); });
    });
  });
  const origFull = [], coverFull = [], pFullKeys = new Set();
  (fullsInPeriod || []).forEach(v => { const ct = cleanSingleLineField(v.title || '(無題)'); const k = normalizeSongCrossKey(ct); if (k) pFullKeys.add(k); const isO = /original|オリジナル/i.test(String(v.type || '')) || hasYukimiComposerName(v.composer) || (k && allOrigKeySet.has(k)); const rec = { title: ct, sourceLabel: (k && relMap.has(k)) ? 'Full＋Release統合' : 'Full動画', detailTip: `${v.dateStr || ''} Full (${v.type || 'Solo'})` }; if (isO) origFull.push(rec); else coverFull.push(rec); });
  const origRel = [], coverRel = [], excl = [];
  relMap.forEach(e => {
    if (allFullKeySet.has(e.key) || priorRelKeySet.has(e.key)) { excl.push({ title: e.title, reason: pFullKeys.has(e.key) ? 'Full統合済' : (allFullKeySet.has(e.key) ? 'Full済除外' : '過去済除外'), detailTip: Array.from(e.releaseTitles).join(' / ') }); return; }
    const rec = { title: e.title, sourceLabel: 'リリース新録', detailTip: Array.from(e.releaseTitles).join(' / ') };
    if (e.isOriginal) origRel.push(rec); else coverRel.push(rec);
  });
  return { origList: [...origFull, ...origRel], origFullCount: origFull.length, origRelOnlyCount: origRel.length, coverList: [...coverFull, ...coverRel], coverFullCount: coverFull.length, coverRelOnlyCount: coverRel.length, mergedOrPriorExcluded: excl };
}
function formatDailyMinutesJa(hVal, spanDays, showZeroHour = false) { const mTot = Math.max(0, Math.round(((Number(hVal) || 0) / Math.max(1, spanDays)) * 60)); const h = Math.floor(mTot / 60), m = mTot % 60; return (h === 0 && !showZeroHour) ? `${m}分` : `${h}時間${String(m).padStart(2, '0')}分`; }
function formatWorkloadHoursVal(h) { const n = Math.max(0, Number(h) || 0); return Math.abs(n - Math.round(n)) < 0.05 ? Math.round(n).toLocaleString() : n.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
function formatParamNum(n) { const v = Number(n) || 0; return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100); }
function computeSingleCustomSlotHours(slot, spanDays, monthsCount) {
  if (!slot || slot.count === '' || slot.hours === '') return 0;
  const c = parseFloat(slot.count), h = parseFloat(slot.hours);
  if (!Number.isFinite(c) || c <= 0 || !Number.isFinite(h) || h <= 0) return 0;
  const per = c * h;
  return slot.unit === 'day' ? per * spanDays : (slot.unit === 'week' ? per * (spanDays / 7) : per * monthsCount);
}

function collectWrappedWorkloadData(yearVal, endMonthVal) {
  const p = workloadSimParams; p.customSlots = sanitizeCustomSlots(p.customSlots);
  const basis = computeWorkloadPeriodBasis(yearVal, endMonthVal, p.dayBasis);
  const { isAll, isMulti, parsedYears, endM, spanDays, monthsCount, spanLabel, canSwitchBasis } = basis;
  const ySet = new Set(parsedYears), filterFn = arr => (arr || []).filter(x => x && (isAll || (ySet.has(x.year) && x.month >= 1 && x.month <= endM)));
  const streamsAll = filterFn(appData.streams), validStreams = streamsAll.filter(s => !s.isError), streamHours = streamsAll.reduce((a, s) => a + getStreamSeconds(s), 0) / 3600;
  const fullsInPeriod = filterFn(appData.fullVideos).filter(v => !isFullVideoExcluded(v)), shorts = filterFn(appData.shortVideos).filter(v => !v.isExcluded);
  const gDates = buildGuestLiveDateSet(), liveEv = [], guestEv = [], relEv = [], tokEv = [];
  filterFn(appData.events).filter(e => !e.isExcluded).forEach(ev => { const b = classifyWorkloadEventBucket(ev, gDates); if (b === 'tokuten') tokEv.push(ev); else if (b === 'relevent') relEv.push(ev); else if (b === 'live_guest') guestEv.push(ev); else liveEv.push(ev); });
  const songStats = collectUnifiedOriginalAndCoverSongs(filterFn(appData.releases).filter(r => !r.isExcluded), fullsInPeriod, isAll, parsedYears);
  const periodTotalHours = spanDays * 24, origCount = songStats.origList.length, coverCount = songStats.coverList.length;

  const activityItems = [
    { key: 'stream',     groupKey: 'stream',     label: '配信',         shortLabel: '配信',       light: '#9333ea', dark: '#a855f7', hours: streamHours },
    { key: 'orig',       groupKey: 'production', label: 'オリジナル曲', shortLabel: 'オリジナル', light: '#d946ef', dark: '#e879f9', hours: origCount * p.origPerSong },
    { key: 'cover',      groupKey: 'production', label: 'カバー曲',     shortLabel: 'カバー',     light: '#3b82f6', dark: '#60a5fa', hours: coverCount * p.coverPerSong },
    { key: 'short',      groupKey: 'production', label: 'Short動画',    shortLabel: 'Short',      light: '#06b6d4', dark: '#22d3ee', hours: shorts.length * p.shortPerVideo },
    { key: 'live',       groupKey: 'event',      label: 'Live',         shortLabel: 'Live',       light: '#f43f5e', dark: '#fb7185', hours: liveEv.length * p.livePerEvent },
    { key: 'live_guest', groupKey: 'event',      label: 'Live (Guest)', shortLabel: 'Guest',      light: '#f97316', dark: '#fb923c', hours: guestEv.length * p.liveGuestPerEvent },
    { key: 'relevent',   groupKey: 'event',      label: 'リリイベ',     shortLabel: 'リリイベ',   light: '#f59e0b', dark: '#fbbf24', hours: relEv.length * p.relEventPerEvent },
    { key: 'tokuten',    groupKey: 'event',      label: '特典会',       shortLabel: '特典会',     light: '#0ea5e9', dark: '#38bdf8', hours: tokEv.length * p.tokutenPerEvent },
    { key: 'lesson',     groupKey: 'other_act',  label: 'レッスン',     shortLabel: 'レッスン',   light: '#10b981', dark: '#34d399', hours: p.lessonPerMonth * p.lessonPerSession * monthsCount }
  ];

  const privateCustomItems = [], customComputedHours = [0, 0];
  p.customSlots.forEach((slot, idx) => {
    const ch = computeSingleCustomSlotHours(slot, spanDays, monthsCount); customComputedHours[idx] = ch; if (ch <= 0) return;
    const isAct = slot.category === 'activity', dispName = String(slot.name || '').trim() || (isAct ? `その他活動${idx + 1}` : `私生活${idx + 1}`);
    const pair = isAct ? WORKLOAD_CUSTOM_COLORS.activity : WORKLOAD_CUSTOM_COLORS.private;
    const obj = { key: `custom_${idx}`, isCustom: true, customCategory: slot.category, groupKey: isAct ? 'other_act' : 'private', label: dispName, shortLabel: dispName.length > 8 ? `${dispName.slice(0, 7)}…` : dispName, light: pair.light, dark: pair.dark, hours: ch };
    if (isAct) activityItems.push(obj); else privateCustomItems.push(obj);
  });

  const decorate = it => { it.pct = periodTotalHours > 0 ? (it.hours / periodTotalHours) * 100 : 0; it.daysEquiv = it.hours / 24; it.dailyHM = formatDailyMinutesJa(it.hours, spanDays, true); it.dailyShortHM = formatDailyMinutesJa(it.hours, spanDays, false); };
  activityItems.forEach(decorate); privateCustomItems.forEach(decorate);

  const activityTotalHours = activityItems.reduce((a, it) => a + it.hours, 0), activityPct = periodTotalHours > 0 ? (activityTotalHours / periodTotalHours) * 100 : 0;
  activityItems.forEach(it => { it.shareOfActivityPct = activityTotalHours > 0 ? (it.hours / activityTotalHours) * 100 : 0; });
  const privateCustomTotalHours = privateCustomItems.reduce((a, it) => a + it.hours, 0), privateCustomPct = periodTotalHours > 0 ? (privateCustomTotalHours / periodTotalHours) * 100 : 0;
  const sleepHours = spanDays * p.sleepPerDay, sleepPct = periodTotalHours > 0 ? (sleepHours / periodTotalHours) * 100 : 0;
  const usedTotalHours = activityTotalHours + sleepHours + privateCustomTotalHours, usedPct = periodTotalHours > 0 ? (usedTotalHours / periodTotalHours) * 100 : 0;
  const isOverflow = usedTotalHours > periodTotalHours + 0.05, remainHours = isOverflow ? 0 : Math.max(0, periodTotalHours - usedTotalHours);
  const remainPct = periodTotalHours > 0 ? (remainHours / periodTotalHours) * 100 : 0, overHours = isOverflow ? (usedTotalHours - periodTotalHours) : 0, overPct = periodTotalHours > 0 ? (overHours / periodTotalHours) * 100 : 0;

  const sleepItem = { key: 'sleep', label: '睡眠', shortLabel: '睡眠', light: '#6366f1', dark: '#6366f1', hours: sleepHours }; decorate(sleepItem);
  const remainItem = { key: 'remain', label: '残り（自由時間）', shortLabel: '残り自由', light: '#cbd5e1', dark: '#2d2648', hours: remainHours }; decorate(remainItem);

  const makeGrp = gKey => {
    const gm = WORKLOAD_GROUP_META[gKey], subs = activityItems.filter(it => it.groupKey === gKey && it.hours > 0).sort((a, b) => b.hours - a.hours), sumH = subs.reduce((a, s) => a + s.hours, 0);
    if (sumH <= 0) return null;
    const isSingleSame = gKey === 'other_act' && subs.length === 1, dispLbl = isSingleSame ? subs[0].shortLabel : gm.label;
    const blk = { key: `g_${gKey}`, groupKey: gKey, isCompositeGroup: gKey !== 'stream' && (subs.length >= 2 || gKey === 'production' || gKey === 'event'), label: dispLbl, shortLabel: dispLbl, light: isSingleSame ? subs[0].light : gm.light, dark: isSingleSame ? subs[0].dark : gm.dark, hours: sumH, subItems: subs };
    decorate(blk); return blk;
  };
  const scheduleGroups = [makeGrp('stream'), makeGrp('production'), makeGrp('event'), makeGrp('other_act'), ...privateCustomItems.map(pi => ({ key: `g_${pi.key}`, groupKey: 'private', isCompositeGroup: false, label: pi.label, shortLabel: pi.shortLabel, light: pi.light, dark: pi.dark, hours: pi.hours, pct: pi.pct, daysEquiv: pi.daysEquiv, dailyHM: pi.dailyHM, dailyShortHM: pi.dailyShortHM, subItems: [pi] }))].filter(Boolean);
  if (sleepItem.hours > 0) scheduleGroups.push({ ...sleepItem, isCompositeGroup: false, subItems: [] });
  if (!isOverflow && remainItem.hours > 0) scheduleGroups.push({ ...remainItem, isCompositeGroup: false, subItems: [] });

  return { params: p, customComputedHours, isAll, isMulti, endM, spanDays, monthsCount, spanLabel, canSwitchBasis, periodTotalHours, streamCount: validStreams.length, streamHours, origCount, coverCount, shortCount: shorts.length, liveCount: liveEv.length, liveGuestCount: guestEv.length, relEventCount: relEv.length, tokutenCount: tokEv.length, songStats, activityItems, privateCustomItems, scheduleGroups, sleepItem, remainItem, activityTotalHours, activityPct, activityDaysEquiv: activityTotalHours / 24, activityDailyHM: formatDailyMinutesJa(activityTotalHours, spanDays, true), privateCustomTotalHours, privateCustomPct, privateCustomDailyHM: formatDailyMinutesJa(privateCustomTotalHours, spanDays, true), privateCustomShortHM: formatDailyMinutesJa(privateCustomTotalHours, spanDays, false), awakePerDay: Math.max(0, 24 - p.sleepPerDay), usedTotalHours, usedPct, usedDailyHM: formatDailyMinutesJa(usedTotalHours, spanDays, true), isOverflow, remainHours, remainPct, overHours, overPct, overDaysEquiv: overHours / 24, overDailyHM: formatDailyMinutesJa(overHours, spanDays, false) };
}

function toggleWorkloadSimCollapse() { workloadSimCollapsed = !workloadSimCollapsed; renderWorkloadSimBarUI(collectWrappedWorkloadData(wrappedYearValue || selectedYear, wrappedEndMonth)); }
function toggleWorkloadSongDetail(evt) { if (evt) evt.stopPropagation(); workloadShowSongDetail = !workloadShowSongDetail; const pop = document.getElementById('wlSongDetailPopover'); if (pop) pop.classList.toggle('hidden', !workloadShowSongDetail); }
function closeWorkloadSongDetail(evt) { if (evt) evt.stopPropagation(); workloadShowSongDetail = false; const pop = document.getElementById('wlSongDetailPopover'); if (pop) pop.classList.add('hidden'); }
function setWorkloadDayBasis(mode) { workloadSimParams.dayBasis = mode === 'elapsed' ? 'elapsed' : 'full_year'; saveWorkloadSimParams(); renderWrappedCanvas(); }
function resetWorkloadParams() { workloadSimParams = { ...WORKLOAD_DEFAULT_PARAMS, customSlots: cloneDefaultCustomSlots() }; saveWorkloadSimParams(); renderWrappedCanvas(); if (typeof showToast === 'function') showToast('想定時間・その他枠を初期値に戻しました'); }
function onWorkloadParamInput(k, raw) { if (!(k in WORKLOAD_DEFAULT_PARAMS) || k === 'dayBasis' || k === 'customSlots') return; const n = parseFloat(raw); workloadSimParams[k] = (!Number.isFinite(n) || n < 0) ? 0 : Math.min(9999, n); saveWorkloadSimParams(); const c = document.getElementById('wrappedCanvas'); if (!c) return; const d = collectWrappedWorkloadData(wrappedYearValue || selectedYear, wrappedEndMonth); updateWorkloadSimDynamicBadges(d); drawWrappedWorkloadCanvas(c, d); }
function onWorkloadCustomSlotInput(idx, field, raw) { workloadSimParams.customSlots = sanitizeCustomSlots(workloadSimParams.customSlots); const s = workloadSimParams.customSlots[idx]; if (!s) return; if (field === 'name') s.name = String(raw || '').replace(/[\r\n]+/g, ' ').slice(0, 24); else if (field === 'unit') s.unit = (raw === 'month' || raw === 'week' || raw === 'day') ? raw : 'week'; else if (field === 'count' || field === 'hours') s[field] = String(raw == null ? '' : raw).trim() === '' ? '' : sanitizePositiveInputStr(raw, 999); saveWorkloadSimParams(); const c = document.getElementById('wrappedCanvas'); if (!c) return; const d = collectWrappedWorkloadData(wrappedYearValue || selectedYear, wrappedEndMonth); updateWorkloadSimDynamicBadges(d); drawWrappedWorkloadCanvas(c, d); }
function setWorkloadCustomSlotCategory(idx, cat) { workloadSimParams.customSlots = sanitizeCustomSlots(workloadSimParams.customSlots); if (workloadSimParams.customSlots[idx]) workloadSimParams.customSlots[idx].category = cat === 'activity' ? 'activity' : 'private'; saveWorkloadSimParams(); renderWrappedCanvas(); }
function clearWorkloadCustomSlot(idx) { workloadSimParams.customSlots = sanitizeCustomSlots(workloadSimParams.customSlots); if (workloadSimParams.customSlots[idx]) { workloadSimParams.customSlots[idx].name = ''; workloadSimParams.customSlots[idx].count = ''; workloadSimParams.customSlots[idx].hours = ''; } saveWorkloadSimParams(); renderWrappedCanvas(); }
function updateWorkloadSimDynamicBadges(d) { const setTxt = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; }; setTxt('wlSimHdrSummary', d.isOverflow ? `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ ⚡ +${d.overDailyHM} オーバー` : `活動 ${d.activityDailyHM} (${d.activityPct.toFixed(1)}%) ／ 残り ${d.remainItem.dailyHM}`); setTxt('wlSimRes-sleep', `${formatWorkloadHoursVal(d.sleepItem.hours)}h`); const bk = {}; d.activityItems.forEach(it => bk[it.key] = it); ['live', 'live_guest', 'relevent', 'tokuten', 'orig', 'cover', 'short', 'lesson'].forEach(k => { if (bk[k]) setTxt(`wlSimRes-${k}`, `${formatWorkloadHoursVal(bk[k].hours)}h`); }); [0, 1].forEach(i => { const ch = d.customComputedHours[i] || 0; setTxt(`wlSimRes-custom-${i}`, ch > 0 ? `${formatWorkloadHoursVal(ch)}h` : '未入力'); }); }

function renderWorkloadSimBarUI(d) {
  const wrap = document.getElementById('wrappedWorkloadSimBar'); if (!wrap) return;
  const p = d.params, ss = d.songStats, bk = {}; d.activityItems.forEach(it => bk[it.key] = it);
  const dark = isDarkMode(), colOf = (l, dk) => dark ? dk : l;
  const simDot = col => `<span class="inline-block w-2.5 h-2.5 rounded-[2px] shrink-0" style="background-color:${col};"></span>`;
  const renderChips = (arr, empty) => arr.length ? arr.map(s => `<span class="wl-song-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold" title="${escapeHtml(s.detailTip || '')}"><span>${escapeHtml(s.title)}</span>${s.sourceLabel === 'リリース新録' ? '<span class="text-[9px] text-pink-500">[新録]</span>' : (s.sourceLabel === 'Full＋Release統合' ? '<span class="text-[9px] text-purple-500">[統合]</span>' : '')}</span>`).join('') : `<span class="text-[10.5px] text-slate-400">${empty}</span>`;
  const songPopoverHtml = `<div id="wlSongDetailPopover" onclick="event.stopPropagation()" class="${workloadShowSongDetail ? '' : 'hidden '}wl-song-popover absolute right-0 top-full mt-1.5 w-[min(92vw,660px)] max-h-80 overflow-y-auto custom-scroll rounded-xl p-3 z-50 text-[11px] space-y-2"><div class="flex items-center justify-between gap-2 pb-1.5 border-b border-purple-200/60"><span class="font-bold text-slate-800">オリジナル曲 ／ カバー曲（Full動画＋リリース統合）の判定内訳</span><button type="button" onclick="closeWorkloadSongDetail(event)" class="w-6 h-6 rounded-full hover:bg-purple-100 text-slate-400 font-bold text-sm cursor-pointer">×</button></div><div class="space-y-1"><div class="font-bold text-fuchsia-600">● オリジナル曲 計 ${ss.origList.length}曲:</div><div class="flex flex-wrap gap-1">${renderChips(ss.origList, '該当なし')}</div></div><div class="space-y-1 pt-1.5 border-t border-slate-200/60"><div class="font-bold text-blue-600">● カバー曲 計 ${ss.coverList.length}曲:</div><div class="flex flex-wrap gap-1">${renderChips(ss.coverList, '該当なし')}</div></div>${ss.mergedOrPriorExcluded.length ? `<div class="space-y-1 pt-1.5 border-t border-slate-200/60"><div class="font-bold text-slate-500">統合・除外 (${ss.mergedOrPriorExcluded.length}曲):</div><div class="flex flex-wrap gap-1">${ss.mergedOrPriorExcluded.map(s => `<span class="wl-song-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] opacity-85"><span>${escapeHtml(s.title)}</span><span class="text-[9px] text-slate-400">[${escapeHtml(s.reason)}]</span></span>`).join('')}</div></div>` : ''}</div>`;
  const customCardsHtml = [0, 1].map(idx => {
    const slot = p.customSlots[idx], isAct = slot.category === 'activity', pair = isAct ? WORKLOAD_CUSTOM_COLORS.activity : WORKLOAD_CUSTOM_COLORS.private, ch = d.customComputedHours[idx] || 0, hasVal = !!(slot.name || slot.count || slot.hours);
    return `<div class="wl-sim-card"><div class="flex items-center justify-between gap-1"><span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[10.5px] whitespace-nowrap">${simDot(colOf(pair.light, pair.dark))}<span>その他${idx + 1}</span></span><div class="flex items-center gap-1 shrink-0"><span id="wlSimRes-custom-${idx}" class="font-mono text-[9.5px] font-bold text-slate-500 whitespace-nowrap">${ch > 0 ? `${formatWorkloadHoursVal(ch)}h` : '未入力'}</span>${hasVal ? `<button type="button" onclick="clearWorkloadCustomSlot(${idx})" class="px-1 py-0 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 font-bold text-[10px] cursor-pointer">×</button>` : ''}</div></div><div class="flex items-center gap-1"><input type="text" value="${escapeHtml(slot.name || '')}" placeholder="${idx === 0 ? '例: ジム' : '例: 食事'}" oninput="onWorkloadCustomSlotInput(${idx}, 'name', this.value)" class="wl-custom-name-input flex-1 min-w-0" /><div class="wl-cat-toggle shrink-0"><button type="button" onclick="setWorkloadCustomSlotCategory(${idx}, 'activity')" class="wl-cat-btn ${isAct ? 'wl-cat-act-on' : 'wl-cat-off'}">活動</button><button type="button" onclick="setWorkloadCustomSlotCategory(${idx}, 'private')" class="wl-cat-btn ${!isAct ? 'wl-cat-priv-on' : 'wl-cat-off'}">私生活</button></div></div><div class="flex items-center justify-between gap-0.5"><select onchange="onWorkloadCustomSlotInput(${idx}, 'unit', this.value)" class="wl-custom-unit-select shrink-0"><option value="month" ${slot.unit === 'month' ? 'selected' : ''}>月</option><option value="week" ${slot.unit === 'week' ? 'selected' : ''}>週</option><option value="day" ${slot.unit === 'day' ? 'selected' : ''}>日</option></select><label class="inline-flex items-center gap-0.5"><input type="number" step="0.5" min="0" max="999" value="${escapeHtml(String(slot.count || ''))}" placeholder="-" oninput="onWorkloadCustomSlotInput(${idx}, 'count', this.value)" class="wl-sim-input" style="width:36px;padding:2px 3px;" /><span class="text-[9.5px] text-slate-500">回×</span></label><label class="inline-flex items-center gap-0.5"><input type="number" step="0.5" min="0" max="999" value="${escapeHtml(String(slot.hours || ''))}" placeholder="-" oninput="onWorkloadCustomSlotInput(${idx}, 'hours', this.value)" class="wl-sim-input" style="width:38px;padding:2px 3px;" /><span class="text-[10px] font-bold text-slate-600">h</span></label></div></div>`;
  }).join('');
  const basisSwitchHtml = d.canSwitchBasis ? `<div class="seg-wrap-sm seg-wrap-nowrap"><button type="button" onclick="setWorkloadDayBasis('full_year')" class="${p.dayBasis === 'full_year' ? 'seg-sm-on' : 'seg-sm-off'}">通年基準 (${d.spanDays}日)</button><button type="button" onclick="setWorkloadDayBasis('elapsed')" class="${p.dayBasis === 'elapsed' ? 'seg-sm-on' : 'seg-sm-off'}">経過日数基準</button></div>` : '';
  const simCardHtml = (dotCol, title, badgeTxt, inputHtml) => `<div class="wl-sim-card"><div class="flex items-center justify-between gap-1"><span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[10.5px] whitespace-nowrap">${simDot(dotCol)}<span>${title}</span></span><span class="font-mono text-[9.5px] text-slate-400 whitespace-nowrap">${badgeTxt}</span></div><div class="flex items-center justify-between gap-1">${inputHtml}</div></div>`;
  const numInp = (k, step, val, sub) => `<span class="text-[10px] text-slate-500 whitespace-nowrap">${sub}</span><label class="inline-flex items-center gap-1"><input type="number" step="${step}" min="0" max="999" value="${formatParamNum(val)}" oninput="onWorkloadParamInput('${k}', this.value)" class="wl-sim-input" /><span class="text-[10px] font-bold text-slate-600">h</span></label>`;
  wrap.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2"><div class="flex flex-wrap items-center gap-2"><button type="button" onclick="toggleWorkloadSimCollapse()" class="inline-flex items-center gap-1 font-bold text-slate-800 hover:text-purple-700 cursor-pointer"><span class="text-[10px] text-purple-700">${workloadSimCollapsed ? '▶' : '▼'}</span><span>想定作業時間の設定（黄色枠は自由に変更可・PNG画像には写りません）</span></button><span id="wlSimHdrSummary" class="wl-sim-summary-pill px-2 py-0.5 rounded-[3px] font-mono font-bold text-[10.5px]">${escapeHtml(d.isOverflow ? `活動 ${formatWorkloadHoursVal(d.activityTotalHours)}h (${d.activityPct.toFixed(1)}%) ／ ⚡ +${d.overDailyHM} オーバー` : `活動 ${d.activityDailyHM} (${d.activityPct.toFixed(1)}%) ／ 残り ${d.remainItem.dailyHM}`)}</span></div><div class="flex flex-wrap items-center gap-1.5 ml-auto">${basisSwitchHtml}<div id="wlSongDetailPopoverWrap" class="relative"><button type="button" onclick="toggleWorkloadSongDetail(event)" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">楽曲判定の内訳 (オリ${d.origCount}・カバー${d.coverCount}) ▾</button>${songPopoverHtml}</div><button type="button" onclick="resetWorkloadParams()" class="px-2.5 py-1 rounded-[3px] border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[10.5px] font-bold text-amber-800 cursor-pointer whitespace-nowrap">初期値に戻す</button></div></div>${workloadSimCollapsed ? '' : `<div class="mt-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">${simCardHtml(colOf('#9333ea', '#a855f7'), '配信（実測）', `${d.streamCount}回`, `<span class="font-mono font-bold text-[10.5px] text-slate-800">${d.streamHours.toFixed(1)}h (${byKey.stream.pct.toFixed(1)}%)</span>`)}${simCardHtml(colOf('#f43f5e', '#fb7185'), 'Live', `${formatWorkloadHoursVal(byKey.live.hours)}h`, numInp('livePerEvent', 5, p.livePerEvent, `${d.liveCount}回×`))}${simCardHtml(colOf('#f97316', '#fb923c'), 'Live(Guest)', `${formatWorkloadHoursVal(byKey.live_guest.hours)}h`, numInp('liveGuestPerEvent', 5, p.liveGuestPerEvent, `${d.liveGuestCount}回×`))}${simCardHtml(colOf('#f59e0b', '#fbbf24'), 'リリイベ', `${formatWorkloadHoursVal(byKey.relevent.hours)}h`, numInp('relEventPerEvent', 2, p.relEventPerEvent, `${d.relEventCount}回×`))}${simCardHtml(colOf('#0ea5e9', '#38bdf8'), '特典会', `${formatWorkloadHoursVal(byKey.tokuten.hours)}h`, numInp('tokutenPerEvent', 1, p.tokutenPerEvent, `${d.tokutenCount}回×`))}${simCardHtml(colOf('#6366f1', '#6366f1'), '睡眠', `${formatWorkloadHoursVal(d.sleepItem.hours)}h`, numInp('sleepPerDay', 0.5, p.sleepPerDay, `${d.spanDays}日×`))}${simCardHtml(colOf('#d946ef', '#e879f9'), 'オリジナル曲', `${formatWorkloadHoursVal(byKey.orig.hours)}h`, numInp('origPerSong', 5, p.origPerSong, `${d.origCount}曲×`))}${simCardHtml(colOf('#3b82f6', '#60a5fa'), 'カバー曲', `${formatWorkloadHoursVal(byKey.cover.hours)}h`, numInp('coverPerSong', 2, p.coverPerSong, `${d.coverCount}曲×`))}${simCardHtml(colOf('#06b6d4', '#22d3ee'), 'Short動画', `${formatWorkloadHoursVal(byKey.short.hours)}h`, numInp('shortPerVideo', 0.5, p.shortPerVideo, `${d.shortCount}本×`))}<div class="wl-sim-card"><div class="flex items-center justify-between gap-1"><span class="inline-flex items-center gap-1 font-bold text-slate-800 text-[10.5px] whitespace-nowrap">${simDot(colOf('#10b981', '#34d399'))}<span>レッスン</span></span><span id="wlSimRes-lesson" class="font-mono text-[9.5px] text-slate-400 whitespace-nowrap">${formatWorkloadHoursVal(byKey.lesson.hours)}h</span></div><div class="flex items-center justify-between gap-1 pt-0.5"><label class="inline-flex items-center gap-0.5"><span class="text-[9.5px] text-slate-500">月</span><input type="number" step="0.5" min="0" max="99" value="${formatParamNum(p.lessonPerMonth)}" oninput="onWorkloadParamInput('lessonPerMonth', this.value)" class="wl-sim-input" style="width:40px;" /><span class="text-[9.5px] text-slate-500">回×</span></label><label class="inline-flex items-center gap-0.5"><input type="number" step="0.5" min="0" max="99" value="${formatParamNum(p.lessonPerSession)}" oninput="onWorkloadParamInput('lessonPerSession', this.value)" class="wl-sim-input" style="width:40px;" /><span class="text-[10px] font-bold text-slate-600">h</span></label></div></div>${customCardsHtml}</div>`}`;
}

function buildWorkloadCanvasTheme(baseTh) {
  if (baseTh.isDark) return { ...baseTh, ink1: '#f8fafc', ink2: '#e2e8f0', ink3: '#cbd5e1', mutedInk: '#94a3b8', gridLine: '#2d254c', divider: '#362c59', calloutBg: '#19142c', rowTrackBg: '#1c1633', breakdownBoxBg: '#151126', barText: '#ffffff', barShadow: 'rgba(0,0,0,0.35)' };
  return { ...baseTh, ink1: '#1e1b2e', ink2: '#334155', ink3: '#475569', mutedInk: '#64748b', gridLine: '#e8e2f5', divider: '#d8cef0', calloutBg: '#ffffff', rowTrackBg: '#f3effb', breakdownBoxBg: '#faf8ff', barText: '#1e1b2e', barShadow: 'rgba(255,255,255,0.72)' };
}
function getWorkloadItemColor(item, th) { const raw = th.isDark ? item.dark : item.light; if (item.key === 'remain') return raw; return (!th.isDark && typeof softenColorForLightMode === 'function') ? softenColorForLightMode(raw) : raw; }
function drawUnifiedBarText(ctx, text, cx, cy, fontPx, fontFam, th) { ctx.save(); ctx.font = `700 ${fontPx}px ${fontFam}`; ctx.fillStyle = th.barText; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = th.barShadow; ctx.shadowBlur = 2.5; ctx.fillText(text, cx, cy); ctx.restore(); }
function relaxHorizontalBoxes(boxes, minX, maxX, gap = 8) {
  if (!boxes.length) return; boxes.sort((a, b) => a.anchorX - b.anchorX); boxes.forEach(b => { b.x = Math.max(minX, Math.min(maxX - b.w, b.anchorX - b.w / 2)); });
  for (let i = 1; i < boxes.length; i++) if (boxes[i].x < boxes[i - 1].x + boxes[i - 1].w + gap) boxes[i].x = boxes[i - 1].x + boxes[i - 1].w + gap;
  if (boxes[boxes.length - 1].x + boxes[boxes.length - 1].w > maxX) { boxes[boxes.length - 1].x = Math.max(minX, maxX - boxes[boxes.length - 1].w); for (let i = boxes.length - 2; i >= 0; i--) if (boxes[i].x + boxes[i].w + gap > boxes[i + 1].x) boxes[i].x = Math.max(minX, boxes[i + 1].x - gap - boxes[i].w); }
}
function drawWorkloadSectionTitle(ctx, x, y, w, title, badgeText, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif'; let badgeW = 0;
  if (badgeText) { ctx.font = `700 ${compact ? 10.5 : 12}px ${fontFam}`; badgeW = ctx.measureText(badgeText).width + 16; const bh = compact ? 21 : 23; fillStrokeCard(ctx, x + w - badgeW, y - 1, badgeW, bh, 3, th.badgeBg, null, 0); ctx.fillStyle = th.badgeText; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(badgeText, x + w - badgeW / 2, y + bh / 2 - 0.5); }
  ctx.fillStyle = th.ink1; ctx.font = `700 ${compact ? 14.5 : 17}px ${fontFam}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(fitCanvasText(ctx, title, Math.max(80, w - badgeW - 10)), x, y);
}

function drawWorkload24hGroupedSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif', privPart = d.privateCustomTotalHours > 0 ? ` / 私生活 ${d.privateCustomShortHM}` : '';
  drawWorkloadSectionTitle(ctx, x, y, w, '1日（24時間）の生活タイムスケジュール', d.isOverflow ? `計 ${d.usedDailyHM} / 日（+${d.overDailyHM} 超過）` : `活動 ${d.activityDailyHM}${privPart} / 睡眠 ${d.sleepItem.dailyHM} / 残り ${d.remainItem.dailyHM}`, th, compact);
  const segments = d.scheduleGroups, denomHours = d.isOverflow ? Math.max(d.periodTotalHours, d.usedTotalHours) : d.periodTotalHours, minInsideW = compact ? 86 : 104;
  let curCalcX = x;
  const segGeoms = segments.map((seg, idx) => { const segW = idx === segments.length - 1 ? Math.max(0, x + w - curCalcX) : Math.max(0, (seg.hours / Math.max(1, denomHours)) * w); const sx = curCalcX; curCalcX += segW; return { seg, sx, segW, anchorX: sx + segW / 2, showInside: segW >= minInsideW }; }).filter(g => g.segW > 0.2);
  const narrow = segGeoms.filter(g => !g.showInside), upperCallouts = narrow.filter((_, i) => i % 2 === 0), lowerCallouts = narrow.filter((_, i) => i % 2 === 1);
  const pillFontPx = compact ? 10.5 : 11.8, pillH = compact ? 20 : 23; ctx.font = `700 ${pillFontPx}px ${fontFam}`;
  const prepTiers = list => { if (!list.length) return []; const tCnt = list.length >= 3 ? 2 : 1, tiers = Array.from({ length: tCnt }, () => []); list.forEach((g, idx) => { const txt = `${g.seg.shortLabel} ${g.seg.dailyShortHM} (${g.seg.pct.toFixed(1)}%)`; const bw = Math.min(w * 0.48, 19 + ctx.measureText(txt).width + 12); tiers[idx % tCnt].push({ ...g, text: txt, w: bw, h: pillH, x: g.anchorX - bw / 2 }); }); const out = tiers.filter(t => t.length); out.forEach(tb => relaxHorizontalBoxes(tb, x, x + w, 7)); return out; };
  const upperTiers = prepTiers(upperCallouts), lowerTiers = prepTiers(lowerCallouts);
  const titleBottomY = y + (compact ? 24 : 30), tierStep = pillH + (compact ? 4 : 5), barH = compact ? 54 : 70, subStripH = compact ? 11 : 14, barY = titleBottomY + (upperTiers.length ? upperTiers.length * tierStep + 8 : 12);

  ctx.save(); drawRoundedRectPath(ctx, x, barY, w, barH, 6); ctx.fillStyle = th.rowTrackBg; ctx.fill(); ctx.clip();
  segGeoms.forEach((g, idx) => {
    const col = getWorkloadItemColor(g.seg, th), hasSub = g.seg.isCompositeGroup && g.seg.subItems && g.seg.subItems.length > 0, mainH = hasSub ? barH - subStripH : barH;
    ctx.fillStyle = col; ctx.fillRect(g.sx, barY, g.segW, mainH);
    if (hasSub) { let subX = g.sx; const subSum = Math.max(0.001, g.seg.subItems.reduce((a, s) => a + s.hours, 0)); g.seg.subItems.forEach((subIt, sIdx) => { const sw = sIdx === g.seg.subItems.length - 1 ? Math.max(0, g.sx + g.segW - subX) : Math.max(0, (subIt.hours / subSum) * g.segW); ctx.fillStyle = getWorkloadItemColor(subIt, th); ctx.fillRect(subX, barY + mainH, sw, subStripH); if (sIdx > 0 && sw > 1.5) { ctx.fillStyle = th.pageBg; ctx.fillRect(subX, barY + mainH, 1.2, subStripH); } subX += sw; }); ctx.fillStyle = th.pageBg; ctx.fillRect(g.sx, barY + mainH - 0.6, g.segW, 1.2); }
    if (idx > 0) { ctx.fillStyle = th.pageBg; ctx.fillRect(g.sx, barY, 1.8, barH); }
    if (g.showInside) {
      drawUnifiedBarText(ctx, fitCanvasText(ctx, g.seg.shortLabel, g.segW - 10), g.sx + g.segW / 2, barY + mainH * 0.35, compact ? 11.2 : 13.2, fontFam, th);
      drawUnifiedBarText(ctx, fitCanvasText(ctx, `${g.seg.dailyShortHM} (${g.seg.pct.toFixed(1)}%)`, g.segW - 8), g.sx + g.segW / 2, barY + mainH * 0.72, compact ? 9.8 : 11.5, fontFam, th);
    }
  });
  ctx.restore();
  if (d.isOverflow && denomHours > 0) { const mx = Math.round(x + (d.periodTotalHours / denomHours) * w) + 0.5; ctx.save(); ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(mx, barY - 6); ctx.lineTo(mx, barY + barH + 14); ctx.stroke(); ctx.restore(); }

  const axisY = barY + barH + 5; ctx.fillStyle = th.ink2; ctx.font = `700 ${compact ? 10.2 : 11.5}px ${fontFam}`; ctx.textBaseline = 'top';
  if (!d.isOverflow) [0, 3, 6, 9, 12, 15, 18, 21, 24].forEach((hr, ti) => { ctx.textAlign = ti === 0 ? 'left' : (ti === 8 ? 'right' : 'center'); ctx.fillText(`${hr}h`, x + (hr / 24) * w, axisY); });
  else { ctx.textAlign = 'left'; ctx.fillText('0h', x, axisY); ctx.textAlign = 'right'; ctx.fillStyle = '#e11d48'; ctx.fillText(`⚡ 並行作業込み 計 ${(d.usedTotalHours / Math.max(1, d.spanDays)).toFixed(1)}h / 日（24時間を +${d.overDailyHM} オーバー！）`, x + w, axisY); }

  const drawCallout = (box, pillY, isUpper) => {
    const col = getWorkloadItemColor(box.seg, th), anchorY = isUpper ? barY + 4 : barY + barH - 3, stemY = isUpper ? barY - 5 : axisY + (compact ? 14 : 17), tx = Math.max(box.x + 11, Math.min(box.x + box.w - 11, box.anchorX));
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(box.anchorX, anchorY); ctx.lineTo(box.anchorX, stemY); ctx.lineTo(tx, isUpper ? pillY + box.h : pillY); ctx.stroke();
    ctx.beginPath(); ctx.arc(box.anchorX, anchorY, 3, 0, Math.PI * 2); ctx.fillStyle = th.calloutBg; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.stroke();
    fillStrokeCard(ctx, box.x, pillY, box.w, box.h, 5, th.calloutBg, col, 1.4); fillStrokeCard(ctx, box.x + 6, pillY + (box.h - 9) / 2, 9, 9, 2, col, null, 0);
    ctx.fillStyle = th.ink1; ctx.font = `700 ${pillFontPx}px ${fontFam}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(fitCanvasText(ctx, box.text, box.w - 22), box.x + 19, pillY + box.h / 2 + 0.5); ctx.restore();
  };
  upperTiers.forEach((tb, tIdx) => tb.forEach(box => drawCallout(box, barY - (tIdx + 1) * tierStep - 5, true)));
  let afterY = axisY + (compact ? 18 : 22);
  lowerTiers.forEach((tb, tIdx) => { const py = axisY + (compact ? 17 : 20) + tIdx * tierStep; tb.forEach(box => drawCallout(box, py, false)); afterY = py + pillH + 9; });

  const compGroups = segments.filter(g => g.isCompositeGroup && g.subItems && g.subItems.length);
  if (compGroups.length) {
    const rowH = compact ? 19 : 23, padY = compact ? 5 : 7, boxH = compGroups.length * rowH + padY * 2;
    if (afterY + boxH <= y + h + 6) {
      fillStrokeCard(ctx, x, afterY, w, boxH, 5, th.breakdownBoxBg, th.gridLine, 1);
      compGroups.forEach((grp, gIdx) => {
        const ry = afterY + padY + gIdx * rowH + rowH / 2; let curLx = x + 10; const gCol = getWorkloadItemColor(grp, th), gTxt = `${grp.shortLabel} ${grp.dailyShortHM}`;
        ctx.font = `700 ${compact ? 9.8 : 11}px ${fontFam}`; const gBw = ctx.measureText(gTxt).width + 16, gBh = compact ? 15 : 18;
        fillStrokeCard(ctx, curLx, ry - gBh / 2, gBw, gBh, 3.5, gCol, null, 0); drawUnifiedBarText(ctx, gTxt, curLx + gBw / 2, ry + 0.5, compact ? 9.6 : 10.8, fontFam, th);
        curLx += gBw + 8; ctx.fillStyle = th.mutedInk; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('内訳：', curLx, ry + 0.5); curLx += ctx.measureText('内訳：').width + 4;
        grp.subItems.forEach((sub, sIdx) => {
          if (sIdx > 0) { ctx.fillStyle = th.mutedInk; ctx.fillText('＋', curLx, ry + 0.5); curLx += ctx.measureText('＋').width + 5; }
          const sTxt = `${sub.shortLabel} ${sub.dailyShortHM}`, needW = 13 + ctx.measureText(sTxt).width; if (curLx + needW > x + w - 8) return;
          fillStrokeCard(ctx, curLx, ry - 4.5, 9, 9, 2, getWorkloadItemColor(sub, th), null, 0); ctx.fillStyle = th.ink1; ctx.fillText(sTxt, curLx + 13, ry + 0.5); curLx += needW + 7;
        });
      });
    }
  }
}

function drawWorkloadActivityRankingSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  drawWorkloadSectionTitle(ctx, x, y, w, '活動・制作時間の内訳ランキング（睡眠・私生活を除く活動比率）', `活動合計 ${formatWorkloadHoursVal(d.activityTotalHours)}h（丸${d.activityDaysEquiv.toFixed(1)}日分）＝ 100%`, th, compact);
  const ranked = d.activityItems.filter(it => it.hours > 0).sort((a, b) => b.hours - a.hours);
  const bodyTop = y + (compact ? 26 : 34), bodyH = h - (bodyTop - y); if (!ranked.length) return;
  const otherCnt = ranked.filter(it => it.groupKey === 'other_act').length, rowStep = Math.min(compact ? 31 : 46, bodyH / ranked.length), barThick = Math.max(compact ? 16 : 22, Math.min(compact ? 22 : 30, Math.floor(rowStep * 0.70)));
  const nameColW = compact ? 174 : 212, valColW = compact ? 202 : 242, trackX = x + nameColW, trackW = Math.max(110, w - nameColW - valColW - 10), maxH = Math.max(1, ranked[0].hours);
  ranked.forEach((it, idx) => {
    const ry = bodyTop + idx * rowStep + (rowStep - barThick) / 2, midY = ry + barThick / 2, col = getWorkloadItemColor(it, th);
    ctx.fillStyle = th.mutedInk; ctx.font = `700 ${compact ? 10.5 : 12}px ${fontFam}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(`${idx + 1}.`, x + 19, midY + 0.5);
    fillStrokeCard(ctx, x + 25, midY - 6, 12, 12, 3, col, null, 0);
    const showTag = it.groupKey === 'production' || it.groupKey === 'event' || (it.groupKey === 'other_act' && otherCnt >= 2);
    let tagW = 0, gm = null; if (showTag) { gm = WORKLOAD_GROUP_META[it.groupKey]; ctx.font = `700 ${compact ? 8.5 : 9.5}px ${fontFam}`; tagW = ctx.measureText(gm.shortTag).width + 18; }
    ctx.fillStyle = th.ink1; ctx.font = `700 ${compact ? 11.8 : 13.8}px ${fontFam}`; ctx.textAlign = 'left'; ctx.fillText(fitCanvasText(ctx, it.label, Math.max(54, trackX - 6 - tagW - (x + 43))), x + 43, midY + 0.5);
    if (showTag && gm) { const tw = ctx.measureText(gm.shortTag).width + 10, thTag = compact ? 14 : 16; fillStrokeCard(ctx, trackX - tw - 7, midY - thTag / 2, tw, thTag, 3, getWorkloadItemColor(gm, th), null, 0); drawUnifiedBarText(ctx, gm.shortTag, trackX - tw / 2 - 7, midY + 0.5, compact ? 8.5 : 9.5, fontFam, th); }
    fillStrokeCard(ctx, trackX, ry, trackW, barThick, 5, th.rowTrackBg, null, 0);
    const fillW = Math.max(6, Math.round((it.hours / maxH) * trackW)); fillStrokeCard(ctx, trackX, ry, fillW, barThick, 5, col, null, 0);
    const pctTxt = `${it.shareOfActivityPct.toFixed(1)}%`;
    if (fillW >= 54) drawUnifiedBarText(ctx, pctTxt, trackX + fillW / 2, midY + 0.5, compact ? 10.5 : 12, fontFam, th);
    else { ctx.fillStyle = th.ink2; ctx.font = `700 11.5px ${fontFam}`; ctx.textAlign = 'left'; ctx.fillText(pctTxt, trackX + fillW + 7, midY + 0.5); }
    ctx.fillStyle = th.ink1; ctx.font = `700 ${compact ? 11.8 : 13.6}px ${fontFam}`; ctx.textAlign = 'right'; ctx.fillText(`${formatWorkloadHoursVal(it.hours)}h (${it.daysEquiv.toFixed(1)}日 / 日${it.dailyShortHM})`, x + w, midY + 0.5);
  });
}

function drawWorkloadSummaryTableSection(ctx, x, y, w, h, d, th, compact) {
  const fontFam = '"Inter", "Noto Sans JP", sans-serif';
  drawWorkloadSectionTitle(ctx, x, y, w, '年間・1日換算 サマリー表', `基準：${d.spanDays.toLocaleString()}日`, th, compact);
  const tblTop = y + (compact ? 25 : 32), hdrRowH = compact ? 24 : 30, noteAreaH = compact ? 22 : 30;
  const totalRows = d.activityItems.length + 1 + 1 + d.privateCustomItems.length + 1, rowH = Math.max(compact ? 24 : 38, Math.floor((h - (tblTop - y) - hdrRowH - noteAreaH) / totalRows));
  const colItemX = x + 6, colHoursR = x + Math.round(w * 0.45), colDaysR = x + Math.round(w * 0.63), colPctR = x + Math.round(w * 0.79), colDailyR = x + w - 6;
  const isAnnual = !d.isAll && !d.isMulti && d.endM === 12;
  fillStrokeCard(ctx, x, tblTop, w, hdrRowH, 4, th.badgeBg, null, 0); ctx.fillStyle = th.badgeText; ctx.font = `700 ${compact ? 11 : 12.5}px ${fontFam}`; ctx.textBaseline = 'middle';
  const hMid = tblTop + hdrRowH / 2 + 0.5; ctx.textAlign = 'left'; ctx.fillText('項目', colItemX + 4, hMid); ctx.textAlign = 'right';
  ctx.fillText(isAnnual ? '年間時間' : '期間時間', colHoursR, hMid); ctx.fillText(isAnnual ? '年換算(日)' : '日数換算', colDaysR, hMid); ctx.fillText('割合', colPctR, hMid); ctx.fillText('1日換算', colDailyR, hMid);
  let curY = tblTop + hdrRowH; const fontPx = compact ? 12 : 14.8;
  const drawRow = (cfg, hiBg = null, isBold = false) => {
    if (hiBg) { ctx.fillStyle = hiBg; ctx.fillRect(x, curY, w, rowH); }
    ctx.strokeStyle = th.gridLine; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, Math.round(curY + rowH) + 0.5); ctx.lineTo(x + w, Math.round(curY + rowH) + 0.5); ctx.stroke();
    const midY = curY + rowH / 2 + 0.5; if (cfg.dotColor) fillStrokeCard(ctx, colItemX + 2, midY - 6, 11, 11, 3, cfg.dotColor, null, 0);
    ctx.fillStyle = cfg.textColor || th.ink1; ctx.font = `${isBold ? '800' : '700'} ${fontPx}px ${fontFam}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const lx = cfg.dotColor ? colItemX + 20 : colItemX + 4; ctx.fillText(fitCanvasText(ctx, cfg.label, Math.max(70, colHoursR - 74 - lx)), lx, midY);
    ctx.textAlign = 'right'; ctx.fillText(`${formatWorkloadHoursVal(cfg.hours)}h`, colHoursR, midY); ctx.fillText(cfg.daysText, colDaysR, midY); ctx.fillText(cfg.pctText, colPctR, midY); ctx.fillText(cfg.dailyText, colDailyR, midY); curY += rowH;
  };
  d.activityItems.forEach(it => drawRow({ dotColor: getWorkloadItemColor(it, th), label: it.label, hours: it.hours, daysText: `${it.daysEquiv.toFixed(1)}日`, pctText: `${it.pct.toFixed(1)}%`, dailyText: it.dailyHM }));
  drawRow({ label: '活動・制作 合計', hours: d.activityTotalHours, daysText: `${d.activityDaysEquiv.toFixed(1)}日`, pctText: `${d.activityPct.toFixed(1)}%`, dailyText: d.activityDailyHM, textColor: th.isDark ? '#f3e8ff' : '#581c87' }, th.isDark ? 'rgba(168,85,247,0.22)' : '#f3e8ff', true);
  drawRow({ dotColor: getWorkloadItemColor(d.sleepItem, th), label: d.sleepItem.label, hours: d.sleepItem.hours, daysText: `${d.sleepItem.daysEquiv.toFixed(1)}日`, pctText: `${d.sleepItem.pct.toFixed(1)}%`, dailyText: d.sleepItem.dailyHM });
  d.privateCustomItems.forEach(pi => drawRow({ dotColor: getWorkloadItemColor(pi, th), label: `${pi.label}（私生活）`, hours: pi.hours, daysText: `${pi.daysEquiv.toFixed(1)}日`, pctText: `${pi.pct.toFixed(1)}%`, dailyText: pi.dailyHM }));
  if (!d.isOverflow) drawRow({ dotColor: getWorkloadItemColor(d.remainItem, th), label: d.remainItem.label, hours: d.remainItem.hours, daysText: `${d.remainItem.daysEquiv.toFixed(1)}日`, pctText: `${d.remainItem.pct.toFixed(1)}%`, dailyText: d.remainItem.dailyHM });
  else drawRow({ dotColor: '#e11d48', label: '⚡ 24h オーバー分', hours: d.overHours, daysText: `+${d.overDaysEquiv.toFixed(1)}日`, pctText: `+${d.overPct.toFixed(1)}%`, dailyText: `+${d.overDailyHM}`, textColor: th.isDark ? '#fecdd3' : '#be123c' }, th.isDark ? 'rgba(244,63,94,0.22)' : '#ffe4e6', true);
  ctx.fillStyle = th.mutedInk; ctx.font = `600 ${compact ? 9.5 : 10.5}px ${fontFam}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(fitCanvasText(ctx, '※配信は実測時間、他は設定時間に基づく試算値。オリジナル曲・カバー曲はFull動画とリリース収録曲を重複統合して算出。', w), x, curY + 7);
}

function drawWrappedWorkloadCanvas(canvas, d) {
  const th = buildWorkloadCanvasTheme(FLAT_RESULT_THEMES[wrappedTheme === 'dark' ? 'dark' : 'light']);
  const fontFam = '"Inter", "Noto Sans JP", sans-serif', isLandscape = wrappedLayout === 'landscape', W = isLandscape ? 1920 : 1080, H = isLandscape ? 1080 : 1350;
  canvas.width = W; canvas.height = H; const ctx = canvas.getContext('2d'); ctx.fillStyle = th.pageBg; ctx.fillRect(0, 0, W, H);
  const pad = isLandscape ? 40 : 32, hdrH = isLandscape ? 56 : 50, yVal = wrappedYearValue || selectedYear;
  const periodHeading = d.isAll ? '全期間' : (d.isMulti ? formatYearSpecLabel(yVal, false) : (d.endM < 12 ? `${yVal}年 1〜${d.endM}月` : `${yVal}年`));
  ctx.fillStyle = th.headerTitle; ctx.font = `700 ${isLandscape ? 25 : 21}px ${fontFam}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(`${periodHeading} 作業量・時間換算 Report`, pad, hdrH / 2 + 2);
  ctx.fillStyle = th.headerSub; ctx.font = `700 ${isLandscape ? 12.5 : 11}px ${fontFam}`; ctx.textAlign = 'right'; ctx.fillText('YUKIMI ACTIVITY WORKLOAD & TIME SHARE', W - pad, hdrH / 2 + 2);
  ctx.strokeStyle = th.divider; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pad, hdrH + 0.5); ctx.lineTo(W - pad, hdrH + 0.5); ctx.stroke();

  const isAnnualUnit = workloadHighlightUnit === 'annual', hasPriv = d.privateCustomTotalHours > 0, lifeTotalHours = d.sleepItem.hours + d.privateCustomTotalHours, lifeTotalPct = d.sleepItem.pct + d.privateCustomPct, privNamesStr = d.privateCustomItems.map(pi => pi.shortLabel).join('・');
  const kpis = [
    { label: '活動・制作（睡眠・私生活除）', color: th.isDark ? '#a855f7' : '#9333ea', val: isAnnualUnit ? formatWorkloadHoursVal(d.activityTotalHours) : d.activityDailyHM, unit: isAnnualUnit ? '時間' : '/ 日', badge: `${d.activityPct.toFixed(1)}%`, badgeBg: th.badgeBg, badgeFg: th.badgeText, sub1: isAnnualUnit ? `1日平均 ${d.activityDailyHM}（丸${d.activityDaysEquiv.toFixed(1)}日分）` : `年間 ${formatWorkloadHoursVal(d.activityTotalHours)}h（丸${d.activityDaysEquiv.toFixed(1)}日分）`, sub2: `基準 ${d.spanDays.toLocaleString()}日（${d.periodTotalHours.toLocaleString()}h）` },
    { label: hasPriv ? '睡眠＋私生活' : '睡眠時間', color: '#6366f1', val: isAnnualUnit ? formatWorkloadHoursVal(lifeTotalHours) : formatDailyMinutesJa(lifeTotalHours, d.spanDays, true), unit: isAnnualUnit ? '時間' : '/ 日', badge: `${lifeTotalPct.toFixed(1)}%`, badgeBg: th.badgeBg, badgeFg: th.badgeText, sub1: hasPriv ? `睡眠 ${formatWorkloadHoursVal(d.sleepItem.hours)}h ＋ ${privNamesStr} ${formatWorkloadHoursVal(d.privateCustomTotalHours)}h` : `1日平均 ${d.sleepItem.dailyHM}（${formatParamNum(d.params.sleepPerDay)}h/日）`, sub2: hasPriv ? `1日計 ${formatDailyMinutesJa(lifeTotalHours, d.spanDays, true)}` : `丸${d.sleepItem.daysEquiv.toFixed(1)}日分` },
    d.isOverflow ? { label: '24時間枠 オーバー分', color: '#f43f5e', val: isAnnualUnit ? `+${formatWorkloadHoursVal(d.overHours)}` : `+${d.overDailyHM}`, unit: isAnnualUnit ? '時間' : '/ 日', badge: `計 ${d.usedPct.toFixed(1)}%`, badgeBg: th.isDark ? '#4c1d2e' : '#ffe4e6', badgeFg: th.isDark ? '#fda4af' : '#be123c', sub1: '並行作業ゾーン（残り自由 0h）', sub2: isAnnualUnit ? `1日 +${d.overDailyHM} 超過` : `期間 +${formatWorkloadHoursVal(d.overHours)}h 超過` } : { label: '残り自由時間', color: th.isDark ? '#2dd4bf' : '#0d9488', val: isAnnualUnit ? formatWorkloadHoursVal(d.remainHours) : d.remainItem.dailyHM, unit: isAnnualUnit ? '時間' : '/ 日', badge: `${d.remainPct.toFixed(1)}%`, badgeBg: th.isDark ? '#132e2b' : '#ccfbf1', badgeFg: th.isDark ? '#5eead4' : '#0f766e', sub1: isAnnualUnit ? `1日平均 ${d.remainItem.dailyHM}（丸${d.remainItem.daysEquiv.toFixed(1)}日分）` : `年間 ${formatWorkloadHoursVal(d.remainHours)}h（丸${d.remainItem.daysEquiv.toFixed(1)}日分）`, sub2: hasPriv ? '睡眠・私生活以外の自由時間' : '食事・移動・休息などの自由時間' }
  ];

  const contentW = W - pad * 2, kpiTopY = hdrH + 13, kpiGap = 24, kpiColW = (contentW - kpiGap * 2) / 3;
  let kpiBottomY = 0; kpis.forEach((k, idx) => { kpiBottomY = Math.max(kpiBottomY, drawResultKpiBlock(ctx, pad + idx * (kpiColW + kpiGap), kpiTopY, kpiColW, k, th, !isLandscape)); });
  const gridTop = Math.round(kpiBottomY + 18), footDivY = H - 32 + 0.5, availH = footDivY - gridTop - 10;

  if (isLandscape) {
    const colPad = 22, leftW = Math.round((contentW - colPad * 2) * 0.64), divX = Math.round(pad + leftW + colPad) + 0.5, rightX = divX + colPad, rightW = W - pad - rightX, topLeftH = 304, rowPad = 16, midLeftY = Math.round(gridTop + topLeftH + rowPad) + 0.5, botLeftY = midLeftY + rowPad;
    drawWorkload24hGroupedSection(ctx, pad, gridTop, leftW, topLeftH, d, th, false);
    drawWorkloadActivityRankingSection(ctx, pad, botLeftY, leftW, footDivY - 10 - botLeftY, d, th, false);
    drawWorkloadSummaryTableSection(ctx, rightX, gridTop, rightW, availH, d, th, false);
    ctx.strokeStyle = th.divider; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(divX, gridTop); ctx.lineTo(divX, footDivY - 8); ctx.moveTo(pad, midLeftY); ctx.lineTo(divX - 10, midLeftY); ctx.moveTo(pad, footDivY); ctx.lineTo(W - pad, footDivY); ctx.stroke();
  } else {
    const sec1H = 232, padY = 10, divY1 = Math.round(gridTop + sec1H + padY) + 0.5, sec2Y = divY1 + padY, sec2H = 315, divY2 = Math.round(sec2Y + sec2H + padY) + 0.5, sec3Y = divY2 + padY;
    drawWorkload24hGroupedSection(ctx, pad, gridTop, contentW, sec1H, d, th, true);
    drawWorkloadActivityRankingSection(ctx, pad, sec2Y, contentW, sec2H, d, th, true);
    drawWorkloadSummaryTableSection(ctx, pad, sec3Y, contentW, footDivY - 8 - sec3Y, d, th, true);
    ctx.strokeStyle = th.divider; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pad, divY1); ctx.lineTo(W - pad, divY1); ctx.moveTo(pad, divY2); ctx.lineTo(W - pad, divY2); ctx.moveTo(pad, footDivY); ctx.lineTo(W - pad, footDivY); ctx.stroke();
  }
  ctx.fillStyle = th.mutedInk; ctx.font = `600 11px ${fontFam}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(new Date().toISOString().slice(0, 10).replace(/-/g, '/'), W - pad, (footDivY + H) / 2);
}
function renderWrappedWorkloadPage(canvas) { const d = collectWrappedWorkloadData(wrappedYearValue || selectedYear, wrappedEndMonth); syncWorkloadHighlightUnitButtons(); renderWorkloadSimBarUI(d); drawWrappedWorkloadCanvas(canvas, d); }
