-- Add AI-generated photo description and analysis status fields.
ALTER TABLE "photos" ADD COLUMN "description" TEXT;
ALTER TABLE "photos" ADD COLUMN "analysis_status" TEXT;
ALTER TABLE "photos" ADD COLUMN "analyzed_at" TIMESTAMPTZ(3);

CREATE INDEX "photos_family_id_analysis_status_idx" ON "photos"("family_id", "analysis_status");
