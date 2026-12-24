/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Uploaded assets are served through /api/asset (Netlify Blobs) with
  // explicit cache headers; they are not routed through next/image because
  // asset URLs are dynamic. Screenshots/diagrams referenced by URL in
  // content use plain lazy <img> tags. No remotePatterns are broadened here.
};

export default nextConfig;
