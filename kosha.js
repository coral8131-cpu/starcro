// kosha.js — 대시보드: 한국산업안전보건공단(KOSHA) 분류 체계 기준 통계
//   근거: KOSHA GUIDE「산업재해 기록·분류에 관한 기술지원규정」(A-G-8-2025) 8.10~8.13절 및
//         공공데이터 '산업중분류별 발생형태별 사고재해자수'의 재해발생형태 분류.
//   방식: 본 DB의 분류 태그를 위 체계로 매핑해 집계한다(공단 공식 통계와 건수가 다를 수 있음).
(function () {
  "use strict";
  const G = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const f = (n) => Number(n).toLocaleString("ko-KR");
  const p1 = (a, b) => (b ? ((a / b) * 100).toFixed(1) : "0.0");

  // ① 재해발생형태 (공단 분류명 ← 본 DB 사고유형 태그)
  const FORM = [
    ["떨어짐", ["AT_FALL"]], ["넘어짐", ["AT_SLIP"]], ["깔림·뒤집힘", ["AT_CRUSH"]], ["부딪힘", ["AT_COLLISION"]],
    ["맞음(물체에 맞음)", ["AT_STRUCK"]], ["무너짐", ["AT_COLLAPSE"]], ["끼임", ["AT_CAUGHT"]], ["절단·베임·찔림", ["AT_CUT"]],
    ["감전", ["AT_ELEC"]], ["폭발·파열", ["AT_EXP", "AT_RUPTURE", "AT_OVERPRESS"]], ["화재", ["AT_FIRE"]],
    ["이상온도 접촉", ["AT_BURN"]], ["화학물질 누출·접촉", ["AT_LEAK", "AT_SPILL", "AT_OVERFILL", "AT_ENV"]],
    ["산소결핍·질식(독성 노출 포함)", ["AT_TOXIC"]], ["빠짐·익사", ["AT_DROWN"]], ["교통사고", ["AT_VEH"]],
    ["동물상해", ["AT_BITE"]], ["기타(온열질환 등)", ["AT_HEAT"]]
  ];
  // ② 작업내용(작업유형) — 태그 + 작업내용 문구
  const WORK = [
    ["건설 관련 작업", ["WK_EXCAV", "WK_DEMO", "WK_HEIGHT"], /^\s*\d+\.\s|공사|철골|거푸집|콘크리트|비계|굴착|철거|해체|방수|도장/],
    ["설비 설치·보전(정비·점검)", ["WK_MAINT", "WK_INSPECT", "WK_LINEBREAK", "WK_SHUT", "WK_START", "WK_CONFINED", "WK_ELEC"], /정비|수리|점검|검사|보수|교체|설치/],
    ["청소·세정", ["WK_CLEAN"], /청소|이물질|세정/],
    ["운반·운전", ["WK_OP", "WK_TRANSFER", "WK_DRIVE", "WK_LIFT", "WK_DRAIN"], /운전|운반|지게차|크레인|상하차|하역|통행|이동/],
    ["물체의 가공·취급(용접·위험물)", ["WK_HOT"], /용접|용단|절단|위험물질|취급/],
    ["채광·벌목", [], /벌목|조재|채광|채석/]
  ];
  // ③ 기인물 대분류 (근사 매핑)
  const CAUSE_OBJ = [
    ["설비·기계", ["EQ_PIPE", "EQ_PIPE_BURIED", "EQ_VALVE", "EQ_PUMP", "EQ_COMP", "EQ_TANK", "EQ_TANK_ROOF", "EQ_TANK_BOTTOM", "EQ_VESSEL", "EQ_ELEC", "EQ_PRODMACH", "EQ_CONVEYOR", "EQ_CRANE", "EQ_HEAVY", "EQ_INSTR", "EQ_FIRE", "EQ_LDS"]],
    ["건축물·구조물·가설물", ["EQ_STRUCTURE", "EQ_HEIGHT_EQUIP"]],
    ["부품·부속물·재료", ["EQ_FLANGE", "EQ_HOSE", "EQ_WELD"]],
    ["교통수단", ["EQ_VEH", "EQ_VESSEL_MARINE"]]
  ];
  // ④ 작업지역·공정
  const AREA = [
    ["원재료 생산(상류 생산시설)", ["FAC_UPSTREAM"]],
    ["제품 제조(정유·제조·제철·식품·제지)", ["FAC_REFIN", "FAC_MFG", "FAC_METAL", "FAC_FOOD", "FAC_PULP", "FAC_WASTE"]],
    ["저장·운송(배관·저유소·펌프장·출하)", ["FAC_PIPE", "FAC_TERM", "FAC_PUMP", "FAC_LOAD"]],
    ["에너지공급(유틸리티·전기)", ["FAC_UTIL"]]
  ];
  let SCOPE = "all";

  function agg(arr, defs) {
    const rows = defs.map(([label, tags, re]) => ({ label, tags, n: 0, f: 0 }));
    let none = { label: "분류불능(해당 태그 없음)", tags: [], n: 0, f: 0 };
    arr.forEach((c) => {
      let hit = false;
      defs.forEach(([, tags, re], i) => {
        const ok = tags.some((t) => c.tagSet.has(t)) || (re && c.WORK_ACTIVITY && re.test(String(c.WORK_ACTIVITY_RAW || c.WORK_ACTIVITY)));
        if (ok) { rows[i].n++; if (c.fatal) rows[i].f++; hit = true; }
      });
      if (!hit) { none.n++; if (c.fatal) none.f++; }
    });
    rows.sort((a, b) => b.n - a.n);
    return { rows: rows.filter((r) => r.n), none };
  }
  function table(title, arr, defs, note) {
    const { rows, none } = agg(arr, defs), N = arr.length;
    const mx = Math.max(1, ...rows.map((r) => r.n));
    const body = rows.concat(none.n ? [none] : []).map((r) => `<tr${r.tags && r.tags.length ? ` class="k-row" data-ktags='${JSON.stringify(r.tags)}' data-klabel="${esc(r.label)}"` : ""}>
      <td>${esc(r.label)}</td><td class="n">${f(r.n)}</td><td class="n">${p1(r.n, N)}%</td>
      <td style="width:28%"><div class="bar-t"><div class="bar-f" style="width:${(r.n / mx) * 100}%"></div></div></td>
      <td class="n">${f(r.f)}</td><td class="n">${p1(r.f, r.n)}%</td></tr>`).join("");
    return `<section class="k-blk"><h4>${title}</h4><div class="tbl-wrap"><table class="pp-tbl dash-tbl"><thead><tr><th>분류</th><th class="n">건수</th><th class="n">비중</th><th>분포</th><th class="n">사망</th><th class="n">사망률</th></tr></thead><tbody>${body}</tbody></table></div>
      <p class="hint-text">${note}</p></section>`;
  }

  function build() {
    const g = (G("ds-g") || {}).value || "", r = (G("ds-r") || {}).value || "", y = +((G("ds-y") || {}).value || 0);
    let arr = ALL.filter((c) => (!g || c.grade === g) && (!r || c.region === r) && (!y || (c.year && c.year >= y)));
    if (SCOPE === "kosha") arr = arr.filter((c) => /^KOSHA/.test(String(c.SOURCE_GROUP || "")));
    const n = arr.length;
    const sel = `<label>집계 범위 <select id="ks-scope"><option value="all" ${SCOPE === "all" ? "selected" : ""}>위 분석 범위 전체 (${f(ALL.length)}건 기준)</option><option value="kosha" ${SCOPE === "kosha" ? "selected" : ""}>공단(KOSHA) 국내 사례만</option></select></label>`;
    return `<div class="dsec wide kosha-sec" id="kosha-sec"><h3>한국산업안전보건공단(KOSHA) 분류 기준 통계</h3>
      <p class="hint-text">공단의 산업재해 분류 체계(재해발생형태·작업내용·기인물·작업지역/공정)로 본 DB를 다시 묶은 통계입니다. 대상 ${f(n)}건. ${sel}</p>
      <div class="k-wrap">
      ${table("재해발생형태(사고유형)", arr, FORM, "공단 분류명에 맞춰 본 DB의 사고유형 태그를 묶었습니다. 한 사례에 유형이 둘 이상이면 각각 집계해 합계가 대상 건수보다 클 수 있습니다. 행을 누르면 해당 사례 검색으로 이동합니다.")}
      ${table("작업유형(작업내용)", arr, WORK, "작업 태그와 작업내용 문구를 기준으로 분류했습니다(복수 해당 가능). 문구로만 분류된 행은 검색 이동이 되지 않을 수 있습니다.")}
      ${table("기인물(대분류, 근사)", arr, CAUSE_OBJ, "설비 태그를 공단 기인물 대분류에 준해 근사 매핑했습니다. 공단 세부 코드와 1:1 대응하지 않습니다.")}
      ${table("작업지역·공정", arr, AREA, "시설유형 태그를 공단의 작업지역·공정 구분에 준해 묶었습니다.")}
      </div>
      <p class="hint-text">근거: 한국산업안전보건공단, 산업재해 기록·분류에 관한 기술지원규정(KOSHA GUIDE A-G-8-2025) 8.10~8.13절 · 공공데이터포털 '산업중분류별 발생형태별 사고재해자수'. 본 표는 사고 건수 기준이며 공단 공식 통계(재해자 수 기준)와 다릅니다. 공단 국내 사례는 중대재해 중심으로 수집된 자료라 사망률이 높게 나타나므로, 전체 산업재해의 사망 비율로 읽지 마십시오.</p></div>`;
  }
  function dmgSection(arr) {
    const n = arr.length, c = {}; DMGS.forEach((k) => (c[k] = 0));
    arr.forEach((x) => { c[x.dmg]++; });
    const mx = Math.max(1, ...DMGS.map((k) => c[k]));
    const rows = DMGS.map((k) => `<tr class="k-row" data-kdmg="${k}"><td><span class="dm dm-${k}">${esc(DMG[k].name)}</span></td><td>${esc(DMG[k].desc)}</td><td class="n">${f(c[k])}</td><td class="n">${p1(c[k], n)}%</td><td style="width:22%"><div class="bar-t"><div class="bar-f" style="width:${(c[k] / mx) * 100}%"></div></div></td></tr>`).join("");
    return `<div class="dsec wide" id="dmg-sec"><h3>피해 규모별 구성</h3><p class="hint-text">사고가 얼마나 컸는지에 따른 구분입니다(자료 신뢰도 A·B·C와 별개). 행을 누르면 해당 사례 검색으로 이동합니다.</p><div class="tbl-wrap"><table class="pp-tbl dash-tbl"><thead><tr><th>피해 규모</th><th>기준</th><th class="n">건수</th><th class="n">비중</th><th>분포</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }
  function inject() {
    const root = G("dash-root"); if (!root) return;
    const old = G("kosha-sec"); if (old) old.remove(); const od = G("dmg-sec"); if (od) od.remove();
    const k = root.querySelector(".dash-kpis"); if (!k) return;
    const g0 = (G("ds-g") || {}).value || "", r0 = (G("ds-r") || {}).value || "", y0 = +((G("ds-y") || {}).value || 0);
    const arr0 = ALL.filter((c) => (!g0 || c.grade === g0) && (!r0 || c.region === r0) && (!y0 || (c.year && c.year >= y0)));
    k.insertAdjacentHTML("afterend", dmgSection(arr0) + build());
    // 바로가기: 섹션이 많아 한눈에 이동하도록
    const old2 = root.querySelector(".dash-jump"); if (old2) old2.remove();
    const secs = [...root.querySelectorAll(".dsec")].filter((e) => e.querySelector("h3") && !e.closest(".dsec .dsec"));
    secs.forEach((e, i) => { if (!e.id) e.id = "dsec-" + i; });
    const jump = document.createElement("div"); jump.className = "dash-jump";
    jump.innerHTML = secs.slice(0, 40).map((e) => `<button type="button" class="btn btn-sm" data-j="${e.id}">${esc(e.querySelector("h3").textContent.replace(/\s+/g, " ").slice(0, 16))}</button>`).join("");
    k.insertAdjacentElement("afterend", jump);
    jump.querySelectorAll("[data-j]").forEach((b) => b.addEventListener("click", () => { const t = G(b.dataset.j); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }));
    const note0 = root.querySelector(".kpi-note"); if (note0) note0.remove();
    const nt = document.createElement("p"); nt.className = "hint-text kpi-note"; nt.textContent = "※ 사망 비율은 중대재해 중심으로 수집된 국내(공단) 사례가 포함되어 높게 나타납니다. 전체 산업재해의 사망 비율로 읽지 마십시오.";
    k.insertAdjacentElement("afterend", nt);
    root.querySelectorAll("#dmg-sec [data-kdmg]").forEach((tr) => tr.addEventListener("click", () => { const patch = { dmg: tr.dataset.kdmg }; if (g0) patch.grade = g0; if (r0) patch.region = r0; goSearch(patch, "피해 규모: " + DMG[tr.dataset.kdmg].name); }));
    const sc = G("ks-scope"); if (sc) sc.addEventListener("change", () => { SCOPE = sc.value; inject(); });
    root.querySelectorAll("#kosha-sec [data-ktags]").forEach((tr) => tr.addEventListener("click", () => {
      const patch = { tags: JSON.parse(tr.dataset.ktags) };
      const gg = (G("ds-g") || {}).value, rr = (G("ds-r") || {}).value; if (gg) patch.grade = gg; if (rr) patch.region = rr;
      goSearch(patch, "KOSHA 분류: " + tr.dataset.klabel);
    }));
  }
  const orig = window.renderDashboard;
  window.renderDashboard = function () { orig.apply(this, arguments); try { inject(); } catch (e) { console.error(e); } };
  window.KOSHA_MAP = { FORM, WORK, CAUSE_OBJ, AREA };
})();
