/**
 * Pengelolaan akun HR dari terminal (dipakai saat setup produksi).
 *
 * Aplikasi tidak punya halaman untuk membuat akun HR, dan seed.ts hanya
 * untuk development. Skrip ini berdiri sendiri (hanya butuh `pg`, `bcryptjs`
 * dan `dotenv`, tanpa tsx/Prisma client), jadi bisa dijalankan di server.
 *
 * Perintah:
 *   node scripts/hr-admin.mjs daftar
 *   node scripts/hr-admin.mjs buat --nama "Budi Santoso" --email budi@contoh.com --nik 3200000000000001 [--telepon 08123456789]
 *   node scripts/hr-admin.mjs ganti-email --email lama@contoh.com --ke baru@contoh.com
 *   node scripts/hr-admin.mjs reset-password --email budi@contoh.com
 *
 * Password SELALU diminta lewat input tersembunyi: tidak masuk argumen,
 * riwayat shell, maupun file.
 *
 * DATABASE_URL dibaca dari environment atau file .env di folder saat ini.
 * (Variabel yang diisi di form "Setup Node.js App" cPanel TIDAK otomatis ada
 * di terminal. Beri lewat .env sementara atau:  DATABASE_URL="..." node scripts/hr-admin.mjs ...)
 */
import "dotenv/config";

import bcrypt from "bcryptjs";
import pg from "pg";
import { createInterface } from "node:readline";

const BCRYPT_COST = 12;

// ---------------------------------------------------------------
// Aturan password: harus sama dengan lib/password.ts
// ---------------------------------------------------------------
function validasiPassword(v) {
    if (v.length < 8) return "Password minimal 8 karakter";
    if (!/[A-Z]/.test(v)) return "Password harus mengandung minimal 1 huruf besar";
    if (!/[a-z]/.test(v)) return "Password harus mengandung minimal 1 huruf kecil";
    if (!/\d/.test(v)) return "Password harus mengandung minimal 1 angka";
    if (!/[^A-Za-z0-9\s]/.test(v)) {
        return "Password harus mengandung minimal 1 karakter unik (contoh: ! @ # $ %)";
    }
    if (/\s/.test(v)) return "Password tidak boleh mengandung spasi";
    return null;
}

function gagal(pesan) {
    console.error("\nGAGAL: " + pesan);
    process.exitCode = 1;
}

function ambilArgumen(daftar) {
    const hasil = {};

    for (let i = 0; i < daftar.length; i++) {
        const arg = daftar[i];

        if (arg.startsWith("--")) {
            const nilai = daftar[i + 1];

            if (nilai === undefined || nilai.startsWith("--")) {
                hasil[arg.slice(2)] = "";
            } else {
                hasil[arg.slice(2)] = nilai;
                i++;
            }
        }
    }

    return hasil;
}

function tanyaTersembunyi(pertanyaan) {
    return new Promise((resolve) => {
        const rl = createInterface({
            input: process.stdin,
            output: process.stdout,
            terminal: true,
        });

        let tersembunyi = false;

        rl._writeToOutput = function (teks) {
            this.output.write(tersembunyi ? "" : teks);
        };

        rl.question(pertanyaan, (jawaban) => {
            rl.close();
            process.stdout.write("\n");
            resolve(jawaban);
        });

        tersembunyi = true;
    });
}

async function mintaPasswordBaru() {
    if (!process.stdin.isTTY) {
        throw new Error(
            "Skrip ini harus dijalankan di terminal interaktif (password diketik langsung)."
        );
    }

    const pertama = await tanyaTersembunyi("Password baru      : ");
    const galat = validasiPassword(pertama);

    if (galat) throw new Error(galat);

    const kedua = await tanyaTersembunyi("Ulangi password    : ");

    if (pertama !== kedua) throw new Error("Konfirmasi password tidak cocok");

    return pertama;
}

function normalisasiEmail(teks) {
    const email = (teks ?? "").trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("Format email tidak valid: " + (teks || "(kosong)"));
    }

    return email;
}

// ---------------------------------------------------------------
// Perintah
// ---------------------------------------------------------------
async function daftar(db) {
    const { rows } = await db.query(
        `SELECT id, nama, email, nik, "isActive" FROM "user" WHERE role = 'HR' ORDER BY id`
    );

    if (rows.length === 0) {
        console.log("Belum ada akun HR.");
        return;
    }

    console.log("Akun HR:");

    for (const r of rows) {
        console.log(
            `  #${r.id}  ${r.nama}  <${r.email}>  NIK ${r.nik}  ${r.isActive ? "aktif" : "NONAKTIF"}`
        );
    }
}

async function buat(db, arg) {
    const nama = (arg.nama ?? "").trim();
    const email = normalisasiEmail(arg.email);
    const nik = (arg.nik ?? "").trim();
    const telepon = (arg.telepon ?? "").replace(/[\s-]/g, "") || null;

    if (nama.length < 3) throw new Error("--nama wajib diisi (minimal 3 karakter)");
    if (!/^\d{16}$/.test(nik)) throw new Error("--nik wajib 16 digit angka");

    const adaEmail = await db.query(
        `SELECT 1 FROM "user" WHERE lower(email) = $1 LIMIT 1`,
        [email]
    );

    if (adaEmail.rowCount > 0) throw new Error("Email sudah dipakai akun lain: " + email);

    const adaNik = await db.query(`SELECT 1 FROM "user" WHERE nik = $1 LIMIT 1`, [nik]);

    if (adaNik.rowCount > 0) throw new Error("NIK sudah dipakai akun lain");

    console.log(`Membuat akun HR: ${nama} <${email}>`);

    const password = await mintaPasswordBaru();
    const hash = await bcrypt.hash(password, BCRYPT_COST);

    const { rows } = await db.query(
        `INSERT INTO "user" (email, nama, nik, password, "noTelepon", role, "createdAt")
         VALUES ($1, $2, $3, $4, $5, 'HR', NOW())
         RETURNING id`,
        [email, nama, nik, hash, telepon]
    );

    console.log(`Berhasil. Akun HR #${rows[0].id} dibuat untuk ${email}.`);
}

async function ambilSatuHr(db, email) {
    const { rows } = await db.query(
        `SELECT id, nama, email FROM "user" WHERE lower(email) = $1 AND role = 'HR'`,
        [email]
    );

    if (rows.length === 0) throw new Error("Tidak ada akun HR dengan email " + email);
    if (rows.length > 1) {
        throw new Error("Ada lebih dari satu akun HR dengan email " + email + ", rapikan manual dulu");
    }

    return rows[0];
}

async function gantiEmail(db, arg) {
    const lama = normalisasiEmail(arg.email);
    const baru = normalisasiEmail(arg.ke);

    if (lama === baru) throw new Error("Email lama dan baru sama");

    const akun = await ambilSatuHr(db, lama);

    const dipakai = await db.query(
        `SELECT 1 FROM "user" WHERE lower(email) = $1 LIMIT 1`,
        [baru]
    );

    if (dipakai.rowCount > 0) throw new Error("Email baru sudah dipakai akun lain: " + baru);

    await db.query(`UPDATE "user" SET email = $1 WHERE id = $2`, [baru, akun.id]);

    console.log(`Berhasil. Email akun HR #${akun.id} (${akun.nama}) diubah ke ${baru}.`);
}

async function resetPassword(db, arg) {
    const email = normalisasiEmail(arg.email);
    const akun = await ambilSatuHr(db, email);

    console.log(`Reset password akun HR #${akun.id} (${akun.nama}) <${email}>`);

    const password = await mintaPasswordBaru();
    const hash = await bcrypt.hash(password, BCRYPT_COST);

    // tokenVersion dinaikkan agar semua sesi login lama langsung tidak berlaku
    await db.query(
        `UPDATE "user" SET password = $1, "tokenVersion" = "tokenVersion" + 1 WHERE id = $2`,
        [hash, akun.id]
    );

    console.log("Berhasil. Password diperbarui dan semua sesi lama dicabut.");
}

// ---------------------------------------------------------------
async function main() {
    const [perintah, ...sisa] = process.argv.slice(2);
    const arg = ambilArgumen(sisa);

    const bantuan = [
        "Pemakaian:",
        "  node scripts/hr-admin.mjs daftar",
        '  node scripts/hr-admin.mjs buat --nama "Nama" --email a@b.com --nik 16digit [--telepon 08xx]',
        "  node scripts/hr-admin.mjs ganti-email --email lama@b.com --ke baru@b.com",
        "  node scripts/hr-admin.mjs reset-password --email a@b.com",
    ].join("\n");

    if (!["daftar", "buat", "ganti-email", "reset-password"].includes(perintah ?? "")) {
        console.log(bantuan);
        process.exitCode = perintah ? 1 : 0;
        return;
    }

    if (!process.env.DATABASE_URL) {
        throw new Error(
            "DATABASE_URL tidak ditemukan. Isi di .env atau jalankan: DATABASE_URL=\"...\" node scripts/hr-admin.mjs ..."
        );
    }

    const db = new pg.Client({ connectionString: process.env.DATABASE_URL });

    await db.connect();

    try {
        if (perintah === "daftar") await daftar(db);
        if (perintah === "buat") await buat(db, arg);
        if (perintah === "ganti-email") await gantiEmail(db, arg);
        if (perintah === "reset-password") await resetPassword(db, arg);
    } finally {
        await db.end();
    }
}

main().catch((error) => {
    gagal(error instanceof Error ? error.message : String(error));
});
