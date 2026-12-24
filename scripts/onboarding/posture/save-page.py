# Save the text of a holder's own page (its terms, privacy notice or key sign-up), with its address and
# date, so that a quote from it is checked the same way as a quote from the repository.
#
#   python3 -I save-page.py <https address> <fetched folder> [--name terms]
#   python3 -I save-page.py <https address> <fetched folder> --from-file page.html [--date YYYY-MM-DD]
#
# The first form reads the page with curl. The second takes a page saved from a browser, for a site that
# does not answer curl or that builds its text in the browser; the date is then the day it was saved.
#
# Written under <fetched folder>/_pages/: `<name>.txt`, the page's text, one line per paragraph, heading,
# list item or table cell, and an entry in `pages.json` with the address, the date and two hashes. A quote
# cites `_pages/<name>.txt` and its line numbers. The text is every word in the page's HTML, which can
# include words a browser hides. Links are not kept.
import argparse, datetime, hashlib, json, os, re, subprocess, sys, tempfile
from html.parser import HTMLParser
from urllib.parse import urlsplit

SKIPPED = {'script', 'style', 'noscript', 'template', 'svg'}
INLINE = {'a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'font', 'i', 'img', 'ins', 'kbd', 'mark',
          'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr'}


class Text(HTMLParser):
    """The words of a page: every element but the inline ones starts and ends a line."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.lines = ['']
        self.skipping = []

    def handle_starttag(self, tag, attrs):
        if tag in SKIPPED:
            self.skipping.append(tag)
        elif tag not in INLINE:
            self.lines.append('')

    def handle_startendtag(self, tag, attrs):
        if tag not in INLINE and tag not in SKIPPED:
            self.lines.append('')

    def handle_endtag(self, tag):
        if self.skipping:
            if tag == self.skipping[-1]:
                self.skipping.pop()
        elif tag not in INLINE:
            self.lines.append('')

    def handle_data(self, data):
        if not self.skipping:
            self.lines[-1] += data


def page_text(raw, content_type):
    kind = content_type.split(';')[0].strip().lower()
    if kind not in ('text/html', 'application/xhtml+xml', 'text/plain'):
        sys.exit(f'the address answers with {kind or "no content type"}, not a page of text: nothing was saved')
    named = re.search(r'charset=["\']?([\w-]+)', content_type) or re.search(r'charset=["\']?([\w-]+)', raw[:2048].decode('latin-1'))
    try:
        text = raw.decode(named.group(1) if named else 'utf-8', errors='replace')
    except LookupError:
        sys.exit(f'the page names a character set this tool does not know: {named.group(1)}')
    if kind == 'text/plain':
        lines = text.splitlines()
    else:
        parser = Text()
        parser.feed(text)
        parser.close()
        if parser.skipping:
            sys.exit(f'the page opens a <{parser.skipping[-1]}> that never closes, so words after it would be lost: nothing was saved')
        lines = parser.lines
    lines = [re.sub(r'\s+', ' ', line).strip() for line in lines]
    return '\n'.join(line for line in lines if line) + '\n'


def read_with_curl(address):
    with tempfile.TemporaryDirectory() as tmp:
        body = os.path.join(tmp, 'body')
        # -q first: curl reads no settings file.
        done = subprocess.run(['curl', '-q', '-g', '-sS', '--compressed', '--fail', '-L', '--max-redirs', '5', '--proto', '=https', '-m', '40',
                               '-o', body, '-w', '%{content_type}\n%{url_effective}', address], capture_output=True, text=True)
        if done.returncode != 0:
            sys.exit(f'the page was not read: {done.stderr.strip()}. Save it from a browser and use --from-file.')
        content_type, final = done.stdout.split('\n')
        with open(body, 'rb') as f:
            return f.read(), content_type, final


def main():
    parser = argparse.ArgumentParser(description="Save the text of a holder's page with its address and date.")
    parser.add_argument('address')
    parser.add_argument('folder')
    parser.add_argument('--name', help='the saved file\'s name, without .txt; default: made from the address')
    parser.add_argument('--from-file', help='a page saved from a browser (.html or .txt), in place of reading the address')
    parser.add_argument('--date', help='YYYY-MM-DD, the day the page was read; only with --from-file')
    args = parser.parse_args()
    parts = urlsplit(args.address)
    if parts.scheme != 'https' or not parts.hostname or parts.username:
        sys.exit('the address starts with https:// and carries no user name')
    if args.date and not args.from_file:
        sys.exit('--date goes with --from-file: a page read now has today\'s date')
    if args.from_file and not args.date:
        sys.exit('--from-file needs --date, the day the page was saved')
    date = args.date or datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    try:
        assert datetime.date.fromisoformat(date).isoformat() == date
    except (AssertionError, ValueError):
        sys.exit('--date is YYYY-MM-DD')
    name = args.name or re.sub(r'[^a-z0-9]+', '-', (parts.hostname + parts.path).lower()).strip('-')[:80]
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', name):
        sys.exit('--name is lowercase letters, digits and hyphens')

    pages = os.path.join(args.folder, '_pages')
    index_file = os.path.join(pages, 'pages.json')
    path = f'_pages/{name}.txt'
    if os.path.exists(os.path.join(args.folder, path)):
        sys.exit(f'{path} exists already; a saved page is not replaced. Give another --name.')
    if args.from_file:
        with open(args.from_file, 'rb') as f:
            raw = f.read()
        content_type, final = ('text/plain' if args.from_file.lower().endswith('.txt') else 'text/html'), args.address
    else:
        raw, content_type, final = read_with_curl(args.address)
    text = page_text(raw, content_type)
    if not text.strip():
        sys.exit('the page holds no text without a browser: nothing was saved. Save it from a browser and use --from-file.')

    os.makedirs(pages, exist_ok=True)
    index = []
    if os.path.exists(index_file):
        with open(index_file, encoding='utf8') as f:
            index = json.load(f)
    data = text.encode('utf8')
    with open(os.path.join(args.folder, path), 'wb') as f:
        f.write(data)
    index.append({'path': path, 'address': args.address, **({'redirectedTo': final} if final != args.address else {}), 'date': date,
                  'readWith': 'a browser' if args.from_file else 'curl',
                  'pageSha256': hashlib.sha256(raw).hexdigest(), 'textSha256': hashlib.sha256(data).hexdigest()})
    with open(index_file, 'w', encoding='utf8') as f:
        json.dump(index, f, indent=1, ensure_ascii=False)
    print(f'{path}: {text.count(chr(10))} lines, {len(text.split())} words, from {final}, {date}')


main()
