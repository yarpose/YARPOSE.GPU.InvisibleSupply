#!/usr/bin/env python3
"""Download openly licensed photos from Wikimedia Commons and bundle them for offline use.

    python3 tools/fetch_images.py              # fetch every stage, then rebuild
    python3 tools/fetch_images.py --only korea # redo one stage; --skip 1 drops the first candidate
    python3 tools/fetch_images.py --remove korea

Needs internet once. Python 3.8+, no packages. Only public-domain, CC0, CC BY and CC BY-SA
files are accepted, and author + licence are shown under each photo.
Pinned titles were found by web search; other stages use a search, so look at every photo
(open images/photos/) before you present it.
"""
import argparse, html, json, pathlib, re, subprocess, sys, time, urllib.parse, urllib.request
import os

ROOT = pathlib.Path(__file__).resolve().parent.parent
API = os.environ.get('COMMONS_API', 'https://commons.wikimedia.org/w/api.php')
AGENT = 'GPU-Traversal-offline-bundler/5.0 (educational visualisation; one-off download)'
EXT = {'image/jpeg': '.jpg', 'image/png': '.png'}

# pinned file titles come from tools/photo-list.json; the search terms are only a fallback
TERMS = {'intro': 'silicon wafer', 'brazil': 'quartz Brazil', 'china': 'polysilicon', 'malaysia': 'rare earth oxide', 'germany': 'BASF Ludwigshafen', 'japan': 'Czochralski silicon ingot', 'netherlands': 'ASML Veldhoven', 'usa': 'Applied Materials Santa Clara', 'taiwan': 'TSMC fab', 'korea': 'High Bandwidth Memory package', 'substrates': 'flip chip die', 'assembly': 'SMT assembly line', 'distribution': 'Singapore container terminal', 'end': 'data center server racks', 'conclusion': 'silicon wafer chips'}
PINNED = json.loads((ROOT / 'tools/photo-list.json').read_text(encoding='utf-8'))
# stages that already have their own images in images/ are left alone
OWN = {'intro', 'brazil', 'china', 'malaysia', 'netherlands', 'conclusion'}
WANTED = {k: (PINNED[k], TERMS[k]) for k in PINNED if k not in OWN}


def get(url, tries=3):
    for n in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': AGENT})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except OSError:
            if n == tries - 1:
                raise
            time.sleep(3 * (n + 1))


def query(params):
    params = dict(params, action='query', format='json', prop='imageinfo',
                  iiprop='url|mime|extmetadata', iiurlwidth=1280)
    data = json.loads(get(API + '?' + urllib.parse.urlencode(params)))
    pages = data.get('query', {}).get('pages', {}).values()
    return sorted(pages, key=lambda p: p.get('index', 0))


def plain(value):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', value or ''))).strip()


def usable(page):
    info = (page.get('imageinfo') or [None])[0]
    if not info or info.get('mime') not in EXT:
        return None
    meta = {k: v.get('value', '') for k, v in info.get('extmetadata', {}).items()}
    lic = plain(meta.get('LicenseShortName'))
    if not re.match(r'(?i)(public domain|pd\b|cc0|cc[ -]by(?![ -]?(nc|nd)))', lic) or re.search(r'(?i)\b(nc|nd)\b', lic):
        return None
    return {
        'title': page['title'],
        'download': info.get('thumburl') or info['url'],
        'ext': EXT[info['mime']],
        'credit': (plain(meta.get('Artist')) or 'Wikimedia Commons')[:80],
        'license': lic,
        'url': info.get('descriptionurl', ''),
    }


def candidates(stage):
    titles, terms = WANTED[stage]
    seen = set()
    groups = []
    if titles:
        groups.append(lambda: query({'titles': '|'.join(titles)}))
    groups.append(lambda: query({'generator': 'search', 'gsrnamespace': 6, 'gsrlimit': 15,
                                 'gsrsearch': 'filetype:bitmap ' + terms}))
    for group in groups:
        for page in group():
            item = usable(page)
            if item and item['title'] not in seen:
                seen.add(item['title'])
                yield item


def manifest():
    text = (ROOT / 'js/photos.js').read_text(encoding='utf-8')
    return json.loads(text[text.index('window.GPU_PHOTOS = ') + 20:].rstrip().rstrip(';'))


def save_manifest(data):
    (ROOT / 'js/photos.js').write_text(
        '/* Written by tools/fetch_images.py */\nwindow.GPU_PHOTOS = %s;\n'
        % json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')
    lines = ['# Photo credits', '']
    for stage, items in data.items():
        lines += ['- **%s**: %s, %s. %s' % (stage, i['credit'], i['license'], i['url']) for i in items]
    (ROOT / 'images/photos/CREDITS.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--only', choices=WANTED)
    ap.add_argument('--skip', type=int, default=0, help='skip this many candidates')
    ap.add_argument('--remove', choices=WANTED, help='remove the photos of one stage')
    args = ap.parse_args()
    data = manifest()
    photos = ROOT / 'images/photos'
    photos.mkdir(parents=True, exist_ok=True)
    failed = []
    if args.remove:
        data.pop(args.remove, None)
        for old in photos.glob(args.remove + '.*'):
            old.unlink()
        for old in photos.glob(args.remove + '-*'):
            old.unlink()
    else:
        for stage in ([args.only] if args.only else WANTED):
            try:
                picked = []
                for n, item in enumerate(candidates(stage)):
                    if n < args.skip:
                        continue
                    picked.append(item)
                    if len(picked) >= max(1, len(WANTED[stage][0])):
                        break
                if picked:
                    for old in photos.glob(stage + '*.*'):
                        old.unlink()
                    data[stage] = []
                    for n, item in enumerate(picked):
                        name = '%s-%d%s' % (stage, n + 1, item['ext'])
                        (photos / name).write_bytes(get(item['download']))
                        data[stage].append({'src': 'images/photos/' + name, 'credit': item['credit'],
                                            'license': item['license'], 'url': item['url']})
                        print('ok   %-13s %s  [%s]' % (stage, item['title'], item['license']))
                        time.sleep(1)
                else:
                    failed.append(stage)
                    print('none %-13s no suitably licensed result' % stage)
            except OSError as e:
                failed.append(stage)
                print('fail %-13s %s' % (stage, e))
            time.sleep(1)
    save_manifest(data)
    subprocess.run([sys.executable, str(ROOT / 'tools/build.py')], check=True)
    print('\n%d stage(s) have photos. Check them in images/photos/ before presenting.' % len(data))
    if failed:
        print('No photo for: ' + ', '.join(failed))
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
