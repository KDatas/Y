// =========================================================================
// Result統合 月間カレンダー書き出し ＆ カレンダー「今日」ジャンプ連携 (v157)
// - Resultモーダル（#wrappedModal）内の3つ目のタブ「カレンダー」として統合
// - 画像出力比率：「可変」／「A4」／「16:9（ワイド 2880×1620px）」の3モード対応
// - PDF出力：カレンダー＝A4横 (297×210mm) 固定、一覧＝A4縦 (210×297mm) 固定（約10pt実寸設計）
// - カレンダータブ本体：「今日」ボタン（今日の日付へジャンプ＋セル強調＆スムーズスクロール）
// =========================================================================
(function () {
  let isWrappedSchedulePage = false;
  let calExpMode = 'image';          // 'image' | 'text'
  let calExpImgLayout = 'grid';      // 'grid' (カレンダー) | 'list' (一覧)
  let calExpTheme = 'light';         // 'light' | 'dark'
  let calExpPreviewSize = 'auto';    // 'auto' (可変サイズ) | 'a4' (A4固定) | '16_9' (16:9ワイド固定)
  let calExpTextFormat = 'chrono';   // 'chrono' | 'daily_sns' | 'category'
  let calExpYear = new Date().getFullYear();
  let calExpMonth = new Date().getMonth() + 1;
  let hasInitializedPeriodOnce = false;
  const calExpOpts = { time: true, catTag: true, summary: true };

  // ISO 216 A4 exact points (1 pt = 1/72 inch; 210mm = 595.28pt, 297mm = 841.89pt)
  const A4_SHORT_PT = 595.28;
  const A4_LONG_PT = 841.89;
  // Exact 16:9 widescreen logical dimensions (960 : 540 = 16 : 9 -> 2880x1620px at scale 3)
  const WIDE_16_9_W_PT = 960;
  const WIDE_16_9_H_PT = 540;

  const SCALE_PREVIEW = 2.5;            // 16:9 preview = 2400x1350px (exact integer 16:9)
  const SCALE_EXPORT_300DPI = 300 / 72; // 4.1666667 -> 2480 x 3508 px on A4
  const SCALE_EXPORT_16_9 = 3.0;        // 2880 x 1620 px (exact integer 16:9)

  const MONTH_EN_NAMES = [
    '', 'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];
  const DOW_JA = ['日', '月', '火', '水', '木', '金', '土'];
  const DOW_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  const CAL_EXP_PALETTES = {
    light: {
      pageBg: '#ffffff',
      pageGapBg: '#e2e8f0',
      headerBg: '#f8f9fc',
      headerBorder: '#e2e8f0',
      headerBrandBar: '#6d28d9',
      headerMonthFg: '#0f172a',
      headerFg: '#0f172a',
      headerSub: '#64748b',
      dowBarBg: '#f5f7fb',
      outCellBg: '#fafbfd',
      sunCellBg: 'rgba(225, 29, 72, 0.022)',
      satCellBg: 'rgba(2, 132, 199, 0.020)',
      gridLine: '#e5e9f2',
      gridStrongLine: '#cbd5e1',
      rowLine: '#eceff5',
      colDivider: '#dfe4ee',
      textMain: '#1e293b',
      textDate: '#1e293b',
      textDow: '#64748b',
      textTime: '#64748b',
      textTimeDash: 'rgba(148, 163, 184, 0.45)',
      textMuted: '#64748b',
      sunText: '#dc2626',
      sunSubText: '#e11d48',
      satText: '#0284c7',
      satSubText: '#0369a1',
      titleWeight: '600',
      itemStripAlpha: 0.065
    },
    dark: {
      pageBg: '#141720',
      pageGapBg: '#0b0d13',
      headerBg: '#1a1e2a',
      headerBorder: '#2a3042',
      headerBrandBar: '#8b5cf6',
      headerMonthFg: '#f8fafc',
      headerFg: '#f1f5f9',
      headerSub: '#8b95a9',
      dowBarBg: '#191d28',
      outCellBg: '#10131b',
      sunCellBg: 'rgba(248, 113, 113, 0.032)',
      satCellBg: 'rgba(96, 165, 250, 0.028)',
      gridLine: '#23293a',
      gridStrongLine: '#30384e',
      rowLine: '#222736',
      colDivider: '#293042',
      textMain: '#e2e6f0',
      textDate: '#e2e8f0',
      textDow: '#8b95a9',
      textTime: '#8b95a9',
      textTimeDash: 'rgba(148, 163, 184, 0.24)',
      textMuted: '#8b95a9',
      sunText: '#f87171',
      sunSubText: '#fca5a5',
      satText: '#60a5fa',
      satSubText: '#93c5fd',
      titleWeight: '500',
      itemStripAlpha: 0.095
    }
  };

  const EXPORT_CAT_BADGE_THEMES = {
    chat: {
      light: { accent: '#059669', fg: '#065f46', bgA: 0.10, bdA: 0.24 },
      dark:  { accent: '#10b981', fg: '#6ee7b7', bgA: 0.14, bdA: 0.30 }
    },
    game: {
      light: { accent: '#0891b2', fg: '#155e75', bgA: 0.10, bdA: 0.24 },
      dark:  { accent: '#06b6d4', fg: '#67e8f9', bgA: 0.14, bdA: 0.30 }
    },
    singing: {
      light: { accent: '#d97706', fg: '#92400e', bgA: 0.12, bdA: 0.27 },
      dark:  { accent: '#f59e0b', fg: '#fcd34d', bgA: 0.14, bdA: 0.32 }
    },
    project: {
      light: { accent: '#db2777', fg: '#9d174d', bgA: 0.10, bdA: 0.24 },
      dark:  { accent: '#ec4899', fg: '#f9a8d4', bgA: 0.14, bdA: 0.30 }
    },
    full: {
      light: { accent: '#7c3aed', fg: '#5b21b6', bgA: 0.10, bdA: 0.25 },
      dark:  { accent: '#8b5cf6', fg: '#c4b5fd', bgA: 0.16, bdA: 0.34 }
    },
    short: {
      light: { accent: '#2563eb', fg: '#1e40af', bgA: 0.10, bdA: 0.25 },
      dark:  { accent: '#3b82f6', fg: '#93c5fd', bgA: 0.15, bdA: 0.32 }
    },
    event: {
      light: { accent: '#e11d48', fg: '#9f1239', bgA: 0.10, bdA: 0.25 },
      dark:  { accent: '#f43f5e', fg: '#fda4af', bgA: 0.15, bdA: 0.32 }
    },
    release: {
      light: { accent: '#c026d3', fg: '#86198f', bgA: 0.10, bdA: 0.25 },
      dark:  { accent: '#d946ef', fg: '#f0abfc', bgA: 0.15, bdA: 0.32 }
    },
    youtube: {
      light: { accent: '#475569', fg: '#334155', bgA: 0.09, bdA: 0.22 },
      dark:  { accent: '#94a3b8', fg: '#cbd5e1', bgA: 0.14, bdA: 0.28 }
    },
    record: {
      light: { accent: '#b45309', fg: '#78350f', bgA: 0.11, bdA: 0.26 },
      dark:  { accent: '#eab308', fg: '#fde047', bgA: 0.14, bdA: 0.30 }
    },
    notice: {
      light: { accent: '#64748b', fg: '#475569', bgA: 0.10, bdA: 0.22 },
      dark:  { accent: '#94a3b8', fg: '#cbd5e1', bgA: 0.13, bdA: 0.26 }
    }
  };

  function el(id) {
    return document.getElementById(id);
  }

  function hexToRgbTuple(hex) {
    const m = String(hex || '').trim().match(/^#?([0-9a-fA-F]{6})$/);
    if (!m) return [124, 92, 196];
    return [
      parseInt(m[1].slice(0, 2), 16),
      parseInt(m[1].slice(2, 4), 16),
      parseInt(m[1].slice(4, 6), 16)
    ];
  }

  function hexToRgba(hex, alpha) {
    const [r, g, b] = hexToRgbTuple(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function mixHexWithWhiteOrBlack(hex, toWhiteRatio) {
    const [r, g, b] = hexToRgbTuple(hex);
    if (toWhiteRatio >= 0) {
      return `rgb(${Math.round(r + (255 - r) * toWhiteRatio)}, ${Math.round(g + (255 - g) * toWhiteRatio)}, ${Math.round(b + (255 - b) * toWhiteRatio)})`;
    }
    const k = 1 + toWhiteRatio;
    return `rgb(${Math.round(r * k)}, ${Math.round(g * k)}, ${Math.round(b * k)})`;
  }

  // -------------------------------------------------------------------------
  // 祝日名解決（API取得済み autoCalHolidays ＋ オフライン日本の祝日・振替休日・国民の休日算出）
  // -------------------------------------------------------------------------
  const _fallbackJpHolidaysCache = {};

  function getFallbackJpHolidaysForYear(year) {
    const y = Number(year);
    if (!Number.isFinite(y) || y < 1980 || y > 2099) return {};
    if (_fallbackJpHolidaysCache[y]) return _fallbackJpHolidaysCache[y];

    const hols = {};
    const fmtKey = (m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const nthMonday = (m, n) => {
      const firstDow = new Date(y, m - 1, 1).getDay();
      const offset = (1 - firstDow + 7) % 7;
      return 1 + offset + (n - 1) * 7;
    };

    hols[fmtKey(1, 1)] = '元日';
    hols[fmtKey(1, nthMonday(1, 2))] = '成人の日';
    hols[fmtKey(2, 11)] = '建国記念の日';
    if (y >= 2020) hols[fmtKey(2, 23)] = '天皇誕生日';
    else if (y <= 2018) hols[fmtKey(12, 23)] = '天皇誕生日';

    const vernalD = Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
    hols[fmtKey(3, vernalD)] = '春分の日';

    hols[fmtKey(4, 29)] = '昭和の日';
    hols[fmtKey(5, 3)] = '憲法記念日';
    hols[fmtKey(5, 4)] = 'みどりの日';
    hols[fmtKey(5, 5)] = 'こどもの日';

    if (y === 2020) {
      hols[fmtKey(7, 23)] = '海の日';
      hols[fmtKey(7, 24)] = 'スポーツの日';
      hols[fmtKey(8, 10)] = '山の日';
    } else if (y === 2021) {
      hols[fmtKey(7, 22)] = '海の日';
      hols[fmtKey(7, 23)] = 'スポーツの日';
      hols[fmtKey(8, 8)] = '山の日';
    } else {
      hols[fmtKey(7, nthMonday(7, 3))] = '海の日';
      if (y >= 2016) hols[fmtKey(8, 11)] = '山の日';
      hols[fmtKey(10, nthMonday(10, 2))] = y >= 2020 ? 'スポーツの日' : '体育の日';
    }

    hols[fmtKey(9, nthMonday(9, 3))] = '敬老の日';
    const autumnD = Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
    hols[fmtKey(9, autumnD)] = '秋分の日';

    hols[fmtKey(11, 3)] = '文化の日';
    hols[fmtKey(11, 23)] = '勤労感謝の日';

    const baseKeys = new Set(Object.keys(hols));
    for (let m = 1; m <= 12; m++) {
      const dim = new Date(y, m, 0).getDate();
      for (let d = 1; d <= dim; d++) {
        const curKey = fmtKey(m, d);
        if (baseKeys.has(curKey)) continue;
        const dt = new Date(y, m - 1, d);
        if (dt.getDay() === 0) continue;
        const prevDt = new Date(y, m - 1, d - 1);
        const nextDt = new Date(y, m - 1, d + 1);
        const pKey = fmtKey(prevDt.getMonth() + 1, prevDt.getDate());
        const nKey = fmtKey(nextDt.getMonth() + 1, nextDt.getDate());
        if (prevDt.getFullYear() === y && nextDt.getFullYear() === y && baseKeys.has(pKey) && baseKeys.has(nKey)) {
          hols[curKey] = '国民の休日';
        }
      }
    }

    Array.from(baseKeys).sort().forEach(k => {
      const parts = k.split('-').map(Number);
      const dt = new Date(parts[0], parts[1] - 1, parts[2]);
      if (dt.getDay() === 0) {
        let step = 1;
        while (step <= 7) {
          const nxt = new Date(parts[0], parts[1] - 1, parts[2] + step);
          if (nxt.getFullYear() !== y) break;
          const nk = fmtKey(nxt.getMonth() + 1, nxt.getDate());
          if (!hols[nk]) {
            hols[nk] = '振替休日';
            break;
          }
          step += 1;
        }
      }
    });

    _fallbackJpHolidaysCache[y] = hols;
    return hols;
  }

  function resolveExportHolidayName(year, month, day) {
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (typeof autoCalHolidays !== 'undefined' && autoCalHolidays && autoCalHolidays[dateKey]) {
      return String(autoCalHolidays[dateKey]).trim();
    }
    const fb = getFallbackJpHolidaysForYear(year);
    return fb[dateKey] ? String(fb[dateKey]).trim() : '';
  }

  function drawSharpRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    if (rad === 0) {
      ctx.rect(x, y, w, h);
      return;
    }
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawTintedCategoryPill(ctx, x, y, w, h, radius, badgeSpec, fontPt) {
    drawSharpRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = badgeSpec.bg;
    ctx.fill();
    if (badgeSpec.border) {
      ctx.strokeStyle = badgeSpec.border;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    ctx.fillStyle = badgeSpec.fg;
    ctx.font = `700 ${fontPt}px "Inter", "Noto Sans JP", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeSpec.badgeText, x + w / 2, y + h / 2 + 0.3);
    ctx.textAlign = 'left';
  }

  function truncateCanvasText(ctx, text, maxW) {
    const s = String(text || '');
    if (!s || maxW <= 4) return '';
    if (ctx.measureText(s).width <= maxW) return s;
    const ell = '…';
    const ellW = ctx.measureText(ell).width;
    if (ellW >= maxW) return '';
    let lo = 0;
    let hi = s.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ctx.measureText(s.slice(0, mid)).width + ellW <= maxW) lo = mid;
      else hi = mid - 1;
    }
    return s.slice(0, lo) + ell;
  }

  function wrapCanvasTextLines(ctx, text, maxW, maxLines) {
    const s = String(text || '');
    if (!s || maxW <= 4 || maxLines <= 1) return [truncateCanvasText(ctx, s, maxW)];
    const lines = [];
    let rest = s;
    for (let lineIdx = 0; lineIdx < maxLines; lineIdx++) {
      if (!rest) break;
      if (lineIdx === maxLines - 1) {
        lines.push(truncateCanvasText(ctx, rest, maxW));
        break;
      }
      if (ctx.measureText(rest).width <= maxW) {
        lines.push(rest);
        break;
      }
      let lo = 1;
      let hi = rest.length;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (ctx.measureText(rest.slice(0, mid)).width <= maxW) lo = mid;
        else hi = mid - 1;
      }
      lines.push(rest.slice(0, lo));
      rest = rest.slice(lo).trimStart();
    }
    return lines.length ? lines : [''];
  }

  function extractItemTimeHHMM(it) {
    if (!it) return '';
    if (it.source === 'stream') {
      const ds = String((it.raw && it.raw.dateStr) || '');
      return ds.includes(' ') ? ds.split(/\s+/)[1].slice(0, 5) : '';
    }
    if (it.source === 'full' || it.source === 'short' || it.source === 'youtube') {
      return (it.raw && typeof extractVideoTimePart === 'function') ? extractVideoTimePart(it.raw) : '';
    }
    if (it.source === 'record' || it.source === 'notice') {
      return String((it.raw && it.raw.time) || '').trim().slice(0, 5);
    }
    return '';
  }

  function resolveCatThemeSpec(catKey, isDark, customHex) {
    if (customHex && /^#?[0-9a-fA-F]{6}$/.test(String(customHex).trim())) {
      const normHex = String(customHex).trim().startsWith('#') ? String(customHex).trim() : `#${String(customHex).trim()}`;
      return {
        accent: normHex,
        bg: hexToRgba(normHex, isDark ? 0.16 : 0.11),
        border: hexToRgba(normHex, isDark ? 0.34 : 0.26),
        fg: isDark ? mixHexWithWhiteOrBlack(normHex, 0.48) : mixHexWithWhiteOrBlack(normHex, -0.35),
        barColor: isDark ? hexToRgba(normHex, 0.82) : hexToRgba(normHex, 0.78)
      };
    }
    const entry = EXPORT_CAT_BADGE_THEMES[catKey] || EXPORT_CAT_BADGE_THEMES.chat;
    const t = isDark ? entry.dark : entry.light;
    return {
      accent: t.accent,
      bg: hexToRgba(t.accent, t.bgA),
      border: hexToRgba(t.accent, t.bdA),
      fg: t.fg,
      barColor: hexToRgba(t.accent, isDark ? 0.78 : 0.75)
    };
  }

  function resolveExportBadgeColors(it, isDark) {
    const catKey = (it && it.baseCat) || 'chat';
    const base = (typeof AUTO_CAL_BASE_CAT_MAP !== 'undefined' && AUTO_CAL_BASE_CAT_MAP[catKey]) || {
      label: '雑談', badge: '雑談', color: '#059669'
    };
    const hasCustomNotice = it && it.source === 'notice' && it.color && it.color !== base.color;
    const spec = resolveCatThemeSpec(catKey, isDark, hasCustomNotice ? it.color : '');
    return {
      ...spec,
      badgeText: (it && it.badgeLabel) || base.badge || '活動',
      catLabel: base.label || '活動'
    };
  }

  function getCalExportFilterStatusText() {
    const qVal = (document.getElementById('autoCalSearchInput')?.value || '').trim();
    const baseOff = typeof autoCalHiddenBaseCats !== 'undefined' ? autoCalHiddenBaseCats.size : 0;
    const fineOff =
      (typeof autoCalHiddenStreamTags !== 'undefined' ? autoCalHiddenStreamTags.size : 0) +
      (typeof autoCalHiddenEventTypes !== 'undefined' ? autoCalHiddenEventTypes.size : 0) +
      (typeof autoCalHiddenVideoTypes !== 'undefined' ? autoCalHiddenVideoTypes.size : 0) +
      (typeof autoCalHiddenReleaseTypes !== 'undefined' ? autoCalHiddenReleaseTypes.size : 0) +
      (typeof autoCalHiddenYoutubeChannels !== 'undefined' ? autoCalHiddenYoutubeChannels.size : 0);

    if (baseOff === 0 && fineOff === 0 && !qVal) return '全カテゴリ表示';
    const parts = [];
    if (baseOff > 0 && typeof AUTO_CAL_BASE_CATS !== 'undefined') {
      const activeCats = AUTO_CAL_BASE_CATS.filter(c => !autoCalHiddenBaseCats.has(c.key)).map(c => c.label);
      if (activeCats.length > 0 && activeCats.length <= 4) parts.push(activeCats.join('・'));
      else parts.push('カテゴリ絞込');
    } else if (fineOff > 0) {
      parts.push('詳細絞込');
    }
    if (qVal) parts.push(`検索「${qVal}」`);
    return parts.join('＋') || 'フィルター適用中';
  }

  function getFilteredMonthItems(year, month) {
    if (typeof getAutoCalYearRawItems !== 'function') return [];
    const rawYear = getAutoCalYearRawItems(year);
    const filteredYear = typeof filterAutoCalItems === 'function' ? filterAutoCalItems(rawYear) : rawYear;
    const monthItems = filteredYear.filter(it => it && Number(it.year) === Number(year) && Number(it.month) === Number(month) && !it.isExcluded);

    monthItems.sort((a, b) => {
      if (a.day !== b.day) return a.day - b.day;
      const prio = x => x.source === 'record' ? 0 : (x.source === 'release' ? 1 : (x.source === 'notice' ? 2 : 3));
      const pA = prio(a);
      const pB = prio(b);
      if (pA !== pB) return pA - pB;
      return String(a.sortKey || '').localeCompare(String(b.sortKey || ''));
    });
    return monthItems;
  }

  function getEffectiveHeadingText() {
    const raw = (el('calExpCustomTitleInput')?.value || '').trim();
    return raw || '活動Report';
  }

  function buildSummaryBadgesData(items, isDark) {
    const counts = {};
    items.forEach(it => {
      const k = it.baseCat || 'chat';
      counts[k] = (counts[k] || 0) + 1;
    });
    const cats = typeof AUTO_CAL_BASE_CATS !== 'undefined' ? AUTO_CAL_BASE_CATS : [];
    const out = [];
    cats.forEach(c => {
      const cnt = counts[c.key] || 0;
      if (cnt <= 0) return;
      const spec = resolveCatThemeSpec(c.key, isDark, '');
      out.push({
        key: c.key,
        badgeText: `${c.badge || c.label} ${cnt}`,
        label: `${c.badge || c.label} ${cnt}`,
        rawLabel: c.label,
        count: cnt,
        bg: spec.bg,
        border: spec.border,
        fg: spec.fg
      });
    });
    return out;
  }

  // -------------------------------------------------------------------------
  // ヘッダー描画（物理 pt 単位：A4・16:9共通）
  // -------------------------------------------------------------------------
  function drawExportHeaderBarPt(ctx, offsetY, widthPt, headerHPt, year, month, items, activeDaysCount, pal, isDark, pageInfoText) {
    ctx.save();
    ctx.translate(0, offsetY);

    ctx.fillStyle = pal.headerBg;
    ctx.fillRect(0, 0, widthPt, headerHPt);

    ctx.strokeStyle = pal.headerBorder;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(0, headerHPt - 0.4);
    ctx.lineTo(widthPt, headerHPt - 0.4);
    ctx.stroke();

    const padX = 16;
    const barH = 26;
    const barY = (headerHPt - barH) / 2;
    drawSharpRoundedRect(ctx, padX, barY, 2.6, barH, 1.2);
    ctx.fillStyle = pal.headerBrandBar;
    ctx.fill();

    const monthX = padX + 9.5;
    const monthBig = `${month}月`;
    ctx.font = '800 22px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerMonthFg;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(monthBig, monthX, headerHPt / 2 + 0.8);
    const bigW = ctx.measureText(monthBig).width;

    const titleX = monthX + bigW + 11;
    const baseHeading = `${year}年${month}月 ${getEffectiveHeadingText()}`;
    const heading = pageInfoText ? `${baseHeading} (${pageInfoText})` : baseHeading;
    const filterTxt = getCalExportFilterStatusText();
    const subLine = `${MONTH_EN_NAMES[month] || ''} ${year}  ·  ${filterTxt}（計${items.length}件 / ${activeDaysCount}日）`;

    let rightReservedW = 0;
    if (calExpOpts.summary && items.length > 0) {
      const badges = buildSummaryBadgesData(items, isDark);
      const bFont = 8.4;
      ctx.font = `700 ${bFont}px "Inter", "Noto Sans JP", sans-serif`;
      const bPadX = 6;
      const bGap = 4;
      const bH = 15.2;
      const maxBadgesRowW = Math.max(180, widthPt * 0.49);

      const rows = [[]];
      let curRowW = 0;
      badges.forEach(b => {
        const bw = Math.ceil(ctx.measureText(b.label).width) + bPadX * 2;
        if (rows[rows.length - 1].length > 0 && curRowW + bGap + bw > maxBadgesRowW) {
          rows.push([{ ...b, bw }]);
          curRowW = bw;
        } else {
          rows[rows.length - 1].push({ ...b, bw });
          curRowW += (rows[rows.length - 1].length > 1 ? bGap : 0) + bw;
        }
      });

      const totalRowsH = rows.length * bH + (rows.length - 1) * 3.2;
      let curY = (headerHPt - totalRowsH) / 2;
      rows.forEach(row => {
        const rowW = row.reduce((acc, x) => acc + x.bw, 0) + (row.length - 1) * bGap;
        if (rowW > rightReservedW) rightReservedW = rowW;
        let curX = widthPt - padX - rowW;
        row.forEach(b => {
          drawTintedCategoryPill(ctx, curX, curY, b.bw, bH, 2.2, b, bFont);
          curX += b.bw + bGap;
        });
        curY += bH + 3.2;
      });
    }

    const maxTitleW = Math.max(120, widthPt - titleX - padX - (rightReservedW ? rightReservedW + 12 : 0));
    ctx.font = '700 13.8px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerFg;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(truncateCanvasText(ctx, heading, maxTitleW), titleX, headerHPt / 2 - 1.8);

    ctx.font = '500 8.5px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerSub;
    ctx.fillText(truncateCanvasText(ctx, subLine, maxTitleW), titleX, headerHPt / 2 + 11);

    ctx.restore();
  }

  // 連続する日程配列を numCols 段（1〜3段）へ高さが均等になるよう動的計画法で最適分割
  function partitionMeasuredDaysIntoCols(measuredDays, numCols) {
    const n = measuredDays.length;
    if (!n) return { columns: Array.from({ length: numCols }, () => []), maxColH: 120 };
    const k = Math.max(1, Math.min(numCols, n));
    if (k === 1) {
      const h = measuredDays.reduce((a, b) => a + b.blockH, 0);
      return { columns: [measuredDays], maxColH: Math.ceil(h) };
    }

    const prefix = new Array(n + 1).fill(0);
    for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + measuredDays[i].blockH;

    const INF = 1e12;
    const dpCost = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(INF));
    const dpPrev = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(0));
    dpCost[0][0] = 0;

    for (let c = 1; c <= k; c++) {
      for (let i = c; i <= n; i++) {
        let bestScore = INF;
        let bestActual = INF;
        let bestJ = c - 1;
        for (let j = c - 1; j < i; j++) {
          const prevMax = dpCost[c - 1][j];
          const segSum = prefix[i] - prefix[j];
          const actualMax = Math.max(prevMax, segSum);
          // 同程度なら左側の段がわずかに長くなる自然な分割を優先
          const tieScore = actualMax + (prevMax < segSum ? 0.6 : 0);
          if (tieScore < bestScore) {
            bestScore = tieScore;
            bestActual = actualMax;
            bestJ = j;
          }
        }
        dpCost[c][i] = bestActual;
        dpPrev[c][i] = bestJ;
      }
    }

    const columns = new Array(k);
    let cur = n;
    for (let c = k; c >= 1; c--) {
      const prev = dpPrev[c][cur];
      columns[c - 1] = measuredDays.slice(prev, cur);
      cur = prev;
    }
    return { columns, maxColH: Math.ceil(dpCost[k][n]) };
  }

  // -------------------------------------------------------------------------
  // 1) 一覧レイアウト描画（sizeMode: 'auto' | 'a4' | '16_9'）
  //    - 'a4'   : A4縦固定 (595.28 × 841.89 pt, 2段・本文約10pt)
  //    - '16_9' : 16:9ワイド固定 (960 × 540 pt, 件数に応じて2段または3段へ自動最適化・約10pt)
  //    - 'auto' : 可変サイズ (680 pt幅, 2段・10.2pt)
  // -------------------------------------------------------------------------
  function buildListSchedulePages(year, month, items, isDark, sizeMode, renderScale) {
    const pal = isDark ? CAL_EXP_PALETTES.dark : CAL_EXP_PALETTES.light;
    const mmStr = String(month).padStart(2, '0');
    const byDay = new Map();
    items.forEach(it => {
      if (!byDay.has(it.day)) byDay.set(it.day, []);
      byDay.get(it.day).push(it);
    });

    const activeDays = Array.from(byDay.keys()).sort((a, b) => a - b).map(d => {
      const ddStr = String(d).padStart(2, '0');
      const dow = new Date(year, month - 1, d).getDay();
      const holName = resolveExportHolidayName(year, month, d);
      return {
        day: d,
        ddStr,
        dow,
        holName,
        isSunOrHol: dow === 0 || !!holName,
        isSat: dow !== 0 && !holName && dow === 6,
        items: byDay.get(d)
      };
    });

    const isA4 = sizeMode === 'a4';
    const isWide = sizeMode === '16_9';
    const isFixedPage = isA4 || isWide;

    const widthPt = isWide ? WIDE_16_9_W_PT : (isA4 ? A4_SHORT_PT : 680);
    const fixedHeightPt = isWide ? WIDE_16_9_H_PT : A4_LONG_PT;
    const headerHPt = isWide ? 46 : 48;
    const padX = isWide ? 16 : (isA4 ? 15 : 18);
    const padTop = isWide ? 7 : 8;
    const padBottom = isWide ? 9 : 11;

    const measureCtx = document.createElement('canvas').getContext('2d');

    const computeUniformTagW = (tagFontPt) => {
      if (!calExpOpts.catTag) return 0;
      measureCtx.font = `700 ${tagFontPt}px "Inter", "Noto Sans JP", sans-serif`;
      let maxW = Math.round(tagFontPt * 3.9);
      items.forEach(it => {
        const lbl = resolveExportBadgeColors(it, isDark).badgeText;
        const w = Math.ceil(measureCtx.measureText(lbl).width) + 7.5;
        if (w > maxW) maxW = w;
      });
      return Math.min(Math.round(tagFontPt * 5.4), maxW);
    };

    const buildSpec = (numCols, titlePt, maxLines, dayPadY, itemGap) => {
      const effCols = activeDays.length <= 1 ? 1 : Math.min(numCols, activeDays.length);
      const colGap = effCols >= 3 ? 14 : (isWide ? 18 : (isA4 ? 15 : 20));
      const colW = effCols === 1
        ? (widthPt - padX * 2)
        : (widthPt - padX * 2 - colGap * (effCols - 1)) / effCols;

      const dateFont = Math.round(titlePt * 10) / 10;
      const timeFont = Math.max(8.2, Math.round((titlePt - 1.0) * 10) / 10);
      const tagFont = Math.max(7.6, Math.round((titlePt - 1.7) * 10) / 10);
      const dateColW = Math.round(dateFont * 4.75);
      const timeColW = calExpOpts.time ? Math.round(timeFont * 3.05) : 0;
      const uniformTagW = computeUniformTagW(tagFont);
      const tagAdvance = calExpOpts.catTag ? (uniformTagW + 6.5) : 6.5;
      const availTitleW = Math.max(40, colW - dateColW - timeColW - tagAdvance - 1);
      const singleRowH = Math.round((titlePt + 4.3) * 10) / 10;
      const lineLead = Math.round((titlePt * 1.22) * 10) / 10;
      return {
        numCols: effCols,
        colGap,
        colW,
        titleFont: titlePt,
        dateFont,
        timeFont,
        tagFont,
        maxLines,
        dayPadY,
        itemGap,
        dateColW,
        timeColW,
        uniformTagW,
        availTitleW,
        singleRowH,
        lineLead
      };
    };

    const measureDayBlock = (dEntry, spec) => {
      const holFont = Math.max(7.1, Math.round((spec.tagFont - 0.4) * 10) / 10);
      const holGapY = Math.round(spec.dateFont * 1.02 * 10) / 10;
      const firstRowH = spec.singleRowH;
      const holMinH = Math.ceil(firstRowH * 0.5 + holGapY + holFont * 0.6 + 0.5);

      measureCtx.font = `${pal.titleWeight} ${spec.titleFont}px "Noto Sans JP", "Inter", sans-serif`;
      let itemsH = 0;
      const preparedRows = dEntry.items.map((it, idx) => {
        const cleanT = typeof cleanSingleLineField === 'function'
          ? cleanSingleLineField(it.title || '(無題)')
          : String(it.title || '(無題)').trim();
        const lines = wrapCanvasTextLines(measureCtx, cleanT, spec.availTitleW, spec.maxLines);
        const rH = lines.length > 1
          ? (lines.length * spec.lineLead + 2.4)
          : spec.singleRowH;
        itemsH += rH + (idx > 0 ? spec.itemGap : 0);
        return { it, lines, rowH: rH };
      });
      const contentH = dEntry.holName ? Math.max(itemsH, holMinH) : itemsH;
      return {
        dEntry,
        preparedRows,
        blockH: spec.dayPadY * 2 + contentH,
        holFont,
        holGapY
      };
    };

    let chosenSpec;
    const pageSlices = []; // Array of { columns: measured[][], pageH: number }

    if (!isFixedPage) {
      chosenSpec = buildSpec(2, 10.2, 2, 5.2, 2.2);
      const measured = activeDays.map(d => measureDayBlock(d, chosenSpec));
      const part = partitionMeasuredDaysIntoCols(measured, chosenSpec.numCols);
      const pageH = Math.max(180, headerHPt + padTop + part.maxColH + padBottom);
      pageSlices.push({ columns: part.columns, pageH });
    } else {
      const availH = fixedHeightPt - headerHPt - padTop - padBottom;
      const candidates = isWide
        ? [
            // 16:9 ワイド：件数が少ない〜中程度ならゆったり2段(10.4〜10.0pt)、多い月は3段(10.2〜8.8pt)で1画面に美しく収容
            buildSpec(2, 10.4, 2, 4.8, 2.0),
            buildSpec(2, 10.0, 1, 4.2, 1.7),
            buildSpec(3, 10.2, 1, 4.4, 1.8),
            buildSpec(3, 10.0, 1, 4.0, 1.6),
            buildSpec(3, 9.6,  1, 3.4, 1.4),
            buildSpec(3, 9.2,  1, 2.9, 1.2),
            buildSpec(3, 8.8,  1, 2.5, 1.0)
          ]
        : [
            // A4縦：2段で約10pt（10.5〜9.2pt）を優先探索
            buildSpec(2, 10.5, 2, 5.2, 2.2),
            buildSpec(2, 10.0, 2, 4.4, 1.8),
            buildSpec(2, 10.4, 1, 5.0, 2.0),
            buildSpec(2, 10.0, 1, 4.2, 1.7),
            buildSpec(2, 9.6,  1, 3.6, 1.5),
            buildSpec(2, 9.2,  1, 3.0, 1.3)
          ];

      let fitted = null;
      for (let i = 0; i < candidates.length; i++) {
        const spCand = candidates[i];
        const measured = activeDays.map(d => measureDayBlock(d, spCand));
        const part = partitionMeasuredDaysIntoCols(measured, spCand.numCols);
        if (part.maxColH <= availH || !activeDays.length) {
          if (activeDays.length >= 6 && part.maxColH < availH * 0.78) {
            const maxDaysInCol = Math.max(...part.columns.map(c => c.length), 1);
            const extraPad = Math.min(3.4, (availH * 0.88 - part.maxColH) / Math.max(1, maxDaysInCol * 2));
            if (extraPad > 0.4) {
              const relaxed = buildSpec(spCand.numCols, spCand.titleFont, spCand.maxLines, Math.round((spCand.dayPadY + extraPad) * 10) / 10, spCand.itemGap);
              const m2 = activeDays.map(d => measureDayBlock(d, relaxed));
              const p2 = partitionMeasuredDaysIntoCols(m2, relaxed.numCols);
              if (p2.maxColH <= availH) {
                fitted = { spec: relaxed, part: p2 };
                break;
              }
            }
          }
          fitted = { spec: spCand, part };
          break;
        }
      }

      if (fitted) {
        chosenSpec = fitted.spec;
        pageSlices.push({ columns: fitted.part.columns, pageH: fixedHeightPt });
      } else {
        // 超高密度月のマルチページ分割フォールバック（文字サイズを潰さず次ページへ分割）
        const fallbackCols = isWide ? 3 : 2;
        chosenSpec = buildSpec(fallbackCols, isWide ? 9.4 : 9.8, 1, 3.6, 1.5);
        const allMeasured = activeDays.map(d => measureDayBlock(d, chosenSpec));
        let cursor = 0;
        while (cursor < allMeasured.length) {
          const colsForPage = [];
          for (let cIdx = 0; cIdx < chosenSpec.numCols; cIdx++) {
            const bucket = [];
            let hSum = 0;
            while (cursor < allMeasured.length && (hSum + allMeasured[cursor].blockH <= availH || (cIdx === 0 && bucket.length === 0))) {
              bucket.push(allMeasured[cursor]);
              hSum += allMeasured[cursor].blockH;
              cursor += 1;
            }
            colsForPage.push(bucket);
          }
          pageSlices.push({ columns: colsForPage, pageH: fixedHeightPt });
        }
      }
    }

    const totalPages = pageSlices.length;
    const pageCanvases = pageSlices.map((slice, pIdx) => {
      const c = document.createElement('canvas');
      c.width = Math.round(widthPt * renderScale);
      c.height = Math.round(slice.pageH * renderScale);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.scale(renderScale, renderScale);

      ctx.fillStyle = pal.pageBg;
      ctx.fillRect(0, 0, widthPt, slice.pageH);

      const pageBadge = totalPages > 1 ? `${pIdx + 1} / ${totalPages}` : '';
      drawExportHeaderBarPt(ctx, 0, widthPt, headerHPt, year, month, items, activeDays.length, pal, isDark, pageBadge);

      if (!activeDays.length) {
        ctx.font = '600 11px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = pal.textMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('条件に一致するこの月の活動データはありません', widthPt / 2, headerHPt + (slice.pageH - headerHPt) / 2);
        ctx.restore();
        return c;
      }

      const cols = slice.columns;
      const nonEmptyColCount = cols.filter(arr => arr && arr.length > 0).length;

      if (nonEmptyColCount >= 2) {
        const maxUsedH = Math.max(...cols.map(arr => (arr || []).reduce((a, b) => a + b.blockH, 0)));
        const divBottom = isFixedPage ? (slice.pageH - padBottom) : (headerHPt + padTop + maxUsedH);
        ctx.strokeStyle = pal.colDivider;
        ctx.lineWidth = 0.7;
        for (let dIdx = 1; dIdx < cols.length; dIdx++) {
          if (!cols[dIdx] || !cols[dIdx].length) continue;
          const divX = padX + dIdx * chosenSpec.colW + (dIdx - 0.5) * chosenSpec.colGap;
          ctx.beginPath();
          ctx.moveTo(divX, headerHPt + padTop);
          ctx.lineTo(divX, divBottom);
          ctx.stroke();
        }
      }

      cols.forEach((colMeasured, cIdx) => {
        if (!colMeasured || !colMeasured.length) return;
        const colX = padX + cIdx * (chosenSpec.colW + chosenSpec.colGap);
        let curY = headerHPt + padTop;

        ctx.strokeStyle = pal.rowLine;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(colX, curY);
        ctx.lineTo(colX + chosenSpec.colW, curY);
        ctx.stroke();

        colMeasured.forEach(mDay => {
          const dEntry = mDay.dEntry;
          const firstRowH = chosenSpec.singleRowH;
          const dateTextY = curY + chosenSpec.dayPadY + firstRowH / 2;
          const dateColor = dEntry.isSunOrHol ? pal.sunText : (dEntry.isSat ? pal.satText : pal.textDate);
          const dowColor = dEntry.isSunOrHol ? pal.sunSubText : (dEntry.isSat ? pal.satSubText : pal.textDow);

          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = dateColor;
          ctx.font = `700 ${chosenSpec.dateFont}px "Inter", "Noto Sans JP", sans-serif`;
          const mdTxt = `${mmStr}/${dEntry.ddStr}`;
          ctx.fillText(mdTxt, colX + 1, dateTextY);
          const mdW = ctx.measureText(mdTxt).width;

          ctx.fillStyle = dowColor;
          ctx.font = `600 ${Math.max(7.6, chosenSpec.dateFont - 1.5)}px "Inter", "Noto Sans JP", sans-serif`;
          ctx.fillText(`(${DOW_JA[dEntry.dow]})`, colX + 2.5 + mdW, dateTextY + 0.3);

          if (dEntry.holName) {
            ctx.font = `${isDark ? '500' : '600'} ${mDay.holFont}px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = pal.sunSubText;
            ctx.textBaseline = 'middle';
            ctx.fillText(
              truncateCanvasText(ctx, dEntry.holName, chosenSpec.dateColW - 4),
              colX + 1,
              dateTextY + mDay.holGapY
            );
          }

          let itemY = curY + chosenSpec.dayPadY;
          const itemStartX = colX + chosenSpec.dateColW;

          mDay.preparedRows.forEach(pRow => {
            const { it, lines, rowH } = pRow;
            const firstLineMidY = itemY + chosenSpec.singleRowH / 2;
            let curX = itemStartX;

            if (calExpOpts.time) {
              const tm = extractItemTimeHHMM(it);
              ctx.font = `500 ${chosenSpec.timeFont}px "Inter", monospace`;
              ctx.textBaseline = 'middle';
              if (tm) {
                ctx.fillStyle = pal.textTime;
                ctx.textAlign = 'left';
                ctx.fillText(tm, curX, firstLineMidY + 0.3);
              } else {
                ctx.fillStyle = pal.textTimeDash;
                ctx.textAlign = 'center';
                ctx.fillText('–', curX + (chosenSpec.timeColW - 5) / 2, firstLineMidY + 0.3);
                ctx.textAlign = 'left';
              }
              curX += chosenSpec.timeColW;
            }

            const bCol = resolveExportBadgeColors(it, isDark);
            if (calExpOpts.catTag) {
              const tagH = Math.min(chosenSpec.singleRowH - 1.8, Math.round((chosenSpec.tagFont + 4.4) * 10) / 10);
              const dispText = truncateCanvasText(ctx, bCol.badgeText, chosenSpec.uniformTagW - 4);
              drawTintedCategoryPill(
                ctx,
                curX,
                firstLineMidY - tagH / 2,
                chosenSpec.uniformTagW,
                tagH,
                2.0,
                { ...bCol, badgeText: dispText },
                chosenSpec.tagFont
              );
              curX += chosenSpec.uniformTagW + 6.5;
            } else {
              const barH = Math.max(8, chosenSpec.singleRowH - 4.5);
              ctx.fillStyle = bCol.barColor;
              ctx.fillRect(curX, firstLineMidY - barH / 2, 2.0, barH);
              curX += 6.5;
            }

            ctx.font = `${pal.titleWeight} ${chosenSpec.titleFont}px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = pal.textMain;
            if (lines.length === 1) {
              ctx.textBaseline = 'middle';
              ctx.fillText(lines[0], curX, firstLineMidY + 0.3);
            } else {
              ctx.textBaseline = 'top';
              const topPad = Math.max(1, (rowH - lines.length * chosenSpec.lineLead) / 2);
              lines.forEach((ln, lIdx) => {
                ctx.fillText(ln, curX, itemY + topPad + lIdx * chosenSpec.lineLead);
              });
            }

            itemY += rowH + chosenSpec.itemGap;
          });

          curY += mDay.blockH;

          ctx.strokeStyle = pal.rowLine;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(colX, curY);
          ctx.lineTo(colX + chosenSpec.colW, curY);
          ctx.stroke();
        });
      });

      ctx.restore();
      return c;
    });

    return pageCanvases;
  }

  // -------------------------------------------------------------------------
  // 2) 7曜カレンダーレイアウト描画（sizeMode: 'auto' | 'a4' | '16_9'）
  //    - 'a4'   : A4横固定 (841.89 × 595.28 pt)
  //    - '16_9' : 16:9ワイド固定 (960 × 540 pt -> 2880×1620px)
  //    - 'auto' : 可変サイズ (841.89 pt幅、縦は予定数に応じて自動伸縮)
  // -------------------------------------------------------------------------
  function buildGridSchedulePages(year, month, items, isDark, sizeMode, renderScale) {
    const pal = isDark ? CAL_EXP_PALETTES.dark : CAL_EXP_PALETTES.light;
    const firstDow = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const weekCount = Math.ceil((firstDow + daysInMonth) / 7);

    const byDay = new Map();
    items.forEach(it => {
      if (!byDay.has(it.day)) byDay.set(it.day, []);
      byDay.get(it.day).push(it);
    });
    const activeDaysCount = byDay.size;

    const isA4 = sizeMode === 'a4';
    const isWide = sizeMode === '16_9';
    const isFixedPage = isA4 || isWide;

    const widthPt = isWide ? WIDE_16_9_W_PT : A4_LONG_PT;
    const headerHPt = isWide ? 46 : 48;
    const padX = isWide ? 15 : 14;
    const padTop = isWide ? 5.5 : 6;
    const padBottom = isWide ? 8 : 9;
    const dowH = isWide ? 17.5 : 18;
    const gridW = widthPt - padX * 2;
    const cellW = gridW / 7;
    const dayHeadH = isWide ? 15.2 : 16;

    const maxItemsPerWeek = [];
    for (let w = 0; w < weekCount; w++) {
      let maxCnt = 0;
      for (let dIdx = 0; dIdx < 7; dIdx++) {
        const dayNum = w * 7 + dIdx - firstDow + 1;
        if (dayNum >= 1 && dayNum <= daysInMonth) {
          const cnt = (byDay.get(dayNum) || []).length;
          if (cnt > maxCnt) maxCnt = cnt;
        }
      }
      maxItemsPerWeek.push(maxCnt);
    }

    let weekHeights = [];
    let heightPt;

    if (isFixedPage) {
      heightPt = isWide ? WIDE_16_9_H_PT : A4_SHORT_PT;
      const availWeeksH = heightPt - headerHPt - padTop - dowH - padBottom;
      const rawWeights = maxItemsPerWeek.map(cnt => {
        if (cnt <= 1) return 66;
        if (cnt === 2) return 85;
        if (cnt === 3) return 102;
        return Math.min(134, 102 + (cnt - 3) * 14);
      });
      const weightSum = rawWeights.reduce((a, b) => a + b, 0) || 1;
      weekHeights = rawWeights.map(w => (w / weightSum) * availWeeksH);
    } else {
      weekHeights = maxItemsPerWeek.map(cnt => {
        if (cnt <= 2) return 96;
        return Math.min(250, dayHeadH + 8 + cnt * 27);
      });
      heightPt = headerHPt + padTop + dowH + weekHeights.reduce((a, b) => a + b, 0) + padBottom;
    }

    const c = document.createElement('canvas');
    c.width = Math.round(widthPt * renderScale);
    c.height = Math.round(heightPt * renderScale);
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.scale(renderScale, renderScale);

    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, widthPt, heightPt);
    drawExportHeaderBarPt(ctx, 0, widthPt, headerHPt, year, month, items, activeDaysCount, pal, isDark, '');

    const gridX = padX;
    const gridY = headerHPt + padTop;
    const totalWeeksH = weekHeights.reduce((a, b) => a + b, 0);
    const totalGridH = dowH + totalWeeksH;

    ctx.fillStyle = pal.dowBarBg;
    ctx.fillRect(gridX, gridY, gridW, dowH);

    for (let col = 0; col < 7; col++) {
      const cx = gridX + col * cellW + cellW / 2;
      ctx.font = '700 9px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = col === 0 ? pal.sunText : (col === 6 ? pal.satText : pal.textDow);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${DOW_JA[col]}  ${DOW_EN[col]}`, cx, gridY + dowH / 2 + 0.3);
    }
    ctx.textAlign = 'left';

    let curRowY = gridY + dowH;

    for (let w = 0; w < weekCount; w++) {
      const rowH = weekHeights[w];
      for (let col = 0; col < 7; col++) {
        const cellX = gridX + col * cellW;
        const dayNum = w * 7 + col - firstDow + 1;
        const inMonth = dayNum >= 1 && dayNum <= daysInMonth;

        if (!inMonth) {
          ctx.fillStyle = pal.outCellBg;
          ctx.fillRect(cellX, curRowY, cellW, rowH);
          continue;
        }

        const holName = resolveExportHolidayName(year, month, dayNum);
        const isRed = col === 0 || !!holName;
        const isBlue = !isRed && col === 6;

        if (isRed) {
          ctx.fillStyle = pal.sunCellBg;
          ctx.fillRect(cellX, curRowY, cellW, rowH);
        } else if (isBlue) {
          ctx.fillStyle = pal.satCellBg;
          ctx.fillRect(cellX, curRowY, cellW, rowH);
        }

        const numColor = isRed ? pal.sunText : (isBlue ? pal.satText : pal.textDate);
        ctx.font = '700 10.5px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = numColor;
        ctx.textBaseline = 'middle';
        ctx.fillText(String(dayNum), cellX + 4.5, curRowY + 8.6);

        if (holName) {
          const numW = ctx.measureText(String(dayNum)).width;
          ctx.font = `${isDark ? '500' : '600'} 8px "Noto Sans JP", sans-serif`;
          ctx.fillStyle = pal.sunSubText;
          ctx.textAlign = 'right';
          ctx.fillText(truncateCanvasText(ctx, holName, cellW - numW - 11), cellX + cellW - 4, curRowY + 8.6);
          ctx.textAlign = 'left';
        }

        const dayItems = byDay.get(dayNum) || [];
        if (!dayItems.length) continue;

        const availItemsH = rowH - dayHeadH - 2.2;
        const innerX = cellX + 3;
        const innerW = cellW - 6;

        const hasAnyMetaOpt = calExpOpts.catTag || calExpOpts.time;
        const canStackedTwoLine = dayItems.length <= 2 && availItemsH >= dayItems.length * (hasAnyMetaOpt ? 33.5 : 23.5);
        const canStackedOneLine = !canStackedTwoLine && dayItems.length <= 3 && availItemsH >= dayItems.length * (hasAnyMetaOpt ? 23.0 : 14.8);

        if (canStackedTwoLine || canStackedOneLine) {
          const titlePt = canStackedTwoLine ? 9.8 : 9.5;
          const lineLead = canStackedTwoLine ? 11.4 : 11.0;
          const maxWrap = canStackedTwoLine ? 2 : 1;
          let iy = curRowY + dayHeadH;

          for (let idx = 0; idx < dayItems.length; idx++) {
            const it = dayItems[idx];
            const bCol = resolveExportBadgeColors(it, isDark);
            const cleanT = typeof cleanSingleLineField === 'function'
              ? cleanSingleLineField(it.title || '(無題)')
              : String(it.title || '(無題)').trim();

            ctx.font = `${pal.titleWeight} ${titlePt}px "Noto Sans JP", "Inter", sans-serif`;
            const wrappedLines = wrapCanvasTextLines(ctx, cleanT, innerW - 7.5, maxWrap);
            const tm = calExpOpts.time ? extractItemTimeHHMM(it) : '';
            const hasMetaRow = calExpOpts.catTag || !!tm;
            const metaH = hasMetaRow ? 11.5 : 0;
            const itemH = metaH + wrappedLines.length * lineLead + 2.8;

            if (iy + itemH > curRowY + rowH - 1.2 && idx > 0) {
              const rem = dayItems.length - idx;
              ctx.font = '600 8.5px "Inter", "Noto Sans JP", sans-serif';
              ctx.fillStyle = pal.textMuted;
              ctx.textBaseline = 'top';
              ctx.fillText(`＋ 他 ${rem}件`, innerX + 4, iy + 1);
              break;
            }

            ctx.fillStyle = hexToRgba(bCol.accent, pal.itemStripAlpha);
            ctx.fillRect(innerX, iy, innerW, itemH - 1.2);
            ctx.fillStyle = bCol.barColor;
            ctx.fillRect(innerX, iy, 2.2, itemH - 1.2);

            let textY = iy + 1.3;
            if (hasMetaRow) {
              let mx = innerX + 5.2;
              if (calExpOpts.catTag) {
                const tagPt = 7.8;
                ctx.font = `700 ${tagPt}px "Inter", "Noto Sans JP", sans-serif`;
                const tw = Math.min(innerW - 10, Math.ceil(ctx.measureText(bCol.badgeText).width) + 6.5);
                drawTintedCategoryPill(ctx, mx, textY, tw, 10.6, 1.8, bCol, tagPt);
                mx += tw + 4;
              }
              if (tm && mx + 22 <= innerX + innerW) {
                ctx.font = '500 8.3px "Inter", monospace';
                ctx.fillStyle = pal.textTime;
                ctx.textBaseline = 'middle';
                ctx.fillText(tm, mx, textY + 5.5);
              }
              textY += 11.7;
            }

            ctx.font = `${pal.titleWeight} ${titlePt}px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = pal.textMain;
            ctx.textBaseline = 'top';
            wrappedLines.forEach((ln, lIdx) => {
              ctx.fillText(ln, innerX + 5.2, textY + lIdx * lineLead);
            });

            iy += itemH + 1.0;
          }
        } else {
          let slotH = Math.min(17.5, availItemsH / dayItems.length);
          let maxVis = dayItems.length;
          if (slotH < 13.0) {
            slotH = 13.2;
            maxVis = Math.max(1, Math.floor((availItemsH - 10.5) / slotH));
          }
          const titlePt = slotH >= 15.2 ? 9.4 : 8.9;
          const subPt = slotH >= 15.2 ? 8.0 : 7.5;
          let iy = curRowY + dayHeadH;

          for (let idx = 0; idx < Math.min(dayItems.length, maxVis); idx++) {
            const it = dayItems[idx];
            const bCol = resolveExportBadgeColors(it, isDark);
            const barH = slotH - 1.3;
            const midY = iy + barH / 2;

            ctx.fillStyle = hexToRgba(bCol.accent, pal.itemStripAlpha);
            ctx.fillRect(innerX, iy, innerW, barH);
            ctx.fillStyle = bCol.barColor;
            ctx.fillRect(innerX, iy, 2.0, barH);

            let cx = innerX + 4.5;
            if (calExpOpts.catTag) {
              ctx.font = `700 ${subPt}px "Inter", "Noto Sans JP", sans-serif`;
              const tw = Math.min(36, Math.ceil(ctx.measureText(bCol.badgeText).width) + 5.5);
              const th = Math.min(barH - 1.3, 10.6);
              const shortLbl = truncateCanvasText(ctx, bCol.badgeText, tw - 3);
              drawTintedCategoryPill(ctx, cx, midY - th / 2, tw, th, 1.5, { ...bCol, badgeText: shortLbl }, subPt);
              cx += tw + 3.2;
            }
            if (calExpOpts.time && (!calExpOpts.catTag || isWide)) {
              const tm = extractItemTimeHHMM(it);
              if (tm) {
                ctx.font = `500 ${subPt}px "Inter", monospace`;
                ctx.fillStyle = pal.textTime;
                ctx.textBaseline = 'middle';
                ctx.fillText(tm, cx, midY + 0.3);
                cx += Math.ceil(ctx.measureText('00:00').width) + 3;
              }
            }

            const cleanT = typeof cleanSingleLineField === 'function'
              ? cleanSingleLineField(it.title || '(無題)')
              : String(it.title || '(無題)').trim();
            ctx.font = `${pal.titleWeight} ${titlePt}px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = pal.textMain;
            ctx.textBaseline = 'middle';
            ctx.fillText(truncateCanvasText(ctx, cleanT, Math.max(16, innerX + innerW - cx - 1.5)), cx, midY + 0.3);

            iy += slotH;
          }

          if (dayItems.length > maxVis) {
            ctx.font = '600 8.2px "Inter", "Noto Sans JP", sans-serif';
            ctx.fillStyle = pal.textMuted;
            ctx.textBaseline = 'top';
            ctx.fillText(`＋ 他 ${dayItems.length - maxVis}件`, innerX + 4.5, iy + 0.4);
          }
        }
      }
      curRowY += rowH;
    }

    ctx.strokeStyle = pal.gridLine;
    ctx.lineWidth = 0.7;
    for (let col = 1; col < 7; col++) {
      const lx = gridX + col * cellW;
      ctx.beginPath();
      ctx.moveTo(lx, gridY);
      ctx.lineTo(lx, gridY + totalGridH);
      ctx.stroke();
    }
    let hy = gridY + dowH;
    for (let w = 0; w < weekCount; w++) {
      ctx.strokeStyle = w === 0 ? pal.gridStrongLine : pal.gridLine;
      ctx.beginPath();
      ctx.moveTo(gridX, hy);
      ctx.lineTo(gridX + gridW, hy);
      ctx.stroke();
      hy += weekHeights[w];
    }
    ctx.strokeStyle = pal.gridStrongLine;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(gridX, gridY, gridW, totalGridH);

    ctx.restore();
    return [c];
  }

  function buildSchedulePageCanvases(sizeMode, renderScale) {
    const items = getFilteredMonthItems(calExpYear, calExpMonth);
    const isDark = calExpTheme === 'dark';
    const effSize = ['auto', 'a4', '16_9'].includes(sizeMode) ? sizeMode : 'auto';
    if (calExpImgLayout === 'list') {
      return buildListSchedulePages(calExpYear, calExpMonth, items, isDark, effSize, renderScale);
    }
    return buildGridSchedulePages(calExpYear, calExpMonth, items, isDark, effSize, renderScale);
  }

  function compositePagesToCanvas(targetCanvas, pageCanvases, isDark) {
    if (!pageCanvases || !pageCanvases.length) return;
    if (pageCanvases.length === 1) {
      targetCanvas.width = pageCanvases[0].width;
      targetCanvas.height = pageCanvases[0].height;
      const ctx = targetCanvas.getContext('2d');
      ctx.drawImage(pageCanvases[0], 0, 0);
      return;
    }
    const gapPx = 28;
    const maxW = Math.max(...pageCanvases.map(c => c.width));
    const totH = pageCanvases.reduce((acc, c) => acc + c.height, 0) + gapPx * (pageCanvases.length - 1);
    targetCanvas.width = maxW;
    targetCanvas.height = totH;
    const ctx = targetCanvas.getContext('2d');
    ctx.fillStyle = isDark ? CAL_EXP_PALETTES.dark.pageGapBg : CAL_EXP_PALETTES.light.pageGapBg;
    ctx.fillRect(0, 0, maxW, totH);
    let y = 0;
    pageCanvases.forEach(pc => {
      ctx.drawImage(pc, Math.round((maxW - pc.width) / 2), y);
      y += pc.height + gapPx;
    });
  }

  // -------------------------------------------------------------------------
  // 3) テキスト書き出し生成
  // -------------------------------------------------------------------------
  function buildCalExportText(year, month, items) {
    const mm = String(month).padStart(2, '0');
    const activeDaySet = new Set(items.map(it => it.day));
    const heading = `${year}年${month}月 ${getEffectiveHeadingText()}`;
    const lines = [heading];

    if (calExpOpts.summary) {
      const badges = buildSummaryBadgesData(items, false);
      const sumParts = badges.map(b => `${b.rawLabel}:${b.count}`);
      lines.push(`計${items.length}件（活動日:${activeDaySet.size}日）${sumParts.length ? ` ／ ${sumParts.join(' · ')}` : ''}`);
    }
    lines.push('────────────────────────────────────────');

    if (!items.length) {
      lines.push('（該当する活動データはありません）');
      return lines.join('\n');
    }

    const formatItemPart = (it) => {
      const tm = calExpOpts.time ? extractItemTimeHHMM(it) : '';
      const tag = calExpOpts.catTag ? `[${resolveExportBadgeColors(it, false).badgeText}]` : '';
      const cleanT = typeof cleanSingleLineField === 'function'
        ? cleanSingleLineField(it.title || '(無題)')
        : String(it.title || '(無題)').trim();
      return [tm, tag, cleanT].filter(Boolean).join(' ');
    };

    if (calExpTextFormat === 'category') {
      const cats = typeof AUTO_CAL_BASE_CATS !== 'undefined' ? AUTO_CAL_BASE_CATS : [];
      cats.forEach(c => {
        const sub = items.filter(it => it.baseCat === c.key);
        if (!sub.length) return;
        lines.push(`\n■ ${c.label}（${sub.length}件）`);
        sub.forEach(it => {
          const dd = String(it.day).padStart(2, '0');
          const dow = DOW_JA[new Date(year, month - 1, it.day).getDay()];
          const tm = calExpOpts.time ? extractItemTimeHHMM(it) : '';
          const cleanT = typeof cleanSingleLineField === 'function' ? cleanSingleLineField(it.title || '(無題)') : String(it.title || '');
          lines.push(`  ${mm}/${dd}(${dow})${tm ? ` ${tm}` : ''}  ${cleanT}`);
        });
      });
      return lines.join('\n');
    }

    if (calExpTextFormat === 'daily_sns') {
      const byDay = new Map();
      items.forEach(it => {
        if (!byDay.has(it.day)) byDay.set(it.day, []);
        byDay.get(it.day).push(it);
      });
      Array.from(byDay.keys()).sort((a, b) => a - b).forEach(d => {
        const dd = String(d).padStart(2, '0');
        const dow = DOW_JA[new Date(year, month - 1, d).getDay()];
        const dItems = byDay.get(d);
        if (dItems.length === 1) {
          lines.push(`${mm}/${dd}(${dow}) ${formatItemPart(dItems[0])}`);
        } else {
          lines.push(`${mm}/${dd}(${dow})`);
          dItems.forEach(it => lines.push(`  ・${formatItemPart(it)}`));
        }
      });
      return lines.join('\n');
    }

    items.forEach(it => {
      const dd = String(it.day).padStart(2, '0');
      const dow = DOW_JA[new Date(year, month - 1, it.day).getDay()];
      const tm = calExpOpts.time ? (extractItemTimeHHMM(it) || '--:--') : '';
      const tag = calExpOpts.catTag ? `[${resolveExportBadgeColors(it, false).badgeText}]` : '';
      const cleanT = typeof cleanSingleLineField === 'function' ? cleanSingleLineField(it.title || '(無題)') : String(it.title || '');
      lines.push([`${mm}/${dd}(${dow})`, tm, tag, cleanT].filter(Boolean).join(' '));
    });
    return lines.join('\n');
  }

  // -------------------------------------------------------------------------
  // 4) 純JS シングル／マルチページ対応 A4 PDF 1.4 バイナリ生成（外部ライブラリ不要・300dpi）
  //    カレンダー = A4横 (297×210mm = 841.89×595.28pt)
  //    一覧       = A4縦 (210×297mm = 595.28×841.89pt)
  // -------------------------------------------------------------------------
  function dataUrlToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1] || '';
    const bin = atob(base64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function buildA4PdfBlobFromCanvases(pageCanvases, isLandscape) {
    const wPt = isLandscape ? '841.89' : '595.28';
    const hPt = isLandscape ? '595.28' : '841.89';
    const nPages = pageCanvases.length;
    const totalObjs = 3 + nPages * 3;
    const offsets = new Array(totalObjs).fill(0);
    const enc = new TextEncoder();
    const chunks = [];
    let byteLen = 0;

    const pushBytes = (u8) => {
      chunks.push(u8);
      byteLen += u8.byteLength;
    };
    const pushAscii = (str) => pushBytes(enc.encode(str));

    pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    offsets[1] = byteLen;
    pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    const kidsRef = Array.from({ length: nPages }, (_, i) => `${3 + i * 3} 0 R`).join(' ');
    offsets[2] = byteLen;
    pushAscii(`2 0 obj\n<< /Type /Pages /Kids [${kidsRef}] /Count ${nPages} >>\nendobj\n`);

    pageCanvases.forEach((canvas, idx) => {
      const jpegBytes = dataUrlToUint8Array(canvas.toDataURL('image/jpeg', 0.95));
      const pId = 3 + idx * 3;
      const imId = 4 + idx * 3;
      const cId = 5 + idx * 3;

      offsets[pId] = byteLen;
      pushAscii(
        `${pId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] ` +
        `/Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 ${imId} 0 R >> >> ` +
        `/Contents ${cId} 0 R >>\nendobj\n`
      );

      offsets[imId] = byteLen;
      pushAscii(
        `${imId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`
      );
      pushBytes(jpegBytes);
      pushAscii('\nendstream\nendobj\n');

      const contentBytes = enc.encode(`q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`);
      offsets[cId] = byteLen;
      pushAscii(`${cId} 0 obj\n<< /Length ${contentBytes.byteLength} >>\nstream\n`);
      pushBytes(contentBytes);
      pushAscii('\nendstream\nendobj\n');
    });

    const xrefPos = byteLen;
    pushAscii(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
    for (let id = 1; id < totalObjs; id++) {
      pushAscii(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    }
    pushAscii(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

    return new Blob(chunks, { type: 'application/pdf' });
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }

  function buildExportFileBaseName(suffix) {
    const mm = String(calExpMonth).padStart(2, '0');
    const lay = calExpImgLayout === 'list' ? 'list' : 'calendar';
    return `yukimi-report-${calExpYear}-${mm}-${lay}${suffix ? `-${suffix}` : ''}`;
  }

  // -------------------------------------------------------------------------
  // 5) Resultモーダル統合UI同期＆公開関数
  // -------------------------------------------------------------------------
  function populateCalExpYearMonthSelects() {
    const ySel = el('calExpYearSelect');
    const mSel = el('calExpMonthSelect');
    if (ySel) {
      const availYears = (typeof getAvailableYears === 'function' ? getAvailableYears() : [new Date().getFullYear()]).slice();
      if (!availYears.includes(calExpYear)) availYears.push(calExpYear);
      availYears.sort((a, b) => b - a);
      ySel.innerHTML = availYears.map(y => `<option value="${y}">${y}年</option>`).join('');
      ySel.value = String(calExpYear);
    }
    if (mSel) {
      if (!mSel.options.length) {
        mSel.innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}月</option>`).join('');
      }
      mSel.value = String(calExpMonth);
    }
  }

  function syncScheduleVsAnnualPanesUI() {
    el('wrAnnualHeaderControls')?.classList.toggle('hidden', isWrappedSchedulePage);
    el('wrAnnualBodyPane')?.classList.toggle('hidden', isWrappedSchedulePage);
    el('wrScheduleHeaderControls')?.classList.toggle('hidden', !isWrappedSchedulePage);
    el('wrScheduleBodyPane')?.classList.toggle('hidden', !isWrappedSchedulePage);

    const schBtn = el('wrPageBtn-schedule');
    if (schBtn) schBtn.className = isWrappedSchedulePage ? 'seg-btn-on' : 'seg-btn-off';
    if (isWrappedSchedulePage) {
      if (el('wrPageBtn-summary')) el('wrPageBtn-summary').className = 'seg-btn-off';
      if (el('wrPageBtn-workload')) el('wrPageBtn-workload').className = 'seg-btn-off';
    }
  }

  function syncCalExportControlsUI() {
    populateCalExpYearMonthSelects();

    const isImg = calExpMode === 'image';
    if (el('calExpModeBtn-image')) el('calExpModeBtn-image').className = isImg ? 'seg-sm-on' : 'seg-sm-off';
    if (el('calExpModeBtn-text')) el('calExpModeBtn-text').className = !isImg ? 'seg-sm-on' : 'seg-sm-off';

    el('calExpImageControls')?.classList.toggle('hidden', !isImg);
    el('calExpImageActionBtns')?.classList.toggle('hidden', !isImg);
    el('calExpImagePreviewWrap')?.classList.toggle('hidden', !isImg);
    el('calExpTextControls')?.classList.toggle('hidden', isImg);
    el('calExpTextActionBtns')?.classList.toggle('hidden', isImg);
    el('calExpTextPreviewWrap')?.classList.toggle('hidden', isImg);

    ['grid', 'list'].forEach(k => {
      const b = el(`calExpLayoutBtn-${k}`);
      if (b) b.className = calExpImgLayout === k ? 'seg-btn-on' : 'seg-btn-off';
    });
    ['light', 'dark'].forEach(k => {
      const b = el(`calExpThemeBtn-${k}`);
      if (b) b.className = calExpTheme === k ? 'seg-btn-on' : 'seg-btn-off';
    });
    ['auto', 'a4', '16_9'].forEach(k => {
      const b = el(`calExpSizeBtn-${k}`);
      if (b) b.className = calExpPreviewSize === k ? 'seg-sm-on' : 'seg-sm-off';
    });
    ['chrono', 'daily_sns', 'category'].forEach(k => {
      const b = el(`calExpTxtFmtBtn-${k}`);
      if (b) b.className = calExpTextFormat === k ? 'seg-sm-on' : 'seg-sm-off';
    });

    const pdfLbl = el('calExpPdfBtnText');
    if (pdfLbl) {
      pdfLbl.textContent = calExpImgLayout === 'grid' ? 'PDF保存 (A4横)' : 'PDF保存 (A4縦)';
    }

    if (el('calExpOptTime')) el('calExpOptTime').checked = !!calExpOpts.time;
    if (el('calExpOptCatTag')) el('calExpOptCatTag').checked = !!calExpOpts.catTag;
    if (el('calExpOptSummary')) el('calExpOptSummary').checked = !!calExpOpts.summary;
  }

  window.renderCalExportOutput = function () {
    syncCalExportControlsUI();
    const items = getFilteredMonthItems(calExpYear, calExpMonth);
    const activeDayCnt = new Set(items.map(it => it.day)).size;

    const statusBadge = el('calExpFilterStatusBadge');
    if (statusBadge) statusBadge.textContent = getCalExportFilterStatusText();
    const cntEl = el('calExpItemCountText');
    if (cntEl) cntEl.textContent = `${items.length}件（${activeDayCnt}日）`;

    if (calExpMode === 'image') {
      const canvas = el('calExportCanvas');
      if (canvas) {
        const pages = buildSchedulePageCanvases(calExpPreviewSize, SCALE_PREVIEW);
        compositePagesToCanvas(canvas, pages, calExpTheme === 'dark');
      }
    } else {
      const ta = el('calExportTextarea');
      if (ta) ta.value = buildCalExportText(calExpYear, calExpMonth, items);
    }
  };

  function syncDefaultScheduleYearMonthFromContext() {
    if (typeof activeTab !== 'undefined' && activeTab === 'calendar') {
      if (typeof autoCalYear !== 'undefined') calExpYear = Number(autoCalYear) || calExpYear;
      if (typeof autoCalMonth !== 'undefined') calExpMonth = Number(autoCalMonth) || calExpMonth;
      hasInitializedPeriodOnce = true;
      return;
    }
    if (!hasInitializedPeriodOnce) {
      hasInitializedPeriodOnce = true;
      if (typeof isSingleYearSelected === 'function' && isSingleYearSelected()) {
        const y = getSelectedYearsList()[0];
        if (y) {
          calExpYear = Number(y);
          calExpMonth = typeof detectLatestRecordedMonthForYear === 'function'
            ? detectLatestRecordedMonthForYear(calExpYear)
            : calExpMonth;
        }
      } else if (typeof autoCalYear !== 'undefined' && typeof autoCalMonth !== 'undefined') {
        calExpYear = Number(autoCalYear) || calExpYear;
        calExpMonth = Number(autoCalMonth) || calExpMonth;
      }
    }
  }

  // Resultモーダル（wrapped.js）への統合フック
  function attachResultModalIntegration() {
    const origSetPage = window.setWrappedPage;
    const origOpenWrapped = window.openWrappedModal;
    const origSetTheme = window.setWrappedTheme;

    if (typeof origSetTheme === 'function' && !origSetTheme.__calExpHooked) {
      const wrappedSetTheme = function (theme) {
        calExpTheme = theme === 'dark' ? 'dark' : 'light';
        const res = origSetTheme.apply(this, arguments);
        if (isWrappedSchedulePage) window.renderCalExportOutput();
        return res;
      };
      wrappedSetTheme.__calExpHooked = true;
      window.setWrappedTheme = wrappedSetTheme;
    }

    if (typeof origSetPage === 'function' && !origSetPage.__calExpHooked) {
      const wrappedSetPage = function (page) {
        if (page === 'schedule') {
          isWrappedSchedulePage = true;
          syncScheduleVsAnnualPanesUI();
          if (typeof autoCalFetchHolidays === 'function') {
            autoCalFetchHolidays(calExpYear).then(() => {
              if (isWrappedSchedulePage && !el('wrappedModal')?.classList.contains('hidden')) {
                window.renderCalExportOutput();
              }
            }).catch(() => {});
          }
          window.renderCalExportOutput();
          return;
        }
        isWrappedSchedulePage = false;
        syncScheduleVsAnnualPanesUI();
        return origSetPage.apply(this, arguments);
      };
      wrappedSetPage.__calExpHooked = true;
      window.setWrappedPage = wrappedSetPage;
    }

    if (typeof origOpenWrapped === 'function' && !origOpenWrapped.__calExpHooked) {
      const wrappedOpenModal = function (forcePage) {
        syncDefaultScheduleYearMonthFromContext();
        calExpTheme = (typeof isDarkMode === 'function' && isDarkMode()) ? 'dark' : 'light';
        const res = origOpenWrapped.apply(this, arguments);

        const openOnSchedule = forcePage === 'schedule' || (typeof activeTab !== 'undefined' && activeTab === 'calendar');
        if (openOnSchedule) {
          window.setWrappedPage('schedule');
        } else {
          isWrappedSchedulePage = false;
          syncScheduleVsAnnualPanesUI();
        }
        return res;
      };
      wrappedOpenModal.__calExpHooked = true;
      window.openWrappedModal = wrappedOpenModal;
    }
  }

  // -------------------------------------------------------------------------
  // 6) カレンダータブ本体：「今日の日付に戻る」ボタン ＆ 今日セル強調・スクロール連携
  // -------------------------------------------------------------------------
  function getTodayParts() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return {
      year,
      month,
      day,
      dateKey: `${year}-${mm}-${dd}`,
      slashStr: `${year}/${mm}/${dd}`
    };
  }

  function syncAutoCalTodayBtnUI() {
    const btn = el('autoCalTodayBtn');
    if (!btn) return;
    const today = getTodayParts();
    const isYearMode = typeof autoCalViewMode !== 'undefined' && autoCalViewMode === 'year';
    const curY = typeof autoCalYear !== 'undefined' ? Number(autoCalYear) : today.year;
    const curM = typeof autoCalMonth !== 'undefined' ? Number(autoCalMonth) : today.month;
    const isCurrentPeriod = isYearMode
      ? (curY === today.year)
      : (curY === today.year && curM === today.month);
    btn.classList.toggle('cal-today-btn-away', !isCurrentPeriod);
    btn.title = isCurrentPeriod
      ? `今日（${today.slashStr}）の位置へスクロール`
      : `今日の日付（${today.slashStr}）に戻る`;
  }

  function decorateAutoCalTodayCell() {
    const container = el('autoCalBodyContainer');
    if (!container) return null;
    const today = getTodayParts();
    const cell = container.querySelector(`td[onclick*="openAutoCalDayModal('${today.dateKey}')"]`);
    if (!cell) return null;
    cell.classList.add('cal-cell-today');
    if (cell.classList.contains('cal-month-cell')) {
      const headRow = cell.firstElementChild;
      const numSpan = headRow ? headRow.querySelector('span') : null;
      if (numSpan && !numSpan.classList.contains('cal-today-num-pill')) {
        numSpan.classList.add('cal-today-num-pill');
      }
    }
    return cell;
  }

  function scrollAutoCalToTodayCell(withPulse) {
    const container = el('autoCalBodyContainer');
    const cell = decorateAutoCalTodayCell();
    if (!container || !cell) return;

    const cRect = container.getBoundingClientRect();
    const tRect = cell.getBoundingClientRect();
    const thead = container.querySelector('thead');
    const stickyTopH = thead ? thead.getBoundingClientRect().height : 32;
    const isYearTbl = !!cell.closest('.cal-table');
    const stickyLeftW = isYearTbl ? 42 : 0;

    const relTop = (tRect.top - cRect.top) + container.scrollTop;
    const relLeft = (tRect.left - cRect.left) + container.scrollLeft;

    const targetTop = Math.max(0, relTop - stickyTopH - Math.max(12, (cRect.height - stickyTopH - tRect.height) * 0.25));
    const targetLeft = isYearTbl
      ? Math.max(0, relLeft - stickyLeftW - Math.max(12, (cRect.width - stickyLeftW - tRect.width) * 0.32))
      : 0;

    try {
      container.scrollTo({ top: targetTop, left: targetLeft, behavior: 'smooth' });
    } catch (e) {
      container.scrollTop = targetTop;
      container.scrollLeft = targetLeft;
    }

    if (withPulse) {
      cell.classList.remove('cal-cell-today-pulse');
      void cell.offsetWidth;
      cell.classList.add('cal-cell-today-pulse');
      setTimeout(() => cell.classList.remove('cal-cell-today-pulse'), 1350);
    }
  }

  function attachCalendarTodayHooks() {
    if (typeof window.renderAutoCalBody === 'function' && !window.renderAutoCalBody.__todayHooked) {
      const origBody = window.renderAutoCalBody;
      const wrappedBody = function () {
        const res = origBody.apply(this, arguments);
        try {
          decorateAutoCalTodayCell();
          syncAutoCalTodayBtnUI();
        } catch (e) {}
        return res;
      };
      wrappedBody.__todayHooked = true;
      window.renderAutoCalBody = wrappedBody;
    }

    if (typeof window.renderAutoCalendarSection === 'function' && !window.renderAutoCalendarSection.__todayHooked) {
      const origSec = window.renderAutoCalendarSection;
      const wrappedSec = function () {
        const res = origSec.apply(this, arguments);
        try {
          decorateAutoCalTodayCell();
          syncAutoCalTodayBtnUI();
        } catch (e) {}
        return res;
      };
      wrappedSec.__todayHooked = true;
      window.renderAutoCalendarSection = wrappedSec;
    }

    decorateAutoCalTodayCell();
    syncAutoCalTodayBtnUI();
  }

  window.autoCalGoToToday = async function () {
    const today = getTodayParts();
    const yearChanged = (typeof autoCalYear !== 'undefined' && Number(autoCalYear) !== today.year);
    if (typeof autoCalYear !== 'undefined') autoCalYear = today.year;
    if (typeof autoCalMonth !== 'undefined') autoCalMonth = today.month;

    if (yearChanged && typeof autoCalFetchHolidays === 'function') {
      try { await autoCalFetchHolidays(today.year); } catch (e) {}
    }

    if (typeof window.renderAutoCalendarSection === 'function') {
      window.renderAutoCalendarSection();
    } else if (typeof window.renderAutoCalBody === 'function') {
      window.renderAutoCalBody();
    }

    requestAnimationFrame(() => {
      syncAutoCalTodayBtnUI();
      scrollAutoCalToTodayCell(true);
    });
  };

  attachResultModalIntegration();
  attachCalendarTodayHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => {
      attachResultModalIntegration();
      attachCalendarTodayHooks();
    });
  }

  // 互換エイリアス
  window.openCalExportModal = function () {
    if (typeof window.openWrappedModal === 'function') {
      window.openWrappedModal('schedule');
    }
  };

  window.closeCalExportModal = function () {
    if (typeof window.closeWrappedModal === 'function') {
      window.closeWrappedModal();
    } else {
      el('wrappedModal')?.classList.add('hidden');
    }
  };

  window.setCalExpMode = function (mode) {
    calExpMode = mode === 'text' ? 'text' : 'image';
    window.renderCalExportOutput();
  };

  window.onCalExpYearMonthSelectChange = async function () {
    const ny = Number(el('calExpYearSelect')?.value);
    const nm = Number(el('calExpMonthSelect')?.value);
    const yearChanged = Number.isFinite(ny) && ny !== calExpYear;
    if (Number.isFinite(ny) && ny >= 2000) calExpYear = ny;
    if (Number.isFinite(nm) && nm >= 1 && nm <= 12) calExpMonth = nm;
    if (yearChanged && typeof autoCalFetchHolidays === 'function') {
      await autoCalFetchHolidays(calExpYear);
    }
    window.renderCalExportOutput();
  };

  window.calExpChangeMonth = async function (delta) {
    calExpMonth += Number(delta) || 0;
    if (calExpMonth < 1) {
      calExpMonth = 12;
      calExpYear -= 1;
      if (typeof autoCalFetchHolidays === 'function') await autoCalFetchHolidays(calExpYear);
    } else if (calExpMonth > 12) {
      calExpMonth = 1;
      calExpYear += 1;
      if (typeof autoCalFetchHolidays === 'function') await autoCalFetchHolidays(calExpYear);
    }
    window.renderCalExportOutput();
  };

  window.setCalExpImgLayout = function (layout) {
    calExpImgLayout = layout === 'list' ? 'list' : 'grid';
    window.renderCalExportOutput();
  };

  window.setCalExpTheme = function (theme) {
    calExpTheme = theme === 'dark' ? 'dark' : 'light';
    if (typeof window.setWrappedTheme === 'function') {
      window.setWrappedTheme(calExpTheme);
    } else {
      window.renderCalExportOutput();
    }
  };

  window.setCalExpPreviewSize = function (sz) {
    calExpPreviewSize = ['auto', 'a4', '16_9'].includes(sz) ? sz : 'auto';
    window.renderCalExportOutput();
  };

  window.setCalExpTextFormat = function (fmt) {
    calExpTextFormat = ['chrono', 'daily_sns', 'category'].includes(fmt) ? fmt : 'chrono';
    window.renderCalExportOutput();
  };

  window.toggleCalExpOption = function (key, checked) {
    if (Object.prototype.hasOwnProperty.call(calExpOpts, key)) {
      calExpOpts[key] = !!checked;
      window.renderCalExportOutput();
    }
  };

  function resolveImageExportScaleAndSuffix() {
    if (calExpPreviewSize === '16_9') {
      return { scale: SCALE_EXPORT_16_9, suffix: '16x9', toastLabel: ' (16:9)' };
    }
    if (calExpPreviewSize === 'a4') {
      return { scale: SCALE_EXPORT_300DPI, suffix: 'A4', toastLabel: ' (A4)' };
    }
    return { scale: 3.0, suffix: '', toastLabel: '' };
  }

  window.downloadCalExportJpg = function () {
    const { scale, suffix, toastLabel } = resolveImageExportScaleAndSuffix();
    const pages = buildSchedulePageCanvases(calExpPreviewSize, scale);
    const outCanvas = document.createElement('canvas');
    compositePagesToCanvas(outCanvas, pages, calExpTheme === 'dark');
    outCanvas.toBlob(blob => {
      if (!blob) return;
      triggerBlobDownload(blob, `${buildExportFileBaseName(suffix)}.jpg`);
      if (typeof showToast === 'function') showToast(`🖼 JPG画像${toastLabel}を保存しました`);
    }, 'image/jpeg', 0.94);
  };

  window.downloadCalExportPng = function () {
    const { scale, suffix, toastLabel } = resolveImageExportScaleAndSuffix();
    const pages = buildSchedulePageCanvases(calExpPreviewSize, scale);
    const outCanvas = document.createElement('canvas');
    compositePagesToCanvas(outCanvas, pages, calExpTheme === 'dark');
    outCanvas.toBlob(blob => {
      if (!blob) return;
      triggerBlobDownload(blob, `${buildExportFileBaseName(suffix)}.png`);
      if (typeof showToast === 'function') showToast(`🖼 PNG画像${toastLabel}を保存しました`);
    }, 'image/png');
  };

  window.downloadCalExportPdf = function () {
    try {
      const pages = buildSchedulePageCanvases('a4', SCALE_EXPORT_300DPI);
      const isLandscape = calExpImgLayout !== 'list';
      const pdfBlob = buildA4PdfBlobFromCanvases(pages, isLandscape);
      const orientTag = isLandscape ? 'A4-landscape' : 'A4-portrait';
      triggerBlobDownload(pdfBlob, `${buildExportFileBaseName(orientTag)}.pdf`);
      if (typeof showToast === 'function') {
        showToast(isLandscape ? '📄 PDF（A4横）を保存しました' : '📄 PDF（A4縦）を保存しました');
      }
    } catch (e) {
      console.error('PDF export failed:', e);
      if (typeof showToast === 'function') showToast('⚠️ PDFの出力に失敗しました');
    }
  };

  window.copyCalExportImage = function () {
    const canvas = el('calExportCanvas');
    if (!canvas || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
      if (typeof showToast === 'function') showToast('⚠️ このブラウザでは画像コピーに対応していません');
      return;
    }
    canvas.toBlob(async blob => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        if (typeof showToast === 'function') showToast('📋 画像をクリップボードにコピーしました');
      } catch (e) {
        if (typeof showToast === 'function') showToast('⚠️ 画像のコピーに失敗しました');
      }
    }, 'image/png');
  };

  window.downloadCalExportTxt = function () {
    const items = getFilteredMonthItems(calExpYear, calExpMonth);
    const txt = el('calExportTextarea')?.value || buildCalExportText(calExpYear, calExpMonth, items);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${buildExportFileBaseName('')}.txt`);
    if (typeof showToast === 'function') showToast('📄 テキストファイルを保存しました');
  };

  window.copyCalExportText = async function () {
    const items = getFilteredMonthItems(calExpYear, calExpMonth);
    const txt = el('calExportTextarea')?.value || buildCalExportText(calExpYear, calExpMonth, items);
    try {
      await navigator.clipboard.writeText(txt);
      if (typeof showToast === 'function') showToast('📋 テキストをコピーしました');
    } catch (e) {
      const ta = el('calExportTextarea');
      if (ta) {
        ta.select();
        document.execCommand('copy');
        if (typeof showToast === 'function') showToast('📋 テキストをコピーしました');
      }
    }
  };
})();
