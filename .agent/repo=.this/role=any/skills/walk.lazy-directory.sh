#!/usr/bin/env bash
######################################################################
# .what = walk the lazy directory's critical paths against a fresh build
#
# .why  = a byhand proof, as a caller sees it, that createCache does no
#         i/o at build, reads its directory once on the first op, and
#         surfaces a read failure on that op with its cause
#
# usage:
#   rhx walk.lazy-directory
#   rhx walk.lazy-directory --help
#
# guarantee:
#   - builds ./dist first, so the walk reads the current source
#   - writes only to a scratch dir under the os tmpdir, removed after
#   - exit 0 = every path walked; exit 1 = the build or a path failed
######################################################################
set -euo pipefail

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  sed -n '3,17p' "$0"
  exit 0
fi

REPO_ROOT="$(git rev-parse --show-toplevel)"
cd "$REPO_ROOT"

echo "🐢 paddle out..."
echo ""
echo "🐚 walk.lazy-directory"
# build quietly; show the build log only when it fails
if ! BUILD_LOG="$(npm run build 2>&1)"; then
  echo "   └─ 💥 build failed"
  echo "$BUILD_LOG"
  exit 1
fi
echo "   └─ build ✔"
echo ""

node "$(dirname "${BASH_SOURCE[0]}")/walk.lazy-directory.js"
