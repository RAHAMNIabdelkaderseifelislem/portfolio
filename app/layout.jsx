import "./globals.css";
import { SITE_URL } from "../lib/seo";
import { getPublicContent } from "../lib/content";
import { ServiceWorker } from "../components/ServiceWorker";
import { PUBLIC_THEMES, PUBLIC_THEME_IDS, DEFAULT_PUBLIC_THEME, THEME_STORAGE_KEY, LEGACY_THEME_STORAGE_KEY } from "../lib/themes";

export async function generateMetadata() {
  let c = null;
  try { c = await getPublicContent(); } catch { c = null; }
  const seo = c?.seo || {};
  const p = c?.profile || {};
  const siteName = seo.siteName || p.shortName || "";
  const defaultTitle = seo.defaultTitle || seo.homeTitle || seo.title || "";
  const defaultDescription = seo.defaultDescription || seo.homeDescription || seo.description || p.intro || "";
  const ogDescription = seo.ogDescription || defaultDescription;
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: defaultTitle,
      template: seo.titleTemplate || (siteName ? `%s — ${siteName}` : "%s"),
    },
    description: defaultDescription || undefined,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: siteName || undefined,
      title: seo.ogTitle || defaultTitle,
      description: ogDescription || undefined,
      url: "/",
    },
    twitter: {
      card: "summary",
      title: seo.twitterTitle || seo.ogTitle || defaultTitle,
      description: seo.twitterDescription || ogDescription || undefined,
    },
    manifest: "/manifest.webmanifest",
    icons: {
      icon: "/favicon.svg",
      apple: "/icons/apple-touch-icon.png",
    },
  };
}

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

export default async function RootLayout({ children }) {
  let rssTitle = "";
  try { rssTitle = (await getPublicContent())?.seo?.rssTitle || ""; } catch { rssTitle = ""; }
  return (
    <html lang="en" data-theme="midnight-editorial" data-scheme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        {/* Self-hosted fonts (@font-face in globals.css) — no third-party
            stylesheet blocks first paint. Preload the two hero faces. */}
        <link rel="preload" href="/fonts/newsreader-latin-500-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="alternate" type="application/rss+xml" title={rssTitle || undefined} href="/rss.xml" />
      </head>
      <body>{children}<ServiceWorker /></body>
    </html>
  );
}
