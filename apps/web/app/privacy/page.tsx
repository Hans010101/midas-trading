/**
 * 隐私政策(静态页 · force-static)· 内容经产品负责人审定,照搬不改。
 */

import type { Metadata } from 'next'

import { LegalH2, LegalP, LegalPage, LegalUL } from '@/components/legal/legal-page'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: '隐私政策',
  description: '点金 Midas 隐私政策:收集哪些信息、如何使用,以及您的权利。',
  alternates: {
    canonical: '/privacy',
    languages: { 'zh-CN': '/privacy', en: '/en/privacy', 'x-default': '/privacy' },
  },
  openGraph: { images: DEFAULT_OG_IMAGES, title: '隐私政策 · Midas Trading', url: '/privacy' },
}

export default function PrivacyPage() {
  return (
    <LegalPage title="隐私政策" alternateHref="/en/privacy">
      <LegalP>
        Midas Trading(以下简称“本平台”)重视您的隐私。本隐私政策说明我们收集哪些信息、如何使用这些信息,以及您对自己信息所享有的权利。
      </LegalP>
      <LegalP>您使用本平台即表示您理解并同意本隐私政策所述的信息处理方式。</LegalP>

      <LegalH2>一、我们收集的信息</LegalH2>
      <LegalP>1.1 您主动提供的信息</LegalP>
      <LegalUL>
        <li>
          账户信息:当您注册时,我们收集您的电子邮箱地址或手机号;如您使用 Google 等第三方账号登录,我们会获取该账号授权提供的基本信息(如邮箱)。
        </li>
        <li>
          密码:如您使用邮箱密码注册,我们仅存储经过加密处理(哈希)后的密码,不会以明文形式存储或获知您的密码。
        </li>
        <li>联系信息:当您通过工单/联系我们功能与我们沟通时,您提供的邮箱、问题描述及您选择上传的附件。</li>
      </LegalUL>
      <LegalP>1.2 您使用服务时产生的信息</LegalP>
      <LegalUL>
        <li>虚拟交易数据:您在本平台进行的虚拟交易、虚拟持仓、自选列表、回测记录等使用数据。</li>
        <li>使用记录:如功能使用次数、登录时间、登录 IP(仅用于安全审计)等。</li>
        <li>偏好设置:如涨跌色偏好、通知设置等(部分偏好可能仅保存在您的浏览器本地)。</li>
      </LegalUL>
      <LegalP>1.3 我们不收集的信息</LegalP>
      <LegalUL>
        <li>本平台为虚拟交易工具,不收集您的真实银行账户、真实证券账户等真实金融账户信息。</li>
        <li>本平台不会要求您提供身份证件、人脸等敏感个人身份信息。</li>
      </LegalUL>

      <LegalH2>二、我们如何使用信息</LegalH2>
      <LegalP>我们收集的信息用于:</LegalP>
      <LegalUL>
        <li>创建和管理您的账户,提供登录与身份验证;</li>
        <li>提供虚拟交易、市场数据与 AI 分析等核心功能;</li>
        <li>统计系统资源使用量，保障服务稳定;</li>
        <li>响应您的工单、客服请求;</li>
        <li>保障平台安全,防范滥用、欺诈与未授权访问;</li>
        <li>改进本平台的功能与体验。</li>
      </LegalUL>
      <LegalP>我们不会将您的个人信息出售给任何第三方。</LegalP>

      <LegalH2>三、信息的共享与第三方服务</LegalH2>
      <LegalP>
        为提供服务,我们使用以下第三方服务,您的相关信息可能在必要范围内由这些服务处理:
      </LegalP>
      <LegalUL>
        <li>邮件服务:我们使用第三方邮件服务(Resend)发送验证邮件、工单通知等。您的邮箱地址及邮件内容会经由该服务发送。</li>
        <li>身份登录:如您使用 Google 登录,相关身份验证由 Google 处理,受 Google 的隐私政策约束。</li>
        <li>短信服务:如您使用手机注册或登录,阿里云短信服务会在发送验证码所必需的范围内处理您的手机号。</li>
        <li>基础设施与数据服务:本平台托管于云服务商,行情数据来源于第三方数据源。</li>
      </LegalUL>
      <LegalP>
        除上述为提供服务所必需的情形,以及法律法规要求或为保护本平台及用户合法权益的必要情形外,我们不会向第三方披露您的个人信息。
      </LegalP>

      <LegalH2>四、信息的存储与安全</LegalH2>
      <LegalP>
        4.1 我们采取合理的技术与管理措施保护您的信息安全,包括密码加密存储、访问控制等。
      </LegalP>
      <LegalP>
        4.2 您的账户、偏好、提醒与站内通知等数据存储于本项目独立的 Cloudflare D1
        数据库,不与其他 Midas 项目共用数据库。
      </LegalP>
      <LegalP>
        4.3 请注意:没有任何互联网传输或存储方式是绝对安全的。我们尽力保护您的信息,但无法保证绝对的安全性。请妥善保管您的账户凭证。
      </LegalP>

      <LegalH2>五、您的权利</LegalH2>
      <LegalP>
        5.1 访问与更新:您可以登录账户查看和更新您的部分信息(如修改密码、更换头像、调整偏好)。
      </LegalP>
      <LegalP>5.2 删除账户:如您希望删除账户及相关数据,可通过“联系我们”提出请求。</LegalP>
      <LegalP>5.3 您对个人信息所享有的其他权利,依照适用的法律法规执行。</LegalP>

      <LegalH2>六、Cookie 与本地存储</LegalH2>
      <LegalP>
        6.1 本平台可能使用 Cookie 或浏览器本地存储来维持您的登录状态、保存偏好设置等,以保障基本功能的正常运行。
      </LegalP>
      <LegalP>6.2 部分偏好设置(如涨跌色)保存在您的浏览器本地,不上传至服务器。</LegalP>

      <LegalH2>七、未成年人保护</LegalH2>
      <LegalP>
        7.1 本平台不面向未达到法定年龄的未成年人提供服务。注册时我们可能要求您进行年龄确认。
      </LegalP>
      <LegalP>7.2 如我们发现误收集了不符合年龄要求者的信息,将及时删除。</LegalP>

      <LegalH2>八、隐私政策的修改</LegalH2>
      <LegalP>
        8.1 我们可能不时更新本隐私政策。更新后的政策将在本平台公布并自公布之日起生效。重大变更我们将尽力以适当方式提示。
      </LegalP>

      <LegalH2>九、联系我们</LegalH2>
      <LegalP>
        如您对本隐私政策或您的个人信息处理有任何疑问,请通过页脚“联系我们”与我们取得联系。
      </LegalP>
    </LegalPage>
  )
}
