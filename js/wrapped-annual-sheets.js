// =========================================================================
// Result「活動サマリー」カテゴリ別年間シート描画・一括出力モジュール (v200)
// - 1P目（総合）およびカレンダーの「年間推移」は元の6指標サマリー(#wrappedCanvas)をそのまま保持
// - カテゴリ別7シート：配信 / 歌枠・カラオケ / ライブ / イベント / Full / Short / その他
// - タイトル表記：「●●年 Report【配信】」形式のシンプル1行ヘッダー
// - 案C 3モード切替：グラフ＋一覧(hybrid) / 分析・ランキング(analytics) / 年間一覧(catalog)
// - 出力比率：カレンダー出力と統一した 16:9 (960×540pt) ＆ A4横 (841.89×595.28pt)
// =========================================================================
(function () {
  const PREF_STORAGE_KEY = 'yukimi_wrapped_annual_sheets_prefs_v2';
  const A4_W_PT = 841.89;
  const A4_H_PT = 595.28;
  const WIDE_W_PT = 960;
  const WIDE_H_PT = 540;
  const DOW_NAMES = ['日', '月', '火', '水', '木', '金', '土'];
  const DOW_MON_FIRST = ['月', '火', '水', '木', '金', '土', '日'];
  const TIME_BANDS = [
    { label: '00-04', from: 0, to: 4 },
    { label: '04-08', from: 4, to: 8 },
    { label: '08-12', from: 8, to: 12 },
    { label: '12-16', from: 12, to: 16 },
    { label: '16-20', from: 16, to: 20 },
    { label: '20-24', from: 20, to: 24 }
  ];

  const SHEET_DEFS = [
    { key: 'overview',       index: 1, tabLabel: '総合',           bracketTitle: '',               fileSlug: '01_活動サマリー',   accent: '#6d28d9' },
    { key: 'streaming',      index: 2, tabLabel: '配信',           bracketTitle: '配信',           fileSlug: '02_配信',           accent: '#0891b2' },
    { key: 'singing_stream', index: 3, tabLabel: '歌枠・カラオケ', bracketTitle: '歌枠・カラオケ', fileSlug: '03_歌枠・カラオケ', accent: '#db2777' },
    { key: 'singing_live',   index: 4, tabLabel: 'ライブ',         bracketTitle: 'ライブ',         fileSlug: '04_ライブ',         accent: '#7c3aed' },
    { key: 'event',          index: 5, tabLabel: 'イベント',       bracketTitle: 'イベント',       fileSlug: '05_イベント',       accent: '#e11d48' },
    { key: 'full',           index: 6, tabLabel: 'Full',           bracketTitle: 'Full動画',       fileSlug: '06_Full動画',       accent: '#7c3aed' },
    { key: 'short',          index: 7, tabLabel: 'Short',          bracketTitle: 'Short動画',      fileSlug: '07_Short動画',      accent: '#2563eb' },
    { key: 'other',          index: 8, tabLabel: 'その他',         bracketTitle: 'その他',         fileSlug: '08_その他',         accent: '#c026d3' }
  ];

  const FALLBACK_PALETTES = {
    light: {
      pageBg: '#ffffff',
      headerBg: '#ffffff',
      headerBorder: '#e3e1ee',
      headerBrandBar: '#6d28d9',
      headerFg: '#0f172a',
      headerSub: '#64748b',
      gridStrongLine: '#cbd5e1',
      colDivider: '#e2e8f0',
      rowLine: '#eef2f6',
      textMain: '#0f172a',
      textMuted: '#64748b',
      textTime: '#7c3aed',
      panelTint: '#faf8ff'
    },
    dark: {
      pageBg: '#11131f',
      headerBg: '#11131f',
      headerBorder: '#2a2444',
      headerBrandBar: '#a855f7',
      headerFg: '#f8fafc',
      headerSub: '#94a3b8',
      gridStrongLine: '#332b54',
      colDivider: '#262140',
      rowLine: '#1e1a34',
      textMain: '#f1f5f9',
      textMuted: '#94a3b8',
      textTime: '#c4b5fd',
      panelTint: '#171429'
    }
  };

  const state = {
    topPage: 'summary',
    activeSheet: 'overview',
    viewMode: 'hybrid',
    ratio: '16_9',
    theme: 'light',
    batchSheets: new Set(SHEET_DEFS.map(d => d.key)),
    batchMenuOpen: false
  };

  const _imgCache = new Map();
  let _renderGen = 0;
  let _origRenderFns = {};

  function domEl(id) {
    return document.getElementById(id);
  }

  function cleanOneLine(s) {
    if (typeof cleanSingleLineField === 'function') return cleanSingleLineField(s || '');
    return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREF_STORAGE_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return;
      const mappedSheet = p.activeSheet === 'singing' ? 'singing_stream' : p.activeSheet;
      if (SHEET_DEFS.some(d => d.key === mappedSheet)) state.activeSheet = mappedSheet;
      if (['hybrid', 'analytics', 'catalog'].includes(p.viewMode)) state.viewMode = p.viewMode;
      if (['16_9', 'a4'].includes(p.ratio)) state.ratio = p.ratio;
      if (Array.isArray(p.batchSheets)) {
        const valid = p.batchSheets.filter(k => SHEET_DEFS.some(d => d.key === k));
        if (valid.length > 0) state.batchSheets = new Set(valid);
      }
    } catch (e) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify({
        activeSheet: state.activeSheet,
        viewMode: state.viewMode,
        ratio: state.ratio,
        batchSheets: Array.from(state.batchSheets)
      }));
    } catch (e) {}
  }

  loadPrefs();

  // -------------------------------------------------------------------------
  // 1) Canvas 描画ユーティリティ（__calExpShared 連携 ＋ 独立フォールバック）
  // -------------------------------------------------------------------------
  function getShared() {
    return window.__calExpShared || null;
  }

  function getPalette(isDark) {
    const sh = getShared();
    if (sh && sh.CAL_EXP_PALETTES) {
      const p = isDark ? sh.CAL_EXP_PALETTES.dark : sh.CAL_EXP_PALETTES.light;
      return { ...(isDark ? FALLBACK_PALETTES.dark : FALLBACK_PALETTES.light), ...p };
    }
    return isDark ? FALLBACK_PALETTES.dark : FALLBACK_PALETTES.light;
  }

  function hexToRgbaSafe(hex, alpha) {
    const sh = getShared();
    if (sh && typeof sh.hexToRgba === 'function') return sh.hexToRgba(hex, alpha);
    const clean = String(hex || '#6d28d9').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const num = parseInt(full, 16);
    if (!Number.isFinite(num)) return `rgba(109, 40, 217, ${alpha})`;
    return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const sh = getShared();
    if (sh && typeof sh.drawSharpRoundedRect === 'function') {
      sh.drawSharpRoundedRect(ctx, x, y, w, h, r);
      return;
    }
    const rad = Math.max(0, Math.min(r || 0, Math.min(w, h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function truncText(ctx, text, maxW) {
    const s = String(text == null ? '' : text);
    if (!s || maxW <= 4) return '';
    const sh = getShared();
    if (sh && typeof sh.truncateCanvasText === 'function') {
      return sh.truncateCanvasText(ctx, s, maxW);
    }
    if (ctx.measureText(s).width <= maxW) return s;
    let lo = 0;
    let hi = s.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ctx.measureText(s.slice(0, mid) + '…').width <= maxW) lo = mid;
      else hi = mid - 1;
    }
    return lo > 0 ? (s.slice(0, lo) + '…') : '…';
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    const sh = getShared();
    if (sh && typeof sh.wrapCanvasTextLines === 'function') {
      return sh.wrapCanvasTextLines(ctx, String(text || ''), maxW, maxLines);
    }
    const s = String(text || '');
    if (!s || maxLines <= 1) return [truncText(ctx, s, maxW)];
    const out = [];
    let rest = s;
    for (let i = 0; i < maxLines && rest; i++) {
      if (i === maxLines - 1 || ctx.measureText(rest).width <= maxW) {
        out.push(truncText(ctx, rest, maxW));
        break;
      }
      let lo = 1;
      let hi = rest.length;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (ctx.measureText(rest.slice(0, mid)).width <= maxW) lo = mid;
        else hi = mid - 1;
      }
      out.push(rest.slice(0, lo));
      rest = rest.slice(lo).trimStart();
    }
    return out.length ? out : [''];
  }

  function drawPillBadge(ctx, x, y, h, text, hexColor, isDark, fontPt = 7.3) {
    const label = String(text || '').trim();
    if (!label) return 0;
    ctx.save();
    ctx.font = `700 ${fontPt}px "Inter", "Noto Sans JP", sans-serif`;
    const padX = 5.0;
    const w = Math.ceil(ctx.measureText(label).width) + padX * 2;
    roundRectPath(ctx, x, y, w, h, 2.0);
    ctx.fillStyle = hexToRgbaSafe(hexColor, isDark ? 0.22 : 0.11);
    ctx.fill();
    ctx.strokeStyle = hexToRgbaSafe(hexColor, isDark ? 0.48 : 0.30);
    ctx.lineWidth = 0.65;
    ctx.stroke();
    ctx.fillStyle = isDark ? '#f1f5f9' : hexColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 0.2);
    ctx.restore();
    return w;
  }

  function drawHeaderBar(ctx, widthPt, headerHPt, tagText, heading, subLine, badges, pal, isDark) {
    const sh = getShared();
    if (sh && typeof sh.drawExportHeaderBarPt === 'function' && typeof sh.resolveCatThemeSpec === 'function') {
      const mappedBadges = (badges || []).map(b => ({
        ...sh.resolveCatThemeSpec(b.catKey || 'chat', isDark, b.hex || ''),
        badgeText: b.text,
        label: b.text
      }));
      sh.drawExportHeaderBarPt(ctx, 0, widthPt, headerHPt, tagText, heading, subLine, mappedBadges, pal);
      return;
    }
    ctx.save();
    ctx.fillStyle = pal.headerBg;
    ctx.fillRect(0, 0, widthPt, headerHPt);
    ctx.strokeStyle = pal.headerBorder;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, headerHPt);
    ctx.lineTo(widthPt, headerHPt);
    ctx.stroke();

    roundRectPath(ctx, 16, 10, 3.2, headerHPt - 20, 1.2);
    ctx.fillStyle = pal.headerBrandBar;
    ctx.fill();

    ctx.font = '800 17px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerFg;
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, 25, headerHPt / 2);
    const tagW = ctx.measureText(tagText).width;

    const tx = 25 + tagW + 10;
    ctx.font = '700 12.2px "Noto Sans JP", "Inter", sans-serif';
    ctx.fillStyle = pal.headerFg;
    ctx.fillText(heading, tx, headerHPt * 0.36);

    ctx.font = '500 8.5px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerSub;
    ctx.fillText(subLine, tx, headerHPt * 0.72);

    let rx = widthPt - 16;
    (badges || []).slice().reverse().forEach(b => {
      ctx.font = '700 8.2px "Inter", "Noto Sans JP", sans-serif';
      const bw = Math.ceil(ctx.measureText(b.text).width) + 12;
      rx -= bw;
      drawPillBadge(ctx, rx, (headerHPt - 15) / 2, 15, b.text, b.hex || '#6d28d9', isDark, 8.0);
      rx -= 5;
    });
    ctx.restore();
  }

  function drawSectionHeader(ctx, x, y, w, title, badgeText, rightNote, pal, isDark, accentHex) {
    ctx.save();
    roundRectPath(ctx, x, y + 1.5, 2.5, 11.2, 1.0);
    ctx.fillStyle = accentHex || pal.headerBrandBar;
    ctx.fill();

    ctx.font = '700 9.8px "Noto Sans JP", "Inter", sans-serif';
    ctx.fillStyle = pal.headerFg;
    ctx.textBaseline = 'middle';
    const midY = y + 7.2;
    const tx = x + 6.8;
    ctx.fillText(title, tx, midY);

    if (badgeText) {
      const tw = ctx.measureText(title).width;
      ctx.font = '700 7.9px "Inter", "Noto Sans JP", sans-serif';
      const bw = Math.ceil(ctx.measureText(badgeText).width) + 8.5;
      const bx = tx + tw + 5.5;
      roundRectPath(ctx, bx, midY - 5.5, bw, 11.0, 2.0);
      ctx.fillStyle = isDark ? 'rgba(139, 92, 246, 0.20)' : 'rgba(109, 40, 217, 0.08)';
      ctx.fill();
      ctx.fillStyle = isDark ? '#d8b4fe' : '#6d28d9';
      ctx.textAlign = 'center';
      ctx.fillText(badgeText, bx + bw / 2, midY + 0.2);
      ctx.textAlign = 'left';
    }

    if (rightNote) {
      ctx.font = '600 7.7px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'right';
      ctx.fillText(rightNote, x + w, midY + 0.1);
      ctx.textAlign = 'left';
    }

    ctx.strokeStyle = pal.gridStrongLine;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y + 15.2);
    ctx.lineTo(x + w, y + 15.2);
    ctx.stroke();
    ctx.restore();
    return 15.5;
  }

  // -------------------------------------------------------------------------
  // 2) 安全な画像プリロード ＆ フィット描画
  // -------------------------------------------------------------------------
  function extractYoutubeIdFallback(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    const m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?.*v=|shorts\/|live\/|embed\/))([A-Za-z0-9_-]{11})/);
    return m ? m[1] : '';
  }

  function resolveRecordThumbSrc(kind, item) {
    if (!item) return '';
    if (kind === 'stream' || kind === 'event' || kind === 'release') {
      const direct = String(item.thumb || '').trim();
      if (direct) return direct;
    }
    const rawThumb = String(item.thumbUrl || item.thumb || '').trim();
    if (rawThumb) return rawThumb;
    const url = String(item.url || '').trim();
    if (url && typeof getVideoThumbnailInfo === 'function') {
      try {
        const info = getVideoThumbnailInfo(url, '');
        if (info && info.thumbUrl) return String(info.thumbUrl).trim();
      } catch (e) {}
    }
    const ytId = extractYoutubeIdFallback(url);
    if (ytId) return `https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`;
    return '';
  }

  function isCanvasSafeImg(img) {
    try {
      const c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      c.getContext('2d').drawImage(img, 0, 0, 1, 1);
      c.toDataURL('image/png');
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadSafeAnnualImage(rawSrc) {
    const src = String(rawSrc || '').trim();
    if (!src) return Promise.resolve(null);
    if (_imgCache.has(src)) return Promise.resolve(_imgCache.get(src));

    return new Promise(resolve => {
      const finish = (loadUrl, revoke) => {
        const img = new Image();
        if (/^https?:/i.test(loadUrl)) img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (revoke) { try { URL.revokeObjectURL(loadUrl); } catch (e) {} }
          if (img.naturalWidth > 0 && img.naturalHeight > 0 && isCanvasSafeImg(img)) {
            _imgCache.set(src, img);
            resolve(img);
          } else {
            _imgCache.set(src, null);
            resolve(null);
          }
        };
        img.onerror = () => {
          if (revoke) { try { URL.revokeObjectURL(loadUrl); } catch (e) {} }
          _imgCache.set(src, null);
          resolve(null);
        };
        img.src = loadUrl;
      };

      if (/^https?:/i.test(src)) {
        fetch(src, { mode: 'cors', credentials: 'omit' })
          .then(r => (r.ok ? r.blob() : Promise.reject(new Error('http'))))
          .then(blob => finish(URL.createObjectURL(blob), true))
          .catch(() => finish(src, false));
      } else {
        finish(src, false);
      }
    });
  }

  function drawThumbBox(ctx, imgSrc, x, y, w, h, radius, thumbPos, isDark, accentHex, fallbackText) {
    if (w <= 3 || h <= 3) return;
    const img = imgSrc ? (_imgCache.get(imgSrc) || null) : null;
    ctx.save();
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.clip();

    ctx.fillStyle = isDark ? '#181529' : '#f1f5f9';
    ctx.fillRect(x, y, w, h);

    if (!img || !img.naturalWidth || !img.naturalHeight) {
      ctx.fillStyle = hexToRgbaSafe(accentHex || '#6d28d9', isDark ? 0.18 : 0.10);
      ctx.fillRect(x, y, w, h);
      if (fallbackText && w >= 24 && h >= 14) {
        ctx.font = '700 7.2px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = hexToRgbaSafe(accentHex || '#6d28d9', isDark ? 0.85 : 0.72);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(truncText(ctx, fallbackText, w - 4), x + w / 2, y + h / 2);
      }
      ctx.restore();
      return;
    }

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const imgRatio = iw / ih;
    const boxRatio = w / h;
    const mPos = String(thumbPos || '').match(/(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%/);
    const px = mPos ? Math.max(0, Math.min(1, Number(mPos[1]) / 100)) : 0.5;
    const py = mPos ? Math.max(0, Math.min(1, Number(mPos[2]) / 100)) : 0.5;

    const isYt43Into169 = Math.abs(boxRatio - (16 / 9)) < 0.05 && ((iw === 480 && ih === 360) || (iw === 640 && ih === 480));
    const ratioDiff = Math.max(imgRatio / boxRatio, boxRatio / imgRatio);
    const useContain = !isYt43Into169 && ratioDiff > 1.22;

    if (useContain) {
      const bgScale = Math.max(w / iw, h / ih) * 1.06;
      ctx.save();
      ctx.globalAlpha = isDark ? 0.24 : 0.18;
      ctx.drawImage(img, x + (w - iw * bgScale) / 2, y + (h - ih * bgScale) / 2, iw * bgScale, ih * bgScale);
      ctx.restore();
      const sc = Math.min(w / iw, h / ih);
      const dw = iw * sc;
      const dh = ih * sc;
      ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    } else {
      const sc = Math.max(w / iw, h / ih);
      const sw = w / sc;
      const sh = h / sc;
      const sx = Math.max(0, Math.min(iw - sw, (iw - sw) * px));
      const sy = Math.max(0, Math.min(ih - sh, (ih - sh) * py));
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    }

    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
    ctx.lineWidth = 0.6;
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 3) 年間データ集計エンジン（リンク枠合算・未歌唱除外・1〜N月対応・前年同期比対応）
  // -------------------------------------------------------------------------
  function formatHoursJa(sec) {
    const tot = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(tot / 3600);
    const m = Math.floor((tot % 3600) / 60);
    return h > 0 ? `${h}時間${String(m).padStart(2, '0')}分` : `${m}分`;
  }

  function formatHours1(sec) {
    return ((Number(sec) || 0) / 3600).toFixed(1);
  }

  function formatDeltaText(curVal, prevVal, unit = '', decimals = 0) {
    if (prevVal === null || prevVal === undefined) return '';
    const diff = curVal - prevVal;
    const sign = diff > 0 ? '+' : '';
    const numStr = decimals > 0 ? diff.toFixed(decimals) : String(Math.round(diff));
    if (prevVal === 0) {
      return curVal > 0 ? `前年比 +${decimals > 0 ? curVal.toFixed(decimals) : curVal}${unit}` : '前年と同数';
    }
    const pct = Math.round((diff / prevVal) * 100);
    return `前年比 ${sign}${numStr}${unit} (${sign}${pct}%)`;
  }

  function countDaysInYearRange(year, endMonth) {
    const startUtc = Date.UTC(year, 0, 1);
    const endUtc = Date.UTC(year, endMonth, 0);
    return Math.max(1, Math.round((endUtc - startUtc) / 86400000) + 1);
  }

  function splitCleanPersons(raw) {
    if (typeof splitPersonNames === 'function') {
      return splitPersonNames(raw || '')
        .map(cleanOneLine)
        .filter(n => n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n));
    }
    return String(raw || '')
      .split(/[,、/／・]+/)
      .map(cleanOneLine)
      .filter(n => n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n));
  }

  function buildSongComposerLookup() {
    const map = new Map();
    const norm = s => cleanOneLine(s).normalize('NFKC').toLowerCase().replace(/[\s\u3000・･\-ー_!！?？「」『』【】()（）]+/g, '');
    const reg = (title, comp) => {
      const t = norm(title);
      const c = cleanOneLine(comp);
      if (t && c && !/^(-|－)$/.test(c) && !map.has(t)) map.set(t, c);
    };
    (appData.fullVideos || []).forEach(v => { if (v) reg(v.title, v.composer); });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      const cleanT = (window.__variantFixerModule && typeof window.__variantFixerModule.extractCleanShortSongTitle === 'function')
        ? window.__variantFixerModule.extractCleanShortSongTitle(v.title)
        : v.title;
      reg(cleanT, v.composer);
      reg(v.title, v.composer);
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      const trs = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : (rel.tracks || []);
      trs.forEach(tr => { if (tr && !tr.isNotSung) reg(tr.title, tr.composer); });
    });
    return { get: (title) => map.get(norm(title)) || '' };
  }

  function collectMergedStreamsForPeriod(year, endMonth) {
    const allStreams = Array.isArray(appData.streams) ? appData.streams : [];
    const byLink = new Map();
    allStreams.forEach(s => {
      if (!s) return;
      const lid = String(s.linkId || '').trim();
      if (lid) {
        if (!byLink.has(lid)) byLink.set(lid, []);
        byLink.get(lid).push(s);
      }
    });
    byLink.forEach(grp => grp.sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || ''))));

    const seenLinks = new Set();
    const sessions = [];

    allStreams.forEach(s => {
      if (!s) return;
      const lid = String(s.linkId || '').trim();
      if (lid && byLink.has(lid) && byLink.get(lid).length >= 2) {
        if (seenLinks.has(lid)) return;
        seenLinks.add(lid);
        const grp = byLink.get(lid);
        const activeParts = grp.filter(p => p && !p.isError && !p.isExcluded);
        if (!activeParts.length) return;
        const prim = activeParts[0];
        if (Number(prim.year) !== year || Number(prim.month) > endMonth || Number(prim.month) < 1) return;
        const totSec = activeParts.reduce((acc, p) => acc + (typeof getStreamSeconds === 'function' ? getStreamSeconds(p) : Math.round((Number(p.hours) || 0) * 3600)), 0);
        const thumbPart = activeParts.find(p => String(p.thumb || '').trim()) || grp.find(p => String(p.thumb || '').trim()) || prim;
        const unionTags = Array.from(new Set(activeParts.flatMap(p => Array.isArray(p.tags) ? p.tags : [])));
        const unionPartners = Array.from(new Set(activeParts.flatMap(p => splitCleanPersons(p.collab))));
        sessions.push({
          uid: prim._uid || '',
          raw: prim,
          parts: activeParts,
          year: Number(prim.year),
          month: Number(prim.month),
          day: Number(prim.day) || 1,
          hour: Number.isFinite(Number(prim.hour)) ? Number(prim.hour) : (() => {
            const m = String(prim.dateStr || '').match(/(\d{1,2}):\d{2}/);
            return m ? Number(m[1]) : 21;
          })(),
          dateStr: String(prim.dateStr || ''),
          sortKey: String(prim.sortKey || ''),
          title: cleanOneLine(prim.title || '(無題)'),
          seconds: totSec,
          tags: unionTags.length ? unionTags : ['雑談'],
          partners: unionPartners,
          thumbSrc: resolveRecordThumbSrc('stream', thumbPart),
          thumbPos: thumbPart.thumbPos || prim.thumbPos || '50% 50%',
          isMerged: activeParts.length >= 2
        });
        return;
      }
      if (s.isError || s.isExcluded) return;
      if (Number(s.year) !== year || Number(s.month) > endMonth || Number(s.month) < 1) return;
      const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(s) : Math.round((Number(s.hours) || 0) * 3600);
      const hr = Number.isFinite(Number(s.hour)) ? Number(s.hour) : (() => {
        const m = String(s.dateStr || '').match(/(\d{1,2}):\d{2}/);
        return m ? Number(m[1]) : 21;
      })();
      sessions.push({
        uid: s._uid || '',
        raw: s,
        parts: [s],
        year: Number(s.year),
        month: Number(s.month),
        day: Number(s.day) || 1,
        hour: hr,
        dateStr: String(s.dateStr || ''),
        sortKey: String(s.sortKey || ''),
        title: cleanOneLine(s.title || '(無題)'),
        seconds: sec,
        tags: (Array.isArray(s.tags) && s.tags.length) ? s.tags.slice() : ['雑談'],
        partners: splitCleanPersons(s.collab),
        thumbSrc: resolveRecordThumbSrc('stream', s),
        thumbPos: s.thumbPos || '50% 50%',
        isMerged: false
      });
    });

    sessions.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    return sessions;
  }

  function classifyStreamPrimaryCat(tags) {
    const arr = Array.isArray(tags) ? tags : [];
    if (arr.some(t => /歌枠|カラオケ|弾き語り/.test(t))) return '歌枠';
    if (arr.includes('ゲーム')) return 'ゲーム';
    if (arr.some(t => /企画|凸待ち|記念|誕生日|マシュマロ/.test(t))) return '企画';
    if (arr.includes('コラボ')) return 'コラボ';
    if (arr.includes('カメラ')) return 'カメラ';
    return '雑談';
  }

  function formatExactShortDurJa(sec) {
    const tot = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(tot / 3600);
    const m = Math.floor((tot % 3600) / 60);
    const s = tot % 60;
    if (h > 0) return `${h}時間${String(m).padStart(2, '0')}分`;
    return `${m}分${String(s).padStart(2, '0')}秒`;
  }

  function classifyTimeOfDayBucket(hour) {
    const h = ((Number(hour) || 0) % 24 + 24) % 24;
    if (h >= 19) return '夜';
    if (h >= 16) return '夕方';
    if (h >= 10) return '昼';
    if (h >= 5) return '朝';
    return '深夜';
  }

  function isLiveSetlistRowType(rawType) {
    const tp = typeof normalizeSetlistType === 'function' ? normalizeSetlistType(rawType) : cleanOneLine(rawType || '');
    return /LIVE/i.test(tp);
  }

  function classifyLiveSubBucket(rawType) {
    const tp = typeof normalizeSetlistType === 'function' ? normalizeSetlistType(rawType) : cleanOneLine(rawType || '');
    if (/solo/i.test(tp)) return 'LIVE(solo)';
    if (/guest/i.test(tp)) return 'LIVE(Guest)';
    return 'LIVE(Comp)';
  }

  function computeQuickPeriodTotals(year, endMonth) {
    const streams = collectMergedStreamsForPeriod(year, endMonth);
    const streamCount = streams.length;
    const streamSec = streams.reduce((a, s) => a + s.seconds, 0);

    const slRows = (appData.setlist || []).filter(r => {
      if (!r || Number(r.year) !== year || Number(r.month) > endMonth || Number(r.month) < 1) return false;
      const excl = typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : !!(r.isExcluded || r.isNotSung);
      return !excl;
    });
    const slStreamRows = slRows.filter(r => !isLiveSetlistRowType(r.type));
    const slLiveRows = slRows.filter(r => isLiveSetlistRowType(r.type));
    const sessKeyFn = r => `${String(r.dateStr || '').split(' ')[0]}__${cleanOneLine(r.streamTitle || '')}__${r.type || ''}`;
    const songKeyFn = r => cleanOneLine(r.title).toLowerCase();

    const events = (appData.events || []).filter(e => e && !e.isExcluded && Number(e.year) === year && Number(e.month) >= 1 && Number(e.month) <= endMonth);
    const fulls = (appData.fullVideos || []).filter(v => {
      if (!v || Number(v.year) !== year || Number(v.month) < 1 || Number(v.month) > endMonth) return false;
      return !(typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded);
    });
    const shorts = (appData.shortVideos || []).filter(v => v && !v.isExcluded && Number(v.year) === year && Number(v.month) >= 1 && Number(v.month) <= endMonth);
    const releases = (appData.releases || []).filter(r => r && !r.isExcluded && Number(r.year) === year && Number(r.month) <= endMonth && Number(r.month) >= 1);
    const youtubes = (appData.youtubeVideos || []).filter(v => v && !v.isExcluded && Number(v.year) === year && Number(v.month) <= endMonth && Number(v.month) >= 1);
    const records = (appData.records || []).filter(r => r && !r.isExcluded && Number(r.year) === year && Number(r.month) <= endMonth && Number(r.month) >= 1);

    return {
      streamCount,
      streamSec,
      slStreamSongCount: slStreamRows.length,
      slStreamSessCount: new Set(slStreamRows.map(sessKeyFn)).size,
      slStreamUniqCount: new Set(slStreamRows.map(songKeyFn).filter(Boolean)).size,
      slLiveSongCount: slLiveRows.length,
      slLiveSessCount: new Set(slLiveRows.map(sessKeyFn)).size,
      slLiveUniqCount: new Set(slLiveRows.map(songKeyFn).filter(Boolean)).size,
      eventCount: events.length,
      fullCount: fulls.length,
      shortCount: shorts.length,
      releaseCount: releases.length,
      youtubeCount: youtubes.length,
      recordCount: records.length
    };
  }

  function buildFullAnnualDataset(year, endMonth) {
    const y = Number(year);
    const em = Math.max(1, Math.min(12, Number(endMonth) || 12));
    const calDays = countDaysInYearRange(y, em);
    const mapToRanked = (freqMap) =>
      Array.from(freqMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'));

    const hasPrevYear =
      (appData.streams || []).some(s => s && Number(s.year) === y - 1) ||
      (appData.fullVideos || []).some(v => v && Number(v.year) === y - 1) ||
      (appData.events || []).some(e => e && Number(e.year) === y - 1);
    const prev = hasPrevYear ? computeQuickPeriodTotals(y - 1, em) : null;

    const streams = collectMergedStreamsForPeriod(y, em);
    const stMonthlyCnt = Array(12).fill(0);
    const stMonthlyHrs = Array(12).fill(0);
    const stMonthlyByTod = { '朝': Array(12).fill(0), '昼': Array(12).fill(0), '夕方': Array(12).fill(0), '夜': Array(12).fill(0), '深夜': Array(12).fill(0) };
    const stMonthlyHrsByTod = { '朝': Array(12).fill(0), '昼': Array(12).fill(0), '夕方': Array(12).fill(0), '夜': Array(12).fill(0), '深夜': Array(12).fill(0) };
    const stCatCounts = { '雑談': 0, 'ゲーム': 0, '企画': 0, '歌枠': 0, 'コラボ': 0, 'カメラ': 0 };
    const stMonthlyHrsByCat = { '雑談': Array(12).fill(0), 'ゲーム': Array(12).fill(0), '企画': Array(12).fill(0), '歌枠': Array(12).fill(0), 'コラボ': Array(12).fill(0) };
    const stDurBuckets = [
      { label: '〜1時間', count: 0, color: '#94a3b8' },
      { label: '1〜2時間', count: 0, color: '#8b5cf6' },
      { label: '2〜4時間', count: 0, color: '#0891b2' },
      { label: '4時間〜', count: 0, color: '#db2777' }
    ];
    const hmCount = Array.from({ length: 6 }, () => Array(7).fill(0));
    const hmSec = Array.from({ length: 6 }, () => Array(7).fill(0));
    const stDayMap = new Map();
    const stCollabFreq = new Map();

    streams.forEach(s => {
      const mIdx = s.month - 1;
      stMonthlyCnt[mIdx] += 1;
      stMonthlyHrs[mIdx] += s.seconds / 3600;
      const tod = classifyTimeOfDayBucket(s.hour);
      stMonthlyByTod[tod][mIdx] += 1;
      stMonthlyHrsByTod[tod][mIdx] += s.seconds / 3600;

      const pCat = classifyStreamPrimaryCat(s.tags);
      stCatCounts[pCat] = (stCatCounts[pCat] || 0) + 1;
      const hCat = stMonthlyHrsByCat[pCat] ? pCat : '雑談';
      stMonthlyHrsByCat[hCat][mIdx] += s.seconds / 3600;

      if (s.seconds < 3600) stDurBuckets[0].count += 1;
      else if (s.seconds < 7200) stDurBuckets[1].count += 1;
      else if (s.seconds < 14400) stDurBuckets[2].count += 1;
      else stDurBuckets[3].count += 1;

      const bandIdx = Math.min(5, Math.max(0, Math.floor((((s.hour % 24) + 24) % 24) / 4)));
      const jsDow = new Date(s.year, s.month - 1, s.day).getDay();
      const monDow = (jsDow + 6) % 7;
      hmCount[bandIdx][monDow] += 1;
      hmSec[bandIdx][monDow] += s.seconds;

      const dayKey = `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;
      if (!stDayMap.has(dayKey)) {
        stDayMap.set(dayKey, {
          dayKey,
          month: s.month,
          day: s.day,
          dow: DOW_NAMES[jsDow],
          dateDisp: `${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}(${DOW_NAMES[jsDow]})`,
          totalSeconds: 0,
          count: 0,
          streams: []
        });
      }
      const dObj = stDayMap.get(dayKey);
      dObj.totalSeconds += s.seconds;
      dObj.count += 1;
      dObj.streams.push(s);

      s.partners.forEach(p => stCollabFreq.set(p, (stCollabFreq.get(p) || 0) + 1));
    });

    const sortedDayNums = Array.from(stDayMap.keys()).map(dk => {
      const [yy, mm, dd] = dk.split('-').map(Number);
      return Math.round(Date.UTC(yy, mm - 1, dd) / 86400000);
    }).sort((a, b) => a - b);
    let maxStreak = 0;
    let curStreak = 0;
    for (let i = 0; i < sortedDayNums.length; i++) {
      if (i === 0 || sortedDayNums[i] === sortedDayNums[i - 1] + 1) curStreak += 1;
      else curStreak = 1;
      if (curStreak > maxStreak) maxStreak = curStreak;
    }

    const topDays = Array.from(stDayMap.values())
      .filter(d => d.totalSeconds > 0)
      .sort((a, b) => b.totalSeconds - a.totalSeconds || b.count - a.count || a.dayKey.localeCompare(b.dayKey));
    topDays.forEach(d => d.streams.sort((a, b) => b.seconds - a.seconds || a.sortKey.localeCompare(b.sortKey)));

    const maxDayObj = topDays[0] || null;
    const totalStreamSec = streams.reduce((a, s) => a + s.seconds, 0);
    const avgStreamSec = streams.length > 0 ? Math.round(totalStreamSec / streams.length) : 0;
    const timedStreams = streams.filter(s => s.seconds > 0);
    const longestStreams = timedStreams.slice().sort((a, b) => b.seconds - a.seconds || a.sortKey.localeCompare(b.sortKey));
    const shortestStreams = timedStreams.slice().sort((a, b) => a.seconds - b.seconds || a.sortKey.localeCompare(b.sortKey));

    const monthlyRepStreams = [];
    for (let m = 1; m <= em; m++) {
      const mSt = timedStreams.filter(s => s.month === m);
      if (!mSt.length) continue;
      const sortedM = mSt.slice().sort((a, b) => b.seconds - a.seconds);
      sortedM.slice(0, mSt.length >= 35 ? 2 : 1).forEach(s => monthlyRepStreams.push(s));
    }

    const normSongKey = t => cleanOneLine(t).normalize('NFKC').toLowerCase().replace(/[\s\u3000・･\-ー_!！?？「」『』【】()（）]+/g, '');
    const compLookup = buildSongComposerLookup();

    function buildScopedSetlistSummary(wantLive) {
      const priorKeys = new Set();
      (appData.setlist || []).forEach(r => {
        if (!r || Number(r.year) >= y) return;
        const excl = typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : !!(r.isExcluded || r.isNotSung);
        if (excl) return;
        if (wantLive && !isLiveSetlistRowType(r.type)) return;
        const k = normSongKey(r.title);
        if (k) priorKeys.add(k);
      });

      const rows = (appData.setlist || []).filter(r => {
        if (!r || Number(r.year) !== y || Number(r.month) < 1 || Number(r.month) > em) return false;
        const excl = typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : !!(r.isExcluded || r.isNotSung);
        if (excl) return false;
        return isLiveSetlistRowType(r.type) === wantLive;
      });

      const bucketKeys = wantLive
        ? ['LIVE(solo)', 'LIVE(Comp)', 'LIVE(Guest)']
        : ['歌枠', 'カラオケ'];
      const monthlySongsByBucket = {};
      const monthlySessByBucket = {};
      bucketKeys.forEach(bk => {
        monthlySongsByBucket[bk] = Array(12).fill(0);
        monthlySessByBucket[bk] = Array(12).fill(0);
      });

      const sessionsMap = new Map();
      const songsMap = new Map();
      const composerFreq = new Map();
      const collabFreq = new Map();
      let oneChorusCnt = 0;

      const resolveBkt = (rawType) => {
        if (wantLive) return classifyLiveSubBucket(rawType);
        const tp = typeof normalizeSetlistType === 'function' ? normalizeSetlistType(rawType) : cleanOneLine(rawType || '歌枠');
        return /カラオケ/i.test(tp) ? 'カラオケ' : '歌枠';
      };

      rows.forEach(r => {
        const mIdx = (Number(r.month) || 1) - 1;
        const bkt = resolveBkt(r.type);
        monthlySongsByBucket[bkt][mIdx] += 1;
        if (r.isOneChorus) oneChorusCnt += 1;
        splitCleanPersons(r.collab).forEach(p => collabFreq.set(p, (collabFreq.get(p) || 0) + 1));

        const dateOnly = String(r.dateStr || '').split(' ')[0];
        const stTitle = cleanOneLine(r.streamTitle || (wantLive ? 'LIVE' : '歌枠'));
        const sKey = `${dateOnly}__${stTitle}__${bkt}`;
        if (!sessionsMap.has(sKey)) {
          sessionsMap.set(sKey, {
            dateOnly,
            month: Number(r.month) || 1,
            day: Number(r.day) || 1,
            sortKey: String(r.sortKey || ''),
            title: stTitle,
            bucket: bkt,
            songCount: 0,
            rawRows: [],
            collabs: new Set()
          });
        }
        const sessObj = sessionsMap.get(sKey);
        sessObj.songCount += 1;
        sessObj.rawRows.push(r);
        splitCleanPersons(r.collab).forEach(p => sessObj.collabs.add(p));

        const songTitle = cleanOneLine(r.title || '');
        const nk = normSongKey(songTitle);
        if (nk) {
          if (!songsMap.has(nk)) {
            songsMap.set(nk, {
              key: nk,
              title: songTitle,
              count: 0,
              buckets: {},
              isDebut: !priorKeys.has(nk),
              firstDate: dateOnly,
              firstSortKey: String(r.sortKey || ''),
              composer: compLookup.get(songTitle)
            });
          }
          const sg = songsMap.get(nk);
          sg.count += 1;
          sg.buckets[bkt] = (sg.buckets[bkt] || 0) + 1;
          if (String(r.sortKey || '') < sg.firstSortKey) {
            sg.firstSortKey = String(r.sortKey || '');
            sg.firstDate = dateOnly;
          }
          if (sg.composer) {
            splitCleanPersons(sg.composer).forEach(c => composerFreq.set(c, (composerFreq.get(c) || 0) + 1));
          }
        }
      });

      const parseOrderVal = (r) => {
        const to = r && r.trackOrder;
        if (to === null || to === undefined || to === '') return 9999;
        const m = String(to).match(/(\d+)/);
        return m ? Number(m[1]) : 9999;
      };

      const sessions = Array.from(sessionsMap.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey) || a.title.localeCompare(b.title, 'ja'));
      sessions.forEach(ss => {
        monthlySessByBucket[ss.bucket][ss.month - 1] += 1;
        ss.rawRows.sort((a, b) => parseOrderVal(a) - parseOrderVal(b));
        ss.orderedSongs = ss.rawRows.map((r, idx) => ({
          order: (r.trackOrder !== undefined && r.trackOrder !== null && String(r.trackOrder).trim() !== '') ? String(r.trackOrder).trim() : String(idx + 1),
          title: cleanOneLine(r.title || ''),
          collab: cleanOneLine(r.collab || '')
        })).filter(x => x.title);
        ss.collabList = Array.from(ss.collabs);
      });

      const uniqueSongs = Array.from(songsMap.values()).sort((a, b) => b.count - a.count || a.firstSortKey.localeCompare(b.firstSortKey) || a.title.localeCompare(b.title, 'ja'));
      const debutSongs = uniqueSongs.filter(s => s.isDebut);

      return {
        rowsCount: rows.length,
        sessions,
        sessionCount: sessions.length,
        uniqueSongs,
        uniqueCount: uniqueSongs.length,
        debutSongs,
        debutCount: debutSongs.length,
        oneChorusCount: oneChorusCnt,
        monthlySongsByBucket,
        monthlySessByBucket,
        composerRanked: mapToRanked(composerFreq),
        collabRanked: mapToRanked(collabFreq)
      };
    }

    const singingStream = buildScopedSetlistSummary(false);
    const singingLive = buildScopedSetlistSummary(true);

    // 3) イベント集計
    const events = (appData.events || [])
      .filter(e => e && !e.isExcluded && Number(e.year) === y && Number(e.month) >= 1 && Number(e.month) <= em)
      .slice()
      .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    const evTypeFreq = new Map();
    const evMonthlyByCat = {
      'Live': Array(12).fill(0),
      'リリイベ': Array(12).fill(0),
      '特典会・他': Array(12).fill(0)
    };
    const evCollabFreq = new Map();
    let evRealCnt = 0;
    let evOnlineCnt = 0;
    let evLinkedSongTotal = 0;

    const enrichedEvents = events.map(e => {
      const tp = cleanOneLine(e.type || 'Live') || 'Live';
      evTypeFreq.set(tp, (evTypeFreq.get(tp) || 0) + 1);
      const mIdx = (Number(e.month) || 1) - 1;
      if (/live/i.test(tp)) evMonthlyByCat['Live'][mIdx] += 1;
      else if (/リリイベ/.test(tp)) evMonthlyByCat['リリイベ'][mIdx] += 1;
      else evMonthlyByCat['特典会・他'][mIdx] += 1;

      const ch = cleanOneLine(e.channel || 'リアル');
      if (/オンライン|online/i.test(ch) || /online/i.test(tp)) evOnlineCnt += 1;
      else evRealCnt += 1;

      const partners = typeof getEventCollabPartners === 'function'
        ? getEventCollabPartners(e)
        : splitCleanPersons(e.collab);
      partners.forEach(p => evCollabFreq.set(p, (evCollabFreq.get(p) || 0) + 1));

      const linkedSl = typeof getEventLinkedSetlistByDate === 'function'
        ? (getEventLinkedSetlistByDate(e.dateStr, e) || []).filter(r => !(r && r.isNotSung))
        : [];
      evLinkedSongTotal += linkedSl.length;

      const dow = DOW_NAMES[new Date(y, (Number(e.month) || 1) - 1, Number(e.day) || 1).getDay()];
      return {
        raw: e,
        month: Number(e.month) || 1,
        day: Number(e.day) || 1,
        dateDisp: `${String(e.month).padStart(2, '0')}/${String(e.day).padStart(2, '0')}(${dow})`,
        title: cleanOneLine(e.title || '(無題)'),
        type: tp,
        channel: ch,
        partners,
        setlistCount: linkedSl.length,
        setlistPreview: linkedSl.slice(0, 4).map(r => cleanOneLine(r.title)).filter(Boolean),
        thumbSrc: resolveRecordThumbSrc('event', e),
        thumbPos: e.thumbPos || '50% 50%'
      };
    });

    // 4) Full動画集計
    const fulls = (appData.fullVideos || [])
      .filter(v => {
        if (!v || Number(v.year) !== y || Number(v.month) < 1 || Number(v.month) > em) return false;
        return !(typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded);
      })
      .slice()
      .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    const fvMonthlyByType = {
      'Solo': Array(12).fill(0),
      'Collab': Array(12).fill(0),
      'Original': Array(12).fill(0),
      'その他': Array(12).fill(0)
    };
    const fvTypeFreq = new Map();
    const fvCollabFreq = new Map();
    const fvCompFreq = new Map();
    const fvIllustFreq = new Map();
    const fvMovieMixFreq = new Map();

    const enrichedFulls = fulls.map(v => {
      const tp = cleanOneLine(v.type || 'Solo') || 'Solo';
      fvTypeFreq.set(tp, (fvTypeFreq.get(tp) || 0) + 1);
      const mIdx = (Number(v.month) || 1) - 1;
      if (/^solo$/i.test(tp)) fvMonthlyByType['Solo'][mIdx] += 1;
      else if (/collab/i.test(tp)) fvMonthlyByType['Collab'][mIdx] += 1;
      else if (/original/i.test(tp)) fvMonthlyByType['Original'][mIdx] += 1;
      else fvMonthlyByType['その他'][mIdx] += 1;

      const partners = typeof getVideoCollabPartners === 'function'
        ? getVideoCollabPartners(v)
        : splitCleanPersons(v.vocal);
      partners.forEach(p => fvCollabFreq.set(p, (fvCollabFreq.get(p) || 0) + 1));
      splitCleanPersons(v.composer).forEach(p => fvCompFreq.set(p, (fvCompFreq.get(p) || 0) + 1));
      splitCleanPersons(v.illustrator).forEach(p => fvIllustFreq.set(p, (fvIllustFreq.get(p) || 0) + 1));
      Array.from(new Set([...splitCleanPersons(v.movie), ...splitCleanPersons(v.mix)])).forEach(p =>
        fvMovieMixFreq.set(p, (fvMovieMixFreq.get(p) || 0) + 1)
      );

      return {
        raw: v,
        month: Number(v.month) || 1,
        day: Number(v.day) || 1,
        dateDisp: `${String(v.month).padStart(2, '0')}/${String(v.day).padStart(2, '0')}`,
        title: cleanOneLine(v.title || '(無題)'),
        type: tp,
        composer: cleanOneLine(v.composer || ''),
        partners,
        thumbSrc: resolveRecordThumbSrc('full', v),
        thumbPos: v.thumbPos || '50% 50%'
      };
    });

    // 5) Short動画集計
    const shorts = (appData.shortVideos || [])
      .filter(v => v && !v.isExcluded && Number(v.year) === y && Number(v.month) >= 1 && Number(v.month) <= em)
      .slice()
      .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    const svMonthlyByCat = {
      'Shortのみ': Array(12).fill(0),
      'Full関連': Array(12).fill(0)
    };
    const svCompFreq = new Map();
    const svCollabFreq = new Map();
    let svOnlyCnt = 0;
    let svFullRelCnt = 0;

    const enrichedShorts = shorts.map(v => {
      const isFullRel = v.category === 'Full関連';
      if (isFullRel) svFullRelCnt += 1;
      else svOnlyCnt += 1;
      const mIdx = (Number(v.month) || 1) - 1;
      svMonthlyByCat[isFullRel ? 'Full関連' : 'Shortのみ'][mIdx] += 1;

      splitCleanPersons(v.composer).forEach(p => svCompFreq.set(p, (svCompFreq.get(p) || 0) + 1));
      splitCleanPersons(v.collab).forEach(p => svCollabFreq.set(p, (svCollabFreq.get(p) || 0) + 1));

      return {
        raw: v,
        month: Number(v.month) || 1,
        day: Number(v.day) || 1,
        dateDisp: `${String(v.month).padStart(2, '0')}/${String(v.day).padStart(2, '0')}`,
        title: cleanOneLine(v.title || '(無題)'),
        isFullRel,
        category: isFullRel ? 'Full関連' : 'Shortのみ',
        composer: cleanOneLine(v.composer || ''),
        partners: splitCleanPersons(v.collab),
        thumbSrc: resolveRecordThumbSrc('short', v),
        thumbPos: v.thumbPos || '50% 50%'
      };
    });

    // 6) その他（Release・Youtube・Record）集計
    const releases = (appData.releases || [])
      .filter(r => r && !r.isExcluded && Number(r.year) === y && Number(r.month) >= 1 && Number(r.month) <= em)
      .slice()
      .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    let relTotalSungTracks = 0;
    let relTotalAllTracks = 0;
    let relCdOnlyTracks = 0;
    let relDigitalTracks = 0;
    const relMonthly = Array(12).fill(0);
    const relTypeFreq = new Map();

    const enrichedReleases = releases.map(rel => {
      const mIdx = (Number(rel.month) || 1) - 1;
      relMonthly[mIdx] += 1;
      const tp = cleanOneLine(rel.type || 'Album') || 'Album';
      relTypeFreq.set(tp, (relTypeFreq.get(tp) || 0) + 1);
      const allTrs = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : (rel.tracks || []);
      const sungTrs = allTrs.filter(t => t && !t.isNotSung);
      relTotalAllTracks += allTrs.length;
      relTotalSungTracks += sungTrs.length;
      sungTrs.forEach(t => {
        if (t.isCdOnly) relCdOnlyTracks += 1;
        else relDigitalTracks += 1;
      });
      const dispTitle = (allTrs.length === 1 && allTrs[0].title) ? cleanOneLine(allTrs[0].title) : cleanOneLine(rel.title || '(無題)');
      const partners = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
      return {
        raw: rel,
        dateDisp: `${String(rel.month).padStart(2, '0')}/${String(rel.day).padStart(2, '0')}`,
        title: dispTitle,
        type: tp,
        sungTrackCount: sungTrs.length,
        allTrackCount: allTrs.length,
        tracksPreview: sungTrs.slice(0, 5).map(t => cleanOneLine(t.title)).filter(Boolean),
        illustrator: cleanOneLine(rel.illustrator || ''),
        composer: sungTrs.length === 1 ? cleanOneLine(sungTrs[0].composer || '') : '',
        partners,
        thumbSrc: resolveRecordThumbSrc('release', rel),
        thumbPos: rel.thumbPos || '50% 50%'
      };
    });

    const youtubes = (appData.youtubeVideos || [])
      .filter(v => v && !v.isExcluded && Number(v.year) === y && Number(v.month) >= 1 && Number(v.month) <= em)
      .slice()
      .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    const ytMonthly = Array(12).fill(0);
    const ytChFreq = new Map();
    const ytKindFreq = new Map();
    const enrichedYoutubes = youtubes.map(v => {
      const mIdx = (Number(v.month) || 1) - 1;
      ytMonthly[mIdx] += 1;
      const ch = typeof normalizeYoutubeChannelName === 'function' ? normalizeYoutubeChannelName(v.channel) : cleanOneLine(v.channel || '雪見サブ');
      const kd = typeof getYoutubeDisplayBadgeLabel === 'function'
        ? getYoutubeDisplayBadgeLabel(v)
        : cleanOneLine(v.category || v.kind || '動画');
      ytChFreq.set(ch, (ytChFreq.get(ch) || 0) + 1);
      ytKindFreq.set(kd, (ytKindFreq.get(kd) || 0) + 1);
      return {
        raw: v,
        dateDisp: `${String(v.month).padStart(2, '0')}/${String(v.day).padStart(2, '0')}`,
        title: cleanOneLine(v.title || '(無題)'),
        channel: ch,
        kind: kd,
        partners: splitCleanPersons(v.collab),
        thumbSrc: resolveRecordThumbSrc('youtube', v),
        thumbPos: v.thumbPos || '50% 50%'
      };
    });

    const records = [
      ...(appData.records || []).filter(r => r && !r.isExcluded && Number(r.year) === y && Number(r.month) >= 1 && Number(r.month) <= em).map(r => ({ ...r, _isNotice: false })),
      ...(appData.notices || []).filter(n => n && !n.isExcluded && Number(n.year) === y && Number(n.month) >= 1 && Number(n.month) <= em).map(n => ({ ...n, _isNotice: true }))
    ].sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    const recMonthly = Array(12).fill(0);
    const enrichedRecords = records.map(r => {
      const mIdx = (Number(r.month) || 1) - 1;
      recMonthly[mIdx] += 1;
      return {
        dateDisp: `${String(r.month).padStart(2, '0')}/${String(r.day || 1).padStart(2, '0')}`,
        title: cleanOneLine(r.title || '(無題)'),
        note: cleanOneLine(r.note || ''),
        isNotice: !!r._isNotice
      };
    });

    // 全活動アクティブ日数
    const allActiveDays = new Set(stDayMap.keys());
    const addActDay = (it) => {
      if (it && it.month && it.day) {
        allActiveDays.add(`${y}-${String(it.month).padStart(2, '0')}-${String(it.day).padStart(2, '0')}`);
      }
    };
    events.forEach(addActDay);
    fulls.forEach(addActDay);
    shorts.forEach(addActDay);
    releases.forEach(addActDay);
    youtubes.forEach(addActDay);

    return {
      year: y,
      endMonth: em,
      calDays,
      prev,
      allActiveDaysCount: allActiveDays.size,
      streaming: {
        sessions: streams,
        count: streams.length,
        totalSeconds: totalStreamSec,
        avgSeconds: avgStreamSec,
        activeDays: stDayMap.size,
        maxStreak,
        maxDayObj,
        topDays,
        monthlyCnt: stMonthlyCnt,
        monthlyHrs: stMonthlyHrs,
        monthlyByTod: stMonthlyByTod,
        monthlyHrsByTod: stMonthlyHrsByTod,
        monthlyHrsByCat: stMonthlyHrsByCat,
        catCounts: stCatCounts,
        durBuckets: stDurBuckets,
        hmCount,
        hmSec,
        longest: longestStreams,
        shortest: shortestStreams,
        collabRanked: mapToRanked(stCollabFreq),
        monthlyReps: monthlyRepStreams
      },
      singingStream,
      singingLive,
      event: {
        items: enrichedEvents,
        count: enrichedEvents.length,
        monthlyByCat: evMonthlyByCat,
        typeRanked: mapToRanked(evTypeFreq),
        collabRanked: mapToRanked(evCollabFreq),
        realCount: evRealCnt,
        onlineCount: evOnlineCnt,
        linkedSongTotal: evLinkedSongTotal
      },
      full: {
        items: enrichedFulls,
        count: enrichedFulls.length,
        monthlyByType: fvMonthlyByType,
        typeRanked: mapToRanked(fvTypeFreq),
        collabRanked: mapToRanked(fvCollabFreq),
        composerRanked: mapToRanked(fvCompFreq),
        illustRanked: mapToRanked(fvIllustFreq),
        movieMixRanked: mapToRanked(fvMovieMixFreq)
      },
      short: {
        items: enrichedShorts,
        count: enrichedShorts.length,
        onlyCount: svOnlyCnt,
        fullRelCount: svFullRelCnt,
        monthlyByCat: svMonthlyByCat,
        composerRanked: mapToRanked(svCompFreq),
        collabRanked: mapToRanked(svCollabFreq)
      },
      other: {
        releases: enrichedReleases,
        releaseCount: enrichedReleases.length,
        relTotalSungTracks,
        relTotalAllTracks,
        relCdOnlyTracks,
        relDigitalTracks,
        relMonthly,
        relTypeRanked: mapToRanked(relTypeFreq),
        youtubes: enrichedYoutubes,
        youtubeCount: enrichedYoutubes.length,
        ytMonthly,
        ytChRanked: mapToRanked(ytChFreq),
        ytKindRanked: mapToRanked(ytKindFreq),
        records: enrichedRecords,
        recordCount: enrichedRecords.length,
        recMonthly
      }
    };
  }

  // -------------------------------------------------------------------------
  // 4) 共通チャート＆リスト Canvas コンポーネント群
  // -------------------------------------------------------------------------
  function drawKpiStrip(ctx, x, y, w, h, kpis, pal, isDark) {
    const n = kpis.length;
    if (!n) return;
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 2.5);
    ctx.fillStyle = pal.panelTint;
    ctx.fill();
    ctx.strokeStyle = pal.headerBorder;
    ctx.lineWidth = 0.7;
    ctx.stroke();

    const cellW = w / n;
    kpis.forEach((k, idx) => {
      const cx = x + idx * cellW;
      if (idx > 0) {
        ctx.strokeStyle = pal.colDivider;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(cx, y + 5);
        ctx.lineTo(cx, y + h - 5);
        ctx.stroke();
      }
      roundRectPath(ctx, cx + 7, y + 6, 2.2, 8.5, 1.0);
      ctx.fillStyle = k.color || pal.headerBrandBar;
      ctx.fill();

      ctx.font = '700 7.6px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textBaseline = 'middle';
      ctx.fillText(truncText(ctx, k.label, cellW - 18), cx + 12.5, y + 10.2);

      ctx.font = '800 13.8px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(truncText(ctx, k.value, cellW - 14), cx + 7.5, y + 23.2);

      if (k.sub) {
        ctx.font = '600 7.2px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = k.subColor || pal.textMuted;
        ctx.fillText(truncText(ctx, k.sub, cellW - 14), cx + 7.5, y + 34.4);
      }
    });
    const grad = ctx.createLinearGradient(x, y + h, x + w, y + h);
    grad.addColorStop(0, '#a855f7');
    grad.addColorStop(0.28, '#6366f1');
    grad.addColorStop(0.55, '#eab308');
    grad.addColorStop(0.78, '#ec4899');
    grad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y + h - 1.4, w, 1.4);
    ctx.restore();
  }

  function niceAxisMax(rawMax) {
    if (rawMax <= 0) return 4;
    if (rawMax <= 5) return Math.ceil(rawMax);
    const mag = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const norm = rawMax / mag;
    if (norm <= 1.2) return 1.2 * mag;
    if (norm <= 1.5) return 1.5 * mag;
    if (norm <= 2) return 2 * mag;
    if (norm <= 2.5) return 2.5 * mag;
    if (norm <= 3) return 3 * mag;
    if (norm <= 4) return 4 * mag;
    if (norm <= 5) return 5 * mag;
    if (norm <= 6) return 6 * mag;
    if (norm <= 8) return 8 * mag;
    return 10 * mag;
  }

  function drawMonthlyBarChart(ctx, rect, opts, pal, isDark) {
    const { x, y, w, h } = rect;
    const {
      title, badge, series, endMonth = 12, showAvg = true,
      isFloat = false, unit = '', accentHex
    } = opts;

    const headH = drawSectionHeader(ctx, x, y, w, title, badge || '', '', pal, isDark, accentHex);
    const activeSeries = (series || []).filter(sr => sr && Array.isArray(sr.values));

    // 複数系列の凡例をヘッダー右上にコンパクト描画
    if (activeSeries.length > 1) {
      ctx.save();
      let lx = x + w;
      const ly = y + 7.2;
      activeSeries.slice().reverse().forEach(sr => {
        ctx.font = '600 7.1px "Noto Sans JP", "Inter", sans-serif';
        const tw = ctx.measureText(sr.label).width;
        lx -= tw;
        ctx.fillStyle = pal.textMuted;
        ctx.textBaseline = 'middle';
        ctx.fillText(sr.label, lx, ly);
        lx -= 8.5;
        roundRectPath(ctx, lx, ly - 3.2, 6.2, 6.2, 1.2);
        ctx.fillStyle = sr.color;
        ctx.fill();
        lx -= 5.5;
      });
      ctx.restore();
    }

    const plotLeft = x + 23;
    const plotRight = x + w - 4;
    const plotTop = y + headH + 10;
    const plotBottom = y + h - 14.5;
    const plotW = Math.max(20, plotRight - plotLeft);
    const plotH = Math.max(20, plotBottom - plotTop);

    const totals = Array(12).fill(0);
    activeSeries.forEach(sr => {
      for (let m = 0; m < 12; m++) totals[m] += Number(sr.values[m]) || 0;
    });

    const rawMax = Math.max(0, ...totals.slice(0, endMonth));
    const yMax = niceAxisMax(rawMax * 1.12);

    ctx.save();
    // 横グリッド線（3段）
    const ticks = [0, yMax / 2, yMax];
    ticks.forEach(tv => {
      const py = plotBottom - (tv / yMax) * plotH;
      ctx.strokeStyle = tv === 0 ? pal.gridStrongLine : pal.rowLine;
      ctx.lineWidth = tv === 0 ? 0.8 : 0.6;
      ctx.beginPath();
      ctx.moveTo(plotLeft, py);
      ctx.lineTo(plotRight, py);
      ctx.stroke();

      ctx.font = '600 6.9px "Inter", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const lbl = isFloat && tv % 1 !== 0 ? tv.toFixed(1) : String(Math.round(tv));
      ctx.fillText(lbl, plotLeft - 3.5, py);
    });

    // 各月の積み上げバー
    const slotW = plotW / 12;
    const barW = Math.max(5, Math.min(22, slotW * 0.58));

    for (let m = 0; m < 12; m++) {
      const cx = plotLeft + (m + 0.5) * slotW;
      const bx = cx - barW / 2;
      const inRange = (m + 1) <= endMonth;

      if (inRange && totals[m] > 0) {
        let curBottom = plotBottom;
        activeSeries.forEach((sr, sIdx) => {
          const v = Number(sr.values[m]) || 0;
          if (v <= 0) return;
          const bh = Math.max(1.2, (v / yMax) * plotH);
          const by = curBottom - bh;
          ctx.fillStyle = sr.color;
          if (sIdx === activeSeries.length - 1 || totals[m] === v) {
            roundRectPath(ctx, bx, by, barW, bh, 1.5);
            ctx.fill();
          } else {
            ctx.fillRect(bx, by, barW, bh);
          }
          curBottom = by;
        });

        ctx.font = '700 6.9px "Inter", sans-serif';
        ctx.fillStyle = pal.textMain;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const valStr = isFloat ? totals[m].toFixed(totals[m] >= 100 ? 0 : 1) : String(Math.round(totals[m]));
        ctx.fillText(valStr, cx, Math.max(y + headH + 8, curBottom - 1.5));
      }

      ctx.font = inRange ? '600 7.1px "Inter", "Noto Sans JP", sans-serif' : '500 6.9px "Inter", sans-serif';
      ctx.fillStyle = inRange ? pal.textMuted : hexToRgbaSafe(pal.textMuted, 0.4);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`${m + 1}月`, cx, plotBottom + 3);
    }

    // 平均線（ON時）
    const activeSum = totals.slice(0, endMonth).reduce((a, b) => a + b, 0);
    const avgVal = endMonth > 0 ? activeSum / endMonth : 0;
    if (showAvg && activeSum > 0) {
      const avgY = plotBottom - Math.min(1, avgVal / yMax) * plotH;
      ctx.save();
      ctx.strokeStyle = isDark ? '#fbbf24' : '#d97706';
      ctx.lineWidth = 1.0;
      ctx.setLineDash([3.5, 2.5]);
      ctx.beginPath();
      ctx.moveTo(plotLeft, avgY);
      ctx.lineTo(plotRight, avgY);
      ctx.stroke();
      ctx.setLineDash([]);

      const avgTxt = `平均 ${avgVal.toFixed(1)}${unit}`;
      ctx.font = '700 6.8px "Inter", "Noto Sans JP", sans-serif';
      const tw = Math.ceil(ctx.measureText(avgTxt).width) + 6;
      const pillY = Math.max(plotTop - 2, Math.min(plotBottom - 11, avgY - 10));
      roundRectPath(ctx, plotRight - tw - 1, pillY, tw, 9.5, 1.8);
      ctx.fillStyle = isDark ? 'rgba(245, 158, 11, 0.24)' : 'rgba(254, 243, 199, 0.94)';
      ctx.fill();
      ctx.fillStyle = isDark ? '#fde68a' : '#b45309';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(avgTxt, plotRight - tw / 2 - 1, pillY + 4.9);
      ctx.restore();
    }

    if (activeSum === 0) {
      ctx.font = '600 8.5px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('対象期間の記録なし', plotLeft + plotW / 2, plotTop + plotH / 2);
    }
    ctx.restore();
  }

  function drawDonutBreakdown(ctx, rect, title, badge, items, centerTop, centerMain, pal, isDark, accentHex) {
    const { x, y, w, h } = rect;
    const headH = drawSectionHeader(ctx, x, y, w, title, badge || '', '', pal, isDark, accentHex);
    const bodyY = y + headH + 4;
    const bodyH = Math.max(24, h - headH - 6);
    const valid = (items || []).filter(it => it && it.value > 0);
    const total = valid.reduce((a, it) => a + it.value, 0);

    ctx.save();
    if (total <= 0) {
      ctx.font = '600 8.5px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('データなし', x + w / 2, bodyY + bodyH / 2);
      ctx.restore();
      return;
    }

    const maxR = Math.min(bodyH * 0.44, w * 0.21, 46);
    const cx = x + maxR + 6;
    const cy = bodyY + bodyH / 2;
    const innerR = maxR * 0.60;

    let startAng = -Math.PI / 2;
    valid.forEach(it => {
      const sweep = (it.value / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, startAng, startAng + sweep);
      ctx.arc(cx, cy, innerR, startAng + sweep, startAng, true);
      ctx.closePath();
      ctx.fillStyle = it.color || '#7c3aed';
      ctx.fill();
      startAng += sweep;
    });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (centerTop) {
      ctx.font = '600 6.8px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.fillText(centerTop, cx, cy - 5.2);
    }
    ctx.font = '800 10.5px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.textMain;
    ctx.fillText(centerMain || String(total), cx, centerTop ? (cy + 4.8) : cy);

    // 右側凡例リスト
    const legX = cx + maxR + 10;
    const legW = Math.max(40, x + w - legX);
    const maxShow = Math.min(valid.length, Math.max(4, Math.floor(bodyH / 13.5)));
    const rowH = Math.min(15.5, bodyH / Math.max(1, maxShow));
    const startY = cy - (maxShow * rowH) / 2;

    valid.slice(0, maxShow).forEach((it, idx) => {
      const ry = startY + idx * rowH + rowH / 2;
      roundRectPath(ctx, legX, ry - 3.2, 6.4, 6.4, 1.4);
      ctx.fillStyle = it.color || '#7c3aed';
      ctx.fill();

      const pct = Math.round((it.value / total) * 100);
      const valTxt = `${it.valueDisp || it.value} (${pct}%)`;
      ctx.font = '700 7.4px "Inter", "Noto Sans JP", sans-serif';
      const vw = ctx.measureText(valTxt).width;

      ctx.textAlign = 'right';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(valTxt, legX + legW, ry);

      ctx.textAlign = 'left';
      ctx.font = '600 7.6px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(truncText(ctx, it.label, Math.max(18, legW - vw - 13)), legX + 9.5, ry);
    });
    ctx.restore();
  }

  function drawRankedBarList(ctx, rect, title, badge, rows, opts, pal, isDark) {
    const { x, y, w, h } = rect;
    const accent = (opts && opts.accentHex) || pal.headerBrandBar;
    const headH = drawSectionHeader(ctx, x, y, w, title, badge || '', (opts && opts.rightNote) || '', pal, isDark, accent);
    const bodyY = y + headH + 2.5;
    const bodyH = Math.max(20, h - headH - 3.5);
    const list = rows || [];

    ctx.save();
    if (!list.length) {
      ctx.font = '600 8.3px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((opts && opts.emptyText) || '該当データなし', x + w / 2, bodyY + bodyH / 2);
      ctx.restore();
      return;
    }

    const minRowH = (opts && opts.compact) ? 14.8 : 17.2;
    const maxItems = Math.min(list.length, (opts && opts.maxItems) || Math.max(1, Math.floor(bodyH / minRowH)));
    const visible = list.slice(0, maxItems);
    const rowH = Math.min(24, bodyH / maxItems);
    const maxVal = Math.max(1, ...visible.map(r => Number(r.value) || 0));

    visible.forEach((r, idx) => {
      const ry = bodyY + idx * rowH;
      const midY = ry + rowH / 2;

      // 背景プログレスバー
      const barRatio = Math.max(0.04, Math.min(1, (Number(r.value) || 0) / maxVal));
      roundRectPath(ctx, x + 17, ry + 1.5, (w - 18) * barRatio, rowH - 3.0, 1.8);
      ctx.fillStyle = hexToRgbaSafe(r.color || accent, isDark ? 0.17 : 0.085);
      ctx.fill();

      // 順位番号
      const rankNum = idx + 1;
      ctx.font = '800 7.6px "Inter", sans-serif';
      ctx.fillStyle = rankNum === 1 ? '#d97706' : (rankNum === 2 ? '#64748b' : (rankNum === 3 ? '#b45309' : pal.textMuted));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rankNum), x + 7.5, midY + 0.2);

      // 右端値テキスト
      ctx.font = '700 7.8px "Inter", "Noto Sans JP", sans-serif';
      const rightStr = String(r.valueText || r.value || '');
      const rw = ctx.measureText(rightStr).width;
      ctx.textAlign = 'right';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(rightStr, x + w - 2, midY + 0.2);

      // サブタグまたは初披露ピル
      let curLeft = x + 20;
      if (r.tag) {
        const pw = drawPillBadge(ctx, curLeft, midY - 5.0, 10.0, r.tag, r.color || accent, isDark, 6.7);
        curLeft += pw + 4;
      }

      // タイトル＋補足
      const availTitleW = Math.max(20, x + w - rw - 8 - curLeft);
      ctx.textAlign = 'left';
      ctx.font = '700 8.0px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMain;
      if (r.sub && availTitleW > 95) {
        const mainStr = truncText(ctx, r.label, availTitleW * 0.66);
        ctx.fillText(mainStr, curLeft, midY + 0.1);
        const mw = ctx.measureText(mainStr).width;
        ctx.font = '500 7.1px "Noto Sans JP", "Inter", sans-serif';
        ctx.fillStyle = pal.textMuted;
        ctx.fillText(truncText(ctx, r.sub, Math.max(12, availTitleW - mw - 5)), curLeft + mw + 4.5, midY + 0.2);
      } else {
        ctx.fillText(truncText(ctx, r.label, availTitleW), curLeft, midY + 0.1);
      }

      if (idx < visible.length - 1) {
        ctx.strokeStyle = pal.rowLine;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(x, ry + rowH);
        ctx.lineTo(x + w, ry + rowH);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  function drawStreamHeatmapBox(ctx, rect, hmCount, hmSec, mode, pal, isDark) {
    const { x, y, w, h } = rect;
    const isHours = mode === 'hours';
    const headH = drawSectionHeader(
      ctx, x, y, w,
      '時間帯 × 曜日 ヒートマップ',
      isHours ? '合計時間(h)' : '配信枠数',
      '', pal, isDark, '#7c3aed'
    );
    const topY = y + headH + 4;
    const availH = Math.max(40, h - headH - 6);
    const labelW = 31;
    const sumW = 28;
    const colHeaderH = 13.5;
    const cellW = (w - labelW - sumW) / 7;
    const cellH = (availH - colHeaderH) / 6;

    const mat = isHours
      ? hmSec.map(row => row.map(v => v / 3600))
      : hmCount;
    let maxCell = 0;
    mat.forEach(row => row.forEach(v => { if (v > maxCell) maxCell = v; }));
    if (maxCell <= 0) maxCell = 1;

    ctx.save();
    // 曜日ヘッダー
    DOW_MON_FIRST.forEach((dLbl, c) => {
      const cx = x + labelW + c * cellW + cellW / 2;
      ctx.font = '700 7.4px "Noto Sans JP", sans-serif';
      ctx.fillStyle = c === 5 ? '#0284c7' : (c === 6 ? '#e11d48' : pal.textMuted);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(dLbl, cx, topY + colHeaderH / 2);
    });
    ctx.font = '700 7.0px "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.textMuted;
    ctx.textAlign = 'right';
    ctx.fillText('計', x + w - 2, topY + colHeaderH / 2);

    // 6時間帯 × 7曜日セル
    TIME_BANDS.forEach((tb, r) => {
      const ry = topY + colHeaderH + r * cellH;
      const midY = ry + cellH / 2;

      ctx.font = '600 7.1px "Inter", monospace';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tb.label, x, midY);

      let rowSum = 0;
      for (let c = 0; c < 7; c++) {
        const val = mat[r][c] || 0;
        rowSum += val;
        const cx = x + labelW + c * cellW;
        const ratio = val > 0 ? Math.max(0.14, Math.min(1, val / maxCell)) : 0;

        roundRectPath(ctx, cx + 1.0, ry + 1.0, cellW - 2.0, cellH - 2.0, 1.8);
        if (val > 0) {
          ctx.fillStyle = hexToRgbaSafe('#8b5cf6', isDark ? (0.16 + ratio * 0.68) : (0.10 + ratio * 0.76));
          ctx.fill();
          ctx.font = '700 7.1px "Inter", sans-serif';
          ctx.fillStyle = (!isDark && ratio > 0.58) ? '#ffffff' : (isDark && ratio > 0.45 ? '#ffffff' : pal.textMain);
          ctx.textAlign = 'center';
          ctx.fillText(isHours ? val.toFixed(val >= 10 ? 0 : 1) : String(Math.round(val)), cx + cellW / 2, midY + 0.2);
        } else {
          ctx.fillStyle = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.025)';
          ctx.fill();
        }
      }

      ctx.font = '700 7.1px "Inter", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'right';
      ctx.fillText(isHours ? `${rowSum.toFixed(0)}h` : String(Math.round(rowSum)), x + w - 2, midY + 0.2);
    });
    ctx.restore();
  }

  // 多列コンパクト一覧（行優先または列優先・ミニサムネ対応）
  function drawMultiColumnItemGrid(ctx, rect, title, badge, items, opts, pal, isDark) {
    const { x, y, w, h } = rect;
    const accent = (opts && opts.accentHex) || pal.headerBrandBar;
    const totalCount = items.length;
    const headH = title ? drawSectionHeader(ctx, x, y, w, title, badge || `${totalCount}件`, (opts && opts.rightNote) || '', pal, isDark, accent) : 0;
    const bodyY = y + headH + (title ? 2.5 : 0);
    const bodyH = Math.max(20, h - headH - (title ? 3.0 : 0));

    ctx.save();
    if (!totalCount) {
      ctx.font = '600 8.5px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((opts && opts.emptyText) || '対象期間の記録はありません', x + w / 2, bodyY + bodyH / 2);
      ctx.restore();
      return;
    }

    const cols = Math.max(1, Number((opts && opts.cols) || 3));
    const colGap = cols >= 5 ? 9 : (cols === 4 ? 11 : 13);
    const colW = (w - colGap * (cols - 1)) / cols;
    const minRowH = (opts && opts.withThumb) ? ((opts && opts.squareThumb) ? 28 : 26) : ((opts && opts.twoLine) ? 22 : 14.6);
    const maxRowsPerCol = Math.max(1, Math.floor(bodyH / minRowH));
    const cap = cols * maxRowsPerCol;
    const visible = items.slice(0, cap);
    const overflow = totalCount - visible.length;
    if (overflow > 0 && visible.length > 0 && title) {
      // 収まりきらない件数がある場合、最後の枠のsubに「ほかN件」を添える
      const last = { ...visible[visible.length - 1] };
      last.extraNote = `+他${overflow}件`;
      visible[visible.length - 1] = last;
    }

    const usedRows = Math.max(1, Math.ceil(visible.length / cols));
    const rowH = Math.min((opts && opts.maxRowH) || 44, bodyH / usedRows);

    // 列間の縦細線
    const usedCols = Math.min(cols, visible.length);
    if (usedCols >= 2) {
      ctx.strokeStyle = pal.colDivider;
      ctx.lineWidth = 0.65;
      for (let c = 1; c < usedCols; c++) {
        const sharedRows = c < visible.length ? (Math.floor((visible.length - 1 - c) / cols) + 1) : 0;
        if (sharedRows <= 0) continue;
        const dx = x + c * colW + (c - 0.5) * colGap;
        ctx.beginPath();
        ctx.moveTo(dx, bodyY);
        ctx.lineTo(dx, bodyY + sharedRows * rowH);
        ctx.stroke();
      }
    }

    visible.forEach((it, idx) => {
      const cIdx = idx % cols;
      const rIdx = Math.floor(idx / cols);
      const cx = x + cIdx * (colW + colGap);
      const ry = bodyY + rIdx * rowH;

      let tx = cx;
      if (opts && opts.withThumb) {
        const thH = Math.max(16, Math.min(rowH - 4.0, (opts.squareThumb ? 34 : 30)));
        const thW = opts.squareThumb ? thH : Math.round(thH * (16 / 9));
        const thY = ry + (rowH - thH) / 2;
        drawThumbBox(ctx, it.thumbSrc, cx, thY, thW, thH, 1.6, it.thumbPos, isDark, it.color || accent, it.badge || '');
        tx = cx + thW + 5.5;
      }

      const availW = Math.max(24, cx + colW - tx);
      const isTwoLine = !!(opts && (opts.withThumb || opts.twoLine)) && rowH >= 21;

      if (isTwoLine) {
        const topLineY = ry + Math.max(2.0, (rowH - 19.0) / 2);
        let lx = tx;
        if (it.date) {
          ctx.font = '600 7.0px "Inter", monospace';
          ctx.fillStyle = pal.textTime;
          ctx.textBaseline = 'middle';
          ctx.fillText(it.date, lx, topLineY + 4.5);
          lx += ctx.measureText(it.date).width + 4.5;
        }
        if (it.badge) {
          const pw = drawPillBadge(ctx, lx, topLineY - 0.2, 9.4, it.badge, it.color || accent, isDark, 6.5);
          lx += pw + 4;
        }
        if (it.rightText || it.extraNote) {
          const rt = it.extraNote ? `${it.rightText ? it.rightText + ' ' : ''}(${it.extraNote})` : it.rightText;
          ctx.font = '600 6.8px "Inter", "Noto Sans JP", sans-serif';
          ctx.fillStyle = pal.textMuted;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(truncText(ctx, rt, availW * 0.48), cx + colW, topLineY + 4.5);
          ctx.textAlign = 'left';
        }

        const titleY = topLineY + 10.6;
        ctx.font = '700 7.8px "Noto Sans JP", "Inter", sans-serif';
        ctx.fillStyle = pal.textMain;
        ctx.textBaseline = 'top';
        if (it.sub && rowH >= 30) {
          ctx.fillText(truncText(ctx, it.title, availW), tx, titleY - 0.8);
          ctx.font = '500 6.9px "Noto Sans JP", "Inter", sans-serif';
          ctx.fillStyle = pal.textMuted;
          ctx.fillText(truncText(ctx, it.sub, availW), tx, titleY + 8.3);
        } else if (it.sub) {
          const tStr = truncText(ctx, it.title, availW * 0.68);
          ctx.fillText(tStr, tx, titleY);
          const tw = ctx.measureText(tStr).width;
          ctx.font = '500 6.9px "Noto Sans JP", "Inter", sans-serif';
          ctx.fillStyle = pal.textMuted;
          ctx.fillText(truncText(ctx, it.sub, Math.max(10, availW - tw - 4)), tx + tw + 3.5, titleY + 0.5);
        } else {
          ctx.fillText(truncText(ctx, it.title, availW), tx, titleY);
        }
      } else {
        // 1行高密度モード（Short 69件・セトリ全曲レパートリー等）
        const midY = ry + rowH / 2;
        let lx = tx;
        if (it.dotColor) {
          ctx.beginPath();
          ctx.arc(lx + 2.4, midY, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = it.dotColor;
          ctx.fill();
          lx += 7.2;
        }
        if (it.date) {
          ctx.font = '600 6.9px "Inter", monospace';
          ctx.fillStyle = pal.textMuted;
          ctx.textBaseline = 'middle';
          ctx.fillText(it.date, lx, midY + 0.2);
          lx += ctx.measureText(it.date).width + 4.0;
        }
        if (it.badge) {
          const pw = drawPillBadge(ctx, lx, midY - 4.5, 9.0, it.badge, it.color || accent, isDark, 6.3);
          lx += pw + 3.5;
        }

        let rw = 0;
        const rTxt = it.extraNote || it.rightText || '';
        if (rTxt) {
          ctx.font = '600 6.8px "Inter", "Noto Sans JP", sans-serif';
          rw = ctx.measureText(rTxt).width + 4;
          ctx.fillStyle = it.extraNote ? '#d97706' : pal.textMuted;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(rTxt, cx + colW, midY + 0.2);
          ctx.textAlign = 'left';
        }

        ctx.font = '700 7.4px "Noto Sans JP", "Inter", sans-serif';
        ctx.fillStyle = pal.textMain;
        ctx.textBaseline = 'middle';
        ctx.fillText(truncText(ctx, it.title, Math.max(14, cx + colW - rw - lx)), lx, midY + 0.1);
      }

      ctx.strokeStyle = pal.rowLine;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(cx, ry + rowH);
      ctx.lineTo(cx + colW, ry + rowH);
      ctx.stroke();
    });
    ctx.restore();
  }

  // サムネイル付きカードギャラリー（年間一覧 catalog モード用：Event / Full / Short）
  function drawThumbnailCatalogGrid(ctx, rect, title, badge, cards, cols, pal, isDark, accentHex, squareImg = false) {
    const { x, y, w, h } = rect;
    const headH = drawSectionHeader(ctx, x, y, w, title, badge, '', pal, isDark, accentHex);
    const bodyY = y + headH + 3.5;
    const bodyH = Math.max(30, h - headH - 4.5);

    ctx.save();
    if (!cards.length) {
      ctx.font = '600 8.8px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('対象期間の記録はありません', x + w / 2, bodyY + bodyH / 2);
      ctx.restore();
      return;
    }

    const safeCols = Math.max(1, Math.min(cols, cards.length));
    const colGap = safeCols >= 5 ? 9.5 : (safeCols === 4 ? 11.5 : 14);
    const colW = (w - colGap * (safeCols - 1)) / safeCols;
    const maxRows = Math.max(1, Math.floor(bodyH / (safeCols >= 5 ? 36 : 42)));
    const cap = safeCols * maxRows;
    const visible = cards.slice(0, cap);
    const rows = Math.max(1, Math.ceil(visible.length / safeCols));
    const rowH = Math.min(92, bodyH / rows);

    const usedCols = Math.min(safeCols, visible.length);
    if (usedCols >= 2) {
      ctx.strokeStyle = pal.colDivider;
      ctx.lineWidth = 0.65;
      for (let c = 1; c < usedCols; c++) {
        const sharedRows = c < visible.length ? (Math.floor((visible.length - 1 - c) / safeCols) + 1) : 0;
        if (sharedRows <= 0) continue;
        const dx = x + c * colW + (c - 0.5) * colGap;
        ctx.beginPath();
        ctx.moveTo(dx, bodyY);
        ctx.lineTo(dx, bodyY + sharedRows * rowH);
        ctx.stroke();
      }
    }

    visible.forEach((c, idx) => {
      const cIdx = idx % safeCols;
      const rIdx = Math.floor(idx / safeCols);
      const cx = x + cIdx * (colW + colGap);
      const ry = bodyY + rIdx * rowH;

      const padY = rowH < 44 ? 2.2 : 3.5;
      const innerH = Math.max(18, rowH - padY * 2);
      const maxImgW = colW * (squareImg ? 0.30 : 0.40);
      const imgH = squareImg ? Math.min(innerH, maxImgW) : Math.min(innerH, maxImgW * (9 / 16));
      const imgW = squareImg ? imgH : imgH * (16 / 9);
      const imgY = ry + (rowH - imgH) / 2;

      drawThumbBox(ctx, c.thumbSrc, cx, imgY, imgW, imgH, 1.8, c.thumbPos, isDark, c.color || accentHex, c.badge || '');

      const tx = cx + imgW + 6.0;
      const availW = Math.max(24, cx + colW - tx);
      let ty = imgY;

      const pw = c.badge ? drawPillBadge(ctx, tx, ty, 9.6, c.badge, c.color || accentHex, isDark, 6.5) : 0;
      if (c.date) {
        ctx.font = '600 6.9px "Inter", monospace';
        ctx.fillStyle = pal.textTime;
        ctx.textBaseline = 'middle';
        ctx.fillText(truncText(ctx, c.date, Math.max(12, availW - pw - 4)), tx + (pw ? pw + 4 : 0), ty + 4.9);
      }
      ty += 11.2;

      const titlePt = safeCols >= 5 ? 7.4 : 8.0;
      const titleLead = safeCols >= 5 ? 8.8 : 9.6;
      ctx.font = `700 ${titlePt}px "Noto Sans JP", "Inter", sans-serif`;
      const remH = Math.max(titleLead, (imgY + imgH) - ty);
      const allowTitleLines = c.sub
        ? Math.max(1, Math.min(3, Math.floor((remH - 8.2) / titleLead)))
        : Math.max(1, Math.min(4, Math.floor((remH + 1) / titleLead)));
      const tLines = wrapLines(ctx, c.title, availW, allowTitleLines);

      ctx.fillStyle = pal.textMain;
      ctx.textBaseline = 'top';
      tLines.forEach((ln, li) => ctx.fillText(ln, tx, ty + li * titleLead));
      ty += tLines.length * titleLead;

      if (c.sub && ty + 6.8 <= ry + rowH - 1) {
        ctx.font = '500 6.8px "Noto Sans JP", "Inter", sans-serif';
        ctx.fillStyle = isDark ? '#c4b5fd' : '#5b21b6';
        ctx.fillText(truncText(ctx, c.sub, availW), tx, ty + 0.5);
      }

      ctx.strokeStyle = pal.rowLine;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(cx, ry + rowH);
      ctx.lineTo(cx + colW, ry + rowH);
      ctx.stroke();
    });
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 5) カテゴリ別シートのヘッダー ＆ ページ別レンダラー（案C: hybrid / analytics / catalog）
  // -------------------------------------------------------------------------
  function drawSimpleReportHeader(ctx, widthPt, headerHPt, year, endMonth, bracketTitle, pal, isDark) {
    const customVal = (domEl('calExpCustomTitleInput')?.value || '').trim();
    const reportWord = customVal || 'Report';
    const periodStr = endMonth < 12 ? `${year}年(1〜${endMonth}月)` : `${year}年`;
    const titleStr = bracketTitle ? `${periodStr} ${reportWord}【${bracketTitle}】` : `${periodStr} ${reportWord}`;

    ctx.save();
    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, widthPt, headerHPt);

    ctx.font = '800 13.8px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.headerFg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleStr, 16, headerHPt * 0.52);

    ctx.font = '700 8.0px "Inter", sans-serif';
    ctx.fillStyle = isDark ? '#64748b' : '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText('YUKIMI ACTIVITY REPORT', widthPt - 16, headerHPt * 0.54);

    ctx.strokeStyle = pal.headerBorder;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(16, headerHPt - 0.8);
    ctx.lineTo(widthPt - 16, headerHPt - 0.8);
    ctx.stroke();
    ctx.restore();
  }

  function drawSubtleFooterDate(ctx, widthPt, heightPt, isDark) {
    const now = new Date();
    const ds = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
    ctx.save();
    ctx.font = '500 6.8px "Inter", monospace';
    ctx.fillStyle = isDark ? '#475569' : '#94a3b8';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(ds, widthPt - 16, heightPt - 2.2);
    ctx.restore();
  }

  function drawLongestDayHighlightBox(ctx, rect, topDays, maxShow, pal, isDark) {
    const { x, y, w, h } = rect;
    const headH = drawSectionHeader(ctx, x, y, w, '最も長く配信した日', topDays.length ? `最高 ${formatHoursJa(topDays[0].totalSeconds)}` : '', '', pal, isDark, '#db2777');
    const bodyY = y + headH + 3.0;
    const bodyH = Math.max(24, h - headH - 4.0);

    ctx.save();
    if (!topDays || !topDays.length) {
      ctx.font = '600 8.2px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('対象期間の配信データなし', x + w / 2, bodyY + bodyH / 2);
      ctx.restore();
      return;
    }

    const best = topDays[0];
    const heroH = Math.min(bodyH, topDays.length > 1 && bodyH >= 86 ? Math.max(54, bodyH * 0.56) : bodyH);
    roundRectPath(ctx, x, bodyY, w, heroH, 2.5);
    ctx.fillStyle = hexToRgbaSafe('#db2777', isDark ? 0.14 : 0.065);
    ctx.fill();
    ctx.strokeStyle = hexToRgbaSafe('#db2777', isDark ? 0.36 : 0.22);
    ctx.lineWidth = 0.7;
    ctx.stroke();

    let hy = bodyY + 6.5;
    const pw = drawPillBadge(ctx, x + 7, hy, 11.0, '1位', '#db2777', isDark, 7.0);
    ctx.font = '800 9.6px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.textMain;
    ctx.textBaseline = 'middle';
    ctx.fillText(`${best.year ? best.year + '/' : ''}${best.dateDisp}`, x + 11 + pw, hy + 5.5);

    ctx.font = '800 10.6px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = isDark ? '#f9a8d4' : '#be185d';
    ctx.textAlign = 'right';
    ctx.fillText(`${formatHoursJa(best.totalSeconds)}（${best.count}枠）`, x + w - 7, hy + 5.5);
    ctx.textAlign = 'left';

    hy += 14.5;
    const remHeroH = Math.max(10, bodyY + heroH - hy - 4);
    const maxTitles = Math.max(1, Math.min(best.streams.length, Math.floor(remHeroH / 10.8)));
    best.streams.slice(0, maxTitles).forEach((stItem, idx) => {
      const sy = hy + idx * 10.8 + 4.8;
      const durTxt = formatExactShortDurJa(stItem.seconds);
      ctx.font = '600 6.9px "Inter", sans-serif';
      const dw = ctx.measureText(durTxt).width;
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(durTxt, x + w - 7, sy);
      ctx.textAlign = 'left';

      ctx.font = '600 7.3px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMain;
      const extraCnt = (idx === maxTitles - 1 && best.streams.length > maxTitles) ? ` (+他${best.streams.length - maxTitles}枠)` : '';
      ctx.fillText(truncText(ctx, `・${stItem.title}${extraCnt}`, Math.max(24, w - dw - 18)), x + 7, sy);
    });

    const subStartY = bodyY + heroH + 3.5;
    const subRemH = bodyY + bodyH - subStartY;
    if (topDays.length > 1 && subRemH >= 15) {
      const subCap = Math.min(topDays.length - 1, Math.max(1, Math.min((maxShow || 3) - 1, Math.floor(subRemH / 15.5))));
      const subRowH = subRemH / subCap;
      for (let i = 0; i < subCap; i++) {
        const d = topDays[i + 1];
        const ry = subStartY + i * subRowH;
        const mid = ry + subRowH / 2;

        ctx.font = '800 7.3px "Inter", sans-serif';
        ctx.fillStyle = pal.textMuted;
        ctx.textBaseline = 'middle';
        ctx.fillText(`${i + 2}位`, x + 3, mid);

        ctx.font = '700 7.6px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(d.dateDisp, x + 19, mid);

        const rightVal = `${formatHoursJa(d.totalSeconds)} (${d.count}枠)`;
        ctx.font = '700 7.5px "Inter", "Noto Sans JP", sans-serif';
        const rw = ctx.measureText(rightVal).width;
        ctx.fillStyle = isDark ? '#c4b5fd' : '#6d28d9';
        ctx.textAlign = 'right';
        ctx.fillText(rightVal, x + w - 2, mid);
        ctx.textAlign = 'left';

        const mainTitle = d.streams[0] ? d.streams[0].title : '';
        if (mainTitle && w - rw - 78 > 24) {
          ctx.font = '500 7.0px "Noto Sans JP", sans-serif';
          ctx.fillStyle = pal.textMuted;
          ctx.fillText(truncText(ctx, mainTitle, w - rw - 76), x + 68, mid);
        }

        if (i < subCap - 1) {
          ctx.strokeStyle = pal.rowLine;
          ctx.lineWidth = 0.55;
          ctx.beginPath();
          ctx.moveTo(x, ry + subRowH);
          ctx.lineTo(x + w, ry + subRowH);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function renderStreamingAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const st = ds.streaming;
    const p = ds.prev;
    const actPct = Math.round((st.activeDays / ds.calDays) * 100);
    const bestDay = st.maxDayObj;

    const kpis = [
      { label: '総配信回数（リンク合算）', value: `${st.count}回`, sub: p ? formatDeltaText(st.count, p.streamCount, '回') : `月平均 ${(st.count / ds.endMonth).toFixed(1)}回`, color: '#0891b2' },
      { label: '総配信時間', value: `${formatHours1(st.totalSeconds)}h`, sub: `${formatHoursJa(st.totalSeconds)} · 月平均 ${(st.totalSeconds / 3600 / ds.endMonth).toFixed(1)}h`, color: '#6d28d9' },
      { label: '1回あたり平均時間', value: formatHoursJa(st.avgSeconds), sub: `1日換算 ${(st.totalSeconds / 3600 / ds.calDays).toFixed(2)}h / 日`, color: '#8b5cf6' },
      { label: '配信活動日数（稼働率）', value: `${st.activeDays}日 (${actPct}%)`, sub: `最長連続 ${st.maxStreak}日 · 1日平均 ${(st.count / Math.max(1, st.activeDays)).toFixed(1)}枠`, color: '#059669' },
      { label: '最も長く配信した日', value: bestDay ? bestDay.dateDisp : '-', sub: bestDay ? `合計 ${formatHoursJa(bestDay.totalSeconds)}（${bestDay.count}枠）` : '-', color: '#db2777' }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 13;
    const todSeriesCnt = [
      { label: '夜', color: '#8b5cf6', values: st.monthlyByTod['夜'] },
      { label: '深夜', color: '#38bdf8', values: st.monthlyByTod['深夜'] },
      { label: '夕方', color: '#f97316', values: st.monthlyByTod['夕方'] },
      { label: '昼', color: '#10b981', values: st.monthlyByTod['昼'] },
      { label: '朝', color: '#eab308', values: st.monthlyByTod['朝'] }
    ];
    const todSeriesHrs = [
      { label: '夜', color: '#8b5cf6', values: st.monthlyHrsByTod['夜'] },
      { label: '深夜', color: '#38bdf8', values: st.monthlyHrsByTod['深夜'] },
      { label: '夕方', color: '#f97316', values: st.monthlyHrsByTod['夕方'] },
      { label: '昼', color: '#10b981', values: st.monthlyHrsByTod['昼'] },
      { label: '朝', color: '#eab308', values: st.monthlyHrsByTod['朝'] }
    ];
    const catDonutItems = [
      { label: '雑談', value: st.catCounts['雑談'] || 0, color: '#8b5cf6' },
      { label: 'ゲーム', value: st.catCounts['ゲーム'] || 0, color: '#0891b2' },
      { label: '企画', value: st.catCounts['企画'] || 0, color: '#db2777' },
      { label: '歌枠', value: st.catCounts['歌枠'] || 0, color: '#f59e0b' },
      { label: 'コラボ', value: st.catCounts['コラボ'] || 0, color: '#10b981' },
      { label: 'カメラ', value: st.catCounts['カメラ'] || 0, color: '#ec4899' }
    ];

    const shortestTop3Items = st.shortest.slice(0, 3).map(s => ({
      date: `${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}`,
      badge: s.tags[0] || '配信',
      color: '#6366f1',
      title: s.title,
      rightText: formatExactShortDurJa(s.seconds),
      thumbSrc: s.thumbSrc,
      thumbPos: s.thumbPos
    }));

    if (viewMode === 'catalog') {
      const w1 = Math.round(contentW * 0.34);
      const w2 = Math.round(contentW * 0.32);
      const w3 = contentW - w1 - w2 - colGap * 2;

      const longList = st.longest.slice(0, 10).map(s => ({
        date: `${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}`,
        badge: s.tags[0] || '配信',
        color: '#0891b2',
        title: s.title,
        rightText: formatHoursJa(s.seconds),
        thumbSrc: s.thumbSrc,
        thumbPos: s.thumbPos
      }));
      drawMultiColumnItemGrid(ctx, { x: padX, y: bodyTop, w: w1, h: bodyH }, '年間 長時間配信 TOP', `${longList.length}枠`, longList, { cols: 1, withThumb: true, accentHex: '#0891b2' }, pal, isDark);

      const topDayH = Math.round(bodyH * 0.56);
      drawLongestDayHighlightBox(ctx, { x: padX + w1 + colGap, y: bodyTop, w: w2, h: topDayH }, st.topDays.map(d => ({ ...d, year: ds.year })), 5, pal, isDark);
      drawMultiColumnItemGrid(ctx, { x: padX + w1 + colGap, y: bodyTop + topDayH + 7, w: w2, h: bodyH - topDayH - 7 }, '年間 最短配信 TOP3', '3枠', shortestTop3Items, { cols: 1, withThumb: true, maxRowH: 48, accentHex: '#6366f1' }, pal, isDark);

      const repList = (st.monthlyReps.length >= 8 ? st.monthlyReps : st.longest.slice(0, 12)).map(s => ({
        date: `${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}`,
        badge: s.tags[0] || '配信',
        color: '#7c3aed',
        title: s.title,
        rightText: formatHoursJa(s.seconds),
        thumbSrc: s.thumbSrc,
        thumbPos: s.thumbPos
      }));
      drawMultiColumnItemGrid(ctx, { x: padX + w1 + w2 + colGap * 2, y: bodyTop, w: w3, h: bodyH }, '月別 最長配信ピックアップ', `${repList.length}枠`, repList, { cols: 1, withThumb: true, accentHex: '#7c3aed' }, pal, isDark);
      return;
    }

    if (viewMode === 'analytics') {
      const topH = Math.round(bodyH * 0.37);
      const botY = bodyTop + topH + 8;
      const botH = bodyH - topH - 8;
      const halfW = (contentW - colGap) / 2;

      drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: halfW, h: topH }, {
        title: '月別 配信回数（時間帯別）',
        badge: `計 ${st.count}回`,
        series: todSeriesCnt,
        endMonth: ds.endMonth,
        showAvg,
        unit: '回',
        accentHex: '#7c3aed'
      }, pal, isDark);

      drawMonthlyBarChart(ctx, { x: padX + halfW + colGap, y: bodyTop, w: halfW, h: topH }, {
        title: '月別 配信時間 (h)（時間帯別）',
        badge: `計 ${formatHours1(st.totalSeconds)}h`,
        series: todSeriesHrs,
        endMonth: ds.endMonth,
        showAvg,
        isFloat: true,
        unit: 'h',
        accentHex: '#0891b2'
      }, pal, isDark);

      const bW1 = Math.round(contentW * 0.27);
      const bW2 = Math.round(contentW * 0.37);
      const bW3 = contentW - bW1 - bW2 - colGap * 2;
      const subSplitH = Math.round(botH * 0.54);

      drawDonutBreakdown(ctx, { x: padX, y: botY, w: bW1, h: subSplitH }, 'カテゴリ構成比', '', catDonutItems, '総枠数', `${st.count}回`, pal, isDark, '#0891b2');
      drawRankedBarList(ctx, { x: padX, y: botY + subSplitH + 6, w: bW1, h: botH - subSplitH - 6 }, '配信枠の長さ分布', '', st.durBuckets.map(b => ({
        label: b.label, value: b.count, valueText: `${b.count}枠 (${st.count ? Math.round((b.count / st.count) * 100) : 0}%)`, color: b.color
      })), { accentHex: '#8b5cf6', compact: true }, pal, isDark);

      drawStreamHeatmapBox(ctx, { x: padX + bW1 + colGap, y: botY, w: bW2, h: botH }, st.hmCount, st.hmSec, 'hours', pal, isDark);

      const rTopH = Math.round(botH * 0.48);
      drawLongestDayHighlightBox(ctx, { x: padX + bW1 + bW2 + colGap * 2, y: botY, w: bW3, h: rTopH }, st.topDays.map(d => ({ ...d, year: ds.year })), 3, pal, isDark);

      const extrRows = [
        ...st.longest.slice(0, 3).map(s => ({ label: s.title, tag: `最長 ${s.month}/${s.day}`, value: s.seconds, valueText: formatHoursJa(s.seconds), color: '#0891b2' })),
        ...st.shortest.slice(0, 3).map(s => ({ label: s.title, tag: `最短 ${s.month}/${s.day}`, value: Math.max(300, s.seconds), valueText: formatExactShortDurJa(s.seconds), color: '#6366f1' }))
      ];
      drawRankedBarList(ctx, { x: padX + bW1 + bW2 + colGap * 2, y: botY + rTopH + 6, w: bW3, h: botH - rTopH - 6 }, '最長TOP3 ＆ 最短TOP3', '', extrRows, { accentHex: '#0891b2', compact: true }, pal, isDark);
      return;
    }

    const topH = Math.round(bodyH * 0.36);
    const botY = bodyTop + topH + 8;
    const botH = bodyH - topH - 8;
    const tW1 = Math.round(contentW * 0.36);
    const tW2 = Math.round(contentW * 0.36);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 配信回数',
      badge: `${st.count}回`,
      series: [{ label: '配信回数', color: '#8b5cf6', values: st.monthlyCnt }],
      endMonth: ds.endMonth,
      showAvg,
      unit: '回',
      accentHex: '#8b5cf6'
    }, pal, isDark);

    drawMonthlyBarChart(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, {
      title: '月別 配信時間 (h)',
      badge: `${formatHours1(st.totalSeconds)}h`,
      series: [{ label: '配信時間', color: '#0891b2', values: st.monthlyHrs }],
      endMonth: ds.endMonth,
      showAvg,
      isFloat: true,
      unit: 'h',
      accentHex: '#0891b2'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, 'カテゴリ構成比', '', catDonutItems, '合計', `${st.count}枠`, pal, isDark, '#0891b2');

    const bW1 = Math.round(contentW * 0.35);
    const bW2 = Math.round(contentW * 0.32);
    const bW3 = contentW - bW1 - bW2 - colGap * 2;

    drawStreamHeatmapBox(ctx, { x: padX, y: botY, w: bW1, h: botH }, st.hmCount, st.hmSec, 'count', pal, isDark);

    const dayBoxH = Math.round(botH * 0.50);
    const shortBoxY = botY + dayBoxH + 6.5;
    const shortBoxH = botH - dayBoxH - 6.5;

    drawLongestDayHighlightBox(ctx, { x: padX + bW1 + colGap, y: botY, w: bW2, h: dayBoxH }, st.topDays.map(d => ({ ...d, year: ds.year })), 3, pal, isDark);
    drawMultiColumnItemGrid(ctx, { x: padX + bW1 + colGap, y: shortBoxY, w: bW2, h: shortBoxH }, '年間 最短配信 TOP3', '3枠', shortestTop3Items, { cols: 1, withThumb: true, maxRowH: 46, accentHex: '#6366f1' }, pal, isDark);

    const topStreamItems = st.longest.slice(0, 8).map(s => ({
      date: `${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}`,
      badge: s.tags[0] || '配信',
      color: '#0891b2',
      title: s.title,
      rightText: formatHoursJa(s.seconds),
      thumbSrc: s.thumbSrc,
      thumbPos: s.thumbPos
    }));
    drawMultiColumnItemGrid(ctx, { x: padX + bW1 + bW2 + colGap * 2, y: botY, w: bW3, h: botH }, '年間 長時間配信 TOP', `${Math.min(st.longest.length, 8)}件`, topStreamItems, { cols: 1, withThumb: true, accentHex: '#0891b2' }, pal, isDark);
  }

  function renderSingingStreamAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const sl = ds.singingStream;
    const p = ds.prev;
    const avgPerSess = sl.sessionCount > 0 ? (sl.rowsCount / sl.sessionCount).toFixed(1) : '0.0';
    const debutPct = sl.uniqueCount > 0 ? Math.round((sl.debutCount / sl.uniqueCount) * 100) : 0;
    const sumArr = arr => (arr || []).reduce((a, b) => a + b, 0);
    const utaSessCnt = sl.sessions.filter(s => s.bucket === '歌枠').length;
    const karaSessCnt = sl.sessions.filter(s => s.bucket === 'カラオケ').length;
    const utaSongCnt = sumArr(sl.monthlySongsByBucket['歌枠']);
    const karaSongCnt = sumArr(sl.monthlySongsByBucket['カラオケ']);

    const kpis = [
      { label: '歌枠・カラオケ回数', value: `${sl.sessionCount}回`, sub: p ? formatDeltaText(sl.sessionCount, p.slStreamSessCount, '回') : `歌枠 ${utaSessCnt}回 / カラオケ ${karaSessCnt}回`, color: '#db2777' },
      { label: '総歌唱曲数（延べ）', value: `${sl.rowsCount}曲`, sub: p ? formatDeltaText(sl.rowsCount, p.slStreamSongCount, '曲') : `歌枠 ${utaSongCnt}曲 / カラオケ ${karaSongCnt}曲`, color: '#be185d' },
      { label: 'ユニーク楽曲数（重複除）', value: `${sl.uniqueCount}曲`, sub: p ? formatDeltaText(sl.uniqueCount, p.slStreamUniqCount, '曲') : `平均リピート ${sl.uniqueCount ? (sl.rowsCount / sl.uniqueCount).toFixed(2) : '0'}回`, color: '#8b5cf6' },
      { label: '歌枠 初披露楽曲', value: `${sl.debutCount}曲`, sub: `歌枠レパートリーの ${debutPct}% が初披露`, color: '#d97706' },
      { label: '1枠あたり平均曲数', value: `${avgPerSess}曲`, sub: `フル歌唱 ${sl.rowsCount - sl.oneChorusCount}曲 / ワンコーラス ${sl.oneChorusCount}曲`, color: '#0891b2' }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 13;
    const slDonut = [
      { label: '歌枠', value: utaSongCnt, color: '#db2777' },
      { label: 'カラオケ', value: karaSongCnt, color: '#f59e0b' }
    ];

    if (viewMode === 'catalog') {
      const cols = sl.uniqueCount > 60 ? 5 : (sl.uniqueCount > 36 ? 4 : 3);
      const repItems = sl.uniqueSongs.map(sg => ({
        badge: sg.isDebut ? '初' : '',
        color: '#d97706',
        dotColor: sg.buckets['カラオケ'] ? '#f59e0b' : '#db2777',
        title: sg.title,
        rightText: `${sg.count}回`
      }));
      drawMultiColumnItemGrid(ctx, { x: padX, y: bodyTop, w: contentW, h: bodyH }, '年間 歌枠・カラオケ歌唱レパートリー一覧（回数順）', `全 ${sl.uniqueCount}曲（延べ ${sl.rowsCount}曲）`, repItems, {
        cols,
        rightNote: '●桃＝歌枠 ／ ●橙＝カラオケ歌唱あり ／ [初]＝当年初披露曲',
        accentHex: '#db2777',
        emptyText: 'この年の歌枠・カラオケセットリスト記録はありません'
      }, pal, isDark);
      return;
    }

    if (viewMode === 'analytics') {
      const topH = Math.round(bodyH * 0.37);
      const botY = bodyTop + topH + 8;
      const botH = bodyH - topH - 8;
      const halfW = (contentW - colGap) / 2;

      drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: halfW, h: topH }, {
        title: '月別 歌枠・カラオケ回数',
        badge: `計 ${sl.sessionCount}回`,
        series: [
          { label: '歌枠', color: '#db2777', values: sl.monthlySessByBucket['歌枠'] },
          { label: 'カラオケ', color: '#f59e0b', values: sl.monthlySessByBucket['カラオケ'] }
        ],
        endMonth: ds.endMonth,
        showAvg,
        unit: '回',
        accentHex: '#db2777'
      }, pal, isDark);

      drawMonthlyBarChart(ctx, { x: padX + halfW + colGap, y: bodyTop, w: halfW, h: topH }, {
        title: '月別 歌枠・カラオケ曲数',
        badge: `計 ${sl.rowsCount}曲`,
        series: [
          { label: '歌枠', color: '#db2777', values: sl.monthlySongsByBucket['歌枠'] },
          { label: 'カラオケ', color: '#f59e0b', values: sl.monthlySongsByBucket['カラオケ'] }
        ],
        endMonth: ds.endMonth,
        showAvg,
        unit: '曲',
        accentHex: '#db2777'
      }, pal, isDark);

      const bW1 = Math.round(contentW * 0.38);
      const bW2 = Math.round(contentW * 0.32);
      const bW3 = contentW - bW1 - bW2 - colGap * 2;

      const topSongRows = sl.uniqueSongs.slice(0, 12).map(sg => ({
        label: sg.title,
        tag: sg.isDebut ? '初披露' : '',
        sub: sg.composer ? `Music:${sg.composer}` : '',
        value: sg.count,
        valueText: `${sg.count}回`,
        color: '#db2777'
      }));
      drawRankedBarList(ctx, { x: padX, y: botY, w: bW1, h: botH }, '歌枠・カラオケ 最多歌唱曲 TOP12', '', topSongRows, { accentHex: '#db2777', compact: true }, pal, isDark);

      const compRows = sl.composerRanked.slice(0, 12).map(c => ({
        label: c.name,
        value: c.count,
        valueText: `${c.count}曲`,
        color: '#8b5cf6'
      }));
      drawRankedBarList(ctx, { x: padX + bW1 + colGap, y: botY, w: bW2, h: botH }, 'よく歌った原曲アーティスト(Music)', '', compRows, { accentHex: '#8b5cf6', compact: true, emptyText: '原曲クレジット照合データなし' }, pal, isDark);

      const subTopH = Math.round(botH * 0.46);
      drawDonutBreakdown(ctx, { x: padX + bW1 + bW2 + colGap * 2, y: botY, w: bW3, h: subTopH }, '歌枠 / カラオケ曲数内訳', '', slDonut, '延べ', `${sl.rowsCount}曲`, pal, isDark, '#db2777');
      const debutItems = sl.debutSongs.slice(0, 7).map(sg => ({
        date: sg.firstDate.slice(5),
        badge: '初',
        color: '#d97706',
        title: sg.title,
        rightText: `${sg.count}回`
      }));
      drawMultiColumnItemGrid(ctx, { x: padX + bW1 + bW2 + colGap * 2, y: botY + subTopH + 6, w: bW3, h: botH - subTopH - 6 }, '歌枠 初披露ピックアップ', `${sl.debutCount}曲`, debutItems, { cols: 1, accentHex: '#d97706' }, pal, isDark);
      return;
    }

    const topH = Math.round(bodyH * 0.35);
    const botY = bodyTop + topH + 8;
    const botH = bodyH - topH - 8;
    const tW1 = Math.round(contentW * 0.36);
    const tW2 = Math.round(contentW * 0.37);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 歌枠・カラオケ回数',
      badge: `${sl.sessionCount}回`,
      series: [
        { label: '歌枠', color: '#db2777', values: sl.monthlySessByBucket['歌枠'] },
        { label: 'カラオケ', color: '#f59e0b', values: sl.monthlySessByBucket['カラオケ'] }
      ],
      endMonth: ds.endMonth,
      showAvg,
      unit: '回',
      accentHex: '#db2777'
    }, pal, isDark);

    drawMonthlyBarChart(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, {
      title: '月別 歌唱曲数',
      badge: `${sl.rowsCount}曲`,
      series: [
        { label: '歌枠', color: '#db2777', values: sl.monthlySongsByBucket['歌枠'] },
        { label: 'カラオケ', color: '#f59e0b', values: sl.monthlySongsByBucket['カラオケ'] }
      ],
      endMonth: ds.endMonth,
      showAvg,
      unit: '曲',
      accentHex: '#db2777'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, '歌枠 / カラオケ曲数内訳', '', slDonut, '延べ', `${sl.rowsCount}曲`, pal, isDark, '#db2777');

    const bLeftW = Math.round(contentW * 0.41);
    const bRightW = contentW - bLeftW - colGap;

    const topRows = sl.uniqueSongs.slice(0, 12).map(sg => ({
      label: sg.title,
      tag: sg.isDebut ? '初' : '',
      sub: sg.composer ? `Music:${sg.composer}` : '',
      value: sg.count,
      valueText: `${sg.count}回`,
      color: '#db2777'
    }));
    drawRankedBarList(ctx, { x: padX, y: botY, w: bLeftW, h: botH }, '歌枠・カラオケ 最多歌唱曲ランキング', `全${sl.uniqueCount}曲中`, topRows, { accentHex: '#db2777', compact: true }, pal, isDark);

    const sortedSess = sl.sessions.slice().sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    const sessCols = sl.sessionCount > 34 ? 3 : 2;
    const sessItems = sortedSess.map(ss => ({
      date: ss.dateOnly.slice(5),
      badge: ss.bucket,
      color: ss.bucket === 'カラオケ' ? '#d97706' : '#db2777',
      title: ss.title,
      rightText: `${ss.songCount}曲`
    }));
    drawMultiColumnItemGrid(ctx, { x: padX + bLeftW + colGap, y: botY, w: bRightW, h: botH }, '歌枠・カラオケ セットリスト一覧', `全${sl.sessionCount}枠`, sessItems, { cols: sessCols, accentHex: '#db2777', emptyText: 'この年の歌枠・カラオケ記録はありません' }, pal, isDark);
  }

  function drawLiveConcertsCatalogGrid(ctx, rect, sessions, pal, isDark) {
    const { x, y, w, h } = rect;
    const headH = drawSectionHeader(ctx, x, y, w, '年間 LIVE公演別 セットリスト全覧', `全 ${sessions.length}公演`, '', pal, isDark, '#7c3aed');
    const bodyY = y + headH + 4;
    const bodyH = Math.max(30, h - headH - 5);

    ctx.save();
    if (!sessions.length) {
      ctx.font = '600 8.8px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('この年のLIVEセットリスト記録はありません', x + w / 2, bodyY + bodyH / 2);
      ctx.restore();
      return;
    }

    const cols = sessions.length <= 4 ? 2 : (sessions.length <= 15 ? 3 : 4);
    const colGap = 11;
    const rowGap = 7;
    const maxRows = Math.max(1, Math.ceil(sessions.length / cols));
    const visible = sessions.slice(0, cols * maxRows);
    const rows = Math.max(1, Math.ceil(visible.length / cols));
    const cardW = (w - colGap * (cols - 1)) / cols;
    const cardH = (bodyH - rowGap * (rows - 1)) / rows;

    visible.forEach((ss, idx) => {
      const cIdx = idx % cols;
      const rIdx = Math.floor(idx / cols);
      const cx = x + cIdx * (cardW + colGap);
      const cy = bodyY + rIdx * (cardH + rowGap);
      const bCol = ss.bucket === 'LIVE(solo)' ? '#7c3aed' : (ss.bucket === 'LIVE(Guest)' ? '#059669' : '#0891b2');

      roundRectPath(ctx, cx, cy, cardW, cardH, 2.5);
      ctx.fillStyle = pal.panelTint;
      ctx.fill();
      ctx.strokeStyle = pal.headerBorder;
      ctx.lineWidth = 0.65;
      ctx.stroke();

      let ty = cy + 5.0;
      ctx.font = '600 6.9px "Inter", monospace';
      ctx.fillStyle = pal.textTime;
      ctx.textBaseline = 'middle';
      const dStr = ss.dateOnly.slice(5);
      ctx.fillText(dStr, cx + 6, ty + 4.5);
      const dw = ctx.measureText(dStr).width;
      drawPillBadge(ctx, cx + 10 + dw, ty - 0.2, 9.4, ss.bucket, bCol, isDark, 6.4);

      ctx.font = '700 7.0px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'right';
      ctx.fillText(`全${ss.songCount}曲`, cx + cardW - 6, ty + 4.5);
      ctx.textAlign = 'left';

      ty += 11.2;
      ctx.font = '700 8.0px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMain;
      ctx.textBaseline = 'top';
      ctx.fillText(truncText(ctx, ss.title, cardW - 12), cx + 6, ty);
      ty += 11.0;

      ctx.strokeStyle = pal.rowLine;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(cx + 5, ty);
      ctx.lineTo(cx + cardW - 5, ty);
      ctx.stroke();
      ty += 3.0;

      const remH = Math.max(8, cy + cardH - ty - 3.5);
      const lineLead = remH < 34 ? 8.2 : 9.2;
      const maxLines = Math.max(1, Math.floor(remH / lineLead));
      const songText = ss.orderedSongs.map((s, si) => `${si + 1}.${s.title}`).join(' / ');
      ctx.font = `500 ${remH < 34 ? 6.7 : 7.1}px "Noto Sans JP", "Inter", sans-serif`;
      const wrapped = wrapLines(ctx, songText, cardW - 12, maxLines);
      ctx.fillStyle = pal.textMuted;
      wrapped.forEach((ln, li) => {
        ctx.fillText(ln, cx + 6, ty + li * lineLead);
      });
    });
    ctx.restore();
  }

  function renderSingingLiveAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const sl = ds.singingLive;
    const p = ds.prev;
    const avgPerSess = sl.sessionCount > 0 ? (sl.rowsCount / sl.sessionCount).toFixed(1) : '0.0';
    const sumArr = arr => (arr || []).reduce((a, b) => a + b, 0);
    const soloSessCnt = sl.sessions.filter(s => s.bucket === 'LIVE(solo)').length;
    const compSessCnt = sl.sessions.filter(s => s.bucket === 'LIVE(Comp)').length;
    const guestSessCnt = sl.sessions.filter(s => s.bucket === 'LIVE(Guest)').length;

    const soloSongCnt = sumArr(sl.monthlySongsByBucket['LIVE(solo)']);
    const compSongCnt = sumArr(sl.monthlySongsByBucket['LIVE(Comp)']);
    const guestSongCnt = sumArr(sl.monthlySongsByBucket['LIVE(Guest)']);

    const kpis = [
      { label: '年間 LIVE公演数', value: `${sl.sessionCount}公演`, sub: p ? formatDeltaText(sl.sessionCount, p.slLiveSessCount, '公演') : `ワンマン ${soloSessCnt} / 主催・合同 ${compSessCnt} / ゲスト ${guestSessCnt}`, color: '#7c3aed' },
      { label: 'LIVE総披露曲数（延べ）', value: `${sl.rowsCount}曲`, sub: p ? formatDeltaText(sl.rowsCount, p.slLiveSongCount, '曲') : `solo ${soloSongCnt}曲 / Comp・Guest ${compSongCnt + guestSongCnt}曲`, color: '#db2777' },
      { label: 'LIVEユニーク楽曲数', value: `${sl.uniqueCount}曲`, sub: p ? formatDeltaText(sl.uniqueCount, p.slLiveUniqCount, '曲') : `平均披露 ${sl.uniqueCount ? (sl.rowsCount / sl.uniqueCount).toFixed(2) : '0'}回`, color: '#8b5cf6' },
      { label: 'LIVE初披露楽曲', value: `${sl.debutCount}曲`, sub: `当年LIVEで初めて披露した楽曲`, color: '#d97706' },
      { label: '1公演あたり平均曲数', value: `${avgPerSess}曲`, sub: sl.collabRanked.length ? `LIVE共演歌唱 ${sl.collabRanked.length}名` : 'ソロ歌唱中心', color: '#0891b2' }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 13;
    const lvDonut = [
      { label: 'LIVE(solo)', value: soloSongCnt, color: '#7c3aed' },
      { label: 'LIVE(Comp)', value: compSongCnt, color: '#0891b2' },
      { label: 'LIVE(Guest)', value: guestSongCnt, color: '#059669' }
    ];

    if (viewMode === 'catalog') {
      drawLiveConcertsCatalogGrid(ctx, { x: padX, y: bodyTop, w: contentW, h: bodyH }, sl.sessions, pal, isDark);
      return;
    }

    if (viewMode === 'analytics') {
      const topH = Math.round(bodyH * 0.37);
      const botY = bodyTop + topH + 8;
      const botH = bodyH - topH - 8;
      const halfW = (contentW - colGap) / 2;

      drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: halfW, h: topH }, {
        title: '月別 LIVE公演数',
        badge: `計 ${sl.sessionCount}公演`,
        series: [
          { label: 'LIVE(solo)', color: '#7c3aed', values: sl.monthlySessByBucket['LIVE(solo)'] },
          { label: 'LIVE(Comp)', color: '#0891b2', values: sl.monthlySessByBucket['LIVE(Comp)'] },
          { label: 'LIVE(Guest)', color: '#059669', values: sl.monthlySessByBucket['LIVE(Guest)'] }
        ],
        endMonth: ds.endMonth,
        showAvg,
        unit: '公演',
        accentHex: '#7c3aed'
      }, pal, isDark);

      drawMonthlyBarChart(ctx, { x: padX + halfW + colGap, y: bodyTop, w: halfW, h: topH }, {
        title: '月別 LIVE披露曲数',
        badge: `計 ${sl.rowsCount}曲`,
        series: [
          { label: 'LIVE(solo)', color: '#7c3aed', values: sl.monthlySongsByBucket['LIVE(solo)'] },
          { label: 'LIVE(Comp)', color: '#0891b2', values: sl.monthlySongsByBucket['LIVE(Comp)'] },
          { label: 'LIVE(Guest)', color: '#059669', values: sl.monthlySongsByBucket['LIVE(Guest)'] }
        ],
        endMonth: ds.endMonth,
        showAvg,
        unit: '曲',
        accentHex: '#db2777'
      }, pal, isDark);

      const bW1 = Math.round(contentW * 0.38);
      const bW2 = Math.round(contentW * 0.32);
      const bW3 = contentW - bW1 - bW2 - colGap * 2;

      const topSongRows = sl.uniqueSongs.slice(0, 12).map(sg => ({
        label: sg.title,
        tag: sg.isDebut ? 'LIVE初' : '',
        sub: sg.composer ? `Music:${sg.composer}` : '',
        value: sg.count,
        valueText: `${sg.count}回`,
        color: '#7c3aed'
      }));
      drawRankedBarList(ctx, { x: padX, y: botY, w: bW1, h: botH }, '年間 LIVE最多披露曲 TOP12', '', topSongRows, { accentHex: '#7c3aed', compact: true, emptyText: 'この年のLIVE記録はありません' }, pal, isDark);

      const compRows = sl.composerRanked.slice(0, 12).map(c => ({
        label: c.name,
        value: c.count,
        valueText: `${c.count}曲`,
        color: '#0891b2'
      }));
      drawRankedBarList(ctx, { x: padX + bW1 + colGap, y: botY, w: bW2, h: botH }, 'LIVE披露曲 原曲アーティスト(Music)', '', compRows, { accentHex: '#0891b2', compact: true, emptyText: '原曲クレジット照合データなし' }, pal, isDark);

      const subTopH = Math.round(botH * 0.46);
      drawDonutBreakdown(ctx, { x: padX + bW1 + bW2 + colGap * 2, y: botY, w: bW3, h: subTopH }, 'LIVE区分別 曲数内訳', '', lvDonut, '延べ', `${sl.rowsCount}曲`, pal, isDark, '#7c3aed');

      const colOrDebut = sl.collabRanked.length > 0
        ? sl.collabRanked.slice(0, 6).map(c => ({ badge: '共演', color: '#0891b2', title: c.name, rightText: `${c.count}曲` }))
        : sl.debutSongs.slice(0, 6).map(sg => ({ date: sg.firstDate.slice(5), badge: '初', color: '#d97706', title: sg.title, rightText: `${sg.count}回` }));
      drawMultiColumnItemGrid(ctx, { x: padX + bW1 + bW2 + colGap * 2, y: botY + subTopH + 6, w: bW3, h: botH - subTopH - 6 }, sl.collabRanked.length > 0 ? 'LIVE共演ボーカル' : 'LIVE初披露ピックアップ', '', colOrDebut, { cols: 1, accentHex: '#0891b2' }, pal, isDark);
      return;
    }

    const topH = Math.round(bodyH * 0.35);
    const botY = bodyTop + topH + 8;
    const botH = bodyH - topH - 8;
    const tW1 = Math.round(contentW * 0.36);
    const tW2 = Math.round(contentW * 0.37);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 LIVE公演数',
      badge: `${sl.sessionCount}公演`,
      series: [
        { label: 'solo', color: '#7c3aed', values: sl.monthlySessByBucket['LIVE(solo)'] },
        { label: 'Comp', color: '#0891b2', values: sl.monthlySessByBucket['LIVE(Comp)'] },
        { label: 'Guest', color: '#059669', values: sl.monthlySessByBucket['LIVE(Guest)'] }
      ],
      endMonth: ds.endMonth,
      showAvg,
      unit: '公演',
      accentHex: '#7c3aed'
    }, pal, isDark);

    drawMonthlyBarChart(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, {
      title: '月別 LIVE披露曲数',
      badge: `${sl.rowsCount}曲`,
      series: [
        { label: 'solo', color: '#7c3aed', values: sl.monthlySongsByBucket['LIVE(solo)'] },
        { label: 'Comp', color: '#0891b2', values: sl.monthlySongsByBucket['LIVE(Comp)'] },
        { label: 'Guest', color: '#059669', values: sl.monthlySongsByBucket['LIVE(Guest)'] }
      ],
      endMonth: ds.endMonth,
      showAvg,
      unit: '曲',
      accentHex: '#db2777'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, 'LIVE区分別 曲数内訳', '', lvDonut, '延べ', `${sl.rowsCount}曲`, pal, isDark, '#7c3aed');

    const bLeftW = Math.round(contentW * 0.39);
    const bRightW = contentW - bLeftW - colGap;

    const topRows = sl.uniqueSongs.slice(0, 12).map(sg => ({
      label: sg.title,
      tag: sg.isDebut ? '初' : '',
      sub: sg.composer ? `Music:${sg.composer}` : '',
      value: sg.count,
      valueText: `${sg.count}回`,
      color: '#7c3aed'
    }));
    drawRankedBarList(ctx, { x: padX, y: botY, w: bLeftW, h: botH }, '年間 LIVE最多披露曲ランキング', `全${sl.uniqueCount}曲中`, topRows, { accentHex: '#7c3aed', compact: true, emptyText: 'この年のLIVE記録はありません' }, pal, isDark);

    const liveCols = sl.sessionCount > 8 ? 2 : 1;
    const liveSessItems = sl.sessions.map(ss => ({
      date: ss.dateOnly.slice(5),
      badge: ss.bucket,
      color: ss.bucket === 'LIVE(solo)' ? '#7c3aed' : (ss.bucket === 'LIVE(Guest)' ? '#059669' : '#0891b2'),
      title: ss.title,
      sub: ss.orderedSongs.length ? ss.orderedSongs.slice(0, 6).map(x => x.title).join(' / ') : '',
      rightText: `${ss.songCount}曲`
    }));
    drawMultiColumnItemGrid(ctx, { x: padX + bLeftW + colGap, y: botY, w: bRightW, h: botH }, 'LIVE公演別 セットリスト一覧', `全${sl.sessionCount}公演`, liveSessItems, { cols: liveCols, twoLine: sl.sessionCount <= 12, accentHex: '#7c3aed', emptyText: 'この年のLIVEセットリスト記録はありません' }, pal, isDark);
  }

  function renderEventAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const ev = ds.event;
    const p = ds.prev;

    const liveCnt = ev.items.filter(e => /live/i.test(e.type)).length;
    const relEvCnt = ev.items.filter(e => /リリイベ/.test(e.type)).length;
    const otherEvCnt = ev.count - liveCnt - relEvCnt;

    const kpis = [
      { label: '年間イベント出演総数', value: `${ev.count}回`, sub: p ? formatDeltaText(ev.count, p.eventCount, '回') : `月平均 ${(ev.count / ds.endMonth).toFixed(1)}回`, color: '#e11d48' },
      { label: 'LIVE公演（Live / Online）', value: `${liveCnt}公演`, sub: `LIVE披露曲 延べ ${ev.linkedSongTotal}曲`, color: '#db2777' },
      { label: 'リリースイベント', value: `${relEvCnt}回`, sub: `アルバム・シングル連動イベント`, color: '#c026d3' },
      { label: '特典会・ファンミ・他', value: `${otherEvCnt}回`, sub: `リアル ${ev.realCount}回 / オンライン ${ev.onlineCount}回`, color: '#7c3aed' },
      { label: 'イベント共演活動者', value: `${ev.collabRanked.length}名`, sub: ev.collabRanked[0] ? `最多共演: ${ev.collabRanked[0].name} (${ev.collabRanked[0].count}回)` : '単独公演中心', color: '#0891b2' }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 13;
    const evColors = ['#e11d48', '#7c3aed', '#c026d3', '#0891b2', '#d97706', '#059669'];
    const evDonut = ev.typeRanked.map((t, i) => ({
      label: t.name,
      value: t.count,
      color: (typeof getEventTypeColor === 'function' ? getEventTypeColor(t.name) : '') || evColors[i % evColors.length]
    }));

    if (viewMode === 'catalog') {
      const cols = ev.count > 12 ? 3 : 2;
      const cards = ev.items.map(e => ({
        date: `${e.dateDisp} · ${e.channel}`,
        badge: e.type,
        color: (typeof getEventTypeColor === 'function' ? getEventTypeColor(e.type) : '') || '#e11d48',
        title: e.title,
        sub: [
          e.partners.length ? `共演: ${e.partners.join(', ')}` : '',
          e.setlistCount ? `Setlist ${e.setlistCount}曲` : ''
        ].filter(Boolean).join(' · '),
        thumbSrc: e.thumbSrc,
        thumbPos: e.thumbPos
      }));
      drawThumbnailCatalogGrid(ctx, { x: padX, y: bodyTop, w: contentW, h: bodyH }, '年間 イベント・LIVE 全公演カタログ', `全 ${ev.count}件`, cards, cols, pal, isDark, '#e11d48', false);
      return;
    }

    if (viewMode === 'analytics') {
      const topH = Math.round(bodyH * 0.40);
      const botY = bodyTop + topH + 8;
      const botH = bodyH - topH - 8;
      const leftW = Math.round(contentW * 0.58);
      const rightW = contentW - leftW - colGap;

      drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: leftW, h: topH }, {
        title: '月別 イベント開催推移',
        badge: `計 ${ev.count}件`,
        series: [
          { label: 'Live', color: '#e11d48', values: ev.monthlyByCat['Live'] },
          { label: 'リリイベ', color: '#c026d3', values: ev.monthlyByCat['リリイベ'] },
          { label: '特典会・他', color: '#7c3aed', values: ev.monthlyByCat['特典会・他'] }
        ],
        endMonth: ds.endMonth,
        showAvg,
        unit: '件',
        accentHex: '#e11d48'
      }, pal, isDark);

      drawDonutBreakdown(ctx, { x: padX + leftW + colGap, y: bodyTop, w: rightW, h: topH }, 'イベント種別構成比', `リアル${ev.realCount} / オンライン${ev.onlineCount}`, evDonut, '年間計', `${ev.count}件`, pal, isDark, '#e11d48');

      const bHalf = (contentW - colGap) / 2;
      drawRankedBarList(ctx, { x: padX, y: botY, w: bHalf, h: botH }, 'イベント共演相手ランキング', `${ev.collabRanked.length}名`, ev.collabRanked.slice(0, 10).map(c => ({
        label: c.name, value: c.count, valueText: `${c.count}回`, color: '#e11d48'
      })), { accentHex: '#e11d48', compact: true, emptyText: '共演イベントなし（単独イベントのみ）' }, pal, isDark);

      const liveItems = ev.items.map(e => ({
        date: e.dateDisp.slice(0, 5),
        badge: e.type,
        color: (typeof getEventTypeColor === 'function' ? getEventTypeColor(e.type) : '') || '#e11d48',
        title: e.title,
        sub: e.setlistPreview.length ? `曲: ${e.setlistPreview.join(' / ')}` : (e.partners.length ? `共演: ${e.partners.join(', ')}` : e.channel),
        rightText: e.setlistCount ? `${e.setlistCount}曲` : e.channel,
        thumbSrc: e.thumbSrc,
        thumbPos: e.thumbPos
      }));
      drawMultiColumnItemGrid(ctx, { x: padX + bHalf + colGap, y: botY, w: bHalf, h: botH }, '公演別 セットリスト・開催一覧', `${ev.count}件`, liveItems, { cols: 1, withThumb: true, accentHex: '#e11d48' }, pal, isDark);
      return;
    }

    // hybrid
    const topH = Math.round(bodyH * 0.35);
    const botY = bodyTop + topH + 8;
    const botH = bodyH - topH - 8;
    const tW1 = Math.round(contentW * 0.42);
    const tW2 = Math.round(contentW * 0.28);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 イベント推移',
      badge: `${ev.count}件`,
      series: [
        { label: 'Live', color: '#e11d48', values: ev.monthlyByCat['Live'] },
        { label: 'リリイベ', color: '#c026d3', values: ev.monthlyByCat['リリイベ'] },
        { label: '特典会・他', color: '#7c3aed', values: ev.monthlyByCat['特典会・他'] }
      ],
      endMonth: ds.endMonth,
      showAvg,
      unit: '件',
      accentHex: '#e11d48'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '種別内訳', '', evDonut, '全公演', `${ev.count}件`, pal, isDark, '#e11d48');

    drawRankedBarList(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, '主な共演活動者 TOP', `${ev.collabRanked.length}名`, ev.collabRanked.slice(0, 5).map(c => ({
      label: c.name, value: c.count, valueText: `${c.count}回`, color: '#e11d48'
    })), { accentHex: '#e11d48', compact: true, emptyText: '単独公演・特典会のみ' }, pal, isDark);

    const cols = ev.count > 12 ? 3 : 2;
    const evListItems = ev.items.map(e => ({
      date: e.dateDisp,
      badge: e.type,
      color: (typeof getEventTypeColor === 'function' ? getEventTypeColor(e.type) : '') || '#e11d48',
      title: e.title,
      sub: [e.partners.length ? `共演:${e.partners.join(', ')}` : e.channel, e.setlistCount ? `セトリ${e.setlistCount}曲` : ''].filter(Boolean).join(' · '),
      rightText: e.setlistCount ? `${e.setlistCount}曲` : '',
      thumbSrc: e.thumbSrc,
      thumbPos: e.thumbPos
    }));
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, '年間 イベント・LIVE出演 全件タイムライン', `全 ${ev.count}件`, evListItems, { cols, withThumb: true, accentHex: '#e11d48' }, pal, isDark);
  }

  function renderFullVideoAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const fv = ds.full;
    const p = ds.prev;

    const soloCnt = fv.items.filter(v => /^solo$/i.test(v.type)).length;
    const colCnt = fv.items.filter(v => /collab/i.test(v.type)).length;
    const origCnt = fv.items.filter(v => /original/i.test(v.type)).length;
    const otherCnt = fv.count - soloCnt - colCnt - origCnt;
    const paceDays = fv.count > 0 ? (ds.calDays / fv.count).toFixed(1) : '-';

    const kpis = [
      { label: '年間 Full動画投稿数', value: `${fv.count}本`, sub: p ? formatDeltaText(fv.count, p.fullCount, '本') : `月平均 ${(fv.count / ds.endMonth).toFixed(1)}本`, color: '#7c3aed' },
      { label: '投稿ペース', value: fv.count > 0 ? `${paceDays}日に1本` : '-', sub: `月平均 ${(fv.count / ds.endMonth).toFixed(2)}本ペース`, color: '#6d28d9' },
      { label: 'Solo（歌ってみた）', value: `${soloCnt}本`, sub: `全体の ${fv.count ? Math.round((soloCnt / fv.count) * 100) : 0}%`, color: '#8b5cf6' },
      { label: 'Collab（コラボ歌唱）', value: `${colCnt}本`, sub: `共演ボーカル ${fv.collabRanked.length}名`, color: '#0891b2' },
      { label: 'Original・実写ほか', value: `${origCnt + otherCnt}本`, sub: `Original ${origCnt}本 / 他 ${otherCnt}本`, color: '#db2777' }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 12;
    const fvDonut = [
      { label: 'Solo', value: soloCnt, color: '#7c3aed' },
      { label: 'Collab', value: colCnt, color: '#0891b2' },
      { label: 'Original', value: origCnt, color: '#db2777' },
      { label: '実写・他', value: otherCnt, color: '#f59e0b' }
    ];

    if (viewMode === 'catalog') {
      const cols = fv.count > 36 ? 5 : 4;
      const cards = fv.items.map(v => ({
        date: v.dateDisp,
        badge: v.type,
        color: /collab/i.test(v.type) ? '#0891b2' : (/original/i.test(v.type) ? '#db2777' : '#7c3aed'),
        title: v.title,
        sub: [v.composer ? `Music:${v.composer}` : '', v.partners.length ? `共演:${v.partners.join(', ')}` : ''].filter(Boolean).join(' · '),
        thumbSrc: v.thumbSrc,
        thumbPos: v.thumbPos
      }));
      drawThumbnailCatalogGrid(ctx, { x: padX, y: bodyTop, w: contentW, h: bodyH }, '年間 Full動画 全曲サムネイルカタログ', `全 ${fv.count}本`, cards, cols, pal, isDark, '#7c3aed', false);
      return;
    }

    if (viewMode === 'analytics') {
      const topH = Math.round(bodyH * 0.37);
      const botY = bodyTop + topH + 8;
      const botH = bodyH - topH - 8;
      const leftW = Math.round(contentW * 0.58);
      const rightW = contentW - leftW - colGap;

      drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: leftW, h: topH }, {
        title: '月別 Full動画 投稿推移（種別積上）',
        badge: `計 ${fv.count}本`,
        series: [
          { label: 'Solo', color: '#7c3aed', values: fv.monthlyByType['Solo'] },
          { label: 'Collab', color: '#0891b2', values: fv.monthlyByType['Collab'] },
          { label: 'Original', color: '#db2777', values: fv.monthlyByType['Original'] },
          { label: '他', color: '#f59e0b', values: fv.monthlyByType['その他'] }
        ],
        endMonth: ds.endMonth,
        showAvg,
        unit: '本',
        accentHex: '#7c3aed'
      }, pal, isDark);

      drawDonutBreakdown(ctx, { x: padX + leftW + colGap, y: bodyTop, w: rightW, h: topH }, 'Full動画 種別構成比', '', fvDonut, '年間計', `${fv.count}本`, pal, isDark, '#7c3aed');

      const c4W = (contentW - colGap * 3) / 4;
      drawRankedBarList(ctx, { x: padX, y: botY, w: c4W, h: botH }, '共演ボーカル TOP', `${fv.collabRanked.length}名`, fv.collabRanked.slice(0, 9).map(c => ({
        label: c.name, value: c.count, valueText: `${c.count}本`, color: '#0891b2'
      })), { accentHex: '#0891b2', compact: true }, pal, isDark);

      drawRankedBarList(ctx, { x: padX + (c4W + colGap), y: botY, w: c4W, h: botH }, 'Music（作曲・原曲）TOP', `${fv.composerRanked.length}名`, fv.composerRanked.slice(0, 9).map(c => ({
        label: c.name, value: c.count, valueText: `${c.count}本`, color: '#7c3aed'
      })), { accentHex: '#7c3aed', compact: true }, pal, isDark);

      drawRankedBarList(ctx, { x: padX + (c4W + colGap) * 2, y: botY, w: c4W, h: botH }, 'Illustration TOP', `${fv.illustRanked.length}名`, fv.illustRanked.slice(0, 9).map(c => ({
        label: c.name, value: c.count, valueText: `${c.count}本`, color: '#db2777'
      })), { accentHex: '#db2777', compact: true }, pal, isDark);

      drawRankedBarList(ctx, { x: padX + (c4W + colGap) * 3, y: botY, w: c4W, h: botH }, 'Movie / MIX TOP', `${fv.movieMixRanked.length}名`, fv.movieMixRanked.slice(0, 9).map(c => ({
        label: c.name, value: c.count, valueText: `${c.count}本`, color: '#059669'
      })), { accentHex: '#059669', compact: true }, pal, isDark);
      return;
    }

    // hybrid
    const topH = Math.round(bodyH * 0.34);
    const botY = bodyTop + topH + 8;
    const botH = bodyH - topH - 8;
    const tW1 = Math.round(contentW * 0.42);
    const tW2 = Math.round(contentW * 0.25);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 Full動画投稿数',
      badge: `${fv.count}本`,
      series: [
        { label: 'Solo', color: '#7c3aed', values: fv.monthlyByType['Solo'] },
        { label: 'Collab', color: '#0891b2', values: fv.monthlyByType['Collab'] },
        { label: 'Original・他', color: '#db2777', values: fv.monthlyByType['Original'].map((v, i) => v + fv.monthlyByType['その他'][i]) }
      ],
      endMonth: ds.endMonth,
      showAvg,
      unit: '本',
      accentHex: '#7c3aed'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '種別比率', '', fvDonut, '全投稿', `${fv.count}本`, pal, isDark, '#7c3aed');

    const credMix = [
      ...fv.collabRanked.slice(0, 3).map(c => ({ label: c.name, tag: '共演', value: c.count, valueText: `${c.count}本`, color: '#0891b2' })),
      ...fv.composerRanked.slice(0, 3).map(c => ({ label: c.name, tag: 'Music', value: c.count, valueText: `${c.count}本`, color: '#7c3aed' }))
    ];
    drawRankedBarList(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, '主な共演 ＆ Music', '', credMix, { accentHex: '#7c3aed', compact: true }, pal, isDark);

    const cols = fv.count > 36 ? 4 : 3;
    const fullItems = fv.items.map(v => ({
      date: v.dateDisp,
      dotColor: /collab/i.test(v.type) ? '#0891b2' : (/original/i.test(v.type) ? '#db2777' : '#7c3aed'),
      title: v.title,
      rightText: v.partners.length ? `w/${v.partners[0]}${v.partners.length > 1 ? '+' : ''}` : v.composer
    }));
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, '年間 Full動画 全投稿リスト', `全 ${fv.count}本`, fullItems, {
      cols,
      rightNote: '●紫＝Solo ／ ●青＝Collab ／ ●桃＝Original・他',
      accentHex: '#7c3aed'
    }, pal, isDark);
  }

  function renderShortVideoAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const sv = ds.short;
    const p = ds.prev;
    const paceDays = sv.count > 0 ? (ds.calDays / sv.count).toFixed(1) : '-';

    const kpis = [
      { label: '年間 Short動画投稿数', value: `${sv.count}本`, sub: p ? formatDeltaText(sv.count, p.shortCount, '本') : `月平均 ${(sv.count / ds.endMonth).toFixed(1)}本`, color: '#2563eb' },
      { label: '投稿ペース', value: sv.count > 0 ? `${paceDays}日に1本` : '-', sub: `月平均 ${(sv.count / ds.endMonth).toFixed(2)}本ペース`, color: '#0284c7' },
      { label: 'Shortのみ（単独歌唱）', value: `${sv.onlyCount}本`, sub: `全体の ${sv.count ? Math.round((sv.onlyCount / sv.count) * 100) : 0}%`, color: '#3b82f6' },
      { label: 'Full関連（MV連動Short）', value: `${sv.fullRelCount}本`, sub: `全体の ${sv.count ? Math.round((sv.fullRelCount / sv.count) * 100) : 0}%`, color: '#8b5cf6' },
      { label: '原曲アーティスト(Music)数', value: `${sv.composerRanked.length}組`, sub: sv.composerRanked[0] ? `最多: ${sv.composerRanked[0].name} (${sv.composerRanked[0].count}本)` : '-', color: '#db2777' }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 12;
    const svDonut = [
      { label: 'Shortのみ', value: sv.onlyCount, color: '#2563eb' },
      { label: 'Full関連', value: sv.fullRelCount, color: '#8b5cf6' }
    ];

    if (viewMode === 'catalog') {
      if (sv.count > 0 && sv.count <= 36) {
        const cols = sv.count > 24 ? 4 : 3;
        const cards = sv.items.map(v => ({
          date: v.dateDisp,
          badge: v.isFullRel ? 'Full関連' : 'Shortのみ',
          color: v.isFullRel ? '#8b5cf6' : '#2563eb',
          title: v.title,
          sub: [v.composer ? `Music:${v.composer}` : '', v.partners.length ? `共演:${v.partners.join(', ')}` : ''].filter(Boolean).join(' · '),
          thumbSrc: v.thumbSrc,
          thumbPos: v.thumbPos
        }));
        drawThumbnailCatalogGrid(ctx, { x: padX, y: bodyTop, w: contentW, h: bodyH }, '年間 Short動画 カタログ', `全 ${sv.count}本`, cards, cols, pal, isDark, '#2563eb', false);
      } else {
        const cols = sv.count > 56 ? 5 : 4;
        const items = sv.items.map(v => ({
          date: v.dateDisp,
          dotColor: v.isFullRel ? '#8b5cf6' : '#2563eb',
          title: v.title,
          rightText: v.composer
        }));
        drawMultiColumnItemGrid(ctx, { x: padX, y: bodyTop, w: contentW, h: bodyH }, '年間 Short動画 全曲カタログ', `全 ${sv.count}本`, items, {
          cols,
          rightNote: '●青＝Shortのみ ／ ●紫＝Full関連',
          accentHex: '#2563eb',
          emptyText: 'この年のShort動画投稿はありません'
        }, pal, isDark);
      }
      return;
    }

    if (viewMode === 'analytics') {
      const topH = Math.round(bodyH * 0.38);
      const botY = bodyTop + topH + 8;
      const botH = bodyH - topH - 8;
      const leftW = Math.round(contentW * 0.58);
      const rightW = contentW - leftW - colGap;

      drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: leftW, h: topH }, {
        title: '月別 Short動画 投稿推移',
        badge: `計 ${sv.count}本`,
        series: [
          { label: 'Shortのみ', color: '#2563eb', values: sv.monthlyByCat['Shortのみ'] },
          { label: 'Full関連', color: '#8b5cf6', values: sv.monthlyByCat['Full関連'] }
        ],
        endMonth: ds.endMonth,
        showAvg,
        unit: '本',
        accentHex: '#2563eb'
      }, pal, isDark);

      drawDonutBreakdown(ctx, { x: padX + leftW + colGap, y: bodyTop, w: rightW, h: topH }, 'Short 分類構成比', '', svDonut, '年間計', `${sv.count}本`, pal, isDark, '#2563eb');

      const bHalf = (contentW - colGap) / 2;
      drawRankedBarList(ctx, { x: padX, y: botY, w: bHalf, h: botH }, 'Short 原曲アーティスト(Music) TOP', `${sv.composerRanked.length}組`, sv.composerRanked.slice(0, 11).map(c => ({
        label: c.name, value: c.count, valueText: `${c.count}本`, color: '#2563eb'
      })), { accentHex: '#2563eb', compact: true }, pal, isDark);

      const onlyPick = sv.items.filter(v => !v.isFullRel).slice(0, 14).map(v => ({
        date: v.dateDisp,
        badge: 'Shortのみ',
        color: '#2563eb',
        title: v.title,
        rightText: v.composer
      }));
      drawMultiColumnItemGrid(ctx, { x: padX + bHalf + colGap, y: botY, w: bHalf, h: botH }, '単独Short（Shortのみ）ピックアップ', `${sv.onlyCount}本`, onlyPick, { cols: 1, accentHex: '#2563eb' }, pal, isDark);
      return;
    }

    // hybrid (最大70本まで下段5列に全件収容！)
    const topH = Math.round(bodyH * 0.33);
    const botY = bodyTop + topH + 8;
    const botH = bodyH - topH - 8;
    const tW1 = Math.round(contentW * 0.42);
    const tW2 = Math.round(contentW * 0.25);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 Short投稿数',
      badge: `${sv.count}本`,
      series: [
        { label: 'Shortのみ', color: '#2563eb', values: sv.monthlyByCat['Shortのみ'] },
        { label: 'Full関連', color: '#8b5cf6', values: sv.monthlyByCat['Full関連'] }
      ],
      endMonth: ds.endMonth,
      showAvg,
      unit: '本',
      accentHex: '#2563eb'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '分類内訳', '', svDonut, '全投稿', `${sv.count}本`, pal, isDark, '#2563eb');

    drawRankedBarList(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, 'Short Music TOP', '', sv.composerRanked.slice(0, 5).map(c => ({
      label: c.name, value: c.count, valueText: `${c.count}本`, color: '#2563eb'
    })), { accentHex: '#2563eb', compact: true }, pal, isDark);

    const cols = sv.count > 52 ? 5 : (sv.count > 36 ? 4 : 3);
    const shortItems = sv.items.map(v => ({
      date: v.dateDisp,
      dotColor: v.isFullRel ? '#8b5cf6' : '#2563eb',
      title: v.title,
      rightText: cols >= 5 ? '' : v.composer
    }));
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, '年間 Short動画 全投稿リスト', `全 ${sv.count}本`, shortItems, {
      cols,
      rightNote: '●青＝Shortのみ ／ ●紫＝Full関連',
      accentHex: '#2563eb',
      emptyText: 'この年のShort動画投稿はありません'
    }, pal, isDark);
  }

  function renderOtherAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const ot = ds.other;
    const totalOther = ot.releaseCount + ot.youtubeCount + ot.recordCount;

    const kpis = [
      { label: 'Release（アルバム・シングル）', value: `${ot.releaseCount}作`, sub: ot.relTotalAllTracks !== ot.relTotalSungTracks ? `歌唱 ${ot.relTotalSungTracks}曲 (全${ot.relTotalAllTracks}曲)` : `収録計 ${ot.relTotalSungTracks}曲`, color: '#c026d3' },
      { label: '収録曲 配信形態内訳', value: `${ot.relTotalSungTracks}曲`, sub: `デジタル ${ot.relDigitalTracks}曲 / CD限定 ${ot.relCdOnlyTracks}曲`, color: '#0d9488' },
      { label: 'Youtube（サブ・グループ・外部）', value: `${ot.youtubeCount}本`, sub: ot.ytChRanked.slice(0, 2).map(c => `${c.name}:${c.count}`).join(' / ') || '該当なし', color: '#475569' },
      { label: 'Record・記念・備考', value: `${ot.recordCount}件`, sub: ot.records[0] ? truncText(ctx, ot.records[0].title, 120) : '節目・グッズ・開設記録', color: '#d97706' },
      { label: 'その他カテゴリ総計', value: `${totalOther}件`, sub: `Release + Youtube + Record`, color: '#7c3aed' }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 13;
    const otherDonut = [
      ...ot.relTypeRanked.map(r => ({ label: `Rel:${r.name}`, value: r.count, color: '#c026d3' })),
      ...ot.ytChRanked.map((c, i) => ({ label: `YT:${c.name}`, value: c.count, color: ['#475569', '#0891b2', '#7c3aed', '#db2777'][i % 4] })),
      ...(ot.recordCount > 0 ? [{ label: '備考・記念', value: ot.recordCount, color: '#d97706' }] : [])
    ];

    if (viewMode === 'catalog') {
      const leftW = Math.round(contentW * 0.44);
      const rightW = contentW - leftW - colGap;

      const relCards = ot.releases.map(r => ({
        date: r.dateDisp,
        badge: r.type,
        color: '#c026d3',
        title: r.title,
        sub: [
          r.allTrackCount >= 2 ? (r.sungTrackCount !== r.allTrackCount ? `${r.sungTrackCount}曲(全${r.allTrackCount}曲)` : `全${r.sungTrackCount}曲`) : (r.composer ? `Music:${r.composer}` : ''),
          r.illustrator ? `Illust:${r.illustrator}` : '',
          r.partners.length ? `参加:${r.partners.join(', ')}` : ''
        ].filter(Boolean).join(' · '),
        thumbSrc: r.thumbSrc,
        thumbPos: r.thumbPos
      }));
      drawThumbnailCatalogGrid(ctx, { x: padX, y: bodyTop, w: leftW, h: bodyH }, '年間 Release カタログ', `${ot.releaseCount}作`, relCards, ot.releaseCount > 6 ? 2 : 1, pal, isDark, '#c026d3', true);

      const recH = ot.recordCount > 0 ? Math.min(115, Math.max(58, 22 + ot.recordCount * 17)) : 0;
      if (recH > 0) {
        const recItems = ot.records.map(r => ({
          date: r.dateDisp,
          badge: r.isNotice ? 'メンテ' : '記念',
          color: '#d97706',
          title: r.title,
          rightText: r.note
        }));
        drawMultiColumnItemGrid(ctx, { x: padX + leftW + colGap, y: bodyTop, w: rightW, h: recH }, '年間 Record・備考トピック', `${ot.recordCount}件`, recItems, { cols: ot.recordCount >= 4 ? 2 : 1, accentHex: '#d97706' }, pal, isDark);
      }

      const ytY = bodyTop + (recH > 0 ? recH + 8 : 0);
      const ytH = bodyH - (recH > 0 ? recH + 8 : 0);
      const ytCols = ot.youtubeCount > 24 ? 2 : 1;
      const ytItems = ot.youtubes.map(v => ({
        date: v.dateDisp,
        badge: v.channel,
        color: '#475569',
        title: v.title,
        rightText: v.kind !== '動画' ? v.kind : ''
      }));
      drawMultiColumnItemGrid(ctx, { x: padX + leftW + colGap, y: ytY, w: rightW, h: ytH }, '年間 Youtube（サブ・グループ・外部出演）一覧', `${ot.youtubeCount}本`, ytItems, { cols: ytCols, withThumb: ot.youtubeCount > 0 && ot.youtubeCount <= 8, accentHex: '#475569', emptyText: 'この年のYoutubeサブ・外部動画記録はありません' }, pal, isDark);
      return;
    }

    if (viewMode === 'analytics') {
      const topH = Math.round(bodyH * 0.38);
      const botY = bodyTop + topH + 8;
      const botH = bodyH - topH - 8;
      const leftW = Math.round(contentW * 0.56);
      const rightW = contentW - leftW - colGap;

      drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: leftW, h: topH }, {
        title: '月別 その他活動推移（Release / Youtube / 備考）',
        badge: `計 ${totalOther}件`,
        series: [
          { label: 'Release', color: '#c026d3', values: ot.relMonthly },
          { label: 'Youtube', color: '#475569', values: ot.ytMonthly },
          { label: '備考・記念', color: '#d97706', values: ot.recMonthly }
        ],
        endMonth: ds.endMonth,
        showAvg,
        unit: '件',
        accentHex: '#c026d3'
      }, pal, isDark);

      drawDonutBreakdown(ctx, { x: padX + leftW + colGap, y: bodyTop, w: rightW, h: topH }, 'その他カテゴリ構成比', '', otherDonut, '年間計', `${totalOther}件`, pal, isDark, '#c026d3');

      const c3W = (contentW - colGap * 2) / 3;
      const relRows = ot.releases.map(r => ({
        label: r.title,
        tag: r.type,
        value: Math.max(1, r.sungTrackCount),
        valueText: `${r.dateDisp} · ${r.sungTrackCount}曲`,
        color: '#c026d3'
      }));
      drawRankedBarList(ctx, { x: padX, y: botY, w: c3W, h: botH }, 'Release 作品別収録曲数', `${ot.releaseCount}作`, relRows, { accentHex: '#c026d3', compact: true }, pal, isDark);

      const ytRows = [
        ...ot.ytChRanked.map(c => ({ label: `${c.name}（チャンネル計）`, tag: 'CH', value: c.count, valueText: `${c.count}本`, color: '#475569' })),
        ...ot.ytKindRanked.map(k => ({ label: `${k.name}（区分計）`, tag: '区分', value: k.count, valueText: `${k.count}本`, color: '#0891b2' }))
      ];
      drawRankedBarList(ctx, { x: padX + c3W + colGap, y: botY, w: c3W, h: botH }, 'Youtube チャンネル・区分集計', `${ot.youtubeCount}本`, ytRows, { accentHex: '#475569', compact: true }, pal, isDark);

      const recItems = ot.records.map(r => ({
        date: r.dateDisp,
        badge: r.isNotice ? 'メンテ' : 'Record',
        color: '#d97706',
        title: r.title,
        rightText: r.note
      }));
      drawMultiColumnItemGrid(ctx, { x: padX + (c3W + colGap) * 2, y: botY, w: c3W, h: botH }, '年間 Record・備考タイムライン', `${ot.recordCount}件`, recItems, { cols: 1, accentHex: '#d97706' }, pal, isDark);
      return;
    }

    // hybrid
    const topH = Math.round(bodyH * 0.34);
    const botY = bodyTop + topH + 8;
    const botH = bodyH - topH - 8;
    const tW1 = Math.round(contentW * 0.42);
    const tW2 = Math.round(contentW * 0.27);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 Release・Youtube・備考推移',
      badge: `計 ${totalOther}件`,
      series: [
        { label: 'Release', color: '#c026d3', values: ot.relMonthly },
        { label: 'Youtube', color: '#475569', values: ot.ytMonthly },
        { label: '備考', color: '#d97706', values: ot.recMonthly }
      ],
      endMonth: ds.endMonth,
      showAvg,
      unit: '件',
      accentHex: '#c026d3'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '内訳比率', '', otherDonut, '合計', `${totalOther}件`, pal, isDark, '#c026d3');

    const recTopItems = ot.records.map(r => ({
      date: r.dateDisp,
      badge: '記念',
      color: '#d97706',
      title: r.title,
      rightText: r.note
    }));
    drawMultiColumnItemGrid(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, 'Record・記念・備考', `${ot.recordCount}件`, recTopItems, { cols: 1, accentHex: '#d97706', emptyText: 'この年のRecord・備考はありません' }, pal, isDark);

    const bLeftW = Math.round(contentW * 0.47);
    const bRightW = contentW - bLeftW - colGap;

    const relItems = ot.releases.map(r => ({
      date: r.dateDisp,
      badge: r.type,
      color: '#c026d3',
      title: r.title,
      sub: r.tracksPreview.length > 1 ? `収録: ${r.tracksPreview.join(' / ')}` : [r.composer ? `Music:${r.composer}` : '', r.illustrator ? `Illust:${r.illustrator}` : ''].filter(Boolean).join(' · '),
      rightText: r.sungTrackCount !== r.allTrackCount ? `${r.sungTrackCount}曲(全${r.allTrackCount})` : `${r.sungTrackCount}曲`,
      thumbSrc: r.thumbSrc,
      thumbPos: r.thumbPos
    }));
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: bLeftW, h: botH }, '年間 Release 一覧', `${ot.releaseCount}作`, relItems, {
      cols: ot.releaseCount > 6 ? 2 : 1,
      withThumb: true,
      squareThumb: true,
      accentHex: '#c026d3',
      emptyText: 'この年のReleaseはありません'
    }, pal, isDark);

    const ytItems = ot.youtubes.map(v => ({
      date: v.dateDisp,
      badge: v.channel,
      color: '#475569',
      title: v.title,
      sub: v.partners.length ? `共演:${v.partners.join(', ')}` : '',
      rightText: v.kind !== '動画' ? v.kind : '',
      thumbSrc: v.thumbSrc,
      thumbPos: v.thumbPos
    }));
    drawMultiColumnItemGrid(ctx, { x: padX + bLeftW + colGap, y: botY, w: bRightW, h: botH }, '年間 Youtube（サブ・グループ・外部出演）一覧', `${ot.youtubeCount}本`, ytItems, {
      cols: ot.youtubeCount > 14 ? 2 : 1,
      withThumb: ot.youtubeCount > 0 && ot.youtubeCount <= 7,
      accentHex: '#475569',
      emptyText: 'この年のYoutube動画記録はありません'
    }, pal, isDark);
  }

  // 指定シート1枚分のオフスクリーン（またはターゲット）Canvasを描画
  function buildSheetCanvas(sheetKey, ds, opts) {
    const def = SHEET_DEFS.find(d => d.key === sheetKey) || SHEET_DEFS[1];
    const ratio = opts.ratio === 'a4' ? 'a4' : '16_9';
    const isDark = !!opts.isDark;
    const showAvg = opts.showAvg !== false;
    const viewMode = opts.viewMode || 'hybrid';
    const scale = Number(opts.scale) || 2.5;
    const pal = getPalette(isDark);

    const widthPt = ratio === 'a4' ? A4_W_PT : WIDE_W_PT;
    const heightPt = ratio === 'a4' ? A4_H_PT : WIDE_H_PT;

    // 1P目（総合）を一括出力に含める場合は、元の #wrappedCanvas（6指標＋6棒グラフ）を一切崩さずキャプチャする
    if (sheetKey === 'overview') {
      const origCv = domEl('wrappedCanvas');
      if (origCv && origCv.width > 10 && origCv.height > 10) {
        const outCv = opts.targetCanvas || document.createElement('canvas');
        if (ratio === '16_9' && Math.abs((origCv.width / origCv.height) - (16 / 9)) < 0.08) {
          outCv.width = origCv.width;
          outCv.height = origCv.height;
          outCv.getContext('2d').drawImage(origCv, 0, 0);
          return { canvas: outCv, widthPt: WIDE_W_PT, heightPt: WIDE_H_PT };
        }
        outCv.width = Math.round(widthPt * scale);
        outCv.height = Math.round(heightPt * scale);
        const oCtx = outCv.getContext('2d');
        oCtx.fillStyle = pal.pageBg;
        oCtx.fillRect(0, 0, outCv.width, outCv.height);
        const fitSc = Math.min(outCv.width / origCv.width, outCv.height / origCv.height);
        const dw = origCv.width * fitSc;
        const dh = origCv.height * fitSc;
        oCtx.imageSmoothingEnabled = true;
        oCtx.imageSmoothingQuality = 'high';
        oCtx.drawImage(origCv, (outCv.width - dw) / 2, (outCv.height - dh) / 2, dw, dh);
        return { canvas: outCv, widthPt, heightPt };
      }
    }

    const headerHPt = 30.0;
    const padX = 16.0;
    const padTop = 4.5;
    const padBot = 10.5;
    const kpiY = headerHPt + padTop;
    const kpiH = 41.0;
    const bodyTop = kpiY + kpiH + 7.5;
    const bodyH = heightPt - bodyTop - padBot;
    const contentW = widthPt - padX * 2;

    const targetCanvas = opts.targetCanvas || document.createElement('canvas');
    targetCanvas.width = Math.round(widthPt * scale);
    targetCanvas.height = Math.round(heightPt * scale);

    const ctx = targetCanvas.getContext('2d');
    ctx.save();
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, widthPt, heightPt);

    drawSimpleReportHeader(ctx, widthPt, headerHPt, ds.year, ds.endMonth, def.bracketTitle, pal, isDark);

    const frame = { widthPt, heightPt, headerHPt, padX, contentW, kpiY, kpiH, bodyTop, bodyH };
    if (sheetKey === 'streaming') renderStreamingAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark);
    else if (sheetKey === 'singing_stream') renderSingingStreamAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark);
    else if (sheetKey === 'singing_live') renderSingingLiveAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark);
    else if (sheetKey === 'event') renderEventAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark);
    else if (sheetKey === 'full') renderFullVideoAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark);
    else if (sheetKey === 'short') renderShortVideoAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark);
    else renderOtherAnnualSheet(ctx, frame, ds, viewMode, showAvg, pal, isDark);

    drawSubtleFooterDate(ctx, widthPt, heightPt, isDark);

    ctx.restore();
    return { canvas: targetCanvas, widthPt, heightPt };
  }

  function collectDatasetThumbUrls(ds, sheetKeys) {
    const urls = new Set();
    const want = new Set(sheetKeys);
    if (want.has('streaming')) {
      ds.streaming.longest.slice(0, 14).forEach(s => { if (s.thumbSrc) urls.add(s.thumbSrc); });
      ds.streaming.shortest.slice(0, 5).forEach(s => { if (s.thumbSrc) urls.add(s.thumbSrc); });
      ds.streaming.monthlyReps.forEach(s => { if (s.thumbSrc) urls.add(s.thumbSrc); });
    }
    if (want.has('event')) {
      ds.event.items.forEach(e => { if (e.thumbSrc) urls.add(e.thumbSrc); });
    }
    if (want.has('full')) {
      ds.full.items.forEach(v => { if (v.thumbSrc) urls.add(v.thumbSrc); });
    }
    if (want.has('short')) {
      ds.short.items.slice(0, 40).forEach(v => { if (v.thumbSrc) urls.add(v.thumbSrc); });
    }
    if (want.has('other')) {
      ds.other.releases.forEach(r => { if (r.thumbSrc) urls.add(r.thumbSrc); });
      ds.other.youtubes.slice(0, 12).forEach(v => { if (v.thumbSrc) urls.add(v.thumbSrc); });
    }
    return Array.from(urls).filter(u => u && !_imgCache.has(u));
  }

  // -------------------------------------------------------------------------
  // 6) UI 同期 ＆ 専用キャンバス(#wrappedCategoryCanvas)切り替え制御
  //    - 元の #wrappedCanvas は 1P目（総合）およびカレンダーの「年間推移」用に一切上書きせず保護
  // -------------------------------------------------------------------------
  function getActiveWrappedYearAndMonth() {
    const ySel = domEl('wrappedYearSelect');
    const mSel = domEl('wrappedEndMonthSelect');
    const y = Number(ySel?.value) || (typeof wrappedYear !== 'undefined' ? Number(wrappedYear) : 2026);
    const em = Math.max(1, Math.min(12, Number(mSel?.value) || 12));
    return { year: y, endMonth: em };
  }

  function isCurrentThemeDark() {
    if (typeof wrappedTheme !== 'undefined') return wrappedTheme === 'dark';
    const dBtn = domEl('wrThemeBtn-dark');
    if (dBtn && (dBtn.classList.contains('seg-btn-on') || dBtn.classList.contains('seg-sm-on'))) return true;
    return state.theme === 'dark';
  }

  function isCurrentShowAvg() {
    if (typeof wrappedShowAvg !== 'undefined') return !!wrappedShowAvg;
    const btn = domEl('wrAvgToggleBtn');
    return btn ? /ON/i.test(btn.textContent || '') : true;
  }

  function isSummaryTopPageActive() {
    const sumBtn = domEl('wrPageBtn-summary');
    if (sumBtn) return sumBtn.classList.contains('seg-btn-on');
    return state.topPage === 'summary';
  }

  function shouldUseCategoryCanvas() {
    return isSummaryTopPageActive() && state.activeSheet !== 'overview';
  }

  function sheetHasRecordsInDataset(sheetKey, ds) {
    if (sheetKey === 'overview') return true;
    if (sheetKey === 'streaming') return ds.streaming.count > 0;
    if (sheetKey === 'singing_stream') return ds.singingStream.rowsCount > 0;
    if (sheetKey === 'singing_live') return ds.singingLive.rowsCount > 0;
    if (sheetKey === 'event') return ds.event.count > 0;
    if (sheetKey === 'full') return ds.full.count > 0;
    if (sheetKey === 'short') return ds.short.count > 0;
    if (sheetKey === 'other') return (ds.other.releaseCount + ds.other.youtubeCount + ds.other.recordCount) > 0;
    return true;
  }

  function syncAnnualToolbarUI(dsOpt = null) {
    const onSummary = isSummaryTopPageActive();
    const useCatCv = shouldUseCategoryCanvas();

    const setHid = (id, flag) => {
      const n = domEl(id);
      if (n) n.classList.toggle('hidden', !!flag);
    };

    setHid('wrSumSheetTabsWrap', !onSummary);
    setHid('wrSumModeWrap', !useCatCv);
    setHid('wrSumRatioWrap', !useCatCv);
    setHid('wrLegacyLayoutWrap', useCatCv);
    setHid('wrSummaryActionBtns', !onSummary);
    setHid('wrWorkloadActionBtns', onSummary);

    // 1P目（総合）や作業量ページでは元の #wrappedCanvas を表示し、カテゴリシート選択時のみ #wrappedCategoryCanvas を表示
    setHid('wrappedCanvas', useCatCv);
    setHid('wrappedCategoryCanvas', !useCatCv);

    SHEET_DEFS.forEach(def => {
      const b = domEl(`wrSheetBtn-${def.key}`);
      if (b) b.className = state.activeSheet === def.key ? 'seg-sm-on' : 'seg-sm-off';
    });

    ['hybrid', 'analytics', 'catalog'].forEach(m => {
      const b = domEl(`wrSumModeBtn-${m}`);
      if (b) b.className = state.viewMode === m ? 'seg-sm-on' : 'seg-sm-off';
    });

    ['16_9', 'a4'].forEach(r => {
      const b = domEl(`wrRatioBtn-${r}`);
      if (b) b.className = state.ratio === r ? 'seg-sm-on' : 'seg-sm-off';
    });

    const ratioLbl = state.ratio === 'a4' ? 'A4横' : '16:9';
    const batchCnt = state.batchSheets.size;
    if (domEl('wrBatchTargetBtnText')) domEl('wrBatchTargetBtnText').textContent = `一括対象: ${batchCnt}枚`;
    if (domEl('wrBatchZipBtnText')) domEl('wrBatchZipBtnText').textContent = `PNG(ZIP·${batchCnt})`;
    if (domEl('wrSinglePdfBtnText')) domEl('wrSinglePdfBtnText').textContent = useCatCv ? `PDF(${ratioLbl})` : 'PDF(1枚)';
    if (domEl('wrBatchPdfBtnText')) domEl('wrBatchPdfBtnText').textContent = `一括PDF (${batchCnt}p·${ratioLbl})`;

    const menuEl = domEl('wrBatchTargetMenu');
    if (menuEl) {
      menuEl.classList.toggle('hidden', !state.batchMenuOpen);
      if (state.batchMenuOpen) {
        const { year, endMonth } = getActiveWrappedYearAndMonth();
        const ds = dsOpt || buildFullAnnualDataset(year, endMonth);
        const listWrap = domEl('wrBatchTargetCheckList');
        if (listWrap) {
          const countForSheet = (k) => {
            if (k === 'overview') return '6指標';
            if (k === 'streaming') return `${ds.streaming.count}枠`;
            if (k === 'singing_stream') return `${ds.singingStream.rowsCount}曲`;
            if (k === 'singing_live') return `${ds.singingLive.rowsCount}曲`;
            if (k === 'event') return `${ds.event.count}件`;
            if (k === 'full') return `${ds.full.count}本`;
            if (k === 'short') return `${ds.short.count}本`;
            return `${ds.other.releaseCount + ds.other.youtubeCount + ds.other.recordCount}件`;
          };
          listWrap.innerHTML = SHEET_DEFS.map(def => {
            const checked = state.batchSheets.has(def.key);
            return `<label class="flex items-center justify-between gap-2 px-1.5 py-1 rounded hover:bg-purple-50/70 cursor-pointer select-none">
              <span class="flex items-center gap-2 font-bold">
                <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleWrappedBatchSheet('${def.key}', this.checked)" class="rounded border-purple-300 text-purple-600 w-3.5 h-3.5 cursor-pointer" />
                <span>${def.index}. ${def.tabLabel}</span>
              </span>
              <span class="font-mono text-[10px] text-slate-400">${countForSheet(def.key)}</span>
            </label>`;
          }).join('');
        }
      }
    }
  }

  function renderActiveCategorySheetIfNeeded() {
    syncAnnualToolbarUI();
    if (domEl('wrappedModal')?.classList.contains('hidden')) return false;
    if (!shouldUseCategoryCanvas()) return false;

    const catCv = domEl('wrappedCategoryCanvas');
    if (!catCv) return false;
    const { year, endMonth } = getActiveWrappedYearAndMonth();
    const ds = buildFullAnnualDataset(year, endMonth);
    syncAnnualToolbarUI(ds);

    const myGen = ++_renderGen;
    buildSheetCanvas(state.activeSheet, ds, {
      ratio: state.ratio,
      isDark: isCurrentThemeDark(),
      showAvg: isCurrentShowAvg(),
      viewMode: state.viewMode,
      scale: 2.5,
      targetCanvas: catCv
    });

    const missing = collectDatasetThumbUrls(ds, [state.activeSheet]);
    if (missing.length > 0) {
      Promise.all(missing.map(loadSafeAnnualImage)).then(() => {
        if (myGen !== _renderGen) return;
        if (domEl('wrappedModal')?.classList.contains('hidden') || !shouldUseCategoryCanvas()) return;
        buildSheetCanvas(state.activeSheet, ds, {
          ratio: state.ratio,
          isDark: isCurrentThemeDark(),
          showAvg: isCurrentShowAvg(),
          viewMode: state.viewMode,
          scale: 2.5,
          targetCanvas: catCv
        });
      });
    }
    return true;
  }

  // -------------------------------------------------------------------------
  // 7) PDF ＆ ZIP バイナリ生成エンジン（外部ライブラリ不要・UTF-8ファイル名対応）
  // -------------------------------------------------------------------------
  function dataUrlToUint8Array(dataUrl) {
    const base64 = String(dataUrl || '').split(',')[1] || '';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function canvasToPngUint8(canvas) {
    return new Promise(resolve => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(blob => {
          if (!blob) {
            resolve(dataUrlToUint8Array(canvas.toDataURL('image/png')));
            return;
          }
          blob.arrayBuffer().then(buf => resolve(new Uint8Array(buf)));
        }, 'image/png');
      } else {
        resolve(dataUrlToUint8Array(canvas.toDataURL('image/png')));
      }
    });
  }

  function buildPdfBlobFromPages(pages) {
    const enc = new TextEncoder();
    const chunks = [];
    let offset = 0;
    const pushStr = s => {
      const b = enc.encode(s);
      chunks.push(b);
      offset += b.length;
    };
    const pushBytes = b => {
      chunks.push(b);
      offset += b.length;
    };

    const pageCount = pages.length;
    const totalObjs = 2 + pageCount * 3;
    const offsets = new Array(totalObjs + 1).fill(0);

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    offsets[1] = offset;
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    const kidsRef = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
    offsets[2] = offset;
    pushStr(`2 0 obj\n<< /Type /Pages /Kids [ ${kidsRef} ] /Count ${pageCount} >>\nendobj\n`);

    pages.forEach((pg, idx) => {
      const pageObjId = 3 + idx * 3;
      const contentObjId = pageObjId + 1;
      const imgObjId = pageObjId + 2;

      const wPt = Number(pg.widthPt).toFixed(2);
      const hPt = Number(pg.heightPt).toFixed(2);
      const jpegDataUrl = pg.canvas.toDataURL('image/jpeg', 0.94);
      const jpegBytes = dataUrlToUint8Array(jpegDataUrl);

      offsets[pageObjId] = offset;
      pushStr(
        `${pageObjId} 0 obj\n` +
        `<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 ${wPt} ${hPt} ] ` +
        `/Resources << /XObject << /Im0 ${imgObjId} 0 R >> >> ` +
        `/Contents ${contentObjId} 0 R >>\nendobj\n`
      );

      const streamCmd = `q\n${wPt} 0 0 ${hPt} 0 0 cm\n/Im0 Do\nQ\n`;
      const streamBytes = enc.encode(streamCmd);
      offsets[contentObjId] = offset;
      pushStr(`${contentObjId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
      pushBytes(streamBytes);
      pushStr('endstream\nendobj\n');

      offsets[imgObjId] = offset;
      pushStr(
        `${imgObjId} 0 obj\n` +
        `<< /Type /XObject /Subtype /Image /Width ${pg.canvas.width} /Height ${pg.canvas.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
      );
      pushBytes(jpegBytes);
      pushStr('\nendstream\nendobj\n');
    });

    const xrefOffset = offset;
    pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
    for (let i = 1; i <= totalObjs; i++) {
      pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    return new Blob(chunks, { type: 'application/pdf' });
  }

  const _crcTable = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32Bytes(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = _crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function buildStoreZipBlob(fileEntries) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let localOffset = 0;

    fileEntries.forEach(entry => {
      const nameBytes = enc.encode(entry.name);
      const data = entry.bytes;
      const crc = crc32Bytes(data);

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x599E, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localParts.push(lh, data);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x599E, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, localOffset, true);
      ch.set(nameBytes, 46);

      centralParts.push(ch);
      localOffset += lh.length + data.length;
    });

    const centralSize = centralParts.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, fileEntries.length, true);
    ev.setUint16(10, fileEntries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, localOffset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 2500);
  }

  // -------------------------------------------------------------------------
  // 8) 公開アクション関数（UI切替・単枚保存・一括ZIP・一括PDF・コピー）
  // -------------------------------------------------------------------------
  window.setWrappedAnnualSheet = function (sheetKey) {
    if (!SHEET_DEFS.some(d => d.key === sheetKey)) return;
    state.activeSheet = sheetKey;
    savePrefs();
    if (sheetKey === 'overview') {
      syncAnnualToolbarUI();
      if (typeof _origRenderFns.onWrappedEndMonthChange === 'function') {
        _origRenderFns.onWrappedEndMonthChange();
      }
    } else {
      renderActiveCategorySheetIfNeeded();
    }
  };

  window.setWrappedAnnualViewMode = function (mode) {
    if (!['hybrid', 'analytics', 'catalog'].includes(mode)) return;
    state.viewMode = mode;
    savePrefs();
    renderActiveCategorySheetIfNeeded();
  };

  window.setWrappedAnnualRatio = function (ratio) {
    state.ratio = ratio === 'a4' ? 'a4' : '16_9';
    savePrefs();
    renderActiveCategorySheetIfNeeded();
  };

  window.toggleWrappedBatchTargetMenu = function (ev) {
    if (ev) ev.stopPropagation();
    state.batchMenuOpen = !state.batchMenuOpen;
    syncAnnualToolbarUI();
  };

  window.toggleWrappedBatchSheet = function (sheetKey, checked) {
    if (checked) state.batchSheets.add(sheetKey);
    else if (state.batchSheets.size > 1) state.batchSheets.delete(sheetKey);
    savePrefs();
    syncAnnualToolbarUI();
  };

  window.selectWrappedBatchSheets = function (mode) {
    if (mode === 'nonempty') {
      const { year, endMonth } = getActiveWrappedYearAndMonth();
      const ds = buildFullAnnualDataset(year, endMonth);
      const hits = SHEET_DEFS.filter(d => sheetHasRecordsInDataset(d.key, ds)).map(d => d.key);
      state.batchSheets = new Set(hits.length ? hits : ['overview']);
    } else {
      state.batchSheets = new Set(SHEET_DEFS.map(d => d.key));
    }
    savePrefs();
    syncAnnualToolbarUI();
  };

  window.copyWrappedAnnualSheetImage = async function () {
    try {
      let targetCv = domEl('wrappedCanvas');
      if (shouldUseCategoryCanvas()) {
        const { year, endMonth } = getActiveWrappedYearAndMonth();
        const ds = buildFullAnnualDataset(year, endMonth);
        const missing = collectDatasetThumbUrls(ds, [state.activeSheet]);
        if (missing.length) await Promise.all(missing.map(loadSafeAnnualImage));
        const built = buildSheetCanvas(state.activeSheet, ds, {
          ratio: state.ratio,
          isDark: isCurrentThemeDark(),
          showAvg: isCurrentShowAvg(),
          viewMode: state.viewMode,
          scale: 3.0
        });
        targetCv = built.canvas;
      }
      if (!targetCv) return;
      const blob = await new Promise(res => targetCv.toBlob(res, 'image/png'));
      if (blob && navigator.clipboard && typeof ClipboardItem === 'function') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        if (typeof showToast === 'function') showToast('📋 表示中のサマリー画像をクリップボードにコピーしました');
      }
    } catch (e) {
      if (typeof showToast === 'function') showToast('コピーに失敗しました。PNGボタンから保存してください');
    }
  };

  async function buildHighResBatchPages(sheetKeys) {
    // 1P目（総合）が含まれる場合、最新の年・月・テーマで元の #wrappedCanvas が確実に描画済みであることを保証
    if (sheetKeys.includes('overview') && typeof _origRenderFns.onWrappedEndMonthChange === 'function') {
      try { _origRenderFns.onWrappedEndMonthChange(); } catch (e) {}
    }
    const { year, endMonth } = getActiveWrappedYearAndMonth();
    const ds = buildFullAnnualDataset(year, endMonth);
    const missing = collectDatasetThumbUrls(ds, sheetKeys);
    if (missing.length) await Promise.all(missing.map(loadSafeAnnualImage));

    const isDark = isCurrentThemeDark();
    const showAvg = isCurrentShowAvg();
    return sheetKeys.map(k => {
      const def = SHEET_DEFS.find(d => d.key === k) || SHEET_DEFS[0];
      const built = buildSheetCanvas(k, ds, {
        ratio: state.ratio,
        isDark,
        showAvg,
        viewMode: state.viewMode,
        scale: 3.0
      });
      return { def, ...built, year, endMonth };
    });
  }

  window.downloadWrappedBatchZip = async function () {
    const keys = SHEET_DEFS.map(d => d.key).filter(k => state.batchSheets.has(k));
    if (!keys.length) return;
    if (typeof showToast === 'function') showToast(`📦 ${keys.length}枚のサマリー画像を生成中...`);

    const pages = await buildHighResBatchPages(keys);
    const { year, endMonth } = getActiveWrappedYearAndMonth();
    const rangeTag = endMonth < 12 ? `_1-${endMonth}m` : '';
    const ratioTag = state.ratio === 'a4' ? 'A4' : '16x9';

    const entries = [];
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      const pngBytes = await canvasToPngUint8(pg.canvas);
      entries.push({
        name: `${pg.def.fileSlug}_${year}${rangeTag}_${ratioTag}.png`,
        bytes: pngBytes
      });
    }
    const zipBlob = buildStoreZipBlob(entries);
    triggerBlobDownload(zipBlob, `Yukimi_Report_${year}${rangeTag}_${ratioTag}_${entries.length}sheets.zip`);
    if (typeof showToast === 'function') showToast(`✅ ${entries.length}枚のPNGをZIPで保存しました`);
  };

  window.downloadWrappedBatchPdf = async function () {
    const keys = SHEET_DEFS.map(d => d.key).filter(k => state.batchSheets.has(k));
    if (!keys.length) return;
    if (typeof showToast === 'function') showToast(`📄 ${keys.length}ページの年間Report PDFを生成中...`);

    const pages = await buildHighResBatchPages(keys);
    const { year, endMonth } = getActiveWrappedYearAndMonth();
    const rangeTag = endMonth < 12 ? `_1-${endMonth}m` : '';
    const ratioTag = state.ratio === 'a4' ? 'A4' : '16x9';
    const pdfBlob = buildPdfBlobFromPages(pages);
    triggerBlobDownload(pdfBlob, `Yukimi_Report_${year}${rangeTag}_${ratioTag}.pdf`);
    if (typeof showToast === 'function') showToast(`✅ 年間Report PDF（${pages.length}ページ）を保存しました`);
  };

  // -------------------------------------------------------------------------
  // 9) 既存 wrapped.js グローバル関数との非破壊フック統合
  // -------------------------------------------------------------------------
  function attachWrappedAnnualHooks() {
    const hook = (fnName, handlerFactory) => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v200AnnualHooked) return;
      const orig = window[fnName];
      _origRenderFns[fnName] = orig;
      const wrapped = handlerFactory(orig);
      wrapped.__v200AnnualHooked = true;
      Object.keys(orig).forEach(k => {
        if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
      });
      window[fnName] = wrapped;
    };

    hook('openWrappedModal', (orig) => function () {
      const res = orig.apply(this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('setWrappedPage', (orig) => function (page) {
      state.topPage = page || 'summary';
      state.batchMenuOpen = false;
      const res = orig.apply(this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('onWrappedYearChange', (orig) => function () {
      const res = orig.apply(this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('onWrappedEndMonthChange', (orig) => function () {
      const res = orig.apply(this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('setWrappedTheme', (orig) => function (theme) {
      state.theme = theme === 'dark' ? 'dark' : 'light';
      const res = orig.apply(this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('toggleWrappedAvgLine', (orig) => function () {
      const res = orig.apply(this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('downloadWrappedPng', (orig) => async function () {
      if (!shouldUseCategoryCanvas()) {
        return orig.apply(this, arguments);
      }
      const { year, endMonth } = getActiveWrappedYearAndMonth();
      const pages = await buildHighResBatchPages([state.activeSheet]);
      if (!pages.length) return;
      const pg = pages[0];
      const rangeTag = endMonth < 12 ? `_1-${endMonth}m` : '';
      const ratioTag = state.ratio === 'a4' ? 'A4' : '16x9';
      const pngBytes = await canvasToPngUint8(pg.canvas);
      triggerBlobDownload(new Blob([pngBytes], { type: 'image/png' }), `${pg.def.fileSlug}_${year}${rangeTag}_${ratioTag}.png`);
    });

    hook('downloadWrappedPdf', (orig) => async function () {
      if (!shouldUseCategoryCanvas()) {
        return orig.apply(this, arguments);
      }
      const { year, endMonth } = getActiveWrappedYearAndMonth();
      const pages = await buildHighResBatchPages([state.activeSheet]);
      if (!pages.length) return;
      const pg = pages[0];
      const rangeTag = endMonth < 12 ? `_1-${endMonth}m` : '';
      const ratioTag = state.ratio === 'a4' ? 'A4' : '16x9';
      const pdfBlob = buildPdfBlobFromPages(pages);
      triggerBlobDownload(pdfBlob, `${pg.def.fileSlug}_${year}${rangeTag}_${ratioTag}.pdf`);
    });

    syncAnnualToolbarUI();
  }

  document.addEventListener('click', (ev) => {
    if (!state.batchMenuOpen) return;
    const wrap = domEl('wrBatchTargetWrap');
    if (wrap && !wrap.contains(ev.target)) {
      state.batchMenuOpen = false;
      syncAnnualToolbarUI();
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (!ev || ev.isComposing) return;
    if (domEl('wrappedModal')?.classList.contains('hidden')) return;
    if (!isSummaryTopPageActive()) return;
    const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      const curIdx = SHEET_DEFS.findIndex(d => d.key === state.activeSheet);
      if (curIdx < 0) return;
      const nextIdx = (curIdx + (ev.key === 'ArrowRight' ? 1 : -1) + SHEET_DEFS.length) % SHEET_DEFS.length;
      ev.preventDefault();
      window.setWrappedAnnualSheet(SHEET_DEFS[nextIdx].key);
    }
  });

  attachWrappedAnnualHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachWrappedAnnualHooks, { once: true });
  }
})();
