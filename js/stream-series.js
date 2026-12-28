// =========================================================================
// 21. ゲームタイトル・企画シリーズ 自動グルーピング ＆ 手動編集管理 (v140)
// =========================================================================
let streamBottomFrameMode = 'log';     // 'log' (配信ログ) | 'series' (ゲーム・企画シリーズ)
let streamSeriesPeriodScope = 'all';   // 'all' (年またぎシリーズも通算集計) | 'year' (対象年のみ)
let streamSeriesCatFilter = 'all';     // 'all' | 'game' | 'project'
let streamSeriesSortMode = 'latest';   // 'latest' | 'hours' | 'count' | 'first' | 'name'
let streamSeriesIncludeSingle = false; // 単発(1枠のみ)のゲームも含めて表示するか

// 作品名ではない汎用装飾ブラケット
const GENERIC_BRACKET_RE = /^(?:初見(?:プレイ)?|完全初見(?:プレイ)?|ネタバレ注意|超ネタバレ注意|閲覧注意|超閲覧注意|グロ注意|音量注意|逆音量注意|放送事故(?:注意|確定)?|カメラ|カメラ有|カメラ枠|手元|手元カメラ|手元カメラあり|実写|顔出し|全顔出し!?|緊急(?:企画|検証|検証企画|ミッション)?|検証企画|誕生日緊急企画|伝説|伝説の企画|神回|本気(?:プレイ)?|真剣(?:勝負)?|初心者|初案件|初協力|協力\??|視聴者参加型|リスナー参加型|１次抽選最終日.*|1次抽選終了間近.*|GW最終日|クリスマス特別編|新春|久々|悲報|朗報|超マジ|嘘じゃない|忖度無し|賛否両論|コメント大荒れ|情報持出厳禁|録画.*|削除済|残業|飯テロ|雪虐|癒し|共感性羞恥|黒歴史|棚上げ|買うか買われるか|破産確定|総額.*|あげゆき.*|くりのきみえる|あおふぉるゆき.*|モノパレ.*|BURST.*|雪見視点|雪見さんコラボ|ゲスト.*)$/i;

// 定番・表記ゆれシリーズの自動名寄せルール（手動設定がある枠は手動設定を最優先）
const CURATED_STREAM_SERIES_RULES = [
  // --- ゲーム系 ---
  { cat: 'game', name: 'スーパーダンガンロンパ2 さよなら絶望学園', re: /スーパーダンガンロンパ\s*2|ダンガンロンパ\s*2|ダンロン\s*2/i },
  { cat: 'game', name: 'ダンガンロンパ', re: /ダンガンロンパ/i },
  { cat: 'game', name: 'ほの暮しの庭', re: /ほの暮しの庭/i },
  { cat: 'game', name: 'なつもん！ 20世紀の夏休み', re: /なつもん/i },
  { cat: 'game', name: 'リトルナイトメア', re: /little\s*nightmares|リトルナイトメア/i },
  {
    cat: 'game',
    name: 'あつまれ どうぶつの森',
    re: /あつまれ\s*どうぶつの森|あつ森|初めての無人島生活|SILVANAの島でバイト|目指すは水上都市|目指すはオオカミの島|オオカミ神引きおじさんの島クリ|果樹園と水上カフェ作る|環境☆5(?:目指す|にしたい)|みしらぬねこに会いに行く/i
  },
  { cat: 'game', name: 'ドラえもん のび太の牧場物語', re: /ロボットには頼らない牧場生活|のび太の牧場物語/i },
  { cat: 'game', name: 'クレヨンしんちゃん 炭の町のシロ', re: /炭の町のシロ/i },
  { cat: 'game', name: 'クレヨンしんちゃん オラと博士の夏休み', re: /オラと博士の夏休み/i },
  { cat: 'game', name: 'FALL GUYS', re: /fall\s*guys|ふぉーるがいず|フォールガイズ/i },
  { cat: 'game', name: '桃太郎電鉄', re: /桃太郎電鉄|桃鉄/i },
  { cat: 'game', name: 'Minecraft', re: /minecraft|マイクラ|夢のマイホーム作り/i },
  { cat: 'game', name: 'マーダーミステリー', re: /マーダーミステリー|マダミス|狂気山脈|セイレーンの宴|混迷を呼ぶ嵐|ヌルーガ|ブルーホールミステリー/i },
  { cat: 'game', name: 'Gartic Phone（お絵描き伝言ゲーム）', re: /gartic\s*phone|gatic\s*phone|お絵描き伝言ゲーム|お絵描きリレー/i },
  { cat: 'game', name: 'Overcooked!（オーバークック）', re: /overcooked|オーバークック/i },
  { cat: 'game', name: '日本事故物件監視協会（JSP）', re: /日本事故物件監視協会|\bJSP[23]?\b/i },
  { cat: 'game', name: '8番出口・8番のりば', re: /8番出口|８番出口|8番のりば|８番のりば/i },
  { cat: 'game', name: '異変踏切', re: /異変踏切/i },
  { cat: 'game', name: '夜勤事件', re: /夜勤事件/i },
  { cat: 'game', name: '地獄銭湯', re: /地獄銭湯/i },
  { cat: 'game', name: '迷宮校舎', re: /迷宮校舎/i },
  { cat: 'game', name: '偽夢', re: /【偽夢】|^偽夢/i },
  { cat: 'game', name: 'Box Cat Puzzle', re: /box\s*cat\s*puzzle/i },
  { cat: 'game', name: 'スプラトゥーン', re: /スプラトゥーン/i },
  { cat: 'game', name: 'マリオパーティ', re: /マリオパーティ|マリパ/i },
  { cat: 'game', name: 'リングフィットアドベンチャー', re: /リングフィットアドベンチャー/i },
  { cat: 'game', name: 'ロードモバイル', re: /ロードモバイル/i },
  { cat: 'game', name: '徘徊呪', re: /徘徊呪/i },
  { cat: 'game', name: 'Dead by Daylight', re: /dead\s*by\s*d[ay]*light|逃げ足の速い男|チェイス中赤ちゃん/i },
  { cat: 'game', name: 'ラブラブスクールデイズ', re: /ラブラブスクールデイズ|""彼女""作ります/i },
  { cat: 'game', name: 'UNO', re: /\bUNO\b/i },
  { cat: 'game', name: '大富豪', re: /大富豪/i },
  { cat: 'game', name: '爆弾解除', re: /爆弾解除/i },
  { cat: 'game', name: 'パズル配信', re: /クリスマスパズル耐久|夜中にパズルをやります/i },

  // --- 企画シリーズ系 ---
  {
    cat: 'project',
    name: 'お悩み相談',
    re: /お悩み(?:相談|解決)|恋のお悩み|オタクのお悩み解決|リスナーの悩みをリスナーが本音で解決|愚痴や悩みをサクっと捌いて供養/i
  },
  {
    cat: 'project',
    name: '朝マック・実食レビュー',
    re: /朝マック|ご当地マック|月見バーガー実食|エビフィレオ実況|三角チョコパイ体験|グラコロ実食|アサイーボウル初見実食|うまトマハンバーグ完全初見|もっちゅりん.*入手|ミスタードーナツ.*サクぽふん|ローソンの飯食いました|セブンイレブン.*商品紹介|ファミリーマート商品を正直レビュー|みそきんも食べる|魯肉飯.*を食べる|シュクメルリ＆ネオトマトチキンカレー|初めての麻辣湯|雪見だいすき.*誰が食べる|NOPE初挑戦|VS\s*恵方巻/i
  },
  { cat: 'project', name: '朝活ゲスト配信（夏・GW）', re: /GW朝配信|夏の朝活配信ゲスト/i },
  { cat: 'project', name: '同時視聴会', re: /同時視聴/i },
  { cat: 'project', name: 'リスナーの部屋・汚部屋・グッズ棚', re: /リスナーの部屋|リスナーの汚部屋|汚\s*部\s*屋\s*N\s*o|リスナーの飼ってるペットを見る|みんなのぬい活写真|リスナーのグッズ棚/i },
  { cat: 'project', name: 'オタク検定', re: /オ\s*タ\s*ク\s*検\s*定/i },
  { cat: 'project', name: '職場・職業の裏話凸待ち', re: /職業[・、]職場の裏話|職場・職業のマル秘情報/i },
  { cat: 'project', name: '懺悔エピソード供養', re: /懺悔/i },
  { cat: 'project', name: 'クリスマス爆買い・プレゼント企画', re: /プレゼント爆買い|クリスマス爆買い|自分へのクリスマスプレゼントを買う|クリスマスプレゼントを買うぞ/i },
  { cat: 'project', name: '誕生日カウントダウン・お祝い凸待ち', re: /誕生日(?:緊急企画|カウントダウン)|誕\s*生\s*日\s*カ\s*ウ\s*ン\s*ト\s*ダ\s*ウ\s*ン|誕生日に(?:凸待ち|アポなしで凸待ち)|活動者は誕生日をお祝いしに来てくれるのか/i },
  { cat: 'project', name: '歌ってみた総選挙', re: /歌\s*っ\s*て\s*み\s*た\s*総\s*選\s*挙/i },
  { cat: 'project', name: '外来語禁止耐久', re: /外来語喋ったら即(?:配信)?終了/i },
  { cat: 'project', name: '理解度クイズ（○○王）', re: /鯨木王|ふぉるて王|雪見王|【葉王】/i },
  { cat: 'project', name: '47都道府県凸待ち耐久', re: /47都道府県.*凸/i },
  { cat: 'project', name: '新宿徒歩耐久', re: /新宿(?:から|〜).*(?:歩く|徒歩耐久)/i },
  { cat: 'project', name: 'Amazon商品プレゼンデスマッチ', re: /Amazon商品プレゼンデスマッチ/i },
  { cat: 'project', name: '雑コラ・クソコラ選手権', re: /(?:雑コラ|クソコラ)選手権/i },
  { cat: 'project', name: '活動者限定コメント企画', re: /この配信は[”"]?活動者[”"]?しかコメントできません/i },
  { cat: 'project', name: '普段コメントしない人限定企画', re: /普段コメントを打たない人しかコメントが打てなかったら/i }
];

function ensureStreamSeriesMetaStore() {
  if (!appData || typeof appData !== 'object') return {};
  if (!appData.streamSeriesMeta || typeof appData.streamSeriesMeta !== 'object' || Array.isArray(appData.streamSeriesMeta)) {
    appData.streamSeriesMeta = {};
  }
  return appData.streamSeriesMeta;
}

function normalizeSeriesCompareKey(str) {
  return String(str || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\u3000・･:：~〜\-ー_!！?？「」『』【】()（）\[\]"'”’]+/g, '');
}

// タイトル＋タグから自動シリーズ候補を抽出
function inferAutoStreamSeriesCandidate(streamObj) {
  if (!streamObj) return null;
  const rawTitle = cleanSingleLineField(streamObj.title || '');
  if (!rawTitle || rawTitle === '(無題)') return null;

  // ツイキャスの自動ラジオ番号（ラジオ #841111021 等・6桁以上）は除外
  if (/^ラジオ\s*[#＃]\s*\d{6,}/i.test(rawTitle)) return null;

  const tags = Array.isArray(streamObj.tags) ? streamObj.tags : [];
  const isGameTag = tags.includes('ゲーム');
  const isProjTag = tags.includes('企画');

  for (let i = 0; i < CURATED_STREAM_SERIES_RULES.length; i++) {
    const rule = CURATED_STREAM_SERIES_RULES[i];
    if (rule.re.test(rawTitle)) {
      return { name: rule.name, category: rule.cat, isCurated: true };
    }
  }

  const hasEpMarker = /(?:[#＃]\s*(?:[0-9０-９]{1,3}|特別編|おまけ)|(?:\bpart\s*[0-9０-９]{1,2}\b)|(?:第[0-9０-９一二三四五六七八九十]+(?:話|回|幕))|(?:その[0-9０-９①-⑳]+)|(?:\(続\)|（続）))/i.test(rawTitle);
  if (!isGameTag && !isProjTag && !hasEpMarker) return null;

  const cat = isGameTag ? 'game' : 'project';

  const bracketMatches = Array.from(rawTitle.matchAll(/【([^】]{2,40})】/g)).map(m => cleanSingleLineField(m[1]));
  for (let i = 0; i < bracketMatches.length; i++) {
    const bTxt = bracketMatches[i];
    if (bTxt && !GENERIC_BRACKET_RE.test(bTxt)) {
      const cleanedB = bTxt.replace(/\s*(?:[#＃]\s*[0-9０-９]+|part\s*\d+)$/i, '').trim();
      if (cleanedB.length >= 2) {
        return { name: cleanedB, category: cat, isCurated: false, hasEpMarker, isStandaloneCandidate: !hasEpMarker };
      }
    }
  }

  if (!hasEpMarker) {
    return isGameTag ? { name: rawTitle, category: 'game', isCurated: false, isStandaloneCandidate: true } : null;
  }

  const base = rawTitle
    .replace(/【[^】]*】/g, ' ')
    .replace(/\s*(?:[#＃]\s*(?:[0-9０-９]{1,3}|特別編|おまけ).*)$/i, '')
    .replace(/\s*(?:\bpart\s*[0-9０-９]{1,2}\b.*)$/i, '')
    .replace(/\s*(?:第[0-9０-９一二三四五六七八九十]+(?:話|回|幕).*)$/i, '')
    .replace(/\s*(?:\(続\)|（続）|※ネタバレ注意).*$/i, '')
    .trim();

  if (base.length < 2) return null;
  return { name: base, category: cat, isCurated: false, hasEpMarker: true };
}

// 1件の配信に対して最終的なシリーズ情報（手動上書き ＞ シリーズ名統合メタ ＞ 自動判定）を解決
function resolveEffectiveStreamSeriesInfo(streamObj, autoFreqMap = null, allowSingle = false) {
  if (!streamObj || streamObj.seriesExcluded) return null;
  const metaStore = ensureStreamSeriesMetaStore();

  const manualName = cleanSingleLineField(streamObj.series || '');
  if (manualName) {
    const mMeta = metaStore[manualName] || {};
    const finalName = cleanSingleLineField(mMeta.renamedTo || manualName) || manualName;
    const fMeta = metaStore[finalName] || mMeta;
    if (fMeta.hidden) return null;
    const defCat = (Array.isArray(streamObj.tags) && streamObj.tags.includes('ゲーム')) ? 'game' : 'project';
    const cat = streamObj.seriesCat || fMeta.category || defCat;
    return { name: finalName, category: cat === 'game' ? 'game' : 'project', isManual: true };
  }

  const autoCand = inferAutoStreamSeriesCandidate(streamObj);
  if (!autoCand || !autoCand.name) return null;

  const cMeta = metaStore[autoCand.name] || {};
  const finalName = cleanSingleLineField(cMeta.renamedTo || autoCand.name) || autoCand.name;
  const fMeta = metaStore[finalName] || cMeta;
  if (fMeta.hidden) return null;

  const hasMetaOverride = !!(cMeta.renamedTo || fMeta.category);
  if (!autoCand.isCurated && autoCand.isStandaloneCandidate && !hasMetaOverride && autoFreqMap && !allowSingle) {
    const k = normalizeSeriesCompareKey(finalName);
    if ((autoFreqMap.get(k) || 0) < 2) {
      return null;
    }
  }

  const cat = fMeta.category || autoCand.category || 'project';
  return {
    name: finalName,
    category: cat === 'game' ? 'game' : 'project',
    isManual: hasMetaOverride,
    isCurated: !!autoCand.isCurated
  };
}

function buildGlobalStreamSeriesAutoFreqMap() {
  const rawStreams = (appData && Array.isArray(appData.streams)) ? appData.streams : [];
  const metaStore = ensureStreamSeriesMetaStore();
  const freq = new Map();
  const seenLinkIds = new Set();

  rawStreams.forEach(s => {
    if (!s || s.isError || s.seriesExcluded) return;
    const lid = String(s.linkId || '').trim();
    if (lid) {
      if (seenLinkIds.has(lid)) return;
      seenLinkIds.add(lid);
    }
    const manual = cleanSingleLineField(s.series || '');
    if (manual) {
      const mMeta = metaStore[manual] || {};
      const fn = cleanSingleLineField(mMeta.renamedTo || manual) || manual;
      const k = normalizeSeriesCompareKey(fn);
      if (k) freq.set(k, (freq.get(k) || 0) + 1);
      return;
    }
    const cand = inferAutoStreamSeriesCandidate(s);
    if (cand && cand.name) {
      const cMeta = metaStore[cand.name] || {};
      const fn = cleanSingleLineField(cMeta.renamedTo || cand.name) || cand.name;
      const k = normalizeSeriesCompareKey(fn);
      if (k) freq.set(k, (freq.get(k) || 0) + 1);
    }
  });
  return freq;
}

// リンク合算（linkId）を考慮した配信セッション単位でシリーズ一覧を構築
function buildStreamSeriesCatalog(opts = {}) {
  const scope = opts.scope || streamSeriesPeriodScope || 'all';
  const includeSingle = typeof opts.includeSingle === 'boolean' ? opts.includeSingle : streamSeriesIncludeSingle;
  const rawStreams = (appData && Array.isArray(appData.streams)) ? appData.streams : [];

  const byLink = new Map();
  rawStreams.forEach(s => {
    if (!s) return;
    const lid = String(s.linkId || '').trim();
    if (lid) {
      if (!byLink.has(lid)) byLink.set(lid, []);
      byLink.get(lid).push(s);
    }
  });

  const seenLinks = new Set();
  const allSessions = [];
  rawStreams.forEach(s => {
    if (!s) return;
    const lid = String(s.linkId || '').trim();
    if (lid && byLink.has(lid) && byLink.get(lid).length >= 2) {
      if (seenLinks.has(lid)) return;
      seenLinks.add(lid);
      const grp = byLink.get(lid).slice().sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
      const validParts = grp.filter(x => !x.isError);
      if (!validParts.length) return;
      const prim = validParts[0];
      const manualPart = grp.find(x => cleanSingleLineField(x.series || '')) || prim;
      const isExcl = grp.every(x => !!x.seriesExcluded);
      const thumbHolder = grp.find(p => p && String(p.thumb || '').trim()) || prim;
      allSessions.push({
        primary: prim,
        seriesSource: isExcl ? { ...prim, seriesExcluded: true } : manualPart,
        parts: grp,
        isMerged: true,
        year: prim.year,
        month: prim.month,
        day: prim.day,
        dateStr: prim.dateStr || '',
        sortKey: String(prim.sortKey || ''),
        title: cleanSingleLineField(prim.title || '(無題)'),
        totalSeconds: grp.reduce((acc, p) => acc + getStreamSeconds(p), 0),
        tags: Array.from(new Set(grp.flatMap(p => Array.isArray(p.tags) ? p.tags : []))),
        thumb: thumbHolder.thumb || '',
        thumbPos: thumbHolder.thumbPos || ''
      });
      return;
    }
    if (s.isError) return;
    allSessions.push({
      primary: s,
      seriesSource: s,
      parts: [s],
      isMerged: false,
      year: s.year,
      month: s.month,
      day: s.day,
      dateStr: s.dateStr || '',
      sortKey: String(s.sortKey || ''),
      title: cleanSingleLineField(s.title || '(無題)'),
      totalSeconds: getStreamSeconds(s),
      tags: Array.isArray(s.tags) ? s.tags.slice() : [],
      thumb: s.thumb || '',
      thumbPos: s.thumbPos || ''
    });
  });

  const autoFreqMap = new Map();
  const metaStore = ensureStreamSeriesMetaStore();
  allSessions.forEach(sess => {
    if (sess.seriesSource.seriesExcluded) return;
    const manual = cleanSingleLineField(sess.seriesSource.series || '');
    if (manual) {
      const mMeta = metaStore[manual] || {};
      const fn = cleanSingleLineField(mMeta.renamedTo || manual) || manual;
      const k = normalizeSeriesCompareKey(fn);
      autoFreqMap.set(k, (autoFreqMap.get(k) || 0) + 1);
      return;
    }
    const cand = inferAutoStreamSeriesCandidate(sess.seriesSource);
    if (cand && cand.name) {
      const cMeta = metaStore[cand.name] || {};
      const fn = cleanSingleLineField(cMeta.renamedTo || cand.name) || cand.name;
      const k = normalizeSeriesCompareKey(fn);
      autoFreqMap.set(k, (autoFreqMap.get(k) || 0) + 1);
    }
  });

  const scopedSessions = (scope === 'year' && typeof isAllYearsSelected === 'function' && !isAllYearsSelected())
    ? (() => {
        const ySet = new Set(getSelectedYearsList());
        return allSessions.filter(s => ySet.has(s.year));
      })()
    : allSessions;

  const seriesMap = new Map();
  scopedSessions.forEach(sess => {
    const info = resolveEffectiveStreamSeriesInfo(sess.seriesSource, autoFreqMap, includeSingle);
    if (!info || !info.name) return;
    const normKey = normalizeSeriesCompareKey(info.name) || info.name;
    if (!seriesMap.has(normKey)) {
      seriesMap.set(normKey, {
        key: normKey,
        name: info.name,
        category: info.category,
        hasManual: false,
        sessions: [],
        rawStreams: [],
        totalSeconds: 0,
        firstDateStr: '',
        firstSortKey: '',
        latestDateStr: '',
        latestSortKey: '',
        coverThumb: '',
        coverThumbPos: ''
      });
    }
    const grp = seriesMap.get(normKey);
    if (info.isManual) {
      grp.hasManual = true;
      grp.name = info.name;
      grp.category = info.category;
    }
    grp.sessions.push(sess);
    sess.parts.forEach(p => { if (!grp.rawStreams.includes(p)) grp.rawStreams.push(p); });
    grp.totalSeconds += sess.totalSeconds;
  });

  const results = [];
  seriesMap.forEach(grp => {
    const totalGlobalCount = autoFreqMap.get(grp.key) || grp.sessions.length;
    if (!includeSingle && grp.sessions.length < 2 && totalGlobalCount < 2 && !grp.hasManual) {
      return;
    }
    grp.sessions.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    const first = grp.sessions[0];
    const latest = grp.sessions[grp.sessions.length - 1];
    grp.firstDateStr = String(first.dateStr || '').split(' ')[0];
    grp.firstSortKey = first.sortKey;
    grp.latestDateStr = String(latest.dateStr || '').split(' ')[0];
    grp.latestSortKey = latest.sortKey;

    const withThumb = grp.sessions.find(s => s.thumb) || first;
    grp.coverThumb = withThumb ? withThumb.thumb : '';
    grp.coverThumbPos = withThumb ? withThumb.thumbPos : '';
    grp.episodeCount = grp.sessions.length;
    grp.avgSeconds = grp.episodeCount > 0 ? Math.round(grp.totalSeconds / grp.episodeCount) : 0;
    grp.searchHay = `${grp.name} ${grp.sessions.map(s => `${s.title} ${s.dateStr} ${s.tags.join(' ')}`).join(' ')}`.normalize('NFKC').toLowerCase();
    results.push(grp);
  });

  return results;
}

function getAllKnownStreamSeriesNames() {
  const list = buildStreamSeriesCatalog({ scope: 'all', includeSingle: false });
  const names = new Set(list.map(g => g.name));
  (appData && Array.isArray(appData.streams) ? appData.streams : []).forEach(s => {
    const m = cleanSingleLineField(s && s.series);
    if (m) names.add(m);
  });
  const metaStore = ensureStreamSeriesMetaStore();
  Object.keys(metaStore).forEach(k => {
    const meta = metaStore[k];
    if (meta && !meta.hidden) {
      names.add(cleanSingleLineField(meta.renamedTo || k) || k);
    }
  });
  return Array.from(names).filter(Boolean).sort((a, b) => a.localeCompare(b, 'ja'));
}

// シリーズ全体の一括改名・統合・区分変更ヘルパー（データ編集画面から呼び出し）
function renameOrUpdateStreamSeriesGroup(oldName, newName, newCategory) {
  const srcName = cleanSingleLineField(oldName || '');
  const dstName = cleanSingleLineField(newName || '') || srcName;
  if (!srcName || !dstName) return 0;

  const validCat = (newCategory === 'game' || newCategory === 'project') ? newCategory : '';
  const metaStore = ensureStreamSeriesMetaStore();
  const srcKey = normalizeSeriesCompareKey(srcName);

  // 1) streamSeriesMeta 内の既存リダイレクトも含めて更新
  if (!metaStore[srcName]) metaStore[srcName] = {};
  if (dstName !== srcName) {
    metaStore[srcName].renamedTo = dstName;
  } else {
    delete metaStore[srcName].renamedTo;
  }
  if (validCat) metaStore[srcName].category = validCat;

  if (!metaStore[dstName]) metaStore[dstName] = {};
  delete metaStore[dstName].hidden;
  if (validCat) metaStore[dstName].category = validCat;

  Object.keys(metaStore).forEach(k => {
    const m = metaStore[k];
    if (m && m.renamedTo && normalizeSeriesCompareKey(m.renamedTo) === srcKey) {
      m.renamedTo = dstName;
      if (validCat) m.category = validCat;
    }
  });

  // 2) 各配信レコードの series / seriesCat を更新
  const autoFreqMap = buildGlobalStreamSeriesAutoFreqMap();
  let updatedCount = 0;
  (appData && Array.isArray(appData.streams) ? appData.streams : []).forEach(s => {
    if (!s || s.seriesExcluded) return;
    if (s.series && normalizeSeriesCompareKey(s.series) === srcKey) {
      s.series = dstName;
      if (validCat) s.seriesCat = validCat;
      updatedCount += 1;
      return;
    }
    const cand = inferAutoStreamSeriesCandidate(s);
    if (cand && cand.name && normalizeSeriesCompareKey(cand.name) === srcKey) {
      if (!metaStore[cand.name]) metaStore[cand.name] = {};
      if (dstName !== cand.name) metaStore[cand.name].renamedTo = dstName;
      if (validCat) metaStore[cand.name].category = validCat;
      updatedCount += 1;
    } else {
      const resolved = resolveEffectiveStreamSeriesInfo(s, autoFreqMap, true);
      if (resolved && normalizeSeriesCompareKey(resolved.name) === normalizeSeriesCompareKey(dstName)) {
        updatedCount += 1;
      }
    }
  });
  return Math.max(1, updatedCount);
}

// 複数シリーズの一括削除（シリーズ一覧からの除外・配信ログ自体は保持）
function excludeStreamSeriesGroups(seriesNames, yearLimit = 'all') {
  const names = Array.isArray(seriesNames)
    ? seriesNames.map(cleanSingleLineField).filter(Boolean)
    : [];
  if (!names.length) return { seriesCount: 0, streamCount: 0 };

  const targetKeys = new Set(names.map(n => normalizeSeriesCompareKey(n) || n));
  const metaStore = ensureStreamSeriesMetaStore();
  const fullCatalog = buildStreamSeriesCatalog({ scope: 'all', includeSingle: true });

  let affectedSeries = 0;
  let affectedStreams = 0;
  const limitYearNum = (yearLimit && yearLimit !== 'all') ? Number(yearLimit) : null;

  fullCatalog.forEach(grp => {
    const gk = grp.key || normalizeSeriesCompareKey(grp.name) || grp.name;
    if (!targetKeys.has(gk) && !names.includes(grp.name)) return;

    const targetStreams = limitYearNum
      ? (grp.rawStreams || []).filter(s => s && Number(s.year) === limitYearNum)
      : (grp.rawStreams || []);
    if (!targetStreams.length) return;

    affectedSeries += 1;
    // 全期間対象（またはグループ全枠が対象）の場合はシリーズ名メタ自体も hidden にして再発を防止
    if (!limitYearNum || targetStreams.length === (grp.rawStreams || []).length) {
      if (!metaStore[grp.name]) metaStore[grp.name] = {};
      metaStore[grp.name].hidden = true;
      Object.keys(metaStore).forEach(k => {
        const m = metaStore[k];
        if (m && (normalizeSeriesCompareKey(k) === gk || (m.renamedTo && normalizeSeriesCompareKey(m.renamedTo) === gk))) {
          m.hidden = true;
        }
      });
    }

    targetStreams.forEach(s => {
      if (!s) return;
      const cand = inferAutoStreamSeriesCandidate(s);
      if (!limitYearNum && cand && cand.name) {
        if (!metaStore[cand.name]) metaStore[cand.name] = {};
        metaStore[cand.name].hidden = true;
      }
      delete s.series;
      delete s.seriesCat;
      if (!s.seriesExcluded) {
        s.seriesExcluded = true;
      }
      affectedStreams += 1;
    });
  });

  // カタログ外の名前指定があった場合のフォールバック
  names.forEach(nm => {
    if (!metaStore[nm]) metaStore[nm] = {};
    if (!limitYearNum) metaStore[nm].hidden = true;
  });

  return { seriesCount: affectedSeries || names.length, streamCount: affectedStreams };
}

// 複数シリーズの1シリーズへの一括統合・改名
function mergeMultipleStreamSeriesGroups(sourceNames, targetName, targetCategory = '') {
  const dst = cleanSingleLineField(targetName || '');
  const srcs = Array.isArray(sourceNames) ? sourceNames.map(cleanSingleLineField).filter(Boolean) : [];
  if (!dst || !srcs.length) return 0;
  const metaStore = ensureStreamSeriesMetaStore();
  if (!metaStore[dst]) metaStore[dst] = {};
  delete metaStore[dst].hidden;
  if (targetCategory === 'game' || targetCategory === 'project') {
    metaStore[dst].category = targetCategory;
  }
  let totalUpdated = 0;
  srcs.forEach(src => {
    totalUpdated += renameOrUpdateStreamSeriesGroup(src, dst, targetCategory);
  });
  return Math.max(1, totalUpdated);
}

// 複数シリーズの区分（ゲーム ⇄ 企画）一括変更
function bulkUpdateStreamSeriesCategory(seriesNames, newCategory) {
  if (newCategory !== 'game' && newCategory !== 'project') return 0;
  const srcs = Array.isArray(seriesNames) ? seriesNames.map(cleanSingleLineField).filter(Boolean) : [];
  if (!srcs.length) return 0;
  let totalUpdated = 0;
  srcs.forEach(nm => {
    totalUpdated += renameOrUpdateStreamSeriesGroup(nm, nm, newCategory);
  });
  return Math.max(1, totalUpdated);
}

// 削除・除外済みのシリーズ／単発固定枠を一覧化（復元用）
function buildExcludedStreamSeriesSummaryList(yearFilter = 'all') {
  const rawStreams = (appData && Array.isArray(appData.streams)) ? appData.streams : [];
  const metaStore = ensureStreamSeriesMetaStore();
  const limitYear = (yearFilter && yearFilter !== 'all') ? Number(yearFilter) : null;
  const groupsMap = new Map();

  const ensureGrp = (key, name, cat) => {
    if (!groupsMap.has(key)) {
      groupsMap.set(key, {
        key,
        name,
        category: cat === 'game' ? 'game' : 'project',
        streams: [],
        metaKeys: new Set(),
        latestSortKey: '',
        latestDateStr: '',
        firstDateStr: ''
      });
    }
    return groupsMap.get(key);
  };

  // 1) hidden フラグ付きの streamSeriesMeta エントリ
  const hiddenNormToName = new Map();
  Object.keys(metaStore).forEach(k => {
    const m = metaStore[k];
    if (m && m.hidden) {
      const disp = cleanSingleLineField(m.renamedTo || k) || k;
      const nk = normalizeSeriesCompareKey(disp) || disp;
      hiddenNormToName.set(nk, disp);
      const g = ensureGrp(nk, disp, m.category || 'project');
      g.metaKeys.add(k);
      g.metaKeys.add(disp);
    }
  });

  // 2) seriesExcluded === true または hidden メタに該当する配信枠
  rawStreams.forEach(s => {
    if (!s || s.isError) return;
    if (limitYear && Number(s.year) !== limitYear) return;
    const cand = inferAutoStreamSeriesCandidate(s);
    const manualName = cleanSingleLineField(s.series || '');
    const baseName = manualName || (cand && cand.name) || '';
    const baseMeta = baseName ? (metaStore[baseName] || {}) : {};
    const effName = cleanSingleLineField(baseMeta.renamedTo || baseName) || baseName;
    const effKey = effName ? (normalizeSeriesCompareKey(effName) || effName) : '';
    const isMetaHidden = !!(
      (baseName && metaStore[baseName] && metaStore[baseName].hidden) ||
      (effName && metaStore[effName] && metaStore[effName].hidden) ||
      (effKey && hiddenNormToName.has(effKey))
    );

    if (!s.seriesExcluded && !isMetaHidden) return;

    const dispName = effName || cleanSingleLineField(s.title || '(無題)');
    const gk = effKey || `uid_${s._uid}`;
    const defCat = (cand && cand.category) || ((Array.isArray(s.tags) && s.tags.includes('ゲーム')) ? 'game' : 'project');
    const g = ensureGrp(gk, dispName, baseMeta.category || defCat);
    if (baseName) g.metaKeys.add(baseName);
    if (effName) g.metaKeys.add(effName);
    g.streams.push(s);
  });

  const out = [];
  groupsMap.forEach(g => {
    if (limitYear && g.streams.length === 0) return;
    if (g.streams.length === 0 && g.metaKeys.size === 0) return;
    g.streams.sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
    if (g.streams.length > 0) {
      g.firstDateStr = String(g.streams[0].dateStr || '').split(' ')[0];
      const last = g.streams[g.streams.length - 1];
      g.latestDateStr = String(last.dateStr || '').split(' ')[0];
      g.latestSortKey = String(last.sortKey || '');
    }
    g.episodeCount = g.streams.length;
    g.totalSeconds = g.streams.reduce((acc, s) => acc + getStreamSeconds(s), 0);
    g.searchHay = `${g.name} ${g.streams.map(s => `${s.title || ''} ${s.dateStr || ''}`).join(' ')}`.normalize('NFKC').toLowerCase();
    out.push(g);
  });

  out.sort((a, b) => String(b.latestSortKey || '').localeCompare(String(a.latestSortKey || '')) || a.name.localeCompare(b.name, 'ja'));
  return out;
}

// 削除・除外済みシリーズの復元
function restoreExcludedStreamSeriesGroups(groupKeys, yearFilter = 'all') {
  const keySet = new Set(Array.isArray(groupKeys) ? groupKeys : []);
  if (!keySet.size) return 0;
  const metaStore = ensureStreamSeriesMetaStore();
  const list = buildExcludedStreamSeriesSummaryList(yearFilter);
  let restoredStreams = 0;

  list.forEach(g => {
    if (!keySet.has(g.key)) return;
    g.metaKeys.forEach(mk => {
      if (metaStore[mk]) delete metaStore[mk].hidden;
    });
    Object.keys(metaStore).forEach(k => {
      const m = metaStore[k];
      if (!m || !m.hidden) return;
      const disp = cleanSingleLineField(m.renamedTo || k) || k;
      if ((normalizeSeriesCompareKey(disp) || disp) === g.key || (normalizeSeriesCompareKey(k) || k) === g.key) {
        delete m.hidden;
      }
    });
    g.streams.forEach(s => {
      if (s && s.seriesExcluded) {
        delete s.seriesExcluded;
      }
      restoredStreams += 1;
    });
  });

  return Math.max(1, restoredStreams);
}

function openStreamSeriesBulkManager() {
  if (typeof window.openManageEditModal === 'function') {
    window.openManageEditModal('stream', false, { openSeriesManager: true });
  }
}

// -------------------------------------------------------------------------
// 配信タブ内「ゲーム・企画シリーズ」UI描画＆話数一覧モーダル
// -------------------------------------------------------------------------
let _currentRenderedSeriesList = [];
let _seriesModalState = { seriesObj: null, sortOrder: 'asc' };

function syncStreamBottomFrameModeUI() {
  const isSeries = streamBottomFrameMode === 'series';
  const btnLog = document.getElementById('stBottomModeBtn-log');
  const btnSer = document.getElementById('stBottomModeBtn-series');
  if (btnLog) btnLog.className = !isSeries ? 'seg-btn-on' : 'seg-btn-off';
  if (btnSer) btnSer.className = isSeries ? 'seg-btn-on' : 'seg-btn-off';

  const logTop = document.getElementById('streamLogTopSubBar');
  const serTop = document.getElementById('streamSeriesTopSubBar');
  const logPane = document.getElementById('streamLogFramePane');
  const serPane = document.getElementById('streamSeriesFramePane');
  if (logTop) logTop.classList.toggle('hidden', isSeries);
  if (serTop) serTop.classList.toggle('hidden', !isSeries);
  if (logPane) logPane.classList.toggle('hidden', isSeries);
  if (serPane) serPane.classList.toggle('hidden', !isSeries);
}

function setStreamBottomFrameMode(mode) {
  streamBottomFrameMode = mode === 'series' ? 'series' : 'log';
  syncStreamBottomFrameModeUI();
  if (streamBottomFrameMode === 'series') {
    renderStreamSeriesSection();
  }
}

function setStreamSeriesPeriodScope(sc) {
  streamSeriesPeriodScope = sc === 'year' ? 'year' : 'all';
  renderStreamSeriesSection();
}

function setStreamSeriesCatFilter(cat) {
  streamSeriesCatFilter = (cat === 'game' || cat === 'project') ? cat : 'all';
  renderStreamSeriesSection();
}

function onStreamSeriesSortChange(val) {
  streamSeriesSortMode = val || 'latest';
  renderStreamSeriesSection();
}

function toggleStreamSeriesIncludeSingle(checked) {
  streamSeriesIncludeSingle = !!checked;
  renderStreamSeriesSection();
}

function renderStreamSeriesSection() {
  syncStreamBottomFrameModeUI();
  const gridEl = document.getElementById('streamSeriesGrid');
  if (!gridEl) return;

  const btnAllScope = document.getElementById('stSerScopeBtn-all');
  const btnYrScope = document.getElementById('stSerScopeBtn-year');
  if (btnAllScope) btnAllScope.className = streamSeriesPeriodScope === 'all' ? 'seg-sm-on' : 'seg-sm-off';
  if (btnYrScope) {
    btnYrScope.textContent = (typeof isAllYearsSelected === 'function' && isAllYearsSelected())
      ? '対象年'
      : `${formatSelectedYearsLabel(true)}のみ`;
    btnYrScope.className = streamSeriesPeriodScope === 'year' ? 'seg-sm-on' : 'seg-sm-off';
  }

  ['all', 'game', 'project'].forEach(c => {
    const b = document.getElementById(`stSerCatBtn-${c}`);
    if (b) b.className = streamSeriesCatFilter === c ? 'seg-sm-on' : 'seg-sm-off';
  });

  const singleChk = document.getElementById('stSerIncludeSingleChk');
  if (singleChk) singleChk.checked = streamSeriesIncludeSingle;

  const sortSel = document.getElementById('stSerSortSelect');
  if (sortSel && sortSel.value !== streamSeriesSortMode) {
    sortSel.value = streamSeriesSortMode;
  }

  const q = (document.getElementById('stSerSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();
  const catalog = buildStreamSeriesCatalog({
    scope: streamSeriesPeriodScope,
    includeSingle: streamSeriesIncludeSingle
  });

  const filtered = catalog.filter(g => {
    if (streamSeriesCatFilter !== 'all' && g.category !== streamSeriesCatFilter) return false;
    if (q && !g.searchHay.includes(q)) return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (streamSeriesSortMode === 'count') {
      return b.episodeCount - a.episodeCount || b.totalSeconds - a.totalSeconds || a.name.localeCompare(b.name, 'ja');
    }
    if (streamSeriesSortMode === 'latest') {
      return b.latestSortKey.localeCompare(a.latestSortKey) || b.totalSeconds - a.totalSeconds;
    }
    if (streamSeriesSortMode === 'first') {
      return a.firstSortKey.localeCompare(b.firstSortKey) || b.totalSeconds - a.totalSeconds;
    }
    if (streamSeriesSortMode === 'name') {
      return a.name.localeCompare(b.name, 'ja');
    }
    return b.totalSeconds - a.totalSeconds || b.episodeCount - a.episodeCount || a.name.localeCompare(b.name, 'ja');
  });

  _currentRenderedSeriesList = filtered;

  const badgeEl = document.getElementById('streamSeriesCountBadge');
  if (badgeEl) {
    const totEps = filtered.reduce((acc, g) => acc + g.episodeCount, 0);
    const totHrs = formatHours1Dec(filtered.reduce((acc, g) => acc + g.totalSeconds, 0));
    badgeEl.textContent = `${filtered.length}シリーズ（計${totEps}枠 / ${totHrs}h）`;
  }

  if (!filtered.length) {
    gridEl.innerHTML = `<div class="col-span-full py-8 text-center text-xs text-slate-400">条件に一致するゲーム・企画シリーズがありません</div>`;
    return;
  }

  gridEl.innerHTML = filtered.map((g, idx) => {
    const isGame = g.category === 'game';
    const catLabel = isGame ? 'ゲーム' : '企画';
    const catColor = isGame ? '#0891b2' : '#db2777';
    const hrs = formatHours1Dec(g.totalSeconds);
    const avgHm = formatSecondsJaHM(g.avgSeconds);
    const dateSpan = g.firstDateStr === g.latestDateStr
      ? g.firstDateStr
      : `${g.firstDateStr} 〜 ${g.latestDateStr}`;
    const posStyle = g.coverThumbPos ? `object-position:${normalizeThumbPos(g.coverThumbPos)};` : '';
    const thumbHtml = g.coverThumb
      ? `<img src="${escapeHtml(g.coverThumb)}" alt="${escapeHtml(g.name)}" loading="lazy" style="${posStyle}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.style.display='none'" />`
      : `<div class="w-full h-full flex items-center justify-center text-[10px] font-bold text-slate-400">${catLabel}</div>`;

    return `<button type="button" onclick="openStreamSeriesDetailByIdx(${idx})" class="group text-left rounded-xl border border-purple-100/90 hover:border-purple-300 bg-white p-2.5 shadow-xs hover:shadow-md transition cursor-pointer flex items-center gap-3 min-w-0">
      <div class="relative w-24 aspect-video rounded-md overflow-hidden bg-slate-100 shrink-0">
        ${thumbHtml}
        <span class="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-900/80 text-white font-mono text-[9.5px] font-bold">全${g.episodeCount}枠</span>
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5 flex-wrap">
          ${renderColoredBadge(catLabel, catColor)}
          <span class="font-mono text-[11px] font-black text-purple-700">${hrs}h</span>
          <span class="text-[10px] text-slate-400 font-mono">（平均 ${escapeHtml(avgHm)}）</span>
        </div>
        <div class="font-bold text-xs sm:text-[13px] text-slate-800 group-hover:text-purple-700 truncate mt-1" title="${escapeHtml(g.name)}">${escapeHtml(g.name)}</div>
        <div class="text-[10px] font-mono text-slate-400 truncate mt-0.5">${escapeHtml(dateSpan)}</div>
      </div>
    </button>`;
  }).join('');
}

function openStreamSeriesDetailByIdx(idx) {
  const grp = _currentRenderedSeriesList[idx];
  if (!grp) return;
  _seriesModalState = { seriesObj: grp, sortOrder: 'asc' };
  renderStreamSeriesDetailModal();
}

function toggleStreamSeriesModalSort() {
  _seriesModalState.sortOrder = _seriesModalState.sortOrder === 'asc' ? 'desc' : 'asc';
  renderStreamSeriesDetailModal();
}

function openSeriesEpisodeDetail(epIdx) {
  const grp = _seriesModalState.seriesObj;
  if (!grp || !grp.sessions[epIdx]) return;
  const sess = grp.sessions[epIdx];
  if (sess.parts.length > 1) {
    showStreamDetailModal(`${sess.dateStr} ${sess.title}`, sess.parts);
  } else {
    openDirectRecordDetail('stream', sess.primary);
  }
}

function renderStreamSeriesDetailModal() {
  const grp = _seriesModalState.seriesObj;
  if (!grp) return;
  const isAsc = _seriesModalState.sortOrder === 'asc';
  const ordered = grp.sessions.map((s, origIdx) => ({ sess: s, epNum: origIdx + 1 }));
  if (!isAsc) ordered.reverse();

  const catLabel = grp.category === 'game' ? 'ゲームシリーズ' : '企画シリーズ';
  const totHms = formatSecondsHMS(grp.totalSeconds);
  const totHrs = formatHours1Dec(grp.totalSeconds);
  const avgHms = formatSecondsHMS(grp.avgSeconds);
  const hasAnyThumb = ordered.some(x => !!x.sess.thumb);

  const html = `<div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 sec-divider-b">
      <div class="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
        ${renderColoredBadge(catLabel, grp.category === 'game' ? '#0891b2' : '#db2777')}
        <span>期間：<strong class="font-mono text-slate-700">${escapeHtml(grp.firstDateStr)} 〜 ${escapeHtml(grp.latestDateStr)}</strong></span>
        <span>1枠平均：<strong class="font-mono text-slate-700">${escapeHtml(avgHms)}</strong></span>
      </div>
      <button type="button" onclick="toggleStreamSeriesModalSort()" class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">
        ${isAsc ? '話数順（#1 → 最新） ↑' : '新しい順（最新 → #1） ↓'}
      </button>
    </div>
    <div class="sec-table-wrap overflow-x-auto custom-scroll">
      <table class="detail-modal-table w-full text-left">
        <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
          <tr>
            <th class="py-1.5 px-2 text-center w-12">話数</th>
            ${hasAnyThumb ? '<th class="py-1.5 px-2 w-24"></th>' : ''}
            <th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleStreamSeriesModalSort()">配信日時 ${isAsc ? '↑' : '↓'}</th>
            <th class="py-1.5 px-2">タイトル</th>
            <th class="py-1.5 px-2 text-right">配信時間</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${ordered.map(({ sess, epNum }) => {
            const linkBadge = sess.isMerged ? renderStreamLinkBadge(sess.primary, false) : '';
            const partners = getStreamCollabPartners(sess.primary);
            const colBadge = partners.length ? renderCollabPartnerBadge(partners.join(', ')) : '';
            return `<tr onclick="openSeriesEpisodeDetail(${epNum - 1})" class="hover:bg-purple-50/40 cursor-pointer">
              <td class="py-1.5 px-2 text-center font-mono font-black text-purple-700 whitespace-nowrap">#${epNum}</td>
              ${hasAnyThumb ? `<td class="py-1.5 px-2 w-24 whitespace-nowrap">${renderStreamThumbHtml(sess.thumb, sess.title, sess.thumbPos, sess.primary._uid)}</td>` : ''}
              <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(sess.dateStr)}</td>
              <td class="py-1.5 px-2 detail-title-cell">
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${(() => {
                    const epUrl = typeof resolveStreamArchiveUrl === 'function'
                      ? resolveStreamArchiveUrl(sess.primary)
                      : String((sess.primary && sess.primary.url) || '').trim();
                    return epUrl
                      ? `<a href="${escapeHtml(epUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="font-bold text-slate-800 hover:text-purple-700 hover:underline detail-title-clamp" title="${escapeHtml(sess.title)}">${escapeHtml(sess.title)} <span class="text-[10px] text-purple-500">↗</span></a>`
                      : `<span class="font-bold text-slate-800 detail-title-clamp" title="${escapeHtml(sess.title)}">${escapeHtml(sess.title)}</span>`;
                  })()}
                  ${colBadge}${linkBadge}
                </div>
              </td>
              <td class="py-1.5 px-2 font-mono text-right text-slate-600 whitespace-nowrap">${formatSecondsHMS(sess.totalSeconds)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  </div>`;

  openDetailModal(
    `『${grp.name}』話数一覧`,
    `全${grp.episodeCount}枠 ／ 合計 ${totHms} (${totHrs}h)`,
    html
  );
}

function normalizeStreamDomMatchTitle(raw) {
  return String(raw || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\u3000・･,，、.．~〜!！?？"'”’\-ー_()/／\\【】\[\]「」『』…↗]+/g, '');
}

function extractSortKeyFromDomText(rawText) {
  const s = String(rawText || '').trim();
  if (!s) return { sk12: '', sk8: '' };
  const m = s.match(/(20\d{2})[\/\-年](\d{1,2})[\/\-月](\d{1,2})日?(?:[\s\S]*?(\d{1,2}):(\d{2}))?/);
  if (!m) return { sk12: '', sk8: '' };
  const y = m[1];
  const mo = String(Number(m[2])).padStart(2, '0');
  const d = String(Number(m[3])).padStart(2, '0');
  const sk8 = `${y}${mo}${d}`;
  if (m[4] !== undefined && m[5] !== undefined) {
    const hh = String(Number(m[4])).padStart(2, '0');
    const mm = String(Number(m[5])).padStart(2, '0');
    return { sk12: `${sk8}${hh}${mm}`, sk8 };
  }
  return { sk12: '', sk8 };
}

function enhanceStreamDomWithArchiveLinks() {
  if (!appData || !Array.isArray(appData.streams)) return;

  const byUid = new Map();
  const bySkTitle = new Map();
  const bySkList = new Map();
  const byDayTitle = new Map();

  appData.streams.forEach(s => {
    if (!s || typeof s !== 'object') return;
    if (s._uid) byUid.set(s._uid, s);
    const sk = String(s.sortKey || '');
    const nt = normalizeStreamDomMatchTitle(s.title);
    if (sk && nt) bySkTitle.set(`${sk}__${nt}`, s);
    if (sk) {
      if (!bySkList.has(sk)) bySkList.set(sk, []);
      bySkList.get(sk).push(s);
    }
    const day8 = sk.slice(0, 8);
    if (day8 && nt && !byDayTitle.has(`${day8}__${nt}`)) {
      byDayTitle.set(`${day8}__${nt}`, s);
    }
  });

  const resolveUrlForStream = (st) => {
    if (!st) return '';
    return typeof resolveStreamArchiveUrl === 'function' ? resolveStreamArchiveUrl(st) : String(st.url || '').trim();
  };

  const findUidInNode = (node) => {
    if (!node) return '';
    const selfOc = node.getAttribute && (node.getAttribute('onclick') || '');
    const mSelf = selfOc.match(/['"](st_[a-zA-Z0-9_-]+)['"]/);
    if (mSelf) return mSelf[1];
    const sub = node.querySelector && node.querySelector('[onclick*="st_"]');
    if (sub) {
      const mSub = (sub.getAttribute('onclick') || '').match(/['"](st_[a-zA-Z0-9_-]+)['"]/);
      if (mSub) return mSub[1];
    }
    return '';
  };

  const resolveStreamFromDomParts = (node, dateText, rawTitleText) => {
    const uid = findUidInNode(node);
    if (uid && byUid.has(uid)) return byUid.get(uid);

    const { sk12, sk8 } = extractSortKeyFromDomText(dateText);
    const nt = normalizeStreamDomMatchTitle(rawTitleText);

    if (sk12 && nt && bySkTitle.has(`${sk12}__${nt}`)) {
      return bySkTitle.get(`${sk12}__${nt}`);
    }
    if (sk12 && bySkList.has(sk12)) {
      const list = bySkList.get(sk12);
      if (list.length === 1) return list[0];
      if (nt) {
        const hit = list.find(x => {
          const xnt = normalizeStreamDomMatchTitle(x.title);
          return xnt && (nt.includes(xnt) || xnt.includes(nt));
        });
        if (hit) return hit;
      }
      return list[0];
    }
    if (sk8 && nt && byDayTitle.has(`${sk8}__${nt}`)) {
      return byDayTitle.get(`${sk8}__${nt}`);
    }
    return null;
  };

  // 1) 配信ログ（リスト表示 #streamLogsTableBody）
  const tbody = document.getElementById('streamLogsTableBody');
  if (tbody) {
    Array.from(tbody.querySelectorAll('tr')).forEach(tr => {
      if (!tr.cells || tr.cells.length < 2) return;
      const dateCell = tr.cells[0];
      const titleCell = tr.cells[1];
      const clamp = titleCell.querySelector('.log-title-clamp, .detail-title-clamp');
      const rawTitle = clamp
        ? (clamp.getAttribute('title') || clamp.textContent || '')
        : (titleCell.textContent || '');

      const st = resolveStreamFromDomParts(tr, dateCell.textContent || '', rawTitle);
      if (!st) return;

      if (!tr.getAttribute('onclick') && !tr.dataset.rowClickBound && st._uid) {
        tr.dataset.rowClickBound = '1';
        tr.classList.add('cursor-pointer');
        tr.addEventListener('click', (ev) => {
          if (ev.target && ev.target.closest && ev.target.closest('a, button')) return;
          if (typeof window.openSingleStreamModal === 'function') {
            window.openSingleStreamModal(st._uid);
          }
        });
      }

      if (titleCell.querySelector('a[data-stream-arc-link]')) return;
      const url = resolveUrlForStream(st);
      if (!url) return;

      const openLbl = typeof getStreamArchiveOpenLabel === 'function' ? getStreamArchiveOpenLabel(url) : '配信を開く ↗';
      const pill = document.createElement('a');
      pill.href = url;
      pill.target = '_blank';
      pill.rel = 'noopener noreferrer';
      pill.dataset.streamArcLink = '1';
      pill.className = 'stream-ext-link-pill ml-1.5 shrink-0';
      pill.title = openLbl;
      pill.textContent = '↗';
      pill.addEventListener('click', ev => ev.stopPropagation());

      if (clamp && !clamp.querySelector('a')) {
        const titleLink = document.createElement('a');
        titleLink.href = url;
        titleLink.target = '_blank';
        titleLink.rel = 'noopener noreferrer';
        titleLink.className = 'hover:underline hover:text-purple-700 transition-colors';
        titleLink.title = openLbl;
        titleLink.addEventListener('click', ev => ev.stopPropagation());
        while (clamp.firstChild) {
          titleLink.appendChild(clamp.firstChild);
        }
        clamp.appendChild(titleLink);
      }

      if (clamp && clamp.parentElement) {
        clamp.parentElement.insertBefore(pill, clamp.nextSibling);
      } else {
        titleCell.appendChild(pill);
      }
    });
  }

  // 2) 配信ランキング TOP10（#streamTopDurationWrap：最長・最短モードの各枠）
  const topWrap = document.getElementById('streamTopDurationWrap');
  if (topWrap && (typeof streamTop10Mode === 'undefined' || streamTop10Mode === 'longest' || streamTop10Mode === 'shortest')) {
    Array.from(topWrap.children).forEach(row => {
      if (!row || row.querySelector('a[data-stream-arc-link]')) return;
      const titleEl = row.querySelector('.truncate, .log-title-clamp, .font-bold');
      const rawTitle = titleEl ? (titleEl.getAttribute('title') || titleEl.textContent || '') : '';
      const st = resolveStreamFromDomParts(row, row.textContent || '', rawTitle);
      const url = st ? resolveUrlForStream(st) : '';
      if (!url || !titleEl) return;

      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.dataset.streamArcLink = '1';
      a.className = 'stream-ext-link-pill ml-1 shrink-0';
      a.title = typeof getStreamArchiveOpenLabel === 'function' ? getStreamArchiveOpenLabel(url) : '配信を開く ↗';
      a.textContent = '↗';
      a.addEventListener('click', ev => ev.stopPropagation());
      if (titleEl.parentElement) {
        titleEl.parentElement.insertBefore(a, titleEl.nextSibling);
      }
    });
  }
}

(function bindStreamSeriesRenderHook() {
  function attach() {
    window.openSingleStreamModal = function (uid) {
      const st = (appData && Array.isArray(appData.streams) ? appData.streams : []).find(x => x && x._uid === uid);
      if (!st) return;
      if (typeof openDirectRecordDetail === 'function') {
        openDirectRecordDetail('stream', st);
      }
    };

    if (typeof window.renderStreamLogsTable === 'function' && !window.renderStreamLogsTable.__arcLinkHooked) {
      const origLogs = window.renderStreamLogsTable;
      const wrappedLogs = function () {
        const res = origLogs.apply(this, arguments);
        try { enhanceStreamDomWithArchiveLinks(); } catch (e) { console.warn(e); }
        return res;
      };
      wrappedLogs.__arcLinkHooked = true;
      window.renderStreamLogsTable = wrappedLogs;
    }
    if (typeof window.renderStreamingSection === 'function' && !window.renderStreamingSection.__seriesHooked) {
      const orig = window.renderStreamingSection;
      const wrapped = function () {
        const res = orig.apply(this, arguments);
        try { renderStreamSeriesSection(); } catch (e) { console.warn(e); }
        try { enhanceStreamDomWithArchiveLinks(); } catch (e) { console.warn(e); }
        return res;
      };
      wrapped.__seriesHooked = true;
      window.renderStreamingSection = wrapped;
    }
    [
      'setStreamLogViewMode',
      'setStreamTop10Mode',
      'toggleStreamTop10LinkMerge',
      'toggleSortOrder',
      'toggleStreamDurationSort'
    ].forEach(fnName => {
      if (typeof window[fnName] === 'function' && !window[fnName].__arcLinkSubHooked) {
        const origSub = window[fnName];
        const wrappedSub = function () {
          const res = origSub.apply(this, arguments);
          try { enhanceStreamDomWithArchiveLinks(); } catch (e) {}
          return res;
        };
        wrappedSub.__arcLinkSubHooked = true;
        window[fnName] = wrappedSub;
      }
    });
    ['applyStreamPreset', 'setStreamLogMonthFilter'].forEach(fnName => {
      if (typeof window[fnName] === 'function' && !window[fnName].__seriesLogRevealHooked) {
        const origFn = window[fnName];
        const wrappedFn = function () {
          if (streamBottomFrameMode !== 'log') {
            streamBottomFrameMode = 'log';
            syncStreamBottomFrameModeUI();
          }
          return origFn.apply(this, arguments);
        };
        wrappedFn.__seriesLogRevealHooked = true;
        window[fnName] = wrappedFn;
      }
    });
    try { enhanceStreamDomWithArchiveLinks(); } catch (e) {}
  }
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attach);
  } else {
    attach();
  }
})();

(function bindStreamSeriesImportHooks() {
  if (typeof window.inheritStreamThumbs === 'function' && !window.inheritStreamThumbs.__seriesHooked) {
    const origInherit = window.inheritStreamThumbs;
    const wrappedInherit = function (newList, prevList) {
      const bySkTitle = new Map();
      const bySk = new Map();
      if (Array.isArray(prevList)) {
        prevList.forEach(s => {
          if (!s) return;
          const ser = cleanSingleLineField(s.series || '');
          const cat = cleanSingleLineField(s.seriesCat || '');
          const excl = !!s.seriesExcluded;
          const u = cleanSingleLineField(s.url || '');
          if (!ser && !cat && !excl && !u) return;
          const payload = { series: ser, seriesCat: cat, seriesExcluded: excl, url: u };
          const sk = String(s.sortKey || '');
          const nt = normalizeSeriesCompareKey(s.title || '');
          if (sk && nt) bySkTitle.set(`${sk}__${nt}`, payload);
          if (sk && !bySk.has(sk)) bySk.set(sk, payload);
        });
      }
      const res = origInherit.apply(this, arguments);
      if ((bySkTitle.size || bySk.size) && Array.isArray(newList)) {
        newList.forEach(s => {
          if (!s) return;
          const sk = String(s.sortKey || '');
          const nt = normalizeSeriesCompareKey(s.title || '');
          const hit = (sk && nt && bySkTitle.get(`${sk}__${nt}`)) || (sk && bySk.get(sk)) || null;
          if (!hit) return;
          if (!s.series && hit.series) s.series = hit.series;
          if (!s.seriesCat && (hit.seriesCat === 'game' || hit.seriesCat === 'project')) s.seriesCat = hit.seriesCat;
          if (hit.seriesExcluded) s.seriesExcluded = true;
          if (!s.url && hit.url) s.url = hit.url;
        });
      }
      return res;
    };
    wrappedInherit.__seriesHooked = true;
    window.inheritStreamThumbs = wrappedInherit;
  }

  if (typeof window.handleFilesSelected === 'function' && !window.handleFilesSelected.__seriesHooked) {
    const origHandleFiles = window.handleFilesSelected;
    const wrappedHandleFiles = async function (fileList) {
      const files = Array.from(fileList || []);
      let importedSeriesMeta = null;
      let importedNotices = null;
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (f && String(f.name || '').toLowerCase().endsWith('.json')) {
          try {
            const parsed = JSON.parse(await f.text());
            if (parsed && parsed.streamSeriesMeta && typeof parsed.streamSeriesMeta === 'object' && !Array.isArray(parsed.streamSeriesMeta)) {
              importedSeriesMeta = parsed.streamSeriesMeta;
            }
            if (parsed && Array.isArray(parsed.notices)) {
              importedNotices = parsed.notices;
            }
          } catch (e) {}
        }
      }
      const res = await origHandleFiles.apply(this, arguments);
      let touchedExtra = false;
      if (importedSeriesMeta && appData && typeof appData === 'object') {
        appData.streamSeriesMeta = importedSeriesMeta;
        touchedExtra = true;
      }
      if (importedNotices && appData && typeof appData === 'object') {
        appData.notices = importedNotices;
        if (appData.loadedFlags) appData.loadedFlags.notice = importedNotices.length > 0;
        sanitizeLoadedDataCollections(appData);
        touchedExtra = true;
      }
      if (touchedExtra) {
        saveStateToLocal(false);
        renderAll();
      }
      return res;
    };
    wrappedHandleFiles.__seriesHooked = true;
    window.handleFilesSelected = wrappedHandleFiles;
  }

  if (typeof window.updateLoadedStatusUI === 'function' && !window.updateLoadedStatusUI.__noticeHooked) {
    const origUpdateStatus = window.updateLoadedStatusUI;
    const wrappedUpdateStatus = function () {
      const res = origUpdateStatus.apply(this, arguments);
      const wrap = document.getElementById('loadedFilesStatus');
      const cnt = (appData && Array.isArray(appData.notices)) ? appData.notices.length : 0;
      if (wrap && cnt > 0 && !appData.isSample && !wrap.textContent.includes('メンテ・備考')) {
        const chip = document.createElement('span');
        chip.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] loaded-chip-ok font-bold';
        chip.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span><span>メンテ・備考</span><span class="font-mono font-normal opacity-80">読込済 (${cnt})</span>`;
        wrap.appendChild(chip);
      }
      return res;
    };
    wrappedUpdateStatus.__noticeHooked = true;
    window.updateLoadedStatusUI = wrappedUpdateStatus;
  }

  if (typeof window.parseStreamingRows === 'function' && !window.parseStreamingRows.__urlHooked) {
    const origParseSt = window.parseStreamingRows;
    const wrappedParseSt = function (rows, ws) {
      const parsed = origParseSt.apply(this, arguments);
      if (!Array.isArray(parsed) || !parsed.length || !Array.isArray(rows) || rows.length < 2) return parsed;
      const hdr = (rows[0] || []).map(h => String(h || '').trim().toLowerCase());
      const urlColIdx = hdr.findIndex(h => /^(url|リンク|アーカイブ|アーカイブurl|配信url|録画url)$/i.test(h));
      const titleColIdx = hdr.findIndex(h => /タイトル|title/i.test(h));
      if (urlColIdx < 0 && !ws) return parsed;

      const byRowUrl = new Map();
      for (let rIdx = 1; rIdx < rows.length; rIdx++) {
        const row = rows[rIdx] || [];
        let u = urlColIdx >= 0 ? cleanSingleLineField(row[urlColIdx] || '') : '';
        if (!u && ws && typeof XLSX !== 'undefined' && XLSX.utils) {
          const checkCols = [urlColIdx, titleColIdx].filter(c => c >= 0);
          for (let ci = 0; ci < checkCols.length; ci++) {
            const addr = XLSX.utils.encode_cell({ r: rIdx, c: checkCols[ci] });
            const cell = ws[addr];
            if (cell && cell.l && cell.l.Target) {
              u = cleanSingleLineField(cell.l.Target);
              if (u) break;
            }
          }
        }
        if (u && /^https?:\/\//i.test(u)) {
          const tRaw = titleColIdx >= 0 ? normalizeSeriesCompareKey(row[titleColIdx] || '') : '';
          if (tRaw) byRowUrl.set(`${rIdx}__${tRaw}`, u);
          byRowUrl.set(`idx__${rIdx - 1}`, u);
        }
      }
      if (byRowUrl.size > 0) {
        if (parsed.length === rows.length - 1) {
          parsed.forEach((st, idx) => {
            const u = byRowUrl.get(`idx__${idx}`);
            if (st && u && !st.url) st.url = u;
          });
        } else {
          for (const [k, u] of byRowUrl.entries()) {
            if (!k.includes('__') || k.startsWith('idx__')) continue;
            const nt = k.split('__')[1];
            const hit = parsed.find(st => st && !st.url && normalizeSeriesCompareKey(st.title || '') === nt);
            if (hit) hit.url = u;
          }
        }
      }
      return parsed;
    };
    wrappedParseSt.__urlHooked = true;
    window.parseStreamingRows = wrappedParseSt;
  }
})();
