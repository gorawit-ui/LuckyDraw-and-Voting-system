#!/usr/bin/env bash
# build + deploy ขึ้น Cloud Run (รันจากโฟลเดอร์ repo) — ต้องรัน scripts/gcloud-setup.sh มาก่อน 1 ครั้ง
#   bash scripts/deploy-cloudrun.sh            (อ่าน PROJECT, AUTH_SLACK_ID, SLACK_TEAM_ID จาก scripts/deploy.env)
# วันงาน: MIN=1 bash scripts/deploy-cloudrun.sh (กันหน้าเว็บช้าตอนเปิดครั้งแรก) แล้ว deploy กลับเป็น MIN=0 หลังงาน
# Sign in with Slack เปิดเองเมื่อมี secret ใน Secret Manager ครบ: slack-client-secret, auth-secret (ไม่มี = โหมดเดโม ไม่ต้อง login)
set -euo pipefail
cd "$(dirname "$0")/.."
# ค่าที่พิมพ์หน้าคำสั่ง (PROJECT=... bash ...) ชนะค่าในไฟล์
_P="${PROJECT:-}"
[ -f scripts/deploy.env ] && . scripts/deploy.env
PROJECT="${_P:-${PROJECT:-party-challenge}}"
REGION="${REGION:-asia-southeast1}"
SERVICE="${SERVICE:-party-challenge}"
MIN="${MIN:-0}"

ENVV="STORE_BACKEND=firestore"
SECRETS=""
if [ -n "${AUTH_SLACK_ID:-}" ] && [ -n "${SLACK_TEAM_ID:-}" ] \
  && gcloud secrets describe slack-client-secret --project "$PROJECT" >/dev/null 2>&1 \
  && gcloud secrets describe auth-secret --project "$PROJECT" >/dev/null 2>&1; then
  NUM="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
  ENVV="$ENVV,AUTH_SLACK_ID=$AUTH_SLACK_ID,SLACK_TEAM_ID=$SLACK_TEAM_ID,AUTH_URL=${AUTH_URL:-https://$SERVICE-$NUM.$REGION.run.app}"
  SECRETS="AUTH_SLACK_SECRET=slack-client-secret:latest,AUTH_SECRET=auth-secret:latest"
  echo "→ เปิด Sign in with Slack (Team $SLACK_TEAM_ID)"
else
  echo "→ ไม่มี secret Slack ครบ — deploy แบบไม่ต้อง login (โหมดเดโม)"
fi

gcloud run deploy "$SERVICE" \
  --project "$PROJECT" \
  --source . \
  --region "$REGION" \
  --service-account "party-challenge-web@$PROJECT.iam.gserviceaccount.com" \
  --set-env-vars "$ENVV" \
  ${SECRETS:+--set-secrets "$SECRETS"} \
  --allow-unauthenticated \
  --min-instances "$MIN" --max-instances 3 \
  --cpu-throttling \
  --memory 512Mi
