// =====================================================================
// renewal.js — 리뉴얼 층: 메뉴 5개 · 홈 · 30초 요약 상세 · 관리 콘솔 · 보기 설정 · 둘러보기
// (기존 app.js / views.js 등 기능은 그대로 두고, 위에 덧씌웁니다)
// =====================================================================
"use strict";
(function () {
  const $$ = (id) => document.getElementById(id);
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 저장 불가 환경 */ } };
  const canEd = () => !!(window.AUTH && AUTH.canEdit && AUTH.canEdit());
  const isAd = () => !!(window.AUTH && AUTH.isAdmin && AUTH.isAdmin());
  const E = (s) => esc(s == null ? "" : String(s));
  const clip = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

  // ---------------------------------------------------------------- 메뉴 그룹
  const GROUPS = {
    home: [["#/", "사고 검색"], ["#/dashboard", "대시보드"]],
    safe: [["#/risk", "작업 전 위험 확인"], ["#/field", "현장 이력(아차·허가)"]],
    lib: [["#/docs", "문서 DB · 연관 지도"]],
    news: [["#/board", "SHE 소식 · 사고뉴스 후보"]],
    manage: []
  };
  function groupOf(h) {
    if (h.startsWith("#/risk") || h.startsWith("#/field")) return "safe";
    if (h.startsWith("#/docs")) return "lib";
    if (h.startsWith("#/board")) return "news";
    if (h.startsWith("#/console") || h.startsWith("#/upgrade") || h.startsWith("#/admin")) return "manage";
    return "home";
  }
  VIEWS.push("console");

  // 게시판·문서 시드는 해당 화면을 열어야 적재되므로, 콘솔·홈에서 쓰기 전에 먼저 적재(멱등)
  function ensureSeeds() { try { seedMerge("posts", SEED_POSTS); seedMerge("intake", SEED_INTAKE); } catch (e) { /* board.js 미로드 */ } }
  const docList = () => (typeof DOCS_API !== "undefined" ? DOCS_API.list() : DBX.list("docs"));

  // ---------------------------------------------------------------- 콘솔 사이드바
  function consoleCounts() {
    ensureSeeds();
    const up = DBX.list("upgrades").filter((u) => u.status === "대기").length;
    let cand = 0; DBX.list("intake").forEach((r) => (r.items || []).forEach((x) => { if (!x.status || x.status === "신규") cand++; }));
    const mem = window.AUTH && AUTH.pendingCount ? AUTH.pendingCount() : 0;
    const docs = docList().filter((d) => d.needTag || !(d.tags || []).length).length;
    const today = new Date(), p = (n) => String(n).padStart(2, "0");
    const ymd = `${today.getFullYear()}-${p(today.getMonth() + 1)}-${p(today.getDate())}`;
    const hasToday = DBX.list("posts").some((x) => x.date === ymd);
    return { up, cand, mem, docs, hasToday, ymd };
  }
  const SIDE = [
    ["#/console", "개요 · 처리할 일", null],
    ["#/upgrade", "승인함 (신뢰도 상향)", "up"],
    ["#/admin?t=members", "회원·권한", "mem"],
    ["#/admin?t=grades", "사고사례 신뢰도", null],
    ["#/admin?t=add", "사례 등록", null],
    ["#/admin?t=intake", "사고뉴스 후보 검토", "cand"],
    ["#/admin?t=news", "소식 작성·발행", null],
    ["#/docs", "문서·연결", "docs"],
    ["#/admin?t=export", "로그·내보내기", null]
  ];
  function renderSide(h) {
    const side = $$("console-side"), c = consoleCounts();
    side.innerHTML = `<h2>관리 콘솔</h2>` + SIDE.map(([href, label, k]) => {
      const base = href.split("?")[0];
      const on = href === "#/console" ? h.startsWith("#/console") : (href.includes("?t=") ? (h.startsWith("#/admin") && (curAdminTab() === href.split("t=")[1])) : h.startsWith(base) && !h.startsWith("#/admin"));
      const n = k ? c[k] : 0;
      return `<a href="${href}" class="${on ? "on" : ""}">${E(label)}${n ? `<span class="cnt" aria-label="${n}건 대기">${n}</span>` : ""}</a>`;
    }).join("");
  }
  let ADMTAB = "members";
  const curAdminTab = () => ADMTAB;

  // ---------------------------------------------------------------- 관리 콘솔 개요
  function pct(a, b) { return b ? (100 * a / b).toFixed(1) + "%" : "-"; }
  function renderConsole() {
    const root = $$("console-root");
    if (!canEd()) {
      root.innerHTML = `<div class="card"><h2>관리 콘솔은 편집자·관리자 전용입니다</h2><p>관리자 또는 편집자 계정으로 로그인하면 승인함·후보 검토·회원 관리를 한 화면에서 처리할 수 있습니다.</p></div>`;
      return;
    }
    const c = consoleCounts();
    const gc = gradeCounts(ALL), tot = ALL.length;
    const ups = DBX.list("upgrades"), done = ups.filter((u) => u.status === "승인" && u.decidedAt && u.at);
    const dday = (a, b) => (new Date(b.replace(" ", "T")) - new Date(a.replace(" ", "T"))) / 86400000;
    const avg = done.length ? (done.reduce((s, u) => s + Math.max(0, dday(u.at, u.decidedAt)), 0) / done.length) : null;
    const added = (OVR.added || []).length;
    const audit = DBX.list("audit").sort((a, b) => (b.t || "").localeCompare(a.t || "")).slice(0, 8);

    // 데이터 품질: 신뢰도별 충실도 = (원인·시정조치 항목이 채워진 건수) / (신뢰도 건수)
    const q = ["A", "B", "C"].map((g) => {
      const arr = ALL.filter((x) => x.grade === g);
      const cause = arr.filter((x) => x.IMMEDIATE_CAUSE).length, act = arr.filter((x) => x.CORRECTIVE_ACTION).length, tg = arr.filter((x) => x.tags && x.tags.length).length;
      return [g, arr.length, cause, act, tg];
    });
    // 수집 누락 감지: 최근 14일 중 회차가 하나도 없는 날
    const runs = DBX.list("intake").map((r) => String(r.run || r.id || "").slice(0, 10)).filter((x) => /^\d{4}-\d\d-\d\d$/.test(x));
    const last = runs.sort().slice(-1)[0];
    const miss = [];
    if (last) { for (let i = 0; i < 14; i++) { const d = new Date(last + "T00:00:00"); d.setDate(d.getDate() - i); const p = (n) => String(n).padStart(2, "0"); const k = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; if (!runs.includes(k)) miss.push(k); } }

    const ib = (href, n, label, note) => `<a class="ib ${n ? "hot" : "done"}" href="${href}"><b>${n}</b><span>${label}</span><em>${n ? note : "처리할 건이 없습니다"}</em></a>`;
    root.innerHTML = `
      <div class="cs-head"><h1>관리 콘솔</h1><span class="hint-text">${E(AUTH.getUser() || "")} · ${isAd() ? "관리자" : "편집자"}</span><button type="button" class="btn dens-btn" id="dens">표 밀도: 편안</button></div>
      <h2 class="hint-text" style="margin:4px 0 0">오늘 처리할 일</h2>
      <div class="inbox">
        ${ib("#/upgrade", c.up, "신뢰도 상향 승인 대기", "승인함에서 처리")}
        ${ib("#/admin?t=intake", c.cand, "사고뉴스 후보 검토 대기", "후보를 검토·등록")}
        ${ib("#/admin?t=members", c.mem, "회원 가입 승인 대기", "회원·권한에서 처리")}
        ${ib("#/docs", c.docs, "태그 미지정 문서", "태그를 지정해야 연결됩니다")}
        <a class="ib ${c.hasToday ? "done" : "hot"}" href="#/admin?t=news"><b>${c.hasToday ? "발행" : "미작성"}</b><span>오늘(${c.ymd}) SHE 소식</span><em>${c.hasToday ? "오늘 게시물이 있습니다" : "소식 작성에서 발행"}</em></a>
      </div>
      <div class="kpis">
        <div class="kpi main"><b>${fmt(tot)}건</b><span>전체 사고사례</span><small>이번 세션 신규 등록 ${fmt(added)}건 (등록 누적 / 전체 = ${pct(added, tot)})</small></div>
        <div class="kpi"><b>${pct(gc.A, tot)}</b><span>신뢰도 A 비율</span><small>A ${fmt(gc.A)} ÷ 전체 ${fmt(tot)}</small></div>
        <div class="kpi"><b>${ups.filter((u) => u.status === "승인").length}건</b><span>신뢰도 상향 승인 누적</span><small>반려 ${ups.filter((u) => u.status === "반려").length}건</small></div>
        <div class="kpi"><b>${avg == null ? "-" : avg.toFixed(1) + "일"}</b><span>승인 평균 처리기간</span><small>Σ(처리일−신청일) ÷ 승인 건수</small></div>
        <div class="kpi"><b>${fmt(docList().length)}건</b><span>문서 DB</span><small>직접·간접 연결 대상</small></div>
      </div>
      <div class="cs-grid">
        <div class="cs-card"><h2>데이터 품질 · 신뢰도별 충실도</h2>
          <table class="cs-tbl"><thead><tr><th>신뢰도</th><th class="n">건수</th><th>원인 기재율</th><th>시정조치 기재율</th></tr></thead><tbody>${q.map(([g, n, ca, ac]) => `<tr><td>${gradeBadge(g)}</td><td class="n">${fmt(n)}</td><td><div class="bar" title="${pct(ca, n)}"><i style="width:${n ? (100 * ca / n) : 0}%"></i></div><small>${pct(ca, n)}</small></td><td><div class="bar" title="${pct(ac, n)}"><i style="width:${n ? (100 * ac / n) : 0}%"></i></div><small>${pct(ac, n)}</small></td></tr>`).join("")}</tbody></table>
          <p class="hint-text">기재율 = 해당 항목이 비어 있지 않은 건수 ÷ 신뢰도 건수. 신뢰도 C은 요약형이라 낮은 것이 정상이며, B→A 상향 후보를 찾는 근거로 씁니다.</p></div>
        <div class="cs-card"><h2>수집 회차 공백 감지 <small class="hint-text">(최근 14일, 기준 ${E(last || "-")})</small></h2>
          ${miss.length ? `<p>이 DB에 회차가 한 번도 없는 날: ${miss.map((d) => `<span class="chip-miss">${d}</span>`).join("")}</p><p class="hint-text">해당 일자 로그(.md)가 있으면 사고뉴스 후보 검토에서 가져오기로 보충하세요. 로그 파일 자체가 없었다면 그날 수집이 실패한 것이므로 점검이 필요합니다.</p>` : `<p><span class="chip-ok">누락 없음</span></p>`}
        </div>
      </div>
      <div class="cs-card"><h2>최근 활동 <small class="hint-text">(감사 로그 최근 8건)</small></h2>
        <table class="cs-tbl"><thead><tr><th>시각</th><th>작업</th><th>대상</th><th>내용</th><th>담당</th></tr></thead><tbody>${audit.map((a) => `<tr><td>${E(a.t)}</td><td>${E(a.act)}</td><td>${E(a.col)}</td><td>${E(a.note)}</td><td>${E(a.by)}</td></tr>`).join("") || `<tr><td colspan="5" class="hint-text">아직 기록이 없습니다.</td></tr>`}</tbody></table>
        <p style="margin:8px 0 0"><a href="#/admin?t=export" class="btn btn-sm">전체 로그 보기</a></p></div>`;
    const d = $$("dens"); if (d) d.addEventListener("click", () => { const on = document.body.classList.toggle("dense"); lsSet("rn_dense", on ? "1" : "0"); d.textContent = "표 밀도: " + (on ? "컴팩트" : "편안"); });
    if (document.body.classList.contains("dense") && d) d.textContent = "표 밀도: 컴팩트";
  }

  // ---------------------------------------------------------------- 라우팅 후처리
  function afterRoute() {
    const h = location.hash || "#/";
    const grp = groupOf(h);
    const edit = canEd();
    $$("nav-manage").style.display = edit ? "" : "none";
    document.querySelectorAll(".main-nav a").forEach((a) => a.classList.toggle("active", a.dataset.group === grp));
    // 서브 메뉴
    const sn = $$("subnav"), items = GROUPS[grp] || [];
    if (items.length > 1 && grp !== "manage") {
      sn.style.display = "";
      sn.innerHTML = `<div class="subnav-in">${items.map(([href, label]) => `<a href="${href}" class="${(href === "#/" ? (h === "#/" || h === "" || h.startsWith("#/case") || h.startsWith("#/print")) : h.startsWith(href)) ? "on" : ""}">${E(label)}</a>`).join("")}</div>`;
    } else sn.style.display = "none";
    // 콘솔
    const main = document.querySelector(".site-main"), side = $$("console-side");
    const consoleMode = grp === "manage" && edit;
    main.classList.toggle("console-mode", consoleMode);
    side.style.display = consoleMode ? "" : "none";
    if (h.startsWith("#/admin")) { const m = /[?&]t=(\w+)/.exec(h); ADMTAB = m ? m[1] : (ADMTAB || "members"); }
    if (h.startsWith("#/console")) { show("console"); renderConsole(); }
    if (consoleMode) renderSide(h);
    if (h.startsWith("#/admin")) { const t = document.querySelector(`#admin-tabs [data-t="${ADMTAB}"]`); if (t && !t.classList.contains("on")) t.click(); const tabs = $$("admin-tabs"); if (tabs && consoleMode) tabs.style.display = "none"; else if (tabs) tabs.style.display = ""; }
    if (h.startsWith("#/upgrade") || h.startsWith("#/admin")) { const ttl = document.querySelector("#view-" + (h.startsWith("#/upgrade") ? "upgrade" : "admin") + " .page-title"); if (ttl && consoleMode && h.startsWith("#/upgrade")) ttl.textContent = "승인함 · 신뢰도 상향"; }
    if (h.startsWith("#/board") || h.startsWith("#/docs")) { const s = document.querySelector(".page-desc"); void s; }
    if (grp === "home" && (h === "#/" || h === "")) renderHomeStrip();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", afterRoute);
  document.addEventListener("auth:changed", () => setTimeout(afterRoute, 0));

  // ---------------------------------------------------------------- 홈 스트립
  function recentIds() { try { return JSON.parse(lsGet("rn_recent") || "[]"); } catch (e) { return []; } }
  function pushRecent(id) { const a = recentIds().filter((x) => x !== id); a.unshift(id); lsSet("rn_recent", JSON.stringify(a.slice(0, 6))); }
  const row = (c) => `<a class="row" href="#/case/${encodeURIComponent(c.id)}">${gradeBadge(c.grade)}<span>${E(clip(c.ACCIDENT_SUMMARY, 60))}</span></a>`;
  function renderHomeStrip() {
    const el = $$("home-strip"); if (!el || typeof BYID === "undefined" || !BYID) return;
    ensureSeeds();
    const rec = recentIds().map((id) => BYID.get(id)).filter(Boolean).slice(0, 3);
    let mine = rec;
    let mineTitle = "최근 본 사례";
    if (!rec.length) { mineTitle = "주목 사례 (최근 신뢰도 A 사망사고)"; mine = ALL.filter((c) => c.grade === "A" && c.fatal).sort((a, b) => String(b.ACCIDENT_DATE || "").localeCompare(String(a.ACCIDENT_DATE || ""))).slice(0, 3); }
    const added = (OVR.added || []).map((x) => BYID.get(x.ACCIDENT_ID)).filter(Boolean).slice(-3).reverse();
    const post = DBX.list("posts").sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
    el.innerHTML = `
      <div class="hs-card"><h2>${E(mineTitle)}</h2>${mine.map(row).join("") || `<p class="none">표시할 사례가 없습니다.</p>`}</div>
      <div class="hs-card"><h2>새로 등록된 사례</h2>${added.map(row).join("") || `<p class="none">이번 기간 새로 등록된 사례가 없습니다. 후보는 소식 → 사고뉴스 후보에서 등록합니다.</p>`}</div>
      <div class="hs-card"><h2>오늘의 SHE 소식${post ? ` <small class="hint-text">${E(post.date)}</small>` : ""}</h2>${post ? ((post.news || []).slice(0, 3).map((n) => `<a class="row" href="#/board"><span>${E(clip(n.title, 56))}</span></a>`).join("") || `<p class="none">헤드라인이 없습니다.</p>`) : `<p class="none">등록된 게시물이 없습니다.</p>`}</div>`;
  }

  // ---------------------------------------------------------------- 목록: 빈 상태 · 태그 3개 · 선택 바
  const _renderList = window.renderList;
  window.renderList = function () {
    _renderList.apply(this, arguments);
    const res = $$("ar-results");
    document.querySelectorAll("#ar-list .case-tags").forEach((box) => {
      const tg = box.querySelectorAll(".tg");
      if (tg.length > 3) { for (let i = 3; i < tg.length; i++) tg[i].style.display = "none"; const s = document.createElement("span"); s.className = "tg-more"; s.textContent = "+" + (tg.length - 3); box.appendChild(s); }
    });
    const empty = document.querySelector("#ar-list > .empty");
    if (empty) {
      empty.outerHTML = `<div class="empty2"><img src="assets/img/illust_pipeline.svg" alt=""><h3>조건에 맞는 사례가 없습니다</h3><p>조건이 너무 많을 수 있습니다. 한 단계 되돌리거나 처음부터 다시 말씀해 보세요.</p><div class="btn-row" style="justify-content:center"><button type="button" class="btn btn-primary" id="empty-undo">이전 단계로</button><button type="button" class="btn" id="empty-reset">대화 초기화</button></div></div>`;
      $$("empty-undo").addEventListener("click", () => $$("btn-undo").click());
      $$("empty-reset").addEventListener("click", () => $$("btn-reset").click());
    }
    if (res) res.classList.toggle("has-sel", LIST.selected.size > 0);
  };
  document.addEventListener("change", (e) => { if (e.target.classList && e.target.classList.contains("row-check")) { const r = $$("ar-results"); if (r) r.classList.toggle("has-sel", LIST.selected.size > 0); } });
  ["sel-none", "sel-page", "sel-all"].forEach((id) => { const b = $$(id); if (b) b.addEventListener("click", () => setTimeout(() => { const r = $$("ar-results"); if (r) r.classList.toggle("has-sel", LIST.selected.size > 0); }, 0)); });

  // ---------------------------------------------------------------- 상세: 30초 요약 + 접기
  const _renderDetail = window.renderDetail;
  window.renderDetail = function (id) {
    _renderDetail.apply(this, arguments);
    const c = BYID.get(id), root = $$("detail-root"); if (!c || !root) return;
    pushRecent(id);
    const g = c.grade, note = root.querySelector(".grade-note");
    const sent = String(c.ACCIDENT_SUMMARY || c.WHAT || "");
    const why = [c.IMMEDIATE_CAUSE, c.ROOT_CAUSE].filter(Boolean).map((x) => clip(x, 130)).join(" / ");
    const fix = clip(c.CORRECTIVE_ACTION || c.PREVENTIVE_ACTION || c.ADMINISTRATIVE_CONTROL || c.ENGINEERING_CONTROL || "", 170);
    const rel = c.tags.filter((t) => /^(WK|PTW|EQ)_/.test(t)).slice(0, 5).map(tagLabel);
    let sim = null; try { sim = similarAB(c, 1)[0]; } catch (e) { /* 유사 사례 없음 */ }
    const lim = `<span class="lim">정보 제한(요약형)</span>`;
    const html = `<section class="sum30 g-${g}" aria-label="사고 요약"><h2>사고 요약 <small>${E(GRADE[g].name)}</small></h2><dl>
      <dt>사고 개요</dt><dd>${E(clip(sent, 210)) || "-"}</dd>
      <dt>사고 원인</dt><dd>${why ? E(why) : lim + (sim ? ` · 원인 기재 유사사례: <a href="#/case/${encodeURIComponent(sim.id)}">${E(clip(sim.ACCIDENT_SUMMARY, 40))}</a>` : "")}</dd>
      <dt>재발방지대책</dt><dd>${fix ? E(fix) : lim}</dd>
      <dt>적용 시사점</dt><dd>${rel.length ? `관련 설비·작업 — <b>${rel.map(E).join(" · ")}</b> 작업 시 작업허가 및 점검 항목 이행 여부를 확인할 것. <a href="#/risk">작업 전 위험 확인</a>` : "연계된 설비·작업 분류가 없음."}</dd></dl></section>
      <div class="fold-bar no-print"><button type="button" class="btn btn-sm" id="fold-open">모두 펼치기</button><button type="button" class="btn btn-sm" id="fold-close">모두 접기</button></div>`;
    if (note) note.insertAdjacentHTML("afterend", html);
    const col = root.querySelector(".detail-grid > div:first-child");
    if (col) {
      col.querySelectorAll(":scope > .dsec").forEach((sec, i) => {
        const h3 = sec.querySelector("h3"); if (!h3) return;
        const d = document.createElement("details"); d.className = "dsec-fold"; d.open = i < 2;
        const sm = document.createElement("summary"); sm.textContent = h3.textContent; h3.remove(); d.appendChild(sm);
        while (sec.firstChild) d.appendChild(sec.firstChild); sec.replaceWith(d);
      });
    }
    const setAll = (v) => root.querySelectorAll("details.dsec-fold").forEach((d) => { d.open = v; });
    const fo = $$("fold-open"), fc = $$("fold-close"); if (fo) fo.addEventListener("click", () => setAll(true)); if (fc) fc.addEventListener("click", () => setAll(false));
  };

  // ---------------------------------------------------------------- 보기 설정
  function applyView() {
    const fs = +(lsGet("rn_fs") || 0), hc = lsGet("rn_hc") === "1";
    document.body.classList.remove("fs-1", "fs-2"); if (fs) document.body.classList.add("fs-" + fs);
    document.body.classList.toggle("hc", hc); $$("hc-toggle").setAttribute("aria-pressed", hc ? "true" : "false");
    document.body.classList.toggle("dense", lsGet("rn_dense") === "1");
  }
  $$("fs-minus").addEventListener("click", () => { lsSet("rn_fs", String(Math.max(0, +(lsGet("rn_fs") || 0) - 1))); applyView(); });
  $$("fs-plus").addEventListener("click", () => { lsSet("rn_fs", String(Math.min(2, +(lsGet("rn_fs") || 0) + 1))); applyView(); });
  $$("hc-toggle").addEventListener("click", () => { lsSet("rn_hc", lsGet("rn_hc") === "1" ? "0" : "1"); applyView(); });

  // ---------------------------------------------------------------- 둘러보기 3단계
  const STEPS = [
    ["대화로 찾기", "찾고 싶은 사고를 문장으로 말씀해 보세요. 예) “탱크 내부 용접 중 질식한 해외 사망사고”. 조건으로 풀어서 보여 드리고, 잘못 풀린 조건은 칩에서 바로 뺄 수 있습니다."],
    ["신뢰도(A·B·C) 이해하기", "A는 원인·대책까지 상세 조사된 사례, B는 중간, C는 요약형입니다. C 사례는 원인·대책이 제한되므로 상세 화면에서 유사한 A/B 사례를 함께 안내합니다."],
    ["연관 문서 지도", "사례 상세 아래쪽의 지도에서 관련 법령·코샤가이드·작업표준을 볼 수 있습니다. 실선은 직접 연관, 점선은 간접 연관입니다."]
  ];
  function tour(i) {
    let back = $$("tour-back"); if (back) back.remove();
    if (i >= STEPS.length) { lsSet("rn_tour", "1"); return; }
    back = document.createElement("div"); back.id = "tour-back"; back.className = "tour-back"; back.setAttribute("role", "dialog"); back.setAttribute("aria-modal", "true");
    const s = STEPS[i];
    back.innerHTML = `<div class="tour"><div class="st">사용법 ${i + 1} / ${STEPS.length}</div><h2>${E(s[0])}</h2><p>${E(s[1])}</p><div class="row"><button type="button" class="btn" id="tour-skip">닫기</button><button type="button" class="btn btn-primary" id="tour-next">${i === STEPS.length - 1 ? "시작하기" : "다음"}</button></div></div>`;
    document.body.appendChild(back);
    $$("tour-next").focus();
    $$("tour-skip").addEventListener("click", () => { lsSet("rn_tour", "1"); back.remove(); });
    $$("tour-next").addEventListener("click", () => tour(i + 1));
  }
  $$("tour-open").addEventListener("click", () => tour(0));
  document.addEventListener("auth:changed", () => { if (window.AUTH && AUTH.isLoggedIn() && lsGet("rn_tour") !== "1") setTimeout(() => { if (!$$("tour-back")) tour(0); }, 400); });


  // ================================================================ v2 동작(마우스 반응)
  const ICONS = {
    home: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>',
    safe: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    lib: '<svg viewBox="0 0 24 24"><path d="M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h10"/></svg>',
    news: '<svg viewBox="0 0 24 24"><path d="M4 5h13v14H6a2 2 0 01-2-2z"/><path d="M17 9h3v8a2 2 0 01-2 2"/><path d="M8 9h6M8 13h6"/></svg>',
    manage: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><path d="M13 16.5h7M16.5 13v7"/></svg>'
  };
  document.querySelectorAll(".main-nav a").forEach((a) => { const k = a.dataset.group; if (ICONS[k] && !a.querySelector("svg")) a.insertAdjacentHTML("afterbegin", ICONS[k]); });
  function placeMark() {
    const m = $$("nav-mark"), a = document.querySelector(".main-nav a.active");
    if (!m) return; if (!a || a.offsetParent === null) { m.style.opacity = 0; return; }
    m.style.opacity = 1; m.style.setProperty("--y", a.offsetTop + "px"); m.style.height = a.offsetHeight + "px";
  }
  window.addEventListener("resize", placeMark);
  const _after = afterRoute;
  window.addEventListener("hashchange", () => setTimeout(placeMark, 0));
  document.addEventListener("auth:changed", () => setTimeout(placeMark, 60));
  setTimeout(placeMark, 50); setTimeout(placeMark, 400);

  // 목록 행: 커서를 따라가는 빛
  document.addEventListener("pointermove", (e) => {
    const c = e.target.closest && e.target.closest(".case");
    if (c) { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px"); }
    const h = e.target.closest && e.target.closest(".hero2");
    if (h) { const r = h.getBoundingClientRect(); h.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3)); h.style.setProperty("--py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3)); }
  }, { passive: true });
  document.addEventListener("pointerleave", () => {}, { passive: true });

  // 히어로 숫자: 처음 한 번 0에서 올라감
  let counted = false;
  function countUp() {
    if (counted || matchMedia("(prefers-reduced-motion: reduce)").matches) { counted = true; return; }
    const ids = ["hero-n", "hero-a", "hero-b", "hero-c"], els = ids.map($$);
    const to = els.map((e) => +(e && e.textContent.replace(/,/g, "")) || 0);
    if (!to[0]) return; counted = true;
    const t0 = performance.now(), D = 900;
    (function step(t) {
      const k = Math.min(1, (t - t0) / D), ease = 1 - Math.pow(1 - k, 3);
      els.forEach((e, i) => { e.textContent = Math.round(to[i] * ease).toLocaleString("en-US"); });
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  window.addEventListener("hashchange", () => { if (!counted) setTimeout(countUp, 80); });
  setTimeout(countUp, 120);

  // ---------------------------------------------------------------- 시작
  applyView();
  const start = () => afterRoute();
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", () => setTimeout(start, 0)); else setTimeout(start, 0);
})();
