# Render one server's posture checklist (markdown) from its posture file.
#
#   python3 -I render-checklist.py <posture.json> <front.md, or -> <out.md> <fetched folder> [--index]
#
# It runs verify-quotes.py first and writes nothing if a line fails, so a checklist that says its quotes
# were checked was checked. Every line gets an id (a letter prefix for its topic and a number), a box to
# tick, the statement, the quote, and a link to the file and lines at the commit read, or to the holder's
# page with the date it was saved. Lines are grouped in two parts:
# the ones that decide hosting and the inventory entry, then the ones that describe the source.
# `--index` also prints the ids and statements of part 1, for writing the front summary.
import json, os, re, subprocess, sys

PART1 = [
    ('status', 'ST', 'Release status'),
    ('not-on-npm', 'NP', 'Why it is not on npm'),
    ('modes', 'M', 'Modes'),
    ('key', 'K', 'Keys and tokens'),
    ('outbound', 'O', 'Hosts the running server contacts'),
    ('sent', 'S', 'What a call sends out'),
    ('disk', 'D', 'What it writes and downloads'),
    ('native', 'N', 'What it needs to run'),
    ('hosting', 'H', 'Transports and hosting'),
    ('privacy', 'P', 'Logging and privacy'),
    ('licence-code', 'LC', "The code's licence"),
    ('licence-data', 'LD', "The data's terms"),
    ('terms-holder', 'TH', "The holder's own terms page"),
    ('privacy-holder', 'PH', "What the holder's own pages say about people's data"),
    ('conflict', 'X', 'Where the README and the source disagree'),
]
PART2 = [
    ('covers', 'C', 'What it covers'),
    ('publisher', 'B', 'Who publishes it'),
    ('tools', 'TL', 'Tools'),
    ('config', 'CF', 'Settings (environment variables)'),
    ('freshness', 'F', 'How current the data is'),
    ('limits', 'L', 'Limits and known outages'),
    ('disclaimers', 'DI', 'Caveats the server states'),
]

def fold(text):
    return re.sub(r'\s+', ' ', text).strip()

def probe_block(folder):
    s = json.load(open(os.path.join(folder, 'summary.json'), encoding='utf8'))
    c = json.load(open(os.path.join(folder, 'capture.json'), encoding='utf8'))['_meta']
    sc = json.load(open(os.path.join(folder, 'static-scan.json'), encoding='utf8'))
    i = s['install']
    env = c.get('environment', {})
    rows = [
        ('Package and version', f"`{s['target']}`, captured {s['captureDate']}"),
        ('Commit the package was built from (npm `gitHead`)', f"`{c.get('gitHead')}`"),
        ('How it was run', 'installed with `npm install --ignore-scripts` into a fresh temporary folder, started over stdio with an empty home folder; variables set: ' + (', '.join(f'`{k}`' for k in env if k != 'HOME') or 'none')),
        ('Tools listed', str(s['toolCount'])),
        ('Hash of the tool list (the router\'s `toolsSha256`)', f"`{s['toolsSha256']}`"),
        ('Tool members the hash leaves out', ', '.join(f'`{x}`' for x in s['toolMembersNotHashed']) or 'none'),
        ('Sends `instructions` text when it starts', 'yes' if s['sendsInstructions'] else 'no'),
        ('Serves prompts / resources', f"{'yes' if s['servesPrompts'] else 'no'} / {'yes' if s['servesResources'] else 'no'}"),
        ('Commands the package installs', ', '.join(f'`{k}`' for k in i['bins'])),
        ('Node version asked for', f"`{(i.get('engines') or {}).get('node')}`"),
        ('Packages with an install script (not run under `--ignore-scripts`)', ', '.join(f'`{x}`' for x in i['packagesWithInstallScripts']) or 'none'),
        ('Package size', f"{i['packageSize']['bytes']:,} bytes in {i['packageSize']['files']} files; {i['installedPackages']} packages installed"),
        ('Variable names in the built code (leads, from a text scan)', ', '.join(f'`{k}`' for k in sorted(sc['environment'])) or 'none'),
        ('Hosts named in the built code (leads, from a text scan)', ', '.join(f'`{k}`' for k in sorted(sc['hosts'])) or 'none'),
    ]
    return '| Measured | Result |\n|---|---|\n' + '\n'.join(f'| {a} | {b} |' for a, b in rows)

def main():
    given = [a for a in sys.argv[1:] if a != '--index']
    if len(given) != 4:
        sys.exit('usage: render-checklist.py <posture.json> <front.md, or -> <out.md> <fetched folder> [--index]')
    data_file, front_file, out_file, folder = given
    index = '--index' in sys.argv
    checker = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'verify-quotes.py')
    checked = subprocess.run([sys.executable, '-I', checker, data_file, folder], capture_output=True, text=True)
    if checked.returncode != 0:
        sys.exit(f'{checked.stdout}{checked.stderr}nothing was written')
    pages_file = os.path.join(folder, '_pages', 'pages.json')
    pages = {}
    if os.path.isfile(pages_file):
        with open(pages_file, encoding='utf8') as f:
            pages = {page['path']: page for page in json.load(f)}
    doc = json.load(open(data_file, encoding='utf8'))
    repo, commit = doc['repo'], doc['commit']
    by_topic = {}
    for line in doc['lines']:
        by_topic.setdefault(line['topic'], []).append(line)
    known = {t for t, _, _ in PART1 + PART2}
    # Topics a read added (for example a terms document's own sections) go into part 1, after the data's terms.
    extra = [(t, ('T' if t.startswith('terms-') else 'E') + str(i + 1) + '-', ('Terms document: ' + t.replace('terms-', '') if t.startswith('terms-') else t.capitalize()).replace('-', ' ')) for i, t in enumerate(sorted(t for t in by_topic if t not in known))]
    part1 = PART1[:-1] + extra + PART1[-1:]
    out = []
    front = open(front_file, encoding='utf8').read().rstrip() + '\n' if front_file != '-' else ''
    out.append(front)
    ids = {}
    quoted = sum(1 for l in doc['lines'] if l.get('quote') is not None)
    saved = ', or in the saved text of the holder\'s page' if any(l.get('path') in pages for l in doc['lines']) else ''
    out.append(f'## The lines to confirm\n\n{len(doc["lines"])} lines: {quoted} with a quote and a link, {len(doc["lines"]) - quoted} that record a search that found nothing. '
               f'Every quote was checked by script against the file and lines it cites, at commit `{commit[:12]}` of `{repo}`{saved}. '
               'A statement says no more than its quote. Tick a line to confirm it; a line you would word differently, or do not accept, goes in your reply by its id.\n')
    listing = []
    for title, parts in (('Part 1: lines that decide hosting and the inventory entry', part1), ('Part 2: lines that describe the source', PART2)):
        if not any(t in by_topic for t, _, _ in parts):
            continue
        out.append(f'### {title}\n')
        for topic, prefix, heading in parts:
            lines = by_topic.get(topic)
            if not lines:
                continue
            out.append(f'#### {heading}\n')
            for n, line in enumerate(lines, 1):
                ident = f'{prefix}{n}'
                statement = fold(line['statement'])
                ids[ident] = statement
                if line.get('quote') is None:
                    out.append(f'- [ ] **{ident}** {statement}\n  - No quote: a search found nothing. Searched: {fold(line.get("searched", "not recorded"))}\n')
                else:
                    a, b = line['start'], line['end']
                    anchor = f'L{a}' if a == b else f'L{a}-L{b}'
                    where = f'{line["path"]}:{a}' if a == b else f'{line["path"]}:{a}-{b}'
                    page = pages.get(line['path'])
                    if page:
                        lines_read = f'line {a}' if a == b else f'lines {a} to {b}'
                        where = f'{page["address"]}, saved {page["date"]}, {lines_read} of its text'
                    url = page['address'].replace('(', '%28').replace(')', '%29') if page else f'https://github.com/{repo}/blob/{commit}/{line["path"]}#{anchor}'
                    quote = fold(line['quote']).replace('|', '\\|')
                    out.append(f'- [ ] **{ident}** {statement}\n  - Quote: “{quote}”\n  - [{where}]({url})\n')
                if title.startswith('Part 1'):
                    listing.append(f'{ident} | {statement[:150]}')
    # In the front text, {{words}} becomes the id of the one line whose statement holds those words,
    # and @@PROBE@@ becomes the probe's figures, read from the summary named on the front's first line.
    def resolve(m):
        hits = [i for i, st in ids.items() if m.group(1) in st]
        assert len(hits) == 1, (m.group(1), hits)
        return hits[0]
    front = re.sub(r'\{\{(.+?)\}\}', resolve, out[0])
    m = re.match(r'<!-- probe: (\S+) -->\n', front)
    if m:
        front = front[m.end():].replace('@@PROBE@@', probe_block(m.group(1)))
    assert '@@PROBE@@' not in front
    out[0] = front
    open(out_file, 'w', encoding='utf8').write('\n'.join(out))
    print(f'{out_file}: {len(doc["lines"])} lines')
    if index:
        print('\n'.join(listing))

main()
