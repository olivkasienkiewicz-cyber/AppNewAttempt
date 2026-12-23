import type { Metadata } from 'next';
import { Inter, Instrument_Serif } from 'next/font/google';
import { Toaster } from '@/components/ui/sonner';
import { Providers } from '@/components/providers';
import { LanguageProvider } from '@/context/LanguageContext';
import { SITE_URL } from '@/lib/seo';
import './globals.css';
const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});
const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
  display: 'swap',
});
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Studilly – korepetycje IB online',
  description: 'Korepetycje IB online 1:1. Wybierz korepetytora i termin, zarezerwuj zajęcia.',
};
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl" suppressHydrationWarning className={`${inter.variable} ${instrumentSerif.variable}`}>
      <body className="min-h-screen bg-background text-foreground antialiased font-[family-name:var(--font-inter)]">
        <Providers>
          <LanguageProvider>
            {children}
            <Toaster richColors closeButton position="top-right" />
          </LanguageProvider>
        </Providers>
      </body>
    </html>
  );
}
