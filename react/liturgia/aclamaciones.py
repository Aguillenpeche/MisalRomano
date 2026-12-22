"""Complementa únicamente las fechas de la descarga diaria con la aclamación del Leccionario.
Nunca se modifica lecturas.json. Los PDF se procesan en memoria en la tarea de publicación.
"""
import datetime as dt
import hashlib, json, os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlparse

MESES = 'Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre'.split()
SEMANA = 'LUNES MARTES MIÉRCOLES JUEVES VIERNES SÁBADO DOMINGO'.split()
MAD = 'https://oracionyliturgia.archimadrid.org/wp-content/uploads/'
CEE = 'https://www.conferenciaepiscopal.es/liturgia/'
ENC = re.compile(r'(?im)^\s*(lunes|martes|miércoles|jueves|viernes|sábado|domingo),?\s*(\d{1,2}) de (\w+) de (\d{4})\s*$')
EV = re.compile(r'(?im)^(?:\+ ?)?(?:(?:Comienzo|Lectura) del santo Evangelio según san |EVANGELIO[ \t]+)(Mateo|Marcos|Lucas|Juan|Mt|Mc|Lc|Jn)[ \t]+(\d+[, \t\d.a-d–—-]*\d[a-d]?)\.?[ \t]*$')
def limpiar(t):
    return '\n'.join(re.sub(r'\s+',' ',l.strip()).strip('*# ') for l in t.replace('\xad','').replace('\x0c','\n').splitlines() if l.strip())
def parte(t,url,oficial=False):
    # Rechazar celebraciones múltiples o formatos desconocidos, en lugar de mezclar sus textos.
    t=limpiar(t)
    evs=list(EV.finditer(t))
    if len(evs)!=1:return None
    ev=evs[0]
    antes=t[:ev.start()]
    if oficial:
        partes=re.split(r'(?im)^(?=(?:Aleluya|Versículo antes del Evangelio)\b)',antes)
    else:
        partes=re.split(r'(?im)^ACLAMACIÓN ANTES DEL EVANGELIO\s*\n',antes)
    if len(partes)!=2:return None
    cabecera, resto=partes
    # Eliminar cabeceras de página y detenerse en el título del Evangelio.
    resto=re.split(r'(?im)^(?:EVANGELIO\b|(?:Arquidiócesis|Archidiócesis|Arzobispado) de Madrid|LECTURAS DE LA MISA|\d+ / \d+)',resto)[0]
    lineas=[l.strip() for l in resto.splitlines() if l.strip()]
    if len(lineas)<3:return None
    r=re.match(r'^(?:Aleluya|Versículo antes del Evangelio)\s*(.*)$',lineas[0],re.I)
    if not r:return None
    if oficial and lineas[0].lower().startswith('versículo'):
        textos = re.split(r'(?m)^V\.\s+',resto)
        if len(textos)!=2:return None
        verso = textos[1].strip()
        if not (4<len(verso)<900) or 'aleluya' in verso.lower() or '[' in verso:return None
        return dict(ref=r[1],respuesta='',verso=verso,evangelio=ev[1]+' '+ev[2],url=url)
    if not re.match(r'^(?:R[./]+|℟\.?)\s*',lineas[1]):return None
    respuesta=re.sub(r'^(?:R[./]+|℟\.?)\s*','',lineas[1])
    final=re.split(r'\s+(?:R[./]+|℟\.?)(?:\s|$)', '\n'.join(lineas[2:]),maxsplit=1)
    if len(final)!=2:return None
    verso=re.sub(r'^(?:V[./]+|℣\.?)\s*','',final[0]).strip()
    if not (5<=len(verso)<=900 and 2<len(respuesta)<210) or re.search(r'(?i)lectura del|evangelio|www\.|\[\d+\]|[<>]',verso):return None
    extra=dict(ref=r[1],respuesta=respuesta,verso=verso,evangelio=ev[1]+' '+ev[2],url=url)
    if re.search(r'(?m)^SECUENCIA\b',cabecera):
        seq=re.split(r'(?m)^SECUENCIA[^\n]*',cabecera)[-1]
        seq='\n'.join(l for l in seq.splitlines() if l.strip() and not re.search(r'\[\d+\]|Leccionario|(?:Arqui|Archi)diócesis|www\.|\d+ / \d+|LECTURAS DE LA MISA',l,re.I))
        if 160<len(seq)<4700:extra['secuencia']=seq
    return extra

def mes_texto(t,url,y,m):
    t=limpiar(t)
    heads=list(ENC.finditer(t))
    salida={}
    for i,head in enumerate(heads):
        if head[3].title()!=MESES[m-1] or int(head[4])!=y:continue
        d=dt.date(y,m,int(head[2]))
        if head[1].upper()!=SEMANA[d.weekday()]:continue
        cuerpo=t[head.end():heads[i+1].start() if i+1<len(heads) else None]
        item=parte(cuerpo,url)
        if item:salida[d.isoformat()]=item
    return salida

def pdf(url,huella=''):
    with urlopen(Request(url,headers={'User-Agent':'MisalRomano/lecturas'}),timeout=7) as res:
        if urlparse(res.geturl()).hostname != urlparse(url).hostname:raise ValueError('Origen PDF inesperado')
        raw=res.read(16_000_001)
    if not raw.startswith(b'%PDF-') or len(raw)>16_000_000:raise ValueError('PDF no válido')
    if huella and hashlib.sha256(raw).hexdigest()!=huella:raise ValueError('Ha cambiado el Leccionario')
    if shutil.which('pdftotext'):
        return subprocess.run(['pdftotext','-layout','-','-'],input=raw,timeout=10,check=True,stdout=subprocess.PIPE).stdout.decode('utf-8')
    from pypdf import PdfReader
    from io import BytesIO
    return '\n'.join(p.extract_text() for p in PdfReader(BytesIO(raw)).pages[:82])
def boletin(ym):
    y,m=map(int,ym.split('-'))
    anterior=dt.date(y,m,1)-dt.timedelta(days=1)
    for sub in (anterior.strftime('%Y/%m/'), f'{y}/{m:02}/'):
        url=MAD+sub+MESES[m-1]+'_'+str(y)+'.pdf'
        try:
            extras=mes_texto(pdf(url),url,y,m)
            if extras:return extras
        except Exception as e: print('Madrid',ym,str(e)[:84])
    return {}
def volumen(item):
    fecha,ed=item
    if not re.fullmatch(r'[a-z0-9]+\.pdf',ed['pdf']):return {}
    url=CEE+ed['pdf']
    try:
        extra=parte(pdf(url,ed['sha']),url,True)
        if extra:return {fecha:extra}
    except Exception as e: print('CEE',ed['pdf'],str(e)[:80])
    return {}

def publicar(ruta,entrada):
    fechas=json.loads(Path(entrada).read_text())
    out={}
    with ThreadPoolExecutor(max_workers=5) as pool:
        for datos in pool.map(boletin,sorted(set(k[:7] for k in fechas))[-2:]):out.update(datos)
        for datos in pool.map(volumen,[(k,v) for k,v in fechas.items() if v]):
            for k,v in datos.items():
                if out.get(k,{}).get('secuencia') and not v.get('secuencia'):continue
                out[k]=v
    out={k:v for k,v in out.items() if k in fechas}
    print('Aclamaciones con evangelio identificado',sorted(out))
    Path(ruta).write_text(json.dumps({'version':1,'dias':out},ensure_ascii=False)+'\n')
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        if not shutil.which('pdftotext'):
            # Lector alternativo en las imágenes de compilación sin Poppler.
            subprocess.run([sys.executable,'-m','pip','install','--disable-pip-version-check','--no-deps','--only-binary=:all:','--target',tmp,'pypdf==6.12.0'],timeout=24,check=True)
            sys.path.insert(0,tmp)
        publicar(*sys.argv[1:])
