-- Normalisasi email yang sudah ada ke huruf kecil dan tanpa spasi pinggir
UPDATE "user" SET "email" = LOWER(TRIM("email")) WHERE "email" <> LOWER(TRIM("email"));

-- Kembalikan unique index pada kolom email
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");
