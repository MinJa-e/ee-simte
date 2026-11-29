// 이이심테 (ee-simte) — 테스트 진행 로직 (질문 진행 -> 결과 -> 공유 카드)
(function () {
  "use strict";

  var testId = window.__TEST_ID__;
  var test = (window.EESIMTE_TESTS || {})[testId];
  var root = document.getElementById("test-root");

  if (!test || !root) {
    if (root) root.innerHTML = '<p class="error">테스트를 찾을 수 없어요.</p>';
    return;
  }

  var state = { idx: 0, scores: {} };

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
    box.appendChild(el("h2", "", esc(test.subtitle)));
    box.appendChild(el("p", "intro-text", esc(test.intro)));
    var btn = el("button", "btn btn-primary", "테스트 시작하기");
    btn.addEventListener("click", function () { renderQuestion(); });
    box.appendChild(btn);
    root.appendChild(box);
  }

  function renderQuestion() {
    var q = test.questions[state.idx];
    root.innerHTML = "";

    var progress = el("div", "progress-wrap");
    var bar = el("div", "progress-bar");
    var pct = Math.round((state.idx / test.questions.length) * 100);
    bar.style.width = pct + "%";
    progress.appendChild(bar);
    root.appendChild(progress);

    root.appendChild(el("p", "q-count", (state.idx + 1) + " / " + test.questions.length));
    root.appendChild(el("h2", "question", esc(q.q)));

    var list = el("div", "options");
    q.options.forEach(function (opt) {
      var b = el("button", "opt", esc(opt.t));
      b.addEventListener("click", function () {
        state.scores[opt.y] = (state.scores[opt.y] || 0) + 1;
        state.idx += 1;
        if (state.idx >= test.questions.length) renderResult();
        else renderQuestion();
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
    card.appendChild(el("p", "result-label", "당신의 유형은"));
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
    save.addEventListener("click", function () { saveCard(cv, r); });
    var share = el("button", "btn btn-secondary", "🔗 결과 링크 공유하기");
    share.addEventListener("click", shareLink);
    btns.appendChild(save);
    btns.appendChild(share);
    root.appendChild(btns);

    // (1) 골드박스 커스텀 배너 — 넓은 범위 랜딩(오늘의 특가)
    var gb = el("a", "cp-banner");
    gb.href = "https://link.coupang.com/a/i4UNHQXC1c";
    gb.target = "_blank";
    gb.rel = "noopener sponsored";
    gb.appendChild(el("span", "cp-banner-title", "🎉 오늘의 골드박스 특가 보고 가기"));
    gb.appendChild(el("span", "cp-banner-sub", "매일 바뀌는 한정 특가, 지금 뭘 살 수 있을까?"));
    root.appendChild(gb);
    root.appendChild(el("p", "ad-disclosure", "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."));

    // (2) 다이나믹 배너 (식품 카테고리 베스트 캐러셀, 코드: 1060787)
    var dyn = el("div", "cp-dynamic");
    dyn.appendChild(el("p", "coupang-title", "🛒 요즘 많이 사는 식품 베스트"));
    var dg = document.createElement("div");
    dg.className = "cp-coupang-g";
    dyn.appendChild(dg);
    root.appendChild(dyn);
    var dIfr = document.createElement("iframe");
    dIfr.src = "https://ads-partners.coupang.com/widgets.html?id=1060787&template=carousel&trackingCode=AF2139208&width=680&height=140";
    dIfr.width = "100%";
    dIfr.height = "150";
    dIfr.frameBorder = "0";
    dIfr.scrolling = "no";
    dIfr.loading = "lazy";
    dIfr.style.borderRadius = "10px";
    dg.appendChild(dIfr);

    // 쿠팡 파트너스 검색 위젯 (계정 연동 링크 + 대가성 문구)
    var cp = el("div", "coupang-box");
    cp.appendChild(el("p", "coupang-title", "🛒 오늘 결과에 어울리는 물건, 쿠팡에서 골라보기"));
    var cfr = document.createElement("iframe");
    cfr.src = "https://coupa.ng/crvjyG";
    cfr.width = "100%";
    cfr.height = "75";
    cfr.frameBorder = "0";
    cfr.scrolling = "no";
    cfr.setAttribute("referrerpolicy", "unsafe-url");
    cfr.loading = "lazy";
    cp.appendChild(cfr);
    cp.appendChild(el("p", "ad-disclosure", "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."));
    root.appendChild(cp);

    // 애드센스 배너 자리 (승인 후 코드 삽입)
    var ad = el("div", "ad-slot");
    ad.id = "ad-result-bottom";
    root.appendChild(ad);

    var again = el("button", "btn btn-ghost", "↻ 다시 하기");
    again.addEventListener("click", function () {
      state = { idx: 0, scores: {} };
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

      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "bold 44px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("이이심테 연말 회식 성향 테스트", cv.width / 2, 110);

      ctx.font = "300px sans-serif";
      ctx.fillText(r.emoji, cv.width / 2, 560);

      ctx.fillStyle = "#1f2233";
      ctx.font = "bold 110px sans-serif";
      ctx.fillText(r.name, cv.width / 2, 800);

      ctx.font = "54px sans-serif";
      ctx.fillText(r.tagline, cv.width / 2, 900);

      ctx.fillStyle = "rgba(31,34,51,0.75)";
      ctx.font = "40px sans-serif";
      ctx.fillText("ee-simte · 다른 테스트도 하러가기", cv.width / 2, 1240);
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
      alert("이 브라우저에서는 저장이 지원되지 않아요. 스크린샷으로 저장해주세요!");
    }
  }

  function shareLink() {
    var payload = {
      title: "이이심테 — " + test.title,
      text: "나의 유형은 " + calcResult().name + "! 당신은?",
      url: location.href
    };
    if (navigator.share) {
      navigator.share(payload).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(payload.url).then(function () {
        alert("링크를 복사했어요!");
      }, function () {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderIntro);
  } else {
    renderIntro();
  }
})();
