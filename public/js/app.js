// 이이심테 (ee-simte) — 테스트 진행 로직 (질문 진행 -> 결과 -> 공유 카드 -> 다른 테스트 추천)
(function () {
  "use strict";

  var testId = window.__TEST_ID__;
  var allTests = window.EESIMTE_TESTS || {};
  var test = allTests[testId];
  var root = document.getElementById("test-root");

  if (!test || !root) {
    if (root) root.innerHTML = '<p class="error">테스트를 찾을 수 없어요.</p>';
    return;
  }

  var state = { idx: 0, scores: {}, history: [] };

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function renderIntro() {
    root.innerHTML = "";
    var box = el("div", "intro-box");
    box.appendChild(el("div", "test-emoji", test.emoji));
    box.appendChild(el("h1", "intro-title", esc(test.title)));
    box.appendChild(el("p", "intro-sub", esc(test.subtitle)));
    box.appendChild(el("p", "intro-text", esc(test.intro)));
    box.appendChild(el("p", "intro-meta", "⏱️ 소요 시간 약 1분 · 질문 " + test.questions.length + "개 · 무료 결과 카드"));
    var btn = el("button", "btn btn-primary", "테스트 시작하기");
    btn.addEventListener("click", function () {
      state = { idx: 0, scores: {}, history: [] };
      renderQuestion();
      window.scrollTo(0, 0);
    });
    box.appendChild(btn);
    root.appendChild(box);
  }

  function renderQuestion() {
    var q = test.questions[state.idx];
    root.innerHTML = "";

    var progress = el("div", "progress-wrap");
    var bar = el("div", "progress-bar");
    var pct = Math.round(((state.idx + 1) / test.questions.length) * 100);
    bar.style.width = pct + "%";
    progress.appendChild(bar);
    root.appendChild(progress);

    var topRow = el("div", "q-top-row");
    if (state.idx > 0) {
      var backBtn = el("button", "btn-back", "← 이전 질문");
      backBtn.type = "button";
      backBtn.addEventListener("click", function () {
        var prevType = state.history.pop();
        if (prevType && state.scores[prevType]) {
          state.scores[prevType] -= 1;
        }
        state.idx = Math.max(0, state.idx - 1);
        renderQuestion();
      });
      topRow.appendChild(backBtn);
    } else {
      topRow.appendChild(el("span", "q-spacer", ""));
    }
    topRow.appendChild(el("p", "q-count", (state.idx + 1) + " / " + test.questions.length));
    topRow.appendChild(el("span", "q-spacer", ""));
    root.appendChild(topRow);

    root.appendChild(el("h2", "question", esc(q.q)));

    var list = el("div", "options");
    q.options.forEach(function (opt) {
      var b = el("button", "opt", esc(opt.t));
      b.type = "button";
      b.addEventListener("click", function () {
        state.scores[opt.y] = (state.scores[opt.y] || 0) + 1;
        state.history.push(opt.y);
        state.idx += 1;
        if (state.idx >= test.questions.length) {
          renderResult();
          window.scrollTo(0, 0);
        } else {
          renderQuestion();
        }
      });
      list.appendChild(b);
    });
    root.appendChild(list);
  }

  function calcResult() {
    var order = test.typeOrder;
    var best = order[0];
    order.forEach(function (k) {
      if ((state.scores[k] || 0) > (state.scores[best] || 0)) best = k;
    });
    return test.types[best];
  }

  function renderResult() {
    var r = calcResult();
    root.innerHTML = "";

    var card = el("div", "result-card");
    card.appendChild(el("p", "result-label", esc(test.title) + " 결과"));
    card.appendChild(el("div", "result-emoji", r.emoji));
    card.appendChild(el("h2", "result-name", esc(r.name)));
    card.appendChild(el("p", "result-tagline", esc(r.tagline)));

    var kws = el("div", "keywords");
    r.keywords.forEach(function (k) { kws.appendChild(el("span", "kw", esc("#" + k))); });
    card.appendChild(kws);

    card.appendChild(el("p", "result-desc", esc(r.desc)));

    var match = el("div", "best-match");
    match.appendChild(el("p", "match-label", "💜 나와 잘 맞는 조합"));
    match.appendChild(el("p", "match-text", esc(r.bestMatch)));
    card.appendChild(match);
    root.appendChild(card);

    var canvasWrap = el("div", "canvas-wrap");
    var cv = document.createElement("canvas");
    cv.id = "share-canvas";
    cv.width = 1080;
    cv.height = 1350;
    canvasWrap.appendChild(cv);
    root.appendChild(canvasWrap);
    drawCard(cv, r);

    var btns = el("div", "btn-group");
    var save = el("button", "btn btn-primary", "🖼️ 결과 카드 저장하기");
    save.type = "button";
    save.addEventListener("click", function () { saveCard(cv, r); });
    var share = el("button", "btn btn-secondary", "🔗 친구에게 테스트 공유하기");
    share.type = "button";
    share.addEventListener("click", function () { shareLink(share, r); });
    btns.appendChild(save);
    btns.appendChild(share);
    root.appendChild(btns);

    // 다른 테스트 추천 (체류시간 및 페이지뷰 확대)
    var otherIds = Object.keys(allTests).filter(function (id) { return id !== testId; });
    if (otherIds.length > 0) {
      var more = el("section", "more-tests");
      more.appendChild(el("p", "section-label", "🔥 다른 인기 테스트도 바로 해보기"));
      var grid = el("div", "test-grid");
      otherIds.forEach(function (id) {
        var t = allTests[id];
        var a = el("a", "test-card");
        a.href = t.file || (id + ".html");
        a.appendChild(el("div", "t-emoji", t.emoji));
        var info = el("div", "");
        info.appendChild(el("div", "t-title", esc(t.title)));
        info.appendChild(el("div", "t-sub", esc(t.shortDesc || t.subtitle)));
        a.appendChild(info);
        grid.appendChild(a);
      });
      more.appendChild(grid);
      root.appendChild(more);
    }

    // (1) 유형 맞춤 쿠팡 파트너스 검색 위젯
    var cp = el("div", "coupang-box");
    var hintTitle = r.itemHint
      ? ("🛒 " + esc(r.name) + " 추천: " + esc(r.itemHint))
      : "🛒 오늘 결과에 어울리는 물건, 쿠팡에서 찾아보기";
    cp.appendChild(el("p", "coupang-title", hintTitle));
    var cfr = document.createElement("iframe");
    cfr.src = "https://coupa.ng/crvjyG";
    cfr.width = "100%";
    cfr.height = "75";
    cfr.frameBorder = "0";
    cfr.scrolling = "no";
    cfr.setAttribute("referrerpolicy", "unsafe-url");
    cfr.loading = "lazy";
    cfr.title = "쿠팡 파트너스 상품 검색";
    cp.appendChild(cfr);
    cp.appendChild(el("p", "ad-disclosure", "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."));
    root.appendChild(cp);

    // (2) 골드박스 커스텀 배너 — 넓은 범위 랜딩(오늘의 특가)
    var gb = el("a", "cp-banner");
    gb.href = "https://link.coupang.com/a/i4UNHQXC1c";
    gb.target = "_blank";
    gb.rel = "noopener sponsored";
    gb.appendChild(el("span", "cp-banner-title", "🎉 오늘의 골드박스 특가 보고 가기"));
    gb.appendChild(el("span", "cp-banner-sub", "매일 바뀌는 한정 특가, 지금 뭘 살 수 있을까?"));
    root.appendChild(gb);
    root.appendChild(el("p", "ad-disclosure", "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."));

    // (3) 다이나믹 배너 (식품 카테고리 베스트 캐러셀, 코드: 1060787)
    var dyn = el("div", "cp-dynamic");
    dyn.appendChild(el("p", "coupang-title", "🛒 요즘 많이 사는 식품 베스트"));
    var dg = document.createElement("div");
    dg.className = "cp-coupang-g";
    dyn.appendChild(dg);
    var dIfr = document.createElement("iframe");
    dIfr.src = "https://ads-partners.coupang.com/widgets.html?id=1060787&template=carousel&trackingCode=AF2139208&width=680&height=140";
    dIfr.width = "100%";
    dIfr.height = "150";
    dIfr.frameBorder = "0";
    dIfr.scrolling = "no";
    dIfr.loading = "lazy";
    dIfr.title = "쿠팡 파트너스 식품 베스트";
    dIfr.style.borderRadius = "10px";
    dg.appendChild(dIfr);
    dyn.appendChild(el("p", "ad-disclosure", "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."));
    root.appendChild(dyn);

    // 애드센스 배너 자리 (비어 있을 때는 CSS로 숨김 처리, 승인 후 코드 삽입)
    var ad = el("div", "ad-slot");
    ad.id = "ad-result-bottom";
    root.appendChild(ad);

    var again = el("button", "btn btn-ghost", "↻ 이 테스트 다시 하기");
    again.type = "button";
    again.addEventListener("click", function () {
      state = { idx: 0, scores: {}, history: [] };
      renderIntro();
      window.scrollTo(0, 0);
    });
    root.appendChild(again);
  }

  function drawCard(cv, r) {
    try {
      var ctx = cv.getContext("2d");
      var g = ctx.createLinearGradient(0, 0, 0, cv.height);
      g.addColorStop(0, r.color1);
      g.addColorStop(1, r.color2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cv.width, cv.height);

      // 상단 흰색 반투명 카드 느낌
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(72, 72, cv.width - 144, cv.height - 144);

      ctx.fillStyle = "#1f2233";
      ctx.font = "bold 44px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("이이심테 · " + test.title, cv.width / 2, 170);

      ctx.font = "280px sans-serif";
      ctx.fillText(r.emoji, cv.width / 2, 540);

      ctx.fillStyle = "#1f2233";
      ctx.font = "bold 96px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.fillText(r.name, cv.width / 2, 760);

      ctx.fillStyle = "rgba(31,34,51,0.85)";
      ctx.font = "48px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.fillText(r.tagline, cv.width / 2, 860);

      var kwText = r.keywords.map(function (k) { return "#" + k; }).join("   ");
      ctx.fillStyle = "rgba(31,34,51,0.72)";
      ctx.font = "bold 38px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.fillText(kwText, cv.width / 2, 980);

      ctx.fillStyle = "rgba(31,34,51,0.68)";
      ctx.font = "36px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.fillText("이이심테 (ee-simte) · 나도 테스트 하러가기", cv.width / 2, 1210);
    } catch (e) {
      /* canvas 미지원 환경 무시 */
    }
  }

  function saveCard(cv, r) {
    try {
      var a = document.createElement("a");
      a.href = cv.toDataURL("image/png");
      a.download = "ee-simte-" + testId + "-result.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      alert("이 브라우저에서는 저장이 지원되지 않아요. 화면을 캡처해서 저장해 주세요!");
    }
  }

  function shareLink(btn, r) {
    var payload = {
      title: "이이심테 — " + test.title,
      text: "나의 유형은 [" + r.name + "]! 너는 어떤 유형일까?",
      url: location.href
    };
    if (navigator.share) {
      navigator.share(payload).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(payload.text + "\n" + payload.url).then(function () {
        var orig = btn.textContent;
        btn.textContent = "✅ 링크와 결과를 복사했어요!";
        setTimeout(function () { btn.textContent = orig; }, 2200);
      }, function () {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderIntro);
  } else {
    renderIntro();
  }
})();
