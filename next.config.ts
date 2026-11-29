import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Only the Docker build wants this. `next start`, which `npm run share` uses,
  // does not work with standalone output.
  output: process.env.BUILD_STANDALONE ? 'standalone' : undefined,
  experimental: {
    serverActions: {
      // Instructor applications carry up to five documents of 8 MB each. The
      // extra megabyte covers multipart boundaries and the text fields.
      bodySizeLimit: '41mb',
    },
  },
};

export default nextConfig;
