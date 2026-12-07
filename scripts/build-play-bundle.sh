#!/bin/bash
# Build the .aab for Google Play, signed with the upload key.
# The password is read from 1Password, which asks you to approve.
set -euo pipefail
cd "$(dirname "$0")/../android"

ALARM_UPLOAD_PASSWORD=$(op read "op://Private/Alarm app upload key/password")
export ALARM_UPLOAD_PASSWORD

./gradlew app:bundleRelease
echo "Bundle: $(pwd)/app/build/outputs/bundle/release/app-release.aab"
