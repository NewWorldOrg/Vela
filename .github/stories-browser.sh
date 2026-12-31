#!/bin/sh
set -eu

readonly kept="${HOME}/.cache/stories-fonts"
readonly mirrors=/etc/apt/apt-mirrors.txt
readonly playwright=node_modules/.bin/playwright

fail() {
  echo "$*" >&2
  exit 1
}

key() {
  . /etc/os-release
  echo "stories-browser-${ID}${VERSION_ID}-$(uname -m)-playwright$(node -p "require('playwright/package.json').version")"
}

packages() {
  dpkg-query --show --showformat '${db:Status-Status} ${Package}\n' "$@" | sed -n 's/^installed //p' | LC_ALL=C sort -u
}

fonts() {
  packages 'fonts-*' 'xfonts-*'
}

starts() {
  timeout --kill-after=5 30 node -e "require('playwright').chromium.launch().then((browser) => browser.close())"
}

restored() {
  [ -s "${kept}/fonts" ] || return 1

  set -- "${kept}"/*.deb

  if [ -e "$1" ]; then
    sudo dpkg --install --skip-same-version --refuse-downgrade --force-unsafe-io "$@" || return 1
  fi

  missing="$(fonts | LC_ALL=C comm -13 - "${kept}/fonts")"
  [ -z "${missing}" ] || {
    echo "the cache leaves these out: ${missing}" >&2
    return 1
  }

  starts || {
    echo "the browser does not start with what the cache holds" >&2
    return 1
  }
}

# 遅いミラーに当たったら時間で打ち切り、一覧の次のミラーで続きから入れ直す。
installed() {
  for attempt in 1 2 3 4; do
    if sudo env "PATH=${PATH}" timeout --kill-after=5 40 "${playwright}" install-deps chromium-headless-shell; then
      return
    fi

    echo "attempt ${attempt} to install the fonts did not finish" >&2
    sudo dpkg --configure --pending || true

    if [ -e "${mirrors}" ] && [ "$(wc -l <"${mirrors}")" -gt 1 ]; then
      sudo sed -i 1d "${mirrors}"
    fi
  done

  return 1
}

keep() {
  rm -rf "${kept}"
  mkdir -p "${kept}"

  for archive in /var/cache/apt/archives/*.deb; do
    [ -e "${archive}" ] || continue
    name="$(dpkg-deb --field "${archive}" Package)"

    if ! printf '%s\n' "$1" | grep -qxF "${name}"; then
      cp "${archive}" "${kept}/"
    fi
  done

  fonts >"${kept}/fonts"
}

browser() {
  for attempt in 1 2 3; do
    if timeout --kill-after=5 60 "${playwright}" install --only-shell chromium; then
      return
    fi

    echo "attempt ${attempt} to download the browser did not finish" >&2
  done

  return 1
}

ready() {
  if ! restored; then
    before="$(packages)"
    installed || fail "the fonts could not be installed"
    keep "${before}"
  fi

  browser || fail "the browser could not be downloaded"
  starts || fail "the browser does not start"
  echo "$(fc-list | wc -l) fonts, $(fc-list : file family style | LC_ALL=C sort | sha256sum | cut -c 1-16)"
}

case "${1-}" in
  key) key ;;
  ready) ready ;;
  *) fail "usage: $0 key | ready" ;;
esac
