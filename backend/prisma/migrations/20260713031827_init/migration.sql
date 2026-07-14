-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "display_name" TEXT,
    "avatar_url" TEXT,
    "family_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "families" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "families_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_members" (
    "id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBER',
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_invitations" (
    "id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "inviter_id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBER',
    "email" TEXT,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "family_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "children" (
    "id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "avatar" TEXT,
    "birth_date" TIMESTAMPTZ(3),
    "gender" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "children_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photos" (
    "id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "child_id" TEXT,
    "uploader_id" TEXT NOT NULL,
    "original_key" TEXT NOT NULL,
    "resized_key" TEXT,
    "thumb_key" TEXT,
    "taken_at" TIMESTAMPTZ(3),
    "uploaded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checksum" TEXT,
    "file_size" INTEGER,
    "mime_type" TEXT,

    CONSTRAINT "photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photo_tags" (
    "photo_id" TEXT NOT NULL,
    "tag" TEXT NOT NULL,

    CONSTRAINT "photo_tags_pkey" PRIMARY KEY ("photo_id","tag")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "target_id" TEXT,
    "ip" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "upload_tasks" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "child_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "total_files" INTEGER NOT NULL DEFAULT 0,
    "uploaded_files" INTEGER NOT NULL DEFAULT 0,
    "failed_files" INTEGER NOT NULL DEFAULT 0,
    "total_bytes" BIGINT,
    "uploaded_bytes" BIGINT NOT NULL DEFAULT 0,
    "started_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "upload_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "upload_task_files" (
    "id" TEXT NOT NULL,
    "task_id" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_size" BIGINT NOT NULL,
    "checksum" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "uploaded_bytes" BIGINT NOT NULL DEFAULT 0,
    "total_chunks" INTEGER NOT NULL DEFAULT 1,
    "uploaded_chunks" INTEGER NOT NULL DEFAULT 0,
    "photo_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "upload_task_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chunk_uploads" (
    "id" TEXT NOT NULL,
    "file_record_id" TEXT NOT NULL,
    "chunk_index" INTEGER NOT NULL,
    "chunk_size" INTEGER NOT NULL,
    "etag" TEXT NOT NULL,
    "uploaded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chunk_uploads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "albums" (
    "id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "cover_photo_id" TEXT,
    "is_smart" BOOLEAN NOT NULL DEFAULT false,
    "smart_rules" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "photo_count" INTEGER NOT NULL DEFAULT 0,
    "is_shared" BOOLEAN NOT NULL DEFAULT false,
    "share_token" TEXT,
    "share_expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "albums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "album_photos" (
    "id" TEXT NOT NULL,
    "album_id" TEXT NOT NULL,
    "photo_id" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "added_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "added_by" TEXT NOT NULL,

    CONSTRAINT "album_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photo_faces" (
    "id" TEXT NOT NULL,
    "photo_id" TEXT NOT NULL,
    "aws_face_id" TEXT,
    "bounding_box" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "emotion" TEXT,
    "emotion_confidence" DOUBLE PRECISION,
    "age_range_low" INTEGER,
    "age_range_high" INTEGER,
    "gender" TEXT,
    "smile" BOOLEAN,
    "smile_confidence" DOUBLE PRECISION,
    "glasses" TEXT,
    "beard" BOOLEAN,
    "mustache" BOOLEAN,
    "eyes_open" BOOLEAN,
    "eyes_open_confidence" DOUBLE PRECISION,
    "mouth_open" BOOLEAN,
    "mouth_open_confidence" DOUBLE PRECISION,
    "landmarks" TEXT,
    "pose" TEXT,
    "quality" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photo_faces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "persons" (
    "id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "name" TEXT,
    "avatar_photo_id" TEXT,
    "face_count" INTEGER NOT NULL DEFAULT 0,
    "is_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "birth_year" INTEGER,
    "gender" TEXT,
    "relationship" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "persons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "person_faces" (
    "id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "photo_face_id" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "person_faces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "milestones" (
    "id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "child_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "event_date" TIMESTAMPTZ(3) NOT NULL,
    "event_type" TEXT NOT NULL,
    "importance" INTEGER NOT NULL DEFAULT 0,
    "photo_id" TEXT,
    "location" TEXT,
    "mood" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "important_dates" (
    "id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "child_id" TEXT,
    "title" TEXT NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "date_type" TEXT NOT NULL,
    "is_recurring" BOOLEAN NOT NULL DEFAULT true,
    "reminder_days" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "important_dates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timeline_stats" (
    "id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "child_id" TEXT,
    "period" TEXT NOT NULL,
    "period_type" TEXT NOT NULL,
    "photo_count" INTEGER NOT NULL DEFAULT 0,
    "milestone_count" INTEGER NOT NULL DEFAULT 0,
    "first_photo_date" TIMESTAMPTZ(3),
    "last_photo_date" TIMESTAMPTZ(3),
    "age_at_period" TEXT,
    "top_tags" TEXT,
    "top_persons" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "timeline_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "growth_records" (
    "id" TEXT NOT NULL,
    "child_id" TEXT NOT NULL,
    "record_date" TIMESTAMPTZ(3) NOT NULL,
    "height" DOUBLE PRECISION,
    "weight" DOUBLE PRECISION,
    "head_circ" DOUBLE PRECISION,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "growth_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "growth_reports" (
    "id" TEXT NOT NULL,
    "child_id" TEXT NOT NULL,
    "start_date" TIMESTAMPTZ(3) NOT NULL,
    "end_date" TIMESTAMPTZ(3) NOT NULL,
    "report_type" TEXT NOT NULL,
    "content" TEXT,
    "pdf_url" TEXT,
    "image_url" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "growth_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "milestone_reminders" (
    "id" TEXT NOT NULL,
    "child_id" TEXT NOT NULL,
    "milestone_type" TEXT NOT NULL,
    "milestone_name" TEXT NOT NULL,
    "description" TEXT,
    "age_months" INTEGER NOT NULL,
    "reminder_date" TIMESTAMPTZ(3) NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "is_completed" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMPTZ(3),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "milestone_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "share_links" (
    "id" TEXT NOT NULL,
    "album_id" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "password" TEXT,
    "title" TEXT,
    "description" TEXT,
    "theme" TEXT,
    "allow_comments" BOOLEAN NOT NULL DEFAULT false,
    "allow_download" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ(3),
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "comment_count" INTEGER NOT NULL DEFAULT 0,
    "last_viewed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "share_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "share_comments" (
    "id" TEXT NOT NULL,
    "share_link_id" TEXT NOT NULL,
    "author_name" TEXT NOT NULL,
    "author_email" TEXT,
    "content" TEXT NOT NULL,
    "emoji" TEXT,
    "likes" INTEGER NOT NULL DEFAULT 0,
    "parent_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "share_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photo_comments" (
    "id" TEXT NOT NULL,
    "photo_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "parent_id" TEXT,
    "likes" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "photo_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photo_comment_likes" (
    "id" TEXT NOT NULL,
    "comment_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photo_comment_likes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE INDEX "families_created_at_idx" ON "families"("created_at" DESC);

-- CreateIndex
CREATE INDEX "family_members_family_id_idx" ON "family_members"("family_id");

-- CreateIndex
CREATE INDEX "family_members_user_id_idx" ON "family_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "family_members_family_id_user_id_key" ON "family_members"("family_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "family_invitations_token_key" ON "family_invitations"("token");

-- CreateIndex
CREATE INDEX "family_invitations_token_idx" ON "family_invitations"("token");

-- CreateIndex
CREATE INDEX "family_invitations_family_id_idx" ON "family_invitations"("family_id");

-- CreateIndex
CREATE INDEX "family_invitations_expires_at_idx" ON "family_invitations"("expires_at");

-- CreateIndex
CREATE INDEX "children_family_id_idx" ON "children"("family_id");

-- CreateIndex
CREATE INDEX "children_family_id_created_at_idx" ON "children"("family_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "photos_family_id_uploaded_at_idx" ON "photos"("family_id", "uploaded_at" DESC);

-- CreateIndex
CREATE INDEX "photos_family_id_taken_at_idx" ON "photos"("family_id", "taken_at" DESC);

-- CreateIndex
CREATE INDEX "photos_child_id_uploaded_at_idx" ON "photos"("child_id", "uploaded_at" DESC);

-- CreateIndex
CREATE INDEX "photos_child_id_taken_at_idx" ON "photos"("child_id", "taken_at" DESC);

-- CreateIndex
CREATE INDEX "photos_family_id_checksum_idx" ON "photos"("family_id", "checksum");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "refresh_tokens_revoked_at_idx" ON "refresh_tokens"("revoked_at");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_created_at_idx" ON "audit_logs"("user_id" DESC, "created_at" DESC);

-- CreateIndex
CREATE INDEX "upload_tasks_user_id_idx" ON "upload_tasks"("user_id");

-- CreateIndex
CREATE INDEX "upload_tasks_family_id_idx" ON "upload_tasks"("family_id");

-- CreateIndex
CREATE INDEX "upload_tasks_status_idx" ON "upload_tasks"("status");

-- CreateIndex
CREATE INDEX "upload_tasks_created_at_idx" ON "upload_tasks"("created_at" DESC);

-- CreateIndex
CREATE INDEX "upload_task_files_task_id_idx" ON "upload_task_files"("task_id");

-- CreateIndex
CREATE INDEX "upload_task_files_status_idx" ON "upload_task_files"("status");

-- CreateIndex
CREATE INDEX "upload_task_files_checksum_idx" ON "upload_task_files"("checksum");

-- CreateIndex
CREATE INDEX "chunk_uploads_file_record_id_idx" ON "chunk_uploads"("file_record_id");

-- CreateIndex
CREATE UNIQUE INDEX "chunk_uploads_file_record_id_chunk_index_key" ON "chunk_uploads"("file_record_id", "chunk_index");

-- CreateIndex
CREATE UNIQUE INDEX "albums_share_token_key" ON "albums"("share_token");

-- CreateIndex
CREATE INDEX "albums_share_token_idx" ON "albums"("share_token");

-- CreateIndex
CREATE INDEX "albums_family_id_is_smart_idx" ON "albums"("family_id", "is_smart");

-- CreateIndex
CREATE INDEX "albums_family_id_sort_order_idx" ON "albums"("family_id", "sort_order");

-- CreateIndex
CREATE INDEX "album_photos_photo_id_idx" ON "album_photos"("photo_id");

-- CreateIndex
CREATE INDEX "album_photos_album_id_sort_order_idx" ON "album_photos"("album_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "album_photos_album_id_photo_id_key" ON "album_photos"("album_id", "photo_id");

-- CreateIndex
CREATE UNIQUE INDEX "photo_faces_aws_face_id_key" ON "photo_faces"("aws_face_id");

-- CreateIndex
CREATE INDEX "photo_faces_photo_id_idx" ON "photo_faces"("photo_id");

-- CreateIndex
CREATE INDEX "photo_faces_aws_face_id_idx" ON "photo_faces"("aws_face_id");

-- CreateIndex
CREATE INDEX "photo_faces_confidence_idx" ON "photo_faces"("confidence");

-- CreateIndex
CREATE INDEX "persons_family_id_idx" ON "persons"("family_id");

-- CreateIndex
CREATE INDEX "persons_family_id_is_confirmed_idx" ON "persons"("family_id", "is_confirmed");

-- CreateIndex
CREATE INDEX "persons_family_id_face_count_idx" ON "persons"("family_id", "face_count" DESC);

-- CreateIndex
CREATE INDEX "person_faces_person_id_confidence_idx" ON "person_faces"("person_id", "confidence" DESC);

-- CreateIndex
CREATE INDEX "person_faces_photo_face_id_idx" ON "person_faces"("photo_face_id");

-- CreateIndex
CREATE UNIQUE INDEX "person_faces_person_id_photo_face_id_key" ON "person_faces"("person_id", "photo_face_id");

-- CreateIndex
CREATE INDEX "milestones_family_id_event_date_idx" ON "milestones"("family_id", "event_date" DESC);

-- CreateIndex
CREATE INDEX "milestones_child_id_event_date_idx" ON "milestones"("child_id", "event_date" DESC);

-- CreateIndex
CREATE INDEX "milestones_event_type_idx" ON "milestones"("event_type");

-- CreateIndex
CREATE INDEX "milestones_importance_idx" ON "milestones"("importance" DESC);

-- CreateIndex
CREATE INDEX "important_dates_family_id_date_type_idx" ON "important_dates"("family_id", "date_type");

-- CreateIndex
CREATE INDEX "important_dates_child_id_idx" ON "important_dates"("child_id");

-- CreateIndex
CREATE INDEX "timeline_stats_family_id_period_idx" ON "timeline_stats"("family_id", "period" DESC);

-- CreateIndex
CREATE INDEX "timeline_stats_child_id_period_idx" ON "timeline_stats"("child_id", "period" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "timeline_stats_family_id_child_id_period_period_type_key" ON "timeline_stats"("family_id", "child_id", "period", "period_type");

-- CreateIndex
CREATE INDEX "growth_records_child_id_record_date_idx" ON "growth_records"("child_id", "record_date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "growth_records_child_id_record_date_key" ON "growth_records"("child_id", "record_date");

-- CreateIndex
CREATE INDEX "growth_reports_child_id_created_at_idx" ON "growth_reports"("child_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "growth_reports_status_idx" ON "growth_reports"("status");

-- CreateIndex
CREATE INDEX "milestone_reminders_child_id_reminder_date_idx" ON "milestone_reminders"("child_id", "reminder_date" DESC);

-- CreateIndex
CREATE INDEX "milestone_reminders_child_id_is_read_idx" ON "milestone_reminders"("child_id", "is_read");

-- CreateIndex
CREATE INDEX "milestone_reminders_is_read_idx" ON "milestone_reminders"("is_read");

-- CreateIndex
CREATE UNIQUE INDEX "share_links_token_key" ON "share_links"("token");

-- CreateIndex
CREATE INDEX "share_links_token_idx" ON "share_links"("token");

-- CreateIndex
CREATE INDEX "share_links_family_id_idx" ON "share_links"("family_id");

-- CreateIndex
CREATE INDEX "share_links_album_id_idx" ON "share_links"("album_id");

-- CreateIndex
CREATE INDEX "share_links_expires_at_idx" ON "share_links"("expires_at");

-- CreateIndex
CREATE INDEX "share_comments_share_link_id_created_at_idx" ON "share_comments"("share_link_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "share_comments_parent_id_idx" ON "share_comments"("parent_id");

-- CreateIndex
CREATE INDEX "photo_comments_photo_id_created_at_idx" ON "photo_comments"("photo_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "photo_comments_user_id_idx" ON "photo_comments"("user_id");

-- CreateIndex
CREATE INDEX "photo_comments_parent_id_idx" ON "photo_comments"("parent_id");

-- CreateIndex
CREATE INDEX "photo_comment_likes_comment_id_idx" ON "photo_comment_likes"("comment_id");

-- CreateIndex
CREATE UNIQUE INDEX "photo_comment_likes_comment_id_user_id_key" ON "photo_comment_likes"("comment_id", "user_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_members" ADD CONSTRAINT "family_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_members" ADD CONSTRAINT "family_members_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_invitations" ADD CONSTRAINT "family_invitations_inviter_id_fkey" FOREIGN KEY ("inviter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_invitations" ADD CONSTRAINT "family_invitations_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "children" ADD CONSTRAINT "children_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_uploader_id_fkey" FOREIGN KEY ("uploader_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_child_id_fkey" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_tags" ADD CONSTRAINT "photo_tags_photo_id_fkey" FOREIGN KEY ("photo_id") REFERENCES "photos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "upload_tasks" ADD CONSTRAINT "upload_tasks_child_id_fkey" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "upload_tasks" ADD CONSTRAINT "upload_tasks_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "upload_tasks" ADD CONSTRAINT "upload_tasks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "upload_task_files" ADD CONSTRAINT "upload_task_files_photo_id_fkey" FOREIGN KEY ("photo_id") REFERENCES "photos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "upload_task_files" ADD CONSTRAINT "upload_task_files_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "upload_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chunk_uploads" ADD CONSTRAINT "chunk_uploads_file_record_id_fkey" FOREIGN KEY ("file_record_id") REFERENCES "upload_task_files"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "albums" ADD CONSTRAINT "albums_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "album_photos" ADD CONSTRAINT "album_photos_photo_id_fkey" FOREIGN KEY ("photo_id") REFERENCES "photos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "album_photos" ADD CONSTRAINT "album_photos_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "albums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_faces" ADD CONSTRAINT "photo_faces_photo_id_fkey" FOREIGN KEY ("photo_id") REFERENCES "photos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "persons" ADD CONSTRAINT "persons_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_faces" ADD CONSTRAINT "person_faces_photo_face_id_fkey" FOREIGN KEY ("photo_face_id") REFERENCES "photo_faces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_faces" ADD CONSTRAINT "person_faces_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_photo_id_fkey" FOREIGN KEY ("photo_id") REFERENCES "photos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_child_id_fkey" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "important_dates" ADD CONSTRAINT "important_dates_child_id_fkey" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "important_dates" ADD CONSTRAINT "important_dates_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_stats" ADD CONSTRAINT "timeline_stats_child_id_fkey" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timeline_stats" ADD CONSTRAINT "timeline_stats_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "growth_records" ADD CONSTRAINT "growth_records_child_id_fkey" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "growth_reports" ADD CONSTRAINT "growth_reports_child_id_fkey" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestone_reminders" ADD CONSTRAINT "milestone_reminders_child_id_fkey" FOREIGN KEY ("child_id") REFERENCES "children"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_links" ADD CONSTRAINT "share_links_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "albums"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_links" ADD CONSTRAINT "share_links_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_comments" ADD CONSTRAINT "share_comments_share_link_id_fkey" FOREIGN KEY ("share_link_id") REFERENCES "share_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "share_comments" ADD CONSTRAINT "share_comments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "share_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_comments" ADD CONSTRAINT "photo_comments_photo_id_fkey" FOREIGN KEY ("photo_id") REFERENCES "photos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_comments" ADD CONSTRAINT "photo_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_comments" ADD CONSTRAINT "photo_comments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "photo_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_comment_likes" ADD CONSTRAINT "photo_comment_likes_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "photo_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_comment_likes" ADD CONSTRAINT "photo_comment_likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
