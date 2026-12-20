"""ClassPilot · aplicación WSGI. Una sala independiente por clase."""
import os, json, time, secrets, hashlib, sqlite3, re, threading
from pathlib import Path
from urllib.parse import urlsplit
from http.cookies import SimpleCookie
from contextlib import closing
from reportlab.graphics.barcode.qrencoder import QRCode, QRErrorCorrectLevel

ROOT = Path(__file__).resolve().parent
DB = Path(os.getenv('DATA_DIR', ROOT / 'data')) / 'aula.db'
PASSWORD = os.getenv('ADMIN_PASSWORD', '')
URL = os.getenv('PUBLIC_URL', '').rstrip('/')
SECURE = URL.startswith('https://')
MAX = 32 * 1024 * 1024
attempts = {}
lock = threading.Lock()


def connect():
    db = sqlite3.connect(DB, timeout=8)
    db.row_factory = sqlite3.Row
    return db


def init():
    DB.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect()) as db, db:
        db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS courses(
          id TEXT PRIMARY KEY, doc TEXT, compact TEXT, rev INTEGER DEFAULT 1,
          slide INTEGER DEFAULT 0, poll TEXT DEFAULT '', phase TEXT DEFAULT 'idle',
          view TEXT DEFAULT 'slide', until INTEGER DEFAULT 0, remaining INTEGER DEFAULT 0,
          message TEXT DEFAULT 'Pausa');
        CREATE TABLE IF NOT EXISTS votes(
          room TEXT, poll TEXT, voter TEXT, choice INTEGER,
          PRIMARY KEY(room,poll,voter));
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, expires INTEGER);
        """)
        if not db.execute('SELECT 1 FROM courses').fetchone():
            add(db, json.loads((ROOT / 'examples/demo.json').read_text()))


def check(ok, msg='Datos inválidos'):
    if not ok:
        raise ValueError(msg)


def string(s, n=500):
    return isinstance(s, str) and 0 < len(s.strip()) <= n


def validate(doc):
    check(isinstance(doc, dict) and string(doc.get('title'), 150))
    slides = doc.get('slides')
    check(isinstance(slides, list) and 1 <= len(slides) <= 300, 'Usá entre 1 y 300 diapositivas')
    ids = set()
    for s in slides:
        check(isinstance(s, dict) and string(s.get('title'), 220), 'Falta un título')
        key = s.get('id')
        check(isinstance(key, str) and re.fullmatch('[a-zA-Z0-9_-]{1,64}',key) and key not in ids, 'Revisá los identificadores')
        ids.add(key)
        check(type(s.get('minutes')) is int and 1 <= s['minutes'] <= 240, 'Revisá los minutos')
        for k in ['body','notes','extra','short','copy','answer']:
            check(isinstance(s.get(k,''),str))
        img=s.get('image','')
        check(isinstance(img,str) and (not img or re.fullmatch(r'data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+',img)), 'Imagen no admitida')
        if 'question' in s:
            opts=s.get('options')
            check(string(s['question']) and isinstance(opts,list) and 2<=len(opts)<=8 and all(string(o,180) for o in opts) and len(set(opts))==len(opts),'Usá de 2 a 8 opciones distintas')


def compact(doc):
    # Evitá leer las imágenes y las notas en cada consulta de un alumno.
    return json.dumps([{k:s[k] for k in ('id','question','options') if k in s} for s in doc['slides']])


def add(db, doc):
    validate(doc)
    key=secrets.token_urlsafe(16)
    db.execute('INSERT INTO courses(id,doc,compact) VALUES(?,?,?)',(key,json.dumps(doc,ensure_ascii=False),compact(doc)))
    return key


def qr_svg(link):
    qr=QRCode(None,QRErrorCorrectLevel.M)
    qr.addData(link)
    qr.make()
    n=qr.getModuleCount()
    path=''.join(f'M{x+4} {y+4}h1v1h-1z' for y in range(n) for x in range(n) if qr.isDark(y,x))
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n+8} {n+8}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="{path}"/></svg>'.encode()


def state(db,r,slides,voter,mode):
    admin=mode=='control'
    out=dict(phase=r['phase'], rev=r['rev'])
    if mode!='vote':
        out.update({k:r[k] for k in ['slide','view','until','remaining','message']})
        out['now']=int(time.time()*1000)
    if mode=='screen' and r['view']=='slide':
        s=slides[r['slide']]
        out['content']={k:s.get(k,'') for k in ['title','body','image']}
    if mode=='screen' and r['view']!='poll':
        return out
    if not r['poll']:
        return out
    p=next(s for s in slides if s['id']==r['poll'])
    out.update(poll=r['poll'],question=p['question'],options=p['options'])
    counts=[0]*len(p['options'])
    for v in db.execute('SELECT choice,count(*) AS n FROM votes WHERE room=? AND poll=? GROUP BY choice',(r['id'],r['poll'])):
        counts[v['choice']]=v['n']
    out['total']=sum(counts)
    if admin or r['phase']=='results':
        out['counts']=counts
    if mode=='vote':
        out['voted']=bool(db.execute('SELECT 1 FROM votes WHERE room=? AND poll=? AND voter=?',(r['id'],r['poll'],voter)).fetchone())
    return out


def change(db,r,slides,b):
    action=b['action']
    room=r['id']
    def update(sql,*args):
        db.execute('UPDATE courses SET '+sql+' WHERE id=?',(*args,room))
    if action=='save':
        doc=b['doc']
        validate(doc)
        check(b['rev']==r['rev'],'Hay una versión más reciente. Recargá la página.')
        check(r['phase']!='open','Cerrá la encuesta antes de editar')
        for old in slides:
            if db.execute('SELECT 1 FROM votes WHERE room=? AND poll=?',(room,old['id'])).fetchone():
                new=next((s for s in doc['slides'] if s['id']==old['id']),{})
                check(all(old.get(k)==new.get(k) for k in ['question','options']),'Hay votos asociados. Duplicá la clase o borrá esos resultados primero.')
        update("doc=?,compact=?,rev=rev+1,slide=0,poll='',phase='idle',view='slide'",json.dumps(doc,ensure_ascii=False),compact(doc))
    elif action=='slide':
        check(b.get('rev',r['rev'])==r['rev'],'Recargá la clase')
        check(type(b['index']) is int and 0<=b['index']<len(slides))
        update("slide=?,view='slide'",b['index'])
    elif action=='open':
        check(any(s['id']==b['poll'] and s.get('question') for s in slides))
        update("poll=?,phase='open',view='poll'",b['poll'])
    elif action in ['closed','results','reset']:
        check(r['poll'] and b['poll']==r['poll'],'La encuesta activa cambió')
        if action=='reset':
            db.execute('DELETE FROM votes WHERE room=? AND poll=?',(room,r['poll']))
            action='closed'
        update("phase=?,view='poll'",action)
    elif action=='view':
        check(b['view'] in ['slide','poll','break'])
        update('view=?',b['view'])
    elif action=='break':
        check(type(b['seconds']) is int and 0<b['seconds']<=14400 and string(b['message'],120))
        update("view='break',until=?,remaining=0,message=?",int(time.time()*1000)+b['seconds']*1000,b['message'])
    elif action=='pause':
        update('remaining=?,until=0',max(0,r['until']-int(time.time()*1000)) if r['until'] else r['remaining'])
    elif action=='resume':
        if r['remaining']:
            update('until=?,remaining=0',int(time.time()*1000)+r['remaining'])
    else:
        raise ValueError('Acción desconocida')


def handle(e,headers,db):
    path=e['PATH_INFO']
    post=e['REQUEST_METHOD']=='POST'
    if post:
        check(e.get('CONTENT_TYPE','').split(';')[0]=='application/json')
        check(not e.get('HTTP_ORIGIN') or urlsplit(e['HTTP_ORIGIN']).netloc==e.get('HTTP_HOST'),'Origen inválido')
        size=int(e.get('CONTENT_LENGTH') or 0)
        check(0<size<=MAX,'La clase supera los 32 MB')
        b=json.loads(e['wsgi.input'].read(size))
        check(isinstance(b,dict))
    elif path in ['/','/vote','/screen','/app.js','/style.css']:
        f=ROOT/'web'/(path[1:] if '.' in path else 'index.html')
        return f.read_bytes(),{'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript'}[f.suffix]
    cookies=SimpleCookie(e.get('HTTP_COOKIE',''))
    def cookie(k):
        return cookies[k].value if k in cookies else ''
    def issue(k,v,age):
        headers.append(('Set-Cookie',f'{k}={v}; HttpOnly; Path=/; SameSite=Lax; Max-Age={age}'+('; Secure' if SECURE else '')))
    token=hashlib.sha256(cookie('admin').encode()).hexdigest()
    now=int(time.time())
    if post:
        db.execute('BEGIN IMMEDIATE')
    else:
        db.execute('BEGIN')
    if path=='/api/login' and post:
        ip=e.get('REMOTE_ADDR')
        with lock:
            recent=[t for t in attempts.get(ip,[]) if now-t<60]
            check(len(recent)<10,'Esperá un minuto antes de volver a intentar')
            attempts[ip]=recent+[now]
        check(PASSWORD and secrets.compare_digest(b['password'].encode(),PASSWORD.encode()),'Clave incorrecta')
        raw=secrets.token_urlsafe(32)
        db.execute('DELETE FROM sessions WHERE expires<?',(now,))
        db.execute('INSERT INTO sessions VALUES(?,?)',(hashlib.sha256(raw.encode()).hexdigest(),now+43200))
        issue('admin',raw,43200)
        return {}
    if path.startswith('/api/vote/') or path.startswith('/api/screen/') or path.startswith('/api/qr/'):
        mode=path.split('/')[2]
        voter=cookie('participant')
        if not voter:
            voter=secrets.token_urlsafe(20)
            issue('participant',voter,2592000)
    else:
        if not db.execute('SELECT 1 FROM sessions WHERE token=? AND expires>?',(token,now)).fetchone():
            raise PermissionError()
        mode='control'
        voter=''
    if path=='/api/logout' and post:
        db.execute('DELETE FROM sessions WHERE token=?',(token,))
        issue('admin','',0)
        return {}
    if path=='/api/courses':
        if post:
            return dict(id=add(db,b['doc']))
        return dict(base=URL,courses=[dict(id=r['id'],title=r['title']) for r in db.execute("SELECT id,json_extract(doc,'$.title') AS title FROM courses ORDER BY rowid DESC")])
    room=path.split('/')[-1]
    r=db.execute('SELECT id,rev,slide,poll,phase,view,until,remaining,message,compact FROM courses WHERE id=?',(room,)).fetchone()
    check(r,'Sala inexistente')
    slides=json.loads(r['compact'])
    if mode=='screen' and r['view']=='slide':
        if e.get('QUERY_STRING')==f"seen={r['rev']}-{r['slide']}":
            return {'unchanged':True}
        slides=json.loads(db.execute('SELECT doc FROM courses WHERE id=?',(room,)).fetchone()[0])['slides']
    if mode=='vote' and post:
        check(r['phase']=='open' and b['poll']==r['poll'],'La encuesta ya cambió')
        p=next(s for s in slides if s['id']==r['poll'])
        check(type(b['choice']) is int and 0<=b['choice']<len(p['options']) and cookie('participant'),'Activá las cookies y recargá')
        db.execute('INSERT OR IGNORE INTO votes VALUES(?,?,?,?)',(room,r['poll'],voter,b['choice']))
    if mode=='control':
        if path.startswith('/api/doc/'):
            return dict(doc=json.loads(db.execute('SELECT doc FROM courses WHERE id=?',(room,)).fetchone()[0]),rev=r['rev'])
    if mode=='qr':
        base=URL or e['wsgi.url_scheme']+'://'+e['HTTP_HOST']
        return qr_svg(base+'/vote?room='+room),'image/svg+xml'
    if mode=='control':
        if path.startswith('/api/report/'):
            return [dict(x) for x in db.execute('SELECT poll,choice,count(*) AS n FROM votes WHERE room=? GROUP BY poll,choice',(room,))]
        if post:
            change(db,r,slides,b)
            r=db.execute('SELECT id,rev,slide,poll,phase,view,until,remaining,message,compact FROM courses WHERE id=?',(room,)).fetchone()
    return state(db,r,slides,voter,mode)


def application(e,start):
    headers=[('Cache-Control','no-store'),('X-Content-Type-Options','nosniff'),('Referrer-Policy','no-referrer'),('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")]
    status='200 OK'
    try:
        with closing(connect()) as db,db:
            result=handle(e,headers,db)
    except PermissionError:
        status,result='401 Unauthorized',dict(error='Iniciá sesión')
    except (ValueError,KeyError,TypeError,AttributeError) as err:
        status,result='400 Bad Request',dict(error=str(err) if type(err)==ValueError else 'Revisá los datos')
    if isinstance(result,tuple):
        body,mime=result
    else:
        body,mime=json.dumps(result,ensure_ascii=False).encode(),'application/json'
    start(status,headers+[('Content-Type',mime),('Content-Length',str(len(body)))])
    return [body]


if __name__=='__main__':
    from wsgiref.simple_server import make_server
    if not PASSWORD:
        PASSWORD=secrets.token_urlsafe(12)
        print('Clave temporal del docente:',PASSWORD,flush=True)
    init()
    port=int(os.getenv('PORT',8000))
    print('Abrí http://localhost:'+str(port),flush=True)
    make_server(os.getenv('HOST','127.0.0.1'),port,application).serve_forever()
