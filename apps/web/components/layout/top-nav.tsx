'use client'

/**
 * 共享顶部导航(单行)· Logo + 市场 Tab(MarketSwitcher)+ 用户头像下拉。
 *
 * 2026-06 重构:原两行(TopNav 菜单行 + 独立 MarketSwitcher 行)整合成一行 ——
 *  - 左:Logo + MarketSwitcher(全球/A股/美股/加密/港股/自选 Tab 常驻 · 复用现成组件)
 *  - 右:用户头像(email 首字母 + 中国红圆底)→ 下拉:邮箱 + 我的账户 / 设置 / 退出登录
 *  - 去掉原「市场」入口键(Tab 已常驻)+ 内联邮箱/退出登录(收进下拉)
 *
 * ★ 纯 UI/布局:MarketSwitcher 点击仍走其原有路由/store 逻辑(只挪位置,行为不变)。
 */

import { Search } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { signOut, useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'

import { UserAvatar } from '@/components/account/user-avatar'
import { CommandPalette } from '@/components/layout/command-palette'
import { MarketSwitcher } from '@/components/layout/market-switcher'
import { LanguageToggle } from '@/components/layout/language-toggle'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useMe } from '@/hooks/use-me'

export function TopNav() {
  const { data: session, status } = useSession()
  const { data: me } = useMe() // 头像编号(选了预设则渲染预设图)
  const email = session?.user?.email ?? ''
  const [paletteOpen, setPaletteOpen] = useState(false)
  const tNav = useTranslations('common.nav')
  const tShort = useTranslations('runtime.shortNav')

  // ★全局 Cmd/Ctrl+K → 打开命令面板(preventDefault 挡浏览器默认 · ESC/遮罩/X 关闭)。
  //   TopNav 挂在所有产品页 → 全局生效;landing 用自己的 nav(不渲染本组件)→ 天然排除(方案 C)。
  //   唯一全局绑定 —— workbench 旧的 watchlist-column Cmd+K 已拆,不再双绑。
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <header className="h-12 shrink-0 overflow-hidden border-b border-paper bg-background">
      <div className="flex h-full items-center justify-between gap-2 px-3 lg:px-4 2xl:px-5">
        {/* 左:Logo + 市场 Tab(常驻 · gap 留间距)· 移动刀B:min-w-0 允许切换条收缩进横滚 */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <Image src="/brand/seal.png" alt="Midas 印章" width={24} height={24} priority />
            {/* 手机上只留印章,把宽度让给市场 Tab */}
            <span className="hidden font-serif text-lg font-bold text-midas-red sm:inline">Midas</span>
          </Link>
          {/* 手机上右缘渐隐,提示 Tab 可横滑,不再生硬切掉半个字 */}
          <MarketSwitcher className="[mask-image:linear-gradient(to_right,black_80%,transparent)] sm:[mask-image:none]" />
        </div>

        {/* 右:主题切换 + Cmd+K 搜索入口 + 用户头像下拉(登录态)/ 登录入口(未登录)/ loading 占位 */}
        <div className="flex shrink-0 items-center gap-2">
          {/* i18n 激活:中↔EN 语言切换(cookie 模式 · 与暗黑独立) */}
          <LanguageToggle />
          {/* ★暗黑模式 P0:浅↔深 一键切(与用户菜单里的设置页三档独立·都能用) */}
          <ThemeToggle />
          {/* Cmd+K 命令面板入口(搜品种 / 跳功能页)· 移动端只显 🔍 图标 */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label={tNav('top')}
            className="flex shrink-0 items-center gap-2 rounded-md border border-paper bg-surface-subtle/40 px-2.5 py-1 text-muted-foreground transition-colors hover:border-midas-red/30 hover:text-foreground"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden text-sm xl:inline">{tShort('search')}</span>
            <kbd className="hidden rounded bg-paper px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground sm:inline">
              ⌘K
            </kbd>
          </button>
          {status === 'authenticated' && session?.user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="用户菜单"
                  className="rounded-full transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-midas-red/40"
                >
                  <UserAvatar email={email} avatarId={me?.avatar_id} size={32} />
                </button>
              </DropdownMenuTrigger>
              {/* 右上角弹出 → 全菜单右对齐 + 收窄(Hans 真机反馈 · 刀2 补充) */}
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuLabel
                  className="truncate text-right text-xs font-normal text-muted-foreground"
                  title={email}
                >
                  {email}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {/* 个人中心沿用历史路由；页面已仅保留账户身份设置。 */}
                <DropdownMenuItem asChild className="justify-end">
                  <Link href="/account/membership">个人中心</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="justify-end">
                  <Link href="/account">资产总览</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="justify-end">
                  <Link href="/account/positions">持仓与订单</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="justify-end">
                  <Link href="/account/alerts">通知与提醒</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="justify-end">
                  <Link href="/account/profile">偏好设置</Link>
                </DropdownMenuItem>
                {me && (
                  <DropdownMenuItem asChild className="justify-end">
                    <Link href="/platinum">自动策略</Link>
                  </DropdownMenuItem>
                )}
                {/* 实时 /me 角色判定使管理员置位后无需重新登录；安全边界仍在后端 403。 */}
                {me?.role === 'admin' && (
                  <DropdownMenuItem asChild className="justify-end">
                    <Link href="/admin">管理后台</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    // signOut 触发 NextAuth 清 cookie + auth.ts events.signOut(回调后端 revoke DB session)
                    void signOut({ callbackUrl: '/' })
                  }}
                  className="justify-end text-midas-red focus:text-midas-red"
                >
                  退出登录
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : status === 'unauthenticated' ? (
            <Link
              href="/login"
              className="shrink-0 whitespace-nowrap rounded-md bg-midas-red px-3 py-1 text-sm text-white transition-colors hover:bg-midas-red/90"
            >
              登录
            </Link>
          ) : (
            // loading · 占位避免布局跳动
            <span className="text-xs text-muted-foreground/50">…</span>
          )}
        </div>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </header>
  )
}
