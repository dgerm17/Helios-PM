/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@helios/pm-app", "@helios/pm-ui", "@helios/ui"],
  experimental: {
    typedRoutes: true,
  },
};

export default nextConfig;
