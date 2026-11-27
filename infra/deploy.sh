#!/usr/bin/env bash
# Deploy with environment variables (API Lambda + SAM stack + front end).
#   Required: AWS_PROFILE (or an already authenticated environment)
#   Optional: STACK_NAME REGION PREFIX BEDROCK_TEXT_MODEL BEDROCK_IMAGE_MODEL BEDROCK_IMAGE_REGION
#             ROLE_ARN (existing Lambda execution role; empty = create one) ROLE_NAME (name of the created role)
#             BASIC_AUTH_USER BASIC_AUTH_PASSWORD (empty = no basic auth; optional)
#             VITE_LOGIN_PASSWORD (passphrase of the in-game login screen; empty = the build has no login password)
#             THROTTLE_RATE THROTTLE_BURST SKIP_FRONTEND=1
set -euo pipefail
cd "$(dirname "$0")/.."

STACK_NAME="${STACK_NAME:-re-cardventure}"
REGION="${REGION:-${AWS_REGION:-ap-northeast-1}}"
export AWS_REGION="$REGION" AWS_DEFAULT_REGION="$REGION"

bash infra/build.sh

# Empty parameters are not passed (template defaults are empty; SAM CLI rejects "Key=").
OVERRIDES=(
  "Prefix=${PREFIX:-re-cardventure}"
  "BedrockTextModel=${BEDROCK_TEXT_MODEL:-jp.anthropic.claude-haiku-4-5-20251001-v1:0}"
  "BedrockImageModel=${BEDROCK_IMAGE_MODEL:-stability.stable-image-core-v1:1}"
  "BedrockImageRegion=${BEDROCK_IMAGE_REGION:-us-west-2}"
  "ThrottleRate=${THROTTLE_RATE:-5}"
  "ThrottleBurst=${THROTTLE_BURST:-10}"
)
[ -n "${ROLE_ARN:-}" ] && OVERRIDES+=("ExistingRoleArn=${ROLE_ARN}")
[ -n "${ROLE_NAME:-}" ] && OVERRIDES+=("RoleName=${ROLE_NAME}")
[ -n "${BASIC_AUTH_USER:-}" ] && OVERRIDES+=("BasicAuthUser=${BASIC_AUTH_USER}")
[ -n "${BASIC_AUTH_PASSWORD:-}" ] && OVERRIDES+=("BasicAuthPassword=${BASIC_AUTH_PASSWORD}")

sam deploy -t infra/template.yaml --stack-name "$STACK_NAME" --region "$REGION" \
  --resolve-s3 --capabilities CAPABILITY_IAM CAPABILITY_NAMED_IAM \
  --no-confirm-changeset --no-fail-on-empty-changeset \
  --parameter-overrides "${OVERRIDES[@]}"

out() { aws cloudformation describe-stacks --stack-name "$STACK_NAME" \
  --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text; }
APP_ID="$(out AmplifyAppId)"; SITE_URL="$(out SiteUrl)"

if [ "${SKIP_FRONTEND:-0}" != "1" ]; then
  # Build in API mode. /api is same-origin; the Amplify rewrite forwards it to API Gateway.
  # VITE_* values end up in the bundle, so VITE_LOGIN_PASSWORD is only a simple gate, not a secret.
  # The login screen is always shown; if Amplify basic auth is also on, the player sees both.
  npm ci --no-audit --no-fund --silent
  VITE_USE_MOCK=false VITE_API_BASE_URL= VITE_LOGIN_PASSWORD="${VITE_LOGIN_PASSWORD:-}" npm run build
  rm -f build/frontend.zip
  python -c "import shutil;shutil.make_archive('build/frontend','zip','dist')"
  J="$(aws amplify create-deployment --app-id "$APP_ID" --branch-name main --output json)"
  URL="$(echo "$J" | python -c "import sys,json;print(json.load(sys.stdin)['zipUploadUrl'])")"
  JOB="$(echo "$J" | python -c "import sys,json;print(json.load(sys.stdin)['jobId'])")"
  curl -sSf -T build/frontend.zip "$URL"
  aws amplify start-deployment --app-id "$APP_ID" --branch-name main --job-id "$JOB" >/dev/null
  for _ in $(seq 1 30); do
    S="$(aws amplify get-job --app-id "$APP_ID" --branch-name main --job-id "$JOB" --query job.summary.status --output text)"
    [ "$S" = SUCCEED ] && break
    [ "$S" = FAILED ] && { echo "Amplify deployment FAILED" >&2; exit 1; }
    sleep 6
  done
fi
echo "Site: $SITE_URL"
