// =====================================================================
// dash.js — 통계 시각화 (홈 검색결과 요약 그래프 + 경영·통계 대시보드)
//   · 외부 라이브러리 없이 HTML/CSS만 사용 (file:// 에서도 동작)
//   · 모든 막대·셀을 누르면 해당 조건으로 검색 화면에 이동
// =====================================================================
(function () {
  "use strict";
  const G = (id) => document.getElementById(id);
  const tl = (c) => (typeof tagLabel === "function" ? tagLabel(c) : c);
  const top = (arr, prefix, n) => tagCounts(arr, prefix).slice(0, n).map(([c, v]) => [tl(c), v, c]);
  const yearNow = new Date().getFullYear();

  // 막대 한 줄: 라벨 · 막대 · 건수(비율) — 누르면 data-tag 조건 추가
  function bars(rows, total, o) {
    o = o || {};
    if (!rows.length) return `<p class="none">해당 자료가 없습니다.</p>`;
    const mx = Math.max(1, rows[0][1]);
    return rows.map(([l, v, key]) => `<button type="button" class="bar-row bar-btn" ${key ? `data-tag="${esc(key)}"` : ""} title="${esc(l)} ${fmt(v)}건 — 누르면 이 조건으로 검색">
      <div class="bar-l">${esc(l)}</div><div class="bar-t"><div class="bar-f${o.accent ? " acc" : ""}" style="width:${(v / mx) * 100}%"></div></div>
      <div class="bar-n">${fmt(v)} <small>${pct(v, total)}%</small></div></button>`).join("");
  }
  // 연도별 세로 막대(신뢰도 누적)
  function yearCols(arr, y0, y1, o) {
    o = o || {};
    const ym = {};
    for (let y = y0; y <= y1; y++) ym[y] = { A: 0, B: 0, C: 0, f: 0 };
    arr.forEach((c) => { if (c.year && ym[c.year]) { ym[c.year][c.grade]++; if (c.fatal) ym[c.year].f++; } });
    const ys = Object.keys(ym).map(Number);
    const mx = Math.max(1, ...ys.map((y) => ym[y].A + ym[y].B + ym[y].C));
    return `<div class="ybars ${o.small ? "ybars-s" : ""}">${ys.map((y) => { const v = ym[y], t = v.A + v.B + v.C; return `<button type="button" class="ybar" data-y="${y}" title="${y}년 ${fmt(t)}건 (사망 ${fmt(v.f)}건)"><div class="ycol" style="height:${(t / mx) * 100}%"><i class="yc-A" style="flex:${v.A}"></i><i class="yc-B" style="flex:${v.B}"></i><i class="yc-C" style="flex:${v.C}"></i></div><span>${o.small ? String(y).slice(2) : y}</span></button>`; }).join("")}</div>`;
  }
  function donut(parts, centre) {
    const tot = parts.reduce((s, p) => s + p[1], 0) || 1; let acc = 0;
    const seg = parts.map(([, v, col]) => { const a = acc; acc += (v / tot) * 100; return `${col} ${a}% ${acc}%`; }).join(",");
    return `<div class="donut-wrap"><div class="donut" style="background:conic-gradient(${seg})"><div class="donut-in">${centre}</div></div><div class="legend">${parts.map(([l, v, col]) => `<div><i class="lg-dot" style="background:${col}"></i>${esc(l)} <b>${fmt(v)}</b> <small>${pct(v, tot)}%</small></div>`).join("")}</div></div>`;
  }
  const GCOL = { A: "var(--gA)", B: "var(--gB)", C: "var(--gC)" };
  const gradeParts = (arr) => { const gc = gradeCounts(arr); return GRADES.map((g) => ["신뢰도 " + g + " · " + GRADE[g].short, gc[g], GCOL[g]]); };

  function wireTags(root, say) {
    root.querySelectorAll("[data-tag]").forEach((b) => b.addEventListener("click", () => addTag(b.dataset.tag, say)));
    root.querySelectorAll("[data-y]").forEach((b) => b.addEventListener("click", () => goSearch({ yearFrom: +b.dataset.y, yearTo: +b.dataset.y }, `${b.dataset.y}년 발생 사례`)));
  }
  // 홈 검색 화면: 지금 조건에 태그를 더해 좁힘 / 그 외 화면: 새 검색
  function addTag(tag, say) {
    if (location.hash === "#/" || location.hash === "") {
      if (!COND.tags.includes(tag)) COND.tags.push(tag);
      CHAT.log.push({ who: "me", html: esc(`그래프에서 선택: ${tl(tag)}`) });
      afterChange();
      const r = G("ar-results"); if (r) r.scrollIntoView({ behavior: "smooth", block: "start" });
    } else goSearch({ tags: [tag] }, `${say || "그래프에서 선택"}: ${tl(tag)}`);
  }

  // ===================================================================
  // 1) 홈 — 검색 결과 요약 그래프 (결과가 바뀔 때마다 다시 그림)
  // ===================================================================
  window.renderResultDash = function (R) {
    const host = G("ar-results"); if (!host) return;
    let box = G("ar-dash");
    if (!box) {
      box = document.createElement("details"); box.id = "ar-dash"; box.className = "res-dash"; box.open = true;
      const tb = host.querySelector(".toolbar"); host.insertBefore(box, tb);
    }
    const arr = R.map((x) => x.c), n = arr.length;
    if (!n) { box.style.display = "none"; return; }
    box.style.display = "";
    const fatal = arr.filter((c) => c.fatal).length, dom = arr.filter((c) => c.region === "국내").length;
    const yrs = arr.map((c) => c.year).filter(Boolean), y0 = yrs.length ? Math.max(Math.min(...yrs), yearNow - 24) : yearNow - 24;
    const wasOpen = box.open;
    box.innerHTML = `<summary><b>검색 결과 통계</b> <span class="hint-text">이 조건에 해당하는 ${fmt(n)}건의 구성 · 그래프를 누르면 해당 항목으로 더 좁혀집니다</span></summary>
      <div class="rd-kpis"><div><b>${fmt(n)}</b><span>검색 건수</span></div><div><b>${fmt(fatal)}</b><span>사망 사고 (${pct(fatal, n)}%)</span></div><div><b>${fmt(dom)}</b><span>국내 (${pct(dom, n)}%)</span></div><div><b>${fmt(n - dom)}</b><span>해외 (${pct(n - dom, n)}%)</span></div></div>
      <div class="rd-grid">
        <section><h4>사고 유형</h4>${bars(top(arr, "AT", 6), n)}</section>
        <section><h4>사고 원인 · 고장 메커니즘</h4>${bars(top(arr, "FM", 6), n)}</section>
        <section><h4>인적·조직 요인</h4>${bars(top(arr, "HF", 6), n)}</section>
        <section><h4>관련 설비</h4>${bars(top(arr, "EQ", 6), n)}</section>
        <section><h4>작업 유형</h4>${bars(top(arr, "WK", 6), n)}</section>
        <section><h4>신뢰도 구성</h4>${donut(gradeParts(arr), fmt(n))}</section>
        <section class="wide"><h4>연도별 발생 추이 <small>(최근 25년 범위, 신뢰도별 누적)</small></h4>${yearCols(arr, Math.min(y0, yearNow - 24), yearNow, { small: true })}</section>
      </div>`;
    box.open = wasOpen;
    wireTags(box);
  };

  // ===================================================================
  // 2) 경영·통계 대시보드
  // ===================================================================
  const DS = { grade: "", region: "", from: 0 };
  const scoped = () => ALL.filter((c) => (!DS.grade || c.grade === DS.grade) && (!DS.region || c.region === DS.region) && (!DS.from || (c.year && c.year >= DS.from)));

  // 태그 그룹별 통계표: 건수 · 사망 · 사망률 · 국내 · 위험지수(= 건수 × (1 + 사망률))
  function riskTable(arr, prefix, n) {
    const m = {};
    arr.forEach((c) => c.tags.forEach((t) => { if (t.startsWith(prefix + "_")) { const o = m[t] || (m[t] = { n: 0, f: 0, d: 0 }); o.n++; if (c.fatal) o.f++; if (c.region === "국내") o.d++; } }));
    const rows = Object.entries(m).map(([t, o]) => ({ t, ...o, rate: o.n ? o.f / o.n : 0, idx: o.n * (1 + (o.n ? o.f / o.n : 0)) })).sort((a, b) => b.idx - a.idx).slice(0, n);
    return rows;
  }
  function riskHtml(rows, total) {
    if (!rows.length) return `<p class="none">해당 자료가 없습니다.</p>`;
    return `<div class="tbl-wrap"><table class="pp-tbl dash-tbl"><thead><tr><th>항목</th><th class="n">건수</th><th class="n">점유율</th><th class="n">사망</th><th class="n">사망률</th><th class="n">국내</th><th class="n">위험지수</th></tr></thead><tbody>${rows.map((r) => `<tr class="row-click" data-tag="${esc(r.t)}"><td>${esc(tl(r.t))}</td><td class="n">${fmt(r.n)}</td><td class="n">${pct(r.n, total)}%</td><td class="n">${fmt(r.f)}</td><td class="n">${pct(r.f, r.n)}%</td><td class="n">${fmt(r.d)}</td><td class="n"><b>${r.idx.toFixed(1)}</b></td></tr>`).join("")}</tbody></table></div>`;
  }
  function heat(arr, rp, cp, nr, nc) {
    const R = tagCounts(arr, rp).slice(0, nr).map(([c]) => c), C = tagCounts(arr, cp).slice(0, nc).map(([c]) => c);
    const cell = {}; let mx = 1;
    arr.forEach((c) => { R.forEach((r) => { if (!c.tagSet.has(r)) return; C.forEach((k) => { if (c.tagSet.has(k)) { const key = r + "|" + k; cell[key] = (cell[key] || 0) + 1; if (cell[key] > mx) mx = cell[key]; } }); }); });
    return `<div class="tbl-wrap"><table class="pp-tbl heat"><thead><tr><th></th>${C.map((k) => `<th>${esc(tl(k))}</th>`).join("")}</tr></thead><tbody>${R.map((r) => `<tr><th>${esc(tl(r))}</th>${C.map((k) => { const v = cell[r + "|" + k] || 0; return `<td><button type="button" class="hcell" ${v ? `data-pair="${r}|${k}"` : "disabled"} style="--h:${(v / mx).toFixed(3)}">${v ? fmt(v) : ""}</button></td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  function insights(arr, n) {
    const out = [], y = yearNow;
    const inR = (a, b) => arr.filter((c) => c.year && c.year >= a && c.year <= b).length;
    const rec = inR(y - 4, y), prev = inR(y - 9, y - 5);
    if (prev) out.push(`최근 5년(${y - 4}~${y}) 등록 ${fmt(rec)}건은 직전 5년(${y - 9}~${y - 5}) ${fmt(prev)}건 대비 ${rec >= prev ? "+" : ""}${(((rec - prev) / prev) * 100).toFixed(1)}%입니다. (증감률 = (최근 − 직전) ÷ 직전). 등록·수집 범위에 따른 수치이므로 실제 발생 추세와는 다를 수 있습니다.`);
    const f = arr.filter((c) => c.fatal).length; out.push(`전체 사망 사고는 ${fmt(f)}건으로 ${pct(f, n)}%입니다. (사망률 = 사망 건수 ÷ 전체 건수)`);
    const rt = riskTable(arr, "AT", 3); if (rt.length) out.push(`위험지수 상위 사고유형은 ${rt.map((r) => tl(r.t)).join(" · ")}입니다. (위험지수 = 건수 × (1 + 사망률))`);
    const rw = riskTable(arr, "WK", 3); if (rw.length) out.push(`위험지수 상위 작업유형은 ${rw.map((r) => tl(r.t)).join(" · ")}입니다.`);
    const dom = arr.filter((c) => c.region === "국내").length; out.push(`국내 사례는 ${fmt(dom)}건(${pct(dom, n)}%), 해외 사례는 ${fmt(n - dom)}건입니다.`);
    return out;
  }

  window.renderDashboard = function () {
    const root = G("dash-root"); if (!root) return;
    const arr = scoped(), n = arr.length, gc = gradeCounts(arr);
    const fatal = arr.filter((c) => c.fatal).length, dom = arr.filter((c) => c.region === "국내").length;
    const yrs = arr.map((c) => c.year).filter(Boolean), minY = yrs.length ? Math.min(...yrs) : yearNow;
    const y0 = Math.max(minY, yearNow - 29);
    const cn = {}; arr.forEach((c) => (cn[c.COUNTRY] = (cn[c.COUNTRY] || 0) + 1));
    const cnRows = Object.entries(cn).sort((a, b) => b[1] - a[1]).slice(0, 10);
    // 10년 단위
    const dec = {}; arr.forEach((c) => { if (c.year) { const d = Math.floor(c.year / 10) * 10; (dec[d] = dec[d] || { n: 0, f: 0 }); dec[d].n++; if (c.fatal) dec[d].f++; } });
    const keyFields = [["IMMEDIATE_CAUSE", "직접원인"], ["ROOT_CAUSE", "근본원인"], ["CORRECTIVE_ACTION", "시정조치"], ["LESSON_LEARNED", "교훈"], ["SOURCE_URL", "출처 링크"]];
    const fill = (g, k) => { const cs = arr.filter((c) => c.grade === g); return pct(cs.filter((c) => c[k]).length, cs.length); };
    const sec = (title, body, cls, note) => `<section class="dsec ${cls || ""}"><h3>${title}</h3>${body}${note ? `<p class="hint-text">${note}</p>` : ""}</section>`;
    const grp = (title, prefix, k) => sec(title, bars(top(arr, prefix, k), n), "", "막대를 누르면 해당 항목의 사례 검색으로 이동합니다.");

    root.innerHTML = `
    <div class="dash-scope card"><b>분석 범위</b>
      <label>신뢰도 <select id="ds-g"><option value="">전체</option>${GRADES.map((g) => `<option value="${g}" ${DS.grade === g ? "selected" : ""}>신뢰도 ${g}</option>`).join("")}</select></label>
      <label>지역 <select id="ds-r"><option value="">전체</option><option ${DS.region === "국내" ? "selected" : ""}>국내</option><option ${DS.region === "해외" ? "selected" : ""}>해외</option></select></label>
      <label>발생연도 <select id="ds-y"><option value="0">전체</option>${[2020, 2015, 2010, 2000, 1990].map((y) => `<option value="${y}" ${DS.from === y ? "selected" : ""}>${y}년 이후</option>`).join("")}</select></label>
      <span class="hint-text">범위를 바꾸면 아래 모든 통계가 다시 계산됩니다.</span>
      <button type="button" class="btn btn-sm" id="ds-csv">통계표 CSV</button></div>
    <div class="dash-kpis">
      <div class="kpi"><b>${fmt(n)}</b><span>분석 대상 사례</span></div>
      ${GRADES.map((g) => `<button type="button" class="kpi kpi-${g}" data-p='${JSON.stringify({ grade: g })}'><b>${fmt(gc[g])}</b><span>신뢰도 ${g} · ${GRADE[g].short} (${pct(gc[g], n)}%)</span></button>`).join("")}
      <button type="button" class="kpi" data-p='${JSON.stringify({ region: "국내" })}'><b>${fmt(dom)}</b><span>국내 (${pct(dom, n)}%)</span></button>
      <div class="kpi"><b>${fmt(fatal)}</b><span>사망 사고 (${pct(fatal, n)}%)</span></div>
      <div class="kpi"><b>${fmt(arr.filter((c) => c.year && c.year >= yearNow - 4).length)}</b><span>최근 5년 등록</span></div></div>
    ${sec("경영 요약", `<ul class="insight">${insights(arr, n).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`, "wide")}
    <div class="dash-grid">
      ${sec("신뢰도 구성", donut(gradeParts(arr), fmt(n)))}
      ${sec("국내 · 해외 구성", donut([["국내", dom, "var(--ink)"], ["해외", n - dom, "var(--line-2, #bbb)"]], fmt(n)))}
      ${sec(`연도별 발생 건수 <small>(${y0}~${yearNow}, 신뢰도별 누적)</small>`, yearCols(arr, y0, yearNow), "wide", "막대를 누르면 해당 연도의 사례 검색으로 이동합니다.")}
      ${sec("10년 단위 추이", `<div class="tbl-wrap"><table class="pp-tbl dash-tbl"><thead><tr><th>연대</th><th class="n">건수</th><th class="n">사망</th><th class="n">사망률</th></tr></thead><tbody>${Object.keys(dec).sort((a, b) => b - a).slice(0, 8).map((d) => `<tr><td>${d}년대</td><td class="n">${fmt(dec[d].n)}</td><td class="n">${fmt(dec[d].f)}</td><td class="n">${pct(dec[d].f, dec[d].n)}%</td></tr>`).join("")}</tbody></table></div>`, "", "사망률 = 사망 건수 ÷ 건수")}
      ${sec("국가별 상위 10", bars(cnRows.map(([k, v]) => [countryName(k), v, ""]), n))}
      ${grp("사고 유형 상위 12", "AT", 12)}
      ${grp("관련 설비 상위 12", "EQ", 12)}
      ${grp("작업 유형 상위 12", "WK", 12)}
      ${grp("허가 유형", "PTW", 8)}
      ${grp("사고 원인 · 고장 메커니즘", "FM", 10)}
      ${grp("인적·조직 요인", "HF", 9)}
      ${grp("위험 요인", "HZ", 10)}
      ${grp("예방·완화 방호계층", "BR", 11)}
      ${grp("개선 대책 유형", "CT", 6)}
      ${grp("피해 유형", "CS", 7)}
      ${grp("시설 유형", "FAC", 10)}
      ${sec("우선 관리 항목 — 사고유형 위험지수", riskHtml(riskTable(arr, "AT", 10), n), "wide", "위험지수 = 건수 × (1 + 사망률). 행을 누르면 해당 사례 검색으로 이동합니다.")}
      ${sec("우선 관리 항목 — 설비 위험지수", riskHtml(riskTable(arr, "EQ", 10), n), "wide")}
      ${sec("우선 관리 항목 — 작업유형 위험지수", riskHtml(riskTable(arr, "WK", 10), n), "wide")}
      ${sec("설비 × 사고유형 교차표", heat(arr, "EQ", "AT", 8, 8), "wide", "칸의 숫자는 두 분류가 함께 붙은 사례 수이며, 진할수록 많습니다. 칸을 누르면 두 조건으로 검색합니다.")}
      ${sec("작업유형 × 사고유형 교차표", heat(arr, "WK", "AT", 8, 8), "wide")}
      신뢰도 ${sec("신뢰도별 정보 충실도 <small>(항목이 채워진 비율)</small>", `<div class="tbl-wrap"><table class="pp-tbl"><thead><tr><th>항목</th>${GRADES.map((g) => `<th>${g}</th>`).join("")}</tr></thead><tbody>${keyFields.map(([k, l]) => `<tr><th>${l}</th>${GRADES.map((g) => { const v = fill(g, k); return `<td><div class="fillbar"><i style="width:${v}%"></i></div> ${v}%</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`, "wide", "충실도 = 해당 항목이 비어 있지 않은 건수 ÷ 신뢰도 건수. 신뢰도 C은 요약형이라 낮은 것이 정상입니다.")}
    </div>`;
    root.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => goSearch(JSON.parse(b.dataset.p), "대시보드에서 선택")));
    root.querySelectorAll("[data-tag]").forEach((b) => b.addEventListener("click", () => goSearch(Object.assign({ tags: [b.dataset.tag] }, DS.grade ? { grade: DS.grade } : {}, DS.region ? { region: DS.region } : {}), "대시보드에서 선택: " + tl(b.dataset.tag))));
    root.querySelectorAll("[data-y]").forEach((b) => b.addEventListener("click", () => goSearch({ yearFrom: +b.dataset.y, yearTo: +b.dataset.y }, `${b.dataset.y}년 발생 사례`)));
    root.querySelectorAll("[data-pair]").forEach((b) => b.addEventListener("click", () => { const [r, k] = b.dataset.pair.split("|"); goSearch({ tags: [r, k] }, `대시보드 교차표: ${tl(r)} × ${tl(k)}`); }));
    const ch = (id, key, num) => G(id).addEventListener("change", (e) => { DS[key] = num ? +e.target.value : e.target.value; window.renderDashboard(); });
    ch("ds-g", "grade"); ch("ds-r", "region"); ch("ds-y", "from", true);
    G("ds-csv").addEventListener("click", () => {
      const rows = [["구분", "항목", "건수", "사망", "사망률(%)", "위험지수"]];
      [["사고유형", "AT"], ["설비", "EQ"], ["작업유형", "WK"], ["허가유형", "PTW"], ["고장메커니즘", "FM"], ["인적조직요인", "HF"], ["위험요인", "HZ"], ["방호계층", "BR"], ["개선대책", "CT"], ["피해유형", "CS"], ["시설유형", "FAC"]]
        .forEach(([l, p]) => riskTable(arr, p, 99).forEach((r) => rows.push([l, tl(r.t), r.n, r.f, pct(r.f, r.n), r.idx.toFixed(1)])));
      csvDownload("대시보드_통계표.csv", rows);
    });
  };
})();
