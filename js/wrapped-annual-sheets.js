// =========================================================================
// Result「活動サマリー」カテゴリ別年間シート描画・一括出力モジュール (v208)
// - 1P目（総合）およびカレンダーの「年間推移」は元の6指標サマリー(#wrappedCanvas)をそのまま保持
// - タイトル・KPI・セクション見出し・フォント・グリッド区切り線を「総合（1P目）」のデザインに完全統一
// - 配信のカテゴリ構成比は重複タグをすべて集計・表示し、合計値が配信枠数と異なる旨の注記を明記
// - 「最も長く配信した日」は1位のみを表示し、当日の配信一覧をゆとりをもって収録
// =========================================================================
(function () {
  const PREF_STORAGE_KEY = 'yukimi_wrapped_annual_sheets_prefs_v3';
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

  // 元の活動サマリー1P目（総合）の棒グラフ・KPIと完全一致するソフトクリア配色
  const ORIG_BAR_COLORS = {
    todMorning: '#dec468',   // 朝 (5-9)
    todDay:     '#5cb894',   // 昼 (10-15)
    todEvening: '#e07276',   // 夕方 (16-18)
    todNight:   '#9872de',   // 夜 (19-23)
    todLate:    '#6ea8df',   // 深夜 (0-4)
    utawaku:    '#9470dc',   // 歌枠 / Solo / LIVE(solo)
    karaoke:    '#e0b468',   // カラオケ / 実写・他 / 備考
    collabBlue: '#6ca8dc',   // Collab / LIVE(Comp) / Full関連 / Youtube
    origCoral:  '#e07078',   // Original
    liveGuest:  '#5cb894',   // LIVE(Guest)
    shortOnly:  '#a674e0',   // Shortのみ
    release:    '#b870c8'    // Release
  };

  // 総合（1P目）のKPIラベル＆項目別アンダーバーと完全一致するソフトカラー
  const KPI_LABEL_COLORS = {
    purple: '#9e6bc8',
    indigo: '#8a8bcc',
    amber:  '#ca995f',
    rose:   '#bc5d71',
    violet: '#9270c6',
    blue:   '#6380c2',
    teal:   '#4d9e86'
  };

  const DEFAULT_EVENT_TYPE_COLORS = {
    'ライブ': '#d65872',
    'Live': '#d65872',
    'ワンマン': '#b54968',
    'ツアー': '#cf6e98',
    '対バン': '#d4744e',
    'LIVE (Guest)': '#866bd1',
    'ゲスト': '#866bd1',
    'フェス': '#b565c4',
    'リリイベ': '#db9646',
    'リリースイベント': '#db9646',
    'ファンミ': '#3fa87a',
    'Online Live': '#3caac0',
    'オンラインライブ': '#3caac0',
    '特典会': '#5b82d4',
    'その他': '#758499'
  };

  const DEFAULT_STREAM_TAG_COLORS = {
    '雑談': '#46a382',
    '歌枠': '#df9a49',
    'カラオケ': '#d4864a',
    '弾き語り': '#c79a4a',
    'ゲーム': '#5584d4',
    'コラボ': '#47adc2',
    '企画': '#d65f82',
    '参加型企画': '#cf6e9a',
    'マシュマロ': '#cf6e9a',
    '別枠': '#8e9bab',
    '削除済': '#94a3b8',
    'モノパレ': '#886ed1',
    'カメラ': '#c97350',
    '実写': '#c97350',
    '凸待ち': '#b96ac4',
    '飲酒': '#9d73c7',
    'スペース': '#5c9ab5',
    'Space': '#5c9ab5',
    '告知': '#5d76bf',
    'YoutubeLive': '#c95b68',
    'YouTubeLive': '#c95b68',
    'YouTube Live': '#c95b68',
    '記念': '#d9874c',
    '同時視聴': '#6a84cf',
    '作業': '#66a18c',
    'メン限': '#a67c5b',
    'その他': '#7b889c'
  };

  const SHEET_DEFS = [
    { key: 'overview',       index: 1, tabLabel: '総合',           bracketTitle: '',               fileSlug: '01_活動サマリー',   accent: '#9470dc' },
    { key: 'streaming',      index: 2, tabLabel: '配信',           bracketTitle: '配信',           fileSlug: '02_配信',           accent: '#9872de' },
    { key: 'singing_stream', index: 3, tabLabel: '歌枠・カラオケ', bracketTitle: '歌枠・カラオケ', fileSlug: '03_歌枠・カラオケ', accent: '#9470dc' },
    { key: 'singing_live',   index: 4, tabLabel: 'ライブ',         bracketTitle: 'ライブ',         fileSlug: '04_ライブ',         accent: '#7c3aed' },
    { key: 'event',          index: 5, tabLabel: 'イベント',       bracketTitle: 'イベント',       fileSlug: '05_イベント',       accent: '#d65872' },
    { key: 'full',           index: 6, tabLabel: 'Full',           bracketTitle: 'Full動画',       fileSlug: '06_Full動画',       accent: '#9470dc' },
    { key: 'short',          index: 7, tabLabel: 'Short',          bracketTitle: 'Short動画',      fileSlug: '07_Short動画',      accent: '#6ca8dc' },
    { key: 'other',          index: 8, tabLabel: 'その他',         bracketTitle: 'その他',         fileSlug: '08_その他',         accent: '#b870c8' }
  ];

  const FALLBACK_PALETTES = {
    light: {
      pageBg: '#ffffff',
      headerBg: '#ffffff',
      headerBorder: '#e3e1ee',
      sectionDivider: '#eceaf4',
      headerBrandBar: '#7c5cc4',
      headerFg: '#1e293b',
      headerSub: '#64748b',
      gridStrongLine: '#e2e8f0',
      colDivider: '#eceaf4',
      rowLine: '#f1f0f7',
      textMain: '#0f172a',
      textUnit: '#475569',
      textMuted: '#64748b',
      textTime: '#7c3aed',
      pillBg: '#f3effd',
      pillFg: '#6d28d9',
      panelTint: '#faf8ff'
    },
    dark: {
      pageBg: '#11131f',
      headerBg: '#11131f',
      headerBorder: '#2a2444',
      sectionDivider: '#241f3b',
      headerBrandBar: '#a855f7',
      headerFg: '#f8fafc',
      headerSub: '#94a3b8',
      gridStrongLine: '#2e274a',
      colDivider: '#241f3b',
      rowLine: '#1d1931',
      textMain: '#f8fafc',
      textUnit: '#cbd5e1',
      textMuted: '#94a3b8',
      textTime: '#c4b5fd',
      pillBg: 'rgba(139, 92, 246, 0.20)',
      pillFg: '#d8b4fe',
      panelTint: '#171429'
    }
  };

  const state = {
    topPage: 'summary',
    activeSheet: 'overview',
    ratio: '16_9',
    imgFit: 'full', // 'full' (フルサイズ: 全体表示) | 'cover' (枠いっぱい: トリミング充填)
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

  function resolveEventColor(tp) {
    const key = cleanOneLine(tp || 'Live') || 'Live';
    if (typeof getEventTypeColor === 'function') {
      const c = getEventTypeColor(key);
      if (c) return c;
    }
    if (DEFAULT_EVENT_TYPE_COLORS[key]) return DEFAULT_EVENT_TYPE_COLORS[key];
    if (/リリイベ|リリース/i.test(key)) return '#db9646';
    if (/特典会|お話会|チェキ/i.test(key)) return '#5b82d4';
    if (/ファンミ/i.test(key)) return '#3fa87a';
    if (/online|オンライン/i.test(key)) return '#3caac0';
    return '#d65872';
  }

  function resolveStreamTagColor(tag) {
    const key = cleanOneLine(tag || '雑談') || '雑談';
    if (DEFAULT_STREAM_TAG_COLORS[key]) return DEFAULT_STREAM_TAG_COLORS[key];
    if (typeof getStreamCatColor === 'function') {
      const c = getStreamCatColor(key);
      if (c) return c;
    }
    const pool = ['#4f9da6', '#d18b4b', '#7378cf', '#cc6892', '#6ba368', '#4e8ec4', '#b870b5', '#c4795b'];
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    return pool[h % pool.length];
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREF_STORAGE_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return;
      const mappedSheet = p.activeSheet === 'singing' ? 'singing_stream' : p.activeSheet;
      if (SHEET_DEFS.some(d => d.key === mappedSheet)) state.activeSheet = mappedSheet;
      if (['16_9', 'a4'].includes(p.ratio)) state.ratio = p.ratio;
      if (['full', 'cover'].includes(p.imgFit)) state.imgFit = p.imgFit;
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
        ratio: state.ratio,
        imgFit: state.imgFit,
        batchSheets: Array.from(state.batchSheets)
      }));
    } catch (e) {}
  }

  loadPrefs();

  // -------------------------------------------------------------------------
  // 1) Canvas 描画ユーティリティ（総合1P目とデザイン・フォントを完全統一）
  // -------------------------------------------------------------------------
  function getShared() {
    return window.__calExpShared || null;
  }

  function getPalette(isDark) {
    const base = isDark ? FALLBACK_PALETTES.dark : FALLBACK_PALETTES.light;
    const sh = getShared();
    if (sh && sh.CAL_EXP_PALETTES) {
      const p = isDark ? sh.CAL_EXP_PALETTES.dark : sh.CAL_EXP_PALETTES.light;
      return { ...p, ...base, pageBg: p.pageBg || base.pageBg };
    }
    return base;
  }

  function hexToRgbaSafe(hex, alpha) {
    const sh = getShared();
    if (sh && typeof sh.hexToRgba === 'function') return sh.hexToRgba(hex, alpha);
    const clean = String(hex || '#7c5cc4').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const num = parseInt(full, 16);
    if (!Number.isFinite(num)) return `rgba(124, 92, 196, ${alpha})`;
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

  function drawPillBadge(ctx, x, y, h, text, hexColor, isDark, fontPt = 7.1) {
    const label = String(text || '').trim();
    if (!label) return 0;
    ctx.save();
    ctx.font = `700 ${fontPt}px "Noto Sans JP", "Inter", sans-serif`;
    const padX = 4.8;
    const w = Math.ceil(ctx.measureText(label).width) + padX * 2;
    roundRectPath(ctx, x, y, w, h, 2.0);
    ctx.fillStyle = hexToRgbaSafe(hexColor, isDark ? 0.22 : 0.12);
    ctx.fill();
    ctx.strokeStyle = hexToRgbaSafe(hexColor, isDark ? 0.48 : 0.30);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.fillStyle = isDark ? '#f1f5f9' : hexColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 0.2);
    ctx.restore();
    return w;
  }

  // リンク結合された配信枠を示すベクター鎖アイコン付きコンパクトピル（OS絵文字依存なし）
  function drawStreamLinkPillBadge(ctx, x, y, h, linkedCount, isDark, fontPt = 6.1) {
    const cnt = Number(linkedCount) || 2;
    const label = `${cnt}枠リンク`;
    const hexColor = '#6366f1';
    ctx.save();
    ctx.font = `700 ${fontPt}px "Noto Sans JP", "Inter", sans-serif`;
    const iconW = 7.6;
    const padX = 4.0;
    const gap = 2.4;
    const tw = Math.ceil(ctx.measureText(label).width);
    const w = padX * 2 + iconW + gap + tw;

    roundRectPath(ctx, x, y, w, h, 2.0);
    ctx.fillStyle = hexToRgbaSafe(hexColor, isDark ? 0.24 : 0.11);
    ctx.fill();
    ctx.strokeStyle = hexToRgbaSafe(hexColor, isDark ? 0.52 : 0.32);
    ctx.lineWidth = 0.6;
    ctx.stroke();

    const fg = isDark ? '#c7d2fe' : '#4f46e5';
    const cy = y + h / 2;
    const ix = x + padX;
    ctx.strokeStyle = fg;
    ctx.lineWidth = 0.95;
    roundRectPath(ctx, ix, cy - 1.8, 4.2, 3.6, 1.5);
    ctx.stroke();
    roundRectPath(ctx, ix + 3.2, cy - 1.8, 4.2, 3.6, 1.5);
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, ix + iconW + gap, cy + 0.2);
    ctx.restore();
    return w;
  }

  // 総合（1P目）と完全統一したセクションヘッダー（右端ソフトピル ＋ 色分けドット凡例・初披露凡例対応）
  function drawSectionHeader(ctx, x, y, w, title, rightPillText, subNoteText, pal, isDark, dotLegend = null, debutLegendLabel = '') {
    ctx.save();
    ctx.font = '700 10.0px "Noto Sans JP", "Inter", sans-serif';
    ctx.fillStyle = pal.headerFg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const midY = y + 6.8;
    ctx.fillText(title, x, midY);

    let rightCursorX = x + w;
    if (rightPillText) {
      ctx.font = '700 7.0px "Noto Sans JP", "Inter", sans-serif';
      const pw = Math.ceil(ctx.measureText(rightPillText).width) + 11;
      const px = rightCursorX - pw;
      roundRectPath(ctx, px, midY - 6.0, pw, 12.0, 2.8);
      ctx.fillStyle = pal.pillBg;
      ctx.fill();
      ctx.fillStyle = pal.pillFg;
      ctx.textAlign = 'center';
      ctx.fillText(rightPillText, px + pw / 2, midY + 0.2);
      ctx.textAlign = 'left';
      rightCursorX = px - 10.0;
    }

    if (Array.isArray(dotLegend) && dotLegend.length > 0) {
      ctx.font = '600 7.0px "Noto Sans JP", "Inter", sans-serif';
      const gapBetweenItems = 8.5;
      const dotR = 2.6;
      const dotToText = 4.2;
      const itemsW = dotLegend.map(d => dotR * 2 + dotToText + ctx.measureText(String(d.label || '')).width);
      const totalLegW = itemsW.reduce((a, b) => a + b, 0) + gapBetweenItems * (dotLegend.length - 1);
      let lx = rightCursorX - totalLegW;
      dotLegend.forEach((d, idx) => {
        ctx.beginPath();
        ctx.arc(lx + dotR, midY + 0.1, dotR, 0, Math.PI * 2);
        ctx.fillStyle = d.color || pal.headerBrandBar;
        ctx.fill();

        ctx.fillStyle = pal.textMuted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(d.label || ''), lx + dotR * 2 + dotToText, midY + 0.2);
        lx += itemsW[idx] + gapBetweenItems;
      });
    }

    if (debutLegendLabel) {
      ctx.font = '600 6.9px "Noto Sans JP", "Inter", sans-serif';
      const lblW = ctx.measureText(debutLegendLabel).width;
      const badgeW = 11.4;
      const chipPad = 4.5;
      const totChipW = chipPad + badgeW + 3.5 + lblW + chipPad;
      const cx = rightCursorX - totChipW;

      roundRectPath(ctx, cx, midY - 5.8, totChipW, 11.6, 2.4);
      ctx.fillStyle = isDark ? 'rgba(245, 158, 11, 0.16)' : '#fffbeb';
      ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(251, 191, 36, 0.48)' : '#f59e0b';
      ctx.lineWidth = 0.65;
      ctx.stroke();

      roundRectPath(ctx, cx + chipPad, midY - 4.1, badgeW, 8.2, 1.6);
      ctx.fillStyle = '#d97706';
      ctx.fill();
      ctx.font = '800 5.8px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('初', cx + chipPad + badgeW / 2, midY + 0.1);

      ctx.font = '700 6.8px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = isDark ? '#fde68a' : '#92400e';
      ctx.textAlign = 'left';
      ctx.fillText(debutLegendLabel, cx + chipPad + badgeW + 3.5, midY + 0.2);
      rightCursorX = cx - 8.5;
    }

    let usedH = 14.2;
    if (subNoteText) {
      ctx.font = '600 6.7px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncText(ctx, subNoteText, w), x, y + 19.0);
      usedH = 24.5;
    }
    ctx.restore();
    return usedH;
  }

  function drawGridDividerLine(ctx, x1, y1, x2, y2, pal) {
    ctx.save();
    ctx.strokeStyle = pal.sectionDivider;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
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
      ctx.fillStyle = hexToRgbaSafe(accentHex || '#7c5cc4', isDark ? 0.18 : 0.10);
      ctx.fillRect(x, y, w, h);
      if (fallbackText && w >= 24 && h >= 14) {
        ctx.font = '700 7.0px "Noto Sans JP", "Inter", sans-serif';
        ctx.fillStyle = hexToRgbaSafe(accentHex || '#7c5cc4', isDark ? 0.85 : 0.72);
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
    const useContain = state.imgFit !== 'cover' && !isYt43Into169 && ratioDiff > 1.06;

    if (useContain) {
      // フルサイズ表示：背面に文字の二重映りが出ないクリーンな淡色背景を敷き、画像全体を見切れずに収める
      ctx.fillStyle = isDark ? '#1a172b' : '#f3f1f9';
      ctx.fillRect(x, y, w, h);
      const sc = Math.min(w / iw, h / ih);
      const dw = iw * sc;
      const dh = ih * sc;
      const dx = x + (w - dw) / 2;
      const dy = y + (h - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
      if (Math.abs(dw - w) > 1.5 || Math.abs(dh - h) > 1.5) {
        ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(dx, dy, dw, dh);
      }
    } else {
      // 枠いっぱい表示（または16:9一致画像）：設定された thumbPos を基準に枠全面へぴったり描画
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
  // 3) 年間データ集計エンジン（重複タグ全集計・リンク合算・未歌唱除外・前年同期比）
  // -------------------------------------------------------------------------
  function formatHoursJa(sec) {
    const tot = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(tot / 3600);
    const m = Math.floor((tot % 3600) / 60);
    return h > 0 ? `${h}時間${String(m).padStart(2, '0')}分` : `${m}分`;
  }

  function formatExactShortDurJa(sec) {
    const tot = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(tot / 3600);
    const m = Math.floor((tot % 3600) / 60);
    const s = tot % 60;
    if (h > 0) return `${h}時間${String(m).padStart(2, '0')}分`;
    return `${m}分${String(s).padStart(2, '0')}秒`;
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
        const unionTags = Array.from(new Set(activeParts.flatMap(p => Array.isArray(p.tags) ? p.tags : []).map(cleanOneLine).filter(Boolean)));
        const unionPartners = Array.from(new Set(activeParts.flatMap(p => splitCleanPersons(p.collab))));
        sessions.push({
          uid: prim._uid || '',
          raw: prim,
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
          isLinked: true,
          linkedCount: grp.length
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
      const cleanTags = Array.from(new Set((Array.isArray(s.tags) ? s.tags : []).map(cleanOneLine).filter(Boolean)));
      sessions.push({
        uid: s._uid || '',
        raw: s,
        year: Number(s.year),
        month: Number(s.month),
        day: Number(s.day) || 1,
        hour: hr,
        dateStr: String(s.dateStr || ''),
        sortKey: String(s.sortKey || ''),
        title: cleanOneLine(s.title || '(無題)'),
        seconds: sec,
        tags: cleanTags.length ? cleanTags : ['雑談'],
        partners: splitCleanPersons(s.collab),
        thumbSrc: resolveRecordThumbSrc('stream', s),
        thumbPos: s.thumbPos || '50% 50%',
        isLinked: false,
        linkedCount: 1
      });
    });

    sessions.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    return sessions;
  }

  // 元の活動サマリー1P目（総合）と完全一致する5時間帯区分（朝5-9 / 昼10-15 / 夕方16-18 / 夜19-23 / 深夜0-4）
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
    const streamSec = streams.reduce((a, s) => a + s.seconds, 0);
    const slRows = (appData.setlist || []).filter(r => {
      if (!r || Number(r.year) !== year || Number(r.month) > endMonth || Number(r.month) < 1) return false;
      return !(typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : !!(r.isExcluded || r.isNotSung));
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

    return {
      streamCount: streams.length,
      streamSec,
      slStreamSongCount: slStreamRows.length,
      slStreamSessCount: new Set(slStreamRows.map(sessKeyFn)).size,
      slStreamUniqCount: new Set(slStreamRows.map(songKeyFn).filter(Boolean)).size,
      slLiveSongCount: slLiveRows.length,
      slLiveSessCount: new Set(slLiveRows.map(sessKeyFn)).size,
      slLiveUniqCount: new Set(slLiveRows.map(songKeyFn).filter(Boolean)).size,
      eventCount: events.length,
      fullCount: fulls.length,
      shortCount: shorts.length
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

    // 1) 配信集計（重複する全カテゴリタグを漏れなく集計）
    const streams = collectMergedStreamsForPeriod(y, em);
    const stMonthlyByTod = { '朝': Array(12).fill(0), '昼': Array(12).fill(0), '夕方': Array(12).fill(0), '夜': Array(12).fill(0), '深夜': Array(12).fill(0) };
    const stMonthlyHrsByTod = { '朝': Array(12).fill(0), '昼': Array(12).fill(0), '夕方': Array(12).fill(0), '夜': Array(12).fill(0), '深夜': Array(12).fill(0) };
    const stAllTagFreq = new Map();
    let stTotalTagHits = 0;
    const hmCount = Array.from({ length: 6 }, () => Array(7).fill(0));
    const stDayMap = new Map();

    streams.forEach(s => {
      const mIdx = s.month - 1;
      const tod = classifyTimeOfDayBucket(s.hour);
      stMonthlyByTod[tod][mIdx] += 1;
      stMonthlyHrsByTod[tod][mIdx] += s.seconds / 3600;

      // 1枠に付与されている全カテゴリタグ（重複あり）をすべて集計
      const frameTags = (Array.isArray(s.tags) && s.tags.length) ? s.tags : ['雑談'];
      frameTags.forEach(tg => {
        const cleanTg = cleanOneLine(tg);
        if (!cleanTg) return;
        stAllTagFreq.set(cleanTg, (stAllTagFreq.get(cleanTg) || 0) + 1);
        stTotalTagHits += 1;
      });

      const bandIdx = Math.min(5, Math.max(0, Math.floor((((s.hour % 24) + 24) % 24) / 4)));
      const jsDow = new Date(s.year, s.month - 1, s.day).getDay();
      const monDow = (jsDow + 6) % 7;
      hmCount[bandIdx][monDow] += 1;

      const dayKey = `${s.year}-${String(s.month).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`;
      if (!stDayMap.has(dayKey)) {
        stDayMap.set(dayKey, {
          dayKey,
          year: s.year,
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

    const totalStreamSec = streams.reduce((a, s) => a + s.seconds, 0);
    const avgStreamSec = streams.length > 0 ? Math.round(totalStreamSec / streams.length) : 0;
    const timedStreams = streams.filter(s => s.seconds > 0);
    const longestStreams = timedStreams.slice().sort((a, b) => b.seconds - a.seconds || a.sortKey.localeCompare(b.sortKey));
    const shortestStreams = timedStreams.slice().sort((a, b) => a.seconds - b.seconds || a.sortKey.localeCompare(b.sortKey));

    // 2) セットリスト集計（歌枠・カラオケ と ライブ を分離）
    const normSongKey = t => cleanOneLine(t).normalize('NFKC').toLowerCase().replace(/[\s\u3000・･\-ー_!！?？「」『』【】()（）]+/g, '');
    const compLookup = buildSongComposerLookup();

    function buildScopedSetlistSummary(wantLive) {
      const priorKeys = new Set();
      (appData.setlist || []).forEach(r => {
        if (!r || Number(r.year) >= y) return;
        if (typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : !!(r.isExcluded || r.isNotSung)) return;
        if (wantLive && !isLiveSetlistRowType(r.type)) return;
        const k = normSongKey(r.title);
        if (k) priorKeys.add(k);
      });

      const rows = (appData.setlist || []).filter(r => {
        if (!r || Number(r.year) !== y || Number(r.month) < 1 || Number(r.month) > em) return false;
        if (typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : !!(r.isExcluded || r.isNotSung)) return false;
        return isLiveSetlistRowType(r.type) === wantLive;
      });

      const bucketKeys = wantLive ? ['LIVE(solo)', 'LIVE(Comp)', 'LIVE(Guest)'] : ['歌枠', 'カラオケ'];
      const monthlySongsByBucket = {};
      const monthlySessByBucket = {};
      bucketKeys.forEach(bk => {
        monthlySongsByBucket[bk] = Array(12).fill(0);
        monthlySessByBucket[bk] = Array(12).fill(0);
      });

      const sessionsMap = new Map();
      const songsMap = new Map();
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
            sortKey: String(r.sortKey || ''),
            title: stTitle,
            bucket: bkt,
            songCount: 0,
            rawRows: []
          });
        }
        const sessObj = sessionsMap.get(sKey);
        sessObj.songCount += 1;
        sessObj.rawRows.push(r);

        const songTitle = cleanOneLine(r.title || '');
        const nk = normSongKey(songTitle);
        if (nk) {
          if (!songsMap.has(nk)) {
            songsMap.set(nk, {
              key: nk,
              title: songTitle,
              count: 0,
              isDebut: !priorKeys.has(nk),
              firstSortKey: String(r.sortKey || ''),
              composer: compLookup.get(songTitle)
            });
          }
          const sg = songsMap.get(nk);
          sg.count += 1;
          if (String(r.sortKey || '') < sg.firstSortKey) sg.firstSortKey = String(r.sortKey || '');
        }
      });

      const parseOrderVal = (r) => {
        const to = r && r.trackOrder;
        if (to === null || to === undefined || to === '') return 9999;
        const m = String(to).match(/(\d+)/);
        return m ? Number(m[1]) : 9999;
      };

      const partOrderRank = (titleStr) => {
        const s = String(titleStr || '');
        if (/(?:[1１]部|昼公演|昼の部|day)/i.test(s)) return 1;
        if (/(?:[2２]部|夜公演|夜の部|night)/i.test(s)) return 2;
        if (/[3３]部/.test(s)) return 3;
        return 5;
      };

      const sessions = Array.from(sessionsMap.values()).sort((a, b) =>
        a.sortKey.localeCompare(b.sortKey) ||
        (partOrderRank(a.title) - partOrderRank(b.title)) ||
        a.title.localeCompare(b.title, 'ja')
      );
      const seenScopedSongKeys = new Set(priorKeys);
      sessions.forEach(ss => {
        monthlySessByBucket[ss.bucket][ss.month - 1] += 1;
        ss.rawRows.sort((a, b) => parseOrderVal(a) - parseOrderVal(b));
        ss.orderedSongs = ss.rawRows.map(r => {
          const t = cleanOneLine(r.title || '');
          if (!t) return null;
          const nk = normSongKey(t);
          const isDebutHere = !!(nk && !seenScopedSongKeys.has(nk));
          if (nk) seenScopedSongKeys.add(nk);
          return {
            title: t,
            isDebutHere,
            isYearDebut: !!(nk && !priorKeys.has(nk))
          };
        }).filter(Boolean);
      });

      const uniqueSongs = Array.from(songsMap.values()).sort((a, b) => b.count - a.count || a.firstSortKey.localeCompare(b.firstSortKey) || a.title.localeCompare(b.title, 'ja'));

      return {
        rowsCount: rows.length,
        sessions,
        sessionCount: sessions.length,
        uniqueSongs,
        uniqueCount: uniqueSongs.length,
        debutCount: uniqueSongs.filter(s => s.isDebut).length,
        oneChorusCount: oneChorusCnt,
        monthlySongsByBucket,
        monthlySessByBucket,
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
    const evMonthlyByType = {};
    const evCollabFreq = new Map();
    let evLinkedSongTotal = 0;

    const enrichedEvents = events.map(e => {
      const tp = cleanOneLine(e.type || 'Live') || 'Live';
      evTypeFreq.set(tp, (evTypeFreq.get(tp) || 0) + 1);
      if (!evMonthlyByType[tp]) evMonthlyByType[tp] = Array(12).fill(0);
      evMonthlyByType[tp][(Number(e.month) || 1) - 1] += 1;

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
        dateDisp: `${String(e.month).padStart(2, '0')}/${String(e.day).padStart(2, '0')}(${dow})`,
        title: cleanOneLine(e.title || '(無題)'),
        type: tp,
        note: cleanOneLine(e.note || ''),
        partners,
        setlistCount: linkedSl.length,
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
    const fvCollabFreq = new Map();
    const fvCompFreq = new Map();

    const enrichedFulls = fulls.map(v => {
      const tp = cleanOneLine(v.type || 'Solo') || 'Solo';
      const mIdx = (Number(v.month) || 1) - 1;
      if (/^solo$/i.test(tp)) fvMonthlyByType['Solo'][mIdx] += 1;
      else if (/collab/i.test(tp)) fvMonthlyByType['Collab'][mIdx] += 1;
      else if (/original/i.test(tp)) fvMonthlyByType['Original'][mIdx] += 1;
      else fvMonthlyByType['その他'][mIdx] += 1;

      const partners = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : splitCleanPersons(v.vocal);
      partners.forEach(p => fvCollabFreq.set(p, (fvCollabFreq.get(p) || 0) + 1));
      splitCleanPersons(v.composer).forEach(p => fvCompFreq.set(p, (fvCompFreq.get(p) || 0) + 1));

      return {
        dateDisp: `${String(v.month).padStart(2, '0')}/${String(v.day).padStart(2, '0')}`,
        title: cleanOneLine(v.title || '(無題)'),
        type: tp,
        composer: cleanOneLine(v.composer || ''),
        partners
      };
    });

    // 5) Short動画集計
    const shorts = (appData.shortVideos || [])
      .filter(v => v && !v.isExcluded && Number(v.year) === y && Number(v.month) >= 1 && Number(v.month) <= em)
      .slice()
      .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    const svMonthlyByCat = { 'Shortのみ': Array(12).fill(0), 'Full関連': Array(12).fill(0) };
    const svCompFreq = new Map();
    let svOnlyCnt = 0;
    let svFullRelCnt = 0;

    const enrichedShorts = shorts.map(v => {
      const isFullRel = v.category === 'Full関連';
      if (isFullRel) svFullRelCnt += 1;
      else svOnlyCnt += 1;
      svMonthlyByCat[isFullRel ? 'Full関連' : 'Shortのみ'][(Number(v.month) || 1) - 1] += 1;
      splitCleanPersons(v.composer).forEach(p => svCompFreq.set(p, (svCompFreq.get(p) || 0) + 1));
      return {
        dateDisp: `${String(v.month).padStart(2, '0')}/${String(v.day).padStart(2, '0')}`,
        title: cleanOneLine(v.title || '(無題)'),
        isFullRel,
        composer: cleanOneLine(v.composer || '')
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
      relMonthly[(Number(rel.month) || 1) - 1] += 1;
      const tp = cleanOneLine(rel.type || 'Album') || 'Album';
      relTypeFreq.set(tp, (relTypeFreq.get(tp) || 0) + 1);
      const allTrs = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : (rel.tracks || []);
      const sungTrs = allTrs.filter(t => t && !t.isNotSung);
      relTotalAllTracks += allTrs.length;
      relTotalSungTracks += sungTrs.length;
      sungTrs.forEach(t => { if (t.isCdOnly) relCdOnlyTracks += 1; else relDigitalTracks += 1; });
      const dispTitle = (allTrs.length === 1 && allTrs[0].title) ? cleanOneLine(allTrs[0].title) : cleanOneLine(rel.title || '(無題)');
      return {
        dateDisp: `${String(rel.month).padStart(2, '0')}/${String(rel.day).padStart(2, '0')}`,
        title: dispTitle,
        type: tp,
        sungTrackCount: sungTrs.length,
        allTrackCount: allTrs.length,
        tracksPreview: sungTrs.slice(0, 5).map(t => cleanOneLine(t.title)).filter(Boolean),
        illustrator: cleanOneLine(rel.illustrator || ''),
        composer: sungTrs.length === 1 ? cleanOneLine(sungTrs[0].composer || '') : '',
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
    const enrichedYoutubes = youtubes.map(v => {
      ytMonthly[(Number(v.month) || 1) - 1] += 1;
      const ch = typeof normalizeYoutubeChannelName === 'function' ? normalizeYoutubeChannelName(v.channel) : cleanOneLine(v.channel || '雪見サブ');
      const kd = typeof getYoutubeDisplayBadgeLabel === 'function' ? getYoutubeDisplayBadgeLabel(v) : cleanOneLine(v.category || v.kind || '動画');
      ytChFreq.set(ch, (ytChFreq.get(ch) || 0) + 1);
      return {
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
      recMonthly[(Number(r.month) || 1) - 1] += 1;
      return {
        dateDisp: `${String(r.month).padStart(2, '0')}/${String(r.day || 1).padStart(2, '0')}`,
        title: cleanOneLine(r.title || '(無題)'),
        note: cleanOneLine(r.note || '')
      };
    });

    return {
      year: y,
      endMonth: em,
      calDays,
      prev,
      streaming: {
        count: streams.length,
        totalSeconds: totalStreamSec,
        avgSeconds: avgStreamSec,
        activeDays: stDayMap.size,
        maxStreak,
        maxDayObj: topDays[0] || null,
        monthlyByTod: stMonthlyByTod,
        monthlyHrsByTod: stMonthlyHrsByTod,
        allTagsRanked: mapToRanked(stAllTagFreq),
        totalTagHits: stTotalTagHits,
        hmCount,
        longest: longestStreams,
        shortest: shortestStreams
      },
      singingStream,
      singingLive,
      event: {
        items: enrichedEvents,
        count: enrichedEvents.length,
        monthlyByType: evMonthlyByType,
        typeRanked: mapToRanked(evTypeFreq),
        collabRanked: mapToRanked(evCollabFreq),
        linkedSongTotal: evLinkedSongTotal
      },
      full: {
        items: enrichedFulls,
        count: enrichedFulls.length,
        monthlyByType: fvMonthlyByType,
        collabRanked: mapToRanked(fvCollabFreq),
        composerRanked: mapToRanked(fvCompFreq)
      },
      short: {
        items: enrichedShorts,
        count: enrichedShorts.length,
        onlyCount: svOnlyCnt,
        fullRelCount: svFullRelCnt,
        monthlyByCat: svMonthlyByCat,
        composerRanked: mapToRanked(svCompFreq)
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
        records: enrichedRecords,
        recordCount: enrichedRecords.length,
        recMonthly
      }
    };
  }

  // -------------------------------------------------------------------------
  // 4) 総合（1P目）とデザイン・フォントを完全統一した共通コンポーネント群
  // -------------------------------------------------------------------------
  function drawKpiStrip(ctx, x, y, w, h, kpis, pal, isDark) {
    const n = kpis.length;
    if (!n) return;
    ctx.save();

    // 総合（1P目: 1600×900 = 960×540pt換算）と同一の項目間ギャップ・文字サイズ・行間・項目別アンダーバー
    const kpiGap = 12.0;
    const itemW = (w - kpiGap * (n - 1)) / n;
    const barH = 2.0;
    const barY = y + h - barH;

    kpis.forEach((k, idx) => {
      const cx = x + idx * (itemW + kpiGap);
      const itemColor = k.color || pal.headerBrandBar;
      const maxInnerW = itemW - 2;

      // 1行目：KPI項目ラベル（＋任意の右端ミニピル、総合の「歌枠回数 [計496曲]」と完全一致）
      ctx.font = '700 7.5px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = itemColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      let badgeOccupiedW = 0;
      if (k.topBadge) {
        ctx.save();
        ctx.font = '700 6.5px "Noto Sans JP", "Inter", sans-serif';
        const bw = Math.ceil(ctx.measureText(k.topBadge).width) + 8;
        const bx = cx + itemW - bw;
        roundRectPath(ctx, bx, y + 4.3, bw, 10.6, 2.5);
        ctx.fillStyle = hexToRgbaSafe(itemColor, isDark ? 0.22 : 0.14);
        ctx.fill();
        ctx.fillStyle = isDark ? '#fde68a' : itemColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(k.topBadge, bx + bw / 2, y + 9.7);
        ctx.restore();
        badgeOccupiedW = bw + 5;
      }
      ctx.fillText(truncText(ctx, k.label, maxInnerW - badgeOccupiedW), cx, y + 9.7);

      // 2行目：大数字 ＋ 小単位（総合の「510 回」「706.2 時間」と同一のフォント・サイズ・間隔）
      const parts = Array.isArray(k.parts) && k.parts.length
        ? k.parts
        : [{ num: String(k.num !== undefined ? k.num : (k.value || '')), unit: String(k.unit || '') }];

      let numPt = 16.8;
      let unitPt = 8.2;
      const measureParts = (np, up) => {
        let tot = 0;
        parts.forEach((pt, pi) => {
          if (pt.num) {
            ctx.font = `800 ${np}px "Inter", "Noto Sans JP", sans-serif`;
            tot += ctx.measureText(pt.num).width;
          }
          if (pt.unit) {
            if (pt.num) tot += 3.0;
            ctx.font = `700 ${up}px "Noto Sans JP", "Inter", sans-serif`;
            tot += ctx.measureText(pt.unit).width;
          }
          if (pi < parts.length - 1) tot += 3.4;
        });
        return tot;
      };
      const neededW = measureParts(numPt, unitPt);
      if (neededW > maxInnerW && neededW > 0) {
        const sc = Math.max(0.72, maxInnerW / neededW);
        numPt = Math.round(numPt * sc * 10) / 10;
        unitPt = Math.round(unitPt * sc * 10) / 10;
      }

      const baseLineY = y + 30.2;
      ctx.textBaseline = 'alphabetic';
      let curX = cx;
      parts.forEach((pt, pi) => {
        if (pt.num) {
          ctx.font = `800 ${numPt}px "Inter", "Noto Sans JP", sans-serif`;
          ctx.fillStyle = isDark ? '#f8fafc' : '#1e1c27';
          ctx.fillText(pt.num, curX, baseLineY);
          curX += ctx.measureText(pt.num).width;
        }
        if (pt.unit) {
          if (pt.num) curX += 3.0;
          ctx.font = `700 ${unitPt}px "Noto Sans JP", "Inter", sans-serif`;
          ctx.fillStyle = isDark ? '#cbd5e1' : '#64748b';
          ctx.fillText(pt.unit, curX, baseLineY - 0.3);
          curX += ctx.measureText(pt.unit).width;
        }
        if (pi < parts.length - 1) curX += 3.4;
      });

      // 3・4行目：2段サブテキスト（総合と同一の6.6pt・行間・下部余白）
      ctx.font = '500 6.6px "Noto Sans JP", "Inter", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.textMuted;
      if (k.sub1) {
        ctx.fillText(truncText(ctx, k.sub1, maxInnerW), cx, y + 40.8);
      }
      if (k.sub2) {
        ctx.fillText(truncText(ctx, k.sub2, maxInnerW), cx, y + 49.2);
      }

      // 項目ごとの個別アンダーバー（グラデーションではなく総合と同じ項目単位の分割カラーバー）
      roundRectPath(ctx, cx, barY, itemW, barH, 1.0);
      ctx.fillStyle = k.barColor || itemColor;
      ctx.fill();
    });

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

  // 総合（1P目）と同一デザインの月別棒グラフ（右上「合計：… / 月平均：…」ピル ＋ タイトル直下に件数付き凡例 ＋ 破線のみの平均線）
  function drawMonthlyBarChart(ctx, rect, opts, pal, isDark) {
    const { x, y, w, h } = rect;
    const {
      title, summaryPill, series, legendOrder, endMonth = 12, showAvg = true,
      isFloat = false, unit = ''
    } = opts;

    const activeSeries = (series || []).filter(sr => sr && Array.isArray(sr.values) && sr.values.some(v => Number(v) > 0));
    const drawSeries = activeSeries.length ? activeSeries : (series || []).slice(0, 1);

    const totals = Array(12).fill(0);
    drawSeries.forEach(sr => {
      for (let m = 0; m < 12; m++) totals[m] += Number(sr.values[m]) || 0;
    });
    const activeSum = totals.slice(0, endMonth).reduce((a, b) => a + b, 0);
    const avgVal = endMonth > 0 ? activeSum / endMonth : 0;

    const pillText = summaryPill !== undefined
      ? summaryPill
      : `合計：${isFloat ? activeSum.toFixed(1) : Math.round(activeSum)}${unit} / 月平均：${avgVal.toFixed(1)}${unit}`;

    drawSectionHeader(ctx, x, y, w, title, pillText, '', pal, isDark);

    // タイトル直下に「■ 朝 (97)  ■ 昼 (14)...」形式で左寄せ凡例を描画（総合1P目と完全一致）
    const legItems = (legendOrder || drawSeries.slice().reverse()).filter(sr => sr && Array.isArray(sr.values));
    let plotTop = y + 23;
    if (legItems.length >= 1) {
      ctx.save();
      let lx = x;
      const ly = y + 18.2;
      legItems.forEach(sr => {
        const srSum = sr.values.slice(0, endMonth).reduce((a, b) => a + (Number(b) || 0), 0);
        if (legItems.length > 2 && srSum <= 0) return;
        const valDisp = isFloat ? `${Math.round(srSum)}${unit}` : `${Math.round(srSum)}`;
        const lblTxt = `${sr.label} (${valDisp})`;
        ctx.font = '600 6.8px "Noto Sans JP", "Inter", sans-serif';
        const itemW = 7.5 + ctx.measureText(lblTxt).width + 6.5;
        if (lx + itemW > x + w + 2) return;

        roundRectPath(ctx, lx, ly - 2.8, 5.4, 5.4, 1.0);
        ctx.fillStyle = sr.color;
        ctx.fill();

        ctx.fillStyle = pal.textMuted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(lblTxt, lx + 7.2, ly + 0.1);
        lx += itemW;
      });
      ctx.restore();
      plotTop = y + 29.5;
    }

    const plotLeft = x + 2;
    const plotRight = x + w - 2;
    const plotBottom = y + h - 13.5;
    const plotW = Math.max(20, plotRight - plotLeft);
    const plotH = Math.max(20, plotBottom - plotTop);

    const rawMax = Math.max(0, ...totals.slice(0, endMonth));
    const yMax = niceAxisMax(rawMax * 1.13);

    ctx.save();
    // 総合（1P目）と同じスッキリした水平グリッド線（Y軸数値ノイズを省き各棒の上に数値を明記）
    const gridSteps = 4;
    for (let g = 0; g <= gridSteps; g++) {
      const py = plotBottom - (g / gridSteps) * plotH;
      ctx.strokeStyle = g === 0 ? pal.gridStrongLine : pal.rowLine;
      ctx.lineWidth = g === 0 ? 0.8 : 0.6;
      ctx.beginPath();
      ctx.moveTo(plotLeft, py);
      ctx.lineTo(plotRight, py);
      ctx.stroke();
    }

    const slotW = plotW / 12;
    const barW = Math.max(5, Math.min(20, slotW * 0.56));

    for (let m = 0; m < 12; m++) {
      const cx = plotLeft + (m + 0.5) * slotW;
      const bx = cx - barW / 2;
      const inRange = (m + 1) <= endMonth;

      if (inRange && totals[m] > 0) {
        const nonZeroMonthSeries = drawSeries.filter(sr => (Number(sr.values[m]) || 0) > 0);
        let curBottom = plotBottom;
        nonZeroMonthSeries.forEach(sr => {
          const v = Number(sr.values[m]) || 0;
          const bh = Math.max(1.2, (v / yMax) * plotH);
          const by = curBottom - bh;
          ctx.fillStyle = sr.color;
          ctx.fillRect(bx, by, barW, bh);
          curBottom = by;
        });

        ctx.font = '700 6.8px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = pal.textMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const valStr = isFloat ? String(Math.round(totals[m])) : String(Math.round(totals[m]));
        ctx.fillText(valStr, cx, Math.max(plotTop - 5, curBottom - 1.5));
      }

      ctx.font = inRange ? '600 7.0px "Noto Sans JP", "Inter", sans-serif' : '500 6.8px "Noto Sans JP", sans-serif';
      ctx.fillStyle = inRange ? pal.textMuted : hexToRgbaSafe(pal.textMuted, 0.4);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`${m + 1}月`, cx, plotBottom + 3);
    }

    // 種別シート（配信〜その他）の棒グラフには平均線を表示しない

    if (activeSum === 0) {
      ctx.font = '600 8.5px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('対象期間の記録なし', plotLeft + plotW / 2, plotTop + plotH / 2);
    }
    ctx.restore();
  }

  // 多カテゴリ（重複集計14種等）の2列凡例＆注記表示に対応したドーナツ構成比コンポーネント
  function drawDonutBreakdown(ctx, rect, title, rightPill, items, centerTop, centerMain, pal, isDark, extraOpts = null) {
    const { x, y, w, h } = rect;
    const subNote = (extraOpts && extraOpts.subNote) || '';
    const headH = drawSectionHeader(ctx, x, y, w, title, rightPill || '', subNote, pal, isDark);
    const bodyY = y + headH + 2;
    const bodyH = Math.max(24, h - headH - 3);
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

    const useTwoCols = valid.length > 7;
    const maxR = useTwoCols
      ? Math.min(bodyH * 0.40, w * 0.145, 36)
      : Math.min(bodyH * 0.43, w * 0.20, 44);
    const cx = x + maxR + 3;
    const cy = bodyY + bodyH / 2;
    const innerR = maxR * 0.60;

    let startAng = -Math.PI / 2;
    valid.forEach(it => {
      const sweep = (it.value / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, startAng, startAng + sweep);
      ctx.arc(cx, cy, innerR, startAng + sweep, startAng, true);
      ctx.closePath();
      ctx.fillStyle = it.color || '#9470dc';
      ctx.fill();
      startAng += sweep;
    });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (centerTop) {
      ctx.font = `600 ${useTwoCols ? 6.2 : 6.7}px "Noto Sans JP", "Inter", sans-serif`;
      ctx.fillStyle = pal.textMuted;
      ctx.fillText(centerTop, cx, cy - 4.8);
    }
    ctx.font = `800 ${useTwoCols ? 9.2 : 10.2}px "Inter", "Noto Sans JP", sans-serif`;
    ctx.fillStyle = pal.textMain;
    ctx.fillText(centerMain || String(total), cx, centerTop ? (cy + 4.5) : cy);

    const legX = cx + maxR + (useTwoCols ? 8 : 10);
    const legW = Math.max(40, x + w - legX);

    if (!useTwoCols) {
      const maxShow = Math.min(valid.length, Math.max(4, Math.floor(bodyH / 13.5)));
      const rowH = Math.min(15.5, bodyH / Math.max(1, maxShow));
      const startY = cy - (maxShow * rowH) / 2;

      valid.slice(0, maxShow).forEach((it, idx) => {
        const ry = startY + idx * rowH + rowH / 2;
        roundRectPath(ctx, legX, ry - 3.0, 6.0, 6.0, 1.3);
        ctx.fillStyle = it.color || '#9470dc';
        ctx.fill();

        const pct = Math.round((it.value / total) * 100);
        const valTxt = `${it.valueDisp || it.value} (${pct}%)`;
        ctx.font = '700 7.2px "Inter", "Noto Sans JP", sans-serif';
        const vw = ctx.measureText(valTxt).width;

        ctx.textAlign = 'right';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(valTxt, legX + legW, ry);

        ctx.textAlign = 'left';
        ctx.font = '600 7.4px "Noto Sans JP", "Inter", sans-serif';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(truncText(ctx, it.label, Math.max(18, legW - vw - 12)), legX + 8.8, ry);
      });
    } else {
      // 8種以上の全重複カテゴリを2列（最大16〜18種まで）に整然と全件表示
      const legCols = 2;
      const colGap = 7.0;
      const cW = (legW - colGap) / legCols;
      const maxRows = Math.max(4, Math.floor(bodyH / 11.2));
      const visible = valid.slice(0, legCols * maxRows);
      const rows = Math.max(1, Math.ceil(visible.length / legCols));
      const rowH = Math.min(14.2, bodyH / rows);
      const startY = cy - (rows * rowH) / 2;

      visible.forEach((it, idx) => {
        const cIdx = Math.floor(idx / rows);
        const rIdx = idx % rows;
        const cellX = legX + cIdx * (cW + colGap);
        const ry = startY + rIdx * rowH + rowH / 2;

        roundRectPath(ctx, cellX, ry - 2.6, 5.2, 5.2, 1.1);
        ctx.fillStyle = it.color || '#9470dc';
        ctx.fill();

        const pct = Math.round((it.value / total) * 100);
        const valTxt = cW >= 82 ? `${it.value} (${pct}%)` : `${it.value}`;
        ctx.font = '700 6.6px "Inter", "Noto Sans JP", sans-serif';
        const vw = ctx.measureText(valTxt).width;

        ctx.textAlign = 'right';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(valTxt, cellX + cW, ry);

        ctx.textAlign = 'left';
        ctx.font = '600 6.7px "Noto Sans JP", "Inter", sans-serif';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(truncText(ctx, it.label, Math.max(14, cW - vw - 9.5)), cellX + 7.2, ry);
      });
    }
    ctx.restore();
  }

  function drawRankedBarList(ctx, rect, title, rightPill, rows, opts, pal, isDark) {
    const { x, y, w, h } = rect;
    const accent = (opts && opts.accentHex) || pal.headerBrandBar;
    const headH = drawSectionHeader(ctx, x, y, w, title, rightPill || '', (opts && opts.subNote) || '', pal, isDark);
    const bodyY = y + headH + 2.0;
    const bodyH = Math.max(20, h - headH - 3.0);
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

    const minRowH = (opts && opts.compact) ? 14.5 : 16.8;
    const maxItems = Math.min(list.length, (opts && opts.maxItems) || Math.max(1, Math.floor(bodyH / minRowH)));
    const visible = list.slice(0, maxItems);
    const rowH = Math.min(23, bodyH / maxItems);

    let currentRank = 1;
    let groupIdx = 0;
    visible.forEach((r, idx) => {
      const ry = bodyY + idx * rowH;
      const midY = ry + rowH / 2;

      if (idx === 0 || String(r.tag || '') !== String(visible[idx - 1].tag || '')) {
        groupIdx = 0;
        currentRank = 1;
      } else {
        groupIdx += 1;
        if (Number(r.value) !== Number(visible[idx - 1].value)) {
          currentRank = groupIdx + 1;
        }
      }
      const rankNum = currentRank;
      ctx.font = '800 7.5px "Inter", sans-serif';
      ctx.fillStyle = rankNum === 1 ? '#d97706' : (rankNum === 2 ? '#64748b' : (rankNum === 3 ? '#b45309' : pal.textMuted));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rankNum), x + 7.0, midY + 0.2);

      ctx.font = '700 7.6px "Inter", "Noto Sans JP", sans-serif';
      const rightStr = String(r.valueText || r.value || '');
      const rw = ctx.measureText(rightStr).width;
      ctx.textAlign = 'right';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(rightStr, x + w - 2, midY + 0.2);

      let curLeft = x + 18.5;
      if (r.tag) {
        const pw = drawPillBadge(ctx, curLeft, midY - 4.8, 9.6, r.tag, r.color || accent, isDark, 6.5);
        curLeft += pw + 4;
      }

      const availTitleW = Math.max(20, x + w - rw - 8 - curLeft);
      ctx.textAlign = 'left';
      ctx.font = '700 7.8px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(truncText(ctx, r.label, availTitleW), curLeft, midY + 0.1);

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

  // スリムな複数列ランキング（棒グラフ・作曲者なし：「順位・タイトル・回数」のみで横幅を小さく3列配置）
  function drawCompactPlainRankingGrid(ctx, rect, title, totalUniqueCount, songs, opts, pal, isDark) {
    const { x, y, w, h } = rect;
    const list = songs || [];
    const fixedCols = (opts && opts.cols) || 3;
    const colGap = 14.0;
    const colW = (w - colGap * (fixedCols - 1)) / fixedCols;

    const probeBodyH = Math.max(24, h - 16.5);
    const rowsPerCol = Math.max(5, Math.min(10, Math.floor(probeBodyH / 15.0)));
    const cap = fixedCols * rowsPerCol;
    const visible = list.slice(0, cap);

    const pillTxt = totalUniqueCount > 0
      ? (visible.length < totalUniqueCount ? `上位${visible.length}曲 / 全${totalUniqueCount}曲` : `全${totalUniqueCount}曲`)
      : '';
    const showDebutBadge = !!(opts && opts.showDebutBadge);
    const debutLegendTxt = (showDebutBadge && visible.some(s => s && s.isDebut)) ? '当年LIVE初披露' : '';
    const headH = drawSectionHeader(ctx, x, y, w, title, pillTxt, '', pal, isDark, null, debutLegendTxt);
    const bodyY = y + headH + 2.0;
    const bodyH = Math.max(20, h - headH - 2.5);

    ctx.save();
    if (!visible.length) {
      ctx.font = '600 8.3px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((opts && opts.emptyText) || '対象期間の記録はありません', x + w / 2, bodyY + bodyH / 2);
      ctx.restore();
      return;
    }

    const activeCols = Math.min(fixedCols, Math.ceil(visible.length / rowsPerCol));
    const effRowsInFirstCol = Math.min(rowsPerCol, visible.length);
    const rowH = Math.min(19.5, bodyH / Math.max(1, effRowsInFirstCol));

    if (activeCols >= 2) {
      ctx.strokeStyle = pal.colDivider;
      ctx.lineWidth = 0.65;
      for (let c = 1; c < activeCols; c++) {
        const itemsInRightCol = Math.min(rowsPerCol, Math.max(0, visible.length - c * rowsPerCol));
        if (itemsInRightCol <= 0) continue;
        const dx = x + c * colW + (c - 0.5) * colGap;
        ctx.beginPath();
        ctx.moveTo(dx, bodyY);
        ctx.lineTo(dx, bodyY + rowsPerCol * rowH);
        ctx.stroke();
      }
    }

    const tiedRanks = [];
    list.forEach((sg, idx) => {
      if (idx === 0) {
        tiedRanks.push(1);
      } else if (Number(sg.count) === Number(list[idx - 1].count)) {
        tiedRanks.push(tiedRanks[idx - 1]);
      } else {
        tiedRanks.push(idx + 1);
      }
    });

    visible.forEach((sg, idx) => {
      const cIdx = Math.floor(idx / rowsPerCol);
      const rIdx = idx % rowsPerCol;
      const cx = x + cIdx * (colW + colGap);
      const ry = bodyY + rIdx * rowH;
      const midY = ry + rowH / 2;

      const rankNum = tiedRanks[idx];
      ctx.font = '800 7.3px "Inter", sans-serif';
      ctx.fillStyle = rankNum === 1 ? '#d97706' : (rankNum === 2 ? '#64748b' : (rankNum === 3 ? '#b45309' : pal.textMuted));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rankNum), cx + 6.8, midY + 0.2);

      const cntStr = `${sg.count}回`;
      ctx.font = '700 7.3px "Inter", "Noto Sans JP", sans-serif';
      const rw = ctx.measureText(cntStr).width;
      ctx.textAlign = 'right';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(cntStr, cx + colW - 1.5, midY + 0.2);

      let tx = cx + 16.5;
      if (showDebutBadge && sg.isDebut) {
        const badgeW = 10.6;
        const badgeH = 8.2;
        roundRectPath(ctx, tx, midY - badgeH / 2 + 0.1, badgeW, badgeH, 1.6);
        ctx.fillStyle = '#d97706';
        ctx.fill();
        ctx.font = '800 5.7px "Noto Sans JP", "Inter", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('初', tx + badgeW / 2, midY + 0.2);
        tx += badgeW + 3.2;
      }
      const availTitleW = Math.max(18, cx + colW - rw - 5.5 - tx);
      ctx.textAlign = 'left';
      ctx.font = '700 7.4px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(truncText(ctx, sg.title, availTitleW), tx, midY + 0.1);

      const nextInSameCol = (idx + 1 < visible.length) && (Math.floor((idx + 1) / rowsPerCol) === cIdx);
      if (nextInSameCol) {
        ctx.strokeStyle = pal.rowLine;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(cx, ry + rowH);
        ctx.lineTo(cx + colW, ry + rowH);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  function drawStreamHeatmapBox(ctx, rect, hmCount, pal, isDark) {
    const { x, y, w, h } = rect;
    const headH = drawSectionHeader(ctx, x, y, w, '時間帯 × 曜日 ヒートマップ', '単位：配信枠数', '', pal, isDark);
    const topY = y + headH + 3;
    const availH = Math.max(40, h - headH - 4);
    const labelW = 31;
    const sumW = 28;
    const colHeaderH = 13.5;
    const cellW = (w - labelW - sumW) / 7;
    const cellH = (availH - colHeaderH) / 6;

    let maxCell = 0;
    hmCount.forEach(row => row.forEach(v => { if (v > maxCell) maxCell = v; }));
    if (maxCell <= 0) maxCell = 1;

    ctx.save();
    DOW_MON_FIRST.forEach((dLbl, c) => {
      const cx = x + labelW + c * cellW + cellW / 2;
      ctx.font = '700 7.3px "Noto Sans JP", sans-serif';
      ctx.fillStyle = c === 5 ? '#0284c7' : (c === 6 ? '#e11d48' : pal.textMuted);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(dLbl, cx, topY + colHeaderH / 2);
    });
    ctx.font = '700 7.0px "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.textMuted;
    ctx.textAlign = 'right';
    ctx.fillText('計', x + w - 2, topY + colHeaderH / 2);

    TIME_BANDS.forEach((tb, r) => {
      const ry = topY + colHeaderH + r * cellH;
      const midY = ry + cellH / 2;

      ctx.font = '600 7.0px "Inter", monospace';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tb.label, x, midY);

      let rowSum = 0;
      for (let c = 0; c < 7; c++) {
        const val = hmCount[r][c] || 0;
        rowSum += val;
        const cx = x + labelW + c * cellW;
        const ratio = val > 0 ? Math.max(0.14, Math.min(1, val / maxCell)) : 0;

        roundRectPath(ctx, cx + 1.0, ry + 1.0, cellW - 2.0, cellH - 2.0, 1.8);
        if (val > 0) {
          ctx.fillStyle = hexToRgbaSafe('#9470dc', isDark ? (0.16 + ratio * 0.68) : (0.12 + ratio * 0.78));
          ctx.fill();
          ctx.font = '700 7.1px "Inter", sans-serif';
          ctx.fillStyle = (!isDark && ratio > 0.62) ? '#ffffff' : (isDark && ratio > 0.45 ? '#ffffff' : pal.textMain);
          ctx.textAlign = 'center';
          ctx.fillText(String(Math.round(val)), cx + cellW / 2, midY + 0.2);
        } else {
          ctx.fillStyle = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.025)';
          ctx.fill();
        }
      }

      ctx.font = '700 7.0px "Inter", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'right';
      ctx.fillText(String(Math.round(rowSum)), x + w - 2, midY + 0.2);
    });
    ctx.restore();
  }

  function drawMultiColumnItemGrid(ctx, rect, title, rightPill, items, opts, pal, isDark) {
    const { x, y, w, h } = rect;
    const accent = (opts && opts.accentHex) || pal.headerBrandBar;
    const totalCount = items.length;
    const headH = title
      ? drawSectionHeader(ctx, x, y, w, title, rightPill !== undefined ? rightPill : `全${totalCount}件`, (opts && opts.subNote) || '', pal, isDark, (opts && opts.dotLegend) || null)
      : 0;
    const bodyY = y + headH + (title ? 2.0 : 0);
    const bodyH = Math.max(20, h - headH - (title ? 2.5 : 0));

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
    const colGap = cols >= 6 ? 7.5 : (cols === 5 ? 9 : (cols === 4 ? 11 : 13));
    const colW = (w - colGap * (cols - 1)) / cols;
    const minRowH = (opts && opts.minRowH)
      ? Number(opts.minRowH)
      : ((opts && opts.withThumb) ? ((opts && opts.squareThumb) ? 28 : 26) : ((opts && opts.twoLine) ? 22 : (cols >= 5 ? 12.2 : 14.2)));
    const maxRowsPerCol = Math.max(1, Math.floor(bodyH / minRowH));
    const cap = cols * maxRowsPerCol;
    const visible = items.slice(0, cap);
    const overflow = totalCount - visible.length;
    if (overflow > 0 && visible.length > 0 && title) {
      const last = { ...visible[visible.length - 1] };
      last.extraNote = `+他${overflow}件`;
      visible[visible.length - 1] = last;
    }

    const usedRows = Math.max(1, Math.ceil(visible.length / cols));
    const rowH = Math.min((opts && opts.maxRowH) || 46, bodyH / usedRows);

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
        const thH = Math.max(16, Math.min(rowH - 4.0, (opts.squareThumb ? 34 : 31)));
        const thW = opts.squareThumb ? thH : Math.round(thH * (16 / 9));
        const thY = ry + (rowH - thH) / 2;
        drawThumbBox(ctx, it.thumbSrc, cx, thY, thW, thH, 1.6, it.thumbPos, isDark, it.color || accent, it.badge || '');
        tx = cx + thW + 5.5;
      }

      const availW = Math.max(24, cx + colW - tx);
      const isTwoLine = !!(opts && (opts.withThumb || opts.twoLine)) && rowH >= 21;

      if (isTwoLine) {
        const hasSub = !!String(it.sub || '').trim();
        const blockH = hasSub && rowH >= 30 ? 25.5 : 18.5;
        const topLineY = ry + Math.max(1.8, (rowH - blockH) / 2);
        let lx = tx;
        if (it.date) {
          ctx.font = '600 6.9px "Inter", "Noto Sans JP", sans-serif';
          ctx.fillStyle = pal.textMuted;
          ctx.textBaseline = 'middle';
          ctx.fillText(it.date, lx, topLineY + 4.5);
          lx += ctx.measureText(it.date).width + 4.5;
        }
        if (it.badge) {
          const pw = drawPillBadge(ctx, lx, topLineY - 0.2, 9.4, it.badge, it.color || accent, isDark, 6.4);
          lx += pw + 3.5;
        }
        if (it.linkedCount && it.linkedCount >= 2) {
          const lpw = drawStreamLinkPillBadge(ctx, lx, topLineY - 0.2, 9.4, it.linkedCount, isDark, 6.0);
          lx += lpw + 3.5;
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
        ctx.font = '700 7.7px "Noto Sans JP", "Inter", sans-serif';
        ctx.fillStyle = pal.textMain;
        ctx.textBaseline = 'top';
        if (hasSub && rowH >= 30) {
          ctx.fillText(truncText(ctx, it.title, availW), tx, titleY - 0.8);
          ctx.font = '500 6.8px "Noto Sans JP", "Inter", sans-serif';
          ctx.fillStyle = pal.textMuted;
          ctx.fillText(truncText(ctx, it.sub, availW), tx, titleY + 8.3);
        } else if (hasSub) {
          const tStr = truncText(ctx, it.title, availW * 0.68);
          ctx.fillText(tStr, tx, titleY);
          const tw = ctx.measureText(tStr).width;
          ctx.font = '500 6.8px "Noto Sans JP", "Inter", sans-serif';
          ctx.fillStyle = pal.textMuted;
          ctx.fillText(truncText(ctx, it.sub, Math.max(10, availW - tw - 4)), tx + tw + 3.5, titleY + 0.5);
        } else {
          ctx.fillText(truncText(ctx, it.title, availW), tx, titleY);
        }
      } else {
        const rTxt = it.extraNote
          ? (it.rightText ? `${it.rightText} (${it.extraNote})` : it.extraNote)
          : (it.rightText || '');
        let probeLeftW = 0;
        if (it.dotColor) probeLeftW += 7.2;
        if (it.date) {
          ctx.font = '600 6.8px "Inter", monospace';
          probeLeftW += ctx.measureText(it.date).width + 4.0;
        }
        const availAfterPrefix = Math.max(30, colW - probeLeftW);
        ctx.font = '600 6.6px "Inter", "Noto Sans JP", sans-serif';
        const rawRightW = rTxt ? ctx.measureText(rTxt).width : 0;
        ctx.font = '700 7.4px "Noto Sans JP", "Inter", sans-serif';
        const rawTitleW = ctx.measureText(String(it.title || '')).width;

        // 多人数コラボ等で右テキストが長く1行では曲名を圧迫する場合、行高があれば自動で2段に折り返して全員を省略せず表示
        const stackFullRight = !!(
          opts && opts.neverTruncateRight && rTxt && !it.badge && rowH >= 18.0 &&
          rawRightW > availAfterPrefix * 0.52 && (rawTitleW + rawRightW + 6 > availAfterPrefix)
        );

        if (stackFullRight) {
          const topY = ry + rowH * 0.32;
          const botSubY = ry + rowH * 0.74;
          let lx = tx;
          if (it.dotColor) {
            ctx.beginPath();
            ctx.arc(lx + 2.4, topY, 2.2, 0, Math.PI * 2);
            ctx.fillStyle = it.dotColor;
            ctx.fill();
            lx += 7.2;
          }
          if (it.date) {
            ctx.font = '600 6.7px "Inter", monospace';
            ctx.fillStyle = pal.textMuted;
            ctx.textBaseline = 'middle';
            ctx.fillText(it.date, lx, topY + 0.2);
            lx += ctx.measureText(it.date).width + 4.0;
          }
          ctx.font = '700 7.3px "Noto Sans JP", "Inter", sans-serif';
          ctx.fillStyle = pal.textMain;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(truncText(ctx, it.title, Math.max(20, cx + colW - lx)), lx, topY + 0.1);

          const maxSubW = Math.max(40, colW - 8.0);
          let subFp = 6.3;
          ctx.font = `600 ${subFp}px "Inter", "Noto Sans JP", sans-serif`;
          const subMeasured = ctx.measureText(rTxt).width;
          if (subMeasured > maxSubW && subMeasured > 0) {
            subFp = Math.max(5.1, Math.floor((maxSubW / subMeasured) * subFp * 10) / 10);
            ctx.font = `600 ${subFp}px "Inter", "Noto Sans JP", sans-serif`;
          }
          ctx.fillStyle = it.extraNote ? '#d97706' : pal.textMuted;
          ctx.textAlign = 'right';
          ctx.fillText(rTxt, cx + colW, botSubY);
          ctx.textAlign = 'left';
        } else {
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
            ctx.font = '600 6.8px "Inter", monospace';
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
          if (rTxt) {
            let rFp = 6.7;
            ctx.font = `600 ${rFp}px "Inter", "Noto Sans JP", sans-serif`;
            const maxAllowedRW = Math.max(24, (cx + colW - lx) - 42);
            const curRW = ctx.measureText(rTxt).width;
            if (opts && opts.neverTruncateRight && curRW > maxAllowedRW && curRW > 0) {
              rFp = Math.max(5.2, Math.floor((maxAllowedRW / curRW) * rFp * 10) / 10);
              ctx.font = `600 ${rFp}px "Inter", "Noto Sans JP", sans-serif`;
            }
            const drawRTxt = (opts && opts.neverTruncateRight) ? rTxt : truncText(ctx, rTxt, Math.max(24, (cx + colW - lx) * 0.58));
            rw = ctx.measureText(drawRTxt).width + 4.5;
            ctx.fillStyle = it.extraNote ? '#d97706' : pal.textMuted;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(drawRTxt, cx + colW, midY + 0.2);
            ctx.textAlign = 'left';
          }

          ctx.font = '700 7.4px "Noto Sans JP", "Inter", sans-serif';
          ctx.fillStyle = pal.textMain;
          ctx.textBaseline = 'middle';
          ctx.fillText(truncText(ctx, it.title, Math.max(14, cx + colW - rw - lx)), lx, midY + 0.1);
        }
      }

      if (rIdx < usedRows - 1) {
        ctx.strokeStyle = pal.rowLine;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(cx, ry + rowH);
        ctx.lineTo(cx + colW, ry + rowH);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 5) カテゴリ別シート（グラフ＋一覧・総合1P目と完全統一デザイン）レンダラー
  // -------------------------------------------------------------------------
  function drawSimpleReportHeader(ctx, widthPt, headerHPt, padX, year, endMonth, bracketTitle, pal, isDark) {
    const customVal = (domEl('calExpCustomTitleInput')?.value || '').trim();
    const reportWord = customVal || 'Report';
    const periodStr = endMonth < 12 ? `${year}年(1〜${endMonth}月)` : `${year}年`;
    const titleStr = bracketTitle ? `${periodStr} ${reportWord}【${bracketTitle}】` : `${periodStr} ${reportWord}`;

    ctx.save();
    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, widthPt, headerHPt);

    ctx.font = '700 13.0px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = isDark ? '#f8fafc' : '#241f38';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleStr, padX, headerHPt * 0.52);

    ctx.font = '700 7.2px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = isDark ? '#64748b' : '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText('YUKIMI ACTIVITY REPORT', widthPt - padX, headerHPt * 0.53);

    ctx.strokeStyle = pal.headerBorder;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(padX, headerHPt - 0.5);
    ctx.lineTo(widthPt - padX, headerHPt - 0.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawSubtleFooterDate(ctx, widthPt, heightPt, padX, pal, isDark) {
    const now = new Date();
    const ds = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
    ctx.save();
    ctx.strokeStyle = pal.sectionDivider;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(padX, heightPt - 11.5);
    ctx.lineTo(widthPt - padX, heightPt - 11.5);
    ctx.stroke();

    ctx.font = '500 6.8px "Inter", monospace';
    ctx.fillStyle = isDark ? '#64748b' : '#94a3b8';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(ds, widthPt - padX, heightPt - 1.8);
    ctx.restore();
  }

  // 「最も長く配信した日」（網掛け・囲み枠なしのフラット表示 ＋ リンク結合枠は代表タイトル＋リンクバッジで明示）
  function drawSingleBestDayBox(ctx, rect, bestDay, pal, isDark) {
    const { x, y, w, h } = rect;
    const rightPill = bestDay ? `合計：${formatHoursJa(bestDay.totalSeconds)} / ${bestDay.count}枠` : '';
    const headH = drawSectionHeader(ctx, x, y, w, '最も長く配信した日', rightPill, '', pal, isDark);
    const bodyY = y + headH + 2.0;
    const bodyH = Math.max(24, h - headH - 2.5);

    ctx.save();
    if (!bestDay) {
      ctx.font = '600 8.2px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('対象期間の配信データなし', x + w / 2, bodyY + bodyH / 2);
      ctx.restore();
      return;
    }

    const headerBandY = bodyY + 8.5;
    ctx.font = '800 9.6px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.textMain;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${bestDay.year}/${bestDay.dateDisp}`, x, headerBandY);

    ctx.font = '800 9.6px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = isDark ? '#d8b4fe' : '#6d28d9';
    ctx.textAlign = 'right';
    ctx.fillText(`${formatHoursJa(bestDay.totalSeconds)}（${bestDay.count}枠）`, x + w, headerBandY);
    ctx.textAlign = 'left';

    ctx.strokeStyle = pal.rowLine;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(x, bodyY + 17.5);
    ctx.lineTo(x + w, bodyY + 17.5);
    ctx.stroke();

    const listTopY = bodyY + 19.5;
    const remH = Math.max(12, bodyY + bodyH - listTopY - 1.0);
    const maxShow = Math.max(1, Math.min(bestDay.streams.length, Math.floor(remH / 12.2)));
    const lineH = Math.min(16.0, remH / maxShow);

    bestDay.streams.slice(0, maxShow).forEach((stItem, idx) => {
      const ry = listTopY + idx * lineH;
      const sy = ry + lineH / 2;
      const durTxt = formatExactShortDurJa(stItem.seconds);
      ctx.font = '600 6.9px "Inter", "Noto Sans JP", sans-serif';
      const dw = ctx.measureText(durTxt).width;
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(durTxt, x + w, sy);
      ctx.textAlign = 'left';

      let lx = x;
      if (stItem.isLinked && stItem.linkedCount >= 2) {
        const lpw = drawStreamLinkPillBadge(ctx, lx, sy - 4.6, 9.2, stItem.linkedCount, isDark, 6.0);
        lx += lpw + 4.0;
      } else {
        ctx.beginPath();
        ctx.arc(lx + 2.2, sy, 1.7, 0, Math.PI * 2);
        ctx.fillStyle = pal.textMuted;
        ctx.fill();
        lx += 6.8;
      }

      ctx.font = '600 7.4px "Noto Sans JP", "Inter", sans-serif';
      ctx.fillStyle = pal.textMain;
      const extraCnt = (idx === maxShow - 1 && bestDay.streams.length > maxShow)
        ? ` (+他${bestDay.streams.length - maxShow}枠)`
        : '';
      ctx.fillText(truncText(ctx, `${stItem.title}${extraCnt}`, Math.max(24, x + w - dw - 6.0 - lx)), lx, sy);

      if (idx < maxShow - 1) {
        ctx.strokeStyle = pal.rowLine;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(x, ry + lineH);
        ctx.lineTo(x + w, ry + lineH);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  function renderStreamingAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const st = ds.streaming;
    const p = ds.prev;
    const actPct = Math.round((st.activeDays / ds.calDays) * 100);
    const bestDay = st.maxDayObj;
    const avgH = Math.floor(st.avgSeconds / 3600);
    const avgM = Math.floor((st.avgSeconds % 3600) / 60);

    const kpis = [
      {
        label: '配信回数',
        color: KPI_LABEL_COLORS.purple,
        parts: [{ num: String(st.count), unit: '回' }],
        sub1: `月平均 ${(st.count / ds.endMonth).toFixed(1)}回 / 1日平均 ${(st.count / ds.calDays).toFixed(1)}回`,
        sub2: p ? formatDeltaText(st.count, p.streamCount, '回') : `リンク結合後の実配信枠数`
      },
      {
        label: '総配信時間',
        color: KPI_LABEL_COLORS.indigo,
        parts: [{ num: formatHours1(st.totalSeconds), unit: '時間' }],
        sub1: `月平均 ${(st.totalSeconds / 3600 / ds.endMonth).toFixed(1)}h / 1日平均 ${formatHoursJa(Math.round(st.totalSeconds / ds.calDays))}`,
        sub2: p ? formatDeltaText(st.totalSeconds / 3600, (p.streamSec || 0) / 3600, 'h', 1) : `計 ${formatHoursJa(st.totalSeconds)}`
      },
      {
        label: '1回あたり平均時間',
        color: KPI_LABEL_COLORS.teal,
        parts: avgH > 0
          ? [{ num: String(avgH), unit: '時間' }, { num: String(avgM).padStart(2, '0'), unit: '分' }]
          : [{ num: String(avgM), unit: '分' }],
        sub1: `時間換算 ${(st.avgSeconds / 3600).toFixed(1)}h / 枠`,
        sub2: `日換算 丸${(st.totalSeconds / 86400).toFixed(1)}日分 (${((st.totalSeconds / (ds.calDays * 86400)) * 100).toFixed(1)}%)`
      },
      {
        label: '配信活動日数',
        color: KPI_LABEL_COLORS.amber,
        parts: [{ num: String(st.activeDays), unit: `日 (${actPct}%)` }],
        sub1: `最長連続 ${st.maxStreak}日配信`,
        sub2: `配信日あたり平均 ${(st.count / Math.max(1, st.activeDays)).toFixed(1)}枠`
      },
      {
        label: '最も長く配信した日',
        color: KPI_LABEL_COLORS.rose,
        parts: bestDay
          ? [{ num: `${String(bestDay.month).padStart(2, '0')}/${String(bestDay.day).padStart(2, '0')}`, unit: `(${bestDay.dow})` }]
          : [{ num: '-', unit: '' }],
        sub1: bestDay ? `1日合計 ${formatHoursJa(bestDay.totalSeconds)}（計${bestDay.count}枠）` : '-',
        sub2: bestDay && bestDay.streams[0] ? truncText(ctx, bestDay.streams[0].title, 140) : ''
      }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 16;
    const todSeriesCnt = [
      { label: '深夜', color: ORIG_BAR_COLORS.todLate,    values: st.monthlyByTod['深夜'] },
      { label: '夜',   color: ORIG_BAR_COLORS.todNight,   values: st.monthlyByTod['夜'] },
      { label: '夕方', color: ORIG_BAR_COLORS.todEvening, values: st.monthlyByTod['夕方'] },
      { label: '昼',   color: ORIG_BAR_COLORS.todDay,     values: st.monthlyByTod['昼'] },
      { label: '朝',   color: ORIG_BAR_COLORS.todMorning, values: st.monthlyByTod['朝'] }
    ];
    const todLegendCnt = [todSeriesCnt[4], todSeriesCnt[3], todSeriesCnt[2], todSeriesCnt[1], todSeriesCnt[0]];

    const todSeriesHrs = [
      { label: '深夜', color: ORIG_BAR_COLORS.todLate,    values: st.monthlyHrsByTod['深夜'] },
      { label: '夜',   color: ORIG_BAR_COLORS.todNight,   values: st.monthlyHrsByTod['夜'] },
      { label: '夕方', color: ORIG_BAR_COLORS.todEvening, values: st.monthlyHrsByTod['夕方'] },
      { label: '昼',   color: ORIG_BAR_COLORS.todDay,     values: st.monthlyHrsByTod['昼'] },
      { label: '朝',   color: ORIG_BAR_COLORS.todMorning, values: st.monthlyHrsByTod['朝'] }
    ];
    const todLegendHrs = [todSeriesHrs[4], todSeriesHrs[3], todSeriesHrs[2], todSeriesHrs[1], todSeriesHrs[0]];

    // 重複する全カテゴリタグをすべてドーナツ＆2列凡例に収録
    const catDonutItems = st.allTagsRanked.map(t => ({
      label: t.name,
      value: t.count,
      color: resolveStreamTagColor(t.name)
    }));

    const topH = Math.round(bodyH * 0.37);
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;

    const tW1 = Math.round(contentW * 0.335);
    const tW2 = Math.round(contentW * 0.335);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 配信回数',
      series: todSeriesCnt,
      legendOrder: todLegendCnt,
      endMonth: ds.endMonth,
      showAvg,
      unit: '回'
    }, pal, isDark);

    drawMonthlyBarChart(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, {
      title: '月別 配信時間 (h)',
      series: todSeriesHrs,
      legendOrder: todLegendHrs,
      endMonth: ds.endMonth,
      showAvg,
      isFloat: true,
      unit: 'h'
    }, pal, isDark);

    drawDonutBreakdown(
      ctx,
      { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH },
      'カテゴリ構成比',
      `延べ${st.totalTagHits}件 / 全${st.count}枠`,
      catDonutItems,
      '延べ合計',
      `${st.totalTagHits}件`,
      pal,
      isDark,
      { subNote: `※複数カテゴリ重複集計のため合計値は配信枠数(${st.count}枠)と異なります` }
    );

    // 総合（1P目）と統一した上段・下段＆列間グリッド区切り線
    drawGridDividerLine(ctx, padX + tW1 + colGap / 2, bodyTop, padX + tW1 + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX + tW1 + tW2 + colGap * 1.5, bodyTop, padX + tW1 + tW2 + colGap * 1.5, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    const bW1 = Math.round(contentW * 0.335);
    const bW2 = Math.round(contentW * 0.325);
    const bW3 = contentW - bW1 - bW2 - colGap * 2;

    drawStreamHeatmapBox(ctx, { x: padX, y: botY, w: bW1, h: botH }, st.hmCount, pal, isDark);

    // 右列「年間 長時間配信 TOP」の1枠あたりの行高（longRowH）を基準に「年間 最短配信 TOP3」のサムネ・行高・下端を完全一致させる
    const topLongSlice = st.longest.slice(0, 8);
    const shortSlice = st.shortest.slice(0, 3);
    const gridHeaderOverhead = 16.7; // drawSectionHeader(14.2) + 上下余白(2.5)
    const refRowsForScale = Math.max(6, topLongSlice.length || 8);
    const longRowH = Math.min(46, Math.max(24, (botH - gridHeaderOverhead) / refRowsForScale));

    const shortRowsCount = Math.max(1, shortSlice.length);
    const shortBoxH = Math.min(Math.round(botH * 0.52), gridHeaderOverhead + shortRowsCount * longRowH);
    const shortBoxY = botY + botH - shortBoxH;
    const midSubDivY = shortBoxY - 5.2;
    const dayBoxH = Math.max(64, midSubDivY - 4.8 - botY);

    drawSingleBestDayBox(ctx, { x: padX + bW1 + colGap, y: botY, w: bW2, h: dayBoxH }, bestDay, pal, isDark);
    drawGridDividerLine(ctx, padX + bW1 + colGap, midSubDivY, padX + bW1 + colGap + bW2, midSubDivY, pal);

    const shortestTop3Items = shortSlice.map(s => ({
      date: `${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}`,
      badge: s.tags[0] || '配信',
      color: resolveStreamTagColor(s.tags[0]),
      linkedCount: s.isLinked ? s.linkedCount : 1,
      title: s.title,
      rightText: formatExactShortDurJa(s.seconds),
      thumbSrc: s.thumbSrc,
      thumbPos: s.thumbPos
    }));
    drawMultiColumnItemGrid(ctx, { x: padX + bW1 + colGap, y: shortBoxY, w: bW2, h: shortBoxH }, '年間 最短配信 TOP3', '上位3枠', shortestTop3Items, {
      cols: 1,
      withThumb: true,
      maxRowH: longRowH,
      accentHex: ORIG_BAR_COLORS.todNight
    }, pal, isDark);

    const topStreamItems = topLongSlice.map(s => ({
      date: `${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}`,
      badge: s.tags[0] || '配信',
      color: resolveStreamTagColor(s.tags[0]),
      linkedCount: s.isLinked ? s.linkedCount : 1,
      title: s.title,
      rightText: formatHoursJa(s.seconds),
      thumbSrc: s.thumbSrc,
      thumbPos: s.thumbPos
    }));
    drawMultiColumnItemGrid(ctx, { x: padX + bW1 + bW2 + colGap * 2, y: botY, w: bW3, h: botH }, '年間 長時間配信 TOP', `上位${topLongSlice.length}枠`, topStreamItems, {
      cols: 1,
      withThumb: true,
      maxRowH: longRowH,
      accentHex: '#5584d4'
    }, pal, isDark);

    drawGridDividerLine(ctx, padX + bW1 + colGap / 2, botY, padX + bW1 + colGap / 2, botY + botH, pal);
    drawGridDividerLine(ctx, padX + bW1 + bW2 + colGap * 1.5, botY, padX + bW1 + bW2 + colGap * 1.5, botY + botH, pal);
  }

  // 公演ごとのセットリスト楽曲を「/」区切りではなく個別の番号付き曲チップ（初披露ハイライト対応）として行割り付けするヘルパー
  function layoutConcertSongChips(ctx, songObjs, maxW, fontPt) {
    if (!songObjs || !songObjs.length) return [];
    const numPt = Math.round(fontPt * 0.88 * 10) / 10;
    const gapX = fontPt >= 6.8 ? 3.8 : 3.0;
    const padL = 3.6;
    const padR = 4.0;
    const numGap = 2.4;
    const debBadgeW = Math.round(fontPt * 1.48 * 10) / 10;
    const debGap = 2.2;

    const lines = [];
    let curLine = [];
    let curW = 0;

    songObjs.forEach((sg, idx) => {
      const numStr = String(idx + 1);
      ctx.font = `700 ${numPt}px "Inter", monospace`;
      const nw = Math.ceil(ctx.measureText(numStr).width);

      const isDeb = !!sg.isDebutHere;
      ctx.font = `${isDeb ? 700 : 600} ${fontPt}px "Noto Sans JP", "Inter", sans-serif`;
      const rawTw = Math.ceil(ctx.measureText(sg.title).width);

      const fixedInnerW = padL + nw + numGap + (isDeb ? (debBadgeW + debGap) : 0) + padR;
      const chipW = Math.min(maxW, fixedInnerW + rawTw);
      const availTitleW = Math.max(10, chipW - fixedInnerW);

      const chipItem = {
        trackNo: numStr,
        title: sg.title,
        isDebut: isDeb,
        chipW,
        numW: nw,
        debBadgeW: isDeb ? debBadgeW : 0,
        availTitleW,
        padL,
        numGap,
        debGap
      };

      const nextW = curLine.length === 0 ? chipW : (curW + gapX + chipW);
      if (curLine.length === 0 || nextW <= maxW) {
        curLine.push(chipItem);
        curW = nextW;
      } else {
        lines.push(curLine);
        curLine = [chipItem];
        curW = chipW;
      }
    });

    if (curLine.length > 0) lines.push(curLine);
    return lines;
  }

  function drawSingleSongChip(ctx, x, y, chipH, chip, fontPt, pal, isDark) {
    const midY = y + chipH / 2;
    const numPt = Math.round(fontPt * 0.88 * 10) / 10;

    roundRectPath(ctx, x, y, chip.chipW, chipH, 2.2);
    if (chip.isDebut) {
      ctx.fillStyle = isDark ? 'rgba(245, 158, 11, 0.19)' : '#fffbeb';
      ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(251, 191, 36, 0.56)' : '#f59e0b';
      ctx.lineWidth = 0.75;
      ctx.stroke();
    } else {
      ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.055)' : '#f4f5f9';
      ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.13)' : '#d9dee8';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }

    let curX = x + chip.padL;
    ctx.font = `700 ${numPt}px "Inter", monospace`;
    ctx.fillStyle = chip.isDebut
      ? (isDark ? '#fcd34d' : '#b45309')
      : (isDark ? '#c4b5fd' : '#7c5cc4');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(chip.trackNo, curX, midY + 0.2);
    curX += chip.numW + chip.numGap;

    if (chip.isDebut && chip.debBadgeW > 0) {
      const bh = Math.min(chipH - 2.2, Math.max(6.8, fontPt + 1.5));
      roundRectPath(ctx, curX, midY - bh / 2 + 0.1, chip.debBadgeW, bh, 1.5);
      ctx.fillStyle = '#d97706';
      ctx.fill();
      ctx.font = `800 ${Math.max(5.0, Math.round(fontPt * 0.80 * 10) / 10)}px "Noto Sans JP", "Inter", sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText('初', curX + chip.debBadgeW / 2, midY + 0.2);
      ctx.textAlign = 'left';
      curX += chip.debBadgeW + chip.debGap;
    }

    ctx.font = `${chip.isDebut ? 700 : 600} ${fontPt}px "Noto Sans JP", "Inter", sans-serif`;
    ctx.fillStyle = chip.isDebut
      ? (isDark ? '#fde68a' : '#92400e')
      : (isDark ? '#e2e8f0' : '#1e293b');
    ctx.fillText(truncText(ctx, chip.title, chip.availTitleW), curX, midY + 0.15);
  }

  // LIVE公演別セットリスト全幅セクション（「/」区切りを廃止し、曲ごとの番号付きチップ＋初披露ハイライト＋曲数に応じた行高自動配分）
  function drawLiveSetlistFullSection(ctx, rect, sessions, pal, isDark) {
    const { x, y, w, h } = rect;
    const n = sessions.length;
    const hasAnyDebut = sessions.some(ss => (ss.orderedSongs || []).some(sg => sg && sg.isDebutHere));
    const headH = drawSectionHeader(
      ctx, x, y, w,
      'LIVE公演別 セットリスト一覧',
      `全${n}公演`,
      '',
      pal, isDark, null,
      hasAnyDebut ? 'LIVE初披露曲' : ''
    );
    const bodyY = y + headH + 3.0;
    const bodyH = Math.max(24, h - headH - 3.5);

    ctx.save();
    if (!n) {
      ctx.font = '600 8.5px "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('この年のLIVEセットリスト記録はありません', x + w / 2, bodyY + bodyH / 2);
      ctx.restore();
      return;
    }

    const cols = n <= 1 ? 1 : (n <= 4 ? 2 : (n <= 6 ? 2 : (n <= 15 ? 3 : 4)));
    const maxRowsCap = Math.max(1, Math.floor(bodyH / 26));
    const visible = sessions.slice(0, cols * maxRowsCap);
    const rows = Math.max(1, Math.ceil(visible.length / cols));
    const colGap = cols >= 4 ? 10.0 : 13.5;
    const colW = (w - colGap * (cols - 1)) / cols;

    // 1〜4公演の少公演年はゆとりある2列（または3列）番号付きトラックバー表示
    if (n <= 4) {
      const rowGap = 8.0;
      const cellH = (bodyH - rowGap * (rows - 1)) / rows;
      const usedCols = Math.min(cols, visible.length);

      if (usedCols >= 2) {
        ctx.strokeStyle = pal.colDivider;
        ctx.lineWidth = 0.65;
        for (let c = 1; c < usedCols; c++) {
          const dx = x + c * colW + (c - 0.5) * colGap;
          ctx.beginPath();
          ctx.moveTo(dx, bodyY);
          ctx.lineTo(dx, bodyY + rows * cellH + Math.max(0, rows - 1) * rowGap);
          ctx.stroke();
        }
      }

      visible.forEach((ss, idx) => {
        const cIdx = idx % cols;
        const rIdx = Math.floor(idx / cols);
        const cx = x + cIdx * (colW + colGap);
        const cy = bodyY + rIdx * (cellH + rowGap);
        const songObjs = ss.orderedSongs || [];
        const bCol = ss.bucket === 'LIVE(solo)' ? ORIG_BAR_COLORS.utawaku : (ss.bucket === 'LIVE(Guest)' ? '#3fa87a' : '#4e8ec4');
        const dStr = ss.dateOnly.slice(5);

        const hdrBoxH = cellH >= 95 ? 26.0 : 15.5;
        roundRectPath(ctx, cx, cy, colW, hdrBoxH, 2.5);
        ctx.fillStyle = hexToRgbaSafe(bCol, isDark ? 0.14 : 0.065);
        ctx.fill();
        roundRectPath(ctx, cx, cy, 2.6, hdrBoxH, 1.2);
        ctx.fillStyle = bCol;
        ctx.fill();

        if (hdrBoxH >= 24) {
          const topMidY = cy + 6.8;
          ctx.font = '700 6.9px "Inter", monospace';
          ctx.fillStyle = pal.textMuted;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(dStr, cx + 7.0, topMidY);
          const dw = ctx.measureText(dStr).width;
          drawPillBadge(ctx, cx + 7.0 + dw + 4.5, topMidY - 4.6, 9.2, ss.bucket, bCol, isDark, 6.2);

          ctx.font = '700 7.1px "Inter", "Noto Sans JP", sans-serif';
          ctx.fillStyle = pal.textMuted;
          ctx.textAlign = 'right';
          ctx.fillText(`${ss.songCount}曲`, cx + colW - 5.5, topMidY);
          ctx.textAlign = 'left';

          ctx.font = '800 9.5px "Noto Sans JP", "Inter", sans-serif';
          ctx.fillStyle = pal.textMain;
          ctx.fillText(truncText(ctx, ss.title, colW - 13), cx + 7.0, cy + 18.5);
        } else {
          const midY = cy + hdrBoxH / 2 + 0.1;
          let lx = cx + 6.5;
          ctx.font = '700 6.8px "Inter", monospace';
          ctx.fillStyle = pal.textMuted;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(dStr, lx, midY);
          lx += ctx.measureText(dStr).width + 4.0;
          const pw = drawPillBadge(ctx, lx, midY - 4.4, 8.8, ss.bucket.replace(/^LIVE\(|\)$/g, ''), bCol, isDark, 6.0);
          lx += pw + 4.5;

          const cntTxt = `${ss.songCount}曲`;
          ctx.font = '700 6.9px "Inter", "Noto Sans JP", sans-serif';
          const cw = ctx.measureText(cntTxt).width;
          ctx.fillStyle = pal.textMuted;
          ctx.textAlign = 'right';
          ctx.fillText(cntTxt, cx + colW - 5.0, midY);
          ctx.textAlign = 'left';

          ctx.font = '800 8.8px "Noto Sans JP", "Inter", sans-serif';
          ctx.fillStyle = pal.textMain;
          ctx.fillText(truncText(ctx, ss.title, Math.max(20, cx + colW - cw - 8.5 - lx)), lx, midY);
        }

        const songTopY = cy + hdrBoxH + 4.0;
        const availSongH = Math.max(12, cy + cellH - songTopY - 2.0);
        if (songObjs.length > 0) {
          const subCols = (cols === 1 && songObjs.length > 10) ? 3 : 2;
          const subRows = Math.max(1, Math.ceil(songObjs.length / subCols));
          const sGapX = 6.5;
          const sGapY = 2.6;
          const sColW = (colW - sGapX * (subCols - 1)) / subCols;
          const sRowH = Math.min(15.5, Math.max(9.5, (availSongH - sGapY * (subRows - 1)) / subRows));
          const fp = sRowH >= 13.5 ? 7.2 : 6.7;

          songObjs.forEach((sg, si) => {
            const sc = Math.floor(si / subRows);
            const sr = si % subRows;
            const sx = cx + sc * (sColW + sGapX);
            const sy = songTopY + sr * (sRowH + sGapY);
            const numStr = String(si + 1).padStart(2, '0');
            ctx.font = `700 ${Math.round(fp * 0.88 * 10) / 10}px "Inter", monospace`;
            const nw = Math.ceil(ctx.measureText(numStr).width);
            const isDeb = !!sg.isDebutHere;
            const debW = isDeb ? 10.6 : 0;
            const padL = 4.5;
            const numGap = 3.2;
            const debGap = 2.8;
            const availTw = Math.max(16, sColW - padL - nw - numGap - (isDeb ? (debW + debGap) : 0) - 4.5);

            drawSingleSongChip(ctx, sx, sy, sRowH, {
              trackNo: numStr,
              title: sg.title,
              isDebut: isDeb,
              chipW: sColW,
              numW: nw,
              debBadgeW: debW,
              availTitleW: availTw,
              padL,
              numGap,
              debGap
            }, fp, pal, isDark);
          });
        }
      });
      ctx.restore();
      return;
    }

    // 5公演以上：各行の最大チップ段数に応じて行高を動的に配分し、全曲を番号付き曲チップでくっきり表示
    const hdrBoxH = rows >= 5 ? 13.6 : (rows === 4 ? 14.6 : 15.8);
    const titlePt = rows >= 5 ? 8.3 : (rows === 4 ? 8.6 : 9.0);
    const baseRowGap = rows >= 5 ? 3.8 : (rows === 4 ? 5.0 : 6.5);
    const chipAreaW = colW - 2.0;

    const candFonts = n <= 6 ? [7.4, 7.1, 6.8, 6.5, 6.2] : [6.7, 6.5, 6.2, 5.9, 5.6, 5.3];
    let chosenFp = candFonts[candFonts.length - 1];
    let chosenChipH = chosenFp + 3.2;
    let chosenChipGapY = 1.7;
    let chosenLayouts = [];
    let chosenRowHeights = [];

    for (let fi = 0; fi < candFonts.length; fi++) {
      const fp = candFonts[fi];
      const chipH = fp + (fp >= 6.8 ? 3.7 : 3.2);
      const chipGapY = fp >= 6.8 ? 2.2 : 1.7;
      const layouts = visible.map(ss => layoutConcertSongChips(ctx, ss.orderedSongs || [], chipAreaW, fp));
      const rowHeights = [];
      for (let r = 0; r < rows; r++) {
        let maxLines = 1;
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (idx < layouts.length) {
            maxLines = Math.max(maxLines, layouts[idx].length);
          }
        }
        const rh = hdrBoxH + 2.4 + maxLines * chipH + Math.max(0, maxLines - 1) * chipGapY + 1.2;
        rowHeights.push(rh);
      }
      const totalH = rowHeights.reduce((a, b) => a + b, 0) + Math.max(0, rows - 1) * baseRowGap;
      chosenFp = fp;
      chosenChipH = chipH;
      chosenChipGapY = chipGapY;
      chosenLayouts = layouts;
      chosenRowHeights = rowHeights;
      if (totalH <= bodyH) break;
    }

    // 縦に余白がある場合は行間ギャップに適度に配分し、万一溢れる場合は比率縮小して収める
    const sumRowH = chosenRowHeights.reduce((a, b) => a + b, 0);
    let effRowGap = baseRowGap;
    if (sumRowH + Math.max(0, rows - 1) * baseRowGap < bodyH && rows > 1) {
      const spare = bodyH - (sumRowH + (rows - 1) * baseRowGap);
      effRowGap = Math.min(baseRowGap + 5.0, baseRowGap + spare / rows);
    } else if (sumRowH + Math.max(0, rows - 1) * baseRowGap > bodyH) {
      const availForRows = Math.max(rows * (hdrBoxH + 12), bodyH - Math.max(0, rows - 1) * 2.5);
      effRowGap = rows > 1 ? Math.min(baseRowGap, (bodyH - availForRows) / (rows - 1)) : 0;
      const scaleK = availForRows / Math.max(1, sumRowH);
      chosenRowHeights = chosenRowHeights.map(rh => rh * scaleK);
    }

    const rowTopYs = [];
    let accY = bodyY;
    for (let r = 0; r < rows; r++) {
      rowTopYs.push(accY);
      accY += chosenRowHeights[r] + effRowGap;
    }

    const usedCols = Math.min(cols, visible.length);
    if (usedCols >= 2) {
      ctx.strokeStyle = pal.colDivider;
      ctx.lineWidth = 0.65;
      for (let c = 1; c < usedCols; c++) {
        const lastRowWithCol = Math.floor((visible.length - 1 - c) / cols);
        if (lastRowWithCol < 0) continue;
        const dx = x + c * colW + (c - 0.5) * colGap;
        const endY = rowTopYs[lastRowWithCol] + chosenRowHeights[lastRowWithCol];
        ctx.beginPath();
        ctx.moveTo(dx, bodyY);
        ctx.lineTo(dx, endY);
        ctx.stroke();
      }
    }

    const chipGapX = chosenFp >= 6.8 ? 3.8 : 3.0;

    visible.forEach((ss, idx) => {
      const cIdx = idx % cols;
      const rIdx = Math.floor(idx / cols);
      const cx = x + cIdx * (colW + colGap);
      const cy = rowTopYs[rIdx];
      const cellH = chosenRowHeights[rIdx];

      const bCol = ss.bucket === 'LIVE(solo)' ? ORIG_BAR_COLORS.utawaku : (ss.bucket === 'LIVE(Guest)' ? '#3fa87a' : '#4e8ec4');
      const dStr = ss.dateOnly.slice(5);
      const overflowNote = (idx === visible.length - 1 && n > visible.length) ? ` (+他${n - visible.length}公演)` : '';
      const cntTxt = `${ss.songCount}曲${overflowNote}`;

      // 公演タイトル帯（背景ティント＋左アクセントバー＋大きめ太字）
      roundRectPath(ctx, cx, cy, colW, hdrBoxH, 2.2);
      ctx.fillStyle = hexToRgbaSafe(bCol, isDark ? 0.14 : 0.065);
      ctx.fill();
      roundRectPath(ctx, cx, cy, 2.5, hdrBoxH, 1.1);
      ctx.fillStyle = bCol;
      ctx.fill();

      const hdrMidY = cy + hdrBoxH / 2 + 0.1;
      let lx = cx + 6.0;
      ctx.font = '700 6.7px "Inter", monospace';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(dStr, lx, hdrMidY);
      lx += ctx.measureText(dStr).width + 3.5;

      const shortBadge = ss.bucket.replace(/^LIVE\(|\)$/g, '');
      const pw = drawPillBadge(ctx, lx, hdrMidY - 4.3, 8.6, shortBadge, bCol, isDark, 5.9);
      lx += pw + 4.2;

      ctx.font = '700 6.7px "Inter", "Noto Sans JP", sans-serif';
      const cw = ctx.measureText(cntTxt).width;
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'right';
      ctx.fillText(cntTxt, cx + colW - 4.5, hdrMidY);
      ctx.textAlign = 'left';

      ctx.font = `800 ${titlePt}px "Noto Sans JP", "Inter", sans-serif`;
      ctx.fillStyle = pal.textMain;
      ctx.fillText(truncText(ctx, ss.title, Math.max(20, cx + colW - cw - 8.5 - lx)), lx, hdrMidY);

      // 曲ごとの番号付きチップ描画（初披露曲はアンバー色＋「初」バッジで強調）
      const chipLines = chosenLayouts[idx] || [];
      const songTopY = cy + hdrBoxH + 2.4;
      const availSongH = Math.max(chosenChipH, cellH - hdrBoxH - 2.8);
      const maxAllowedLines = Math.max(1, Math.floor((availSongH + 1.2) / (chosenChipH + chosenChipGapY)));

      chipLines.slice(0, maxAllowedLines).forEach((lineChips, li) => {
        const ly = songTopY + li * (chosenChipH + chosenChipGapY);
        let chipX = cx + 1.0;
        lineChips.forEach(chip => {
          drawSingleSongChip(ctx, chipX, ly, chosenChipH, chip, chosenFp, pal, isDark);
          chipX += chip.chipW + chipGapX;
        });
      });
    });

    ctx.restore();
  }

  function renderSingingStreamAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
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
      {
        label: '歌枠・カラオケ回数',
        color: KPI_LABEL_COLORS.amber,
        topBadge: `計${sl.rowsCount}曲`,
        parts: [{ num: String(sl.sessionCount), unit: '回' }],
        sub1: `月平均 ${(sl.sessionCount / ds.endMonth).toFixed(1)}回 / 約${sl.sessionCount ? (ds.calDays / sl.sessionCount).toFixed(1) : '-'}日に1回`,
        sub2: `歌枠 ${utaSessCnt}回 / カラオケ ${karaSessCnt}回`
      },
      {
        label: '総歌唱曲数（延べ）',
        color: KPI_LABEL_COLORS.purple,
        parts: [{ num: String(sl.rowsCount), unit: '曲' }],
        sub1: `月平均 ${(sl.rowsCount / ds.endMonth).toFixed(1)}曲`,
        sub2: p ? formatDeltaText(sl.rowsCount, p.slStreamSongCount, '曲') : `歌枠 ${utaSongCnt}曲 / カラオケ ${karaSongCnt}曲`
      },
      {
        label: 'ユニーク楽曲数',
        color: KPI_LABEL_COLORS.indigo,
        parts: [{ num: String(sl.uniqueCount), unit: '曲' }],
        sub1: `平均リピート ${sl.uniqueCount ? (sl.rowsCount / sl.uniqueCount).toFixed(2) : '0'}回`,
        sub2: p ? formatDeltaText(sl.uniqueCount, p.slStreamUniqCount, '曲') : '重複を除いた年間歌唱曲数'
      },
      {
        label: '歌枠 初披露楽曲',
        color: KPI_LABEL_COLORS.rose,
        parts: [{ num: String(sl.debutCount), unit: '曲' }],
        sub1: `年間レパートリーの ${debutPct}%`,
        sub2: '過去年から初めて歌った楽曲数'
      },
      {
        label: '1枠あたり平均曲数',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: avgPerSess, unit: '曲' }],
        sub1: `フル歌唱 ${sl.rowsCount - sl.oneChorusCount}曲`,
        sub2: `ワンコーラス ${sl.oneChorusCount}曲`
      }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 16;
    const sessSeries = [
      { label: '歌枠',     color: ORIG_BAR_COLORS.utawaku, values: sl.monthlySessByBucket['歌枠'] },
      { label: 'カラオケ', color: ORIG_BAR_COLORS.karaoke, values: sl.monthlySessByBucket['カラオケ'] }
    ];

    // 上段：左＝月別 歌枠数 ／ 右＝最多歌唱曲ランキング（3列スリム表示：順位・タイトル・回数）
    const topH = Math.round(bodyH * 0.33);
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;
    const tWLeft = Math.round(contentW * 0.35);
    const tWRight = contentW - tWLeft - colGap;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tWLeft, h: topH }, {
      title: '月別 歌枠数',
      series: sessSeries,
      legendOrder: sessSeries,
      endMonth: ds.endMonth,
      showAvg,
      unit: '回'
    }, pal, isDark);

    drawCompactPlainRankingGrid(
      ctx,
      { x: padX + tWLeft + colGap, y: bodyTop, w: tWRight, h: topH },
      '歌枠・カラオケ 最多歌唱曲ランキング',
      sl.uniqueCount,
      sl.uniqueSongs,
      { cols: 3, emptyText: 'この年の歌枠・カラオケ記録はありません' },
      pal,
      isDark
    );

    drawGridDividerLine(ctx, padX + tWLeft + colGap / 2, bodyTop, padX + tWLeft + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    // 下段（横幅100%全幅）：歌枠・カラオケ 一覧（各枠のセトリ曲目プレビューは出さず、日付・種別・配信タイトル・曲数のみすっきり一覧表示）
    const sortedSess = sl.sessions.slice().sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    const sCnt = sortedSess.length;
    const sessCols = sCnt <= 24 ? 2 : (sCnt <= 45 ? 3 : (sCnt <= 76 ? 4 : (sCnt <= 110 ? 5 : 6)));
    const sessItems = sortedSess.map(ss => ({
      date: ss.dateOnly.slice(5),
      dotColor: ss.bucket === 'カラオケ' ? ORIG_BAR_COLORS.karaoke : ORIG_BAR_COLORS.utawaku,
      title: ss.title,
      sub: '',
      rightText: `${ss.songCount}曲`
    }));
    const singingDotLegend = [
      { color: ORIG_BAR_COLORS.utawaku, label: '歌枠' },
      { color: ORIG_BAR_COLORS.karaoke, label: 'カラオケ' }
    ];
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, '歌枠・カラオケ 一覧', `全${sl.sessionCount}枠`, sessItems, {
      cols: sessCols,
      dotLegend: singingDotLegend,
      twoLine: false,
      maxRowH: 21,
      minRowH: sessCols >= 5 ? 11.8 : 13.4,
      accentHex: ORIG_BAR_COLORS.utawaku,
      emptyText: 'この年の歌枠・カラオケ記録はありません'
    }, pal, isDark);
  }

  function renderSingingLiveAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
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
      {
        label: '年間 LIVE公演数',
        color: KPI_LABEL_COLORS.violet,
        topBadge: `計${sl.rowsCount}曲`,
        parts: [{ num: String(sl.sessionCount), unit: '公演' }],
        sub1: `solo ${soloSessCnt} / Comp ${compSessCnt} / Guest ${guestSessCnt}`,
        sub2: p ? formatDeltaText(sl.sessionCount, p.slLiveSessCount, '公演') : 'セットリスト登録済みのLIVE公演'
      },
      {
        label: 'LIVE総披露曲数',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(sl.rowsCount), unit: '曲' }],
        sub1: `solo ${soloSongCnt}曲 / Comp・Guest ${compSongCnt + guestSongCnt}曲`,
        sub2: p ? formatDeltaText(sl.rowsCount, p.slLiveSongCount, '曲') : `月平均 ${(sl.rowsCount / ds.endMonth).toFixed(1)}曲`
      },
      {
        label: 'LIVEユニーク楽曲数',
        color: KPI_LABEL_COLORS.indigo,
        parts: [{ num: String(sl.uniqueCount), unit: '曲' }],
        sub1: `平均披露 ${sl.uniqueCount ? (sl.rowsCount / sl.uniqueCount).toFixed(2) : '0'}回`,
        sub2: p ? formatDeltaText(sl.uniqueCount, p.slLiveUniqCount, '曲') : '重複を除いたLIVE披露曲数'
      },
      {
        label: 'LIVE初披露楽曲',
        color: KPI_LABEL_COLORS.amber,
        parts: [{ num: String(sl.debutCount), unit: '曲' }],
        sub1: `当年LIVEレパートリーの ${sl.uniqueCount ? Math.round((sl.debutCount / sl.uniqueCount) * 100) : 0}%`,
        sub2: '過去LIVEから初めて披露した楽曲'
      },
      {
        label: '1公演あたり平均曲数',
        color: KPI_LABEL_COLORS.teal,
        parts: [{ num: avgPerSess, unit: '曲' }],
        sub1: sl.collabRanked.length ? `LIVE共演歌唱 ${sl.collabRanked.length}名` : 'ソロ歌唱中心',
        sub2: sl.collabRanked[0] ? `最多共演: ${sl.collabRanked[0].name} (${sl.collabRanked[0].count}曲)` : `全${sl.sessionCount}公演平均`
      }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 16;
    const sessSeries = [
      { label: 'solo',  color: ORIG_BAR_COLORS.utawaku,    values: sl.monthlySessByBucket['LIVE(solo)'] },
      { label: 'Comp',  color: ORIG_BAR_COLORS.collabBlue, values: sl.monthlySessByBucket['LIVE(Comp)'] },
      { label: 'Guest', color: ORIG_BAR_COLORS.liveGuest,  values: sl.monthlySessByBucket['LIVE(Guest)'] }
    ];

    // 上段：左＝月別 LIVE公演数 ／ 右＝年間 LIVE最多披露曲ランキング（3列スリム表示＋初披露マーク付き）
    const topH = Math.round(bodyH * 0.295);
    const midDivY = bodyTop + topH + 4.8;
    const botY = midDivY + 5.8;
    const botH = bodyTop + bodyH - botY;
    const tWLeft = Math.round(contentW * 0.35);
    const tWRight = contentW - tWLeft - colGap;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tWLeft, h: topH }, {
      title: '月別 LIVE公演数',
      series: sessSeries,
      legendOrder: sessSeries,
      endMonth: ds.endMonth,
      showAvg: false,
      unit: '公演'
    }, pal, isDark);

    drawCompactPlainRankingGrid(
      ctx,
      { x: padX + tWLeft + colGap, y: bodyTop, w: tWRight, h: topH },
      '年間 LIVE最多披露曲ランキング',
      sl.uniqueCount,
      sl.uniqueSongs,
      { cols: 3, showDebutBadge: true, emptyText: 'この年のLIVE記録はありません' },
      pal,
      isDark
    );

    drawGridDividerLine(ctx, padX + tWLeft + colGap / 2, bodyTop, padX + tWLeft + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    // 下段（横幅100%全幅）：LIVE公演別 セットリスト一覧（各公演のセットリスト曲を可能な限り全曲表示）
    drawLiveSetlistFullSection(ctx, { x: padX, y: botY, w: contentW, h: botH }, sl.sessions, pal, isDark);
  }

  function renderEventAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const ev = ds.event;
    const p = ds.prev;

    const liveCnt = ev.items.filter(e => /live|ライブ|ワンマン|ツアー|対バン|フェス/i.test(e.type)).length;
    const relEvCnt = ev.items.filter(e => /リリイベ|リリース/i.test(e.type)).length;
    const otherEvCnt = Math.max(0, ev.count - liveCnt - relEvCnt);

    const kpis = [
      {
        label: 'イベント',
        color: KPI_LABEL_COLORS.rose,
        parts: [{ num: String(ev.count), unit: '回' }],
        sub1: `月平均 ${(ev.count / ds.endMonth).toFixed(1)}回`,
        sub2: p ? formatDeltaText(ev.count, p.eventCount, '回') : ev.typeRanked.slice(0, 3).map(t => `${t.name} ${t.count}`).join(' / ')
      },
      {
        label: 'LIVE公演',
        color: '#b54968',
        parts: [{ num: String(liveCnt), unit: '公演' }],
        sub1: 'ワンマン・ツアー・主催・ゲスト出演',
        sub2: ev.count > 0 ? `全イベントの ${Math.round((liveCnt / ev.count) * 100)}%` : '-'
      },
      {
        label: 'リリースイベント',
        color: KPI_LABEL_COLORS.amber,
        parts: [{ num: String(relEvCnt), unit: '回' }],
        sub1: 'アルバム・シングル連動イベント',
        sub2: ev.count > 0 ? `全イベントの ${Math.round((relEvCnt / ev.count) * 100)}%` : '-'
      },
      {
        label: '特典会・ファンミ・他',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(otherEvCnt), unit: '回' }],
        sub1: 'お話し会・特典会・ファンミ等',
        sub2: ev.count > 0 ? `全イベントの ${Math.round((otherEvCnt / ev.count) * 100)}%` : '-'
      },
      {
        label: 'イベント共演活動者',
        color: KPI_LABEL_COLORS.teal,
        parts: [{ num: String(ev.collabRanked.length), unit: '名' }],
        sub1: ev.collabRanked[0] ? `最多共演: ${ev.collabRanked[0].name} (${ev.collabRanked[0].count}回)` : '単独イベント中心',
        sub2: ev.collabRanked.slice(1, 3).map(c => `${c.name}(${c.count})`).join(' / ') || '共演イベント集計'
      }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 16;
    const evDonut = ev.typeRanked.map(t => ({
      label: t.name,
      value: t.count,
      color: resolveEventColor(t.name)
    }));
    const evBarSeries = ev.typeRanked.map(t => ({
      label: t.name,
      color: resolveEventColor(t.name),
      values: ev.monthlyByType[t.name] || Array(12).fill(0)
    }));

    const topH = Math.round(bodyH * 0.36);
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;
    const tW1 = Math.round(contentW * 0.41);
    const tW2 = Math.round(contentW * 0.28);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 イベント推移',
      series: evBarSeries,
      legendOrder: evBarSeries,
      endMonth: ds.endMonth,
      showAvg,
      unit: '回'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '種別内訳', `全${ev.count}回`, evDonut, '全公演', `${ev.count}回`, pal, isDark);

    drawRankedBarList(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, '主な共演活動者 TOP', `${ev.collabRanked.length}名`, ev.collabRanked.slice(0, 5).map(c => ({
      label: c.name, value: c.count, valueText: `${c.count}回`, color: '#d65872'
    })), { accentHex: '#d65872', compact: true, emptyText: '単独公演・特典会のみ' }, pal, isDark);

    drawGridDividerLine(ctx, padX + tW1 + colGap / 2, bodyTop, padX + tW1 + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX + tW1 + tW2 + colGap * 1.5, bodyTop, padX + tW1 + tW2 + colGap * 1.5, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    const cols = ev.count > 12 ? 3 : 2;
    const evListItems = ev.items.map(e => ({
      date: e.dateDisp,
      badge: e.type,
      color: resolveEventColor(e.type),
      title: e.title,
      sub: [
        e.partners.length ? `共演:${e.partners.join(', ')}` : '',
        e.note || ''
      ].filter(Boolean).join(' · '),
      rightText: '',
      thumbSrc: e.thumbSrc,
      thumbPos: e.thumbPos
    }));
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, '年間 イベント・LIVE出演 全件タイムライン', `全${ev.count}件`, evListItems, { cols, withThumb: true, accentHex: '#d65872' }, pal, isDark);
  }

  function renderFullVideoAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const fv = ds.full;
    const p = ds.prev;

    const soloCnt = fv.items.filter(v => /^solo$/i.test(v.type)).length;
    const colCnt = fv.items.filter(v => /collab/i.test(v.type)).length;
    const origCnt = fv.items.filter(v => /original/i.test(v.type)).length;
    const otherCnt = fv.count - soloCnt - colCnt - origCnt;
    const paceDays = fv.count > 0 ? (ds.calDays / fv.count).toFixed(1) : '-';

    const kpis = [
      {
        label: 'Full動画',
        color: KPI_LABEL_COLORS.purple,
        parts: [{ num: String(fv.count), unit: '本' }],
        sub1: `月平均 ${(fv.count / ds.endMonth).toFixed(1)}本 / 約${paceDays}日に1本`,
        sub2: p ? formatDeltaText(fv.count, p.fullCount, '本') : `Solo ${soloCnt} / Collab ${colCnt} / Original ${origCnt}`
      },
      {
        label: '投稿ペース',
        color: KPI_LABEL_COLORS.indigo,
        parts: fv.count > 0 ? [{ num: paceDays, unit: '日に1本' }] : [{ num: '-', unit: '' }],
        sub1: `月平均 ${(fv.count / ds.endMonth).toFixed(2)}本ペース`,
        sub2: `期間全 ${ds.calDays}日間の平均間隔`
      },
      {
        label: 'Solo（歌ってみた）',
        color: KPI_LABEL_COLORS.violet,
        parts: [{ num: String(soloCnt), unit: '本' }],
        sub1: `全体の ${fv.count ? Math.round((soloCnt / fv.count) * 100) : 0}%`,
        sub2: 'ソロ歌唱フル動画'
      },
      {
        label: 'Collab（コラボ歌唱）',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(colCnt), unit: '本' }],
        sub1: `共演ボーカル ${fv.collabRanked.length}名`,
        sub2: fv.collabRanked[0] ? `最多共演: ${fv.collabRanked[0].name} (${fv.collabRanked[0].count}本)` : 'コラボ歌唱動画'
      },
      {
        label: 'Original・実写ほか',
        color: KPI_LABEL_COLORS.rose,
        parts: [{ num: String(origCnt + otherCnt), unit: '本' }],
        sub1: `Original ${origCnt}本${otherCnt > 0 ? ` / 他 ${otherCnt}本` : ''}`,
        sub2: 'オリジナル楽曲・実写MV'
      }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 16;
    const fvDonut = [
      { label: 'Solo',     value: soloCnt,  color: ORIG_BAR_COLORS.utawaku },
      { label: 'Collab',   value: colCnt,   color: ORIG_BAR_COLORS.collabBlue },
      { label: 'Original', value: origCnt,  color: ORIG_BAR_COLORS.origCoral },
      { label: '実写・他', value: otherCnt, color: ORIG_BAR_COLORS.karaoke }
    ];
    const fvBarSeries = [
      { label: 'Solo',     color: ORIG_BAR_COLORS.utawaku,    values: fv.monthlyByType['Solo'] },
      { label: 'Collab',   color: ORIG_BAR_COLORS.collabBlue, values: fv.monthlyByType['Collab'] },
      { label: 'Original', color: ORIG_BAR_COLORS.origCoral,  values: fv.monthlyByType['Original'] },
      { label: '他',       color: ORIG_BAR_COLORS.karaoke,    values: fv.monthlyByType['その他'] }
    ];

    const topH = Math.round(bodyH * 0.35);
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;
    const tW1 = Math.round(contentW * 0.41);
    const tW2 = Math.round(contentW * 0.26);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 Full投稿数',
      series: fvBarSeries,
      legendOrder: fvBarSeries,
      endMonth: ds.endMonth,
      showAvg: false,
      unit: '本'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '種別比率', `全${fv.count}本`, fvDonut, '全投稿', `${fv.count}本`, pal, isDark);

    const collabTopRows = fv.collabRanked.slice(0, 7).map(c => ({
      label: c.name,
      value: c.count,
      valueText: `${c.count}本`,
      color: ORIG_BAR_COLORS.collabBlue
    }));
    drawRankedBarList(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, '主な共演ボーカル TOP', `${fv.collabRanked.length}名`, collabTopRows, {
      accentHex: ORIG_BAR_COLORS.collabBlue,
      compact: true,
      emptyText: 'コラボ歌唱動画はありません'
    }, pal, isDark);

    drawGridDividerLine(ctx, padX + tW1 + colGap / 2, bodyTop, padX + tW1 + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX + tW1 + tW2 + colGap * 1.5, bodyTop, padX + tW1 + tW2 + colGap * 1.5, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    const cols = fv.count > 36 ? 4 : 3;
    const resolveFullDotColor = (tp) => {
      if (/^solo$/i.test(tp)) return ORIG_BAR_COLORS.utawaku;
      if (/collab/i.test(tp)) return ORIG_BAR_COLORS.collabBlue;
      if (/original/i.test(tp)) return ORIG_BAR_COLORS.origCoral;
      return ORIG_BAR_COLORS.karaoke;
    };
    const fullItems = fv.items.map(v => ({
      date: v.dateDisp,
      dotColor: resolveFullDotColor(v.type),
      title: v.title,
      rightText: v.partners.length ? `コラボ: ${v.partners.join(', ')}` : ''
    }));
    const fullDotLegend = [
      { color: ORIG_BAR_COLORS.utawaku, label: 'Solo' },
      { color: ORIG_BAR_COLORS.collabBlue, label: 'Collab' },
      { color: ORIG_BAR_COLORS.origCoral, label: 'Original' },
      ...(otherCnt > 0 ? [{ color: ORIG_BAR_COLORS.karaoke, label: '実写・他' }] : [])
    ];
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, '年間 Full動画 全投稿リスト', `全${fv.count}本`, fullItems, {
      cols,
      dotLegend: fullDotLegend,
      neverTruncateRight: true,
      accentHex: ORIG_BAR_COLORS.utawaku
    }, pal, isDark);
  }

  function renderShortVideoAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const sv = ds.short;
    const p = ds.prev;
    const paceDays = sv.count > 0 ? (ds.calDays / sv.count).toFixed(1) : '-';

    const kpis = [
      {
        label: 'Short動画',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(sv.count), unit: '本' }],
        sub1: `月平均 ${(sv.count / ds.endMonth).toFixed(1)}本 / 約${paceDays}日に1本`,
        sub2: p ? formatDeltaText(sv.count, p.shortCount, '本') : `Shortのみ ${sv.onlyCount} / Full関連 ${sv.fullRelCount}`
      },
      {
        label: '投稿ペース',
        color: KPI_LABEL_COLORS.indigo,
        parts: sv.count > 0 ? [{ num: paceDays, unit: '日に1本' }] : [{ num: '-', unit: '' }],
        sub1: `月平均 ${(sv.count / ds.endMonth).toFixed(2)}本ペース`,
        sub2: `期間全 ${ds.calDays}日間の平均間隔`
      },
      {
        label: 'Shortのみ（単独歌唱）',
        color: KPI_LABEL_COLORS.purple,
        parts: [{ num: String(sv.onlyCount), unit: '本' }],
        sub1: `全体の ${sv.count ? Math.round((sv.onlyCount / sv.count) * 100) : 0}%`,
        sub2: 'Short単独で公開した歌唱動画'
      },
      {
        label: 'Full関連（MV連動）',
        color: '#4e8ec4',
        parts: [{ num: String(sv.fullRelCount), unit: '本' }],
        sub1: `全体の ${sv.count ? Math.round((sv.fullRelCount / sv.count) * 100) : 0}%`,
        sub2: 'Full動画連動のShort動画'
      },
      {
        label: '原曲アーティスト数',
        color: KPI_LABEL_COLORS.rose,
        parts: [{ num: String(sv.composerRanked.length), unit: '組' }],
        sub1: sv.composerRanked[0] ? `最多: ${sv.composerRanked[0].name} (${sv.composerRanked[0].count}本)` : '-',
        sub2: sv.composerRanked.slice(1, 3).map(c => `${c.name}(${c.count})`).join(' / ') || '原曲Music集計'
      }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 16;
    const svDonut = [
      { label: 'Shortのみ', value: sv.onlyCount,    color: ORIG_BAR_COLORS.shortOnly },
      { label: 'Full関連',  value: sv.fullRelCount, color: ORIG_BAR_COLORS.collabBlue }
    ];
    const svBarSeries = [
      { label: 'Shortのみ', color: ORIG_BAR_COLORS.shortOnly,  values: sv.monthlyByCat['Shortのみ'] },
      { label: 'Full関連',  color: ORIG_BAR_COLORS.collabBlue, values: sv.monthlyByCat['Full関連'] }
    ];

    const topH = Math.round(bodyH * 0.34);
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;
    const tW1 = Math.round(contentW * 0.41);
    const tW2 = Math.round(contentW * 0.26);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 Short投稿数',
      series: svBarSeries,
      legendOrder: svBarSeries,
      endMonth: ds.endMonth,
      showAvg,
      unit: '本'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '分類内訳', `全${sv.count}本`, svDonut, '全投稿', `${sv.count}本`, pal, isDark);

    drawRankedBarList(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, 'Short Music TOP', `${sv.composerRanked.length}組`, sv.composerRanked.slice(0, 5).map(c => ({
      label: c.name, value: c.count, valueText: `${c.count}本`, color: ORIG_BAR_COLORS.collabBlue
    })), { accentHex: ORIG_BAR_COLORS.collabBlue, compact: true }, pal, isDark);

    drawGridDividerLine(ctx, padX + tW1 + colGap / 2, bodyTop, padX + tW1 + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX + tW1 + tW2 + colGap * 1.5, bodyTop, padX + tW1 + tW2 + colGap * 1.5, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    const cols = sv.count > 52 ? 5 : (sv.count > 36 ? 4 : 3);
    const shortItems = sv.items.map(v => ({
      date: v.dateDisp,
      dotColor: v.isFullRel ? ORIG_BAR_COLORS.collabBlue : ORIG_BAR_COLORS.shortOnly,
      title: v.title,
      rightText: cols >= 5 ? '' : v.composer
    }));
    const shortDotLegend = [
      { color: ORIG_BAR_COLORS.shortOnly, label: 'Shortのみ' },
      { color: ORIG_BAR_COLORS.collabBlue, label: 'Full関連' }
    ];
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, '年間 Short動画 全投稿リスト', `全${sv.count}本`, shortItems, {
      cols,
      dotLegend: shortDotLegend,
      accentHex: ORIG_BAR_COLORS.shortOnly,
      emptyText: 'この年のShort動画投稿はありません'
    }, pal, isDark);
  }

  function renderOtherAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW, bodyTop, bodyH } = frame;
    const ot = ds.other;
    const totalOther = ot.releaseCount + ot.youtubeCount + ot.recordCount;

    const kpis = [
      {
        label: 'Release（作品数）',
        color: '#b870c8',
        parts: [{ num: String(ot.releaseCount), unit: '作' }],
        sub1: ot.relTotalAllTracks !== ot.relTotalSungTracks ? `歌唱 ${ot.relTotalSungTracks}曲 (全${ot.relTotalAllTracks}曲)` : `収録計 ${ot.relTotalSungTracks}曲`,
        sub2: ot.relTypeRanked.map(r => `${r.name} ${r.count}`).join(' / ') || 'リリース作品集計'
      },
      {
        label: '収録曲 配信形態内訳',
        color: KPI_LABEL_COLORS.teal,
        parts: [{ num: String(ot.relTotalSungTracks), unit: '曲' }],
        sub1: `デジタル配信 ${ot.relDigitalTracks}曲`,
        sub2: `CD限定収録 ${ot.relCdOnlyTracks}曲`
      },
      {
        label: 'Youtube（サブ・外部等）',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(ot.youtubeCount), unit: '本' }],
        sub1: ot.ytChRanked.slice(0, 2).map(c => `${c.name} ${c.count}`).join(' / ') || '該当なし',
        sub2: ot.ytChRanked.slice(2, 4).map(c => `${c.name} ${c.count}`).join(' / ') || 'サブ・グループ・外部出演'
      },
      {
        label: 'Record・記念・備考',
        color: KPI_LABEL_COLORS.amber,
        parts: [{ num: String(ot.recordCount), unit: '件' }],
        sub1: ot.records[0] ? truncText(ctx, ot.records[0].title, 130) : '節目・グッズ・開設記録',
        sub2: ot.records[1] ? truncText(ctx, ot.records[1].title, 130) : ''
      },
      {
        label: 'その他カテゴリ総計',
        color: KPI_LABEL_COLORS.purple,
        parts: [{ num: String(totalOther), unit: '件' }],
        sub1: `Release ${ot.releaseCount} / YT ${ot.youtubeCount} / 備考 ${ot.recordCount}`,
        sub2: `月平均 ${(totalOther / ds.endMonth).toFixed(1)}件`
      }
    ];
    drawKpiStrip(ctx, padX, frame.kpiY, contentW, frame.kpiH, kpis, pal, isDark);

    const colGap = 16;
    const otherDonut = [
      ...ot.relTypeRanked.map(r => ({ label: `Rel:${r.name}`, value: r.count, color: ORIG_BAR_COLORS.release })),
      ...ot.ytChRanked.map((c, i) => ({ label: `YT:${c.name}`, value: c.count, color: [ORIG_BAR_COLORS.collabBlue, '#5cb894', '#9470dc', '#d65872'][i % 4] })),
      ...(ot.recordCount > 0 ? [{ label: '備考・記念', value: ot.recordCount, color: ORIG_BAR_COLORS.karaoke }] : [])
    ];
    const otBarSeries = [
      { label: 'Release', color: ORIG_BAR_COLORS.release,    values: ot.relMonthly },
      { label: 'Youtube', color: ORIG_BAR_COLORS.collabBlue, values: ot.ytMonthly },
      { label: '備考',    color: ORIG_BAR_COLORS.karaoke,    values: ot.recMonthly }
    ];

    const topH = Math.round(bodyH * 0.35);
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;
    const tW1 = Math.round(contentW * 0.41);
    const tW2 = Math.round(contentW * 0.27);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別 Release・Youtube・備考推移',
      series: otBarSeries,
      legendOrder: otBarSeries,
      endMonth: ds.endMonth,
      showAvg,
      unit: '件'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '内訳比率', `計${totalOther}件`, otherDonut, '合計', `${totalOther}件`, pal, isDark);

    const recTopItems = ot.records.map(r => ({
      date: r.dateDisp,
      badge: '記念',
      color: '#d4864a',
      title: r.title,
      rightText: r.note
    }));
    drawMultiColumnItemGrid(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, 'Record・記念・備考', `${ot.recordCount}件`, recTopItems, { cols: 1, accentHex: '#d4864a', emptyText: 'この年のRecord・備考はありません' }, pal, isDark);

    drawGridDividerLine(ctx, padX + tW1 + colGap / 2, bodyTop, padX + tW1 + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX + tW1 + tW2 + colGap * 1.5, bodyTop, padX + tW1 + tW2 + colGap * 1.5, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    const bLeftW = Math.round(contentW * 0.46);
    const bRightW = contentW - bLeftW - colGap;

    const relItems = ot.releases.map(r => ({
      date: r.dateDisp,
      badge: r.type,
      color: ORIG_BAR_COLORS.release,
      title: r.title,
      sub: r.tracksPreview.length > 1 ? `収録: ${r.tracksPreview.join(' / ')}` : [r.composer ? `Music:${r.composer}` : '', r.illustrator ? `Illust:${r.illustrator}` : ''].filter(Boolean).join(' · '),
      rightText: r.sungTrackCount !== r.allTrackCount ? `${r.sungTrackCount}曲(全${r.allTrackCount})` : `${r.sungTrackCount}曲`,
      thumbSrc: r.thumbSrc,
      thumbPos: r.thumbPos
    }));
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: bLeftW, h: botH }, '年間 Release 一覧', `全${ot.releaseCount}作`, relItems, {
      cols: ot.releaseCount > 6 ? 2 : 1,
      withThumb: true,
      squareThumb: true,
      accentHex: ORIG_BAR_COLORS.release,
      emptyText: 'この年のReleaseはありません'
    }, pal, isDark);

    const ytItems = ot.youtubes.map(v => ({
      date: v.dateDisp,
      badge: v.channel,
      color: '#4e8ec4',
      title: v.title,
      sub: v.partners.length ? `共演:${v.partners.join(', ')}` : '',
      rightText: v.kind !== '動画' ? v.kind : '',
      thumbSrc: v.thumbSrc,
      thumbPos: v.thumbPos
    }));
    drawMultiColumnItemGrid(ctx, { x: padX + bLeftW + colGap, y: botY, w: bRightW, h: botH }, '年間 Youtube（サブ・グループ・外部出演）一覧', `全${ot.youtubeCount}本`, ytItems, {
      cols: ot.youtubeCount > 14 ? 2 : 1,
      withThumb: ot.youtubeCount > 0 && ot.youtubeCount <= 7,
      accentHex: '#4e8ec4',
      emptyText: 'この年のYoutube動画記録はありません'
    }, pal, isDark);

    drawGridDividerLine(ctx, padX + bLeftW + colGap / 2, botY, padX + bLeftW + colGap / 2, botY + botH, pal);
  }

  function buildSheetCanvas(sheetKey, ds, opts) {
    const def = SHEET_DEFS.find(d => d.key === sheetKey) || SHEET_DEFS[1];
    const ratio = opts.ratio === 'a4' ? 'a4' : '16_9';
    const isDark = !!opts.isDark;
    const showAvg = opts.showAvg !== false;
    const scale = Number(opts.scale) || 2.5;
    const pal = getPalette(isDark);

    const widthPt = ratio === 'a4' ? A4_W_PT : WIDE_W_PT;
    const heightPt = ratio === 'a4' ? A4_H_PT : WIDE_H_PT;

    // 1P目（総合）は元の #wrappedCanvas（6指標＋6棒グラフ）を一切崩さずキャプチャ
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

    // 総合（1P目: 1600×900 = 960×540pt @ 0.6）と完全一致させた余白・ヘッダー・KPI帯寸法
    const headerHPt = 30.0;
    const padX = 20.4;
    const kpiY = headerHPt;
    const kpiH = 58.2;
    const bodyTop = kpiY + kpiH + 9.0;
    const padBot = 13.5;
    const bodyH = heightPt - bodyTop - padBot;
    const contentW = widthPt - padX * 2;

    // 画面プレビュー時（16:9）は元の #wrappedCanvas と実ピクセル解像度も揃えてタブ切替時のサイズ差をゼロにする
    let effScale = scale;
    if (opts.targetCanvas && ratio === '16_9') {
      const origCv = domEl('wrappedCanvas');
      if (origCv && origCv.width >= 960 && Math.abs((origCv.width / Math.max(1, origCv.height)) - (16 / 9)) < 0.05) {
        effScale = origCv.width / widthPt;
      }
    }

    const targetCanvas = opts.targetCanvas || document.createElement('canvas');
    targetCanvas.width = Math.round(widthPt * effScale);
    targetCanvas.height = Math.round(heightPt * effScale);

    const ctx = targetCanvas.getContext('2d');
    ctx.save();
    ctx.scale(effScale, effScale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.fillStyle = pal.pageBg;
    ctx.fillRect(0, 0, widthPt, heightPt);

    drawSimpleReportHeader(ctx, widthPt, headerHPt, padX, ds.year, ds.endMonth, def.bracketTitle, pal, isDark);

    const frame = { widthPt, heightPt, headerHPt, padX, contentW, kpiY, kpiH, bodyTop, bodyH };
    if (sheetKey === 'streaming') renderStreamingAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
    else if (sheetKey === 'singing_stream') renderSingingStreamAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
    else if (sheetKey === 'singing_live') renderSingingLiveAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
    else if (sheetKey === 'event') renderEventAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
    else if (sheetKey === 'full') renderFullVideoAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
    else if (sheetKey === 'short') renderShortVideoAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
    else renderOtherAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);

    drawSubtleFooterDate(ctx, widthPt, heightPt, padX, pal, isDark);

    ctx.restore();
    return { canvas: targetCanvas, widthPt, heightPt };
  }

  function collectDatasetThumbUrls(ds, sheetKeys) {
    const urls = new Set();
    const want = new Set(sheetKeys);
    if (want.has('streaming')) {
      ds.streaming.longest.slice(0, 10).forEach(s => { if (s.thumbSrc) urls.add(s.thumbSrc); });
      ds.streaming.shortest.slice(0, 4).forEach(s => { if (s.thumbSrc) urls.add(s.thumbSrc); });
    }
    if (want.has('event')) {
      ds.event.items.forEach(e => { if (e.thumbSrc) urls.add(e.thumbSrc); });
    }
    if (want.has('other')) {
      ds.other.releases.forEach(r => { if (r.thumbSrc) urls.add(r.thumbSrc); });
      ds.other.youtubes.slice(0, 10).forEach(v => { if (v.thumbSrc) urls.add(v.thumbSrc); });
    }
    return Array.from(urls).filter(u => u && !_imgCache.has(u));
  }

  // -------------------------------------------------------------------------
  // 6) UI 同期 ＆ 専用キャンバス(#wrappedCategoryCanvas)切り替え制御
  // -------------------------------------------------------------------------
  function getActiveWrappedYearAndMonth() {
    const ySel = domEl('wrappedYearSelect');
    const mSel = domEl('wrappedEndMonthSelect');
    const y = Number(ySel?.value) || (typeof wrappedYear !== 'undefined' ? Number(wrappedYear) : new Date().getFullYear());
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
    setHid('wrSumRatioWrap', !useCatCv);
    setHid('wrSumImgFitWrap', !useCatCv);
    setHid('wrLegacyLayoutWrap', useCatCv);
    if (onSummary) setHid('wrAvgToggleBtn', useCatCv);
    setHid('wrSummaryActionBtns', !onSummary);
    setHid('wrWorkloadActionBtns', onSummary);

    setHid('wrappedCanvas', useCatCv);
    setHid('wrappedCategoryCanvas', !useCatCv);

    SHEET_DEFS.forEach(def => {
      const b = domEl(`wrSheetBtn-${def.key}`);
      if (b) b.className = state.activeSheet === def.key ? 'seg-sm-on' : 'seg-sm-off';
    });

    ['16_9', 'a4'].forEach(r => {
      const b = domEl(`wrRatioBtn-${r}`);
      if (b) b.className = state.ratio === r ? 'seg-sm-on' : 'seg-sm-off';
    });

    ['full', 'cover'].forEach(fm => {
      const b = domEl(`wrImgFitBtn-${fm}`);
      if (b) b.className = state.imgFit === fm ? 'seg-sm-on' : 'seg-sm-off';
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

  window.setWrappedAnnualRatio = function (ratio) {
    state.ratio = ratio === 'a4' ? 'a4' : '16_9';
    savePrefs();
    renderActiveCategorySheetIfNeeded();
  };

  window.setWrappedAnnualImgFit = function (fitMode) {
    state.imgFit = fitMode === 'cover' ? 'cover' : 'full';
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
      if (typeof window[fnName] !== 'function' || window[fnName].__v208AnnualHooked) return;
      const orig = window[fnName];
      _origRenderFns[fnName] = orig;
      const wrapped = handlerFactory(orig);
      wrapped.__v208AnnualHooked = true;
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
