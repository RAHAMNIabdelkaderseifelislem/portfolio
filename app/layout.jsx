import "./globals.css";
import { SITE_URL } from "../lib/seo";
import { PUBLIC_THEME_IDS, DEFAULT_PUBLIC_THEME, THEME_STORAGE_KEY, LEGACY_THEME_STORAGE_KEY } from "../lib/themes";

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

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#172438" };

// Pre-paint theme resolution (runs before first render — no flash):
// visitor's stored choice (incl. "system") wins; the legacy dark/light key is
// migrated once; otherwise the site default (Midnight Editorial unless the
// administrator changed it in Appearance settings, applied by <ThemeSelector>
// on mount when no stored choice exists).
const THEME_INIT = `(function(){try{
var valid=${JSON.stringify(PUBLIC_THEME_IDS)};
var choice=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
var legacy=localStorage.getItem(${JSON.stringify(LEGACY_THEME_STORAGE_KEY)});
if(!choice&&legacy){choice=legacy==='light'?'ivory-academic':legacy==='dark'?'midnight-editorial':null;if(choice)localStorage.setItem(${JSON.stringify(THEME_STORAGE_KEY)},choice);}
function resolve(c){if(c==='system'){var l=window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches;return l?'ivory-academic':'${DEFAULT_PUBLIC_THEME}';}return valid.indexOf(c)>-1?c:'${DEFAULT_PUBLIC_THEME}';}
document.documentElement.setAttribute('data-theme',resolve(choice));
document.documentElement.setAttribute('data-theme-choice',choice==='system'||valid.indexOf(choice)>-1?choice:'default');
}catch(e){document.documentElement.setAttribute('data-theme','${DEFAULT_PUBLIC_THEME}');}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="midnight-editorial" suppressHydrationWarning>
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
