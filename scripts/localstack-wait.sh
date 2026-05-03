#!/usr/bin/env bash
set -euo pipefail

ENDPOINT="${LOCAL_AWS_ENDPOINT:-http://localhost:4566}"
TIMEOUT_SECONDS="${LOCALSTACK_WAIT_TIMEOUT_SECONDS:-180}"
SLEEP_SECONDS=2
START_TS="$(date +%s)"

echo "Waiting for LocalStack at ${ENDPOINT} ..."

while true; do
  if curl -fsS "${ENDPOINT}/_localstack/health" >/tmp/localstack-health.json 2>/dev/null; then
    if jq -e '
      def ready: . == "available" or . == "running";
      def svc(name): .services[name] // "";
      (svc("s3") | ready)
      and (svc("dynamodb") | ready)
      and (svc("sqs") | ready)
      and (svc("athena") | ready)
      and (svc("glue") | ready)
      and (svc("stepfunctions") | ready)
      and (svc("sts") | ready)
      and (svc("iam") | ready)
    ' /tmp/localstack-health.json >/dev/null 2>&1; then
      echo "LocalStack is ready."
      exit 0
    fi
  fi

  NOW_TS="$(date +%s)"
  ELAPSED="$((NOW_TS - START_TS))"
  if [[ "${ELAPSED}" -ge "${TIMEOUT_SECONDS}" ]]; then
    echo "Timed out waiting for LocalStack after ${TIMEOUT_SECONDS}s."
    curl -fsS "${ENDPOINT}/_localstack/health" || true
    exit 1
  fi

  sleep "${SLEEP_SECONDS}"
done
