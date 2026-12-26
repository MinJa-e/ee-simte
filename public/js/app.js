// 이이심테 (ee-simte) — 테스트 진행 로직 (질문 진행 -> 결과 -> 공유 카드 -> 다른 테스트 추천)
(function () {
  "use strict";

  var testId = window.__TEST_ID__;
  var allTests = window.EESIMTE_TESTS || {};
  var catalog = window.EESIMTE_CATALOG || allTests;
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

  function splitSentences(text) {
    var out = [];
    var cur = "";
    var inSingle = false;
    var inDouble = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ch === "'" && !inDouble) inSingle = !inSingle;
      if (ch === '"' && !inSingle) inDouble = !inDouble;
      cur += ch;
      if (!inSingle && !inDouble && (ch === "." || ch === "!" || ch === "?")) {
        var next = text[i + 1];
        if (!next || next === " " || next === "\n") {
          if (cur.trim()) out.push(cur.trim());
          cur = "";
        }
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function buildReadableDesc(descText) {
    var wrap = el("div", "result-desc");
    var raw = String(descText || "").trim();
    var sentences = splitSentences(raw);

    if (sentences.length < 2) {
      wrap.appendChild(el("p", "desc-lead", esc(raw)));
      return wrap;
    }

    var tip = sentences.pop();
    // 핵심 2~3문장만 간결하게 노출 (모바일 가독성 최적화)
    var mainPoints = sentences.slice(0, 3);

    var list = el("div", "desc-list");
    mainPoints.forEach(function (s) {
      var row = el("div", "desc-item");
      row.appendChild(el("span", "desc-bullet", "·"));
      row.appendChild(el("span", "desc-text", esc(s)));
      list.appendChild(row);
    });
    wrap.appendChild(list);

    var tipBox = el("div", "desc-tip");
    tipBox.appendChild(el("span", "desc-tip-label", "✦ 한 줄 팁"));
    tipBox.appendChild(el("p", "desc-tip-text", esc(tip)));
    wrap.appendChild(tipBox);

    return wrap;
  }

  function getSharedTypeKey() {
    try {
      var params = new URLSearchParams(location.search);
      var key = params.get("r");
      return (key && test.types[key]) ? key : null;
    } catch (e) {
      return null;
    }
  }

  function getSavedResult() {
    try {
      var map = JSON.parse(localStorage.getItem("eesimte_results") || "{}");
      var saved = map[testId];
      return (saved && saved.key && test.types[saved.key]) ? saved : null;
    } catch (e) {
      return null;
    }
  }

  function renderIntro() {
    root.innerHTML = "";
    var sharedKey = getSharedTypeKey();
    if (sharedKey) {
      var sr = test.types[sharedKey];
      var banner = el("div", "friend-banner");
      banner.appendChild(el("span", "friend-emoji", sr.emoji));
      var fText = el("div", "");
      fText.appendChild(el("p", "friend-title", "친구의 결과는 [" + esc(sr.name) + "]"));
      fText.appendChild(el("p", "friend-sub", "나는 어떤 유형이 나올지 1분 만에 비교해 보세요."));
      banner.appendChild(fText);
      root.appendChild(banner);
    }

    var box = el("div", "intro-box");
    box.appendChild(el("div", "test-emoji", test.emoji));
    box.appendChild(el("h1", "intro-title", esc(test.title)));
    box.appendChild(el("p", "intro-sub", esc(test.subtitle)));
    box.appendChild(el("p", "intro-text", esc(test.intro)));
    box.appendChild(el("p", "intro-meta", "약 1분 소요 · 질문 " + test.questions.length + "개 · 결과 카드 무료 저장"));
    var btn = el("button", "btn btn-primary", "테스트 시작하기");
    btn.type = "button";
    btn.addEventListener("click", function () {
      state = { idx: 0, scores: {}, history: [] };
      renderQuestion();
      window.scrollTo(0, 0);
    });
    box.appendChild(btn);

    var prev = getSavedResult();
    if (prev) {
      var prevBtn = el("button", "btn btn-secondary", "이전 결과 바로 보기 (" + esc(prev.name) + ")");
      prevBtn.type = "button";
      prevBtn.addEventListener("click", function () {
        renderResult(prev.key, prev.pct || null);
        window.scrollTo(0, 0);
      });
      box.appendChild(prevBtn);
    }

    root.appendChild(box);
  }

  function renderQuestion() {
    var q = test.questions[state.idx];
    root.innerHTML = "";
    var wrapQ = el("div", "fade-in");

    var progress = el("div", "progress-wrap");
    var bar = el("div", "progress-bar");
    var pct = Math.round(((state.idx + 1) / test.questions.length) * 100);
    bar.style.width = pct + "%";
    progress.appendChild(bar);
    wrapQ.appendChild(progress);

    var topRow = el("div", "q-top-row");
    if (state.idx > 0) {
      var backBtn = el("button", "btn-back", "← 이전");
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
    wrapQ.appendChild(topRow);

    wrapQ.appendChild(el("h2", "question", esc(q.q)));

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
    wrapQ.appendChild(list);
    root.appendChild(wrapQ);
  }

  function calcResultKey() {
    var order = test.typeOrder;
    var best = order[0];
    order.forEach(function (k) {
      if ((state.scores[k] || 0) > (state.scores[best] || 0)) best = k;
    });
    return best;
  }

  function markDone(id, typeKey, r, topPct) {
    try {
      var list = JSON.parse(localStorage.getItem("eesimte_done") || "[]");
      if (list.indexOf(id) === -1) {
        list.push(id);
        localStorage.setItem("eesimte_done", JSON.stringify(list));
      }
      var map = JSON.parse(localStorage.getItem("eesimte_results") || "{}");
      map[id] = { key: typeKey, name: r.name, emoji: r.emoji, title: test.title, file: test.file || (id + ".html"), pct: topPct || null };
      localStorage.setItem("eesimte_results", JSON.stringify(map));
    } catch (e) {}
  }

  function buildScoreBars(bestKey) {
    var box = el("div", "score-box");
    box.appendChild(el("p", "score-title", "나의 성향 비율"));
    var total = test.questions.length || 8;
    var sorted = test.typeOrder.slice().sort(function (a, b) {
      return (state.scores[b] || 0) - (state.scores[a] || 0);
    });
    sorted.forEach(function (k) {
      var tp = test.types[k];
      var cnt = state.scores[k] || 0;
      var pct = Math.round((cnt / total) * 100);
      var row = el("div", "score-row" + (k === bestKey ? " is-top" : ""));
      var meta = el("div", "score-meta");
      meta.appendChild(el("span", "score-name", esc(tp.name)));
      meta.appendChild(el("span", "score-pct", pct + "%"));
      row.appendChild(meta);
      var track = el("div", "score-track");
      var fill = el("div", "score-fill");
      fill.style.width = Math.max(pct, 2) + "%";
      track.appendChild(fill);
      row.appendChild(track);
      box.appendChild(row);
    });
    return box;
  }

  function renderResult(overrideKey, overridePct) {
    var bestKey = overrideKey || calcResultKey();
    var r = test.types[bestKey];
    var total = test.questions.length || 8;
    var hasLiveScores = Object.keys(state.scores).length > 0 && !overrideKey;
    var topPct = hasLiveScores ? Math.round(((state.scores[bestKey] || 0) / total) * 100) : (overridePct || null);
    if (hasLiveScores) {
      markDone(testId, bestKey, r, topPct);
    }
    root.innerHTML = "";

    var card = el("div", "result-card");
    var head = el("div", "result-head");
    head.appendChild(el("div", "result-emoji", r.emoji));
    var headText = el("div", "");
    headText.appendChild(el("p", "result-label", esc(test.title) + " 결과"));
    headText.appendChild(el("h2", "result-name", esc(r.name)));
    headText.appendChild(el("p", "result-tagline", esc(r.tagline)));
    head.appendChild(headText);
    card.appendChild(head);

    var kws = el("div", "keywords");
    r.keywords.forEach(function (k) { kws.appendChild(el("span", "kw", esc("#" + k))); });
    card.appendChild(kws);

    card.appendChild(buildReadableDesc(r.desc));
    if (hasLiveScores) {
      card.appendChild(buildScoreBars(bestKey));
    }

    var match = el("div", "best-match");
    match.appendChild(el("p", "match-label", "잘 맞는 조합"));
    match.appendChild(el("p", "match-text", esc(r.bestMatch)));
    card.appendChild(match);

    // 친구 공유 링크(?r=...)로 들어온 경우 케미 비교 카드 표시
    var friendKey = getSharedTypeKey();
    if (friendKey && test.types[friendKey]) {
      var fr = test.types[friendKey];
      var cmp = el("div", "compare-box");
      var verdict = "";
      if (friendKey === bestKey) {
        verdict = "소름 돋는 같은 유형! 말 안 해도 통하는 찰떡 공감 조합이에요.";
      } else if (r.bestMatch && r.bestMatch.indexOf(fr.name) !== -1) {
        verdict = "최고의 환상 궁합! 서로의 빈틈을 가장 완벽하게 채워 주는 조합이에요.";
      } else {
        verdict = "서로 다른 매력의 조합! 같이 있으면 새로운 시야와 재미가 생겨요.";
      }
      cmp.appendChild(el("p", "compare-label", "친구와의 케미 비교"));
      cmp.appendChild(el("p", "compare-pair", fr.emoji + " " + esc(fr.name) + "  ×  " + r.emoji + " " + esc(r.name)));
      cmp.appendChild(el("p", "compare-text", verdict));
      card.appendChild(cmp);
    }

    root.appendChild(card);

    var canvasWrap = el("div", "canvas-wrap");
    var cv = document.createElement("canvas");
    cv.id = "share-canvas";
    cv.width = 1080;
    cv.height = 1350;
    drawCard(cv, r, topPct);
    var cardDataUrl = "";
    try { cardDataUrl = cv.toDataURL("image/png"); } catch (e) {}
    if (cardDataUrl) {
      var img = document.createElement("img");
      img.id = "share-image";
      img.className = "share-image";
      img.src = cardDataUrl;
      img.alt = test.title + " 결과 카드 — " + r.name;
      canvasWrap.appendChild(img);
      canvasWrap.appendChild(el("p", "canvas-hint", "카카오톡·인앱 브라우저에서는 위 카드를 길게 눌러 저장할 수 있어요."));
    } else {
      canvasWrap.appendChild(cv);
    }
    root.appendChild(canvasWrap);

    var btns = el("div", "btn-group");
    var save = el("button", "btn btn-primary", "결과 카드 이미지 저장");
    save.type = "button";
    save.addEventListener("click", function () { saveCard(cv, r); });
    var share = el("button", "btn btn-secondary", "친구에게 테스트 공유하기");
    share.type = "button";
    share.addEventListener("click", function () { shareLink(share, r, bestKey); });
    var copySummary = el("button", "btn btn-ghost", "결과 요약 텍스트 복사");
    copySummary.type = "button";
    copySummary.addEventListener("click", function () {
      var shareUrl = location.origin + location.pathname + (bestKey ? ("?r=" + encodeURIComponent(bestKey)) : "");
      var kwLine = (r.keywords || []).map(function (k) { return "#" + k; }).join(" ");
      var summaryTxt = "[이이심테] " + test.title + "\n" +
        "내 결과: " + r.emoji + " " + r.name + (topPct ? " (일치도 " + topPct + "%)" : "") + "\n" +
        (kwLine ? kwLine + "\n" : "") +
        "케미 비교해 보기 👉 " + shareUrl;
      copyText(summaryTxt, function () {
        var orig = copySummary.textContent;
        copySummary.textContent = "결과 요약을 복사했어요";
        setTimeout(function () { copySummary.textContent = orig; }, 2000);
      });
    });
    btns.appendChild(save);
    btns.appendChild(share);
    btns.appendChild(copySummary);
    root.appendChild(btns);

    // 전체 유형 둘러보기 아코디언
    var details = document.createElement("details");
    details.className = "all-types-box";
    var summary = el("summary", "all-types-summary", "이 테스트의 전체 유형 " + test.typeOrder.length + "가지 보기");
    details.appendChild(summary);
    var tList = el("div", "all-types-list");
    test.typeOrder.forEach(function (k) {
      var item = test.types[k];
      var row = el("div", "type-mini" + (k === bestKey ? " is-mine" : ""));
      row.appendChild(el("span", "type-mini-emoji", item.emoji));
      var meta = el("div", "");
      meta.appendChild(el("p", "type-mini-name", esc(item.name) + (k === bestKey ? '<span class="mine-tag">내 결과</span>' : "")));
      meta.appendChild(el("p", "type-mini-tag", esc(item.tagline)));
      row.appendChild(meta);
      tList.appendChild(row);
    });
    details.appendChild(tList);
    root.appendChild(details);

    // (1) 유형 맞춤 쿠팡 파트너스 검색 위젯 (결과 직후 자연스러운 전환 위치)
    var cp = el("div", "coupang-box");
    var hintTitle = r.itemHint
      ? (esc(r.name) + " 추천 · " + esc(r.itemHint))
      : "결과에 어울리는 상품 찾아보기";
    cp.appendChild(el("p", "coupang-title", hintTitle));
    if (r.itemHint) {
      var stripRe = /^[^·]*(?:주는|돕는|어울리는|좋은|위한|있는|없는|책임지는|검증된|즐기는|내는|살아나는|만드는|바꾸는|완성하는|맞는|시작하는|응원하는|끌어올리는|높이는|지키는|잡는|남기는|채우는|챙기는|관리하는|보관하는|먹는|최적화된|대용|촬영하는|재현하는|살리는|깔끔한|키우는|선물하는|기록하는|부르는|쓰는|받는)\s+/;
      var rawHint = r.itemHint.replace(/아이템\s*$/, "").trim().replace(stripRe, "");
      var chipList = rawHint.split("·").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 3);
      if (chipList.length > 0) {
        cp.appendChild(el("p", "cp-chip-guide", "추천 키워드를 누르면 복사돼요 · 아래 검색창에 바로 붙여넣어 보세요"));
        var chipRow = el("div", "cp-chips");
        chipList.forEach(function (kw) {
          var b = el("button", "cp-chip", "🔍 " + esc(kw));
          b.type = "button";
          b.addEventListener("click", function () {
            copyText(kw, function () {
              var orig = "🔍 " + kw;
              b.textContent = "✓ 복사됨 · 아래 검색창에 붙여넣기";
              b.classList.add("is-copied");
              setTimeout(function () {
                b.textContent = orig;
                b.classList.remove("is-copied");
              }, 1600);
            });
          });
          chipRow.appendChild(b);
        });
        cp.appendChild(chipRow);
      }
    }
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

    // (2) 골드박스 커스텀 배너
    var gb = el("a", "cp-banner");
    gb.href = "https://link.coupang.com/a/i4UNHQXC1c";
    gb.target = "_blank";
    gb.rel = "noopener sponsored";
    var gbText = el("div", "");
    gbText.appendChild(el("span", "cp-banner-title", "오늘의 골드박스 한정 특가"));
    gbText.appendChild(el("span", "cp-banner-sub", "매일 바뀌는 특가 상품 모아보기"));
    gb.appendChild(gbText);
    gb.appendChild(el("span", "cp-banner-pill", "보러가기 →"));
    root.appendChild(gb);
    root.appendChild(el("p", "ad-disclosure", "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."));

    // 다른 테스트 스마트 추천 (미참여 테스트 무작위 셔플 우선 최대 3개)
    function shuffleIds(arr) {
      var copy = arr.slice();
      for (var i = copy.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    }
    var doneList = [];
    try { doneList = JSON.parse(localStorage.getItem("eesimte_done") || "[]"); } catch (e) {}
    var otherIds = Object.keys(catalog).filter(function (id) { return id !== testId; });
    var undone = shuffleIds(otherIds.filter(function (id) { return doneList.indexOf(id) === -1; }));
    var doneOthers = shuffleIds(otherIds.filter(function (id) { return doneList.indexOf(id) !== -1; }));
    var picks = undone.concat(doneOthers).slice(0, 3);

    if (picks.length > 0) {
      var more = el("section", "more-tests");
      var totalCatalog = Object.keys(catalog).length;
      var moreTitle = doneList.length > 0
        ? ("다음에 해볼 추천 테스트 · " + doneList.length + " / " + totalCatalog + " 완료")
        : "다음에 해볼 추천 테스트";
      more.appendChild(el("p", "section-label", moreTitle));
      var grid = el("div", "test-grid");
      picks.forEach(function (id) {
        var t = catalog[id];
        var a = el("a", "test-card");
        a.href = t.file || (id + ".html");
        a.appendChild(el("div", "t-emoji", t.emoji));
        var info = el("div", "t-body");
        info.appendChild(el("div", "t-title", esc(t.title)));
        info.appendChild(el("div", "t-sub", esc(t.shortDesc || t.subtitle)));
        a.appendChild(info);
        a.appendChild(el("span", "t-arrow", "→"));
        grid.appendChild(a);
      });
      more.appendChild(grid);
      var allLink = el("a", "btn btn-secondary btn-link", "전체 " + Object.keys(catalog).length + "개 테스트 모두 보기");
      allLink.href = "index.html";
      more.appendChild(allLink);
      root.appendChild(more);
    }

    // (3) 다이나믹 배너 (식품 카테고리 베스트 캐러셀)
    var dyn = el("div", "cp-dynamic");
    dyn.appendChild(el("p", "coupang-title", "요즘 많이 찾는 식품 베스트"));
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
    dIfr.style.borderRadius = "8px";
    dg.appendChild(dIfr);
    dyn.appendChild(el("p", "ad-disclosure", "이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다."));
    root.appendChild(dyn);

    // 애드센스 배너 자리 (승인 후 코드 삽입)
    var ad = el("div", "ad-slot");
    ad.id = "ad-result-bottom";
    root.appendChild(ad);

    if (undone.length > 0) {
      var nextPick = catalog[undone[Math.floor(Math.random() * undone.length)]];
      if (nextPick) {
        var nextBtn = el("a", "btn btn-primary btn-link", "안 해본 다음 테스트 바로 하기 →");
        nextBtn.href = nextPick.file || (nextPick.id + ".html");
        root.appendChild(nextBtn);
      }
    }

    var again = el("button", "btn btn-ghost", "이 테스트 다시 하기");
    again.type = "button";
    again.addEventListener("click", function () {
      state = { idx: 0, scores: {}, history: [] };
      renderIntro();
      window.scrollTo(0, 0);
    });
    root.appendChild(again);
  }

  function drawCard(cv, r, topPct) {
    try {
      var ctx = cv.getContext("2d");
      // 에디토리얼 페이퍼 톤 배경
      ctx.fillStyle = "#F5F4F0";
      ctx.fillRect(0, 0, cv.width, cv.height);

      // 화이트 메인 카드 프레임
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(68, 68, cv.width - 136, cv.height - 136);
      ctx.strokeStyle = "#191919";
      ctx.lineWidth = 4;
      ctx.strokeRect(68, 68, cv.width - 136, cv.height - 136);

      // 상단 라벨 및 구분선
      ctx.fillStyle = "#6E6E73";
      ctx.font = "600 34px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("이이심테 · " + test.title, cv.width / 2, 165, 840);

      ctx.strokeStyle = "#E6E6E1";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(140, 210);
      ctx.lineTo(cv.width - 140, 210);
      ctx.stroke();

      // 아이콘 원형 배지
      ctx.fillStyle = "#F2F2EE";
      ctx.beginPath();
      ctx.arc(cv.width / 2, 420, 140, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = "164px sans-serif";
      ctx.fillText(r.emoji, cv.width / 2, 478);

      // 성향 일치도 배지
      if (topPct) {
        ctx.fillStyle = "#191919";
        ctx.fillRect(cv.width / 2 - 145, 595, 290, 56);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "700 28px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
        ctx.fillText("성향 일치도 " + topPct + "%", cv.width / 2, 632);
      }

      // 유형명
      ctx.fillStyle = "#191919";
      ctx.font = "800 80px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.fillText(r.name, cv.width / 2, 755, 840);

      // 한 줄 설명
      ctx.fillStyle = "#59595E";
      ctx.font = "600 38px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.fillText(r.tagline, cv.width / 2, 835, 840);

      // 키워드
      var kwText = r.keywords.map(function (k) { return "#" + k; }).join("   ");
      ctx.fillStyle = "#E85D3F";
      ctx.font = "700 34px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.fillText(kwText, cv.width / 2, 945, 840);

      // 하단 구분선 및 브랜드 푸터
      ctx.strokeStyle = "#E6E6E1";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(140, 1110);
      ctx.lineTo(cv.width - 140, 1110);
      ctx.stroke();

      ctx.fillStyle = "#191919";
      ctx.font = "700 32px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.fillText("ee-simte", cv.width / 2, 1185);
      ctx.fillStyle = "#8A8A90";
      ctx.font = "500 28px Pretendard, Apple SD Gothic Neo, Malgun Gothic, sans-serif";
      ctx.fillText("minja-e.github.io/ee-simte", cv.width / 2, 1230);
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

  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function copyText(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        if (onDone) onDone();
      }, function () {
        if (fallbackCopy(text) && onDone) onDone();
      });
    } else if (fallbackCopy(text) && onDone) {
      onDone();
    }
  }

  function shareLink(btn, r, bestKey) {
    var shareUrl = location.origin + location.pathname + (bestKey ? ("?r=" + encodeURIComponent(bestKey)) : "");
    var shareText = "[" + test.title + "] 나의 유형은 " + r.emoji + " " + r.name + "! 너는 어떤 유형일까? 케미 비교해 봐";
    var copyFull = shareText + "\n" + shareUrl;
    var payload = {
      title: "이이심테 — " + test.title,
      text: shareText,
      url: shareUrl
    };
    function showCopied() {
      var orig = btn.textContent;
      btn.textContent = "링크와 결과를 복사했어요";
      setTimeout(function () { btn.textContent = orig; }, 2200);
    }
    if (navigator.share) {
      navigator.share(payload).catch(function () {});
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(copyFull).then(showCopied, function () {
        if (fallbackCopy(copyFull)) showCopied();
      });
    } else if (fallbackCopy(copyFull)) {
      showCopied();
    }
  }

  function boot() {
    try {
      var params = new URLSearchParams(location.search);
      if (params.get("mine") === "1") {
        var prev = getSavedResult();
        if (prev) {
          renderResult(prev.key, prev.pct || null);
          return;
        }
      }
    } catch (e) {}
    renderIntro();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  // 데스크톱 빠른 진행: 숫자키 1~4로 선택, Backspace로 이전 질문
  document.addEventListener("keydown", function (e) {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    var opts = root.querySelectorAll(".options .opt");
    if (!opts.length) return;
    if (e.key >= "1" && e.key <= "4") {
      var idx = parseInt(e.key, 10) - 1;
      if (opts[idx]) opts[idx].click();
    } else if (e.key === "Backspace") {
      var back = root.querySelector(".btn-back");
      if (back) {
        e.preventDefault();
        back.click();
      }
    }
  });
})();
