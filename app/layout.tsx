import './globals.css';
import type { Metadata, Viewport } from 'next';
import ServiceWorker from '@/components/ServiceWorker';
import { LanguageProvider } from '@/lib/i18n';
import { Montserrat, Tajawal } from 'next/font/google';

// Brand font (close to the banner's clean, wide letters) + an Arabic companion.
const brand = Montserrat({ subsets: ['latin'], weight: ['300', '400', '500', '600', '700', '800'], variable: '--font-brand', display: 'swap' });
const arabic = Tajawal({ subsets: ['arabic'], weight: ['300', '400', '500', '700', '800'], variable: '--font-arabic', display: 'swap' });

export const metadata: Metadata = {
    title: 'HC Performance',
    description: 'Personal and online coaching platform',
    applicationName: 'HC Performance',
    appleWebApp: { capable: true, title: 'HC Performance', statusBarStyle: 'black' },
    icons: {
        icon: [
            { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
            { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }
        ],
        apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }]
    },
    formatDetection: { telephone: false }
};

export const viewport: Viewport = {
    themeColor: '#0a0a0a',
    width: 'device-width',
    initialScale: 1
};

// Applies the saved language direction and screen theme before the page paints (no flash).
const LANG_BOOT = `try{var l=localStorage.getItem('hc-performance-lang');if(!l){var n=(navigator.language||'').toLowerCase();l=n.indexOf('pt')===0?'pt':n.indexOf('ar')===0?'ar':'en'}document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr'}catch(e){}try{if(localStorage.getItem('hc-performance-theme')==='light'){document.documentElement.dataset.theme='light';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content','#f5f4f1')}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return <html lang="en" className={`${brand.variable} ${arabic.variable}`} suppressHydrationWarning>
        <head><script dangerouslySetInnerHTML={{ __html: LANG_BOOT }} /></head>
        <body><LanguageProvider>{children}</LanguageProvider><ServiceWorker /></body>
    </html>;
}
