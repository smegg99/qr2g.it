#!/usr/bin/env python3
# scripts/check-site.py
"""Check what bin/qr2git answers without JavaScript: every page in the sitemap, redirects and missing addresses."""

from html.parser import HTMLParser
import http.client
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import tempfile
import time
from urllib.parse import urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://qr2g.it'
TURNSTILE_KEY = 'check-site-key'
SITEMAP = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
START_SECONDS = 15


class Page(HTMLParser):
    """The parts of a page a reader without JavaScript gets."""

    def __init__(self, html):
        super().__init__()
        self.lang = self.title = self.text = ''
        self.meta, self.canonicals, self.h1, self.links, self.assets, self.ids = {}, [], [], [], [], set()
        self.inside = []
        self.feed(html)
        self.text = ' '.join(self.text.split())

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.ids.add(attrs.get('id'))
        if tag == 'html':
            self.lang = attrs.get('lang', '')
        elif tag == 'meta':
            self.meta[attrs.get('name', attrs.get('property'))] = attrs.get('content', '')
        elif tag == 'link':
            if attrs.get('rel') == 'canonical':
                self.canonicals.append(attrs['href'])
            else:
                self.assets.append(attrs['href'])
        elif tag == 'a' and 'href' in attrs:
            self.links.append(attrs['href'])
        elif tag in ('script', 'img') and attrs.get('src'):
            self.assets.append(attrs['src'])
        if tag == 'h1':
            self.h1.append('')
        elif tag == 'img' and 'h1' in self.inside:
            self.h1[-1] += attrs.get('alt', '')
        # An icon's own title is not the page's.
        if tag in ('h1', 'style', 'script', 'svg') or (tag == 'title' and 'svg' not in self.inside):
            self.inside.append(tag)

    def handle_data(self, data):
        if 'title' in self.inside:
            self.title += data
        elif not {'script', 'style', 'svg'} & set(self.inside):
            self.text += ' ' + data
            if 'h1' in self.inside:
                self.h1[-1] += data

    def handle_endtag(self, tag):
        if tag in self.inside:
            self.inside.remove(tag)


class Site:
    """The built binary on a free port, with a database of its own."""

    def __enter__(self):
        with socket.socket() as probe:
            probe.bind(('127.0.0.1', 0))
            self.address = f'127.0.0.1:{probe.getsockname()[1]}'
        self.folder = tempfile.TemporaryDirectory()
        config = json.loads((ROOT / 'config.json').read_text())
        config['server'].update(listen_addr=self.address, public_base_url=ORIGIN, trusted_proxy_mode='none')
        config['db'] = {'path': f'{self.folder.name}/check.sqlite', 'auto_migrate': True}
        # Nothing here may reach GitHub or Cloudflare, or carry a secret of this machine.
        config['github'].update(rest_base_url='http://127.0.0.1:9', token='')
        config['turnstile'].update(enabled=False, secret_key='', site_key=TURNSTILE_KEY)
        config['contact'] = {'email': '', 'catchall': ''}
        config['policy']['enabled'] = config['verifier']['enabled'] = False
        path = Path(self.folder.name) / 'config.json'
        path.write_text(json.dumps(config))
        self.log = (Path(self.folder.name) / 'log').open('w+')
        self.process = subprocess.Popen([ROOT / 'bin/qr2git', 'serve'], cwd=self.folder.name, env={**os.environ, 'CONFIG_PATH': str(path)},
                                        stdout=self.log, stderr=subprocess.STDOUT)
        deadline = time.monotonic() + START_SECONDS
        while True:
            try:
                self.get('/')
                return self
            except OSError:
                if self.process.poll() is not None or time.monotonic() > deadline:
                    self.log.seek(0)
                    log = self.log.read()
                    self.__exit__()
                    raise SystemExit(f'bin/qr2git did not start:\n{log}')
                time.sleep(0.1)

    def __exit__(self, *_):
        self.process.terminate()
        self.process.wait(timeout=START_SECONDS)
        self.log.close()
        self.folder.cleanup()

    def get(self, target, accept='text/html'):
        connection = http.client.HTTPConnection(self.address, timeout=10)
        connection.request('GET', target, headers={'Accept': accept})
        response = connection.getresponse()
        body = response.read()
        connection.close()
        return response.status, response.headers, body


def locale(namespace):
    return json.loads((ROOT / f'web/i18n/generated/en/{namespace}.json').read_text())[namespace]


def expected():
    """Each page's own title, description, heading and some of its text."""
    app, home, docs, top = locale('app'), locale('home'), locale('docs'), locale('top')
    return {
        '/': (home['metaTitle'], app['tagline'], app['name'], [app['tagline'], home['input']['submit'], top['terminal'], 'owner/repo']),
        '/docs': (f"{docs['title']} | qr2g.it", docs['intro'], docs['title'],
                  [docs[section]['title'] for section in ('short', 'create', 'batch', 'limits', 'statuses')] + ['curl -fsS https://qr2g.it/smegg99/qr2g.it']),
    }


def check_page(site, path, title, description, heading, passages):
    status, _, body = site.get(path)
    html = body.decode()
    page = Page(html)
    assert status == 200, (path, status)
    assert page.lang == 'en', (path, page.lang)
    assert page.canonicals == [ORIGIN + path] and page.meta.get('og:url') == ORIGIN + path, (path, page.canonicals, page.meta.get('og:url'))
    assert page.title == page.meta['og:title'] == title, (path, page.title)
    assert page.meta['description'] == page.meta['og:description'] == description, (path, page.meta['description'])
    assert [text.strip() for text in page.h1] == [heading], (path, page.h1)
    for passage in passages:
        assert ' '.join(passage.split()) in page.text, (path, 'Missing text', passage)
    assert 'noindex' not in page.meta.get('robots', ''), path
    assert not re.search(r'localhost|127\.0\.0\.1', html), (path, 'Local address')
    assert f'turnstileSiteKey:"{TURNSTILE_KEY}"' in html, (path, 'No Turnstile key')
    return page


def check_pages(site):
    status, headers, body = site.get('/sitemap.xml')
    assert status == 200 and 'xml' in headers['Content-Type'], (status, headers['Content-Type'])
    paths = [node.text.removeprefix(ORIGIN) for node in ET.fromstring(body).iter(SITEMAP + 'loc')]
    pages = expected()
    assert sorted(paths) == sorted(pages), paths
    read = {path: check_page(site, path, *pages[path]) for path in paths}

    links = {urljoin(ORIGIN + path, link) for path, page in read.items() for link in page.links}
    assets = {urljoin(ORIGIN, asset) for page in read.values() for asset in page.assets}
    assert {ORIGIN + '/docs', ORIGIN + '/'} <= links, 'The pages do not link to each other'
    for link in links:
        path, _, section = link.removeprefix(ORIGIN).partition('#')
        if section and path in read:
            assert section in read[path].ids, ('Broken section link', link)
    local = {urlsplit(target).path for target in links | assets if target.startswith(ORIGIN + '/')}
    for target in sorted(local):
        status, _, _ = site.get(target)
        assert status == 200, ('Broken link or asset', target, status)
    return len(read), len(local)


def check_other_addresses(site):
    # 404 and ZZZZZ are possible slugs, so a file of the site must not answer for them.
    for target in ('/nothing', '/nothing/x/y', '/docs/nothing', '/docs.html', '/index.html', '/404', '/404.html', '/ZZZZZ', '/_nuxt/nothing.js'):
        status, headers, body = site.get(target)
        page = Page(body.decode())
        assert status == 404 and locale('missing')['missing']['title'] in page.text and not page.canonicals, (target, status)
        assert headers['X-Robots-Tag'] == page.meta['robots'] == 'noindex', (target, headers['X-Robots-Tag'])
        status, _, body = site.get(target, accept='*/*')
        assert status == 404 and json.loads(body)['code'] == 'not_found', (target, status)
    status, headers, _ = site.get('/docs/?a=1')
    assert (status, headers['Location']) == (301, '/docs?a=1'), (status, headers['Location'])


if __name__ == '__main__':
    with Site() as running:
        pages, targets = check_pages(running)
        check_other_addresses(running)
    print(f'site: {pages} pages, {targets} links and assets, redirects and missing addresses')
