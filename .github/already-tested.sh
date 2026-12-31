#!/bin/sh
set -eu

readonly version='[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?'

fail() {
  echo "$*" >&2
  exit 1
}

check_runs_of() {
  gh api --paginate "repos/${GITHUB_REPOSITORY}/commits/$1/check-runs?per_page=100" \
    --jq '.check_runs[] | [.name, .status, .conclusion // "none"] | @tsv'
}

green() {
  runs_seen="$(check_runs_of "$1")" || {
    echo "the check runs of $1 could not be read"
    return 1
  }

  printf '%s\n' "${runs_seen}" | awk -F '\t' '
    $1 == "checks" && $3 == "success" { ran = 1 }
    NF && ($2 != "completed" || ($3 != "success" && $3 != "skipped")) { short = 1 }
    END { exit !ran || short }
  ' || {
    echo "the check runs of $1 are not all there and all successful"
    return 1
  }
}

merged_as_tested() {
  merged="$(git rev-parse --verify --quiet 'HEAD^{tree}')" || return 1

  head="$(git rev-parse --verify --quiet 'HEAD^2')" || {
    echo "this commit has no second parent, so it is not the merge of a pull request"
    return 1
  }

  [ "$(git rev-parse --verify --quiet "${head}^{tree}")" = "${merged}" ] || {
    echo "the merge holds another tree than ${head}"
    return 1
  }

  after="$(version_at HEAD)"

  [ -n "${after}" ] && [ "$(version_at 'HEAD^1')" = "${after}" ] || {
    echo "the version changed, and the pull request may have left the stories out for that"
    return 1
  }

  green "${head}" || return 1
  echo "every check has passed over this same tree at ${head}"
}

version_at() {
  git show "$1:package.json" | sed -n -E "s/^  \"version\": \"(${version})\",\$/\1/p"
}

replaced() {
  entry="$(git ls-files --stage -- "$1")" &&
    [ -n "${entry}" ] &&
    blob="$(git show "HEAD^1:$1" | sed -E "$2" | git hash-object -w --stdin)" &&
    git update-index --cacheinfo "${entry%% *},${blob},$1"
}

base_at_version() {
  spare="$(mktemp -d)" || return 1

  (
    export GIT_INDEX_FILE="${spare}/index"
    git read-tree 'HEAD^1' &&
      replaced package.json "s/^(  \"version\": \")${version}(\",)\$/\1$1\3/" &&
      replaced repository/system.fixtures.ts "s/^(export const VELA_VERSION = ')${version}(')\$/\1$1\3/" &&
      replaced README.md "s/(vela:v)${version}/\1$1/g" &&
      git write-tree
  )
  status=$?
  rm -rf "${spare}"
  return "${status}"
}

only_the_version_changed() {
  git rev-parse --verify --quiet 'HEAD^2' >/dev/null || {
    echo "this commit is not the merge of a pull request"
    return 1
  }

  before="$(version_at 'HEAD^1')"
  after="$(version_at HEAD)"

  case "${after}" in
    '' | "${before}" | *[!0-9A-Za-z.-]*)
      echo "the version stays what it was"
      return 1
      ;;
  esac

  base="$(git rev-parse --verify 'HEAD^1')" || return 1
  proposed="$(git rev-parse --verify 'HEAD^{tree}')" || return 1

  [ "$(base_at_version "${after}")" = "${proposed}" ] || {
    echo "more than the version changed"
    return 1
  }

  green "${base}" || return 1
  echo "only the version changed, from ${before} to ${after}, and ${base} is green"
}

tested() {
  case "$1" in
    push) merged_as_tested ;;
    pull_request) only_the_version_changed ;;
    *)
      echo "nothing is known about a $1"
      return 1
      ;;
  esac
}

answer() {
  if reason="$(tested "$1")"; then
    echo "already=yes"
  else
    echo "already=no"
  fi

  echo "${reason:-the decision broke off, so everything runs}" >&2
}

commit() {
  git -C "${work}/origin" add --all
  git -C "${work}/origin" commit --quiet --allow-empty --message "$1"
}

write_version() {
  printf '{\n  "name": "vela",\n  "version": "%s",\n  "private": true\n}\n' "$1" >"${work}/origin/package.json"
  printf "export const VELA_VERSION = '%s'\n\nexport const OTHER = '1.0.0'\n" "$1" >"${work}/origin/repository/system.fixtures.ts"
  printf '# Vela\n\ndocker run vela:v%s\n\nNode 26.0.0\n' "$1" >"${work}/origin/README.md"
}

repository() {
  rm -rf "${work}/origin" "${work}/checkout"
  mkdir -p "${work}/origin/repository"
  git init --quiet --initial-branch master "${work}/origin"
  write_version 1.2.3
  echo 'one' >"${work}/origin/screen.tsx"
  commit 'the start'
  commit 'the base'
  git -C "${work}/origin" switch --quiet --create change
}

merge() {
  git -C "${work}/origin" switch --quiet master
  git -C "${work}/origin" merge --quiet --no-ff --message 'the merge' change
}

expect() {
  name="$1"
  event="$2"
  asked="$3"
  wanted="$4"

  git clone --quiet --depth 2 "file://${work}/origin" "${work}/checkout"
  about="$(git -C "${work}/origin" rev-parse "${asked}")"
  said="$(cd "${work}/checkout" && answer "${event}" 2>"${work}/reason")"

  [ "${said}" = "already=${wanted}" ] || fail "${name}: expected already=${wanted} and the answer was '${said}' ($(cat "${work}/reason"))"
  echo "${name}: ${said} ($(cat "${work}/reason"))"
}

prove() {
  work="$(mktemp -d)"
  trap 'rm -rf "${work}"' EXIT
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
  export GIT_AUTHOR_NAME=prove GIT_AUTHOR_EMAIL=prove@example.invalid
  export GIT_COMMITTER_NAME=prove GIT_COMMITTER_EMAIL=prove@example.invalid

  tab="$(printf '\t')"
  green="checks${tab}completed${tab}success
stories (light, 1/3)${tab}completed${tab}success
image${tab}completed${tab}success
publish${tab}completed${tab}skipped"
  runs="${green}"

  check_runs_of() {
    [ "$1" = "${about}" ] || fail "asked about $1 rather than ${about}"
    [ "${runs}" != broken ] || return 1
    printf '%s\n' "${runs}"
  }

  repository
  echo 'two' >"${work}/origin/screen.tsx"
  commit 'a change'
  merge
  merged() {
    rm -rf "${work}/checkout"
    runs="$2"
    expect "$1" push 'HEAD^2' "$3"
  }
  merged 'a merge of the tree a green pull request ran' "${green}" yes
  merged 'the same tree, with a red check' "${green}
stories (dark, 1/3)${tab}completed${tab}failure" no
  merged 'the same tree, with a check cancelled' "${green}
stories (dark, 1/3)${tab}completed${tab}cancelled" no
  merged 'the same tree, with a check still running' "${green}
stories (dark, 1/3)${tab}in_progress${tab}none" no
  merged 'the same tree, with no check at all' '' no
  merged 'the same tree, before this workflow has reported' "image${tab}completed${tab}success" no
  merged 'the same tree, with the checks themselves skipped' "checks${tab}completed${tab}skipped" no
  merged 'the same tree, with the API out of reach' broken no

  runs="${green}"

  repository
  echo 'two' >"${work}/origin/screen.tsx"
  commit 'a change'
  git -C "${work}/origin" switch --quiet master
  echo 'meanwhile' >"${work}/origin/another.tsx"
  commit 'another change'
  merge
  expect 'a merge over a base that moved on' push 'HEAD^2' no

  repository
  echo 'two' >"${work}/origin/screen.tsx"
  commit 'a change'
  git -C "${work}/origin" switch --quiet master
  git -C "${work}/origin" merge --quiet --squash change >/dev/null
  commit 'the squash'
  expect 'a squash' push change no

  repository
  git -C "${work}/origin" switch --quiet master
  echo 'two' >"${work}/origin/screen.tsx"
  commit 'straight to master'
  expect 'a direct push' push HEAD no

  repository
  write_version 1.3.0
  commit 'the version'
  merge
  bumped() {
    rm -rf "${work}/checkout"
    runs="$2"
    expect "$1" pull_request 'HEAD^1' "$3"
  }
  rm -rf "${work}/checkout"
  runs="${green}"
  expect 'a merge of the version alone, whose pull request left the stories out' push 'HEAD^2' no

  bumped 'the version alone, over a green base' "${green}" yes
  bumped 'the version alone, over a red base' "${green}
stories (dark, 1/3)${tab}completed${tab}failure" no
  bumped 'the version alone, over a base still running' "${green}
publish${tab}in_progress${tab}none" no
  bumped 'the version alone, over a base with no check' '' no
  bumped 'the version alone, with the API out of reach' broken no

  rm -rf "${work}/checkout"
  runs="${green}"
  expect 'the version alone, on an event nobody planned for' workflow_dispatch 'HEAD^1' no

  repository
  write_version 1.3.0-rc.1
  commit 'the version'
  merge
  expect 'a prerelease version alone' pull_request 'HEAD^1' yes

  altered() {
    repository
    write_version "$2"
    (cd "${work}/origin" && eval "$3")
    commit 'the version and more'
    merge
    expect "$1" pull_request 'HEAD^1' no
  }
  altered 'the version and one more line of package.json' 1.3.0 "sed -i 's/\"private\": true/\"private\": false/' package.json"
  altered 'the version and one more line of the fixture' 1.3.0 "sed -i \"s/OTHER = '1.0.0'/OTHER = '1.3.0'/\" repository/system.fixtures.ts"
  altered 'the version and one more line of README.md' 1.3.0 "echo more >>README.md"
  altered 'the version and another file' 1.3.0 "echo two >screen.tsx"
  altered 'the version and a new file' 1.3.0 "echo new >new.tsx"
  altered 'the version and a file gone' 1.3.0 "rm screen.tsx"
  altered 'the version and a file made executable' 1.3.0 "chmod +x README.md"
  altered 'the version in package.json only' 1.2.3 "sed -i 's/1\.2\.3/1.3.0/' package.json"
  altered 'three different versions' 1.3.0 "sed -i 's/1\.3\.0/1.4.0/' README.md"
  altered 'a version that is not one' 1.3 ":"
  altered 'an ordinary change' 1.2.3 "echo two >screen.tsx"
  altered 'no change at all' 1.2.3 ":"
}

case "${1-}" in
  answer) answer "${2:?the event, push or pull_request}" ;;
  prove) prove ;;
  *) fail "usage: $0 answer <push|pull_request> (in a checkout two commits deep) | prove" ;;
esac
