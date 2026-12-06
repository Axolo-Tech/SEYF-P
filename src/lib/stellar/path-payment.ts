import 'server-only'
import {
  Asset,
  BASE_FEE,
  Horizon,
  NotFoundError,
  Operation,
  StrKey,
  TransactionBuilder,
} from '@stellar/stellar-sdk'
import { horizonUrl, stellarNetworkPassphrase } from '@/lib/stellar/network'
import { toStroops } from '@/lib/sdex/assets'
import { usdcAsset } from '@/lib/stellar/usdc'

export type SdexSwapCode = 'XLM' | 'USDC'

export type SdexPathQuote = {
  _provider: 'sdex'
  from: SdexSwapCode
  to: SdexSwapCode
  amountIn: string
  amountOut: string
  sendAsset: 'native' | { code: string; issuer: string }
  destAsset: 'native' | { code: string; issuer: string }
  path: Array<'native' | { code: string; issuer: string }>
  slippageBps: number
}

function networkConfig() {
  return { passphrase: stellarNetworkPassphrase(), horizonUrl: horizonUrl() }
}

function horizonServer() {
  return new Horizon.Server(networkConfig().horizonUrl)
}

function assetFromHorizon(
  rec: { asset_type: string; asset_code?: string; asset_issuer?: string },
): Asset {
  if (rec.asset_type === 'native') return Asset.native()
  if (!rec.asset_code || !rec.asset_issuer) throw new Error('Activo de ruta inválido')
  return new Asset(rec.asset_code, rec.asset_issuer)
}

function serializeAsset(asset: Asset): SdexPathQuote['sendAsset'] {
  if (asset.isNative()) return 'native'
  const issuer = asset.getIssuer()
  if (!issuer) throw new Error(`El activo ${asset.getCode()} no tiene emisor.`)
  return { code: asset.getCode(), issuer }
}

function deserializeAsset(a: SdexPathQuote['sendAsset']): Asset {
  if (a === 'native') return Asset.native()
  return new Asset(a.code, a.issuer)
}

/** Horizon strictSendPaths devuelve `destination_amount` como string en unidades
 *  humanas (ej. "516.8000000" = 516.8 XLM). Solo parseamos el número. */
export function horizonAmountToHuman(raw: string | number): number {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return 0
  return n
}

function destMinHuman(amountOut: string, slippageBps: number): string {
  const human = horizonAmountToHuman(amountOut)
  if (human <= 0) return '0.0000001'
  const min = human * (1 - slippageBps / 10_000)
  return Math.max(min, 0.0000001).toFixed(7)
}

export function isSdexSwapPair(from: string, to: string): boolean {
  const f = from.toUpperCase()
  const t = to.toUpperCase()
  return (f === 'XLM' && t === 'USDC') || (f === 'USDC' && t === 'XLM')
}


function horizonPathError(e: unknown, amountHuman: number): Error {
  const err = e as { response?: { data?: { detail?: string; title?: string } }; message?: string }
  const detail = err.response?.data?.detail ?? err.response?.data?.title ?? err.message ?? ''
  if (/bad request/i.test(detail)) {
    if (amountHuman >= 50_000) {
      return new Error('El monto supera la liquidez disponible en el SDEX. Prueba con menos XLM/USDC.')
    }
    return new Error('Monto inválido para el SDEX. Usa al menos 0.0000001 y menos de 50,000.')
  }
  if (detail) return new Error(detail)
  return e instanceof Error ? e : new Error('No se pudo consultar rutas en Horizon')
}

async function fetchBestPath(
  from: SdexSwapCode,
  to: SdexSwapCode,
  amountHuman: number,
) {
  const server = horizonServer()
  const sendAsset = from === 'XLM' ? Asset.native() : usdcAsset()
  const destAsset = to === 'XLM' ? Asset.native() : usdcAsset()
  // Horizon strictSendPaths espera el monto en unidades humanas (ej. "500.0000000"), NO en stroops.
  const amount = amountHuman.toFixed(7)
  if (amountHuman <= 0) {
    throw new Error('El monto es demasiado pequeño para cotizar en el SDEX.')
  }

  let paths: { records?: Array<{ destination_amount: string; path?: Array<{ asset_type: string; asset_code?: string; asset_issuer?: string }> }> }
  try {
    paths = await server.strictSendPaths(sendAsset, amount, [destAsset]).call() as typeof paths
  } catch (e) {
    throw horizonPathError(e, amountHuman)
  }

  const best = paths.records?.[0]
  if (!best?.destination_amount) {
    throw new Error('No hay ruta SDEX para este par. Prueba con un monto menor.')
  }
  const path = (best.path ?? []).map((p) => serializeAsset(assetFromHorizon(p)))
  return { best, path, sendAsset, destAsset }
}

/** Cotiza XLM↔USDC vía SDEX (Horizon path payment). */
export async function quoteSdexPathPayment(
  from: SdexSwapCode,
  to: SdexSwapCode,
  amountHuman: number,
  slippageBps = 50,
): Promise<{ quote: SdexPathQuote; amountOut: number }> {
  const { best, path } = await fetchBestPath(from, to, amountHuman)

  const quote: SdexPathQuote = {
    _provider: 'sdex',
    from,
    to,
    amountIn: toStroops(amountHuman),
    amountOut: best.destination_amount,
    sendAsset: serializeAsset(from === 'XLM' ? Asset.native() : usdcAsset()),
    destAsset: serializeAsset(to === 'XLM' ? Asset.native() : usdcAsset()),
    path,
    slippageBps,
  }

  return { quote, amountOut: horizonAmountToHuman(best.destination_amount) }
}

export async function hasUsdcTrustline(publicKey: string): Promise<boolean> {
  const server = horizonServer()
  try {
    const account = await server.loadAccount(publicKey)
    const usdc = usdcAsset()
    const wantIssuer = (usdc.getIssuer() ?? '').toUpperCase()
    return account.balances.some(
      (b) =>
        'asset_code' in b &&
        'asset_issuer' in b &&
        String(b.asset_code).toUpperCase() === 'USDC' &&
        String(b.asset_issuer).toUpperCase() === wantIssuer,
    )
  } catch {
    return false
  }
}

/** Construye XDR sin firmar; re-cotiza la ruta al instante del build. */
export async function buildSdexPathPaymentXdr(
  publicKey: string,
  quote: SdexPathQuote,
): Promise<string> {
  const { passphrase } = networkConfig()
  const server = horizonServer()
  const account = await server.loadAccount(publicKey)

  const amountHuman = Number(quote.amountIn) / 1e7
  const { path } = await fetchBestPath(quote.from, quote.to, amountHuman)

  const sendAsset = deserializeAsset(quote.sendAsset)
  const destAsset = deserializeAsset(quote.destAsset)
  const sendAmountFixed = amountHuman.toFixed(7)
  const destMin = destMinHuman(quote.amountOut, quote.slippageBps)

  const opCount = quote.to === 'USDC' && !(await hasUsdcTrustline(publicKey)) ? 2 : 1
  const fee = String(Number(BASE_FEE) * Math.max(opCount, 1))

  let builder = new TransactionBuilder(account, {
    fee,
    networkPassphrase: passphrase,
  })

  if (quote.to === 'USDC' && !(await hasUsdcTrustline(publicKey))) {
    builder = builder.addOperation(Operation.changeTrust({ asset: usdcAsset() }))
  }

  const tx = builder
    .addOperation(
      Operation.pathPaymentStrictSend({
        sendAsset,
        sendAmount: sendAmountFixed,
        destination: publicKey,
        destAsset,
        destMin,
        path: path.map(deserializeAsset),
      }),
    )
    .setTimeout(120)
    .build()

  return tx.toXDR()
}

export type SeyfPayAsset = 'XLM' | 'USDC'

/**
 * XDR sin firmar para un pago Stellar entre cuentas SEYF (riel Stellar, firma Pollar).
 * - XLM a una cuenta que aún no existe → usa `createAccount` (la crea y fondea).
 * - XLM a cuenta existente o USDC → usa `payment` (USDC exige trustline en el destino).
 */
export async function buildStellarPaymentXdr(params: {
  from: string
  to: string
  asset: SeyfPayAsset
  amount: string
}): Promise<string> {
  const { from, to, asset } = params
  if (!StrKey.isValidEd25519PublicKey(from)) throw new Error('Dirección de origen inválida.')
  if (!StrKey.isValidEd25519PublicKey(to)) throw new Error('Dirección Stellar de destino inválida.')
  if (from === to) throw new Error('El destino no puede ser tu propia cuenta.')

  const amt = Number(params.amount)
  if (!Number.isFinite(amt) || amt <= 0) throw new Error('Monto inválido.')
  const sendAmount = amt.toFixed(7)

  const { passphrase } = networkConfig()
  const server = horizonServer()
  const account = await server.loadAccount(from)
  const stellarAsset = asset === 'USDC' ? usdcAsset() : Asset.native()

  // ¿La cuenta destino ya existe on-chain?
  let destExists = true
  try {
    await server.loadAccount(to)
  } catch (e) {
    const status = (e as { response?: { status?: number } })?.response?.status
    if (e instanceof NotFoundError || status === 404) destExists = false
    else throw e
  }

  const builder = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase })

  if (!destExists) {
    if (asset !== 'XLM') {
      throw new Error('Esa cuenta SEYF aún no existe on-chain; envíale XLM primero para activarla.')
    }
    builder.addOperation(Operation.createAccount({ destination: to, startingBalance: sendAmount }))
  } else {
    builder.addOperation(Operation.payment({ destination: to, asset: stellarAsset, amount: sendAmount }))
  }

  const tx = builder.setTimeout(120).build()
  return tx.toXDR()
}

function horizonSubmitError(e: unknown): string {
  const err = e as {
    response?: { data?: { extras?: { result_codes?: { transaction?: string; operations?: string[] } } } }
    message?: string
  }
  const codes = err.response?.data?.extras?.result_codes
  const tx = codes?.transaction
  const op = codes?.operations?.join(', ')
  if (tx || op) {
    const map: Record<string, string> = {
      op_under_dest_min: 'El precio cambió demasiado rápido. Intenta de nuevo con un monto menor.',
      op_underfunded: 'Saldo insuficiente para completar el cambio.',
      op_no_trust: 'Tu cuenta no tiene trustline para USDC. Intenta de nuevo.',
      tx_insufficient_fee: 'Comisión de red insuficiente. Intenta de nuevo.',
    }
    const key = op?.split(', ')[0] ?? tx ?? ''
    if (map[key]) return map[key]
    return `Stellar rechazó la transacción (${[tx, op].filter(Boolean).join(' / ')}).`
  }
  return e instanceof Error ? e.message : 'No se pudo enviar la transacción'
}

/** Envía un XDR firmado a Horizon (transacciones clásicas / SDEX). */
export async function submitSignedStellarXdr(signedXdr: string): Promise<string> {
  const { passphrase } = networkConfig()
  const server = horizonServer()
  const tx = TransactionBuilder.fromXDR(signedXdr, passphrase)
  try {
    const result = await server.submitTransaction(tx)
    return result.hash
  } catch (e) {
    throw new Error(horizonSubmitError(e))
  }
}

export function isSdexQuote(quote: Record<string, unknown>): quote is SdexPathQuote & Record<string, unknown> {
  return quote._provider === 'sdex'
}
