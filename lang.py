"""
Перевод сайта при сборке. Исходники остаются русскими, а build.py с помощью этого файла
подставляет фразы из lang/en.tsv и собирает отдельную английскую страницу en/index.html.

lang/en.tsv: «русская фраза <TAB> английская». Если одна и та же фраза в разных файлах
переводится по-разному, перед ней пишется имя файла: «zoo.js|Кошка <TAB> Cat».
Посмотреть, чего не хватает:  python lang.py
"""
import re, pathlib

ROOT = pathlib.Path(__file__).parent
CYR = re.compile('[А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]')

def literals(src):
    """Границы строк, кусков шаблонов и регулярных выражений в коде: (начало, конец, вид). Комментарии не в счёт."""
    out, n, prev, stack, i = [], len(src), '', [], 0
    def template(i):
        s = i
        while i < n:
            if src[i] == '\\': i += 2; continue
            if src[i] == '`': out.append((s, i, '`')); return i + 1, False
            if src.startswith('${', i): out.append((s, i, '`')); return i + 2, True
            i += 1
        raise ValueError('шаблон не закрыт')
    while i < n:
        c = src[i]
        if src.startswith('//', i): i = src.find('\n', i); i = n if i < 0 else i; continue
        if src.startswith('/*', i): i = src.index('*/', i + 2) + 2; continue
        if c in '\'"':
            s = i = i + 1
            while src[i] != c: i += 2 if src[i] == '\\' else 1
            out.append((s, i, c)); i += 1; prev = 'x'; continue
        if c == '`':
            i, opened = template(i + 1); prev = 'x'
            if opened: stack.append(0); prev = '{'
            continue
        if c == '/' and (not prev or prev[-1] in '=(,:;!&|?{}[+-*%~^<>' or re.search(r'(return|typeof|case|of)$', prev)):
            i += 1; cls = False; s = i
            while src[i] != '/' or cls:
                if src[i] == '\\': i += 1
                elif src[i] == '[': cls = True
                elif src[i] == ']': cls = False
                i += 1
            out.append((s, i, '/')); i += 1; prev = 'x'; continue
        if stack:
            if c == '{': stack[-1] += 1
            elif c == '}':
                if stack[-1] == 0:
                    stack.pop(); i, opened = template(i + 1); prev = 'x'
                    if opened: stack.append(0); prev = '{'
                    continue
                stack[-1] -= 1
        if not c.isspace(): prev = (prev + c)[-8:]
        i += 1
    return out

PIECE = re.compile(r'[^<>"\n]+')   # кусок текста между тегами и кавычками
def pieces(text):
    for m in PIECE.finditer(text):
        t = m.group(0).strip()
        if CYR.search(t): yield m.start() + m.group(0).index(t), t

GLSL = re.compile(r'gl_FragColor|void main|vec[234][\s(]|#include|uniform |diffuseColor|smoothstep\(')  # шейдеры: там кириллица только в пояснениях
KEY = re.compile(r"e\.key === '$")                        # клавиши русской раскладки остаются как есть
# кавычки и десятичные запятые: 38–39,2 °C -> 38–39.2 °C
quotes = lambda t: re.sub(r'(\d),(\d+ °C)', r'\1.\2', t.replace('«', '“').replace('»', '”'))

def load(path):
    d = {}
    for k, line in enumerate((ROOT / path).read_text(encoding='utf-8').splitlines(), 1):
        if not line or line.startswith('#'): continue
        a, b = line.split('\t'); assert not set(b) & set('\'"`\\') and '${' not in b, f'{path}:{k}: в переводе нельзя прямые кавычки'
        d[a] = b
    return d

def swap(text, name, words, lost):
    out, at = [], 0
    for p, t in pieces(text):
        r = words.get(f'{name}|{t}', words.get(t))
        if r is None: lost.append((name, t)); continue
        out += [text[at:p], r]; at = p + len(t)
    return ''.join(out) + text[at:]

def translate_js(code, name, words, lost):
    out, at = [], 0
    for s, e, kind in literals(code):
        t = code[s:e]
        if kind == '/':  # после перевода такое выражение перестанет находить русские слова
            assert t == 'ё' or not CYR.search(t), f'{name}: русские буквы в регулярном выражении /{t}/'
            continue
        if GLSL.search(t) or KEY.search(code[max(0, s - 20):s]): continue
        r = quotes(swap(t, name, words, lost))
        if r != t: out += [code[at:s], r]; at = e
    return ''.join(out) + code[at:]

def translate_html(page, words, lost):
    parts = re.split(r'(<!--.*?-->)', page, flags=re.S)
    return ''.join(p if p.startswith('<!--') else quotes(swap(p, 'page.html', words, lost)) for p in parts)

def translate_css(css, words, lost):
    # только надписи из content: '…'
    return re.sub(r"(content: ')([^']*)'", lambda m: m.group(1) + quotes(swap(m.group(2), 'style.css', words, lost)) + "'", css)

# То, чего нет среди фраз: адреса страниц, ссылка на другой язык, правила языка.
SITE = 'https://gulzattazibaeva-hash.github.io/human-body-3d/'
PAGE = [('<html lang="ru">', '<html lang="en">'), (f'property="og:url" content="{SITE}"', f'property="og:url" content="{SITE}en/"'),
        (f'href="en/index.html" data-web="{SITE}en/" lang="en" hreflang="en"', 'href="../index.html" lang="ru" hreflang="ru"'),
        ('English version', 'Русская версия'), ('>EN</a>', '>RU</a>'), ('href="app/', 'href="../app/')]
CODE = {'age.js': [('if (d === 1 && h !== 11)', 'if (n === 1)')]}  # 21 год, но 21 years

def english():
    """Функции перевода для build.py: код, страница, стили. Непереведённая фраза останавливает сборку."""
    words, lost = load('lang/en.tsv'), []
    def put(text, pairs):
        for a, b in pairs:
            assert a in text, f'lang.py: не найдено «{a}»'
            text = text.replace(a, b)
        return text
    def done(text):
        assert not lost, f'нет перевода в lang/en.tsv: {lost[:5]}'
        return text
    return (lambda code, name: done(translate_js(put(code, CODE.get(name, [])), name, words, lost)),
            lambda page: done(put(translate_html(page, words, lost), PAGE)),
            lambda css: done(translate_css(css, words, lost)))

if __name__ == '__main__':
    words, lost = load('lang/en.tsv') if (ROOT / 'lang/en.tsv').exists() else {}, []
    for f in sorted((ROOT / 'js').glob('*.js')): translate_js(f.read_text(encoding='utf-8'), f.name, words, lost)
    translate_html((ROOT / 'src/page.html').read_text(encoding='utf-8'), words, lost)
    translate_css((ROOT / 'css/style.css').read_text(encoding='utf-8'), words, lost)
    miss = dict.fromkeys(t for _, t in lost)
    print('фраз в словаре:', len(words), '— без перевода:', len(miss))
    for t in list(miss)[:20]: print('  ', t)
