-- AlterTable
ALTER TABLE `game_scores` ADD COLUMN `lastPlayedAt` DATETIME(3) NULL,
    ADD COLUMN `plays` INTEGER NOT NULL DEFAULT 0,
    MODIFY `bestLevel` INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX `game_scores_learnerId_gameSlug_key` ON `game_scores`(`learnerId`, `gameSlug`);

-- AddForeignKey
ALTER TABLE `game_scores` ADD CONSTRAINT `game_scores_learnerId_fkey` FOREIGN KEY (`learnerId`) REFERENCES `kids_registration`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
