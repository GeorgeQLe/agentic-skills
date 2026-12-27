#!/usr/bin/env bash
set -euo pipefail

# Validates that committed public skills-catalog export artifacts are fresh.
# Usage: scripts/validate-skills-catalog-export.sh

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

cd "$REPO_ROOT"
node scripts/generate-skills-catalog-export.mjs --check
echo "Skills catalog export artifacts are fresh."
