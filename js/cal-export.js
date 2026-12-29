// =========================================================================
// Result統合 月別・年一括データ書き出し ＆ カレンダー「今日」ジャンプ連携 (v159)
// - 16:9カレンダー：全セルを1/2形式の1行表示に統一し、「＋他●件」の省略なしで全予定を表示
// - 複数月選択・年一括出力：「カレンダー」「一覧」「年間推移」を自由に組み合わせて
//   一括PDF（A4横/縦混在対応）・一括画像（ZIP）・一括テキストとして出力可能
// =========================================================================
(function () {
  let isWrappedSchedulePage = false;
  let calExpMode = 'image';          // 'image' | 'text'
  let calExpTheme = 'light';         // 'light' | 'dark'
  let calExpPreviewSize = 'auto';    // 'auto' (可変) | 'a4' (A4固定) | '16_9' (16:9ワイド固定)
  let calExpTextFormat = 'chrono';   // 'chrono' | 'daily_sns' | 'category'
  let calExpYear = new Date().getFullYear();
  let calExpMonth = new Date().getMonth() + 1;
  const selectedCalExpMonths = new Set([calExpMonth]); // 1..12 の複数選択
  const selectedCalExpTypes = new Set(['grid']);       // 'trend' (年間推移) | 'grid' (カレンダー) | 'list' (一覧)
  let hasInitializedPeriodOnce = false;
  let _isCapturingWrappedSummary = false;
  let _origWrappedSetPage = null;
  let _origWrappedSetTheme = null;
  let _lastRenderedPreviewSpecs = [];
  const CAL_EXP_PREFS_STORAGE_KEY = 'yukimi_cal_exp_prefs_v1';
  let _hasExplicitSavedCalExpTheme = false;
  let _isOpeningWrappedModal = false;
  let _customTitleSaveTimer = null;
  const calExpOpts = { time: true, catTag: true, summary: true, showExcluded: false };

  function readCalExportPrefsRaw() {
    try {
      const raw = localStorage.getItem(CAL_EXP_PREFS_STORAGE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : null;
    } catch (e) {
      return null;
    }
  }

  function saveCalExportPreferences(extraPatch) {
    try {
      const prev = readCalExportPrefsRaw() || {};
      const next = {
        ...prev,
        mode: calExpMode,
        types: Array.from(selectedCalExpTypes),
        previewSize: calExpPreviewSize,
        textFormat: calExpTextFormat,
        opts: { ...calExpOpts },
        customTitle: String(document.getElementById('calExpCustomTitleInput')?.value || '')
      };
      if (_hasExplicitSavedCalExpTheme) {
        next.theme = calExpTheme;
        next.hasExplicitTheme = true;
      }
      if (window.__calExpHighlight && typeof window.__calExpHighlight.getPersistablePrefs === 'function') {
        Object.assign(next, window.__calExpHighlight.getPersistablePrefs());
      }
      if (extraPatch && typeof extraPatch === 'object') {
        Object.assign(next, extraPatch);
      }
      localStorage.setItem(CAL_EXP_PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch (e) {}
  }

  function loadCalExportPreferences() {
    const saved = readCalExportPrefsRaw();
    if (!saved) return;
    if (saved.mode === 'image' || saved.mode === 'text') {
      calExpMode = saved.mode;
    }
    if (Array.isArray(saved.types)) {
      const validTypes = saved.types.filter(t => ['grid', 'list', 'highlight', 'trend'].includes(t));
      if (validTypes.length > 0) {
        selectedCalExpTypes.clear();
        validTypes.forEach(t => selectedCalExpTypes.add(t));
      }
    }
    if (saved.hasExplicitTheme && (saved.theme === 'light' || saved.theme === 'dark')) {
      calExpTheme = saved.theme;
      _hasExplicitSavedCalExpTheme = true;
    }
    if (['auto', 'a4', '16_9'].includes(saved.previewSize)) {
      calExpPreviewSize = saved.previewSize;
    }
    if (['chrono', 'daily_sns', 'category', 'template'].includes(saved.textFormat)) {
      calExpTextFormat = saved.textFormat;
    }
    if (saved.opts && typeof saved.opts === 'object') {
      ['time', 'catTag', 'summary', 'showExcluded'].forEach(k => {
        if (typeof saved.opts[k] === 'boolean') calExpOpts[k] = saved.opts[k];
      });
    }
    if (typeof saved.customTitle === 'string') {
      const inp = document.getElementById('calExpCustomTitleInput');
      if (inp) inp.value = saved.customTitle;
    }
  }

  loadCalExportPreferences();
  // ISO 216 A4 exact points (1 pt = 1/72 inch; 210mm = 595.28pt, 297mm = 841.89pt)
  const A4_SHORT_PT = 595.28;
  const A4_LONG_PT = 841.89;
  // Exact 16:9 widescreen logical dimensions (960 : 540 = 16 : 9 -> 2880x1620px at scale 3)
  const WIDE_16_9_W_PT = 960;
  const WIDE_16_9_H_PT = 540;

  const SCALE_PREVIEW = 2.4;
  const SCALE_PREVIEW_BATCH = 1.9;
  const SCALE_EXPORT_300DPI = 300 / 72; // 4.1666667 -> 3508 x 2480 px on A4
  const SCALE_EXPORT_16_9 = 3.0;        // 2880 x 1620 px (exact integer 16:9 for JPG/PNG)
  const SCALE_EXPORT_PDF_16_9 = 3.75;   // 3600 x 2025 px (exact integer 16:9, 270dpi on 960x540pt PDF)
  const SCALE_EXPORT_PDF_AUTO = 3.5;    // ~252dpi high-res variable-aspect PDF

  function resolveCanvasPdfPts(canvas, sizeMode, baseWidthPt) {
    if (sizeMode === '16_9') {
      return { pdfWidthPt: WIDE_16_9_W_PT, pdfHeightPt: WIDE_16_9_H_PT };
    }
    if (sizeMode === 'a4') {
      return { pdfWidthPt: A4_LONG_PT, pdfHeightPt: A4_SHORT_PT };
    }
    const wPt = Number(baseWidthPt) > 0 ? Number(baseWidthPt) : A4_LONG_PT;
    const cw = Math.max(1, Number(canvas && canvas.width) || 1);
    const ch = Math.max(1, Number(canvas && canvas.height) || 1);
    return {
      pdfWidthPt: Number(wPt.toFixed(2)),
      pdfHeightPt: Number((wPt * (ch / cw)).toFixed(2))
    };
  }

  const MONTH_EN_NAMES = [
    '', 'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];
  const DOW_JA = ['日', '月', '火', '水', '木', '金', '土'];
  const DOW_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  const CAL_EXP_PALETTES = {
    light: {
      pageBg: '#ffffff',
      cardBg: '#fbfcfe',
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
      cardBg: '#181c27',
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

  function getSortedSelectedMonths() {
    if (!selectedCalExpMonths.size) selectedCalExpMonths.add(calExpMonth || 1);
    return Array.from(selectedCalExpMonths)
      .map(Number)
      .filter(m => m >= 1 && m <= 12)
      .sort((a, b) => a - b);
  }

  function getRecordedMonthsForYear(year) {
    const y = Number(year);
    const months = new Set();
    const filteredAll = getFilteredYearAllMonthsMap(y);
    for (let m = 1; m <= 12; m++) {
      if ((filteredAll.get(m) || []).length > 0) months.add(m);
    }
    if (months.size > 0) return Array.from(months).sort((a, b) => a - b);
    return Array.from({ length: 12 }, (_, i) => i + 1);
  }

  function formatSelectedMonthsCompactLabel(monthsArr) {
    const ms = monthsArr && monthsArr.length ? monthsArr : [calExpMonth];
    if (ms.length === 1) return `${ms[0]}月`;
    if (ms.length === 12) return '全12ヶ月';
    let isContiguous = true;
    for (let i = 1; i < ms.length; i++) {
      if (ms[i] !== ms[i - 1] + 1) {
        isContiguous = false;
        break;
      }
    }
    if (isContiguous) return `${ms[0]}〜${ms[ms.length - 1]}月 (${ms.length}ヶ月)`;
    if (ms.length <= 3) return ms.map(m => `${m}月`).join('・');
    return `${ms[0]}月ほか (${ms.length}ヶ月)`;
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

  function drawExcludedStrikethrough(ctx, x, midY, widthPt, strokeColor) {
    if (!widthPt || widthPt <= 1) return;
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(x, midY);
    ctx.lineTo(x + widthPt, midY);
    ctx.stroke();
    ctx.restore();
  }

  function resolveExportBadgeColors(it, isDark) {
    const catKey = (it && it.baseCat) || 'chat';
    const base = (typeof AUTO_CAL_BASE_CAT_MAP !== 'undefined' && AUTO_CAL_BASE_CAT_MAP[catKey]) || {
      label: '雑談', badge: '雑談', color: '#059669'
    };
    if (it && it.isExcluded) {
      const exAccent = isDark ? '#94a3b8' : '#64748b';
      return {
        accent: exAccent,
        bg: hexToRgba(exAccent, isDark ? 0.12 : 0.09),
        border: hexToRgba(exAccent, isDark ? 0.24 : 0.22),
        fg: isDark ? '#94a3b8' : '#64748b',
        barColor: hexToRgba(exAccent, isDark ? 0.45 : 0.45),
        badgeText: (it && it.badgeLabel) || base.badge || '除外',
        catLabel: base.label || '活動',
        isExcluded: true
      };
    }
    const hasCustomNotice = it && it.source === 'notice' && it.color && it.color !== base.color;
    const spec = resolveCatThemeSpec(catKey, isDark, hasCustomNotice ? it.color : '');
    return {
      ...spec,
      badgeText: (it && it.badgeLabel) || base.badge || '活動',
      catLabel: base.label || '活動',
      isExcluded: false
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

  function getFilteredYearAllMonthsMap(year, forceIncludeExcluded) {
    const byMonth = new Map();
    for (let m = 1; m <= 12; m++) byMonth.set(m, []);
    if (typeof getAutoCalYearRawItems !== 'function') return byMonth;

    const includeExcl = forceIncludeExcluded === true || !!calExpOpts.showExcluded;
    const rawYear = getAutoCalYearRawItems(Number(year));
    const filteredYear = typeof filterAutoCalItems === 'function' ? filterAutoCalItems(rawYear) : rawYear;

    filteredYear.forEach(it => {
      if (!it || Number(it.year) !== Number(year)) return;
      if (!includeExcl && it.isExcluded) return;
      const m = Number(it.month);
      if (m >= 1 && m <= 12) byMonth.get(m).push(it);
    });

    const prio = x => x.source === 'record' ? 0 : (x.source === 'release' ? 1 : (x.source === 'notice' ? 2 : 3));
    byMonth.forEach(arr => {
      arr.sort((a, b) => {
        if (a.day !== b.day) return a.day - b.day;
        const pA = prio(a);
        const pB = prio(b);
        if (pA !== pB) return pA - pB;
        return String(a.sortKey || '').localeCompare(String(b.sortKey || ''));
      });
    });
    return byMonth;
  }

  function getFilteredMonthItems(year, month) {
    return getFilteredYearAllMonthsMap(year).get(Number(month)) || [];
  }

  function getEffectiveHeadingText() {
    const raw = (el('calExpCustomTitleInput')?.value || '').trim();
    return raw || '活動Report';
  }

  function buildSummaryBadgesData(items, isDark) {
    const counts = {};
    let exclCnt = 0;
    items.forEach(it => {
      if (!it) return;
      if (it.isExcluded) {
        exclCnt += 1;
        return;
      }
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
    if (exclCnt > 0) {
      const exSpec = resolveCatThemeSpec('notice', isDark, '');
      out.push({
        key: '_excluded',
        badgeText: `除外 ${exclCnt}`,
        label: `除外 ${exclCnt}`,
        rawLabel: '除外',
        count: exclCnt,
        bg: exSpec.bg,
        border: exSpec.border,
        fg: exSpec.fg
      });
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // ヘッダー描画（物理 pt 単位：月間・年間推移共通）
  // -------------------------------------------------------------------------
  function drawExportHeaderBarPt(ctx, offsetY, widthPt, headerHPt, bigLeftText, headingText, subLineText, badges, pal) {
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

    const leftX = padX + 9.5;
    ctx.font = '800 22px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerMonthFg;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(bigLeftText, leftX, headerHPt / 2 + 0.8);
    const bigW = ctx.measureText(bigLeftText).width;

    const titleX = leftX + bigW + 11;

    let rightReservedW = 0;
    if (calExpOpts.summary && Array.isArray(badges) && badges.length > 0) {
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
    ctx.fillText(truncateCanvasText(ctx, headingText, maxTitleW), titleX, headerHPt / 2 - 1.8);

    ctx.font = '500 8.5px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerSub;
    ctx.fillText(truncateCanvasText(ctx, subLineText, maxTitleW), titleX, headerHPt / 2 + 11);

    ctx.restore();
  }

  function drawMonthExportHeaderBarPt(ctx, offsetY, widthPt, headerHPt, year, month, items, activeDaysCount, pal, isDark, pageInfoText) {
    const baseHeading = `${year}年${month}月 ${getEffectiveHeadingText()}`;
    const heading = pageInfoText ? `${baseHeading} (${pageInfoText})` : baseHeading;
    const filterTxt = getCalExportFilterStatusText();
    const validItems = items.filter(it => it && !it.isExcluded);
    const exclCnt = items.length - validItems.length;
    const validDaysCnt = exclCnt > 0 ? new Set(validItems.map(it => it.day)).size : activeDaysCount;
    const countPart = exclCnt > 0
      ? `計${validItems.length}件＋除外${exclCnt}件 / ${validDaysCnt}日`
      : `計${items.length}件 / ${activeDaysCount}日`;
    const subLine = `${MONTH_EN_NAMES[month] || ''} ${year}  ·  ${filterTxt}（${countPart}）`;
    const badges = buildSummaryBadgesData(items, isDark);
    drawExportHeaderBarPt(ctx, offsetY, widthPt, headerHPt, `${month}月`, heading, subLine, badges, pal);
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
  // 0) 年間推移（月別推移6グラフ ＋ 12ヶ月集計クロス表）シート描画
  //    - 'a4'   : A4横固定 (841.89 × 595.28 pt)
  //    - '16_9' : 16:9ワイド固定 (960 × 540 pt)
  //    - 'auto' : ワイド横長 (880 × 585 pt)
  // -------------------------------------------------------------------------
  function computeAnnualTrendStats(year, selectedMonthsSet) {
    const y = Number(year);
    const selSet = (selectedMonthsSet && selectedMonthsSet.size > 0)
      ? selectedMonthsSet
      : new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

    const streamsM = new Array(12).fill(0);
    const hoursSecM = new Array(12).fill(0);
    const singingM = new Array(12).fill(0);
    const songsM = new Array(12).fill(0);
    const eventsM = new Array(12).fill(0);
    const fullM = new Array(12).fill(0);
    const shortM = new Array(12).fill(0);
    const releaseM = new Array(12).fill(0);
    const activeDaySetsM = Array.from({ length: 12 }, () => new Set());

    const seenLinkIds = new Set();
    (appData.streams || []).forEach(s => {
      if (!s || Number(s.year) !== y || s.isError) return;
      const m = Number(s.month);
      if (m < 1 || m > 12) return;
      const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(s) : Math.round((Number(s.hours) || 0) * 3600);
      hoursSecM[m - 1] += sec;
      if (s.day) activeDaySetsM[m - 1].add(Number(s.day));

      const lid = String(s.linkId || '').trim();
      if (lid) {
        if (seenLinkIds.has(lid)) return;
        seenLinkIds.add(lid);
      }
      streamsM[m - 1] += 1;
      const isSing = (typeof isSingingStream === 'function' && isSingingStream(s)) ||
        (Array.isArray(s.tags) && s.tags.some(t => /歌枠|カラオケ|弾き語り/i.test(t)));
      if (isSing) singingM[m - 1] += 1;
    });

    (appData.setlist || []).forEach(r => {
      if (!r || Number(r.year) !== y) return;
      if (typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : (r.isExcluded || r.isNotSung)) return;
      const m = Number(r.month);
      if (m >= 1 && m <= 12) songsM[m - 1] += 1;
    });

    (appData.events || []).forEach(e => {
      if (!e || Number(e.year) !== y || e.isExcluded) return;
      const m = Number(e.month);
      if (m >= 1 && m <= 12) {
        eventsM[m - 1] += 1;
        if (e.day) activeDaySetsM[m - 1].add(Number(e.day));
      }
    });

    (appData.fullVideos || []).forEach(v => {
      if (!v || Number(v.year) !== y) return;
      const excl = typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded;
      if (excl) return;
      const m = Number(v.month);
      if (m >= 1 && m <= 12) {
        fullM[m - 1] += 1;
        if (v.day) activeDaySetsM[m - 1].add(Number(v.day));
      }
    });

    (appData.shortVideos || []).forEach(v => {
      if (!v || Number(v.year) !== y || v.isExcluded) return;
      const m = Number(v.month);
      if (m >= 1 && m <= 12) {
        shortM[m - 1] += 1;
        if (v.day) activeDaySetsM[m - 1].add(Number(v.day));
      }
    });

    (appData.releases || []).forEach(rel => {
      if (!rel || Number(rel.year) !== y || rel.isExcluded) return;
      const m = Number(rel.month);
      if (m >= 1 && m <= 12) {
        releaseM[m - 1] += 1;
        if (rel.day) activeDaySetsM[m - 1].add(Number(rel.day));
      }
    });

    const hoursM = hoursSecM.map(sec => Math.round((sec / 3600) * 10) / 10);
    const activeDaysM = activeDaySetsM.map(st => st.size);

    // 月平均の除数（選択月のうち今日までの経過月数または選択月数）
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const selMonthsArr = Array.from(selSet).sort((a, b) => a - b);
    let divisorMonths = selMonthsArr.length;
    if (y === curY && selMonthsArr.length === 12) {
      const span = typeof computeUnifiedPeriodSpan === 'function' ? computeUnifiedPeriodSpan(String(y), 12) : null;
      divisorMonths = Math.max(1, (span && span.activeMonthsDiv) ? span.activeMonthsDiv : curM);
    } else if (y === curY) {
      const elapsedSel = selMonthsArr.filter(m => m <= curM || streamsM[m - 1] > 0 || eventsM[m - 1] > 0 || fullM[m - 1] > 0 || shortM[m - 1] > 0);
      divisorMonths = Math.max(1, elapsedSel.length);
    }

    const sumSelected = (arr) => selMonthsArr.reduce((acc, m) => acc + (Number(arr[m - 1]) || 0), 0);

    return {
      year: y,
      selSet,
      selMonthsArr,
      divisorMonths,
      streamsM,
      hoursM,
      singingM,
      songsM,
      eventsM,
      fullM,
      shortM,
      releaseM,
      activeDaysM,
      totals: {
        streams: sumSelected(streamsM),
        hours: Math.round((sumSelected(hoursSecM) / 3600) * 10) / 10,
        singing: sumSelected(singingM),
        songs: sumSelected(songsM),
        events: sumSelected(eventsM),
        full: sumSelected(fullM),
        short: sumSelected(shortM),
        release: sumSelected(releaseM),
        activeDays: sumSelected(activeDaysM)
      }
    };
  }

  function resolveSummaryEndMonthForSelection(year, selectedMonthsSet) {
    const selArr = selectedMonthsSet && selectedMonthsSet.size
      ? Array.from(selectedMonthsSet).map(Number).filter(m => m >= 1 && m <= 12).sort((a, b) => a - b)
      : [12];
    if (selArr.length <= 1 || selArr.includes(12)) return 12;
    const recMonths = getRecordedMonthsForYear(year);
    const maxRec = recMonths.length ? Math.max(...recMonths) : 12;
    const isContiguousFromJan = selArr[0] === 1 && selArr[selArr.length - 1] === selArr.length;
    if (isContiguousFromJan && selArr[selArr.length - 1] < maxRec) {
      return selArr[selArr.length - 1];
    }
    return 12;
  }

  function fitSourceCanvasOntoTarget(srcCanvas, outW, outH, isDark) {
    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    let topFill = isDark ? '#141720' : '#ffffff';
    let botFill = topFill;
    try {
      const sCtx = srcCanvas.getContext('2d');
      const midX = Math.floor(srcCanvas.width / 2);
      const pTop = sCtx.getImageData(midX, 2, 1, 1).data;
      const pBot = sCtx.getImageData(midX, Math.max(0, srcCanvas.height - 3), 1, 1).data;
      if (pTop[3] > 240) topFill = `rgb(${pTop[0]}, ${pTop[1]}, ${pTop[2]})`;
      if (pBot[3] > 240) botFill = `rgb(${pBot[0]}, ${pBot[1]}, ${pBot[2]})`;
    } catch (e) {}

    if (topFill === botFill) {
      ctx.fillStyle = topFill;
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, outH);
      grad.addColorStop(0, topFill);
      grad.addColorStop(1, botFill);
      ctx.fillStyle = grad;
    }
    ctx.fillRect(0, 0, outW, outH);

    const scale = Math.min(outW / srcCanvas.width, outH / srcCanvas.height);
    const drawW = Math.round(srcCanvas.width * scale);
    const drawH = Math.round(srcCanvas.height * scale);
    const dx = Math.round((outW - drawW) / 2);
    const dy = Math.round((outH - drawH) / 2);
    ctx.drawImage(srcCanvas, dx, dy, drawW, drawH);
    return out;
  }

  // Resultの「活動サマリー」（横向き）をオフスクリーン取得してA4横PDF／画像ページとして生成
  function captureWrappedSummaryPageSpec(year, selectedMonthsSet, isDark, sizeMode, renderScale) {
    const wrCanvas = el('wrappedCanvas');
    const setPageFn = _origWrappedSetPage || window.setWrappedPage;
    const setThemeFn = _origWrappedSetTheme || window.setWrappedTheme;

    if (!wrCanvas || typeof window.renderWrappedCanvas !== 'function' || typeof setPageFn !== 'function') {
      return buildAnnualTrendPageSpec(year, selectedMonthsSet, isDark, sizeMode, renderScale);
    }

    const ySel = el('wrappedYearSelect');
    const mSel = el('wrappedEndMonthSelect');
    const prevYearVal = ySel ? ySel.value : (typeof wrappedYearValue !== 'undefined' ? String(wrappedYearValue) : String(year));
    const prevEndMVal = mSel ? mSel.value : (typeof wrappedEndMonth !== 'undefined' ? String(wrappedEndMonth) : '12');
    const prevTheme = el('wrThemeBtn-dark')?.classList.contains('seg-btn-on') ? 'dark' : 'light';
    const prevLayout = el('wrLayoutBtn-portrait')?.classList.contains('seg-btn-on') ? 'portrait' : 'landscape';
    const prevAnnualPage = el('wrPageBtn-workload')?.classList.contains('seg-btn-on') ? 'workload' : 'summary';

    const targetYearStr = String(year);
    const targetEndM = resolveSummaryEndMonthForSelection(year, selectedMonthsSet);
    const targetTheme = isDark ? 'dark' : 'light';
    let tempAddedOption = null;

    _isCapturingWrappedSummary = true;
    try {
      if (ySel) {
        const hasOpt = Array.from(ySel.options).some(o => o.value === targetYearStr);
        if (!hasOpt) {
          tempAddedOption = document.createElement('option');
          tempAddedOption.value = targetYearStr;
          tempAddedOption.textContent = `${targetYearStr}年`;
          ySel.appendChild(tempAddedOption);
        }
        ySel.value = targetYearStr;
      }
      if (typeof window.onWrappedYearChange === 'function') window.onWrappedYearChange();

      if (mSel) mSel.value = String(targetEndM);
      if (typeof window.onWrappedEndMonthChange === 'function') window.onWrappedEndMonthChange();

      if (typeof window.setWrappedLayout === 'function') window.setWrappedLayout('landscape');
      if (typeof setThemeFn === 'function') setThemeFn(targetTheme);
      setPageFn('summary');
    } catch (err) {
      console.warn('Summary canvas capture fallback:', err);
    }

    const rawSnapshot = document.createElement('canvas');
    rawSnapshot.width = Math.max(1, wrCanvas.width);
    rawSnapshot.height = Math.max(1, wrCanvas.height);
    rawSnapshot.getContext('2d').drawImage(wrCanvas, 0, 0);

    // 元のResult年間タブ側のUI状態を復元
    try {
      if (ySel) {
        ySel.value = prevYearVal;
        if (tempAddedOption) tempAddedOption.remove();
      }
      if (typeof window.onWrappedYearChange === 'function') window.onWrappedYearChange();
      if (mSel) mSel.value = prevEndMVal;
      if (typeof window.onWrappedEndMonthChange === 'function') window.onWrappedEndMonthChange();
      if (typeof window.setWrappedLayout === 'function') window.setWrappedLayout(prevLayout);
      if (typeof setThemeFn === 'function') setThemeFn(prevTheme);
      setPageFn(prevAnnualPage);
      if (isWrappedSchedulePage) syncScheduleVsAnnualPanesUI();
    } catch (e) {} finally {
      _isCapturingWrappedSummary = false;
    }

    if (rawSnapshot.width < 50 || rawSnapshot.height < 50) {
      return buildAnnualTrendPageSpec(year, selectedMonthsSet, isDark, sizeMode, renderScale);
    }

    let finalCanvas;
    if (sizeMode === 'a4') {
      finalCanvas = fitSourceCanvasOntoTarget(
        rawSnapshot,
        Math.round(A4_LONG_PT * renderScale),
        Math.round(A4_SHORT_PT * renderScale),
        isDark
      );
    } else if (sizeMode === '16_9') {
      finalCanvas = fitSourceCanvasOntoTarget(
        rawSnapshot,
        Math.round(WIDE_16_9_W_PT * renderScale),
        Math.round(WIDE_16_9_H_PT * renderScale),
        isDark
      );
    } else {
      finalCanvas = rawSnapshot;
    }

    const spanSuffix = targetEndM < 12 ? ` (1〜${targetEndM}月)` : '';
    const pdfDims = resolveCanvasPdfPts(finalCanvas, sizeMode, A4_LONG_PT);
    return {
      canvas: finalCanvas,
      pdfWidthPt: pdfDims.pdfWidthPt,
      pdfHeightPt: pdfDims.pdfHeightPt,
      titleLabel: `${year}年 活動サマリー${spanSuffix}`,
      fileStem: `00_${year}_activity-summary`
    };
  }

  function buildAnnualTrendPageSpec(year, selectedMonthsSet, isDark, sizeMode, renderScale) {
    const pal = isDark ? CAL_EXP_PALETTES.dark : CAL_EXP_PALETTES.light;
    const stats = computeAnnualTrendStats(year, selectedMonthsSet);
    const isWide = sizeMode === '16_9';
    const isA4 = sizeMode === 'a4';

    const widthPt = isWide ? WIDE_16_9_W_PT : (isA4 ? A4_LONG_PT : 880);
    const heightPt = isWide ? WIDE_16_9_H_PT : (isA4 ? A4_SHORT_PT : 585);
    const headerHPt = isWide ? 46 : 48;
    const padX = isWide ? 16 : 15;
    const padTop = 8;
    const padBottom = 10;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(widthPt * renderScale);
    canvas.height = Math.round(heightPt * renderScale);
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(renderScale, renderScale);

    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, widthPt, heightPt);

    const periodLabel = formatSelectedMonthsCompactLabel(stats.selMonthsArr);
    const customBase = (el('calExpCustomTitleInput')?.value || '').trim();
    const heading = customBase
      ? `${year}年 ${customBase} — 年間推移`
      : `${year}年 年間推移 Report${stats.selMonthsArr.length < 12 ? ` (${periodLabel})` : ''}`;
    const subLine = `ANNUAL OVERVIEW ${year}  ·  対象: ${periodLabel}  ·  活動日数 ${stats.totals.activeDays}日`;

    const summaryBadges = [
      { ...resolveCatThemeSpec('full', isDark, '#7c3aed'), badgeText: `配信 ${stats.totals.streams}回`, label: `配信 ${stats.totals.streams}回` },
      { ...resolveCatThemeSpec('game', isDark, '#0891b2'), badgeText: `${stats.totals.hours.toFixed(1)}h`, label: `${stats.totals.hours.toFixed(1)}h` },
      { ...resolveCatThemeSpec('singing', isDark, ''), badgeText: `歌枠 ${stats.totals.singing}回`, label: `歌枠 ${stats.totals.singing}回` },
      { ...resolveCatThemeSpec('event', isDark, ''), badgeText: `Event ${stats.totals.events}回`, label: `Event ${stats.totals.events}回` },
      { ...resolveCatThemeSpec('full', isDark, ''), badgeText: `Full ${stats.totals.full}本`, label: `Full ${stats.totals.full}本` },
      { ...resolveCatThemeSpec('short', isDark, ''), badgeText: `Short ${stats.totals.short}本`, label: `Short ${stats.totals.short}本` }
    ];
    if (stats.totals.release > 0) {
      summaryBadges.push({ ...resolveCatThemeSpec('release', isDark, ''), badgeText: `Release ${stats.totals.release}作`, label: `Release ${stats.totals.release}作` });
    }

    drawExportHeaderBarPt(ctx, 0, widthPt, headerHPt, `${year}`, heading, subLine, summaryBadges, pal);

    const bodyX = padX;
    const bodyY = headerHPt + padTop;
    const bodyW = widthPt - padX * 2;
    const bodyH = heightPt - headerHPt - padTop - padBottom;

    // 下段：12ヶ月×主要7指標クロス集計表の高さ確保
    const tableRowsCount = 8; // 見出し1行 + 7指標
    const tableRowH = isWide ? 14.8 : 16.0;
    const tableH = tableRowsCount * tableRowH;
    const sectionGap = isWide ? 9 : 11;

    // 上段：3列×2段の月別推移ミニチャート
    const chartsAreaH = bodyH - tableH - sectionGap;
    const chartGapX = isWide ? 11 : 10;
    const chartGapY = isWide ? 8.5 : 10;
    const chartW = (bodyW - chartGapX * 2) / 3;
    const chartH = (chartsAreaH - chartGapY) / 2;

    const chartDefs = [
      { key: 'streams', title: '月別 配信回数', unit: '回', data: stats.streamsM, total: stats.totals.streams, decimals: 0, catKey: 'full', hex: isDark ? '#a78bfa' : '#7c3aed' },
      { key: 'hours',   title: '月別 配信時間 (h)', unit: 'h', data: stats.hoursM, total: stats.totals.hours, decimals: 1, catKey: 'game', hex: isDark ? '#38bdf8' : '#0284c7' },
      { key: 'singing', title: '月別 歌枠数', unit: '回', data: stats.singingM, total: stats.totals.singing, decimals: 0, catKey: 'singing', hex: isDark ? '#fbbf24' : '#d97706' },
      { key: 'events',  title: '月別 イベント推移', unit: '回', data: stats.eventsM, total: stats.totals.events, decimals: 0, catKey: 'event', hex: isDark ? '#fb7185' : '#e11d48' },
      { key: 'full',    title: '月別 Full投稿数', unit: '本', data: stats.fullM, total: stats.totals.full, decimals: 0, catKey: 'full', hex: isDark ? '#c084fc' : '#8b5cf6' },
      { key: 'short',   title: '月別 Short投稿数', unit: '本', data: stats.shortM, total: stats.totals.short, decimals: 0, catKey: 'short', hex: isDark ? '#60a5fa' : '#2563eb' }
    ];

    chartDefs.forEach((cd, idx) => {
      const colIdx = idx % 3;
      const rowIdx = Math.floor(idx / 3);
      const cx = bodyX + colIdx * (chartW + chartGapX);
      const cy = bodyY + rowIdx * (chartH + chartGapY);

      // カード背景＆ヘアライン枠
      drawSharpRoundedRect(ctx, cx, cy, chartW, chartH, 3);
      ctx.fillStyle = pal.cardBg;
      ctx.fill();
      ctx.strokeStyle = pal.gridLine;
      ctx.lineWidth = 0.75;
      ctx.stroke();

      // チャートタイトル＆合計・月平均バッジ
      const headY = cy + 12.5;
      drawSharpRoundedRect(ctx, cx + 8, headY - 5, 2.4, 10, 1);
      ctx.fillStyle = cd.hex;
      ctx.fill();

      ctx.font = '700 9.8px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMain;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(cd.title, cx + 14, headY);

      const avgVal = stats.divisorMonths > 0 ? (cd.total / stats.divisorMonths) : 0;
      const totStr = cd.decimals > 0 ? cd.total.toFixed(1) : String(Math.round(cd.total));
      const avgStr = avgVal.toFixed(1);
      const statSummary = `計 ${totStr}${cd.unit}  (平均 ${avgStr}/月)`;
      ctx.font = '600 8.2px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'right';
      ctx.fillText(statSummary, cx + chartW - 8, headY);
      ctx.textAlign = 'left';

      // プロット領域
      const plotX = cx + 10;
      const plotW = chartW - 20;
      const plotTop = cy + 28;
      const plotBottom = cy + chartH - 17;
      const plotH = Math.max(30, plotBottom - plotTop);

      const maxVal = Math.max(...cd.data, avgVal, 1);
      const niceMax = maxVal * 1.16;

      // ベースライン＆中間ガイド線
      ctx.strokeStyle = pal.rowLine;
      ctx.lineWidth = 0.6;
      [0.5, 1.0].forEach(frac => {
        const gy = plotBottom - plotH * frac;
        ctx.beginPath();
        ctx.moveTo(plotX, gy);
        ctx.lineTo(plotX + plotW, gy);
        ctx.stroke();
      });

      // 月平均破線
      if (avgVal > 0) {
        const avgY = plotBottom - (avgVal / niceMax) * plotH;
        ctx.save();
        ctx.setLineDash([2.5, 2.2]);
        ctx.strokeStyle = hexToRgba(cd.hex, isDark ? 0.50 : 0.42);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(plotX, avgY);
        ctx.lineTo(plotX + plotW, avgY);
        ctx.stroke();
        ctx.restore();
      }

      // 1〜12月バー＆数値ラベル
      const slotW = plotW / 12;
      const barW = Math.min(13.5, slotW * 0.58);

      for (let m = 1; m <= 12; m++) {
        const val = Number(cd.data[m - 1]) || 0;
        const isSelM = stats.selSet.has(m);
        const centerX = plotX + (m - 0.5) * slotW;
        const bx = centerX - barW / 2;

        if (val > 0) {
          const bh = Math.max(1.8, (val / niceMax) * plotH);
          const by = plotBottom - bh;
          drawSharpRoundedRect(ctx, bx, by, barW, bh, 1.4);
          ctx.fillStyle = isSelM ? hexToRgba(cd.hex, isDark ? 0.85 : 0.82) : hexToRgba(cd.hex, isDark ? 0.22 : 0.20);
          ctx.fill();

          const vTxt = cd.decimals > 0 ? (val >= 100 ? String(Math.round(val)) : val.toFixed(1)) : String(Math.round(val));
          ctx.font = '700 7.6px "Inter", monospace';
          ctx.fillStyle = isSelM ? pal.textMain : pal.textMuted;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(vTxt, centerX, by - 1.5);
        }

        // X軸月ラベル
        ctx.font = `${isSelM ? '700' : '500'} 7.8px "Inter", "Noto Sans JP", sans-serif`;
        ctx.fillStyle = isSelM ? pal.textDow : hexToRgba(pal.textMuted, 0.45);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(`${m}月`, centerX, plotBottom + 3.5);
      }

      // ベースライン本線の引き直し
      ctx.strokeStyle = pal.gridStrongLine;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(plotX, plotBottom);
      ctx.lineTo(plotX + plotW, plotBottom);
      ctx.stroke();
      ctx.textAlign = 'left';
    });

    // 下段：12ヶ月×主要7指標クロス集計テーブル（約9pt）
    const tblY = bodyY + chartsAreaH + sectionGap;
    const labelColW = isWide ? 88 : 82;
    const sumColW = isWide ? 54 : 50;
    const avgColW = isWide ? 54 : 50;
    const monthColW = (bodyW - labelColW - sumColW - avgColW) / 12;

    // テーブルヘッダー背景
    ctx.fillStyle = pal.dowBarBg;
    ctx.fillRect(bodyX, tblY, bodyW, tableRowH);

    ctx.font = '700 8.6px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.textDow;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('月別集計項目', bodyX + 7, tblY + tableRowH / 2 + 0.3);

    for (let m = 1; m <= 12; m++) {
      const mx = bodyX + labelColW + (m - 0.5) * monthColW;
      const isSel = stats.selSet.has(m);
      ctx.font = `${isSel ? '700' : '500'} 8.6px "Inter", "Noto Sans JP", sans-serif`;
      ctx.fillStyle = isSel ? pal.textDate : pal.textMuted;
      ctx.textAlign = 'center';
      ctx.fillText(`${m}月`, mx, tblY + tableRowH / 2 + 0.3);
    }
    const sumCenterX = bodyX + labelColW + 12 * monthColW + sumColW / 2;
    const avgCenterX = bodyX + labelColW + 12 * monthColW + sumColW + avgColW / 2;
    ctx.font = '700 8.6px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.textDate;
    ctx.fillText('合計', sumCenterX, tblY + tableRowH / 2 + 0.3);
    ctx.fillText('月平均', avgCenterX, tblY + tableRowH / 2 + 0.3);

    const tableMetricRows = [
      { label: '配信回数', color: isDark ? '#a78bfa' : '#7c3aed', arr: stats.streamsM, tot: stats.totals.streams, dec: 0, unit: '回' },
      { label: '配信時間 (h)', color: isDark ? '#38bdf8' : '#0284c7', arr: stats.hoursM, tot: stats.totals.hours, dec: 1, unit: 'h' },
      { label: '歌枠回数', color: isDark ? '#fbbf24' : '#d97706', arr: stats.singingM, tot: stats.totals.singing, dec: 0, unit: '回' },
      { label: 'イベント', color: isDark ? '#fb7185' : '#e11d48', arr: stats.eventsM, tot: stats.totals.events, dec: 0, unit: '回' },
      { label: 'Full動画', color: isDark ? '#c084fc' : '#8b5cf6', arr: stats.fullM, tot: stats.totals.full, dec: 0, unit: '本' },
      { label: 'Short動画', color: isDark ? '#60a5fa' : '#2563eb', arr: stats.shortM, tot: stats.totals.short, dec: 0, unit: '本' },
      { label: '活動日数', color: isDark ? '#34d399' : '#059669', arr: stats.activeDaysM, tot: stats.totals.activeDays, dec: 0, unit: '日' }
    ];

    tableMetricRows.forEach((row, rIdx) => {
      const ry = tblY + (rIdx + 1) * tableRowH;
      const midY = ry + tableRowH / 2 + 0.3;

      if (rIdx % 2 === 1) {
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.018)' : 'rgba(15,23,42,0.014)';
        ctx.fillRect(bodyX, ry, bodyW, tableRowH);
      }

      ctx.strokeStyle = pal.rowLine;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(bodyX, ry);
      ctx.lineTo(bodyX + bodyW, ry);
      ctx.stroke();

      // 左ラベル＋カラードット
      drawSharpRoundedRect(ctx, bodyX + 7, midY - 3.5, 2.5, 7, 1);
      ctx.fillStyle = row.color;
      ctx.fill();
      ctx.font = '700 8.8px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMain;
      ctx.textAlign = 'left';
      ctx.fillText(row.label, bodyX + 13, midY);

      // 1〜12月の値
      for (let m = 1; m <= 12; m++) {
        const mx = bodyX + labelColW + (m - 0.5) * monthColW;
        const v = Number(row.arr[m - 1]) || 0;
        const isSel = stats.selSet.has(m);
        ctx.font = `${v > 0 && isSel ? '600' : '400'} 8.8px "Inter", monospace`;
        if (v === 0) {
          ctx.fillStyle = pal.textTimeDash;
          ctx.textAlign = 'center';
          ctx.fillText('–', mx, midY);
        } else {
          ctx.fillStyle = isSel ? pal.textMain : pal.textMuted;
          ctx.textAlign = 'center';
          ctx.fillText(row.dec > 0 ? v.toFixed(1) : String(Math.round(v)), mx, midY);
        }
      }

      // 合計＆月平均
      const totTxt = row.dec > 0 ? `${row.tot.toFixed(1)}${row.unit}` : `${Math.round(row.tot)}${row.unit}`;
      const avgTxt = `${(stats.divisorMonths > 0 ? row.tot / stats.divisorMonths : 0).toFixed(1)}`;
      ctx.font = '700 8.9px "Inter", "Noto Sans JP", monospace';
      ctx.fillStyle = pal.textDate;
      ctx.textAlign = 'center';
      ctx.fillText(totTxt, sumCenterX, midY);
      ctx.font = '600 8.6px "Inter", monospace';
      ctx.fillStyle = pal.textMuted;
      ctx.fillText(avgTxt, avgCenterX, midY);
    });

    // テーブル縦区切り線＆外枠
    ctx.strokeStyle = pal.gridLine;
    ctx.lineWidth = 0.65;
    [
      bodyX + labelColW,
      bodyX + labelColW + 12 * monthColW,
      bodyX + labelColW + 12 * monthColW + sumColW
    ].forEach(vx => {
      ctx.beginPath();
      ctx.moveTo(vx, tblY);
      ctx.lineTo(vx, tblY + tableH);
      ctx.stroke();
    });
    ctx.strokeStyle = pal.gridStrongLine;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(bodyX, tblY, bodyW, tableH);

    ctx.restore();
    return {
      canvas,
      pdfWidthPt: widthPt,
      pdfHeightPt: heightPt,
      titleLabel: `${year}年 年間推移`,
      fileStem: `00_${year}_annual-trend`
    };
  }

  // -------------------------------------------------------------------------
  // 1) 一覧レイアウト描画（sizeMode: 'auto' | 'a4' | '16_9'）
  //    - '16_9' : 全予定を1行表示（maxLines=1）で2〜3段に自動配分し全件表示
  //    - 'a4'   : A4縦固定 (595.28 × 841.89 pt, 約10pt基準)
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

    const widthPt = isWide ? WIDE_16_9_W_PT : A4_LONG_PT;
    const fixedHeightPt = isWide ? WIDE_16_9_H_PT : A4_SHORT_PT;
    const headerHPt = isWide ? 46 : 48;
    const padX = isWide ? 16 : 15;
    const padTop = isWide ? 7 : 7.5;
    const padBottom = isWide ? 9 : 9.5;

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
      const colGap = effCols >= 3 ? 13 : (isWide ? 18 : (isA4 ? 15 : 20));
      const colW = effCols === 1
        ? (widthPt - padX * 2)
        : (widthPt - padX * 2 - colGap * (effCols - 1)) / effCols;

      const dateFont = Math.round(titlePt * 10) / 10;
      const timeFont = Math.max(8.0, Math.round((titlePt - 1.0) * 10) / 10);
      const tagFont = Math.max(7.4, Math.round((titlePt - 1.7) * 10) / 10);
      const dateColW = Math.round(dateFont * 4.75);
      const timeColW = calExpOpts.time ? Math.round(timeFont * 3.05) : 0;
      const uniformTagW = computeUniformTagW(tagFont);
      const tagAdvance = calExpOpts.catTag ? (uniformTagW + 6.5) : 6.5;
      const availTitleW = Math.max(40, colW - dateColW - timeColW - tagAdvance - 1);
      const singleRowH = Math.round((titlePt + 4.2) * 10) / 10;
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
      const holFont = Math.max(7.0, Math.round((spec.tagFont - 0.4) * 10) / 10);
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
    const pageSlices = [];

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
            // 16:9 ワイド：すべて1行表示（maxLines=1）に統一し、2段〜3段で全件収容
            buildSpec(2, 10.4, 1, 4.8, 2.0),
            buildSpec(2, 10.0, 1, 4.2, 1.7),
            buildSpec(3, 10.2, 1, 4.4, 1.8),
            buildSpec(3, 10.0, 1, 4.0, 1.6),
            buildSpec(3, 9.6,  1, 3.4, 1.4),
            buildSpec(3, 9.2,  1, 2.9, 1.2),
            buildSpec(3, 8.8,  1, 2.4, 1.0),
            buildSpec(3, 8.3,  1, 2.0, 0.8)
          ]
        : [
            // A4横向き（841.89 × 595.28 pt）：ゆとりのある2段〜3段で約10pt（10.5〜9.0pt）を維持して1枚に収容
            buildSpec(2, 10.5, 2, 5.2, 2.2),
            buildSpec(2, 10.2, 1, 4.6, 1.9),
            buildSpec(2, 9.8,  1, 3.9, 1.6),
            buildSpec(3, 10.2, 1, 4.6, 1.9),
            buildSpec(3, 10.0, 1, 4.1, 1.7),
            buildSpec(3, 9.6,  1, 3.5, 1.4),
            buildSpec(3, 9.2,  1, 3.0, 1.2),
            buildSpec(3, 8.8,  1, 2.5, 1.0)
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
        const fallbackCols = 3;
        chosenSpec = buildSpec(fallbackCols, 9.6, 1, 3.6, 1.5);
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
    return pageSlices.map((slice, pIdx) => {
      const c = document.createElement('canvas');
      c.width = Math.round(widthPt * renderScale);
      c.height = Math.round(slice.pageH * renderScale);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.scale(renderScale, renderScale);

      ctx.fillStyle = pal.pageBg;
      ctx.fillRect(0, 0, widthPt, slice.pageH);

      const pageBadge = totalPages > 1 ? `${pIdx + 1} / ${totalPages}` : '';
      drawMonthExportHeaderBarPt(ctx, 0, widthPt, headerHPt, year, month, items, activeDays.length, pal, isDark, pageBadge);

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

            const isExclItem = !!(it && it.isExcluded);
            const strikeCol = hexToRgba(pal.textMuted, isDark ? 0.55 : 0.52);
            ctx.font = `${isExclItem ? '500' : pal.titleWeight} ${chosenSpec.titleFont}px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = isExclItem ? pal.textMuted : pal.textMain;
            if (lines.length === 1) {
              ctx.textBaseline = 'middle';
              ctx.fillText(lines[0], curX, firstLineMidY + 0.3);
              if (isExclItem && lines[0]) {
                drawExcludedStrikethrough(ctx, curX, firstLineMidY + 0.3, ctx.measureText(lines[0]).width, strikeCol);
              }
            } else {
              ctx.textBaseline = 'top';
              const topPad = Math.max(1, (rowH - lines.length * chosenSpec.lineLead) / 2);
              lines.forEach((ln, lIdx) => {
                const ly = itemY + topPad + lIdx * chosenSpec.lineLead;
                ctx.fillText(ln, curX, ly);
                if (isExclItem && ln) {
                  drawExcludedStrikethrough(ctx, curX, ly + chosenSpec.titleFont * 0.54, ctx.measureText(ln).width, strikeCol);
                }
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
  }

  // -------------------------------------------------------------------------
  // 2) 7曜カレンダーレイアウト描画（sizeMode: 'auto' | 'a4' | '16_9'）
  //    - '16_9' : 全日の予定を 1/2 と同じ1行フラットバー（[タグ] [時刻] [タイトル]）に統一し、
  //               「＋他●件」の省略を一切出さず全件を表示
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
    const dayHeadH = isWide ? 14.8 : 16;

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

    if (isWide) {
      // 16:9ワイド：各週の日付ヘッダー高を除いた純粋なアイテム領域を、週の最大予定数に比例配分して全件収容を保証
      heightPt = WIDE_16_9_H_PT;
      const availWeeksH = heightPt - headerHPt - padTop - dowH - padBottom;
      const perWeekOverhead = dayHeadH + 2.2;
      const pureItemsPool = Math.max(80, availWeeksH - weekCount * perWeekOverhead);
      const slotWeights = maxItemsPerWeek.map(cnt => Math.max(2, cnt));
      const weightSum = slotWeights.reduce((a, b) => a + b, 0) || 1;
      weekHeights = slotWeights.map(sw => perWeekOverhead + (sw / weightSum) * pureItemsPool);
    } else if (isA4) {
      heightPt = A4_SHORT_PT;
      const availWeeksH = heightPt - headerHPt - padTop - dowH - padBottom;
      const perWeekOverhead = dayHeadH + 2.5;
      const pureItemsPool = Math.max(80, availWeeksH - weekCount * perWeekOverhead);
      const slotWeights = maxItemsPerWeek.map(cnt => (cnt <= 1 ? 2.2 : (cnt === 2 ? 3.2 : Math.max(3.6, cnt * 1.05))));
      const weightSum = slotWeights.reduce((a, b) => a + b, 0) || 1;
      weekHeights = slotWeights.map(sw => perWeekOverhead + (sw / weightSum) * pureItemsPool);
    } else {
      // 可変サイズ（auto）：予定が多い週も上限で切らず全件収容できる高さを確保
      weekHeights = maxItemsPerWeek.map(cnt => {
        if (cnt <= 2) return 96;
        if (cnt === 3) return dayHeadH + 10 + 3 * 27;
        return dayHeadH + 8 + cnt * 17.5;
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
    drawMonthExportHeaderBarPt(ctx, 0, widthPt, headerHPt, year, month, items, activeDaysCount, pal, isDark, '');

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
        ctx.fillText(String(dayNum), cellX + 4.5, curRowY + 8.4);

        if (holName) {
          const numW = ctx.measureText(String(dayNum)).width;
          ctx.font = `${isDark ? '500' : '600'} 8px "Noto Sans JP", sans-serif`;
          ctx.fillStyle = pal.sunSubText;
          ctx.textAlign = 'right';
          ctx.fillText(truncateCanvasText(ctx, holName, cellW - numW - 11), cellX + cellW - 4, curRowY + 8.4);
          ctx.textAlign = 'left';
        }

        const dayItems = byDay.get(dayNum) || [];
        if (!dayItems.length) continue;

        const availItemsH = rowH - dayHeadH - 2.0;
        const innerX = cellX + 3;
        const innerW = cellW - 6;

        // 16:9 モードでは全セルを 1/2 スタイルの1行表示に統一（2行スタック不使用）
        const hasAnyMetaOpt = calExpOpts.catTag || calExpOpts.time;
        const canStackedTwoLine = !isWide && dayItems.length <= 2 && availItemsH >= dayItems.length * (hasAnyMetaOpt ? 38.0 : 26.0);
        const canStackedOneLine = !isWide && !canStackedTwoLine && dayItems.length <= 3 && availItemsH >= dayItems.length * (hasAnyMetaOpt ? 26.8 : 16.5);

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

            const isExclItem = !!(it && it.isExcluded);
            ctx.fillStyle = hexToRgba(bCol.accent, isExclItem ? (isDark ? 0.055 : 0.045) : pal.itemStripAlpha);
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

            const strikeCol = hexToRgba(pal.textMuted, isDark ? 0.55 : 0.52);
            ctx.font = `${isExclItem ? '500' : pal.titleWeight} ${titlePt}px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = isExclItem ? pal.textMuted : pal.textMain;
            ctx.textBaseline = 'top';
            wrappedLines.forEach((ln, lIdx) => {
              const ly = textY + lIdx * lineLead;
              ctx.fillText(ln, innerX + 5.2, ly);
              if (isExclItem && ln) {
                drawExcludedStrikethrough(ctx, innerX + 5.2, ly + titlePt * 0.54, ctx.measureText(ln).width, strikeCol);
              }
            });

            iy += itemH + 1.0;
          }
        } else {
          // 1行フラットバー（1/2 スタイル）：16:9 と 可変サイズでは省略を一切行わず 100% 全件を表示
          const forceShowAll = isWide || !isFixedPage;
          const maxCapSlotH = isWide ? 16.4 : 17.5;
          let slotH = Math.min(maxCapSlotH, availItemsH / Math.max(1, dayItems.length));
          let maxVis = dayItems.length;

          if (!forceShowAll && slotH < 10.4) {
            slotH = 11.0;
            maxVis = Math.max(1, Math.floor((availItemsH - 9.5) / slotH));
          }

          const titlePt = slotH >= 15.2 ? 9.4 : (slotH >= 13.0 ? 8.9 : Math.max(6.8, Math.round(slotH * 0.69 * 10) / 10));
          const subPt = slotH >= 15.2 ? 8.0 : (slotH >= 13.0 ? 7.5 : Math.max(6.1, Math.round(slotH * 0.60 * 10) / 10));
          const gapV = slotH >= 12.5 ? 1.2 : 0.8;
          let iy = curRowY + dayHeadH;

          for (let idx = 0; idx < Math.min(dayItems.length, maxVis); idx++) {
            const it = dayItems[idx];
            const bCol = resolveExportBadgeColors(it, isDark);
            const barH = Math.max(6.5, slotH - gapV);
            const midY = iy + barH / 2;

            const isExclItem = !!(it && it.isExcluded);
            ctx.fillStyle = hexToRgba(bCol.accent, isExclItem ? (isDark ? 0.055 : 0.045) : pal.itemStripAlpha);
            ctx.fillRect(innerX, iy, innerW, barH);
            ctx.fillStyle = bCol.barColor;
            ctx.fillRect(innerX, iy, 2.0, barH);

            let cx = innerX + 4.5;
            if (calExpOpts.catTag) {
              ctx.font = `700 ${subPt}px "Inter", "Noto Sans JP", sans-serif`;
              const tw = Math.min(36, Math.ceil(ctx.measureText(bCol.badgeText).width) + 5.2);
              const th = Math.min(barH - 1.0, Math.max(6.8, subPt + 2.6));
              const shortLbl = truncateCanvasText(ctx, bCol.badgeText, tw - 3);
              drawTintedCategoryPill(ctx, cx, midY - th / 2, tw, th, 1.5, { ...bCol, badgeText: shortLbl }, subPt);
              cx += tw + 3.0;
            }
            if (calExpOpts.time && (!calExpOpts.catTag || isWide || cellW >= 114)) {
              const tm = extractItemTimeHHMM(it);
              if (tm) {
                ctx.font = `500 ${subPt}px "Inter", monospace`;
                ctx.fillStyle = pal.textTime;
                ctx.textBaseline = 'middle';
                ctx.fillText(tm, cx, midY + 0.3);
                cx += Math.ceil(ctx.measureText('00:00').width) + 2.8;
              }
            }

            const cleanT = typeof cleanSingleLineField === 'function'
              ? cleanSingleLineField(it.title || '(無題)')
              : String(it.title || '(無題)').trim();
            ctx.font = `${isExclItem ? '500' : pal.titleWeight} ${titlePt}px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = isExclItem ? pal.textMuted : pal.textMain;
            ctx.textBaseline = 'middle';
            const dispOneLineT = truncateCanvasText(ctx, cleanT, Math.max(14, innerX + innerW - cx - 1.5));
            ctx.fillText(dispOneLineT, cx, midY + 0.3);
            if (isExclItem && dispOneLineT) {
              drawExcludedStrikethrough(ctx, cx, midY + 0.3, ctx.measureText(dispOneLineT).width, hexToRgba(pal.textMuted, isDark ? 0.55 : 0.52));
            }

            iy += slotH;
          }

          if (!forceShowAll && dayItems.length > maxVis) {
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

  function buildAllRequestedPageSpecs(sizeMode, renderScale) {
    const isDark = calExpTheme === 'dark';
    const effSize = ['auto', 'a4', '16_9'].includes(sizeMode) ? sizeMode : 'auto';
    const months = getSortedSelectedMonths();
    const monthSet = new Set(months);
    const byMonthMap = getFilteredYearAllMonthsMap(calExpYear);

    const specs = [];
    let seqNo = 1;

    if (selectedCalExpTypes.has('trend')) {
      const trendSpec = captureWrappedSummaryPageSpec(calExpYear, monthSet, isDark, effSize, renderScale);
      trendSpec.seqIndex = seqNo++;
      specs.push(trendSpec);
    }

    months.forEach(m => {
      const mItems = byMonthMap.get(m) || [];
      const mmStr = String(m).padStart(2, '0');

      if (selectedCalExpTypes.has('grid')) {
        const gridCanvases = buildGridSchedulePages(calExpYear, m, mItems, isDark, effSize, renderScale);
        gridCanvases.forEach((cv, idx) => {
          const sfx = gridCanvases.length > 1 ? `-p${idx + 1}` : '';
          const pdfDims = resolveCanvasPdfPts(cv, effSize, A4_LONG_PT);
          specs.push({
            seqIndex: seqNo++,
            canvas: cv,
            pdfWidthPt: pdfDims.pdfWidthPt,
            pdfHeightPt: pdfDims.pdfHeightPt,
            titleLabel: `${calExpYear}年${m}月 カレンダー${gridCanvases.length > 1 ? ` (${idx + 1}/${gridCanvases.length})` : ''}`,
            fileStem: `${String(seqNo - 1).padStart(2, '0')}_${calExpYear}-${mmStr}_calendar${sfx}`
          });
        });
      }

      if (selectedCalExpTypes.has('list')) {
        const listCanvases = buildListSchedulePages(calExpYear, m, mItems, isDark, effSize, renderScale);
        listCanvases.forEach((cv, idx) => {
          const sfx = listCanvases.length > 1 ? `-p${idx + 1}` : '';
          const pdfDims = resolveCanvasPdfPts(cv, effSize, A4_LONG_PT);
          specs.push({
            seqIndex: seqNo++,
            canvas: cv,
            pdfWidthPt: pdfDims.pdfWidthPt,
            pdfHeightPt: pdfDims.pdfHeightPt,
            titleLabel: `${calExpYear}年${m}月 一覧${listCanvases.length > 1 ? ` (${idx + 1}/${listCanvases.length})` : ''}`,
            fileStem: `${String(seqNo - 1).padStart(2, '0')}_${calExpYear}-${mmStr}_list${sfx}`
          });
        });
      }

      if (selectedCalExpTypes.has('highlight')) {
        const hlMod = window.__calExpHighlight;
        if (!hlMod) return;
        const hlCanvases = typeof hlMod.buildHighlightSchedulePages === 'function'
          ? hlMod.buildHighlightSchedulePages(calExpYear, m, isDark, effSize, renderScale)
          : [hlMod.buildHighlightSchedulePage(calExpYear, m, isDark, effSize, renderScale)];
        hlCanvases.forEach((hlCanvas, idx) => {
          const sfx = hlCanvases.length > 1 ? `-p${idx + 1}` : '';
          const pdfDims = resolveCanvasPdfPts(hlCanvas, effSize, A4_LONG_PT);
          specs.push({
            seqIndex: seqNo++,
            canvas: hlCanvas,
            pdfWidthPt: pdfDims.pdfWidthPt,
            pdfHeightPt: pdfDims.pdfHeightPt,
            titleLabel: `${calExpYear}年${m}月 活動ハイライト${hlCanvases.length > 1 ? ` (${idx + 1}/${hlCanvases.length})` : ''}`,
            fileStem: `${String(seqNo - 1).padStart(2, '0')}_${calExpYear}-${mmStr}_highlights${sfx}`
          });
        });
      }
    });

    return specs;
  }

  // -------------------------------------------------------------------------
  // 3) テキスト書き出し生成（複数月・年一括・年間推移サマリー対応）
  // -------------------------------------------------------------------------
  function buildAnnualTrendTextBlock(year, monthSet) {
    const stats = computeAnnualTrendStats(year, monthSet);
    const periodLbl = formatSelectedMonthsCompactLabel(stats.selMonthsArr);
    const lines = [
      `■ ${year}年 年間推移サマリー（対象: ${periodLbl}）`,
      `配信: ${stats.totals.streams}回 (${stats.totals.hours.toFixed(1)}h) ／ 歌枠: ${stats.totals.singing}回 (${stats.totals.songs}曲) ／ イベント: ${stats.totals.events}回 ／ Full: ${stats.totals.full}本 ／ Short: ${stats.totals.short}本${stats.totals.release ? ` ／ Release: ${stats.totals.release}作` : ''} ／ 活動日数: ${stats.totals.activeDays}日`,
      '────────────────────────────────────────'
    ];
    stats.selMonthsArr.forEach(m => {
      const mm = String(m).padStart(2, '0');
      lines.push(
        `  ${mm}月 | 配信 ${String(stats.streamsM[m - 1]).padStart(2, ' ')}回 (${stats.hoursM[m - 1].toFixed(1).padStart(5, ' ')}h) · 歌枠 ${stats.singingM[m - 1]}回 · Event ${stats.eventsM[m - 1]}回 · Full ${stats.fullM[m - 1]}本 · Short ${stats.shortM[m - 1]}本 (${stats.activeDaysM[m - 1]}日)`
      );
    });
    return lines.join('\n');
  }

  function buildSingleMonthExportText(year, month, items) {
    if (calExpTextFormat === 'template') {
      return window.__calExpHighlight ? window.__calExpHighlight.buildMonthlyFixedPhraseText(year, month) : '';
    }
    const mm = String(month).padStart(2, '0');
    const validItems = items.filter(it => it && !it.isExcluded);
    const exclCnt = items.length - validItems.length;
    const validDaySet = new Set(validItems.map(it => it.day));
    const heading = `${year}年${month}月 ${getEffectiveHeadingText()}`;
    const lines = [heading];

    if (calExpOpts.summary) {
      const badges = buildSummaryBadgesData(items, false);
      const sumParts = badges.map(b => `${b.rawLabel}:${b.count}`);
      const cntHead = exclCnt > 0
        ? `計${validItems.length}件＋除外${exclCnt}件（活動日:${validDaySet.size}日）`
        : `計${items.length}件（活動日:${validDaySet.size}日）`;
      lines.push(`${cntHead}${sumParts.length ? ` ／ ${sumParts.join(' · ')}` : ''}`);
    }
    lines.push('────────────────────────────────────────');

    if (!items.length) {
      lines.push('（該当する活動データはありません）');
      return lines.join('\n');
    }

    const formatTitleWithExcl = (it) => {
      const rawT = typeof cleanSingleLineField === 'function'
        ? cleanSingleLineField(it.title || '(無題)')
        : String(it.title || '(無題)').trim();
      return it && it.isExcluded ? `(除外) ${rawT}` : rawT;
    };

    const formatItemPart = (it) => {
      const tm = calExpOpts.time ? extractItemTimeHHMM(it) : '';
      const tag = calExpOpts.catTag ? `[${resolveExportBadgeColors(it, false).badgeText}]` : '';
      return [tm, tag, formatTitleWithExcl(it)].filter(Boolean).join(' ');
    };

    if (calExpTextFormat === 'category') {
      const cats = typeof AUTO_CAL_BASE_CATS !== 'undefined' ? AUTO_CAL_BASE_CATS : [];
      cats.forEach(c => {
        const sub = items.filter(it => it.baseCat === c.key);
        if (!sub.length) return;
        const subExcl = sub.filter(it => it.isExcluded).length;
        const subValid = sub.length - subExcl;
        const subCntLbl = subExcl > 0 ? `${subValid}件＋除外${subExcl}件` : `${sub.length}件`;
        lines.push(`\n■ ${c.label}（${subCntLbl}）`);
        sub.forEach(it => {
          const dd = String(it.day).padStart(2, '0');
          const dow = DOW_JA[new Date(year, month - 1, it.day).getDay()];
          const tm = calExpOpts.time ? extractItemTimeHHMM(it) : '';
          lines.push(`  ${mm}/${dd}(${dow})${tm ? ` ${tm}` : ''}  ${formatTitleWithExcl(it)}`);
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
      lines.push([`${mm}/${dd}(${dow})`, tm, tag, formatTitleWithExcl(it)].filter(Boolean).join(' '));
    });
    return lines.join('\n');
  }

  function buildFullBatchExportText() {
    const months = getSortedSelectedMonths();
    const monthSet = new Set(months);
    const byMonthMap = getFilteredYearAllMonthsMap(calExpYear);
    const blocks = [];

    if (calExpTextFormat === 'template') {
      months.forEach(m => {
        if (window.__calExpHighlight) blocks.push(window.__calExpHighlight.buildMonthlyFixedPhraseText(calExpYear, m));
      });
      return blocks.join('\n\n');
    }

    if (selectedCalExpTypes.has('trend')) {
      blocks.push(buildAnnualTrendTextBlock(calExpYear, monthSet));
    }
    if (selectedCalExpTypes.has('grid') || selectedCalExpTypes.has('list') || selectedCalExpTypes.has('highlight')) {
      months.forEach(m => {
        let block = buildSingleMonthExportText(calExpYear, m, byMonthMap.get(m) || []);
        if (selectedCalExpTypes.has('highlight')) {
          const hl = window.__calExpHighlight ? window.__calExpHighlight.getMonthHighlightEntry(calExpYear, m) : {};
          const noteTxt = String(hl.text || '').trim();
          if (noteTxt) {
            const hd = String(hl.heading || '').trim() || 'その他ご報告・活動メモ';
            block += `\n\n■ ${hd}\n${noteTxt}`;
          }
        }
        blocks.push(block);
      });
    }
    return blocks.join('\n\n========================================\n\n');
  }

  // -------------------------------------------------------------------------
  // 4) 純JS A4横/縦混在対応 マルチページ PDF 1.4 ＆ 純JS ZIPアーカイブ生成
  // -------------------------------------------------------------------------
  function dataUrlToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1] || '';
    const bin = atob(base64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function buildMixedA4PdfBlobFromSpecs(pageSpecs) {
    const nPages = pageSpecs.length;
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

    pageSpecs.forEach((spec, idx) => {
      const canvas = spec.canvas;
      const wPt = Number(spec.pdfWidthPt || A4_LONG_PT).toFixed(2);
      const hPt = Number(spec.pdfHeightPt || A4_SHORT_PT).toFixed(2);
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

  // 純JS CRC32 ＆ PKZIP (STORE方式・UTF-8ファイル名対応) ビルダー（複数画像の一括ZIP保存用）
  let _crc32Table = null;
  function computeCrc32(u8) {
    if (!_crc32Table) {
      _crc32Table = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        _crc32Table[n] = c >>> 0;
      }
    }
    let crc = 0xffffffff;
    for (let i = 0; i < u8.byteLength; i++) {
      crc = _crc32Table[(crc ^ u8[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function buildStoreZipBlob(fileEntries) {
    const enc = new TextEncoder();
    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

    const localChunks = [];
    const centralChunks = [];
    let localOffset = 0;
    let centralLen = 0;

    fileEntries.forEach(entry => {
      const nameBytes = enc.encode(entry.name);
      const dataBytes = entry.bytes;
      const crc = computeCrc32(dataBytes);
      const sz = dataBytes.byteLength;
      const flags = 0x0800; // UTF-8 filename bit

      const lh = new Uint8Array(30);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, flags, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, sz, true);
      lv.setUint32(22, sz, true);
      lv.setUint16(26, nameBytes.byteLength, true);
      lv.setUint16(28, 0, true);

      localChunks.push(lh, nameBytes, dataBytes);

      const ch = new Uint8Array(46);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, flags, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, sz, true);
      cv.setUint32(24, sz, true);
      cv.setUint16(28, nameBytes.byteLength, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, localOffset, true);

      centralChunks.push(ch, nameBytes);
      centralLen += 46 + nameBytes.byteLength;
      localOffset += 30 + nameBytes.byteLength + sz;
    });

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, fileEntries.length, true);
    ev.setUint16(10, fileEntries.length, true);
    ev.setUint32(12, centralLen, true);
    ev.setUint32(16, localOffset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localChunks, ...centralChunks, eocd], { type: 'application/zip' });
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

  function buildExportBundleBaseName(suffix) {
    const months = getSortedSelectedMonths();
    const typesArr = ['trend', 'grid', 'list', 'highlight'].filter(t => selectedCalExpTypes.has(t));
    const typeSlug = typesArr.length > 1
      ? 'bundle'
      : (typesArr[0] === 'trend'
          ? 'annual-trend'
          : (typesArr[0] === 'list' ? 'list' : (typesArr[0] === 'highlight' ? 'highlights' : 'calendar')));

    let periodSlug = '';
    if (typesArr.length === 1 && typesArr[0] === 'trend' && months.length === 12) {
      periodSlug = `${calExpYear}`;
    } else if (months.length === 1) {
      periodSlug = `${calExpYear}-${String(months[0]).padStart(2, '0')}`;
    } else if (months.length === 12) {
      periodSlug = `${calExpYear}-all`;
    } else {
      periodSlug = `${calExpYear}-${String(months[0]).padStart(2, '0')}to${String(months[months.length - 1]).padStart(2, '0')}`;
    }
    return `yukimi-report-${periodSlug}-${typeSlug}${suffix ? `-${suffix}` : ''}`;
  }

  // -------------------------------------------------------------------------
  // 5) Resultモーダル統合UI同期＆複数月・複数項目選択コントロール
  // -------------------------------------------------------------------------
  function populateCalExpYearAndMonthControls(byMonthMap) {
    const ySel = el('calExpYearSelect');
    if (ySel) {
      const availYears = (typeof getAvailableYears === 'function' ? getAvailableYears() : [new Date().getFullYear()]).slice();
      if (!availYears.includes(calExpYear)) availYears.push(calExpYear);
      availYears.sort((a, b) => b - a);
      ySel.innerHTML = availYears.map(y => `<option value="${y}">${y}年</option>`).join('');
      ySel.value = String(calExpYear);
    }

    const months = getSortedSelectedMonths();
    const btnTxt = el('calExpMonthPickerBtnText');
    if (btnTxt) btnTxt.textContent = formatSelectedMonthsCompactLabel(months);

    const recMonths = getRecordedMonthsForYear(calExpYear);
    const isFullYearBatch = months.length >= 2 && (
      months.length === 12 ||
      (recMonths.length >= 2 && recMonths.every(m => selectedCalExpMonths.has(m)))
    );
    const fyBtn = el('calExpFullYearBtn');
    if (fyBtn) {
      fyBtn.className = isFullYearBatch ? 'cal-exp-batch-btn-on' : 'cal-exp-batch-btn-off';
    }

    const gridEl = el('calExpMonthCheckGrid');
    if (gridEl) {
      const map = byMonthMap || getFilteredYearAllMonthsMap(calExpYear);
      gridEl.innerHTML = Array.from({ length: 12 }, (_, idx) => {
        const m = idx + 1;
        const cnt = (map.get(m) || []).length;
        const checked = selectedCalExpMonths.has(m);
        return `<label class="flex items-center justify-between gap-1 px-2 py-1.5 rounded-md border ${checked ? 'bg-purple-50 border-purple-300 text-purple-900' : 'bg-white border-slate-200/80 text-slate-600 hover:bg-purple-50/50'} cursor-pointer select-none">
          <span class="inline-flex items-center gap-1 min-w-0">
            <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleCalExpMonthOption(${m})" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
            <span class="font-bold">${m}月</span>
          </span>
          <span class="font-mono text-[10px] ${cnt > 0 ? 'text-slate-400' : 'text-slate-300'}">${cnt}</span>
        </label>`;
      }).join('');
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

  function syncCalExportControlsUI(byMonthMap, previewPageCount) {
    populateCalExpYearAndMonthControls(byMonthMap);

    const isImg = calExpMode === 'image';
    if (el('calExpModeBtn-image')) el('calExpModeBtn-image').className = isImg ? 'seg-sm-on' : 'seg-sm-off';
    if (el('calExpModeBtn-text')) el('calExpModeBtn-text').className = !isImg ? 'seg-sm-on' : 'seg-sm-off';

    el('calExpImageControls')?.classList.toggle('hidden', !isImg);
    el('calExpImageActionBtns')?.classList.toggle('hidden', !isImg);
    el('calExpImagePreviewWrap')?.classList.toggle('hidden', !isImg);
    el('calExpTextControls')?.classList.toggle('hidden', isImg);
    el('calExpTextActionBtns')?.classList.toggle('hidden', isImg);
    el('calExpTextPreviewWrap')?.classList.toggle('hidden', isImg);

    ['grid', 'list', 'highlight', 'trend'].forEach(t => {
      const on = selectedCalExpTypes.has(t);
      const b = el(`calExpTypeBtn-${t}`);
      const mk = el(`calExpTypeMark-${t}`);
      if (b) b.className = on ? 'cal-exp-type-chk-on' : 'cal-exp-type-chk-off';
      if (mk) mk.textContent = on ? '☑' : '☐';
    });

    ['light', 'dark'].forEach(k => {
      const b = el(`calExpThemeBtn-${k}`);
      if (b) b.className = calExpTheme === k ? 'seg-sm-on' : 'seg-sm-off';
    });
    ['auto', 'a4', '16_9'].forEach(k => {
      const b = el(`calExpSizeBtn-${k}`);
      if (b) b.className = calExpPreviewSize === k ? 'seg-sm-on' : 'seg-sm-off';
    });
    ['chrono', 'daily_sns', 'category', 'template'].forEach(k => {
      const b = el(`calExpTxtFmtBtn-${k}`);
      if (b) b.className = calExpTextFormat === k ? 'seg-sm-on' : 'seg-sm-off';
    });
    const txtPhraseEditBtn = el('calExpTextPhraseEditBtn');
    if (txtPhraseEditBtn) {
      txtPhraseEditBtn.classList.toggle('hidden', isImg || calExpTextFormat !== 'template');
    }

    if (window.__calExpHighlight) {
      window.__calExpHighlight.syncHighlightEditorPanelUI();
      if (typeof window.__calExpHighlight.syncPhraseTemplateBarUI === 'function') {
        window.__calExpHighlight.syncPhraseTemplateBarUI();
      }
    }

    const pCnt = previewPageCount || 1;
    const sizeShortLbl = calExpPreviewSize === '16_9' ? '16:9' : (calExpPreviewSize === 'a4' ? 'A4' : '可変');
    const jpgLbl = el('calExpJpgBtnText');
    const pngLbl = el('calExpPngBtnText');
    const pdfLbl = el('calExpPdfBtnText');
    const pdfBtn = el('calExpPdfBtn');
    if (jpgLbl) jpgLbl.textContent = pCnt >= 2 ? 'JPG(ZIP)' : 'JPG';
    if (pngLbl) pngLbl.textContent = pCnt >= 2 ? 'PNG(ZIP)' : 'PNG';
    if (pdfLbl) {
      pdfLbl.textContent = pCnt >= 2 ? `PDF (${pCnt}p·${sizeShortLbl})` : `PDF (${sizeShortLbl})`;
    }
    if (pdfBtn) {
      const sizeDetail = calExpPreviewSize === '16_9'
        ? '16:9ワイド比率'
        : (calExpPreviewSize === 'a4' ? 'A4横比率 (297×210mm)' : '内容に応じた可変サイズ比率');
      pdfBtn.title = pCnt >= 2
        ? `選択中の${sizeDetail}で全${pCnt}ページを1つのPDFにまとめて保存`
        : `選択中の${sizeDetail}でPDFとして保存`;
    }

    if (el('calExpOptTime')) el('calExpOptTime').checked = !!calExpOpts.time;
    if (el('calExpOptCatTag')) el('calExpOptCatTag').checked = !!calExpOpts.catTag;
    if (el('calExpOptSummary')) el('calExpOptSummary').checked = !!calExpOpts.summary;
    if (el('calExpOptShowExcluded')) el('calExpOptShowExcluded').checked = !!calExpOpts.showExcluded;

    const exclLbl = el('calExpOptShowExcludedLabel');
    if (exclLbl) {
      const months = getSortedSelectedMonths();
      const allIncMap = getFilteredYearAllMonthsMap(calExpYear, true);
      let availExclCnt = 0;
      months.forEach(m => {
        (allIncMap.get(m) || []).forEach(it => {
          if (it && it.isExcluded) availExclCnt += 1;
        });
      });
      exclLbl.textContent = availExclCnt > 0 ? `エラー・除外も表示 (${availExclCnt})` : 'エラー・除外も表示';
    }

    const customHeadingActive = !!String(el('calExpCustomTitleInput')?.value || '').trim();
    const nonDefaultDispOpts =
      !calExpOpts.time || !calExpOpts.catTag || !calExpOpts.summary || !!calExpOpts.showExcluded || customHeadingActive;
    const dispDot = el('calExpDisplayOptsBadge');
    const dispBtn = el('calExpDisplayOptsBtn');
    if (dispDot) dispDot.classList.toggle('hidden', !nonDefaultDispOpts);
    if (dispBtn) {
      dispBtn.className = nonDefaultDispOpts
        ? 'inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-purple-400 bg-purple-50 hover:bg-purple-100 text-[10.5px] font-bold text-purple-900 cursor-pointer whitespace-nowrap'
        : 'inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-slate-700 cursor-pointer whitespace-nowrap';
    }
  }

  function renderPreviewPagesIntoDOM(pageSpecs) {
    _lastRenderedPreviewSpecs = pageSpecs;
    const wrap = el('calExpPagesListWrap');
    if (!wrap) return;

    if (pageSpecs.length <= 1) {
      wrap.innerHTML = '<canvas id="calExportCanvas" class="m-auto"></canvas>';
      const primary = el('calExportCanvas');
      if (primary && pageSpecs[0]) {
        primary.width = pageSpecs[0].canvas.width;
        primary.height = pageSpecs[0].canvas.height;
        const isTallAuto = calExpPreviewSize === 'auto' && primary.height > primary.width * 0.80;
        primary.classList.toggle('is-tall-auto', isTallAuto);
        primary.getContext('2d').drawImage(pageSpecs[0].canvas, 0, 0);
      }
      return;
    }

    wrap.innerHTML = '';
    pageSpecs.forEach((spec, idx) => {
      const card = document.createElement('div');
      card.className = 'w-full flex flex-col items-center gap-1.5';

      const bar = document.createElement('div');
      bar.className = 'w-full max-w-[1380px] flex items-center justify-between gap-2 px-3 py-1 rounded-md bg-white/90 border border-purple-200/80 text-xs shadow-2xs';
      bar.innerHTML = `<span class="font-bold text-slate-700"><span class="font-mono text-purple-700 mr-1.5">${idx + 1} / ${pageSpecs.length}</span>${escapeHtml(spec.titleLabel)}</span>
        <span class="inline-flex items-center gap-1">
          <button type="button" onclick="copySingleCalExpPage(${idx})" class="px-2 py-0.5 rounded border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-800 cursor-pointer">コピー</button>
          <button type="button" onclick="downloadSingleCalExpPage(${idx}, 'jpg')" class="px-2 py-0.5 rounded border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-800 cursor-pointer">JPG</button>
          <button type="button" onclick="downloadSingleCalExpPage(${idx}, 'png')" class="px-2 py-0.5 rounded border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-800 cursor-pointer">PNG</button>
          <button type="button" onclick="downloadSingleCalExpPage(${idx}, 'pdf')" class="px-2 py-0.5 rounded border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-800 cursor-pointer">PDF</button>
        </span>`;

      if (idx === 0) {
        spec.canvas.id = 'calExportCanvas';
      }
      const isTallAuto = calExpPreviewSize === 'auto' && spec.canvas.height > spec.canvas.width * 0.80;
      spec.canvas.className = `cal-exp-page-canvas mx-auto block${isTallAuto ? ' is-tall-auto' : ''}`;

      card.appendChild(bar);
      card.appendChild(spec.canvas);
      wrap.appendChild(card);
    });
  }

  window.renderCalExportOutput = function () {
    const months = getSortedSelectedMonths();
    const byMonthMap = getFilteredYearAllMonthsMap(calExpYear);
    let totalValidItems = 0;
    let totalExclItems = 0;
    let totalValidDays = 0;
    months.forEach(m => {
      const arr = byMonthMap.get(m) || [];
      const validArr = arr.filter(it => it && !it.isExcluded);
      totalValidItems += validArr.length;
      totalExclItems += (arr.length - validArr.length);
      totalValidDays += new Set(validArr.map(it => it.day)).size;
    });

    const baseCntTxt = totalExclItems > 0
      ? `${totalValidItems}件＋除外${totalExclItems}件（${totalValidDays}日）`
      : `${totalValidItems}件（${totalValidDays}日）`;

    const statusBadge = el('calExpFilterStatusBadge');
    if (statusBadge) statusBadge.textContent = getCalExportFilterStatusText();

    if (calExpMode === 'image') {
      const hlEstTotal = selectedCalExpTypes.has('highlight')
        ? (window.__calExpHighlight && typeof window.__calExpHighlight.estimateHighlightPagesForMonth === 'function'
            ? months.reduce((acc, m) => acc + window.__calExpHighlight.estimateHighlightPagesForMonth(calExpYear, m), 0)
            : months.length)
        : 0;
      const estPagesCount = (selectedCalExpTypes.has('trend') ? 1 : 0) +
        months.length * (
          (selectedCalExpTypes.has('grid') ? 1 : 0) +
          (selectedCalExpTypes.has('list') ? 1 : 0)
        ) + hlEstTotal;
      const pScale = estPagesCount >= 4 ? SCALE_PREVIEW_BATCH : SCALE_PREVIEW;
      const pageSpecs = buildAllRequestedPageSpecs(calExpPreviewSize, pScale);
      syncCalExportControlsUI(byMonthMap, pageSpecs.length);
      renderPreviewPagesIntoDOM(pageSpecs);

      if (selectedCalExpTypes.has('highlight') && window.__calExpHighlight && window.__calExpHighlight.collectPendingHighlightImageUrls().length > 0) {
        const myGen = window.__calExpHighlight.bumpPreloadGen();
        window.__calExpHighlight.preloadHighlightImagesForSelectedMonths().then(loadedNew => {
          if (loadedNew && window.__calExpHighlight && myGen === window.__calExpHighlight.getPreloadGen() && isWrappedSchedulePage && calExpMode === 'image') {
            window.renderCalExportOutput();
          }
        });
      }

      const cntEl = el('calExpItemCountText');
      if (cntEl) {
        cntEl.textContent = pageSpecs.length >= 2
          ? `${baseCntTxt} · 全${pageSpecs.length}枚`
          : baseCntTxt;
      }
    } else {
      syncCalExportControlsUI(byMonthMap, 1);
      const cntEl = el('calExpItemCountText');
      if (cntEl) cntEl.textContent = baseCntTxt;
      const ta = el('calExportTextarea');
      if (ta) ta.value = buildFullBatchExportText();
    }
  };

  function syncDefaultScheduleYearMonthFromContext() {
    if (typeof activeTab !== 'undefined' && activeTab === 'calendar') {
      if (typeof autoCalYear !== 'undefined') calExpYear = Number(autoCalYear) || calExpYear;
      if (typeof autoCalMonth !== 'undefined') calExpMonth = Number(autoCalMonth) || calExpMonth;
      selectedCalExpMonths.clear();
      selectedCalExpMonths.add(calExpMonth);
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
      selectedCalExpMonths.clear();
      selectedCalExpMonths.add(calExpMonth);
    }
  }

  // Resultモーダル（wrapped.js）への統合フック
  function attachResultModalIntegration() {
    const origSetPage = window.setWrappedPage;
    const origOpenWrapped = window.openWrappedModal;
    const origSetTheme = window.setWrappedTheme;

    if (typeof origSetTheme === 'function' && !origSetTheme.__calExpHooked) {
      _origWrappedSetTheme = origSetTheme;
      const wrappedSetTheme = function (theme) {
        if (_isCapturingWrappedSummary || _isOpeningWrappedModal) {
          return origSetTheme.apply(this, arguments);
        }
        calExpTheme = theme === 'dark' ? 'dark' : 'light';
        _hasExplicitSavedCalExpTheme = true;
        saveCalExportPreferences();
        const res = origSetTheme.apply(this, arguments);
        if (isWrappedSchedulePage) window.renderCalExportOutput();
        return res;
      };
      wrappedSetTheme.__calExpHooked = true;
      window.setWrappedTheme = wrappedSetTheme;
    }

    if (typeof origSetPage === 'function' && !origSetPage.__calExpHooked) {
      _origWrappedSetPage = origSetPage;
      const wrappedSetPage = function (page) {
        if (_isCapturingWrappedSummary) {
          return origSetPage.apply(this, arguments);
        }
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
        loadCalExportPreferences();
        syncDefaultScheduleYearMonthFromContext();
        const desiredTheme = _hasExplicitSavedCalExpTheme
          ? calExpTheme
          : ((typeof isDarkMode === 'function' && isDarkMode()) ? 'dark' : 'light');
        _isOpeningWrappedModal = true;
        let res;
        try {
          res = origOpenWrapped.apply(this, arguments);
        } finally {
          _isOpeningWrappedModal = false;
        }
        calExpTheme = desiredTheme;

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

  // 月選択・表示設定ドロップダウンの外側クリック＆Esc閉じ
  document.addEventListener('click', (ev) => {
    const wrap = el('calExpMonthPickerWrap');
    const menu = el('calExpMonthPickerMenu');
    if (menu && !menu.classList.contains('hidden') && wrap && !wrap.contains(ev.target)) {
      menu.classList.add('hidden');
    }
    const dWrap = el('calExpDisplayOptsWrap');
    const dMenu = el('calExpDisplayOptsMenu');
    if (dMenu && !dMenu.classList.contains('hidden') && dWrap && !dWrap.contains(ev.target)) {
      dMenu.classList.add('hidden');
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    const dMenu = el('calExpDisplayOptsMenu');
    if (dMenu && !dMenu.classList.contains('hidden')) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      dMenu.classList.add('hidden');
      return;
    }
    const mMenu = el('calExpMonthPickerMenu');
    if (mMenu && !mMenu.classList.contains('hidden')) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      mMenu.classList.add('hidden');
    }
  }, true);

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

  function initCalExportAndTodayModule() {
    attachResultModalIntegration();
    attachCalendarTodayHooks();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initCalExportAndTodayModule, { once: true });
  } else {
    initCalExportAndTodayModule();
  }

  // -------------------------------------------------------------------------
  // 7) 公開UIハンドラ（年月選択・複数月一括・出力項目切替・保存アクション）
  // -------------------------------------------------------------------------
  window.setCalExpMode = function (mode) {
    calExpMode = mode === 'text' ? 'text' : 'image';
    if (calExpMode !== 'image' && window.__calExpHighlight) window.__calExpHighlight.closeStreamPicker();
    saveCalExportPreferences();
    window.renderCalExportOutput();
  };

  window.onCalExpYearSelectChange = async function () {
    const ny = Number(el('calExpYearSelect')?.value);
    const wasMulti = selectedCalExpMonths.size >= 2;
    if (Number.isFinite(ny) && ny >= 2000 && ny !== calExpYear) {
      calExpYear = ny;
      if (typeof autoCalFetchHolidays === 'function') {
        await autoCalFetchHolidays(calExpYear);
      }
      if (wasMulti) {
        const rec = getRecordedMonthsForYear(calExpYear);
        selectedCalExpMonths.clear();
        rec.forEach(m => selectedCalExpMonths.add(m));
        calExpMonth = rec[0] || 1;
      }
    }
    window.renderCalExportOutput();
  };

  window.toggleCalExpMonthMenu = function (ev) {
    if (ev) ev.stopPropagation();
    el('calExpDisplayOptsMenu')?.classList.add('hidden');
    el('calExpMonthPickerMenu')?.classList.toggle('hidden');
  };

  window.toggleCalExpDisplayOptsMenu = function (ev) {
    if (ev) ev.stopPropagation();
    el('calExpMonthPickerMenu')?.classList.add('hidden');
    el('calExpDisplayOptsMenu')?.classList.toggle('hidden');
  };

  window.toggleCalExpMonthOption = function (m) {
    const num = Number(m);
    if (num < 1 || num > 12) return;
    if (selectedCalExpMonths.has(num)) {
      if (selectedCalExpMonths.size <= 1) {
        if (typeof showToast === 'function') showToast('対象月を1つ以上選択してください');
        window.renderCalExportOutput();
        return;
      }
      selectedCalExpMonths.delete(num);
    } else {
      selectedCalExpMonths.add(num);
    }
    calExpMonth = getSortedSelectedMonths()[0];
    window.renderCalExportOutput();
  };

  window.selectCalExpRecordedMonths = function () {
    const rec = getRecordedMonthsForYear(calExpYear);
    selectedCalExpMonths.clear();
    rec.forEach(m => selectedCalExpMonths.add(m));
    calExpMonth = rec[0] || 1;
    window.renderCalExportOutput();
  };

  window.selectAllCalExpMonths = function () {
    selectedCalExpMonths.clear();
    for (let m = 1; m <= 12; m++) selectedCalExpMonths.add(m);
    calExpMonth = 1;
    window.renderCalExportOutput();
  };

  window.selectCalExpHalfYear = function (half) {
    selectedCalExpMonths.clear();
    const start = half === 2 ? 7 : 1;
    for (let m = start; m <= start + 5; m++) selectedCalExpMonths.add(m);
    calExpMonth = start;
    window.renderCalExportOutput();
  };

  window.resetCalExpToSingleMonth = function () {
    const targetM = (typeof activeTab !== 'undefined' && activeTab === 'calendar' && typeof autoCalMonth !== 'undefined')
      ? Number(autoCalMonth)
      : (calExpMonth || 1);
    selectedCalExpMonths.clear();
    selectedCalExpMonths.add(targetM);
    calExpMonth = targetM;
    window.renderCalExportOutput();
  };

  window.toggleCalExpFullYearBatch = function () {
    const rec = getRecordedMonthsForYear(calExpYear);
    const isAlreadyBatch = selectedCalExpMonths.size >= 2 && (
      selectedCalExpMonths.size === 12 ||
      (rec.length >= 2 && rec.every(m => selectedCalExpMonths.has(m)))
    );
    if (isAlreadyBatch) {
      window.resetCalExpToSingleMonth();
    } else {
      selectedCalExpMonths.clear();
      rec.forEach(m => selectedCalExpMonths.add(m));
      window.renderCalExportOutput();
    }
  };

  window.calExpChangeMonth = async function (delta) {
    const sorted = getSortedSelectedMonths();
    let baseM = sorted.length > 1 ? (delta > 0 ? sorted[sorted.length - 1] : sorted[0]) : calExpMonth;
    baseM += Number(delta) || 0;
    if (baseM < 1) {
      baseM = 12;
      calExpYear -= 1;
      if (typeof autoCalFetchHolidays === 'function') await autoCalFetchHolidays(calExpYear);
    } else if (baseM > 12) {
      baseM = 1;
      calExpYear += 1;
      if (typeof autoCalFetchHolidays === 'function') await autoCalFetchHolidays(calExpYear);
    }
    calExpMonth = baseM;
    selectedCalExpMonths.clear();
    selectedCalExpMonths.add(calExpMonth);
    window.renderCalExportOutput();
  };

  window.toggleCalExpContentType = function (typeKey) {
    if (!['grid', 'list', 'highlight', 'trend'].includes(typeKey)) return;
    if (selectedCalExpTypes.has(typeKey)) {
      if (selectedCalExpTypes.size <= 1) {
        if (typeof showToast === 'function') showToast('出力項目を1つ以上選択してください');
        return;
      }
      selectedCalExpTypes.delete(typeKey);
    } else {
      selectedCalExpTypes.add(typeKey);
    }
    saveCalExportPreferences();
    window.renderCalExportOutput();
  };

  window.selectAllCalExpContentTypes = function () {
    ['trend', 'grid', 'list', 'highlight'].forEach(k => selectedCalExpTypes.add(k));
    saveCalExportPreferences();
    window.renderCalExportOutput();
  };

  window.setCalExpTheme = function (theme) {
    calExpTheme = theme === 'dark' ? 'dark' : 'light';
    _hasExplicitSavedCalExpTheme = true;
    saveCalExportPreferences();
    if (typeof window.setWrappedTheme === 'function') {
      window.setWrappedTheme(calExpTheme);
    } else {
      window.renderCalExportOutput();
    }
  };

  window.setCalExpPreviewSize = function (sz) {
    calExpPreviewSize = ['auto', 'a4', '16_9'].includes(sz) ? sz : 'auto';
    saveCalExportPreferences();
    window.renderCalExportOutput();
  };

  window.setCalExpTextFormat = function (fmt) {
    calExpTextFormat = ['chrono', 'daily_sns', 'category', 'template'].includes(fmt) ? fmt : 'chrono';
    saveCalExportPreferences();
    window.renderCalExportOutput();
  };

  window.toggleCalExpOption = function (key, checked) {
    if (Object.prototype.hasOwnProperty.call(calExpOpts, key)) {
      calExpOpts[key] = !!checked;
      saveCalExportPreferences();
      window.renderCalExportOutput();
    }
  };

  window.onCalExpCustomTitleInput = function () {
    if (_customTitleSaveTimer) clearTimeout(_customTitleSaveTimer);
    _customTitleSaveTimer = setTimeout(() => {
      saveCalExportPreferences();
    }, 180);
    window.renderCalExportOutput();
  };

  window.resetCalExportPreferences = function () {
    try { localStorage.removeItem(CAL_EXP_PREFS_STORAGE_KEY); } catch (e) {}
    _hasExplicitSavedCalExpTheme = false;
    calExpMode = 'image';
    calExpTheme = (typeof isDarkMode === 'function' && isDarkMode()) ? 'dark' : 'light';
    calExpPreviewSize = 'auto';
    calExpTextFormat = 'chrono';
    selectedCalExpTypes.clear();
    selectedCalExpTypes.add('grid');
    calExpOpts.time = true;
    calExpOpts.catTag = true;
    calExpOpts.summary = true;
    calExpOpts.showExcluded = false;
    const titleInp = el('calExpCustomTitleInput');
    if (titleInp) titleInp.value = '';
    if (window.__calExpHighlight && typeof window.__calExpHighlight.resetHighlightPrefsToDefault === 'function') {
      window.__calExpHighlight.resetHighlightPrefsToDefault();
    }
    window.renderCalExportOutput();
    if (typeof showToast === 'function') showToast('↺ 書き出し設定を初期状態に戻しました');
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

  async function exportImagesSingleOrZip(formatExt) {
    if (window.__calExpHighlight) await window.__calExpHighlight.preloadHighlightImagesForSelectedMonths();
    const isJpg = formatExt === 'jpg';
    const mime = isJpg ? 'image/jpeg' : 'image/png';
    const quality = isJpg ? 0.94 : undefined;
    const { scale, suffix, toastLabel } = resolveImageExportScaleAndSuffix();
    const specs = buildAllRequestedPageSpecs(calExpPreviewSize, scale);
    if (!specs.length) return;

    if (specs.length === 1) {
      specs[0].canvas.toBlob(blob => {
        if (!blob) return;
        triggerBlobDownload(blob, `${buildExportBundleBaseName(suffix)}.${formatExt}`);
        if (typeof showToast === 'function') {
          showToast(`🖼 ${formatExt.toUpperCase()}画像${toastLabel}を保存しました`);
        }
      }, mime, quality);
      return;
    }

    const entries = specs.map(sp => ({
      name: `${sp.fileStem}${suffix ? `_${suffix}` : ''}.${formatExt}`,
      bytes: dataUrlToUint8Array(sp.canvas.toDataURL(mime, quality))
    }));
    const zipBlob = buildStoreZipBlob(entries);
    triggerBlobDownload(zipBlob, `${buildExportBundleBaseName(suffix ? `${suffix}-${formatExt}` : formatExt)}.zip`);
    if (typeof showToast === 'function') {
      showToast(`📦 ${specs.length}枚の${formatExt.toUpperCase()}画像をZIPで一括保存しました`);
    }
  }

  window.downloadCalExportJpg = function () {
    exportImagesSingleOrZip('jpg');
  };

  window.downloadCalExportPng = function () {
    exportImagesSingleOrZip('png');
  };

  function resolvePdfExportScaleAndMeta() {
    if (calExpPreviewSize === '16_9') {
      return { scale: SCALE_EXPORT_PDF_16_9, suffix: '16x9', sizeLabel: '16:9' };
    }
    if (calExpPreviewSize === 'a4') {
      return { scale: SCALE_EXPORT_300DPI, suffix: 'A4', sizeLabel: 'A4' };
    }
    return { scale: SCALE_EXPORT_PDF_AUTO, suffix: '', sizeLabel: '可変' };
  }

  window.downloadSingleCalExpPage = async function (idx, formatExt) {
    const previewSpec = _lastRenderedPreviewSpecs && _lastRenderedPreviewSpecs[idx];
    if (!previewSpec) return;
    if (window.__calExpHighlight) await window.__calExpHighlight.preloadHighlightImagesForSelectedMonths();

    if (formatExt === 'pdf') {
      try {
        const { scale, suffix, sizeLabel } = resolvePdfExportScaleAndMeta();
        const fullSpecs = buildAllRequestedPageSpecs(calExpPreviewSize, scale);
        const target = fullSpecs[idx] || previewSpec;
        const pdfBlob = buildMixedA4PdfBlobFromSpecs([target]);
        triggerBlobDownload(pdfBlob, `${target.fileStem}${suffix ? `_${suffix}` : ''}.pdf`);
        if (typeof showToast === 'function') {
          showToast(`📄 「${target.titleLabel}」をPDF（${sizeLabel}）で保存しました`);
        }
      } catch (e) {
        console.error('Single PDF export failed:', e);
        if (typeof showToast === 'function') showToast('⚠️ PDFの出力に失敗しました');
      }
      return;
    }

    const isJpg = formatExt === 'jpg';
    const mime = isJpg ? 'image/jpeg' : 'image/png';
    const { scale, suffix } = resolveImageExportScaleAndSuffix();
    const fullSpecs = buildAllRequestedPageSpecs(calExpPreviewSize, scale);
    const target = fullSpecs[idx] || previewSpec;
    target.canvas.toBlob(blob => {
      if (!blob) return;
      triggerBlobDownload(blob, `${target.fileStem}${suffix ? `_${suffix}` : ''}.${formatExt}`);
      if (typeof showToast === 'function') showToast(`🖼 「${target.titleLabel}」を保存しました`);
    }, mime, isJpg ? 0.94 : undefined);
  };

  window.copySingleCalExpPage = function (idx) {
    const spec = _lastRenderedPreviewSpecs && _lastRenderedPreviewSpecs[idx];
    const canvas = spec ? spec.canvas : el('calExportCanvas');
    if (!canvas || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
      if (typeof showToast === 'function') showToast('⚠️ このブラウザでは画像コピーに対応していません');
      return;
    }
    canvas.toBlob(async blob => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        if (typeof showToast === 'function') {
          showToast(spec ? `📋 「${spec.titleLabel}」をコピーしました` : '📋 画像をクリップボードにコピーしました');
        }
      } catch (e) {
        if (typeof showToast === 'function') showToast('⚠️ 画像のコピーに失敗しました');
      }
    }, 'image/png');
  };

  window.downloadCalExportPdf = async function () {
    try {
      if (window.__calExpHighlight) await window.__calExpHighlight.preloadHighlightImagesForSelectedMonths();
      const { scale, suffix, sizeLabel } = resolvePdfExportScaleAndMeta();
      const specs = buildAllRequestedPageSpecs(calExpPreviewSize, scale);
      if (!specs.length) return;
      const pdfBlob = buildMixedA4PdfBlobFromSpecs(specs);
      triggerBlobDownload(pdfBlob, `${buildExportBundleBaseName(suffix)}.pdf`);
      if (typeof showToast === 'function') {
        showToast(
          specs.length >= 2
            ? `📄 一括PDF（全${specs.length}ページ・${sizeLabel}）を保存しました`
            : `📄 PDF（${sizeLabel}）を保存しました`
        );
      }
    } catch (e) {
      console.error('PDF export failed:', e);
      if (typeof showToast === 'function') showToast('⚠️ PDFの出力に失敗しました');
    }
  };

  // Result「活動サマリー」「作業量・時間換算」タブからの直接A4横PDF出力
  window.downloadWrappedPdf = function () {
    try {
      const wrCanvas = el('wrappedCanvas');
      if (!wrCanvas) return;
      const isDark = el('wrThemeBtn-dark')?.classList.contains('seg-btn-on');
      const wasPortrait = el('wrLayoutBtn-portrait')?.classList.contains('seg-btn-on');

      if (wasPortrait && typeof window.setWrappedLayout === 'function') {
        _isCapturingWrappedSummary = true;
        try { window.setWrappedLayout('landscape'); } finally { _isCapturingWrappedSummary = false; }
      }

      const fitted = fitSourceCanvasOntoTarget(
        wrCanvas,
        Math.round(A4_LONG_PT * SCALE_EXPORT_300DPI),
        Math.round(A4_SHORT_PT * SCALE_EXPORT_300DPI),
        !!isDark
      );

      if (wasPortrait && typeof window.setWrappedLayout === 'function') {
        _isCapturingWrappedSummary = true;
        try { window.setWrappedLayout('portrait'); } finally { _isCapturingWrappedSummary = false; }
      }

      const pdfBlob = buildMixedA4PdfBlobFromSpecs([{
        canvas: fitted,
        pdfWidthPt: A4_LONG_PT,
        pdfHeightPt: A4_SHORT_PT
      }]);
      const yVal = el('wrappedYearSelect')?.value || calExpYear;
      const isWorkload = el('wrPageBtn-workload')?.classList.contains('seg-btn-on');
      const slug = isWorkload ? 'workload' : 'activity-summary';
      triggerBlobDownload(pdfBlob, `yukimi-report-${yVal}-${slug}-A4-landscape.pdf`);
      if (typeof showToast === 'function') showToast('📄 PDF（A4横）を保存しました');
    } catch (e) {
      console.error('Wrapped PDF export failed:', e);
      if (typeof showToast === 'function') showToast('⚠️ PDFの出力に失敗しました');
    }
  };

  window.copyCalExportImage = function () {
    window.copySingleCalExpPage(0);
  };

  window.downloadCalExportTxt = function () {
    const txt = el('calExportTextarea')?.value || buildFullBatchExportText();
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${buildExportBundleBaseName('')}.txt`);
    if (typeof showToast === 'function') showToast('📄 テキストファイルを保存しました');
  };

  window.copyCalExportText = async function () {
    const txt = el('calExportTextarea')?.value || buildFullBatchExportText();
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

  window.__calExpShared = {
    A4_SHORT_PT,
    A4_LONG_PT,
    WIDE_16_9_W_PT,
    WIDE_16_9_H_PT,
    CAL_EXP_PALETTES,
    MONTH_EN_NAMES,
    DOW_JA,
    el,
    hexToRgba,
    drawSharpRoundedRect,
    drawTintedCategoryPill,
    truncateCanvasText,
    wrapCanvasTextLines,
    extractItemTimeHHMM,
    resolveCatThemeSpec,
    drawExcludedStrikethrough,
    resolveExportHolidayName,
    getEffectiveHeadingText,
    drawExportHeaderBarPt,
    getSortedSelectedMonths,
    readCalExportPrefsRaw,
    saveCalExportPreferences,
    getState: () => ({
      isWrappedSchedulePage,
      calExpMode,
      calExpTheme,
      calExpPreviewSize,
      calExpYear,
      calExpMonth,
      calExpOpts,
      selectedCalExpTypes
    })
  };
})();
