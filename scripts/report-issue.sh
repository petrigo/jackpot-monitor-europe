#!/usr/bin/env bash
# Öffnet/aktualisiert eine Störungsmeldung (GitHub-Issue mit Label „stoerung“), wenn der Wächter Probleme meldet,
# und schließt sie, sobald alles wieder läuft. GitHub schickt dem Repo-Inhaber dazu eine E-Mail.
set -u
REPO="$GITHUB_REPOSITORY"
node scripts/watchdog.mjs > watchdog.md; rc=$?
cat watchdog.md >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
gh api -X POST "repos/$REPO/labels" -f name=stoerung -f color=d73a4a -f description="Automatische Störungsmeldung" >/dev/null 2>&1 || true
num=$(gh api "repos/$REPO/issues?labels=stoerung&state=open" --jq '.[0].number // empty')
if [ $rc -ne 0 ]; then
  if [ -z "$num" ]; then gh api -X POST "repos/$REPO/issues" -f title="Störung beim Jackpot-Abruf" -F body=@watchdog.md -f 'labels[]=stoerung' >/dev/null
  else gh api -X POST "repos/$REPO/issues/$num/comments" -F body=@watchdog.md >/dev/null; fi
  # Abruf-Kette neu starten, falls kein Lauf aktiv oder wartend ist
  active=$(gh api "repos/$REPO/actions/workflows/update-data.yml/runs?per_page=5" --jq '[.workflow_runs[]|select(.status=="in_progress" or .status=="queued" or .status=="pending")]|length')
  if [ "$active" = "0" ] && grep -q "Letzter Abruf vor" watchdog.md && grep -q "erwartet: alle 5 Minuten" watchdog.md; then
    gh api -X POST "repos/$REPO/actions/workflows/update-data.yml/dispatches" -f ref=main && echo "Abruf neu gestartet"
  fi
elif [ -n "$num" ]; then
  printf 'Behoben, alles läuft wieder.\n\n' | cat - watchdog.md > closing.md
  gh api -X POST "repos/$REPO/issues/$num/comments" -F body=@closing.md >/dev/null
  gh api -X PATCH "repos/$REPO/issues/$num" -f state=closed >/dev/null
fi
exit 0
