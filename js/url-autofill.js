// =========================================================================
// URL入力支援モジュール：タイトル自動補完 ＆ 重複URL即時アラート (v180)
// - 新規登録・データ編集モーダルでのURL入力時に、既存全データから同一URL（YouTube/ニコニコ/X/ツイキャスID正規化対応）を即時照合
// - 登録済みの場合は「※このURLは既に登録されています（日付・タイトル）」をその場で通知
// - タイトル未入力時は oEmbed / 公開API から取得可能な範囲で動画・配信・投稿タイトルを自動補完
// =========================================================================
(function bindUrlAutoFillAndDuplicateAlertModule() {
  const COLLECTION_SCAN_DEFS = [
    { kind: 'stream',  colKey: 'streams',       label: 'Streaming' },
    { kind: 'full',    colKey: 'fullVideos',    label: 'Full' },
    { kind: 'short',   colKey: 'shortVideos',   label: 'Short' },
    { kind: 'youtube', colKey: 'youtubeVideos', label: 'Youtube' },
    { kind: 'event',   colKey: 'events',        label: 'Event' },
    { kind: 'release', colKey: 'releases',      label: 'Release' },
    { kind: 'record',  colKey: 'records',       label: 'Record' },
    { kind: 'notice',  colKey: 'notices',       label: 'メンテ・備考' }
  ];

  const URL_FIELD_CONFIGS = [
    { inputId: 'editFieldUrl',    alertId: 'editFieldUrlDupAlert',    allowTitleAutoFill: true },
    { inputId: 'editFieldRelUrl', alertId: 'editFieldRelUrlDupAlert', allowTitleAutoFill: true },
    { inputId: 'editFieldRecUrl', alertId: 'editFieldRecUrlDupAlert', allowTitleAutoFill: true }
  ];

  const _titleCache = new Map(); // normKey -> { title, author }
  let _titleFetchSeq = 0;
  let _dupCheckTimer = null;

  function el(id) {
    return document.getElementById(id);
  }

  function cleanOneLine(str) {
    if (typeof cleanSingleLineField === 'function') return cleanSingleLineField(str || '');
    return String(str || '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // URLをプラットフォーム横断で正規化し、表記ゆれ（youtu.be / watch?v= / shorts / クエリ違い等）を同一キーへ変換
  function normalizeUrlIdentityKey(rawUrl) {
    const raw = String(rawUrl || '').trim();
    if (!raw || !/^https?:\/\//i.test(raw)) return '';

    if (typeof extractYouTubeVideoId === 'function') {
      const ytId = extractYouTubeVideoId(raw);
      if (ytId) return `yt:${ytId}`;
    } else {
      const ym = raw.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?.*?v=|shorts\/|live\/|embed\/))([A-Za-z0-9_-]{11})/);
      if (ym) return `yt:${ym[1]}`;
    }

    if (typeof extractNicoVideoIdWithPrefix === 'function') {
      const ncId = extractNicoVideoIdWithPrefix(raw);
      if (ncId) return `nc:${ncId.toLowerCase()}`;
    } else {
      const nm = raw.match(/(?:nicovideo\.jp\/watch\/|nico\.ms\/)((?:sm|nm|so)\d+)/i);
      if (nm) return `nc:${nm[1].toLowerCase()}`;
    }

    const xm = raw.match(/(?:x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com|fixupx\.com|fixvx\.com)\/(?:[^/\s?#]+\/status|i\/status|i\/web\/status)\/(\d{10,22})/i);
    if (xm) return `x:${xm[1]}`;

    const tcm = raw.match(/twitcasting\.tv\/([^/\s?#]+)\/movie\/(\d+)/i);
    if (tcm) return `tc:${tcm[1].toLowerCase()}/${tcm[2]}`;

    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase().replace(/^www\./, '');
      const path = u.pathname.replace(/\/+$/, '') || '/';
      const keptParams = [];
      u.searchParams.forEach((val, key) => {
        if (!/^(?:utm_[a-z0-9_]+|si|s|t|feature|ref|fbclid|gclid)$/i.test(key)) {
          keptParams.push(`${key}=${val}`);
        }
      });
      keptParams.sort();
      return `url:${host}${path}${keptParams.length ? `?${keptParams.join('&')}` : ''}`;
    } catch (e) {
      return `raw:${raw.toLowerCase().replace(/\/+$/, '')}`;
    }
  }

  function getActiveEditContext() {
    if (typeof window.__createEntryBridge === 'object' && window.__createEntryBridge) {
      return window.__createEntryBridge.getContext();
    }
    return {
      modalMode: 'create',
      currentModalKind: 'stream',
      editingUid: (typeof currentEditTarget !== 'undefined' && currentEditTarget && currentEditTarget.uid) || '',
      editingKind: (typeof currentEditTarget !== 'undefined' && currentEditTarget && currentEditTarget.kind) || ''
    };
  }

  function findDuplicateEntriesByUrl(rawUrl) {
    const targetKey = normalizeUrlIdentityKey(rawUrl);
    if (!targetKey || typeof appData !== 'object' || !appData) return [];

    const ctx = getActiveEditContext();
    const selfUid = ctx.modalMode === 'edit' ? String(ctx.editingUid || '') : '';
    const selfKind = ctx.modalMode === 'edit' ? String(ctx.editingKind || '') : '';

    // 編集中の配信と同一 linkId で結ばれている分割枠は意図的なURL共有のため除外
    let selfLinkId = '';
    if (selfUid && selfKind === 'stream' && Array.isArray(appData.streams)) {
      const selfStream = appData.streams.find(s => s && s._uid === selfUid);
      if (selfStream && selfStream.linkId) selfLinkId = String(selfStream.linkId).trim();
    }

    const matches = [];
    COLLECTION_SCAN_DEFS.forEach(def => {
      const arr = Array.isArray(appData[def.colKey]) ? appData[def.colKey] : [];
      arr.forEach(item => {
        if (!item || typeof item !== 'object') return;
        if (selfUid && def.kind === selfKind && String(item._uid) === selfUid) return;
        if (selfLinkId && def.kind === 'stream' && String(item.linkId || '').trim() === selfLinkId) return;

        const itemKey = normalizeUrlIdentityKey(item.url);
        if (!itemKey || itemKey !== targetKey) return;

        let dispTitle = cleanOneLine(item.title || '(無題)');
        if (def.kind === 'release' && (!item.title || !cleanOneLine(item.title)) && Array.isArray(item.tracks) && item.tracks[0]) {
          dispTitle = cleanOneLine(item.tracks[0].title || '(無題)');
        }
        const datePart = String(item.dateStr || '').trim().split(/\s+/)[0] ||
          (item.year ? `${item.year}/${String(item.month || 1).padStart(2, '0')}/${String(item.day || 1).padStart(2, '0')}` : '日付未設定');

        matches.push({
          kind: def.kind,
          kindLabel: def.label,
          uid: String(item._uid || ''),
          datePart,
          title: dispTitle,
          sameKind: def.kind === ctx.currentModalKind
        });
      });
    });

    // 現在選択中の種別での重複を最優先で先頭に表示
    matches.sort((a, b) => (a.sameKind === b.sameKind ? 0 : (a.sameKind ? -1 : 1)));
    return matches;
  }

  function ensureAlertContainersMounted() {
    URL_FIELD_CONFIGS.forEach(cfg => {
      const inp = el(cfg.inputId);
      if (!inp || el(cfg.alertId)) return;
      const alertDiv = document.createElement('div');
      alertDiv.id = cfg.alertId;
      alertDiv.className = 'hidden mt-1.5 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50/95 text-amber-900 text-[11px] leading-snug';
      inp.insertAdjacentElement('afterend', alertDiv);

      if (!inp._urlAssistBound) {
        inp._urlAssistBound = true;
        inp.addEventListener('input', () => handleUrlFieldChanged(cfg));
        inp.addEventListener('change', () => handleUrlFieldChanged(cfg));
      }
    });

    const titleInp = el('editFieldTitle');
    if (titleInp && !titleInp._urlTitleTrackBound) {
      titleInp._urlTitleTrackBound = true;
      titleInp.addEventListener('input', () => {
        delete titleInp.dataset.autoFilledFromUrl;
      });
    }
  }

  function clearAllUrlAssistAlerts() {
    _titleFetchSeq += 1;
    URL_FIELD_CONFIGS.forEach(cfg => {
      const box = el(cfg.alertId);
      if (box) {
        box.classList.add('hidden');
        box.innerHTML = '';
      }
    });
    const titleInp = el('editFieldTitle');
    if (titleInp) delete titleInp.dataset.autoFilledFromUrl;
  }

  function renderDuplicateAlertForField(cfg, rawUrl) {
    ensureAlertContainersMounted();
    const box = el(cfg.alertId);
    if (!box) return;

    const cleanUrl = String(rawUrl || '').trim();
    if (!cleanUrl) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    const hits = findDuplicateEntriesByUrl(cleanUrl);
    if (!hits.length) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    const primary = hits[0];
    const kindPrefix = primary.sameKind ? '' : `[${escapeHtml(primary.kindLabel)}] `;
    const extraCnt = hits.length > 1 ? ` ほか${hits.length - 1}件` : '';
    const safeKind = typeof escapeJsAttr === 'function' ? escapeJsAttr(primary.kind) : primary.kind;
    const safeUid = typeof escapeJsAttr === 'function' ? escapeJsAttr(primary.uid) : primary.uid;

    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="font-bold">※このURLは既に登録されています（${kindPrefix}${escapeHtml(primary.datePart)}・${escapeHtml(primary.title)}${escapeHtml(extraCnt)}）</span>
        ${primary.uid ? `<button type="button" onclick="openEditModal('${safeKind}', '${safeUid}', false)" class="px-2 py-0.5 rounded bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0">既存データを開く</button>` : ''}
      </div>
    `;
    box.classList.remove('hidden');
  }

  // -------------------------------------------------------------------------
  // 公開エンドポイントからのタイトル取得（YouTube oEmbed / Noembed / X投稿本文）
  // -------------------------------------------------------------------------
  function extractCleanTitleFromTweetText(rawText) {
    const s = String(rawText || '').replace(/https?:\/\/t\.co\/[A-Za-z0-9]+/g, '').trim();
    const firstNonEmpty = s.split(/\r?\n/).map(ln => ln.trim()).find(Boolean) || '';
    return cleanOneLine(firstNonEmpty).slice(0, 120);
  }

  async function fetchJsonWithTimeout(url, timeoutMs = 5500) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function resolveRemoteTitleForUrl(rawUrl) {
    const normKey = normalizeUrlIdentityKey(rawUrl);
    if (!normKey) return null;
    if (_titleCache.has(normKey)) return _titleCache.get(normKey);

    // 1) YouTube: 公式 CORS 対応 oEmbed を最優先
    if (normKey.startsWith('yt:')) {
      const vidId = normKey.slice(3);
      const canonicalYt = `https://www.youtube.com/watch?v=${encodeURIComponent(vidId)}`;
      const ytData = await fetchJsonWithTimeout(`https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalYt)}&format=json`, 5000);
      if (ytData && cleanOneLine(ytData.title)) {
        const result = { title: cleanOneLine(ytData.title), author: cleanOneLine(ytData.author_name || '') };
        _titleCache.set(normKey, result);
        return result;
      }
    }

    // 2) X (Twitter): FxTwitter / VxTwitter / Syndication から投稿本文1行目を抽出
    if (normKey.startsWith('x:')) {
      const tweetId = normKey.slice(2);
      const fxData = await fetchJsonWithTimeout(`https://api.fxtwitter.com/i/status/${tweetId}`, 5000);
      const fxText = fxData && fxData.tweet && extractCleanTitleFromTweetText(fxData.tweet.text);
      if (fxText) {
        const result = { title: fxText, author: cleanOneLine((fxData.tweet.author && fxData.tweet.author.name) || '') };
        _titleCache.set(normKey, result);
        return result;
      }
      const vxData = await fetchJsonWithTimeout(`https://api.vxtwitter.com/Twitter/status/${tweetId}`, 5000);
      const vxText = vxData && extractCleanTitleFromTweetText(vxData.text);
      if (vxText) {
        const result = { title: vxText, author: cleanOneLine(vxData.user_name || '') };
        _titleCache.set(normKey, result);
        return result;
      }
      const syndToken = ((Number(tweetId) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '') || 'x';
      const syData = await fetchJsonWithTimeout(`https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&lang=ja&token=${syndToken}`, 5000);
      const syText = syData && extractCleanTitleFromTweetText(syData.text);
      if (syText) {
        const result = { title: syText, author: cleanOneLine((syData.user && syData.user.name) || '') };
        _titleCache.set(normKey, result);
        return result;
      }
    }

    // 3) 汎用 oEmbed フォールバック (Noembed: YouTube / Vimeo / SoundCloud 等)
    const noembedData = await fetchJsonWithTimeout(`https://noembed.com/embed?url=${encodeURIComponent(rawUrl)}`, 5000);
    if (noembedData && !noembedData.error && cleanOneLine(noembedData.title)) {
      const result = { title: cleanOneLine(noembedData.title), author: cleanOneLine(noembedData.author_name || '') };
      _titleCache.set(normKey, result);
      return result;
    }

    return null;
  }

  async function maybeAutoFillTitleFromUrl(cfg, rawUrl) {
    if (!cfg.allowTitleAutoFill) return;
    const ctx = getActiveEditContext();
    if (ctx.currentModalKind === 'setlist') return;

    const titleInp = el('editFieldTitle');
    if (!titleInp) return;

    const curTitle = cleanOneLine(titleInp.value);
    const canFill = !curTitle || (ctx.modalMode === 'create' && titleInp.dataset.autoFilledFromUrl === '1');
    if (!canFill) return;

    const cleanUrl = String(rawUrl || '').trim();
    if (!/^https?:\/\//i.test(cleanUrl)) return;

    const mySeq = ++_titleFetchSeq;
    const info = await resolveRemoteTitleForUrl(cleanUrl);
    if (!info || !info.title) return;

    // 待機中に別のURLへ変わった場合や、ユーザーが手動でタイトルを打ち始めた場合は上書きしない
    if (mySeq !== _titleFetchSeq) return;
    if (String(el(cfg.inputId)?.value || '').trim() !== cleanUrl) return;
    const nowTitle = cleanOneLine(titleInp.value);
    if (nowTitle && titleInp.dataset.autoFilledFromUrl !== '1') return;

    titleInp.value = info.title;
    titleInp.dataset.autoFilledFromUrl = '1';

    if (ctx.currentModalKind === 'stream' && typeof window.onEditStreamSeriesInput === 'function') {
      window.onEditStreamSeriesInput();
    }
  }

  function handleUrlFieldChanged(cfg) {
    const inp = el(cfg.inputId);
    const rawUrl = inp ? inp.value : '';
    if (_dupCheckTimer) clearTimeout(_dupCheckTimer);
    _dupCheckTimer = setTimeout(() => {
      renderDuplicateAlertForField(cfg, rawUrl);
    }, 60);
    maybeAutoFillTitleFromUrl(cfg, rawUrl);
  }

  function refreshAllVisibleUrlDuplicateAlerts() {
    ensureAlertContainersMounted();
    const ctx = getActiveEditContext();
    const activeCfg =
      ctx.currentModalKind === 'release' ? URL_FIELD_CONFIGS[1] :
      (ctx.currentModalKind === 'record' || ctx.currentModalKind === 'notice') ? URL_FIELD_CONFIGS[2] :
      URL_FIELD_CONFIGS[0];

    URL_FIELD_CONFIGS.forEach(cfg => {
      if (cfg !== activeCfg) {
        const b = el(cfg.alertId);
        if (b) { b.classList.add('hidden'); b.innerHTML = ''; }
      }
    });

    const inp = el(activeCfg.inputId);
    if (inp && String(inp.value || '').trim()) {
      renderDuplicateAlertForField(activeCfg, inp.value);
    } else {
      const b = el(activeCfg.alertId);
      if (b) { b.classList.add('hidden'); b.innerHTML = ''; }
    }
  }

  function attachModalLifecycleHooks() {
    ensureAlertContainersMounted();

    ['openCreateModal', 'switchCreateModalKind', 'openEditModal', 'saveEditModal'].forEach(fnName => {
      if (typeof window[fnName] !== 'function' || window[fnName].__urlAssistHooked) return;
      const orig = window[fnName];
      const wrapped = function () {
        if (fnName === 'openCreateModal') clearAllUrlAssistAlerts();
        const res = orig.apply(this, arguments);
        if (res && typeof res.then === 'function') {
          return res.then(val => {
            refreshAllVisibleUrlDuplicateAlerts();
            return val;
          });
        }
        refreshAllVisibleUrlDuplicateAlerts();
        return res;
      };
      wrapped.__urlAssistHooked = true;
      window[fnName] = wrapped;
    });
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachModalLifecycleHooks, { once: true });
  } else {
    attachModalLifecycleHooks();
  }
})();
