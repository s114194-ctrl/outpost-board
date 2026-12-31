#!/usr/bin/env bash
# 提交前掃描：發現疑似金鑰就中止。
# 用法：./scripts/check-secrets.sh        （掃描已 git add 的檔案）
#       ./scripts/install-hooks.sh        （安裝成 pre-commit，之後自動執行）
set -euo pipefail

# 1. 不允許提交設定檔本身
blocked=$(git diff --cached --name-only | grep -E '(^|/)(firebase-config\.js|\.env(\..*)?|service-account.*\.json|.*\.(pem|key))$' | grep -v '\.env\.example$' || true)
if [ -n "$blocked" ]; then
  echo "✖ 這些檔案不能提交："
  echo "$blocked"
  exit 1
fi

# 2. 掃描內容中的常見金鑰格式
pattern='AIza[0-9A-Za-z_-]{35}|-----BEGIN (RSA |EC )?PRIVATE KEY-----|"private_key"\s*:|ghp_[0-9A-Za-z]{36}|sk-[0-9A-Za-z]{32,}'
hits=$(git diff --cached -U0 -- . ':!firebase-config.example.js' | grep -E '^\+' | grep -E "$pattern" || true)
if [ -n "$hits" ]; then
  echo "✖ 在準備提交的內容中發現疑似金鑰："
  echo "$hits" | cut -c1-120
  exit 1
fi
echo "✔ 沒有發現金鑰"
