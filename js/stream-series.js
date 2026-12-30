// =========================================================================
// 21. ゲーム・企画シリーズ（複数設定対応） ＆ 配信グループ（あげゆきぶ・あおふぉるゆき・くりのきみえる等）管理 (v197)
// =========================================================================
let streamBottomFrameMode = 'log';     // 'log' (配信ログ) | 'series' (ゲーム・企画シリーズ) | 'group' (グループ)
let streamSeriesPeriodScope = 'all';   // 'all' (年またぎも通算集計) | 'year' (対象年のみ)
let streamSeriesCatFilter = 'all';     // 'all' | 'game' | 'project'
let streamSeriesSortMode = 'latest';   // 'latest' | 'hours' | 'count' | 'first' | 'name'

const PRESET_STREAM_GROUP_NAMES = ['あげゆきぶ', 'あおふぉるゆき', 'くりのきみえる', 'モノパレ', 'BURST'];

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
  { cat: 'project', name: 'リスナーの部屋・汚部屋・グッズ棚', re: /リスナーの部屋|リスナーの汚部屋|汚\s*部\s*屋\s*N\s*o|リスナーの飼ってるペットを見る|みんなのぬい活写真|リスナーのグッズ棚|グッズ飾ってる棚/i },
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

function ensureStreamGroupMetaStore() {
  if (!appData || typeof appData !== 'object') return {};
  if (!appData.streamGroupMeta || typeof appData.streamGroupMeta !== 'object' || Array.isArray(appData.streamGroupMeta)) {
    appData.streamGroupMeta = {};
  }
  return appData.streamGroupMeta;
}

function normalizeSeriesCompareKey(str) {
  return String(str || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\u3000・･:：~〜\-ー_!！?？「」『』【】()（）\[\]"'”’]+/g, '');
}

function splitMultiSeriesOrGroupTokens(rawStr) {
  return String(rawStr || '')
    .split(/[,、，\n]+/)
    .map(s => cleanSingleLineField(s))
    .filter(Boolean);
}

// -------------------------------------------------------------------------
// A. 複数シリーズ読み書きヘルパー（既存 series / seriesCat と完全上位互換）
// -------------------------------------------------------------------------
function getRawManualStreamSeriesEntries(streamObj) {
  if (!streamObj) return [];
  const rawNames = (Array.isArray(streamObj.seriesList) && streamObj.seriesList.length)
    ? streamObj.seriesList
    : (cleanSingleLineField(streamObj.series || '') ? splitMultiSeriesOrGroupTokens(streamObj.series) : []);
  const catsMap = (streamObj.seriesCats && typeof streamObj.seriesCats === 'object' && !Array.isArray(streamObj.seriesCats))
    ? streamObj.seriesCats
    : {};
  const seen = new Set();
  const out = [];
  rawNames.forEach((nm, idx) => {
    const clean = cleanSingleLineField(nm || '');
    if (!clean) return;
    const k = normalizeSeriesCompareKey(clean) || clean;
    if (seen.has(k)) return;
    seen.add(k);
    const c = catsMap[clean] || (idx === 0 ? streamObj.seriesCat : '') || '';
    out.push({
      name: clean,
      category: (c === 'game' || c === 'project') ? c : ''
    });
  });
  return out;
}

function applyManualSeriesEntriesToStream(streamObj, entries) {
  if (!streamObj) return;
  const seen = new Set();
  const cleaned = [];
  (Array.isArray(entries) ? entries : []).forEach(e => {
    const nm = cleanSingleLineField(typeof e === 'string' ? e : (e && e.name));
    if (!nm) return;
    const k = normalizeSeriesCompareKey(nm) || nm;
    if (seen.has(k)) return;
    seen.add(k);
    const cat = (e && typeof e === 'object' && (e.category === 'game' || e.category === 'project')) ? e.category : '';
    cleaned.push({ name: nm, category: cat });
  });

  if (!cleaned.length) {
    delete streamObj.series;
    delete streamObj.seriesCat;
    delete streamObj.seriesList;
    delete streamObj.seriesCats;
    return;
  }

  delete streamObj.seriesExcluded;
  streamObj.series = cleaned[0].name;
  if (cleaned[0].category === 'game' || cleaned[0].category === 'project') {
    streamObj.seriesCat = cleaned[0].category;
  } else {
    delete streamObj.seriesCat;
  }

  if (cleaned.length === 1) {
    delete streamObj.seriesList;
    delete streamObj.seriesCats;
  } else {
    streamObj.seriesList = cleaned.map(x => x.name);
    const catsObj = {};
    cleaned.forEach(x => {
      if (x.category === 'game' || x.category === 'project') {
        catsObj[x.name] = x.category;
      }
    });
    if (Object.keys(catsObj).length > 0) {
      streamObj.seriesCats = catsObj;
    } else {
      delete streamObj.seriesCats;
    }
  }
}

// タイトル＋タグから自動シリーズ候補を抽出
function inferAutoStreamSeriesCandidate(streamObj) {
  if (!streamObj) return null;
  const rawTitle = cleanSingleLineField(streamObj.title || '');
  if (!rawTitle || rawTitle === '(無題)') return null;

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

// 1件の配信の有効なシリーズ配列を返す（複数シリーズ対応）
function resolveEffectiveStreamSeriesList(streamObj, autoFreqMap = null) {
  if (!streamObj || streamObj.seriesExcluded) return [];
  const metaStore = ensureStreamSeriesMetaStore();
  const defCat = (Array.isArray(streamObj.tags) && streamObj.tags.includes('ゲーム')) ? 'game' : 'project';

  const manualEntries = getRawManualStreamSeriesEntries(streamObj);
  if (manualEntries.length > 0) {
    const seen = new Set();
    const out = [];
    manualEntries.forEach(entry => {
      const mMeta = metaStore[entry.name] || {};
      const finalName = cleanSingleLineField(mMeta.renamedTo || entry.name) || entry.name;
      const fMeta = metaStore[finalName] || mMeta;
      if (fMeta.hidden) return;
      const nk = normalizeSeriesCompareKey(finalName) || finalName;
      if (seen.has(nk)) return;
      seen.add(nk);
      const cat = entry.category || fMeta.category || defCat;
      out.push({
        name: finalName,
        category: cat === 'game' ? 'game' : 'project',
        isManual: true,
        isDirectManual: true
      });
    });
    return out;
  }

  const autoCand = inferAutoStreamSeriesCandidate(streamObj);
  if (!autoCand || !autoCand.name) return [];

  const cMeta = metaStore[autoCand.name] || {};
  const finalName = cleanSingleLineField(cMeta.renamedTo || autoCand.name) || autoCand.name;
  const fMeta = metaStore[finalName] || cMeta;
  if (fMeta.hidden) return [];

  const freqMap = autoFreqMap || buildGlobalStreamSeriesAutoFreqMap();
  const k = normalizeSeriesCompareKey(finalName);
  if ((freqMap.get(k) || 0) < 2) {
    return [];
  }

  const hasMetaOverride = !!(cMeta.renamedTo || fMeta.category);
  const cat = fMeta.category || autoCand.category || 'project';
  return [{
    name: finalName,
    category: cat === 'game' ? 'game' : 'project',
    isManual: hasMetaOverride,
    isDirectManual: false,
    isCurated: !!autoCand.isCurated
  }];
}

// 後方互換用（先頭シリーズ1件またはnullを返す）
function resolveEffectiveStreamSeriesInfo(streamObj, autoFreqMap = null) {
  const list = resolveEffectiveStreamSeriesList(streamObj, autoFreqMap);
  return list.length > 0 ? list[0] : null;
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
    const manualEntries = getRawManualStreamSeriesEntries(s);
    if (manualEntries.length > 0) {
      const seenInStream = new Set();
      manualEntries.forEach(entry => {
        const mMeta = metaStore[entry.name] || {};
        const fn = cleanSingleLineField(mMeta.renamedTo || entry.name) || entry.name;
        const k = normalizeSeriesCompareKey(fn);
        if (k && !seenInStream.has(k)) {
          seenInStream.add(k);
          freq.set(k, (freq.get(k) || 0) + 1);
        }
      });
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

// リンク合算（linkId）を考慮した配信セッション一覧の共通ビルダー
function buildMergedStreamSessionsForCatalog() {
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

      // シリーズ合成ソース（連結枠内の全手動シリーズを統合）
      const isSerExcl = grp.every(x => !!x.seriesExcluded);
      const mergedManualSer = [];
      grp.forEach(p => {
        getRawManualStreamSeriesEntries(p).forEach(e => mergedManualSer.push(e));
      });
      const unionTags = Array.from(new Set(grp.flatMap(p => Array.isArray(p.tags) ? p.tags : [])));
      const unionCollabs = Array.from(new Set(grp.flatMap(p => (typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(p) : splitPersonNames(p.collab || '')))));
      const seriesSource = isSerExcl
        ? { ...prim, seriesExcluded: true }
        : (mergedManualSer.length > 0
            ? (() => {
                const tmp = { ...prim, tags: unionTags };
                applyManualSeriesEntriesToStream(tmp, mergedManualSer);
                return tmp;
              })()
            : { ...prim, tags: unionTags });

      // グループ合成ソース（連結枠内の全手動グループまたはコラボ相手を統合）
      const isGrpExcl = grp.every(x => !!x.groupExcluded);
      const mergedManualGrps = [];
      grp.forEach(p => {
        getRawManualStreamGroups(p).forEach(gn => {
          if (!mergedManualGrps.includes(gn)) mergedManualGrps.push(gn);
        });
      });
      const groupSource = isGrpExcl
        ? { ...prim, groupExcluded: true }
        : {
            ...prim,
            tags: unionTags,
            collab: unionCollabs.join(', '),
            groups: mergedManualGrps.length > 0 ? mergedManualGrps : undefined
          };

      const thumbHolder = grp.find(p => p && String(p.thumb || '').trim()) || prim;
      allSessions.push({
        primary: prim,
        seriesSource,
        groupSource,
        parts: grp,
        isMerged: true,
        year: prim.year,
        month: prim.month,
        day: prim.day,
        dateStr: prim.dateStr || '',
        sortKey: String(prim.sortKey || ''),
        title: cleanSingleLineField(prim.title || '(無題)'),
        totalSeconds: grp.reduce((acc, p) => acc + getStreamSeconds(p), 0),
        tags: unionTags,
        partners: unionCollabs,
        thumb: thumbHolder.thumb || '',
        thumbPos: thumbHolder.thumbPos || ''
      });
      return;
    }
    if (s.isError) return;
    const sPartners = typeof getStreamCollabPartners === 'function' ? getStreamCollabPartners(s) : splitPersonNames(s.collab || '');
    allSessions.push({
      primary: s,
      seriesSource: s,
      groupSource: s,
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
      partners: sPartners,
      thumb: s.thumb || '',
      thumbPos: s.thumbPos || ''
    });
  });
  return allSessions;
}

function buildStreamSeriesCatalog(opts = {}) {
  const scope = opts.scope || streamSeriesPeriodScope || 'all';
  const allSessions = buildMergedStreamSessionsForCatalog();

  const autoFreqMap = new Map();
  const metaStore = ensureStreamSeriesMetaStore();
  allSessions.forEach(sess => {
    if (sess.seriesSource.seriesExcluded) return;
    const manualEntries = getRawManualStreamSeriesEntries(sess.seriesSource);
    if (manualEntries.length > 0) {
      const seenInSess = new Set();
      manualEntries.forEach(entry => {
        const mMeta = metaStore[entry.name] || {};
        const fn = cleanSingleLineField(mMeta.renamedTo || entry.name) || entry.name;
        const k = normalizeSeriesCompareKey(fn);
        if (k && !seenInSess.has(k)) {
          seenInSess.add(k);
          autoFreqMap.set(k, (autoFreqMap.get(k) || 0) + 1);
        }
      });
      return;
    }
    const cand = inferAutoStreamSeriesCandidate(sess.seriesSource);
    if (cand && cand.name) {
      const cMeta = metaStore[cand.name] || {};
      const fn = cleanSingleLineField(cMeta.renamedTo || cand.name) || cand.name;
      const k = normalizeSeriesCompareKey(fn);
      if (k) autoFreqMap.set(k, (autoFreqMap.get(k) || 0) + 1);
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
    const infoList = resolveEffectiveStreamSeriesList(sess.seriesSource, autoFreqMap);
    if (!infoList.length) return;
    infoList.forEach(info => {
      if (!info || !info.name) return;
      const normKey = normalizeSeriesCompareKey(info.name) || info.name;
      if (!seriesMap.has(normKey)) {
        seriesMap.set(normKey, {
          key: normKey,
          name: info.name,
          category: info.category,
          isGroup: false,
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
    grp.searchHay = `${grp.name} ${grp.sessions.map(s => `${s.title} ${s.dateStr} ${s.tags.join(' ')} ${(s.partners || []).join(' ')}`).join(' ')}`.normalize('NFKC').toLowerCase();
    results.push(grp);
  });

  return results;
}

function getAllKnownStreamSeriesNames() {
  const list = buildStreamSeriesCatalog({ scope: 'all' });
  const names = new Set(list.map(g => g.name));
  (appData && Array.isArray(appData.streams) ? appData.streams : []).forEach(s => {
    getRawManualStreamSeriesEntries(s).forEach(e => {
      if (e && e.name) names.add(e.name);
    });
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

// シリーズ全体の一括改名・統合・区分変更ヘルパー（複数シリーズ設定枠にも対応）
function renameOrUpdateStreamSeriesGroup(oldName, newName, newCategory) {
  const srcName = cleanSingleLineField(oldName || '');
  const dstName = cleanSingleLineField(newName || '') || srcName;
  if (!srcName || !dstName) return 0;

  const validCat = (newCategory === 'game' || newCategory === 'project') ? newCategory : '';
  const metaStore = ensureStreamSeriesMetaStore();
  const srcKey = normalizeSeriesCompareKey(srcName);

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

  const autoFreqMap = buildGlobalStreamSeriesAutoFreqMap();
  let updatedCount = 0;
  (appData && Array.isArray(appData.streams) ? appData.streams : []).forEach(s => {
    if (!s || s.seriesExcluded) return;
    const manualEntries = getRawManualStreamSeriesEntries(s);
    if (manualEntries.length > 0) {
      let hitManual = false;
      const mapped = manualEntries.map(e => {
        if (normalizeSeriesCompareKey(e.name) === srcKey) {
          hitManual = true;
          return { name: dstName, category: validCat || e.category };
        }
        return e;
      });
      if (hitManual) {
        applyManualSeriesEntriesToStream(s, mapped);
        updatedCount += 1;
        return;
      }
    }
    const cand = inferAutoStreamSeriesCandidate(s);
    if (cand && cand.name && normalizeSeriesCompareKey(cand.name) === srcKey) {
      if (!metaStore[cand.name]) metaStore[cand.name] = {};
      if (dstName !== cand.name) metaStore[cand.name].renamedTo = dstName;
      if (validCat) metaStore[cand.name].category = validCat;
      updatedCount += 1;
    } else {
      const resolvedList = resolveEffectiveStreamSeriesList(s, autoFreqMap);
      if (resolvedList.some(r => normalizeSeriesCompareKey(r.name) === normalizeSeriesCompareKey(dstName))) {
        updatedCount += 1;
      }
    }
  });
  return Math.max(1, updatedCount);
}

// 複数シリーズの一括削除（複数シリーズ所属枠は該当シリーズのみ外し、他シリーズを維持）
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
      if (!limitYearNum && cand && cand.name && targetKeys.has(normalizeSeriesCompareKey(cand.name) || cand.name)) {
        if (!metaStore[cand.name]) metaStore[cand.name] = {};
        metaStore[cand.name].hidden = true;
      }
      const manualEntries = getRawManualStreamSeriesEntries(s);
      if (manualEntries.length > 0) {
        const remaining = manualEntries.filter(e => {
          const mMeta = metaStore[e.name] || {};
          const eff = cleanSingleLineField(mMeta.renamedTo || e.name) || e.name;
          const ek = normalizeSeriesCompareKey(eff) || eff;
          const rk = normalizeSeriesCompareKey(e.name) || e.name;
          return !targetKeys.has(ek) && !targetKeys.has(rk);
        });
        applyManualSeriesEntriesToStream(s, remaining);
        if (remaining.length === 0) {
          s.seriesExcluded = true;
        }
      } else {
        applyManualSeriesEntriesToStream(s, []);
        s.seriesExcluded = true;
      }
      affectedStreams += 1;
    });
  });

  names.forEach(nm => {
    if (!metaStore[nm]) metaStore[nm] = {};
    if (!limitYearNum) metaStore[nm].hidden = true;
  });

  return { seriesCount: affectedSeries || names.length, streamCount: affectedStreams };
}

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

  rawStreams.forEach(s => {
    if (!s || s.isError) return;
    if (limitYear && Number(s.year) !== limitYear) return;
    const cand = inferAutoStreamSeriesCandidate(s);
    const manualEntries = getRawManualStreamSeriesEntries(s);
    const manualName = manualEntries.length ? manualEntries[0].name : '';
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

// =========================================================================
// B. 配信グループ（あげゆきぶ・あおふぉるゆき・くりのきみえる・モノパレ・BURST 等）管理エンジン
//    - ゲーム・企画シリーズ（seriesExcluded等）とは完全に独立して集計・複数登録可能
// =========================================================================
function getRawManualStreamGroups(streamObj) {
  if (!streamObj) return [];
  const rawArr = Array.isArray(streamObj.groups) && streamObj.groups.length
    ? streamObj.groups
    : (cleanSingleLineField(streamObj.group || '') ? splitMultiSeriesOrGroupTokens(streamObj.group) : []);
  const seen = new Set();
  const out = [];
  rawArr.forEach(nm => {
    const clean = cleanSingleLineField(nm || '');
    if (!clean) return;
    const k = normalizeSeriesCompareKey(clean) || clean;
    if (seen.has(k)) return;
    seen.add(k);
    out.push(clean);
  });
  return out;
}

function applyManualGroupsToStream(streamObj, groupNames) {
  if (!streamObj) return;
  const seen = new Set();
  const cleaned = [];
  (Array.isArray(groupNames) ? groupNames : []).forEach(g => {
    const nm = cleanSingleLineField(typeof g === 'string' ? g : (g && g.name));
    if (!nm) return;
    const k = normalizeSeriesCompareKey(nm) || nm;
    if (seen.has(k)) return;
    seen.add(k);
    cleaned.push(nm);
  });
  delete streamObj.group;
  if (!cleaned.length) {
    delete streamObj.groups;
    return;
  }
  delete streamObj.groupExcluded;
  streamObj.groups = cleaned;
}

function inferAutoStreamGroups(streamObj) {
  if (!streamObj) return [];
  const rawTitle = cleanSingleLineField(streamObj.title || '');
  const tags = Array.isArray(streamObj.tags) ? streamObj.tags : [];
  const partners = (typeof getStreamCollabPartners === 'function'
    ? getStreamCollabPartners(streamObj)
    : splitPersonNames(streamObj.collab || '')
  ).map(cleanSingleLineField).filter(n => n && !/^(雪見|yukimi|ゆきみ)$/i.test(n));
  const pSet = new Set(partners);
  const hasCollabContext = pSet.size > 0 || tags.includes('コラボ') || tags.includes('別枠');
  const out = [];

  const isMonopaleTag = tags.includes('モノパレ');
  const isMonopaleFull = pSet.size === 3 && pSet.has('Rim') && pSet.has('あげいん') && pSet.has('３部');
  if (isMonopaleTag || isMonopaleFull) {
    out.push('モノパレ');
  }

  if (
    (!isMonopaleTag && pSet.size === 2 && pSet.has('あげいん') && pSet.has('３部')) ||
    (pSet.has('あげいん') && pSet.has('３部') && /あげゆきぶ|篠\s*田\s*マ\s*リ/i.test(rawTitle)) ||
    (hasCollabContext && /あげゆきぶ/i.test(rawTitle))
  ) {
    out.push('あげゆきぶ');
  }

  if (
    (pSet.size === 2 && pSet.has('ふぉるて') && pSet.has('青木葉')) ||
    (pSet.has('ふぉるて') && pSet.has('青木葉') && /あおふぉるゆき|JumblE/i.test(rawTitle)) ||
    (hasCollabContext && /あおふぉるゆき|JumblE/i.test(rawTitle))
  ) {
    out.push('あおふぉるゆき');
  }

  if (
    (pSet.size === 3 && pSet.has('えるの') && pSet.has('まるぐり') && pSet.has('鯨木')) ||
    (pSet.has('えるの') && pSet.has('まるぐり') && pSet.has('鯨木') && /くりのきみえる|すくわっど/i.test(rawTitle)) ||
    (hasCollabContext && /くりのきみえる/i.test(rawTitle))
  ) {
    out.push('くりのきみえる');
  }

  const sortedPartnersKey = Array.from(pSet).sort().join(',');
  if (
    ((hasCollabContext || tags.includes('告知')) && /\bBURST\b/i.test(rawTitle)) ||
    sortedPartnersKey === 'InvaderT,aoru,あげいん,橘優,３部' ||
    sortedPartnersKey === 'InvaderT,aoru,xea,あげいん,橘優,３部'
  ) {
    out.push('BURST');
  }

  return out;
}

function resolveEffectiveStreamGroupsList(streamObj) {
  if (!streamObj || streamObj.groupExcluded) return [];
  const metaStore = ensureStreamGroupMetaStore();
  const manualNames = getRawManualStreamGroups(streamObj);

  if (manualNames.length > 0) {
    const seen = new Set();
    const out = [];
    manualNames.forEach(nm => {
      const mMeta = metaStore[nm] || {};
      const finalName = cleanSingleLineField(mMeta.renamedTo || nm) || nm;
      const fMeta = metaStore[finalName] || mMeta;
      if (fMeta.hidden) return;
      const nk = normalizeSeriesCompareKey(finalName) || finalName;
      if (seen.has(nk)) return;
      seen.add(nk);
      out.push({ name: finalName, category: 'group', isManual: true, isDirectManual: true });
    });
    return out;
  }

  const autoNames = inferAutoStreamGroups(streamObj);
  if (!autoNames.length) return [];
  const seen = new Set();
  const out = [];
  autoNames.forEach(nm => {
    const cMeta = metaStore[nm] || {};
    const finalName = cleanSingleLineField(cMeta.renamedTo || nm) || nm;
    const fMeta = metaStore[finalName] || cMeta;
    if (fMeta.hidden) return;
    const nk = normalizeSeriesCompareKey(finalName) || finalName;
    if (seen.has(nk)) return;
    seen.add(nk);
    out.push({
      name: finalName,
      category: 'group',
      isManual: !!cMeta.renamedTo,
      isDirectManual: false
    });
  });
  return out;
}

function buildStreamGroupCatalog(opts = {}) {
  const scope = opts.scope || streamSeriesPeriodScope || 'all';
  const allSessions = buildMergedStreamSessionsForCatalog();

  const scopedSessions = (scope === 'year' && typeof isAllYearsSelected === 'function' && !isAllYearsSelected())
    ? (() => {
        const ySet = new Set(getSelectedYearsList());
        return allSessions.filter(s => ySet.has(s.year));
      })()
    : allSessions;

  const groupMap = new Map();
  scopedSessions.forEach(sess => {
    const gList = resolveEffectiveStreamGroupsList(sess.groupSource);
    if (!gList.length) return;
    gList.forEach(info => {
      if (!info || !info.name) return;
      const normKey = normalizeSeriesCompareKey(info.name) || info.name;
      if (!groupMap.has(normKey)) {
        groupMap.set(normKey, {
          key: normKey,
          name: info.name,
          category: 'group',
          isGroup: true,
          hasManual: false,
          hasDirectManual: false,
          sessions: [],
          rawStreams: [],
          memberFreq: new Map(),
          totalSeconds: 0,
          firstDateStr: '',
          firstSortKey: '',
          latestDateStr: '',
          latestSortKey: '',
          coverThumb: '',
          coverThumbPos: ''
        });
      }
      const grp = groupMap.get(normKey);
      if (info.isManual) {
        grp.hasManual = true;
        grp.name = info.name;
      }
      if (info.isDirectManual) grp.hasDirectManual = true;
      grp.sessions.push(sess);
      sess.parts.forEach(p => { if (!grp.rawStreams.includes(p)) grp.rawStreams.push(p); });
      (sess.partners || []).forEach(p => {
        const cleanP = cleanSingleLineField(p || '');
        if (cleanP && !/^(雪見|yukimi|ゆきみ)$/i.test(cleanP)) {
          grp.memberFreq.set(cleanP, (grp.memberFreq.get(cleanP) || 0) + 1);
        }
      });
      grp.totalSeconds += sess.totalSeconds;
    });
  });

  const results = [];
  groupMap.forEach(grp => {
    if (!grp.sessions.length) return;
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
    grp.topMembers = Array.from(grp.memberFreq.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
      .slice(0, 6)
      .map(([nm]) => nm);
    grp.searchHay = `${grp.name} ${grp.topMembers.join(' ')} ${grp.sessions.map(s => `${s.title} ${s.dateStr} ${s.tags.join(' ')} ${(s.partners || []).join(' ')}`).join(' ')}`.normalize('NFKC').toLowerCase();
    results.push(grp);
  });

  return results;
}

function getAllKnownStreamGroupNames() {
  const names = new Set(PRESET_STREAM_GROUP_NAMES);
  const catalog = buildStreamGroupCatalog({ scope: 'all' });
  catalog.forEach(g => { if (g && g.name) names.add(g.name); });
  (appData && Array.isArray(appData.streams) ? appData.streams : []).forEach(s => {
    getRawManualStreamGroups(s).forEach(nm => { if (nm) names.add(nm); });
  });
  const metaStore = ensureStreamGroupMetaStore();
  Object.keys(metaStore).forEach(k => {
    const meta = metaStore[k];
    if (meta && !meta.hidden) {
      names.add(cleanSingleLineField(meta.renamedTo || k) || k);
    } else if (meta && meta.hidden) {
      names.delete(k);
    }
  });
  const presetOrder = new Map(PRESET_STREAM_GROUP_NAMES.map((n, i) => [n, i]));
  return Array.from(names).filter(Boolean).sort((a, b) => {
    const ia = presetOrder.has(a) ? presetOrder.get(a) : 999;
    const ib = presetOrder.has(b) ? presetOrder.get(b) : 999;
    if (ia !== ib) return ia - ib;
    return a.localeCompare(b, 'ja');
  });
}

function renameOrUpdateStreamGroup(oldName, newName) {
  const srcName = cleanSingleLineField(oldName || '');
  const dstName = cleanSingleLineField(newName || '') || srcName;
  if (!srcName || !dstName) return 0;

  const metaStore = ensureStreamGroupMetaStore();
  const srcKey = normalizeSeriesCompareKey(srcName);

  if (!metaStore[srcName]) metaStore[srcName] = {};
  if (dstName !== srcName) {
    metaStore[srcName].renamedTo = dstName;
  } else {
    delete metaStore[srcName].renamedTo;
  }
  if (!metaStore[dstName]) metaStore[dstName] = {};
  delete metaStore[dstName].hidden;

  Object.keys(metaStore).forEach(k => {
    const m = metaStore[k];
    if (m && m.renamedTo && normalizeSeriesCompareKey(m.renamedTo) === srcKey) {
      m.renamedTo = dstName;
    }
  });

  let updatedCount = 0;
  (appData && Array.isArray(appData.streams) ? appData.streams : []).forEach(s => {
    if (!s || s.groupExcluded) return;
    const manualGrps = getRawManualStreamGroups(s);
    if (manualGrps.length > 0) {
      let hit = false;
      const mapped = manualGrps.map(nm => {
        if (normalizeSeriesCompareKey(nm) === srcKey) {
          hit = true;
          return dstName;
        }
        return nm;
      });
      if (hit) {
        applyManualGroupsToStream(s, mapped);
        updatedCount += 1;
        return;
      }
    }
    const autoGrps = inferAutoStreamGroups(s);
    const hitAuto = autoGrps.find(nm => normalizeSeriesCompareKey(nm) === srcKey);
    if (hitAuto) {
      if (!metaStore[hitAuto]) metaStore[hitAuto] = {};
      if (dstName !== hitAuto) metaStore[hitAuto].renamedTo = dstName;
      updatedCount += 1;
    }
  });
  return Math.max(1, updatedCount);
}

function mergeMultipleStreamGroups(sourceNames, targetName) {
  const dst = cleanSingleLineField(targetName || '');
  const srcs = Array.isArray(sourceNames) ? sourceNames.map(cleanSingleLineField).filter(Boolean) : [];
  if (!dst || !srcs.length) return 0;
  const metaStore = ensureStreamGroupMetaStore();
  if (!metaStore[dst]) metaStore[dst] = {};
  delete metaStore[dst].hidden;
  let totalUpdated = 0;
  srcs.forEach(src => {
    totalUpdated += renameOrUpdateStreamGroup(src, dst);
  });
  return Math.max(1, totalUpdated);
}

function excludeStreamGroups(groupNames, yearLimit = 'all') {
  const names = Array.isArray(groupNames) ? groupNames.map(cleanSingleLineField).filter(Boolean) : [];
  if (!names.length) return { groupCount: 0, streamCount: 0 };

  const targetKeys = new Set(names.map(n => normalizeSeriesCompareKey(n) || n));
  const metaStore = ensureStreamGroupMetaStore();
  const fullCatalog = buildStreamGroupCatalog({ scope: 'all' });

  let affectedGroups = 0;
  let affectedStreams = 0;
  const limitYearNum = (yearLimit && yearLimit !== 'all') ? Number(yearLimit) : null;

  fullCatalog.forEach(grp => {
    const gk = grp.key || normalizeSeriesCompareKey(grp.name) || grp.name;
    if (!targetKeys.has(gk) && !names.includes(grp.name)) return;

    const targetStreams = limitYearNum
      ? (grp.rawStreams || []).filter(s => s && Number(s.year) === limitYearNum)
      : (grp.rawStreams || []);
    if (!targetStreams.length) return;

    affectedGroups += 1;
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
      const autoGrps = inferAutoStreamGroups(s);
      if (!limitYearNum) {
        autoGrps.forEach(ag => {
          if (targetKeys.has(normalizeSeriesCompareKey(ag) || ag)) {
            if (!metaStore[ag]) metaStore[ag] = {};
            metaStore[ag].hidden = true;
          }
        });
      }
      const manualGrps = getRawManualStreamGroups(s);
      if (manualGrps.length > 0) {
        const remaining = manualGrps.filter(nm => {
          const mMeta = metaStore[nm] || {};
          const eff = cleanSingleLineField(mMeta.renamedTo || nm) || nm;
          return !targetKeys.has(normalizeSeriesCompareKey(eff) || eff) && !targetKeys.has(normalizeSeriesCompareKey(nm) || nm);
        });
        applyManualGroupsToStream(s, remaining);
        if (remaining.length === 0 && limitYearNum) {
          s.groupExcluded = true;
        }
      } else if (limitYearNum) {
        s.groupExcluded = true;
      }
      affectedStreams += 1;
    });
  });

  names.forEach(nm => {
    if (!metaStore[nm]) metaStore[nm] = {};
    if (!limitYearNum) metaStore[nm].hidden = true;
  });

  return { groupCount: affectedGroups || names.length, streamCount: affectedStreams };
}

function buildExcludedStreamGroupSummaryList(yearFilter = 'all') {
  const rawStreams = (appData && Array.isArray(appData.streams)) ? appData.streams : [];
  const metaStore = ensureStreamGroupMetaStore();
  const limitYear = (yearFilter && yearFilter !== 'all') ? Number(yearFilter) : null;
  const groupsMap = new Map();

  const ensureGrp = (key, name) => {
    if (!groupsMap.has(key)) {
      groupsMap.set(key, {
        key,
        name,
        category: 'group',
        streams: [],
        metaKeys: new Set(),
        latestSortKey: '',
        latestDateStr: '',
        firstDateStr: ''
      });
    }
    return groupsMap.get(key);
  };

  const hiddenNormToName = new Map();
  Object.keys(metaStore).forEach(k => {
    const m = metaStore[k];
    if (m && m.hidden) {
      const disp = cleanSingleLineField(m.renamedTo || k) || k;
      const nk = normalizeSeriesCompareKey(disp) || disp;
      hiddenNormToName.set(nk, disp);
      const g = ensureGrp(nk, disp);
      g.metaKeys.add(k);
      g.metaKeys.add(disp);
    }
  });

  rawStreams.forEach(s => {
    if (!s || s.isError) return;
    if (limitYear && Number(s.year) !== limitYear) return;
    const candidates = [...getRawManualStreamGroups(s), ...inferAutoStreamGroups(s)];
    if (!candidates.length && s.groupExcluded) {
      const g = ensureGrp(`uid_${s._uid}`, cleanSingleLineField(s.title || '(無題)'));
      g.streams.push(s);
      return;
    }
    const addedKeys = new Set();
    candidates.forEach(baseName => {
      const baseMeta = metaStore[baseName] || {};
      const effName = cleanSingleLineField(baseMeta.renamedTo || baseName) || baseName;
      const effKey = normalizeSeriesCompareKey(effName) || effName;
      if (addedKeys.has(effKey)) return;
      const isMetaHidden = !!((metaStore[baseName] && metaStore[baseName].hidden) || (metaStore[effName] && metaStore[effName].hidden) || hiddenNormToName.has(effKey));
      if (!s.groupExcluded && !isMetaHidden) return;
      addedKeys.add(effKey);
      const g = ensureGrp(effKey, effName);
      g.metaKeys.add(baseName);
      g.metaKeys.add(effName);
      g.streams.push(s);
    });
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

function restoreExcludedStreamGroups(groupKeys, yearFilter = 'all') {
  const keySet = new Set(Array.isArray(groupKeys) ? groupKeys : []);
  if (!keySet.size) return 0;
  const metaStore = ensureStreamGroupMetaStore();
  const list = buildExcludedStreamGroupSummaryList(yearFilter);
  let restored = 0;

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
      if (s && s.groupExcluded) delete s.groupExcluded;
      restored += 1;
    });
  });
  return Math.max(1, restored);
}

// -------------------------------------------------------------------------
// C. 配信タブ内「シリーズ / グループ」UI描画＆配信一覧モーダル
// -------------------------------------------------------------------------
let _currentRenderedSeriesList = [];
let _seriesModalState = { seriesObj: null, sortOrder: 'asc' };

function syncStreamBottomFrameModeUI() {
  const isSeries = streamBottomFrameMode === 'series';
  const isGroup = streamBottomFrameMode === 'group';
  const isCardFrame = isSeries || isGroup;

  const btnLog = document.getElementById('stBottomModeBtn-log');
  const btnSer = document.getElementById('stBottomModeBtn-series');
  const btnGrp = document.getElementById('stBottomModeBtn-group');
  if (btnLog) btnLog.className = !isCardFrame ? 'seg-btn-on' : 'seg-btn-off';
  if (btnSer) btnSer.className = isSeries ? 'seg-btn-on' : 'seg-btn-off';
  if (btnGrp) btnGrp.className = isGroup ? 'seg-btn-on' : 'seg-btn-off';

  const logTop = document.getElementById('streamLogTopSubBar');
  const serTop = document.getElementById('streamSeriesTopSubBar');
  const logPane = document.getElementById('streamLogFramePane');
  const serPane = document.getElementById('streamSeriesFramePane');
  const catWrap = document.getElementById('stSerCatFilterWrap');
  if (logTop) logTop.classList.toggle('hidden', isCardFrame);
  if (serTop) serTop.classList.toggle('hidden', !isCardFrame);
  if (logPane) logPane.classList.toggle('hidden', isCardFrame);
  if (serPane) serPane.classList.toggle('hidden', !isCardFrame);
  if (catWrap) catWrap.classList.toggle('hidden', isGroup);

  const searchInp = document.getElementById('stSerSearchInput');
  if (searchInp) {
    searchInp.placeholder = isGroup ? 'グループ・メンバー・タイトル検索...' : 'シリーズ・タイトル検索...';
  }
  const sortNameOpt = document.getElementById('stSerSortOptName');
  if (sortNameOpt) {
    sortNameOpt.textContent = isGroup ? 'グループ名順' : 'シリーズ名順';
  }
}

function setStreamBottomFrameMode(mode) {
  streamBottomFrameMode = (mode === 'series' || mode === 'group') ? mode : 'log';
  syncStreamBottomFrameModeUI();
  if (streamBottomFrameMode === 'series' || streamBottomFrameMode === 'group') {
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

  const isGroupMode = streamBottomFrameMode === 'group';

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
  const catalog = isGroupMode
    ? buildStreamGroupCatalog({ scope: streamSeriesPeriodScope })
    : buildStreamSeriesCatalog({ scope: streamSeriesPeriodScope });

  const filtered = catalog.filter(g => {
    if (!isGroupMode && streamSeriesCatFilter !== 'all' && g.category !== streamSeriesCatFilter) return false;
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
    // 複数シリーズ・複数グループに所属する配信枠が重複加算されないようユニーク枠で集計
    const uniqSessionMap = new Map();
    filtered.forEach(g => {
      (g.sessions || []).forEach(sess => {
        const sid = (sess.primary && sess.primary._uid) || `${sess.sortKey}__${sess.title}`;
        if (!uniqSessionMap.has(sid)) uniqSessionMap.set(sid, sess.totalSeconds || 0);
      });
    });
    let uniqSec = 0;
    uniqSessionMap.forEach(sec => { uniqSec += sec; });
    const totHrs = formatHours1Dec(uniqSec);
    const unitLbl = isGroupMode ? 'グループ' : 'シリーズ';
    badgeEl.textContent = `${filtered.length}${unitLbl}（計${uniqSessionMap.size}枠 / ${totHrs}h）`;
  }

  if (!filtered.length) {
    gridEl.innerHTML = `<div class="col-span-full py-8 text-center text-xs text-slate-400">${isGroupMode ? '条件に一致するグループ配信がありません' : '条件に一致するゲーム・企画シリーズがありません'}</div>`;
    return;
  }

  gridEl.innerHTML = filtered.map((g, idx) => {
    const isGrp = !!g.isGroup || g.category === 'group';
    const isGame = g.category === 'game';
    const catLabel = isGrp ? 'グループ' : (isGame ? 'ゲーム' : '企画');
    const catColor = isGrp ? '#7c3aed' : (isGame ? '#0891b2' : '#db2777');
    const hrs = formatHours1Dec(g.totalSeconds);
    const avgHm = formatSecondsJaHM(g.avgSeconds);
    const dateSpan = g.firstDateStr === g.latestDateStr
      ? g.firstDateStr
      : `${g.firstDateStr} 〜 ${g.latestDateStr}`;
    const posStyle = g.coverThumbPos ? `object-position:${normalizeThumbPos(g.coverThumbPos)};` : '';
    const thumbHtml = g.coverThumb
      ? `<img src="${escapeHtml(g.coverThumb)}" alt="${escapeHtml(g.name)}" loading="lazy" style="${posStyle}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.style.display='none'" />`
      : `<div class="w-full h-full flex items-center justify-center text-[10px] font-bold text-slate-400">${catLabel}</div>`;
    const membersSub = (isGrp && Array.isArray(g.topMembers) && g.topMembers.length)
      ? `<div class="text-[10px] text-slate-500 truncate mt-0.5" title="${escapeHtml(g.topMembers.join(', '))}">共演: ${escapeHtml(g.topMembers.slice(0, 4).join(', '))}${g.topMembers.length > 4 ? '…' : ''}</div>`
      : '';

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
        ${membersSub}
        <div class="text-[10px] font-mono text-slate-400 truncate mt-0.5">${escapeHtml(dateSpan)}</div>
      </div>
    </button>`;
  }).join('');
}

function openStreamSeriesDetailByIdx(idx) {
  const grp = _currentRenderedSeriesList[idx];
  if (!grp) return;
  _seriesModalState = { seriesObj: grp, sortOrder: grp.isGroup ? 'desc' : 'asc' };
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

  const isGrp = !!grp.isGroup || grp.category === 'group';
  const catLabel = isGrp ? '配信グループ' : (grp.category === 'game' ? 'ゲームシリーズ' : '企画シリーズ');
  const catColor = isGrp ? '#7c3aed' : (grp.category === 'game' ? '#0891b2' : '#db2777');
  const totHms = formatSecondsHMS(grp.totalSeconds);
  const totHrs = formatHours1Dec(grp.totalSeconds);
  const avgHms = formatSecondsHMS(grp.avgSeconds);
  const hasAnyThumb = ordered.some(x => !!x.sess.thumb);
  const membersLine = (isGrp && Array.isArray(grp.topMembers) && grp.topMembers.length)
    ? `<span>メンバー：<strong class="text-slate-700">${escapeHtml(grp.topMembers.join(', '))}</strong></span>`
    : '';

  const html = `<div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 sec-divider-b">
      <div class="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
        ${renderColoredBadge(catLabel, catColor)}
        <span>期間：<strong class="font-mono text-slate-700">${escapeHtml(grp.firstDateStr)} 〜 ${escapeHtml(grp.latestDateStr)}</strong></span>
        <span>1枠平均：<strong class="font-mono text-slate-700">${escapeHtml(avgHms)}</strong></span>
        ${membersLine}
      </div>
      <button type="button" onclick="toggleStreamSeriesModalSort()" class="px-2.5 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[11px] font-bold text-purple-700 cursor-pointer whitespace-nowrap">
        ${isAsc ? '古い順（#1 → 最新） ↑' : '新しい順（最新 → #1） ↓'}
      </button>
    </div>
    <div class="sec-table-wrap overflow-x-auto custom-scroll">
      <table class="detail-modal-table w-full text-left">
        <thead class="bg-purple-50 text-purple-950 whitespace-nowrap">
          <tr>
            <th class="py-1.5 px-2 text-center w-12">${isGrp ? '回' : '話数'}</th>
            ${hasAnyThumb ? '<th class="py-1.5 px-2 w-24"></th>' : ''}
            <th class="py-1.5 px-2 cursor-pointer hover:bg-purple-100 select-none" onclick="toggleStreamSeriesModalSort()">配信日時 ${isAsc ? '↑' : '↓'}</th>
            <th class="py-1.5 px-2">タイトル</th>
            <th class="py-1.5 px-2 text-right">配信時間</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${ordered.map(({ sess, epNum }) => {
            const linkBadge = sess.isMerged ? renderStreamLinkBadge(sess.primary, false) : '';
            const partners = (sess.partners && sess.partners.length) ? sess.partners : getStreamCollabPartners(sess.primary);
            const colBadge = partners.length ? renderCollabPartnerBadge(partners.join(', ')) : '';
            return `<tr onclick="openSeriesEpisodeDetail(${epNum - 1})" class="hover:bg-purple-50/40 cursor-pointer">
              <td class="py-1.5 px-2 text-center font-mono font-black text-purple-700 whitespace-nowrap">#${epNum}</td>
              ${hasAnyThumb ? `<td class="py-1.5 px-2 w-24 whitespace-nowrap">${renderStreamThumbHtml(sess.thumb, sess.title, sess.thumbPos, sess.primary._uid)}</td>` : ''}
              <td class="py-1.5 px-2 font-mono text-slate-500 whitespace-nowrap">${renderModalTwoLineDateTimeHtml(sess.dateStr)}</td>
              <td class="py-1.5 px-2 detail-title-cell">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-bold text-slate-800 detail-title-clamp" title="${escapeHtml(sess.title)}">${escapeHtml(sess.title)}</span>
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
    isGrp ? `『${grp.name}』配信一覧` : `『${grp.name}』話数一覧`,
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

      // 一覧上には外部リンク（ツイキャス等）を出さず、行クリックで詳細モーダルを開く動作に統一
      if (!tr.getAttribute('onclick') && !tr.dataset.rowClickBound && st._uid) {
        tr.dataset.rowClickBound = '1';
        tr.classList.add('cursor-pointer', 'hover:bg-purple-50/40');
        tr.addEventListener('click', (ev) => {
          if (ev.target && ev.target.closest && ev.target.closest('a, button')) return;
          if (typeof window.openSingleStreamModal === 'function') {
            window.openSingleStreamModal(st._uid);
          }
        });
      }
    });
  }

  // 2) 配信ランキング TOP10（#streamTopDurationWrap：最長・最短モードの各枠もクリックで詳細モーダルを開く）
  const topWrap = document.getElementById('streamTopDurationWrap');
  if (topWrap && (typeof streamTop10Mode === 'undefined' || streamTop10Mode === 'longest' || streamTop10Mode === 'shortest')) {
    Array.from(topWrap.children).forEach(row => {
      if (!row || row.getAttribute('onclick') || row.dataset.rowClickBound) return;
      const titleEl = row.querySelector('.truncate, .log-title-clamp, .font-bold');
      const rawTitle = titleEl ? (titleEl.getAttribute('title') || titleEl.textContent || '') : '';
      const st = resolveStreamFromDomParts(row, row.textContent || '', rawTitle);
      if (!st || !st._uid) return;
      row.dataset.rowClickBound = '1';
      row.classList.add('cursor-pointer');
      row.addEventListener('click', (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('a, button')) return;
        if (typeof window.openSingleStreamModal === 'function') {
          window.openSingleStreamModal(st._uid);
        }
      });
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
        if (window.__probingStreamDurationOnly) return;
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
        if (window.__probingStreamDurationOnly) return res;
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
  // 全タブ・全Resultシート共通の色相＆明度トーン体系（イベント・ライブ・歌枠・Full・Short・配信を同一色相・ソフトパステル明度で統一）
  const DISTINCT_EVENT_TYPE_COLORS_LIGHT = {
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
    'オンラインライブ': '#72b8d6',
    'Online Live': '#72b8d6',
    'オンライン': '#72b8d6',
    '特典会': '#799fe0',
    'お話会': '#8588de',
    'チェキ会': '#8588de',
    'その他': '#9aa8ba'
  };

  const DISTINCT_EVENT_TYPE_COLORS_DARK = {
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
    'オンラインライブ': '#5ba4c4',
    'Online Live': '#5ba4c4',
    'オンライン': '#5ba4c4',
    '特典会': '#678ed2',
    'お話会': '#767ad0',
    'チェキ会': '#767ad0',
    'その他': '#8694a6'
  };

  const DISTINCT_EVENT_TYPE_COLORS = DISTINCT_EVENT_TYPE_COLORS_LIGHT;

  // セットリスト（歌枠・カラオケ・ライブ）：イベント＆Full動画と色相・明度を完全統一（蛍光シアン #57dfe1 や強すぎる赤ピンクを解消）
  const CALM_SETLIST_TYPE_COLORS_LIGHT = {
    '歌枠': '#a47ce0',
    'カラオケ': '#e6b368',
    'LIVE (solo)': '#e27b90',
    'LIVE(solo)': '#e27b90',
    'solo': '#e27b90',
    'LIVE (Comp)': '#799fe0',
    'LIVE(Comp)': '#799fe0',
    'Comp': '#799fe0',
    'LIVE (Guest)': '#6fb894',
    'LIVE(Guest)': '#6fb894',
    'Guest': '#6fb894'
  };

  const CALM_SETLIST_TYPE_COLORS_DARK = {
    '歌枠': '#986ed6',
    'カラオケ': '#d6a052',
    'LIVE (solo)': '#d46880',
    'LIVE(solo)': '#d46880',
    'solo': '#d46880',
    'LIVE (Comp)': '#678ed2',
    'LIVE(Comp)': '#678ed2',
    'Comp': '#678ed2',
    'LIVE (Guest)': '#55a37e',
    'LIVE(Guest)': '#55a37e',
    'Guest': '#55a37e'
  };

  // ライトモード用：他シートと色相・ソフトパステル明度を統一した配信カテゴリ配色
  const DISTINCT_STREAM_CAT_COLORS_LIGHT = {
    '雑談': '#6fb894',
    '歌枠': '#e6b368',
    'カラオケ': '#dea45e',
    '弾き語り': '#d6af64',
    'ゲーム': '#799fe0',
    'コラボ': '#72b8d6',
    '企画': '#e47e9e',
    '参加型企画': '#e282b8',
    '別枠': '#9aa8ba',
    'モノパレ': '#987ee0',
    'カメラ': '#e49670',
    '実写': '#e49670',
    '凸待ち': '#a47ce0',
    '飲酒': '#be88ca',
    'スペース': '#6ebbb4',
    'Space': '#6ebbb4',
    '告知': '#8588de',
    'YouTubeLive': '#e0726e',
    'YouTube Live': '#e0726e',
    '記念': '#e6a262',
    '同時視聴': '#829ce0',
    '作業': '#7ec0a8',
    'メン限': '#c29c7e',
    'YoutubeLive': '#e0726e',
    'マシュマロ': '#eca0ca',
    '削除済': '#bcc5d1',
    'その他': '#9aa8ba'
  };

  // ダークモード用：落ち着いた発色を維持し「企画（ローズピンク）」と「YoutubeLive（ウォームレッド）」を明確に分離
  const DISTINCT_STREAM_CAT_COLORS_DARK = {
    '雑談': '#55a37e',
    '歌枠': '#d6a052',
    'カラオケ': '#ca8c4a',
    '弾き語り': '#c2984e',
    'ゲーム': '#678ed2',
    'コラボ': '#5ba4c4',
    '企画': '#d86a96',
    '参加型企画': '#d470aa',
    '別枠': '#8694a6',
    'モノパレ': '#8a6ece',
    'カメラ': '#d2825b',
    '実写': '#d2825b',
    '凸待ち': '#986ed6',
    '飲酒': '#ae76bc',
    'スペース': '#52a29b',
    'Space': '#52a29b',
    '告知': '#767ad0',
    'YouTubeLive': '#d45c58',
    'YouTube Live': '#d45c58',
    '記念': '#d4904c',
    '同時視聴': '#6e88cc',
    '作業': '#62a08b',
    'メン限': '#ac8464',
    'YoutubeLive': '#d45c58',
    'マシュマロ': '#dc8eba',
    '削除済': '#a2acb9',
    'その他': '#7e8ca0'
  };

  const DISTINCT_STREAM_CAT_COLORS = DISTINCT_STREAM_CAT_COLORS_LIGHT;

  function syncFixedStreamCatGlobalMap() {
    const dark = typeof isDarkMode === 'function' && isDarkMode();
    if (typeof FIXED_STREAM_CAT_COLORS === 'object' && FIXED_STREAM_CAT_COLORS) {
      Object.assign(FIXED_STREAM_CAT_COLORS, dark ? DISTINCT_STREAM_CAT_COLORS_DARK : DISTINCT_STREAM_CAT_COLORS_LIGHT);
    }
    if (typeof FIXED_EVENT_TYPE_COLORS === 'object' && FIXED_EVENT_TYPE_COLORS) {
      Object.assign(FIXED_EVENT_TYPE_COLORS, dark ? DISTINCT_EVENT_TYPE_COLORS_DARK : DISTINCT_EVENT_TYPE_COLORS_LIGHT);
    }
    if (typeof FIXED_SETLIST_TYPE_COLORS === 'object' && FIXED_SETLIST_TYPE_COLORS) {
      Object.assign(FIXED_SETLIST_TYPE_COLORS, dark ? CALM_SETLIST_TYPE_COLORS_DARK : CALM_SETLIST_TYPE_COLORS_LIGHT);
    }
    if (typeof FIXED_YOUTUBE_CHANNEL_COLORS === 'object' && FIXED_YOUTUBE_CHANNEL_COLORS) {
      Object.assign(FIXED_YOUTUBE_CHANNEL_COLORS, dark ? UNIFIED_YOUTUBE_CH_COLORS_DARK : UNIFIED_YOUTUBE_CH_COLORS_LIGHT);
    }
    if (typeof FIXED_RELEASE_TYPE_COLORS === 'object' && FIXED_RELEASE_TYPE_COLORS) {
      Object.assign(FIXED_RELEASE_TYPE_COLORS, dark ? UNIFIED_RELEASE_TYPE_COLORS_DARK : UNIFIED_RELEASE_TYPE_COLORS_LIGHT);
    }
  }

  syncFixedStreamCatGlobalMap();

  const FALLBACK_DISTINCT_POOL_LIGHT = [
    '#74b8c2', '#e4ac6c', '#9094de', '#e088ae', '#84be84',
    '#78ace0', '#c88ec6', '#dc9c80', '#9aa8ba', '#a68ede'
  ];
  const FALLBACK_DISTINCT_POOL_DARK = [
    '#4f9da6', '#d18b4b', '#7378cf', '#cc6892', '#6ba368',
    '#4e8ec4', '#b870b5', '#c4795b', '#7c8ba1', '#8e74c9'
  ];
  const FALLBACK_DISTINCT_POOL = FALLBACK_DISTINCT_POOL_DARK;

  const CALM_FULL_VIDEO_COLORS = {
    soloLight: '#a47ce0',
    soloDark:  '#986ed6',
    collabLight: '#799fe0',
    collabDark:  '#678ed2',
    origLight: '#e27b90',
    origDark:  '#d46880',
    liveActionLight: '#6fb894',
    liveActionDark:  '#55a37e',
    vocaloidLight: '#e282b8',
    vocaloidDark:  '#d470aa'
  };

  const CALM_SHORT_CAT_COLORS = {
    shortOnlyLight: '#a47ce0',
    shortOnlyDark:  '#986ed6',
    fullRelLight:   '#799fe0',
    fullRelDark:    '#678ed2'
  };

  // クレジット別（Music/Illust/Movie/MIX）・Short Music・コラボ内訳等の多項目グラフ用16色ソフトハーモニーパレット
  const MULTI_SLICE_HARMONY_LIGHT = [
    '#a47ce0', '#72b8d6', '#6fb894', '#e6b368',
    '#e27b90', '#799fe0', '#9ec082', '#e49670',
    '#8588de', '#6ebbb4', '#dbbd78', '#e282b8',
    '#86a8d8', '#82c2a6', '#be88ca', '#e07c76'
  ];
  const MULTI_SLICE_HARMONY_DARK = [
    '#986ed6', '#5ba4c4', '#55a37e', '#d6a052',
    '#d46880', '#678ed2', '#86aa6a', '#d2825b',
    '#767ad0', '#52a29b', '#c6a862', '#d470aa',
    '#6e92c4', '#64a88c', '#ae76bc', '#cc6862'
  ];

  // 時間帯別（朝・昼・夕方・夜・深夜）統一ソフトパレット
  const CALM_TIME_OF_DAY_COLORS_LIGHT = {
    '朝':   '#e8be6b',
    '昼':   '#e6956e',
    '夕方': '#e27b90',
    '夜':   '#a47ce0',
    '深夜': '#799fe0'
  };
  const CALM_TIME_OF_DAY_COLORS_DARK = {
    '朝':   '#d6a854',
    '昼':   '#d2825b',
    '夕方': '#d46880',
    '夜':   '#986ed6',
    '深夜': '#678ed2'
  };

  // Youtubeチャンネル別 固定カラー（同じチャンネルは常に同じ色・外部チャンネルもチャンネル名ハッシュで一意固定）
  const UNIFIED_YOUTUBE_CH_COLORS_LIGHT = {
    '雪見サブ':     '#799fe0',
    'モノパレ':     '#a47ce0',
    'モノパレサブ': '#72b8d6',
    '雪見':         '#e27b90',
    '外部':         '#6fb894',
    '外部出演':     '#6fb894',
    'その他':       '#6fb894'
  };
  const UNIFIED_YOUTUBE_CH_COLORS_DARK = {
    '雪見サブ':     '#678ed2',
    'モノパレ':     '#986ed6',
    'モノパレサブ': '#5ba4c4',
    '雪見':         '#d46880',
    '外部':         '#55a37e',
    '外部出演':     '#55a37e',
    'その他':       '#55a37e'
  };
  const EXTERNAL_YT_CH_POOL_LIGHT = ['#6fb894', '#e6b368', '#6ebbb4', '#e49670', '#8588de', '#be88ca', '#9ec082', '#e282b8'];
  const EXTERNAL_YT_CH_POOL_DARK  = ['#55a37e', '#d6a052', '#52a29b', '#d2825b', '#767ad0', '#ae76bc', '#86aa6a', '#d470aa'];

  // Release種別 固定カラー
  const UNIFIED_RELEASE_TYPE_COLORS_LIGHT = {
    'Single': '#a47ce0',
    'Album':  '#be88ca',
    'EP':     '#e27b90',
    'Mini':   '#e27b90',
    '参加':   '#72b8d6',
    'その他': '#6fb894'
  };
  const UNIFIED_RELEASE_TYPE_COLORS_DARK = {
    'Single': '#986ed6',
    'Album':  '#ae76bc',
    'EP':     '#d46880',
    'Mini':   '#d46880',
    '参加':   '#5ba4c4',
    'その他': '#55a37e'
  };

  // 枠の長さ 7段階（~30m / 30m~ / 1h~ / 1.5h~ / 2h~ / 3h~ / 4h~）：彩度を抑えて目に優しく落ち着いたソフトグラデーション
  const STREAM_DURATION_GRADIENT_STOPS_LIGHT = ['#8bc3da', '#769bcb', '#6eb090', '#9ec082', '#dbbd78', '#d89872', '#d47685'];
  const STREAM_DURATION_GRADIENT_STOPS_DARK  = ['#75aec6', '#5f87ba', '#549979', '#86aa6a', '#c6a862', '#c4845e', '#c06474'];

  const CURATED_HEX_SET = new Set(
    [
      ...Object.values(DISTINCT_EVENT_TYPE_COLORS_LIGHT),
      ...Object.values(DISTINCT_EVENT_TYPE_COLORS_DARK),
      ...Object.values(CALM_SETLIST_TYPE_COLORS_LIGHT),
      ...Object.values(CALM_SETLIST_TYPE_COLORS_DARK),
      ...Object.values(DISTINCT_STREAM_CAT_COLORS_LIGHT),
      ...Object.values(DISTINCT_STREAM_CAT_COLORS_DARK),
      ...Object.values(CALM_FULL_VIDEO_COLORS),
      ...Object.values(CALM_SHORT_CAT_COLORS),
      ...MULTI_SLICE_HARMONY_LIGHT,
      ...MULTI_SLICE_HARMONY_DARK,
      ...Object.values(CALM_TIME_OF_DAY_COLORS_LIGHT),
      ...Object.values(CALM_TIME_OF_DAY_COLORS_DARK),
      ...Object.values(UNIFIED_YOUTUBE_CH_COLORS_LIGHT),
      ...Object.values(UNIFIED_YOUTUBE_CH_COLORS_DARK),
      ...EXTERNAL_YT_CH_POOL_LIGHT,
      ...EXTERNAL_YT_CH_POOL_DARK,
      ...Object.values(UNIFIED_RELEASE_TYPE_COLORS_LIGHT),
      ...Object.values(UNIFIED_RELEASE_TYPE_COLORS_DARK),
      ...STREAM_DURATION_GRADIENT_STOPS_LIGHT,
      ...STREAM_DURATION_GRADIENT_STOPS_DARK,
      ...FALLBACK_DISTINCT_POOL_LIGHT,
      ...FALLBACK_DISTINCT_POOL_DARK,
      '#e4e7f0',
      '#26213b'
    ].map(h => h.toLowerCase())
  );

  function getStreamDurationPaletteByCount(count, isDark) {
    if (window.__yukimiTabColorTheme && typeof window.__yukimiTabColorTheme.getDurationGradientPalette === 'function') {
      return window.__yukimiTabColorTheme.getDurationGradientPalette(count, isDark);
    }
    const stops = isDark ? STREAM_DURATION_GRADIENT_STOPS_DARK : STREAM_DURATION_GRADIENT_STOPS_LIGHT;
    const n = Math.max(1, Number(count) || 1);
    if (n === 1) return [stops[0]];
    if (n === 2) return [stops[0], stops[6]];
    if (n === 3) return [stops[0], stops[2], stops[6]];
    if (n === 4) return [stops[0], stops[2], stops[4], stops[6]];
    if (n === 5) return [stops[0], stops[2], stops[4], stops[5], stops[6]];
    if (n === 6) return [stops[0], stops[1], stops[2], stops[4], stops[5], stops[6]];
    if (n === 7) return stops.slice();
    return Array.from({ length: n }, (_, i) => stops[Math.min(stops.length - 1, Math.round((i / (n - 1)) * (stops.length - 1)))]);
  }

  function parseStreamDurationLabelSec(rawLabel) {
    if (window.__yukimiTabColorTheme && typeof window.__yukimiTabColorTheme.parseDurationLabelRangeSec === 'function') {
      return window.__yukimiTabColorTheme.parseDurationLabelRangeSec(rawLabel);
    }
    const s = String(rawLabel || '').normalize('NFKC').trim();
    if (!s || /(?:朝|昼|夕|夜|深夜|時(?!間))/.test(s) || /^\d{1,2}\s*[-~〜]\s*\d{1,2}$/.test(s)) return null;
    const sNorm = s.replace(/(\d+)\s*時間\s*(\d+)\s*分/g, (_, h, m) => `${Number(h) + Number(m) / 60}時間`);
    if (!/(?:時間|分|\d\s*(?:h|hr|hrs|m|min|mins)\b)/i.test(sNorm)) return null;
    const toSec = (numStr, unitStr, fb) => {
      const v = Number(numStr) || 0;
      const u = String(unitStr || fb || 'h').trim().toLowerCase();
      return /^(?:分|m|min|mins)$/.test(u) ? v * 60 : v * 3600;
    };
    const mRng = sNorm.match(/(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)?\s*[~〜\-ー－]+\s*(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)?/i);
    if (mRng) {
      const u2 = mRng[4] || mRng[2] || 'h';
      return { minSec: toSec(mRng[1], mRng[2] || u2, u2), maxSec: toSec(mRng[3], u2, 'h') };
    }
    const mLt = sNorm.match(/(?:^[~〜<＜≦≤]\s*(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)|(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)\s*(?:未満|以下))/i);
    if (mLt) return { minSec: 0, maxSec: toSec(mLt[1] || mLt[3], mLt[2] || mLt[4], 'h') };
    const mGt = sNorm.match(/(?:[>＞≧≥]\s*(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)|(\d+(?:\.\d+)?)\s*(時間|分|hrs?|h|mins?|m)\s*(?:[~〜+＋]|以上|超))/i);
    if (mGt) return { minSec: toSec(mGt[1] || mGt[3], mGt[2] || mGt[4], 'h'), maxSec: Infinity };
    return null;
  }

  // 該当年に 3h~ や 4h~ が0件でグラフから欠落していても、各時間区分の色が絶対にズレない閾値固定カラー解決
  function resolveCanonicalDurationStopColor(minSec, isDark) {
    const stops = isDark ? STREAM_DURATION_GRADIENT_STOPS_DARK : STREAM_DURATION_GRADIENT_STOPS_LIGHT;
    const s = Number(minSec) || 0;
    if (s < 1800)  return stops[0]; // ~30m  (水色)
    if (s < 3600)  return stops[1]; // 30m~  (青)
    if (s < 5400)  return stops[2]; // 1h~   (緑)
    if (s < 7200)  return stops[3]; // 1.5h~ (黄緑)
    if (s < 10800) return stops[4]; // 2h~   (黄)
    if (s < 14400) return stops[5]; // 3h~   (橙)
    return stops[6];                // 4h~   (赤)
  }

  function buildDurationColorMapAndCache(rawLabels, isDark, allowSchemaCache = false) {
    const parsed = [];
    (rawLabels || []).forEach((lbl, idx) => {
      const cleanLbl = String(lbl || '').trim();
      const rng = parseStreamDurationLabelSec(cleanLbl);
      if (rng) parsed.push({ label: cleanLbl, minSec: rng.minSec, maxSec: rng.maxSec, idx });
    });
    if (parsed.length < 2) return null;
    const ordered = parsed.slice().sort((a, b) => (a.minSec - b.minSec) || (a.maxSec - b.maxSec) || (a.idx - b.idx));
    for (let i = 0; i < ordered.length - 1; i++) {
      if (!Number.isFinite(ordered[i].maxSec) && ordered[i + 1].minSec > ordered[i].minSec) {
        ordered[i].maxSec = ordered[i + 1].minSec;
      }
    }
    const map = new Map();
    ordered.forEach(it => {
      map.set(it.label, resolveCanonicalDurationStopColor(it.minSec, isDark));
    });
    // 円グラフ（0件区分を除外する）等の部分ラベル配列で全7区分キャッシュを上書きしないよう厳格ガード
    const existingLen = Array.isArray(window.__capturedStreamDurationBuckets) ? window.__capturedStreamDurationBuckets.length : 0;
    if (allowSchemaCache && ordered.length >= Math.max(7, existingLen)) {
      window.__capturedStreamDurationBuckets = ordered.map(it => ({
        label: it.label,
        minSec: it.minSec,
        maxSec: it.maxSec,
        colorLight: resolveCanonicalDurationStopColor(it.minSec, false),
        colorDark: resolveCanonicalDurationStopColor(it.minSec, true)
      }));
    }
    return map;
  }

  function isKnownCustomFullVideoType(rawLabel) {
    const k = String(rawLabel || '').trim();
    if (!k || /^\d{4}\s*年?$/.test(k)) return false;
    if (/^(?:vocaloid|ボカロ|xfd|クロスフェード|teaser|ティザー)$/i.test(k)) return true;
    const low = k.toLowerCase();
    for (const mapName of ['FIXED_FULL_TYPE_COLORS', 'FULL_TYPE_COLORS']) {
      const m = window[mapName];
      if (m && typeof m === 'object') {
        if (Object.keys(m).some(key => key.trim().toLowerCase() === low)) return true;
      }
    }
    if (typeof appData === 'object' && appData && Array.isArray(appData.fullVideos)) {
      for (let i = 0; i < appData.fullVideos.length; i++) {
        const vt = appData.fullVideos[i] && appData.fullVideos[i].type;
        if (vt && String(vt).trim().toLowerCase() === low) return true;
      }
    }
    return false;
  }

  function resolveCalmFullVideoTypeHex(rawLabel, isDark) {
    const k = String(rawLabel || '').trim();
    if (!k || /^\d{4}\s*年?$/.test(k)) return null;
    if (/^(?:live\s*action|実写(?:動画|mv)?)$/i.test(k)) {
      return isDark ? CALM_FULL_VIDEO_COLORS.liveActionDark : CALM_FULL_VIDEO_COLORS.liveActionLight;
    }
    if (/^solo$/i.test(k)) return isDark ? CALM_FULL_VIDEO_COLORS.soloDark : CALM_FULL_VIDEO_COLORS.soloLight;
    if (/^collab$/i.test(k)) return isDark ? CALM_FULL_VIDEO_COLORS.collabDark : CALM_FULL_VIDEO_COLORS.collabLight;
    if (/^original$/i.test(k)) return isDark ? CALM_FULL_VIDEO_COLORS.origDark : CALM_FULL_VIDEO_COLORS.origLight;
    if (/^(?:vocaloid|ボカロ)$/i.test(k)) {
      return isDark ? CALM_FULL_VIDEO_COLORS.vocaloidDark : CALM_FULL_VIDEO_COLORS.vocaloidLight;
    }
    if (isKnownCustomFullVideoType(k)) {
      if (typeof window.__origConfigGetFullTypeColor === 'function') {
        const origC = window.__origConfigGetFullTypeColor(k);
        if (origC) return formatCleanBarColor(origC, origC, true, false);
      }
      return isDark ? CALM_FULL_VIDEO_COLORS.vocaloidDark : CALM_FULL_VIDEO_COLORS.vocaloidLight;
    }
    return null;
  }

  function resolveCalmShortCatHex(rawLabel, isDark) {
    const k = String(rawLabel || '').trim();
    if (!k) return null;
    if (/^shortのみ$/i.test(k)) return isDark ? CALM_SHORT_CAT_COLORS.shortOnlyDark : CALM_SHORT_CAT_COLORS.shortOnlyLight;
    if (/^full関連$/i.test(k)) return isDark ? CALM_SHORT_CAT_COLORS.fullRelDark : CALM_SHORT_CAT_COLORS.fullRelLight;
    return null;
  }

  function resolveCalmSetlistTypeHex(rawLabel, darkOpt) {
    const dark = typeof darkOpt === 'boolean' ? darkOpt : (typeof isDarkMode === 'function' && isDarkMode());
    const tbl = dark ? CALM_SETLIST_TYPE_COLORS_DARK : CALM_SETLIST_TYPE_COLORS_LIGHT;
    const k = String(rawLabel || '').trim();
    if (!k || /^\d{4}\s*年?$/.test(k)) return null;
    if (tbl[k]) return tbl[k];
    if (/歌枠/.test(k)) return tbl['歌枠'];
    if (/カラオケ/.test(k)) return tbl['カラオケ'];
    if (/live.*solo|^solo$/i.test(k)) return tbl['LIVE (solo)'];
    if (/live.*comp|^comp$/i.test(k)) return tbl['LIVE (Comp)'];
    if (/live.*guest|^guest$/i.test(k)) return tbl['LIVE (Guest)'];
    return null;
  }

  function isPlaceholderChartLabels(labelsList) {
    return (
      Array.isArray(labelsList) &&
      labelsList.length === 1 &&
      /^(?:データなし|該当なし|記録なし|なし|-|No\s*Data)$/i.test(String(labelsList[0] || '').trim())
    );
  }

  function isTimeOfDayChartLabel(rawLabel) {
    const s = String(rawLabel || '').normalize('NFKC').trim();
    if (!s) return false;
    return /^(?:朝|昼|夕方?|夜|深夜)(?:\s*[(（].*[)）])?$/.test(s) || /^\d{1,2}\s*[-~〜]\s*\d{1,2}時?$/.test(s);
  }

  function extractTimeOfDayCanonKey(rawLabel) {
    const s = String(rawLabel || '').normalize('NFKC').trim();
    if (/^深夜/.test(s)) return '深夜';
    if (/^朝/.test(s)) return '朝';
    if (/^昼/.test(s)) return '昼';
    if (/^夕/.test(s)) return '夕方';
    if (/^夜/.test(s)) return '夜';
    return '';
  }

  function resolveCalmTimeOfDayHex(rawLabel, darkOpt) {
    const canon = extractTimeOfDayCanonKey(rawLabel);
    if (!canon) return null;
    const dark = typeof darkOpt === 'boolean' ? darkOpt : (typeof isDarkMode === 'function' && isDarkMode());
    const tbl = dark ? CALM_TIME_OF_DAY_COLORS_DARK : CALM_TIME_OF_DAY_COLORS_LIGHT;
    return tbl[canon] || null;
  }

  function buildHarmoniousMultiSliceColors(labelsList, isDark) {
    const pal = isDark ? MULTI_SLICE_HARMONY_DARK : MULTI_SLICE_HARMONY_LIGHT;
    const slateHex = isDark ? '#8694a6' : '#9aa8ba';
    const n = Array.isArray(labelsList) ? labelsList.length : 0;
    return (labelsList || []).map((rawLbl, idx) => {
      const s = String(rawLbl || '').trim();
      if (/^(?:その他|他|other|others|未設定|不明|-)$/i.test(s)) {
        return slateHex;
      }
      let pIdx = idx % pal.length;
      // 最後のスライスが先頭スライスと同色になって隣接するのを防止
      if (n > 2 && idx === n - 1 && pIdx === 0) {
        pIdx = 2;
      }
      return pal[pIdx];
    });
  }

  function resolveUnifiedYoutubeChannelHex(rawCh, darkOpt) {
    const dark = typeof darkOpt === 'boolean' ? darkOpt : (typeof isDarkMode === 'function' && isDarkMode());
    const tbl = dark ? UNIFIED_YOUTUBE_CH_COLORS_DARK : UNIFIED_YOUTUBE_CH_COLORS_LIGHT;
    const rawStr = String(rawCh || '').trim();
    const normCh = (typeof normalizeYoutubeChannelName === 'function' ? normalizeYoutubeChannelName(rawStr) : rawStr).trim();
    const k = normCh || rawStr || '雪見サブ';

    if (tbl[k]) return tbl[k];
    if (/モノパレ.*サブ|mono\s*palette.*sub/i.test(k)) return tbl['モノパレサブ'];
    if (/モノパレ|mono\s*palette/i.test(k)) return tbl['モノパレ'];
    if (/雪見.*サブ|yukimi.*sub/i.test(k)) return tbl['雪見サブ'];
    if (/^(?:雪見|yukimi)$/i.test(k)) return tbl['雪見'];
    if (/^(?:外部|外部出演|その他|other)$/i.test(k)) return tbl['外部'];

    // 個別の外部チャンネル名は行番号ではなく「チャンネル名」のハッシュで常に一意の固有色を返す
    const cleanKey = k.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    let h = 0;
    for (let i = 0; i < cleanKey.length; i++) h = (h * 31 + cleanKey.charCodeAt(i)) >>> 0;
    const extPool = dark ? EXTERNAL_YT_CH_POOL_DARK : EXTERNAL_YT_CH_POOL_LIGHT;
    return extPool[h % extPool.length];
  }

  function resolveUnifiedReleaseTypeHex(rawTp, darkOpt) {
    const dark = typeof darkOpt === 'boolean' ? darkOpt : (typeof isDarkMode === 'function' && isDarkMode());
    const tbl = dark ? UNIFIED_RELEASE_TYPE_COLORS_DARK : UNIFIED_RELEASE_TYPE_COLORS_LIGHT;
    const k = String(rawTp || '').trim();
    if (!k) return tbl['Album'];
    if (tbl[k]) return tbl[k];
    if (/single|シングル/i.test(k)) return tbl['Single'];
    if (/ep|mini|ミニ/i.test(k)) return tbl['EP'];
    if (/album|アルバム/i.test(k)) return tbl['Album'];
    if (/参加|コンピ|comp|feat|guest/i.test(k)) return tbl['参加'];
    return tbl['その他'];
  }

  // ドーナツグラフの実描画スライス配列（labels + colors）と横のHTML凡例スウォッチを1対1で完全一致させる共通同期関数
  const _latestDoughnutPaletteByLegendId = new Map();
  const _observedLegendContainers = new Set();

  function findLegendRowSwatchEl(rowEl) {
    if (!rowEl || !rowEl.querySelector) return null;
    return (
      rowEl.querySelector('[style*="background"]') ||
      rowEl.querySelector('.rounded-full, .rounded-sm, .rounded-xs')
    );
  }

  function applyStoredPaletteToLegendDom(legendId) {
    const spec = _latestDoughnutPaletteByLegendId.get(legendId);
    if (!spec || !Array.isArray(spec.labels) || !Array.isArray(spec.colors) || !spec.colors.length) return;
    const leg = document.getElementById(legendId);
    if (!leg) return;
    const rows = Array.from(leg.children || []).filter(el => findLegendRowSwatchEl(el));
    if (!rows.length) return;

    // 1) 行数とラベル数が一致し順序も対応している場合は1対1インデックスで確実に一致
    if (rows.length === spec.labels.length) {
      const orderMatches = rows.every((rEl, idx) => {
        const lbl = String(spec.labels[idx] || '').trim();
        return !lbl || String(rEl.textContent || '').includes(lbl);
      });
      if (orderMatches) {
        rows.forEach((rEl, idx) => {
          const sw = findLegendRowSwatchEl(rEl);
          const col = spec.colors[idx];
          if (sw && col) {
            sw.style.background = col;
            sw.style.backgroundColor = col;
          }
        });
        return;
      }
    }

    // 2) フォールバック：長いラベル名から優先マッチ（「30m~」と「~30m」や「Online Live」と「Live」の部分一致衝突を防止）
    const pairs = spec.labels
      .map((lbl, idx) => ({ label: String(lbl || '').trim(), color: spec.colors[idx], idx }))
      .filter(p => p.label && p.color)
      .sort((a, b) => b.label.length - a.label.length || a.idx - b.idx);

    const usedPairIdx = new Set();
    rows.forEach(rEl => {
      const sw = findLegendRowSwatchEl(rEl);
      if (!sw) return;
      const txt = String(rEl.textContent || '').trim();
      let matched = pairs.find(p => !usedPairIdx.has(p.idx) && txt.startsWith(p.label));
      if (!matched) matched = pairs.find(p => !usedPairIdx.has(p.idx) && txt.includes(p.label));
      if (!matched) matched = pairs.find(p => txt.includes(p.label));
      if (matched) {
        usedPairIdx.add(matched.idx);
        sw.style.background = matched.color;
        sw.style.backgroundColor = matched.color;
      }
    });
  }

  function ensureLegendMutationObserver(legendId) {
    if (_observedLegendContainers.has(legendId) || typeof MutationObserver !== 'function') return;
    const leg = document.getElementById(legendId);
    if (!leg) return;
    _observedLegendContainers.add(legendId);
    const obs = new MutationObserver(() => {
      applyStoredPaletteToLegendDom(legendId);
    });
    obs.observe(leg, { childList: true });
  }

  function syncLegendContainerWithChart(legendId, labelsList, colorsList) {
    if (!legendId || !Array.isArray(colorsList) || !colorsList.length) return;
    _latestDoughnutPaletteByLegendId.set(legendId, {
      labels: Array.isArray(labelsList) ? labelsList.slice() : [],
      colors: colorsList.slice()
    });
    ensureLegendMutationObserver(legendId);
    applyStoredPaletteToLegendDom(legendId);
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        ensureLegendMutationObserver(legendId);
        applyStoredPaletteToLegendDom(legendId);
      });
    }
    setTimeout(() => {
      ensureLegendMutationObserver(legendId);
      applyStoredPaletteToLegendDom(legendId);
    }, 0);
  }

  function hashFallbackColor(normStr, isDark = false) {
    let h = 0;
    for (let i = 0; i < normStr.length; i++) h = (h * 31 + normStr.charCodeAt(i)) >>> 0;
    const pool = isDark ? FALLBACK_DISTINCT_POOL_DARK : FALLBACK_DISTINCT_POOL_LIGHT;
    return pool[h % pool.length];
  }

  function resolveDistinctEventTypeHex(type, darkOpt) {
    const dark = typeof darkOpt === 'boolean' ? darkOpt : (typeof isDarkMode === 'function' && isDarkMode());
    const tbl = dark ? DISTINCT_EVENT_TYPE_COLORS_DARK : DISTINCT_EVENT_TYPE_COLORS_LIGHT;
    const k = String(type || '').trim();
    if (!k) return tbl['Live'];
    if (tbl[k]) return tbl[k];

    const norm = k.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    for (const [key, val] of Object.entries(tbl)) {
      if (key.normalize('NFKC').toLowerCase().replace(/\s+/g, '') === norm) return val;
    }

    if (/オンライン|online|配信ライブ|無観客/i.test(k)) return tbl['Online Live'];
    if (/ファンミ|fan\s*meeting/i.test(k)) return tbl['ファンミ'];
    if (/リリイベ|リリース/i.test(k)) return tbl['リリイベ'];
    if (/お話会|お話し会|トーク会|チェキ|サイン|握手/i.test(k)) return tbl['お話会'];
    if (/特典会/i.test(k)) return tbl['特典会'];
    if (/guest|ゲスト|客演/i.test(k)) return tbl['LIVE (Guest)'];
    if (/ワンマン|oneman/i.test(k)) return tbl['ワンマン'];
    if (/ツアー|tour/i.test(k)) return tbl['ツアー'];
    if (/対バン|2man|3man|ツーマン|スリーマン/i.test(k)) return tbl['対バン'];
    if (/フェス|fes/i.test(k)) return tbl['フェス'];
    if (/ライブ|live/i.test(k)) return tbl['Live'];
    if (/その他|other/i.test(k)) return tbl['その他'];
    return hashFallbackColor(norm, dark);
  }

  function resolveDistinctStreamCatHex(tag, darkOpt) {
    const dark = typeof darkOpt === 'boolean' ? darkOpt : (typeof isDarkMode === 'function' && isDarkMode());
    const tbl = dark ? DISTINCT_STREAM_CAT_COLORS_DARK : DISTINCT_STREAM_CAT_COLORS_LIGHT;
    const k = String(tag || '').trim();
    if (!k) return tbl['雑談'];
    if (tbl[k]) return tbl[k];

    const norm = k.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    for (const [key, val] of Object.entries(tbl)) {
      if (key.normalize('NFKC').toLowerCase().replace(/\s+/g, '') === norm) return val;
    }

    if (/雑談/.test(k)) return tbl['雑談'];
    if (/歌枠|歌/.test(k)) return tbl['歌枠'];
    if (/カラオケ/.test(k)) return tbl['カラオケ'];
    if (/弾き語り/.test(k)) return tbl['弾き語り'];
    if (/ゲーム|game/i.test(k)) return tbl['ゲーム'];
    if (/コラボ|collab/i.test(k)) return tbl['コラボ'];
    if (/参加型/.test(k)) return tbl['参加型企画'];
    if (/企画/.test(k)) return tbl['企画'];
    if (/削除/.test(k)) return tbl['削除済'];
    if (/別枠/.test(k)) return tbl['別枠'];
    if (/モノパレ|monopale/i.test(k)) return tbl['モノパレ'];
    if (/カメラ|実写|手元/.test(k)) return tbl['カメラ'];
    if (/凸待ち|凸/.test(k)) return tbl['凸待ち'];
    if (/飲酒|晩酌|酒/.test(k)) return tbl['飲酒'];
    if (/スペース|space/i.test(k)) return tbl['スペース'];
    if (/youtubelive|youtube\s*live/i.test(k)) return tbl['YoutubeLive'];
    if (/告知|重大発表/.test(k)) return tbl['告知'];
    if (/マシュマロ/.test(k)) return tbl['マシュマロ'];
    if (/記念|誕生日|周年/.test(k)) return tbl['記念'];
    if (/同時視聴/.test(k)) return tbl['同時視聴'];
    if (/作業/.test(k)) return tbl['作業'];
    if (/メン限/.test(k)) return tbl['メン限'];
    if (/その他|other/i.test(k)) return tbl['その他'];
    return hashFallbackColor(norm, dark);
  }

  window.getEventTypeColor = resolveDistinctEventTypeHex;
  window.getStreamCatColor = resolveDistinctStreamCatHex;
  window.getYoutubeChannelColor = resolveUnifiedYoutubeChannelHex;
  window.getReleaseTypeColor = resolveUnifiedReleaseTypeHex;
  if (typeof window.getFullTypeColor === 'function' && !window.getFullTypeColor.__v211CalmLiveAction) {
    const origGetFullCol = window.getFullTypeColor;
    const wrappedGetFullCol = function (type) {
      const dark = typeof isDarkMode === 'function' && isDarkMode();
      const hit = resolveCalmFullVideoTypeHex(type, dark);
      return hit || origGetFullCol.apply(this, arguments);
    };
    wrappedGetFullCol.__v211CalmLiveAction = true;
    window.getFullTypeColor = wrappedGetFullCol;
  }

  if (typeof window.getShortCatColor === 'function' && !window.getShortCatColor.__v214ShortSync) {
    const origGetShortCol = window.getShortCatColor;
    const wrappedGetShortCol = function (cat) {
      const dark = typeof isDarkMode === 'function' && isDarkMode();
      const hit = resolveCalmShortCatHex(cat, dark);
      return hit || origGetShortCol.apply(this, arguments);
    };
    wrappedGetShortCol.__v214ShortSync = true;
    window.getShortCatColor = wrappedGetShortCol;
  }

  if (typeof window.getSetlistTypeColor === 'function' && !window.getSetlistTypeColor.__v228UnifiedSetlist) {
    const origGetSlCol = window.getSetlistTypeColor;
    const wrappedGetSlCol = function (tp, darkOpt) {
      const dark = typeof darkOpt === 'boolean' ? darkOpt : (typeof isDarkMode === 'function' && isDarkMode());
      const hit = resolveCalmSetlistTypeHex(tp, dark);
      return hit || origGetSlCol.apply(this, arguments);
    };
    wrappedGetSlCol.__v228UnifiedSetlist = true;
    window.getSetlistTypeColor = wrappedGetSlCol;
  }

  if (typeof window.toggleThemeMode === 'function' && !window.toggleThemeMode.__v228UnifiedThemeSync) {
    const origToggleTheme = window.toggleThemeMode;
    const wrappedToggleTheme = function () {
      setTimeout(syncFixedStreamCatGlobalMap, 0);
      const res = origToggleTheme.apply(this, arguments);
      syncFixedStreamCatGlobalMap();
      const tabRenderMap = {
        streaming: 'renderStreamingSection',
        event: 'renderEventSection',
        singing: 'renderSingingSection',
        music: 'renderMusicSection',
        release: 'renderReleaseSection',
        youtube: 'renderYoutubeSection',
        calendar: 'renderAutoCalSection',
        overview: 'renderOverviewSection'
      };
      const curTab = typeof activeTab !== 'undefined' ? String(activeTab || '') : '';
      const fnName = tabRenderMap[curTab];
      if (fnName && typeof window[fnName] === 'function') {
        try { window[fnName](); } catch (e) {}
      }
      return res;
    };
    wrappedToggleTheme.__v228UnifiedThemeSync = true;
    window.toggleThemeMode = wrappedToggleTheme;
  }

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

  function isCuratedCalmColor(col) {
    const s = String(col || '').trim().toLowerCase();
    if (!s) return false;
    if (CURATED_HEX_SET.has(s)) return true;
    const p = parseCssColorToRgba(s);
    if (p && p[3] >= 0.99) {
      return CURATED_HEX_SET.has(rgbToHexStr(p[0], p[1], p[2]).toLowerCase());
    }
    return false;
  }

  // ライトモード色補正で蛍光色（高明度×高彩度）に化けるのを防止し、調整済み固有色（#hex / rgb() 双方）はそのまま維持
  if (typeof window.softenColorForLightMode === 'function' && !window.softenColorForLightMode.__v166CleanHooked) {
    const origSoften = window.softenColorForLightMode;
    const wrappedSoften = function (col) {
      if (isCuratedCalmColor(col)) return col;
      const out = origSoften.apply(this, arguments);
      const parsed = parseCssColorToRgba(out);
      if (!parsed) return out;
      const [tr, tg, tb] = temperGlareWithoutMudRgb(parsed[0], parsed[1], parsed[2], false);
      if (parsed[3] < 0.99) return `rgba(${tr}, ${tg}, ${tb}, ${parsed[3]})`;
      return rgbToHexStr(tr, tg, tb);
    };
    wrappedSoften.__v166CleanHooked = true;
    window.softenColorForLightMode = wrappedSoften;
  }

  if (typeof window.getThemeDisplayColor === 'function' && !window.getThemeDisplayColor.__v226CuratedGuard) {
    const origGetThemeDisp = window.getThemeDisplayColor;
    const wrappedGetThemeDisp = function (col) {
      const dark = typeof isDarkMode === 'function' && isDarkMode();
      if (!dark && isCuratedCalmColor(col)) return col;
      return origGetThemeDisp.apply(this, arguments);
    };
    wrappedGetThemeDisp.__v226CuratedGuard = true;
    window.getThemeDisplayColor = wrappedGetThemeDisp;
  }

  function formatCleanBarColor(rawColor, sampleExisting, forceSolidForBar, skipPreSoften) {
    const dark = typeof isDarkMode === 'function' && isDarkMode();
    if (isCuratedCalmColor(rawColor)) {
      const cp = parseCssColorToRgba(rawColor);
      if (cp && forceSolidForBar) return rgbToHexStr(cp[0], cp[1], cp[2]);
      return rawColor;
    }
    const baseStr = (!dark && !skipPreSoften && typeof getThemeDisplayColor === 'function' && /^#/.test(String(rawColor || '')))
      ? getThemeDisplayColor(rawColor)
      : rawColor;
    const parsed = parseCssColorToRgba(baseStr) || parseCssColorToRgba(rawColor);
    if (!parsed) return baseStr;

    const [tr, tg, tb] = temperGlareWithoutMudRgb(parsed[0], parsed[1], parsed[2], dark);
    if (forceSolidForBar) {
      return rgbToHexStr(tr, tg, tb);
    }
    const sampleParsed = typeof sampleExisting === 'string' ? parseCssColorToRgba(sampleExisting) : null;
    const alpha = (sampleParsed && sampleParsed[3] < 0.99) ? sampleParsed[3] : parsed[3];
    return alpha < 0.99 ? `rgba(${tr}, ${tg}, ${tb}, ${alpha})` : rgbToHexStr(tr, tg, tb);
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

  const ALWAYS_INTEGER_COUNT_CANVAS_IDS = new Set([
    'chartOvStreams',
    'chartOvSinging',
    'chartOvEvents',
    'chartOvFull',
    'chartOvShort',
    'chartStreamMonthly',
    'chartEventMonthly',
    'chartFullMonthly',
    'chartShortMonthly',
    'chartSetlistSessionsMonthly',
    'chartSetlistMonthly'
  ]);

  const NEVER_INTEGER_AXIS_CANVAS_IDS = new Set([
    'chartOvHours',
    'chartStreamHoursMonthly'
  ]);

  function shouldEnforceIntegerValueAxis(canvasId, config) {
    if (!config || NEVER_INTEGER_AXIS_CANVAS_IDS.has(canvasId)) return false;
    const cType = String(config.type || '').toLowerCase();
    if (cType === 'doughnut' || cType === 'pie' || cType === 'radar' || cType === 'polararea') return false;
    if (ALWAYS_INTEGER_COUNT_CANVAS_IDS.has(canvasId)) return true;

    if (canvasId === 'chartArchiveCompare' || canvasId === 'chartStyleComparePair' || canvasId === 'chartStyleYearlyTrend') {
      const curMetric = (typeof archiveSelectedMetric !== 'undefined' && archiveSelectedMetric) ? String(archiveSelectedMetric) : '';
      if (curMetric !== 'hours') return true;
      // 配信時間であっても「回数」や「100%構成比」モードで全データが整数の場合は整数目盛りにする
      const dss = (config.data && Array.isArray(config.data.datasets)) ? config.data.datasets : [];
      let hasNumber = false;
      for (let i = 0; i < dss.length; i++) {
        const arr = Array.isArray(dss[i] && dss[i].data) ? dss[i].data : [];
        for (let j = 0; j < arr.length; j++) {
          const v = arr[j];
          if (v === null || v === undefined || v === '') continue;
          const n = Number(v);
          if (Number.isFinite(n)) {
            hasNumber = true;
            if (Math.abs(n - Math.round(n)) > 1e-4) return false;
          }
        }
      }
      return hasNumber;
    }
    return false;
  }

  function enforceIntegerCountAxisIfNeeded(canvasId, config) {
    if (!shouldEnforceIntegerValueAxis(canvasId, config)) return;
    config.options = config.options || {};
    config.options.scales = config.options.scales || {};
    const isHoriz = config.options.indexAxis === 'y';
    const axisKey = isHoriz ? 'x' : 'y';
    const scaleObj = config.options.scales[axisKey] || {};
    config.options.scales[axisKey] = scaleObj;

    scaleObj.beginAtZero = true;
    scaleObj.ticks = scaleObj.ticks || {};
    scaleObj.ticks.precision = 0;

    // データ最大値を計算（積み上げ時は各インデックスの正値合計、通常時は各系列の最大値）
    const dss = (config.data && Array.isArray(config.data.datasets)) ? config.data.datasets : [];
    const isStacked = !!scaleObj.stacked;
    let maxVal = 0;
    if (isStacked) {
      const sumsByIdx = new Map();
      dss.forEach(ds => {
        if (!ds || ds.hidden) return;
        const arr = Array.isArray(ds.data) ? ds.data : [];
        arr.forEach((v, idx) => {
          const n = Number(v);
          if (Number.isFinite(n) && n > 0) {
            sumsByIdx.set(idx, (sumsByIdx.get(idx) || 0) + n);
          }
        });
      });
      sumsByIdx.forEach(sumV => { if (sumV > maxVal) maxVal = sumV; });
    } else {
      dss.forEach(ds => {
        if (!ds || ds.hidden) return;
        const arr = Array.isArray(ds.data) ? ds.data : [];
        arr.forEach(v => {
          const n = Number(v);
          if (Number.isFinite(n) && n > maxVal) maxVal = n;
        });
      });
    }

    if (typeof scaleObj.max === 'number' && Number.isFinite(scaleObj.max) && !Number.isInteger(scaleObj.max)) {
      scaleObj.max = Math.max(1, Math.ceil(scaleObj.max));
    }
    if (typeof scaleObj.suggestedMax === 'number' && Number.isFinite(scaleObj.suggestedMax)) {
      scaleObj.suggestedMax = Math.max(1, Math.ceil(scaleObj.suggestedMax));
    } else if (maxVal < 1 && scaleObj.max === undefined) {
      scaleObj.suggestedMax = 1;
    }

    // 最大値が小さい場合（0〜8件）は 0.5 刻み等が絶対に出ないよう stepSize = 1 を明示
    if (maxVal <= 8 && (scaleObj.max === undefined || scaleObj.max <= 10) && !scaleObj.ticks.stepSize) {
      scaleObj.ticks.stepSize = 1;
    }

    if (!scaleObj.ticks.__v222IntCallbackWrapped) {
      const origCb = typeof scaleObj.ticks.callback === 'function' ? scaleObj.ticks.callback : null;
      const intCb = function (value, index, ticks) {
        const num = Number(value);
        if (Number.isFinite(num) && Math.abs(num - Math.round(num)) > 1e-6) {
          return null;
        }
        if (origCb) return origCb.call(this, value, index, ticks);
        return Number.isFinite(num) ? String(Math.round(num)) : value;
      };
      intCb.__v222IntCallbackWrapped = true;
      scaleObj.ticks.callback = intCb;
    }
  }

  if (typeof window.createChart === 'function' && !window.createChart.__evColorDistinctHooked) {
    const origCreateChart = window.createChart;
    const wrappedCreateChart = function (key, canvasId, config) {
      if (window.__probingStreamDurationOnly) {
        try {
          const darkProbe = typeof isDarkMode === 'function' && isDarkMode();
          const rawDatasets = (config && config.data && Array.isArray(config.data.datasets)) ? config.data.datasets : [];
          const rawLabels = (config && config.data && Array.isArray(config.data.labels)) ? config.data.labels : [];
          const dsList = rawDatasets.map(ds => String((ds && ds.label) || '').trim()).filter(Boolean);
          if (dsList.length >= 2 && (canvasId === 'chartStreamMonthly' || canvasId === 'chartStreamHoursMonthly')) {
            buildDurationColorMapAndCache(dsList, darkProbe, true);
          }

          if (!window.__capturedProbeStreamCharts) window.__capturedProbeStreamCharts = {};
          window.__capturedProbeStreamCharts[canvasId] = {
            labels: rawLabels.slice(),
            datasets: rawDatasets.map(ds => ({
              label: String((ds && ds.label) || '').trim(),
              data: Array.isArray(ds && ds.data) ? ds.data.map(v => Number(v) || 0) : []
            }))
          };
        } catch (e) {}
        return {
          destroy() {},
          update() {},
          resize() {},
          isDatasetVisible() { return true; },
          getDatasetMeta() { return { data: [] }; },
          data: (config && config.data) || { labels: [], datasets: [] },
          options: (config && config.options) || {},
          config: config || {}
        };
      }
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

          const darkNow = typeof isDarkMode === 'function' && isDarkMode();
          const isDoughnutOrPie = config.type === 'doughnut' || config.type === 'pie';

          const isEventStyleChart =
            (canvasId === 'chartStyleYearlyTrend' || canvasId === 'chartStyleComparePair') &&
            typeof archiveSelectedMetric !== 'undefined' &&
            archiveSelectedMetric === 'events';

          const hasKnownStreamTagDataset = datasets.some(ds => {
            const lbl = String((ds && ds.label) || '').trim();
            if (!lbl || /^\d{4}\s*年?$/.test(lbl) || isTimeOfDayChartLabel(lbl) || parseStreamDurationLabelSec(lbl)) return false;
            return Boolean(DISTINCT_STREAM_CAT_COLORS[lbl] || /^(?:雑談|歌枠|カラオケ|ゲーム|コラボ|企画|カメラ|別枠|告知|凸待ち|スペース|飲酒|マシュマロ|YoutubeLive)$/i.test(lbl));
          });
          const isStreamTagBarChart =
            (
              (canvasId === 'chartStyleYearlyTrend' || canvasId === 'chartStyleComparePair') &&
              typeof archiveSelectedMetric !== 'undefined' &&
              (archiveSelectedMetric === 'hours' || archiveSelectedMetric === 'streams') &&
              hasKnownStreamTagDataset
            ) ||
            (
              (canvasId === 'chartStreamMonthly' || canvasId === 'chartStreamHoursMonthly') &&
              hasKnownStreamTagDataset
            );

          if (typeof window.__bindOvMonthlyLegendClickBridge === 'function') {
            window.__bindOvMonthlyLegendClickBridge(canvasId, config);
          }
          enforceIntegerCountAxisIfNeeded(canvasId, config);

          syncFixedStreamCatGlobalMap();
          const dsLabelsList = datasets.map(ds => String((ds && ds.label) || '').trim()).filter(Boolean);
          const isPrimaryStreamDurBar = (canvasId === 'chartStreamMonthly' || canvasId === 'chartStreamHoursMonthly');
          const durationDsColorMap = (
            isPrimaryStreamDurBar ||
            canvasId === 'chartStyleYearlyTrend' ||
            canvasId === 'chartStyleComparePair'
          ) ? buildDurationColorMapAndCache(dsLabelsList, darkNow, isPrimaryStreamDurBar) : null;
          const durationCatColorMap = (canvasId === 'chartStreamCat' && labels.length >= 2)
            ? buildDurationColorMapAndCache(labels, darkNow, false)
            : null;

          const curArchMetric = (typeof archiveSelectedMetric !== 'undefined' && archiveSelectedMetric) ? String(archiveSelectedMetric) : '';
          const isFullVideoTypeChart =
            canvasId === 'chartFullMonthly' ||
            canvasId === 'chartFullType' ||
            ((canvasId === 'chartStyleYearlyTrend' || canvasId === 'chartStyleComparePair') &&
              curArchMetric === 'full' &&
              datasets.some(ds => resolveCalmFullVideoTypeHex(ds && ds.label, darkNow)));

          const isShortCatChart =
            canvasId === 'chartShortMonthly' ||
            canvasId === 'chartShortType' ||
            ((canvasId === 'chartStyleYearlyTrend' || canvasId === 'chartStyleComparePair') &&
              curArchMetric === 'short' &&
              datasets.some(ds => resolveCalmShortCatHex(ds && ds.label, darkNow)));

          const isSetlistTypeChart =
            canvasId === 'chartSetlistSessionsMonthly' ||
            canvasId === 'chartSetlistMonthly' ||
            ((canvasId === 'chartStyleYearlyTrend' || canvasId === 'chartStyleComparePair') &&
              curArchMetric === 'songs' &&
              datasets.some(ds => resolveCalmSetlistTypeHex(ds && ds.label, darkNow)));

          const isPlaceholderRing = isDoughnutOrPie && isPlaceholderChartLabels(labels);
          if (isDoughnutOrPie) {
            datasets.forEach(ds => {
              if (!ds) return;
              ds.borderWidth = 0;
            });
          }

          const isMultiSliceCreditDoughnut =
            !isPlaceholderRing && (
              canvasId === 'chartFullCredits' ||
              canvasId === 'chartShortComposers' ||
              (isDoughnutOrPie &&
                canvasId !== 'chartStreamCat' &&
                canvasId !== 'chartFullType' &&
                canvasId !== 'chartShortType' &&
                canvasId !== 'chartEventType')
            );

          const isTimeOfDayBarChart =
            isBarChart && datasets.some(ds => ds && isTimeOfDayChartLabel(ds.label));

          const isArchivePairChart =
            canvasId === 'chartArchiveRadar' || canvasId === 'chartArchiveCompare';

          if (isPlaceholderRing) {
            // 「データなし」（0本・該当なし）の空リングは主張を抑えたソフトグレーに統一
            const emptyHex = darkNow ? '#26213b' : '#e4e7f0';
            datasets.forEach(ds => {
              if (!ds) return;
              const len = Math.max(1, labels.length);
              ds.backgroundColor = Array(len).fill(emptyHex);
              ds.hoverBackgroundColor = Array(len).fill(emptyHex);
              ds.borderWidth = 0;
              ds.__v226LockedBg = ds.backgroundColor.slice();
            });
          } else if (isMultiSliceCreditDoughnut && datasets[0]) {
            // クレジット別（Music/Illust/Movie/MIX）および Short Music の多色ドーナツを Result と同トーンの16色ソフトハーモニーに統一
            const ds = datasets[0];
            const sliceColors = buildHarmoniousMultiSliceColors(labels, darkNow);
            ds.backgroundColor = sliceColors;
            ds.hoverBackgroundColor = sliceColors.slice();
            ds.borderWidth = 0;
          } else if (isArchivePairChart) {
            // 年度比較（活動バランス・月別比較）：基準年（ローズ）vs 比較対象年（スカイブルー）を統一トーンで描画
            const pairHexes = darkNow ? ['#d46880', '#5ba4c4'] : ['#e27b90', '#72b8d6'];
            datasets.forEach((ds, idx) => {
              if (!ds) return;
              const cHex = pairHexes[idx % pairHexes.length];
              if (config.type === 'radar' || canvasId === 'chartArchiveRadar') {
                const [r, g, b] = parseCssColorToRgba(cHex) || [226, 123, 144];
                const fillRgba = `rgba(${r}, ${g}, ${b}, ${darkNow ? 0.22 : 0.16})`;
                ds.borderColor = cHex;
                ds.backgroundColor = fillRgba;
                ds.pointBackgroundColor = cHex;
                ds.pointBorderColor = darkNow ? '#161227' : '#ffffff';
                ds.__v226LockedBg = fillRgba;
                ds.__v226LockedBorder = cHex;
                ds.__v230LockedPointBg = cHex;
              } else {
                ds.backgroundColor = cHex;
                ds.borderColor = cHex;
              }
            });
          } else if (durationCatColorMap && datasets.length === 1) {
            // 配信タブ円グラフ（枠の長さモード）：棒グラフと同一の7段階パレットを適用し横の凡例スウォッチも同期
            const ds = datasets[0];
            ds.backgroundColor = labels.map(lbl => durationCatColorMap.get(String(lbl || '').trim()) || formatCleanBarColor(resolveDistinctStreamCatHex(lbl, darkNow), null, true, true));
            ds.borderWidth = 0;
            syncLegendContainerWithChart('legendStreamCat', labels, ds.backgroundColor);
          } else if (durationDsColorMap) {
            datasets.forEach(ds => {
              const lbl = String((ds && ds.label) || '').trim();
              const dHex = durationDsColorMap.get(lbl);
              if (dHex) {
                ds.backgroundColor = dHex;
                ds.borderColor = dHex;
              }
            });
          } else if (isTimeOfDayBarChart) {
            datasets.forEach(ds => {
              if (!ds || ds.type === 'line') return;
              const hit = resolveCalmTimeOfDayHex(ds.label, darkNow);
              if (hit) {
                ds.backgroundColor = hit;
                ds.borderColor = hit;
              }
            });
          } else if (canvasId === 'chartStreamCat' && labels.length > 0 && datasets.length === 1) {
            const ds = datasets[0];
            const isTimeOfDayMode = labels.some(isTimeOfDayChartLabel);
            if (isTimeOfDayMode) {
              // 配信タブ円グラフ（時間帯モード）：時間帯ソフト5色パレットで棒グラフ＆横凡例と完全一致させる
              const origBg = Array.isArray(ds.backgroundColor) ? ds.backgroundColor : [];
              ds.backgroundColor = labels.map((lbl, idx) => {
                const hit = resolveCalmTimeOfDayHex(lbl, darkNow);
                if (hit) return hit;
                const rawC = origBg[idx] || '#a47ce0';
                return formatCleanBarColor(rawC, rawC, true, true);
              });
              syncLegendContainerWithChart('legendStreamCat', labels, ds.backgroundColor);
            } else {
              // 配信タブ円グラフ（カテゴリモード）：固有カテゴリ配色を適用し、右側の凡例スウォッチも同じ色に同期
              ds.backgroundColor = labels.map(lbl => formatCleanBarColor(resolveDistinctStreamCatHex(lbl, darkNow), null, true, true));
              syncLegendContainerWithChart('legendStreamCat', labels, ds.backgroundColor);
            }
          } else if (isFullVideoTypeChart) {
            if (datasets.length === 1 && labels.length > 0 && isDoughnutOrPie) {
              const ds = datasets[0];
              const origBg = Array.isArray(ds.backgroundColor) ? ds.backgroundColor : [];
              ds.backgroundColor = labels.map((lbl, idx) => {
                const hit = resolveCalmFullVideoTypeHex(lbl, darkNow);
                if (hit) return hit;
                const fb = origBg[idx] || '#9c54de';
                return formatCleanBarColor(fb, fb, true, false);
              });
            } else {
              datasets.forEach(ds => {
                if (!ds || ds.type === 'line') return;
                const hit = resolveCalmFullVideoTypeHex(ds.label, darkNow);
                if (hit) {
                  ds.backgroundColor = hit;
                  ds.borderColor = hit;
                } else if (typeof ds.backgroundColor === 'string') {
                  ds.backgroundColor = formatCleanBarColor(ds.backgroundColor, ds.backgroundColor, isStackedBar, false);
                  if (isStackedBar) ds.borderColor = ds.backgroundColor;
                }
              });
            }
          } else if (isShortCatChart) {
            if (datasets.length === 1 && labels.length > 0 && isDoughnutOrPie) {
              const ds = datasets[0];
              const origBg = Array.isArray(ds.backgroundColor) ? ds.backgroundColor : [];
              ds.backgroundColor = labels.map((lbl, idx) => {
                const hit = resolveCalmShortCatHex(lbl, darkNow);
                if (hit) return hit;
                const fb = origBg[idx] || CALM_SHORT_CAT_COLORS.shortOnlyLight;
                return formatCleanBarColor(fb, fb, true, false);
              });
            } else {
              datasets.forEach(ds => {
                if (!ds || ds.type === 'line') return;
                const hit = resolveCalmShortCatHex(ds.label, darkNow);
                if (hit) {
                  ds.backgroundColor = hit;
                  ds.borderColor = hit;
                } else if (typeof ds.backgroundColor === 'string') {
                  ds.backgroundColor = formatCleanBarColor(ds.backgroundColor, ds.backgroundColor, isStackedBar, false);
                  if (isStackedBar) ds.borderColor = ds.backgroundColor;
                }
              });
            }
          } else if (isSetlistTypeChart) {
            datasets.forEach(ds => {
              if (!ds || ds.type === 'line') return;
              const hit = resolveCalmSetlistTypeHex(ds.label, darkNow);
              if (hit) {
                ds.backgroundColor = hit;
                ds.borderColor = hit;
              } else if (typeof ds.backgroundColor === 'string') {
                ds.backgroundColor = formatCleanBarColor(ds.backgroundColor, ds.backgroundColor, isStackedBar, false);
                if (isStackedBar) ds.borderColor = ds.backgroundColor;
              }
            });
          } else if (isStreamTagBarChart) {
            datasets.forEach(ds => {
              const lbl = String((ds && ds.label) || '').trim();
              if (!lbl || /^\d{4}年/.test(lbl)) return;
              const hex = resolveDistinctStreamCatHex(lbl, darkNow);
              if (!Array.isArray(ds.backgroundColor)) {
                ds.backgroundColor = formatCleanBarColor(hex, ds.backgroundColor, true, true);
              }
              ds.borderColor = ds.backgroundColor;
            });
          } else if (canvasId === 'chartEventType' && labels.length > 0 && datasets.length === 1) {
            const ds = datasets[0];
            ds.backgroundColor = labels.map(lbl => formatCleanBarColor(resolveDistinctEventTypeHex(lbl, darkNow), null, true, true));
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
                  ? (lbl === 'リアル' ? (darkNow ? '#d46880' : '#e27b90') : (darkNow ? '#678ed2' : '#799fe0'))
                  : resolveDistinctEventTypeHex(lbl, darkNow);
                if (!Array.isArray(ds.backgroundColor)) {
                  ds.backgroundColor = formatCleanBarColor(hex, ds.backgroundColor, true, true);
                }
                ds.borderColor = ds.backgroundColor;
              });
            }
          } else if ((canvasId === 'chartStyleYearlyTrend' || canvasId === 'chartStyleComparePair') && isBarChart) {
            // 年間推移（コラボ内訳等の多系列スタイル棒グラフ）も16色ソフトハーモニーパレットで統一
            const multiColors = buildHarmoniousMultiSliceColors(datasets.map(d => (d && d.label) || ''), darkNow);
            datasets.forEach((ds, idx) => {
              if (!ds || ds.type === 'line') return;
              const cHex = multiColors[idx];
              if (cHex) {
                ds.backgroundColor = cHex;
                ds.borderColor = cHex;
              }
            });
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

          const shouldLockCuratedColors = Boolean(
            isPlaceholderRing ||
            isMultiSliceCreditDoughnut ||
            isArchivePairChart ||
            isTimeOfDayBarChart ||
            durationCatColorMap ||
            durationDsColorMap ||
            canvasId === 'chartStreamCat' ||
            canvasId === 'chartStyleYearlyTrend' ||
            canvasId === 'chartStyleComparePair' ||
            isFullVideoTypeChart ||
            isShortCatChart ||
            isSetlistTypeChart ||
            isStreamTagBarChart ||
            canvasId === 'chartEventType' ||
            canvasId === 'chartEventMonthly' ||
            isEventStyleChart
          );

          if (!isPlaceholderRing && config.type !== 'line' && config.type !== 'radar') {
            datasets.forEach(ds => {
              if (!ds || !ds.backgroundColor || ds.type === 'line' || ds.type === 'radar') return;
              if (Array.isArray(ds.backgroundColor)) {
                ds.hoverBackgroundColor = ds.backgroundColor.slice();
              } else if (typeof ds.backgroundColor === 'string') {
                ds.hoverBackgroundColor = ds.backgroundColor;
              }
              if (shouldLockCuratedColors) {
                ds.__v226LockedBg = Array.isArray(ds.backgroundColor) ? ds.backgroundColor.slice() : ds.backgroundColor;
                ds.__v226LockedBorder = Array.isArray(ds.borderColor) ? ds.borderColor.slice() : ds.borderColor;
              }
            });
          }
        }
      } catch (e) {}
      const retInst = origCreateChart.apply(this, arguments);
      const realChartInst = retInst
        || ((typeof chartInstances === 'object' && chartInstances && key) ? chartInstances[key] : null)
        || ((typeof Chart !== 'undefined' && Chart && typeof Chart.getChart === 'function') ? Chart.getChart(canvasId) : null);
      try {
        // origCreateChart (charts.js) 内部のライトモード彩度ブーストで書き換えられた場合も実インスタンスから確定パレット色を復元
        if (realChartInst && realChartInst.data && Array.isArray(realChartInst.data.datasets)) {
          let restoredAny = false;
          realChartInst.data.datasets.forEach((ds, idx) => {
            const srcDs = (config && config.data && Array.isArray(config.data.datasets)) ? config.data.datasets[idx] : null;
            const lockedBg = (ds && ds.__v226LockedBg) || (srcDs && srcDs.__v226LockedBg);
            const lockedBorder = (ds && ds.__v226LockedBorder) || (srcDs && srcDs.__v226LockedBorder);
            const lockedPointBg = (ds && ds.__v230LockedPointBg) || (srcDs && srcDs.__v230LockedPointBg);
            if (!lockedBg) return;
            if (JSON.stringify(ds.backgroundColor) !== JSON.stringify(lockedBg)) {
              ds.backgroundColor = Array.isArray(lockedBg) ? lockedBg.slice() : lockedBg;
              if (config.type !== 'radar' && ds.type !== 'line') {
                ds.hoverBackgroundColor = Array.isArray(lockedBg) ? lockedBg.slice() : lockedBg;
              }
              restoredAny = true;
            }
            if (lockedBorder !== undefined && JSON.stringify(ds.borderColor) !== JSON.stringify(lockedBorder)) {
              ds.borderColor = Array.isArray(lockedBorder) ? lockedBorder.slice() : lockedBorder;
              restoredAny = true;
            } else if (lockedBorder === undefined && !Array.isArray(lockedBg) && typeof lockedBg === 'string' && config.type !== 'radar' && ds.borderColor !== lockedBg) {
              ds.borderColor = lockedBg;
              restoredAny = true;
            }
            if (lockedPointBg !== undefined && ds.pointBackgroundColor !== lockedPointBg) {
              ds.pointBackgroundColor = lockedPointBg;
              restoredAny = true;
            }
          });
          if (restoredAny && typeof realChartInst.update === 'function') {
            realChartInst.update('none');
          }
        }

        const legendMap = {
          chartStreamCat: 'legendStreamCat',
          chartFullCredits: 'legendFullCredits',
          chartShortComposers: 'legendShortComposers'
        };
        const targetLegendId = legendMap[canvasId];
        if (targetLegendId && config && config.data && Array.isArray(config.data.datasets) && config.data.datasets[0]) {
          const finalBg = (realChartInst && realChartInst.data && realChartInst.data.datasets && realChartInst.data.datasets[0] && realChartInst.data.datasets[0].backgroundColor)
            || config.data.datasets[0].backgroundColor;
          if (Array.isArray(finalBg) && finalBg.length > 0) {
            syncLegendContainerWithChart(targetLegendId, config.data.labels || [], finalBg);
          }
        }
      } catch (e) {}
      return retInst;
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
    if ((chartInstances.fullMonthly || chartInstances.fullType || chartInstances.fullCredits || chartInstances.shortComposers) && typeof window.renderMusicSection === 'function') {
      try { window.renderMusicSection(); } catch (e) {}
    }
    if (typeof activeTab !== 'undefined' && activeTab === 'youtube' && typeof window.renderYoutubeSection === 'function') {
      try { window.renderYoutubeSection(); } catch (e) {}
    }
    if ((chartInstances.streamMonthly || chartInstances.streamHoursMonthly) && typeof window.renderStreamingSection === 'function') {
      try { window.renderStreamingSection(); } catch (e) {}
    }
    if ((chartInstances.setlistSessionsMonthly || chartInstances.setlistMonthly) && typeof window.renderSingingSection === 'function') {
      try { window.renderSingingSection(); } catch (e) {}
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
            <span class="log-title-clamp">${titleInner}</span>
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
// 外部リンク（ツイキャス・YouTube・ニコニコ・X等）のモーダル限定表示 ＆ 右下小サイズ配置 (v189)
// - メイン画面（各タブの一覧・ギャラリー・ランキング・インデックス履歴行）からは直接外部リンクを出さずモーダル起動に統一
// - 個別詳細モーダル（#detailModal）では外部リンクを右下に小さめ（.modal-discreet-ext-link）に集約表示
// =========================================================================
(function bindModalOnlyBottomRightDiscreetLinks() {
  let _activeSingleRecordCtx = null; // { kind, item }

  function compactExternalLinkBaseLabel(rawUrl, fallbackText) {
    const u = String(rawUrl || '').trim();
    const fb = String(fallbackText || '').replace(/[↗＞>›]+/g, '').trim();
    if (/本家|原曲/.test(fb)) {
      if (/nicovideo\.jp|nico\.ms/i.test(u)) return '本家 (ニコニコ)';
      if (/youtu\.be|youtube\.com/i.test(u)) return '本家 (YouTube)';
      return '本家リンク';
    }
    if (/twitcasting\.tv/i.test(u)) return 'ツイキャス';
    if (/youtu\.be|youtube\.com/i.test(u)) return 'YouTube';
    if (/nicovideo\.jp|nico\.ms/i.test(u)) return 'ニコニコ動画';
    if (/(?:x\.com|twitter\.com)\//i.test(u)) return 'X (Twitter)';
    if (/特設|配信|販売/.test(fb)) return '特設・配信リンク';
    if (fb && fb.length <= 14 && !/^https?:/i.test(fb)) {
      return fb.replace(/(?:で開く|を開く|で見る|を見る|で視聴|を視聴)$/g, '').trim() || '外部リンク';
    }
    return '外部リンク';
  }

  function normalizeLookupUrl(rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s || !/^https?:\/\//i.test(s)) return '';
    if (typeof extractYouTubeVideoId === 'function') {
      const yt = extractYouTubeVideoId(s);
      if (yt) return `yt:${yt}`;
    } else {
      const ym = s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?.*?v=|shorts\/|live\/|embed\/))([A-Za-z0-9_-]{11})/);
      if (ym) return `yt:${ym[1]}`;
    }
    if (typeof extractNicoVideoIdWithPrefix === 'function') {
      const nc = extractNicoVideoIdWithPrefix(s);
      if (nc) return `nc:${nc.toLowerCase()}`;
    } else {
      const nm = s.match(/(?:nicovideo\.jp\/watch\/|nico\.ms\/)((?:sm|nm|so)\d+)/i);
      if (nm) return `nc:${nm[1].toLowerCase()}`;
    }
    const xm = s.match(/(?:x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com)\/(?:[^/\s?#]+\/status|i\/status|i\/web\/status)\/(\d+)/i);
    if (xm) return `x:${xm[1]}`;
    const tcm = s.match(/twitcasting\.tv\/([^/\s?#]+)\/movie\/(\d+)/i);
    if (tcm) return `tc:${tcm[1].toLowerCase()}/${tcm[2]}`;
    return s.replace(/\/+$/, '').toLowerCase();
  }

  function findRecordByExternalUrl(rawUrl) {
    const key = normalizeLookupUrl(rawUrl);
    if (!key || typeof appData !== 'object' || !appData) return null;
    const defs = [
      ['full', 'fullVideos'],
      ['short', 'shortVideos'],
      ['stream', 'streams'],
      ['youtube', 'youtubeVideos'],
      ['event', 'events'],
      ['release', 'releases'],
      ['record', 'records'],
      ['notice', 'notices']
    ];
    for (const [kind, colKey] of defs) {
      const arr = Array.isArray(appData[colKey]) ? appData[colKey] : [];
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (!it) continue;
        const itUrl = (kind === 'stream' && typeof resolveStreamArchiveUrl === 'function')
          ? resolveStreamArchiveUrl(it)
          : String(it.url || '').trim();
        if (itUrl && normalizeLookupUrl(itUrl) === key) {
          return { kind, item: it };
        }
      }
    }
    return null;
  }

  function findRecordByUidOrRowText(rowEl) {
    if (!rowEl || typeof appData !== 'object' || !appData) return null;
    const innerAction = rowEl.querySelector('[onclick*="openStreamSetlistModal"], [onclick*="st_"], [onclick*="fv_"], [onclick*="sv_"], [onclick*="yt_"], [onclick*="ev_"], [onclick*="rel_"]');
    if (innerAction) {
      const oc = innerAction.getAttribute('onclick') || '';
      const um = oc.match(/['"]((st|fv|sv|yt|ev|rel)_[A-Za-z0-9_-]+)['"]/);
      if (um) {
        const uid = um[1];
        const prefixMap = {
          st: ['stream', 'streams'],
          fv: ['full', 'fullVideos'],
          sv: ['short', 'shortVideos'],
          yt: ['youtube', 'youtubeVideos'],
          ev: ['event', 'events'],
          rel: ['release', 'releases']
        };
        const pair = prefixMap[um[2]];
        if (pair && Array.isArray(appData[pair[1]])) {
          const hit = appData[pair[1]].find(x => x && x._uid === uid);
          if (hit) return { kind: pair[0], item: hit };
        }
      }
    }

    const rowTxt = String(rowEl.textContent || '');
    const { sk12, sk8 } = extractSortKeyFromDomText(rowTxt);
    if (!sk8) return null;
    const titleNode = rowEl.querySelector('.detail-title-clamp, .log-title-clamp, .font-bold');
    const normT = normalizeStreamDomMatchTitle(titleNode ? (titleNode.getAttribute('title') || titleNode.textContent || '') : '');

    const scanCols = [
      ['stream', 'streams'],
      ['full', 'fullVideos'],
      ['short', 'shortVideos'],
      ['youtube', 'youtubeVideos'],
      ['event', 'events'],
      ['release', 'releases']
    ];
    for (const [kind, colKey] of scanCols) {
      const arr = Array.isArray(appData[colKey]) ? appData[colKey] : [];
      if (sk12 && normT) {
        const exact = arr.find(x => x && String(x.sortKey || '') === sk12 && normalizeStreamDomMatchTitle(x.title) === normT);
        if (exact) return { kind, item: exact };
      }
      if (normT) {
        const dayHit = arr.find(x => x && String(x.sortKey || '').slice(0, 8) === sk8 && normalizeStreamDomMatchTitle(x.title) === normT);
        if (dayHit) return { kind, item: dayHit };
      }
    }
    return null;
  }

  function openModalForMatchedRecord(match) {
    if (!match || !match.item) return;
    const { kind, item } = match;
    if (kind === 'stream' && item._uid && typeof window.openSingleStreamModal === 'function') {
      window.openSingleStreamModal(item._uid);
    } else if ((kind === 'full' || kind === 'short') && item._uid && typeof window.openSingleVideoModal === 'function') {
      window.openSingleVideoModal(kind, item._uid);
    } else if (kind === 'youtube' && item._uid && typeof window.openSingleYoutubeModal === 'function') {
      window.openSingleYoutubeModal(item._uid);
    } else if (kind === 'event' && item._uid && typeof window.openSingleEventModal === 'function') {
      window.openSingleEventModal(item._uid);
    } else if (kind === 'release' && item._uid && typeof window.openSingleReleaseModal === 'function') {
      window.openSingleReleaseModal(item._uid);
    } else if (typeof window.openDirectRecordDetail === 'function') {
      window.openDirectRecordDetail(kind, item);
    }
  }

  function hasMediaChild(anchorEl) {
    return !!(anchorEl && anchorEl.querySelector && anchorEl.querySelector('img, canvas, video, .cal-thumb-box, .rel-jacket-box, .modal-thumb-sharp'));
  }

  function isStandaloneLinkActionAnchor(anchorEl, rawTxt) {
    if (hasMediaChild(anchorEl)) return false;
    const clean = String(rawTxt || '').replace(/\s+/g, '').trim();
    if (!clean || clean === '↗') return true;
    if (/^https?:\/\//i.test(clean)) return true;
    if (anchorEl.classList && (anchorEl.classList.contains('stream-ext-link-pill') || anchorEl.classList.contains('ev-setlist-btn'))) {
      return true;
    }
    return /^(?:アーカイブ|録画|ツイキャス|TwitCasting|YouTube|ニコニコ(?:動画)?|X(?:\(Twitter\))?|Twitter|配信(?:を開く|で見る|リンク|アーカイブ)?|動画(?:を開く|で見る|を見る|を視聴)?|視聴(?:する)?|開く|詳細(?:リンク|ページ|を見る|を開く)?|関連(?:リンク|URL|ページ)|特設(?:サイト|ページ|・配信.*)?|販売(?:ページ|サイト)?|配信・特設.*|本家.*|原曲.*|外部リンク|公式(?:サイト|ページ)?|リンク|URL)(?:を開く|で見る|を見る|で視聴|へ)?[↗›>]*$/i.test(clean);
  }

  function unwrapAnchorPreservingChildren(anchorEl) {
    const isBlockLike = hasMediaChild(anchorEl) || /\bblock\b|\bflex\b|\bgrid\b/.test(anchorEl.className || '');
    const repl = document.createElement(isBlockLike ? 'div' : 'span');
    if (anchorEl.className) {
      repl.className = anchorEl.className
        .replace(/\bhover:underline\b/g, '')
        .replace(/\bunderline\b/g, '')
        .trim();
    }
    if (anchorEl.getAttribute('style')) repl.setAttribute('style', anchorEl.getAttribute('style'));
    if (anchorEl.getAttribute('title')) repl.setAttribute('title', anchorEl.getAttribute('title'));

    while (anchorEl.firstChild) {
      repl.appendChild(anchorEl.firstChild);
    }
    Array.from(repl.querySelectorAll('span')).forEach(s => {
      if (!s.children.length && String(s.textContent || '').trim() === '↗') {
        s.remove();
      }
    });
    Array.from(repl.childNodes).forEach(n => {
      if (n.nodeType === Node.TEXT_NODE) {
        n.nodeValue = n.nodeValue.replace(/\s*↗\s*$/g, '');
      }
    });
    anchorEl.replaceWith(repl);
    return repl;
  }

  function removeAnchorAndEmptyWrapper(anchorEl, stopBoundaryEl) {
    const parent = anchorEl.parentElement;
    anchorEl.remove();
    if (
      parent &&
      parent !== stopBoundaryEl &&
      !/^(?:TD|TH|TR|TBODY|TABLE|MAIN|SECTION)$/i.test(parent.tagName) &&
      parent.children.length === 0 &&
      !String(parent.textContent || '').trim()
    ) {
      parent.remove();
    }
  }

  function bindClickableContainerIfNeeded(containerEl, matched) {
    if (!containerEl || !matched || containerEl.getAttribute('onclick') || containerEl.dataset.modalRowBound) return;
    if (containerEl.querySelector && containerEl.querySelector('[onclick*="openSingleReleaseModal"]')) return;
    containerEl.dataset.modalRowBound = '1';
    containerEl.classList.add('cursor-pointer');
    if (containerEl.tagName === 'TR') containerEl.classList.add('hover:bg-purple-50/40');
    containerEl.addEventListener('click', (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest('button, input, select, textarea, a')) return;
      openModalForMatchedRecord(matched);
    });
  }

  // 1) メイン画面（<main> 内すべてのタブ）：直接外部へ飛ぶリンクを廃止し、モーダル表示へ統一
  function stripMainTabExternalLinks(rootNode) {
    const mainEl = rootNode || document.querySelector('main');
    if (!mainEl) return;

    const anchors = Array.from(mainEl.querySelectorAll('a[href]'));
    anchors.forEach(a => {
      const href = String(a.getAttribute('href') || '').trim();
      if (!/^https?:\/\//i.test(href)) return;

      const rawTxt = String(a.textContent || '').trim();
      // インデックス（#expDetailPane）楽曲カルテ最上部の「本家」参照リンク（個別モーダルを持たない曲単位参照）のみ控えめ小ピルで残す
      const inExplorerSongHeader = !!a.closest('#expDetailPane') && !a.closest('table, tbody, tr') && (/^本家/.test(rawTxt) || a.dataset.expOrigManaged === '1');
      if (inExplorerSongHeader) {
        if (a.dataset.expOrigManaged !== '1') {
          a.className = 'modal-discreet-ext-link';
        }
        return;
      }

      const rowOrCard = a.closest('tr, .mv-gallery-card, [onclick]');
      const matched = findRecordByExternalUrl(href) || (rowOrCard ? findRecordByUidOrRowText(rowOrCard) : null);
      if (rowOrCard && matched) {
        bindClickableContainerIfNeeded(rowOrCard, matched);
      }

      if (isStandaloneLinkActionAnchor(a, rawTxt)) {
        // リリースカード等で他に詳細モーダルを開くボタンが無い場合は「詳細」ボタンへ変換、ある場合は除去
        const cardWrap = a.closest('#releaseBodyContainer > div > div');
        if (
          matched &&
          matched.kind === 'release' &&
          cardWrap &&
          !cardWrap.getAttribute('onclick') &&
          !cardWrap.querySelector('[onclick*="openSingleReleaseModal"]')
        ) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'px-2 py-0.5 rounded-[3px] border border-purple-200 bg-purple-50 hover:bg-purple-100 text-[10.5px] font-bold text-purple-800 cursor-pointer whitespace-nowrap';
          btn.textContent = '詳細';
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            openModalForMatchedRecord(matched);
          });
          a.replaceWith(btn);
          return;
        }
        removeAnchorAndEmptyWrapper(a, mainEl);
        return;
      }

      const unwrapped = unwrapAnchorPreservingChildren(a);
      if (!rowOrCard && matched) {
        bindClickableContainerIfNeeded(unwrapped, matched);
      }
    });

    // URL未登録の行でもクリックで個別詳細モーダルが開くよう主要リストテーブルを補完
    ['fullTableBody', 'shortTableBody'].forEach(tbId => {
      const tb = document.getElementById(tbId);
      if (!tb) return;
      const vKind = tbId === 'shortTableBody' ? 'short' : 'full';
      const arr = (typeof appData === 'object' && appData && Array.isArray(appData[vKind === 'short' ? 'shortVideos' : 'fullVideos']))
        ? appData[vKind === 'short' ? 'shortVideos' : 'fullVideos']
        : [];
      Array.from(tb.querySelectorAll('tr')).forEach(tr => {
        if (tr.getAttribute('onclick') || tr.dataset.modalRowBound || !tr.cells || tr.cells.length < 2) return;
        const { sk8 } = extractSortKeyFromDomText(tr.cells[0].textContent || '');
        const titleEl = tr.cells[1].querySelector('.log-title-clamp, .detail-title-clamp') || tr.cells[1];
        const nt = normalizeStreamDomMatchTitle(titleEl.getAttribute('title') || titleEl.textContent || '');
        if (!sk8 || !nt) return;
        const hit = arr.find(v => v && String(v.sortKey || '').slice(0, 8) === sk8 && normalizeStreamDomMatchTitle(v.title) === nt);
        if (hit) bindClickableContainerIfNeeded(tr, { kind: vKind, item: hit });
      });
    });

    // Releaseタブ等の「詳細モーダル」ボタン表記を「詳細」に統一
    Array.from(mainEl.querySelectorAll('#tab-release button, #releaseBodyContainer button, [onclick*="openSingleReleaseModal"]')).forEach(el => {
      if (!el || /^(?:TR|TBODY|TABLE|SECTION)$/i.test(el.tagName)) return;
      if (el.querySelector && el.querySelector('img, canvas, .rel-jacket-box, table, div')) return;
      const tx = String(el.textContent || '').trim();
      if (!tx || tx.length > 28) return;
      if (/^(?:Releaseの?|リリースの?)?(?:収録曲[・･/\s]*)?詳細モーダル(?:を開く|を見る)?\s*[›▸>]*$/i.test(tx)) {
        el.textContent = '詳細';
      } else if (/詳細モーダル/.test(tx)) {
        el.textContent = tx.replace(/(?:Releaseの?|リリースの?)?詳細モーダル(?:を開く|を見る)?/gi, '詳細').trim();
      }
    });
  }

  // 2) 詳細モーダル（#detailModalBody）：
  //    - 一覧テーブル型モーダルでは行内の直接リンクを解除し、行クリック→個別詳細モーダルへ統一
  //    - 個別詳細モーダルでは全ての外部リンクを右下（.modal-bottom-right-links）に小さく集約表示
  function relocateDetailModalLinksToBottomRight() {
    const bodyEl = document.getElementById('detailModalBody');
    if (!bodyEl) return;

    const modalTitleEl = document.getElementById('detailModalTitle');
    if (modalTitleEl && /詳細モーダル/.test(modalTitleEl.textContent || '')) {
      modalTitleEl.textContent = String(modalTitleEl.textContent || '')
        .replace(/(?:Releaseの?|リリースの?)?詳細モーダル/gi, '詳細')
        .trim();
    }
    Array.from(bodyEl.querySelectorAll('button, span')).forEach(node => {
      if (node.children && node.children.length > 0) return;
      const tx = String(node.textContent || '').trim();
      if (!tx || !/詳細モーダル/.test(tx)) return;
      if (/^(?:Releaseの?|リリースの?)?(?:収録曲[・･/\s]*)?詳細モーダル(?:を開く|を見る)?\s*[›▸>]*$/i.test(tx)) {
        node.textContent = '詳細';
      } else {
        node.textContent = tx.replace(/(?:Releaseの?|リリースの?)?詳細モーダル(?:を開く|を見る)?/gi, '詳細').trim();
      }
    });

    const prevFooters = bodyEl.querySelectorAll('.modal-bottom-right-links');
    prevFooters.forEach(f => f.remove());

    // A) モーダル内に一覧テーブル（table.detail-modal-table）や日別予定行がある場合：行内の直接外部リンクを解除
    const listRowSelector = 'table.detail-modal-table tbody tr, [onclick*="openAutoCalItemDetail"], .rel-track-row';
    Array.from(bodyEl.querySelectorAll('table.detail-modal-table a[href], [onclick*="openAutoCalItemDetail"] a[href], .rel-track-grid a[href]')).forEach(a => {
      const href = String(a.getAttribute('href') || '').trim();
      if (!/^https?:\/\//i.test(href)) return;
      const row = a.closest(listRowSelector);
      const matched = findRecordByExternalUrl(href) || (row ? findRecordByUidOrRowText(row) : null);
      if (row && matched) {
        bindClickableContainerIfNeeded(row, matched);
      }
      const rawTxt = String(a.textContent || '').trim();
      if (isStandaloneLinkActionAnchor(a, rawTxt)) {
        removeAnchorAndEmptyWrapper(a, row || bodyEl);
      } else {
        unwrapAnchorPreservingChildren(a);
      }
    });

    // URLなし行も含め、一覧テーブルモーダル内の各行クリックで個別詳細モーダルを開けるよう補完
    if (!_activeSingleRecordCtx) {
      Array.from(bodyEl.querySelectorAll('table.detail-modal-table tbody tr')).forEach(tr => {
        if (tr.getAttribute('onclick') || tr.dataset.modalRowBound) return;
        const matched = findRecordByUidOrRowText(tr);
        if (matched) bindClickableContainerIfNeeded(tr, matched);
      });
    }

    // C) モーダル内の作品・活動一覧テーブル（日付＋タイトル列を持ち、サムネ列が未付与のもの）へ自動でサムネイル列を補完
    Array.from(bodyEl.querySelectorAll('table.detail-modal-table')).forEach(tbl => {
      if (tbl.dataset.hasThumbs === '1') return;
      if (tbl.querySelector('tbody img, tbody .modal-thumb-sharp')) {
        tbl.dataset.hasThumbs = '1';
        return;
      }
      const headRow = tbl.querySelector('thead tr');
      const bodyRows = Array.from(tbl.querySelectorAll('tbody tr'));
      if (!headRow || !bodyRows.length) return;
      const headTexts = Array.from(headRow.children).map(th => String(th.textContent || '').trim());
      if (!headTexts[0]) return; // 既に先頭が空ヘッダー（サムネ枠）ならスキップ
      const joinedHead = headTexts.join('|');
      const hasDateCol = /(?:日付|投稿日|配信日時|日時|開催日|リリース日)/.test(joinedHead);
      const hasTitleCol = /タイトル/.test(joinedHead);
      const isNonWorkTable = /(?:曲名|曲順|コラボ・共演相手|クリエイター)/.test(joinedHead);
      if (!hasDateCol || !hasTitleCol || isNonWorkTable) return;

      const rowMatches = bodyRows.map(tr => findRecordByUidOrRowText(tr));
      const resolveThumbForMatch = (m) => {
        if (!m || !m.item) return '';
        const it = m.item;
        if (m.kind === 'release') return String(it.thumb || '').trim();
        if (m.kind === 'full' || m.kind === 'short' || m.kind === 'youtube') {
          const direct = String(it.thumbUrl || it.thumb || '').trim();
          if (typeof getVideoThumbnailInfo === 'function') {
            try {
              const inf = getVideoThumbnailInfo(it.url || '', direct);
              if (inf && inf.thumbUrl) return String(inf.thumbUrl).trim();
            } catch (e) {}
          }
          return direct;
        }
        const direct = String(it.thumb || it.thumbUrl || '').trim();
        if (direct) return direct;
        if (m.kind === 'stream' && it.linkId && appData && Array.isArray(appData.streams)) {
          const sib = appData.streams.find(s => s && s.linkId === it.linkId && String(s.thumb || '').trim());
          if (sib) return String(sib.thumb).trim();
        }
        if (it.url && typeof getVideoThumbnailInfo === 'function') {
          try {
            const inf = getVideoThumbnailInfo(it.url, '');
            if (inf && inf.thumbUrl) return String(inf.thumbUrl).trim();
          } catch (e) {}
        }
        return '';
      };

      const hasAnyThumb = rowMatches.some(m => !!resolveThumbForMatch(m));
      if (!hasAnyThumb) return;

      tbl.dataset.hasThumbs = '1';
      const th = document.createElement('th');
      th.className = 'py-1.5 px-2 w-24';
      headRow.insertBefore(th, headRow.firstChild);

      bodyRows.forEach((tr, idx) => {
        const m = rowMatches[idx];
        if (m) bindClickableContainerIfNeeded(tr, m);
        const td = document.createElement('td');
        td.className = 'py-1.5 px-2 w-24 whitespace-nowrap';
        const src = resolveThumbForMatch(m);
        if (m && src) {
          const cleanT = cleanSingleLineField(m.item.title || '');
          const pos = m.item.thumbPos || '50% 50%';
          const posStyle = (pos && typeof normalizeThumbPos === 'function') ? `object-position:${normalizeThumbPos(pos)};` : '';
          let html = '';
          if (m.kind === 'release' && typeof renderCalModalReleaseThumbHtml === 'function') {
            try { html = renderCalModalReleaseThumbHtml(src, cleanT, pos, m.item._uid, ''); } catch (e) {}
          } else if ((m.kind === 'full' || m.kind === 'short' || m.kind === 'youtube') && typeof renderVideoThumbHtml === 'function') {
            try { html = renderVideoThumbHtml(m.item.url || '', cleanT, m.item.thumbUrl || src, pos, m.item._uid); } catch (e) {}
          } else if (typeof renderStreamThumbHtml === 'function') {
            try { html = renderStreamThumbHtml(src, cleanT, pos, m.item._uid); } catch (e) {}
          }
          if (!html || !/<img\b/i.test(html)) {
            const boxCls = m.kind === 'release'
              ? 'modal-thumb-sharp modal-thumb-release-sq'
              : 'modal-thumb-sharp w-20 aspect-video bg-slate-100 overflow-hidden shrink-0';
            html = `<div class="${boxCls}"><img src="${escapeHtml(src)}" alt="${escapeHtml(cleanT)}" loading="lazy" referrerpolicy="no-referrer" style="${posStyle}" class="w-full h-full object-cover" onerror="this.parentElement.style.visibility='hidden'" /></div>`;
          }
          td.innerHTML = html;
        } else {
          td.innerHTML = '<div class="modal-thumb-sharp modal-thumb-fallback-box">-</div>';
        }
        tr.insertBefore(td, tr.firstChild);
      });
    });

    // B) 個別詳細モーダル本体（および単一セトリモーダル上部等、一覧テーブル外のリンク）を回収して右下へ小さく配置
    const collectedEntries = []; // { url, normKey, baseLabel }
    const seenNormKeys = new Set();
    const pushCollected = (rawUrl, hintLabel) => {
      const u = String(rawUrl || '').trim();
      if (!/^https?:\/\//i.test(u)) return;
      const nk = normalizeLookupUrl(u) || u;
      if (seenNormKeys.has(nk)) return;
      seenNormKeys.add(nk);
      collectedEntries.push({
        url: u,
        normKey: nk,
        baseLabel: compactExternalLinkBaseLabel(u, hintLabel)
      });
    };

    Array.from(bodyEl.querySelectorAll('a[href]')).forEach(a => {
      if (a.closest('table.detail-modal-table, [onclick*="openAutoCalItemDetail"], .rel-track-grid')) return;
      const href = String(a.getAttribute('href') || '').trim();
      if (!/^https?:\/\//i.test(href)) return;
      const rawTxt = String(a.textContent || '').trim();
      pushCollected(href, rawTxt);

      if (isStandaloneLinkActionAnchor(a, rawTxt)) {
        removeAnchorAndEmptyWrapper(a, bodyEl);
      } else {
        unwrapAnchorPreservingChildren(a);
      }
    });

    // レコード情報からリンクを確実に補完（連結された複数枠のツイキャスURLや本家URLにも対応）
    if (_activeSingleRecordCtx && _activeSingleRecordCtx.item) {
      const { kind, item } = _activeSingleRecordCtx;
      if (kind === 'stream') {
        const linkedGrp = typeof getLinkedStreamGroup === 'function' ? getLinkedStreamGroup(item) : [item];
        (Array.isArray(linkedGrp) && linkedGrp.length ? linkedGrp : [item]).forEach(stPart => {
          if (!stPart) return;
          const u = typeof resolveStreamArchiveUrl === 'function'
            ? resolveStreamArchiveUrl(stPart)
            : String(stPart.url || '').trim();
          if (u) pushCollected(u, '');
        });
      } else {
        const mainUrl = String(item.url || '').trim();
        if (mainUrl) pushCollected(mainUrl, kind === 'release' ? '特設・配信リンク' : '');
      }

      if (kind === 'full' || kind === 'short') {
        const origUrl = String(
          item.origUrl ||
          (typeof getSongOrigUrl === 'function' ? getSongOrigUrl(item.title || '') : '') ||
          ''
        ).trim();
        if (origUrl) pushCollected(origUrl, '本家');
      }
    }

    if (!collectedEntries.length) return;

    // 同一ラベルが複数ある場合（枠取り直しによるツイキャス2枠など）は (1), (2) を付与
    const labelTotals = {};
    collectedEntries.forEach(e => {
      labelTotals[e.baseLabel] = (labelTotals[e.baseLabel] || 0) + 1;
    });
    const labelSeq = {};

    const footer = document.createElement('div');
    footer.className = 'modal-bottom-right-links';
    const isSingleLink = collectedEntries.length === 1;
    collectedEntries.forEach(e => {
      let disp = e.baseLabel;
      if (labelTotals[e.baseLabel] > 1) {
        labelSeq[e.baseLabel] = (labelSeq[e.baseLabel] || 0) + 1;
        disp = `${e.baseLabel} (${labelSeq[e.baseLabel]})`;
      }
      const link = document.createElement('a');
      link.href = e.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'modal-discreet-ext-link';
      if (isSingleLink) {
        link.innerHTML = `<span class="hidden sm:inline">${escapeHtml(disp)} </span><span>↗</span>`;
      } else {
        const shortMobilePrefix = /^本家/.test(disp)
          ? '本家 '
          : (labelTotals[e.baseLabel] > 1 ? `${labelSeq[e.baseLabel]} ` : '');
        link.innerHTML = `<span class="sm:hidden">${escapeHtml(shortMobilePrefix)}</span><span class="hidden sm:inline">${escapeHtml(disp)} </span><span>↗</span>`;
      }
      link.title = `${disp} (${e.url})`;
      link.setAttribute('aria-label', disp);
      footer.appendChild(link);
    });
    bodyEl.appendChild(footer);
  }

  function attachModalAndMainLinkHooks() {
    const wrapSingleOpener = (fnName, resolveCtxFn) => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v189DiscreetLinkHooked) return;
      const orig = window[fnName];
      const wrapped = function () {
        const prevCtx = _activeSingleRecordCtx;
        _activeSingleRecordCtx = resolveCtxFn.apply(this, arguments) || prevCtx || null;
        try {
          const res = orig.apply(this, arguments);
          relocateDetailModalLinksToBottomRight();
          return res;
        } finally {
          _activeSingleRecordCtx = prevCtx;
        }
      };
      wrapped.__v189DiscreetLinkHooked = true;
      Object.keys(orig).forEach(k => {
        if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
      });
      window[fnName] = wrapped;
    };

    wrapSingleOpener('openDirectRecordDetail', (kind, item) => (item ? { kind, item } : null));
    wrapSingleOpener('openSingleStreamModal', (uid) => ({
      kind: 'stream',
      item: (appData && Array.isArray(appData.streams) ? appData.streams : []).find(x => x && x._uid === uid) || null
    }));
    wrapSingleOpener('openSingleVideoModal', (kind, uid) => ({
      kind: kind === 'short' ? 'short' : 'full',
      item: ((appData && Array.isArray(kind === 'short' ? appData.shortVideos : appData.fullVideos))
        ? (kind === 'short' ? appData.shortVideos : appData.fullVideos)
        : []).find(x => x && x._uid === uid) || null
    }));
    wrapSingleOpener('openSingleYoutubeModal', (uid) => ({
      kind: 'youtube',
      item: (appData && Array.isArray(appData.youtubeVideos) ? appData.youtubeVideos : []).find(x => x && x._uid === uid) || null
    }));
    wrapSingleOpener('openSingleEventModal', (uid) => ({
      kind: 'event',
      item: (appData && Array.isArray(appData.events) ? appData.events : []).find(x => x && x._uid === uid) || null
    }));
    wrapSingleOpener('openSingleReleaseModal', (uid) => ({
      kind: 'release',
      item: (appData && Array.isArray(appData.releases) ? appData.releases : []).find(x => x && x._uid === uid) || null
    }));

    if (typeof window.openDetailModal === 'function' && !window.openDetailModal.__v189DiscreetLinkHooked) {
      const origOpen = window.openDetailModal;
      const wrappedOpen = function () {
        const res = origOpen.apply(this, arguments);
        try { relocateDetailModalLinksToBottomRight(); } catch (e) {}
        return res;
      };
      wrappedOpen.__v189DiscreetLinkHooked = true;
      Object.keys(origOpen).forEach(k => {
        if (k.startsWith('__') && !(k in wrappedOpen)) wrappedOpen[k] = origOpen[k];
      });
      window.openDetailModal = wrappedOpen;
    }

    const mainEl = document.querySelector('main');
    if (mainEl && typeof MutationObserver === 'function' && !mainEl.__v189LinkObserverAttached) {
      mainEl.__v189LinkObserverAttached = true;
      let scheduled = false;
      const obs = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
          scheduled = false;
          try { stripMainTabExternalLinks(mainEl); } catch (e) {}
        });
      });
      obs.observe(mainEl, { childList: true, subtree: true });
    }

    try { stripMainTabExternalLinks(mainEl); } catch (e) {}
  }

  attachModalAndMainLinkHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachModalAndMainLinkHooks, { once: true });
  }
})();

// =========================================================================
// 対象年「今年のみ」選択 ＆ ライトボックスモーダル小画面タイトル全幅・「↗」コンパクト化 (v191)
// =========================================================================
(function bindCurrentYearSelectorAndCompactLightbox() {
  // 1) 「今年のみ」ボタン：現在の暦年（今年）を単年選択（来年以降のデータがあっても今年を優先）
  window.selectCurrentTargetYearOnly = function () {
    const currentY = new Date().getFullYear();
    const avail = (typeof getAvailableYears === 'function' ? getAvailableYears() : [])
      .map(Number)
      .filter(Number.isFinite);
    let targetY = currentY;
    if (avail.length > 0 && !avail.includes(currentY)) {
      const pastOrCur = avail.filter(y => y <= currentY);
      targetY = pastOrCur.length > 0 ? Math.max(...pastOrCur) : Math.max(...avail);
    }
    if (typeof window.selectSingleTargetYear === 'function') {
      window.selectSingleTargetYear(targetY);
    } else if (typeof window.applySelectedYearSpec === 'function') {
      window.applySelectedYearSpec(String(targetY));
    }
  };
  window.selectLatestTargetYearOnly = window.selectCurrentTargetYearOnly;

  function syncYearFilterCurrentBtnLabel() {
    const btn = document.getElementById('yearFilterCurrentOnlyBtn');
    if (btn && btn.textContent !== '今年のみ') {
      btn.textContent = '今年のみ';
    }
  }

  // 2) ライトボックス（#imageLightboxOverlay）：
  //    - 1段目＝全幅タイトル ／ 2段目＝日時・サブ情報 ＋ 右下コンパクト「↗」「×」へ整形
  //    - 下段のセットリスト遷移ボタン（closeImageLightbox(); openStreamSetlistModal(...) 等）は「×」化せず元の表示を維持
  //    - Releaseの詳細モーダル遷移ボタン（openSingleReleaseModal / 詳細モーダル）は「詳細」に名称変更
  function isPureLightboxCloseButton(btn, imgEl) {
    if (!btn || (imgEl && btn.contains(imgEl))) return false;
    const oc = String(btn.getAttribute('onclick') || '');
    const fnSrc = (!oc && typeof btn.onclick === 'function') ? Function.prototype.toString.call(btn.onclick) : '';
    const combinedOc = `${oc} ${fnSrc}`;

    // セットリストやリリース詳細など別モーダルを開く遷移ボタンは絶対に閉じるボタン扱いしない
    if (/open(?:StreamSetlist|EventSetlist|SingleRelease|SingleVideo|SingleYoutube|SingleStream|SingleEvent|Detail|DirectRecord)|show(?:Setlist|Stream|Video|Event|UniqueSongs)|jumpExplorer/i.test(combinedOc)) {
      return false;
    }

    // onclick属性に closeImageLightbox() 以外の処理が含まれている場合も除外
    if (oc) {
      const strippedOc = oc
        .replace(/event\.stopPropagation\s*\(\s*\)\s*;?/g, '')
        .replace(/closeImageLightbox\s*\([^)]*\)\s*;?/g, '')
        .trim();
      if (strippedOc.length > 0) {
        return false;
      }
    }

    const tx = String(btn.textContent || '').trim();
    if (/セットリスト|Setlist|セトリ|収録曲|詳細|カルテ|一覧/i.test(tx)) {
      return false;
    }
    return /\bcloseImageLightbox\b/.test(combinedOc) || /^(?:閉じる(?:\s*[×✕xX])?|[×✕])$/.test(tx);
  }

  function compactifyImageLightboxLayout() {
    const overlay = document.getElementById('imageLightboxOverlay');
    if (!overlay) return;

    const imgEl = document.getElementById('imageLightboxImg') || overlay.querySelector('img');
    const allBtns = Array.from(overlay.querySelectorAll('button'));

    const closeBtns = [];
    allBtns.forEach(btn => {
      if (isPureLightboxCloseButton(btn, imgEl)) {
        closeBtns.push(btn);
        return;
      }
      // 閉じる以外のアクションボタン（セットリスト表示・Release詳細表示など）
      btn.classList.remove('lb-compact-close-btn');
      const oc = String(btn.getAttribute('onclick') || '');
      const fnSrc = (!oc && typeof btn.onclick === 'function') ? Function.prototype.toString.call(btn.onclick) : '';
      const combinedOc = `${oc} ${fnSrc}`;
      const tx = String(btn.textContent || '').trim();

      if (/\bopenSingleReleaseModal\b/.test(combinedOc) || /詳細モーダル/.test(tx)) {
        if (!btn.dataset.origNonReleaseLabel && !/\bopenSingleReleaseModal\b/.test(combinedOc)) {
          btn.dataset.origNonReleaseLabel = tx;
        }
        btn.textContent = '詳細';
      } else if (btn.dataset.origNonReleaseLabel && tx === '詳細') {
        btn.textContent = btn.dataset.origNonReleaseLabel;
      }
    });

    // ライトボックス下部バー等の説明ラベルに「詳細モーダル」が含まれる場合も「詳細」へ統一（作品タイトル自体は変更しない）
    const titleNodeId = document.getElementById('imageLightboxTitle');
    Array.from(overlay.querySelectorAll('span, div')).forEach(node => {
      if (node === titleNodeId || node.classList.contains('lb-title-full')) return;
      if (node.children && node.children.length > 0) return;
      const tx = String(node.textContent || '');
      if (/詳細モーダル/.test(tx)) {
        node.textContent = tx.replace(/(?:Releaseの?|リリースの?)?詳細モーダル/gi, '詳細');
      }
    });

    closeBtns.forEach(btn => {
      const tx = String(btn.textContent || '').trim();
      if (/閉じる/.test(tx) || tx.length > 2) {
        btn.title = '閉じる (Esc)';
        btn.setAttribute('aria-label', '閉じる');
        btn.textContent = '×';
      }
      btn.classList.add('lb-compact-close-btn');
    });

    // メインキャプションバー内の外部リンク <a>（閉じるボタンと同じ親コンテナにあるリンクを優先）
    const allAnchors = Array.from(overlay.querySelectorAll('a'));
    const linkEl = allAnchors.find(a => closeBtns.some(cb => cb.parentElement === a.parentElement)) || allAnchors[0] || null;
    if (linkEl) {
      const rawTxt = String(linkEl.textContent || '').trim();
      if (rawTxt && rawTxt !== '↗') {
        const cleanTip = rawTxt.replace(/\s*↗\s*$/g, '').trim() || 'リンクを開く';
        linkEl.title = cleanTip;
        linkEl.setAttribute('aria-label', cleanTip);
      } else if (!linkEl.title) {
        linkEl.title = 'リンクを開く';
      }
      if (rawTxt !== '↗') {
        linkEl.textContent = '↗';
      }
      linkEl.classList.add('lb-compact-link-btn');
    }

    const captionCloseBtn = closeBtns.find(b => linkEl && b.parentElement === linkEl.parentElement) || closeBtns[closeBtns.length - 1] || null;
    const btnGroup = (linkEl && linkEl.parentElement) || (captionCloseBtn && captionCloseBtn.parentElement);
    const captionBar = btnGroup && btnGroup.parentElement;

    if (captionBar && captionBar !== overlay && (!imgEl || !captionBar.contains(imgEl))) {
      const otherKids = Array.from(captionBar.children).filter(c => c !== btnGroup);
      if (otherKids.length === 1) {
        const textGroup = otherKids[0];
        const textKids = Array.from(textGroup.children);
        if (textKids.length >= 1) {
          captionBar.classList.add('lb-caption-grid');
          textGroup.classList.add('lb-text-contents');
          textKids[0].classList.add('lb-title-full');
          for (let i = 1; i < textKids.length; i++) {
            textKids[i].classList.add('lb-sub-meta');
          }
          btnGroup.classList.add('lb-actions-br');
        }
      } else if (otherKids.length >= 2) {
        captionBar.classList.add('lb-caption-grid');
        otherKids[0].classList.add('lb-title-full');
        for (let i = 1; i < otherKids.length; i++) {
          otherKids[i].classList.add('lb-sub-meta');
        }
        btnGroup.classList.add('lb-actions-br');
      }
    }
  }

  function attachYearAndLightboxHooks() {
    syncYearFilterCurrentBtnLabel();

    if (typeof window.openImageLightbox === 'function' && !window.openImageLightbox.__v191CompactLbHooked) {
      const origOpenLb = window.openImageLightbox;
      const wrappedOpenLb = function () {
        const res = origOpenLb.apply(this, arguments);
        try { compactifyImageLightboxLayout(); } catch (e) {}
        return res;
      };
      wrappedOpenLb.__v191CompactLbHooked = true;
      Object.keys(origOpenLb).forEach(k => {
        if (k.startsWith('__') && !(k in wrappedOpenLb)) wrappedOpenLb[k] = origOpenLb[k];
      });
      window.openImageLightbox = wrappedOpenLb;
    }

    try { compactifyImageLightboxLayout(); } catch (e) {}
  }

  attachYearAndLightboxHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachYearAndLightboxHooks, { once: true });
  }
})();

// =========================================================================
// インデックス楽曲カルテ（未登録時のみ本家リンク箇所に「＋ 本家URL」登録ボタンを表示）＆ 共通本家URL保存ヘルパー (v195)
// - 左ペインの楽曲リスト（#expDirectoryList）や絞り込みバー（#expFilterPillsWrap）には一切ボタンを追加せずスッキリ維持
// - 本家URLの一括絞り込み・既存URLの編集・削除は「データ編集」側に集約
// =========================================================================
(function bindExplorerDetailUnregisteredOrigUrlBtn() {
  let _detailOrigEditorState = {
    open: false,
    songKey: '',
    songTitle: ''
  };
  let _syncingDetailOrigDom = false;

  if (typeof window !== 'undefined' && !(window.__clearedSongMetaKeys instanceof Set)) {
    window.__clearedSongMetaKeys = new Set();
  }

  function isExplorerSongModeActive() {
    if (typeof explorerMode !== 'undefined') {
      return explorerMode === 'song';
    }
    const btn = document.getElementById('expModeBtn-song');
    return !!(btn && btn.classList.contains('seg-btn-on'));
  }

  function toSongLookupKey(rawTitle) {
    const clean = typeof cleanSingleLineField === 'function'
      ? cleanSingleLineField(rawTitle || '')
      : String(rawTitle || '').trim();
    if (!clean) return '';
    if (typeof normalizeExplorerSongKey === 'function') {
      try {
        const k = normalizeExplorerSongKey(clean);
        if (k) return String(k);
      } catch (e) {}
    }
    if (window.__variantFixerModule && typeof window.__variantFixerModule.normalizeSongMatchKey === 'function') {
      try {
        const k = window.__variantFixerModule.normalizeSongMatchKey(clean);
        if (k) return String(k);
      } catch (e) {}
    }
    return clean
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s\u3000・･,，、.．~〜!！?？"'”’\-ー_()/／\\【】\[\]「」『』…]+/g, '');
  }

  function formatOrigUrlBadgeLabel(rawUrl) {
    const u = String(rawUrl || '').trim();
    if (/nicovideo\.jp|nico\.ms/i.test(u)) return '本家 (ニコニコ)';
    if (/youtu\.be|youtube\.com/i.test(u)) return '本家 (YouTube)';
    if (/soundcloud\.com/i.test(u)) return '本家 (SoundCloud)';
    if (/bilibili\.com|b23\.tv/i.test(u)) return '本家 (bilibili)';
    if (/(?:x\.com|twitter\.com)\//i.test(u)) return '本家 (X)';
    return '本家';
  }

  function extractValidHttpUrl(rawInput) {
    const s = String(rawInput || '').trim();
    if (!s) return '';
    if (/^https?:\/\/\S+$/i.test(s)) return s;
    const m = s.match(/https?:\/\/[^\s"'<>]+/i);
    return m ? m[0] : null;
  }

  function findCatalogSongEntry(titleOrKey) {
    if (typeof _expSongCatalogCache === 'undefined' || !Array.isArray(_expSongCatalogCache)) return null;
    const raw = String(titleOrKey || '').trim();
    if (!raw) return null;
    const k = toSongLookupKey(raw);
    return _expSongCatalogCache.find(g => g && (g.key === raw || g.key === k || g.displayTitle === raw || toSongLookupKey(g.displayTitle) === k)) || null;
  }

  function resolveEffectiveSongOrigUrl(songTitle, songKeyHint = '') {
    const cleanT = typeof cleanSingleLineField === 'function' ? cleanSingleLineField(songTitle || '') : String(songTitle || '').trim();
    const catEntry = findCatalogSongEntry(songKeyHint || cleanT);
    const effTitle = (catEntry && catEntry.displayTitle) || cleanT;
    const normK = (catEntry && catEntry.key) || toSongLookupKey(effTitle);
    if (!effTitle && !normK) return '';

    const cleared = (window.__clearedSongMetaKeys instanceof Set) ? window.__clearedSongMetaKeys : null;
    const isExplicitlyCleared = !!(cleared && (cleared.has(effTitle) || (normK && cleared.has(normK))));

    if (!isExplicitlyCleared) {
      if (effTitle && typeof getSongOrigUrl === 'function') {
        try {
          const direct = String(getSongOrigUrl(effTitle) || '').trim();
          if (direct) return direct;
        } catch (e) {}
      }
      if (cleanT && cleanT !== effTitle && typeof getSongOrigUrl === 'function') {
        try {
          const direct2 = String(getSongOrigUrl(cleanT) || '').trim();
          if (direct2) return direct2;
        } catch (e) {}
      }
    }

    if (typeof appData === 'object' && appData) {
      if (appData.songMeta && typeof appData.songMeta === 'object') {
        for (const [mk, mv] of Object.entries(appData.songMeta)) {
          if (mk === effTitle || mk === normK || toSongLookupKey(mk) === normK) {
            const u = typeof mv === 'string' ? mv.trim() : String((mv && mv.origUrl) || '').trim();
            if (u) return u;
          }
        }
      }
      const fullHit = (Array.isArray(appData.fullVideos) ? appData.fullVideos : []).find(v =>
        v && String(v.origUrl || '').trim() && toSongLookupKey(v.title) === normK
      );
      if (fullHit) return String(fullHit.origUrl).trim();

      const extractShortTitle = (window.__variantFixerModule && typeof window.__variantFixerModule.extractCleanShortSongTitle === 'function')
        ? window.__variantFixerModule.extractCleanShortSongTitle
        : (t => cleanSingleLineField(t || ''));
      const shortHit = (Array.isArray(appData.shortVideos) ? appData.shortVideos : []).find(v =>
        v && String(v.origUrl || '').trim() && (toSongLookupKey(v.title) === normK || toSongLookupKey(extractShortTitle(v.title)) === normK)
      );
      if (shortHit) return String(shortHit.origUrl).trim();
    }
    return '';
  }

  function persistSongOrigUrlEverywhere(songTitle, songKeyHint, nextUrl) {
    const cleanT = typeof cleanSingleLineField === 'function' ? cleanSingleLineField(songTitle || '') : String(songTitle || '').trim();
    const catEntry = findCatalogSongEntry(songKeyHint || cleanT);
    const effTitle = (catEntry && catEntry.displayTitle) || cleanT;
    if (!effTitle) return false;

    const normK = (catEntry && catEntry.key) || toSongLookupKey(effTitle);
    const prevUrl = resolveEffectiveSongOrigUrl(effTitle, normK);
    const trimmed = String(nextUrl || '').trim();
    if (prevUrl === trimmed) return false;

    if (typeof setSongOrigUrl === 'function') {
      try { setSongOrigUrl(effTitle, trimmed); } catch (e) {}
      if (cleanT && cleanT !== effTitle) {
        try { setSongOrigUrl(cleanT, trimmed); } catch (e) {}
      }
    }

    if (typeof appData === 'object' && appData) {
      if (!appData.songMeta || typeof appData.songMeta !== 'object' || Array.isArray(appData.songMeta)) {
        appData.songMeta = {};
      }
      let matchedMetaKey = '';
      Object.keys(appData.songMeta).forEach(mk => {
        if (mk === effTitle || mk === normK || toSongLookupKey(mk) === normK) {
          matchedMetaKey = matchedMetaKey || mk;
          if (!trimmed) {
            const val = appData.songMeta[mk];
            if (typeof val === 'string') {
              delete appData.songMeta[mk];
            } else if (val && typeof val === 'object') {
              delete val.origUrl;
              if (Object.keys(val).length === 0) delete appData.songMeta[mk];
            }
          }
        }
      });

      if (trimmed) {
        const writeKey = matchedMetaKey || normK || effTitle;
        const curMeta = appData.songMeta[writeKey];
        if (typeof curMeta === 'string') {
          appData.songMeta[writeKey] = trimmed;
        } else if (curMeta && typeof curMeta === 'object') {
          curMeta.origUrl = trimmed;
        } else {
          appData.songMeta[writeKey] = { origUrl: trimmed };
        }
        if (window.__clearedSongMetaKeys instanceof Set) {
          window.__clearedSongMetaKeys.delete(effTitle);
          window.__clearedSongMetaKeys.delete(normK);
        }
      } else if (window.__clearedSongMetaKeys instanceof Set) {
        window.__clearedSongMetaKeys.add(effTitle);
        if (normK) window.__clearedSongMetaKeys.add(normK);
      }

      (Array.isArray(appData.fullVideos) ? appData.fullVideos : []).forEach(v => {
        if (!v || toSongLookupKey(v.title) !== normK) return;
        if (trimmed) {
          v.origUrl = trimmed;
          delete v.manualNoOrigUrl;
        } else if (v.origUrl) {
          delete v.origUrl;
          v.manualNoOrigUrl = true;
        }
      });

      const extractShortTitle = (window.__variantFixerModule && typeof window.__variantFixerModule.extractCleanShortSongTitle === 'function')
        ? window.__variantFixerModule.extractCleanShortSongTitle
        : (t => cleanSingleLineField(t || ''));
      (Array.isArray(appData.shortVideos) ? appData.shortVideos : []).forEach(v => {
        if (!v) return;
        if (toSongLookupKey(v.title) !== normK && toSongLookupKey(extractShortTitle(v.title)) !== normK) return;
        if (trimmed) {
          v.origUrl = trimmed;
          delete v.manualNoOrigUrl;
        } else if (v.origUrl) {
          delete v.origUrl;
          v.manualNoOrigUrl = true;
        }
      });
    }

    if (catEntry && 'origUrl' in catEntry) {
      catEntry.origUrl = trimmed;
    }

    if (typeof window.markPendingChanges === 'function') {
      window.markPendingChanges(1);
    } else if (typeof saveStateToLocal === 'function') {
      saveStateToLocal(true);
    }
    return true;
  }

  window.__resolveEffectiveSongOrigUrl = resolveEffectiveSongOrigUrl;
  window.__persistSongOrigUrlEverywhere = persistSongOrigUrlEverywhere;
  window.__extractValidHttpOrigUrl = extractValidHttpUrl;

  function resolveCurrentSelectedSongInfo() {
    if (typeof explorerSelectedSongKey !== 'undefined' && explorerSelectedSongKey) {
      const cat = findCatalogSongEntry(explorerSelectedSongKey);
      if (cat && cat.displayTitle) {
        return { title: cat.displayTitle, key: cat.key };
      }
    }
    const detailPane = document.getElementById('expDetailPane');
    if (detailPane) {
      const hEl = detailPane.querySelector('h2, h3');
      const hTxt = hEl ? String(hEl.textContent || '').trim() : '';
      if (hTxt && !/楽曲を選択|該当する/.test(hTxt)) {
        const cat = findCatalogSongEntry(hTxt);
        return {
          title: (cat && cat.displayTitle) || hTxt,
          key: (cat && cat.key) || toSongLookupKey(hTxt)
        };
      }
    }
    return null;
  }

  window.openExplorerOrigUrlEditor = function (songTitle, songKey) {
    const info = (songTitle || songKey)
      ? { title: songTitle || songKey, key: songKey || toSongLookupKey(songTitle) }
      : resolveCurrentSelectedSongInfo();
    if (!info || !info.title) return;

    if (_detailOrigEditorState.open && _detailOrigEditorState.songKey === info.key) {
      window.closeExplorerOrigUrlEditor();
      return;
    }

    _detailOrigEditorState = {
      open: true,
      songKey: info.key,
      songTitle: info.title
    };
    syncExplorerDetailOrigUrlUI();

    requestAnimationFrame(() => {
      const inp = document.getElementById('expActiveOrigUrlInput');
      if (inp) {
        inp.focus();
        inp.select();
      }
    });
  };

  window.closeExplorerOrigUrlEditor = function () {
    _detailOrigEditorState.open = false;
    document.getElementById('expDetailInlineOrigEditor')?.remove();
  };

  window.pasteExplorerOrigUrlFromClipboard = async function () {
    const inp = document.getElementById('expActiveOrigUrlInput');
    if (!inp) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const txt = await navigator.clipboard.readText();
        const extracted = extractValidHttpUrl(txt);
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
      if (typeof showToast === 'function') showToast('入力欄で Ctrl+V（または長押し貼付）してください');
      inp.focus();
    } catch (e) {
      if (typeof showToast === 'function') showToast('入力欄で Ctrl+V（または長押し貼付）してください');
      inp.focus();
    }
  };

  window.saveExplorerActiveOrigUrl = function () {
    if (!_detailOrigEditorState.open || !_detailOrigEditorState.songTitle) return;
    const inp = document.getElementById('expActiveOrigUrlInput');
    const rawVal = inp ? inp.value : '';
    const parsedUrl = extractValidHttpUrl(rawVal);
    if (!parsedUrl) {
      if (typeof showToast === 'function') {
        showToast(String(rawVal || '').trim() ? '⚠️ URLは http:// または https:// から入力してください' : '登録する本家URLを入力してください');
      }
      if (inp) inp.focus();
      return;
    }

    const targetTitle = _detailOrigEditorState.songTitle;
    const targetKey = _detailOrigEditorState.songKey;
    const changed = persistSongOrigUrlEverywhere(targetTitle, targetKey, parsedUrl);
    _detailOrigEditorState.open = false;

    const dirList = document.getElementById('expDirectoryList');
    const savedScroll = dirList ? dirList.scrollTop : 0;
    if (typeof window.renderExplorerDirectoryAndDetail === 'function') {
      window.renderExplorerDirectoryAndDetail(false);
    } else if (typeof window.renderExplorerSection === 'function') {
      window.renderExplorerSection();
    }
    const dirListAfter = document.getElementById('expDirectoryList');
    if (dirListAfter) dirListAfter.scrollTop = savedScroll;
    syncExplorerDetailOrigUrlUI();

    if (changed && typeof showToast === 'function') {
      showToast(`🔗 「${targetTitle}」の本家URLを登録しました`);
    }
  };

  window.onExplorerOrigUrlInputKey = function (ev) {
    if (!ev) return;
    ev.stopPropagation();
    if (ev.key === 'Enter') {
      ev.preventDefault();
      window.saveExplorerActiveOrigUrl();
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      window.closeExplorerOrigUrlEditor();
    }
  };

  function syncExplorerDetailOrigUrlUI() {
    if (_syncingDetailOrigDom) return;
    const detailPane = document.getElementById('expDetailPane');
    if (!detailPane) return;

    _syncingDetailOrigDom = true;
    try {
      document.getElementById('expDetailInlineOrigEditor')?.remove();
      if (!isExplorerSongModeActive()) {
        _detailOrigEditorState.open = false;
        return;
      }

      const songInfo = resolveCurrentSelectedSongInfo();
      if (!songInfo || !songInfo.title) return;

      const curOrig = resolveEffectiveSongOrigUrl(songInfo.title, songInfo.key);
      const existingAddSlot = detailPane.querySelector('[data-exp-orig-slot="1"]');
      const nativeOrigAnchor = Array.from(detailPane.querySelectorAll('a[href]')).find(a =>
        !a.closest('table, tbody, tr, [data-exp-orig-slot="1"]') && /^本家/.test(String(a.textContent || '').trim())
      );

      // 既に本家URLが登録されている場合：ネイティブの「本家 (...) ↗」リンクのみをスッキリ表示（余計な編集ボタン等は出さない）
      if (curOrig) {
        if (nativeOrigAnchor) {
          if (existingAddSlot) existingAddSlot.remove();
          nativeOrigAnchor.className = 'modal-discreet-ext-link';
          return;
        }
        const link = document.createElement('a');
        link.href = curOrig;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.dataset.expOrigSlot = '1';
        link.dataset.expOrigManaged = '1';
        link.className = 'modal-discreet-ext-link';
        link.textContent = `${formatOrigUrlBadgeLabel(curOrig)} ↗`;
        link.title = curOrig;
        if (existingAddSlot) {
          existingAddSlot.replaceWith(link);
        } else {
          mountNodeAtDetailOrigSpot(detailPane, link);
        }
        return;
      }

      // 未登録の場合のみ：本来の「本家 (...) ↗」が表示される右上の位置に「＋ 本家URL」登録ボタンを配置
      if (nativeOrigAnchor) nativeOrigAnchor.remove();

      const slotWrap = document.createElement('span');
      slotWrap.dataset.expOrigSlot = '1';
      slotWrap.className = 'inline-flex items-center shrink-0';

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'exp-detail-orig-add-btn';
      addBtn.textContent = '＋ 本家URL';
      addBtn.title = `「${songInfo.title}」の本家動画・原曲URLを登録`;
      addBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        window.openExplorerOrigUrlEditor(songInfo.title, songInfo.key);
      });
      slotWrap.appendChild(addBtn);

      let headerRowEl = null;
      if (existingAddSlot) {
        headerRowEl = existingAddSlot.closest('.sec-divider-b, .border-b') || existingAddSlot.parentElement;
        existingAddSlot.replaceWith(slotWrap);
      } else {
        headerRowEl = mountNodeAtDetailOrigSpot(detailPane, slotWrap);
      }

      if (_detailOrigEditorState.open && _detailOrigEditorState.songKey === songInfo.key) {
        const edDiv = document.createElement('div');
        edDiv.id = 'expDetailInlineOrigEditor';
        edDiv.className = 'exp-inline-orig-editor mt-2';
        edDiv.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
            <span class="text-[10.5px] font-bold text-purple-900 truncate">🔗 「${escapeHtml(songInfo.title)}」の本家URLを登録</span>
            <span class="text-[10px] text-slate-400">Enterで保存 · 変更や削除は「データ編集」から行えます</span>
          </div>
          <div class="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
            <input id="expActiveOrigUrlInput" type="url" value="" placeholder="https://www.youtube.com/watch?v=... / https://www.nicovideo.jp/watch/sm..." onkeydown="onExplorerOrigUrlInputKey(event)" class="min-w-0 flex-1 w-full px-2.5 py-1 rounded-[3px] border border-purple-300 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-400" />
            <div class="flex items-center gap-1 ml-auto shrink-0">
              <button type="button" onclick="pasteExplorerOrigUrlFromClipboard()" class="px-2 py-1 rounded-[3px] border border-purple-200 bg-white hover:bg-purple-50 text-[10.5px] font-bold text-purple-700 cursor-pointer whitespace-nowrap" title="クリップボードのURLを貼り付け">貼付</button>
              <button type="button" onclick="saveExplorerActiveOrigUrl()" class="px-2.5 py-1 rounded-[3px] bg-purple-700 hover:bg-purple-800 text-white text-[10.5px] font-bold cursor-pointer whitespace-nowrap">保存</button>
              <button type="button" onclick="closeExplorerOrigUrlEditor()" class="px-2 py-1 rounded-[3px] border border-slate-200 bg-white hover:bg-slate-100 text-[10.5px] font-bold text-slate-500 cursor-pointer whitespace-nowrap" title="閉じる">×</button>
            </div>
          </div>
        `;
        if (headerRowEl && headerRowEl.parentElement) {
          headerRowEl.insertAdjacentElement('afterend', edDiv);
        } else {
          detailPane.insertBefore(edDiv, detailPane.firstChild);
        }
      }
    } finally {
      _syncingDetailOrigDom = false;
    }
  }

  function mountNodeAtDetailOrigSpot(detailPane, nodeToMount) {
    const titleHeading = detailPane.querySelector('h2, h3');
    if (!titleHeading) return null;
    const headerRowEl = titleHeading.closest('.sec-divider-b, .border-b') ||
      (titleHeading.parentElement && titleHeading.parentElement !== detailPane ? titleHeading.parentElement : null);
    if (!headerRowEl) return null;

    const directKids = Array.from(headerRowEl.children);
    const rightContainer = directKids.length >= 2 ? directKids[directKids.length - 1] : null;
    if (rightContainer && !rightContainer.contains(titleHeading)) {
      rightContainer.classList.add('flex', 'flex-wrap', 'items-center', 'gap-2');
      rightContainer.appendChild(nodeToMount);
    } else {
      headerRowEl.classList.add('flex', 'flex-wrap', 'items-center', 'justify-between', 'gap-2');
      const rightWrap = document.createElement('div');
      rightWrap.className = 'flex flex-wrap items-center gap-2 ml-auto';
      rightWrap.appendChild(nodeToMount);
      headerRowEl.appendChild(rightWrap);
    }
    return headerRowEl;
  }

  function attachExplorerDetailOrigHooks() {
    [
      'renderExplorerSection',
      'renderExplorerDirectoryAndDetail',
      'selectExplorerItemByIdx',
      'setExplorerMode',
      'setExplorerPeriodScope',
      'setExplorerSubFilter',
      'jumpExplorerToSong'
    ].forEach(fnName => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v195ExpDetailOrigHooked) return;
      const orig = window[fnName];
      const wrapped = function () {
        if (fnName === 'selectExplorerItemByIdx' || fnName === 'setExplorerMode' || fnName === 'jumpExplorerToSong') {
          _detailOrigEditorState.open = false;
        }
        const res = orig.apply(this, arguments);
        try { syncExplorerDetailOrigUrlUI(); } catch (e) {}
        return res;
      };
      wrapped.__v195ExpDetailOrigHooked = true;
      Object.keys(orig).forEach(k => {
        if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
      });
      window[fnName] = wrapped;
    });

    try { syncExplorerDetailOrigUrlUI(); } catch (e) {}
  }

  attachExplorerDetailOrigHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachExplorerDetailOrigHooks, { once: true });
  }
})();

// =========================================================================
// Release収録曲ごとの「未歌唱（isNotSung）」表示・集計除外連動 ＆ コメント表示シンプル化補完 (v196)
// - Setlistの未歌唱と同様、グループ盤・コンピ盤等で雪見さんが歌唱していない収録曲を記録として残しつつ集計から除外
// - Releaseカード・一覧・詳細モーダルの収録曲コメント装飾をシンプルな補足テキストに統一
// =========================================================================
(function bindReleaseNotSungAndSimpleTrackComments() {
  let _releaseNotSungMaskDepth = 0;
  let _savedRealReleases = null;

  window.isReleaseTrackNotSung = function (tr) {
    return !!(tr && tr.isNotSung);
  };

  // 1) getReleaseEffectiveTracks に isNotSung フラグ保持 ＆ マスク実行時の未歌唱除外を付与
  if (typeof window.getReleaseEffectiveTracks === 'function' && !window.getReleaseEffectiveTracks.__v196NotSungHooked) {
    const origGetTracks = window.getReleaseEffectiveTracks;
    const wrappedGetTracks = function (rel) {
      if (!rel) return [];
      if (rel._hadExplicitTracks && (!Array.isArray(rel.tracks) || rel.tracks.length === 0)) {
        return [];
      }
      const res = origGetTracks.apply(this, arguments);
      if (!Array.isArray(res)) return [];
      const rawTracks = Array.isArray(rel.tracks)
        ? rel.tracks.filter(t => t && String(t.title || '').trim())
        : [];
      const mapped = res.map((tr, idx) => {
        if (!tr || typeof tr !== 'object') return tr;
        const rawMatch = rawTracks[idx] || rawTracks.find(rt =>
          String(rt.order ?? '') === String(tr.order ?? '') &&
          String(rt.title || '').trim() === String(tr.title || '').trim()
        );
        const notSung = !!(tr.isNotSung || (rawMatch && rawMatch.isNotSung));
        return notSung !== !!tr.isNotSung ? { ...tr, isNotSung: notSung } : tr;
      });
      return _releaseNotSungMaskDepth > 0
        ? mapped.filter(tr => !window.isReleaseTrackNotSung(tr))
        : mapped;
    };
    wrappedGetTracks.__v196NotSungHooked = true;
    window.getReleaseEffectiveTracks = wrappedGetTracks;
  }

  // 2) getReleaseCollabPartners から雪見さん未歌唱トラック（isNotSung）の参加者を除外
  if (typeof window.getReleaseCollabPartners === 'function' && !window.getReleaseCollabPartners.__v196NotSungHooked) {
    const origGetPartners = window.getReleaseCollabPartners;
    const wrappedGetPartners = function (rel) {
      if (!rel) return [];
      const rawTracks = Array.isArray(rel.tracks) ? rel.tracks : [];
      if (!rawTracks.some(t => t && t.isNotSung)) {
        return origGetPartners.apply(this, arguments);
      }
      const cloneRel = {
        ...rel,
        tracks: rawTracks.filter(t => t && !t.isNotSung),
        _hadExplicitTracks: true
      };
      return origGetPartners.call(this, cloneRel);
    };
    wrappedGetPartners.__v196NotSungHooked = true;
    window.getReleaseCollabPartners = wrappedGetPartners;
  }

  // 3) インデックス（楽曲・コラボ・クレジット）・歌枠未歌唱レパートリー・Wrapped 集計中は未歌唱トラックを除外
  function runWithReleaseNotSungMasked(fn, thisArg, args) {
    if (typeof appData === 'undefined' || !appData || !Array.isArray(appData.releases)) {
      return fn.apply(thisArg, args);
    }
    const hasAnyNotSung = appData.releases.some(rel =>
      rel && Array.isArray(rel.tracks) && rel.tracks.some(t => t && t.isNotSung)
    );
    if (!hasAnyNotSung) {
      return fn.apply(thisArg, args);
    }
    if (_releaseNotSungMaskDepth === 0) {
      _savedRealReleases = appData.releases;
      appData.releases = _savedRealReleases.map(rel => {
        if (!rel || !Array.isArray(rel.tracks) || !rel.tracks.some(t => t && t.isNotSung)) return rel;
        return {
          ...rel,
          tracks: rel.tracks.filter(t => t && !t.isNotSung),
          _hadExplicitTracks: true
        };
      });
    }
    _releaseNotSungMaskDepth += 1;
    try {
      return fn.apply(thisArg, args);
    } finally {
      _releaseNotSungMaskDepth -= 1;
      if (_releaseNotSungMaskDepth === 0 && _savedRealReleases) {
        appData.releases = _savedRealReleases;
        _savedRealReleases = null;
      }
    }
  }

  function wrapFnWithReleaseNotSungMask(fnName) {
    if (typeof window[fnName] !== 'function' || window[fnName].__v196RelNotSungMasked) return;
    const orig = window[fnName];
    const wrapped = function () {
      return runWithReleaseNotSungMasked(orig, this, arguments);
    };
    wrapped.__v196RelNotSungMasked = true;
    Object.keys(orig).forEach(k => {
      if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
    });
    window[fnName] = wrapped;
  }

  // 4) Releaseタブ（カード・リスト・ジャケット）＆ Release詳細モーダルのDOMへ「未歌唱」バッジ・曲数内訳・シンプルコメントを反映
  function buildReleaseNotSungBadgeNode() {
    const wrap = document.createElement('span');
    wrap.dataset.relNotsungBadge = '1';
    wrap.className = 'inline-flex items-center shrink-0';
    if (typeof renderNotSungBadge === 'function') {
      wrap.innerHTML = renderNotSungBadge(true);
    } else {
      wrap.innerHTML = '<span class="inline-flex items-center px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-bold sl-notsung-tag shrink-0 whitespace-nowrap" title="雪見さん未歌唱曲（集計対象外）">未歌唱</span>';
    }
    return wrap;
  }

  function simplifyTrackCommentNodes(containerEl, allTracks) {
    if (!containerEl) return;
    const commentSet = new Set(
      (allTracks || []).map(t => String((t && (t.comment || t.note)) || '').trim()).filter(Boolean)
    );
    if (!commentSet.size) return;
    Array.from(containerEl.querySelectorAll('.rel-track-row div, .rel-track-row span, table tbody td div')).forEach(node => {
      if (node.classList && node.classList.contains('rel-track-comment-box')) return;
      if (node.children && node.children.length > 0) return;
      const tx = String(node.textContent || '').trim();
      if (tx && commentSet.has(tx)) {
        node.classList.add('rel-track-comment-box');
      }
    });
  }

  function enhanceReleaseContainerDom(containerEl, rel) {
    if (!containerEl || !rel) return;
    const allTracks = typeof window.getReleaseEffectiveTracks === 'function'
      ? window.getReleaseEffectiveTracks(rel)
      : (Array.isArray(rel.tracks) ? rel.tracks : []);
    if (!allTracks.length) return;

    simplifyTrackCommentNodes(containerEl, allTracks);

    const notSungCnt = allTracks.filter(t => t && t.isNotSung).length;
    if (notSungCnt <= 0) return;
    const sungCnt = allTracks.length - notSungCnt;

    // ヘッダー・一覧セルの「全10曲」「10曲」を「8曲 (全10曲)」形式に更新
    Array.from(containerEl.querySelectorAll('span, div, td')).forEach(node => {
      if (node.children && node.children.length > 0) return;
      if (node.closest('.rel-track-grid')) return;
      const tx = String(node.textContent || '').trim();
      const m = tx.match(/^全?\s*(\d+)\s*曲$/);
      if (m && Number(m[1]) === allTracks.length) {
        node.textContent = `${sungCnt}曲 (全${allTracks.length}曲)`;
      }
    });

    const trackRows = Array.from(containerEl.querySelectorAll('.rel-track-row'));
    trackRows.forEach((rowEl, rIdx) => {
      if (rowEl.dataset.relNotSungChecked === '1') return;
      rowEl.dataset.relNotSungChecked = '1';

      let matchedTrack = null;
      const rowText = String(rowEl.textContent || '');
      if (trackRows.length === allTracks.length && allTracks[rIdx] && rowText.includes(String(allTracks[rIdx].title || '').trim())) {
        matchedTrack = allTracks[rIdx];
      } else {
        matchedTrack = allTracks.find((t, i) => {
          if (!t || !t.title) return false;
          const ordLbl = typeof formatReleaseTrackOrderLabel === 'function'
            ? formatReleaseTrackOrderLabel(t.order, i + 1)
            : `Tr.${String(t.order ?? (i + 1)).padStart(2, '0')}`;
          return (!ordLbl || rowText.includes(ordLbl)) && rowText.includes(String(t.title).trim());
        }) || null;
      }

      if (!matchedTrack || !matchedTrack.isNotSung) return;

      rowEl.classList.add('rel-track-notsung');
      if (!rowEl.querySelector('[data-rel-notsung-badge="1"]')) {
        const badgeNode = buildReleaseNotSungBadgeNode();
        const edTag = rowEl.querySelector('.rel-cdonly-tag, .rel-digital-tag');
        if (edTag) {
          edTag.insertAdjacentElement('afterend', badgeNode);
        } else {
          const cleanT = String(matchedTrack.title || '').trim();
          const titleNode = Array.from(rowEl.querySelectorAll('span, div, button')).find(el =>
            (!el.children || el.children.length > 0) && String(el.textContent || '').trim() === cleanT
          );
          if (titleNode) titleNode.insertAdjacentElement('afterend', badgeNode);
        }
      }

      Array.from(rowEl.querySelectorAll('[onclick*="jumpExplorerToSong"]')).forEach(btn => {
        btn.classList.add('hidden');
      });
    });
  }

  function syncReleaseTabNotSungDom() {
    const relBody = document.getElementById('releaseBodyContainer');
    if (!relBody || typeof appData !== 'object' || !appData || !Array.isArray(appData.releases)) return;
    const visited = new Set();
    Array.from(relBody.querySelectorAll('[onclick*="openSingleReleaseModal"]')).forEach(node => {
      const oc = String(node.getAttribute('onclick') || '');
      const m = oc.match(/openSingleReleaseModal\(\s*['"]([^'"]+)['"]\s*\)/);
      if (!m) return;
      const uid = m[1];
      const rel = appData.releases.find(r => r && r._uid === uid);
      if (!rel) return;
      const root = node.closest('tr') ||
        node.closest('#releaseBodyContainer > div > div, #releaseBodyContainer > div > article') ||
        node;
      if (visited.has(root)) return;
      visited.add(root);
      enhanceReleaseContainerDom(root, rel);
    });
  }

  function syncSingleReleaseModalNotSungDom(uidHint) {
    const modalBody = document.getElementById('detailModalBody');
    if (!modalBody || typeof appData !== 'object' || !appData || !Array.isArray(appData.releases)) return;
    const uid = uidHint || window._activeSingleReleaseModalUid || '';
    if (!uid) return;
    const rel = appData.releases.find(r => r && r._uid === uid);
    if (rel) enhanceReleaseContainerDom(modalBody, rel);
  }

  function attachReleaseNotSungHooks() {
    [
      'renderExplorerSection',
      'renderExplorerDirectoryAndDetail',
      'selectExplorerItemByIdx',
      'setExplorerMode',
      'setExplorerPeriodScope',
      'setExplorerSubFilter',
      'onExplorerSearchInput',
      'onExplorerSortChange',
      'jumpExplorerToSong',
      'jumpExplorerToCollab',
      'jumpExplorerToCreator',
      'renderSetlistSection',
      'filterSetlistDisplay',
      'openWrappedModal',
      'onWrappedEndMonthChange'
    ].forEach(wrapFnWithReleaseNotSungMask);

    ['renderReleaseSection', 'renderReleaseBodyOnly', 'setReleaseViewMode'].forEach(fnName => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v196RelDomHooked) return;
      const orig = window[fnName];
      const wrapped = function () {
        const res = orig.apply(this, arguments);
        try { syncReleaseTabNotSungDom(); } catch (e) {}
        return res;
      };
      wrapped.__v196RelDomHooked = true;
      Object.keys(orig).forEach(k => {
        if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
      });
      window[fnName] = wrapped;
    });

    if (typeof window.openSingleReleaseModal === 'function' && !window.openSingleReleaseModal.__v196RelModalHooked) {
      const origModal = window.openSingleReleaseModal;
      const wrappedModal = function (uid) {
        const res = origModal.apply(this, arguments);
        try { syncSingleReleaseModalNotSungDom(uid); } catch (e) {}
        return res;
      };
      wrappedModal.__v196RelModalHooked = true;
      Object.keys(origModal).forEach(k => {
        if (k.startsWith('__') && !(k in wrappedModal)) wrappedModal[k] = origModal[k];
      });
      window.openSingleReleaseModal = wrappedModal;
    }

    const relBody = document.getElementById('releaseBodyContainer');
    if (relBody && typeof MutationObserver === 'function' && !relBody.__v196RelObserverAttached) {
      relBody.__v196RelObserverAttached = true;
      let scheduled = false;
      const obs = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
          scheduled = false;
          try { syncReleaseTabNotSungDom(); } catch (e) {}
        });
      });
      obs.observe(relBody, { childList: true, subtree: true });
    }

    try { syncReleaseTabNotSungDom(); } catch (e) {}
  }

  attachReleaseNotSungHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachReleaseNotSungHooks, { once: true });
  }
})();

// =========================================================================
// 配信リンク表示の拡張：件数だけでなくリンクされた配信タイトルも表示 (v215)
// - renderStreamLinkBadge で連結枠数に加えて連結枠のタイトルを表示
// - 単体配信の詳細モーダル（#detailModal）でも連結中の全枠タイトル・日時・時間を一覧表示
// =========================================================================
(function bindStreamLinkTitleDisplayEnhancement() {
  function cleanTitleStr(raw) {
    if (typeof cleanSingleLineField === 'function') return cleanSingleLineField(raw || '');
    return String(raw == null ? '' : raw).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function escHtmlSafe(s) {
    if (typeof escapeHtml === 'function') return escapeHtml(s);
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getSortedLinkedGroup(item) {
    if (!item || !item.linkId || !appData || !Array.isArray(appData.streams)) return [];
    const lid = String(item.linkId || '').trim();
    if (!lid) return [];
    const grp = (typeof getLinkedStreamGroup === 'function')
      ? getLinkedStreamGroup(item)
      : appData.streams.filter(s => s && String(s.linkId || '').trim() === lid);
    return (Array.isArray(grp) ? grp : [])
      .filter(s => s && !s.isExcluded)
      .slice()
      .sort((a, b) => String(a.sortKey || '').localeCompare(String(b.sortKey || '')));
  }

  function formatSecBrief(sec) {
    const tot = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(tot / 3600);
    const m = Math.floor((tot % 3600) / 60);
    const s = tot % 60;
    if (h > 0) return `${h}時間${String(m).padStart(2, '0')}分`;
    return `${m}分${String(s).padStart(2, '0')}秒`;
  }

  function hookRenderStreamLinkBadge() {
    if (typeof window.renderStreamLinkBadge !== 'function' || window.renderStreamLinkBadge.__v215LinkTitleHooked) return;
    const origBadgeFn = window.renderStreamLinkBadge;
    const wrappedBadgeFn = function (item, isCompact) {
      const grp = getSortedLinkedGroup(item);
      if (grp.length < 2) {
        return origBadgeFn.apply(this, arguments);
      }
      const selfUid = item && item._uid;
      const selfTitle = cleanTitleStr((item && item.title) || '(無題)');
      const others = grp.filter((p, idx) => (selfUid ? p._uid !== selfUid : idx > 0));
      const otherTitles = (others.length ? others : grp.slice(1)).map((p, idx) => {
        const t = cleanTitleStr(p.title || '(無題)');
        return t === selfTitle ? `${t} (${idx + 2}枠目)` : t;
      });
      const summaryTitles = otherTitles.join(' ／ ');
      const fullTooltip = grp.map((p, idx) => {
        const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(p) : Math.round((Number(p.hours) || 0) * 3600);
        return `[${idx + 1}/${grp.length}] ${p.dateStr || ''} ${cleanTitleStr(p.title || '(無題)')} (${formatSecBrief(sec)})`;
      }).join('\n');

      const maxWCls = isCompact ? 'max-w-[200px] sm:max-w-[260px]' : 'max-w-[230px] sm:max-w-[340px]';
      return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-[10px] font-bold align-middle ${maxWCls}" title="${escHtmlSafe(fullTooltip)}">` +
        `<span class="shrink-0">🔗 ${grp.length}枠:</span>` +
        `<span class="truncate font-semibold">${escHtmlSafe(summaryTitles)}</span>` +
      `</span>`;
    };
    wrappedBadgeFn.__v215LinkTitleHooked = true;
    window.renderStreamLinkBadge = wrappedBadgeFn;
  }

  function injectLinkedStreamsBreakdownIntoModal(streamItem) {
    const grp = getSortedLinkedGroup(streamItem);
    if (grp.length < 2) return;
    const bodyEl = document.getElementById('detailModalBody');
    if (!bodyEl || bodyEl.querySelector('.v215-linked-streams-panel')) return;
    if (bodyEl.querySelector('table.detail-modal-table')) return;

    const totSec = grp.reduce((acc, p) => acc + (typeof getStreamSeconds === 'function' ? getStreamSeconds(p) : Math.round((Number(p.hours) || 0) * 3600)), 0);
    const panel = document.createElement('div');
    panel.className = 'v215-linked-streams-panel mt-3 pt-2.5 border-t border-slate-200/80 space-y-1.5 text-xs';
    const rowsHtml = grp.map((p, idx) => {
      const sec = typeof getStreamSeconds === 'function' ? getStreamSeconds(p) : Math.round((Number(p.hours) || 0) * 3600);
      const t = cleanTitleStr(p.title || '(無題)');
      return `<div class="flex items-center justify-between gap-2 px-2 py-1 rounded-[3px] bg-indigo-50/55 border border-indigo-200/60">` +
        `<div class="min-w-0 flex items-center gap-1.5">` +
          `<span class="shrink-0 px-1.5 py-0.2 rounded-[2px] bg-indigo-100 text-indigo-700 font-mono text-[10px] font-bold">${idx + 1}枠目</span>` +
          `<span class="shrink-0 font-mono text-[10.5px] text-slate-500">${escHtmlSafe(p.dateStr || '')}</span>` +
          `<span class="font-bold text-slate-800 truncate" title="${escHtmlSafe(t)}">${escHtmlSafe(t)}</span>` +
        `</div>` +
        `<span class="shrink-0 font-mono text-[10.5px] font-bold text-indigo-700">${escHtmlSafe(formatSecBrief(sec))}</span>` +
      `</div>`;
    }).join('');

    panel.innerHTML =
      `<div class="flex items-center justify-between gap-2 text-[11px] font-bold text-indigo-800">` +
        `<span>🔗 リンク結合中の配信枠（${grp.length}枠）</span>` +
        `<span class="font-mono text-[10.5px] text-slate-500">合算 ${escHtmlSafe(formatSecBrief(totSec))}</span>` +
      `</div>` +
      `<div class="space-y-1">${rowsHtml}</div>`;

    const footerLinks = bodyEl.querySelector('.modal-bottom-right-links');
    if (footerLinks) {
      bodyEl.insertBefore(panel, footerLinks);
    } else {
      bodyEl.appendChild(panel);
    }
  }

  function attachLinkTitleHooks() {
    hookRenderStreamLinkBadge();

    if (typeof window.openDirectRecordDetail === 'function' && !window.openDirectRecordDetail.__v215ModalLinkTitles) {
      const origDirect = window.openDirectRecordDetail;
      const wrappedDirect = function (kind, item) {
        const res = origDirect.apply(this, arguments);
        if (kind === 'stream' && item) {
          try { injectLinkedStreamsBreakdownIntoModal(item); } catch (e) {}
        }
        return res;
      };
      wrappedDirect.__v215ModalLinkTitles = true;
      window.openDirectRecordDetail = wrappedDirect;
    }

    if (typeof window.showStreamDetailModal === 'function' && !window.showStreamDetailModal.__v215ModalLinkTitles) {
      const origShow = window.showStreamDetailModal;
      const wrappedShow = function (uidOrItem) {
        const res = origShow.apply(this, arguments);
        const st = (typeof uidOrItem === 'object' && uidOrItem)
          ? uidOrItem
          : ((appData && Array.isArray(appData.streams)) ? appData.streams.find(s => s && s._uid === uidOrItem) : null);
        if (st) {
          try { injectLinkedStreamsBreakdownIntoModal(st); } catch (e) {}
        }
        return res;
      };
      wrappedShow.__v215ModalLinkTitles = true;
      window.showStreamDetailModal = wrappedShow;
    }
  }

  attachLinkTitleHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachLinkTitleHooks, { once: true });
  }
})();

// =========================================================================
// 年間推移（月別推移）：上部一括年ピル（#ovYearBatchPills）＆ 前年デフォルト表示の完全同期 (v231)
// - 「● 2021年」のように先頭ドット記号を含む年ピルも確実に認識して「選択年 - 1（前年）」へ切り替え
// - 別タブや「年度比較」表示中に対象年を変更してから「月別推移」へ戻った場合も確実に前年の折れ線へ連動
// =========================================================================
(function bindOverviewDefaultPrevYearMonthlySync() {
  const OV_MONTHLY_CHART_KEYS = ['ovStreams', 'ovHours', 'ovSinging', 'ovEvents', 'ovFull', 'ovShort'];
  const OV_MONTHLY_CANVAS_SET = new Set([
    'chartOvStreams', 'chartOvHours', 'chartOvSinging',
    'chartOvEvents', 'chartOvFull', 'chartOvShort'
  ]);

  let _ovCompMode = 'default'; // 'default' (前年のみ) | 'all' | 'none' | 'custom'
  let _needsPrevYearApply = true;
  let _lastMonthlyRenderedYearSpec = '';
  let _lastMonthlyAvailSig = '';
  let _internalSyncing = false;

  function getSelectedTargetYearsSorted() {
    if (typeof isAllYearsSelected === 'function' && isAllYearsSelected()) return [];
    const rawSpec = typeof selectedYear !== 'undefined' ? String(selectedYear || '').trim() : '';
    if (!rawSpec || rawSpec === 'all') return [];
    let ys = [];
    if (typeof getSelectedYearsList === 'function') {
      ys = (getSelectedYearsList() || []).map(Number).filter(Number.isFinite);
    }
    if (!ys.length) {
      ys = rawSpec.split(',').map(s => Number(s.trim())).filter(Number.isFinite);
    }
    return Array.from(new Set(ys)).sort((a, b) => a - b);
  }

  function resolveDesiredPrevYear() {
    const selYs = getSelectedTargetYearsSorted();
    if (!selYs.length) return null;
    const baseY = selYs[0];
    const directPrev = baseY - 1;
    const avail = (typeof getAvailableYears === 'function' ? getAvailableYears() : [])
      .map(Number)
      .filter(y => Number.isFinite(y) && !selYs.includes(y));
    if (!avail.length) return directPrev;
    if (avail.includes(directPrev)) return directPrev;
    const older = avail.filter(y => y < baseY);
    return older.length > 0 ? Math.max(...older) : null;
  }

  function extractYearFromLabel(lbl) {
    const m = String(lbl || '').trim().match(/(20\d{2})\s*年?/);
    return m ? Number(m[1]) : null;
  }

  function urlHashExplicitlyRequestsCumulative() {
    const h = String((typeof location !== 'undefined' && location.hash) || '');
    return /(?:^|[#&])mode=cumulative(?:&|$)/i.test(h);
  }

  function syncMonthlyModeButtonsToCompare() {
    if (typeof overviewChartMode !== 'undefined' && !urlHashExplicitlyRequestsCumulative()) {
      overviewChartMode = 'compare';
    }
    const isCum = typeof overviewChartMode !== 'undefined' && overviewChartMode === 'cumulative';
    const bCmp = document.getElementById('ovModeBtn-compare');
    const bCum = document.getElementById('ovModeBtn-cumulative');
    if (bCmp) bCmp.className = !isCum ? 'seg-btn-on' : 'seg-btn-off';
    if (bCum) bCum.className = isCum ? 'seg-btn-on' : 'seg-btn-off';
  }

  // 「● 2021年」「2021年」など先頭にドットやアイコンを含むピルも漏れなく抽出し、最外層のクリック要素のみ返す
  function getBatchYearPillEntries() {
    const wrap = document.getElementById('ovYearBatchPills');
    if (!wrap) return [];
    let rawNodes = Array.from(wrap.querySelectorAll('.ov-year-pill, button, [onclick]'));
    if (!rawNodes.length) {
      rawNodes = Array.from(wrap.children || []);
    }
    const topNodes = rawNodes.filter(el => !rawNodes.some(other => other !== el && other.contains(el)));
    const out = [];
    const seen = new Set();
    topNodes.forEach(node => {
      const dataY = node.getAttribute && (node.getAttribute('data-year') || '');
      const onClickAttr = node.getAttribute && (node.getAttribute('onclick') || '');
      const txt = String(node.textContent || '').trim();
      const m = String(dataY).match(/\b(20\d{2})\b/)
        || txt.match(/(20\d{2})\s*年?/)
        || String(onClickAttr).match(/\b(20\d{2})\b/);
      if (m) {
        const yNum = Number(m[1]);
        if (Number.isFinite(yNum) && !seen.has(yNum)) {
          seen.add(yNum);
          out.push({ year: yNum, el: node });
        }
      }
    });
    return out;
  }

  function findBatchPillForYear(yearNum) {
    if (!yearNum) return null;
    const hit = getBatchYearPillEntries().find(e => e.year === Number(yearNum));
    return hit ? hit.el : null;
  }

  // 全6個の月別グラフから現在表示中（visible）の比較折れ線年セットを取得
  function getVisibleLineYearsAcrossAllMonthlyCharts() {
    const vis = new Set();
    if (typeof chartInstances !== 'object' || !chartInstances) return vis;
    OV_MONTHLY_CHART_KEYS.forEach(ck => {
      const inst = chartInstances[ck];
      if (!inst || !inst.data || !Array.isArray(inst.data.datasets)) return;
      inst.data.datasets.forEach((ds, idx) => {
        if (ds && ds.type === 'line') {
          const yNum = extractYearFromLabel(ds.label);
          const isVis = typeof inst.isDatasetVisible === 'function' ? inst.isDatasetVisible(idx) : !ds.hidden;
          if (yNum && isVis) {
            vis.add(yNum);
          }
        }
      });
    });
    return vis;
  }

  function setPresetButtonHighlight(activeKey) {
    ['default', 'all', 'none'].forEach(k => {
      const btn = document.getElementById(`ovYearPresetBtn-${k}`);
      if (btn) btn.className = (k === activeKey) ? 'seg-btn-on' : 'seg-btn-off';
    });
  }

  function syncPresetHighlightFromCurrentSelection() {
    const pillEntries = getBatchYearPillEntries();
    const vis = getVisibleLineYearsAcrossAllMonthlyCharts();
    const wantPrevY = resolveDesiredPrevYear();

    if (vis.size === 0) {
      setPresetButtonHighlight('none');
      return;
    }
    if (wantPrevY !== null && vis.size === 1 && vis.has(wantPrevY)) {
      setPresetButtonHighlight('default');
      return;
    }
    if (pillEntries.length > 0 && pillEntries.every(p => vis.has(p.year))) {
      setPresetButtonHighlight('all');
      return;
    }
    setPresetButtonHighlight('');
  }

  // グラフ下部の比較年凡例クリック時も上部一括ピル（#ovYearBatchPills）を経由させ、上部バーと全6グラフの表示を常に一致させる
  window.__bindOvMonthlyLegendClickBridge = function (canvasId, config) {
    if (!OV_MONTHLY_CANVAS_SET.has(canvasId) || !config) return;
    config.options = config.options || {};
    config.options.plugins = config.options.plugins || {};
    config.options.plugins.legend = config.options.plugins.legend || {};
    const leg = config.options.plugins.legend;
    if (leg.onClick && leg.onClick.__v231OvLegendBridged) return;

    const defaultChartLegendClick = (typeof Chart !== 'undefined' && Chart.defaults && Chart.defaults.plugins && Chart.defaults.plugins.legend)
      ? Chart.defaults.plugins.legend.onClick
      : null;
    const origOnClick = typeof leg.onClick === 'function' ? leg.onClick : defaultChartLegendClick;

    const bridgedOnClick = function (evt, legendItem, legend) {
      try {
        const ch = legend && legend.chart;
        const dsIdx = legendItem && legendItem.datasetIndex;
        const ds = (ch && ch.data && Array.isArray(ch.data.datasets)) ? ch.data.datasets[dsIdx] : null;
        if (ds && ds.type === 'line') {
          const yNum = extractYearFromLabel(ds.label);
          const pill = yNum ? findBatchPillForYear(yNum) : null;
          if (pill && typeof pill.click === 'function') {
            _ovCompMode = 'custom';
            _needsPrevYearApply = false;
            pill.click();
            syncPresetHighlightFromCurrentSelection();
            return;
          }
        }
      } catch (e) {}
      if (typeof origOnClick === 'function') {
        return origOnClick.call(this, evt, legendItem, legend);
      }
    };
    bridgedOnClick.__v231OvLegendBridged = true;
    leg.onClick = bridgedOnClick;
  };

  // overview.js 本体のコントロール（none → 前年ピル1回クリック）を使って内部状態・上部ピル・集計チップ・全6グラフを同時に「前年のみ」へ揃える
  function applyExactPrevYearViaOverviewUI(origSetStateFn) {
    if (_internalSyncing) return false;
    const selYs = getSelectedTargetYearsSorted();
    if (!selYs.length) {
      _needsPrevYearApply = false;
      return false;
    }
    const pillEntries = getBatchYearPillEntries();
    if (!pillEntries.length) {
      return false;
    }

    const wantPrevY = resolveDesiredPrevYear();
    const wantHasPill = wantPrevY !== null && pillEntries.some(p => p.year === wantPrevY);

    _internalSyncing = true;
    try {
      if (typeof origSetStateFn === 'function') {
        origSetStateFn('none');
      }
      // 万が一残っている年があれば個別ピルでOFFにし、目的の前年（wantPrevY）だけを確実にONにする
      const visAfterNone = getVisibleLineYearsAcrossAllMonthlyCharts();
      visAfterNone.forEach(y => {
        if (!wantHasPill || y !== wantPrevY) {
          const p = findBatchPillForYear(y);
          if (p && typeof p.click === 'function') p.click();
        }
      });

      if (wantHasPill && !getVisibleLineYearsAcrossAllMonthlyCharts().has(wantPrevY)) {
        const freshPill = findBatchPillForYear(wantPrevY);
        if (freshPill && typeof freshPill.click === 'function') {
          freshPill.click();
        }
      }

      _needsPrevYearApply = false;
      setPresetButtonHighlight(wantHasPill ? 'default' : 'none');
      return true;
    } finally {
      _internalSyncing = false;
    }
  }

  function ensureDefaultPrevYearSyncedAfterRender(origSetStateFn) {
    if (_internalSyncing || _ovCompMode !== 'default') return;
    const selYs = getSelectedTargetYearsSorted();
    if (!selYs.length) return;
    const pillEntries = getBatchYearPillEntries();
    if (!pillEntries.length) return;

    const wantPrevY = resolveDesiredPrevYear();
    const vis = getVisibleLineYearsAcrossAllMonthlyCharts();
    const wantHasPill = wantPrevY !== null && pillEntries.some(p => p.year === wantPrevY);

    const exactMatch = !_needsPrevYearApply && (
      wantHasPill
        ? (vis.size === 1 && vis.has(wantPrevY))
        : (vis.size === 0)
    );
    if (exactMatch) {
      setPresetButtonHighlight(wantHasPill ? 'default' : 'none');
      return;
    }
    applyExactPrevYearViaOverviewUI(origSetStateFn);
  }

  function attachOverviewPrevYearHooks() {
    const origSetAllYears = (typeof window.setOverviewAllYearsState === 'function' && !window.setOverviewAllYearsState.__v231OrigRef)
      ? window.setOverviewAllYearsState
      : (window.setOverviewAllYearsState && window.setOverviewAllYearsState.__v231OrigRef) || null;

    if (origSetAllYears && !window.setOverviewAllYearsState.__v231PrevYearHooked) {
      const wrappedSetAllYears = function (mode) {
        if (_internalSyncing) {
          return origSetAllYears.apply(this, arguments);
        }
        if (mode === 'all' || mode === 'none') {
          _ovCompMode = mode;
          _needsPrevYearApply = false;
          const res = origSetAllYears.apply(this, arguments);
          setPresetButtonHighlight(mode);
          return res;
        }
        // mode === 'default'（「前年のみ」ボタン押下時）：2027年等の未来年に吸われず確実に選択年-1（前年）をONにする
        _ovCompMode = 'default';
        _needsPrevYearApply = true;
        if (applyExactPrevYearViaOverviewUI(origSetAllYears)) {
          return;
        }
        const res = origSetAllYears.apply(this, arguments);
        ensureDefaultPrevYearSyncedAfterRender(origSetAllYears);
        return res;
      };
      wrappedSetAllYears.__v231PrevYearHooked = true;
      wrappedSetAllYears.__v231OrigRef = origSetAllYears;
      window.setOverviewAllYearsState = wrappedSetAllYears;
    }

    // 上部一括バーの個別年ピルを手動クリックした際は custom モードへ移行
    const pillsWrap = document.getElementById('ovYearBatchPills');
    if (pillsWrap && !pillsWrap.__v231PillClickHooked) {
      pillsWrap.__v231PillClickHooked = true;
      pillsWrap.addEventListener('click', (ev) => {
        if (_internalSyncing) return;
        const btn = ev.target && ev.target.closest && ev.target.closest('.ov-year-pill, button, [onclick]');
        if (btn && pillsWrap.contains(btn)) {
          _ovCompMode = 'custom';
          _needsPrevYearApply = false;
          setTimeout(syncPresetHighlightFromCurrentSelection, 0);
        }
      }, true);
    }

    // 対象年を切り替えた際はデフォルト（前年のみ・月別）へリセット
    [
      'applySelectedYearSpec',
      'selectSingleTargetYear',
      'selectCurrentTargetYearOnly',
      'selectTargetYearAll'
    ].forEach(fnName => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v231ResetPrevYearHooked) return;
      const origFn = window[fnName];
      const wrappedFn = function () {
        _ovCompMode = 'default';
        _needsPrevYearApply = true;
        syncMonthlyModeButtonsToCompare();
        const res = origFn.apply(this, arguments);
        const isMonthlyNow = (typeof activeTab === 'undefined' || activeTab === 'overview') &&
          (typeof overviewSubMode === 'undefined' || overviewSubMode === 'monthly');
        if (isMonthlyNow) {
          ensureDefaultPrevYearSyncedAfterRender(origSetAllYears);
        }
        return res;
      };
      wrappedFn.__v231ResetPrevYearHooked = true;
      window[fnName] = wrappedFn;
    });

    // renderOverviewSection（月別推移の実描画）完了時に上部一括ピルと月別グラフ双方を「前年（選択年 - 1）」で完全同期
    if (typeof window.renderOverviewSection === 'function' && !window.renderOverviewSection.__v231PrevYearHooked) {
      const origRenderOv = window.renderOverviewSection;
      const wrappedRenderOv = function () {
        const isMonthlyPane = (typeof overviewSubMode === 'undefined' || overviewSubMode === 'monthly');
        const curSpec = typeof selectedYear !== 'undefined' ? String(selectedYear || '') : '';
        const availSig = typeof getAvailableYears === 'function' ? (getAvailableYears() || []).join(',') : '';

        if (!_internalSyncing && isMonthlyPane) {
          const yearOrDataChangedForMonthly =
            (curSpec !== _lastMonthlyRenderedYearSpec) ||
            (availSig !== _lastMonthlyAvailSig);
          if (yearOrDataChangedForMonthly) {
            _lastMonthlyRenderedYearSpec = curSpec;
            _lastMonthlyAvailSig = availSig;
            _ovCompMode = 'default';
            _needsPrevYearApply = true;
            syncMonthlyModeButtonsToCompare();
          }
        }

        const res = origRenderOv.apply(this, arguments);

        if (!_internalSyncing && isMonthlyPane) {
          if (_ovCompMode === 'default') {
            ensureDefaultPrevYearSyncedAfterRender(origSetAllYears);
          } else {
            syncPresetHighlightFromCurrentSelection();
          }
        }
        return res;
      };
      wrappedRenderOv.__v231PrevYearHooked = true;
      window.renderOverviewSection = wrappedRenderOv;
    }

    // 初回ロード時点で既に月別推移が描画済みであれば即座に前年へ同期
    const isMonthlyAtBoot = (typeof activeTab === 'undefined' || activeTab === 'overview') &&
      (typeof overviewSubMode === 'undefined' || overviewSubMode === 'monthly');
    if (isMonthlyAtBoot && getBatchYearPillEntries().length > 0) {
      _lastMonthlyRenderedYearSpec = typeof selectedYear !== 'undefined' ? String(selectedYear || '') : '';
      _lastMonthlyAvailSig = typeof getAvailableYears === 'function' ? (getAvailableYears() || []).join(',') : '';
      syncMonthlyModeButtonsToCompare();
      ensureDefaultPrevYearSyncedAfterRender(origSetAllYears);
    }
  }

  attachOverviewPrevYearHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachOverviewPrevYearHooks, { once: true });
  }
})();

// =========================================================================
// 配信ヒートマップ（#heatmapContainer）の色調を Result と同じソフトラベンダー系（#9470dc）に統一 (v230)
// =========================================================================
(function bindCalmStreamingHeatmapTone() {
  function softenHeatmapDomCells() {
    const wrap = document.getElementById('heatmapContainer');
    if (!wrap) return;
    const dark = typeof isDarkMode === 'function' && isDarkMode();
    wrap.querySelectorAll('[style*="background"]').forEach(el => {
      const bg = String(el.style.backgroundColor || '').trim();
      if (!bg) return;
      const m = bg.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i);
      if (!m) return;
      const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
      const a = m[4] !== undefined ? Number(m[4]) : 1;
      // 旧ビビッドパープル (147,51,234 / 168,85,247 / 192,38,211 等) を落ち着いた #9470dc (148,112,220) へ変換
      if (b >= 195 && r >= 120 && g <= 102 && (b - g) >= 105) {
        const calmAlpha = Math.round(Math.min(0.88, Math.max(0.12, a * (dark ? 0.84 : 0.88))) * 1000) / 1000;
        el.style.backgroundColor = `rgba(148, 112, 220, ${calmAlpha})`;
        if (!dark && calmAlpha < 0.56) {
          el.style.color = '#241f36';
        } else if (calmAlpha >= 0.56) {
          el.style.color = '#ffffff';
        }
      }
    });
  }

  function ensureHeatmapObserver() {
    const wrap = document.getElementById('heatmapContainer');
    if (!wrap || wrap.__v230CalmHmObserved || typeof MutationObserver !== 'function') return;
    wrap.__v230CalmHmObserved = true;
    const obs = new MutationObserver(() => softenHeatmapDomCells());
    obs.observe(wrap, { childList: true, subtree: true });
    softenHeatmapDomCells();
  }

  ensureHeatmapObserver();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', ensureHeatmapObserver, { once: true });
  }
})();

// =========================================================================
// 年度比較（年間推移 → 年度比較）：「活動バランス＝過去最大」＆「青色（#cmpYearB）＝-1年前」完全連動 (v231)
// - archive.js 内部の比較年状態へ origOnPairChange() 経由で確実にコミットし、「2026年 vs 2026年」の重複を解消
// - 上部の対象年切替時・初回データ読込時・赤色セレクト(#cmpYearA)変更時のすべてで青色(#cmpYearB)を自動で「-1年前」へ連動
// =========================================================================
(function bindArchiveDefaultRadarAndPrevYearSync() {
  let _needsPairDefaultSync = true;
  let _initialHashConsumed = false;
  let _ignoreHashOnNextSync = false;
  let _lastTargetSpecForCmp = '';
  let _lastAvailSigForCmp = '';
  let _lastKnownYearA = null;
  let _syncingArchiveDefaults = false;
  let _origRenderArcCalls = 0;

  function hashHasExplicitRadarPair() {
    const h = String((typeof location !== 'undefined' && location.hash) || '');
    return /(?:^|[#&])radar=pair(?:&|$)/i.test(h);
  }

  function hashExplicitCompareYears() {
    const h = String((typeof location !== 'undefined' && location.hash) || '');
    const mA = h.match(/(?:^|[#&])a=(20\d{2})(?:&|$)/);
    const mB = h.match(/(?:^|[#&])b=(20\d{2})(?:&|$)/);
    const yA = mA ? Number(mA[1]) : null;
    const yB = mB ? Number(mB[1]) : null;
    return {
      a: yA,
      // a と b が同一（例: a=2026&b=2026）の壊れたハッシュは無視して -1年前 へ自動補正させる
      b: (yB && yB !== yA) ? yB : null
    };
  }

  function syncRadarScaleButtonsUI() {
    const mode = (typeof radarScaleMode !== 'undefined' && radarScaleMode === 'pair') ? 'pair' : 'all';
    if (typeof radarScaleMode !== 'undefined') radarScaleMode = mode;
    const btnAll = document.getElementById('radarScaleBtn-all');
    const btnPair = document.getElementById('radarScaleBtn-pair');
    if (btnAll) btnAll.className = mode === 'all' ? 'seg-sm-on' : 'seg-sm-off';
    if (btnPair) btnPair.className = mode === 'pair' ? 'seg-sm-on' : 'seg-sm-off';
  }

  function getOptionEntries(selectEl) {
    if (!selectEl || !selectEl.options) return [];
    const out = [];
    Array.from(selectEl.options).forEach(o => {
      const rawV = String(o.value || '').trim();
      const m = rawV.match(/^(20\d{2})$/) || String(o.textContent || '').match(/(20\d{2})/);
      if (m) {
        const yNum = Number(m[1]);
        if (Number.isFinite(yNum)) {
          out.push({ year: yNum, value: rawV || String(yNum) });
        }
      }
    });
    return out;
  }

  function getSelectedYearFromSelect(selectEl) {
    if (!selectEl) return null;
    const rawV = String(selectEl.value || '').trim();
    const m = rawV.match(/(20\d{2})/);
    if (m) return Number(m[1]);
    const idx = selectEl.selectedIndex;
    if (idx >= 0 && selectEl.options && selectEl.options[idx]) {
      const m2 = String(selectEl.options[idx].textContent || '').match(/(20\d{2})/);
      if (m2) return Number(m2[1]);
    }
    return null;
  }

  function resolveDesiredBaseYearA(entriesA) {
    const optYears = entriesA.map(e => e.year);
    if (!optYears.length) return null;
    if (!(typeof isAllYearsSelected === 'function' && isAllYearsSelected())) {
      let selYs = [];
      if (typeof getSelectedYearsList === 'function') {
        selYs = (getSelectedYearsList() || []).map(Number).filter(Number.isFinite);
      } else if (typeof selectedYear !== 'undefined') {
        selYs = String(selectedYear || '').split(',').map(s => Number(s.trim())).filter(Number.isFinite);
      }
      if (selYs.length > 0) {
        const primaryY = selYs.length === 1 ? selYs[0] : Math.max(...selYs);
        if (optYears.includes(primaryY)) return primaryY;
      }
    }
    if (typeof getDefaultVisualYear === 'function') {
      const defY = Number(getDefaultVisualYear());
      if (optYears.includes(defY)) return defY;
    }
    const curCalY = new Date().getFullYear();
    const notFuture = optYears.filter(y => y <= curCalY);
    return notFuture.length > 0 ? Math.max(...notFuture) : optYears[0];
  }

  // 基準年 yearA に対して「-1年前（yearA - 1）」の option エントリを最優先で返す
  function resolvePrevComparisonEntryB(entriesB, yearA) {
    const candidates = entriesB.filter(e => e.year !== yearA);
    if (!candidates.length) return entriesB[0] || null;
    const directPrev = candidates.find(e => e.year === yearA - 1);
    if (directPrev) return directPrev;
    const older = candidates.filter(e => e.year < yearA).sort((a, b) => b.year - a.year);
    if (older.length > 0) return older[0];
    return candidates[0];
  }

  function attachArchiveCompareDefaultHooks() {
    if (!hashHasExplicitRadarPair() && typeof radarScaleMode !== 'undefined') {
      radarScaleMode = 'all';
    }
    syncRadarScaleButtonsUI();

    const origOnPairChange = (typeof window.onArchiveYearPairChange === 'function' && !window.onArchiveYearPairChange.__v231OrigRef)
      ? window.onArchiveYearPairChange
      : (window.onArchiveYearPairChange && window.onArchiveYearPairChange.__v231OrigRef) || null;

    const origRenderArc = (typeof window.renderArchiveSection === 'function' && !window.renderArchiveSection.__v231OrigRef)
      ? window.renderArchiveSection
      : (window.renderArchiveSection && window.renderArchiveSection.__v231OrigRef) || null;

    // DOM上の #cmpYearA / #cmpYearB の値を archive.js 本体の内部変数へ確実に反映して再描画させるヘルパー
    function commitSelectPairIntoArchiveEngine() {
      const selA = document.getElementById('cmpYearA');
      const curA = getSelectedYearFromSelect(selA);
      if (curA !== null) _lastKnownYearA = curA;

      _syncingArchiveDefaults = true;
      const prevAllow = window.__allowArchivePairSyncRerender;
      window.__allowArchivePairSyncRerender = true;
      try {
        const beforeCalls = _origRenderArcCalls;
        if (typeof origOnPairChange === 'function') {
          origOnPairChange();
        }
        if (_origRenderArcCalls === beforeCalls && typeof origRenderArc === 'function') {
          _origRenderArcCalls += 1;
          origRenderArc();
        }
        syncRadarScaleButtonsUI();
      } finally {
        window.__allowArchivePairSyncRerender = prevAllow;
        _syncingArchiveDefaults = false;
      }
    }

    window.__syncArchivePairFromDomSelects = commitSelectPairIntoArchiveEngine;

    function computeTargetPairEntries(entriesA, entriesB, allowInitialHash) {
      if (!entriesA.length || !entriesB.length) return null;
      const hashPair = allowInitialHash ? hashExplicitCompareYears() : { a: null, b: null };
      const wantYearA = (hashPair.a && entriesA.some(e => e.year === hashPair.a))
        ? hashPair.a
        : resolveDesiredBaseYearA(entriesA);
      const entryA = entriesA.find(e => e.year === wantYearA) || entriesA[0];
      if (!entryA) return null;

      let entryB = null;
      if (hashPair.b && hashPair.b !== entryA.year) {
        entryB = entriesB.find(e => e.year === hashPair.b) || null;
      }
      if (!entryB) {
        entryB = resolvePrevComparisonEntryB(entriesB, entryA.year);
      }
      return { entryA, entryB };
    }

    // document キャプチャ段階で #cmpYearA の手動変更を捕捉し、inline onchange より先に #cmpYearB を「-1年前」へ切り替える
    if (typeof document !== 'undefined' && !document.__v231CmpACaptureHooked) {
      document.__v231CmpACaptureHooked = true;
      document.addEventListener('change', (ev) => {
        if (_syncingArchiveDefaults) return;
        const t = ev && ev.target;
        if (!t || !t.id) return;
        if (t.id === 'cmpYearA') {
          const selB = document.getElementById('cmpYearB');
          const yA = getSelectedYearFromSelect(t);
          if (selB && yA !== null) {
            const entriesB = getOptionEntries(selB);
            const wantB = resolvePrevComparisonEntryB(entriesB, yA);
            if (wantB && selB.value !== wantB.value) {
              selB.value = wantB.value;
            }
            _lastKnownYearA = yA;
          }
          _needsPairDefaultSync = false;
          _initialHashConsumed = true;
        } else if (t.id === 'cmpYearB') {
          _needsPairDefaultSync = false;
          _initialHashConsumed = true;
        }
      }, true);
    }

    // onArchiveYearPairChange 自体もラップし、プログラム経由で #cmpYearA が変わった際も青色(#cmpYearB)を -1年前 に連動
    if (origOnPairChange && !window.onArchiveYearPairChange.__v231PairHooked) {
      const wrappedOnPairChange = function () {
        if (!_syncingArchiveDefaults) {
          const selA = document.getElementById('cmpYearA');
          const selB = document.getElementById('cmpYearB');
          const curA = getSelectedYearFromSelect(selA);
          if (selA && selB && curA !== null) {
            const entriesB = getOptionEntries(selB);
            if (entriesB.length >= 2 && _lastKnownYearA !== null && curA !== _lastKnownYearA) {
              const wantB = resolvePrevComparisonEntryB(entriesB, curA);
              if (wantB && selB.value !== wantB.value) {
                selB.value = wantB.value;
              }
            }
            _lastKnownYearA = curA;
          }
          _needsPairDefaultSync = false;
          _initialHashConsumed = true;
        }
        return origOnPairChange.apply(this, arguments);
      };
      wrappedOnPairChange.__v231PairHooked = true;
      wrappedOnPairChange.__v231OrigRef = origOnPairChange;
      window.onArchiveYearPairChange = wrappedOnPairChange;
    }

    // 上部ヘッダーの対象年変更時は古いURLハッシュの a/b を無視して「新しい対象年 vs -1年前」へリセット
    [
      'applySelectedYearSpec',
      'selectSingleTargetYear',
      'selectCurrentTargetYearOnly',
      'selectTargetYearAll'
    ].forEach(fnName => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v231CmpResetHooked) return;
      const origFn = window[fnName];
      const wrappedFn = function () {
        const beforeSpec = typeof selectedYear !== 'undefined' ? String(selectedYear || '') : '';
        _needsPairDefaultSync = true;
        _ignoreHashOnNextSync = true;
        const res = origFn.apply(this, arguments);
        const afterSpec = typeof selectedYear !== 'undefined' ? String(selectedYear || '') : '';
        if (afterSpec !== beforeSpec) {
          _lastTargetSpecForCmp = afterSpec;
          const selA = document.getElementById('cmpYearA');
          const selB = document.getElementById('cmpYearB');
          const entriesA = getOptionEntries(selA);
          const entriesB = getOptionEntries(selB);
          if (entriesA.length >= 2 && entriesB.length >= 2) {
            const pair = computeTargetPairEntries(entriesA, entriesB, false);
            if (pair && pair.entryA && pair.entryB) {
              const diffDom = (selA.value !== pair.entryA.value) || (selB.value !== pair.entryB.value);
              selA.value = pair.entryA.value;
              selB.value = pair.entryB.value;
              _lastKnownYearA = pair.entryA.year;
              const onCompareNow = typeof activeTab !== 'undefined' && activeTab === 'overview' &&
                typeof overviewSubMode !== 'undefined' && overviewSubMode === 'compare';
              if (onCompareNow) {
                _needsPairDefaultSync = false;
                _ignoreHashOnNextSync = false;
                if (diffDom) commitSelectPairIntoArchiveEngine();
              }
            }
          }
        }
        return res;
      };
      wrappedFn.__v231CmpResetHooked = true;
      window[fnName] = wrappedFn;
    });

    if (origRenderArc && !window.renderArchiveSection.__v231CmpDefaultHooked) {
      const wrappedRenderArc = function () {
        if (_syncingArchiveDefaults) {
          _origRenderArcCalls += 1;
          const r = origRenderArc.apply(this, arguments);
          syncRadarScaleButtonsUI();
          return r;
        }

        const curSpec = typeof selectedYear !== 'undefined' ? String(selectedYear || '') : '';
        const availYearsList = (typeof getAvailableYears === 'function' ? getAvailableYears() : []);
        const availSig = availYearsList.join(',');

        if (curSpec !== _lastTargetSpecForCmp || availSig !== _lastAvailSigForCmp) {
          const wasAlreadyInitialized = Boolean(_lastTargetSpecForCmp);
          _lastTargetSpecForCmp = curSpec;
          _lastAvailSigForCmp = availSig;
          _needsPairDefaultSync = true;
          if (wasAlreadyInitialized && curSpec !== '') {
            _ignoreHashOnNextSync = true;
          }
        }

        syncRadarScaleButtonsUI();
        _origRenderArcCalls += 1;
        const res = origRenderArc.apply(this, arguments);
        syncRadarScaleButtonsUI();

        // origRenderArc 実行後に #cmpYearA / #cmpYearB の実オプションと選択値を検証し、
        // デフォルト同期が必要な場合、または「2026年 vs 2026年」のように同年重複している場合は即座に「基準年 vs -1年前」をコミット
        const selA = document.getElementById('cmpYearA');
        const selB = document.getElementById('cmpYearB');
        const entriesA = getOptionEntries(selA);
        const entriesB = getOptionEntries(selB);

        if (entriesA.length >= 2 && entriesB.length >= 2) {
          const curA = getSelectedYearFromSelect(selA);
          const curB = getSelectedYearFromSelect(selB);
          const hasSameYearCollision = (curA !== null && curB !== null && curA === curB);

          if (_needsPairDefaultSync || hasSameYearCollision) {
            const allowHash = !_ignoreHashOnNextSync && !_initialHashConsumed && !_needsPairDefaultSync ? false : (!_ignoreHashOnNextSync && !_initialHashConsumed);
            let targetEntryA = null;
            let targetEntryB = null;

            if (_needsPairDefaultSync) {
              const pair = computeTargetPairEntries(entriesA, entriesB, allowHash);
              if (pair) {
                targetEntryA = pair.entryA;
                targetEntryB = pair.entryB;
              }
            } else if (hasSameYearCollision) {
              targetEntryA = entriesA.find(e => e.year === curA) || entriesA[0];
              targetEntryB = resolvePrevComparisonEntryB(entriesB, targetEntryA.year);
            }

            // サンプルデータ（単年のみ）の間はフラグを消費せず、本データ（複数年）読込後に確実に完了マークする
            if (availYearsList.length >= 2 || entriesB.length >= 2) {
              _needsPairDefaultSync = false;
              _initialHashConsumed = true;
              _ignoreHashOnNextSync = false;
            }

            if (targetEntryA && targetEntryB) {
              _lastKnownYearA = targetEntryA.year;
              if (selA.value !== targetEntryA.value || selB.value !== targetEntryB.value) {
                selA.value = targetEntryA.value;
                selB.value = targetEntryB.value;
                commitSelectPairIntoArchiveEngine();
              }
            }
          } else if (curA !== null) {
            _lastKnownYearA = curA;
          }
        }

        return res;
      };
      wrappedRenderArc.__v231CmpDefaultHooked = true;
      wrappedRenderArc.__v231OrigRef = origRenderArc;
      window.renderArchiveSection = wrappedRenderArc;
    }
  }

  attachArchiveCompareDefaultHooks();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', attachArchiveCompareDefaultHooks, { once: true });
  }
})();
