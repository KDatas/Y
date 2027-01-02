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
    const fallbackIconSvg = '<svg class="w-4 h-4 opacity-35" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><polygon points="10 9 15 12 10 15 10 9"/></svg>';
    const thumbHtml = g.coverThumb
      ? `<img src="${escapeHtml(g.coverThumb)}" alt="${escapeHtml(g.name)}" loading="lazy" style="${posStyle}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" /><div class="hidden w-full h-full flex items-center justify-center mv-thumb-fallback select-none">${fallbackIconSvg}</div>`
      : `<div class="w-full h-full flex items-center justify-center mv-thumb-fallback select-none">${fallbackIconSvg}</div>`;
    const membersSub = (isGrp && Array.isArray(g.topMembers) && g.topMembers.length)
      ? `<div class="text-[10px] text-slate-500 truncate mt-0.5" title="${escapeHtml(g.topMembers.join(', '))}">共演: ${escapeHtml(g.topMembers.slice(0, 4).join(', '))}${g.topMembers.length > 4 ? '…' : ''}</div>`
      : '';
    const catBadgeHtml = isGroupMode ? '' : renderColoredBadge(catLabel, catColor);

    return `<button type="button" onclick="openStreamSeriesDetailByIdx(${idx})" class="group text-left rounded-xl border border-purple-100/90 hover:border-purple-300 bg-white p-2.5 shadow-xs hover:shadow-md transition cursor-pointer flex items-center gap-3 min-w-0">
      <div class="relative w-24 aspect-video rounded-md overflow-hidden bg-slate-100 shrink-0">
        ${thumbHtml}
        <span class="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-900/80 text-white font-mono text-[9.5px] font-bold">全${g.episodeCount}枠</span>
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5 flex-wrap">
          ${catBadgeHtml}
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
    '',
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
  if (m) {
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
  const selYrRaw = typeof selectedYear !== 'undefined' ? String(selectedYear || '').trim() : '';
  if (/^20\d{2}$/.test(selYrRaw)) {
    const mShort = s.match(/(?:^|[^\d:])(\d{1,2})[\/月](\d{1,2})日?(?:\s*[(（][日月火水木金土][)）])?(?:\s+(\d{1,2}):(\d{2}))?/);
    if (mShort && Number(mShort[1]) >= 1 && Number(mShort[1]) <= 12 && Number(mShort[2]) >= 1 && Number(mShort[2]) <= 31) {
      const mo2 = String(Number(mShort[1])).padStart(2, '0');
      const d2 = String(Number(mShort[2])).padStart(2, '0');
      const sk8 = `${selYrRaw}${mo2}${d2}`;
      if (mShort[3] !== undefined && mShort[4] !== undefined) {
        const hh2 = String(Number(mShort[3])).padStart(2, '0');
        const mm2 = String(Number(mShort[4])).padStart(2, '0');
        return { sk12: `${sk8}${hh2}${mm2}`, sk8 };
      }
      return { sk12: '', sk8 };
    }
  }
  return { sk12: '', sk8 };
}

function enhanceStreamDomWithArchiveLinks() {
  if (!appData || !Array.isArray(appData.streams)) return;

  const byUid = new Map();
  const bySkTitle = new Map();
  const bySkList = new Map();
  const byDayTitle = new Map();
  const byDayList = new Map();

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
    if (day8) {
      if (!byDayList.has(day8)) byDayList.set(day8, []);
      byDayList.get(day8).push(s);
      if (nt && !byDayTitle.has(`${day8}__${nt}`)) {
        byDayTitle.set(`${day8}__${nt}`, s);
      }
    }
  });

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
    if (sk8 && byDayList.has(sk8)) {
      const dList = byDayList.get(sk8);
      if (dList.length === 1) return dList[0];
      if (nt) {
        const subHit = dList.find(x => {
          const xnt = normalizeStreamDomMatchTitle(x.title);
          return xnt && (nt.includes(xnt) || xnt.includes(nt));
        });
        if (subHit) return subHit;
      }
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
          if (ev.target && ev.target.closest) {
            if (typeof window.__findSetlistActionTrigger === 'function' && window.__findSetlistActionTrigger(ev.target)) return;
            const hitAct = ev.target.closest('a, button, input, select, textarea, label, [onclick]');
            if (hitAct && hitAct !== tr) return;
          }
          if (typeof window.openSingleStreamModal === 'function') {
            window.openSingleStreamModal(st._uid);
          }
        });
      }
    });
  }

  const extractCleanStreamTitleFromNode = (container) => {
    if (!container || !container.querySelectorAll) return '';
    const isMetaOrRankNode = (el, txt) => {
      if (!txt) return true;
      if (el.classList && (el.classList.contains('ui-rank-badge') || el.classList.contains('st-link-merge-badge') || el.classList.contains('collab-partner-tag'))) return true;
      if (el.dataset && el.dataset.origRankNum) return true;
      if (/^#?\d{1,2}(?:位)?$/.test(txt)) return true;
      if (/^\d{4}[\/\-年]\d{1,2}[\/\-月]\d{1,2}/.test(txt)) return true;
      if (/^(?:\d+:)?\d{1,2}:\d{2}$/.test(txt)) return true;
      if (/^\d+(?:\.\d+)?\s*(?:h|時間|分|回|枠)(?:\s*\d+\s*(?:分|秒))?$/i.test(txt)) return true;
      return false;
    };
    const candidates = container.querySelectorAll('.log-title-clamp, .detail-title-clamp, .truncate, [title], .font-bold, .font-semibold');
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (el.closest && el.closest('.st-link-merge-badge, .collab-partner-tag, .ev-setlist-btn')) continue;
      const tAttr = String(el.getAttribute('title') || '').trim();
      if (tAttr && !/^🔗|^\[1\//.test(tAttr) && !isMetaOrRankNode(el, tAttr)) {
        return tAttr;
      }
      if (el.children && el.children.length > 0 && !el.classList.contains('truncate')) continue;
      const tx = String(el.textContent || '').trim();
      if (!isMetaOrRankNode(el, tx)) {
        return tx;
      }
    }
    return '';
  };

  // 2) 配信ランキング TOP10（#streamTopDurationWrap：最長・最短の各枠、および1日合計時間・1日最多回数の各日クリックで詳細モーダルを開く）
  const topWrap = document.getElementById('streamTopDurationWrap');
  if (topWrap) {
    const modeNow = typeof streamTop10Mode !== 'undefined' ? String(streamTop10Mode) : 'longest';
    const rankRows = topWrap.querySelectorAll('.ui-rank-row').length > 0
      ? Array.from(topWrap.querySelectorAll('.ui-rank-row'))
      : Array.from(topWrap.children);
    rankRows.forEach(row => {
      if (!row || row.getAttribute('onclick') || row.dataset.rowClickBound) return;
      if (modeNow === 'dayHours' || modeNow === 'dayCount') {
        const { sk8 } = extractSortKeyFromDomText(row.textContent || '');
        const dayStreams = (sk8 && byDayList.has(sk8))
          ? byDayList.get(sk8).filter(s => s && !s.isExcluded && (modeNow === 'dayHours' || !s.isError))
          : [];
        if (!dayStreams.length) return;
        row.dataset.rowClickBound = '1';
        row.classList.add('cursor-pointer');
        row.addEventListener('click', (ev) => {
          if (ev.target && ev.target.closest) {
            const hitAct = ev.target.closest('a, button, input, select, textarea, label, [onclick]');
            if (hitAct && hitAct !== row) return;
          }
          const fmtDay = `${sk8.slice(0, 4)}/${sk8.slice(4, 6)}/${sk8.slice(6, 8)}`;
          if (dayStreams.length === 1 && dayStreams[0]._uid && typeof window.openSingleStreamModal === 'function') {
            window.openSingleStreamModal(dayStreams[0]._uid);
          } else if (typeof window.showStreamDetailModal === 'function') {
            window.showStreamDetailModal(`${fmtDay} の配信一覧`, dayStreams);
          }
        });
        return;
      }

      const rawTitle = extractCleanStreamTitleFromNode(row);
      const st = resolveStreamFromDomParts(row, row.textContent || '', rawTitle);
      if (!st || !st._uid) return;
      row.dataset.rowClickBound = '1';
      row.classList.add('cursor-pointer');
      row.addEventListener('click', (ev) => {
        if (ev.target && ev.target.closest) {
          if (typeof window.__findSetlistActionTrigger === 'function' && window.__findSetlistActionTrigger(ev.target)) return;
          const hitAct = ev.target.closest('a, button, input, select, textarea, label, [onclick]');
          if (hitAct && hitAct !== row) return;
        }
        if (typeof window.openSingleStreamModal === 'function') {
          window.openSingleStreamModal(st._uid);
        }
      });
    });
  }

  // 3) 配信ログ（ギャラリー表示 #streamLogGalleryViewWrap：サムネ上の時間バッジやカードどこをクリックしても詳細モーダルを開く）
  const galWrap = document.getElementById('streamLogGalleryViewWrap');
  if (galWrap) {
    Array.from(galWrap.querySelectorAll('.mv-gallery-card')).forEach(card => {
      if (!card || card.getAttribute('onclick') || card.dataset.rowClickBound) return;
      const rawTitle = extractCleanStreamTitleFromNode(card);
      const st = resolveStreamFromDomParts(card, card.textContent || '', rawTitle);
      if (!st || !st._uid) return;
      card.dataset.rowClickBound = '1';
      card.classList.add('cursor-pointer');
      card.addEventListener('click', (ev) => {
        if (ev.target && ev.target.closest) {
          if (typeof window.__findSetlistActionTrigger === 'function' && window.__findSetlistActionTrigger(ev.target)) return;
          const hitAct = ev.target.closest('a, button, input, select, textarea, label, [onclick]');
          if (hitAct && hitAct !== card) return;
        }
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

    if (typeof streamGalleryThumbOnly !== 'undefined') streamGalleryThumbOnly = false;
    if (typeof setlistLogNoOrderOnly !== 'undefined') setlistLogNoOrderOnly = false;
    if (typeof ytShowExcluded !== 'undefined') ytShowExcluded = false;
    window.toggleStreamGalleryThumbOnly = function () {
      if (typeof streamGalleryThumbOnly !== 'undefined') streamGalleryThumbOnly = false;
    };
    window.toggleSetlistLogNoOrderOnly = function () {
      if (typeof setlistLogNoOrderOnly !== 'undefined') setlistLogNoOrderOnly = false;
    };
    window.toggleYoutubeShowExcluded = function () {
      if (typeof ytShowExcluded !== 'undefined') ytShowExcluded = false;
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
          const arcSt = cleanSingleLineField(s.archiveStatus || '');
          if (!ser && !cat && !excl && !u && !arcSt) return;
          const payload = { series: ser, seriesCat: cat, seriesExcluded: excl, url: u, archiveStatus: arcSt };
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
          if (!s.archiveStatus && hit.archiveStatus) s.archiveStatus = hit.archiveStatus;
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
  // IIFE初期化先頭で宣言し、data-design="4" 起動時の syncFixedStreamCatGlobalMap() → tuneHexForDesign4Pastel() 呼び出しでの TDZ ReferenceError を完全防止 (v336)
  var _d4TunedOutputSet = new Set();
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

  const FALLBACK_DISTINCT_POOL_LIGHT = [
    '#74b8c2', '#e4ac6c', '#9094de', '#e088ae', '#84be84',
    '#78ace0', '#c88ec6', '#dc9c80', '#9aa8ba', '#a68ede'
  ];
  const FALLBACK_DISTINCT_POOL_DARK = [
    '#4f9da6', '#d18b4b', '#7378cf', '#cc6892', '#6ba368',
    '#4e8ec4', '#b870b5', '#c4795b', '#7c8ba1', '#8e74c9'
  ];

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

  // 枠の長さ 7段階（~30m / 30m~ / 1h~ / 1.5h~ / 2h~ / 3h~ / 4h~）：
  // メイン帯の 1h~（セルリアンブルー）と 1.5h~（アメジストパープル）を明確に色分けした7色スペクトラム (v297)
  const STREAM_DURATION_GRADIENT_STOPS_LIGHT = ['#6cc293', '#58b8c4', '#6c8cd8', '#a676dc', '#dfb46b', '#de8764', '#d4657e'];
  const STREAM_DURATION_GRADIENT_STOPS_DARK  = ['#55ac7e', '#43a2ae', '#5b7bc6', '#9768ce', '#cca058', '#ca7452', '#c2546d'];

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

  function mapPaletteForActiveDesign(srcMap, dark) {
    const dm = (typeof document !== 'undefined' && document.documentElement)
      ? document.documentElement.getAttribute('data-design')
      : '1';
    if (dm === '2' && typeof tuneHexForDesign2Calm === 'function') {
      const out = {};
      Object.keys(srcMap).forEach(k => {
        out[k] = tuneHexForDesign2Calm(srcMap[k], dark);
      });
      return out;
    }
    if (dm === '4' && typeof tuneHexForDesign4Pastel === 'function') {
      const out = {};
      Object.keys(srcMap).forEach(k => {
        out[k] = tuneHexForDesign4Pastel(srcMap[k], dark, false);
      });
      return out;
    }
    return srcMap;
  }

  function syncFixedStreamCatGlobalMap() {
    const dark = typeof isDarkMode === 'function' && isDarkMode();
    if (typeof FIXED_STREAM_CAT_COLORS === 'object' && FIXED_STREAM_CAT_COLORS) {
      Object.assign(FIXED_STREAM_CAT_COLORS, mapPaletteForActiveDesign(dark ? DISTINCT_STREAM_CAT_COLORS_DARK : DISTINCT_STREAM_CAT_COLORS_LIGHT, dark));
    }
    if (typeof FIXED_EVENT_TYPE_COLORS === 'object' && FIXED_EVENT_TYPE_COLORS) {
      Object.assign(FIXED_EVENT_TYPE_COLORS, mapPaletteForActiveDesign(dark ? DISTINCT_EVENT_TYPE_COLORS_DARK : DISTINCT_EVENT_TYPE_COLORS_LIGHT, dark));
    }
    if (typeof FIXED_SETLIST_TYPE_COLORS === 'object' && FIXED_SETLIST_TYPE_COLORS) {
      Object.assign(FIXED_SETLIST_TYPE_COLORS, mapPaletteForActiveDesign(dark ? CALM_SETLIST_TYPE_COLORS_DARK : CALM_SETLIST_TYPE_COLORS_LIGHT, dark));
    }
    if (typeof FIXED_YOUTUBE_CHANNEL_COLORS === 'object' && FIXED_YOUTUBE_CHANNEL_COLORS) {
      Object.assign(FIXED_YOUTUBE_CHANNEL_COLORS, mapPaletteForActiveDesign(dark ? UNIFIED_YOUTUBE_CH_COLORS_DARK : UNIFIED_YOUTUBE_CH_COLORS_LIGHT, dark));
    }
    if (typeof FIXED_RELEASE_TYPE_COLORS === 'object' && FIXED_RELEASE_TYPE_COLORS) {
      Object.assign(FIXED_RELEASE_TYPE_COLORS, mapPaletteForActiveDesign(dark ? UNIFIED_RELEASE_TYPE_COLORS_DARK : UNIFIED_RELEASE_TYPE_COLORS_LIGHT, dark));
    }
  }

  syncFixedStreamCatGlobalMap();
  window.__syncFixedPaletteMapsOnly = syncFixedStreamCatGlobalMap;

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
    if (s < 1800)  return stops[0]; // ~30m  (ミントグリーン)
    if (s < 3600)  return stops[1]; // 30m~  (ターコイズ水色)
    if (s < 5400)  return stops[2]; // 1h~   (セルリアンブルー)
    if (s < 7200)  return stops[3]; // 1.5h~ (アメジストパープル)
    if (s < 10800) return stops[4]; // 2h~   (ハニーアンバー)
    if (s < 14400) return stops[5]; // 3h~   (コーラルオレンジ)
    return stops[6];                // 4h~   (ベリーローズ)
  }

  function buildDurationColorMapAndCache(rawLabels, isDark, allowSchemaCache = false) {
    const parsed = [];
    (rawLabels || []).forEach((lbl, idx) => {
      const cleanLbl = String(lbl || '').trim();
      const rng = parseStreamDurationLabelSec(cleanLbl);
      if (rng) parsed.push({ label: cleanLbl, minSec: rng.minSec, maxSec: rng.maxSec, idx });
    });
    if (parsed.length < 1) return null;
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
            const dmSw = getCurrentChartDesignMode();
          const dkSw = typeof isDarkMode === 'function' && isDarkMode();
          const effSwCol = dmSw === '2' ? tuneHexForDesign2Calm(col, dkSw, idx) : (dmSw === '3' ? tuneHexForDesign3Velvet(col, dkSw) : (dmSw === '4' ? tuneHexForDesign4Pastel(col, dkSw, false) : col));
          sw.style.background = effSwCol;
          sw.style.backgroundColor = effSwCol;
          sw.classList.toggle('d4-sparkle-swatch', dmSw === '4' || dmSw === '3');
          sw.style.borderRadius = (dmSw === '4' || dmSw === '3') ? '0' : (dmSw === '2' ? '9999px' : '3px');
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
        const dmSw2 = getCurrentChartDesignMode();
        const dkSw2 = typeof isDarkMode === 'function' && isDarkMode();
        const effMatchedCol = dmSw2 === '2' ? tuneHexForDesign2Calm(matched.color, dkSw2, matched.idx) : (dmSw2 === '3' ? tuneHexForDesign3Velvet(matched.color, dkSw2) : (dmSw2 === '4' ? tuneHexForDesign4Pastel(matched.color, dkSw2, false) : matched.color));
        sw.style.background = effMatchedCol;
        sw.style.backgroundColor = effMatchedCol;
        sw.classList.toggle('d4-sparkle-swatch', dmSw2 === '4' || dmSw2 === '3');
        sw.style.borderRadius = (dmSw2 === '4' || dmSw2 === '3') ? '0' : (dmSw2 === '2' ? '9999px' : '3px');
      }
    });
  }

  window.__syncAllDoughnutHtmlLegends = function () {
    _latestDoughnutPaletteByLegendId.forEach((_, legId) => {
      try { applyStoredPaletteToLegendDom(legId); } catch (e) {}
    });
  };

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
      if (typeof window.renderAll === 'function') {
        try { window.renderAll(); } catch (e) {}
      } else {
        const curTab = typeof activeTab !== 'undefined' ? String(activeTab || '') : '';
        const fnName = tabRenderMap[curTab];
        if (fnName && typeof window[fnName] === 'function') {
          try { window[fnName](); } catch (e) {}
        }
      }
      if (typeof window.__syncDesign2InlineColors === 'function') {
        try { window.__syncDesign2InlineColors(); } catch (e) {}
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
      const curDmDisp = getCurrentChartDesignMode();
      if (curDmDisp === '2' && typeof col === 'string' && /^(?:#|rgb)/i.test(col.trim())) {
        return tuneHexForDesign2Calm(col, dark);
      }
      if (curDmDisp === '4' && typeof col === 'string' && /^(?:#|rgb)/i.test(col.trim())) {
        return tuneHexForDesign4Pastel(col, dark, false);
      }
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

  function isUiDesignV4() {
    return typeof document !== 'undefined' &&
      !!document.documentElement &&
      document.documentElement.getAttribute('data-design') === '4';
  }
  window.isUiDesignV4 = isUiDesignV4;

  function getCurrentChartDesignMode() {
    if (typeof document !== 'undefined' && document.documentElement) {
      const dm = document.documentElement.getAttribute('data-design');
      if (dm === '2' || dm === '3' || dm === '4') return dm;
    }
    return '1';
  }

  function shiftHexBrightness(hexStr, delta) {
    const rgba = parseCssColorToRgba(hexStr);
    if (!rgba) return hexStr;
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    const r = delta >= 0 ? clamp(rgba[0] + (255 - rgba[0]) * delta) : clamp(rgba[0] * (1 + delta));
    const g = delta >= 0 ? clamp(rgba[1] + (255 - rgba[1]) * delta) : clamp(rgba[1] * (1 + delta));
    const b = delta >= 0 ? clamp(rgba[2] + (255 - rgba[2]) * delta) : clamp(rgba[2] * (1 + delta));
    return rgbToHexStr(r, g, b);
  }

  function hexToRgbaCss(hexStr, alpha) {
    const rgba = parseCssColorToRgba(hexStr);
    if (!rgba) return hexStr;
    const a = Math.max(0, Math.min(1, Math.round(Number(alpha) * 1000) / 1000));
    return `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${a})`;
  }

  // デザイン3専用：添付リファレンス（Majorelle #6A4DD4 / Wisteria #A4A7E3 / Soft Periwinkle #9580D4 /
  // Pearl Aqua #75CBD1 / Sky Reflection #75ADC9 / Thistle #D99CE8）の透明感あるアイリス＆アクア調へ調律 (v311)
  function tuneHexForDesign3Velvet(hexStr, isDark) {
    const rgba = parseCssColorToRgba(hexStr);
    if (!rgba) return hexStr;
    let [h, s, l] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    if (s < 0.10) return hexStr;
    let deg = h * 360;
    if (deg >= 110 && deg <= 178) {
      deg = 166 + (deg - 110) * 0.36;
      h = (deg % 360) / 360;
    } else if (deg >= 24 && deg <= 58) {
      s = Math.min(0.72, s * 1.04);
    }
    const nextS = Math.min(0.76, Math.max(0.42, s * 1.10 + 0.04));
    const nextL = isDark
      ? Math.min(0.75, Math.max(0.52, l * 1.04 + 0.04))
      : Math.min(0.68, Math.max(0.48, l * 0.96 + 0.03));
    const [nr, ng, nb] = hslToRgb(h, nextS, nextL);
    return rgbToHexStr(nr, ng, nb);
  }
  window.__tuneHexForDesign3Velvet = tuneHexForDesign3Velvet;

  // デザイン4専用：ライトモードはミルキーパステル、ダークモードは左タブやヒートマップ（#b67387〜#c67c92）と調和する
  // 落ち着いた「くすみココアパステル」（S:24〜39%, L:55〜61%）へ調律し、原色ぎらつきと白浮きの双方を解消 (v338)
  function tuneHexForDesign4Pastel(hexStr, isDark, isLine = false) {
    if (!_d4TunedOutputSet) _d4TunedOutputSet = new Set();
    const sRaw = String(hexStr || '').trim();
    if (!sRaw) return isDark ? '#c27a92' : '#e48da4';
    const low = sRaw.toLowerCase();
    if (low === '#e4e7f0' || low === '#26213b') return isDark ? '#312636' : '#f2e4ea';
    const modeTag = `${isDark ? 'd' : 'l'}_${isLine ? '1' : '0'}|`;
    if (_d4TunedOutputSet.has(modeTag + low)) return sRaw;

    const rgba = parseCssColorToRgba(sRaw);
    if (!rgba) return sRaw;
    let [h, s, l] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    if (s <= 0.08) return sRaw;

    // 「別枠・その他」など元々彩度の低いスレートグレー系（s <= 0.24）は青色に化けないよう落ち着いたモーヴスレートに保つ
    if (s <= 0.24) {
      const nsMuted = isDark ? Math.min(0.18, max0(0.11, s * 0.85)) : Math.min(0.26, max0(0.16, s * 1.05));
      const nlMuted = isDark ? 0.56 : 0.73;
      const [mr, mg, mb] = hslToRgb(h, nsMuted, nlMuted);
      const outMuted = rgbToHexStr(mr, mg, mb);
      _d4TunedOutputSet.add(modeTag + outMuted.toLowerCase());
      return outMuted;
    }

    function max0(a, b) { return a > b ? a : b; }

    let deg = h * 360;
    // 蛍光感が出やすい青紫〜マゼンタ紫（268°〜318°）を、デザイン4標準のソフトラベンダー／ライラック帯（258°〜292°）へ穏やかに寄せる
    if (deg >= 268 && deg <= 318) {
      deg = 259 + (deg - 268) * 0.56;
      h = (deg % 360) / 360;
    } else if (deg >= 112 && deg <= 170) {
      // 原色グリーンはパステルセージミント帯（152°〜168°）へ整える
      deg = 152 + (deg - 112) * 0.28;
      h = (deg % 360) / 360;
    }

    const isPurpleLilac = deg >= 248 && deg <= 320;
    const isMintGreen   = deg >= 92 && deg < 182;
    const isWarmHoney   = deg >= 24 && deg < 92;

    let nextS;
    let nextL;
    if (!isDark) {
      if (isPurpleLilac) {
        nextS = Math.min(0.50, Math.max(0.38, s * 0.58 + 0.10));
        nextL = isLine
          ? Math.min(0.71, Math.max(0.65, l * 0.22 + 0.55))
          : Math.min(0.77, Math.max(0.72, l * 0.20 + 0.63));
      } else if (isMintGreen) {
        nextS = Math.min(0.42, Math.max(0.32, s * 0.52 + 0.08));
        nextL = isLine
          ? Math.min(0.68, Math.max(0.62, l * 0.22 + 0.53))
          : Math.min(0.74, Math.max(0.68, l * 0.20 + 0.59));
      } else if (isWarmHoney) {
        nextS = Math.min(0.55, Math.max(0.40, s * 0.64 + 0.10));
        nextL = isLine
          ? Math.min(0.72, Math.max(0.66, l * 0.22 + 0.56))
          : Math.min(0.77, Math.max(0.72, l * 0.20 + 0.63));
      } else {
        nextS = Math.min(0.56, Math.max(0.42, s * 0.66 + 0.10));
        nextL = isLine
          ? Math.min(0.71, Math.max(0.65, l * 0.22 + 0.55))
          : Math.min(0.76, Math.max(0.70, l * 0.22 + 0.60));
      }
    } else {
      // ダークモード：ヒートマップ高濃度セル（#b67387: S=31.5%, L=58.2% 〜 #c67c92: S=39.4%, L=63.1%）や
      // ココアプラム背景（#221B26）と同トーンの落ち着いたくすみパステルへ統一 (v338)
      if (isPurpleLilac) {
        nextS = Math.min(0.35, Math.max(0.27, s * 0.38 + 0.08));
        nextL = isLine
          ? Math.min(0.65, Math.max(0.60, l * 0.14 + 0.54))
          : Math.min(0.61, Math.max(0.56, l * 0.14 + 0.50));
      } else if (isMintGreen) {
        nextS = Math.min(0.31, Math.max(0.24, s * 0.34 + 0.07));
        nextL = isLine
          ? Math.min(0.63, Math.max(0.58, l * 0.14 + 0.52))
          : Math.min(0.59, Math.max(0.54, l * 0.14 + 0.48));
      } else if (isWarmHoney) {
        nextS = Math.min(0.38, Math.max(0.29, s * 0.42 + 0.08));
        nextL = isLine
          ? Math.min(0.65, Math.max(0.60, l * 0.14 + 0.54))
          : Math.min(0.61, Math.max(0.56, l * 0.14 + 0.50));
      } else {
        nextS = Math.min(0.39, Math.max(0.30, s * 0.44 + 0.08));
        nextL = isLine
          ? Math.min(0.65, Math.max(0.60, l * 0.14 + 0.54))
          : Math.min(0.61, Math.max(0.56, l * 0.14 + 0.50));
      }
    }
    const [nr, ng, nb] = hslToRgb(h, nextS, nextL);
    const outHex = rgbToHexStr(nr, ng, nb);
    if (_d4TunedOutputSet.size > 1200) _d4TunedOutputSet.clear();
    _d4TunedOutputSet.add(modeTag + outHex.toLowerCase());
    return outHex;
  }
  window.__tuneHexForDesign4Pastel = tuneHexForDesign4Pastel;

  // デザイン2専用：メインUIはモノクロを保ちつつ、分類・種別の識別箇所のみ
  // ヴィンテージ活版・スタンプインク調（パイングリーン・テラコッタ・アンティークオーカー・封蝋レッド・プルシアンブルー・プラム）の落ち着いた発色へ調律 (v308)
  function tuneHexForDesign2Calm(hexStr, isDark) {
    const sRaw = String(hexStr || '').trim();
    if (!sRaw) return isDark ? '#9ca3af' : '#373b42';
    const low = sRaw.toLowerCase();
    if (low === '#e4e7f0' || low === '#26213b') return isDark ? '#26282e' : '#e5e7eb';
    const rgba = parseCssColorToRgba(sRaw);
    if (!rgba) return sRaw;
    let [h, s, l] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    if (s <= 0.08) return sRaw;

    let deg = h * 360;
    // 青みの強いピンク・マゼンタ寄りの赤（330°〜359°）は、スタンプ・活版印刷風の落ち着いたブリック／ダスティローズ側へ少し温める
    if (deg >= 328) {
      deg = 346 + (deg - 328) * 0.42;
      if (deg >= 360) deg -= 360;
      h = deg / 360;
    }

    const isPurple = deg >= 250 && deg < 328;
    const isOchreGold = deg >= 33 && deg <= 64;
    const isTerraCrimson = deg < 33 || deg >= 340;
    const isGreenTeal = deg > 64 && deg <= 196;

    let nextS;
    let nextL;
    if (!isDark) {
      // ライトモード専用：純白キャンバス上で重たく見えない、軽やかなソフトマット・エディトリアルトーン（明度60〜74%）へ調整 (v310)
      if (isPurple) {
        nextS = Math.min(0.32, Math.max(0.21, s * 0.44 + 0.03));
        nextL = Math.min(0.71, Math.max(0.62, l * 0.44 + 0.38));
      } else if (isOchreGold) {
        nextS = Math.min(0.44, Math.max(0.33, s * 0.58 + 0.04));
        nextL = Math.min(0.74, Math.max(0.65, l * 0.42 + 0.40));
      } else if (isTerraCrimson) {
        nextS = Math.min(0.42, Math.max(0.30, s * 0.54 + 0.04));
        nextL = Math.min(0.71, Math.max(0.63, l * 0.44 + 0.38));
      } else if (isGreenTeal) {
        nextS = Math.min(0.36, Math.max(0.25, s * 0.48 + 0.04));
        nextL = Math.min(0.68, Math.max(0.60, l * 0.44 + 0.36));
      } else {
        nextS = Math.min(0.36, Math.max(0.25, s * 0.48 + 0.04));
        nextL = Math.min(0.70, Math.max(0.61, l * 0.44 + 0.37));
      }
    } else {
      if (isPurple) {
        nextS = Math.min(0.35, Math.max(0.22, s * 0.46 + 0.04));
        nextL = Math.min(0.62, Math.max(0.49, l * 0.76 + 0.12));
      } else if (isOchreGold) {
        nextS = Math.min(0.52, Math.max(0.38, s * 0.70 + 0.05));
        nextL = Math.min(0.63, Math.max(0.52, l * 0.78 + 0.10));
      } else if (isTerraCrimson) {
        nextS = Math.min(0.47, Math.max(0.34, s * 0.64 + 0.05));
        nextL = Math.min(0.62, Math.max(0.50, l * 0.78 + 0.11));
      } else if (isGreenTeal) {
        nextS = Math.min(0.44, Math.max(0.29, s * 0.62 + 0.05));
        nextL = Math.min(0.57, Math.max(0.46, l * 0.74 + 0.10));
      } else {
        nextS = Math.min(0.43, Math.max(0.28, s * 0.58 + 0.05));
        nextL = Math.min(0.61, Math.max(0.48, l * 0.76 + 0.11));
      }
    }
    const [nr, ng, nb] = hslToRgb(h, nextS, nextL);
    return rgbToHexStr(nr, ng, nb);
  }
  window.__tuneHexForDesign2Calm = tuneHexForDesign2Calm;

  // デザイン2において「種別・区分の色分けが必要な棒グラフ」か「単一指標（モノクロでよい棒グラフ）」かを判定
  function isCategorizedBarChartForDesign2(chartRef) {
    if (!chartRef || !chartRef.data || !Array.isArray(chartRef.data.datasets)) return false;
    const barDss = chartRef.data.datasets.filter(d => d && d.type !== 'line');
    if (barDss.length >= 2) return true;
    if (barDss.length === 1) {
      const d0 = barDss[0];
      const arr = Array.isArray(d0.__v226LockedBg) ? d0.__v226LockedBg : (Array.isArray(d0.backgroundColor) ? d0.backgroundColor : null);
      if (arr && arr.length >= 2) {
        const uniq = new Set(arr.filter(x => typeof x === 'string').map(x => x.trim().toLowerCase()));
        if (uniq.size >= 2) return true;
      }
    }
    return false;
  }

  const D2_INLINE_COLOR_PROPS = [
    'color',
    'backgroundColor',
    'borderColor',
    'borderLeftColor',
    'borderTopColor',
    'borderRightColor',
    'borderBottomColor'
  ];
  let _syncingD2InlineDom = false;

  // デザイン2 カレンダー専用：ヴィンテージ活版・スタンプインク種別パレット (v308)
  // カレンダー外枠・セル地はモノクロ（白×ニュートラルグレー）を保ち、種別バッジと左3pxバーのみ落ち着いた活版インク色で明確に識別
  const D2_CAL_MATTE_PIGMENT_LIGHT = {
    '雑談': '#2B5E49',           // フォレストパイン
    'ゲーム': '#2B5275',         // プルシアンスレートブルー
    '歌枠': '#A67528',           // アンティークオーカー（マスタード金）
    'カラオケ': '#966823',       // オールドブラス
    '弾き語り': '#8C6726',
    'コラボ歌枠': '#966823',
    '記念歌枠': '#A67528',
    '企画': '#AD4733',           // テラコッタブリック
    '参加型企画': '#A14552',     // ダスティクリムゾン
    'コラボ': '#236268',         // ディープスプルースティール
    'カメラ': '#9C5236',         // バーントシェンナ
    '実写': '#9C5236',
    'Full': '#8A2F3F',           // 封蝋ベリークリムゾン
    'Short': '#53456B',          // ヴィンテージプラム
    'Youtube': '#26292E',        // チャコールスタンプインク（モノクロ墨）
    'YouTube': '#26292E',
    'YouTubeLive': '#992F32',    // カーマインレッド
    'YoutubeLive': '#992F32',
    'YouTube Live': '#992F32',
    'Release': '#703958',        // オーベルジーヌモーヴ
    'Record': '#7D4E3D',         // スタンプフレーム・ローストアンバー
    'Notice': '#4F545C',         // スレートグラファイト
    'お知らせ': '#4F545C',
    'Live': '#992E34',           // クラシック封蝋レッド
    'LIVE': '#992E34',
    'ライブ': '#992E34',
    'LIVE (solo)': '#992E34',
    'LIVE(solo)': '#992E34',
    'ワンマン': '#8F2930',
    'ワンマンライブ': '#8F2930',
    'ツアー': '#873654',
    '対バン': '#A14D32',
    'フェス': '#5B4273',
    'LIVE (Comp)': '#2B5275',
    'LIVE(Comp)': '#2B5275',
    'リリイベ': '#9C6D26',
    'リリースイベント': '#9C6D26',
    '特典会': '#2E5A75',         // ペトロールブルー
    'お話会': '#365578',
    'チェキ会': '#365578',
    'ファンミ': '#246363',
    'ファンミーティング': '#246363',
    'オンラインライブ': '#2A5E75',
    'Online Live': '#2A5E75',
    'オンライン': '#2A5E75',
    'LIVE (Guest)': '#2B5E49',
    'LIVE(Guest)': '#2B5E49',
    'ゲスト': '#2B5E49',
    'モノパレ': '#54456E',
    '凸待ち': '#5E4678',
    '飲酒': '#7A3E5C',
    'スペース': '#25636B',
    'Space': '#25636B',
    '告知': '#3A5078',
    '記念': '#A15828',
    '同時視聴': '#2F5778',
    '作業': '#2D6353',
    'メン限': '#78503A',
    'マシュマロ': '#99475E',
    '別枠': '#4F545C',
    'その他': '#4F545C'
  };

  const D2_CAL_MATTE_PIGMENT_DARK = {
    '雑談': '#427A62',
    'ゲーム': '#456F96',
    '歌枠': '#BA893A',
    'カラオケ': '#AB7B32',
    '弾き語り': '#A17835',
    'コラボ歌枠': '#AB7B32',
    '記念歌枠': '#BA893A',
    '企画': '#C25B46',
    '参加型企画': '#B55967',
    'コラボ': '#387D83',
    'カメラ': '#B3674B',
    '実写': '#B3674B',
    'Full': '#A34455',
    'Short': '#6B5C85',
    'Youtube': '#434852',
    'YouTube': '#434852',
    'YouTubeLive': '#B24548',
    'YoutubeLive': '#B24548',
    'YouTube Live': '#B24548',
    'Release': '#8A4F70',
    'Record': '#966452',
    'Notice': '#646A74',
    'お知らせ': '#646A74',
    'Live': '#B2444A',
    'LIVE': '#B2444A',
    'ライブ': '#B2444A',
    'LIVE (solo)': '#B2444A',
    'LIVE(solo)': '#B2444A',
    'ワンマン': '#A83E45',
    'ワンマンライブ': '#A83E45',
    'ツアー': '#A14D6C',
    '対バン': '#B86246',
    'フェス': '#74598F',
    'LIVE (Comp)': '#456F96',
    'LIVE(Comp)': '#456F96',
    'リリイベ': '#B38136',
    'リリースイベント': '#B38136',
    '特典会': '#467591',
    'お話会': '#4E6F94',
    'チェキ会': '#4E6F94',
    'ファンミ': '#3A7D7D',
    'ファンミーティング': '#3A7D7D',
    'オンラインライブ': '#427791',
    'Online Live': '#427791',
    'オンライン': '#427791',
    'LIVE (Guest)': '#427A62',
    'LIVE(Guest)': '#427A62',
    'ゲスト': '#427A62',
    'モノパレ': '#6E5E8A',
    '凸待ち': '#785F94',
    '飲酒': '#945474',
    'スペース': '#3C7E87',
    'Space': '#3C7E87',
    '告知': '#526994',
    '記念': '#B86D3B',
    '同時視聴': '#487294',
    '作業': '#447F6D',
    'メン限': '#91664E',
    'マシュマロ': '#B35D75',
    '別枠': '#646A74',
    'その他': '#646A74'
  };

  function resolveDesign2CalMattePigment(rawLabel, fallbackCssColor, dark) {
    const tbl = dark ? D2_CAL_MATTE_PIGMENT_DARK : D2_CAL_MATTE_PIGMENT_LIGHT;
    const clean = String(rawLabel || '').replace(/^[★☆♪♫♬🎤🎬🎥📺💿📀🎵🎶▶▷✦◆●■\s]+/, '').trim();
    if (clean && tbl[clean]) return tbl[clean];
    if (clean) {
      const low = clean.toLowerCase();
      const hitKey = Object.keys(tbl).find(k => k.toLowerCase() === low);
      if (hitKey) return tbl[hitKey];
      if (/^youtube\s*live/i.test(clean)) return tbl['YouTubeLive'];
      if (/^youtube/i.test(clean)) return tbl['Youtube'];
      if (/^full/i.test(clean)) return tbl['Full'];
      if (/^short/i.test(clean)) return tbl['Short'];
      if (/^rel/i.test(clean) || /リリース/.test(clean)) return tbl['Release'];
      if (/^rec/i.test(clean)) return tbl['Record'];
      if (/歌枠|sing/i.test(clean)) return tbl['歌枠'];
      if (/カラオケ/i.test(clean)) return tbl['カラオケ'];
      if (/雑談/i.test(clean)) return tbl['雑談'];
      if (/ゲーム|game/i.test(clean)) return tbl['ゲーム'];
      if (/企画/i.test(clean)) return tbl['企画'];
      if (/コラボ/i.test(clean)) return tbl['コラボ'];
      if (/特典|お話|チェキ/.test(clean)) return tbl['特典会'];
      if (/リリイベ/.test(clean)) return tbl['リリイベ'];
      if (/ワンマン/.test(clean)) return tbl['ワンマン'];
      if (/ツアー/.test(clean)) return tbl['ツアー'];
      if (/フェス/.test(clean)) return tbl['フェス'];
      if (/live|ライブ/i.test(clean)) return tbl['Live'];
    }
    const rgba = parseCssColorToRgba(String(fallbackCssColor || '').trim());
    if (rgba) {
      const [h, sat] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
      const targetS = sat <= 0.08 ? 0.05 : (dark ? 0.36 : 0.42);
      const targetL = dark ? 0.46 : 0.35;
      const [nr, ng, nb] = hslToRgb(h, targetS, targetL);
      return rgbToHexStr(nr, ng, nb);
    }
    return dark ? '#646A74' : '#4F545C';
  }

  function findCalendarChipBadgeSpan(chipEl) {
    if (!chipEl || !chipEl.querySelector) return null;
    const explicit = chipEl.querySelector('.cal-compact-badge, .d2-cal-unified-badge, .d3-cal-outline-badge, .d4-cal-pastel-badge');
    if (explicit) return explicit;
    const spans = chipEl.querySelectorAll('span');
    for (let i = 0; i < spans.length; i++) {
      const sp = spans[i];
      if (!sp || (sp.children && sp.children.length > 0)) continue;
      if (sp.closest('.cal-thumb-box, .cal-setlist-sub, .cal-collab-sub')) continue;
      if (sp.classList.contains('cal-title-ellipsis') || sp.classList.contains('cal-collab-sub') || sp.classList.contains('cal-setlist-sub') || sp.classList.contains('truncate')) continue;
      const tx = String(sp.textContent || '').trim();
      if (!tx || tx.length > 16) continue;
      if (/^\d{1,2}:\d{2}$/.test(tx)) continue;
      if (/^(?:\+|他|ほか)\s*\d+/.test(tx)) continue;
      const cls = String(sp.className || '');
      if (/\bpx-(?:1|1\.5|2)\b|\brounded/.test(cls) || Boolean(sp.style && (sp.style.backgroundColor || sp.style.color))) {
        return sp;
      }
    }
    return null;
  }

  function deriveDesign2ChipTintsFromBadgeHex(badgeHex, dark) {
    // 画面全体のメインカラーはモノクロ基調を崩さないよう、チップ背景は極薄のインク気配を帯びたオフグレーに抑え、
    // 左端3pxバーと種別バッジの落ち着いた発色でクリアに識別させる (v308)
    const rgba = parseCssColorToRgba(String(badgeHex || '').trim());
    if (!rgba) {
      return dark
        ? { bg: '#1B1D22', hover: '#24272F' }
        : { bg: '#F4F5F7', hover: '#E8EAEE' };
    }
    const [h, s] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    if (s < 0.14) {
      return dark
        ? { bg: '#1B1D22', hover: '#24272F' }
        : { bg: '#F3F4F6', hover: '#E7E9ED' };
    }
    if (dark) {
      const ns = Math.min(0.24, Math.max(0.14, s * 0.42));
      const [r1, g1, b1] = hslToRgb(h, ns, 0.182);
      const [r2, g2, b2] = hslToRgb(h, Math.min(0.28, ns + 0.04), 0.232);
      return { bg: rgbToHexStr(r1, g1, b1), hover: rgbToHexStr(r2, g2, b2) };
    }
    const nsLight = Math.min(0.26, Math.max(0.15, s * 0.44));
    const [r1, g1, b1] = hslToRgb(h, nsLight, 0.952);
    const [r2, g2, b2] = hslToRgb(h, Math.min(0.32, nsLight + 0.05), 0.914);
    return { bg: rgbToHexStr(r1, g1, b1), hover: rgbToHexStr(r2, g2, b2) };
  }

  function saveElemOrigInlineProps(el, props) {
    if (!el.__v282CalOrig) {
      const snap = {};
      props.forEach(p => { snap[p] = el.style[p] || ''; });
      el.__v282CalOrig = snap;
    }
  }

  function restoreElemOrigInlineProps(el) {
    if (!el || !el.__v282CalOrig) return;
    Object.keys(el.__v282CalOrig).forEach(p => {
      el.style[p] = el.__v282CalOrig[p];
    });
    el.style.removeProperty('--d2-chip-bg');
    el.style.removeProperty('--d2-chip-bg-hover');
    el.style.removeProperty('--d3-chip-bg');
    el.style.removeProperty('--d3-chip-bg-hover');
    el.style.removeProperty('--d3-chip-bar');
    el.style.removeProperty('--d3-excl-bg');
    el.style.removeProperty('--d3-excl-bg-hover');
    el.style.removeProperty('--d3-excl-bar');
    el.__v282CalOrig = null;
  }

  // デザイン4 カレンダー専用：ミルキーパステル・ステーショナリー（手帳付箋）種別パレット (v304)
  // 黒（Youtube）・濃茶（Record）・原色（雑談/ゲーム/企画/Short/Full）を廃止し、全種別を優しいパステル地＋深みのある同系色インクに統一
  const D4_CAL_PASTEL_HUE_FAMILIES_LIGHT = {
    mint:       { bar: '#84CBB0', chipBg: '#F3FBF7', chipHover: '#E5F6EE', badgeBg: '#D6F2E6', badgeFg: '#326B56' },
    babyBlue:   { bar: '#88B6E2', chipBg: '#F3F8FD', chipHover: '#E5F0FA', badgeBg: '#D6E9FA', badgeFg: '#36628C' },
    sakura:     { bar: '#E48DA4', chipBg: '#FDF4F7', chipHover: '#FAE7ED', badgeBg: '#FAD8E2', badgeFg: '#9C405B' },
    apricot:    { bar: '#E5B382', chipBg: '#FDF8F2', chipHover: '#FAEEE1', badgeBg: '#FAE5CE', badgeFg: '#8A5829' },
    aqua:       { bar: '#82C6D0', chipBg: '#F2FAFB', chipHover: '#E4F4F7', badgeBg: '#D3EFF3', badgeFg: '#2F6871' },
    peach:      { bar: '#E4A18D', chipBg: '#FDF6F4', chipHover: '#FAEAE5', badgeBg: '#F9DFD7', badgeFg: '#914B37' },
    orchid:     { bar: '#D68FBE', chipBg: '#FCF4F9', chipHover: '#F8E6F2', badgeBg: '#F4D7EA', badgeFg: '#853D6E' },
    lavender:   { bar: '#B49CE4', chipBg: '#F7F4FD', chipHover: '#EDE7FA', badgeBg: '#E6DCF9', badgeFg: '#5C4592' },
    roseLatte:  { bar: '#CFA3AE', chipBg: '#FAF5F6', chipHover: '#F3E9EC', badgeBg: '#EFE0E5', badgeFg: '#784A56' },
    periwinkle: { bar: '#93A5E3', chipBg: '#F4F6FD', chipHover: '#E7ECFA', badgeBg: '#DCE3FA', badgeFg: '#41538F' },
    biscuit:    { bar: '#CFB096', chipBg: '#FAF7F4', chipHover: '#F3ECE5', badgeBg: '#EFE2D6', badgeFg: '#76563C' },
    strawberry: { bar: '#E0809B', chipBg: '#FDF3F6', chipHover: '#FADFE7', badgeBg: '#F9D2DD', badgeFg: '#963651' },
    taupe:      { bar: '#C2B2BA', chipBg: '#F9F6F8', chipHover: '#F1EBEF', badgeBg: '#EAE1E6', badgeFg: '#6A5861' }
  };

  const D4_CAL_PASTEL_HUE_FAMILIES_DARK = {
    mint:       { bar: '#74BA9F', chipBg: '#1D2926', chipHover: '#243430', badgeBg: '#2A433B', badgeFg: '#B8EAD7' },
    babyBlue:   { bar: '#84B4E0', chipBg: '#1E2631', chipHover: '#25303E', badgeBg: '#2B3D52', badgeFg: '#C2E0FA' },
    sakura:     { bar: '#E58FA6', chipBg: '#2B1F27', chipHover: '#352630', badgeBg: '#4A2F3D', badgeFg: '#FAD2DF' },
    apricot:    { bar: '#DDA978', chipBg: '#2A231F', chipHover: '#342B26', badgeBg: '#48382A', badgeFg: '#F5DFC6' },
    aqua:       { bar: '#78BEC8', chipBg: '#1C282C', chipHover: '#233338', badgeBg: '#284147', badgeFg: '#B8E8EF' },
    peach:      { bar: '#DE9B87', chipBg: '#2B2221', chipHover: '#352A28', badgeBg: '#4A3530', badgeFg: '#F7D7CE' },
    orchid:     { bar: '#D48EBC', chipBg: '#2A1F2A', chipHover: '#342634', badgeBg: '#472F44', badgeFg: '#F5D2EA' },
    lavender:   { bar: '#B8A0E6', chipBg: '#242030', chipHover: '#2D283C', badgeBg: '#3B3252', badgeFg: '#DFD4FA' },
    roseLatte:  { bar: '#C99CA8', chipBg: '#272025', chipHover: '#31282E', badgeBg: '#42333B', badgeFg: '#EED6DC' },
    periwinkle: { bar: '#92A4E2', chipBg: '#202331', chipHover: '#282C3E', badgeBg: '#333A54', badgeFg: '#CFD8FA' },
    biscuit:    { bar: '#CAA98E', chipBg: '#272220', chipHover: '#312B28', badgeBg: '#423830', badgeFg: '#ECDCCB' },
    strawberry: { bar: '#E2849F', chipBg: '#2C1E26', chipHover: '#37252F', badgeBg: '#4D2E3C', badgeFg: '#FBD0DC' },
    taupe:      { bar: '#B5A3AC', chipBg: '#252026', chipHover: '#2E2830', badgeBg: '#3B333C', badgeFg: '#E2D6DC' }
  };

  const D4_CAL_SPECIES_FAMILY_KEY = {
    '雑談': 'mint',
    '作業': 'mint',
    'LIVE (Guest)': 'mint',
    'LIVE(Guest)': 'mint',
    'ゲスト': 'mint',
    'ゲーム': 'babyBlue',
    '同時視聴': 'babyBlue',
    '特典会': 'babyBlue',
    'お話会': 'babyBlue',
    'チェキ会': 'babyBlue',
    'LIVE (Comp)': 'babyBlue',
    'LIVE(Comp)': 'babyBlue',
    '企画': 'sakura',
    '参加型企画': 'sakura',
    'マシュマロ': 'sakura',
    '歌枠': 'apricot',
    'カラオケ': 'apricot',
    '弾き語り': 'apricot',
    'コラボ歌枠': 'apricot',
    '記念歌枠': 'apricot',
    'リリイベ': 'apricot',
    'リリースイベント': 'apricot',
    '記念': 'apricot',
    'コラボ': 'aqua',
    'ファンミ': 'aqua',
    'ファンミーティング': 'aqua',
    'スペース': 'aqua',
    'Space': 'aqua',
    'オンラインライブ': 'aqua',
    'Online Live': 'aqua',
    'オンライン': 'aqua',
    'カメラ': 'peach',
    '実写': 'peach',
    '対バン': 'peach',
    'Full': 'orchid',
    'ツアー': 'orchid',
    '飲酒': 'orchid',
    'Short': 'lavender',
    'フェス': 'lavender',
    'モノパレ': 'lavender',
    '凸待ち': 'lavender',
    'Youtube': 'roseLatte',
    'YouTube': 'roseLatte',
    'YouTubeLive': 'strawberry',
    'YoutubeLive': 'strawberry',
    'YouTube Live': 'strawberry',
    'Live': 'strawberry',
    'LIVE': 'strawberry',
    'ライブ': 'strawberry',
    'LIVE (solo)': 'strawberry',
    'LIVE(solo)': 'strawberry',
    'ワンマン': 'strawberry',
    'ワンマンライブ': 'strawberry',
    'Release': 'periwinkle',
    '告知': 'periwinkle',
    'Record': 'biscuit',
    'メン限': 'biscuit',
    'Notice': 'taupe',
    'お知らせ': 'taupe',
    '別枠': 'taupe',
    'その他': 'taupe'
  };

  function resolveDesign4CalPastelSpec(rawLabel, fallbackCssColor, dark) {
    const fams = dark ? D4_CAL_PASTEL_HUE_FAMILIES_DARK : D4_CAL_PASTEL_HUE_FAMILIES_LIGHT;
    const clean = String(rawLabel || '').replace(/^[★☆♪♫♬🎤🎬🎥📺💿📀🎵🎶▶▷✦◆●■♡\s]+/, '').trim();
    let famKey = clean ? D4_CAL_SPECIES_FAMILY_KEY[clean] : '';
    if (!famKey && clean) {
      const low = clean.toLowerCase();
      const exactK = Object.keys(D4_CAL_SPECIES_FAMILY_KEY).find(k => k.toLowerCase() === low);
      if (exactK) famKey = D4_CAL_SPECIES_FAMILY_KEY[exactK];
      else if (/^youtube\s*live/i.test(clean)) famKey = 'strawberry';
      else if (/^youtube/i.test(clean)) famKey = 'roseLatte';
      else if (/^full/i.test(clean)) famKey = 'orchid';
      else if (/^short/i.test(clean)) famKey = 'lavender';
      else if (/^rel/i.test(clean) || /リリース/.test(clean)) famKey = 'periwinkle';
      else if (/^rec/i.test(clean)) famKey = 'biscuit';
      else if (/歌枠|カラオケ|弾き語り|sing/i.test(clean)) famKey = 'apricot';
      else if (/雑談|作業/.test(clean)) famKey = 'mint';
      else if (/ゲーム|game/i.test(clean)) famKey = 'babyBlue';
      else if (/企画|マシュマロ/.test(clean)) famKey = 'sakura';
      else if (/コラボ|スペース|ファンミ|オンライン/.test(clean)) famKey = 'aqua';
      else if (/カメラ|実写|対バン/.test(clean)) famKey = 'peach';
      else if (/特典|お話|チェキ/.test(clean)) famKey = 'babyBlue';
      else if (/リリイベ/.test(clean)) famKey = 'apricot';
      else if (/live|ライブ|ワンマン/i.test(clean)) famKey = 'strawberry';
    }
    if (famKey && fams[famKey]) return fams[famKey];

    // ユーザー追加のカスタムタグ・種別も色相（Hue）を保ったまま自動でミルキーパステル付箋配色へ変換
    const rgba = parseCssColorToRgba(String(fallbackCssColor || '').trim());
    if (rgba) {
      const [h, s] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
      if (s <= 0.10) return fams.roseLatte;
      if (!dark) {
        const [br, bg, bb] = hslToRgb(h, 0.54, 0.72);
        const [cr, cg, cb] = hslToRgb(h, 0.46, 0.965);
        const [hr, hg, hb] = hslToRgb(h, 0.50, 0.925);
        const [pbr, pbg, pbb] = hslToRgb(h, 0.58, 0.895);
        const [pfr, pfg, pfb] = hslToRgb(h, 0.46, 0.36);
        return {
          bar: rgbToHexStr(br, bg, bb),
          chipBg: rgbToHexStr(cr, cg, cb),
          chipHover: rgbToHexStr(hr, hg, hb),
          badgeBg: rgbToHexStr(pbr, pbg, pbb),
          badgeFg: rgbToHexStr(pfr, pfg, pfb)
        };
      }
      const [br, bg, bb] = hslToRgb(h, 0.48, 0.68);
      const [cr, cg, cb] = hslToRgb(h, 0.24, 0.155);
      const [hr, hg, hb] = hslToRgb(h, 0.26, 0.195);
      const [pbr, pbg, pbb] = hslToRgb(h, 0.30, 0.255);
      const [pfr, pfg, pfb] = hslToRgb(h, 0.62, 0.85);
      return {
        bar: rgbToHexStr(br, bg, bb),
        chipBg: rgbToHexStr(cr, cg, cb),
        chipHover: rgbToHexStr(hr, hg, hb),
        badgeBg: rgbToHexStr(pbr, pbg, pbb),
        badgeFg: rgbToHexStr(pfr, pfg, pfb)
      };
    }
    return fams.sakura;
  }

  // デザイン3 カレンダー専用：現行カレンダーの種別色分類（Record=アンバー金・雑談=エメラルド・ゲーム=スカイシアン・歌枠=アプリコット橙・企画=ローズピンク・Short=バイオレット・Full=オーキッド紫・Release=ペリウィンクル・Youtube=シルバーグレー）を完全維持したグラスアウトラインタグ配色 (v329)
  const D3_CAL_SAME_HUE_HEX_MAP = {
    'Record': '#E29D3E',
    'メン限': '#D99445',
    '雑談': '#28B894',
    '作業': '#34BA9E',
    'LIVE (Guest)': '#28B894',
    'LIVE(Guest)': '#28B894',
    'ゲスト': '#28B894',
    'ゲーム': '#289CE4',
    '同時視聴': '#3A94E6',
    'コラボ': '#26B4C2',
    'スペース': '#26B4C2',
    'Space': '#26B4C2',
    'ファンミ': '#26B4C2',
    'ファンミーティング': '#26B4C2',
    'オンラインライブ': '#2EA8D4',
    'Online Live': '#2EA8D4',
    'オンライン': '#2EA8D4',
    '歌枠': '#EC883E',
    'カラオケ': '#E58038',
    '弾き語り': '#DE8F42',
    'コラボ歌枠': '#EC883E',
    '記念歌枠': '#EC883E',
    'リリイベ': '#E6923C',
    'リリースイベント': '#E6923C',
    '記念': '#E6923C',
    'カメラ': '#E67356',
    '実写': '#E67356',
    '対バン': '#E67356',
    '企画': '#E85C9C',
    '参加型企画': '#E464AE',
    'マシュマロ': '#E874B4',
    'Short': '#9366F2',
    '凸待ち': '#9366F2',
    'フェス': '#8C68EE',
    'モノパレ': '#8C68EE',
    'Full': '#BA62EE',
    'ツアー': '#BA62EE',
    '飲酒': '#B668E4',
    'Release': '#7577F0',
    '告知': '#7577F0',
    'Youtube': '#8E9AB8',
    'YouTube': '#8E9AB8',
    'YouTubeLive': '#EA5866',
    'YoutubeLive': '#EA5866',
    'YouTube Live': '#EA5866',
    'Live': '#EA5866',
    'LIVE': '#EA5866',
    'ライブ': '#EA5866',
    'LIVE (solo)': '#EA5866',
    'LIVE(solo)': '#EA5866',
    'ワンマン': '#E84E60',
    'ワンマンライブ': '#E84E60',
    '特典会': '#4E8AE8',
    'お話会': '#5484E6',
    'チェキ会': '#5484E6',
    'LIVE (Comp)': '#4E8AE8',
    'LIVE(Comp)': '#4E8AE8',
    'Notice': '#8892AE',
    'お知らせ': '#8892AE',
    '別枠': '#8892AE',
    '削除済': '#8892AE',
    'その他': '#8892AE'
  };

  function buildDesign3CalSpecFromBaseHex(baseHex, dark, forceNeutral) {
    const rgba = parseCssColorToRgba(String(baseHex || '').trim());
    if (!rgba) return buildDesign3CalSpecFromBaseHex('#9366F2', dark, false);
    const [h, s] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    if (forceNeutral || s <= 0.22) {
      if (dark) {
        return {
          bar: '#98A4C2',
          chipBg: 'rgba(142, 154, 184, 0.11)',
          chipHover: 'rgba(142, 154, 184, 0.19)',
          badgeBg: 'rgba(142, 154, 184, 0.22)',
          badgeBorder: 'rgba(198, 208, 234, 0.56)',
          badgeFg: '#ECF1FA',
          timeFg: '#9AA5C4',
          thumbBadgeBg: 'rgba(20, 24, 44, 0.82)',
          thumbBadgeBorder: 'rgba(204, 214, 238, 0.68)',
          thumbBadgeFg: '#FFFFFF'
        };
      }
      return {
        bar: '#606C8A',
        chipBg: 'rgba(100, 112, 142, 0.09)',
        chipHover: 'rgba(100, 112, 142, 0.16)',
        badgeBg: 'rgba(100, 112, 142, 0.14)',
        badgeBorder: 'rgba(100, 112, 142, 0.46)',
        badgeFg: '#283048',
        timeFg: '#505A78',
        thumbBadgeBg: 'rgba(20, 24, 44, 0.82)',
        thumbBadgeBorder: 'rgba(204, 214, 238, 0.68)',
        thumbBadgeFg: '#F2F6FC'
      };
    }

    const [rDk, gDk, bDk] = hslToRgb(h, Math.min(0.82, Math.max(0.62, s)), 0.55);
    const [bdrR, bdrG, bdrB] = hslToRgb(h, Math.min(0.86, Math.max(0.65, s)), 0.68);
    const [fgDkR, fgDkG, fgDkB] = hslToRgb(h, Math.min(0.88, Math.max(0.66, s)), 0.89);
    const [fgThR, fgThG, fgThB] = hslToRgb(h, Math.min(0.90, Math.max(0.68, s)), 0.92);
    const tr = Math.round(12 * 0.66 + rDk * 0.34);
    const tg = Math.round(14 * 0.66 + gDk * 0.34);
    const tb = Math.round(30 * 0.66 + bDk * 0.34);
    const thumbBadgeBg = `rgba(${tr}, ${tg}, ${tb}, 0.82)`;
    const thumbBadgeBorder = `rgba(${bdrR}, ${bdrG}, ${bdrB}, 0.74)`;
    const thumbBadgeFg = '#FFFFFF';

    if (dark) {
      const [tmR, tmG, tmB] = hslToRgb(h, Math.min(0.45, s * 0.60), 0.74);
      return {
        bar: rgbToHexStr(rDk, gDk, bDk),
        chipBg: `rgba(${rDk}, ${gDk}, ${bDk}, 0.11)`,
        chipHover: `rgba(${rDk}, ${gDk}, ${bDk}, 0.18)`,
        badgeBg: `rgba(${rDk}, ${gDk}, ${bDk}, 0.24)`,
        badgeBorder: `rgba(${bdrR}, ${bdrG}, ${bdrB}, 0.62)`,
        badgeFg: rgbToHexStr(fgDkR, fgDkG, fgDkB),
        timeFg: rgbToHexStr(tmR, tmG, tmB),
        thumbBadgeBg,
        thumbBadgeBorder,
        thumbBadgeFg
      };
    }

    const [rLt, gLt, bLt] = hslToRgb(h, Math.min(0.78, Math.max(0.58, s)), 0.47);
    const [fgLtR, fgLtG, fgLtB] = hslToRgb(h, Math.min(0.82, Math.max(0.62, s)), 0.26);
    const [tmLtR, tmLtG, tmLtB] = hslToRgb(h, Math.min(0.44, s * 0.56), 0.39);
    return {
      bar: rgbToHexStr(rLt, gLt, bLt),
      chipBg: `rgba(${rLt}, ${gLt}, ${bLt}, 0.095)`,
      chipHover: `rgba(${rLt}, ${gLt}, ${bLt}, 0.165)`,
      badgeBg: `rgba(${rLt}, ${gLt}, ${bLt}, 0.15)`,
      badgeBorder: `rgba(${rLt}, ${gLt}, ${bLt}, 0.48)`,
      badgeFg: rgbToHexStr(fgLtR, fgLtG, fgLtB),
      timeFg: rgbToHexStr(tmLtR, tmLtG, tmLtB),
      thumbBadgeBg,
      thumbBadgeBorder,
      thumbBadgeFg
    };
  }

  function resolveDesign3CalGlassSpec(rawLabel, fallbackCssColor, dark) {
    const clean = String(rawLabel || '').replace(/^[★☆♪♫♬🎤🎬🎥📺💿📀🎵🎶▶▷✦◆●■♡\s]+/, '').trim();
    let baseHex = clean ? D3_CAL_SAME_HUE_HEX_MAP[clean] : '';
    let isNeutral = /^youtube$/i.test(clean) || /^(?:notice|お知らせ|別枠|削除済|その他)$/i.test(clean);
    if (!baseHex && clean) {
      const low = clean.toLowerCase();
      const exactK = Object.keys(D3_CAL_SAME_HUE_HEX_MAP).find(k => k.toLowerCase() === low);
      if (exactK) baseHex = D3_CAL_SAME_HUE_HEX_MAP[exactK];
      else if (/^youtube\s*live/i.test(clean)) baseHex = '#EA5866';
      else if (/^youtube/i.test(clean)) { baseHex = '#8E9AB8'; isNeutral = true; }
      else if (/^full/i.test(clean)) baseHex = '#BA62EE';
      else if (/^short/i.test(clean)) baseHex = '#9366F2';
      else if (/^rel/i.test(clean) || /リリース/.test(clean)) baseHex = '#7577F0';
      else if (/^rec/i.test(clean)) baseHex = '#E29D3E';
      else if (/歌枠|カラオケ|弾き語り|sing/i.test(clean)) baseHex = '#EC883E';
      else if (/雑談|作業/.test(clean)) baseHex = '#28B894';
      else if (/ゲーム|game/i.test(clean)) baseHex = '#289CE4';
      else if (/企画|マシュマロ/.test(clean)) baseHex = '#E85C9C';
      else if (/コラボ|スペース|ファンミ|オンライン/.test(clean)) baseHex = '#26B4C2';
      else if (/カメラ|実写|対バン/.test(clean)) baseHex = '#E67356';
      else if (/特典|お話|チェキ/.test(clean)) baseHex = '#4E8AE8';
      else if (/リリイベ/.test(clean)) baseHex = '#E6923C';
      else if (/live|ライブ|ワンマン/i.test(clean)) baseHex = '#EA5866';
    }
    if (baseHex) return buildDesign3CalSpecFromBaseHex(baseHex, dark, isNeutral);
    return buildDesign3CalSpecFromBaseHex(fallbackCssColor || '#9366F2', dark, false);
  }

  const _calChipColorSpecCache = new Map();

  function getCachedCalSpecForDesign(dMode, labelStr, fallbackCol, dark) {
    const key = `${dMode}|${dark ? 1 : 0}|${labelStr}|${fallbackCol}`;
    let hit = _calChipColorSpecCache.get(key);
    if (hit) return hit;
    if (_calChipColorSpecCache.size > 600) _calChipColorSpecCache.clear();
    if (dMode === '2') {
      const pigHex = resolveDesign2CalMattePigment(labelStr, fallbackCol, dark);
      const tints = deriveDesign2ChipTintsFromBadgeHex(pigHex, dark);
      hit = { pigHex, tints };
    } else if (dMode === '3') {
      hit = resolveDesign3CalGlassSpec(labelStr, fallbackCol, dark);
    } else if (dMode === '4') {
      hit = resolveDesign4CalPastelSpec(labelStr, fallbackCol, dark);
    }
    if (hit) _calChipColorSpecCache.set(key, hit);
    return hit;
  }

  function clearDesign3ThumbLayoutClasses(chip) {
    if (!chip || !chip.__v333D3ClsTouched) return;
    chip.__v333D3ClsTouched = false;
    chip.classList.remove('d3-thumb-flat-children');
    const refs = chip.__v333CalRefs;
    if (refs) {
      if (refs.topRowEl) refs.topRowEl.classList.remove('d3-thumb-top-row');
      if (refs.innerColEl) refs.innerColEl.classList.remove('d3-thumb-inner-col');
      for (let i = 0; i < refs.timeNodes.length; i++) {
        refs.timeNodes[i].classList.remove('d3-thumb-time-chip', 'd3-cal-time-meta');
      }
      return;
    }
    chip.querySelectorAll('.d3-thumb-top-row, .d3-thumb-inner-col, .d3-thumb-time-chip, .d3-cal-time-meta').forEach(el => {
      el.classList.remove('d3-thumb-top-row', 'd3-thumb-inner-col', 'd3-thumb-time-chip', 'd3-cal-time-meta');
    });
  }

  function getOrBuildCalendarChipRefs(chip) {
    if (chip.__v333CalRefs) return chip.__v333CalRefs;
    const badgeEl = findCalendarChipBadgeSpan(chip);
    const thumbBox = chip.classList.contains('cal-item-chip-thumb') ? chip.querySelector('.cal-thumb-box') : null;
    const isThumbCard = Boolean(thumbBox);
    let topRowEl = null;
    let innerColEl = null;
    if (isThumbCard && badgeEl) {
      const bParent = badgeEl.parentElement;
      if (bParent && bParent !== chip && !bParent.classList.contains('cal-title-ellipsis')) {
        topRowEl = bParent;
        if (bParent.parentElement && bParent.parentElement !== chip && bParent.parentElement.closest('.cal-item-chip-thumb') === chip) {
          innerColEl = bParent.parentElement;
        }
      }
    }

    const timeNodes = [];
    const textNodes = [];
    const subNodes = [];
    const candidates = chip.querySelectorAll('span, div, p, strong');
    for (let i = 0; i < candidates.length; i++) {
      const node = candidates[i];
      if (!node || node === badgeEl) continue;
      if (thumbBox && thumbBox.contains(node)) continue;
      const isCollab = node.classList.contains('cal-collab-sub');
      const isSetlist = node.classList.contains('cal-setlist-sub');
      if (isCollab || isSetlist) {
        subNodes.push(node);
        continue;
      }
      const isLeaf = !node.children || node.children.length === 0;
      const tx = isLeaf ? String(node.textContent || '').trim() : '';
      if (isLeaf && /^\d{1,2}:\d{2}$/.test(tx)) {
        timeNodes.push(node);
      } else if (
        isThumbCard ||
        node.classList.contains('cal-title-ellipsis') ||
        node.classList.contains('truncate') ||
        (node.style && node.style.color) ||
        (isLeaf && /^コラボ[:：]/.test(tx))
      ) {
        if (isLeaf && /^コラボ[:：]/.test(tx)) subNodes.push(node);
        else textNodes.push(node);
      }
    }

    const refs = {
      badgeEl,
      badgeLabel: badgeEl ? String(badgeEl.textContent || '').trim() : '',
      isThumbCard,
      topRowEl,
      innerColEl,
      timeNodes,
      textNodes,
      subNodes,
      inkSavedNodes: []
    };
    chip.__v333CalRefs = refs;
    return refs;
  }

  function markAndSaveCalChildInk(refs, node) {
    if (!node.__v282CalOrig) {
      saveElemOrigInlineProps(node, ['color']);
      refs.inkSavedNodes.push(node);
    }
  }

  function syncDesign4CalendarFilterPills(dMode, dark, forceEvenIfHidden) {
    if (typeof document === 'undefined') return;
    const drawer = document.getElementById('autoCalToolsDrawer');
    if (!forceEvenIfHidden && drawer && drawer.classList.contains('hidden')) {
      drawer.__v333NeedsFilterPillSync = true;
      return;
    }
    if (drawer) drawer.__v333NeedsFilterPillSync = false;

    const isD2 = dMode === '2';
    const isD3 = dMode === '3';
    const isD4 = dMode === '4';
    const filterIds = [
      'autoCalBaseFilters',
      'autoCalStreamTagFilters',
      'autoCalEventTypeFilters',
      'autoCalVideoTypeFilters',
      'autoCalReleaseTypeFilters',
      'autoCalYoutubeChannelFilters',
      'autoCalThumbBaseFilters',
      'autoCalThumbStreamTagFilters',
      'autoCalThumbEventTypeFilters',
      'autoCalThumbVideoTypeFilters',
      'autoCalThumbReleaseTypeFilters',
      'autoCalThumbYoutubeChannelFilters'
    ];
    filterIds.forEach(fid => {
      const wrap = document.getElementById(fid);
      if (!wrap) return;
      wrap.querySelectorAll('button').forEach(btn => {
        if (!isD4 && !isD3 && !isD2) {
          if (btn.__v304D4CalFilterOrig) {
            Object.keys(btn.__v304D4CalFilterOrig).forEach(p => {
              btn.style[p] = btn.__v304D4CalFilterOrig[p];
            });
            btn.__v304D4CalFilterOrig = null;
          }
          btn.querySelectorAll('[data-d4-cal-fdot="1"]').forEach(dot => {
            if (dot.__v304D4DotOrig !== undefined) {
              dot.style.backgroundColor = dot.__v304D4DotOrig;
              delete dot.__v304D4DotOrig;
            }
            dot.removeAttribute('data-d4-cal-fdot');
          });
          return;
        }

        if (!btn.__v304D4CalFilterOrig) {
          btn.__v304D4CalFilterOrig = {
            backgroundColor: btn.style.backgroundColor || '',
            borderColor: btn.style.borderColor || '',
            color: btn.style.color || ''
          };
        }
        const origBg = btn.__v304D4CalFilterOrig.backgroundColor;
        const origBorder = btn.__v304D4CalFilterOrig.borderColor;
        const origCol = btn.__v304D4CalFilterOrig.color;
        const labelClean = String(btn.textContent || '')
          .replace(/\(\d+\)|\d+件/g, '')
          .trim();
        const isOff = /opacity-(?:30|35|40|45|50)|line-through/.test(String(btn.className || '')) || btn.style.opacity === '0.4';

        if (isD2) {
          const d2Entry = getCachedCalSpecForDesign('2', labelClean, origBg || origBorder || origCol, dark);
          const pigHex = d2Entry.pigHex;
          if (!isOff && origBg && origBg !== 'transparent') {
            btn.style.backgroundColor = dark ? '#24272F' : '#ECEEF2';
            btn.style.borderColor = 'transparent';
            btn.style.color = dark ? '#F4F5F7' : '#17181B';
          } else if (!isOff && origBorder) {
            btn.style.borderColor = dark ? '#383C47' : '#D1D5DB';
          }
          btn.querySelectorAll('span').forEach(dot => {
            if (dot.children.length === 0 && !String(dot.textContent || '').trim() && dot.style && dot.style.backgroundColor) {
              if (dot.__v304D4DotOrig === undefined) dot.__v304D4DotOrig = dot.style.backgroundColor;
              dot.setAttribute('data-d4-cal-fdot', '1');
              dot.style.backgroundColor = pigHex;
            }
          });
          return;
        }

        if (isD3) {
          const d3f = getCachedCalSpecForDesign('3', labelClean, origBg || origBorder || origCol, dark);
          if (!isOff && origBg && origBg !== 'transparent') {
            btn.style.backgroundColor = d3f.badgeBg;
            btn.style.borderColor = d3f.badgeBorder;
            btn.style.color = d3f.badgeFg;
          } else if (!isOff && origBorder) {
            btn.style.borderColor = d3f.badgeBorder;
          }
          btn.querySelectorAll('span').forEach(dot => {
            if (dot.children.length === 0 && !String(dot.textContent || '').trim() && dot.style && dot.style.backgroundColor) {
              if (dot.__v304D4DotOrig === undefined) dot.__v304D4DotOrig = dot.style.backgroundColor;
              dot.setAttribute('data-d4-cal-fdot', '1');
              dot.style.backgroundColor = d3f.bar;
            }
          });
          return;
        }

        const spec = getCachedCalSpecForDesign('4', labelClean, origBg || origBorder || origCol, dark);
        if (!isOff && origBg && origBg !== 'transparent') {
          btn.style.backgroundColor = spec.badgeBg;
          btn.style.borderColor = spec.bar;
          btn.style.color = spec.badgeFg;
        } else if (!isOff && origBorder) {
          btn.style.borderColor = spec.bar;
        }
        btn.querySelectorAll('span').forEach(dot => {
          if (dot.children.length === 0 && !String(dot.textContent || '').trim() && dot.style && dot.style.backgroundColor) {
            if (dot.__v304D4DotOrig === undefined) dot.__v304D4DotOrig = dot.style.backgroundColor;
            dot.setAttribute('data-d4-cal-fdot', '1');
            dot.style.backgroundColor = spec.bar;
          }
        });
      });
    });
  }

  function syncDesign2CalendarPlanAChips(dMode, dark) {
    if (typeof document === 'undefined') return;
    const isD2 = dMode === '2';
    const isD3 = dMode === '3';
    const isD4 = dMode === '4';
    const targetSig = `${dMode}_${dark ? 1 : 0}`;
    syncDesign4CalendarFilterPills(dMode, dark, false);

    const roots = [];
    const calTab = document.getElementById('tab-calendar');
    const calBody = document.getElementById('autoCalBodyContainer');
    if (calBody && (!calTab || !calTab.classList.contains('hidden'))) {
      roots.push(calBody);
    }
    const detMod = document.getElementById('detailModal');
    const detBody = document.getElementById('detailModalBody');
    if (detBody && detMod && !detMod.classList.contains('hidden')) {
      roots.push(detBody);
    }
    if (!roots.length) return;

    roots.forEach(calRoot => {
      const chips = calRoot.querySelectorAll('.cal-item-chip, .cal-item-chip-thumb, .cal-item-chip-compact');
      for (let cIdx = 0; cIdx < chips.length; cIdx++) {
        const chip = chips[cIdx];
        if (!chip || chip.__v333CalAppliedSig === targetSig) continue;

        const isExcluded = chip.classList.contains('cal-item-excluded');

        // デザイン1、またはデザイン2・4での回数除外チップ：未加工なら0処理でスキップ、加工済みならO(1)復元 (v333)
        if ((!isD2 && !isD3 && !isD4) || (isExcluded && !isD3)) {
          if (chip.__v282CalOrig || chip.__v333D3ClsTouched) {
            clearDesign3ThumbLayoutClasses(chip);
            restoreElemOrigInlineProps(chip);
            chip.style.removeProperty('--d4-chip-bg');
            chip.style.removeProperty('--d4-chip-bg-hover');
            const refs = chip.__v333CalRefs;
            const badgeEl = refs ? refs.badgeEl : findCalendarChipBadgeSpan(chip);
            if (badgeEl) {
              restoreElemOrigInlineProps(badgeEl);
              badgeEl.classList.remove('d2-cal-unified-badge', 'd3-cal-outline-badge', 'd4-cal-pastel-badge');
            }
            if (refs && refs.inkSavedNodes.length) {
              for (let k = 0; k < refs.inkSavedNodes.length; k++) {
                restoreElemOrigInlineProps(refs.inkSavedNodes[k]);
              }
              refs.inkSavedNodes.length = 0;
            } else {
              chip.querySelectorAll('[data-d2-cal-ink="1"]').forEach(tn => {
                restoreElemOrigInlineProps(tn);
                tn.removeAttribute('data-d2-cal-ink');
              });
            }
          }
          chip.__v333CalAppliedSig = targetSig;
          continue;
        }

        const refs = getOrBuildCalendarChipRefs(chip);
        const badgeEl = refs.badgeEl;

        if (!isD3) {
          clearDesign3ThumbLayoutClasses(chip);
        }

        saveElemOrigInlineProps(chip, ['backgroundColor', 'borderLeftColor', 'borderColor', 'color']);
        if (badgeEl) {
          saveElemOrigInlineProps(badgeEl, ['backgroundColor', 'color', 'borderColor']);
        }

        const origLeftCol = (chip.__v282CalOrig && chip.__v282CalOrig.borderLeftColor) || chip.style.borderLeftColor || '';
        const origBadgeBg = (badgeEl && badgeEl.__v282CalOrig && badgeEl.__v282CalOrig.backgroundColor) || (badgeEl && badgeEl.style.backgroundColor) || '';
        const origBadgeCol = (badgeEl && badgeEl.__v282CalOrig && badgeEl.__v282CalOrig.color) || (badgeEl && badgeEl.style.color) || '';
        const badgeLabel = refs.badgeLabel;

        if (isD3) {
          chip.style.removeProperty('--d2-chip-bg');
          chip.style.removeProperty('--d2-chip-bg-hover');
          chip.style.removeProperty('--d4-chip-bg');
          chip.style.removeProperty('--d4-chip-bg-hover');

          const d3Spec = getCachedCalSpecForDesign('3', badgeLabel, origLeftCol || origBadgeBg || origBadgeCol, dark);
          const isThumbCard = refs.isThumbCard;

          if (isExcluded && !isThumbCard) {
            clearDesign3ThumbLayoutClasses(chip);
            chip.style.removeProperty('--d3-chip-bg');
            chip.style.removeProperty('--d3-chip-bg-hover');
            chip.style.removeProperty('--d3-chip-bar');
            const barRgba = parseCssColorToRgba(d3Spec.bar) || [136, 146, 174, 1];
            const exclBar = `rgba(${barRgba[0]}, ${barRgba[1]}, ${barRgba[2]}, ${dark ? 0.42 : 0.45})`;
            const exclBg = dark
              ? `rgba(${barRgba[0]}, ${barRgba[1]}, ${barRgba[2]}, 0.055)`
              : 'rgba(255, 255, 255, 0.22)';
            const exclHover = dark
              ? `rgba(${barRgba[0]}, ${barRgba[1]}, ${barRgba[2]}, 0.11)`
              : 'rgba(255, 255, 255, 0.36)';
            chip.style.setProperty('--d3-excl-bar', exclBar);
            chip.style.setProperty('--d3-excl-bg', exclBg);
            chip.style.setProperty('--d3-excl-bg-hover', exclHover);
            chip.style.backgroundColor = exclBg;
            chip.style.borderLeftColor = exclBar;
            chip.style.color = dark ? '#8C96C7' : '#505A88';

            if (badgeEl) {
              badgeEl.classList.remove('d2-cal-unified-badge', 'd4-cal-pastel-badge');
              badgeEl.classList.add('d3-cal-outline-badge');
              badgeEl.style.backgroundColor = `rgba(${barRgba[0]}, ${barRgba[1]}, ${barRgba[2]}, ${dark ? 0.13 : 0.095})`;
              badgeEl.style.borderColor = `rgba(${barRgba[0]}, ${barRgba[1]}, ${barRgba[2]}, ${dark ? 0.38 : 0.34})`;
              badgeEl.style.color = d3Spec.badgeFg;
            }

            const exclInk = dark ? '#8C96C7' : '#505A88';
            for (let i = 0; i < refs.timeNodes.length; i++) {
              const n = refs.timeNodes[i];
              markAndSaveCalChildInk(refs, n);
              n.classList.add('d3-cal-time-meta');
              chip.__v333D3ClsTouched = true;
              n.style.color = exclInk;
            }
            for (let i = 0; i < refs.textNodes.length; i++) {
              const n = refs.textNodes[i];
              markAndSaveCalChildInk(refs, n);
              n.style.color = exclInk;
            }
            chip.__v333CalAppliedSig = targetSig;
            continue;
          }

          if (isThumbCard) {
            chip.style.removeProperty('--d3-chip-bg');
            chip.style.removeProperty('--d3-chip-bg-hover');
            chip.style.removeProperty('--d3-chip-bar');
            chip.style.backgroundColor = '#0d1024';
            chip.style.borderLeftColor = 'transparent';
            chip.style.borderColor = 'transparent';
            chip.style.color = '#FFFFFF';

            if (badgeEl) {
              badgeEl.classList.remove('d2-cal-unified-badge', 'd4-cal-pastel-badge');
              badgeEl.classList.add('d3-cal-outline-badge');
              badgeEl.style.backgroundColor = d3Spec.thumbBadgeBg;
              badgeEl.style.borderColor = d3Spec.thumbBadgeBorder;
              badgeEl.style.color = d3Spec.thumbBadgeFg;

              if (refs.topRowEl) {
                chip.classList.remove('d3-thumb-flat-children');
                refs.topRowEl.classList.add('d3-thumb-top-row');
                if (refs.innerColEl) refs.innerColEl.classList.add('d3-thumb-inner-col');
                chip.__v333D3ClsTouched = true;
              } else if (badgeEl.parentElement === chip) {
                chip.classList.add('d3-thumb-flat-children');
                chip.__v333D3ClsTouched = true;
              }
            }

            for (let i = 0; i < refs.timeNodes.length; i++) {
              const n = refs.timeNodes[i];
              markAndSaveCalChildInk(refs, n);
              n.classList.add('d3-thumb-time-chip');
              chip.__v333D3ClsTouched = true;
              n.style.color = '#FFFFFF';
            }
            for (let i = 0; i < refs.textNodes.length; i++) {
              const n = refs.textNodes[i];
              markAndSaveCalChildInk(refs, n);
              n.style.color = '#FFFFFF';
            }
            for (let i = 0; i < refs.subNodes.length; i++) {
              const n = refs.subNodes[i];
              markAndSaveCalChildInk(refs, n);
              n.style.color = '#FFFFFF';
            }
          } else {
            clearDesign3ThumbLayoutClasses(chip);
            chip.style.setProperty('--d3-chip-bg', d3Spec.chipBg);
            chip.style.setProperty('--d3-chip-bg-hover', d3Spec.chipHover);
            chip.style.setProperty('--d3-chip-bar', d3Spec.bar);
            chip.style.backgroundColor = d3Spec.chipBg;
            chip.style.borderLeftColor = d3Spec.bar;
            const mainInk3 = dark ? '#F2F6FC' : '#0B0D2E';
            chip.style.color = mainInk3;

            if (badgeEl) {
              badgeEl.classList.remove('d2-cal-unified-badge', 'd4-cal-pastel-badge');
              badgeEl.classList.add('d3-cal-outline-badge');
              badgeEl.style.backgroundColor = d3Spec.badgeBg;
              badgeEl.style.borderColor = d3Spec.badgeBorder;
              badgeEl.style.color = d3Spec.badgeFg;
            }

            for (let i = 0; i < refs.timeNodes.length; i++) {
              const n = refs.timeNodes[i];
              markAndSaveCalChildInk(refs, n);
              n.classList.add('d3-cal-time-meta');
              chip.__v333D3ClsTouched = true;
              n.style.color = d3Spec.timeFg;
            }
            for (let i = 0; i < refs.textNodes.length; i++) {
              const n = refs.textNodes[i];
              markAndSaveCalChildInk(refs, n);
              n.style.color = mainInk3;
            }
          }
          chip.__v333CalAppliedSig = targetSig;
          continue;
        }

        if (isD4) {
          chip.style.removeProperty('--d2-chip-bg');
          chip.style.removeProperty('--d2-chip-bg-hover');
          const d4Spec = getCachedCalSpecForDesign('4', badgeLabel, origBadgeBg || origLeftCol, dark);
          chip.style.setProperty('--d4-chip-bg', d4Spec.chipBg);
          chip.style.setProperty('--d4-chip-bg-hover', d4Spec.chipHover);
          chip.style.backgroundColor = d4Spec.chipBg;
          chip.style.borderLeftColor = d4Spec.bar;
          const mainInk4 = dark ? '#F6ECF0' : '#4D3B41';
          const timeInk4 = dark ? '#A6929C' : '#8A737C';
          chip.style.color = mainInk4;

          if (badgeEl) {
            badgeEl.classList.remove('d2-cal-unified-badge', 'd3-cal-outline-badge');
            badgeEl.classList.add('d4-cal-pastel-badge');
            badgeEl.style.backgroundColor = d4Spec.badgeBg;
            badgeEl.style.color = d4Spec.badgeFg;
            badgeEl.style.borderColor = 'transparent';
          }

          for (let i = 0; i < refs.timeNodes.length; i++) {
            const n = refs.timeNodes[i];
            markAndSaveCalChildInk(refs, n);
            n.style.color = timeInk4;
          }
          for (let i = 0; i < refs.textNodes.length; i++) {
            const n = refs.textNodes[i];
            markAndSaveCalChildInk(refs, n);
            n.style.color = mainInk4;
          }
          chip.__v333CalAppliedSig = targetSig;
          continue;
        }

        // デザイン2：左端マット顔料バー ＋ 落ち着いたインク気配の背景色 ＋ 濃色タイトル文字
        chip.style.removeProperty('--d4-chip-bg');
        chip.style.removeProperty('--d4-chip-bg-hover');
        const d2Entry = getCachedCalSpecForDesign('2', badgeLabel, origLeftCol, dark);
        const pigmentHex = d2Entry.pigHex;
        const chipTints = d2Entry.tints;
        const mainInk2 = dark ? '#F3F4F6' : '#17181B';
        const subInk2  = dark ? '#9CA3AF' : '#52565E';

        chip.style.setProperty('--d2-chip-bg', chipTints.bg);
        chip.style.setProperty('--d2-chip-bg-hover', chipTints.hover);
        chip.style.backgroundColor = chipTints.bg;
        chip.style.borderLeftColor = pigmentHex;
        chip.style.color = mainInk2;

        if (badgeEl) {
          badgeEl.classList.remove('d3-cal-outline-badge', 'd4-cal-pastel-badge');
          badgeEl.classList.add('d2-cal-unified-badge');
          badgeEl.style.backgroundColor = pigmentHex;
          badgeEl.style.color = '#FFFFFF';
          badgeEl.style.borderColor = 'transparent';
        }

        for (let i = 0; i < refs.timeNodes.length; i++) {
          const n = refs.timeNodes[i];
          markAndSaveCalChildInk(refs, n);
          n.style.color = subInk2;
        }
        for (let i = 0; i < refs.subNodes.length; i++) {
          const n = refs.subNodes[i];
          markAndSaveCalChildInk(refs, n);
          n.style.color = subInk2;
        }
        for (let i = 0; i < refs.textNodes.length; i++) {
          const n = refs.textNodes[i];
          markAndSaveCalChildInk(refs, n);
          n.style.color = mainInk2;
        }
        chip.__v333CalAppliedSig = targetSig;
      }
    });
  }

  function monochromeInlineCssColorValueForDesign2Summary(cssVal, propName, dark) {
    const s = String(cssVal || '').trim();
    if (!s || s === 'transparent' || s === 'inherit' || s === 'currentColor' || s === 'none') return s;
    const rgba = parseCssColorToRgba(s);
    if (!rgba) return s;
    const [, sat, lum] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    if (sat <= 0.06) return s;
    if (propName === 'color') {
      return dark ? '#D1D5DB' : '#3F434A';
    }
    if (propName === 'borderColor' || propName === 'borderLeftColor' || propName === 'borderTopColor' || propName === 'borderBottomColor') {
      return dark ? '#2D3039' : '#D5D8DF';
    }
    // 背景色（ドット・比率バー）：元が淡いトラック色なら淡グレー、主色なら濃黒（Dark時は明グレー/オフホワイト）
    if (!dark && lum >= 0.76) return '#E5E7EB';
    if (dark && lum <= 0.30) return '#2B2E37';
    if (rgba[3] < 0.35) return dark ? 'rgba(255, 255, 255, 0.06)' : '#F3F4F6';
    return dark ? '#F4F5F7' : '#17181B';
  }

  function isDesign2NonCategoricalSummaryElement(el) {
    if (!el || !el.closest) return false;
    const sumRoot = el.closest('#streamSummaryCards, #musicPaceSummaryWrap, #setlistSummaryCardWrap, #cmpStatsBar, #archiveRecordDuelWrap');
    if (!sumRoot) return false;
    // 配信サマリーの「種別平均」リスト行（雑談・歌枠・ゲーム等の種別ドット）だけは種別識別色を維持
    if (sumRoot.id === 'streamSummaryCards') {
      const rowEl = el.parentElement;
      const rowTxt = String((rowEl && rowEl.textContent) || '').trim();
      if (/^(?:[●■◆✦]?\s*)?(?:雑談|歌枠|カラオケ|弾き語り|ゲーム|コラボ|企画|参加型企画|カメラ|実写|別枠|告知|凸待ち|飲酒|スペース|マシュマロ|記念|同時視聴|作業|YoutubeLive|YouTube\s*Live)(?:\s|$)/i.test(rowTxt)) {
        return false;
      }
    }
    return true;
  }

  function calmInlineCssColorValueForDesign2(cssVal, dark) {
    const s = String(cssVal || '').trim();
    if (!s || s === 'transparent' || s === 'inherit' || s === 'currentColor' || s === 'none') return s;
    const rgba = parseCssColorToRgba(s);
    if (!rgba) return s;
    const [h, sat, lum] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    if (sat <= 0.16) return s;

    // 淡色サーフェス背景は極薄の落ち着いたインク気配にとどめ、広い面積がカラフルにならないようにする
    if (!dark && rgba[3] >= 0.99 && lum >= 0.85) {
      const [nr, ng, nb] = hslToRgb(h, Math.min(0.20, sat * 0.30), Math.max(0.94, Math.min(0.97, lum)));
      return rgbToHexStr(nr, ng, nb);
    }
    if (!dark && rgba[3] >= 0.99 && lum <= 0.25) {
      const [nr, ng, nb] = hslToRgb(h, Math.min(0.42, sat * 0.56), Math.max(0.20, Math.min(0.32, lum * 1.05)));
      return rgbToHexStr(nr, ng, nb);
    }
    if (dark && rgba[3] >= 0.99 && lum <= 0.24) {
      const [nr, ng, nb] = hslToRgb(h, Math.min(0.22, sat * 0.34), Math.min(0.21, lum));
      return rgbToHexStr(nr, ng, nb);
    }
    if (dark && rgba[3] >= 0.99 && lum >= 0.82) {
      const [nr, ng, nb] = hslToRgb(h, Math.min(0.36, sat * 0.48), Math.max(0.78, lum));
      return rgbToHexStr(nr, ng, nb);
    }

    const tunedHex = tuneHexForDesign2Calm(rgbToHexStr(rgba[0], rgba[1], rgba[2]), dark);
    if (rgba[3] < 0.995) {
      return hexToRgbaCss(tunedHex, rgba[3]);
    }
    return tunedHex;
  }

  // デザイン4専用：JSでインライン付与された原色紫(#8927c5/#7c3aed)・濃色バー・強彩度テキストをすべてミルキーパステルへ自動調律 (v327)
  function calmInlineCssColorValueForDesign4(cssVal, propName, dark) {
    const s = String(cssVal || '').trim();
    if (!s || s === 'transparent' || s === 'inherit' || s === 'currentColor' || s === 'none') return s;
    const rgba = parseCssColorToRgba(s);
    if (!rgba) return s;
    let [h, sat, lum] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    // 無彩色およびデザイン4固有のココア文字色（sat <= 0.18）や極淡色サーフェス背景はそのまま保持
    if (sat <= 0.18) return s;
    if (!dark && rgba[3] >= 0.99 && lum >= 0.87 && sat <= 0.58) return s;
    if (dark && rgba[3] >= 0.99 && lum <= 0.22) return s;

    if (propName === 'color') {
      let deg = h * 360;
      if (deg >= 268 && deg <= 318) {
        deg = 259 + (deg - 268) * 0.56;
        h = (deg % 360) / 360;
      }
      const nextS = dark ? Math.min(0.48, sat * 0.62) : Math.min(0.42, sat * 0.56);
      const nextL = dark ? Math.min(0.84, Math.max(0.75, lum * 0.4 + 0.52)) : Math.min(0.56, Math.max(0.45, lum * 0.36 + 0.30));
      const [nr, ng, nb] = hslToRgb(h, nextS, nextL);
      return rgba[3] < 0.995 ? `rgba(${nr}, ${ng}, ${nb}, ${Math.round(rgba[3] * 1000) / 1000})` : rgbToHexStr(nr, ng, nb);
    }

    // すでにパステル域（高明度・中低彩度）に収まっている塗りは再変換による色ズレを防ぐ
    if (!dark && lum >= 0.70 && lum <= 0.87 && sat <= 0.56) return s;
    if (dark && lum >= 0.53 && lum <= 0.63 && sat >= 0.22 && sat <= 0.40) return s;

    const tunedHex = tuneHexForDesign4Pastel(rgbToHexStr(rgba[0], rgba[1], rgba[2]), dark, false);
    if (rgba[3] < 0.995) {
      return hexToRgbaCss(tunedHex, rgba[3]);
    }
    return tunedHex;
  }

  function harmonizeInlineColorsWithinRootForD2(rootNode, dMode, dark) {
    if (!rootNode || !rootNode.querySelectorAll) return;
    if (rootNode.id === 'tab-calendar') return;
    const isD2 = dMode === '2';
    const isD4 = dMode === '4';
    if (!isD2 && !isD4 && !rootNode.__v333HasD24InlineTuned) return;
    rootNode.__v333HasD24InlineTuned = Boolean(isD2 || isD4);
    const nodes = rootNode.querySelectorAll('[style]');
    nodes.forEach(el => {
      if (!el || !el.style || el.tagName === 'CANVAS') return;
      if (el.closest && el.closest('#heatmapContainer, #autoCalBodyContainer, #autoCalFilterPanel, #ovYearBatchPills, .ov-line-stats-row')) return;
      if (el.classList && (el.classList.contains('modal-d1-line-jump-btn') || (el.closest && el.closest('.modal-d1-line-jump-btn')))) {
        return;
      }

      if (isD2 || isD4) {
        if (!el.__v280OrigInline) el.__v280OrigInline = {};
        if (!el.__v280AppliedInline) el.__v280AppliedInline = {};
        D2_INLINE_COLOR_PROPS.forEach(prop => {
          const curVal = el.style[prop];
          if (!curVal) return;
          if (curVal !== el.__v280AppliedInline[prop]) {
            el.__v280OrigInline[prop] = curVal;
          }
          const origVal = el.__v280OrigInline[prop];
          if (!origVal) return;
          const nextVal = isD2
            ? (isDesign2NonCategoricalSummaryElement(el)
                ? monochromeInlineCssColorValueForDesign2Summary(origVal, prop, dark)
                : calmInlineCssColorValueForDesign2(origVal, dark))
            : calmInlineCssColorValueForDesign4(origVal, prop, dark);
          if (nextVal && nextVal !== curVal) {
            el.style[prop] = nextVal;
          }
          el.__v280AppliedInline[prop] = el.style[prop];
        });
        if (isD4 && el.style.backgroundImage && /gradient/i.test(el.style.backgroundImage)) {
          if (el.__v280OrigInline.backgroundImage === undefined) {
            el.__v280OrigInline.backgroundImage = el.style.backgroundImage;
            el.__v280OrigInline.backgroundColorBeforeGrad = el.style.backgroundColor || '';
          }
          const gradColorMatch = el.style.backgroundImage.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/);
          if (gradColorMatch) {
            el.style.backgroundColor = calmInlineCssColorValueForDesign4(gradColorMatch[0], 'backgroundColor', dark);
            el.__v280AppliedInline.backgroundColor = el.style.backgroundColor;
          }
          el.style.backgroundImage = 'none';
          el.__v280AppliedInline.backgroundImage = 'none';
        }
      } else if (el.__v280OrigInline) {
        if (el.__v280OrigInline.backgroundImage !== undefined && el.style.backgroundImage === 'none') {
          el.style.backgroundImage = el.__v280OrigInline.backgroundImage;
          if (el.__v280OrigInline.backgroundColorBeforeGrad !== undefined) {
            el.style.backgroundColor = el.__v280OrigInline.backgroundColorBeforeGrad;
          }
        }
        D2_INLINE_COLOR_PROPS.forEach(prop => {
          if (Object.prototype.hasOwnProperty.call(el.__v280OrigInline, prop)) {
            const curVal = el.style[prop];
            if (el.__v280AppliedInline && curVal === el.__v280AppliedInline[prop]) {
              el.style[prop] = el.__v280OrigInline[prop];
            }
          }
        });
        el.__v280OrigInline = null;
        el.__v280AppliedInline = null;
      }
    });
  }

  const _d2ColorObserversList = [];

  function syncDesign2InlineElementColors() {
    if (_syncingD2InlineDom || typeof document === 'undefined') return;
    _syncingD2InlineDom = true;
    try {
      syncFixedStreamCatGlobalMap();
      const dMode = getCurrentChartDesignMode();
      const dark = typeof isDarkMode === 'function' && isDarkMode();
      const calSec = document.getElementById('tab-calendar');
      const detMod = document.getElementById('detailModal');
      if ((calSec && !calSec.classList.contains('hidden')) || (detMod && !detMod.classList.contains('hidden'))) {
        syncDesign2CalendarPlanAChips(dMode, dark);
      }
      // 表示中のタブと開いているモーダルのみを対象化し、非表示8タブ（1万要素超）の無駄な走査によるフリーズを防止 (v329)
      const activeRoots = [];
      document.querySelectorAll('main > section[id^="tab-"]:not(.hidden)').forEach(sec => activeRoots.push(sec));
      const impPanel = document.getElementById('importerPanel');
      if (impPanel && !impPanel.classList.contains('hidden')) activeRoots.push(impPanel);
      ['#detailModal', '#quickSearchModal', '#editModal'].forEach(sel => {
        const mEl = document.querySelector(sel);
        if (mEl && !mEl.classList.contains('hidden')) activeRoots.push(mEl);
      });
      if (!activeRoots.length) {
        const mainFallback = document.querySelector('main');
        if (mainFallback) activeRoots.push(mainFallback);
      }
      activeRoots.forEach(rootEl => {
        harmonizeInlineColorsWithinRootForD2(rootEl, dMode, dark);
      });
    } finally {
      _d2ColorObserversList.forEach(o => { try { o.takeRecords(); } catch (e) {} });
      _syncingD2InlineDom = false;
    }
  }
  window.__syncDesign2InlineColors = syncDesign2InlineElementColors;
  window.__drainDesign2ColorObservers = function () {
    _d2ColorObserversList.forEach(o => { try { o.takeRecords(); } catch (e) {} });
  };

  function syncCalendarChipsFastOnly() {
    if (_syncingD2InlineDom || typeof document === 'undefined') return;
    const dMode = getCurrentChartDesignMode();
    _syncingD2InlineDom = true;
    try {
      const dark = typeof isDarkMode === 'function' && isDarkMode();
      syncDesign2CalendarPlanAChips(dMode, dark);
    } finally {
      _d2ColorObserversList.forEach(o => { try { o.takeRecords(); } catch (e) {} });
      _syncingD2InlineDom = false;
    }
  }

  function attachCalendarChipsSyncHooks() {
    [
      'renderAutoCalBody',
      'renderAutoCalSection',
      'renderAutoCalendar',
      'setAutoCalViewMode',
      'setAutoCalCompactMode',
      'autoCalChangeYear',
      'autoCalChangeMonth',
      'autoCalGoToToday',
      'autoCalApplyPreset',
      'autoCalApplyThumbPreset',
      'toggleAutoCalFsTools',
      'toggleAutoCalFinePanel',
      'toggleAutoCalThumbFinePanel'
    ].forEach(fnName => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v329CalChipSyncHooked) return;
      const orig = window[fnName];
      const wrapped = function () {
        const res = orig.apply(this, arguments);
        syncCalendarChipsFastOnly();
        return res;
      };
      wrapped.__v329CalChipSyncHooked = true;
      Object.keys(orig).forEach(k => {
        if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
      });
      window[fnName] = wrapped;
    });
  }

  function installDesign2InlineColorObserver() {
    if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return;
    attachCalendarChipsSyncHooks();
    let rafPending = false;
    const scheduleSync = () => {
      if (_syncingD2InlineDom || rafPending) return;
      const dmNow = getCurrentChartDesignMode();
      if (dmNow !== '2' && dmNow !== '4') return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        syncDesign2InlineElementColors();
      });
    };
    ['main', '#detailModalBody', '#quickSearchResultsList'].forEach(sel => {
      const target = document.querySelector(sel);
      if (target && !target.__v290D2ColorObserved) {
        target.__v290D2ColorObserved = true;
        const obs = new MutationObserver(scheduleSync);
        obs.observe(target, { childList: true, subtree: true });
        _d2ColorObserversList.push(obs);
      }
    });

    // カレンダー本体・絞込ドロワー・詳細モーダルはデザイン2/3/4すべてでピンポイント即時同期（main全体走査なし）(v329)
    let calMicroQueued = false;
    const scheduleCalOnlySync = () => {
      if (_syncingD2InlineDom || calMicroQueued) return;
      const dmNow = getCurrentChartDesignMode();
      if (dmNow !== '2' && dmNow !== '3' && dmNow !== '4') return;
      calMicroQueued = true;
      const runCal = () => {
        calMicroQueued = false;
        syncCalendarChipsFastOnly();
      };
      if (typeof queueMicrotask === 'function') queueMicrotask(runCal);
      else Promise.resolve().then(runCal);
    };
    ['#autoCalBodyContainer', '#autoCalToolsDrawer', '#detailModalBody'].forEach(sel => {
      const calTarget = document.querySelector(sel);
      if (calTarget && !calTarget.__v329CalChipObserved) {
        calTarget.__v329CalChipObserved = true;
        const calObs = new MutationObserver(scheduleCalOnlySync);
        calObs.observe(calTarget, { childList: true, subtree: true });
        _d2ColorObserversList.push(calObs);
      }
    });

    syncDesign2InlineElementColors();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', installDesign2InlineColorObserver, { once: true });
    } else {
      setTimeout(installDesign2InlineColorObserver, 0);
    }
  }

  const OV_MONTHLY_IDS_SET = new Set([
    'chartOvStreams', 'chartOvHours', 'chartOvSinging',
    'chartOvEvents', 'chartOvFull', 'chartOvShort'
  ]);

  // デザイン4の上部6指標（#kpiSection）と月別推移6グラフ（#ovSubPane-monthly）の1対1対応カラー (v302)
  const OV_MONTHLY_D4_KPI_HEX_LIGHT = {
    chartOvStreams: '#e2849e', // 1. 配信回数（ローズピンク）
    chartOvHours:   '#dba27b', // 2. 総配信時間（アプリコットハニー）
    chartOvSinging: '#ae90e4', // 3. 歌枠回数（ラベンダー）
    chartOvEvents:  '#80b3e0', // 4. イベント（ベビーブルー）
    chartOvFull:    '#e088a2', // 5. Full動画（ベリーローズ）
    chartOvShort:   '#cca089'  // 6. Short動画（ミルクティーキャラメル）
  };
  const OV_MONTHLY_D4_KPI_HEX_DARK = {
    chartOvStreams: '#ba758c',
    chartOvHours:   '#b89474',
    chartOvSinging: '#967fb8',
    chartOvEvents:  '#7596b8',
    chartOvFull:    '#bc7c93',
    chartOvShort:   '#b38e7a'
  };

  function resolveDesign4OvMonthlyKpiHex(canvasId, isDark) {
    if (!canvasId) return null;
    const tbl = isDark ? OV_MONTHLY_D4_KPI_HEX_DARK : OV_MONTHLY_D4_KPI_HEX_LIGHT;
    return tbl[canvasId] || null;
  }

  const COMPARISON_YEAR_PALETTE_LIGHT = {
    2020: '#a21caf',
    2021: '#15803d',
    2022: '#0284c7',
    2023: '#d97706',
    2024: '#e11d48',
    2025: '#2563eb',
    2026: '#0d9488',
    2027: '#0369a1',
    2028: '#c2410c'
  };
  const COMPARISON_YEAR_PALETTE_DARK = {
    2020: '#e879f9',
    2021: '#4ade80',
    2022: '#38bdf8',
    2023: '#fbbf24',
    2024: '#fb7185',
    2025: '#60a5fa',
    2026: '#2dd4bf',
    2027: '#67e8f9',
    2028: '#fb923c'
  };
  const FALLBACK_CMP_RING_LIGHT = ['#e11d48', '#d97706', '#0284c7', '#15803d', '#a21caf', '#0d9488', '#2563eb'];
  const FALLBACK_CMP_RING_DARK  = ['#fb7185', '#fbbf24', '#38bdf8', '#4ade80', '#e879f9', '#2dd4bf', '#60a5fa'];

  function getSelectedTargetYearSetForCharts() {
    const out = new Set();
    if (typeof isAllYearsSelected === 'function' && isAllYearsSelected()) {
      const av = (typeof getAvailableYears === 'function' ? getAvailableYears() : []) || [];
      const nums = av.map(Number).filter(Number.isFinite);
      if (nums.length) out.add(Math.max(...nums));
      return out;
    }
    if (typeof getSelectedYearsList === 'function') {
      (getSelectedYearsList() || []).map(Number).filter(Number.isFinite).forEach(y => out.add(y));
    }
    if (!out.size && typeof selectedYear !== 'undefined') {
      String(selectedYear || '').split(',').map(s => Number(s.trim())).filter(Number.isFinite).forEach(y => out.add(y));
    }
    return out;
  }

  function isCumulativeOverviewActive() {
    if (typeof overviewChartMode !== 'undefined') {
      return overviewChartMode === 'cumulative';
    }
    const btn = typeof document !== 'undefined' ? document.getElementById('ovModeBtn-cumulative') : null;
    return !!(btn && btn.classList.contains('seg-btn-on'));
  }

  // デザイン2（2 · モノ）専用：カレンダー種別バッジ（D2_CAL_MATTE_PIGMENT_*）と統一した
  // ヴィンテージ活版・スタンプインク調の折れ線パレット（モノクロ基調を保ちつつ全年重ねても一目で識別可能）(v337)
  const D2_COMPARISON_YEAR_PALETTE_LIGHT = {
    2020: '#70428A', // ヴィンテージプラム（Calendar: フェス／Short系）
    2021: '#2E6E46', // フォレストパイン（Calendar: 雑談系）
    2022: '#187582', // ディープスプルースティール（Calendar: コラボ系）
    2023: '#A8731C', // アンティークオーカー（Calendar: 歌枠／マスタード金系）
    2024: '#AD3238', // クラシック封蝋レッド（Calendar: Live／カーマイン系）
    2025: '#2B4D8C', // プルシアンインディゴブルー（Calendar: ゲーム系）
    2026: '#B35629', // テラコッタシェンナ（Calendar: 企画／カメラ系）
    2027: '#963566', // オーベルジーヌベリー（Calendar: Release／ツアー系）
    2028: '#5C7026'  // モスオリーブ（活版オリーブインク）
  };
  const D2_COMPARISON_YEAR_PALETTE_DARK = {
    2020: '#A87CC4', // ヴィンテージプラム（Dark）
    2021: '#54AB76', // フォレストパイン（Dark）
    2022: '#3FAAB8', // ディープスプルースティール（Dark）
    2023: '#D9A145', // アンティークオーカー（Dark）
    2024: '#D95F65', // クラシック封蝋レッド（Dark）
    2025: '#6189D1', // プルシアンインディゴブルー（Dark）
    2026: '#D97E52', // テラコッタシェンナ（Dark）
    2027: '#CC6A9A', // オーベルジーヌベリー（Dark）
    2028: '#94AB52'  // モスオリーブ（Dark）
  };
  const D2_FALLBACK_CMP_RING_LIGHT = ['#2B4D8C', '#AD3238', '#A8731C', '#2E6E46', '#70428A', '#187582', '#963566', '#B35629', '#5C7026'];
  const D2_FALLBACK_CMP_RING_DARK  = ['#6189D1', '#D95F65', '#D9A145', '#54AB76', '#A87CC4', '#3FAAB8', '#CC6A9A', '#D97E52', '#94AB52'];

  function tuneLineHexForDesign2Calm(hexStr, isDark, yearHint) {
    if (Number.isFinite(yearHint)) {
      const tbl = isDark ? D2_COMPARISON_YEAR_PALETTE_DARK : D2_COMPARISON_YEAR_PALETTE_LIGHT;
      if (tbl[yearHint]) return tbl[yearHint];
      const ring = isDark ? D2_FALLBACK_CMP_RING_DARK : D2_FALLBACK_CMP_RING_LIGHT;
      return ring[Math.abs(Number(yearHint) || 0) % ring.length];
    }
    const rgba = parseCssColorToRgba(hexStr);
    if (!rgba) return isDark ? '#6189D1' : '#2B4D8C';
    let [h, s, l] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    if (s <= 0.10) return hexStr;
    let deg = h * 360;
    if (deg >= 328) {
      deg = 344 + (deg - 328) * 0.45;
      if (deg >= 360) deg -= 360;
      h = deg / 360;
    }
    const isWarmOchre = deg >= 28 && deg <= 68;
    const nextS = isDark
      ? (isWarmOchre ? Math.min(0.66, Math.max(0.50, s * 0.78 + 0.12)) : Math.min(0.58, Math.max(0.42, s * 0.72 + 0.10)))
      : (isWarmOchre ? Math.min(0.70, Math.max(0.54, s * 0.82 + 0.12)) : Math.min(0.60, Math.max(0.44, s * 0.74 + 0.10)));
    const nextL = isDark
      ? (isWarmOchre ? 0.57 : Math.min(0.63, Math.max(0.53, l * 0.30 + 0.42)))
      : (isWarmOchre ? 0.39 : Math.min(0.43, Math.max(0.32, l * 0.26 + 0.25)));
    const [nr, ng, nb] = hslToRgb(h, nextS, nextL);
    return rgbToHexStr(nr, ng, nb);
  }
  window.__tuneLineHexForDesign2Calm = tuneLineHexForDesign2Calm;

  // デザイン4（4 · パステル）専用：全年重ねても優しいミルキーパステル比較年パレット (v327)
  const D4_COMPARISON_YEAR_PALETTE_LIGHT = {
    2020: '#c79cd8', // ミルキーライラック
    2021: '#88c5ae', // パステルセージミント
    2022: '#8bbade', // ベビーブルー
    2023: '#dfb186', // ハニーアプリコット
    2024: '#e394a9', // サクラローズ
    2025: '#9aaee0', // ソフトペリウィンクル
    2026: '#84bfc4', // ミルキーアクア
    2027: '#b59ee0', // パステルラベンダー
    2028: '#d4a894'  // ミルクティーシナモン
  };
  const D4_COMPARISON_YEAR_PALETTE_DARK = {
    2020: '#a682b8',
    2021: '#72a896',
    2022: '#769eb8',
    2023: '#bd9973',
    2024: '#c27c92',
    2025: '#8192b8',
    2026: '#71a4ab',
    2027: '#9a86bd',
    2028: '#b88f7c'
  };
  const D4_FALLBACK_CMP_RING_LIGHT = ['#e394a9', '#dfb186', '#8bbade', '#88c5ae', '#c79cd8', '#84bfc4', '#9aaee0'];
  const D4_FALLBACK_CMP_RING_DARK  = ['#c27c92', '#bd9973', '#769eb8', '#72a896', '#a682b8', '#71a4ab', '#8192b8'];
  [
    ...Object.values(D2_COMPARISON_YEAR_PALETTE_LIGHT),
    ...Object.values(D2_COMPARISON_YEAR_PALETTE_DARK),
    ...D2_FALLBACK_CMP_RING_LIGHT,
    ...D2_FALLBACK_CMP_RING_DARK,
    ...Object.values(D4_COMPARISON_YEAR_PALETTE_LIGHT),
    ...Object.values(D4_COMPARISON_YEAR_PALETTE_DARK),
    ...D4_FALLBACK_CMP_RING_LIGHT,
    ...D4_FALLBACK_CMP_RING_DARK
  ].forEach(hx => CURATED_HEX_SET.add(String(hx).toLowerCase()));

  function resolveDistinctComparisonYearHex(yearNum, isTargetYear, isDark, designModeOpt) {
    const dm = designModeOpt || getCurrentChartDesignMode();
    if (dm === '2') {
      if (isTargetYear) {
        const tSet = getSelectedTargetYearSetForCharts();
        if (tSet.size <= 1 || Number(yearNum) === Math.max(...tSet)) {
          return isDark ? '#f3f4f6' : '#17181c';
        }
      }
      return tuneLineHexForDesign2Calm('', isDark, Number(yearNum));
    }
    if (dm === '4') {
      if (isTargetYear) return isDark ? '#e58fa6' : '#e48da4';
      const tbl4 = isDark ? D4_COMPARISON_YEAR_PALETTE_DARK : D4_COMPARISON_YEAR_PALETTE_LIGHT;
      if (tbl4[yearNum]) return tbl4[yearNum];
      const ring4 = isDark ? D4_FALLBACK_CMP_RING_DARK : D4_FALLBACK_CMP_RING_LIGHT;
      return ring4[Math.abs(Number(yearNum) || 0) % ring4.length];
    }
    if (isTargetYear) {
      return isDark ? '#c084fc' : '#6d28d9';
    }
    const tbl = isDark ? COMPARISON_YEAR_PALETTE_DARK : COMPARISON_YEAR_PALETTE_LIGHT;
    if (tbl[yearNum]) return tbl[yearNum];
    const ring = isDark ? FALLBACK_CMP_RING_DARK : FALLBACK_CMP_RING_LIGHT;
    return ring[Math.abs(Number(yearNum) || 0) % ring.length];
  }
  window.__resolveComparisonYearLineHex = resolveDistinctComparisonYearHex;

  // getComputedStyle の強制同期レイアウト走査を廃止し、デザインモードと明暗からO(1)で即時解決 (v328)
  function resolveCanvasEffectiveBgColor(canvasEl, darkFallback) {
    const dMode = getCurrentChartDesignMode();
    const isDk = typeof darkFallback === 'boolean'
      ? darkFallback
      : (typeof isDarkMode === 'function' && isDarkMode());
    if (dMode === '4') return isDk ? '#211a27' : '#ffffff';
    if (dMode === '2') return isDk ? '#0e0f12' : '#ffffff';
    if (dMode === '3') return isDk ? '#0b0e30' : '#d8daf0';
    return isDk ? '#131022' : '#ffffff';
  }

  // 円・ドーナツグラフの外周・内周の白い縁取りを完全にゼロ化し、スライス間のみ destination-out で自然に背景を透過させる (v328)
  function applySubtleBgDoughnutGap(ds) {
    if (!ds) return;
    ds.borderWidth = 0;
    ds.hoverBorderWidth = 0;
    ds.borderColor = 'transparent';
    ds.hoverBorderColor = 'transparent';
  }

  const NATIVE_DEFAULT_LEGEND_GEN = (
    typeof Chart !== 'undefined' &&
    Chart &&
    Chart.defaults &&
    Chart.defaults.plugins &&
    Chart.defaults.plugins.legend &&
    Chart.defaults.plugins.legend.labels &&
    typeof Chart.defaults.plugins.legend.labels.generateLabels === 'function'
  ) ? Chart.defaults.plugins.legend.labels.generateLabels : null;

  const NATIVE_DOUGHNUT_LEGEND_GEN = (
    typeof Chart !== 'undefined' &&
    Chart &&
    Chart.overrides &&
    Chart.overrides.doughnut &&
    Chart.overrides.doughnut.plugins &&
    Chart.overrides.doughnut.plugins.legend &&
    Chart.overrides.doughnut.plugins.legend.labels &&
    typeof Chart.overrides.doughnut.plugins.legend.labels.generateLabels === 'function'
  ) ? Chart.overrides.doughnut.plugins.legend.labels.generateLabels : null;

  function isPlainJsObject(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    if (obj._proxy === true || obj._scopes !== undefined || obj._cacheable !== undefined || obj.$context !== undefined) {
      return false;
    }
    return Object.getPrototypeOf(obj) === Object.prototype;
  }

  // Chart.js v4 の ResolverProxy (ch.options) には一切触れず、生の ch.config._config.options プレーンオブジェクトのみを安全に取得 (v325)
  function getRawChartOptions(ch) {
    if (!ch || !ch.config) return null;
    const rawCfg = ch.config._config;
    if (!rawCfg || typeof rawCfg !== 'object' || rawCfg._proxy === true) return null;
    if (!rawCfg.options || typeof rawCfg.options !== 'object' || rawCfg.options._proxy === true) {
      rawCfg.options = {};
    }
    return isPlainJsObject(rawCfg.options) ? rawCfg.options : null;
  }

  function ensurePlainSubObject(parentObj, key) {
    if (!isPlainJsObject(parentObj)) return null;
    const cur = parentObj[key];
    if (isPlainJsObject(cur)) return cur;
    const fresh = {};
    parentObj[key] = fresh;
    return fresh;
  }

  function resolveUnifiedBarCapRadius(dMode, isHoriz) {
    if (dMode === '2') return 1.8;
    if (dMode === '3') return isHoriz ? 3.8 : 4.2;
    if (dMode === '4') return isHoriz ? 3.0 : 3.2;
    return 2.2;
  }

  function traceBarClipSpecsToPath(ctx, specs) {
    if (!ctx || !Array.isArray(specs)) return;
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      if (!sp || !(sp.w > 0) || !(sp.h > 0)) continue;
      let tl = Math.max(0, sp.tl || 0);
      let tr = Math.max(0, sp.tr || 0);
      let br = Math.max(0, sp.br || 0);
      let bl = Math.max(0, sp.bl || 0);
      const f = Math.min(
        1,
        tl + tr > 0 ? sp.w / (tl + tr) : 1,
        bl + br > 0 ? sp.w / (bl + br) : 1,
        tl + bl > 0 ? sp.h / (tl + bl) : 1,
        tr + br > 0 ? sp.h / (tr + br) : 1
      );
      tl *= f;
      tr *= f;
      br *= f;
      bl *= f;
      const x0 = sp.x;
      const y0 = sp.y;
      const x1 = x0 + sp.w;
      const y1 = y0 + sp.h;
      ctx.moveTo(x0 + tl, y0);
      ctx.lineTo(x1 - tr, y0);
      if (tr > 0) ctx.arcTo(x1, y0, x1, y0 + tr, tr);
      ctx.lineTo(x1, y1 - br);
      if (br > 0) ctx.arcTo(x1, y1, x1 - br, y1, br);
      ctx.lineTo(x0 + bl, y1);
      if (bl > 0) ctx.arcTo(x0, y1, x0, y1 - bl, bl);
      ctx.lineTo(x0, y0 + tl);
      if (tl > 0) ctx.arcTo(x0, y0, x0 + tl, y0, tl);
      ctx.closePath();
    }
  }

  function stackedTopCapOnlyRadius(ctx) {
    const dMode = getCurrentChartDesignMode();
    const ch = ctx && ctx.chart;
    if (!ch || !ch.data || !Array.isArray(ch.data.datasets)) return 0;
    const scales = (ch.options && ch.options.scales) || {};
    const isStacked = !!((scales.x && scales.x.stacked) || (scales.y && scales.y.stacked));
    const horiz = !!(ch.options && ch.options.indexAxis === 'y');
    const capR = resolveUnifiedBarCapRadius(dMode, horiz);

    if (!isStacked) {
      return horiz
        ? { topLeft: 0, bottomLeft: 0, topRight: capR, bottomRight: capR }
        : { topLeft: capR, topRight: capR, bottomLeft: 0, bottomRight: 0 };
    }

    const dIdx = ctx.dataIndex;
    let topDsIdx = -1;
    for (let i = ch.data.datasets.length - 1; i >= 0; i--) {
      if (!ch.isDatasetVisible(i)) continue;
      const dsObj = ch.data.datasets[i];
      if (!dsObj || dsObj.type === 'line') continue;
      const dsData = dsObj.data;
      const v = Number(Array.isArray(dsData) ? dsData[dIdx] : 0) || 0;
      if (v > 0) {
        topDsIdx = i;
        break;
      }
    }
    if (ctx.datasetIndex !== topDsIdx) return 0;
    return horiz
      ? { topLeft: 0, bottomLeft: 0, topRight: capR, bottomRight: capR }
      : { topLeft: capR, topRight: capR, bottomLeft: 0, bottomRight: 0 };
  }

  function unifiedArcCornerRadius(ctx) {
    const dMode = getCurrentChartDesignMode();
    const ch = ctx && ctx.chart;
    const labels = (ch && ch.data && ch.data.labels) || [];
    if (isPlaceholderChartLabels(labels)) return 0;
    const ds0 = (ch && ch.data && Array.isArray(ch.data.datasets)) ? ch.data.datasets[ctx.datasetIndex || 0] : null;
    const nonZeroCnt = (ds0 && Array.isArray(ds0.data)) ? ds0.data.filter(v => Number(v) > 0).length : labels.length;
    if (nonZeroCnt > 12) return 0;
    return dMode === '2' ? 1.8 : (dMode === '4' ? 2.5 : (dMode === '3' ? 2.8 : 1.2));
  }

  function resolveEffectiveLineStyleForChartDataset(chart, ds, dModeDraw, isDkNow) {
    if (!ds) return null;
    if (!ds.__v277OrigLineBorder) {
      const cand = (typeof ds.__v226LockedBorder === 'string' && ds.__v226LockedBorder)
        || (typeof ds.borderColor === 'string' && ds.borderColor)
        || '';
      if (/^#|rgb/i.test(cand)) ds.__v277OrigLineBorder = cand;
    }
    const lineYrMatch = String((ds && ds.label) || '').match(/(20\d{2})/);
    const lineYrHint = lineYrMatch ? Number(lineYrMatch[1]) : NaN;
    let effLineCol = ds.__v277OrigLineBorder || (typeof ds.borderColor === 'string' ? ds.borderColor : '');
    if (dModeDraw === '2') {
      effLineCol = Number.isFinite(lineYrHint)
        ? resolveDistinctComparisonYearHex(lineYrHint, Boolean(ds.__v257IsSolidTargetLine), isDkNow, '2')
        : (ds.__v257IsSolidTargetLine
            ? (isDkNow ? '#f3f4f6' : '#17181c')
            : tuneLineHexForDesign2Calm(effLineCol, isDkNow, NaN));
    } else if (dModeDraw === '4') {
      const cvIdLine = (chart && chart.canvas && chart.canvas.id) || '';
      const kpiLineHex = ds.__v257IsSolidTargetLine ? resolveDesign4OvMonthlyKpiHex(cvIdLine, isDkNow) : null;
      effLineCol = kpiLineHex || (Number.isFinite(lineYrHint)
        ? resolveDistinctComparisonYearHex(lineYrHint, false, isDkNow, '4')
        : tuneHexForDesign4Pastel(effLineCol, isDkNow, true));
    } else if (Number.isFinite(lineYrHint)) {
      const cvId1 = (chart && chart.canvas && chart.canvas.id) || '';
      if (OV_MONTHLY_IDS_SET.has(cvId1)) {
        effLineCol = resolveDistinctComparisonYearHex(lineYrHint, Boolean(ds.__v257IsSolidTargetLine), isDkNow, '1');
      }
    }
    if (!effLineCol) return null;
    const isSolid = Boolean(ds.__v257IsSolidTargetLine);
    const wantBw = dModeDraw === '2' ? (isSolid ? 2.4 : 1.75) : (isSolid ? 2.5 : 1.85);
    const wantPr = dModeDraw === '2' ? (isSolid ? 3.2 : 2.65) : (isSolid ? 3.3 : 2.8);
    return { effLineCol, wantBw, wantPr, isSolid };
  }

  const CRISP_BAR_PIXEL_SNAP_PLUGIN = {
    id: 'yukimiCrispBarPixelSnap',
    beforeUpdate(chart) {
      try {
        if (!chart || !chart.data || !Array.isArray(chart.data.datasets)) return;
        const cTp = String((chart.config && chart.config.type) || '').toLowerCase();
        if (cTp === 'radar' || cTp === 'doughnut' || cTp === 'pie') return;
        const dModeNow = getCurrentChartDesignMode();
        const isDkNow = typeof isDarkMode === 'function' && isDarkMode();
        chart.data.datasets.forEach(ds => {
          if (!ds) return;
          const isLineDs = ds.type === 'line' || (cTp === 'line' && ds.type !== 'bar');
          if (!isLineDs) return;
          const st = resolveEffectiveLineStyleForChartDataset(chart, ds, dModeNow, isDkNow);
          if (!st) return;
          ds.borderColor = st.effLineCol;
          ds.backgroundColor = st.effLineCol;
          ds.pointBackgroundColor = st.effLineCol;
          ds.pointHoverBackgroundColor = st.effLineCol;
          ds.pointBorderColor = 'transparent';
          ds.pointHoverBorderColor = 'transparent';
          ds.pointBorderWidth = 0;
          ds.pointHoverBorderWidth = 0;
          ds.borderWidth = st.wantBw;
          ds.pointRadius = st.wantPr;
        });
      } catch (e) {}
    },
    beforeDatasetsDraw(chart) {
      try {
        if (!chart || !chart.data || !Array.isArray(chart.data.datasets)) return;
        chart.__v335BarColumnClipSpecs = null;
        if (chart.__v335BarClipActive && chart.ctx) {
          try { chart.ctx.restore(); } catch (e) {}
          chart.__v335BarClipActive = false;
        }
        const dModeDraw = getCurrentChartDesignMode();
        const isDkNow = typeof isDarkMode === 'function' && isDarkMode();
        const liveBgHex = resolveCanvasEffectiveBgColor(chart.canvas, isDkNow);
        const cTypeTop = String((chart.config && chart.config.type) || '').toLowerCase();

        // A) 円・ドーナツグラフ：隙間色の同期 ＋ デザイン3の放射状サテングラデーション
        if (cTypeTop === 'doughnut' || cTypeTop === 'pie') {
          const isEmpty = isPlaceholderChartLabels((chart.data && chart.data.labels) || []);
          chart.data.datasets.forEach((ds, dsIdx) => {
            if (!ds) return;
            const origArr = Array.isArray(ds.__v226LockedBg)
              ? ds.__v226LockedBg
              : (Array.isArray(ds.__v265OrigSliceBgs) ? ds.__v265OrigSliceBgs : (Array.isArray(ds.backgroundColor) ? ds.backgroundColor.slice() : null));
            if (origArr && !ds.__v265OrigSliceBgs && origArr.every(c => typeof c === 'string')) {
              ds.__v265OrigSliceBgs = origArr.slice();
            }
            const basePalette = Array.isArray(ds.__v265OrigSliceBgs) ? ds.__v265OrigSliceBgs : origArr;

            ds.borderColor = 'transparent';
            ds.hoverBorderColor = 'transparent';
            ds.borderWidth = 0;
            ds.hoverBorderWidth = 0;

            const meta = chart.getDatasetMeta(dsIdx);
            if (meta && Array.isArray(meta.data)) {
              meta.data.forEach((arcEl, sIdx) => {
                if (!arcEl || !arcEl.options || arcEl.options.$shared) return;
                arcEl.options.borderColor = 'transparent';
                arcEl.options.hoverBorderColor = 'transparent';
                arcEl.options.borderWidth = 0;
                arcEl.options.hoverBorderWidth = 0;
                const rawHex = Array.isArray(basePalette) ? basePalette[sIdx % basePalette.length] : null;
                if (typeof rawHex === 'string' && /^#|rgb/i.test(rawHex) && !isEmpty) {
                  const ax = Number(arcEl.x);
                  const ay = Number(arcEl.y);
                  const inR = Math.max(0, Number(arcEl.innerRadius) || 0);
                  const outR = Number(arcEl.outerRadius);
                  if (dModeDraw === '3' && chart.ctx && Number.isFinite(ax) && Number.isFinite(ay) && Number.isFinite(outR) && outR > inR + 2) {
                    const vHex = tuneHexForDesign3Velvet(rawHex, isDkNow);
                    const rg = chart.ctx.createRadialGradient(ax, ay, inR, ax, ay, outR);
                    rg.addColorStop(0, hexToRgbaCss(shiftHexBrightness(vHex, -0.08), isDkNow ? 0.78 : 0.82));
                    rg.addColorStop(0.55, hexToRgbaCss(vHex, isDkNow ? 0.92 : 0.93));
                    rg.addColorStop(1, hexToRgbaCss(shiftHexBrightness(vHex, 0.14), 0.98));
                    arcEl.options.backgroundColor = rg;
                    arcEl.options.hoverBackgroundColor = rg;
                  } else if (dModeDraw === '2') {
                    const c2 = tuneHexForDesign2Calm(rawHex, isDkNow, sIdx);
                    arcEl.options.backgroundColor = c2;
                    arcEl.options.hoverBackgroundColor = c2;
                  } else if (dModeDraw === '4') {
                    const c4 = tuneHexForDesign4Pastel(rawHex, isDkNow, false);
                    arcEl.options.backgroundColor = c4;
                    arcEl.options.hoverBackgroundColor = c4;
                  } else {
                    arcEl.options.backgroundColor = rawHex;
                    arcEl.options.hoverBackgroundColor = rawHex;
                  }
                }
              });
            }
          });
          return;
        }

        const dpr = chart.currentDevicePixelRatio || (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
        const isHoriz = !!(chart.options && chart.options.indexAxis === 'y');
        const scalesCfg = (chart.options && chart.options.scales) || {};
        const isStacked = !!((scalesCfg.x && scalesCfg.x.stacked) || (scalesCfg.y && scalesCfg.y.stacked));

        // B0) レーダーチャート（デザイン2＝落ち着きトーン、デザイン4＝ミルキーパステル調）
        if (cTypeTop === 'radar') {
          chart.data.datasets.forEach((ds, dsIdx) => {
            if (!ds) return;
            if (!ds.__v299OrigRadarHex && typeof (ds.__v226LockedBorder || ds.borderColor) === 'string') {
              ds.__v299OrigRadarHex = ds.__v226LockedBorder || ds.borderColor;
            }
            const origRHex = ds.__v299OrigRadarHex;
            if (!origRHex) return;
            const effRHex = dModeDraw === '4'
              ? tuneHexForDesign4Pastel(origRHex, isDkNow, true)
              : (dModeDraw === '2' ? tuneLineHexForDesign2Calm(origRHex, isDkNow, NaN) : origRHex);
            const effFill = hexToRgbaCss(effRHex, dModeDraw === '4' ? (isDkNow ? 0.24 : 0.20) : (isDkNow ? 0.22 : 0.16));
            ds.borderColor = effRHex;
            ds.backgroundColor = effFill;
            ds.pointBackgroundColor = effRHex;
            const rMeta = chart.getDatasetMeta(dsIdx);
            if (rMeta) {
              if (rMeta.dataset && rMeta.dataset.options) {
                rMeta.dataset.options.borderColor = effRHex;
                rMeta.dataset.options.backgroundColor = effFill;
              }
              if (Array.isArray(rMeta.data)) {
                rMeta.data.forEach(pt => {
                  if (pt && pt.options && !pt.options.$shared) {
                    pt.options.backgroundColor = effRHex;
                  }
                });
              }
            }
          });
          return;
        }

        // B) 線グラフの直線・点線/実線維持（デザイン2＝落ち着きトーン、デザイン4＝パステル調） ＆ 棒グラフ元色キャッシュ
        if (cTypeTop !== 'radar') {
          chart.data.datasets.forEach((ds, dsIdx) => {
            if (!ds) return;
            const isLineDs = ds.type === 'line' || (cTypeTop === 'line' && ds.type !== 'bar');
            if (isLineDs) {
              const stLine = resolveEffectiveLineStyleForChartDataset(chart, ds, dModeDraw, isDkNow);
              if (stLine) {
                const { effLineCol, wantBw, wantPr } = stLine;
                ds.borderColor = effLineCol;
                ds.backgroundColor = effLineCol;
                ds.pointBackgroundColor = effLineCol;
                ds.pointHoverBackgroundColor = effLineCol;
                ds.pointBorderColor = 'transparent';
                ds.pointHoverBorderColor = 'transparent';
                ds.pointBorderWidth = 0;
                ds.borderWidth = wantBw;
                ds.pointRadius = wantPr;
                const lMeta = chart.getDatasetMeta(dsIdx);
                if (lMeta) {
                  if (lMeta.dataset && lMeta.dataset.options) {
                    if (lMeta.dataset.options.$shared) {
                      lMeta.dataset.options = Object.assign({}, lMeta.dataset.options, { $shared: false });
                    }
                    lMeta.dataset.options.borderColor = effLineCol;
                    lMeta.dataset.options.backgroundColor = effLineCol;
                    lMeta.dataset.options.borderWidth = wantBw;
                  }
                  if (Array.isArray(lMeta.data)) {
                    // Chart.js v4 の共有オプション（$shared: true）でも全12点の丸マーカー塗りが旧色のまま残らないよう分離して確定同期 (v339)
                    lMeta.data.forEach(pt => {
                      if (!pt || !pt.options) return;
                      if (pt.options.$shared) {
                        pt.options = Object.assign({}, pt.options, { $shared: false });
                      }
                      pt.options.backgroundColor = effLineCol;
                      pt.options.hoverBackgroundColor = effLineCol;
                      pt.options.borderColor = 'transparent';
                      pt.options.hoverBorderColor = 'transparent';
                      pt.options.borderWidth = 0;
                      pt.options.radius = wantPr;
                    });
                  }
                }
              }
            }
            const meta = chart.getDatasetMeta(dsIdx);
            if (!meta || meta.hidden || !chart.isDatasetVisible(dsIdx)) return;
            const mType = meta.type || ds.type || cTypeTop;
            if (mType === 'bar') {
              if (typeof ds.__v226LockedBg === 'string' && ds.__v226LockedBg) {
                ds.__v253OrigSolidBg = ds.__v226LockedBg;
              } else if (typeof ds.backgroundColor === 'string' && ds.backgroundColor) {
                ds.__v253OrigSolidBg = ds.backgroundColor;
              }
              if (ds.borderWidth > 0) {
                ds.borderColor = liveBgHex;
                meta.data.forEach(el => { if (el && el.options && !el.options.$shared) el.options.borderColor = liveBgHex; });
              }
            } else if (mType === 'line') {
              const isSolidTarget = !!ds.__v257IsSolidTargetLine;
              if (meta.dataset && meta.dataset.options) {
                meta.dataset.options.tension = 0;
                meta.dataset.options.borderDash = isSolidTarget ? [] : [3, 3];
                meta.dataset.options.borderCapStyle = isSolidTarget ? 'round' : 'butt';
              }
            }
          });
        }

        const barMetas = [];
        chart.data.datasets.forEach((ds, dsIdx) => {
          const meta = chart.getDatasetMeta(dsIdx);
          if (!meta || meta.hidden || !chart.isDatasetVisible(dsIdx)) return;
          const mType = meta.type || ds.type || chart.config.type;
          if (mType === 'bar' && Array.isArray(meta.data) && meta.data.length) {
            barMetas.push({ meta, ds });
          }
        });
        if (!barMetas.length) return;
        const barClipSpecs = [];
        chart.__v335BarColumnClipSpecs = barClipSpecs;

        // C) 棒グラフのピクセルスナップ ＋ デザイン3のセグメント別サテンガラスグラデーション
        if (!isHoriz) {
          const colBuckets = new Map();
          barMetas.forEach(({ meta, ds }) => {
            meta.data.forEach((barEl, dIdx) => {
              if (!barEl || !Number.isFinite(barEl.x) || !Number.isFinite(barEl.width) || barEl.width <= 0) return;
              const colKey = isStacked ? `${dIdx}__${Math.round(barEl.x * 2)}` : `${dIdx}__${meta.index}`;
              if (!colBuckets.has(colKey)) colBuckets.set(colKey, []);
              colBuckets.get(colKey).push({ barEl, ds, dIdx });
            });
          });

          colBuckets.forEach(entries => {
            const ref = entries[0].barEl;
            const leftPx = Math.round((ref.x - ref.width / 2) * dpr);
            const widthPx = Math.max(1, Math.round(ref.width * dpr));
            const rightPx = leftPx + widthPx;
            const snappedX = (leftPx + rightPx) / (2 * dpr);
            const snappedW = widthPx / dpr;

            const nonZero = [];
            entries.forEach(item => {
              const b = item.barEl;
              b.x = snappedX;
              b.width = snappedW;
              if (Number.isFinite(b.y) && Number.isFinite(b.base) && Math.abs(b.base - b.y) >= 0.25) {
                nonZero.push(item);
              }
            });

            nonZero.sort((a, b) => Math.max(b.barEl.y, b.barEl.base) - Math.max(a.barEl.y, a.barEl.base));
            let prevTopPx = null;
            let colMinTopCss = Infinity;
            let colMaxBotCss = -Infinity;
            const maxBarCapV = resolveUnifiedBarCapRadius(dModeDraw, false);
            nonZero.forEach((item) => {
              const b = item.barEl;
              const rawBottom = Math.max(b.y, b.base);
              const rawTop = Math.min(b.y, b.base);
              let botPx = Math.round(rawBottom * dpr);
              if (isStacked && prevTopPx !== null && Math.abs(botPx - prevTopPx) <= 2) {
                botPx = prevTopPx;
              }
              const topPx = Math.min(botPx - 1, Math.round(rawTop * dpr));
              const snappedBotCss = botPx / dpr;
              const snappedTopCss = topPx / dpr;
              if (snappedTopCss < colMinTopCss) colMinTopCss = snappedTopCss;
              if (snappedBotCss > colMaxBotCss) colMaxBotCss = snappedBotCss;
              if (b.base >= b.y) {
                b.base = snappedBotCss;
                b.y = snappedTopCss;
              } else {
                b.y = snappedBotCss;
                b.base = snappedTopCss;
              }
              prevTopPx = topPx;

              if (b.options && !b.options.$shared) {
                // 最上段が1〜3pxの極細種別でも全月で完全に同一の先端角丸になるよう、個別BarElement角丸は0にしてカラム全体のシルエットで一括クリップ (v335)
                b.options.borderRadius = 0;
                if (!item.ds.__v253OrigSolidBg && typeof item.ds.backgroundColor === 'string' && /^#|rgb/i.test(item.ds.backgroundColor)) {
                  item.ds.__v253OrigSolidBg = item.ds.backgroundColor;
                }
                const arrBg = Array.isArray(item.ds.__v226LockedBg)
                  ? item.ds.__v226LockedBg
                  : (Array.isArray(item.ds.backgroundColor) ? item.ds.backgroundColor : null);
                const baseHex = typeof item.ds.__v253OrigSolidBg === 'string'
                  ? item.ds.__v253OrigSolidBg
                  : (arrBg && typeof arrBg[item.dIdx] === 'string' ? arrBg[item.dIdx] : null);

                if (baseHex && /^#|rgb/i.test(baseHex)) {
                  const segTop = Math.min(b.y, b.base);
                  const segBot = Math.max(b.y, b.base);
                  if (dModeDraw === '3' && chart.ctx && Number.isFinite(segTop) && Number.isFinite(segBot)) {
                    const vHex = tuneHexForDesign3Velvet(baseHex, isDkNow);
                    const g = chart.ctx.createLinearGradient(0, segTop, 0, Math.max(segTop + 2, segBot));
                    const isSingleSeriesD3 = !isCategorizedBarChartForDesign2(chart);
                    if (isSingleSeriesD3) {
                      const c3Solid = isDkNow ? '#8b76f4' : '#6d53df';
                      g.addColorStop(0, isDkNow ? 'rgba(124, 99, 239, 0.95)' : 'rgba(109, 83, 223, 0.95)');
                      g.addColorStop(0.50, isDkNow ? 'rgba(107, 136, 218, 0.91)' : 'rgba(113, 137, 216, 0.91)');
                      g.addColorStop(1, isDkNow ? 'rgba(94, 174, 195, 0.84)' : 'rgba(117, 183, 200, 0.88)');
                      if (!Array.isArray(item.ds.backgroundColor) && typeof item.ds.__v253OrigSolidBg === 'string') {
                        item.ds.backgroundColor = c3Solid;
                        item.ds.borderColor = c3Solid;
                      }
                    } else {
                      g.addColorStop(0, hexToRgbaCss(shiftHexBrightness(vHex, 0.22), isDkNow ? 0.95 : 0.93));
                      g.addColorStop(0.48, hexToRgbaCss(vHex, isDkNow ? 0.86 : 0.86));
                      g.addColorStop(1, hexToRgbaCss(shiftHexBrightness(vHex, -0.12), isDkNow ? 0.64 : 0.70));
                    }
                    b.options.backgroundColor = g;
                    b.options.hoverBackgroundColor = g;
                  } else if (dModeDraw === '2') {
                    const c2b = isCategorizedBarChartForDesign2(chart)
                      ? tuneHexForDesign2Calm(baseHex, isDkNow)
                      : (isDkNow ? '#a5acb8' : '#cfd4dc');
                    b.options.backgroundColor = c2b;
                    b.options.hoverBackgroundColor = c2b;
                    if (!Array.isArray(item.ds.backgroundColor) && typeof item.ds.__v253OrigSolidBg === 'string') {
                      item.ds.backgroundColor = c2b;
                      item.ds.borderColor = c2b;
                    }
                  } else if (dModeDraw === '4') {
                    const cvIdBar = (chart.canvas && chart.canvas.id) || '';
                    const kpiBarHex = barMetas.length === 1 ? resolveDesign4OvMonthlyKpiHex(cvIdBar, isDkNow) : null;
                    const c4b = kpiBarHex || tuneHexForDesign4Pastel(baseHex, isDkNow, false);
                    b.options.backgroundColor = c4b;
                    b.options.hoverBackgroundColor = c4b;
                    if (!Array.isArray(item.ds.backgroundColor) && typeof item.ds.__v253OrigSolidBg === 'string') {
                      item.ds.backgroundColor = c4b;
                      item.ds.borderColor = c4b;
                    }
                  } else {
                    b.options.backgroundColor = baseHex;
                    b.options.hoverBackgroundColor = baseHex;
                    if (!Array.isArray(item.ds.backgroundColor) && typeof item.ds.__v253OrigSolidBg === 'string') {
                      item.ds.backgroundColor = baseHex;
                      item.ds.borderColor = baseHex;
                    }
                  }
                }
              }
            });

            if (nonZero.length > 0 && Number.isFinite(colMinTopCss) && Number.isFinite(colMaxBotCss) && colMaxBotCss > colMinTopCss) {
              const colLeftCss = leftPx / dpr;
              const colTotalH = colMaxBotCss - colMinTopCss;
              const isInvertedV = nonZero[0].barEl.y > nonZero[0].barEl.base;
              barClipSpecs.push({
                x: colLeftCss,
                y: colMinTopCss,
                w: snappedW,
                h: colTotalH,
                tl: isInvertedV ? 0 : maxBarCapV,
                tr: isInvertedV ? 0 : maxBarCapV,
                br: isInvertedV ? maxBarCapV : 0,
                bl: isInvertedV ? maxBarCapV : 0
              });
            }
          });
        } else {
          const rowBuckets = new Map();
          barMetas.forEach(({ meta, ds }) => {
            meta.data.forEach((barEl, dIdx) => {
              if (!barEl || !Number.isFinite(barEl.y) || !Number.isFinite(barEl.height) || barEl.height <= 0) return;
              const rowKey = isStacked ? `${dIdx}__${Math.round(barEl.y * 2)}` : `${dIdx}__${meta.index}`;
              if (!rowBuckets.has(rowKey)) rowBuckets.set(rowKey, []);
              rowBuckets.get(rowKey).push({ barEl, ds, dIdx });
            });
          });

          rowBuckets.forEach(entries => {
            const ref = entries[0].barEl;
            const topPx = Math.round((ref.y - ref.height / 2) * dpr);
            const heightPx = Math.max(1, Math.round(ref.height * dpr));
            const botPx = topPx + heightPx;
            const snappedY = (topPx + botPx) / (2 * dpr);
            const snappedH = heightPx / dpr;

            const nonZero = [];
            entries.forEach(item => {
              const b = item.barEl;
              b.y = snappedY;
              b.height = snappedH;
              if (Number.isFinite(b.x) && Number.isFinite(b.base) && Math.abs(b.x - b.base) >= 0.25) {
                nonZero.push(item);
              }
            });

            nonZero.sort((a, b) => Math.min(a.barEl.x, a.barEl.base) - Math.min(b.barEl.x, b.barEl.base));
            let prevRightPx = null;
            let rowMinLeftCss = Infinity;
            let rowMaxRightCss = -Infinity;
            const maxBarCapH = resolveUnifiedBarCapRadius(dModeDraw, true);
            nonZero.forEach((item) => {
              const b = item.barEl;
              const rawLeft = Math.min(b.x, b.base);
              const rawRight = Math.max(b.x, b.base);
              let lPx = Math.round(rawLeft * dpr);
              if (isStacked && prevRightPx !== null && Math.abs(lPx - prevRightPx) <= 2) {
                lPx = prevRightPx;
              }
              const rPx = Math.max(lPx + 1, Math.round(rawRight * dpr));
              const snappedLeftCss = lPx / dpr;
              const snappedRightCss = rPx / dpr;
              if (snappedLeftCss < rowMinLeftCss) rowMinLeftCss = snappedLeftCss;
              if (snappedRightCss > rowMaxRightCss) rowMaxRightCss = snappedRightCss;
              if (b.x >= b.base) {
                b.base = snappedLeftCss;
                b.x = snappedRightCss;
              } else {
                b.x = snappedLeftCss;
                b.base = snappedRightCss;
              }
              prevRightPx = rPx;

              if (b.options && !b.options.$shared) {
                b.options.borderRadius = 0;
                if (!item.ds.__v253OrigSolidBg && typeof item.ds.backgroundColor === 'string' && /^#|rgb/i.test(item.ds.backgroundColor)) {
                  item.ds.__v253OrigSolidBg = item.ds.backgroundColor;
                }
                const arrBg = Array.isArray(item.ds.__v226LockedBg)
                  ? item.ds.__v226LockedBg
                  : (Array.isArray(item.ds.backgroundColor) ? item.ds.backgroundColor : null);
                const baseHex = typeof item.ds.__v253OrigSolidBg === 'string'
                  ? item.ds.__v253OrigSolidBg
                  : (arrBg && typeof arrBg[item.dIdx] === 'string' ? arrBg[item.dIdx] : null);

                if (baseHex && /^#|rgb/i.test(baseHex)) {
                  const segL = Math.min(b.x, b.base);
                  const segR = Math.max(b.x, b.base);
                  if (dModeDraw === '3' && chart.ctx && Number.isFinite(segL) && Number.isFinite(segR)) {
                    const vHex = tuneHexForDesign3Velvet(baseHex, isDkNow);
                    const g = chart.ctx.createLinearGradient(segL, 0, Math.max(segL + 2, segR), 0);
                    g.addColorStop(0, hexToRgbaCss(shiftHexBrightness(vHex, -0.10), isDkNow ? 0.64 : 0.72));
                    g.addColorStop(0.54, hexToRgbaCss(vHex, isDkNow ? 0.88 : 0.90));
                    g.addColorStop(1, hexToRgbaCss(shiftHexBrightness(vHex, 0.18), 0.96));
                    b.options.backgroundColor = g;
                    b.options.hoverBackgroundColor = g;
                  } else if (dModeDraw === '2') {
                    const c2h = isCategorizedBarChartForDesign2(chart)
                      ? tuneHexForDesign2Calm(baseHex, isDkNow)
                      : (isDkNow ? '#a5acb8' : '#cfd4dc');
                    b.options.backgroundColor = c2h;
                    b.options.hoverBackgroundColor = c2h;
                  } else if (dModeDraw === '4') {
                    const c4h = tuneHexForDesign4Pastel(baseHex, isDkNow, false);
                    b.options.backgroundColor = c4h;
                    b.options.hoverBackgroundColor = c4h;
                  } else {
                    b.options.backgroundColor = baseHex;
                    b.options.hoverBackgroundColor = baseHex;
                  }
                }
              }
            });

            if (nonZero.length > 0 && Number.isFinite(rowMinLeftCss) && Number.isFinite(rowMaxRightCss) && rowMaxRightCss > rowMinLeftCss) {
              const rowTopCss = topPx / dpr;
              const rowTotalW = rowMaxRightCss - rowMinLeftCss;
              const isInvertedH = nonZero[0].barEl.x < nonZero[0].barEl.base;
              barClipSpecs.push({
                x: rowMinLeftCss,
                y: rowTopCss,
                w: rowTotalW,
                h: snappedH,
                tl: isInvertedH ? maxBarCapH : 0,
                tr: isInvertedH ? 0 : maxBarCapH,
                br: isInvertedH ? 0 : maxBarCapH,
                bl: isInvertedH ? maxBarCapH : 0
              });
            }
          });
        }
      } catch (e) {}
    },
    beforeDatasetDraw(chart, args) {
      try {
        if (chart && chart.__v335BarClipActive && chart.ctx) {
          chart.ctx.restore();
          chart.__v335BarClipActive = false;
        }
        const specs = chart && chart.__v335BarColumnClipSpecs;
        if (!specs || !specs.length || !chart.ctx || !args || !args.meta) return;
        const ds = (chart.data && Array.isArray(chart.data.datasets)) ? chart.data.datasets[args.index] : null;
        const mType = args.meta.type || (ds && ds.type) || (chart.config && chart.config.type);
        if (mType !== 'bar') return;
        const ctx = chart.ctx;
        ctx.save();
        chart.__v335BarClipActive = true;
        ctx.beginPath();
        traceBarClipSpecsToPath(ctx, specs);
        ctx.clip();
      } catch (e) {}
    },
    afterDatasetDraw(chart) {
      try {
        if (chart && chart.__v335BarClipActive && chart.ctx) {
          chart.ctx.restore();
          chart.__v335BarClipActive = false;
        }
      } catch (e) {}
    },
    afterDatasetsDraw(chart) {
      try {
        if (!chart || !chart.ctx || !chart.data || !Array.isArray(chart.data.datasets)) return;
        const cTypeTop = String((chart.config && chart.config.type) || '').toLowerCase();
        if (cTypeTop === 'radar') return;

        // A) 円・ドーナツグラフ：外周・内周の白縁は出さず、クレジット別・Short Music 等の多分割リングも含め全スライス境界を destination-out で鮮明に透過分離 (v330)
        if (cTypeTop === 'doughnut' || cTypeTop === 'pie') {
          if (isPlaceholderChartLabels((chart.data && chart.data.labels) || [])) return;
          const ctxDnt = chart.ctx;
          chart.data.datasets.forEach((ds, dsIdx) => {
            if (!ds || !chart.isDatasetVisible(dsIdx)) return;
            const meta = chart.getDatasetMeta(dsIdx);
            if (!meta || !Array.isArray(meta.data) || meta.data.length < 2) return;
            const activeArcs = meta.data.filter((arcEl, i) => {
              const v = Array.isArray(ds.data) ? Number(ds.data[i]) : 0;
              return arcEl && v > 0 && Number.isFinite(arcEl.startAngle) && Number.isFinite(arcEl.endAngle) && Math.abs(arcEl.endAngle - arcEl.startAngle) > 0.002;
            });
            const nArcs = activeArcs.length;
            if (nArcs < 2) return;
            const refArc = activeArcs[0];
            const ax = Number(refArc.x);
            const ay = Number(refArc.y);
            const inR = Math.max(0, Number(refArc.innerRadius) || 0);
            const outR = Number(refArc.outerRadius);
            if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(outR) || outR <= inR + 1) return;

            const baseGapW = nArcs <= 10 ? 1.4 : (nArcs <= 24 ? 1.2 : (nArcs <= 48 ? 1.05 : 0.92));
            const effRForMin = Math.max(24, inR > 4 ? inR : outR * 0.5);

            ctxDnt.save();
            ctxDnt.beginPath();
            ctxDnt.arc(ax, ay, outR + 0.7, 0, Math.PI * 2);
            if (inR > 0.8) {
              ctxDnt.arc(ax, ay, Math.max(0, inR - 0.7), 0, Math.PI * 2, true);
            }
            ctxDnt.clip('evenodd');
            ctxDnt.globalCompositeOperation = 'destination-out';
            ctxDnt.strokeStyle = 'rgba(0, 0, 0, 1)';
            ctxDnt.lineCap = 'butt';

            for (let i = 0; i < nArcs; i++) {
              const curArc = activeArcs[i];
              const prevArc = activeArcs[(i - 1 + nArcs) % nArcs];
              const curSweep = Math.abs(curArc.endAngle - curArc.startAngle);
              const prevSweep = Math.abs(prevArc.endAngle - prevArc.startAngle);
              const adjMinPx = effRForMin * Math.min(curSweep, prevSweep);
              const lineW = Math.min(baseGapW, Math.max(0.52, adjMinPx * 0.36));
              const ang = curArc.startAngle;
              const c = Math.cos(ang);
              const s = Math.sin(ang);
              ctxDnt.lineWidth = lineW;
              ctxDnt.beginPath();
              ctxDnt.moveTo(ax + c * Math.max(0, inR - 1.2), ay + s * Math.max(0, inR - 1.2));
              ctxDnt.lineTo(ax + c * (outR + 1.2), ay + s * (outR + 1.2));
              ctxDnt.stroke();
            }
            ctxDnt.restore();
          });
          return;
        }
        const isHoriz = !!(chart.options && chart.options.indexAxis === 'y');
        const dModeAfter = getCurrentChartDesignMode();
        const isDkAfter = typeof isDarkMode === 'function' && isDarkMode();

        const barMetas = [];
        chart.data.datasets.forEach((ds, dsIdx) => {
          const meta = chart.getDatasetMeta(dsIdx);
          if (!meta || meta.hidden || !chart.isDatasetVisible(dsIdx)) return;
          const mType = meta.type || ds.type || chart.config.type;
          if (mType === 'bar' && Array.isArray(meta.data) && meta.data.length) {
            barMetas.push({ meta, ds });
          }
        });
        if (!barMetas.length) return;

        const ctx = chart.ctx;

        if (chart.__v335BarClipActive && chart.ctx) {
          try { chart.ctx.restore(); } catch (e) {}
          chart.__v335BarClipActive = false;
        }

        // 1) すべての積み上げ棒グラフ（縦・横・全デザイン共通）の隣接セグメント間に背景と調和した隙間を描画（先端角丸シルエット内にクリップ）(v335)
        if (barMetas.length >= 2) {
          ctx.save();
          if (chart.__v335BarColumnClipSpecs && chart.__v335BarColumnClipSpecs.length) {
            ctx.beginPath();
            traceBarClipSpecsToPath(ctx, chart.__v335BarColumnClipSpecs);
            ctx.clip();
          }
          if (dModeAfter === '3') {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillStyle = 'rgba(0, 0, 0, 0.86)';
          } else {
            ctx.fillStyle = resolveCanvasEffectiveBgColor(chart.canvas, isDkAfter);
          }
          if (!isHoriz) {
            const colBuckets = new Map();
            barMetas.forEach(({ meta }) => {
              meta.data.forEach((barEl, dIdx) => {
                if (!barEl || !Number.isFinite(barEl.x) || !Number.isFinite(barEl.width) || barEl.width <= 0) return;
                if (!Number.isFinite(barEl.y) || !Number.isFinite(barEl.base) || Math.abs(barEl.base - barEl.y) < 1.1) return;
                const colKey = `${dIdx}__${Math.round(barEl.x * 2)}`;
                if (!colBuckets.has(colKey)) colBuckets.set(colKey, []);
                colBuckets.get(colKey).push(barEl);
              });
            });
            colBuckets.forEach(bars => {
              if (bars.length < 2) return;
              bars.sort((a, b) => Math.max(b.y, b.base) - Math.max(a.y, a.base));
              for (let i = 1; i < bars.length; i++) {
                const prevB = bars[i - 1];
                const b = bars[i];
                const minAdjH = Math.min(Math.abs(prevB.base - prevB.y), Math.abs(b.base - b.y));
                const gapH = minAdjH < 2.6 ? Math.max(0.45, minAdjH * 0.30) : 0.9;
                const boundaryY = Math.max(b.y, b.base);
                const leftX = b.x - b.width / 2 - 0.5;
                ctx.fillRect(leftX, boundaryY - gapH / 2, b.width + 1.0, gapH);
              }
            });
          } else {
            const rowBuckets = new Map();
            barMetas.forEach(({ meta }) => {
              meta.data.forEach((barEl, dIdx) => {
                if (!barEl || !Number.isFinite(barEl.y) || !Number.isFinite(barEl.height) || barEl.height <= 0) return;
                if (!Number.isFinite(barEl.x) || !Number.isFinite(barEl.base) || Math.abs(barEl.x - barEl.base) < 1.1) return;
                const rowKey = `${dIdx}__${Math.round(barEl.y * 2)}`;
                if (!rowBuckets.has(rowKey)) rowBuckets.set(rowKey, []);
                rowBuckets.get(rowKey).push(barEl);
              });
            });
            rowBuckets.forEach(bars => {
              if (bars.length < 2) return;
              bars.sort((a, b) => Math.min(a.x, a.base) - Math.min(b.x, b.base));
              for (let i = 1; i < bars.length; i++) {
                const prevB = bars[i - 1];
                const b = bars[i];
                const minAdjW = Math.min(Math.abs(prevB.x - prevB.base), Math.abs(b.x - b.base));
                const gapW = minAdjW < 2.6 ? Math.max(0.45, minAdjW * 0.30) : 0.9;
                const boundaryX = Math.min(b.x, b.base);
                const topY = b.y - b.height / 2 - 0.5;
                ctx.fillRect(boundaryX - gapW / 2, topY, gapW, b.height + 1.0);
              }
            });
          }
          ctx.restore();
        }

        // デザイン3（案Aグラフ）：上端白ハイライト線を廃し、滑らかな角丸バイオレット〜スカイティール棒へ統一 (v326)
      } catch (e) {}
    }
  };

  function resolveSolidPreviewHexFromDataset(ds, dataIdx, dMode, isDk, chartRef) {
    if (!ds) return '#7c5cc4';
    const isLine = ds.type === 'line';
    let raw = null;
    if (isLine) {
      raw = (typeof ds.__v226LockedBorder === 'string' && ds.__v226LockedBorder)
        || (typeof ds.borderColor === 'string' && ds.borderColor)
        || ds.pointBackgroundColor;
    } else if (typeof ds.__v253OrigSolidBg === 'string' && ds.__v253OrigSolidBg) {
      raw = ds.__v253OrigSolidBg;
    } else if (Array.isArray(ds.__v265OrigSliceBgs) && ds.__v265OrigSliceBgs.length) {
      raw = ds.__v265OrigSliceBgs[(Number(dataIdx) || 0) % ds.__v265OrigSliceBgs.length];
    } else if (Array.isArray(ds.__v226LockedBg) && ds.__v226LockedBg.length) {
      raw = ds.__v226LockedBg[(Number(dataIdx) || 0) % ds.__v226LockedBg.length];
    } else if (typeof ds.__v226LockedBg === 'string') {
      raw = ds.__v226LockedBg;
    } else if (Array.isArray(ds.backgroundColor) && ds.backgroundColor.length) {
      const cand = ds.backgroundColor[(Number(dataIdx) || 0) % ds.backgroundColor.length];
      if (typeof cand === 'string') raw = cand;
    } else if (typeof ds.backgroundColor === 'string') {
      raw = ds.backgroundColor;
    }
    const hex = (typeof raw === 'string' && raw) ? raw : '#7c5cc4';
    if (dMode === '2') {
      if (isLine) {
        const ym2 = String((ds && ds.label) || '').match(/(20\d{2})/);
        if (ym2) {
          return resolveDistinctComparisonYearHex(Number(ym2[1]), Boolean(ds && ds.__v257IsSolidTargetLine), isDk, '2');
        }
        if (ds && ds.__v257IsSolidTargetLine) {
          return isDk ? '#f3f4f6' : '#17181c';
        }
        return tuneLineHexForDesign2Calm(hex, isDk, NaN);
      }
      if (chartRef) {
        const cTpRef = String((chartRef.config && chartRef.config.type) || '').toLowerCase();
        if (cTpRef !== 'doughnut' && cTpRef !== 'pie' && cTpRef !== 'radar' && !isCategorizedBarChartForDesign2(chartRef)) {
          return isDk ? '#a5acb8' : '#cfd4dc';
        }
      }
      return tuneHexForDesign2Calm(hex, isDk);
    }
    if (dMode === '4' && /^#|rgb/i.test(hex)) {
      const cvIdRef = (chartRef && chartRef.canvas && chartRef.canvas.id) || '';
      if (cvIdRef) {
        const kpiOvHex = resolveDesign4OvMonthlyKpiHex(cvIdRef, isDk);
        if (kpiOvHex) {
          if (!isLine) {
            const allDss = (chartRef.data && Array.isArray(chartRef.data.datasets)) ? chartRef.data.datasets : [];
            const barCnt = allDss.filter(x => x && x.type !== 'line').length;
            if (barCnt === 1) return kpiOvHex;
          } else if (ds && ds.__v257IsSolidTargetLine) {
            return kpiOvHex;
          }
        }
      }
      if (isLine) {
        const ym4 = String((ds && ds.label) || '').match(/(20\d{2})/);
        if (ym4) return resolveDistinctComparisonYearHex(Number(ym4[1]), false, isDk, '4');
      }
      return tuneHexForDesign4Pastel(hex, isDk, isLine);
    }
    if (dMode === '3' && /^#|rgb/i.test(hex)) {
      if (!isLine && chartRef) {
        const cTpRef3 = String((chartRef.config && chartRef.config.type) || '').toLowerCase();
        if (cTpRef3 !== 'doughnut' && cTpRef3 !== 'pie' && cTpRef3 !== 'radar' && !isCategorizedBarChartForDesign2(chartRef)) {
          return isDk ? '#8b76f4' : '#6d53df';
        }
      }
      return isLine ? hex : tuneHexForDesign3Velvet(hex, isDk);
    }
    return hex;
  }

  const _d4SparkleCanvasCache = new Map();

  function getDesign4SparklePointCanvas(colorHex, cssSize = 9.5) {
    if (typeof document === 'undefined') return 'rectRot';
    const col = String(colorHex || '#e48da4').trim();
    const dpr = Math.min(3, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
    const key = `${col}_${cssSize}_${dpr}`;
    if (_d4SparkleCanvasCache.has(key)) return _d4SparkleCanvasCache.get(key);

    // Chart.js の drawPoint は style.width × style.height (CSS px相当) で drawImage するため、
    // 視認性の高い4光星（✦）をアンチエイリアス付きでくっきり描画
    const sz = Math.round(cssSize);
    const cv = document.createElement('canvas');
    cv.width = sz;
    cv.height = sz;
    const c = cv.getContext('2d');
    if (c) {
      const mid = sz / 2;
      const outerR = mid * 0.96;
      const innerR = mid * 0.25;
      c.fillStyle = col;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 4;
        const r = i % 2 === 0 ? outerR : innerR;
        const px = mid + Math.cos(ang) * r;
        const py = mid + Math.sin(ang) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
    }
    if (_d4SparkleCanvasCache.size > 160) _d4SparkleCanvasCache.clear();
    _d4SparkleCanvasCache.set(key, cv);
    return cv;
  }
  function unifiedTasteGenerateLabels(chartArg) {
    if (!chartArg || !chartArg.data) return [];
    const dm = getCurrentChartDesignMode();
    // デザイン1で charts.js 固有の凡例生成器（--●-- 折れ線＋■ 棒）が保持されている場合はそのまま委譲
    if (dm === '1' && typeof chartArg.__v323OrigChartsJsLegendGen === 'function' && chartArg.__v323OrigChartsJsLegendGen !== unifiedTasteGenerateLabels) {
      return chartArg.__v323OrigChartsJsLegendGen.call(this, chartArg);
    }
    const cTp = String((chartArg.config && chartArg.config.type) || '').toLowerCase();
    const isDnt = cTp === 'doughnut' || cTp === 'pie';
    const nativeGen = isDnt ? NATIVE_DOUGHNUT_LEGEND_GEN : NATIVE_DEFAULT_LEGEND_GEN;
    if (typeof nativeGen !== 'function') return [];
    const items = nativeGen.call(this, chartArg);
    if (!Array.isArray(items)) return [];

    const dk = typeof isDarkMode === 'function' && isDarkMode();
    const defaultPt = (dm === '2' || dm === '3') ? 'circle' : 'rectRounded';
    items.forEach(it => {
      const dsIdx = isDnt ? 0 : it.datasetIndex;
      const d = Array.isArray(chartArg.data.datasets) ? chartArg.data.datasets[dsIdx] : null;
      const isLine = Boolean(d && (d.type === 'line' || (cTp === 'line' && d.type !== 'bar')));
      const col = resolveSolidPreviewHexFromDataset(d, isDnt ? it.index : 0, dm, dk, chartArg);
      it.pointStyle = (dm === '4' || dm === '3') ? getDesign4SparklePointCanvas(col, dm === '3' ? 10 : 11) : (isLine ? 'circle' : defaultPt);
      it.fillStyle = col;
      it.strokeStyle = 'transparent';
      it.lineWidth = 0;
      it.borderRadius = 0;
      it.lineDash = isLine ? (d && d.__v257IsSolidTargetLine ? [] : [3, 3]) : [];
    });
    return items;
  }

  // charts.js (origCreateChart) が後から legend.labels やデータセット色を上書きしても、実インスタンスへ現行デザインの棒色＆✦凡例を確定同期 (v323)
  function syncLiveChartInstanceColorsAndLegendForDesign(ch, canvasId) {
    if (!ch || !ch.data || !Array.isArray(ch.data.datasets)) return false;
    const cTp = String((ch.config && ch.config.type) || '').toLowerCase();
    if (cTp === 'radar') return false;
    const dm = getCurrentChartDesignMode();
    const dk = typeof isDarkMode === 'function' && isDarkMode();
    const cvId = canvasId || (ch.canvas && ch.canvas.id) || '';
    const dss = ch.data.datasets;
    const barCnt = dss.filter(x => x && x.type !== 'line').length;
    let changed = false;

    dss.forEach(ds => {
      if (!ds) return;
      const isLine = Boolean(ds.type === 'line' || (cTp === 'line' && ds.type !== 'bar'));
      if (isLine) {
        if (!ds.__v277OrigLineBorder) {
          const candLine = (typeof ds.__v226LockedBorder === 'string' && ds.__v226LockedBorder)
            || (typeof ds.borderColor === 'string' && ds.borderColor)
            || '';
          if (/^#|rgb/i.test(candLine)) ds.__v277OrigLineBorder = candLine;
        }
        if (ds.__v277OrigLineBorder) {
          const wantLine = resolveSolidPreviewHexFromDataset(ds, 0, dm, dk, ch);
          if (wantLine && (ds.borderColor !== wantLine || ds.pointBackgroundColor !== wantLine || ds.pointHoverBackgroundColor !== wantLine)) {
            ds.borderColor = wantLine;
            ds.backgroundColor = wantLine;
            ds.pointBackgroundColor = wantLine;
            ds.pointHoverBackgroundColor = wantLine;
            ds.pointBorderColor = 'transparent';
            ds.pointBorderWidth = 0;
            changed = true;
          }
        }
        return;
      }

      if (Array.isArray(ds.backgroundColor) || Array.isArray(ds.__v265OrigSliceBgs)) {
        if (!Array.isArray(ds.__v265OrigSliceBgs)) {
          const srcArr = Array.isArray(ds.__v226LockedBg) ? ds.__v226LockedBg : ds.backgroundColor;
          if (Array.isArray(srcArr) && srcArr.some(c => typeof c === 'string' && /^#|rgb/i.test(c))) {
            ds.__v265OrigSliceBgs = srcArr.slice();
          }
        }
        if (Array.isArray(ds.__v265OrigSliceBgs)) {
          const nextArr = ds.__v265OrigSliceBgs.map((_, i) => resolveSolidPreviewHexFromDataset(ds, i, dm, dk, ch));
          if (JSON.stringify(ds.backgroundColor) !== JSON.stringify(nextArr)) {
            ds.backgroundColor = nextArr;
            ds.hoverBackgroundColor = nextArr.slice();
            if (cTp !== 'doughnut' && cTp !== 'pie') {
              ds.borderColor = nextArr.slice();
            }
            changed = true;
          }
        }
      } else {
        if (!ds.__v253OrigSolidBg) {
          const candBg = (typeof ds.__v226LockedBg === 'string' && ds.__v226LockedBg)
            || (typeof ds.backgroundColor === 'string' && ds.backgroundColor)
            || '';
          if (/^#|rgb/i.test(candBg)) ds.__v253OrigSolidBg = candBg;
        }
        if (ds.__v253OrigSolidBg) {
          let nextHex = ds.__v253OrigSolidBg;
          if (dm === '4') {
            const kpiOvHex = (barCnt === 1 && cvId) ? resolveDesign4OvMonthlyKpiHex(cvId, dk) : null;
            nextHex = kpiOvHex || tuneHexForDesign4Pastel(ds.__v253OrigSolidBg, dk, false);
          } else if (dm === '3') {
            nextHex = !isCategorizedBarChartForDesign2(ch)
              ? (dk ? '#8b76f4' : '#6d53df')
              : tuneHexForDesign3Velvet(ds.__v253OrigSolidBg, dk);
          } else if (dm === '2') {
            nextHex = !isCategorizedBarChartForDesign2(ch)
              ? (dk ? '#a5acb8' : '#cfd4dc')
              : tuneHexForDesign2Calm(ds.__v253OrigSolidBg, dk);
          }
          if (ds.backgroundColor !== nextHex || ds.borderColor !== nextHex) {
            ds.backgroundColor = nextHex;
            ds.hoverBackgroundColor = nextHex;
            ds.borderColor = nextHex;
            changed = true;
          }
        }
      }
    });

    // 注意：Chart.js v4 の ch.options は ResolverProxy のため絶対に代入せず、生の ch.config._config.options プレーンオブジェクトのみを更新する (v325)
    const rawOpts = getRawChartOptions(ch);
    if (rawOpts) {
      const trRoot = ensurePlainSubObject(rawOpts, 'transitions');
      const trAct = trRoot ? ensurePlainSubObject(trRoot, 'active') : null;
      const trAnim = trAct ? ensurePlainSubObject(trAct, 'animation') : null;
      if (trAnim && trAnim.duration !== 0) {
        trAnim.duration = 0;
        changed = true;
      }
      const plugins = ensurePlainSubObject(rawOpts, 'plugins');
      const leg = plugins ? ensurePlainSubObject(plugins, 'legend') : null;
      const legLabels = leg ? ensurePlainSubObject(leg, 'labels') : null;
      if (legLabels) {
        if (legLabels.generateLabels && legLabels.generateLabels !== unifiedTasteGenerateLabels && !ch.__v323OrigChartsJsLegendGen) {
          ch.__v323OrigChartsJsLegendGen = legLabels.generateLabels;
        }
        if (ch.__v323OrigUsePointStyle === undefined && legLabels.usePointStyle !== undefined) {
          ch.__v323OrigUsePointStyle = legLabels.usePointStyle;
        }
        const wantUsePt = (dm === '1' && ch.__v323OrigChartsJsLegendGen)
          ? Boolean(ch.__v323OrigUsePointStyle)
          : true;
        const wantBox = dm === '4' ? 10 : (dm === '3' ? 9.5 : 8);
        const wantLblCol = dm === '4'
          ? (dk ? '#d9c8d2' : '#7d6873')
          : (dm === '3'
              ? (dk ? '#c7cef0' : '#28336b')
              : (dm === '2' ? (dk ? '#8a909e' : '#7c828e') : (dk ? '#cbd5e1' : '#475569')));

        if (legLabels.usePointStyle !== wantUsePt) { legLabels.usePointStyle = wantUsePt; changed = true; }
        if (legLabels.boxWidth !== wantBox || legLabels.boxHeight !== wantBox) {
          legLabels.boxWidth = wantBox;
          legLabels.boxHeight = wantBox;
          changed = true;
        }
        if (legLabels.color !== wantLblCol) { legLabels.color = wantLblCol; changed = true; }
        if (NATIVE_DEFAULT_LEGEND_GEN && legLabels.generateLabels !== unifiedTasteGenerateLabels) {
          legLabels.generateLabels = unifiedTasteGenerateLabels;
          changed = true;
        }
      }
    }

    if (changed && ch.config && typeof ch.config.clearCache === 'function') {
      try { ch.config.clearCache(); } catch (e) {}
    }
    return changed;
  }

  function enforceLegendItemsForActiveDesign(chart) {
    if (!chart || !chart.legend || !Array.isArray(chart.legend.legendItems)) return;
    const dm = getCurrentChartDesignMode();
    if (dm === '1') return;
    const cTp = String((chart.config && chart.config.type) || '').toLowerCase();
    if (cTp === 'radar') return;
    const isDnt = cTp === 'doughnut' || cTp === 'pie';
    const dk = typeof isDarkMode === 'function' && isDarkMode();
    const defaultPt = (dm === '2' || dm === '3') ? 'circle' : 'rectRounded';

    // chart.legend.options (ResolverProxy) には触れず、生成済みのプレーンな legendItems 配列要素のみを安全に補正 (v325)
    chart.legend.legendItems.forEach(it => {
      if (!it) return;
      const dsIdx = isDnt ? 0 : it.datasetIndex;
      const d = (chart.data && Array.isArray(chart.data.datasets)) ? chart.data.datasets[dsIdx] : null;
      if (!d) return;
      const isLine = Boolean(d.type === 'line' || (cTp === 'line' && d.type !== 'bar'));
      const col = resolveSolidPreviewHexFromDataset(d, isDnt ? it.index : 0, dm, dk, chart);
      it.pointStyle = (dm === '4' || dm === '3')
        ? getDesign4SparklePointCanvas(col, dm === '3' ? 10 : 11)
        : (isLine ? 'circle' : defaultPt);
      it.fillStyle = col;
      it.strokeStyle = 'transparent';
      it.lineWidth = 0;
      it.borderRadius = 0;
      it.lineDash = [];
    });
  }

  // beforeUpdate でのオプション書き換えは行わず、afterUpdate / beforeDraw でプレーンな legendItems のみを整える安全設計 (v325)
  const YUKIMI_DESIGN_LEGEND_GUARD_PLUGIN = {
    id: 'yukimiDesignLegendGuard',
    afterUpdate(chart) {
      try {
        enforceLegendItemsForActiveDesign(chart);
      } catch (e) {}
    },
    beforeDraw(chart) {
      try {
        enforceLegendItemsForActiveDesign(chart);
      } catch (e) {}
    }
  };
  try {
    if (typeof Chart !== 'undefined' && Chart && typeof Chart.register === 'function') {
      Chart.register(YUKIMI_DESIGN_LEGEND_GUARD_PLUGIN);
    }
    // charts.js が混合グラフ用にカスタム凡例描画プラグイン（--●-- / ■ 上書き）を登録している場合、デザイン2〜4では標準 pointStyle 描画を優先させる
    if (typeof Chart !== 'undefined' && Chart && Chart.registry && Chart.registry.plugins && Chart.registry.plugins.items) {
      Object.values(Chart.registry.plugins.items).forEach(pl => {
        if (!pl || typeof pl !== 'object' || pl.__v324LegendGuardWrapped) return;
        const pid = String(pl.id || '');
        if (!pid || pid === 'legend' || pid === 'title' || pid === 'subtitle' || pid === 'tooltip' || pid === 'filler' || pid === 'decimation' || pid === 'colors' || /^yukimi/i.test(pid)) return;
        if (/legend/i.test(pid)) {
          pl.__v324LegendGuardWrapped = true;
          ['beforeDraw', 'afterDraw', 'afterUpdate'].forEach(hk => {
            if (typeof pl[hk] === 'function') {
              const origHk = pl[hk];
              pl[hk] = function () {
                if (getCurrentChartDesignMode() !== '1') return;
                return origHk.apply(this, arguments);
              };
            }
          });
        }
      });
    }
  } catch (e) {}

  // 生のプレーンな config オブジェクト（Chart.js の ResolverProxy ではないもの）のみに凡例・ツールチップ設定を適用
  function applyUnifiedTasteToPlainConfig(rawConfig, canvasId) {
    if (!isPlainJsObject(rawConfig)) return false;
    const cType = String(rawConfig.type || '').toLowerCase();
    if (cType === 'radar') return false;

    const dMode = getCurrentChartDesignMode();
    const isDk = typeof isDarkMode === 'function' && isDarkMode();
    const shapeStyle = (dMode === '2' || dMode === '3' || dMode === '4') ? 'circle' : 'rectRounded';
    const isOvMonthly = OV_MONTHLY_IDS_SET.has(canvasId);

    const opts = ensurePlainSubObject(rawConfig, 'options');
    if (!opts) return false;
    const trRoot = ensurePlainSubObject(opts, 'transitions');
    const trAct = trRoot ? ensurePlainSubObject(trRoot, 'active') : null;
    const trAnim = trAct ? ensurePlainSubObject(trAct, 'animation') : null;
    if (trAnim) trAnim.duration = 0;
    const plugins = ensurePlainSubObject(opts, 'plugins');
    if (!plugins) return false;

    const rawDss = (rawConfig.data && Array.isArray(rawConfig.data.datasets)) ? rawConfig.data.datasets : [];
    const hasDurationBarDatasets = cType !== 'doughnut' && cType !== 'pie' && rawDss.some(ds => {
      if (!ds || ds.type === 'line') return false;
      return Boolean(parseStreamDurationLabelSec(String(ds.label || '').trim()));
    });

    const legend = ensurePlainSubObject(plugins, 'legend');
    if (legend && hasDurationBarDatasets) {
      // 時間帯別グラフの legend.reverse=true を引き継いで 4h~ → ~30m と逆順にならないよう解除し、左から短い順（~30m → 4h~）に固定
      legend.reverse = false;
    }
    const legLabels = legend ? ensurePlainSubObject(legend, 'labels') : null;
    if (legLabels) {
      legLabels.usePointStyle = true;
      legLabels.pointStyle = shapeStyle;
      legLabels.boxWidth = dMode === '4' ? 9 : (dMode === '3' ? 7 : 8);
      legLabels.boxHeight = dMode === '4' ? 9 : (dMode === '3' ? 7 : 8);
      if (dMode === '4') {
        legLabels.color = isDk ? '#d9c8d2' : '#7d6873';
      }
      if (NATIVE_DEFAULT_LEGEND_GEN) {
        legLabels.generateLabels = unifiedTasteGenerateLabels;
      }
      if (hasDurationBarDatasets) {
        legLabels.sort = function (a, b, chartData) {
          const dssArr = (chartData && Array.isArray(chartData.datasets)) ? chartData.datasets : [];
          const da = dssArr[a.datasetIndex] || null;
          const db = dssArr[b.datasetIndex] || null;
          const isLineA = Boolean(da && da.type === 'line');
          const isLineB = Boolean(db && db.type === 'line');
          if (isLineA !== isLineB) {
            return isLineA ? -1 : 1;
          }
          const rngA = parseStreamDurationLabelSec(String((da && da.label) || a.text || '').trim());
          const rngB = parseStreamDurationLabelSec(String((db && db.label) || b.text || '').trim());
          if (rngA && rngB && rngA.minSec !== rngB.minSec) {
            return rngA.minSec - rngB.minSec;
          }
          return (a.datasetIndex || 0) - (b.datasetIndex || 0);
        };
      }
      if (isOvMonthly) {
        legLabels.filter = function (legendItem, chartData) {
          const d = chartData && Array.isArray(chartData.datasets) ? chartData.datasets[legendItem.datasetIndex] : null;
          const isLine = d && (d.type === 'line' || (cType === 'line' && d.type !== 'bar'));
          if (isLine && legendItem.hidden) return false;
          return true;
        };
      }
    }

    const tt = ensurePlainSubObject(plugins, 'tooltip');
    if (tt) {
      tt.multiKeyBackground = 'transparent';
      tt.usePointStyle = true;
      tt.boxPadding = 5;
      if (dMode === '4') {
        tt.backgroundColor = isDk ? 'rgba(33, 26, 39, 0.95)' : 'rgba(255, 250, 252, 0.96)';
        tt.titleColor = isDk ? '#f7edf2' : '#4a3b42';
        tt.bodyColor = isDk ? '#d9c8d2' : '#6e5a64';
        tt.borderColor = isDk ? 'rgba(242, 154, 179, 0.34)' : 'rgba(226, 186, 202, 0.72)';
        tt.borderWidth = 1;
        tt.cornerRadius = 14;
        tt.padding = 10;
      } else if (dMode === '3') {
        tt.backgroundColor = isDk ? 'rgba(6, 8, 44, 0.94)' : 'rgba(12, 13, 69, 0.92)';
        tt.titleColor = '#eef4fb';
        tt.bodyColor = '#c7cef0';
        tt.borderColor = 'rgba(164, 167, 227, 0.30)';
        tt.borderWidth = 1;
        tt.cornerRadius = 11;
        tt.padding = 10;
      } else if (dMode === '2') {
        tt.backgroundColor = isDk ? 'rgba(24, 25, 30, 0.96)' : 'rgba(255, 255, 255, 0.97)';
        tt.titleColor = isDk ? '#f3f4f6' : '#17181c';
        tt.bodyColor = isDk ? '#c5c9d2' : '#4b505a';
        tt.borderColor = isDk ? '#373b46' : '#e2e5eb';
        tt.borderWidth = 1;
        tt.cornerRadius = 8;
        tt.padding = 10;
      } else {
        tt.backgroundColor = isDk ? 'rgba(17, 19, 31, 0.94)' : 'rgba(15, 23, 42, 0.92)';
        tt.titleColor = '#f8fafc';
        tt.bodyColor = '#e2e8f0';
        tt.borderColor = isDk ? 'rgba(148, 163, 184, 0.16)' : 'rgba(255, 255, 255, 0.10)';
        tt.borderWidth = 1;
        tt.cornerRadius = 6;
        tt.padding = 9;
      }
      const cbs = ensurePlainSubObject(tt, 'callbacks');
      if (cbs) {
        cbs.labelColor = function (ctx) {
          const dm = getCurrentChartDesignMode();
          const dk = typeof isDarkMode === 'function' && isDarkMode();
          const col = resolveSolidPreviewHexFromDataset(ctx && ctx.dataset, ctx && ctx.dataIndex, dm, dk, ctx && ctx.chart);
          return {
            borderColor: 'transparent',
            backgroundColor: col,
            borderWidth: 0,
            borderRadius: dm === '2' ? 1.8 : 2
          };
        };
        cbs.labelPointStyle = function (ctx) {
          const dm = getCurrentChartDesignMode();
          const dk = typeof isDarkMode === 'function' && isDarkMode();
          const d = ctx && ctx.dataset;
          const isLine = Boolean(d && d.type === 'line');
          if (dm === '4' || dm === '3') {
            const col = resolveSolidPreviewHexFromDataset(d, ctx && ctx.dataIndex, dm, dk, ctx && ctx.chart);
            return {
              pointStyle: getDesign4SparklePointCanvas(col, 10),
              rotation: 0
            };
          }
          return {
            pointStyle: isLine ? 'circle' : ((dm === '2' || dm === '3') ? 'circle' : 'rectRounded'),
            rotation: 0
          };
        };
      }
    }
    const isPlainBar = cType === 'bar' || rawDss.some(ds => ds && ds.type === 'bar');
    if (isPlainBar && cType !== 'doughnut' && cType !== 'pie') {
      ensureBarChartHeadroomPadding(opts, Boolean(opts.indexAxis === 'y'));
    }
    return true;
  }

  window.__syncSingleChartTasteForDesignMode = function (ch, skipUpdate) {
    if (!ch || !ch.config) return false;
    const rawCfg = ch.config._config || ch.config;
    const cvId = (ch.canvas && ch.canvas.id) || '';
    const cTp = String((ch.config && ch.config.type) || (rawCfg && rawCfg.type) || '').toLowerCase();
    const dss = (ch.data && Array.isArray(ch.data.datasets)) ? ch.data.datasets : [];
    const isDoughnutOrPie = cTp === 'doughnut' || cTp === 'pie';
    const isBarChart = !isDoughnutOrPie && cTp !== 'radar' && (cTp === 'bar' || dss.some(d => d && d.type === 'bar'));

    if (isPlainJsObject(rawCfg)) {
      applyUnifiedTasteToPlainConfig(rawCfg, cvId);
    }
    if (rawCfg && isPlainJsObject(rawCfg.options)) {
      if (isBarChart) {
        ensureBarChartHeadroomPadding(rawCfg.options, Boolean(rawCfg.options.indexAxis === 'y'));
      } else if (isDoughnutOrPie && isPlainJsObject(rawCfg.options.layout) && isPlainJsObject(rawCfg.options.layout.padding)) {
        // 円・ドーナツグラフに棒グラフ用の上部余白（24px）が混入して中心文字が下寄りにずれるのを完全防止 (v332)
        if (rawCfg.options.layout.padding.top === MIN_VERT_BAR_TOP_PAD_PX) {
          rawCfg.options.layout.padding.top = 0;
        }
      }
    }
    const changed = syncLiveChartInstanceColorsAndLegendForDesign(ch, cvId);
    if (!skipUpdate && typeof ch.update === 'function') {
      try { ch.update('none'); } catch (e) {}
    }
    return changed;
  };

  window.__syncAllChartsTasteForDesignMode = function (optsArg) {
    const onlyVis = Boolean(optsArg && optsArg.onlyVisible);
    const skipUpd = Boolean(optsArg && optsArg.skipUpdate);
    const instSet = new Set((typeof chartInstances === 'object' && chartInstances) ? Object.values(chartInstances).filter(Boolean) : []);
    if (typeof Chart !== 'undefined' && Chart && Chart.instances) {
      Object.values(Chart.instances).forEach(c => { if (c) instSet.add(c); });
    }
    instSet.forEach(ch => {
      if (!ch || !ch.config) return;
      if (onlyVis && ch.canvas && ch.canvas.closest) {
        const hiddenTab = ch.canvas.closest('section[id^="tab-"].hidden, .hidden');
        if (hiddenTab) return;
      }
      window.__syncSingleChartTasteForDesignMode(ch, skipUpd);
    });
  };

  function resolveDoughnutTrueHoleCenter(chart) {
    if (!chart) return null;
    if (typeof chart.getDatasetMeta === 'function' && chart.data && Array.isArray(chart.data.datasets)) {
      for (let i = 0; i < chart.data.datasets.length; i++) {
        const meta = chart.getDatasetMeta(i);
        if (meta && Array.isArray(meta.data) && meta.data.length > 0) {
          const arc = meta.data.find(a => a && Number.isFinite(a.x) && Number.isFinite(a.y)) || meta.data[0];
          if (arc && Number.isFinite(arc.x) && Number.isFinite(arc.y)) {
            return { x: arc.x, y: arc.y };
          }
        }
      }
    }
    const ca = chart.chartArea;
    if (ca && Number.isFinite(ca.left) && Number.isFinite(ca.right) && Number.isFinite(ca.top) && Number.isFinite(ca.bottom)) {
      return { x: (ca.left + ca.right) / 2, y: (ca.top + ca.bottom) / 2 };
    }
    return null;
  }

  function wrapDoughnutCenterPluginForDesign4(pluginObj) {
    if (!pluginObj || typeof pluginObj !== 'object' || pluginObj.__v272D4CenterHooked) return;
    if (pluginObj.id === CRISP_BAR_PIXEL_SNAP_PLUGIN.id) return;
    const pid = String(pluginObj.id || '').toLowerCase();
    if (/^(?:legend|title|subtitle|tooltip|filler|decimation|colors|yukimi)/i.test(pid)) return;
    const looksLikeCenterPlugin = /center|doughnut|total/.test(pid) ||
      (!pid && (typeof pluginObj.beforeDraw === 'function' || typeof pluginObj.afterDraw === 'function' || typeof pluginObj.afterDatasetsDraw === 'function'));
    if (!looksLikeCenterPlugin) return;
    pluginObj.__v272D4CenterHooked = true;

    ['beforeDraw', 'beforeDatasetsDraw', 'afterDatasetsDraw', 'afterDraw'].forEach(hookName => {
      if (typeof pluginObj[hookName] !== 'function') return;
      const origHook = pluginObj[hookName];
      pluginObj[hookName] = function (chart) {
        const cTp = String((chart && chart.config && chart.config.type) || '').toLowerCase();
        if ((cTp !== 'doughnut' && cTp !== 'pie') || !chart || !chart.ctx) {
          return origHook.apply(this, arguments);
        }
        const dmNow = getCurrentChartDesignMode();
        const ctx = chart.ctx;
        const dk = typeof isDarkMode === 'function' && isDarkMode();
        const origFillText = ctx.fillText;
        const drawCalls = [];

        ctx.fillText = function (txt, px, py, maxW) {
          let fontToUse = String(ctx.font || '');
          let fillToUse = ctx.fillStyle;
          let pxNum = 13;
          try {
            const mPx = fontToUse.match(/(\d+(?:\.\d+)?)px/);
            pxNum = mPx ? Number(mPx[1]) : 13;
            const isMainTotal = pxNum >= 14.2 || /\d/.test(String(txt || ''));
            if (dmNow === '2') {
              if (isMainTotal && pxNum >= 13.5) {
                fontToUse = `600 ${pxNum}px "Plus Jakarta Sans", "DM Sans", "Noto Sans JP", sans-serif`;
                fillToUse = dk ? '#f3f4f6' : '#17181c';
              } else {
                fontToUse = `500 ${pxNum}px "Plus Jakarta Sans", "DM Sans", "Noto Sans JP", sans-serif`;
                fillToUse = dk ? '#8a909e' : '#7c828e';
              }
            } else if (dmNow === '3') {
              if (isMainTotal) {
                fontToUse = `700 ${pxNum}px "Space Grotesk", "Plus Jakarta Sans", "Noto Sans JP", "Zen Kaku Gothic New", sans-serif`;
                fillToUse = dk ? '#f2f6fc' : '#0b0d2e';
              } else {
                fontToUse = `500 ${pxNum}px "Plus Jakarta Sans", "Noto Sans JP", "Zen Kaku Gothic New", sans-serif`;
                fillToUse = dk ? '#8c96c7' : '#505a88';
              }
            } else if (dmNow === '4') {
              if (isMainTotal && pxNum >= 13.5) {
                fontToUse = `800 ${pxNum}px "Plus Jakarta Sans", "Zen Maru Gothic", "Noto Sans JP", sans-serif`;
                fillToUse = dk ? '#f7edf2' : '#4a3b42';
              } else {
                fontToUse = `600 ${pxNum}px "Zen Maru Gothic", "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
                fillToUse = dk ? '#d9c8d2' : '#7d6873';
              }
            }
          } catch (e) {}

          drawCalls.push({
            txt: String(txt == null ? '' : txt),
            px,
            py,
            maxW,
            pxNum,
            font: fontToUse,
            fillStyle: fillToUse,
            textAlign: ctx.textAlign,
            textBaseline: ctx.textBaseline
          });
        };

        let hookRes;
        try {
          hookRes = origHook.apply(this, arguments);
        } finally {
          ctx.fillText = origFillText;
        }

        if (!drawCalls.length) return hookRes;

        // 左サイドバー固定でのタブ切替時や2行見出し折り返し時も、実ドーナツArcElementの幾何学中心(holeCenter.x, holeCenter.y)へ上下左右ピタリと揃える (v332)
        const holeCenter = resolveDoughnutTrueHoleCenter(chart);
        ctx.save();
        try {
          if (holeCenter && drawCalls.length <= 3) {
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            const metricsList = drawCalls.map(item => {
              ctx.font = item.font;
              const tm = typeof ctx.measureText === 'function' ? ctx.measureText(item.txt) : null;
              const asc = (tm && Number.isFinite(tm.actualBoundingBoxAscent) && tm.actualBoundingBoxAscent > 0)
                ? tm.actualBoundingBoxAscent
                : item.pxNum * 0.78;
              const desc = (tm && Number.isFinite(tm.actualBoundingBoxDescent) && tm.actualBoundingBoxDescent >= 0)
                ? tm.actualBoundingBoxDescent
                : item.pxNum * 0.14;
              return { ...item, asc, desc, boxH: asc + desc };
            });

            if (metricsList.length === 1) {
              const m0 = metricsList[0];
              ctx.font = m0.font;
              ctx.fillStyle = m0.fillStyle;
              const base0 = holeCenter.y + (m0.asc - m0.desc) / 2;
              if (m0.maxW !== undefined) origFillText.call(ctx, m0.txt, holeCenter.x, base0, m0.maxW);
              else origFillText.call(ctx, m0.txt, holeCenter.x, base0);
            } else {
              const lineGap = 3.5;
              const totalVisualH = metricsList.reduce((sum, m) => sum + m.boxH, 0) + lineGap * (metricsList.length - 1);
              let cursorTop = holeCenter.y - totalVisualH / 2;
              metricsList.forEach(m => {
                ctx.font = m.font;
                ctx.fillStyle = m.fillStyle;
                const baselineY = cursorTop + m.asc;
                if (m.maxW !== undefined) origFillText.call(ctx, m.txt, holeCenter.x, baselineY, m.maxW);
                else origFillText.call(ctx, m.txt, holeCenter.x, baselineY);
                cursorTop += m.boxH + lineGap;
              });
            }
          } else {
            drawCalls.forEach(c => {
              ctx.font = c.font;
              ctx.fillStyle = c.fillStyle;
              ctx.textAlign = c.textAlign;
              ctx.textBaseline = c.textBaseline;
              if (c.maxW !== undefined) origFillText.call(ctx, c.txt, c.px, c.py, c.maxW);
              else origFillText.call(ctx, c.txt, c.px, c.py);
            });
          }
        } finally {
          ctx.restore();
        }
        return hookRes;
      };
    });
  }

  try {
    if (typeof centerTextPlugin === 'object' && centerTextPlugin) {
      wrapDoughnutCenterPluginForDesign4(centerTextPlugin);
    }
    if (typeof window !== 'undefined' && window.centerTextPlugin) {
      wrapDoughnutCenterPluginForDesign4(window.centerTextPlugin);
    }
    if (typeof Chart !== 'undefined' && Chart && Chart.registry && Chart.registry.plugins && Chart.registry.plugins.items) {
      Object.values(Chart.registry.plugins.items).forEach(wrapDoughnutCenterPluginForDesign4);
    }
  } catch (e) {}

  // 棒グラフで最大値の棒が目盛り上限（chartArea.top / chartArea.right）に到達した際も
  // 上部・右端の数値ラベルが棒と絶対に重ならないよう余白（padding）と描画座標を自動補正 (v296)
  const MIN_VERT_BAR_TOP_PAD_PX = 24;
  const MIN_HORIZ_BAR_RIGHT_PAD_PX = 40;

  function ensureBarChartHeadroomPadding(optionsObj, isHorizBar) {
    if (!isPlainJsObject(optionsObj)) return false;
    let changed = false;
    if (!optionsObj.layout || typeof optionsObj.layout !== 'object') {
      optionsObj.layout = {};
      changed = true;
    }
    const rawPad = optionsObj.layout.padding;
    let padObj;
    if (typeof rawPad === 'number' && Number.isFinite(rawPad)) {
      padObj = { top: rawPad, right: rawPad, bottom: rawPad, left: rawPad };
      optionsObj.layout.padding = padObj;
      changed = true;
    } else if (rawPad && typeof rawPad === 'object' && !Array.isArray(rawPad)) {
      padObj = rawPad;
    } else {
      padObj = { top: 0, right: 0, bottom: 0, left: 0 };
      optionsObj.layout.padding = padObj;
      changed = true;
    }

    if (isHorizBar) {
      const curR = Number(padObj.right) || 0;
      if (curR < MIN_HORIZ_BAR_RIGHT_PAD_PX) {
        padObj.right = MIN_HORIZ_BAR_RIGHT_PAD_PX;
        changed = true;
      }
    } else {
      const curT = Number(padObj.top) || 0;
      if (curT < MIN_VERT_BAR_TOP_PAD_PX) {
        padObj.top = MIN_VERT_BAR_TOP_PAD_PX;
        changed = true;
      }
    }
    return changed;
  }

  function collectVisibleBarTipBounds(chart, isHoriz) {
    const out = [];
    if (!chart || !chart.data || !Array.isArray(chart.data.datasets)) return out;
    const buckets = new Map();
    chart.data.datasets.forEach((ds, dsIdx) => {
      const meta = chart.getDatasetMeta(dsIdx);
      if (!meta || meta.hidden || !chart.isDatasetVisible(dsIdx)) return;
      const mType = meta.type || (ds && ds.type) || (chart.config && chart.config.type);
      if (mType !== 'bar' || !Array.isArray(meta.data)) return;
      const scalesCfg = (chart.options && chart.options.scales) || {};
      const isStacked = Boolean((scalesCfg.x && scalesCfg.x.stacked) || (scalesCfg.y && scalesCfg.y.stacked));

      meta.data.forEach((barEl, dIdx) => {
        if (!barEl) return;
        if (!isHoriz) {
          if (!Number.isFinite(barEl.x) || !Number.isFinite(barEl.y) || !Number.isFinite(barEl.base)) return;
          const h = Math.abs(barEl.base - barEl.y);
          if (h < 0.5) return;
          const key = isStacked ? `${dIdx}__${Math.round(barEl.x)}` : `${dIdx}__${dsIdx}`;
          const topY = Math.min(barEl.y, barEl.base);
          const botY = Math.max(barEl.y, barEl.base);
          const w = Number.isFinite(barEl.width) && barEl.width > 0 ? barEl.width : 18;
          const prev = buckets.get(key);
          if (!prev) {
            buckets.set(key, { x: barEl.x, topY, botY, width: w });
          } else {
            prev.topY = Math.min(prev.topY, topY);
            prev.botY = Math.max(prev.botY, botY);
            prev.width = Math.max(prev.width, w);
          }
        } else {
          if (!Number.isFinite(barEl.y) || !Number.isFinite(barEl.x) || !Number.isFinite(barEl.base)) return;
          const w = Math.abs(barEl.x - barEl.base);
          if (w < 0.5) return;
          const key = isStacked ? `${dIdx}__${Math.round(barEl.y)}` : `${dIdx}__${dsIdx}`;
          const leftX = Math.min(barEl.x, barEl.base);
          const rightX = Math.max(barEl.x, barEl.base);
          const h = Number.isFinite(barEl.height) && barEl.height > 0 ? barEl.height : 14;
          const prev = buckets.get(key);
          if (!prev) {
            buckets.set(key, { y: barEl.y, leftX, rightX, height: h });
          } else {
            prev.leftX = Math.min(prev.leftX, leftX);
            prev.rightX = Math.max(prev.rightX, rightX);
            prev.height = Math.max(prev.height, h);
          }
        }
      });
    });
    buckets.forEach(v => out.push(v));
    return out;
  }

  function isLightOrWhiteCanvasFill(styleVal) {
    if (typeof styleVal !== 'string') return false;
    const rgba = parseCssColorToRgba(styleVal);
    if (!rgba) return false;
    const [, , lum] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    return lum >= 0.78;
  }

  function resolveLightModeBarTopTextHex() {
    const dm = getCurrentChartDesignMode();
    if (dm === '2') return '#17181c';
    if (dm === '4') return '#3b2c32';
    if (dm === '3') return '#1c1533';
    return '#1e293b';
  }

  function resolveInteriorDarkBarTextHex() {
    const dm = getCurrentChartDesignMode();
    if (dm === '2') return '#14161a';
    if (dm === '4') return '#34242b';
    if (dm === '3') return '#19122e';
    return '#182232';
  }

  function computeCssColorRelativeLuminance(cssCol) {
    if (typeof cssCol !== 'string' || !cssCol) return null;
    const rgba = parseCssColorToRgba(cssCol);
    if (!rgba) return null;
    const lin = (c) => {
      const s = Math.max(0, Math.min(255, c)) / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(rgba[0]) + 0.7152 * lin(rgba[1]) + 0.0722 * lin(rgba[2]);
  }

  function collectVisibleBarSegmentRects(chart, isHoriz) {
    const segs = [];
    if (!chart || !chart.data || !Array.isArray(chart.data.datasets)) return segs;
    chart.data.datasets.forEach((ds, dsIdx) => {
      const meta = chart.getDatasetMeta(dsIdx);
      if (!meta || meta.hidden || !chart.isDatasetVisible(dsIdx)) return;
      const mType = meta.type || (ds && ds.type) || (chart.config && chart.config.type);
      if (mType !== 'bar' || !Array.isArray(meta.data)) return;

      meta.data.forEach((barEl, dIdx) => {
        if (!barEl) return;
        let left, right, top, bottom;
        if (!isHoriz) {
          if (!Number.isFinite(barEl.x) || !Number.isFinite(barEl.y) || !Number.isFinite(barEl.base)) return;
          const h = Math.abs(barEl.base - barEl.y);
          if (h < 1) return;
          const w = Number.isFinite(barEl.width) && barEl.width > 0 ? barEl.width : 18;
          left = barEl.x - w * 0.62;
          right = barEl.x + w * 0.62;
          top = Math.min(barEl.y, barEl.base);
          bottom = Math.max(barEl.y, barEl.base);
        } else {
          if (!Number.isFinite(barEl.y) || !Number.isFinite(barEl.x) || !Number.isFinite(barEl.base)) return;
          const w = Math.abs(barEl.x - barEl.base);
          if (w < 1) return;
          const h = Number.isFinite(barEl.height) && barEl.height > 0 ? barEl.height : 14;
          left = Math.min(barEl.x, barEl.base);
          right = Math.max(barEl.x, barEl.base);
          top = barEl.y - h * 0.62;
          bottom = barEl.y + h * 0.62;
        }
        let fillCol = (barEl.options && typeof barEl.options.backgroundColor === 'string')
          ? barEl.options.backgroundColor
          : '';
        if (!fillCol && ds) {
          if (Array.isArray(ds.backgroundColor) && typeof ds.backgroundColor[dIdx] === 'string') {
            fillCol = ds.backgroundColor[dIdx];
          } else if (typeof ds.backgroundColor === 'string') {
            fillCol = ds.backgroundColor;
          }
        }
        segs.push({ left, right, top, bottom, fillCol });
      });
    });
    return segs;
  }

  function wrapBarValueLabelPluginForClearance(pluginObj) {
    if (!pluginObj || typeof pluginObj !== 'object' || pluginObj.__v310BarClearanceHooked) return;
    if (pluginObj.id === CRISP_BAR_PIXEL_SNAP_PLUGIN.id) return;
    const pid = String(pluginObj.id || '').toLowerCase();
    if (/^(?:legend|title|subtitle|tooltip|filler|decimation|colors)$/.test(pid)) return;
    if (typeof pluginObj.afterDatasetsDraw !== 'function' && typeof pluginObj.afterDraw !== 'function') return;

    pluginObj.__v310BarClearanceHooked = true;

    ['afterDatasetsDraw', 'afterDraw'].forEach(hookName => {
      if (typeof pluginObj[hookName] !== 'function') return;
      const origHook = pluginObj[hookName];
      pluginObj[hookName] = function (chart) {
        if (chart && chart.__v335BarClipActive && chart.ctx) {
          try { chart.ctx.restore(); } catch (e) {}
          chart.__v335BarClipActive = false;
        }
        if (!chart || !chart.ctx || !chart.data || !Array.isArray(chart.data.datasets)) {
          return origHook.apply(this, arguments);
        }
        const cTp = String((chart.config && chart.config.type) || '').toLowerCase();
        if (cTp === 'doughnut' || cTp === 'pie' || cTp === 'radar') {
          return origHook.apply(this, arguments);
        }
        const hasBarDs = cTp === 'bar' || chart.data.datasets.some(d => d && d.type === 'bar');
        if (!hasBarDs) {
          return origHook.apply(this, arguments);
        }

        const isHoriz = Boolean(chart.options && chart.options.indexAxis === 'y');
        const tipBounds = collectVisibleBarTipBounds(chart, isHoriz);
        if (!tipBounds.length) {
          return origHook.apply(this, arguments);
        }
        const segRects = collectVisibleBarSegmentRects(chart, isHoriz);

        const dmNow = getCurrentChartDesignMode();
        const isDkNow = typeof isDarkMode === 'function' && isDarkMode();
        const lightTopInk = resolveLightModeBarTopTextHex();
        const interiorDarkInk = resolveInteriorDarkBarTextHex();
        // 棒の内部テキストで濃色文字へ切り替える相対輝度しきい値（明度が高めの棒・淡色セグメントで白文字が埋もれるのを解消）
        const lumDarkInkThreshold = (dmNow === '2' || dmNow === '4') ? 0.24 : (dmNow === '3' ? 0.56 : 0.31);

        const areaTop = (chart.chartArea && Number.isFinite(chart.chartArea.top)) ? chart.chartArea.top : 24;
        const areaRight = (chart.chartArea && Number.isFinite(chart.chartArea.right)) ? chart.chartArea.right : ((Number(chart.width) || 600) - 24);
        const drawnAboveBarKeys = new Set();

        const ctx = chart.ctx;
        const origFillText = ctx.fillText;
        const origStrokeText = typeof ctx.strokeText === 'function' ? ctx.strokeText : null;

        const findInteriorBarColorAt = (cx, cy) => {
          for (let i = segRects.length - 1; i >= 0; i--) {
            const sr = segRects[i];
            if (cx >= sr.left - 2 && cx <= sr.right + 2 && cy >= sr.top - 1.5 && cy <= sr.bottom + 1.5) {
              return sr.fillCol || '';
            }
          }
          return '';
        };

        const computeAdjustedBarLabelPlacement = (txt, px, py) => {
          const str = String(txt == null ? '' : txt).trim();
          if (!str || !/^[+-]?[\d,.]+(?:\s*[%h回本件曲枠作])?$/i.test(str) || !Number.isFinite(px) || !Number.isFinite(py)) {
            return { adjX: px, adjY: py, isOutsideTip: false, interiorInk: '', slotKey: '' };
          }
          const mPx = String(ctx.font || '').match(/(\d+(?:\.\d+)?)px/);
          const fontPx = mPx ? Number(mPx[1]) : 11;
          const curIsWhiteFill = isLightOrWhiteCanvasFill(ctx.fillStyle);

          const bl = String(ctx.textBaseline || 'alphabetic').toLowerCase();
          let bottomOffset = 0;
          let topOffset = fontPx;
          if (bl === 'bottom' || bl === 'ideographic') {
            bottomOffset = 0;
            topOffset = fontPx * 0.96;
          } else if (bl === 'middle') {
            bottomOffset = fontPx * 0.48;
            topOffset = fontPx * 0.48;
          } else if (bl === 'top' || bl === 'hanging') {
            bottomOffset = fontPx * 0.96;
            topOffset = 0;
          } else {
            bottomOffset = fontPx * 0.12;
            topOffset = fontPx * 0.86;
          }
          const glyphTopY = py - topOffset;
          const glyphBottomY = py + bottomOffset;
          const glyphMidY = (glyphTopY + glyphBottomY) / 2;

          if (!isHoriz) {
            let bestCol = null;
            let bestDist = Infinity;
            for (let i = 0; i < tipBounds.length; i++) {
              const col = tipBounds[i];
              const dx = Math.abs(px - col.x);
              const tolX = Math.max(12, col.width * 0.65);
              if (dx <= tolX && dx < bestDist) {
                bestDist = dx;
                bestCol = col;
              }
            }
            if (!bestCol) return { adjX: px, adjY: py, isOutsideTip: false, interiorInk: '', slotKey: '' };

            const slotKey = `v_${Math.round(bestCol.x)}`;
            const naturallyAbove = glyphMidY <= bestCol.topY + 1.5;
            const barAtCeiling = bestCol.topY <= areaTop + 6;
            const clampedFromCeiling =
              barAtCeiling &&
              !drawnAboveBarKeys.has(slotKey) &&
              glyphTopY <= bestCol.topY + 12 &&
              (!curIsWhiteFill || bestCol.topY <= areaTop + 2);

            if (naturallyAbove || clampedFromCeiling) {
              let adjY = py;
              const wantMaxBottomY = bestCol.topY - 5.5;
              if (glyphBottomY > wantMaxBottomY) {
                const shiftedY = py - (glyphBottomY - wantMaxBottomY);
                const minCanvasSafeY = topOffset + 1.5;
                adjY = Math.max(minCanvasSafeY, shiftedY);
              }
              return { adjX: px, adjY, isOutsideTip: true, interiorInk: '', slotKey };
            }

            // 棒の内部に描画される数値ラベル：デザイン1・デザイン4はLight/Darkどちらも常に白文字（#ffffff）、デザイン2・3は背後セグメント輝度に応じて自動切替 (v317)
            const hitBg = findInteriorBarColorAt(px, glyphMidY);
            if (dmNow === '1' || dmNow === '4' || (dmNow === '3' && !isCategorizedBarChartForDesign2(chart))) {
              const isInsideBarCol = Boolean(hitBg) || (glyphMidY > bestCol.topY + 1.5 && glyphMidY <= bestCol.botY + 2);
              return { adjX: px, adjY: py, isOutsideTip: false, interiorInk: isInsideBarCol ? '#ffffff' : '', slotKey: '' };
            }
            let interiorInk = '';
            if (hitBg) {
              const lum = computeCssColorRelativeLuminance(hitBg);
              if (lum !== null) {
                interiorInk = lum >= lumDarkInkThreshold ? interiorDarkInk : '#ffffff';
              }
            }
            return { adjX: px, adjY: py, isOutsideTip: false, interiorInk, slotKey: '' };
          }

          // 横棒グラフ
          let bestRow = null;
          let bestDistY = Infinity;
          for (let i = 0; i < tipBounds.length; i++) {
            const row = tipBounds[i];
            const dy = Math.abs(py - row.y);
            const tolY = Math.max(10, row.height * 0.65);
            if (dy <= tolY && dy < bestDistY) {
              bestDistY = dy;
              bestRow = row;
            }
          }
          if (!bestRow) return { adjX: px, adjY: py, isOutsideTip: false, interiorInk: '', slotKey: '' };

          const tw = (typeof ctx.measureText === 'function' ? ctx.measureText(str).width : str.length * fontPx * 0.6) || 0;
          const al = String(ctx.textAlign || 'start').toLowerCase();
          let leftOffset = 0;
          let rightOffset = tw;
          if (al === 'center') {
            leftOffset = -tw / 2;
            rightOffset = tw / 2;
          } else if (al === 'right' || al === 'end') {
            leftOffset = -tw;
            rightOffset = 0;
          }
          const glyphLeftX = px + leftOffset;
          const glyphMidX = glyphLeftX + tw / 2;
          const slotKey = `h_${Math.round(bestRow.y)}`;

          const naturallyRight = glyphMidX >= bestRow.rightX - 1.5;
          const barAtRightEdge = bestRow.rightX >= areaRight - 6;
          const clampedFromRight =
            barAtRightEdge &&
            !drawnAboveBarKeys.has(slotKey) &&
            glyphLeftX >= bestRow.rightX - (tw + 12) &&
            (!curIsWhiteFill || bestRow.rightX >= areaRight - 2);

          if (naturallyRight || clampedFromRight) {
            let adjX = px;
            const wantMinLeftX = bestRow.rightX + 5.5;
            if (glyphLeftX < wantMinLeftX) {
              const shiftedX = px + (wantMinLeftX - glyphLeftX);
              const cvCssW = Number(chart.width) || 9999;
              const maxCanvasSafeX = Math.max(wantMinLeftX, cvCssW - rightOffset - 2);
              adjX = Math.min(maxCanvasSafeX, shiftedX);
            }
            return { adjX, adjY: py, isOutsideTip: true, interiorInk: '', slotKey };
          }

          const hitBgH = findInteriorBarColorAt(glyphMidX, glyphMidY);
          if (dmNow === '1' || dmNow === '4') {
            const isInsideBarRow = Boolean(hitBgH) || (glyphMidX < bestRow.rightX - 1.5 && glyphMidX >= bestRow.leftX - 2);
            return { adjX: px, adjY: py, isOutsideTip: false, interiorInk: isInsideBarRow ? '#ffffff' : '', slotKey: '' };
          }
          let interiorInkH = '';
          if (hitBgH) {
            const lumH = computeCssColorRelativeLuminance(hitBgH);
            if (lumH !== null) {
              interiorInkH = lumH >= lumDarkInkThreshold ? interiorDarkInk : '#ffffff';
            }
          }
          return { adjX: px, adjY: py, isOutsideTip: false, interiorInk: interiorInkH, slotKey: '' };
        };

        if (origStrokeText) {
          ctx.strokeText = function (txt, px, py, maxW) {
            try {
              const info = computeAdjustedBarLabelPlacement(txt, px, py);
              if (info.isOutsideTip) {
                if (!isDkNow) return;
                return maxW !== undefined
                  ? origStrokeText.call(this, txt, info.adjX, info.adjY, maxW)
                  : origStrokeText.call(this, txt, info.adjX, info.adjY);
              }
              // 明るい棒の内部で濃色文字を描く際、縁取り（strokeText）が残ると文字が滲むため抑止
              if (info.interiorInk && info.interiorInk !== '#ffffff') {
                return;
              }
            } catch (e) {}
            return maxW !== undefined
              ? origStrokeText.call(this, txt, px, py, maxW)
              : origStrokeText.call(this, txt, px, py);
          };
        }

        ctx.fillText = function (txt, px, py, maxW) {
          try {
            const info = computeAdjustedBarLabelPlacement(txt, px, py);
            if (info.isOutsideTip) {
              const dedupToken = `${info.slotKey}__${String(txt == null ? '' : txt).trim()}`;
              if (drawnAboveBarKeys.has(dedupToken)) {
                return;
              }
              drawnAboveBarKeys.add(info.slotKey);
              drawnAboveBarKeys.add(dedupToken);

              const prevFill = ctx.fillStyle;
              const prevShadowCol = ctx.shadowColor;
              const prevShadowBlur = ctx.shadowBlur;
              if (!isDkNow) {
                ctx.fillStyle = lightTopInk;
                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;
              } else if (!isLightOrWhiteCanvasFill(ctx.fillStyle)) {
                ctx.fillStyle = dmNow === '2' ? '#e5e7eb' : (dmNow === '4' ? '#f6ecf0' : '#f1f5f9');
              }
              try {
                return maxW !== undefined
                  ? origFillText.call(this, txt, info.adjX, info.adjY, maxW)
                  : origFillText.call(this, txt, info.adjX, info.adjY);
              } finally {
                ctx.fillStyle = prevFill;
                ctx.shadowColor = prevShadowCol;
                ctx.shadowBlur = prevShadowBlur;
              }
            }

            if (info.interiorInk) {
              const prevFill = ctx.fillStyle;
              const prevShadowCol = ctx.shadowColor;
              const prevShadowBlur = ctx.shadowBlur;
              ctx.fillStyle = info.interiorInk;
              if (info.interiorInk !== '#ffffff') {
                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;
              }
              try {
                return maxW !== undefined
                  ? origFillText.call(this, txt, px, py, maxW)
                  : origFillText.call(this, txt, px, py);
              } finally {
                ctx.fillStyle = prevFill;
                ctx.shadowColor = prevShadowCol;
                ctx.shadowBlur = prevShadowBlur;
              }
            }
          } catch (e) {}
          return maxW !== undefined
            ? origFillText.call(this, txt, px, py, maxW)
            : origFillText.call(this, txt, px, py);
        };

        try {
          return origHook.apply(this, arguments);
        } finally {
          ctx.fillText = origFillText;
          if (origStrokeText) ctx.strokeText = origStrokeText;
        }
      };
    });
  }

  try {
    if (typeof Chart !== 'undefined' && Chart && Chart.registry && Chart.registry.plugins && Chart.registry.plugins.items) {
      Object.values(Chart.registry.plugins.items).forEach(wrapBarValueLabelPluginForClearance);
    }
  } catch (e) {}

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

          const dModeCfg = getCurrentChartDesignMode();
          const darkNow = typeof isDarkMode === 'function' && isDarkMode();
          const isDoughnutOrPieEarly = config.type === 'doughnut' || config.type === 'pie';
          const targetCvEl = (typeof document !== 'undefined' && canvasId) ? document.getElementById(canvasId) : null;
          const chartBgGapHex = resolveCanvasEffectiveBgColor(targetCvEl, darkNow);
          const hasLineDs = config.type === 'line' || datasets.some(ds => ds && ds.type === 'line');
          const isOvMonthlyChart = OV_MONTHLY_IDS_SET.has(canvasId);

          if ((isBarChart || hasLineDs) && config.type !== 'radar' && config.options && config.options.scales) {
            const quietGridCol = dModeCfg === '4'
              ? (darkNow ? 'rgba(232, 175, 204, 0.14)' : 'rgba(226, 186, 202, 0.38)')
              : (dModeCfg === '2'
                  ? (darkNow ? 'rgba(255, 255, 255, 0.065)' : 'rgba(17, 19, 23, 0.06)')
                  : (dModeCfg === '3' ? (darkNow ? 'rgba(164, 167, 227, 0.15)' : 'rgba(37, 45, 92, 0.13)') : (darkNow ? 'rgba(226, 232, 240, 0.068)' : 'rgba(15, 23, 42, 0.058)')));
            const dashInit = dModeCfg === '4' ? [3, 3] : (dModeCfg === '3' ? [4, 4] : []);
            Object.values(config.options.scales).forEach(sc => {
              if (!sc) return;
              sc.border = { ...(sc.border || {}), dash: dashInit };
              if (sc.grid && sc.grid.display !== false) {
                sc.grid.color = quietGridCol;
                sc.grid.borderDash = dashInit;
              }
              if (dModeCfg === '4' && sc.ticks) {
                sc.ticks.color = darkNow ? '#d9c8d2' : '#7d6873';
              }
            });
          }

          if (isBarChart) {
            config.options = config.options || {};
            ensureBarChartHeadroomPadding(config.options, Boolean(config.options.indexAxis === 'y'));
          }

          if (isBarChart || hasLineDs || isDoughnutOrPieEarly) {
            config.plugins = (Array.isArray(config.plugins) ? config.plugins : []).map(pl => {
              if (!pl || typeof pl !== 'object' || pl.__v324LegendGuardWrapped) return pl;
              const pid = String(pl.id || '');
              if (/legend/i.test(pid) && pid !== 'legend') {
                pl.__v324LegendGuardWrapped = true;
                ['beforeDraw', 'afterDraw', 'afterUpdate'].forEach(hk => {
                  if (typeof pl[hk] === 'function') {
                    const origHk = pl[hk];
                    pl[hk] = function () {
                      if (getCurrentChartDesignMode() !== '1') return;
                      return origHk.apply(this, arguments);
                    };
                  }
                });
              }
              return pl;
            });
            if (isDoughnutOrPieEarly) {
              config.plugins.forEach(wrapDoughnutCenterPluginForDesign4);
            }
            if (isBarChart) {
              config.plugins.forEach(wrapBarValueLabelPluginForClearance);
              if (typeof Chart !== 'undefined' && Chart && Chart.registry && Chart.registry.plugins && Chart.registry.plugins.items) {
                Object.values(Chart.registry.plugins.items).forEach(wrapBarValueLabelPluginForClearance);
              }
            }
            if (!config.plugins.some(p => p && p.id === CRISP_BAR_PIXEL_SNAP_PLUGIN.id)) {
              config.plugins.unshift(CRISP_BAR_PIXEL_SNAP_PLUGIN);
            }
          }

          const isHorizBar = !!(config.options && config.options.indexAxis === 'y');
          const catPct = dModeCfg === '2' ? 0.72 : (dModeCfg === '3' ? 0.80 : 0.78);
          const barPct = dModeCfg === '2' ? 0.82 : (dModeCfg === '3' ? 0.88 : 0.86);
          const maxBarW = dModeCfg === '2' ? 38 : (dModeCfg === '3' ? 46 : 44);

          if (isStackedBar) {
            datasets.forEach(ds => {
              if (!ds || (ds.type && ds.type !== 'bar')) return;
              ds.borderWidth = 0;
              ds.inflateAmount = 0;
              ds.borderSkipped = false;
              ds.borderRadius = stackedTopCapOnlyRadius;
              if (!isHorizBar) {
                ds.categoryPercentage = catPct;
                ds.barPercentage = barPct;
                if (!ds.maxBarThickness) ds.maxBarThickness = maxBarW;
              }
            });
          } else if (isBarChart) {
            const barDsCount = datasets.filter(d => d && (!d.type || d.type === 'bar')).length;
            datasets.forEach(ds => {
              if (!ds || (ds.type && ds.type !== 'bar')) return;
              ds.borderSkipped = false;
              ds.borderRadius = stackedTopCapOnlyRadius;
              ds.borderWidth = 0;
              if (!isHorizBar) {
                ds.categoryPercentage = catPct;
                ds.barPercentage = barPct;
                if (!ds.maxBarThickness) ds.maxBarThickness = maxBarW;
              }
            });
          }

          if (hasLineDs && config.type !== 'radar') {
            const isCumOv = isOvMonthlyChart && isCumulativeOverviewActive();
            const targetYearsSet = getSelectedTargetYearSetForCharts();

            config.options = config.options || {};
            config.options.elements = config.options.elements || {};
            config.options.elements.line = {
              ...(config.options.elements.line || {}),
              tension: 0
            };

            datasets.forEach(ds => {
              if (!ds || ds.type === 'radar' || (ds.type !== 'line' && config.type !== 'line')) return;
              const ym = String(ds.label || '').match(/(20\d{2})/);
              const yrNum = ym ? Number(ym[1]) : null;
              const isSolidTarget = Boolean(isCumOv && yrNum !== null && targetYearsSet.has(yrNum));
              ds.__v257IsSolidTargetLine = isSolidTarget;

              if (isOvMonthlyChart && yrNum !== null) {
                const baseD1Hex = resolveDistinctComparisonYearHex(yrNum, isSolidTarget, darkNow, '1');
                const activeHex = resolveDistinctComparisonYearHex(yrNum, isSolidTarget, darkNow, dModeCfg);
                ds.__v277OrigLineBorder = baseD1Hex;
                ds.borderColor = activeHex;
                ds.backgroundColor = activeHex;
                ds.__v226LockedBorder = baseD1Hex;
                ds.__v230LockedPointBg = activeHex;
              }

              const lineHex = (typeof ds.borderColor === 'string' && ds.borderColor) || '#6366f1';
              ds.tension = 0;
              ds.cubicInterpolationMode = 'default';
              ds.stepped = false;
              ds.borderDash = isSolidTarget ? [] : [3, 3];
              ds.borderCapStyle = isSolidTarget ? 'round' : 'butt';
              ds.borderWidth = isSolidTarget ? 2.5 : 1.85;
              ds.fill = false;

              // すべての線グラフのマークを白枠なしのソリッドな「●（circle）」に完全統一
              ds.pointStyle = 'circle';
              ds.pointRadius = isSolidTarget ? 3.3 : 2.8;
              ds.pointHoverRadius = isSolidTarget ? 5.0 : 4.5;
              ds.pointBackgroundColor = lineHex;
              ds.pointHoverBackgroundColor = lineHex;
              ds.pointBorderColor = 'transparent';
              ds.pointHoverBorderColor = 'transparent';
              ds.pointBorderWidth = 0;
              ds.pointHoverBorderWidth = 0;
            });

          }

          // プレーンな config オブジェクトに対してのみデザイン1・2・3別の凡例・ツールチップ設定を一括適用（ResolverProxy 汚染ゼロ）
          applyUnifiedTasteToPlainConfig(config, canvasId);

          const isDoughnutOrPie = isDoughnutOrPieEarly;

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
          const dsLabelsList = datasets
            .filter(ds => ds && ds.type !== 'line')
            .map(ds => String(ds.label || '').trim())
            .filter(Boolean);
          const isPrimaryStreamDurBar = (canvasId === 'chartStreamMonthly' || canvasId === 'chartStreamHoursMonthly');
          const durationDsColorMap = (
            isPrimaryStreamDurBar ||
            canvasId === 'chartOvStreams' ||
            canvasId === 'chartStyleYearlyTrend' ||
            canvasId === 'chartStyleComparePair'
          ) ? buildDurationColorMapAndCache(dsLabelsList, darkNow, isPrimaryStreamDurBar) : null;
          const durationCatColorMap = (canvasId === 'chartStreamCat' && labels.length >= 1 && !isPlaceholderChartLabels(labels))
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
              ds.borderRadius = unifiedArcCornerRadius;
              if (isPlaceholderRing) ds.borderWidth = 0;
              else applySubtleBgDoughnutGap(ds, chartBgGapHex);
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
            applySubtleBgDoughnutGap(ds, chartBgGapHex);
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
            applySubtleBgDoughnutGap(ds, chartBgGapHex);
            syncLegendContainerWithChart('legendStreamCat', labels, ds.backgroundColor);
          } else if (durationDsColorMap) {
            datasets.forEach(ds => {
              if (!ds || ds.type === 'line') return;
              const lbl = String(ds.label || '').trim();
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
            applySubtleBgDoughnutGap(ds, chartBgGapHex);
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

          const isDoughnutInst = !!(config && (config.type === 'doughnut' || config.type === 'pie'));
          const isEmptyRingInst = isDoughnutInst && isPlaceholderChartLabels((config.data && config.data.labels) || []);

          realChartInst.data.datasets.forEach((ds, idx) => {
            const srcDs = (config && config.data && Array.isArray(config.data.datasets)) ? config.data.datasets[idx] : null;
            if (ds && config && config.type !== 'radar' && (ds.type === 'line' || (config.type === 'line' && ds.type !== 'bar'))) {
              const isSolidTarget = Boolean((ds && ds.__v257IsSolidTargetLine) || (srcDs && srcDs.__v257IsSolidTargetLine));
              ds.__v257IsSolidTargetLine = isSolidTarget;
              if (ds.tension !== 0) { ds.tension = 0; restoredAny = true; }
              if (ds.cubicInterpolationMode !== 'default') { ds.cubicInterpolationMode = 'default'; restoredAny = true; }
              const wantDash = isSolidTarget ? [] : [3, 3];
              if (JSON.stringify(ds.borderDash || []) !== JSON.stringify(wantDash)) { ds.borderDash = wantDash; restoredAny = true; }
              const wantCap = isSolidTarget ? 'round' : 'butt';
              if (ds.borderCapStyle !== wantCap) { ds.borderCapStyle = wantCap; restoredAny = true; }
              if (ds.fill !== false) { ds.fill = false; restoredAny = true; }
              if (ds.pointStyle !== 'circle') { ds.pointStyle = 'circle'; restoredAny = true; }
              if (ds.pointBorderWidth !== 0) { ds.pointBorderWidth = 0; ds.pointBorderColor = 'transparent'; restoredAny = true; }
              const lockedLineCol = (ds && ds.__v226LockedBorder) || (srcDs && srcDs.__v226LockedBorder);
              if (typeof lockedLineCol === 'string' && lockedLineCol) {
                if (ds.borderColor !== lockedLineCol) { ds.borderColor = lockedLineCol; restoredAny = true; }
                if (ds.pointBackgroundColor !== lockedLineCol) { ds.pointBackgroundColor = lockedLineCol; ds.pointHoverBackgroundColor = lockedLineCol; restoredAny = true; }
              }
            }

            if (isDoughnutInst) {
              if (ds.borderWidth !== 0 || ds.borderColor !== 'transparent') {
                ds.borderWidth = 0;
                ds.hoverBorderWidth = 0;
                ds.borderColor = 'transparent';
                ds.hoverBorderColor = 'transparent';
                restoredAny = true;
              }
            }

            const lockedBg = (ds && ds.__v226LockedBg) || (srcDs && srcDs.__v226LockedBg);
            const lockedBorder = isDoughnutInst
              ? 'transparent'
              : ((ds && ds.__v226LockedBorder) || (srcDs && srcDs.__v226LockedBorder));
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
            } else if (lockedBorder === undefined && !isDoughnutInst && !Array.isArray(lockedBg) && typeof lockedBg === 'string' && config.type !== 'radar' && ds.borderColor !== lockedBg) {
              ds.borderColor = lockedBg;
              restoredAny = true;
            }
            if (lockedPointBg !== undefined && ds.pointBackgroundColor !== lockedPointBg) {
              ds.pointBackgroundColor = lockedPointBg;
              restoredAny = true;
            }
            const wantZeroBorder = isEmptyRingInst ||
              (!isDoughnutInst && ds && ds.type !== 'line' && config && config.options && config.options.scales &&
                ((config.options.scales.x && config.options.scales.x.stacked) || (config.options.scales.y && config.options.scales.y.stacked)));
            if (wantZeroBorder && ds.borderWidth !== 0) {
              ds.borderWidth = 0;
              restoredAny = true;
            }
          });
          const instType = String((realChartInst.config && realChartInst.config.type) || (config && config.type) || '').toLowerCase();
          realChartInst.data.datasets.forEach(ds => {
            if (!ds) return;
            if (instType === 'doughnut' || instType === 'pie') {
              if (ds.borderRadius !== unifiedArcCornerRadius) {
                ds.borderRadius = unifiedArcCornerRadius;
                restoredAny = true;
              }
            } else if (instType !== 'radar' && (!ds.type || ds.type === 'bar') && instType !== 'line') {
              if (ds.borderRadius !== stackedTopCapOnlyRadius || ds.borderSkipped !== false) {
                ds.borderSkipped = false;
                ds.borderRadius = stackedTopCapOnlyRadius;
                restoredAny = true;
              }
            }
          });
          if ((instType === 'doughnut' || instType === 'pie') && realChartInst.config && Array.isArray(realChartInst.config.plugins)) {
            realChartInst.config.plugins.forEach(wrapDoughnutCenterPluginForDesign4);
          }
          const instHasBar = instType === 'bar' || realChartInst.data.datasets.some(d => d && d.type === 'bar');
          if (instHasBar && instType !== 'doughnut' && instType !== 'pie' && instType !== 'radar') {
            if (realChartInst.config && Array.isArray(realChartInst.config.plugins)) {
              realChartInst.config.plugins.forEach(wrapBarValueLabelPluginForClearance);
            }
            const rawInstOpts = getRawChartOptions(realChartInst);
            if (rawInstOpts && ensureBarChartHeadroomPadding(rawInstOpts, Boolean(rawInstOpts.indexAxis === 'y'))) {
              if (realChartInst.config && typeof realChartInst.config.clearCache === 'function') {
                try { realChartInst.config.clearCache(); } catch (e) {}
              }
              restoredAny = true;
            }
          }
          if (syncLiveChartInstanceColorsAndLegendForDesign(realChartInst, canvasId)) {
            restoredAny = true;
          }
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
    if ((chartInstances.streamMonthly || chartInstances.streamHoursMonthly || chartInstances.streamCat) && typeof window.renderStreamingSection === 'function') {
      try { window.renderStreamingSection(); } catch (e) {}
    }
    if ((chartInstances.ovStreams || chartInstances.ovFull) && typeof window.renderOverviewSection === 'function') {
      try { window.renderOverviewSection(); } catch (e) {}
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
    'Live', 'Online Live', 'リリイベ', 'ファンミ', '特典会', 'その他'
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

    evState.thumbOnly = false;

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

    evState.thumbOnly = false;
    const thumbScoped = typeScoped;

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
          const rawNote = e.note ? cleanSingleLineField(e.note) : '';
          const normNote = rawNote.normalize('NFKC').trim().toLowerCase();
          const normTp = tp.normalize('NFKC').trim().toLowerCase();
          const normTitle = cleanTitle.normalize('NFKC').trim().toLowerCase();
          const nonDupNote = (rawNote && normNote !== normTp && normNote !== normTitle) ? rawNote : '';
          const subText = [
            partners.length ? `共演: ${partners.join(', ')}` : '',
            nonDupNote
          ].filter(Boolean).join(' · ');

          return `<div onclick="openSingleEventModal('${uid}')" class="group mv-gallery-card cursor-pointer transition ${isExcl ? 'opacity-55' : ''}">
            <div class="relative aspect-video bg-slate-100 overflow-hidden">
              ${thumbSrc
                ? `<img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(cleanTitle)}" loading="lazy" style="${posStyle}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" />
                   <div class="hidden w-full h-full flex items-center justify-center mv-thumb-fallback select-none"><span class="text-base opacity-35">★</span></div>`
                : `<div class="w-full h-full flex items-center justify-center mv-thumb-fallback select-none"><span class="text-base opacity-35">★</span></div>`}
              <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 text-[9.5px] font-bold text-white shadow-xs" style="background-color:${tpCol};">${escapeHtml(tp)}</span>
              <span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 bg-slate-900/75 text-white font-mono text-[9.5px] font-bold">${escapeHtml(e.dateStr || '')}${dowStr ? ` (${dowStr})` : ''}</span>
              ${linked.length > 0
                ? `<button type="button" onclick="event.stopPropagation(); openEventSetlistModal('${safeDateJs}', '${safeTitleJs}')" class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-[2px] bg-pink-600/90 hover:bg-pink-500 text-white text-[9.5px] font-bold shadow-xs cursor-pointer transition" title="当日のセットリストを開く">Setlist (${linked.length}) ›</button>`
                : ''}
            </div>
            <div>
              <div class="log-title-clamp font-bold text-xs text-slate-800 group-hover:text-purple-700" title="${escapeHtml(cleanTitle)}">${isExcl ? renderExcludedTitleHtml(cleanTitle, true, '回数除外') : escapeHtml(cleanTitle)}</div>
              ${subText ? `<div class="mt-0.5 text-[10px] text-slate-400 truncate">${escapeHtml(subText)}</div>` : ''}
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
          ${(() => {
            const rn = e.note ? cleanSingleLineField(e.note) : '';
            const nn = rn.normalize('NFKC').trim().toLowerCase();
            return (rn && nn !== tp.normalize('NFKC').trim().toLowerCase() && nn !== cleanTitle.normalize('NFKC').trim().toLowerCase())
              ? `<div class="text-[10px] text-slate-400 mt-0.5 truncate max-w-xl">${escapeHtml(rn)}</div>`
              : '';
          })()}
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
    evState.thumbOnly = false;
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
// ツイキャス公開・パスワード付（鍵）・非公開 ステータス判定 ＆ リンク「↗」表示・編集連携 (v241)
// =========================================================================
(function bindTwitCastingArchiveVisibilitySystem() {
  // ツイキャスのアーカイブ一覧と同じシルエットの南京錠SVG（鍵穴スリット付き）
  const TC_PADLOCK_SVG_HTML =
    '<span class="tc-vis-lock-icon" aria-hidden="true">' +
      '<svg viewBox="0 0 16 16" width="11.5" height="11.5" fill="none">' +
        '<path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M5 5.25a3 3 0 1 1 6 0V7h.75C12.72 7 13.5 7.78 13.5 8.75v4.5c0 .97-.78 1.75-1.75 1.75h-7.5c-.97 0-1.75-.78-1.75-1.75v-4.5C2.5 7.78 3.28 7 4.25 7H5V5.25Zm1.5 0a1.5 1.5 0 0 1 3 0V7h-3V5.25ZM8 9.4a.85.85 0 0 0-.55 1.5v1.2a.55.55 0 1 0 1.1 0v-1.2A.85.85 0 0 0 8 9.4Z"/>' +
      '</svg>' +
    '</span>';

  const TC_PRIVATE_BADGE_HTML = '<span class="tc-vis-private-chip">非公開</span>';

  function normalizeTcMovieKey(rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s) return '';
    const m = s.match(/twitcasting\.tv\/([^/\s?#]+)\/movie\/(\d+)/i);
    if (m) return `tc:${m[1].toLowerCase()}/${m[2]}`;
    if (/twitcasting\.tv/i.test(s)) return s.replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
    return '';
  }

  function normalizeTwitCastingArchiveStatus(rawVal) {
    const s = String(rawVal || '').trim().toLowerCase();
    if (!s) return '';
    if (s === 'password' || s === 'locked' || s === 'lock' || s === 'pass' || s === 'パスワード' || s === 'パスワード付' || s === '鍵') {
      return 'password';
    }
    if (s === 'private' || s === 'unpublished' || s === 'hidden' || s === '非公開') {
      return 'private';
    }
    if (s === 'public' || s === 'open' || s === '公開') {
      return 'public';
    }
    return '';
  }

  function hasAutoPasswordHintInStream(streamItem) {
    if (!streamItem || typeof streamItem !== 'object') return false;
    const text = `${streamItem.title || ''} ${streamItem.note || ''}`;
    return /合言葉|合い言葉|パスワード付|パス付/.test(text);
  }

  function findStreamByTwitCastingUrl(rawUrl) {
    const tcKey = normalizeTcMovieKey(rawUrl);
    if (!tcKey || typeof appData !== 'object' || !appData || !Array.isArray(appData.streams)) return null;
    for (let i = 0; i < appData.streams.length; i++) {
      const st = appData.streams[i];
      if (!st) continue;
      const u = typeof resolveStreamArchiveUrl === 'function'
        ? resolveStreamArchiveUrl(st)
        : String(st.url || '').trim();
      if (u && normalizeTcMovieKey(u) === tcKey) return st;
    }
    return null;
  }

  function resolveTwitCastingVisibility(streamItem, rawUrl = '') {
    const effStream = streamItem || (rawUrl ? findStreamByTwitCastingUrl(rawUrl) : null);
    const u = String(rawUrl || (effStream && effStream.url) || '').trim();
    if (u && !/twitcasting\.tv/i.test(u)) return 'public';
    if (!u && !effStream) return 'public';

    const explicit = normalizeTwitCastingArchiveStatus(effStream && effStream.archiveStatus);
    if (explicit) return explicit;

    if (hasAutoPasswordHintInStream(effStream)) return 'password';
    return 'public';
  }

  function applyTwitCastingVisibilityToStream(streamItem, nextStatusRaw) {
    if (!streamItem || typeof streamItem !== 'object') return false;
    const norm = normalizeTwitCastingArchiveStatus(nextStatusRaw) || 'public';
    const prevEff = resolveTwitCastingVisibility(streamItem, streamItem.url || '');

    if (norm === 'password') {
      streamItem.archiveStatus = 'password';
    } else if (norm === 'private') {
      streamItem.archiveStatus = 'private';
    } else {
      // タイトルに「合言葉」が含まれる枠を明示的に「公開」へ上書きした場合のみ 'public' を保持し、通常の公開枠はプロパティを省略
      if (hasAutoPasswordHintInStream(streamItem)) {
        streamItem.archiveStatus = 'public';
      } else {
        delete streamItem.archiveStatus;
      }
    }
    const changed = resolveTwitCastingVisibility(streamItem, streamItem.url || '') !== prevEff;
    if (changed) streamItem._localArcEdited = true;
    return changed;
  }

  function getTwitCastingVisBadgeHtml(visState) {
    if (visState === 'private') return TC_PRIVATE_BADGE_HTML;
    if (visState === 'password') return TC_PADLOCK_SVG_HTML;
    return '';
  }

  function canShowLocalTcVisQuickToggle() {
    if (typeof isLocalEnvironment === 'function' && isLocalEnvironment()) return true;
    if (typeof hasUnexportedLocalEdits === 'function' && hasUnexportedLocalEdits()) return true;
    return false;
  }

  function cycleTwitCastingVisibilityOnStream(streamItem, afterChangedCb) {
    if (!streamItem || typeof streamItem !== 'object') return;
    const cur = resolveTwitCastingVisibility(streamItem, streamItem.url || '');
    const next = cur === 'public' ? 'password' : (cur === 'password' ? 'private' : 'public');
    applyTwitCastingVisibilityToStream(streamItem, next);

    if (typeof window.markPendingChanges === 'function') {
      window.markPendingChanges(1);
    } else if (typeof saveStateToLocal === 'function') {
      saveStateToLocal(true);
    }

    if (typeof afterChangedCb === 'function') {
      afterChangedCb(next);
    }
    if (typeof showToast === 'function') {
      const msg = next === 'password'
        ? '🔒 ツイキャスを「パスワード付」に設定しました'
        : (next === 'private' ? '🚫 ツイキャスを「非公開」に設定しました' : 'ツイキャスを「公開」に設定しました');
      showToast(msg);
    }
  }

  window.normalizeTwitCastingArchiveStatus = normalizeTwitCastingArchiveStatus;
  window.resolveTwitCastingVisibility = resolveTwitCastingVisibility;
  window.applyTwitCastingVisibilityToStream = applyTwitCastingVisibilityToStream;
  window.__findStreamByTwitCastingUrl = findStreamByTwitCastingUrl;
  window.__getTwitCastingVisBadgeHtml = getTwitCastingVisBadgeHtml;
  window.__canShowLocalTcVisQuickToggle = canShowLocalTcVisQuickToggle;
  window.__cycleTwitCastingVisibilityOnStream = cycleTwitCastingVisibilityOnStream;

  // -------------------------------------------------------------------------
  // 新規登録・データ編集モーダル（#editModal）への「ツイキャス公開状態」3択ピル自動マウント
  // -------------------------------------------------------------------------
  let _editModalTcState = {
    activeUrlInput: null,
    targetUid: '',
    selectedStatus: 'public',
    userTouched: false
  };
  let _mountingEditTcBar = false;

  function resolveEditingStreamInModal(editModalEl, urlInputEl) {
    if (!appData || !Array.isArray(appData.streams)) return null;
    try {
      if (typeof currentEditTarget !== 'undefined' && currentEditTarget) {
        const cet = currentEditTarget;
        if (cet._uid && String(cet._uid).startsWith('st_')) {
          const hit = appData.streams.find(s => s && s._uid === cet._uid);
          if (hit) return hit;
        }
        const candUid = cet.uid || (cet.item && cet.item._uid) || '';
        if (candUid) {
          const hit = appData.streams.find(s => s && s._uid === candUid);
          if (hit) return hit;
        }
        if ((cet.type === 'stream' || cet.kind === 'stream' || cet.col === 'streams') && Number.isInteger(cet.index) && appData.streams[cet.index]) {
          return appData.streams[cet.index];
        }
      }
    } catch (e) {}

    if (editModalEl) {
      const uidCarrier = editModalEl.querySelector('[data-edit-uid^="st_"], [data-uid^="st_"]');
      if (uidCarrier) {
        const uVal = uidCarrier.getAttribute('data-edit-uid') || uidCarrier.getAttribute('data-uid') || '';
        const hit = appData.streams.find(s => s && s._uid === uVal);
        if (hit) return hit;
      }
    }

    const urlVal = urlInputEl ? String(urlInputEl.value || '').trim() : '';
    if (urlVal && /twitcasting\.tv/i.test(urlVal)) {
      return findStreamByTwitCastingUrl(urlVal);
    }
    return null;
  }

  function findEditModalStreamUrlInput(editModalEl) {
    if (!editModalEl || editModalEl.classList.contains('hidden')) return null;
    const inputs = Array.from(editModalEl.querySelectorAll('input[type="url"], input[type="text"]')).filter(inp => {
      if (inp.disabled || inp.readOnly) return false;
      const meta = `${inp.id || ''} ${inp.name || ''} ${inp.placeholder || ''}`.toLowerCase();
      if (/search|filter|検索|絞り込み|origurl|本家/.test(meta)) return false;
      if (inp.type === 'url') return true;
      return /\burl\b|twitcasting|リンク/.test(meta);
    });
    if (!inputs.length) return null;
    return inputs.find(inp => /twitcasting\.tv/i.test(String(inp.value || '')) || /twitcasting/i.test(inp.placeholder || '')) || inputs[0];
  }

  function isEditModalInStreamContext(editModalEl, urlInputEl, matchedStream) {
    if (matchedStream) return true;
    const urlVal = String((urlInputEl && urlInputEl.value) || '').trim();
    if (/twitcasting\.tv/i.test(urlVal)) return true;
    if (/twitcasting/i.test(String((urlInputEl && urlInputEl.placeholder) || ''))) return true;
    // モーダル内で選択中の種別タブが「配信」かつ他サービスのURLがまだ入っていない場合も表示
    if (!urlVal) {
      const activeTypeTab = editModalEl.querySelector('.seg-btn-on, .seg-sm-on, [aria-selected="true"], .bg-purple-700, .bg-purple-600');
      if (activeTypeTab && /^配信(?:枠)?$/.test(String(activeTypeTab.textContent || '').trim())) {
        return true;
      }
    }
    return false;
  }

  function updateEditTcBarActivePills(barEl, activeStatus) {
    if (!barEl) return;
    Array.from(barEl.querySelectorAll('[data-tc-status]')).forEach(btn => {
      const st = btn.getAttribute('data-tc-status');
      const wantOn = st === activeStatus;
      if (btn.classList.contains('is-active') !== wantOn) {
        btn.classList.toggle('is-active', wantOn);
      }
      const wantPressed = wantOn ? 'true' : 'false';
      if (btn.getAttribute('aria-pressed') !== wantPressed) {
        btn.setAttribute('aria-pressed', wantPressed);
      }
    });
  }

  function syncEditModalTwitCastingStatusUI() {
    if (_mountingEditTcBar) return;
    const editModalEl = document.getElementById('editModal');
    if (!editModalEl || editModalEl.classList.contains('hidden')) {
      _editModalTcState = { activeUrlInput: null, targetUid: '', selectedStatus: 'public', userTouched: false };
      return;
    }

    const urlInp = findEditModalStreamUrlInput(editModalEl);
    const existingBar = editModalEl.querySelector('.tc-edit-status-bar');
    if (!urlInp) {
      if (existingBar) existingBar.remove();
      _editModalTcState = { activeUrlInput: null, targetUid: '', selectedStatus: 'public', userTouched: false };
      return;
    }

    const matchedStream = resolveEditingStreamInModal(editModalEl, urlInp);
    const shouldShow = isEditModalInStreamContext(editModalEl, urlInp, matchedStream);
    if (!shouldShow) {
      if (existingBar) existingBar.remove();
      return;
    }

    const curUid = (matchedStream && matchedStream._uid) || '';
    const inputChanged = (_editModalTcState.activeUrlInput !== urlInp) || (_editModalTcState.targetUid !== curUid && !_editModalTcState.userTouched);
    if (inputChanged) {
      _editModalTcState = {
        activeUrlInput: urlInp,
        targetUid: curUid,
        selectedStatus: resolveTwitCastingVisibility(matchedStream, urlInp.value || ''),
        userTouched: false
      };
    }

    _mountingEditTcBar = true;
    try {
      let bar = existingBar;
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'tc-edit-status-bar';
        bar.innerHTML =
          '<span class="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">ツイキャス公開状態</span>' +
          '<div class="inline-flex flex-wrap items-center gap-1">' +
            '<button type="button" data-tc-status="public" class="tc-edit-status-pill">公開</button>' +
            `<button type="button" data-tc-status="password" class="tc-edit-status-pill">${TC_PADLOCK_SVG_HTML}<span>パスワード付</span></button>` +
            '<button type="button" data-tc-status="private" class="tc-edit-status-pill">非公開</button>' +
          '</div>';

        bar.addEventListener('click', (ev) => {
          const btn = ev.target && ev.target.closest ? ev.target.closest('[data-tc-status]') : null;
          if (!btn) return;
          ev.preventDefault();
          ev.stopPropagation();
          const chosen = btn.getAttribute('data-tc-status') || 'public';
          _editModalTcState.selectedStatus = chosen;
          _editModalTcState.userTouched = true;
          updateEditTcBarActivePills(bar, chosen);
        });

        const anchorParent = (urlInp.parentElement && /^(?:DIV|SPAN)$/i.test(urlInp.parentElement.tagName) && urlInp.parentElement.classList.contains('flex'))
          ? urlInp.parentElement
          : urlInp;
        anchorParent.insertAdjacentElement('afterend', bar);
      }
      updateEditTcBarActivePills(bar, _editModalTcState.selectedStatus);
    } finally {
      if (editModalEl && Array.isArray(editModalEl.__v290TcVisObsList)) {
        editModalEl.__v290TcVisObsList.forEach(o => { try { o.takeRecords(); } catch (e) {} });
      }
      _mountingEditTcBar = false;
    }
  }

  function flushPendingEditModalTcVisibilityToData() {
    if (!_editModalTcState.activeUrlInput) return false;
    if (!appData || !Array.isArray(appData.streams)) return false;

    const urlVal = String(_editModalTcState.activeUrlInput.value || '').trim();
    let targetStream = null;
    if (_editModalTcState.targetUid) {
      targetStream = appData.streams.find(s => s && s._uid === _editModalTcState.targetUid) || null;
    }
    if (!targetStream && urlVal && /twitcasting\.tv/i.test(urlVal)) {
      targetStream = findStreamByTwitCastingUrl(urlVal);
    }
    if (!targetStream) return false;

    if (!_editModalTcState.userTouched && !/twitcasting\.tv/i.test(urlVal || targetStream.url || '')) {
      return false;
    }
    return applyTwitCastingVisibilityToStream(targetStream, _editModalTcState.selectedStatus);
  }

  // -------------------------------------------------------------------------
  // v309 新規登録・データ編集モーダル（#editModal）種別・種別タグ・分類・媒体ピル管理＆不要初期候補整理
  // （別IIFEスコープ変数の未定義参照をゼロにし、create-entry.js の確定ID＆Bridgeと直結）
  // -------------------------------------------------------------------------
  let _syncingEditCustomPills = false;
  const _editOptUiStateByScope = new Map();

  function getActiveHtmlDesignAttr() {
    if (typeof document === 'undefined' || !document.documentElement) return '1';
    return String(document.documentElement.getAttribute('data-design') || '1');
  }

  function localHexToRgbaCss(hexStr, alpha) {
    const s = String(hexStr || '').trim().replace('#', '');
    const full = s.length === 3 ? s.split('').map(c => c + c).join('') : s;
    const num = parseInt(full, 16);
    if (!Number.isFinite(num) || full.length !== 6) {
      return `rgba(124, 92, 196, ${alpha})`;
    }
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function isDomNodeVisiblyRendered(node) {
    if (!node || !node.isConnected) return false;
    if (node.closest && node.closest('.hidden, [hidden]')) return false;
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const cs = window.getComputedStyle(node);
      if (!cs || cs.display === 'none' || cs.visibility === 'hidden') return false;
    }
    return true;
  }

  function detectActiveEditModalEntryKind(editModalEl) {
    // 1) create-entry.js の公式 Bridge から現在の確定モード＆種別を取得（推測ゼロ・100%一致）
    if (typeof window !== 'undefined' && window.__createEntryBridge && typeof window.__createEntryBridge.getContext === 'function') {
      try {
        const ctx = window.__createEntryBridge.getContext();
        if (ctx) {
          if (ctx.modalMode === 'edit' && ctx.editingKind) return String(ctx.editingKind).toLowerCase();
          if (ctx.currentModalKind) return String(ctx.currentModalKind).toLowerCase();
        }
      } catch (e) {}
    }

    if (!editModalEl) return 'general';

    // 2) フォールバック：「Event (...) を編集中」ステータス表示から判定
    const badgeEl = editModalEl.querySelector('#editingTargetKindBadge');
    if (badgeEl && isDomNodeVisiblyRendered(badgeEl)) {
      const tx = String(badgeEl.textContent || '').trim();
      const m = tx.match(/^(Streaming|Stream|Full|Short|Setlist|Event|Release|YouTube|Youtube|Record)/i);
      if (m) {
        const kw = m[1].toLowerCase();
        return kw === 'streaming' ? 'stream' : kw;
      }
      if (/メンテ|備考|お知らせ/.test(tx)) return 'notice';
    }

    const kindBar = editModalEl.querySelector('#createKindTabsBar');
    if (kindBar && isDomNodeVisiblyRendered(kindBar)) {
      const actBtn = kindBar.querySelector('.seg-btn-on, .bg-purple-700, .bg-purple-600, [aria-selected="true"]');
      if (actBtn) {
        const idM = String(actBtn.id || '').match(/^createKindTab-(.+)$/);
        if (idM) return idM[1].toLowerCase();
      }
    }
    return 'general';
  }

  function classifyEditFieldSemanticRole(labelTxt, inputEl, pillBar, entryKind) {
    const lbl = String(labelTxt || '').trim();
    const headName = lbl.split(/[（(]/)[0].trim();
    const barId = (pillBar && pillBar.id) || '';

    if (barId === 'editPlatformPills' || /^(?:投稿媒体|配信媒体|プラットフォーム|媒体)$/.test(headName)) {
      return { role: 'platform', noun: '媒体', isMulti: true };
    }
    if (entryKind === 'stream' && (barId === 'editQuickTagPills' || /タグ/.test(headName))) {
      return { role: 'tags', noun: 'タグ', isMulti: true };
    }
    if (entryKind === 'youtube' && (barId === 'editQuickTagPills' || /チャンネル/.test(headName))) {
      return { role: 'channel', noun: 'チャンネル', isMulti: false };
    }
    if (entryKind === 'short' && (barId === 'editQuickTagPills' || /分類|カテゴリ/.test(headName))) {
      return { role: 'category', noun: '分類', isMulti: false };
    }
    if (barId === 'editQuickTagPills' || /^種別|^リリース種別|^区分/.test(headName)) {
      return { role: 'type', noun: '種別', isMulti: false };
    }
    if (/^(?:種別タグ|配信タグ|タグ)$/.test(headName)) {
      return { role: 'tags', noun: 'タグ', isMulti: true };
    }
    if (/^(?:分類|カテゴリ|カテゴリー)$/.test(headName)) {
      return { role: 'category', noun: '分類', isMulti: /複数|カンマ/.test(lbl) };
    }
    return null;
  }

  const EVENT_DEFAULT_REMOVED_TYPES = ['ライブ', 'LIVE (Guest)', 'LIVE(Guest)', 'ワンマン', 'ワンマンライブ', '対バン', 'オンラインライブ'];
  const FULL_DEFAULT_REMOVED_TYPES = ['Live action', 'live action'];

  const DEFAULT_REMOVED_OPTIONS_BY_SCOPE = {
    'event::type': EVENT_DEFAULT_REMOVED_TYPES,
    'full::type': FULL_DEFAULT_REMOVED_TYPES
  };

  const PREFERRED_PILL_ORDER_BY_SCOPE = {
    'event::type': ['Live', 'Online Live', 'リリイベ', 'ファンミ', '特典会'],
    'full::type': ['Solo', 'Collab', 'Original', 'Live Action', 'Vocaloid']
  };

  const V309_OPT_DEFAULTS_MIGRATION_KEY = 'yukimi_opt_defaults_v309_applied';

  function ensureCustomFieldOptionsObject() {
    if (typeof appData !== 'object' || !appData) return {};
    if (!appData.customFieldOptions || typeof appData.customFieldOptions !== 'object' || Array.isArray(appData.customFieldOptions)) {
      appData.customFieldOptions = {};
    }
    if (Object.keys(appData.customFieldOptions).length === 0 && typeof syncCustomFieldOptionsWithLocalStorage === 'function') {
      try { syncCustomFieldOptionsWithLocalStorage(appData, true); } catch (e) {}
    }

    let alreadyMigrated = false;
    try {
      alreadyMigrated = localStorage.getItem(V309_OPT_DEFAULTS_MIGRATION_KEY) === '1';
    } catch (e) {}

    // 初回または default_data.json 読込直後に既定除外リストが欠けていれば確実に反映
    if (!alreadyMigrated || !appData.__v309OptDefaultsEnsured) {
      let mutated = false;
      [['event::type', EVENT_DEFAULT_REMOVED_TYPES], ['full::type', FULL_DEFAULT_REMOVED_TYPES]].forEach(([sk, defRemArr]) => {
        if (alreadyMigrated && appData.customFieldOptions[sk]) return;
        const cur = appData.customFieldOptions[sk] || { added: [], removed: [] };
        const addArr = Array.isArray(cur.added) ? cur.added.filter(x => !defRemArr.includes(x)) : [];
        const remSet = new Set(Array.isArray(cur.removed) ? cur.removed : []);
        defRemArr.forEach(r => {
          if (!remSet.has(r)) {
            remSet.add(r);
            mutated = true;
          }
        });
        appData.customFieldOptions[sk] = { added: addArr, removed: Array.from(remSet) };
      });
      appData.__v309OptDefaultsEnsured = true;
      try {
        localStorage.setItem(V309_OPT_DEFAULTS_MIGRATION_KEY, '1');
        if (mutated) {
          localStorage.setItem('yukimi_custom_field_options_v1', JSON.stringify(appData.customFieldOptions));
        }
      } catch (e) {}
    }
    return appData.customFieldOptions;
  }

  function getCustomFieldScopeConfig(scopeKey) {
    const store = ensureCustomFieldOptionsObject();
    const cur = store[scopeKey];
    const defRemoved = DEFAULT_REMOVED_OPTIONS_BY_SCOPE[scopeKey] || [];
    if (!cur) {
      return {
        added: [],
        removed: defRemoved.slice()
      };
    }
    return {
      added: Array.isArray(cur.added) ? cur.added.slice() : [],
      removed: Array.isArray(cur.removed) ? cur.removed.slice() : []
    };
  }

  function saveCustomFieldScopeConfig(scopeKey, addedArr, removedArr) {
    const store = ensureCustomFieldOptionsObject();
    const added = Array.from(new Set((addedArr || []).map(x => String(x || '').trim()).filter(Boolean)));
    const removed = Array.from(new Set((removedArr || []).map(x => String(x || '').trim()).filter(Boolean)))
      .filter(x => !added.includes(x));
    const hasDefaultRem = Boolean(DEFAULT_REMOVED_OPTIONS_BY_SCOPE[scopeKey] && DEFAULT_REMOVED_OPTIONS_BY_SCOPE[scopeKey].length);
    if (added.length > 0 || removed.length > 0 || hasDefaultRem) {
      store[scopeKey] = { added, removed };
    } else {
      delete store[scopeKey];
    }
    try {
      localStorage.setItem('yukimi_custom_field_options_v1', JSON.stringify(store));
    } catch (e) {}
    if (typeof window.markPendingChanges === 'function') {
      try { window.markPendingChanges(0); } catch (e) {}
    } else if (typeof saveStateToLocal === 'function') {
      try { saveStateToLocal(true); } catch (e) {}
    }
  }

  function resolveCollectionAndPropForScope(entryKind, role) {
    if (!appData || typeof appData !== 'object') return null;
    if (role === 'platform') {
      const colMap = {
        stream: 'streams', full: 'fullVideos', short: 'shortVideos',
        event: 'events', release: 'releases', youtube: 'youtubeVideos',
        record: 'records', notice: 'notices'
      };
      const col = colMap[entryKind];
      return col && Array.isArray(appData[col]) ? { col, prop: 'platform', isArray: false } : null;
    }
    if (entryKind === 'event' && role === 'type') return { col: 'events', prop: 'type', isArray: false };
    if (entryKind === 'full' && (role === 'type' || role === 'category')) return { col: 'fullVideos', prop: 'type', isArray: false };
    if (entryKind === 'short' && (role === 'type' || role === 'category')) return { col: 'shortVideos', prop: 'category', fallbackProp: 'type', isArray: false };
    if (entryKind === 'setlist' && role === 'type') return { col: 'setlist', prop: 'type', isArray: false };
    if (entryKind === 'release' && role === 'type') return { col: 'releases', prop: 'type', isArray: false };
    if (entryKind === 'youtube' && role === 'channel') return { col: 'youtubeVideos', prop: 'channel', isArray: false };
    if (entryKind === 'youtube' && (role === 'type' || role === 'category')) return { col: 'youtubeVideos', prop: 'kind', fallbackProp: 'type', isArray: false };
    if (entryKind === 'record' && role === 'type') return { col: 'records', prop: 'type', isArray: false };
    if (entryKind === 'notice' && role === 'type') return { col: 'notices', prop: 'type', isArray: false };
    if (entryKind === 'stream' && (role === 'tags' || role === 'type' || role === 'category')) return { col: 'streams', prop: 'tags', isArray: true };
    return null;
  }

  function countRecordsUsingOptionValue(entryKind, role, targetVal) {
    const spec = resolveCollectionAndPropForScope(entryKind, role);
    const val = String(targetVal || '').trim();
    if (!spec || !val || !Array.isArray(appData[spec.col])) return 0;
    let cnt = 0;
    appData[spec.col].forEach(rec => {
      if (!rec) return;
      if (spec.isArray) {
        if (Array.isArray(rec[spec.prop]) && rec[spec.prop].some(t => String(t || '').trim() === val)) cnt += 1;
      } else {
        const cur = String(rec[spec.prop] ?? (spec.fallbackProp ? rec[spec.fallbackProp] : '') ?? '').trim();
        if (cur === val) cnt += 1;
      }
    });
    return cnt;
  }

  function bulkReplaceOptionValueInRecords(entryKind, role, oldVal, newVal) {
    const spec = resolveCollectionAndPropForScope(entryKind, role);
    const fromV = String(oldVal || '').trim();
    const toV = String(newVal || '').trim();
    if (!spec || !fromV || !toV || fromV === toV || !Array.isArray(appData[spec.col])) return 0;
    let changed = 0;
    appData[spec.col].forEach(rec => {
      if (!rec) return;
      if (spec.isArray) {
        if (Array.isArray(rec[spec.prop]) && rec[spec.prop].some(t => String(t || '').trim() === fromV)) {
          const nextTags = [];
          rec[spec.prop].forEach(t => {
            const cleanT = String(t || '').trim() === fromV ? toV : String(t || '').trim();
            if (cleanT && !nextTags.includes(cleanT)) nextTags.push(cleanT);
          });
          rec[spec.prop] = nextTags;
          changed += 1;
        }
      } else {
        const hasMain = String(rec[spec.prop] || '').trim() === fromV;
        const hasFb = spec.fallbackProp && String(rec[spec.fallbackProp] || '').trim() === fromV;
        if (hasMain || hasFb) {
          if (hasMain || !(spec.fallbackProp && rec[spec.fallbackProp] !== undefined && rec[spec.prop] === undefined)) {
            rec[spec.prop] = toV;
          }
          if (hasFb) rec[spec.fallbackProp] = toV;
          changed += 1;
        }
      }
    });
    if (changed > 0) {
      if (typeof window.markPendingChanges === 'function') {
        try { window.markPendingChanges(changed); } catch (e) {}
      } else if (typeof saveStateToLocal === 'function') {
        try { saveStateToLocal(true); } catch (e) {}
      }
      if (typeof window.renderAll === 'function') {
        try { window.renderAll(); } catch (e) {}
      }
    }
    return changed;
  }

  // 別IIFEのローカル関数ではなく window 公開カラー関数のみを使って安全に色を解決
  function resolveEditPillAccentHex(entryKind, role, val, dark) {
    const v = String(val || '').trim();
    const fb = dark ? '#a78bfa' : '#7c5cc4';
    if (!v) return fb;
    try {
      if (entryKind === 'event' && typeof window.getEventTypeColor === 'function') return window.getEventTypeColor(v) || fb;
      if (entryKind === 'full' && typeof window.getFullTypeColor === 'function') return window.getFullTypeColor(v) || fb;
      if (entryKind === 'short' && typeof window.getShortCatColor === 'function') return window.getShortCatColor(v) || fb;
      if (entryKind === 'setlist' && typeof window.getSetlistTypeColor === 'function') return window.getSetlistTypeColor(v) || fb;
      if (entryKind === 'release' && typeof window.getReleaseTypeColor === 'function') return window.getReleaseTypeColor(v) || fb;
      if (entryKind === 'youtube' && role === 'channel' && typeof window.getYoutubeChannelColor === 'function') return window.getYoutubeChannelColor(v) || fb;
      if (entryKind === 'stream' && typeof window.getStreamCatColor === 'function') return window.getStreamCatColor(v) || fb;
      if (entryKind === 'notice' && typeof window.getNoticeTypeColor === 'function') return window.getNoticeTypeColor(v) || fb;
    } catch (e) {}
    return fb;
  }

  function normalizeOptionValueText(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function extractCleanPillOptionValue(btn) {
    if (!btn) return '';
    if (btn.dataset && btn.dataset.v295OptVal) return normalizeOptionValueText(btn.dataset.v295OptVal);
    const attrVal = btn.getAttribute('data-val') || btn.getAttribute('data-tag') || btn.getAttribute('data-type') || btn.getAttribute('data-platform');
    if (attrVal) return normalizeOptionValueText(attrVal);
    const clone = btn.cloneNode(true);
    Array.from(clone.querySelectorAll('.v295-pill-del-x')).forEach(n => n.remove());
    return normalizeOptionValueText(clone.textContent || '');
  }

  function getDirectOrInnerPillButtons(pillBar) {
    if (!pillBar) return [];
    return Array.from(pillBar.querySelectorAll(':scope > button'));
  }

  function parseInputValuesSet(inputEl, isMulti) {
    const raw = String((inputEl && inputEl.value) || '').trim();
    if (!raw) return new Set();
    if (!isMulti) return new Set([normalizeOptionValueText(raw)]);
    return new Set(raw.split(/[,，、/／]+/).map(normalizeOptionValueText).filter(Boolean));
  }

  function applyPillValueToFieldInput(inputEl, val, isMulti) {
    if (!inputEl || !val) return;
    if (!isMulti) {
      inputEl.value = val;
    } else {
      const curArr = String(inputEl.value || '').split(/[,，、]+/).map(s => s.trim()).filter(Boolean);
      const idx = curArr.indexOf(val);
      if (idx >= 0) curArr.splice(idx, 1);
      else curArr.push(val);
      inputEl.value = curArr.join(', ');
    }
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    inputEl.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function styleCustomAddedEditPill(btn, entryKind, role, val, isSelected) {
    const dark = typeof isDarkMode === 'function' && isDarkMode();
    if (role === 'platform') {
      btn.className = isSelected
        ? 'v295-custom-opt-pill rounded-md bg-purple-700 text-white font-bold cursor-pointer inline-flex items-center gap-1'
        : 'v295-custom-opt-pill rounded-md bg-purple-50 text-purple-800 border border-purple-200 font-bold cursor-pointer hover:bg-purple-100 inline-flex items-center gap-1';
      btn.style.cssText = '';
      return;
    }
    const hex = resolveEditPillAccentHex(entryKind, role, val, dark);
    btn.className = 'v295-custom-opt-pill rounded-full font-bold border transition cursor-pointer hover:opacity-85 inline-flex items-center gap-1';
    if (isSelected) {
      btn.style.cssText = `background-color:${hex};color:#ffffff;border-color:${hex};`;
    } else {
      btn.style.cssText = `background-color:${localHexToRgbaCss(hex, dark ? 0.14 : 0.09)};color:${hex};border-color:${localHexToRgbaCss(hex, dark ? 0.42 : 0.35)};`;
    }
    btn.__v280OrigInline = null;
    btn.__v280AppliedInline = null;
  }

  function isEditModalInActiveEntryFormMode(editModalEl) {
    if (!editModalEl || editModalEl.classList.contains('hidden')) return false;
    if (typeof window !== 'undefined' && window.__createEntryBridge && typeof window.__createEntryBridge.getContext === 'function') {
      try {
        const ctx = window.__createEntryBridge.getContext();
        if (ctx && ctx.modalMode) {
          return ctx.modalMode === 'create' || ctx.modalMode === 'edit';
        }
      } catch (e) {}
    }
    const formView = editModalEl.querySelector('#editFormView');
    if (formView) return !formView.classList.contains('hidden');
    return false;
  }

  function extractCleanFieldHeadingText(el) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    Array.from(clone.querySelectorAll('input, select, textarea, button, datalist, .v295-opt-hdr-actions, .v295-opt-mgr-panel')).forEach(n => n.remove());
    return String(clone.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function sanitizeFieldHeadingHintText(labelNode, entryKind, role) {
    if (!labelNode) return;
    const lbl = labelNode.id === 'editTagHeaderRow'
      ? (labelNode.querySelector('#editFieldTagLabel') || labelNode)
      : labelNode;
    const cur = String(lbl.textContent || '');
    if (entryKind === 'full' && role === 'type' && /Live action/.test(cur)) {
      lbl.textContent = cur.replace(/Live action/g, 'Live Action');
    } else if (entryKind === 'event' && role === 'type' && /ライブ\s*\/\s*リリイベ/.test(cur)) {
      lbl.textContent = '種別（Live / Online Live / リリイベ / ファンミ / 特典会）';
    }
  }

  function discoverCustomizablePillFieldsInEditModal(editModalEl) {
    const results = [];
    if (!isEditModalInActiveEntryFormMode(editModalEl)) return results;

    // 1) create-entry.js の確定ID（#editTagSectionWrap -> #editTagHeaderRow / #editFieldTags / #editQuickTagPills）を直接バインド
    const tagWrap = editModalEl.querySelector('#editTagSectionWrap');
    if (tagWrap && !tagWrap.classList.contains('hidden')) {
      const tagHdr = editModalEl.querySelector('#editTagHeaderRow') || editModalEl.querySelector('#editFieldTagLabel');
      const tagInp = editModalEl.querySelector('#editFieldTags');
      const tagBar = editModalEl.querySelector('#editQuickTagPills');
      if (tagHdr && tagInp && tagBar) {
        results.push({ labelNode: tagHdr, inputEl: tagInp, pillBar: tagBar });
      }
    }

    // 2) 投稿媒体（#editVideoFieldsWrap + #editMusicPlatformGrid -> #editPlatformHeaderRow / #editFieldPlatform / #editPlatformPills）を直接バインド
    const vidWrap = editModalEl.querySelector('#editVideoFieldsWrap');
    const platGrid = editModalEl.querySelector('#editMusicPlatformGrid');
    if (vidWrap && !vidWrap.classList.contains('hidden') && platGrid && !platGrid.classList.contains('hidden')) {
      const platBar = editModalEl.querySelector('#editPlatformPills');
      const platInp = editModalEl.querySelector('#editFieldPlatform');
      let platHdr = editModalEl.querySelector('#editPlatformHeaderRow');
      if (!platHdr && platInp && platInp.parentElement) {
        platHdr = platInp.parentElement.querySelector('label');
      }
      if (platHdr && platInp && platBar) {
        results.push({ labelNode: platHdr, inputEl: platInp, pillBar: platBar });
      }
    }

    return results;
  }

  function syncEditModalCustomFieldOptionPills() {
    if (_syncingEditCustomPills || typeof document === 'undefined') return;
    const editModalEl = document.getElementById('editModal');
    if (!editModalEl) return;

    _syncingEditCustomPills = true;
    try {
      const entryKind = detectActiveEditModalEntryKind(editModalEl);
      const fields = discoverCustomizablePillFieldsInEditModal(editModalEl);
      const activeLabelNodes = new Set(fields.map(f => f.labelNode));
      const activePillBars = new Set(fields.map(f => f.pillBar));

      // 検索一覧画面（Finder）や非表示セクションに残ったボタン・パネルを整理
      Array.from(editModalEl.querySelectorAll('.v295-opt-hdr-actions')).forEach(actEl => {
        if (!actEl.parentElement || !activeLabelNodes.has(actEl.parentElement)) {
          actEl.remove();
        }
      });
      Array.from(editModalEl.querySelectorAll('.v295-opt-mgr-panel')).forEach(panEl => {
        const prevSib = panEl.previousElementSibling;
        if (!prevSib || !activePillBars.has(prevSib)) {
          panEl.remove();
        }
      });

      fields.forEach(({ labelNode, inputEl, pillBar }) => {
        const rawLabelText = extractCleanFieldHeadingText(labelNode);
        const classified = classifyEditFieldSemanticRole(rawLabelText, inputEl, pillBar, entryKind);
        if (!classified) return;
        const { role, noun, isMulti } = classified;
        const scopeKey = `${entryKind}::${role}`;
        sanitizeFieldHeadingHintText(labelNode, entryKind, role);

        if (!_editOptUiStateByScope.has(scopeKey)) {
          _editOptUiStateByScope.set(scopeKey, {
            editOpen: false,
            delMode: false,
            lastDeletedVal: '',
            lastDeletedUsedCnt: 0
          });
        }
        const uiState = _editOptUiStateByScope.get(scopeKey);
        const cfg = getCustomFieldScopeConfig(scopeKey);
        const removedSet = new Set(cfg.removed.map(normalizeOptionValueText));

        pillBar.dataset.v295ScopeKey = scopeKey;
        pillBar.dataset.v295EntryKind = entryKind;
        pillBar.dataset.v295Role = role;
        pillBar.dataset.v295IsMulti = isMulti ? '1' : '0';

        // 1) 削除モード中の候補ピルクリックをキャプチャ段階でインターセプト
        if (!pillBar.__v295DelCaptureBound) {
          pillBar.__v295DelCaptureBound = true;
          pillBar.addEventListener('click', (ev) => {
            const curScope = pillBar.dataset.v295ScopeKey || '';
            const st = _editOptUiStateByScope.get(curScope);
            if (!st || !st.delMode) return;
            const btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
            if (!btn || !pillBar.contains(btn)) return;
            const val = extractCleanPillOptionValue(btn);
            if (!val) return;
            ev.preventDefault();
            ev.stopPropagation();
            if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();

            const curCfg = getCustomFieldScopeConfig(curScope);
            const nextAdded = curCfg.added.filter(x => normalizeOptionValueText(x) !== val);
            const nextRemoved = curCfg.removed.some(x => normalizeOptionValueText(x) === val)
              ? curCfg.removed
              : [...curCfg.removed, val];
            saveCustomFieldScopeConfig(curScope, nextAdded, nextRemoved);

            const eKind = pillBar.dataset.v295EntryKind || 'general';
            const eRole = pillBar.dataset.v295Role || 'type';
            const usedCnt = countRecordsUsingOptionValue(eKind, eRole, val);
            st.lastDeletedVal = val;
            st.lastDeletedUsedCnt = usedCnt;

            if (typeof showToast === 'function') {
              showToast(`🗑 「${val}」を候補から削除しました`);
            }
            syncEditModalCustomFieldOptionPills();
          }, true);
        }

        if (!inputEl.__v295CustomPillInputBound) {
          inputEl.__v295CustomPillInputBound = true;
          inputEl.addEventListener('input', () => {
            requestAnimationFrame(() => syncEditModalCustomFieldOptionPills());
          });
        }

        // 2) 削除済み（removedSet）の既存ピルを除去し、残存ピルを収集
        const existingVals = new Set();
        getDirectOrInnerPillButtons(pillBar).forEach(btn => {
          const val = extractCleanPillOptionValue(btn);
          if (!val) return;
          btn.dataset.v295OptVal = val;
          if (removedSet.has(val)) {
            btn.remove();
            return;
          }
          if (btn.classList.contains('v295-custom-opt-pill') && !cfg.added.some(x => normalizeOptionValueText(x) === val)) {
            btn.remove();
            return;
          }
          existingVals.add(val);
        });

        // 3) ユーザー追加ピル（cfg.added）を描画＆選択状態同期
        const selectedSet = parseInputValuesSet(inputEl, isMulti);
        cfg.added.forEach(rawAddVal => {
          const addVal = normalizeOptionValueText(rawAddVal);
          if (!addVal || removedSet.has(addVal)) return;
          let customBtn = getDirectOrInnerPillButtons(pillBar).find(b => extractCleanPillOptionValue(b) === addVal);
          if (!customBtn) {
            customBtn = document.createElement('button');
            customBtn.type = 'button';
            customBtn.className = 'v295-custom-opt-pill';
            customBtn.dataset.v295OptVal = addVal;
            customBtn.textContent = addVal;
            customBtn.addEventListener('click', () => {
              const curScope = pillBar.dataset.v295ScopeKey || '';
              const st = _editOptUiStateByScope.get(curScope);
              if (st && st.delMode) return;
              applyPillValueToFieldInput(inputEl, addVal, pillBar.dataset.v295IsMulti === '1');
              requestAnimationFrame(() => syncEditModalCustomFieldOptionPills());
            });
            pillBar.appendChild(customBtn);
            existingVals.add(addVal);
          }
          if (customBtn.classList.contains('v295-custom-opt-pill')) {
            styleCustomAddedEditPill(customBtn, entryKind, role, addVal, selectedSet.has(addVal));
          }
        });

        // 3.5) 優先並び順（Event: Live / Online Live / リリイベ / ファンミ / 特典会、Full: Solo / Collab / Original / Live Action / Vocaloid）に整列
        const prefOrder = PREFERRED_PILL_ORDER_BY_SCOPE[scopeKey];
        if (Array.isArray(prefOrder) && prefOrder.length > 0) {
          const curBtns = getDirectOrInnerPillButtons(pillBar);
          if (curBtns.length > 1) {
            const rankOf = (b) => {
              const v = extractCleanPillOptionValue(b);
              const idx = prefOrder.indexOf(v);
              return idx >= 0 ? idx : (1000 + curBtns.indexOf(b));
            };
            const sortedBtns = curBtns.slice().sort((a, b) => rankOf(a) - rankOf(b));
            if (sortedBtns.some((b, i) => b !== curBtns[i])) {
              sortedBtns.forEach(b => pillBar.appendChild(b));
            }
          }
        }

        // 4) 削除モード中の「×」マーカー同期
        pillBar.classList.toggle('v295-pill-bar-del-mode', Boolean(uiState.delMode));
        getDirectOrInnerPillButtons(pillBar).forEach(btn => {
          const xSpan = btn.querySelector('.v295-pill-del-x');
          if (uiState.delMode) {
            btn.classList.add('v295-pill-del-target');
            if (!xSpan) {
              const sp = document.createElement('span');
              sp.className = 'v295-pill-del-x';
              sp.textContent = '×';
              sp.setAttribute('aria-hidden', 'true');
              btn.appendChild(sp);
            }
          } else {
            btn.classList.remove('v295-pill-del-target');
            if (xSpan) xSpan.remove();
          }
        });

        // 5) コラボ・共演の「登録名の削除」と同じ見出し右端の位置に「種別の編集」「種別の削除」ボタンを配置
        let hdrActions = labelNode.querySelector('.v295-opt-hdr-actions');
        if (!hdrActions) {
          labelNode.classList.add('v295-opt-label-row');
          hdrActions = document.createElement('span');
          hdrActions.className = 'v295-opt-hdr-actions';
          hdrActions.innerHTML =
            '<button type="button" data-v295-hdr-btn="edit" class="v295-opt-hdr-btn"></button>' +
            '<button type="button" data-v295-hdr-btn="del" class="v295-opt-hdr-btn"></button>';
          hdrActions.addEventListener('click', (ev) => {
            const b = ev.target && ev.target.closest ? ev.target.closest('[data-v295-hdr-btn]') : null;
            if (!b) return;
            ev.preventDefault();
            ev.stopPropagation();
            const curScope = pillBar.dataset.v295ScopeKey || scopeKey;
            const st = _editOptUiStateByScope.get(curScope);
            if (!st) return;
            const kindAct = b.getAttribute('data-v295-hdr-btn');
            if (kindAct === 'edit') {
              st.editOpen = !st.editOpen;
              if (st.editOpen) st.delMode = false;
            } else if (kindAct === 'del') {
              st.delMode = !st.delMode;
              if (st.delMode) st.editOpen = false;
              else {
                st.lastDeletedVal = '';
                st.lastDeletedUsedCnt = 0;
              }
            }
            syncEditModalCustomFieldOptionPills();
            if (st.editOpen) {
              const nextPanel = pillBar.nextElementSibling;
              const addInp = nextPanel && nextPanel.classList.contains('v295-opt-mgr-panel')
                ? nextPanel.querySelector('.v295-opt-add-input')
                : null;
              if (addInp) addInp.focus();
            }
          });
          labelNode.appendChild(hdrActions);
        }

        const editHdrBtn = hdrActions.querySelector('[data-v295-hdr-btn="edit"]');
        const delHdrBtn = hdrActions.querySelector('[data-v295-hdr-btn="del"]');
        if (editHdrBtn) {
          const wantEditTx = uiState.editOpen ? '編集を終了' : `${noun}の編集`;
          if (editHdrBtn.textContent !== wantEditTx) editHdrBtn.textContent = wantEditTx;
          editHdrBtn.classList.toggle('is-active-add', Boolean(uiState.editOpen));
        }
        if (delHdrBtn) {
          const wantDelTx = uiState.delMode ? '削除を終了' : `${noun}の削除`;
          if (delHdrBtn.textContent !== wantDelTx) delHdrBtn.textContent = wantDelTx;
          delHdrBtn.classList.toggle('is-active-del', Boolean(uiState.delMode));
        }

        // 6) pillBar 直下の編集パネル（新規追加 ＆ 既存表記の変更・一括統一）／削除パネル（復元 ＆ 一括変更）
        const adjNext = pillBar.nextElementSibling;
        let mgrPanel = (adjNext && adjNext.classList && adjNext.classList.contains('v295-opt-mgr-panel')) ? adjNext : null;
        const shouldShowPanel = Boolean(uiState.editOpen || uiState.delMode);

        if (!shouldShowPanel) {
          if (mgrPanel) mgrPanel.remove();
        } else {
          if (!mgrPanel) {
            mgrPanel = document.createElement('div');
            mgrPanel.className = 'v295-opt-mgr-panel';
            pillBar.insertAdjacentElement('afterend', mgrPanel);
          }

          const allCurrentPills = getDirectOrInnerPillButtons(pillBar)
            .map(extractCleanPillOptionValue)
            .filter(Boolean);
          const curCfgNow = getCustomFieldScopeConfig(scopeKey);
          const panelSig = JSON.stringify({
            scopeKey,
            editOpen: uiState.editOpen,
            delMode: uiState.delMode,
            removed: curCfgNow.removed,
            lastDel: uiState.lastDeletedVal,
            usedCnt: uiState.lastDeletedUsedCnt,
            remain: allCurrentPills
          });

          if (mgrPanel.dataset.v295Sig !== panelSig) {
            mgrPanel.dataset.v295Sig = panelSig;
            if (uiState.editOpen) {
              const renameRowHtml = allCurrentPills.length > 0
                ? `<div class="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60">` +
                    `<span class="text-[10.5px] font-bold opacity-80 shrink-0">名称変更・統一：</span>` +
                    `<select class="v295-opt-rename-from px-2 py-1 text-[11px]">` +
                      allCurrentPills.map(pv => `<option value="${escapeHtml(pv)}">${escapeHtml(pv)}</option>`).join('') +
                    `</select>` +
                    `<span class="text-[10.5px] opacity-60">→</span>` +
                    `<input type="text" class="v295-opt-rename-to flex-1 min-w-[120px] px-2.5 py-1 text-[11px]" placeholder="変更後の${escapeHtml(noun)}名..." />` +
                    `<button type="button" data-v295-panel-act="commit-rename" class="bg-purple-700 hover:bg-purple-800 text-white px-2.5 py-1 rounded-[4px] text-[11px] font-bold cursor-pointer">変更・統一</button>` +
                  `</div>`
                : '';

              mgrPanel.innerHTML =
                `<div class="space-y-1.5">` +
                  `<div class="flex flex-wrap items-center gap-1.5">` +
                    `<span class="text-[10.5px] font-bold opacity-80 shrink-0">新規追加：</span>` +
                    `<input type="text" class="v295-opt-add-input flex-1 min-w-[140px] px-2.5 py-1 text-[11px]" placeholder="追加する${escapeHtml(noun)}名を入力..." />` +
                    `<button type="button" data-v295-panel-act="commit-add" class="bg-purple-700 hover:bg-purple-800 text-white px-3 py-1 rounded-[4px] text-[11px] font-bold cursor-pointer">＋ 追加</button>` +
                    `<button type="button" data-v295-panel-act="cancel-edit" class="v295-opt-sub-btn px-2.5 py-1 rounded-[4px] text-[11px] font-bold cursor-pointer">完了</button>` +
                  `</div>` +
                  renameRowHtml +
                `</div>`;
            } else {
              const removedChipsHtml = curCfgNow.removed.length > 0
                ? `<div class="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">` +
                    `<span class="text-[10.5px] opacity-75 mr-0.5">削除済を戻す：</span>` +
                    curCfgNow.removed.map(rv =>
                      `<button type="button" data-v295-restore-val="${escapeHtml(rv)}" class="v295-opt-restore-chip px-2 py-0.5 rounded-[4px] text-[10.5px] font-bold cursor-pointer" title="クリックして候補に戻す">＋ ${escapeHtml(rv)}</button>`
                    ).join('') +
                  `</div>`
                : '';

              const canUnify = Boolean(
                uiState.lastDeletedVal &&
                uiState.lastDeletedUsedCnt > 0 &&
                allCurrentPills.length > 0 &&
                resolveCollectionAndPropForScope(entryKind, role)
              );
              const unifyHtml = canUnify
                ? `<div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">` +
                    `<span class="text-[10.5px] font-bold">既存データ ${uiState.lastDeletedUsedCnt}件の「${escapeHtml(uiState.lastDeletedVal)}」を統一：</span>` +
                    `<select class="v295-opt-unify-select px-2 py-0.5 text-[11px]">` +
                      allCurrentPills.map(pv => `<option value="${escapeHtml(pv)}">${escapeHtml(pv)}</option>`).join('') +
                    `</select>` +
                    `<button type="button" data-v295-panel-act="unify-records" class="bg-purple-700 hover:bg-purple-800 text-white px-2.5 py-0.5 rounded-[4px] text-[10.5px] font-bold cursor-pointer">${uiState.lastDeletedUsedCnt}件を一括変更</button>` +
                  `</div>`
                : '';

              mgrPanel.innerHTML =
                `<div class="space-y-1.5">` +
                  `<div class="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">` +
                    `<span class="font-bold text-rose-600 dark:text-rose-300">削除したい候補ピル（×）をクリックしてください</span>` +
                    `<button type="button" data-v295-panel-act="close-del" class="v295-opt-sub-btn px-2 py-0.5 rounded-[4px] text-[10.5px] font-bold cursor-pointer">完了</button>` +
                  `</div>` +
                  unifyHtml +
                  removedChipsHtml +
                `</div>`;
            }

            if (!mgrPanel.__v295PanelBound) {
              mgrPanel.__v295PanelBound = true;
              const triggerNativePillRefresh = () => {
                if (typeof window !== 'undefined' && window.__createEntryBridge) {
                  try {
                    if (pillBar.id === 'editPlatformPills' && typeof window.__createEntryBridge.renderPlatformPills === 'function') {
                      window.__createEntryBridge.renderPlatformPills();
                      return;
                    }
                    if (pillBar.id === 'editQuickTagPills' && typeof window.__createEntryBridge.renderQuickTagPills === 'function') {
                      window.__createEntryBridge.renderQuickTagPills();
                      return;
                    }
                  } catch (e) {}
                }
                syncEditModalCustomFieldOptionPills();
              };

              const commitNewOption = () => {
                const inp = mgrPanel.querySelector('.v295-opt-add-input');
                const newVal = normalizeOptionValueText((inp && inp.value) || '');
                if (!newVal) return;
                const curScope = pillBar.dataset.v295ScopeKey || scopeKey;
                const c = getCustomFieldScopeConfig(curScope);
                const nextAdded = c.added.includes(newVal) ? c.added : [...c.added, newVal];
                const nextRemoved = c.removed.filter(x => normalizeOptionValueText(x) !== newVal);
                saveCustomFieldScopeConfig(curScope, nextAdded, nextRemoved);
                applyPillValueToFieldInput(inputEl, newVal, pillBar.dataset.v295IsMulti === '1');
                if (inp) inp.value = '';
                if (typeof showToast === 'function') showToast(`✨ 「${newVal}」を追加しました`);
                triggerNativePillRefresh();
              };

              const commitRenameOption = () => {
                const fromSel = mgrPanel.querySelector('.v295-opt-rename-from');
                const toInp = mgrPanel.querySelector('.v295-opt-rename-to');
                const fromVal = normalizeOptionValueText((fromSel && fromSel.value) || '');
                const toVal = normalizeOptionValueText((toInp && toInp.value) || '');
                if (!fromVal || !toVal || fromVal === toVal) return;
                const curScope = pillBar.dataset.v295ScopeKey || scopeKey;
                const eKind = pillBar.dataset.v295EntryKind || entryKind;
                const eRole = pillBar.dataset.v295Role || role;
                const c = getCustomFieldScopeConfig(curScope);

                const curPills = getDirectOrInnerPillButtons(pillBar).map(extractCleanPillOptionValue);
                const nextAdded = c.added.filter(x => normalizeOptionValueText(x) !== fromVal);
                if (!curPills.includes(toVal) && !nextAdded.includes(toVal)) {
                  nextAdded.push(toVal);
                }
                const nextRemoved = c.removed.filter(x => normalizeOptionValueText(x) !== toVal);
                if (!nextRemoved.includes(fromVal)) nextRemoved.push(fromVal);
                saveCustomFieldScopeConfig(curScope, nextAdded, nextRemoved);

                const changed = bulkReplaceOptionValueInRecords(eKind, eRole, fromVal, toVal);
                const curInputSet = parseInputValuesSet(inputEl, pillBar.dataset.v295IsMulti === '1');
                if (curInputSet.has(fromVal)) {
                  if (pillBar.dataset.v295IsMulti === '1') {
                    const replacedArr = Array.from(curInputSet).map(v => v === fromVal ? toVal : v);
                    inputEl.value = Array.from(new Set(replacedArr)).join(', ');
                    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
                    inputEl.dispatchEvent(new Event('change', { bubbles: true }));
                  } else {
                    applyPillValueToFieldInput(inputEl, toVal, false);
                  }
                }
                if (typeof showToast === 'function') {
                  showToast(changed > 0
                    ? `✅ 「${fromVal}」→「${toVal}」へ変更し、既存 ${changed}件を統一しました`
                    : `✅ 「${fromVal}」→「${toVal}」へ変更しました`);
                }
                triggerNativePillRefresh();
              };

              mgrPanel.addEventListener('keydown', (ev) => {
                if (ev.key !== 'Enter') return;
                if (ev.target && ev.target.classList) {
                  if (ev.target.classList.contains('v295-opt-add-input')) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    commitNewOption();
                  } else if (ev.target.classList.contains('v295-opt-rename-to')) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    commitRenameOption();
                  }
                }
              });

              mgrPanel.addEventListener('click', (ev) => {
                const curScope = pillBar.dataset.v295ScopeKey || scopeKey;
                const st = _editOptUiStateByScope.get(curScope);
                const restBtn = ev.target && ev.target.closest ? ev.target.closest('[data-v295-restore-val]') : null;
                if (restBtn) {
                  ev.preventDefault();
                  ev.stopPropagation();
                  const rVal = normalizeOptionValueText(restBtn.getAttribute('data-v295-restore-val') || '');
                  if (rVal) {
                    const c = getCustomFieldScopeConfig(curScope);
                    const defRemArr = DEFAULT_REMOVED_OPTIONS_BY_SCOPE[curScope] || [];
                    const nextAdded = (defRemArr.includes(rVal) && !c.added.includes(rVal))
                      ? [...c.added, rVal]
                      : c.added;
                    saveCustomFieldScopeConfig(curScope, nextAdded, c.removed.filter(x => normalizeOptionValueText(x) !== rVal));
                    if (st && st.lastDeletedVal === rVal) {
                      st.lastDeletedVal = '';
                      st.lastDeletedUsedCnt = 0;
                    }
                    if (typeof showToast === 'function') showToast(`↩ 「${rVal}」を候補に戻しました`);
                    triggerNativePillRefresh();
                  }
                  return;
                }

                const actBtn = ev.target && ev.target.closest ? ev.target.closest('[data-v295-panel-act]') : null;
                if (!actBtn) return;
                ev.preventDefault();
                ev.stopPropagation();
                const act = actBtn.getAttribute('data-v295-panel-act');
                if (act === 'commit-add') {
                  commitNewOption();
                } else if (act === 'commit-rename') {
                  commitRenameOption();
                } else if (act === 'cancel-edit') {
                  if (st) st.editOpen = false;
                  syncEditModalCustomFieldOptionPills();
                } else if (act === 'close-del') {
                  if (st) {
                    st.delMode = false;
                    st.lastDeletedVal = '';
                    st.lastDeletedUsedCnt = 0;
                  }
                  syncEditModalCustomFieldOptionPills();
                } else if (act === 'unify-records' && st && st.lastDeletedVal) {
                  const sel = mgrPanel.querySelector('.v295-opt-unify-select');
                  const toVal = normalizeOptionValueText((sel && sel.value) || '');
                  if (!toVal) return;
                  const eKind = pillBar.dataset.v295EntryKind || entryKind;
                  const eRole = pillBar.dataset.v295Role || role;
                  const oldVal = st.lastDeletedVal;
                  const changed = bulkReplaceOptionValueInRecords(eKind, eRole, oldVal, toVal);
                  if (normalizeOptionValueText(inputEl.value) === oldVal) {
                    applyPillValueToFieldInput(inputEl, toVal, false);
                  }
                  st.lastDeletedVal = '';
                  st.lastDeletedUsedCnt = 0;
                  if (typeof showToast === 'function') {
                    showToast(`✅ 既存データ ${changed}件を「${toVal}」に統一しました`);
                  }
                  triggerNativePillRefresh();
                }
              });
            }
          }
        }
      });
    } finally {
      // 最優先で再入防止フラグを解除し、万が一後続で例外が起きても二度とロックしないようにする
      _syncingEditCustomPills = false;
      if (editModalEl && Array.isArray(editModalEl.__v290TcVisObsList)) {
        editModalEl.__v290TcVisObsList.forEach(o => { try { o.takeRecords(); } catch (e) {} });
      }
      if (typeof window !== 'undefined' && typeof window.__drainDesign2ColorObservers === 'function') {
        try { window.__drainDesign2ColorObservers(); } catch (e) {}
      }
    }
  }
  window.__syncEditModalCustomFieldOptionPills = syncEditModalCustomFieldOptionPills;

  function attachEditModalAndPersistenceHooks() {
    ensureCustomFieldOptionsObject();
    const editModalEl = document.getElementById('editModal');
    if (editModalEl && !editModalEl.__v290TcVisObserved && typeof MutationObserver === 'function') {
      editModalEl.__v290TcVisObserved = true;
      let microScheduled = false;
      let rafScheduled = false;

      const runAllEditModalSyncs = () => {
        try { syncEditModalTwitCastingStatusUI(); } catch (e) {}
        try { syncEditModalCustomFieldOptionPills(); } catch (e) {}
        const dmNow = getActiveHtmlDesignAttr();
        if (typeof window.__syncDesign2InlineColors === 'function' && (dmNow === '2' || dmNow === '4')) {
          try { window.__syncDesign2InlineColors(); } catch (e) {}
        }
      };

      const scheduleTcEditSync = () => {
        if (_mountingEditTcBar || _syncingEditCustomPills) return;
        if (!microScheduled) {
          microScheduled = true;
          Promise.resolve().then(() => {
            microScheduled = false;
            runAllEditModalSyncs();
          });
        }
        if (!rafScheduled) {
          rafScheduled = true;
          requestAnimationFrame(() => {
            rafScheduled = false;
            runAllEditModalSyncs();
          });
        }
      };

      const obsRootAttr = new MutationObserver(scheduleTcEditSync);
      obsRootAttr.observe(editModalEl, { attributes: true, attributeFilter: ['class', 'style'] });
      const obsTree = new MutationObserver(scheduleTcEditSync);
      obsTree.observe(editModalEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
      editModalEl.__v290TcVisObsList = [obsRootAttr, obsTree];

      editModalEl.addEventListener('input', (ev) => {
        const t = ev && ev.target;
        if (t && t.tagName === 'INPUT') {
          syncEditModalTwitCastingStatusUI();
          scheduleTcEditSync();
        }
      });

      editModalEl.addEventListener('click', (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button, [onclick]') : null;
        if (btn && !btn.closest('.v295-opt-hdr-actions, .v295-opt-mgr-panel')) {
          scheduleTcEditSync();
        }
        if (!_editModalTcState.userTouched || !btn || btn.hasAttribute('data-tc-status')) return;
        const label = String(btn.textContent || '').trim();
        if (btn.type === 'submit' || /^(?:保存|保存する|保存して一覧へ|反映のみ|更新|更新する|登録|登録する|追加|追加する)$/.test(label)) {
          setTimeout(() => {
            const changed = flushPendingEditModalTcVisibilityToData();
            if (changed) {
              if (typeof window.markPendingChanges === 'function') window.markPendingChanges(0);
              else if (typeof saveStateToLocal === 'function') saveStateToLocal(true);
            }
          }, 0);
        }
      });
    }

    if (typeof window.saveStateToLocal === 'function' && !window.saveStateToLocal.__v241TcVisHooked) {
      const origSaveLocal = window.saveStateToLocal;
      const wrappedSaveLocal = function (isUserEdit) {
        if (isUserEdit && _editModalTcState.activeUrlInput) {
          try { flushPendingEditModalTcVisibilityToData(); } catch (e) {}
        }
        return origSaveLocal.apply(this, arguments);
      };
      wrappedSaveLocal.__v241TcVisHooked = true;
      window.saveStateToLocal = wrappedSaveLocal;
    }

    if (typeof window.markPendingChanges === 'function' && !window.markPendingChanges.__v241TcVisHooked) {
      const origMarkPending = window.markPendingChanges;
      const wrappedMarkPending = function () {
        if (_editModalTcState.activeUrlInput) {
          try { flushPendingEditModalTcVisibilityToData(); } catch (e) {}
        }
        return origMarkPending.apply(this, arguments);
      };
      wrappedMarkPending.__v241TcVisHooked = true;
      window.markPendingChanges = wrappedMarkPending;
    }

    ['openCreateModal', 'openManageEditModal', 'openEditModal', 'switchCreateModalKind'].forEach(fnName => {
      if (typeof window[fnName] === 'function' && !window[fnName].__v309CustomOptHooked) {
        const origFn = window[fnName];
        const wrappedFn = function () {
          const res = origFn.apply(this, arguments);
          try { syncEditModalTwitCastingStatusUI(); } catch (e) {}
          try { syncEditModalCustomFieldOptionPills(); } catch (e) {}
          requestAnimationFrame(() => {
            try { syncEditModalTwitCastingStatusUI(); } catch (e) {}
            try { syncEditModalCustomFieldOptionPills(); } catch (e) {}
          });
          return res;
        };
        wrappedFn.__v309CustomOptHooked = true;
        Object.keys(origFn).forEach(k => {
          if (k.startsWith('__') && !(k in wrappedFn)) wrappedFn[k] = origFn[k];
        });
        window[fnName] = wrappedFn;
      }
    });

    try { syncEditModalTwitCastingStatusUI(); } catch (e) {}
    try { syncEditModalCustomFieldOptionPills(); } catch (e) {}
  }

  attachEditModalAndPersistenceHooks();
  window.addEventListener('load', attachEditModalAndPersistenceHooks, { once: true });
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(attachEditModalAndPersistenceHooks, 0), { once: true });
  } else {
    setTimeout(attachEditModalAndPersistenceHooks, 0);
  }
})();

// =========================================================================
// 外部リンク（ツイキャス・YouTube・ニコニコ・X等）のモーダル限定表示 ＆ 右下小サイズ配置 (v189)
// - メイン画面（各タブの一覧・ギャラリー・ランキング・インデックス履歴行）からは直接外部リンクを出さずモーダル起動に統一
// - 個別詳細モーダル（#detailModal）では外部リンクを右下に小さめ（.modal-discreet-ext-link）に集約表示
// =========================================================================
(function bindModalOnlyBottomRightDiscreetLinks() {
  let _activeSingleRecordCtx = null; // { kind, item }
  let _lastModalSingleRecordCtx = null;

  function detectExternalUrlPlatform(rawUrl) {
    const u = String(rawUrl || '').trim();
    if (/twitcasting\.tv/i.test(u)) return 'twitcasting';
    if (/youtu\.be|youtube\.com/i.test(u)) return 'youtube';
    if (/nicovideo\.jp|nico\.ms/i.test(u)) return 'nicovideo';
    if (/(?:x\.com|twitter\.com|fxtwitter\.com|vxtwitter\.com)\//i.test(u)) return 'x';
    return 'other';
  }

  function getExternalPlatformSvgHtml(plat) {
    if (plat === 'youtube') {
      return '<svg class="ext-plat-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><polygon points="10 9.2 15.5 12 10 14.8 10 9.2" fill="currentColor" stroke="none"/></svg>';
    }
    if (plat === 'twitcasting') {
      return '<svg class="ext-plat-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 18a9 9 0 0 1 9-9"/><path d="M5 13a4 4 0 0 1 4-4"/><circle cx="5.5" cy="18.5" r="1.5" fill="currentColor" stroke="none"/><rect x="3" y="4" width="18" height="16" rx="3"/></svg>';
    }
    if (plat === 'nicovideo') {
      return '<svg class="ext-plat-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="m8 2 4 4 4-4"/></svg>';
    }
    if (plat === 'x') {
      return '<svg class="ext-plat-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>';
    }
    return '';
  }

  window.__detectExternalUrlPlatform = detectExternalUrlPlatform;
  window.__getExternalPlatformSvgHtml = getExternalPlatformSvgHtml;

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

  let _extUrlIndexMap = null;
  let _extUrlIndexSig = '';

  function ensureExternalUrlLookupIndex() {
    if (typeof appData !== 'object' || !appData) return null;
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
    const sig = defs.map(([, ck]) => {
      const a = appData[ck];
      if (!Array.isArray(a) || !a.length) return '0';
      const firstUid = (a[0] && (a[0]._uid || a[0].sortKey)) || '';
      const lastUid = (a[a.length - 1] && (a[a.length - 1]._uid || a[a.length - 1].sortKey)) || '';
      return `${a.length}:${firstUid}:${lastUid}`;
    }).join('|');

    if (_extUrlIndexMap && _extUrlIndexSig === sig) {
      return _extUrlIndexMap;
    }
    const mp = new Map();
    for (const [kind, colKey] of defs) {
      const arr = Array.isArray(appData[colKey]) ? appData[colKey] : [];
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (!it) continue;
        const itUrl = (kind === 'stream' && typeof resolveStreamArchiveUrl === 'function')
          ? resolveStreamArchiveUrl(it)
          : String(it.url || '').trim();
        if (itUrl) {
          const nk = normalizeLookupUrl(itUrl);
          if (nk && !mp.has(nk)) mp.set(nk, { kind, item: it });
        }
      }
    }
    _extUrlIndexMap = mp;
    _extUrlIndexSig = sig;
    return mp;
  }

  function findRecordByExternalUrl(rawUrl) {
    const key = normalizeLookupUrl(rawUrl);
    if (!key) return null;
    const mp = ensureExternalUrlLookupIndex();
    return mp ? (mp.get(key) || null) : null;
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
    const titleNode = rowEl.querySelector('.detail-title-clamp, .log-title-clamp, .truncate:not(.ui-rank-badge), .font-bold:not(.ui-rank-badge)');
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
    if (anchorEl.classList && anchorEl.classList.contains('stream-ext-link-pill')) {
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

  function findSetlistActionTrigger(targetNode) {
    if (!targetNode || typeof targetNode.closest !== 'function') return null;
    if (targetNode.closest('nav, thead, #mainTabNav, #editModal, #wrappedModal, #imageLightboxOverlay')) return null;

    // 1) 明示的なセットリスト起動属性・専用クラス（<button> / <span> / <a> いずれにも対応）
    const explicit = targetNode.closest(
      '[onclick*="openStreamSetlistModal"], [onclick*="openEventSetlistModal"], [onclick*="showSetlistDetailModal"], .ev-setlist-btn, [data-open-setlist]'
    );
    if (explicit && !/^(?:TR|TBODY|TABLE|THEAD|SECTION|MAIN)$/i.test(explicit.tagName)) {
      return explicit;
    }

    // 2) カレンダー等のセトリ補助表示（onclick付き、または個別予定行・カード内）
    const calSub = targetNode.closest('.cal-setlist-sub');
    if (calSub && !/^(?:TR|TBODY|TABLE)$/i.test(calSub.tagName)) {
      if (calSub.getAttribute('onclick') || calSub.closest('tr, [onclick*="openAutoCalItemDetail"], .mv-gallery-card')) {
        return calSub;
      }
    }

    // 3) title="セットリストを開く" 等を持つピル／ボタン要素
    const titled = targetNode.closest('[title*="セットリスト"], [aria-label*="セットリスト"]');
    if (
      titled &&
      !/^(?:TR|TD|TH|TBODY|TABLE|SECTION|MAIN)$/i.test(titled.tagName) &&
      !(titled.querySelector && titled.querySelector('img, canvas, table, tr, td'))
    ) {
      return titled;
    }

    // 4) 「Setlist (14) ›」等のテキストを持つピル要素（内側 <span> クリック時は外側のボタン／ピル要素まで辿る）
    if (!targetNode.closest('tbody tr, .mv-gallery-card, [onclick*="openAutoCalItemDetail"], #detailModalBody')) {
      return null;
    }
    let cur = targetNode.nodeType === 1 ? targetNode : targetNode.parentElement;
    let bestMatch = null;
    while (cur && cur !== document.body) {
      if (/^(?:TD|TH|TR|TBODY|TABLE|SECTION|MAIN)$/i.test(cur.tagName)) break;
      if (cur.id === 'detailModalBody' || (cur.classList && cur.classList.contains('mv-gallery-card'))) break;
      if (cur.querySelector && cur.querySelector('img, canvas, table, tr, td')) break;
      const tx = String(cur.textContent || '').replace(/\s+/g, ' ').trim();
      if (/^(?:🎤\s*)?(?:Setlist|セットリスト|セトリ)\s*[(（]\s*\d+(?:\s*曲)?\s*[)）]\s*[›▸>»]?$/i.test(tx)) {
        bestMatch = cur;
      }
      cur = cur.parentElement;
    }
    return bestMatch;
  }

  window.__findSetlistActionTrigger = findSetlistActionTrigger;

  function executeDirectSetlistOpenFromTrigger(triggerEl, ev) {
    if (!triggerEl) return false;
    const oc = String(triggerEl.getAttribute('onclick') || '');

    // 1) onclick に既に openStreamSetlistModal / openEventSetlistModal / showSetlistDetailModal が指定されている場合
    if (/\b(?:openStreamSetlistModal|openEventSetlistModal|showSetlistDetailModal)\b/.test(oc)) {
      if (typeof triggerEl.onclick === 'function') {
        triggerEl.onclick.call(triggerEl, ev);
        return true;
      }
      const mSt = oc.match(/openStreamSetlistModal\(\s*(['"])([^'"]+)\1\s*\)/);
      if (mSt && typeof window.openStreamSetlistModal === 'function') {
        window.openStreamSetlistModal(mSt[2]);
        return true;
      }
      const mEv = oc.match(/openEventSetlistModal\(\s*(['"])([\s\S]*?)\1\s*,\s*(['"])([\s\S]*?)\3\s*\)/);
      if (mEv && typeof window.openEventSetlistModal === 'function') {
        window.openEventSetlistModal(mEv[2], mEv[4]);
        return true;
      }
    }

    // 2) onclick に st_xxx / ev_xxx の UID がある場合（詳細モーダル関数が割当られていた場合でもセトリを直接開く）
    const mUid = oc.match(/['"]((st|ev)_[A-Za-z0-9_-]+)['"]/);
    if (mUid) {
      if (mUid[2] === 'st' && typeof window.openStreamSetlistModal === 'function') {
        window.openStreamSetlistModal(mUid[1]);
        return true;
      }
      if (mUid[2] === 'ev' && typeof window.openEventSetlistModal === 'function' && appData && Array.isArray(appData.events)) {
        const evHit = appData.events.find(x => x && x._uid === mUid[1]);
        if (evHit) {
          window.openEventSetlistModal(evHit.dateStr || '', cleanSingleLineField(evHit.title || ''));
          return true;
        }
      }
    }

    // 3) 親の行（<tr>）・カード・予定行から対象配信／イベントを特定してセットリストモーダルを直接起動
    const rowOrCard = triggerEl.closest('tr, .mv-gallery-card, [onclick*="openAutoCalItemDetail"], [onclick]');
    const matched = rowOrCard ? findRecordByUidOrRowText(rowOrCard) : null;
    if (matched && matched.item) {
      if (matched.kind === 'stream' && matched.item._uid && typeof window.openStreamSetlistModal === 'function') {
        window.openStreamSetlistModal(matched.item._uid);
        return true;
      }
      if (matched.kind === 'event' && typeof window.openEventSetlistModal === 'function') {
        window.openEventSetlistModal(matched.item.dateStr || '', cleanSingleLineField(matched.item.title || ''));
        return true;
      }
    }

    return false;
  }

  function bindClickableContainerIfNeeded(containerEl, matched) {
    if (!containerEl || !matched || containerEl.getAttribute('onclick') || containerEl.dataset.modalRowBound) return;
    if (containerEl.querySelector && containerEl.querySelector('[onclick*="openSingleReleaseModal"]')) return;
    containerEl.dataset.modalRowBound = '1';
    containerEl.classList.add('cursor-pointer');
    if (containerEl.tagName === 'TR') containerEl.classList.add('hover:bg-purple-50/40');
    containerEl.addEventListener('click', (ev) => {
      if (ev.target && ev.target.closest) {
        if (findSetlistActionTrigger(ev.target)) return;
        const hitAct = ev.target.closest('button, input, select, textarea, a, label, [onclick]');
        if (hitAct && hitAct !== containerEl) return;
      }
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
        a.setAttribute('data-ext-platform', detectExternalUrlPlatform(href));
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

  // -------------------------------------------------------------------------
  // v298 詳細モーダル上部の区分ジャンプ凡例ハイライト統一（枠の長さ別 ＆ 時間帯別 ＆ 種別別 等）
  //      - デザイン1（1 · ライン）：時間帯別と完全同一の四角スウォッチ＋色文字＋選択2pxカラー下線形式に統一
  //      - デザイン2〜4：丸ドット付きカプセルピル＋選択塗りつぶし白文字形式に統一
  //      - modals.js 内部のローカル openDetailModal 呼び出しも MutationObserver で100%即時捕捉
  // -------------------------------------------------------------------------
  let _groupedModalFocusState = {
    modalTitle: '',
    focusedKey: ''
  };
  let _normalizingGroupedJumpPills = false;
  let _lastChartClickedDatasetLabel = '';
  let _lastChartClickedAt = 0;

  function resolveGroupedModalPillHex(labelPart, modalTitle, fallbackColorStr, dark) {
    const lbl = String(labelPart || '').trim();
    const mTitle = String(modalTitle || '');
    if (lbl) {
      if (isTimeOfDayChartLabel(lbl)) {
        const todHex = resolveCalmTimeOfDayHex(lbl, dark);
        if (todHex) return todHex;
      }
      const durRng = parseStreamDurationLabelSec(lbl);
      if (durRng) {
        return resolveCanonicalDurationStopColor(durRng.minSec, dark);
      }
      if (/Short|ショート/i.test(mTitle)) {
        const shHex = resolveCalmShortCatHex(lbl, dark);
        if (shHex) return shHex;
      }
      if (/Full|動画|MV/i.test(mTitle)) {
        const fvHex = resolveCalmFullVideoTypeHex(lbl, dark);
        if (fvHex) return fvHex;
      }
      if (/セットリスト|歌唱|歌枠/i.test(mTitle)) {
        const slHex = resolveCalmSetlistTypeHex(lbl, dark);
        if (slHex) return slHex;
      }
      if (/イベント|ライブ|開催/i.test(mTitle)) {
        return resolveDistinctEventTypeHex(lbl, dark);
      }
      if (/YouTube|Youtube/i.test(mTitle)) {
        return resolveUnifiedYoutubeChHex(lbl, dark);
      }
      if (/Release|リリース/i.test(mTitle)) {
        return resolveUnifiedReleaseTypeHex(lbl, dark);
      }
      if (/配信/.test(mTitle)) {
        return resolveDistinctStreamCatHex(lbl, dark);
      }
      const anyTod = resolveCalmTimeOfDayHex(lbl, dark);
      if (anyTod) return anyTod;
      const anyFv = resolveCalmFullVideoTypeHex(lbl, dark);
      if (anyFv) return anyFv;
      const anySh = resolveCalmShortCatHex(lbl, dark);
      if (anySh) return anySh;
    }
    const rgba = parseCssColorToRgba(fallbackColorStr || '');
    if (rgba) return rgbToHexStr(rgba[0], rgba[1], rgba[2]);
    return dark ? '#986ed6' : '#8b6cd1';
  }

  function resolveReadableLineLabelHex(baseHex, labelPart, dark) {
    if (dark) return baseHex;
    if (/^朝/.test(String(labelPart || '').trim())) return '#c29438';
    const rgba = parseCssColorToRgba(baseHex);
    if (!rgba) return baseHex;
    const [h, s, l] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    if (l > 0.66) {
      const [r, g, b] = hslToRgb(h, Math.min(0.66, s * 1.05), 0.52);
      return rgbToHexStr(r, g, b);
    }
    return baseHex;
  }

  function resolveFocusedFillHexForReadability(baseHex, labelPart, dark) {
    if (!dark && /^朝/.test(String(labelPart || '').trim())) {
      return '#cfa042';
    }
    const rgba = parseCssColorToRgba(baseHex);
    if (!rgba) return baseHex;
    const [h, s, l] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    if (l > 0.70) {
      const [r, g, b] = hslToRgb(h, Math.min(0.68, s * 1.06), 0.58);
      return rgbToHexStr(r, g, b);
    }
    return baseHex;
  }

  function isNonTransparentCssColor(colVal) {
    const s = String(colVal || '').trim().toLowerCase();
    if (!s || s === 'transparent' || s === 'none' || s === 'initial' || s === 'inherit') return false;
    if (/^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0(?:\.0+)?\s*\)$/.test(s)) return false;
    return true;
  }

  function detectNativeFocusedJumpPillIndex(btns) {
    if (!Array.isArray(btns) || btns.length < 2) return -1;
    const signals = btns.map(btn => {
      const cls = String(btn.className || '');
      const st = btn.style || {};
      const hasActiveAttr =
        btn.getAttribute('data-active') === '1' ||
        btn.getAttribute('aria-current') === 'true' ||
        btn.getAttribute('aria-pressed') === 'true' ||
        /\b(?:is-active|is-focused|ring-1|ring-2)\b/.test(cls);
      const hasVisibleBottomBorder =
        (isNonTransparentCssColor(st.borderBottomColor) && st.borderBottomWidth !== '0px' && st.borderBottomStyle !== 'none') ||
        (/\bborder-b(?:-[24])?\b/.test(cls) && !/\bborder-transparent\b/.test(cls));
      const hasVisibleBoxBorder =
        isNonTransparentCssColor(st.borderTopColor) && st.borderTopWidth !== '0px' && st.borderTopStyle !== 'none';
      const bgLow = String(st.backgroundColor || '').trim().toLowerCase();
      const hasVisibleBg =
        isNonTransparentCssColor(bgLow) &&
        bgLow !== '#fff' &&
        bgLow !== '#ffffff' &&
        !/^rgb\(\s*255\s*,\s*255\s*,\s*255\s*\)$/.test(bgLow);
      const hasVisibleShadow = Boolean(st.boxShadow && st.boxShadow !== 'none');
      return { hasActiveAttr, hasVisibleBottomBorder, hasVisibleBoxBorder, hasVisibleBg, hasVisibleShadow };
    });

    const pickSingleTrue = (pred) => {
      const hits = [];
      signals.forEach((sg, idx) => { if (pred(sg)) hits.push(idx); });
      return hits.length === 1 ? hits[0] : -1;
    };

    let hitIdx = pickSingleTrue(s => s.hasActiveAttr);
    if (hitIdx >= 0) return hitIdx;
    hitIdx = pickSingleTrue(s => s.hasVisibleBottomBorder);
    if (hitIdx >= 0) return hitIdx;
    hitIdx = pickSingleTrue(s => s.hasVisibleBoxBorder || s.hasVisibleShadow);
    if (hitIdx >= 0) return hitIdx;
    hitIdx = pickSingleTrue(s => s.hasVisibleBg);
    if (hitIdx >= 0) return hitIdx;

    // 直前のグラフクリックでセグメントラベルが記録されている場合のフォールバック照合
    if (_lastChartClickedDatasetLabel && (Date.now() - _lastChartClickedAt < 1200)) {
      const hintNorm = _lastChartClickedDatasetLabel.normalize('NFKC').trim().toLowerCase();
      const hintHead = hintNorm.split(/[\s(（]/)[0];
      const byExact = btns.findIndex(b => {
        const tx = String(b.textContent || '').normalize('NFKC').toLowerCase();
        return tx.includes(hintNorm) || (hintHead && tx.includes(hintHead));
      });
      if (byExact >= 0) return byExact;
    }
    return -1;
  }

  function tuneJumpHexForActiveDesign(rawHex, dMode, dark) {
    if (dMode === '4') return tuneHexForDesign4Pastel(rawHex, dark, false);
    if (dMode === '3') return tuneHexForDesign3Velvet(rawHex, dark);
    if (dMode === '2') return tuneHexForDesign2Calm(rawHex, dark);
    return rawHex;
  }

  function findSectionTargetForJumpKey(bodyEl, keyStr, idxFallback) {
    if (!bodyEl || !keyStr) return null;
    const norm = (s) => String(s || '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
    const wantFull = norm(keyStr);
    const wantHead = wantFull.split(/[\s(（]/)[0];

    const durHit = Array.from(bodyEl.querySelectorAll('[data-dur-group-bucket]'))
      .find(el => norm(el.getAttribute('data-dur-group-bucket')) === wantFull);
    if (durHit) return durHit;

    // 各テーブルカード直前の見出し行（┃ 朝 (5-9時) や .modal-cat-sec-hdr 等）を探索
    const tables = Array.from(bodyEl.querySelectorAll('table.detail-modal-table, .sec-table-wrap table'));
    const secCandidates = [];
    tables.forEach(tbl => {
      const wrap = tbl.closest('.sec-table-wrap') || tbl.parentElement;
      if (!wrap) return;
      let secBlock = wrap;
      if (wrap.previousElementSibling && !wrap.previousElementSibling.querySelector('table')) {
        const prev = wrap.previousElementSibling;
        if (!prev.classList.contains('modal-sticky-jump-bar')) {
          secBlock = prev;
        }
      } else if (wrap.parentElement && wrap.parentElement !== bodyEl && wrap.parentElement.children.length <= 3) {
        secBlock = wrap.parentElement;
      }
      secCandidates.push({ secBlock, wrap });
    });

    for (let i = 0; i < secCandidates.length; i++) {
      const { secBlock } = secCandidates[i];
      const hdrNode = secBlock.querySelector('.modal-cat-sec-hdr, h4, h5') || secBlock;
      const hdrTx = norm(hdrNode.textContent || '');
      if (hdrTx && (hdrTx.includes(wantFull) || (wantHead && hdrTx.startsWith(wantHead)))) {
        return secBlock;
      }
    }
    if (Number.isFinite(idxFallback) && idxFallback >= 0 && idxFallback < secCandidates.length) {
      return secCandidates[idxFallback].secBlock;
    }
    return null;
  }

  let _programmaticModalJumpUntil = 0;

  function scrollModalBodyToTargetWithStickyClearance(bodyEl, targetEl, smooth = true) {
    if (!bodyEl || !targetEl) return false;
    const bodyRect = bodyEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    // #detailModalJumpSlot へ分離後は bodyEl 内ジャンプバー高さは 0
    const inBodyJump = bodyEl.querySelector('.modal-sticky-jump-bar:not(.modal-hidden-ctrl)');
    const jumpH = inBodyJump ? (inBodyJump.offsetHeight || 0) : 0;
    const scaleY = (bodyRect.height > 0 && bodyEl.clientHeight > 0)
      ? (bodyRect.height / bodyEl.clientHeight || 1)
      : 1;
    const nextTop = Math.max(0, bodyEl.scrollTop + ((targetRect.top - bodyRect.top) / scaleY) - jumpH - 6);
    _programmaticModalJumpUntil = Date.now() + (smooth ? 460 : 120);
    if (smooth && typeof bodyEl.scrollTo === 'function') {
      bodyEl.scrollTo({ top: nextTop, behavior: 'smooth' });
    } else {
      bodyEl.scrollTop = nextTop;
    }
    return true;
  }

  function applyUnifiedJumpPillStylesToGroup(btns, modalTitle) {
    if (!Array.isArray(btns) || !btns.length) return;
    const dark = typeof isDarkMode === 'function' && isDarkMode();
    const dMode = getCurrentChartDesignMode();
    const curFocusedKey = _groupedModalFocusState.focusedKey || '';

    const parentRow = btns[0].parentElement;
    if (parentRow && parentRow.classList) {
      parentRow.classList.remove('gap-1', 'gap-1.5', 'gap-2');
      parentRow.classList.add('gap-x-3.5', 'gap-y-1.5');
    }

    btns.forEach(btn => {
      const key = btn.dataset.v295JumpKey || '';
      const meta = btn.dataset.v295JumpMeta || '';
      const fbCol = btn.dataset.v295OrigSwatchCol || '';
      const rawBHex = resolveGroupedModalPillHex(key, modalTitle, fbCol, dark);
      const bHex = tuneJumpHexForActiveDesign(rawBHex, dMode, dark);
      const isFocused = Boolean(curFocusedKey && key === curFocusedKey);

      btn.__v280OrigInline = null;
      btn.__v280AppliedInline = null;
      btn.setAttribute('data-jump-focused', isFocused ? '1' : '0');
      btn.dataset.v295ResolvedHex = bHex;

      const lblHex = resolveReadableLineLabelHex(bHex, key, dark);
      const wantLineClass = 'modal-d1-line-jump-btn inline-flex items-center gap-1.5 px-1 py-0.5 text-[11.5px] font-bold transition cursor-pointer';
      const wantLineStyle = `background:transparent;border-top:none;border-left:none;border-right:none;border-radius:0;box-shadow:none;border-bottom:2px solid ${isFocused ? bHex : 'transparent'};`;
      const wantLineHtml =
        `<span class="modal-d1-line-swatch w-2.5 h-2.5 rounded-[2px] shrink-0" style="background-color:${bHex};"></span>` +
        `<span style="color:${lblHex};">${escapeHtml(key)}</span>` +
        (meta ? `<span class="font-mono font-semibold text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(meta)}</span>` : '');

      if (btn.className !== wantLineClass) btn.className = wantLineClass;
      if (btn.dataset.v295AppliedStyle !== wantLineStyle) {
        btn.style.cssText = wantLineStyle;
        btn.dataset.v295AppliedStyle = wantLineStyle;
      }
      if (btn.dataset.v295AppliedHtml !== wantLineHtml) {
        btn.innerHTML = wantLineHtml;
        btn.dataset.v295AppliedHtml = wantLineHtml;
      }
    });

    if (typeof window.__syncDesign2InlineColors === 'function' && (dMode === '2' || dMode === '4')) {
      try { window.__syncDesign2InlineColors(); } catch (e) {}
    }
  }

  function extractSwatchColorFromJumpItem(itemEl) {
    if (!itemEl || !itemEl.querySelector) return '';
    const swEl = itemEl.querySelector('span[style], i[style], div[style]');
    if (swEl && swEl.style) {
      const c = swEl.style.backgroundColor || swEl.style.background || swEl.style.color || '';
      if (c) return c;
    }
    if (itemEl.style) {
      return itemEl.style.borderBottomColor || itemEl.style.borderColor || itemEl.style.color || '';
    }
    return '';
  }

  function normalizeGroupedModalJumpBadges(isFreshOpen = false) {
    if (_normalizingGroupedJumpPills || typeof document === 'undefined') return;
    const modalEl = document.getElementById('detailModal');
    const bodyEl = document.getElementById('detailModalBody');
    const jumpSlot = document.getElementById('detailModalJumpSlot');
    if (!modalEl || !bodyEl) return;
    if (modalEl.querySelector('[data-dur-jump-pill]')) return;

    const firstTable = bodyEl.querySelector('table.detail-modal-table, .sec-table-wrap, table');
    if (!firstTable) return;

    const modalTitle = String((document.getElementById('detailModalTitle') && document.getElementById('detailModalTitle').textContent) || '').trim();

    // 既に #detailModalJumpSlot に移動済みのピルがある場合はデザイン切替・再描画用に再スタイリングのみ行う
    const existingSlotPills = jumpSlot ? Array.from(jumpSlot.querySelectorAll('[data-v295-jump-pill="1"]')) : [];
    if (!isFreshOpen && existingSlotPills.length >= 2 && bodyEl.querySelector('[data-v320-body-stamp]')) {
      _normalizingGroupedJumpPills = true;
      try {
        applyUnifiedJumpPillStylesToGroup(existingSlotPills, modalTitle);
      } finally {
        _d2ColorObserversList.forEach(o => { try { o.takeRecords(); } catch (e) {} });
        _normalizingGroupedJumpPills = false;
      }
      return;
    }

    let candidateBtns = Array.from(bodyEl.querySelectorAll('button, a[onclick], [role="button"]')).filter(btn => {
      if (!btn || btn.closest('table, .sec-table-wrap, .seg-wrap, .seg-wrap-sm, .modal-bottom-right-links, .modal-cat-sec-hdr')) return false;
      const relPos = btn.compareDocumentPosition(firstTable);
      if (!(relPos & Node.DOCUMENT_POSITION_FOLLOWING)) return false;
      if (btn.dataset && btn.dataset.v295JumpPill === '1') return true;
      const rawTx = String(btn.textContent || '').replace(/\s+/g, ' ').trim();
      if (!rawTx) return false;
      if (/^(?:日付|日時|投稿日|配信日時|開催日|リリース日|時間|長さ|曲数|回数|並び順|ソート)\s*[：:]|(?:昇順|降順)\s*[↑↓]?$/.test(rawTx)) return false;
      const oc = String(btn.getAttribute('onclick') || '');
      if (/Sort|sortOrder/i.test(oc)) return false;
      if (/^すべて(?:\s+\d+)?$/.test(rawTx)) return false;
      const hasSwatchEl = Boolean(btn.querySelector('span[style*="background"], span[style*="color"], i[style*="background"], div[style*="background"], .rounded-\[2px\], .w-2\.5'));
      const hasMarkerChar = /^[■●◆▪▫✦]/.test(rawTx);
      const hasCountUnit = /\d[\d,.]*\s*(?:回|件|本|曲|枠|作)(?![A-Za-z0-9_])/.test(rawTx);
      const hasJumpOc = /(?:scroll|jump|Group|Section|detail)/i.test(oc);
      return hasSwatchEl || hasMarkerChar || (hasJumpOc && hasCountUnit);
    });

    if (candidateBtns.length < 2) {
      const preDivs = Array.from(bodyEl.querySelectorAll('div')).filter(d => {
        if (d === bodyEl || d.contains(firstTable) || d.closest('table, .sec-table-wrap, .seg-wrap, .seg-wrap-sm, .modal-cat-sec-hdr')) return false;
        return Boolean(d.compareDocumentPosition(firstTable) & Node.DOCUMENT_POSITION_FOLLOWING);
      });
      for (let i = 0; i < preDivs.length; i++) {
        const rowDiv = preDivs[i];
        const kids = Array.from(rowDiv.children).filter(c => /^(?:SPAN|DIV|A|BUTTON)$/i.test(c.tagName) && !isModalPreTableSortButton(c));
        if (kids.length >= 2) {
          const validKids = kids.filter(k => {
            const tx = String(k.textContent || '').replace(/\s+/g, ' ').trim();
            if (!tx || tx.length > 64) return false;
            const hasSw = Boolean(k.querySelector('span[style*="background"], i[style*="background"], div[style*="background"], .w-2\.5, .w-2')) || /^[■●◆▪▫]/.test(tx);
            const hasCnt = /\d[\d,.]*\s*(?:回|件|本|曲|枠|作)(?![A-Za-z0-9_])/.test(tx);
            return hasSw && hasCnt;
          });
          if (validKids.length >= 2) {
            candidateBtns = validKids.map(k => {
              if (k.tagName === 'BUTTON') return k;
              const b = document.createElement('button');
              b.type = 'button';
              b.className = k.className;
              b.style.cssText = k.style ? k.style.cssText : '';
              b.innerHTML = k.innerHTML;
              if (k.getAttribute('onclick')) b.setAttribute('onclick', k.getAttribute('onclick'));
              k.replaceWith(b);
              return b;
            });
            break;
          }
        }
      }
    }

    if (candidateBtns.length < 2) return;

    const primaryParent = candidateBtns[0].parentElement;
    const pillBtns = primaryParent
      ? candidateBtns.filter(b => b.parentElement === primaryParent)
      : candidateBtns;
    if (pillBtns.length < 2) return;

    const uninitialized = pillBtns.some(b => b.dataset.v295JumpPill !== '1');
    if (isFreshOpen || _groupedModalFocusState.modalTitle !== modalTitle) {
      _groupedModalFocusState = { modalTitle, focusedKey: '' };
    }

    _normalizingGroupedJumpPills = true;
    try {
      let hadExplicitNativeFocus = false;
      if (uninitialized) {
        const nativeFocusIdx = detectNativeFocusedJumpPillIndex(pillBtns);
        hadExplicitNativeFocus = nativeFocusIdx >= 0;

        pillBtns.forEach((btn, idx) => {
          const swatchCol = extractSwatchColorFromJumpItem(btn);
          const cleanFull = String(btn.textContent || '')
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/^[■●◆▪▫✦・\s]+/, '')
            .trim();
          const mSplit = cleanFull.match(/^(.+?)\s+(\d[\d,.]*\s*(?:回|件|本|曲|枠|作)(?:\s*[\/／]\s*[\d,.]+\s*h)?(?:\s*\(\d+%\))?)$/i);
          const keyPart = mSplit ? mSplit[1].trim() : cleanFull;
          const metaPart = mSplit ? mSplit[2].trim() : '';

          btn.dataset.v295JumpPill = '1';
          btn.dataset.v295JumpKey = keyPart;
          btn.dataset.v295JumpMeta = metaPart;
          btn.dataset.v295OrigSwatchCol = swatchCol;

          if (idx === nativeFocusIdx && !_groupedModalFocusState.focusedKey) {
            _groupedModalFocusState.focusedKey = keyPart;
          }

          if (!btn.__v295JumpClickBound) {
            btn.__v295JumpClickBound = true;
            btn.addEventListener('click', (ev) => {
              const liveBody = document.getElementById('detailModalBody');
              _groupedModalFocusState.focusedKey = keyPart;
              const container = btn.parentElement || document.getElementById('detailModal') || liveBody;
              const allGroupBtns = Array.from(container.querySelectorAll('[data-v295-jump-pill="1"]'));
              applyUnifiedJumpPillStylesToGroup(allGroupBtns, _groupedModalFocusState.modalTitle);

              const targetSec = findSectionTargetForJumpKey(liveBody, keyPart, idx);
              if (targetSec && liveBody) {
                if (btn.getAttribute('onclick')) {
                  requestAnimationFrame(() => scrollModalBodyToTargetWithStickyClearance(liveBody, targetSec, true));
                } else {
                  ev.preventDefault();
                  scrollModalBodyToTargetWithStickyClearance(liveBody, targetSec, true);
                }
              }
            });
          }
        });

        // 初期オープン時にどの区分も選択下線がない場合は先頭区分を選択表示にする（スクロール位置は0のまま維持）
        if (!_groupedModalFocusState.focusedKey && pillBtns[0]) {
          _groupedModalFocusState.focusedKey = pillBtns[0].dataset.v295JumpKey || '';
        }
      }

      applyUnifiedJumpPillStylesToGroup(pillBtns, modalTitle);

      if (isFreshOpen && hadExplicitNativeFocus && _groupedModalFocusState.focusedKey) {
        const fIdx = pillBtns.findIndex(b => b.dataset.v295JumpKey === _groupedModalFocusState.focusedKey);
        const targetSec = findSectionTargetForJumpKey(bodyEl, _groupedModalFocusState.focusedKey, fIdx);
        if (targetSec) {
          requestAnimationFrame(() => scrollModalBodyToTargetWithStickyClearance(bodyEl, targetSec, false));
        }
      }
    } finally {
      _d2ColorObserversList.forEach(o => { try { o.takeRecords(); } catch (e) {} });
      if (bodyEl.__v295JumpPillObs) {
        try { bodyEl.__v295JumpPillObs.takeRecords(); } catch (e) {}
      }
      _normalizingGroupedJumpPills = false;
    }
  }

  let _compactingDetailModal = false;

  function isModalPreTableSortButton(btn) {
    if (!btn || btn.tagName !== 'BUTTON') return false;
    if (btn.dataset && (btn.dataset.v295JumpPill === '1' || btn.hasAttribute('data-dur-jump-pill'))) return false;
    const oc = String(btn.getAttribute('onclick') || '');
    if (/(?:Sort|sortOrder|__toggleDurModalHeaderSort|toggleStreamSeriesModalSort)/i.test(oc)) return true;
    const tx = String(btn.textContent || '').replace(/\s+/g, ' ').trim();
    if (!tx) return false;
    if (/^(?:日付|日時|投稿日|配信日時|開催日|リリース日|時間|配信時間|長さ|曲数|回数|並び順|ソート)\s*[:：]/.test(tx)) return true;
    if (/(?:昇順|降順)\s*[↑↓⇅▲▼]?$/.test(tx)) return true;
    if (/^(?:新しい順|古い順|日付順|日時順|時間順|投稿日順)(?:\s*[（(].*[)）])?\s*[↑↓⇅▲▼]?$/.test(tx)) return true;
    if (/^(?:日時|日付|投稿日|配信日時|開催日|時間|曲数|回数)\s*[↑↓⇅▲▼]$/.test(tx)) return true;
    return false;
  }

  function isStandaloneModalCountNode(node) {
    if (!node || node.nodeType !== 1) return false;
    if (/^(?:BUTTON|A|INPUT|SELECT|TEXTAREA|TABLE|THEAD|TBODY|TR|TH|TD|IMG|SVG)$/i.test(node.tagName)) return false;
    if (node.closest('button, a, table, .sec-table-wrap, .modal-bottom-right-links, #detailModalJumpSlot, .modal-sticky-jump-bar, .modal-d1-line-jump-btn, [data-v295-jump-pill], [data-dur-jump-pill]')) return false;
    if (node.querySelector && node.querySelector('button, a, input, select, textarea, table, img, [data-v295-jump-pill], [data-dur-jump-pill]')) return false;
    const tx = String(node.textContent || '').replace(/\s+/g, ' ').trim();
    if (!tx || tx.length > 68) return false;
    if (/^(?:全|計|合計|対象|該当|表示)?\s*[:：]?\s*\d[\d,.]*\s*(?:本|件|回|曲|枠|作)(?:\s*(?:[\/／・|｜(（].*)?)?$/i.test(tx)) {
      return true;
    }
    return false;
  }

  function markMultiBadgeCellsForCleanTableFit(tbl) {
    if (!tbl || tbl.dataset.v322CellsMarked === '1') return;
    const headRow = tbl.querySelector('thead tr');
    if (!headRow) return;
    const ths = Array.from(headRow.children);
    const wrapColIndices = [];
    let titleColIdx = -1;
    ths.forEach((th, idx) => {
      const hTx = String(th.textContent || '').replace(/\s+/g, ' ').trim();
      if (/タイトル|曲名/.test(hTx)) titleColIdx = idx;
      else if (/(?:タグ|種別|分類|カテゴリ|共演|コラボ|クレジット|媒体|チャンネル|メンバー|参加|会場|備考)/.test(hTx)) {
        wrapColIndices.push(idx);
      }
    });
    if (titleColIdx >= 0 || wrapColIndices.length > 0) {
      Array.from(tbl.querySelectorAll('tbody tr')).forEach(tr => {
        const cells = tr.children;
        if (!cells) return;
        if (titleColIdx >= 0 && cells[titleColIdx] && !cells[titleColIdx].classList.contains('detail-title-cell')) {
          cells[titleColIdx].classList.add('detail-title-cell');
        }
        wrapColIndices.forEach(cIdx => {
          if (cells[cIdx]) cells[cIdx].classList.add('detail-wrap-badges-cell');
        });
      });
    }
    tbl.dataset.v322CellsMarked = '1';
  }

  function updateStuckTheadStatesAndJsFallback(bodyEl) {
    if (!bodyEl) return;
    const bodyRect = bodyEl.getBoundingClientRect();
    if (bodyRect.height <= 0) return;

    // デザイン3用：上端スタック中の thead が #detailModalHeaderBar と同トーンになるよう実効背景色をサンプル同期
    if (getCurrentChartDesignMode() === '3' && !bodyEl.dataset.v320D3ThToneSynced) {
      const hdrBar = document.getElementById('detailModalHeaderBar');
      if (hdrBar) {
        const dark = typeof isDarkMode === 'function' && isDarkMode();
        const effHex = resolveCanvasEffectiveBgColor(hdrBar, dark);
        const rgba = parseCssColorToRgba(effHex);
        if (rgba) {
          bodyEl.style.setProperty('--d3-modal-stuck-th-bg', `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${dark ? 0.96 : 0.95})`);
          bodyEl.dataset.v320D3ThToneSynced = '1';
        }
      }
    }

    const stickyEdgeY = bodyRect.top;
    const tables = Array.from(bodyEl.querySelectorAll('table.detail-modal-table, table'));
    tables.forEach(tbl => {
      const thead = tbl.querySelector('thead');
      if (!thead) return;
      if (thead.style.transform) thead.style.transform = '';
      const firstTh = thead.querySelector('th, td') || thead;
      const tblRect = tbl.getBoundingClientRect();
      const thRect = firstTh.getBoundingClientRect();
      const theadH = firstTh.offsetHeight || thead.offsetHeight || 28;
      // 注意：sticky は <th> に掛かるため <thead> ではなく <th>（および <table> の上下端）で吸着状態を判定する (v322)
      const isStuckNow =
        bodyEl.scrollTop > 1 &&
        tblRect.top < stickyEdgeY - 0.5 &&
        tblRect.bottom > stickyEdgeY + theadH * 0.45 &&
        Math.abs(thRect.top - stickyEdgeY) <= 6;
      thead.classList.toggle('is-thead-stuck', isStuckNow);
    });
  }

  function syncModalStickyOffsetsAndTableHeaders(bodyEl) {
    if (!bodyEl) return;
    bodyEl.style.setProperty('--modal-sticky-thead-top', '0px');

    const allModalTables = Array.from(bodyEl.querySelectorAll('table.detail-modal-table, .sec-table-wrap table, table'));
    allModalTables.forEach(tbl => {
      if (!tbl.querySelector('thead')) return;
      if (!tbl.classList.contains('detail-modal-table')) {
        tbl.classList.add('detail-modal-table');
      }
      markMultiBadgeCellsForCleanTableFit(tbl);

      // tbl から #detailModalBody 直下までの全祖先要素の overflow / max-height 制限を常時解除し、
      // 横幅超過時でも sticky を解除せず #detailModalBody 単一スクロールコンテナへ直結させる (v322)
      const ancestorsToBody = [];
      let cur = tbl.parentElement;
      while (cur && cur !== bodyEl) {
        ancestorsToBody.push(cur);
        cur = cur.parentElement;
      }
      if (!ancestorsToBody.length) return;

      let cardWrap = tbl.closest('.sec-table-wrap');
      if (!cardWrap || !bodyEl.contains(cardWrap)) {
        cardWrap = ancestorsToBody.find(anc => {
          if (anc.querySelectorAll('table').length !== 1) return false;
          const cls = String(anc.className || '');
          return /\b(?:rounded|border)\b/.test(cls);
        }) || ancestorsToBody[0];
      }

      ancestorsToBody.forEach(anc => {
        anc.classList.remove('is-js-sticky-thead');
        if (anc.style) {
          if (anc.style.overflow) anc.style.overflow = 'visible';
          if (anc.style.overflowX) anc.style.overflowX = 'visible';
          if (anc.style.overflowY) anc.style.overflowY = 'visible';
          if (anc.style.maxHeight) anc.style.maxHeight = 'none';
        }
        if (anc === cardWrap) {
          anc.classList.remove('is-sticky-thead-inner-pass');
          anc.classList.add('is-sticky-thead-ready');
        } else {
          anc.classList.remove('is-sticky-thead-ready');
          anc.classList.add('is-sticky-thead-inner-pass');
        }
      });
    });

    updateStuckTheadStatesAndJsFallback(bodyEl);
  }

  function syncActiveJumpUnderlineOnManualScroll(bodyEl) {
    if (!bodyEl || Date.now() < _programmaticModalJumpUntil) return;
    const jumpSlot = document.getElementById('detailModalJumpSlot');
    const searchRoot = (jumpSlot && !jumpSlot.classList.contains('hidden') && jumpSlot.children.length > 0)
      ? jumpSlot
      : bodyEl;
    const bodyRect = bodyEl.getBoundingClientRect();
    if (bodyRect.height <= 0) return;

    const probeY = bodyRect.top + 32;

    // A) 枠の長さ別モーダル（data-dur-jump-pill）
    const durPills = Array.from(searchRoot.querySelectorAll('button[data-dur-jump-pill]'));
    if (durPills.length >= 2) {
      const durSecs = Array.from(bodyEl.querySelectorAll('[data-dur-group-bucket]'));
      if (!durSecs.length) return;
      let activeLbl = durSecs[0].getAttribute('data-dur-group-bucket') || '';
      if (bodyEl.scrollTop > 4) {
        durSecs.forEach(sec => {
          if (sec.getBoundingClientRect().top <= probeY) {
            activeLbl = sec.getAttribute('data-dur-group-bucket') || activeLbl;
          }
        });
      }
      if (activeLbl) {
        durPills.forEach(btn => {
          const bLbl = btn.getAttribute('data-dur-jump-pill') || '';
          const bHex = btn.getAttribute('data-dur-pill-hex') || '#7c5cc4';
          const isFoc = bLbl === activeLbl;
          btn.setAttribute('data-jump-focused', isFoc ? '1' : '0');
          btn.style.borderBottomColor = isFoc ? bHex : 'transparent';
        });
      }
      return;
    }

    // B) 時間帯別・種別別等の一般グループモーダル（data-v295-jump-pill）
    const grpPills = Array.from(searchRoot.querySelectorAll('[data-v295-jump-pill="1"]'));
    if (grpPills.length >= 2) {
      let activeKey = grpPills[0].dataset.v295JumpKey || '';
      if (bodyEl.scrollTop > 4) {
        grpPills.forEach((btn, idx) => {
          const key = btn.dataset.v295JumpKey || '';
          const sec = findSectionTargetForJumpKey(bodyEl, key, idx);
          if (sec && sec.getBoundingClientRect().top <= probeY) {
            activeKey = key;
          }
        });
      }
      if (activeKey && _groupedModalFocusState.focusedKey !== activeKey) {
        _groupedModalFocusState.focusedKey = activeKey;
        grpPills.forEach(btn => {
          const isFoc = (btn.dataset.v295JumpKey || '') === activeKey;
          const bHex = btn.dataset.v295ResolvedHex || '#7c5cc4';
          btn.setAttribute('data-jump-focused', isFoc ? '1' : '0');
          btn.style.borderBottomColor = isFoc ? bHex : 'transparent';
        });
      }
    }
  }

  function compactifyDetailModalSpaceAndSticky() {
    if (_compactingDetailModal || typeof document === 'undefined') return;
    const modalEl = document.getElementById('detailModal');
    const bodyEl = document.getElementById('detailModalBody');
    const jumpSlot = document.getElementById('detailModalJumpSlot');
    if (!modalEl || !bodyEl) return;

    _compactingDetailModal = true;
    try {
      const isFreshBodyDom = !bodyEl.querySelector('[data-v320-body-stamp]');
      if (isFreshBodyDom) {
        delete bodyEl.dataset.v320D3ThToneSynced;
        if (jumpSlot) {
          jumpSlot.innerHTML = '';
          jumpSlot.classList.add('hidden');
        }
      }

      const firstTable = bodyEl.querySelector('table.detail-modal-table, .sec-table-wrap, table');
      const isListModal = Boolean(firstTable || bodyEl.querySelector('[data-dur-group-bucket], .modal-cat-sec-hdr'));
      modalEl.classList.toggle('is-compact-list-modal', isListModal);

      const cntEl = document.getElementById('detailModalCount');
      if (cntEl) {
        if (isListModal) {
          cntEl.classList.add('hidden');
        } else {
          const hasCntText = Boolean(String(cntEl.textContent || '').trim());
          cntEl.classList.toggle('hidden', !hasCntText);
        }
      }

      if (!firstTable) {
        if (jumpSlot) {
          jumpSlot.innerHTML = '';
          jumpSlot.classList.add('hidden');
        }
        if (isFreshBodyDom) {
          const stamp = document.createElement('span');
          stamp.setAttribute('data-v320-body-stamp', '1');
          stamp.className = 'hidden';
          stamp.hidden = true;
          bodyEl.appendChild(stamp);
        }
        return;
      }

      // 1) テーブル直上エリアにあるソートボタン・ソートセレクトを非表示化
      Array.from(bodyEl.querySelectorAll('button')).forEach(btn => {
        if (btn.closest('table, .sec-table-wrap, .modal-bottom-right-links, .modal-cat-sec-hdr')) return;
        const beforeTbl = Boolean(btn.compareDocumentPosition(firstTable) & Node.DOCUMENT_POSITION_FOLLOWING);
        if (!beforeTbl) return;
        if (isModalPreTableSortButton(btn)) {
          btn.classList.add('modal-hidden-ctrl');
          const seg = btn.closest('.seg-wrap, .seg-wrap-sm');
          if (seg && !seg.closest('table')) {
            const remVis = Array.from(seg.querySelectorAll('button')).filter(b => !b.classList.contains('modal-hidden-ctrl'));
            if (remVis.length === 0) seg.classList.add('modal-hidden-ctrl');
          }
        }
      });

      Array.from(bodyEl.querySelectorAll('select')).forEach(sel => {
        if (sel.closest('table, .sec-table-wrap')) return;
        const beforeTbl = Boolean(sel.compareDocumentPosition(firstTable) & Node.DOCUMENT_POSITION_FOLLOWING);
        if (!beforeTbl) return;
        const oc = `${sel.getAttribute('onchange') || ''} ${sel.id || ''}`;
        if (/sort/i.test(oc)) {
          sel.classList.add('modal-hidden-ctrl');
        }
      });

      // 2) 区分ジャンプバーを検出し、スクロール領域外の固定スロット（#detailModalJumpSlot）へ移動
      let inBodyJumpBar = bodyEl.querySelector('.modal-sticky-jump-bar:not(.modal-hidden-ctrl)');
      if (!inBodyJumpBar) {
        const jumpBtn = bodyEl.querySelector('[data-v295-jump-pill="1"]:not(.modal-hidden-ctrl), button[data-dur-jump-pill]:not(.modal-hidden-ctrl)');
        if (jumpBtn) {
          let bar = jumpBtn.parentElement;
          if (bar && bar.parentElement && bar.parentElement !== bodyEl && !bar.parentElement.contains(firstTable)) {
            bar = bar.parentElement;
          }
          if (bar && bar !== bodyEl && !bar.contains(firstTable)) {
            bar.classList.add('modal-sticky-jump-bar');
            inBodyJumpBar = bar;
          }
        }
      }
      if (inBodyJumpBar && jumpSlot) {
        jumpSlot.innerHTML = '';
        jumpSlot.appendChild(inBodyJumpBar);
        jumpSlot.classList.remove('hidden');
      }

      // 3) テーブル直上および各区分見出し右側の「本数・件数・回数」単独テキストを非表示化（ジャンプスロット内は保護）
      Array.from(bodyEl.querySelectorAll('span, div, p')).forEach(node => {
        if (node.classList.contains('modal-hidden-ctrl')) return;
        if (node.closest('table, .sec-table-wrap, button, a, .modal-bottom-right-links, .modal-sticky-jump-bar')) return;
        if (isStandaloneModalCountNode(node)) {
          node.classList.add('modal-hidden-ctrl');
        }
      });

      // 4) 本数とソートボタンを消した結果、中身が空になった上部ツールバー行を完全に折りたたむ
      Array.from(bodyEl.querySelectorAll('div')).forEach(div => {
        if (div === bodyEl || div.classList.contains('modal-hidden-ctrl') || div.classList.contains('modal-sticky-jump-bar')) return;
        if (div.contains(firstTable) || div.closest('table, .sec-table-wrap, .modal-bottom-right-links, .modal-sticky-jump-bar')) return;
        const beforeTbl = Boolean(div.compareDocumentPosition(firstTable) & Node.DOCUMENT_POSITION_FOLLOWING);
        if (!beforeTbl) return;
        const hasActiveCtrl = Array.from(div.querySelectorAll('button, a, input, select, textarea, img')).some(c => !c.closest('.modal-hidden-ctrl'));
        if (hasActiveCtrl) return;
        const clone = div.cloneNode(true);
        Array.from(clone.querySelectorAll('.modal-hidden-ctrl')).forEach(n => n.remove());
        if (!String(clone.textContent || '').trim()) {
          div.classList.add('modal-hidden-ctrl');
        }
      });

      // 5) 入れ子縦スクロール制限（max-h-*）を解除し、全一覧テーブルの列見出しを固定
      Array.from(bodyEl.querySelectorAll('.sec-table-wrap, div')).forEach(w => {
        if (!w.querySelector || !w.querySelector('table')) return;
        if (w === bodyEl) return;
        const cls = String(w.className || '');
        if (/\bmax-h-/.test(cls)) {
          w.style.maxHeight = 'none';
          w.style.overflowY = 'visible';
        }
      });

      if (isFreshBodyDom) {
        const stamp = document.createElement('span');
        stamp.setAttribute('data-v320-body-stamp', '1');
        stamp.className = 'hidden';
        stamp.hidden = true;
        bodyEl.appendChild(stamp);
      }

      syncModalStickyOffsetsAndTableHeaders(bodyEl);
      requestAnimationFrame(() => {
        syncModalStickyOffsetsAndTableHeaders(bodyEl);
      });
    } finally {
      if (bodyEl.__v295JumpPillObs) {
        try { bodyEl.__v295JumpPillObs.takeRecords(); } catch (e) {}
      }
      _compactingDetailModal = false;
    }
  }

  var _relocatingModalLinks = false;

  window.__refreshGroupedModalJumpBadges = function () {
    const modalEl = document.getElementById('detailModal');
    const bodyEl = document.getElementById('detailModalBody');
    if (bodyEl) delete bodyEl.dataset.v320D3ThToneSynced;
    if (modalEl && modalEl.classList.contains('hidden')) {
      modalEl.__v333NeedsJumpRefreshOnOpen = true;
      return;
    }
    runFullDetailModalDomSync(false);
  };

  function runFullDetailModalDomSync(isFreshOpen = false) {
    if (_normalizingGroupedJumpPills || _compactingDetailModal || _relocatingModalLinks) return;
    const bodyEl = document.getElementById('detailModalBody');
    if (!bodyEl) return;
    const isFreshBody = isFreshOpen || !bodyEl.querySelector('[data-v320-body-stamp]');
    if (isFreshBody) {
      const jumpSlot = document.getElementById('detailModalJumpSlot');
      if (jumpSlot) {
        jumpSlot.innerHTML = '';
        jumpSlot.classList.add('hidden');
      }
      relocateDetailModalLinksToBottomRight();
    }
    normalizeGroupedModalJumpBadges(isFreshOpen);
    compactifyDetailModalSpaceAndSticky();
  }

  function ensureDetailModalJumpPillObserver() {
    if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return;
    const bodyEl = document.getElementById('detailModalBody');
    if (bodyEl && !bodyEl.__v295JumpPillObs) {
      const obs = new MutationObserver(() => {
        if (_normalizingGroupedJumpPills || _compactingDetailModal || _relocatingModalLinks) return;
        runFullDetailModalDomSync(false);
      });
      obs.observe(bodyEl, { childList: true, subtree: true });
      bodyEl.__v295JumpPillObs = obs;

      bodyEl.addEventListener('scroll', () => {
        updateStuckTheadStatesAndJsFallback(bodyEl);
        syncActiveJumpUnderlineOnManualScroll(bodyEl);
      }, { passive: true });

      if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(() => {
          const m = document.getElementById('detailModal');
          if (m && !m.classList.contains('hidden')) {
            syncModalStickyOffsetsAndTableHeaders(bodyEl);
          }
        });
        ro.observe(bodyEl);
      }
    }
    const modalEl = document.getElementById('detailModal');
    if (modalEl && !modalEl.__v298ModalOpenObs) {
      const mObs = new MutationObserver(() => {
        if (!modalEl.classList.contains('hidden')) {
          if (modalEl.__v333NeedsJumpRefreshOnOpen) {
            modalEl.__v333NeedsJumpRefreshOnOpen = false;
            runFullDetailModalDomSync(false);
          }
          syncCalendarChipsFastOnly();
          requestAnimationFrame(() => updateStuckTheadStatesAndJsFallback(bodyEl));
        }
      });
      mObs.observe(modalEl, { attributes: true, attributeFilter: ['class'] });
      modalEl.__v298ModalOpenObs = mObs;
    }

    if (!document.__v298ChartSegFocusTracked) {
      document.__v298ChartSegFocusTracked = true;
      document.addEventListener('pointerdown', (ev) => {
        try {
          const cv = ev && ev.target && ev.target.tagName === 'CANVAS' ? ev.target : null;
          if (!cv || typeof Chart === 'undefined' || !Chart || typeof Chart.getChart !== 'function') return;
          const ch = Chart.getChart(cv);
          if (!ch || typeof ch.getElementsAtEventForMode !== 'function' || !ch.data || !Array.isArray(ch.data.datasets)) return;
          const hits = ch.getElementsAtEventForMode(ev, 'nearest', { intersect: true }, false);
          if (hits && hits.length > 0) {
            const h0 = hits[0];
            const cTp = String((ch.config && ch.config.type) || '').toLowerCase();
            if (cTp === 'doughnut' || cTp === 'pie') {
              const lbls = Array.isArray(ch.data.labels) ? ch.data.labels : [];
              _lastChartClickedDatasetLabel = String(lbls[h0.index] || '').trim();
            } else {
              const ds = ch.data.datasets[h0.datasetIndex];
              _lastChartClickedDatasetLabel = String((ds && ds.label) || '').trim();
            }
            _lastChartClickedAt = Date.now();
          } else {
            _lastChartClickedDatasetLabel = '';
          }
        } catch (e) {}
      }, true);
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', ensureDetailModalJumpPillObserver, { once: true });
    } else {
      ensureDetailModalJumpPillObserver();
    }
  }

  function relocateDetailModalLinksToBottomRight() {
    if (_relocatingModalLinks) return;
    const bodyEl = document.getElementById('detailModalBody');
    if (!bodyEl) return;
    _relocatingModalLinks = true;
    try {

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

    // モーダル内が複数作品・配信の一覧テーブル（日時＋タイトル列を持つ table.detail-modal-table）か判定
    const isMultiWorkListTableModal = Array.from(bodyEl.querySelectorAll('table.detail-modal-table')).some(tbl => {
      const headRow = tbl.querySelector('thead tr');
      if (!headRow) return false;
      const joinedHead = Array.from(headRow.children).map(th => String(th.textContent || '').trim()).join('|');
      const hasDateCol = /(?:日付|投稿日|配信日時|日時|開催日|リリース日)/.test(joinedHead);
      const hasTitleCol = /タイトル/.test(joinedHead);
      const isNonWork = /(?:曲名|曲順|コラボ・共演相手|クリエイター)/.test(joinedHead);
      return hasDateCol && hasTitleCol && !isNonWork;
    });
    if (isMultiWorkListTableModal) {
      _lastModalSingleRecordCtx = null;
    }

    // URLなし行も含め、一覧テーブルモーダル内の各行クリックで個別詳細モーダルを開けるよう補完
    const effSingleCtx = isMultiWorkListTableModal
      ? null
      : (_activeSingleRecordCtx || (!bodyEl.querySelector('table.detail-modal-table') ? _lastModalSingleRecordCtx : null));
    if (!effSingleCtx) {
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
    const collectedEntries = []; // { url, normKey, baseLabel, streamRef }
    const seenNormKeys = new Set();
    const resolveStreamForCollectedUrl = (rawUrl, explicitStreamRef) => {
      if (explicitStreamRef) return explicitStreamRef;
      if (!/twitcasting\.tv/i.test(String(rawUrl || ''))) return null;
      if (typeof window.__findStreamByTwitCastingUrl === 'function') {
        const byFn = window.__findStreamByTwitCastingUrl(rawUrl);
        if (byFn) return byFn;
      }
      const hit = findRecordByExternalUrl(rawUrl);
      if (hit && hit.kind === 'stream' && hit.item) return hit.item;
      if (_activeSingleRecordCtx && _activeSingleRecordCtx.kind === 'stream' && _activeSingleRecordCtx.item) {
        return _activeSingleRecordCtx.item;
      }
      return null;
    };
    const pushCollected = (rawUrl, hintLabel, explicitStreamRef = null) => {
      const u = String(rawUrl || '').trim();
      if (!/^https?:\/\//i.test(u)) return;
      const nk = normalizeLookupUrl(u) || u;
      if (seenNormKeys.has(nk)) {
        if (explicitStreamRef) {
          const prev = collectedEntries.find(x => x.normKey === nk);
          if (prev && !prev.streamRef) prev.streamRef = explicitStreamRef;
        }
        return;
      }
      seenNormKeys.add(nk);
      collectedEntries.push({
        url: u,
        normKey: nk,
        baseLabel: compactExternalLinkBaseLabel(u, hintLabel),
        streamRef: resolveStreamForCollectedUrl(u, explicitStreamRef)
      });
    };

    Array.from(bodyEl.querySelectorAll('a[href]')).forEach(a => {
      if (a.closest('table.detail-modal-table, [onclick*="openAutoCalItemDetail"], .rel-track-grid')) return;
      const href = String(a.getAttribute('href') || '').trim();
      if (!/^https?:\/\//i.test(href)) return;
      const rawTxt = String(a.textContent || '').trim();
      pushCollected(href, rawTxt, null);

      if (isStandaloneLinkActionAnchor(a, rawTxt)) {
        removeAnchorAndEmptyWrapper(a, bodyEl);
      } else {
        unwrapAnchorPreservingChildren(a);
      }
    });

    // レコード情報からリンクを確実に補完（連結された複数枠のツイキャスURLや本家URLにも対応）
    if (effSingleCtx && effSingleCtx.item) {
      const { kind, item } = effSingleCtx;
      if (kind === 'stream') {
        const linkedGrp = typeof getLinkedStreamGroup === 'function' ? getLinkedStreamGroup(item) : [item];
        (Array.isArray(linkedGrp) && linkedGrp.length ? linkedGrp : [item]).forEach(stPart => {
          if (!stPart) return;
          const u = typeof resolveStreamArchiveUrl === 'function'
            ? resolveStreamArchiveUrl(stPart)
            : String(stPart.url || '').trim();
          if (u) pushCollected(u, '', stPart);
        });
      } else {
        const mainUrl = String(item.url || '').trim();
        if (mainUrl) pushCollected(mainUrl, kind === 'release' ? '特設・配信リンク' : '', null);
      }

      if (kind === 'full' || kind === 'short') {
        const origUrl = String(
          item.origUrl ||
          (typeof getSongOrigUrl === 'function' ? getSongOrigUrl(item.title || '') : '') ||
          ''
        ).trim();
        if (origUrl) pushCollected(origUrl, '本家', null);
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
    const showQuickToggle = typeof window.__canShowLocalTcVisQuickToggle === 'function' && window.__canShowLocalTcVisQuickToggle();

    collectedEntries.forEach(e => {
      let disp = e.baseLabel;
      if (labelTotals[e.baseLabel] > 1) {
        labelSeq[e.baseLabel] = (labelSeq[e.baseLabel] || 0) + 1;
        disp = `${e.baseLabel} (${labelSeq[e.baseLabel]})`;
      }
      const isTc = /twitcasting\.tv/i.test(e.url);
      const tcVis = (isTc && typeof window.resolveTwitCastingVisibility === 'function')
        ? window.resolveTwitCastingVisibility(e.streamRef, e.url)
        : 'public';
      const visBadgeHtml = (isTc && typeof window.__getTwitCastingVisBadgeHtml === 'function')
        ? window.__getTwitCastingVisBadgeHtml(tcVis)
        : '';
      const visStatusTip = tcVis === 'private'
        ? ' [非公開]'
        : (tcVis === 'password' ? ' [パスワード付]' : '');

      const plat = detectExternalUrlPlatform(e.url);
      const platSvg = getExternalPlatformSvgHtml(plat);
      const link = document.createElement('a');
      link.href = e.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('data-ext-platform', plat);
      link.className = 'modal-discreet-ext-link' +
        (tcVis === 'password' ? ' is-tc-password' : (tcVis === 'private' ? ' is-tc-private' : ''));
      if (isSingleLink) {
        link.innerHTML = `${platSvg}${visBadgeHtml}<span class="hidden sm:inline">${escapeHtml(disp)}</span><span class="ext-arrow-mark">↗</span>`;
      } else {
        const shortMobilePrefix = /^本家/.test(disp)
          ? '本家'
          : (labelTotals[e.baseLabel] > 1 ? `${labelSeq[e.baseLabel]}` : '');
        const mobSpan = shortMobilePrefix ? `<span class="sm:hidden">${escapeHtml(shortMobilePrefix)}</span>` : '';
        link.innerHTML = `${platSvg}${visBadgeHtml}${mobSpan}<span class="hidden sm:inline">${escapeHtml(disp)}</span><span class="ext-arrow-mark">↗</span>`;
      }
      link.title = `${disp}${visStatusTip} (${e.url})`;
      link.setAttribute('aria-label', `${disp}${visStatusTip}`);

      if (isTc && e.streamRef && showQuickToggle && typeof window.__cycleTwitCastingVisibilityOnStream === 'function') {
        const grpWrap = document.createElement('span');
        grpWrap.className = 'tc-vis-link-group has-quick-btn';
        grpWrap.appendChild(link);

        const qBtn = document.createElement('button');
        qBtn.type = 'button';
        qBtn.className = 'tc-vis-quick-cycle-btn';
        const curName = tcVis === 'private' ? '非公開' : (tcVis === 'password' ? 'パスワード付' : '公開');
        const nextName = tcVis === 'public' ? 'パスワード付' : (tcVis === 'password' ? '非公開' : '公開');
        qBtn.textContent = '▾';
        qBtn.title = `公開状態を切替（現在: ${curName} → 次: ${nextName}）`;
        qBtn.setAttribute('aria-label', qBtn.title);
        qBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          window.__cycleTwitCastingVisibilityOnStream(e.streamRef, () => {
            try {
              if (typeof window.__refreshLinkedStreamsBreakdownInModal === 'function') {
                window.__refreshLinkedStreamsBreakdownInModal(e.streamRef);
              }
            } catch (err) {}
            relocateDetailModalLinksToBottomRight();
          });
        });
        grpWrap.appendChild(qBtn);
        footer.appendChild(grpWrap);
      } else {
        footer.appendChild(link);
      }
    });
    bodyEl.appendChild(footer);
    } finally {
      _relocatingModalLinks = false;
    }
  }

  function attachModalAndMainLinkHooks() {
    const wrapSingleOpener = (fnName, resolveCtxFn) => {
      if (typeof window[fnName] !== 'function' || window[fnName].__v189DiscreetLinkHooked) return;
      const orig = window[fnName];
      const wrapped = function () {
        const prevCtx = _activeSingleRecordCtx;
        _activeSingleRecordCtx = resolveCtxFn.apply(this, arguments) || prevCtx || null;
        if (_activeSingleRecordCtx) _lastModalSingleRecordCtx = _activeSingleRecordCtx;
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
    wrapSingleOpener('openStreamSetlistModal', (uid) => ({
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
        if (!_activeSingleRecordCtx) _lastModalSingleRecordCtx = null;
        _groupedModalFocusState = { modalTitle: String(arguments[0] || '').trim(), focusedKey: '' };
        const res = origOpen.apply(this, arguments);
        try {
          ensureDetailModalJumpPillObserver();
          runFullDetailModalDomSync(true);
        } catch (e) {}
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

    // 一覧（テーブル行・モーダル一覧・ギャラリーカード・カレンダー予定行）内の「Setlist (N) ›」ボタン押下時は
    // 親行の個別詳細モーダル遷移へ伝播させず、キャプチャ段階でセットリストを直接開く (v245)
    if (!document.__v245DirectSetlistCaptureBound) {
      document.__v245DirectSetlistCaptureBound = true;
      document.addEventListener('click', (ev) => {
        const t = ev && ev.target;
        if (!t) return;
        const triggerEl = findSetlistActionTrigger(t);
        if (!triggerEl) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === 'function') {
          ev.stopImmediatePropagation();
        }
        executeDirectSetlistOpenFromTrigger(triggerEl, ev);
      }, true);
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
      btn.classList.add('lb-secondary-action-btn');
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
      const href = String(linkEl.getAttribute('href') || '').trim();
      const rawTxt = String(linkEl.textContent || '').trim();
      if (rawTxt && rawTxt !== '↗' && !/非公開/.test(rawTxt)) {
        const cleanTip = rawTxt.replace(/\s*↗\s*$/g, '').trim() || 'リンクを開く';
        linkEl.dataset.baseLbTip = cleanTip;
      }
      const baseTip = linkEl.dataset.baseLbTip || linkEl.title || 'リンクを開く';
      const plat = typeof window.__detectExternalUrlPlatform === 'function'
        ? window.__detectExternalUrlPlatform(href)
        : (/twitcasting\.tv/i.test(href) ? 'twitcasting' : ((/youtu\.be|youtube\.com/i.test(href)) ? 'youtube' : 'other'));
      const platSvg = typeof window.__getExternalPlatformSvgHtml === 'function'
        ? window.__getExternalPlatformSvgHtml(plat)
        : '';
      const platLabelMap = { twitcasting: 'ツイキャス', youtube: 'YouTube', nicovideo: 'ニコニコ', x: 'X' };
      const platShort = platLabelMap[plat] || '';
      const platNameHtml = platShort ? `<span class="hidden sm:inline">${platShort}</span>` : '';
      linkEl.setAttribute('data-ext-platform', plat);

      const isTc = plat === 'twitcasting';
      const stMatch = (isTc && typeof window.__findStreamByTwitCastingUrl === 'function')
        ? window.__findStreamByTwitCastingUrl(href)
        : null;
      const tcVis = (isTc && typeof window.resolveTwitCastingVisibility === 'function')
        ? window.resolveTwitCastingVisibility(stMatch, href)
        : 'public';

      let wantLinkHtml = '';
      let wantHasTcVis = false;
      let wantTip = '';
      if (isTc && (tcVis === 'password' || tcVis === 'private') && typeof window.__getTwitCastingVisBadgeHtml === 'function') {
        const badgeHtml = window.__getTwitCastingVisBadgeHtml(tcVis);
        const visLabel = tcVis === 'private' ? '（非公開）' : '（パスワード付）';
        wantLinkHtml = `${platSvg}${platNameHtml}${badgeHtml}<span class="ext-arrow-mark">↗</span>`;
        wantHasTcVis = true;
        wantTip = `${baseTip.replace(/（(?:非公開|パスワード付)）/g, '')}${visLabel}`;
      } else {
        wantLinkHtml = `${platSvg}${platNameHtml}<span class="ext-arrow-mark">↗</span>`;
        wantHasTcVis = false;
        wantTip = baseTip.replace(/（(?:非公開|パスワード付)）/g, '') || 'リンクを開く';
      }

      if (linkEl.dataset.v290LbLinkHtml !== wantLinkHtml || linkEl.children.length === 0) {
        linkEl.innerHTML = wantLinkHtml;
        linkEl.dataset.v290LbLinkHtml = wantLinkHtml;
      }
      if (!linkEl.classList.contains('lb-compact-link-btn')) {
        linkEl.classList.add('lb-compact-link-btn');
      }
      if (linkEl.classList.contains('has-tc-vis') !== wantHasTcVis) {
        linkEl.classList.toggle('has-tc-vis', wantHasTcVis);
      }
      const wantHasPlat = Boolean(platShort || platSvg);
      if (linkEl.classList.contains('has-plat-label') !== wantHasPlat) {
        linkEl.classList.toggle('has-plat-label', wantHasPlat);
      }
      if (linkEl.title !== wantTip) linkEl.title = wantTip;
      if (linkEl.getAttribute('aria-label') !== wantTip) linkEl.setAttribute('aria-label', wantTip);
    }

    const captionCloseBtn = closeBtns.find(b => linkEl && b.parentElement === linkEl.parentElement) || closeBtns[closeBtns.length - 1] || null;
    const btnGroup = (linkEl && linkEl.parentElement) || (captionCloseBtn && captionCloseBtn.parentElement);
    const topRow = (btnGroup && btnGroup.parentElement) ||
      (titleNodeId && titleNodeId.parentElement) ||
      (titleNodeId && titleNodeId.closest && titleNodeId.closest('div:not(#imageLightboxOverlay)'));

    // 画像を含まない最外周のキャプションパネル（タイトル行＋クレジット行＋下部ボタン行を包む親枠）を安全に特定
    let outerCaptionPanel = (topRow && overlay.contains(topRow)) ? topRow : null;
    let climbSteps = 0;
    while (
      outerCaptionPanel &&
      climbSteps < 16 &&
      outerCaptionPanel.parentElement &&
      outerCaptionPanel.parentElement !== overlay &&
      overlay.contains(outerCaptionPanel.parentElement) &&
      (!imgEl || !outerCaptionPanel.parentElement.contains(imgEl))
    ) {
      outerCaptionPanel = outerCaptionPanel.parentElement;
      climbSteps += 1;
    }

    const wantModalInner = (outerCaptionPanel && outerCaptionPanel.parentElement && outerCaptionPanel.parentElement !== overlay)
      ? outerCaptionPanel.parentElement
      : null;
    const wantTopRow = (topRow && outerCaptionPanel && topRow !== outerCaptionPanel && (!imgEl || !topRow.contains(imgEl)))
      ? topRow
      : null;
    const wantExtraRows = new Set(
      (wantTopRow && outerCaptionPanel)
        ? Array.from(outerCaptionPanel.children).filter(ch => ch !== wantTopRow)
        : []
    );
    const wantSibPanels = new Set(
      wantModalInner
        ? Array.from(wantModalInner.children).filter(sib => sib !== outerCaptionPanel && sib !== imgEl && (!imgEl || !sib.contains(imgEl)))
        : []
    );

    // 対象から外れた古いクラスのみ除去（冪等性を保ち不要なDOM変更を起こさない）
    overlay.querySelectorAll('.lb-caption-card, .lb-caption-top-row, .lb-caption-extra-row, .lb-modal-inner, .lb-sibling-panel').forEach(el => {
      if (el !== outerCaptionPanel && el.classList.contains('lb-caption-card')) el.classList.remove('lb-caption-card');
      if (el !== wantTopRow && el.classList.contains('lb-caption-top-row')) el.classList.remove('lb-caption-top-row');
      if (!wantExtraRows.has(el) && el.classList.contains('lb-caption-extra-row')) el.classList.remove('lb-caption-extra-row');
      if (el !== wantModalInner && el.classList.contains('lb-modal-inner')) el.classList.remove('lb-modal-inner');
      if (!wantSibPanels.has(el) && el.classList.contains('lb-sibling-panel')) el.classList.remove('lb-sibling-panel');
    });

    const addClsOnce = (el, cls) => {
      if (el && el.classList && !el.classList.contains(cls)) el.classList.add(cls);
    };

    if (imgEl && imgEl.parentElement && imgEl.parentElement !== overlay && (!outerCaptionPanel || !imgEl.parentElement.contains(outerCaptionPanel))) {
      addClsOnce(imgEl.parentElement, 'lb-img-frame');
    }

    if (outerCaptionPanel && outerCaptionPanel !== overlay && (!imgEl || !outerCaptionPanel.contains(imgEl))) {
      addClsOnce(outerCaptionPanel, 'lb-caption-card');
      if (wantModalInner) {
        addClsOnce(wantModalInner, 'lb-modal-inner');
        wantSibPanels.forEach(sib => addClsOnce(sib, 'lb-sibling-panel'));
      }
    }

    if (topRow && topRow !== overlay && (!imgEl || !topRow.contains(imgEl))) {
      if (wantTopRow) {
        addClsOnce(wantTopRow, 'lb-caption-top-row');
        wantExtraRows.forEach(ch => addClsOnce(ch, 'lb-caption-extra-row'));
      }
      const otherKids = Array.from(topRow.children).filter(c => c !== btnGroup);
      if (otherKids.length === 1) {
        const textGroup = otherKids[0];
        const textKids = Array.from(textGroup.children);
        if (textKids.length >= 1) {
          addClsOnce(topRow, 'lb-caption-grid');
          addClsOnce(textGroup, 'lb-text-contents');
          addClsOnce(textKids[0], 'lb-title-full');
          for (let i = 1; i < textKids.length; i++) {
            addClsOnce(textKids[i], 'lb-sub-meta');
          }
          if (btnGroup) addClsOnce(btnGroup, 'lb-actions-br');
        }
      } else if (otherKids.length >= 2) {
        addClsOnce(topRow, 'lb-caption-grid');
        addClsOnce(otherKids[0], 'lb-title-full');
        for (let i = 1; i < otherKids.length; i++) {
          addClsOnce(otherKids[i], 'lb-sub-meta');
        }
        if (btnGroup) addClsOnce(btnGroup, 'lb-actions-br');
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
      return `<span class="st-link-merge-badge inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-[10px] font-bold align-middle ${maxWCls}" title="${escHtmlSafe(fullTooltip)}">` +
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
      const pUrl = typeof resolveStreamArchiveUrl === 'function' ? resolveStreamArchiveUrl(p) : String(p.url || '').trim();
      const pVis = (/twitcasting\.tv/i.test(pUrl) && typeof window.resolveTwitCastingVisibility === 'function')
        ? window.resolveTwitCastingVisibility(p, pUrl)
        : 'public';
      const pVisBadge = (pVis !== 'public' && typeof window.__getTwitCastingVisBadgeHtml === 'function')
        ? window.__getTwitCastingVisBadgeHtml(pVis)
        : '';
      return `<div class="v215-linked-row flex items-center justify-between gap-2 px-2 py-1 rounded-[3px] bg-indigo-50/55 border border-indigo-200/60">` +
        `<div class="min-w-0 flex items-center gap-1.5">` +
          `<span class="v215-linked-idx shrink-0 px-1.5 py-0.2 rounded-[2px] bg-indigo-100 text-indigo-700 font-mono text-[10px] font-bold">${idx + 1}枠目</span>` +
          `<span class="shrink-0 font-mono text-[10.5px] text-slate-500">${escHtmlSafe(p.dateStr || '')}</span>` +
          pVisBadge +
          `<span class="font-bold text-slate-800 truncate" title="${escHtmlSafe(t)}">${escHtmlSafe(t)}</span>` +
        `</div>` +
        `<span class="v215-linked-dur shrink-0 font-mono text-[10.5px] font-bold text-indigo-700">${escHtmlSafe(formatSecBrief(sec))}</span>` +
      `</div>`;
    }).join('');

    panel.innerHTML =
      `<div class="v215-linked-hdr flex items-center justify-between gap-2 text-[11px] font-bold text-indigo-800">` +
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

  window.__refreshLinkedStreamsBreakdownInModal = function (streamItem) {
    const bodyEl = document.getElementById('detailModalBody');
    if (!bodyEl) return;
    bodyEl.querySelectorAll('.v215-linked-streams-panel').forEach(n => n.remove());
    injectLinkedStreamsBreakdownIntoModal(streamItem);
  };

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
// 配信ヒートマップ（デザイン1・2＝従来のソフトラベンダー単色濃淡を維持 ／ デザイン3のみ案C＝藍紫〜ピンク多色グラデーション）(v270)
// =========================================================================
(function bindCalmStreamingHeatmapTone() {
  function parseAnyRgbOrHex(colStr) {
    const s = String(colStr || '').trim();
    if (!s) return null;
    const m = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i);
    if (m) {
      return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] !== undefined ? Number(m[4]) : 1 };
    }
    const hm = s.match(/^#([0-9a-f]{6})$/i);
    if (hm) {
      return {
        r: parseInt(hm[1].slice(0, 2), 16),
        g: parseInt(hm[1].slice(2, 4), 16),
        b: parseInt(hm[1].slice(4, 6), 16),
        a: 1
      };
    }
    return null;
  }

  function getActiveDesignForHm() {
    if (typeof document !== 'undefined' && document.documentElement) {
      const dm = document.documentElement.getAttribute('data-design');
      if (dm === '2' || dm === '3' || dm === '4') return dm;
    }
    return '1';
  }

  // デザイン3専用：フラット・トランスルーセントガラス調（3D凸グラデ・上端白ハイライトを廃止し、アイリス〜アメジスト〜オーキッドの平面濃淡へ統一）(v297)
  const D3_MULTI_HUE_STOPS_DARK = [
    { pos: 0.00, r: 62,  g: 91,  b: 163 },
    { pos: 0.36, r: 106, g: 77,  b: 212 },
    { pos: 0.72, r: 164, g: 167, b: 227 },
    { pos: 1.00, r: 117, g: 203, b: 209 }
  ];
  const D3_MULTI_HUE_STOPS_LIGHT = [
    { pos: 0.00, r: 117, g: 203, b: 209 },
    { pos: 0.34, r: 117, g: 173, b: 201 },
    { pos: 0.68, r: 106, g: 77,  b: 212 },
    { pos: 1.00, r: 62,  g: 91,  b: 163 }
  ];
  const ORIG_LEGEND_LAVENDER_ALPHAS = [0.16, 0.32, 0.48, 0.66, 0.84];

  function sampleD3MultiHueRgb(stepT, dark) {
    const t = Math.max(0, Math.min(1, Number(stepT) || 0));
    const stops = dark ? D3_MULTI_HUE_STOPS_DARK : D3_MULTI_HUE_STOPS_LIGHT;
    for (let i = 0; i < stops.length - 1; i++) {
      const s0 = stops[i];
      const s1 = stops[i + 1];
      if (t <= s1.pos || i === stops.length - 2) {
        const span = Math.max(0.0001, s1.pos - s0.pos);
        const u = Math.max(0, Math.min(1, (t - s0.pos) / span));
        return {
          r: Math.round(s0.r + (s1.r - s0.r) * u),
          g: Math.round(s0.g + (s1.g - s0.g) * u),
          b: Math.round(s0.b + (s1.b - s0.b) * u)
        };
      }
    }
    return stops[stops.length - 1];
  }

  function applyDesign3MultiHueStyle(el, stepT, dark, isLegendSwatch) {
    const t = Math.max(0.05, Math.min(1, Number(stepT) || 0.05));
    const round3 = v => Math.round(v * 1000) / 1000;
    const { r, g, b } = sampleD3MultiHueRgb(t, dark);
    const alpha = round3(dark ? (0.14 + t * 0.58) : (0.11 + t * 0.65));

    el.style.backgroundImage = 'none';
    el.style.boxShadow = 'none';
    el.style.backgroundColor = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    if (!isLegendSwatch) {
      el.style.color = dark
        ? (alpha >= 0.38 ? '#ffffff' : '#e9e4f8')
        : (alpha >= 0.48 ? '#ffffff' : '#251d47');
    }
  }

  function applyDesign2MonochromeHmStyle(el, stepT, dark, isLegendSwatch) {
    const t = Math.max(0.05, Math.min(1, Number(stepT) || 0.05));
    const round3 = v => Math.round(v * 1000) / 1000;
    // ナイトモードの濃淡は維持し、ライトモード時は濃い黒塊にならない軽やかなクールグレー階調（最大0.52）へ調整 (v310)
    const alpha = round3(dark ? (0.14 + t * 0.68) : (0.09 + t * 0.43));
    el.style.backgroundImage = 'none';
    el.style.boxShadow = 'none';
    el.style.backgroundColor = dark
      ? `rgba(156, 162, 172, ${alpha})`
      : `rgba(116, 123, 134, ${alpha})`;
    if (!isLegendSwatch) {
      el.style.color = dark
        ? (alpha >= 0.48 ? '#ffffff' : '#e5e7eb')
        : '#17181c';
    }
  }

  function applyDesign4PastelHmStyle(el, stepT, dark, isLegendSwatch) {
    const t = Math.max(0.05, Math.min(1, Number(stepT) || 0.05));
    const round3 = v => Math.round(v * 1000) / 1000;
    const alpha = round3(dark ? (0.18 + t * 0.66) : (0.18 + t * 0.72));
    el.style.backgroundImage = 'none';
    el.style.boxShadow = 'none';
    el.style.backgroundColor = dark
      ? `rgba(229, 143, 166, ${alpha})`
      : `rgba(228, 141, 164, ${alpha})`;
    if (!isLegendSwatch) {
      el.style.color = dark
        ? (alpha >= 0.42 ? '#ffffff' : '#f6ecf0')
        : (alpha >= 0.58 ? '#ffffff' : '#4d3b41');
    }
  }

  function syncHeatmapLegendSwatches(dMode, dark) {
    if (typeof document === 'undefined') return;
    const swatches = document.querySelectorAll('.hm-legend-swatch');
    if (!swatches || !swatches.length) return;
    if (dMode === '2') {
      const steps = [0.06, 0.28, 0.50, 0.74, 1.0];
      swatches.forEach((sw, idx) => {
        const st = steps[Math.min(steps.length - 1, idx)];
        applyDesign2MonochromeHmStyle(sw, st, dark, true);
      });
    } else if (dMode === '4') {
      const steps = [0.08, 0.30, 0.52, 0.76, 1.0];
      swatches.forEach((sw, idx) => {
        const st = steps[Math.min(steps.length - 1, idx)];
        applyDesign4PastelHmStyle(sw, st, dark, true);
      });
    } else if (dMode === '3') {
      const steps = [0.08, 0.30, 0.54, 0.78, 1.0];
      swatches.forEach((sw, idx) => {
        const st = steps[Math.min(steps.length - 1, idx)];
        applyDesign3MultiHueStyle(sw, st, dark, true);
      });
    } else {
      // デザイン1・2：元のソフトラベンダー単色凡例に完全復元
      swatches.forEach((sw, idx) => {
        const a = ORIG_LEGEND_LAVENDER_ALPHAS[Math.min(ORIG_LEGEND_LAVENDER_ALPHAS.length - 1, idx)];
        sw.style.backgroundImage = '';
        sw.style.boxShadow = '';
        sw.style.backgroundColor = `rgba(148, 112, 220, ${a})`;
      });
    }
  }

  const HM_TOD_RANGE_SUB_MAP = {
    '朝': '(5-10)',
    '昼': '(10-16)',
    '夕方': '(16-19)',
    '夜': '(19-24)',
    '深夜': '(0-5)'
  };
  let _patchingHeatmapDom = false;

  function softenHeatmapDomCells() {
    if (_patchingHeatmapDom) return;
    const dark = typeof isDarkMode === 'function' && isDarkMode();
    const dMode = getActiveDesignForHm();
    syncHeatmapLegendSwatches(dMode, dark);

    const wrap = document.getElementById('heatmapContainer');
    if (!wrap) return;
    _patchingHeatmapDom = true;
    try {
      wrap.querySelectorAll('th, td').forEach(cell => {
        if (cell.querySelector('.hm-tod-range-sub')) return;
        if (cell.children && cell.children.length > 0) return;
        const rawTxt = String(cell.textContent || '').trim();
        const rangeSub = HM_TOD_RANGE_SUB_MAP[rawTxt];
        if (!rangeSub) return;
        cell.textContent = '';
        const mainSpan = document.createElement('span');
        mainSpan.className = 'block leading-tight';
        mainSpan.textContent = rawTxt;
        const subSpan = document.createElement('span');
        subSpan.className = 'hm-tod-range-sub block text-[9.5px] font-medium opacity-75 font-mono leading-tight mt-0.5';
        subSpan.textContent = rangeSub;
        cell.appendChild(mainSpan);
        cell.appendChild(subSpan);
      });

      wrap.querySelectorAll('.heatmap-zero-hatch').forEach(zEl => {
        zEl.classList.add('hm-val-cell');
      });

      // まず各正値セルの元の effRatio を保持し、デザイン1・2では以前と完全同一の #9470dc 単色濃淡、デザイン3のみ案Cを適用
      const d3Cells = [];
      let maxVal = 0;

      wrap.querySelectorAll('[style*="background"], [data-hm-is-data-cell="1"]').forEach(el => {
        if (!el || el.tagName === 'TH' || el.closest('thead')) return;
        if (el.classList.contains('hm-sticky-bg') || el.classList.contains('heatmap-zero-hatch')) return;
        el.classList.add('hm-val-cell');

        if (!el.dataset.hmOrigEffRatio) {
          const parsed = parseAnyRgbOrHex(el.style.backgroundColor);
          if (!parsed) return;
          const { r, g, b, a } = parsed;
          if (r === 148 && g === 112 && b === 220) {
            const revRatio = dark ? ((a - 0.14) / 0.64) : ((a - 0.12) / 0.72);
            el.dataset.hmOrigEffRatio = String(Math.max(0.02, Math.min(1, revRatio)));
            el.dataset.hmIsDataCell = '1';
          } else if (b >= 150 && r >= 60 && g <= 105 && (b - g) >= 75) {
            let effRatio = a;
            if (a >= 0.99 && b < 225) {
              effRatio = Math.max(0.16, Math.min(0.95, (b - 40) / 185));
            }
            el.dataset.hmOrigEffRatio = String(effRatio);
            el.dataset.hmIsDataCell = '1';
          }
        }
        if (el.dataset.hmIsDataCell !== '1') return;

        if (dMode === '2' || dMode === '3' || dMode === '4') {
          const rawTxt = String(el.textContent || '').replace(/,/g, '').trim();
          const numMatch = rawTxt.match(/-?\d+(?:\.\d+)?/);
          const val = numMatch ? Number(numMatch[0]) : NaN;
          if (Number.isFinite(val) && val > 0) {
            if (val > maxVal) maxVal = val;
            d3Cells.push({ el, val });
          }
        } else {
          // デザイン1・2：v267以前と完全に同じ単色ソフトラベンダー（#9470dc）へ復元
          const effRatio = Number(el.dataset.hmOrigEffRatio) || 0.2;
          const calmAlpha = Math.round(
            (dark ? (0.14 + effRatio * 0.64) : (0.12 + effRatio * 0.72)) * 1000
          ) / 1000;
          el.style.backgroundImage = '';
          el.style.boxShadow = '';
          el.style.backgroundColor = `rgba(148, 112, 220, ${Math.min(0.84, Math.max(0.12, calmAlpha))})`;
          if (!dark && calmAlpha < 0.54) {
            el.style.color = '#241f36';
          } else if (dark && calmAlpha < 0.34) {
            el.style.color = '#e2e8f0';
          } else {
            el.style.color = '#ffffff';
          }
        }
      });

      if ((dMode === '2' || dMode === '3' || dMode === '4') && d3Cells.length > 0) {
        if (maxVal <= 0) maxVal = 1;
        d3Cells.forEach(({ el, val }) => {
          const rawRatio = Math.max(0.02, Math.min(1, val / maxVal));
          const perceptualT = Math.pow(rawRatio, 0.68);
          if (dMode === '2') {
            applyDesign2MonochromeHmStyle(el, perceptualT, dark, false);
          } else if (dMode === '4') {
            applyDesign4PastelHmStyle(el, perceptualT, dark, false);
          } else {
            applyDesign3MultiHueStyle(el, perceptualT, dark, false);
          }
        });
      }
    } finally {
      const hmW = document.getElementById('heatmapContainer');
      if (hmW && hmW.__v290CalmHmObs) { try { hmW.__v290CalmHmObs.takeRecords(); } catch (e) {} }
      _patchingHeatmapDom = false;
    }
  }

  function ensureHeatmapObserver() {
    const wrap = document.getElementById('heatmapContainer');
    if (wrap && !wrap.__v270CalmHmObserved && typeof MutationObserver === 'function') {
      wrap.__v270CalmHmObserved = true;
      const obs = new MutationObserver(() => softenHeatmapDomCells());
      obs.observe(wrap, { childList: true, subtree: true });
      wrap.__v290CalmHmObs = obs;
    }
    softenHeatmapDomCells();
  }

  window.__syncStreamingHeatmapDesign = ensureHeatmapObserver;

  ['renderStreamingSection', 'onHeatmapAxisChange', 'setStreamHeatmapMetric', 'toggleThemeMode'].forEach(fnName => {
    if (typeof window[fnName] === 'function' && !window[fnName].__v270CalmHmHooked) {
      const orig = window[fnName];
      const wrapped = function () {
        const res = orig.apply(this, arguments);
        ensureHeatmapObserver();
        return res;
      };
      wrapped.__v270CalmHmHooked = true;
      Object.keys(orig).forEach(k => {
        if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
      });
      window[fnName] = wrapped;
    }
  });

  ensureHeatmapObserver();
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', ensureHeatmapObserver, { once: true });
  }
})();

// =========================================================================
// ランキング横棒軽量化 ＆ デザイン別順位同期（デザイン1・2は従来通り、デザイン3のみ案B枠なしジュエル適用）(v270)
// =========================================================================
(function bindWebRankingAndHeatmapDesignPolish() {
  const RANKING_ROOT_IDS = [
    'topSungTableWrap',
    'streamTopDurationWrap',
    'musicCollabRankingWrap',
    'eventTrendSummaryWrap',
    'archiveRecordDuelWrap',
    'expDetailPane'
  ];
  const MAIN_RANK_LIST_ROOTS = new Set([
    'topSungTableWrap',
    'streamTopDurationWrap',
    'musicCollabRankingWrap'
  ]);
  let _syncingRankDom = false;

  function getActiveDesign() {
    if (typeof document !== 'undefined' && document.documentElement) {
      const dm = document.documentElement.getAttribute('data-design');
      if (dm === '2' || dm === '3' || dm === '4') return dm;
    }
    return '1';
  }

  function findTopLevelRankRow(el, rootEl) {
    let cur = el;
    while (cur && cur.parentElement && cur.parentElement !== rootEl) {
      if (cur.tagName === 'TR') return cur;
      cur = cur.parentElement;
    }
    return (cur && cur !== rootEl) ? cur : null;
  }

  function polishRankingContainer(rootEl, dMode) {
    if (!rootEl) return;
    const isMainRankList = MAIN_RANK_LIST_ROOTS.has(rootEl.id);

    // 1) パーセント幅を持つ横棒（fill）とその親トラック（track）を自動検出してクラス付与
    rootEl.querySelectorAll('div[style*="width"]').forEach(fillEl => {
      const wStyle = String((fillEl.style && fillEl.style.width) || '');
      if (!/%/.test(wStyle)) return;
      const trackEl = fillEl.parentElement;
      if (!trackEl || trackEl === rootEl) return;
      if (trackEl.children.length > 2) return;
      trackEl.classList.add('ui-rank-track');
      fillEl.classList.add('ui-rank-fill');
    });

    // 2) 順位バッジ（1〜99）：インラインstyleは一切書き換えず、デザイン2の2桁表記とデザイン3用の属性のみ付与
    rootEl.querySelectorAll('span, div').forEach(el => {
      if (el.children && el.children.length > 0) return;
      const origNum = el.dataset.origRankNum;
      const rawTxt = origNum || String(el.textContent || '').trim();
      if (!/^(?:[1-9]|\d{2})$/.test(rawTxt)) return;
      const cls = String(el.className || '');
      const looksLikeRankBadge = origNum || (
        /(?:\bw-(?:[4567](?:\.5)?|\[\d+px\])\b|\bh-(?:[4567](?:\.5)?|\[\d+px\])\b|\bmin-w-|\brounded-full\b)/.test(cls) &&
        /(?:rounded|bg-|font-bold|inline-flex|flex)/.test(cls)
      );
      if (!looksLikeRankBadge) return;
      const n = Number(rawTxt);
      if (!Number.isFinite(n) || n < 1 || n > 99) return;
      if (!el.dataset.origRankNum) {
        el.dataset.origRankNum = String(n);
      }
      el.classList.add('ui-rank-badge');
      const rankTier = n === 1 ? '1' : (n === 2 ? '2' : (n === 3 ? '3' : 'other'));
      el.setAttribute('data-rank', rankTier);
      el.setAttribute('data-rank-top', n <= 3 ? '1' : '0');
      const wantTxt = String(n);
      if (el.textContent !== wantTxt) {
        el.textContent = wantTxt;
      }

      if (isMainRankList) {
        const rowEl = findTopLevelRankRow(el, rootEl);
        if (rowEl) {
          rowEl.classList.add('ui-rank-row');
          rowEl.setAttribute('data-rank-row', rankTier);
          rowEl.querySelectorAll('.ui-rank-fill').forEach(barEl => {
            barEl.setAttribute('data-rank-bar', rankTier);
          });
        }
      }
    });

    // 3) デザイン3用のカプセル補助チップ識別クラス（デザイン1・2のCSSでは未参照のため完全無影響）
    if (isMainRankList) {
      rootEl.querySelectorAll('span').forEach(sp => {
        if (sp.classList.contains('ui-rank-badge') || sp.closest('.ui-rank-track')) return;
        const cls = String(sp.className || '');
        const hasPad = /\bpx-(?:1|1\.5|2|2\.5)\b/.test(cls);
        const hasSurface = /\b(?:bg-|border)\b/.test(cls) || Boolean(sp.style && sp.style.backgroundColor);
        if (hasPad && hasSurface) {
          sp.classList.add('ui-rank-inline-chip');
        }
      });
    }
  }

  function polishSingleObservedRankingRoot(rootEl) {
    if (_syncingRankDom || !rootEl) return;
    _syncingRankDom = true;
    try {
      polishRankingContainer(rootEl, getActiveDesign());
      if (rootEl.__v290RankObs) { try { rootEl.__v290RankObs.takeRecords(); } catch (e) {} }
    } finally {
      _syncingRankDom = false;
    }
  }

  function syncAllWebRankingDom(optsArg) {
    const skipInline = Boolean(optsArg && optsArg.skipInlineSync);
    const hmSec = typeof document !== 'undefined' ? document.getElementById('tab-streaming') : null;
    if ((!hmSec || !hmSec.classList.contains('hidden')) && typeof window.__syncStreamingHeatmapDesign === 'function') {
      try { window.__syncStreamingHeatmapDesign(); } catch (e) {}
    }
    if (!skipInline && typeof window.__syncDesign2InlineColors === 'function') {
      try { window.__syncDesign2InlineColors(); } catch (e) {}
    }
    if (_syncingRankDom || typeof document === 'undefined') return;
    _syncingRankDom = true;
    try {
      const dMode = getActiveDesign();
      RANKING_ROOT_IDS.forEach(id => {
        const rootEl = document.getElementById(id);
        if (!rootEl) return;
        if (!rootEl.__v270RankObserved && typeof MutationObserver === 'function') {
          rootEl.__v270RankObserved = true;
          const obs = new MutationObserver(() => polishSingleObservedRankingRoot(rootEl));
          obs.observe(rootEl, { childList: true, subtree: true });
          rootEl.__v290RankObs = obs;
        }
        const hiddenTab = rootEl.closest && rootEl.closest('section[id^="tab-"].hidden');
        if (!hiddenTab) {
          polishRankingContainer(rootEl, dMode);
        }
        if (rootEl.__v290RankObs) { try { rootEl.__v290RankObs.takeRecords(); } catch (e) {} }
      });
    } finally {
      _syncingRankDom = false;
    }
  }

  window.__syncWebRankingAndHeatmapDesign = syncAllWebRankingDom;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', syncAllWebRankingDom, { once: true });
    } else {
      syncAllWebRankingDom();
    }
  }
})();

// =========================================================================
// 全タブ共通：ギャラリーカードのバッジ重複表記クリーンアップ (v267)
// - サムネイル上の角バッジ（種別・配信タグ・チャンネル・日付・時間等）と同一の表記が
//   タイトル下の補足行や代替サムネ中央に重複表示されている場合、固有情報のみを残して整理
// =========================================================================
(function bindGalleryCardRedundantLabelCleaner() {
  const GALLERY_CONTAINER_IDS = [
    'eventGalleryViewWrap',
    'musicGalleryGridContainer',
    'streamLogGalleryViewWrap',
    'youtubeBodyContainer',
    'releaseBodyContainer'
  ];
  let _cleaningGalleryDom = false;

  function normCmpToken(raw) {
    return String(raw || '')
      .normalize('NFKC')
      .replace(/^[#＃★☆♪♫♬✦◆●■▶▷\s]+/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function isYoutubeGalleryTimeToken(raw) {
    const t = String(raw || '').normalize('NFKC').trim();
    if (!t) return false;
    return /^(?:(?:投稿時刻|開始時刻|時刻|時間)\s*[:：]?\s*)?\d{1,2}:\d{2}(?::\d{2})?$/.test(t)
      || /^\d{1,2}時(?:\d{1,2}分)?$/.test(t);
  }

  function stripYoutubeLeadingTimePrefix(raw) {
    return String(raw || '')
      .replace(/^(?:(?:投稿時刻|開始時刻|時刻|時間)\s*[:：]?\s*)?\d{1,2}:\d{2}(?::\d{2})?\s*(?:[·・｜|\/\-]\s*|\s+)/, '')
      .trim();
  }

  function cleanSingleGalleryCard(cardEl) {
    if (!cardEl || cardEl.dataset.v267DedupDone === '1') return;
    cardEl.dataset.v267DedupDone = '1';
    if (!cardEl.children || cardEl.children.length < 2) return;

    const thumbBox = cardEl.children[0];
    const bodyBox = cardEl.children[1];
    if (!thumbBox || !bodyBox) return;
    const isYoutubeCard = Boolean(cardEl.closest && cardEl.closest('#youtubeBodyContainer'));

    // 1) サムネイル上のオーバーレイバッジ文字列を収集（YouTubeギャラリーの日付バッジに時刻が付随している場合は日付のみに整形）
    const badgeTokens = new Set();
    thumbBox.querySelectorAll('span, button').forEach(bEl => {
      if (bEl.closest('.mv-thumb-fallback')) return;
      let raw = String(bEl.textContent || '').trim();
      if (!raw) return;
      if (isYoutubeCard) {
        const strippedDateBadge = raw.replace(/^(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}(?:\s*\([^)]+\))?)\s+\d{1,2}:\d{2}(?::\d{2})?$/, '$1');
        if (strippedDateBadge !== raw) {
          raw = strippedDateBadge;
          bEl.textContent = raw;
        }
      }
      const fullKey = normCmpToken(raw);
      if (fullKey) badgeTokens.add(fullKey);
      // 「Full · Solo」「Full / Solo」等の複合バッジは個別トークンも登録（日付 2026/03/28 は分割しない）
      if (/[·・｜|]|\s\/\s/.test(raw)) {
        raw.split(/\s*(?:[·・｜|]|\s\/\s)\s*/).forEach(part => {
          const pk = normCmpToken(part);
          if (pk) badgeTokens.add(pk);
        });
      }
    });
    if (!badgeTokens.size && !isYoutubeCard) return;

    // 2) 画像未登録・読込失敗時の代替サムネ（.mv-thumb-fallback）内の重複種別名を控えめな記号のみに整理
    thumbBox.querySelectorAll('.mv-thumb-fallback').forEach(fbEl => {
      if (fbEl.querySelector('svg, img')) return;
      const rawFb = String(fbEl.textContent || '').trim();
      if (!rawFb) return;
      const leadSymMatch = rawFb.match(/^([★☆♪♫♬🎤🎬🎥📺💿📀🎵🎶▶▷✦◆]+)\s*(.+)$/);
      const labelPart = leadSymMatch ? leadSymMatch[2] : rawFb;
      const fbKey = normCmpToken(labelPart);
      if (fbKey && badgeTokens.has(fbKey)) {
        const sym = leadSymMatch ? leadSymMatch[1] : '♪';
        fbEl.innerHTML = `<span class="text-base opacity-35">${sym}</span>`;
      }
    });

    // 3) タイトル下の補足行から、サムネ上バッジ重複項目およびYouTubeギャラリーの時刻表記（19:00 / 21:17 · 共演:...）を除去 (v340)
    const titleEl = bodyBox.querySelector('.log-title-clamp, .detail-title-clamp') || bodyBox.children[0];
    const titleKey = titleEl ? normCmpToken(titleEl.getAttribute('title') || titleEl.textContent || '') : '';

    Array.from(bodyBox.children).forEach(child => {
      if (!child || child === titleEl) return;
      if (child.querySelector && child.querySelector('button, a, input, select, textarea, [onclick]')) return;

      if (!child.children || child.children.length === 0) {
        const rawSub = String(child.textContent || '').trim();
        if (!rawSub) {
          child.classList.add('hidden');
          return;
        }
        const parts = rawSub.split(/\s*(?:[·・｜|]|\s\/\s)\s*/).map(s => s.trim()).filter(Boolean);
        const kept = [];
        parts.forEach(origPart => {
          let p = origPart;
          if (isYoutubeCard) {
            if (isYoutubeGalleryTimeToken(p)) return;
            p = stripYoutubeLeadingTimePrefix(p);
            if (!p || isYoutubeGalleryTimeToken(p)) return;
          }
          const pk = normCmpToken(p);
          if (!pk) return;
          if (badgeTokens.has(pk)) return;
          if (titleKey && pk === titleKey) return;
          kept.push(p);
        });
        if (!kept.length) {
          child.textContent = '';
          child.classList.add('hidden');
        } else {
          const joined = kept.join(' · ');
          if (joined !== rawSub) {
            child.textContent = joined;
          }
        }
      } else {
        // 子要素がある場合（<span>群、または <span>時刻</span> + テキストノード「 · 共演: ...」の混在構造にも対応）
        if (isYoutubeCard) {
          Array.from(child.childNodes).forEach(n => {
            if (n.nodeType === 3) {
              const tx = String(n.nodeValue || '');
              const cleanedTx = tx
                .replace(/^\s*(?:(?:投稿時刻|開始時刻|時刻|時間)\s*[:：]?\s*)?\d{1,2}:\d{2}(?::\d{2})?\s*(?:[·・｜|]|\/)?\s*/, '')
                .replace(/^\s*(?:[·・｜|]|\/)\s*/, '');
              if (cleanedTx !== tx) n.nodeValue = cleanedTx;
            }
          });
        }
        const subChildren = Array.from(child.children);
        const allPlainSpans = subChildren.every(el => el.tagName === 'SPAN' && (!el.children || el.children.length === 0));
        if (!allPlainSpans) {
          if (isYoutubeCard) {
            const remTx = String(child.textContent || '').trim();
            if (!remTx || isYoutubeGalleryTimeToken(remTx)) {
              child.textContent = '';
              child.classList.add('hidden');
            }
          }
          return;
        }
        let visibleCount = 0;
        subChildren.forEach(sp => {
          let spTx = String(sp.textContent || '').trim();
          if (isYoutubeCard && spTx && !isYoutubeGalleryTimeToken(spTx)) {
            const strippedSp = stripYoutubeLeadingTimePrefix(spTx);
            if (strippedSp !== spTx) {
              spTx = strippedSp;
              sp.textContent = spTx;
            }
          }
          const sk = normCmpToken(spTx);
          const isSepOnly = /^[·・｜|\/-]+$/.test(spTx);
          if (!sk || isSepOnly || badgeTokens.has(sk) || (titleKey && sk === titleKey) || (isYoutubeCard && isYoutubeGalleryTimeToken(spTx))) {
            sp.classList.add('hidden');
          } else {
            visibleCount += 1;
          }
        });
        const directTextLeft = Array.from(child.childNodes)
          .filter(n => n.nodeType === 3)
          .map(n => String(n.nodeValue || '').replace(/^[\s·・｜|\/-]+|[\s·・｜|\/-]+$/g, '').trim())
          .filter(Boolean)
          .join('');
        if (visibleCount === 0 && !directTextLeft) {
          child.classList.add('hidden');
        }
      }
    });
  }

  function cleanAllGalleryContainers() {
    if (_cleaningGalleryDom || typeof document === 'undefined') return;
    _cleaningGalleryDom = true;
    try {
      GALLERY_CONTAINER_IDS.forEach(id => {
        const root = document.getElementById(id);
        if (!root) return;
        if (!root.__v267DedupObserved && typeof MutationObserver === 'function') {
          root.__v267DedupObserved = true;
          const obs = new MutationObserver(() => cleanAllGalleryContainers());
          obs.observe(root, { childList: true, subtree: true });
          root.__v290DedupObs = obs;
        }
        root.querySelectorAll('.mv-gallery-card').forEach(cleanSingleGalleryCard);
        if (root.__v290DedupObs) { try { root.__v290DedupObs.takeRecords(); } catch (e) {} }
      });
    } finally {
      _cleaningGalleryDom = false;
    }
  }

  [
    'renderAll',
    'renderEventSection',
    'renderMusicSection',
    'renderMusicGallery',
    'renderStreamingSection',
    'renderStreamLogsTable',
    'renderYoutubeSection',
    'renderYoutubeBodyOnly',
    'setYoutubeViewMode',
    'setYoutubeGalleryCols',
    'setYoutubePeriodScope',
    'renderReleaseSection',
    'renderReleaseBodyOnly'
  ].forEach(fnName => {
    if (typeof window[fnName] === 'function' && !window[fnName].__v267DedupHooked) {
      const orig = window[fnName];
      const wrapped = function () {
        const res = orig.apply(this, arguments);
        cleanAllGalleryContainers();
        return res;
      };
      wrapped.__v267DedupHooked = true;
      Object.keys(orig).forEach(k => {
        if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
      });
      window[fnName] = wrapped;
    }
  });

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', cleanAllGalleryContainers, { once: true });
    } else {
      cleanAllGalleryContainers();
    }
  }
})();

// =========================================================================
// 歴代推移「年度別サマリー」の王冠絵文字（👑）を各デザインのトーンに馴染むミニマル4光星SVGマーカーへ統一 (v298)
// =========================================================================
(function bindHistoricalBestMarkReplacer() {
  const BEST_STAR_SVG_HTML = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.2L9.85 6.15L14.8 8L9.85 9.85L8 14.8L6.15 9.85L1.2 8L6.15 6.15Z"/></svg>';
  const CROWN_EMOJI_RE = /\uD83D\uDC51\uFE0F?/g;
  let _replacingCrowns = false;

  function replaceCrownEmojisWithinRoot(rootEl) {
    if (!rootEl || !rootEl.querySelectorAll) return;
    // 1) 👑 のみを含む単体 span/i 要素を直接ミニマルアイコンへ置換
    Array.from(rootEl.querySelectorAll('span, i, em, b')).forEach(el => {
      if (el.classList && el.classList.contains('arc-best-mark')) return;
      if (el.children && el.children.length > 0) return;
      const raw = String(el.textContent || '').trim();
      if (raw === '👑' || raw === '👑️') {
        el.classList.add('arc-best-mark');
        el.setAttribute('aria-label', '歴代1位');
        el.innerHTML = BEST_STAR_SVG_HTML;
      }
    });

    // 2) テキストノード内に「👑 806.7h」「👑＝歴代1位」のように含まれるケースも安全に置換
    if (typeof document === 'undefined' || typeof document.createTreeWalker !== 'function') return;
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
    const hitNodes = [];
    let curNode = walker.nextNode();
    while (curNode) {
      if (curNode.nodeValue && CROWN_EMOJI_RE.test(curNode.nodeValue)) {
        hitNodes.push(curNode);
      }
      CROWN_EMOJI_RE.lastIndex = 0;
      curNode = walker.nextNode();
    }

    hitNodes.forEach(tNode => {
      const parent = tNode.parentNode;
      if (!parent) return;
      const parts = String(tNode.nodeValue || '').split(/\uD83D\uDC51\uFE0F?/);
      if (parts.length < 2) return;
      const frag = document.createDocumentFragment();
      parts.forEach((part, idx) => {
        if (part) frag.appendChild(document.createTextNode(part));
        if (idx < parts.length - 1) {
          const mark = document.createElement('span');
          mark.className = 'arc-best-mark';
          mark.setAttribute('title', '歴代1位');
          mark.setAttribute('aria-label', '歴代1位');
          mark.innerHTML = BEST_STAR_SVG_HTML;
          frag.appendChild(mark);
        }
      });
      parent.replaceChild(frag, tNode);
    });
  }

  function syncHistoricalBestMarks() {
    if (_replacingCrowns || typeof document === 'undefined') return;
    _replacingCrowns = true;
    try {
      ['archiveYearlySummaryTableWrap', 'ovSubPane-history', 'archiveRecordDuelWrap'].forEach(id => {
        const root = document.getElementById(id);
        if (!root) return;
        if (!root.__v298BestMarkObs && typeof MutationObserver === 'function') {
          const obs = new MutationObserver(() => syncHistoricalBestMarks());
          obs.observe(root, { childList: true, subtree: true });
          root.__v298BestMarkObs = obs;
        }
        replaceCrownEmojisWithinRoot(root);
        if (root.__v298BestMarkObs) {
          try { root.__v298BestMarkObs.takeRecords(); } catch (e) {}
        }
      });
    } finally {
      _replacingCrowns = false;
    }
  }

  [
    'renderAll',
    'renderOverviewSection',
    'renderArchiveSection',
    'setOverviewSubMode',
    'toggleFairCompareMode',
    'setFairCompareMonth'
  ].forEach(fnName => {
    if (typeof window[fnName] === 'function' && !window[fnName].__v298BestMarkHooked) {
      const orig = window[fnName];
      const wrapped = function () {
        const res = orig.apply(this, arguments);
        syncHistoricalBestMarks();
        return res;
      };
      wrapped.__v298BestMarkHooked = true;
      Object.keys(orig).forEach(k => {
        if (k.startsWith('__') && !(k in wrapped)) wrapped[k] = orig[k];
      });
      window[fnName] = wrapped;
    }
  });

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', syncHistoricalBestMarks, { once: true });
    } else {
      syncHistoricalBestMarks();
    }
    window.addEventListener('load', syncHistoricalBestMarks, { once: true });
  }
})();
