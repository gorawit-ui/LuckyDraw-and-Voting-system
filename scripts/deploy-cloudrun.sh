#!/usr/bin/env bash
# build + deploy ขึ้น Cloud Run (รันจากโฟลเดอร์ repo) — ต้องรัน scripts/gcloud-setup.sh มาก่อน 1 ครั้ง
#   PROJECT=party-challenge bash scripts/deploy-cloudrun.sh
# วันงาน: MIN=1 bash scripts/deploy-cloudrun.sh (กันหน้าเว็บช้าตอนเปิดครั้งแรก) แล้ว deploy กลับเป็น MIN=0 หลังงาน
set -euo pipefail
PROJECT="${PROJECT:-party-challenge}"
REGION="${REGION:-asia-southeast1}"
SERVICE="${SERVICE:-party-challenge}"
MIN="${MIN:-0}"

gcloud run deploy "$SERVICE" \
  --project "$PROJECT" \
  --source . \
  --region "$REGION" \
  --service-account "party-challenge-web@$PROJECT.iam.gserviceaccount.com" \
  --set-env-vars STORE_BACKEND=firestore \
  --allow-unauthenticated \
  --min-instances "$MIN" --max-instances 3 \
  --cpu-throttling \
  --memory 512Mi
