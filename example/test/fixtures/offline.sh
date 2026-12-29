#!/usr/bin/env bash
# 断网 + 临时 HOME + 本地假接口，在演示项目里跑一条命令。用法：offline.sh <空目录> <命令…>
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=$1; shift
mkdir -p "$root/home/.claude" "$root/demo-shop"
cat >"$root/demo-shop/cart.js" <<'JS'
exports.total = (items, discount = 0) => {
  const sum = items.reduce((all, item) => all + item.price * item.count, 0)
  return sum * (1 - discount)
}
JS
cat >"$root/demo-shop/cart.test.js" <<'JS'
const { test } = require('node:test')
const assert = require('node:assert')
const { total } = require('./cart')
test('打八折', () => assert.equal(total([{ price: 50, count: 2 }], 20), 80))
JS
key=sk-ant-api03-offline-demo-key-000000000000
cat >"$root/home/.claude.json" <<JSON
{"hasCompletedOnboarding":true,"theme":"light","autoUpdates":false,"customApiKeyResponses":{"approved":["${key: -20}"],"rejected":[]},"projects":{"$root/demo-shop":{"hasTrustDialogAccepted":true,"hasCompletedProjectOnboarding":true}}}
JSON
echo '{"theme":"light","permissions":{"disableAutoMode":"disable","defaultMode":"acceptEdits","allow":["Bash","Read","Edit"]}}' >"$root/home/.claude/settings.json"
export root here
exec unshare -cn --keep-caps env -i root="$root" here="$here" HOME="$root/home" PATH="$PATH" TERM="${TERM:-xterm-256color}" \
  LANG=C.UTF-8 SHELL=/bin/bash COLORTERM=truecolor NODE_PATH="${NODE_PATH:-}" \
  ANTHROPIC_BASE_URL=http://127.0.0.1:18080 ANTHROPIC_API_KEY=$key CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1 DISABLE_AUTOUPDATER=1 \
  bash -c 'ip link set lo up; node "$here/mock-api.js" 18080 "$root/demo-shop" "${PACE:-25}" & mock=$!; trap "kill $mock" EXIT; cd "$root/demo-shop"; "$@"' offline "$@"
