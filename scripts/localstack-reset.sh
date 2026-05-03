#!/usr/bin/env bash
set -euo pipefail

docker compose -f docker-compose.localstack.yml down -v --remove-orphans
rm -rf .artifacts/localstack/volume
mkdir -p .artifacts/localstack/volume
echo "LocalStack runtime state reset. Cached fixtures under .artifacts/localstack/fixtures were kept."
