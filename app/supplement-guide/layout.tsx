import type { ReactNode } from 'react';
import { PdfLanguageProvider } from '@/lib/i18n';

// PDF pages have their own language (English by default), chosen at the top of the page.
export default function Layout({ children }: { children: ReactNode }) {
    return <PdfLanguageProvider>{children}</PdfLanguageProvider>;
}
