/**
 * 앱 안에 띄운 당근 화면에 넣는 스크립트.
 * 화면을 바꾸지 않고 읽기만 한다:
 *  - 지금 보고 있는 것이 매물 상세인지 앱에 알려 준다 (그래야 앱이 스캔 버튼을 띄운다).
 *  - 앱이 요청하면(window.__ansimCollect) 제목·가격·설명·사진 주소와, 그 화면에 보이는 글·다른 매물 카드를 모아 앱에 넘긴다.
 *  - 사용자가 본 검색 결과·판매자 프로필 화면의 글도 앱에 알려 준다. 사용자가 열지 않은 화면은 읽지 않는다.
 * 당근 화면 구조가 바뀌어도 버티도록, 구조화 데이터(JSON-LD) → 페이지 제목 → 화면의 큰 사진 순으로 찾는다.
 */
export const INJECTED = `
(function () {
  if (window.__ansimReady) return;
  window.__ansimReady = true;

  function send(msg) {
    try { window.ReactNativeWebView.postMessage(JSON.stringify(msg)); } catch (e) {}
  }

  // 매물 상세 주소: /kr/buy-sell/<제목>-<영숫자 아이디>/
  function isListingUrl() {
    var p = location.pathname;
    return /\\/buy-sell\\/[^/]+-[a-z0-9]{6,}\\/?$/i.test(p) && p.indexOf('/search/') === -1;
  }

  // 구조화 데이터에서 지금 주소와 맞는 상품을 찾는다 (화면만 바뀌고 예전 데이터가 남아 있을 수 있다)
  function product() {
    var nodes = document.querySelectorAll('script[type="application/ld+json"]');
    for (var i = 0; i < nodes.length; i++) {
      try {
        var data = JSON.parse(nodes[i].textContent);
        var list = Array.isArray(data) ? data : [data];
        for (var j = 0; j < list.length; j++) {
          var it = list[j];
          if (!it || it['@type'] !== 'Product') continue;
          if (it.url) {
            var a = decodeURIComponent(String(it.url)).replace(/\\/$/, '');
            var b = decodeURIComponent(location.href.split('?')[0]).replace(/\\/$/, '');
            if (a.split('/').pop() !== b.split('/').pop()) continue;
          }
          return it;
        }
      } catch (e) {}
    }
    return null;
  }

  // 페이지 제목은 "제목 | 90,000원 | 당근 중고거래" 꼴이다
  function fromTitle() {
    var parts = document.title.split('|').map(function (s) { return s.trim(); });
    var price = '';
    for (var i = 1; i < parts.length; i++) if (/원|나눔/.test(parts[i])) { price = parts[i]; break; }
    return { title: parts[0] || '', price: price };
  }

  function clean(u) {
    try { return new URL(u, location.href).href; } catch (e) { return ''; }
  }

  function photos(p) {
    var seen = {}, out = [];
    function add(u) {
      u = clean(u);
      if (!u || u.indexOf('http') !== 0) return;
      var key = u.split('?')[0];
      if (seen[key]) return;
      seen[key] = true;
      out.push(u);
    }
    if (p && p.image) [].concat(p.image).forEach(function (u) { add(typeof u === 'string' ? u : (u && u.url)); });
    // 화면에 크게 보이는 사진 (프로필·아이콘은 작아서 걸러진다). 다른 매물 추천 사진을 피하려고 위쪽에 있는 것만 본다.
    var imgs = document.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i];
      var r = im.getBoundingClientRect();
      var top = r.top + window.scrollY;
      if (im.naturalWidth >= 300 && r.width >= window.innerWidth * 0.6 && top < window.innerHeight * 1.2) add(im.currentSrc || im.src);
    }
    return out.slice(0, 6);
  }

  // 화면에 보이는 글 (여러 칸 띄어쓰기와 빈 줄은 줄인다)
  function visibleText(max) {
    var el = document.querySelector('main') || document.body;
    var t = (el && el.innerText) || '';
    return t.replace(/[ \\t]+/g, ' ').replace(/\\n\\s*\\n+/g, '\\n').trim().slice(0, max);
  }

  var LISTING_RE = /\\/buy-sell\\/[^/]+-[a-z0-9]{6,}\\/?$/i;

  // 카드가 속한 묶음의 제목 (예: 판매자의 다른 물품, 비슷한 물품)
  function sectionOf(el) {
    var n = el;
    for (var d = 0; d < 8 && n; d++) {
      n = n.parentElement;
      if (!n || n === document.body) break;
      var hs = n.querySelectorAll('h2, h3');
      for (var i = 0; i < hs.length; i++) {
        if (!hs[i].closest('a')) return (hs[i].innerText || '').trim().slice(0, 30);
      }
    }
    return '';
  }

  // 화면에 보이는 다른 매물 카드: 제목·가격·거래 상태만 읽는다 (그 매물을 열지는 않는다)
  function cards() {
    var out = [], seen = {};
    var here = location.pathname.replace(/\\/$/, '');
    var links = document.querySelectorAll('a[href*="/buy-sell/"]');
    for (var i = 0; i < links.length && i < 80 && out.length < 20; i++) {
      var a = links[i], path;
      try { path = new URL(a.href, location.href).pathname.replace(/\\/$/, ''); } catch (e) { continue; }
      if (!LISTING_RE.test(path) || path === here || seen[path]) continue;
      var raw = (a.innerText || '').trim();
      if (!raw) continue;
      var lines = raw.split('\\n');
      var price = '', title = '';
      for (var j = 0; j < lines.length; j++) {
        var line = lines[j].trim();
        if (!line) continue;
        if (!price && /[\\d,.]+\\s*만?\\s*원|나눔/.test(line)) price = line;
        else if (!title && !/^(거래완료|판매완료|예약중)$/.test(line)) title = line;
      }
      if (!title) { var im = a.querySelector('img'); title = (im && im.alt) || ''; }
      if (!title) continue;
      seen[path] = true;
      out.push({
        section: sectionOf(a),
        title: title.slice(0, 80),
        price: price.slice(0, 30),
        status: /거래완료|판매완료/.test(raw) ? '거래완료' : /예약중/.test(raw) ? '예약중' : '판매중'
      });
    }
    return out;
  }

  // 판매자가 본문에 적어 둔 점검 코드 (예: 안심스캔 A7K2Q)
  function recordCode() {
    var m = ((document.body && document.body.innerText) || '').match(/안심\\s*스캔\\s*[#:：]?\\s*([A-Za-z2-9]{5})(?![A-Za-z0-9])/);
    return m ? m[1].toUpperCase() : '';
  }

  window.__ansimCollect = function () {
    var p = product();
    var t = fromTitle();
    var price = t.price;
    if (p && p.offers && p.offers.price) {
      var n = Math.round(Number(p.offers.price));
      if (n > 0) price = n.toLocaleString('ko-KR') + '원';
    }
    var desc = (p && p.description) || '';
    if (!desc) {
      var m = document.querySelector('meta[property="og:description"], meta[name="description"]');
      desc = m ? m.getAttribute('content') || '' : '';
    }
    send({
      type: 'listing', url: location.href, title: (p && p.name) || t.title, price: price,
      desc: String(desc).slice(0, 1500), images: photos(p),
      page: visibleText(6000), similar: cards(), code: recordCode()
    });
  };

  var last = '';
  var ctxPrev = '', ctxSent = '';
  function report() {
    var listing = isListingUrl();
    var code = listing ? recordCode() : '';
    var key = location.href + '|' + listing + '|' + document.title + '|' + code;
    if (key !== last) {
      last = key;
      send({ type: 'page', listing: listing, url: location.href, title: fromTitle().title, code: code });
    }
    // 매물이 아닌 화면(검색 결과, 판매자 프로필 등)은 사용자가 본 그대로를 앱이 기억해 두었다가
    // 다음 스캔 때 참고 자료로 쓴다. 글이 다 뜬 뒤(두 번 연속 같을 때) 한 번만 보낸다.
    if (!listing) {
      var list = cards();
      var t = list.length >= 5
        ? list.map(function (c) { return c.title + ' | ' + c.price + ' | ' + c.status; }).join('\\n')
        : visibleText(3000);
      var id = location.pathname + location.search + '\\n' + t;
      if (id === ctxPrev && id !== ctxSent && t.length > 40) {
        ctxSent = id;
        var where = location.pathname + location.search;
        try { where = decodeURIComponent(where); } catch (e) {}
        // 검색 결과처럼 매물 카드가 여럿이면 카드(제목·가격·거래 상태)도 함께 보낸다. 시세 비교에 쓴다.
        send({ type: 'context', url: where, text: t.slice(0, 3000), cards: list.length >= 5 ? list : [] });
      }
      ctxPrev = id;
    }
  }
  setInterval(report, 700);
  report();
})();
true;
`;
