// =========================================================================
// ツイキャス全過去アーカイブURL 自動収集コンソールスクリプト (@yukimin_2525 専用)
// 【使い方（未ログイン通信で非公開録画が取得できない場合のみ）】
//   1. ブラウザで https://twitcasting.tv/yukimin_2525/show を開く（「非公開の録画も表示」にチェックしてフィルター適用）
//   2. F12 キーを押して「Console（コンソール）」タブを開き、このファイルの中身をすべて貼り付けて Enter
//   3. 全ページを自動で巡回して twitcasting_movies.json がダウンロードされたら、
//      ファイルを移動せずそのまま「ツイキャスURLを取得.bat」を再実行してください（Downloads から自動取込されます）
// =========================================================================
(async function collectYukimiTwitCastingArchives() {
  const USER = 'yukimin_2525';
  const MAX_PAGES = 500;
  const curSearch = location.search || '?filter=watchable%3A0';
  const collected = new Map();
  const visited = new Set();

  function parseCardsFromDoc(doc) {
    const anchors = Array.from(doc.querySelectorAll(`a[href*="/${USER}/movie/"]`));
    let added = 0;
    let minId = null;
    for (const a of anchors) {
      const href = a.getAttribute('href') || '';
      const m = href.match(new RegExp(`/${USER}/movie/(\\d+)`, 'i'));
      if (!m) continue;
      const mid = m[1];
      const numId = Number(mid);
      const card = a.closest('.tw-movie-thumbnail2, .tw-movie-card, li, article, tr') || a;
      const titleEl = card.querySelector('[class*="title"]') || a;
      const timeEl = card.querySelector('time[datetime], [data-timestamp], [class*="date"]');
      const durEl = card.querySelector('[class*="duration"]');
      const dtAttr = (timeEl && (timeEl.getAttribute('datetime') || timeEl.getAttribute('data-timestamp'))) || '';
      const dateText = timeEl ? timeEl.textContent.trim() : card.textContent.replace(/\s+/g, ' ').trim();
      const durText = durEl ? durEl.textContent.trim() : '';
      const rawTitle = (a.getAttribute('title') || (titleEl ? titleEl.textContent : '') || '').replace(/\s+/g, ' ').trim();
      const isCard = Boolean(dtAttr || durText || /\d{4}[\/年-]\d{1,2}/.test(dateText));
      if (isCard && Number.isFinite(numId)) {
        if (minId === null || numId < minId) minId = numId;
      }
      const prev = collected.get(mid) || {};
      if (!collected.has(mid)) added += 1;
      collected.set(mid, {
        movie_id: mid,
        user: USER,
        url: `https://twitcasting.tv/${USER}/movie/${mid}`,
        title: rawTitle.length >= (prev.title || '').length ? rawTitle : prev.title,
        datetime: dtAttr || prev.datetime || '',
        dateText: dateText || prev.dateText || '',
        duration: durText || prev.duration || ''
      });
    }
    return { added, minId };
  }

  let curUrl = `https://twitcasting.tv/${USER}/show${curSearch.includes('watchable') ? curSearch : '?filter=watchable%3A0'}`;
  console.log(`[TwitCasting Collector] 収集を開始します: ${curUrl}`);

  for (let pageIdx = 0; pageIdx < MAX_PAGES; pageIdx++) {
    if (visited.has(curUrl)) break;
    visited.add(curUrl);
    const res = await fetch(curUrl, { credentials: 'include' });
    if (!res.ok) break;
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const { added, minId } = parseCardsFromDoc(doc);
    console.log(`  Page ${pageIdx + 1}: +${added}件 (累計 ${collected.size}件)`);
    if (added === 0 && pageIdx > 0) break;

    let nextHref = '';
    const nextEl = doc.querySelector('a[rel="next"], a[class*="next"]');
    if (nextEl && nextEl.getAttribute('href')) {
      nextHref = new URL(nextEl.getAttribute('href'), curUrl).toString();
    } else {
      const pagerLinks = Array.from(doc.querySelectorAll('a[href*="/show/"]'));
      const cands = [];
      for (const pl of pagerLinks) {
        const u = new URL(pl.getAttribute('href'), curUrl);
        const pm = u.pathname.match(/\/show\/(\d+)-(\d+)/);
        if (pm && Number(pm[1]) > pageIdx) cands.push([Number(pm[1]), u.toString()]);
      }
      cands.sort((a, b) => a[0] - b[0]);
      if (cands.length) nextHref = cands[0][1];
    }
    if (!nextHref && minId) {
      const q = new URL(curUrl).search;
      nextHref = `https://twitcasting.tv/${USER}/show/${pageIdx + 1}-${minId}${q}`;
    }
    if (!nextHref || visited.has(nextHref)) break;
    curUrl = nextHref;
    await new Promise(r => setTimeout(r, 220));
  }

  const payload = {
    user: USER,
    exportedAt: new Date().toISOString(),
    count: collected.size,
    movies: Array.from(collected.values())
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const dl = document.createElement('a');
  dl.href = URL.createObjectURL(blob);
  dl.download = 'twitcasting_movies.json';
  document.body.appendChild(dl);
  dl.click();
  dl.remove();
  console.log(`[完了] ${collected.size}件のアーカイブURLを twitcasting_movies.json に保存しました。「ツイキャスURLを取得.bat」を再実行してください。`);
})();
