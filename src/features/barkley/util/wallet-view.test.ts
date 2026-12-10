import { describe, expect, it } from 'vitest'

import type { BatchItem, RiskLevel, RiskReport, Signal, SignalStatus } from '@/features/barkley/data-access/barkley-api'
import type { Holding } from '@/features/barkley/data-access/use-wallet-holdings'
import {
  cardLevel,
  cardLines,
  cleanupDoneText,
  cleanupPlanText,
  delegateText,
  burnLineText,
  junkNote,
  junkSolBack,
  RENT_PER_TOKEN_ACCOUNT_SOL,
  solBackDoneText,
  solBackText,
  splitWallet,
  uncheckedText,
  tokenAmountText,
  tokenCountText,
  tokenReasonText,
  tokensAtLevel,
  tokenUsdValue,
  usdExact,
  walletTokens,
  walletTotalUsd,
} from '@/features/barkley/util/wallet-view'

function report(risk: RiskLevel, priceUsd: number | null): RiskReport {
  return {
    address: 'mint',
    attribution: 'Data by CoinGecko API',
    generatedAt: '2026-12-10T10:00:00.000Z',
    headline: '',
    imageUrl: null,
    impersonates: null,
    impersonationChecked: false,
    links: { discord: null, telegram: null, twitter: null, website: null },
    market: {
      buys24h: null,
      holdersCount: null,
      liquidityUsd: null,
      marketCapUsd: null,
      priceChange24hPct: null,
      priceUsd,
      sells24h: null,
      topPoolAddress: null,
      topPoolLiquidityUsd: null,
      topPoolName: null,
      tradingSince: null,
      volume24hUsd: null,
    },
    name: null,
    risk,
    score: 50,
    signals: [],
    sources: { coingecko: null, geckoterminal: 'x' },
    summary: '',
    symbol: null,
  }
}

function item(mint: string, risk: RiskLevel | null, priceUsd: number | null = null): BatchItem {
  return { error: risk ? null : 'No CoinGecko data', mint, report: risk ? report(risk, priceUsd) : null }
}

function holding(mint: string, amount: number): Holding {
  return { amount, mint }
}

/** One wallet from a list of [risk, balance, price]. */
function build(rows: readonly [RiskLevel | null, number, number | null][]) {
  return walletTokens(
    rows.map(([, amount], at) => holding(`m${at}`, amount)),
    rows.map(([risk, , price], at) => item(`m${at}`, risk, price)),
  )
}

describe('tokenUsdValue', () => {
  it('multiplies the balance by the price', () => {
    expect(tokenUsdValue(2.5, 4)).toBe(10)
  })
  it('stays null without a price, so nothing is guessed', () => {
    expect(tokenUsdValue(2.5, null)).toBeNull()
    expect(tokenUsdValue(2.5, undefined)).toBeNull()
  })
  it('stays null when the balance cannot be read', () => {
    expect(tokenUsdValue(Number.NaN, 4)).toBeNull()
    expect(tokenUsdValue(undefined, 4)).toBeNull()
  })
})

describe('walletTokens', () => {
  it('pairs every holding with its report, most money first', () => {
    const tokens = walletTokens(
      [holding('a', 10), holding('b', 1), holding('c', 5)],
      [item('a', 'low', 1), item('b', 'high', 100), item('c', null)],
    )
    expect(tokens.map((token) => token.mint)).toEqual(['b', 'a', 'c'])
    expect(tokens.map((token) => token.valueUsd)).toEqual([100, 10, null])
    expect(tokens.map((token) => token.verdict)).toEqual(['high', 'low', 'unknown'])
  })

  it('keeps a holding the batch never answered for', () => {
    const tokens = walletTokens([holding('a', 3)], [])
    expect(tokens).toHaveLength(1)
    expect(tokens[0]?.verdict).toBe('unknown')
  })
})

describe('splitWallet', () => {
  it('calls a worthless High risk token junk and a valuable one real', () => {
    const { junk, real } = splitWallet(
      build([
        ['high', 10, 50],
        ['high', 1000, 0.0000001],
        [null, 7, null],
        ['low', 2, 300],
      ]),
    )
    expect(real.map((token) => token.mint)).toEqual(['m3', 'm0'])
    expect(junk.map((token) => token.mint)).toEqual(['m1', 'm2'])
  })

  it('keeps a cheap Medium risk token: only High risk and no data can be junk', () => {
    const { junk, real } = splitWallet(build([['medium', 1, 0.2]]))
    expect(real.map((token) => token.mint)).toEqual(['m0'])
    expect(junk).toHaveLength(0)
  })

  it('calls a token without a report junk: no price means nothing is at stake', () => {
    const { junk } = splitWallet(build([[null, 1, null]]))
    expect(junk).toHaveLength(1)
  })

  it('keeps a Low risk token without a price, because Low risk is never junk', () => {
    const { real } = splitWallet(build([['low', 1, null]]))
    expect(real).toHaveLength(1)
  })

  it('never offers a token for burning when its check failed: it is unchecked, not junk', () => {
    const tokens = walletTokens(
      [holding('a', 5), holding('b', 5)],
      [{ error: 'Could not load data.', mint: 'a', report: null }],
    )
    const { junk, real, unchecked } = splitWallet(tokens)
    expect(junk).toHaveLength(0)
    expect(real).toHaveLength(0)
    expect(unchecked.map((token) => token.mint)).toEqual(['a', 'b'])
  })

  it('draws the line at a dollar', () => {
    expect(splitWallet(build([['high', 1, 1]])).real).toHaveLength(1)
    expect(splitWallet(build([['high', 1, 0.99]])).junk).toHaveLength(1)
  })
})

describe('walletTotalUsd', () => {
  const tokens = build([
    ['low', 2, 10],
    ['high', 1, null],
  ])

  it('adds up what has a price and ignores the rest', () => {
    expect(walletTotalUsd(tokens, null)).toBe(20)
  })
  it('adds the SOL balance once the server prices it', () => {
    expect(walletTotalUsd(tokens, { amount: 2, priceUsd: 100 })).toBe(220)
  })
  it('leaves SOL out while its price is unknown', () => {
    expect(walletTotalUsd(tokens, { amount: 2, priceUsd: null })).toBe(20)
  })
})

describe('cardLevel', () => {
  const level = (risks: (RiskLevel | null)[]) => cardLevel(splitWallet(build(risks.map((risk) => [risk, 1, 100]))).real)

  it('lets one High risk token decide the card', () => {
    expect(level(['low', 'high', 'medium'])).toBe('high')
  })
  it('falls back to Medium', () => {
    expect(level(['low', 'medium'])).toBe('medium')
  })
  it('is Low only when every real token is Low', () => {
    expect(level(['low', 'low'])).toBe('low')
  })
  it('is Low for an empty list, which the screen replaces with "No tokens yet"', () => {
    expect(level([])).toBe('low')
  })
})

describe('tokensAtLevel', () => {
  const real = splitWallet(
    build([
      ['high', 1, 100],
      ['medium', 1, 200],
      ['high', 1, 300],
      ['low', 1, 400],
    ]),
  ).real

  it('lists the tokens the card speaks of, most money first', () => {
    expect(tokensAtLevel(real, 'high').map((token) => token.valueUsd)).toEqual([300, 100])
    expect(tokensAtLevel(real, 'medium').map((token) => token.valueUsd)).toEqual([200])
  })
  it('lists nothing when everything looks fine: the card already said so', () => {
    expect(tokensAtLevel(real, 'low')).toHaveLength(0)
  })
})

describe('cardLines', () => {
  it('says how many of your real tokens are High risk', () => {
    expect(cardLines('high', 2, 5)).toEqual({ big: '2 of 5', small: 'tokens are High risk' })
  })
  it('speaks of one token in the singular', () => {
    expect(cardLines('high', 1, 5)).toEqual({ big: '1 of 5', small: 'token is High risk' })
    expect(cardLines('medium', 1, 5)).toEqual({ big: '1 of 5', small: 'token needs a closer look' })
  })
  it('asks for a closer look at Medium risk tokens', () => {
    expect(cardLines('medium', 3, 5)).toEqual({ big: '3 of 5', small: 'tokens need a closer look' })
  })
  it('counts all of them when nothing smells off', () => {
    expect(cardLines('low', 5, 5)).toEqual({ big: 'All 5', small: 'tokens look fine' })
    expect(cardLines('low', 1, 1)).toEqual({ big: 'All 1', small: 'token looks fine' })
  })
})

describe('junkSolBack', () => {
  it('gives back the rent of every token account it closes', () => {
    expect(junkSolBack(8)).toBeCloseTo(8 * RENT_PER_TOKEN_ACCOUNT_SOL, 10)
    expect(junkSolBack(0)).toBe(0)
  })
  it('writes the estimate with three decimals and a tilde', () => {
    expect(solBackText(8)).toBe('~0.016')
    expect(solBackText(14)).toBe('~0.029')
    expect(solBackText(1)).toBe('~0.002')
  })
})

describe('words for numbers', () => {
  it('counts tokens', () => {
    expect(tokenCountText(13)).toBe('13 tokens')
    expect(tokenCountText(1)).toBe('1 token')
    expect(tokenCountText(0)).toBe('0 tokens')
  })
  it('writes dollars with cents and thousands', () => {
    expect(usdExact(1284.5)).toBe('$1,284.50')
    expect(usdExact(0)).toBe('$0.00')
  })
  it('keeps every digit of a token balance', () => {
    expect(tokenAmountText(1_000_000)).toBe('1,000,000')
    expect(tokenAmountText(0.5)).toBe('0.5')
  })
})

describe('tokenReasonText', () => {
  const signal = (status: SignalStatus, detail: string, critical = false): Signal => ({
    critical,
    detail,
    id: 'liquidity',
    label: 'Liquidity',
    status,
    value: null,
    weight: 1,
  })

  const withSignals = (signals: Signal[], headline = 'Something about it.') => ({
    error: null,
    mint: 'm',
    report: { ...report('high', 1), headline, signals },
  })

  it('says the first sentence of the worst check, never its name', () => {
    const text = tokenReasonText(
      withSignals([signal('warn', 'Only a warning.'), signal('bad', 'Only $340 in its trading pools. That is thin.')]),
    )
    expect(text).toBe('Only $340 in its trading pools')
  })

  it('prefers a critical red flag over any other', () => {
    const text = tokenReasonText(
      withSignals([signal('bad', 'A red flag.'), signal('bad', 'Creator can still mint more.', true)]),
    )
    expect(text).toBe('Creator can still mint more')
  })

  it('falls back to a warning, then to the headline', () => {
    expect(tokenReasonText(withSignals([signal('warn', 'Barely any trading.')]))).toBe('Barely any trading')
    expect(tokenReasonText(withSignals([signal('good', 'All fine.')], 'Ten wallets own 78%.'))).toBe(
      'Ten wallets own 78%',
    )
  })

  it('says "No data" for a token the server knows nothing about', () => {
    expect(tokenReasonText(item('m', null))).toBe('No data')
  })
})

describe('delegateText', () => {
  const approval = (amount: number | null, unlimited = false) => ({
    account: 'ACC',
    amount,
    delegate: 'Dr4ineR000000000000000000000nEr7',
    mint: 'A',
    programId: null,
    unlimited,
  })

  it('names the amount and who may take it', () => {
    expect(delegateText(approval(1_000_000))).toBe('Up to 1,000,000 by Dr4i…nEr7')
  })
  it('says "all of it" for an unlimited approval, never a 20-digit number', () => {
    expect(delegateText(approval(1, true))).toBe('Up to all of it by Dr4i…nEr7')
    expect(delegateText(approval(null))).toBe('Up to all of it by Dr4i…nEr7')
  })
})

describe('cleanupPlanText', () => {
  it('names the burns, the accounts and what comes back', () => {
    expect(cleanupPlanText(2, 12)).toBe('Burn 2 tokens. Close 14 accounts. You get ~0.029 SOL back.')
  })
  it('leaves out the burning when nothing is burned', () => {
    expect(cleanupPlanText(0, 12)).toBe('Close 12 accounts. You get ~0.024 SOL back.')
  })
  it('speaks of one token and one account in the singular', () => {
    expect(cleanupPlanText(1, 0)).toBe('Burn 1 token. Close 1 account. You get ~0.002 SOL back.')
  })
  it('says which accounts stay because the chain would refuse them', () => {
    expect(cleanupPlanText(0, 2, 1)).toBe(
      'Close 2 accounts. You get ~0.004 SOL back. 1 account cannot be cleaned up here and stays.',
    )
  })
})

describe('cleanupDoneText', () => {
  it('says what happened, in two short sentences', () => {
    expect(cleanupDoneText(2, 12)).toBe('12 empty accounts closed. 2 junk tokens burned.')
  })
  it('says only what happened', () => {
    expect(cleanupDoneText(0, 1)).toBe('1 empty account closed.')
    expect(cleanupDoneText(1, 0)).toBe('1 junk token burned.')
  })
})

describe('done and review wording', () => {
  it('calls the SOL back an estimate', () => {
    expect(solBackDoneText(13)).toBe('About 0.027 SOL came back.')
  })
  it('names the exact amount burned', () => {
    expect(burnLineText('TRT', 1_000_000)).toBe('Burn 1,000,000 TRT')
  })
  it('says how many tokens could not be checked', () => {
    expect(uncheckedText(1)).toBe('1 token could not be checked. Pull down to try again.')
  })
})

describe('junkNote', () => {
  it('names the verdict and the cents at stake', () => {
    const [cheap] = splitWallet(build([['high', 1, 0.01]])).junk
    expect(cheap && junkNote(cheap)).toBe('High risk. Worth $0.01')
  })
  it('says "Price unknown" when there is no price, never "$0"', () => {
    const [ghost] = splitWallet(build([[null, 1, null]])).junk
    expect(ghost && junkNote(ghost)).toBe('No data. Price unknown')
  })
})
