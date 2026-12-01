"""Shared helpers for the QA checks: local server, browser launch, result records."""
import http.server, socketserver, threading, os, functools, re, json, urllib.parse

QA = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(QA, 'shots')
os.makedirs(SHOTS, exist_ok=True)
CHROME = '/usr/bin/google-chrome'
ARGS = ['--no-sandbox', '--disable-gpu']
VIEWPORTS = [(390, 844), (768, 1024), (1440, 900), (1920, 1080)]


class Result:
    """One check outcome. status: PASS, FAIL, WARN, NA (could not test)."""
    def __init__(self, area, name, status, evidence='', owner='', where='', steps='', shot=''):
        self.area, self.name, self.status = area, name, status
        self.evidence, self.owner, self.where, self.steps, self.shot = evidence, owner, where, steps, shot

    def as_dict(self):
        return self.__dict__


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Target:
    """Serves the directory of the target index.html over http on a free port."""
    def __init__(self, target):
        self.raw = target
        if re.match(r'^https?://', target):
            self.url, self.root, self.server = target, None, None
            return
        path = os.path.abspath(target)
        if os.path.isdir(path):
            path = os.path.join(path, 'index.html')
        self.path = path
        self.root = os.path.dirname(path)
        handler = functools.partial(_Quiet, directory=self.root)
        socketserver.ThreadingTCPServer.allow_reuse_address = True
        self.server = socketserver.ThreadingTCPServer(('127.0.0.1', 0), handler)
        self.server.daemon_threads = True
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.port = self.server.server_address[1]
        self.url = f'http://127.0.0.1:{self.port}/{os.path.basename(path)}'
        self.origin = f'http://127.0.0.1:{self.port}'

    def stop(self):
        if self.server:
            self.server.shutdown()

    def with_query(self, q):
        return self.url + (('&' if '?' in self.url else '?') + q if q else '')


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def shot_rel(name):
    return f'shots/{name}'


def is_local(url, origin):
    return url.startswith(origin) or url.startswith('data:') or url.startswith('blob:')


def pct(sorted_list, q):
    if not sorted_list:
        return 0
    return sorted_list[min(len(sorted_list) - 1, int(len(sorted_list) * q))]
