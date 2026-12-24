/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    // Dev servers (next dev, incl. Playwright CI) execute modules via eval
    // and talk to the HMR websocket; production stays strict. netlify.toml
    // carries this same strict production policy for Netlify deploys.
    const isDev = process.env.NODE_ENV !== "production";
    const csp = isDev
      ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https:; connect-src 'self' ws:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; frame-src 'self' https://app.netlify.com https://drive.google.com https://docs.google.com https://view.officeapps.live.com"
      : "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; frame-src 'self' https://app.netlify.com https://drive.google.com https://docs.google.com https://view.officeapps.live.com";
    return [{
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: csp },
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
