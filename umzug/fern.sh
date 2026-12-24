#!/usr/bin/env bash
# Erzeugt die kleine Fassung für die Bereitstellung: Der Servercode wird fest an einen Stand (Commit) dieses Repositorys gebunden geladen.
# Aufruf: umzug/fern.sh <Commit> > index.ts
set -euo pipefail
C="${1:?Commit}"; sed -E "s#(['\"])\.\./\.\./api/#\1https://raw.githubusercontent.com/azzyno/jarvis/$C/api/#g" "$(dirname "$0")/edge/index.ts"
