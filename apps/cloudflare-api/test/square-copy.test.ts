import { describe, expect, it } from 'vitest'

import { marketTemplateFallback } from '../src/admin-operations'
import { legacyCopyIssue, legacyShortNote, legacyStructureRule, withRangeFacts } from '../src/square-copy'

describe('legacy Square copy gate', () => {
  it.each([
    ['尾盘回踩 35.8 块震荡时，反而是低吸博反弹的机会', '低吸'],
    ['这时候别急着抄底，稳住再说', '抄底'],
    ['成交额冲到了 1.36 亿，明显比前两天要大', '前两天'],
    ['昨晚冲高没站稳，现在回吐了 0.54%', '昨晚'],
    ['这种缩量阴跌反而更磨人', '缩量'],
    ['前一秒还在 588，后一秒就冲到 850', '前一秒'],
    ['最高价已经被突破，变成了新的支撑', '突破'],
    ['这个涨幅在当前盘面里算是比较显眼的', '当前盘面'],
    ['说明买盘力量目前比卖盘要更强势一些', '买盘'],
    ['多头情绪确实占上风', '多头'],
    ['从最低到最高翻了近两倍', '翻了'],
    ['资金在里面进进出出很频繁', '资金在里面进'],
  ])('rejects %s', (text, word) => {
    expect(legacyCopyIssue(text)).toContain(word)
  })

  it('accepts plain observations and the rules fallback', () => {
    expect(legacyCopyIssue('狗狗币现价 0.04715，刚好卡在全天高低点的正中间，多空双方僵持。\n\n$DOGE $BNB')).toBeNull()
    for (const change of [12, 1, -1, -12]) {
      expect(legacyCopyIssue(marketTemplateFallback({
        symbol: 'ZEC/USDT', name: 'ZEC', last_point: 725, change_pct: change,
        high_24h: 850, low_24h: 588, quote_volume_24h: 860_000_000,
      }).text)).toBeNull()
    }
  })

  it('rejects turnover written with the wrong magnitude', () => {
    const quotes = [{ last_point: 45_800, quote_volume_24h: 64_100_000 }]
    expect(legacyCopyIssue('成交额更是高达 6.4 亿', quotes)).toContain('6.4 亿')
    expect(legacyCopyIssue('成交额 6410 万，现价 4.58 万', quotes)).toBeNull()
  })

  it('rejects a reversed direction and unfounded rankings', () => {
    const quotes = [{ last_point: 722.74, change_pct: 15.755, high_24h: 850.09, low_24h: 588 }]
    expect(legacyCopyIssue('ZEC 在 24 小时内跌了 15.75%，换手充分', quotes)).toContain('跌了 15.75%')
    expect(legacyCopyIssue('ZEC 涨了 15.8%，比低点涨了 22.9%，涨跌幅 15.8%', quotes)).toBeNull()
    expect(legacyCopyIssue('ZEC 是全场最活跃的标的', quotes)).toContain('排名')
  })

  it('tells the model why the previous draft was rejected', () => {
    expect(legacyStructureRule(0, '含有操作建议：低吸')).toContain('含有操作建议：低吸')
    expect(legacyStructureRule(0)).not.toContain('退回')
  })

  it('rejects percentages that are not in the snapshot', () => {
    const quotes = [{ last_point: 0.0349, change_pct: 9.0284 }]
    expect(legacyCopyIssue('WET 涨了 9.03%，振幅 3.50%', quotes)).toContain('3.50%')
    const full = [{ last_point: 722.74, change_pct: 15.755, high_24h: 850.09, low_24h: 588 }]
    expect(legacyCopyIssue('涨幅 15.8%，振幅 44.6%，离高点 15%，离低点 22.9%', full)).toBeNull()
  })

  it('accepts thousands separators and mixed change/range wording', () => {
    const quotes = [{ last_point: 0.03497, change_pct: 9.3154, high_24h: 0.03597, low_24h: 0.03148, quote_volume_24h: 18_820_000 }]
    expect(legacyCopyIssue('成交额 1,882 万，9.31% 的涨幅和 14.3% 的振幅', quotes)).toBeNull()
  })

  it('writes the note in code when only the price change is known', () => {
    const quote = { symbol: 'TRX/USDT', last_point: 0.283658, change_pct: -1.94 }
    const note = legacyShortNote(quote)
    expect(note).toEqual({ symbol: 'TRX/USDT', bias: '偏空', text: 'TRX 现价 0.283658，近 24 小时跌了 1.94%。' })
    expect(legacyCopyIssue(note.text, [quote])).toBeNull()
  })

  it('precomputes range facts and skips quotes without a range', () => {
    expect(withRangeFacts({ last_point: 725, high_24h: 850, low_24h: 588 })).toMatchObject({
      振幅: '44.6%', 离高点: '14.7%', 离低点: '23.3%', 价格位置: '中部',
    })
    expect(withRangeFacts({ last_point: 1, quote_volume_24h: 860_000_000 }))
      .toEqual({ last_point: 1, 成交额: '8.6 亿' })
    expect(withRangeFacts({ last_point: 725 })).toEqual({ last_point: 725 })
  })
})
