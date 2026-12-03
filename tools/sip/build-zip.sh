#!/usr/bin/env bash
# Packages the Sip web app for Netlify Drop (or any static host).
#   bash tools/sip/build-zip.sh
# → Sip-for-Netlify.zip at the repo root, with index.html at the top level of the zip.
# Also stamps a fresh service-worker version so installed copies of the app update themselves.
set -euo pipefail
cd "$(dirname "$0")/../.."
stamp="sip-$(date -u +%Y%m%d-%H%M%S)"
sed -i.bak -E "s/^const VERSION = '[^']*';/const VERSION = '${stamp}';/" sip/sw.js && rm -f sip/sw.js.bak
rm -f Sip-for-Netlify.zip
python3 - <<'PY'
import os, zipfile
root = 'sip'
with zipfile.ZipFile('Sip-for-Netlify.zip', 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for d, dirs, files in os.walk(root):
        dirs[:] = sorted(x for x in dirs if not x.startswith('.'))
        for f in sorted(files):
            if f.startswith('.') or f.startswith('_bottle-test') or f.startswith('_splash-test'):
                continue
            p = os.path.join(d, f)
            z.write(p, os.path.relpath(p, root))
PY
echo "Built Sip-for-Netlify.zip ($(du -h Sip-for-Netlify.zip | cut -f1)) — service worker version ${stamp}"
