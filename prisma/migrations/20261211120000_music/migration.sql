-- CreateTable
CREATE TABLE `MusicTrack` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `videoId` VARCHAR(20) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `channel` VARCHAR(120) NOT NULL,
    `durationSec` INTEGER NULL,
    `favourite` BOOLEAN NOT NULL DEFAULT false,
    `favAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `MusicTrack_videoId_key`(`videoId`),
    INDEX `MusicTrack_favourite_favAt_idx`(`favourite`, `favAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MusicPlaylist` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(80) NOT NULL,
    `ytListId` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MusicPlaylistItem` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `playlistId` INTEGER NOT NULL,
    `trackId` INTEGER NOT NULL,
    `addedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MusicPlaylistItem_trackId_idx`(`trackId`),
    UNIQUE INDEX `MusicPlaylistItem_playlistId_trackId_key`(`playlistId`, `trackId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `MusicPlaylistItem` ADD CONSTRAINT `MusicPlaylistItem_playlistId_fkey` FOREIGN KEY (`playlistId`) REFERENCES `MusicPlaylist`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MusicPlaylistItem` ADD CONSTRAINT `MusicPlaylistItem_trackId_fkey` FOREIGN KEY (`trackId`) REFERENCES `MusicTrack`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

