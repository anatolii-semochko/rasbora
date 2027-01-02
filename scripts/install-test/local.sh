#!/usr/bin/env bash
# The install test on a developer's computer: in a container with a Docker of its own, so the stacks running here, their
# ports and volumes are not touched. The container is privileged - Docker in Docker needs it.
#
#   scripts/install-test/local.sh [scenario ...] [-- options of run.mjs]   no scenario - all four
#
# Tests this checkout (and ../rasbora-aquarium) with its uncommitted changes of tracked files - a new file must be at least
# `git add`-ed; `-- --published` - what GitHub gives to everyone.
# Pictures and logs - .install-test/<scenario>/. The inner Docker's images stay in the volume rasbora-install-test (a
# second run is faster; a truly empty computer: FRESH=1). Remove it: docker volume rm rasbora-install-test
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../.." && pwd)
AQUARIUM=$(realpath "${AQUARIUM_PATH:-$REPO/../rasbora-aquarium}")
MIN_FREE_GB=15

scenarios=()
while [ $# -gt 0 ] && [ "$1" != -- ]; do scenarios+=("$1"); shift; done
[ "${1:-}" = -- ] && shift
[ ${#scenarios[@]} -gt 0 ] || scenarios=(first-start aquarium new-project upgrade)

free=$(df -BG --output=avail "$(docker info -f '{{.DockerRootDir}}' 2>/dev/null)" 2>/dev/null | tail -1 | tr -dc 0-9 || true)
[ -n "$free" ] || free=$(df -BG --output=avail / | tail -1 | tr -dc 0-9)
if [ "$free" -lt "$MIN_FREE_GB" ]; then echo "Only $free GB free - the test needs about $MIN_FREE_GB." >&2; exit 1; fi

# the work tree as a commit nobody sees (git stash create changes nothing in the checkout)
snapshot() {
  local new c
  new=$(git -C "$1" ls-files --others --exclude-standard | head -5)
  [ -z "$new" ] || echo "$1: new files git does not know - the test goes without them (git add first):"$'\n'"$new" >&2
  c=$(git -C "$1" stash create); echo "${c:-HEAD}"
}
CORE_REF=$(snapshot "$REPO"); AQUARIUM_REF=$(snapshot "$AQUARIUM")

docker build -q -t rasbora-install-test -f "$HERE/Dockerfile.local" "$HERE" >/dev/null
[ -z "${FRESH:-}" ] || docker volume rm -f rasbora-install-test >/dev/null
failed=()
for s in "${scenarios[@]}"; do
  out="$REPO/.install-test/$s"
  rm -rf "$out"; mkdir -p "$out"
  docker run --rm --privileged --name "install-test-$s" --shm-size 1g \
    -v rasbora-install-test:/var/lib/docker -v "$REPO:/src/rasbora:ro" -v "$AQUARIUM:/src/rasbora-aquarium:ro" -v "$out:/out" \
    rasbora-install-test bash -c '
      dockerd >/out/dockerd.log 2>&1 & daemon=$!
      for i in $(seq 60); do docker info >/dev/null 2>&1 && break; sleep 1; done
      # the previous run'"'"'s containers, if it was cut short
      docker ps -aq | xargs -r docker rm -f >/dev/null; docker volume prune -af >/dev/null
      git config --global --add safe.directory "*"
      node /src/rasbora/scripts/install-test/run.mjs "$@" --aquarium /src/rasbora-aquarium --out /out; code=$?
      # a daemon cut short leaves its image store broken for the next run
      kill $daemon; wait $daemon
      chown -R '"$(id -u):$(id -g)"' /out; exit $code' _ "$s" --ref "$CORE_REF" --aquarium-ref "$AQUARIUM_REF" "$@" || failed+=("$s")
done
[ ${#failed[@]} -eq 0 ] && echo "All passed: ${scenarios[*]}" || { echo "Failed: ${failed[*]} - see .install-test/" >&2; exit 1; }
