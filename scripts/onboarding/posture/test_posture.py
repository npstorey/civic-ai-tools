"""Tests for the posture tools: python3 scripts/onboarding/posture/test_posture.py

Offline: each tool runs as its own process with a stand-in for curl first on PATH, which answers from
files in a temporary folder and fails on any other address. Nothing is written outside that folder.
"""
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(HERE, '__fixtures__', 'holder-page.html')
REPO = 'example-org/example-mcp'
COMMIT = 'a' * 40
TERMS = 'https://data.example.org/terms'

README = """# Example server

It answers questions about one city's permits,
from 2015 to today.

No key is needed.
"""

# Answers `answers.json`'s entry for the address (its last argument): a file, a content type, and the
# address a redirect ends at. The arguments of each call are appended to `calls.jsonl`.
STAND_IN_CURL = """#!{python} -I
import json, os, shutil, sys
here = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[1:]
with open(os.path.join(here, 'calls.jsonl'), 'a') as f:
    f.write(json.dumps(argv) + '\\n')
with open(os.path.join(here, 'answers.json')) as f:
    answer = json.load(f).get(argv[-1])
if answer is None:
    sys.stderr.write('curl: (22) The requested URL returned error: 404')
    sys.exit(22)
if '-o' in argv:
    shutil.copyfile(answer['file'], argv[argv.index('-o') + 1])
    sys.stdout.write(answer['type'] + '\\n' + answer.get('final', argv[-1]))
else:
    with open(answer['file'], 'rb') as f:
        sys.stdout.buffer.write(f.read())
"""


class PostureTools(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.tmp = os.path.realpath(folder.name)
        self.root = os.path.join(self.tmp, 'fetched')
        self.bin = os.path.join(self.tmp, 'bin')
        os.makedirs(self.bin)
        self.write('bin/curl', STAND_IN_CURL.replace('{python}', sys.executable))
        os.chmod(os.path.join(self.bin, 'curl'), 0o755)
        self.answers({})

    def write(self, name, text):
        path = os.path.join(self.tmp, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w', encoding='utf8') as f:
            f.write(text)
        return path

    def read(self, name):
        with open(os.path.join(self.tmp, name), encoding='utf8') as f:
            return f.read()

    def answers(self, answers):
        self.write('bin/answers.json', json.dumps(answers))

    def tool(self, name, *argv):
        return subprocess.run([sys.executable, '-I', os.path.join(HERE, name), *argv], capture_output=True, text=True,
                              env={'PATH': self.bin + os.pathsep + '/usr/bin:/bin'}, cwd=self.tmp)

    def fetched(self):
        """A fetched folder, without a fetch."""
        self.write('fetched/README.md', README)
        self.write('fetched/_source.json', json.dumps({'repo': REPO, 'commit': COMMIT}))

    def posture(self, *lines, **changes):
        return self.write('posture.json', json.dumps({'server': 'example', 'repo': REPO, 'commit': COMMIT, 'lines': list(lines), **changes}))

    def check(self, *lines, **changes):
        return self.tool('verify-quotes.py', self.posture(*lines, **changes), self.root)

    def assertFails(self, done, words):
        self.assertEqual(done.returncode, 1, done.stdout + done.stderr)
        self.assertIn(words, done.stdout + done.stderr)

    def assertPasses(self, done):
        self.assertEqual(done.returncode, 0, done.stdout + done.stderr)


def line(quote='No key is needed.', path='README.md', start=6, end=6, **more):
    return {'topic': 'key', 'statement': 'The server needs no key.', 'quote': quote, 'path': path, 'start': start, 'end': end, **more}


NOT_FOUND = {'topic': 'privacy', 'statement': 'Not stated in the files read.', 'quote': None, 'searched': "grep -in 'privacy|log' README.md"}


class Quotes(PostureTools):
    def setUp(self):
        super().setUp()
        self.fetched()

    def test_a_quote_that_matches(self):
        done = self.check(line(), line("one city's permits, from 2015", start=3, end=4))
        self.assertPasses(done)
        self.assertIn('2 quoted lines, 0 without a quote, 0 failed', done.stdout)

    def test_a_quote_that_does_not_match(self):
        self.assertFails(self.check(line('A key is needed.')), 'quote not in README.md:6-6')

    def test_a_quote_on_other_lines_names_them(self):
        self.assertFails(self.check(line(start=3, end=4)), 'are on lines [6]')

    def test_a_range_outside_the_file_and_a_file_that_is_absent(self):
        done = self.check(line(end=60), line(start=0), line(path='docs/none.md'))
        self.assertFails(done, '3 failed')
        self.assertIn('no file docs/none.md', done.stdout)

    def test_a_search_that_found_nothing(self):
        done = self.check(NOT_FOUND)
        self.assertPasses(done)
        self.assertIn('0 quoted lines, 1 without a quote, 0 failed', done.stdout)

    def test_a_search_that_does_not_say_what_was_searched(self):
        self.assertFails(self.check({**NOT_FOUND, 'searched': ' '}), 'nothing in "searched"')
        self.assertFails(self.check({k: v for k, v in NOT_FOUND.items() if k != 'quote'}), 'no "quote" member')

    def test_a_blank_quote_and_an_empty_file_of_lines_do_not_pass(self):
        self.assertFails(self.check(line('  ')), 'the quote is blank')
        self.assertFails(self.check(), 'no lines to check')

    def test_a_path_outside_the_folder(self):
        self.write('outside.md', README)
        self.assertFails(self.check(line(path='../outside.md')), 'outside the fetched folder')

    def test_another_commit_than_the_folder_holds(self):
        self.assertFails(self.check(line(), commit='b' * 40), f'the folder holds {REPO} at {COMMIT}')


class HolderPages(PostureTools):
    def setUp(self):
        super().setUp()
        self.fetched()

    def save(self, *more):
        return self.tool('save-page.py', TERMS, self.root, '--name', 'terms', *more)

    def saved_from_file(self):
        self.assertPasses(self.save('--from-file', PAGE, '--date', '2026-12-01'))

    def quote_from_page(self, quote, number):
        return line(quote, path='_pages/terms.txt', start=number, end=number, topic='terms-holder')

    def number_of(self, words):
        return next(n for n, text in enumerate(self.read('fetched/_pages/terms.txt').split('\n'), 1) if words in text)

    def test_the_page_is_saved_as_text_with_its_address_and_date(self):
        self.saved_from_file()
        self.assertEqual(self.read('fetched/_pages/terms.txt').splitlines(), [
            'Example Data Office: Terms of use',
            'HomeData',
            'Terms of use',
            'You may reuse the data for any purpose, including commercial purposes, if you name the Example Data Office as the source.',
            'Do not send more than 10 requests a second.',
            'We keep request logs for 30 days & then delete them.'])
        entry, = json.loads(self.read('fetched/_pages/pages.json'))
        self.assertEqual((entry['path'], entry['address'], entry['date'], entry['readWith']), ('_pages/terms.txt', TERMS, '2026-12-01', 'a browser'))

    def test_a_quote_from_the_page_is_checked_the_same_way(self):
        self.saved_from_file()
        good = self.quote_from_page('We keep request logs for 30 days', self.number_of('request logs'))
        self.assertPasses(self.check(good))
        self.assertFails(self.check({**good, 'quote': 'We keep request logs for 90 days'}), 'quote not in _pages/terms.txt')

    def test_a_saved_page_that_was_edited(self):
        self.saved_from_file()
        self.write('fetched/_pages/terms.txt', self.read('fetched/_pages/terms.txt').replace('30 days', '90 days'))
        self.assertFails(self.check(self.quote_from_page('90 days', self.number_of('90 days'))), 'has changed since the page was saved')

    def test_a_page_with_no_address_and_date(self):
        self.write('fetched/_pages/terms.txt', 'Any words.\n')
        self.assertFails(self.check(self.quote_from_page('Any words.', 1)), 'no address and date')

    def test_a_page_read_from_its_address(self):
        self.answers({TERMS: {'file': PAGE, 'type': 'text/html; charset=utf-8', 'final': TERMS + '/en'}})
        self.assertPasses(self.save())
        entry, = json.loads(self.read('fetched/_pages/pages.json'))
        self.assertEqual((entry['address'], entry['redirectedTo'], entry['readWith']), (TERMS, TERMS + '/en', 'curl'))
        self.assertRegex(entry['date'], r'^\d{4}-\d{2}-\d{2}$')
        self.assertEqual(json.loads(self.read('bin/calls.jsonl'))[0], '-q')

    def test_what_is_not_saved(self):
        empty = self.write('empty.html', '<html><body><script>draw()</script><div id="app"></div></body></html>')
        broken = self.write('broken.html', '<p>Before</p><noscript>Never closed <p>After</p>')
        self.answers({TERMS: {'file': PAGE, 'type': 'application/pdf'}})
        self.assertFails(self.save(), 'application/pdf')
        self.answers({TERMS: {'file': empty, 'type': 'text/html'}})
        self.assertFails(self.save(), 'no text without a browser')
        self.answers({TERMS: {'file': broken, 'type': 'text/html'}})
        self.assertFails(self.save(), 'never closes')
        self.answers({})
        self.assertFails(self.save(), 'the page was not read')
        self.assertFails(self.save('--from-file', PAGE), 'needs --date')
        self.assertFails(self.save('--date', '2026-12-01'), 'goes with --from-file')
        self.assertFalse(os.path.exists(os.path.join(self.root, '_pages')))

    def test_a_saved_page_is_not_replaced(self):
        self.saved_from_file()
        self.assertFails(self.save('--from-file', PAGE, '--date', '2026-12-02'), 'exists already')


class Fetch(PostureTools):
    def serve(self, paths, **listing):
        tree = {'truncated': False, 'tree': [{'type': 'blob', 'path': p, 'size': size} for p, size in paths.items()], **listing}
        raw = f'https://raw.githubusercontent.com/{REPO}/{COMMIT}/'
        text = self.write('file.txt', README)
        self.answers({f'https://api.github.com/repos/{REPO}/git/trees/{COMMIT}?recursive=1': {'file': self.write('tree.json', json.dumps(tree)), 'type': ''},
                      **{raw + p.replace(' ', '%20'): {'file': text, 'type': ''} for p in paths}})
        return self.tool('fetch-repo.py', REPO, COMMIT, self.root)

    def test_the_text_files_at_the_commit(self):
        self.assertPasses(self.serve({'README.md': 90, 'DATA-SOURCES.json': 90, 'docs/how to.md': 90, 'src/index.ts': 90, 'src/index.test.ts': 90,
                                      'dist/index.js': 90, 'CHANGELOG.md': 500_000}))
        found = sorted(os.path.relpath(os.path.join(d, f), self.root) for d, _, files in os.walk(self.root) for f in files)
        self.assertEqual(found, ['DATA-SOURCES.json', 'README.md', '_source.json', 'docs/how to.md', 'src/index.ts'])
        self.assertPasses(self.check(line()))

    def test_what_is_refused(self):
        self.assertFails(self.serve({'README.md': 90}, truncated=True), 'truncated')
        self.assertFails(self.serve({'docs/../../outside.md': 90}), 'outside the folder')
        self.assertFalse(os.path.exists(os.path.join(self.tmp, 'outside.md')))
        self.assertFails(self.tool('fetch-repo.py', REPO, 'main', self.root), '40-character')


class DataTerms(PostureTools):
    def test_one_line_per_licence_that_passes_the_check(self):
        self.fetched()
        sources = [{'title': 'Permits', 'terms': {'license_name': 'Public domain', 'terms_url': 'https://data.example.org/a'}},
                   {'title': 'Parcels', 'terms': {'license_name': 'Public domain', 'terms_url': 'https://data.example.org/b'}},
                   {'id': 'streets', 'terms': {'license_name': 'CC BY 4.0'}}, {'id': 'maps'}]
        self.write('fetched/DATA-SOURCES.json', json.dumps({'sources': sources}, indent=2))
        posture = self.posture(line(), {'topic': 'licence-data', 'statement': 'DATA-SOURCES.json was not read.', 'quote': None, 'searched': 'nothing'})
        for _ in range(2):  # a second run adds nothing more
            self.assertPasses(self.tool('add-data-terms.py', posture, self.root))
            lines = json.loads(self.read('posture.json'))['lines']
            self.assertEqual([entry['quote'] for entry in lines], ['No key is needed.', '"license_name": "Public domain",', '"license_name": "CC BY 4.0"'])
        self.assertIn('lists 2 of its 4 data sources', lines[1]['statement'])
        self.assertIn('no terms address is listed', lines[2]['statement'])
        self.assertPasses(self.tool('verify-quotes.py', posture, self.root))


class Checklist(PostureTools):
    def render(self, *lines, front='-'):
        return self.tool('render-checklist.py', self.posture(*lines), front, 'out.md', self.root)

    def test_a_checklist_links_each_quote_to_what_it_cites(self):
        self.fetched()
        self.assertPasses(self.tool('save-page.py', TERMS, self.root, '--name', 'terms', '--from-file', PAGE, '--date', '2026-12-01'))
        front = self.write('front.md', '# Example\n\nIt needs no key ({{needs no key}}).\n')
        page = line('Do not send more than 10 requests a second.', path='_pages/terms.txt', start=5, end=5, topic='terms-holder', statement='The holder sets a rate limit.')
        self.assertPasses(self.render(line(), page, NOT_FOUND, front=front))
        out = self.read('out.md')
        self.assertIn('It needs no key (K1).', out)
        self.assertIn(f'[README.md:6](https://github.com/{REPO}/blob/{COMMIT}/README.md#L6)', out)
        self.assertIn(f'[{TERMS}, saved 2026-12-01, line 5 of its text]({TERMS})', out)
        self.assertIn('3 lines: 2 with a quote and a link, 1 that record a search that found nothing.', out)

    def test_nothing_is_written_when_a_quote_fails(self):
        self.fetched()
        self.assertFails(self.render(line('A key is needed.')), 'nothing was written')
        self.assertFalse(os.path.exists(os.path.join(self.tmp, 'out.md')))


if __name__ == '__main__':
    unittest.main()
