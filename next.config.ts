import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// next-intl baca konfigurasi dari i18n/request.ts
const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  // cacheComponents dimatikan: semua halaman bergantung pada sesi pengguna dan cookie bahasa,
  // jadi render dinamik biasa lebih ringkas dan selamat (tiada risiko data pengguna di-cache).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
