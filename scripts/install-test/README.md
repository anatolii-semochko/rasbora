# The install test

Does Rasbora start by its own instructions? The commands are **read from the documentation** and typed on an empty
computer; then a browser does the guide's steps - the sign-in, a process, its place, the card - up to the picture on the
Dashboard. A mistake in the text fails the test the same as a mistake in the code.

| Scenario | The way |
|---|---|
| `first-start` | `docs/guide/getting-started/first-system.md` from `git clone` to the weather on the Dashboard, `make down-all`, `make up-all`: the data stayed. The commands are the same in all four languages |
| `upgrade` | the previous release with the same process and card, then the guide's "Update to a new version" |
| `aquarium` | the quick start of rasbora-aquarium's README, to a live tank |
| `new-project` | `make new-project`, its `make up-all`, the same steps in a project of one's own |

Each also checks: no container failed or restarts, no errors in the page. Pictures of every step and the logs are kept.

## Where it runs

- **GitHub** (`.github/workflows/install-test.yml`): on a release tag `v*` and by hand. The pictures - the run's artifacts.
- **Here**: `make install-test` (all four) or `make install-test SCENARIO=first-start`. A container with a Docker of its
  own: the stacks running on this computer, their ports and volumes are not touched. It takes the checkout with its
  uncommitted changes; pictures - `.install-test/<scenario>/`. `scripts/install-test/local.sh first-start -- --published`
  clones what GitHub gives to everyone; `FRESH=1` - nothing left from the last run.

## What it can't say

Real hardware (CAN, RS-485, a board), a Raspberry Pi (arm64), another distribution, Windows or macOS, a slow network, and how
the page looks to a person: look at the pictures. The weather needs the internet (Open-Meteo).
