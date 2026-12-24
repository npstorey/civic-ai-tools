# Fetch a public GitHub repository's text files at one commit, for quoting. Nothing is installed or run.
#
#   python3 -I fetch-repo.py <owner/name> <full commit sha> <new folder>
#
# The file listing comes from GitHub's API and each wanted file from raw.githubusercontent.com, both
# through curl with no credential. The folder also gets `_source.json`, the repository and commit, which
# verify-quotes.py holds a posture file to.
import json, os, re, subprocess, sys
from urllib.parse import quote

TOP_LEVEL = ('package.json', 'server.json', 'data-sources.json', '.env.example', 'render.yaml', 'dockerfile')
LARGEST = 400_000


def get(url):
    # -q first: curl reads no settings file.
    return subprocess.run(['curl', '-q', '-g', '-sS', '--compressed', '-m', '40', '--fail', url], capture_output=True, check=True).stdout


def wanted(blob):
    path = blob['path']
    low = path.lower()
    if blob.get('size', 0) > LARGEST:
        return False
    if '/' not in path:
        return low.endswith('.md') or low.startswith('license') or low in TOP_LEVEL
    if low.startswith('docs/'):
        return low.endswith('.md')
    return low.startswith('src/') and low.endswith('.ts') and '.test.' not in low and '/__' not in low and 'fixture' not in low


def main():
    if len(sys.argv) != 4:
        sys.exit('usage: fetch-repo.py <owner/name> <full commit sha> <new folder>')
    repo, sha, out = sys.argv[1:]
    if not re.fullmatch(r'[A-Za-z0-9][\w.-]*/[\w.-]+', repo):
        sys.exit('the repository is <owner>/<name>')
    if not re.fullmatch(r'[0-9a-f]{40}', sha):
        sys.exit('the commit is its full 40-character sha')
    tree = json.loads(get(f'https://api.github.com/repos/{repo}/git/trees/{sha}?recursive=1'))
    if tree.get('truncated'):
        sys.exit('the file listing is truncated: this repository is too large for this tool')
    os.makedirs(out, exist_ok=False)
    root = os.path.realpath(out)
    blobs = [t for t in tree['tree'] if t['type'] == 'blob']
    fetched = 0
    for blob in blobs:
        if not wanted(blob):
            continue
        dest = os.path.realpath(os.path.join(root, blob['path']))
        if not dest.startswith(root + os.sep):
            sys.exit(f'the listing names a path outside the folder: {blob["path"]}')
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, 'wb') as f:
            f.write(get(f'https://raw.githubusercontent.com/{repo}/{sha}/{quote(blob["path"])}'))
        fetched += 1
    # Written last, so a fetch that stopped half way leaves a folder the checker refuses.
    with open(os.path.join(root, '_source.json'), 'w', encoding='utf8') as f:
        json.dump({'repo': repo, 'commit': sha}, f, indent=1)
    large = sorted(((t.get('size', 0), t['path']) for t in blobs if t.get('size', 0) > LARGEST), reverse=True)
    print(f'{repo} {sha[:12]}: {fetched} of {len(blobs)} files fetched; largest skipped: {large[:4]}')


main()
