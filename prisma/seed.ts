import "dotenv/config";

import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({
  adapter,
});

async function main() {
  // Seed berisi akun dengan password lemah dan terpublikasi di repo.
  // Hanya untuk development. Untuk produksi buat akun HR dengan:
  //   node scripts/hr-admin.mjs buat --nama "..." --email ... --nik ...
  if (process.env.ALLOW_DEV_SEED !== "true") {
    throw new Error(
      "Seed hanya untuk development dan membuat akun dengan password lemah. " +
        "Jika yakin ini database development, jalankan dengan ALLOW_DEV_SEED=true " +
        '(PowerShell: $env:ALLOW_DEV_SEED="true"; npm run seed).'
    );
  }

  const passwordKandidat = await bcrypt.hash("kandidat123", 10);
  const passwordHR = await bcrypt.hash("hr123456", 10);

  await prisma.user.create({
    data: {
      nama: "Asep",
      email: "kandidat@gmail.com",
      nik: "1234567890123456",
      password: passwordKandidat,
      role: "KANDIDAT",
    },
  });

  await prisma.user.create({
    data: {
      nama: "HR JobPortal",
      email: "hr@gmail.com",
      nik: "3200000000000001",
      password: passwordHR,
      role: "HR",
    },
  });

  console.log("Akun berhasil dibuat!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });