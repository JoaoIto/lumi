-- CreateTable
CREATE TABLE "invoices" (
    "id" TEXT NOT NULL,
    "client_number" TEXT NOT NULL,
    "reference_month" TEXT NOT NULL,
    "electrical_energy_kwh" DOUBLE PRECISION NOT NULL,
    "electrical_energy_value" DOUBLE PRECISION NOT NULL,
    "scee_energy_kwh" DOUBLE PRECISION NOT NULL,
    "scee_energy_value" DOUBLE PRECISION NOT NULL,
    "compensated_energy_kwh" DOUBLE PRECISION NOT NULL,
    "compensated_energy_value" DOUBLE PRECISION NOT NULL,
    "municipal_lighting_value" DOUBLE PRECISION NOT NULL,
    "total_consumption_kwh" DOUBLE PRECISION NOT NULL,
    "total_compensated_kwh" DOUBLE PRECISION NOT NULL,
    "total_value_without_gd" DOUBLE PRECISION NOT NULL,
    "gd_economy_value" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "invoices_client_number_idx" ON "invoices"("client_number");

-- CreateIndex
CREATE INDEX "invoices_reference_month_idx" ON "invoices"("reference_month");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_client_number_reference_month_key" ON "invoices"("client_number", "reference_month");
