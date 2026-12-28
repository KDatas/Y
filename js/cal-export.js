// =========================================================================
// 22. 月間カレンダー 活動Report画像（PNG）／テキスト書き出し (v142)
//     - 月間カレンダーの表示中フィルター・検索状態をそのまま反映
//     - 画像出力：カレンダー型 ／ 一覧型（ともに右上の分類バッジ集計をON/OFF切替可）
//     - デフォルト見出し：「YYYY年M月 活動Report」
// =========================================================================
let calExpMode = 'image';        // 'image' | 'text'
let calExpImgLayout = 'grid';    // 'grid' (カレンダー) | 'list' (一覧)
let calExpTheme = 'light';       // 'light' | 'dark'
let calExpTextFormat = 'chrono'; // 'chrono' | 'daily_sns' | 'category'
let calExpShowTime = true;
let calExpShowSummary = true;
let calExpShowCatTag = true;
let calExpYear = new Date().getFullYear();
let calExpMonth = new Date().getMonth() + 1;

const CAL_EXP_MONTH_EN = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
];

const CAL_EXP_THEMES = {
  light: {
    bg: '#f8f7fc',
    cardBg: '#ffffff',
    cardBorder: '#dfd6f7',
    cellBorder: '#ebe6f7',
    hatchBg: '#f2eff9',
    sunBg: '#fff5f7',
    satBg: '#f4f9ff',
    headerBg: '#634b9e',
    headerFg: '#ffffff',
    headerSub: 'rgba(255, 255, 255, 0.92)',
    dowBg: '#f3effc',
    dowFg: '#4c1d95',
    textMain: '#181526',
    textSub: '#475569',
    textMuted: '#94a3b8',
    sunText: '#dc2626',
    satText: '#0284c7'
  },
  dark: {
    bg: '#0e0c18',
    cardBg: '#181429',
    cardBorder: '#352b59',
    cellBorder: '#2a2246',
    hatchBg: '#120f20',
    sunBg: 'rgba(244, 63, 94, 0.09)',
    satBg: 'rgba(56, 189, 248, 0.08)',
    headerBg: '#241944',
    headerFg: '#ffffff',
    headerSub: 'rgba(237, 233, 254, 0.90)',
    dowBg: '#221a3d',
    dowFg: '#f3e8ff',
    textMain: '#f8fafc',
    textSub: '#cbd5e1',
    textMuted: '#64748b',
    sunText: '#fda4af',
    satText: '#7dd3fc'
  }
};

function getCalExportFilteredMonthItems(year, month) {
  const rawYear = typeof getAutoCalYearRawItems === 'function' ? getAutoCalYearRawItems(year) : [];
  const filteredYear = typeof filterAutoCalItems === 'function' ? filterAutoCalItems(rawYear) : rawYear;
  return filteredYear
    .filter(it => it && Number(it.year) === Number(year) && Number(it.month) === Number(month) && !it.isExcluded)
    .slice()
    .sort((a, b) => {
      if (a.day !== b.day) return a.day - b.day;
      const prio = x => x.source === 'record' ? 0 : (x.source === 'release' ? 1 : (x.source === 'notice' ? 2 : 3));
      const pA = prio(a), pB = prio(b);
      if (pA !== pB) return pA - pB;
      return String(a.sortKey || '').localeCompare(String(b.sortKey || ''));
    });
}

function getCalExportActiveFilterLabel() {
  const qVal = (document.getElementById('autoCalSearchInput')?.value || '').trim();
  const hiddenBase = typeof autoCalHiddenBaseCats !== 'undefined' ? Array.from(autoCalHiddenBaseCats) : [];
  const fineOff =
    (typeof autoCalHiddenStreamTags !== 'undefined' ? autoCalHiddenStreamTags.size : 0) +
    (typeof autoCalHiddenEventTypes !== 'undefined' ? autoCalHiddenEventTypes.size : 0) +
    (typeof autoCalHiddenVideoTypes !== 'undefined' ? autoCalHiddenVideoTypes.size : 0) +
    (typeof autoCalHiddenReleaseTypes !== 'undefined' ? autoCalHiddenReleaseTypes.size : 0) +
    (typeof autoCalHiddenYoutubeChannels !== 'undefined' ? autoCalHiddenYoutubeChannels.size : 0);

  const parts = [];
  if (qVal) parts.push(`検索「${qVal}」`);
  if (hiddenBase.length > 0 || fineOff > 0) {
    const shownCats = (typeof AUTO_CAL_BASE_CATS !== 'undefined' ? AUTO_CAL_BASE_CATS : [])
      .filter(c => !autoCalHiddenBaseCats.has(c.key))
      .map(c => c.label);
    if (shownCats.length > 0 && shownCats.length <= 5) {
      parts.push(`表示: ${shownCats.join('・')}`);
    } else {
      parts.push(`${hiddenBase.length + fineOff}分類OFF反映`);
    }
  }
  return parts.length ? parts.join(' ／ ') : '全カテゴリ表示';
}

function extractCalExpItemTime(it) {
  if (!it || !it.raw) return '';
  if (it.source === 'stream') {
    const ds = String(it.raw.dateStr || '');
    return ds.includes(' ') ? ds.split(' ')[1] : '';
  }
  if (it.source === 'full' || it.source === 'short' || it.source === 'youtube') {
    return typeof extractVideoTimePart === 'function' ? extractVideoTimePart(it.raw) : '';
  }
  if (it.source === 'record' || it.source === 'notice') {
    return String(it.raw.time || '').trim();
  }
  return '';
}

function resolveCalExpItemVisual(it, darkTheme) {
  const base = (it && typeof AUTO_CAL_BASE_CAT_MAP !== 'undefined' && AUTO_CAL_BASE_CAT_MAP[it.baseCat])
    || { label: '活動', badge: '活動', color: '#7c5cc4', lightBg: '#f4f0ff', darkBg: 'rgba(139, 92, 246, 0.22)' };
  const hasCustomNotice = it && it.source === 'notice' && it.color && it.color !== base.color;
  const lineAccent = hasCustomNotice ? it.color : ((darkTheme && base.darkColor) ? base.darkColor : base.color);
  const badgeBg = hasCustomNotice
    ? it.color
    : (darkTheme ? (base.badgeBgDark || lineAccent) : (base.badgeBgLight || base.color));
  const autoFg = typeof getContrastBadgeFgColor === 'function' ? getContrastBadgeFgColor(badgeBg) : '#ffffff';
  const badgeFg = hasCustomNotice
    ? autoFg
    : (darkTheme ? (base.badgeFgDark || autoFg) : (base.badgeFgLight || autoFg));
  const chipBg = darkTheme ? (base.darkBg || 'rgba(139, 92, 246, 0.20)') : (base.lightBg || '#f5f3ff');
  return {
    badge: (it && it.badgeLabel) || base.badge,
    accent: badgeBg,
    lineAccent,
    badgeFg,
    chipBg
  };
}

function openCalExportModal() {
  calExpYear = typeof autoCalYear === 'number' ? autoCalYear : new Date().getFullYear();
  calExpMonth = typeof autoCalMonth === 'number' ? autoCalMonth : (new Date().getMonth() + 1);
  calExpTheme = (typeof isDarkMode === 'function' && isDarkMode()) ? 'dark' : 'light';
  const modal = document.getElementById('calExportModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  syncCalExportControlsUI();
  renderCalExportOutput();
}

function closeCalExportModal() {
  const modal = document.getElementById('calExportModal');
  if (modal) modal.classList.add('hidden');
}

function calExpChangeMonth(delta) {
  calExpMonth += delta;
  if (calExpMonth < 1) {
    calExpMonth = 12;
    calExpYear -= 1;
  } else if (calExpMonth > 12) {
    calExpMonth = 1;
    calExpYear += 1;
  }
  if (typeof autoCalFetchHolidays === 'function') {
    autoCalFetchHolidays(calExpYear);
  }
  syncCalExportControlsUI();
  renderCalExportOutput();
}

function setCalExpMode(mode) {
  calExpMode = mode === 'text' ? 'text' : 'image';
  syncCalExportControlsUI();
  renderCalExportOutput();
}

function setCalExpImgLayout(layout) {
  calExpImgLayout = layout === 'list' ? 'list' : 'grid';
  syncCalExportControlsUI();
  renderCalExportOutput();
}

function setCalExpTheme(theme) {
  calExpTheme = theme === 'dark' ? 'dark' : 'light';
  syncCalExportControlsUI();
  renderCalExportOutput();
}

function setCalExpTextFormat(fmt) {
  calExpTextFormat = ['chrono', 'daily_sns', 'category'].includes(fmt) ? fmt : 'chrono';
  syncCalExportControlsUI();
  renderCalExportOutput();
}

function toggleCalExpOption(key, checked) {
  if (key === 'time') calExpShowTime = !!checked;
  else if (key === 'summary') calExpShowSummary = !!checked;
  else if (key === 'catTag') calExpShowCatTag = !!checked;
  renderCalExportOutput();
}

function syncCalExportControlsUI() {
  const isImg = calExpMode === 'image';
  const mLbl = document.getElementById('calExpMonthLabel');
  if (mLbl) mLbl.textContent = `${calExpYear}年${calExpMonth}月`;

  const fBadge = document.getElementById('calExpFilterStatusBadge');
  if (fBadge) fBadge.textContent = getCalExportActiveFilterLabel();

  ['image', 'text'].forEach(m => {
    const b = document.getElementById(`calExpModeBtn-${m}`);
    if (b) b.className = calExpMode === m ? 'seg-btn-on' : 'seg-btn-off';
  });
  ['grid', 'list'].forEach(l => {
    const b = document.getElementById(`calExpLayoutBtn-${l}`);
    if (b) b.className = calExpImgLayout === l ? 'seg-btn-on' : 'seg-btn-off';
  });
  ['light', 'dark'].forEach(t => {
    const b = document.getElementById(`calExpThemeBtn-${t}`);
    if (b) b.className = calExpTheme === t ? 'seg-btn-on' : 'seg-btn-off';
  });
  ['chrono', 'daily_sns', 'category'].forEach(f => {
    const b = document.getElementById(`calExpTxtFmtBtn-${f}`);
    if (b) b.className = calExpTextFormat === f ? 'seg-sm-on' : 'seg-sm-off';
  });

  const setHide = (id, flag) => {
    const node = document.getElementById(id);
    if (node) node.classList.toggle('hidden', !!flag);
  };
  setHide('calExpImageControls', !isImg);
  setHide('calExpTextControls', isImg);
  setHide('calExpImageActionBtns', !isImg);
  setHide('calExpTextActionBtns', isImg);
  setHide('calExpImagePreviewWrap', !isImg);
  setHide('calExpTextPreviewWrap', isImg);

  const chkTime = document.getElementById('calExpOptTime');
  const chkTag = document.getElementById('calExpOptCatTag');
  const chkSum = document.getElementById('calExpOptSummary');
  if (chkTime) chkTime.checked = calExpShowTime;
  if (chkTag) chkTag.checked = calExpShowCatTag;
  if (chkSum) chkSum.checked = calExpShowSummary;
}

function calExpRoundRect(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function calExpTruncateText(ctx, text, maxWidth) {
  const s = String(text || '');
  if (!s || maxWidth <= 8) return '';
  if (ctx.measureText(s).width <= maxWidth) return s;
  let lo = 0, hi = s.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(s.slice(0, mid) + '…').width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? (s.slice(0, lo) + '…') : '';
}

function buildCalExpSummaryParts(items) {
  const parts = [];
  (typeof AUTO_CAL_BASE_CATS !== 'undefined' ? AUTO_CAL_BASE_CATS : []).forEach(c => {
    const cnt = items.filter(it => it.baseCat === c.key).length;
    if (cnt > 0) {
      parts.push({ label: c.label, count: cnt, cat: c });
    }
  });
  return parts;
}

// カレンダー型・一覧型 共通：ヘッダー描画 ＋ 右上の分類集計バッジ（チェックON時のみ描画・折返し対応）
function prepareAndDrawCalExpHeader(ctx, opts) {
  const { W, padX, year, month, mainTitle, subInfo, summaryParts, showSummary, dark, th, fontStack, measureOnly } = opts;
  ctx.font = `900 42px ${fontStack}`;
  const monthNumStr = `${month}月`;
  const mNumW = ctx.measureText(monthNumStr).width;

  const titleStartX = padX + mNumW + 18;
  ctx.font = `800 22px ${fontStack}`;
  const mainTitleW = ctx.measureText(mainTitle).width;
  ctx.font = `600 13px ${fontStack}`;
  const subInfoW = ctx.measureText(subInfo).width;

  const leftUsedRightX = titleStartX + Math.min(Math.max(mainTitleW, subInfoW), W * 0.46);
  const availBadgeMaxW = Math.max(240, W - padX - leftUsedRightX - 24);

  const badgeRows = [];
  if (showSummary && summaryParts.length > 0) {
    ctx.font = `700 12.5px ${fontStack}`;
    const gapX = 8;
    let curRow = [];
    let curRowW = 0;
    summaryParts.forEach(sp => {
      const txt = `${sp.label} ${sp.count}`;
      const bw = Math.ceil(ctx.measureText(txt).width + 18);
      if (curRow.length > 0 && (curRowW + gapX + bw) > availBadgeMaxW) {
        badgeRows.push(curRow);
        curRow = [];
        curRowW = 0;
      }
      curRow.push({ sp, txt, bw });
      curRowW += (curRow.length > 1 ? gapX : 0) + bw;
    });
    if (curRow.length > 0) badgeRows.push(curRow);
  }

  const headerH = badgeRows.length >= 2 ? (104 + (badgeRows.length - 1) * 28) : 102;
  if (measureOnly) {
    return { headerH, badgeRows, leftMaxTitleW: W - padX - titleStartX - (badgeRows.length ? availBadgeMaxW * 0.6 : 0) };
  }

  ctx.fillStyle = th.headerBg;
  ctx.fillRect(0, 0, W, headerH);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = th.headerFg;
  ctx.font = `900 42px ${fontStack}`;
  ctx.fillText(monthNumStr, padX, headerH / 2 + 1);

  const maxTitleDrawW = badgeRows.length > 0
    ? Math.max(200, W - padX - availBadgeMaxW - titleStartX - 12)
    : (W - padX - titleStartX);

  ctx.font = `800 22px ${fontStack}`;
  ctx.fillStyle = th.headerFg;
  ctx.fillText(calExpTruncateText(ctx, mainTitle, maxTitleDrawW), titleStartX, headerH / 2 - 11);

  ctx.font = `600 13px ${fontStack}`;
  ctx.fillStyle = th.headerSub;
  ctx.fillText(calExpTruncateText(ctx, subInfo, maxTitleDrawW), titleStartX, headerH / 2 + 16);

  if (badgeRows.length > 0) {
    const pillH = 26;
    const gapX = 8;
    const gapY = 7;
    const totalPillsH = badgeRows.length * pillH + (badgeRows.length - 1) * gapY;
    let startY = (headerH - totalPillsH) / 2;

    ctx.font = `700 12.5px ${fontStack}`;
    badgeRows.forEach(row => {
      const rowTotalW = row.reduce((acc, item, idx) => acc + item.bw + (idx > 0 ? gapX : 0), 0);
      let bx = W - padX - rowTotalW;
      row.forEach(item => {
        const col = dark
          ? (item.sp.cat.badgeBgDark || item.sp.cat.darkColor || item.sp.cat.color)
          : (item.sp.cat.badgeBgLight || item.sp.cat.color);
        const autoFg = typeof getContrastBadgeFgColor === 'function' ? getContrastBadgeFgColor(col) : '#ffffff';
        const fg = dark ? (item.sp.cat.badgeFgDark || autoFg) : (item.sp.cat.badgeFgLight || autoFg);
        calExpRoundRect(ctx, bx, startY, item.bw, pillH, 6);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.fillStyle = fg;
        ctx.fillText(item.txt, bx + 9, startY + pillH / 2 + 0.5);
        bx += item.bw + gapX;
      });
      startY += pillH + gapY;
    });
  }

  return { headerH };
}

function renderCalExportCanvas(year, month, items) {
  const canvas = document.getElementById('calExportCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dark = calExpTheme === 'dark';
  const th = dark ? CAL_EXP_THEMES.dark : CAL_EXP_THEMES.light;
  const customTitle = cleanSingleLineField(document.getElementById('calExpCustomTitleInput')?.value || '');
  const mainTitle = customTitle || `${year}年${month}月 活動Report`;
  const summaryParts = buildCalExpSummaryParts(items);
  const dows = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const dowsJa = ['日', '月', '火', '水', '木', '金', '土'];
  const fontStack = "'Inter', 'Noto Sans JP', sans-serif";

  const byDay = new Map();
  items.forEach(it => {
    if (!byDay.has(it.day)) byDay.set(it.day, []);
    byDay.get(it.day).push(it);
  });

  if (calExpImgLayout === 'grid') {
    const W = 1600;
    const padX = 36;
    const dowH = 38;
    const footerH = 26;
    const subInfo = `${CAL_EXP_MONTH_EN[month - 1]} ${year} ／ ${getCalExportActiveFilterLabel()}${calExpShowSummary ? `（計${items.length}件）` : ''}`;
    const hdrMeasure = prepareAndDrawCalExpHeader(ctx, {
      W, padX, year, month, mainTitle, subInfo, summaryParts,
      showSummary: calExpShowSummary, dark, th, fontStack, measureOnly: true
    });
    const headerH = hdrMeasure.headerH;

    const firstDow = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const weekCount = Math.ceil((firstDow + daysInMonth) / 7);
    const gridW = W - padX * 2;
    const colW = gridW / 7;
    const maxItemsPerCell = 7;
    const itemRowH = 26;
    const itemGap = 4;

    const weekHeights = [];
    for (let w = 0; w < weekCount; w++) {
      let maxVisInWeek = 2;
      for (let dCol = 0; dCol < 7; dCol++) {
        const cellIdx = w * 7 + dCol;
        const dNum = cellIdx - firstDow + 1;
        if (dNum >= 1 && dNum <= daysInMonth) {
          const cnt = (byDay.get(dNum) || []).length;
          const vis = cnt > maxItemsPerCell ? maxItemsPerCell : cnt;
          if (vis > maxVisInWeek) maxVisInWeek = vis;
        }
      }
      const cellH = Math.max(122, 38 + maxVisInWeek * (itemRowH + itemGap) + 10);
      weekHeights.push(cellH);
    }

    const totalGridH = weekHeights.reduce((a, b) => a + b, 0);
    const H = headerH + 18 + dowH + totalGridH + footerH;

    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, W, H);

    prepareAndDrawCalExpHeader(ctx, {
      W, padX, year, month, mainTitle, subInfo, summaryParts,
      showSummary: calExpShowSummary, dark, th, fontStack, measureOnly: false
    });

    const cardTop = headerH + 16;
    const cardH = dowH + totalGridH;
    calExpRoundRect(ctx, padX, cardTop, gridW, cardH, 12);
    ctx.fillStyle = th.cardBg;
    ctx.fill();
    ctx.save();
    ctx.clip();

    ctx.fillStyle = th.dowBg;
    ctx.fillRect(padX, cardTop, gridW, dowH);
    for (let c = 0; c < 7; c++) {
      const cx = padX + c * colW;
      ctx.fillStyle = c === 0 ? th.sunText : (c === 6 ? th.satText : th.dowFg);
      ctx.font = `800 13px ${fontStack}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${dowsJa[c]}  ${dows[c]}`, cx + colW / 2, cardTop + dowH / 2 + 0.5);
    }
    ctx.textAlign = 'left';

    let curY = cardTop + dowH;
    for (let w = 0; w < weekCount; w++) {
      const rH = weekHeights[w];
      for (let c = 0; c < 7; c++) {
        const cx = padX + c * colW;
        const cellIdx = w * 7 + c;
        const dNum = cellIdx - firstDow + 1;
        const inMonth = dNum >= 1 && dNum <= daysInMonth;

        if (!inMonth) {
          ctx.fillStyle = th.hatchBg;
          ctx.fillRect(cx, curY, colW, rH);
        } else {
          const mm = String(month).padStart(2, '0');
          const dd = String(dNum).padStart(2, '0');
          const dateKey = `${year}-${mm}-${dd}`;
          const holName = (typeof autoCalHolidays !== 'undefined' && autoCalHolidays[dateKey]) || '';
          const isSunOrHol = c === 0 || !!holName;
          const isSat = !isSunOrHol && c === 6;

          if (isSunOrHol) {
            ctx.fillStyle = th.sunBg;
            ctx.fillRect(cx, curY, colW, rH);
          } else if (isSat) {
            ctx.fillStyle = th.satBg;
            ctx.fillRect(cx, curY, colW, rH);
          }

          ctx.fillStyle = isSunOrHol ? th.sunText : (isSat ? th.satText : th.textMain);
          ctx.font = `900 15px ${fontStack}`;
          ctx.fillText(String(dNum), cx + 10, curY + 18);

          if (holName) {
            ctx.fillStyle = th.sunText;
            ctx.font = `700 10.5px ${fontStack}`;
            const holMaxW = colW - 44;
            const holFit = calExpTruncateText(ctx, holName, holMaxW);
            ctx.textAlign = 'right';
            ctx.fillText(holFit, cx + colW - 8, curY + 18);
            ctx.textAlign = 'left';
          }

          const dayItems = byDay.get(dNum) || [];
          const hasOverflow = dayItems.length > maxItemsPerCell;
          const visItems = hasOverflow ? dayItems.slice(0, maxItemsPerCell - 1) : dayItems;

          let iy = curY + 33;
          visItems.forEach(it => {
            const vis = resolveCalExpItemVisual(it, dark);
            const chipX = cx + 6;
            const chipW = colW - 12;

            calExpRoundRect(ctx, chipX, iy, chipW, itemRowH, 4);
            ctx.fillStyle = vis.chipBg;
            ctx.fill();

            ctx.fillStyle = vis.lineAccent || vis.accent;
            ctx.fillRect(chipX, iy, 3.5, itemRowH);

            let textLeftX = chipX + 8;
            if (calExpShowCatTag) {
              ctx.font = `800 10px ${fontStack}`;
              const bTxt = vis.badge;
              const bW = Math.min(64, ctx.measureText(bTxt).width + 10);
              calExpRoundRect(ctx, textLeftX, iy + 4.5, bW, 17, 3);
              ctx.fillStyle = vis.accent;
              ctx.fill();
              ctx.fillStyle = vis.badgeFg;
              ctx.fillText(calExpTruncateText(ctx, bTxt, bW - 6), textLeftX + 5, iy + itemRowH / 2 + 0.5);
              textLeftX += bW + 5;
            }

            const tm = calExpShowTime ? extractCalExpItemTime(it) : '';
            if (tm) {
              ctx.font = `700 10.5px ${fontStack}`;
              ctx.fillStyle = th.textSub;
              ctx.fillText(tm, textLeftX, iy + itemRowH / 2 + 0.5);
              textLeftX += ctx.measureText(tm).width + 5;
            }

            ctx.font = `700 11.5px ${fontStack}`;
            ctx.fillStyle = th.textMain;
            const cleanT = cleanSingleLineField(it.title || '(無題)');
            const availW = chipX + chipW - textLeftX - 5;
            ctx.fillText(calExpTruncateText(ctx, cleanT, availW), textLeftX, iy + itemRowH / 2 + 0.5);

            iy += itemRowH + itemGap;
          });

          if (hasOverflow) {
            const rem = dayItems.length - visItems.length;
            ctx.font = `800 11px ${fontStack}`;
            ctx.fillStyle = th.textSub;
            ctx.fillText(`＋ 他 ${rem}件`, cx + 12, iy + 12);
          }
        }

        ctx.strokeStyle = th.cellBorder;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx, curY, colW, rH);
      }
      curY += rH;
    }

    ctx.restore();
    calExpRoundRect(ctx, padX, cardTop, gridW, cardH, 12);
    ctx.strokeStyle = th.cardBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    return;
  }

  // Layout B: 一覧型（アクティブ日のみ整理・カレンダー型と同じく右上バッジ集計対応）
  const activeDays = Array.from(byDay.keys()).sort((a, b) => a - b);
  const useTwoCols = activeDays.length >= 10 || items.length >= 16;
  const W = useTwoCols ? 1440 : 1120;
  const padX = 36;
  const footerH = 24;
  const dayGapY = 10;
  const rowH = 30;
  const subInfo = `${CAL_EXP_MONTH_EN[month - 1]} ${year} ／ ${getCalExportActiveFilterLabel()}${calExpShowSummary ? `（計${items.length}件・${activeDays.length}日）` : ''}`;

  const hdrMeasure = prepareAndDrawCalExpHeader(ctx, {
    W, padX, year, month, mainTitle, subInfo, summaryParts,
    showSummary: calExpShowSummary, dark, th, fontStack, measureOnly: true
  });
  const headerH = hdrMeasure.headerH;

  const dayBlocks = activeDays.map(d => {
    const dayItems = byDay.get(d) || [];
    const blockH = Math.max(44, 14 + dayItems.length * (rowH + 4));
    return { day: d, dayItems, blockH };
  });

  let colBlocks = [dayBlocks, []];
  if (useTwoCols && dayBlocks.length > 1) {
    const totalBH = dayBlocks.reduce((acc, b) => acc + b.blockH + dayGapY, 0);
    let accH = 0;
    let splitIdx = Math.ceil(dayBlocks.length / 2);
    for (let i = 0; i < dayBlocks.length; i++) {
      accH += dayBlocks[i].blockH + dayGapY;
      if (accH >= totalBH / 2) {
        splitIdx = i + 1;
        break;
      }
    }
    colBlocks = [dayBlocks.slice(0, splitIdx), dayBlocks.slice(splitIdx)];
  }

  const colHeight = arr => arr.reduce((acc, b) => acc + b.blockH + dayGapY, 0);
  const bodyH = dayBlocks.length === 0
    ? 140
    : Math.max(colHeight(colBlocks[0]), colHeight(colBlocks[1])) + 10;
  const H = headerH + 20 + bodyH + footerH;

  canvas.width = W;
  canvas.height = H;

  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, W, H);

  prepareAndDrawCalExpHeader(ctx, {
    W, padX, year, month, mainTitle, subInfo, summaryParts,
    showSummary: calExpShowSummary, dark, th, fontStack, measureOnly: false
  });

  if (!dayBlocks.length) {
    ctx.fillStyle = th.textSub;
    ctx.font = `700 16px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText('表示条件に一致するこの月の活動データはありません', W / 2, headerH + 90);
    ctx.textAlign = 'left';
    return;
  }

  const colGap = 22;
  const singleColW = useTwoCols ? (W - padX * 2 - colGap) / 2 : (W - padX * 2);

  colBlocks.forEach((blocks, colIdx) => {
    if (!blocks.length) return;
    const baseX = padX + colIdx * (singleColW + colGap);
    let cy = headerH + 20;

    blocks.forEach(blk => {
      const dow = new Date(year, month - 1, blk.day).getDay();
      const mm = String(month).padStart(2, '0');
      const dd = String(blk.day).padStart(2, '0');
      const dateKey = `${year}-${mm}-${dd}`;
      const holName = (typeof autoCalHolidays !== 'undefined' && autoCalHolidays[dateKey]) || '';
      const isRed = dow === 0 || !!holName;
      const isBlue = !isRed && dow === 6;

      calExpRoundRect(ctx, baseX, cy, singleColW, blk.blockH, 10);
      ctx.fillStyle = th.cardBg;
      ctx.fill();
      ctx.strokeStyle = th.cardBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      const dateCol = isRed ? th.sunText : (isBlue ? th.satText : th.textMain);
      ctx.fillStyle = dateCol;
      ctx.font = `900 17px ${fontStack}`;
      ctx.fillText(`${mm}/${dd}`, baseX + 14, cy + 23);
      ctx.font = `800 12px ${fontStack}`;
      ctx.fillText(`(${dowsJa[dow]})`, baseX + 68, cy + 23);

      let ry = cy + 9;
      blk.dayItems.forEach(it => {
        const vis = resolveCalExpItemVisual(it, dark);
        let ix = baseX + 108;

        if (calExpShowTime) {
          const tm = extractCalExpItemTime(it);
          ctx.font = `700 12px ${fontStack}`;
          ctx.fillStyle = tm ? th.textSub : th.textMuted;
          ctx.fillText(tm || '--:--', ix, ry + rowH / 2);
          ix += 46;
        }

        if (calExpShowCatTag) {
          ctx.font = `800 11px ${fontStack}`;
          const bw = Math.min(76, ctx.measureText(vis.badge).width + 14);
          calExpRoundRect(ctx, ix, ry + 4, bw, 22, 4);
          ctx.fillStyle = vis.accent;
          ctx.fill();
          ctx.fillStyle = vis.badgeFg;
          ctx.fillText(calExpTruncateText(ctx, vis.badge, bw - 8), ix + 7, ry + rowH / 2 + 0.5);
          ix += bw + 8;
        }

        ctx.font = `700 13.5px ${fontStack}`;
        ctx.fillStyle = th.textMain;
        const cleanT = cleanSingleLineField(it.title || '(無題)');
        const maxTW = baseX + singleColW - ix - 14;
        ctx.fillText(calExpTruncateText(ctx, cleanT, maxTW), ix, ry + rowH / 2 + 0.5);

        ry += rowH + 4;
      });

      cy += blk.blockH + dayGapY;
    });
  });
}

function buildCalExportText(year, month, items) {
  const dows = ['日', '月', '火', '水', '木', '金', '土'];
  const customHeading = cleanSingleLineField(document.getElementById('calExpCustomTitleInput')?.value || '');
  const headerTitle = customHeading || `${year}年${month}月 活動Report`;
  const lines = [headerTitle];

  if (!items.length) {
    lines.push('（表示条件に一致する活動データはありません）');
    return lines.join('\n');
  }

  if (calExpTextFormat === 'category') {
    const catOrder = (typeof AUTO_CAL_BASE_CATS !== 'undefined' ? AUTO_CAL_BASE_CATS : []);
    catOrder.forEach(cat => {
      const grp = items.filter(it => it.baseCat === cat.key);
      if (!grp.length) return;
      lines.push('');
      lines.push(`■ ${cat.label}（${grp.length}件）`);
      grp.forEach(it => {
        const dow = dows[new Date(year, month - 1, it.day).getDay()];
        const mm = String(month).padStart(2, '0');
        const dd = String(it.day).padStart(2, '0');
        const tm = calExpShowTime ? extractCalExpItemTime(it) : '';
        const cleanT = cleanSingleLineField(it.title || '(無題)');
        lines.push(`・${mm}/${dd}(${dow})${tm ? ` ${tm}` : ''} ${cleanT}`);
      });
    });
  } else if (calExpTextFormat === 'daily_sns') {
    lines.push('');
    const byDay = new Map();
    items.forEach(it => {
      if (!byDay.has(it.day)) byDay.set(it.day, []);
      byDay.get(it.day).push(it);
    });
    Array.from(byDay.keys()).sort((a, b) => a - b).forEach(d => {
      const dow = dows[new Date(year, month - 1, d).getDay()];
      const mm = String(month).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const dayList = byDay.get(d);
      const entriesStr = dayList.map(it => {
        const vis = resolveCalExpItemVisual(it, false);
        const tm = calExpShowTime ? extractCalExpItemTime(it) : '';
        const tagStr = calExpShowCatTag ? `[${vis.badge}]` : '';
        const cleanT = cleanSingleLineField(it.title || '(無題)');
        return [tm, tagStr, cleanT].filter(Boolean).join(' ');
      }).join(' ／ ');
      lines.push(`${mm}/${dd}(${dow}) ${entriesStr}`);
    });
  } else {
    lines.push('────────────────');
    items.forEach(it => {
      const dow = dows[new Date(year, month - 1, it.day).getDay()];
      const mm = String(month).padStart(2, '0');
      const dd = String(it.day).padStart(2, '0');
      const vis = resolveCalExpItemVisual(it, false);
      const tm = calExpShowTime ? extractCalExpItemTime(it) : '';
      const tagStr = calExpShowCatTag ? `[${vis.badge}]` : '';
      const cleanT = cleanSingleLineField(it.title || '(無題)');
      lines.push(`${mm}/${dd}(${dow})${tm ? ` ${tm}` : ''}${tagStr ? ` ${tagStr}` : ''} ${cleanT}`);
    });
  }

  if (calExpShowSummary) {
    const summaryParts = buildCalExpSummaryParts(items);
    if (summaryParts.length) {
      lines.push('');
      lines.push(`計${items.length}件（${summaryParts.map(p => `${p.label} ${p.count}`).join(' / ')}）`);
    }
  }
  return lines.join('\n');
}

function renderCalExportOutput() {
  const items = getCalExportFilteredMonthItems(calExpYear, calExpMonth);
  const cntEl = document.getElementById('calExpItemCountText');
  if (cntEl) cntEl.textContent = `${items.length}件`;

  if (calExpMode === 'image') {
    renderCalExportCanvas(calExpYear, calExpMonth, items);
  } else {
    const ta = document.getElementById('calExportTextarea');
    if (ta) ta.value = buildCalExportText(calExpYear, calExpMonth, items);
  }
}

function downloadCalExportPng() {
  const canvas = document.getElementById('calExportCanvas');
  if (!canvas) return;
  const mm = String(calExpMonth).padStart(2, '0');
  const suffix = calExpImgLayout === 'list' ? 'list' : 'calendar';
  const a = document.createElement('a');
  a.download = `yukimi-activity-report-${calExpYear}-${mm}-${suffix}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
  showToast(`${calExpYear}年${calExpMonth}月の活動Report画像を保存しました`);
}

async function copyCalExportImage() {
  const canvas = document.getElementById('calExportCanvas');
  if (!canvas) return;
  try {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      downloadCalExportPng();
      return;
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('PNG生成失敗');
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    showToast('活動Report画像をクリップボードにコピーしました');
  } catch (e) {
    console.warn('Image clipboard copy fallback:', e);
    downloadCalExportPng();
  }
}

async function copyCalExportText() {
  const ta = document.getElementById('calExportTextarea');
  const txt = ta ? ta.value : '';
  if (!txt) return;
  try {
    await navigator.clipboard.writeText(txt);
    showToast('活動Reportのテキストをコピーしました');
  } catch (e) {
    if (ta) {
      ta.select();
      document.execCommand('copy');
      showToast('活動Reportのテキストをコピーしました');
    }
  }
}

function downloadCalExportTxt() {
  const ta = document.getElementById('calExportTextarea');
  const txt = ta ? ta.value : '';
  if (!txt) return;
  const mm = String(calExpMonth).padStart(2, '0');
  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `yukimi-activity-report-${calExpYear}-${mm}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`${calExpYear}年${calExpMonth}月の活動Reportテキストを保存しました`);
}
