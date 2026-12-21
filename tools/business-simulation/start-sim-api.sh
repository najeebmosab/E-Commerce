#!/bin/bash
# Starts a SEPARATE API instance for the business simulation (development only; refuses Production-like names).
# It uses the normal user secrets (signing key, gateway secret) so an administrator access token from the running
# app is accepted, relaxes the per-address rate limits (configuration only, no source change), keeps the e-mail
# files and uploads in a scratch folder, and tells the simulated gateway to post its webhook to THIS instance.
# usage: SIM_DB=ECommerce_Test_SimCheck SCRATCH=<dir> bash start-sim-api.sh      (listens on http://localhost:7081)
set -e
: "${SIM_DB:?set SIM_DB}"; : "${SCRATCH:?set SCRATCH}"
case "$SIM_DB" in ECommerce_Dev|ECommerce_Test_*) ;; *) echo "refusing database $SIM_DB"; exit 2;; esac
export ASPNETCORE_ENVIRONMENT=Development
export ConnectionStrings__Default="Server=localhost;Database=$SIM_DB;Integrated Security=True;Encrypt=True;TrustServerCertificate=True;Max Pool Size=100"
export ASPNETCORE_URLS=http://localhost:7081
export Payments__PublicBaseUrl=http://localhost:7081 Payments__SimulatedDelaySeconds=0
mkdir -p "$SCRATCH/mail" "$SCRATCH/media"
export Email__Folder="$SCRATCH/mail" Storage__Folder="${STORAGE_DIR:-$SCRATCH/media}"   # STORAGE_DIR: reuse the development picture folder (read only here) so product photos show
export RateLimiting__PermitsPerMinute=100000000 RateLimiting__MediaPermitsPerMinute=100000000
export Email__OutboxSweepSeconds=1   # drain the order e-mails (written to files, never sent anywhere) quickly
export Logging__LogLevel__Default=Warning
POLICY_ARGS=()
for p in register login refresh forgot-password reset-password change-password upload cart-preview quote place-order payment-attempt payment-simulate payment-webhook; do POLICY_ARGS+=("RateLimiting__Policies__$p=100000000"); done
cd "$(dirname "$0")/../../backend/src/ECommerce.Api"
exec env "${POLICY_ARGS[@]}" dotnet bin/Debug/net10.0/ECommerce.Api.dll
