"""Crea ProManager-iPhone-singolo.html: tutta l'app in un solo file (senza service worker)."""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / "index.html").read_text(encoding="utf-8")
css = (root / "style.css").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>{css}</style>")
html = html.replace('<link rel="manifest" href="manifest.webmanifest">', "")
inline = {"manual": json.loads((root / "data/manual.json").read_text(encoding="utf-8")),
          "sources": json.loads((root / "data/sources.json").read_text(encoding="utf-8"))}
data = "<script>window.__INLINE=" + json.dumps(inline, ensure_ascii=False).replace("</", "<\\/") + ";</script>"
scripts = ""
for name in ["util.js", "db.js", "news.js", "models.js", "app.js", "main.js"]:
    scripts += "<script>" + (root / name).read_text(encoding="utf-8").replace("</script", "<\\/script") + "</script>"
import re
html = re.sub(r'<script src="util.js"></script>.*?<script src="main.js"></script>', lambda m: data + scripts, html, flags=re.S)
(root / "ProManager-iPhone-singolo.html").write_text(html, encoding="utf-8")
print(len(html))
