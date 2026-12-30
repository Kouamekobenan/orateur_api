-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "ProficiencyLevel" AS ENUM ('bts_etudiant', 'professionnel', 'cadre');

-- CreateEnum
CREATE TYPE "ThemeTopic" AS ENUM ('reunion', 'expose', 'negociation', 'entretien');

-- CreateEnum
CREATE TYPE "ThemeMode" AS ENUM ('system', 'light', 'dark');

-- CreateEnum
CREATE TYPE "WordRegister" AS ENUM ('courant', 'soutenu', 'formel');

-- CreateEnum
CREATE TYPE "WordRelationType" AS ENUM ('synonyme', 'antonyme');

-- CreateEnum
CREATE TYPE "WordSourceType" AS ENUM ('ouvrage', 'video', 'autre', 'catalogue');

-- CreateEnum
CREATE TYPE "WordStatus" AS ENUM ('nouveau', 'en_cours', 'maitrise');

-- CreateEnum
CREATE TYPE "SessionItemType" AS ENUM ('nouveau', 'revision');

-- CreateEnum
CREATE TYPE "ReviewRating" AS ENUM ('again', 'hard', 'good', 'easy');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preferences" (
    "user_id" TEXT NOT NULL,
    "level" "ProficiencyLevel" NOT NULL DEFAULT 'professionnel',
    "session_days" INTEGER[] DEFAULT ARRAY[1, 3, 5]::INTEGER[],
    "themes" "ThemeTopic"[] DEFAULT ARRAY['reunion', 'expose']::"ThemeTopic"[],
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Paris',
    "theme_mode" "ThemeMode" NOT NULL DEFAULT 'system',
    "onboarding_completed" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "preferences_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "words" (
    "id" TEXT NOT NULL,
    "lemma" TEXT NOT NULL,
    "normalized_lemma" TEXT NOT NULL,
    "part_of_speech" TEXT NOT NULL,
    "register" "WordRegister" NOT NULL DEFAULT 'soutenu',
    "level" "ProficiencyLevel",
    "frequency" DOUBLE PRECISION,
    "source" TEXT,
    "licence" TEXT,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "words_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "definitions" (
    "id" TEXT NOT NULL,
    "word_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "examples" (
    "id" TEXT NOT NULL,
    "word_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "source" TEXT,
    "licence" TEXT,
    "author" TEXT,

    CONSTRAINT "examples_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "word_relations" (
    "id" TEXT NOT NULL,
    "word_id" TEXT NOT NULL,
    "type" "WordRelationType" NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "word_relations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "word_themes" (
    "word_id" TEXT NOT NULL,
    "theme" "ThemeTopic" NOT NULL,

    CONSTRAINT "word_themes_pkey" PRIMARY KEY ("word_id","theme")
);

-- CreateTable
CREATE TABLE "user_words" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "word_id" TEXT NOT NULL,
    "status" "WordStatus" NOT NULL DEFAULT 'nouveau',
    "is_favorite" BOOLEAN NOT NULL DEFAULT false,
    "is_custom" BOOLEAN NOT NULL DEFAULT false,
    "context_sentence" TEXT NOT NULL DEFAULT '',
    "source_type" "WordSourceType" NOT NULL DEFAULT 'catalogue',
    "context_source" TEXT,
    "fsrs_state" JSONB NOT NULL,
    "due_at" TIMESTAMP(3) NOT NULL,
    "practice_count" INTEGER NOT NULL DEFAULT 0,
    "last_practiced_at" TIMESTAMP(3),
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_words_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "duration_minutes" INTEGER NOT NULL DEFAULT 0,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_items" (
    "session_id" TEXT NOT NULL,
    "user_word_id" TEXT NOT NULL,
    "type" "SessionItemType" NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "session_items_pkey" PRIMARY KEY ("session_id","user_word_id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" TEXT NOT NULL,
    "session_id" TEXT,
    "user_word_id" TEXT NOT NULL,
    "rating" "ReviewRating" NOT NULL,
    "reviewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "practice_attempts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_word_id" TEXT NOT NULL,
    "sentence" TEXT NOT NULL,
    "feedback" JSONB,
    "is_correct" BOOLEAN,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "practice_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "words_lemma_idx" ON "words"("lemma");

-- CreateIndex
CREATE INDEX "words_normalized_lemma_idx" ON "words"("normalized_lemma");

-- CreateIndex
CREATE INDEX "words_created_by_idx" ON "words"("created_by");

-- CreateIndex
CREATE INDEX "definitions_word_id_position_idx" ON "definitions"("word_id", "position");

-- CreateIndex
CREATE INDEX "examples_word_id_idx" ON "examples"("word_id");

-- CreateIndex
CREATE UNIQUE INDEX "word_relations_word_id_type_value_key" ON "word_relations"("word_id", "type", "value");

-- CreateIndex
CREATE INDEX "user_words_user_id_due_at_idx" ON "user_words"("user_id", "due_at");

-- CreateIndex
CREATE INDEX "user_words_user_id_is_favorite_idx" ON "user_words"("user_id", "is_favorite");

-- CreateIndex
CREATE UNIQUE INDEX "user_words_user_id_word_id_key" ON "user_words"("user_id", "word_id");

-- CreateIndex
CREATE INDEX "sessions_user_id_completed_at_idx" ON "sessions"("user_id", "completed_at");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_user_id_date_key" ON "sessions"("user_id", "date");

-- CreateIndex
CREATE INDEX "reviews_user_word_id_reviewed_at_idx" ON "reviews"("user_word_id", "reviewed_at");

-- CreateIndex
CREATE INDEX "reviews_session_id_idx" ON "reviews"("session_id");

-- CreateIndex
CREATE INDEX "practice_attempts_user_id_created_at_idx" ON "practice_attempts"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "practice_attempts_user_word_id_is_correct_idx" ON "practice_attempts"("user_word_id", "is_correct");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preferences" ADD CONSTRAINT "preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "words" ADD CONSTRAINT "words_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "definitions" ADD CONSTRAINT "definitions_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "examples" ADD CONSTRAINT "examples_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_relations" ADD CONSTRAINT "word_relations_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_themes" ADD CONSTRAINT "word_themes_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_words" ADD CONSTRAINT "user_words_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_words" ADD CONSTRAINT "user_words_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_items" ADD CONSTRAINT "session_items_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_items" ADD CONSTRAINT "session_items_user_word_id_fkey" FOREIGN KEY ("user_word_id") REFERENCES "user_words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_word_id_fkey" FOREIGN KEY ("user_word_id") REFERENCES "user_words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_user_word_id_fkey" FOREIGN KEY ("user_word_id") REFERENCES "user_words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

