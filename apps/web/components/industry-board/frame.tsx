"use client";

import type { ReactNode } from "react";

import { useRuntimeLocale } from "@/components/i18n/locale-runtime-provider";
import { TopNav } from "@/components/layout/top-nav";
import { PublicSiteFooter } from "@/components/seo/public-site-shell";

/** 看板外面的站点导航和页脚。 */
export function BoardFrame({ children }: { children: ReactNode }) {
  const { locale } = useRuntimeLocale();
  return (
    <div className="flex min-h-screen flex-col bg-white text-foreground">
      <TopNav />
      <main className="flex-1">{children}</main>
      <PublicSiteFooter english={locale === "en"} />
    </div>
  );
}
