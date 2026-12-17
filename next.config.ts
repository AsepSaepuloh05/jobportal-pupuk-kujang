import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const cspDirectives = [
  "default-src 'self'",
  // Next.js App Router memerlukan 'unsafe-inline' untuk skrip hidrasi; dev juga memakai 'unsafe-eval'
  isProd
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://admin-web.pupuk-kujang.co.id",
  "font-src 'self' data:",
  "connect-src 'self' https://www.emsifa.com",
  "frame-src 'self' blob:",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  // Mencegah browser menebak MIME type secara sembarangan
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  // Mencegah serangan clickjacking (SAMEORIGIN mengizinkan iframe preview berkas dari domain sendiri)
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  // Mengontrol informasi asal saat berpindah halaman
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  // Nonaktifkan fitur hardware yang tidak digunakan portal karir
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  // Content Security Policy: membatasi asal skrip, gambar, API wilayah, dan iframe preview
  {
    key: "Content-Security-Policy",
    value: cspDirectives,
  },
  // HSTS hanya di produksi agar http://localhost saat development tidak dipaksa HTTPS
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
