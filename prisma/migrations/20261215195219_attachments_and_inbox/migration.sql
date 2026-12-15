-- CreateTable
CREATE TABLE "Attachment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storageName" TEXT NOT NULL,
    "billPaymentId" INTEGER,
    "transactionId" INTEGER,
    "vehicleServiceLogId" INTEGER,
    "profileEntryId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Attachment_billPaymentId_fkey" FOREIGN KEY ("billPaymentId") REFERENCES "BillPayment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Attachment_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Attachment_vehicleServiceLogId_fkey" FOREIGN KEY ("vehicleServiceLogId") REFERENCES "VehicleServiceLog" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Attachment_profileEntryId_fkey" FOREIGN KEY ("profileEntryId") REFERENCES "ProfileEntry" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppNotification" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" DATETIME
);

-- CreateIndex
CREATE UNIQUE INDEX "Attachment_storageName_key" ON "Attachment"("storageName");

-- CreateIndex
CREATE INDEX "Attachment_billPaymentId_idx" ON "Attachment"("billPaymentId");

-- CreateIndex
CREATE INDEX "Attachment_transactionId_idx" ON "Attachment"("transactionId");

-- CreateIndex
CREATE INDEX "Attachment_vehicleServiceLogId_idx" ON "Attachment"("vehicleServiceLogId");

-- CreateIndex
CREATE INDEX "Attachment_profileEntryId_idx" ON "Attachment"("profileEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "AppNotification_key_key" ON "AppNotification"("key");

-- CreateIndex
CREATE INDEX "AppNotification_createdAt_idx" ON "AppNotification"("createdAt");
