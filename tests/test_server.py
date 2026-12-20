import http.cookiejar
import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.request import build_opener, HTTPCookieProcessor, Request
from urllib.error import HTTPError
from wsgiref.simple_server import make_server, WSGIRequestHandler

import server


class Quiet(WSGIRequestHandler):
    def log_message(self,*args):
        pass


class Client:
    def __init__(self, url):
        self.url=url
        self.http=build_opener(HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def __call__(self,path,**body):
        req=Request(self.url+path, json.dumps(body).encode() if body else None,{'Content-Type':'application/json'})
        with self.http.open(req) as r:
            return r.read() if 'svg' in r.headers['Content-Type'] else json.load(r)


class TestRoom(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        server.DB=Path(temp.name)/'test.db'
        server.PASSWORD='test-password'
        server.SECURE=False
        server.attempts.clear()
        server.init()
        srv=make_server('127.0.0.1',0,server.application,handler_class=Quiet)
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        url=f'http://127.0.0.1:{srv.server_port}/api/'
        self.admin,self.a,self.b=[Client(url) for _ in range(3)]
        self.admin('login',password=server.PASSWORD)
        self.id=self.admin('courses')['courses'][0]['id']
        self.vote='vote/'+self.id
        self.control='control/'+self.id
        self.screen='screen/'+self.id

    def test_vote(self):
        self.admin(self.control,action='open',poll='voto')
        for c in self.a,self.b:
            self.assertNotIn('counts',c(self.vote))
            c(self.vote,poll='voto',choice=1)
        self.a(self.vote,poll='voto',choice=0)
        self.assertEqual(self.admin(self.control)['counts'],[0,2,0])
        self.admin(self.control,action='closed',poll='voto')
        with self.assertRaises(HTTPError): self.a(self.vote,poll='voto',choice=1)
        self.assertNotIn('counts',self.a(self.screen))
        self.admin(self.control,action='results',poll='voto')
        self.assertEqual(self.a(self.screen)['counts'],[0,2,0])
        self.assertEqual(self.admin('report/'+self.id)[0]['n'],2)
        self.admin(self.control,action='reset',poll='voto')
        self.assertFalse(self.a(self.vote)['voted'])

    def test_privacy(self):
        for path in (self.control,'report/'+self.id,'doc/'+self.id,'courses'):
            with self.assertRaises(HTTPError) as e:self.a(path)
            self.assertEqual(e.exception.code,401)
        self.admin(self.control,action='slide',index=1)
        self.assertEqual(set(self.a(self.screen)['content']),{'body','title','image'})
        self.assertNotIn('content',self.a(self.vote))
        self.assertIn(b'<svg',self.a('qr/'+self.id))
        self.admin('logout',ok=True)
        with self.assertRaises(HTTPError): self.admin(self.control)

    def test_break(self):
        self.admin(self.control,action='break',seconds=600,message='Pausa')
        self.assertEqual(self.a(self.screen)['view'],'break')
        self.assertGreater(self.admin(self.control,action='pause')['remaining'],590000)
        self.assertGreater(self.admin(self.control,action='resume')['until'],0)
        self.assertEqual(self.a(self.vote)['phase'],'idle')

    def test_editor(self):
        doc=self.admin('doc/'+self.id)['doc']
        new=self.admin('courses',doc=doc)['id']
        self.assertNotEqual(new,self.id)
        doc['title']='Otro tema'
        self.admin(self.control,action='save',rev=1,doc=doc)
        self.assertNotEqual(self.admin('doc/'+new)['doc']['title'],doc['title'])
        with self.assertRaises(HTTPError): self.admin(self.control,action='save',rev=1,doc=doc)
        doc['slides'][0]['id']='voto'
        with self.assertRaises(HTTPError): self.admin('courses',doc=doc)
