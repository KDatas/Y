// =========================================================================
// 月間活動Report 書き出し（洗練ミニマルデザイン・可変JPG/PNG・A4固定PDF・テキスト）v155
// - 一覧：1件のみの祝日でも日付下に祝日名を表示、均一幅の低彩度ティントバッジ＆4軸整列で視認性を向上
// - ダークモード：ハレーション（チカチカ）を抑えたニュートラル深紺スレート配色＆半透明ティントピル
// - PDF出力：カレンダー＝A4横 (297×210mm) 固定、一覧＝A4縦 (210×297mm) 固定
// =========================================================================
(function () {
  let calExpMode = 'image';          // 'image' | 'text'
  let calExpImgLayout = 'grid';      // 'grid' (カレンダー) | 'list' (一覧)
  let calExpTheme = 'light';         // 'light' | 'dark'
  let calExpPreviewSize = 'auto';    // 'auto' (内容に応じた可変サイズ) | 'a4' (A4固定比率プレビュー)
  let calExpTextFormat = 'chrono';   // 'chrono' | 'daily_sns' | 'category'
  let calExpYear = new Date().getFullYear();
  let calExpMonth = new Date().getMonth() + 1;
  const calExpOpts = { time: true, catTag: true, summary: true };

  const MONTH_EN_NAMES = [
    '', 'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];
  const DOW_JA = ['日', '月', '火', '水', '木', '金', '土'];
  const DOW_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  // 低グレア・高視認性の洗練カラーパレット（Light / Dark）
  const CAL_EXP_PALETTES = {
    light: {
      pageBg: '#ffffff',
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

  // カテゴリ別の洗練ティントバッジ定義（ネオンベタ塗りを廃し、背景になじむ上品なピル表現）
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
      const nr = Math.round(r + (255 - r) * toWhiteRatio);
      const ng = Math.round(g + (255 - g) * toWhiteRatio);
      const nb = Math.round(b + (255 - b) * toWhiteRatio);
      return `rgb(${nr}, ${ng}, ${nb})`;
    }
    const k = 1 + toWhiteRatio;
    return `rgb(${Math.round(r * k)}, ${Math.round(g * k)}, ${Math.round(b * k)})`;
  }

  // -------------------------------------------------------------------------
  // 祝日名解決（API取得済み autoCalHolidays ＋ オフライン日本の祝日・振替休日・国民の休日フォールバック）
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

    // 国民の休日（祝日に挟まれた平日：2026/09/22 等）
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

    // 振替休日（祝日が日曜日の場合、翌以降の最初の非祝日）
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

  function drawTintedCategoryPill(ctx, x, y, w, h, radius, badgeSpec, fontPx) {
    drawSharpRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = badgeSpec.bg;
    ctx.fill();
    if (badgeSpec.border) {
      ctx.strokeStyle = badgeSpec.border;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = badgeSpec.fg;
    ctx.font = `700 ${fontPx}px "Inter", "Noto Sans JP", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeSpec.badgeText, x + w / 2, y + h / 2 + 0.4);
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

  function drawExportHeaderBar(ctx, width, headerH, year, month, items, activeDaysCount, pal, isDark) {
    ctx.fillStyle = pal.headerBg;
    ctx.fillRect(0, 0, width, headerH);

    // 下端の繊細な1pxボーダー
    ctx.strokeStyle = pal.headerBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, headerH - 0.5);
    ctx.lineTo(width, headerH - 0.5);
    ctx.stroke();

    const padX = 28;
    // 左端のミニマルなブランド縦アクセントバー
    const barH = 38;
    const barY = (headerH - barH) / 2;
    drawSharpRoundedRect(ctx, padX, barY, 3.5, barH, 1.5);
    ctx.fillStyle = pal.headerBrandBar;
    ctx.fill();

    const monthX = padX + 14;
    const monthBig = `${month}月`;
    ctx.font = '800 35px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerMonthFg;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(monthBig, monthX, headerH / 2 + 1);
    const bigW = ctx.measureText(monthBig).width;

    const titleX = monthX + bigW + 18;
    const heading = `${year}年${month}月 ${getEffectiveHeadingText()}`;
    const filterTxt = getCalExportFilterStatusText();
    const subLine = `${MONTH_EN_NAMES[month] || ''} ${year}  ·  ${filterTxt}（計${items.length}件 / ${activeDaysCount}日）`;

    let rightReservedW = 0;
    if (calExpOpts.summary && items.length > 0) {
      const badges = buildSummaryBadgesData(items, isDark);
      ctx.font = '700 11.5px "Inter", "Noto Sans JP", sans-serif';
      const bPadX = 9;
      const bGap = 6;
      const bH = 22;
      const maxBadgesRowW = Math.max(260, width * 0.48);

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

      const totalRowsH = rows.length * bH + (rows.length - 1) * 5;
      let curY = (headerH - totalRowsH) / 2;
      rows.forEach(row => {
        const rowW = row.reduce((acc, x) => acc + x.bw, 0) + (row.length - 1) * bGap;
        if (rowW > rightReservedW) rightReservedW = rowW;
        let curX = width - padX - rowW;
        row.forEach(b => {
          drawTintedCategoryPill(ctx, curX, curY, b.bw, bH, 3, b, 11.5);
          curX += b.bw + bGap;
        });
        curY += bH + 5;
      });
    }

    const maxTitleW = Math.max(180, width - titleX - padX - (rightReservedW ? rightReservedW + 20 : 0));
    ctx.font = '700 20px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerFg;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(truncateCanvasText(ctx, heading, maxTitleW), titleX, headerH / 2 - 3);

    ctx.font = '500 11.5px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerSub;
    ctx.fillText(truncateCanvasText(ctx, subLine, maxTitleW), titleX, headerH / 2 + 15.5);
  }

  // -------------------------------------------------------------------------
  // 1) 一覧レイアウト描画（1行祝日も祝日名表示・均一幅ティントピル・4軸整列ミニマルデザイン）
  //    fixedA4 === true の場合は A4縦 (1240 x 1754 @ 2x = 2480 x 3508px) に1ページ固定
  // -------------------------------------------------------------------------
  function renderListScheduleToCanvas(targetCanvas, year, month, items, isDark, fixedA4, scaleFactor) {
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

    const logicalW = fixedA4 ? 1240 : 1520;
    const headerH = fixedA4 ? 82 : 80;
    const padX = fixedA4 ? 28 : 30;
    const colGap = fixedA4 ? 32 : 38;
    const padTop = fixedA4 ? 12 : 12;
    const padBottom = fixedA4 ? 16 : 16;

    const colCount = activeDays.length >= 2 ? 2 : 1;
    const colW = colCount === 2 ? Math.floor((logicalW - padX * 2 - colGap) / 2) : (logicalW - padX * 2);

    let itemRowH = fixedA4 ? 23 : 23;
    let itemGap = 3;
    let dayPadY = fixedA4 ? 7 : 7;
    let titleFont = fixedA4 ? 12.5 : 12.8;
    let dateFont = fixedA4 ? 13 : 13.5;
    let timeFont = fixedA4 ? 11 : 11.2;
    let tagFont = fixedA4 ? 9.8 : 10;
    let maxItemsPerDayCap = 999;

    const calcHolMetrics = (rH, dFont, tFont) => {
      const hFont = Math.max(7.6, Math.round((tFont - 1.0) * 10) / 10);
      const hGapY = Math.max(10.2, Math.round(dFont * 0.96 * 10) / 10);
      const hMinContentH = Math.ceil(rH * 0.5 + hGapY + hFont * 0.55 + 1);
      return { hFont, hGapY, hMinContentH };
    };

    const estimateSplitAndHeight = (rH, iGap, dPad, dFont, tFont, cap) => {
      if (!activeDays.length) return { splitIdx: 0, maxColH: 160 };
      const { hMinContentH } = calcHolMetrics(rH, dFont, tFont);
      const weights = activeDays.map(dEntry => {
        const cnt = Math.min(dEntry.items.length, cap) + (dEntry.items.length > cap ? 1 : 0);
        const itemsH = cnt * rH + Math.max(0, cnt - 1) * iGap;
        const contentH = dEntry.holName ? Math.max(itemsH, hMinContentH) : itemsH;
        return dPad * 2 + contentH;
      });
      if (colCount === 1) {
        return { splitIdx: activeDays.length, maxColH: Math.ceil(weights[0] || 120) };
      }
      const totalW = weights.reduce((a, b) => a + b, 0);
      let bestIdx = 1;
      let bestMax = Infinity;
      let leftSum = 0;
      for (let i = 1; i < activeDays.length; i++) {
        leftSum += weights[i - 1];
        const rightSum = totalW - leftSum;
        const m = Math.max(leftSum, rightSum) + (leftSum < rightSum ? 2 : 0);
        if (m < bestMax) {
          bestMax = m;
          bestIdx = i;
        }
      }
      let hL = 0;
      for (let i = 0; i < bestIdx; i++) hL += weights[i];
      const hR = totalW - hL;
      return { splitIdx: bestIdx, maxColH: Math.ceil(Math.max(hL, hR)) };
    };

    let layoutEst = estimateSplitAndHeight(itemRowH, itemGap, dayPadY, dateFont, tagFont, maxItemsPerDayCap);
    let logicalH;

    if (fixedA4) {
      logicalH = 1754; // A4縦固定 (1240 : 1754 = 1 : 1.4145)
      const availH = logicalH - headerH - padTop - padBottom;
      if (activeDays.length > 0) {
        if (layoutEst.maxColH > availH) {
          const ratio = Math.max(0.42, (availH - 4) / layoutEst.maxColH);
          itemRowH = Math.max(11, Math.floor(itemRowH * ratio * 10) / 10);
          itemGap = Math.max(1, Math.floor(itemGap * ratio * 10) / 10);
          dayPadY = Math.max(2.2, Math.floor(dayPadY * ratio * 10) / 10);
          titleFont = Math.max(8.8, Math.floor(titleFont * Math.max(0.68, ratio) * 10) / 10);
          dateFont = Math.max(9.5, Math.floor(dateFont * Math.max(0.7, ratio) * 10) / 10);
          timeFont = Math.max(8.5, Math.floor(timeFont * Math.max(0.72, ratio) * 10) / 10);
          tagFont = Math.max(8.0, Math.floor(tagFont * Math.max(0.72, ratio) * 10) / 10);
          layoutEst = estimateSplitAndHeight(itemRowH, itemGap, dayPadY, dateFont, tagFont, maxItemsPerDayCap);

          while (layoutEst.maxColH > availH && maxItemsPerDayCap > 3) {
            maxItemsPerDayCap = Math.min(maxItemsPerDayCap - 1, 8);
            layoutEst = estimateSplitAndHeight(itemRowH, itemGap, dayPadY, dateFont, tagFont, maxItemsPerDayCap);
          }
        } else if (layoutEst.maxColH < availH * 0.72 && activeDays.length >= 8) {
          const maxRowsInCol = Math.max(layoutEst.splitIdx, activeDays.length - layoutEst.splitIdx);
          const extraPerDay = Math.min(5.5, (availH * 0.86 - layoutEst.maxColH) / Math.max(1, maxRowsInCol * 2));
          if (extraPerDay > 0.5) {
            dayPadY = Math.round((dayPadY + extraPerDay) * 10) / 10;
            layoutEst = estimateSplitAndHeight(itemRowH, itemGap, dayPadY, dateFont, tagFont, maxItemsPerDayCap);
          }
        }
      }
    } else {
      logicalH = Math.max(240, headerH + padTop + layoutEst.maxColH + padBottom);
    }

    const dpr = scaleFactor || 2;
    targetCanvas.width = Math.round(logicalW * dpr);
    targetCanvas.height = Math.round(logicalH * dpr);
    const ctx = targetCanvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, logicalW, logicalH);
    drawExportHeaderBar(ctx, logicalW, headerH, year, month, items, activeDays.length, pal, isDark);

    if (!activeDays.length) {
      ctx.font = '600 15px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('条件に一致するこの月の活動データはありません', logicalW / 2, headerH + (logicalH - headerH) / 2);
      ctx.restore();
      return;
    }

    const cols = colCount === 2
      ? [activeDays.slice(0, layoutEst.splitIdx), activeDays.slice(layoutEst.splitIdx)]
      : [activeDays];

    // 左右2段を静かに区切る中央1px縦ライン
    if (colCount === 2) {
      const midX = Math.round(logicalW / 2) + 0.5;
      const dividerBottom = fixedA4
        ? (logicalH - padBottom)
        : (headerH + padTop + layoutEst.maxColH);
      ctx.strokeStyle = pal.colDivider;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(midX, headerH + padTop);
      ctx.lineTo(midX, dividerBottom);
      ctx.stroke();
    }

    const { hFont: holFont, hGapY: holGapY, hMinContentH: holMinContentH } = calcHolMetrics(itemRowH, dateFont, tagFont);
    const dateColW = Math.round(dateFont * 5.8);
    const timeColW = calExpOpts.time ? Math.round(timeFont * 3.85) : 0;

    // バッジ幅を月内で均一化し、すべてのタイトル開始X座標を一直線に揃える
    let uniformTagW = Math.round(tagFont * 5.0);
    if (calExpOpts.catTag) {
      ctx.font = `700 ${tagFont}px "Inter", "Noto Sans JP", sans-serif`;
      let maxMeasured = 0;
      items.forEach(it => {
        const lbl = resolveExportBadgeColors(it, isDark).badgeText;
        const w = Math.ceil(ctx.measureText(lbl).width) + 12;
        if (w > maxMeasured) maxMeasured = w;
      });
      uniformTagW = Math.min(Math.round(tagFont * 6.4), Math.max(uniformTagW, maxMeasured));
    }

    cols.forEach((colDays, cIdx) => {
      if (!colDays.length) return;
      const colX = padX + cIdx * (colW + colGap);
      let curY = headerH + padTop;

      // カラム上端の1px水平バー
      ctx.strokeStyle = pal.rowLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(colX, Math.round(curY) + 0.5);
      ctx.lineTo(colX + colW, Math.round(curY) + 0.5);
      ctx.stroke();

      colDays.forEach((dEntry) => {
        const visibleItems = dEntry.items.slice(0, maxItemsPerDayCap);
        const hiddenCnt = dEntry.items.length - visibleItems.length;
        const rowLinesCnt = visibleItems.length + (hiddenCnt > 0 ? 1 : 0);
        const itemsH = rowLinesCnt * itemRowH + Math.max(0, rowLinesCnt - 1) * itemGap;
        const contentH = dEntry.holName ? Math.max(itemsH, holMinContentH) : itemsH;
        const blockH = dayPadY * 2 + contentH;

        // 日付 (MM/DD) ＆ 曜日 ((曜)) ＆ 祝日名（1行のみの登録日でも必ず日付下に表示）
        const dateColor = dEntry.isSunOrHol ? pal.sunText : (dEntry.isSat ? pal.satText : pal.textDate);
        const dowColor = dEntry.isSunOrHol ? pal.sunSubText : (dEntry.isSat ? pal.satSubText : pal.textDow);
        const dateTextY = curY + dayPadY + itemRowH / 2;

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = dateColor;
        ctx.font = `700 ${dateFont}px "Inter", "Noto Sans JP", sans-serif`;
        const mdTxt = `${mmStr}/${dEntry.ddStr}`;
        ctx.fillText(mdTxt, colX + 2, dateTextY);
        const mdW = ctx.measureText(mdTxt).width;

        ctx.fillStyle = dowColor;
        ctx.font = `600 ${Math.max(8.5, dateFont - 2.6)}px "Inter", "Noto Sans JP", sans-serif`;
        ctx.fillText(`(${DOW_JA[dEntry.dow]})`, colX + 4.5 + mdW, dateTextY + 0.4);

        if (dEntry.holName) {
          ctx.font = `${isDark ? '500' : '600'} ${holFont}px "Noto Sans JP", "Inter", sans-serif`;
          ctx.fillStyle = pal.sunSubText;
          ctx.textBaseline = 'middle';
          ctx.fillText(
            truncateCanvasText(ctx, dEntry.holName, dateColW - 6),
            colX + 2,
            dateTextY + holGapY
          );
        }

        // 各予定行（時刻・均一幅ティントバッジ・タイトルを4軸で整列）
        let itemY = curY + dayPadY;
        const itemStartX = colX + dateColW;

        visibleItems.forEach(it => {
          const midY = itemY + itemRowH / 2;
          let curX = itemStartX;

          if (calExpOpts.time) {
            const tm = extractItemTimeHHMM(it);
            ctx.font = `500 ${timeFont}px "Inter", monospace`;
            ctx.textBaseline = 'middle';
            if (tm) {
              ctx.fillStyle = pal.textTime;
              ctx.textAlign = 'left';
              ctx.fillText(tm, curX, midY + 0.4);
            } else {
              // 時刻未指定枠は「--:--」のノイズを排し、控えめなセンターダッシュのみで列位置を維持
              ctx.fillStyle = pal.textTimeDash;
              ctx.textAlign = 'center';
              ctx.fillText('–', curX + (timeColW - 8) / 2, midY + 0.4);
              ctx.textAlign = 'left';
            }
            curX += timeColW;
          }

          const bCol = resolveExportBadgeColors(it, isDark);
          if (calExpOpts.catTag) {
            const tagH = Math.min(itemRowH - 3, Math.round(tagFont + 6.5));
            const dispText = truncateCanvasText(ctx, bCol.badgeText, uniformTagW - 6);
            drawTintedCategoryPill(
              ctx,
              curX,
              midY - tagH / 2,
              uniformTagW,
              tagH,
              2.5,
              { ...bCol, badgeText: dispText },
              tagFont
            );
            curX += uniformTagW + 10;
          } else {
            const barH = Math.max(9, itemRowH - 7);
            ctx.fillStyle = bCol.barColor;
            ctx.fillRect(curX, midY - barH / 2, 2.5, barH);
            curX += 9;
          }

          const availTitleW = Math.max(40, colX + colW - curX - 2);
          const cleanT = typeof cleanSingleLineField === 'function'
            ? cleanSingleLineField(it.title || '(無題)')
            : String(it.title || '(無題)').trim();
          ctx.font = `${pal.titleWeight} ${titleFont}px "Noto Sans JP", "Inter", sans-serif`;
          ctx.fillStyle = pal.textMain;
          ctx.textBaseline = 'middle';
          ctx.fillText(truncateCanvasText(ctx, cleanT, availTitleW), curX, midY + 0.4);

          itemY += itemRowH + itemGap;
        });

        if (hiddenCnt > 0) {
          ctx.font = `600 ${Math.max(8.5, tagFont)}px "Inter", "Noto Sans JP", sans-serif`;
          ctx.fillStyle = pal.textMuted;
          ctx.textBaseline = 'middle';
          ctx.fillText(`＋ 他 ${hiddenCnt}件`, itemStartX, itemY + itemRowH / 2);
        }

        curY += blockH;

        // 日付間の静かな1px水平ヘアライン
        ctx.strokeStyle = pal.rowLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(colX, Math.round(curY) + 0.5);
        ctx.lineTo(colX + colW, Math.round(curY) + 0.5);
        ctx.stroke();
      });
    });

    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 2) 7曜カレンダーレイアウト描画（洗練フラットグリッド＆低彩度ティントバー区分）
  //    fixedA4 === true の場合は A4横 (1754 x 1240 @ 2x = 3508 x 2480px) に1ページ固定
  // -------------------------------------------------------------------------
  function renderGridScheduleToCanvas(targetCanvas, year, month, items, isDark, fixedA4, scaleFactor) {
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

    const logicalW = fixedA4 ? 1754 : 1680;
    const headerH = fixedA4 ? 82 : 80;
    const padX = fixedA4 ? 22 : 24;
    const padTop = 12;
    const padBottom = 16;
    const dowH = 28;
    const gridW = logicalW - padX * 2;
    const cellW = gridW / 7;

    let weekHeights = [];
    let logicalH;
    const dayHeadH = 22;

    if (fixedA4) {
      logicalH = 1240; // A4横固定 (1754 : 1240 = 1.4145 : 1)
      const availGridH = logicalH - headerH - padTop - dowH - padBottom;
      const uniformH = availGridH / weekCount;
      weekHeights = Array.from({ length: weekCount }, () => uniformH);
    } else {
      for (let w = 0; w < weekCount; w++) {
        let maxCnt = 0;
        for (let dIdx = 0; dIdx < 7; dIdx++) {
          const cellNum = w * 7 + dIdx - firstDow + 1;
          if (cellNum >= 1 && cellNum <= daysInMonth) {
            const cnt = (byDay.get(cellNum) || []).length;
            if (cnt > maxCnt) maxCnt = cnt;
          }
        }
        const needed = maxCnt <= 2 ? 138 : (dayHeadH + 10 + maxCnt * 25);
        weekHeights.push(Math.max(138, Math.min(340, needed)));
      }
      const totalWeeksH = weekHeights.reduce((a, b) => a + b, 0);
      logicalH = headerH + padTop + dowH + totalWeeksH + padBottom;
    }

    const dpr = scaleFactor || 2;
    targetCanvas.width = Math.round(logicalW * dpr);
    targetCanvas.height = Math.round(logicalH * dpr);
    const ctx = targetCanvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, logicalW, logicalH);
    drawExportHeaderBar(ctx, logicalW, headerH, year, month, items, activeDaysCount, pal, isDark);

    const gridX = padX;
    const gridY = headerH + padTop;
    const totalWeeksH = weekHeights.reduce((a, b) => a + b, 0);
    const totalGridH = dowH + totalWeeksH;

    ctx.fillStyle = pal.dowBarBg;
    ctx.fillRect(gridX, gridY, gridW, dowH);

    for (let c = 0; c < 7; c++) {
      const cx = gridX + c * cellW + cellW / 2;
      ctx.font = '700 11px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = c === 0 ? pal.sunText : (c === 6 ? pal.satText : pal.textDow);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${DOW_JA[c]}  ${DOW_EN[c]}`, cx, gridY + dowH / 2 + 0.5);
    }
    ctx.textAlign = 'left';

    let curRowY = gridY + dowH;

    for (let w = 0; w < weekCount; w++) {
      const rowH = weekHeights[w];
      for (let c = 0; c < 7; c++) {
        const cellX = gridX + c * cellW;
        const dayNum = w * 7 + c - firstDow + 1;
        const inMonth = dayNum >= 1 && dayNum <= daysInMonth;

        if (!inMonth) {
          ctx.fillStyle = pal.outCellBg;
          ctx.fillRect(cellX, curRowY, cellW, rowH);
          continue;
        }

        const holName = resolveExportHolidayName(year, month, dayNum);
        const isRed = c === 0 || !!holName;
        const isBlue = !isRed && c === 6;

        if (isRed) {
          ctx.fillStyle = pal.sunCellBg;
          ctx.fillRect(cellX, curRowY, cellW, rowH);
        } else if (isBlue) {
          ctx.fillStyle = pal.satCellBg;
          ctx.fillRect(cellX, curRowY, cellW, rowH);
        }

        const numColor = isRed ? pal.sunText : (isBlue ? pal.satText : pal.textDate);
        ctx.font = '700 12.5px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = numColor;
        ctx.textBaseline = 'middle';
        ctx.fillText(String(dayNum), cellX + 7, curRowY + 12);

        if (holName) {
          const numW = ctx.measureText(String(dayNum)).width;
          ctx.font = `${isDark ? '500' : '600'} 9.2px "Noto Sans JP", sans-serif`;
          ctx.fillStyle = pal.sunSubText;
          ctx.textAlign = 'right';
          ctx.fillText(truncateCanvasText(ctx, holName, cellW - numW - 18), cellX + cellW - 6, curRowY + 12);
          ctx.textAlign = 'left';
        }

        const dayItems = byDay.get(dayNum) || [];
        if (!dayItems.length) continue;

        const availItemsH = rowH - dayHeadH - 4;
        const innerX = cellX + 4;
        const innerW = cellW - 8;
        const canUseTwoLineBlock = dayItems.length <= 3 && availItemsH >= dayItems.length * 40;

        if (canUseTwoLineBlock) {
          let iy = curRowY + dayHeadH;
          for (let idx = 0; idx < dayItems.length; idx++) {
            const it = dayItems[idx];
            const bCol = resolveExportBadgeColors(it, isDark);
            const cleanT = typeof cleanSingleLineField === 'function'
              ? cleanSingleLineField(it.title || '(無題)')
              : String(it.title || '(無題)').trim();

            ctx.font = `${pal.titleWeight} 10.5px "Noto Sans JP", "Inter", sans-serif`;
            const wrappedLines = wrapCanvasTextLines(ctx, cleanT, innerW - 9, 2);
            const hasMetaRow = calExpOpts.catTag || (calExpOpts.time && !!extractItemTimeHHMM(it));
            const metaH = hasMetaRow ? 13.5 : 0;
            const itemH = metaH + wrappedLines.length * 13.5 + 4;
            if (iy + itemH > curRowY + rowH - 2 && idx > 0) {
              const rem = dayItems.length - idx;
              ctx.font = '600 9.5px "Inter", "Noto Sans JP", sans-serif';
              ctx.fillStyle = pal.textMuted;
              ctx.fillText(`＋ 他 ${rem}件`, innerX + 4, iy + 7);
              break;
            }

            ctx.fillStyle = hexToRgba(bCol.accent, pal.itemStripAlpha);
            ctx.fillRect(innerX, iy, innerW, itemH - 2);
            ctx.fillStyle = bCol.barColor;
            ctx.fillRect(innerX, iy, 2.5, itemH - 2);

            let textStartY = iy + 2;
            if (hasMetaRow) {
              let mx = innerX + 6.5;
              if (calExpOpts.catTag) {
                ctx.font = '700 8.8px "Inter", "Noto Sans JP", sans-serif';
                const tw = Math.ceil(ctx.measureText(bCol.badgeText).width) + 8;
                drawTintedCategoryPill(ctx, mx, textStartY, tw, 12.5, 2, bCol, 8.8);
                mx += tw + 5;
              }
              if (calExpOpts.time) {
                const tm = extractItemTimeHHMM(it);
                if (tm) {
                  ctx.font = '500 9.2px "Inter", monospace';
                  ctx.fillStyle = pal.textTime;
                  ctx.textBaseline = 'middle';
                  ctx.fillText(tm, mx, textStartY + 6.5);
                }
              }
              textStartY += 14;
            }

            ctx.font = `${pal.titleWeight} 10.5px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = pal.textMain;
            ctx.textBaseline = 'top';
            wrappedLines.forEach((ln, lIdx) => {
              ctx.fillText(ln, innerX + 6.5, textStartY + lIdx * 13);
            });

            iy += itemH + 1.5;
          }
        } else {
          let slotH = Math.min(22, Math.floor(availItemsH / dayItems.length));
          let maxVis = dayItems.length;
          if (slotH < 16.5) {
            slotH = 17;
            maxVis = Math.max(1, Math.floor((availItemsH - 15) / slotH));
          }
          const fSize = slotH >= 20 ? 10.2 : 9.4;
          const tSize = slotH >= 20 ? 9.2 : 8.6;
          let iy = curRowY + dayHeadH;

          for (let idx = 0; idx < Math.min(dayItems.length, maxVis); idx++) {
            const it = dayItems[idx];
            const bCol = resolveExportBadgeColors(it, isDark);
            const barH = slotH - 2;
            const midY = iy + barH / 2;

            ctx.fillStyle = hexToRgba(bCol.accent, pal.itemStripAlpha);
            ctx.fillRect(innerX, iy, innerW, barH);
            ctx.fillStyle = bCol.barColor;
            ctx.fillRect(innerX, iy, 2.4, barH);

            let cx = innerX + 6;
            if (calExpOpts.time) {
              const tm = extractItemTimeHHMM(it);
              if (tm) {
                ctx.font = `500 ${tSize}px "Inter", monospace`;
                ctx.fillStyle = pal.textTime;
                ctx.textBaseline = 'middle';
                ctx.fillText(tm, cx, midY + 0.4);
                cx += Math.ceil(ctx.measureText('00:00').width) + 4;
              }
            }
            if (calExpOpts.catTag) {
              const tagFontPx = Math.max(8.0, tSize - 0.4);
              ctx.font = `700 ${tagFontPx}px "Inter", "Noto Sans JP", sans-serif`;
              const tw = Math.ceil(ctx.measureText(bCol.badgeText).width) + 7;
              const th = Math.min(barH - 2, 12.5);
              drawTintedCategoryPill(ctx, cx, midY - th / 2, tw, th, 1.8, bCol, tagFontPx);
              cx += tw + 4.5;
            }

            const cleanT = typeof cleanSingleLineField === 'function'
              ? cleanSingleLineField(it.title || '(無題)')
              : String(it.title || '(無題)').trim();
            ctx.font = `${pal.titleWeight} ${fSize}px "Noto Sans JP", "Inter", sans-serif`;
            ctx.fillStyle = pal.textMain;
            ctx.textBaseline = 'middle';
            ctx.fillText(truncateCanvasText(ctx, cleanT, Math.max(20, innerX + innerW - cx - 2)), cx, midY + 0.4);

            iy += slotH;
          }

          if (dayItems.length > maxVis) {
            ctx.font = '600 9px "Inter", "Noto Sans JP", sans-serif';
            ctx.fillStyle = pal.textMuted;
            ctx.textBaseline = 'middle';
            ctx.fillText(`＋ 他 ${dayItems.length - maxVis}件`, innerX + 5, iy + 6);
          }
        }
      }
      curRowY += rowH;
    }

    // グリッド直線（外枠＋縦横1pxバー）
    ctx.strokeStyle = pal.gridLine;
    ctx.lineWidth = 1;
    for (let c = 1; c < 7; c++) {
      const lx = Math.round(gridX + c * cellW) + 0.5;
      ctx.beginPath();
      ctx.moveTo(lx, gridY);
      ctx.lineTo(lx, gridY + totalGridH);
      ctx.stroke();
    }
    let hy = gridY + dowH;
    for (let w = 0; w < weekCount; w++) {
      const ly = Math.round(hy) + 0.5;
      ctx.strokeStyle = w === 0 ? pal.gridStrongLine : pal.gridLine;
      ctx.beginPath();
      ctx.moveTo(gridX, ly);
      ctx.lineTo(gridX + gridW, ly);
      ctx.stroke();
      hy += weekHeights[w];
    }
    ctx.strokeStyle = pal.gridStrongLine;
    ctx.strokeRect(Math.round(gridX) + 0.5, Math.round(gridY) + 0.5, Math.round(gridW) - 1, Math.round(totalGridH) - 1);

    ctx.restore();
  }

  function renderScheduleCanvasWithConfig(canvasEl, fixedA4, scaleFactor) {
    const items = getFilteredMonthItems(calExpYear, calExpMonth);
    const isDark = calExpTheme === 'dark';
    if (calExpImgLayout === 'list') {
      renderListScheduleToCanvas(canvasEl, calExpYear, calExpMonth, items, isDark, fixedA4, scaleFactor);
    } else {
      renderGridScheduleToCanvas(canvasEl, calExpYear, calExpMonth, items, isDark, fixedA4, scaleFactor);
    }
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
  // 4) 純JS シングルページ A4 PDF 1.4 バイナリ生成（外部ライブラリ不要・300dpi）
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

  function buildSinglePageA4PdfBlob(jpegBytes, imgW, imgH, isLandscape) {
    const wPt = isLandscape ? '841.89' : '595.28';
    const hPt = isLandscape ? '595.28' : '841.89';
    const enc = new TextEncoder();
    const chunks = [];
    const offsets = [0, 0, 0, 0, 0, 0];
    let byteLen = 0;

    const pushBytes = (u8) => {
      chunks.push(u8);
      byteLen += u8.byteLength;
    };
    const pushAscii = (str) => pushBytes(enc.encode(str));

    pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    offsets[1] = byteLen;
    pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    offsets[2] = byteLen;
    pushAscii('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    offsets[3] = byteLen;
    pushAscii(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] ` +
      `/Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
    );

    offsets[4] = byteLen;
    pushAscii(
      `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`
    );
    pushBytes(jpegBytes);
    pushAscii('\nendstream\nendobj\n');

    const contentBytes = enc.encode(`q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`);
    offsets[5] = byteLen;
    pushAscii(`5 0 obj\n<< /Length ${contentBytes.byteLength} >>\nstream\n`);
    pushBytes(contentBytes);
    pushAscii('\nendstream\nendobj\n');

    const xrefPos = byteLen;
    pushAscii('xref\n0 6\n0000000000 65535 f \n');
    for (let id = 1; id <= 5; id++) {
      pushAscii(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    }
    pushAscii(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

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
  // 5) モーダルUI操作＆公開グローバル関数
  // -------------------------------------------------------------------------
  function syncCalExportControlsUI() {
    const isImg = calExpMode === 'image';
    if (el('calExpModeBtn-image')) el('calExpModeBtn-image').className = isImg ? 'seg-btn-on' : 'seg-btn-off';
    if (el('calExpModeBtn-text')) el('calExpModeBtn-text').className = !isImg ? 'seg-btn-on' : 'seg-btn-off';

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
    ['auto', 'a4'].forEach(k => {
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
    if (el('calExpMonthLabel')) el('calExpMonthLabel').textContent = `${calExpYear}年${calExpMonth}月`;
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
        renderScheduleCanvasWithConfig(canvas, calExpPreviewSize === 'a4', 2);
      }
    } else {
      const ta = el('calExportTextarea');
      if (ta) ta.value = buildCalExportText(calExpYear, calExpMonth, items);
    }
  };

  window.openCalExportModal = async function () {
    if (typeof autoCalYear !== 'undefined') calExpYear = autoCalYear;
    if (typeof autoCalMonth !== 'undefined') calExpMonth = autoCalMonth;
    calExpTheme = (typeof isDarkMode === 'function' && isDarkMode()) ? 'dark' : 'light';
    if (typeof autoCalFetchHolidays === 'function') {
      autoCalFetchHolidays(calExpYear).then(() => {
        if (!el('calExportModal')?.classList.contains('hidden')) window.renderCalExportOutput();
      }).catch(() => {});
    }
    el('calExportModal')?.classList.remove('hidden');
    window.renderCalExportOutput();
  };

  window.closeCalExportModal = function () {
    el('calExportModal')?.classList.add('hidden');
  };

  window.setCalExpMode = function (mode) {
    calExpMode = mode === 'text' ? 'text' : 'image';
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
    window.renderCalExportOutput();
  };

  window.setCalExpPreviewSize = function (sz) {
    calExpPreviewSize = sz === 'a4' ? 'a4' : 'auto';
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

  window.downloadCalExportJpg = function () {
    const offCanvas = document.createElement('canvas');
    renderScheduleCanvasWithConfig(offCanvas, calExpPreviewSize === 'a4', 2);
    offCanvas.toBlob(blob => {
      if (!blob) return;
      triggerBlobDownload(blob, `${buildExportFileBaseName('')}.jpg`);
      if (typeof showToast === 'function') showToast('🖼 JPG画像を保存しました');
    }, 'image/jpeg', 0.94);
  };

  window.downloadCalExportPng = function () {
    const offCanvas = document.createElement('canvas');
    renderScheduleCanvasWithConfig(offCanvas, calExpPreviewSize === 'a4', 2);
    offCanvas.toBlob(blob => {
      if (!blob) return;
      triggerBlobDownload(blob, `${buildExportFileBaseName('')}.png`);
      if (typeof showToast === 'function') showToast('🖼 PNG画像を保存しました');
    }, 'image/png');
  };

  window.downloadCalExportPdf = function () {
    try {
      const pdfCanvas = document.createElement('canvas');
      renderScheduleCanvasWithConfig(pdfCanvas, true, 2);
      const isLandscape = calExpImgLayout !== 'list';
      const jpegDataUrl = pdfCanvas.toDataURL('image/jpeg', 0.95);
      const jpegBytes = dataUrlToUint8Array(jpegDataUrl);
      const pdfBlob = buildSinglePageA4PdfBlob(jpegBytes, pdfCanvas.width, pdfCanvas.height, isLandscape);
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
