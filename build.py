"""Build index.html from page.html and the adjacent JS, CSS and hero media."""
from base64 import b64encode
import json
from pathlib import Path

root = Path(__file__).resolve().parent
def read(path):
    return (root / path).read_text(encoding='utf8')

html = read('page.html')
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n'+read('style.css')+'\n</style>')
for name in ['partners', 'contact', 'entry', 'carry', 'trail', 'icon']:
    path, mime = ('assets/e.svg', 'svg+xml') if name=='icon' else ('assets/hero-'+name+'.webp','webp')
    data = b64encode((root/path).read_bytes()).decode()
    html = html.replace(path, 'data:image/'+mime+';base64,'+data)

# The entry module has no blocking imports. Point clouds and curves stay lazy.
js = read('main.js').split('\n', 1)[1]
comparison = read('assets/results.js').split('\n', 1)[1].replace('export function', 'function')
chapters = json.dumps(json.loads(read('assets/chapters.json')),separators=(',',':'))
comparison = comparison.replace("fetch('assets/chapters.json').then(r=>r.json())", 'Promise.resolve('+chapters+')')
html = html.replace('<script type="module" src="main.js"></script>', '')
html = html.replace('</body>', '<script type="module">\n'+comparison+js+'\n</script>\n</body>')
(root/'index.html').write_text(html, encoding='utf8')
