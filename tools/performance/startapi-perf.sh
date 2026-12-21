#!/bin/bash
# Starts the Release API against a THROWAWAY performance database with relaxed rate limits (measurement only; never Production).
# usage: SCRATCH=<dir for mail and media> PERF_DB=ECommerce_Test_PerfAudit bash startapi-perf.sh   (listens on http://localhost:5090)
set -e
: "${SCRATCH:?set SCRATCH}"; DB="${PERF_DB:-ECommerce_Test_PerfAudit}"
case "$DB" in ECommerce_Test_*) ;; *) echo "refusing: not an ECommerce_Test_* database"; exit 2;; esac
export ASPNETCORE_ENVIRONMENT=Development
export ConnectionStrings__Default="Server=.;Database=$DB;Trusted_Connection=True;TrustServerCertificate=True;Max Pool Size=100"
export Auth__SigningKey="$(head -c 48 /dev/urandom | base64 -w0)"
export Payments__GatewaySecret="$(head -c 32 /dev/urandom | base64 -w0)"
export Payments__SimulatedDelaySeconds=0
mkdir -p "$SCRATCH/mail" "$SCRATCH/media"
export Email__Folder="$SCRATCH/mail" Storage__Folder="$SCRATCH/media"
export RateLimiting__PermitsPerMinute=100000000 RateLimiting__MediaPermitsPerMinute=100000000
# Policy names contain hyphens, which bash cannot export: they are passed through env.
POLICY_ARGS=()
for p in register login refresh forgot-password reset-password change-password upload cart-preview quote place-order payment-attempt payment-simulate payment-webhook; do POLICY_ARGS+=("RateLimiting__Policies__$p=100000000"); done
export Logging__LogLevel__Default=Warning
export ASPNETCORE_URLS=http://localhost:5090
cd "$(dirname "$0")/../../backend/src/ECommerce.Api"
exec env "${POLICY_ARGS[@]}" dotnet bin/Release/net10.0/ECommerce.Api.dll
