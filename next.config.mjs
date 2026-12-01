/** @type {import('next').NextConfig} */
const nextConfig = {
  // Required for @cloudflare/next-on-pages
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
