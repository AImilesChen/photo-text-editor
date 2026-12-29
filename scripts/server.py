"""Local-only lab server: serve built pages, memory-only OCR and optional repair."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading,io,json,os,mimetypes,sys
import accounts
from urllib.parse import urlsplit
from PIL import Image
import numpy as np,cv2
from vision import scan,fill,lama_available

ROOT=Path('dist').resolve()
PORT=int(os.environ.get('PORT','4173'))
HOST='127.0.0.1:'+str(PORT)
ROUTES={i['path'] for i in json.loads(Path('design-handoff/source/pages.json').read_text(encoding='utf8'))[:9]}
SLOTS=threading.BoundedSemaphore(1)
DEEP=lama_available()

def decode(blob):
    with Image.open(io.BytesIO(blob),formats=['PNG','JPEG','WEBP']) as img:
        if max(img.size)>8192 or img.width*img.height>12000000 or getattr(img,'is_animated',False):
            raise ValueError()
        return cv2.cvtColor(np.asarray(img.convert('RGB')),cv2.COLOR_RGB2BGR)

class Handler(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*args):pass
    def setup(self):
        super().setup()
        self.connection.settimeout(30)
    def send(self,status,data,mime='application/json',cookie=None):
        if isinstance(data,dict):data=json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Cache-Control','no-store')
        if cookie is not None:self.send_header('Set-Cookie',cookie)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('X-Robots-Tag','noindex, nofollow')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; connect-src 'self' blob: data:; font-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:")
        self.end_headers()
        if self.command!='HEAD':
            try:self.wfile.write(data)
            except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):pass
    def do_HEAD(self):self.do_GET()
    def do_GET(self):
        if self.headers.get('Host')!=HOST:return self.send(403,{'error':'host'})
        name=urlsplit(self.path).path
        if name.startswith('/api/account/'):
            return accounts.respond(self,name[13:],HOST)
        if name=='/api/local':
            from readers import FILES,reader
            return self.send(200,{'ocr':'PP-OCRv4','readers':[key for key in FILES if reader(key)],'lama':DEEP})
        if name in ROUTES:name='/index.html' if name=='/' else name+'.html'
        elif not(name.startswith(('/assets/','/ocr/')) or name in {'/robots.txt','/sitemap.xml','/favicon.ico','/og-image.png'}):return self.send(404,{'error':'not_found'})
        file=(ROOT/name[1:]).resolve()
        if not file.is_relative_to(ROOT) or not file.is_file():return self.send(404,{'error':'not_found'})
        mime='text/javascript' if file.suffix in ('.js','.mjs') else mimetypes.guess_type(str(file))[0] or 'application/octet-stream'
        self.send(200,file.read_bytes(),mime)
    def do_POST(self):
        self.close_connection=True
        if self.path.startswith('/api/account/') and self.headers.get('Host')==HOST:
            return accounts.respond(self,self.path[13:],HOST)
        if self.headers.get('Host')!=HOST or self.headers.get('Origin')!='http://'+HOST or self.headers.get('Content-Type')!='application/octet-stream':
            return self.send(403,{'error':'origin'})
        if self.path not in ('/api/ocr','/api/repair'):return self.send(404,{'error':'not_found'})
        if not SLOTS.acquire(False):return self.send(429,{'error':'busy'})
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=12*1024*1024:return self.send(413,{'error':'size'})
            packet=self.rfile.read(size)
            if self.path=='/api/ocr':
                return self.send(200,{'lines':scan(decode(packet))})
            if not DEEP:return self.send(503,{'error':'model_unavailable'})
            n=int(self.headers['X-Image-Bytes'] or 0)
            if not 0<n<size:raise ValueError()
            im=decode(packet[:n])
            mask=decode(packet[n:])[:,:,0]
            if im.shape[:2]!=mask.shape:raise ValueError()
            result=fill(im,mask)
            self.send(200,cv2.imencode('.png',result)[1].tobytes(),'image/png')
        except (ValueError,TypeError,OSError,Image.DecompressionBombError):
            self.send(422,{'error':'invalid_image'})
        except Exception:
            self.send(500,{'error':'inference_failed'})
        finally:SLOTS.release()
if __name__=='__main__':
    accounts.migrate()
    print('Local editor on http://'+HOST, 'LaMa enabled:',DEEP)
    class LocalServer(ThreadingHTTPServer):
        request_queue_size=64
    LocalServer(('127.0.0.1',PORT),Handler).serve_forever()
