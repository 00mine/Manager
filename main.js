/* Router, azioni, form, backup, calendario, avvisi. */
const nowIso = () => new Date().toISOString();
const keepScroll = async fn => { const m = document.querySelector(".main"); const y = m ? m.scrollTop : 0; await fn(); const m2 = document.querySelector(".main"); if (m2) m2.scrollTop = y; };

async function render() {
  const raw = location.hash.replace(/^#/, "") || "/";
  const [path, qs] = raw.split("?"); const q = new URLSearchParams(qs || "");
  for (const [re, fn] of routes) {
    const m = path.match(re);
    if (m) {
      try { $view().innerHTML = await fn(m.slice(1), q); }
      catch (e) { console.error(e); $view().innerHTML = head("ERRORE", "Qualcosa non ha funzionato") + `<div class="card"><p>${esc(e.message || e)}</p><a class="btn primary" href="#/">Home</a></div>`; }
      markNav(path); const main = document.querySelector(".main"); if (main && !window.__keep) main.scrollTop = 0; window.__keep = false; return;
    }
  }
  $view().innerHTML = notFound();
}
function markNav(path) {
  const map = { "": "home", titoli: "titoli", manuale: "manuale", novita: "novita", aziende: "aziende" };
  const key = map[path.split("/")[1] || ""] || "altro";
  document.querySelectorAll(".mobile-nav a").forEach(a => a.classList.toggle("active", a.dataset.k === key));
}
const refresh = () => { window.__keep = true; return render(); };
window.addEventListener("hashchange", render);

/* ---------- salvataggi form ---------- */
const val = (f, n) => (new FormData(f).get(n) || "").toString().trim();
async function readFileField(form, name, allowed) {
  const file = new FormData(form).get(name);
  if (!file || !file.name) return null;
  if (file.size > MAX_FILE) throw new Error("File troppo grande (max 15 MB).");
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!allowed.includes(ext)) throw new Error("Tipo di file non consentito.");
  if (["pdf", "png", "jpg", "jpeg"].includes(ext) && !(await checkFileSignature(file))) throw new Error("Il contenuto del file non corrisponde alla sua estensione.");
  return { blob: file.slice(0, file.size, file.type || "application/octet-stream"), name: file.name.replace(/[^\w.\- ()àèéìòù]/gi, "_").slice(0, 120), type: file.type };
}
const forms = {
  async titolo(f) {
    const id = f.dataset.id ? +f.dataset.id : null, old = id ? await DB.get("personal", id) : {};
    const r = { ...old, title: val(f, "title"), category: val(f, "category"), issuer: val(f, "issuer"), issue: val(f, "issue"), expiry: val(f, "expiry"), renewal: val(f, "renewal"), notes: val(f, "notes") };
    if (!r.title) throw new Error("Il titolo è obbligatorio.");
    for (const k of ["issue", "expiry", "renewal"]) if (r[k] && !validDate(r[k])) throw new Error("Una delle date non è valida.");
    if (r.issue && r.expiry && r.expiry < r.issue) throw new Error("La scadenza non può precedere il rilascio.");
    const file = await readFileField(f, "file", ["pdf", "jpg", "jpeg", "png"]);
    if (file) { r.file = file.blob; r.fileName = file.name; } else if (f.querySelector("[name=removeFile]")?.checked) { delete r.file; r.fileName = ""; }
    if (!id) r.createdAt = nowIso(); r.updatedAt = nowIso();
    const nid = await DB.put("personal", r); toast("Titolo salvato."); location.hash = "#/titoli/" + (id || nid);
  },
  async review(f) {
    const d = val(f, "date") || todayStr();
    if (!validDate(d)) throw new Error("Data non valida."); if (d > todayStr()) throw new Error("La data di verifica non può essere nel futuro.");
    await DB.put("reviews", { key: f.dataset.id, date: d, note: val(f, "note").slice(0, 500) }); toast("Verifica registrata."); await refresh();
  },
  async azienda(f) {
    const id = f.dataset.id ? +f.dataset.id : null, old = id ? await DB.get("companies", id) : {};
    const r = { ...old, name: val(f, "name"), vat: val(f, "vat"), sector: val(f, "sector"), address: val(f, "address"), contact: val(f, "contact"), phone: val(f, "phone"), email: val(f, "email"), notes: val(f, "notes") };
    if (!r.name) throw new Error("La ragione sociale è obbligatoria."); if (!id) r.createdAt = nowIso();
    const nid = await DB.put("companies", r); toast("Azienda salvata."); location.hash = "#/aziende/" + (id || nid);
  },
  async task(f) {
    const due = val(f, "due"); if (!val(f, "title") || !validDate(due)) throw new Error("Descrizione e data valida sono obbligatorie.");
    await DB.put("tasks", { title: val(f, "title"), companyId: val(f, "companyId") ? +val(f, "companyId") : null, due, priority: val(f, "priority"), status: "Aperta", createdAt: nowIso() }); toast("Attività aggiunta."); await refresh();
  },
  async deadline(f) {
    const due = val(f, "due"); if (!val(f, "title") || !validDate(due)) throw new Error("Descrizione e data valida sono obbligatorie.");
    await DB.put("deadlines", { title: val(f, "title"), companyId: val(f, "companyId") ? +val(f, "companyId") : null, due, category: val(f, "category"), notes: val(f, "notes"), createdAt: nowIso() }); toast("Scadenza registrata."); await refresh();
  },
  async docazienda(f) {
    const cid = +val(f, "companyId"); if (!cid || !val(f, "title")) throw new Error("Azienda e titolo sono obbligatori.");
    const file = await readFileField(f, "file", COMPANY_DOC_EXT); if (!file) throw new Error("Seleziona un file.");
    await DB.put("documents", { companyId: cid, title: val(f, "title"), category: val(f, "category"), file: file.blob, fileName: file.name, at: nowIso() }); toast("Documento caricato."); await refresh();
  },
  async newsnote(f) {
    const n = await DB.get("news", +f.dataset.id); const d = val(f, "deadline"); if (d && !validDate(d)) throw new Error("Data non valida.");
    Object.assign(n, { nature: val(f, "nature"), deadline: d, notes: val(f, "notes") }); await DB.put("news", n); toast("Note salvate.");
  },
  async manualsearch(f) { location.hash = "#/manuale?" + new URLSearchParams({ q: val(f, "q"), prof: val(f, "prof") }); },
  async companysearch(f) { location.hash = "#/aziende?" + new URLSearchParams({ q: val(f, "q") }); },
  async globalsearch(f) { location.hash = "#/cerca?" + new URLSearchParams({ q: val(f, "q") }); },
  async modello(f) {
    const m = MODELS[f.dataset.id]; const d = {}; for (const [n] of m.fields) d[n] = val(f, n).slice(0, 2000);
    for (const [n, , k] of m.fields) if (k === "date" && d[n] && !validDate(d[n])) throw new Error("Una delle date non è valida.");
    const html = renderBlocksHTML(m.build(d));
    document.getElementById("preview").innerHTML = `<div class="card printarea" id="printarea">${html}</div><div class="btnrow noprint"><button class="btn primary" data-print>Stampa / salva PDF</button><button class="btn secondary" data-doc="${esc(f.dataset.id)}">Scarica Word (.doc)</button></div>`;
    window.__lastModel = { title: m.title, html }; document.getElementById("preview").scrollIntoView({ behavior: "smooth" });
  },
};
document.addEventListener("submit", async e => {
  const f = e.target.closest("form[data-form]"); if (!f) return; e.preventDefault();
  try { await forms[f.dataset.form](f); } catch (err) { toast(err.message || String(err), "err"); }
});
document.addEventListener("change", async e => {
  const t = e.target;
  if (t.matches("select[data-nav]")) { const u = new URL(location.href); const p = new URLSearchParams((location.hash.split("?")[1]) || ""); t.value ? p.set(t.dataset.nav, t.value) : p.delete(t.dataset.nav); location.hash = location.hash.split("?")[0] + (p.toString() ? "?" + p : ""); }
  if (t.matches("[data-restore]")) { const file = t.files[0]; if (file) await restoreBackup(file); t.value = ""; }
  if (t.matches("[data-proxy]")) { await DB.setMeta("useProxy", t.checked); toast(t.checked ? "Inoltro pubblico attivo." : "Inoltro pubblico disattivato."); }
});

/* ---------- click ---------- */
async function openStored(store, id) {
  const r = await DB.get(store, +id); if (!r || !r.file) return toast("File non trovato.", "err");
  const url = URL.createObjectURL(r.file); window.open(url, "_blank"); setTimeout(() => URL.revokeObjectURL(url), 120000);
}
document.addEventListener("click", async e => {
  const el = e.target.closest("[data-open],[data-del],[data-toggle],[data-taskdone],[data-sync],[data-markall],[data-read],[data-unreview],[data-backup],[data-ics],[data-notif],[data-persist],[data-wipe],[data-print],[data-doc]");
  if (!el) return;
  try {
    const d = el.dataset;
    if (d.open !== undefined) { e.preventDefault(); const [s, id] = d.open.split(":"); await openStored(s, id); }
    else if (d.del !== undefined) {
      const [s, id, back] = d.del.split(":"); if (!confirm("Eliminare definitivamente?")) return;
      if (s === "companies") for (const st of ["tasks", "deadlines", "documents"]) for (const r of await DB.all(st)) if (r.companyId === +id) await DB.del(st, r.id);
      await DB.del(s, +id); toast("Eliminato."); if (location.hash === back) await refresh(); else location.hash = back;
    }
    else if (d.toggle !== undefined) { const [s, id, f] = d.toggle.split(":"); const r = await DB.get(s, +id); r[f] = !r[f]; await DB.put(s, r); await keepScroll(refresh); }
    else if (d.taskdone !== undefined) { const t = await DB.get("tasks", +d.taskdone); t.status = t.status === "Aperta" ? "Completata" : "Aperta"; t.doneAt = t.status === "Completata" ? nowIso() : ""; await DB.put("tasks", t); await refresh(); }
    else if (d.read !== undefined) { const n = await DB.get("news", +d.read); if (n && !n.read) { n.read = true; await DB.put("news", n); } }
    else if (d.markall !== undefined) { for (const n of await DB.all("news")) if (!n.read) { n.read = true; await DB.put("news", n); } await refresh(); }
    else if (d.unreview !== undefined) { await DB.del("reviews", d.unreview); toast("Verifica annullata."); await refresh(); }
    else if (d.sync !== undefined) await runSync(el);
    else if (d.backup !== undefined) await exportBackup();
    else if (d.ics !== undefined) await exportICS();
    else if (d.notif !== undefined) await enableNotifications();
    else if (d.persist !== undefined) { const ok = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; toast(ok ? "Conservazione protetta attiva." : "Il sistema non l'ha concessa: installa l'app nella Home e fai backup.", ok ? "ok" : "err"); await refresh(); }
    else if (d.wipe !== undefined) { if (!confirm("Cancellare TUTTI i dati dal telefono? Non si può annullare.")) return; if (!confirm("Sei sicuro? Hai fatto un backup?")) return; for (const s of STORES) await DB.clear(s); toast("Dati cancellati."); location.hash = "#/"; }
    else if (d.print !== undefined) window.print();
    else if (d.doc !== undefined) { const m = window.__lastModel; if (m) await saveOrShareFile(modelToDoc(m.title, m.html), `${d.doc}-${todayStr()}.doc`); }
  } catch (err) { toast(err.message || String(err), "err"); }
});

/* ---------- sincronizzazione ---------- */
let syncing = false;
async function runSync(btn) {
  if (syncing) return; syncing = true; const label = btn ? btn.textContent : ""; if (btn) btn.disabled = true;
  try {
    if (!navigator.onLine) throw new Error("Nessuna connessione.");
    const r = await syncAll(CFG, name => { if (btn) btn.textContent = "Leggo: " + name.slice(0, 22) + "…"; });
    toast(`Controllo finito: ${r.added} nuove, ${r.ok} fonti lette, ${r.failed} non raggiungibili.`, r.ok ? "ok" : "err");
  } catch (e) { toast(e.message, "err"); }
  finally { syncing = false; if (btn) { btn.disabled = false; btn.textContent = label; } if (location.hash.startsWith("#/novita")) await refresh(); }
}
async function autoSync() {
  const last = await DB.getMeta("lastSync");
  if (navigator.onLine && (!last || Date.now() - new Date(last).getTime() > 6 * 3600 * 1000)) runSync(null);
}

/* ---------- backup ---------- */
async function exportBackup() {
  const data = { app: "ProManager-iPhone", version: 1, exportedAt: nowIso(), stores: {} };
  for (const s of STORES) {
    const rows = await DB.all(s); data.stores[s] = [];
    for (const r of rows) { const c = { ...r }; if (c.file instanceof Blob) { c.file = { __b64: await blobToB64(c.file), type: c.file.type }; } data.stores[s].push(c); }
  }
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const res = await saveOrShareFile(blob, `ProManager-backup-${todayStr()}.json`);
  if (res !== "annullato") { await DB.setMeta("lastBackup", nowIso()); toast("Backup pronto: salvalo nell'app File."); await refresh(); }
}
async function restoreBackup(file) {
  let data; try { data = JSON.parse(await file.text()); } catch { throw new Error("File non valido."); }
  if (!data || data.app !== "ProManager-iPhone" || !data.stores) throw new Error("Non è un backup di ProManager.");
  if (!confirm("Il ripristino SOSTITUISCE tutti i dati attuali con quelli del file. Continuare?")) return;
  for (const s of STORES) {
    await DB.clear(s);
    for (const r of data.stores[s] || []) { const c = { ...r }; if (c.file && c.file.__b64 !== undefined) c.file = b64ToBlob(c.file.__b64, c.file.type); await DB.put(s, c); }
  }
  toast("Dati ripristinati."); location.hash = "#/"; await render();
}

/* ---------- calendario (.ics) ---------- */
const icsEsc = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsFold = l => { const out = []; let s = l; while (s.length > 74) { out.push(s.slice(0, 74)); s = " " + s.slice(74); } out.push(s); return out.join("\r\n"); };
async function exportICS() {
  const [tasks, dls, pers, cs] = await Promise.all([DB.all("tasks"), DB.all("deadlines"), DB.all("personal"), DB.all("companies")]);
  const ev = [];
  tasks.filter(t => t.status === "Aperta").forEach(t => ev.push([`task-${t.id}`, t.due, "Attività: " + t.title, compName(cs, t.companyId)]));
  dls.forEach(d => ev.push([`dl-${d.id}`, d.due, "Scadenza: " + d.title, compName(cs, d.companyId) + " · " + d.category]));
  pers.forEach(p => { if (p.expiry) ev.push([`pe-${p.id}`, p.expiry, "Scade titolo: " + p.title, p.category]); if (p.renewal) ev.push([`pr-${p.id}`, p.renewal, "Rinnovo titolo: " + p.title, p.category]); });
  if (!ev.length) return toast("Non ci sono date da esportare.", "err");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ProManager//IT", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const [id, date, title, desc] of ev) {
    const d0 = date.replace(/-/g, ""), nx = new Date(parseISO(date).getTime() + 86400000), d1 = isoDate(nx).replace(/-/g, "");
    L.push("BEGIN:VEVENT", `UID:pm-${id}@promanager.local`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d0}`, `DTEND;VALUE=DATE:${d1}`, `SUMMARY:${icsEsc(title)}`, `DESCRIPTION:${icsEsc(desc)}`);
    for (const [trig, txt] of [["-P6DT15H", "Tra 7 giorni"], ["-PT15H", "Domani"], ["PT9H", "Oggi"]]) L.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(txt + ": " + title)}`, `TRIGGER:${trig}`, "END:VALARM");
    L.push("END:VEVENT");
  }
  L.push("END:VCALENDAR");
  await saveOrShareFile(new Blob([L.map(icsFold).join("\r\n") + "\r\n"], { type: "text/calendar" }), `ProManager-scadenze-${todayStr()}.ics`);
  toast(`${ev.length} date esportate: aprile il file per aggiungerle al Calendario.`);
}

/* ---------- avvisi all'apertura ---------- */
async function enableNotifications() {
  if (!("Notification" in window)) return toast("Notifiche non supportate su questo browser.", "err");
  const p = await Notification.requestPermission(); toast(p === "granted" ? "Avvisi attivati." : "Permesso non concesso.", p === "granted" ? "ok" : "err"); await refresh();
}
async function notifyDue() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  if ((await DB.getMeta("lastNotify")) === todayStr()) return;
  const t = todayStr(), items = (await agendaItems()).filter(i => daysBetween(t, i.date) <= 7 && (i.date >= t || i.personal));
  if (!items.length) return; await DB.setMeta("lastNotify", t);
  const body = items.slice(0, 4).map(i => `${fmtDate(i.date)} ${i.title}`).join("\n");
  try { const reg = await navigator.serviceWorker.getRegistration(); reg ? reg.showNotification("ProManager: scadenze vicine", { body, icon: "icons/icon-192.png" }) : new Notification("ProManager: scadenze vicine", { body }); } catch { }
}

/* ---------- avvio ---------- */
async function boot() {
  try {
    if (window.__INLINE) { MANUAL = window.__INLINE.manual; CFG = window.__INLINE.sources; }
    else [MANUAL, CFG] = await Promise.all([fetch("data/manual.json").then(r => r.json()), fetch("data/sources.json").then(r => r.json())]);
  } catch (e) { {  $view().innerHTML = `<div class="card"><h2>Impossibile caricare i dati del manuale</h2><p>${esc(e.message)}</p></div>`; return; } }
  CFG = { sources: CFG.sources, manual: CFG.manual, professionKeywords: CFG.professionKeywords, obligationWords: CFG.obligationWords, eventWords: CFG.eventWords };
  try { await openDB(); } catch (e) { $view().innerHTML = `<div class="card"><h2>Archivio locale non disponibile</h2><p>Il browser non permette di salvare i dati (navigazione privata?). ${esc(e.message || "")}</p></div>`; return; }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  await render(); autoSync(); notifyDue();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1") && !window.__INLINE) navigator.serviceWorker.register("sw.js").catch(() => { });
}
boot();
