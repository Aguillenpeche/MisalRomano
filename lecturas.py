"""Lee las lecturas de la Misa de hoy y de mañana y las guarda en lecturas.json (lo ejecuta GitHub cada día).
Dos versiones: Ciudad Redonda (principal) y La Misa de cada día (clave «mcd» de cada día); la app elige cuál mostrar.
Solo usa la biblioteca estándar de Python. Si algo falla, conserva el lecturas.json anterior y no rompe la app."""
import json, re, sys, html, datetime, urllib.request, urllib.parse, pathlib
from html.parser import HTMLParser

FUENTES = ['https://www.ciudadredonda.org/evangelio-lecturas-hoy/', 'https://www.ciudadredonda.org/evangelio-de-manana/']
SALIDA = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'lecturas.json')
SECCIONES = {'primera lectura': 'Primera lectura', 'salmo': 'Salmo responsorial', 'salmo responsorial': 'Salmo responsorial',
             'segunda lectura': 'Segunda lectura', 'evangelio': 'Evangelio'}
BLOQUE = {'p', 'div', 'section', 'article', 'li', 'ul', 'ol', 'blockquote', 'table', 'tr', 'td', 'header', 'footer', 'main', 'aside', 'nav', 'form'}
NOTXT = {'script', 'style', 'noscript', 'svg', 'button', 'iframe', 'template'}

class Flujo(HTMLParser):
    """Convierte la página en una secuencia de títulos (h1–h6) y líneas, guardando qué parte de cada línea va en negrita."""
    def __init__(self):
        super().__init__(convert_charrefs=True); self.out = []; self.buf = []; self.bold = 0; self.skip = 0; self.h = None; self.par = 0
    def flush(self):
        txt = ''.join(t for t, _ in self.buf); txt = re.sub(r'\s+', ' ', txt).strip()
        if txt:
            nb = sum(len(t.strip()) for t, b in self.buf if b); nt = sum(len(t.strip()) for t, _ in self.buf)
            self.out.append(('h', self.h, txt) if self.h else ('l', txt, nt > 0 and nb >= nt * .9, self.par))
        self.buf = []
    def handle_starttag(self, tag, a):
        if tag in NOTXT: self.skip += 1
        elif re.fullmatch(r'h[1-6]', tag): self.flush(); self.h = int(tag[1])
        elif tag in BLOQUE: self.flush(); self.par += 1
        elif tag == 'br': self.flush()
        elif tag in ('strong', 'b'): self.bold += 1
    def handle_endtag(self, tag):
        if tag in NOTXT: self.skip = max(0, self.skip - 1)
        elif re.fullmatch(r'h[1-6]', tag): self.flush(); self.h = None
        elif tag in BLOQUE: self.flush(); self.par += 1
        elif tag in ('strong', 'b'): self.bold = max(0, self.bold - 1)
    def handle_data(self, d):
        if not self.skip: self.buf.append((d, self.bold > 0))

def leer(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (app La Santa Misa; lecturas del dia)'})
    with urllib.request.urlopen(req, timeout=40) as r: return r.read().decode('utf-8', 'replace')

def analizar(src):
    f = Flujo(); f.feed(src); f.flush(); toks = f.out
    fecha = None
    dec = urllib.parse.unquote(src)
    m = re.search(r'/events/lecturas?-del?-[^"\s?#]*?_(\d{4}-\d{2}-\d{2})/', dec) or re.search(r'_(\d{4}-\d{2}-\d{2})/', dec) or re.search(r'occurrence=(\d{4}-\d{2}-\d{2})', dec)
    if m: fecha = m.group(1)
    titulo = ''
    for t in toks:
        if t[0] == 'h' and t[2].lower().startswith(('evangelio y lecturas del', 'evangelio y lecturas de', 'lecturas del')) and not t[2].lower().rstrip('. ').endswith(('hoy', 'mañana', 'domingo')):
            titulo = re.sub(r'^(Evangelio y )?Lecturas (del|de la|de)\s+', '', t[2], flags=re.I).strip(); break
    lects, cur = [], None
    for t in toks:
        if t[0] == 'h':
            k = t[2].strip().lower().rstrip(':')
            if t[1] <= 3 and k in SECCIONES:
                cur = {'tipo': SECCIONES[k], 'cita': '', 'texto': [], 'fin': ''}; lects.append(cur); continue
            if cur is not None: cur = None
            continue
        if cur is None: continue
        txt, neg, par = t[1], t[2], t[3]
        txt = re.sub(r'^V/\.?\s*', '', txt)
        if not txt: continue
        if cur['fin']: continue
        if re.fullmatch(r'Palabra (de Dios|del Señor)\.?', txt, flags=re.I): cur['fin'] = txt.rstrip('.') + '.'; continue
        if neg and not cur['cita'] and not cur['texto']: cur['cita'] = txt.rstrip(':').strip(); continue
        if re.match(r'^(R/\.?|R\.|℟\.?)(\s|$)', txt) and cur['tipo'].startswith('Salmo'):
            cur['texto'].append({'r': re.sub(r'^(R/\.?|R\.|℟\.?)\s*', '', txt).strip()}); continue
        if neg and re.fullmatch(r'(R/\.?|R\.|℟\.?)', txt.strip()) and cur['tipo'].startswith('Salmo'):
            cur['texto'].append({'r': ''}); continue
        # respuesta del salmo partida en dos líneas («Oh Dios, restáuranos, / que brille tu rostro y nos salve»): la segunda también es respuesta
        if cur['tipo'].startswith('Salmo') and cur['texto'] and isinstance(cur['texto'][-1], dict) and cur['texto'][-1]['r'] and not re.search(r'[.!?»”]$', cur['texto'][-1]['r'].strip()) and (cur.get('_p') == par or re.match(r'^[a-záéíóúñü]', txt)):
            cur['texto'][-1]['r'] += '\n' + txt; cur['_p'] = par; continue
        # líneas del mismo párrafo (separadas por <br>): versos del salmo y de los textos poéticos; se conservan como saltos de línea
        if cur['texto'] and isinstance(cur['texto'][-1], str) and cur.get('_p') == par and not neg:
            cur['texto'][-1] += '\n' + txt
        else: cur['texto'].append(txt)
        cur['_p'] = par
    # salmo: si «R/.» va solo, el texto de la respuesta es la primera línea tras él
    for l in lects:
        if l['tipo'].startswith('Salmo'):
            out, i, T = [], 0, l['texto']
            while i < len(T):
                x = T[i]
                if isinstance(x, dict) and not x['r'] and not any(isinstance(y, dict) and y['r'] for y in out) and i + 1 < len(T) and isinstance(T[i + 1], str) and '\n' not in T[i + 1]:
                    out.append({'r': T[i + 1]}); i += 2; continue
                out.append(x); i += 1
            ref = next((x['r'] for x in out if isinstance(x, dict) and x['r']), '')
            l['texto'] = [{'r': x['r'] or ref} if isinstance(x, dict) else x for x in out]
    for l in lects: l.pop('_p', None)
    lects = [l for l in lects if l['texto']]
    for l in lects:   # «EN aquel tiempo» -> «En aquel tiempo» (la mayúscula inicial es solo tipográfica)
        for k, x in enumerate(l['texto']):
            if isinstance(x, str):
                l['texto'][k] = re.sub(r'^([¿¡«"]?)([A-ZÁÉÍÓÚÑÜ])([A-ZÁÉÍÓÚÑÜ]+)\b', lambda m: m.group(1) + m.group(2) + m.group(3).lower(), x); break
    return fecha, titulo, lects

# ---------- La Misa de cada día (Editorial Claret): traducción más reciente del Leccionario de la CEE ----------
MCD_API = 'https://gxvchjojub.execute-api.eu-west-1.amazonaws.com/production/getmissafreecontent?lang=es&day='
MCD_SEC = [('lectura#0', 'Primera lectura'), ('salm', 'Salmo responsorial'), ('lectura#1', 'Segunda lectura'), ('evangeli', 'Evangelio')]

def limpio(h):
    h = re.sub(r'<br\s*/?>', '\n', h)
    t = html.unescape(re.sub(r'<[^>]+>', '', h))
    return '\n'.join(re.sub(r'[ \t ]+', ' ', x).strip() for x in t.split('\n')).strip()

def mcd(dia):
    """Lecturas de un día (AAAA-MM-DD) con la misma forma que las de Ciudad Redonda."""
    req = urllib.request.Request(MCD_API + dia, headers={'User-Agent': 'Mozilla/5.0 (app La Santa Misa; lecturas del dia)', 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=40) as r: d = json.loads(r.read().decode('utf-8', 'replace'))
    lects = []
    for k, tipo in MCD_SEC:
        x = d.get(k)
        if not isinstance(x, dict) or not x.get('text'): continue
        pars = [limpio(m) for m in re.findall(r'<p[^>]*>(.*?)</p>', x['text'], flags=re.S)]
        pars = [q for q in pars if q]
        if not pars: continue
        cita = ''
        if tipo != 'Salmo responsorial' and re.match(r'^(Lectura|Comienzo|Conclusión|Principio|Final)\b', pars[0]) and len(pars[0]) < 200:
            cita = pars.pop(0).rstrip(':').strip()
            ref = re.sub(r'^\d?\s*[A-Za-zÁÉÍÓÚáéíóú]+\.?\s*(?=\d)', '', (x.get('cita') or '').strip())
            if ref: cita += f' ({ref})'
        elif tipo == 'Salmo responsorial':
            cita = (x.get('cita') or '').strip()
        texto = []
        if tipo == 'Salmo responsorial':
            resp = ''
            for q in pars:
                m = re.match(r'^R\.\s*(.+)$', q, flags=re.S)
                if m and not resp: resp = m.group(1).strip(); texto.append({'r': resp}); continue
                fin_r = bool(re.search(r'\s*R\.$', q))
                q = re.sub(r'\s*R\.$', '', q).strip()
                if q: texto.append(q)
                if fin_r and resp: texto.append({'r': resp})
        else:
            texto = pars
            if texto:   # «EN aquel tiempo» -> «En aquel tiempo»
                texto[0] = re.sub(r'^([¿¡«"]?)([A-ZÁÉÍÓÚÑÜ])([A-ZÁÉÍÓÚÑÜ]+)\b', lambda m: m.group(1) + m.group(2) + m.group(3).lower(), texto[0])
        fin = '' if tipo == 'Salmo responsorial' else ('Palabra del Señor.' if tipo == 'Evangelio' else 'Palabra de Dios.')
        lects.append({'tipo': tipo, 'cita': cita, 'texto': texto, 'fin': fin})
    if not any(l['tipo'] == 'Evangelio' for l in lects) or len(lects) < 2: return None
    return {'titulo': limpio(d.get('day_title') or ''), 'lecturas': lects}

EVENTO = re.compile(r'https://www\.ciudadredonda\.org/events/lecturas?-del?-[^"\s?#<>]*?_(\d{4}-\d{2}-\d{2})/')

def main():
    hoy = datetime.datetime.utcnow() + datetime.timedelta(hours=1)
    datos = {}
    if SALIDA.exists():
        try: datos = json.loads(SALIDA.read_text()).get('dias', {})
        except Exception: datos = {}
    vistos, nuevas = set(), 0
    def guardar(src, url, fecha=None):
        nonlocal nuevas
        f2, titulo, lects = analizar(src); fecha = fecha or f2
        tipos = [l['tipo'] for l in lects]
        if fecha and 'Evangelio' in tipos and len(lects) >= 2:
            datos[fecha] = {'titulo': titulo, 'lecturas': lects}; nuevas += 1; vistos.add(fecha)
            print('OK', fecha, titulo, tipos); return True
        return False
    for url in FUENTES:
        try:
            src = leer(url)
            # la página puede traer las lecturas o solo el enlace a la ficha del día: se siguen las fichas
            fichas = sorted({(m.group(1), m.group(0)) for m in EVENTO.finditer(urllib.parse.unquote(src))})
            if not guardar(src, url) and not fichas: print('AVISO: no hay lecturas en', url)
            for fecha, ev in fichas:
                if fecha in vistos: continue
                try:
                    if not guardar(leer(ev), ev, fecha): print('AVISO: lecturas incompletas en', ev)
                except Exception as e: print('AVISO:', ev, e)
        except Exception as e: print('AVISO:', url, e)
    # segunda versión: La Misa de cada día (hoy y mañana); si Ciudad Redonda no trajo ese día, sirve también de principal
    for n in (0, 1):
        dia = (hoy + datetime.timedelta(days=n)).strftime('%Y-%m-%d')
        try:
            v = mcd(dia)
            if v:
                base = datos.get(dia) or {'titulo': v['titulo'], 'lecturas': v['lecturas']}
                base['mcd'] = v; datos[dia] = base
                print('OK mcd', dia, v['titulo'], [l['tipo'] for l in v['lecturas']])
            else: print('AVISO: La Misa de cada día sin lecturas completas para', dia)
        except Exception as e: print('AVISO: La Misa de cada día', dia, e)
    lim = (hoy - datetime.timedelta(days=3)).strftime('%Y-%m-%d')
    datos = {d: v for d, v in sorted(datos.items()) if d >= lim}
    SALIDA.write_text(json.dumps({'actualizado': hoy.strftime('%Y-%m-%d %H:%M'), 'fuente': 'Leccionario · © Conferencia Episcopal Española', 'dias': datos}, ensure_ascii=False, indent=1))
    print(nuevas, 'lecturas leídas;', len(datos), 'días en el archivo:', ', '.join(datos))

if __name__ == '__main__': main()
