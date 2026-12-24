# Check a posture file's quotes against the files they cite.
#
#   python3 -I verify-quotes.py <posture.json> <fetched folder>
#
# A quoted line names a file and a line range in the fetched folder, and the quote, with runs of
# whitespace folded to one space, must be found inside those lines. The folder must be the repository
# and commit the posture file names. A quote from a holder's page must cite a page save-page.py saved,
# with its address and date, and the saved text must be unchanged. A line with no quote records a search
# that found nothing, and must say what was searched.
#
# Prints one line per failure and a total; exits 1 on any failure. It checks that the words are there. It
# does not check that the statement beside them is a fair reading: that is a person's to confirm.
import hashlib, json, os, re, sys


def fold(text):
    return re.sub(r'\s+', ' ', text).strip()


def load(path, missing):
    if not os.path.isfile(path):
        return missing
    with open(path, encoding='utf8') as f:
        return json.load(f)


def problem(line, doc, root, source, pages):
    """What is wrong with one line, or None."""
    if 'quote' not in line:
        return 'no "quote" member (null records a search that found nothing)'
    quote = line['quote']
    if quote is None:
        return None if fold(line.get('searched') or '') else 'no quote, and nothing in "searched" says what was searched'
    if not fold(quote):
        return 'the quote is blank'
    path = os.path.realpath(os.path.join(root, line['path']))
    if not path.startswith(root + os.sep):
        return f'{line["path"]} is outside the fetched folder'
    if not os.path.isfile(path):
        return f'no file {line["path"]}'
    with open(path, 'rb') as f:
        raw = f.read()
    relative = os.path.relpath(path, root)
    if relative.startswith('_pages' + os.sep):
        page = pages.get(relative.replace(os.sep, '/'))
        if not page or not page.get('address') or not page.get('date'):
            return f'{line["path"]} has no address and date in _pages/pages.json'
        if hashlib.sha256(raw).hexdigest() != page.get('textSha256'):
            return f'{line["path"]} has changed since the page was saved'
    elif (source.get('repo'), source.get('commit')) != (doc.get('repo'), doc.get('commit')):
        return f'the folder holds {source.get("repo")} at {source.get("commit")}, not {doc.get("repo")} at {doc.get("commit")}'
    text = raw.decode('utf8', errors='replace').split('\n')
    start, end = line['start'], line['end']
    if not 1 <= start <= end <= len(text):
        return f'range {start}-{end} is outside {line["path"]} ({len(text)} lines)'
    if fold(quote) not in fold('\n'.join(text[start - 1:end])):
        where = [n + 1 for n, found in enumerate(text) if fold(quote)[:60] in fold(found)]
        return f'quote not in {line["path"]}:{start}-{end}; its first 60 characters are on lines {where[:5]}'
    return None


def main():
    if len(sys.argv) != 3:
        sys.exit('usage: verify-quotes.py <posture.json> <fetched folder>')
    data_file, root = sys.argv[1], os.path.realpath(sys.argv[2])
    doc = load(data_file, None)
    if not doc or not doc.get('lines'):
        sys.exit(f'{data_file}: no lines to check')
    source = load(os.path.join(root, '_source.json'), {})
    pages = {page['path']: page for page in load(os.path.join(root, '_pages', 'pages.json'), [])}
    failed = 0
    for number, line in enumerate(doc['lines']):
        found = problem(line, doc, root, source, pages)
        if found:
            failed += 1
            print(f'LINE {number} [{line.get("topic")}]: {found}')
    quoted = sum(1 for line in doc['lines'] if line.get('quote') is not None)
    print(f'{data_file}: {quoted} quoted lines, {len(doc["lines"]) - quoted} without a quote, {failed} failed')
    sys.exit(1 if failed else 0)


main()
