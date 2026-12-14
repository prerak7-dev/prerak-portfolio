#!/usr/bin/env bash
set -Eeuo pipefail

source_url=https://github.com/prerak7-dev/AegisTelemetryAnalyticTool.git
revision=d1911424e45bebd7d28a945e48c50dde2855c83e
demo_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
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

if [[ "$mode" == stop ]]; then
  phase="stopping containers"
  "${compose[@]}" down --remove-orphans
  exit 0
fi

phase="starting the telemetry pipeline"
printf '\nStarting the private Aegis stack. First launch downloads the Docker images.\n'
"${compose[@]}" up --detach --build --wait --wait-timeout 150 redpanda clickhouse collector processor

counts() {
  "${compose[@]}" exec -T clickhouse sh -c \
    'clickhouse-client --password "$CLICKHOUSE_PASSWORD" --query "$1"' sh \
    "SELECT (SELECT count() FROM aegis_telemetry.agg_zone_30s WHERE build_version = 'portfolio-baseline' AND window_end > now() - INTERVAL 15 MINUTE), (SELECT count() FROM aegis_telemetry.incidents WHERE build_version = 'portfolio-meltdown' AND detected_at > now() - INTERVAL 15 MINUTE) FORMAT TSV"
}

simulate() {
  "${compose[@]}" run --rm --no-deps -T dashboard python -u /app/simulator/generate_traffic.py \
    --collector-url http://collector:8000 --scenario "$1" --build-version "$2" \
    --events-per-second "$3" --duration-sec "$4" --batch-size "$5"
}

phase="checking the latest telemetry"
before="$(counts)"
read -r baseline incidents <<< "$before"
if [[ "$mode" == replay || "$baseline" == 0 || "$incidents" == 0 ]]; then
  phase="streaming the baseline"
  printf '\nStreaming normal gameplay telemetry (45 seconds) ...\n'
  "${compose[@]}" build dashboard
  simulate normal_load portfolio-baseline 120 45 60
  phase="recreating the incident"
  printf '\nRecreating the weekend event meltdown (65 seconds) ...\n'
  simulate weekend_event_meltdown portfolio-meltdown 360 65 120

  phase="waiting for new aggregate windows and incident reports"
  printf '\nWaiting for the processor to write the telemetry and incident reports ...\n'
  for ((attempt = 0; attempt < 30; attempt++)); do
    read -r current_baseline current_incidents <<< "$(counts)"
    if (( current_baseline > baseline && current_incidents > incidents )); then
      baseline="$current_baseline"
      incidents="$current_incidents"
      break
    fi
    sleep 3
  done
  if (( attempt == 30 )); then
    printf 'No new baseline windows and incident reports appeared in ClickHouse. Check the processor logs.\n' >&2
    "${compose[@]}" logs --tail 35 processor >&2
    exit 1
  fi
fi

phase="opening the dashboard"
"${compose[@]}" up --detach --wait --wait-timeout 90 dashboard
printf '\nAegis is ready: %s baseline windows and %s detected incidents.\n' "$baseline" "$incidents"
printf 'Dashboard: http://127.0.0.1:8501 (Aegis live dashboard in the Ports tab).\n'
if [[ -n "${CODESPACE_NAME:-}" && -n "${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-}" ]]; then
  printf 'Private Codespaces URL: https://%s-8501.%s/\n' "$CODESPACE_NAME" "$GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN"
fi
