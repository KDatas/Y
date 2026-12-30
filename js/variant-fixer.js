// =========================================================================
// 表記ゆれ修正・名寄せ管理モジュール（コラボ相手・制作クレジット・楽曲名の一括統一）(v180)
// - js/create-entry.js から表記ゆれ検出・一括名寄せ・候補除外・不要登録名削除を独立分離
// =========================================================================
(function () {
  function el(id) {
    return document.getElementById(id);
  }
  function setHidden(id, hidden) {
    const node = el(id);
    if (node) node.classList.toggle('hidden', !!hidden);
  }
  function getBridge() {
    return window.__createEntryBridge || null;
  }

  let collabMergeSelectedSet = new Set();
  let collabMergeSortMode = 'variant'; // 'variant' | 'count' | 'name'
  let isCollabTargetManual = false;
  let variantFixSubMode = 'collab'; // 'collab' | 'song' | 'credit'
  let creditVariantRoleFilter = 'all'; // 'all' | 'music' | 'illustration' | 'movie' | 'mix'
  let collabCatalogCache = [];
  let collabVariantGroupsCache = [];
  let songMergeSelectedSet = new Set();
  let isSongTargetManual = false;
  let songCatalogCache = [];
  let songVariantGroupsCache = [];
  let finderEditingOrigSongName = '';
  let creditMergeSelectedSet = new Set();
  let isCreditTargetManual = false;
  let creditCatalogCache = [];
  let creditVariantGroupsCache = [];

  const CREDIT_VARIANT_ROLE_META = {
    music:        { key: 'music',        label: 'Music',  badgeCls: 'bg-purple-50 text-purple-700 border border-purple-200/80' },
    illustration: { key: 'illustration', label: 'Illust', badgeCls: 'bg-pink-50 text-pink-700 border border-pink-200/80' },
    movie:        { key: 'movie',        label: 'Movie',  badgeCls: 'bg-sky-50 text-sky-700 border border-sky-200/80' },
    mix:          { key: 'mix',          label: 'MIX',    badgeCls: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80' }
  };
  let ignoredVariantGroupsCache = [];
  let showIgnoredVariantsPanel = false;

  function normalizeSongMatchKey(str) {
    return String(str || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60))
      .replace(/[\s\u3000・･,，、.．~〜!！?？"'”’\x60´\-ー_()/／\\【】\[\]「」『』]+/g, '');
  }

  function syncVariantFixSubModeUI() {
    const isSong = variantFixSubMode === 'song';
    const isCredit = variantFixSubMode === 'credit';
    const isCollab = !isSong && !isCredit;
    if (el('varSubBtn-collab')) el('varSubBtn-collab').className = isCollab ? 'seg-sm-on' : 'seg-sm-off';
    if (el('varSubBtn-song')) el('varSubBtn-song').className = isSong ? 'seg-sm-on' : 'seg-sm-off';
    if (el('varSubBtn-credit')) el('varSubBtn-credit').className = isCredit ? 'seg-sm-on' : 'seg-sm-off';

    const curFinderKind = getBridge() ? getBridge().getContext().finderKind : 'stream';
    const showCreditRoles = curFinderKind === 'collab' && isCredit;
    setHidden('creditVariantRoleWrap', !showCreditRoles);
    if (curFinderKind === 'collab') {
      setHidden('finderNoOrigUrlWrap', !isSong);
      if (!isSong) finderEditingOrigSongName = '';
    }
    if (showCreditRoles) {
      ['all', 'music', 'illustration', 'movie', 'mix'].forEach(rk => {
        const b = el(`crVarRoleBtn-${rk}`);
        if (b) b.className = creditVariantRoleFilter === rk ? 'seg-sm-on' : 'seg-sm-off';
      });
    }

    const delSelBtn = el('collabMergeDeleteSelBtn');
    if (delSelBtn) {
      delSelBtn.classList.toggle('hidden', isSong);
      delSelBtn.title = isCredit
        ? 'チェックしたクレジット名を全データのクレジット欄から消去'
        : 'チェックしたコラボ名を全データのコラボ欄から消去';
    }

    const tgtInp = el('collabMergeTargetInput');
    if (tgtInp) {
      const dlId = isSong ? 'dlMergeSongTitles' : (isCredit ? 'dlMergeCreditNames' : 'dlCollabPartners');
      tgtInp.setAttribute('list', dlId);
      tgtInp.placeholder = isSong
        ? '統一後の曲名を入力（各行の「基準にする」で引用可）'
        : (isCredit
            ? '統一後のクレジット名を入力（カンマ区切りで複数人への分割も可）'
            : '統一後の名前を入力（各行の「基準にする」で引用可）');
    }

    if ((getBridge() ? getBridge().getContext().finderKind : 'stream') === 'collab') {
      const sInp = el('finderSearchInput');
      if (sInp) {
        sInp.placeholder = isSong
          ? '曲名で絞り込み（本家URL登録・表記ゆれ修正）...'
          : (isCredit ? 'クリエイター名・曲名で絞り込み...' : 'コラボ名で絞り込み...');
      }
      const footHint = el('finderFooterHintText');
      if (footHint) {
        footHint.textContent = isSong
          ? '全楽曲の本家URL登録・編集（「本家未登録」で絞込可）および Setlist・Release 曲名の表記ゆれ統一が行えます'
          : (isCredit
              ? 'Full・Short・Release の制作クレジット（Music / Illust / Movie / MIX）を一括で名寄せします'
              : '配信・Full・Short・Setlist・Release を一括で名寄せします（内訳クリックで該当一覧へ移動）');
      }
    }
  }

  window.setVariantFixSubMode = function (subMode) {
    variantFixSubMode = (subMode === 'song' || subMode === 'credit') ? subMode : 'collab';
    const tgtInp = el('collabMergeTargetInput');
    if (tgtInp) tgtInp.value = '';
    if (variantFixSubMode === 'song') isSongTargetManual = false;
    else if (variantFixSubMode === 'credit') isCreditTargetManual = false;
    else isCollabTargetManual = false;
    syncVariantFixSubModeUI();
    renderEditFinderList();
  };

  window.setCreditVariantRoleFilter = function (roleKey) {
    creditVariantRoleFilter = ['music', 'illustration', 'movie', 'mix'].includes(roleKey) ? roleKey : 'all';
    syncVariantFixSubModeUI();
    renderEditFinderList();
  };

  // -----------------------------------------------------------------------
  // 4.5 表記ゆれ修正（コラボ名 4データソース名寄せ ＆ セトリ曲名 一括統一）
  // -----------------------------------------------------------------------
  function isExcludedSelfOrEmptyPerson(rawName) {
    const n = String(rawName || '').trim();
    if (!n || /^(-|－)$/.test(n)) return true;
    if (/^(雪見|yukimi|ゆきみ)$/i.test(n)) return true;
    return false;
  }

  function normalizePersonVariantKey(str) {
    let s = String(str || '').normalize('NFKC').trim().toLowerCase();
    s = s.replace(/^[@＠]+/, '');
    s = s.replace(/[（(][^）)]*(?:敬称略|ゲスト|guest|コラボ)[^）)]*[）)]$/i, '').trim();
    s = s.replace(/(?:さん|くん|君|ちゃん|たん|様|さま|氏|殿|先生|先輩)+$/i, '').trim();
    s = s.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    s = s.replace(/[\s\u3000・･_]+/g, '');
    return s;
  }

  function hasTrailingHonorific(str) {
    return /(?:さん|くん|君|ちゃん|たん|様|さま|氏|殿|先生|先輩)$/i.test(String(str || '').normalize('NFKC').trim());
  }

  function collectCollabCatalogAndVariants() {
    const map = {};
    const ensure = (name) => {
      if (!map[name]) {
        map[name] = {
          name,
          normKey: normalizePersonVariantKey(name),
          streamCount: 0,
          fullCount: 0,
          shortCount: 0,
          setlistCount: 0,
          eventCount: 0,
          releaseCount: 0,
          youtubeCount: 0,
          setlistSessions: new Set(),
          totalRecords: 0,
          inVariantGroup: false
        };
      }
      return map[name];
    };

    (appData.streams || []).forEach(s => {
      if (!s || !s.collab) return;
      const uniq = Array.from(new Set(splitPersonNames(s.collab).filter(n => !isExcludedSelfOrEmptyPerson(n))));
      uniq.forEach(n => {
        const rec = ensure(n);
        rec.streamCount += 1;
        rec.totalRecords += 1;
      });
    });

    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      const names = [];
      [v.vocal, v.collab].forEach(src => {
        splitPersonNames(src || '').forEach(n => {
          if (!isExcludedSelfOrEmptyPerson(n) && !names.includes(n)) names.push(n);
        });
      });
      names.forEach(n => {
        const rec = ensure(n);
        rec.fullCount += 1;
        rec.totalRecords += 1;
      });
    });

    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      const names = [];
      [v.collab, v.vocal].forEach(src => {
        splitPersonNames(src || '').forEach(n => {
          if (!isExcludedSelfOrEmptyPerson(n) && !names.includes(n)) names.push(n);
        });
      });
      names.forEach(n => {
        const rec = ensure(n);
        rec.shortCount += 1;
        rec.totalRecords += 1;
      });
    });

    (appData.setlist || []).forEach(r => {
      if (!r || !r.collab || isSetlistRowNotSung(r)) return;
      const uniq = Array.from(new Set(splitPersonNames(r.collab).filter(n => !isExcludedSelfOrEmptyPerson(n))));
      const sessKey = `${r.dateStr || ''}__${r.streamTitle || ''}`;
      uniq.forEach(n => {
        const rec = ensure(n);
        rec.setlistCount += 1;
        rec.setlistSessions.add(sessKey);
        rec.totalRecords += 1;
      });
    });

    (appData.events || []).forEach(ev => {
      if (!ev || !ev.collab) return;
      const uniq = Array.from(new Set(splitPersonNames(ev.collab).filter(n => !isExcludedSelfOrEmptyPerson(n))));
      uniq.forEach(n => {
        const rec = ensure(n);
        rec.eventCount += 1;
        rec.totalRecords += 1;
      });
    });

    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      const names = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
      names.filter(n => !isExcludedSelfOrEmptyPerson(n)).forEach(n => {
        const rec = ensure(n);
        rec.releaseCount += 1;
        rec.totalRecords += 1;
      });
    });

    (appData.youtubeVideos || []).forEach(v => {
      if (!v || !v.collab) return;
      const uniq = Array.from(new Set(splitPersonNames(v.collab).filter(n => !isExcludedSelfOrEmptyPerson(n))));
      uniq.forEach(n => {
        const rec = ensure(n);
        rec.youtubeCount += 1;
        rec.totalRecords += 1;
      });
    });

    const entries = Object.values(map).map(e => ({
      ...e,
      setlistSessionCount: e.setlistSessions.size,
      activityWeight: e.streamCount + e.fullCount + e.shortCount + e.setlistSessions.size + e.eventCount + e.releaseCount + e.youtubeCount
    }));

    const byNorm = {};
    entries.forEach(e => {
      if (!e.normKey) return;
      if (!byNorm[e.normKey]) byNorm[e.normKey] = [];
      byNorm[e.normKey].push(e);
    });

    const variantGroups = [];
    const ignoredGroups = [];
    Object.values(byNorm).forEach(grp => {
      if (grp.length < 2) return;
      const sortedGrp = grp.slice().sort((a, b) => {
        if (b.activityWeight !== a.activityWeight) return b.activityWeight - a.activityWeight;
        const aHon = hasTrailingHonorific(a.name) ? 1 : 0;
        const bHon = hasTrailingHonorific(b.name) ? 1 : 0;
        if (aHon !== bHon) return aHon - bHon;
        return b.totalRecords - a.totalRecords || a.name.localeCompare(b.name, 'ja');
      });
      const sig = makeVariantIgnoreSignature(sortedGrp.map(x => x.name));
      const grpObj = {
        sig,
        canonical: sortedGrp[0].name,
        names: sortedGrp.map(x => x.name),
        label: sortedGrp.map(x => x.name).join(' / '),
        totalWeight: sortedGrp.reduce((acc, x) => acc + x.activityWeight, 0)
      };
      if (isVariantGroupIgnored('collab', sig)) {
        ignoredGroups.push(grpObj);
        return;
      }
      sortedGrp.forEach(item => {
        item.inVariantGroup = true;
        item.variantGroupSig = sig;
      });
      variantGroups.push(grpObj);
    });
    variantGroups.sort((a, b) => b.totalWeight - a.totalWeight);

    return { entries, variantGroups, ignoredGroups };
  }

  function isEmptyCreditPlaceholder(rawName) {
    const n = cleanSingleLineField(rawName);
    return !n || /^(-|－)$/.test(n);
  }

  function normalizeCreditVariantKey(str) {
    let s = String(str || '').normalize('NFKC').trim().toLowerCase();
    s = s.replace(/^[@＠]+/, '');
    s = s.replace(/[（(][^）)]*(?:敬称略)[^）)]*[）)]$/i, '').trim();
    s = s.replace(/(?:さん|くん|君|ちゃん|たん|様|さま|氏|殿|先生|先輩)+$/i, '').trim();
    s = s.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
    s = s.replace(/[\s\u3000・･_.\-ー。!！?？☆彡★♪]+/g, '');
    return s;
  }

  function normalizeCreditGroupKey(str) {
    const fullKey = normalizeCreditVariantKey(str);
    const raw = String(str || '').normalize('NFKC').trim();
    const stripped = raw.replace(/\s*[（(][^）)]+[）)]\s*$/, '').trim();
    if (stripped && stripped !== raw) {
      const baseKey = normalizeCreditVariantKey(stripped);
      if (baseKey.length >= 2) return baseKey;
    }
    return fullKey;
  }

  function collectCreditCatalogAndVariants() {
    const map = {};
    const ensure = (rawName) => {
      const name = cleanSingleLineField(rawName);
      if (isEmptyCreditPlaceholder(name)) return null;
      if (!map[name]) {
        map[name] = {
          name,
          normKey: normalizeCreditVariantKey(name),
          groupKey: normalizeCreditGroupKey(name),
          roleWorkSets: {
            music: new Set(),
            illustration: new Set(),
            movie: new Set(),
            mix: new Set()
          },
          fullUids: new Set(),
          shortUids: new Set(),
          releaseUids: new Set(),
          workTitlesSet: new Set(),
          latestDateStr: '',
          latestSortKey: '',
          inVariantGroup: false,
          variantGroupSig: ''
        };
      }
      return map[name];
    };

    const registerRole = (sourceKind, item, roleKey, rawVal) => {
      const s = cleanSingleLineField(rawVal);
      if (isEmptyCreditPlaceholder(s)) return;
      const names = Array.from(new Set(splitPersonNames(s).map(cleanSingleLineField).filter(n => !isEmptyCreditPlaceholder(n))));
      if (!names.length) return;
      const uid = item._uid || `${sourceKind}_${item.sortKey || ''}_${item.title || ''}`;
      const workTitle = cleanSingleLineField(item.title || '');
      const sk = String(item.sortKey || '').slice(0, 8);
      const ds = String(item.dateStr || '').split(' ')[0];

      names.forEach(n => {
        const rec = ensure(n);
        if (!rec) return;
        rec.roleWorkSets[roleKey].add(`${sourceKind}:${uid}`);
        if (sourceKind === 'full') rec.fullUids.add(uid);
        else if (sourceKind === 'short') rec.shortUids.add(uid);
        else if (sourceKind === 'release') rec.releaseUids.add(uid);
        if (workTitle) rec.workTitlesSet.add(workTitle);
        if (sk && sk >= rec.latestSortKey) {
          rec.latestSortKey = sk;
          rec.latestDateStr = ds;
        }
      });
    };

    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      registerRole('full', v, 'music', v.composer);
      registerRole('full', v, 'illustration', v.illustrator);
      registerRole('full', v, 'movie', v.movie);
      registerRole('full', v, 'mix', v.mix);
    });

    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      registerRole('short', v, 'music', v.composer);
      registerRole('short', v, 'illustration', v.illustrator);
      registerRole('short', v, 'movie', v.movie);
      registerRole('short', v, 'mix', v.mix);
    });

    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      registerRole('release', rel, 'illustration', rel.illustrator);
      getReleaseEffectiveTracks(rel).forEach(tr => {
        if (!tr || tr.isNotSung) return;
        if (tr.composer) {
          registerRole('release', rel, 'music', tr.composer);
          const trTitle = cleanSingleLineField(tr.title || '');
          if (trTitle) {
            splitPersonNames(tr.composer).map(cleanSingleLineField).forEach(n => {
              if (map[n]) map[n].workTitlesSet.add(trTitle);
            });
          }
        }
      });
    });

    const entries = Object.values(map).map(e => {
      const roleCounts = {
        music: e.roleWorkSets.music.size,
        illustration: e.roleWorkSets.illustration.size,
        movie: e.roleWorkSets.movie.size,
        mix: e.roleWorkSets.mix.size
      };
      const fullCount = e.fullUids.size;
      const shortCount = e.shortUids.size;
      const releaseCount = e.releaseUids.size;
      const totalWorks = fullCount + shortCount + releaseCount;
      const totalRoleAssignments = roleCounts.music + roleCounts.illustration + roleCounts.movie + roleCounts.mix;
      return {
        name: e.name,
        normKey: e.normKey,
        groupKey: e.groupKey,
        roleCounts,
        fullCount,
        shortCount,
        releaseCount,
        totalRecords: totalRoleAssignments,
        activityWeight: totalWorks,
        workTitlesList: Array.from(e.workTitlesSet),
        latestDateStr: e.latestDateStr,
        latestSortKey: e.latestSortKey,
        inVariantGroup: false,
        variantGroupSig: ''
      };
    });

    const byGroup = {};
    entries.forEach(e => {
      const gk = e.groupKey || e.normKey;
      if (!gk) return;
      if (!byGroup[gk]) byGroup[gk] = [];
      byGroup[gk].push(e);
    });

    const variantGroups = [];
    const ignoredGroups = [];
    Object.values(byGroup).forEach(grp => {
      if (grp.length < 2) return;
      const sortedGrp = grp.slice().sort((a, b) => {
        if (b.activityWeight !== a.activityWeight) return b.activityWeight - a.activityWeight;
        const aHon = hasTrailingHonorific(a.name) ? 1 : 0;
        const bHon = hasTrailingHonorific(b.name) ? 1 : 0;
        if (aHon !== bHon) return aHon - bHon;
        if (b.totalRecords !== a.totalRecords) return b.totalRecords - a.totalRecords;
        return b.latestSortKey.localeCompare(a.latestSortKey) || a.name.localeCompare(b.name, 'ja');
      });
      const sig = makeVariantIgnoreSignature(sortedGrp.map(x => x.name));
      const rolesSet = new Set();
      sortedGrp.forEach(it => {
        ['music', 'illustration', 'movie', 'mix'].forEach(rk => {
          if (it.roleCounts[rk] > 0) rolesSet.add(rk);
        });
      });
      const grpObj = {
        sig,
        canonical: sortedGrp[0].name,
        names: sortedGrp.map(x => x.name),
        label: sortedGrp.map(x => x.name).join(' / '),
        rolesSet,
        totalWeight: sortedGrp.reduce((acc, x) => acc + x.activityWeight, 0)
      };
      if (isVariantGroupIgnored('credit', sig)) {
        ignoredGroups.push(grpObj);
        return;
      }
      sortedGrp.forEach(item => {
        item.inVariantGroup = true;
        item.variantGroupSig = sig;
      });
      variantGroups.push(grpObj);
    });
    variantGroups.sort((a, b) => b.totalWeight - a.totalWeight);

    return { entries, variantGroups, ignoredGroups };
  }

  // Short動画タイトルから末尾の #Shorts 等を除いた純粋な曲名を抽出
  function extractCleanShortSongTitle(rawTitle) {
    const s = cleanSingleLineField(rawTitle);
    if (!s) return '';
    const stripped = s.replace(/\s*#shorts?\b.*$/i, '').trim();
    return stripped || s;
  }

  // セトリ曲名の表記ゆれ検出用キー（記号・スペース・かなカナ差・末尾の副題括弧・#Shortsを吸収）
  function normalizeSongVariantGroupKey(title) {
    const raw = extractCleanShortSongTitle(title);
    if (!raw) return '';
    const strict = normalizeSongMatchKey(raw)
      .replace(/[♪♫♬♩☆★♡♥❤♦♣♠■□◆◇●○◎△▲▽▼※†‡°]+/g, '');
    let stripped = raw
      .replace(/\s*【[^】]+】\s*$/g, '')
      .replace(/\s*[（(][^）)]*(?:ver\.?|version|arrange|cover|short|shorts|inst|feat\.?|ft\.?|歌ってみた|カバー)[^）)]*[）)]\s*$/gi, '')
      .trim();
    const baseKey = normalizeSongMatchKey(stripped)
      .replace(/[♪♫♬♩☆★♡♥❤♦♣♠■□◆◇●○◎△▲▽▼※†‡°]+/g, '');
    if (baseKey.length >= 3) return baseKey;
    return strict;
  }

  function collectSongCatalogAndVariants() {
    const mvTitlesSet = new Set();
    const mvByVariantKey = {};
    (appData.fullVideos || []).forEach(v => {
      const t = cleanSingleLineField(v && v.title);
      if (!t) return;
      mvTitlesSet.add(t);
      const vk = normalizeSongVariantGroupKey(t);
      if (vk && !mvByVariantKey[vk]) mvByVariantKey[vk] = t;
    });

    const shortTitlesSet = new Set();
    const shortByVariantKey = {};
    (appData.shortVideos || []).forEach(v => {
      const t = extractCleanShortSongTitle(v && v.title);
      if (!t) return;
      shortTitlesSet.add(t);
      const vk = normalizeSongVariantGroupKey(t);
      if (vk && !shortByVariantKey[vk]) shortByVariantKey[vk] = t;
    });

    const relTitlesSet = new Set();
    const relByVariantKey = {};
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      getReleaseEffectiveTracks(rel).forEach(tr => {
        if (!tr || tr.isNotSung) return;
        const t = cleanSingleLineField(tr && tr.title);
        if (!t) return;
        relTitlesSet.add(t);
        const vk = normalizeSongVariantGroupKey(t);
        if (vk && !relByVariantKey[vk]) relByVariantKey[vk] = t;
      });
    });

    const map = {};
    const ensureEntry = (title) => {
      if (!map[title]) {
        map[title] = {
          name: title,
          normKey: normalizeSongVariantGroupKey(title),
          setlistCount: 0,
          releaseTrackCount: 0,
          fullVideoCount: 0,
          shortVideoCount: 0,
          totalRecords: 0,
          sessions: new Set(),
          releaseUids: new Set(),
          releaseNames: new Set(),
          typeCounts: {},
          latestDateStr: '',
          latestSortKey: '',
          mvExactMatch: mvTitlesSet.has(title),
          shortExactMatch: shortTitlesSet.has(title),
          relExactMatch: relTitlesSet.has(title),
          mvSuggestedTitle: '',
          shortSuggestedTitle: '',
          relSuggestedTitle: '',
          inVariantGroup: false
        };
      }
      return map[title];
    };

    (appData.setlist || []).forEach(r => {
      if (!r || isSetlistRowNotSung(r)) return;
      const title = String(r.title || '').trim();
      if (!title) return;
      const rec = ensureEntry(title);
      rec.setlistCount += 1;
      rec.totalRecords += 1;
      rec.sessions.add(`${r.dateStr || ''}__${r.streamTitle || ''}`);
      const tp = normalizeSetlistType(r.type);
      rec.typeCounts[tp] = (rec.typeCounts[tp] || 0) + 1;
      const sk = String(r.sortKey || '').slice(0, 8);
      if (sk && sk >= rec.latestSortKey) {
        rec.latestSortKey = sk;
        rec.latestDateStr = String(r.dateStr || '').split(' ')[0];
      }
    });

    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      const relName = cleanSingleLineField(rel.title || '(無題)');
      const sk = String(rel.sortKey || '').slice(0, 8);
      const ds = String(rel.dateStr || '').split(' ')[0];
      getReleaseEffectiveTracks(rel).forEach(tr => {
        if (!tr || tr.isNotSung) return;
        const title = cleanSingleLineField(tr && tr.title);
        if (!title) return;
        const rec = ensureEntry(title);
        rec.releaseTrackCount += 1;
        rec.totalRecords += 1;
        if (rel._uid) rec.releaseUids.add(rel._uid);
        if (relName) rec.releaseNames.add(relName);
        if (sk && sk >= rec.latestSortKey) {
          rec.latestSortKey = sk;
          rec.latestDateStr = ds;
        }
      });
    });

    // Setlist・Release には未登場で Full動画 / Short動画 のみに存在する楽曲も登録（本家URL管理の網羅性確保・表記ゆれ誤検知なし）
    const existingNormKeys = new Set(Object.values(map).map(e => e.normKey).filter(Boolean));
    (appData.fullVideos || []).forEach(v => {
      if (!v || (typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : v.isExcluded)) return;
      const title = cleanSingleLineField(v.title || '');
      if (!title) return;
      const vk = normalizeSongVariantGroupKey(title);
      if (map[title] || (vk && !existingNormKeys.has(vk))) {
        const rec = ensureEntry(title);
        rec.fullVideoCount += 1;
        rec.totalRecords += 1;
        if (vk) existingNormKeys.add(vk);
        const sk = String(v.sortKey || '').slice(0, 8);
        if (sk && sk >= rec.latestSortKey) {
          rec.latestSortKey = sk;
          rec.latestDateStr = String(v.dateStr || '').split(' ')[0];
        }
      }
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v || v.isExcluded) return;
      const title = extractCleanShortSongTitle(v.title || '');
      if (!title) return;
      const vk = normalizeSongVariantGroupKey(title);
      if (map[title] || (vk && !existingNormKeys.has(vk))) {
        const rec = ensureEntry(title);
        rec.shortVideoCount += 1;
        rec.totalRecords += 1;
        if (vk) existingNormKeys.add(vk);
        const sk = String(v.sortKey || '').slice(0, 8);
        if (sk && sk >= rec.latestSortKey) {
          rec.latestSortKey = sk;
          rec.latestDateStr = String(v.dateStr || '').split(' ')[0];
        }
      }
    });

    const entries = Object.values(map).map(e => ({
      ...e,
      sessionCount: e.sessions.size,
      releaseCount: e.releaseUids.size,
      releaseNamesList: Array.from(e.releaseNames),
      activityWeight: e.setlistCount + e.releaseUids.size + e.fullVideoCount + e.shortVideoCount
    }));

    const byNorm = {};
    entries.forEach(e => {
      if (!e.normKey) return;
      if (!byNorm[e.normKey]) byNorm[e.normKey] = [];
      byNorm[e.normKey].push(e);
    });

    const variantGroups = [];
    const ignoredGroups = [];
    Object.entries(byNorm).forEach(([vk, grp]) => {
      const mvCand = mvByVariantKey[vk] || '';
      const shortCand = shortByVariantKey[vk] || '';
      const relCand = relByVariantKey[vk] || '';
      if (grp.length >= 2) {
        const sortedGrp = grp.slice().sort((a, b) => {
          if (a.mvExactMatch !== b.mvExactMatch) return a.mvExactMatch ? -1 : 1;
          if (a.relExactMatch !== b.relExactMatch) return a.relExactMatch ? -1 : 1;
          if (a.shortExactMatch !== b.shortExactMatch) return a.shortExactMatch ? -1 : 1;
          if (b.totalRecords !== a.totalRecords) return b.totalRecords - a.totalRecords;
          return b.latestSortKey.localeCompare(a.latestSortKey) || a.name.localeCompare(b.name, 'ja');
        });
        const sigTokens = sortedGrp.map(x => x.name);
        if (mvCand && !sigTokens.includes(mvCand)) sigTokens.push(`MV:${mvCand}`);
        if (relCand && relCand !== mvCand && !sigTokens.includes(relCand)) sigTokens.push(`Release:${relCand}`);
        if (shortCand && shortCand !== mvCand && shortCand !== relCand && !sigTokens.includes(shortCand)) sigTokens.push(`Short:${shortCand}`);
        const sig = makeVariantIgnoreSignature(sigTokens);
        const topHasAuthMatch = sortedGrp[0].mvExactMatch || sortedGrp[0].relExactMatch || sortedGrp[0].shortExactMatch;
        const canonical = topHasAuthMatch ? sortedGrp[0].name : (mvCand || relCand || shortCand || sortedGrp[0].name);
        const grpObj = {
          sig,
          canonical,
          names: sortedGrp.map(x => x.name),
          label: sortedGrp.map(x => x.name).join(' / '),
          totalWeight: sortedGrp.reduce((acc, x) => acc + x.totalRecords, 0)
        };
        if (isVariantGroupIgnored('song', sig)) {
          ignoredGroups.push(grpObj);
          return;
        }
        sortedGrp.forEach(item => {
          item.inVariantGroup = true;
          item.variantGroupSig = sig;
          if (mvCand && mvCand !== item.name) item.mvSuggestedTitle = mvCand;
          if (relCand && relCand !== item.name && relCand !== mvCand) item.relSuggestedTitle = relCand;
          if (shortCand && shortCand !== item.name && shortCand !== mvCand && shortCand !== relCand) item.shortSuggestedTitle = shortCand;
        });
        variantGroups.push(grpObj);
      } else if (grp.length === 1) {
        const item = grp[0];
        let flaggedPrimary = false;

        // 1. Full動画(MV)タイトルとの表記差チェック
        if (mvCand && item.name !== mvCand) {
          const mvSig = makeVariantIgnoreSignature([item.name, `MV:${mvCand}`]);
          const mvGrpObj = {
            sig: mvSig,
            canonical: mvCand,
            names: [item.name],
            label: `${item.name} ⇄ MV:${mvCand}`,
            totalWeight: item.totalRecords
          };
          if (isVariantGroupIgnored('song', mvSig)) {
            ignoredGroups.push(mvGrpObj);
          } else {
            item.inVariantGroup = true;
            item.variantGroupSig = mvSig;
            item.mvSuggestedTitle = mvCand;
            variantGroups.push(mvGrpObj);
            flaggedPrimary = true;
          }
        }

        // 2. Release収録曲タイトルとの表記差チェック
        if (relCand && item.name !== relCand && relCand !== mvCand && !item.mvExactMatch) {
          const relSig = makeVariantIgnoreSignature([item.name, `Release:${relCand}`]);
          const relGrpObj = {
            sig: relSig,
            canonical: relCand,
            names: [item.name],
            label: `${item.name} ⇄ Release:${relCand}`,
            totalWeight: item.totalRecords
          };
          if (isVariantGroupIgnored('song', relSig)) {
            ignoredGroups.push(relGrpObj);
          } else {
            item.relSuggestedTitle = relCand;
            if (!flaggedPrimary) {
              item.inVariantGroup = true;
              item.variantGroupSig = relSig;
              variantGroups.push(relGrpObj);
              flaggedPrimary = true;
            }
          }
        }

        // 3. Short動画タイトルとの表記差チェック（FullまたはReleaseと既に完全一致している曲は不要な候補を出さない）
        if (shortCand && item.name !== shortCand && shortCand !== mvCand && shortCand !== relCand && !item.mvExactMatch && !item.relExactMatch) {
          const shSig = makeVariantIgnoreSignature([item.name, `Short:${shortCand}`]);
          const shGrpObj = {
            sig: shSig,
            canonical: shortCand,
            names: [item.name],
            label: `${item.name} ⇄ Short:${shortCand}`,
            totalWeight: item.totalRecords
          };
          if (isVariantGroupIgnored('song', shSig)) {
            ignoredGroups.push(shGrpObj);
          } else {
            item.shortSuggestedTitle = shortCand;
            if (!flaggedPrimary) {
              item.inVariantGroup = true;
              item.variantGroupSig = shSig;
              variantGroups.push(shGrpObj);
            }
          }
        }
      }
    });
    variantGroups.sort((a, b) => b.totalWeight - a.totalWeight);

    return { entries, variantGroups, ignoredGroups };
  }

  function getActiveVariantSubModeState() {
    if (variantFixSubMode === 'song') {
      return {
        mode: 'song',
        selectedSet: songMergeSelectedSet,
        isManual: isSongTargetManual,
        setManual: v => { isSongTargetManual = v; },
        catalogCache: songCatalogCache,
        variantGroupsCache: songVariantGroupsCache
      };
    }
    if (variantFixSubMode === 'credit') {
      return {
        mode: 'credit',
        selectedSet: creditMergeSelectedSet,
        isManual: isCreditTargetManual,
        setManual: v => { isCreditTargetManual = v; },
        catalogCache: creditCatalogCache,
        variantGroupsCache: creditVariantGroupsCache
      };
    }
    return {
      mode: 'collab',
      selectedSet: collabMergeSelectedSet,
      isManual: isCollabTargetManual,
      setManual: v => { isCollabTargetManual = v; },
      catalogCache: collabCatalogCache,
      variantGroupsCache: collabVariantGroupsCache
    };
  }

  function updateCollabMergeSummaryBar() {
    const sumEl = el('collabMergeSelectionSummary');
    const clrBtn = el('collabMergeClearSelBtn');
    const inp = el('collabMergeTargetInput');
    const st = getActiveVariantSubModeState();
    const isSong = st.mode === 'song';
    const isCredit = st.mode === 'credit';

    const selectedArr = Array.from(st.selectedSet);
    if (clrBtn) clrBtn.classList.toggle('hidden', selectedArr.length === 0);
    if (sumEl) {
      if (!selectedArr.length) {
        sumEl.textContent = isSong
          ? '変更・統一したい曲名にチェックを入れてください（Setlist・Release収録曲の改名・統合が可能）'
          : (isCredit
              ? '変更・統一したいクレジット名にチェックを入れてください（1名の改名・複数表記の統合どちらも可）'
              : '変更・統一したいコラボ名にチェックを入れてください（複数選択可）');
      } else {
        const preview = selectedArr.slice(0, 3).join(' / ') + (selectedArr.length > 3 ? ` ほか${selectedArr.length - 3}件` : '');
        sumEl.textContent = `選択中 (${selectedArr.length}${isSong ? '曲' : '名'})：${preview}`;
      }
    }
    if (inp && !st.isManual) {
      if (!selectedArr.length) {
        inp.value = '';
      } else {
        const selectedEntries = st.catalogCache.filter(e => st.selectedSet.has(e.name));
        if (selectedEntries.length) {
          if (isSong) {
            selectedEntries.sort((a, b) => {
              if (a.mvExactMatch !== b.mvExactMatch) return a.mvExactMatch ? -1 : 1;
              if (a.relExactMatch !== b.relExactMatch) return a.relExactMatch ? -1 : 1;
              if (a.shortExactMatch !== b.shortExactMatch) return a.shortExactMatch ? -1 : 1;
              return b.totalRecords - a.totalRecords || a.name.localeCompare(b.name, 'ja');
            });
            const top = selectedEntries[0];
            if (top.mvExactMatch || top.relExactMatch || top.shortExactMatch) {
              inp.value = top.name;
            } else if (selectedEntries.length === 1 && (top.mvSuggestedTitle || top.relSuggestedTitle || top.shortSuggestedTitle)) {
              inp.value = top.mvSuggestedTitle || top.relSuggestedTitle || top.shortSuggestedTitle;
            } else {
              inp.value = top.name;
            }
          } else {
            selectedEntries.sort((a, b) => {
              if (b.activityWeight !== a.activityWeight) return b.activityWeight - a.activityWeight;
              const aHon = hasTrailingHonorific(a.name) ? 1 : 0;
              const bHon = hasTrailingHonorific(b.name) ? 1 : 0;
              if (aHon !== bHon) return aHon - bHon;
              return b.totalRecords - a.totalRecords || a.name.localeCompare(b.name, 'ja');
            });
            inp.value = selectedEntries[0].name;
          }
        }
      }
    }
  }

  window.onCollabMergeSortChange = function (val) {
    collabMergeSortMode = val || 'variant';
    renderEditFinderList();
  };

  window.onCollabMergeTargetManualInput = function () {
    const v = (el('collabMergeTargetInput')?.value || '').trim();
    getActiveVariantSubModeState().setManual(v !== '');
  };

  window.clearCollabMergeSelection = function () {
    const st = getActiveVariantSubModeState();
    st.selectedSet.clear();
    st.setManual(false);
    if (el('collabMergeTargetInput')) el('collabMergeTargetInput').value = '';
    renderEditFinderList();
  };

  window.toggleCollabMergeRow = function (idx) {
    const st = getActiveVariantSubModeState();
    const entry = st.catalogCache[idx];
    if (!entry) return;
    if (st.selectedSet.has(entry.name)) st.selectedSet.delete(entry.name);
    else st.selectedSet.add(entry.name);
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  window.setCollabMergeCanonicalByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const st = getActiveVariantSubModeState();
    const entry = st.catalogCache[idx];
    if (!entry) return;
    st.selectedSet.add(entry.name);
    st.setManual(true);
    const inp = el('collabMergeTargetInput');
    if (inp) inp.value = entry.name;
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  window.applyMvSuggestedSongTitleByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = songCatalogCache[idx];
    if (!entry || !entry.mvSuggestedTitle) return;
    songMergeSelectedSet.add(entry.name);
    isSongTargetManual = true;
    const inp = el('collabMergeTargetInput');
    if (inp) inp.value = entry.mvSuggestedTitle;
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  window.applyShortSuggestedSongTitleByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = songCatalogCache[idx];
    if (!entry || !entry.shortSuggestedTitle) return;
    songMergeSelectedSet.add(entry.name);
    isSongTargetManual = true;
    const inp = el('collabMergeTargetInput');
    if (inp) inp.value = entry.shortSuggestedTitle;
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  window.applyRelSuggestedSongTitleByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = songCatalogCache[idx];
    if (!entry || !entry.relSuggestedTitle) return;
    songMergeSelectedSet.add(entry.name);
    isSongTargetManual = true;
    const inp = el('collabMergeTargetInput');
    if (inp) inp.value = entry.relSuggestedTitle;
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  function addIgnoredVariantSignature(subMode, sig, labelForToast = '') {
    if (!sig) return;
    const store = ensureIgnoredVariantsStore();
    const list = subMode === 'song' ? store.song : (subMode === 'credit' ? store.credit : store.collab);
    if (!list.includes(sig)) {
      list.push(sig);
    }
    const activeSet = subMode === 'song' ? songMergeSelectedSet : (subMode === 'credit' ? creditMergeSelectedSet : collabMergeSelectedSet);
    sig.split('||').forEach(tok => {
      activeSet.delete(tok);
      if (tok.startsWith('MV:')) activeSet.delete(tok.slice(3));
      if (tok.startsWith('Short:')) activeSet.delete(tok.slice(6));
      if (tok.startsWith('Release:')) activeSet.delete(tok.slice(8));
    });
    saveStateToLocal();
    markPendingChanges(1);
    renderEditFinderList();
    showToast(labelForToast ? `「${labelForToast}」を表記ゆれ候補から除きました` : '表記ゆれ候補から除きました');
  }

  window.ignoreVariantGroupByIdx = function (grpIdx, ev) {
    if (ev) ev.stopPropagation();
    const st = getActiveVariantSubModeState();
    const grp = st.variantGroupsCache[grpIdx];
    if (!grp || !grp.sig) return;
    addIgnoredVariantSignature(st.mode, grp.sig, grp.label);
  };

  window.ignoreVariantByEntryIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const st = getActiveVariantSubModeState();
    const entry = st.catalogCache[idx];
    if (!entry || !entry.variantGroupSig) return;
    addIgnoredVariantSignature(st.mode, entry.variantGroupSig, entry.name);
  };

  window.toggleIgnoredVariantsPanel = function () {
    showIgnoredVariantsPanel = !showIgnoredVariantsPanel;
    renderEditFinderList();
  };

  window.restoreIgnoredVariantByIdx = function (igIdx) {
    const grp = ignoredVariantGroupsCache[igIdx];
    if (!grp || !grp.sig) return;
    const store = ensureIgnoredVariantsStore();
    const key = variantFixSubMode === 'song' ? 'song' : (variantFixSubMode === 'credit' ? 'credit' : 'collab');
    store[key] = (store[key] || []).filter(s => s !== grp.sig);
    if (!store[key].length) showIgnoredVariantsPanel = false;
    saveStateToLocal();
    markPendingChanges(1);
    renderEditFinderList();
    showToast(`「${grp.label}」を表記ゆれ候補に戻しました`);
  };

  function buildVariantGroupsHeaderHtml(variantGroups, ignoredGroups) {
    ignoredVariantGroupsCache = ignoredGroups || [];
    const hasActive = variantGroups.length > 0;
    const hasIgnored = ignoredVariantGroupsCache.length > 0;
    if (!hasActive && !hasIgnored) return '';

    const dismissTip = variantFixSubMode === 'song' ? '別アレンジ等のため表記ゆれ候補から除く' : '別人等のため表記ゆれ候補から除く';
    let html = '<div class="w-full space-y-1.5">';
    html += '<div class="flex flex-wrap items-center gap-1.5">';
    if (hasActive) {
      html += `<span class="text-[10.5px] font-bold text-amber-700 shrink-0">表記ゆれ候補：</span>`;
      html += variantGroups.map((grp, gIdx) => {
        const label = grp.label || grp.names.join(' / ');
        return `<span class="variant-chip-group">
          <button type="button" onclick="selectCollabVariantGroup(${gIdx})" class="variant-chip-main" title="クリックで選択し「${escapeHtml(grp.canonical)}」を統一後にセット">${escapeHtml(label)}</button>
          <button type="button" onclick="ignoreVariantGroupByIdx(${gIdx}, event)" class="variant-chip-dismiss" title="${dismissTip}">×</button>
        </span>`;
      }).join('');
    } else {
      html += `<span class="text-[10.5px] font-semibold text-slate-400">未処理の表記ゆれ候補はありません</span>`;
    }

    if (hasIgnored) {
      html += `<button type="button" onclick="toggleIgnoredVariantsPanel()" class="ml-auto px-2 py-0.5 rounded-[3px] border border-slate-200 bg-white hover:bg-purple-50 text-[10px] font-bold text-slate-500 cursor-pointer whitespace-nowrap">候補除外済 (${ignoredVariantGroupsCache.length}組) ${showIgnoredVariantsPanel ? '▴' : '▾'}</button>`;
    }
    html += '</div>';

    if (hasIgnored && showIgnoredVariantsPanel) {
      html += `<div class="p-2 rounded-[3px] bg-slate-50 border border-slate-200/80 flex flex-wrap items-center gap-1.5">
        <span class="text-[10px] font-bold text-slate-500 shrink-0">除外中（クリックで候補に戻す）：</span>
        ${ignoredVariantGroupsCache.map((grp, igIdx) => `
          <button type="button" onclick="restoreIgnoredVariantByIdx(${igIdx})" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-white hover:bg-purple-50 border border-slate-200 text-[10px] font-semibold text-slate-600 cursor-pointer" title="クリックで表記ゆれ候補に戻す">
            <span>${escapeHtml(grp.label)}</span>
            <span class="text-purple-700 font-bold">戻す</span>
          </button>
        `).join('')}
      </div>`;
    }
    html += '</div>';
    return html;
  }

  window.selectCollabVariantGroup = function (grpIdx) {
    const st = getActiveVariantSubModeState();
    const grp = st.variantGroupsCache[grpIdx];
    if (!grp) return;
    st.selectedSet.clear();
    (grp.names || []).forEach(n => st.selectedSet.add(n));
    st.setManual(true);
    const inp = el('collabMergeTargetInput');
    if (inp) inp.value = grp.canonical;
    updateCollabMergeSummaryBar();
    renderEditFinderList();
  };

  window.jumpFinderToCollabSource = function (idx, targetKind, ev) {
    if (ev) ev.stopPropagation();
    const st = getActiveVariantSubModeState();
    const entry = st.catalogCache[idx];
    if (!entry) return;
    const ySel = el('finderYearSelect');
    if (ySel) ySel.value = 'all';
    const sInp = el('finderSearchInput');
    if (sInp) sInp.value = entry.name;
    setFinderKind(targetKind);
  };

  function replacePersonNamesInField(rawStr, oldNamesSet, targetName) {
    const orig = String(rawStr == null ? '' : rawStr);
    if (!orig.trim()) return { changed: false, value: orig };
    const tokens = splitPersonNames(orig);
    if (!tokens.length) return { changed: false, value: orig };

    let hitOld = false;
    let renamedAny = false;
    const mapped = [];
    tokens.forEach(tok => {
      if (oldNamesSet.has(tok)) {
        hitOld = true;
        if (tok !== targetName) renamedAny = true;
        if (!mapped.includes(targetName)) mapped.push(targetName);
      } else {
        if (!mapped.includes(tok)) mapped.push(tok);
      }
    });

    if (!hitOld) return { changed: false, value: orig };
    const hadDuplicateCollapse = mapped.length < tokens.length;
    if (!renamedAny && !hadDuplicateCollapse) return { changed: false, value: orig };
    return { changed: true, value: mapped.join(', ') };
  }

  function replaceCreditNamesInField(rawStr, oldNamesSet, targetTokens) {
    const orig = String(rawStr == null ? '' : rawStr);
    if (!orig.trim()) return { changed: false, value: orig };
    const tokens = splitPersonNames(orig);
    if (!tokens.length) return { changed: false, value: orig };

    let hitOld = false;
    const mapped = [];
    tokens.forEach(tok => {
      if (oldNamesSet.has(tok)) {
        hitOld = true;
        targetTokens.forEach(tt => {
          if (tt && !mapped.includes(tt)) mapped.push(tt);
        });
      } else {
        if (!mapped.includes(tok)) mapped.push(tok);
      }
    });

    if (!hitOld) return { changed: false, value: orig };
    const nextVal = mapped.join(', ');
    if (nextVal === tokens.join(', ') && tokens.length === mapped.length && tokens.every((t, i) => t === mapped[i])) {
      return { changed: false, value: orig };
    }
    return { changed: true, value: nextVal };
  }

  window.executeCollabNameMerge = function () {
    if (variantFixSubMode === 'song') {
      if (!songMergeSelectedSet.size) {
        showToast('変更・統一したい曲名にチェックを入れてください');
        return;
      }
      const targetTitle = (el('collabMergeTargetInput')?.value || '').replace(/[\r\n]+/g, ' ').trim();
      if (!targetTitle) {
        showToast('統一後の曲名を入力してください');
        el('collabMergeTargetInput')?.focus();
        return;
      }

      let cntSetlist = 0;
      const affectedSessions = new Set();
      (appData.setlist || []).forEach(r => {
        if (!r) return;
        const cur = String(r.title || '').trim();
        if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
          cntSetlist += 1;
          affectedSessions.add(`${r.dateStr || ''}__${r.streamTitle || ''}`);
        }
      });

      let cntReleaseTracks = 0;
      const affectedReleases = new Set();
      (appData.releases || []).forEach(rel => {
        if (!rel) return;
        if (Array.isArray(rel.tracks) && rel.tracks.length > 0) {
          rel.tracks.forEach(tr => {
            const cur = cleanSingleLineField(tr && tr.title);
            if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
              cntReleaseTracks += 1;
              affectedReleases.add(rel._uid || rel.title);
            }
          });
        } else if (rel.title && /single|シングル|digital|配信/i.test(String(rel.type || ''))) {
          const cur = cleanSingleLineField(rel.title);
          if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
            cntReleaseTracks += 1;
            affectedReleases.add(rel._uid || rel.title);
          }
        }
      });

      const totalUpdated = cntSetlist + cntReleaseTracks;
      if (totalUpdated === 0) {
        showToast('すでに統一後の曲名と一致しているため変更対象がありません');
        return;
      }

      const fromTitles = Array.from(songMergeSelectedSet).filter(t => t !== targetTitle);
      const fromLabel = fromTitles.join(' / ');
      const targetSummaryParts = [];
      if (cntSetlist > 0) targetSummaryParts.push(`Setlist ${cntSetlist}曲（${affectedSessions.size}枠）`);
      if (cntReleaseTracks > 0) targetSummaryParts.push(`Release ${cntReleaseTracks}曲（${affectedReleases.size}作）`);
      const ok = window.confirm(
        `以下の曲名を「${targetTitle}」へ一括統一しますか？\n\n` +
        `変更前：${fromLabel}\n` +
        `統一後：${targetTitle}\n` +
        `更新対象：${targetSummaryParts.join(' ／ ')}`
      );
      if (!ok) return;

      if (typeof migrateSongMetaKey === 'function') {
        fromTitles.forEach(oldT => migrateSongMetaKey(oldT, targetTitle));
      }
      (appData.setlist || []).forEach(r => {
        if (!r) return;
        const cur = String(r.title || '').trim();
        if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
          r.title = targetTitle;
        }
      });
      (appData.releases || []).forEach(rel => {
        if (!rel) return;
        if (Array.isArray(rel.tracks) && rel.tracks.length > 0) {
          const prevTrack0Title = cleanSingleLineField(rel.tracks[0] && rel.tracks[0].title);
          const wasSingleSameTitle = rel.tracks.length === 1 && cleanSingleLineField(rel.title) === prevTrack0Title;
          let track0Renamed = false;
          rel.tracks.forEach((tr, tIdx) => {
            const cur = cleanSingleLineField(tr && tr.title);
            if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
              tr.title = targetTitle;
              if (tIdx === 0) track0Renamed = true;
            }
          });
          if (track0Renamed && wasSingleSameTitle && /single|シングル|digital|配信/i.test(String(rel.type || ''))) {
            rel.title = targetTitle;
          }
        } else if (rel.title && /single|シングル|digital|配信/i.test(String(rel.type || ''))) {
          const cur = cleanSingleLineField(rel.title);
          if (songMergeSelectedSet.has(cur) && cur !== targetTitle) {
            rel.title = targetTitle;
          }
        }
      });

      songMergeSelectedSet.clear();
      isSongTargetManual = false;
      if (el('collabMergeTargetInput')) el('collabMergeTargetInput').value = '';

      saveStateToLocal();
      (getBridge() && getBridge().populateDatalists());
      renderAll();
      markPendingChanges(totalUpdated);
      renderEditFinderList();
      showToast(`曲名を「${targetTitle}」に統一しました（${targetSummaryParts.join('・')}）`);
      return;
    }

    if (variantFixSubMode === 'credit') {
      if (!creditMergeSelectedSet.size) {
        showToast('変更・統一したいクレジット名にチェックを入れてください');
        return;
      }
      const rawTarget = (el('collabMergeTargetInput')?.value || '').replace(/[\r\n]+/g, ' ').trim();
      const targetTokens = Array.from(new Set(splitPersonNames(rawTarget).map(cleanSingleLineField).filter(n => !isEmptyCreditPlaceholder(n))));
      if (!targetTokens.length) {
        showToast('統一後のクレジット名を入力してください');
        el('collabMergeTargetInput')?.focus();
        return;
      }
      const targetDisplay = targetTokens.join(', ');

      let cntFull = 0, cntShort = 0, cntRelease = 0;
      const roleHitCounts = { music: 0, illustration: 0, movie: 0, mix: 0 };

      (appData.fullVideos || []).forEach(v => {
        if (!v) return;
        const cMusic = replaceCreditNamesInField(v.composer, creditMergeSelectedSet, targetTokens).changed;
        const cIllust = replaceCreditNamesInField(v.illustrator, creditMergeSelectedSet, targetTokens).changed;
        const cMovie = replaceCreditNamesInField(v.movie, creditMergeSelectedSet, targetTokens).changed;
        const cMix = replaceCreditNamesInField(v.mix, creditMergeSelectedSet, targetTokens).changed;
        if (cMusic) roleHitCounts.music += 1;
        if (cIllust) roleHitCounts.illustration += 1;
        if (cMovie) roleHitCounts.movie += 1;
        if (cMix) roleHitCounts.mix += 1;
        if (cMusic || cIllust || cMovie || cMix) cntFull += 1;
      });

      (appData.shortVideos || []).forEach(v => {
        if (!v) return;
        const cMusic = replaceCreditNamesInField(v.composer, creditMergeSelectedSet, targetTokens).changed;
        const cIllust = replaceCreditNamesInField(v.illustrator, creditMergeSelectedSet, targetTokens).changed;
        const cMovie = replaceCreditNamesInField(v.movie, creditMergeSelectedSet, targetTokens).changed;
        const cMix = replaceCreditNamesInField(v.mix, creditMergeSelectedSet, targetTokens).changed;
        if (cMusic) roleHitCounts.music += 1;
        if (cIllust) roleHitCounts.illustration += 1;
        if (cMovie) roleHitCounts.movie += 1;
        if (cMix) roleHitCounts.mix += 1;
        if (cMusic || cIllust || cMovie || cMix) cntShort += 1;
      });

      (appData.releases || []).forEach(rel => {
        if (!rel) return;
        let hitRel = false;
        if (replaceCreditNamesInField(rel.illustrator, creditMergeSelectedSet, targetTokens).changed) {
          roleHitCounts.illustration += 1;
          hitRel = true;
        }
        (rel.tracks || []).forEach(tr => {
          if (tr && replaceCreditNamesInField(tr.composer, creditMergeSelectedSet, targetTokens).changed) {
            roleHitCounts.music += 1;
            hitRel = true;
          }
        });
        if (hitRel) cntRelease += 1;
      });

      const totalChanged = cntFull + cntShort + cntRelease;
      if (totalChanged === 0) {
        showToast('すでに統一後のクレジット名と一致しているため変更対象がありません');
        return;
      }

      const fromNames = Array.from(creditMergeSelectedSet).filter(n => n !== targetDisplay);
      const fromLabel = fromNames.length ? fromNames.join(' / ') : Array.from(creditMergeSelectedSet).join(' / ');
      const detailParts = [
        cntFull ? `Full ${cntFull}件` : '',
        cntShort ? `Short ${cntShort}件` : '',
        cntRelease ? `Release ${cntRelease}作` : ''
      ].filter(Boolean).join(' / ');
      const roleParts = [
        roleHitCounts.music ? `Music ${roleHitCounts.music}` : '',
        roleHitCounts.illustration ? `Illust ${roleHitCounts.illustration}` : '',
        roleHitCounts.movie ? `Movie ${roleHitCounts.movie}` : '',
        roleHitCounts.mix ? `MIX ${roleHitCounts.mix}` : ''
      ].filter(Boolean).join('・');

      const ok = window.confirm(
        `以下のクレジット名を「${targetDisplay}」へ一括統一しますか？\n\n` +
        `変更前：${fromLabel}\n` +
        `統一後：${targetDisplay}\n` +
        `更新対象：計${totalChanged}件（${detailParts}${roleParts ? ` ／ ${roleParts}` : ''}）`
      );
      if (!ok) return;

      const applyField = (obj, key) => {
        if (!obj || !obj[key]) return;
        const res = replaceCreditNamesInField(obj[key], creditMergeSelectedSet, targetTokens);
        if (res.changed) obj[key] = res.value;
      };

      (appData.fullVideos || []).forEach(v => {
        applyField(v, 'composer');
        applyField(v, 'illustrator');
        applyField(v, 'movie');
        applyField(v, 'mix');
      });
      (appData.shortVideos || []).forEach(v => {
        applyField(v, 'composer');
        applyField(v, 'illustrator');
        applyField(v, 'movie');
        applyField(v, 'mix');
      });
      (appData.releases || []).forEach(rel => {
        if (!rel) return;
        applyField(rel, 'illustrator');
        (rel.tracks || []).forEach(tr => applyField(tr, 'composer'));
      });

      ['editFieldComposer', 'editFieldIllustrator', 'editFieldMovie', 'editFieldMix', 'editFieldRelIllustrator'].forEach(id => {
        const node = el(id);
        if (node && node.value) {
          const r = replaceCreditNamesInField(node.value, creditMergeSelectedSet, targetTokens);
          if (r.changed) node.value = r.value;
        }
      });

      creditMergeSelectedSet.clear();
      isCreditTargetManual = false;
      if (el('collabMergeTargetInput')) el('collabMergeTargetInput').value = '';

      saveStateToLocal();
      (getBridge() && getBridge().populateDatalists());
      renderAll();
      markPendingChanges(totalChanged);
      renderEditFinderList();
      showToast(`クレジット名を「${targetDisplay}」に統一しました（計${totalChanged}件更新）`);
      return;
    }

    if (!collabMergeSelectedSet.size) {
      showToast('変更・統一したいコラボ名にチェックを入れてください');
      return;
    }
    const rawTarget = (el('collabMergeTargetInput')?.value || '').trim();
    const targetName = rawTarget.replace(/[,、\r\n]+/g, ' ').trim();
    if (!targetName) {
      showToast('統一後の名前を入力してください');
      el('collabMergeTargetInput')?.focus();
      return;
    }

    let cntStream = 0, cntFull = 0, cntShort = 0, cntSetlist = 0, cntEvent = 0, cntRelease = 0, cntYoutube = 0;
    (appData.streams || []).forEach(s => {
      if (s && replacePersonNamesInField(s.collab, collabMergeSelectedSet, targetName).changed) cntStream += 1;
    });
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      const c1 = replacePersonNamesInField(v.vocal, collabMergeSelectedSet, targetName).changed;
      const c2 = replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName).changed;
      if (c1 || c2) cntFull += 1;
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      const c1 = replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName).changed;
      const c2 = replacePersonNamesInField(v.vocal, collabMergeSelectedSet, targetName).changed;
      if (c1 || c2) cntShort += 1;
    });
    (appData.setlist || []).forEach(r => {
      if (r && replacePersonNamesInField(r.collab, collabMergeSelectedSet, targetName).changed) cntSetlist += 1;
    });
    (appData.events || []).forEach(e => {
      if (e && replacePersonNamesInField(e.collab, collabMergeSelectedSet, targetName).changed) cntEvent += 1;
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      let hit = replacePersonNamesInField(rel.collab, collabMergeSelectedSet, targetName).changed;
      (rel.tracks || []).forEach(tr => {
        if (tr && replacePersonNamesInField(tr.collab, collabMergeSelectedSet, targetName).changed) hit = true;
      });
      if (hit) cntRelease += 1;
    });
    (appData.youtubeVideos || []).forEach(v => {
      if (v && replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName).changed) cntYoutube += 1;
    });

    const totalChanged = cntStream + cntFull + cntShort + cntSetlist + cntEvent + cntRelease + cntYoutube;
    if (totalChanged === 0) {
      showToast('すでに統一後の名前と一致しているため変更対象がありません');
      return;
    }

    const fromNames = Array.from(collabMergeSelectedSet).filter(n => n !== targetName);
    const fromLabel = fromNames.length ? fromNames.join(' / ') : targetName;
    const detailParts = [
      cntStream ? `配信 ${cntStream}件` : '',
      cntFull ? `Full ${cntFull}件` : '',
      cntShort ? `Short ${cntShort}件` : '',
      cntSetlist ? `Setlist ${cntSetlist}曲` : '',
      cntEvent ? `Event ${cntEvent}件` : '',
      cntRelease ? `Release ${cntRelease}作` : '',
      cntYoutube ? `Youtube ${cntYoutube}件` : ''
    ].filter(Boolean).join(' / ');

    const ok = window.confirm(
      `以下のコラボ名を「${targetName}」へ一括統一しますか？\n\n` +
      `変更前：${fromLabel}\n` +
      `統一後：${targetName}\n` +
      `更新対象：計${totalChanged}件（${detailParts}）`
    );
    if (!ok) return;

    (appData.streams || []).forEach(s => {
      if (!s || !s.collab) return;
      const res = replacePersonNamesInField(s.collab, collabMergeSelectedSet, targetName);
      if (res.changed) s.collab = res.value;
    });
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      if (v.vocal) {
        const r1 = replacePersonNamesInField(v.vocal, collabMergeSelectedSet, targetName);
        if (r1.changed) v.vocal = r1.value;
      }
      if (v.collab) {
        const r2 = replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName);
        if (r2.changed) v.collab = r2.value;
      }
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      if (v.collab) {
        const r1 = replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName);
        if (r1.changed) v.collab = r1.value;
      }
      if (v.vocal) {
        const r2 = replacePersonNamesInField(v.vocal, collabMergeSelectedSet, targetName);
        if (r2.changed) v.vocal = r2.value;
      }
    });
    (appData.setlist || []).forEach(r => {
      if (!r || !r.collab) return;
      const res = replacePersonNamesInField(r.collab, collabMergeSelectedSet, targetName);
      if (res.changed) r.collab = res.value;
    });
    (appData.events || []).forEach(e => {
      if (!e || !e.collab) return;
      const res = replacePersonNamesInField(e.collab, collabMergeSelectedSet, targetName);
      if (res.changed) e.collab = res.value;
    });
    (appData.youtubeVideos || []).forEach(v => {
      if (!v || !v.collab) return;
      const res = replacePersonNamesInField(v.collab, collabMergeSelectedSet, targetName);
      if (res.changed) v.collab = res.value;
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      if (rel.collab) {
        const rr = replacePersonNamesInField(rel.collab, collabMergeSelectedSet, targetName);
        if (rr.changed) rel.collab = rr.value;
      }
      (rel.tracks || []).forEach(tr => {
        if (tr && tr.collab) {
          const rt = replacePersonNamesInField(tr.collab, collabMergeSelectedSet, targetName);
          if (rt.changed) tr.collab = rt.value;
        }
      });
    });

    collabMergeSelectedSet.clear();
    isCollabTargetManual = false;
    if (el('collabMergeTargetInput')) el('collabMergeTargetInput').value = '';

    saveStateToLocal();
    (getBridge() && getBridge().populateDatalists());
    renderAll();
    markPendingChanges(totalChanged);
    (getBridge() && getBridge().renderCollabQuickPills());
    renderEditFinderList();
    showToast(`コラボ名を「${targetName}」に統一しました（計${totalChanged}件更新）`);
  };

  function stripDeletedNamesFromStr(rawStr, delSet, ensureYukimi = false) {
    const orig = String(rawStr == null ? '' : rawStr);
    if (!orig.trim()) return { changed: false, value: ensureYukimi ? '雪見' : '' };
    const tokens = splitPersonNames(orig);
    const kept = tokens.filter(t => !delSet.has(t));
    if (kept.length === tokens.length) return { changed: false, value: orig };
    if (ensureYukimi) {
      return { changed: true, value: ensureYukimiInVocalStr(kept.join(', ')) };
    }
    return { changed: true, value: kept.join(', ') };
  }

  function deleteRegisteredCollabNames(namesArray) {
    const cleanTargets = Array.from(new Set((namesArray || []).map(s => String(s || '').trim()).filter(s => !isExcludedSelfOrEmptyPerson(s))));
    if (!cleanTargets.length) return false;
    const delSet = new Set(cleanTargets);

    let cntStream = 0, cntFull = 0, cntShort = 0, cntSetlist = 0, cntEvent = 0, cntRelease = 0, cntYoutube = 0;
    (appData.streams || []).forEach(s => {
      if (s && stripDeletedNamesFromStr(s.collab, delSet, false).changed) cntStream += 1;
    });
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      const c1 = stripDeletedNamesFromStr(v.vocal, delSet, true).changed;
      const c2 = stripDeletedNamesFromStr(v.collab, delSet, false).changed;
      if (c1 || c2) cntFull += 1;
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      const c1 = stripDeletedNamesFromStr(v.collab, delSet, false).changed;
      const c2 = stripDeletedNamesFromStr(v.vocal, delSet, false).changed;
      if (c1 || c2) cntShort += 1;
    });
    (appData.setlist || []).forEach(r => {
      if (r && stripDeletedNamesFromStr(r.collab, delSet, false).changed) cntSetlist += 1;
    });
    (appData.events || []).forEach(e => {
      if (e && stripDeletedNamesFromStr(e.collab, delSet, false).changed) cntEvent += 1;
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      let hit = stripDeletedNamesFromStr(rel.collab, delSet, false).changed;
      (rel.tracks || []).forEach(tr => {
        if (tr && stripDeletedNamesFromStr(tr.collab, delSet, false).changed) hit = true;
      });
      if (hit) cntRelease += 1;
    });
    (appData.youtubeVideos || []).forEach(v => {
      if (v && stripDeletedNamesFromStr(v.collab, delSet, false).changed) cntYoutube += 1;
    });

    const totalAffected = cntStream + cntFull + cntShort + cntSetlist + cntEvent + cntRelease + cntYoutube;
    const labelStr = cleanTargets.length <= 4 ? cleanTargets.join(' / ') : `${cleanTargets.slice(0, 4).join(' / ')} ほか${cleanTargets.length - 4}名`;
    const detailParts = [
      cntStream ? `配信 ${cntStream}件` : '',
      cntFull ? `Full ${cntFull}件` : '',
      cntShort ? `Short ${cntShort}件` : '',
      cntSetlist ? `Setlist ${cntSetlist}曲` : '',
      cntEvent ? `Event ${cntEvent}件` : '',
      cntRelease ? `Release ${cntRelease}作` : '',
      cntYoutube ? `Youtube ${cntYoutube}件` : ''
    ].filter(Boolean).join(' / ');

    const msg = totalAffected > 0
      ? `登録済みのコラボ名「${labelStr}」を全データから削除しますか？\n\n` +
        `更新対象：計${totalAffected}件（${detailParts}）\n` +
        `※配信や動画・曲データ自体は削除されず、コラボ（Vocal）欄からこの名前のみ消去されます。`
      : `「${labelStr}」を入力欄・候補から消去しますか？`;

    if (!window.confirm(msg)) return false;

    (appData.streams || []).forEach(s => {
      if (!s || !s.collab) return;
      const res = stripDeletedNamesFromStr(s.collab, delSet, false);
      if (res.changed) {
        if (res.value) s.collab = res.value;
        else delete s.collab;
      }
    });
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      if (v.vocal) {
        const r1 = stripDeletedNamesFromStr(v.vocal, delSet, true);
        if (r1.changed) v.vocal = r1.value;
      }
      if (v.collab) {
        const r2 = stripDeletedNamesFromStr(v.collab, delSet, false);
        if (r2.changed) {
          if (r2.value) v.collab = r2.value;
          else delete v.collab;
        }
      }
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      if (v.collab) {
        const r1 = stripDeletedNamesFromStr(v.collab, delSet, false);
        if (r1.changed) {
          if (r1.value) v.collab = r1.value;
          else delete v.collab;
        }
      }
      if (v.vocal) {
        const r2 = stripDeletedNamesFromStr(v.vocal, delSet, false);
        if (r2.changed) {
          if (r2.value) v.vocal = r2.value;
          else delete v.vocal;
        }
      }
    });
    (appData.setlist || []).forEach(r => {
      if (!r || !r.collab) return;
      const res = stripDeletedNamesFromStr(r.collab, delSet, false);
      if (res.changed) {
        if (res.value) r.collab = res.value;
        else delete r.collab;
      }
    });
    (appData.youtubeVideos || []).forEach(v => {
      if (!v || !v.collab) return;
      const res = stripDeletedNamesFromStr(v.collab, delSet, false);
      if (res.changed) {
        if (res.value) v.collab = res.value;
        else delete v.collab;
      }
    });
    (appData.events || []).forEach(e => {
      if (!e || !e.collab) return;
      const res = stripDeletedNamesFromStr(e.collab, delSet, false);
      if (res.changed) {
        if (res.value) e.collab = res.value;
        else delete e.collab;
      }
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      if (rel.collab) {
        const rr = stripDeletedNamesFromStr(rel.collab, delSet, false);
        if (rr.changed) rel.collab = rr.value || '';
      }
      (rel.tracks || []).forEach(tr => {
        if (tr && tr.collab) {
          const rt = stripDeletedNamesFromStr(tr.collab, delSet, false);
          if (rt.changed) {
            if (rt.value) tr.collab = rt.value;
            else delete tr.collab;
          }
        }
      });
    });

    const colInp = el('editFieldCollab');
    if (colInp && colInp.value) {
      const rc = stripDeletedNamesFromStr(colInp.value, delSet, false);
      if (rc.changed) colInp.value = rc.value;
    }
    const vocInp = el('editFieldVocal');
    if (vocInp && vocInp.value) {
      const rv = stripDeletedNamesFromStr(vocInp.value, delSet, true);
      if (rv.changed) vocInp.value = rv.value;
    }
    let slRowChanged = false;
    (getBridge() ? getBridge().getSlBuilderRows() : []).forEach(row => {
      if (row && row.collab) {
        const rr = stripDeletedNamesFromStr(row.collab, delSet, false);
        if (rr.changed) {
          row.collab = rr.value;
          slRowChanged = true;
        }
      }
    });
    if (slRowChanged) (getBridge() && getBridge().renderSlBuilderRows());

    cleanTargets.forEach(n => collabMergeSelectedSet.delete(n));
    const targetInp = el('collabMergeTargetInput');
    if (targetInp && delSet.has(targetInp.value.trim())) {
      targetInp.value = '';
      isCollabTargetManual = false;
    }

    if (totalAffected > 0) {
      saveStateToLocal();
      (getBridge() && getBridge().populateDatalists());
      renderAll();
      markPendingChanges(totalAffected);
    } else {
      (getBridge() && getBridge().populateDatalists());
    }
    (getBridge() && getBridge().renderCollabQuickPills());
    if ((getBridge() ? getBridge().getContext().modalMode : 'create') === 'finder' && (getBridge() ? getBridge().getContext().finderKind : 'stream') === 'collab') {
      renderEditFinderList();
    }
    showToast(`コラボ名「${labelStr}」を削除しました${totalAffected > 0 ? `（計${totalAffected}件更新）` : ''}`);
    return true;
  }

  function deleteRegisteredCreditNames(namesArray) {
    const cleanTargets = Array.from(new Set((namesArray || []).map(cleanSingleLineField).filter(s => !isEmptyCreditPlaceholder(s))));
    if (!cleanTargets.length) return false;
    const delSet = new Set(cleanTargets);

    let cntFull = 0, cntShort = 0, cntRelease = 0;
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      if (['composer', 'illustrator', 'movie', 'mix'].some(k => stripDeletedNamesFromStr(v[k], delSet, false).changed)) cntFull += 1;
    });
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      if (['composer', 'illustrator', 'movie', 'mix'].some(k => stripDeletedNamesFromStr(v[k], delSet, false).changed)) cntShort += 1;
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      let hit = stripDeletedNamesFromStr(rel.illustrator, delSet, false).changed;
      (rel.tracks || []).forEach(tr => {
        if (tr && stripDeletedNamesFromStr(tr.composer, delSet, false).changed) hit = true;
      });
      if (hit) cntRelease += 1;
    });

    const totalAffected = cntFull + cntShort + cntRelease;
    const labelStr = cleanTargets.length <= 4 ? cleanTargets.join(' / ') : `${cleanTargets.slice(0, 4).join(' / ')} ほか${cleanTargets.length - 4}名`;
    const detailParts = [
      cntFull ? `Full ${cntFull}件` : '',
      cntShort ? `Short ${cntShort}件` : '',
      cntRelease ? `Release ${cntRelease}作` : ''
    ].filter(Boolean).join(' / ');

    const msg = totalAffected > 0
      ? `登録済みのクレジット名「${labelStr}」を全データから消去しますか？\n\n` +
        `更新対象：計${totalAffected}件（${detailParts}）\n` +
        `※動画やリリースデータ自体は削除されず、該当クレジット欄からこの名前のみ消去されます。`
      : `「${labelStr}」を候補から消去しますか？`;

    if (!window.confirm(msg)) return false;

    const stripObjField = (obj, key, keepEmptyStr = true) => {
      if (!obj || !obj[key]) return;
      const res = stripDeletedNamesFromStr(obj[key], delSet, false);
      if (res.changed) {
        if (res.value) obj[key] = res.value;
        else if (keepEmptyStr) obj[key] = '';
        else delete obj[key];
      }
    };

    (appData.fullVideos || []).forEach(v => {
      ['composer', 'illustrator', 'movie', 'mix'].forEach(k => stripObjField(v, k, true));
    });
    (appData.shortVideos || []).forEach(v => {
      stripObjField(v, 'composer', true);
      ['illustrator', 'movie', 'mix'].forEach(k => stripObjField(v, k, false));
    });
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      stripObjField(rel, 'illustrator', true);
      (rel.tracks || []).forEach(tr => stripObjField(tr, 'composer', false));
    });

    ['editFieldComposer', 'editFieldIllustrator', 'editFieldMovie', 'editFieldMix', 'editFieldRelIllustrator'].forEach(id => {
      const node = el(id);
      if (node && node.value) {
        const r = stripDeletedNamesFromStr(node.value, delSet, false);
        if (r.changed) node.value = r.value;
      }
    });

    cleanTargets.forEach(n => creditMergeSelectedSet.delete(n));
    const targetInp = el('collabMergeTargetInput');
    if (targetInp && delSet.has(targetInp.value.trim())) {
      targetInp.value = '';
      isCreditTargetManual = false;
    }

    if (totalAffected > 0) {
      saveStateToLocal();
      (getBridge() && getBridge().populateDatalists());
      renderAll();
      markPendingChanges(totalAffected);
    } else {
      (getBridge() && getBridge().populateDatalists());
    }
    if ((getBridge() ? getBridge().getContext().modalMode : 'create') === 'finder' && (getBridge() ? getBridge().getContext().finderKind : 'stream') === 'collab') {
      renderEditFinderList();
    }
    showToast(`クレジット名「${labelStr}」を削除しました${totalAffected > 0 ? `（計${totalAffected}件更新）` : ''}`);
    return true;
  }

  window.deleteSingleCreditNameByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = creditCatalogCache[idx];
    if (!entry) return;
    deleteRegisteredCreditNames([entry.name]);
  };

  window.deleteSingleCollabNameByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = collabCatalogCache[idx];
    if (!entry) return;
    deleteRegisteredCollabNames([entry.name]);
  };

  window.deleteSelectedCollabNames = function () {
    if (variantFixSubMode === 'credit') {
      if (!creditMergeSelectedSet.size) {
        showToast('削除したいクレジット名にチェックを入れてください');
        return;
      }
      deleteRegisteredCreditNames(Array.from(creditMergeSelectedSet));
      return;
    }
    if (!collabMergeSelectedSet.size) {
      showToast('削除したいコラボ名にチェックを入れてください');
      return;
    }
    deleteRegisteredCollabNames(Array.from(collabMergeSelectedSet));
  };

  function renderFinderVariantPane(listEl, cntBadge) {
      syncVariantFixSubModeUI();

      // サブモード C: 制作クレジット（Music / Illust / Movie / MIX）の表記ゆれ修正
      if (variantFixSubMode === 'credit') {
        const { entries, variantGroups, ignoredGroups } = collectCreditCatalogAndVariants();

        const existingCreditSet = new Set(entries.map(e => e.name));
        Array.from(creditMergeSelectedSet).forEach(n => {
          if (!existingCreditSet.has(n)) creditMergeSelectedSet.delete(n);
        });

        const roleFilter = creditVariantRoleFilter;
        const scopedVariantGroups = roleFilter === 'all'
          ? variantGroups
          : variantGroups.filter(g => g.rolesSet && g.rolesSet.has(roleFilter));
        const scopedIgnoredGroups = roleFilter === 'all'
          ? ignoredGroups
          : ignoredGroups.filter(g => g.rolesSet && g.rolesSet.has(roleFilter));
        creditVariantGroupsCache = scopedVariantGroups;

        const activeGroupSigs = new Set(scopedVariantGroups.map(g => g.sig));

        const varWrap = el('collabVariantGroupsWrap');
        if (varWrap) {
          const hdrHtml = buildVariantGroupsHeaderHtml(scopedVariantGroups, scopedIgnoredGroups);
          if (hdrHtml) {
            varWrap.classList.remove('hidden');
            varWrap.innerHTML = hdrHtml;
          } else {
            varWrap.classList.add('hidden');
            varWrap.innerHTML = '';
          }
        }

        const q = (el('finderSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();
        const qNorm = normalizeCreditVariantKey(q);
        const filtered = entries.filter(e => {
          if (roleFilter !== 'all') {
            const hasRole = (e.roleCounts[roleFilter] || 0) > 0;
            const inRoleVariantGrp = e.variantGroupSig && activeGroupSigs.has(e.variantGroupSig);
            if (!hasRole && !inRoleVariantGrp) return false;
          }
          if (!q) return true;
          const workHay = (e.workTitlesList || []).join(' ').normalize('NFKC').toLowerCase();
          return e.name.normalize('NFKC').toLowerCase().includes(q) || workHay.includes(q) || (qNorm && e.normKey.includes(qNorm));
        });

        filtered.sort((a, b) => {
          if (collabMergeSortMode === 'name') {
            return a.name.localeCompare(b.name, 'ja');
          }
          if (collabMergeSortMode === 'variant') {
            const aIn = a.inVariantGroup && (roleFilter === 'all' || activeGroupSigs.has(a.variantGroupSig));
            const bIn = b.inVariantGroup && (roleFilter === 'all' || activeGroupSigs.has(b.variantGroupSig));
            if (aIn !== bIn) return aIn ? -1 : 1;
            if (aIn && bIn && a.groupKey !== b.groupKey) {
              return a.groupKey.localeCompare(b.groupKey, 'ja');
            }
          }
          const aScore = roleFilter === 'all' ? a.activityWeight : (a.roleCounts[roleFilter] || 0);
          const bScore = roleFilter === 'all' ? b.activityWeight : (b.roleCounts[roleFilter] || 0);
          return bScore - aScore || b.activityWeight - a.activityWeight || b.totalRecords - a.totalRecords || a.name.localeCompare(b.name, 'ja');
        });

        creditCatalogCache = filtered;
        updateCollabMergeSummaryBar();

        if (cntBadge) {
          cntBadge.textContent = `${filtered.length}名${scopedVariantGroups.length ? `（候補${scopedVariantGroups.length}組）` : ''}`;
        }

        if (!filtered.length) {
          listEl.innerHTML = `<div class="py-10 text-center text-slate-400">${entries.length ? '該当するクレジット名がありません' : '登録済みのクレジットがまだありません'}</div>`;
          return;
        }

        const currentTargetVal = (el('collabMergeTargetInput')?.value || '').trim();
        listEl.innerHTML = filtered.map((entry, idx) => {
          const checked = creditMergeSelectedSet.has(entry.name);
          const isTarget = currentTargetVal !== '' && currentTargetVal === entry.name;
          const rowBg = checked ? 'bg-purple-50/70' : 'hover:bg-purple-50/40';
          const isFlagged = entry.inVariantGroup && (roleFilter === 'all' || activeGroupSigs.has(entry.variantGroupSig));

          const roleBadges = ['music', 'illustration', 'movie', 'mix']
            .filter(rk => entry.roleCounts[rk] > 0)
            .map(rk => {
              const rm = CREDIT_VARIANT_ROLE_META[rk];
              return `<span class="px-1.5 py-0.5 rounded-[2px] ${rm.badgeCls} text-[9.5px] font-bold font-mono shrink-0">${rm.label} ${entry.roleCounts[rk]}</span>`;
            })
            .join('');

          const srcBadges = [
            entry.fullCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'full', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでFull動画を検索">Full ${entry.fullCount}</button>` : '',
            entry.shortCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'short', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでShort動画を検索">Short ${entry.shortCount}</button>` : '',
            entry.releaseCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'release', event)" class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-700 border border-fuchsia-200/70 text-[10px] font-mono cursor-pointer" title="クリックでReleaseを検索">Release ${entry.releaseCount}作</button>` : ''
          ].filter(Boolean).join('');

          const samplePreview = (entry.workTitlesList || []).slice(0, 3).join(' / ') + ((entry.workTitlesList || []).length > 3 ? ' …' : '');

          return `<div onclick="toggleCollabMergeRow(${idx})" class="w-full py-2 px-2 ${rowBg} flex items-center justify-between gap-2.5 cursor-pointer transition">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation(); toggleCollabMergeRow(${idx})" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-bold text-slate-800 break-all">${escapeHtml(entry.name)}</span>
                  ${isFlagged ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-700 border border-amber-200/70 text-[9.5px] font-bold shrink-0">表記ゆれ候補</span>` : ''}
                  ${roleBadges}
                  ${isTarget ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-700 text-white text-[9.5px] font-bold shrink-0">統一先</span>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                  ${srcBadges}
                  ${samplePreview ? `<span class="truncate max-w-[16rem]" title="${escapeHtml((entry.workTitlesList || []).join(' / '))}">${escapeHtml(samplePreview)}</span>` : ''}
                  ${entry.latestDateStr ? `<span class="font-mono shrink-0">最新: ${escapeHtml(entry.latestDateStr)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${isFlagged && entry.variantGroupSig ? `<button type="button" onclick="ignoreVariantByEntryIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 text-[10px] font-bold cursor-pointer whitespace-nowrap" title="別人等のため表記ゆれ候補から除く">候補除外</button>` : ''}
              <button type="button" onclick="setCollabMergeCanonicalByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border ${isTarget ? 'border-purple-700 bg-purple-700 text-white' : 'border-purple-200 bg-white hover:bg-purple-50 text-purple-700'} text-[10.5px] font-bold cursor-pointer whitespace-nowrap" title="この名前を「統一後のクレジット名」欄にセット">基準にする</button>
              <button type="button" onclick="deleteSingleCreditNameByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10.5px] font-bold cursor-pointer whitespace-nowrap" title="間違って登録したこのクレジット名を全データから消去">削除</button>
            </div>
          </div>`;
        }).join('');
        return;
      }

      // サブモード B: 曲名の表記ゆれ修正
      if (variantFixSubMode === 'song') {
        const { entries, variantGroups, ignoredGroups } = collectSongCatalogAndVariants();
        songVariantGroupsCache = variantGroups;

        const existingSongSet = new Set(entries.map(e => e.name));
        Array.from(songMergeSelectedSet).forEach(n => {
          if (!existingSongSet.has(n)) songMergeSelectedSet.delete(n);
        });

        const varWrap = el('collabVariantGroupsWrap');
        if (varWrap) {
          const hdrHtml = buildVariantGroupsHeaderHtml(variantGroups, ignoredGroups);
          if (hdrHtml) {
            varWrap.classList.remove('hidden');
            varWrap.innerHTML = hdrHtml;
          } else {
            varWrap.classList.add('hidden');
            varWrap.innerHTML = '';
          }
        }

        const resolveEntryOrig = (songName) => {
          if (typeof window.__resolveEffectiveSongOrigUrl === 'function') {
            return window.__resolveEffectiveSongOrigUrl(songName);
          }
          return typeof getSongOrigUrl === 'function' ? String(getSongOrigUrl(songName) || '').trim() : '';
        };
        const missingOrigTotal = entries.filter(e => !resolveEntryOrig(e.name)).length;
        const noOrigLbl = el('finderNoOrigUrlLabel');
        if (noOrigLbl) {
          noOrigLbl.textContent = `本家未登録 (${missingOrigTotal})`;
        }
        const noOrigOnly = !!el('finderNoOrigUrlOnly')?.checked;

        const q = (el('finderSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();
        const qNorm = normalizeSongVariantGroupKey(q);
        const filtered = entries.filter(e => {
          if (noOrigOnly && !!resolveEntryOrig(e.name)) return false;
          if (!q) return true;
          const relHay = (e.releaseNamesList || []).join(' ').normalize('NFKC').toLowerCase();
          return e.name.normalize('NFKC').toLowerCase().includes(q) || relHay.includes(q) || (qNorm && e.normKey.includes(qNorm));
        });

        filtered.sort((a, b) => {
          if (collabMergeSortMode === 'name') {
            return a.name.localeCompare(b.name, 'ja');
          }
          if (collabMergeSortMode === 'variant') {
            if (a.inVariantGroup !== b.inVariantGroup) return a.inVariantGroup ? -1 : 1;
            if (a.inVariantGroup && b.inVariantGroup && a.normKey !== b.normKey) {
              return a.normKey.localeCompare(b.normKey, 'ja');
            }
          }
          return b.totalRecords - a.totalRecords || b.latestSortKey.localeCompare(a.latestSortKey) || a.name.localeCompare(b.name, 'ja');
        });

        songCatalogCache = filtered;
        updateCollabMergeSummaryBar();

        if (cntBadge) {
          cntBadge.textContent = `${filtered.length}曲${variantGroups.length ? `（候補${variantGroups.length}組）` : ''}`;
        }

        if (!filtered.length) {
          listEl.innerHTML = `<div class="py-10 text-center text-slate-400">${entries.length ? '該当する曲名がありません' : '登録済みの曲データがまだありません'}</div>`;
          return;
        }

        const currentTargetVal = (el('collabMergeTargetInput')?.value || '').trim();
        listEl.innerHTML = filtered.map((entry, idx) => {
          const checked = songMergeSelectedSet.has(entry.name);
          const isTarget = currentTargetVal !== '' && currentTargetVal === entry.name;
          const rowBg = checked ? 'bg-purple-50/70' : 'hover:bg-purple-50/40';
          const typeBreakStr = Object.entries(entry.typeCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([tp, c]) => `${tp} ${c}`)
            .join(' · ');

          return `<div onclick="toggleCollabMergeRow(${idx})" class="w-full py-2 px-2 ${rowBg} flex items-center justify-between gap-2.5 cursor-pointer transition">
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation(); toggleCollabMergeRow(${idx})" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-bold text-slate-800 break-all">${escapeHtml(entry.name)}</span>
                  ${entry.inVariantGroup ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-700 border border-amber-200/70 text-[9.5px] font-bold shrink-0">表記ゆれ候補</span>` : ''}
                  ${entry.mvExactMatch ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[9.5px] font-bold shrink-0">MV曲一致</span>` : ''}
                  ${entry.shortExactMatch ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200/80 text-[9.5px] font-bold shrink-0">Short曲一致</span>` : ''}
                  ${entry.relExactMatch ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 text-purple-700 border border-purple-200/80 text-[9.5px] font-bold shrink-0">Release曲一致</span>` : ''}
                  ${entry.mvSuggestedTitle ? `<button type="button" onclick="applyMvSuggestedSongTitleByIdx(${idx}, event)" class="px-1.5 py-0.5 rounded-[2px] bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[9.5px] font-bold cursor-pointer shrink-0" title="クリックでMV表記「${escapeHtml(entry.mvSuggestedTitle)}」を統一後にセット">MV表記: ${escapeHtml(entry.mvSuggestedTitle)}</button>` : ''}
                  ${entry.relSuggestedTitle ? `<button type="button" onclick="applyRelSuggestedSongTitleByIdx(${idx}, event)" class="px-1.5 py-0.5 rounded-[2px] bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[9.5px] font-bold cursor-pointer shrink-0" title="クリックでRelease表記「${escapeHtml(entry.relSuggestedTitle)}」を統一後にセット">Release表記: ${escapeHtml(entry.relSuggestedTitle)}</button>` : ''}
                  ${entry.shortSuggestedTitle ? `<button type="button" onclick="applyShortSuggestedSongTitleByIdx(${idx}, event)" class="px-1.5 py-0.5 rounded-[2px] bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[9.5px] font-bold cursor-pointer shrink-0" title="クリックでShort表記「${escapeHtml(entry.shortSuggestedTitle)}」を統一後にセット">Short表記: ${escapeHtml(entry.shortSuggestedTitle)}</button>` : ''}
                  ${isTarget ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-700 text-white text-[9.5px] font-bold shrink-0">統一先</span>` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                  ${entry.setlistCount > 0 ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'setlist', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでこの曲を含むSetlistを検索">Setlist ${entry.sessionCount}枠 (${entry.setlistCount}回)</button>` : ''}
                  ${entry.releaseCount > 0 ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'release', event)" class="px-1.5 py-0.5 rounded-[2px] bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-700 border border-fuchsia-200/70 text-[10px] font-mono cursor-pointer" title="クリックでこの曲を収録したRelease（${escapeHtml((entry.releaseNamesList || []).join(' / '))}）を検索">Release ${entry.releaseCount}作${entry.releaseNamesList && entry.releaseNamesList.length ? ` (${escapeHtml(entry.releaseNamesList[0])}${entry.releaseNamesList.length > 1 ? '…' : ''})` : ''}</button>` : ''}
                  ${entry.fullVideoCount > 0 ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'full', event)" class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200/70 text-[10px] font-mono cursor-pointer" title="クリックでFull動画を検索">Full ${entry.fullVideoCount}本</button>` : ''}
                  ${entry.shortVideoCount > 0 ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'short', event)" class="px-1.5 py-0.5 rounded-[2px] bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/70 text-[10px] font-mono cursor-pointer" title="クリックでShort動画を検索">Short ${entry.shortVideoCount}本</button>` : ''}
                  ${typeBreakStr ? `<span>${escapeHtml(typeBreakStr)}</span>` : ''}
                  ${entry.latestDateStr ? `<span class="font-mono">最終: ${escapeHtml(entry.latestDateStr)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${(() => {
                const curOrig = resolveEntryOrig(entry.name);
                const hasOrig = !!curOrig;
                const isEditingOrig = finderEditingOrigSongName === entry.name;
                return `<button type="button" onclick="promptEditSongOrigUrlByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border ${isEditingOrig ? 'border-purple-700 bg-purple-700 text-white' : (hasOrig ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'border-slate-200 bg-white text-slate-500 hover:bg-purple-50 hover:text-purple-700')} text-[10px] font-bold cursor-pointer whitespace-nowrap" title="${hasOrig ? `本家URL: ${escapeHtml(curOrig)}（クリックで編集・削除）` : 'この曲の本家動画・原曲URLを登録'}">${hasOrig ? '本家URL済 ✓' : '＋本家URL'}</button>`;
              })()}
              ${entry.inVariantGroup && entry.variantGroupSig ? `<button type="button" onclick="ignoreVariantByEntryIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 text-[10px] font-bold cursor-pointer whitespace-nowrap" title="別アレンジ等のため表記ゆれ候補から除く">候補除外</button>` : ''}
              <button type="button" onclick="setCollabMergeCanonicalByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border ${isTarget ? 'border-purple-700 bg-purple-700 text-white' : 'border-purple-200 bg-white hover:bg-purple-50 text-purple-700'} text-[10.5px] font-bold cursor-pointer whitespace-nowrap" title="この曲名を「統一後の曲名」欄にセット">基準にする</button>
            </div>
          </div>
          ${finderEditingOrigSongName === entry.name ? (() => {
            const curOrig = resolveEntryOrig(entry.name);
            return `<div onclick="event.stopPropagation()" class="exp-inline-orig-editor mx-2 mb-1.5">
              <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                <span class="text-[10.5px] font-bold text-purple-900 truncate">🔗 「${escapeHtml(entry.name)}」の本家URL</span>
                <div class="flex items-center gap-2">
                  ${curOrig ? `<a href="${escapeHtml(curOrig)}" target="_blank" rel="noopener noreferrer" class="modal-discreet-ext-link" title="${escapeHtml(curOrig)}">開いて確認 ↗</a>` : ''}
                  <span class="text-[10px] text-slate-400">Enterで保存 · Escで閉じる</span>
                </div>
              </div>
              <div class="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                <input id="finderInlineOrigUrlInput" type="url" value="${escapeHtml(curOrig)}" placeholder="https://www.youtube.com/watch?v=... / https://www.nicovideo.jp/watch/sm..." onkeydown="onFinderInlineOrigUrlKey(event)" class="min-w-0 flex-1 w-full px-2.5 py-1 rounded-[3px] border border-purple-300 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                <div class="flex items-center gap-1 ml-auto shrink-0">
                  <button type="button" onclick="pasteFinderInlineOrigUrl()" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">貼付</button>
                  <button type="button" onclick="saveFinderInlineOrigUrl()" class="px-2.5 py-1 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-[10.5px] font-bold cursor-pointer whitespace-nowrap">保存</button>
                  ${curOrig ? `<button type="button" onclick="clearFinderInlineOrigUrl()" class="px-2 py-1 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[10.5px] font-bold text-rose-600 cursor-pointer whitespace-nowrap">削除</button>` : ''}
                  <button type="button" onclick="closeFinderInlineOrigUrl()" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-bold text-slate-500 cursor-pointer whitespace-nowrap">×</button>
                </div>
              </div>
            </div>`;
          })() : ''}`;
        }).join('');
        return;
      }

      // サブモード A: コラボ名の名寄せ
      const { entries, variantGroups, ignoredGroups } = collectCollabCatalogAndVariants();
      collabVariantGroupsCache = variantGroups;

      const existingNameSet = new Set(entries.map(e => e.name));
      Array.from(collabMergeSelectedSet).forEach(n => {
        if (!existingNameSet.has(n)) collabMergeSelectedSet.delete(n);
      });

      const varWrap = el('collabVariantGroupsWrap');
      if (varWrap) {
        const hdrHtml = buildVariantGroupsHeaderHtml(variantGroups, ignoredGroups);
        if (hdrHtml) {
          varWrap.classList.remove('hidden');
          varWrap.innerHTML = hdrHtml;
        } else {
          varWrap.classList.add('hidden');
          varWrap.innerHTML = '';
        }
      }

      const q = (el('finderSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();
      const filtered = entries.filter(e => {
        if (!q) return true;
        return e.name.normalize('NFKC').toLowerCase().includes(q) || e.normKey.includes(q);
      });

      filtered.sort((a, b) => {
        if (collabMergeSortMode === 'name') {
          return a.name.localeCompare(b.name, 'ja');
        }
        if (collabMergeSortMode === 'variant') {
          if (a.inVariantGroup !== b.inVariantGroup) return a.inVariantGroup ? -1 : 1;
          if (a.inVariantGroup && b.inVariantGroup && a.normKey !== b.normKey) {
            return a.normKey.localeCompare(b.normKey, 'ja');
          }
        }
        return b.activityWeight - a.activityWeight || b.totalRecords - a.totalRecords || a.name.localeCompare(b.name, 'ja');
      });

      collabCatalogCache = filtered;
      updateCollabMergeSummaryBar();

      if (cntBadge) {
        cntBadge.textContent = `${filtered.length}名${variantGroups.length ? `（候補${variantGroups.length}組）` : ''}`;
      }

      if (!filtered.length) {
        listEl.innerHTML = `<div class="py-10 text-center text-slate-400">${entries.length ? '該当するコラボ名がありません' : '登録済みのコラボ名がまだありません'}</div>`;
        return;
      }

      const currentTargetVal = (el('collabMergeTargetInput')?.value || '').trim();
      listEl.innerHTML = filtered.map((entry, idx) => {
        const checked = collabMergeSelectedSet.has(entry.name);
        const isTarget = currentTargetVal !== '' && currentTargetVal === entry.name;
        const rowBg = checked ? 'bg-purple-50/70' : 'hover:bg-purple-50/40';
        const srcBadges = [
          entry.streamCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'stream', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックで配信データを検索">配信 ${entry.streamCount}</button>` : '',
          entry.fullCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'full', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでFull動画を検索">Full ${entry.fullCount}</button>` : '',
          entry.shortCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'short', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでShort動画を検索">Short ${entry.shortCount}</button>` : '',
          entry.setlistCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'setlist', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでSetlistを検索">Setlist ${entry.setlistSessionCount}枠 (${entry.setlistCount}曲)</button>` : '',
          entry.eventCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'event', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでEventを検索">Event ${entry.eventCount}</button>` : '',
          entry.releaseCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'release', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでReleaseを検索">Release ${entry.releaseCount}作</button>` : '',
          entry.youtubeCount ? `<button type="button" onclick="jumpFinderToCollabSource(${idx}, 'youtube', event)" class="px-1.5 py-0.5 rounded-[2px] bg-slate-100 hover:bg-purple-100 text-slate-600 text-[10px] font-mono cursor-pointer" title="クリックでYoutube動画を検索">Youtube ${entry.youtubeCount}</button>` : ''
        ].filter(Boolean).join('');

        return `<div onclick="toggleCollabMergeRow(${idx})" class="w-full py-2 px-2 ${rowBg} flex items-center justify-between gap-2.5 cursor-pointer transition">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation(); toggleCollabMergeRow(${idx})" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-bold text-slate-800 break-all">${escapeHtml(entry.name)}</span>
                ${entry.inVariantGroup ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-700 border border-amber-200/70 text-[9.5px] font-bold shrink-0">表記ゆれ候補</span>` : ''}
                ${isTarget ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-700 text-white text-[9.5px] font-bold shrink-0">統一先</span>` : ''}
              </div>
              <div class="flex flex-wrap items-center gap-1 mt-1">${srcBadges}</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${entry.inVariantGroup && entry.variantGroupSig ? `<button type="button" onclick="ignoreVariantByEntryIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 text-[10px] font-bold cursor-pointer whitespace-nowrap" title="別人等のため表記ゆれ候補から除く">候補除外</button>` : ''}
            <button type="button" onclick="setCollabMergeCanonicalByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border ${isTarget ? 'border-purple-700 bg-purple-700 text-white' : 'border-purple-200 bg-white hover:bg-purple-50 text-purple-700'} text-[10.5px] font-bold cursor-pointer whitespace-nowrap" title="この名前を「統一後の名前」欄にセット">基準にする</button>
            <button type="button" onclick="deleteSingleCollabNameByIdx(${idx}, event)" class="px-2 py-1 rounded-[3px] border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10.5px] font-bold cursor-pointer whitespace-nowrap" title="間違って登録したこの名前を全データのコラボ欄から消去">削除</button>
          </div>
        </div>`;
      }).join('');
      return;
  }

  function rerenderFinderPreservingScroll() {
    const listEl = el('finderResultsList');
    const savedTop = listEl ? listEl.scrollTop : 0;
    renderEditFinderList();
    const listAfter = el('finderResultsList');
    if (listAfter) listAfter.scrollTop = savedTop;
  }

  window.promptEditSongOrigUrlByIdx = function (idx, ev) {
    if (ev) ev.stopPropagation();
    const entry = songCatalogCache && songCatalogCache[idx];
    if (!entry) return;
    if (finderEditingOrigSongName === entry.name) {
      finderEditingOrigSongName = '';
      rerenderFinderPreservingScroll();
      return;
    }
    finderEditingOrigSongName = entry.name;
    rerenderFinderPreservingScroll();
    requestAnimationFrame(() => {
      const inp = el('finderInlineOrigUrlInput');
      if (inp) {
        inp.focus();
        inp.select();
      }
    });
  };

  window.closeFinderInlineOrigUrl = function () {
    finderEditingOrigSongName = '';
    rerenderFinderPreservingScroll();
  };

  window.pasteFinderInlineOrigUrl = async function () {
    const inp = el('finderInlineOrigUrlInput');
    if (!inp) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const txt = await navigator.clipboard.readText();
        const extracted = typeof window.__extractValidHttpOrigUrl === 'function'
          ? window.__extractValidHttpOrigUrl(txt)
          : (String(txt || '').trim().match(/https?:\/\/[^\s"'<>]+/i)?.[0] || '');
        if (extracted) {
          inp.value = extracted;
          inp.focus();
          return;
        }
        if (String(txt || '').trim()) {
          inp.value = String(txt).trim();
          inp.focus();
          return;
        }
      }
      showToast('入力欄で Ctrl+V（または長押し貼付）してください');
      inp.focus();
    } catch (e) {
      showToast('入力欄で Ctrl+V（または長押し貼付）してください');
      inp.focus();
    }
  };

  window.saveFinderInlineOrigUrl = function () {
    const targetName = finderEditingOrigSongName;
    if (!targetName) return;
    const inp = el('finderInlineOrigUrlInput');
    const rawVal = String(inp ? inp.value : '').trim();
    let nextUrl = '';
    if (rawVal) {
      const extracted = typeof window.__extractValidHttpOrigUrl === 'function'
        ? window.__extractValidHttpOrigUrl(rawVal)
        : (/^https?:\/\/\S+$/i.test(rawVal) ? rawVal : null);
      if (!extracted) {
        showToast('⚠️ URLは http:// または https:// から入力してください');
        if (inp) inp.focus();
        return;
      }
      nextUrl = extracted;
    }

    const changed = typeof window.__persistSongOrigUrlEverywhere === 'function'
      ? window.__persistSongOrigUrlEverywhere(targetName, '', nextUrl)
      : (typeof setSongOrigUrl === 'function' ? setSongOrigUrl(targetName, nextUrl) : false);

    finderEditingOrigSongName = '';
    if (changed) {
      if (typeof window.__persistSongOrigUrlEverywhere !== 'function') {
        saveStateToLocal(true);
        markPendingChanges(1);
      }
      renderAll();
      rerenderFinderPreservingScroll();
      showToast(nextUrl ? `🔗 「${targetName}」の本家URLを保存しました` : `「${targetName}」の本家URLを削除しました`);
    } else {
      rerenderFinderPreservingScroll();
    }
  };

  window.clearFinderInlineOrigUrl = function () {
    const targetName = finderEditingOrigSongName;
    if (!targetName) return;
    const changed = typeof window.__persistSongOrigUrlEverywhere === 'function'
      ? window.__persistSongOrigUrlEverywhere(targetName, '', '')
      : (typeof setSongOrigUrl === 'function' ? setSongOrigUrl(targetName, '') : false);
    finderEditingOrigSongName = '';
    if (changed) {
      if (typeof window.__persistSongOrigUrlEverywhere !== 'function') {
        saveStateToLocal(true);
        markPendingChanges(1);
      }
      renderAll();
      showToast(`「${targetName}」の本家URLを削除しました`);
    }
    rerenderFinderPreservingScroll();
  };

  window.onFinderInlineOrigUrlKey = function (ev) {
    if (!ev) return;
    ev.stopPropagation();
    if (ev.key === 'Enter') {
      ev.preventDefault();
      window.saveFinderInlineOrigUrl();
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      window.closeFinderInlineOrigUrl();
    }
  };

  window.__variantFixerModule = {
    getSubMode: () => variantFixSubMode,
    setSubMode: (m) => { variantFixSubMode = (m === 'song' || m === 'credit') ? m : 'collab'; },
    syncVariantFixSubModeUI,
    renderFinderVariantPane,
    collectCollabCatalogAndVariants,
    deleteRegisteredCollabNames,
    extractCleanShortSongTitle,
    isExcludedSelfOrEmptyPerson,
    normalizePersonVariantKey,
    normalizeSongMatchKey
  };
})();
