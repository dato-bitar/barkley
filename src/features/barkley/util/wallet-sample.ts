import { address, type Address } from '@solana/kit'

/**
 * The wallet behind "Try a sample wallet": **Marinade Finance's DAO Treasury**.
 *
 * Why a sample at all: the Solana Mobile Fake Wallet the jury connects is empty, and anyone
 * reviewing the app without a funded wallet would otherwise only see "Nothing to sniff here".
 *
 * Why this wallet:
 * - It is a **public protocol treasury, not a person.** Marinade labels it "DAO Treasury" itself on
 *   https://help.marinade.finance/en/articles/12046462-the-mnde-token ("DAO Treasury:
 *   B56RWQGf9RFw7t8gxPzrRvk5VRmB5DoF94aLoJ25YtvG"). Showing someone's private holdings as a demo
 *   would be exactly the stalking tool FRONTEND-PLAN §4.7 rules out.
 * - It shows **all three groups of the screen at once.** Verified 10.12.2026 with
 *   `getTokenAccountsByOwner` on mainnet (13 mints with a balance, ~12 KB, ~260 ms) and with
 *   `POST /v1/tokens` on our proxy: mSOL (Low, 88) and MNDE (Low, 94) as the treasury's own tokens,
 *   three High risk memecoins (100x/catch that 44, TRT 44, ASX 44) that were airdropped to it, and
 *   eight mints with no CoinGecko data at all, which fill "Barkley doesn't know these".
 * - It stays **small enough to be quick**: 13 token accounts instead of the 600–4200 of an exchange
 *   hot wallet, whose jsonParsed answer runs into megabytes on a phone.
 */
export const SAMPLE_WALLET: Address = address('B56RWQGf9RFw7t8gxPzrRvk5VRmB5DoF94aLoJ25YtvG')
