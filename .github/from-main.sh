#!/usr/bin/env bash
# .github/from-main.sh: a numbered release is made from main only (item 650). Mandarin's release (release.yml) and
# Mandarin Bridge's (bridge-release.yml) were published from whatever they were started on: Run workflow on any
# branch, or a v*.*.* tag pushed on any commit, released it as the newest version. Now a run by hand must be on main,
# and a tag must name a commit main already has (GitHub's compare of main with it: the same, or behind main).
# GITHUB_REF and GITHUB_SHA are the run's own; GH_REPO the repository, for gh.
set -euo pipefail
ref=${GITHUB_REF:?}
sha=${GITHUB_SHA:?}
case "$ref" in
  refs/heads/main)
    echo "Run on main: released from main"
    exit 0 ;;
  refs/tags/*)
    status=$(gh api "repos/$GH_REPO/compare/main...$sha" --jq .status) || status=""
    if [ "$status" = identical ] || [ "$status" = behind ]; then
      echo "${ref#refs/tags/} is on main ($sha): released from main"
      exit 0
    fi
    echo "::error::${ref#refs/tags/} names $sha, which isn't on main (${status:-not found}): a numbered release is made from main only"
    exit 1 ;;
  *)
    echo "::error::run on ${ref#refs/heads/}: a numbered release is made from main only (Run workflow on main)"
    exit 1 ;;
esac
