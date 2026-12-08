import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@language-tutor/contracts", "@language-tutor/backend"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
