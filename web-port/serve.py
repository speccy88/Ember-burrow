"""Serve a private build on loopback with shared memory support."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cross-Origin-Opener-Policy','same-origin')
        self.send_header('Cross-Origin-Embedder-Policy','require-corp')
        super().end_headers()

    def translate_path(self, url):
        path = self.path.split('?')[0]
        if path in ('/', '/classic', '/classic.html'):
            path = '/classic.html'
        elif path in ('/classic/run', '/classic/run.html'):
            path = '/classic/run.html'
        else:
            return super().translate_path(url)
        return str(Path(__file__).resolve().parent / 'documents' / path[1:])

    def list_directory(self, path):
        self.send_error(404)

if __name__ == '__main__':
    from functools import partial
    public = Path(__file__).resolve().parent / 'public'
    ThreadingHTTPServer(('127.0.0.1',8080),partial(Handler,directory=str(public))).serve_forever()
