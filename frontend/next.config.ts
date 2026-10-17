import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  async redirects() {
    return [
      // 2026-10-17: /jelajah dipindah permanen ke /kelas-terbuka
      { source: "/jelajah", destination: "/kelas-terbuka", permanent: true },
      { source: "/jelajah/", destination: "/kelas-terbuka", permanent: true },
    ];
  },
};

export default nextConfig;
