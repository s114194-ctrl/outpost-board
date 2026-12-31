#!/usr/bin/env bash
# 把 check-secrets.sh 安裝成 git pre-commit，每次 commit 前自動掃描。
set -euo pipefail
hook=.git/hooks/pre-commit
printf '#!/usr/bin/env bash\nexec ./scripts/check-secrets.sh\n' > "$hook"
chmod +x "$hook" scripts/check-secrets.sh
echo "✔ 已安裝 pre-commit 金鑰掃描"
