#!/usr/bin/env bash
set -euo pipefail

COMPOSE_FILE="docker-compose.localstack.yml"
SEED_BUCKET="${INTEGRATION_SEED_BUCKET:-integration-seed-bucket}"
SEED_KEY="fixtures/massive-input-${INTEGRATION_FIXTURE_SIZE_GB:-5}gb.ndjson"
FIXTURE_SIZE_GB="${INTEGRATION_FIXTURE_SIZE_GB:-5}"
FIXTURE_PATH=".artifacts/localstack/fixtures/massive-input-${FIXTURE_SIZE_GB}gb.ndjson"
FIXTURE_ID="massive-fixture-${FIXTURE_SIZE_GB}gb-v2"
LOCALSTACK_SERVICE="localstack"
RESEED="${INTEGRATION_RESEED:-0}"
OVERRIDE_FIXTURE_PATH="${INTEGRATION_FIXTURE_OVERRIDE_PATH:-}"

if [[ -n "${OVERRIDE_FIXTURE_PATH}" ]]; then
  if [[ ! -f "${OVERRIDE_FIXTURE_PATH}" ]]; then
    echo "Override fixture not found: ${OVERRIDE_FIXTURE_PATH}"
    exit 1
  fi
  mkdir -p ".artifacts/localstack/fixtures"
  OVERRIDE_BASENAME="$(basename "${OVERRIDE_FIXTURE_PATH}")"
  FIXTURE_PATH=".artifacts/localstack/fixtures/${OVERRIDE_BASENAME}"
  cp "${OVERRIDE_FIXTURE_PATH}" "${FIXTURE_PATH}"
  FIXTURE_ID="override-${OVERRIDE_BASENAME}"
else
  python3 ./scripts/generate-massive-fixture.py --path "${FIXTURE_PATH}" --size-gb "${FIXTURE_SIZE_GB}"
fi

EXPECTED_SIZE="$(wc -c < "${FIXTURE_PATH}" | tr -d ' ')"

if ! docker compose -f "${COMPOSE_FILE}" ps --status running "${LOCALSTACK_SERVICE}" >/dev/null 2>&1; then
  echo "LocalStack is not running. Start it with: npm run localstack:start"
  exit 1
fi

docker compose -f "${COMPOSE_FILE}" exec -T "${LOCALSTACK_SERVICE}" awslocal s3api create-bucket --bucket "${SEED_BUCKET}" >/dev/null 2>&1 || true

if [[ "${RESEED}" != "1" ]]; then
  if docker compose -f "${COMPOSE_FILE}" exec -T "${LOCALSTACK_SERVICE}" \
      awslocal s3api head-object --bucket "${SEED_BUCKET}" --key "${SEED_KEY}" >/tmp/seed-head-object.json 2>/dev/null; then
    EXISTING_SIZE="$(jq -r '.ContentLength // 0' /tmp/seed-head-object.json)"
    EXISTING_FIXTURE_ID="$(jq -r '.Metadata["fixture-id"] // ""' /tmp/seed-head-object.json)"
    if [[ "${EXISTING_SIZE}" == "${EXPECTED_SIZE}" && "${EXISTING_FIXTURE_ID}" == "${FIXTURE_ID}" ]]; then
      echo "Seed object already present with matching size and fixture-id. Skipping upload."
      exit 0
    fi
  fi
fi

echo "Uploading ${FIXTURE_PATH} to s3://${SEED_BUCKET}/${SEED_KEY} ..."
docker compose -f "${COMPOSE_FILE}" exec -T "${LOCALSTACK_SERVICE}" \
  awslocal s3 cp "/seed-data/$(basename "${FIXTURE_PATH}")" "s3://${SEED_BUCKET}/${SEED_KEY}" \
  --metadata "fixture-id=${FIXTURE_ID}"

docker compose -f "${COMPOSE_FILE}" exec -T "${LOCALSTACK_SERVICE}" \
  awslocal s3api head-object --bucket "${SEED_BUCKET}" --key "${SEED_KEY}" >/tmp/seed-head-object.json

UPLOADED_SIZE="$(jq -r '.ContentLength // 0' /tmp/seed-head-object.json)"
if [[ "${UPLOADED_SIZE}" != "${EXPECTED_SIZE}" ]]; then
  echo "Seed upload size mismatch: expected ${EXPECTED_SIZE}, got ${UPLOADED_SIZE}"
  exit 1
fi

echo "Seed upload complete."
