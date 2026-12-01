"""Inline everything into one self-contained page: dist/index.html"""
import re, pathlib
R = pathlib.Path(__file__).parent
t = (R / 'academy.src.html').read_text(encoding='utf-8')
three = (R / 'vendor/three.min.js').read_text(encoding='utf-8')
three = re.sub(r'^console\.warn\([^;]*?\),', 'void 0,', three, count=1)
lic = '/* three.js r158 · MIT License · Copyright © 2010-2023 three.js authors */\n'
parts = {'/*STYLE*/': 'style3d.css', '/*ASTYLE*/': 'academy.css', '/*WSTYLE*/': 'workspace.css', '/*ENGINE*/': 'engine.js', '/*SCENE*/': 'scene3d.js', '/*APP*/': 'app3d.js', '/*CURR*/': 'curriculum.js', '/*ACADEMY*/': 'academy.js', '/*TOOLS*/': 'tools.js', '/*ARDUINO*/': 'arduino.js', '/*SKETCHES*/': 'sketches.js', '/*STUDIO*/': 'studio.js'}
for k, f in parts.items():
    src = (R / f).read_text(encoding='utf-8').replace('</script', '<\\/script')
    t = t.replace(k, src, 1)
t = t.replace('/*THREE*/', lic + three, 1)
import base64
t = t.replace('/*FONT*/', base64.b64encode((R / 'fonts/roboto.woff').read_bytes()).decode(), 1)
(R / 'dist').mkdir(exist_ok=True)
(R / 'dist/index.html').write_text(t, encoding='utf-8')
print('built', round(len(t.encode()) / 1024), 'KB')
