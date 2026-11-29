import type { NextConfig } from "next";

// Setiap halaman butuh sesi user, jadi tidak ada yang bisa diprerender statis.
// Cache Components/partial prefetching tidak memberi manfaat di sini.
const nextConfig: NextConfig = {
  // Badge "N" Next.js disembunyikan agar tidak menutupi UI saat demo.
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
