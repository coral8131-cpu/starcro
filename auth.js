// =====================================================================
// 사고사례 Archive - 접속 권한 / 본인확인 프런트 게이트 (auth.js)
//
// 반드시 읽어 주세요 (정직한 한계 안내)
//  - 이 홈페이지는 서버 없이 file:// 로 열리는 정적 HTML 입니다. 이 모듈은 "접속 화면 통제 + 권한 구분 +
//    세션 만료 + 접속 기록 + 2단계(SMS) 인증 흐름"을 제공하는 '프런트 게이트'입니다.
//  - data.js(약 23MB)는 파일로 함께 배포되므로, 파일을 직접 열람할 수 있는 사람에게는 이 게이트가 데이터를
//    막지 못합니다. 실제 보안이 필요하면 서버(사내 웹서버/SSO)에서 인증 후 data.js 를 내려주는 구조로 옮겨야 합니다.
//  - AUTH_MODE = "mock" : SMS 를 실제로 보내지 않고, 시험용 인증번호를 화면에 표시합니다(동작 시연용).
//  - AUTH_MODE = "gateway" : AUTH_GATEWAY 의 서버 API 를 호출하도록 코드가 준비돼 있으나, 중계 서버가 없는
//    환경에서는 동작하지 않습니다(이 환경에서는 검증하지 못했습니다). 명세는 AUTH_연동명세.html 참고.
// =====================================================================
(function () {
  "use strict";

  // ---------------- 설정 ----------------
  const AUTH_CONFIG = {
    AUTH_MODE: "mock",                 // "mock" | "gateway"
    SESSION_IDLE_MIN: 30,              // 무조작 자동 만료(분)
    OTP_LENGTH: 6,
    OTP_VALID_SEC: 180,                // 인증번호 유효시간(초)
    OTP_RESEND_SEC: 30,                // 재전송 대기(초)
    OTP_MAX_TRY: 5,                    // 인증번호 오입력 허용
    LOGIN_MAX_FAIL: 5,                 // 비밀번호 연속 실패 허용
    LOCK_SEC: 300,                     // 잠금 시간(초)
    GATEWAY: {                         // AUTH_MODE="gateway" 일 때만 사용 (명세서 참고)
      sendUrl: "https://YOUR-SERVER/api/auth/sms/send",
      verifyUrl: "https://YOUR-SERVER/api/auth/sms/verify"
    }
  };

  // 시험용 계정 (비밀번호는 평문이 아닌 해시로만 보관). 실제 운영 시 서버 인증으로 대체해야 합니다.
  // sha = SHA-256(salt + ":" + 비밀번호), alt = crypto.subtle 을 못 쓰는 환경용 보조 해시
  const AUTH_USERS = {
    moreeal: { name: "스타크로", role: "admin", salt: "s-moreeal", sha: "32ba42f86965aa713dcb3b5d8057e11a2df6cfaf3a7a35baa3d0e8b8c99f0d7c", alt: "ebe33e7dbe194", phoneMasked: "등록된 번호", phoneHint: null },
    user01: { name: "일반사용자", role: "viewer", salt: "s-user01", sha: "31b8f3b98d452254536bc8ee1251ed0dc26968122992b7ec5d02b01d17d761c0", alt: "183b4e0633311",  phoneMasked: "010-****-0002", phoneHint: "0002" },
    "mobile-guest": { name: "모바일 열람(로그인 없음)", role: "viewer", salt: "x", sha: "x", alt: "x", phoneMasked: "-", phoneHint: "-" },
    admin: { name: "실험용 열람계정", role: "viewer", salt: "s-admin", sha: "3d479e662628fd2c6e02d237018347ba19f091fd40011764bdc9d7120586e810", alt: "8ac5b82a1fff8", phoneMasked: "010-****-0003", phoneHint: "0003" }
  };

  // ---------------- 회원 저장소 (가입 신청 → 관리자 승인) ----------------
  // 역할: viewer(열람) / editor(편집) / admin(관리자).  상태: pending(승인대기) / approved / rejected / suspended
  // 저장: 이 브라우저(localStorage, file:// 에서는 막힐 수 있음) + 관리자 화면의 '회원 데이터 내보내기(members_data.js)'.
  // 내보낸 members_data.js 를 사이트 폴더에 두면 다른 PC에서도 승인된 회원이 로그인할 수 있다(정적 사이트의 한계를 파일 배포로 보완).
  const ROLE_LABEL = { viewer: "열람", editor: "편집", admin: "관리자" };
  const STATUS_LABEL = { pending: "승인대기", approved: "승인", rejected: "반려", suspended: "정지" };
  let MEMBERS = [];
  function loadMembers() {
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem("archive_members") || "[]"); } catch (e) { saved = []; }
    const seed = Array.isArray(window.MEMBERS_SEED) ? window.MEMBERS_SEED : [];
    const map = new Map();
    seed.concat(saved).forEach((m) => { if (m && m.id) map.set(m.id, m); }); // 같은 사번이면 이 브라우저의 최신 변경이 우선
    MEMBERS = [...map.values()];
  }
  function saveMembers() { try { localStorage.setItem("archive_members", JSON.stringify(MEMBERS)); return true; } catch (e) { return false; } }
  function findUser(id) {
    if (AUTH_USERS[id]) { const u = AUTH_USERS[id]; return Object.assign({ id, status: "approved" }, u, { role: u.role === "user" ? "viewer" : u.role }); }
    const m = MEMBERS.find((x) => x.id === id);
    return m || null;
  }
  async function hashBoth(salt, pw) {
    const text = salt + ":" + pw; let sha = "";
    try { if (window.crypto && crypto.subtle) { const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); sha = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""); } } catch (e) { sha = ""; }
    return { sha, alt: cyrb53(text) };
  }
  function maskPhone(p) { const d = String(p || "").replace(/\D/g, ""); return d.length >= 8 ? d.slice(0, 3) + "-****-" + d.slice(-4) : "등록된 번호"; }

  // ---------------- 상태 ----------------
  const S = { user: null, role: null, loginAt: 0, lastActive: 0, wantRole: null, pending: null, otp: null, fail: {}, timers: [] };
  const LOG = [];

  function now() { return Date.now(); }
  function fmtTime(ts) { const d = new Date(ts); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; }
  function log(ev, detail) { LOG.push({ t: fmtTime(now()), user: (S.pending && S.pending.id) || S.user || "-", role: S.role || "-", ev, detail: detail || "" }); try { sessionStorage.setItem("auth_log", JSON.stringify(LOG.slice(-500))); } catch (e) { /* file:// 에서 저장이 막힐 수 있음 */ } }

  // ---------------- 해시 ----------------
  function cyrb53(str, seed) { seed = seed || 0; let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed; for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16); }
  async function verifyPassword(user, pw) {
    const text = user.salt + ":" + pw;
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
        if (user.sha) return hex === user.sha;
      }
    } catch (e) { /* 보조 해시로 */ }
    return cyrb53(text) === user.alt;
  }

  // ---------------- DOM ----------------
  const $ = (id) => document.getElementById(id);
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function setLocked(locked) {
    const gate = $("auth-gate");
    if (gate) gate.style.display = locked ? "flex" : "none";
    ["site-header-el", "site-main-el"].forEach((k) => {});
    document.querySelectorAll(".site-header, .site-main").forEach((el) => { if (locked) { el.setAttribute("inert", ""); el.setAttribute("aria-hidden", "true"); } else { el.removeAttribute("inert"); el.removeAttribute("aria-hidden"); } });
    document.body.classList.toggle("auth-locked", locked);
  }
  function showStep(n) { const card = document.querySelector("#auth-gate .auth-card"); if (card) card.classList.toggle("wide", n === "s"); document.querySelectorAll("#auth-gate .auth-step").forEach((el) => { el.style.display = el.dataset.step === String(n) ? "block" : "none"; }); const f = document.querySelector(`#auth-gate .auth-step[data-step="${n}"] input`); if (f) setTimeout(() => f.focus(), 30); }
  function msg(id, text, kind) { const el = $(id); if (!el) return; el.textContent = text || ""; el.className = "auth-msg" + (kind ? " " + kind : ""); el.style.display = text ? "block" : "none"; }
  function clearTimers() { S.timers.forEach(clearInterval); S.timers = []; }

  // ---------------- 잠금 ----------------
  function lockedLeft(id) { const f = S.fail[id]; if (!f || !f.until) return 0; const left = Math.ceil((f.until - now()) / 1000); if (left <= 0) { f.until = 0; f.n = 0; return 0; } return left; }
  function registerFail(id) { const f = (S.fail[id] = S.fail[id] || { n: 0, until: 0 }); f.n++; if (f.n >= AUTH_CONFIG.LOGIN_MAX_FAIL) { f.until = now() + AUTH_CONFIG.LOCK_SEC * 1000; log("lock", `${AUTH_CONFIG.LOGIN_MAX_FAIL}회 연속 실패`); } return f.n; }

  // ---------------- 1단계: 아이디/비밀번호 ----------------
  async function submitCredentials(e) {
    e.preventDefault();
    const id = $("auth-id").value.trim().toLowerCase();
    const pw = $("auth-pw").value;
    const user = findUser(id);
    const left = lockedLeft(id);
    if (left > 0) { msg("auth-msg-1", `연속 실패로 잠겼습니다. ${Math.ceil(left / 60)}분 후 다시 시도해 주세요.`, "err"); return; }
    const ok = user && (await verifyPassword(user, pw));
    // 아이디 존재 여부를 알려주지 않도록 동일한 문구 사용
    if (!ok) { S.pending = { id }; const n = registerFail(id); log("login_fail", `비밀번호 불일치(${n}/${AUTH_CONFIG.LOGIN_MAX_FAIL})`); S.pending = null; msg("auth-msg-1", "아이디 또는 비밀번호가 올바르지 않습니다.", "err"); $("auth-pw").value = ""; return; }
    if (user.status && user.status !== "approved") { log("login_fail", "계정 상태 " + user.status); msg("auth-msg-1", user.status === "pending" ? "가입 승인 대기 중입니다. 관리자 승인 후 사용할 수 있습니다." : "사용할 수 없는 계정입니다. 관리자에게 문의해 주세요.", "err"); return; }
    if (user.expiry && new Date(user.expiry + "T23:59:59") < new Date()) { log("login_fail", "이용기간 만료"); msg("auth-msg-1", "이용 기간이 만료된 계정입니다. 발주부서를 통해 연장을 요청해 주세요.", "err"); return; }
    if (S.wantRole === "admin" && user.role !== "admin") { log("login_fail", "관리자 권한 없음"); msg("auth-msg-1", "관리자 권한이 없는 계정입니다.", "err"); return; }
    S.fail[id] = { n: 0, until: 0 };
    S.pending = { id, user };
    $("auth-pw").value = "";
    if (user.phoneHint === null) { let t = null; try { t = localStorage.getItem("archive_phone_" + id); } catch (e) { t = null; } if (t) { user.phoneHint = t; user.phoneMasked = "010-****-" + t; } }
    else { user.phoneMasked = user.phoneMasked || maskPhone(user.phone); user.phoneHint = user.phoneHint || String(user.phone || "").replace(/\D/g, "").slice(-4); }
    $("auth-phone-masked").textContent = user.phoneMasked;
    $("auth-phone-tail").value = "";
    msg("auth-msg-2", "");
    showStep(2);
  }

  // ---------------- 2단계: 휴대폰 확인 + 인증번호 ----------------
  function randomCode(len) { const a = new Uint32Array(len); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => (a[i] = Math.floor(Math.random() * 1e9))); return [...a].map((n) => n % 10).join(""); }
  async function sendCode(e) {
    if (e) e.preventDefault();
    const p = S.pending; if (!p) return;
    const tail = $("auth-phone-tail").value.trim();
    if (p.user.phoneHint === null) { // 최초 로그인: 입력한 끝 4자리를 이 브라우저에 등록
      if (!/^\d{4}$/.test(tail)) { msg("auth-msg-2", "휴대폰 번호 끝 4자리를 숫자로 입력해 주세요.", "err"); return; }
      try { localStorage.setItem("archive_phone_" + p.id, tail); } catch (e) { /* 저장 실패 시 이번 로그인만 진행 */ }
      p.user.phoneHint = tail; p.user.phoneMasked = "010-****-" + tail; log("phone_register", p.id);
    }
    if (tail !== p.user.phoneHint) { log("otp_fail", "등록 번호 끝 4자리 불일치"); msg("auth-msg-2", "등록된 휴대폰 번호 끝 4자리가 일치하지 않습니다.", "err"); return; }
    if (S.otp && S.otp.sentAt && now() - S.otp.sentAt < AUTH_CONFIG.OTP_RESEND_SEC * 1000) { msg("auth-msg-2", `재전송은 ${AUTH_CONFIG.OTP_RESEND_SEC}초 후 가능합니다.`, "err"); return; }
    try {
      if (AUTH_CONFIG.AUTH_MODE === "gateway") {
        const r = await fetch(AUTH_CONFIG.GATEWAY.sendUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId: p.id }) });
        if (!r.ok) throw new Error("HTTP " + r.status);
        S.otp = { sentAt: now(), expiresAt: now() + AUTH_CONFIG.OTP_VALID_SEC * 1000, tries: 0, code: null };
      } else {
        S.otp = { code: randomCode(AUTH_CONFIG.OTP_LENGTH), sentAt: now(), expiresAt: now() + AUTH_CONFIG.OTP_VALID_SEC * 1000, tries: 0 };
        $("auth-mock-sms").style.display = "block";
        $("auth-mock-code").textContent = S.otp.code;
      }
    } catch (err) { log("otp_fail", "발송 실패: " + err.message); msg("auth-msg-3", "인증번호 발송에 실패했습니다(중계 서버 연결 확인 필요).", "err"); return; }
    log("otp_sent", AUTH_CONFIG.AUTH_MODE);
    $("auth-code").value = "";
    msg("auth-msg-3", "");
    showStep(3);
    startOtpTimer();
  }
  function startOtpTimer() {
    clearTimers();
    const tick = () => { if (!S.otp) return; const left = Math.max(0, Math.ceil((S.otp.expiresAt - now()) / 1000)); $("auth-otp-timer").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; if (left === 0) { msg("auth-msg-3", "인증번호 유효시간이 지났습니다. 다시 받아 주세요.", "err"); } };
    tick(); S.timers.push(setInterval(tick, 1000));
  }
  async function submitCode(e) {
    e.preventDefault();
    const p = S.pending, o = S.otp; if (!p || !o) return;
    const code = $("auth-code").value.trim();
    if (now() > o.expiresAt) { msg("auth-msg-3", "인증번호 유효시간이 지났습니다. 다시 받아 주세요.", "err"); return; }
    let ok = false;
    if (AUTH_CONFIG.AUTH_MODE === "gateway") {
      try { const r = await fetch(AUTH_CONFIG.GATEWAY.verifyUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId: p.id, code }) }); ok = r.ok; } catch (err) { msg("auth-msg-3", "검증 서버에 연결하지 못했습니다.", "err"); return; }
    } else { ok = code === o.code; }
    if (!ok) { o.tries++; log("otp_fail", `인증번호 불일치(${o.tries}/${AUTH_CONFIG.OTP_MAX_TRY})`); if (o.tries >= AUTH_CONFIG.OTP_MAX_TRY) { S.otp = null; clearTimers(); log("lock", "인증번호 오입력 초과"); S.fail[p.id] = { n: AUTH_CONFIG.LOGIN_MAX_FAIL, until: now() + AUTH_CONFIG.LOCK_SEC * 1000 }; S.pending = null; msg("auth-msg-1", "인증번호를 5회 틀려 잠겼습니다. 5분 후 다시 시도해 주세요.", "err"); showStep(1); return; } msg("auth-msg-3", `인증번호가 일치하지 않습니다. (남은 시도 ${AUTH_CONFIG.OTP_MAX_TRY - o.tries}회)`, "err"); return; }
    completeLogin();
  }

  // ---------------- 로그인 완료 / 세션 ----------------
  function completeLogin() {
    clearTimers();
    const p = S.pending;
    S.user = p.id; S.role = p.user.role === "user" ? "viewer" : p.user.role; S.loginAt = S.lastActive = now(); S.pending = null; S.otp = null;
    $("auth-mock-sms").style.display = "none";
    log("login_ok", `${S.role} / ${AUTH_CONFIG.AUTH_MODE}`);
    setLocked(false);
    document.body.dataset.role = S.role;
    updateBadge();
    startSessionWatch();
    document.dispatchEvent(new CustomEvent("auth:changed", { detail: { role: S.role } }));
    if (S.wantRole === "admin") { location.hash = "#/admin"; }
    S.wantRole = null;
  }
  function startSessionWatch() {
    clearInterval(S.watch);
    S.watch = setInterval(() => {
      if (!S.user) return;
      const idle = now() - S.lastActive;
      const limit = AUTH_CONFIG.SESSION_IDLE_MIN * 60000;
      const left = Math.max(0, limit - idle);
      const b = $("auth-session-left"); if (b) b.textContent = `${Math.ceil(left / 60000)}분`;
      if (left <= 0) logout("timeout");
    }, 15000);
  }
  ["mousemove", "keydown", "click", "scroll", "touchstart"].forEach((evt) => document.addEventListener(evt, () => { if (S.user) S.lastActive = now(); }, { passive: true }));

  function logout(reason) {
    const wasUser = S.user;
    if (wasUser) log(reason === "timeout" ? "timeout" : "logout", "");
    S.user = null; S.role = null; S.pending = null; S.otp = null; S.wantRole = null; clearInterval(S.watch); clearTimers(); delete document.body.dataset.role;
    ["auth-id", "auth-pw", "auth-code", "auth-phone-tail"].forEach((id) => { const el = $(id); if (el) el.value = ""; });
    $("auth-mock-sms").style.display = "none";
    updateBadge();
    showStep(1);
    msg("auth-msg-1", reason === "timeout" ? `${AUTH_CONFIG.SESSION_IDLE_MIN}분간 조작이 없어 자동 로그아웃되었습니다.` : "", reason === "timeout" ? "err" : "");
    setLocked(true);
    document.dispatchEvent(new CustomEvent("auth:changed", { detail: { role: null } }));
  }

  function updateBadge() {
    const el = $("auth-badge"); if (!el) return;
    if (!S.user) { el.style.display = "none"; return; }
    el.style.display = "inline-flex";
    el.innerHTML = `<span class="auth-badge-role ${S.role}">${esc(ROLE_LABEL[S.role] || S.role)}</span><span>${esc((findUser(S.user) || {}).name || S.user)}</span><span class="auth-badge-left" title="무조작 시 자동 로그아웃까지 남은 시간"><b id="auth-session-left">${AUTH_CONFIG.SESSION_IDLE_MIN}분</b></span><button type="button" id="auth-logout-btn" class="auth-logout-btn">로그아웃</button>`;
    $("auth-logout-btn").addEventListener("click", () => logout("manual"));
  }


  // ---------------- 가입 신청 ----------------
  async function submitSignup(e) {
    e.preventDefault();
    const v = (id) => ($(id).value || "").trim();
    const id = v("su-id").toLowerCase(), pw = $("su-pw").value, phone = v("su-phone").replace(/\D/g, "");
    const type = v("su-type");
    if (!/^[a-z0-9._-]{3,20}$/.test(id)) return msg("auth-msg-s", "사번(아이디)은 영문 소문자·숫자 3~20자로 입력해 주세요.", "err");
    if (pw.length < 10 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw) || !/[^A-Za-z0-9]/.test(pw)) return msg("auth-msg-s", "비밀번호는 10자 이상, 영문·숫자·특수문자를 모두 포함해야 합니다.", "err");
    if (pw !== $("su-pw2").value) return msg("auth-msg-s", "비밀번호 확인이 일치하지 않습니다.", "err");
    if (!/^01\d{8,9}$/.test(phone)) return msg("auth-msg-s", "휴대폰 번호를 숫자로 정확히 입력해 주세요. (예: 01012345678)", "err");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("su-email"))) return msg("auth-msg-s", "업무용 이메일 형식이 올바르지 않습니다.", "err");
    if (type === "협력사" && (!v("su-company") || !v("su-expiry"))) return msg("auth-msg-s", "협력사는 업체명과 이용 희망 만료일이 필요합니다.", "err");
    if (!$("su-consent").checked) return msg("auth-msg-s", "개인정보 수집·이용에 동의해 주세요.", "err");
    if (findUser(id)) return msg("auth-msg-s", "이미 신청되었거나 사용 중인 사번입니다.", "err");
    const salt = "m-" + id + "-" + Math.random().toString(36).slice(2, 8);
    const h = await hashBoth(salt, pw);
    MEMBERS.push({ id, name: v("su-name"), org: v("su-org"), title: v("su-title"), email: v("su-email"), phone, type, company: type === "협력사" ? v("su-company") : "", expiry: type === "협력사" ? v("su-expiry") : "", salt, sha: h.sha, alt: h.alt, role: "viewer", status: "pending", requestedAt: fmtTime(now()), consentAt: fmtTime(now()), approvedBy: "", approvedAt: "" });
    const saved = saveMembers();
    S.pending = { id }; log("signup", type); S.pending = null;
    $("auth-form-s").reset();
    msg("auth-msg-1", "가입 신청이 접수되었습니다. 관리자 승인 후 로그인할 수 있습니다." + (saved ? "" : " (이 브라우저에 저장하지 못했습니다 — 관리자에게 신청 사실을 직접 알려 주세요.)"), "");
    showStep(1);
  }
  function requireAdmin() { if (S.role !== "admin") throw new Error("관리자 권한이 필요합니다."); }
  const Members = {
    list: () => MEMBERS.slice(),
    approve(id, role) { requireAdmin(); const m = MEMBERS.find((x) => x.id === id); if (!m) return; m.status = "approved"; m.role = role || "viewer"; m.approvedBy = S.user; m.approvedAt = fmtTime(now()); saveMembers(); log("member_approve", id + " → " + role); },
    reject(id) { requireAdmin(); const m = MEMBERS.find((x) => x.id === id); if (!m) return; m.status = "rejected"; m.approvedBy = S.user; m.approvedAt = fmtTime(now()); saveMembers(); log("member_reject", id); },
    setRole(id, role) { requireAdmin(); const m = MEMBERS.find((x) => x.id === id); if (!m || id === S.user) return; m.role = role; saveMembers(); log("member_role", id + " → " + role); },
    setStatus(id, st) { requireAdmin(); const m = MEMBERS.find((x) => x.id === id); if (!m || id === S.user) return; m.status = st; saveMembers(); log("member_status", id + " → " + st); },
    exportJs() {
      requireAdmin();
      const pub = MEMBERS.map((m) => Object.assign({}, m));
      const blob = new Blob(["// 사고사례 Archive 회원 데이터 (관리자 내보내기). 사이트 폴더의 members_data.js 로 교체하면 다른 PC에도 적용됩니다.\nwindow.MEMBERS_SEED = " + JSON.stringify(pub, null, 1) + ";\n"], { type: "text/javascript;charset=utf-8" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "members_data.js"; document.body.appendChild(a); a.click(); a.remove(); log("member_export", MEMBERS.length + "명");
    }
  };
  function renderMembersPanel() {
    const el = $("members-panel"); if (!el || S.role !== "admin") return;
    const pend = MEMBERS.filter((m) => m.status === "pending");
    const rest = MEMBERS.filter((m) => m.status !== "pending");
    const opt = (cur) => ["viewer", "editor", "admin"].map((r) => `<option value="${r}" ${r === cur ? "selected" : ""}>${ROLE_LABEL[r]}</option>`).join("");
    const who = (m) => `<b>${esc(m.name)}</b> <span class="hint-text">${esc(m.id)}</span><br><span class="hint-text">${esc(m.org)} · ${esc(m.title)} · ${esc(m.type)}${m.company ? " (" + esc(m.company) + ")" : ""}${m.expiry ? " · ~" + esc(m.expiry) : ""}</span>`;
    el.innerHTML = `
      <h2 class="section-title" style="margin-top:0;">회원 가입 승인 <span class="hint-text">(대기 ${pend.length}건)</span></h2>
      ${pend.length ? `<table class="field-table"><thead><tr><th>신청자</th><th>연락처</th><th>신청일</th><th>부여 권한</th><th></th></tr></thead><tbody>${pend.map((m) => `<tr><td>${who(m)}</td><td>${esc(maskPhone(m.phone))}<br><span class="hint-text">${esc(m.email)}</span></td><td>${esc(m.requestedAt)}</td><td><select data-role-for="${esc(m.id)}">${opt("viewer")}</select></td><td><button class="btn btn-primary" data-act="approve" data-id="${esc(m.id)}">승인</button> <button class="btn" data-act="reject" data-id="${esc(m.id)}">반려</button></td></tr>`).join("")}</tbody></table>` : `<p class="hint-text">승인 대기 중인 신청이 없습니다.</p>`}
      <h3 style="margin:18px 0 6px;font-size:14px;">회원 목록 (${rest.length}명)</h3>
      ${rest.length ? `<table class="field-table"><thead><tr><th>회원</th><th>상태</th><th>권한</th><th>처리</th></tr></thead><tbody>${rest.map((m) => `<tr><td>${who(m)}</td><td>${esc(STATUS_LABEL[m.status] || m.status)}</td><td><select data-setrole="${esc(m.id)}" ${m.id === S.user ? "disabled" : ""}>${opt(m.role)}</select></td><td>${m.id === S.user ? "" : m.status === "approved" ? `<button class="btn" data-act="suspend" data-id="${esc(m.id)}">정지</button>` : `<button class="btn" data-act="restore" data-id="${esc(m.id)}">복구</button>`}</td></tr>`).join("")}</tbody></table>` : `<p class="hint-text">가입한 회원이 없습니다. (기본 계정 moreeal·user01은 목록에 나오지 않습니다)</p>`}
      <div class="btn-row" style="margin-top:12px;"><button class="btn" id="btn-members-export">회원 데이터 내보내기 (members_data.js)</button><span class="hint-text">승인 결과는 이 브라우저에 저장됩니다. 다른 PC에도 적용하려면 내보낸 파일을 사이트 폴더에 덮어쓰세요.</span></div>`;
    el.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.id, a = b.dataset.act;
      if (a === "approve") Members.approve(id, (el.querySelector(`[data-role-for="${id}"]`) || {}).value);
      else if (a === "reject") Members.reject(id); else if (a === "suspend") Members.setStatus(id, "suspended"); else if (a === "restore") Members.setStatus(id, "approved");
      renderMembersPanel();
    }));
    el.querySelectorAll("[data-setrole]").forEach((sel) => sel.addEventListener("change", () => { Members.setRole(sel.dataset.setrole, sel.value); renderMembersPanel(); }));
    $("btn-members-export").addEventListener("click", Members.exportJs);
  }

  // ---------------- 접속 기록 내보내기 ----------------
  function exportLog() {
    const head = "시각,사용자,권한,이벤트,상세\n";
    const rows = LOG.map((r) => [r.t, r.user, r.role, r.ev, r.detail].map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(",")).join("\n");
    const blob = new Blob(["﻿" + head + rows], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `접속기록_${fmtTime(now()).replace(/[: ]/g, "-")}.csv`; document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------------- 공개 API ----------------
  window.AUTH = {
    config: AUTH_CONFIG,
    isLoggedIn: () => !!S.user,
    isAdmin: () => S.role === "admin",
    getUser: () => S.user,
    canEdit: () => S.role === "admin" || S.role === "editor",
    renderMembersPanel,
    role: () => S.role,
    pendingCount: () => MEMBERS.filter((m) => m.status === "pending").length,
    memberCount: () => MEMBERS.length,
    // 관리자 화면에서 호출: 일반 로그인 상태면 로그아웃 후 관리자 로그인 화면을 띄움
    promptAdminLogin: () => { const was = S.user; if (was) log("admin_prompt", "관리자 재인증 요청"); logout("manual"); S.wantRole = "admin"; msg("auth-msg-1", "관리자 화면은 관리자 계정 + SMS 인증이 필요합니다.", ""); },
    exportLog,
    getLog: () => LOG.slice()
  };

  // ---------------- 초기화 ----------------
  function init() {
    const g = $("auth-gate"); if (!g) return;
    $("auth-form-1").addEventListener("submit", submitCredentials);
    $("auth-form-2").addEventListener("submit", sendCode);
    $("auth-form-3").addEventListener("submit", submitCode);
    loadMembers();
    $("auth-form-s").addEventListener("submit", submitSignup);
    // ---- 휴대폰 간편 열람(로그인 없이, 열람 전용) ----
    (function () {
      const ua = navigator.userAgent || "";
      const isPhone = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua) || (/iPad/.test(ua)) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      const box = $("auth-quick"), btn = $("auth-quick-btn"), modal = $("auth-quick-modal");
      if (!box || !btn || !modal) return;
      if (isPhone) box.hidden = false;
      window.__quickEnter = function () { S.wantRole = null; S.pending = { id: "mobile-guest", user: findUser("mobile-guest") }; log("quick_login", "휴대폰 직접 입장(viewer)"); completeLogin(); };
      btn.addEventListener("click", () => { if (!isPhone) return; modal.hidden = false; const ok = $("qm-ok"); if (ok) ok.focus(); });
      $("qm-cancel").addEventListener("click", () => { modal.hidden = true; });
      $("qm-ok").addEventListener("click", () => {
        if (!isPhone) { modal.hidden = true; return; }
        modal.hidden = true; S.wantRole = null;
        S.pending = { id: "mobile-guest", user: findUser("mobile-guest") };
        log("quick_login", "휴대폰 간편 열람(viewer)");
        completeLogin();
      });
    })();
    $("auth-go-signup").addEventListener("click", () => { msg("auth-msg-1", ""); msg("auth-msg-s", ""); showStep("s"); });
    $("auth-back-signup").addEventListener("click", () => showStep(1));
    $("su-type").addEventListener("change", () => { $("su-vendor").style.display = $("su-type").value === "협력사" ? "block" : "none"; });
    $("auth-resend").addEventListener("click", () => sendCode());
    $("auth-back-1").addEventListener("click", () => { S.pending = null; clearTimers(); showStep(1); });
    $("auth-back-2").addEventListener("click", () => { clearTimers(); showStep(2); });
    $("auth-mode-note").textContent = AUTH_CONFIG.AUTH_MODE === "mock" ? "시험 모드: 인증번호가 실제 문자로 발송되지 않고 아래 '시험용 SMS 수신함'에 표시됩니다." : "서버 연동 모드: 등록된 휴대폰으로 인증번호가 발송됩니다.";
    log("page_open", "");
    showStep(1);
    setLocked(true);
    // 라우트 이동 기록 (접속 이력)
    window.addEventListener("hashchange", () => { if (S.user) log("view", location.hash.slice(0, 60)); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
