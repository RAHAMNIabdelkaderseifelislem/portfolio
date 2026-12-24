/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }];
  },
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
