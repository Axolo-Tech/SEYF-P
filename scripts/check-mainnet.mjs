#!/usr/bin/env node
/**
 * check-mainnet — verifica la configuración de mainnet de `/app` y `/retiro`:
 * red, Pollar, SEP-10, sponsor, USDC, vault USDC de DeFindex y contrato del adelanto.
 *
 * Siempre revisa contra mainnet: si el entorno apunta a testnet (o no declara
 * red, que para la app es lo mismo), falla. No toca la red ni imprime secretos.
 *
 * Carga `.env.local` y `.env` si existen (process.env real siempre gana), igual
 * que hace Next para variables de build.
 *
 * Salida: 0 si no hay errores, 1 si la red no es mainnet, falta algo requerido
 * o hay un valor de testnet.
 */

import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// --- carga mínima de .env (sin dependencias) --------------------------------
function loadEnvFile(name) {
  const path = resolve(ROOT, name)
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i)
    if (!m) continue
    const key = m[1]
    if (key in process.env) continue // process.env real gana
    let val = m[2].trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    process.env[key] = val
  }
}
loadEnvFile('.env.local')
loadEnvFile('.env')

// --- helpers ----------------------------------------------------------------
const env = (k) => (process.env[k] ?? '').trim()
const isG = (v) => /^G[A-Z2-7]{55}$/.test(v) // ed25519 public (issuer)
const isS = (v) => /^S[A-Z2-7]{55}$/.test(v) // ed25519 secret seed
const isC = (v) => /^C[A-Z2-7]{55}$/.test(v) // contract id (vault/SAC)

// Mismo orden y mismo `??` que src/lib/seyf/stellar-wallet-network.ts: una variable
// vacía también cuenta y deja la app en testnet.
const NETWORK_KEYS = [
  'NEXT_PUBLIC_POLLAR_STELLAR_NETWORK',
  'NEXT_PUBLIC_ACCESLY_NETWORK',
  'NEXT_PUBLIC_STELLAR_NETWORK',
]
const NETWORK =
  NETWORK_KEYS.map((k) => process.env[k]).find((v) => v !== undefined) === 'mainnet' ? 'mainnet' : 'testnet'

// Valores de TESTNET conocidos: si aparecen con la red en mainnet, es un bug.
const TESTNET_LEAKS = {
  STELLAR_USDC_ISSUER: [
    'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
    'GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56',
  ],
  NEXT_PUBLIC_STELLAR_USDC_ISSUER: [
    'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
    'GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56',
  ],
  NEXT_PUBLIC_DEFINDEX_VAULT_USDC: ['CBMVK2JK6NTOT2O4HNQAIQFJY232BHKGLIMXDVQVHIIZKDACXDFZDWHN'],
  NEXT_PUBLIC_DEFINDEX_VAULT_ADDRESS: ['CBMVK2JK6NTOT2O4HNQAIQFJY232BHKGLIMXDVQVHIIZKDACXDFZDWHN'],
  NEXT_PUBLIC_DEFINDEX_VAULT_XLM: ['CCLV4H7WTLJQ7ATLHBBQV2WW3OINF3FOY5XZ7VPHZO7NH3D2ZS4GFSF6'],
  NEXT_PUBLIC_DEFINDEX_VAULT_CETES: ['CBIS5TEMTNNOTBE3WXPQUAGUEDYZZVIWAKTXEQCOUJ34OJJ3FJ5NLF2P'],
  NEXT_PUBLIC_STELLAR_ADVANCE_CONTRACT: ['CASAU3YCJQYXAVKNUTSHTH5F2DJVES7BM3QOVN4RD2NVAVLD2DRUM7ZI'],
}

/** USDC de Circle en mainnet (default del código si no hay override). */
const USDC_ISSUER_MAINNET = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN'

const errors = []
const warnings = []
const oks = []

function need(key, { label, validate, hint } = {}) {
  const v = env(key)
  const name = label || key
  if (!v) {
    errors.push(`${key} — falta (${name})${hint ? ` · ${hint}` : ''}`)
    return
  }
  if (validate && !validate(v)) {
    errors.push(`${key} — formato inválido (${name})${hint ? ` · ${hint}` : ''}`)
    return
  }
  if ((TESTNET_LEAKS[key] || []).includes(v)) {
    errors.push(`${key} — es un valor de TESTNET con la red en mainnet (${name}). Cámbialo por el de producción.`)
    return
  }
  oks.push(`${key} ✓`)
}

function want(key, { label, validate, hint } = {}) {
  const v = env(key)
  const name = label || key
  if (!v) {
    warnings.push(`${key} — recomendado pero ausente (${name})${hint ? ` · ${hint}` : ''}`)
    return
  }
  if (validate && !validate(v)) {
    warnings.push(`${key} — formato sospechoso (${name})`)
    return
  }
  if ((TESTNET_LEAKS[key] || []).includes(v)) {
    errors.push(`${key} — es un valor de TESTNET con la red en mainnet (${name}).`)
    return
  }
  oks.push(`${key} ✓`)
}

/** Override opcional del emisor USDC: si viene, que sea el de Circle. */
function usdcOverride(key) {
  const v = env(key)
  if (!v) return
  if (!isG(v)) return errors.push(`${key} — formato inválido (emisor USDC)`)
  if ((TESTNET_LEAKS[key] || []).includes(v)) {
    return errors.push(`${key} — es el USDC de TESTNET con la red en mainnet. Quítalo: el default es el de Circle.`)
  }
  if (v !== USDC_ISSUER_MAINNET) {
    return warnings.push(`${key} — no es el USDC de Circle (${USDC_ISSUER_MAINNET}).`)
  }
  oks.push(`${key} ✓`)
}

/** Variable opcional: solo se revisa si viene. */
function optional(key, opts) {
  if (env(key)) need(key, opts)
}

/** Vale lo mismo que acepta `assertSponsorAllowed`: cuentas G… o `*` (cualquiera). */
function sponsorAllowlist() {
  const key = 'SEYF_BETA_ALLOWLIST'
  const accounts = env(key).split(',').map((a) => a.trim()).filter(Boolean)
  const hasRateLimit = Boolean(env('SUPABASE_URL') && env('SUPABASE_SERVICE_ROLE_KEY'))
  const open = accounts.includes('*')

  if (!accounts.length) {
    errors.push(`${key} — falta (cuentas G… separadas por comas, o "*") · sin ella el sponsor no patrocina a nadie en mainnet`)
  } else if (!accounts.every((a) => a === '*' || isG(a))) {
    errors.push(`${key} — formato inválido: solo cuentas G… separadas por comas, o "*"`)
  } else if (open) {
    warnings.push(`${key} — vale "*": el sponsor paga por cualquier cuenta. Vigila su saldo.`)
  } else {
    oks.push(`${key} ✓`)
  }

  // Sin Supabase, `bumpRateLimitBucket` no cuenta nada y el rate limit no frena a nadie.
  if (hasRateLimit) oks.push('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY ✓')
  else {
    const msg = 'SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY — faltan: sin ellas no hay rate limit'
    if (open) errors.push(`${msg} y el sponsor está abierto a cualquier cuenta.`)
    else warnings.push(`${msg} en las rutas del sponsor.`)
  }
}

// --- reglas -----------------------------------------------------------------
function run() {
  // Red: todas las que existan deben decir exactamente "mainnet".
  for (const key of NETWORK_KEYS) {
    const v = process.env[key]
    if (v === undefined || v === 'mainnet') continue
    errors.push(`${key} — vale "${v}"; debe ser "mainnet"${v ? '' : ' o no existir (vacía equivale a testnet)'}.`)
  }
  if (process.env.NEXT_PUBLIC_STELLAR_NETWORK === undefined) {
    const msg = 'NEXT_PUBLIC_STELLAR_NETWORK — falta'
    if (NETWORK === 'mainnet') warnings.push(`${msg} (los enlaces al explorador y el keeper solo leen esta)`)
    else errors.push(`${msg}: sin red declarada la app usa testnet.`)
  }

  // Wallet embebida (Pollar). Su app de mainnet va con el patrocinio de Pollar apagado.
  if (env('NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY') || env('NEXT_PUBLIC_POLLAR_API_KEY')) {
    oks.push('NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY / NEXT_PUBLIC_POLLAR_API_KEY ✓')
  } else {
    errors.push('NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY o NEXT_PUBLIC_POLLAR_API_KEY — falta (API key de la app Pollar de mainnet)')
  }

  // Sesión SEP-10
  need('SEP10_SERVER_SECRET', { label: 'llave que firma challenges SEP-10', validate: isS })
  need('SEYF_AUTH_JWT_SECRET', { label: 'secreto del JWT de sesión', validate: (v) => v.length >= 32, hint: 'mínimo 32 chars' })
  if (env('SEP10_HOME_DOMAIN') || env('NEXT_PUBLIC_SITE_URL')) oks.push('SEP10_HOME_DOMAIN ✓')
  else errors.push('SEP10_HOME_DOMAIN — falta (home domain del challenge; o NEXT_PUBLIC_SITE_URL)')

  // Sponsor (reservas + fee-bump), restringido a la beta
  need('STELLAR_SPONSOR_SECRET', { label: 'llave patrocinadora (fondéala con XLM real)', validate: isS })
  sponsorAllowlist()
  want('STELLAR_SPONSOR_MAX_FEE', { label: 'tope de fee de inclusión por operación (stroops)', validate: (v) => /^\d+$/.test(v) })
  want('STELLAR_SPONSOR_MAX_RESOURCE_FEE', { label: 'tope del resourceFee Soroban (stroops; default 5000000 = 0.5 XLM)', validate: (v) => /^\d+$/.test(v) })

  // USDC: el default del código es Circle; los overrides son opcionales
  usdcOverride('STELLAR_USDC_ISSUER')
  usdcOverride('NEXT_PUBLIC_STELLAR_USDC_ISSUER')
  if (env('SOROSWAP_API_KEY') && !env('STELLAR_USDC_ISSUER')) {
    warnings.push('STELLAR_USDC_ISSUER — falta: Soroswap lo exige en mainnet y, sin él, los cambios caen al DEX de Stellar.')
  }

  // Vault USDC de DeFindex: el código acepta cualquiera de los dos nombres.
  if (env('NEXT_PUBLIC_DEFINDEX_VAULT_USDC') || !env('NEXT_PUBLIC_DEFINDEX_VAULT_ADDRESS')) {
    need('NEXT_PUBLIC_DEFINDEX_VAULT_USDC', { label: 'vault USDC mainnet', validate: isC })
  }
  optional('NEXT_PUBLIC_DEFINDEX_VAULT_ADDRESS', { label: 'vault USDC mainnet (nombre alterno)', validate: isC })
  optional('NEXT_PUBLIC_DEFINDEX_VAULT_XLM', { label: 'vault XLM', validate: isC })
  optional('NEXT_PUBLIC_DEFINDEX_VAULT_CETES', { label: 'vault CETES', validate: isC })
  want('DEFINDEX_API_KEY', { label: 'API de DeFindex: abonos y retiros desde /app' })
  const vUsdc = env('NEXT_PUBLIC_DEFINDEX_VAULT_USDC')
  const vAddr = env('NEXT_PUBLIC_DEFINDEX_VAULT_ADDRESS')
  if (vUsdc && vAddr && vUsdc !== vAddr) {
    errors.push('NEXT_PUBLIC_DEFINDEX_VAULT_USDC y NEXT_PUBLIC_DEFINDEX_VAULT_ADDRESS — apuntan a vaults distintos.')
  }

  // Contrato del adelanto (seyf_advance)
  need('NEXT_PUBLIC_STELLAR_ADVANCE_CONTRACT', { label: 'contrato seyf_advance en mainnet', validate: isC })

  // Interruptores que no deben quedar encendidos en producción
  if (env('SEYF_DB_AUTH_MODE').toLowerCase() === 'audit') {
    errors.push('SEYF_DB_AUTH_MODE — vale "audit": /api/db/* dejaría pasar accesos ajenos. Usa "enforce".')
  }
  if (env('SEYF_LEGACY_RAILS_ENABLED') === 'true') {
    errors.push('SEYF_LEGACY_RAILS_ENABLED — vale "true": abre rutas heredadas sin sesión (src/proxy.ts).')
  }
  if (env('SEYF_DEMO') === '1') {
    errors.push('SEYF_DEMO — vale "1": la app compila con una sesión y saldos falsos.')
  }

  for (const key of ['NEXT_PUBLIC_HORIZON_URL', 'NEXT_PUBLIC_SOROBAN_RPC_URL']) {
    if (/testnet|futurenet/i.test(env(key))) errors.push(`${key} — apunta a una red de pruebas.`)
  }

  // Endpoints — opcionales (hay defaults en la lista oficial de proveedores)
  want('NEXT_PUBLIC_SOROBAN_RPC_URL', {
    label: 'Soroban RPC de producción',
    hint: 'default https://mainnet.sorobanrpc.com; respaldo https://soroban-rpc.mainnet.stellar.gateway.fm',
  })
  want('NEXT_PUBLIC_HORIZON_URL', { label: 'Horizon de producción', hint: 'default https://horizon.stellar.org' })
}

// --- salida -----------------------------------------------------------------
const B = '\x1b[1m', R = '\x1b[31m', Y = '\x1b[33m', G = '\x1b[32m', D = '\x1b[2m', X = '\x1b[0m'

console.log(`\n${B}SEYF · configuración de mainnet${X}`)
console.log(`${D}red que usaría la app: ${X}${B}${NETWORK}${X}\n`)

run()

if (oks.length) {
  console.log(`${G}${B}OK (${oks.length})${X}`)
  for (const o of oks) console.log(`  ${G}✓${X} ${o.replace(' ✓', '')}`)
  console.log('')
}
if (warnings.length) {
  console.log(`${Y}${B}Avisos (${warnings.length})${X}`)
  for (const w of warnings) console.log(`  ${Y}⚠${X}  ${w}`)
  console.log('')
}
if (errors.length) {
  console.log(`${R}${B}Bloqueantes (${errors.length})${X}`)
  for (const e of errors) console.log(`  ${R}✗${X}  ${e}`)
  console.log('')
}

if (errors.length) {
  console.log(`${R}${B}No listo para mainnet: resuelve los ${errors.length} bloqueante(s).${X}\n`)
  process.exit(1)
}
console.log(`${G}${B}Listo para mainnet.${X}${warnings.length ? ` ${Y}(revisa los ${warnings.length} aviso(s))${X}` : ''}\n`)
process.exit(0)
