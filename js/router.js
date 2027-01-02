// =========================================================================
// 20. URLハッシュ連動ルーター（スマホの「戻る」操作対応 ＆ 個別リンク共有）
//     - タブ切替・インデックス(曲/コラボ/クレジット)カルテ・比較条件・カレンダー年月・リリース詳細を
//       軽量ハッシュ（#tab=explorer&song=... 等）と双方向同期
//     - モーダル / ライトボックス / Result画像 / カレンダー全画面 / 歌唱履歴ドリルダウン表示中の
//       スマホ「戻る」スワイプでサイトから離脱せず直前の状態へ段階的に復帰
// =========================================================================
(function () {
  const VALID_TABS = ['overview', 'calendar', 'streaming', 'singing', 'event', 'music', 'release', 'youtube', 'explorer'];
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

  const HIST_METRIC_KEYS = ['hours', 'songs', 'events', 'full', 'short', 'collab'];

  function syncOverviewHistoryMetricBtnsUI() {
    const curMetric = (typeof archiveSelectedMetric !== 'undefined' && archiveSelectedMetric) ? archiveSelectedMetric : 'hours';
    HIST_METRIC_KEYS.forEach(k => {
      const btn = document.getElementById(`histMetricBtn-${k}`);
      if (btn) btn.className = k === curMetric ? 'seg-sm-on' : 'seg-sm-off';
    });
  }

  function syncOverviewSubModeUI() {
    const sub = (typeof overviewSubMode !== 'undefined' && (overviewSubMode === 'compare' || overviewSubMode === 'history'))
      ? overviewSubMode
      : 'monthly';
    if (typeof overviewSubMode !== 'undefined') overviewSubMode = sub;

    ['monthly', 'compare', 'history'].forEach(m => {
      const btn = document.getElementById(`ovSubModeBtn-${m}`);
      if (btn) btn.className = m === sub ? 'seg-btn-on' : 'seg-btn-off';
      const topCtrl = document.getElementById(`ovTopControls-${m}`);
      if (topCtrl) topCtrl.classList.toggle('hidden', m !== sub);
      const pane = document.getElementById(`ovSubPane-${m}`);
      if (pane) pane.classList.toggle('hidden', m !== sub);
    });

    syncOverviewHistoryMetricBtnsUI();
    if (typeof syncFairCompareControlsUI === 'function') {
      syncFairCompareControlsUI();
    }
  }

  window.setOverviewSubMode = function (mode) {
    const nextMode = (mode === 'compare' || mode === 'history') ? mode : 'monthly';
    if (typeof overviewSubMode !== 'undefined') overviewSubMode = nextMode;
    syncOverviewSubModeUI();
    if (typeof window.renderOverviewSection === 'function') {
      window.renderOverviewSection();
    }
  };

  window.selectOverviewHistoryCategory = function (metricKey) {
    if (typeof window.selectArchiveCategory === 'function') {
      window.selectArchiveCategory(metricKey);
    }
    syncOverviewHistoryMetricBtnsUI();
  };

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
    if (!isHiddenEl('quickSearchModal')) {
      layers.push('quickSearch');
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

  let _userExplicitlyChangedYear = false;

  // URL初回オープン時のデフォルト年を「現在の暦年（その年）」に統一（翌年以降の予定データがあっても今年を自動表示）
  function computeCurrentCalendarTargetYear() {
    if (typeof resolveCurrentCalendarDefaultYear === 'function') {
      return resolveCurrentCalendarDefaultYear();
    }
    const currentY = new Date().getFullYear();
    const avail = (typeof getAvailableYears === 'function' ? getAvailableYears() : [])
      .map(Number)
      .filter(Number.isFinite);
    if (!avail.length || avail.includes(currentY)) return currentY;
    const pastOrCur = avail.filter(y => y <= currentY);
    return pastOrCur.length > 0 ? Math.max(...pastOrCur) : Math.max(...avail);
  }

  window.resolveStartupDefaultYear = computeCurrentCalendarTargetYear;

  function syncInitialYearStateToCurrentYear(syncCalendarMonth = false) {
    const targetY = computeCurrentCalendarTargetYear();
    const targetYStr = String(targetY);
    let changed = false;
    if (String(selectedYear || '') !== targetYStr) {
      selectedYear = targetYStr;
      changed = true;
    }
    if (typeof autoCalYear !== 'undefined' && Number(autoCalYear) !== Number(targetY)) {
      autoCalYear = Number(targetY);
      changed = true;
    }
    if (syncCalendarMonth && typeof autoCalMonth !== 'undefined' && Number(targetY) === new Date().getFullYear()) {
      autoCalMonth = new Date().getMonth() + 1;
    }
    if (typeof wrappedYear !== 'undefined') {
      wrappedYear = Number(targetY);
    }
    const wrSel = document.getElementById('wrappedYearSelect');
    if (wrSel && Array.from(wrSel.options || []).some(o => o.value === targetYStr)) {
      wrSel.value = targetYStr;
    }
    return { targetY, changed };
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
    } else if (tab === 'event' && window._evTabState) {
      const evSt = window._evTabState;
      if (evSt.scope === 'all') pairs.push(['scope', 'all']);
      if (evSt.view === 'list') pairs.push(['view', 'list']);
      if (evSt.types && evSt.types.size > 0) pairs.push(['type', Array.from(evSt.types).join(',')]);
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
      if (typeof selectedReleaseTypes !== 'undefined' && selectedReleaseTypes.size > 0) {
        pairs.push(['type', Array.from(selectedReleaseTypes).join(',')]);
      } else if (releaseTypeFilter && releaseTypeFilter !== 'all') {
        pairs.push(['type', releaseTypeFilter]);
      }
    } else if (tab === 'youtube') {
      if (ytPeriodScope === 'year') pairs.push(['scope', 'year']);
      if (typeof selectedYoutubeChannels !== 'undefined' && selectedYoutubeChannels.size > 0) {
        pairs.push(['ch', Array.from(selectedYoutubeChannels).join(',')]);
        if (selectedYoutubeChannels.size === 1 && selectedYoutubeChannels.has('other') && typeof ytSubExternalChannelFilter !== 'undefined' && ytSubExternalChannelFilter !== 'all') {
          pairs.push(['subch', ytSubExternalChannelFilter]);
        }
      }
      if (typeof selectedYoutubeKinds !== 'undefined' && selectedYoutubeKinds.size > 0) {
        pairs.push(['kind', Array.from(selectedYoutubeKinds).join(',')]);
      }
      if (ytViewMode === 'list') pairs.push(['view', 'list']);
    } else if (tab === 'singing') {
      if (typeof setlistBottomFrameMode !== 'undefined' && setlistBottomFrameMode === 'logs') pairs.push(['frame', 'logs']);
      if (setlistAnalyticsScope && setlistAnalyticsScope !== 'stream') pairs.push(['scope', setlistAnalyticsScope]);
      if (setlistDisplayMode && setlistDisplayMode !== 'unique') pairs.push(['mode', setlistDisplayMode]);
      if (typeof selectedSetlistTypes !== 'undefined' && selectedSetlistTypes.size > 0) {
        pairs.push(['type', Array.from(selectedSetlistTypes).join(',')]);
      }
    } else if (tab === 'music') {
      if (musicViewMode === 'list') pairs.push(['view', 'list']);
      else if (musicGalleryScope && musicGalleryScope !== 'all') pairs.push(['scope', musicGalleryScope]);
    } else if (tab === 'streaming') {
      if (typeof streamBottomFrameMode !== 'undefined' && (streamBottomFrameMode === 'series' || streamBottomFrameMode === 'group')) {
        pairs.push(['frame', streamBottomFrameMode]);
      }
      if (streamLogViewMode === 'list') pairs.push(['view', 'list']);
    } else if (tab === 'overview') {
      const sub = (typeof overviewSubMode !== 'undefined' && (overviewSubMode === 'compare' || overviewSubMode === 'history'))
        ? overviewSubMode
        : 'monthly';
      if (sub === 'compare') {
        pairs.push(['frame', 'compare']);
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
        const curBaseMetric = (typeof archiveSelectedMetric !== 'undefined' && archiveSelectedMetric) ? archiveSelectedMetric : 'hours';
        if (archiveInsightMode && archiveInsightMode !== curBaseMetric && ['hours', 'songs', 'events', 'full', 'short', 'collab'].includes(archiveInsightMode)) {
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
        if (radarScaleMode === 'pair') {
          pairs.push(['radar', 'pair']);
        }
      } else if (sub === 'history') {
        pairs.push(['frame', 'history']);
        if (typeof archiveSelectedMetric !== 'undefined' && archiveSelectedMetric && archiveSelectedMetric !== 'hours') {
          pairs.push(['metric', archiveSelectedMetric]);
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
      } else {
        if (overviewChartMode === 'cumulative') pairs.push(['mode', 'cumulative']);
      }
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

    let requestedArchiveAlias = (params.tab === 'archive' || params.archive === '1');
    let targetTab = requestedArchiveAlias ? 'overview' : (params.tab || '');
    if (!targetTab) {
      if (params.song || params.collab || params.credit) targetTab = 'explorer';
      else if (params.frame === 'compare' || params.frame === 'history') targetTab = 'overview';
      else if (params.a || params.b || params.insight || params.metric) {
        targetTab = 'overview';
        requestedArchiveAlias = true;
      } else if (params.ym || (params.y && params.view === 'year')) targetTab = 'calendar';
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
    } else if (fromPopState && targetTab === 'overview') {
      fairCompareEnabled = false;
    }

    // 1) 対象年（year=...）の復元
    const availYears = typeof getAvailableYears === 'function' ? getAvailableYears() : [];
    if (params.year) {
      _userExplicitlyChangedYear = true;
      if (params.year === 'all') {
        selectedYear = 'all';
      } else if (typeof parseYearSpecList === 'function') {
        const ys = parseYearSpecList(params.year).filter(y => !availYears.length || availYears.includes(y));
        if (ys.length) selectedYear = ys.join(',');
      }
    } else if (isInitialBoot || (fromPopState && !String(rawHash || '').replace(/^#/, '').trim())) {
      syncInitialYearStateToCurrentYear(isInitialBoot && !params.ym && !params.y);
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
    } else if (targetTab === 'event' && window._evTabState) {
      const evSt = window._evTabState;
      evSt.scope = params.scope === 'all' ? 'all' : 'year';
      evSt.view = params.view === 'list' ? 'list' : 'gallery';
      evSt.types.clear();
      if (params.type && params.type !== 'all') {
        String(params.type).split(',').map(s => s.trim()).filter(Boolean).forEach(t => evSt.types.add(t));
      }
      if (typeof eventLogTypeFilter !== 'undefined') {
        eventLogTypeFilter = evSt.types.size === 1 ? Array.from(evSt.types)[0] : 'all';
      }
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
      if (typeof selectedReleaseTypes !== 'undefined') {
        selectedReleaseTypes.clear();
        if (params.type && params.type !== 'all') {
          String(params.type).split(',').map(s => s.trim()).filter(Boolean).forEach(t => selectedReleaseTypes.add(t));
        }
      }
      releaseTypeFilter = (params.type && params.type !== 'all' && !String(params.type).includes(',')) ? params.type : 'all';
    } else if (targetTab === 'youtube') {
      ytPeriodScope = params.scope === 'year' ? 'year' : 'all';
      if (typeof selectedYoutubeChannels !== 'undefined') {
        selectedYoutubeChannels.clear();
        if (params.ch && params.ch !== 'all') {
          String(params.ch).split(',').map(s => s.trim()).filter(Boolean).forEach(c => selectedYoutubeChannels.add(c));
        }
      }
      if (typeof ytSubExternalChannelFilter !== 'undefined') {
        const onlyOther = typeof selectedYoutubeChannels !== 'undefined' && selectedYoutubeChannels.size === 1 && selectedYoutubeChannels.has('other');
        ytSubExternalChannelFilter = (onlyOther && params.subch) ? params.subch : 'all';
      }
      if (typeof selectedYoutubeKinds !== 'undefined') {
        selectedYoutubeKinds.clear();
        if (params.kind && params.kind !== 'all') {
          String(params.kind).split(',').map(s => s.trim()).filter(Boolean).forEach(k => selectedYoutubeKinds.add(k));
        }
      }
      ytViewMode = params.view === 'list' ? 'list' : 'gallery';
    } else if (targetTab === 'singing') {
      if (typeof setlistBottomFrameMode !== 'undefined') {
        setlistBottomFrameMode = params.frame === 'logs' ? 'logs' : 'songs';
      }
      setlistAnalyticsScope = ['stream', 'live_all', 'live_solo', 'live_comp', 'all'].includes(params.scope) ? params.scope : 'stream';
      setlistDisplayMode = ['unique', 'all', 'unsung'].includes(params.mode) ? params.mode : 'unique';
      if (typeof selectedSetlistTypes !== 'undefined') {
        selectedSetlistTypes.clear();
        if (params.type && params.type !== 'all') {
          String(params.type).split(',').map(s => s.trim()).filter(Boolean).forEach(t => selectedSetlistTypes.add(t));
        }
      }
    } else if (targetTab === 'music') {
      musicViewMode = params.view === 'list' ? 'list' : 'gallery';
      musicGalleryScope = ['full', 'short', 'all'].includes(params.scope) ? params.scope : 'all';
    } else if (targetTab === 'streaming') {
      if (typeof streamBottomFrameMode !== 'undefined') {
        streamBottomFrameMode = (params.frame === 'series' || params.frame === 'group') ? params.frame : 'log';
      }
      streamLogViewMode = params.view === 'list' ? 'list' : 'gallery';
    } else if (targetTab === 'overview') {
      if (params.frame === 'history') {
        overviewSubMode = 'history';
      } else if (params.frame === 'compare' || requestedArchiveAlias) {
        overviewSubMode = 'compare';
      } else {
        overviewSubMode = 'monthly';
      }

      if (overviewSubMode === 'compare' || overviewSubMode === 'history') {
        const selA = document.getElementById('cmpYearA');
        const selB = document.getElementById('cmpYearB');
        if (selA && params.a && Array.from(selA.options).some(o => o.value === String(params.a))) {
          selA.value = String(params.a);
        }
        const effAVal = String(params.a || (selA && selA.value) || '');
        if (selB && params.b && String(params.b) !== effAVal && Array.from(selB.options).some(o => o.value === String(params.b))) {
          selB.value = String(params.b);
        }
        const legacyInsightMap = { pace: 'hours', records: 'hours', repertoire: 'songs' };
        const mappedIns = legacyInsightMap[params.insight] || params.insight || '';
        const validCatFromIns = ['hours', 'songs', 'events', 'full', 'short', 'collab'].includes(mappedIns) ? mappedIns : '';
        if (typeof ARCHIVE_METRIC_META !== 'undefined') {
          const reqMetric = params.metric || validCatFromIns || 'hours';
          archiveSelectedMetric = ARCHIVE_METRIC_META[reqMetric] ? reqMetric : 'hours';
        }
        if (overviewSubMode === 'compare') {
          archiveCompareMode = params.mode === 'cumulative' ? 'cumulative' : 'monthly';
          archiveInsightMode = (typeof archiveSelectedMetric !== 'undefined' && archiveSelectedMetric) || 'hours';
          radarScaleMode = params.radar === 'pair' ? 'pair' : 'all';
        }
        if (typeof ARCHIVE_STYLE_SUBMODES !== 'undefined' && typeof getDefaultStyleModeForCategory === 'function') {
          const subModes = (ARCHIVE_STYLE_SUBMODES[archiveSelectedMetric] || []).map(s => s.mode);
          styleShiftMode = (params.style && subModes.includes(params.style))
            ? params.style
            : getDefaultStyleModeForCategory(archiveSelectedMetric);
        }
        styleShiftUnitMode = params.unit === 'percent' ? 'percent' : 'count';
      } else {
        overviewChartMode = params.mode === 'cumulative' ? 'cumulative' : 'compare';
      }
      syncOverviewSubModeUI();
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
      if (targetTab === 'overview' && overviewSubMode === 'compare' && (params.a || params.b)) {
        const selA = document.getElementById('cmpYearA');
        const selB = document.getElementById('cmpYearB');
        let pairAdjusted = false;
        if (selA && params.a && selA.value !== String(params.a) && Array.from(selA.options).some(o => o.value === String(params.a))) {
          selA.value = String(params.a);
          pairAdjusted = true;
        }
        const effAVal2 = String(params.a || (selA && selA.value) || '');
        if (selB && params.b && String(params.b) !== effAVal2 && selB.value !== String(params.b) && Array.from(selB.options).some(o => o.value === String(params.b))) {
          selB.value = String(params.b);
          pairAdjusted = true;
        }
        if (pairAdjusted) {
          if (typeof window.__syncArchivePairFromDomSelects === 'function') {
            window.__syncArchivePairFromDomSelects();
          } else if (typeof window.renderArchiveSection === 'function') {
            window.renderArchiveSection();
          }
        }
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

  // 旧「比較（archive）」タブ呼び出しを統合後の「年間推移 → 年度比較」へ透過転送
  if (typeof window.switchTab === 'function' && !window.switchTab.__ovUnifiedHooked) {
    const origSwitchTab = window.switchTab;
    const bridgedSwitchTab = function (tabId) {
      if (tabId === 'archive') {
        if (typeof overviewSubMode !== 'undefined') overviewSubMode = 'compare';
        syncOverviewSubModeUI();
        return origSwitchTab.call(this, 'overview');
      }
      return origSwitchTab.apply(this, arguments);
    };
    bridgedSwitchTab.__ovUnifiedHooked = true;
    window.switchTab = bridgedSwitchTab;
  }

  // 「年間推移 → 年度比較」表示中はフェア比較（同月時点）の基準年を cmpYearA に自動連動
  if (typeof window.getFairCompareReferenceYear === 'function' && !window.getFairCompareReferenceYear.__ovUnifiedHooked) {
    const origGetRefYear = window.getFairCompareReferenceYear;
    const bridgedGetRefYear = function (contextTab = null) {
      const useArchiveRef =
        (contextTab === null || contextTab === 'overview') &&
        typeof activeTab !== 'undefined' && activeTab === 'overview' &&
        typeof overviewSubMode !== 'undefined' && overviewSubMode === 'compare';
      return origGetRefYear.call(this, useArchiveRef ? 'archive' : contextTab);
    };
    bridgedGetRefYear.__ovUnifiedHooked = true;
    window.getFairCompareReferenceYear = bridgedGetRefYear;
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
      if (window.__suppressPushStateDuringAutoPairSync) {
        writeBrowserHistory(false);
        return;
      }
      writeBrowserHistory(true);
    });
  });

  ['applySelectedYearSpec', 'selectSingleTargetYear', 'selectTargetYearAll'].forEach(fnName => {
    wrapGlobalFn(fnName, () => {
      if (!_routerBooting) _userExplicitlyChangedYear = true;
    });
  });

  // 2) replaceState対象の表示条件変更（戻る履歴を汚さずに共有URLを最新状態へ更新）
  [
    'applySelectedYearSpec',
    'selectCurrentTargetYearOnly',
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
    'autoCalGoToToday',
    'setAutoCalViewMode',
    'setEventPeriodScope',
    'setEventViewMode',
    'setEventTypeFilter',
    'toggleEventTypeOption',
    'selectAllEventTypes',
    'clearEventTypes',
    'setReleasePeriodScope',
    'setReleaseViewMode',
    'setReleaseTypeFilter',
    'toggleReleaseTypeOption',
    'selectAllReleaseTypes',
    'clearReleaseTypes',
    'setYoutubePeriodScope',
    'setYoutubeExternalSubFilter',
    'toggleYoutubeChannelOption',
    'selectAllYoutubeChannels',
    'clearYoutubeChannels',
    'setYoutubeViewMode',
    'toggleYoutubeKindOption',
    'selectAllYoutubeKinds',
    'clearYoutubeKinds',
    'setSetlistAnalyticsScope',
    'setSetlistMode',
    'setSetlistBottomFrameMode',
    'onToggleSetlistTypeCheckbox',
    'selectAllSetlistTypeOptions',
    'clearAllSetlistTypeOptions',
    'setMusicViewMode',
    'setMusicGalleryScope',
    'setStreamLogViewMode',
    'setStreamBottomFrameMode',
    'setOverviewSubMode',
    'selectOverviewHistoryCategory',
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
    'openQuickSearchModal',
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
    'closeQuickSearchModal',
    'closeWrappedModal',
    'closeEditModal'
  ].forEach(fnName => {
    wrapGlobalFn(fnName, () => {
      scheduleOverlayClosedReconcile();
    });
  });

  function syncCalFullscreenRootProtection() {
    if (typeof document === 'undefined') return;
    const calSec = document.getElementById('tab-calendar');
    const isFs = Boolean(
      (calSec && calSec.classList.contains('cal-fullscreen-active')) ||
      (typeof autoCalFullscreen !== 'undefined' && autoCalFullscreen)
    );
    if (document.documentElement) {
      document.documentElement.classList.toggle('cal-fs-root-active', isFs);
    }
    if (document.body) {
      document.body.classList.toggle('cal-fs-body-lock', isFs);
    }
    if (isFs) {
      const fsBtn = document.getElementById('autoCalFullscreenBtn');
      const secRow = document.getElementById('autoCalSecondaryRow');
      if (secRow && secRow.scrollWidth > secRow.clientWidth) {
        secRow.scrollLeft = secRow.scrollWidth;
      }
      if (fsBtn) {
        fsBtn.style.pointerEvents = 'auto';
      }
    }
  }

  if (typeof document !== 'undefined' && typeof MutationObserver === 'function') {
    const bindCalFsObs = () => {
      const calSec = document.getElementById('tab-calendar');
      if (!calSec || calSec.__v316CalFsObserved) return;
      calSec.__v316CalFsObserved = true;
      const obs = new MutationObserver(syncCalFullscreenRootProtection);
      obs.observe(calSec, { attributes: true, attributeFilter: ['class'] });
      syncCalFullscreenRootProtection();
    };
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', bindCalFsObs, { once: true });
    } else {
      bindCalFsObs();
    }
  }

  if (typeof window.setAutoCalFullscreen === 'function') {
    const origSetCalFs = window.setAutoCalFullscreen;
    window.setAutoCalFullscreen = function (flag) {
      const wasFs = typeof autoCalFullscreen !== 'undefined' && !!autoCalFullscreen;
      const res = origSetCalFs.apply(this, arguments);
      syncCalFullscreenRootProtection();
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

  function patchOverviewBadgesAndChipsForCutoff(cutoffM) {
    const capM = Number(cutoffM);
    if (!capM || capM < 1 || capM >= 12) return;
    const tagTxt = capM === 1 ? '1月' : `1〜${capM}月`;

    OV_BADGE_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      const baseTx = String((el.querySelector && el.querySelector('.d3-mini-kpi-wrap') ? el.dataset.d3RawBadge : el.textContent) || '').trim();
      if (!baseTx) return;
      if (!baseTx.includes('月時点') && !baseTx.startsWith(`[${tagTxt}]`)) {
        const nextTx = `[${tagTxt}] ${baseTx}`;
        el.dataset.d3RawBadge = nextTx;
        el.textContent = nextTx;
      }
    });
    if (typeof window.__syncDesign3EditorialDom === 'function') {
      try { window.__syncDesign3EditorialDom(); } catch (e) {}
    }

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

  let _inUnifiedRenderAll = false;
  let _archiveRenderedDuringAll = false;

  if (typeof window.renderArchiveSection === 'function') {
    const origRenderArchive = window.renderArchiveSection;
    window.renderArchiveSection = function () {
      if (_inUnifiedRenderAll && _archiveRenderedDuringAll && !window.__allowArchivePairSyncRerender) return;
      if (_inUnifiedRenderAll) _archiveRenderedDuringAll = true;
      const res = origRenderArchive.apply(this, arguments);
      syncOverviewHistoryMetricBtnsUI();
      if (typeof syncFairCompareControlsUI === 'function') syncFairCompareControlsUI();
      return res;
    };
  }

  wrapGlobalFn('selectArchiveCategory', () => {
    syncOverviewHistoryMetricBtnsUI();
  });

  wrapGlobalFn('onArchiveYearPairChange', () => {
    if (typeof syncFairCompareControlsUI === 'function') syncFairCompareControlsUI();
  });

  if (typeof window.renderOverviewSection === 'function') {
    const origRenderOverview = window.renderOverviewSection;
    window.renderOverviewSection = function () {
      syncOverviewSubModeUI();
      const sub = (typeof overviewSubMode !== 'undefined' && (overviewSubMode === 'compare' || overviewSubMode === 'history'))
        ? overviewSubMode
        : 'monthly';

      if (sub !== 'monthly') {
        if (typeof window.renderArchiveSection === 'function') {
          return window.renderArchiveSection();
        }
        return;
      }

      const cutoffM = typeof getEffectiveFairCompareCutoffMonth === 'function'
        ? getEffectiveFairCompareCutoffMonth('overview')
        : null;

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

  if (typeof window.renderAll === 'function' && !window.renderAll.__ovUnifiedHooked) {
    const origRenderAll = window.renderAll;
    const bridgedRenderAll = function () {
      _inUnifiedRenderAll = true;
      _archiveRenderedDuringAll = false;
      syncOverviewSubModeUI();
      try {
        return origRenderAll.apply(this, arguments);
      } finally {
        const needArchive =
          typeof activeTab !== 'undefined' && activeTab === 'overview' &&
          typeof overviewSubMode !== 'undefined' && overviewSubMode !== 'monthly' &&
          !_archiveRenderedDuringAll;
        _inUnifiedRenderAll = false;
        _archiveRenderedDuringAll = false;
        if (needArchive && typeof window.renderArchiveSection === 'function') {
          window.renderArchiveSection();
        }
      }
    };
    bridgedRenderAll.__ovUnifiedHooked = true;
    window.renderAll = bridgedRenderAll;
  }

  syncOverviewSubModeUI();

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
      if (curLayers.includes('quickSearch') && !targetLayers.includes('quickSearch')) {
        if (typeof closeQuickSearchModal === 'function') closeQuickSearchModal();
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
    if (!isHiddenEl('quickSearchModal')) {
      if (typeof closeQuickSearchModal === 'function') closeQuickSearchModal();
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
  // 最終段（全スクリプト読込後）：「月別推移＝前年のみ」＆「年度比較＝過去最大・青色-1年前」完全同期 (v233)
  // -------------------------------------------------------------------------
  (function installFinalOverviewAndComparePrevYearSync() {
    const OV_MONTHLY_CANVAS_LIST = [
      'chartOvStreams', 'chartOvHours', 'chartOvSinging',
      'chartOvEvents', 'chartOvFull', 'chartOvShort'
    ];
    const OV_MONTHLY_CANVAS_SET = new Set(OV_MONTHLY_CANVAS_LIST);

    let _ovUserCustomMode = false;
    let _userManuallyChangedCmpPair = false;
    let _lastSyncedMonthlyTargetSpec = '';
    let _lastSyncedMonthlyAvailSig = '';
    let _lastSyncedCompareTargetSpec = '';
    let _lastSyncedCompareAvailSig = '';
    let _internalDomSyncing = false;

    function getCurrentTargetYearSpec() {
      return String(typeof selectedYear !== 'undefined' ? (selectedYear || '') : '').trim();
    }

    function getCurrentAvailYearsSig() {
      return typeof getAvailableYears === 'function' ? (getAvailableYears() || []).join(',') : '';
    }

    function getPrimarySelectedTargetYear() {
      if (typeof isAllYearsSelected === 'function' && isAllYearsSelected()) return null;
      const raw = getCurrentTargetYearSpec();
      if (!raw || raw === 'all') return null;
      let ys = [];
      if (typeof getSelectedYearsList === 'function') {
        ys = (getSelectedYearsList() || []).map(Number).filter(Number.isFinite);
      }
      if (!ys.length) {
        ys = raw.split(',').map(s => Number(s.trim())).filter(Number.isFinite);
      }
      if (!ys.length) return null;
      ys.sort((a, b) => a - b);
      return ys[0];
    }

    function pickPrevYearFromCandidates(candidateYears, baseY) {
      const nums = (candidateYears || []).map(Number).filter(y => Number.isFinite(y) && y !== baseY);
      if (!nums.length) return null;
      if (nums.includes(baseY - 1)) return baseY - 1;
      const older = nums.filter(y => y < baseY);
      return older.length > 0 ? Math.max(...older) : null;
    }

    function getTopLevelBatchPills() {
      const wrap = document.getElementById('ovYearBatchPills');
      if (!wrap) return [];
      let nodes = Array.from(wrap.querySelectorAll('.ov-year-pill, button, [onclick]'));
      if (!nodes.length) nodes = Array.from(wrap.children || []);
      const topNodes = nodes.filter(el => !nodes.some(other => other !== el && other.contains(el)));
      const out = [];
      const seen = new Set();
      topNodes.forEach(el => {
        const probe = `${el.getAttribute('data-year') || ''} ${el.textContent || ''} ${el.getAttribute('onclick') || ''}`;
        const m = probe.match(/(20\d{2})/);
        if (m) {
          const y = Number(m[1]);
          if (Number.isFinite(y) && !seen.has(y)) {
            seen.add(y);
            out.push({ year: y, el });
          }
        }
      });
      return out;
    }

    // Chart.getChart(canvasId) と集計チップ（.ov-line-stat-chip）の双方から、現在実表示されている比較折れ線年セットを取得
    function getActualVisibleMonthlyLineYears() {
      const vis = new Set();
      if (typeof Chart !== 'undefined' && typeof Chart.getChart === 'function') {
        OV_MONTHLY_CANVAS_LIST.forEach(cid => {
          const ch = Chart.getChart(cid);
          if (!ch || !ch.data || !Array.isArray(ch.data.datasets)) return;
          ch.data.datasets.forEach((ds, idx) => {
            if (!ds || ds.type !== 'line') return;
            const m = String(ds.label || '').match(/(20\d{2})/);
            if (!m) return;
            const shown = typeof ch.isDatasetVisible === 'function' ? ch.isDatasetVisible(idx) : !ds.hidden;
            if (shown) vis.add(Number(m[1]));
          });
        });
      }
      if (!vis.size) {
        document.querySelectorAll('#ovSubPane-monthly .ov-line-stat-chip').forEach(chip => {
          const m = String(chip.textContent || '').match(/(20\d{2})/);
          if (m) vis.add(Number(m[1]));
        });
      }
      return vis;
    }

    function highlightMonthlyPresetBtn(activeKey) {
      ['default', 'all', 'none'].forEach(k => {
        const btn = document.getElementById(`ovYearPresetBtn-${k}`);
        if (!btn) return;
        const isSm = !!(btn.parentElement && btn.parentElement.classList.contains('seg-wrap-sm'));
        btn.className = (k === activeKey) ? (isSm ? 'seg-sm-on' : 'seg-btn-on') : (isSm ? 'seg-sm-off' : 'seg-btn-off');
      });
    }

    function syncPresetHighlightFromActualVisible() {
      const pills = getTopLevelBatchPills();
      const vis = getActualVisibleMonthlyLineYears();
      const baseY = getPrimarySelectedTargetYear();
      const wantPrevY = baseY ? pickPrevYearFromCandidates(pills.map(p => p.year), baseY) : null;
      if (vis.size === 0) {
        highlightMonthlyPresetBtn('none');
      } else if (wantPrevY !== null && vis.size === 1 && vis.has(wantPrevY)) {
        highlightMonthlyPresetBtn('default');
      } else if (pills.length > 0 && pills.every(p => vis.has(p.year))) {
        highlightMonthlyPresetBtn('all');
      } else {
        highlightMonthlyPresetBtn('');
      }
      if (typeof window.__syncOverviewLineLegendChipsAndPills === 'function') {
        try { window.__syncOverviewLineLegendChipsAndPills(); } catch (e) {}
      }
    }

    // グラフ下部の比較年凡例クリック時も上部一括ピル（#ovYearBatchPills）と連動
    window.__bindOvMonthlyLegendClickBridge = function (canvasId, config) {
      if (!OV_MONTHLY_CANVAS_SET.has(canvasId) || !config) return;
      config.options = config.options || {};
      config.options.plugins = config.options.plugins || {};
      config.options.plugins.legend = config.options.plugins.legend || {};
      const leg = config.options.plugins.legend;
      if (leg.onClick && leg.onClick.__v233OvLegendBridged) return;

      const defaultLegendClick = (typeof Chart !== 'undefined' && Chart.defaults && Chart.defaults.plugins && Chart.defaults.plugins.legend)
        ? Chart.defaults.plugins.legend.onClick
        : null;
      const origOnClick = typeof leg.onClick === 'function' ? leg.onClick : defaultLegendClick;

      const bridgedOnClick = function (evt, legendItem, legend) {
        try {
          const ch = legend && legend.chart;
          const dsIdx = legendItem && legendItem.datasetIndex;
          const ds = (ch && ch.data && Array.isArray(ch.data.datasets)) ? ch.data.datasets[dsIdx] : null;
          if (ds && ds.type === 'line') {
            const m = String(ds.label || '').match(/(20\d{2})/);
            const yNum = m ? Number(m[1]) : null;
            const hit = yNum ? getTopLevelBatchPills().find(p => p.year === yNum) : null;
            if (hit && hit.el && typeof hit.el.click === 'function') {
              _ovUserCustomMode = true;
              hit.el.click();
              syncPresetHighlightFromActualVisible();
              return;
            }
          }
        } catch (e) {}
        if (typeof origOnClick === 'function') {
          const r = origOnClick.call(this, evt, legendItem, legend);
          syncPresetHighlightFromActualVisible();
          return r;
        }
      };
      bridgedOnClick.__v233OvLegendBridged = true;
      leg.onClick = bridgedOnClick;
    };

    function syncMonthlyModeToCompareUnlessHashCum() {
      const h = String((typeof location !== 'undefined' && location.hash) || '');
      if (typeof overviewChartMode !== 'undefined' && !/(?:^|[#&])mode=cumulative(?:&|$)/i.test(h)) {
        overviewChartMode = 'compare';
      }
      const isCum = typeof overviewChartMode !== 'undefined' && overviewChartMode === 'cumulative';
      const bCmp = document.getElementById('ovModeBtn-compare');
      const bCum = document.getElementById('ovModeBtn-cumulative');
      if (bCmp) bCmp.className = !isCum ? 'seg-btn-on' : 'seg-btn-off';
      if (bCum) bCum.className = isCum ? 'seg-btn-on' : 'seg-btn-off';
    }

    function syncMonthlyPrevYearNow(forceApply) {
      if (_internalDomSyncing) return;
      const onMonthly = (typeof activeTab === 'undefined' || activeTab === 'overview') &&
        (typeof overviewSubMode === 'undefined' || overviewSubMode === 'monthly');
      if (!onMonthly) return;

      const curSpec = getCurrentTargetYearSpec();
      const curAvail = getCurrentAvailYearsSig();
      const specChanged = (curSpec !== _lastSyncedMonthlyTargetSpec) || (curAvail !== _lastSyncedMonthlyAvailSig);
      if (specChanged) {
        _ovUserCustomMode = false;
        syncMonthlyModeToCompareUnlessHashCum();
      }

      const pills = getTopLevelBatchPills();
      if (!pills.length) return;

      // ピルが生成された時点で同期済みターゲット年を記録
      _lastSyncedMonthlyTargetSpec = curSpec;
      _lastSyncedMonthlyAvailSig = curAvail;

      if (!forceApply && !specChanged && _ovUserCustomMode) {
        syncPresetHighlightFromActualVisible();
        return;
      }

      const baseY = getPrimarySelectedTargetYear();
      if (!baseY) return;

      const wantPrevY = pickPrevYearFromCandidates(pills.map(p => p.year), baseY);
      const vis = getActualVisibleMonthlyLineYears();
      const alreadyExact = wantPrevY !== null
        ? (vis.size === 1 && vis.has(wantPrevY))
        : (vis.size === 0);

      if (alreadyExact) {
        highlightMonthlyPresetBtn(wantPrevY !== null ? 'default' : 'none');
        return;
      }

      _internalDomSyncing = true;
      try {
        // 1) 実DOMの「OFF」ボタンをクリックして 2027年 などの初期選択を全解除
        const btnNone = document.getElementById('ovYearPresetBtn-none');
        if (btnNone && typeof btnNone.click === 'function') {
          btnNone.click();
        } else if (typeof window.setOverviewAllYearsState === 'function') {
          window.setOverviewAllYearsState('none');
        }

        // 2) まだ点灯している不要な年があれば個別ピルをクリックして確実にOFF
        getActualVisibleMonthlyLineYears().forEach(remY => {
          if (remY !== wantPrevY) {
            const hit = getTopLevelBatchPills().find(p => p.year === remY);
            if (hit && hit.el && typeof hit.el.click === 'function') hit.el.click();
          }
        });

        // 3) 対象年の前年（例: 2025年→2024年、2022年→2021年）のピルをクリックしてON
        if (wantPrevY !== null && !getActualVisibleMonthlyLineYears().has(wantPrevY)) {
          const targetPill = getTopLevelBatchPills().find(p => p.year === wantPrevY);
          if (targetPill && targetPill.el && typeof targetPill.el.click === 'function') {
            targetPill.el.click();
          }
        }

        highlightMonthlyPresetBtn(wantPrevY !== null ? 'default' : 'none');
      } finally {
        _internalDomSyncing = false;
      }
    }

    function parseSelectYearOptions(sel) {
      if (!sel || !sel.options) return [];
      return Array.from(sel.options).map(o => {
        const m = `${o.value || ''} ${o.textContent || ''}`.match(/(20\d{2})/);
        return m ? { year: Number(m[1]), val: o.value } : null;
      }).filter(Boolean);
    }

    function syncRadarButtonsToCurrentMode() {
      const mode = (typeof radarScaleMode !== 'undefined' && radarScaleMode === 'pair') ? 'pair' : 'all';
      if (typeof radarScaleMode !== 'undefined') radarScaleMode = mode;
      const bAll = document.getElementById('radarScaleBtn-all');
      const bPair = document.getElementById('radarScaleBtn-pair');
      if (bAll) bAll.className = mode === 'all' ? 'seg-sm-on' : 'seg-sm-off';
      if (bPair) bPair.className = mode === 'pair' ? 'seg-sm-on' : 'seg-sm-off';
    }

    function syncComparePrevYearNow(forceApply) {
      if (_internalDomSyncing) return;
      syncRadarButtonsToCurrentMode();

      const selA = document.getElementById('cmpYearA');
      const selB = document.getElementById('cmpYearB');
      const optsA = parseSelectYearOptions(selA);
      const optsB = parseSelectYearOptions(selB);
      if (optsA.length < 2 || optsB.length < 2) return;

      const curSpec = getCurrentTargetYearSpec();
      const curAvail = getCurrentAvailYearsSig();
      const specChanged = (curSpec !== _lastSyncedCompareTargetSpec) || (curAvail !== _lastSyncedCompareAvailSig);
      if (specChanged) {
        _userManuallyChangedCmpPair = false;
        _lastSyncedCompareTargetSpec = curSpec;
        _lastSyncedCompareAvailSig = curAvail;
      }

      const mCurA = String(selA.value || '').match(/(20\d{2})/);
      const mCurB = String(selB.value || '').match(/(20\d{2})/);
      const curA = mCurA ? Number(mCurA[1]) : null;
      const curB = mCurB ? Number(mCurB[1]) : null;
      const hasSameYearCollision = (curA !== null && curA === curB);

      if (!forceApply && !specChanged && _userManuallyChangedCmpPair && !hasSameYearCollision) {
        return;
      }

      // 初回起動時にURLハッシュで有効な異年ペア（a!=b）が明示指定されている場合のみそれを尊重
      let desiredYearA = getPrimarySelectedTargetYear() || curA || optsA[0].year;
      let desiredYearB = null;
      if (!_lastSyncedCompareTargetSpec || (!_userManuallyChangedCmpPair && !forceApply)) {
        const h = String((typeof location !== 'undefined' && location.hash) || '');
        const hmA = h.match(/(?:^|[#&])a=(20\d{2})(?:&|$)/);
        const hmB = h.match(/(?:^|[#&])b=(20\d{2})(?:&|$)/);
        if (hmA && hmB && hmA[1] !== hmB[1] && !specChanged) {
          const ha = Number(hmA[1]), hb = Number(hmB[1]);
          if (optsA.some(o => o.year === ha) && optsB.some(o => o.year === hb)) {
            desiredYearA = ha;
            desiredYearB = hb;
          }
        }
      }

      const entryA = optsA.find(o => o.year === desiredYearA) || optsA[0];
      if (desiredYearB === null || desiredYearB === entryA.year) {
        desiredYearB = pickPrevYearFromCandidates(optsB.map(o => o.year), entryA.year);
      }
      const entryB = (desiredYearB !== null ? optsB.find(o => o.year === desiredYearB) : null)
        || optsB.find(o => o.year !== entryA.year)
        || optsB[0];

      if (entryA && entryB && (selA.value !== entryA.val || selB.value !== entryB.val)) {
        _internalDomSyncing = true;
        const prevAllow = window.__allowArchivePairSyncRerender;
        const prevSuppressPush = window.__suppressPushStateDuringAutoPairSync;
        window.__allowArchivePairSyncRerender = true;
        window.__suppressPushStateDuringAutoPairSync = true;
        try {
          selA.value = entryA.val;
          selB.value = entryB.val;
          // 実DOMの change イベントを発火して archive.js の内部変数と全比較チャートを確実に更新
          selB.dispatchEvent(new Event('change', { bubbles: true }));
          syncRadarButtonsToCurrentMode();
        } finally {
          window.__allowArchivePairSyncRerender = prevAllow;
          window.__suppressPushStateDuringAutoPairSync = prevSuppressPush;
          _internalDomSyncing = false;
        }
      }
    }

    window.__syncArchivePairFromDomSelects = function () {
      const selB = document.getElementById('cmpYearB');
      if (!selB) return;
      const prevAllow = window.__allowArchivePairSyncRerender;
      const prevSuppressPush = window.__suppressPushStateDuringAutoPairSync;
      window.__allowArchivePairSyncRerender = true;
      window.__suppressPushStateDuringAutoPairSync = true;
      _internalDomSyncing = true;
      try {
        selB.dispatchEvent(new Event('change', { bubbles: true }));
      } finally {
        _internalDomSyncing = false;
        window.__allowArchivePairSyncRerender = prevAllow;
        window.__suppressPushStateDuringAutoPairSync = prevSuppressPush;
      }
    };

    // ユーザーのクリック操作（前年のみ / 全年 / OFF / 個別年ピル）をキャプチャ段階で監視
    document.addEventListener('click', (ev) => {
      if (_internalDomSyncing) return;
      const t = ev && ev.target;
      if (!t || !t.closest) return;
      if (t.closest('#ovYearPresetBtn-default')) {
        ev.preventDefault();
        ev.stopPropagation();
        _ovUserCustomMode = false;
        syncMonthlyPrevYearNow(true);
        return;
      }
      if (t.closest('#ovYearPresetBtn-all, #ovYearPresetBtn-none')) {
        _ovUserCustomMode = true;
        return;
      }
      if (t.closest('#ovYearBatchPills')) {
        _ovUserCustomMode = true;
        setTimeout(syncPresetHighlightFromActualVisible, 0);
      }
    }, true);

    // 赤色（基準年 #cmpYearA）を手動変更した際も、onchange より先に青色（#cmpYearB）を「-1年前」へ自動切替
    document.addEventListener('change', (ev) => {
      if (_internalDomSyncing) return;
      const t = ev && ev.target;
      if (!t) return;
      if (t.id === 'cmpYearA') {
        const selB = document.getElementById('cmpYearB');
        const mA = String(t.value || '').match(/(20\d{2})/);
        if (selB && mA) {
          const yA = Number(mA[1]);
          const optsB = parseSelectYearOptions(selB);
          const wantB = pickPrevYearFromCandidates(optsB.map(o => o.year), yA);
          const hitB = (wantB !== null ? optsB.find(o => o.year === wantB) : null) || optsB.find(o => o.year !== yA);
          if (hitB) selB.value = hitB.val;
        }
        _userManuallyChangedCmpPair = true;
      } else if (t.id === 'cmpYearB') {
        _userManuallyChangedCmpPair = true;
      }
    }, true);

    // 最外層の描画関数完了直後に同期を保証
    ['renderOverviewSection', 'renderArchiveSection', 'renderAll', 'setOverviewSubMode'].forEach(fnName => {
      if (typeof window[fnName] !== 'function') return;
      const orig = window[fnName];
      window[fnName] = function () {
        const res = orig.apply(this, arguments);
        if (!_internalDomSyncing) {
          syncMonthlyPrevYearNow(false);
          if (typeof overviewSubMode !== 'undefined' && overviewSubMode === 'compare') {
            syncComparePrevYearNow(false);
          }
        }
        return res;
      };
    });

    // 初回即時同期
    syncMonthlyPrevYearNow(false);
    if (typeof overviewSubMode !== 'undefined' && overviewSubMode === 'compare') {
      syncComparePrevYearNow(false);
    }
  })();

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
        window.resolveStartupDefaultYear = computeCurrentCalendarTargetYear;
        const bootHash = _initialBootHash || String(location.hash || '');
        if (bootHash && bootHash !== '#') {
          if (!appData || !appData.isSample) {
            _pendingSampleDeepLinkHash = '';
          }
          applyRouteFromHash(bootHash, { isInitialBoot: true });
        } else {
          _pendingSampleDeepLinkHash = '';
          if (!_userExplicitlyChangedYear) {
            syncInitialYearStateToCurrentYear(true);
            if (typeof refreshYearSelectors === 'function') refreshYearSelectors();
            if (typeof renderAll === 'function') renderAll();
          }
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
