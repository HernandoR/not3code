#!/usr/bin/env bash
# Fork-owned. Merges upstream (pingdotgg/t3code) into the current branch and settles the conflicts
# the fork causes by design, then runs the guard. Usage: fork/sync-upstream.sh [upstream-ref]
#
# Settled automatically:
#   - paths in fork/removed-paths.txt that upstream modified -> stay deleted
#   - README.md                                               -> ours (the fork's README)
#   - pnpm-lock.yaml                                          -> theirs, then regenerated
# Anything else that conflicts is a real FORK hook clash: fix it by hand, keep the FORK(...) comment,
# then `git commit` and `node fork/check.ts`.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

ref=${1:-upstream/main}
git remote get-url upstream >/dev/null 2>&1 ||
  git remote add upstream https://github.com/pingdotgg/t3code.git
git fetch upstream --no-tags

if git merge --no-ff --no-edit "$ref"; then
  echo "merged $ref cleanly"
else
  while read -r path; do
    [[ -z $path || $path == \#* ]] && continue
    git ls-files -u -- "$path" | grep -q . && git rm -r -q --cached -- "$path" && rm -rf -- "$path"
  done < fork/removed-paths.txt
  if git ls-files -u -- README.md | grep -q .; then
    git checkout --ours -- README.md && git add README.md
  fi
  if git ls-files -u -- pnpm-lock.yaml | grep -q .; then
    git checkout --theirs -- pnpm-lock.yaml
    pnpm install --lockfile-only --ignore-scripts
    git add pnpm-lock.yaml
  fi
  if git ls-files -u | grep -q .; then
    echo "Conflicts left for you (FORK hooks that upstream touched):" >&2
    git diff --name-only --diff-filter=U >&2
    exit 1
  fi
  git commit --no-edit
fi

# A clean merge can still lose a hook (upstream rewrote the hunk) or bring a removed path back.
node fork/check.ts
