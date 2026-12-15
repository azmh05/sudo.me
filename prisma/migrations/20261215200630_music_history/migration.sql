-- Play history for Quick picks and "Because you played".
-- (Plain ADD COLUMN keeps the title column's COLLATE NOCASE.)
ALTER TABLE "MusicTrack" ADD COLUMN "playCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "MusicTrack" ADD COLUMN "lastPlayedAt" DATETIME;
