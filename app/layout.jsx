import "./globals.css";
import { SITE_URL } from "../lib/seo";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AbdElKader Seif El Islem Rahmani — AI Researcher & Engineer",
    template: "%s — A.E.S. Rahmani",
  },
  description:
    "AI researcher investigating autonomous, self-improving LLM agents, and an engineer shipping production AI systems. Publications, engineering case studies, lecturing, credentials and technical writing.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "A.E.S. Rahmani",
    title: "AbdElKader Seif El Islem Rahmani — AI Researcher & Engineer",
    description:
      "Researching how intelligent systems improve. Building the systems that make it possible. Research on self-improving agents; engineering of production AI systems.",
    url: "/",
  },
  twitter: {
    card: "summary",
    title: "AbdElKader Seif El Islem Rahmani — AI Researcher & Engineer",
    description: "Researching how intelligent systems improve. Building the systems that make it possible.",
  },
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

const THEME_INIT = `(function(){try{var t=localStorage.getItem('theme');document.documentElement.setAttribute('data-theme',t==='light'?'light':'dark');}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&display=swap"
        />
        <link rel="alternate" type="application/rss+xml" title="A.E.S. Rahmani — articles" href="/rss.xml" />
      </head>
      <body>{children}</body>
    </html>
  );
}
