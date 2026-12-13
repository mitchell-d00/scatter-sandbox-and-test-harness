"""Verify an evidence ZIP without extracting or executing its members."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('bundle', type=Path)
parser.add_argument('--sha256', required=True)
args = parser.parse_args()
data = args.bundle.read_bytes()
if hashlib.sha256(data).hexdigest() != args.sha256:
    raise SystemExit('FAIL: outer SHA-256')
with zipfile.ZipFile(args.bundle) as z:
    names = z.namelist()
    if len(names) != len(set(names)) or z.testzip() is not None:
        raise SystemExit('FAIL: duplicate names or CRC')
    manifest = json.loads(z.read('MANIFEST.json'))
    if set(names) != set(manifest['files']) | {'MANIFEST.json'}:
        raise SystemExit('FAIL: exact inventory')
    for name, expected in manifest['files'].items():
        content = z.read(name)
        if len(content) != expected['bytes'] or hashlib.sha256(content).hexdigest() != expected['sha256']:
            raise SystemExit('FAIL: member ' + name)
print('PASS: outer SHA-256, CRC, exact inventory and all', len(manifest['files']), 'payload hashes')
