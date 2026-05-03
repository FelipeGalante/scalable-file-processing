#!/usr/bin/env bash
set -euo pipefail

PROJECTS=(
  "phase1/01-Kilobyte-Megabyte-Scale"
  "phase1/02-GB-TB-PB-Scale"
  "phase2/01-Dynamic-Growth"
  "phase2/02-OCC-and-Retries"
  "phase2/03-EventBridge-SQS-FIFO"
  "phase2/04-DLQ-and-Redrive"
  "phase3/01-Serverless-MapReduce"
  "phase3/02-Athena-Petabyte-Scale"
  "phase3/03-Event-Driven-Parquet"
  "phase3/04-Big-Data-Glue-ETL"
  "phase3/05-Athena-Partition-Projection"
  "phase3/06-Micro-Batching-Pipeline"
  "phase4/01-Decoupled-Delta-Aggregation"
  "phase5/01-Adaptive-Delta-Routing"
)

now_ms() {
  python3 -c 'import time; print(int(time.time() * 1000))'
}

sanitize_int() {
  local value="${1:-0}"
  local digits
  digits="$(printf "%s" "${value}" | tr -cd '0-9')"
  if [[ -z "${digits}" ]]; then
    echo "0"
    return
  fi
  echo "${digits}"
}

run_id="run-$(date -u +%Y%m%dT%H%M%SZ)"
run_started_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
metrics_dir=".artifacts/metrics/runs/${run_id}"
projects_dir="${metrics_dir}/projects"

mkdir -p "${projects_dir}"

cleanup() {
  if [[ "${INTEGRATION_KEEP_LOCALSTACK_RUNNING:-0}" == "1" ]]; then
    echo "Skipping LocalStack stop because INTEGRATION_KEEP_LOCALSTACK_RUNNING=1"
    return
  fi
  bash ./scripts/localstack-stop.sh
}
trap cleanup EXIT

export LOCAL_AWS_ENDPOINT="${LOCAL_AWS_ENDPOINT:-http://localhost:4566}"
export AWS_REGION="${AWS_REGION:-us-east-1}"
export AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-test}"
export AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-test}"
export INTEGRATION_SEED_BUCKET="${INTEGRATION_SEED_BUCKET:-integration-seed-bucket}"
export INTEGRATION_FIXTURE_SIZE_GB="${INTEGRATION_FIXTURE_SIZE_GB:-5}"
export NODE_OPTIONS="${NODE_OPTIONS:-} --experimental-vm-modules"

start_t0_ms="$(now_ms)"
bash ./scripts/localstack-start.sh
start_t1_ms="$(now_ms)"

seed_t0_ms="$(now_ms)"
bash ./scripts/seed-localstack-s3.sh
seed_t1_ms="$(now_ms)"

project_results_json_lines=""
failed_projects=0
passed_projects=0

for project in "${PROJECTS[@]}"; do
  project_id="$(echo "${project}" | tr '/' '-' | tr '[:upper:]' '[:lower:]')"
  result_file="${projects_dir}/${project_id}.jest.json"
  normalized_file="${projects_dir}/${project_id}.metrics.json"
  project_start_ms="$(now_ms)"
  project_started_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

  echo ""
  echo "=== Running integration tests in ${project} ==="

  set +e
  (
    cd "${project}"
    npm run test:integration -- --json --outputFile="../../${result_file}"
  )
  test_exit_code=$?
  set -e

  project_end_ms="$(now_ms)"
  project_ended_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  duration_ms="$((project_end_ms - project_start_ms))"
  duration_ms="$(sanitize_int "${duration_ms}")"

  if [[ ! -f "${result_file}" ]]; then
    echo "{}" > "${result_file}"
  fi

  num_passed_tests="$(node -e "const fs=require('fs');try{const d=JSON.parse(fs.readFileSync('${result_file}','utf8'));console.log(d.numPassedTests??0);}catch{console.log(0)}")"
  num_failed_tests="$(node -e "const fs=require('fs');try{const d=JSON.parse(fs.readFileSync('${result_file}','utf8'));console.log(d.numFailedTests??0);}catch{console.log(0)}")"
  num_pending_tests="$(node -e "const fs=require('fs');try{const d=JSON.parse(fs.readFileSync('${result_file}','utf8'));console.log(d.numPendingTests??0);}catch{console.log(0)}")"
  num_total_tests="$(node -e "const fs=require('fs');try{const d=JSON.parse(fs.readFileSync('${result_file}','utf8'));console.log(d.numTotalTests??0);}catch{console.log(0)}")"
  num_passed_tests="$(sanitize_int "${num_passed_tests}")"
  num_failed_tests="$(sanitize_int "${num_failed_tests}")"
  num_pending_tests="$(sanitize_int "${num_pending_tests}")"
  num_total_tests="$(sanitize_int "${num_total_tests}")"

  status="passed"
  if [[ "${test_exit_code}" -ne 0 ]]; then
    status="failed"
    failed_projects=$((failed_projects + 1))
  else
    passed_projects=$((passed_projects + 1))
  fi

  cat > "${normalized_file}" <<EOF
{
  "metrics_schema_version": 1,
  "project_id": "${project_id}",
  "project_path": "${project}",
  "timestamp": "${project_ended_at}",
  "status": "${status}",
  "duration_ms": ${duration_ms},
  "test_counts": {
    "passed": ${num_passed_tests},
    "failed": ${num_failed_tests},
    "skipped": ${num_pending_tests},
    "total": ${num_total_tests}
  },
  "raw_result_file": "${result_file}"
}
EOF

  if [[ -n "${project_results_json_lines}" ]]; then
    project_results_json_lines="${project_results_json_lines},"
  fi
  project_results_json_lines="${project_results_json_lines}{\"project_id\":\"${project_id}\",\"project_path\":\"${project}\",\"started_at\":\"${project_started_at}\",\"ended_at\":\"${project_ended_at}\",\"status\":\"${status}\",\"duration_ms\":${duration_ms},\"test_counts\":{\"passed\":${num_passed_tests},\"failed\":${num_failed_tests},\"skipped\":${num_pending_tests},\"total\":${num_total_tests}},\"artifact_path\":\"${normalized_file}\"}"
done

run_ended_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
run_t1_ms="$(now_ms)"
run_duration_ms="$((run_t1_ms - start_t0_ms))"
run_duration_ms="$(sanitize_int "${run_duration_ms}")"
start_t0_ms="$(sanitize_int "${start_t0_ms}")"
start_t1_ms="$(sanitize_int "${start_t1_ms}")"
seed_t0_ms="$(sanitize_int "${seed_t0_ms}")"
seed_t1_ms="$(sanitize_int "${seed_t1_ms}")"
overall_status="passed"
if [[ "${failed_projects}" -gt 0 ]]; then
  overall_status="failed"
fi

cat > "${metrics_dir}/run.metrics.json" <<EOF
{
  "metrics_schema_version": 1,
  "run_id": "${run_id}",
  "started_at": "${run_started_at}",
  "ended_at": "${run_ended_at}",
  "status": "${overall_status}",
  "duration_ms": ${run_duration_ms},
  "passed_projects": ${passed_projects},
  "failed_projects": ${failed_projects},
  "localstack_ops": [
    {
      "name": "start_wait",
      "duration_ms": $((start_t1_ms - start_t0_ms)),
      "status": "ok"
    },
    {
      "name": "seed",
      "duration_ms": $((seed_t1_ms - seed_t0_ms)),
      "status": "ok"
    }
  ],
  "projects": [
    ${project_results_json_lines}
  ]
}
EOF

echo ""
echo "Integration run metrics saved to ${metrics_dir}/run.metrics.json"

if [[ "${failed_projects}" -gt 0 ]]; then
  echo "${failed_projects} project integration suite(s) failed."
  exit 1
fi

echo "All integration suites completed."
