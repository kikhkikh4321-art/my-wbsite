#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${E2E_BASE_URL:-http://127.0.0.1:3000}"

if ! command -v playwright-cli >/dev/null 2>&1; then
  echo "ERROR: playwright-cli is required on PATH to run E2E smoke checks." >&2
  exit 1
fi

cleanup() {
  playwright-cli close >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "1) Verifying HTTP health & public encyclopedia API..."
HEALTH_JSON="$(curl -fsS "${BASE_URL}/api/health")"
[[ "${HEALTH_JSON}" == *'"ok":true'* ]]
PUB_JSON="$(curl -fsS "${BASE_URL}/api/encyclopedia/public")"
[[ "${PUB_JSON}" == *'publishedDishes'* ]]

echo "2) Checking dish catalog (desktop 1440x900) & deep link /dishes/couscous-algerois..."
playwright-cli open "${BASE_URL}/dishes/couscous-algerois" >/dev/null
playwright-cli resize 1440 900 >/dev/null
sleep 1
TITLE_EVAL="$(playwright-cli eval "document.body.innerText.includes('Couscous')")"
[[ "${TITLE_EVAL}" == *"true"* ]]

echo "3) Verifying Calculators, Ramadan Guide, Daily Meal Diary, Privacy/Terms (Law 18-07), Login & Admin..."
playwright-cli goto "${BASE_URL}/calculators?autostart=1" >/dev/null
sleep 1
[[ "$(playwright-cli eval "document.body.innerText.includes('Mifflin') || document.body.innerText.includes('BMI')")" == *"true"* ]]

playwright-cli goto "${BASE_URL}/ramadan?autostart=1" >/dev/null
sleep 1
[[ "$(playwright-cli eval "document.body.innerText.includes('Ramadan') && document.body.innerText.includes('Iftar')")" == *"true"* ]]

playwright-cli goto "${BASE_URL}/diary?autostart=1" >/dev/null
sleep 1
[[ "$(playwright-cli eval "document.body.innerText.includes('Diary') && document.body.innerText.includes('Iftar')")" == *"true"* ]]

playwright-cli goto "${BASE_URL}/privacy" >/dev/null
sleep 1
[[ "$(playwright-cli eval "document.body.innerText.includes('18-07')")" == *"true"* ]]

playwright-cli goto "${BASE_URL}/terms" >/dev/null
sleep 1
[[ "$(playwright-cli eval "document.body.innerText.includes('Unavailable')")" == *"true"* ]]

for route in "/login" "/admin"; do
  playwright-cli goto "${BASE_URL}${route}" >/dev/null
  sleep 1
  [[ "$(playwright-cli eval "document.body.innerText.trim().length > 80")" == *"true"* ]]
done

echo "4) Verifying mobile viewport (390x844) horizontal overflow check..."
playwright-cli resize 390 844 >/dev/null
playwright-cli goto "${BASE_URL}/ramadan?autostart=1" >/dev/null
sleep 1
NO_OVERFLOW="$(playwright-cli eval "document.documentElement.scrollWidth <= window.innerWidth + 2")"
[[ "${NO_OVERFLOW}" == *"true"* ]]

echo "5) Checking browser console for fatal application errors..."
CONSOLE_OUT="$(playwright-cli console || true)"
FILTERED_OUT="$(printf '%s\n' "${CONSOLE_OUT}" | grep -viE "@vite/client|ws://" || true)"
if printf '%s\n' "${FILTERED_OUT}" | grep -qiE "Uncaught|ReferenceError|TypeError|Failed to load module"; then
  echo "ERROR: Fatal console error detected:" >&2
  printf '%s\n' "${FILTERED_OUT}" >&2
  exit 1
fi

echo "PASS: MIZANUTRA E2E smoke suite completed cleanly against ${BASE_URL}."
