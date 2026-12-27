#!/usr/bin/env bash
set -euo pipefail

# Keep the documented command usable with macOS Bash 3 and BSD utilities.
exec node "$(dirname "$0")/skill-deps.mjs" "$@"
