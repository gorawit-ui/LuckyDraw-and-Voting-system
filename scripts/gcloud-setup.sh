#!/usr/bin/env bash
# ตั้งค่า Google Cloud ครั้งแรก (รันครั้งเดียวหลังได้ project + สิทธิ์ Editor) — รันใน Cloud Shell หรือเครื่องที่ login gcloud แล้ว
#   PROJECT=party-challenge bash scripts/gcloud-setup.sh
# รันซ้ำได้: ขั้นที่ทำไปแล้วจะข้าม
set -euo pipefail
PROJECT="${PROJECT:-party-challenge}"
REGION="${REGION:-asia-southeast1}"
SA="party-challenge-web"
SA_EMAIL="$SA@$PROJECT.iam.gserviceaccount.com"

gcloud config set project "$PROJECT"

echo "== 1) เปิด API: Cloud Run, Cloud Build, Artifact Registry, Firestore, Secret Manager"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  firestore.googleapis.com secretmanager.googleapis.com

echo "== 2) สร้าง Firestore (Native mode, $REGION)"
if gcloud firestore databases describe --database='(default)' >/dev/null 2>&1; then
  echo "   มีอยู่แล้ว ข้าม"
else
  gcloud firestore databases create --database='(default)' --location="$REGION" --type=firestore-native
fi

echo "== 3) service account ของเว็บ (อ่าน/เขียน Firestore ได้อย่างเดียว ไม่มีไฟล์ key)"
gcloud iam service-accounts describe "$SA_EMAIL" >/dev/null 2>&1 || \
  gcloud iam service-accounts create "$SA" --display-name="Party Challenge web (Cloud Run)"
gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA_EMAIL" \
  --role=roles/datastore.user --condition=None >/dev/null

echo "== 4) ให้ Firestore ลบข้อมูลเก่าเอง (field expireAt = 90 วันหลังแก้ไขล่าสุด)"
for g in pc_state parts; do
  gcloud firestore fields ttls update expireAt --collection-group="$g" --enable-ttl --async >/dev/null || true
done

echo "เสร็จแล้ว → deploy ด้วย: PROJECT=$PROJECT bash scripts/deploy-cloudrun.sh"
