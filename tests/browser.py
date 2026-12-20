import sys,tempfile,threading
from pathlib import Path
from wsgiref.simple_server import make_server
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server
temp=tempfile.TemporaryDirectory()
server.DB=Path(temp.name)/'ci.db'
server.PASSWORD='prueba'
server.init()
srv=make_server('127.0.0.1',0,server.application)
threading.Thread(target=srv.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch()
 a=b.new_page();a.set_default_timeout(5500);a.on('pageerror',lambda e:print('ERR',e))
 root=f'http://127.0.0.1:{srv.server_port}'
 a.goto(root);a.fill('input','prueba');a.click('button');a.click('a.primary');a.wait_for_selector('#next')
 url=a.url.split('?')[1];v=b.new_page(viewport={'width':380,'height':800});v.goto(root+'/vote?'+url)
 r=b.new_page();r.goto(root+'/screen?'+url)
 a.keyboard.press('PageDown');a.click('#openNow');v.wait_for_selector('#opt1',timeout=6500);v.click('#opt1');v.get_by_text('Voto registrado',exact=False).wait_for(timeout=5000)
 a.click('#endNow');a.click('#reveal');r.get_by_text('1 · 100%').wait_for(timeout=6000)
 assert '10 %' in r.inner_text('body')
 a.locator('summary').filter(has_text='Descanso').click();a.click('#begin');r.wait_for_selector('.big',timeout=6000);a.click('#pause');a.click('#resume');a.click('#return')
 a.reload();a.wait_for_selector('#timer');print('Tiempo',a.inner_text('#timer'))
 a.click('a[href="/"]');a.click('#new');a.fill('#title','Prueba');a.fill('[data-key=title]','Título X');a.click('#save');a.wait_for_selector('#next');assert 'Título X' in a.inner_text('body')
 print('ok')
