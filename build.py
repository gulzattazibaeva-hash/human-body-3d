"""
Сборка автономного index.html (открывается двойным щелчком, без сервера и без интернета).

Почему так: Chrome не разрешает странице, открытой как файл (file://), загружать
соседние JS-модули. Поэтому весь код (Three.js, наши модули, стили) встраивается
прямо в index.html: модули передаются через importmap в виде data:-адресов.

Английская страница en/index.html собирается так же, фразы берутся из lang/en.tsv (см. lang.py).

Исходники для редактирования: src/page.html, css/style.css, js/*.js, vendor/three/*.js
После правок запустите:  python build.py
"""
import re, pathlib, urllib.parse
import lang

ROOT = pathlib.Path(__file__).parent

# Код остаётся обычным текстом, заменяются только знаки, которые портят адрес или страницу.
# В base64 он сжимался бы при скачивании в полтора раза хуже.
def data_url(text: str) -> str:
    code = re.sub(r'[%#"\\\x00-\x1f\x7f]|<(?=[/!])', lambda m: '%%%02X' % ord(m.group(0)), text)
    assert urllib.parse.unquote(code) == text
    return 'data:text/javascript;charset=utf-8,' + code

def read(p): return (ROOT / p).read_text(encoding='utf-8')

def local_imports(code: str) -> str:
    # './geometry.js' -> 'hb/geometry.js' (имя из importmap)
    return re.sub(r"from '\./([\w-]+\.js)'", r"from 'hb/\1'", code)

# Прозрачный и непрозрачный вариант материала — один и тот же шейдер: видеокарте
# не нужно готовить его дважды, и при включении слоёв нет задержки.
OPAQUE = 'opaque: material.transparent === false && material.blending === NormalBlending,'
three = read('vendor/three/three.module.js')
assert three.count(OPAQUE) == 1, 'three.js изменился: проверьте OPAQUE'
three = three.replace(OPAQUE, 'opaque: false,')
imports = {
    'three': data_url(three),
    'three/addons/controls/OrbitControls.js': data_url(read('vendor/three/OrbitControls.js')),
    'three/addons/utils/BufferGeometryUtils.js': data_url(read('vendor/three/BufferGeometryUtils.js')),
}
MODULES = ['geometry.js', 'data.js', 'face.js', 'fit.js', 'sculpt.js', 'woman.js', 'look.js', 'perf.js', 'sound.js', 'meshpack.js', 'heartmesh.js', 'heart.js', 'organmesh.js', 'organs.js', 'body.js', 'quiz.js', 'age.js', 'diseases.js', 'training.js', 'jobs.js', 'regalia.js', 'gear.js', 'effects.js', 'air.js', 'pose.js', 'early.js', 'iphone.js', 'moves.js', 'music.js', 'dances.js', 'extra.js', 'heroes.js', 'share.js', 'footballers.js', 'football.js', 'lab.js', 'settings.js', 'petpose.js', 'cat.js', 'dog.js', 'specs.js', 'petmoves.js', 'petfx.js', 'petstage.js', 'petmind.js', 'pettalk.js', 'zoo.js', 'game.js', 'tour.js', 'apart.js', 'numbers.js']

def build(out, js=lambda code, name: code, html=lambda page: page, style=lambda css: css):
    """Собирает страницу в файл out; js, html и style — перевод (для русской страницы их нет)."""
    for name in MODULES:
        imports['hb/' + name] = data_url(local_imports(js(read('js/' + name), name)))
    importmap = '{\n  "imports": {\n' + ',\n'.join(f'    "{k}": "{v}"' for k, v in imports.items()) + '\n  }\n}'
    main = local_imports(js(read('js/main.js'), 'main.js')).replace('</script', '<\\/script')
    page = html(read('src/page.html'))
    page = re.sub(r'<link rel="stylesheet" href="css/style.css" />', lambda m: f'<style>\n{style(css)}\n</style>', page)
    page = re.sub(r'<script type="importmap">.*?</script>', lambda m: f'<script type="importmap">\n{importmap}\n</script>', page, flags=re.S)
    page = page.replace('<script type="module" src="js/main.js"></script>', f'<script type="module">\n{main}\n</script>')
    assert 'src="js/main.js"' not in page and 'css/style.css' not in page, 'шаблон не распознан'
    (ROOT / out).parent.mkdir(exist_ok=True)
    (ROOT / out).write_text(page, encoding='utf-8', newline='\n')
    print(out, 'собран:', round(len(page.encode('utf-8')) / 1024 / 1024, 2), 'МБ')

css = read('css/style.css')
build('index.html')
build('en/index.html', *lang.english())
# по этому файлу страница, открытая двойным щелчком, узнаёт, что английская версия лежит рядом
(ROOT / 'en/here.js').write_text('// см. «другой язык» в js/main.js\n', encoding='utf-8', newline='\n')


# ---------------------------------------------------------------------------
#  Вариант для публикации по ссылке (claude.ai Artifact): dist/artifact.html
#  Three.js берётся с разрешённого CDN (jsDelivr), а весь наш код собран в один
#  встроенный модуль: каждый файл обёрнут в функцию, чтобы имена не конфликтовали.
# ---------------------------------------------------------------------------
CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/'
order = ['geometry', 'data', 'face', 'fit', 'sculpt', 'woman', 'look', 'perf', 'sound', 'meshpack', 'heartmesh', 'heart', 'organmesh', 'organs', 'body', 'quiz', 'age', 'diseases', 'training', 'jobs', 'regalia', 'gear', 'effects', 'air', 'pose', 'early', 'iphone', 'moves', 'music', 'dances', 'extra', 'heroes', 'share', 'footballers', 'football', 'lab', 'settings', 'petpose', 'cat', 'dog', 'specs', 'petmoves', 'petfx', 'petstage', 'petmind', 'pettalk', 'zoo', 'game', 'tour', 'apart', 'numbers', 'main']
three_named = {}            # источник -> набор имён
blocks = []
for name in order:
    code = read(f'js/{name}.js')
    # импорты из three
    for m in re.finditer(r"import\s*\{([^}]*)\}\s*from\s*'(three/addons/[^']+)';", code):
        three_named.setdefault(m.group(2), set()).update(n.strip() for n in m.group(1).split(',') if n.strip())
    code = re.sub(r"import\s*\*\s*as\s+THREE\s+from\s*'three';\n?", '', code)
    code = re.sub(r"import\s*\{[^}]*\}\s*from\s*'three/addons/[^']+';\n?", '', code)
    # локальные импорты -> деструктуризация из уже собранных модулей
    def repl(m):
        names = [n.strip() for n in m.group(1).split(',') if n.strip()]
        return f"const {{ {', '.join(names)} }} = __m_{m.group(2)};\n"
    code = re.sub(r"import\s*\{([^}]*)\}\s*from\s*'\./(\w+)\.js';\n?", repl, code)
    exports = re.findall(r'^export\s+(?:function|const|let|class)\s+(\w+)', code, flags=re.M)
    code = re.sub(r'^export\s+', '', code, flags=re.M)
    blocks.append(f"const __m_{name} = (() => {{\n{code}\nreturn {{ {', '.join(exports)} }};\n}})();")

head_imports = ["import * as THREE from 'three';"]
for src, names in three_named.items():
    head_imports.append(f"import {{ {', '.join(sorted(names))} }} from '{src}';")
bundle = '\n'.join(head_imports) + '\n\n' + '\n\n'.join(blocks)
bundle = bundle.replace('</script', '<\\/script')
assert "from './" not in bundle

art_map = '{ "imports": { "three": "' + CDN + 'build/three.module.js", "three/addons/": "' + CDN + 'examples/jsm/" } }'
src = read('src/page.html')
body_html = re.search(r'<body>(.*)</body>', src, flags=re.S).group(1)
body_html = body_html.replace('<script type="module" src="js/main.js"></script>', '')
body_html = re.sub(r'\n *<a class="to-lang".*?</a>', '', body_html)  # здесь страница одна, переключать не на что
body_html = re.sub(r'\n *<nav class="more-games".*?</nav>', '', body_html, flags=re.S)  # и папки app с играми рядом нет
fonts = re.search(r'<link href="https://fonts.googleapis.com[^>]*>', src).group(0)
artifact = f'''<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Human Body Lab</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="Интерактивная 3D-энциклопедия анатомии человека">
{fonts}
<style>
{css}
</style>
<script type="importmap">{art_map}</script>
</head>
<body>
{body_html}
<script type="module">
{bundle}
</script>
</body>
</html>
'''
(ROOT / 'dist').mkdir(exist_ok=True)
(ROOT / 'dist' / 'artifact.html').write_text(artifact, encoding='utf-8', newline='\n')
print('dist/artifact.html собран:', round(len(artifact.encode('utf-8')) / 1024, 0), 'КБ')
