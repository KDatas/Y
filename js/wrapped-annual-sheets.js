// =========================================================================
// Result「活動サマリー」カテゴリ別年間シート描画・一括出力 ＆ カレンダー書き出し統一見出しモジュール (v328)
// - 1P目（総合）およびカレンダーの「年間推移」は元の6指標サマリー(#wrappedCanvas)をそのまま保持
// - タイトル・KPI・セクション見出し・フォント・グリッド区切り線を「総合（1P目）」のデザインに完全統一
// - 配信のカテゴリ構成比は重複タグをすべて集計・表示し、合計値が配信枠数と異なる旨の注記を明記
// - 「最も長く配信した日」は1位のみを表示し、当日の配信一覧をゆとりをもって収録
// =========================================================================
(function () {
  const PREF_STORAGE_KEY = 'yukimi_wrapped_annual_sheets_prefs_v3';
  const origProtoFillRect = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.fillRect
    : null;
  const origProtoStrokeRect = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.strokeRect
    : null;
  const origProtoRect = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.rect
    : null;
  const origProtoFillText = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.fillText
    : null;
  const origProtoMeasureText = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.measureText
    : null;
  const origProtoDrawImage = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.drawImage
    : null;
  const origProtoMoveTo = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.moveTo
    : null;
  const origProtoLineTo = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.lineTo
    : null;
  const origProtoArcTo = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.arcTo
    : null;
  const origProtoArc = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.arc
    : null;
  const origProtoQuadTo = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.quadraticCurveTo
    : null;
  const origProtoBezierTo = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.bezierCurveTo
    : null;
  const origProtoBeginPath = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.beginPath
    : null;
  const origProtoStroke = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.stroke
    : null;
  const origProtoFill = (typeof CanvasRenderingContext2D !== 'undefined')
    ? CanvasRenderingContext2D.prototype.fill
    : null;
  const A4_W_PT = 841.89;
  const A4_H_PT = 595.28;
  const WIDE_W_PT = 960;
  const WIDE_H_PT = 540;
  const SHORT_THUMB_MAX_ITEMS = 45;
  const FULL_THUMB_MAX_ITEMS = 55;
  const YOUTUBE_THUMB_MAX_ITEMS = 16;
  const DOW_NAMES = ['日', '月', '火', '水', '木', '金', '土'];
  const DOW_MON_FIRST = ['月', '火', '水', '木', '金', '土', '日'];
  // 総合（1P目）および配信タブの時間帯グラフと一致する5時間帯区分・時間レンジ表記・Light/Dark統一カラー
  const TIME_BANDS = [
    { key: '朝',   label: '朝',   rangeText: '(5-10)',  from: 5,  to: 10, colorLight: '#e8be6b', colorDark: '#d6a854' },
    { key: '昼',   label: '昼',   rangeText: '(10-16)', from: 10, to: 16, colorLight: '#e6956e', colorDark: '#d2825b' },
    { key: '夕方', label: '夕方', rangeText: '(16-19)', from: 16, to: 19, colorLight: '#e27b90', colorDark: '#d46880' },
    { key: '夜',   label: '夜',   rangeText: '(19-24)', from: 19, to: 24, colorLight: '#a47ce0', colorDark: '#986ed6' },
    { key: '深夜', label: '深夜', rangeText: '(0-5)',   from: 0,  to: 5,  colorLight: '#799fe0', colorDark: '#678ed2' }
  ];

  // 全タブ・全8シートで色相・明度・彩度を完全統一したマスターソフトパレット（Light＝ソフトパステル、Dark＝落ち着いた中彩度）
  const ORIG_BAR_COLORS = {
    utawaku:        '#a47ce0',   // 歌枠 / Solo / Shortのみ (Light)
    utawakuDk:      '#986ed6',   // 歌枠 / Solo / Shortのみ (Dark)
    karaoke:        '#e6b368',   // カラオケ / リリイベ / 備考 (Light)
    karaokeDk:      '#d6a052',   // カラオケ / リリイベ / 備考 (Dark)
    collabBlue:     '#799fe0',   // Collab / LIVE(Comp) / 特典会 / Full関連 / Youtube (Light)
    collabBlueDk:   '#678ed2',   // Collab / LIVE(Comp) / 特典会 / Full関連 / Youtube (Dark)
    origCoral:      '#e27b90',   // Original / LIVE(solo) / Live (Light)
    origCoralDk:    '#d46880',   // Original / LIVE(solo) / Live (Dark)
    liveAction:     '#6fb894',   // Live Action / LIVE(Guest) / 雑談 (Light)
    liveActionDk:   '#55a37e',   // Live Action / LIVE(Guest) / 雑談 (Dark)
    vocaloid:       '#e282b8',   // Vocaloid / ツアー (Light)
    vocaloidDk:     '#d470aa',   // Vocaloid / ツアー (Dark)
    liveGuest:      '#6fb894',   // LIVE(Guest) (Light)
    liveGuestDk:    '#55a37e',   // LIVE(Guest) (Dark)
    shortOnly:      '#a47ce0',   // Shortのみ (Light)
    shortOnlyDk:    '#986ed6',   // Shortのみ (Dark)
    shortFullRel:   '#799fe0',   // Full関連 (Light)
    shortFullRelDk: '#678ed2',   // Full関連 (Dark)
    shortXOnly:     '#dfa25f',   // Xのみ投稿・集計外 (Light)
    shortXOnlyDk:   '#d49854',   // Xのみ投稿・集計外 (Dark)
    release:        '#be88ca',   // Release (Light)
    releaseDk:      '#ae76bc'    // Release (Dark)
  };

  // 枠の長さ（短め → 長め）：7区分（~30m / 30m~ / 1h~ / 1.5h~ / 2h~ / 3h~ / 4h~）
  // メイン帯の 1h~（セルリアンブルー）と 1.5h~（アメジストパープル）を明確に色分けした7色スペクトラム (v328)
  const DURATION_STOPS_LIGHT = ['#6cc293', '#58b8c4', '#6c8cd8', '#a676dc', '#dfb46b', '#de8764', '#d4657e'];
  const DURATION_STOPS_DARK  = ['#55ac7e', '#43a2ae', '#5b7bc6', '#9768ce', '#cca058', '#ca7452', '#c2546d'];

  function resolveCanonicalDurationBucketColor(minSecVal, isDark) {
    const stops = isDark ? DURATION_STOPS_DARK : DURATION_STOPS_LIGHT;
    const s = Number(minSecVal) || 0;
    if (s < 1800)  return stops[0]; // ~30m
    if (s < 3600)  return stops[1]; // 30m~
    if (s < 5400)  return stops[2]; // 1h~
    if (s < 7200)  return stops[3]; // 1.5h~
    if (s < 10800) return stops[4]; // 2h~
    if (s < 14400) return stops[5]; // 3h~
    return stops[6];                // 4h~
  }

  function getDurationGradientPalette(count, isDark) {
    const stops = isDark ? DURATION_STOPS_DARK : DURATION_STOPS_LIGHT;
    const n = Math.max(1, Number(count) || 1);
    if (n === 1) return [stops[0]];
    if (n === 2) return [stops[0], stops[6]];
    if (n === 3) return [stops[0], stops[2], stops[6]];
    if (n === 4) return [stops[0], stops[2], stops[4], stops[6]];
    if (n === 5) return [stops[0], stops[2], stops[4], stops[5], stops[6]];
    if (n === 6) return [stops[0], stops[1], stops[2], stops[4], stops[5], stops[6]];
    if (n === 7) return stops.slice();
    const toRgb = h => {
      const c = h.replace('#', '');
      return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
    };
    const rgbs = stops.map(toRgb);
    const out = [];
    for (let i = 0; i < n; i++) {
      const pos = (i / (n - 1)) * (rgbs.length - 1);
      const lo = Math.floor(pos);
      const hi = Math.min(rgbs.length - 1, lo + 1);
      const t = pos - lo;
      const r = Math.round(rgbs[lo][0] * (1 - t) + rgbs[hi][0] * t);
      const g = Math.round(rgbs[lo][1] * (1 - t) + rgbs[hi][1] * t);
      const b = Math.round(rgbs[lo][2] * (1 - t) + rgbs[hi][2] * t);
      out.push(`#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`);
    }
    return out;
  }

  function parseDurationLabelRangeSec(rawLabel) {
    const s = String(rawLabel || '').normalize('NFKC').trim();
    if (!s || /(?:朝|昼|夕|夜|深夜|時(?!間))/.test(s) || /^\d{1,2}\s*[-~〜]\s*\d{1,2}$/.test(s)) {
      return null;
    }
    const sNorm = s.replace(/(\d+)\s*時間\s*(\d+)\s*分/g, (_, h, m) => `${Number(h) + Number(m) / 60}時間`);
    if (!/(?:時間|分|\d\s*(?:hrs?|h|mins?|m)(?=$|[^A-Za-z]))/i.test(sNorm)) return null;

    const toSec = (numStr, unitStr, fallbackUnit) => {
      const v = Number(numStr) || 0;
      const u = String(unitStr || fallbackUnit || 'h').trim().toLowerCase();
      return /^(?:分|m|min|mins)$/.test(u) ? v * 60 : v * 3600;
    };

    const mRng = sNorm.match(/(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)?\s*[~〜\-ー－]+\s*(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)?(?![\s]*(?:枠|件|回|本|%|％))/i);
    if (mRng && (mRng[2] || mRng[4])) {
      const u2 = mRng[4] || mRng[2] || 'h';
      const u1 = mRng[2] || u2;
      return { minSec: toSec(mRng[1], u1, u2), maxSec: toSec(mRng[3], u2, 'h') };
    }
    const mLt = sNorm.match(/(?:(?:^|[\s(（【\[/／×・:：])[~〜<＜≦≤]\s*(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)|(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)\s*(?:未満|以下))/i);
    if (mLt) {
      return { minSec: 0, maxSec: toSec(mLt[1] || mLt[3], mLt[2] || mLt[4], 'h') };
    }
    const mGt = sNorm.match(/(?:[>＞≧≥]\s*(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)|(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)\s*(?:[~〜+＋]|以上|超))/i);
    if (mGt) {
      return { minSec: toSec(mGt[1] || mGt[3], mGt[2] || mGt[4], 'h'), maxSec: Infinity };
    }
    return null;
  }

  const DEFAULT_7_DURATION_BUCKETS = [
    { label: '~30m',  minSec: 0,     maxSec: 1800 },
    { label: '30m~',  minSec: 1800,  maxSec: 3600 },
    { label: '1h~',   minSec: 3600,  maxSec: 5400 },
    { label: '1.5h~', minSec: 5400,  maxSec: 7200 },
    { label: '2h~',   minSec: 7200,  maxSec: 10800 },
    { label: '3h~',   minSec: 10800, maxSec: 14400 },
    { label: '4h~',   minSec: 14400, maxSec: Infinity }
  ];

  function resolveUnifiedStreamDurationBuckets() {
    // 円グラフ等の0件除外による5区分配列などで絶対に上書きされないよう、常に全7区分（~30m〜4h~）の完全スキーマのみ使用する
    if (Array.isArray(window.__capturedStreamDurationBuckets) && window.__capturedStreamDurationBuckets.length >= 7) {
      const closed = window.__capturedStreamDurationBuckets
        .map(b => ({ ...b }))
        .sort((a, b) => (Number(a.minSec) || 0) - (Number(b.minSec) || 0));
      for (let i = 0; i < closed.length - 1; i++) {
        if (!Number.isFinite(closed[i].maxSec) && closed[i + 1].minSec > closed[i].minSec) {
          closed[i].maxSec = closed[i + 1].minSec;
        }
      }
      if (closed[0].minSec === 0 && closed[closed.length - 1].minSec >= 14400) {
        closed[closed.length - 1].maxSec = Infinity;
        return closed;
      }
    }
    return DEFAULT_7_DURATION_BUCKETS.map(b => ({ ...b }));
  }

  window.__yukimiTabColorTheme = {
    getDurationGradientPalette,
    parseDurationLabelRangeSec,
    resolveUnifiedStreamDurationBuckets,
    liveActionLight: ORIG_BAR_COLORS.liveAction,
    liveActionDark: ORIG_BAR_COLORS.liveActionDk
  };

  // main.js 初回描画および wrapped.js（総合1P目）描画より前に動画種別カラーを統一マスターパレットへ接続
  (function applyEarlyGlobalLiveActionCalmGreen() {
    if (typeof window.getFullTypeColor === 'function' && !window.getFullTypeColor.__v211CalmLiveAction) {
      const origFn = window.getFullTypeColor;
      if (!window.__origConfigGetFullTypeColor) window.__origConfigGetFullTypeColor = origFn;
      const wrappedFn = function (type) {
        const k = String(type || '').trim();
        const dark = typeof isDarkMode === 'function' && isDarkMode();
        if (/^(?:live\s*action|実写(?:動画|mv)?)$/i.test(k)) {
          return dark ? ORIG_BAR_COLORS.liveActionDk : ORIG_BAR_COLORS.liveAction;
        }
        if (/^solo$/i.test(k)) return dark ? ORIG_BAR_COLORS.utawakuDk : ORIG_BAR_COLORS.utawaku;
        if (/^collab$/i.test(k)) return dark ? ORIG_BAR_COLORS.collabBlueDk : ORIG_BAR_COLORS.collabBlue;
        if (/^original$/i.test(k)) return dark ? ORIG_BAR_COLORS.origCoralDk : ORIG_BAR_COLORS.origCoral;
        if (/^(?:vocaloid|ボカロ)$/i.test(k)) return dark ? ORIG_BAR_COLORS.vocaloidDk : ORIG_BAR_COLORS.vocaloid;
        return origFn.apply(this, arguments);
      };
      wrappedFn.__v211CalmLiveAction = true;
      window.getFullTypeColor = wrappedFn;
    }
    ['FIXED_FULL_TYPE_COLORS', 'FULL_TYPE_COLORS', 'VIDEO_TYPE_COLORS'].forEach(mapName => {
      const obj = window[mapName];
      if (obj && typeof obj === 'object') {
        ['Live Action', 'Live action', 'live action', '実写', '実写動画'].forEach(k => {
          if (k in obj) obj[k] = ORIG_BAR_COLORS.liveAction;
        });
        ['Vocaloid', 'vocaloid', 'VOCALOID', 'ボカロ'].forEach(k => {
          if (k in obj) obj[k] = ORIG_BAR_COLORS.vocaloid;
        });
      }
    });
  })();

  // 全シート共通のソフトKPIラベル＆アンダーバー色
  const KPI_LABEL_COLORS = {
    purple: '#9c72ce',
    indigo: '#8688cc',
    amber:  '#cf9e5e',
    rose:   '#cc6e82',
    violet: '#9674ca',
    blue:   '#6c8ec9',
    teal:   '#5ca68e'
  };

  const DEFAULT_EVENT_TYPE_COLORS_LIGHT = {
    'ライブ': '#e27b90',
    'Live': '#e27b90',
    'ワンマン': '#d66d83',
    'ワンマンライブ': '#d66d83',
    'ツアー': '#e282b8',
    '対バン': '#e49670',
    'LIVE (Guest)': '#6fb894',
    'ゲスト': '#6fb894',
    'フェス': '#a47ce0',
    'リリイベ': '#e6b368',
    'リリースイベント': '#e6b368',
    'ファンミ': '#6ebbb4',
    'ファンミーティング': '#6ebbb4',
    'Online Live': '#72b8d6',
    'オンラインライブ': '#72b8d6',
    'オンライン': '#72b8d6',
    '特典会': '#799fe0',
    'お話会': '#8588de',
    'チェキ会': '#8588de',
    'その他': '#9aa8ba'
  };

  const DEFAULT_EVENT_TYPE_COLORS_DARK = {
    'ライブ': '#d46880',
    'Live': '#d46880',
    'ワンマン': '#c65a72',
    'ワンマンライブ': '#c65a72',
    'ツアー': '#d470aa',
    '対バン': '#d2825b',
    'LIVE (Guest)': '#55a37e',
    'ゲスト': '#55a37e',
    'フェス': '#986ed6',
    'リリイベ': '#d6a052',
    'リリースイベント': '#d6a052',
    'ファンミ': '#52a29b',
    'ファンミーティング': '#52a29b',
    'Online Live': '#5ba4c4',
    'オンラインライブ': '#5ba4c4',
    'オンライン': '#5ba4c4',
    '特典会': '#678ed2',
    'お話会': '#767ad0',
    'チェキ会': '#767ad0',
    'その他': '#8694a6'
  };

  const DEFAULT_STREAM_TAG_COLORS_LIGHT = {
    '雑談': '#6fb894',
    '歌枠': '#e6b368',
    'カラオケ': '#dea45e',
    '弾き語り': '#d6af64',
    'ゲーム': '#799fe0',
    'コラボ': '#72b8d6',
    '企画': '#e47e9e',
    '参加型企画': '#e282b8',
    'マシュマロ': '#eca0ca',
    '別枠': '#9aa8ba',
    '削除済': '#bcc5d1',
    'モノパレ': '#987ee0',
    'カメラ': '#e49670',
    '実写': '#e49670',
    '凸待ち': '#a47ce0',
    '飲酒': '#be88ca',
    'スペース': '#6ebbb4',
    'Space': '#6ebbb4',
    '告知': '#8588de',
    'YoutubeLive': '#e0726e',
    'YouTubeLive': '#e0726e',
    'YouTube Live': '#e0726e',
    '記念': '#e6a262',
    '同時視聴': '#829ce0',
    '作業': '#7ec0a8',
    'メン限': '#c29c7e',
    'その他': '#9aa8ba'
  };

  const DEFAULT_STREAM_TAG_COLORS_DARK = {
    '雑談': '#55a37e',
    '歌枠': '#d6a052',
    'カラオケ': '#ca8c4a',
    '弾き語り': '#c2984e',
    'ゲーム': '#678ed2',
    'コラボ': '#5ba4c4',
    '企画': '#d86a96',
    '参加型企画': '#d470aa',
    'マシュマロ': '#dc8eba',
    '別枠': '#8694a6',
    '削除済': '#a2acb9',
    'モノパレ': '#8a6ece',
    'カメラ': '#d2825b',
    '実写': '#d2825b',
    '凸待ち': '#986ed6',
    '飲酒': '#ae76bc',
    'スペース': '#52a29b',
    'Space': '#52a29b',
    '告知': '#767ad0',
    'YoutubeLive': '#d45c58',
    'YouTubeLive': '#d45c58',
    'YouTube Live': '#d45c58',
    '記念': '#d4904c',
    '同時視聴': '#6e88cc',
    '作業': '#62a08b',
    'メン限': '#ac8464',
    'その他': '#7e8ca0'
  };

  const SHEET_DEFS = [
    { key: 'overview',       index: 1, tabLabel: '総合',           bracketTitle: '',               fileSlug: '01_活動サマリー',   accent: '#9c74d8' },
    { key: 'streaming',      index: 2, tabLabel: '配信',           bracketTitle: '配信',           fileSlug: '02_配信',           accent: '#9c74d8' },
    { key: 'singing_stream', index: 3, tabLabel: '歌枠・カラオケ', bracketTitle: '歌枠・カラオケ', fileSlug: '03_歌枠・カラオケ', accent: '#9c74d8' },
    { key: 'singing_live',   index: 4, tabLabel: 'ライブ',         bracketTitle: 'ライブ',         fileSlug: '04_ライブ',         accent: '#d87288' },
    { key: 'event',          index: 5, tabLabel: 'イベント',       bracketTitle: 'イベント',       fileSlug: '05_イベント',       accent: '#d87288' },
    { key: 'full',           index: 6, tabLabel: 'Full',           bracketTitle: 'Full動画',       fileSlug: '06_Full動画',       accent: '#9c74d8' },
    { key: 'short',          index: 7, tabLabel: 'Short',          bracketTitle: 'Short動画',      fileSlug: '07_Short動画',      accent: '#7298d8' },
    { key: 'other',          index: 8, tabLabel: 'その他',         bracketTitle: 'その他',         fileSlug: '08_その他',         accent: '#b680c4' }
  ];

  const FALLBACK_PALETTES = {
    light: {
      pageBg: '#ffffff',
      headerBg: '#ffffff',
      headerBorder: '#e6e8ef',
      sectionDivider: '#eceef3',
      headerBrandBar: '#7c5cc4',
      headerFg: '#1e293b',
      headerSub: '#64748b',
      gridStrongLine: '#e2e8f0',
      colDivider: '#eceef3',
      rowLine: '#f2f4f8',
      textMain: '#0f172a',
      textUnit: '#64748b',
      textMuted: '#64748b',
      textTime: '#6d28d9',
      pillBg: '#f4f2fb',
      pillFg: '#5b21b6',
      panelTint: '#ffffff'
    },
    dark: {
      pageBg: '#11131f',
      headerBg: '#11131f',
      headerBorder: '#232536',
      sectionDivider: '#1f2130',
      headerBrandBar: '#a855f7',
      headerFg: '#f8fafc',
      headerSub: '#94a3b8',
      gridStrongLine: '#26293d',
      colDivider: '#1f2130',
      rowLine: '#191b28',
      textMain: '#f8fafc',
      textUnit: '#94a3b8',
      textMuted: '#94a3b8',
      textTime: '#c4b5fd',
      pillBg: 'rgba(139, 92, 246, 0.16)',
      pillFg: '#ddd6fe',
      panelTint: '#151726'
    }
  };

  // デザイン2（2-A: Linear / Vercel Analytics 風 シャープ＆モダン Bento ダッシュボード）出力パレット (v328)
  const UI_DESIGN_STORAGE_KEY = 'yukimi_ui_design_mode_v1';
  const DESIGN2_PALETTES = {
    light: {
      pageBg: '#ffffff',
      cardBg: '#ffffff',
      headerBg: '#ffffff',
      headerBorder: '#e5e7eb',
      sectionDivider: '#e5e7eb',
      headerBrandBar: '#52565e',
      headerFg: '#17181c',
      headerSub: '#7c828e',
      gridStrongLine: '#dfe2e8',
      colDivider: '#e5e7eb',
      rowLine: '#eef0f3',
      textMain: '#17181c',
      textUnit: '#4b505a',
      textMuted: '#7c828e',
      textTime: '#52565e',
      pillBg: '#f2f3f5',
      pillBorder: '#dfe2e8',
      pillFg: '#383d47',
      panelTint: '#ffffff'
    },
    dark: {
      pageBg: '#0e0f12',
      cardBg: '#15171c',
      headerBg: '#0e0f12',
      headerBorder: '#272a32',
      sectionDivider: '#272a32',
      headerBrandBar: '#9499a3',
      headerFg: '#f3f4f6',
      headerSub: '#8a909e',
      gridStrongLine: '#2e323c',
      colDivider: '#272a32',
      rowLine: '#22252d',
      textMain: '#f3f4f6',
      textUnit: '#c5c9d2',
      textMuted: '#8a909e',
      textTime: '#a3b0cc',
      pillBg: '#22252d',
      pillBorder: '#343844',
      pillFg: '#e5e7eb',
      panelTint: '#18191e'
    }
  };

  const DESIGN3_PALETTES = {
    light: {
      pageBg: '#dce6f2',
      cardBg: 'rgba(255, 255, 255, 0.52)',
      headerBg: 'rgba(246, 249, 254, 0.56)',
      headerBorder: 'rgba(25, 32, 78, 0.16)',
      sectionDivider: 'rgba(25, 32, 78, 0.14)',
      headerBrandBar: '#6d53df',
      headerFg: '#0b0d2e',
      headerSub: '#505a88',
      gridStrongLine: 'rgba(25, 32, 78, 0.16)',
      colDivider: 'rgba(25, 32, 78, 0.14)',
      rowLine: 'rgba(25, 32, 78, 0.08)',
      textMain: '#0b0d2e',
      textUnit: '#252d5c',
      textMuted: '#505a88',
      textTime: '#6d53df',
      pillBg: 'rgba(25, 32, 78, 0.075)',
      pillBorder: 'rgba(25, 32, 78, 0.18)',
      pillFg: '#252d5c',
      panelTint: 'rgba(248, 250, 254, 0.54)'
    },
    dark: {
      pageBg: '#070a22',
      headerBg: 'rgba(10, 13, 46, 0.72)',
      headerBorder: 'rgba(164, 167, 227, 0.18)',
      sectionDivider: 'rgba(164, 167, 227, 0.15)',
      headerBrandBar: '#8b76f4',
      headerFg: '#f2f6fc',
      headerSub: '#8c96c7',
      gridStrongLine: 'rgba(164, 167, 227, 0.17)',
      colDivider: 'rgba(164, 167, 227, 0.14)',
      rowLine: 'rgba(164, 167, 227, 0.08)',
      textMain: '#f2f6fc',
      textUnit: '#c9d1f0',
      textMuted: '#8c96c7',
      textTime: '#75cbd1',
      pillBg: 'rgba(124, 99, 239, 0.22)',
      pillBorder: 'rgba(164, 167, 227, 0.26)',
      pillFg: '#f2f6fc',
      panelTint: '#0b0e2e'
    }
  };

  const DESIGN4_PALETTES = {
    light: {
      pageBg: '#ffffff',
      cardBg: '#ffffff',
      headerBg: '#ffffff',
      headerBorder: '#eed6df',
      sectionDivider: '#eed6df',
      headerBrandBar: '#e48da4',
      headerFg: '#4d3b41',
      headerSub: '#a18a92',
      gridStrongLine: '#edd5de',
      colDivider: '#eed6df',
      rowLine: '#f3e2e8',
      textMain: '#4d3b41',
      textUnit: '#786169',
      textMuted: '#a18a92',
      textTime: '#c25e7a',
      pillBg: '#fcecf1',
      pillBorder: '#f2ced9',
      pillFg: '#bc5976',
      panelTint: '#ffffff'
    },
    dark: {
      pageBg: '#18131a',
      cardBg: '#221b26',
      headerBg: '#201924',
      headerBorder: '#382c3d',
      sectionDivider: '#382c3d',
      headerBrandBar: '#e58fa6',
      headerFg: '#f6ecf0',
      headerSub: '#9e8b95',
      gridStrongLine: '#382c3d',
      colDivider: '#382c3d',
      rowLine: '#2d2331',
      textMain: '#f6ecf0',
      textUnit: '#d7c6ce',
      textMuted: '#9e8b95',
      textTime: '#f2a6ba',
      pillBg: '#2d2129',
      pillBorder: '#573b49',
      pillFg: '#f2a6ba',
      panelTint: '#271f2b'
    }
  };

  function getActiveDesignMode() {
    if (typeof document !== 'undefined' && document.documentElement) {
      const attr = document.documentElement.getAttribute('data-design');
      if (attr === '4' || attr === '3' || attr === '2' || attr === '1') return attr;
    }
    try {
      const saved = localStorage.getItem(UI_DESIGN_STORAGE_KEY);
      if (saved === '4' || saved === '3' || saved === '2') return saved;
    } catch (e) {}
    return '1';
  }

  function isDesignMode2() {
    return getActiveDesignMode() === '2';
  }

  function isDesignMode3() {
    return getActiveDesignMode() === '3';
  }

  function isDesignMode4() {
    return getActiveDesignMode() === '4';
  }

  function isBentoCardDesign() {
    const m = getActiveDesignMode();
    return m === '2' || m === '3' || m === '4';
  }

  function resolveDesignNumberFont() {
    const m = getActiveDesignMode();
    if (m === '4') return '"Plus Jakarta Sans", "Zen Maru Gothic", "Noto Sans JP", sans-serif';
    if (m === '2') return '"Plus Jakarta Sans", "DM Sans", "Inter", "Noto Sans JP", sans-serif';
    if (m === '3') return '"Montserrat", "Space Grotesk", "Jost", "Zen Kaku Gothic New", "Noto Sans JP", sans-serif';
    return '"Inter", "Noto Sans JP", sans-serif';
  }

  function adjustCanvasHexBrightness(hexColor, delta) {
    const clean = String(hexColor || '#7c5cc4').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const num = parseInt(full, 16);
    if (!Number.isFinite(num)) return hexColor;
    const r0 = (num >> 16) & 255;
    const g0 = (num >> 8) & 255;
    const b0 = num & 255;
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    const r = delta >= 0 ? clamp(r0 + (255 - r0) * delta) : clamp(r0 * (1 + delta));
    const g = delta >= 0 ? clamp(g0 + (255 - g0) * delta) : clamp(g0 * (1 + delta));
    const b = delta >= 0 ? clamp(b0 + (255 - b0) * delta) : clamp(b0 * (1 + delta));
    return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`;
  }

  function tuneResultHexForDesign2Mono(hexColor, isDark) {
    if (typeof window !== 'undefined' && typeof window.__tuneHexForDesign2Calm === 'function') {
      return window.__tuneHexForDesign2Calm(hexColor, isDark);
    }
    const clean = String(hexColor || '#373b42').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const num = parseInt(full, 16);
    if (!Number.isFinite(num)) return hexColor;
    const r = ((num >> 16) & 255) / 255;
    const g = ((num >> 8) & 255) / 255;
    const b = (num & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    if (s <= 0.08) return hexColor;
    let deg = h * 360;
    if (deg >= 328) {
      deg = 346 + (deg - 328) * 0.42;
      if (deg >= 360) deg -= 360;
      h = deg / 360;
    }
    const isPurple = deg >= 250 && deg < 328;
    const isOchreGold = deg >= 33 && deg <= 64;
    const isTerraCrimson = deg < 33 || deg >= 340;
    const isGreenTeal = deg > 64 && deg <= 196;
    let ns, nl;
    if (!isDark) {
      if (isPurple) {
        ns = Math.min(0.32, Math.max(0.21, s * 0.44 + 0.03));
        nl = Math.min(0.71, Math.max(0.62, l * 0.44 + 0.38));
      } else if (isOchreGold) {
        ns = Math.min(0.44, Math.max(0.33, s * 0.58 + 0.04));
        nl = Math.min(0.74, Math.max(0.65, l * 0.42 + 0.40));
      } else if (isTerraCrimson) {
        ns = Math.min(0.42, Math.max(0.30, s * 0.54 + 0.04));
        nl = Math.min(0.71, Math.max(0.63, l * 0.44 + 0.38));
      } else if (isGreenTeal) {
        ns = Math.min(0.36, Math.max(0.25, s * 0.48 + 0.04));
        nl = Math.min(0.68, Math.max(0.60, l * 0.44 + 0.36));
      } else {
        ns = Math.min(0.36, Math.max(0.25, s * 0.48 + 0.04));
        nl = Math.min(0.70, Math.max(0.61, l * 0.44 + 0.37));
      }
    } else {
      if (isPurple) {
        ns = Math.min(0.35, Math.max(0.22, s * 0.46 + 0.04));
        nl = Math.min(0.62, Math.max(0.49, l * 0.76 + 0.12));
      } else if (isOchreGold) {
        ns = Math.min(0.52, Math.max(0.38, s * 0.70 + 0.05));
        nl = Math.min(0.63, Math.max(0.52, l * 0.78 + 0.10));
      } else if (isTerraCrimson) {
        ns = Math.min(0.47, Math.max(0.34, s * 0.64 + 0.05));
        nl = Math.min(0.62, Math.max(0.50, l * 0.78 + 0.11));
      } else if (isGreenTeal) {
        ns = Math.min(0.44, Math.max(0.29, s * 0.62 + 0.05));
        nl = Math.min(0.57, Math.max(0.46, l * 0.74 + 0.10));
      } else {
        ns = Math.min(0.43, Math.max(0.28, s * 0.58 + 0.05));
        nl = Math.min(0.61, Math.max(0.48, l * 0.76 + 0.11));
      }
    }
    const hue2rgb = (p, q, t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns;
    const p = 2 * nl - q;
    const nr = Math.round(hue2rgb(p, q, h + 1 / 3) * 255);
    const ng = Math.round(hue2rgb(p, q, h) * 255);
    const nb = Math.round(hue2rgb(p, q, h - 1 / 3) * 255);
    return `#${[nr, ng, nb].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
  }

  function tuneResultHexForDesign4Pastel(hexColor, isDark) {
    if (typeof window !== 'undefined' && typeof window.__tuneHexForDesign4Pastel === 'function') {
      return window.__tuneHexForDesign4Pastel(hexColor, isDark, false);
    }
    const clean = String(hexColor || '#e48da4').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const num = parseInt(full, 16);
    if (!Number.isFinite(num)) return hexColor;
    const r = ((num >> 16) & 255) / 255;
    const g = ((num >> 8) & 255) / 255;
    const b = (num & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    if (s <= 0.08) return hexColor;
    let ns = isDark
      ? Math.min(0.39, Math.max(0.28, s * 0.42 + 0.08))
      : Math.min(0.54, Math.max(0.38, s * 0.64 + 0.10));
    let nl = isDark
      ? Math.min(0.61, Math.max(0.55, l * 0.14 + 0.50))
      : Math.min(0.74, Math.max(0.67, l * 0.28 + 0.53));
    if (!isDark && h >= 0.08 && h <= 0.19) {
      nl = Math.min(0.76, Math.max(0.70, nl + 0.015));
      ns = Math.min(0.74, ns + 0.05);
    }
    const hue2rgb = (p, q, t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns;
    const p = 2 * nl - q;
    const nr = Math.round(hue2rgb(p, q, h + 1 / 3) * 255);
    const ng = Math.round(hue2rgb(p, q, h) * 255);
    const nb = Math.round(hue2rgb(p, q, h - 1 / 3) * 255);
    return `#${[nr, ng, nb].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
  }

  function tuneResultHexForDesign3(hexColor, isDark) {
    if (typeof window !== 'undefined' && typeof window.__tuneHexForDesign3Velvet === 'function') {
      return window.__tuneHexForDesign3Velvet(hexColor, isDark);
    }
    const clean = String(hexColor || '#6a4dd4').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const num = parseInt(full, 16);
    if (!Number.isFinite(num)) return hexColor;
    let r = ((num >> 16) & 255) / 255;
    let g = ((num >> 8) & 255) / 255;
    let b = (num & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    const ns = s < 0.12 ? s : Math.min(0.76, s * 1.12 + 0.03);
    const nl = isDark ? Math.min(0.74, Math.max(0.46, l * 1.04 + 0.015)) : Math.min(0.72, Math.max(0.44, l * 0.99));
    const hue2rgb = (p, q, t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    let nr, ng, nb;
    if (ns === 0) {
      nr = ng = nb = nl;
    } else {
      const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns;
      const p = 2 * nl - q;
      nr = hue2rgb(p, q, h + 1 / 3);
      ng = hue2rgb(p, q, h);
      nb = hue2rgb(p, q, h - 1 / 3);
    }
    return `#${[nr, ng, nb].map(v => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0')).join('')}`;
  }

  const CAL_PAGENUM_STORAGE_KEY = 'yukimi_cal_exp_show_pagenum_v1';

  const state = {
    topPage: 'summary',
    activeSheet: 'overview',
    ratio: '16_9',
    imgFit: 'full',
    theme: 'light',
    showPageNum: false,
    batchSheets: new Set(SHEET_DEFS.map(d => d.key)),
    batchMenuOpen: false
  };

  function isCalPageNumberEnabled() {
    const chk = domEl('calExpOptPageNum');
    if (chk) return !!chk.checked;
    if (typeof state.showPageNum === 'boolean' && state.showPageNum) return true;
    try {
      return localStorage.getItem(CAL_PAGENUM_STORAGE_KEY) === '1';
    } catch (e) {
      return !!state.showPageNum;
    }
  }

  const _imgCache = new Map();
  let _renderGen = 0;
  let _origRenderFns = {};
  let _activeSheetAccent = '#7c5cc4';

  // ライトモードの淡色バッジ背景上で文字がくっきり読める濃い同系色テキストカラーを算出
  function resolveReadableAccentTextHex(hexColor, isDark) {
    if (isDark) return '#f5f3ff';
    const clean = String(hexColor || '#7c5cc4').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const num = parseInt(full, 16);
    if (!Number.isFinite(num)) return '#5b34a8';
    const r = Math.max(0, Math.round(((num >> 16) & 255) * 0.72));
    const g = Math.max(0, Math.round(((num >> 8) & 255) * 0.68));
    const b = Math.max(0, Math.round((num & 255) * 0.76));
    return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`;
  }

  function domEl(id) {
    return document.getElementById(id);
  }

  function cleanOneLine(s) {
    if (typeof cleanSingleLineField === 'function') return cleanSingleLineField(s || '');
    return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function resolveEventColor(tp, isDarkOpt) {
    const dark = typeof isDarkOpt === 'boolean' ? isDarkOpt : isCurrentThemeDark();
    const key = cleanOneLine(tp || 'Live') || 'Live';
    if (typeof getEventTypeColor === 'function') {
      const c = getEventTypeColor(key, dark);
      if (c) return c;
    }
    const tbl = dark ? DEFAULT_EVENT_TYPE_COLORS_DARK : DEFAULT_EVENT_TYPE_COLORS_LIGHT;
    if (tbl[key]) return tbl[key];
    if (/リリイベ|リリース/i.test(key)) return tbl['リリイベ'];
    if (/お話会|お話し会|チェキ|サイン/i.test(key)) return tbl['お話会'];
    if (/特典会/i.test(key)) return tbl['特典会'];
    if (/ファンミ/i.test(key)) return tbl['ファンミ'];
    if (/online|オンライン/i.test(key)) return tbl['Online Live'];
    if (/guest|ゲスト/i.test(key)) return tbl['LIVE (Guest)'];
    if (/ワンマン/i.test(key)) return tbl['ワンマン'];
    if (/ツアー/i.test(key)) return tbl['ツアー'];
    if (/対バン/i.test(key)) return tbl['対バン'];
    if (/フェス/i.test(key)) return tbl['フェス'];
    return tbl['Live'];
  }

  function resolveStreamTagColor(tag, isDarkOpt) {
    const dark = typeof isDarkOpt === 'boolean' ? isDarkOpt : isCurrentThemeDark();
    const key = cleanOneLine(tag || '雑談') || '雑談';
    if (typeof getStreamCatColor === 'function') {
      const c = getStreamCatColor(key, dark);
      if (c) return c;
    }
    const tbl = dark ? DEFAULT_STREAM_TAG_COLORS_DARK : DEFAULT_STREAM_TAG_COLORS_LIGHT;
    if (tbl[key]) return tbl[key];
    const pool = dark
      ? ['#4f9da6', '#d18b4b', '#7378cf', '#cc6892', '#6ba368', '#4e8ec4', '#b870b5', '#c4795b']
      : ['#74b8c2', '#e4ac6c', '#9094de', '#e088ae', '#84be84', '#78ace0', '#c88ec6', '#dc9c80'];
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    return pool[h % pool.length];
  }

  function resolveTabSyncedFullTypeColor(tp, isDark) {
    const k = cleanOneLine(tp || 'Solo');
    if (/^(?:live\s*action|実写(?:動画|mv)?)$/i.test(k)) {
      return isDark ? ORIG_BAR_COLORS.liveActionDk : ORIG_BAR_COLORS.liveAction;
    }
    if (/^solo$/i.test(k)) return isDark ? ORIG_BAR_COLORS.utawakuDk : ORIG_BAR_COLORS.utawaku;
    if (/^collab$/i.test(k)) return isDark ? ORIG_BAR_COLORS.collabBlueDk : ORIG_BAR_COLORS.collabBlue;
    if (/^original$/i.test(k)) return isDark ? ORIG_BAR_COLORS.origCoralDk : ORIG_BAR_COLORS.origCoral;
    if (/^(?:vocaloid|ボカロ)$/i.test(k)) {
      return isDark ? ORIG_BAR_COLORS.vocaloidDk : ORIG_BAR_COLORS.vocaloid;
    }
    const origGetter = window.__origConfigGetFullTypeColor || (typeof getFullTypeColor === 'function' ? getFullTypeColor : null);
    if (typeof origGetter === 'function') {
      const c = origGetter(k);
      if (c) {
        return (!isDark && typeof getThemeDisplayColor === 'function') ? getThemeDisplayColor(c) : c;
      }
    }
    return isDark ? ORIG_BAR_COLORS.karaokeDk : ORIG_BAR_COLORS.karaoke;
  }

  function resolveTabSyncedSetlistBucketColor(bkt, isDark) {
    if (bkt === 'カラオケ') return isDark ? ORIG_BAR_COLORS.karaokeDk : ORIG_BAR_COLORS.karaoke;
    if (bkt === 'LIVE(solo)' || /^solo$/i.test(bkt)) return isDark ? ORIG_BAR_COLORS.origCoralDk : ORIG_BAR_COLORS.origCoral;
    if (bkt === 'LIVE(Comp)' || /^comp$/i.test(bkt)) return isDark ? ORIG_BAR_COLORS.collabBlueDk : ORIG_BAR_COLORS.collabBlue;
    if (bkt === 'LIVE(Guest)' || /^guest$/i.test(bkt)) return isDark ? ORIG_BAR_COLORS.liveGuestDk : ORIG_BAR_COLORS.liveGuest;
    return isDark ? ORIG_BAR_COLORS.utawakuDk : ORIG_BAR_COLORS.utawaku;
  }

  function resolveTabSyncedReleaseColor(tp, isDark = false) {
    const k = cleanOneLine(tp || '');
    if (typeof getReleaseTypeColor === 'function') {
      const c = getReleaseTypeColor(k, isDark);
      if (c) return c;
    }
    if (/single|シングル/i.test(k)) return isDark ? ORIG_BAR_COLORS.utawakuDk : ORIG_BAR_COLORS.utawaku;
    if (/ep|mini|ミニ/i.test(k)) return isDark ? ORIG_BAR_COLORS.origCoralDk : ORIG_BAR_COLORS.origCoral;
    if (/参加|コンピ|comp/i.test(k)) return isDark ? '#5ba4c4' : '#72b8d6';
    return isDark ? ORIG_BAR_COLORS.releaseDk : ORIG_BAR_COLORS.release;
  }

  // Youtube一覧のバッジ色を行番号ではなく「チャンネル単位」で一意に固定（Youtubeタブ・カレンダーとも完全一致）
  function resolveTabSyncedYoutubeChColor(ch, isDark = false) {
    const k = cleanOneLine(ch || '') || '雪見サブ';
    if (typeof getYoutubeChannelColor === 'function') {
      const c = getYoutubeChannelColor(k, isDark);
      if (c) return c;
    }
    if (/モノパレ.*サブ|mono\s*palette.*sub/i.test(k)) return isDark ? '#5ba4c4' : '#72b8d6';
    if (/モノパレ|mono\s*palette/i.test(k)) return isDark ? ORIG_BAR_COLORS.utawakuDk : ORIG_BAR_COLORS.utawaku;
    if (/雪見.*サブ|yukimi.*sub/i.test(k)) return isDark ? ORIG_BAR_COLORS.collabBlueDk : ORIG_BAR_COLORS.collabBlue;
    if (/^(?:雪見|yukimi)$/i.test(k)) return isDark ? ORIG_BAR_COLORS.origCoralDk : ORIG_BAR_COLORS.origCoral;
    if (/^(?:外部|外部出演|その他|other)$/i.test(k)) return isDark ? ORIG_BAR_COLORS.liveActionDk : ORIG_BAR_COLORS.liveAction;

    const norm = k.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    let h = 0;
    for (let i = 0; i < norm.length; i++) h = (h * 31 + norm.charCodeAt(i)) >>> 0;
    const extLight = ['#6fb894', '#e6b368', '#6ebbb4', '#e49670', '#8588de', '#be88ca', '#9ec082', '#e282b8'];
    const extDark  = ['#55a37e', '#d6a052', '#52a29b', '#d2825b', '#767ad0', '#ae76bc', '#86aa6a', '#d470aa'];
    const pool = isDark ? extDark : extLight;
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
      const calPgSaved = localStorage.getItem(CAL_PAGENUM_STORAGE_KEY);
      if (calPgSaved === '1' || calPgSaved === '0') {
        state.showPageNum = calPgSaved === '1';
      } else if (typeof p.showPageNum === 'boolean') {
        state.showPageNum = p.showPageNum;
      }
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
        showPageNum: !!state.showPageNum,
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
    const dMode = getActiveDesignMode();
    if (dMode === '4') {
      return isDark ? { ...DESIGN4_PALETTES.dark } : { ...DESIGN4_PALETTES.light };
    }
    if (dMode === '3') {
      return isDark ? { ...DESIGN3_PALETTES.dark } : { ...DESIGN3_PALETTES.light };
    }
    if (dMode === '2') {
      return isDark ? { ...DESIGN2_PALETTES.dark } : { ...DESIGN2_PALETTES.light };
    }
    const base = isDark ? FALLBACK_PALETTES.dark : FALLBACK_PALETTES.light;
    const sh = getShared();
    if (sh && sh.CAL_EXP_PALETTES) {
      const p = isDark ? sh.CAL_EXP_PALETTES.dark : sh.CAL_EXP_PALETTES.light;
      return { ...p, ...base, pageBg: isDark ? (p.pageBg || base.pageBg) : '#ffffff' };
    }
    return { ...base, pageBg: isDark ? base.pageBg : '#ffffff' };
  }

  function drawDesign3AuroraBackdrop(ctx, widthPt, heightPt, isDark) {
    if (!isDesignMode3()) return;
    ctx.save();
    const bgLin = ctx.createLinearGradient(0, 0, widthPt * 0.45, heightPt);
    if (isDark) {
      bgLin.addColorStop(0, '#060b24');
      bgLin.addColorStop(0.48, '#0b0e32');
      bgLin.addColorStop(0.80, '#111038');
      bgLin.addColorStop(1, '#14152c');
    } else {
      bgLin.addColorStop(0, '#c7e0ec');
      bgLin.addColorStop(0.44, '#d4d3f2');
      bgLin.addColorStop(0.74, '#e5dff4');
      bgLin.addColorStop(1, '#f2f3e8');
    }
    ctx.fillStyle = bgLin;
    ctx.fillRect(0, 0, widthPt, heightPt);

    const blobs = isDark
      ? [
          { cx: widthPt * 0.10, cy: heightPt * 0.08, r: widthPt * 0.50, rgba: 'rgba(62, 148, 178, 0.28)' },
          { cx: widthPt * 0.88, cy: heightPt * 0.16, r: widthPt * 0.48, rgba: 'rgba(152, 78, 214, 0.30)' },
          { cx: widthPt * 0.48, cy: heightPt * 0.48, r: widthPt * 0.54, rgba: 'rgba(98, 84, 214, 0.26)' }
        ]
      : [
          { cx: widthPt * 0.10, cy: heightPt * 0.08, r: widthPt * 0.52, rgba: 'rgba(154, 207, 226, 0.62)' },
          { cx: widthPt * 0.88, cy: heightPt * 0.16, r: widthPt * 0.48, rgba: 'rgba(196, 138, 236, 0.46)' },
          { cx: widthPt * 0.50, cy: heightPt * 0.96, r: widthPt * 0.58, rgba: 'rgba(244, 245, 232, 0.78)' }
        ];
    blobs.forEach(b => {
      const grad = ctx.createRadialGradient(b.cx, b.cy, 0, b.cx, b.cy, b.r);
      grad.addColorStop(0, b.rgba);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, widthPt, heightPt);
    });

    // 案A エディトリアル大円弧 ＋ 細十字クロスヘア ＋ ドットマトリクス (v328)
    ctx.strokeStyle = isDark ? 'rgba(164, 167, 227, 0.18)' : 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(widthPt * 0.90, heightPt * 0.24, widthPt * 0.27, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(widthPt * 0.50, heightPt * 0.08);
    ctx.lineTo(widthPt * 0.50, heightPt * 0.18);
    ctx.moveTo(widthPt * 0.47, heightPt * 0.13);
    ctx.lineTo(widthPt * 0.53, heightPt * 0.13);
    ctx.stroke();

    ctx.fillStyle = isDark ? 'rgba(164, 167, 227, 0.24)' : 'rgba(255, 255, 255, 0.58)';
    for (let gx = 0; gx < 7; gx++) {
      for (let gy = 0; gy < 3; gy++) {
        ctx.beginPath();
        ctx.arc(widthPt * 0.56 + gx * 6.5, heightPt * 0.16 + gy * 6.0, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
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
    if (isDesignMode2()) {
      const calmCol = tuneResultHexForDesign2Mono(hexColor, isDark);
      ctx.save();
      ctx.font = `600 ${fontPt}px "Plus Jakarta Sans", "DM Sans", "Noto Sans JP", sans-serif`;
      const padX2 = 5.0;
      const w2 = Math.ceil(ctx.measureText(label).width) + padX2 * 2;
      roundRectPath(ctx, x, y, w2, h, 2.2);
      ctx.fillStyle = hexToRgbaSafe(calmCol, isDark ? 0.18 : 0.11);
      ctx.fill();
      ctx.fillStyle = isDark ? '#e5e7eb' : resolveReadableAccentTextHex(calmCol, false);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + w2 / 2, y + h / 2 + 0.2);
      ctx.restore();
      return w2;
    }
    const isD3 = isDesignMode3() || isDesignMode4();
    const effColor = isDesignMode3() ? tuneResultHexForDesign3(hexColor, isDark) : hexColor;
    ctx.save();
    ctx.font = `700 ${fontPt}px "Inter", "Noto Sans JP", sans-serif`;
    const padX = isD3 ? 5.6 : 4.8;
    const w = Math.ceil(ctx.measureText(label).width) + padX * 2;
    roundRectPath(ctx, x, y, w, h, isD3 ? (h / 2) : 2.0);
    ctx.fillStyle = hexToRgbaSafe(effColor, isDark ? (isD3 ? 0.20 : 0.22) : 0.12);
    ctx.fill();
    if (!isDesignMode2() && !isD3) {
      ctx.strokeStyle = hexToRgbaSafe(effColor, isDark ? 0.48 : 0.30);
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    ctx.fillStyle = isDark ? '#f1f5f9' : resolveReadableAccentTextHex(effColor, false);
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
    ctx.font = `700 ${fontPt}px "Inter", "Noto Sans JP", sans-serif`;
    const iconW = 7.6;
    const padX = 4.0;
    const gap = 2.4;
    const tw = Math.ceil(ctx.measureText(label).width);
    const w = padX * 2 + iconW + gap + tw;

    const isD3Link = isDesignMode3() || isDesignMode4();
    roundRectPath(ctx, x, y, w, h, isD3Link ? (h / 2) : 2.0);
    ctx.fillStyle = hexToRgbaSafe(hexColor, isDark ? (isD3Link ? 0.22 : 0.24) : 0.11);
    ctx.fill();
    if (!isD3Link) {
      ctx.strokeStyle = hexToRgbaSafe(hexColor, isDark ? 0.52 : 0.32);
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }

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

  // 初披露曲用のシャープな5角星ベクター描画（公演種別の●丸ドットと一目で区別でき、箱囲いを使わない）
  function drawVectorStar(ctx, cx, cy, outerR, color) {
    const innerR = outerR * 0.44;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = (i % 2 === 0) ? outerR : innerR;
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  // タブ画面のランキング（1位ゴールド・2位シルバー・3位ブロンズ・4位以降ソフトパープル丸バッジ）と統一した順位バッジ描画
  function drawTabStyleRankBadge(ctx, cx, cy, radius, rankNum, isDark) {
    ctx.save();
    if (isDesignMode2()) {
      const numStr2 = String(rankNum);
      const fontPt2 = numStr2.length >= 2
        ? Math.max(5.5, Math.round(radius * 1.05 * 10) / 10)
        : Math.max(6.2, Math.round(radius * 1.18 * 10) / 10);
      if (rankNum === 1) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? '#f4f5f7' : '#111215';
        ctx.fill();
        ctx.fillStyle = isDark ? '#111215' : '#ffffff';
      } else if (rankNum <= 3) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? '#22252e' : '#f1f2f5';
        ctx.fill();
        ctx.fillStyle = isDark ? '#f4f5f7' : '#111215';
      } else {
        ctx.fillStyle = isDark ? '#868c99' : '#808693';
      }
      ctx.font = `${rankNum <= 3 ? 700 : 600} ${fontPt2}px "Plus Jakarta Sans", "DM Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(numStr2, cx, cy + 0.25);
      ctx.restore();
      return;
    }

    const d3 = isDesignMode3();
    const d4 = isDesignMode4();
    let bgFill;
    let fgCol;
    if (d4) {
      if (rankNum === 1) {
        bgFill = isDark ? '#e58fa6' : '#e48da4';
        fgCol = '#ffffff';
      } else if (rankNum === 2) {
        bgFill = isDark ? '#94c2e8' : '#8ebbe0';
        fgCol = '#ffffff';
      } else if (rankNum === 3) {
        bgFill = isDark ? '#bea8e6' : '#b8a2e0';
        fgCol = '#ffffff';
      } else {
        bgFill = isDark ? '#2d2129' : '#fcecf1';
        fgCol = isDark ? '#d7c6ce' : '#786169';
      }
    } else if (d3) {
      if (rankNum === 1) {
        const rg = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
        rg.addColorStop(0, '#7c3aed');
        rg.addColorStop(0.50, '#c026d3');
        rg.addColorStop(1, '#f43f5e');
        bgFill = rg;
        fgCol = '#ffffff';
      } else if (rankNum === 2) {
        const rg = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
        rg.addColorStop(0, '#4338ca');
        rg.addColorStop(0.54, '#6366f1');
        rg.addColorStop(1, '#8b5cf6');
        bgFill = rg;
        fgCol = '#ffffff';
      } else if (rankNum === 3) {
        const rg = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
        rg.addColorStop(0, '#7e22ce');
        rg.addColorStop(0.52, '#a855f7');
        rg.addColorStop(1, '#e879f9');
        bgFill = rg;
        fgCol = '#ffffff';
      } else {
        bgFill = isDark ? 'rgba(196, 181, 253, 0.10)' : 'rgba(124, 92, 196, 0.085)';
        fgCol = isDark ? '#a59cc4' : '#70658e';
      }
    } else if (rankNum === 1) {
      bgFill = isDark ? '#eab308' : '#e6b400';
      fgCol = '#ffffff';
    } else if (rankNum === 2) {
      bgFill = isDark ? '#8b99af' : '#94a3b8';
      fgCol = '#ffffff';
    } else if (rankNum === 3) {
      bgFill = isDark ? '#c2560c' : '#b84a06';
      fgCol = '#ffffff';
    } else {
      bgFill = isDark ? 'rgba(168, 85, 247, 0.22)' : '#f3e8ff';
      fgCol = isDark ? '#e9d5ff' : '#8619d4';
    }

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = bgFill;
    ctx.fill();

    const numStr = String(rankNum);
    const fontPt = numStr.length >= 2
      ? Math.max(5.5, Math.round(radius * 1.06 * 10) / 10)
      : Math.max(6.2, Math.round(radius * 1.20 * 10) / 10);
    const numFont = resolveDesignNumberFont();
    ctx.font = `700 ${fontPt}px ${numFont}`;
    ctx.fillStyle = fgCol;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numStr, cx, cy + 0.25);
    ctx.restore();
  }

  // フラット＆ライン基調のデザイン方向と統一しつつ、左アクセントバー＋10.2pt太字＋2トーン下線で小項目が明確に際立つセクションヘッダー
  function drawVectorSparkle4(ctx, cx, cy, outerR, fillColor) {
    ctx.save();
    ctx.fillStyle = fillColor;
    const rOut = Math.max(1.8, Number(outerR) || 3.2);
    const rIn = rOut * 0.27;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 4;
      const r = (i % 2 === 0) ? rOut : rIn;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSectionHeader(ctx, x, y, w, title, rightPillText, subNoteText, pal, isDark, dotLegend = null, accentOverride = '') {
    ctx.save();
    const d2 = isBentoCardDesign();
    const d4 = isDesignMode4();
    const d3 = isDesignMode3() || d4;
    const rawSecAccent = accentOverride || _activeSheetAccent || pal.headerBrandBar || '#7c5cc4';
    const secAccent = d4 ? tuneResultHexForDesign4Pastel(rawSecAccent, isDark) : rawSecAccent;
    const midY = y + 7.2;

    if (d4) {
      // デザイン4：タイトル先頭は二重丸（◎）ではなくガーリーな白抜きハート「♡」に統一 (v328)
      ctx.save();
      ctx.font = '700 8.8px "Zen Maru Gothic", "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
      ctx.fillStyle = secAccent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('♡', x + 0.2, midY + 0.2);
      ctx.restore();
    } else if (d3) {
      // デザイン3（案C）：先頭の✦を廃し、英字リード＋スラッシュ＋日本語見出しで組版 (v328)
    } else if (d2) {
      // デザイン2：メインフレームはモノクロ（墨黒／ライトグレー）の細身縦アクセントラインに統一
      roundRectPath(ctx, x + 0.5, midY - 5.2, 2.2, 10.4, 1.0);
      ctx.fillStyle = isDark ? '#c4c9d4' : '#262930';
      ctx.fill();
    } else {
      // デザイン1：左端の種別/シートカラー縦アクセントバー
      roundRectPath(ctx, x, midY - 5.8, 3.0, 11.6, 1.2);
      ctx.fillStyle = secAccent;
      ctx.fill();
    }

    const numFont = resolveDesignNumberFont();
    let rightCursorX = x + w;
    if (rightPillText) {
      ctx.font = `600 6.5px ${numFont}`;
      if (isDesignMode2() || isDesignMode3()) {
        // デザイン2・デザイン3：四角い背景・枠囲いを廃止し、右寄せのシャープなタイポグラフィのみで表示
        const tw = Math.ceil(ctx.measureText(rightPillText).width);
        ctx.fillStyle = pal.textMuted;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(rightPillText, rightCursorX, midY + 0.15);
        ctx.textAlign = 'left';
        rightCursorX -= (tw + 10.0);
      } else {
        const pw = Math.ceil(ctx.measureText(rightPillText).width) + (d3 ? 12.6 : 11.0);
        const px = rightCursorX - pw;
        roundRectPath(ctx, px, midY - 5.9, pw, 11.8, d3 ? 5.9 : 2.8);
        ctx.fillStyle = pal.pillBg;
        ctx.fill();
        ctx.fillStyle = pal.pillFg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rightPillText, px + pw / 2, midY + 0.15);
        ctx.textAlign = 'left';
        rightCursorX = px - 10.0;
      }
    }

    if (Array.isArray(dotLegend) && dotLegend.length > 0) {
      const legFontPt = 7.2;
      const gapBetweenItems = 9.5;
      const dividerExtraW = 9.0;
      const itemsMeta = dotLegend.map((d, idx) => {
        const isStar = d.marker === 'star';
        const iconW = isStar ? 8.4 : ((d.smallDot ? 2.4 : 3.4) * 2);
        const iconToText = isStar ? 4.0 : 4.5;
        const hasDiv = !!(d.dividerBefore && idx > 0);
        ctx.font = `${d.boldText ? 700 : 600} ${legFontPt}px "Inter", "Noto Sans JP", sans-serif`;
        const textW = ctx.measureText(String(d.label || '')).width;
        return {
          isStar,
          iconW,
          iconToText,
          hasDiv,
          textW,
          width: (hasDiv ? dividerExtraW : 0) + iconW + iconToText + textW
        };
      });
      const totalLegW = itemsMeta.reduce((a, m) => a + m.width, 0) + gapBetweenItems * (dotLegend.length - 1);
      let lx = rightCursorX - totalLegW;
      rightCursorX = lx - 8.0;
      dotLegend.forEach((d, idx) => {
        const meta = itemsMeta[idx];
        if (meta.hasDiv) {
          ctx.strokeStyle = pal.gridStrongLine;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(lx + 2.5, midY - 4.6);
          ctx.lineTo(lx + 2.5, midY + 4.8);
          ctx.stroke();
          lx += dividerExtraW;
        }
        if (meta.isStar) {
          drawVectorStar(ctx, lx + meta.iconW / 2, midY + 0.1, 4.2, d.color || '#d97706');
        } else if (d4 || isDesignMode3()) {
          const dotR = meta.iconW / 2;
          const spCol = d4
            ? tuneResultHexForDesign4Pastel(d.color || pal.headerBrandBar, isDark)
            : tuneResultHexForDesign3(d.color || pal.headerBrandBar, isDark);
          drawVectorSparkle4(ctx, lx + dotR, midY + 0.1, dotR * 1.18, spCol);
        } else {
          const dotR = meta.iconW / 2;
          ctx.beginPath();
          ctx.arc(lx + dotR, midY + 0.1, dotR, 0, Math.PI * 2);
          ctx.fillStyle = isDesignMode2() ? tuneResultHexForDesign2Mono(d.color || pal.headerBrandBar, isDark, idx) : (d.color || pal.headerBrandBar);
          ctx.fill();
        }

        ctx.font = `${d.boldText ? 700 : 600} ${legFontPt}px "Inter", "Noto Sans JP", sans-serif`;
        ctx.fillStyle = d.textColor || pal.textMain;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(d.label || ''), lx + meta.iconW + meta.iconToText, midY + 0.2);
        lx += (meta.iconW + meta.iconToText + meta.textW) + gapBetweenItems;
      });
    }

    // 2) 見出し本文
    let drawnTitleW = 0;
    const titleX = d4 ? (x + 10.2) : (isDesignMode3() ? (x + 0.5) : (d2 ? (x + 7.8) : (x + 7.2)));
    if (isDesignMode3()) {
      const leadEn = resolveD3HeadingLeadWord(title);
      let cxHdr = titleX;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (leadEn) {
        ctx.font = '800 10.4px "Montserrat", "Space Grotesk", sans-serif';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(leadEn, cxHdr, midY + 0.15);
        cxHdr += ctx.measureText(leadEn).width + 4.0;
        ctx.font = '600 8.5px "Montserrat", sans-serif';
        ctx.fillStyle = pal.textMuted;
        ctx.fillText('/', cxHdr, midY + 0.1);
        cxHdr += ctx.measureText('/').width + 4.0;
      }
      ctx.font = '700 8.4px "Zen Kaku Gothic New", "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textUnit;
      const fittedJp = truncText(ctx, title, Math.max(28, rightCursorX - cxHdr - 4));
      ctx.fillText(fittedJp, cxHdr, midY + 0.2);
      drawnTitleW = (cxHdr - titleX) + ctx.measureText(fittedJp).width;
    } else {
      ctx.font = d4 ? '700 10.0px "Zen Maru Gothic", "Plus Jakarta Sans", "Noto Sans JP", sans-serif' : (d2 ? '700 9.9px "Inter", "Noto Sans JP", sans-serif' : '700 10.2px "Inter", "Noto Sans JP", sans-serif');
      ctx.fillStyle = d2 ? pal.textMain : (isDark ? '#f8fafc' : '#18132a');
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const fittedTitle = truncText(ctx, title, Math.max(36, rightCursorX - titleX - 4));
      ctx.fillText(fittedTitle, titleX, midY + 0.1);
      drawnTitleW = ctx.measureText(fittedTitle).width;
    }

    // 3) セクション見出し下部の区切りライン（デザイン2＝破線ヘアライン、デザイン3＝淡いグラデーション細線）
    const ruleY = y + 15.2;
    ctx.save();
    if (isDesignMode2()) {
      ctx.strokeStyle = isDark ? '#2b2e36' : '#dfe2e7';
      ctx.lineWidth = 0.7;
    } else if (d4) {
      ctx.strokeStyle = pal.sectionDivider;
      ctx.lineWidth = 0.85;
      ctx.setLineDash([2.8, 2.4]);
    } else if (d3) {
      const rg = ctx.createLinearGradient(x, ruleY, x + w, ruleY);
      rg.addColorStop(0, hexToRgbaSafe(secAccent, isDark ? 0.55 : 0.42));
      rg.addColorStop(0.45, hexToRgbaSafe(secAccent, isDark ? 0.14 : 0.12));
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.strokeStyle = rg;
      ctx.lineWidth = 0.9;
    } else {
      ctx.strokeStyle = isDark ? '#232536' : '#eceef3';
      ctx.lineWidth = 0.75;
    }
    ctx.beginPath();
    ctx.moveTo(x, ruleY);
    ctx.lineTo(x + w, ruleY);
    ctx.stroke();
    ctx.restore();

    if (!d2) {
      const accentSpanW = Math.min(w * 0.48, Math.max(26, 7.2 + drawnTitleW + 4));
      ctx.strokeStyle = hexToRgbaSafe(secAccent, isDark ? 0.72 : 0.56);
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(x, ruleY);
      ctx.lineTo(x + accentSpanW, ruleY);
      ctx.stroke();
    }

    let usedH = 16.0;
    if (subNoteText) {
      ctx.font = '600 6.6px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncText(ctx, subNoteText, w), x, y + 20.8);
      usedH = 26.0;
    }
    ctx.restore();
    return usedH;
  }

  function drawGridDividerLine(ctx, x1, y1, x2, y2, pal) {
    ctx.save();
    ctx.strokeStyle = pal.sectionDivider;
    ctx.lineWidth = isDesignMode2() ? 0.65 : 0.85;
    if (isDesignMode4()) {
      ctx.setLineDash([3.0, 2.8]);
    }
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
    const url = String(item.url || '').trim();
    if (typeof getVideoThumbnailInfo === 'function' && (url || rawThumb)) {
      try {
        const info = getVideoThumbnailInfo(url, rawThumb);
        if (info && info.thumbUrl) return String(info.thumbUrl).trim();
      } catch (e) {}
    }
    if (rawThumb) return rawThumb;
    const ytId = extractYoutubeIdFallback(url);
    if (ytId) return `https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`;
    return '';
  }

  function isCanvasSafeImg(img) {
    try {
      const c = document.createElement('canvas');
      c.__isAnnualSummaryCanvas = true;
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
      const acc = accentHex || '#7c5cc4';
      ctx.fillStyle = hexToRgbaSafe(acc, isDark ? 0.15 : 0.08);
      ctx.fillRect(x, y, w, h);
      if (fallbackText && w >= 24 && h >= 14) {
        ctx.font = '700 7.0px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = hexToRgbaSafe(acc, isDark ? 0.85 : 0.72);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(truncText(ctx, fallbackText, w - 4), x + w / 2, y + h / 2);
      } else if (w >= 14 && h >= 10) {
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, Math.min(2.2, Math.min(w, h) * 0.14), 0, Math.PI * 2);
        ctx.fillStyle = hexToRgbaSafe(acc, isDark ? 0.42 : 0.32);
        ctx.fill();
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
      if (!isDesignMode2() && (Math.abs(dw - w) > 1.5 || Math.abs(dh - h) > 1.5)) {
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

    if (!isDesignMode2()) {
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
      ctx.lineWidth = 0.6;
      roundRectPath(ctx, x, y, w, h, radius);
      ctx.stroke();
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 3) 年間データ集計エンジン（重複タグ全集計・リンク合算・未歌唱除外・アンコール対応曲順ソート）
  // -------------------------------------------------------------------------
  function formatHoursJa(sec) {
    const tot = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(tot / 3600);
    const m = Math.floor((tot % 3600) / 60);
    return h > 0 ? `${h}時間${String(m).padStart(2, '0')}分` : `${m}分`;
  }

  // 総合（1P目）の平均時間表示と1分単位まで一致させる分四捨五入フォーマッタ
  function formatHoursJaRoundedMin(sec) {
    const totMin = Math.max(0, Math.round((Number(sec) || 0) / 60));
    const h = Math.floor(totMin / 60);
    const m = totMin % 60;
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

  function countDaysInYearRange(year, endMonth) {
    const startUtc = Date.UTC(year, 0, 1);
    const endUtc = Date.UTC(year, endMonth, 0);
    return Math.max(1, Math.round((endUtc - startUtc) / 86400000) + 1);
  }

  // Result「総合（1P目）」と月平均・1日平均・投稿ペースが完全一致する期間除数（対象月数・期間暦日数）を返す
  function resolvePeriodDivisors(year, endMonth) {
    const fullRangeDays = countDaysInYearRange(year, endMonth);
    const monthsDiv = Math.max(1, Number(endMonth) || 12);
    return { monthsDiv, daysDiv: fullRangeDays, fullRangeDays };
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
        // 配信タブと同じく、リンク結合内の取り直し枠（isError=true で回数のみ除外された枠）の時間も含めて合算する
        const durationParts = grp.filter(p => p && !p.isExcluded);
        const totSec = durationParts.reduce((acc, p) => acc + (typeof getStreamSeconds === 'function' ? getStreamSeconds(p) : Math.round((Number(p.hours) || 0) * 3600)), 0);
        const thumbPart = activeParts.find(p => String(p.thumb || '').trim()) || grp.find(p => String(p.thumb || '').trim()) || prim;
        const unionTags = Array.from(new Set(activeParts.flatMap(p => Array.isArray(p.tags) ? p.tags : []).map(cleanOneLine).filter(Boolean)));
        const unionPartners = Array.from(new Set(activeParts.flatMap(p => splitCleanPersons(p.collab))));
        const primTitle = cleanOneLine(prim.title || '(無題)');
        const getPartSec = (p) => (typeof getStreamSeconds === 'function' ? getStreamSeconds(p) : Math.round((Number(p.hours) || 0) * 3600));
        const linkedParts = durationParts.map((p, pIdx) => {
          const rawT = cleanOneLine(p.title || '(無題)');
          return {
            uid: p._uid || '',
            index: pIdx + 1,
            isPrimary: p === prim,
            title: rawT,
            displayTitle: (p !== prim && rawT === primTitle) ? `${rawT} (${pIdx + 1}枠目)` : rawT,
            seconds: getPartSec(p),
            year: Number(p.year) || Number(prim.year),
            month: Number(p.month) || Number(prim.month),
            hour: Number.isFinite(Number(p.hour)) ? Number(p.hour) : (() => {
              const mh = String(p.dateStr || '').match(/(\d{1,2}):\d{2}/);
              return mh ? Number(mh[1]) : 21;
            })(),
            dateStr: String(p.dateStr || '')
          };
        });
        const linkedExtraParts = linkedParts.filter(lp => !lp.isPrimary);
        const linkedSubText = linkedExtraParts.length > 0
          ? `🔗 ${linkedExtraParts.map(lp => lp.displayTitle).join(' ／ ')}`
          : '';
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
          title: primTitle,
          seconds: totSec,
          tags: unionTags.length ? unionTags : ['雑談'],
          partners: unionPartners,
          thumbSrc: resolveRecordThumbSrc('stream', thumbPart),
          thumbPos: thumbPart.thumbPos || prim.thumbPos || '50% 50%',
          isLinked: linkedParts.length >= 2,
          linkedCount: linkedParts.length,
          linkedParts,
          linkedExtraParts,
          linkedSubText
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
        linkedCount: 1,
        linkedParts: [],
        linkedExtraParts: [],
        linkedSubText: ''
      });
    });

    sessions.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    return sessions;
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

  function buildFullAnnualDataset(year, endMonth) {
    const y = Number(year);
    const em = Math.max(1, Math.min(12, Number(endMonth) || 12));
    const { monthsDiv, daysDiv: calDays, fullRangeDays } = resolvePeriodDivisors(y, em);
    const mapToRanked = (freqMap) =>
      Array.from(freqMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'));

    // 1) 配信集計（リンク結合・単独エラー枠時間算入を統一）
    const streams = collectMergedStreamsForPeriod(y, em);
    const durationBuckets = resolveUnifiedStreamDurationBuckets();
    const stMonthlyCntByDur = {};
    durationBuckets.forEach(b => {
      stMonthlyCntByDur[b.label] = Array(12).fill(0);
    });
    const stMonthlyHrsByTime = {};
    TIME_BANDS.forEach(tb => {
      stMonthlyHrsByTime[tb.key] = Array(12).fill(0);
    });
    const resolveTimeBandIdxFromHour = (rawHour, rawDateStr = '') => {
      const hrNum = Number.isFinite(Number(rawHour))
        ? Number(rawHour)
        : (() => {
            const mh = String(rawDateStr || '').match(/(\d{1,2}):\d{2}/);
            return mh ? Number(mh[1]) : 21;
          })();
      const normHr = ((hrNum % 24) + 24) % 24;
      const idx = TIME_BANDS.findIndex(tb => normHr >= tb.from && normHr < tb.to);
      return idx >= 0 ? idx : (TIME_BANDS.length - 1);
    };
    const pickDurationBucketLabel = (secVal) => {
      const s = Math.max(0, Number(secVal) || 0);
      for (let i = 0; i < durationBuckets.length; i++) {
        const b = durationBuckets[i];
        if (s >= b.minSec && (s < b.maxSec || i === durationBuckets.length - 1)) {
          return b.label;
        }
      }
      return durationBuckets[durationBuckets.length - 1].label;
    };

    const stAllTagFreq = new Map();
    let stTotalTagHits = 0;
    const hmCount = Array.from({ length: TIME_BANDS.length }, () => Array(7).fill(0));
    const stDayMap = new Map();

    streams.forEach(s => {
      const mIdx = s.month - 1;
      const durLbl = pickDurationBucketLabel(s.seconds);
      stMonthlyCntByDur[durLbl][mIdx] += 1;

      if (s.isLinked && Array.isArray(s.linkedParts) && s.linkedParts.length > 0) {
        s.linkedParts.forEach(lp => {
          const pSec = Math.max(0, Number(lp.seconds) || 0);
          if (pSec <= 0) return;
          const pMonthIdx = (Number(lp.year) === y && Number(lp.month) >= 1 && Number(lp.month) <= em)
            ? (Number(lp.month) - 1)
            : mIdx;
          const pBandKey = TIME_BANDS[resolveTimeBandIdxFromHour(lp.hour, lp.dateStr)].key;
          stMonthlyHrsByTime[pBandKey][pMonthIdx] += pSec / 3600;
        });
      } else {
        const sBandKey = TIME_BANDS[resolveTimeBandIdxFromHour(s.hour, s.dateStr)].key;
        stMonthlyHrsByTime[sBandKey][mIdx] += s.seconds / 3600;
      }

      // 1枠に付与されている全カテゴリタグ（重複あり）をすべて集計
      const frameTags = (Array.isArray(s.tags) && s.tags.length) ? s.tags : ['雑談'];
      frameTags.forEach(tg => {
        const cleanTg = cleanOneLine(tg);
        if (!cleanTg) return;
        stAllTagFreq.set(cleanTg, (stAllTagFreq.get(cleanTg) || 0) + 1);
        stTotalTagHits += 1;
      });

      const bandIdx = resolveTimeBandIdxFromHour(s.hour, s.dateStr);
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

    // リンク未結合の単独エラー枠（isError=true かつ !isExcluded：回数のみ除外・時間加算）の秒数も p.1（総合）および上部KPIと同じく時間集計へ算入
    let unlinkedErrTotalSec = 0;
    const rawAllStreams = Array.isArray(appData.streams) ? appData.streams : [];
    const linkIdCounts = new Map();
    rawAllStreams.forEach(rs => {
      if (!rs) return;
      const lid = String(rs.linkId || '').trim();
      if (lid) linkIdCounts.set(lid, (linkIdCounts.get(lid) || 0) + 1);
    });
    rawAllStreams.forEach(es => {
      if (!es || !es.isError || es.isExcluded) return;
      if (Number(es.year) !== y || Number(es.month) < 1 || Number(es.month) > em) return;
      const lid = String(es.linkId || '').trim();
      if (lid && (linkIdCounts.get(lid) || 0) >= 2) return; // リンク結合済み枠は collectMergedStreamsForPeriod 側で合算済み
      const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(es) : Math.round((Number(es.hours) || 0) * 3600);
      if (sec <= 0) return;
      unlinkedErrTotalSec += sec;
      const mIdx = (Number(es.month) || 1) - 1;
      const eBandKey = TIME_BANDS[resolveTimeBandIdxFromHour(es.hour, es.dateStr)].key;
      stMonthlyHrsByTime[eBandKey][mIdx] += sec / 3600;
      const dayKey = `${es.year}-${String(es.month).padStart(2, '0')}-${String(es.day || 1).padStart(2, '0')}`;
      if (stDayMap.has(dayKey)) {
        stDayMap.get(dayKey).totalSeconds += sec;
      }
    });

    const totalStreamSec = streams.reduce((a, s) => a + s.seconds, 0) + unlinkedErrTotalSec;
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

      const resolveBkt = (rawType) => {
        if (wantLive) return classifyLiveSubBucket(rawType);
        const tp = typeof normalizeSetlistType === 'function' ? normalizeSetlistType(rawType) : cleanOneLine(rawType || '歌枠');
        return /カラオケ/i.test(tp) ? 'カラオケ' : '歌枠';
      };

      rows.forEach(r => {
        const mIdx = (Number(r.month) || 1) - 1;
        const bkt = resolveBkt(r.type);
        monthlySongsByBucket[bkt][mIdx] += 1;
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

      // 本編曲順（1, 2, ...）→ アンコール（EN1, EC1, アンコール...）→ Wアンコール → 曲順未設定（元配列順）の順に正確に並べる
      const parseTrackOrderTuple = (r, fallbackIdx) => {
        const raw = (r && r.trackOrder !== undefined && r && r.trackOrder !== null && String(r.trackOrder).trim() !== '')
          ? r.trackOrder
          : ((r && r.order !== undefined && r && r.order !== null && String(r.order).trim() !== '') ? r.order : null);
        if (raw === null) return { tier: 3, num: fallbackIdx, sub: 0, idx: fallbackIdx };
        const s = String(raw).normalize('NFKC').trim();
        if (!s) return { tier: 3, num: fallbackIdx, sub: 0, idx: fallbackIdx };

        if (/^(?:OP|SE|OPENING|INTRO)\b/i.test(s)) {
          const mOp = s.match(/(\d+(?:\.\d+)?)/);
          return { tier: -1, num: mOp ? Number(mOp[1]) : 0, sub: 0, idx: fallbackIdx };
        }
        const mWEn = s.match(/^(?:W\s*(?:EN|EC|ENC|ENCORE|アンコール)|ダブルアンコール|2ND\s*ENCORE)\s*[-.#:]?\s*(\d+(?:\.\d+)?)?/i);
        if (mWEn) {
          return { tier: 2, num: mWEn[1] ? Number(mWEn[1]) : 1, sub: 0, idx: fallbackIdx };
        }
        const mEn = s.match(/^(?:EN|EC|ENC|ENCORE|アンコール)\s*[-.#:]?\s*(\d+(?:\.\d+)?)?/i);
        if (mEn) {
          return { tier: 1, num: mEn[1] ? Number(mEn[1]) : 1, sub: 0, idx: fallbackIdx };
        }
        const mMain = s.match(/^(?:#|M|TR\.?|TRACK\s*)?\s*(\d+(?:\.\d+)?)(?:\s*[-_]\s*(\d+))?/i);
        if (mMain) {
          return { tier: 0, num: Number(mMain[1]), sub: mMain[2] ? Number(mMain[2]) : 0, idx: fallbackIdx };
        }
        return { tier: 2.5, num: fallbackIdx, sub: 0, idx: fallbackIdx };
      };

      const sortRowsByExactTrackOrder = (rawArr) =>
        rawArr
          .map((r, i) => ({ r, key: parseTrackOrderTuple(r, i) }))
          .sort((a, b) =>
            (a.key.tier - b.key.tier) ||
            (a.key.num - b.key.num) ||
            (a.key.sub - b.key.sub) ||
            (a.key.idx - b.key.idx)
          )
          .map(x => x.r);

      const partOrderRank = (titleStr) => {
        const s = String(titleStr || '');
        if (/(?:[1１]部|昼公演|昼の部|\bday\b)/i.test(s)) return 1;
        if (/(?:[2２]部|夜公演|夜の部|\bnight\b)/i.test(s)) return 2;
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
        const orderedRaw = sortRowsByExactTrackOrder(ss.rawRows);
        ss.rawRows = orderedRaw;
        ss.orderedSongs = orderedRaw.map(r => {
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

    // 4) Full動画集計（Live Action も動画タブと同一分類・落ち着いた緑で独立集計）
    const fulls = (appData.fullVideos || [])
      .filter(v => {
        if (!v || Number(v.year) !== y || Number(v.month) < 1 || Number(v.month) > em) return false;
        return !(typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded);
      })
      .slice()
      .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    const fvMonthlyByType = {};
    const fvTypeCounts = new Map();
    const fvCanonLabelByNorm = new Map();
    const resolveFullCanonLabel = (rawTp) => {
      const t = cleanOneLine(rawTp || 'Solo') || 'Solo';
      if (/^solo$/i.test(t)) return 'Solo';
      if (/^collab$/i.test(t)) return 'Collab';
      if (/^original$/i.test(t)) return 'Original';
      const nk = t.toLowerCase().replace(/\s+/g, ' ');
      if (!fvCanonLabelByNorm.has(nk)) fvCanonLabelByNorm.set(nk, t);
      return fvCanonLabelByNorm.get(nk);
    };
    const fvCollabFreq = new Map();
    const fvCompFreq = new Map();

    const enrichedFulls = fulls.map(v => {
      const tp = resolveFullCanonLabel(v.type);
      const mIdx = (Number(v.month) || 1) - 1;
      if (!fvMonthlyByType[tp]) fvMonthlyByType[tp] = Array(12).fill(0);
      fvMonthlyByType[tp][mIdx] += 1;
      fvTypeCounts.set(tp, (fvTypeCounts.get(tp) || 0) + 1);

      const partners = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : splitCleanPersons(v.vocal);
      partners.forEach(p => fvCollabFreq.set(p, (fvCollabFreq.get(p) || 0) + 1));
      splitCleanPersons(v.composer).forEach(p => fvCompFreq.set(p, (fvCompFreq.get(p) || 0) + 1));

      return {
        dateDisp: `${String(v.month).padStart(2, '0')}/${String(v.day).padStart(2, '0')}`,
        title: cleanOneLine(v.title || '(無題)'),
        type: tp,
        composer: cleanOneLine(v.composer || ''),
        partners,
        thumbSrc: resolveRecordThumbSrc('full', v),
        thumbPos: v.thumbPos || '50% 50%'
      };
    });

    // 5) Short動画集計（集計対象のKPI・グラフは !isExcluded のみを集計し、下段の全投稿リストには集計除外のXのみ投稿も併載）
    const allPeriodShorts = (appData.shortVideos || [])
      .filter(v => v && Number(v.year) === y && Number(v.month) >= 1 && Number(v.month) <= em)
      .slice()
      .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));

    const shorts = allPeriodShorts.filter(v => !v.isExcluded);
    const excludedXShorts = allPeriodShorts.filter(v => !!v.isExcluded);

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
        sortKey: String(v.sortKey || ''),
        title: cleanOneLine(v.title || '(無題)'),
        isFullRel,
        isExcludedX: false,
        composer: cleanOneLine(v.composer || ''),
        thumbSrc: resolveRecordThumbSrc('short', v),
        thumbPos: v.thumbPos || '50% 50%'
      };
    });

    const enrichedAllListShorts = allPeriodShorts.map(v => ({
      dateDisp: `${String(v.month).padStart(2, '0')}/${String(v.day).padStart(2, '0')}`,
      sortKey: String(v.sortKey || ''),
      title: cleanOneLine(v.title || '(無題)'),
      isFullRel: !v.isExcluded && v.category === 'Full関連',
      isExcludedX: !!v.isExcluded,
      composer: cleanOneLine(v.composer || ''),
      thumbSrc: resolveRecordThumbSrc('short', v),
      thumbPos: v.thumbPos || '50% 50%'
    }));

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

    // 「枠の長さ」区分定義のみ配信タブと共有し、時間・回数・月平均は未丸めの総秒数(totalStreamSec)から算出して「総合(1P目)」と0.1h単位まで完全一致させる
    const officialHours1Str = formatHours1(totalStreamSec);
    const officialCountVal = streams.length;

    return {
      year: y,
      endMonth: em,
      monthsDiv,
      calDays,
      fullRangeDays,
      streaming: {
        count: officialCountVal,
        totalSeconds: totalStreamSec,
        officialHours1Str,
        avgSeconds: avgStreamSec,
        activeDays: stDayMap.size,
        maxStreak,
        maxDayObj: topDays[0] || null,
        durationBuckets,
        monthlyCntByDur: stMonthlyCntByDur,
        monthlyHrsByTime: stMonthlyHrsByTime,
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
        typeList: (() => {
          const basePriority = ['Solo', 'Collab', 'Original'];
          const seen = new Set();
          const ordered = [];
          basePriority.forEach(k => {
            if (fvTypeCounts.has(k)) {
              seen.add(k);
              ordered.push({ label: k, count: fvTypeCounts.get(k) });
            }
          });
          Array.from(fvTypeCounts.entries())
            .filter(([k]) => !seen.has(k))
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
            .forEach(([k, cnt]) => ordered.push({ label: k, count: cnt }));
          return ordered;
        })(),
        collabRanked: mapToRanked(fvCollabFreq),
        composerRanked: mapToRanked(fvCompFreq)
      },
      short: {
        items: enrichedShorts,
        allListItems: enrichedAllListShorts,
        count: enrichedShorts.length,
        excludedXCount: excludedXShorts.length,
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
  // KPIの補足行数（0行 / 1行 / 2行）に応じて無理な空白を作らない最適なKPI帯高さを算出
  function measureKpiStripHeight(kpis) {
    let maxSub = 0;
    (kpis || []).forEach(k => {
      if (k && String(k.sub2 || '').trim()) maxSub = Math.max(maxSub, 2);
      else if (k && String(k.sub1 || '').trim()) maxSub = Math.max(maxSub, 1);
    });
    if (maxSub >= 2) return 56.4;
    if (maxSub === 1) return 47.4;
    return 37.6;
  }

  function applyAdaptiveKpiFrame(ctx, frame, kpis, pal, isDark) {
    const effKpiH = measureKpiStripHeight(kpis);
    drawKpiStrip(ctx, frame.padX, frame.kpiY, frame.contentW, effKpiH, kpis, pal, isDark);
    const bodyTop = frame.kpiY + effKpiH + 8.6;
    const bodyH = frame.heightPt - bodyTop - (frame.padBot || 10.0);
    return { bodyTop, bodyH };
  }

  const D4_KPI_SCRIPT_WORDS = {
    '配信回数': 'Streams',
    '総配信時間': 'Hours',
    '歌枠回数': 'Singing',
    'イベント': 'Events',
    'Full動画': 'Movies',
    'Short動画': 'Shorts',
    '1枠平均時間': 'Average',
    '配信日数': 'Active',
    '最長配信日': 'Best Day',
    '実施回数': 'Sessions',
    '総歌唱曲数': 'Songs',
    'ユニーク曲数': 'Unique',
    '初披露曲数': 'Debut',
    '1枠平均曲数': 'Average',
    '公演数': 'Stages',
    '総披露曲数': 'Setlist',
    '1公演平均曲数': 'Average',
    '出演総数': 'Events',
    'LIVE公演': 'Live',
    'リリースイベント': 'Release',
    '特典会・他': 'Special',
    '共演活動者': 'Guests',
    '投稿本数': 'Videos',
    '投稿ペース': 'Pace',
    'Solo': 'Solo',
    'Collab': 'Collab',
    'Original': 'Original',
    'Live Action': 'Action',
    'Live action': 'Action',
    'Vocaloid': 'Vocaloid',
    'Shortのみ': 'Shorts',
    'Full関連': 'Linked',
    '原曲アーティスト': 'Creators',
    'Release': 'Releases',
    '収録曲数': 'Tracks',
    'Youtube': 'YouTube',
    '記念・備考': 'Memories'
  };
  const D4_KPI_SCRIPT_FALLBACKS = ['Streams', 'Hours', 'Singing', 'Events', 'Movies', 'Shorts'];

  function resolveD4KpiScriptWord(labelStr, idx) {
    const k = String(labelStr || '').trim();
    if (k && D4_KPI_SCRIPT_WORDS[k]) return D4_KPI_SCRIPT_WORDS[k];
    if (/^[A-Za-z][A-Za-z0-9\s]{1,11}$/.test(k)) return k;
    return D4_KPI_SCRIPT_FALLBACKS[idx % D4_KPI_SCRIPT_FALLBACKS.length];
  }

  const D3_KPI_UPPER_WORDS = {
    '配信回数': 'STREAMS',
    '総配信時間': 'HOURS',
    '歌枠回数': 'SINGING',
    'イベント': 'EVENTS',
    'Full動画': 'FULL',
    'Short動画': 'SHORTS',
    '1枠平均時間': 'AVG DURATION',
    '配信日数': 'ACTIVE DAYS',
    '最長配信日': 'PEAK DAY',
    '実施回数': 'SESSIONS',
    '総歌唱曲数': 'SONGS SUNG',
    'ユニーク曲数': 'REPERTOIRE',
    '初披露曲数': 'NEW DEBUTS',
    '1枠平均曲数': 'AVG SONGS',
    '公演数': 'STAGES',
    '総披露曲数': 'SETLIST',
    '1公演平均曲数': 'AVG SETLIST',
    '出演総数': 'APPEARANCES',
    'LIVE公演': 'LIVE',
    'リリースイベント': 'RELEASE EV',
    '特典会・他': 'SPECIAL',
    '共演活動者': 'GUESTS',
    '投稿本数': 'UPLOADS',
    '投稿ペース': 'PACE',
    'Solo': 'SOLO',
    'Collab': 'COLLAB',
    'Original': 'ORIGINAL',
    'Live Action': 'LIVE ACTION',
    'Live action': 'LIVE ACTION',
    'Vocaloid': 'VOCALOID',
    'Shortのみ': 'SHORT ONLY',
    'Full関連': 'LINKED',
    '原曲アーティスト': 'CREATORS',
    'Release': 'RELEASES',
    '収録曲数': 'TRACKS',
    'Youtube': 'YOUTUBE',
    '記念・備考': 'MILESTONES'
  };

  function resolveD3KpiUpperWord(labelStr, idx) {
    const k = String(labelStr || '').trim();
    if (k && D3_KPI_UPPER_WORDS[k]) return D3_KPI_UPPER_WORDS[k];
    return String(resolveD4KpiScriptWord(labelStr, idx) || '').toUpperCase();
  }

  function drawVectorAsterisk8(ctx, cx, cy, outerR, fillColor) {
    ctx.save();
    ctx.fillStyle = fillColor;
    const rMaj = Math.max(2.2, Number(outerR) || 4.8);
    const wMaj = rMaj * 0.17;
    const rDiag = rMaj * 0.72;
    const wDiag = rDiag * 0.16;
    const drawDiamond4 = (r, w) => {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(w, -w);
      ctx.lineTo(r, 0);
      ctx.lineTo(w, w);
      ctx.lineTo(0, r);
      ctx.lineTo(-w, w);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-w, -w);
      ctx.closePath();
      ctx.fill();
    };
    ctx.translate(cx, cy);
    drawDiamond4(rMaj, wMaj);
    ctx.rotate(Math.PI / 4);
    drawDiamond4(rDiag, wDiag);
    ctx.restore();
  }

  function drawKpiStrip(ctx, x, y, w, h, kpis, pal, isDark) {
    const n = kpis.length;
    if (!n) return;
    ctx.save();

    const mode = getActiveDesignMode();
    if (mode === '3') {
      // デザイン3（PROPOSAL C: ORBITAL RINGS & ASTÉRISQUE）：二重天体軌道＋✴/✦縦仕切り＋エディトリアル・セリフ組版 (v328)
      const kpiGap = 12.0;
      const itemW = (w - kpiGap * (n - 1)) / n;
      const lineCol = isDark ? 'rgba(164, 167, 227, 0.22)' : 'rgba(106, 77, 212, 0.18)';
      const ringCol2 = isDark ? 'rgba(117, 203, 209, 0.22)' : 'rgba(83, 149, 184, 0.18)';
      const starCol = isDark ? 'rgba(164, 167, 227, 0.56)' : 'rgba(106, 77, 212, 0.46)';
      const astCol  = isDark ? 'rgba(117, 203, 209, 0.68)' : 'rgba(88, 59, 196, 0.54)';

      // 1) 下端ヘアラインのみ（外枠・四隅ブラケットなし）(v328)
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y + h - 0.4);
      ctx.lineTo(x + w, y + h - 0.4);
      ctx.stroke();

      // 2) 列間の縦ヘアライン（中央軸のみ象徴的な8光星 ✴、その他の列間はシンプルな縦ヘアライン）
      const centerDivIdx = Math.floor(n / 2);
      for (let i = 1; i < n; i++) {
        const divX = x + i * itemW + (i - 0.5) * kpiGap;
        const divMidY = y + h * 0.47;
        const isCenterAst = n >= 4 && n % 2 === 0 && i === centerDivIdx;
        ctx.strokeStyle = lineCol;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        if (isCenterAst) {
          const gapHalf = 7.0;
          ctx.moveTo(divX, y + 4.5);
          ctx.lineTo(divX, Math.max(y + 5, divMidY - gapHalf));
          ctx.moveTo(divX, Math.min(y + h - 5, divMidY + gapHalf));
          ctx.lineTo(divX, y + h - 4.8);
          ctx.stroke();
          drawVectorAsterisk8(ctx, divX, divMidY, 4.8, isDark ? 'rgba(242, 246, 252, 0.86)' : 'rgba(11, 13, 46, 0.80)');
        } else {
          ctx.moveTo(divX, y + 5.5);
          ctx.lineTo(divX, y + h - 5.5);
          ctx.stroke();
        }
      }

      // 3) 各指標のセンター組版（案C：ボールド英字 → Cormorant Infant 700 セリフ大数字 → 枠なし日本語名 → サブ行）
      const serifNumFont = '"Cormorant Infant", Georgia, "Times New Roman", serif';
      const sansUiFont = '"Montserrat", "Space Grotesk", "Zen Kaku Gothic New", "Noto Sans JP", sans-serif';
      const hasSub2 = h >= 52;
      const hasSub1 = h >= 43;

      kpis.forEach((k, idx) => {
        const cellX = x + idx * (itemW + kpiGap);
        const centerX = cellX + itemW / 2;
        const maxInnerW = itemW - 4;

        // 上段：英字マイクロキャプション
        const enWord = resolveD3KpiUpperWord(k.label, idx);
        ctx.font = `800 5.8px ${sansUiFont}`;
        ctx.fillStyle = pal.textMain;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(truncText(ctx, enWord.split('').join(' '), maxInnerW), centerX, y + 6.2);

        // 中段：エディトリアル・セリフ大数字 ＋ 単位
        const parts = Array.isArray(k.parts) && k.parts.length
          ? k.parts
          : [{ num: String(k.num !== undefined ? k.num : (k.value || '')), unit: String(k.unit || '') }];
        let numPt = hasSub2 ? 18.2 : 17.6;
        let unitPt = 6.4;
        const measureD3Parts = (np, up) => {
          let tot = 0;
          parts.forEach((pt, pi) => {
            if (pt.num) {
              ctx.font = `600 ${np}px ${serifNumFont}`;
              tot += ctx.measureText(pt.num).width;
            }
            if (pt.unit) {
              if (pt.num) tot += 2.0;
              ctx.font = `500 ${up}px ${sansUiFont}`;
              tot += ctx.measureText(pt.unit).width;
            }
            if (pi < parts.length - 1) tot += 2.8;
          });
          return tot;
        };
        let totalNumW = measureD3Parts(numPt, unitPt);
        if (totalNumW > maxInnerW && totalNumW > 0) {
          const sc = Math.max(0.68, maxInnerW / totalNumW);
          numPt = Math.round(numPt * sc * 10) / 10;
          unitPt = Math.round(unitPt * sc * 10) / 10;
          totalNumW = measureD3Parts(numPt, unitPt);
        }

        const numBaseY = hasSub2 ? (y + 24.4) : (hasSub1 ? (y + 23.8) : (y + 23.2));
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        let drawX = centerX - totalNumW / 2;
        parts.forEach((pt, pi) => {
          if (pt.num) {
            ctx.font = `600 ${numPt}px ${serifNumFont}`;
            ctx.fillStyle = pal.textMain;
            ctx.fillText(pt.num, drawX, numBaseY);
            drawX += ctx.measureText(pt.num).width;
          }
          if (pt.unit) {
            if (pt.num) drawX += 2.0;
            ctx.font = `500 ${unitPt}px ${sansUiFont}`;
            ctx.fillStyle = pal.textUnit;
            ctx.fillText(pt.unit, drawX, numBaseY - 0.4);
            drawX += ctx.measureText(pt.unit).width;
          }
          if (pi < parts.length - 1) drawX += 2.8;
        });

        // 下段：日本語指標名 ＋ サブテキスト
        const jpLabel = k.topBadge ? `${k.label} (${k.topBadge})` : k.label;
        ctx.font = `600 6.4px ${sansUiFont}`;
        ctx.fillStyle = pal.textUnit;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const jpY = hasSub2 ? (y + 33.0) : (hasSub1 ? (y + 33.2) : (y + 32.6));
        ctx.fillText(truncText(ctx, jpLabel, maxInnerW), centerX, jpY);

        ctx.font = `500 5.7px ${sansUiFont}`;
        ctx.fillStyle = pal.textMuted;
        if (k.sub1 && hasSub1) {
          ctx.fillText(truncText(ctx, k.sub1, maxInnerW), centerX, hasSub2 ? (y + 41.5) : (y + 41.8));
        }
        if (k.sub2 && hasSub2) {
          ctx.fillText(truncText(ctx, k.sub2, maxInnerW), centerX, y + 48.8);
        }
      });

      ctx.restore();
      return;
    }

    const isD2 = mode === '2';
    const isD4 = mode === '4';
    const isD3 = mode === '3' || isD4;
    const numFont = resolveDesignNumberFont();
    const barH = 1.8;
    const barY = y + h - barH;

    // 各列のX座標と幅をデザイン別に算出（Design 2＝隙間ゼロ1pxセル結合計器盤、Design 3＝主役指標ワイド非対称マガジン配分）
    const colRects = [];
    if (isD2) {
      // デザイン2：四角い外枠・縦セル線をすべて廃したオープンKPIストリップ（下端1本の細線と余白のみで整理）
      const kpiGap = 14.0;
      const itemW = (w - kpiGap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const cx = x + i * (itemW + kpiGap);
        colRects.push({ cx, itemW, cellX: cx, cellW: itemW });
      }
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(17, 18, 21, 0.085)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y + h - 0.4);
      ctx.lineTo(x + w, y + h - 0.4);
      ctx.stroke();
    } else if (isD4) {
      // デザイン4：四角い枠囲いを廃止し、下端の繊細なピンク破線と筆記体あしらいで魅せるオープン・エディトリアルストリップ
      const kpiGap = 14.0;
      const itemW = (w - kpiGap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const cx = x + i * (itemW + kpiGap);
        colRects.push({ cx, itemW, cellX: cx, cellW: itemW });
      }
      ctx.save();
      ctx.strokeStyle = isDark ? '#4c3853' : '#e6c5d2';
      ctx.lineWidth = 0.85;
      ctx.setLineDash([2.8, 2.6]);
      ctx.beginPath();
      ctx.moveTo(x, y + h - 0.4);
      ctx.lineTo(x + w, y + h - 0.4);
      ctx.stroke();
      ctx.restore();
    } else {
      const kpiGap = 12.0;
      const itemW = (w - kpiGap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const cx = x + i * (itemW + kpiGap);
        colRects.push({ cx, itemW, cellX: cx, cellW: itemW });
      }
    }

    kpis.forEach((k, idx) => {
      const { cx, itemW } = colRects[idx];
      const itemColor = k.color || pal.headerBrandBar;
      const maxInnerW = itemW - 2;

      const d4AccentsL = ['#e2849e', '#dba27b', '#ae90e4', '#80b3e0', '#e088a2', '#cca089'];
      const d4AccentsD = ['#eb96ad', '#deb292', '#bfa6ee', '#96c3ea', '#e89bb1', '#d6b09c'];
      const d4LabelsL  = ['#b85572', '#946b4e', '#765cb0', '#487da8', '#b65772', '#876956'];
      const d4LabelsD  = ['#f2a6ba', '#e4ccb9', '#cfc0f2', '#a9d3f5', '#f0abc0', '#dfc9ba'];
      const d4DotCol   = isDark ? d4AccentsD[idx % 6] : d4AccentsL[idx % 6];
      const d4LblCol   = isDark ? d4LabelsD[idx % 6]  : d4LabelsL[idx % 6];

      if (isD4) {
        // 背面へ軽やかに敷く筆記体カリグラフィ：上部ラベルと被らず、数値・単位（548回 / 43本 等）のちょうど背景になる高さ（y + 26.8）へ配置 (v328)
        const scriptWord = resolveD4KpiScriptWord(k.label, idx);
        ctx.save();
        ctx.beginPath();
        ctx.rect(cx - 2, y + 2, itemW + 6, h - 2);
        ctx.clip();
        let scPt = 24.0;
        ctx.font = `400 ${scPt}px "Allura", "Parisienne", Georgia, serif`;
        const maxScW = Math.max(40, itemW - 10);
        const measW = ctx.measureText(scriptWord).width;
        if (measW > maxScW && measW > 0) {
          scPt = Math.max(16.0, Math.round(scPt * (maxScW / measW) * 10) / 10);
          ctx.font = `400 ${scPt}px "Allura", "Parisienne", Georgia, serif`;
        }
        ctx.translate(cx + 6.5, y + 30.2);
        ctx.rotate(-3 * Math.PI / 180);
        ctx.fillStyle = hexToRgbaSafe(d4DotCol, isDark ? 0.27 : 0.30);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(scriptWord, 0, 0);
        ctx.restore();
      }

      // 1行目：KPI項目ラベル（太さを600に抑え、デザイン1では6色下線が映える落ち着いたスレート文字色に調整）
      ctx.font = isD4 ? '700 6.7px "Zen Maru Gothic", "Noto Sans JP", sans-serif' : '600 6.6px "Inter", "Noto Sans JP", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      let badgeOccupiedW = 0;
      if (k.topBadge) {
        ctx.save();
        ctx.font = `600 6.0px ${numFont}`;
        const bw = Math.ceil(ctx.measureText(k.topBadge).width) + 7.4;
        const bx = cx + itemW - bw;
        roundRectPath(ctx, bx, y + 4.1, bw, 10.0, isD2 ? 1.2 : 2.4);
        ctx.fillStyle = (isD2 || isD3) ? pal.pillBg : hexToRgbaSafe(itemColor, isDark ? 0.18 : 0.10);
        ctx.fill();
        ctx.fillStyle = (isD2 || isD3) ? pal.pillFg : (isDark ? '#fde68a' : itemColor);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(k.topBadge, bx + bw / 2, y + 9.2);
        ctx.restore();
        badgeOccupiedW += bw + 5;
      }

      if (isD2) {
        ctx.fillStyle = pal.textUnit;
        ctx.fillText(truncText(ctx, k.label, maxInnerW - badgeOccupiedW - 2), cx, y + 9.5);
      } else if (isD4) {
        drawVectorSparkle4(ctx, cx + 2.5, y + 9.2, 2.7, d4DotCol);
        ctx.fillStyle = d4LblCol;
        ctx.fillText(truncText(ctx, k.label, maxInnerW - badgeOccupiedW - 7.0), cx + 6.8, y + 9.3);
      } else if (isD3) {
        ctx.beginPath();
        ctx.arc(cx + 2.3, y + 9.2, 2.0, 0, Math.PI * 2);
        ctx.fillStyle = itemColor;
        ctx.fill();
        ctx.fillStyle = isDark ? '#cbc3e6' : '#524675';
        ctx.fillText(truncText(ctx, k.label, maxInnerW - badgeOccupiedW - 6.8), cx + 6.6, y + 9.3);
      } else {
        ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
        ctx.fillText(truncText(ctx, k.label, maxInnerW - badgeOccupiedW), cx, y + 9.2);
      }

      // 2行目：大数字（単位を500に軽量化し、Design 3も斜体・派手なグラデを廃してソリッド文字で端正に強調）
      const parts = Array.isArray(k.parts) && k.parts.length
        ? k.parts
        : [{ num: String(k.num !== undefined ? k.num : (k.value || '')), unit: String(k.unit || '') }];

      let numPt = isD2 ? 17.2 : (isD3 ? 16.5 : 16.8);
      let unitPt = 6.7;
      const numStylePrefix = isD2 ? '700' : (isD3 ? '800' : '700');
      const measureParts = (np, up) => {
        let tot = 0;
        parts.forEach((pt, pi) => {
          if (pt.num) {
            ctx.font = `${numStylePrefix} ${np}px ${numFont}`;
            tot += ctx.measureText(pt.num).width;
          }
          if (pt.unit) {
            if (pt.num) tot += 2.5;
            ctx.font = `500 ${up}px "Inter", "Noto Sans JP", sans-serif`;
            tot += ctx.measureText(pt.unit).width;
          }
          if (pi < parts.length - 1) tot += 3.0;
        });
        return tot;
      };
      const neededW = measureParts(numPt, unitPt);
      if (neededW > maxInnerW && neededW > 0) {
        const sc = Math.max(0.70, maxInnerW / neededW);
        numPt = Math.round(numPt * sc * 10) / 10;
        unitPt = Math.round(unitPt * sc * 10) / 10;
      }

      const baseLineY = y + 29.0;
      ctx.textBaseline = 'alphabetic';
      let curX = cx;
      parts.forEach((pt, pi) => {
        if (pt.num) {
          ctx.font = `${numStylePrefix} ${numPt}px ${numFont}`;
          ctx.fillStyle = (isD2 || isD3) ? pal.textMain : (isDark ? '#f8fafc' : '#0f172a');
          ctx.fillText(pt.num, curX, baseLineY);
          curX += ctx.measureText(pt.num).width;
        }
        if (pt.unit) {
          if (pt.num) curX += 2.5;
          ctx.font = `500 ${unitPt}px "Inter", "Noto Sans JP", sans-serif`;
          ctx.fillStyle = (isD2 || isD3) ? pal.textUnit : (isDark ? '#94a3b8' : '#64748b');
          ctx.fillText(pt.unit, curX, baseLineY - 0.3);
          curX += ctx.measureText(pt.unit).width;
        }
        if (pi < parts.length - 1) curX += 3.0;
      });

      // 3・4行目：サブテキスト
      ctx.font = '500 6.1px "Inter", "Noto Sans JP", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = (isD2 || isD3) ? pal.textMuted : (isDark ? pal.textMuted : '#7c8594');
      if (k.sub1) {
        ctx.fillText(truncText(ctx, k.sub1, maxInnerW), cx, y + 39.2);
      }
      if (k.sub2) {
        ctx.fillText(truncText(ctx, k.sub2, maxInnerW), cx, y + 47.4);
      }

      if (mode === '1') {
        roundRectPath(ctx, cx, barY, itemW, barH, 0.9);
        ctx.fillStyle = k.barColor || itemColor;
        ctx.fill();
      }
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
      title, summaryPill, series, legendOrder, endMonth = 12, monthsDiv,
      isFloat = false, unit = '', showAvgLine = false, accentColor = '', gapBgColor = ''
    } = opts;

    const activeSeries = (series || []).filter(sr => sr && Array.isArray(sr.values) && sr.values.some(v => Number(v) > 0));
    const drawSeries = activeSeries.length ? activeSeries : (series || []).slice(0, 1);

    const totals = Array(12).fill(0);
    drawSeries.forEach(sr => {
      for (let m = 0; m < 12; m++) totals[m] += Number(sr.values[m]) || 0;
    });
    const activeSum = totals.slice(0, endMonth).reduce((a, b) => a + b, 0);
    const effDiv = (Number(monthsDiv) > 0) ? Number(monthsDiv) : Math.max(1, endMonth);
    const avgVal = activeSum / effDiv;

    const pillText = (summaryPill !== undefined && summaryPill !== '')
      ? summaryPill
      : `合計：${isFloat ? activeSum.toFixed(1) : Math.round(activeSum)}${unit} / 月平均：${avgVal.toFixed(1)}${unit}`;

    drawSectionHeader(ctx, x, y, w, title, pillText, '', pal, isDark, null, accentColor);

    // タイトル直下に左寄せ凡例を描画（枠の長さ5〜6区分でも右端が見切れないよう文字サイズ・間隔を自動フィット＆必要時2段折り返し）
    const legItems = (legendOrder || drawSeries.slice().reverse()).filter(sr => sr && Array.isArray(sr.values));
    let plotTop = y + 24.0;
    if (legItems.length >= 1) {
      const prepared = [];
      legItems.forEach(sr => {
        const srSum = sr.values.slice(0, endMonth).reduce((a, b) => a + (Number(b) || 0), 0);
        if (legItems.length > 2 && srSum <= 0) return;
        const valDisp = isFloat ? `${Math.round(srSum)}${unit}` : `${Math.round(srSum)}`;
        prepared.push({ color: sr.color, text: `${sr.label} (${valDisp})` });
      });

      if (prepared.length > 0) {
        ctx.save();
        let legFp = 6.1;
        let boxSz = 4.8;
        let boxTextGap = 6.1;
        let itemGap = 5.6;
        const calcTotalW = (fp, btg, ig) => {
          ctx.font = `600 ${fp}px "Inter", "Noto Sans JP", sans-serif`;
          return prepared.reduce((acc, it, idx) => acc + btg + ctx.measureText(it.text).width + (idx < prepared.length - 1 ? ig : 0), 0);
        };
        if (calcTotalW(legFp, boxTextGap, itemGap) > w) {
          for (const candFp of [5.9, 5.6, 5.3]) {
            legFp = candFp;
            boxSz = candFp >= 5.8 ? 4.6 : 4.3;
            boxTextGap = boxSz + 1.4;
            itemGap = candFp >= 5.8 ? 4.2 : 3.4;
            if (calcTotalW(legFp, boxTextGap, itemGap) <= w) break;
          }
        }

        ctx.font = `600 ${legFp}px "Inter", "Noto Sans JP", sans-serif`;
        let lx = x;
        let ly = y + 20.6;
        let lineCount = 1;
        prepared.forEach(it => {
          const tw = ctx.measureText(it.text).width;
          const fullItemW = boxTextGap + tw;
          if (lx > x && lx + fullItemW > x + w + 2 && lineCount < 2) {
            lx = x;
            ly += legFp + 2.4;
            lineCount += 1;
          }
          const legMode = getActiveDesignMode();
          const legCol = legMode === '2'
            ? tuneResultHexForDesign2Mono(it.color, isDark)
            : (legMode === '3' ? tuneResultHexForDesign3(it.color, isDark) : (legMode === '4' ? tuneResultHexForDesign4Pastel(it.color, isDark) : it.color));
          if (legMode === '4') {
            drawVectorSparkle4(ctx, lx + boxSz / 2, ly, boxSz * 0.64, legCol);
          } else if (legMode === '2' || legMode === '3') {
            ctx.beginPath();
            ctx.arc(lx + boxSz / 2, ly, boxSz * 0.48, 0, Math.PI * 2);
            ctx.fillStyle = legCol;
            ctx.fill();
          } else {
            roundRectPath(ctx, lx, ly - boxSz / 2, boxSz, boxSz, 1.0);
            ctx.fillStyle = legCol;
            ctx.fill();
          }

          ctx.fillStyle = pal.textMuted;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.text, lx + boxTextGap, ly + 0.1);
          lx += fullItemW + itemGap;
        });
        ctx.restore();
        plotTop = y + (lineCount >= 2 ? 38.2 : 30.8);
      }
    }

    const plotLeft = x + 2;
    const plotRight = x + w - 2;
    const plotBottom = y + h - 13.5;
    const plotW = Math.max(20, plotRight - plotLeft);
    const plotH = Math.max(20, plotBottom - plotTop);

    const rawMax = Math.max(0, ...totals.slice(0, endMonth));
    const yMax = niceAxisMax(rawMax * 1.13);

    ctx.save();
    const dModeBar = getActiveDesignMode();
    const isD2Bar = dModeBar === '2';
    const isD3Bar = dModeBar === '3' || dModeBar === '4';
    const numFontBar = resolveDesignNumberFont();

    // 水平グリッド線（Design 2＝精密ドット破線、Design 1/3＝ソフト実線）
    const gridSteps = 4;
    for (let g = 0; g <= gridSteps; g++) {
      const py = plotBottom - (g / gridSteps) * plotH;
      ctx.save();
      ctx.strokeStyle = g === 0 ? pal.gridStrongLine : pal.rowLine;
      ctx.lineWidth = g === 0 ? 0.85 : 0.65;
      if (dModeBar === '4' && g > 0) ctx.setLineDash([2.2, 2.2]);
      ctx.beginPath();
      ctx.moveTo(plotLeft, py);
      ctx.lineTo(plotRight, py);
      ctx.stroke();
      ctx.restore();
    }

    const slotW = plotW / 12;
    const barRatio = isD2Bar ? 0.52 : (isD3Bar ? 0.58 : 0.56);
    const barW = Math.max(4.5, Math.min(21, slotW * barRatio));

    for (let m = 0; m < 12; m++) {
      const cx = plotLeft + (m + 0.5) * slotW;
      const bx = cx - barW / 2;
      const inRange = (m + 1) <= endMonth;

      if (inRange && totals[m] > 0) {
        const nonZeroMonthSeries = drawSeries.filter(sr => (Number(sr.values[m]) || 0) > 0);
        let curBottom = plotBottom;
        const segRects = nonZeroMonthSeries.map((sr, sIdx) => {
          const v = Number(sr.values[m]) || 0;
          const bh = Math.max(1.2, (v / yMax) * plotH);
          const by = curBottom - bh;
          const entry = { sr, sIdx, by, bh, boundaryY: curBottom };
          curBottom = by;
          return entry;
        });

        const colTopY = curBottom;
        const totalColH = Math.max(0, plotBottom - colTopY);
        const targetCapR = isD2Bar ? 1.2 : (dModeBar === '3' ? 2.5 : (dModeBar === '4' ? 2.0 : 1.5));
        const colCapR = Math.min(targetCapR, barW / 2, totalColH);

        ctx.save();
        ctx.beginPath();
        if (colCapR > 0) {
          ctx.moveTo(bx, plotBottom);
          ctx.lineTo(bx, colTopY + colCapR);
          ctx.arcTo(bx, colTopY, bx + colCapR, colTopY, colCapR);
          ctx.lineTo(bx + barW - colCapR, colTopY);
          ctx.arcTo(bx + barW, colTopY, bx + barW, colTopY + colCapR, colCapR);
          ctx.lineTo(bx + barW, plotBottom);
        } else {
          ctx.rect(bx, colTopY, barW, totalColH);
        }
        ctx.closePath();
        ctx.clip();

        segRects.forEach(({ sr, sIdx, by, bh, boundaryY }, idx) => {
          if (dModeBar === '3') {
            const vCol = tuneResultHexForDesign3(sr.color, isDark);
            const bgGrad = ctx.createLinearGradient(0, by, 0, by + Math.max(1.5, bh));
            bgGrad.addColorStop(0, hexToRgbaSafe(adjustCanvasHexBrightness(vCol, 0.18), isDark ? 0.96 : 0.95));
            bgGrad.addColorStop(0.46, hexToRgbaSafe(vCol, isDark ? 0.89 : 0.90));
            bgGrad.addColorStop(1, hexToRgbaSafe(adjustCanvasHexBrightness(vCol, -0.10), isDark ? 0.65 : 0.72));
            ctx.fillStyle = bgGrad;
          } else if (isD2Bar) {
            ctx.fillStyle = tuneResultHexForDesign2Mono(sr.color, isDark, sIdx);
          } else if (dModeBar === '4') {
            ctx.fillStyle = tuneResultHexForDesign4Pastel(sr.color, isDark);
          } else {
            ctx.fillStyle = sr.color;
          }
          ctx.fillRect(bx, by, barW, bh);

          if (idx > 0) {
            const prevBh = segRects[idx - 1].bh;
            const minAdj = Math.min(prevBh, bh);
            const gapT = minAdj < 2.0 ? Math.max(0.36, minAdj * 0.28) : 0.68;
            ctx.fillStyle = gapBgColor || pal.cardBg || pal.pageBg || (isDark ? '#11131f' : '#ffffff');
            ctx.fillRect(bx - 0.2, boundaryY - gapT / 2, barW + 0.4, gapT);
          }
        });
        ctx.restore();

        ctx.font = `700 6.1px ${numFontBar}`;
        ctx.fillStyle = isDark ? pal.textMuted : pal.textMain;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const valStr = isFloat ? totals[m].toFixed(1) : String(Math.round(totals[m]));
        ctx.fillText(valStr, cx, Math.min(curBottom - 2.0, Math.max(plotTop - 7.5, curBottom - 2.0)));
      }

      ctx.font = inRange ? `600 6.1px ${numFontBar}` : `500 5.9px ${numFontBar}`;
      ctx.fillStyle = inRange ? pal.textMuted : hexToRgbaSafe(pal.textMuted, 0.4);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`${m + 1}月`, cx, plotBottom + 3);
    }

    if (showAvgLine && activeSum > 0 && avgVal > 0 && yMax > 0) {
      const avgY = plotBottom - Math.min(1, avgVal / yMax) * plotH;
      ctx.save();
      ctx.strokeStyle = dModeBar === '4' ? (isDark ? '#e58fa6' : '#d87a94') : (isDark ? '#f59e0b' : '#e08e2b');
      ctx.lineWidth = 0.95;
      ctx.setLineDash([3.6, 2.6]);
      ctx.beginPath();
      ctx.moveTo(plotLeft, avgY);
      ctx.lineTo(plotRight, avgY);
      ctx.stroke();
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

    const dModeDonut = getActiveDesignMode();
    let startAng = -Math.PI / 2;
    const boundaryAngles = [];
    valid.forEach((it, dIdx) => {
      const sweep = (it.value / total) * Math.PI * 2;
      boundaryAngles.push(startAng);
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, startAng, startAng + sweep);
      ctx.arc(cx, cy, innerR, startAng + sweep, startAng, true);
      ctx.closePath();
      const baseCol = it.color || '#9470dc';
      if (dModeDonut === '3') {
        const vCol = tuneResultHexForDesign3(baseCol, isDark);
        const rg = ctx.createRadialGradient(cx, cy, innerR, cx, cy, maxR);
        rg.addColorStop(0, hexToRgbaSafe(adjustCanvasHexBrightness(vCol, -0.08), isDark ? 0.72 : 0.76));
        rg.addColorStop(0.55, hexToRgbaSafe(vCol, isDark ? 0.90 : 0.91));
        rg.addColorStop(1, hexToRgbaSafe(adjustCanvasHexBrightness(vCol, 0.16), 0.97));
        ctx.fillStyle = rg;
      } else if (dModeDonut === '2') {
        ctx.fillStyle = tuneResultHexForDesign2Mono(baseCol, isDark, dIdx);
      } else if (dModeDonut === '4') {
        ctx.fillStyle = tuneResultHexForDesign4Pastel(baseCol, isDark);
      } else {
        ctx.fillStyle = baseCol;
      }
      ctx.fill();
      startAng += sweep;
    });
    if (valid.length >= 2) {
      ctx.save();
      ctx.strokeStyle = dModeDonut === '3'
        ? (isDark ? 'rgba(11, 14, 46, 0.82)' : 'rgba(212, 214, 242, 0.84)')
        : (pal.cardBg || pal.pageBg || (isDark ? '#11131f' : '#ffffff'));
      ctx.lineWidth = valid.length <= 14 ? 0.88 : (valid.length <= 36 ? 0.68 : 0.52);
      ctx.lineCap = 'butt';
      boundaryAngles.forEach(ang => {
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        ctx.beginPath();
        ctx.moveTo(cx + cosA * (innerR - 0.3), cy + sinA * (innerR - 0.3));
        ctx.lineTo(cx + cosA * (maxR + 0.3), cy + sinA * (maxR + 0.3));
        ctx.stroke();
      });
      ctx.restore();
    }

    const dntCenterFont = dModeDonut === '3'
      ? '"Montserrat", "Space Grotesk", "Plus Jakarta Sans", "Zen Kaku Gothic New", "Noto Sans JP", sans-serif'
      : (dModeDonut === '4'
          ? '"Zen Maru Gothic", "Plus Jakarta Sans", "Noto Sans JP", sans-serif'
          : (dModeDonut === '2'
              ? '"Plus Jakarta Sans", "DM Sans", "Inter", "Noto Sans JP", sans-serif'
              : '"Inter", "Noto Sans JP", sans-serif'));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (centerTop) {
      ctx.font = `600 ${useTwoCols ? 6.2 : 6.7}px ${dntCenterFont}`;
      ctx.fillStyle = pal.textMuted;
      ctx.fillText(centerTop, cx, cy - 4.8);
    }
    ctx.font = `700 ${useTwoCols ? 9.2 : 10.2}px ${dntCenterFont}`;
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
        const swCol1 = dModeDonut === '2' ? tuneResultHexForDesign2Mono(it.color || '#9470dc', isDark, idx) : (dModeDonut === '3' ? tuneResultHexForDesign3(it.color || '#9470dc', isDark) : (dModeDonut === '4' ? tuneResultHexForDesign4Pastel(it.color || '#9470dc', isDark) : (it.color || '#9470dc')));
        if (dModeDonut === '4') {
          drawVectorSparkle4(ctx, legX + 3.1, ry, 3.6, swCol1);
        } else if (dModeDonut === '3') {
          ctx.beginPath();
          ctx.arc(legX + 3.0, ry, 2.8, 0, Math.PI * 2);
          ctx.fillStyle = swCol1;
          ctx.fill();
        } else if (dModeDonut === '2') {
          ctx.fillStyle = swCol1;
          ctx.fillRect(legX, ry - 2.9, 5.8, 5.8);
        } else {
          roundRectPath(ctx, legX, ry - 3.0, 6.0, 6.0, 1.3);
          ctx.fillStyle = swCol1;
          ctx.fill();
        }

        const pct = Math.round((it.value / total) * 100);
        const valTxt = `${it.valueDisp || it.value} (${pct}%)`;
        ctx.font = '700 7.2px "Inter", "Noto Sans JP", sans-serif';
        const vw = ctx.measureText(valTxt).width;

        ctx.textAlign = 'right';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(valTxt, legX + legW, ry);

        ctx.textAlign = 'left';
        ctx.font = '600 7.4px "Inter", "Noto Sans JP", sans-serif';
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

        const swCol2 = dModeDonut === '2' ? tuneResultHexForDesign2Mono(it.color || '#9470dc', isDark, idx) : (dModeDonut === '3' ? tuneResultHexForDesign3(it.color || '#9470dc', isDark) : (dModeDonut === '4' ? tuneResultHexForDesign4Pastel(it.color || '#9470dc', isDark) : (it.color || '#9470dc')));
        if (dModeDonut === '4') {
          drawVectorSparkle4(ctx, cellX + 2.7, ry, 3.2, swCol2);
        } else if (dModeDonut === '2' || dModeDonut === '3') {
          ctx.beginPath();
          ctx.arc(cellX + 2.6, ry, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = swCol2;
          ctx.fill();
        } else {
          roundRectPath(ctx, cellX, ry - 2.6, 5.2, 5.2, 1.1);
          ctx.fillStyle = swCol2;
          ctx.fill();
        }

        const pct = Math.round((it.value / total) * 100);
        const valTxt = cW >= 82 ? `${it.value} (${pct}%)` : `${it.value}`;
        ctx.font = '700 6.6px "Inter", "Noto Sans JP", sans-serif';
        const vw = ctx.measureText(valTxt).width;

        ctx.textAlign = 'right';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(valTxt, cellX + cW, ry);

        ctx.textAlign = 'left';
        ctx.font = '600 6.7px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = pal.textMain;
        ctx.fillText(truncText(ctx, it.label, Math.max(14, cW - vw - 9.5)), cellX + 7.2, ry);
      });
    }
    ctx.restore();
  }

  function drawRankedBarList(ctx, rect, title, rightPill, rows, opts, pal, isDark) {
    const { x, y, w, h } = rect;
    const accent = (opts && opts.accentHex) || pal.headerBrandBar;
    const headH = drawSectionHeader(ctx, x, y, w, title, rightPill || '', (opts && opts.subNote) || '', pal, isDark, null, accent);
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
    const dModeRank = getActiveDesignMode();
    const numFontRank = resolveDesignNumberFont();

    // グループ別最大値を算出（未到達のグレー背景トラックは描かず、実数値比のスリムバーのみを軽量描画）
    const groupMaxMap = new Map();
    visible.forEach(r => {
      const gk = String(r.tag || '');
      const v = Number(r.value) || 0;
      if (v > (groupMaxMap.get(gk) || 0)) groupMaxMap.set(gk, v);
    });

    let currentRank = 1;
    let groupIdx = 0;
    visible.forEach((r, idx) => {
      const ry = bodyY + idx * rowH;
      const hasValBar = (Number(r.value) || 0) > 0 && rowH >= 15.0;
      const textMidY = hasValBar ? (ry + rowH * 0.44) : (ry + rowH / 2);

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
      const badgeR = Math.min(6.2, Math.max(5.0, (rowH - 3.6) / 2));
      drawTabStyleRankBadge(ctx, x + badgeR + 0.5, ry + rowH / 2, badgeR, rankNum, isDark);

      ctx.font = `700 7.5px ${numFontRank}`;
      const rightStr = String(r.valueText || r.value || '');
      const rw = ctx.measureText(rightStr).width;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(rightStr, x + w - 2, textMidY + 0.2);

      const barLeftX = x + badgeR * 2 + 5.2;
      let curLeft = barLeftX;
      if (r.tag) {
        const pw = drawPillBadge(ctx, curLeft, textMidY - 4.7, 9.4, r.tag, r.color || accent, isDark, 6.4);
        curLeft += pw + 4;
      }

      const availTitleW = Math.max(20, x + w - rw - 8 - curLeft);
      ctx.textAlign = 'left';
      ctx.font = '700 7.7px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(truncText(ctx, r.label, availTitleW), curLeft, textMidY + 0.1);

      if (hasValBar) {
        const gMax = Math.max(1, groupMaxMap.get(String(r.tag || '')) || 1);
        const ratio = Math.max(0.06, Math.min(1, (Number(r.value) || 0) / gMax));
        const maxBarSpanW = Math.max(24, (x + w - 2) - barLeftX);
        const fillW = maxBarSpanW * ratio;
        const barH = dModeRank === '2' ? 1.3 : (dModeRank === '3' ? 1.9 : 1.6);
        const barY = ry + rowH - barH - 1.5;
        const baseCol = r.color || accent || '#8b5cf6';

        if (dModeRank === '2') {
          const calmRankCol = r.tag
            ? tuneResultHexForDesign2Mono(baseCol, isDark)
            : (isDark ? '#8d98b3' : '#5e6882');
          const rankAlpha2 = (!r.tag && rankNum > 3) ? 0.52 : (isDark ? 0.86 : 0.82);
          ctx.fillStyle = hexToRgbaSafe(calmRankCol, rankAlpha2);
          roundRectPath(ctx, barLeftX, barY, fillW, barH, barH / 2);
          ctx.fill();
        } else if (dModeRank === '4') {
          let d4BarFill;
          if (!r.tag && rankNum <= 3) {
            d4BarFill = rankNum === 1 ? '#e48da4' : (rankNum === 2 ? '#8ebbe0' : '#b8a2e0');
          } else if (!r.tag) {
            d4BarFill = isDark ? 'rgba(229, 143, 166, 0.34)' : 'rgba(228, 141, 164, 0.36)';
          } else {
            d4BarFill = tuneResultHexForDesign4Pastel(baseCol, isDark);
          }
          roundRectPath(ctx, barLeftX, barY, fillW, barH, barH / 2);
          ctx.fillStyle = d4BarFill;
          ctx.fill();
        } else if (dModeRank === '3') {
          let d3BarFill;
          if (!r.tag && rankNum <= 3) {
            const jg = ctx.createLinearGradient(barLeftX, barY, barLeftX + fillW, barY);
            if (rankNum === 1) {
              jg.addColorStop(0, '#7c3aed');
              jg.addColorStop(0.54, '#d946ef');
              jg.addColorStop(1, '#f43f5e');
            } else if (rankNum === 2) {
              jg.addColorStop(0, '#4338ca');
              jg.addColorStop(0.55, '#6366f1');
              jg.addColorStop(1, '#8b5cf6');
            } else {
              jg.addColorStop(0, '#7e22ce');
              jg.addColorStop(0.54, '#a855f7');
              jg.addColorStop(1, '#e879f9');
            }
            d3BarFill = jg;
          } else if (!r.tag) {
            d3BarFill = isDark ? 'rgba(167, 139, 250, 0.30)' : 'rgba(139, 92, 246, 0.32)';
          } else {
            const rg = ctx.createLinearGradient(barLeftX, barY, barLeftX + fillW, barY);
            rg.addColorStop(0, baseCol);
            rg.addColorStop(1, adjustCanvasHexBrightness(baseCol, 0.16));
            d3BarFill = rg;
          }
          roundRectPath(ctx, barLeftX, barY, fillW, barH, barH / 2);
          ctx.fillStyle = d3BarFill;
          ctx.fill();
        } else {
          roundRectPath(ctx, barLeftX, barY, fillW, barH, barH / 2);
          ctx.fillStyle = hexToRgbaSafe(baseCol, isDark ? 0.85 : 0.78);
          ctx.fill();
        }
      } else if (idx < visible.length - 1) {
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

    const probeBodyH = Math.max(24, h - 18.2);
    const rowsPerCol = Math.max(5, Math.min(10, Math.floor(probeBodyH / 15.0)));
    const cap = fixedCols * rowsPerCol;
    const visible = list.slice(0, cap);

    const pillTxt = totalUniqueCount > 0
      ? (visible.length < totalUniqueCount ? `上位${visible.length}曲 / 全${totalUniqueCount}曲` : `全${totalUniqueCount}曲`)
      : '';
    const showDebutBadge = !!(opts && opts.showDebutBadge);
    const rankDotLegend = (showDebutBadge && visible.some(s => s && s.isDebut))
      ? [{ marker: 'star', color: '#d97706', label: '初披露', textColor: isDark ? '#fcd34d' : '#b45309', boldText: true }]
      : null;
    const headH = drawSectionHeader(ctx, x, y, w, title, pillTxt, '', pal, isDark, rankDotLegend);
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
      const badgeR = Math.min(5.8, Math.max(4.8, (rowH - 3.0) / 2));
      drawTabStyleRankBadge(ctx, cx + badgeR + 0.4, midY, badgeR, rankNum, isDark);

      const cntStr = `${sg.count}回`;
      ctx.font = '700 7.3px "Inter", "Noto Sans JP", sans-serif';
      const rw = ctx.measureText(cntStr).width;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.textMain;
      ctx.fillText(cntStr, cx + colW - 1.5, midY + 0.2);

      let tx = cx + badgeR * 2 + 4.4;
      if (showDebutBadge && sg.isDebut) {
        drawVectorStar(ctx, tx + 3.4, midY + 0.1, 3.5, '#d97706');
        tx += 8.6;
      }
      const availTitleW = Math.max(18, cx + colW - rw - 5.5 - tx);
      ctx.textAlign = 'left';
      ctx.font = '700 7.4px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = (showDebutBadge && sg.isDebut) ? (isDark ? '#fcd34d' : '#b45309') : pal.textMain;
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
    const headH = drawSectionHeader(ctx, x, y, w, '時間帯 × 曜日', '配信枠数', '', pal, isDark);
    const topY = y + headH + 3;
    const availH = Math.max(40, h - headH - 4);
    const labelW = 31;
    const sumW = 28;
    const colHeaderH = 13.5;
    const cellW = (w - labelW - sumW) / 7;
    const cellH = (availH - colHeaderH) / TIME_BANDS.length;

    let maxCell = 0;
    hmCount.forEach(row => row.forEach(v => { if (v > maxCell) maxCell = v; }));
    if (maxCell <= 0) maxCell = 1;

    ctx.save();
    DOW_MON_FIRST.forEach((dLbl, c) => {
      const cx = x + labelW + c * cellW + cellW / 2;
      ctx.font = '700 7.3px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = c === 5 ? '#0284c7' : (c === 6 ? '#e11d48' : pal.textMuted);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(dLbl, cx, topY + colHeaderH / 2);
    });
    ctx.font = '700 7.0px "Inter", "Noto Sans JP", sans-serif';
    ctx.fillStyle = pal.textMuted;
    ctx.textAlign = 'right';
    ctx.fillText('計', x + w - 2, topY + colHeaderH / 2);

    TIME_BANDS.forEach((tb, r) => {
      const ry = topY + colHeaderH + r * cellH;
      const midY = ry + cellH / 2;

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (tb.rangeText && cellH >= 18) {
        ctx.font = '700 7.3px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = pal.textMuted;
        ctx.fillText(tb.label, x + 0.5, midY - 4.3);

        ctx.font = '500 5.9px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = isDark ? '#94a3b8' : '#718096';
        ctx.fillText(tb.rangeText, x + 0.5, midY + 4.5);
      } else {
        ctx.font = '700 7.3px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = pal.textMuted;
        ctx.fillText(tb.label, x + 0.5, midY);
      }

      const dModeHm = getActiveDesignMode();
      const numFontHm = resolveDesignNumberFont();
      const hmInset = dModeHm === '2' ? 0.65 : ((dModeHm === '3' || dModeHm === '4') ? 1.2 : 1.0);
      const hmRadius = dModeHm === '2' ? 1.5 : (dModeHm === '4' ? 4.2 : (dModeHm === '3' ? 2.6 : 1.8));
      const d3HmStops = isDark
        ? [
            { pos: 0.00, r: 62,  g: 91,  b: 163 },
            { pos: 0.36, r: 106, g: 77,  b: 212 },
            { pos: 0.72, r: 164, g: 167, b: 227 },
            { pos: 1.00, r: 117, g: 203, b: 209 }
          ]
        : [
            { pos: 0.00, r: 117, g: 203, b: 209 },
            { pos: 0.34, r: 117, g: 173, b: 201 },
            { pos: 0.68, r: 106, g: 77,  b: 212 },
            { pos: 1.00, r: 62,  g: 91,  b: 163 }
          ];
      const sampleD3ResHmRgb = (tVal) => {
        const tClamped = Math.max(0, Math.min(1, tVal));
        for (let si = 0; si < d3HmStops.length - 1; si++) {
          const s0 = d3HmStops[si];
          const s1 = d3HmStops[si + 1];
          if (tClamped <= s1.pos || si === d3HmStops.length - 2) {
            const u = Math.max(0, Math.min(1, (tClamped - s0.pos) / Math.max(0.0001, s1.pos - s0.pos)));
            return {
              r: Math.round(s0.r + (s1.r - s0.r) * u),
              g: Math.round(s0.g + (s1.g - s0.g) * u),
              b: Math.round(s0.b + (s1.b - s0.b) * u)
            };
          }
        }
        return d3HmStops[d3HmStops.length - 1];
      };

      let rowSum = 0;
      for (let c = 0; c < 7; c++) {
        const val = hmCount[r][c] || 0;
        rowSum += val;
        const cx = x + labelW + c * cellW;
        const bx = cx + hmInset;
        const by = ry + hmInset;
        const bw = cellW - hmInset * 2;
        const bh = cellH - hmInset * 2;

        roundRectPath(ctx, bx, by, bw, bh, hmRadius);

        if (val > 0) {
          if (dModeHm === '2') {
            const ratio2 = Math.pow(Math.max(0.02, Math.min(1, val / maxCell)), 0.68);
            const alpha2 = isDark ? (0.14 + ratio2 * 0.68) : (0.09 + ratio2 * 0.43);
            ctx.fillStyle = isDark
              ? `rgba(156, 162, 172, ${alpha2})`
              : `rgba(116, 123, 134, ${alpha2})`;
            ctx.fill();
            ctx.font = `600 7.0px ${numFontHm}`;
            ctx.fillStyle = isDark ? (alpha2 >= 0.48 ? '#ffffff' : '#e5e7eb') : '#17181c';
            ctx.textAlign = 'center';
            ctx.fillText(String(Math.round(val)), cx + cellW / 2, midY + 0.2);
          } else if (dModeHm === '4') {
            const ratio4 = Math.pow(Math.max(0.02, Math.min(1, val / maxCell)), 0.68);
            const alpha4 = isDark ? (0.16 + ratio4 * 0.64) : (0.14 + ratio4 * 0.72);
            ctx.fillStyle = isDark
              ? `rgba(229, 143, 166, ${alpha4})`
              : `rgba(228, 141, 164, ${alpha4})`;
            ctx.fill();
            ctx.font = `700 7.0px "Zen Maru Gothic", "Noto Sans JP", sans-serif`;
            ctx.fillStyle = isDark ? (alpha4 >= 0.42 ? '#ffffff' : '#f6ecf0') : (alpha4 >= 0.58 ? '#ffffff' : '#4d3b41');
            ctx.textAlign = 'center';
            ctx.fillText(String(Math.round(val)), cx + cellW / 2, midY + 0.2);
          } else if (dModeHm === '3') {
            const ratio3 = Math.pow(Math.max(0.02, Math.min(1, val / maxCell)), 0.68);
            const { r: midR, g: midG, b: midB } = sampleD3ResHmRgb(ratio3);
            const alpha3 = isDark ? (0.14 + ratio3 * 0.58) : (0.11 + ratio3 * 0.65);
            ctx.fillStyle = `rgba(${midR}, ${midG}, ${midB}, ${alpha3})`;
            ctx.fill();
            ctx.font = `700 7.0px ${numFontHm}`;
            ctx.fillStyle = (!isDark && alpha3 >= 0.48) ? '#ffffff' : (isDark && alpha3 >= 0.38 ? '#ffffff' : pal.textMain);
            ctx.textAlign = 'center';
            ctx.fillText(String(Math.round(val)), cx + cellW / 2, midY + 0.2);
          } else {
            // デザイン1・2：以前と完全に同一の単色ソフトラベンダー（#9470dc）濃淡
            const ratio = Math.max(0.14, Math.min(1, val / maxCell));
            ctx.fillStyle = hexToRgbaSafe('#9470dc', isDark ? (0.16 + ratio * 0.68) : (0.12 + ratio * 0.78));
            ctx.fill();
            ctx.font = `700 7.0px ${numFontHm}`;
            ctx.fillStyle = (!isDark && ratio > 0.62) ? '#ffffff' : (isDark && ratio > 0.45 ? '#ffffff' : pal.textMain);
            ctx.textAlign = 'center';
            ctx.fillText(String(Math.round(val)), cx + cellW / 2, midY + 0.2);
          }
        } else {
          ctx.fillStyle = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.025)';
          ctx.fill();
        }
      }

      ctx.font = `700 6.9px ${numFontHm}`;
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
      ? drawSectionHeader(ctx, x, y, w, title, rightPill !== undefined ? rightPill : `全${totalCount}件`, (opts && opts.subNote) || '', pal, isDark, (opts && opts.dotLegend) || null, (opts && opts.accentHex) || '')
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
    const colGap = cols >= 6 ? 7.2 : (cols === 5 ? 8.2 : (cols === 4 ? 10.5 : 13));
    const colW = (w - colGap * (cols - 1)) / cols;
    const minRowH = (opts && opts.minRowH)
      ? Number(opts.minRowH)
      : ((opts && opts.withThumb) ? ((opts && opts.squareThumb) ? 28 : 25) : ((opts && opts.twoLine) ? 22 : (cols >= 5 ? 12.2 : 14.2)));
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
    const rowH = Math.min((opts && opts.maxRowH) || 48, bodyH / usedRows);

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
        const isLargeThumb = !!(opts && opts.largeThumb);
        const rowPad = isLargeThumb ? 2.4 : 3.6;
        const defaultCapH = opts.squareThumb ? 38 : (isLargeThumb ? 39.5 : 34);
        const capThumbH = Number(opts.maxThumbH) > 0 ? Number(opts.maxThumbH) : defaultCapH;
        // 5列表示やA4横比率でもテキスト領域が最低58%確保されるよう列幅に応じた上限を併用
        const widthBoundH = opts.squareThumb ? (colW * 0.36) : ((colW * 0.40) * (9 / 16));
        const thH = opts.fixedThumbH
          ? Math.max(14, Math.min(rowH - 2.4, Number(opts.fixedThumbH)))
          : Math.max(16, Math.min(rowH - rowPad, capThumbH, widthBoundH));
        const thW = opts.squareThumb ? thH : Math.round(thH * (16 / 9));
        const thY = ry + (rowH - thH) / 2;
        const nonDupFallback = (!it.badge && !it.dotColor && it.fallbackLabel) ? it.fallbackLabel : '';
        drawThumbBox(ctx, it.thumbSrc, cx, thY, thW, thH, 1.8, it.thumbPos, isDark, it.dotColor || it.color || accent, nonDupFallback);
        tx = cx + thW + (cols >= 5 ? 4.8 : 5.5);
      }

      const availW = Math.max(24, cx + colW - tx);
      const isTwoLine = !!(opts && (opts.withThumb || opts.twoLine)) && rowH >= 20.5;

      if (isTwoLine) {
        const hasSub = !!String(it.sub || '').trim();
        const isTightThreeLine = hasSub && rowH >= 22.0 && rowH < 26.5;
        const canWrapTwoSubLines = !!(opts && opts.neverTruncateRight && hasSub && rowH >= 27.5);

        let wrappedSubLines = null;
        if (canWrapTwoSubLines) {
          ctx.font = '500 6.3px "Inter", "Noto Sans JP", sans-serif';
          if (ctx.measureText(it.sub).width > availW) {
            const tokens = String(it.sub).split(/,\s*/);
            if (tokens.length >= 2) {
              let l1 = tokens[0];
              let splitIdx = 1;
              while (splitIdx < tokens.length) {
                const cand = `${l1}, ${tokens[splitIdx]}`;
                if (ctx.measureText(cand).width <= availW) {
                  l1 = cand;
                  splitIdx += 1;
                } else {
                  break;
                }
              }
              if (splitIdx < tokens.length) {
                wrappedSubLines = [`${l1},`, tokens.slice(splitIdx).join(', ')];
              }
            }
          }
        }

        const probeTitlePt = isTightThreeLine ? 7.2 : (cols >= 4 ? 7.3 : 7.7);
        ctx.font = `${it.mutedTitle ? 600 : 700} ${probeTitlePt}px "Inter", "Noto Sans JP", sans-serif`;
        const willWrapSoloTitle = !hasSub && rowH >= 26.0 && ctx.measureText(String(it.title || '')).width > availW;
        const blockH = wrappedSubLines
          ? 28.0
          : ((hasSub && rowH >= 26.5) || willWrapSoloTitle ? 24.8 : (isTightThreeLine ? 21.0 : 18.2));
        const topLineY = ry + Math.max(0.9, (rowH - blockH) / 2);
        const topMidOffset = isTightThreeLine ? 3.8 : 4.4;
        let lx = tx;
        if (it.dotColor) {
          const dR = isTightThreeLine ? 2.5 : 2.8;
          ctx.beginPath();
          ctx.arc(lx + dR, topLineY + topMidOffset, dR, 0, Math.PI * 2);
          ctx.fillStyle = it.dotColor;
          ctx.fill();
          lx += dR * 2 + 2.4;
        }
        if (it.date) {
          ctx.font = `600 ${isTightThreeLine ? 6.5 : 6.9}px "Inter", "Noto Sans JP", sans-serif`;
          ctx.fillStyle = pal.textMuted;
          ctx.textBaseline = 'middle';
          ctx.fillText(it.date, lx, topLineY + topMidOffset);
          lx += ctx.measureText(it.date).width + 4.2;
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
          ctx.font = '600 6.7px "Inter", "Noto Sans JP", sans-serif';
          ctx.fillStyle = it.extraNote ? '#d97706' : pal.textMuted;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(truncText(ctx, rt, availW * 0.48), cx + colW, topLineY + topMidOffset);
          ctx.textAlign = 'left';
        }

        const titleY = topLineY + (isTightThreeLine ? 8.2 : 10.2);
        const titlePt = isTightThreeLine ? 7.2 : (cols >= 4 ? 7.3 : 7.7);
        ctx.font = `${it.mutedTitle ? 600 : 700} ${titlePt}px "Inter", "Noto Sans JP", sans-serif`;
        ctx.fillStyle = it.mutedTitle ? (isDark ? '#cbd5e1' : '#334155') : pal.textMain;
        ctx.textBaseline = 'top';

        const drawFittedSubLine = (subStr, drawY, basePt) => {
          let sPt = basePt;
          const weight = it.subHighlight ? 600 : 500;
          ctx.font = `${weight} ${sPt}px "Inter", "Noto Sans JP", sans-serif`;
          if (opts && opts.neverTruncateRight) {
            const mw = ctx.measureText(subStr).width;
            if (mw > availW && mw > 0) {
              sPt = Math.max(4.7, Math.floor((availW / mw) * sPt * 10) / 10);
              ctx.font = `${weight} ${sPt}px "Inter", "Noto Sans JP", sans-serif`;
            }
            ctx.fillStyle = it.subHighlight ? (isDark ? '#c7d2fe' : '#4f46e5') : pal.textMuted;
            ctx.fillText(subStr, tx, drawY);
          } else {
            ctx.fillStyle = it.subHighlight ? (isDark ? '#c7d2fe' : '#4f46e5') : pal.textMuted;
            ctx.fillText(truncText(ctx, subStr, availW), tx, drawY);
          }
        };

        if (wrappedSubLines) {
          ctx.fillText(truncText(ctx, it.title, availW), tx, titleY - 0.8);
          drawFittedSubLine(wrappedSubLines[0], titleY + 7.6, 5.9);
          drawFittedSubLine(wrappedSubLines[1], titleY + 13.8, 5.9);
        } else if (hasSub && rowH >= 22.0) {
          ctx.fillText(truncText(ctx, it.title, availW), tx, titleY - (isTightThreeLine ? 0.4 : 0.8));
          drawFittedSubLine(it.sub, titleY + (isTightThreeLine ? 7.2 : 8.0), isTightThreeLine ? 6.1 : 6.6);
        } else if (hasSub) {
          const tStr = truncText(ctx, it.title, availW * 0.62);
          ctx.fillText(tStr, tx, titleY);
          const tw = ctx.measureText(tStr).width;
          ctx.font = '500 6.5px "Inter", "Noto Sans JP", sans-serif';
          ctx.fillStyle = pal.textMuted;
          ctx.fillText(truncText(ctx, it.sub, Math.max(10, availW - tw - 4)), tx + tw + 3.5, titleY + 0.5);
        } else if (rowH >= 26.0 && ctx.measureText(String(it.title || '')).width > availW) {
          // 5列サムネ拡大時に長い曲名が1行で途切れないよう、サブ行がない枠では最大2行まで美しく折り返す
          const fullT = String(it.title || '');
          let splitPos = 0;
          for (let ci = 1; ci <= fullT.length; ci++) {
            if (ctx.measureText(fullT.slice(0, ci)).width <= availW) splitPos = ci;
            else break;
          }
          if (splitPos > 0 && splitPos < fullT.length) {
            const line1 = fullT.slice(0, splitPos);
            const line2 = truncText(ctx, fullT.slice(splitPos).trimStart(), availW);
            ctx.fillText(line1, tx, titleY - 0.8);
            ctx.fillText(line2, tx, titleY + 7.4);
          } else {
            ctx.fillText(truncText(ctx, fullT, availW), tx, titleY);
          }
        } else {
          ctx.fillText(truncText(ctx, it.title, availW), tx, titleY);
        }
      } else {
        const rTxt = it.extraNote
          ? (it.rightText ? `${it.rightText} (${it.extraNote})` : it.extraNote)
          : (it.rightText || '');
        let probeLeftW = 0;
        if (it.dotColor) probeLeftW += 8.0;
        if (it.date) {
          ctx.font = '600 6.8px "Inter", monospace';
          probeLeftW += ctx.measureText(it.date).width + 4.0;
        }
        const availAfterPrefix = Math.max(30, colW - probeLeftW);
        ctx.font = '600 6.6px "Inter", "Noto Sans JP", sans-serif';
        const rawRightW = rTxt ? ctx.measureText(rTxt).width : 0;
        ctx.font = '700 7.4px "Inter", "Noto Sans JP", sans-serif';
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
            ctx.arc(lx + 2.9, topY, 2.8, 0, Math.PI * 2);
            ctx.fillStyle = it.dotColor;
            ctx.fill();
            lx += 8.0;
          }
          if (it.date) {
            ctx.font = '600 6.7px "Inter", monospace';
            ctx.fillStyle = pal.textMuted;
            ctx.textBaseline = 'middle';
            ctx.fillText(it.date, lx, topY + 0.2);
            lx += ctx.measureText(it.date).width + 4.0;
          }
          ctx.font = '700 7.3px "Inter", "Noto Sans JP", sans-serif';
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
            const dotR = rowH < 13.4 ? 2.5 : 2.8;
            ctx.beginPath();
            ctx.arc(lx + dotR + 0.1, midY, dotR, 0, Math.PI * 2);
            ctx.fillStyle = it.dotColor;
            ctx.fill();
            lx += dotR * 2 + 2.4;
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

          const denseFont = rowH < 13.4 ? 7.0 : 7.4;
          ctx.font = `${it.mutedTitle ? 600 : 700} ${denseFont}px "Inter", "Noto Sans JP", sans-serif`;
          ctx.fillStyle = it.mutedTitle ? (isDark ? '#cbd5e1' : '#334155') : pal.textMain;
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
  // カスタム見出し入力がある場合の年月重複除去 ＆ デフォルト「Report」統一ヘルパー
  function resolveUnifiedReportWord() {
    let customRaw = cleanOneLine(domEl('calExpCustomTitleInput')?.value || '');
    if (customRaw) {
      customRaw = customRaw
        .replace(/20\d{2}\s*年\s*/g, '')
        .replace(/20\d{2}\s*[./-]\s*\d{1,2}\s*/g, '')
        .replace(/(?:^|\s)\d{1,2}\s*月(?:の)?\s*/g, ' ')
        .trim();
    }
    return (!customRaw || /^(?:活動\s*)?Report$/i.test(customRaw)) ? 'Report' : customRaw;
  }

  // 総合・種別7シート・カレンダー（カレンダー／一覧／ハイライト）で文字サイズ比率・フォント・太さ・黒字を完全統一する共通タイトル描画
  const UNIFIED_REPORT_TITLE_BASE_PT = 15.0; // WIDE_W_PT(960pt)基準で15.0pt (=1600px基準で25.0px)

  function parsePeriodAndWordFromMainTitle(mainTitleStr) {
    const raw = String(mainTitleStr || '').trim();
    const mYm = raw.match(/^(20\d{2})年\s*(\d{1,2})月\s*(.*)$/);
    if (mYm) {
      return {
        codeMono: `${mYm[1]}.${String(Number(mYm[2])).padStart(2, '0')}`,
        magLead: `${mYm[1]}.${String(Number(mYm[2])).padStart(2, '0')}`,
        restWord: (mYm[3] || 'Report').trim()
      };
    }
    const mRange = raw.match(/^(20\d{2})年[(（](1[〜~\-]\d{1,2})月[)）]\s*(.*)$/);
    if (mRange) {
      return {
        codeMono: `${mRange[1]} [${mRange[2].replace(/[〜~]/g, '-')}M]`,
        magLead: `${mRange[1]}`,
        magSubRange: `${mRange[2]}月`,
        restWord: (mRange[3] || 'Report').trim()
      };
    }
    const mY = raw.match(/^(20\d{2})年\s*(.*)$/);
    if (mY) {
      return {
        codeMono: mY[1],
        magLead: mY[1],
        restWord: (mY[2] || 'Report').trim()
      };
    }
    return { codeMono: '', magLead: '', restWord: raw };
  }

  function drawUnifiedTitleTextAndPipe(ctx, x, midY, mainTitleStr, kindLabelStr, pageSuffixStr, maxRightX, wScale, isDark, rawTextDrawFn, rawStrokeFn, forceInvertedLightOnDark = false) {
    const sc = Number(wScale) > 0 ? Number(wScale) : 1;
    const titlePx = Math.round(UNIFIED_REPORT_TITLE_BASE_PT * sc * 100) / 100;
    const d2 = isDesignMode2();
    const d3 = isDesignMode3();
    const d4 = isDesignMode4();
    const effDarkInk = isDark || forceInvertedLightOnDark;
    const titleInk = d2 ? (effDarkInk ? '#fafafa' : '#09090b') : (d4 ? (effDarkInk ? '#f7edf2' : '#4a3b42') : (d3 ? (effDarkInk ? '#faf8ff' : '#17112b') : (effDarkInk ? '#f8fafc' : '#18132a')));
    const drawTxt = typeof rawTextDrawFn === 'function' ? rawTextDrawFn : (s, tx, ty) => ctx.fillText(s, tx, ty);
    const runStroke = typeof rawStrokeFn === 'function' ? rawStrokeFn : () => ctx.stroke();
    const runFill = () => {
      if (origProtoFill) origProtoFill.call(ctx);
      else ctx.fill();
    };

    let cursorX = x;

    // デザイン2（Architectural Studio Minimal）：装飾を排した端正なサンセリフ組版
    if (d2) {
      const stSans = '"Plus Jakarta Sans", "DM Sans", "Inter", "Noto Sans JP", sans-serif';
      ctx.font = `700 ${titlePx}px ${stSans}`;
      ctx.fillStyle = effDarkInk ? '#f3f4f6' : '#17181c';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      const reserveForKind = kindLabelStr ? (74 * sc) : 0;
      const fittedMain = truncText(ctx, mainTitleStr, Math.max(70 * sc, maxRightX - cursorX - reserveForKind));
      drawTxt(fittedMain, cursorX, midY + 0.15 * sc);
      cursorX += ctx.measureText(fittedMain).width;

      if (kindLabelStr && cursorX + 32 * sc < maxRightX) {
        const sepGap = 9.2 * sc;
        const sepX = cursorX + sepGap;
        const sepHalfH = 6.0 * sc;

        ctx.save();
        ctx.strokeStyle = effDarkInk ? '#373b46' : '#d5d8df';
        ctx.lineWidth = 0.9 * sc;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sepX, midY - sepHalfH);
        ctx.lineTo(sepX, midY + sepHalfH);
        runStroke();
        ctx.restore();

        const catFp = Math.round(12.8 * sc * 100) / 100;
        ctx.font = `600 ${catFp}px ${stSans}`;
        ctx.fillStyle = effDarkInk ? '#c5c9d2' : '#4b505a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const catX = sepX + sepGap;
        const fittedKind = truncText(ctx, kindLabelStr, Math.max(24 * sc, maxRightX - catX));
        drawTxt(fittedKind, catX, midY + 0.15 * sc);
        cursorX = catX + ctx.measureText(fittedKind).width;
      }

      if (pageSuffixStr && cursorX + 22 * sc < maxRightX) {
        const pagePx = Math.round(9.4 * sc * 100) / 100;
        ctx.font = `500 ${pagePx}px ${stSans}`;
        ctx.fillStyle = effDarkInk ? '#8a909e' : '#7c828e';
        const px = cursorX + 6.5 * sc;
        drawTxt(pageSuffixStr, px, midY + 0.15 * sc);
        cursorX = px + ctx.measureText(pageSuffixStr).width;
      }
      return cursorX;
    }

    // デザイン4（French Girly / Coquette）：明朝体を廃したモダンサンセリフ×丸ゴシック ＋ ピンク ✦ 組版
    if (d4) {
      const dispFont = '"Plus Jakarta Sans", "Zen Maru Gothic", "Noto Sans JP", sans-serif';
      const maruFont = '"Zen Maru Gothic", "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      const heartFp = Math.round(11.4 * sc * 100) / 100;
      ctx.font = `700 ${heartFp}px ${maruFont}`;
      ctx.fillStyle = effDarkInk ? '#e58fa6' : '#e48da4';
      drawTxt('♡', cursorX, midY + 0.2 * sc);
      cursorX += ctx.measureText('♡').width + 5.2 * sc;

      const mainFp = Math.round(15.2 * sc * 100) / 100;
      ctx.font = `800 ${mainFp}px ${dispFont}`;
      ctx.fillStyle = titleInk;
      const reserveForKind = kindLabelStr ? (80 * sc) : 0;
      const fittedMain = truncText(ctx, mainTitleStr, Math.max(70 * sc, maxRightX - cursorX - reserveForKind));
      drawTxt(fittedMain, cursorX, midY + 0.2 * sc);
      cursorX += ctx.measureText(fittedMain).width;

      if (kindLabelStr && cursorX + 36 * sc < maxRightX) {
        const pillFp = Math.round(9.5 * sc * 100) / 100;
        ctx.font = `700 ${pillFp}px ${maruFont}`;
        const fittedKind = truncText(ctx, kindLabelStr, Math.max(24 * sc, maxRightX - cursorX - 28 * sc));
        const kw = ctx.measureText(fittedKind).width;
        const pillX = cursorX + 8.0 * sc;
        const pillH = 15.4 * sc;
        const pillW = kw + 15.6 * sc;
        const pillY = midY - pillH / 2 + 0.1 * sc;

        ctx.save();
        roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
        ctx.fillStyle = effDarkInk ? 'rgba(242, 154, 179, 0.18)' : '#fce8ef';
        runFill();
        ctx.restore();

        ctx.font = `700 ${pillFp}px ${maruFont}`;
        ctx.fillStyle = effDarkInk ? '#fce8ef' : '#b85472';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        drawTxt(fittedKind, pillX + 7.8 * sc, midY + 0.25 * sc);
        cursorX = pillX + pillW;
      }

      if (pageSuffixStr && cursorX + 22 * sc < maxRightX) {
        const pagePx = Math.round(9.4 * sc * 100) / 100;
        ctx.font = `700 ${pagePx}px ${dispFont}`;
        ctx.fillStyle = effDarkInk ? '#a38f9c' : '#9b8691';
        const px = cursorX + 6.5 * sc;
        drawTxt(pageSuffixStr, px, midY + 0.2 * sc);
        cursorX = px + ctx.measureText(pageSuffixStr).width;
      }
      return cursorX;
    }

    // デザイン3（Apple Music / Editorial Magazine）：超大型イタリック年号グラデーション ＋ ポスター組版
    if (d3) {
      const magFont = '"Montserrat", "Space Grotesk", "Zen Kaku Gothic New", "Noto Sans JP", sans-serif';
      const parsed = parsePeriodAndWordFromMainTitle(mainTitleStr);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      if (parsed.magLead) {
        const isDefaultRep = /^report$/i.test(parsed.restWord);
        const leadClean = String(parsed.magLead).replace(/年$/, '');
        const headWord = `${leadClean} ${isDefaultRep ? 'REPORT' : parsed.restWord}`;
        const leadFp = Math.round(15.6 * sc * 100) / 100;
        ctx.font = `800 ${leadFp}px ${magFont}`;
        ctx.fillStyle = effDarkInk ? '#f2f6fc' : '#0b0d2e';
        const fittedHead = truncText(ctx, headWord, Math.max(60 * sc, maxRightX - cursorX - (kindLabelStr ? 90 * sc : 32 * sc)));
        drawTxt(fittedHead, cursorX, midY + 0.2 * sc);
        cursorX += ctx.measureText(fittedHead).width + 7.0 * sc;

        if (parsed.magSubRange) {
          const rngFp = Math.round(9.2 * sc * 100) / 100;
          ctx.font = `700 ${rngFp}px ${magFont}`;
          ctx.fillStyle = effDarkInk ? '#c9d1f0' : '#252d5c';
          drawTxt(`(${parsed.magSubRange})`, cursorX, midY + 0.2 * sc);
          cursorX += ctx.measureText(`(${parsed.magSubRange})`).width + 6.5 * sc;
        }

        // 案A スラッシュ(/) ＋ 3x3 ピクセルブロック記号(⁘)
        if (cursorX + 24 * sc < maxRightX) {
          ctx.save();
          ctx.strokeStyle = effDarkInk ? 'rgba(242, 246, 252, 0.65)' : 'rgba(11, 13, 46, 0.62)';
          ctx.lineWidth = 1.05 * sc;
          ctx.beginPath();
          ctx.moveTo(cursorX + 1.0 * sc, midY + 6.4 * sc);
          ctx.lineTo(cursorX + 7.4 * sc, midY - 6.4 * sc);
          runStroke();
          ctx.fillStyle = effDarkInk ? '#f2f6fc' : '#0b0d2e';
          const pxBase = cursorX + 12.2 * sc;
          const pyBase = midY - 5.2 * sc;
          const pSz = 2.6 * sc;
          const pStep = 3.8 * sc;
          [[2,0],[1,1],[2,1],[0,2],[1,2],[2,2]].forEach(([gx, gy]) => {
            ctx.fillRect(pxBase + gx * pStep, pyBase + gy * pStep, pSz, pSz);
          });
          ctx.restore();
          cursorX += 24.5 * sc;
        }
      } else {
        ctx.font = `800 ${titlePx}px ${magFont}`;
        ctx.fillStyle = titleInk;
        const fittedMain = truncText(ctx, mainTitleStr, Math.max(70 * sc, maxRightX - cursorX - (kindLabelStr ? 82 * sc : 0)));
        drawTxt(fittedMain, cursorX, midY + 0.2 * sc);
        cursorX += ctx.measureText(fittedMain).width;
      }

      if (kindLabelStr && cursorX + 36 * sc < maxRightX) {
        const pillFp = Math.round(9.8 * sc * 100) / 100;
        ctx.font = `700 ${pillFp}px ${magFont}`;
        const fittedKind = truncText(ctx, kindLabelStr, Math.max(24 * sc, maxRightX - cursorX - 28 * sc));
        const kw = ctx.measureText(fittedKind).width;
        const pillX = cursorX + 9.0 * sc;
        const pillH = 15.8 * sc;
        const pillW = kw + 16.0 * sc;
        const pillY = midY - pillH / 2 + 0.1 * sc;

        const baseAcc = _activeSheetAccent || '#7c3aed';
        ctx.save();
        roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
        ctx.fillStyle = hexToRgbaSafe(baseAcc, effDarkInk ? 0.20 : 0.11);
        runFill();
        ctx.restore();

        ctx.font = `700 ${pillFp}px ${magFont}`;
        ctx.fillStyle = effDarkInk ? '#f3e8ff' : resolveReadableAccentTextHex(baseAcc, false);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        drawTxt(fittedKind, pillX + 8.0 * sc, midY + 0.25 * sc);
        cursorX = pillX + pillW;
      }

      if (pageSuffixStr && cursorX + 22 * sc < maxRightX) {
        const pagePx = Math.round(9.4 * sc * 100) / 100;
        ctx.font = `700 ${pagePx}px ${magFont}`;
        ctx.fillStyle = effDarkInk ? '#cbd5e1' : '#70658e';
        const px = cursorX + 6.5 * sc;
        drawTxt(pageSuffixStr, px, midY + 0.2 * sc);
        cursorX = px + ctx.measureText(pageSuffixStr).width;
      }
      return cursorX;
    }

    // デザイン1（Classic Line）：シンプル＆端正なパイプ区切り組版
    ctx.font = `700 ${titlePx}px "Inter", "Noto Sans JP", sans-serif`;
    ctx.fillStyle = titleInk;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const reserveForKind = kindLabelStr ? (74 * sc) : 0;
    const fittedMain = truncText(ctx, mainTitleStr, Math.max(70 * sc, maxRightX - x - reserveForKind));
    drawTxt(fittedMain, x, midY + 0.1 * sc);
    cursorX = x + ctx.measureText(fittedMain).width;

    if (kindLabelStr && cursorX + 32 * sc < maxRightX) {
      const sepGap = 9.8 * sc;
      const sepX = cursorX + sepGap;
      const sepHalfH = 6.7 * sc;

      ctx.save();
      ctx.strokeStyle = effDarkInk ? '#475569' : '#cbd5e1';
      ctx.lineWidth = 1.15 * sc;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sepX, midY - sepHalfH);
      ctx.lineTo(sepX, midY + sepHalfH);
      runStroke();
      ctx.restore();

      ctx.font = `700 ${titlePx}px "Inter", "Noto Sans JP", sans-serif`;
      ctx.fillStyle = titleInk;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const catX = sepX + sepGap;
      const fittedKind = truncText(ctx, kindLabelStr, Math.max(24 * sc, maxRightX - catX));
      drawTxt(fittedKind, catX, midY + 0.1 * sc);
      cursorX = catX + ctx.measureText(fittedKind).width;
    }

    if (pageSuffixStr && cursorX + 22 * sc < maxRightX) {
      const pagePx = Math.round(9.6 * sc * 100) / 100;
      ctx.font = `700 ${pagePx}px "Inter", "Noto Sans JP", sans-serif`;
      ctx.fillStyle = effDarkInk ? '#cbd5e1' : '#64748b';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const px = cursorX + 6.0 * sc;
      drawTxt(pageSuffixStr, px, midY + 0.1 * sc);
      cursorX = px + ctx.measureText(pageSuffixStr).width;
    }

    return cursorX;
  }

  // シートヘッダー（デザイン1＝クリーン白細線、デザイン2＝黒帯ステータスヘッダー、デザイン3＝左リボン＋オーロラ誌面ヘッダー）
  function drawSimpleReportHeader(ctx, widthPt, headerHPt, padX, year, endMonth, bracketTitle, accentHex, pal, isDark) {
    if (ctx && ctx.canvas) {
      ctx.canvas.__isAnnualSummaryCanvas = true;
      ctx.canvas.__calExpPendingHeaders = null;
    }
    const reportWord = resolveUnifiedReportWord();
    const periodStr = endMonth < 12 ? `${year}年(1〜${endMonth}月)` : `${year}年`;
    const mainTitleStr = `${periodStr} ${reportWord}`;
    const wScale = widthPt / WIDE_W_PT;
    const midY = headerHPt * 0.52;
    const mode = getActiveDesignMode();

    const prevAnnualFlag = window.__inAnnualSheetRender;
    window.__inAnnualSheetRender = true;
    try {
      ctx.save();
      if (mode === '2') {
        // デザイン2：無意味な装飾を排したクリーンな白／ダークヘッダー ＋ 単一1pxヘアライン
        ctx.fillStyle = pal.headerBg || pal.pageBg;
        ctx.fillRect(0, 0, widthPt, headerHPt);

        drawUnifiedTitleTextAndPipe(
          ctx,
          padX,
          midY,
          mainTitleStr,
          bracketTitle || '',
          '',
          widthPt - padX,
          wScale,
          isDark,
          null,
          null,
          false
        );

        const lineY = headerHPt - 0.5;
        ctx.strokeStyle = pal.headerBorder || (isDark ? '#272a32' : '#e5e7eb');
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(padX, lineY);
        ctx.lineTo(widthPt - padX, lineY);
        ctx.stroke();
      } else if (mode === '4') {
        // デザイン4：グラデーション不使用・フラット単色ヘッダー面 ＋ 単色くすみピンク上部ライン
        ctx.fillStyle = isDark ? '#201924' : '#ffffff';
        ctx.fillRect(0, 0, widthPt, headerHPt);

        ctx.fillStyle = isDark ? '#e58fa6' : '#e48da4';
        ctx.fillRect(0, 0, widthPt, Math.max(1.8, 2.2 * wScale));

        drawUnifiedTitleTextAndPipe(
          ctx,
          padX,
          midY + 0.6 * wScale,
          mainTitleStr,
          bracketTitle || '',
          '',
          widthPt - padX,
          wScale,
          isDark,
          null,
          null,
          false
        );

        const lineY = headerHPt - 0.5;
        ctx.save();
        ctx.strokeStyle = pal.headerBorder;
        ctx.lineWidth = 0.85;
        ctx.setLineDash([3.2, 2.6]);
        ctx.beginPath();
        ctx.moveTo(padX, lineY);
        ctx.lineTo(widthPt - padX, lineY);
        ctx.stroke();
        ctx.restore();
      } else if (mode === '3') {
        // デザイン3：Lightモードはグラフ背景と同じ純白(#ffffff)、Darkモードのみ微光オーロラ帯
        if (isDark) {
          const hg = ctx.createLinearGradient(0, 0, widthPt, 0);
          hg.addColorStop(0, 'rgba(139, 92, 246, 0.18)');
          hg.addColorStop(0.48, 'rgba(236, 72, 153, 0.09)');
          hg.addColorStop(1, 'rgba(15, 11, 29, 0.28)');
          ctx.fillStyle = hg;
        } else {
          ctx.fillStyle = '#ffffff';
        }
        ctx.fillRect(0, 0, widthPt, headerHPt);

        drawUnifiedTitleTextAndPipe(
          ctx,
          padX,
          midY,
          mainTitleStr,
          bracketTitle || '',
          '',
          widthPt - padX,
          wScale,
          isDark,
          null,
          null,
          false
        );

        const lineY = headerHPt - 0.5;
        const lg = ctx.createLinearGradient(padX, lineY, widthPt - padX, lineY);
        lg.addColorStop(0, hexToRgbaSafe(accentHex || '#8b5cf6', isDark ? 0.45 : 0.35));
        lg.addColorStop(1, 'rgba(139, 92, 246, 0.05)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, lineY);
        ctx.lineTo(widthPt, lineY);
        ctx.stroke();
      } else {
        ctx.fillStyle = pal.pageBg;
        ctx.fillRect(0, 0, widthPt, headerHPt);

        drawUnifiedTitleTextAndPipe(
          ctx,
          padX,
          midY,
          mainTitleStr,
          bracketTitle || '',
          '',
          widthPt - padX,
          wScale,
          isDark,
          null,
          null,
          false
        );

        const lineY = headerHPt - 0.5;
        ctx.strokeStyle = pal.headerBorder || (isDark ? '#2a2444' : '#e3e1ee');
        ctx.lineWidth = 0.8;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(padX, lineY);
        ctx.lineTo(widthPt - padX, lineY);
        ctx.stroke();
      }
      ctx.restore();
    } finally {
      window.__inAnnualSheetRender = prevAnnualFlag;
    }
  }

  function buildBestDayDisplayRows(bestDay) {
    if (!bestDay || !Array.isArray(bestDay.streams)) return [];
    const rows = [];
    bestDay.streams.forEach(stItem => {
      const hasExtras = !!(stItem.isLinked && Array.isArray(stItem.linkedExtraParts) && stItem.linkedExtraParts.length > 0);
      rows.push({
        kind: 'main',
        title: stItem.title,
        seconds: stItem.seconds,
        isLinked: !!stItem.isLinked,
        linkedCount: stItem.linkedCount || 1,
        hasSubRows: hasExtras
      });
      if (hasExtras) {
        stItem.linkedExtraParts.forEach((lp, lpIdx) => {
          rows.push({
            kind: 'linkSub',
            title: lp.displayTitle || lp.title,
            seconds: lp.seconds,
            isLastSub: lpIdx === stItem.linkedExtraParts.length - 1
          });
        });
      }
    });
    return rows;
  }

  // 「最も長く配信した日」（見出し横に日付 MM/DD(曜) を並記し、重複する2行目サマリー行を廃止したフラット表示）
  function drawSingleBestDayBox(ctx, rect, bestDay, displayRowsOpt, pal, isDark) {
    const { x, y, w, h } = rect;
    const rightPill = bestDay ? `合計：${formatHoursJa(bestDay.totalSeconds)} / ${bestDay.count}枠` : '';
    const headingWithDate = bestDay ? `最も長く配信した日  ${bestDay.dateDisp}` : '最も長く配信した日';
    const headH = drawSectionHeader(ctx, x, y, w, headingWithDate, rightPill, '', pal, isDark, null, KPI_LABEL_COLORS.rose);
    const bodyY = y + headH + 2.0;
    const bodyH = Math.max(20, h - headH - 2.0);

    ctx.save();
    if (!bestDay) {
      ctx.font = '600 8.2px "Inter", "Noto Sans JP", sans-serif';
      ctx.fillStyle = pal.textMuted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('対象期間の配信データなし', x + w / 2, bodyY + bodyH / 2);
      ctx.restore();
      return;
    }

    const allRows = Array.isArray(displayRowsOpt) ? displayRowsOpt : buildBestDayDisplayRows(bestDay);
    if (!allRows.length) {
      ctx.restore();
      return;
    }

    const listTopY = bodyY;
    const remH = Math.max(12, bodyY + bodyH - listTopY - 0.5);
    const minUnitH = 11.2;
    const maxShow = Math.max(1, Math.min(allRows.length, Math.floor((remH + 1.5) / minUnitH)));
    const visibleRows = allRows.slice(0, maxShow);

    const weights = visibleRows.map(r => (r.kind === 'linkSub' ? 0.80 : 1.0));
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    const baseMainH = Math.min(16.8, remH / totalWeight);

    let curY = listTopY;
    visibleRows.forEach((row, idx) => {
      const rowH = baseMainH * weights[idx];
      const sy = curY + rowH / 2;

      if (row.kind === 'linkSub') {
        const durTxt = row.seconds > 0 ? `(${formatExactShortDurJa(row.seconds)})` : '';
        let dw = 0;
        if (durTxt) {
          ctx.font = '500 6.4px "Inter", "Noto Sans JP", sans-serif';
          dw = ctx.measureText(durTxt).width;
          ctx.fillStyle = pal.textMuted;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(durTxt, x + w, sy);
          ctx.textAlign = 'left';
        }

        const subLeft = x + 9.0;
        ctx.font = '700 6.6px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = isDark ? '#a5b4fc' : '#6366f1';
        ctx.textBaseline = 'middle';
        ctx.fillText('↳', subLeft, sy);

        ctx.font = '600 6.8px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
        const extraCnt = (idx === maxShow - 1 && allRows.length > maxShow)
          ? ` (+他${allRows.length - maxShow}件)`
          : '';
        ctx.fillText(truncText(ctx, `${row.title}${extraCnt}`, Math.max(20, x + w - (dw ? dw + 6.0 : 2.0) - (subLeft + 8.5))), subLeft + 8.5, sy);
      } else {
        const durTxt = formatExactShortDurJa(row.seconds);
        ctx.font = '600 6.9px "Inter", "Noto Sans JP", sans-serif';
        const dw = ctx.measureText(durTxt).width;
        ctx.fillStyle = pal.textMuted;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(durTxt, x + w, sy);
        ctx.textAlign = 'left';

        let lx = x;
        if (row.isLinked && row.linkedCount >= 2) {
          const lpw = drawStreamLinkPillBadge(ctx, lx, sy - 4.5, 9.0, row.linkedCount, isDark, 5.9);
          lx += lpw + 3.8;
        } else {
          ctx.beginPath();
          ctx.arc(lx + 2.2, sy, 1.7, 0, Math.PI * 2);
          ctx.fillStyle = pal.textMuted;
          ctx.fill();
          lx += 6.8;
        }

        ctx.font = '600 7.4px "Inter", "Noto Sans JP", sans-serif';
        ctx.fillStyle = pal.textMain;
        const extraCnt = (idx === maxShow - 1 && allRows.length > maxShow)
          ? ` (+他${allRows.length - maxShow}枠)`
          : '';
        ctx.fillText(truncText(ctx, `${row.title}${extraCnt}`, Math.max(24, x + w - dw - 6.0 - lx)), lx, sy);
      }

      const nextRow = visibleRows[idx + 1];
      if (nextRow && nextRow.kind === 'main') {
        ctx.strokeStyle = pal.rowLine;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(x, curY + rowH);
        ctx.lineTo(x + w, curY + rowH);
        ctx.stroke();
      }
      curY += rowH;
    });
    ctx.restore();
  }

  function renderStreamingAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW } = frame;
    const st = ds.streaming;
    const actPct = Math.round((st.activeDays / ds.calDays) * 100);
    const bestDay = st.maxDayObj;
    const avgTotMin = Math.max(0, Math.round(st.avgSeconds / 60));
    const avgH = Math.floor(avgTotMin / 60);
    const avgM = avgTotMin % 60;

    const effMonthsDiv = ds.monthsDiv || ds.endMonth;
    const kpis = [
      {
        label: '配信回数',
        color: KPI_LABEL_COLORS.purple,
        parts: [{ num: String(st.count), unit: '回' }],
        sub1: `1日平均 ${(st.count / ds.calDays).toFixed(1)}回`
      },
      {
        label: '総配信時間',
        color: KPI_LABEL_COLORS.indigo,
        parts: [{ num: formatHours1(st.totalSeconds), unit: '時間' }],
        sub1: `1日平均 ${formatHoursJaRoundedMin(st.totalSeconds / ds.calDays)}`
      },
      {
        label: '1枠平均時間',
        color: KPI_LABEL_COLORS.teal,
        parts: avgH > 0
          ? [{ num: String(avgH), unit: '時間' }, { num: String(avgM).padStart(2, '0'), unit: '分' }]
          : [{ num: String(avgM), unit: '分' }],
        sub1: `総計 丸${(st.totalSeconds / 86400).toFixed(1)}日分（${((st.totalSeconds / (ds.calDays * 86400)) * 100).toFixed(1)}%）`
      },
      {
        label: '配信日数',
        color: KPI_LABEL_COLORS.amber,
        parts: [{ num: String(st.activeDays), unit: `日 (${actPct}%)` }],
        sub1: `最長連続 ${st.maxStreak}日 / 配信日平均 ${(st.count / Math.max(1, st.activeDays)).toFixed(1)}枠`
      },
      {
        label: '最長配信日',
        color: KPI_LABEL_COLORS.rose,
        parts: bestDay
          ? [{ num: `${String(bestDay.month).padStart(2, '0')}/${String(bestDay.day).padStart(2, '0')}`, unit: `(${bestDay.dow})` }]
          : [{ num: '-', unit: '' }]
      }
    ];
    const { bodyTop, bodyH } = applyAdaptiveKpiFrame(ctx, frame, kpis, pal, isDark);

    const colGap = 16;
    // 月別回数＝「枠の長さ」7区分グラデーション ／ 月別時間 (h)＝「朝〜深夜」5時間帯カラー（総合1P目・配信タブと完全統一）
    const durBuckets = st.durationBuckets || resolveUnifiedStreamDurationBuckets();
    const durSeriesCnt = durBuckets.map(b => ({
      label: b.label,
      color: resolveCanonicalDurationBucketColor(b.minSec, isDark),
      values: (st.monthlyCntByDur && st.monthlyCntByDur[b.label]) || Array(12).fill(0)
    }));
    const timeSeriesHrs = TIME_BANDS.map(tb => ({
      label: tb.label,
      color: isDark ? tb.colorDark : tb.colorLight,
      values: (st.monthlyHrsByTime && st.monthlyHrsByTime[tb.key]) || Array(12).fill(0)
    }));

    // 重複する全カテゴリタグをすべてドーナツ＆2列凡例に収録
    const catDonutItems = st.allTagsRanked.map(t => ({
      label: t.name,
      value: t.count,
      color: resolveStreamTagColor(t.name, isDark)
    }));

    const topH = Math.round(bodyH * 0.37);
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;

    const tW1 = Math.round(contentW * 0.335);
    const tW2 = Math.round(contentW * 0.335);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別回数',
      series: durSeriesCnt,
      legendOrder: durSeriesCnt,
      endMonth: ds.endMonth,
      monthsDiv: effMonthsDiv,
      unit: '回'
    }, pal, isDark);

    drawMonthlyBarChart(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, {
      title: '月別時間 (h)',
      series: timeSeriesHrs.slice().reverse(),
      legendOrder: timeSeriesHrs,
      endMonth: ds.endMonth,
      monthsDiv: effMonthsDiv,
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

    // 右列「年間 長時間配信 TOP」の1枠あたりの行高＆サムネ高を基準とし、
    // 「最も長く配信した日」の実コンテンツ高さに応じて余白が出ないよう「年間 最短配信 TOP●●」の件数を動的に自動調整
    const topLongSlice = st.longest.slice(0, 8);
    const gridHeaderOverhead = 18.2; // drawSectionHeader(16.0) + 上下余白(2.2)
    const refRowsForScale = Math.max(6, topLongSlice.length || 8);
    const longRowH = Math.min(46, Math.max(24, (botH - gridHeaderOverhead) / refRowsForScale));
    const refThumbH = Math.max(16, Math.min(longRowH - 4.0, 31));
    const minShortRowH = refThumbH + 3.4;

    const bestDayRows = buildBestDayDisplayRows(bestDay);
    const nMainRows = bestDayRows.filter(r => r.kind === 'main').length;
    const nSubRows = bestDayRows.length - nMainRows;
    const divGapAbove = 4.5;
    const divGapBelow = 5.5;
    const divTotalGap = divGapAbove + divGapBelow;

    const naturalDayH = bestDay
      ? (18.0 + nMainRows * 14.8 + nSubRows * 11.6 + 1.0)
      : 44.0;
    const minReservedShortCnt = Math.min(2, Math.max(1, st.shortest.length));
    const maxAllowedDayH = Math.max(44.0, botH - divTotalGap - (gridHeaderOverhead + minReservedShortCnt * minShortRowH));
    let dayBoxH = Math.min(naturalDayH, maxAllowedDayH);

    let shortAvailBodyH = Math.max(minShortRowH, (botH - dayBoxH - divTotalGap) - gridHeaderOverhead);
    const maxFitShortCnt = Math.max(1, Math.floor(shortAvailBodyH / minShortRowH));
    const idealShortCnt = Math.max(1, Math.min(maxFitShortCnt, Math.round(shortAvailBodyH / longRowH)));
    const shortTopN = Math.min(st.shortest.length, Math.max(minReservedShortCnt, idealShortCnt));
    const shortSlice = st.shortest.slice(0, Math.max(1, shortTopN));

    if (shortSlice.length > 0 && bestDayRows.length > 0) {
      const extraH = shortAvailBodyH - shortSlice.length * longRowH;
      if (extraH > 1.5) {
        const absorb = Math.min(extraH * 0.42, bestDayRows.length * 1.8, maxAllowedDayH - dayBoxH);
        if (absorb > 0) {
          dayBoxH += absorb;
          shortAvailBodyH -= absorb;
        }
      }
    }

    const midSubDivY = botY + dayBoxH + divGapAbove;
    const shortBoxY = midSubDivY + divGapBelow;
    const shortBoxH = Math.max(40, (botY + botH) - shortBoxY);
    const effShortRowH = shortSlice.length > 0
      ? Math.max(minShortRowH, (shortBoxH - gridHeaderOverhead) / shortSlice.length)
      : longRowH;

    drawSingleBestDayBox(ctx, { x: padX + bW1 + colGap, y: botY, w: bW2, h: dayBoxH }, bestDay, bestDayRows, pal, isDark);
    drawGridDividerLine(ctx, padX + bW1 + colGap, midSubDivY, padX + bW1 + colGap + bW2, midSubDivY, pal);

    const shortestTopItems = shortSlice.map(s => ({
      date: `${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}`,
      badge: s.tags[0] || '配信',
      color: resolveStreamTagColor(s.tags[0], isDark),
      linkedCount: s.isLinked ? s.linkedCount : 1,
      title: s.title,
      sub: s.linkedSubText || '',
      subHighlight: !!s.linkedSubText,
      rightText: formatExactShortDurJa(s.seconds),
      thumbSrc: s.thumbSrc,
      thumbPos: s.thumbPos
    }));
    const dispShortN = shortSlice.length || 3;
    drawMultiColumnItemGrid(
      ctx,
      { x: padX + bW1 + colGap, y: shortBoxY, w: bW2, h: shortBoxH },
      `最短配信 TOP${dispShortN}`,
      `上位${dispShortN}枠`,
      shortestTopItems,
      {
        cols: 1,
        withThumb: true,
        fixedThumbH: refThumbH,
        minRowH: Math.max(20, Math.floor(effShortRowH) - 1),
        maxRowH: Math.max(longRowH + 8, Math.ceil(effShortRowH) + 1),
        accentHex: isDark ? ORIG_BAR_COLORS.utawakuDk : ORIG_BAR_COLORS.utawaku
      },
      pal,
      isDark
    );

    const topStreamItems = topLongSlice.map(s => ({
      date: `${String(s.month).padStart(2, '0')}/${String(s.day).padStart(2, '0')}`,
      badge: s.tags[0] || '配信',
      color: resolveStreamTagColor(s.tags[0], isDark),
      linkedCount: s.isLinked ? s.linkedCount : 1,
      title: s.title,
      sub: s.linkedSubText || '',
      subHighlight: !!s.linkedSubText,
      rightText: formatHoursJa(s.seconds),
      thumbSrc: s.thumbSrc,
      thumbPos: s.thumbPos
    }));
    const dispLongN = topLongSlice.length || 8;
    drawMultiColumnItemGrid(ctx, { x: padX + bW1 + bW2 + colGap * 2, y: botY, w: bW3, h: botH }, `長時間配信 TOP${dispLongN}`, `上位${dispLongN}枠`, topStreamItems, {
      cols: 1,
      withThumb: true,
      fixedThumbH: refThumbH,
      maxRowH: longRowH,
      accentHex: isDark ? ORIG_BAR_COLORS.collabBlueDk : ORIG_BAR_COLORS.collabBlue
    }, pal, isDark);

    drawGridDividerLine(ctx, padX + bW1 + colGap / 2, botY, padX + bW1 + colGap / 2, botY + botH, pal);
    drawGridDividerLine(ctx, padX + bW1 + bW2 + colGap * 1.5, botY, padX + bW1 + bW2 + colGap * 1.5, botY + botH, pal);
  }

  // 公演ごとのセットリスト楽曲を曲順通りに左→右へ割り付け（箱なし・番号なし・初披露曲は★マークで公演種別●と明確に区別）
  function layoutBoxFreeConcertSongs(ctx, songObjs, maxW, fontPt) {
    if (!songObjs || !songObjs.length) return [];
    const itemGapX = fontPt >= 7.2 ? 11.5 : (fontPt >= 6.8 ? 10.2 : 8.8);

    const lines = [];
    let curLine = [];
    let curW = 0;

    songObjs.forEach(sg => {
      const isDeb = !!sg.isDebutHere;
      const markLeadW = isDeb ? 7.8 : 5.0;
      ctx.font = `${isDeb ? 700 : 500} ${fontPt}px "Inter", "Noto Sans JP", sans-serif`;
      const rawTw = Math.ceil(ctx.measureText(sg.title).width);
      const itemW = Math.min(maxW, markLeadW + rawTw);
      const availTitleW = Math.max(12, itemW - markLeadW);

      const entry = {
        title: sg.title,
        isDebut: isDeb,
        itemW,
        markLeadW,
        availTitleW
      };

      const nextW = curLine.length === 0 ? itemW : (curW + itemGapX + itemW);
      if (curLine.length === 0 || nextW <= maxW) {
        curLine.push(entry);
        curW = nextW;
      } else {
        lines.push(curLine);
        curLine = [entry];
        curW = itemW;
      }
    });

    if (curLine.length > 0) lines.push(curLine);
    return lines;
  }

  function drawBoxFreeSongEntry(ctx, x, midY, entry, fontPt, isDark) {
    if (entry.isDebut) {
      const starR = fontPt >= 7.2 ? 3.3 : 3.0;
      drawVectorStar(ctx, x + starR + 0.2, midY + 0.1, starR, '#d97706');

      ctx.font = `700 ${fontPt}px "Inter", "Noto Sans JP", sans-serif`;
      ctx.fillStyle = isDark ? '#fcd34d' : '#b45309';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncText(ctx, entry.title, entry.availTitleW), x + entry.markLeadW, midY + 0.1);
    } else {
      ctx.beginPath();
      ctx.arc(x + 1.7, midY + 0.1, 1.25, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? '#64748b' : '#94a3b8';
      ctx.fill();

      ctx.font = `500 ${fontPt}px "Inter", "Noto Sans JP", sans-serif`;
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncText(ctx, entry.title, entry.availTitleW), x + entry.markLeadW, midY + 0.1);
    }
  }

  // LIVE公演別セットリスト全幅セクション（公演種別＝●丸ドット ／ 初披露曲＝★星マーク、全公演とも曲順通りに左→右へ配置）
  function drawLiveSetlistFullSection(ctx, rect, sessions, pal, isDark) {
    const { x, y, w, h } = rect;
    const n = sessions.length;
    const hasAnyDebut = sessions.some(ss => (ss.orderedSongs || []).some(sg => sg && sg.isDebutHere));
    const hasSolo = sessions.some(ss => ss.bucket === 'LIVE(solo)');
    const hasComp = sessions.some(ss => ss.bucket === 'LIVE(Comp)');
    const hasGuest = sessions.some(ss => ss.bucket === 'LIVE(Guest)');

    const liveHeaderLegend = [
      ...(hasSolo ? [{ color: resolveTabSyncedSetlistBucketColor('LIVE(solo)', isDark), label: 'solo' }] : []),
      ...(hasComp ? [{ color: resolveTabSyncedSetlistBucketColor('LIVE(Comp)', isDark), label: 'Comp' }] : []),
      ...(hasGuest ? [{ color: resolveTabSyncedSetlistBucketColor('LIVE(Guest)', isDark), label: 'Guest' }] : []),
      ...(hasAnyDebut ? [{
        marker: 'star',
        dividerBefore: true,
        color: '#d97706',
        label: '初披露曲',
        textColor: isDark ? '#fcd34d' : '#b45309',
        boldText: true
      }] : [])
    ];

    const headH = drawSectionHeader(
      ctx, x, y, w,
      '公演別セットリスト',
      `全${n}公演`,
      '',
      pal, isDark,
      liveHeaderLegend
    );
    const bodyY = y + headH + 2.5;
    const bodyH = Math.max(24, h - headH - 3.0);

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

    const cols = n <= 1 ? 1 : (n <= 6 ? 2 : (n <= 15 ? 3 : 4));
    const maxRowsCap = Math.max(1, Math.floor(bodyH / 24));
    const visible = sessions.slice(0, cols * maxRowsCap);
    const rows = Math.max(1, Math.ceil(visible.length / cols));
    const colGap = cols >= 4 ? 11.0 : 15.0;
    const colW = (w - colGap * (cols - 1)) / cols;

    // ライブタイトル行のみを種別カラーの網掛け＋微細斜線ハッチング＋左アクセントバーで明確に際立たせる（曲リスト側は箱なしを維持）
    const drawCleanConcertHeader = (cx, cy, hdrH, titlePt, ss, idx) => {
      const bCol = resolveTabSyncedSetlistBucketColor(ss.bucket, isDark);
      const dStr = ss.dateOnly.slice(5);
      const overflowNote = (idx === visible.length - 1 && n > visible.length) ? ` (+他${n - visible.length}公演)` : '';
      const cntTxt = `${ss.songCount}曲${overflowNote}`;
      const midY = cy + hdrH / 2 + 0.1;

      ctx.save();
      roundRectPath(ctx, cx, cy, colW, hdrH, 2.4);
      ctx.clip();

      // 1) ベース網掛け（白背景・ダーク背景からくっきり浮き立つ種別ソフトティント）
      ctx.fillStyle = isDark ? '#1b192e' : '#f1eff6';
      ctx.fillRect(cx, cy, colW, hdrH);
      ctx.fillStyle = hexToRgbaSafe(bCol, isDark ? 0.20 : 0.12);
      ctx.fillRect(cx, cy, colW, hdrH);

      // 2) 微細斜線ハッチング（文字の可読性を損なわない上品な45度ハッチング）
      ctx.strokeStyle = hexToRgbaSafe(bCol, isDark ? 0.12 : 0.075);
      ctx.lineWidth = 0.55;
      const hatchStep = 5.2;
      ctx.beginPath();
      for (let hx = cx - hdrH; hx < cx + colW + hdrH; hx += hatchStep) {
        ctx.moveTo(hx, cy + hdrH);
        ctx.lineTo(hx + hdrH, cy);
      }
      ctx.stroke();

      // 3) 左端の種別ソリッドアクセントバー（solo / Comp / Guest を一目で識別）
      ctx.fillStyle = bCol;
      ctx.fillRect(cx, cy, 3.0, hdrH);
      ctx.restore();

      // 4) 見出し帯の外枠ボーダー
      ctx.save();
      roundRectPath(ctx, cx, cy, colW, hdrH, 2.4);
      ctx.strokeStyle = hexToRgbaSafe(bCol, isDark ? 0.45 : 0.30);
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.restore();

      let lx = cx + 7.2;
      ctx.font = '700 6.9px "Inter", monospace';
      ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(dStr, lx, midY + 0.1);
      lx += ctx.measureText(dStr).width + 5.0;

      ctx.font = '700 6.8px "Inter", "Noto Sans JP", sans-serif';
      const cw = ctx.measureText(cntTxt).width;
      ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
      ctx.textAlign = 'right';
      ctx.fillText(cntTxt, cx + colW - 5.2, midY + 0.1);
      ctx.textAlign = 'left';

      ctx.font = `700 ${titlePt}px "Inter", "Noto Sans JP", sans-serif`;
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.fillText(truncText(ctx, ss.title, Math.max(20, cx + colW - 5.2 - cw - 5.5 - lx)), lx, midY);
    };

    const hdrH = rows >= 5 ? 14.6 : (rows === 4 ? 15.4 : (rows <= 2 ? 17.2 : 16.2));
    const titlePt = rows >= 5 ? 8.4 : (rows === 4 ? 8.7 : (rows <= 2 ? 9.5 : 9.1));
    const baseRowGap = rows >= 5 ? 5.6 : (rows === 4 ? 6.8 : 8.8);
    const songIndentX = 4.5;
    const songAreaW = colW - songIndentX - 1.5;

    const candFonts = n <= 4 ? [8.0, 7.6, 7.2, 6.8] : (n <= 6 ? [7.4, 7.1, 6.8, 6.5] : [6.8, 6.6, 6.4, 6.1, 5.8, 5.5]);
    let chosenFp = candFonts[candFonts.length - 1];
    let chosenLineH = chosenFp + 2.8;
    let chosenLayouts = [];
    let chosenRowHeights = [];

    for (let fi = 0; fi < candFonts.length; fi++) {
      const fp = candFonts[fi];
      const lineH = fp + (fp >= 7.4 ? 4.2 : (fp >= 6.8 ? 3.2 : 2.8));
      const layouts = visible.map(ss => layoutBoxFreeConcertSongs(ctx, ss.orderedSongs || [], songAreaW, fp));
      const rowHeights = [];
      for (let r = 0; r < rows; r++) {
        let maxLines = 1;
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (idx < layouts.length) {
            maxLines = Math.max(maxLines, layouts[idx].length);
          }
        }
        rowHeights.push(hdrH + 3.2 + maxLines * lineH + 1.5);
      }
      const totalH = rowHeights.reduce((a, b) => a + b, 0) + Math.max(0, rows - 1) * baseRowGap;
      chosenFp = fp;
      chosenLineH = lineH;
      chosenLayouts = layouts;
      chosenRowHeights = rowHeights;
      if (totalH <= bodyH) break;
    }

    const sumRowH = chosenRowHeights.reduce((a, b) => a + b, 0);
    let effRowGap = baseRowGap;
    if (sumRowH + Math.max(0, rows - 1) * baseRowGap < bodyH && rows > 1) {
      const spare = bodyH - (sumRowH + (rows - 1) * baseRowGap);
      effRowGap = Math.min(baseRowGap + 5.5, baseRowGap + spare / rows);
    } else if (sumRowH + Math.max(0, rows - 1) * baseRowGap > bodyH) {
      const availForRows = Math.max(rows * (hdrH + 10), bodyH - Math.max(0, rows - 1) * 3.0);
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

    const itemGapX = chosenFp >= 7.2 ? 11.5 : (chosenFp >= 6.8 ? 10.2 : 8.8);

    visible.forEach((ss, idx) => {
      const cIdx = idx % cols;
      const rIdx = Math.floor(idx / cols);
      const cx = x + cIdx * (colW + colGap);
      const cy = rowTopYs[rIdx];
      const cellH = chosenRowHeights[rIdx];

      drawCleanConcertHeader(cx, cy, hdrH, titlePt, ss, idx);

      const lines = chosenLayouts[idx] || [];
      const songTopY = cy + hdrH + 3.2;
      const availSongH = Math.max(chosenLineH, cellH - hdrH - 3.4);
      const maxAllowedLines = Math.max(1, Math.floor((availSongH + 1.2) / chosenLineH));

      lines.slice(0, maxAllowedLines).forEach((lineEntries, li) => {
        const midY = songTopY + li * chosenLineH + chosenLineH / 2;
        let curX = cx + songIndentX;
        lineEntries.forEach(entry => {
          drawBoxFreeSongEntry(ctx, curX, midY, entry, chosenFp, isDark);
          curX += entry.itemW + itemGapX;
        });
      });
    });

    ctx.restore();
  }

  function renderSingingStreamAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW } = frame;
    const sl = ds.singingStream;
    const maxSongSess = sl.sessions.reduce((best, cur) => (!best || cur.songCount > best.songCount ? cur : best), null);
    const avgPerSess = sl.sessionCount > 0 ? (sl.rowsCount / sl.sessionCount).toFixed(1) : '0.0';
    const debutPct = sl.uniqueCount > 0 ? Math.round((sl.debutCount / sl.uniqueCount) * 100) : 0;
    const sumArr = arr => (arr || []).reduce((a, b) => a + b, 0);
    const utaSongCnt = sumArr(sl.monthlySongsByBucket['歌枠']);
    const karaSongCnt = sumArr(sl.monthlySongsByBucket['カラオケ']);

    const kpis = [
      {
        label: '実施回数',
        color: KPI_LABEL_COLORS.amber,
        parts: [{ num: String(sl.sessionCount), unit: '回' }],
        sub1: sl.sessionCount > 0 ? `約${(ds.calDays / sl.sessionCount).toFixed(1)}日に1回` : ''
      },
      {
        label: '総歌唱曲数',
        color: KPI_LABEL_COLORS.purple,
        parts: [{ num: String(sl.rowsCount), unit: '曲' }],
        sub1: `月平均 ${(sl.rowsCount / (ds.monthsDiv || ds.endMonth)).toFixed(1)}曲（歌枠 ${utaSongCnt} / カラオケ ${karaSongCnt}）`
      },
      {
        label: 'ユニーク曲数',
        color: KPI_LABEL_COLORS.indigo,
        parts: [{ num: String(sl.uniqueCount), unit: '曲' }],
        sub1: `平均リピート ${sl.uniqueCount ? (sl.rowsCount / sl.uniqueCount).toFixed(2) : '0'}回`
      },
      {
        label: '初披露曲数',
        color: KPI_LABEL_COLORS.rose,
        parts: [{ num: String(sl.debutCount), unit: '曲' }],
        sub1: `レパートリーの ${debutPct}%`
      },
      {
        label: '1枠平均曲数',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: avgPerSess, unit: '曲' }],
        sub1: maxSongSess ? `1枠最多 ${maxSongSess.songCount}曲 (${maxSongSess.dateOnly.slice(5)})` : ''
      }
    ];
    const { bodyTop, bodyH } = applyAdaptiveKpiFrame(ctx, frame, kpis, pal, isDark);

    const colGap = 16;
    const colUtawaku = resolveTabSyncedSetlistBucketColor('歌枠', isDark);
    const colKaraoke = resolveTabSyncedSetlistBucketColor('カラオケ', isDark);
    const sessSeries = [
      { label: '歌枠',     color: colUtawaku, values: sl.monthlySessByBucket['歌枠'] },
      { label: 'カラオケ', color: colKaraoke, values: sl.monthlySessByBucket['カラオケ'] }
    ];

    const topH = Math.round(bodyH * 0.33);
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;
    const tWLeft = Math.round(contentW * 0.35);
    const tWRight = contentW - tWLeft - colGap;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tWLeft, h: topH }, {
      title: '月別回数',
      series: sessSeries,
      legendOrder: sessSeries,
      endMonth: ds.endMonth,
      monthsDiv: ds.monthsDiv,
      showAvg,
      unit: '回'
    }, pal, isDark);

    drawCompactPlainRankingGrid(
      ctx,
      { x: padX + tWLeft + colGap, y: bodyTop, w: tWRight, h: topH },
      '最多歌唱曲ランキング',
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
      dotColor: ss.bucket === 'カラオケ' ? colKaraoke : colUtawaku,
      title: ss.title,
      sub: '',
      rightText: `${ss.songCount}曲`
    }));
    const singingDotLegend = [
      { color: colUtawaku, label: '歌枠' },
      { color: colKaraoke, label: 'カラオケ' }
    ];
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, '日付一覧', `全${sl.sessionCount}枠`, sessItems, {
      cols: sessCols,
      dotLegend: singingDotLegend,
      twoLine: false,
      maxRowH: 21,
      minRowH: sessCols >= 5 ? 11.8 : 13.4,
      accentHex: isDark ? ORIG_BAR_COLORS.utawakuDk : ORIG_BAR_COLORS.utawaku,
      emptyText: 'この年の歌枠・カラオケ記録はありません'
    }, pal, isDark);
  }

  function renderSingingLiveAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW } = frame;
    const sl = ds.singingLive;
    const maxLiveSess = sl.sessions.reduce((best, cur) => (!best || cur.songCount > best.songCount ? cur : best), null);
    const avgPerSess = sl.sessionCount > 0 ? (sl.rowsCount / sl.sessionCount).toFixed(1) : '0.0';
    const sumArr = arr => (arr || []).reduce((a, b) => a + b, 0);

    const soloSongCnt = sumArr(sl.monthlySongsByBucket['LIVE(solo)']);
    const compSongCnt = sumArr(sl.monthlySongsByBucket['LIVE(Comp)']);
    const guestSongCnt = sumArr(sl.monthlySongsByBucket['LIVE(Guest)']);

    const kpis = [
      {
        label: '公演数',
        color: KPI_LABEL_COLORS.violet,
        parts: [{ num: String(sl.sessionCount), unit: '公演' }]
      },
      {
        label: '総披露曲数',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(sl.rowsCount), unit: '曲' }],
        sub1: `solo ${soloSongCnt}曲 / Comp・Guest ${compSongCnt + guestSongCnt}曲`
      },
      {
        label: 'ユニーク曲数',
        color: KPI_LABEL_COLORS.indigo,
        parts: [{ num: String(sl.uniqueCount), unit: '曲' }],
        sub1: `平均披露 ${sl.uniqueCount ? (sl.rowsCount / sl.uniqueCount).toFixed(2) : '0'}回`
      },
      {
        label: '初披露曲数',
        color: KPI_LABEL_COLORS.amber,
        parts: [{ num: String(sl.debutCount), unit: '曲' }],
        sub1: `レパートリーの ${sl.uniqueCount ? Math.round((sl.debutCount / sl.uniqueCount) * 100) : 0}%`
      },
      {
        label: '1公演平均曲数',
        color: KPI_LABEL_COLORS.teal,
        parts: [{ num: avgPerSess, unit: '曲' }],
        sub1: maxLiveSess ? `1公演最多 ${maxLiveSess.songCount}曲 (${maxLiveSess.dateOnly.slice(5)})` : ''
      }
    ];
    const { bodyTop, bodyH } = applyAdaptiveKpiFrame(ctx, frame, kpis, pal, isDark);

    const colGap = 16;
    const sessSeries = [
      { label: 'solo',  color: resolveTabSyncedSetlistBucketColor('LIVE(solo)', isDark),  values: sl.monthlySessByBucket['LIVE(solo)'] },
      { label: 'Comp',  color: resolveTabSyncedSetlistBucketColor('LIVE(Comp)', isDark),  values: sl.monthlySessByBucket['LIVE(Comp)'] },
      { label: 'Guest', color: resolveTabSyncedSetlistBucketColor('LIVE(Guest)', isDark), values: sl.monthlySessByBucket['LIVE(Guest)'] }
    ];

    const topH = Math.round(bodyH * 0.295);
    const midDivY = bodyTop + topH + 4.8;
    const botY = midDivY + 5.8;
    const botH = bodyTop + bodyH - botY;
    const tWLeft = Math.round(contentW * 0.35);
    const tWRight = contentW - tWLeft - colGap;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tWLeft, h: topH }, {
      title: '月別公演数',
      series: sessSeries,
      legendOrder: sessSeries,
      endMonth: ds.endMonth,
      monthsDiv: ds.monthsDiv,
      showAvg: false,
      unit: '公演'
    }, pal, isDark);

    drawCompactPlainRankingGrid(
      ctx,
      { x: padX + tWLeft + colGap, y: bodyTop, w: tWRight, h: topH },
      '最多披露曲ランキング',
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
    const { padX, contentW } = frame;
    const ev = ds.event;

    const liveCnt = ev.items.filter(e => /live|ライブ|ワンマン|ツアー|対バン|フェス/i.test(e.type)).length;
    const relEvCnt = ev.items.filter(e => /リリイベ|リリース/i.test(e.type)).length;
    const otherEvCnt = Math.max(0, ev.count - liveCnt - relEvCnt);

    const kpis = [
      {
        label: '出演総数',
        color: KPI_LABEL_COLORS.rose,
        parts: [{ num: String(ev.count), unit: '回' }]
      },
      {
        label: 'LIVE公演',
        color: KPI_LABEL_COLORS.rose,
        parts: [{ num: String(liveCnt), unit: '公演' }]
      },
      {
        label: 'リリースイベント',
        color: KPI_LABEL_COLORS.amber,
        parts: [{ num: String(relEvCnt), unit: '回' }]
      },
      {
        label: '特典会・他',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(otherEvCnt), unit: '回' }]
      },
      {
        label: '共演活動者',
        color: KPI_LABEL_COLORS.teal,
        parts: [{ num: String(ev.collabRanked.length), unit: '名' }]
      }
    ];
    const { bodyTop, bodyH } = applyAdaptiveKpiFrame(ctx, frame, kpis, pal, isDark);

    const colGap = 16;
    const evDonut = ev.typeRanked.map(t => ({
      label: t.name,
      value: t.count,
      color: resolveEventColor(t.name, isDark)
    }));
    const evBarSeries = ev.typeRanked.map(t => ({
      label: t.name,
      color: resolveEventColor(t.name, isDark),
      values: ev.monthlyByType[t.name] || Array(12).fill(0)
    }));

    const topH = Math.round(bodyH * 0.355);
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;
    const tW1 = Math.round(contentW * 0.41);
    const tW2 = Math.round(contentW * 0.28);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別推移',
      series: evBarSeries,
      legendOrder: evBarSeries,
      endMonth: ds.endMonth,
      monthsDiv: ds.monthsDiv,
      showAvg: false,
      unit: '回'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '種別内訳', `全${ev.count}回`, evDonut, '全公演', `${ev.count}回`, pal, isDark);

    drawRankedBarList(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, '共演活動者 TOP', `${ev.collabRanked.length}名`, ev.collabRanked.slice(0, 5).map(c => ({
      label: c.name, value: c.count, valueText: `${c.count}回`, color: isDark ? ORIG_BAR_COLORS.origCoralDk : ORIG_BAR_COLORS.origCoral
    })), { accentHex: isDark ? ORIG_BAR_COLORS.origCoralDk : ORIG_BAR_COLORS.origCoral, compact: true, emptyText: '単独公演・特典会のみ' }, pal, isDark);

    drawGridDividerLine(ctx, padX + tW1 + colGap / 2, bodyTop, padX + tW1 + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX + tW1 + tW2 + colGap * 1.5, bodyTop, padX + tW1 + tW2 + colGap * 1.5, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    const cols = ev.count > 12 ? 3 : 2;
    const evListItems = ev.items.map(e => {
      const rawN = String(e.note || '').trim();
      const normN = rawN.normalize('NFKC').toLowerCase();
      const nonDupN = (rawN && normN !== String(e.type || '').normalize('NFKC').trim().toLowerCase() && normN !== String(e.title || '').normalize('NFKC').trim().toLowerCase()) ? rawN : '';
      return {
      date: e.dateDisp,
      badge: e.type,
      color: resolveEventColor(e.type, isDark),
      title: e.title,
      sub: [
        e.partners.length ? `共演:${e.partners.join(', ')}` : '',
        nonDupN
      ].filter(Boolean).join(' · '),
      rightText: '',
      thumbSrc: e.thumbSrc,
      thumbPos: e.thumbPos
      };
    });
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, 'イベント一覧', `全${ev.count}件`, evListItems, { cols, withThumb: true, accentHex: isDark ? ORIG_BAR_COLORS.origCoralDk : ORIG_BAR_COLORS.origCoral }, pal, isDark);
  }

  function renderFullVideoAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW } = frame;
    const fv = ds.full;

    const soloCnt = fv.items.filter(v => /^solo$/i.test(v.type)).length;
    const colCnt = fv.items.filter(v => /^collab$/i.test(v.type)).length;
    const typeList = Array.isArray(fv.typeList) && fv.typeList.length
      ? fv.typeList
      : [{ label: 'Solo', count: soloCnt }, { label: 'Collab', count: colCnt }];
    const nonSoloCollabTypes = typeList.filter(t => !/^(?:solo|collab)$/i.test(t.label) && t.count > 0);
    const nonSoloCollabSum = nonSoloCollabTypes.reduce((acc, t) => acc + t.count, 0);
    const fifthKpiLabel = nonSoloCollabTypes.length > 0
      ? nonSoloCollabTypes.map(t => t.label).join('・')
      : 'Original';
    const hasLiveActMajor = nonSoloCollabTypes.some(t => /live\s*action|実写/i.test(t.label) && t.count >= (nonSoloCollabSum / 2));
    const paceDays = fv.count > 0 ? (ds.calDays / fv.count).toFixed(1) : '-';

    const kpis = [
      {
        label: '投稿本数',
        color: KPI_LABEL_COLORS.purple,
        parts: [{ num: String(fv.count), unit: '本' }]
      },
      {
        label: '投稿ペース',
        color: KPI_LABEL_COLORS.indigo,
        parts: fv.count > 0 ? [{ num: paceDays, unit: '日に1本' }] : [{ num: '-', unit: '' }]
      },
      {
        label: 'Solo',
        color: KPI_LABEL_COLORS.violet,
        parts: [{ num: String(soloCnt), unit: '本' }]
      },
      {
        label: 'Collab',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(colCnt), unit: '本' }]
      },
      {
        label: fifthKpiLabel,
        color: hasLiveActMajor ? KPI_LABEL_COLORS.teal : KPI_LABEL_COLORS.rose,
        parts: [{ num: String(nonSoloCollabSum), unit: '本' }]
      }
    ];
    const { bodyTop, bodyH } = applyAdaptiveKpiFrame(ctx, frame, kpis, pal, isDark);

    const colGap = 16;
    // 「その他」「他」にまとめず、Live action / Vocaloid 等すべて元の種別表記と動画タブの色分けをそのまま反映
    const fvDonut = typeList.map(t => ({
      label: t.label,
      value: t.count,
      color: resolveTabSyncedFullTypeColor(t.label, isDark)
    }));
    const fvBarSeries = typeList.map(t => ({
      label: t.label,
      color: resolveTabSyncedFullTypeColor(t.label, isDark),
      values: fv.monthlyByType[t.label] || Array(12).fill(0)
    }));

    const showFullThumbs = fv.count > 0 && fv.count <= FULL_THUMB_MAX_ITEMS;
    const topH = Math.round(bodyH * (showFullThumbs ? 0.298 : 0.345));
    const midDivY = bodyTop + topH + 4.8;
    const botY = midDivY + 5.8;
    const botH = bodyTop + bodyH - botY;
    const tW1 = Math.round(contentW * 0.41);
    const tW2 = Math.round(contentW * 0.26);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別投稿数',
      series: fvBarSeries,
      legendOrder: fvBarSeries,
      endMonth: ds.endMonth,
      monthsDiv: ds.monthsDiv,
      showAvg: false,
      unit: '本'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '種別内訳', `全${fv.count}本`, fvDonut, '全投稿', `${fv.count}本`, pal, isDark);

    const collabTopRows = fv.collabRanked.slice(0, 7).map(c => ({
      label: c.name,
      value: c.count,
      valueText: `${c.count}本`,
      color: isDark ? ORIG_BAR_COLORS.collabBlueDk : ORIG_BAR_COLORS.collabBlue
    }));
    drawRankedBarList(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, '共演ボーカル TOP', `${fv.collabRanked.length}名`, collabTopRows, {
      accentHex: isDark ? ORIG_BAR_COLORS.collabBlueDk : ORIG_BAR_COLORS.collabBlue,
      compact: true,
      emptyText: 'コラボ歌唱動画はありません'
    }, pal, isDark);

    drawGridDividerLine(ctx, padX + tW1 + colGap / 2, bodyTop, padX + tW1 + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX + tW1 + tW2 + colGap * 1.5, bodyTop, padX + tW1 + tW2 + colGap * 1.5, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    // 55本以下の年は5列ベースの大型サムネイル付き（1〜10本=2列 / 11〜18本=3列 / 19〜25本=4列 / 26〜55本=5列）で一覧表示
    const cols = showFullThumbs
      ? (fv.count <= 10 ? 2 : (fv.count <= 18 ? 3 : (fv.count <= 25 ? 4 : 5)))
      : (fv.count > 64 ? 5 : 4);
    const fullItems = fv.items.map(v => ({
      date: v.dateDisp,
      dotColor: resolveTabSyncedFullTypeColor(v.type, isDark),
      title: v.title,
      sub: showFullThumbs && v.partners.length ? `コラボ: ${v.partners.join(', ')}` : '',
      rightText: !showFullThumbs && v.partners.length ? `コラボ: ${v.partners.join(', ')}` : '',
      thumbSrc: v.thumbSrc,
      thumbPos: v.thumbPos,
      fallbackLabel: v.type || 'Full'
    }));
    const fullDotLegend = typeList
      .filter(t => t.count > 0)
      .map(t => ({
        color: resolveTabSyncedFullTypeColor(t.label, isDark),
        label: t.label
      }));
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, '投稿一覧', `全${fv.count}本`, fullItems, {
      cols,
      withThumb: showFullThumbs,
      largeThumb: showFullThumbs,
      maxThumbH: 39.5,
      minRowH: showFullThumbs ? (fv.count > 45 ? 23.0 : 25.0) : 13.5,
      dotLegend: fullDotLegend,
      neverTruncateRight: true,
      accentHex: isDark ? ORIG_BAR_COLORS.utawakuDk : ORIG_BAR_COLORS.utawaku
    }, pal, isDark);
  }

  function renderShortVideoAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW } = frame;
    const sv = ds.short;
    const paceDays = sv.count > 0 ? (ds.calDays / sv.count).toFixed(1) : '-';

    const kpis = [
      {
        label: '投稿本数',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(sv.count), unit: '本' }]
      },
      {
        label: '投稿ペース',
        color: KPI_LABEL_COLORS.indigo,
        parts: sv.count > 0 ? [{ num: paceDays, unit: '日に1本' }] : [{ num: '-', unit: '' }]
      },
      {
        label: 'Shortのみ',
        color: KPI_LABEL_COLORS.purple,
        parts: [{ num: String(sv.onlyCount), unit: '本' }]
      },
      {
        label: 'Full関連',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(sv.fullRelCount), unit: '本' }]
      },
      {
        label: '原曲アーティスト',
        color: KPI_LABEL_COLORS.rose,
        parts: [{ num: String(sv.composerRanked.length), unit: '組' }]
      }
    ];
    const { bodyTop, bodyH } = applyAdaptiveKpiFrame(ctx, frame, kpis, pal, isDark);

    const colGap = 16;
    const colShortOnly = isDark ? ORIG_BAR_COLORS.shortOnlyDk : ORIG_BAR_COLORS.shortOnly;
    const colFullRel = isDark ? ORIG_BAR_COLORS.shortFullRelDk : ORIG_BAR_COLORS.shortFullRel;
    const colXExcl = isDark ? ORIG_BAR_COLORS.shortXOnlyDk : ORIG_BAR_COLORS.shortXOnly;

    const svDonut = [
      { label: 'Shortのみ', value: sv.onlyCount,    color: colShortOnly },
      { label: 'Full関連',  value: sv.fullRelCount, color: colFullRel }
    ];
    const svBarSeries = [
      { label: 'Shortのみ', color: colShortOnly, values: sv.monthlyByCat['Shortのみ'] },
      { label: 'Full関連',  color: colFullRel,   values: sv.monthlyByCat['Full関連'] }
    ];

    const allShortRowsProbe = (Array.isArray(sv.allListItems) && sv.allListItems.length) ? sv.allListItems : sv.items;
    const willShowShortThumbs = allShortRowsProbe.length > 0 && allShortRowsProbe.length <= SHORT_THUMB_MAX_ITEMS;
    const topH = Math.round(bodyH * (willShowShortThumbs ? 0.305 : 0.34));
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;
    const tW1 = Math.round(contentW * 0.41);
    const tW2 = Math.round(contentW * 0.26);
    const tW3 = contentW - tW1 - tW2 - colGap * 2;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: tW1, h: topH }, {
      title: '月別投稿数',
      series: svBarSeries,
      legendOrder: svBarSeries,
      endMonth: ds.endMonth,
      monthsDiv: ds.monthsDiv,
      showAvg: false,
      unit: '本'
    }, pal, isDark);

    drawDonutBreakdown(ctx, { x: padX + tW1 + colGap, y: bodyTop, w: tW2, h: topH }, '分類内訳', `全${sv.count}本`, svDonut, '全投稿', `${sv.count}本`, pal, isDark);

    drawRankedBarList(ctx, { x: padX + tW1 + tW2 + colGap * 2, y: bodyTop, w: tW3, h: topH }, 'Music TOP', `${sv.composerRanked.length}組`, sv.composerRanked.slice(0, 5).map(c => ({
      label: c.name, value: c.count, valueText: `${c.count}本`, color: colFullRel
    })), { accentHex: colFullRel, compact: true }, pal, isDark);

    drawGridDividerLine(ctx, padX + tW1 + colGap / 2, bodyTop, padX + tW1 + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX + tW1 + tW2 + colGap * 1.5, bodyTop, padX + tW1 + tW2 + colGap * 1.5, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    // 下段一覧には集計から除外しているXのみ投稿のタイトルも日付順で併載（件数が少ない年は自動でサムネイル付き表示）
    const allShortRows = (Array.isArray(sv.allListItems) && sv.allListItems.length) ? sv.allListItems : sv.items;
    const totalListCnt = allShortRows.length;
    const exclCnt = Number(sv.excludedXCount) || 0;
    const showShortThumbs = totalListCnt > 0 && totalListCnt <= SHORT_THUMB_MAX_ITEMS;
    const cols = showShortThumbs
      ? (totalListCnt <= 10 ? 2 : (totalListCnt <= 18 ? 3 : (totalListCnt <= 25 ? 4 : 5)))
      : (totalListCnt > 92 ? 6 : (totalListCnt > 52 ? 5 : (totalListCnt > 36 ? 4 : 3)));

    const shortItems = allShortRows.map(v => ({
      date: v.dateDisp,
      dotColor: v.isExcludedX ? colXExcl : (v.isFullRel ? colFullRel : colShortOnly),
      title: v.title,
      mutedTitle: !!v.isExcludedX,
      sub: showShortThumbs && cols >= 5 ? (v.isExcludedX ? 'Xのみ' : v.composer) : '',
      rightText: cols >= 5 ? '' : (v.isExcludedX ? 'Xのみ' : v.composer),
      thumbSrc: v.thumbSrc,
      thumbPos: v.thumbPos,
      fallbackLabel: v.isExcludedX ? 'X' : 'Short'
    }));
    const shortDotLegend = [
      { color: colShortOnly, label: 'Shortのみ' },
      { color: colFullRel, label: 'Full関連' },
      ...(exclCnt > 0 ? [{ color: colXExcl, label: `Xのみ・集計外 (${exclCnt})`, dividerBefore: true }] : [])
    ];
    const shortListPill = exclCnt > 0
      ? `集計${sv.count}本＋集計外${exclCnt}本`
      : `全${sv.count}本`;

    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: contentW, h: botH }, '投稿一覧', shortListPill, shortItems, {
      cols,
      withThumb: showShortThumbs,
      largeThumb: showShortThumbs,
      maxThumbH: 39.5,
      minRowH: showShortThumbs ? (totalListCnt > 40 ? 23.5 : 25.5) : (totalListCnt > 84 ? 11.0 : (cols >= 5 ? 11.8 : 13.8)),
      dotLegend: shortDotLegend,
      accentHex: colShortOnly,
      emptyText: 'この年のShort動画投稿はありません'
    }, pal, isDark);
  }

  function renderOtherAnnualSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW } = frame;
    const ot = ds.other;

    const kpis = [
      {
        label: 'Release',
        color: isDark ? ORIG_BAR_COLORS.releaseDk : ORIG_BAR_COLORS.release,
        parts: [{ num: String(ot.releaseCount), unit: '作' }],
        sub1: ot.relTypeRanked.map(r => `${r.name} ${r.count}`).join(' / ')
      },
      {
        label: '収録曲数',
        color: KPI_LABEL_COLORS.teal,
        parts: [{ num: String(ot.relTotalSungTracks), unit: '曲' }],
        sub1: ot.relTotalSungTracks > 0 ? `デジタル ${ot.relDigitalTracks}曲 / CD限定 ${ot.relCdOnlyTracks}曲` : ''
      },
      {
        label: 'Youtube',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(ot.youtubeCount), unit: '本' }],
        sub1: ot.ytChRanked.slice(0, 3).map(c => `${c.name} ${c.count}`).join(' / ')
      },
      {
        label: '記念・備考',
        color: KPI_LABEL_COLORS.amber,
        parts: [{ num: String(ot.recordCount), unit: '件' }]
      }
    ];
    const { bodyTop, bodyH } = applyAdaptiveKpiFrame(ctx, frame, kpis, pal, isDark);

    const colGap = 16;
    // 棒グラフからは備考を除外し、Release と Youtube の月別推移のみを描画（円グラフも廃止）
    const otBarSeries = [
      { label: 'Release', color: isDark ? ORIG_BAR_COLORS.releaseDk : ORIG_BAR_COLORS.release,       values: ot.relMonthly },
      { label: 'Youtube', color: isDark ? ORIG_BAR_COLORS.collabBlueDk : ORIG_BAR_COLORS.collabBlue, values: ot.ytMonthly }
    ];

    const topH = Math.round(bodyH * 0.34);
    const midDivY = bodyTop + topH + 5.0;
    const botY = midDivY + 6.5;
    const botH = bodyTop + bodyH - botY;

    const leftW = Math.round(contentW * 0.46);
    const rightW = contentW - leftW - colGap;

    drawMonthlyBarChart(ctx, { x: padX, y: bodyTop, w: leftW, h: topH }, {
      title: '月別 Release・Youtube',
      series: otBarSeries,
      legendOrder: otBarSeries,
      endMonth: ds.endMonth,
      monthsDiv: ds.monthsDiv,
      showAvg: false,
      unit: '件'
    }, pal, isDark);

    const recTopItems = ot.records.map(r => ({
      date: r.dateDisp,
      dotColor: isDark ? ORIG_BAR_COLORS.karaokeDk : ORIG_BAR_COLORS.karaoke,
      title: r.title,
      rightText: r.note
    }));
    drawMultiColumnItemGrid(ctx, { x: padX + leftW + colGap, y: bodyTop, w: rightW, h: topH }, '記念・備考', `全${ot.recordCount}件`, recTopItems, {
      cols: ot.recordCount >= 6 ? 2 : 1,
      maxRowH: 24,
      accentHex: isDark ? ORIG_BAR_COLORS.karaokeDk : ORIG_BAR_COLORS.karaoke,
      emptyText: 'この年のRecord・備考はありません'
    }, pal, isDark);

    drawGridDividerLine(ctx, padX + leftW + colGap / 2, bodyTop, padX + leftW + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midDivY, padX + contentW, midDivY, pal);

    const relItems = ot.releases.map(r => ({
      date: r.dateDisp,
      badge: r.type,
      color: resolveTabSyncedReleaseColor(r.type, isDark),
      title: r.title,
      sub: r.tracksPreview.length > 1 ? `収録: ${r.tracksPreview.join(' / ')}` : [r.composer ? `Music:${r.composer}` : '', r.illustrator ? `Illust:${r.illustrator}` : ''].filter(Boolean).join(' · '),
      rightText: r.sungTrackCount !== r.allTrackCount ? `${r.sungTrackCount}曲(全${r.allTrackCount})` : `${r.sungTrackCount}曲`,
      thumbSrc: r.thumbSrc,
      thumbPos: r.thumbPos
    }));
    drawMultiColumnItemGrid(ctx, { x: padX, y: botY, w: leftW, h: botH }, 'Release一覧', `全${ot.releaseCount}作`, relItems, {
      cols: ot.releaseCount > 6 ? 2 : 1,
      withThumb: true,
      squareThumb: true,
      accentHex: isDark ? ORIG_BAR_COLORS.releaseDk : ORIG_BAR_COLORS.release,
      emptyText: 'この年のReleaseはありません'
    }, pal, isDark);

    const ytItems = ot.youtubes.map(v => ({
      date: v.dateDisp,
      badge: v.channel,
      color: resolveTabSyncedYoutubeChColor(v.channel, isDark),
      title: v.title,
      sub: v.partners.length ? `共演:${v.partners.join(', ')}` : '',
      rightText: v.kind !== '動画' ? v.kind : '',
      thumbSrc: v.thumbSrc,
      thumbPos: v.thumbPos
    }));
    const showYtThumbs = ot.youtubeCount > 0 && ot.youtubeCount <= YOUTUBE_THUMB_MAX_ITEMS;
    drawMultiColumnItemGrid(ctx, { x: padX + leftW + colGap, y: botY, w: rightW, h: botH }, 'Youtube一覧', `全${ot.youtubeCount}本`, ytItems, {
      cols: showYtThumbs ? (ot.youtubeCount > 8 ? 2 : 1) : (ot.youtubeCount > 14 ? 2 : 1),
      withThumb: showYtThumbs,
      accentHex: isDark ? ORIG_BAR_COLORS.collabBlueDk : ORIG_BAR_COLORS.collabBlue,
      emptyText: 'この年のYoutube動画記録はありません'
    }, pal, isDark);

    drawGridDividerLine(ctx, padX + leftW + colGap / 2, botY, padX + leftW + colGap / 2, botY + botH, pal);
  }

  // デザイン2専用：1P目「総合」Bento ダッシュボードシート（6連Mini-Bento KPI ＋ 2×3 月別積み上げ棒Bentoカード）(v328)
  function renderOverviewAnnualBentoSheet(ctx, frame, ds, showAvg, pal, isDark) {
    const { padX, contentW } = frame;
    const st = ds.streaming;
    const sl = ds.singingStream;
    const ev = ds.event;
    const fv = ds.full;
    const sv = ds.short;
    const effMonthsDiv = ds.monthsDiv || ds.endMonth;
    const sumArr = arr => (arr || []).slice(0, ds.endMonth).reduce((a, b) => a + (Number(b) || 0), 0);

    const avgTotMin = Math.max(0, Math.round(st.avgSeconds / 60));
    const avgH = Math.floor(avgTotMin / 60);
    const avgM = avgTotMin % 60;
    const avgJa = avgH > 0 ? `${avgH}時間${String(avgM).padStart(2, '0')}分` : `${avgM}分`;
    const dailySec = st.totalSeconds / Math.max(1, ds.calDays);

    const utaSess = sumArr(sl.monthlySessByBucket && sl.monthlySessByBucket['歌枠']);
    const karaSess = sumArr(sl.monthlySessByBucket && sl.monthlySessByBucket['カラオケ']);
    const evBreakStr = ev.typeRanked.length
      ? ev.typeRanked.slice(0, 3).map(t => `${t.name} ${t.count}`).join(' / ')
      : '記録なし';
    const fvBreakStr = fv.typeList.length
      ? fv.typeList.slice(0, 3).map(t => `${t.label} ${t.count}`).join(' / ')
      : '記録なし';

    const kpis = [
      {
        label: '配信回数',
        color: KPI_LABEL_COLORS.purple,
        parts: [{ num: String(st.count), unit: '回' }],
        sub1: `月平均 ${(st.count / effMonthsDiv).toFixed(1)}回 / 1日平均 ${(st.count / ds.calDays).toFixed(1)}回`,
        sub2: `1回平均 ${avgJa} (${(st.avgSeconds / 3600).toFixed(1)}h)`
      },
      {
        label: '総配信時間',
        color: KPI_LABEL_COLORS.indigo,
        parts: [{ num: formatHours1(st.totalSeconds), unit: '時間' }],
        sub1: `月平均 ${(st.totalSeconds / 3600 / effMonthsDiv).toFixed(1)}h / 1日平均 ${formatHoursJaRoundedMin(dailySec)}`,
        sub2: `日換算 丸${(st.totalSeconds / 86400).toFixed(1)}日分 (${((st.totalSeconds / (ds.calDays * 86400)) * 100).toFixed(1)}%)`
      },
      {
        label: '歌枠回数',
        color: KPI_LABEL_COLORS.amber,
        parts: [{ num: String(sl.sessionCount), unit: '回' }],
        sub1: sl.sessionCount > 0
          ? `月平均 ${(sl.sessionCount / effMonthsDiv).toFixed(1)}回 / 約${(ds.calDays / sl.sessionCount).toFixed(1)}日に1回`
          : `月平均 0.0回`,
        sub2: `歌枠 ${utaSess} / カラオケ ${karaSess}`
      },
      {
        label: 'イベント',
        color: KPI_LABEL_COLORS.rose,
        parts: [{ num: String(ev.count), unit: '回' }],
        sub1: `月平均 ${(ev.count / effMonthsDiv).toFixed(1)}回`,
        sub2: evBreakStr
      },
      {
        label: 'Full動画',
        color: '#8b5cf6',
        parts: [{ num: String(fv.count), unit: '本' }],
        sub1: fv.count > 0
          ? `月平均 ${(fv.count / effMonthsDiv).toFixed(1)}本 / 約${(ds.calDays / fv.count).toFixed(1)}日に1本`
          : `月平均 0.0本`,
        sub2: fvBreakStr
      },
      {
        label: 'Short動画',
        color: KPI_LABEL_COLORS.blue,
        parts: [{ num: String(sv.count), unit: '本' }],
        sub1: sv.count > 0
          ? `月平均 ${(sv.count / effMonthsDiv).toFixed(1)}本 / 約${(ds.calDays / sv.count).toFixed(1)}日に1本`
          : `月平均 0.0本`,
        sub2: `Shortのみ ${sv.onlyCount} / Full関連 ${sv.fullRelCount}`
      }
    ];

    const { bodyTop, bodyH } = applyAdaptiveKpiFrame(ctx, frame, kpis, pal, isDark);

    const colGap = 16;
    const rowGap = 11.4;
    const topH = Math.round((bodyH - rowGap) / 2);
    const botY = bodyTop + topH + rowGap;
    const botH = bodyTop + bodyH - botY;

    const cW1 = Math.round((contentW - colGap * 2) / 3);
    const cW2 = Math.round((contentW - colGap * 2) / 3);
    const cW3 = contentW - cW1 - cW2 - colGap * 2;
    const x1 = padX;
    const x2 = padX + cW1 + colGap;
    const x3 = x2 + cW2 + colGap;

    const durBuckets = st.durationBuckets || resolveUnifiedStreamDurationBuckets();
    const durSeriesCnt = durBuckets.map(b => ({
      label: b.label,
      color: resolveCanonicalDurationBucketColor(b.minSec, isDark),
      values: (st.monthlyCntByDur && st.monthlyCntByDur[b.label]) || Array(12).fill(0)
    }));
    const timeSeriesHrs = TIME_BANDS.map(tb => ({
      label: tb.label,
      color: isDark ? tb.colorDark : tb.colorLight,
      values: (st.monthlyHrsByTime && st.monthlyHrsByTime[tb.key]) || Array(12).fill(0)
    }));
    const singSeries = ['歌枠', 'カラオケ'].map(bk => ({
      label: bk,
      color: resolveTabSyncedSetlistBucketColor(bk, isDark),
      values: (sl.monthlySessByBucket && sl.monthlySessByBucket[bk]) || Array(12).fill(0)
    }));
    const evTypes = ev.typeRanked.map(t => t.name);
    const evSeries = (evTypes.length ? evTypes : ['Live']).map(tp => ({
      label: tp,
      color: resolveEventColor(tp, isDark),
      values: (ev.monthlyByType && ev.monthlyByType[tp]) || Array(12).fill(0)
    }));
    const fvTypes = fv.typeList.length ? fv.typeList : [{ label: 'Solo', count: 0 }];
    const fvSeries = fvTypes.map(t => ({
      label: t.label,
      color: resolveTabSyncedFullTypeColor(t.label, isDark),
      values: (fv.monthlyByType && fv.monthlyByType[t.label]) || Array(12).fill(0)
    }));
    const svSeries = [
      {
        label: 'Shortのみ',
        color: isDark ? ORIG_BAR_COLORS.shortOnlyDk : ORIG_BAR_COLORS.shortOnly,
        values: (sv.monthlyByCat && sv.monthlyByCat['Shortのみ']) || Array(12).fill(0)
      },
      {
        label: 'Full関連',
        color: isDark ? ORIG_BAR_COLORS.shortFullRelDk : ORIG_BAR_COLORS.shortFullRel,
        values: (sv.monthlyByCat && sv.monthlyByCat['Full関連']) || Array(12).fill(0)
      }
    ];

    const isD4Ov = isDesignMode4();
    const d4OvAcc = isDark
      ? ['#eb96ad', '#deb292', '#bfa6ee', '#96c3ea', '#e89bb1', '#d6b09c']
      : ['#e2849e', '#dba27b', '#ae90e4', '#80b3e0', '#e088a2', '#cca089'];

    drawMonthlyBarChart(ctx, { x: x1, y: bodyTop, w: cW1, h: topH }, {
      title: '月別 配信回数',
      series: durSeriesCnt,
      legendOrder: durSeriesCnt,
      endMonth: ds.endMonth,
      monthsDiv: effMonthsDiv,
      unit: '回',
      showAvgLine: showAvg,
      accentColor: isD4Ov ? d4OvAcc[0] : KPI_LABEL_COLORS.purple
    }, pal, isDark);

    drawMonthlyBarChart(ctx, { x: x2, y: bodyTop, w: cW2, h: topH }, {
      title: '月別 配信時間 (h)',
      series: timeSeriesHrs.slice().reverse(),
      legendOrder: timeSeriesHrs,
      endMonth: ds.endMonth,
      monthsDiv: effMonthsDiv,
      isFloat: true,
      unit: 'h',
      showAvgLine: showAvg,
      accentColor: isD4Ov ? d4OvAcc[1] : KPI_LABEL_COLORS.indigo
    }, pal, isDark);

    drawMonthlyBarChart(ctx, { x: x3, y: bodyTop, w: cW3, h: topH }, {
      title: '月別 歌枠数',
      series: singSeries,
      legendOrder: singSeries,
      endMonth: ds.endMonth,
      monthsDiv: effMonthsDiv,
      unit: '回',
      showAvgLine: showAvg,
      accentColor: isD4Ov ? d4OvAcc[2] : KPI_LABEL_COLORS.amber
    }, pal, isDark);

    drawMonthlyBarChart(ctx, { x: x1, y: botY, w: cW1, h: botH }, {
      title: '月別 イベント推移',
      series: evSeries,
      legendOrder: evSeries,
      endMonth: ds.endMonth,
      monthsDiv: effMonthsDiv,
      unit: '回',
      showAvgLine: showAvg,
      accentColor: isD4Ov ? d4OvAcc[3] : KPI_LABEL_COLORS.rose
    }, pal, isDark);

    drawMonthlyBarChart(ctx, { x: x2, y: botY, w: cW2, h: botH }, {
      title: '月別 Full投稿数',
      series: fvSeries,
      legendOrder: fvSeries,
      endMonth: ds.endMonth,
      monthsDiv: effMonthsDiv,
      unit: '本',
      showAvgLine: showAvg,
      accentColor: isD4Ov ? d4OvAcc[4] : '#8b5cf6'
    }, pal, isDark);

    drawMonthlyBarChart(ctx, { x: x3, y: botY, w: cW3, h: botH }, {
      title: '月別 Short投稿数',
      series: svSeries.slice().reverse(),
      legendOrder: svSeries,
      endMonth: ds.endMonth,
      monthsDiv: effMonthsDiv,
      unit: '本',
      showAvgLine: showAvg,
      accentColor: isD4Ov ? d4OvAcc[5] : KPI_LABEL_COLORS.blue
    }, pal, isDark);

    const midRowY = bodyTop + topH + rowGap / 2;
    drawGridDividerLine(ctx, x1 + cW1 + colGap / 2, bodyTop, x1 + cW1 + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, x2 + cW2 + colGap / 2, bodyTop, x2 + cW2 + colGap / 2, bodyTop + topH, pal);
    drawGridDividerLine(ctx, padX, midRowY, padX + contentW, midRowY, pal);
    drawGridDividerLine(ctx, x1 + cW1 + colGap / 2, botY, x1 + cW1 + colGap / 2, botY + botH, pal);
    drawGridDividerLine(ctx, x2 + cW2 + colGap / 2, botY, x2 + cW2 + colGap / 2, botY + botH, pal);
  }

  function resolvePreviewPageNumberText(sheetKey) {
    if (!state.showPageNum) return '';
    if (!isSummaryTopPageActive()) return '1 / 1';
    const selectedKeys = SHEET_DEFS.map(d => d.key).filter(k => state.batchSheets.has(k));
    const idxInSel = selectedKeys.indexOf(sheetKey);
    if (idxInSel >= 0 && selectedKeys.length > 0) {
      return `${idxInSel + 1} / ${selectedKeys.length}`;
    }
    const idxAll = Math.max(0, SHEET_DEFS.findIndex(d => d.key === sheetKey));
    return `${idxAll + 1} / ${SHEET_DEFS.length}`;
  }

  function drawUnifiedFooterPageNumber(ctx, widthVal, heightVal, padXVal, pageText, wScale, isDark, pageBgCss, rawFillRectFn, rawFillTextFn) {
    const label = String(pageText || '').trim();
    if (!label) return;
    const sc = Number(wScale) > 0 ? Number(wScale) : 1;
    const fontPx = Math.round(8.4 * sc * 100) / 100;
    ctx.save();
    ctx.font = `700 ${fontPx}px "Inter", "Noto Sans JP", sans-serif`;
    const tw = ctx.measureText(label).width;
    const rightX = widthVal - padXVal;
    const baseY = heightVal - 5.2 * sc;
    if (pageBgCss) {
      ctx.fillStyle = pageBgCss;
      const rx = rightX - tw - 6 * sc;
      const ry = baseY - fontPx - 2.5 * sc;
      const rw = tw + 8 * sc;
      const rh = fontPx + 5.5 * sc;
      if (typeof rawFillRectFn === 'function') rawFillRectFn(rx, ry, rw, rh);
      else ctx.fillRect(rx, ry, rw, rh);
    }
    ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    if (typeof rawFillTextFn === 'function') rawFillTextFn(label, rightX, baseY);
    else ctx.fillText(label, rightX, baseY);
    ctx.restore();
  }

  function buildSheetCanvas(sheetKey, ds, opts) {
    const def = SHEET_DEFS.find(d => d.key === sheetKey) || SHEET_DEFS[1];
    const ratio = opts.ratio === 'a4' ? 'a4' : '16_9';
    const isDark = !!opts.isDark;
    const showAvg = opts.showAvg !== false;
    const scale = Number(opts.scale) || 2.5;
    const pageNumberText = opts.pageNumberText !== undefined
      ? String(opts.pageNumberText || '')
      : resolvePreviewPageNumberText(sheetKey);
    const pal = getPalette(isDark);

    const widthPt = ratio === 'a4' ? A4_W_PT : WIDE_W_PT;
    const heightPt = ratio === 'a4' ? A4_H_PT : WIDE_H_PT;

    // 1P目（総合）：デザイン1では元の #wrappedCanvas をキャプチャ、デザイン2では Bento エンジンで直接高精細描画
    if (sheetKey === 'overview' && !isBentoCardDesign()) {
      const origCv = domEl('wrappedCanvas');
      if (origCv && origCv.width > 10 && origCv.height > 10) {
        const outCv = opts.targetCanvas || document.createElement('canvas');
        outCv.__isAnnualSummaryCanvas = true;
        outCv.__calExpPendingHeaders = null;
        const prevAnnualFlag = window.__inAnnualSheetRender;
        window.__inAnnualSheetRender = true;
        try {
          if (ratio === '16_9' && Math.abs((origCv.width / origCv.height) - (16 / 9)) < 0.08) {
            outCv.width = origCv.width;
            outCv.height = origCv.height;
            const oCtx = outCv.getContext('2d');
            oCtx.drawImage(origCv, 0, 0);
            const ovSc = outCv.width / WIDE_W_PT;
            const ovPadX = (origCv.__wrMeta && origCv.__wrMeta.headerPadX > 8) ? origCv.__wrMeta.headerPadX : Math.round(22.8 * ovSc);
            oCtx.fillStyle = pal.pageBg;
            oCtx.fillRect(outCv.width - Math.round(140 * ovSc), outCv.height - Math.round(18 * ovSc), Math.round(140 * ovSc), Math.round(18 * ovSc));
            if (pageNumberText) {
              drawUnifiedFooterPageNumber(oCtx, outCv.width, outCv.height, ovPadX, pageNumberText, ovSc, isDark, pal.pageBg, null, null);
            }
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
          const dx = (outCv.width - dw) / 2;
          const dy = (outCv.height - dh) / 2;
          oCtx.imageSmoothingEnabled = true;
          oCtx.imageSmoothingQuality = 'high';
          oCtx.drawImage(origCv, dx, dy, dw, dh);
          oCtx.fillStyle = pal.pageBg;
          oCtx.fillRect(dx + dw * 0.82, dy + dh * 0.962, dw * 0.18, dh * 0.04);
          if (pageNumberText) {
            drawUnifiedFooterPageNumber(oCtx, outCv.width, outCv.height, Math.round(22.8 * scale), pageNumberText, scale, isDark, pal.pageBg, null, null);
          }
          return { canvas: outCv, widthPt, heightPt };
        } finally {
          window.__inAnnualSheetRender = prevAnnualFlag;
        }
      }
    }

    _activeSheetAccent = def.accent || pal.headerBrandBar || '#7c5cc4';
    const headerHPt = 31.6;
    const padX = 22.8;
    const kpiY = headerHPt + 0.6;
    const kpiH = 56.4;
    const bodyTop = kpiY + kpiH + 8.6;
    const padBot = pageNumberText ? 17.2 : 10.0;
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
    targetCanvas.__isAnnualSummaryCanvas = true;
    targetCanvas.__calExpPendingHeaders = null;
    targetCanvas.width = Math.round(widthPt * effScale);
    targetCanvas.height = Math.round(heightPt * effScale);

    const prevAnnualFlag = window.__inAnnualSheetRender;
    window.__inAnnualSheetRender = true;
    try {
      const ctx = targetCanvas.getContext('2d');
      ctx.save();
      ctx.scale(effScale, effScale);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.fillStyle = pal.pageBg;
      ctx.fillRect(0, 0, widthPt, heightPt);
      drawDesign3AuroraBackdrop(ctx, widthPt, heightPt, isDark);

      drawSimpleReportHeader(ctx, widthPt, headerHPt, padX, ds.year, ds.endMonth, def.bracketTitle, def.accent, pal, isDark);

      const frame = { widthPt, heightPt, headerHPt, padX, padBot, contentW, kpiY, kpiH, bodyTop, bodyH };
      if (sheetKey === 'overview') renderOverviewAnnualBentoSheet(ctx, frame, ds, showAvg, pal, isDark);
      else if (sheetKey === 'streaming') renderStreamingAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
      else if (sheetKey === 'singing_stream') renderSingingStreamAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
      else if (sheetKey === 'singing_live') renderSingingLiveAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
      else if (sheetKey === 'event') renderEventAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
      else if (sheetKey === 'full') renderFullVideoAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
      else if (sheetKey === 'short') renderShortVideoAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);
      else renderOtherAnnualSheet(ctx, frame, ds, showAvg, pal, isDark);

      if (pageNumberText) {
        drawUnifiedFooterPageNumber(ctx, widthPt, heightPt, padX, pageNumberText, 1, isDark, pal.pageBg, null, null);
      }

      ctx.restore();
      targetCanvas.__calExpPendingHeaders = null;
      return { canvas: targetCanvas, widthPt, heightPt };
    } finally {
      window.__inAnnualSheetRender = prevAnnualFlag;
    }
  }

  function collectDatasetThumbUrls(ds, sheetKeys) {
    const urls = new Set();
    const want = new Set(sheetKeys);
    if (want.has('streaming')) {
      ds.streaming.longest.slice(0, 10).forEach(s => { if (s.thumbSrc) urls.add(s.thumbSrc); });
      ds.streaming.shortest.slice(0, 8).forEach(s => { if (s.thumbSrc) urls.add(s.thumbSrc); });
    }
    if (want.has('event')) {
      ds.event.items.forEach(e => { if (e.thumbSrc) urls.add(e.thumbSrc); });
    }
    if (want.has('full') && ds.full.count > 0 && ds.full.count <= FULL_THUMB_MAX_ITEMS) {
      ds.full.items.forEach(v => { if (v.thumbSrc) urls.add(v.thumbSrc); });
    }
    if (want.has('short')) {
      const allShortRows = (Array.isArray(ds.short.allListItems) && ds.short.allListItems.length)
        ? ds.short.allListItems
        : ds.short.items;
      if (allShortRows.length > 0 && allShortRows.length <= SHORT_THUMB_MAX_ITEMS) {
        allShortRows.forEach(v => { if (v.thumbSrc) urls.add(v.thumbSrc); });
      }
    }
    if (want.has('other')) {
      ds.other.releases.forEach(r => { if (r.thumbSrc) urls.add(r.thumbSrc); });
      if (ds.other.youtubeCount > 0 && ds.other.youtubeCount <= YOUTUBE_THUMB_MAX_ITEMS) {
        ds.other.youtubes.forEach(v => { if (v.thumbSrc) urls.add(v.thumbSrc); });
      }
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
    return isSummaryTopPageActive() && (isBentoCardDesign() || state.activeSheet !== 'overview');
  }

  function sheetHasRecordsInDataset(sheetKey, ds) {
    if (sheetKey === 'overview') return true;
    if (sheetKey === 'streaming') return ds.streaming.count > 0;
    if (sheetKey === 'singing_stream') return ds.singingStream.rowsCount > 0;
    if (sheetKey === 'singing_live') return ds.singingLive.rowsCount > 0;
    if (sheetKey === 'event') return ds.event.count > 0;
    if (sheetKey === 'full') return ds.full.count > 0;
    if (sheetKey === 'short') return (ds.short.count + (ds.short.excludedXCount || 0)) > 0;
    if (sheetKey === 'other') return (ds.other.releaseCount + ds.other.youtubeCount + ds.other.recordCount) > 0;
    return true;
  }

  function syncAnnualToolbarUI() {
    const onSummary = isSummaryTopPageActive();
    const useCatCv = shouldUseCategoryCanvas();

    const setHid = (id, flag) => {
      const n = domEl(id);
      if (n) n.classList.toggle('hidden', !!flag);
    };

    setHid('wrSumSheetTabsWrap', !onSummary);
    setHid('wrPrintSelectBar', !onSummary || !state.batchMenuOpen);
    setHid('wrSumRatioWrap', !useCatCv);
    setHid('wrSumImgFitWrap', !useCatCv);
    setHid('wrLegacyLayoutWrap', useCatCv);
    if (onSummary) setHid('wrAvgToggleBtn', state.activeSheet !== 'overview');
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
    const avgBtn = domEl('wrAvgToggleBtn');
    if (avgBtn) {
      const avgOn = isCurrentShowAvg();
      avgBtn.className = `wr-quiet-opt-btn px-2.5 py-1 rounded-[5px] text-[11px] font-semibold cursor-pointer whitespace-nowrap${avgOn ? ' is-on' : ''}${onSummary && state.activeSheet !== 'overview' ? ' hidden' : ''}`;
    }
    const pageBtn = domEl('wrPageNumToggleBtn');
    if (pageBtn) {
      pageBtn.textContent = state.showPageNum ? 'ページ数：ON' : 'ページ数：OFF';
      pageBtn.classList.toggle('is-on', !!state.showPageNum);
    }
    const batchToggleBtn = domEl('wrBatchSelectToggleBtn');
    if (batchToggleBtn) {
      batchToggleBtn.classList.toggle('is-on', !!state.batchMenuOpen);
      batchToggleBtn.setAttribute('aria-expanded', state.batchMenuOpen ? 'true' : 'false');
    }
    const batchCntEl = domEl('wrBatchSelectCountText');
    if (batchCntEl) batchCntEl.textContent = `${batchCnt}/${SHEET_DEFS.length}`;
    const batchChevEl = domEl('wrBatchSelectChevron');
    if (batchChevEl) batchChevEl.textContent = state.batchMenuOpen ? '▴' : '▾';

    if (domEl('wrBatchZipBtnText')) domEl('wrBatchZipBtnText').textContent = `PNG(ZIP·${batchCnt})`;
    if (domEl('wrSinglePdfBtnText')) domEl('wrSinglePdfBtnText').textContent = useCatCv ? `PDF(1枚·${ratioLbl})` : 'PDF(1枚)';
    if (domEl('wrBatchPdfBtnText')) domEl('wrBatchPdfBtnText').textContent = `選択PDF (${batchCnt}p·${ratioLbl})`;
    if (domEl('wrPrintBtnText')) domEl('wrPrintBtnText').textContent = `🖨 印刷 (${batchCnt}枚)`;

    const listWrap = domEl('wrBatchTargetCheckList');
    if (listWrap && onSummary) {
      listWrap.innerHTML = SHEET_DEFS.map(def => {
        const checked = state.batchSheets.has(def.key);
        const isCur = state.activeSheet === def.key;
        return `<label class="inline-flex items-center gap-1 cursor-pointer select-none ${checked ? 'text-slate-800 dark:text-slate-100 font-bold' : 'text-slate-400 font-medium'} ${isCur ? 'underline decoration-purple-400 underline-offset-4' : ''}">
          <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleWrappedBatchSheet('${def.key}', this.checked)" class="rounded border-purple-300 text-purple-600 w-3.5 h-3.5 cursor-pointer accent-purple-600" />
          <span>${def.tabLabel}</span>
        </label>`;
      }).join('');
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
    if (sheetKey === 'overview' && !isBentoCardDesign()) {
      syncAnnualToolbarUI();
      if (typeof _origRenderFns.onWrappedEndMonthChange === 'function') {
        runWithNormalizedLinkedStreamCounts(_origRenderFns.onWrappedEndMonthChange, window, []);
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

  function refreshCurrentWrappedPreview() {
    syncAnnualToolbarUI();
    if (shouldUseCategoryCanvas()) {
      renderActiveCategorySheetIfNeeded();
    } else if (typeof _origRenderFns.onWrappedEndMonthChange === 'function') {
      runWithNormalizedLinkedStreamCounts(_origRenderFns.onWrappedEndMonthChange, window, []);
    }
  }

  window.toggleWrappedBatchSelectBar = function (forceOpen) {
    state.batchMenuOpen = typeof forceOpen === 'boolean' ? forceOpen : !state.batchMenuOpen;
    syncAnnualToolbarUI();
  };

  window.toggleWrappedPageNumber = function () {
    state.showPageNum = !state.showPageNum;
    try {
      localStorage.setItem(CAL_PAGENUM_STORAGE_KEY, state.showPageNum ? '1' : '0');
    } catch (e) {}
    const cEl = domEl('calExpOptPageNum');
    if (cEl) cEl.checked = !!state.showPageNum;
    savePrefs();
    refreshCurrentWrappedPreview();
  };

  window.toggleWrappedBatchSheet = function (sheetKey, checked) {
    if (checked) state.batchSheets.add(sheetKey);
    else state.batchSheets.delete(sheetKey);
    savePrefs();
    if (state.showPageNum) refreshCurrentWrappedPreview();
    else syncAnnualToolbarUI();
  };

  window.selectWrappedBatchSheets = function (mode) {
    if (mode === 'nonempty') {
      const { year, endMonth } = getActiveWrappedYearAndMonth();
      const ds = buildFullAnnualDataset(year, endMonth);
      const hits = SHEET_DEFS.filter(d => sheetHasRecordsInDataset(d.key, ds)).map(d => d.key);
      state.batchSheets = new Set(hits.length ? hits : ['overview']);
    } else if (mode === 'current') {
      state.batchSheets = new Set([state.activeSheet || 'overview']);
    } else if (mode === 'none') {
      state.batchSheets = new Set();
    } else {
      state.batchSheets = new Set(SHEET_DEFS.map(d => d.key));
    }
    savePrefs();
    if (state.showPageNum) refreshCurrentWrappedPreview();
    else syncAnnualToolbarUI();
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
      try { runWithNormalizedLinkedStreamCounts(_origRenderFns.onWrappedEndMonthChange, window, []); } catch (e) {}
    }
    const { year, endMonth } = getActiveWrappedYearAndMonth();
    const ds = buildFullAnnualDataset(year, endMonth);
    const missing = collectDatasetThumbUrls(ds, sheetKeys);
    if (missing.length) await Promise.all(missing.map(loadSafeAnnualImage));

    const isDark = isCurrentThemeDark();
    const showAvg = isCurrentShowAvg();
    const totalPages = sheetKeys.length;
    return sheetKeys.map((k, idx) => {
      const def = SHEET_DEFS.find(d => d.key === k) || SHEET_DEFS[0];
      const built = buildSheetCanvas(k, ds, {
        ratio: state.ratio,
        isDark,
        showAvg,
        scale: 3.0,
        pageNumberText: state.showPageNum ? `${idx + 1} / ${totalPages}` : ''
      });
      return { def, ...built, year, endMonth };
    });
  }

  window.downloadWrappedBatchZip = async function () {
    const keys = SHEET_DEFS.map(d => d.key).filter(k => state.batchSheets.has(k));
    if (!keys.length) {
      if (typeof showToast === 'function') showToast('出力する項目に1つ以上チェックを入れてください');
      return;
    }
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
    if (!keys.length) {
      if (typeof showToast === 'function') showToast('出力する項目に1つ以上チェックを入れてください');
      return;
    }
    if (typeof showToast === 'function') showToast(`📄 ${keys.length}ページの年間Report PDFを生成中...`);

    const pages = await buildHighResBatchPages(keys);
    const { year, endMonth } = getActiveWrappedYearAndMonth();
    const rangeTag = endMonth < 12 ? `_1-${endMonth}m` : '';
    const ratioTag = state.ratio === 'a4' ? 'A4' : '16x9';
    const pdfBlob = buildPdfBlobFromPages(pages);
    triggerBlobDownload(pdfBlob, `Yukimi_Report_${year}${rangeTag}_${ratioTag}.pdf`);
    if (typeof showToast === 'function') showToast(`✅ 年間Report PDF（${pages.length}ページ）を保存しました`);
  };

  // 選択した項目（総合〜その他）を1ページ1シートの高解像度レイアウトで印刷する
  window.printWrappedAnnualSheets = async function () {
    const keys = SHEET_DEFS.map(d => d.key).filter(k => state.batchSheets.has(k));
    if (!keys.length) {
      if (typeof showToast === 'function') showToast('印刷する項目（総合〜その他）に1つ以上チェックを入れてください');
      return;
    }
    if (typeof showToast === 'function') showToast(`🖨 ${keys.length}枚の印刷プレビューを準備中...`);

    const pages = await buildHighResBatchPages(keys);
    const { year, endMonth } = getActiveWrappedYearAndMonth();
    const docTitle = endMonth < 12 ? `${year}年(1-${endMonth}月) Report` : `${year}年 Report`;
    const isDark = isCurrentThemeDark();
    const bgHex = isDark ? '#11131f' : '#ffffff';
    const pageSizeCss = state.ratio === 'a4' ? 'A4 landscape' : '297mm 167.06mm';

    const imgTags = pages.map((pg, idx) => {
      const dataUrl = pg.canvas.toDataURL('image/png');
      const brk = idx < pages.length - 1 ? 'page-break-after: always; break-after: page;' : '';
      return `<div class="print-sheet" style="${brk}"><img src="${dataUrl}" alt="${pg.def.tabLabel}" /></div>`;
    }).join('');

    let printFrame = document.getElementById('wrHiddenPrintIframe');
    if (printFrame) printFrame.remove();
    printFrame = document.createElement('iframe');
    printFrame.id = 'wrHiddenPrintIframe';
    printFrame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(printFrame);

    const fDoc = printFrame.contentWindow.document;
    fDoc.open();
    fDoc.write(`<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>${docTitle}</title><style>
      @page { size: ${pageSizeCss}; margin: 0; }
      * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      html, body { width: 100%; background: ${bgHex}; }
      .print-sheet { width: 100vw; height: 100vh; display: flex; align-items: center; justify-content: center; overflow: hidden; background: ${bgHex}; }
      .print-sheet img { width: 100%; height: 100%; object-fit: contain; display: block; }
    </style></head><body>${imgTags}</body></html>`);
    fDoc.close();

    const imgs = Array.from(fDoc.images || []);
    await Promise.all(imgs.map(im => im.complete ? Promise.resolve() : new Promise(res => {
      im.onload = res;
      im.onerror = res;
    })));

    setTimeout(() => {
      try {
        printFrame.contentWindow.focus();
        printFrame.contentWindow.print();
      } catch (e) {
        if (typeof showToast === 'function') showToast('印刷ダイアログを開けませんでした。選択PDFから印刷してください');
      }
    }, 120);
  };

  // -------------------------------------------------------------------------
  // 9) 既存 wrapped.js グローバル関数との非破壊フック統合
  // -------------------------------------------------------------------------

  // デザイン4専用：総合4:5縦出力（wrapped.js）＆ 作業量・時間換算シート（wrapped-workload.js）連動テーマ (v328)
  const V2_RESULT_THEMES = {
    light: {
      bg: '#ffffff',
      pageBg: '#ffffff',
      cardBg: '#ffffff',
      panelBg: '#ffffff',
      headerBg: '#ffffff',
      text: '#17181c',
      textMain: '#17181c',
      subText: '#4b505a',
      textSub: '#4b505a',
      muted: '#7c828e',
      textMuted: '#7c828e',
      border: '#e5e7eb',
      divider: '#e5e7eb',
      grid: '#eceef2',
      gridLine: '#eceef2',
      accent: '#52565e',
      pillBg: '#f2f3f5',
      pillText: '#383d47',
      kpiColors: ['#4b4e57', '#595d66', '#676a72', '#525660', '#5e626b', '#4f5560']
    },
    dark: {
      bg: '#0e0f12',
      pageBg: '#0e0f12',
      cardBg: '#18191e',
      panelBg: '#202228',
      headerBg: '#16171c',
      text: '#f3f4f6',
      textMain: '#f3f4f6',
      subText: '#c5c9d2',
      textSub: '#c5c9d2',
      muted: '#8a909e',
      textMuted: '#8a909e',
      border: '#272a32',
      divider: '#272a32',
      grid: '#22252d',
      gridLine: '#22252d',
      accent: '#8d98b3',
      pillBg: '#22252d',
      pillText: '#e5e7eb',
      kpiColors: ['#9684bf', '#7e89bd', '#caa772', '#cc8593', '#a388c6', '#7ba0c4']
    }
  };
  window.V2_RESULT_THEMES = V2_RESULT_THEMES;

  const V4_RESULT_THEMES = {
    light: {
      bg: '#ffffff',
      pageBg: '#ffffff',
      cardBg: '#ffffff',
      panelBg: '#ffffff',
      headerBg: '#ffffff',
      text: '#4a3b42',
      textMain: '#4a3b42',
      subText: '#6e5a64',
      textSub: '#6e5a64',
      muted: '#9b8691',
      textMuted: '#9b8691',
      border: 'rgba(226, 186, 202, 0.55)',
      divider: 'rgba(226, 186, 202, 0.52)',
      grid: 'rgba(226, 186, 202, 0.36)',
      gridLine: 'rgba(226, 186, 202, 0.36)',
      accent: '#e88ca5',
      pillBg: '#fce8ef',
      pillText: '#b85472',
      kpiColors: ['#e88ca5', '#8ab8dc', '#d4b499', '#e598b0', '#b39ddb', '#95c4e8']
    },
    dark: {
      bg: '#151118',
      pageBg: '#151118',
      cardBg: '#211a27',
      panelBg: '#1f1925',
      headerBg: '#151118',
      text: '#f7edf2',
      textMain: '#f7edf2',
      subText: '#d9c8d2',
      textSub: '#d9c8d2',
      muted: '#a38f9c',
      textMuted: '#a38f9c',
      border: 'rgba(232, 175, 204, 0.20)',
      divider: 'rgba(232, 175, 204, 0.18)',
      grid: 'rgba(232, 175, 204, 0.14)',
      gridLine: 'rgba(232, 175, 204, 0.14)',
      accent: '#f29ab3',
      pillBg: 'rgba(242, 154, 179, 0.16)',
      pillText: '#fce8ef',
      kpiColors: ['#ba758c', '#7596b8', '#b89474', '#bc7c93', '#967fb8', '#739eb5']
    }
  };
  window.V4_RESULT_THEMES = V4_RESULT_THEMES;

  let _origFlatResultThemesSnapshot = null;
  function captureAndSyncFlatResultThemesForDesignMode(modeStr) {
    try {
      const globalFlat = (typeof FLAT_RESULT_THEMES === 'object' && FLAT_RESULT_THEMES)
        ? FLAT_RESULT_THEMES
        : (window.FLAT_RESULT_THEMES || null);
      if (!globalFlat) return;
      if (!_origFlatResultThemesSnapshot) {
        _origFlatResultThemesSnapshot = {
          light: globalFlat.light ? JSON.parse(JSON.stringify(globalFlat.light)) : null,
          dark: globalFlat.dark ? JSON.parse(JSON.stringify(globalFlat.dark)) : null
        };
      }
      if (modeStr === '4') {
        if (globalFlat.light && _origFlatResultThemesSnapshot.light) {
          Object.assign(globalFlat.light, _origFlatResultThemesSnapshot.light, V4_RESULT_THEMES.light);
        }
        if (globalFlat.dark && _origFlatResultThemesSnapshot.dark) {
          Object.assign(globalFlat.dark, _origFlatResultThemesSnapshot.dark, V4_RESULT_THEMES.dark);
        }
      } else if (modeStr === '2') {
        if (globalFlat.light && _origFlatResultThemesSnapshot.light) {
          Object.assign(globalFlat.light, _origFlatResultThemesSnapshot.light, V2_RESULT_THEMES.light);
        }
        if (globalFlat.dark && _origFlatResultThemesSnapshot.dark) {
          Object.assign(globalFlat.dark, _origFlatResultThemesSnapshot.dark, V2_RESULT_THEMES.dark);
        }
      } else {
        if (globalFlat.light && _origFlatResultThemesSnapshot.light) {
          Object.keys(globalFlat.light).forEach(k => { delete globalFlat.light[k]; });
          Object.assign(globalFlat.light, JSON.parse(JSON.stringify(_origFlatResultThemesSnapshot.light)), {
            bg: '#ffffff',
            pageBg: '#ffffff',
            cardBg: '#ffffff',
            panelBg: '#ffffff',
            headerBg: '#ffffff'
          });
        }
        if (globalFlat.dark && _origFlatResultThemesSnapshot.dark) {
          Object.keys(globalFlat.dark).forEach(k => { delete globalFlat.dark[k]; });
          Object.assign(globalFlat.dark, JSON.parse(JSON.stringify(_origFlatResultThemesSnapshot.dark)));
        }
      }
    } catch (e) {}
  }

  window.getActiveFlatResultTheme = function (themeKey) {
    const key = themeKey === 'dark' ? 'dark' : 'light';
    const whiteLightPatch = key === 'light'
      ? { bg: '#ffffff', pageBg: '#ffffff', cardBg: '#ffffff', panelBg: '#ffffff', headerBg: '#ffffff' }
      : {};
    const globalFlat = (typeof FLAT_RESULT_THEMES === 'object' && FLAT_RESULT_THEMES)
      ? FLAT_RESULT_THEMES
      : (window.FLAT_RESULT_THEMES || null);
    if (isDesignMode4()) {
      const baseObj = (_origFlatResultThemesSnapshot && _origFlatResultThemesSnapshot[key])
        || (globalFlat && globalFlat[key])
        || {};
      return { ...baseObj, ...V4_RESULT_THEMES[key], ...whiteLightPatch };
    }
    if (isDesignMode2()) {
      const baseObj2 = (_origFlatResultThemesSnapshot && _origFlatResultThemesSnapshot[key])
        || (globalFlat && globalFlat[key])
        || {};
      return { ...baseObj2, ...V2_RESULT_THEMES[key], ...whiteLightPatch };
    }
    if (_origFlatResultThemesSnapshot && _origFlatResultThemesSnapshot[key]) {
      return { ..._origFlatResultThemesSnapshot[key], ...whiteLightPatch };
    }
    const fb = (globalFlat && globalFlat[key]) ? globalFlat[key] : V4_RESULT_THEMES[key];
    return { ...fb, ...whiteLightPatch };
  };

  if (typeof window.buildWorkloadCanvasTheme === 'function' && !window.buildWorkloadCanvasTheme.__v328D4WlHooked) {
    const origBuildWlTheme = window.buildWorkloadCanvasTheme;
    const wrappedBuildWlTheme = function (themeKey) {
      captureAndSyncFlatResultThemesForDesignMode(getActiveDesignMode());
      const base = origBuildWlTheme.apply(this, arguments);
      if (!base || typeof base !== 'object') return base;
      const isDk = themeKey === 'dark' || (themeKey === undefined && isCurrentThemeDark());
      if (!isDesignMode4() && !isDesignMode2()) {
        if (!isDk) {
          return {
            ...base,
            bg: '#ffffff',
            pageBg: '#ffffff',
            cardBg: '#ffffff',
            panelBg: '#ffffff',
            headerBg: '#ffffff'
          };
        }
        return base;
      }
      const v4t = isDesignMode2()
        ? (isDk ? V2_RESULT_THEMES.dark : V2_RESULT_THEMES.light)
        : (isDk ? V4_RESULT_THEMES.dark : V4_RESULT_THEMES.light);
      return {
        ...base,
        bg: v4t.bg,
        pageBg: v4t.pageBg,
        cardBg: v4t.cardBg,
        panelBg: v4t.panelBg,
        headerBg: v4t.headerBg,
        text: v4t.text,
        textMain: v4t.textMain,
        subText: v4t.subText,
        muted: v4t.muted,
        border: v4t.border,
        divider: v4t.divider,
        grid: v4t.grid,
        accent: v4t.accent,
        kpiColors: v4t.kpiColors.slice()
      };
    };
    wrappedBuildWlTheme.__v328D4WlHooked = true;
    window.buildWorkloadCanvasTheme = wrappedBuildWlTheme;
  }

  function ensureOrigWrappedCanvasCalmGreenFilter() {
    const origCv = domEl('wrappedCanvas');
    if (!origCv || origCv.__v212CalmCtxHooked) return;
    const ctx = origCv.getContext('2d');
    if (!ctx) return;
    const proto = Object.getPrototypeOf(ctx);
    const desc = Object.getOwnPropertyDescriptor(proto, 'fillStyle');
    if (desc && typeof desc.set === 'function' && typeof desc.get === 'function') {
      Object.defineProperty(ctx, 'fillStyle', {
        configurable: true,
        enumerable: true,
        get() { return desc.get.call(this); },
        set(val) {
          let nextVal = val;
          if (typeof val === 'string') {
            const s = val.trim().toLowerCase();
            const dkNow = isCurrentThemeDark();
            if (/^#(?:10b981|34d399|059669|2dd4bf|14b8a6|48e9b3|4ce7b2|00e5a3)$/.test(s)) {
              nextVal = dkNow ? ORIG_BAR_COLORS.liveActionDk : ORIG_BAR_COLORS.liveAction;
            } else if (/^#(?:a43c8e|be185d|9d174d|a21caf|86198f|b83280|9b2c6f)$/.test(s)) {
              nextVal = dkNow ? ORIG_BAR_COLORS.vocaloidDk : ORIG_BAR_COLORS.vocaloid;
            } else if (isBentoCardDesign() && !window.__inCleanCalHeaderDraw) {
              const d3Now = isDesignMode3();
              const d4Now = isDesignMode4();
              if (d4Now) {
                if (dkNow) {
                  if (/^#(?:0e0c18|11131f|131022|141126|09090b|0b0816)$/.test(s)) nextVal = '#151118';
                  else if (/^#(?:171429|181428|1a152b|1e1936|211c36|261c42)$/.test(s)) nextVal = '#211a27';
                  else if (/^#(?:f8fafc|ffffff|f1f5f9|e2e8f0)$/.test(s)) nextVal = '#f7edf2';
                  else if (/^#(?:94a3b8|cbd5e1|64748b)$/.test(s)) nextVal = '#d9c8d2';
                } else {
                  if (/^#(?:ffffff|fff|fdf9fa|faf3f5|faf2f5|faf8ff|f8fafc|f1f5f9)$/.test(s)) nextVal = '#ffffff';
                  else if (/^#(?:f5f3ff|f3effd|ede9fe|faf5ff)$/.test(s)) nextVal = '#fcecf1';
                  else if (/^#(?:0f172a|1e293b|18132a|1e1b2e|241f36|334155)$/.test(s)) nextVal = '#4a3b42';
                  else if (/^#(?:475569|64748b)$/.test(s)) nextVal = '#7d6873';
                  else if (/^#(?:94a3b8)$/.test(s)) nextVal = '#9b8691';
                }
              } else if (dkNow) {
                if (/^#(?:0e0c18|11131f|131022|141126)$/.test(s)) nextVal = d3Now ? '#0b0816' : '#09090b';
                else if (/^#(?:171429|181428|1a152b|1e1936|211c36|261c42)$/.test(s)) nextVal = d3Now ? '#16112b' : '#121318';
              } else if (/^#(?:faf8ff|f8fafc|fcfbff|f6f3fc)$/.test(s)) {
                nextVal = '#ffffff';
              } else if (/^#(?:f5f3ff|f3effd|ede9fe|faf5ff)$/.test(s)) {
                nextVal = d3Now ? '#f3effd' : '#f4f4f6';
              }
            } else {
              const m = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
              if (m) {
                const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
                if (g > 175 && b > 115 && r < 110 && (g - r) > 75) {
                  nextVal = dkNow ? ORIG_BAR_COLORS.liveActionDk : ORIG_BAR_COLORS.liveAction;
                }
              }
            }
          }
          desc.set.call(this, nextVal);
        }
      });
      origCv.__v212CalmCtxHooked = true;
    }
  }

  // リンク結合枠（linkId が同一で非エラー枠が2枠以上ある長時間枠またぎ配信：2023/10/13スイカゲーム・2024年4/6/7月計5枠等）を
  // p.1（総合）・上部KPI・年間推移・配信集計でも p.2（配信）と同じく「結合後の1回（時間は全枠合算）」として統一集計する非破壊マスク
  let _linkNormMaskDepth = 0;
  let _savedRawStreamsForLinkMask = null;

  function buildNormalizedLinkedStreamsView(rawStreams) {
    if (!Array.isArray(rawStreams) || rawStreams.length < 2) return rawStreams;
    const byLink = new Map();
    rawStreams.forEach(s => {
      if (!s || s.isExcluded) return;
      const lid = String(s.linkId || '').trim();
      if (lid) {
        if (!byLink.has(lid)) byLink.set(lid, []);
        byLink.get(lid).push(s);
      }
    });

    const primPatchMap = new Map();
    const extraActiveSet = new Set();

    byLink.forEach(grp => {
      if (grp.length < 2) return;
      const sorted = grp.slice().sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
      const active = sorted.filter(p => !p.isError);
      if (active.length < 2) return;

      const prim = active[0];
      const unionTags = Array.from(new Set(active.flatMap(p => Array.isArray(p.tags) ? p.tags : [])));
      const unionCollabs = Array.from(new Set(active.flatMap(p => splitCleanPersons(p.collab))));
      const patchedPrim = { ...prim, tags: unionTags };
      if (unionCollabs.length && !patchedPrim.collab) {
        patchedPrim.collab = unionCollabs.join(', ');
      }
      primPatchMap.set(prim, patchedPrim);
      for (let i = 1; i < active.length; i++) {
        extraActiveSet.add(active[i]);
      }
    });

    let anyChanged = extraActiveSet.size > 0;
    const out = rawStreams.map(s => {
      if (!s || typeof s !== 'object') return s;
      const exactSec = typeof getStreamSeconds === 'function' ? getStreamSeconds(s) : Math.round((Number(s.hours) || 0) * 3600);
      const exactHrs = exactSec > 0 ? (exactSec / 3600) : (Number(s.hours) || 0);
      const hrsDrifted = exactSec > 0 && Math.abs((Number(s.hours) || 0) - exactHrs) > 1e-7;
      if (primPatchMap.has(s)) {
        anyChanged = true;
        return { ...primPatchMap.get(s), hours: exactHrs };
      }
      if (extraActiveSet.has(s)) {
        anyChanged = true;
        return { ...s, isError: true, _maskedLinkCont: true, hours: exactHrs };
      }
      if (hrsDrifted) {
        anyChanged = true;
        return { ...s, hours: exactHrs };
      }
      return s;
    });
    return anyChanged ? out : rawStreams;
  }

  function runWithNormalizedLinkedStreamCounts(fn, thisArg, args) {
    if (typeof appData !== 'object' || !appData || !Array.isArray(appData.streams)) {
      return fn.apply(thisArg, args);
    }
    if (_linkNormMaskDepth === 0) {
      const normalized = buildNormalizedLinkedStreamsView(appData.streams);
      if (normalized === appData.streams) {
        return fn.apply(thisArg, args);
      }
      _savedRawStreamsForLinkMask = appData.streams;
      appData.streams = normalized;
    }
    _linkNormMaskDepth += 1;
    try {
      return fn.apply(thisArg, args);
    } finally {
      _linkNormMaskDepth -= 1;
      if (_linkNormMaskDepth === 0 && _savedRawStreamsForLinkMask) {
        appData.streams = _savedRawStreamsForLinkMask;
        _savedRawStreamsForLinkMask = null;
      }
    }
  }

  function runUnmaskedRawStreams(fn, thisArg, args) {
    if (_linkNormMaskDepth <= 0 || !_savedRawStreamsForLinkMask || typeof appData !== 'object' || !appData) {
      return fn.apply(thisArg, args);
    }
    const curMasked = appData.streams;
    const prevDepth = _linkNormMaskDepth;
    appData.streams = _savedRawStreamsForLinkMask;
    _linkNormMaskDepth = 0;
    try {
      return fn.apply(thisArg, args);
    } finally {
      appData.streams = curMasked;
      _linkNormMaskDepth = prevDepth;
    }
  }

  function attachWrappedAnnualHooks() {
    ensureOrigWrappedCanvasCalmGreenFilter();
    const hook = (fnName, handlerFactory) => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v328AnnualHooked) return;
      const orig = window[fnName];
      _origRenderFns[fnName] = orig;
      const wrapped = handlerFactory(orig);
      wrapped.__v328AnnualHooked = true;
      Object.keys(orig).forEach(k => {
        if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
      });
      window[fnName] = wrapped;
    };

    hook('openWrappedModal', (orig) => function () {
      let res;
      try {
        res = runWithNormalizedLinkedStreamCounts(orig, this, arguments);
      } catch (err) {
        console.error('[Result openWrappedModal fallback]', err);
        const modalEl = domEl('wrappedModal');
        if (modalEl) modalEl.classList.remove('hidden');
      }
      const modalElAfter = domEl('wrappedModal');
      if (modalElAfter && modalElAfter.classList.contains('hidden')) {
        modalElAfter.classList.remove('hidden');
      }
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('setWrappedPage', (orig) => function (page) {
      state.topPage = page || 'summary';
      state.batchMenuOpen = false;
      const res = state.topPage === 'schedule'
        ? orig.apply(this, arguments)
        : runWithNormalizedLinkedStreamCounts(orig, this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('onWrappedYearChange', (orig) => function () {
      const res = runWithNormalizedLinkedStreamCounts(orig, this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('onWrappedEndMonthChange', (orig) => function () {
      const res = runWithNormalizedLinkedStreamCounts(orig, this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('setWrappedTheme', (orig) => function (theme) {
      state.theme = theme === 'dark' ? 'dark' : 'light';
      const res = runWithNormalizedLinkedStreamCounts(orig, this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    hook('toggleWrappedAvgLine', (orig) => function () {
      const res = runWithNormalizedLinkedStreamCounts(orig, this, arguments);
      renderActiveCategorySheetIfNeeded();
      return res;
    });

    // wrapped.js / core.js / overview.js / archive.js / streaming.js の集計描画でも結合後の枠数（2023=533回 / 2024=482回）に統一
    [
      'renderWrapped',
      'renderWrappedCanvas',
      'drawWrappedCanvas',
      'setWrappedLayout',
      'renderWorkloadCanvas',
      'setWorkloadHighlightUnit',
      'renderAll',
      'updateKpis',
      'updateKpiCards',
      'renderKpiSection',
      'renderOverviewSection',
      'renderArchiveSection',
      'onArchiveYearPairChange',
      'setArchiveCompareMode',
      'setArchiveInsightMode',
      'setOverviewSubMode',
      'setOverviewChartMode',
      'setOverviewAllYearsState',
      'renderStreamingSection',
      'setStreamMonthlyMode'
    ].forEach(fnName => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v328LinkCountNormHooked) return;
      const origFn = window[fnName];
      const wrappedFn = function () {
        const res = runWithNormalizedLinkedStreamCounts(origFn, this, arguments);
        if (fnName === 'renderOverviewSection' || fnName === 'setOverviewAllYearsState' || fnName === 'setOverviewChartMode' || fnName === 'setOverviewSubMode' || fnName === 'renderAll') {
          try { syncOverviewLineLegendChipsAndPills(); } catch (e) {}
        }
        return res;
      };
      wrappedFn.__v328LinkCountNormHooked = true;
      Object.keys(origFn).forEach(k => {
        if (k.startsWith('__') && !(k in wrappedFn)) wrappedFn[k] = origFn[k];
      });
      window[fnName] = wrappedFn;
    });

    // カレンダー表示・配信ログ一覧・ギャラリー・詳細モーダル・保存処理では分割された各パートを個別枠としてそのまま参照させる
    [
      'renderStreamLogsTable',
      'renderStreamSeriesSection',
      'renderCalendarSection',
      'renderAutoCalendar',
      'openStreamSetlistModal',
      'openEventSetlistModal',
      'saveStateToLocal',
      'exportStateJson'
    ].forEach(fnName => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v328LinkRawUnmasked) return;
      const origRawFn = window[fnName];
      const wrappedRawFn = function () {
        return runUnmaskedRawStreams(origRawFn, this, arguments);
      };
      wrappedRawFn.__v328LinkRawUnmasked = true;
      Object.keys(origRawFn).forEach(k => {
        if (k.startsWith('__') && !(k in wrappedRawFn)) wrappedRawFn[k] = origRawFn[k];
      });
      window[fnName] = wrappedRawFn;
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

  window.addEventListener('keydown', (ev) => {
    if (!ev || ev.isComposing) return;
    if (domEl('wrappedModal')?.classList.contains('hidden')) return;
    if (!isSummaryTopPageActive()) return;
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'p' || ev.key === 'P')) {
      ev.preventDefault();
      window.printWrappedAnnualSheets();
      return;
    }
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

  // -------------------------------------------------------------------------
  // 9-B) Web本体（上部KPI・年間推移タブ・配信タブ）の配信時間端数統一 ＆ デフォルト回数棒グラフ＝枠の長さ化 (v328)
  // -------------------------------------------------------------------------
  let _streamMonthlyExplicitOverride = false;

  function resolveSelectedYearsArrayForMainView() {
    if (typeof isAllYearsSelected === 'function' && isAllYearsSelected()) {
      const av = typeof getAvailableYears === 'function' ? getAvailableYears() : [];
      const nums = (av || []).map(Number).filter(Number.isFinite);
      if (nums.length) return nums;
    }
    if (typeof getSelectedYearsList === 'function') {
      const sel = (getSelectedYearsList() || []).map(Number).filter(Number.isFinite);
      if (sel.length) return sel;
    }
    const raw = String(typeof selectedYear !== 'undefined' ? (selectedYear || '') : '').trim();
    if (raw && raw !== 'all') {
      const parsed = raw.split(',').map(s => Number(s.trim())).filter(Number.isFinite);
      if (parsed.length) return parsed;
    }
    return [new Date().getFullYear()];
  }

  function resolveMainViewCutoffMonth(contextTab) {
    if (contextTab === 'overview') {
      const ovCap = Number(window.__ovFairCutoffMonth || 0);
      if (ovCap >= 1 && ovCap <= 11) return ovCap;
    }
    if (typeof fairCompareEnabled !== 'undefined' && fairCompareEnabled && typeof getEffectiveFairCompareCutoffMonth === 'function') {
      const eff = Number(getEffectiveFairCompareCutoffMonth(contextTab) || 0);
      if (eff >= 1 && eff <= 11) return eff;
    }
    return 12;
  }

  function computeCanonicalStreamMetricsForYears(yearsList, endMonthCap = 12) {
    const em = Math.max(1, Math.min(12, Number(endMonthCap) || 12));
    const ys = Array.isArray(yearsList) && yearsList.length ? yearsList : [new Date().getFullYear()];
    const durBuckets = resolveUnifiedStreamDurationBuckets();

    const monthlyCntByDur = {};
    const monthlySecByDur = {};
    durBuckets.forEach(b => {
      monthlyCntByDur[b.label] = Array(12).fill(0);
      monthlySecByDur[b.label] = Array(12).fill(0);
    });
    const monthlySecByTime = {};
    TIME_BANDS.forEach(tb => {
      monthlySecByTime[tb.key] = Array(12).fill(0);
    });
    const monthlySecByPrimaryTag = {};
    const monthlySecByAllTags = {};

    const pickDurLabel = (secVal) => {
      const s = Math.max(0, Number(secVal) || 0);
      for (let i = 0; i < durBuckets.length; i++) {
        const b = durBuckets[i];
        if (s >= b.minSec && (s < b.maxSec || i === durBuckets.length - 1)) return b.label;
      }
      return durBuckets[durBuckets.length - 1].label;
    };
    const pickTimeKey = (rawHour, rawDateStr) => {
      const hrNum = Number.isFinite(Number(rawHour))
        ? Number(rawHour)
        : (() => {
            const mh = String(rawDateStr || '').match(/(\d{1,2}):\d{2}/);
            return mh ? Number(mh[1]) : 21;
          })();
      const normHr = ((hrNum % 24) + 24) % 24;
      const idx = TIME_BANDS.findIndex(tb => normHr >= tb.from && normHr < tb.to);
      return TIME_BANDS[idx >= 0 ? idx : (TIME_BANDS.length - 1)].key;
    };

    const rawAll = (typeof appData === 'object' && appData && Array.isArray(appData.streams))
      ? (_savedRawStreamsForLinkMask || appData.streams)
      : [];
    const linkIdCounts = new Map();
    rawAll.forEach(rs => {
      if (!rs) return;
      const lid = String(rs.linkId || '').trim();
      if (lid) linkIdCounts.set(lid, (linkIdCounts.get(lid) || 0) + 1);
    });

    let totalCount = 0;
    let totalSeconds = 0;

    ys.forEach(yr => {
      const sessions = runUnmaskedRawStreams(() => collectMergedStreamsForPeriod(yr, em), null, []);
      totalCount += sessions.length;

      sessions.forEach(sess => {
        const mIdx = sess.month - 1;
        const dLbl = pickDurLabel(sess.seconds);
        monthlyCntByDur[dLbl][mIdx] += 1;
        monthlySecByDur[dLbl][mIdx] += sess.seconds;
        totalSeconds += sess.seconds;

        const tags = (Array.isArray(sess.tags) && sess.tags.length) ? sess.tags : ['雑談'];
        const primTag = cleanOneLine(tags[0]) || '雑談';
        if (!monthlySecByPrimaryTag[primTag]) monthlySecByPrimaryTag[primTag] = Array(12).fill(0);
        monthlySecByPrimaryTag[primTag][mIdx] += sess.seconds;

        tags.forEach(tg => {
          const ct = cleanOneLine(tg);
          if (!ct) return;
          if (!monthlySecByAllTags[ct]) monthlySecByAllTags[ct] = Array(12).fill(0);
          monthlySecByAllTags[ct][mIdx] += sess.seconds;
        });

        if (sess.isLinked && Array.isArray(sess.linkedParts) && sess.linkedParts.length > 0) {
          sess.linkedParts.forEach(lp => {
            const pSec = Math.max(0, Number(lp.seconds) || 0);
            if (pSec <= 0) return;
            const pM = (Number(lp.year) === yr && Number(lp.month) >= 1 && Number(lp.month) <= em)
              ? (Number(lp.month) - 1)
              : mIdx;
            const tk = pickTimeKey(lp.hour, lp.dateStr);
            monthlySecByTime[tk][pM] += pSec;
          });
        } else {
          const tk = pickTimeKey(sess.hour, sess.dateStr);
          monthlySecByTime[tk][mIdx] += sess.seconds;
        }
      });

      rawAll.forEach(es => {
        if (!es || !es.isError || es.isExcluded) return;
        if (Number(es.year) !== yr || Number(es.month) < 1 || Number(es.month) > em) return;
        const lid = String(es.linkId || '').trim();
        if (lid && (linkIdCounts.get(lid) || 0) >= 2) return;
        const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(es) : Math.round((Number(es.hours) || 0) * 3600);
        if (sec <= 0) return;
        totalSeconds += sec;
        const mIdx = (Number(es.month) || 1) - 1;
        const dLbl = pickDurLabel(sec);
        monthlySecByDur[dLbl][mIdx] += sec;
        const tk = pickTimeKey(es.hour, es.dateStr);
        monthlySecByTime[tk][mIdx] += sec;
        const tags = (Array.isArray(es.tags) && es.tags.length) ? es.tags : ['雑談'];
        const primTag = cleanOneLine(tags[0]) || '雑談';
        if (!monthlySecByPrimaryTag[primTag]) monthlySecByPrimaryTag[primTag] = Array(12).fill(0);
        monthlySecByPrimaryTag[primTag][mIdx] += sec;
        tags.forEach(tg => {
          const ct = cleanOneLine(tg);
          if (!ct) return;
          if (!monthlySecByAllTags[ct]) monthlySecByAllTags[ct] = Array(12).fill(0);
          monthlySecByAllTags[ct][mIdx] += sec;
        });
      });
    });

    let monthsDiv = 12;
    if (typeof getActiveMonthDivisor === 'function' && em === 12) {
      const d = Number(getActiveMonthDivisor());
      if (Number.isFinite(d) && d > 0) monthsDiv = d;
    } else {
      monthsDiv = ys.reduce((acc, yr) => acc + resolvePeriodDivisors(yr, em).monthsDiv, 0);
    }

    return {
      endMonth: em,
      durBuckets,
      totalCount,
      totalSeconds,
      monthsDiv: Math.max(0.1, monthsDiv),
      monthlyCntByDur,
      monthlySecByDur,
      monthlySecByTime,
      monthlySecByPrimaryTag,
      monthlySecByAllTags
    };
  }

  function syncStreamingDefaultSplitButtonsUI() {
    const modeNow = typeof streamMonthlyMode !== 'undefined' ? String(streamMonthlyMode) : 'time';
    ['time', 'duration', 'category'].forEach(m => {
      const btn = domEl(`stMonthlyModeBtn-${m}`);
      if (!btn) return;
      if (!_streamMonthlyExplicitOverride) {
        btn.className = 'seg-btn-off';
      } else {
        btn.className = (m === modeNow) ? 'seg-btn-on' : 'seg-btn-off';
      }
    });
    const resetBtn = domEl('stResetDefaultBtn');
    if (resetBtn && _streamMonthlyExplicitOverride) {
      resetBtn.disabled = false;
      resetBtn.classList.remove('opacity-55', 'cursor-default', 'text-slate-400', 'border-slate-200');
      resetBtn.classList.add('cursor-pointer', 'text-purple-700', 'border-purple-200', 'hover:bg-purple-50');
    }
  }

  function syncCanonicalHoursDomBadges() {
    if (typeof appData !== 'object' || !appData || !Array.isArray(appData.streams) || !appData.streams.length) return;
    const years = resolveSelectedYearsArrayForMainView();

    const kpiCapM = resolveMainViewCutoffMonth(typeof activeTab !== 'undefined' ? activeTab : null);
    const kpiStats = computeCanonicalStreamMetricsForYears(years, kpiCapM);
    const kpiHours1 = (kpiStats.totalSeconds / 3600).toFixed(1);
    const kpiAvg1 = ((kpiStats.totalSeconds / 3600) / kpiStats.monthsDiv).toFixed(1);
    const kpiEl = domEl('kpiHours');
    if (kpiEl && kpiEl.textContent !== kpiHours1) {
      kpiEl.textContent = kpiHours1;
    }
    const kpiSubEl = domEl('kpiHoursSub');
    if (kpiSubEl && /月平均/.test(kpiSubEl.textContent || '')) {
      kpiSubEl.textContent = (kpiSubEl.textContent || '').replace(/月平均\s*[\d.,]+\s*h/i, `月平均 ${kpiAvg1}h`);
    }

    const stCapM = resolveMainViewCutoffMonth('streaming');
    const stStats = stCapM === kpiCapM ? kpiStats : computeCanonicalStreamMetricsForYears(years, stCapM);
    const stHours1 = (stStats.totalSeconds / 3600).toFixed(1);
    const stAvg1 = ((stStats.totalSeconds / 3600) / stStats.monthsDiv).toFixed(1);
    const stSumEl = domEl('streamHoursSummary');
    if (stSumEl && (stSumEl.textContent || '').trim()) {
      const curTxt = stSumEl.textContent || '';
      if (/月平均/.test(curTxt)) {
        const prefixMatch = curTxt.match(/^(\[[^\]]+\]\s*)/);
        const pref = prefixMatch ? prefixMatch[1] : '';
        const nextStTx = `${pref}合計：${stHours1}h / 月平均：${stAvg1}h`;
        stSumEl.dataset.d3RawBadge = nextStTx;
        stSumEl.textContent = nextStTx;
      } else if (/合計/.test(curTxt)) {
        const nextStTx2 = `合計：${stHours1}h`;
        stSumEl.dataset.d3RawBadge = nextStTx2;
        stSumEl.textContent = nextStTx2;
      }
    }

    const ovCapM = resolveMainViewCutoffMonth('overview');
    const ovStats = ovCapM === kpiCapM ? kpiStats : computeCanonicalStreamMetricsForYears(years, ovCapM);
    const ovHours1 = (ovStats.totalSeconds / 3600).toFixed(1);
    const ovAvg1 = ((ovStats.totalSeconds / 3600) / ovStats.monthsDiv).toFixed(1);
    const ovBadgeEl = domEl('ovHoursBadge');
    const ovRawText = ovBadgeEl
      ? String((ovBadgeEl.querySelector && ovBadgeEl.querySelector('.d3-mini-kpi-wrap') ? ovBadgeEl.dataset.d3RawBadge : ovBadgeEl.textContent) || '')
      : '';
    if (ovBadgeEl && ovRawText.trim()) {
      const curOv = ovRawText;
      if (/合計/.test(curOv) && /月平均/.test(curOv) && !/累計/.test(curOv)) {
        const prefixMatch = curOv.match(/^((?:\[[^\]]+\]\s*)?(?:(?:20\d{2}年(?:・20\d{2}年)*|全期間|\d+か年)\s*)?)/);
        let pref = prefixMatch ? prefixMatch[1] : '';
        if (!/年|期間/.test(pref)) {
          const stBEl = domEl('ovStreamsBadge');
          const refStTxt = String((stBEl && stBEl.querySelector && stBEl.querySelector('.d3-mini-kpi-wrap') ? stBEl.dataset.d3RawBadge : stBEl?.textContent) || '').trim();
          const mRef = refStTxt.match(/^((?:\[[^\]]+\]\s*)?(?:(?:20\d{2}年(?:・20\d{2}年)*|全期間|\d+か年)\s+))/);
          if (mRef) pref = mRef[1];
        }
        const nextOvTx = `${pref}合計：${ovHours1}h / 月平均：${ovAvg1}h`;
        ovBadgeEl.dataset.d3RawBadge = nextOvTx;
        ovBadgeEl.textContent = nextOvTx;
      }
    }
    const ovLineWrap = domEl('ovHoursLineStats');
    if (ovLineWrap) {
      ovLineWrap.querySelectorAll('.ov-line-stat-chip').forEach(chip => {
        const txt = chip.textContent || '';
        const ym = txt.match(/(20\d{2})/);
        if (!ym) return;
        const yr = Number(ym[1]);
        const ySt = computeCanonicalStreamMetricsForYears([yr], ovCapM);
        const yh1 = (ySt.totalSeconds / 3600).toFixed(1);
        const ya1 = ((ySt.totalSeconds / 3600) / ySt.monthsDiv).toFixed(1);
        chip.innerHTML = chip.innerHTML
          .replace(/([\d,]+(?:\.\d+)?)h/, `${yh1}h`)
          .replace(/(平均[:：]?\s*)([\d,]+(?:\.\d+)?)h/, `$1${ya1}h`);
      });
    }

    syncOverviewLineLegendChipsAndPills();
    syncDesign3EditorialDom();
  }

  let _syncingOvCmpPillsDom = false;

  function collectActualVisibleOverviewLineYears() {
    const ovChartIds = ['chartOvStreams', 'chartOvHours', 'chartOvSinging', 'chartOvEvents', 'chartOvFull', 'chartOvShort'];
    const visYears = new Set();
    let anyOvChartMounted = false;
    if (typeof Chart !== 'undefined' && Chart && typeof Chart.getChart === 'function') {
      ovChartIds.forEach(cid => {
        const ch = Chart.getChart(cid);
        if (!ch || !ch.data || !Array.isArray(ch.data.datasets)) return;
        anyOvChartMounted = true;
        ch.data.datasets.forEach((ds, idx) => {
          if (!ds || ds.type !== 'line') return;
          const m = String(ds.label || '').match(/(20\d{2})/);
          if (!m) return;
          const shown = typeof ch.isDatasetVisible === 'function' ? ch.isDatasetVisible(idx) : !ds.hidden;
          if (shown) visYears.add(Number(m[1]));
        });
      });
    }
    if (!anyOvChartMounted && typeof document !== 'undefined') {
      document.querySelectorAll('#ovSubPane-monthly .ov-line-stat-chip').forEach(chip => {
        const m = String(chip.textContent || '').match(/(20\d{2})/);
        if (m) visYears.add(Number(m[1]));
      });
    }
    return { visYears, anyOvChartMounted };
  }

  function syncOverviewLineLegendChipsAndPills() {
    if (_syncingOvCmpPillsDom) return;
    const ovSec = domEl('tab-overview');
    if (ovSec && ovSec.classList.contains('hidden')) return;
    _syncingOvCmpPillsDom = true;
    try {
      const isDk = typeof isDarkMode === 'function' ? isDarkMode() : isCurrentThemeDark();
      const curMode = getActiveDesignMode();
      const isSparkleMode = curMode === '4' || curMode === '3';
      const colorResolver = typeof window.__resolveComparisonYearLineHex === 'function'
        ? window.__resolveComparisonYearLineHex
        : null;

      // 実チャートの折れ線表示状態（isDatasetVisible）から現在ONになっている比較年セットを直接取得 (v339)
      const { visYears, anyOvChartMounted } = collectActualVisibleOverviewLineYears();

      // 1) 上部比較年ピル（#ovYearBatchPills）の表示中(data-ov-pill-on="1")／非表示("0")属性とドット配色を完全同期
      const pillsWrap = domEl('ovYearBatchPills');
      if (pillsWrap) {
        if (!pillsWrap.__v339PillsObs && typeof MutationObserver === 'function') {
          const pObs = new MutationObserver(() => {
            if (_syncingOvCmpPillsDom) return;
            syncOverviewLineLegendChipsAndPills();
          });
          pObs.observe(pillsWrap, { childList: true });
          pillsWrap.__v339PillsObs = pObs;
        }

        if (colorResolver) {
          pillsWrap.querySelectorAll('button, .ov-year-pill').forEach(btn => {
            const m = String(btn.textContent || '').match(/(20\d{2})/);
            if (!m) return;
            const yr = Number(m[1]);
            const hex = colorResolver(yr, false, isDk, curMode);
            const fallbackOff = /slate-400|opacity-50|opacity-45|opacity-40|grayscale/.test(btn.className || '')
              || btn.style.opacity === '0.4'
              || btn.style.opacity === '0.45';
            const isOn = (anyOvChartMounted || visYears.size > 0) ? visYears.has(yr) : !fallbackOff;

            btn.setAttribute('data-ov-pill-on', isOn ? '1' : '0');
            btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');

            const dot = btn.querySelector('span');
            if (dot && (dot.textContent || '').trim() === '') {
              if (dot.__v328OrigBg === undefined) {
                dot.__v328OrigBg = dot.style.backgroundColor || '';
              }
              dot.classList.toggle('d4-sparkle-swatch', isSparkleMode);
              if (isOn) {
                dot.style.backgroundColor = hex;
                dot.style.borderColor = 'transparent';
              } else if (curMode === '2') {
                dot.style.backgroundColor = 'transparent';
                dot.style.borderColor = isDk ? '#555c6b' : '#b6bcc7';
              } else if (curMode === '4') {
                dot.style.backgroundColor = isDk ? '#5e4d59' : '#d5bec7';
                dot.style.borderColor = 'transparent';
              } else if (curMode === '3') {
                dot.style.backgroundColor = isDk ? '#4e5685' : '#9ba4cc';
                dot.style.borderColor = 'transparent';
              } else {
                dot.style.backgroundColor = 'transparent';
                dot.style.borderColor = isDk ? '#64748b' : '#94a3b8';
              }
            }
          });
        }
        if (pillsWrap.__v339PillsObs) {
          try { pillsWrap.__v339PillsObs.takeRecords(); } catch (e) {}
        }
      }

      // 2) 各グラフ右上の比較年凡例行（.ov-line-stat-chip）
      const statIds = [
        'ovStreamsLineStats', 'ovHoursLineStats', 'ovSingingLineStats',
        'ovEventsLineStats', 'ovFullLineStats', 'ovShortLineStats'
      ];
      let anyChipVisible = false;
      const markGlyph = isSparkleMode ? '✦' : '●';
      const markFontPx = isSparkleMode ? '10.5px' : (curMode === '2' ? '9.5px' : '10px');
      statIds.forEach(id => {
        const wrap = domEl(id);
        if (!wrap) return;
        const chips = wrap.querySelectorAll('.ov-line-stat-chip');
        if (chips.length > 0) anyChipVisible = true;
        chips.forEach(chip => {
          const rawTxt = (chip.textContent || '').replace(/\s+/g, ' ').trim();
          const ym = rawTxt.match(/(20\d{2})/);
          if (!ym) return;
          const yr = Number(ym[1]);
          const hex = colorResolver ? colorResolver(yr, false, isDk, curMode) : '#6366f1';
          const bodyTxt = rawTxt.replace(/^[—\-–―●▲■◆•·✦✧]+\s*/, '').trim();

          chip.style.background = 'transparent';
          chip.style.backgroundColor = 'transparent';
          chip.style.border = 'none';
          chip.style.boxShadow = 'none';
          chip.innerHTML = `<span style="color:${hex};font-size:${markFontPx};line-height:1;" aria-hidden="true">${markGlyph}</span><span>${bodyTxt}</span>`;
        });
      });

      const monthlyPane = domEl('ovSubPane-monthly');
      if (monthlyPane) {
        monthlyPane.classList.toggle('has-active-cmp-lines', anyChipVisible);
      }

      // #ovTopControls-monthly は #ovSubPane-monthly の兄弟要素のため、親セクション #tab-overview で確実にクリック連動 (v339)
      if (ovSec && !ovSec.__v339OvTopClickBound) {
        ovSec.__v339OvTopClickBound = true;
        ovSec.addEventListener('click', (ev) => {
          const t = ev && ev.target;
          if (t && t.closest && t.closest('#ovYearBatchPills, #ovTopControls-monthly')) {
            requestAnimationFrame(() => {
              try { syncOverviewLineLegendChipsAndPills(); } catch (e) {}
              try { syncDesign3EditorialDom(); } catch (e) {}
            });
          }
        });
      }
    } finally {
      _syncingOvCmpPillsDom = false;
    }
  }
  window.__syncOverviewLineLegendChipsAndPills = syncOverviewLineLegendChipsAndPills;

  // -------------------------------------------------------------------------
  // デザイン3 v326：案Aタイトル（2026 REPORT / ⁘ ＋ TARGET : 2026） ＆
  //                 案C英日並列小見出し（STREAMS / 月別 配信回数） ＆ 2列ミニKPI集計同期
  // -------------------------------------------------------------------------
  let _syncingD3EditorialDom = false;

  function resolveD3HeadingLeadWord(jpText) {
    const t = String(jpText || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    if (/配信時間/.test(t)) return 'AIRTIME';
    if (/配信回数/.test(t)) return 'STREAMS';
    if (/歌枠/.test(t)) return 'SINGING';
    if (/イベント種別/.test(t)) return 'CATEGORIES';
    if (/イベント/.test(t)) return 'EVENTS';
    if (/Full.*種別/i.test(t)) return 'FULL TYPE';
    if (/Full/i.test(t)) return 'FULL MV';
    if (/Short.*Music/i.test(t)) return 'COMPOSERS';
    if (/Short.*カテゴリ/i.test(t)) return 'SHORT TYPE';
    if (/Short/i.test(t)) return 'SHORTS';
    if (/クレジット/.test(t)) return 'CREDITS';
    if (/投稿ペース/.test(t)) return 'PACE';
    if (/コラボ/.test(t)) return 'COLLABS';
    if (/投稿動画/.test(t)) return 'VIDEOS';
    if (/構成比/.test(t)) return 'BREAKDOWN';
    if (/ヒートマップ/.test(t)) return 'HEATMAP';
    if (/配信サマリー/.test(t)) return 'SUMMARY';
    if (/最多歌唱|TOP\s*10/i.test(t)) return /歌唱/.test(t) ? 'TOP SONGS' : 'TOP 10';
    if (/ランキング/.test(t)) return 'RANKING';
    if (/シリーズ|グループ/.test(t)) return 'SERIES';
    if (/活動バランス/.test(t)) return 'BALANCE';
    if (/インサイト/.test(t)) return 'INSIGHTS';
    if (/スタイル推移/.test(t)) return 'TRENDS';
    if (/スタイル/.test(t)) return 'STYLE';
    if (/年度別/.test(t)) return 'YEARLY';
    if (/比較/.test(t)) return 'COMPARE';
    if (/月別回数/.test(t)) return 'SESSIONS';
    if (/月別曲数/.test(t)) return 'SONGS';
    if (/レパートリー|初披露/.test(t)) return 'REPERTOIRE';
    if (/一覧|ログ/.test(t)) return 'ARCHIVE';
    return '';
  }

  function splitNumAndUnitForMiniKpi(valStr) {
    const s = String(valStr || '').trim();
    const m = s.match(/^([+-]?\d[\d,.]*)(.*)$/);
    if (!m) return { num: s, unit: '' };
    return { num: m[1], unit: (m[2] || '').trim() };
  }

  function buildD3MiniKpiHtmlFromRawBadge(rawStr) {
    const raw = String(rawStr || '').replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    const esc = (x) => String(x || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const cutMatch = raw.match(/^(\[[^\]]+\])\s*(.*)$/);
    const cutTag = cutMatch ? cutMatch[1] : '';
    const rest = cutMatch ? cutMatch[2] : raw;

    const mTot = rest.match(/合計\s*[：:]\s*([^\s/／]+)/);
    const mAvg = rest.match(/(?:月平均|1枠平均|平均)\s*[：:]\s*([^\s/／]+)/);

    const renderCol = (valRaw, lbl) => {
      const { num, unit } = splitNumAndUnitForMiniKpi(valRaw);
      const unitHtml = unit ? `<span class="d3-mini-kpi-unit">${esc(unit)}</span>` : '';
      return `<span class="d3-mini-kpi-col"><span class="d3-mini-kpi-val">${esc(num)}${unitHtml}</span><span class="d3-mini-kpi-lbl">${esc(lbl)}</span></span>`;
    };

    const prefHtml = cutTag ? `<span class="d3-mini-kpi-prefix">${esc(cutTag)}</span>` : '';

    if (mTot && mAvg) {
      return `<span class="d3-mini-kpi-wrap">${prefHtml}${renderCol(mTot[1], 'TOTAL')}<span class="d3-mini-kpi-sep" aria-hidden="true"></span>${renderCol(mAvg[1], 'AVG')}</span>`;
    }
    if (mTot) {
      return `<span class="d3-mini-kpi-wrap">${prefHtml}${renderCol(mTot[1], 'TOTAL')}</span>`;
    }
    const mCountOnly = rest.match(/^(?:全\s*)?(\d[\d,.]*\s*(?:回|本|曲|件|人|枠|作|シリーズ))$/);
    if (mCountOnly) {
      return `<span class="d3-mini-kpi-wrap">${prefHtml}${renderCol(mCountOnly[1].replace(/\s+/g, ''), 'TOTAL')}</span>`;
    }
    // 棒ホバー時の一時内訳テキスト等も高さ28px固定のインライン要素に包み、直下のグラフ縦揺れを0pxに抑える (v328)
    return `<span class="d3-mini-kpi-wrap">${prefHtml}<span class="d3-mini-kpi-hover-line">${esc(rest)}</span></span>`;
  }

  function formatD3ReportTitleMainWord(origTitle) {
    const raw = String(origTitle || '').replace(/\s+/g, ' ').trim();
    if (!raw) return 'REPORT';
    if (/^全期間\s*Report$/i.test(raw)) return 'ALL YEARS REPORT';
    let s = raw
      .replace(/(20\d{2})\s*[・･]\s*(20\d{2})\s*年/g, '$1·$2')
      .replace(/(20\d{2})\s*[〜~\-]\s*(20\d{2})\s*年/g, '$1-$2')
      .replace(/(20\d{2})\s*年/g, '$1')
      .replace(/(\d+)\s*か年/g, '$1Y')
      .replace(/\bReport\b/i, 'REPORT')
      .replace(/\s+/g, ' ')
      .trim();
    return s.toUpperCase();
  }

  function formatD3TargetBtnLabel(origTarget) {
    const raw = String(origTarget || '').replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    if (/^対象\s*[：:]\s*全期間$/.test(raw)) return 'TARGET : ALL';
    const m = raw.match(/^対象\s*[：:]\s*(.+)$/);
    if (!m) return raw;
    const body = m[1]
      .replace(/(20\d{2})\s*[・･]\s*(20\d{2})\s*年/g, '$1·$2')
      .replace(/(20\d{2})\s*年/g, '$1')
      .replace(/(\d+)\s*か年/g, '$1 YEARS')
      .trim();
    return `TARGET : ${body}`;
  }

  let _d3EditorialEverApplied = false;

  function syncDesign3EditorialDom() {
    if (_syncingD3EditorialDom || typeof document === 'undefined') return;
    const isD3 = getActiveDesignMode() === '3';
    if (!isD3 && !_d3EditorialEverApplied) return;
    if (isD3) _d3EditorialEverApplied = true;
    _syncingD3EditorialDom = true;
    try {
      const esc = (x) => String(x || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

      // 1) タイトル（#reportTitle）：案A「2026 REPORT / ⁘」＋「ANNUAL ACTIVITY ARCHIVE」
      const titleEl = domEl('reportTitle');
      if (titleEl) {
        const hasD3Markup = Boolean(titleEl.querySelector('.d3-title-main'));
        if (!hasD3Markup) {
          const curPlain = String(titleEl.textContent || '').trim();
          if (curPlain) titleEl.dataset.d3OrigText = curPlain;
        }
        const origTitle = titleEl.dataset.d3OrigText || String(titleEl.textContent || '').trim();
        if (isD3 && origTitle) {
          const mainWord = formatD3ReportTitleMainWord(origTitle);
          const wantHtml =
            `<span class="d3-title-main">` +
              `<span class="d3-title-main-tx">${esc(mainWord)}</span>` +
              `<span class="d3-title-slash" aria-hidden="true"></span>` +
              `<span class="d3-title-pixel" aria-hidden="true"></span>` +
            `</span>` +
            `<span class="d3-title-sub">ANNUAL ACTIVITY ARCHIVE</span>`;
          if (!hasD3Markup || titleEl.dataset.d3RenderedWord !== mainWord) {
            titleEl.innerHTML = wantHtml;
            titleEl.dataset.d3RenderedWord = mainWord;
          }
        } else if (!isD3 && hasD3Markup && origTitle) {
          titleEl.textContent = origTitle;
          delete titleEl.dataset.d3RenderedWord;
        }
      }

      // 2) 右上対象年ボタン（#yearFilterBtnText）：案A「TARGET : 2026」
      const yfEl = domEl('yearFilterBtnText');
      if (yfEl) {
        const curYf = String(yfEl.textContent || '').trim();
        if (!/^TARGET\s*:/i.test(curYf) && curYf) {
          yfEl.dataset.d3OrigText = curYf;
        }
        const origYf = yfEl.dataset.d3OrigText || curYf;
        if (isD3 && origYf) {
          const wantYf = formatD3TargetBtnLabel(origYf);
          if (wantYf && curYf !== wantYf) yfEl.textContent = wantYf;
        } else if (!isD3 && /^TARGET\s*:/i.test(curYf) && origYf) {
          yfEl.textContent = origYf;
        }
      }

      // 3) 表示中タブの小見出し（h2, h3）のみ案C英字リード（data-d3-lead）を即時同期（非表示タブはタブ切替時に同期）(v333)
      document.querySelectorAll('main > section[id^="tab-"]:not(.hidden) h2, main > section[id^="tab-"]:not(.hidden) h3').forEach(hEl => {
        const lead = resolveD3HeadingLeadWord(hEl.textContent || '');
        if (lead) {
          if (hEl.getAttribute('data-d3-lead') !== lead) {
            hEl.setAttribute('data-d3-lead', lead);
          }
        }
      });

      // 4) 表示中タブの右上集計（.chart-sum-badge）のみフレームレス2列ミニKPIへ即時同期 (v333)
      document.querySelectorAll('main > section[id^="tab-"]:not(.hidden) span.chart-sum-badge').forEach(bEl => {
        const hasMini = Boolean(bEl.querySelector('.d3-mini-kpi-wrap'));
        if (!hasMini) {
          const plain = String(bEl.textContent || '').trim();
          bEl.dataset.d3RawBadge = plain;
        }
        const rawBadge = String(bEl.dataset.d3RawBadge || '').trim();
        if (isD3) {
          if (!rawBadge) {
            if (hasMini) bEl.textContent = '';
            return;
          }
          const miniHtml = buildD3MiniKpiHtmlFromRawBadge(rawBadge);
          if (miniHtml) {
            if (!hasMini || bEl.dataset.d3RenderedRaw !== rawBadge) {
              bEl.innerHTML = miniHtml;
              bEl.dataset.d3RenderedRaw = rawBadge;
            }
          } else if (hasMini) {
            bEl.textContent = rawBadge;
            delete bEl.dataset.d3RenderedRaw;
          }
        } else if (hasMini) {
          bEl.textContent = rawBadge;
          delete bEl.dataset.d3RenderedRaw;
        }
      });
    } finally {
      _d3EditorialObservers.forEach(o => { try { o.takeRecords(); } catch (e) {} });
      _syncingD3EditorialDom = false;
    }
  }
  window.__syncDesign3EditorialDom = syncDesign3EditorialDom;

  const _d3EditorialObservers = [];
  function formatSingleD3BadgeSync(bEl) {
    if (_syncingD3EditorialDom || !bEl) return;
    _syncingD3EditorialDom = true;
    try {
      const isD3 = getActiveDesignMode() === '3';
      const hasMini = Boolean(bEl.querySelector('.d3-mini-kpi-wrap'));
      if (!hasMini) {
        bEl.dataset.d3RawBadge = String(bEl.textContent || '').trim();
      }
      const rawBadge = String(bEl.dataset.d3RawBadge || '').trim();
      if (isD3) {
        if (!rawBadge) {
          if (hasMini) bEl.textContent = '';
        } else {
          const miniHtml = buildD3MiniKpiHtmlFromRawBadge(rawBadge);
          if (miniHtml && (!hasMini || bEl.dataset.d3RenderedRaw !== rawBadge)) {
            bEl.innerHTML = miniHtml;
            bEl.dataset.d3RenderedRaw = rawBadge;
          }
        }
      } else if (hasMini) {
        bEl.textContent = rawBadge;
        delete bEl.dataset.d3RenderedRaw;
      }
    } finally {
      if (bEl.__v328BadgeObs) { try { bEl.__v328BadgeObs.takeRecords(); } catch (e) {} }
      _syncingD3EditorialDom = false;
    }
  }

  function installDesign3EditorialObservers() {
    if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return;
    let microQueued = false;
    const scheduleFastHdrSync = () => {
      if (_syncingD3EditorialDom || microQueued) return;
      microQueued = true;
      const run = () => {
        microQueued = false;
        syncDesign3EditorialDom();
      };
      if (typeof queueMicrotask === 'function') queueMicrotask(run);
      else Promise.resolve().then(run);
    };

    // main全体の広域characterData監視は廃止し、対象要素（タイトル・対象年・各グラフ集計バッジ）のみをピンポイント即時同期 (v328)
    ['reportTitle', 'yearFilterBtnText'].forEach(id => {
      const el = domEl(id);
      if (el && !el.__v328HdrObserved) {
        el.__v328HdrObserved = true;
        const obs = new MutationObserver(scheduleFastHdrSync);
        obs.observe(el, { childList: true, characterData: true, subtree: true });
        _d3EditorialObservers.push(obs);
      }
    });

    document.querySelectorAll('main span.chart-sum-badge').forEach(bEl => {
      if (!bEl.__v328BadgeObserved) {
        bEl.__v328BadgeObserved = true;
        const obs = new MutationObserver(() => formatSingleD3BadgeSync(bEl));
        obs.observe(bEl, { childList: true, characterData: true });
        bEl.__v328BadgeObs = obs;
        _d3EditorialObservers.push(obs);
      }
    });
    syncDesign3EditorialDom();
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', installDesign3EditorialObservers, { once: true });
    } else {
      setTimeout(installDesign3EditorialObservers, 0);
    }
  }

  function wrapHoursChartTooltipToFixed1(config) {
    if (!config) return;
    config.options = config.options || {};
    config.options.plugins = config.options.plugins || {};
    config.options.plugins.tooltip = config.options.plugins.tooltip || {};
    config.options.plugins.tooltip.callbacks = config.options.plugins.tooltip.callbacks || {};
    const cbs = config.options.plugins.tooltip.callbacks;
    if (cbs.label && cbs.label.__v248Fixed1Wrapped) return;
    const origLbl = typeof cbs.label === 'function' ? cbs.label : null;
    const wrappedLbl = function (ctx) {
      if (origLbl) {
        const out = origLbl.apply(this, arguments);
        if (typeof out === 'string') {
          return out.replace(/(\d+\.\d{2,})(\s*h|\s*時間)?/g, (_, num, unit) => `${Number(num).toFixed(1)}${unit || 'h'}`);
        }
        return out;
      }
      const dsLabel = (ctx && ctx.dataset && ctx.dataset.label) ? `${ctx.dataset.label}: ` : '';
      const rawV = ctx && ctx.parsed && typeof ctx.parsed.y === 'number' ? ctx.parsed.y : Number(ctx && ctx.raw);
      return Number.isFinite(rawV) ? `${dsLabel}${rawV.toFixed(1)}h` : `${dsLabel}${ctx && ctx.formattedValue}`;
    };
    wrappedLbl.__v248Fixed1Wrapped = true;
    cbs.label = wrappedLbl;
  }

  // -------------------------------------------------------------------------
  // 枠の長さ別（4h~ 〜 ~30m）配信一覧モーダル ＆ 時間別グラフクリック連動 (v328)
  // - 枠の長さ別の棒グラフ（月別配信回数・月別配信時間[枠の長さ]・年間推移配信回数・構成比・ヒートマップ[枠の長さ]）
  //   をクリックした際、朝〜深夜ではなく「4h~ / 3h~ / 2h~ / 1.5h~ / 1h~ / 30m~ / ~30m」区分で一覧表を表示
  // -------------------------------------------------------------------------
  let _durModalState = {
    title: '',
    subtitle: '',
    sessions: [],
    bucketsDesc: [],
    focusBucket: '', // ジャンプ先の時間区分ラベル（'4h~' .. '~30m'）。他区分も隠さず全区分を表示
    sortMode: 'dateDesc', // 'dateDesc' | 'dateAsc' | 'durDesc' | 'durAsc'
    isHoursMode: false
  };

  function escDurModalHtml(raw) {
    if (typeof escapeHtml === 'function') return escapeHtml(raw);
    return String(raw == null ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDurModalSecHMS(secVal) {
    if (typeof formatSecondsHMS === 'function') {
      return formatSecondsHMS(secVal);
    }
    const tot = Math.max(0, Math.round(Number(secVal) || 0));
    const h = Math.floor(tot / 3600);
    const m = Math.floor((tot % 3600) / 60);
    const s = tot % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function describeDurationBucketRangeJa(minSec, maxSec) {
    const fmtCompact = (sec) => {
      const m = Math.round(sec / 60);
      if (m < 60) return { val: `${m}`, unit: '分' };
      const h = m / 60;
      const hStr = Number.isInteger(h) ? String(h) : h.toFixed(1).replace(/\.0$/, '');
      return { val: hStr, unit: '時間' };
    };
    if (!Number.isFinite(maxSec)) {
      const a = fmtCompact(minSec);
      return `${a.val}${a.unit}以上`;
    }
    if ((Number(minSec) || 0) <= 0) {
      const b = fmtCompact(maxSec);
      return `${b.val}${b.unit}未満`;
    }
    const a = fmtCompact(minSec);
    const b = fmtCompact(maxSec);
    if (a.unit === b.unit) {
      return `${a.val}〜${b.val}${b.unit}`;
    }
    return `${a.val}${a.unit}〜${b.val}${b.unit}`;
  }

  function getOrderedDurationBucketsDesc() {
    const asc = resolveUnifiedStreamDurationBuckets();
    return asc.slice().reverse().map(b => ({
      ...b,
      rangeDesc: describeDurationBucketRangeJa(b.minSec, b.maxSec)
    }));
  }

  function resolveBucketLabelForSec(secVal, bucketsAsc) {
    const list = Array.isArray(bucketsAsc) && bucketsAsc.length ? bucketsAsc : resolveUnifiedStreamDurationBuckets();
    const s = Math.max(0, Number(secVal) || 0);
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (s >= b.minSec && (s < b.maxSec || i === list.length - 1)) return b.label;
    }
    return list[list.length - 1].label;
  }

  function collectDurationModalSessions(yearsList, endMonthCap = 12, targetMonth = null, includeStandaloneErrorHours = false) {
    const em = Math.max(1, Math.min(12, Number(endMonthCap) || 12));
    const ys = Array.isArray(yearsList) && yearsList.length ? yearsList : [new Date().getFullYear()];
    const bucketsAsc = resolveUnifiedStreamDurationBuckets();
    const out = [];

    const rawAll = (typeof appData === 'object' && appData && Array.isArray(appData.streams))
      ? (_savedRawStreamsForLinkMask || appData.streams)
      : [];
    const linkIdCounts = new Map();
    rawAll.forEach(rs => {
      if (!rs) return;
      const lid = String(rs.linkId || '').trim();
      if (lid) linkIdCounts.set(lid, (linkIdCounts.get(lid) || 0) + 1);
    });

    ys.forEach(yr => {
      const merged = runUnmaskedRawStreams(() => collectMergedStreamsForPeriod(yr, em), null, []);
      merged.forEach(sess => {
        if (targetMonth !== null && Number(sess.month) !== Number(targetMonth)) return;
        out.push({
          ...sess,
          isErrorOnly: false,
          bucketLabel: resolveBucketLabelForSec(sess.seconds, bucketsAsc)
        });
      });

      if (includeStandaloneErrorHours) {
        rawAll.forEach(es => {
          if (!es || !es.isError || es.isExcluded) return;
          if (Number(es.year) !== yr || Number(es.month) < 1 || Number(es.month) > em) return;
          if (targetMonth !== null && Number(es.month) !== Number(targetMonth)) return;
          const lid = String(es.linkId || '').trim();
          if (lid && (linkIdCounts.get(lid) || 0) >= 2) return;
          const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(es) : Math.round((Number(es.hours) || 0) * 3600);
          if (sec <= 0) return;
          const cleanTags = Array.from(new Set((Array.isArray(es.tags) ? es.tags : []).map(cleanOneLine).filter(Boolean)));
          out.push({
            uid: es._uid || '',
            raw: es,
            year: Number(es.year),
            month: Number(es.month),
            day: Number(es.day) || 1,
            dateStr: String(es.dateStr || ''),
            sortKey: String(es.sortKey || ''),
            title: cleanOneLine(es.title || '(無題)'),
            seconds: sec,
            tags: cleanTags.length ? cleanTags : ['雑談'],
            partners: splitCleanPersons(es.collab),
            thumbSrc: resolveRecordThumbSrc('stream', es),
            thumbPos: es.thumbPos || '50% 50%',
            isLinked: false,
            isErrorOnly: true,
            bucketLabel: resolveBucketLabelForSec(sec, bucketsAsc)
          });
        });
      }
    });

    return out;
  }

  function convertArbitraryStreamArrayToDurationSessions(rawItems) {
    if (!Array.isArray(rawItems) || !rawItems.length) return [];
    const bucketsAsc = resolveUnifiedStreamDurationBuckets();
    const byLink = new Map();
    const singles = [];

    rawItems.forEach(it => {
      if (!it || typeof it !== 'object' || it.isExcluded) return;
      const lid = String(it.linkId || '').trim();
      if (lid) {
        if (!byLink.has(lid)) byLink.set(lid, []);
        byLink.get(lid).push(it);
      } else {
        singles.push(it);
      }
    });

    const out = [];
    const seenUids = new Set();

    byLink.forEach((grpParts, lid) => {
      const fullGrp = (typeof appData === 'object' && appData && Array.isArray(appData.streams))
        ? (_savedRawStreamsForLinkMask || appData.streams).filter(s => s && !s.isExcluded && String(s.linkId || '').trim() === lid)
        : grpParts;
      const sorted = (fullGrp.length >= 2 ? fullGrp : grpParts)
        .slice()
        .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
      const active = sorted.filter(p => !p.isError);
      const prim = active[0] || sorted[0];
      if (!prim) return;
      if (prim._uid && seenUids.has(prim._uid)) return;
      if (prim._uid) seenUids.add(prim._uid);
      const totSec = sorted.reduce((acc, p) => acc + (typeof getStreamSeconds === 'function' ? getStreamSeconds(p) : Math.round((Number(p.hours) || 0) * 3600)), 0);
      const thumbPart = active.find(p => String(p.thumb || '').trim()) || sorted.find(p => String(p.thumb || '').trim()) || prim;
      const unionTags = Array.from(new Set(active.flatMap(p => Array.isArray(p.tags) ? p.tags : []).map(cleanOneLine).filter(Boolean)));
      const unionPartners = Array.from(new Set(active.flatMap(p => splitCleanPersons(p.collab))));
      const linkedParts = sorted.map((p, pIdx) => ({
        uid: p._uid || '',
        index: pIdx + 1,
        isPrimary: p === prim,
        title: cleanOneLine(p.title || '(無題)'),
        dateStr: String(p.dateStr || ''),
        sortKey: String(p.sortKey || '')
      }));
      out.push({
        uid: prim._uid || '',
        raw: prim,
        year: Number(prim.year),
        month: Number(prim.month),
        day: Number(prim.day) || 1,
        dateStr: String(prim.dateStr || ''),
        sortKey: String(prim.sortKey || ''),
        title: cleanOneLine(prim.title || '(無題)'),
        seconds: totSec,
        tags: unionTags.length ? unionTags : ['雑談'],
        partners: unionPartners,
        thumbSrc: resolveRecordThumbSrc('stream', thumbPart),
        thumbPos: thumbPart.thumbPos || prim.thumbPos || '50% 50%',
        isLinked: sorted.length >= 2,
        linkedParts,
        isErrorOnly: !active.length,
        bucketLabel: resolveBucketLabelForSec(totSec, bucketsAsc)
      });
    });

    singles.forEach(s => {
      if (s._uid && seenUids.has(s._uid)) return;
      if (s._uid) seenUids.add(s._uid);
      const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(s) : Math.round((Number(s.hours) || 0) * 3600);
      const cleanTags = Array.from(new Set((Array.isArray(s.tags) ? s.tags : []).map(cleanOneLine).filter(Boolean)));
      out.push({
        uid: s._uid || '',
        raw: s,
        year: Number(s.year),
        month: Number(s.month),
        day: Number(s.day) || 1,
        dateStr: String(s.dateStr || ''),
        sortKey: String(s.sortKey || ''),
        title: cleanOneLine(s.title || '(無題)'),
        seconds: sec,
        tags: cleanTags.length ? cleanTags : ['雑談'],
        partners: splitCleanPersons(s.collab),
        thumbSrc: resolveRecordThumbSrc('stream', s),
        thumbPos: s.thumbPos || '50% 50%',
        isLinked: false,
        linkedParts: [],
        isErrorOnly: !!s.isError,
        bucketLabel: resolveBucketLabelForSec(sec, bucketsAsc)
      });
    });

    return out;
  }

  function buildDurationModalPeriodPrefix(yearsList, targetMonth, capMonth) {
    const ys = Array.isArray(yearsList) && yearsList.length ? yearsList : [new Date().getFullYear()];
    let yrStr = '';
    if (typeof isAllYearsSelected === 'function' && isAllYearsSelected() && ys.length > 1) {
      yrStr = '全期間';
    } else if (ys.length === 1) {
      yrStr = `${ys[0]}年`;
    } else if (ys.length <= 3) {
      yrStr = `${ys.join('・')}年`;
    } else {
      yrStr = `${ys.length}か年`;
    }
    if (targetMonth !== null && Number.isFinite(Number(targetMonth))) {
      return ys.length === 1 ? `${ys[0]}年${Number(targetMonth)}月` : `${yrStr} ${Number(targetMonth)}月`;
    }
    if (capMonth && capMonth < 12) {
      return `${yrStr}(1〜${capMonth}月)`;
    }
    return yrStr;
  }

  function buildStreamSetlistLookupForModal() {
    const slRows = (typeof appData === 'object' && appData && Array.isArray(appData.setlist))
      ? appData.setlist
      : [];
    const normT = (raw) => cleanOneLine(raw || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s\u3000・･,，、.．~〜!！?？"'”’\-ー_()/／\\【】\[\]「」『』…↗]+/g, '');
    const extractDay8 = (dateStr, sortKey) => {
      const sk = String(sortKey || '');
      if (/^\d{8}/.test(sk)) return sk.slice(0, 8);
      const m = String(dateStr || '').match(/(20\d{2})[\/\-年](\d{1,2})[\/\-月](\d{1,2})/);
      if (m) return `${m[1]}${String(Number(m[2])).padStart(2, '0')}${String(Number(m[3])).padStart(2, '0')}`;
      return '';
    };

    const byUid = new Map();
    const byDayTitle = new Map();
    const byDayInfo = new Map();

    slRows.forEach(r => {
      if (!r) return;
      if (typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : !!(r.isExcluded || r.isNotSung)) return;
      if (isLiveSetlistRowType(r.type)) return;
      const sUid = String(r.streamUid || r.streamId || '').trim();
      if (sUid) {
        byUid.set(sUid, (byUid.get(sUid) || 0) + 1);
      }
      const d8 = extractDay8(r.dateStr, r.sortKey);
      if (!d8) return;
      const nt = normT(r.streamTitle);
      if (nt) {
        const key = `${d8}__${nt}`;
        byDayTitle.set(key, (byDayTitle.get(key) || 0) + 1);
      }
      if (!byDayInfo.has(d8)) {
        byDayInfo.set(d8, { total: 0, titles: new Set() });
      }
      const inf = byDayInfo.get(d8);
      inf.total += 1;
      if (nt) inf.titles.add(nt);
    });

    return function resolveForSession(sess) {
      if (!sess) return { count: 0, uid: '' };
      const candidates = [];
      if (Array.isArray(sess.linkedParts) && sess.linkedParts.length) {
        sess.linkedParts.forEach(lp => {
          candidates.push({ uid: lp.uid || sess.uid || '', dateStr: lp.dateStr || sess.dateStr, sortKey: lp.sortKey || sess.sortKey, title: lp.title || sess.title });
        });
      } else {
        candidates.push({ uid: sess.uid || '', dateStr: sess.dateStr, sortKey: sess.sortKey, title: sess.title });
      }

      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (c.uid && byUid.has(c.uid)) {
          return { count: byUid.get(c.uid), uid: c.uid };
        }
      }
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const d8 = extractDay8(c.dateStr, c.sortKey);
        const nt = normT(c.title);
        if (d8 && nt && byDayTitle.has(`${d8}__${nt}`)) {
          return { count: byDayTitle.get(`${d8}__${nt}`), uid: c.uid || sess.uid || '' };
        }
      }
      const hasSingingTag = Array.isArray(sess.tags) && sess.tags.some(t => /歌枠|カラオケ|弾き語り/.test(String(t || '')));
      if (hasSingingTag) {
        const d8 = extractDay8(sess.dateStr, sess.sortKey);
        const inf = d8 ? byDayInfo.get(d8) : null;
        if (inf && inf.total > 0 && inf.titles.size <= 1) {
          return { count: inf.total, uid: sess.uid || '' };
        }
      }
      return { count: 0, uid: sess.uid || '' };
    };
  }

  function renderDurationModalInnerHtml() {
    const isDark = typeof isDarkMode === 'function' ? isDarkMode() : isCurrentThemeDark();
    const allSess = _durModalState.sessions || [];
    const bucketsDesc = _durModalState.bucketsDesc.length ? _durModalState.bucketsDesc : getOrderedDurationBucketsDesc();
    const curFocus = _durModalState.focusBucket || '';
    const sortMode = _durModalState.sortMode || 'dateDesc';
    const resolveSetlistForSess = buildStreamSetlistLookupForModal();

    const grouped = new Map();
    bucketsDesc.forEach(b => grouped.set(b.label, []));
    allSess.forEach((sess, idx) => {
      const itemWithIdx = { sess, idx };
      if (!grouped.has(sess.bucketLabel)) grouped.set(sess.bucketLabel, []);
      grouped.get(sess.bucketLabel).push(itemWithIdx);
    });

    const activeBuckets = bucketsDesc.filter(b => (grouped.get(b.label) || []).length > 0);
    const totalCount = allSess.filter(s => !s.isErrorOnly).length || allSess.length;
    const totalSec = allSess.reduce((acc, s) => acc + (Number(s.seconds) || 0), 0);

    const sortEntries = (arr) => {
      const copy = arr.slice();
      if (sortMode === 'durDesc') {
        copy.sort((a, b) => (b.sess.seconds - a.sess.seconds) || String(b.sess.sortKey || '').localeCompare(String(a.sess.sortKey || '')));
      } else if (sortMode === 'durAsc') {
        copy.sort((a, b) => (a.sess.seconds - b.sess.seconds) || String(a.sess.sortKey || '').localeCompare(String(b.sess.sortKey || '')));
      } else if (sortMode === 'dateAsc') {
        copy.sort((a, b) => String(a.sess.sortKey || '').localeCompare(String(b.sess.sortKey || '')));
      } else {
        copy.sort((a, b) => String(b.sess.sortKey || '').localeCompare(String(a.sess.sortKey || '')));
      }
      return copy;
    };

    const isDateSort = sortMode === 'dateDesc' || sortMode === 'dateAsc';
    const isDurSort = sortMode === 'durDesc' || sortMode === 'durAsc';
    const dateArrow = sortMode === 'dateAsc' ? '↑' : '↓';
    const durArrow = sortMode === 'durAsc' ? '↑' : '↓';

    // 2区分以上ある場合は全デザイン共通でデザイン1と同一の「四角スウォッチ＋色文字＋件数/時間＋選択2pxカラー下線」形式で上部に固定表示 (v328)
    const curDesignForModal = getActiveDesignMode();
    const jumpBarHtml = activeBuckets.length >= 2
      ? `<div class="modal-sticky-jump-bar flex flex-wrap items-center gap-2 sec-divider-b">` +
          `<div class="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">` +
            activeBuckets.map(b => {
              const bucketEntries = grouped.get(b.label) || [];
              const cnt = bucketEntries.length;
              const secSumB = bucketEntries.reduce((acc, e) => acc + (Number(e.sess.seconds) || 0), 0);
              const hrs1B = (secSumB / 3600).toFixed(1);
              const metaDisp = `${cnt}回 / ${hrs1B}h`;
              const rawDurHex = resolveCanonicalDurationBucketColor(b.minSec, isDark);
              const bHex = curDesignForModal === '4'
                ? tuneResultHexForDesign4Pastel(rawDurHex, isDark)
                : (curDesignForModal === '3'
                    ? tuneResultHexForDesign3(rawDurHex, isDark)
                    : (curDesignForModal === '2'
                        ? tuneResultHexForDesign2Mono(rawDurHex, isDark)
                        : rawDurHex));
              const isFocused = curFocus === b.label;
              const lblHex = (!isDark && b.minSec >= 7200 && b.minSec < 10800) ? '#b98932' : bHex;
              const lineStyle = `background:transparent;border-top:none;border-left:none;border-right:none;border-radius:0;box-shadow:none;border-bottom:2px solid ${isFocused ? bHex : 'transparent'};`;
              return `<button type="button" data-dur-jump-pill="${escDurModalHtml(b.label)}" data-dur-pill-hex="${escDurModalHtml(bHex)}" data-jump-focused="${isFocused ? '1' : '0'}" onclick="__jumpToDurModalBucket('${escDurModalHtml(b.label)}')" class="modal-d1-line-jump-btn inline-flex items-center gap-1.5 px-1 py-0.5 text-[11.5px] font-bold transition cursor-pointer" style="${lineStyle}" title="${escDurModalHtml(b.label)} (${escDurModalHtml(b.rangeDesc)}) の位置へ移動">` +
                `<span class="modal-d1-line-swatch w-2.5 h-2.5 rounded-[2px] shrink-0" style="background-color:${bHex};"></span>` +
                `<span style="color:${lblHex};">${escDurModalHtml(b.label)}</span>` +
                `<span class="font-mono font-semibold text-[11px] text-slate-500 dark:text-slate-400">${escDurModalHtml(metaDisp)}</span>` +
              `</button>`;
            }).join('') +
          `</div>` +
        `</div>`
      : '';

    // 常に全時間区分を表示（時間帯別・種別別モーダルと同じく、紫枠ハイライトなしで対象区分へスクロール移動）
    const sectionsHtml = activeBuckets.map(b => {
      const entries = sortEntries(grouped.get(b.label) || []);
      if (!entries.length) return '';
      const rawSecHex = resolveCanonicalDurationBucketColor(b.minSec, isDark);
      const bHex = curDesignForModal === '4' ? tuneResultHexForDesign4Pastel(rawSecHex, isDark) : rawSecHex;
      const secSum = entries.reduce((acc, e) => acc + (Number(e.sess.seconds) || 0), 0);
      const hrs1 = (secSum / 3600).toFixed(1);
      const pct = _durModalState.isHoursMode
        ? (totalSec > 0 ? Math.round((secSum / totalSec) * 100) : 0)
        : (totalCount > 0 ? Math.round((entries.length / totalCount) * 100) : 0);
      const hasAnyThumb = entries.some(e => Boolean(e.sess.thumbSrc));

      const rowsHtml = entries.map(({ sess, idx }) => {
        let dtHtml = escDurModalHtml(sess.dateStr);
        if (typeof renderModalTwoLineDateTimeHtml === 'function') {
          try { dtHtml = renderModalTwoLineDateTimeHtml(sess.dateStr); } catch (e) {}
        }
        let innerThumbHtml = '';
        if (sess.thumbSrc) {
          if (typeof renderStreamThumbHtml === 'function') {
            try { innerThumbHtml = renderStreamThumbHtml(sess.thumbSrc, sess.title, sess.thumbPos, sess.uid); } catch (e) {}
          }
          if (!innerThumbHtml) {
            innerThumbHtml = `<div class="modal-thumb-sharp w-20 aspect-video bg-slate-100 overflow-hidden shrink-0"><img src="${escDurModalHtml(sess.thumbSrc)}" alt="${escDurModalHtml(sess.title)}" loading="lazy" class="w-full h-full object-cover" /></div>`;
          }
        }
        const thumbCell = hasAnyThumb
          ? `<td class="py-1.5 px-2 w-24 whitespace-nowrap">${innerThumbHtml}</td>`
          : '';
        const tagsHtml = (sess.tags || ['雑談']).slice(0, 3).map(tg => {
          const tCol = resolveStreamTagColor(tg, isDark);
          if (typeof renderColoredBadge === 'function') {
            try { return renderColoredBadge(tg, tCol); } catch (e) {}
          }
          return `<span class="px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold" style="background-color:${hexToRgbaSafe(tCol, 0.15)};color:${tCol};">${escDurModalHtml(tg)}</span>`;
        }).join(' ');
        let colBadge = '';
        if (sess.partners && sess.partners.length && typeof renderCollabPartnerBadge === 'function') {
          try { colBadge = renderCollabPartnerBadge(sess.partners.join(', ')); } catch (e) {}
        }
        let linkBadge = '';
        if (sess.isLinked && sess.raw && typeof window.renderStreamLinkBadge === 'function') {
          try { linkBadge = window.renderStreamLinkBadge(sess.raw, true); } catch (e) {}
        }
        const errBadge = sess.isErrorOnly
          ? `<span class="px-1.5 py-0.5 rounded-[3px] bg-amber-50 text-amber-700 border border-amber-200/80 text-[10px] font-bold">時間のみ集計</span>`
          : '';

        const slInfo = resolveSetlistForSess(sess);
        const setlistCellHtml = (slInfo.count > 0 && slInfo.uid)
          ? `<button type="button" onclick="event.stopPropagation(); if (typeof openStreamSetlistModal === 'function') openStreamSetlistModal('${escDurModalHtml(slInfo.uid)}');" class="ev-setlist-btn inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold transition cursor-pointer"><span>♪</span><span>${slInfo.count}曲</span></button>`
          : `<span class="text-slate-300">-</span>`;

        const subBadgesRow = (errBadge || colBadge || linkBadge)
          ? `<div class="flex items-center gap-1.5 flex-wrap mt-0.5">${errBadge}${colBadge}${linkBadge}</div>`
          : '';

        return `<tr onclick="__openDurModalStreamItem(${idx})" class="hover:bg-purple-50/40 cursor-pointer">` +
          thumbCell +
          `<td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${dtHtml}</td>` +
          `<td class="py-1.5 px-2 detail-title-cell">` +
            `<span class="font-bold text-slate-800 detail-title-clamp" title="${escDurModalHtml(sess.title)}">${escDurModalHtml(sess.title)}</span>` +
            subBadgesRow +
          `</td>` +
          `<td class="py-1.5 px-2 whitespace-nowrap"><div class="flex items-center gap-1 flex-wrap">${tagsHtml}</div></td>` +
          `<td class="py-1.5 px-2 text-center whitespace-nowrap">${setlistCellHtml}</td>` +
          `<td class="py-1.5 px-2 font-mono font-bold text-right text-slate-700 whitespace-nowrap">${escDurModalHtml(formatDurModalSecHMS(sess.seconds))}</td>` +
        `</tr>`;
      }).join('');

      return `<div class="space-y-1" data-dur-group-bucket="${escDurModalHtml(b.label)}">` +
        `<div class="flex items-center gap-2 pb-0.5">` +
          `<span class="inline-block w-1 h-3.5 rounded-full shrink-0" style="background-color:${bHex};"></span>` +
          `<span class="text-xs font-bold text-slate-800">${escDurModalHtml(b.label)} <span class="font-semibold text-slate-500">(${escDurModalHtml(b.rangeDesc)})</span></span>` +
        `</div>` +
        `<div class="sec-table-wrap overflow-x-auto custom-scroll">` +
          `<table class="detail-modal-table w-full text-left" data-has-thumbs="1">` +
            `<thead class="bg-purple-50 text-purple-950 whitespace-nowrap">` +
              `<tr>` +
                `${hasAnyThumb ? '<th class="py-1.5 px-2 w-24"></th>' : ''}` +
                `<th onclick="__toggleDurModalHeaderSort('date')" class="py-1.5 px-2 cursor-pointer select-none" title="クリックして日時順を切り替え">日時 ${isDateSort ? dateArrow : ''}</th>` +
                `<th class="py-1.5 px-2">タイトル</th>` +
                `<th class="py-1.5 px-2">タグ</th>` +
                `<th class="py-1.5 px-2 text-center">Setlist</th>` +
                `<th onclick="__toggleDurModalHeaderSort('dur')" class="py-1.5 px-2 text-right cursor-pointer select-none" title="クリックして配信時間順を切り替え">時間 ${isDurSort ? durArrow : ''}</th>` +
              `</tr>` +
            `</thead>` +
            `<tbody class="divide-y divide-slate-100">${rowsHtml}</tbody>` +
          `</table>` +
        `</div>` +
      `</div>`;
    }).filter(Boolean).join('');

    return `<div class="space-y-2.5">` +
      jumpBarHtml +
      (sectionsHtml || `<div class="py-8 text-center text-xs text-slate-400">該当する配信枠がありません</div>`) +
    `</div>`;
  }

  function scrollDurationModalToBucket(bucketLbl, smooth = false) {
    const bodyEl = domEl('detailModalBody');
    if (!bodyEl) return false;
    if (!bucketLbl || bucketLbl === 'all') {
      bodyEl.scrollTop = 0;
      return true;
    }
    const targetEl = Array.from(bodyEl.querySelectorAll('[data-dur-group-bucket]'))
      .find(el => el.getAttribute('data-dur-group-bucket') === bucketLbl);
    if (!targetEl) return false;

    const bodyRect = bodyEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    let nextTop = 0;
    if (bodyRect.height > 0 && bodyEl.clientHeight > 0) {
      // モーダルオープン時の scale(0.985 -> 1) アニメーション中でも座標誤差が出ないようスケール比で補正
      const scaleY = bodyRect.height / bodyEl.clientHeight || 1;
      const stickyJump = bodyEl.querySelector('.modal-sticky-jump-bar');
      const jumpH = stickyJump ? (stickyJump.offsetHeight || 0) : 0;
      nextTop = Math.max(0, bodyEl.scrollTop + ((targetRect.top - bodyRect.top) / scaleY) - jumpH - 6);
    } else {
      let cur = targetEl;
      let acc = 0;
      while (cur && cur !== bodyEl) {
        acc += cur.offsetTop || 0;
        cur = cur.offsetParent;
      }
      nextTop = Math.max(0, acc - 4);
    }
    if (smooth && typeof bodyEl.scrollTo === 'function') {
      bodyEl.scrollTo({ top: nextTop, behavior: 'smooth' });
    } else {
      bodyEl.scrollTop = nextTop;
    }
    return true;
  }

  function refreshDurationModalBodyInPlace(preserveScroll = true) {
    const bodyEl = domEl('detailModalBody');
    if (!bodyEl) return;
    const prevTop = bodyEl.scrollTop;
    bodyEl.innerHTML = renderDurationModalInnerHtml();
    if (typeof window.__refreshGroupedModalJumpBadges === 'function') {
      try { window.__refreshGroupedModalJumpBadges(); } catch (e) {}
    }
    if (preserveScroll) {
      bodyEl.scrollTop = prevTop;
    }
  }

  window.__jumpToDurModalBucket = function (bucketLbl) {
    const lbl = (!bucketLbl || bucketLbl === 'all') ? '' : String(bucketLbl);
    _durModalState.focusBucket = lbl;
    refreshDurationModalBodyInPlace(true);
    scrollDurationModalToBucket(lbl || 'all', true);
  };

  window.__setDurModalBucketFilter = window.__jumpToDurModalBucket;
  window.__refreshDurationModalIfOpen = function () {
    const mEl = domEl('detailModal');
    const bEl = domEl('detailModalBody');
    if (mEl && !mEl.classList.contains('hidden') && mEl.querySelector('[data-dur-jump-pill]')) {
      refreshDurationModalBodyInPlace(true);
      if (typeof window.__syncDesign2InlineColors === 'function' && (getActiveDesignMode() === '2' || getActiveDesignMode() === '4')) {
        try { window.__syncDesign2InlineColors(); } catch (e) {}
      }
    }
  };

  window.__toggleDurModalHeaderSort = function (colKind) {
    const cur = _durModalState.sortMode || 'dateDesc';
    if (colKind === 'dur') {
      _durModalState.sortMode = cur === 'durDesc' ? 'durAsc' : 'durDesc';
    } else {
      _durModalState.sortMode = cur === 'dateDesc' ? 'dateAsc' : 'dateDesc';
    }
    refreshDurationModalBodyInPlace(true);
  };

  window.__setDurModalSortMode = function (nextSort) {
    _durModalState.sortMode = String(nextSort || 'dateDesc');
    refreshDurationModalBodyInPlace(true);
  };

  window.__openDurModalStreamItem = function (idx) {
    const sess = _durModalState.sessions && _durModalState.sessions[idx];
    if (!sess) return;
    if (sess.uid && typeof window.openSingleStreamModal === 'function') {
      window.openSingleStreamModal(sess.uid);
    } else if (sess.raw && typeof window.openDirectRecordDetail === 'function') {
      window.openDirectRecordDetail('stream', sess.raw);
    }
  };

  function openStreamDurationGroupedModal(opts) {
    const sessions = Array.isArray(opts && opts.sessions) ? opts.sessions : [];
    if (!sessions.length) return false;

    const bucketsDesc = getOrderedDurationBucketsDesc();
    const activeBucketCount = new Set(sessions.map(s => s.bucketLabel)).size;
    const validCount = sessions.filter(s => !s.isErrorOnly).length || sessions.length;
    const totSec = sessions.reduce((acc, s) => acc + (Number(s.seconds) || 0), 0);
    const avgSec = validCount > 0 ? Math.round(totSec / validCount) : 0;
    const hrs1 = (totSec / 3600).toFixed(1);

    const rawFocus = String((opts && (opts.focusBucket || opts.initialFilter)) || '');
    const explicitFocus = (rawFocus && rawFocus !== 'all' && bucketsDesc.some(b => b.label === rawFocus))
      ? rawFocus
      : '';
    const firstPresentBucket = (bucketsDesc.find(b => sessions.some(s => s.bucketLabel === b.label)) || {}).label || '';
    const focusBucket = explicitFocus || firstPresentBucket;

    _durModalState = {
      title: String((opts && opts.title) || '配信一覧（枠の長さ別）'),
      subtitle: '',
      sessions,
      bucketsDesc,
      focusBucket,
      sortMode: 'dateDesc',
      isHoursMode: Boolean(opts && opts.isHoursMode)
    };

    const bodyHtml = renderDurationModalInnerHtml();
    markDurationModalOpenedNow();

    if (typeof window.openDetailModal === 'function') {
      window.openDetailModal(_durModalState.title, _durModalState.subtitle, bodyHtml);
    }
    const modalEl = domEl('detailModal');
    if (modalEl && modalEl.classList.contains('hidden')) {
      const titleEl = domEl('detailModalTitle');
      const cntEl = domEl('detailModalCount');
      const bodyEl = domEl('detailModalBody');
      if (titleEl) titleEl.textContent = _durModalState.title;
      if (cntEl) cntEl.textContent = _durModalState.subtitle;
      if (bodyEl) bodyEl.innerHTML = bodyHtml;
      modalEl.classList.remove('hidden');
    }

    if (explicitFocus) {
      scrollDurationModalToBucket(explicitFocus, false);
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => scrollDurationModalToBucket(focusBucket, false));
      }
      setTimeout(() => scrollDurationModalToBucket(focusBucket, false), 45);
    } else {
      const bodyEl = domEl('detailModalBody');
      if (bodyEl) bodyEl.scrollTop = 0;
    }
    return true;
  }

  let _lastDurModalOpenedAt = 0;
  let _modalOpenedDuringClickProbe = false;

  function markDurationModalOpenedNow() {
    _lastDurModalOpenedAt = Date.now();
    _modalOpenedDuringClickProbe = true;
  }

  function resolveLiveChartInstance(chartArg, thisCtx, key, canvasId) {
    if (chartArg && chartArg.data && typeof chartArg.getElementsAtEventForMode === 'function') return chartArg;
    if (thisCtx && thisCtx.data && typeof thisCtx.getElementsAtEventForMode === 'function') return thisCtx;
    const cvEl = domEl(canvasId);
    if (typeof Chart !== 'undefined' && Chart && typeof Chart.getChart === 'function') {
      const byCv = (cvEl && Chart.getChart(cvEl)) || Chart.getChart(canvasId);
      if (byCv && byCv.data) return byCv;
    }
    if (typeof chartInstances === 'object' && chartInstances) {
      if (key && chartInstances[key] && chartInstances[key].data) return chartInstances[key];
      if (canvasId && chartInstances[canvasId] && chartInstances[canvasId].data) return chartInstances[canvasId];
    }
    return (chartArg && chartArg.data) ? chartArg : ((thisCtx && thisCtx.data) ? thisCtx : null);
  }

  function findCanonicalBucketForRange(parsedRng) {
    if (!parsedRng) return null;
    const bucketsDesc = getOrderedDurationBucketsDesc();
    const exact = bucketsDesc.find(b => Math.abs((Number(b.minSec) || 0) - (Number(parsedRng.minSec) || 0)) < 60);
    if (exact) return exact;
    const midSec = Number.isFinite(parsedRng.maxSec)
      ? ((parsedRng.minSec + parsedRng.maxSec) / 2)
      : (parsedRng.minSec + 60);
    for (let i = 0; i < bucketsDesc.length; i++) {
      const b = bucketsDesc[i];
      if (midSec >= b.minSec && midSec < b.maxSec) return b;
    }
    return null;
  }

  function handleDurationChartInteraction(key, canvasId, chartInst, nativeEv, eventLike, activeElements, origClickFn, origArgs, origThis) {
    if (!chartInst || !chartInst.data) return false;
    if (Date.now() - _lastDurModalOpenedAt < 180) return true;

    const cType = String((chartInst.config && chartInst.config.type) || '').toLowerCase();
    const labels = Array.isArray(chartInst.data.labels) ? chartInst.data.labels : [];
    const dss = Array.isArray(chartInst.data.datasets) ? chartInst.data.datasets : [];

    // A) ドーナツ・円グラフ（構成比が「枠の長さ」表示の時）
    if (cType === 'doughnut' || cType === 'pie') {
      const hasDurSliceLabels = labels.length > 0 && labels.some(l => Boolean(parseDurationLabelRangeSec(l)));
      if (!hasDurSliceLabels) return false;

      let hits = (nativeEv && typeof chartInst.getElementsAtEventForMode === 'function')
        ? chartInst.getElementsAtEventForMode(nativeEv, 'nearest', { intersect: true }, false)
        : activeElements;
      if ((!hits || !hits.length) && activeElements && activeElements.length) {
        hits = activeElements;
      }
      if (!hits || !hits.length) return false;

      const sliceIdx = hits[0].index;
      const rawLbl = String(labels[sliceIdx] || '').trim();
      const parsedRng = parseDurationLabelRangeSec(rawLbl);
      if (!parsedRng) {
        if (origClickFn && origArgs) origClickFn.apply(origThis, origArgs);
        return false;
      }
      const years = resolveSelectedYearsArrayForMainView();
      const capM = resolveMainViewCutoffMonth('streaming');
      const sessions = collectDurationModalSessions(years, capM, null, false);
      if (!sessions.length) return false;
      const matchedBucket = findCanonicalBucketForRange(parsedRng);
      const periodStr = buildDurationModalPeriodPrefix(years, null, capM);
      openStreamDurationGroupedModal({
        title: `${periodStr} 配信一覧（枠の長さ別）`,
        sessions,
        initialFilter: matchedBucket ? matchedBucket.label : 'all',
        isHoursMode: false
      });
      return true;
    }

    // B) 棒グラフ（データセットまたは軸ラベルが ~30m 〜 4h~ 等の枠の長さ区分になっているグラフ全般）
    const hasDurBarDss = dss.some(d => d && d.type !== 'line' && Boolean(parseDurationLabelRangeSec(d.label)));
    const hasDurAxisLabels = !hasDurBarDss && labels.length > 0 && labels.some(l => Boolean(parseDurationLabelRangeSec(l)));
    if (!hasDurBarDss && !hasDurAxisLabels) return false;

    let hit = null;
    let wasDirectSegmentHit = false;
    if (nativeEv && typeof chartInst.getElementsAtEventForMode === 'function') {
      const direct = chartInst.getElementsAtEventForMode(nativeEv, 'nearest', { intersect: true }, false);
      if (direct && direct.length > 0) {
        hit = direct[0];
        wasDirectSegmentHit = true;
      } else {
        let ex = eventLike && Number.isFinite(Number(eventLike.x)) ? Number(eventLike.x) : NaN;
        let ey = eventLike && Number.isFinite(Number(eventLike.y)) ? Number(eventLike.y) : NaN;
        if ((!Number.isFinite(ex) || !Number.isFinite(ey)) && nativeEv && chartInst.canvas && typeof chartInst.canvas.getBoundingClientRect === 'function') {
          const rect = chartInst.canvas.getBoundingClientRect();
          if (Number.isFinite(nativeEv.clientX) && Number.isFinite(nativeEv.clientY)) {
            ex = nativeEv.clientX - rect.left;
            ey = nativeEv.clientY - rect.top;
          }
        }
        const area = chartInst.chartArea;
        if (area && Number.isFinite(ex) && Number.isFinite(ey) && ex >= area.left && ex <= area.right && ey >= area.top && ey <= area.bottom) {
          const colHits = chartInst.getElementsAtEventForMode(nativeEv, 'index', { intersect: false }, false);
          if (colHits && colHits.length > 0) {
            const isHoriz = Boolean(chartInst.options && chartInst.options.indexAxis === 'y');
            const segHit = colHits.find(hItem => {
              const el = hItem && hItem.element;
              if (!el) return false;
              const dsObj = dss[hItem.datasetIndex];
              const val = dsObj && Array.isArray(dsObj.data) ? Number(dsObj.data[hItem.index]) : 0;
              if (!(val > 0)) return false;
              if (isHoriz && Number.isFinite(el.x) && Number.isFinite(el.base)) {
                return ex >= Math.min(el.x, el.base) - 2 && ex <= Math.max(el.x, el.base) + 2;
              }
              if (!isHoriz && Number.isFinite(el.y) && Number.isFinite(el.base)) {
                return ey >= Math.min(el.y, el.base) - 2 && ey <= Math.max(el.y, el.base) + 2;
              }
              return false;
            });
            if (segHit) {
              hit = segHit;
              wasDirectSegmentHit = true;
            } else {
              hit = colHits[0];
            }
          }
        }
      }
    }
    if (!hit && activeElements && activeElements.length > 0) {
      hit = activeElements[0];
      wasDirectSegmentHit = true;
    }
    if (!hit || !Number.isFinite(hit.index)) return false;

    const colIdx = hit.index;
    const clickedDs = dss[hit.datasetIndex] || null;
    const xLbl = String(labels[colIdx] || '').trim();

    if (hasDurAxisLabels) {
      const axisRng = parseDurationLabelRangeSec(xLbl);
      if (!axisRng) return false;
      const axisBucket = findCanonicalBucketForRange(axisRng);
      let years = resolveSelectedYearsArrayForMainView();
      if (clickedDs && clickedDs.label) {
        const ym = String(clickedDs.label).match(/(20\d{2})/);
        if (ym) years = [Number(ym[1])];
      }
      const ctxTab = (canvasId === 'chartStyleComparePair' || canvasId === 'chartStyleYearlyTrend') ? 'overview' : 'streaming';
      const capM = resolveMainViewCutoffMonth(ctxTab);
      const sessions = collectDurationModalSessions(years, capM, null, false);
      if (!sessions.length) return false;
      const periodStr = buildDurationModalPeriodPrefix(years, null, capM);
      openStreamDurationGroupedModal({
        title: `${periodStr} 配信一覧（枠の長さ別）`,
        sessions,
        focusBucket: axisBucket ? axisBucket.label : '',
        isHoursMode: false
      });
      return true;
    }

    const clickedSegRng = (wasDirectSegmentHit && clickedDs && clickedDs.type !== 'line')
      ? parseDurationLabelRangeSec(clickedDs.label)
      : null;
    const clickedBucket = findCanonicalBucketForRange(clickedSegRng);

    // 1) 月別棒グラフ（1月〜12月）
    const mMatch = xLbl.match(/^(\d{1,2})\s*月$/);
    if (mMatch || (labels.length === 12 && colIdx >= 0 && colIdx < 12)) {
      const targetMonth = mMatch ? Number(mMatch[1]) : (colIdx + 1);
      const ctxTab = (canvasId === 'chartOvStreams') ? 'overview' : 'streaming';
      const capM = resolveMainViewCutoffMonth(ctxTab);
      if (targetMonth < 1 || targetMonth > capM) return false;

      let years = resolveSelectedYearsArrayForMainView();
      if (clickedDs && clickedDs.type === 'line') {
        const ym = String(clickedDs.label || '').match(/(20\d{2})/);
        if (ym) years = [Number(ym[1])];
      }

      const isHoursChart = canvasId === 'chartStreamHoursMonthly';
      const sessions = collectDurationModalSessions(years, capM, targetMonth, isHoursChart);
      if (!sessions.length) return false;
      const periodStr = buildDurationModalPeriodPrefix(years, targetMonth, capM);
      openStreamDurationGroupedModal({
        title: `${periodStr} 配信一覧（枠の長さ別）`,
        sessions,
        initialFilter: clickedBucket ? clickedBucket.label : 'all',
        isHoursMode: isHoursChart
      });
      return true;
    }

    // 2) 年別・比較棒グラフ（X軸が「2025年」「2026年」等の場合）
    const yMatch = xLbl.match(/(20\d{2})/);
    if (yMatch) {
      const yr = Number(yMatch[1]);
      const capM = resolveMainViewCutoffMonth('overview');
      const sessions = collectDurationModalSessions([yr], capM, null, false);
      if (!sessions.length) return false;
      const periodStr = buildDurationModalPeriodPrefix([yr], null, capM);
      openStreamDurationGroupedModal({
        title: `${periodStr} 配信一覧（枠の長さ別）`,
        sessions,
        initialFilter: clickedBucket ? clickedBucket.label : 'all',
        isHoursMode: false
      });
      return true;
    }

    if (origClickFn && origArgs) {
      origClickFn.apply(origThis, origArgs);
    }
    return false;
  }

  function isDurationConfigApplicable(config) {
    if (!config || !config.data) return false;
    const cType = String(config.type || '').toLowerCase();
    const labels = Array.isArray(config.data.labels) ? config.data.labels : [];
    const dss = Array.isArray(config.data.datasets) ? config.data.datasets : [];
    if (cType === 'doughnut' || cType === 'pie') {
      return labels.length > 0 && labels.some(l => Boolean(parseDurationLabelRangeSec(l)));
    }
    if (dss.some(d => d && d.type !== 'line' && Boolean(parseDurationLabelRangeSec(d.label)))) {
      return true;
    }
    return labels.length > 0 && labels.some(l => Boolean(parseDurationLabelRangeSec(l)));
  }

  function bindDurationChartOnClickIfApplicable(key, canvasId, config) {
    if (!isDurationConfigApplicable(config)) return null;
    config.options = config.options || {};
    const origClick = (typeof config.options.onClick === 'function' && !config.options.onClick.__v328DurBound)
      ? config.options.onClick
      : null;
    const handler = function (event, activeElements, chart) {
      try {
        const inst = resolveLiveChartInstance(chart, this, key, canvasId);
        const nativeEv = (event && event.native) || event;
        handleDurationChartInteraction(key, canvasId, inst, nativeEv, event, activeElements, origClick, arguments, this);
      } catch (e) { console.error('[DurationChartClick]', e); }
    };
    handler.__v328DurBound = true;
    config.options.onClick = handler;
    return handler;
  }

  function attachDirectCanvasDurationFallback(key, canvasId) {
    const cvEl = domEl(canvasId);
    if (!cvEl || cvEl.__v328DurCanvasClickBound) return;
    cvEl.__v328DurCanvasClickBound = true;
    cvEl.addEventListener('click', (domEv) => {
      try {
        if (Date.now() - _lastDurModalOpenedAt < 180) return;
        const inst = resolveLiveChartInstance(null, null, key, canvasId);
        if (!inst || !isDurationConfigApplicable(inst.config || { type: inst.config?.type, data: inst.data })) return;
        handleDurationChartInteraction(key, canvasId, inst, domEv, null, null, null, null, inst);
      } catch (e) { console.error('[DurationCanvasFallback]', e); }
    });
  }

  // 配信タブ内の「構成比凡例（#legendStreamCat）」「配信ヒートマップ（#heatmapContainer）」「配信サマリー（#streamSummaryCards）」で
  // 枠ごとの時間（枠の長さ・配信時間区分・平均/最長/最短）をクリックした際も確実にモーダルを開く補完バインダ
  function syncStreamingDurationDomClickDelegation() {
    if (typeof document === 'undefined') return;

    // 1) 構成比ドーナツ横のHTML凡例リスト（#legendStreamCat）
    const legEl = domEl('legendStreamCat');
    if (legEl) {
      Array.from(legEl.children || []).forEach(rowEl => {
        if (!rowEl || rowEl.getAttribute('onclick')) return;
        const tx = String(rowEl.textContent || '').replace(/\s+/g, ' ').trim();
        const leadToken = tx.split(/\s+/)[0] || '';
        const rng = parseDurationLabelRangeSec(leadToken) || parseDurationLabelRangeSec(tx);
        if (rng) {
          rowEl.classList.add('cursor-pointer');
        }
      });
      if (!legEl.__v328DurLegendBound) {
        legEl.__v328DurLegendBound = true;
        legEl.addEventListener('click', (ev) => {
          const rowEl = ev.target && ev.target.closest ? ev.target.closest('#legendStreamCat > *') : null;
          if (!rowEl) return;
          const tx = String(rowEl.textContent || '').replace(/\s+/g, ' ').trim();
          const tokens = tx.split(/\s+/);
          let parsedRng = null;
          for (let i = 0; i < tokens.length; i++) {
            parsedRng = parseDurationLabelRangeSec(tokens[i]);
            if (parsedRng) break;
          }
          if (!parsedRng) parsedRng = parseDurationLabelRangeSec(tx);
          if (!parsedRng) return;

          const years = resolveSelectedYearsArrayForMainView();
          const capM = resolveMainViewCutoffMonth('streaming');
          const sessions = collectDurationModalSessions(years, capM, null, false);
          if (!sessions.length) return;
          ev.preventDefault();
          ev.stopPropagation();
          const matchedBucket = findCanonicalBucketForRange(parsedRng);
          const periodStr = buildDurationModalPeriodPrefix(years, null, capM);
          openStreamDurationGroupedModal({
            title: `${periodStr} 配信一覧（枠の長さ別）`,
            sessions,
            focusBucket: matchedBucket ? matchedBucket.label : '',
            isHoursMode: false
          });
        }, true);
      }
    }

    // 2) 配信ヒートマップ（#heatmapContainer）：「配信時間」軸などのセルクリック時にネイティブモーダルが開かなかった場合の確実なフォールバック
    const hmWrap = domEl('heatmapContainer');
    if (hmWrap) {
      hmWrap.querySelectorAll('.hm-val-cell:not(.heatmap-zero-hatch)').forEach(cell => {
        cell.classList.add('cursor-pointer');
      });
      if (!hmWrap.__v328DurHmClickBound) {
        hmWrap.__v328DurHmClickBound = true;
        hmWrap.addEventListener('click', (ev) => {
          const valEl = ev.target && ev.target.closest ? ev.target.closest('.hm-val-cell') : null;
          if (!valEl || valEl.classList.contains('heatmap-zero-hatch')) return;
          const td = valEl.tagName === 'TD' ? valEl : valEl.closest('td');
          const tr = td ? td.closest('tr') : null;
          const tbl = tr ? tr.closest('table') : null;
          if (!td || !tr || !tbl) return;

          const numM = String(valEl.textContent || '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
          if (!numM || Number(numM[0]) <= 0) return;

          _modalOpenedDuringClickProbe = false;
          setTimeout(() => {
            if (_modalOpenedDuringClickProbe || Date.now() - _lastDurModalOpenedAt < 180) return;
            const rowAxis = String(domEl('hmRowAxisSelect')?.value || 'time');
            const colAxis = String(domEl('hmColAxisSelect')?.value || 'dow');
            const isHoursHm = Boolean(domEl('hmMetricBtn-hours')?.classList.contains('seg-sm-on'));

            const tdList = Array.from(tr.children);
            const colIdx = tdList.indexOf(td);
            const firstCell = tr.children[0];
            const rowMainSpan = firstCell && firstCell.querySelector ? firstCell.querySelector('span:not(.hm-tod-range-sub)') : null;
            const rowHdr = cleanOneLine((rowMainSpan ? rowMainSpan.textContent : (firstCell ? firstCell.textContent : '')) || '');

            const headRow = tbl.querySelector('thead tr');
            const thCell = (headRow && headRow.children && headRow.children[colIdx]) ? headRow.children[colIdx] : null;
            const colMainSpan = thCell && thCell.querySelector ? thCell.querySelector('span:not(.hm-tod-range-sub)') : null;
            const colHdr = cleanOneLine((colMainSpan ? colMainSpan.textContent : (thCell ? thCell.textContent : '')) || '');
            if (!rowHdr || !colHdr) return;

            const years = resolveSelectedYearsArrayForMainView();
            const capM = resolveMainViewCutoffMonth('streaming');
            const allSessions = collectDurationModalSessions(years, capM, null, isHoursHm);
            if (!allSessions.length) return;

            const matchSessionByAxis = (sess, axisKind, hdrLabel) => {
              if (axisKind === 'duration') {
                const rng = parseDurationLabelRangeSec(hdrLabel);
                const bk = findCanonicalBucketForRange(rng);
                if (bk) return sess.bucketLabel === bk.label;
                if (rng) return sess.seconds >= rng.minSec && sess.seconds < rng.maxSec;
                return true;
              }
              if (axisKind === 'dow') {
                const dowMap = { '日': 0, '月': 1, '火': 2, '水': 3, '木': 4, '金': 5, '土': 6 };
                const ch = hdrLabel.replace(/曜日?$/, '').trim();
                if (!Object.prototype.hasOwnProperty.call(dowMap, ch)) return true;
                const dObj = new Date(sess.year, (sess.month || 1) - 1, sess.day || 1);
                return dObj.getDay() === dowMap[ch];
              }
              if (axisKind === 'time') {
                const key = /^深夜/.test(hdrLabel) ? '深夜' : (/^朝/.test(hdrLabel) ? '朝' : (/^昼/.test(hdrLabel) ? '昼' : (/^夕/.test(hdrLabel) ? '夕方' : (/^夜/.test(hdrLabel) ? '夜' : ''))));
                if (!key) return true;
                const hr = ((Number(sess.hour) || 0) % 24 + 24) % 24;
                const tb = TIME_BANDS.find(b => b.key === key);
                return tb ? (hr >= tb.from && hr < tb.to) : true;
              }
              if (axisKind === 'category') {
                return Array.isArray(sess.tags) && sess.tags.some(t => cleanOneLine(t) === hdrLabel);
              }
              return true;
            };

            const matched = allSessions.filter(s =>
              matchSessionByAxis(s, rowAxis, rowHdr) && matchSessionByAxis(s, colAxis, colHdr)
            );
            if (!matched.length) return;
            const periodStr = buildDurationModalPeriodPrefix(years, null, capM);
            openStreamDurationGroupedModal({
              title: `${periodStr} ${rowHdr} × ${colHdr} 配信一覧`,
              sessions: matched,
              initialFilter: 'all',
              isHoursMode: isHoursHm
            });
          }, 0);
        });
      }
    }

  }

  function attachUnifiedHoursAndDefaultDurationChartHooks() {
    if (typeof window.createChart === 'function' && !window.createChart.__v248HoursAndDurDefaultHooked) {
      const innerCreateChart = window.createChart;
      const outerCreateChart = function (key, canvasId, config) {
        try {
          if (config && config.data && Array.isArray(config.data.datasets) && typeof appData === 'object' && appData && Array.isArray(appData.streams)) {
            const dss = config.data.datasets;
            const isDark = typeof isDarkMode === 'function' ? isDarkMode() : isCurrentThemeDark();

            const isStreamMonthlyDurMode = canvasId === 'chartStreamMonthly' && (
              !_streamMonthlyExplicitOverride ||
              dss.some(d => d && d.type !== 'line' && Boolean(parseDurationLabelRangeSec(d.label)))
            );
            if (isStreamMonthlyDurMode) {
              const years = resolveSelectedYearsArrayForMainView();
              const capM = resolveMainViewCutoffMonth('streaming');
              const stats = computeCanonicalStreamMetricsForYears(years, capM);
              const tmpl = dss.find(d => d && d.type !== 'line') || {};
              const activeBuckets = stats.durBuckets.filter(b => stats.monthlyCntByDur[b.label].some(v => v > 0));
              const useBuckets = activeBuckets.length ? activeBuckets : stats.durBuckets.slice(0, 1);
              config.data.datasets = useBuckets.map(b => {
                const hex = resolveCanonicalDurationBucketColor(b.minSec, isDark);
                const nextDs = {
                  ...tmpl,
                  label: b.label,
                  data: stats.monthlyCntByDur[b.label].map((v, idx) => idx >= capM ? 0 : v),
                  backgroundColor: hex,
                  borderColor: hex,
                  hoverBackgroundColor: hex,
                  __v226LockedBg: hex,
                  __v226LockedBorder: hex
                };
                delete nextDs.__v253OrigSolidBg;
                return nextDs;
              });
              if (config.options && config.options.plugins && config.options.plugins.legend) {
                config.options.plugins.legend.reverse = false;
              }
            }

            if (canvasId === 'chartOvStreams' && dss.some(d => d && d.type !== 'line' && /朝|昼|夕|夜|深夜/.test(String(d.label || '')))) {
              const years = resolveSelectedYearsArrayForMainView();
              const capM = resolveMainViewCutoffMonth('overview');
              const stats = computeCanonicalStreamMetricsForYears(years, capM);
              const barTmpl = dss.find(d => d && d.type !== 'line') || {};
              const lineDss = dss.filter(d => d && d.type === 'line');
              const activeBuckets = stats.durBuckets.filter(b => stats.monthlyCntByDur[b.label].some(v => v > 0));
              const useBuckets = activeBuckets.length ? activeBuckets : stats.durBuckets.slice(0, 1);
              const durBarDss = useBuckets.map(b => {
                const hex = resolveCanonicalDurationBucketColor(b.minSec, isDark);
                const nextDs = {
                  ...barTmpl,
                  label: b.label,
                  data: stats.monthlyCntByDur[b.label].map((v, idx) => (capM < 12 && idx >= capM) ? null : v),
                  backgroundColor: hex,
                  borderColor: hex,
                  hoverBackgroundColor: hex,
                  __v226LockedBg: hex,
                  __v226LockedBorder: hex
                };
                delete nextDs.__v253OrigSolidBg;
                return nextDs;
              });
              config.data.datasets = [...durBarDss, ...lineDss];
            }

            if (canvasId === 'chartStreamHoursMonthly') {
              const years = resolveSelectedYearsArrayForMainView();
              const capM = resolveMainViewCutoffMonth('streaming');
              const stats = computeCanonicalStreamMetricsForYears(years, capM);
              const hasTimeLabels = dss.some(d => d && /^(?:朝|昼|夕方?|夜|深夜)/.test(String(d.label || '').trim()));
              const hasDurLabels = !hasTimeLabels && dss.some(d => d && parseDurationLabelRangeSec(d.label));

              if (hasTimeLabels) {
                dss.forEach(d => {
                  if (!d || d.type === 'line') return;
                  const s = String(d.label || '').trim();
                  const key = /^深夜/.test(s) ? '深夜' : (/^朝/.test(s) ? '朝' : (/^昼/.test(s) ? '昼' : (/^夕/.test(s) ? '夕方' : (/^夜/.test(s) ? '夜' : ''))));
                  if (key && stats.monthlySecByTime[key]) {
                    d.data = stats.monthlySecByTime[key].map((sec, idx) => idx >= capM ? 0 : (sec / 3600));
                  }
                });
              } else if (hasDurLabels) {
                const tmpl = dss.find(d => d && d.type !== 'line') || {};
                const activeBuckets = stats.durBuckets.filter(b => stats.monthlySecByDur[b.label].some(v => v > 0));
                const useBuckets = activeBuckets.length ? activeBuckets : stats.durBuckets.slice(0, 1);
                config.data.datasets = useBuckets.map(b => {
                  const hex = resolveCanonicalDurationBucketColor(b.minSec, isDark);
                  const nextDs = {
                    ...tmpl,
                    label: b.label,
                    data: stats.monthlySecByDur[b.label].map((sec, idx) => idx >= capM ? 0 : (sec / 3600)),
                    backgroundColor: hex,
                    borderColor: hex,
                    hoverBackgroundColor: hex,
                    __v226LockedBg: hex,
                    __v226LockedBorder: hex
                  };
                  delete nextDs.__v253OrigSolidBg;
                  return nextDs;
                });
              } else {
                const origSum = dss.reduce((acc, d) => acc + ((d && Array.isArray(d.data)) ? d.data.reduce((a, b) => a + (Number(b) || 0), 0) : 0), 0);
                const usePrimary = Math.abs(origSum - (stats.totalSeconds / 3600)) <= 2.5;
                const tagMap = usePrimary ? stats.monthlySecByPrimaryTag : stats.monthlySecByAllTags;
                dss.forEach(d => {
                  if (!d || d.type === 'line') return;
                  const lbl = cleanOneLine(d.label || '');
                  if (lbl && tagMap[lbl]) {
                    d.data = tagMap[lbl].map((sec, idx) => idx >= capM ? 0 : (sec / 3600));
                  }
                });
              }
              wrapHoursChartTooltipToFixed1(config);
            }

            if (canvasId === 'chartOvHours') {
              const years = resolveSelectedYearsArrayForMainView();
              const capM = resolveMainViewCutoffMonth('overview');
              const stats = computeCanonicalStreamMetricsForYears(years, capM);
              const isCum = typeof overviewChartMode !== 'undefined' && overviewChartMode === 'cumulative';

              dss.forEach(d => {
                if (!d) return;
                const s = String(d.label || '').trim();
                if (d.type !== 'line') {
                  const key = /^深夜/.test(s) ? '深夜' : (/^朝/.test(s) ? '朝' : (/^昼/.test(s) ? '昼' : (/^夕/.test(s) ? '夕方' : (/^夜/.test(s) ? '夜' : ''))));
                  if (key && stats.monthlySecByTime[key]) {
                    d.data = stats.monthlySecByTime[key].map((sec, idx) => (capM < 12 && idx >= capM) ? null : (sec / 3600));
                  }
                } else {
                  const ym = s.match(/(20\d{2})/);
                  if (ym) {
                    const yStats = computeCanonicalStreamMetricsForYears([Number(ym[1])], capM);
                    const mSecs = Array(12).fill(0);
                    TIME_BANDS.forEach(tb => {
                      for (let m = 0; m < 12; m++) mSecs[m] += yStats.monthlySecByTime[tb.key][m];
                    });
                    let runSec = 0;
                    d.data = mSecs.map((sec, idx) => {
                      if (capM < 12 && idx >= capM) return null;
                      if (isCum) {
                        runSec += sec;
                        return runSec / 3600;
                      }
                      return sec / 3600;
                    });
                  }
                }
              });
              wrapHoursChartTooltipToFixed1(config);
            }

            if (
              canvasId === 'chartStreamCat' &&
              Array.isArray(config.data.labels) &&
              config.data.labels.length > 1 &&
              config.data.labels.every(l => Boolean(parseDurationLabelRangeSec(l))) &&
              dss[0] &&
              Array.isArray(dss[0].data)
            ) {
              const paired = config.data.labels.map((lbl, idx) => {
                const rng = parseDurationLabelRangeSec(lbl);
                return {
                  lbl,
                  minSec: rng ? rng.minSec : idx * 3600,
                  val: dss[0].data[idx],
                  bg: Array.isArray(dss[0].backgroundColor) ? dss[0].backgroundColor[idx] : undefined
                };
              }).sort((a, b) => a.minSec - b.minSec);
              config.data.labels = paired.map(p => p.lbl);
              dss[0].data = paired.map(p => p.val);
              if (Array.isArray(dss[0].backgroundColor)) {
                dss[0].backgroundColor = paired.map(p => p.bg);
              }
            }
            if (
              config.options &&
              config.options.plugins &&
              config.options.plugins.legend &&
              config.data.datasets.some(d => d && d.type !== 'line' && Boolean(parseDurationLabelRangeSec(d.label)))
            ) {
              config.options.plugins.legend.reverse = false;
            }
            var durClickHandler = bindDurationChartOnClickIfApplicable(key, canvasId, config);
          }
        } catch (e) {}
        const createdInst = innerCreateChart.apply(this, arguments);
        try {
          if (durClickHandler) {
            const liveInst = resolveLiveChartInstance(createdInst, null, key, canvasId);
            const liveRawCfg = liveInst && liveInst.config && liveInst.config._config;
            if (liveRawCfg && typeof liveRawCfg === 'object' && liveRawCfg._proxy !== true) {
              if (!liveRawCfg.options || typeof liveRawCfg.options !== 'object' || liveRawCfg.options._proxy === true) {
                liveRawCfg.options = {};
              }
              liveRawCfg.options.onClick = durClickHandler;
              if (typeof liveInst.config.clearCache === 'function') {
                try { liveInst.config.clearCache(); } catch (e) {}
              }
            }
            attachDirectCanvasDurationFallback(key, canvasId);
          }
        } catch (e) {}
        return createdInst;
      };
      outerCreateChart.__v248HoursAndDurDefaultHooked = true;
      window.createChart = outerCreateChart;
    }

    if (typeof window.setStreamMonthlyMode === 'function' && !window.setStreamMonthlyMode.__v248DefaultSplitHooked) {
      const origSetMode = window.setStreamMonthlyMode;
      const wrappedSetMode = function () {
        const wasDefaultSplit = !_streamMonthlyExplicitOverride;
        _streamMonthlyExplicitOverride = true;
        const res = origSetMode.apply(this, arguments);
        if (wasDefaultSplit && typeof window.renderStreamingSection === 'function') {
          window.renderStreamingSection();
        }
        syncStreamingDefaultSplitButtonsUI();
        syncCanonicalHoursDomBadges();
        return res;
      };
      wrappedSetMode.__v248DefaultSplitHooked = true;
      window.setStreamMonthlyMode = wrappedSetMode;
    }

    if (typeof window.resetStreamingChartsToDefault === 'function' && !window.resetStreamingChartsToDefault.__v248DefaultSplitHooked) {
      const origResetSt = window.resetStreamingChartsToDefault;
      const wrappedResetSt = function () {
        _streamMonthlyExplicitOverride = false;
        const res = origResetSt.apply(this, arguments);
        if (typeof window.renderStreamingSection === 'function') {
          window.renderStreamingSection();
        }
        syncStreamingDefaultSplitButtonsUI();
        syncCanonicalHoursDomBadges();
        return res;
      };
      wrappedResetSt.__v248DefaultSplitHooked = true;
      window.resetStreamingChartsToDefault = wrappedResetSt;
    }

    if (typeof window.openDetailModal === 'function' && !window.openDetailModal.__v328DurProbeHooked) {
      const origOpenDetail = window.openDetailModal;
      const wrappedOpenDetail = function () {
        _modalOpenedDuringClickProbe = true;
        return origOpenDetail.apply(this, arguments);
      };
      wrappedOpenDetail.__v328DurProbeHooked = true;
      Object.keys(origOpenDetail).forEach(k => {
        if (k.startsWith('__') && !(k in wrappedOpenDetail)) wrappedOpenDetail[k] = origOpenDetail[k];
      });
      window.openDetailModal = wrappedOpenDetail;
    }

    if (typeof document !== 'undefined' && !document.__v328DurPtrTracked) {
      document.__v328DurPtrTracked = true;
      const rememberPtr = (ev) => {
        if (ev && ev.target && ev.target.nodeType === 1) {
          window.__v328LastStreamClickEl = ev.target;
          window.__v328LastStreamClickAt = Date.now();
        }
      };
      document.addEventListener('pointerdown', rememberPtr, true);
      document.addEventListener('click', rememberPtr, true);
    }

    if (typeof window.showStreamDetailModal === 'function' && !window.showStreamDetailModal.__v328DurModalHooked) {
      const origShowStreamModal = window.showStreamDetailModal;
      const wrappedShowStreamModal = function (titleArg, listArg) {
        if (Date.now() - _lastDurModalOpenedAt < 250) {
          _modalOpenedDuringClickProbe = true;
          return;
        }
        _modalOpenedDuringClickProbe = true;

        if (typeof titleArg === 'string' && Array.isArray(listArg) && listArg.length > 0) {
          const titleClean = String(titleArg || '').trim();
          const hasTodWord = /(?:朝|昼|夕方?|夜|深夜)\s*(?:[(（]|\d|$|[×/／・])/.test(titleClean);
          let matchedTitleRng = null;
          const titleParts = titleClean.split(/[\s×/／・:：|｜(（)）【】\[\]「」『』]+/).filter(Boolean);
          for (let i = 0; i < titleParts.length; i++) {
            const r = parseDurationLabelRangeSec(titleParts[i]);
            if (r) {
              matchedTitleRng = r;
              break;
            }
          }
          if (!matchedTitleRng && !hasTodWord) {
            matchedTitleRng = parseDurationLabelRangeSec(titleClean);
          }

          const hasDurKeyword = /(?:枠の長さ|枠ごと|時間枠)/.test(titleClean) || Boolean(matchedTitleRng);

          // クリック発生元の要素・現在の表示モードからも「枠の長さ」文脈か判定
          let fromDurContext = false;
          const recentEl = (Date.now() - (Number(window.__v328LastStreamClickAt) || 0) < 600)
            ? window.__v328LastStreamClickEl
            : null;
          if (recentEl && recentEl.closest) {
            const cv = recentEl.closest('canvas');
            if (cv && cv.id) {
              const inst = resolveLiveChartInstance(null, null, null, cv.id);
              if (inst && isDurationConfigApplicable({ type: inst.config && inst.config.type, data: inst.data })) {
                fromDurContext = true;
              }
            } else if (recentEl.closest('#legendStreamCat')) {
              const catInst = resolveLiveChartInstance(null, null, 'streamCat', 'chartStreamCat');
              if (catInst && isDurationConfigApplicable({ type: 'doughnut', data: catInst.data })) {
                fromDurContext = true;
              }
            } else if (recentEl.closest('#heatmapContainer')) {
              const rAx = String(domEl('hmRowAxisSelect')?.value || '');
              const cAx = String(domEl('hmColAxisSelect')?.value || '');
              if (rAx === 'duration' || cAx === 'duration') {
                fromDurContext = true;
              }
            }
          }
          if (!fromDurContext && !hasTodWord && _streamMonthlyExplicitOverride && typeof streamMonthlyMode !== 'undefined' && streamMonthlyMode === 'duration') {
            if (!recentEl || !recentEl.closest || !recentEl.closest('#heatmapContainer')) {
              fromDurContext = true;
            }
          }

          const thirdArg = arguments.length >= 3 ? arguments[2] : null;
          let thirdArgRng = null;
          if (typeof thirdArg === 'string' && thirdArg.trim()) {
            thirdArgRng = parseDurationLabelRangeSec(thirdArg.trim());
          } else if (thirdArg && typeof thirdArg === 'object') {
            const candKey = thirdArg.focusBucket || thirdArg.focusGroup || thirdArg.highlightGroup || thirdArg.highlightKey || thirdArg.targetGroup || thirdArg.groupKey || thirdArg.bucket || '';
            if (candKey) thirdArgRng = parseDurationLabelRangeSec(String(candKey));
          }
          const effectiveFocusRng = thirdArgRng || matchedTitleRng;

          if (hasDurKeyword || fromDurContext || Boolean(thirdArgRng)) {
            let sessions = convertArbitraryStreamArrayToDurationSessions(listArg);
            if (sessions.length > 0) {
              const singleBucket = effectiveFocusRng ? findCanonicalBucketForRange(effectiveFocusRng) : null;
              const distinctBucketsInList = new Set(sessions.map(s => s.bucketLabel));
              const fromHeatmap = Boolean(recentEl && recentEl.closest && recentEl.closest('#heatmapContainer'));
              let modalTitle = titleClean;

              // 単一時間区分だけに事前フィルタされた配列が渡された場合（構成比・凡例・棒セグメント等）、同期間の他区分も含めて全表示し該当区分へジャンプさせる
              if (singleBucket && distinctBucketsInList.size <= 1 && !fromHeatmap) {
                let targetYears = resolveSelectedYearsArrayForMainView();
                let targetMo = null;
                const ymMatch = titleClean.match(/(20\d{2})\s*年\s*(\d{1,2})\s*月/);
                const yOnlyMatch = !ymMatch ? titleClean.match(/(20\d{2})\s*年/) : null;
                const mOnlyMatch = (!ymMatch && !yOnlyMatch) ? titleClean.match(/(?:^|\s)(\d{1,2})\s*月/) : null;
                if (ymMatch) {
                  targetYears = [Number(ymMatch[1])];
                  targetMo = Number(ymMatch[2]);
                } else if (yOnlyMatch) {
                  targetYears = [Number(yOnlyMatch[1])];
                } else if (mOnlyMatch) {
                  targetMo = Number(mOnlyMatch[1]);
                }
                const capM = resolveMainViewCutoffMonth('streaming');
                const expanded = collectDurationModalSessions(targetYears, capM, targetMo, false);
                if (expanded.length > sessions.length) {
                  sessions = expanded;
                  const periodStr = buildDurationModalPeriodPrefix(targetYears, targetMo, capM);
                  modalTitle = `${periodStr} 配信一覧（枠の長さ別）`;
                }
              }

              openStreamDurationGroupedModal({
                title: modalTitle,
                sessions,
                focusBucket: singleBucket ? singleBucket.label : '',
                isHoursMode: false
              });
              return;
            }
          }
        }
        return origShowStreamModal.apply(this, arguments);
      };
      wrappedShowStreamModal.__v328DurModalHooked = true;
      Object.keys(origShowStreamModal).forEach(k => {
        if (k.startsWith('__') && !(k in wrappedShowStreamModal)) wrappedShowStreamModal[k] = origShowStreamModal[k];
      });
      window.showStreamDetailModal = wrappedShowStreamModal;
    }

    ['renderAll', 'renderStreamingSection', 'renderOverviewSection'].forEach(fnName => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v248HoursDomSyncHooked) return;
      const origFn = window[fnName];
      const wrappedFn = function () {
        const res = origFn.apply(this, arguments);
        try {
          syncStreamingDefaultSplitButtonsUI();
          syncCanonicalHoursDomBadges();
          syncStreamingDurationDomClickDelegation();
        } catch (e) {}
        return res;
      };
      wrappedFn.__v248HoursDomSyncHooked = true;
      Object.keys(origFn).forEach(k => {
        if (k.startsWith('__') && !(k in wrappedFn)) wrappedFn[k] = origFn[k];
      });
      window[fnName] = wrappedFn;
    });
  }

  attachWrappedAnnualHooks();
  attachUnifiedHoursAndDefaultDurationChartHooks();
  const runInitialNormalizedRefresh = () => {
    attachWrappedAnnualHooks();
    attachUnifiedHoursAndDefaultDurationChartHooks();
    try { syncStreamingDurationDomClickDelegation(); } catch (e) {}
    if (typeof window.renderAll === 'function' && typeof appData === 'object' && appData && Array.isArray(appData.streams) && appData.streams.length > 0) {
      try { window.renderAll(); } catch (e) {}
    }
  };
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', runInitialNormalizedRefresh, { once: true });
  } else {
    setTimeout(runInitialNormalizedRefresh, 0);
  }

  // -------------------------------------------------------------------------
  // 10) 総合・他シート・カレンダー書き出しのタイトル完全統一 ＆ 右上表記・右下日付の廃止
  //     ＋ カレンダー書き出し（一覧・カレンダー）余白活用マルチライン折り返し強化版 (v328)
  // -------------------------------------------------------------------------
  (function installCleanCalendarExportHeaderHooks() {
    const EN_MONTH_MAP = {
      JANUARY: 1, FEBRUARY: 2, MARCH: 3, APRIL: 4, MAY: 5, JUNE: 6,
      JULY: 7, AUGUST: 8, SEPTEMBER: 9, OCTOBER: 10, NOVEMBER: 11, DECEMBER: 12,
      JAN: 1, FEB: 2, MAR: 3, APR: 4, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12
    };
    const RESTORE_SUMMARY_KEY = 'yukimi_cal_exp_restore_summary_v221';

    // -----------------------------------------------------------------------
    // 日付・時刻・種別コンテキスト完全一致型の省略タイトル全文復元システム (v328)
    // - 同一月内で前方部分が同じタイトル（例: ツアーの大阪/福岡/東京やシリーズ配信 #21〜#25、同日の1部/2部）が
    //   単一の省略キー上書きによって最後の項目（東京・#25等）に化ける問題を根本解消
    // -----------------------------------------------------------------------
    const MAYBE_ELLIPSIS_RE = /(…+|‥+|\.{2,3})$/;
    const _observedTruncMultiMap = new Map(); // truncStr -> { maxW: number, fullList: string[] }
    const _renderFifoTruncQueues = new Map(); // truncStr -> Array<{ fullText: string, maxW: number }>
    const _recentMeasuredRoots = [];
    let _lastMeasuredRootStr = '';
    let _lastMeasuredRootSeq = 0;
    let _lastQueuedPairKey = '';
    let _inShTruncCall = false;
    let _cachedAppDataRecords = null;
    let _cachedAppDataSig = '';

    function normalizeHHMMStr(raw) {
      const m = String(raw || '').match(/(\d{1,2}):(\d{2})/);
      if (!m) return '';
      const hh = Number(m[1]);
      if (!Number.isFinite(hh) || hh < 0 || hh > 29) return '';
      return `${String(hh).padStart(2, '0')}:${m[2]}`;
    }

    function normalizeQuoteAndSpace1To1(s) {
      return String(s || '')
        .replace(/[“”″＂]/g, '"')
        .replace(/[‘’′＇]/g, "'")
        .replace(/\u3000/g, ' ');
    }

    function computeTitlePartOrderRank(titleStr) {
      const s = String(titleStr || '');
      if (/(?:[1１]部|昼公演|昼の部|\bday\b|前編)/i.test(s)) return 1;
      if (/(?:[2２]部|夜公演|夜の部|\bnight\b|後編)/i.test(s)) return 2;
      if (/[3３]部/.test(s)) return 3;
      return 5;
    }

    function resetRenderFifoTruncQueues() {
      _renderFifoTruncQueues.clear();
      _lastQueuedPairKey = '';
    }

    function recordObservedTruncCandidate(truncStr, fullStr, maxW = 0, pushToFifo = false) {
      const ts = String(truncStr || '');
      const fs = String(fullStr || '').trim();
      const baseWithoutEll = ts.replace(MAYBE_ELLIPSIS_RE, '');
      if (!ts || !fs || ts === fs || fs.length <= baseWithoutEll.length) return;

      let entry = _observedTruncMultiMap.get(ts);
      if (!entry) {
        entry = { maxW: 0, fullList: [] };
        _observedTruncMultiMap.set(ts, entry);
        if (_observedTruncMultiMap.size > 3500) {
          const fk = _observedTruncMultiMap.keys().next().value;
          if (fk !== undefined) _observedTruncMultiMap.delete(fk);
        }
      }
      if (Number(maxW) > 0) entry.maxW = Number(maxW);
      if (!entry.fullList.includes(fs)) {
        entry.fullList.push(fs);
      }

      if (pushToFifo) {
        let q = _renderFifoTruncQueues.get(ts);
        if (!q) {
          q = [];
          _renderFifoTruncQueues.set(ts, q);
        }
        q.push({ fullText: fs, maxW: Number(maxW) || entry.maxW || 0 });
        if (q.length > 240) q.shift();
      }
    }

    function findFullFromRecentMeasuredRoots(prefix) {
      if (!prefix || prefix.length < 2) return '';
      if (_lastMeasuredRootStr && _lastMeasuredRootStr.length > prefix.length && _lastMeasuredRootStr.startsWith(prefix)) {
        return _lastMeasuredRootStr;
      }
      for (let i = _recentMeasuredRoots.length - 1; i >= 0; i--) {
        const cand = _recentMeasuredRoots[i];
        if (cand.length > prefix.length && cand.startsWith(prefix)) {
          return cand;
        }
      }
      return '';
    }

    function recordMeasuredCandidateString(rawStr) {
      const s = String(rawStr == null ? '' : rawStr);
      if (s.length < 2) return;
      const mEll = s.match(MAYBE_ELLIPSIS_RE);
      if (mEll) {
        if (!_inShTruncCall) {
          const prefix = s.slice(0, mEll.index);
          if (prefix.length >= 2) {
            const hit = findFullFromRecentMeasuredRoots(prefix);
            if (hit) {
              const pairKey = `${_lastMeasuredRootSeq}::${s}`;
              const shouldQueue = pairKey !== _lastQueuedPairKey;
              if (shouldQueue) _lastQueuedPairKey = pairKey;
              recordObservedTruncCandidate(s, hit, 0, shouldQueue);
            }
          }
        }
        return;
      }
      if (_lastMeasuredRootStr && _lastMeasuredRootStr.length > s.length && _lastMeasuredRootStr.startsWith(s)) {
        return;
      }
      for (let i = _recentMeasuredRoots.length - 1; i >= Math.max(0, _recentMeasuredRoots.length - 4); i--) {
        const r = _recentMeasuredRoots[i];
        if (r.length > s.length && r.startsWith(s)) return;
      }
      if (s.length >= 4) {
        _lastMeasuredRootStr = s;
        _lastMeasuredRootSeq += 1;
        const existIdx = _recentMeasuredRoots.indexOf(s);
        if (existIdx >= 0) _recentMeasuredRoots.splice(existIdx, 1);
        _recentMeasuredRoots.push(s);
        if (_recentMeasuredRoots.length > 500) _recentMeasuredRoots.shift();
      }
    }

    function extractItemDateTimeMeta(it) {
      let y = Number(it && it.year) || 0;
      let m = Number(it && it.month) || 0;
      let d = Number(it && it.day) || 0;
      const ds = String((it && (it.dateStr || it.date)) || '').trim();
      const sk = String((it && it.sortKey) || '').trim();

      if ((!y || !m || !d) && ds) {
        const md = ds.match(/(20\d{2})\D+(\d{1,2})\D+(\d{1,2})/);
        if (md) {
          y = y || Number(md[1]);
          m = m || Number(md[2]);
          d = d || Number(md[3]);
        }
      }
      if ((!y || !m || !d) && /^20\d{6}/.test(sk)) {
        y = y || Number(sk.slice(0, 4));
        m = m || Number(sk.slice(4, 6));
        d = d || Number(sk.slice(6, 8));
      }

      let tm = normalizeHHMMStr((it && it.time) || '');
      if (!tm && ds) tm = normalizeHHMMStr(ds);
      if (!tm && it && Number.isFinite(Number(it.hour)) && String(it.hour ?? '') !== '') {
        const hh = Number(it.hour);
        const mm = Number.isFinite(Number(it.minute)) ? Number(it.minute) : 0;
        if (hh >= 0 && hh <= 29) {
          tm = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
        }
      }
      if (!tm && /^20\d{10}$/.test(sk)) {
        const hhStr = sk.slice(8, 10);
        const mmStr = sk.slice(10, 12);
        if (hhStr !== '99' && !(hhStr === '23' && mmStr === '59' && !ds.includes(':'))) {
          tm = normalizeHHMMStr(`${hhStr}:${mmStr}`);
        }
      }

      const startYMD = (y && m && d) ? (y * 10000 + m * 100 + d) : 0;
      let endYMD = startYMD;
      const endRaw = String((it && (it.endDate || it.endDateStr || '')) || '').trim();
      if (endRaw) {
        const me = endRaw.match(/(20\d{2})\D+(\d{1,2})\D+(\d{1,2})/);
        if (me) {
          endYMD = Math.max(startYMD, Number(me[1]) * 10000 + Number(me[2]) * 100 + Number(me[3]));
        }
      } else if (ds && /[〜~\-ー]/.test(ds)) {
        const parts = ds.split(/[〜~\-ー]/);
        if (parts.length >= 2) {
          const meFull = parts[1].match(/(20\d{2})\D+(\d{1,2})\D+(\d{1,2})/);
          const meMD = !meFull ? parts[1].match(/(\d{1,2})\/(\d{1,2})/) : null;
          if (meFull) {
            endYMD = Math.max(startYMD, Number(meFull[1]) * 10000 + Number(meFull[2]) * 100 + Number(meFull[3]));
          } else if (meMD && y) {
            const emNum = Number(meMD[1]), edNum = Number(meMD[2]);
            const eyNum = (m === 12 && emNum === 1) ? (y + 1) : y;
            endYMD = Math.max(startYMD, eyNum * 10000 + emNum * 100 + edNum);
          }
        }
      }

      const effSortKey = sk || `${String(y).padStart(4, '0')}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}${tm ? tm.replace(':', '') : '9999'}`;
      return { year: y, month: m, day: d, startYMD, endYMD, time: tm, sortKey: effSortKey };
    }

    // appData 全コレクションを「年・月・日・時刻・種別バッジ・公演順」付きで昇順インデックス化
    function ensureAppDataRecordIndex() {
      if (typeof appData !== 'object' || !appData) return [];
      const sig = [
        (appData.streams || []).length,
        (appData.events || []).length,
        (appData.fullVideos || []).length,
        (appData.shortVideos || []).length,
        (appData.releases || []).length,
        (appData.youtubeVideos || []).length,
        (appData.records || []).length,
        (appData.notices || []).length
      ].join(':');
      if (_cachedAppDataRecords && _cachedAppDataSig === sig) return _cachedAppDataRecords;

      const records = [];
      let seqCounter = 0;
      const pushRec = (kind, it, rawTitle, badgesArr) => {
        const t = cleanOneLine(rawTitle || '');
        if (!t || t.length < 3) return;
        const dt = extractItemDateTimeMeta(it);
        const baseUid = (it && it._uid) ? String(it._uid) : `idx${++seqCounter}`;
        const recId = `${kind}:${baseUid}:${t}`;
        const isExcl = Boolean(it && (it.isExcluded || it.isError || it.isNotSung));
        const badgesNorm = Array.from(new Set(
          (badgesArr || [])
            .map(b => cleanOneLine(b || '').toLowerCase())
            .filter(Boolean)
        ));
        records.push({
          recId,
          kind,
          year: dt.year,
          month: dt.month,
          day: dt.day,
          startYMD: dt.startYMD,
          endYMD: dt.endYMD,
          time: dt.time,
          sortKey: dt.sortKey,
          partRank: computeTitlePartOrderRank(t),
          isExcl,
          badgesNorm,
          title: t,
          titleLoose: normalizeQuoteAndSpace1To1(t)
        });
      };

      (appData.streams || []).forEach(it => {
        if (!it) return;
        const tgs = Array.isArray(it.tags) ? it.tags : [];
        pushRec('stream', it, it.title, ['配信', 'Stream', ...tgs]);
      });
      (appData.events || []).forEach(it => {
        if (!it) return;
        pushRec('event', it, it.title, ['イベント', 'Event', 'Live', 'ライブ', it.type || 'Live']);
      });
      (appData.fullVideos || []).forEach(it => {
        if (!it) return;
        pushRec('full', it, it.title, ['Full', 'Full動画', 'MV', it.type || '']);
      });
      (appData.shortVideos || []).forEach(it => {
        if (!it) return;
        pushRec('short', it, it.title, ['Short', 'Short動画', it.category || '']);
      });
      (appData.releases || []).forEach(it => {
        if (!it) return;
        const relBadges = ['Release', 'リリース', it.type || 'Album'];
        pushRec('release', it, it.title, relBadges);
        if (Array.isArray(it.tracks) && it.tracks.length === 1 && it.tracks[0]) {
          pushRec('release_track', it, it.tracks[0].title, relBadges);
        }
      });
      (appData.youtubeVideos || []).forEach(it => {
        if (!it) return;
        const ch = cleanOneLine(it.channel || '');
        const ytBadges = ['Youtube', 'YouTube', ch, it.kind || ''];
        pushRec('youtube', it, it.title, ytBadges);
        if (ch) pushRec('youtube_ch', it, `[${ch}] ${cleanOneLine(it.title || '')}`, ytBadges);
      });
      (appData.records || []).forEach(it => {
        if (!it) return;
        pushRec('record', it, it.title, ['備考', 'Record', '記念', it.category || it.type || '']);
      });
      (appData.notices || []).forEach(it => {
        if (!it) return;
        pushRec('notice', it, it.title, ['備考', '告知', it.type || '']);
      });

      // カレンダー・一覧の書き出し対象は events / streams / videos / releases / youtube / records のみのため、
      // setlist 側の公演名（"…大阪 1部" / "2部" 等）は辞書に含めず、イベント本来のタイトル（"…大阪" 等）を厳密に保持する

      // 日付・時刻・1部/2部順で厳密に昇順ソート（同日複数公演でも上から1部→2部の順で消費されるようにする）
      records.sort((a, b) =>
        (a.year - b.year) ||
        (a.month - b.month) ||
        (a.day - b.day) ||
        a.sortKey.localeCompare(b.sortKey) ||
        (a.partRank - b.partRank) ||
        a.title.localeCompare(b.title, 'ja')
      );

      _cachedAppDataSig = sig;
      _cachedAppDataRecords = records;
      return records;
    }

    // 各行・各セルの正確な（年・月・日・時刻・種別バッジ・同日内順序）に基づいて省略前の全文タイトルを一意特定する
    function resolveExactContextualFullTitle(drawnStr, rowCtx, consumedRecIds) {
      const s = String(drawnStr || '');
      if (!s || s.length < 3) return null;
      const obsEntry = _observedTruncMultiMap.get(s) || null;
      const maxW = (obsEntry && obsEntry.maxW) || 0;

      const mEll = s.match(MAYBE_ELLIPSIS_RE);
      if (!mEll && !obsEntry) return null;
      const ell = mEll ? mEll[1] : '';
      const prefix = mEll ? s.slice(0, mEll.index) : s;
      if (prefix.length < 2) return null;

      const yHint = Number(rowCtx && rowCtx.year) || 0;
      const mHint = Number(rowCtx && rowCtx.month) || 0;
      const dHint = Number(rowCtx && rowCtx.day) || 0;
      const tHint = normalizeHHMMStr(rowCtx && rowCtx.time);
      const noTimeHint = Boolean(rowCtx && rowCtx.noTime);
      const badgeHint = cleanOneLine((rowCtx && rowCtx.badge) || '').toLowerCase();

      const mLead = prefix.match(/^((?:\d{1,2}:\d{2}\s+)?(?:[●・★☆✦▸▹]\s*)?(?:[\[【][^\]】]{1,12}[\]】]\s*)?)/);
      const leadCandidates = (mLead && mLead[1]) ? ['', mLead[1]] : [''];

      const records = ensureAppDataRecordIndex();

      // 元々 "..." 等で終わる非省略タイトル（例: "なぁ...俺キレちまったよ..."）を誤って別枠のタイトルに置換しないガード
      if (ell && ell.startsWith('.')) {
        const wasExplicitlyLongerInObs = Boolean(
          obsEntry && obsEntry.fullList.some(fs => fs.length > s.length && !fs.startsWith(s))
        );
        if (!wasExplicitlyLongerInObs) {
          for (const lead of leadCandidates) {
            if (!s.startsWith(lead)) continue;
            const coreFull = s.slice(lead.length);
            const exactNonTruncHit = records.some(r =>
              r.title === coreFull &&
              (!yHint || !r.year || r.year === yHint) &&
              (!mHint || !r.month || r.month === mHint) &&
              (!dHint || !r.day || r.day === dHint) &&
              (!tHint || !r.time || r.time === tHint)
            );
            if (exactNonTruncHit) return null;
          }
        }
      }

      let bestRec = null;
      let bestFullText = '';
      let bestScore = -1e9;

      for (const lead of leadCandidates) {
        const core = prefix.slice(lead.length);
        if (core.length < 2) continue;
        const coreLoose = normalizeQuoteAndSpace1To1(core);

        for (let i = 0; i < records.length; i++) {
          const r = records[i];
          if (r.title.length <= core.length) continue;
          const exactPrefix = r.title.startsWith(core);
          const loosePrefix = !exactPrefix && r.titleLoose.startsWith(coreLoose);
          if (!exactPrefix && !loosePrefix) continue;

          const fullCand = lead + r.title;
          if (ell && ell.startsWith('.') && fullCand.startsWith(s)) continue;

          // 日付（年・月・日）が判明しているセル・行では、別の日・別の月のレコードへのすり替わりを100%遮断（期間指定のメンテナンス通知のみ範囲許容）
          if (yHint && mHint && dHint && r.year && r.month && r.day) {
            const targetYMD = yHint * 10000 + mHint * 100 + dHint;
            if (r.endYMD > r.startYMD && r.startYMD > 0) {
              if (targetYMD < r.startYMD || targetYMD > r.endYMD) continue;
            } else if (r.year !== yHint || r.month !== mHint || r.day !== dHint) {
              continue;
            }
          } else if (yHint && mHint && r.year && r.month && !(r.endYMD > r.startYMD)) {
            if (r.year !== yHint || r.month !== mHint) continue;
          }

          let sc = exactPrefix ? 60 : 20;
          if (yHint && r.year === yHint) sc += 1500;
          if (mHint && r.month === mHint) sc += 1500;
          if (dHint && (r.day === dHint || (r.endYMD > r.startYMD && (yHint * 10000 + mHint * 100 + dHint) >= r.startYMD && (yHint * 10000 + mHint * 100 + dHint) <= r.endYMD))) {
            sc += 10000;
          }

          if (tHint) {
            if (r.time === tHint) sc += 2600;
            else if (r.time && r.time.slice(0, 2) === tHint.slice(0, 2)) sc += 400;
            else if (r.time) sc -= 600;
          } else if (noTimeHint && !r.time) {
            sc += 400;
          }

          if (badgeHint) {
            if (r.badgesNorm.includes(badgeHint)) {
              sc += 1400;
            } else if (
              (/^(?:live|ライブ|リリイベ|特典会|ワンマン|フェス|対バン|イベント)$/i.test(badgeHint) && r.kind === 'event') ||
              (/^(?:full|mv)$/i.test(badgeHint) && r.kind === 'full') ||
              (/^short$/i.test(badgeHint) && r.kind === 'short') ||
              (/^(?:single|album|ep|release|リリース)$/i.test(badgeHint) && r.kind.startsWith('release')) ||
              (/^(?:youtube|雪見サブ|モノパレ|モノパレサブ|外部)$/i.test(badgeHint) && r.kind.startsWith('youtube')) ||
              (/^(?:備考|記念|record)$/i.test(badgeHint) && r.kind === 'record')
            ) {
              sc += 900;
            }
          }

          if (obsEntry && obsEntry.fullList.includes(fullCand)) {
            sc += 500;
          }
          if (!r.isExcl) {
            sc += 40;
          }
          if (consumedRecIds && !consumedRecIds.has(r.recId)) {
            sc += 320;
          }

          if (sc > bestScore) {
            bestScore = sc;
            bestRec = r;
            bestFullText = fullCand;
          }
        }
      }

      // 日付ヒントがある場合は同じ日のレコードと一致した場合（score >= 1000）のみ確定採用
      if (bestRec && bestFullText && bestScore >= (dHint ? 8000 : 1000)) {
        if (consumedRecIds) consumedRecIds.add(bestRec.recId);
        // cal-export.js 側で末尾に補足文字列が付与されていた場合は、その日の確定タイトルで始まる観測文字列を採用
        if (obsEntry && obsEntry.fullList.length > 0 && bestRec.kind !== 'event') {
          const extendedMatches = obsEntry.fullList.filter(fs => fs === bestFullText || (fs.startsWith(bestFullText) && fs.length <= bestFullText.length + 24));
          if (extendedMatches.length === 1) {
            return { fullText: extendedMatches[0], maxW };
          }
        }
        return { fullText: bestFullText, maxW };
      }

      // 観測された全文候補が1種類のみ（一意に確定できる単発文字列）の場合のみフォールバック採用し、複数話あるシリーズでの誤置換を防止
      if (obsEntry && obsEntry.fullList.length === 1 && obsEntry.fullList[0] !== s) {
        return { fullText: obsEntry.fullList[0], maxW };
      }
      if (!dHint) {
        const fifoQ = _renderFifoTruncQueues.get(s);
        if (fifoQ && fifoQ.length > 0) {
          const nextItem = fifoQ.shift();
          if (nextItem && nextItem.fullText && nextItem.fullText !== s) {
            return { fullText: nextItem.fullText, maxW: nextItem.maxW || maxW };
          }
        }
      }
      return null;
    }

    function parseDarkFromBgColor(bgStr) {
      const s = String(bgStr || '').trim().toLowerCase();
      if (!s) {
        const dBtn = domEl('calExpThemeBtn-dark');
        return !!(dBtn && (dBtn.classList.contains('seg-sm-on') || dBtn.classList.contains('seg-btn-on')));
      }
      const hm = s.match(/^#([0-9a-f]{6})$/i);
      if (hm) {
        const r = parseInt(hm[1].slice(0, 2), 16);
        const g = parseInt(hm[1].slice(2, 4), 16);
        const b = parseInt(hm[1].slice(4, 6), 16);
        return (r + g + b) / 3 < 128;
      }
      const rm = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (rm) {
        return (Number(rm[1]) + Number(rm[2]) + Number(rm[3])) / 3 < 128;
      }
      return false;
    }

    function isTopRightBrandWatermark(str) {
      return /^YUKIMI\s+ACTIVITY\s+REPORT$/i.test(String(str || '').trim());
    }

    function isFooterGeneratedDateText(str) {
      const s = String(str || '').trim();
      if (!s) return false;
      if (/^YUKIMI\s+ACTIVITY\s+REPORT$/i.test(s)) return true;
      return /^(?:Generated(?:\s+on)?[:\s]*)?20\d{2}\s*[./\-年]\s*\d{1,2}\s*[./\-月]\s*\d{1,2}日?(?:\s+\d{1,2}:\d{2})?$/i.test(s);
    }

    // 「日」「SUN」単独だけでなく「日 SUN」「月 MON」等の日英併記曜日ヘッダーも正確に検出
    const CAL_GRID_DOW_HEADER_RE = /^(?:[(（]?[日月火水木金土](?:曜日|曜)?[)）]?(?:\s*(?:SUN|MON|TUE|WED|THU|FRI|SAT))?|(?:SUN|MON|TUE|WED|THU|FRI|SAT)(?:\s*[(（]?[日月火水木金土](?:曜日|曜)?[)）]?)?)$/i;

    // 活動サマリー（総合1P目・配信2P目・計710.7h）と同じリンク結合・isError時間合算ルールで単月の公式配信回数・総時間を算出
    function getOfficialMonthlyMergedStreamTotals(yearNum, monthNum) {
      const y = Number(yearNum);
      const m = Number(monthNum);
      if (!Number.isFinite(y) || y < 2000 || !Number.isFinite(m) || m < 1 || m > 12) return null;
      if (typeof appData !== 'object' || !Array.isArray(appData.streams)) return null;
      const monthSessions = collectMergedStreamsForPeriod(y, 12).filter(s => s.month === m);
      const linkCnts = new Map();
      appData.streams.forEach(rs => {
        if (!rs) return;
        const lid = String(rs.linkId || '').trim();
        if (lid) linkCnts.set(lid, (linkCnts.get(lid) || 0) + 1);
      });
      const unlinkedErrSec = appData.streams.reduce((acc, es) => {
        if (!es || !es.isError || es.isExcluded || Number(es.year) !== y || Number(es.month) !== m) return acc;
        const lid = String(es.linkId || '').trim();
        if (lid && (linkCnts.get(lid) || 0) >= 2) return acc;
        const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(es) : Math.round((Number(es.hours) || 0) * 3600);
        return acc + Math.max(0, sec);
      }, 0);
      const totalSec = Math.max(0, Math.round(monthSessions.reduce((acc, s) => acc + (Number(s.seconds) || 0), 0) + unlinkedErrSec));
      const hh = Math.floor(totalSec / 3600);
      const mm = Math.floor((totalSec % 3600) / 60);
      const ss = totalSec % 60;
      const durJa = hh > 0 ? `${hh}時間${mm}分${ss}秒` : `${mm}分${ss}秒`;
      const hours1 = (totalSec / 3600).toFixed(1);
      return {
        count: monthSessions.length,
        totalSec,
        durJa,
        hours1
      };
    }

    function extractHighlightTotalsSubLine(rawSubLine, yearHint = 0, monthHint = 0) {
      let s = cleanOneLine(rawSubLine || '');
      if (!s) return '';
      s = s
        .replace(/^(?:JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|JAN|FEB|MAR|APR|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\s*20\d{2}\s*[·・|/\-ー]?\s*/i, '')
        .replace(/^20\d{2}\s*[年./-]\s*\d{1,2}\s*月?\s*[·・|/\-ー]?\s*/, '')
        .trim();
      if (!/(?:配信\s*\d+|歌枠\s*\d+|Event\s*\d+|イベント\s*\d+|Full\s*\d+|Short\s*\d+)/i.test(s)) {
        return '';
      }
      // リンク結合された取り直し枠・ラジオ枠（isError=true）の時間も含め、2P目「配信」の月別時間グラフ（8月92.3h・9月66.4h・11月66.9h等）と完全一致させる
      if (yearHint && monthHint && !domEl('calExpOptShowExcluded')?.checked) {
        const offSt = getOfficialMonthlyMergedStreamTotals(yearHint, monthHint);
        if (offSt) {
          if (/配信\s*\d+\s*回\s*[(（][^）)]*[)）]/.test(s)) {
            s = s.replace(/配信\s*\d+\s*回\s*[(（][^）)]*[)）]/, `配信 ${offSt.count}回(${offSt.durJa})`);
          } else if (/配信\s*\d+\s*回/.test(s)) {
            s = s.replace(/配信\s*\d+\s*回/, `配信 ${offSt.count}回`);
          }
        }
      }
      return s;
    }

    // カレンダー・一覧ヘッダー右上のイベント種別ピル定義（「Live N」固定表記を実種別「特典会」「リリイベ」「Live」等に置換）
    const EVENT_BADGE_TYPE_ORDER = [
      'Live', 'ライブ', 'ワンマン', 'ツアー', '対バン', 'LIVE (Guest)', 'フェス',
      'リリイベ', 'リリースイベント', 'ファンミ', 'Online Live', 'オンラインライブ', '特典会', 'お話会', 'チェキ会', 'その他'
    ];

    // カレンダー・一覧内のイベントバッジ（リリイベ・特典会・Live すべて共通のローズ系ピル配色）と完全一致するスタイルを返す
    function resolveCalHeaderEventPillStyle(_rawType, isDark) {
      if (isDark) {
        return {
          bgCss: 'rgba(244, 63, 94, 0.22)',
          borderCss: 'rgba(251, 113, 133, 0.46)',
          fgCss: '#fecdd3',
          baseHex: '#f43f5e'
        };
      }
      return {
        bgCss: 'rgb(252, 230, 236)',
        borderCss: 'rgb(237, 194, 204)',
        fgCss: 'rgb(146, 23, 57)',
        baseHex: '#e11d48'
      };
    }

    function getMonthEventBreakdownBadges(yearNum, monthNum, expectedTotal, isDark) {
      if (!yearNum || !monthNum || typeof appData !== 'object' || !Array.isArray(appData.events)) {
        return null;
      }
      const showExcl = Boolean(domEl('calExpOptShowExcluded')?.checked);
      const monthEvs = appData.events.filter(e =>
        e &&
        Number(e.year) === Number(yearNum) &&
        Number(e.month) === Number(monthNum) &&
        (showExcl || (!e.isExcluded && !e.isError))
      );
      if (!monthEvs.length) return null;

      const freq = new Map();
      monthEvs.forEach(e => {
        const tp = cleanOneLine(e.type || 'Live') || 'Live';
        freq.set(tp, (freq.get(tp) || 0) + 1);
      });

      const entries = Array.from(freq.entries()).sort((a, b) => {
        const ia = EVENT_BADGE_TYPE_ORDER.indexOf(a[0]);
        const ib = EVENT_BADGE_TYPE_ORDER.indexOf(b[0]);
        if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
        return b[1] - a[1] || a[0].localeCompare(b[0], 'ja');
      });

      // その月のイベントがすべて「Live」のみ（例：2月・5月・7月）の場合は元の「Live N」ピルをそのまま維持
      if (entries.length === 1 && /^live$/i.test(entries[0][0])) {
        return null;
      }

      const sumCnt = entries.reduce((acc, it) => acc + it[1], 0);
      if (expectedTotal > 0 && sumCnt !== expectedTotal) {
        const st = resolveCalHeaderEventPillStyle('Live', isDark);
        return [{ label: `Event ${expectedTotal}`, ...st }];
      }

      return entries.map(([tp, cnt]) => ({
        label: `${tp} ${cnt}`,
        ...resolveCalHeaderEventPillStyle(tp, isDark)
      }));
    }

    function buildCleanCalExportTitle(tagText, rawHeading, rawSubLine, forcedKind = '') {
      const sh = getShared();
      const st = (sh && typeof sh.getState === 'function') ? (sh.getState() || {}) : {};
      const tag = cleanOneLine(tagText || '');
      const head = cleanOneLine(rawHeading || '');
      const sub = cleanOneLine(rawSubLine || '');
      const combined = `${tag} ${head} ${sub}`;

      let year = 0;
      const mYear = head.match(/(20\d{2})\s*年/) || tag.match(/(20\d{2})\s*年?/) || combined.match(/\b(20\d{2})\b/);
      if (mYear) year = Number(mYear[1]);
      else if (Number(st.calExpYear) >= 2000) year = Number(st.calExpYear);

      let month = 0;
      const mHeadM = head.match(/(?:20\d{2}\s*[年./-]\s*)?(\d{1,2})\s*月/);
      const mTagM = tag.match(/(?:20\d{2}\s*[年./-]\s*)?(\d{1,2})\s*月/);
      const mTagDot = tag.match(/^20\d{2}\s*[./-]\s*(\d{1,2})$/);
      const mTagBare = tag.match(/^(\d{1,2})$/);
      if (mHeadM && Number(mHeadM[1]) >= 1 && Number(mHeadM[1]) <= 12) {
        month = Number(mHeadM[1]);
      } else if (mTagM && Number(mTagM[1]) >= 1 && Number(mTagM[1]) <= 12) {
        month = Number(mTagM[1]);
      } else if (mTagDot && Number(mTagDot[1]) >= 1 && Number(mTagDot[1]) <= 12) {
        month = Number(mTagDot[1]);
      } else if (mTagBare && Number(mTagBare[1]) >= 1 && Number(mTagBare[1]) <= 12) {
        month = Number(mTagBare[1]);
      } else {
        const mEn = sub.toUpperCase().match(/\b(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|JAN|FEB|MAR|APR|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\b/);
        if (mEn && EN_MONTH_MAP[mEn[1]]) month = EN_MONTH_MAP[mEn[1]];
      }

      let pageFrac = '';
      const mPage = `${head} ${tag}`.match(/(?:[(（\[]|\bPage\s*)(\d+\s*\/\s*\d+)[)）\]]?/i);
      if (mPage) {
        const normFrac = mPage[1].replace(/\s+/g, '');
        const parts = normFrac.split('/');
        if (Number(parts[1]) >= 2) pageFrac = normFrac;
      }

      let kindBracket = forcedKind || '';
      if (!kindBracket) {
        if (/ハイライト|Highlight/i.test(combined) || extractHighlightTotalsSubLine(sub)) {
          kindBracket = 'ハイライト';
        } else if (/一覧|リスト|Schedule\s*List|\bList\b/i.test(combined)) {
          kindBracket = '一覧';
        } else if (/カレンダー|Calendar/i.test(combined)) {
          kindBracket = 'カレンダー';
        } else {
          const gOn = domEl('calExpTypeBtn-grid')?.classList.contains('cal-exp-type-chk-on');
          const lOn = domEl('calExpTypeBtn-list')?.classList.contains('cal-exp-type-chk-on');
          const hOn = domEl('calExpTypeBtn-highlight')?.classList.contains('cal-exp-type-chk-on');
          if (hOn && !gOn && !lOn) kindBracket = 'ハイライト';
          else if (lOn && !gOn) kindBracket = '一覧';
          else if (gOn && !lOn) kindBracket = 'カレンダー';
        }
      }
      if (kindBracket === 'SKIP_TREND') kindBracket = '';

      const reportWord = resolveUnifiedReportWord();
      const datePart = (year && month)
        ? `${year}年${month}月`
        : (month ? `${month}月` : (year ? `${year}年` : ''));
      const mainTitle = `${datePart ? datePart + ' ' : ''}${reportWord}`.trim();
      const badgeLabel = (kindBracket && !reportWord.includes(`【${kindBracket}】`) && !reportWord.includes(kindBracket))
        ? kindBracket
        : '';
      const pageSuffix = (pageFrac && isCalPageNumberEnabled()) ? `(${pageFrac})` : '';

      return {
        year,
        month,
        mainTitle,
        badgeLabel,
        pageSuffix,
        kindBracket,
        fullText: `${mainTitle}${badgeLabel ? ` | ${badgeLabel}` : ''}${pageSuffix ? ' ' + pageSuffix : ''}`
      };
    }

    function isSummaryBadgesExplicitlyEnabled() {
      const chk = domEl('calExpOptSummary');
      return !chk || !!chk.checked;
    }

    function drawCleanCalExportHeaderBarPt(ctx, topY, widthPt, headerHPt, tagText, heading, subLine, badges, palOpt, rightPillsSnapshot = null, forcedKind = '') {
      const y0 = Number(topY) || 0;
      const wPt = Number(widthPt) || 841.89;
      const hPt = Number(headerHPt) || 34;
      const bgFill = (palOpt && palOpt.pageBg) || (palOpt && palOpt.headerBg) || '';
      const isDark = parseDarkFromBgColor(bgFill);
      const pal = { ...getPalette(isDark), ...(palOpt || {}) };
      const shPalNow = getShared()?.CAL_EXP_PALETTES?.[isDark ? 'dark' : 'light'];
      const pageBg = !isDark
        ? '#ffffff'
        : (isDesignMode4()
            ? '#201924'
            : (isDesignMode3()
                ? '#120e24'
                : (isDesignMode2()
                    ? '#16171c'
                    : ((shPalNow && (shPalNow.headerBg || shPalNow.pageBg)) || '#11131f'))));

      const tSpec = buildCleanCalExportTitle(tagText, heading, subLine, forcedKind);
      const isHighlightSheet = tSpec.kindBracket === 'ハイライト' || forcedKind === 'ハイライト';
      const totalsSubLine = isHighlightSheet ? extractHighlightTotalsSubLine(subLine, tSpec.year, tSpec.month) : '';
      const hasSubTotals = Boolean(totalsSubLine);
      const wScale = Math.max(0.76, wPt / WIDE_W_PT);
      const padX = Math.round(wPt * (16.0 / 841.89) * 10) / 10;

      const prevFlag = window.__inCleanCalHeaderDraw;
      window.__inCleanCalHeaderDraw = true;
      try {
        ctx.save();
        ctx.fillStyle = pageBg;
        if (origProtoFillRect) origProtoFillRect.call(ctx, 0, y0, wPt, hPt + 0.8);
        else ctx.fillRect(0, y0, wPt, hPt + 0.8);

        if (isDesignMode4()) {
          ctx.fillStyle = isDark ? '#e58fa6' : '#e48da4';
          const ribH = Math.max(1.8, 2.2 * wScale);
          if (origProtoFillRect) origProtoFillRect.call(ctx, 0, y0, wPt, ribH);
          else ctx.fillRect(0, y0, wPt, ribH);
        } else if (isDesignMode3() && isDark) {
          const washG = ctx.createLinearGradient(0, y0, wPt * 0.48, y0);
          washG.addColorStop(0, isDark ? 'rgba(139, 92, 246, 0.09)' : 'rgba(139, 92, 246, 0.055)');
          washG.addColorStop(1, 'rgba(139, 92, 246, 0.00)');
          ctx.fillStyle = washG;
          if (origProtoFillRect) origProtoFillRect.call(ctx, 0, y0, wPt * 0.48, hPt);
          else ctx.fillRect(0, y0, wPt * 0.48, hPt);
        }

        const titleY = hasSubTotals
          ? (y0 + Math.max(10.6 * wScale, hPt * 0.34))
          : (y0 + hPt * 0.51);
        let rightLimitX = wPt - padX;

        if (rightPillsSnapshot && rightPillsSnapshot.canvas && isSummaryBadgesExplicitlyEnabled()) {
          const snap = rightPillsSnapshot;
          const destY = y0 + (hPt - snap.heightPt) / 2 + snap.offsetYPt;
          if (origProtoDrawImage) {
            origProtoDrawImage.call(ctx, snap.canvas, 0, 0, snap.canvas.width, snap.canvas.height, snap.leftPt, destY, snap.widthPt, snap.heightPt);
          } else {
            ctx.drawImage(snap.canvas, 0, 0, snap.canvas.width, snap.canvas.height, snap.leftPt, destY, snap.widthPt, snap.heightPt);
          }
          rightLimitX = snap.leftPt - 8;
        } else {
          const showBadges = !isHighlightSheet && isSummaryBadgesExplicitlyEnabled() && Array.isArray(badges) && badges.length > 0;
          if (showBadges) {
            const expandedBadges = [];
            badges.forEach(b => {
              const bTxt = cleanOneLine((b && (b.badgeText || b.label || b.text)) || '');
              const mLive = bTxt.match(/^Live\s+(\d+)$/i);
              if (mLive && tSpec.year && tSpec.month) {
                const origEvHex = (b && (b.accent || b.fg || b.hex || b.color)) || '';
                const rep = getMonthEventBreakdownBadges(tSpec.year, tSpec.month, Number(mLive[1]), isDark);
                if (rep && rep.length) {
                  rep.forEach(rb => expandedBadges.push({ label: rb.label, color: origEvHex || rb.baseHex }));
                  return;
                }
              }
              expandedBadges.push(b);
            });
            let rx = wPt - padX;
            expandedBadges.slice().reverse().forEach(b => {
              const bTxt = cleanOneLine((b && (b.badgeText || b.label || b.text)) || '');
              if (!bTxt) return;
              const bHex = (b && (b.accent || b.fg || b.hex || b.color)) || '#7c5cc4';
              ctx.font = '700 6.8px "Inter", "Noto Sans JP", sans-serif';
              const bw = Math.ceil(ctx.measureText(bTxt).width) + 9.4;
              if (rx - bw < wPt * 0.34) return;
              rx -= bw;
              drawPillBadge(ctx, rx, titleY - 5.4, 10.8, bTxt, bHex, isDark, 6.8);
              rx -= 3.8;
            });
            rightLimitX = rx - 6;
          }
        }

        drawUnifiedTitleTextAndPipe(
          ctx,
          padX,
          titleY,
          tSpec.mainTitle,
          tSpec.badgeLabel,
          tSpec.pageSuffix,
          rightLimitX,
          wScale,
          isDark,
          origProtoFillText ? (s, tx, ty) => origProtoFillText.call(ctx, s, tx, ty) : null,
          origProtoStroke ? () => origProtoStroke.call(ctx) : null
        );

        if (hasSubTotals) {
          const subY = y0 + Math.min(hPt - 5.2 * wScale, Math.max(titleY + 13.0 * wScale, hPt * 0.76));
          const subPt = Math.round(7.6 * wScale * 100) / 100;
          ctx.font = `500 ${subPt}px "Inter", "Noto Sans JP", sans-serif`;
          ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const fittedSub = truncText(ctx, totalsSubLine, wPt - padX * 2);
          if (origProtoFillText) origProtoFillText.call(ctx, fittedSub, padX, subY);
          else ctx.fillText(fittedSub, padX, subY);
        }

        const lineY = y0 + hPt - 0.5;
        ctx.strokeStyle = isDesignMode4() ? (isDark ? 'rgba(232, 175, 204, 0.22)' : 'rgba(226, 186, 202, 0.60)') : (isDesignMode3() ? (isDark ? 'rgba(196, 181, 253, 0.16)' : 'rgba(139, 92, 246, 0.16)') : (isDesignMode2() ? (isDark ? '#232530' : '#e2e4ec') : (pal.headerBorder || (isDark ? '#2a2444' : '#e3e1ee'))));
        ctx.lineWidth = 0.8;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(isBentoCardDesign() ? 0 : padX, lineY);
        ctx.lineTo(isBentoCardDesign() ? wPt : (wPt - padX), lineY);
        if (origProtoStroke) origProtoStroke.call(ctx);
        else ctx.stroke();

        ctx.restore();
      } finally {
        window.__inCleanCalHeaderDraw = prevFlag;
      }
    }

    // -----------------------------------------------------------------------
    // カレンダー書き出し（一覧 ＆ カレンダー）：余白活用タイトル自動折り返し描画エンジン (v328)
    // -----------------------------------------------------------------------
    const NO_LINE_START_RE = /^[、。，．・：；？！?!）】\]｝」』〕〉》›»…‥ー〜~ゝゞ々ァィゥェォッャュョヮヵヶぁぃぅぇぉっゃゅょゎ]/;
    const NO_LINE_END_RE = /[（【\[｛「『〔〈《‹«]$/;

    function parseFontSizePtFromCss(fontStr, fallbackPt = 8.4) {
      const m = String(fontStr || '').match(/(\d+(?:\.\d+)?)px/i);
      return m ? Math.max(5.5, Number(m[1])) : fallbackPt;
    }

    function measureRawWidth(ctx, str) {
      if (!str) return 0;
      if (origProtoMeasureText) return origProtoMeasureText.call(ctx, str).width || 0;
      return ctx.measureText(str).width || 0;
    }

    function truncateOneLineExact(ctx, text, maxW) {
      const s = String(text == null ? '' : text);
      if (!s || maxW <= 4) return '';
      if (measureRawWidth(ctx, s) <= maxW) return s;
      let lo = 0;
      let hi = s.length;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (measureRawWidth(ctx, s.slice(0, mid) + '…') <= maxW) lo = mid;
        else hi = mid - 1;
      }
      return lo > 0 ? (s.slice(0, lo) + '…') : '…';
    }

    // 1行目と2行目以降で異なる最大幅（カレンダーセル内の時刻・タグ下スペース活用用）にも対応した禁則配慮ラッパー
    function wrapTitleLinesVarWidth(ctx, fullText, firstLineMaxW, nextLineMaxW, maxLines) {
      const s = String(fullText || '').trim();
      if (!s) return [''];
      const w1 = Math.max(14, Number(firstLineMaxW) || 40);
      const wN = Math.max(14, Number(nextLineMaxW) || w1);
      if (maxLines <= 1) return [truncateOneLineExact(ctx, s, w1)];
      if (measureRawWidth(ctx, s) <= w1) return [s];

      const lines = [];
      let rem = s;
      for (let li = 0; li < maxLines; li++) {
        if (!rem) break;
        const curMaxW = li === 0 ? w1 : wN;
        if (li === maxLines - 1) {
          lines.push(truncateOneLineExact(ctx, rem, curMaxW));
          break;
        }
        if (measureRawWidth(ctx, rem) <= curMaxW) {
          lines.push(rem);
          break;
        }
        let lo = 1;
        let hi = rem.length;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if (measureRawWidth(ctx, rem.slice(0, mid)) <= curMaxW) lo = mid;
          else hi = mid - 1;
        }
        let cut = Math.max(1, lo);
        if (cut < rem.length && cut > 2) {
          if (NO_LINE_START_RE.test(rem.slice(cut))) cut -= 1;
          else if (NO_LINE_END_RE.test(rem.slice(0, cut))) cut -= 1;
        }
        lines.push(rem.slice(0, cut));
        rem = rem.slice(cut).trimStart();
      }
      return lines.length ? lines : [truncateOneLineExact(ctx, s, w1)];
    }

    // 可能な限り多くの省略タイトルがまず2段目（2行）を使えるよう優先配分し、さらに余裕があれば3〜4行目を配分
    function allocateExtraHeightBudget(candidates, totalAvailPt, firstExtraH, nextExtraH, maxCapLines = 4) {
      let remPt = Math.max(0, Number(totalAvailPt) || 0);
      let usedPt = 0;
      if (remPt < firstExtraH - 0.35 || !candidates.length) return 0;

      for (let passTarget = 2; passTarget <= maxCapLines; passTarget++) {
        const stepCost = passTarget === 2 ? firstExtraH : nextExtraH;
        if (remPt + 0.35 < stepCost) break;
        let progressed = false;
        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          if (c.neededLines >= passTarget && c.allocLines < passTarget) {
            if (remPt + 0.35 < stepCost) break;
            c.allocLines += 1;
            remPt -= stepCost;
            usedPt += stepCost;
            progressed = true;
          }
        }
        if (!progressed) break;
      }
      return usedPt;
    }

    function hasPotentialTruncatedText(textsArr) {
      return (textsArr || []).some(t => {
        if (!t) return false;
        const s = String(t.text || '');
        return Boolean(t.wasTruncatedByHelper || MAYBE_ELLIPSIS_RE.test(s) || _observedTruncMultiMap.has(s));
      });
    }

    function extractScheduleListRowContext(rwTexts, titleEntry, curYear, curMonth, curDay) {
      let rowMonth = curMonth;
      let rowDay = curDay;
      let rowTime = '';
      let rowNoTime = false;
      let rowBadge = '';

      (rwTexts || []).forEach(t => {
        const s = String((t && t.text) || '').trim();
        if (!s || t === titleEntry) return;
        const mDate = s.match(/^(\d{1,2})\/(\d{1,2})(?:\s*[(（][日月火水木金土][)）])?$/);
        if (mDate) {
          const mm = Number(mDate[1]);
          const dd = Number(mDate[2]);
          if (mm >= 1 && mm <= 12) rowMonth = mm;
          if (dd >= 1 && dd <= 31) rowDay = dd;
          return;
        }
        if (/^[(（][日月火水木金土][)）]$/.test(s)) return;
        const mTime = s.match(/^(\d{1,2}:\d{2})$/);
        if (mTime) {
          rowTime = normalizeHHMMStr(mTime[1]);
          return;
        }
        if (/^[-ー－―–—]$/.test(s)) {
          rowNoTime = true;
          return;
        }
        if (!rowBadge && s.length <= 14) {
          rowBadge = s;
        }
      });

      let rowYear = curYear;
      if (curYear && curMonth && rowMonth && rowMonth !== curMonth) {
        if (curMonth === 12 && rowMonth === 1) rowYear = curYear + 1;
        else if (curMonth === 1 && rowMonth === 12) rowYear = curYear - 1;
      }
      return { year: rowYear, month: rowMonth, day: rowDay, time: rowTime, noTime: rowNoTime, badge: rowBadge };
    }

    function resolveActiveCalExpPageBg(isDark) {
      if (!isDark) return '#ffffff';
      const shPal = getShared()?.CAL_EXP_PALETTES?.dark;
      if (shPal && shPal.pageBg) return shPal.pageBg;
      if (isDesignMode4()) return '#18131a';
      if (isDesignMode3()) return '#0b0816';
      if (isDesignMode2()) return isDark ? '#0e0f12' : '#ffffff';
      return isDark ? '#11131f' : '#ffffff';
    }

    // 文字インクや1px白ハイライト枠を除外し、領域本来の支配的な塗り背景色（週末色・交互行色・デザイン背景色・チップ色）を正確に抽出
    function sampleDominantBgFromImageData(dataArr, isDark, fallbackCss) {
      if (!dataArr || dataArr.length < 16) return fallbackCss;
      const totalPx = dataArr.length >> 2;
      const step = Math.max(1, Math.floor(totalPx / 240)) * 4;
      const samples = [];
      for (let p = 0; p < dataArr.length; p += step) {
        if (dataArr[p + 3] < 210) continue;
        const r = dataArr[p], g = dataArr[p + 1], b = dataArr[p + 2];
        samples.push({ r, g, b, lum: r + g + b });
      }
      if (!samples.length) return fallbackCss;
      samples.sort((a, b) => a.lum - b.lum);

      // Lightモードは上位45%（暗い文字インクを除外）、Darkモードは下位45%（明るい文字インクを除外）の中で最頻出RGBクラスターを採用
      const slice = isDark
        ? samples.slice(0, Math.max(1, Math.ceil(samples.length * 0.45)))
        : samples.slice(Math.floor(samples.length * 0.55));
      const buckets = new Map();
      let bestBucket = null;
      slice.forEach(sp => {
        const key = `${sp.r >> 1}_${sp.g >> 1}_${sp.b >> 1}`;
        let bk = buckets.get(key);
        if (!bk) {
          bk = { count: 0, sumR: 0, sumG: 0, sumB: 0, isPureWhite: (sp.r >= 254 && sp.g >= 254 && sp.b >= 254) };
          buckets.set(key, bk);
        }
        bk.count += 1;
        bk.sumR += sp.r;
        bk.sumG += sp.g;
        bk.sumB += sp.b;
        if (!bestBucket || bk.count > bestBucket.count) bestBucket = bk;
      });
      // Lightモードで1px白枠だけが混入し他に十分な面積の有色背景バケットがある場合は有色側を優先
      if (!isDark && bestBucket && bestBucket.isPureWhite && buckets.size >= 2) {
        let secondBest = null;
        buckets.forEach(bk => {
          if (!bk.isPureWhite && (!secondBest || bk.count > secondBest.count)) secondBest = bk;
        });
        if (secondBest && secondBest.count >= bestBucket.count * 0.55) {
          bestBucket = secondBest;
        }
      }
      if (!bestBucket || bestBucket.count <= 0) return fallbackCss;
      return `rgb(${Math.round(bestBucket.sumR / bestBucket.count)}, ${Math.round(bestBucket.sumG / bestBucket.count)}, ${Math.round(bestBucket.sumB / bestBucket.count)})`;
    }

    function sampleCleanCanvasRectBgCss(targetCtx, maxW, maxH, pxL, pxR, pxT, pxB, isDark, fallbackCss) {
      try {
        const x0 = Math.max(0, Math.min(maxW - 1, Math.round(pxL)));
        const x1 = Math.max(x0, Math.min(maxW, Math.round(pxR)));
        const y0 = Math.max(0, Math.min(maxH - 1, Math.round(pxT)));
        const y1 = Math.max(y0, Math.min(maxH, Math.round(pxB)));
        if (x1 - x0 < 3 || y1 - y0 < 2) return fallbackCss;
        const img = targetCtx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        return sampleDominantBgFromImageData(img, isDark, fallbackCss);
      } catch (e) {
        return fallbackCss;
      }
    }

    // 1) 「一覧（スケジュールリスト）」の各列で余白を活用したタイトル2段（〜4段）折り返し再描画（背景色完全保持・白抜けゼロ）
    function reflowCalExportScheduleListColumns(cv, ctx, band, isDark, pageEndYPt, yearHint, monthHint) {
      const allTexts = Array.isArray(band.allBodyTexts) ? band.allBodyTexts : [];
      if (allTexts.length < 2 || !hasPotentialTruncatedText(allTexts)) return;
      if (!origProtoDrawImage || !origProtoFillRect || !origProtoFillText || !band.transform) return;

      const scX = band.transform.a || 1;
      const scY = band.transform.d || scX;
      const wPt = band.widthPt;
      const bodyTopPt = band.topY + band.headerHPt + 1.5;
      const pageBotLimitPt = pageEndYPt - 5.5;
      if (pageBotLimitPt <= bodyTopPt + 36) return;

      const fallbackPageBg = resolveActiveCalExpPageBg(isDark);
      const padX = Math.round(wPt * (16.0 / 841.89) * 10) / 10;

      // 縦の列区切り線を抽出（1〜3列）
      const rawVXs = (band.vLines || [])
        .filter(vl => vl.x > 60 && vl.x < wPt - 60 && vl.y1 > bodyTopPt + 36 && vl.y0 < pageBotLimitPt)
        .map(vl => vl.x)
        .sort((a, b) => a - b);
      const divXs = [];
      rawVXs.forEach(vx => {
        if (!divXs.length || Math.abs(vx - divXs[divXs.length - 1]) > 18) divXs.push(vx);
      });

      let columns = [];
      if (divXs.length >= 1) {
        const edges = [Math.max(4, padX - 4), ...divXs, wPt - Math.max(4, padX - 4)];
        for (let c = 0; c < edges.length - 1; c++) {
          columns.push({
            left: c === 0 ? edges[c] : edges[c] + 2.5,
            right: c === edges.length - 2 ? edges[c + 1] : edges[c + 1] - 2.5
          });
        }
      } else {
        const dateXs = allTexts
          .filter(t => /^\d{1,2}\/\d{1,2}/.test(t.text.trim()))
          .map(t => t.leftEdgeX)
          .sort((a, b) => a - b);
        const colStarts = [];
        dateXs.forEach(dx => {
          if (!colStarts.length || dx - colStarts[colStarts.length - 1] > 110) colStarts.push(dx);
        });
        if (colStarts.length >= 2) {
          for (let c = 0; c < colStarts.length; c++) {
            columns.push({
              left: Math.max(4, colStarts[c] - 4),
              right: c < colStarts.length - 1 ? (colStarts[c + 1] - 7) : (wPt - Math.max(4, padX - 4))
            });
          }
        } else {
          columns.push({ left: Math.max(4, padX - 4), right: wPt - Math.max(4, padX - 4) });
        }
      }

      let maxExtendedColBottomPt = 0;
      let runningMonth = Number(monthHint) || 0;
      let runningDay = 0;
      const consumedRecIds = new Set();

      columns.forEach(col => {
        const colW = col.right - col.left;
        if (colW < 100) return;

        const colTexts = allTexts
          .filter(t => t.leftEdgeX >= col.left - 3 && t.leftEdgeX < col.right - 3 && t.y >= bodyTopPt && t.y <= pageBotLimitPt + 6)
          .sort((a, b) => (a.y - b.y) || (a.leftEdgeX - b.leftEdgeX));
        if (colTexts.length < 2) return;

        // 左端の日付直下に描画される小さな祝日サブテキスト（例: 元日 / 成人の日）を分離
        const holidaySubs = [];
        const mainTexts = [];
        colTexts.forEach(t => {
          const s = t.text.trim();
          if (!s) return;
          const isDate = /^\d{1,2}\/\d{1,2}/.test(s);
          const isTime = /^\d{1,2}:\d{2}$/.test(s);
          const fp = parseFontSizePtFromCss(t.font, 8.4);
          const hasSiblingAtSameY = colTexts.some(o => o !== t && Math.abs(o.y - t.y) <= 2.5);
          if (!isDate && !isTime && !t.isTruncated && !hasSiblingAtSameY && t.leftEdgeX < col.left + 46 && fp <= 7.6) {
            holidaySubs.push(t);
          } else {
            mainTexts.push(t);
          }
        });
        if (!mainTexts.length) return;

        const rows = [];
        mainTexts.forEach(t => {
          const last = rows[rows.length - 1];
          if (last && Math.abs(t.y - last.midY) <= 2.6) {
            last.texts.push(t);
            last.midY = last.texts.reduce((a, x) => a + x.y, 0) / last.texts.length;
          } else {
            rows.push({
              texts: [t],
              midY: t.y,
              holidaySub: null,
              titleEntry: null,
              allocLines: 1,
              neededLines: 1,
              untruncateSingleLine: false,
              effMaxW: 0
            });
          }
        });
        if (!rows.length) return;

        holidaySubs.forEach(hs => {
          for (let i = rows.length - 1; i >= 0; i--) {
            if (rows[i].midY <= hs.y && hs.y - rows[i].midY <= 14.0) {
              rows[i].holidaySub = hs;
              break;
            }
          }
        });

        // この列内の日付区切り横線を取得（先頭行より下の区切り線のみ）
        const colHLines = [];
        (band.hLines || [])
          .filter(hl => {
            const ovLeft = Math.max(col.left, hl.x0);
            const ovRight = Math.min(col.right, hl.x1);
            return (ovRight - ovLeft) >= colW * 0.42 && hl.y > rows[0].midY + 2.0 && hl.y < pageBotLimitPt;
          })
          .sort((a, b) => a.y - b.y)
          .forEach(hl => {
            if (!colHLines.length || Math.abs(hl.y - colHLines[colHLines.length - 1]) > 3.0) {
              colHLines.push(hl.y);
            }
          });

        // 上から順に日付（MM/DD）・時刻・種別バッジを追跡し、各行の正確な日付コンテキストで省略タイトルを復元
        rows.forEach(rw => {
          const orderedByX = rw.texts.slice().sort((a, b) => a.leftEdgeX - b.leftEdgeX);
          const nonMeta = orderedByX.filter(t => {
            const s = t.text.trim();
            return (
              t.textAlign !== 'center' &&
              !/^\d{1,2}\/\d{1,2}(?:\s*[(（][日月火水木金土][)）])?$/.test(s) &&
              !/^[(（][日月火水木金土][)）]$/.test(s) &&
              !/^\d{1,2}:\d{2}$/.test(s) &&
              !/^[-ー－―–—]$/.test(s)
            );
          });
          const candTitle = orderedByX.find(t => t.wasTruncatedByHelper || MAYBE_ELLIPSIS_RE.test(t.text.trim()))
            || (nonMeta.length ? nonMeta[nonMeta.length - 1] : null);
          rw.titleEntry = candTitle || null;

          const rCtx = extractScheduleListRowContext(orderedByX, rw.titleEntry, Number(yearHint) || 0, runningMonth, runningDay);
          if (rCtx.month) runningMonth = rCtx.month;
          if (rCtx.day) runningDay = rCtx.day;

          if (rw.titleEntry) {
            const te = rw.titleEntry;
            const teStr = String(te.text || '');
            if (te.wasTruncatedByHelper || MAYBE_ELLIPSIS_RE.test(teStr) || _observedTruncMultiMap.has(teStr)) {
              const resolved = resolveExactContextualFullTitle(teStr, rCtx, consumedRecIds);
              if (resolved && resolved.fullText && resolved.fullText !== teStr) {
                te.isTruncated = true;
                te.fullText = resolved.fullText;
                if (resolved.maxW > 0) te.truncMaxW = resolved.maxW;
              } else {
                te.isTruncated = false;
                te.fullText = '';
              }
            }
          }
        });

        if (!rows.some(rw => rw.titleEntry && rw.titleEntry.isTruncated && rw.titleEntry.fullText)) return;

        const sameDayDeltas = [];
        for (let i = 0; i < rows.length - 1; i++) {
          const yA = rows[i].midY, yB = rows[i + 1].midY;
          const hasDiv = colHLines.some(hy => hy > yA + 1 && hy < yB - 1);
          if (!hasDiv && (yB - yA) >= 9.0 && (yB - yA) <= 21.0) {
            sameDayDeltas.push(yB - yA);
          }
        }
        sameDayDeltas.sort((a, b) => a - b);
        const sampleFontPt = parseFontSizePtFromCss((rows.find(r => r.titleEntry)?.titleEntry || mainTexts[0]).font, 8.4);
        const stdRowH = sameDayDeltas.length
          ? sameDayDeltas[Math.floor(sameDayDeltas.length / 2)]
          : Math.max(12.2, sampleFontPt * 1.55);

        // 2段表示時の行送りと1行目の微上シフト（既存1行スロット内の余白を活かしてより多くの行を2段化可能にする）
        const lineAdv = Math.round(Math.max(sampleFontPt * 1.16, Math.min(stdRowH * 0.80, sampleFontPt + 1.8)) * 100) / 100;
        const upShift = Math.round(Math.min(1.9, sampleFontPt * 0.20) * 100) / 100;
        const firstExtraH = Math.round(Math.max(sampleFontPt * 0.88, lineAdv - upShift * 1.10) * 100) / 100;

        const lastRow = rows[rows.length - 1];
        const lastRowBotPt = Math.max(
          lastRow.midY + stdRowH * 0.54,
          lastRow.holidaySub ? (lastRow.holidaySub.y + 4.6) : 0
        );
        const rawSparePt = Math.max(0, pageBotLimitPt - lastRowBotPt);

        // 各省略行について：列右端までの余裕幅で1行全文が収まるか、2〜4行への折り返しが必要かを判定
        const truncCandidates = [];
        let hasSingleLineFix = false;
        rows.forEach(rw => {
          const te = rw.titleEntry;
          if (!te || !te.isTruncated || !te.fullText) return;
          ctx.font = te.font;
          const safeColMaxW = Math.max(28, (col.right - 3.5) - te.x);
          const effMaxW = te.truncMaxW > 0
            ? Math.max(te.truncMaxW, safeColMaxW)
            : safeColMaxW;
          rw.effMaxW = effMaxW;

          if (measureRawWidth(ctx, te.fullText) <= effMaxW) {
            // 残り1〜2文字等で安全幅内に1行のまま全文収まる場合は高さ消費ゼロで「…」を解消
            rw.untruncateSingleLine = true;
            hasSingleLineFix = true;
            return;
          }
          const probeLines = wrapTitleLinesVarWidth(ctx, te.fullText, effMaxW, effMaxW, 4);
          if (probeLines.length >= 2) {
            rw.neededLines = probeLines.length;
            truncCandidates.push(rw);
          }
        });

        // 日付区切り線前後の余白を最大1.5ptずつ緩やかに詰めることで、余白がわずかに足りない列でも2段折り返し数を最大化
        const numDivTransitions = colHLines.length;
        const maxDivCompressTotal = numDivTransitions * 1.5;
        const totalAvailBudgetPt = rawSparePt + maxDivCompressTotal;

        const usedExtraPt = allocateExtraHeightBudget(truncCandidates, totalAvailBudgetPt, firstExtraH, lineAdv, 4);
        if (usedExtraPt <= 0 && !hasSingleLineFix) return;

        const neededCompressPt = Math.max(0, Math.min(maxDivCompressTotal, usedExtraPt - rawSparePt));
        const compressPerDivPt = numDivTransitions > 0 ? (neededCompressPt / numDivTransitions) : 0;

        const snapTopPt = Math.max(bodyTopPt, rows[0].midY - stdRowH * 0.60);
        const snapBotPt = Math.min(cv.height / scY - 1, lastRowBotPt + 1.5);
        const sx = Math.max(0, Math.floor(col.left * scX));
        const sy = Math.max(0, Math.floor(snapTopPt * scY));
        const sw = Math.min(cv.width - sx, Math.ceil((col.right - col.left) * scX));
        const shPx = Math.min(cv.height - sy, Math.ceil((snapBotPt - snapTopPt) * scY));
        if (sw < 20 || shPx < 20) return;

        const colSnap = document.createElement('canvas');
        colSnap.__isAnnualSummaryCanvas = true;
        colSnap.width = sw;
        colSnap.height = shPx;
        const sCtx = colSnap.getContext('2d');
        origProtoDrawImage.call(sCtx, cv, sx, sy, sw, shPx, 0, 0, sw, shPx);

        const actualLeftPt = sx / scX;
        const actualTopPt = sy / scY;
        const actualWPt = sw / scX;

        const nonDateLeftXs = mainTexts
          .filter(t => !/^\d{1,2}\/\d{1,2}/.test(t.text.trim()))
          .map(t => (t.textAlign === 'center' ? (t.leftEdgeX - 6) : t.leftEdgeX))
          .filter(v => v > col.left + 26);
        const dateGutterRightPt = nonDateLeftXs.length
          ? Math.max(col.left + 26, Math.min(...nonDateLeftXs) - 2.0)
          : (col.left + 44);

        const copyStripFromSnap = (srcLeftPt, srcRightPt, srcTopPt, srcBotPt, dstTopPt) => {
          const cL = Math.max(actualLeftPt, srcLeftPt);
          const cR = Math.min(actualLeftPt + actualWPt, srcRightPt);
          const cT = Math.max(actualTopPt, srcTopPt);
          const cB = Math.min(actualTopPt + shPx / scY, srcBotPt);
          if (cR - cL <= 0.5 || cB - cT <= 0.4) return;
          const pxX = Math.max(0, Math.round((cL - actualLeftPt) * scX));
          const pxY = Math.max(0, Math.round((cT - actualTopPt) * scY));
          const pxW = Math.min(sw - pxX, Math.round((cR - cL) * scX));
          const pxH = Math.min(shPx - pxY, Math.round((cB - cT) * scY));
          if (pxW <= 0 || pxH <= 0) return;
          origProtoDrawImage.call(ctx, colSnap, pxX, pxY, pxW, pxH, pxX / scX + actualLeftPt, dstTopPt + (cT - srcTopPt), pxW / scX, pxH / scY);
        };

        // 列の実際のベース背景色をクリア前に実ピクセルから抽出（#fdf9fa やカード背景色を完全維持）
        const colBaseBgCss = (pageBotLimitPt - snapBotPt >= 3.0)
          ? sampleCleanCanvasRectBgCss(ctx, cv.width, cv.height, (actualLeftPt + 4) * scX, (actualLeftPt + actualWPt - 4) * scX, (snapBotPt + 0.8) * scY, pageBotLimitPt * scY, isDark, fallbackPageBg)
          : sampleCleanCanvasRectBgCss(sCtx, sw, shPx, Math.max(0, sw - Math.round(28 * scX)), sw - 2, 2, shPx - 2, isDark, fallbackPageBg);

        const sampleListRowBgCss = (rTopPt, rBotPt, titleLeftPt) => {
          const sampleLeftPt = Math.max(actualLeftPt + 4, titleLeftPt || (dateGutterRightPt + 32));
          const sampleRightPt = actualLeftPt + actualWPt - 1.2;
          return sampleCleanCanvasRectBgCss(
            sCtx,
            sw,
            shPx,
            (sampleLeftPt - actualLeftPt) * scX,
            (sampleRightPt - actualLeftPt) * scX,
            (rTopPt + 0.6 - actualTopPt) * scY,
            (rBotPt - 0.6 - actualTopPt) * scY,
            isDark,
            colBaseBgCss
          );
        };

        const clearBotPt = Math.min(cv.height / scY - 1.0, snapBotPt + Math.max(0, usedExtraPt - neededCompressPt) + 3.0);
        ctx.fillStyle = colBaseBgCss;
        origProtoFillRect.call(ctx, actualLeftPt, actualTopPt, actualWPt, clearBotPt - actualTopPt);

        let cumShiftPt = 0;
        let protectedGutterBottomSrcPt = -1;

        for (let i = 0; i < rows.length; i++) {
          const rw = rows[i];
          const prevDiv = i > 0
            ? colHLines.find(hy => hy > rows[i - 1].midY + 0.8 && hy < rw.midY - 0.8)
            : null;
          const nextDiv = i < rows.length - 1
            ? colHLines.find(hy => hy > rw.midY + 0.8 && hy < rows[i + 1].midY - 0.8)
            : null;

          if (prevDiv && compressPerDivPt > 0) {
            cumShiftPt -= compressPerDivPt * 0.5;
          }

          const rTop = i === 0
            ? actualTopPt
            : (prevDiv ? (prevDiv + 1.1) : ((rows[i - 1].midY + rw.midY) / 2));
          const rBot = i === rows.length - 1
            ? snapBotPt
            : (nextDiv ? (nextDiv - 1.1) : ((rw.midY + rows[i + 1].midY) / 2));

          const rowBgCss = sampleListRowBgCss(rTop, rBot, rw.titleEntry ? rw.titleEntry.x : 0);
          let wrappedLines = null;
          let rowExtraH = 0;
          if (!rw.untruncateSingleLine && rw.allocLines >= 2 && rw.titleEntry) {
            ctx.font = rw.titleEntry.font;
            const candWrapped = wrapTitleLinesVarWidth(ctx, rw.titleEntry.fullText, rw.effMaxW, rw.effMaxW, rw.allocLines);
            if (candWrapped.length >= 2) {
              wrappedLines = candWrapped;
              rowExtraH = firstExtraH + Math.max(0, candWrapped.length - 2) * lineAdv;
            }
          }

          // 行全体（左の日付・時刻・バッジ列の下部に増えた2段目余白も含む）を行固有の背景色（週末色・カード色）で先に均一塗り
          ctx.fillStyle = rowBgCss;
          origProtoFillRect.call(
            ctx,
            actualLeftPt,
            rTop + cumShiftPt - 0.3,
            actualWPt,
            (rBot - rTop) + rowExtraH + 0.8
          );

          if (protectedGutterBottomSrcPt > rTop + 0.2) {
            const splitY = Math.min(rBot, protectedGutterBottomSrcPt);
            copyStripFromSnap(dateGutterRightPt, actualLeftPt + actualWPt, rTop, splitY, rTop + cumShiftPt);
            if (rBot > splitY + 0.2) {
              copyStripFromSnap(actualLeftPt, actualLeftPt + actualWPt, splitY, rBot, splitY + cumShiftPt);
            }
          } else {
            copyStripFromSnap(actualLeftPt, actualLeftPt + actualWPt, rTop, rBot, rTop + cumShiftPt);
          }

          if (rw.holidaySub) {
            const holBot = Math.min(nextDiv ? (nextDiv - 1.1) : snapBotPt, rw.holidaySub.y + 5.8);
            if (holBot > rBot + 0.3) {
              copyStripFromSnap(actualLeftPt, dateGutterRightPt, rBot, holBot, rBot + cumShiftPt);
              protectedGutterBottomSrcPt = holBot;
            }
          } else if (prevDiv) {
            protectedGutterBottomSrcPt = -1;
          }

          if (rw.untruncateSingleLine && rw.titleEntry) {
            const te = rw.titleEntry;
            ctx.fillStyle = rowBgCss;
            origProtoFillRect.call(
              ctx,
              te.x - 0.8,
              rTop + cumShiftPt,
              Math.max(10, (actualLeftPt + actualWPt - 0.5) - (te.x - 0.8)),
              (rBot - rTop) + 0.4
            );
            ctx.font = te.font;
            ctx.fillStyle = te.fillStyle || (isDark ? '#f8fafc' : '#1e293b');
            ctx.textAlign = 'left';
            ctx.textBaseline = te.textBaseline || 'middle';
            origProtoFillText.call(ctx, te.fullText, te.x, te.y + cumShiftPt);
          } else if (wrappedLines && rw.titleEntry) {
            const te = rw.titleEntry;
            ctx.fillStyle = rowBgCss;
            origProtoFillRect.call(
              ctx,
              te.x - 0.8,
              rTop + cumShiftPt,
              Math.max(10, (actualLeftPt + actualWPt - 0.5) - (te.x - 0.8)),
              (rBot - rTop) + rowExtraH + 0.6
            );

            ctx.font = te.font;
            ctx.fillStyle = te.fillStyle || (isDark ? '#f8fafc' : '#1e293b');
            ctx.textAlign = 'left';
            ctx.textBaseline = te.textBaseline || 'middle';
            const firstLineY = te.y + cumShiftPt - upShift;
            wrappedLines.forEach((lnStr, li) => {
              origProtoFillText.call(ctx, lnStr, te.x, firstLineY + li * lineAdv);
            });
            cumShiftPt += rowExtraH;
          }

          if (nextDiv) {
            if (compressPerDivPt > 0) {
              cumShiftPt -= compressPerDivPt * 0.5;
            }
            copyStripFromSnap(actualLeftPt, actualLeftPt + actualWPt, nextDiv - 1.1, nextDiv + 1.1, (nextDiv - 1.1) + cumShiftPt);
          }
        }

        maxExtendedColBottomPt = Math.max(maxExtendedColBottomPt, snapBotPt + cumShiftPt);
      });

      // 折り返しによって列の下端が元の縦区切り線下端より少し伸びた場合、縦区切り線も自然な長さまで延長
      if (divXs.length >= 1 && maxExtendedColBottomPt > bodyTopPt + 40 && origProtoBeginPath && origProtoMoveTo && origProtoLineTo && origProtoStroke) {
        const pal = getPalette(isDark);
        ctx.save();
        ctx.strokeStyle = pal.colDivider || pal.headerBorder || (isDark ? '#241f3b' : '#e5e3ef');
        ctx.lineWidth = 0.75;
        ctx.setLineDash([]);
        divXs.forEach(vx => {
          const origMaxY = Math.max(bodyTopPt, ...(band.vLines || []).filter(vl => Math.abs(vl.x - vx) < 4).map(vl => vl.y1));
          if (maxExtendedColBottomPt > origMaxY + 1) {
            origProtoBeginPath.call(ctx);
            origProtoMoveTo.call(ctx, vx, origMaxY - 0.5);
            origProtoLineTo.call(ctx, vx, Math.min(pageEndYPt - 4.5, maxExtendedColBottomPt));
            origProtoStroke.call(ctx);
          }
        });
        ctx.restore();
      }
    }

    // 2) 「カレンダー（月間7列グリッド）」の各日付セルで余白を活用したタイトル2段（〜4段）折り返し再描画
    function reflowCalExportGridCells(cv, ctx, band, isDark, pageEndYPt, yearHint, monthHint) {
      const allTexts = Array.isArray(band.allBodyTexts) ? band.allBodyTexts : [];
      if (allTexts.length < 7 || !hasPotentialTruncatedText(allTexts)) return;
      if (!origProtoDrawImage || !origProtoFillRect || !origProtoFillText || !band.transform) return;

      const scX = band.transform.a || 1;
      const scY = band.transform.d || scX;
      const bodyTopPt = band.topY + band.headerHPt;

      // 2桁日付（10〜31）が先頭1文字（1〜3）に誤マッチしない厳格な日付番号パーサー
      function parseCalendarCellDayToken(rawText) {
        const s = String(rawText || '').trim();
        const m = s.match(/^(?:(\d{1,2})\/)?(3[01]|[12]\d|0?[1-9])(?!\d)日?(?:\s*[(（][日月火水木金土][)）])?$/);
        if (!m) return null;
        const dd = Number(m[2]);
        if (!Number.isFinite(dd) || dd < 1 || dd > 31) return null;
        const mm = m[1] ? Number(m[1]) : 0;
        if (m[1] && (!Number.isFinite(mm) || mm < 1 || mm > 12)) return null;
        return { explicitMonth: mm, day: dd };
      }

      // 曜日列（日曜始まり／月曜始まり）と週インデックスからセルの正確な（年・月・日）を確定するヘルパー
      function resolveCalendarGridCellYMD(yBase, mBase, rowIdx, colIdx, firstColJsDow, tok) {
        if (!tok) return { year: yBase, month: mBase, day: 0 };
        const dd = tok.day;
        let y = Number(yBase) || 0;
        let m = Number(mBase) || 0;
        if (tok.explicitMonth) {
          const expM = tok.explicitMonth;
          if (m === 1 && expM === 12 && y) y -= 1;
          else if (m === 12 && expM === 1 && y) y += 1;
          return { year: y, month: expM, day: dd };
        }
        if (!y || !m) return { year: y, month: m, day: dd };

        const expectedJsDow = (firstColJsDow + colIdx) % 7;
        const dimCur = new Date(y, m, 0).getDate();
        const minCurD = Math.max(1, rowIdx * 7 - 5);
        const maxCurD = Math.min(dimCur, (rowIdx + 1) * 7);
        if (dd >= minCurD && dd <= maxCurD && new Date(y, m - 1, dd).getDay() === expectedJsDow) {
          return { year: y, month: m, day: dd };
        }

        const prevY = m === 1 ? (y - 1) : y;
        const prevM = m === 1 ? 12 : (m - 1);
        const dimPrev = new Date(prevY, prevM, 0).getDate();
        if (rowIdx === 0 && dd >= 22 && dd <= dimPrev && new Date(prevY, prevM - 1, dd).getDay() === expectedJsDow) {
          return { year: prevY, month: prevM, day: dd };
        }

        const nextY = m === 12 ? (y + 1) : y;
        const nextM = m === 12 ? 1 : (m + 1);
        const dimNext = new Date(nextY, nextM, 0).getDate();
        if (rowIdx >= 3 && dd <= 14 && dd <= dimNext && new Date(nextY, nextM - 1, dd).getDay() === expectedJsDow) {
          return { year: nextY, month: nextM, day: dd };
        }

        return { year: y, month: m, day: dd };
      }

      // 7曜日の列見出し（「日 SUN」等の日英併記含む）から7列のX座標と開始曜日（日曜=0 / 月曜=1）を特定
      const dowTexts = allTexts
        .filter(t => t.y >= bodyTopPt - 2 && t.y <= bodyTopPt + 62 && CAL_GRID_DOW_HEADER_RE.test(t.text.trim()))
        .map(t => ({ cx: t.leftEdgeX + t.width / 2, y: t.y, raw: t.text.trim() }))
        .sort((a, b) => a.cx - b.cx);

      const dowCenters = [];
      dowTexts.forEach(d => {
        if (!dowCenters.length || d.cx - dowCenters[dowCenters.length - 1].cx > 35) {
          dowCenters.push(d);
        }
      });
      if (dowCenters.length !== 7) return;
      const firstColJsDow = /(?:月|MON)/i.test(dowCenters[0].raw) ? 1 : 0;

      let colW = (dowCenters[6].cx - dowCenters[0].cx) / 6;
      if (colW < 55) return;
      let gridLeftPt = dowCenters[0].cx - colW / 2;
      const dowHeaderMaxY = Math.max(...dowCenters.map(d => d.y));

      // セル矩形が捕捉できている場合はその実座標で gridLeftPt と colW を精密補正
      const matchingCellRects = (band.rects || []).filter(r =>
        r.y >= dowHeaderMaxY - 3 && r.y <= pageEndYPt && Math.abs(r.w - colW) <= 10 && r.h >= 30
      );
      if (matchingCellRects.length >= 7) {
        const minCellX = Math.min(...matchingCellRects.map(r => r.x));
        const medCellW = matchingCellRects.map(r => r.w).sort((a, b) => a - b)[Math.floor(matchingCellRects.length / 2)];
        if (Math.abs(minCellX - gridLeftPt) <= 12) {
          gridLeftPt = minCellX;
          colW = medCellW;
        }
      }

      // 週ごとの行境界Y座標を収集（1: パス/矩形境界、2: 横グリッド線、3: 日付番号テキストYクラスタからのフォールバック）
      const candRowYs = [];
      matchingCellRects.forEach(r => {
        candRowYs.push(r.y, r.y + r.h);
      });
      (band.rects || []).forEach(r => {
        if (r.y >= dowHeaderMaxY - 3 && r.y <= pageEndYPt && r.w >= colW * 6.0 && r.h >= 110) {
          candRowYs.push(r.y, r.y + r.h);
        }
      });
      (band.hLines || []).forEach(hl => {
        if ((hl.x1 - hl.x0) >= colW * 5.8 && hl.y >= dowHeaderMaxY + 1 && hl.y <= pageEndYPt) {
          candRowYs.push(hl.y);
        }
      });
      candRowYs.sort((a, b) => a - b);
      let rowYs = [];
      candRowYs.forEach(ry => {
        if (!rowYs.length || ry - rowYs[rowYs.length - 1] > 24) {
          rowYs.push(ry);
        }
      });

      // フォールバック：日付番号（1〜31）のY座標クラスタから週境界を算出
      if (rowYs.length < 4) {
        const dayNumYs = allTexts
          .filter(t => t.y > dowHeaderMaxY + 2 && t.y < pageEndYPt - 15 && Boolean(parseCalendarCellDayToken(t.text)))
          .map(t => t.y)
          .sort((a, b) => a - b);
        const weekHeaderYs = [];
        dayNumYs.forEach(dy => {
          if (!weekHeaderYs.length || dy - weekHeaderYs[weekHeaderYs.length - 1] > 28) {
            weekHeaderYs.push(dy);
          }
        });
        if (weekHeaderYs.length >= 4) {
          const weekPitch = (weekHeaderYs[weekHeaderYs.length - 1] - weekHeaderYs[0]) / (weekHeaderYs.length - 1);
          const topOffset = Math.min(14, Math.max(6, weekHeaderYs[0] - (dowHeaderMaxY + 6)));
          rowYs = weekHeaderYs.map(wy => wy - topOffset);
          rowYs.push(Math.min(pageEndYPt - 5, rowYs[rowYs.length - 1] + weekPitch));
        }
      }
      if (rowYs.length < 4) return;

      const shCalPal = getShared()?.CAL_EXP_PALETTES?.[isDark ? 'dark' : 'light'];
      const defaultCellBg = (shCalPal && shCalPal.cellBg)
        || (isDesignMode4() ? (isDark ? '#1e1824' : '#ffffff') : (isDesignMode3() ? (isDark ? '#151029' : '#ffffff') : (isDark ? (isDesignMode2() ? '#121318' : '#11131f') : '#ffffff')));
      const defaultWeekendBg = (shCalPal && shCalPal.weekendBg) || defaultCellBg;

      function sampleCleanBackgroundCss(leftPt, rightPt, topPt, botPt, fallbackCss) {
        return sampleCleanCanvasRectBgCss(
          ctx,
          cv.width,
          cv.height,
          leftPt * scX,
          rightPt * scX,
          topPt * scY,
          botPt * scY,
          isDark,
          fallbackCss
        );
      }

      const consumedRecIds = new Set();

      for (let r = 0; r < rowYs.length - 1; r++) {
        const cTop = rowYs[r];
        const cBot = rowYs[r + 1];
        const cellH = cBot - cTop;
        if (cellH < 34) continue;

        for (let c = 0; c < 7; c++) {
          const cLeft = gridLeftPt + c * colW;
          const cRight = cLeft + colW;

          const cellTexts = allTexts
            .filter(t => t.leftEdgeX >= cLeft - 0.8 && t.leftEdgeX < cRight - 1.2 && t.y > cTop + 0.5 && t.y < cBot - 0.5)
            .sort((a, b) => (a.y - b.y) || (a.leftEdgeX - b.leftEdgeX));

          if (!cellTexts.length || !hasPotentialTruncatedText(cellTexts)) continue;
          if (cellTexts.some(t => /^(?:\+\s*他\s*\d+|ほか\s*\d+|\+\s*\d+\s*件)/.test(t.text.trim()))) continue;

          // セル左上の日付番号から正確な（年・月・日）を算出（前月・翌月のはみ出しセルも正確に判定）
          let itemsStartTopPt = cTop + 2.0;
          let cellYear = Number(yearHint) || 0;
          let cellMonth = Number(monthHint) || 0;
          let cellDay = 0;

          const dayNumEntry = cellTexts.find(t =>
            t.y <= cTop + 24 &&
            Boolean(parseCalendarCellDayToken(t.text))
          );
          if (dayNumEntry) {
            const parsedDayTok = parseCalendarCellDayToken(dayNumEntry.text);
            if (parsedDayTok) {
              const resolvedYMD = resolveCalendarGridCellYMD(cellYear, cellMonth, r, c, firstColJsDow, parsedDayTok);
              cellYear = resolvedYMD.year;
              cellMonth = resolvedYMD.month;
              cellDay = resolvedYMD.day;
            }

            const headerLineTexts = cellTexts.filter(t => Math.abs(t.y - dayNumEntry.y) <= 3.2 && !MAYBE_ELLIPSIS_RE.test(t.text.trim()));
            const maxHdrY = Math.max(...headerLineTexts.map(t => t.y));
            itemsStartTopPt = Math.max(itemsStartTopPt, maxHdrY + 5.6);

            const subHol = cellTexts.find(t =>
              !MAYBE_ELLIPSIS_RE.test(t.text.trim()) &&
              t.y > maxHdrY + 2.5 &&
              t.y <= maxHdrY + 10.5 &&
              t.text.trim().length <= 7 &&
              parseFontSizePtFromCss(t.font, 7.2) <= 6.8 &&
              !cellTexts.some(o => o !== t && Math.abs(o.y - t.y) <= 2.4) &&
              /(?:日|分|節|休日|振替)/.test(t.text)
            );
            if (subHol) {
              itemsStartTopPt = Math.max(itemsStartTopPt, subHol.y + 5.0);
            }
          }

          const cellBottomLimitPt = cBot - 2.2;
          (band.images || []).forEach(im => {
            const ovX = Math.min(cRight, im.x + im.w) - Math.max(cLeft, im.x);
            const ovY = Math.min(cBot, im.y + im.h) - Math.max(cTop, im.y);
            if (ovX > 4 && ovY > 4) {
              itemsStartTopPt = Math.max(itemsStartTopPt, im.y + im.h + 1.8);
            }
          });

          const itemTexts = cellTexts.filter(t => t.y > itemsStartTopPt);
          if (!itemTexts.length || !hasPotentialTruncatedText(itemTexts)) continue;

          const rows = [];
          itemTexts.forEach(t => {
            const last = rows[rows.length - 1];
            if (last && Math.abs(t.y - last.midY) <= 2.8) {
              last.texts.push(t);
              last.midY = last.texts.reduce((a, x) => a + x.y, 0) / last.texts.length;
            } else {
              rows.push({
                texts: [t],
                midY: t.y,
                titleEntry: null,
                allocLines: 1,
                neededLines: 1,
                untruncateSingleLine: false,
                wLine1: 0,
                wLine2: 0,
                line2X: 0
              });
            }
          });
          if (!rows.length) continue;

          // セル内の各アイテム行ごとに時刻・種別バッジとセルの日付（cellYear/cellMonth/cellDay）を照合して正確な全文タイトルを特定
          rows.forEach(rw => {
            const orderedByX = rw.texts.slice().sort((a, b) => a.leftEdgeX - b.leftEdgeX);
            const nonMeta = orderedByX.filter(t => {
              const s = t.text.trim();
              return t.textAlign !== 'center' && !/^\d{1,2}:\d{2}$/.test(s) && !/^[-ー－―–—]$/.test(s);
            });
            const candTitle = orderedByX.find(t => t.wasTruncatedByHelper || MAYBE_ELLIPSIS_RE.test(t.text.trim()))
              || (nonMeta.length ? nonMeta[nonMeta.length - 1] : null);
            rw.titleEntry = candTitle || null;
            if (!rw.titleEntry) return;

            let rowTime = '';
            let rowNoTime = false;
            let rowBadge = '';
            orderedByX.forEach(t => {
              if (t === rw.titleEntry) return;
              const s = t.text.trim();
              if (/^\d{1,2}:\d{2}$/.test(s)) rowTime = normalizeHHMMStr(s);
              else if (/^[-ー－―–—]$/.test(s)) rowNoTime = true;
              else if (!rowBadge && s.length <= 14) rowBadge = s;
            });
            if (!rowTime) {
              const mInlineTime = String(rw.titleEntry.text || '').match(/^(\d{1,2}:\d{2})\s+/);
              if (mInlineTime) rowTime = normalizeHHMMStr(mInlineTime[1]);
            }

            const te = rw.titleEntry;
            const teStr = String(te.text || '');
            if (te.wasTruncatedByHelper || MAYBE_ELLIPSIS_RE.test(teStr) || _observedTruncMultiMap.has(teStr)) {
              const resolved = resolveExactContextualFullTitle(
                teStr,
                { year: cellYear, month: cellMonth, day: cellDay, time: rowTime, noTime: rowNoTime, badge: rowBadge },
                consumedRecIds
              );
              if (resolved && resolved.fullText && resolved.fullText !== teStr) {
                te.isTruncated = true;
                te.fullText = resolved.fullText;
                if (resolved.maxW > 0) te.truncMaxW = resolved.maxW;
              } else {
                te.isTruncated = false;
                te.fullText = '';
              }
            }
          });

          if (!rows.some(rw => rw.titleEntry && rw.titleEntry.isTruncated && rw.titleEntry.fullText)) continue;

          const sampleFp = parseFontSizePtFromCss((rows.find(rw => rw.titleEntry)?.titleEntry || itemTexts[0]).font, 7.2);
          const rowDeltas = [];
          for (let i = 0; i < rows.length - 1; i++) {
            const d = rows[i + 1].midY - rows[i].midY;
            if (d >= 7.2 && d <= 24.0) rowDeltas.push(d);
          }
          rowDeltas.sort((a, b) => a - b);
          const stdRowH = rowDeltas.length
            ? rowDeltas[Math.floor(rowDeltas.length / 2)]
            : Math.max(10.5, sampleFp * 1.50);
          const lineAdv = Math.round(Math.max(sampleFp * 1.15, Math.min(stdRowH * 0.82, sampleFp + 1.6)) * 100) / 100;
          const upShift = Math.round(Math.min(1.0, sampleFp * 0.14) * 100) / 100;
          const firstExtraH = Math.round(Math.max(sampleFp * 0.88, lineAdv - upShift) * 100) / 100;

          const lastItemBotPt = rows[rows.length - 1].midY + stdRowH * 0.52;
          const sparePt = Math.max(0, cellBottomLimitPt - lastItemBotPt);

          const truncCandidates = [];
          let hasSingleLineFix = false;
          rows.forEach(rw => {
            const te = rw.titleEntry;
            if (!te || !te.isTruncated || !te.fullText) return;
            ctx.font = te.font;

            const rightTextLimitX = cRight - 2.6;
            const wLine1 = Math.max(16, rightTextLimitX - te.x);
            // 2行目以降は時刻やタグの下のスペースも使えるようセル内左端（左アクセントバーの内側）から開始
            const minRowTextX = Math.min(...rw.texts.map(t =>
              t.textAlign === 'center' ? Math.max(cLeft + 4.8, t.leftEdgeX - 3.2) : t.leftEdgeX
            ));
            const line2X = rw.texts.length >= 2
              ? Math.max(cLeft + 5.0, Math.min(te.x, minRowTextX))
              : te.x;
            const wLine2 = Math.max(wLine1, rightTextLimitX - line2X);

            rw.wLine1 = wLine1;
            rw.wLine2 = wLine2;
            rw.line2X = line2X;

            if (measureRawWidth(ctx, te.fullText) <= wLine1) {
              rw.untruncateSingleLine = true;
              hasSingleLineFix = true;
              return;
            }
            const probeLines = wrapTitleLinesVarWidth(ctx, te.fullText, wLine1, wLine2, 4);
            if (probeLines.length >= 2) {
              rw.neededLines = probeLines.length;
              truncCandidates.push(rw);
            }
          });

          const usedExtraPt = allocateExtraHeightBudget(truncCandidates, sparePt, firstExtraH, lineAdv, 4);
          if (usedExtraPt <= 0 && !hasSingleLineFix) continue;

          const colFallbackBg = (c === 0 || c === 6) ? defaultWeekendBg : defaultCellBg;
          const topStripBotPt = Math.max(cTop + 4.5, Math.min(cTop + 12.0, itemsStartTopPt - 0.5));
          const cellBgFromTop = sampleCleanBackgroundCss(
            cLeft + colW * 0.46,
            cRight - 2.5,
            cTop + 1.8,
            topStripBotPt,
            ''
          );
          const cellBgCss = (sparePt >= 3.0)
            ? sampleCleanBackgroundCss(cLeft + 4.0, cRight - 4.0, lastItemBotPt + 1.0, cellBottomLimitPt, cellBgFromTop || colFallbackBg)
            : (cellBgFromTop || colFallbackBg);

          const snapLeftPt = cLeft + 1.1;
          const snapRightPt = cRight - 1.1;
          const snapTopPt = Math.max(itemsStartTopPt - 0.4, rows[0].midY - stdRowH * 0.55);
          const snapBotPt = Math.min(cellBottomLimitPt, lastItemBotPt + 0.8);

          const sx = Math.max(0, Math.floor(snapLeftPt * scX));
          const sy = Math.max(0, Math.floor(snapTopPt * scY));
          const sw = Math.min(cv.width - sx, Math.ceil((snapRightPt - snapLeftPt) * scX));
          const shPx = Math.min(cv.height - sy, Math.ceil((snapBotPt - snapTopPt) * scY));
          if (sw < 16 || shPx < 10) continue;

          const cellSnap = document.createElement('canvas');
          cellSnap.__isAnnualSummaryCanvas = true;
          cellSnap.width = sw;
          cellSnap.height = shPx;
          const sCtx = cellSnap.getContext('2d');
          origProtoDrawImage.call(sCtx, cv, sx, sy, sw, shPx, 0, 0, sw, shPx);

          const actLPt = sx / scX;
          const actTPt = sy / scY;
          const actWPt = sw / scX;

          // 退避済みのスナップショット上から各アイテムチップの正確な内部背景色を抽出
          const sampleRowChipBgFromSnap = (te, midYPt) => {
            return sampleCleanCanvasRectBgCss(
              sCtx,
              sw,
              shPx,
              (te.x - actLPt) * scX,
              (actWPt - 2.4) * scX,
              (midYPt - 2.6 - actTPt) * scY,
              (midYPt + 2.6 - actTPt) * scY,
              isDark,
              cellBgCss
            );
          };

          const copySnapRect = (srcLeftPt, srcRightPt, srcTopPt, srcBotPt, dstLeftPt, dstTopPt, dstWPtOpt, dstHPtOpt) => {
            const cL = Math.max(actLPt, srcLeftPt);
            const cR = Math.min(actLPt + actWPt, srcRightPt);
            const cT = Math.max(actTPt, srcTopPt);
            const cB = Math.min(actTPt + shPx / scY, srcBotPt);
            if (cR - cL <= 0.25 || cB - cT <= 0.25) return;
            const pxX = Math.max(0, Math.round((cL - actLPt) * scX));
            const pxY = Math.max(0, Math.round((cT - actTPt) * scY));
            const pxW = Math.min(sw - pxX, Math.max(1, Math.round((cR - cL) * scX)));
            const pxH = Math.min(shPx - pxY, Math.max(1, Math.round((cB - cT) * scY)));
            origProtoDrawImage.call(
              ctx,
              cellSnap,
              pxX, pxY, pxW, pxH,
              dstLeftPt !== undefined ? dstLeftPt : cL,
              dstTopPt,
              dstWPtOpt !== undefined ? dstWPtOpt : (pxW / scX),
              dstHPtOpt !== undefined ? dstHPtOpt : (pxH / scY)
            );
          };

          const rowChipBgs = rows.map(rw => rw.titleEntry ? sampleRowChipBgFromSnap(rw.titleEntry, rw.midY) : cellBgCss);

          ctx.fillStyle = cellBgCss;
          origProtoFillRect.call(ctx, actLPt, actTPt, actWPt, Math.max(10, cellBottomLimitPt - actTPt));

          let cumShiftPt = 0;
          for (let i = 0; i < rows.length; i++) {
            const rw = rows[i];
            const rTop = i === 0 ? actTPt : ((rows[i - 1].midY + rw.midY) / 2);
            const rBot = i === rows.length - 1 ? snapBotPt : ((rw.midY + rows[i + 1].midY) / 2);
            const sliceH = rBot - rTop;
            const rowChipBg = rowChipBgs[i];
            const clearRightPt = Math.max((rw.titleEntry ? rw.titleEntry.x : actLPt) + 10, (actLPt + actWPt) - 1.5);

            if (rw.untruncateSingleLine && rw.titleEntry) {
              const te = rw.titleEntry;
              copySnapRect(actLPt, actLPt + actWPt, rTop, rBot, actLPt, rTop + cumShiftPt);
              ctx.fillStyle = rowChipBg;
              origProtoFillRect.call(ctx, te.x - 0.5, rTop + 1.0 + cumShiftPt, clearRightPt - (te.x - 0.5), Math.max(5, sliceH - 2.0));
              ctx.font = te.font;
              ctx.fillStyle = te.fillStyle || (isDark ? '#f8fafc' : '#1e293b');
              ctx.textAlign = 'left';
              ctx.textBaseline = te.textBaseline || 'middle';
              origProtoFillText.call(ctx, te.fullText, te.x, te.y + cumShiftPt);
              continue;
            }

            if (rw.allocLines >= 2 && rw.titleEntry) {
              const te = rw.titleEntry;
              ctx.font = te.font;
              const wrapped = wrapTitleLinesVarWidth(ctx, te.fullText, rw.wLine1, rw.wLine2, rw.allocLines);
              if (wrapped.length >= 2) {
                const rowExtraH = firstExtraH + Math.max(0, wrapped.length - 2) * lineAdv;
                const capBotH = Math.min(2.0, sliceH * 0.22);
                const innerLeftPt = Math.max(actLPt + 3.6, rw.line2X - 0.8);

                // 1) 上段（時刻・分類ピル・上角丸枠）は1:1等倍でそのままコピー（ピルが縦伸びしない）
                copySnapRect(actLPt, actLPt + actWPt, rTop, rBot - capBotH, actLPt, rTop + cumShiftPt);

                // 2) 追加された2段目領域：左端アクセントバー＆右端枠線のみ中心から縦延長し、内部はチップ背景色で均一塗り
                const midBandTop = Math.max(rTop + 1.5, rw.midY - 1.0);
                const midBandBot = Math.min(rBot - capBotH, rw.midY + 1.0);
                copySnapRect(actLPt, innerLeftPt, midBandTop, midBandBot, actLPt, (rBot - capBotH) + cumShiftPt - 0.2, innerLeftPt - actLPt, rowExtraH + 0.5);
                copySnapRect(clearRightPt, actLPt + actWPt, midBandTop, midBandBot, clearRightPt, (rBot - capBotH) + cumShiftPt - 0.2, (actLPt + actWPt) - clearRightPt, rowExtraH + 0.5);

                ctx.fillStyle = rowChipBg;
                origProtoFillRect.call(
                  ctx,
                  innerLeftPt,
                  (rBot - capBotH) + cumShiftPt - 0.3,
                  Math.max(8, clearRightPt - innerLeftPt),
                  rowExtraH + 0.7
                );

                // 3) 下端キャップ（下角丸枠＋行間余白）を1:1等倍でコピー
                copySnapRect(actLPt, actLPt + actWPt, rBot - capBotH, rBot, actLPt, (rBot - capBotH) + cumShiftPt + rowExtraH);

                // 4) 1行目の旧省略タイトル領域のみチップ背景色でクリアし、1行目〜N行目をシャープに描画
                ctx.fillStyle = rowChipBg;
                origProtoFillRect.call(
                  ctx,
                  te.x - 0.5,
                  rTop + 1.1 + cumShiftPt,
                  Math.max(8, clearRightPt - (te.x - 0.5)),
                  Math.max(5, sliceH - capBotH - 1.0)
                );

                ctx.font = te.font;
                ctx.fillStyle = te.fillStyle || (isDark ? '#f8fafc' : '#1e293b');
                ctx.textAlign = 'left';
                ctx.textBaseline = te.textBaseline || 'middle';
                const firstLineY = te.y + cumShiftPt - upShift;
                wrapped.forEach((lnStr, li) => {
                  const drawX = li === 0 ? te.x : rw.line2X;
                  origProtoFillText.call(ctx, lnStr, drawX, firstLineY + li * lineAdv);
                });

                cumShiftPt += rowExtraH;
                continue;
              }
            }
            copySnapRect(actLPt, actLPt + actWPt, rTop, rBot, actLPt, rTop + cumShiftPt);
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    function redrawOverviewStreamCountByDuration(ctx, geom, year, endMonth, isDark, showAvg, pageBg, wScale, rawFillRect, rawFillText, rawStroke) {
      if (!ctx || !geom || !geom.title || !geom.m1 || !geom.m12) return;
      const ds = buildFullAnnualDataset(year, endMonth);
      const st = ds && ds.streaming;
      if (!st) return;

      const durBuckets = st.durationBuckets || resolveUnifiedStreamDurationBuckets();
      const series = durBuckets.map(b => ({
        label: b.label,
        color: getActiveDesignMode() === '4' ? tuneResultHexForDesign4Pastel(resolveCanonicalDurationBucketColor(b.minSec, isDark), isDark) : resolveCanonicalDurationBucketColor(b.minSec, isDark),
        values: (st.monthlyCntByDur && st.monthlyCntByDur[b.label]) || Array(12).fill(0)
      }));
      const activeSeries = series.filter(sr => sr.values.some(v => Number(v) > 0));
      const drawSeries = activeSeries.length ? activeSeries : series.slice(0, 1);

      const totals = Array(12).fill(0);
      drawSeries.forEach(sr => {
        for (let m = 0; m < 12; m++) totals[m] += Number(sr.values[m]) || 0;
      });
      const activeSum = totals.slice(0, endMonth).reduce((a, b) => a + b, 0);
      const effDiv = (Number(ds.monthsDiv) > 0) ? Number(ds.monthsDiv) : Math.max(1, endMonth);
      const avgVal = activeSum / effDiv;

      const sc = Number(wScale) > 0 ? Number(wScale) : 1;
      const doFillRect = typeof rawFillRect === 'function' ? rawFillRect : (rx, ry, rw, rh) => ctx.fillRect(rx, ry, rw, rh);
      const doFillText = typeof rawFillText === 'function' ? rawFillText : (tx, px, py) => ctx.fillText(tx, px, py);
      const doStroke = typeof rawStroke === 'function' ? rawStroke : () => ctx.stroke();

      const slotW = (geom.m12.x - geom.m1.x) / 11;
      if (!(slotW > 6)) return;
      const chartLeftX = geom.title.x;
      const plotLeft = geom.m1.x - slotW * 0.5;
      const plotRight = geom.m12.x + slotW * 0.5;
      const maxClearRight = geom.col2X > plotRight
        ? Math.min(geom.col2X - 6 * sc, Math.max(plotRight + 8 * sc, geom.rightLimitX || (plotRight + 8 * sc)))
        : (plotRight + 8 * sc);

      const titleFontPx = geom.title.fontPx || (10.5 * sc);
      const titleBase = geom.title.baseline || 'alphabetic';
      const titleBotY = (titleBase === 'top' || titleBase === 'hanging')
        ? (geom.title.y + titleFontPx * 1.15)
        : (titleBase === 'middle' ? (geom.title.y + titleFontPx * 0.65) : (geom.title.y + titleFontPx * 0.28));

      const mFontPx = geom.m1.fontPx || (7.5 * sc);
      const mBase = geom.m1.baseline || 'alphabetic';
      const mTopY = (mBase === 'top' || mBase === 'hanging')
        ? geom.m1.y
        : (mBase === 'middle' ? (geom.m1.y - mFontPx * 0.52) : (geom.m1.y - mFontPx * 0.88));
      const mBotY = mTopY + mFontPx * 1.28;

      const clearTopY = titleBotY + 3.2 * sc;
      const clearBotY = mBotY + 2.4 * sc;
      const clearLeftX = Math.max(0, Math.min(chartLeftX, plotLeft) - 4 * sc);

      ctx.save();
      ctx.fillStyle = pageBg;
      doFillRect(clearLeftX, clearTopY, Math.max(20, maxClearRight - clearLeftX), Math.max(20, clearBotY - clearTopY));

      const prepared = [];
      series.forEach(sr => {
        const srSum = sr.values.slice(0, endMonth).reduce((a, b) => a + (Number(b) || 0), 0);
        if (series.length > 2 && srSum <= 0) return;
        prepared.push({ color: sr.color, text: `${sr.label} (${Math.round(srSum)})` });
      });

      const availLegW = Math.max(80 * sc, maxClearRight - chartLeftX - 2 * sc);
      let legFp = Math.max(6.0 * sc, (geom.legFontPx && geom.legFontPx > 4) ? Math.min(geom.legFontPx, 7.6 * sc) : (7.2 * sc));
      let boxSz = legFp * 0.76;
      let boxTextGap = boxSz + 2.0 * sc;
      let itemGap = 6.2 * sc;

      const measureLegTotalW = (fp, btg, ig) => {
        ctx.font = `600 ${fp}px "Inter", "Noto Sans JP", sans-serif`;
        return prepared.reduce((acc, it, idx) => acc + btg + ctx.measureText(it.text).width + (idx < prepared.length - 1 ? ig : 0), 0);
      };
      if (prepared.length > 0 && measureLegTotalW(legFp, boxTextGap, itemGap) > availLegW) {
        for (const ratioTry of [0.93, 0.87, 0.81, 0.76]) {
          const candFp = Math.round(legFp * ratioTry * 100) / 100;
          const candBox = candFp * 0.75;
          const candBtg = candBox + 1.6 * sc;
          const candIg = Math.max(3.0 * sc, 4.6 * sc * ratioTry);
          if (measureLegTotalW(candFp, candBtg, candIg) <= availLegW || ratioTry === 0.76) {
            legFp = candFp;
            boxSz = candBox;
            boxTextGap = candBtg;
            itemGap = candIg;
            break;
          }
        }
      }

      let legMidY = clearTopY + legFp * 0.68 + 1.5 * sc;
      let legLines = 1;
      if (prepared.length > 0) {
        ctx.font = `600 ${legFp}px "Inter", "Noto Sans JP", sans-serif`;
        let lx = chartLeftX;
        prepared.forEach(it => {
          const tw = ctx.measureText(it.text).width;
          const fullW = boxTextGap + tw;
          if (lx > chartLeftX && lx + fullW > chartLeftX + availLegW + 2 * sc && legLines < 2) {
            lx = chartLeftX;
            legMidY += legFp + 2.6 * sc;
            legLines += 1;
          }
          ctx.fillStyle = it.color;
          doFillRect(lx, legMidY - boxSz / 2, boxSz, boxSz);
          ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          doFillText(it.text, lx + boxTextGap, legMidY + 0.1 * sc);
          lx += fullW + itemGap;
        });
      }

      const plotBottom = (geom.plotBottom && geom.plotBottom > clearTopY + 30 * sc && geom.plotBottom <= mTopY + 1 * sc)
        ? geom.plotBottom
        : (mTopY - 4.2 * sc);
      const minPlotTopAfterLeg = legMidY + legFp * 0.6 + 11.5 * sc;
      const plotTop = Math.max(
        minPlotTopAfterLeg,
        (geom.plotTop && geom.plotTop >= minPlotTopAfterLeg - 3 * sc && geom.plotTop < plotBottom - 35 * sc)
          ? geom.plotTop
          : minPlotTopAfterLeg
      );
      const plotH = Math.max(24 * sc, plotBottom - plotTop);

      const rawMax = Math.max(0, ...totals.slice(0, endMonth));
      const yMax = niceAxisMax(rawMax * 1.13);

      const gridSteps = 4;
      ctx.setLineDash([]);
      for (let g = 0; g <= gridSteps; g++) {
        const py = plotBottom - (g / gridSteps) * plotH;
        ctx.strokeStyle = g === 0
          ? (isDark ? '#322c4d' : '#dcd8ec')
          : (isDark ? '#221e36' : '#f1eff8');
        ctx.lineWidth = (g === 0 ? 0.9 : 0.7) * sc;
        if (origProtoBeginPath) origProtoBeginPath.call(ctx); else ctx.beginPath();
        if (origProtoMoveTo) origProtoMoveTo.call(ctx, plotLeft, py); else ctx.moveTo(plotLeft, py);
        if (origProtoLineTo) origProtoLineTo.call(ctx, plotRight, py); else ctx.lineTo(plotRight, py);
        doStroke();
      }

      const barW = Math.max(5.5 * sc, Math.min(24 * sc, slotW * 0.575));
      const valFontPx = Math.max(6.2 * sc, mFontPx * 0.98);

      for (let m = 0; m < 12; m++) {
        const cx = geom.m1.x + m * slotW;
        const bx = cx - barW / 2;
        const inRange = (m + 1) <= endMonth;

        if (inRange && totals[m] > 0) {
          const monthNonZero = drawSeries.filter(sr => (Number(sr.values[m]) || 0) > 0);
          let curBot = plotBottom;
          monthNonZero.forEach((sr, sIdx) => {
            const v = Number(sr.values[m]) || 0;
            const bh = Math.max(1.2 * sc, (v / yMax) * plotH);
            const by = curBot - bh;
            ctx.fillStyle = sr.color;
            if (sIdx === monthNonZero.length - 1 && bh >= 2.4 * sc && origProtoBeginPath && origProtoMoveTo && origProtoLineTo && origProtoArcTo && origProtoFill) {
              const rr = Math.min(1.8 * sc, barW * 0.2);
              const bEdge = by + bh;
              origProtoBeginPath.call(ctx);
              origProtoMoveTo.call(ctx, bx, bEdge);
              origProtoLineTo.call(ctx, bx, by + rr);
              origProtoArcTo.call(ctx, bx, by, bx + rr, by, rr);
              origProtoLineTo.call(ctx, bx + barW - rr, by);
              origProtoArcTo.call(ctx, bx + barW, by, bx + barW, by + rr, rr);
              origProtoLineTo.call(ctx, bx + barW, bEdge);
              ctx.closePath();
              origProtoFill.call(ctx);
            } else {
              doFillRect(bx, by, barW, bh);
            }
            if (sIdx > 0) {
              ctx.fillStyle = pageBg;
              doFillRect(bx - 0.18 * sc, curBot - 0.36 * sc, barW + 0.36 * sc, 0.72 * sc);
            }
            curBot = by;
          });

          ctx.font = `700 ${valFontPx}px "Inter", "Noto Sans JP", sans-serif`;
          ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          doFillText(String(Math.round(totals[m])), cx, Math.max(clearTopY + valFontPx, curBot - 1.8 * sc));
        }

        ctx.font = `${inRange ? 600 : 500} ${mFontPx}px "Inter", "Noto Sans JP", sans-serif`;
        ctx.fillStyle = inRange
          ? (geom.m1.color || (isDark ? '#94a3b8' : '#64748b'))
          : (isDark ? 'rgba(148,163,184,0.38)' : 'rgba(100,116,139,0.40)');
        ctx.textAlign = 'center';
        ctx.textBaseline = mBase;
        doFillText(`${m + 1}月`, cx, geom.m1.y);
      }

      if (showAvg && activeSum > 0 && avgVal > 0) {
        const avgY = plotBottom - Math.min(1, avgVal / yMax) * plotH;
        ctx.save();
        ctx.strokeStyle = isDark ? '#f59e0b' : '#e08e2b';
        ctx.lineWidth = Math.max(1.0, 1.15 * sc);
        ctx.setLineDash([4.2 * sc, 3.0 * sc]);
        if (origProtoBeginPath) origProtoBeginPath.call(ctx); else ctx.beginPath();
        if (origProtoMoveTo) origProtoMoveTo.call(ctx, plotLeft, avgY); else ctx.moveTo(plotLeft, avgY);
        if (origProtoLineTo) origProtoLineTo.call(ctx, plotRight, avgY); else ctx.lineTo(plotRight, avgY);
        doStroke();
        ctx.restore();
      }

      if (activeSum === 0) {
        ctx.font = `600 ${8.5 * sc}px "Noto Sans JP", sans-serif`;
        ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        doFillText('対象期間の記録なし', (plotLeft + plotRight) / 2, plotTop + plotH / 2);
      }

      ctx.restore();
    }

    // #wrappedCanvas（総合 ／ 作業量・時間換算）のタイトル統一・月別配信回数の枠時間化・ページ番号制御
    // -----------------------------------------------------------------------
    function polishOrigWrappedCanvas(cv) {
      if (!cv || cv.id !== 'wrappedCanvas' || cv.__wrPolishingNow) return;
      if (cv.width < 300 || cv.height < 200) return;
      const meta = cv.__wrMeta;
      if (!meta || meta.polished) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;

      cv.__wrPolishingNow = true;
      const prevFlag = window.__inCleanCalHeaderDraw;
      window.__inCleanCalHeaderDraw = true;
      try {
        meta.polished = true;
        const isDark = meta.bgStyle ? parseDarkFromBgColor(meta.bgStyle) : isCurrentThemeDark();
        const pageBg = !isDark
          ? '#ffffff'
          : (isDesignMode4()
              ? '#151118'
              : (isDesignMode3()
                  ? '#0b0816'
                  : (isDesignMode2() ? '#09090b' : ((meta.bgStyle && /^#|rgb/i.test(meta.bgStyle)) ? meta.bgStyle : '#11131f'))));
        const isPortrait = cv.height > cv.width * 1.05;
        const wScale = isPortrait ? (cv.width / 720) : (cv.width / WIDE_W_PT);

        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        if (meta.footerLineY > cv.height * 0.91 || meta.footerDateY > cv.height * 0.91) {
          const baseClearY = meta.footerLineY > 0
            ? (meta.footerLineY - 2)
            : (meta.footerDateY - Math.round(14 * wScale));
          const safeClearY = Math.max(Math.round(cv.height * 0.962), Math.floor(baseClearY));
          ctx.fillStyle = pageBg;
          if (origProtoFillRect) origProtoFillRect.call(ctx, 0, safeClearY, cv.width, cv.height - safeClearY);
          else ctx.fillRect(0, safeClearY, cv.width, cv.height - safeClearY);
        }

        // KPI「歌枠回数」右上の曲数ピルバッジ（計xxx曲）の背景枠を消去
        if (Array.isArray(meta.kpiSongPills) && meta.kpiSongPills.length > 0) {
          ctx.fillStyle = pageBg;
          meta.kpiSongPills.forEach(p => {
            const padX = Math.max(6, 7.0 * wScale);
            const padY = Math.max(5, 7.2 * wScale);
            const rx = Math.max(0, Math.floor(p.leftDev - padX));
            const ry = Math.max(0, Math.floor(p.midYDev - padY));
            const rw = Math.ceil(p.wDev + padX * 2);
            const rh = Math.ceil(padY * 2);
            if (origProtoFillRect) origProtoFillRect.call(ctx, rx, ry, rw, rh);
            else ctx.fillRect(rx, ry, rw, rh);
          });
        }

        const onSummary = isSummaryTopPageActive();
        const singleLeftTitle = (meta.leftHeaderTexts && meta.leftHeaderTexts.length === 1)
          ? meta.leftHeaderTexts[0].text.trim()
          : '';
        if (onSummary || singleLeftTitle) {
          const padXPx = meta.headerPadX > 8
            ? meta.headerPadX
            : Math.round(22.8 * (cv.width / WIDE_W_PT));
          let hdrLineY = meta.headerLineY > 18
            ? meta.headerLineY
            : Math.round(31.6 * wScale);
          if (meta.firstKpiTextY > 24 && hdrLineY > meta.firstKpiTextY - 6) {
            hdrLineY = Math.max(22, meta.firstKpiTextY - 8);
          }

          let mainTitleStr = '';
          if (onSummary) {
            const { year, endMonth } = getActiveWrappedYearAndMonth();
            const reportWord = resolveUnifiedReportWord();
            const periodStr = endMonth < 12 ? `${year}年(1〜${endMonth}月)` : `${year}年`;
            mainTitleStr = `${periodStr} ${reportWord}`;
          } else {
            mainTitleStr = singleLeftTitle;
          }

          ctx.fillStyle = pageBg;
          if (origProtoFillRect) origProtoFillRect.call(ctx, 0, 0, cv.width, hdrLineY + 1.5);
          else ctx.fillRect(0, 0, cv.width, hdrLineY + 1.5);

          drawUnifiedTitleTextAndPipe(
            ctx,
            padXPx,
            hdrLineY * 0.51,
            mainTitleStr,
            '',
            '',
            cv.width - padXPx,
            wScale,
            isDark,
            origProtoFillText ? (s, tx, ty) => origProtoFillText.call(ctx, s, tx, ty) : null,
            origProtoStroke ? () => origProtoStroke.call(ctx) : null
          );

          ctx.strokeStyle = isDesignMode4() ? (isDark ? 'rgba(232, 175, 204, 0.22)' : 'rgba(226, 186, 202, 0.60)') : (isDesignMode3() ? (isDark ? 'rgba(196, 181, 253, 0.16)' : 'rgba(139, 92, 246, 0.16)') : (isDesignMode2() ? (isDark ? '#232530' : '#e2e4ec') : (isDark ? '#2a2444' : '#e3e1ee')));
          ctx.lineWidth = Math.max(1, 0.8 * wScale);
          ctx.lineCap = 'butt';
          if (origProtoBeginPath) origProtoBeginPath.call(ctx);
          else ctx.beginPath();
          if (origProtoMoveTo) origProtoMoveTo.call(ctx, padXPx, hdrLineY);
          else ctx.moveTo(padXPx, hdrLineY);
          if (origProtoLineTo) origProtoLineTo.call(ctx, cv.width - padXPx, hdrLineY);
          else ctx.lineTo(cv.width - padXPx, hdrLineY);
          if (origProtoStroke) origProtoStroke.call(ctx);
          else ctx.stroke();

          if (onSummary && Array.isArray(meta.barRects) && meta.barRects.length > 1) {
            const colsMap = new Map();
            meta.barRects.forEach(r => {
              const key = `${Math.round(r.x)}_${Math.round(r.w)}`;
              if (!colsMap.has(key)) colsMap.set(key, []);
              colsMap.get(key).push(r);
            });
            ctx.fillStyle = pageBg;
            const gapH = Math.max(1, Math.round(0.72 * wScale * 10) / 10);
            colsMap.forEach( segs => {
              if (segs.length < 2) return;
              segs.sort((a, b) => a.y - b.y);
              for (let i = 0; i < segs.length - 1; i++) {
                const upper = segs[i];
                const lower = segs[i + 1];
                const junctionY = upper.y + upper.h;
                if (Math.abs(lower.y - junctionY) <= Math.max(2.5, 1.6 * wScale)) {
                  if (origProtoFillRect) origProtoFillRect.call(ctx, upper.x - 0.2, junctionY - gapH / 2, upper.w + 0.4, gapH);
                  else ctx.fillRect(upper.x - 0.2, junctionY - gapH / 2, upper.w + 0.4, gapH);
                }
              }
            });
          }

          if (onSummary && meta.stCountGeom && meta.stCountGeom.title && meta.stCountGeom.m1 && meta.stCountGeom.m12) {
            const { year, endMonth } = getActiveWrappedYearAndMonth();
            redrawOverviewStreamCountByDuration(
              ctx,
              meta.stCountGeom,
              year,
              endMonth,
              isDark,
              isCurrentShowAvg(),
              pageBg,
              wScale,
              origProtoFillRect ? (rx, ry, rw, rh) => origProtoFillRect.call(ctx, rx, ry, rw, rh) : null,
              origProtoFillText ? (tx, px, py) => origProtoFillText.call(ctx, tx, px, py) : null,
              origProtoStroke ? () => origProtoStroke.call(ctx) : null
            );
          }

          const previewPageTxt = resolvePreviewPageNumberText(onSummary ? 'overview' : 'workload');
          if (previewPageTxt) {
            drawUnifiedFooterPageNumber(
              ctx,
              cv.width,
              cv.height,
              padXPx,
              previewPageTxt,
              wScale,
              isDark,
              pageBg,
              origProtoFillRect ? (rx, ry, rw, rh) => origProtoFillRect.call(ctx, rx, ry, rw, rh) : null,
              origProtoFillText ? (tx, px, py) => origProtoFillText.call(ctx, tx, px, py) : null
            );
          }
        }

        ctx.restore();
      } finally {
        window.__inCleanCalHeaderDraw = prevFlag;
        cv.__wrPolishingNow = false;
      }
    }

    function scheduleWrappedCanvasPolish(cv) {
      if (!cv || cv.__wrPolishScheduled) return;
      cv.__wrPolishScheduled = true;
      const run = () => {
        cv.__wrPolishScheduled = false;
        try { polishOrigWrappedCanvas(cv); } catch (e) {}
      };
      if (typeof queueMicrotask === 'function') queueMicrotask(run);
      else Promise.resolve().then(run);
    }

    function isTargetCalExportCanvas(cv) {
      if (!cv || typeof cv.width !== 'number') return false;
      if (cv.__isAnnualSummaryCanvas || window.__inAnnualSheetRender) return false;
      const id = String(cv.id || '');
      if (id === 'wrappedCanvas' || id === 'wrappedCategoryCanvas' || /^chart/i.test(id)) return false;
      return true;
    }

    const sh = getShared();
    if (sh) {
      if (sh.CAL_EXP_PALETTES && !sh.__origDesign1CalPalettes) {
        if (sh.CAL_EXP_PALETTES.light) sh.CAL_EXP_PALETTES.light.headerBg = sh.CAL_EXP_PALETTES.light.pageBg || '#ffffff';
        if (sh.CAL_EXP_PALETTES.dark) sh.CAL_EXP_PALETTES.dark.headerBg = sh.CAL_EXP_PALETTES.dark.pageBg || '#11131f';
        sh.__origDesign1CalPalettes = {
          light: sh.CAL_EXP_PALETTES.light ? { ...sh.CAL_EXP_PALETTES.light } : null,
          dark: sh.CAL_EXP_PALETTES.dark ? { ...sh.CAL_EXP_PALETTES.dark } : null
        };
      }
      sh.drawExportHeaderBarPt = function (ctx, topY, widthPt, headerHPt, tagText, heading, subLine, badges, palOpt) {
        return drawCleanCalExportHeaderBarPt(ctx, topY, widthPt, headerHPt, tagText, heading, subLine, badges, palOpt, null, '');
      };
      if (typeof sh.truncateCanvasText === 'function' && !sh.truncateCanvasText.__v328TruncTracked) {
        const origShTrunc = sh.truncateCanvasText;
        const wrappedShTrunc = function (ctx, text, maxW) {
          const fullS = String(text == null ? '' : text);
          const prevInSh = _inShTruncCall;
          _inShTruncCall = true;
          try {
            const out = origShTrunc.apply(this, arguments);
            if (out && out !== fullS) {
              recordObservedTruncCandidate(String(out), fullS, Number(maxW) || 0, true);
            }
            return out;
          } finally {
            _inShTruncCall = prevInSh;
          }
        };
        wrappedShTrunc.__v328TruncTracked = true;
        sh.truncateCanvasText = wrappedShTrunc;
      }
      if (typeof sh.drawSharpRoundedRect === 'function' && !sh.drawSharpRoundedRect.__v328RectTracked) {
        const origSharpRect = sh.drawSharpRoundedRect;
        const wrappedSharpRect = function (ctx, x, y, w, h, r) {
          try {
            const cv = ctx && ctx.canvas;
            if (cv && !window.__inCleanCalHeaderDraw && isTargetCalExportCanvas(cv) && !cv.__calExpFlushingNow) {
              const nx = Number(x) || 0, nw = Number(w) || 0, nh = Number(h) || 0, ny = Number(y) || 0;
              const b = getActiveCalBandForY(cv, ny);
              if (b) {
                if (!b.headerCleaned && ny >= b.topY - 1 && ny <= b.topY + b.headerHPt + 1 && nw >= 20 && nw <= 135 && nh >= 10 && nh <= 24 && b.headerPillRects.length < 48) {
                  b.headerPillRects.push({ x: nx, y: ny, w: nw, h: nh });
                } else if (nw >= 42 && nh >= 28 && b.rects.length < 220) {
                  b.rects.push({ x: nx, y: ny, w: nw, h: nh });
                }
              }
            }
          } catch (e) {}
          return origSharpRect.apply(this, arguments);
        };
        wrappedSharpRect.__v328RectTracked = true;
        sh.drawSharpRoundedRect = wrappedSharpRect;
      }
      if (typeof sh.getEffectiveHeadingText === 'function' && !sh.getEffectiveHeadingText.__v229Clean) {
        const origGetHeading = sh.getEffectiveHeadingText;
        const wrappedGetHeading = function () {
          const raw = origGetHeading.apply(this, arguments);
          return String(raw || '').replace(/(\d{1,2}月)\s+\1/g, '$1').trim();
        };
        wrappedGetHeading.__v229Clean = true;
        sh.getEffectiveHeadingText = wrappedGetHeading;
      }
    }

    function inferCalSheetKindFromBand(band, subCandidate) {
      const hdrJoined = (band.texts || []).filter(t => t.leftEdgeX < band.widthPt * 0.36).map(t => t.text).join(' ');
      if (/(?:歌枠・カラオケ|ライブ|イベント|Full動画|Short動画|その他|作業量|時間換算|活動サマリー|年間推移)/.test(hdrJoined)) {
        return 'SKIP_TREND';
      }
      if (/ハイライト|Highlight/i.test(hdrJoined) || extractHighlightTotalsSubLine(subCandidate || hdrJoined)) {
        return 'ハイライト';
      }
      if (/一覧|リスト|Schedule\s*List|\bList\b/i.test(hdrJoined)) return '一覧';
      if (/カレンダー|Calendar/i.test(hdrJoined)) return 'カレンダー';

      const hdrWithoutRange = hdrJoined.replace(/[(（]\s*1\s*[〜~\-ー]\s*\d{1,2}\s*月\s*[)）]/g, '');
      const hasSingleMonthInHdr = /(?:\d{1,2}\s*月|20\d{2}\s*[./-]\s*\d{1,2}|\b(?:JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|JAN|FEB|MAR|APR|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\b)/i.test(`${hdrWithoutRange} ${subCandidate || ''}`);
      if (!hasSingleMonthInHdr) {
        return 'SKIP_TREND';
      }

      const bodySample = (Array.isArray(band.allBodyTexts) && band.allBodyTexts.length)
        ? band.allBodyTexts.slice(0, 120)
        : (band.bodyTexts || []);
      const bodyJoined = bodySample.map(t => t.text).join(' ');
      if (/配信回数/.test(bodyJoined) && /総配信時間/.test(bodyJoined)) {
        return 'SKIP_TREND';
      }

      // 1) 「日 SUN」〜「土 SAT」等の7列曜日見出しがあれば確実に「カレンダー」と判定
      const dowXs = new Set();
      bodySample.forEach(t => {
        if (t.y <= band.topY + band.headerHPt + 64 && CAL_GRID_DOW_HEADER_RE.test(t.text.trim())) {
          dowXs.add(Math.round(t.x / 18));
        }
      });
      if (dowXs.size >= 5) return 'カレンダー';

      // 2) 「5/12」「8/6」等の配信タイトル単発で誤検知しないよう、「MM/DD(曜)」または4件以上の独立日付行を条件にする
      const listDatesWithDow = bodySample.filter(t =>
        /^\d{1,2}\/\d{1,2}\s*[(（][日月火水木金土][)）]$/.test(t.text.trim())
      ).length;
      if (listDatesWithDow >= 1) return '一覧';

      const bareSlashDates = bodySample.filter(t =>
        /^\d{1,2}\/\d{1,2}$/.test(t.text.trim())
      ).length;
      if (bareSlashDates >= 4) return '一覧';

      const gOn = domEl('calExpTypeBtn-grid')?.classList.contains('cal-exp-type-chk-on');
      const lOn = domEl('calExpTypeBtn-list')?.classList.contains('cal-exp-type-chk-on');
      const hOn = domEl('calExpTypeBtn-highlight')?.classList.contains('cal-exp-type-chk-on');
      if (hOn && !gOn && !lOn) return 'ハイライト';
      if (lOn && !gOn) return '一覧';
      if (gOn && !lOn) return 'カレンダー';
      return 'カレンダー';
    }

    // カレンダー・一覧の右上集計ピル群のスナップショットを生成し、「Live N」ピルがあれば実イベント種別（特典会 / リリイベ / Live 等）に差し替える
    function buildPatchedRightPillsSnapshot(cv, band, rightTexts, meta, titleRightReservePt) {
      const scX = band.transform.a;
      const scY = band.transform.d || scX;
      const sortedRight = rightTexts.slice().sort((a, b) => a.leftEdgeX - b.leftEdgeX);

      // ヘッダー帯内に記録されたピル矩形（同一Xの fill / stroke 情報をマージして左から昇順）
      const dedupPills = [];
      (band.headerPillRects || [])
        .filter(r => r.x >= band.widthPt * 0.34 && r.w >= 20 && r.w <= 135 && r.h >= 10 && r.h <= 24)
        .sort((a, b) => a.x - b.x)
        .forEach(r => {
          const prev = dedupPills.length ? dedupPills[dedupPills.length - 1] : null;
          if (!prev || Math.abs(r.x - prev.x) > 2.0) {
            dedupPills.push({ ...r });
          } else {
            if (r.fillCss && !prev.fillCss) prev.fillCss = r.fillCss;
            if (r.strokeCss && !prev.strokeCss) prev.strokeCss = r.strokeCss;
            if (r.lineWidth && !prev.lineWidth) prev.lineWidth = r.lineWidth;
          }
        });

      const minTextLeft = Math.min(...sortedRight.map(t => t.leftEdgeX)) - 9;
      const minPillLeft = dedupPills.length ? (dedupPills[0].x - 2.5) : minTextLeft;
      const minLeftPt = Math.max(band.widthPt * 0.33, Math.min(minTextLeft, minPillLeft));
      const cropTopPt = band.topY + 1.2;
      const cropHPt = Math.max(10, band.headerHPt - 3.0);
      const cropWPt = Math.max(20, band.widthPt - minLeftPt - 2);

      const sx = Math.max(0, Math.round(minLeftPt * scX));
      const sy = Math.max(0, Math.round(cropTopPt * scY));
      const sw = Math.min(cv.width - sx, Math.round(cropWPt * scX));
      const shPx = Math.min(cv.height - sy, Math.round(cropHPt * scY));
      if (sw <= 10 || shPx <= 8) return null;

      const snapCv = document.createElement('canvas');
      snapCv.__isAnnualSummaryCanvas = true;
      snapCv.width = sw;
      snapCv.height = shPx;
      const sCtx = snapCv.getContext('2d');
      origProtoDrawImage.call(sCtx, cv, sx, sy, sw, shPx, 0, 0, sw, shPx);

      // ピル外周の元ヘッダー背景ピクセルを透明化（alpha = 0）し、どのヘッダー背景色の上にも白抜けゼロで合成可能にする
      try {
        const imgData = sCtx.getImageData(0, 0, sw, shPx);
        const d = imgData.data;
        const cornerIdxs = [
          0,
          (sw - 1) * 4,
          ((shPx - 1) * sw) * 4,
          ((shPx - 1) * sw + (sw - 1)) * 4
        ];
        const bgRefs = cornerIdxs.map(ci => [d[ci], d[ci + 1], d[ci + 2]]);
        for (let p = 0; p < d.length; p += 4) {
          const r = d[p], g = d[p + 1], b = d[p + 2];
          for (let k = 0; k < bgRefs.length; k++) {
            const rf = bgRefs[k];
            if (Math.abs(r - rf[0]) <= 4 && Math.abs(g - rf[1]) <= 4 && Math.abs(b - rf[2]) <= 4) {
              d[p + 3] = 0;
              break;
            }
          }
        }
        sCtx.putImageData(imgData, 0, 0);
      } catch (e) {}

      const avgTextY = sortedRight.reduce((acc, t) => acc + t.y, 0) / sortedRight.length;
      const relCenterInCrop = avgTextY - cropTopPt;
      const shiftToCenterPt = (cropHPt / 2) - relCenterInCrop;
      const baseSnapshot = {
        canvas: snapCv,
        leftPt: minLeftPt,
        widthPt: sw / scX,
        heightPt: shPx / scY,
        offsetYPt: Math.max(-4, Math.min(6, shiftToCenterPt))
      };

      // 「Live N」（1回描画）または「Live」＋「N」（2回描画）のテキストトークンを特定
      let liveTextFirst = null;
      let liveTextLast = null;
      let expectedCnt = 0;
      for (let i = 0; i < sortedRight.length; i++) {
        const s = sortedRight[i].text.trim();
        const mCombined = s.match(/^Live\s+(\d+)$/i);
        if (mCombined) {
          liveTextFirst = sortedRight[i];
          liveTextLast = sortedRight[i];
          expectedCnt = Number(mCombined[1]);
          break;
        }
        if (/^Live$/i.test(s) && i + 1 < sortedRight.length && /^\d+$/.test(sortedRight[i + 1].text.trim())) {
          if (sortedRight[i + 1].leftEdgeX - (sortedRight[i].leftEdgeX + sortedRight[i].width) < 16) {
            liveTextFirst = sortedRight[i];
            liveTextLast = sortedRight[i + 1];
            expectedCnt = Number(sortedRight[i + 1].text.trim());
            break;
          }
        }
      }
      if (!liveTextFirst) return baseSnapshot;

      let repBadges = getMonthEventBreakdownBadges(meta.year, meta.month, expectedCnt, meta.isDark);
      if (!repBadges || !repBadges.length) return baseSnapshot;

      // 「Live N」を囲んでいる実ピル矩形を照合（なければテキスト左右から推定）
      const liveMidX = (liveTextFirst.leftEdgeX + liveTextLast.leftEdgeX + liveTextLast.width) / 2;
      const matchedPillIdx = dedupPills.findIndex(r => liveMidX >= r.x - 1.5 && liveMidX <= r.x + r.w + 1.5);
      const matchedPill = matchedPillIdx >= 0 ? dedupPills[matchedPillIdx] : null;

      let pillGap = 3.0;
      if (matchedPillIdx > 0) {
        const g = matchedPill.x - (dedupPills[matchedPillIdx - 1].x + dedupPills[matchedPillIdx - 1].w);
        if (g >= 1.5 && g <= 8.0) pillGap = g;
      } else if (matchedPillIdx >= 0 && matchedPillIdx + 1 < dedupPills.length) {
        const g = dedupPills[matchedPillIdx + 1].x - (matchedPill.x + matchedPill.w);
        if (g >= 1.5 && g <= 8.0) pillGap = g;
      }

      const pillH = matchedPill ? matchedPill.h : 15.0;
      const pillTopInCropPt = matchedPill ? (matchedPill.y - cropTopPt) : (relCenterInCrop - pillH / 2);
      const pillMidInCropPt = pillTopInCropPt + pillH / 2;

      let liveBoxLeftPt = 0;
      let liveBoxRightPt = 0;
      if (matchedPill) {
        liveBoxLeftPt = matchedPill.x;
        liveBoxRightPt = matchedPill.x + matchedPill.w;
      } else {
        const firstIdx = sortedRight.indexOf(liveTextFirst);
        const lastIdx = sortedRight.indexOf(liveTextLast);
        const prevT = firstIdx > 0 ? sortedRight[firstIdx - 1] : null;
        const nextT = lastIdx + 1 < sortedRight.length ? sortedRight[lastIdx + 1] : null;
        const estPad = 6.0;
        liveBoxLeftPt = prevT
          ? ((prevT.leftEdgeX + prevT.width + liveTextFirst.leftEdgeX) / 2 + pillGap / 2)
          : (liveTextFirst.leftEdgeX - estPad);
        liveBoxRightPt = nextT
          ? ((liveTextLast.leftEdgeX + liveTextLast.width + nextT.leftEdgeX) / 2 - pillGap / 2)
          : (liveTextLast.leftEdgeX + liveTextLast.width + estPad);
      }

      const oldBoxW = Math.max(24, liveBoxRightPt - liveBoxLeftPt);
      const pillFont = liveTextFirst.font || '700 8.5px "Inter", "Noto Sans JP", sans-serif';
      sCtx.font = pillFont;
      const origTextSpanW = (liveTextLast.leftEdgeX + liveTextLast.width) - liveTextFirst.leftEdgeX;
      const pillPadX = Math.max(5.2, Math.min(7.5, (oldBoxW - origTextSpanW) / 2));

      const calcRepTotalBoxW = (list) => list.reduce((acc, b, idx) => {
        const tw = measureRawWidth(sCtx, b.label);
        return acc + Math.ceil(tw + pillPadX * 2) + (idx > 0 ? pillGap : 0);
      }, 0);

      let newTotalBoxW = calcRepTotalBoxW(repBadges);
      const projectedLeftPt = minLeftPt - (newTotalBoxW - oldBoxW);
      if (repBadges.length > 1 && projectedLeftPt < titleRightReservePt + 12) {
        const fbStyle = resolveCalHeaderEventPillStyle('Live', meta.isDark);
        repBadges = [{ label: `Event ${expectedCnt}`, ...fbStyle }];
        newTotalBoxW = calcRepTotalBoxW(repBadges);
      }

      const deltaW = newTotalBoxW - oldBoxW;
      const newLeftPt = minLeftPt - deltaW;
      const outWPt = (sw / scX) + deltaW;
      const outW = Math.max(12, Math.round(outWPt * scX));

      const outCv = document.createElement('canvas');
      outCv.__isAnnualSummaryCanvas = true;
      outCv.width = outW;
      outCv.height = shPx;
      const oCtx = outCv.getContext('2d');
      oCtx.clearRect(0, 0, outW, shPx);

      // 1) 「Live N」の左ギャップ中央より左側のピル群をそのまま等倍コピー
      const cutLeftInSnapPt = Math.max(0, (liveBoxLeftPt - pillGap / 2) - minLeftPt);
      if (cutLeftInSnapPt > 0.8) {
        const lPx = Math.min(sw, Math.round(cutLeftInSnapPt * scX));
        if (lPx > 0) {
          origProtoDrawImage.call(oCtx, snapCv, 0, 0, lPx, shPx, 0, 0, lPx, shPx);
        }
      }

      // 2) 「Live N」の右ギャップ中央より右側のピル群を右端基準でそのまま等倍コピー
      const cutRightInSnapPt = Math.max(0, (liveBoxRightPt + pillGap / 2) - minLeftPt);
      const rSrcX = Math.min(sw, Math.round(cutRightInSnapPt * scX));
      const rSrcW = Math.max(0, sw - rSrcX);
      if (rSrcW > 1) {
        const rDstX = Math.max(0, outW - rSrcW);
        origProtoDrawImage.call(oCtx, snapCv, rSrcX, 0, rSrcW, shPx, rDstX, 0, rSrcW, shPx);
      }

      // 元の「Live N」ピルに描画されていた実塗色・枠線色・文字色を優先採用し、カレンダー内イベントピルと100%同色に揃える
      let sampledFillCss = (matchedPill && matchedPill.fillCss) || '';
      let sampledStrokeCss = (matchedPill && matchedPill.strokeCss) || '';
      const sampledLineW = (matchedPill && matchedPill.lineWidth > 0) ? matchedPill.lineWidth : 0.75;
      const sampledFgCss = (liveTextFirst && liveTextFirst.color) || '';

      if (!sampledFillCss) {
        try {
          const probeX = Math.max(0, Math.min(sw - 1, Math.round((liveBoxLeftPt - minLeftPt + 3.2) * scX)));
          const probeY = Math.max(0, Math.min(shPx - 1, Math.round((pillTopInCropPt + 2.6) * scY)));
          const p = sCtx.getImageData(probeX, probeY, 1, 1).data;
          if (p[3] > 200) sampledFillCss = `rgb(${p[0]}, ${p[1]}, ${p[2]})`;
        } catch (e) {}
      }

      // 3) 中央スロットに実イベント種別ピル（リリイベ 4 / 特典会 3 / Live 1 等）をカレンダーと同一配色でベクター描画
      oCtx.save();
      oCtx.scale(scX, scY);
      oCtx.font = pillFont;
      let curXPt = (liveBoxLeftPt - minLeftPt);

      repBadges.forEach(b => {
        const tw = measureRawWidth(oCtx, b.label);
        const pw = Math.ceil(tw + pillPadX * 2);
        roundRectPath(oCtx, curXPt, pillTopInCropPt, pw, pillH, 3.0);
        oCtx.fillStyle = sampledFillCss || b.bgCss;
        if (origProtoFill) origProtoFill.call(oCtx);
        else oCtx.fill();
        oCtx.strokeStyle = sampledStrokeCss || b.borderCss;
        oCtx.lineWidth = sampledLineW;
        if (origProtoStroke) origProtoStroke.call(oCtx);
        else oCtx.stroke();

        oCtx.fillStyle = sampledFgCss || b.fgCss;
        oCtx.textAlign = 'center';
        oCtx.textBaseline = 'middle';
        if (origProtoFillText) origProtoFillText.call(oCtx, b.label, curXPt + pw / 2, pillMidInCropPt + 0.15);
        else oCtx.fillText(b.label, curXPt + pw / 2, pillMidInCropPt + 0.15);

        curXPt += pw + pillGap;
      });
      oCtx.restore();

      return {
        canvas: outCv,
        leftPt: newLeftPt,
        widthPt: outW / scX,
        heightPt: shPx / scY,
        offsetYPt: baseSnapshot.offsetYPt
      };
    }

    let _lastPreviewCalTotalPages = 1;
    let _calBatchExportActive = false;
    let _calBatchExportSeq = 0;
    let _calBatchExpectedTotal = 1;
    let _calPageSyncTimer1 = null;
    let _calPageSyncTimer2 = null;
    let _calPageSyncTimer3 = null;

    function isCalExportDarkThemeActive() {
      const dkBtn = domEl('calExpThemeBtn-dark');
      if (dkBtn && dkBtn.classList.contains('seg-sm-on')) return true;
      const shRef = getShared();
      const st = (shRef && typeof shRef.getState === 'function') ? (shRef.getState() || {}) : {};
      return st.calExpTheme === 'dark';
    }

    function resolveCalFooterHaloBgCss(isDark) {
      if (!isDark) return '#ffffff';
      if (isDesignMode4()) return '#18131a';
      if (isDesignMode3()) return '#0b0816';
      if (isDesignMode2()) return isDark ? '#0e0f12' : '#ffffff';
      return isDark ? '#11131f' : '#ffffff';
    }

    function resetCalCanvasFooterPageState(cv) {
      if (!cv) return;
      cv.__calFooterSnaps = null;
      cv.__calFooterStampedLabels = null;
      cv.__calBatchAssignedStart = 0;
    }

    function restoreAndResetCalCanvasFooter(cv) {
      if (!cv) return;
      if (cv.__calFooterSnaps && cv.__calFooterSnaps.size > 0 && !cv.__calExpFlushingNow) {
        const prevFlag = window.__inCleanCalHeaderDraw;
        window.__inCleanCalHeaderDraw = true;
        cv.__calExpFlushingNow = true;
        try {
          const ctx = cv.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            cv.__calFooterSnaps.forEach(entry => {
              if (entry && entry.snapCv && entry.w > 0 && entry.h > 0) {
                if (origProtoDrawImage) {
                  origProtoDrawImage.call(ctx, entry.snapCv, 0, 0, entry.w, entry.h, entry.x, entry.y, entry.w, entry.h);
                } else {
                  ctx.drawImage(entry.snapCv, 0, 0, entry.w, entry.h, entry.x, entry.y, entry.w, entry.h);
                }
              }
            });
            ctx.restore();
          }
        } catch (e) {} finally {
          cv.__calExpFlushingNow = false;
          window.__inCleanCalHeaderDraw = prevFlag;
        }
      }
      resetCalCanvasFooterPageState(cv);
    }

    function notifyCalCanvasMutatedByApp(cv) {
      if (!cv || cv.__calExpFlushingNow || window.__inCleanCalHeaderDraw) return;
      if (cv.__calFooterStampedLabels && cv.__calFooterStampedLabels.size > 0) {
        restoreAndResetCalCanvasFooter(cv);
      }
      if (cv.isConnected && cv.closest && cv.closest('#calExpPagesListWrap, #calExpImagePreviewWrap')) {
        schedulePreviewCalPageNumbersSync();
      }
    }

    function extractCalCanvasSlots(cv) {
      if (!cv || !(cv.width >= 200 && cv.height >= 140)) return [];
      const bands = Array.isArray(cv.__calExpPendingHeaders)
        ? cv.__calExpPendingHeaders.slice().sort((a, b) => a.topY - b.topY)
        : [];
      if (bands.length > 1) {
        return bands.map((b, idx) => {
          const nextB = idx + 1 < bands.length ? bands[idx + 1] : null;
          const scX = (b.transform && b.transform.a) || (cv.width / WIDE_W_PT);
          const scY = (b.transform && (b.transform.d || b.transform.a)) || scX;
          const topDev = Math.max(0, Math.round(b.topY * scY));
          const botDev = nextB ? Math.min(cv.height, Math.round(nextB.topY * scY)) : cv.height;
          const isDark = (b.parsedMeta && typeof b.parsedMeta.isDark === 'boolean')
            ? b.parsedMeta.isDark
            : (b.bgColor ? parseDarkFromBgColor(b.bgColor) : isCalExportDarkThemeActive());
          return {
            canvas: cv,
            slotKey: `band_${idx}_${topDev}`,
            topDev,
            botDev,
            widthDev: cv.width,
            scX: Math.max(0.75, scX),
            isDark
          };
        });
      }
      const b0 = bands[0] || null;
      const scX = (b0 && b0.transform && b0.transform.a) || (cv.width / WIDE_W_PT);
      let isDark = isCalExportDarkThemeActive();
      if (b0 && b0.parsedMeta && typeof b0.parsedMeta.isDark === 'boolean') {
        isDark = b0.parsedMeta.isDark;
      } else if (b0 && b0.bgColor) {
        isDark = parseDarkFromBgColor(b0.bgColor);
      }
      return [{
        canvas: cv,
        slotKey: 'full',
        topDev: 0,
        botDev: cv.height,
        widthDev: cv.width,
        scX: Math.max(0.75, scX),
        isDark
      }];
    }

    function getActiveCalPreviewPageSlots() {
      const wrap = domEl('calExpPagesListWrap') || domEl('calExpImagePreviewWrap');
      if (!wrap) return [];
      const canvases = Array.from(wrap.querySelectorAll('canvas')).filter(c =>
        c &&
        c.width >= 200 &&
        c.height >= 140 &&
        !c.classList.contains('hidden') &&
        c.style.display !== 'none'
      );
      const slots = [];
      canvases.forEach(c => {
        extractCalCanvasSlots(c).forEach(sl => slots.push(sl));
      });
      return slots;
    }

    function stampCalSlotPageNumber(slot, pageLabel) {
      const cv = slot && slot.canvas;
      if (!cv || cv.__calExpFlushingNow) return;
      // フェーズ2本文折り返しタイマーが待機中のキャンバスは折り返し完了直後に刻印する（上書き消滅を根本防止）
      if (cv.isConnected && cv.__calExpBodyReflowTimer) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;

      const sizeSig = `${cv.width}x${cv.height}`;
      if (cv.__calFooterSizeSig !== sizeSig) {
        cv.__calFooterSizeSig = sizeSig;
        resetCalCanvasFooterPageState(cv);
      }
      if (!cv.__calFooterSnaps) cv.__calFooterSnaps = new Map();
      if (!cv.__calFooterStampedLabels) cv.__calFooterStampedLabels = new Map();

      const label = String(pageLabel || '').trim();
      const sc = slot.scX || 1;
      const padXDev = Math.max(8, Math.round(slot.widthDev * (16.0 / 841.89)));
      const fontPx = Math.max(9, Math.round(7.6 * sc * 10) / 10);
      const boxWDev = Math.min(slot.widthDev, Math.ceil(92 * sc));
      const boxHDev = Math.min(Math.max(12, slot.botDev - slot.topDev), Math.ceil(fontPx + 7.5 * sc));
      const boxXDev = Math.max(0, slot.widthDev - padXDev - boxWDev + Math.ceil(4 * sc));
      const boxYDev = Math.max(slot.topDev, slot.botDev - boxHDev);
      const snapKey = `${slot.slotKey}_${boxXDev}_${boxYDev}_${boxWDev}_${boxHDev}`;

      const prevFlag = window.__inCleanCalHeaderDraw;
      window.__inCleanCalHeaderDraw = true;
      cv.__calExpFlushingNow = true;
      try {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        const existingEntry = cv.__calFooterSnaps.get(snapKey);
        if (existingEntry && existingEntry.snapCv) {
          if (cv.__calFooterStampedLabels.get(snapKey) === label) {
            ctx.restore();
            return;
          }
          if (origProtoDrawImage) {
            origProtoDrawImage.call(ctx, existingEntry.snapCv, 0, 0, boxWDev, boxHDev, boxXDev, boxYDev, boxWDev, boxHDev);
          } else {
            ctx.drawImage(existingEntry.snapCv, 0, 0, boxWDev, boxHDev, boxXDev, boxYDev, boxWDev, boxHDev);
          }
        } else {
          if (!label) {
            ctx.restore();
            return;
          }
          if (boxWDev > 4 && boxHDev > 4) {
            const snapCv = document.createElement('canvas');
            snapCv.__isAnnualSummaryCanvas = true;
            snapCv.width = boxWDev;
            snapCv.height = boxHDev;
            const sCtx = snapCv.getContext('2d');
            if (sCtx) {
              if (origProtoDrawImage) {
                origProtoDrawImage.call(sCtx, cv, boxXDev, boxYDev, boxWDev, boxHDev, 0, 0, boxWDev, boxHDev);
              } else {
                sCtx.drawImage(cv, boxXDev, boxYDev, boxWDev, boxHDev, 0, 0, boxWDev, boxHDev);
              }
              cv.__calFooterSnaps.set(snapKey, { snapCv, x: boxXDev, y: boxYDev, w: boxWDev, h: boxHDev });
            }
          }
        }

        if (label) {
          const rightXDev = slot.widthDev - padXDev;
          const baseYDev = slot.botDev - Math.max(3, Math.round(2.8 * sc));
          const numFont = resolveDesignNumberFont();
          ctx.font = `700 ${fontPx}px ${numFont}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'alphabetic';
          ctx.lineJoin = 'round';
          ctx.lineWidth = Math.max(2.2, 2.6 * sc);
          const savedFooterSnap = cv.__calFooterSnaps.get(snapKey);
          const haloCtx = savedFooterSnap && savedFooterSnap.snapCv ? savedFooterSnap.snapCv.getContext('2d') : null;
          ctx.strokeStyle = haloCtx
            ? sampleCleanCanvasRectBgCss(haloCtx, boxWDev, boxHDev, 0, boxWDev, 0, boxHDev, slot.isDark, resolveCalFooterHaloBgCss(slot.isDark))
            : resolveCalFooterHaloBgCss(slot.isDark);
          ctx.strokeText(label, rightXDev, baseYDev);
          ctx.fillStyle = slot.isDark ? '#cbd5e1' : '#64748b';
          if (origProtoFillText) origProtoFillText.call(ctx, label, rightXDev, baseYDev);
          else ctx.fillText(label, rightXDev, baseYDev);
        }

        cv.__calFooterStampedLabels.set(snapKey, label);
        ctx.restore();
      } finally {
        cv.__calExpFlushingNow = false;
        window.__inCleanCalHeaderDraw = prevFlag;
      }
    }

    function syncAllPreviewCalCanvasesPageNumbers() {
      const slots = getActiveCalPreviewPageSlots();
      if (!slots.length) return 0;
      const total = slots.length;
      _lastPreviewCalTotalPages = total;
      const enabled = isCalPageNumberEnabled();
      slots.forEach((sl, idx) => {
        stampCalSlotPageNumber(sl, enabled ? `${idx + 1} / ${total}` : '');
      });
      return total;
    }

    function schedulePreviewCalPageNumbersSync() {
      if (_calPageSyncTimer1) clearTimeout(_calPageSyncTimer1);
      if (_calPageSyncTimer2) clearTimeout(_calPageSyncTimer2);
      if (_calPageSyncTimer3) clearTimeout(_calPageSyncTimer3);
      _calPageSyncTimer1 = setTimeout(() => {
        _calPageSyncTimer1 = null;
        try { syncAllPreviewCalCanvasesPageNumbers(); } catch (e) {}
      }, 12);
      _calPageSyncTimer2 = setTimeout(() => {
        _calPageSyncTimer2 = null;
        try { syncAllPreviewCalCanvasesPageNumbers(); } catch (e) {}
      }, 85);
      _calPageSyncTimer3 = setTimeout(() => {
        _calPageSyncTimer3 = null;
        try { syncAllPreviewCalCanvasesPageNumbers(); } catch (e) {}
      }, 260);
    }

    function ensureCalExportCanvasPageNumbersBeforeCapture(cv) {
      if (!cv || cv.__isAnnualSummaryCanvas || cv.id === 'wrappedCategoryCanvas') return;
      if (cv.id === 'wrappedCanvas') {
        if (_calBatchExportActive) {
          if (!cv.__calBatchAssignedStart) {
            cv.__calBatchAssignedStart = _calBatchExportSeq + 1;
            _calBatchExportSeq += 1;
          }
          if (isCalPageNumberEnabled()) {
            const startNo = cv.__calBatchAssignedStart;
            const tot = Math.max(_calBatchExpectedTotal || 1, startNo);
            const isDk = isCalExportDarkThemeActive();
            stampCalSlotPageNumber({
              canvas: cv,
              slotKey: 'full',
              topDev: 0,
              botDev: cv.height,
              widthDev: cv.width,
              scX: Math.max(0.75, cv.width / WIDE_W_PT),
              isDark: isDk
            }, `${startNo} / ${tot}`);
          }
        }
        return;
      }
      if (cv.isConnected && cv.closest && cv.closest('#calExpPagesListWrap, #calExpImagePreviewWrap')) {
        if (cv.__calExpBodyReflowTimer) {
          clearTimeout(cv.__calExpBodyReflowTimer);
          cv.__calExpBodyReflowTimer = null;
          if (cv.__calExpPendingHeaders && !cv.__calExpFlushingNow) {
            try { flushPendingCalExportHeaders(cv, true); } catch (e) {}
          }
        }
        try { syncAllPreviewCalCanvasesPageNumbers(); } catch (e) {}
        return;
      }
      if (!cv.isConnected && _calBatchExportActive && cv.width >= 360 && cv.height >= 200) {
        const slots = extractCalCanvasSlots(cv);
        if (!slots.length) return;
        const sizeSig = `${cv.width}x${cv.height}`;
        if (cv.__calFooterSizeSig !== sizeSig) {
          cv.__calFooterSizeSig = sizeSig;
          resetCalCanvasFooterPageState(cv);
        }
        if (!cv.__calBatchAssignedStart) {
          cv.__calBatchAssignedStart = _calBatchExportSeq + 1;
          _calBatchExportSeq += slots.length;
        }
        const enabled = isCalPageNumberEnabled();
        const startNo = cv.__calBatchAssignedStart;
        const tot = Math.max(_calBatchExpectedTotal || 1, startNo + slots.length - 1);
        slots.forEach((sl, idx) => {
          stampCalSlotPageNumber(sl, enabled ? `${startNo + idx} / ${tot}` : '');
        });
      }
    }

    // 2フェーズフラッシュ：非同期 await を挟む描画でもヘッダー整形(headerCleaned)と本文折り返し(bodyReflowed)が両方確実に実行される
    function flushPendingCalExportHeaders(cv, allowBodyReflow = true) {
      if (!cv || cv.__calExpFlushingNow) return;
      if (cv.__calExpBodyReflowTimer && allowBodyReflow) {
        clearTimeout(cv.__calExpBodyReflowTimer);
        cv.__calExpBodyReflowTimer = null;
      }
      if (!Array.isArray(cv.__calExpPendingHeaders) || !cv.__calExpPendingHeaders.length) return;
      const allBands = cv.__calExpPendingHeaders.slice().sort((a, b) => a.topY - b.topY);
      const pendingList = allBands.filter(b => b && (!b.headerCleaned || (allowBodyReflow && !b.bodyReflowed && b.allBodyTexts && b.allBodyTexts.length > 0)));
      if (!pendingList.length) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;

      restoreAndResetCalCanvasFooter(cv);
      cv.__calExpFlushingNow = true;
      const prevFlag = window.__inCleanCalHeaderDraw;
      window.__inCleanCalHeaderDraw = true;
      try {
        pendingList.forEach(band => {
          if (!Array.isArray(band.texts) || !band.texts.length) return;

          if (!band.parsedMeta) {
            const leftTexts = band.texts
              .filter(t => t.leftEdgeX < band.widthPt * 0.36 && !isTopRightBrandWatermark(t.text))
              .sort((a, b) => (a.x - b.x) || (a.y - b.y));
            if (!leftTexts.length) {
              band.headerCleaned = true;
              band.bodyReflowed = true;
              return;
            }
            const leftCombined = leftTexts.map(t => t.text.trim()).join(' ');
            if (!/(?:20\d{2}|\d{1,2}\s*月|Report|スケジュール|カレンダー|一覧|ハイライト)/i.test(leftCombined)) {
              band.headerCleaned = true;
              band.bodyReflowed = true;
              return;
            }
            let tagPart = '';
            let headPart = '';
            let subPart = '';
            const firstTxt = leftTexts[0].text.trim();
            if (leftTexts.length >= 2 && /^(?:\d{1,2}\s*月?|20\d{2}(?:[./年-]\d{1,2}月?)?|[A-Z]{3,9}\s*20\d{2})$/i.test(firstTxt)) {
              tagPart = firstTxt;
              const rest = leftTexts.slice(1).sort((a, b) => a.y - b.y);
              headPart = rest[0].text.trim();
              subPart = rest.length >= 2 ? rest.slice(1).map(t => t.text.trim()).join(' ') : '';
            } else {
              const byY = leftTexts.slice().sort((a, b) => a.y - b.y);
              headPart = byY[0].text.trim();
              subPart = byY.length >= 2 ? byY.slice(1).map(t => t.text.trim()).join(' ') : '';
            }
            const isDark = parseDarkFromBgColor(band.bgColor);
            const tSpec = buildCleanCalExportTitle(tagPart, headPart, subPart, '');
            band.parsedMeta = { tagPart, headPart, subPart, isDark, year: tSpec.year, month: tSpec.month };
          }

          const meta = band.parsedMeta;
          const inferredKind = inferCalSheetKindFromBand(band, meta.subPart);
          const bandIdxInAll = allBands.indexOf(band);
          const nextBand = bandIdxInAll >= 0 && bandIdxInAll + 1 < allBands.length ? allBands[bandIdxInAll + 1] : null;
          const scYBand = (band.transform && (band.transform.d || band.transform.a)) || 1;
          const pageEndYPt = nextBand ? nextBand.topY : (cv.height / scYBand);

          if (inferredKind === 'SKIP_TREND') {
            band.headerCleaned = true;
            if (allowBodyReflow && !band.bodyReflowed && Array.isArray(band.allBodyTexts) && band.allBodyTexts.length > 0) {
              band.bodyReflowed = true;
              ctx.save();
              if (band.transform) ctx.setTransform(band.transform);
              if (isBentoCardDesign()) {
                const trendYearD2 = meta.year || Number((getShared()?.getState?.() || {}).calExpYear) || new Date().getFullYear();
                const dsD2 = buildFullAnnualDataset(trendYearD2, 12);
                const palD2 = getPalette(meta.isDark);
                const bandH = Math.max(300, pageEndYPt - band.topY);
                const hdrH = 31.6;
                const pX = 22.8;
                const kY = hdrH + 0.6;
                const kH = 56.4;
                const bTop = kY + kH + 8.6;
                const pBot = isCalPageNumberEnabled() ? 17.2 : 10.0;
                const bH = bandH - bTop - pBot;
                const prevAnn = window.__inAnnualSheetRender;
                window.__inAnnualSheetRender = true;
                try {
                  ctx.save();
                  ctx.translate(0, band.topY);
                  ctx.fillStyle = palD2.pageBg;
                  ctx.fillRect(0, 0, band.widthPt, bandH);
                  drawDesign3AuroraBackdrop(ctx, band.widthPt, bandH, meta.isDark);
                  _activeSheetAccent = '#9c74d8';
                  drawSimpleReportHeader(ctx, band.widthPt, hdrH, pX, trendYearD2, 12, '', '#9c74d8', palD2, meta.isDark);
                  renderOverviewAnnualBentoSheet(ctx, {
                    widthPt: band.widthPt,
                    heightPt: bandH,
                    headerHPt: hdrH,
                    padX: pX,
                    padBot: pBot,
                    contentW: band.widthPt - pX * 2,
                    kpiY: kY,
                    kpiH: kH,
                    bodyTop: bTop,
                    bodyH: bH
                  }, dsD2, isCurrentShowAvg(), palD2, meta.isDark);
                  resetCalCanvasFooterPageState(cv);
                  ctx.restore();
                } finally {
                  window.__inAnnualSheetRender = prevAnn;
                }
                ctx.restore();
                return;
              }
              const tTitle = band.allBodyTexts.find(t => t.text.trim() === '月別 配信回数');
              const tHours = band.allBodyTexts.find(t => /^月別\s*配信時間/.test(t.text.trim()));
              if (tTitle) {
                const xLim = tHours ? (tHours.leftEdgeX - 8) : (band.widthPt * 0.49);
                const candMonths = band.allBodyTexts.filter(t =>
                  t.leftEdgeX >= tTitle.leftEdgeX - 16 &&
                  t.leftEdgeX <= xLim &&
                  t.y > tTitle.y + 24 &&
                  t.y < tTitle.y + (pageEndYPt - band.topY) * 0.48
                );
                const m1T = candMonths.find(t => t.text.trim() === '1月');
                const m12T = m1T ? candMonths.find(t => t.text.trim() === '12月' && Math.abs(t.y - m1T.y) <= 3) : null;
                const legT = band.allBodyTexts.find(t => t.leftEdgeX >= tTitle.leftEdgeX - 10 && t.leftEdgeX <= xLim && t.y > tTitle.y + 3 && t.y < tTitle.y + 28 && /^(?:朝|昼|夕|夜|深夜)\s*[(（]/.test(t.text.trim()));
                if (m1T && m12T) {
                  const wScPt = Math.max(0.76, band.widthPt / WIDE_W_PT);
                  const trendGeom = {
                    title: { x: tTitle.leftEdgeX, y: tTitle.y, fontPx: parseFontSizePtFromCss(tTitle.font, 9.5), baseline: tTitle.textBaseline || 'alphabetic' },
                    col2X: tHours ? tHours.leftEdgeX : 0,
                    rightLimitX: 0,
                    legFontPx: legT ? parseFontSizePtFromCss(legT.font, 6.5) : 0,
                    plotTop: 0,
                    plotBottom: 0,
                    m1: { x: m1T.leftEdgeX + m1T.width / 2, y: m1T.y, fontPx: parseFontSizePtFromCss(m1T.font, 7.0), color: m1T.fillStyle || '', baseline: m1T.textBaseline || 'alphabetic' },
                    m12: { x: m12T.leftEdgeX + m12T.width / 2, y: m12T.y }
                  };
                  const trendYear = meta.year || Number((getShared()?.getState?.() || {}).calExpYear) || new Date().getFullYear();
                  redrawOverviewStreamCountByDuration(
                    ctx,
                    trendGeom,
                    trendYear,
                    12,
                    meta.isDark,
                    isCurrentShowAvg(),
                    resolveActiveCalExpPageBg(meta.isDark),
                    wScPt,
                    origProtoFillRect ? (rx, ry, rw, rh) => origProtoFillRect.call(ctx, rx, ry, rw, rh) : null,
                    origProtoFillText ? (tx, px, py) => origProtoFillText.call(ctx, tx, px, py) : null,
                    origProtoStroke ? () => origProtoStroke.call(ctx) : null
                  );
                }
              }
              resetCalCanvasFooterPageState(cv);
              ctx.restore();
            }
            return;
          }

          ctx.save();
          if (band.transform) {
            ctx.setTransform(band.transform);
          }

          // フェーズ1：ヘッダー整形（まだ実行していない場合、または本文描画後に種別判定が確定した場合）
          if (!band.headerCleaned || (band.drawnHeaderKind && band.drawnHeaderKind !== inferredKind)) {
            band.headerCleaned = true;
            const rightTexts = band.texts.filter(t =>
              t.leftEdgeX >= band.widthPt * 0.36 &&
              !isTopRightBrandWatermark(t.text)
            );
            const pal = getPalette(meta.isDark);
            pal.pageBg = !meta.isDark ? '#ffffff' : (isDesignMode4() ? '#201924' : (isDesignMode3() ? '#120e24' : (isDesignMode2() ? '#0d0e12' : '#11131f')));
            pal.headerBg = pal.pageBg;

            const wScaleProbe = Math.max(0.76, band.widthPt / WIDE_W_PT);
            const titleRightReservePt = Math.round(256 * wScaleProbe);

            let rightSnapshot = band.savedRightSnapshot || null;
            if (!rightSnapshot && inferredKind !== 'ハイライト' && rightTexts.length > 0 && isSummaryBadgesExplicitlyEnabled() && origProtoDrawImage && band.transform && band.transform.a > 0) {
              try {
                rightSnapshot = buildPatchedRightPillsSnapshot(cv, band, rightTexts, meta, titleRightReservePt);
                if (rightSnapshot) {
                  band.savedRightSnapshot = rightSnapshot;
                }
              } catch (e) {
                rightSnapshot = null;
              }
            }

            drawCleanCalExportHeaderBarPt(
              ctx,
              band.topY,
              band.widthPt,
              band.headerHPt,
              meta.tagPart,
              meta.headPart,
              meta.subPart,
              [],
              pal,
              rightSnapshot,
              inferredKind
            );
            band.drawnHeaderKind = inferredKind;
          }

          // フェーズ2：本文描画完了後の余白活用マルチライン折り返し
          if (allowBodyReflow && !band.bodyReflowed && Array.isArray(band.allBodyTexts) && band.allBodyTexts.length > 0) {
            band.bodyReflowed = true;
            try {
              if (inferredKind === '一覧') {
                reflowCalExportScheduleListColumns(cv, ctx, band, meta.isDark, pageEndYPt, meta.year, meta.month);
              } else if (inferredKind === 'カレンダー') {
                reflowCalExportGridCells(cv, ctx, band, meta.isDark, pageEndYPt, meta.year, meta.month);
              }
            } catch (e) {}
          }

          ctx.restore();
        });
      } finally {
        if (allowBodyReflow) {
          resetRenderFifoTruncQueues();
        }
        window.__inCleanCalHeaderDraw = prevFlag;
        cv.__calExpFlushingNow = false;
        if (allowBodyReflow && cv.isConnected) {
          schedulePreviewCalPageNumbersSync();
        }
      }
    }

    function scheduleCalBodyReflowSettle(cv) {
      if (!cv) return;
      if (cv.__calExpBodyReflowTimer) {
        clearTimeout(cv.__calExpBodyReflowTimer);
      }
      cv.__calExpBodyReflowTimer = setTimeout(() => {
        cv.__calExpBodyReflowTimer = null;
        try { flushPendingCalExportHeaders(cv, true); } catch (e) {}
      }, 0);
    }

    function getActiveCalBandForY(cv, yPt) {
      const bands = cv && !cv.__calExpFlushingNow && cv.__calExpPendingHeaders;
      if (!Array.isArray(bands) || !bands.length) return null;
      for (let i = bands.length - 1; i >= 0; i--) {
        const b = bands[i];
        if (!b.bodyReflowed && yPt >= b.topY - 2) return b;
      }
      return null;
    }

    function extendCtxPathBBox(ctx, x, y) {
      const nx = Number(x), ny = Number(y);
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
      let bb = ctx.__calPathBBox;
      if (!bb) {
        bb = { minX: nx, minY: ny, maxX: nx, maxY: ny };
        ctx.__calPathBBox = bb;
      } else {
        if (nx < bb.minX) bb.minX = nx;
        if (ny < bb.minY) bb.minY = ny;
        if (nx > bb.maxX) bb.maxX = nx;
        if (ny > bb.maxY) bb.maxY = ny;
      }
    }

    function recordPathBBoxIntoCalBand(ctx, opKind = '') {
      const cv = ctx && ctx.canvas;
      const bb = ctx && ctx.__calPathBBox;
      if (!cv || !bb || !isTargetCalExportCanvas(cv) || cv.__calExpFlushingNow) return;
      const pw = bb.maxX - bb.minX;
      const ph = bb.maxY - bb.minY;
      const b = getActiveCalBandForY(cv, bb.minY);
      if (!b) return;
      if (!b.headerCleaned && bb.minY >= b.topY - 1 && bb.maxY <= b.topY + b.headerHPt + 1.5 && pw >= 20 && pw <= 135 && ph >= 10 && ph <= 24 && b.headerPillRects.length < 64) {
        b.headerPillRects.push({
          x: bb.minX,
          y: bb.minY,
          w: pw,
          h: ph,
          fillCss: (opKind === 'fill' && typeof ctx.fillStyle === 'string') ? ctx.fillStyle : '',
          strokeCss: (opKind === 'stroke' && typeof ctx.strokeStyle === 'string') ? ctx.strokeStyle : '',
          lineWidth: opKind === 'stroke' ? (Number(ctx.lineWidth) || 0) : 0
        });
      } else if (ph <= 1.6 && pw >= 45 && b.hLines.length < 260) {
        b.hLines.push({ x0: bb.minX, x1: bb.maxX, y: (bb.minY + bb.maxY) / 2 });
      } else if (pw <= 1.6 && ph >= 55 && b.vLines.length < 90) {
        b.vLines.push({ x: (bb.minX + bb.maxX) / 2, y0: bb.minY, y1: bb.maxY });
      } else if (pw >= 42 && ph >= 28 && b.rects.length < 220) {
        b.rects.push({ x: bb.minX, y: bb.minY, w: pw, h: ph });
      }
    }

    // デザイン4の Result「カレンダー」出力キャンバスでも、黒(Youtube)・濃茶(Record)・原色の種別色をパステル調へ自動調和 (v328)
    const D4_EXPORT_PROTECTED_HEXES = new Set([
      '#ffffff', '#fff', '#fcf6f8', '#fceef2', '#f5ecee', '#dbaec0', '#ce96ac', '#e3becd',
      '#4d3b41', '#786169', '#a18a92', '#fcecf1', '#f2ced9', '#eed6df', '#faf3f5', '#f6e8ed',
      '#18131a', '#201924', '#221b26', '#261e2b', '#2a2029', '#141016', '#5a4362', '#72557c',
      '#4c3853', '#f6ecf0', '#d7c6ce', '#9e8b95', '#2d2129', '#573b49', '#382c3d', '#000000'
    ]);

    const D2_EXPORT_PROTECTED_HEXES = new Set([
      '#ffffff', '#fff', '#f8f9fa', '#f3f4f6', '#eceef2', '#d1d5db', '#9ca3af', '#dfe2e7',
      '#17181c', '#4b505a', '#7c828e', '#111215', '#0e0f12', '#16171c', '#18191e', '#1b1d23',
      '#1e2027', '#383d4b', '#505769', '#2f3440', '#c5c9d2', '#8a909e', '#000000'
    ]);

    function softenCalExportColorForDesign2(val, cv) {
      if (typeof val !== 'string') return val;
      const s = val.trim();
      if (!s || s === 'transparent' || s === 'none') return val;
      const low = s.toLowerCase();
      if (D2_EXPORT_PROTECTED_HEXES.has(low)) return val;

      let r, g, b, a = 1, isRgba = false;
      const mHex = low.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
      if (mHex) {
        const hStr = mHex[1].length === 3 ? mHex[1].split('').map(c => c + c).join('') : mHex[1];
        r = parseInt(hStr.slice(0, 2), 16);
        g = parseInt(hStr.slice(2, 4), 16);
        b = parseInt(hStr.slice(4, 6), 16);
      } else {
        const mRgb = low.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/);
        if (!mRgb) return val;
        r = Number(mRgb[1]);
        g = Number(mRgb[2]);
        b = Number(mRgb[3]);
        if (mRgb[4] !== undefined) {
          a = Number(mRgb[4]);
          isRgba = true;
        }
      }

      const isDk = Boolean(
        cv && Array.isArray(cv.__calExpPendingHeaders) && cv.__calExpPendingHeaders.length &&
        cv.__calExpPendingHeaders[cv.__calExpPendingHeaders.length - 1].isDark
      );
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const lum = (mx + mn) / 510;
      const d = (mx - mn) / 255;
      const sat = mx === mn ? 0 : (lum > 0.5 ? d / (2 - (mx + mn) / 255) : d / ((mx + mn) / 255));

      if (sat <= 0.16) return val;
      if (!isDk && !isRgba && lum >= 0.86) return '#f3f4f6';
      if (isDk && !isRgba && lum <= 0.20) return '#1b1d23';

      const baseHex = `#${[r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
      const tuned = tuneResultHexForDesign2Mono(baseHex, isDk);
      return isRgba ? hexToRgbaSafe(tuned, a) : tuned;
    }

    function softenCalExportColorForDesign4(val, cv) {
      if (typeof val !== 'string') return val;
      const s = val.trim();
      if (!s || s === 'transparent' || s === 'none') return val;
      const low = s.toLowerCase();
      if (D4_EXPORT_PROTECTED_HEXES.has(low)) return val;

      let r, g, b, a = 1, isRgba = false;
      const mHex = low.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
      if (mHex) {
        const hStr = mHex[1].length === 3 ? mHex[1].split('').map(c => c + c).join('') : mHex[1];
        r = parseInt(hStr.slice(0, 2), 16);
        g = parseInt(hStr.slice(2, 4), 16);
        b = parseInt(hStr.slice(4, 6), 16);
      } else {
        const mRgb = low.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/);
        if (!mRgb) return val;
        r = Number(mRgb[1]);
        g = Number(mRgb[2]);
        b = Number(mRgb[3]);
        if (mRgb[4] !== undefined) {
          a = Number(mRgb[4]);
          isRgba = true;
        }
      }

      const isDk = Boolean(
        cv && Array.isArray(cv.__calExpPendingHeaders) && cv.__calExpPendingHeaders.length &&
        cv.__calExpPendingHeaders[cv.__calExpPendingHeaders.length - 1].isDark
      );

      // Youtubeバッジ等の暗いスレート黒（#1e293b / #0f172a / #22252a / #334155）はローズラテパステルへ変換
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const lum = (mx + mn) / 510;
      const d = (mx - mn) / 255;
      const sat = mx === mn ? 0 : (lum > 0.5 ? d / (2 - (mx + mn) / 255) : d / ((mx + mn) / 255));

      if (!isRgba && lum >= 0.06 && lum <= 0.27 && sat <= 0.36 && (b >= r)) {
        return isDk ? '#b98d99' : '#cfa3ae';
      }
      if (sat <= 0.32) return val;
      if (!isDk && !isRgba && lum >= 0.86) return val;
      if (isDk && !isRgba && lum <= 0.20) return val;

      const baseHex = `#${[r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
      const tuned = tuneResultHexForDesign4Pastel(baseHex, isDk);
      return isRgba ? hexToRgbaSafe(tuned, a) : tuned;
    }

    if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.__v328CalHdrHooked) {
      const proto = CanvasRenderingContext2D.prototype;

      const fillStyleDesc = Object.getOwnPropertyDescriptor(proto, 'fillStyle');
      if (fillStyleDesc && typeof fillStyleDesc.set === 'function' && typeof fillStyleDesc.get === 'function') {
        Object.defineProperty(proto, 'fillStyle', {
          configurable: true,
          enumerable: true,
          get() { return fillStyleDesc.get.call(this); },
          set(val) {
            let nextVal = val;
            if (!window.__inCleanCalHeaderDraw && !window.__inAnnualSheetRender) {
              const d4Act = isDesignMode4();
              const d2Act = !d4Act && isDesignMode2();
              if (d4Act || d2Act) {
                const cv = this.canvas;
                if (cv && isTargetCalExportCanvas(cv) && !cv.__calExpFlushingNow) {
                  nextVal = d4Act ? softenCalExportColorForDesign4(val, cv) : softenCalExportColorForDesign2(val, cv);
                }
              }
            }
            fillStyleDesc.set.call(this, nextVal);
          }
        });
      }

      const strokeStyleDesc = Object.getOwnPropertyDescriptor(proto, 'strokeStyle');
      if (strokeStyleDesc && typeof strokeStyleDesc.set === 'function' && typeof strokeStyleDesc.get === 'function') {
        Object.defineProperty(proto, 'strokeStyle', {
          configurable: true,
          enumerable: true,
          get() { return strokeStyleDesc.get.call(this); },
          set(val) {
            let nextVal = val;
            if (!window.__inCleanCalHeaderDraw && !window.__inAnnualSheetRender) {
              const d4Act = isDesignMode4();
              const d2Act = !d4Act && isDesignMode2();
              if (d4Act || d2Act) {
                const cv = this.canvas;
                if (cv && isTargetCalExportCanvas(cv) && !cv.__calExpFlushingNow) {
                  nextVal = d4Act ? softenCalExportColorForDesign4(val, cv) : softenCalExportColorForDesign2(val, cv);
                }
              }
            }
            strokeStyleDesc.set.call(this, nextVal);
          }
        });
      }

      if (origProtoMeasureText) {
        proto.measureText = function (text) {
          const res = origProtoMeasureText.apply(this, arguments);
          if (!window.__inCleanCalHeaderDraw && !window.__inAnnualSheetRender) {
            const cv = this.canvas;
            // 計測専用のオフスクリーンキャンバス（id無しの小キャンバス）での事前省略計測も逃さず全文候補を記録
            if (!cv || (!cv.__isAnnualSummaryCanvas && cv.id !== 'wrappedCanvas' && cv.id !== 'wrappedCategoryCanvas' && !/^chart/i.test(String(cv.id || '')))) {
              recordMeasuredCandidateString(text);
            }
          }
          return res;
        };
      }

      proto.beginPath = function () {
        this.__calPathSegCount = 0;
        this.__calSingleSeg = null;
        this.__calPathBBox = null;
        if (this.canvas && this.canvas.id === 'wrappedCanvas') {
          this.__wrPathSegCount = 0;
          this.__wrHorizSeg = null;
        }
        return origProtoBeginPath.apply(this, arguments);
      };

      proto.moveTo = function (x, y) {
        const nx = Number(x) || 0, ny = Number(y) || 0;
        const pt = { x: nx, y: ny };
        this.__calLastMove = pt;
        extendCtxPathBBox(this, nx, ny);
        if (this.canvas && this.canvas.id === 'wrappedCanvas') {
          this.__wrLastMove = pt;
        }
        return origProtoMoveTo.apply(this, arguments);
      };

      proto.lineTo = function (x, y) {
        const nx = Number(x) || 0, ny = Number(y) || 0;
        extendCtxPathBBox(this, nx, ny);
        if (this.canvas && this.__calLastMove) {
          this.__calPathSegCount = (this.__calPathSegCount || 0) + 1;
          if (this.__calPathSegCount === 1) {
            this.__calSingleSeg = { x0: this.__calLastMove.x, y0: this.__calLastMove.y, x1: nx, y1: ny };
          } else {
            this.__calSingleSeg = null;
          }
        }
        if (this.canvas && this.canvas.id === 'wrappedCanvas' && this.__wrLastMove) {
          this.__wrPathSegCount = (this.__wrPathSegCount || 0) + 1;
          if (this.__wrPathSegCount === 1 && Math.abs(ny - this.__wrLastMove.y) <= 1.0) {
            this.__wrHorizSeg = { x0: this.__wrLastMove.x, x1: nx, y: ny };
          } else {
            this.__wrHorizSeg = null;
          }
        }
        return origProtoLineTo.apply(this, arguments);
      };

      if (origProtoArcTo) {
        proto.arcTo = function (x1, y1, x2, y2, radius) {
          extendCtxPathBBox(this, x1, y1);
          extendCtxPathBBox(this, x2, y2);
          return origProtoArcTo.apply(this, arguments);
        };
      }

      if (origProtoArc) {
        proto.arc = function (x, y, r) {
          const cx = Number(x) || 0, cy = Number(y) || 0, rad = Math.abs(Number(r) || 0);
          extendCtxPathBBox(this, cx - rad, cy - rad);
          extendCtxPathBBox(this, cx + rad, cy + rad);
          return origProtoArc.apply(this, arguments);
        };
      }

      if (origProtoQuadTo) {
        proto.quadraticCurveTo = function (cpx, cpy, x, y) {
          extendCtxPathBBox(this, cpx, cpy);
          extendCtxPathBBox(this, x, y);
          return origProtoQuadTo.apply(this, arguments);
        };
      }

      if (origProtoBezierTo) {
        proto.bezierCurveTo = function (cp1x, cp1y, cp2x, cp2y, x, y) {
          extendCtxPathBBox(this, cp1x, cp1y);
          extendCtxPathBBox(this, cp2x, cp2y);
          extendCtxPathBBox(this, x, y);
          return origProtoBezierTo.apply(this, arguments);
        };
      }

      if (origProtoRect) {
        proto.rect = function (x, y, w, h) {
          const nx = Number(x) || 0, ny = Number(y) || 0, nw = Number(w) || 0, nh = Number(h) || 0;
          extendCtxPathBBox(this, nx, ny);
          extendCtxPathBBox(this, nx + nw, ny + nh);
          if (!window.__inCleanCalHeaderDraw) {
            const cv = this.canvas;
            if (cv && isTargetCalExportCanvas(cv) && !cv.__calExpFlushingNow) {
              const b = getActiveCalBandForY(cv, ny);
              if (b && nw >= 42 && nh >= 28 && b.rects.length < 220) {
                b.rects.push({ x: nx, y: ny, w: nw, h: nh });
              }
            }
          }
          return origProtoRect.apply(this, arguments);
        };
      }

      if (origProtoStrokeRect) {
        proto.strokeRect = function (x, y, w, h) {
          if (!window.__inCleanCalHeaderDraw) {
            const cv = this.canvas;
            if (cv && isTargetCalExportCanvas(cv) && !cv.__calExpFlushingNow) {
              const nw = Number(w) || 0, nh = Number(h) || 0, ny = Number(y) || 0;
              const b = getActiveCalBandForY(cv, ny);
              if (b && nw >= 42 && nh >= 28 && b.rects.length < 220) {
                b.rects.push({ x: Number(x) || 0, y: ny, w: nw, h: nh });
              }
            }
          }
          return origProtoStrokeRect.apply(this, arguments);
        };
      }

      if (origProtoFill) {
        proto.fill = function () {
          if (!window.__inCleanCalHeaderDraw) {
            const cv = this.canvas;
            if (cv && isTargetCalExportCanvas(cv) && !cv.__calExpFlushingNow) {
              notifyCalCanvasMutatedByApp(cv);
            }
            recordPathBBoxIntoCalBand(this, 'fill');
          }
          return origProtoFill.apply(this, arguments);
        };
      }

      proto.stroke = function () {
        if (!window.__inCleanCalHeaderDraw) {
          const cv = this.canvas;
          if (cv && cv.id === 'wrappedCanvas' && !cv.__wrPolishingNow && this.__wrHorizSeg && cv.__wrMeta) {
            try {
              const tr = this.getTransform();
              const scX = (tr && tr.a) || 1;
              const scY = (tr && tr.d) || scX;
              const x0Dev = this.__wrHorizSeg.x0 * scX + ((tr && tr.e) || 0);
              const x1Dev = this.__wrHorizSeg.x1 * scX + ((tr && tr.e) || 0);
              const yDev = this.__wrHorizSeg.y * scY + ((tr && tr.f) || 0);
              const spanW = Math.abs(x1Dev - x0Dev);
              if (spanW >= cv.width * 0.75) {
                if (yDev >= 18 && yDev <= cv.height * 0.13) {
                  cv.__wrMeta.headerLineY = yDev;
                  cv.__wrMeta.headerPadX = Math.max(0, Math.min(x0Dev, x1Dev));
                } else if (yDev >= cv.height * 0.945) {
                  cv.__wrMeta.footerLineY = yDev;
                  return;
                }
              } else if (
                cv.__wrMeta.stCountGeom &&
                cv.__wrMeta.stCountGeom.title &&
                !cv.__wrMeta.stCountGeom.m12 &&
                Math.min(x0Dev, x1Dev) <= cv.__wrMeta.stCountGeom.title.x + 24 &&
                spanW >= cv.width * 0.18 &&
                spanW <= cv.width * 0.49 &&
                yDev > cv.__wrMeta.stCountGeom.title.y + 16 &&
                yDev < cv.__wrMeta.stCountGeom.title.y + cv.height * 0.46 &&
                (!this.getLineDash || this.getLineDash().length === 0)
              ) {
                const g = cv.__wrMeta.stCountGeom;
                if (!g.plotTop || yDev < g.plotTop) g.plotTop = yDev;
                if (!g.plotBottom || yDev > g.plotBottom) g.plotBottom = yDev;
              }
            } catch (e) {}
          } else if (cv && isTargetCalExportCanvas(cv) && !cv.__calExpFlushingNow) {
            notifyCalCanvasMutatedByApp(cv);
            recordPathBBoxIntoCalBand(this, 'stroke');
          }
        }
        return origProtoStroke.apply(this, arguments);
      };

      proto.fillRect = function (x, y, w, h) {
        if (!window.__inCleanCalHeaderDraw) {
          const cv = this.canvas;
          if (cv && cv.id === 'wrappedCanvas' && !cv.__wrPolishingNow) {
            try {
              const tr = this.getTransform();
              const scX = (tr && tr.a) || 1;
              const scY = (tr && tr.d) || scX;
              const xDev = (Number(x) || 0) * scX + ((tr && tr.e) || 0);
              const yDev = (Number(y) || 0) * scY + ((tr && tr.f) || 0);
              const wDev = (Number(w) || 0) * scX;
              const hDev = (Number(h) || 0) * scY;

              if (xDev <= 2 && yDev <= 2 && wDev >= cv.width - 6 && hDev >= cv.height - 6) {
                cv.__wrMeta = {
                  bgStyle: typeof this.fillStyle === 'string' ? this.fillStyle : '',
                  headerLineY: 0,
                  headerPadX: 0,
                  firstKpiTextY: 0,
                  footerLineY: 0,
                  footerDateY: 0,
                  leftHeaderTexts: [],
                  kpiSongPills: [],
                  stCountGeom: { title: null, col2X: 0, rightLimitX: 0, legFontPx: 0, plotTop: 0, plotBottom: 0, m1: null, m12: null },
                  barRects: [],
                  polished: false
                };
                scheduleWrappedCanvasPolish(cv);
              } else if (cv.__wrMeta && wDev >= 11 && wDev <= 90 && hDev >= 1.5 && hDev <= cv.height * 0.48 && Math.abs(wDev - hDev) > 1.8 && yDev > cv.height * 0.18) {
                if (cv.__wrMeta.barRects && cv.__wrMeta.barRects.length < 420) {
                  cv.__wrMeta.barRects.push({ x: xDev, y: yDev, w: wDev, h: hDev });
                }
              } else if (cv.__wrMeta && hDev > 0 && hDev <= 3.5 && wDev >= cv.width * 0.75) {
                if (yDev >= 18 && yDev <= cv.height * 0.13) {
                  cv.__wrMeta.headerLineY = yDev;
                  cv.__wrMeta.headerPadX = Math.max(0, xDev);
                } else if (yDev >= cv.height * 0.945) {
                  cv.__wrMeta.footerLineY = yDev;
                  return;
                }
              }
            } catch (e) {}
          }
        }

        if (!window.__inCleanCalHeaderDraw) {
          const cvPre = this.canvas;
          if (cvPre && isTargetCalExportCanvas(cvPre) && !cvPre.__calExpFlushingNow) {
            notifyCalCanvasMutatedByApp(cvPre);
          }
        }
        const res = origProtoFillRect.apply(this, arguments);
        if (!window.__inCleanCalHeaderDraw) {
          const cv = this.canvas;
          if (isTargetCalExportCanvas(cv) && !cv.__calExpFlushingNow) {
            const nx = Number(x) || 0, ny = Number(y) || 0, nw = Number(w) || 0, nh = Number(h) || 0;
            if (Math.abs(nx) < 0.5 && nw >= 420) {
              try {
                const tr = this.getTransform();
                if (tr && tr.a > 0 && Math.abs(nw * tr.a - cv.width) <= 8) {
                  if (nh >= 20 && nh <= 115) {
                    if (!Array.isArray(cv.__calExpPendingHeaders)) cv.__calExpPendingHeaders = [];
                    const existingIdx = cv.__calExpPendingHeaders.findIndex(b => Math.abs(b.topY - ny) < 2);
                    const entry = {
                      topY: ny,
                      widthPt: nw,
                      headerHPt: nh,
                      bgColor: typeof this.fillStyle === 'string' ? this.fillStyle : '',
                      transform: tr,
                      texts: [],
                      headerPillRects: [],
                      bodyTexts: [],
                      allBodyTexts: [],
                      hLines: [],
                      vLines: [],
                      rects: [],
                      images: [],
                      headerCleaned: false,
                      bodyReflowed: false,
                      parsedMeta: null
                    };
                    if (existingIdx >= 0) cv.__calExpPendingHeaders[existingIdx] = entry;
                    else cv.__calExpPendingHeaders.push(entry);

                    if (!cv.__calExpFlushScheduled) {
                      cv.__calExpFlushScheduled = true;
                      const runFlush = () => {
                        cv.__calExpFlushScheduled = false;
                        try { flushPendingCalExportHeaders(cv, false); } catch (e) {}
                        scheduleCalBodyReflowSettle(cv);
                      };
                      if (typeof queueMicrotask === 'function') queueMicrotask(runFlush);
                      else Promise.resolve().then(runFlush);
                    }
                  } else if (Math.abs(ny) < 0.5 && nh > 180) {
                    // 新規ページ背景クリア：ヘッダー帯配列と右下ページ番号スナップショットをリセット
                    cv.__calExpPendingHeaders = [];
                    resetCalCanvasFooterPageState(cv);
                    if (cv.isConnected) schedulePreviewCalPageNumbersSync();
                  }
                }
              } catch (e) {}
            } else {
              const b = getActiveCalBandForY(cv, ny);
              if (b) {
                if (nh <= 1.6 && nw >= 45 && b.hLines.length < 260) {
                  b.hLines.push({ x0: nx, x1: nx + nw, y: ny + nh / 2 });
                } else if (nw <= 1.6 && nh >= 55 && b.vLines.length < 90) {
                  b.vLines.push({ x: nx + nw / 2, y0: ny, y1: ny + nh });
                } else if (nw >= 42 && nh >= 28 && nw < b.widthPt * 0.5 && b.rects.length < 220) {
                  b.rects.push({ x: nx, y: ny, w: nw, h: nh });
                }
              }
            }
          }
        }
        return res;
      };

      proto.fillText = function (text, x, y) {
        if (!window.__inCleanCalHeaderDraw) {
          const cv = this.canvas;
          const str = String(text == null ? '' : text);

          // A) #wrappedCanvas（総合 ／ 作業量・時間換算）
          if (cv && cv.id === 'wrappedCanvas' && !cv.__wrPolishingNow) {
            try {
              const tr = this.getTransform();
              const scX = (tr && tr.a) || 1;
              const scY = (tr && tr.d) || scX;
              const xDev = (Number(x) || 0) * scX + ((tr && tr.e) || 0);
              const yDev = (Number(y) || 0) * scY + ((tr && tr.f) || 0);

              if (isTopRightBrandWatermark(str)) {
                scheduleWrappedCanvasPolish(cv);
                return;
              }
              // KPI「歌枠回数」右上の曲数バッジ（「計496曲」等）は描画せず背景ピルごと消去
              if (yDev <= cv.height * 0.22 && /^計\s*[\d,]+\s*曲$/.test(str.trim())) {
                if (cv.__wrMeta) {
                  const rawW = origProtoMeasureText ? origProtoMeasureText.call(this, str).width : (str.length * 9);
                  const wDev = Math.max(16, rawW * scX);
                  const align = this.textAlign || 'left';
                  const leftDev = align === 'center' ? (xDev - wDev / 2) : (align === 'right' ? (xDev - wDev) : xDev);
                  const fontPx = parseFontSizePtFromCss(this.font, 9.5) * scY;
                  const base = this.textBaseline || 'alphabetic';
                  const midYDev = base === 'middle'
                    ? yDev
                    : ((base === 'top' || base === 'hanging') ? (yDev + fontPx * 0.5) : (yDev - fontPx * 0.36));
                  (cv.__wrMeta.kpiSongPills || (cv.__wrMeta.kpiSongPills = [])).push({ leftDev, midYDev, wDev, fontPx });
                }
                scheduleWrappedCanvasPolish(cv);
                return;
              }
              if (yDev >= cv.height * 0.93 && isFooterGeneratedDateText(str)) {
                if (cv.__wrMeta) cv.__wrMeta.footerDateY = yDev;
                scheduleWrappedCanvasPolish(cv);
                return;
              }
              if (yDev <= cv.height * 0.11 && xDev >= cv.width * 0.65 && isFooterGeneratedDateText(str)) {
                scheduleWrappedCanvasPolish(cv);
                return;
              }
              if (cv.__wrMeta) {
                const trimmed = str.trim();
                const hdrLim = cv.__wrMeta.headerLineY > 18 ? (cv.__wrMeta.headerLineY + 1) : (cv.height * 0.068);
                if (yDev <= hdrLim && xDev < cv.width * 0.45 && trimmed) {
                  cv.__wrMeta.leftHeaderTexts.push({ text: str, xDev, yDev });
                  scheduleWrappedCanvasPolish(cv);
                } else if (yDev > hdrLim && yDev <= cv.height * 0.18 && !cv.__wrMeta.firstKpiTextY && trimmed) {
                  cv.__wrMeta.firstKpiTextY = yDev;
                }
                const g = cv.__wrMeta.stCountGeom;
                if (g && trimmed) {
                  const fontPx = parseFontSizePtFromCss(this.font, 9.0) * scY;
                  const alignNow = this.textAlign || 'left';
                  if (trimmed === '月別 配信回数' && !g.title) {
                    const leftX = alignNow === 'center'
                      ? (xDev - (origProtoMeasureText ? origProtoMeasureText.call(this, trimmed).width * scX : 40) / 2)
                      : xDev;
                    g.title = { x: leftX, y: yDev, fontPx, baseline: this.textBaseline || 'alphabetic' };
                    scheduleWrappedCanvasPolish(cv);
                  } else if (/^月別\s*配信時間/.test(trimmed) && !g.col2X) {
                    g.col2X = xDev;
                  } else if (g.title && !g.m12) {
                    const xBound = g.col2X > g.title.x ? (g.col2X - 8) : (cv.width * 0.49);
                    if (xDev >= g.title.x - 16 && xDev <= xBound && yDev > g.title.y + 4 && yDev < g.title.y + cv.height * 0.46) {
                      if (!g.legFontPx && /^(?:朝|昼|夕|夜|深夜)\s*[(（]/.test(trimmed)) {
                        g.legFontPx = fontPx;
                      } else if (/^合計[：:]/.test(trimmed)) {
                        const pw = origProtoMeasureText ? origProtoMeasureText.call(this, trimmed).width * scX : 80;
                        const rightEdge = alignNow === 'right' ? xDev : (alignNow === 'center' ? xDev + pw / 2 : xDev + pw);
                        g.rightLimitX = Math.max(g.rightLimitX, rightEdge + 6 * scX);
                      } else if (trimmed === '1月' && !g.m1 && yDev > g.title.y + 36) {
                        const cx1 = alignNow === 'center'
                          ? xDev
                          : (alignNow === 'right' ? xDev - fontPx * 0.75 : xDev + fontPx * 0.75);
                        g.m1 = { x: cx1, y: yDev, fontPx, color: typeof this.fillStyle === 'string' ? this.fillStyle : '', baseline: this.textBaseline || 'alphabetic' };
                      } else if (trimmed === '12月' && g.m1 && Math.abs(yDev - g.m1.y) <= 4) {
                        const cx12 = alignNow === 'center'
                          ? xDev
                          : (alignNow === 'right' ? xDev - fontPx * 1.0 : xDev + fontPx * 1.0);
                        g.m12 = { x: cx12, y: yDev };
                        scheduleWrappedCanvasPolish(cv);
                      }
                    }
                  }
                }
              }
            } catch (e) {}
          }

          // B) カレンダー書き出しキャンバス
          if (cv && isTargetCalExportCanvas(cv) && !cv.__calExpFlushingNow) {
            notifyCalCanvasMutatedByApp(cv);
            try {
              const tr = this.getTransform();
              const scX = (tr && tr.a) || 1;
              const scY = (tr && tr.d) || scX;
              const xDev = (Number(x) || 0) * scX + ((tr && tr.e) || 0);
              const yDev = (Number(y) || 0) * scY + ((tr && tr.f) || 0);
              const align = this.textAlign || 'left';

              if (yDev <= cv.height * 0.24 && /^計\s*[\d,]+\s*曲$/.test(str.trim())) {
                const rawW = origProtoMeasureText ? origProtoMeasureText.call(this, str).width : (str.length * 9);
                const wPt = Math.max(16, rawW);
                const leftPt = align === 'center' ? (Number(x) - wPt / 2) : (align === 'right' ? (Number(x) - wPt) : Number(x));
                const fontPt = parseFontSizePtFromCss(this.font, 9.0);
                const base = this.textBaseline || 'alphabetic';
                const midYPt = base === 'middle'
                  ? Number(y)
                  : ((base === 'top' || base === 'hanging') ? (Number(y) + fontPt * 0.5) : (Number(y) - fontPt * 0.36));
                const bHit = getActiveCalBandForY(cv, Number(y));
                const isDk = bHit ? bHit.isDark : isCurrentThemeDark();
                this.save();
                this.fillStyle = (bHit && bHit.bgStyle && /^#|rgb/i.test(bHit.bgStyle)) ? bHit.bgStyle : (isDk ? '#11131f' : '#ffffff');
                if (origProtoFillRect) origProtoFillRect.call(this, leftPt - 6, midYPt - 7, wPt + 12, 14);
                this.restore();
                return;
              }

              if (isTopRightBrandWatermark(str)) {
                return;
              }
              if (cv.height >= 240 && yDev >= cv.height - 28 * scY && (align === 'right' || xDev >= cv.width * 0.72) && isFooterGeneratedDateText(str)) {
                return;
              }
            } catch (e) {}

            const bands = cv.__calExpPendingHeaders;
            if (Array.isArray(bands) && bands.length > 0) {
              const nx = Number(x) || 0;
              const ny = Number(y) || 0;
              let tw = 0;
              try { tw = measureRawWidth(this, str); } catch (e) {}
              const align = this.textAlign || 'left';
              const leftEdgeX = align === 'center' ? (nx - tw / 2) : (align === 'right' ? (nx - tw) : nx);

              for (let i = bands.length - 1; i >= 0; i--) {
                const b = bands[i];
                if (ny >= b.topY - 1 && ny <= b.topY + b.headerHPt + 1.5) {
                  if (!b.headerCleaned) {
                    b.texts.push({
                      text: str,
                      x: nx,
                      y: ny,
                      width: tw,
                      leftEdgeX,
                      font: this.font || '',
                      color: typeof this.fillStyle === 'string' ? this.fillStyle : ''
                    });
                  }
                  break;
                } else if (ny > b.topY + b.headerHPt + 1.5 && !b.bodyReflowed) {
                  if (ny <= b.topY + b.headerHPt + 125 && b.bodyTexts.length < 50) {
                    b.bodyTexts.push({ text: str, x: nx, y: ny });
                  }
                  if (b.allBodyTexts.length < 2200) {
                    const obsHit = _observedTruncMultiMap.get(str) || null;
                    b.allBodyTexts.push({
                      text: str,
                      fullText: '',
                      isTruncated: false,
                      wasTruncatedByHelper: Boolean(obsHit),
                      truncMaxW: obsHit ? (obsHit.maxW || 0) : 0,
                      x: nx,
                      y: ny,
                      width: tw,
                      leftEdgeX,
                      font: this.font || '',
                      fillStyle: typeof this.fillStyle === 'string' ? this.fillStyle : '',
                      textAlign: align,
                      textBaseline: this.textBaseline || 'alphabetic'
                    });
                    scheduleCalBodyReflowSettle(cv);
                  }
                  break;
                }
              }
            }
          }
        }
        return origProtoFillText.apply(this, arguments);
      };

      proto.drawImage = function (imgSrc) {
        if (!window.__inCleanCalHeaderDraw) {
          if (imgSrc && typeof HTMLCanvasElement !== 'undefined' && imgSrc instanceof HTMLCanvasElement) {
            if (imgSrc.id === 'wrappedCanvas' && !imgSrc.__wrPolishingNow) {
              try { polishOrigWrappedCanvas(imgSrc); } catch (e) {}
            } else if (imgSrc.__calExpPendingHeaders && !imgSrc.__calExpFlushingNow) {
              try { flushPendingCalExportHeaders(imgSrc, true); } catch (e) {}
            }
          }
          const dstCv = this.canvas;
          if (dstCv && isTargetCalExportCanvas(dstCv) && !dstCv.__calExpFlushingNow) {
            notifyCalCanvasMutatedByApp(dstCv);
            let dx = 0, dy = 0, dw = 0, dh = 0;
            if (arguments.length >= 9) {
              dx = Number(arguments[5]) || 0; dy = Number(arguments[6]) || 0;
              dw = Number(arguments[7]) || 0; dh = Number(arguments[8]) || 0;
            } else if (arguments.length >= 5) {
              dx = Number(arguments[1]) || 0; dy = Number(arguments[2]) || 0;
              dw = Number(arguments[3]) || 0; dh = Number(arguments[4]) || 0;
            } else if (imgSrc && imgSrc.width && imgSrc.height) {
              dx = Number(arguments[1]) || 0; dy = Number(arguments[2]) || 0;
              dw = Number(imgSrc.width) || 0; dh = Number(imgSrc.height) || 0;
            }
            if (dw > 6 && dh > 6) {
              const b = getActiveCalBandForY(dstCv, dy);
              if (b && b.images.length < 180) {
                b.images.push({ x: dx, y: dy, w: dw, h: dh });
                scheduleCalBodyReflowSettle(dstCv);
              }
              if (dw >= 300 && dh >= 180) {
                resetCalCanvasFooterPageState(dstCv);
              }
              if (dstCv.isConnected) {
                schedulePreviewCalPageNumbersSync();
              }
            }
          }
        }
        return origProtoDrawImage.apply(this, arguments);
      };

      proto.__v328CalHdrHooked = true;
    }

    if (typeof HTMLCanvasElement !== 'undefined' && !HTMLCanvasElement.prototype.__v328CalExportHooked) {
      const cProto = HTMLCanvasElement.prototype;
      const origToDataURL = cProto.toDataURL;
      const origToBlob = cProto.toBlob;

      cProto.toDataURL = function () {
        if (this.id === 'wrappedCanvas' && !this.__wrPolishingNow) {
          try { polishOrigWrappedCanvas(this); } catch (e) {}
          if (_calBatchExportActive) {
            try { ensureCalExportCanvasPageNumbersBeforeCapture(this); } catch (e) {}
          }
        } else {
          if (this.__calExpPendingHeaders && !this.__calExpFlushingNow) {
            try { flushPendingCalExportHeaders(this, true); } catch (e) {}
          }
          try { ensureCalExportCanvasPageNumbersBeforeCapture(this); } catch (e) {}
        }
        const outUrl = origToDataURL.apply(this, arguments);
        if (this.id === 'wrappedCanvas' && _calBatchExportActive) {
          try { restoreAndResetCalCanvasFooter(this); } catch (e) {}
        }
        return outUrl;
      };
      if (typeof origToBlob === 'function') {
        cProto.toBlob = function () {
          if (this.id === 'wrappedCanvas' && !this.__wrPolishingNow) {
            try { polishOrigWrappedCanvas(this); } catch (e) {}
            if (_calBatchExportActive) {
              try { ensureCalExportCanvasPageNumbersBeforeCapture(this); } catch (e) {}
            }
          } else {
            if (this.__calExpPendingHeaders && !this.__calExpFlushingNow) {
              try { flushPendingCalExportHeaders(this, true); } catch (e) {}
            }
            try { ensureCalExportCanvasPageNumbersBeforeCapture(this); } catch (e) {}
          }
          const cbOrig = arguments[0];
          if (this.id === 'wrappedCanvas' && _calBatchExportActive && typeof cbOrig === 'function') {
            const selfCv = this;
            const argsCopy = Array.from(arguments);
            argsCopy[0] = function (blob) {
              try { restoreAndResetCalCanvasFooter(selfCv); } catch (e) {}
              return cbOrig.call(this, blob);
            };
            return origToBlob.apply(this, argsCopy);
          }
          return origToBlob.apply(this, arguments);
        };
      }
      cProto.__v328CalExportHooked = true;
    }

    function restoreCalSummaryDefaultOnce() {
      try {
        if (localStorage.getItem(RESTORE_SUMMARY_KEY) === '1') return;
        localStorage.setItem(RESTORE_SUMMARY_KEY, '1');
        if (localStorage.getItem('yukimi_cal_exp_clean_header_v220') === '1') {
          const chk = domEl('calExpOptSummary');
          if (chk && !chk.checked) {
            chk.checked = true;
            if (typeof window.toggleCalExpOption === 'function') {
              window.toggleCalExpOption('summary', true);
            }
          }
        }
      } catch (e) {}
    }

    // 定型文（#calExpPhraseLivePreview ＆ copyCalExportFixedPhrase）の配信時間トークンもリンク結合後の公式時間（92.3h等）と一致させる
    function patchPhraseTextWithMergedStreamDuration(rawText) {
      const s = String(rawText || '');
      if (!s || domEl('calExpOptShowExcluded')?.checked) return s;
      const shRef = getShared();
      const st = (shRef && typeof shRef.getState === 'function') ? (shRef.getState() || {}) : {};
      const y = Number(st.calExpYear);
      const m = Number(st.calExpMonth);
      if (!y || !m || typeof appData !== 'object' || !Array.isArray(appData.streams)) return s;

      const offSt = getOfficialMonthlyMergedStreamTotals(y, m);
      if (!offSt) return s;

      const unmergedSec = Math.max(0, Math.round(
        appData.streams
          .filter(it => it && !it.isError && !it.isExcluded && Number(it.year) === y && Number(it.month) === m)
          .reduce((acc, it) => acc + (typeof getStreamSeconds === 'function' ? getStreamSeconds(it) : Math.round((Number(it.hours) || 0) * 3600)), 0)
      ));
      if (unmergedSec === offSt.totalSec) return s;

      const uh = Math.floor(unmergedSec / 3600);
      const um = Math.floor((unmergedSec % 3600) / 60);
      const us = unmergedSec % 60;
      const oldDurJa = uh > 0 ? `${uh}時間${um}分${us}秒` : `${um}分${us}秒`;
      const oldHours1 = `${(unmergedSec / 3600).toFixed(1)}h`;

      let out = s;
      if (out.includes(oldDurJa)) out = out.split(oldDurJa).join(offSt.durJa);
      if (out.includes(oldHours1)) out = out.split(oldHours1).join(`${offSt.hours1}h`);
      return out;
    }

    function syncPhrasePreviewAndCopyHooks() {
      const prevEl = domEl('calExpPhraseLivePreview');
      if (prevEl && !prevEl.__v328PhraseObserved && typeof MutationObserver === 'function') {
        prevEl.__v328PhraseObserved = true;
        let syncing = false;
        const obs = new MutationObserver(() => {
          if (syncing) return;
          const cur = prevEl.textContent || '';
          const next = patchPhraseTextWithMergedStreamDuration(cur);
          if (next !== cur) {
            syncing = true;
            prevEl.textContent = next;
            try { obs.takeRecords(); } catch (e) {}
            syncing = false;
          }
        });
        obs.observe(prevEl, { childList: true, characterData: true, subtree: true });
      }

      const pgChk = domEl('calExpOptPageNum');
      if (pgChk && !pgChk.__v328InitDone) {
        pgChk.__v328InitDone = true;
        try {
          const savedCal = localStorage.getItem(CAL_PAGENUM_STORAGE_KEY);
          const initFlag = (savedCal === '1' || savedCal === '0') ? (savedCal === '1') : !!state.showPageNum;
          pgChk.checked = initFlag;
          state.showPageNum = initFlag;
        } catch (e) {}
      }

      const triggerCalExportPreviewRerender = () => {
        const shRef = getShared();
        if (shRef && typeof shRef.renderPreview === 'function') {
          shRef.renderPreview();
          return;
        }
        if (typeof window.renderCalExportPreview === 'function') {
          window.renderCalExportPreview();
          return;
        }
        if (typeof window.onCalExpCustomTitleInput === 'function') {
          window.onCalExpCustomTitleInput();
        }
      };

      const pagesWrap = domEl('calExpPagesListWrap') || domEl('calExpImagePreviewWrap');
      if (pagesWrap && !pagesWrap.__v328PagesObserved && typeof MutationObserver === 'function') {
        pagesWrap.__v328PagesObserved = true;
        const pagesObs = new MutationObserver(() => {
          schedulePreviewCalPageNumbersSync();
        });
        pagesObs.observe(pagesWrap, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['class', 'style', 'width', 'height']
        });
      }

      window.toggleCalExpPageNum = function (checked) {
        const flag = !!checked;
        state.showPageNum = flag;
        savePrefs();
        syncAnnualToolbarUI();
        const cEl = domEl('calExpOptPageNum');
        if (cEl) cEl.checked = flag;
        try {
          localStorage.setItem(CAL_PAGENUM_STORAGE_KEY, flag ? '1' : '0');
        } catch (e) {}
        try { syncAllPreviewCalCanvasesPageNumbers(); } catch (e) {}
        triggerCalExportPreviewRerender();
        schedulePreviewCalPageNumbersSync();
      };

      if (typeof window.resetCalExportPreferences === 'function' && !window.resetCalExportPreferences.__v328PageNumReset) {
        const origResetPrefs = window.resetCalExportPreferences;
        const wrappedResetPrefs = function () {
          state.showPageNum = false;
          savePrefs();
          syncAnnualToolbarUI();
          try { localStorage.setItem(CAL_PAGENUM_STORAGE_KEY, '0'); } catch (e) {}
          const cEl = domEl('calExpOptPageNum');
          if (cEl) cEl.checked = false;
          const res = origResetPrefs.apply(this, arguments);
          schedulePreviewCalPageNumbersSync();
          return res;
        };
        wrappedResetPrefs.__v328PageNumReset = true;
        window.resetCalExportPreferences = wrappedResetPrefs;
      }

      ['downloadCalExportPdf', 'downloadCalExportPng', 'downloadCalExportJpg', 'copyCalExportImage'].forEach(expFnName => {
        if (typeof window[expFnName] === 'function' && !window[expFnName].__v328BatchPageTracked) {
          const origExp = window[expFnName];
          const wrappedExp = async function () {
            const liveTotal = syncAllPreviewCalCanvasesPageNumbers();
            const expectedTotal = Math.max(1, liveTotal || _lastPreviewCalTotalPages || 1);
            _calBatchExportActive = true;
            _calBatchExportSeq = 0;
            _calBatchExpectedTotal = expectedTotal;
            try {
              return await origExp.apply(this, arguments);
            } finally {
              _calBatchExportActive = false;
              _calBatchExportSeq = 0;
            }
          };
          wrappedExp.__v328BatchPageTracked = true;
          window[expFnName] = wrappedExp;
        }
      });

      schedulePreviewCalPageNumbersSync();

      if (typeof window.copyCalExportFixedPhrase === 'function' && !window.copyCalExportFixedPhrase.__v328PhraseSynced) {
        const origCopyPhrase = window.copyCalExportFixedPhrase;
        const wrappedCopyPhrase = async function () {
          const clip = navigator && navigator.clipboard;
          const origWriteText = clip && typeof clip.writeText === 'function' ? clip.writeText : null;
          if (clip && origWriteText) {
            clip.writeText = function (txt) {
              return origWriteText.call(this, patchPhraseTextWithMergedStreamDuration(txt));
            };
          }
          try {
            return await origCopyPhrase.apply(this, arguments);
          } finally {
            if (clip && origWriteText) {
              clip.writeText = origWriteText;
            }
          }
        };
        wrappedCopyPhrase.__v328PhraseSynced = true;
        window.copyCalExportFixedPhrase = wrappedCopyPhrase;
      }
    }

    // -----------------------------------------------------------------------
    // デザイン 1 (Classic Line) ⇄ デザイン 2 (Linear / Vercel Modern Bento) 統合コントローラ (v328)
    // -----------------------------------------------------------------------
    function applyCalExportPaletteForDesignMode(modeStr) {
      const shRef = getShared();
      if (!shRef || !shRef.CAL_EXP_PALETTES) return;
      if (!shRef.__origDesign1CalPalettes) {
        shRef.__origDesign1CalPalettes = {
          light: shRef.CAL_EXP_PALETTES.light ? { ...shRef.CAL_EXP_PALETTES.light } : null,
          dark: shRef.CAL_EXP_PALETTES.dark ? { ...shRef.CAL_EXP_PALETTES.dark } : null
        };
      }
      const origL = shRef.__origDesign1CalPalettes.light;
      const origD = shRef.__origDesign1CalPalettes.dark;
      if (modeStr === '1' || !modeStr) {
        if (origL && shRef.CAL_EXP_PALETTES.light) {
          Object.assign(shRef.CAL_EXP_PALETTES.light, origL, {
            pageBg: '#ffffff',
            headerBg: '#ffffff',
            cardBg: '#ffffff',
            cellBg: '#ffffff',
            border: '#c6c0da',
            gridBorder: '#c6c0da',
            headerBorder: '#b4a9d8',
            divider: '#c6c0da',
            rowDivider: '#d2cde3'
          });
        }
        if (origD && shRef.CAL_EXP_PALETTES.dark) {
          Object.assign(shRef.CAL_EXP_PALETTES.dark, origD, {
            border: '#463c6b',
            gridBorder: '#463c6b',
            headerBorder: '#55487d',
            divider: '#463c6b',
            rowDivider: '#3d345e'
          });
        }
        return;
      }
      if (modeStr === '4') {
        if (shRef.CAL_EXP_PALETTES.light) {
          Object.assign(shRef.CAL_EXP_PALETTES.light, {
            pageBg: '#ffffff',
            headerBg: '#ffffff',
            cardBg: '#ffffff',
            cellBg: '#ffffff',
            altCellBg: '#fcf6f8',
            weekendBg: '#fceef2',
            outMonthBg: '#f5ecee',
            border: '#dbaec0',
            gridBorder: '#dbaec0',
            headerBorder: '#ce96ac',
            divider: '#dbaec0',
            rowDivider: '#e3becd',
            textMain: '#4d3b41',
            textSub: '#786169',
            textMuted: '#a18a92'
          });
        }
        if (shRef.CAL_EXP_PALETTES.dark) {
          Object.assign(shRef.CAL_EXP_PALETTES.dark, {
            pageBg: '#18131a',
            headerBg: '#201924',
            cardBg: '#221b26',
            cellBg: '#221b26',
            altCellBg: '#261e2b',
            weekendBg: '#2a2029',
            outMonthBg: '#141016',
            border: '#5a4362',
            gridBorder: '#5a4362',
            headerBorder: '#72557c',
            divider: '#5a4362',
            rowDivider: '#4c3853',
            textMain: '#f6ecf0',
            textSub: '#d7c6ce',
            textMuted: '#9e8b95'
          });
        }
        return;
      }
      if (modeStr === '3') {
        if (shRef.CAL_EXP_PALETTES.light) {
          Object.assign(shRef.CAL_EXP_PALETTES.light, {
            pageBg: '#e4ecf9',
            headerBg: '#e4ecf9',
            cardBg: '#f2f6fd',
            cellBg: '#f5f8fe',
            altCellBg: '#edf2fc',
            weekendBg: '#e7eafb',
            outMonthBg: '#dce4f5',
            border: '#b8c3e6',
            gridBorder: '#b8c3e6',
            headerBorder: '#9580d4',
            divider: '#b8c3e6',
            rowDivider: '#cad3ee',
            textMain: '#0c0d45',
            textSub: '#28336b',
            textMuted: '#546096'
          });
        }
        if (shRef.CAL_EXP_PALETTES.dark) {
          Object.assign(shRef.CAL_EXP_PALETTES.dark, {
            pageBg: '#010326',
            headerBg: '#060836',
            cardBg: '#0c0d45',
            cellBg: '#090b3b',
            altCellBg: '#0e104b',
            weekendBg: '#131252',
            outMonthBg: '#000229',
            border: '#2f3878',
            gridBorder: '#2f3878',
            headerBorder: '#525ea8',
            divider: '#2f3878',
            rowDivider: '#242b63',
            textMain: '#eef4fb',
            textSub: '#c7cef0',
            textMuted: '#8a93c7'
          });
        }
        return;
      }
      if (shRef.CAL_EXP_PALETTES.light) {
        Object.assign(shRef.CAL_EXP_PALETTES.light, {
          pageBg: '#ffffff',
          headerBg: '#ffffff',
          cardBg: '#ffffff',
          cellBg: '#ffffff',
          altCellBg: '#f8f9fa',
          weekendBg: '#f3f4f6',
          outMonthBg: '#eceef2',
          border: '#d1d5db',
          gridBorder: '#d1d5db',
          headerBorder: '#9ca3af',
          divider: '#d1d5db',
          rowDivider: '#dfe2e7',
          textMain: '#17181c',
          textSub: '#4b505a',
          textMuted: '#7c828e'
        });
      }
      if (shRef.CAL_EXP_PALETTES.dark) {
        Object.assign(shRef.CAL_EXP_PALETTES.dark, {
          pageBg: '#0e0f12',
          headerBg: '#16171c',
          cardBg: '#18191e',
          cellBg: '#18191e',
          altCellBg: '#1b1d23',
          weekendBg: '#1e2027',
          outMonthBg: '#0e0f12',
          border: '#383d4b',
          gridBorder: '#383d4b',
          headerBorder: '#505769',
          divider: '#383d4b',
          rowDivider: '#2f3440',
          textMain: '#f3f4f6',
          textSub: '#c5c9d2',
          textMuted: '#8a909e'
        });
      }
    }

    const UI_NAV_LAYOUT_STORAGE_KEY = 'yukimi_ui_nav_layout_v1';
    const UI_LAYOUT_WIDTH_STORAGE_KEY = 'yukimi_ui_layout_width_v1';
    const UI_STICKY_HDR_STORAGE_KEY = 'yukimi_ui_sticky_header_v1';
    const UI_SB_AUTOCLOSE_STORAGE_KEY = 'yukimi_ui_sidebar_autoclose_v1';
    const D2_SIDEBAR_STORAGE_KEY = 'yukimi_d2_sidebar_collapsed_v1';

    function getSavedNavLayoutPref() {
      try {
        const v = localStorage.getItem(UI_NAV_LAYOUT_STORAGE_KEY);
        if (v === 'bar' || v === 'sidebar' || v === 'float' || v === 'float-bottom' || v === 'auto') return v;
      } catch (e) {}
      return 'auto';
    }

    function resolveEffectiveNavLayoutForMode(dMode, navPrefOpt) {
      const pref = navPrefOpt || getSavedNavLayoutPref();
      if (pref === 'bar' || pref === 'sidebar' || pref === 'float' || pref === 'float-bottom') return pref;
      return (dMode === '3' || dMode === '4') ? 'float' : 'bar';
    }

    function getActiveEffectiveNavLayout() {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      const cur = root ? root.getAttribute('data-nav-layout') : '';
      if (cur === 'bar' || cur === 'sidebar' || cur === 'float' || cur === 'float-bottom') return cur;
      return resolveEffectiveNavLayoutForMode(getActiveDesignMode());
    }

    function updateStickyHeaderHeightCssVar() {
      if (typeof document === 'undefined' || !document.documentElement) return;
      const root = document.documentElement;
      const hdr = document.querySelector('header.hero-gradient');
      if (!hdr) return;
      const rect = hdr.getBoundingClientRect();
      const h = Math.max(44, Math.round(rect.height));
      root.style.setProperty('--ui-sticky-hdr-h', `${h}px`);
      const isStickyOn = root.getAttribute('data-sticky-header') === 'on';
      const sbTop = isStickyOn ? h : Math.max(0, Math.round(rect.bottom));
      root.style.setProperty('--ui-sidebar-top', `${sbTop}px`);
    }

    function resizeAllActiveChartInstances() {
      const insts = (typeof chartInstances === 'object' && chartInstances) ? Object.values(chartInstances) : [];
      insts.forEach(ch => {
        if (!ch || typeof ch.resize !== 'function') return;
        if (ch.canvas && ch.canvas.closest && ch.canvas.closest('section[id^="tab-"].hidden, .hidden')) return;
        try { ch.resize(); ch.update('none'); } catch (e) {}
      });
    }

    function scheduleChartsLayoutResize() {
      updateStickyHeaderHeightCssVar();
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          updateStickyHeaderHeightCssVar();
          resizeAllActiveChartInstances();
        });
      }
      setTimeout(() => {
        updateStickyHeaderHeightCssVar();
        resizeAllActiveChartInstances();
      }, 225);
    }

    function syncDesignModeSwitchButtonsUI() {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      const mode = getActiveDesignMode();
      const navPref = getSavedNavLayoutPref();
      const effNav = getActiveEffectiveNavLayout();
      const widthPref = (root && root.getAttribute('data-layout-width')) || 'auto';
      const stickyPref = (root && root.getAttribute('data-sticky-header')) || 'auto';
      const sbAutoClose = (root && root.getAttribute('data-sidebar-autoclose')) === '1';
      const isDk = typeof isDarkMode === 'function' ? isDarkMode() : isCurrentThemeDark();
      const isStickyOn = stickyPref === 'on';

      ['1', '2', '3', '4'].forEach(m => {
        const bMain = domEl(`designModeBtn-${m}`);
        if (bMain) {
          bMain.classList.toggle('is-active', m === mode);
          bMain.setAttribute('aria-pressed', m === mode ? 'true' : 'false');
        }
        const bCard = domEl(`dfDesignBtn-${m}`);
        if (bCard) {
          bCard.classList.toggle('is-active', m === mode);
          bCard.setAttribute('aria-pressed', m === mode ? 'true' : 'false');
        }
      });

      const isFloatAny = effNav === 'float' || effNav === 'float-bottom';
      [
        ['bar', effNav === 'bar'],
        ['sidebar', effNav === 'sidebar'],
        ['float', isFloatAny]
      ].forEach(([key, active]) => {
        const btn = domEl(`dfNavBtn-${key}`);
        if (btn) {
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        }
      });

      const sbSub = domEl('dfSidebarSubOpts');
      if (sbSub) sbSub.classList.toggle('hidden', effNav !== 'sidebar');
      const flSub = domEl('dfFloatSubOpts');
      if (flSub) flSub.classList.toggle('hidden', !isFloatAny);

      const sbAuto0 = domEl('dfSbAutoBtn-0');
      const sbAuto1 = domEl('dfSbAutoBtn-1');
      if (sbAuto0) sbAuto0.classList.toggle('is-active', !sbAutoClose);
      if (sbAuto1) sbAuto1.classList.toggle('is-active', sbAutoClose);

      const flTop = domEl('dfFloatPosBtn-top');
      const flBot = domEl('dfFloatPosBtn-bottom');
      if (flTop) flTop.classList.toggle('is-active', effNav !== 'float-bottom');
      if (flBot) flBot.classList.toggle('is-active', effNav === 'float-bottom');

      ['auto', 'standard', 'wide', 'full'].forEach(w => {
        const b = domEl(`dfWidthBtn-${w}`);
        if (b) b.classList.toggle('is-active', w === widthPref);
      });

      const stOffBtn = domEl('dfStickyHdrBtn-off');
      const stOnBtn = domEl('dfStickyHdrBtn-on');
      if (stOffBtn) stOffBtn.classList.toggle('is-active', !isStickyOn);
      if (stOnBtn) stOnBtn.classList.toggle('is-active', isStickyOn);

      const thLightBtn = domEl('dfThemeBtn-light');
      const thDarkBtn = domEl('dfThemeBtn-dark');
      if (thLightBtn) thLightBtn.classList.toggle('is-active', !isDk);
      if (thDarkBtn) thDarkBtn.classList.toggle('is-active', isDk);

      const lockLbl = domEl('dfNavLockStatus');
      if (lockLbl) {
        lockLbl.textContent = navPref === 'auto' ? 'デザイン連動中' : '全デザイン共通で固定中';
      }

      const designNameMap = {
        '1': '1 · ライン（標準・6色ライン）',
        '2': '2 · モノクロ（グレー＆落ち着き色）',
        '3': '3 · グラス（グラフィカル＆グラス）',
        '4': '4 · パステル（ガーリー＆丸カード）'
      };
      const activeDesignTitle = `デザイン設定（現在：${designNameMap[mode] || designNameMap['1']}）`;
      ['uiDesignFuncBtn', 'd2SidebarDesignBtn'].forEach(tid => {
        const tBtn = domEl(tid);
        if (tBtn) tBtn.title = activeDesignTitle;
      });

      const sumBadge = domEl('uiDesignFuncSummaryBadge');
      if (sumBadge) {
        const navLabelMap = {
          bar: '上部バー',
          sidebar: '横から出る',
          float: 'フロート',
          'float-bottom': '下部フロート'
        };
        sumBadge.textContent = navLabelMap[effNav] || '上部バー';
      }
    }

    function syncChartJsAxesForDesignMode(optsArg) {
      if (typeof Chart === 'undefined' || !Chart) return;
      const onlyVis = Boolean(optsArg && optsArg.onlyVisible);
      const mode = getActiveDesignMode();
      const dk = typeof isDarkMode === 'function' ? isDarkMode() : isCurrentThemeDark();
      const tasteStamp = `${mode}_${dk ? 'd' : 'l'}`;
      const fontFam = mode === '4'
        ? '"Zen Maru Gothic", "Plus Jakarta Sans", "Noto Sans JP", sans-serif'
        : (mode === '2'
            ? '"Plus Jakarta Sans", "DM Sans", "Inter", "Noto Sans JP", sans-serif'
            : (mode === '3'
                ? '"Space Grotesk", "DM Sans", "Plus Jakarta Sans", "Noto Sans JP", "Zen Kaku Gothic New", sans-serif'
                : '"Inter", "Noto Sans JP", sans-serif'));
      const tickCol = mode === '4'
        ? (dk ? '#d9c8d2' : '#7d6873')
        : (mode === '2'
            ? (dk ? '#8a909e' : '#7c828e')
            : (mode === '3' ? (dk ? '#9ba5d6' : '#4a5484') : (dk ? '#94a3b8' : '#64748b')));
      const gridCol = mode === '4'
        ? (dk ? 'rgba(232, 175, 204, 0.14)' : 'rgba(226, 186, 202, 0.38)')
        : (mode === '2'
            ? (dk ? 'rgba(255, 255, 255, 0.065)' : 'rgba(15, 18, 24, 0.06)')
            : (mode === '3' ? (dk ? 'rgba(164, 167, 227, 0.15)' : 'rgba(37, 45, 92, 0.13)') : (dk ? 'rgba(226, 232, 240, 0.068)' : 'rgba(15, 23, 42, 0.058)')));
      const dashArr = mode === '4' ? [3, 3] : (mode === '3' ? [4, 4] : []);

      if (Chart.defaults) {
        Chart.defaults.color = tickCol;
        Chart.defaults.borderColor = gridCol;
        if (Chart.defaults.font) {
          Chart.defaults.font.family = fontFam;
        }
      }
      const instSet = new Set((typeof chartInstances === 'object' && chartInstances) ? Object.values(chartInstances).filter(Boolean) : []);
      if (Chart.instances) {
        Object.values(Chart.instances).forEach(c => { if (c) instSet.add(c); });
      }
      const singleTasteFn = typeof window.__syncSingleChartTasteForDesignMode === 'function'
        ? window.__syncSingleChartTasteForDesignMode
        : null;

      instSet.forEach(ch => {
        if (!ch || !ch.config) return;
        if (onlyVis && ch.canvas && ch.canvas.closest) {
          const hiddenTab = ch.canvas.closest('section[id^="tab-"].hidden, .hidden');
          if (hiddenTab) {
            ch.__v328DeferredDesignStamp = '';
            return;
          }
        }
        const rawCfg = ch.config._config;
        if (!rawCfg || typeof rawCfg !== 'object' || rawCfg._proxy === true) return;
        const rawOpts = (rawCfg.options && typeof rawCfg.options === 'object' && rawCfg.options._proxy !== true)
          ? rawCfg.options
          : null;
        if (rawOpts && rawOpts.scales && typeof rawOpts.scales === 'object' && rawOpts.scales._proxy !== true) {
          Object.values(rawOpts.scales).forEach(sc => {
            if (!sc || typeof sc !== 'object' || sc._proxy === true) return;
            const prevBorder = (sc.border && typeof sc.border === 'object' && sc.border._proxy !== true) ? sc.border : {};
            sc.border = { ...prevBorder, dash: dashArr };
            if (sc.grid && typeof sc.grid === 'object' && sc.grid._proxy !== true && sc.grid.display !== false) {
              sc.grid.color = gridCol;
              sc.grid.borderDash = dashArr;
            }
            if (sc.ticks && typeof sc.ticks === 'object' && sc.ticks._proxy !== true) {
              sc.ticks.color = tickCol;
              const prevFont = (sc.ticks.font && typeof sc.ticks.font === 'object' && sc.ticks.font._proxy !== true) ? sc.ticks.font : {};
              sc.ticks.font = { ...prevFont, family: fontFam };
            }
          });
        }
        // 軸・フォント更新とデータセット色・凡例更新を1パスに統合し、ch.update('none') を各表示チャートにつき1回だけ実行 (v328)
        if (singleTasteFn) {
          try { singleTasteFn(ch, true); } catch (e) {}
        }
        if (typeof ch.config.clearCache === 'function') {
          try { ch.config.clearCache(); } catch (e) {}
        }
        if (typeof ch.update === 'function') {
          try { ch.update('none'); } catch (e) {}
        }
        ch.__v328DeferredDesignStamp = tasteStamp;
      });

      if (!singleTasteFn && typeof window.__syncAllChartsTasteForDesignMode === 'function') {
        try { window.__syncAllChartsTasteForDesignMode({ onlyVisible: onlyVis }); } catch (e) {}
      }
      if (typeof window.__syncAllDoughnutHtmlLegends === 'function') {
        try { window.__syncAllDoughnutHtmlLegends(); } catch (e) {}
      }
      try { syncOverviewLineLegendChipsAndPills(); } catch (e) {}
      try { syncDesign3EditorialDom(); } catch (e) {}
    }

    window.__syncActiveTabDesignOnTabSwitch = function () {
      try {
        if (typeof window.__syncDesign2InlineColors === 'function') window.__syncDesign2InlineColors();
        if (typeof window.__syncWebRankingAndHeatmapDesign === 'function') window.__syncWebRankingAndHeatmapDesign({ skipInlineSync: true });
        resizeAllActiveChartInstances();
        syncChartJsAxesForDesignMode({ onlyVisible: true });
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            try { resizeAllActiveChartInstances(); } catch (e) {}
          });
        }
      } catch (e) {}
    };

    window.getUiDesignMode = function () {
      return getActiveDesignMode();
    };

    let _designSwitchClearRaf = 0;

    window.setUiDesignMode = function (nextMode) {
      const s = String(nextMode);
      const m = (s === '4' || s === '3' || s === '2') ? s : '1';
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      const prevMode = getActiveDesignMode();
      if (m === prevMode && root && root.getAttribute('data-design') === m) {
        syncDesignModeSwitchButtonsUI();
        return;
      }

      const prevEffNav = getActiveEffectiveNavLayout();
      let nextEffNav = prevEffNav;
      if (root) {
        // トランジションを一時無効化し、width/margin-leftの12フレーム連続リフローや2,000要素の一斉色補間によるフリーズを防止 (v333)
        root.setAttribute('data-design-switching', '1');
        root.setAttribute('data-design', m);
        nextEffNav = resolveEffectiveNavLayoutForMode(m);
        if (root.getAttribute('data-nav-layout') !== nextEffNav) {
          root.setAttribute('data-nav-layout', nextEffNav);
        }
        if (nextEffNav !== 'sidebar') {
          root.setAttribute('data-mobile-drawer', 'closed');
        }
      }
      try {
        localStorage.setItem(UI_DESIGN_STORAGE_KEY, m);
      } catch (e) {}

      captureAndSyncFlatResultThemesForDesignMode(m);
      applyCalExportPaletteForDesignMode(m);
      syncDesignModeSwitchButtonsUI();

      if (typeof window.__syncDesign2InlineColors === 'function') {
        try { window.__syncDesign2InlineColors(); } catch (e) {}
      }
      if (typeof window.__syncWebRankingAndHeatmapDesign === 'function') {
        try { window.__syncWebRankingAndHeatmapDesign({ skipInlineSync: true }); } catch (e) {}
      }
      if (typeof window.__refreshDurationModalIfOpen === 'function') {
        try { window.__refreshDurationModalIfOpen(); } catch (e) {}
      }
      if (typeof window.__refreshGroupedModalJumpBadges === 'function') {
        try { window.__refreshGroupedModalJumpBadges(); } catch (e) {}
      }
      if (typeof window.__syncDesign3NumberFlowOnModeSwitch === 'function') {
        try { window.__syncDesign3NumberFlowOnModeSwitch(m); } catch (e) {}
      }

      const layoutWidthChanged = (prevEffNav !== nextEffNav || prevMode === '3' || m === '3');
      if (layoutWidthChanged) {
        resizeAllActiveChartInstances();
      }
      syncChartJsAxesForDesignMode({ onlyVisible: true });

      const wrModal = domEl('wrappedModal');
      const isWrOpen = Boolean(wrModal && !wrModal.classList.contains('hidden'));
      if (isWrOpen) {
        syncAnnualToolbarUI();
        if (state.topPage === 'schedule') {
          const shRef = getShared();
          if (shRef && typeof shRef.renderPreview === 'function') shRef.renderPreview();
          else if (typeof window.renderCalExportPreview === 'function') window.renderCalExportPreview();
        } else {
          refreshCurrentWrappedPreview();
        }
      }

      if (_designSwitchClearRaf) cancelAnimationFrame(_designSwitchClearRaf);
      _designSwitchClearRaf = requestAnimationFrame(() => {
        _designSwitchClearRaf = 0;
        updateStickyHeaderHeightCssVar();
        if (layoutWidthChanged) {
          resizeAllActiveChartInstances();
        }
        if (root) {
          root.removeAttribute('data-design-switching');
        }
      });
    };

    window.setUiNavLayout = function (nextNav) {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      if (!root) return;
      const valid = (nextNav === 'bar' || nextNav === 'sidebar' || nextNav === 'float' || nextNav === 'float-bottom')
        ? nextNav
        : 'auto';
      try {
        localStorage.setItem(UI_NAV_LAYOUT_STORAGE_KEY, valid);
      } catch (e) {}
      const eff = resolveEffectiveNavLayoutForMode(getActiveDesignMode(), valid);
      root.setAttribute('data-nav-layout', eff);

      if (eff === 'sidebar') {
        // 横から出る式を選択した際、閉じっぱなしで迷わないようPCでは展開状態にする
        if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
          root.setAttribute('data-d2-sidebar', 'open');
          try { localStorage.removeItem(D2_SIDEBAR_STORAGE_KEY); } catch (e) {}
        }
      } else {
        root.setAttribute('data-mobile-drawer', 'closed');
      }
      syncDesignModeSwitchButtonsUI();
      scheduleChartsLayoutResize();
      positionUiDesignFuncPopover();
    };

    window.setUiSidebarAutoClose = function (flag) {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      if (!root) return;
      const on = !!flag;
      root.setAttribute('data-sidebar-autoclose', on ? '1' : '0');
      try {
        if (on) localStorage.setItem(UI_SB_AUTOCLOSE_STORAGE_KEY, '1');
        else localStorage.removeItem(UI_SB_AUTOCLOSE_STORAGE_KEY);
      } catch (e) {}
      syncDesignModeSwitchButtonsUI();
    };

    window.setUiLayoutWidth = function (wMode) {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      if (!root) return;
      const valid = (wMode === 'standard' || wMode === 'wide' || wMode === 'full') ? wMode : 'auto';
      root.setAttribute('data-layout-width', valid);
      try {
        localStorage.setItem(UI_LAYOUT_WIDTH_STORAGE_KEY, valid);
      } catch (e) {}
      syncDesignModeSwitchButtonsUI();
      scheduleChartsLayoutResize();
    };

    window.setUiStickyHeader = function (stMode) {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      if (!root) return;
      const valid = stMode === 'on' ? 'on' : 'off';
      root.setAttribute('data-sticky-header', valid);
      try {
        localStorage.setItem(UI_STICKY_HDR_STORAGE_KEY, valid);
      } catch (e) {}
      updateStickyHeaderHeightCssVar();
      syncDesignModeSwitchButtonsUI();
      scheduleChartsLayoutResize();
    };

    window.setUiThemeExplicit = function (targetTheme) {
      const wantDark = targetTheme === 'dark';
      const curDark = typeof isDarkMode === 'function' ? isDarkMode() : isCurrentThemeDark();
      if (wantDark !== curDark && typeof window.toggleThemeMode === 'function') {
        window.toggleThemeMode();
      }
      syncDesignModeSwitchButtonsUI();
    };

    window.setUiKpiVisible = function (wantVisible) {
      const sec = domEl('kpiSection');
      if (!sec) return;
      const curVisible = !sec.classList.contains('hidden');
      if (Boolean(wantVisible) !== curVisible && typeof window.toggleKpiSection === 'function') {
        window.toggleKpiSection();
      }
      syncDesignModeSwitchButtonsUI();
    };

    window.resetUiDesignAndFuncSettings = function () {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      try {
        localStorage.removeItem(UI_NAV_LAYOUT_STORAGE_KEY);
        localStorage.removeItem(UI_LAYOUT_WIDTH_STORAGE_KEY);
        localStorage.removeItem(UI_STICKY_HDR_STORAGE_KEY);
        localStorage.removeItem(UI_SB_AUTOCLOSE_STORAGE_KEY);
        localStorage.removeItem(D2_SIDEBAR_STORAGE_KEY);
      } catch (e) {}
      if (root) {
        root.setAttribute('data-layout-width', 'auto');
        root.setAttribute('data-sticky-header', 'off');
        root.setAttribute('data-sidebar-autoclose', '0');
        root.setAttribute('data-d2-sidebar', 'open');
        root.setAttribute('data-mobile-drawer', 'closed');
      }
      window.setUiKpiVisible(true);
      window.setUiDesignMode('1');
      positionUiDesignFuncPopover();
    };

    let _lastDesignTriggerEl = null;
    let _lastGuideTriggerEl = null;
    let _guidePinnedByClick = false;
    let _guideHoverCloseTimer = null;

    function resolveVisibleTriggerBtn(preferredEl, sidebarBtnId, footerBtnId) {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
      const isVisible = (el) => {
        if (!el || typeof el.getBoundingClientRect !== 'function') return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.right > 0 && r.left < vw && r.bottom > 0 && r.top < vh;
      };
      if (isVisible(preferredEl)) return preferredEl;
      const sbBtn = domEl(sidebarBtnId);
      const ftBtn = domEl(footerBtnId);
      if (getActiveEffectiveNavLayout() === 'sidebar' && isVisible(sbBtn)) return sbBtn;
      if (isVisible(ftBtn)) return ftBtn;
      if (isVisible(sbBtn)) return sbBtn;
      return preferredEl || ftBtn || sbBtn || null;
    }

    function positionFloatingBottomLeftPopover(popEl, triggerBtn) {
      if (!popEl || popEl.classList.contains('hidden')) return;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
      if (triggerBtn && typeof triggerBtn.getBoundingClientRect === 'function') {
        const rect = triggerBtn.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const popW = popEl.offsetWidth || 360;
          const popH = popEl.offsetHeight || 280;
          const leftPx = Math.max(12, Math.min(rect.left, vw - popW - 12));
          let botPx = Math.max(12, Math.round(vh - rect.top + 8));
          if (botPx + popH > vh - 12) {
            botPx = Math.max(12, vh - popH - 12);
          }
          popEl.style.left = `${Math.round(leftPx)}px`;
          popEl.style.bottom = `${botPx}px`;
          return;
        }
      }
      popEl.style.left = '16px';
      popEl.style.bottom = '48px';
    }

    function positionUiDesignFuncPopover() {
      const pop = domEl('uiDesignFuncPopover');
      const anchor = resolveVisibleTriggerBtn(_lastDesignTriggerEl, 'd2SidebarDesignBtn', 'uiDesignFuncBtn');
      positionFloatingBottomLeftPopover(pop, anchor);
    }

    function positionGuidePopover() {
      const gp = domEl('guidePopover');
      const anchor = resolveVisibleTriggerBtn(_lastGuideTriggerEl, 'd2SidebarGuideBtn', 'footerGuideBtn');
      positionFloatingBottomLeftPopover(gp, anchor);
    }

    function setGuidePopoverOpenState(nextOpen, anchorOpt, pinnedOpt) {
      const gp = domEl('guidePopover');
      if (!gp) return;
      if (_guideHoverCloseTimer) {
        clearTimeout(_guideHoverCloseTimer);
        _guideHoverCloseTimer = null;
      }
      if (anchorOpt) _lastGuideTriggerEl = anchorOpt;
      _guidePinnedByClick = nextOpen ? Boolean(pinnedOpt) : false;
      gp.classList.toggle('hidden', !nextOpen);
      ['footerGuideBtn', 'd2SidebarGuideBtn'].forEach(id => {
        const b = domEl(id);
        if (b) {
          b.classList.toggle('is-open', nextOpen);
          b.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        }
      });
      if (nextOpen) {
        window.toggleUiDesignFuncPopover(false);
        positionGuidePopover();
      }
    }

    window.toggleUiDesignFuncPopover = function (evOrForce) {
      let clickedTrigger = null;
      if (evOrForce && typeof evOrForce === 'object') {
        if (typeof evOrForce.stopPropagation === 'function') evOrForce.stopPropagation();
        if (evOrForce.currentTarget && evOrForce.currentTarget.nodeType === 1) {
          clickedTrigger = evOrForce.currentTarget;
        } else if (evOrForce.target && evOrForce.target.closest) {
          clickedTrigger = evOrForce.target.closest('#uiDesignFuncBtn, #d2SidebarDesignBtn');
        }
      }
      if (clickedTrigger) _lastDesignTriggerEl = clickedTrigger;

      const pop = domEl('uiDesignFuncPopover');
      if (!pop) return;
      const curOpen = !pop.classList.contains('hidden');
      const nextOpen = typeof evOrForce === 'boolean' ? evOrForce : !curOpen;
      pop.classList.toggle('hidden', !nextOpen);
      ['uiDesignFuncBtn', 'd2SidebarDesignBtn'].forEach(id => {
        const b = domEl(id);
        if (b) {
          b.classList.toggle('is-open', nextOpen);
          b.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        }
      });
      if (nextOpen) {
        setGuidePopoverOpenState(false, null, false);
        syncDesignModeSwitchButtonsUI();
        positionUiDesignFuncPopover();
      }
    };

    window.toggleGuidePopover = function (evOrForce) {
      let clickedTrigger = null;
      if (evOrForce && typeof evOrForce === 'object') {
        if (typeof evOrForce.stopPropagation === 'function') evOrForce.stopPropagation();
        if (evOrForce.currentTarget && evOrForce.currentTarget.nodeType === 1) {
          clickedTrigger = evOrForce.currentTarget;
        } else if (evOrForce.target && evOrForce.target.closest) {
          clickedTrigger = evOrForce.target.closest('#footerGuideBtn, #d2SidebarGuideBtn');
        }
      }
      const gp = domEl('guidePopover');
      if (!gp) return;
      if (typeof evOrForce === 'boolean') {
        setGuidePopoverOpenState(evOrForce, clickedTrigger, evOrForce);
        return;
      }
      const isHidden = gp.classList.contains('hidden');
      if (isHidden) {
        setGuidePopoverOpenState(true, clickedTrigger, true);
      } else if (!_guidePinnedByClick) {
        // ホバープレビュー表示中にクリックされた場合はピン留め状態へ移行
        _guidePinnedByClick = true;
      } else {
        setGuidePopoverOpenState(false, clickedTrigger, false);
      }
    };

    window.closeMobileNavDrawer = function () {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      if (root) root.setAttribute('data-mobile-drawer', 'closed');
    };

    window.toggleD2Sidebar = function (forceCollapse) {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      if (!root) return;
      const isNarrow = typeof window !== 'undefined' && window.innerWidth < 1024;
      if (isNarrow && getActiveEffectiveNavLayout() === 'sidebar') {
        const curOpen = root.getAttribute('data-mobile-drawer') === 'open';
        const nextOpen = typeof forceCollapse === 'boolean' ? !forceCollapse : !curOpen;
        root.setAttribute('data-mobile-drawer', nextOpen ? 'open' : 'closed');
        return;
      }
      const curCollapsed = root.getAttribute('data-d2-sidebar') === 'collapsed';
      const nextCollapsed = typeof forceCollapse === 'boolean' ? forceCollapse : !curCollapsed;
      root.setAttribute('data-d2-sidebar', nextCollapsed ? 'collapsed' : 'open');
      try {
        if (nextCollapsed) localStorage.setItem(D2_SIDEBAR_STORAGE_KEY, '1');
        else localStorage.removeItem(D2_SIDEBAR_STORAGE_KEY);
      } catch (e) {}
      scheduleChartsLayoutResize();
    };

    if (typeof window.toggleThemeMode === 'function' && !window.toggleThemeMode.__v328DesignThemeHooked) {
      const origToggleThemeD2 = window.toggleThemeMode;
      const wrappedToggleThemeD2 = function () {
        const res = origToggleThemeD2.apply(this, arguments);
        try {
          syncChartJsAxesForDesignMode();
          syncDesignModeSwitchButtonsUI();
          if (typeof window.__syncDesign2InlineColors === 'function') {
            window.__syncDesign2InlineColors();
          }
        } catch (e) {}
        return res;
      };
      wrappedToggleThemeD2.__v328DesignThemeHooked = true;
      window.toggleThemeMode = wrappedToggleThemeD2;
    }

    captureAndSyncFlatResultThemesForDesignMode(getActiveDesignMode());
    applyCalExportPaletteForDesignMode(getActiveDesignMode());
    syncDesignModeSwitchButtonsUI();

    let _calTodayFlashTimer = null;
    let _calTodayFlashUntil = 0;

    function applyCalTodayTemporaryFlash(shouldScroll) {
      const calRoot = domEl('tab-calendar');
      if (!calRoot) return false;
      const pillEl = calRoot.querySelector('.cal-today-num-pill');
      const todayCell = calRoot.querySelector('td.cal-cell-today') || (pillEl && pillEl.closest('td, th'));
      if (!todayCell) return false;

      if (shouldScroll && typeof todayCell.scrollIntoView === 'function') {
        try {
          todayCell.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        } catch (e) {
          todayCell.scrollIntoView();
        }
      }

      todayCell.classList.remove('cal-today-flash-active', 'cal-cell-today-pulse');
      void todayCell.offsetWidth;
      todayCell.classList.add('cal-today-flash-active');

      const remMs = Math.max(400, _calTodayFlashUntil - Date.now());
      if (_calTodayFlashTimer) clearTimeout(_calTodayFlashTimer);
      _calTodayFlashTimer = setTimeout(() => {
        _calTodayFlashTimer = null;
        _calTodayFlashUntil = 0;
        document.querySelectorAll('#tab-calendar .cal-today-flash-active, #tab-calendar .cal-cell-today-pulse').forEach(el => {
          el.classList.remove('cal-today-flash-active', 'cal-cell-today-pulse');
        });
      }, remMs);
      return true;
    }

    function triggerCalendarTodayJumpAndTempFlash() {
      _calTodayFlashUntil = Date.now() + 3200;
      const hitNow = applyCalTodayTemporaryFlash(true);
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          applyCalTodayTemporaryFlash(!hitNow);
        });
      }
      setTimeout(() => {
        if (Date.now() < _calTodayFlashUntil) {
          applyCalTodayTemporaryFlash(false);
        }
      }, 60);
    }

    function syncKpiToggleButtonsState() {
      const sec = domEl('kpiSection');
      if (!sec) return;
      const collapsed = sec.classList.contains('hidden');
      const chevTxt = collapsed ? '▼' : '▲';
      ['kpiToggleBtn', 'd2HdrKpiToggleBtn', 'd2SidebarKpiToggleBtn'].forEach(id => {
        const b = domEl(id);
        if (b) b.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      });
      ['kpiToggleChevron', 'd2HdrKpiChevron', 'd2SidebarKpiChevron'].forEach(id => {
        const c = domEl(id);
        if (c) c.textContent = chevTxt;
      });
      syncDesignModeSwitchButtonsUI();
    }

    function installSidebarAndKpiHighlightEnhancements() {
      updateStickyHeaderHeightCssVar();
      const hdrEl = typeof document !== 'undefined' ? document.querySelector('header.hero-gradient') : null;
      if (hdrEl && !hdrEl.__v328HdrResizeObserved && typeof ResizeObserver === 'function') {
        hdrEl.__v328HdrResizeObserved = true;
        const ro = new ResizeObserver(() => updateStickyHeaderHeightCssVar());
        ro.observe(hdrEl);
      }

      const tabNav = domEl('mainTabNav');
      if (tabNav && !tabNav.__v328NavClickBound) {
        tabNav.__v328NavClickBound = true;
        tabNav.addEventListener('click', (ev) => {
          const tabBtn = ev.target && ev.target.closest ? ev.target.closest('button[id^="tabBtn-"]') : null;
          if (!tabBtn) return;
          if (getActiveEffectiveNavLayout() !== 'sidebar') return;
          const root = document.documentElement;
          if (window.innerWidth < 1024) {
            root.setAttribute('data-mobile-drawer', 'closed');
          } else if (root.getAttribute('data-sidebar-autoclose') === '1') {
            window.toggleD2Sidebar(true);
          }
        });
      }

      const sec = domEl('kpiSection');
      if (sec && !sec.__v328KpiObserved && typeof MutationObserver === 'function') {
        sec.__v328KpiObserved = true;
        const obs = new MutationObserver(() => {
          syncKpiToggleButtonsState();
        });
        obs.observe(sec, { attributes: true, attributeFilter: ['class'] });
      }

      if (typeof window.toggleKpiSection === 'function' && !window.toggleKpiSection.__v328KpiHooked) {
        const origToggleKpi = window.toggleKpiSection;
        const wrappedToggleKpi = function () {
          const res = origToggleKpi.apply(this, arguments);
          syncKpiToggleButtonsState();
          return res;
        };
        wrappedToggleKpi.__v328KpiHooked = true;
        window.toggleKpiSection = wrappedToggleKpi;
      }

      if (typeof window.autoCalGoToToday === 'function' && !window.autoCalGoToToday.__v328TempTodayHooked) {
        const origGoToday = window.autoCalGoToToday;
        const wrappedGoToday = function () {
          const res = origGoToday.apply(this, arguments);
          triggerCalendarTodayJumpAndTempFlash();
          return res;
        };
        wrappedGoToday.__v328TempTodayHooked = true;
        window.autoCalGoToToday = wrappedGoToday;
      }

      const calBody = domEl('autoCalBodyContainer') || domEl('tab-calendar');
      if (calBody && !calBody.__v328CalTodayObserved && typeof MutationObserver === 'function') {
        calBody.__v328CalTodayObserved = true;
        let calFlashBusy = false;
        const calObs = new MutationObserver(() => {
          if (calFlashBusy) return;
          if (_calTodayFlashUntil > Date.now()) {
            const activeEl = calBody.querySelector('.cal-today-flash-active');
            if (!activeEl) {
              calFlashBusy = true;
              try { applyCalTodayTemporaryFlash(false); } finally {
                try { calObs.takeRecords(); } catch (e) {}
                calFlashBusy = false;
              }
            }
          }
        });
        calObs.observe(calBody, { childList: true, subtree: true });
      }

      // フッターおよび左サイドバーの「?」ボタンへのホバープレビュー連動 ＆「⚙ データ管理」開閉時の自動スクロール補助
      ['footerGuideBtn', 'd2SidebarGuideBtn'].forEach(gId => {
        const gBtn = domEl(gId);
        if (gBtn && !gBtn.__v328GuideHoverBound) {
          gBtn.__v328GuideHoverBound = true;
          gBtn.addEventListener('mouseenter', () => {
            if (_guideHoverCloseTimer) {
              clearTimeout(_guideHoverCloseTimer);
              _guideHoverCloseTimer = null;
            }
            const dfPop = domEl('uiDesignFuncPopover');
            if (dfPop && !dfPop.classList.contains('hidden')) return;
            const gp = domEl('guidePopover');
            if (gp && gp.classList.contains('hidden')) {
              setGuidePopoverOpenState(true, gBtn, false);
            } else if (gp && !_guidePinnedByClick) {
              _lastGuideTriggerEl = gBtn;
              positionGuidePopover();
            }
          });
          gBtn.addEventListener('mouseleave', () => {
            if (_guidePinnedByClick) return;
            if (_guideHoverCloseTimer) clearTimeout(_guideHoverCloseTimer);
            _guideHoverCloseTimer = setTimeout(() => {
              _guideHoverCloseTimer = null;
              if (!_guidePinnedByClick) setGuidePopoverOpenState(false, null, false);
            }, 170);
          });
        }
      });

      const guidePopEl = domEl('guidePopover');
      if (guidePopEl && !guidePopEl.__v328GuidePopHoverBound) {
        guidePopEl.__v328GuidePopHoverBound = true;
        guidePopEl.addEventListener('mouseenter', () => {
          if (_guideHoverCloseTimer) {
            clearTimeout(_guideHoverCloseTimer);
            _guideHoverCloseTimer = null;
          }
        });
        guidePopEl.addEventListener('mouseleave', () => {
          if (_guidePinnedByClick) return;
          if (_guideHoverCloseTimer) clearTimeout(_guideHoverCloseTimer);
          _guideHoverCloseTimer = setTimeout(() => {
            _guideHoverCloseTimer = null;
            if (!_guidePinnedByClick) setGuidePopoverOpenState(false, null, false);
          }, 170);
        });
      }

      function syncImporterPanelSingleActionButtons() {
        const imp = domEl('importerPanel');
        if (!imp) return;
        const row = domEl('importerActionBtnsRow') || imp.querySelector('.flex.flex-wrap.items-center.gap-1\.5');
        if (!row) return;

        const allBtns = Array.from(imp.querySelectorAll('button'));
        const createBtns = allBtns.filter(b => {
          const oc = String(b.getAttribute('onclick') || '');
          const tx = String(b.textContent || '').trim();
          return /\bopenCreateModal\b/.test(oc) || /新規登録/.test(tx);
        });
        const editBtns = allBtns.filter(b => {
          const oc = String(b.getAttribute('onclick') || '');
          const tx = String(b.textContent || '').trim();
          return /\bopenManageEditModal\b/.test(oc) || /データ編集/.test(tx);
        });

        // 重複している2個目以降の「新規登録」「データ編集」ボタンを自動除去
        if (createBtns.length > 1) {
          createBtns.slice(1).forEach(dup => dup.remove());
        }
        if (editBtns.length > 1) {
          editBtns.slice(1).forEach(dup => dup.remove());
        }

        // 万が一 create-entry.js 側で未挿入だった場合のみ1つずつ補完
        const resBtn = domEl('wrappedOpenBtn');
        if (createBtns.length === 0) {
          const bCreate = document.createElement('button');
          bCreate.type = 'button';
          bCreate.setAttribute('onclick', 'openCreateModal()');
          bCreate.className = 'inline-flex items-center gap-1 bg-white hover:bg-purple-50 border border-purple-200 text-purple-800 px-2.5 py-1 rounded-[3px] text-[11px] font-bold cursor-pointer';
          bCreate.title = 'データの新規登録';
          bCreate.innerHTML = '<span>＋</span><span>新規登録</span>';
          if (resBtn && resBtn.parentElement === row) {
            row.insertBefore(bCreate, resBtn.nextSibling);
          } else {
            row.insertBefore(bCreate, row.firstChild);
          }
        }
        if (editBtns.length === 0) {
          const bEdit = document.createElement('button');
          bEdit.type = 'button';
          bEdit.setAttribute('onclick', 'openManageEditModal()');
          bEdit.className = 'inline-flex items-center gap-1 bg-white hover:bg-purple-50 border border-purple-200 text-purple-800 px-2.5 py-1 rounded-[3px] text-[11px] font-bold cursor-pointer';
          bEdit.title = '既存データの検索・編集・削除';
          bEdit.innerHTML = '<span>✎</span><span>データ編集</span>';
          const curCreate = imp.querySelector('button[onclick*="openCreateModal"]');
          if (curCreate && curCreate.parentElement === row) {
            row.insertBefore(bEdit, curCreate.nextSibling);
          } else if (resBtn && resBtn.parentElement === row) {
            row.insertBefore(bEdit, resBtn.nextSibling);
          } else {
            row.insertBefore(bEdit, row.firstChild);
          }
        }

        // Result ボタンを行の先頭に配置して見つけやすく固定
        if (resBtn && resBtn.parentElement === row && row.firstElementChild !== resBtn) {
          row.insertBefore(resBtn, row.firstElementChild);
        }
      }

      syncImporterPanelSingleActionButtons();
      const impPanelEl = domEl('importerPanel');
      if (impPanelEl && !impPanelEl.__v328ImpDedupObserved && typeof MutationObserver === 'function') {
        impPanelEl.__v328ImpDedupObserved = true;
        let dedupBusy = false;
        const impObs = new MutationObserver(() => {
          if (dedupBusy) return;
          dedupBusy = true;
          try { syncImporterPanelSingleActionButtons(); } catch (e) {}
          try { impObs.takeRecords(); } catch (e) {}
          dedupBusy = false;
        });
        impObs.observe(impPanelEl, { childList: true, subtree: true });
      }

      if (typeof window.toggleImporter === 'function' && !window.toggleImporter.__v328DataManageHooked) {
        const origToggleImp = window.toggleImporter;
        const wrappedToggleImp = function () {
          syncImporterPanelSingleActionButtons();
          const res = origToggleImp.apply(this, arguments);
          syncImporterPanelSingleActionButtons();
          const imp = domEl('importerPanel');
          const dmBtn = domEl('footerDataManageBtn');
          const isOpen = Boolean(imp && !imp.classList.contains('hidden'));
          if (dmBtn) {
            dmBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          }
          if (isOpen && imp && typeof imp.scrollIntoView === 'function') {
            setTimeout(() => {
              try { imp.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
            }, 20);
          }
          return res;
        };
        wrappedToggleImp.__v328DataManageHooked = true;
        window.toggleImporter = wrappedToggleImp;
      }

      if (typeof document !== 'undefined' && !document.__v328D2SidebarKeyBound) {
        document.__v328D2SidebarKeyBound = true;
        document.addEventListener('click', (ev) => {
          const tNode = ev.target && ev.target.closest ? ev.target : null;
          const pop = domEl('uiDesignFuncPopover');
          if (pop && !pop.classList.contains('hidden')) {
            const onDesignTrigger = tNode && tNode.closest('#uiDesignFuncBtn, #d2SidebarDesignBtn');
            if (!pop.contains(ev.target) && !onDesignTrigger) {
              window.toggleUiDesignFuncPopover(false);
            }
          }
          const gp = domEl('guidePopover');
          if (gp && !gp.classList.contains('hidden')) {
            const onGuideTrigger = tNode && tNode.closest('#footerGuideBtn, #d2SidebarGuideBtn');
            if (!gp.contains(ev.target) && !onGuideTrigger) {
              setGuidePopoverOpenState(false, null, false);
            }
          }
        });
        window.addEventListener('resize', () => {
          updateStickyHeaderHeightCssVar();
          positionUiDesignFuncPopover();
          positionGuidePopover();
        });
        window.addEventListener('scroll', () => {
          if (getActiveEffectiveNavLayout() === 'sidebar') {
            updateStickyHeaderHeightCssVar();
          }
        }, { passive: true });
        document.addEventListener('keydown', (ev) => {
          if (ev.key === 'Escape') {
            const pop = domEl('uiDesignFuncPopover');
            if (pop && !pop.classList.contains('hidden')) {
              ev.preventDefault();
              window.toggleUiDesignFuncPopover(false);
              return;
            }
            const gp = domEl('guidePopover');
            if (gp && !gp.classList.contains('hidden')) {
              ev.preventDefault();
              setGuidePopoverOpenState(false, null, false);
              return;
            }
            if (document.documentElement.getAttribute('data-mobile-drawer') === 'open') {
              ev.preventDefault();
              window.closeMobileNavDrawer();
              return;
            }
          }
          if (ev.key !== '[' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
          if (getActiveEffectiveNavLayout() !== 'sidebar') return;
          const t = ev.target;
          if (t && (/^(?:INPUT|TEXTAREA|SELECT)$/i.test(t.tagName) || t.isContentEditable)) return;
          if (!domEl('wrappedModal')?.classList.contains('hidden')) return;
          if (!domEl('editModal')?.classList.contains('hidden')) return;
          if (!domEl('quickSearchModal')?.classList.contains('hidden')) return;
          ev.preventDefault();
          window.toggleD2Sidebar();
        });
      }

      syncKpiToggleButtonsState();
    }

    const initDesign2BootSync = () => {
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      if (root) {
        root.setAttribute('data-nav-layout', resolveEffectiveNavLayoutForMode(getActiveDesignMode()));
      }
      captureAndSyncFlatResultThemesForDesignMode(getActiveDesignMode());
    applyCalExportPaletteForDesignMode(getActiveDesignMode());
      syncDesignModeSwitchButtonsUI();
      syncChartJsAxesForDesignMode();
      installSidebarAndKpiHighlightEnhancements();
      if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
        if (typeof document.fonts.load === 'function') {
          try { document.fonts.load('400 24px "Allura"'); } catch (e) {}
        }
        document.fonts.ready.then(() => {
          updateStickyHeaderHeightCssVar();
          syncChartJsAxesForDesignMode();
          const wrModal = domEl('wrappedModal');
          if (wrModal && !wrModal.classList.contains('hidden') && state.topPage !== 'schedule') {
            refreshCurrentWrappedPreview();
          }
        }).catch(() => {});
      }
    };

    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', () => {
        setTimeout(restoreCalSummaryDefaultOnce, 0);
        setTimeout(syncPhrasePreviewAndCopyHooks, 0);
        setTimeout(initDesign2BootSync, 0);
      }, { once: true });
    } else {
      setTimeout(restoreCalSummaryDefaultOnce, 0);
      setTimeout(syncPhrasePreviewAndCopyHooks, 0);
      setTimeout(initDesign2BootSync, 0);
    }
  })();

  // -------------------------------------------------------------------------
  // 12) デザイン1（1 · ライン）専用マイクロインタラクション＆操作感コントローラ (v328)
  //     - ① 上部ハイライト6指標の滑らかな数値カウント遷移（MutationObserver不使用・等幅安定）
  //     - ② メインタブ下線 ＆ セグメント切替ピルのFLIPスライド追従（追加DOMゼロ）
  //     - ④ コピーボタン完了表示（✓ コピー済）＆ ドロップダウン矢印回転同期
  // -------------------------------------------------------------------------
  (function installDesign1And3MicroInteractionsController() {
    const D1_KPI_IDS = [
      'kpiStreams',
      'kpiHours',
      'kpiSinging',
      'kpiEvents',
      'kpiFullVideos',
      'kpiShortVideos'
    ];

    const D1_DROPDOWN_PAIRS = [
      ['yearFilterBtn', 'yearFilterMenu'],
      ['evTypeFilterBtn', 'evTypeFilterMenu'],
      ['logTagFilterBtn', 'logTagFilterMenu'],
      ['logTimeFilterBtn', 'logTimeFilterMenu'],
      ['slSongsTypeFilterBtn', 'slSongsTypeFilterMenu'],
      ['slLogsTypeFilterBtn', 'slLogsTypeFilterMenu'],
      ['relTypeFilterBtn', 'relTypeFilterMenu'],
      ['ytChannelFilterBtn', 'ytChannelFilterMenu'],
      ['ytKindFilterBtn', 'ytKindFilterMenu'],
      ['calExpMonthPickerBtn', 'calExpMonthPickerMenu'],
      ['calExpDisplayOptsBtn', 'calExpDisplayOptsMenu']
    ];

    const _kpiTrackMap = new Map();
    const _nfTrackMap = new Map();
    let _d1BootSettled = false;
    let _pendingSegFlipSnap = null;
    let _lastCopyBtnCandidate = null;
    let _lastCopyBtnClickedAt = 0;

    function isReducedMotionPreferred() {
      return Boolean(
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    }

    function isDesign1Or3MotionEnabled() {
      if (isReducedMotionPreferred()) return false;
      if (typeof document !== 'undefined' && document.documentElement && document.documentElement.hasAttribute('data-design-switching')) {
        return false;
      }
      return true;
    }

    function isNumberFlowCustomElementReady() {
      return Boolean(
        typeof customElements !== 'undefined' &&
        customElements.get('number-flow')
      );
    }

    function parseKpiTextSpec(rawText) {
      const clean = String(rawText == null ? '' : rawText).trim();
      const m = clean.match(/^(-?[\d,]+(?:\.\d+)?)$/);
      if (!m) return null;
      const noComma = clean.replace(/,/g, '');
      const num = Number(noComma);
      if (!Number.isFinite(num)) return null;
      const decMatch = noComma.match(/\.(\d+)$/);
      const decimals = decMatch ? decMatch[1].length : 0;
      const useComma = clean.includes(',') || Math.abs(num) >= 1000;
      return { num, decimals, useComma, raw: clean };
    }

    function formatKpiNumber(val, decimals, useComma) {
      const safe = Math.abs(val) < 1e-9 ? 0 : val;
      const fixed = decimals > 0 ? safe.toFixed(decimals) : String(Math.round(safe));
      if (!useComma) return fixed;
      const parts = fixed.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return parts.join('.');
    }

    function writeKpiTextFast(el, txt) {
      if (!el) return;
      if (el.childNodes.length === 1 && el.firstChild && el.firstChild.nodeType === 3) {
        if (el.firstChild.nodeValue !== txt) el.firstChild.nodeValue = txt;
      } else if (el.textContent !== txt) {
        el.textContent = txt;
      }
    }

    // --- ①-A デザイン2・3・4共通：jsDelivr 公式 <number-flow> Web Component 同期＆ハイドレーション (v341) ---
    function syncDesign3NumberFlowKpis(forceInstant) {
      if (typeof document === 'undefined' || !isNumberFlowCustomElementReady()) return;
      const rootEl = document.documentElement;
      const curDm = getActiveDesignMode();
      const useNf = curDm === '2' || curDm === '3' || curDm === '4';
      const isSwitchingDesign = Boolean(rootEl && rootEl.hasAttribute('data-design-switching'));
      const kpiSec = domEl('kpiSection');
      const kpiHidden = Boolean(kpiSec && kpiSec.classList.contains('hidden'));
      const shouldAnimateNow = Boolean(
        useNf &&
        !forceInstant &&
        !isSwitchingDesign &&
        _d1BootSettled &&
        !kpiHidden &&
        !isReducedMotionPreferred()
      );

      let hydratedCount = 0;
      D1_KPI_IDS.forEach(id => {
        const srcSpan = domEl(id);
        const nfEl = domEl(`nf-${id}`);
        if (!srcSpan || !nfEl || typeof nfEl.update !== 'function') return;

        const curDomTxt = String(srcSpan.textContent || '').trim();
        const parsed = parseKpiTextSpec(curDomTxt);
        if (!parsed) return;

        hydratedCount += 1;
        let nfSt = _nfTrackMap.get(id);
        const fmtSig = `${parsed.decimals}_${parsed.useComma ? 1 : 0}`;

        if (!nfSt) {
          nfSt = { hydrated: false, lastRaw: '', lastNum: NaN, fmtSig: '' };
          _nfTrackMap.set(id, nfSt);
          try {
            nfEl.locales = 'en-US';
            nfEl.respectMotionPreference = true;
            nfEl.transformTiming = { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
            nfEl.spinTiming = { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
            nfEl.opacityTiming = { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' };
          } catch (e) {}
        }

        if (nfSt.fmtSig !== fmtSig) {
          nfSt.fmtSig = fmtSig;
          try {
            nfEl.format = {
              useGrouping: parsed.useComma,
              minimumFractionDigits: parsed.decimals,
              maximumFractionDigits: parsed.decimals
            };
          } catch (e) {}
        }

        if (nfEl.getAttribute('aria-hidden') !== (useNf ? 'false' : 'true')) {
          nfEl.setAttribute('aria-hidden', useNf ? 'false' : 'true');
        }

        if (nfSt.hydrated && nfSt.lastRaw === parsed.raw && nfSt.lastNum === parsed.num) {
          return;
        }

        const runAnimated = nfSt.hydrated && shouldAnimateNow;
        nfSt.hydrated = true;
        nfSt.lastRaw = parsed.raw;
        nfSt.lastNum = parsed.num;

        try {
          nfEl.animated = runAnimated;
          nfEl.update(parsed.num);
          if (!runAnimated) {
            Promise.resolve().then(() => {
              try { nfEl.animated = true; } catch (e) {}
            });
          }
        } catch (e) {}
      });

      if (hydratedCount > 0 && rootEl && rootEl.getAttribute('data-nf-ready') !== '1') {
        rootEl.setAttribute('data-nf-ready', '1');
      }
    }

    window.__syncDesign3NumberFlowOnModeSwitch = function (nextMode) {
      const mStr = String(nextMode || '');
      if (mStr === '2' || mStr === '3' || mStr === '4') {
        syncDesign3NumberFlowKpis(true);
      }
      syncAndAnimateDesign1KpiNumbers(true);
    };

    // --- ①-B デザイン1（およびオフライン時のデザイン2・3・4フォールバック）KPI数値遷移 ---
    function syncAndAnimateDesign1KpiNumbers(forceInstant) {
      if (typeof document === 'undefined') return;
      syncDesign3NumberFlowKpis(forceInstant);

      const dm = getActiveDesignMode();
      const usingNativeNf = (dm === '2' || dm === '3' || dm === '4') && isNumberFlowCustomElementReady();
      if (usingNativeNf) return;

      const kpiSec = domEl('kpiSection');
      const kpiHidden = Boolean(kpiSec && kpiSec.classList.contains('hidden'));
      const canAnimate = !forceInstant && _d1BootSettled && !kpiHidden && !isReducedMotionPreferred();

      D1_KPI_IDS.forEach(id => {
        const el = domEl(id);
        if (!el) return;
        const curDomTxt = String(el.textContent || '').trim();
        const parsed = parseKpiTextSpec(curDomTxt);
        let st = _kpiTrackMap.get(id);

        if (!parsed) {
          if (st && st.rafId) {
            cancelAnimationFrame(st.rafId);
            st.rafId = 0;
          }
          _kpiTrackMap.set(id, {
            initialized: true,
            currentVal: 0,
            targetVal: 0,
            targetRaw: curDomTxt,
            lastFrameTxt: curDomTxt,
            rafId: 0,
            waapiAnim: null
          });
          return;
        }

        if (!st || !st.initialized) {
          _kpiTrackMap.set(id, {
            initialized: true,
            currentVal: parsed.num,
            targetVal: parsed.num,
            targetRaw: parsed.raw,
            lastFrameTxt: parsed.raw,
            rafId: 0,
            waapiAnim: null
          });
          return;
        }

        if (curDomTxt === st.lastFrameTxt || curDomTxt === st.targetRaw) {
          return;
        }

        if (st.rafId) {
          cancelAnimationFrame(st.rafId);
          st.rafId = 0;
        }

        const fromVal = Number.isFinite(st.currentVal) ? st.currentVal : parsed.num;
        const toVal = parsed.num;
        st.targetVal = toVal;
        st.targetRaw = parsed.raw;

        if (!canAnimate || Math.abs(toVal - fromVal) < 1e-6) {
          st.currentVal = toVal;
          st.lastFrameTxt = parsed.raw;
          writeKpiTextFast(el, parsed.raw);
          return;
        }

        if (typeof el.animate === 'function') {
          try {
            if (st.waapiAnim) st.waapiAnim.cancel();
            const dir = toVal >= fromVal ? 1 : -1;
            st.waapiAnim = el.animate(
              [
                { transform: `translateY(${(dir * 1.6).toFixed(1)}px)`, opacity: 0.78 },
                { transform: 'translateY(0px)', opacity: 1 }
              ],
              { duration: 250, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
          } catch (e) {}
        }

        const durMs = 320;
        const startTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const stepFrame = (nowTs) => {
          const curNow = Number.isFinite(nowTs) ? nowTs : Date.now();
          const rawT = Math.min(1, Math.max(0, (curNow - startTs) / durMs));
          const activeDm = getActiveDesignMode();
          if (rawT >= 1 || ((activeDm === '2' || activeDm === '3' || activeDm === '4') && isNumberFlowCustomElementReady())) {
            st.rafId = 0;
            st.currentVal = toVal;
            st.lastFrameTxt = parsed.raw;
            writeKpiTextFast(el, parsed.raw);
            return;
          }
          const eased = 1 - Math.pow(1 - rawT, 3.3);
          const interp = fromVal + (toVal - fromVal) * eased;
          st.currentVal = interp;
          const nextTxt = formatKpiNumber(interp, parsed.decimals, parsed.useComma);
          st.lastFrameTxt = nextTxt;
          writeKpiTextFast(el, nextTxt);
          st.rafId = requestAnimationFrame(stepFrame);
        };
        st.rafId = requestAnimationFrame(stepFrame);
      });
    }

    let _kpiSyncQueued = false;
    function scheduleDesign1KpiCheck() {
      if (_kpiSyncQueued) return;
      _kpiSyncQueued = true;
      const run = () => {
        _kpiSyncQueued = false;
        syncAndAnimateDesign1KpiNumbers(false);
      };
      if (typeof queueMicrotask === 'function') queueMicrotask(run);
      else Promise.resolve().then(run);
    }

    function installKpiSpanMutationObserver() {
      if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return;
      const kpiSec = domEl('kpiSection');
      if (!kpiSec || kpiSec.__v328NfObserved) return;
      kpiSec.__v328NfObserved = true;
      const obs = new MutationObserver((mutations) => {
        for (let i = 0; i < mutations.length; i++) {
          const t = mutations[i].target;
          const el = t && t.nodeType === 3 ? t.parentElement : t;
          if (el && el.id && D1_KPI_IDS.includes(el.id)) {
            scheduleDesign1KpiCheck();
            break;
          }
        }
      });
      D1_KPI_IDS.forEach(id => {
        const spanEl = domEl(id);
        if (spanEl) {
          obs.observe(spanEl, { childList: true, characterData: true, subtree: true });
        }
      });
    }

    // --- ② タブ ＆ セグメント切替ピルのFLIPスライド追従（デザイン1 ＆ デザイン3共通） ---
    function findActiveButtonInGroup(groupEl) {
      if (!groupEl || !groupEl.querySelector) return null;
      if (groupEl.classList.contains('nav-tabs-bar')) {
        return groupEl.querySelector(':scope > button.nav-tab-on') || groupEl.querySelector('button.nav-tab-on');
      }
      return groupEl.querySelector(':scope > button.seg-btn-on, :scope > button.seg-sm-on') ||
        groupEl.querySelector('button.seg-btn-on, button.seg-sm-on');
    }

    function snapshotGroupBeforeSwitch(groupEl) {
      if (!groupEl || !isDesign1Or3MotionEnabled()) return null;
      const activeBtn = findActiveButtonInGroup(groupEl);
      if (!activeBtn || typeof activeBtn.getBoundingClientRect !== 'function') return null;
      const rect = activeBtn.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        groupEl,
        prevBtn: activeBtn,
        rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        ts: Date.now()
      };
    }

    function playFlipGlideFromSnapshot(snap) {
      if (!snap || !snap.groupEl || !isDesign1Or3MotionEnabled()) return;
      if (Date.now() - snap.ts > 900) return;
      const nextBtn = findActiveButtonInGroup(snap.groupEl);
      if (!nextBtn || nextBtn === snap.prevBtn || typeof nextBtn.getBoundingClientRect !== 'function') return;
      const nextRect = nextBtn.getBoundingClientRect();
      if (nextRect.width <= 0 || nextRect.height <= 0) return;

      const dx = snap.rect.left - nextRect.left;
      const dy = snap.rect.top - nextRect.top;
      if (Math.abs(dx) > 1600 || Math.abs(dy) > 900) return;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;

      const sx = Math.max(0.15, Math.min(6, snap.rect.width / nextRect.width));
      const sy = Math.max(0.15, Math.min(6, snap.rect.height / nextRect.height));

      const isNavGroup = snap.groupEl.classList.contains('nav-tabs-bar');
      const effNav = getActiveEffectiveNavLayout();
      const dm = getActiveDesignMode();
      // デザイン1・2の上部バー方式(bar)は下線バー滑走（d1-tab-sliding）、それ以外（デザイン3・4全方式および全セグメントピル）はカプセル滑走（d1-pill-sliding）
      const slideClass = ((dm === '1' || dm === '2') && isNavGroup && effNav === 'bar') ? 'd1-tab-sliding' : 'd1-pill-sliding';

      if (nextBtn.__d1SlideCleanupTimer) {
        clearTimeout(nextBtn.__d1SlideCleanupTimer);
        nextBtn.__d1SlideCleanupTimer = 0;
      }
      nextBtn.classList.remove('d1-pill-sliding', 'd1-tab-sliding');
      nextBtn.style.setProperty('--d1-flip-dx', `${dx.toFixed(2)}px`);
      nextBtn.style.setProperty('--d1-flip-dy', `${dy.toFixed(2)}px`);
      nextBtn.style.setProperty('--d1-flip-sx', sx.toFixed(4));
      nextBtn.style.setProperty('--d1-flip-sy', sy.toFixed(4));
      void nextBtn.offsetWidth;
      nextBtn.classList.add(slideClass);

      const cleanUp = () => {
        if (nextBtn.__d1SlideCleanupTimer) {
          clearTimeout(nextBtn.__d1SlideCleanupTimer);
          nextBtn.__d1SlideCleanupTimer = 0;
        }
        nextBtn.classList.remove('d1-pill-sliding', 'd1-tab-sliding');
      };
      nextBtn.addEventListener('animationend', cleanUp, { once: true });
      nextBtn.__d1SlideCleanupTimer = setTimeout(cleanUp, 270);
    }

    // --- ③ コピー完了インライン表示（✓ コピー済）＆ ドロップダウン矢印回転同期（デザイン1 ＆ デザイン3共通） ---
    function flashCopyButtonSuccessForDesign1And3(btn) {
      if (!btn) return;
      if (!btn.__d1CopyOrigSaved) {
        btn.__d1CopyOrigSaved = true;
        btn.__d1CopyOrigHtml = btn.innerHTML;
        btn.__d1CopyOrigMinW = btn.style.minWidth || '';
        btn.__d1CopyWasSolid = btn.classList.contains('bg-purple-700') || btn.classList.contains('bg-purple-600') || btn.classList.contains('hdr-primary-btn') || btn.classList.contains('imp-result-btn');
      }
      if (btn.__d1CopyRestoreTimer) {
        clearTimeout(btn.__d1CopyRestoreTimer);
        btn.__d1CopyRestoreTimer = 0;
      } else {
        const w = Math.ceil(btn.getBoundingClientRect().width);
        if (w > 0) btn.style.minWidth = `${w}px`;
      }
      btn.classList.add('d1-copy-done-active');
      btn.classList.toggle('is-solid-copy-btn', Boolean(btn.__d1CopyWasSolid));
      btn.innerHTML =
        '<svg class="d1-copy-check-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 10.5 8.2 14.5 16 6"/></svg>' +
        '<span>コピー済</span>';

      btn.__d1CopyRestoreTimer = setTimeout(() => {
        btn.__d1CopyRestoreTimer = 0;
        btn.classList.remove('d1-copy-done-active', 'is-solid-copy-btn');
        if (btn.__d1CopyOrigSaved) {
          btn.innerHTML = btn.__d1CopyOrigHtml;
          btn.style.minWidth = btn.__d1CopyOrigMinW;
          btn.__d1CopyOrigSaved = false;
        }
      }, 1450);
    }

    function resolveRecentCopyButton(fnName) {
      if (
        _lastCopyBtnCandidate &&
        _lastCopyBtnCandidate.isConnected &&
        (Date.now() - _lastCopyBtnClickedAt < 1200)
      ) {
        const oc = String(_lastCopyBtnCandidate.getAttribute('onclick') || '');
        if (!fnName || oc.includes(fnName)) return _lastCopyBtnCandidate;
      }
      if (typeof document !== 'undefined' && fnName) {
        const candidates = Array.from(document.querySelectorAll(`button[onclick*="${fnName}"]`));
        const vis = candidates.find(b => b.offsetParent !== null);
        return vis || candidates[0] || null;
      }
      return null;
    }

    function syncDropdownOpenChevronStates() {
      D1_DROPDOWN_PAIRS.forEach(([btnId, menuId]) => {
        const btn = domEl(btnId);
        const menu = domEl(menuId);
        if (!btn || !menu) return;
        const isOpen = !menu.classList.contains('hidden');
        if (isOpen) {
          if (btn.getAttribute('data-dd-open') !== '1') btn.setAttribute('data-dd-open', '1');
        } else if (btn.hasAttribute('data-dd-open')) {
          btn.removeAttribute('data-dd-open');
        }
      });
    }

    function attachDesign1And3FunctionHooks() {
      [
        'renderAll',
        'renderOverviewSection',
        'renderStreamingSection',
        'renderMusicSection',
        'renderSingingSection',
        'renderEventSection',
        'renderReleaseSection',
        'renderYoutubeSection',
        'renderExplorerSection',
        'applySelectedYearSpec',
        'selectSingleTargetYear',
        'selectTargetYearAll',
        'selectCurrentTargetYearOnly',
        'toggleFairCompareMode',
        'setFairCompareMonth'
      ].forEach(fnName => {
        if (typeof window[fnName] !== 'function' || window[fnName].__v328D13KpiHooked) return;
        const orig = window[fnName];
        const wrapped = function () {
          const res = orig.apply(this, arguments);
          try { syncDesign3EditorialDom(); } catch (e) {}
          scheduleDesign1KpiCheck();
          return res;
        };
        wrapped.__v328D13KpiHooked = true;
        Object.keys(orig).forEach(k => {
          if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
        });
        window[fnName] = wrapped;
      });

      if (typeof window.switchTab === 'function' && !window.switchTab.__v328D13TabGlideHooked) {
        const origSwitch = window.switchTab;
        const wrappedSwitch = function () {
          const navBar = typeof document !== 'undefined' ? document.querySelector('#mainTabNav .nav-tabs-bar') : null;
          const snap = (_pendingSegFlipSnap && _pendingSegFlipSnap.groupEl === navBar)
            ? _pendingSegFlipSnap
            : snapshotGroupBeforeSwitch(navBar);
          _pendingSegFlipSnap = null;
          const res = origSwitch.apply(this, arguments);
          if (typeof window.__syncActiveTabDesignOnTabSwitch === 'function') {
            try { window.__syncActiveTabDesignOnTabSwitch(); } catch (e) {}
          }
          if (snap) playFlipGlideFromSnapshot(snap);
          scheduleDesign1KpiCheck();
          return res;
        };
        wrappedSwitch.__v328D13TabGlideHooked = true;
        Object.keys(origSwitch).forEach(k => {
          if (k.startsWith('__') && !(k in wrappedSwitch)) wrappedSwitch[k] = origSwitch[k];
        });
        window.switchTab = wrappedSwitch;
      }

      if (typeof window.setWrappedAnnualSheet === 'function' && !window.setWrappedAnnualSheet.__v328D13SheetGlideHooked) {
        const origSetSheet = window.setWrappedAnnualSheet;
        const wrappedSetSheet = function () {
          const sheetWrap = domEl('wrSumSheetTabsWrap');
          const snap = (_pendingSegFlipSnap && _pendingSegFlipSnap.groupEl === sheetWrap)
            ? _pendingSegFlipSnap
            : snapshotGroupBeforeSwitch(sheetWrap);
          _pendingSegFlipSnap = null;
          const res = origSetSheet.apply(this, arguments);
          if (snap) playFlipGlideFromSnapshot(snap);
          return res;
        };
        wrappedSetSheet.__v328D13SheetGlideHooked = true;
        Object.keys(origSetSheet).forEach(k => {
          if (k.startsWith('__') && !(k in wrappedSetSheet)) wrappedSetSheet[k] = origSetSheet[k];
        });
        window.setWrappedAnnualSheet = wrappedSetSheet;
      }

      [
        'copyWrappedAnnualSheetImage',
        'copyCalExportImage',
        'copyCalExportFixedPhrase',
        'copyCalExportText'
      ].forEach(fnName => {
        if (typeof window[fnName] !== 'function' || window[fnName].__v328D13CopyFeedbackHooked) return;
        const origCopy = window[fnName];
        const wrappedCopy = async function () {
          const targetBtn = resolveRecentCopyButton(fnName);
          const res = await origCopy.apply(this, arguments);
          if (targetBtn) flashCopyButtonSuccessForDesign1And3(targetBtn);
          return res;
        };
        wrappedCopy.__v328D13CopyFeedbackHooked = true;
        Object.keys(origCopy).forEach(k => {
          if (k.startsWith('__') && !(k in wrappedCopy)) wrappedCopy[k] = origCopy[k];
        });
        window[fnName] = wrappedCopy;
      });
    }

    function bindDesign1And3DocumentListeners() {
      if (typeof document === 'undefined' || document.__v328D13MicroBound) return;
      document.__v328D13MicroBound = true;

      window.addEventListener('yukimi:number-flow-ready', () => {
        syncDesign3NumberFlowKpis(true);
      });

      // rdev/liquid-glass-react 方式：デザイン3のフロート＆モーダル要素上でポインタ位置に追従する屈折スペキュラ光を更新
      let _lgRaf = 0;
      let _lgTarget = null;
      let _lgX = 0;
      let _lgY = 0;
      document.addEventListener('pointermove', (ev) => {
        if (getActiveDesignMode() !== '3' || (document.documentElement && document.documentElement.hasAttribute('data-design-switching')) || isReducedMotionPreferred()) return;
        const t = ev.target && ev.target.closest
          ? ev.target.closest('#mainTabNav, #uiDesignFuncPopover, #guidePopover, #yearFilterMenu, #evTypeFilterMenu, #logTagFilterMenu, #logTimeFilterMenu, #slSongsTypeFilterMenu, #slLogsTypeFilterMenu, #relTypeFilterMenu, #ytChannelFilterMenu, #ytKindFilterMenu, #detailModal > div, #editModal > div, #quickSearchModal .qs-modal-panel, #unusedThumbsModal .unused-thumbs-panel, #imageLightboxOverlay .lb-caption-card')
          : null;
        if (!t) return;
        _lgTarget = t;
        _lgX = ev.clientX;
        _lgY = ev.clientY;
        if (!_lgRaf) {
          _lgRaf = requestAnimationFrame(() => {
            _lgRaf = 0;
            if (!_lgTarget || !_lgTarget.isConnected) return;
            const r = _lgTarget.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
              const px = Math.max(0, Math.min(100, ((_lgX - r.left) / r.width) * 100));
              const py = Math.max(0, Math.min(100, ((_lgY - r.top) / r.height) * 100));
              _lgTarget.style.setProperty('--d3-lg-mx', `${px.toFixed(1)}%`);
              _lgTarget.style.setProperty('--d3-lg-my', `${py.toFixed(1)}%`);
            }
          });
        }
      }, { passive: true });

      document.addEventListener('pointerdown', (ev) => {
        const t = ev.target && ev.target.closest ? ev.target : null;
        if (!t) return;
        const copyBtn = t.closest('button[onclick*="copy"]');
        if (copyBtn) {
          _lastCopyBtnCandidate = copyBtn;
          _lastCopyBtnClickedAt = Date.now();
        }
        if (!isDesign1Or3MotionEnabled()) return;
        const segOrNavBtn = t.closest('.seg-wrap > button, .seg-wrap-sm > button, #mainTabNav .nav-tabs-bar > button');
        if (segOrNavBtn && segOrNavBtn.parentElement) {
          _pendingSegFlipSnap = snapshotGroupBeforeSwitch(segOrNavBtn.parentElement);
        }
      }, true);

      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          const t = ev.target && ev.target.closest ? ev.target : null;
          if (!t) return;
          const copyBtn = t.closest('button[onclick*="copy"]');
          if (copyBtn) {
            _lastCopyBtnCandidate = copyBtn;
            _lastCopyBtnClickedAt = Date.now();
          }
          if (isDesign1Or3MotionEnabled()) {
            const segOrNavBtn = t.closest('.seg-wrap > button, .seg-wrap-sm > button, #mainTabNav .nav-tabs-bar > button');
            if (segOrNavBtn && segOrNavBtn.parentElement) {
              _pendingSegFlipSnap = snapshotGroupBeforeSwitch(segOrNavBtn.parentElement);
            }
          }
        } else if (ev.key === 'Escape') {
          setTimeout(syncDropdownOpenChevronStates, 0);
        }
      }, true);

      document.addEventListener('click', () => {
        if (_pendingSegFlipSnap) {
          const snap = _pendingSegFlipSnap;
          _pendingSegFlipSnap = null;
          playFlipGlideFromSnapshot(snap);
        }
        setTimeout(syncDropdownOpenChevronStates, 0);
      }, false);
    }

    const bootDesign1And3MicroInteractions = () => {
      bindDesign1And3DocumentListeners();
      installKpiSpanMutationObserver();
      attachDesign1And3FunctionHooks();
      syncAndAnimateDesign1KpiNumbers(true);
      syncDropdownOpenChevronStates();
      setTimeout(() => {
        installKpiSpanMutationObserver();
        attachDesign1And3FunctionHooks();
        syncAndAnimateDesign1KpiNumbers(true);
        _d1BootSettled = true;
      }, 180);
    };

    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', () => setTimeout(bootDesign1And3MicroInteractions, 0), { once: true });
      } else {
        setTimeout(bootDesign1And3MicroInteractions, 0);
      }
      window.addEventListener('load', () => {
        installKpiSpanMutationObserver();
        attachDesign1And3FunctionHooks();
        syncDesign3NumberFlowKpis(true);
        if (!_d1BootSettled) {
          syncAndAnimateDesign1KpiNumbers(true);
          _d1BootSettled = true;
        }
      }, { once: true });
    }
  })();

})();
