// =========================================================================
// 20. URLハッシュ連動ルーター（スマホの「戻る」操作対応 ＆ 個別リンク共有）
//     - タブ切替・インデックス(曲/コラボ/クレジット)カルテ・比較条件・カレンダー年月・リリース詳細を
//       軽量ハッシュ（#tab=explorer&song=... 等）と双方向同期
//     - モーダル / ライトボックス / Result画像 / カレンダー全画面 / 歌唱履歴ドリルダウン表示中の
//       スマホ「戻る」スワイプでサイトから離脱せず直前の状態へ段階的に復帰
//     - ?exclude=1 等の管理用パラメータを除外したクリーンな共有URLコピー機能を提供
// =========================================================================
(function () {
  const VALID_TABS = ['overview', 'calendar', 'event', 'music', 'streaming', 'singing', 'release', 'youtube', 'archive', 'explorer'];
  const _initialBootHash = String((typeof location !== 'undefined' && location.hash) || '');

  let _routerBooting = true;
  let _routerHandlingPop = false;
  let _silentPopRemaining = 0;
  let _routeChangedThisTick = false;
  let _reconcileTimer = null;
  let _lastKnownHash = _initialBootHash;
  let _pendingSampleDeepLinkHash = _initialBootHash;
  let _inFlightHostedLoadPromise = null;

  function isHiddenEl(id) {
    const node = document.getElementById(id);
    return !node || node.classList.contains('hidden');
  }

  function decodeHashPart(str) {
    try {
      return decodeURIComponent(String(str || '').replace(/\+/g, '%20'));
    } catch (e) {
      return String(str || '');
    }
  }

  function parseHashParams(rawHash) {
    const out = {};
    const h = String(rawHash || '').replace(/^#/, '').trim();
    if (!h) return out;
    h.split('&').forEach(part => {
      if (!part) return;
      const eqIdx = part.indexOf('=');
      if (eqIdx < 0) {
        const k = decodeHashPart(part).trim();
        if (k) out[k] = '1';
        return;
      }
      const k = decodeHashPart(part.slice(0, eqIdx)).trim();
      const v = decodeHashPart(part.slice(eqIdx + 1)).trim();
      if (k) out[k] = v;
    });
    return out;
  }

  function serializeHashParams(pairs) {
    const parts = [];
    (pairs || []).forEach(([k, v]) => {
      if (!k || v === undefined || v === null || v === '') return;
      parts.push(`${encodeURIComponent(String(k))}=${encodeURIComponent(String(v))}`);
    });
    return parts.length ? `#${parts.join('&')}` : '';
  }

  function buildRelativeUrlWithHash(hashStr) {
    const path = (typeof location !== 'undefined' && location.pathname) ? location.pathname : '';
    const search = (typeof location !== 'undefined' && location.search) ? location.search : '';
    return `${path}${search}${hashStr || ''}`;
  }

  function computeActiveOverlayLayers() {
    const layers = [];
    if (typeof autoCalFullscreen !== 'undefined' && autoCalFullscreen) {
      layers.push('calFs');
    }
    if (!isHiddenEl('wrappedModal')) {
      layers.push('wrapped');
    }
    if (!isHiddenEl('editModal')) {
      layers.push('edit');
    }
    if (!isHiddenEl('detailModal')) {
      layers.push('detail');
      if (
        typeof detailModalState !== 'undefined' &&
        detailModalState &&
        detailModalState.kind === 'setlist' &&
        detailModalState.opts &&
        detailModalState.opts.backToUniqueModal
      ) {
        layers.push('detailHistory');
      }
    }
    if (!isHiddenEl('imageLightboxOverlay')) {
      layers.push('lightbox');
    }
    return layers;
  }

  function getHistoryStateOverlayDepth() {
    try {
      const st = window.history && window.history.state;
      if (st && st.__yukimiRouter && typeof st.overlayDepth === 'number') {
        return Math.max(0, st.overlayDepth);
      }
    } catch (e) {}
    return 0;
  }

  function getReleaseRouteToken(rel) {
    if (!rel) return '';
    const trs = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
    const dispTitle = (trs.length === 1 && trs[0] && trs[0].title)
      ? cleanSingleLineField(trs[0].title)
      : cleanSingleLineField(rel.title || '');
    if (dispTitle) {
      const allRels = Array.isArray(appData.releases) ? appData.releases : [];
      const sameTitleCnt = allRels.filter(r => {
        if (!r) return false;
        const rTrs = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(r) : [];
        const rDisp = (rTrs.length === 1 && rTrs[0] && rTrs[0].title)
          ? cleanSingleLineField(rTrs[0].title)
          : cleanSingleLineField(r.title || '');
        return rDisp === dispTitle;
      }).length;
      if (sameTitleCnt === 1) return dispTitle;
    }
    return String(rel._uid || dispTitle || '');
  }

  function findReleaseByRouteToken(token) {
    const t = cleanSingleLineField(token || '');
    if (!t) return null;
    const allRels = Array.isArray(appData.releases) ? appData.releases : [];
    const byUid = allRels.find(r => r && String(r._uid || '') === t);
    if (byUid) return byUid;

    const normWant = t.normalize('NFKC').toLowerCase();
    const crossWant = typeof normalizeSongCrossKey === 'function' ? normalizeSongCrossKey(t) : '';

    return allRels.find(r => {
      if (!r) return false;
      const rawTitle = cleanSingleLineField(r.title || '');
      const trs = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(r) : [];
      const dispTitle = (trs.length === 1 && trs[0] && trs[0].title) ? cleanSingleLineField(trs[0].title) : rawTitle;
      if (dispTitle === t || rawTitle === t) return true;
      if (dispTitle.normalize('NFKC').toLowerCase() === normWant || rawTitle.normalize('NFKC').toLowerCase() === normWant) return true;
      if (crossWant && typeof normalizeSongCrossKey === 'function') {
        if (normalizeSongCrossKey(dispTitle) === crossWant || normalizeSongCrossKey(rawTitle) === crossWant) return true;
      }
      return false;
    }) || null;
  }

  function buildHashFromCurrentState() {
    const tab = VALID_TABS.includes(activeTab) ? activeTab : 'overview';
    const pairs = [];
    if (tab !== 'overview') {
      pairs.push(['tab', tab]);
    }

    const defStartupY = typeof resolveStartupDefaultYear === 'function'
      ? String(resolveStartupDefaultYear())
      : String(new Date().getFullYear());
    const curSelY = String(selectedYear || '');
    const usesGlobalYear =
      tab === 'overview' ||
      tab === 'event' ||
      tab === 'music' ||
      tab === 'streaming' ||
      tab === 'singing' ||
      (tab === 'release' && releasePeriodScope === 'year') ||
      (tab === 'youtube' && ytPeriodScope === 'year') ||
      (tab === 'explorer' && explorerPeriodScope === 'year');

    if (usesGlobalYear && curSelY && curSelY !== defStartupY) {
      pairs.push(['year', curSelY]);
    }

    if (tab === 'explorer') {
      if (explorerPeriodScope === 'year') {
        pairs.push(['scope', 'year']);
      }
      if (explorerMode === 'collab') {
        if (explorerSelectedPartnerName) {
          pairs.push(['collab', explorerSelectedPartnerName]);
        } else {
          pairs.push(['mode', 'collab']);
        }
        if (explorerCollabFilter && explorerCollabFilter !== 'all') {
          pairs.push(['filter', explorerCollabFilter]);
        }
      } else if (explorerMode === 'credit') {
        if (explorerSelectedCreatorName) {
          pairs.push(['credit', explorerSelectedCreatorName]);
        } else {
          pairs.push(['mode', 'credit']);
        }
        if (explorerCreditFilter && explorerCreditFilter !== 'all') {
          pairs.push(['role', explorerCreditFilter]);
        }
      } else {
        const songObj = Array.isArray(_expSongCatalogCache)
          ? _expSongCatalogCache.find(g => g && g.key === explorerSelectedSongKey)
          : null;
        const songToken = songObj ? songObj.displayTitle : explorerSelectedSongKey;
        if (songToken) {
          pairs.push(['song', songToken]);
        }
        if (explorerSongFilter && explorerSongFilter !== 'all') {
          pairs.push(['filter', explorerSongFilter]);
        }
      }
    } else if (tab === 'archive') {
      const selA = document.getElementById('cmpYearA');
      const selB = document.getElementById('cmpYearB');
      if (selA && selA.value) pairs.push(['a', selA.value]);
      if (selB && selB.value) pairs.push(['b', selB.value]);
      if (typeof archiveSelectedMetric !== 'undefined' && archiveSelectedMetric && archiveSelectedMetric !== 'hours') {
        pairs.push(['metric', archiveSelectedMetric]);
      }
      if (archiveCompareMode === 'cumulative') {
        pairs.push(['mode', 'cumulative']);
      }
      if (archiveInsightMode && archiveInsightMode !== 'pace') {
        pairs.push(['insight', archiveInsightMode]);
      }
      if (typeof ARCHIVE_STYLE_SUBMODES !== 'undefined' && typeof archiveSelectedMetric !== 'undefined') {
        const subList = ARCHIVE_STYLE_SUBMODES[archiveSelectedMetric] || [];
        const defStyle = (subList[0] && subList[0].mode) || 'time';
        if (styleShiftMode && styleShiftMode !== defStyle) {
          pairs.push(['style', styleShiftMode]);
        }
      }
      if (styleShiftUnitMode === 'percent') {
        pairs.push(['unit', 'percent']);
      }
      if (radarScaleMode === 'all') {
        pairs.push(['radar', 'all']);
      }
      if (typeof fairCompareEnabled !== 'undefined' && fairCompareEnabled) {
        pairs.push(['upto', (Number(fairCompareMonth) >= 1 && Number(fairCompareMonth) <= 11) ? String(fairCompareMonth) : 'auto']);
      }
    } else if (tab === 'calendar') {
      if (autoCalViewMode === 'year') {
        pairs.push(['y', String(autoCalYear)]);
        pairs.push(['view', 'year']);
      } else {
        pairs.push(['ym', `${autoCalYear}-${String(autoCalMonth).padStart(2, '0')}`]);
      }
    } else if (tab === 'release') {
      if (releasePeriodScope === 'all') pairs.push(['scope', 'all']);
      if (releaseViewMode && releaseViewMode !== 'card') pairs.push(['view', releaseViewMode]);
      if (releaseTypeFilter && releaseTypeFilter !== 'all') pairs.push(['type', releaseTypeFilter]);
    } else if (tab === 'youtube') {
      if (ytPeriodScope === 'year') pairs.push(['scope', 'year']);
      if (ytChannelFilter && ytChannelFilter !== 'all') {
        pairs.push(['ch', ytChannelFilter]);
        if (ytChannelFilter === 'other' && typeof ytSubExternalChannelFilter !== 'undefined' && ytSubExternalChannelFilter !== 'all') {
          pairs.push(['subch', ytSubExternalChannelFilter]);
        }
      }
      if (ytKindFilter && ytKindFilter !== 'all') pairs.push(['kind', ytKindFilter]);
    } else if (tab === 'singing') {
      if (setlistAnalyticsScope && setlistAnalyticsScope !== 'stream') pairs.push(['scope', setlistAnalyticsScope]);
      if (setlistDisplayMode && setlistDisplayMode !== 'unique') pairs.push(['mode', setlistDisplayMode]);
    } else if (tab === 'music') {
      if (musicViewMode === 'list') pairs.push(['view', 'list']);
      else if (musicGalleryScope && musicGalleryScope !== 'all') pairs.push(['scope', musicGalleryScope]);
    } else if (tab === 'streaming') {
      if (streamLogViewMode === 'list') pairs.push(['view', 'list']);
    } else if (tab === 'overview') {
      if (overviewChartMode === 'cumulative') pairs.push(['mode', 'cumulative']);
      if (typeof fairCompareEnabled !== 'undefined' && fairCompareEnabled) {
        pairs.push(['upto', (Number(fairCompareMonth) >= 1 && Number(fairCompareMonth) <= 11) ? String(fairCompareMonth) : 'auto']);
      }
    }

    // 単一リリース詳細モーダルが開いている場合は rel=... を付与（どのタブから開いた場合もリリース詳細URLとして共有可能）
    if (!isHiddenEl('detailModal') && window._activeSingleReleaseModalUid) {
      const relObj = (Array.isArray(appData.releases) ? appData.releases : []).find(r => r && r._uid === window._activeSingleReleaseModalUid);
      const relToken = getReleaseRouteToken(relObj);
      if (relToken) {
        pairs.push(['rel', relToken]);
      }
    }

    return serializeHashParams(pairs);
  }

  function writeBrowserHistory(push, customHash = null, customLayers = null) {
    if (_routerBooting || _routerHandlingPop) return;
    if (!window.history || typeof window.history.replaceState !== 'function') return;

    const nextHash = customHash !== null ? customHash : buildHashFromCurrentState();
    const layers = customLayers !== null ? customLayers : computeActiveOverlayLayers();
    const nextDepth = layers.length;
    const prevDepth = getHistoryStateOverlayDepth();
    const curLocHash = String(location.hash || '');

    const stateObj = {
      __yukimiRouter: true,
      hash: nextHash,
      overlayDepth: nextDepth,
      layers
    };
    const nextUrl = buildRelativeUrlWithHash(nextHash);

    // モーダル内ボタンから「closeDetailModal(); jumpExplorerToSong(...)」のように閉じて別画面へ遷移した場合、
    // 閉じたモーダル用の履歴エントリを新しい遷移先で置き換えることで「戻る」1回で元のタブへ戻れるようにする
    if (push && prevDepth > 0 && nextDepth === 0) {
      _routeChangedThisTick = true;
      setTimeout(() => { _routeChangedThisTick = false; }, 0);
      window.history.replaceState(stateObj, '', nextUrl);
      _lastKnownHash = nextHash;
      return;
    }

    if (push && (nextHash !== curLocHash || nextDepth !== prevDepth)) {
      _routeChangedThisTick = true;
      setTimeout(() => { _routeChangedThisTick = false; }, 0);
      window.history.pushState(stateObj, '', nextUrl);
    } else {
      window.history.replaceState(stateObj, '', nextUrl);
    }
    _lastKnownHash = nextHash;
  }

  function syncOverlayOpenedState() {
    if (_routerBooting || _routerHandlingPop) return;
    const layers = computeActiveOverlayLayers();
    const nextDepth = layers.length;
    const prevDepth = getHistoryStateOverlayDepth();
    const nextHash = buildHashFromCurrentState();
    if (nextDepth > prevDepth) {
      writeBrowserHistory(true, nextHash, layers);
    } else {
      writeBrowserHistory(false, nextHash, layers);
    }
  }

  function scheduleOverlayClosedReconcile() {
    if (_routerBooting || _routerHandlingPop) return;
    if (_reconcileTimer) clearTimeout(_reconcileTimer);
    _reconcileTimer = setTimeout(() => {
      _reconcileTimer = null;
      if (_routerBooting || _routerHandlingPop || _routeChangedThisTick) return;
      const prevDepth = getHistoryStateOverlayDepth();
      const layers = computeActiveOverlayLayers();
      const actualDepth = layers.length;
      if (prevDepth > actualDepth && window.history && typeof window.history.go === 'function') {
        const delta = actualDepth - prevDepth; // 負の整数（閉じたオーバーレイ階層分だけ履歴を戻す）
        _silentPopRemaining += 1;
        window.history.go(delta);
      } else {
        writeBrowserHistory(false, buildHashFromCurrentState(), layers);
      }
    }, 0);
  }

  // 一意曲一覧モーダル内の「← 曲一覧に戻る」ボタンから履歴同期付きで戻るためのフック
  window.__routerBackFromDetailHistory = function () {
    if (_routerHandlingPop || _routerBooting) return false;
    try {
      const st = window.history && window.history.state;
      if (st && st.__yukimiRouter && Array.isArray(st.layers) && st.layers.includes('detailHistory')) {
        window.history.back();
        return true;
      }
    } catch (e) {}
    return false;
  };

  function resolveFuzzyExplorerSelection() {
    if (explorerMode === 'song' && explorerSelectedSongKey && Array.isArray(_expSongCatalogCache) && _expSongCatalogCache.length) {
      if (!_expSongCatalogCache.some(g => g && g.key === explorerSelectedSongKey)) {
        const low = String(explorerSelectedSongKey).toLowerCase();
        const hit = _expSongCatalogCache.find(g =>
          g && (g.key.includes(low) || low.includes(g.key) || g.displayTitle.normalize('NFKC').toLowerCase().includes(low))
        );
        if (hit) {
          explorerSelectedSongKey = hit.key;
          return true;
        }
      }
    } else if (explorerMode === 'collab' && explorerSelectedPartnerName && Array.isArray(_expCollabCatalogCache) && _expCollabCatalogCache.length) {
      if (!_expCollabCatalogCache.some(c => c && c.name === explorerSelectedPartnerName)) {
        const want = explorerSelectedPartnerName.normalize('NFKC').toLowerCase();
        const hit = _expCollabCatalogCache.find(c => c && c.name.normalize('NFKC').toLowerCase() === want) ||
          _expCollabCatalogCache.find(c => c && c.name.normalize('NFKC').toLowerCase().includes(want));
        if (hit) {
          explorerSelectedPartnerName = hit.name;
          return true;
        }
      }
    } else if (explorerMode === 'credit' && explorerSelectedCreatorName && Array.isArray(_expCreditCatalogCache) && _expCreditCatalogCache.length) {
      if (!_expCreditCatalogCache.some(cr => cr && cr.name === explorerSelectedCreatorName)) {
        const want = explorerSelectedCreatorName.normalize('NFKC').toLowerCase();
        const hit = _expCreditCatalogCache.find(cr => cr && cr.name.normalize('NFKC').toLowerCase() === want) ||
          _expCreditCatalogCache.find(cr => cr && cr.name.normalize('NFKC').toLowerCase().includes(want));
        if (hit) {
          explorerSelectedCreatorName = hit.name;
          return true;
        }
      }
    }
    return false;
  }

  function applyTabDomSelectionOnly(tabId) {
    activeTab = tabId;
    VALID_TABS.forEach(t => {
      const sec = document.getElementById(`tab-${t}`);
      const btn = document.getElementById(`tabBtn-${t}`);
      if (sec) sec.classList.toggle('hidden', t !== tabId);
      if (btn) btn.className = t === tabId ? 'nav-tab-on' : 'nav-tab-off';
    });
  }

  function applyRouteFromHash(rawHash, opts = {}) {
    const isInitialBoot = !!opts.isInitialBoot;
    const fromPopState = !!opts.fromPopState;
    const targetLayers = Array.isArray(opts.targetLayers) ? opts.targetLayers : null;
    const params = parseHashParams(rawHash);

    let targetTab = params.tab || '';
    if (!targetTab) {
      if (params.song || params.collab || params.credit) targetTab = 'explorer';
      else if (params.a || params.b || params.insight || params.metric) targetTab = 'archive';
      else if (params.ym || (params.y && params.view === 'year')) targetTab = 'calendar';
      else if (params.rel) targetTab = 'release';
      else if (params.ch) targetTab = 'youtube';
    }
    if (!VALID_TABS.includes(targetTab)) targetTab = 'overview';

    // 0) 同月時点フェア比較（upto=auto | 1..11）の復元
    if (params.upto) {
      fairCompareEnabled = true;
      if (params.upto === 'auto') {
        fairCompareMonth = 0;
      } else {
        const upM = Number(params.upto);
        fairCompareMonth = (Number.isFinite(upM) && upM >= 1 && upM <= 11) ? Math.floor(upM) : 0;
      }
    } else if (fromPopState && (targetTab === 'archive' || targetTab === 'overview')) {
      fairCompareEnabled = false;
    }

    // 1) 対象年（year=...）の復元
    const availYears = typeof getAvailableYears === 'function' ? getAvailableYears() : [];
    if (params.year) {
      if (params.year === 'all') {
        selectedYear = 'all';
      } else if (typeof parseYearSpecList === 'function') {
        const ys = parseYearSpecList(params.year).filter(y => !availYears.length || availYears.includes(y));
        if (ys.length) selectedYear = ys.join(',');
      }
    } else if (fromPopState && !String(rawHash || '').replace(/^#/, '').trim()) {
      if (typeof resolveStartupDefaultYear === 'function') {
        selectedYear = String(resolveStartupDefaultYear());
      }
    }
    if (typeof refreshYearSelectors === 'function') {
      refreshYearSelectors();
    }

    // 2) 各タブ固有パラメータの復元
    let pendingRawSongParam = '';
    let pendingRawCollabParam = '';
    let pendingRawCreditParam = '';

    if (targetTab === 'explorer') {
      explorerPeriodScope = params.scope === 'year' ? 'year' : 'all';
      const sInp = document.getElementById('expSearchInput');
      const clrBtn = document.getElementById('expSearchClearBtn');
      if (sInp) sInp.value = '';
      if (clrBtn) clrBtn.classList.add('hidden');

      if (params.collab || params.mode === 'collab') {
        explorerMode = 'collab';
        explorerCollabFilter = ['all', 'video', 'stream', 'singing', 'youtube', 'event', 'release'].includes(params.filter) ? params.filter : 'all';
        explorerCollabDetailCat = 'all';
        explorerCollabCollapsedSecs.clear();
        if (params.collab) {
          pendingRawCollabParam = cleanSingleLineField(params.collab);
          explorerSelectedPartnerName = pendingRawCollabParam;
        }
      } else if (params.credit || params.mode === 'credit') {
        explorerMode = 'credit';
        explorerCreditFilter = ['all', 'music', 'illustration', 'movie', 'mix'].includes(params.role) ? params.role : 'all';
        explorerCreditDetailRole = 'all';
        explorerCreditDetailCat = 'all';
        explorerCreditCollapsedSecs.clear();
        if (params.credit) {
          pendingRawCreditParam = cleanSingleLineField(params.credit);
          explorerSelectedCreatorName = pendingRawCreditParam;
        }
      } else {
        explorerMode = 'song';
        explorerSongFilter = ['all', 'live', 'stream', 'karaoke', 'full', 'short', 'release', 'collab'].includes(params.filter) ? params.filter : 'all';
        explorerSongHistScope = 'all';
        explorerSongHistPosFilter = 'all';
        if (params.song) {
          pendingRawSongParam = cleanSingleLineField(params.song);
          explorerSelectedSongKey = typeof normalizeExplorerSongKey === 'function'
            ? normalizeExplorerSongKey(pendingRawSongParam)
            : pendingRawSongParam;
        }
      }
    } else if (targetTab === 'archive') {
      const selA = document.getElementById('cmpYearA');
      const selB = document.getElementById('cmpYearB');
      if (selA && params.a && Array.from(selA.options).some(o => o.value === String(params.a))) {
        selA.value = String(params.a);
      }
      if (selB && params.b && Array.from(selB.options).some(o => o.value === String(params.b))) {
        selB.value = String(params.b);
      }
      if (typeof ARCHIVE_METRIC_META !== 'undefined') {
        archiveSelectedMetric = (params.metric && ARCHIVE_METRIC_META[params.metric]) ? params.metric : 'hours';
      }
      archiveCompareMode = params.mode === 'cumulative' ? 'cumulative' : 'monthly';
      archiveInsightMode = (params.insight === 'records' || params.insight === 'repertoire' || params.insight === 'milestone') ? params.insight : 'pace';
      if (typeof ARCHIVE_STYLE_SUBMODES !== 'undefined' && typeof getDefaultStyleModeForCategory === 'function') {
        const subModes = (ARCHIVE_STYLE_SUBMODES[archiveSelectedMetric] || []).map(s => s.mode);
        styleShiftMode = (params.style && subModes.includes(params.style))
          ? params.style
          : getDefaultStyleModeForCategory(archiveSelectedMetric);
      }
      styleShiftUnitMode = params.unit === 'percent' ? 'percent' : 'count';
      radarScaleMode = params.radar === 'all' ? 'all' : 'pair';
    } else if (targetTab === 'calendar') {
      if (params.view === 'year') {
        autoCalViewMode = 'year';
        const yNum = Number(params.y);
        if (Number.isFinite(yNum) && yNum >= MIN_VISUAL_YEAR) autoCalYear = yNum;
      } else {
        autoCalViewMode = 'month';
        if (params.ym) {
          const m = String(params.ym).match(/^(\d{4})-(\d{1,2})$/);
          if (m) {
            const yNum = Number(m[1]);
            const mNum = Number(m[2]);
            if (yNum >= MIN_VISUAL_YEAR) autoCalYear = yNum;
            if (mNum >= 1 && mNum <= 12) autoCalMonth = mNum;
          }
        }
      }
    } else if (targetTab === 'release') {
      releasePeriodScope = (params.scope === 'all' || params.rel) ? 'all' : (params.scope === 'year' ? 'year' : releasePeriodScope);
      releaseViewMode = ['card', 'jacket', 'list'].includes(params.view) ? params.view : 'card';
      releaseTypeFilter = params.type || 'all';
    } else if (targetTab === 'youtube') {
      ytPeriodScope = params.scope === 'year' ? 'year' : 'all';
      ytChannelFilter = params.ch || 'all';
      if (typeof ytSubExternalChannelFilter !== 'undefined') {
        ytSubExternalChannelFilter = (ytChannelFilter === 'other' && params.subch) ? params.subch : 'all';
      }
      ytKindFilter = ['all', '動画', 'Teaser', 'Short'].includes(params.kind) ? params.kind : 'all';
    } else if (targetTab === 'singing') {
      setlistAnalyticsScope = ['stream', 'live_all', 'live_solo', 'live_comp', 'all'].includes(params.scope) ? params.scope : 'stream';
      setlistDisplayMode = ['unique', 'all', 'unsung'].includes(params.mode) ? params.mode : 'unique';
    } else if (targetTab === 'music') {
      musicViewMode = params.view === 'list' ? 'list' : 'gallery';
      musicGalleryScope = ['full', 'short', 'all'].includes(params.scope) ? params.scope : 'all';
    } else if (targetTab === 'streaming') {
      streamLogViewMode = params.view === 'list' ? 'list' : 'gallery';
    } else if (targetTab === 'overview') {
      overviewChartMode = params.mode === 'cumulative' ? 'cumulative' : 'compare';
    }

    if (targetTab !== 'calendar' && typeof autoCalFullscreen !== 'undefined' && autoCalFullscreen && typeof setAutoCalFullscreen === 'function') {
      setAutoCalFullscreen(false);
    }

    const prevHandling = _routerHandlingPop;
    _routerHandlingPop = true;
    try {
      applyTabDomSelectionOnly(targetTab);
      if (typeof renderAll === 'function') {
        renderAll();
      }
      if (targetTab === 'explorer') {
        // カタログ構築後に表記ゆれ・部分一致フォールバックがあれば再選択して再描画
        if (pendingRawSongParam && explorerMode === 'song' && explorerSelectedSongKey !== (typeof normalizeExplorerSongKey === 'function' ? normalizeExplorerSongKey(pendingRawSongParam) : pendingRawSongParam)) {
          explorerSelectedSongKey = typeof normalizeExplorerSongKey === 'function' ? normalizeExplorerSongKey(pendingRawSongParam) : pendingRawSongParam;
        }
        if (pendingRawCollabParam && explorerMode === 'collab') explorerSelectedPartnerName = pendingRawCollabParam;
        if (pendingRawCreditParam && explorerMode === 'credit') explorerSelectedCreatorName = pendingRawCreditParam;
        if (resolveFuzzyExplorerSelection() || pendingRawSongParam || pendingRawCollabParam || pendingRawCreditParam) {
          renderExplorerDirectoryAndDetail(false);
        }
      }
    } finally {
      _routerHandlingPop = prevHandling;
    }

    // 3) リリース個別詳細（rel=...）ディープリンクの復元
    if (params.rel) {
      const targetRel = findReleaseByRouteToken(params.rel);
      if (targetRel) {
        const shouldOpenRelModal = isInitialBoot || !fromPopState || !targetLayers || targetLayers.includes('detail');
        if (shouldOpenRelModal) {
          if (isInitialBoot && window.history && typeof window.history.replaceState === 'function') {
            // 共有リンクから直接リリース詳細モーダルを開いた場合も、スマホの「戻る」でサイト離脱せずリリース一覧へ戻れるようにベース履歴を敷く
            window._activeSingleReleaseModalUid = '';
            const baseRelHash = buildHashFromCurrentState();
            window.history.replaceState(
              { __yukimiRouter: true, hash: baseRelHash, overlayDepth: 0, layers: [] },
              '',
              buildRelativeUrlWithHash(baseRelHash)
            );
            const prevPop = _routerHandlingPop;
            _routerHandlingPop = true;
            try {
              openSingleReleaseModal(targetRel._uid);
            } finally {
              _routerHandlingPop = prevPop;
            }
            const modalHash = buildHashFromCurrentState();
            const modalLayers = computeActiveOverlayLayers();
            window.history.pushState(
              { __yukimiRouter: true, hash: modalHash, overlayDepth: modalLayers.length, layers: modalLayers },
              '',
              buildRelativeUrlWithHash(modalHash)
            );
            _lastKnownHash = modalHash;
            return;
          } else {
            const prevPop = _routerHandlingPop;
            _routerHandlingPop = true;
            try {
              openSingleReleaseModal(targetRel._uid);
            } finally {
              _routerHandlingPop = prevPop;
            }
          }
        }
      }
    }

    if (isInitialBoot) {
      const canonHash = buildHashFromCurrentState();
      const layers = computeActiveOverlayLayers();
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(
          { __yukimiRouter: true, hash: canonHash, overlayDepth: layers.length, layers },
          '',
          buildRelativeUrlWithHash(canonHash)
        );
      }
      _lastKnownHash = canonHash;
    } else {
      _lastKnownHash = String(location.hash || '');
    }
  }

  // -------------------------------------------------------------------------
  // 共有用クリーンURL生成＆クリップボードコピー（?exclude=1 や _v 等を完全除去）
  // -------------------------------------------------------------------------
  function buildCleanShareUrl(overrideHash = null) {
    const hashStr = overrideHash !== null ? overrideHash : buildHashFromCurrentState();
    try {
      const u = new URL(location.href);
      ['exclude', '_v', '_cb', 't'].forEach(k => u.searchParams.delete(k));
      u.hash = hashStr || '';
      return u.toString();
    } catch (e) {
      const base = String(location.href || '').split('#')[0].split('?')[0];
      return `${base}${hashStr || ''}`;
    }
  }

  async function copyTextToClipboardSafe(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {}
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  window.copyCurrentShareUrl = async function (contextLabel = '') {
    if (!_routerBooting && !_routerHandlingPop) {
      writeBrowserHistory(false);
    }
    const cleanUrl = buildCleanShareUrl();
    const ok = await copyTextToClipboardSafe(cleanUrl);
    if (ok) {
      showToast(contextLabel ? `🔗 ${contextLabel}の共有URLをコピーしました` : '🔗 共有用URLをコピーしました');
    } else {
      showToast('URLのコピーに失敗しました');
    }
  };

  window.copyReleaseShareUrl = async function (relUid) {
    const relObj = (Array.isArray(appData.releases) ? appData.releases : []).find(r => r && r._uid === relUid);
    const token = getReleaseRouteToken(relObj);
    const pairs = [['tab', 'release']];
    if (token) pairs.push(['rel', token]);
    const hashStr = serializeHashParams(pairs);
    const cleanUrl = buildCleanShareUrl(hashStr);
    const trs = relObj && typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(relObj) : [];
    const dispName = relObj
      ? ((trs.length === 1 && trs[0] && trs[0].title) ? cleanSingleLineField(trs[0].title) : cleanSingleLineField(relObj.title || ''))
      : '';
    const ok = await copyTextToClipboardSafe(cleanUrl);
    if (ok) {
      showToast(dispName ? `🔗 「${dispName}」の共有URLをコピーしました` : '🔗 リリースの共有URLをコピーしました');
    } else {
      showToast('URLのコピーに失敗しました');
    }
  };

  // -------------------------------------------------------------------------
  // 既存ナビゲーション関数・モーダル開閉関数への非侵襲ラッパー登録
  // -------------------------------------------------------------------------
  function wrapGlobalFn(fnName, afterHook) {
    const orig = window[fnName];
    if (typeof orig !== 'function') return;
    window[fnName] = function () {
      const res = orig.apply(this, arguments);
      if (res && typeof res.then === 'function') {
        return res.then(val => {
          try { afterHook.apply(this, arguments); } catch (e) {}
          return val;
        });
      }
      try { afterHook.apply(this, arguments); } catch (e) {}
      return res;
    };
  }

  // Hosted JSON読込Promiseを追跡（起動完了タイミングの正確な同期用）
  if (typeof window.loadHostedDefaultData === 'function') {
    const origLoadHosted = window.loadHostedDefaultData;
    window.loadHostedDefaultData = function () {
      const p = origLoadHosted.apply(this, arguments);
      _inFlightHostedLoadPromise = p;
      return p;
    };
  }

  // 1) pushState対象の主要画面遷移（タブ切替・カルテ選択・横断ジャンプ・比較年変更）
  [
    'switchTab',
    'selectExplorerItemByIdx',
    'setExplorerMode',
    'jumpExplorerToSong',
    'jumpExplorerToCollab',
    'jumpExplorerToCreator',
    'onArchiveYearPairChange'
  ].forEach(fnName => {
    wrapGlobalFn(fnName, () => {
      writeBrowserHistory(true);
    });
  });

  // 2) replaceState対象の表示条件変更（戻る履歴を汚さずに共有URLを最新状態へ更新）
  [
    'applySelectedYearSpec',
    'setExplorerPeriodScope',
    'setExplorerSubFilter',
    'selectArchiveCategory',
    'setArchiveCompareMode',
    'setArchiveInsightMode',
    'setStyleShiftMode',
    'setStyleShiftUnitMode',
    'setRadarScaleMode',
    'autoCalChangeYear',
    'autoCalChangeMonth',
    'autoCalSelectMonth',
    'autoCalDrillIntoMonth',
    'setAutoCalViewMode',
    'setReleasePeriodScope',
    'setReleaseViewMode',
    'setReleaseTypeFilter',
    'setYoutubePeriodScope',
    'setYoutubeChannelFilter',
    'setYoutubeExternalSubFilter',
    'setYoutubeKindFilter',
    'setSetlistAnalyticsScope',
    'setSetlistMode',
    'setMusicViewMode',
    'setMusicGalleryScope',
    'setStreamLogViewMode',
    'setOverviewChartMode',
    'toggleFairCompareMode',
    'setFairCompareMonth'
  ].forEach(fnName => {
    wrapGlobalFn(fnName, () => {
      writeBrowserHistory(false);
    });
  });

  // 3) オーバーレイ・モーダル開閉の履歴連動（スマホの「戻る」でモーダルのみ閉じる）
  [
    'openDetailModal',
    'openImageLightbox',
    'openWrappedModal',
    'openCreateModal',
    'openManageEditModal',
    'openEditModal'
  ].forEach(fnName => {
    wrapGlobalFn(fnName, () => {
      syncOverlayOpenedState();
    });
  });

  [
    'closeDetailModal',
    'closeImageLightbox',
    'closeWrappedModal',
    'closeEditModal'
  ].forEach(fnName => {
    wrapGlobalFn(fnName, () => {
      scheduleOverlayClosedReconcile();
    });
  });

  if (typeof window.setAutoCalFullscreen === 'function') {
    const origSetCalFs = window.setAutoCalFullscreen;
    window.setAutoCalFullscreen = function (flag) {
      const wasFs = typeof autoCalFullscreen !== 'undefined' && !!autoCalFullscreen;
      const res = origSetCalFs.apply(this, arguments);
      const nowFs = typeof autoCalFullscreen !== 'undefined' && !!autoCalFullscreen;
      if (wasFs !== nowFs) {
        if (nowFs) syncOverlayOpenedState();
        else scheduleOverlayClosedReconcile();
      }
      return res;
    };
  }

  // サンプル状態から実データ（JSON等）が手動インポートされた際、初期URLハッシュに指定があれば再適用
  ['handleFilesSelected', 'reloadHostedDefaultData'].forEach(fnName => {
    wrapGlobalFn(fnName, () => {
      if (!_routerBooting && _pendingSampleDeepLinkHash && appData && !appData.isSample) {
        const hashToReapply = _pendingSampleDeepLinkHash;
        _pendingSampleDeepLinkHash = '';
        applyRouteFromHash(hashToReapply, { isInitialBoot: true });
      }
    });
  });

  // -------------------------------------------------------------------------
  // 年間推移（overview.js）＆ Result（wrapped.js）への「同月時点（1〜N月）フェア比較」＋ Record年表バー連動
  // -------------------------------------------------------------------------
  const OV_CANVAS_IDS = new Set([
    'chartOvStreams',
    'chartOvHours',
    'chartOvSinging',
    'chartOvEvents',
    'chartOvFull',
    'chartOvShort'
  ]);
  const OV_BADGE_IDS = [
    'ovStreamsBadge',
    'ovHoursBadge',
    'ovSingingBadge',
    'ovEventsBadge',
    'ovFullBadge',
    'ovShortBadge'
  ];
  const OV_LINESTATS_IDS = [
    'ovStreamsLineStats',
    'ovHoursLineStats',
    'ovSingingLineStats',
    'ovEventsLineStats',
    'ovFullLineStats',
    'ovShortLineStats'
  ];

  if (typeof window.createChart === 'function') {
    const origCreateChart = window.createChart;
    window.createChart = function (key, canvasId, config) {
      const capM = Number(window.__ovFairCutoffMonth || 0);
      if (capM >= 1 && capM <= 11 && OV_CANVAS_IDS.has(canvasId) && config && config.data && Array.isArray(config.data.datasets)) {
        config.data.datasets.forEach(ds => {
          if (Array.isArray(ds.data)) {
            ds.data = ds.data.map((val, idx) => idx >= capM ? null : val);
          }
        });
      }
      return origCreateChart.call(this, key, canvasId, config);
    };
  }

  function renderOverviewRecordsTimelineBar(cutoffM) {
    const wrap = document.getElementById('ovRecordsTimelineWrap');
    if (!wrap) return;
    const capM = (Number(cutoffM) >= 1 && Number(cutoffM) <= 11) ? Number(cutoffM) : null;
    const selYears = typeof isAllYearsSelected === 'function' && isAllYearsSelected()
      ? (typeof getAvailableYears === 'function' ? getAvailableYears() : [])
      : (typeof getSelectedYearsList === 'function' ? getSelectedYearsList() : []);
    const showYearInChip = selYears.length !== 1;

    const allYearRecs = typeof getYearRecordMilestones === 'function' ? getYearRecordMilestones(selYears, null) : [];
    const recs = capM
      ? allYearRecs.filter(r => (Number(r.month) || 1) <= capM)
      : allYearRecs;

    if (!recs.length) {
      if (capM && allYearRecs.length > 0) {
        const spanTxt = formatFairCompareSpanBadge(capM);
        wrap.innerHTML = `<div class="ov-records-bar flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div class="flex items-center gap-2 text-slate-500">
            <span class="px-1.5 py-0.5 rounded-[2px] bg-amber-400/90 text-slate-900 font-mono text-[10px] font-black">Record</span>
            <span>選択年の <strong>${escapeHtml(spanTxt)}</strong> に該当する出来事記録はありません（通年 ${allYearRecs.length}件）</span>
          </div>
        </div>`;
      } else {
        wrap.innerHTML = '';
      }
      return;
    }

    const spanBadge = capM
      ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-100 text-purple-800 text-[10px] font-bold">${escapeHtml(formatFairCompareSpanBadge(capM))}</span>`
      : '';

    const chipsHtml = recs.map(rec => {
      const dRaw = String(rec.dateStr || '').split(' ')[0];
      const dDisp = showYearInChip ? dRaw : dRaw.replace(/^\d{4}\//, '');
      const memo = cleanSingleLineField(rec.note || '');
      return `<button type="button" onclick="openRecordDetailByUid('${escapeJsAttr(rec._uid)}')" class="rec-milestone-chip" title="${escapeHtml(`${dRaw} ${rec.title}${memo ? ` (${memo})` : ''}`)}">
        <span class="font-mono font-bold opacity-80">${escapeHtml(dDisp)}</span>
        <span class="font-bold">${escapeHtml(cleanSingleLineField(rec.title || '(無題)'))}</span>
        ${memo ? `<span class="opacity-70 text-[9.5px]">· ${escapeHtml(memo)}</span>` : ''}
      </button>`;
    }).join('');

    wrap.innerHTML = `<div class="ov-records-bar flex flex-wrap items-center gap-1.5">
      <span class="px-1.5 py-0.5 rounded-[2px] bg-amber-400/90 text-slate-900 font-mono text-[10px] font-black shrink-0">Record</span>
      ${spanBadge}
      <div class="flex flex-wrap items-center gap-1.5">${chipsHtml}</div>
    </div>`;
  }

  function patchOverviewBadgesAndChipsForCutoff(cutoffM) {
    const capM = Number(cutoffM);
    if (!capM || capM < 1 || capM >= 12) return;
    const tagTxt = capM === 1 ? '1月' : `1〜${capM}月`;

    OV_BADGE_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (!el || !el.textContent) return;
      if (!el.textContent.includes('月時点') && !el.textContent.startsWith(`[${tagTxt}]`)) {
        el.textContent = `[${tagTxt}] ${el.textContent}`;
      }
    });

    OV_LINESTATS_IDS.forEach(id => {
      const wrap = document.getElementById(id);
      if (!wrap) return;
      wrap.querySelectorAll('.ov-line-stat-chip').forEach(chip => {
        const txt = chip.textContent || '';
        const ym = txt.match(/(20\d{2})/);
        if (!ym) return;
        const yr = Number(ym[1]);
        const span = typeof computeUnifiedPeriodSpan === 'function' ? computeUnifiedPeriodSpan(String(yr), capM) : null;
        const divM = Math.max(0.1, (span && span.activeMonthsDiv) || capM);
        if (Math.abs(divM - 12) < 0.05) return;

        const rest = txt.slice(txt.indexOf(ym[1]) + 4);
        const numMatches = Array.from(rest.matchAll(/(\d+(?:,\d{3})*(?:\.\d+)?)/g));
        if (numMatches.length >= 2) {
          const totalVal = Number(numMatches[0][1].replace(/,/g, ''));
          const avgMatch = numMatches[numMatches.length - 1];
          const avgVal = Number(avgMatch[1].replace(/,/g, ''));
          if (totalVal > 0 && Math.abs(avgVal - (totalVal / 12)) <= 0.12 && Math.abs(avgVal - (totalVal / divM)) > 0.15) {
            const correctedAvg = (totalVal / divM).toFixed(1);
            const targetToken = avgMatch[0];
            const lastPos = chip.innerHTML.lastIndexOf(targetToken);
            if (lastPos >= 0) {
              chip.innerHTML = chip.innerHTML.slice(0, lastPos) + correctedAvg + chip.innerHTML.slice(lastPos + targetToken.length);
            }
          }
        }
      });
    });
  }

  if (typeof window.renderOverviewSection === 'function') {
    const origRenderOverview = window.renderOverviewSection;
    window.renderOverviewSection = function () {
      if (typeof syncFairCompareControlsUI === 'function') syncFairCompareControlsUI();
      const cutoffM = typeof getEffectiveFairCompareCutoffMonth === 'function'
        ? getEffectiveFairCompareCutoffMonth('overview')
        : null;

      renderOverviewRecordsTimelineBar(cutoffM);

      if (!cutoffM || cutoffM >= 12) {
        window.__ovFairCutoffMonth = 0;
        return origRenderOverview.apply(this, arguments);
      }

      const keysToSlice = ['streams', 'fullVideos', 'shortVideos', 'setlist', 'events', 'releases', 'youtubeVideos', 'records'];
      const savedArrays = {};
      keysToSlice.forEach(k => {
        savedArrays[k] = appData[k];
        if (Array.isArray(appData[k])) {
          appData[k] = appData[k].filter(it => !it || (Number(it.month) || 1) <= cutoffM);
        }
      });

      const origSingleDiv = window.getSingleYearMonthDivisor;
      const origActiveDiv = window.getActiveMonthDivisor;

      window.getSingleYearMonthDivisor = function (y) {
        const span = typeof computeUnifiedPeriodSpan === 'function' ? computeUnifiedPeriodSpan(String(y), cutoffM) : null;
        return Math.max(0.1, (span && span.activeMonthsDiv) || cutoffM);
      };
      window.getActiveMonthDivisor = function () {
        const ys = (typeof isAllYearsSelected === 'function' && isAllYearsSelected())
          ? (typeof getAvailableYears === 'function' ? getAvailableYears() : [new Date().getFullYear()])
          : (typeof getSelectedYearsList === 'function' ? getSelectedYearsList() : [new Date().getFullYear()]);
        const sumDiv = ys.reduce((acc, y) => {
          const sp = typeof computeUnifiedPeriodSpan === 'function' ? computeUnifiedPeriodSpan(String(y), cutoffM) : null;
          return acc + Math.max(0.1, (sp && sp.activeMonthsDiv) || cutoffM);
        }, 0);
        return Math.max(0.1, sumDiv);
      };

      window.__ovFairCutoffMonth = cutoffM;
      let res;
      try {
        res = origRenderOverview.apply(this, arguments);
      } finally {
        window.__ovFairCutoffMonth = 0;
        keysToSlice.forEach(k => { appData[k] = savedArrays[k]; });
        window.getSingleYearMonthDivisor = origSingleDiv;
        window.getActiveMonthDivisor = origActiveDiv;
      }

      patchOverviewBadgesAndChipsForCutoff(cutoffM);
      return res;
    };
  }

  if (typeof window.openWrappedModal === 'function') {
    const origOpenWrapped = window.openWrappedModal;
    window.openWrappedModal = function () {
      const res = origOpenWrapped.apply(this, arguments);
      if (typeof fairCompareEnabled !== 'undefined' && fairCompareEnabled) {
        const effM = typeof getEffectiveFairCompareCutoffMonth === 'function' ? getEffectiveFairCompareCutoffMonth() : null;
        const endSel = document.getElementById('wrappedEndMonthSelect');
        if (effM && effM >= 1 && effM <= 11 && endSel && endSel.value !== String(effM)) {
          endSel.value = String(effM);
          if (typeof window.onWrappedEndMonthChange === 'function') {
            window.onWrappedEndMonthChange();
          }
        }
      }
      return res;
    };
  }

  // -------------------------------------------------------------------------
  // ブラウザ「戻る／進む」（popstate）＆ アドレスバー手動ハッシュ変更（hashchange）＆ Escキー
  // -------------------------------------------------------------------------
  window.addEventListener('popstate', (ev) => {
    if (_silentPopRemaining > 0) {
      _silentPopRemaining -= 1;
      _lastKnownHash = String(location.hash || '');
      return;
    }
    if (_routerBooting) return;

    const st = ev && ev.state;
    const targetLayers = (st && st.__yukimiRouter && Array.isArray(st.layers)) ? st.layers : [];
    const curLayers = computeActiveOverlayLayers();

    _routerHandlingPop = true;
    try {
      // 1) 現在開いているオーバーレイのうち、遷移先履歴に含まれないものを上から順に閉じる
      if (curLayers.includes('lightbox') && !targetLayers.includes('lightbox')) {
        if (typeof closeImageLightbox === 'function') closeImageLightbox();
      }

      if (curLayers.includes('detailHistory') && !targetLayers.includes('detailHistory')) {
        if (targetLayers.includes('detail') && typeof renderUniqueSongsDetailModal === 'function') {
          renderUniqueSongsDetailModal(true);
        } else if (typeof closeDetailModal === 'function') {
          closeDetailModal();
        }
      } else if (curLayers.includes('detail') && !targetLayers.includes('detail')) {
        if (typeof closeDetailModal === 'function') closeDetailModal();
      }

      if (curLayers.includes('wrapped') && !targetLayers.includes('wrapped')) {
        if (typeof closeWrappedModal === 'function') closeWrappedModal();
      }

      if (curLayers.includes('edit') && !targetLayers.includes('edit')) {
        if (typeof closeEditModal === 'function') closeEditModal();
      }

      if (curLayers.includes('calFs') && !targetLayers.includes('calFs')) {
        if (typeof setAutoCalFullscreen === 'function') setAutoCalFullscreen(false);
      }

      // 2) ハッシュが変化している場合（タブ・カルテ・比較年・カレンダー年月などの履歴移動）は画面状態を復元
      const nowHash = String(location.hash || '');
      const expectedCurHash = buildHashFromCurrentState();
      if (nowHash !== expectedCurHash || nowHash !== _lastKnownHash) {
        applyRouteFromHash(nowHash, { fromPopState: true, targetLayers });
      } else {
        _lastKnownHash = nowHash;
      }
    } finally {
      _routerHandlingPop = false;
    }
  });

  window.addEventListener('hashchange', () => {
    if (_routerBooting || _routerHandlingPop || _silentPopRemaining > 0) return;
    const nowHash = String(location.hash || '');
    if (nowHash === _lastKnownHash) return;
    applyRouteFromHash(nowHash, { fromPopState: true, targetLayers: [] });
  });

  // PC閲覧時：Escキーでも最前面のライトボックス／詳細モーダル／Resultモーダルを閉じられるよう補助
  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (typeof autoCalFullscreen !== 'undefined' && autoCalFullscreen) return; // カレンダー全画面時は calendar.js 側で処理
    if (!isHiddenEl('imageLightboxOverlay')) {
      if (typeof closeImageLightbox === 'function') closeImageLightbox();
      return;
    }
    if (!isHiddenEl('detailModal')) {
      const st = window.history && window.history.state;
      if (st && st.__yukimiRouter && Array.isArray(st.layers) && st.layers.includes('detailHistory') && typeof returnToUniqueSongsModal === 'function') {
        returnToUniqueSongsModal();
      } else if (typeof closeDetailModal === 'function') {
        closeDetailModal();
      }
      return;
    }
    if (!isHiddenEl('wrappedModal')) {
      if (typeof closeWrappedModal === 'function') closeWrappedModal();
    }
  });

  // -------------------------------------------------------------------------
  // 起動完了後の初期URLハッシュ適用（非同期の default_data.json 読込完了を待ってから復元）
  // -------------------------------------------------------------------------
  async function finalizeRouterBoot() {
    try {
      if (_inFlightHostedLoadPromise) {
        try { await _inFlightHostedLoadPromise; } catch (e) {}
      }
    } finally {
      setTimeout(() => {
        _routerBooting = false;
        const bootHash = _initialBootHash || String(location.hash || '');
        if (bootHash && bootHash !== '#') {
          if (!appData || !appData.isSample) {
            _pendingSampleDeepLinkHash = '';
          }
          applyRouteFromHash(bootHash, { isInitialBoot: true });
        } else {
          _pendingSampleDeepLinkHash = '';
          writeBrowserHistory(false, '', []);
        }
      }, 0);
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => {
      setTimeout(finalizeRouterBoot, 0);
    });
  } else {
    setTimeout(finalizeRouterBoot, 0);
  }
})();
