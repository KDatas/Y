// =========================================================================
// 21. ゲームタイトル・企画シリーズ 自動グルーピング ＆ 手動編集管理 (v140)
// =========================================================================
let streamBottomFrameMode = 'log';     // 'log' (配信ログ) | 'series' (ゲーム・企画シリーズ)
let streamSeriesPeriodScope = 'all';   // 'all' (年またぎシリーズも通算集計) | 'year' (対象年のみ)
let streamSeriesCatFilter = 'all';     // 'all' | 'game' | 'project'
let streamSeriesSortMode = 'latest';   // 'latest' | 'hours' | 'count' | 'first' | 'name'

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
        return { name: cleanedB, category: cat, isCurated: false, hasEpMarker };
      }
    }
  }

  if (!hasEpMarker) {
    return isGameTag ? { name: rawTitle, category: 'game', isCurated: false } : null;
  }

  const base = rawTitle
    .replace(/【[^】]*】/g, ' ')
    .replace(/\s*(?:[#＃]\s*(?:[0-9０-９]{1,3}|特別編|おまけ).*)$/i, '')
    .replace(/\s*(?:\bpart\s*[0-9０-９]{1,2}\b.*)$/i, '')
    .replace(/\s*(?:第[0-9０-９一二三四五六七八九十]+(?:話|回|幕).*)$/i, '')
    .replace(/\s*(?:その[0-9０-９①-⑳]+.*)$/i, '')
    .replace(/\s*(?:\(続\)|（続）|※ネタバレ注意).*$/i, '')
    .trim();

  if (base.length < 2) return null;
  return { name: base, category: cat, isCurated: false, hasEpMarker: true };
}

// 1件の配信が「シリーズ」か「それ以外（null）」かを判定（自動判定は全期間2枠以上のみシリーズとする）
function resolveEffectiveStreamSeriesInfo(streamObj, autoFreqMap = null) {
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
    return { name: finalName, category: cat === 'game' ? 'game' : 'project', isManual: true, isDirectManual: true };
  }

  const autoCand = inferAutoStreamSeriesCandidate(streamObj);
  if (!autoCand || !autoCand.name) return null;

  const cMeta = metaStore[autoCand.name] || {};
  const finalName = cleanSingleLineField(cMeta.renamedTo || autoCand.name) || autoCand.name;
  const fMeta = metaStore[finalName] || cMeta;
  if (fMeta.hidden) return null;

  const freqMap = autoFreqMap || buildGlobalStreamSeriesAutoFreqMap();
  const k = normalizeSeriesCompareKey(finalName);
  if ((freqMap.get(k) || 0) < 2) {
    return null;
  }

  const hasMetaOverride = !!(cMeta.renamedTo || fMeta.category);
  const cat = fMeta.category || autoCand.category || 'project';
  return {
    name: finalName,
    category: cat === 'game' ? 'game' : 'project',
    isManual: hasMetaOverride,
    isDirectManual: false,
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
    const info = resolveEffectiveStreamSeriesInfo(sess.seriesSource, autoFreqMap);
    if (!info || !info.name) return;
    const normKey = normalizeSeriesCompareKey(info.name) || info.name;
    if (!seriesMap.has(normKey)) {
      seriesMap.set(normKey, {
        key: normKey,
        name: info.name,
        category: info.category,
        hasManual: false,
        hasDirectManual: false,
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
    if (info.isDirectManual) {
      grp.hasDirectManual = true;
    }
    grp.sessions.push(sess);
    sess.parts.forEach(p => { if (!grp.rawStreams.includes(p)) grp.rawStreams.push(p); });
    grp.totalSeconds += sess.totalSeconds;
  });

  const results = [];
  seriesMap.forEach(grp => {
    const totalGlobalCount = autoFreqMap.get(grp.key) || grp.sessions.length;
    if (grp.sessions.length < 2 && totalGlobalCount < 2 && !grp.hasDirectManual) {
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
  const list = buildStreamSeriesCatalog({ scope: 'all' });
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
      const resolved = resolveEffectiveStreamSeriesInfo(s, autoFreqMap);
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
  const fullCatalog = buildStreamSeriesCatalog({ scope: 'all' });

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

// 除外済みのシリーズ・シリーズ外指定枠を一覧化（復元用）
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

function renderStreamSeriesSection() {
  syncStreamBottomFrameModeUI();
  const gridEl = document.getElementById('streamSeriesGrid');
  if (!gridEl) return;

  const btnAllScope = document.getElementById('stSerScopeBtn-all');
  const btnYrScope = document.getElementById('stSerScopeBtn-year');
  if (btnAllScope) btnAllScope.className = streamSeriesPeriodScope === 'all' ? 'seg-sm-on' : 'seg-sm-off';
  if (btnYrScope) {
    btnYrScope.textContent = (typeof isAllYearsSelected === 'function' && isAllYearsSelected())
      ? '対象年連動'
      : `${formatSelectedYearsLabel(true)}のみ`;
    btnYrScope.className = streamSeriesPeriodScope === 'year' ? 'seg-sm-on' : 'seg-sm-off';
  }

  ['all', 'game', 'project'].forEach(c => {
    const b = document.getElementById(`stSerCatBtn-${c}`);
    if (b) b.className = streamSeriesCatFilter === c ? 'seg-sm-on' : 'seg-sm-off';
  });

  const sortSel = document.getElementById('stSerSortSelect');
  if (sortSel && sortSel.value !== streamSeriesSortMode) {
    sortSel.value = streamSeriesSortMode;
  }

  const q = (document.getElementById('stSerSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();
  const catalog = buildStreamSeriesCatalog({
    scope: streamSeriesPeriodScope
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

    if (typeof streamGalleryThumbOnly !== 'undefined') {
      streamGalleryThumbOnly = false;
    }
    window.toggleStreamGalleryThumbOnly = function () {
      if (typeof streamGalleryThumbOnly !== 'undefined') streamGalleryThumbOnly = false;
    };

    if (typeof window.renderStreamLogsTable === 'function' && !window.renderStreamLogsTable.__arcLinkHooked) {
      const origLogs = window.renderStreamLogsTable;
      const wrappedLogs = function () {
        if (typeof streamGalleryThumbOnly !== 'undefined') streamGalleryThumbOnly = false;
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
      if (wrap && wrap.children.length > 1) {
        const chipRank = (node) => {
          const t = String(node.textContent || '');
          if (/Streaming|配信/i.test(t)) return 1;
          if (/Setlist|セットリスト/i.test(t)) return 2;
          if (/Event|イベント/i.test(t)) return 3;
          if (/Song|Full/i.test(t)) return 4;
          if (/Short/i.test(t)) return 5;
          if (/Release|リリース/i.test(t)) return 6;
          if (/Youtube/i.test(t)) return 7;
          if (/Record/i.test(t)) return 8;
          if (/メンテ|備考/.test(t)) return 9;
          return 99;
        };
        const sortedChips = Array.from(wrap.children).sort((a, b) => chipRank(a) - chipRank(b));
        sortedChips.forEach(ch => wrap.appendChild(ch));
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

// =========================================================================
// セットリスト下部 1フレーム切替（楽曲一覧 ⇄ 歌唱ログ）＆ 種別チェックボックス複数選択 (v161)
// =========================================================================
const SETLIST_TYPE_STANDARD_ORDER = [
  '歌枠', 'カラオケ', '弾き語り', 'コラボ歌枠', '記念歌枠',
  'LIVE (solo)', 'LIVE (Comp)', 'LIVE (Guest)', 'LIVE'
];

function syncSetlistBottomFrameModeUI() {
  const isLogs = typeof setlistBottomFrameMode !== 'undefined' && setlistBottomFrameMode === 'logs';
  const btnSongs = document.getElementById('slBottomModeBtn-songs');
  const btnLogs = document.getElementById('slBottomModeBtn-logs');
  if (btnSongs) btnSongs.className = !isLogs ? 'seg-btn-on' : 'seg-btn-off';
  if (btnLogs) btnLogs.className = isLogs ? 'seg-btn-on' : 'seg-btn-off';

  const songsTop = document.getElementById('setlistSongsTopSubBar');
  const logsTop = document.getElementById('setlistLogsTopSubBar');
  const songsPane = document.getElementById('setlistSongsFramePane');
  const logsPane = document.getElementById('setlistLogsFramePane');
  if (songsTop) songsTop.classList.toggle('hidden', isLogs);
  if (logsTop) logsTop.classList.toggle('hidden', !isLogs);
  if (songsPane) songsPane.classList.toggle('hidden', isLogs);
  if (logsPane) logsPane.classList.toggle('hidden', !isLogs);
}

function closeSetlistTypeDropdownMenus() {
  document.getElementById('slSongsTypeFilterMenu')?.classList.add('hidden');
  document.getElementById('slLogsTypeFilterMenu')?.classList.add('hidden');
}

function setSetlistBottomFrameMode(mode) {
  setlistBottomFrameMode = mode === 'logs' ? 'logs' : 'songs';
  closeSetlistTypeDropdownMenus();
  syncSetlistBottomFrameModeUI();
  refreshSetlistTypeDropdownsAndCountsUI();
}

function toggleSetlistTypeDropdown(target, ev) {
  if (ev) ev.stopPropagation();
  const songsMenu = document.getElementById('slSongsTypeFilterMenu');
  const logsMenu = document.getElementById('slLogsTypeFilterMenu');
  if (target === 'logs') {
    songsMenu?.classList.add('hidden');
    logsMenu?.classList.toggle('hidden');
  } else {
    logsMenu?.classList.add('hidden');
    songsMenu?.classList.toggle('hidden');
  }
}

document.addEventListener('click', (ev) => {
  const sWrap = document.getElementById('slSongsTypeFilterWrap');
  const sMenu = document.getElementById('slSongsTypeFilterMenu');
  if (sMenu && !sMenu.classList.contains('hidden') && sWrap && !sWrap.contains(ev.target)) {
    sMenu.classList.add('hidden');
  }
  const lWrap = document.getElementById('slLogsTypeFilterWrap');
  const lMenu = document.getElementById('slLogsTypeFilterMenu');
  if (lMenu && !lMenu.classList.contains('hidden') && lWrap && !lWrap.contains(ev.target)) {
    lMenu.classList.add('hidden');
  }
});

function extractSetlistTypesFromHiddenBar() {
  const bar = document.getElementById('setlistTypeFilterBar');
  if (!bar) return [];
  const out = [];
  const seen = new Set();
  bar.querySelectorAll('button').forEach(btn => {
    const oc = String(btn.getAttribute('onclick') || '');
    const m = oc.match(/toggleSetlistTypeFilter\(\s*(['"])([\s\S]*?)\1\s*\)/);
    if (!m) return;
    const tp = m[2].replace(/\\(['"\\])/g, '$1').trim();
    if (!tp || seen.has(tp)) return;
    seen.add(tp);
    const txt = String(btn.textContent || '').trim();
    let cnt = null;
    if (txt.startsWith(tp)) {
      const rest = txt.slice(tp.length).trim();
      const cm = rest.match(/^\(?(\d+)\)?$/);
      if (cm) cnt = Number(cm[1]);
    }
    out.push({ type: tp, barCount: cnt });
  });
  return out;
}

function computeSetlistTypeCountsByPane() {
  const allRows = (typeof appData !== 'undefined' && appData && Array.isArray(appData.setlist)) ? appData.setlist : [];
  const yearRows = typeof filterBySelectedYear === 'function' ? filterBySelectedYear(allRows) : allRows;
  const scope = typeof setlistAnalyticsScope !== 'undefined' ? setlistAnalyticsScope : 'stream';
  const dispMode = typeof setlistDisplayMode !== 'undefined' ? setlistDisplayMode : 'unique';

  const isFullOnly = !!document.getElementById('slChorusBtn-full')?.classList.contains('seg-sm-on');
  const isOneOnly = !!document.getElementById('slChorusBtn-one')?.classList.contains('seg-sm-on');
  const matchesChorus = (r) => {
    if (!r) return false;
    if (isFullOnly && r.isOneChorus) return false;
    if (isOneOnly && !r.isOneChorus) return false;
    return true;
  };
  const getSongKey = (r) => {
    const clean = cleanSingleLineField((r && r.title) || '');
    if (!clean) return '';
    return (typeof normalizeSongCrossKey === 'function' && normalizeSongCrossKey(clean)) || clean.normalize('NFKC').toLowerCase();
  };

  // 1) 楽曲一覧側の種別ごと件数
  const songCounts = {};
  if (dispMode === 'unsung') {
    const sungInTarget = new Set();
    yearRows.forEach(r => {
      if (!r || !matchesSetlistScope(r, scope) || !matchesChorus(r)) return;
      const k = getSongKey(r);
      if (k) sungInTarget.add(k);
    });
    const perTypeSets = {};
    allRows.forEach(r => {
      if (!r || !matchesSetlistScope(r, scope) || !matchesChorus(r)) return;
      const k = getSongKey(r);
      if (!k || sungInTarget.has(k)) return;
      const tp = normalizeSetlistType(r.type || '歌枠');
      if (!perTypeSets[tp]) perTypeSets[tp] = new Set();
      perTypeSets[tp].add(k);
    });
    Object.keys(perTypeSets).forEach(tp => { songCounts[tp] = perTypeSets[tp].size; });
  } else if (dispMode === 'all') {
    yearRows.forEach(r => {
      if (!r || !matchesSetlistScope(r, scope) || !matchesChorus(r)) return;
      const tp = normalizeSetlistType(r.type || '歌枠');
      songCounts[tp] = (songCounts[tp] || 0) + 1;
    });
  } else {
    const perTypeSets = {};
    yearRows.forEach(r => {
      if (!r || !matchesSetlistScope(r, scope) || !matchesChorus(r)) return;
      const k = getSongKey(r);
      if (!k) return;
      const tp = normalizeSetlistType(r.type || '歌枠');
      if (!perTypeSets[tp]) perTypeSets[tp] = new Set();
      perTypeSets[tp].add(k);
    });
    Object.keys(perTypeSets).forEach(tp => { songCounts[tp] = perTypeSets[tp].size; });
  }

  // 2) 歌唱ログ側の種別ごと枠数（セッション数）
  const logSessionsByType = {};
  yearRows.forEach(r => {
    if (!r || !matchesSetlistScopeRaw(r, scope)) return;
    const tp = normalizeSetlistType(r.type || '歌枠');
    const sessKey = `${String(r.dateStr || '').trim()}__${cleanSingleLineField(r.streamTitle || '')}__${tp}`;
    if (!logSessionsByType[tp]) logSessionsByType[tp] = new Set();
    logSessionsByType[tp].add(sessKey);
  });
  const logCounts = {};
  Object.keys(logSessionsByType).forEach(tp => {
    logCounts[tp] = logSessionsByType[tp].size;
  });

  return { songCounts, logCounts };
}

function getOrderedAvailableSetlistTypes(barItems, songCounts, logCounts) {
  const seen = new Set();
  const ordered = [];
  const pushType = (tp) => {
    const s = String(tp || '').trim();
    if (!s || seen.has(s)) return;
    seen.add(s);
    ordered.push(s);
  };

  barItems.forEach(it => pushType(it.type));

  const dataTypes = Array.from(new Set([...Object.keys(songCounts), ...Object.keys(logCounts)]));
  SETLIST_TYPE_STANDARD_ORDER.forEach(tp => {
    if (dataTypes.includes(tp)) pushType(tp);
  });
  dataTypes
    .filter(tp => !seen.has(tp))
    .sort((a, b) => ((songCounts[b] || 0) - (songCounts[a] || 0)) || ((logCounts[b] || 0) - (logCounts[a] || 0)) || a.localeCompare(b, 'ja'))
    .forEach(pushType);

  if (typeof selectedSetlistTypes !== 'undefined') {
    selectedSetlistTypes.forEach(pushType);
  }
  return ordered;
}

function refreshSetlistTypeDropdownsAndCountsUI() {
  syncSetlistBottomFrameModeUI();

  // 歌唱ログ件数バッジを実際のテーブル行数と同期
  const logTbody = document.getElementById('setlistLogsTableBody');
  const logBadge = document.getElementById('setlistLogCountBadge');
  if (logTbody && logBadge) {
    const validRows = Array.from(logTbody.querySelectorAll('tr')).filter(tr => !tr.querySelector('td[colspan]'));
    logBadge.textContent = `${validRows.length}枠`;
  }

  const selSet = typeof selectedSetlistTypes !== 'undefined' ? selectedSetlistTypes : new Set();
  const barItems = extractSetlistTypesFromHiddenBar();
  const barCountMap = {};
  barItems.forEach(it => {
    if (it.barCount !== null) barCountMap[it.type] = it.barCount;
  });

  const { songCounts, logCounts } = computeSetlistTypeCountsByPane();
  const availableTypes = getOrderedAvailableSetlistTypes(barItems, songCounts, logCounts);

  const selCnt = selSet.size;
  const btnTextStr = selCnt === 0
    ? 'すべての種別'
    : (selCnt === 1 ? `種別: ${Array.from(selSet)[0]}` : `種別 (${selCnt}件)`);
  const btnClassStr = selCnt > 0
    ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-600 text-[11px] font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer whitespace-nowrap'
    : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-200 text-[11px] font-bold text-slate-700 bg-white hover:bg-purple-50 cursor-pointer whitespace-nowrap';

  [
    { btnId: 'slSongsTypeFilterBtn', txtId: 'slSongsTypeFilterBtnText', listId: 'slSongsTypeFilterList', isLog: false },
    { btnId: 'slLogsTypeFilterBtn',  txtId: 'slLogsTypeFilterBtnText',  listId: 'slLogsTypeFilterList',  isLog: true }
  ].forEach(({ btnId, txtId, listId, isLog }) => {
    const btnEl = document.getElementById(btnId);
    const txtEl = document.getElementById(txtId);
    const listEl = document.getElementById(listId);
    if (txtEl) txtEl.textContent = btnTextStr;
    if (btnEl) btnEl.className = btnClassStr;
    if (!listEl) return;

    if (!availableTypes.length) {
      listEl.innerHTML = '<div class="py-2 px-2 text-center text-[10.5px] text-slate-400">該当する種別がありません</div>';
      return;
    }

    listEl.innerHTML = availableTypes.map(tp => {
      const checked = selSet.has(tp);
      const rawCol = typeof getSetlistTypeColor === 'function' ? getSetlistTypeColor(tp) : '#7c5cc4';
      const dotCol = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(rawCol) : rawCol;
      const cnt = isLog
        ? (logCounts[tp] || 0)
        : (Object.prototype.hasOwnProperty.call(barCountMap, tp) ? barCountMap[tp] : (songCounts[tp] || 0));
      return `<label class="flex items-center justify-between gap-2 px-2 py-1 rounded-md hover:bg-purple-50 cursor-pointer select-none">
        <span class="inline-flex items-center gap-1.5 min-w-0">
          <input type="checkbox" data-sl-type="${escapeHtml(tp)}" ${checked ? 'checked' : ''} onchange="onToggleSetlistTypeCheckbox('${escapeJsAttr(tp)}')" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
          <span class="w-2 h-2 rounded-[1.5px] shrink-0" style="background-color:${dotCol};"></span>
          <span class="font-bold text-slate-700 truncate">${escapeHtml(tp)}</span>
        </span>
        <span class="font-mono text-[10px] text-slate-400 shrink-0">${cnt}</span>
      </label>`;
    }).join('');
  });
}

function triggerSetlistViewsRefreshAfterTypeChange() {
  if (typeof window.filterSetlistDisplay === 'function') window.filterSetlistDisplay();
  if (typeof window.renderSetlistLogsTable === 'function') window.renderSetlistLogsTable();
  refreshSetlistTypeDropdownsAndCountsUI();
}

function onToggleSetlistTypeCheckbox(tp) {
  if (!tp || typeof selectedSetlistTypes === 'undefined') return;
  if (selectedSetlistTypes.has(tp)) selectedSetlistTypes.delete(tp);
  else selectedSetlistTypes.add(tp);
  triggerSetlistViewsRefreshAfterTypeChange();
}

function selectAllSetlistTypeOptions() {
  if (typeof selectedSetlistTypes === 'undefined') return;
  const barItems = extractSetlistTypesFromHiddenBar();
  const { songCounts, logCounts } = computeSetlistTypeCountsByPane();
  const allTypes = getOrderedAvailableSetlistTypes(barItems, songCounts, logCounts);
  selectedSetlistTypes.clear();
  allTypes.forEach(tp => selectedSetlistTypes.add(tp));
  triggerSetlistViewsRefreshAfterTypeChange();
}

function clearAllSetlistTypeOptions() {
  if (typeof selectedSetlistTypes !== 'undefined') selectedSetlistTypes.clear();
  if (typeof window.clearSetlistTypeFilter === 'function') {
    window.clearSetlistTypeFilter();
  } else if (typeof window.filterSetlistDisplay === 'function') {
    window.filterSetlistDisplay();
  }
  if (typeof window.renderSetlistLogsTable === 'function') window.renderSetlistLogsTable();
  refreshSetlistTypeDropdownsAndCountsUI();
}

(function bindSetlistBottomFrameHooks() {
  function attachSetlistHooks() {
    if (typeof window.renderSetlistLogsTable === 'function' && !window.renderSetlistLogsTable.__slFrameHooked) {
      const origLogs = window.renderSetlistLogsTable;
      const wrappedLogs = function () {
        const hasTypeFilter = typeof selectedSetlistTypes !== 'undefined' && selectedSetlistTypes.size > 0;
        if (!hasTypeFilter || typeof appData === 'undefined' || !appData || !Array.isArray(appData.setlist)) {
          const res = origLogs.apply(this, arguments);
          try { refreshSetlistTypeDropdownsAndCountsUI(); } catch (e) {}
          return res;
        }
        const savedSetlist = appData.setlist;
        try {
          appData.setlist = savedSetlist.filter(r => {
            if (!r) return false;
            const tp = typeof normalizeSetlistType === 'function'
              ? normalizeSetlistType(r.type || '歌枠')
              : String(r.type || '歌枠').trim();
            return selectedSetlistTypes.has(tp);
          });
          return origLogs.apply(this, arguments);
        } finally {
          appData.setlist = savedSetlist;
          try { refreshSetlistTypeDropdownsAndCountsUI(); } catch (e) {}
        }
      };
      wrappedLogs.__slFrameHooked = true;
      window.renderSetlistLogsTable = wrappedLogs;
    }

    [
      'renderSingingSection',
      'filterSetlistDisplay',
      'setSetlistAnalyticsScope',
      'setSetlistChorusFilter',
      'setSetlistMode',
      'setSetlistDisplayMode',
      'toggleSetlistTypeFilter',
      'clearSetlistTypeFilter',
      'toggleSetlistLogNoOrderOnly'
    ].forEach(fnName => {
      if (typeof window[fnName] === 'function' && !window[fnName].__slFrameSyncHooked) {
        const origFn = window[fnName];
        const wrappedFn = function () {
          const res = origFn.apply(this, arguments);
          if ((fnName === 'toggleSetlistTypeFilter' || fnName === 'clearSetlistTypeFilter') && typeof window.renderSetlistLogsTable === 'function') {
            try { window.renderSetlistLogsTable(); } catch (e) {}
          }
          try { refreshSetlistTypeDropdownsAndCountsUI(); } catch (e) {}
          return res;
        };
        wrappedFn.__slFrameSyncHooked = true;
        window[fnName] = wrappedFn;
      }
    });

    if (typeof window.setSetlistLogMonthFilter === 'function' && !window.setSetlistLogMonthFilter.__slRevealLogsHooked) {
      const origMonthFn = window.setSetlistLogMonthFilter;
      const wrappedMonthFn = function () {
        if (typeof setlistBottomFrameMode !== 'undefined' && setlistBottomFrameMode !== 'logs') {
          setlistBottomFrameMode = 'logs';
          syncSetlistBottomFrameModeUI();
        }
        const res = origMonthFn.apply(this, arguments);
        try { refreshSetlistTypeDropdownsAndCountsUI(); } catch (e) {}
        return res;
      };
      wrappedMonthFn.__slRevealLogsHooked = true;
      window.setSetlistLogMonthFilter = wrappedMonthFn;
    }

    try { refreshSetlistTypeDropdownsAndCountsUI(); } catch (e) {}
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachSetlistHooks);
  } else {
    attachSetlistHooks();
  }
})();

// =========================================================================
// イベント種別・配信種別クリアソフト配色 ＆ 曜日別廃止 ＆ 棒グラフピクセルスナップ (v166)
// - 配信種別タグの不快な蛍光色・補色衝突・色かぶり（企画＝モノパレ等）を解消
// - スタイル推移・スタイル比較から不要な「曜日別」を廃止
// =========================================================================
(function unifyDistinctEventAndStreamColorsAndCrispBars() {
  const DISTINCT_EVENT_TYPE_COLORS = {
    'ライブ': '#d65872',
    'Live': '#d65872',
    'ワンマン': '#b54968',
    'ワンマンライブ': '#b54968',
    'ツアー': '#cf6e98',
    '対バン': '#d4744e',
    'LIVE (Guest)': '#866bd1',
    'ゲスト': '#866bd1',
    'フェス': '#b565c4',
    'リリイベ': '#db9646',
    'リリースイベント': '#db9646',
    'ファンミ': '#3fa87a',
    'ファンミーティング': '#3fa87a',
    'オンラインライブ': '#3caac0',
    'Online Live': '#3caac0',
    'オンライン': '#3caac0',
    '特典会': '#5b82d4',
    'お話会': '#5177c9',
    'チェキ会': '#5177c9',
    'その他': '#758499'
  };

  const DISTINCT_STREAM_CAT_COLORS = {
    '雑談': '#46a382',
    '歌枠': '#df9a49',
    'カラオケ': '#d4864a',
    '弾き語り': '#c79a4a',
    'ゲーム': '#5584d4',
    'コラボ': '#47adc2',
    '企画': '#d65f82',
    '参加型企画': '#cf6e9a',
    '別枠': '#8e9bab',
    'モノパレ': '#886ed1',
    'カメラ': '#c97350',
    '実写': '#c97350',
    '凸待ち': '#b96ac4',
    '飲酒': '#9d73c7',
    'スペース': '#5c9ab5',
    'Space': '#5c9ab5',
    '告知': '#5d76bf',
    'YouTubeLive': '#c95b68',
    'YouTube Live': '#c95b68',
    '記念': '#d9874c',
    '同時視聴': '#6a84cf',
    '作業': '#66a18c',
    'メン限': '#a67c5b',
    'その他': '#7b889c'
  };

  if (typeof FIXED_EVENT_TYPE_COLORS === 'object' && FIXED_EVENT_TYPE_COLORS) {
    Object.assign(FIXED_EVENT_TYPE_COLORS, DISTINCT_EVENT_TYPE_COLORS);
  }
  if (typeof FIXED_STREAM_CAT_COLORS === 'object' && FIXED_STREAM_CAT_COLORS) {
    Object.assign(FIXED_STREAM_CAT_COLORS, DISTINCT_STREAM_CAT_COLORS);
  }

  const FALLBACK_DISTINCT_POOL = [
    '#4f9da6', '#d18b4b', '#7378cf', '#cc6892', '#6ba368',
    '#4e8ec4', '#b870b5', '#c4795b', '#7c8ba1', '#8e74c9'
  ];

  const CURATED_HEX_SET = new Set(
    [
      ...Object.values(DISTINCT_EVENT_TYPE_COLORS),
      ...Object.values(DISTINCT_STREAM_CAT_COLORS),
      ...FALLBACK_DISTINCT_POOL
    ].map(h => h.toLowerCase())
  );

  function hashFallbackColor(normStr) {
    let h = 0;
    for (let i = 0; i < normStr.length; i++) h = (h * 31 + normStr.charCodeAt(i)) >>> 0;
    return FALLBACK_DISTINCT_POOL[h % FALLBACK_DISTINCT_POOL.length];
  }

  function resolveDistinctEventTypeHex(type) {
    const k = String(type || '').trim();
    if (!k) return '#d65872';
    if (DISTINCT_EVENT_TYPE_COLORS[k]) return DISTINCT_EVENT_TYPE_COLORS[k];

    const norm = k.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    for (const [key, val] of Object.entries(DISTINCT_EVENT_TYPE_COLORS)) {
      if (key.normalize('NFKC').toLowerCase().replace(/\s+/g, '') === norm) return val;
    }

    if (/オンライン|online|配信ライブ|無観客/i.test(k)) return '#3caac0';
    if (/ファンミ|fan\s*meeting/i.test(k)) return '#3fa87a';
    if (/リリイベ|リリース/i.test(k)) return '#db9646';
    if (/特典会|お話会|お話し会|トーク会|チェキ|サイン|握手/i.test(k)) return '#5b82d4';
    if (/guest|ゲスト|客演/i.test(k)) return '#866bd1';
    if (/ワンマン|oneman/i.test(k)) return '#b54968';
    if (/ツアー|tour/i.test(k)) return '#cf6e98';
    if (/対バン|2man|3man|ツーマン|スリーマン/i.test(k)) return '#d4744e';
    if (/フェス|fes/i.test(k)) return '#b565c4';
    if (/ライブ|live/i.test(k)) return '#d65872';
    if (/その他|other/i.test(k)) return '#758499';
    return hashFallbackColor(norm);
  }

  function resolveDistinctStreamCatHex(tag) {
    const k = String(tag || '').trim();
    if (!k) return '#46a382';
    if (DISTINCT_STREAM_CAT_COLORS[k]) return DISTINCT_STREAM_CAT_COLORS[k];

    const norm = k.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    for (const [key, val] of Object.entries(DISTINCT_STREAM_CAT_COLORS)) {
      if (key.normalize('NFKC').toLowerCase().replace(/\s+/g, '') === norm) return val;
    }

    if (/雑談/.test(k)) return '#46a382';
    if (/歌枠|歌/.test(k)) return '#df9a49';
    if (/カラオケ/.test(k)) return '#d4864a';
    if (/弾き語り/.test(k)) return '#c79a4a';
    if (/ゲーム|game/i.test(k)) return '#5584d4';
    if (/コラボ|collab/i.test(k)) return '#47adc2';
    if (/参加型/.test(k)) return '#cf6e9a';
    if (/企画/.test(k)) return '#d65f82';
    if (/別枠|削除/.test(k)) return '#8e9bab';
    if (/モノパレ|monopale/i.test(k)) return '#886ed1';
    if (/カメラ|実写|手元/.test(k)) return '#c97350';
    if (/凸待ち|凸/.test(k)) return '#b96ac4';
    if (/飲酒|晩酌|酒/.test(k)) return '#9d73c7';
    if (/スペース|space/i.test(k)) return '#5c9ab5';
    if (/youtubelive|youtube\s*live/i.test(k)) return '#c95b68';
    if (/告知|重大発表/.test(k)) return '#5d76bf';
    if (/記念|誕生日|周年/.test(k)) return '#d9874c';
    if (/同時視聴/.test(k)) return '#6a84cf';
    if (/その他|other/i.test(k)) return '#7b889c';
    return hashFallbackColor(norm);
  }

  window.getEventTypeColor = resolveDistinctEventTypeHex;
  window.getStreamCatColor = resolveDistinctStreamCatHex;

  // スタイル推移・スタイル比較から不要な「曜日別」を除外
  function removeDayOfWeekStyleSubmode() {
    if (typeof ARCHIVE_STYLE_SUBMODES === 'object' && ARCHIVE_STYLE_SUBMODES) {
      Object.keys(ARCHIVE_STYLE_SUBMODES).forEach(metricKey => {
        const arr = ARCHIVE_STYLE_SUBMODES[metricKey];
        if (Array.isArray(arr)) {
          for (let i = arr.length - 1; i >= 0; i--) {
            const item = arr[i];
            if (item && (item.mode === 'dow' || item.mode === 'weekday' || /曜日/.test(String(item.label || '')))) {
              arr.splice(i, 1);
            }
          }
        }
      });
    }
    if (typeof styleShiftMode !== 'undefined' && (styleShiftMode === 'dow' || styleShiftMode === 'weekday')) {
      styleShiftMode = 'time';
    }
    ['styleSubModeBtnsPair', 'styleSubModeBtnsTrend'].forEach(id => {
      const wrap = document.getElementById(id);
      if (!wrap) return;
      wrap.querySelectorAll('button').forEach(btn => {
        if (/曜日/.test(btn.textContent || '')) btn.remove();
      });
    });
  }

  removeDayOfWeekStyleSubmode();

  function parseCssColorToRgba(colStr) {
    const s = String(colStr || '').trim();
    const hexM = s.match(/^#?([0-9a-fA-F]{6})$/);
    if (hexM) {
      return [
        parseInt(hexM[1].slice(0, 2), 16),
        parseInt(hexM[1].slice(2, 4), 16),
        parseInt(hexM[1].slice(4, 6), 16),
        1
      ];
    }
    const rgbM = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)/i);
    if (rgbM) {
      return [
        Number(rgbM[1]),
        Number(rgbM[2]),
        Number(rgbM[3]),
        rgbM[4] !== undefined ? Number(rgbM[4]) : 1
      ];
    }
    return null;
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    if (s === 0) {
      const v = Math.round(l * 255);
      return [v, v, v];
    }
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [
      Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
      Math.round(hue2rgb(p, q, h) * 255),
      Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
    ];
  }

  function rgbToHexStr(r, g, b) {
    return `#${[r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
  }

  function temperGlareWithoutMudRgb(r, g, b, isDark) {
    let [h, s, l] = rgbToHsl(r, g, b);
    if (s <= 0.12) return [r, g, b];
    if (isDark) {
      if (s > 0.60) s = 0.60 + (s - 0.60) * 0.22;
      if (l < 0.50) l = 0.50 + (l - 0.50) * 0.45;
      else if (l > 0.65) l = 0.65 + (l - 0.65) * 0.45;
    } else {
      if (s > 0.62) s = 0.62 + (s - 0.62) * 0.22;
      if (l > 0.64) l = 0.64 + (l - 0.64) * 0.45;
    }
    return hslToRgb(h, Math.min(0.66, Math.max(0, s)), Math.min(0.68, Math.max(0.40, l)));
  }

  // ライトモード色補正で蛍光色（高明度×高彩度）に化けるのを防止し、調整済み固有色はそのまま維持
  if (typeof window.softenColorForLightMode === 'function' && !window.softenColorForLightMode.__v166CleanHooked) {
    const origSoften = window.softenColorForLightMode;
    const wrappedSoften = function (col) {
      const s = String(col || '').trim().toLowerCase();
      if (CURATED_HEX_SET.has(s)) return col;
      const out = origSoften.apply(this, arguments);
      const parsed = parseCssColorToRgba(out);
      if (!parsed) return out;
      const [tr, tg, tb] = temperGlareWithoutMudRgb(parsed[0], parsed[1], parsed[2], false);
      if (parsed[3] < 0.99) return `rgba(${tr}, ${tg}, ${tb}, ${parsed[3]})`;
      return /^#/.test(String(out || '').trim()) ? rgbToHexStr(tr, tg, tb) : `rgb(${tr}, ${tg}, ${tb})`;
    };
    wrappedSoften.__v166CleanHooked = true;
    window.softenColorForLightMode = wrappedSoften;
  }

  function formatCleanBarColor(rawColor, sampleExisting, forceSolidForBar, skipPreSoften) {
    const dark = typeof isDarkMode === 'function' && isDarkMode();
    const baseStr = (!dark && !skipPreSoften && typeof getThemeDisplayColor === 'function' && /^#/.test(String(rawColor || '')))
      ? getThemeDisplayColor(rawColor)
      : rawColor;
    const parsed = parseCssColorToRgba(baseStr) || parseCssColorToRgba(rawColor);
    if (!parsed) return baseStr;

    const [tr, tg, tb] = temperGlareWithoutMudRgb(parsed[0], parsed[1], parsed[2], dark);
    if (forceSolidForBar) {
      return `rgb(${tr}, ${tg}, ${tb})`;
    }
    const sampleParsed = typeof sampleExisting === 'string' ? parseCssColorToRgba(sampleExisting) : null;
    const alpha = (sampleParsed && sampleParsed[3] < 0.99) ? sampleParsed[3] : parsed[3];
    return alpha < 0.99 ? `rgba(${tr}, ${tg}, ${tb}, ${alpha})` : `rgb(${tr}, ${tg}, ${tb})`;
  }

  function stackedTopCapOnlyRadius(ctx) {
    const ch = ctx && ctx.chart;
    if (!ch || !ch.data || !Array.isArray(ch.data.datasets)) return 0;
    const dIdx = ctx.dataIndex;
    let topDsIdx = -1;
    for (let i = ch.data.datasets.length - 1; i >= 0; i--) {
      if (!ch.isDatasetVisible(i)) continue;
      const dsData = ch.data.datasets[i] && ch.data.datasets[i].data;
      const v = Number(Array.isArray(dsData) ? dsData[dIdx] : 0) || 0;
      if (v > 0) {
        topDsIdx = i;
        break;
      }
    }
    if (ctx.datasetIndex !== topDsIdx) return 0;
    const horiz = !!(ch.options && ch.options.indexAxis === 'y');
    return horiz
      ? { topLeft: 0, bottomLeft: 0, topRight: 2, bottomRight: 2 }
      : { topLeft: 2, topRight: 2, bottomLeft: 0, bottomRight: 0 };
  }

  const CRISP_BAR_PIXEL_SNAP_PLUGIN = {
    id: 'yukimiCrispBarPixelSnap',
    beforeDatasetsDraw(chart) {
      if (!chart || !chart.data || !Array.isArray(chart.data.datasets)) return;
      const dpr = chart.currentDevicePixelRatio || (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      const isHoriz = !!(chart.options && chart.options.indexAxis === 'y');

      const barMetas = [];
      chart.data.datasets.forEach((ds, dsIdx) => {
        const meta = chart.getDatasetMeta(dsIdx);
        if (!meta || meta.hidden || !chart.isDatasetVisible(dsIdx)) return;
        const mType = meta.type || ds.type || chart.config.type;
        if (mType === 'bar' && Array.isArray(meta.data) && meta.data.length) {
          barMetas.push(meta);
        }
      });
      if (!barMetas.length) return;

      if (!isHoriz) {
        const colBuckets = new Map();
        barMetas.forEach(meta => {
          meta.data.forEach((barEl, dIdx) => {
            if (!barEl || !Number.isFinite(barEl.x) || !Number.isFinite(barEl.width) || barEl.width <= 0) return;
            const colKey = `${dIdx}__${Math.round(barEl.x * 2)}`;
            if (!colBuckets.has(colKey)) colBuckets.set(colKey, []);
            colBuckets.get(colKey).push(barEl);
          });
        });

        colBuckets.forEach(bars => {
          const ref = bars[0];
          const leftPx = Math.round((ref.x - ref.width / 2) * dpr);
          const widthPx = Math.max(1, Math.round(ref.width * dpr));
          const rightPx = leftPx + widthPx;
          const snappedX = (leftPx + rightPx) / (2 * dpr);
          const snappedW = widthPx / dpr;

          const nonZero = [];
          bars.forEach(b => {
            b.x = snappedX;
            b.width = snappedW;
            if (Number.isFinite(b.y) && Number.isFinite(b.base) && Math.abs(b.base - b.y) >= 0.25) {
              nonZero.push(b);
            }
          });

          nonZero.sort((a, b) => Math.max(b.y, b.base) - Math.max(a.y, a.base));
          let prevTopPx = null;
          nonZero.forEach(b => {
            const rawBottom = Math.max(b.y, b.base);
            const rawTop = Math.min(b.y, b.base);
            let botPx = Math.round(rawBottom * dpr);
            if (prevTopPx !== null && Math.abs(botPx - prevTopPx) <= 2) {
              botPx = prevTopPx;
            }
            const topPx = Math.min(botPx - 1, Math.round(rawTop * dpr));
            if (b.base >= b.y) {
              b.base = botPx / dpr;
              b.y = topPx / dpr;
            } else {
              b.y = botPx / dpr;
              b.base = topPx / dpr;
            }
            prevTopPx = topPx;
          });
        });
      } else {
        const rowBuckets = new Map();
        barMetas.forEach(meta => {
          meta.data.forEach((barEl, dIdx) => {
            if (!barEl || !Number.isFinite(barEl.y) || !Number.isFinite(barEl.height) || barEl.height <= 0) return;
            const rowKey = `${dIdx}__${Math.round(barEl.y * 2)}`;
            if (!rowBuckets.has(rowKey)) rowBuckets.set(rowKey, []);
            rowBuckets.get(rowKey).push(barEl);
          });
        });

        rowBuckets.forEach(bars => {
          const ref = bars[0];
          const topPx = Math.round((ref.y - ref.height / 2) * dpr);
          const heightPx = Math.max(1, Math.round(ref.height * dpr));
          const botPx = topPx + heightPx;
          const snappedY = (topPx + botPx) / (2 * dpr);
          const snappedH = heightPx / dpr;

          const nonZero = [];
          bars.forEach(b => {
            b.y = snappedY;
            b.height = snappedH;
            if (Number.isFinite(b.x) && Number.isFinite(b.base) && Math.abs(b.x - b.base) >= 0.25) {
              nonZero.push(b);
            }
          });

          nonZero.sort((a, b) => Math.min(a.x, a.base) - Math.min(b.x, b.base));
          let prevRightPx = null;
          nonZero.forEach(b => {
            const rawLeft = Math.min(b.x, b.base);
            const rawRight = Math.max(b.x, b.base);
            let lPx = Math.round(rawLeft * dpr);
            if (prevRightPx !== null && Math.abs(lPx - prevRightPx) <= 2) {
              lPx = prevRightPx;
            }
            const rPx = Math.max(lPx + 1, Math.round(rawRight * dpr));
            if (b.x >= b.base) {
              b.base = lPx / dpr;
              b.x = rPx / dpr;
            } else {
              b.x = lPx / dpr;
              b.base = rPx / dpr;
            }
            prevRightPx = rPx;
          });
        });
      }
    }
  };

  if (typeof window.createChart === 'function' && !window.createChart.__evColorDistinctHooked) {
    const origCreateChart = window.createChart;
    const wrappedCreateChart = function (key, canvasId, config) {
      try {
        removeDayOfWeekStyleSubmode();

        if (config && config.data && Array.isArray(config.data.datasets)) {
          const datasets = config.data.datasets;
          const labels = Array.isArray(config.data.labels) ? config.data.labels : [];
          const isBarChart = config.type === 'bar' || datasets.some(ds => ds && ds.type === 'bar');
          const scales = (config.options && config.options.scales) || {};
          const isStackedBar = isBarChart && !!(
            (scales.x && scales.x.stacked) ||
            (scales.y && scales.y.stacked)
          );

          if (isBarChart) {
            config.plugins = Array.isArray(config.plugins) ? config.plugins.slice() : [];
            if (!config.plugins.some(p => p && p.id === CRISP_BAR_PIXEL_SNAP_PLUGIN.id)) {
              config.plugins.push(CRISP_BAR_PIXEL_SNAP_PLUGIN);
            }
          }

          if (isStackedBar) {
            datasets.forEach(ds => {
              if (!ds || (ds.type && ds.type !== 'bar')) return;
              ds.borderWidth = 0;
              ds.inflateAmount = 0;
              ds.borderSkipped = false;
              ds.borderRadius = stackedTopCapOnlyRadius;
            });
          }

          const isEventStyleChart =
            (canvasId === 'chartStyleYearlyTrend' || canvasId === 'chartStyleComparePair') &&
            typeof archiveSelectedMetric !== 'undefined' &&
            archiveSelectedMetric === 'events';

          const isStreamTagBarChart =
            (
              (canvasId === 'chartStyleYearlyTrend' || canvasId === 'chartStyleComparePair') &&
              typeof archiveSelectedMetric !== 'undefined' &&
              archiveSelectedMetric === 'hours' &&
              datasets.some(ds => /^(雑談|歌枠|ゲーム|企画|コラボ|カメラ|凸待ち|モノパレ)$/.test(String((ds && ds.label) || '').trim()))
            ) ||
            (
              (canvasId === 'chartStreamMonthly' || canvasId === 'chartStreamHoursMonthly') &&
              datasets.some(ds => /^(雑談|歌枠|ゲーム|企画|コラボ)$/.test(String((ds && ds.label) || '').trim()))
            );

          if (canvasId === 'chartStreamCat' && labels.length > 0 && datasets.length === 1) {
            const ds = datasets[0];
            ds.backgroundColor = labels.map(lbl => formatCleanBarColor(resolveDistinctStreamCatHex(lbl), null, true, true));
          } else if (isStreamTagBarChart) {
            datasets.forEach(ds => {
              const lbl = String((ds && ds.label) || '').trim();
              if (!lbl || /^\d{4}年/.test(lbl)) return;
              const hex = resolveDistinctStreamCatHex(lbl);
              if (!Array.isArray(ds.backgroundColor)) {
                ds.backgroundColor = formatCleanBarColor(hex, ds.backgroundColor, true, true);
              }
              ds.borderColor = ds.backgroundColor;
            });
          } else if (canvasId === 'chartEventType' && labels.length > 0 && datasets.length === 1) {
            const ds = datasets[0];
            ds.backgroundColor = labels.map(lbl => formatCleanBarColor(resolveDistinctEventTypeHex(lbl), null, true, true));
            ds.borderWidth = 0;
            ds.inflateAmount = 0;
          } else if (canvasId === 'chartEventMonthly' || isEventStyleChart) {
            const isMultiTypeSeries = datasets.some(ds =>
              ds && ds.label && !/^\d{4}年/.test(String(ds.label).trim()) && !/^(イベント|イベント数|回数|件数|合計)$/.test(String(ds.label).trim())
            );
            if (isMultiTypeSeries) {
              datasets.forEach(ds => {
                const lbl = String((ds && ds.label) || '').trim();
                if (!lbl || /^\d{4}年/.test(lbl)) return;
                const isKnownChannel = lbl === 'リアル' || lbl === 'オンライン';
                const hex = isKnownChannel
                  ? (lbl === 'リアル' ? '#d45d72' : '#5389cf')
                  : resolveDistinctEventTypeHex(lbl);
                if (!Array.isArray(ds.backgroundColor)) {
                  ds.backgroundColor = formatCleanBarColor(hex, ds.backgroundColor, true, true);
                }
                ds.borderColor = ds.backgroundColor;
              });
            }
          } else if (isBarChart) {
            datasets.forEach(ds => {
              if (!ds || (ds.type && ds.type !== 'bar')) return;
              if (typeof ds.backgroundColor === 'string') {
                ds.backgroundColor = formatCleanBarColor(ds.backgroundColor, ds.backgroundColor, isStackedBar, false);
                if (isStackedBar) ds.borderColor = ds.backgroundColor;
              } else if (Array.isArray(ds.backgroundColor)) {
                ds.backgroundColor = ds.backgroundColor.map(c =>
                  typeof c === 'string' ? formatCleanBarColor(c, c, isStackedBar, false) : c
                );
              }
            });
          }
        }
      } catch (e) {}
      return origCreateChart.apply(this, arguments);
    };
    wrappedCreateChart.__evColorDistinctHooked = true;
    window.createChart = wrappedCreateChart;
  }

  ['renderArchiveSection', 'selectArchiveCategory', 'setStyleShiftMode'].forEach(fnName => {
    if (typeof window[fnName] === 'function' && !window[fnName].__noDowHooked) {
      const orig = window[fnName];
      const wrapped = function () {
        removeDayOfWeekStyleSubmode();
        const res = orig.apply(this, arguments);
        removeDayOfWeekStyleSubmode();
        return res;
      };
      wrapped.__noDowHooked = true;
      window[fnName] = wrapped;
    }
  });

  if (typeof chartInstances !== 'undefined' && chartInstances) {
    if ((chartInstances.eventType || chartInstances.eventMonthly) && typeof window.renderEventSection === 'function') {
      try { window.renderEventSection(); } catch (e) {}
    }
    if ((chartInstances.styleYearlyTrend || chartInstances.styleComparePair) && typeof window.renderArchiveSection === 'function') {
      try { window.renderArchiveSection(); } catch (e) {}
    }
  }
})();

// =========================================================================
// イベントタブ コンパクト2行バー・ギャラリー表示・全期間切替・種別複数選択 (v164)
// - リアル・オンラインの表示分けを廃止し、上部操作バーを2行に収容
// =========================================================================
(function bindEventTabCompactGalleryModule() {
  const EVENT_TYPE_OPTIONS_ORDER = [
    'ライブ', 'ワンマン', 'ツアー', '対バン', 'LIVE (Guest)', 'フェス',
    'リリイベ', 'ファンミ', '特典会', 'オンラインライブ', 'オンライン', 'その他'
  ];
  const DOW_SHORT_JA = ['日', '月', '火', '水', '木', '金', '土'];

  const evState = {
    scope: 'year',       // 'year' (対象年連動) | 'all' (全期間)
    view: 'gallery',     // 'list' | 'gallery'
    cols: 5,             // 4 (大) | 5 (中) | 6 (小)
    thumbOnly: false,    // 画像ありのみ
    month: 'all',        // 'all' | '1'..'12'
    types: new Set()     // 種別チェックボックス複数選択（空＝全表示）
  };
  window._evTabState = evState;

  let _lastLegacyEventTypeVal = 'all';
  let _evRenderedInSectionCycle = false;

  function getNormalizedEventType(e) {
    return cleanSingleLineField((e && e.type) || '') || 'その他';
  }

  function syncLegacyEventLogTypeFilterFromSet() {
    const nextLegacy = evState.types.size === 1 ? Array.from(evState.types)[0] : 'all';
    if (typeof eventLogTypeFilter !== 'undefined') {
      eventLogTypeFilter = nextLegacy;
    }
    _lastLegacyEventTypeVal = nextLegacy;
  }

  function importLegacyEventLogTypeFilterIfChanged() {
    if (typeof eventLogTypeFilter === 'undefined') return;
    if (eventLogTypeFilter !== _lastLegacyEventTypeVal) {
      _lastLegacyEventTypeVal = eventLogTypeFilter;
      evState.types.clear();
      if (eventLogTypeFilter && eventLogTypeFilter !== 'all') {
        String(eventLogTypeFilter).split(',').map(s => s.trim()).filter(Boolean).forEach(t => evState.types.add(t));
      }
    }
  }

  function getPeriodScopedEventsList() {
    const all = (typeof appData !== 'undefined' && appData && Array.isArray(appData.events))
      ? appData.events.filter(Boolean)
      : [];
    if (evState.scope === 'year' && typeof isAllYearsSelected === 'function' && !isAllYearsSelected()) {
      const ySet = new Set(getSelectedYearsList().map(Number));
      return all.filter(e => ySet.has(Number(e.year)));
    }
    return all;
  }

  function syncEventTopControlsUI() {
    const scopeYearBtn = document.getElementById('evScopeBtn-year');
    const scopeAllBtn = document.getElementById('evScopeBtn-all');
    if (scopeYearBtn) {
      const yLbl = (typeof isAllYearsSelected === 'function' && isAllYearsSelected())
        ? '対象年連動'
        : `${typeof formatSelectedYearsLabel === 'function' ? formatSelectedYearsLabel() : selectedYear}のみ`;
      scopeYearBtn.textContent = yLbl;
      scopeYearBtn.className = evState.scope === 'year' ? 'seg-sm-on' : 'seg-sm-off';
    }
    if (scopeAllBtn) {
      scopeAllBtn.className = evState.scope === 'all' ? 'seg-sm-on' : 'seg-sm-off';
    }

    const isGal = evState.view === 'gallery';
    const btnList = document.getElementById('evViewBtn-list');
    const btnGal = document.getElementById('evViewBtn-gallery');
    if (btnList) btnList.className = !isGal ? 'seg-btn-on' : 'seg-btn-off';
    if (btnGal) btnGal.className = isGal ? 'seg-btn-on' : 'seg-btn-off';

    const galCtrls = document.getElementById('evGalleryControls');
    if (galCtrls) galCtrls.classList.toggle('hidden', !isGal);

    [4, 5, 6].forEach(n => {
      const b = document.getElementById(`evGalColBtn-${n}`);
      if (b) b.className = evState.cols === n ? 'seg-sm-on' : 'seg-sm-off';
    });

    const thumbBtn = document.getElementById('evGalThumbOnlyBtn');
    if (thumbBtn) {
      thumbBtn.className = evState.thumbOnly
        ? 'px-2.5 py-1 rounded-[3px] border border-purple-600 bg-purple-600 text-[10.5px] font-bold text-white hover:bg-purple-700 cursor-pointer whitespace-nowrap'
        : 'px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white text-[10.5px] font-bold text-purple-700 hover:bg-purple-50 cursor-pointer whitespace-nowrap';
    }

    const listWrap = document.getElementById('eventListViewWrap');
    const galWrap = document.getElementById('eventGalleryViewWrap');
    if (listWrap) listWrap.classList.toggle('hidden', isGal);
    if (galWrap) galWrap.classList.toggle('hidden', !isGal);
  }

  function renderEventTypeDropdownUI(periodList) {
    const counts = {};
    periodList.forEach(e => {
      if (e.isExcluded) return;
      const tp = getNormalizedEventType(e);
      counts[tp] = (counts[tp] || 0) + 1;
    });

    const orderedTypes = [];
    const seen = new Set();
    const pushTp = (tp) => {
      const s = String(tp || '').trim();
      if (!s || seen.has(s)) return;
      seen.add(s);
      orderedTypes.push(s);
    };

    EVENT_TYPE_OPTIONS_ORDER.forEach(tp => {
      if ((counts[tp] || 0) > 0 || evState.types.has(tp)) pushTp(tp);
    });
    Object.keys(counts)
      .filter(tp => !seen.has(tp))
      .sort((a, b) => (counts[b] - counts[a]) || a.localeCompare(b, 'ja'))
      .forEach(pushTp);
    evState.types.forEach(pushTp);

    const listEl = document.getElementById('evTypeFilterList');
    if (listEl) {
      if (!orderedTypes.length) {
        listEl.innerHTML = '<div class="py-2 px-2 text-center text-[10.5px] text-slate-400">該当する種別がありません</div>';
      } else {
        listEl.innerHTML = orderedTypes.map(tp => {
          const checked = evState.types.has(tp);
          const rawCol = typeof getEventTypeColor === 'function' ? getEventTypeColor(tp) : '#e11d48';
          const dotCol = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(rawCol) : rawCol;
          const cnt = counts[tp] || 0;
          return `<label class="flex items-center justify-between gap-2 px-2 py-1 rounded-md hover:bg-purple-50 cursor-pointer select-none">
            <span class="inline-flex items-center gap-1.5 min-w-0">
              <input type="checkbox" data-ev-type="${escapeHtml(tp)}" ${checked ? 'checked' : ''} onchange="toggleEventTypeOption('${escapeJsAttr(tp)}')" class="rounded border-purple-300 text-purple-600 focus:ring-purple-400 w-3.5 h-3.5 cursor-pointer shrink-0" />
              <span class="w-2 h-2 rounded-[1.5px] shrink-0" style="background-color:${dotCol};"></span>
              <span class="font-bold text-slate-700 truncate">${escapeHtml(tp)}</span>
            </span>
            <span class="font-mono text-[10px] text-slate-400 shrink-0">${cnt}</span>
          </label>`;
        }).join('');
      }
    }

    const btn = document.getElementById('evTypeFilterBtn');
    const btnTxt = document.getElementById('evTypeFilterBtnText');
    const selCnt = evState.types.size;
    if (btnTxt) {
      btnTxt.textContent = selCnt === 0
        ? 'すべての種別'
        : (selCnt === 1 ? `種別: ${Array.from(evState.types)[0]}` : `種別 (${selCnt}件)`);
    }
    if (btn) {
      btn.className = selCnt > 0
        ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-600 text-[11px] font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer whitespace-nowrap'
        : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border border-purple-200 text-[11px] font-bold text-slate-700 bg-white hover:bg-purple-50 cursor-pointer whitespace-nowrap';
    }
  }

  function renderUnifiedEventListAndGallery() {
    _evRenderedInSectionCycle = true;
    importLegacyEventLogTypeFilterIfChanged();
    syncEventTopControlsUI();

    const periodList = getPeriodScopedEventsList();

    // 1) 種別チェックボックスUI更新 ＆ 種別絞り込み
    renderEventTypeDropdownUI(periodList);
    const typeScoped = evState.types.size > 0
      ? periodList.filter(e => evState.types.has(getNormalizedEventType(e)))
      : periodList;

    // 2) ギャラリー時の「画像ありのみ」絞り込み（月ピル件数とも一致させる）
    const thumbScoped = (evState.view === 'gallery' && evState.thumbOnly)
      ? typeScoped.filter(e => String(e.thumb || '').trim() !== '')
      : typeScoped;

    // 3) 月別ピル描画（compact=true で省スペース化） ＆ 月絞り込み
    const monthCounts = {};
    let activeTotalBeforeMonth = 0;
    thumbScoped.forEach(e => {
      if (e.isExcluded) return;
      activeTotalBeforeMonth += 1;
      const m = Number(e.month) || 0;
      if (m >= 1 && m <= 12) monthCounts[m] = (monthCounts[m] || 0) + 1;
    });
    const monthWrap = document.getElementById('evMonthPillsWrap');
    if (monthWrap && typeof buildFlatMonthPillsHtml === 'function') {
      monthWrap.innerHTML = buildFlatMonthPillsHtml(monthCounts, activeTotalBeforeMonth, evState.month, 'setEventLogMonthFilter', true);
    }

    const monthScoped = evState.month === 'all'
      ? thumbScoped
      : thumbScoped.filter(e => String(e.month) === String(evState.month));

    // 4) キーワード検索（タイトル・種別・共演者・メモ・紐づくセトリ曲名）
    const q = (document.getElementById('eventSearchInput')?.value || '').trim().normalize('NFKC').toLowerCase();
    const searched = q
      ? monthScoped.filter(e => {
          const linked = typeof getEventLinkedSetlistByDate === 'function' ? getEventLinkedSetlistByDate(e.dateStr, e) : [];
          const slText = linked.map(r => r && r.title ? r.title : '').join(' ');
          const hay = `${e.title || ''} ${e.type || ''} ${e.collab || ''} ${e.note || ''} ${e.dateStr || ''} ${slText}`
            .normalize('NFKC')
            .toLowerCase();
          return hay.includes(q);
        })
      : monthScoped;

    // 5) ソート（日付降順 / 昇順）
    const order = (typeof sortOrders !== 'undefined' && sortOrders && sortOrders.event) ? sortOrders.event : 'desc';
    const sortBtn = document.getElementById('sortBtn-event');
    if (sortBtn) sortBtn.textContent = order === 'asc' ? '日付：昇順 ↑' : '日付：降順 ↓';

    const sorted = searched.slice().sort((a, b) => {
      const skA = String(a.sortKey || '');
      const skB = String(b.sortKey || '');
      return order === 'asc' ? skA.localeCompare(skB) : skB.localeCompare(skA);
    });

    const activeSortedCnt = sorted.filter(e => !e.isExcluded).length;
    const cntBadge = document.getElementById('evFilteredCountBadge');
    if (cntBadge) cntBadge.textContent = `${activeSortedCnt}回`;

    const galWrap = document.getElementById('eventGalleryViewWrap');
    const tbody = document.getElementById('eventTableBody');
    const thumbTh = document.getElementById('evTableThumbTh');

    // 6A) ギャラリー描画（リアル・オンライン表示分けなし）
    if (evState.view === 'gallery') {
      if (!galWrap) return;
      if (!sorted.length) {
        galWrap.innerHTML = `<div class="py-12 text-center text-xs text-slate-400">${evState.thumbOnly ? '条件に一致する画像付きイベントがありません（「画像ありのみ」を解除すると全件表示されます）' : '条件に一致するイベントがありません'}</div>`;
        return;
      }

      const gridCls = evState.cols === 4
        ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5'
        : (evState.cols === 6
            ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5'
            : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3');

      galWrap.innerHTML = `<div class="grid ${gridCls}">
        ${sorted.map(e => {
          const uid = escapeJsAttr(e._uid);
          const isExcl = !!e.isExcluded;
          const cleanTitle = cleanSingleLineField(e.title || '(無題)');
          const safeTitleJs = escapeJsAttr(cleanTitle);
          const safeDateJs = escapeJsAttr(e.dateStr || '');
          const tp = getNormalizedEventType(e);
          const tpCol = typeof getEventTypeColor === 'function' ? getEventTypeColor(tp) : '#e11d48';
          const dow = new Date(e.year, (e.month || 1) - 1, e.day || 1).getDay();
          const dowStr = DOW_SHORT_JA[dow] || '';
          const thumbSrc = String(e.thumb || '').trim();
          const posStyle = e.thumbPos && typeof normalizeThumbPos === 'function'
            ? `object-position:${normalizeThumbPos(e.thumbPos)};`
            : '';
          const linked = typeof getEventLinkedSetlistByDate === 'function' ? getEventLinkedSetlistByDate(e.dateStr, e) : [];
          const partners = typeof getEventCollabPartners === 'function'
            ? getEventCollabPartners(e)
            : splitPersonNames(e.collab || '').filter(n => n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n.trim()));
          const subText = [
            partners.length ? `共演: ${partners.join(', ')}` : '',
            e.note ? cleanSingleLineField(e.note) : ''
          ].filter(Boolean).join(' · ') || tp;

          return `<div onclick="openSingleEventModal('${uid}')" class="group mv-gallery-card cursor-pointer transition ${isExcl ? 'opacity-55' : ''}">
            <div class="relative aspect-video bg-slate-100 overflow-hidden">
              ${thumbSrc
                ? `<img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(cleanTitle)}" loading="lazy" style="${posStyle}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
                   <div class="hidden w-full h-full flex items-center justify-center mv-thumb-fallback text-[11px] font-bold select-none">★ ${escapeHtml(tp)}</div>`
                : `<div class="w-full h-full flex items-center justify-center mv-thumb-fallback text-[11px] font-bold select-none">★ ${escapeHtml(tp)}</div>`}
              <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9.5px] font-bold text-white shadow-xs" style="background-color:${tpCol};">${escapeHtml(tp)}</span>
              <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-slate-900/75 text-white font-mono text-[9.5px] font-bold">${escapeHtml(e.dateStr || '')}${dowStr ? ` (${dowStr})` : ''}</span>
              ${linked.length > 0
                ? `<button type="button" onclick="event.stopPropagation(); openEventSetlistModal('${safeDateJs}', '${safeTitleJs}')" class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-[2px] bg-pink-600/90 hover:bg-pink-500 text-white text-[9.5px] font-bold shadow-xs cursor-pointer transition" title="当日のセットリストを開く">Setlist (${linked.length}) ›</button>`
                : ''}
            </div>
            <div>
              <div class="log-title-clamp font-bold text-xs text-slate-800 group-hover:text-purple-700" title="${escapeHtml(cleanTitle)}">${isExcl ? renderExcludedTitleHtml(cleanTitle, true, '回数除外') : escapeHtml(cleanTitle)}</div>
              <div class="mt-0.5 text-[10px] text-slate-400 truncate">${escapeHtml(subText)}</div>
            </div>
          </div>`;
        }).join('')}
      </div>`;
      return;
    }

    // 6B) リスト描画（形式列なし）
    if (!tbody) return;
    const hasAnyThumb = sorted.some(e => String(e.thumb || '').trim() !== '');
    if (thumbTh) thumbTh.classList.toggle('hidden', !hasAnyThumb);

    if (!sorted.length) {
      const colSpan = hasAnyThumb ? 5 : 4;
      tbody.innerHTML = `<tr><td colspan="${colSpan}" class="py-10 text-center text-xs text-slate-400">条件に一致するイベントがありません</td></tr>`;
      return;
    }

    tbody.innerHTML = sorted.map(e => {
      const uid = escapeJsAttr(e._uid);
      const isExcl = !!e.isExcluded;
      const cleanTitle = cleanSingleLineField(e.title || '(無題)');
      const safeTitleJs = escapeJsAttr(cleanTitle);
      const safeDateJs = escapeJsAttr(e.dateStr || '');
      const tp = getNormalizedEventType(e);
      const tpCol = typeof getEventTypeColor === 'function' ? getEventTypeColor(tp) : '#e11d48';
      const dow = new Date(e.year, (e.month || 1) - 1, e.day || 1).getDay();
      const dowStr = DOW_SHORT_JA[dow] || '';
      const dateKey = `${e.year}-${String(e.month).padStart(2, '0')}-${String(e.day).padStart(2, '0')}`;
      const holName = (typeof autoCalHolidays !== 'undefined' && autoCalHolidays && autoCalHolidays[dateKey]) ? autoCalHolidays[dateKey] : '';
      const linked = typeof getEventLinkedSetlistByDate === 'function' ? getEventLinkedSetlistByDate(e.dateStr, e) : [];
      const partners = typeof getEventCollabPartners === 'function'
        ? getEventCollabPartners(e)
        : splitPersonNames(e.collab || '').filter(n => n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n.trim()));
      const evUrl = String(e.url || '').trim();
      const titleInner = renderExcludedTitleHtml(cleanTitle, isExcl, '回数除外');
      const slBtnHtml = linked.length > 0
        ? `<button type="button" onclick="event.stopPropagation(); openEventSetlistModal('${safeDateJs}', '${safeTitleJs}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold ev-setlist-btn transition cursor-pointer whitespace-nowrap">Setlist (${linked.length}) ›</button>`
        : '<span class="text-slate-300">-</span>';

      return `<tr onclick="openSingleEventModal('${uid}')" class="hover:bg-purple-50/40 cursor-pointer transition ${isExcl ? 'bg-slate-50/80 text-slate-400' : ''}">
        ${hasAnyThumb ? `<td class="py-1.5 px-2.5 w-24 whitespace-nowrap">${typeof renderStreamThumbHtml === 'function' ? renderStreamThumbHtml(e.thumb, cleanTitle, e.thumbPos, e._uid) : ''}</td>` : ''}
        <td class="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">
          <div>${escapeHtml(e.dateStr || '')}${dowStr ? ` (${dowStr})` : ''}</div>
          ${holName ? `<div class="text-[9.5px] font-sans font-bold text-rose-500 leading-tight mt-0.5">${escapeHtml(holName)}</div>` : ''}
        </td>
        <td class="py-2 px-3 log-title-cell">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${evUrl
              ? `<a href="${escapeHtml(evUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="hover:underline inline-block"><span class="log-title-clamp">${titleInner} <span class="text-[10px] text-purple-500">↗</span></span></a>`
              : `<span class="log-title-clamp">${titleInner}</span>`}
            ${partners.length ? renderCollabPartnerBadge(partners.join(', ')) : ''}
          </div>
          ${e.note ? `<div class="text-[10px] text-slate-400 mt-0.5 truncate max-w-xl">${escapeHtml(cleanSingleLineField(e.note))}</div>` : ''}
        </td>
        <td class="py-2 px-3 whitespace-nowrap">${renderColoredBadge(tp, tpCol)}</td>
        <td class="py-2 px-3 whitespace-nowrap">${slBtnHtml}</td>
      </tr>`;
    }).join('');
  }

  window.setEventPeriodScope = function (scope) {
    evState.scope = scope === 'all' ? 'all' : 'year';
    evState.month = 'all';
    renderUnifiedEventListAndGallery();
  };

  window.setEventViewMode = function (mode) {
    evState.view = mode === 'list' ? 'list' : 'gallery';
    renderUnifiedEventListAndGallery();
  };

  window.setEventGalleryCols = function (cols) {
    evState.cols = [4, 5, 6].includes(Number(cols)) ? Number(cols) : 5;
    renderUnifiedEventListAndGallery();
  };

  window.toggleEventGalleryThumbOnly = function () {
    evState.thumbOnly = !evState.thumbOnly;
    renderUnifiedEventListAndGallery();
  };

  window.setEventLogMonthFilter = function (m) {
    evState.month = m || 'all';
    renderUnifiedEventListAndGallery();
  };

  window.setEventChannelFilter = function () {
    renderUnifiedEventListAndGallery();
  };

  window.setEventTypeFilter = function (typeVal) {
    evState.types.clear();
    if (typeVal && typeVal !== 'all') {
      String(typeVal).split(',').map(s => s.trim()).filter(Boolean).forEach(t => evState.types.add(t));
    }
    syncLegacyEventLogTypeFilterFromSet();
    renderUnifiedEventListAndGallery();
  };

  window.toggleEventTypeFilterMenu = function (ev) {
    if (ev) ev.stopPropagation();
    document.getElementById('evTypeFilterMenu')?.classList.toggle('hidden');
  };

  window.toggleEventTypeOption = function (tp) {
    if (!tp) return;
    if (evState.types.has(tp)) evState.types.delete(tp);
    else evState.types.add(tp);
    syncLegacyEventLogTypeFilterFromSet();
    renderUnifiedEventListAndGallery();
  };

  window.selectAllEventTypes = function () {
    const checkboxes = document.querySelectorAll('#evTypeFilterList input[type="checkbox"][data-ev-type]');
    evState.types.clear();
    checkboxes.forEach(cb => {
      if (cb.dataset.evType) evState.types.add(cb.dataset.evType);
    });
    syncLegacyEventLogTypeFilterFromSet();
    renderUnifiedEventListAndGallery();
  };

  window.clearEventTypes = function () {
    evState.types.clear();
    syncLegacyEventLogTypeFilterFromSet();
    renderUnifiedEventListAndGallery();
  };

  window.openSingleEventModal = function (uid) {
    const item = (typeof appData !== 'undefined' && appData && Array.isArray(appData.events))
      ? appData.events.find(e => e && e._uid === uid)
      : null;
    if (!item) return;
    if (typeof openDirectRecordDetail === 'function') {
      openDirectRecordDetail('event', item);
    } else if (typeof showEventDetailModal === 'function') {
      showEventDetailModal(cleanSingleLineField(item.title || 'イベント詳細'), [item]);
    }
  };

  document.addEventListener('click', (ev) => {
    const wrap = document.getElementById('evTypeFilterWrap');
    const menu = document.getElementById('evTypeFilterMenu');
    if (menu && !menu.classList.contains('hidden') && wrap && !wrap.contains(ev.target)) {
      menu.classList.add('hidden');
    }
  });

  function attachEventTabHooks() {
    window.renderEventTable = renderUnifiedEventListAndGallery;

    if (typeof window.renderEventSection === 'function' && !window.renderEventSection.__evCompactHooked) {
      const origRenderEvSec = window.renderEventSection;
      const wrappedRenderEvSec = function () {
        _evRenderedInSectionCycle = false;
        const res = origRenderEvSec.apply(this, arguments);
        if (!_evRenderedInSectionCycle) {
          renderUnifiedEventListAndGallery();
        }
        return res;
      };
      wrappedRenderEvSec.__evCompactHooked = true;
      window.renderEventSection = wrappedRenderEvSec;
    }
  }

  attachEventTabHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachEventTabHooks, { once: true });
  }
})();

// =========================================================================
// 全データ横断クイック検索モーダル（Ctrl+K / Cmd+K / / キー対応）(v164)
// - 配信・動画(Full/Short/Youtube)・セトリ(歌唱曲まとめ/枠別)・イベント・リリース・Recordを串刺し検索
// =========================================================================
(function bindGlobalQuickSearchModal() {
  const QS_CATEGORIES = [
    { key: 'all',     label: 'すべて' },
    { key: 'stream',  label: '配信' },
    { key: 'setlist', label: 'セトリ' },
    { key: 'event',   label: 'イベント' },
    { key: 'video',   label: '動画' },
    { key: 'release', label: 'リリース' },
    { key: 'record',  label: 'Record' }
  ];
  const QS_MAX_RENDER = 80;

  let qsCategory = 'all';
  let qsActiveIdx = 0;
  let qsCurrentResults = [];
  let qsCachedIndex = null;
  let qsCachedSig = '';

  function toHiraNormalized(str) {
    return String(str == null ? '' : str)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
  }

  function computeQuickSearchDataSig() {
    if (typeof appData === 'undefined' || !appData) return '';
    return [
      window.__LOADED_DATA_SIGNATURE__ || '',
      (appData.streams || []).length,
      (appData.fullVideos || []).length,
      (appData.shortVideos || []).length,
      (appData.youtubeVideos || []).length,
      (appData.setlist || []).length,
      (appData.events || []).length,
      (appData.releases || []).length,
      (appData.records || []).length,
      (appData.notices || []).length
    ].join(':');
  }

  function invalidateQuickSearchCache() {
    qsCachedIndex = null;
    qsCachedSig = '';
  }

  function buildQuickSearchCatalog() {
    const sig = computeQuickSearchDataSig();
    if (qsCachedIndex && qsCachedSig === sig) return qsCachedIndex;

    const entries = [];
    if (typeof appData === 'undefined' || !appData) return entries;

    // 1) 配信 (streams)
    const qsSeriesFreqMap = typeof buildGlobalStreamSeriesAutoFreqMap === 'function' ? buildGlobalStreamSeriesAutoFreqMap() : null;
    (appData.streams || []).forEach(s => {
      if (!s || s.isError) return;
      const title = cleanSingleLineField(s.title || '(無題)');
      const tags = Array.isArray(s.tags) && s.tags.length ? s.tags : ['雑談'];
      const mainTag = tags[0] || '配信';
      const serInfo = typeof resolveEffectiveStreamSeriesInfo === 'function' ? resolveEffectiveStreamSeriesInfo(s, qsSeriesFreqMap) : null;
      const seriesName = (serInfo && serInfo.name) ? serInfo.name : '';
      const partners = typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(s) : splitPersonNames(s.collab || '');
      const durMin = Math.round(((typeof getStreamSeconds === 'function' ? getStreamSeconds(s) : (Number(s.hours) || 0) * 3600)) / 60);
      const durStr = durMin >= 60 ? `${Math.floor(durMin / 60)}h${String(durMin % 60).padStart(2, '0')}m` : `${durMin}m`;
      const dateStr = String(s.dateStr || '');
      const subParts = [
        tags.join('・'),
        durMin > 0 ? durStr : '',
        seriesName ? `シリーズ:${seriesName}` : '',
        partners.length ? `共演:${partners.join(', ')}` : ''
      ].filter(Boolean);

      entries.push({
        cat: 'stream',
        badge: mainTag,
        badgeColor: typeof getStreamCatColor === 'function' ? getStreamCatColor(mainTag) : '#059669',
        title,
        dateDisp: dateStr,
        sortKey: String(s.sortKey || '').padEnd(12, '0'),
        subText: subParts.join(' · '),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} ${tags.join(' ')} ${seriesName} ${partners.join(' ')} ${dateStr} ${dateStr.replace(/\//g, '-')} ${s.note || ''}`),
        raw: s,
        kind: 'stream'
      });
    });

    // 2A) 動画 - Full (fullVideos)
    (appData.fullVideos || []).forEach(v => {
      if (!v) return;
      const isExcl = typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded;
      const title = cleanSingleLineField(v.title || '(無題)');
      const tp = cleanSingleLineField(v.type || 'Solo') || 'Solo';
      const partners = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : [];
      const credits = [
        v.composer ? `Music:${cleanSingleLineField(v.composer)}` : '',
        v.illustrator ? `Illust:${cleanSingleLineField(v.illustrator)}` : '',
        v.movie ? `Movie:${cleanSingleLineField(v.movie)}` : '',
        v.mix ? `MIX:${cleanSingleLineField(v.mix)}` : ''
      ].filter(Boolean);
      const dateDispStr = String(v.dateStr || '').trim();
      entries.push({
        cat: 'video',
        badge: `Full · ${tp}`,
        badgeColor: typeof getFullTypeColor === 'function' ? getFullTypeColor(tp) : '#7c3aed',
        title,
        isExcluded: isExcl,
        dateDisp: dateDispStr,
        sortKey: String(v.sortKey || '').padEnd(12, '0'),
        subText: [partners.length ? `共演:${partners.join(', ')}` : '', ...credits, cleanSingleLineField(v.note || '')].filter(Boolean).join(' · '),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} Full 歌ってみた MV ${tp} ${partners.join(' ')} ${v.vocal || ''} ${v.composer || ''} ${v.illustrator || ''} ${v.movie || ''} ${v.mix || ''} ${v.dateStr || ''} ${(v.dateStr || '').replace(/\//g, '-')} ${v.note || ''}`),
        raw: v,
        kind: 'full'
      });
    });

    // 2B) 動画 - Short (shortVideos)
    (appData.shortVideos || []).forEach(v => {
      if (!v) return;
      const title = cleanSingleLineField(v.title || '(無題)');
      const tp = cleanSingleLineField(v.category || v.type || 'Short') || 'Short';
      const partners = typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : [];
      const dateDispStr = String(v.dateStr || '').trim();
      entries.push({
        cat: 'video',
        badge: 'Short',
        badgeColor: '#2563eb',
        title,
        isExcluded: !!v.isExcluded,
        dateDisp: dateDispStr,
        sortKey: String(v.sortKey || '').padEnd(12, '0'),
        subText: [tp, v.composer ? `Music:${cleanSingleLineField(v.composer)}` : '', partners.length ? `共演:${partners.join(', ')}` : '', cleanSingleLineField(v.note || '')].filter(Boolean).join(' · '),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} Short ショート ${tp} ${partners.join(' ')} ${v.composer || ''} ${v.dateStr || ''} ${(v.dateStr || '').replace(/\//g, '-')} ${v.note || ''}`),
        raw: v,
        kind: 'short'
      });
    });

    // 2C) 動画 - Youtube (youtubeVideos)
    (appData.youtubeVideos || []).forEach(v => {
      if (!v || v.isExcluded) return;
      const title = cleanSingleLineField(v.title || '(無題)');
      const ch = typeof normalizeYoutubeChannelName === 'function' ? normalizeYoutubeChannelName(v.channel) : cleanSingleLineField(v.channel || 'YouTube');
      const dispKind = typeof getYoutubeDisplayBadgeLabel === 'function' ? getYoutubeDisplayBadgeLabel(v) : cleanSingleLineField(v.category || v.kind || '動画');
      const partners = typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : [];
      const dateDispStr = String(v.dateStr || '').trim();
      entries.push({
        cat: 'video',
        badge: ch,
        badgeColor: typeof getYoutubeChannelColor === 'function' ? getYoutubeChannelColor(ch) : '#475569',
        title,
        dateDisp: dateDispStr,
        sortKey: String(v.sortKey || '').padEnd(12, '0'),
        subText: [dispKind, partners.length ? `共演:${partners.join(', ')}` : '', cleanSingleLineField(v.note || '')].filter(Boolean).join(' · '),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} YouTube ${ch} ${dispKind} ${partners.join(' ')} ${v.dateStr || ''} ${(v.dateStr || '').replace(/\//g, '-')} ${v.note || ''}`),
        raw: v,
        kind: 'youtube'
      });
    });

    // 3) セトリ (A: 楽曲ごとの歌唱履歴まとめ ＋ B: 歌枠・LIVE枠ごとのセットリスト)
    const songBuckets = new Map();
    const sessionBuckets = new Map();
    (appData.setlist || []).forEach(r => {
      if (!r) return;
      const notSung = typeof isSetlistRowNotSung === 'function' ? isSetlistRowNotSung(r) : !!r.isNotSung;
      const sessExcl = typeof isSetlistRowSessionExcluded === 'function' ? isSetlistRowSessionExcluded(r) : !!r.isExcluded;
      if (notSung || sessExcl) return;

      const songTitle = cleanSingleLineField(r.title || '');
      const streamTitle = cleanSingleLineField(r.streamTitle || 'セットリスト');
      const tp = typeof normalizeSetlistType === 'function' ? normalizeSetlistType(r.type || '歌枠') : cleanSingleLineField(r.type || '歌枠');
      const dateOnly = String(r.dateStr || '').split(' ')[0];
      const sk = String(r.sortKey || '').padEnd(12, '0');

      if (songTitle) {
        const sKey = (typeof normalizeSongCrossKey === 'function' && normalizeSongCrossKey(songTitle)) || toHiraNormalized(songTitle);
        if (!songBuckets.has(sKey)) {
          songBuckets.set(sKey, { titleFreq: {}, rows: [], latestSk: '', latestDate: '', latestStream: '', collabs: new Set() });
        }
        const sb = songBuckets.get(sKey);
        sb.rows.push(r);
        sb.titleFreq[songTitle] = (sb.titleFreq[songTitle] || 0) + 1;
        if (sk >= sb.latestSk) {
          sb.latestSk = sk;
          sb.latestDate = dateOnly;
          sb.latestStream = streamTitle;
        }
        splitPersonNames(r.collab || '').forEach(p => {
          if (p && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(p.trim())) sb.collabs.add(p.trim());
        });
      }

      const sessKey = `${dateOnly}__${streamTitle}__${tp}`;
      if (!sessionBuckets.has(sessKey)) {
        sessionBuckets.set(sessKey, { dateOnly, streamTitle, tp, sortKey: sk, rows: [], songs: [], collabs: new Set() });
      }
      const sess = sessionBuckets.get(sessKey);
      sess.rows.push(r);
      if (songTitle) sess.songs.push(songTitle);
      splitPersonNames(r.collab || '').forEach(p => {
        if (p && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(p.trim())) sess.collabs.add(p.trim());
      });
    });

    songBuckets.forEach(sb => {
      const bestPair = Object.entries(sb.titleFreq).sort((a, b) => b[1] - a[1])[0];
      const dispSong = (bestPair && bestPair[0]) || cleanSingleLineField(sb.rows[0].title || '(無題)');
      const collabArr = Array.from(sb.collabs);
      entries.push({
        cat: 'setlist',
        badge: '歌唱曲',
        badgeColor: '#d97706',
        title: dispSong,
        dateDisp: `計${sb.rows.length}回 · 最終 ${sb.latestDate}`,
        sortKey: sb.latestSk,
        subText: [`最新枠: ${sb.latestStream}`, collabArr.length ? `共演: ${collabArr.join(', ')}` : ''].filter(Boolean).join(' · '),
        titleNorm: toHiraNormalized(dispSong),
        hayNorm: toHiraNormalized(`${dispSong} 歌唱曲 セトリ ${sb.latestStream} ${collabArr.join(' ')} ${sb.latestDate}`),
        rows: sb.rows,
        songTitle: dispSong,
        kind: 'setlist_song',
        excludeFromRecent: true
      });
    });

    sessionBuckets.forEach(sess => {
      const collabArr = Array.from(sess.collabs);
      entries.push({
        cat: 'setlist',
        badge: `セトリ · ${sess.tp}`,
        badgeColor: typeof getSetlistTypeColor === 'function' ? getSetlistTypeColor(sess.tp) : '#be185d',
        title: sess.streamTitle,
        dateDisp: sess.dateOnly,
        sortKey: sess.sortKey,
        subText: [`全${sess.songs.length}曲`, collabArr.length ? `共演:${collabArr.join(', ')}` : '', sess.songs.slice(0, 6).join(' / ')].filter(Boolean).join(' · '),
        songsList: sess.songs,
        titleNorm: toHiraNormalized(sess.streamTitle),
        hayNorm: toHiraNormalized(`${sess.streamTitle} セトリ セットリスト ${sess.tp} ${sess.dateOnly} ${sess.dateOnly.replace(/\//g, '-')} ${collabArr.join(' ')} ${sess.songs.join(' ')}`),
        rows: sess.rows,
        kind: 'setlist_session',
        excludeFromRecent: true
      });
    });

    // 4) イベント (events)
    (appData.events || []).forEach(e => {
      if (!e) return;
      const title = cleanSingleLineField(e.title || '(無題)');
      const tp = cleanSingleLineField(e.type || 'イベント') || 'イベント';
      const partners = typeof getEventCollabPartners === 'function'
        ? getEventCollabPartners(e)
        : splitPersonNames(e.collab || '').filter(n => n && !/^(-|－|雪見|yukimi|ゆきみ)$/i.test(n.trim()));
      const linked = typeof getEventLinkedSetlistByDate === 'function' ? getEventLinkedSetlistByDate(e.dateStr, e) : [];
      const linkedSongNames = linked.map(r => cleanSingleLineField(r && r.title)).filter(Boolean);
      entries.push({
        cat: 'event',
        badge: tp,
        badgeColor: typeof getEventTypeColor === 'function' ? getEventTypeColor(tp) : '#e11d48',
        title,
        isExcluded: !!e.isExcluded,
        dateDisp: String(e.dateStr || ''),
        sortKey: String(e.sortKey || '').padEnd(12, '0'),
        subText: [
          linked.length ? `Setlist ${linked.length}曲` : '',
          partners.length ? `共演:${partners.join(', ')}` : '',
          cleanSingleLineField(e.note || '')
        ].filter(Boolean).join(' · '),
        linkedCount: linked.length,
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} イベント ${tp} ${partners.join(' ')} ${e.dateStr || ''} ${(e.dateStr || '').replace(/\//g, '-')} ${e.note || ''} ${linkedSongNames.join(' ')}`),
        raw: e,
        kind: 'event'
      });
    });

    // 5) リリース (releases)
    (appData.releases || []).forEach(rel => {
      if (!rel) return;
      const tp = cleanSingleLineField(rel.type || 'Album') || 'Album';
      const tracks = typeof getReleaseEffectiveTracks === 'function' ? getReleaseEffectiveTracks(rel) : [];
      const dispTitle = (tracks.length === 1 && tracks[0].title)
        ? cleanSingleLineField(tracks[0].title)
        : cleanSingleLineField(rel.title || '(無題)');
      const partners = typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [];
      const trackTitles = tracks.map(t => t.title).filter(Boolean);
      const trackCredits = tracks.map(t => `${t.composer || ''} ${t.collab || ''} ${t.comment || ''}`).join(' ');
      entries.push({
        cat: 'release',
        badge: `Release · ${tp}`,
        badgeColor: typeof getReleaseTypeColor === 'function' ? getReleaseTypeColor(tp) : '#c026d3',
        title: dispTitle,
        isExcluded: !!rel.isExcluded,
        dateDisp: String(rel.dateStr || ''),
        sortKey: String(rel.sortKey || '').padEnd(12, '0'),
        subText: [
          tracks.length >= 2 ? `全${tracks.length}曲` : '',
          rel.illustrator ? `Illust:${cleanSingleLineField(rel.illustrator)}` : '',
          partners.length ? `参加:${partners.join(', ')}` : '',
          tracks.length >= 2 ? trackTitles.slice(0, 5).join(' / ') : cleanSingleLineField(rel.note || '')
        ].filter(Boolean).join(' · '),
        tracksList: tracks,
        titleNorm: toHiraNormalized(dispTitle),
        hayNorm: toHiraNormalized(`${dispTitle} ${rel.title || ''} リリース ${tp} ${rel.illustrator || ''} ${rel.note || ''} ${rel.dateStr || ''} ${(rel.dateStr || '').replace(/\//g, '-')} ${trackTitles.join(' ')} ${trackCredits}`),
        raw: rel,
        kind: 'release'
      });
    });

    // 6) Record・備考 (records + notices)
    (appData.records || []).forEach(rec => {
      if (!rec) return;
      const title = cleanSingleLineField(rec.title || '(無題)');
      const rangeStr = typeof formatRecordDateRangeDisplay === 'function' ? formatRecordDateRangeDisplay(rec) : String(rec.dateStr || '');
      entries.push({
        cat: 'record',
        badge: 'Record',
        badgeColor: '#b45309',
        title,
        isExcluded: !!rec.isExcluded,
        dateDisp: rangeStr,
        sortKey: String(rec.sortKey || '').padEnd(12, '0'),
        subText: cleanSingleLineField(rec.note || ''),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} Record 記念 達成 ${rangeStr} ${rec.dateStr || ''} ${(rec.dateStr || '').replace(/\//g, '-')} ${rec.note || ''}`),
        raw: rec,
        kind: 'record'
      });
    });

    (appData.notices || []).forEach(nt => {
      if (!nt) return;
      const title = cleanSingleLineField(nt.title || '(無題)');
      const tp = cleanSingleLineField(nt.type || '備考') || '備考';
      const rangeStr = typeof formatRecordDateRangeDisplay === 'function' ? formatRecordDateRangeDisplay(nt) : String(nt.dateStr || '');
      entries.push({
        cat: 'record',
        badge: tp,
        badgeColor: typeof getNoticeTypeColor === 'function' ? getNoticeTypeColor(tp) : '#64748b',
        title,
        isExcluded: !!nt.isExcluded,
        dateDisp: rangeStr,
        sortKey: String(nt.sortKey || '').padEnd(12, '0'),
        subText: cleanSingleLineField(nt.note || ''),
        titleNorm: toHiraNormalized(title),
        hayNorm: toHiraNormalized(`${title} ${tp} 備考 メンテ ${rangeStr} ${nt.dateStr || ''} ${(nt.dateStr || '').replace(/\//g, '-')} ${nt.note || ''}`),
        raw: nt,
        kind: 'notice'
      });
    });

    qsCachedIndex = entries;
    qsCachedSig = sig;
    return entries;
  }

  function highlightQueryTokensHtml(text, rawTokens) {
    const src = String(text == null ? '' : text);
    if (!src || !rawTokens || !rawTokens.length) return escapeHtml(src);
    const normSrc = toHiraNormalized(src);
    if (normSrc.length !== src.length) return escapeHtml(src);

    const intervals = [];
    rawTokens.forEach(tok => {
      if (!tok) return;
      let start = 0;
      while (start < normSrc.length) {
        const idx = normSrc.indexOf(tok, start);
        if (idx < 0) break;
        intervals.push([idx, idx + tok.length]);
        start = idx + tok.length;
      }
    });
    if (!intervals.length) return escapeHtml(src);

    intervals.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    const merged = [intervals[0].slice()];
    for (let i = 1; i < intervals.length; i++) {
      const prev = merged[merged.length - 1];
      const cur = intervals[i];
      if (cur[0] <= prev[1]) prev[1] = Math.max(prev[1], cur[1]);
      else merged.push(cur.slice());
    }

    let out = '';
    let pos = 0;
    merged.forEach(([s, e]) => {
      if (s > pos) out += escapeHtml(src.slice(pos, s));
      out += `<mark class="qs-hl">${escapeHtml(src.slice(s, e))}</mark>`;
      pos = e;
    });
    if (pos < src.length) out += escapeHtml(src.slice(pos));
    return out;
  }

  function buildDynamicSubtitle(entry, normTokens) {
    if (!normTokens.length) return entry.subText || '';
    if (entry.kind === 'release' && Array.isArray(entry.tracksList) && entry.tracksList.length >= 2) {
      const hitTracks = entry.tracksList.filter(tr => {
        const tn = toHiraNormalized(`${tr.title || ''} ${tr.composer || ''} ${tr.collab || ''} ${tr.comment || ''}`);
        return normTokens.some(tok => tn.includes(tok));
      });
      if (hitTracks.length) {
        const trLabels = hitTracks.slice(0, 4).map((tr, i) => {
          const ord = typeof formatReleaseTrackOrderLabel === 'function' ? formatReleaseTrackOrderLabel(tr.order, i + 1) : '';
          return `${ord ? `${ord} ` : ''}${tr.title}`;
        });
        return `一致収録曲: ${trLabels.join(' / ')}${hitTracks.length > 4 ? ` ほか${hitTracks.length - 4}曲` : ''}`;
      }
    }
    if (entry.kind === 'setlist_session' && Array.isArray(entry.songsList) && entry.songsList.length) {
      const hitSongs = entry.songsList.filter(sn => normTokens.some(tok => toHiraNormalized(sn).includes(tok)));
      if (hitSongs.length) {
        return `全${entry.songsList.length}曲 · 歌唱: ${hitSongs.slice(0, 5).join(' / ')}${hitSongs.length > 5 ? ` ほか${hitSongs.length - 5}曲` : ''}`;
      }
    }
    return entry.subText || '';
  }

  function renderQuickSearchModalContent() {
    const inp = document.getElementById('quickSearchInput');
    const clrBtn = document.getElementById('quickSearchClearBtn');
    const catBar = document.getElementById('quickSearchCatBar');
    const cntLbl = document.getElementById('quickSearchCountLabel');
    const listEl = document.getElementById('quickSearchResultsList');
    if (!listEl) return;

    const rawQ = (inp ? inp.value : '').trim();
    if (clrBtn) clrBtn.classList.toggle('hidden', !rawQ);

    const normTokens = toHiraNormalized(rawQ).split(/\s+/).filter(Boolean);
    const catalog = buildQuickSearchCatalog();

    let allMatched = [];
    if (!normTokens.length) {
      allMatched = catalog
        .filter(e => !e.excludeFromRecent && !e.isExcluded)
        .slice()
        .sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    } else {
      catalog.forEach(e => {
        for (let i = 0; i < normTokens.length; i++) {
          if (!e.hayNorm.includes(normTokens[i])) return;
        }
        let score = 0;
        const joinedQ = normTokens.join('');
        if (e.titleNorm === joinedQ) score += 120;
        else if (e.titleNorm.startsWith(normTokens[0])) score += 70;
        if (normTokens.every(t => e.titleNorm.includes(t))) score += 45;
        else if (normTokens.some(t => e.titleNorm.includes(t))) score += 20;
        if (e.kind === 'setlist_song' && score >= 45) score += 15;
        if (e.isExcluded) score -= 25;
        allMatched.push({ entry: e, score });
      });
      allMatched.sort((a, b) => (b.score - a.score) || b.entry.sortKey.localeCompare(a.entry.sortKey));
      allMatched = allMatched.map(x => x.entry);
    }

    const catCounts = { all: allMatched.length };
    QS_CATEGORIES.forEach(c => {
      if (c.key !== 'all') catCounts[c.key] = 0;
    });
    allMatched.forEach(e => {
      catCounts[e.cat] = (catCounts[e.cat] || 0) + 1;
    });

    if (catBar) {
      catBar.innerHTML = QS_CATEGORIES.map(c => {
        const on = qsCategory === c.key;
        const cnt = catCounts[c.key] || 0;
        return `<button type="button" onclick="setQuickSearchCategory('${c.key}')" class="px-2 py-0.5 rounded-[3px] text-[10.5px] font-bold cursor-pointer transition whitespace-nowrap ${on ? 'qs-cat-pill-on' : 'qs-cat-pill-off'}">
          <span>${escapeHtml(c.label)}</span>${normTokens.length ? `<span class="ml-1 font-mono text-[9.5px] opacity-80">${cnt}</span>` : ''}
        </button>`;
      }).join('');
    }

    const catFiltered = qsCategory === 'all'
      ? allMatched
      : allMatched.filter(e => e.cat === qsCategory);

    const maxShow = normTokens.length ? QS_MAX_RENDER : 20;
    qsCurrentResults = catFiltered.slice(0, maxShow);
    if (qsActiveIdx >= qsCurrentResults.length) qsActiveIdx = Math.max(0, qsCurrentResults.length - 1);

    if (cntLbl) {
      cntLbl.textContent = normTokens.length
        ? (catFiltered.length > maxShow ? `${catFiltered.length}件中 上位${maxShow}件` : `${catFiltered.length}件ヒット`)
        : `最近の活動 ${qsCurrentResults.length}件`;
    }

    if (!qsCurrentResults.length) {
      listEl.innerHTML = `<div class="py-12 px-4 text-center text-xs text-slate-400">${normTokens.length ? '条件に一致するデータが見つかりませんでした' : '表示できるデータがありません'}</div>`;
      return;
    }

    listEl.innerHTML = qsCurrentResults.map((entry, idx) => {
      const isAct = idx === qsActiveIdx;
      const bCol = typeof getThemeDisplayColor === 'function' ? getThemeDisplayColor(entry.badgeColor) : entry.badgeColor;
      const titleHtml = highlightQueryTokensHtml(entry.title, normTokens);
      const dynSub = buildDynamicSubtitle(entry, normTokens);
      const subHtml = dynSub ? highlightQueryTokensHtml(dynSub, normTokens) : '';

      let subActionBtn = '';
      if (entry.kind === 'setlist_song') {
        subActionBtn = `<button type="button" onclick="event.stopPropagation(); openQuickSearchSongCarte(${idx})" class="px-2 py-0.5 rounded-[2px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0">楽曲カルテ ▸</button>`;
      } else if (entry.kind === 'event' && entry.linkedCount > 0) {
        subActionBtn = `<button type="button" onclick="event.stopPropagation(); openQuickSearchSubSetlist(${idx})" class="px-2 py-0.5 rounded-[2px] ev-setlist-btn text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0">Setlist (${entry.linkedCount}) ›</button>`;
      } else if (entry.kind === 'stream' && entry.raw && typeof getStreamLinkedSetlist === 'function') {
        const sl = getStreamLinkedSetlist(entry.raw);
        if (sl.length > 0) {
          subActionBtn = `<button type="button" onclick="event.stopPropagation(); openQuickSearchSubSetlist(${idx})" class="px-2 py-0.5 rounded-[2px] ev-setlist-btn text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0">Setlist (${sl.length}) ›</button>`;
        }
      }

      return `<div data-qs-idx="${idx}" onclick="activateQuickSearchResult(${idx})" onmouseenter="setQuickSearchActiveIdx(${idx})" class="qs-result-row ${isAct ? 'is-active' : ''} px-3.5 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer ${entry.isExcluded ? 'opacity-60' : ''}">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-bold text-white leading-tight shrink-0" style="background-color:${bCol};">${escapeHtml(entry.badge)}</span>
            <span class="text-xs font-bold text-slate-800 break-words">${titleHtml}</span>
          </div>
          ${subHtml ? `<div class="mt-0.5 text-[10.5px] text-slate-500 truncate">${subHtml}</div>` : ''}
        </div>
        <div class="flex items-center gap-2 shrink-0">
          ${subActionBtn}
          <span class="font-mono text-[10.5px] text-slate-400 whitespace-nowrap">${escapeHtml(entry.dateDisp || '')}</span>
          <span class="text-xs font-bold text-purple-600">›</span>
        </div>
      </div>`;
    }).join('');
  }

  function syncActiveRowHighlightOnly() {
    const listEl = document.getElementById('quickSearchResultsList');
    if (!listEl) return;
    const rows = listEl.querySelectorAll('[data-qs-idx]');
    rows.forEach((row, i) => {
      row.classList.toggle('is-active', i === qsActiveIdx);
    });
  }

  window.openQuickSearchModal = function () {
    const modal = document.getElementById('quickSearchModal');
    if (!modal) return;
    invalidateQuickSearchCache();
    modal.classList.remove('hidden');
    qsActiveIdx = 0;
    renderQuickSearchModalContent();
    const inp = document.getElementById('quickSearchInput');
    if (inp) {
      requestAnimationFrame(() => {
        inp.focus();
        inp.select();
      });
    }
  };

  window.closeQuickSearchModal = function () {
    const modal = document.getElementById('quickSearchModal');
    if (modal) modal.classList.add('hidden');
  };

  window.clearQuickSearchInput = function () {
    const inp = document.getElementById('quickSearchInput');
    if (inp) {
      inp.value = '';
      inp.focus();
    }
    qsActiveIdx = 0;
    renderQuickSearchModalContent();
  };

  window.setQuickSearchCategory = function (catKey) {
    qsCategory = QS_CATEGORIES.some(c => c.key === catKey) ? catKey : 'all';
    qsActiveIdx = 0;
    renderQuickSearchModalContent();
    document.getElementById('quickSearchInput')?.focus();
  };

  window.setQuickSearchActiveIdx = function (idx) {
    const n = Number(idx);
    if (!Number.isFinite(n) || n < 0 || n >= qsCurrentResults.length) return;
    qsActiveIdx = n;
    syncActiveRowHighlightOnly();
  };

  window.onQuickSearchInput = function () {
    qsActiveIdx = 0;
    renderQuickSearchModalContent();
  };

  window.onQuickSearchKeyDown = function (ev) {
    if (!ev || ev.isComposing) return;
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (qsCurrentResults.length) {
        qsActiveIdx = (qsActiveIdx + 1) % qsCurrentResults.length;
        syncActiveRowHighlightOnly();
        document.querySelector(`#quickSearchResultsList [data-qs-idx="${qsActiveIdx}"]`)?.scrollIntoView({ block: 'nearest' });
      }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (qsCurrentResults.length) {
        qsActiveIdx = (qsActiveIdx - 1 + qsCurrentResults.length) % qsCurrentResults.length;
        syncActiveRowHighlightOnly();
        document.querySelector(`#quickSearchResultsList [data-qs-idx="${qsActiveIdx}"]`)?.scrollIntoView({ block: 'nearest' });
      }
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      if (qsCurrentResults.length) {
        window.activateQuickSearchResult(qsActiveIdx);
      }
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      window.closeQuickSearchModal();
    }
  };

  window.openQuickSearchSongCarte = function (idx) {
    const entry = qsCurrentResults[idx];
    if (!entry || !entry.songTitle) return;
    window.closeQuickSearchModal();
    if (typeof jumpExplorerToSong === 'function') {
      jumpExplorerToSong(entry.songTitle);
    }
  };

  window.openQuickSearchSubSetlist = function (idx) {
    const entry = qsCurrentResults[idx];
    if (!entry || !entry.raw) return;
    window.closeQuickSearchModal();
    if (entry.kind === 'event' && typeof openEventSetlistModal === 'function') {
      openEventSetlistModal(entry.raw.dateStr, cleanSingleLineField(entry.raw.title || ''));
    } else if (entry.kind === 'stream' && typeof openStreamSetlistModal === 'function') {
      openStreamSetlistModal(entry.raw._uid);
    }
  };

  window.activateQuickSearchResult = function (idx) {
    const entry = qsCurrentResults[idx];
    if (!entry) return;
    window.closeQuickSearchModal();

    if (entry.kind === 'stream' && entry.raw) {
      if (typeof openSingleStreamModal === 'function') openSingleStreamModal(entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('stream', entry.raw);
    } else if (entry.kind === 'full' && entry.raw) {
      if (typeof openSingleVideoModal === 'function') openSingleVideoModal('full', entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('full', entry.raw);
    } else if (entry.kind === 'short' && entry.raw) {
      if (typeof openSingleVideoModal === 'function') openSingleVideoModal('short', entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('short', entry.raw);
    } else if (entry.kind === 'youtube' && entry.raw) {
      if (typeof openSingleYoutubeModal === 'function') openSingleYoutubeModal(entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('youtube', entry.raw);
    } else if (entry.kind === 'setlist_song') {
      if (typeof showSetlistDetailModal === 'function') {
        showSetlistDetailModal(`「${entry.songTitle}」歌唱履歴`, entry.rows || [], { forceRawRows: true });
      } else if (typeof jumpExplorerToSong === 'function') {
        jumpExplorerToSong(entry.songTitle);
      }
    } else if (entry.kind === 'setlist_session') {
      if (typeof showSetlistDetailModal === 'function') {
        showSetlistDetailModal(`${entry.dateDisp} ${entry.title}`, entry.rows || [], { isSingleSession: true });
      }
    } else if (entry.kind === 'event' && entry.raw) {
      if (typeof openSingleEventModal === 'function') openSingleEventModal(entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('event', entry.raw);
    } else if (entry.kind === 'release' && entry.raw) {
      if (typeof openSingleReleaseModal === 'function') openSingleReleaseModal(entry.raw._uid);
      else if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail('release', entry.raw);
    } else if ((entry.kind === 'record' || entry.kind === 'notice') && entry.raw) {
      if (typeof openDirectRecordDetail === 'function') openDirectRecordDetail(entry.kind, entry.raw);
    }
  };

  // グローバルショートカット：Ctrl+K / Cmd+K および入力欄フォーカス外の「/」キー
  window.addEventListener('keydown', (ev) => {
    if (!ev || ev.isComposing) return;
    const isCmdK = (ev.ctrlKey || ev.metaKey) && !ev.altKey && String(ev.key || '').toLowerCase() === 'k';
    if (isCmdK) {
      const editM = document.getElementById('editModal');
      if (editM && !editM.classList.contains('hidden')) return;
      ev.preventDefault();
      const modal = document.getElementById('quickSearchModal');
      if (modal && !modal.classList.contains('hidden')) {
        window.closeQuickSearchModal();
      } else {
        window.openQuickSearchModal();
      }
      return;
    }

    if (ev.key === '/' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      const active = document.activeElement;
      const tag = active && active.tagName ? active.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (active && active.isContentEditable)) {
        return;
      }
      const editM = document.getElementById('editModal');
      if (editM && !editM.classList.contains('hidden')) return;
      const modal = document.getElementById('quickSearchModal');
      if (modal && !modal.classList.contains('hidden')) return;
      ev.preventDefault();
      window.openQuickSearchModal();
    }
  });

  function initQuickSearchShortcutBadge() {
    const kbd = document.getElementById('quickSearchShortcutKbd');
    if (kbd && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '')) {
      kbd.textContent = '⌘K';
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initQuickSearchShortcutBadge, { once: true });
  } else {
    initQuickSearchShortcutBadge();
  }
})();

// =========================================================================
// 比較インサイト全面再構築 ＆ 歴代推移「年度別サマリー」スクロールなし整列 (v165)
// - Recordの件数比較を廃止し、他グラフ（レーダー・月別比較・スタイル比較）と重複しない
//   「1. 密度・テンポ」「2. ピーク・継続」「3. 新規・定着」の3視点へ再設計
// =========================================================================
(function bindReconstructedArchiveInsightsAndHistoryFit() {
  const VALID_INSIGHT_MODES = ['pace', 'records', 'repertoire'];
  let _insightDrillStore = {};

  function normalizeYearlySummaryTableFit() {
    const wrap = document.getElementById('archiveYearlySummaryTableWrap');
    if (!wrap) return;
    wrap.querySelectorAll('div, table').forEach(node => {
      Array.from(node.classList).forEach(cls => {
        if (/^(?:min-w-|max-h-|overflow-x-auto|overflow-auto)/.test(cls)) {
          node.classList.remove(cls);
        }
      });
    });

    // KPIと同じ並び（年度 → 総配信時間 → 1回平均 → 歌唱曲数 → イベント* → Full動画 → Short動画）に列順を整列
    const tbl = wrap.querySelector('table');
    const headRow = tbl && tbl.querySelector('thead tr');
    if (tbl && headRow && headRow.children.length >= 5) {
      const ths = Array.from(headRow.children);
      const getColPriority = (th, origIdx) => {
        const txt = String(th.textContent || '').replace(/\s+/g, '');
        if (/^年度|^年$/.test(txt)) return 0;
        if (/配信回数/.test(txt)) return 1;
        if (/総配信時間|配信時間/.test(txt)) return 2;
        if (/1回平均|平均/.test(txt)) return 3;
        if (/歌唱曲数|歌枠|セットリスト/.test(txt)) return 4;
        if (/イベント/.test(txt)) return 5;
        if (/Full/i.test(txt)) return 6;
        if (/Short/i.test(txt)) return 7;
        if (/コラボ/.test(txt)) return 8;
        return 20 + origIdx;
      };
      const colOrder = ths
        .map((th, idx) => ({ idx, prio: getColPriority(th, idx) }))
        .sort((a, b) => (a.prio - b.prio) || (a.idx - b.idx))
        .map(x => x.idx);

      const isChanged = colOrder.some((srcIdx, dstIdx) => srcIdx !== dstIdx);
      if (isChanged) {
        tbl.querySelectorAll('tr').forEach(tr => {
          if (tr.children.length !== ths.length) return;
          const cells = Array.from(tr.children);
          colOrder.forEach(srcIdx => tr.appendChild(cells[srcIdx]));
        });
      }
    }
  }

  function isSelfPersonName(name) {
    const s = cleanSingleLineField(name || '');
    return !s || /^(-|－)$/.test(s) || /^(雪見|yukimi|ゆきみ)$/i.test(s);
  }

  function formatSecToHMS(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function formatSecToHMJP(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.round((s % 3600) / 60);
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    return `${m}m`;
  }

  function renderDiffPillHtml(diffVal, formattedText, higherIsUp = true, neutralThreshold = 0.001) {
    if (!Number.isFinite(diffVal) || Math.abs(diffVal) <= neutralThreshold) {
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold cmp-diff-even">±0</span>`;
    }
    const isUp = higherIsUp ? diffVal > 0 : diffVal < 0;
    const cls = isUp ? 'cmp-diff-up' : 'cmp-diff-down';
    return `<span class="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold ${cls}">${escapeHtml(formattedText)}</span>`;
  }

  function computeElapsedDaysForYear(yearNum, cutoffM) {
    const y = Number(yearNum);
    const capM = (cutoffM && cutoffM >= 1 && cutoffM <= 11) ? Number(cutoffM) : 12;
    if (typeof computeUnifiedPeriodSpan === 'function') {
      const sp = computeUnifiedPeriodSpan(String(y), capM);
      if (sp && Number(sp.totalDays) > 0) return Number(sp.totalDays);
    }
    const now = new Date();
    const start = new Date(y, 0, 1);
    const endOfCap = new Date(y, capM, 0);
    const effEnd = (y === now.getFullYear() && now < endOfCap) ? now : endOfCap;
    if (effEnd < start) return 1;
    return Math.max(1, Math.floor((effEnd - start) / 86400000) + 1);
  }

  function collectYearAnalytics(yearNum, cutoffM) {
    const y = Number(yearNum);
    const capM = (cutoffM && cutoffM >= 1 && cutoffM <= 11) ? Number(cutoffM) : 12;
    const inPeriod = (it) => it && Number(it.year) === y && (Number(it.month) || 1) <= capM;
    const toDateKey = (m, d) => `${y}-${String(m || 1).padStart(2, '0')}-${String(d || 1).padStart(2, '0')}`;
    const toMD = (m, d) => `${String(m || 1).padStart(2, '0')}/${String(d || 1).padStart(2, '0')}`;

    const elapsedDays = computeElapsedDaysForYear(y, capM);

    // 1) 配信（連結枠 linkId を統合して1枠単位の実態を算出）
    const rawStreams = (appData.streams || []).filter(s => inPeriod(s) && !s.isError);
    const linkedGroups = new Map();
    const effectiveStreams = [];
    const streamDaysSet = new Set();
    const dayActivityCount = {};
    const addDayAct = (m, d) => {
      if (!m || !d) return;
      const k = toDateKey(m, d);
      dayActivityCount[k] = (dayActivityCount[k] || 0) + 1;
    };

    const byMonthSec = new Array(12).fill(0);
    const byMonthCount = new Array(12).fill(0);
    const byMonthDays = Array.from({ length: 12 }, () => new Set());
    const byMonthStreams = Array.from({ length: 12 }, () => []);

    rawStreams.forEach(s => {
      const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(s) : Math.round((Number(s.hours) || 0) * 3600);
      const dk = toDateKey(s.month, s.day);
      streamDaysSet.add(dk);
      const mIdx = Math.max(0, Math.min(11, (Number(s.month) || 1) - 1));
      byMonthSec[mIdx] += sec;
      byMonthDays[mIdx].add(dk);
      byMonthStreams[mIdx].push(s);

      const lid = String(s.linkId || '').trim();
      if (lid) {
        if (!linkedGroups.has(lid)) {
          const grp = { primary: s, totalSec: sec, members: [s] };
          linkedGroups.set(lid, grp);
          effectiveStreams.push(grp);
          byMonthCount[mIdx] += 1;
          addDayAct(s.month, s.day);
        } else {
          const grp = linkedGroups.get(lid);
          grp.totalSec += sec;
          grp.members.push(s);
          if (String(s.sortKey || '') < String(grp.primary.sortKey || '')) {
            grp.primary = s;
          }
        }
      } else {
        effectiveStreams.push({ primary: s, totalSec: sec, members: [s] });
        byMonthCount[mIdx] += 1;
        addDayAct(s.month, s.day);
      }
    });

    const totalStreamSec = effectiveStreams.reduce((acc, g) => acc + g.totalSec, 0);
    const effStreamCnt = effectiveStreams.length;
    const avgStreamSec = effStreamCnt > 0 ? totalStreamSec / effStreamCnt : 0;
    const streamsPerWeek = (effStreamCnt / Math.max(1, elapsedDays)) * 7;

    // 最長配信枠
    let longestStream = null;
    effectiveStreams.forEach(g => {
      if (!longestStream || g.totalSec > longestStream.totalSec) {
        longestStream = g;
      }
    });

    // 最長連続配信日数（ストリーク）
    const sortedStreamDates = Array.from(streamDaysSet).sort();
    let bestStreakLen = 0;
    let bestStreakStart = '';
    let bestStreakEnd = '';
    if (sortedStreamDates.length > 0) {
      let curStart = sortedStreamDates[0];
      let curPrev = sortedStreamDates[0];
      let curLen = 1;
      for (let i = 1; i < sortedStreamDates.length; i++) {
        const dPrev = new Date(curPrev + 'T00:00:00');
        const dCur = new Date(sortedStreamDates[i] + 'T00:00:00');
        const diffD = Math.round((dCur - dPrev) / 86400000);
        if (diffD === 1) {
          curLen += 1;
          curPrev = sortedStreamDates[i];
        } else {
          if (curLen > bestStreakLen) {
            bestStreakLen = curLen;
            bestStreakStart = curStart;
            bestStreakEnd = curPrev;
          }
          curStart = sortedStreamDates[i];
          curPrev = sortedStreamDates[i];
          curLen = 1;
        }
      }
      if (curLen > bestStreakLen) {
        bestStreakLen = curLen;
        bestStreakStart = curStart;
        bestStreakEnd = curPrev;
      }
    }
    const streakStreams = bestStreakLen > 0
      ? rawStreams.filter(s => {
          const dk = toDateKey(s.month, s.day);
          return dk >= bestStreakStart && dk <= bestStreakEnd;
        })
      : [];

    // 月間ピーク稼働（最多配信時間月）
    let peakMonthIdx = -1;
    let peakMonthSec = 0;
    for (let m = 0; m < capM; m++) {
      if (byMonthSec[m] > peakMonthSec) {
        peakMonthSec = byMonthSec[m];
        peakMonthIdx = m;
      }
    }

    // 2) 動画（Full + Short）・イベント・リリース（Recordや備考は比較指標に含めない）
    const fullVids = (appData.fullVideos || []).filter(v => inPeriod(v) && !(typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : !!v.isExcluded));
    const shortVids = (appData.shortVideos || []).filter(v => inPeriod(v) && !v.isExcluded);
    const events = (appData.events || []).filter(e => inPeriod(e) && !e.isExcluded);
    const releases = (appData.releases || []).filter(rel => inPeriod(rel) && !rel.isExcluded);
    const ytVids = (appData.youtubeVideos || []).filter(v => inPeriod(v) && !v.isExcluded);

    fullVids.forEach(v => addDayAct(v.month, v.day));
    shortVids.forEach(v => addDayAct(v.month, v.day));
    events.forEach(e => addDayAct(e.month, e.day));
    releases.forEach(r => addDayAct(r.month, r.day));

    const activeDaysCount = Object.keys(dayActivityCount).length;
    const activeDayRate = (activeDaysCount / Math.max(1, elapsedDays)) * 100;
    const multiActDaysCount = Object.values(dayActivityCount).filter(cnt => cnt >= 2).length;
    const maxActsInOneDay = Object.values(dayActivityCount).reduce((mx, c) => Math.max(mx, c), 0);

    const totalMainVideos = fullVids.length + shortVids.length;
    const videoIntervalDays = totalMainVideos > 0 ? (elapsedDays / totalMainVideos) : null;
    const fullIntervalDays = fullVids.length > 0 ? (elapsedDays / fullVids.length) : null;

    // 3) セットリスト（歌枠1枠平均・1枠最多歌唱・ユニークレパートリー）
    const rawSetlist = (appData.setlist || []).filter(r => inPeriod(r));
    const validSetlist = rawSetlist.filter(r => !(typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : (r.isExcluded || r.isNotSung)));
    const hasSetlistRecord = validSetlist.length > 0;

    const streamSessionsMap = new Map();
    const allSessionsMap = new Map();
    const uniqueSongsMap = new Map(); // crossKey -> { title, rows }

    validSetlist.forEach(r => {
      const tp = typeof normalizeSetlistType === 'function' ? normalizeSetlistType(r.type || '歌枠') : String(r.type || '歌枠').trim();
      const dateOnly = String(r.dateStr || '').split(' ')[0];
      const stTitle = cleanSingleLineField(r.streamTitle || 'セットリスト');
      const sessKey = `${dateOnly}__${stTitle}__${tp}`;

      if (!allSessionsMap.has(sessKey)) {
        allSessionsMap.set(sessKey, { key: sessKey, dateOnly, month: r.month, day: r.day, title: stTitle, type: tp, rows: [] });
      }
      allSessionsMap.get(sessKey).rows.push(r);

      const isStreamScope = typeof matchesSetlistScope === 'function'
        ? matchesSetlistScope(r, 'stream')
        : !/live|ライブ/i.test(tp);
      if (isStreamScope) {
        if (!streamSessionsMap.has(sessKey)) streamSessionsMap.set(sessKey, []);
        streamSessionsMap.get(sessKey).push(r);
      }

      const songClean = cleanSingleLineField(r.title || '');
      if (songClean) {
        const ck = (typeof normalizeSongCrossKey === 'function' && normalizeSongCrossKey(songClean)) || songClean.normalize('NFKC').toLowerCase();
        if (!uniqueSongsMap.has(ck)) uniqueSongsMap.set(ck, { key: ck, title: songClean, rows: [] });
        uniqueSongsMap.get(ck).rows.push(r);
      }
    });

    const singSessionCnt = streamSessionsMap.size;
    const singStreamSongsCnt = Array.from(streamSessionsMap.values()).reduce((a, arr) => a + arr.length, 0);
    const avgSongsPerSingingStream = singSessionCnt > 0 ? (singStreamSongsCnt / singSessionCnt) : null;

    let maxSongsSession = null;
    allSessionsMap.forEach(sess => {
      if (!maxSongsSession || sess.rows.length > maxSongsSession.rows.length) {
        maxSongsSession = sess;
      }
    });

    // 過去年（< y）に一度でも歌われた曲キー集合（初披露曲カウント用）
    const priorSongKeys = new Set();
    (appData.setlist || []).forEach(r => {
      if (!r || Number(r.year) >= y) return;
      if (typeof isSetlistRowExcluded === 'function' ? isSetlistRowExcluded(r) : (r.isExcluded || r.isNotSung)) return;
      const sc = cleanSingleLineField(r.title || '');
      if (!sc) return;
      const ck = (typeof normalizeSongCrossKey === 'function' && normalizeSongCrossKey(sc)) || sc.normalize('NFKC').toLowerCase();
      if (ck) priorSongKeys.add(ck);
    });

    // 4) 全活動横断の共演者マップ（name -> { name, count, cats: Set }）＆ 初共演判定用の過去共演者集合
    const collabMap = new Map();
    const registerCollab = (rawNamesArr, catLabel) => {
      (rawNamesArr || []).forEach(rawN => {
        const n = cleanSingleLineField(rawN);
        if (isSelfPersonName(n)) return;
        if (!collabMap.has(n)) collabMap.set(n, { name: n, count: 0, cats: new Set() });
        const rec = collabMap.get(n);
        rec.count += 1;
        rec.cats.add(catLabel);
      });
    };

    effectiveStreams.forEach(g => {
      const ps = typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(g.primary) : splitPersonNames(g.primary.collab || '');
      registerCollab(ps, '配信');
    });
    fullVids.forEach(v => registerCollab(typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : splitPersonNames(v.vocal || ''), 'Full'));
    shortVids.forEach(v => registerCollab(typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : splitPersonNames(v.collab || ''), 'Short'));
    events.forEach(e => registerCollab(typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e) : splitPersonNames(e.collab || ''), 'イベント'));
    releases.forEach(rel => registerCollab(typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : [], 'Release'));
    ytVids.forEach(v => registerCollab(typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : splitPersonNames(v.collab || ''), 'YouTube'));
    // Setlist のコラボは配信（歌枠）やイベント（Live）と重複するため年度比較では集計しない

    const priorCollabs = new Set();
    const addPriorNames = (arr) => (arr || []).forEach(n => { const c = cleanSingleLineField(n); if (!isSelfPersonName(c)) priorCollabs.add(c); });
    (appData.streams || []).forEach(s => { if (s && Number(s.year) < y && !s.isError) addPriorNames(typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(s) : splitPersonNames(s.collab || '')); });
    (appData.fullVideos || []).forEach(v => { if (v && Number(v.year) < y && !(typeof isFullVideoExcluded === 'function' ? isFullVideoExcluded(v) : v.isExcluded)) addPriorNames(typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : splitPersonNames(v.vocal || '')); });
    (appData.shortVideos || []).forEach(v => { if (v && Number(v.year) < y && !v.isExcluded) addPriorNames(typeof getVideoCollabPartners === 'function' ? getVideoCollabPartners(v) : splitPersonNames(v.collab || '')); });
    (appData.events || []).forEach(e => { if (e && Number(e.year) < y && !e.isExcluded) addPriorNames(typeof getEventCollabPartners === 'function' ? getEventCollabPartners(e) : splitPersonNames(e.collab || '')); });
    (appData.releases || []).forEach(rel => { if (rel && Number(rel.year) < y && !rel.isExcluded) addPriorNames(typeof getReleaseCollabPartners === 'function' ? getReleaseCollabPartners(rel) : []); });
    (appData.youtubeVideos || []).forEach(v => { if (v && Number(v.year) < y && !v.isExcluded) addPriorNames(typeof getYoutubeCollabPartners === 'function' ? getYoutubeCollabPartners(v) : splitPersonNames(v.collab || '')); });

    return {
      year: y,
      capM,
      elapsedDays,
      rawStreams,
      effStreamCnt,
      totalStreamSec,
      avgStreamSec,
      streamsPerWeek,
      activeDaysCount,
      activeDayRate,
      multiActDaysCount,
      maxActsInOneDay,
      fullVids,
      shortVids,
      totalMainVideos,
      videoIntervalDays,
      fullIntervalDays,
      rawSetlist,
      validSetlist,
      hasSetlistRecord,
      singSessionCnt,
      avgSongsPerSingingStream,
      longestStream,
      bestStreakLen,
      bestStreakStart,
      bestStreakEnd,
      streakStreams,
      peakMonthIdx,
      peakMonthSec,
      peakMonthCount: peakMonthIdx >= 0 ? byMonthCount[peakMonthIdx] : 0,
      peakMonthDays: peakMonthIdx >= 0 ? byMonthDays[peakMonthIdx].size : 0,
      peakMonthStreams: peakMonthIdx >= 0 ? byMonthStreams[peakMonthIdx] : [],
      maxSongsSession,
      uniqueSongsMap,
      priorSongKeys,
      collabMap,
      priorCollabs,
      toMD
    };
  }

  function syncInsightModeButtonsUI() {
    if (!VALID_INSIGHT_MODES.includes(archiveInsightMode)) {
      archiveInsightMode = 'pace';
    }
    VALID_INSIGHT_MODES.forEach(m => {
      const btn = document.getElementById(`arcInsightBtn-${m}`);
      if (btn) btn.className = archiveInsightMode === m ? 'seg-sm-on' : 'seg-sm-off';
    });
  }

  function renderReconstructedArchiveInsightPanel() {
    syncInsightModeButtonsUI();
    const wrap = document.getElementById('archiveRecordDuelWrap');
    if (!wrap) return;

    const selA = document.getElementById('cmpYearA');
    const selB = document.getElementById('cmpYearB');
    const yA = Number(selA && selA.value);
    const yB = Number(selB && selB.value);
    if (!Number.isFinite(yA) || !Number.isFinite(yB) || yA < 2000 || yB < 2000) {
      return;
    }

    const effCutoff = (typeof fairCompareEnabled !== 'undefined' && fairCompareEnabled && typeof getEffectiveFairCompareCutoffMonth === 'function')
      ? (getEffectiveFairCompareCutoffMonth('archive') || 12)
      : 12;

    const stA = collectYearAnalytics(yA, effCutoff);
    const stB = collectYearAnalytics(yB, effCutoff);
    _insightDrillStore = { stA, stB, yA, yB, effCutoff };

    const spanBadgeHtml = effCutoff < 12
      ? `<span class="px-1.5 py-0.5 rounded-[2px] bg-purple-50 text-purple-700 font-mono text-[10px] font-bold">1〜${effCutoff}月 同月時点</span>`
      : `<span class="text-[10.5px] font-bold text-slate-400">vs</span>`;

    const headerBarHtml = `
      <div class="flex items-center justify-between gap-2 pb-1.5 sec-divider-b text-xs">
        <span class="font-bold text-rose-600">${yA}年</span>
        ${spanBadgeHtml}
        <span class="font-bold text-sky-600">${yB}年</span>
      </div>`;

    // -----------------------------------------------------------------------
    // モード1：密度・テンポ（合計値と重複しない比率・平均・間隔の比較）
    // -----------------------------------------------------------------------
    if (archiveInsightMode === 'pace') {
      const rateDiff = stA.activeDayRate - stB.activeDayRate;
      const freqA = stA.activeDaysCount > 0 ? `${(stA.elapsedDays / stA.activeDaysCount).toFixed(1)}日に1日` : '-';
      const freqB = stB.activeDaysCount > 0 ? `${(stB.elapsedDays / stB.activeDaysCount).toFixed(1)}日に1日` : '-';

      const avgSecDiff = stA.avgStreamSec - stB.avgStreamSec;
      const absSecDiff = Math.round(Math.abs(avgSecDiff));
      const secDiffSign = avgSecDiff > 0 ? '+' : '-';
      const secDiffTxt = absSecDiff >= 3600
        ? `${secDiffSign}${Math.floor(absSecDiff / 3600)}h${String(Math.floor((absSecDiff % 3600) / 60)).padStart(2, '0')}m`
        : `${secDiffSign}${Math.floor(absSecDiff / 60)}m${String(absSecDiff % 60).padStart(2, '0')}s`;

      let vidDiffHtml = '<span class="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold cmp-diff-even">-</span>';
      if (stA.videoIntervalDays !== null && stB.videoIntervalDays !== null) {
        const ivDiff = stA.videoIntervalDays - stB.videoIntervalDays;
        const ivTxt = ivDiff < 0 ? `${Math.abs(ivDiff).toFixed(1)}日短縮` : `+${ivDiff.toFixed(1)}日`;
        vidDiffHtml = renderDiffPillHtml(ivDiff, ivTxt, false, 0.08);
      }

      let singDiffHtml = '<span class="inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold cmp-diff-even">-</span>';
      if (stA.avgSongsPerSingingStream !== null && stB.avgSongsPerSingingStream !== null) {
        const sgDiff = stA.avgSongsPerSingingStream - stB.avgSongsPerSingingStream;
        singDiffHtml = renderDiffPillHtml(sgDiff, `${sgDiff > 0 ? '+' : ''}${sgDiff.toFixed(1)}曲`, true, 0.08);
      }

      const multiRateA = stA.activeDaysCount > 0 ? ((stA.multiActDaysCount / stA.activeDaysCount) * 100).toFixed(0) : '0';
      const multiRateB = stB.activeDaysCount > 0 ? ((stB.multiActDaysCount / stB.activeDaysCount) * 100).toFixed(0) : '0';
      const multiDiff = stA.multiActDaysCount - stB.multiActDaysCount;

      const rows = [
        {
          label: '稼働日カバー率',
          valA: `${stA.activeDayRate.toFixed(1)}%`,
          subA: `${stA.activeDaysCount}日 (${freqA})`,
          valB: `${stB.activeDayRate.toFixed(1)}%`,
          subB: `${stB.activeDaysCount}日 (${freqB})`,
          diffHtml: renderDiffPillHtml(rateDiff, `${rateDiff > 0 ? '+' : ''}${rateDiff.toFixed(1)}pt`, true, 0.08),
          actA: "openArcInsightDrill('all_streams', 'A')",
          actB: "openArcInsightDrill('all_streams', 'B')"
        },
        {
          label: '1枠平均配信時間',
          valA: stA.effStreamCnt > 0 ? formatSecToHMS(stA.avgStreamSec) : '-',
          subA: `週平均 ${stA.streamsPerWeek.toFixed(1)}枠`,
          valB: stB.effStreamCnt > 0 ? formatSecToHMS(stB.avgStreamSec) : '-',
          subB: `週平均 ${stB.streamsPerWeek.toFixed(1)}枠`,
          diffHtml: (stA.effStreamCnt > 0 && stB.effStreamCnt > 0) ? renderDiffPillHtml(avgSecDiff, secDiffTxt, true, 30) : '<span class="cmp-diff-even px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold">-</span>',
          actA: "openArcInsightDrill('all_streams', 'A')",
          actB: "openArcInsightDrill('all_streams', 'B')"
        },
        {
          label: '歌枠1回あたり曲数',
          valA: stA.avgSongsPerSingingStream !== null ? `${stA.avgSongsPerSingingStream.toFixed(1)}曲/枠` : (stA.hasSetlistRecord ? '-' : '未記録'),
          subA: stA.singSessionCnt > 0 ? `歌枠セトリ ${stA.singSessionCnt}枠` : '対象枠なし',
          valB: stB.avgSongsPerSingingStream !== null ? `${stB.avgSongsPerSingingStream.toFixed(1)}曲/枠` : (stB.hasSetlistRecord ? '-' : '未記録'),
          subB: stB.singSessionCnt > 0 ? `歌枠セトリ ${stB.singSessionCnt}枠` : '対象枠なし',
          diffHtml: singDiffHtml,
          actA: stA.singSessionCnt > 0 ? "openArcInsightDrill('sing_sessions', 'A')" : '',
          actB: stB.singSessionCnt > 0 ? "openArcInsightDrill('sing_sessions', 'B')" : ''
        },
        {
          label: '動画投稿テンポ',
          valA: stA.videoIntervalDays !== null ? `${stA.videoIntervalDays.toFixed(1)}日に1本` : '投稿なし',
          subA: stA.fullIntervalDays !== null ? `Full: ${stA.fullIntervalDays.toFixed(1)}日おき` : 'Full: 0本',
          valB: stB.videoIntervalDays !== null ? `${stB.videoIntervalDays.toFixed(1)}日に1本` : '投稿なし',
          subB: stB.fullIntervalDays !== null ? `Full: ${stB.fullIntervalDays.toFixed(1)}日おき` : 'Full: 0本',
          diffHtml: vidDiffHtml,
          actA: "openArcInsightDrill('videos', 'A')",
          actB: "openArcInsightDrill('videos', 'B')"
        },
        {
          label: 'マルチ稼働日 (1日2件+)',
          valA: `${stA.multiActDaysCount}日`,
          subA: `稼働日の${multiRateA}% (最大${stA.maxActsInOneDay}件)`,
          valB: `${stB.multiActDaysCount}日`,
          subB: `稼働日の${multiRateB}% (最大${stB.maxActsInOneDay}件)`,
          diffHtml: renderDiffPillHtml(multiDiff, `${multiDiff > 0 ? '+' : ''}${multiDiff}日`, true, 0.4),
          actA: '',
          actB: ''
        }
      ];

      wrap.innerHTML = `${headerBarHtml}
        <div class="pt-0.5">
          ${rows.map(r => `
            <div class="arc-ins-row grid grid-cols-12 items-center gap-1">
              <div class="col-span-4 min-w-0">
                ${r.actA
                  ? `<button type="button" onclick="${r.actA}" class="arc-ins-side-btn text-left w-full cursor-pointer">
                      <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valA)}</div>
                      <div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(r.subA)}</div>
                    </button>`
                  : `<div>
                      <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valA)}</div>
                      <div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(r.subA)}</div>
                    </div>`}
              </div>
              <div class="col-span-4 text-center flex flex-col items-center justify-center gap-0.5">
                <span class="text-[10.5px] font-bold text-slate-500 leading-tight">${escapeHtml(r.label)}</span>
                ${r.diffHtml}
              </div>
              <div class="col-span-4 min-w-0 text-right">
                ${r.actB
                  ? `<button type="button" onclick="${r.actB}" class="arc-ins-side-btn text-right w-full cursor-pointer">
                      <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valB)}</div>
                      <div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(r.subB)}</div>
                    </button>`
                  : `<div>
                      <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valB)}</div>
                      <div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(r.subB)}</div>
                    </div>`}
              </div>
            </div>
          `).join('')}
        </div>`;
      return;
    }

    // -----------------------------------------------------------------------
    // モード2：ピーク・継続（単発最高記録・ストリーク・集中月の比較）
    // -----------------------------------------------------------------------
    if (archiveInsightMode === 'records') {
      const fmtLongestSub = (st) => {
        if (!st.longestStream) return '記録なし';
        const p = st.longestStream.primary;
        return `${st.toMD(p.month, p.day)} ${cleanSingleLineField(p.title || '')}`;
      };
      const fmtStreakSub = (st) => {
        if (!st.bestStreakLen) return '記録なし';
        const sMD = st.bestStreakStart.slice(5).replace('-', '/');
        const eMD = st.bestStreakEnd.slice(5).replace('-', '/');
        return sMD === eMD ? `${sMD} (${st.streakStreams.length}枠)` : `${sMD}〜${eMD} (${st.streakStreams.length}枠)`;
      };

      const longDiffSec = (stA.longestStream ? stA.longestStream.totalSec : 0) - (stB.longestStream ? stB.longestStream.totalSec : 0);
      const longDiffAbsMin = Math.round(Math.abs(longDiffSec) / 60);
      const longDiffSign = longDiffSec > 0 ? '+' : '-';
      const longDiffTxt = longDiffAbsMin >= 60
        ? `${longDiffSign}${Math.floor(longDiffAbsMin / 60)}h${String(longDiffAbsMin % 60).padStart(2, '0')}m`
        : `${longDiffSign}${longDiffAbsMin}m`;

      const streakDiff = stA.bestStreakLen - stB.bestStreakLen;
      const peakHrA = stA.peakMonthSec / 3600;
      const peakHrB = stB.peakMonthSec / 3600;
      const peakHrDiff = peakHrA - peakHrB;

      const maxSongCntA = stA.maxSongsSession ? stA.maxSongsSession.rows.length : 0;
      const maxSongCntB = stB.maxSongsSession ? stB.maxSongsSession.rows.length : 0;
      const maxSongDiff = maxSongCntA - maxSongCntB;

      const peakRows = [
        {
          label: '最長配信枠',
          valA: stA.longestStream ? formatSecToHMJP(stA.longestStream.totalSec) : '-',
          subA: fmtLongestSub(stA),
          valB: stB.longestStream ? formatSecToHMJP(stB.longestStream.totalSec) : '-',
          subB: fmtLongestSub(stB),
          diffHtml: (stA.longestStream && stB.longestStream) ? renderDiffPillHtml(longDiffSec, longDiffTxt, true, 60) : '<span class="cmp-diff-even px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold">-</span>',
          actA: stA.longestStream ? "openArcInsightDrill('longest_stream', 'A')" : '',
          actB: stB.longestStream ? "openArcInsightDrill('longest_stream', 'B')" : ''
        },
        {
          label: '最長連続配信',
          valA: stA.bestStreakLen > 0 ? `${stA.bestStreakLen}日連続` : '-',
          subA: fmtStreakSub(stA),
          valB: stB.bestStreakLen > 0 ? `${stB.bestStreakLen}日連続` : '-',
          subB: fmtStreakSub(stB),
          diffHtml: renderDiffPillHtml(streakDiff, `${streakDiff > 0 ? '+' : ''}${streakDiff}日`, true, 0.4),
          actA: stA.bestStreakLen > 0 ? "openArcInsightDrill('streak', 'A')" : '',
          actB: stB.bestStreakLen > 0 ? "openArcInsightDrill('streak', 'B')" : ''
        },
        {
          label: '月間ピーク配信量',
          valA: stA.peakMonthIdx >= 0 ? `${stA.peakMonthIdx + 1}月 (${peakHrA.toFixed(1)}h)` : '-',
          subA: stA.peakMonthIdx >= 0 ? `月間 ${stA.peakMonthCount}枠 · ${stA.peakMonthDays}日稼働` : '記録なし',
          valB: stB.peakMonthIdx >= 0 ? `${stB.peakMonthIdx + 1}月 (${peakHrB.toFixed(1)}h)` : '-',
          subB: stB.peakMonthIdx >= 0 ? `月間 ${stB.peakMonthCount}枠 · ${stB.peakMonthDays}日稼働` : '記録なし',
          diffHtml: (stA.peakMonthIdx >= 0 && stB.peakMonthIdx >= 0) ? renderDiffPillHtml(peakHrDiff, `${peakHrDiff > 0 ? '+' : ''}${peakHrDiff.toFixed(1)}h`, true, 0.08) : '<span class="cmp-diff-even px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold">-</span>',
          actA: stA.peakMonthIdx >= 0 ? "openArcInsightDrill('peak_month', 'A')" : '',
          actB: stB.peakMonthIdx >= 0 ? "openArcInsightDrill('peak_month', 'B')" : ''
        },
        {
          label: '1枠の最多歌唱曲数',
          valA: stA.maxSongsSession ? `${maxSongCntA}曲` : (stA.hasSetlistRecord ? '-' : '未記録'),
          subA: stA.maxSongsSession ? `${stA.toMD(stA.maxSongsSession.month, stA.maxSongsSession.day)} ${stA.maxSongsSession.title}` : 'セトリ記録なし',
          valB: stB.maxSongsSession ? `${maxSongCntB}曲` : (stB.hasSetlistRecord ? '-' : '未記録'),
          subB: stB.maxSongsSession ? `${stB.toMD(stB.maxSongsSession.month, stB.maxSongsSession.day)} ${stB.maxSongsSession.title}` : 'セトリ記録なし',
          diffHtml: (stA.maxSongsSession && stB.maxSongsSession) ? renderDiffPillHtml(maxSongDiff, `${maxSongDiff > 0 ? '+' : ''}${maxSongDiff}曲`, true, 0.4) : '<span class="cmp-diff-even px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-bold">-</span>',
          actA: stA.maxSongsSession ? "openArcInsightDrill('max_songs_session', 'A')" : '',
          actB: stB.maxSongsSession ? "openArcInsightDrill('max_songs_session', 'B')" : ''
        }
      ];

      wrap.innerHTML = `${headerBarHtml}
        <div class="pt-0.5">
          ${peakRows.map(r => `
            <div class="arc-ins-row grid grid-cols-12 items-center gap-1">
              <div class="col-span-4 min-w-0">
                <button type="button" ${r.actA ? `onclick="${r.actA}"` : 'disabled'} class="arc-ins-side-btn text-left w-full ${r.actA ? 'cursor-pointer' : 'cursor-default'}">
                  <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valA)}</div>
                  <div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(r.subA)}">${escapeHtml(r.subA)}</div>
                </button>
              </div>
              <div class="col-span-4 text-center flex flex-col items-center justify-center gap-0.5">
                <span class="text-[10.5px] font-bold text-slate-500 leading-tight">${escapeHtml(r.label)}</span>
                ${r.diffHtml}
              </div>
              <div class="col-span-4 min-w-0 text-right">
                <button type="button" ${r.actB ? `onclick="${r.actB}"` : 'disabled'} class="arc-ins-side-btn text-right w-full ${r.actB ? 'cursor-pointer' : 'cursor-default'}">
                  <div class="text-xs sm:text-[13px] font-bold font-mono text-slate-900 leading-tight">${escapeHtml(r.valB)}</div>
                  <div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(r.subB)}">${escapeHtml(r.subB)}</div>
                </button>
              </div>
            </div>
          `).join('')}
        </div>`;
      return;
    }

    // -----------------------------------------------------------------------
    // モード3：新規・定着（レパートリー＆共演者の初登場・定番重なり）
    // -----------------------------------------------------------------------
    const songsOnlyA = [];
    const songsShared = [];
    const songsOnlyB = [];
    let debutCntA = 0;
    let debutCntB = 0;

    stA.uniqueSongsMap.forEach((v, k) => {
      if (!stA.priorSongKeys.has(k)) debutCntA += 1;
      if (stB.uniqueSongsMap.has(k)) {
        songsShared.push([...v.rows, ...stB.uniqueSongsMap.get(k).rows]);
      } else {
        songsOnlyA.push(...v.rows);
      }
    });
    stB.uniqueSongsMap.forEach((v, k) => {
      if (!stB.priorSongKeys.has(k)) debutCntB += 1;
      if (!stA.uniqueSongsMap.has(k)) {
        songsOnlyB.push(...v.rows);
      }
    });

    const cntSongOnlyA = Array.from(stA.uniqueSongsMap.keys()).filter(k => !stB.uniqueSongsMap.has(k)).length;
    const cntSongShared = songsShared.length;
    const cntSongOnlyB = Array.from(stB.uniqueSongsMap.keys()).filter(k => !stA.uniqueSongsMap.has(k)).length;
    const unionSongs = cntSongOnlyA + cntSongShared + cntSongOnlyB;
    const songOverlapPct = unionSongs > 0 ? Math.round((cntSongShared / unionSongs) * 100) : 0;

    const collabOnlyA = [];
    const collabShared = [];
    const collabOnlyB = [];
    let firstCollabCntA = 0;
    let firstCollabCntB = 0;

    stA.collabMap.forEach((recA, name) => {
      if (!stA.priorCollabs.has(name)) firstCollabCntA += 1;
      if (stB.collabMap.has(name)) {
        const recB = stB.collabMap.get(name);
        collabShared.push({ name, cntA: recA.count, cntB: recB.count, cats: new Set([...recA.cats, ...recB.cats]) });
      } else {
        collabOnlyA.push({ name, cntA: recA.count, cntB: 0, isDebut: !stA.priorCollabs.has(name), cats: recA.cats });
      }
    });
    stB.collabMap.forEach((recB, name) => {
      if (!stB.priorCollabs.has(name)) firstCollabCntB += 1;
      if (!stA.collabMap.has(name)) {
        collabOnlyB.push({ name, cntA: 0, cntB: recB.count, isDebut: !stB.priorCollabs.has(name), cats: recB.cats });
      }
    });

    collabOnlyA.sort((a, b) => b.cntA - a.cntA || a.name.localeCompare(b.name, 'ja'));
    collabShared.sort((a, b) => (b.cntA + b.cntB) - (a.cntA + a.cntB) || a.name.localeCompare(b.name, 'ja'));
    collabOnlyB.sort((a, b) => b.cntB - a.cntB || a.name.localeCompare(b.name, 'ja'));

    _insightDrillStore.songsRows = { onlyA: songsOnlyA, shared: songsShared.flat(), onlyB: songsOnlyB };
    _insightDrillStore.collabs = { onlyA: collabOnlyA, shared: collabShared, onlyB: collabOnlyB };

    const unrecNoteHtml = (!stA.hasSetlistRecord || !stB.hasSetlistRecord)
      ? `<div class="mt-1 px-2 py-1 rounded-[3px] arc-unrec-note text-[10.5px]">※ ${!stA.hasSetlistRecord && !stB.hasSetlistRecord ? '両年とも' : (!stA.hasSetlistRecord ? `${yA}年は` : `${yB}年は`)}セットリスト未記録のため曲比較は参考値です</div>`
      : '';

    const previewNames = (arr) => arr.length ? arr.slice(0, 2).map(x => x.name).join('・') + (arr.length > 2 ? ' ほか' : '') : '該当なし';

    wrap.innerHTML = `${headerBarHtml}
      <div class="space-y-3 pt-2">
        <!-- 1) 歌唱レパートリーの新規開拓と定番曲 -->
        <div>
          <div class="flex items-center justify-between text-[11px] mb-1.5">
            <span class="font-bold text-slate-700">歌唱レパートリー（初披露・定番の重なり）</span>
            <span class="font-mono text-[10px] text-slate-400">初披露 ${yA}:${debutCntA}曲 / ${yB}:${debutCntB}曲</span>
          </div>
          <div class="grid grid-cols-3 gap-2 text-center">
            <button type="button" ${cntSongOnlyA > 0 ? `onclick="openArcInsightDrill('songs_onlyA', 'A')"` : 'disabled'} class="arc-overlap-card arc-overlap-a ${cntSongOnlyA > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-rose-600">${yA}のみ歌唱</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${cntSongOnlyA}<span class="text-[10px] font-sans ml-0.5">曲</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5">計${stA.uniqueSongsMap.size}曲中</div>
            </button>
            <button type="button" ${cntSongShared > 0 ? `onclick="openArcInsightDrill('songs_shared', 'AB')"` : 'disabled'} class="arc-overlap-card arc-overlap-shared ${cntSongShared > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-purple-700">両年とも歌唱</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${cntSongShared}<span class="text-[10px] font-sans ml-0.5">曲</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5">共通率 ${songOverlapPct}%</div>
            </button>
            <button type="button" ${cntSongOnlyB > 0 ? `onclick="openArcInsightDrill('songs_onlyB', 'B')"` : 'disabled'} class="arc-overlap-card arc-overlap-b ${cntSongOnlyB > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-sky-600">${yB}のみ歌唱</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${cntSongOnlyB}<span class="text-[10px] font-sans ml-0.5">曲</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5">計${stB.uniqueSongsMap.size}曲中</div>
            </button>
          </div>
          ${unrecNoteHtml}
        </div>

        <!-- 2) 全活動横断コラボ・共演相手の新規と継続 -->
        <div>
          <div class="flex items-center justify-between text-[11px] mb-1.5">
            <span class="font-bold text-slate-700">コラボ・共演相手（全活動横断）</span>
            <span class="font-mono text-[10px] text-slate-400">初共演 ${yA}:${firstCollabCntA}名 / ${yB}:${firstCollabCntB}名</span>
          </div>
          <div class="grid grid-cols-3 gap-2 text-center">
            <button type="button" ${collabOnlyA.length > 0 ? `onclick="openArcInsightDrill('collab_onlyA', 'A')"` : 'disabled'} class="arc-overlap-card arc-overlap-a ${collabOnlyA.length > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-rose-600">${yA}のみ共演</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${collabOnlyA.length}<span class="text-[10px] font-sans ml-0.5">名</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5" title="${escapeHtml(previewNames(collabOnlyA))}">${escapeHtml(previewNames(collabOnlyA))}</div>
            </button>
            <button type="button" ${collabShared.length > 0 ? `onclick="openArcInsightDrill('collab_shared', 'AB')"` : 'disabled'} class="arc-overlap-card arc-overlap-shared ${collabShared.length > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-purple-700">両年とも共演</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${collabShared.length}<span class="text-[10px] font-sans ml-0.5">名</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5" title="${escapeHtml(previewNames(collabShared))}">${escapeHtml(previewNames(collabShared))}</div>
            </button>
            <button type="button" ${collabOnlyB.length > 0 ? `onclick="openArcInsightDrill('collab_onlyB', 'B')"` : 'disabled'} class="arc-overlap-card arc-overlap-b ${collabOnlyB.length > 0 ? 'cursor-pointer' : 'opacity-60 cursor-default'}">
              <div class="text-[10px] font-bold text-sky-600">${yB}のみ共演</div>
              <div class="text-sm sm:text-base font-bold font-mono text-slate-900 mt-0.5">${collabOnlyB.length}<span class="text-[10px] font-sans ml-0.5">名</span></div>
              <div class="text-[9.5px] text-slate-500 truncate mt-0.5" title="${escapeHtml(previewNames(collabOnlyB))}">${escapeHtml(previewNames(collabOnlyB))}</div>
            </button>
          </div>
        </div>

      </div>`;
  }

  window.openArcInsightDrill = function (kind, side) {
    const ctx = _insightDrillStore;
    if (!ctx || !ctx.stA || !ctx.stB) return;
    const st = side === 'B' ? ctx.stB : ctx.stA;
    const yr = side === 'B' ? ctx.yB : ctx.yA;
    const spanTxt = ctx.effCutoff < 12 ? ` (1〜${ctx.effCutoff}月)` : '';

    if (kind === 'all_streams' && typeof showStreamDetailModal === 'function') {
      showStreamDetailModal(`${yr}年${spanTxt} 配信一覧`, st.rawStreams);
    } else if (kind === 'videos' && typeof showVideoDetailModal === 'function') {
      const combined = [...st.fullVids, ...st.shortVids];
      showVideoDetailModal(`${yr}年${spanTxt} 投稿動画（Full / Short）`, combined, 'all');
    } else if (kind === 'sing_sessions' && typeof showSetlistSessionsDetailModal === 'function') {
      const streamRows = st.validSetlist.filter(r =>
        typeof matchesSetlistScope === 'function' ? matchesSetlistScope(r, 'stream') : !/live|ライブ/i.test(r.type || '')
      );
      showSetlistSessionsDetailModal(`${yr}年${spanTxt} 歌枠セットリスト枠`, streamRows);
    } else if (kind === 'longest_stream' && st.longestStream) {
      if (st.longestStream.members.length > 1 && typeof showStreamDetailModal === 'function') {
        showStreamDetailModal(`${yr}年 最長配信枠（連結 ${st.longestStream.members.length}枠）`, st.longestStream.members);
      } else if (typeof openSingleStreamModal === 'function') {
        openSingleStreamModal(st.longestStream.primary._uid);
      }
    } else if (kind === 'streak' && st.streakStreams.length && typeof showStreamDetailModal === 'function') {
      showStreamDetailModal(`${yr}年 最長連続配信（${st.bestStreakLen}日連続）`, st.streakStreams);
    } else if (kind === 'peak_month' && st.peakMonthStreams.length && typeof showStreamDetailModal === 'function') {
      showStreamDetailModal(`${yr}年${st.peakMonthIdx + 1}月 ピーク稼働配信`, st.peakMonthStreams);
    } else if (kind === 'max_songs_session' && st.maxSongsSession && typeof showSetlistDetailModal === 'function') {
      showSetlistDetailModal(`${st.maxSongsSession.dateOnly} ${st.maxSongsSession.title}`, st.maxSongsSession.rows, { isSingleSession: true });
    } else if ((kind === 'songs_onlyA' || kind === 'songs_shared' || kind === 'songs_onlyB') && typeof showUniqueSongsDetailModal === 'function') {
      const sr = ctx.songsRows || {};
      if (kind === 'songs_onlyA') {
        showUniqueSongsDetailModal(`${ctx.yA}年${spanTxt}のみ歌唱した楽曲`, sr.onlyA || []);
      } else if (kind === 'songs_onlyB') {
        showUniqueSongsDetailModal(`${ctx.yB}年${spanTxt}のみ歌唱した楽曲`, sr.onlyB || []);
      } else {
        showUniqueSongsDetailModal(`${ctx.yA}年・${ctx.yB}年 両年とも歌唱した定番曲`, sr.shared || [], {
          compareSides: { labelA: `${ctx.yA}年`, labelB: `${ctx.yB}年`, yearsA: [ctx.yA], yearsB: [ctx.yB] }
        });
      }
    } else if ((kind === 'collab_onlyA' || kind === 'collab_shared' || kind === 'collab_onlyB') && typeof openDetailModal === 'function') {
      const cb = ctx.collabs || {};
      const list = kind === 'collab_onlyA' ? (cb.onlyA || []) : (kind === 'collab_onlyB' ? (cb.onlyB || []) : (cb.shared || []));
      const modalTitle = kind === 'collab_onlyA'
        ? `${ctx.yA}年${spanTxt}のみ共演した相手`
        : (kind === 'collab_onlyB' ? `${ctx.yB}年${spanTxt}のみ共演した相手` : `${ctx.yA}年・${ctx.yB}年 両年とも共演した相手`);
      const html = `<div class="sec-table-wrap overflow-x-auto custom-scroll">
        <table class="detail-modal-table w-full text-left">
          <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
            <tr>
              <th class="py-1.5 px-2.5">コラボ・共演相手</th>
              <th class="py-1.5 px-2.5 text-center">${ctx.yA}年</th>
              <th class="py-1.5 px-2.5 text-center">${ctx.yB}年</th>
              <th class="py-1.5 px-2.5">共演カテゴリ</th>
              <th class="py-1.5 px-2.5 text-right">カルテ</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${list.map(it => `<tr onclick="closeDetailModal(); jumpExplorerToCollab('${escapeJsAttr(it.name)}')" class="hover:bg-purple-50/40 cursor-pointer">
              <td class="py-1.5 px-2.5 font-bold text-slate-800 whitespace-nowrap">
                ${escapeHtml(it.name)}
                ${it.isDebut ? '<span class="ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-amber-50 text-amber-700 border border-amber-200/80 text-[9.5px] font-bold">初共演</span>' : ''}
              </td>
              <td class="py-1.5 px-2.5 text-center font-mono font-bold text-rose-600">${it.cntA ? `${it.cntA}件` : '-'}</td>
              <td class="py-1.5 px-2.5 text-center font-mono font-bold text-sky-600">${it.cntB ? `${it.cntB}件` : '-'}</td>
              <td class="py-1.5 px-2.5 text-slate-500 text-[11px] whitespace-nowrap">${escapeHtml(Array.from(it.cats || []).join(' · '))}</td>
              <td class="py-1.5 px-2.5 text-right font-bold text-purple-700 text-[11px] whitespace-nowrap">コラボカルテ ▸</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
      openDetailModal(modalTitle, `${list.length}名`, html);
    }
  };

  function attachArchiveEnhancementHooks() {
    window.setArchiveInsightMode = function (mode) {
      archiveInsightMode = VALID_INSIGHT_MODES.includes(mode) ? mode : 'pace';
      renderReconstructedArchiveInsightPanel();
    };

    ['renderArchiveSection', 'onArchiveYearPairChange', 'toggleFairCompareMode', 'setFairCompareMonth'].forEach(fnName => {
      if (typeof window[fnName] === 'function' && !window[fnName].__v165ArcHooked) {
        const orig = window[fnName];
        const wrapped = function () {
          const res = orig.apply(this, arguments);
          try {
            normalizeYearlySummaryTableFit();
            renderReconstructedArchiveInsightPanel();
          } catch (e) {
            console.warn('Archive v165 hook error:', e);
          }
          return res;
        };
        wrapped.__v165ArcHooked = true;
        window[fnName] = wrapped;
      }
    });

    try {
      normalizeYearlySummaryTableFit();
      renderReconstructedArchiveInsightPanel();
    } catch (e) {}
  }

  attachArchiveEnhancementHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachArchiveEnhancementHooks, { once: true });
  }
})();

// =========================================================================
// 年度比較・歴代推移のKPI順整列 ＆ コラボ集計からのSetlist重複除外 (v172)
// - Setlist（歌枠・LIVE）のコラボは配信やイベント(Live)と重複するため、年度比較・歴代推移のコラボから除外
// - 活動バランス(レーダーチャート)の軸順もKPI順（配信時間→歌唱曲数→イベント→Full動画→Short動画→コラボ）に統一
// =========================================================================
(function bindArchiveKpiOrderAndNoSetlistCollab() {
  const KPI_METRIC_KEY_ORDER = ['hours', 'songs', 'events', 'full', 'short', 'collab'];
  const ARCHIVE_CHART_CANVAS_IDS = new Set([
    'chartArchiveRadar',
    'chartArchiveCompare',
    'chartStyleComparePair',
    'chartStyleYearlyTrend'
  ]);

  let _maskDepth = 0;
  let _savedRealSetlist = null;

  function reorderArchiveMetricMetaKeysInPlace() {
    if (typeof ARCHIVE_METRIC_META !== 'object' || !ARCHIVE_METRIC_META) return;
    const curKeys = Object.keys(ARCHIVE_METRIC_META);
    const ordered = [
      ...KPI_METRIC_KEY_ORDER.filter(k => Object.prototype.hasOwnProperty.call(ARCHIVE_METRIC_META, k)),
      ...curKeys.filter(k => !KPI_METRIC_KEY_ORDER.includes(k))
    ];
    const changed = ordered.some((k, idx) => curKeys[idx] !== k);
    if (!changed) return;
    const snap = {};
    ordered.forEach(k => {
      snap[k] = ARCHIVE_METRIC_META[k];
      delete ARCHIVE_METRIC_META[k];
    });
    ordered.forEach(k => {
      ARCHIVE_METRIC_META[k] = snap[k];
    });
  }

  function runWithSetlistCollabCleared(fn, thisArg, args) {
    if (typeof appData === 'undefined' || !appData || !Array.isArray(appData.setlist)) {
      return fn.apply(thisArg, args);
    }
    if (_maskDepth === 0) {
      _savedRealSetlist = appData.setlist;
      // 歌唱曲数（曲数・形態・フル/ワンコーラス）は完全に保ったまま、collab のみ空にしてコラボ重複集計を防止
      appData.setlist = _savedRealSetlist.map(r => (r && r.collab) ? { ...r, collab: '' } : r);
    }
    _maskDepth += 1;
    try {
      return fn.apply(thisArg, args);
    } finally {
      _maskDepth -= 1;
      if (_maskDepth === 0 && _savedRealSetlist) {
        appData.setlist = _savedRealSetlist;
        _savedRealSetlist = null;
      }
    }
  }

  function wrapFnWithNoSetlistCollab(fnName) {
    if (typeof window[fnName] !== 'function' || window[fnName].__v172NoSlCollabWrapped) return;
    const orig = window[fnName];
    const wrapped = function () {
      reorderArchiveMetricMetaKeysInPlace();
      return runWithSetlistCollabCleared(orig, this, arguments);
    };
    wrapped.__v172NoSlCollabWrapped = true;
    // 既存のカスタムフラグを引き継ぐ
    Object.keys(orig).forEach(k => {
      if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
    });
    window[fnName] = wrapped;
  }

  function discoverAndWrapArchiveCollabGlobals() {
    reorderArchiveMetricMetaKeysInPlace();

    // 1) archive.js の主要公開エントリ関数をラップ
    [
      'renderArchiveSection',
      'selectArchiveCategory',
      'setArchiveCompareMode',
      'setStyleShiftMode',
      'setStyleShiftUnitMode',
      'setRadarScaleMode',
      'onArchiveYearPairChange'
    ].forEach(wrapFnWithNoSetlistCollab);

    // 2) archive.js 内のコラボ収集・コラボ詳細モーダル描画・モーダル内ソート関数を自動検出してラップ
    //    （「コラボ・共演一覧」「イベント共演」等を含み、インデックス(explorer)ではないトップレベル関数）
    let propNames = [];
    try {
      propNames = Object.getOwnPropertyNames(window);
    } catch (e) {
      propNames = Object.keys(window);
    }

    propNames.forEach(name => {
      if (!name || /^(?:webkit|moz|ms|on[a-z])/.test(name)) return;
      if (/Explorer|QuickSearch|CalExp|AutoCal|Wrapped|CreateModal|EditModal|Finder/i.test(name)) return;
      let val;
      try { val = window[name]; } catch (e) { return; }
      if (typeof val !== 'function' || val.__v172NoSlCollabWrapped) return;

      let src = '';
      try { src = Function.prototype.toString.call(val); } catch (e) { return; }
      if (!src || src.includes('[native code]') || src.includes('__v172NoSlCollabWrapped')) return;
      if (src.includes('expDetailPane') || src.includes('explorerCollabFilter') || src.includes('bindArchiveKpiOrderAndNoSetlistCollab')) return;

      const isArchiveCollabFn =
        src.includes('コラボ・共演一覧') ||
        src.includes('イベント共演') ||
        (src.includes('歌枠・LIVE') && (src.includes('appData.setlist') || src.includes('コラボ歌唱') || src.includes('detailModal')));

      if (isArchiveCollabFn) {
        wrapFnWithNoSetlistCollab(name);
      } else if (
        // 歌唱曲数（songs）専用のスタイル内訳描画関数が別関数として存在し、ソロ/コラボ歌唱内訳を描画する場合は本来のsetlistを参照可能にする
        /Style/i.test(name) &&
        (src.includes('chartStyleComparePair') || src.includes('chartStyleYearlyTrend')) &&
        !val.__v172SongsStyleRestorer
      ) {
        const origStyleFn = val;
        const styleRestorer = function () {
          const isSongsCollabSub =
            typeof archiveSelectedMetric !== 'undefined' &&
            archiveSelectedMetric === 'songs' &&
            typeof styleShiftMode !== 'undefined' &&
            /collab|コラボ|solo|ソロ/i.test(String(styleShiftMode || ''));
          if (isSongsCollabSub && _maskDepth > 0 && _savedRealSetlist) {
            const curMasked = appData.setlist;
            appData.setlist = _savedRealSetlist;
            try {
              return origStyleFn.apply(this, arguments);
            } finally {
              appData.setlist = curMasked;
            }
          }
          return origStyleFn.apply(this, arguments);
        };
        styleRestorer.__v172SongsStyleRestorer = true;
        window[name] = styleRestorer;
      }
    });
  }

  function getRadarLabelKpiRank(rawLabel) {
    const s = String(Array.isArray(rawLabel) ? rawLabel.join(' ') : (rawLabel || '')).replace(/\s+/g, '');
    if (/配信時間|配信/.test(s)) return 0;
    if (/歌唱曲数|歌枠|セットリスト/.test(s)) return 1;
    if (/イベント/.test(s)) return 2;
    if (/Full/i.test(s)) return 3;
    if (/Short/i.test(s)) return 4;
    if (/コラボ/.test(s)) return 5;
    return 99;
  }

  function permuteRadarChartToKpiOrder(config) {
    if (!config || !config.data || !Array.isArray(config.data.labels)) return;
    const labels = config.data.labels;
    const n = labels.length;
    if (n < 5) return;

    const perm = labels
      .map((lbl, oldIdx) => ({ oldIdx, rank: getRadarLabelKpiRank(lbl) }))
      .sort((a, b) => (a.rank - b.rank) || (a.oldIdx - b.oldIdx))
      .map(x => x.oldIdx);

    const isMoved = perm.some((oldIdx, newIdx) => oldIdx !== newIdx);
    if (!isMoved) return;

    config.data.labels = perm.map(i => labels[i]);
    (config.data.datasets || []).forEach(ds => {
      if (!ds || typeof ds !== 'object') return;
      Object.keys(ds).forEach(prop => {
        if (Array.isArray(ds[prop]) && ds[prop].length === n) {
          const origArr = ds[prop];
          ds[prop] = perm.map(i => origArr[i]);
        }
      });
    });

    if (config.options && typeof config.options.onClick === 'function' && !config.options.onClick.__v172RadarPermuted) {
      const origClick = config.options.onClick;
      const permutedClick = function (evt, elements, chart) {
        const mappedEls = Array.isArray(elements)
          ? elements.map(el => (el && typeof el.index === 'number' && perm[el.index] !== undefined)
              ? Object.assign(Object.create(Object.getPrototypeOf(el)), el, { index: perm[el.index] })
              : el)
          : elements;
        return origClick.call(this, evt, mappedEls, chart);
      };
      permutedClick.__v172RadarPermuted = true;
      config.options.onClick = permutedClick;
    }

    const cbObj = config.options && config.options.plugins && config.options.plugins.tooltip && config.options.plugins.tooltip.callbacks;
    if (cbObj && typeof cbObj === 'object') {
      const remapCtx = (ctx) => {
        if (!ctx || typeof ctx.dataIndex !== 'number' || perm[ctx.dataIndex] === undefined) return ctx;
        return Object.create(ctx, {
          dataIndex: { value: perm[ctx.dataIndex], enumerable: true }
        });
      };
      ['label', 'afterLabel', 'beforeLabel'].forEach(cbKey => {
        if (typeof cbObj[cbKey] === 'function' && !cbObj[cbKey].__v172RadarPermuted) {
          const origCb = cbObj[cbKey];
          const wrappedCb = function (ctx) {
            return origCb.call(this, remapCtx(ctx));
          };
          wrappedCb.__v172RadarPermuted = true;
          cbObj[cbKey] = wrappedCb;
        }
      });
    }
  }

  function attachChartAndModalCollabHooks() {
    if (typeof window.createChart === 'function' && !window.createChart.__v172ArcCollabHooked) {
      const origCreateChart = window.createChart;
      const wrappedCreateChart = function (key, canvasId, config) {
        try {
          if (canvasId === 'chartArchiveRadar') {
            permuteRadarChartToKpiOrder(config);
          }

          // 年度比較・歴代推移のコラボ内訳グラフから 0件の「歌枠・LIVE / Setlist」凡例を除外
          if (
            (canvasId === 'chartStyleComparePair' || canvasId === 'chartStyleYearlyTrend') &&
            typeof archiveSelectedMetric !== 'undefined' &&
            archiveSelectedMetric === 'collab' &&
            config && config.data && Array.isArray(config.data.datasets)
          ) {
            config.data.datasets = config.data.datasets.filter(ds => {
              const lbl = String((ds && ds.label) || '').trim();
              if (!/^(歌枠・LIVE|歌枠|セットリスト|セトリ|Setlist)$/i.test(lbl)) return true;
              const sum = (Array.isArray(ds.data) ? ds.data : []).reduce((a, v) => a + (Number(v) || 0), 0);
              return sum > 0;
            });
          }

          // 4つの比較・歴代グラフ上のクリック操作（詳細モーダル起動）でも Setlist コラボを集計外に保つ
          if (ARCHIVE_CHART_CANVAS_IDS.has(canvasId) && config && config.options && typeof config.options.onClick === 'function') {
            if (!config.options.onClick.__v172NoSlClickWrapped) {
              const origOnClick = config.options.onClick;
              const wrappedOnClick = function () {
                return runWithSetlistCollabCleared(origOnClick, this, arguments);
              };
              wrappedOnClick.__v172NoSlClickWrapped = true;
              config.options.onClick = wrappedOnClick;
            }
          }
        } catch (e) {}
        return origCreateChart.apply(this, arguments);
      };
      wrappedCreateChart.__v172ArcCollabHooked = true;
      window.createChart = wrappedCreateChart;
    }

    // 「コラボ・共演一覧」モーダルの件数内訳テキストに「歌枠・LIVE 0」が残る場合は綺麗に整形
    if (typeof window.openDetailModal === 'function' && !window.openDetailModal.__v172CollabCountHooked) {
      const origOpenDetail = window.openDetailModal;
      const wrappedOpenDetail = function (title, countText, bodyHtml) {
        let nextCount = countText;
        if (typeof title === 'string' && title.includes('コラボ・共演') && typeof nextCount === 'string') {
          nextCount = nextCount
            .replace(/\s*\/\s*歌枠・LIVE\s*0(?=[)\s/])/g, '')
            .replace(/(?<=[(])\s*歌枠・LIVE\s*0\s*\/\s*/g, '')
            .replace(/\(\s*歌枠・LIVE\s*0\s*\)/g, '');
        }
        return origOpenDetail.call(this, title, nextCount, bodyHtml);
      };
      wrappedOpenDetail.__v172CollabCountHooked = true;
      window.openDetailModal = wrappedOpenDetail;
    }
  }

  discoverAndWrapArchiveCollabGlobals();
  attachChartAndModalCollabHooks();

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => {
      discoverAndWrapArchiveCollabGlobals();
      attachChartAndModalCollabHooks();
    }, { once: true });
  }
})();
