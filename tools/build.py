# Builds index.html: src/page.tpl.html with /*CORE*/ = src/core.js, /*SOUND*/ = src/sound.inc and /*ASSETS*/ = assets/* as data URIs.
# Also artifact.html: the same page without the html/head/body skeleton, for a claude.ai artifact.
import os, base64, json, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(R, 'assets')
assets = {}
for f in sorted(os.listdir(A)):
    k, ext = os.path.splitext(f)
    mime = {'.webp': 'image/webp', '.png': 'image/png'}[ext]
    assets[k] = 'data:%s;base64,%s' % (mime, base64.b64encode(open(os.path.join(A, f), 'rb').read()).decode())
t = open(os.path.join(R, 'src', 'page.tpl.html')).read()
core = open(os.path.join(R, 'src', 'core.js')).read()
core = core.replace("if (typeof module !== 'undefined')", "if (typeof module !== 'undefined' && module.exports)")
t = t.replace('/*ASSETS*/', 'const ASSETS = ' + json.dumps(assets) + ';')
t = t.replace('/*SOUND*/', open(os.path.join(R, 'src', 'sound.inc')).read())
t = t.replace('/*CORE*/', core)
open(os.path.join(R, 'index.html'), 'w').write(t)
print('built index.html', len(t))
a = re.sub(r'<!doctype html>\s*<html lang="en">\s*<head>\s*<meta charset="utf-8">\s*<meta name="viewport"[^>]*>\s*', '', t)
a = a.replace('</head>\n<body>\n', '\n').replace('</body>\n</html>\n', '')
open(os.path.join(R, 'artifact.html'), 'w').write(a)
print('built artifact.html', len(a))
