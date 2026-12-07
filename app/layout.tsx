import './globals.css';
import type { Metadata, Viewport } from 'next';
import ServiceWorker from '@/components/ServiceWorker';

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
    themeColor: '#0b1119',
    width: 'device-width',
    initialScale: 1
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return <html lang="en"><body>{children}<ServiceWorker /></body></html>;
}
