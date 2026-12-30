#!/bin/sh
# Runs the pure-logic tests in scripts/tests/ with Node's built-in TypeScript support (Node 22.18+).
# It stages the pure library files into a temp folder and rewrites the "@/lib/..." imports to siblings,
# so no bundler or test framework is needed. Exit code is non-zero if any test fails.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
for f in "$ROOT"/src/lib/finance/*.ts "$ROOT"/src/lib/accounts/*.ts "$ROOT"/src/lib/assistant/*.ts "$ROOT"/src/lib/calendar.ts "$ROOT"/src/lib/notifications.ts "$ROOT"/src/lib/constants.ts; do cp "$f" "$TMP/"; done
cp "$ROOT"/scripts/tests/*.ts "$TMP/"
echo "export {}" > "$TMP/types.ts"
echo '{"type":"module"}' > "$TMP/package.json"
cd "$TMP"
perl -pi -e 's#from "\@/lib/(?:[a-z-]+/)*([a-z-]+)"#from "./$1.ts"#g; s#from "\./([a-z-]+)"#from "./$1.ts"#g' *.ts
fail=0
for t in *.test.ts; do
  echo "== $t"
  node "$t" || fail=1
done
[ "$fail" = 0 ] && echo "ALL TESTS PASSED" || echo "SOME TESTS FAILED"
exit $fail
