'use client'

import { useRuntimeLocale } from '@/components/i18n/locale-runtime-provider'
import { TopNav } from '@/components/layout/top-nav'
import { PublicSiteFooter } from '@/components/seo/public-site-shell'

import { CompanyPanel } from './company-panel'

export function ChainShell({ children }: { children: React.ReactNode }) {
  const { locale } = useRuntimeLocale()
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopNav />
      <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 py-5 lg:px-6">{children}</main>
      <PublicSiteFooter english={locale === 'en'} />
      <CompanyPanel />
    </div>
  )
}

export function ChainUnavailable() {
  const { locale } = useRuntimeLocale()
  return (
    <p role="status" className="rounded-xl border border-paper bg-surface-card p-8 text-center text-sm text-muted-foreground">
      {locale === 'en' ? 'Industry data is temporarily unavailable. Please refresh shortly.' : '产业链暂时无法加载，请稍后刷新。'}
    </p>
  )
}
