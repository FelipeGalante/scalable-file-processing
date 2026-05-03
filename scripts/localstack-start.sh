#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${LOCALSTACK_AUTH_TOKEN:-}" ]]; then
  echo "LOCALSTACK_AUTH_TOKEN is not set. LocalStack (2026+) may refuse to start without it."
fi

mkdir -p .artifacts/localstack/volume .artifacts/localstack/fixtures
docker compose -f docker-compose.localstack.yml up -d
bash ./scripts/localstack-wait.sh
