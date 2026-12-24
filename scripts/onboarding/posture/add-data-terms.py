# Add data-licence lines to a posture file from the repository's own DATA-SOURCES.json, where it has one:
# a list `sources`, each with `title` or `id` and `terms: { license_name, terms_url }`.
#
#   python3 -I add-data-terms.py <posture.json> <fetched folder>
#
# One line per distinct licence name, quoting the first place it appears, with how many sources carry it
# and the terms address listed beside it. Running it again replaces the lines it added before. An earlier
# line that said this file was not read is dropped.
import json, os, sys

FILE = 'DATA-SOURCES.json'


def main():
    if len(sys.argv) != 3:
        sys.exit('usage: add-data-terms.py <posture.json> <fetched folder>')
    data_file, folder = sys.argv[1:]
    with open(data_file, encoding='utf8') as f:
        doc = json.load(f)
    with open(os.path.join(folder, FILE), encoding='utf8') as f:
        text = f.read()
    lines = text.split('\n')
    sources = json.loads(text)['sources']
    groups = {}
    for source in sources:
        terms = source.get('terms') or {}
        groups.setdefault(terms.get('license_name'), []).append((source.get('title') or source.get('id'), terms.get('terms_url')))
    unnamed = len(groups.pop(None, []))

    def unread(line):
        return line['topic'] == 'licence-data' and line.get('quote') is None and 'DATA-SOURCES' in line.get('statement', '') + line.get('searched', '')

    kept = [line for line in doc['lines'] if line.get('origin') != FILE]
    doc['lines'] = [line for line in kept if not unread(line)]
    dropped = len(kept) - len(doc['lines'])
    for name, members in groups.items():
        encodings = [json.dumps(name), json.dumps(name, ensure_ascii=False)]
        at = next((n for n, line in enumerate(lines, 1) if any(f'"license_name": {e}' in line for e in encodings)), None)
        if at is None:
            sys.exit(f'{FILE}: no single line holds "license_name": {json.dumps(name)}; add this licence by hand')
        addresses = sorted({address for _, address in members if address})
        more = f' and {len(addresses) - 1} more' if len(addresses) > 1 else ''
        beside = f'the terms address beside it is {addresses[0]}{more}' if addresses else 'no terms address is listed'
        statement = f'The repository\'s data-sources file lists {len(members)} of its {len(sources)} data sources with this licence wording (the first is "{members[0][0]}"); {beside}.'
        doc['lines'].append({'topic': 'licence-data', 'statement': statement, 'quote': lines[at - 1].strip(), 'path': FILE, 'start': at, 'end': at, 'origin': FILE})
    with open(data_file, 'w', encoding='utf8') as f:
        json.dump(doc, f, indent=1, ensure_ascii=False)
    print(f'{data_file}: added {len(groups)} licence lines from {len(sources)} sources, {unnamed} of them with no licence name; dropped {dropped} lines that said the file was unread')


main()
