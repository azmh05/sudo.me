-- Stocks page watchlist. name uses COLLATE NOCASE like the other name columns (see the init migration).
-- CreateTable
CREATE TABLE "StockWatch" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL COLLATE NOCASE,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "StockWatch_symbol_key" ON "StockWatch"("symbol");
