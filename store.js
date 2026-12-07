// =====================================================================
// store.js — 확장 DB 계층 (게시판 · 자동생성 후보 · 문서 DB · 연결 · 등급 상향 신청)
//  · 정적 HTML(서버 없음) 환경: 이 브라우저(localStorage) + 내보내기 파일(archive_data.js)로 누적·이관
//  · 첨부 원문 파일은 브라우저 IndexedDB 에 별도 보관 (문서 DB)
//  · 서버가 생기면 DBX.adapter 만 교체하면 됩니다 (DB_서버이관_명세.html 참고)
// =====================================================================
"use strict";
(function () {
  const COLS = ["posts", "intake", "docs", "links", "upgrades", "audit"];
  const LS = "archive_x_";
  const SEED = window.ARCHIVE_DATA || {};
  const mem = {}; COLS.forEach((c) => (mem[c] = null));
  const tomb = {};      // 삭제한 시드 항목 id (시드가 되살아나지 않게)

  function lsGet(k, d) { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  function load(col) {
    if (mem[col]) return mem[col];
    const seed = (SEED[col] || []);
    const mine = lsGet(col, []);
    const del = new Set(lsGet(col + "_del", []));
    const m = new Map();
    seed.forEach((x) => { if (x && x.id && !del.has(x.id)) m.set(x.id, x); });
    mine.forEach((x) => { if (x && x.id) m.set(x.id, x); });
    tomb[col] = del;
    mem[col] = m;
    return m;
  }
  function persist(col) {
    const seedIds = new Map((SEED[col] || []).map((x) => [x.id, JSON.stringify(x)]));
    const mine = [...mem[col].values()].filter((x) => seedIds.get(x.id) !== JSON.stringify(x));
    return lsSet(col, mine) && lsSet(col + "_del", [...tomb[col]]);
  }
  const who = () => { try { return (window.AUTH && AUTH.getUser && AUTH.getUser()) || ""; } catch (e) { return ""; } };
  const now = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  const DBX = {
    cols: COLS, now, uid,
    list(col) { return [...load(col).values()]; },
    tombs(col) { load(col); return tomb[col]; },
    get(col, id) { return load(col).get(id); },
    put(col, obj, why) {
      load(col);
      if (!obj.id) obj.id = uid(col[0]);
      const before = mem[col].get(obj.id);
      obj._upd = now(); obj._by = who();
      if (!before) { obj._cre = obj._cre || obj._upd; obj._creBy = obj._creBy || obj._by; }
      mem[col].set(obj.id, obj); tomb[col].delete(obj.id);
      const ok = persist(col);
      if (col !== "audit") DBX.log(before ? "수정" : "등록", col, obj.id, why || (obj.title || obj.name || ""));
      return ok ? obj : null;
    },
    del(col, id, why) {
      load(col); const b = mem[col].get(id);
      mem[col].delete(id); tomb[col].add(id); persist(col);
      if (col !== "audit") DBX.log("삭제", col, id, why || (b && (b.title || b.name)) || "");
      return !!b;
    },
    log(act, col, id, note) {
      load("audit"); const o = { id: uid("a"), t: now(), act, col, ref: id, note: String(note || "").slice(0, 120), by: who() };
      mem.audit.set(o.id, o); persist("audit");
    },
    // ---- 내보내기/가져오기 (archive_data.js) ----
    exportAll() {
      const o = {}; COLS.forEach((c) => (o[c] = DBX.list(c)));
      o._deleted = {}; COLS.forEach((c) => { load(c); o._deleted[c] = [...tomb[c]]; });
      o._exportedAt = now();
      return o;
    },
    exportJs() { const o = DBX.exportAll(); return "// 사고사례 Archive 확장 DB (게시판·후보·문서·연결·상향신청) — 관리자 내보내기 " + o._exportedAt + "\nwindow.ARCHIVE_DATA = " + JSON.stringify(o, null, 1) + ";\n"; },
    importObj(o, mode) { // mode: merge(기본)
      let n = 0;
      COLS.forEach((c) => { load(c); (o[c] || []).forEach((x) => { if (x && x.id) { const ex = mem[c].get(x.id); if (!ex || mode === "overwrite" || (x._upd || "") > (ex._upd || "")) { mem[c].set(x.id, x); n++; } } }); persist(c); });
      return n;
    },
    // ---- 원문 파일 보관 (IndexedDB) ----
    _db: null,
    idb() {
      if (DBX._db) return DBX._db;
      DBX._db = new Promise((res, rej) => {
        try {
          const r = indexedDB.open("archive_files", 1);
          r.onupgradeneeded = () => r.result.createObjectStore("files");
          r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
        } catch (e) { rej(e); }
      });
      return DBX._db;
    },
    async putFile(key, file) { const db = await DBX.idb(); return new Promise((res, rej) => { const tx = db.transaction("files", "readwrite"); tx.objectStore("files").put(file, key); tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error); }); },
    async getFile(key) { const db = await DBX.idb(); return new Promise((res, rej) => { const tx = db.transaction("files"); const q = tx.objectStore("files").get(key); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); }); },
    async delFile(key) { const db = await DBX.idb(); return new Promise((res) => { const tx = db.transaction("files", "readwrite"); tx.objectStore("files").delete(key); tx.oncomplete = () => res(true); tx.onerror = () => res(false); }); },
    saveText(name, text, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type || "application/javascript;charset=utf-8" })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  };
  window.DBX = DBX;
})();
