const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => isoDate(new Date());
const parseISO = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDate(parseISO(s)) === s;
const fmtDate = s => (s && validDate(s)) ? s.split("-").reverse().join("/") : "";
const safeUrl = u => { try { const x = new URL(u); return (x.protocol === "http:" || x.protocol === "https:") ? x.href : ""; } catch { return ""; } };
const RENEWAL_WARNING_DAYS = 90;   // soglia operativa dell'app, NON un termine di legge
const REVIEW_STALE_DAYS = 180;     // idem

function personalStatus(r, today = todayStr()) {
  const exp = r.expiry || "", ren = r.renewal || "";
  if (!exp && !ren) return { key: "senza", label: "Senza scadenza", css: "" };
  if (exp && exp < today) return { key: "scaduto", label: "Scaduto", css: "red", days: daysBetween(today, exp) };
  const nearest = [exp, ren].filter(Boolean).sort()[0];
  const days = daysBetween(today, nearest);
  if (days <= RENEWAL_WARNING_DAYS) return { key: "da_rinnovare", label: days >= 0 ? "Da rinnovare" : "Rinnovo in ritardo", css: "amber", days };
  return { key: "con_scadenza", label: "Con scadenza", css: "green", days };
}
function reviewView(row, today = todayStr()) {
  if (!row) return { key: "mai", label: "Non ancora verificata da te", css: "amber" };
  const days = daysBetween(row.date, today);
  if (days > REVIEW_STALE_DAYS) return { key: "vecchia", label: `Da ricontrollare (verificata ${days} giorni fa)`, css: "amber", date: row.date, note: row.note };
  return { key: "ok", label: "Verificata da te", css: "green", date: row.date, note: row.note };
}
// controllo del tipo reale del file (non basta l'estensione)
async function checkFileSignature(file) {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const starts = (...b) => b.every((x, i) => head[i] === x);
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (ext === "pdf") return starts(0x25, 0x50, 0x44, 0x46);
  if (ext === "png") return starts(0x89, 0x50, 0x4e, 0x47);
  if (ext === "jpg" || ext === "jpeg") return starts(0xff, 0xd8, 0xff);
  return false;
}
const MAX_FILE = 15 * 1024 * 1024;
function blobToB64(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] || ""); r.onerror = rej; r.readAsDataURL(blob); }); }
function b64ToBlob(b64, type) { const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type }); }
function toast(msg, kind = "ok") {
  let box = document.getElementById("toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
  const t = document.createElement("div"); t.className = "toast " + kind; t.textContent = msg; box.appendChild(t);
  setTimeout(() => t.remove(), 4200);
}
async function saveOrShareFile(blob, name) {
  try {
    const f = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return "condiviso"; }
  } catch (e) { if (e && e.name === "AbortError") return "annullato"; }
  const url = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return "scaricato";
}
