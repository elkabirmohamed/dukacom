#!/usr/bin/env bash
# Deploys Firestore security rules to the Firebase project.
#
# Prerequisite: Firebase CLI installed and authenticated.
#   npm install -g firebase-tools
#   firebase login
#
# Usage:
#   ./scripts/deploy-firestore-rules.sh <firebase-project-id>
#
# The project ID is the value of VITE_FIREBASE_PROJECT_ID from your
# Vercel environment variables (Firebase Console → Project settings).

set -euo pipefail

PROJECT_ID="${1:-}"

if [[ -z "$PROJECT_ID" ]]; then
  echo "Usage: $0 <firebase-project-id>" >&2
  echo "Find it in Firebase Console → Project settings, or in your Vercel env vars (VITE_FIREBASE_PROJECT_ID)." >&2
  exit 1
fi

# Resolve the dukacom artifact directory regardless of where the script is called from.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DUKACOM_DIR="$SCRIPT_DIR/../artifacts/dukacom"

if [[ ! -f "$DUKACOM_DIR/firebase.json" ]]; then
  echo "Missing $DUKACOM_DIR/firebase.json" >&2
  exit 1
fi

echo "Deploying Firestore rules from $DUKACOM_DIR/firestore.rules to project '$PROJECT_ID'…"
cd "$DUKACOM_DIR"
firebase deploy --only firestore:rules --project "$PROJECT_ID"
