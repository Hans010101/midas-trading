/**
 * 风险提示(静态页 · force-static)· 内容经产品负责人审定,照搬不改。
 */

import type { Metadata } from 'next'

import { LegalH2, LegalP, LegalPage } from '@/components/legal/legal-page'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: '风险提示',
  description: '点金 Midas 风险提示:全程虚拟、不涉及真实交易、不构成投资建议。',
  alternates: {
    canonical: '/risk',
    languages: { 'zh-CN': '/risk', en: '/en/risk', 'x-default': '/risk' },
  },
  openGraph: { images: DEFAULT_OG_IMAGES, title: '风险提示 · Midas Trading', url: '/risk' },
}

export default function RiskPage() {
  return (
    <LegalPage title="风险提示" alternateHref="/en/risk">
      <LegalP>
        请在使用 Midas
        Trading(以下简称“本平台”)前,仔细阅读并充分理解本风险提示。您使用本平台即表示您已阅读、理解并接受本风险提示的全部内容。
      </LegalP>

      <LegalH2>一、本平台的性质:全程虚拟,不涉及真实交易</LegalH2>
      <LegalP>
        1.1 本平台是一款 AI 原生的虚拟交易分析与学习工具。平台内所有的交易、下单、持仓、盈亏均为虚拟模拟,使用虚拟资金进行,不涉及任何真实货币、真实证券或真实数字资产的买卖。
      </LegalP>
      <LegalP>
        1.2 本平台不是券商、不是交易所、不是经纪商,也不提供任何真实的交易、经纪、资产托管或资金清算服务。本平台不会、也无法将您的任何操作路由至任何真实交易市场。
      </LegalP>
      <LegalP>
        1.3 您在本平台中看到的盈亏、收益率、账户余额等数据,均为基于虚拟资金的模拟结果,不代表任何真实的财务收益或损失。
      </LegalP>

      <LegalH2>二、本平台不构成投资建议</LegalH2>
      <LegalP>
        2.1 本平台提供的所有内容——包括但不限于 AI 决策卡、AI 沙盘诊断、策略回测、实战策略清单、行情数据、技术指标、缠论标注及任何分析性输出——均仅供学习、研究与参考之用,不构成、也不应被理解为任何形式的投资建议、财务建议、交易建议或操作指引。
      </LegalP>
      <LegalP>
        2.2 本平台的 AI 分析基于历史数据与算法模型生成,可能存在错误、延迟、遗漏或不准确之处。AI 输出是对市场结构的描述性参考,不是对未来价格走势的预测或保证。
      </LegalP>
      <LegalP>
        2.3 任何人不应仅依据本平台的内容做出真实的投资决策。若您据此进行任何真实的投资活动,相关的全部风险与后果由您自行承担,与本平台无关。
      </LegalP>
      <LegalP>
        2.4 金融市场存在固有风险。真实的投资可能导致本金的部分或全部损失。在做出任何真实投资决策前,您应咨询具备相应资质的专业人士,并自行进行独立判断。
      </LegalP>

      <LegalH2>三、数据与服务的免责</LegalH2>
      <LegalP>
        3.1 本平台展示的行情数据、价格信息等来源于第三方数据源,本平台不对此类数据的准确性、完整性、及时性作出任何保证。数据可能存在延迟或误差。
      </LegalP>
      <LegalP>
        3.2 本平台可能因系统维护、网络故障、第三方服务中断、不可抗力等原因出现暂时不可用、数据中断或功能异常,本平台不对由此产生的任何后果承担责任。
      </LegalP>
      <LegalP>3.3 本平台保留随时修改、暂停或终止全部或部分服务的权利。</LegalP>

      <LegalH2>四、风险提示的接受</LegalH2>
      <LegalP>
        4.1 您理解并同意:使用本平台的全部行为均建立在您已充分理解上述风险的基础之上。
      </LegalP>
      <LegalP>
        4.2 在法律允许的最大范围内,本平台不对您因使用或无法使用本平台而产生的任何直接、间接、偶然或后果性损失承担责任。
      </LegalP>

      <LegalP>
        点金 Midas 始终秉持诚实、透明的原则。本平台的价值在于帮助您在零真实风险的环境下,学习和磨练对市场的理解与判断,而非提供任何形式的投资回报承诺。
      </LegalP>
      <LegalP>如对本风险提示有任何疑问,请通过页脚“联系我们”与我们取得联系。</LegalP>
    </LegalPage>
  )
}
