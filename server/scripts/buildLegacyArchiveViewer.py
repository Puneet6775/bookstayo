"""Create a script-free offline reading copy; original responses remain untouched."""
import hashlib, html, json, sys
from pathlib import Path

base = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[2] / 'migration-data/bookstayo-2026-11-30'
pages = json.loads((base / 'structured-pages.json').read_text())
manifest = json.loads((base / 'website-manifest.json').read_text())
assets = {a['url']: a for a in manifest['assets']}
out = base / 'offline'
out.mkdir(exist_ok=True)
esc = lambda value: html.escape(str(value), quote=True)
def document(title, body):
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src \'self\' data:; media-src \'self\'; style-src \'unsafe-inline\'"><title>'+esc(title)+'</title><style>body{font:17px system-ui;max-width:1100px;margin:32px auto;padding:20px;color:#17252a}pre{white-space:pre-wrap;font:inherit}img,video{max-width:320px;max-height:240px;margin:8px}a{color:#075b87}li{margin:12px 0}</style></head><body>'+body+'</body></html>'
links = []
for page in pages:
    name = hashlib.sha256(page['url'].encode()).hexdigest()[:16]+'.html'
    title = next((h['text'] for h in page.get('headings', []) if h['tag']=='h1'), page['title'])
    body = '<a href="../index.html">Archive index</a><h1>'+esc(title)+'</h1><p>Source: '+esc(page['url'])+'</p><pre>'+esc(page.get('allText') or page.get('text', ''))+'</pre>'
    seen = set()
    for item in page.get('images', []):
        asset = assets.get(item['url'])
        if not asset or asset['file'] in seen: continue
        seen.add(asset['file'])
        body += '<a href="../'+esc(asset['file'])+'"><img loading="lazy" src="../'+esc(asset['file'])+'" alt="'+esc(item.get('alt',''))+'"></a>'
    (out / name).write_text(document(title, body))
    links.append((page.get('kind','page'), title, name))
body = '<h1>BookStayo offline capture</h1><p>Captured 30 November 2026. This reading copy uses local images and no website scripts. Original HTML, API exports, media, and migration reports are retained alongside it. Customer/order exports are private: keep this entire folder access restricted.</p><p><a href="capture-report.md">Capture report</a></p><ul>'
body += ''.join('<li>'+esc(kind)+' — <a href="offline/'+name+'">'+esc(title)+'</a></li>' for kind,title,name in sorted(links))+'</ul><h2>Captured videos</h2>'
body += ''.join('<video controls preload="metadata" src="'+esc(a['file'])+'"></video>' for a in manifest['assets'] if a['type'].startswith('video/'))
(base / 'index.html').write_text(document('BookStayo offline capture', body))
print('Created offline index and '+str(len(pages))+' reading pages.')
