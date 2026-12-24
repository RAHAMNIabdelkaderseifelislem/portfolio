/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    // The section is presented as "Lecturing"; keep the former URL working.
    return [{ source: "/teaching", destination: "/lecturing", permanent: true }];
  },
  // Uploaded assets are served through /api/asset (Netlify Blobs) with
  // explicit cache headers; they are not routed through next/image because
  // asset URLs are dynamic. Screenshots/diagrams referenced by URL in
  // content use plain lazy <img> tags. No remotePatterns are broadened here.
};

export default nextConfig;
