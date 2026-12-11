import { describe, expect, it } from 'vitest'

import { parseScan } from '@/features/barkley/util/parse-scan'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const WALLET = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'

describe('parseScan', () => {
  it('reads a bare address and a token link as a token', () => {
    expect(parseScan(BONK)).toEqual({ kind: 'token', mint: BONK })
    expect(parseScan(` https://pump.fun/coin/${BONK} `)).toEqual({ kind: 'token', mint: BONK })
  })

  it('reads a Solana Pay link as the recipient wallet', () => {
    expect(parseScan(`solana:${WALLET}`)).toEqual({ kind: 'wallet', owner: WALLET })
    expect(parseScan(`solana:${WALLET}?amount=1&label=Shop`)).toEqual({ kind: 'wallet', owner: WALLET })
  })

  it('reads a Solana Pay link that names a token as that token', () => {
    expect(parseScan(`solana:${WALLET}?amount=1&spl-token=${BONK}`)).toEqual({ kind: 'token', mint: BONK })
  })

  it('ignores a Solana Pay link whose spl-token is not an address', () => {
    expect(parseScan(`solana:${WALLET}?spl-token=bonk`)).toEqual({ kind: 'wallet', owner: WALLET })
  })

  it('says nothing for a word, a stray link or an empty code', () => {
    expect(parseScan('bonk')).toBeNull()
    expect(parseScan('https://example.com/hello')).toBeNull()
    expect(parseScan('   ')).toBeNull()
  })
})
