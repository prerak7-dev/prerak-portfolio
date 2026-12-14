#!/usr/bin/env bash
set -Eeuo pipefail

source_url=https://github.com/prerak7-dev/AegisTelemetryAnalyticTool.git
demo_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
source "$demo_dir/images.env"
export AEGIS_IMAGE_RELEASE
revision="$AEGIS_SOURCE_REVISION"
state_dir="${XDG_DATA_HOME:-$HOME/.local/share}/aegis-portfolio-demo/$revision"
source_dir="$state_dir/source"
mode="${1:-start}"

case "$mode" in
  start|replay|stop) ;;
  *) printf 'Usage: %s [start|replay|stop]\n' "$0" >&2; exit 2 ;;
esac

umask 077
mkdir -p "$state_dir"
exec 9>"$state_dir/start.lock"
flock 9

if [[ "$mode" == stop && ! -d "$source_dir/.git" ]]; then
  exit 0
fi

trap 'printf "\nAegis setup stopped at step: %s. See the terminal output above.\n" "$phase" >&2' ERR
phase="fetching the pinned Aegis release"
if [[ ! -f "$source_dir/.git/HEAD" ]]; then
  git init -q "$source_dir"
fi
if [[ "$(git -C "$source_dir" rev-parse --verify HEAD 2>/dev/null || true)" != "$revision" ]]; then
  git -C "$source_dir" fetch -q --depth=1 "$source_url" "$revision"
  git -C "$source_dir" checkout -q --detach "$revision"
fi

phase="configuring the private stack"
if [[ ! -s "$state_dir/password" ]]; then
  openssl rand -hex 24 > "$state_dir/password.tmp"
  mv "$state_dir/password.tmp" "$state_dir/password"
fi
export AEGIS_DEMO_PASSWORD
AEGIS_DEMO_PASSWORD="$(<"$state_dir/password")"

compose=(docker compose --project-name aegis-portfolio-demo
  --file "$source_dir/docker-compose.yml" --file "$demo_dir/compose.yml")

retry() {
  local attempts="$1" delay="$2"
  shift 2
  until "$@"; do
    if (( --attempts == 0 )); then return 1; fi
    sleep "$delay"
  done
}

install_images() {
  local required_images bundle_dir archive digest expected actual base_url
  local -a images
  required_images="$("${compose[@]}" config --images redpanda clickhouse collector processor dashboard)"
  mapfile -t images <<< "$required_images"
  if docker image inspect "${images[@]}" >/dev/null 2>&1; then return 0; fi

  bundle_dir="${AEGIS_DEMO_IMAGE_BUNDLE_DIR:-$state_dir/$AEGIS_IMAGE_RELEASE}"
  archive="$bundle_dir/aegis-images-linux-amd64.tar.gz"
  digest="$archive.sha256"
  if [[ -z "${AEGIS_DEMO_IMAGE_BUNDLE_DIR:-}" ]]; then
    base_url="https://github.com/prerak7-dev/prerak-portfolio/releases/download/$AEGIS_IMAGE_RELEASE"
    mkdir -p "$bundle_dir"
    printf '\nDownloading the prebuilt Aegis stack from GitHub Releases ...\n'
    curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --retry 3 --retry-all-errors \
      --connect-timeout 15 --max-time 180 "$base_url/${digest##*/}" --output "$digest"
    curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --retry 3 --retry-all-errors \
      --connect-timeout 15 --max-time 480 "$base_url/${archive##*/}" --output "$archive"
  fi

  printf '\nVerifying and loading the prebuilt images ...\n'
  expected="$(<"$digest")"
  actual="$(sha256sum "$archive")"
  if [[ ! "$expected" =~ ^[a-f0-9]{64}$ || "${actual%% *}" != "$expected" ]]; then
    printf 'The Aegis download failed its checksum. No images were loaded.\n' >&2
    return 1
  fi
  docker image load --input "$archive"
  docker image inspect "${images[@]}" >/dev/null
  if [[ -z "${AEGIS_DEMO_IMAGE_BUNDLE_DIR:-}" ]]; then
    rm -- "$archive" "$digest"
  fi
}

phase="waiting for the Docker engine"
retry 30 2 timeout 5s docker info --format '{{.ServerVersion}}' >/dev/null

if [[ "$mode" == stop ]]; then
  phase="stopping containers"
  "${compose[@]}" down --remove-orphans
  exit 0
fi

query() {
  "${compose[@]}" exec -T clickhouse sh -c \
    'clickhouse-client --password "$CLICKHOUSE_PASSWORD" --param_since="$1" --query "$2"' sh "$@"
}

counts() {
  query "$1" "SELECT
    (SELECT count() FROM aegis_telemetry.agg_zone_30s WHERE build_version = 'portfolio-baseline' AND window_end > toDateTime({since:UInt32})),
    (SELECT count() FROM aegis_telemetry.incidents WHERE build_version = 'portfolio-meltdown' AND detected_at >= toDateTime({since:UInt32}))
    FORMAT TSV"
}

simulate() {
  "${compose[@]}" run --pull never --rm --no-deps -T dashboard python -u /app/simulator/generate_traffic.py \
    --collector-url http://collector:8000 --scenario "$1" --build-version "$2" \
    --events-per-second "$3" --duration-sec "$4" --batch-size "$5"
}

await_probe() {
  local rows
  rows="$(query "$1" "SELECT count() FROM aegis_telemetry.raw_events WHERE build_version = 'portfolio-baseline' AND ingest_time >= toDateTime({since:UInt32})")" || return 1
  [[ "$rows" =~ ^[1-9][0-9]*$ ]]
}

probe_pipeline() {
  simulate normal_load portfolio-baseline 30 6 30 && retry 5 2 await_probe "$1"
}

await_reports() {
  local result
  result="$(counts "$seed_since")" || return 1
  read -r current_baseline current_incidents <<< "$result"
  (( current_baseline > baseline && current_incidents > incidents ))
}

dashboard_health() {
  curl --silent --show-error --fail --max-time 5 http://127.0.0.1:8501/_stcore/health
}

print_ready() {
  printf '\nAegis is ready: %s baseline windows and %s detected incidents.\n' "$baseline" "$incidents"
  printf 'Dashboard: http://127.0.0.1:8501 (Aegis live dashboard in the Ports tab).\n'
  if [[ -n "${CODESPACE_NAME:-}" && -n "${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-}" ]]; then
    printf 'Private Codespaces URL: https://%s-8501.%s/\n' "$CODESPACE_NAME" "$GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN"
  fi
}

recent_since="$(( $(date +%s) - 720 ))"
# Container start and editor attach can both invoke this script. The lock above
# serializes them, and a healthy, freshly seeded stack needs no second build.
phase="checking the running dashboard"
if [[ "$mode" == start ]] && dashboard_health >/dev/null 2>&1 &&
  before="$(counts "$recent_since" 2>/dev/null)"; then
  read -r baseline incidents <<< "$before"
  if (( baseline > 0 && incidents > 0 )); then
    print_ready
    exit 0
  fi
fi

phase="loading the prebuilt stack"
install_images
phase="starting the telemetry pipeline"
printf '\nStarting the private Aegis stack ...\n'
retry 2 3 "${compose[@]}" up --detach --no-build --pull never --wait --wait-timeout 180 redpanda clickhouse collector processor

phase="checking the latest telemetry"
before="$(retry 15 2 counts "$recent_since")"
read -r baseline incidents <<< "$before"
if [[ "$mode" == replay || "$baseline" == 0 || "$incidents" == 0 ]]; then
  # The processor starts at Kafka's latest offset. Confirm it is consuming
  # before sending the demo workload, rather than relying on container state.
  phase="waiting for a probe event to reach ClickHouse"
  printf '\nChecking the telemetry pipeline before starting the demo ...\n'
  if ! retry 4 2 probe_pipeline "$(date +%s)"; then
    "${compose[@]}" logs --tail 35 processor >&2
    printf 'Aegis setup stopped at step: %s.\n' "$phase" >&2
    exit 1
  fi

  seed_since="$(date +%s)"
  before="$(retry 5 2 counts "$seed_since")"
  read -r baseline incidents <<< "$before"
  phase="streaming the baseline"
  printf '\nStreaming normal gameplay telemetry (45 seconds) ...\n'
  retry 2 3 simulate normal_load portfolio-baseline 120 45 60
  phase="recreating the incident"
  printf '\nRecreating the weekend event meltdown (65 seconds) ...\n'
  retry 2 3 simulate weekend_event_meltdown portfolio-meltdown 360 65 120

  phase="waiting for new aggregate windows and incident reports"
  printf '\nWaiting for the processor to write the telemetry and incident reports ...\n'
  if ! retry 40 3 await_reports; then
    printf 'No new baseline windows and incident reports appeared in ClickHouse. Check the processor logs.\n' >&2
    "${compose[@]}" logs --tail 35 processor >&2
    exit 1
  fi
  baseline="$current_baseline"
  incidents="$current_incidents"
fi

phase="opening the dashboard"
"${compose[@]}" up --detach --no-build --pull never --wait --wait-timeout 90 dashboard
retry 10 2 dashboard_health >/dev/null
print_ready
