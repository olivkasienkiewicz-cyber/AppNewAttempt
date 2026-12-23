"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { translations, Locale } from "@/lib/translations";
import { localeFromPath, localePath } from "@/lib/site-routes";

type LanguageContextType = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: typeof translations.en;
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

function getStoredLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|; )studilly_locale=([^;]*)/);
  const value = match ? decodeURIComponent(match[1]) : null;
  return value === "pl" || value === "en" ? value : null;
}

function storeLocale(locale: Locale) {
  document.cookie = `studilly_locale=${locale}; path=/; max-age=31536000`;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // Public pages: the address decides the language (also on the server, so
  // Google sees it). App pages: the cookie decides.
  const urlLocale = localeFromPath(pathname);
  const [cookieLocale, setCookieLocale] = useState<Locale>("en");
  const locale = urlLocale ?? cookieLocale;

  useEffect(() => {
    const stored = getStoredLocale();
    // Returning English users who type studilly.com land on the English homepage.
    if (pathname === "/" && stored === "en") {
      router.replace("/en");
      return;
    }
    // The language someone reads the site in carries over to login and booking.
    if (urlLocale) storeLocale(urlLocale);
    setCookieLocale(urlLocale ?? stored ?? "en");
  }, [pathname, urlLocale, router]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = (newLocale: Locale) => {
    storeLocale(newLocale);
    setCookieLocale(newLocale);
    if (urlLocale && urlLocale !== newLocale) router.push(localePath(newLocale, pathname));
  };

  return (
    <LanguageContext.Provider value={{ locale, setLocale, t: translations[locale] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}
