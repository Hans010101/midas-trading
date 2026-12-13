/**
 * 首页静态官网 · 官网刀1 旅程式重排(看清市场 → 看懂结构 → 验证想法 → 虚拟实战)。
 *
 * 11 板块从上到下:
 *   1. TopNav        · 锚点:市场 / 沙盘 / 策略室 / 训练营 / 机器人 / 会员
 *   2. Hero          · 主标保留「四市通览·点石成金」· 副标四市场(加密打头 · 平等叙事)
 *   3. Showcase      · 看清市场(全球页实拍)
 *   4. Markets       · 四市场卡:加密 → 美股 → A股 → 港股(★规格一致 · 不给加密加戏)
 *   5. StructureSandbox · 看懂结构(AI 沙盘助手 · components/landing/)
 *   6. ResearchLab   · 验证想法(策略研究室 · components/landing/)
 *   6.5 AcademyEntry · 交易训练营入口(教学内容 · 同 /lab 触达方式 · components/landing/)
 *   7. BotRemote     · 点金 MIDAS · 远程控制(TG/飞书 bot · components/landing/)
 *   7.5 VirtualPractice · 虚拟实战(决策卡→一键下单→条件单 · components/landing/)
 *   8. ChanAndMore   · 缠论标注 + 其余能力收纳网格
 *   9. Membership    · 会员体系「进阶解锁」接口区(components/landing/)
 *  10. BottomCTA     · 底部行动呼吁
 *  11. Footer        · 页脚(法务占位「即将上线」)
 *
 * 口径:加密排首位 ≠ 加密当主角 —— 四市场平等;⛔ 专业术语不进门面文案。
 * 渲染策略:Static(SSG)· 不依赖运行时数据 · 新区块全部截图位/静态内容。
 */

import {
  ArrowRight,
  BarChart3,
  BellRing,
  Bitcoin,
  CandlestickChart,
  FlaskConical,
  Globe,
  Landmark,
  Network,
  ScrollText,
  Target,
  Wallet,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

import { AcademyPromoPopup } from '@/components/academy/academy-promo-popup'
import { AcademyEntry } from '@/components/landing/academy-entry'
import { BotRemote } from '@/components/landing/bot-remote'
import { ContactUsLink } from '@/components/landing/contact-us-link'
import { Membership } from '@/components/landing/membership'
import { ResearchLab } from '@/components/landing/research-lab'
import { StructureSandbox } from '@/components/landing/structure-sandbox'
import { VirtualPractice } from '@/components/landing/virtual-practice'
import { JsonLd } from '@/components/seo/json-ld'
import { organizationSchema, websiteSchema } from '@/lib/seo/schema'
import { MEMBERSHIP_GATING_ENABLED } from '@/lib/features'
import { cn } from '@/lib/utils'

export const dynamic = 'force-static'

export const metadata = {
  alternates: {
    canonical: '/',
    languages: { 'zh-CN': '/', en: '/en', 'x-default': '/' },
  },
}

export default function HomePage() {
  return (
    <main className="relative flex min-h-screen flex-col bg-background text-foreground">
      {/* SEO 批3:品牌实体 JSON-LD(Organization + WebSite)· 喂知识图谱/AI 引擎归拢站点 */}
      <JsonLd data={[organizationSchema, websiteSchema]} />
      {/* 极淡纸纹背景 · 用 SVG noise · 通过 fixed 层叠在背景上 */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.025]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence baseFrequency='0.85' numOctaves='2'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")",
        }}
      />

      <TopNav />
      <Hero />
      <Showcase />
      <Markets />
      <StructureSandbox />
      <ResearchLab />
      <AcademyEntry />
      <BotRemote />
      <VirtualPractice />
      <ChanAndMore />
      {MEMBERSHIP_GATING_ENABLED && <Membership />}
      <BottomCTA />
      <Footer />

      {/* 「答题赢会员」首访弹窗(客户端 · cookie 门控 · 未登录首访弹一次 · B 期刀5)*/}
      {MEMBERSHIP_GATING_ENABLED && <AcademyPromoPopup />}
    </main>
  )
}


// ============================================================
// 1 · TopNav
// ============================================================


function TopNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-paper/80 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2">
          <Image
            src="/brand/seal.png"
            alt="点金 Midas 印章"
            width={36}
            height={36}
            priority
          />
          <span className="font-serif text-xl font-bold tracking-wide text-midas-red">
            Midas
          </span>
        </Link>

        <nav className="hidden items-center gap-8 text-sm md:flex">
          <a href="#showcase" className="text-muted-foreground transition-colors hover:text-foreground">
            市场
          </a>
          <a href="#sandbox" className="text-muted-foreground transition-colors hover:text-foreground">
            沙盘
          </a>
          <a href="#lab" className="text-muted-foreground transition-colors hover:text-foreground">
            策略室
          </a>
          <a href="#academy" className="text-muted-foreground transition-colors hover:text-foreground">
            训练营
          </a>
          <a href="#bot" className="text-muted-foreground transition-colors hover:text-foreground">
            机器人
          </a>
          {MEMBERSHIP_GATING_ENABLED && (
            <a href="#membership" className="text-muted-foreground transition-colors hover:text-foreground">
              会员
            </a>
          )}
        </nav>

        <div className="flex items-center gap-3">
          <Link href="/news" className="whitespace-nowrap text-sm text-muted-foreground hover:text-foreground">行业快讯</Link>
          <Link
            href="/en"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            EN
          </Link>
          <Link
            href="/login"
            className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            登录
          </Link>
          <Link
            href="/global"
            className="inline-flex items-center gap-1 rounded-md bg-midas-red px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-midas-red-deep"
          >
            进入终端
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </header>
  )
}


// ============================================================
// 2 · Hero
// ============================================================


function Hero() {
  return (
    <section className="relative isolate overflow-hidden">
      {/*
        全幅水墨背景 · 产品负责人 2026-05-21 v4 调整(参考 Manus 原版)。
        关键三点:
        - absolute inset-0 + bg-cover + bg-center · 图片等比铺满 + 居中(不偏右)
        - opacity-60 · 背景图整体半透明 · 文字浮上去天然可读 · 不靠遮罩
        - 米白页面背景透过半透明水墨 · 像"宣纸上的淡墨"均匀铺在 Hero
      */}
      <Image
        src="/brand/hero-bg.png"
        alt=""
        fill
        priority
        className="object-cover object-center opacity-60"
        sizes="100vw"
        aria-hidden
      />

      {/*
        底部柔和过渡到下一区(showcase 的 cream 背景)· 避免硬切 · 保留
        · 左侧米白遮罩已去掉 · 用 opacity 解决对比度问题
      */}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-cream/40"
      />

      <div className="relative mx-auto flex min-h-[560px] max-w-6xl items-center px-6 py-20 lg:min-h-[640px] lg:py-28">
        <div className="max-w-2xl">
          <p className="mb-3 text-xs uppercase tracking-[0.3em] text-midas-red">
            AI 原生金融分析终端
          </p>
          <h1 className="font-serif text-5xl font-bold leading-tight tracking-tight text-foreground lg:text-6xl">
            {/* 两段各自不折行:窄屏在「·」后换行,不会断成「点 / 石成金」。 */}
            <span className="whitespace-nowrap">
              四市通览
              <span className="mx-2 text-midas-red">·</span>
            </span>
            <span className="whitespace-nowrap text-midas-red">点石成金</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-foreground/80 lg:text-lg">
            覆盖加密货币、美股、A 股与港股四大市场——AI 决策卡研判多空,沙盘看懂结构,研究室回测验证想法,虚拟资金零风险磨练交易直觉。
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/global"
              className="inline-flex items-center gap-2 rounded-md bg-midas-red px-6 py-3 text-base font-medium text-white shadow-md transition-all hover:bg-midas-red-deep hover:shadow-lg"
            >
              开始分析
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#sandbox"
              className="inline-flex items-center gap-2 rounded-md border border-midas-red bg-background/80 px-6 py-3 text-base font-medium text-midas-red backdrop-blur transition-colors hover:bg-midas-red-glow/40"
            >
              查看功能
            </a>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-5 text-xs text-foreground/70">
            <Stat icon={<Target className="h-4 w-4 text-midas-red" />} label="AI 决策卡" />
            <Stat icon={<Network className="h-4 w-4 text-gold" />} label="11 因子结构沙盘" />
            <Stat icon={<FlaskConical className="h-4 w-4 text-midas-red" />} label="回测研究室" />
            <Stat icon={<Wallet className="h-4 w-4 text-gold" />} label="虚拟资金 0 风险" />
          </div>
        </div>
      </div>
    </section>
  )
}


function Stat({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {icon}
      <span>{label}</span>
    </div>
  )
}


// ============================================================
// 3 · Showcase(产品实拍)
// ============================================================


function Showcase() {
  return (
    <section id="showcase" className="border-y border-paper/60 bg-surface-card py-16">
      <div className="mx-auto max-w-6xl px-6 text-center">
        <h2 className="font-serif text-3xl font-bold lg:text-4xl">
          打开即是专业终端
        </h2>
        <p className="mt-3 text-sm text-muted-foreground">
          全球四市场一屏俯瞰 · 加密 · 美股 · A 股 · 港股 · 实时指数纵览
        </p>
        <div className="relative mt-8">
          <div className="overflow-hidden rounded-xl border border-paper bg-background shadow-2xl">
            <Image
              src="/marketing/global.png"
              alt="点金 Midas 全球市场页:四市场实时指数 + 全球行情地图"
              width={1528}
              height={951}
              className="h-auto w-full"
            />
          </div>
        </div>
      </div>
    </section>
  )
}


// ============================================================
// 4 · Markets(四市场)
// ============================================================


function Markets() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-16">
      <div className="text-center">
        <h2 className="font-serif text-3xl font-bold lg:text-4xl">
          四市场统一体验
        </h2>
        <p className="mt-3 text-sm text-muted-foreground">
          一个终端,覆盖全球主流交易市场
        </p>
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        <MarketCard
          icon={<Bitcoin className="h-6 w-6 text-midas-red" />}
          href="/crypto-market"
          name="加密"
          desc="USDT 永续合约 · 资金费率与持仓量"
          examples="BTC/USDT · ETH/USDT · SOL/USDT"
        />
        <MarketCard
          icon={<Globe className="h-6 w-6 text-midas-red" />}
          href="/us-market"
          name="美股"
          desc="纳斯达克 · NYSE · 后复权"
          examples="NVDA · AAPL · TSLA"
        />
        <MarketCard
          icon={<BarChart3 className="h-6 w-6 text-midas-red" />}
          href="/cn-market"
          name="A 股"
          desc="沪深全市场 · 复权口径透明"
          examples="600519 · 000001 · 300750"
        />
        <MarketCard
          icon={<Landmark className="h-6 w-6 text-midas-red" />}
          href="/hk-market"
          name="港股"
          desc="恒生指数 · 国企指数 · 港交所主板"
          examples="00700 · 09988 · 03690"
        />
      </div>
    </section>
  )
}


interface MarketCardProps {
  href: string
  icon: React.ReactNode
  name: string
  desc: string
  examples: string
}

function MarketCard({ href, icon, name, desc, examples }: MarketCardProps) {
  return (
    <Link href={href} prefetch={false} className="rounded-xl border border-paper bg-surface-card p-6 transition-all hover:border-midas-red hover:shadow-md">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-midas-red-glow/40">
        {icon}
      </div>
      <h3 className="font-serif text-xl font-bold">{name}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
      <p className="mt-3 font-mono text-xs text-muted-foreground/70">
        {examples}
      </p>
    </Link>
  )
}


// ============================================================
// 8 · ChanAndMore(缠论标注 + 其余能力收纳)
// ============================================================


function ChanAndMore() {
  return (
    <section id="ai-chan" className="mx-auto max-w-6xl px-6 py-20">
      <div className="grid items-start gap-10 lg:grid-cols-2">
        {/* 左 · 缠论自动标注(chan.png 留用 · 自 AiChan 区下沉) */}
        <div className="flex flex-col">
          <div className="mb-3 flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-gold" />
            <h3 className="font-serif text-xl font-bold">缠论自动标注</h3>
          </div>
          <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
            基于 czsc 库识别:笔(帝王金连线)· 顶分型(墨绿▽)· 底分型(朱红△)· 中枢(淡灰蓝矩形)· 一/二/三类买卖点。画在你熟悉的 K 线上,不打扰主图阅读。
          </p>
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-paper bg-background shadow-lg">
            <Image
              src="/marketing/chan.png"
              alt="缠论自动标注 · 笔/分型/中枢"
              fill
              className="object-cover object-center"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
          </div>
        </div>

        {/* 右 · 其余能力收纳网格(原 Features 区瘦身:决策卡/沙盘/回测已各有独立区) */}
        <div className="flex flex-col">
          <div className="mb-3 flex items-center gap-2">
            <Target className="h-5 w-5 text-midas-red" />
            <h3 className="font-serif text-xl font-bold">还有这些,开箱即用</h3>
          </div>
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            <FeatureCard
              icon={<CandlestickChart className="h-6 w-6 text-midas-red" />}
              title="K 线工作台"
              desc="MA / MACD / RSI / BOLL 指标 + 多周期(1m → 1w)+ 四市场标的搜索"
            />
            <FeatureCard
              icon={<Wallet className="h-6 w-6 text-midas-red" />}
              title="虚拟交易"
              desc="四市场独立钱包 · USDT / USD / CNY / HKD 原币结算 · 永远不接真实交易"
            />
            <FeatureCard
              icon={<BellRing className="h-6 w-6 text-midas-red" />}
              title="智能推送"
              desc="Telegram / 邮件 · 价格异动 + 成交提醒 + 自定义阈值"
            />
            <FeatureCard
              icon={<Target className="h-6 w-6 text-midas-red" />}
              title="策略信号"
              desc="多策略形态扫描 · 关键价位与信号成色 · 四市场主图实时标注 · 仅供参考,不构成投资建议"
            />
          </div>
        </div>
      </div>
    </section>
  )
}


interface FeatureCardProps {
  icon: React.ReactNode
  title: string
  desc: string
}

function FeatureCard({ icon, title, desc }: FeatureCardProps) {
  return (
    <div className="rounded-xl border border-paper bg-surface-card p-5 transition-all hover:border-midas-red hover:shadow-md">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-midas-red-glow/40">
        {icon}
      </div>
      <h4 className="font-serif text-base font-bold">{title}</h4>
      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{desc}</p>
    </div>
  )
}


// ============================================================
// 8 · BottomCTA
// ============================================================


function BottomCTA() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-16 text-center">
      <h2 className="font-serif text-3xl font-bold lg:text-4xl">
        开始你的第一笔虚拟交易
      </h2>
      <p className="mt-3 text-sm text-muted-foreground">
        0 风险 · 0 成本 · 不需要真金白银,只磨练你的判断
      </p>
      <div className="mt-6">
        <Link
          href="/global"
          className="inline-flex items-center gap-2 rounded-md bg-midas-red px-8 py-3.5 text-base font-medium text-white shadow-lg transition-all hover:bg-midas-red-deep hover:shadow-xl"
        >
          进入终端
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  )
}


// ============================================================
// 9 · Footer
// ============================================================


function Footer() {
  return (
    <footer className="border-t border-paper bg-surface-card">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <Image
                src="/brand/seal.png"
                alt="点金 Midas 印章"
                width={32}
                height={32}
              />
              <span className="font-serif text-lg font-bold text-midas-red">
                Midas
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm text-muted-foreground">
              点金 Midas · 仅供模拟交易,不构成投资建议。所有数据来自公开行情接口,AI 分析输出仅作参考。
            </p>
          </div>
          <FooterCol
            title="产品"
            links={[
              { label: '市场', href: '/global' },
              { label: 'AI 沙盘助手', href: '#sandbox' },
              { label: '策略研究室', href: '#lab' },
              { label: '行业快讯', href: '/news' },
              { label: '训练营', href: '/academy' },
              { label: '交易词典', href: '/academy/glossary' },
              ...(MEMBERSHIP_GATING_ENABLED
                ? [{ label: '会员', href: '#membership' }]
                : []),
            ]}
          />
          {/* 法务 · 静态页已上线 + 联系我们(工单)+ 客服邮箱兜底 */}
          <div>
            <h4 className="mb-3 font-serif text-sm font-bold text-foreground">法务</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/about" className="text-muted-foreground transition-colors hover:text-midas-red">
                  关于点金
                </Link>
              </li>
              <li>
                <Link href="/research/methodology" className="text-muted-foreground transition-colors hover:text-midas-red">
                  研究方法
                </Link>
              </li>
              <li>
                <Link href="/research/team" className="text-muted-foreground transition-colors hover:text-midas-red">
                  研究团队
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-muted-foreground transition-colors hover:text-midas-red">
                  服务条款
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-muted-foreground transition-colors hover:text-midas-red">
                  隐私政策
                </Link>
              </li>
              <li>
                <Link href="/risk" className="text-muted-foreground transition-colors hover:text-midas-red">
                  风险提示
                </Link>
              </li>
              <li>
                <Link href="/refund" className="text-muted-foreground transition-colors hover:text-midas-red">
                  免费服务说明
                </Link>
              </li>
              <li>
                <Link href="/en" className="text-muted-foreground transition-colors hover:text-midas-red">
                  English
                </Link>
              </li>
              <li>
                <ContactUsLink className="text-muted-foreground transition-colors hover:text-midas-red" />
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-paper pt-5 text-xs text-muted-foreground md:flex-row">
          <p>© 2026 点金 Midas. All rights reserved.</p>
          <p className="font-mono">仅供模拟交易,不构成投资建议</p>
        </div>
      </div>
    </footer>
  )
}


interface FooterColProps {
  title: string
  links: { label: string; href: string }[]
}

function FooterCol({ title, links }: FooterColProps) {
  return (
    <div>
      <h4 className="mb-3 font-serif text-sm font-bold text-foreground">{title}</h4>
      <ul className="space-y-2 text-sm">
        {links.map((l) => (
          <li key={l.label}>
            <Link
              href={l.href as never}
              className={cn(
                'text-muted-foreground transition-colors hover:text-midas-red',
              )}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
