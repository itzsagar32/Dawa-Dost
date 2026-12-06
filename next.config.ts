import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Keep serverless route runtime under ~10s by splitting work across routes.
  // No experimental features needed for MVP.
};

export default nextConfig;
