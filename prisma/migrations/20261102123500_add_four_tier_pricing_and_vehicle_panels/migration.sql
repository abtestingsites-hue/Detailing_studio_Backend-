-- AlterTable
ALTER TABLE "SubscriptionPlan" ADD COLUMN     "annualDiscountPercent" INTEGER NOT NULL DEFAULT 17,
ADD COLUMN     "badge" TEXT,
ADD COLUMN     "isCustom" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isPublic" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "tierOrder" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "VehiclePanelProgress" (
    "id" TEXT NOT NULL,
    "jobCardId" TEXT NOT NULL,
    "panelCode" TEXT NOT NULL,
    "panelName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "serviceName" TEXT,
    "beforePhotoUrl" TEXT,
    "afterPhotoUrl" TEXT,
    "notes" TEXT,
    "isCustomerVisible" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VehiclePanelProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformLead" (
    "id" TEXT NOT NULL,
    "businessName" TEXT NOT NULL,
    "contactPerson" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "city" TEXT,
    "state" TEXT,
    "businessCategory" TEXT,
    "branchCount" INTEGER NOT NULL DEFAULT 1,
    "employeeCount" INTEGER NOT NULL DEFAULT 5,
    "interestedPlan" TEXT NOT NULL DEFAULT 'BUSINESS',
    "stage" TEXT NOT NULL DEFAULT 'NEW',
    "customRequirements" TEXT,
    "integrationRequirements" TEXT,
    "expectedUsage" TEXT,
    "estimatedValue" DECIMAL(12,2),
    "assignedTo" TEXT,
    "notes" TEXT,
    "source" TEXT DEFAULT 'WEBSITE_PRICING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformLead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSalesActivity" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "performedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformSalesActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VehiclePanelProgress_jobCardId_idx" ON "VehiclePanelProgress"("jobCardId");

-- CreateIndex
CREATE UNIQUE INDEX "VehiclePanelProgress_jobCardId_panelCode_key" ON "VehiclePanelProgress"("jobCardId", "panelCode");

-- CreateIndex
CREATE INDEX "PlatformLead_stage_idx" ON "PlatformLead"("stage");

-- CreateIndex
CREATE INDEX "PlatformLead_email_idx" ON "PlatformLead"("email");

-- CreateIndex
CREATE INDEX "PlatformSalesActivity_leadId_idx" ON "PlatformSalesActivity"("leadId");

-- AddForeignKey
ALTER TABLE "VehiclePanelProgress" ADD CONSTRAINT "VehiclePanelProgress_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformSalesActivity" ADD CONSTRAINT "PlatformSalesActivity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "PlatformLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

