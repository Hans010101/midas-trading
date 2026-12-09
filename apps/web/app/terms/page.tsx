/**
 * 服务条款(静态页 · force-static)· 内容经产品负责人审定,照搬不改。
 */

import type { Metadata } from 'next'

import { LegalH2, LegalP, LegalPage, LegalUL } from '@/components/legal/legal-page'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: '服务条款',
  description: '点金 Midas 服务条款:虚拟交易分析与学习工具的使用协议。',
  alternates: {
    canonical: '/terms',
    languages: { 'zh-CN': '/terms', en: '/en/terms', 'x-default': '/terms' },
  },
  openGraph: { images: DEFAULT_OG_IMAGES, title: '服务条款 · Midas Trading', url: '/terms' },
}

export default function TermsPage() {
  return (
    <LegalPage title="服务条款" alternateHref="/en/terms">
      <LegalP>
        欢迎使用 Midas
        Trading(以下简称“本平台”)。本服务条款(以下简称“本条款”)是您与本平台运营方之间就使用本平台服务所订立的协议。
      </LegalP>
      <LegalP>
        您注册、访问或使用本平台,即表示您已阅读、理解并同意接受本条款的全部内容。如您不同意,请勿使用本平台。
      </LegalP>

      <LegalH2>一、服务说明</LegalH2>
      <LegalP>
        1.1 本平台是一款 AI 原生的虚拟交易分析与学习工具,覆盖加密货币、美股、A 股、港股等市场的行情分析、AI 结构诊断、策略回测及虚拟交易模拟等功能。
      </LegalP>
      <LegalP>
        1.2 本平台所有交易功能均为虚拟模拟,使用虚拟资金,不涉及任何真实资产的交易。本平台不提供真实的交易、经纪、资产托管服务。详见《风险提示》。
      </LegalP>
      <LegalP>1.3 本平台提供的所有分析性内容不构成投资建议。详见《风险提示》。</LegalP>

      <LegalH2>二、账户与注册</LegalH2>
      <LegalP>
        2.1 您可以通过邮箱、手机短信或第三方账号(如 Google)创建并登录账户。您应保证注册时提供的信息真实、准确。
      </LegalP>
      <LegalP>
        2.2 您有责任妥善保管您的账户凭证(密码等),并对您账户下的所有活动负责。如发现账户被未经授权使用,应立即通知本平台。
      </LegalP>
      <LegalP>
        2.3 您应确保您具有完全民事行为能力,且达到您所在地区使用本平台的法定年龄。本平台可能在注册时要求您进行年龄确认。
      </LegalP>
      <LegalP>2.4 本平台有权在您违反本条款时,暂停或终止您的账户。</LegalP>

      <LegalH2>三、功能使用</LegalH2>
      <LegalP>
        3.1 当前所有注册并登录的用户均可免费使用平台已开放功能，不设置付费功能门槛。
      </LegalP>
      <LegalP>
        3.2 为保障服务稳定与公平使用，平台可以对高成本接口设置统一的技术频率或每日容量限制；该限制不构成付费分级。
      </LegalP>
      <LegalP>
        3.3 平台可以根据运营与技术情况调整、暂停或恢复具体功能，并会在适当位置说明重大变化。
      </LegalP>

      <LegalH2>四、用户行为规范</LegalH2>
      <LegalP>4.1 您承诺不会利用本平台从事任何违法违规活动,包括但不限于:</LegalP>
      <LegalUL>
        <li>试图攻击、破坏、干扰本平台的正常运行;</li>
        <li>未经授权访问本平台的系统或数据;</li>
        <li>利用自动化手段恶意请求、爬取或滥用平台资源;</li>
        <li>冒用他人身份或提供虚假信息;</li>
        <li>任何其他可能损害本平台或其他用户合法权益的行为。</li>
      </LegalUL>
      <LegalP>4.2 违反上述规范的,本平台有权暂停或终止您的账户,并保留追究相应责任的权利。</LegalP>

      <LegalH2>五、知识产权</LegalH2>
      <LegalP>
        5.1 本平台的全部内容——包括但不限于软件、界面设计、文字、图表、AI 生成的分析内容、品牌标识等——的知识产权归本平台运营方所有,受相关法律保护。
      </LegalP>
      <LegalP>
        5.2 未经本平台书面许可,您不得复制、修改、传播、出售或以其他方式商业化利用本平台的任何内容。
      </LegalP>

      <LegalH2>六、服务的变更与终止</LegalH2>
      <LegalP>6.1 本平台保留随时修改、暂停或终止全部或部分服务的权利,恕不另行个别通知。</LegalP>
      <LegalP>
        6.2 本平台可能因系统维护、升级、第三方服务中断、不可抗力等原因暂时中断服务,本平台将尽力但不保证服务的不间断与无差错。
      </LegalP>

      <LegalH2>七、责任限制</LegalH2>
      <LegalP>
        7.1 在法律允许的最大范围内,本平台按“现状”提供服务,不对服务的适用性、准确性、不间断性作出任何明示或默示的保证。
      </LegalP>
      <LegalP>
        7.2 在法律允许的最大范围内,本平台不对您因使用或无法使用本平台而产生的任何直接、间接、偶然或后果性损失承担责任。
      </LegalP>

      <LegalH2>八、条款的修改</LegalH2>
      <LegalP>
        8.1 本平台可能不时更新本条款。更新后的条款将在本平台公布,并自公布之日起生效。您继续使用本平台即视为接受修改后的条款。
      </LegalP>

      <LegalH2>九、其他</LegalH2>
      <LegalP>9.1 本条款的解释、效力及争议解决均适用中华人民共和国香港特别行政区法律。</LegalP>
      <LegalP>9.2 如本条款的任何条款被认定为无效或不可执行,不影响其余条款的效力。</LegalP>

      <LegalP>如对本条款有任何疑问,请通过页脚“联系我们”与我们取得联系。</LegalP>
    </LegalPage>
  )
}
