"""
Construit le site guide des TP Web Services à partir de guide.html (le texte) et du dépôt (le code).

    python build.py                      -> écrit ../index.html (à ouvrir dans un navigateur, même hors ligne)
    python build.py --artifact chemin    -> écrit aussi la version « page seule » pour une publication en ligne

Le code affiché sur le site est lu directement dans les projets du dépôt web-services-uasz :
si vous modifiez un projet, relancez ce script et le site est à jour.
"""
import html
import io
import math
import os
import random
import re
import shutil
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(ICI)            # docs/
DEPOT = os.path.dirname(SITE)          # web-services-uasz/

# Les parties du guide : chaque <section class="step"> porte data-part="..."
PARTS = {
    "cours":   ("Le cours",          "Connecter un frontend à un backend", "blue"),
    "xmlrpc":  ("TP 1",              "XML-RPC · client React",            "orange"),
    "jsonrpc": ("TP 2",              "JSON-RPC · client Vue",             "blue"),
    "grpc":    ("TP 3 · notre exposé", "gRPC · client Angular",           "green"),
    "soap":    ("TP 4 · pas à pas", "SOAP · client Svelte, tout le code expliqué", "violet"),
    "rest":    ("TP 5 · pas à pas", "REST · client Solid, tout le code expliqué", "red"),
}

# Captures : nom dans le site -> fichier source dans le dépôt (converti en JPEG si Pillow est installé)
CAPTURES = {
    "grpc-annuaire.jpg": "03-grpc/expose/figures/annuaire.png",
    "grpc-dialogue.jpg": "03-grpc/expose/figures/dialogue.png",
    "grpc-laboratoire.jpg": "03-grpc/expose/figures/laboratoire.png",
    "grpc-not-found.jpg": "03-grpc/expose/figures/not-found.png",
}


# ---------------------------------------------------------------------------
# Coloration syntaxique (sans dépendance)
# ---------------------------------------------------------------------------
def esc(t):
    return html.escape(t, quote=False)


def span(cls, text):
    return '<span class="t-%s">%s</span>' % (cls, esc(text))


JAVA_KW = set("""abstract assert boolean break byte case catch char class const continue default do double
else enum extends final finally float for goto if implements import instanceof int interface long native new
package private protected public return short static strictfp super switch synchronized this throw throws
transient try void volatile while var record yield sealed permits true false null""".split())

TS_KW = set("""abstract any as async await boolean break case catch class const constructor continue declare default
delete do else enum export extends false finally for from function get if implements import in instanceof interface
keyof let new null number of private protected public readonly return set static string super switch this throw
true try type typeof undefined unknown var void while yield never""".split())

PROTO_KW = set("""syntax package import option service rpc returns stream message enum repeated optional reserved
int32 int64 uint32 uint64 sint32 sint64 bool string bytes double float map oneof true false""".split())

TOK_CLIKE = re.compile(r'''
 (?P<tb>"""[\s\S]*?"""|`(?:\\.|[^`\\])*`)
|(?P<com>//[^\n]*|/\*[\s\S]*?\*/)
|(?P<str>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')
|(?P<ann>@[A-Za-z_]\w*)
|(?P<num>\b\d+(?:\.\d+)?[LlFfDd]?\b)
|(?P<id>[A-Za-z_$][\w$]*)
|(?P<other>[\s\S])
''', re.X)


def make_clike(keywords, char_literals=False):
    def hl(src):
        out = []
        for m in TOK_CLIKE.finditer(src):
            k, t = m.lastgroup, m.group()
            if k in ("tb", "str"):
                out.append(span("str", t))
            elif k == "com":
                out.append(span("com", t))
            elif k == "ann":
                out.append(span("ann", t))
            elif k == "num":
                out.append(span("num", t))
            elif k == "id":
                if t in keywords:
                    out.append(span("kw", t))
                elif t.isupper() and len(t) > 1:
                    out.append(span("num", t))
                elif t[0].isupper():
                    out.append(span("ty", t))
                else:
                    out.append(esc(t))
            else:
                out.append(esc(t))
        return "".join(out)
    return hl


hl_java = make_clike(JAVA_KW)
hl_ts = make_clike(TS_KW)
hl_proto = make_clike(PROTO_KW)


def hl_props(src):
    lines = []
    for line in src.split("\n"):
        s = line.lstrip()
        if s.startswith("#") or s.startswith("!"):
            lines.append(span("com", line))
        elif "=" in line:
            k, v = line.split("=", 1)
            lines.append(span("key", k) + esc("=") + span("str", v))
        else:
            lines.append(esc(line))
    return "\n".join(lines)


def hl_yaml(src):
    lines = []
    for line in src.split("\n"):
        s = line.lstrip()
        if s.startswith("#"):
            lines.append(span("com", line))
            continue
        m = re.match(r"^(\s*-?\s*)([\w.-]+)(:)(.*)$", line)
        if m:
            lines.append(esc(m.group(1)) + span("key", m.group(2)) + esc(m.group(3)) + span("str", m.group(4)))
        else:
            lines.append(esc(line))
    return "\n".join(lines)


TOK_JSON = re.compile(r'(?P<str>"(?:\\.|[^"\\])*")(?P<colon>\s*:)?|(?P<num>-?\b\d+(?:\.\d+)?\b)|(?P<kw>\b(?:true|false|null)\b)|(?P<other>[\s\S])')


def hl_json(src):
    out = []
    for m in TOK_JSON.finditer(src):
        if m.group("str") is not None:
            out.append(span("key" if m.group("colon") else "str", m.group("str")))
            if m.group("colon"):
                out.append(esc(m.group("colon")))
        elif m.group("num"):
            out.append(span("num", m.group("num")))
        elif m.group("kw"):
            out.append(span("kw", m.group("kw")))
        else:
            out.append(esc(m.group("other")))
    return "".join(out)


TOK_XML = re.compile(r'(?P<com><!--[\s\S]*?-->)|(?P<tag></?[\w:.-]+)|(?P<str>"[^"]*")|(?P<end>/?>|\?>)|(?P<other>[\s\S])')


def hl_xml(src):
    out = []
    for m in TOK_XML.finditer(src):
        k, t = m.lastgroup, m.group()
        if k == "com":
            out.append(span("com", t))
        elif k in ("tag", "end"):
            out.append(span("kw", t))
        elif k == "str":
            out.append(span("str", t))
        else:
            out.append(esc(t))
    return "".join(out)


def hl_inline_strings(t):
    out, pos = [], 0
    for m in re.finditer(r"'[^']*'|\"[^\"]*\"", t):
        out.append(esc(t[pos:m.start()]))
        out.append(span("str", m.group()))
        pos = m.end()
    out.append(esc(t[pos:]))
    return "".join(out)


def hl_shell(src):
    lines = []
    for line in src.split("\n"):
        if line.lstrip().startswith("#"):
            lines.append(span("com", line))
            continue
        m = re.match(r"^(\s*)(\S+)(.*)$", line)
        if m and not line.startswith("  "):
            lines.append(esc(m.group(1)) + span("kw", m.group(2)) + hl_inline_strings(m.group(3)))
        else:
            lines.append(hl_inline_strings(line))
    return "\n".join(lines)


def hl_http(src):
    lines = []
    for line in src.split("\n"):
        if line.startswith("#"):
            lines.append(span("com", line))
        elif re.match(r"^(GET|POST|PUT|PATCH|DELETE|OPTIONS)\s", line):
            meth, rest = line.split(" ", 1)
            lines.append(span("kw", meth) + " " + span("str", rest))
        elif re.match(r"^HTTP/\S+\s", line):
            lines.append(span("kw", line))
        elif re.match(r"^[\w-]+:\s", line):
            k, v = line.split(":", 1)
            lines.append(span("key", k) + ":" + esc(v))
        elif line.strip().startswith(("{", "[")):
            lines.append(hl_json(line))
        elif line.strip().startswith("<"):
            lines.append(hl_xml(line))
        else:
            lines.append(esc(line))
    return "\n".join(lines)


def hl_log(src):
    out = []
    for line in src.split("\n"):
        e = esc(line)
        e = re.sub(r"\b(INFO|WARN|ERROR)\b", lambda m: '<span class="t-%s">%s</span>' % (
            "str" if m.group(1) == "INFO" else "num", m.group(1)), e)
        out.append(e)
    return "\n".join(out)


TOK_CSS = re.compile(r'(?P<com>/\*[\s\S]*?\*/)|(?P<str>"[^"\n]*"|\'[^\'\n]*\')'
                     r'|(?P<prop>(?<=[{;\s])[a-z-]+(?=\s*:[^:{]*[;}\n]))|(?P<num>#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|ch|ms|s|%|fr)?\b)'
                     r'|(?P<at>@[\w-]+)|(?P<other>[\s\S])')


def hl_css(src):
    out = []
    for m in TOK_CSS.finditer(src):
        k, t = m.lastgroup, m.group()
        out.append(span({"com": "com", "str": "str", "prop": "key", "num": "num", "at": "kw"}[k], t)
                   if k != "other" else esc(t))
    return "".join(out)


# Balisage Svelte/HTML : balises, attributs entre guillemets, expressions {…} et blocs {#if}…
TOK_MARKUP = re.compile(r'(?P<com><!--[\s\S]*?-->)|(?P<tag></?[\w:.-]+)|(?P<str>"[^"]*")|(?P<end>/?>)'
                        r'|(?P<expr>\{[#:/@][^}]*\}|\{[^}]*\})|(?P<other>[\s\S])')


def hl_markup(src):
    out = []
    for m in TOK_MARKUP.finditer(src):
        k, t = m.lastgroup, m.group()
        if k == "com":
            out.append(span("com", t))
        elif k in ("tag", "end"):
            out.append(span("kw", t))
        elif k == "str":
            out.append(span("str", t))
        elif k == "expr":
            out.append(span("ann", t) if t[1:2] in "#:/@" else esc("{") + hl_ts(t[1:-1]) + esc("}"))
        else:
            out.append(esc(t))
    return "".join(out)


def hl_svelte(src):
    """<script> en TypeScript, <style> en CSS, le reste en balisage."""
    out, pos = [], 0
    for m in re.finditer(r"(<script[^>]*>)([\s\S]*?)(</script>)|(<style[^>]*>)([\s\S]*?)(</style>)", src):
        out.append(hl_markup(src[pos:m.start()]))
        if m.group(1):
            out.append(span("kw", m.group(1)) + hl_ts(m.group(2)) + span("kw", m.group(3)))
        else:
            out.append(span("kw", m.group(4)) + hl_css(m.group(5)) + span("kw", m.group(6)))
        pos = m.end()
    out.append(hl_markup(src[pos:]))
    return "".join(out)


PY_KW = set("""and as assert async await break class continue def del elif else except False finally for from
global if import in is lambda None nonlocal not or pass raise return True try while with yield self""".split())

TOK_PY = re.compile(r'''
 (?P<tb>[rRbBfF]?"""[\s\S]*?"""|[rRbBfF]?\'\'\'[\s\S]*?\'\'\')
|(?P<com>\#[^\n]*)
|(?P<str>[rRbBfF]?"(?:\\.|[^"\\\n])*"|[rRbBfF]?'(?:\\.|[^'\\\n])*')
|(?P<ann>@[A-Za-z_][\w.]*)
|(?P<num>\b\d+(?:\.\d+)?\b)
|(?P<id>[A-Za-z_]\w*)
|(?P<other>[\s\S])
''', re.X)


def hl_python(src):
    out = []
    for m in TOK_PY.finditer(src):
        k, t = m.lastgroup, m.group()
        if k in ("tb", "str"):
            out.append(span("str", t))
        elif k in ("com", "ann", "num"):
            out.append(span(k, t))
        elif k == "id":
            out.append(span("kw", t) if t in PY_KW else span("ty", t) if t[0].isupper() else esc(t))
        else:
            out.append(esc(t))
    return "".join(out)


def hl_md(src):
    lines = []
    for line in src.split("\n"):
        if line.startswith("#"):
            lines.append(span("kw", line))
        elif line.startswith(("|", "```")):
            lines.append(span("com", line))
        else:
            lines.append(hl_inline_code(line))
    return "\n".join(lines)


def hl_inline_code(t):
    out, pos = [], 0
    for m in re.finditer(r"`[^`]+`", t):
        out.append(esc(t[pos:m.start()]))
        out.append(span("str", m.group()))
        pos = m.end()
    out.append(esc(t[pos:]))
    return "".join(out)


HIGHLIGHT = {"java": hl_java, "ts": hl_ts, "proto": hl_proto, "properties": hl_props, "yaml": hl_yaml,
             "json": hl_json, "xml": hl_xml, "shell": hl_shell, "powershell": hl_shell, "http": hl_http,
             "log": hl_log, "text": esc, "svelte": hl_svelte, "html": hl_markup, "css": hl_css, "md": hl_md,
             "python": hl_python, "tsx": hl_ts, "env": hl_props}
LANG_LABEL = {"java": "Java", "ts": "TypeScript", "proto": "Protobuf", "properties": "Properties", "yaml": "YAML",
              "json": "JSON", "xml": "XML", "shell": "Terminal", "powershell": "PowerShell", "http": "HTTP",
              "log": "Console", "text": "Texte", "svelte": "Svelte", "html": "HTML", "css": "CSS",
              "md": "Markdown", "python": "Python", "tsx": "TSX", "env": ".env"}


def code_block(code, lang, title):
    code = code.rstrip("\n")
    body = HIGHLIGHT.get(lang, esc)(code)
    return ('<figure class="code"><figcaption class="code-head"><span class="code-file">%s</span>'
            '<span class="code-lang">%s</span><button class="copy" type="button" aria-label="Copier ce code">'
            '<svg class="ico" aria-hidden="true"><use href="#i-copy"/></svg><span>Copier</span></button>'
            '</figcaption><pre><code class="lang-%s">%s</code></pre></figure>'
            % (esc(title), LANG_LABEL.get(lang, lang), lang, body))


# ---------------------------------------------------------------------------
# Schémas « à main levée » (style Excalidraw), en SVG statique
# ---------------------------------------------------------------------------
class Rough:
    def __init__(self, seed, prefix):
        self.r = random.Random(seed)
        self.prefix = prefix
        self.n = 0

    def j(self, a=1.4):
        return self.r.uniform(-a, a)

    def line(self, x1, y1, x2, y2, cls="rk", w=1.7):
        d = []
        for _ in range(2):
            mx = (x1 + x2) / 2 + self.j(1.8)
            my = (y1 + y2) / 2 + self.j(1.8)
            d.append("M%.1f,%.1f Q%.1f,%.1f %.1f,%.1f" % (x1 + self.j(), y1 + self.j(), mx, my, x2 + self.j(), y2 + self.j()))
        return '<path class="%s" d="%s" stroke-width="%s" fill="none" stroke-linecap="round"/>' % (cls, " ".join(d), w)

    def rect(self, x, y, w, h, color=None):
        parts = []
        if color:
            self.n += 1
            cid = "%s-c%d" % (self.prefix, self.n)
            parts.append('<clipPath id="%s"><rect x="%s" y="%s" width="%s" height="%s" rx="7"/></clipPath>' % (cid, x, y, w, h))
            parts.append('<rect x="%s" y="%s" width="%s" height="%s" rx="7" class="fill-%s"/>' % (x, y, w, h, color))
            hach, t = [], -h
            while t < w:
                hach.append("M%.1f,%.1f L%.1f,%.1f" % (x + t, y + h, x + t + h, y))
                t += 8
            parts.append('<path d="%s" class="hatch-%s" clip-path="url(#%s)" stroke-width="1.1" fill="none"/>' % (" ".join(hach), color, cid))
        pts = [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
        for i in range(4):
            (ax, ay), (bx, by) = pts[i], pts[(i + 1) % 4]
            parts.append(self.line(ax, ay, bx, by))
        return "".join(parts)

    def arrow(self, x1, y1, x2, y2, cls="rk", w=1.7):
        s = self.line(x1, y1, x2, y2, cls, w)
        ang = math.atan2(y2 - y1, x2 - x1)
        for da in (0.48, -0.48):
            s += self.line(x2, y2, x2 - 12 * math.cos(ang + da), y2 - 12 * math.sin(ang + da), cls, w)
        return s

    def cross(self, cx, cy, s=14, cls="rk-red", w=3):
        return self.line(cx - s, cy - s, cx + s, cy + s, cls, w) + self.line(cx - s, cy + s, cx + s, cy - s, cls, w)

    @staticmethod
    def text(x, y, t, cls="sv-hand", size=24, anchor="middle", weight=None):
        wt = ' font-weight="%s"' % weight if weight else ""
        return '<text x="%s" y="%s" class="%s" font-size="%s" text-anchor="%s"%s>%s</text>' % (x, y, cls, size, anchor, wt, esc(t))


def fit(texte, largeur, taille):
    """Taille de police manuscrite pour que le texte tienne dans la largeur donnée (Caveat gras, ou la police de secours : ~0,62 em par caractère)."""
    return round(min(taille, largeur / (0.62 * max(len(texte), 1))), 1)


def svg(viewbox, body, label):
    return ('<figure class="diagram"><svg viewBox="%s" role="img" aria-label="%s" xmlns="http://www.w3.org/2000/svg">%s</svg></figure>'
            % (viewbox, esc(label), body))


def chain(prefix, seed, boites, aller, retour, label):
    """Cinq boîtes de gauche à droite : l'aller en bleu au-dessus, le retour en vert en dessous."""
    r = Rough(seed, prefix)
    b = []
    for i, (titre, sous, c, role) in enumerate(boites):
        x = 20 + i * 200
        b.append(r.rect(x, 62, 160, 96, c))
        b.append(r.text(x + 80, 104, titre, "sv-hand", fit(titre, 140, 28), weight=700))
        b.append(r.text(x + 80, 134, sous, "sv-mono", 12.5))
        b.append(r.text(x + 80, 192, role, "sv-ui", 14))
        if i < len(boites) - 1:
            b.append(r.arrow(x + 166, 92, x + 194, 92))
            b.append(r.arrow(x + 194, 132, x + 166, 132, "rk-green"))
            b.append(r.text(x + 180, 50, aller[i], "sv-hand sv-blue", 20))
    b.append(r.text(990, 236, retour, "sv-hand sv-green", 21, "end"))
    return svg("0 0 1000 250", "".join(b), label)


def diagram_archi(prefix):
    r = Rough(3, prefix)
    b = []
    lignes = [
        ("React", ":5173 · TP 1", "orange", "XML-RPC · text/xml", "POST /RPC2 via le proxy Vite", "Apache XML-RPC", ":8081"),
        ("Vue", ":5174 · TP 2", "blue", "JSON-RPC · application/json", "POST /jsonrpc via le proxy Vite", "Spring MVC", ":8082"),
        ("Angular", ":4200 · TP 3", "green", "gRPC-Web · Protobuf", "direct : le serveur autorise CORS", "Armeria gRPC", ":9090"),
        ("Svelte", ":5175 · TP 4", "violet", "SOAP · text/xml", "POST /ws via le proxy Vite", "Spring-WS", ":8083"),
        ("Solid", ":5176 · TP 5", "red", "REST · application/json", "direct : le serveur autorise CORS", "Django REST", ":8000"),
    ]
    b.append(r.text(22, 36, "frontend (navigateur)", "sv-hand sv-blue", 23, "start"))
    b.append(r.text(582, 36, "backend (Spring Boot, Django)", "sv-hand sv-blue", 23, "start"))
    for i, (front, fsous, c, proto, comment, back, port) in enumerate(lignes):
        base = "SQLite" if back == "Django REST" else "H2"
        y = 56 + i * 104
        b.append(r.rect(20, y, 210, 76, c))
        b.append(r.text(125, y + 36, front, "sv-hand", fit(front, 190, 28), weight=700))
        b.append(r.text(125, y + 60, fsous, "sv-mono", 12.5))
        b.append(r.arrow(238, y + 38, 572, y + 38))
        b.append(r.text(405, y + 28, proto, "sv-hand sv-blue", 19))
        b.append(r.text(405, y + 62, comment, "sv-ui", 13.5))
        b.append(r.rect(580, y, 210, 76, c))
        b.append(r.text(685, y + 36, back, "sv-hand", fit(back, 190, 26), weight=700))
        b.append(r.text(685, y + 60, port, "sv-mono", 13))
        b.append(r.arrow(796, y + 38, 846, y + 38))
        b.append(r.rect(852, y + 12, 128, 52, "gray"))
        b.append(r.text(916, y + 45, base, "sv-hand", fit(base, 110, 24), weight=700))
    b.append(r.text(990, 592, "même ressource Personne partout : ajouter, lister, rechercher, modifier, supprimer",
                    "sv-hand sv-green", 20, "end"))
    return svg("0 0 1000 604", "".join(b), "Cinq frontends, cinq services web, la même ressource Personne")


def diagram_http(prefix):
    r = Rough(9, prefix)
    b = [r.rect(20, 40, 230, 200, "blue"), r.text(135, 128, "Navigateur", "sv-hand", 30, weight=700),
         r.text(135, 156, "client Vue · :5174", "sv-mono", 13),
         r.rect(750, 40, 230, 200, "green"), r.text(865, 128, "Backend", "sv-hand", 30, weight=700),
         r.text(865, 156, "Spring Boot · :8082", "sv-mono", 13)]
    b.append(r.arrow(262, 88, 738, 88))
    b.append(r.text(500, 30, "la requête", "sv-hand sv-blue", 24))
    b.append(r.text(500, 62, 'POST /jsonrpc   ·   Content-Type: application/json', "sv-mono", 13))
    b.append(r.text(500, 114, '{"jsonrpc":"2.0","method":"Personne.ajouter","params":{…},"id":1}', "sv-mono", 12.5))
    b.append(r.arrow(738, 190, 262, 190, "rk-green"))
    b.append(r.text(500, 170, '200 OK   ·   Content-Type: application/json', "sv-mono", 13))
    b.append(r.text(500, 216, '{"jsonrpc":"2.0","result":1,"id":1}', "sv-mono", 12.5))
    b.append(r.text(500, 252, "la réponse", "sv-hand sv-green", 24))
    return svg("0 -14 1000 300", "".join(b), "Une requête HTTP part du navigateur, une réponse revient du backend")


def diagram_couches(prefix):
    return chain(prefix, 13, [
        ("Composant", "PersonneEditor.vue", "blue", "affiche, capte le clic"),
        ("Store", "stores/personnes.ts", "green", "garde la liste à jour"),
        ("Service", "personneService.ts", "violet", "une fonction par méthode"),
        ("Client", "api/jsonrpc.ts", "orange", "fabrique l'enveloppe"),
        ("fetch()", "POST /jsonrpc", "gray", "le réseau"),
    ], ["add(p)", "ajouter(p)", "call()", "HTTP"], "le résultat (ou l'erreur) remonte le même chemin, en vert",
        "Les couches du frontend, du composant jusqu'au réseau")


def _cors_frame(r, droite_titre, droite_sous, droite_c="green"):
    return [r.rect(20, 50, 210, 150, "blue"), r.text(125, 118, "Navigateur", "sv-hand", 28, weight=700),
            r.text(125, 146, "page de localhost:5174", "sv-mono", 12),
            r.rect(770, 50, 210, 150, droite_c), r.text(875, 118, droite_titre, "sv-hand", 28, weight=700),
            r.text(875, 146, droite_sous, "sv-mono", 12)]


def diagram_cors_bloque(prefix):
    r = Rough(21, prefix)
    b = _cors_frame(r, "Backend", "localhost:8082, sans CORS")
    b.append(r.arrow(240, 80, 760, 80))
    b.append(r.text(500, 70, "1. OPTIONS : « ai-je le droit ? »", "sv-hand sv-blue", 19))
    b.append(r.arrow(760, 130, 240, 130, "rk-orange"))
    b.append(r.text(500, 120, "2. 200, sans Access-Control-Allow-Origin", "sv-hand sv-orange", 19))
    b.append(r.cross(270, 172))
    b.append(r.text(296, 179, "3. bloqué : le vrai POST ne part pas", "sv-hand sv-red", 19, "start"))
    b.append(r.text(125, 236, "TypeError: Failed to fetch", "sv-mono sv-red", 12.5))
    return svg("0 0 1000 250", "".join(b), "Sans autorisation, le navigateur bloque l'appel vers une autre origine")


def diagram_cors_serveur(prefix):
    r = Rough(23, prefix)
    b = _cors_frame(r, "Backend", "localhost:8082 + CorsConfig")
    b.append(r.arrow(240, 74, 760, 74))
    b.append(r.text(500, 66, "1. OPTIONS /jsonrpc", "sv-hand sv-blue", 19))
    b.append(r.arrow(760, 106, 240, 106, "rk-green"))
    b.append(r.text(500, 98, "2. Access-Control-Allow-Origin: http://localhost:5174", "sv-mono sv-green", 12))
    b.append(r.arrow(240, 142, 760, 142))
    b.append(r.text(500, 134, "3. POST http://localhost:8082/jsonrpc", "sv-mono", 12))
    b.append(r.arrow(760, 176, 240, 176, "rk-green"))
    b.append(r.text(500, 168, "4. 200 + résultat, lu par le code", "sv-hand sv-green", 19))
    b.append(r.text(500, 234, "le backend dit lui-même quelles origines peuvent lire ses réponses",
                    "sv-hand", 20))
    return svg("0 0 1000 250", "".join(b), "Le backend autorise l'origine du frontend : l'appel passe")


def diagram_cors_proxy(prefix):
    r = Rough(25, prefix)
    b = [r.rect(20, 50, 220, 150, "blue"), r.text(130, 118, "Navigateur", "sv-hand", 29, weight=700),
         r.text(130, 146, "page de localhost:5174", "sv-mono", 12),
         r.rect(390, 50, 220, 150, "yellow"), r.text(500, 118, "Serveur Vite", "sv-hand", 29, weight=700),
         r.text(500, 146, "localhost:5174 + proxy", "sv-mono", 12),
         r.rect(760, 50, 220, 150, "green"), r.text(870, 118, "Backend", "sv-hand", 29, weight=700),
         r.text(870, 146, "localhost:8082", "sv-mono", 12)]
    b.append(r.arrow(248, 92, 382, 92))
    b.append(r.text(315, 82, "POST /jsonrpc", "sv-mono", 12))
    b.append(r.arrow(382, 160, 248, 160, "rk-green"))
    b.append(r.text(315, 184, "200", "sv-mono sv-green", 12))
    b.append(r.arrow(618, 92, 752, 92))
    b.append(r.text(685, 82, "même requête", "sv-mono", 12))
    b.append(r.arrow(752, 160, 618, 160, "rk-green"))
    b.append(r.text(685, 184, "200", "sv-mono sv-green", 12))
    b.append(r.text(315, 236, "même origine : pas de CORS", "sv-hand sv-blue", 21))
    b.append(r.text(685, 236, "serveur à serveur : pas de CORS", "sv-hand sv-blue", 21))
    return svg("0 0 1000 250", "".join(b), "Le serveur de développement relaie la requête au backend")


def diagram_trajet_xmlrpc(prefix):
    return chain(prefix, 31, [
        ("Page React", "localhost:5173", "blue", "construit le XML"),
        ("Proxy Vite", "clé /RPC2", "yellow", "relaie, même origine"),
        ("WebServer", "Apache · :8081", "orange", "lit <methodCall>"),
        ("Handler", "« Personne »", "green", "appelle la méthode"),
        ("Service + H2", "Spring Data JPA", "violet", "lit et écrit"),
    ], ["POST /RPC2", "vers :8081", "ajouter(…)", "save()"], "la réponse <methodResponse> revient par le même chemin",
        "Trajet d'un appel XML-RPC, de la page React jusqu'à la base")


def diagram_trajet_jsonrpc(prefix):
    return chain(prefix, 33, [
        ("Page Vue", "localhost:5174", "blue", "construit le JSON"),
        ("Proxy Vite", "clé /jsonrpc", "yellow", "relaie, même origine"),
        ("Spring MVC", "Tomcat · :8082", "gray", "DispatcherServlet"),
        ("Contrôleur", "JsonRpcController", "green", "aiguille sur method"),
        ("Service + H2", "Spring Data JPA", "violet", "lit et écrit"),
    ], ["POST /jsonrpc", "vers :8082", "traiter()", "lister()"], "la réponse {result} ou {error} revient par le même chemin",
        "Trajet d'un appel JSON-RPC, de la page Vue jusqu'à la base")


def diagram_trajet_grpc(prefix):
    return chain(prefix, 35, [
        ("Page Angular", "localhost:4200", "blue", "client généré"),
        ("CorsService", "Armeria · :9090", "yellow", "répond à OPTIONS"),
        ("GrpcService", "gRPC-Web → Protobuf", "gray", "décode la trame"),
        ("Notre code", "PersonneGrpcService", "green", "onNext / onError"),
        ("Service + H2", "Spring Data JPA", "violet", "lit et écrit"),
    ], ["gRPC-Web", "autorisé", "lister()", "findAll()"], "la réponse binaire + grpc-status reviennent par le même chemin",
        "Trajet d'un appel gRPC-Web, de la page Angular jusqu'à la base")


def diagram_trajet_soap(prefix):
    return chain(prefix, 37, [
        ("Page Svelte", "localhost:5175", "blue", "construit l'enveloppe"),
        ("Proxy Vite", "clé /ws", "yellow", "relaie, même origine"),
        ("Spring-WS", "MessageDispatcher", "gray", "Tomcat · :8083"),
        ("Validation", "personnes.xsd", "orange", "rejette le XML faux"),
        ("Endpoint", "PersonneEndpoint", "green", "@PayloadRoot"),
    ], ["Envelope", "vers :8083", "XML valide ?", "lister()"], "la réponse <soap:Envelope> (ou un Fault) revient par le même chemin",
        "Trajet d'un appel SOAP, de la page jusqu'à l'endpoint")


def diagram_trajet_rest(prefix):
    return chain(prefix, 39, [
        ("Page Solid", "localhost:5176", "blue", "fetch + JSON"),
        ("CORS", "CorsMiddleware", "yellow", "ajoute Allow-Origin"),
        ("Routeur DRF", "DefaultRouter", "gray", "méthode + URL"),
        ("ViewSet", "PersonneViewSet", "green", "list, create, update…"),
        ("Sérialiseur", "+ SQLite", "red", "valide, lit, écrit"),
    ], ["GET /api/…", "vers :8000", "list()", "save()"], "la réponse JSON et son statut (200, 201, 204, 400, 404) reviennent par le même chemin",
        "Trajet d'une requête REST, de la page Solid jusqu'à la base")


def diagram_grpc3(prefix):
    r = Rough(41, prefix)
    b = [r.rect(640, 40, 340, 210, "green"), r.text(810, 120, "Armeria · :9090", "sv-hand", 32, weight=700),
         r.text(810, 150, "un seul port, un seul service", "sv-mono", 13),
         r.text(810, 176, "PersonneGrpcService", "sv-mono", 13)]
    clients = [("Postman, grpcurl", "gRPC natif · HTTP/2", "gray", 20),
               ("Angular (navigateur)", "gRPC-Web · HTTP/1.1 + CORS", "blue", 110),
               ("Page /docs", "JSON « non encadré »", "yellow", 200)]
    for titre, proto, c, y in clients:
        b.append(r.rect(20, y, 270, 70, c))
        b.append(r.text(155, y + 32, titre, "sv-hand", fit(titre, 250, 25), weight=700))
        b.append(r.text(155, y + 54, proto, "sv-mono", 12))
        b.append(r.arrow(298, y + 35, 632, 145 + (y - 110) * 0.35))
    b.append(r.text(465, 302, "le serveur reconnaît le format grâce à l'en-tête Content-Type", "sv-hand sv-blue", 22))
    return svg("0 0 1000 318", "".join(b), "Trois sortes de clients parlent au même serveur gRPC")


DIAGRAMS = {"archi": diagram_archi, "http": diagram_http, "couches": diagram_couches,
            "cors_bloque": diagram_cors_bloque, "cors_serveur": diagram_cors_serveur, "cors_proxy": diagram_cors_proxy,
            "trajet_xmlrpc": diagram_trajet_xmlrpc, "trajet_jsonrpc": diagram_trajet_jsonrpc,
            "trajet_grpc": diagram_trajet_grpc, "trajet_soap": diagram_trajet_soap, "trajet_rest": diagram_trajet_rest, "grpc3": diagram_grpc3}


# ---------------------------------------------------------------------------
# Assemblage
# ---------------------------------------------------------------------------
ATTR = re.compile(r'(\w+)="([^"]*)"')


def attrs(s):
    return dict(ATTR.findall(s))


def lire_fichier(chemin_relatif, lignes=None):
    chemin = os.path.join(DEPOT, *chemin_relatif.split("/"))
    texte = io.open(chemin, encoding="utf-8").read()
    if lignes:
        debut, fin = (int(x) for x in lignes.split("-"))
        texte = "\n".join(texte.split("\n")[debut - 1:fin])
        # retire l'indentation commune, pour un extrait lisible
        sig = [l for l in texte.split("\n") if l.strip()]
        marge = min((len(l) - len(l.lstrip(" ")) for l in sig), default=0)
        texte = "\n".join(l[marge:] for l in texte.split("\n"))
    return texte


def build(template):
    compteur = {"d": 0}

    def code_repl(m):
        a = attrs(m.group(1))
        code = lire_fichier(a["path"], a.get("lines"))
        titre = a.get("title", a["path"] + (" (extrait)" if a.get("lines") else ""))
        return code_block(code, a.get("lang", "java"), titre)

    def snip_repl(m):
        a = attrs(m.group(1))
        code = m.group(2)
        if code.startswith("\n"):
            code = code[1:]
        return code_block(code, a.get("lang", "text"), a.get("title", ""))

    def diag_repl(m):
        compteur["d"] += 1
        return DIAGRAMS[attrs(m.group(1))["name"]]("d%d" % compteur["d"])

    def img_repl(m):
        a = attrs(m.group(1))
        return ('<figure class="shot"><img src="%s" alt="%s" loading="lazy"><figcaption>%s</figcaption></figure>'
                % (a["src"], esc(a.get("alt", "")), esc(a.get("caption", ""))))

    out = re.sub(r"<!--SNIP(.*?)-->([\s\S]*?)<!--/SNIP-->", snip_repl, template)
    out = re.sub(r"<!--CODE(.*?)-->", code_repl, out)
    out = re.sub(r"<!--DIAGRAM(.*?)-->", diag_repl, out)
    out = re.sub(r"<!--IMG(.*?)-->", img_repl, out)

    # Programme (accueil) et barre latérale, tirés des sections et regroupés par partie
    etapes = re.findall(r'<section class="step" data-step="(\d+)" data-part="(\w+)" data-title="([^"]+)" data-min="([^"]+)"', out)
    groupes, laterale, partie = [], [], None
    for n, part, titre, duree in etapes:
        if part != partie:
            partie = part
            tag, nom, couleur = PARTS[part]
            groupes.append(['<div class="part-head"><span class="pill tag-%s">%s</span><h3>%s</h3></div>' % (couleur, tag, nom), []])
            laterale.append('<p class="side-part"><span class="dot dot-%s"></span>%s</p>' % (couleur, tag))
        d = (duree + " min") if duree.isdigit() else duree
        groupes[-1][1].append('<a class="mod" href="#etape-%s" data-n="%s"><span class="num">%s</span>'
                              '<span class="mod-t">%s</span><span class="mod-d">%s</span></a>' % (n, n, n, titre, d))
        laterale.append('<a class="side-item" href="#etape-%s" data-n="%s"><span class="num">%s</span>'
                        '<span class="side-t">%s</span></a>' % (n, n, n, titre))
    programme = "".join(tete + '<div class="mods">%s</div>' % "".join(cartes) for tete, cartes in groupes)
    out = out.replace("<!--STEPLIST-->", programme)
    out = out.replace("<!--SIDEBAR-->", "".join(laterale))
    out = out.replace("<!--NB_ETAPES-->", str(len(etapes)))
    # Durée totale, arrondie à la demi-heure : « 7 h », « 7 h 30 »
    total = round(sum(int(d) for _, _, _, d in etapes if d.isdigit()) / 30) * 30
    out = out.replace("<!--DUREE-->", "%d h" % (total // 60) + (" 30" if total % 60 else ""))
    return out


def copier_captures(page):
    dst = os.path.join(SITE, "captures")
    os.makedirs(dst, exist_ok=True)
    utilisees = set(re.findall(r'src="captures/([^"]+)"', page))
    try:
        from PIL import Image
    except ImportError:
        Image = None
    for nom in utilisees:
        cible = os.path.join(dst, nom)
        source = CAPTURES.get(nom)
        if not source:
            if not os.path.isfile(cible):
                print("ATTENTION : capture introuvable :", nom)
            continue
        source = os.path.join(DEPOT, *source.split("/"))
        if os.path.isfile(cible) and os.path.getmtime(cible) >= os.path.getmtime(source):
            continue
        if Image and nom.lower().endswith(".jpg"):
            img = Image.open(source).convert("RGB")
            if img.width > 1600:
                img = img.resize((1600, round(img.height * 1600 / img.width)), Image.LANCZOS)
            img.save(cible, "JPEG", quality=84, optimize=True, progressive=True)
        else:
            shutil.copy2(source, cible)


def main():
    template = io.open(os.path.join(ICI, "guide.html"), encoding="utf-8").read()
    page = build(template)
    copier_captures(page)

    fin_tete = page.index("</style>") + len("</style>")
    complet = ('<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n'
               '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
               + page[:fin_tete] + '\n</head>\n<body>\n' + page[fin_tete:] + '\n</body>\n</html>\n')
    io.open(os.path.join(SITE, "index.html"), "w", encoding="utf-8", newline="\n").write(complet)
    print("index.html écrit (%d Ko)" % (len(complet.encode("utf-8")) // 1024))

    if "--artifact" in sys.argv:
        cible = sys.argv[sys.argv.index("--artifact") + 1]
        io.open(cible, "w", encoding="utf-8", newline="\n").write(page)
        print("version publication écrite :", cible)


if __name__ == "__main__":
    main()
