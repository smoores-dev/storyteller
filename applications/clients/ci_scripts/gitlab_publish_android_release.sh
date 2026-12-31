#!/usr/bin/env bash
# Verifies the signed release APK and uploads it to the generic package
# registry as storyteller-clients-android/<version>/Storyteller-<version>.apk.

set -euo pipefail

: "${VERSION:?VERSION is required}"

APK="AndroidApp/app/build/outputs/apk/release/app-release.apk"
PUBLISHED_NAME="Storyteller-${VERSION}.apk"
PUBLISHED_APK="${CI_PROJECT_DIR:-$PWD}/${PUBLISHED_NAME}"
APKSIGNER="${ANDROID_HOME}/build-tools/36.0.0/apksigner"

if [[ ! -f "${APK}" ]]; then
    echo "No signed release APK at ${APK}; were the signing variables set?" >&2
    exit 1
fi

"${APKSIGNER}" verify --verbose --print-certs "${APK}"

actual_cert=$(
    "${APKSIGNER}" verify --print-certs "${APK}" \
        | sed -n 's/^Signer #1 certificate SHA-256 digest: //p'
)
expected_cert="${ANDROID_SIGNING_CERT_SHA256:-}"

# An APK signed with any other key cannot upgrade an installed copy, and
# testers who install it cannot move to a correctly signed build later.
if [[ -n "${expected_cert}" && "${actual_cert}" != "${expected_cert}" ]]; then
    echo "Release signed with ${actual_cert}, expected ${expected_cert}." >&2
    exit 1
fi

cp "${APK}" "${PUBLISHED_APK}"

PKG_URL="${CI_API_V4_URL}/projects/${CI_PROJECT_ID}/packages/generic/storyteller-clients-android"
curl --fail --show-error -H "JOB-TOKEN: ${CI_JOB_TOKEN}" \
    --upload-file "${PUBLISHED_APK}" \
    "${PKG_URL}/${VERSION}/${PUBLISHED_NAME}"
echo
echo "Published ${PKG_URL}/${VERSION}/${PUBLISHED_NAME} signed with ${actual_cert}."
