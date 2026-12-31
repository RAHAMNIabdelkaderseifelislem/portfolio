import "./globals.css";
import { SITE_URL } from "../lib/seo";
import { ServiceWorker } from "../components/ServiceWorker";
import { PUBLIC_THEMES, PUBLIC_THEME_IDS, DEFAULT_PUBLIC_THEME, THEME_STORAGE_KEY, LEGACY_THEME_STORAGE_KEY } from "../lib/themes";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AbdElKader Seif El Islem Rahmani — AI Researcher, Engineer & Advisor",
    template: "%s — A.E.S. Rahmani",
  },
  description:
    "AI researcher investigating autonomous, self-improving LLM agents, and an engineer shipping production AI systems — plus AI advisory, coaching and university lecturing. Publications, engineering case studies, lecturing, credentials and technical writing.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "A.E.S. Rahmani",
    title: "AbdElKader Seif El Islem Rahmani — AI Researcher, Engineer & Advisor",
    description:
      "Researching how intelligent systems improve. Building the systems that make it possible — and advising teams and teaching the next engineers. Research on self-improving agents; engineering of production AI systems.",
    url: "/",
  },
  twitter: {
    card: "summary",
    title: "AbdElKader Seif El Islem Rahmani — AI Researcher, Engineer & Advisor",
    description: "Researching how intelligent systems improve. Building the systems that make it possible.",
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F1E8" },
    { media: "(prefers-color-scheme: dark)", color: "#172438" },
  ],
};

// Pre-paint theme resolution (runs before first render — no flash): the
// visitor's stored "<colorway>:<mode>" choice wins (legacy bare ids, "system"
// and the old light/dark key are migrated); otherwise Midnight Editorial in
// its default (dark) scheme, corrected on mount by <ThemeSelector> when the
// administrator configured a different site default.
const THEME_INIT = `(function(){try{
var valid=${JSON.stringify(PUBLIC_THEME_IDS)};
var defs=${JSON.stringify(Object.fromEntries(PUBLIC_THEMES.map((th) => [th.id, th.defaultScheme])))};
var choice=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
var legacy=localStorage.getItem(${JSON.stringify(LEGACY_THEME_STORAGE_KEY)});
if(!choice&&legacy){choice=legacy==='light'?'ivory-academic:light':legacy==='dark'?'${DEFAULT_PUBLIC_THEME}:dark':null;if(choice)localStorage.setItem(${JSON.stringify(THEME_STORAGE_KEY)},choice);}
function parse(c){if(!c||typeof c!=='string')return null;
if(c==='system')return{t:'${DEFAULT_PUBLIC_THEME}',m:'system'};
if(c==='light')return{t:'ivory-academic',m:'light'};
if(c==='dark')return{t:'${DEFAULT_PUBLIC_THEME}',m:'dark'};
var p=c.split(':');if(valid.indexOf(p[0])<0)return null;
if(p[1]==='light'||p[1]==='dark'||p[1]==='system')return{t:p[0],m:p[1]};
if(p.length===1)return{t:p[0],m:defs[p[0]]};
return null;}
var pr=parse(choice);
var theme=pr?pr.t:'${DEFAULT_PUBLIC_THEME}';
var mode=pr?pr.m:'dark';
var scheme=mode==='system'?((window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches)?'light':'dark'):mode;
var el=document.documentElement;
el.setAttribute('data-theme',theme);
el.setAttribute('data-scheme',scheme);
el.setAttribute('data-theme-choice',pr?theme+':'+mode:'default');
}catch(e){document.documentElement.setAttribute('data-theme','${DEFAULT_PUBLIC_THEME}');document.documentElement.setAttribute('data-scheme','dark');}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="midnight-editorial" data-scheme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        {/* Self-hosted fonts (@font-face in globals.css) — no third-party
            stylesheet blocks first paint. Preload the two hero faces. */}
        <link rel="preload" href="/fonts/newsreader-latin-500-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="alternate" type="application/rss+xml" title="A.E.S. Rahmani — articles" href="/rss.xml" />
      </head>
      <body>{children}<ServiceWorker /></body>
    </html>
  );
}
