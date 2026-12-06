/* UTONOMA — datos mock + helpers de formato */

export const FMT = (n: number, dec = 2) =>
  n.toLocaleString("es-MX", { minimumFractionDigits: dec, maximumFractionDigits: dec });

/* Decimales para un movimiento: 2, o los que hagan falta (hasta 7, los de USDC
   en Stellar) para que un monto menor a un centavo no se vea como $0.00. */
export const txnDecimals = (abs: number) =>
  abs === 0 || abs >= 0.01 ? 2 : Math.min(7, 2 - Math.floor(Math.log10(abs)));

export interface Vault {
  id: string; nm: string; bal: number; goal: number; apy: number; color: string;
  locked: boolean; note: string;
}
/** Tipo de movimiento → define color del icono (no solo el icono en sí).
   pos = entrada · vault = abono/retiro de bóveda · swap = intercambio FX ·
   advance = adelanto de liquidez · neutral = salida/gasto. */
export type TxnTint = "pos" | "vault" | "swap" | "advance" | "neutral";

export interface Txn {
  id: number; nm: string; su: string; amt: number; ic: string; pos?: boolean;
  cur?: string; sub?: string | null; tint?: TxnTint;
  /** Campos extra para movimientos on-chain */
  hash?: string; fromAddr?: string; toAddr?: string; blockNumber?: string;
}

export const VAULTS: Vault[] = [
  { id: "emg", nm: "Fondo de emergencia", bal: 35000, goal: 50000, apy: 9.0, color: "var(--accent)", locked: false, note: "Disponible al instante" },
  { id: "jpn", nm: "Viaje a Japón", bal: 18400, goal: 40000, apy: 10.5, color: "var(--accent-2)", locked: true, note: "Bloqueada · 8 meses" },
  { id: "dpt", nm: "Enganche depa", bal: 42000, goal: 300000, apy: 11.2, color: "#5BD6C0", locked: true, note: "Bloqueada · 24 meses" },
];

/* Un ejemplo de cada tipo de movimiento (icono + color propio):
   recibido · abono a bóveda · intercambio · enviado · adelanto · rendimiento. */
export const TXNS: Txn[] = [
  { id: 1, nm: "Dinero recibido", su: "SPEI de Mariana G.", amt: +2500.0, ic: "in", pos: true, tint: "pos" },
  { id: 2, nm: "Abono a bóveda", su: "Fondo de emergencia", amt: -1500.0, ic: "vault", tint: "vault" },
  { id: 3, nm: "Intercambio", su: "MXN → USD", amt: +128.5, cur: "USD", pos: true, ic: "swap", tint: "swap" },
  { id: 4, nm: "Dinero enviado", su: "A Carlos M.", amt: -850.0, ic: "send", tint: "neutral" },
  { id: 5, nm: "Adelanto de liquidez", su: "Sobre tu bóveda", amt: +3200.0, ic: "bolt", pos: true, tint: "advance" },
  { id: 6, nm: "Rendimiento diario", su: "Bóveda · 9% anual", amt: +12.4, ic: "leaf", pos: true, tint: "pos" },
];

export const CARD_TXNS: Txn[] = [
  { id: 1, nm: "Uber", su: "Ciudad de México", amt: -148.0, cur: "MXN", sub: null, ic: "car" },
  { id: 2, nm: "Amazon", su: "Compra internacional", amt: -24.99, cur: "USD", sub: "$428.13 MXN", ic: "bag" },
  { id: 3, nm: "Starbucks", su: "Polanco", amt: -92.0, cur: "MXN", sub: null, ic: "cup" },
  { id: 4, nm: "Booking.com", su: "Reserva · São Paulo", amt: -320.0, cur: "BRL", sub: "$1,113.60 MXN", ic: "bed" },
];

/* ============================================================
   AHORRO A LARGO PLAZO — planes de bóveda / AFORE
   ============================================================ */

export type RiskLevel = "Bajo" | "Medio" | "Alto";

/** Plan de ahorro que define el perfil de una bóveda. */
export interface VaultPlan {
  id: string;
  name: string;
  tagline: string;
  risk: RiskLevel;
  exposure: string;      // a qué está expuesto el ahorro
  apy: number;           // rendimiento esperado anual (único por plan)
  horizon: string;       // horizonte recomendado
  structured: string;    // descripción del producto / beneficio
  color: string;
  emoji: string;
  featured?: boolean;
  riskProfile?: boolean; // true = perfil de riesgo del cuestionario; false/undefined = producto (AFORE)
  blend?: string;        // mezcla de instrumentos soberanos diversificados
  /** Riel que respalda la bóveda (detalle interno, nunca visible al usuario).
     "etherfuse" = bonos soberanos tokenizados vía Etherfuse (requiere KYC). */
  backend?: "etherfuse" | "defi";
  /** Exige verificación de identidad antes de abrir/fondear esta bóveda. */
  kycGated?: boolean;
}

/* Los 4 perfiles de riesgo del MVP (riskProfile: true) + el producto AFORE
   destacado aparte. */
export const VAULT_PLANS: VaultPlan[] = [
  {
    id: "afore",
    name: "Mi Retiro (AFORE)",
    tagline: "Ahorra para tu pensión",
    risk: "Medio",
    exposure: "Deuda soberana global diversificada",
    blend: "Deuda soberana de varios países",
    apy: 10.5,
    horizon: "Para el retiro · acceso a los 65",
    structured: "Aportaciones deducibles de impuestos. Tu pensión, en tus manos, sin las comisiones de una Afore tradicional.",
    color: "var(--accent-2)",
    emoji: "🏦",
    featured: true,
  },
  {
    id: "conservador",
    name: "Conservador",
    tagline: "Protege tu capital",
    risk: "Bajo",
    exposure: "100% deuda soberana de corto plazo",
    blend: "Deuda soberana de corto plazo",
    apy: 8.0,
    horizon: "0 a 3 años",
    structured: "Tu capital protegido con rendimiento estable y predecible. Para metas cercanas.",
    color: "#5BD6C0",
    emoji: "🛡️",
    riskProfile: true,
    // Riel soberano respaldado por Etherfuse (bonos tokenizados). Interno.
    backend: "etherfuse",
    kycGated: true,
  },
  {
    id: "moderado",
    name: "Moderado",
    tagline: "Crece con prudencia",
    risk: "Bajo",
    exposure: "Deuda soberana diversificada por país",
    blend: "Deuda soberana diversificada",
    apy: 9.5,
    horizon: "3 a 7 años",
    structured: "Diversificas entre gobiernos para crecer un poco más, manteniendo bajo el riesgo.",
    color: "#5BD6C0",
    emoji: "🧭",
    riskProfile: true,
  },
  {
    id: "balanceado",
    name: "Balanceado",
    tagline: "Equilibrio seguridad y crecimiento",
    risk: "Medio",
    exposure: "Deuda soberana + algo de renta variable",
    blend: "Deuda soberana + índices",
    apy: 11.5,
    horizon: "7 a 15 años",
    structured: "El equilibrio entre seguridad y crecimiento para tu futuro de mediano plazo.",
    color: "var(--accent)",
    emoji: "📊",
    riskProfile: true,
  },
  {
    id: "crecimiento",
    name: "Crecimiento",
    tagline: "Máximo rendimiento a largo plazo",
    risk: "Alto",
    exposure: "Mayor exposición a renta variable global",
    blend: "Índices globales + tecnología",
    apy: 14.0,
    horizon: "15+ años",
    structured: "Máxima exposición a mercados para horizontes largos. El tiempo trabaja a tu favor.",
    color: "#F5A623",
    emoji: "📈",
    riskProfile: true,
  },
];

export const planById = (id: string): VaultPlan =>
  VAULT_PLANS.find((p) => p.id === id) ?? VAULT_PLANS[0];

/** Proyección de saldo futuro con aportación mensual y rendimiento anual. */
export function projectSavings(current: number, monthly: number, apy: number, years: number): number {
  const r = apy / 100 / 12;
  const n = years * 12;
  const fvCurrent = current * Math.pow(1 + r, n);
  const fvContrib = r > 0 ? monthly * ((Math.pow(1 + r, n) - 1) / r) : monthly * n;
  return fvCurrent + fvContrib;
}

/* ----- Cuestionario de perfil de riesgo ----- */

export interface QuizOption { label: string; sub?: string; score: number }
export interface QuizQuestion { id: string; q: string; emoji: string; options: QuizOption[] }

/** 5 preguntas → puntaje 5–20 que mapea a uno de los 4 perfiles de riesgo. */
export const RISK_QUESTIONS: QuizQuestion[] = [
  {
    id: "age",
    q: "¿Cuántos años tienes?",
    emoji: "🧑",
    options: [
      { label: "18 – 29 años", sub: "Máximo horizonte de crecimiento", score: 4 },
      { label: "30 – 40 años", sub: "Todavía tienes mucho tiempo", score: 3 },
      { label: "41 – 50 años", sub: "Horizonte balanceado", score: 2 },
      { label: "51 años o más", sub: "Priorizo preservar lo acumulado", score: 1 },
    ],
  },
  {
    id: "retirement",
    q: "¿A qué edad te quieres retirar?",
    emoji: "🏖️",
    options: [
      { label: "A los 70 años o después", sub: "Tiempo extra para crecer", score: 4 },
      { label: "A los 65 años", sub: "La edad tradicional", score: 3 },
      { label: "A los 60 años", sub: "Un poco antes", score: 2 },
      { label: "Antes de los 55 años", sub: "Retiro anticipado", score: 1 },
    ],
  },
  {
    id: "tolerance",
    q: "Si tu ahorro bajara 10% en un mes, ¿qué harías?",
    emoji: "🎢",
    options: [
      { label: "Retiraría todo de inmediato", sub: "No tolero ver pérdidas", score: 1 },
      { label: "Me preocuparía, pero esperaría", sub: "Esperaría a que se recupere", score: 2 },
      { label: "Lo dejaría sin tocarlo", sub: "Sé que el mercado se recupera", score: 3 },
      { label: "Aportaría más para aprovechar", sub: "Las caídas son oportunidades", score: 4 },
    ],
  },
  {
    id: "goal",
    q: "¿Qué buscas principalmente?",
    emoji: "🎯",
    options: [
      { label: "Proteger lo que tengo", sub: "Que no pierda valor", score: 1 },
      { label: "Crecer de forma estable", sub: "Sin grandes sobresaltos", score: 2 },
      { label: "Equilibrio riesgo–rendimiento", sub: "Un poco de ambos", score: 3 },
      { label: "El mayor crecimiento posible", sub: "Acepto la volatilidad", score: 4 },
    ],
  },
  {
    id: "emergency",
    q: "¿Tienes un fondo de emergencia?",
    emoji: "🛟",
    options: [
      { label: "Sí, cubro más de 6 meses", sub: "Estoy bien protegido", score: 4 },
      { label: "Sí, cubro 3 a 6 meses", sub: "Tengo un colchón razonable", score: 3 },
      { label: "Algo tengo, menos de 3 meses", sub: "Lo estoy construyendo", score: 2 },
      { label: "No tengo fondo de emergencia", sub: "Prefiero ser conservador", score: 1 },
    ],
  },
];

/** Mapea el puntaje total del cuestionario (5–20) a un perfil de riesgo. */
export function recommendPlan(totalScore: number): VaultPlan {
  if (totalScore <= 8)  return planById("conservador");
  if (totalScore <= 12) return planById("moderado");
  if (totalScore <= 16) return planById("balanceado");
  return planById("crecimiento");
}

/* Persistencia del perfil de riesgo, por cuenta Stellar.
   - localStorage: lectura síncrona rápida (UI), con una clave por cuenta para que
     dos cuentas en el mismo navegador no compartan el perfil.
   - Supabase (via store): fuente del perfil de cada cuenta entre dispositivos.
   Sin sesión (modo de muestra) se usa la clave sin cuenta. */
const RISK_KEY = "seyf_risk_profile";
/** Cuenta de la sesión abierta: al recargar, se lee su perfil antes de que vuelva la sesión. */
const RISK_ACCOUNT_KEY = "seyf_risk_profile_account";
// undefined = aún no se lee de localStorage; null = sin sesión.
let activeAccount: string | null | undefined;
/** Se emite en window cuando cambia la cuenta o llega su perfil desde Supabase. */
export const RISK_PROFILE_EVENT = "seyf:risk-profile";

function notifyRiskProfile() {
  if (typeof window === "undefined") return;
  try { window.dispatchEvent(new Event(RISK_PROFILE_EVENT)); } catch {}
}

function lsGet(key: string): string | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function lsSet(key: string, value: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {}
}

function riskKey(account: string | null): string {
  return account ? `${RISK_KEY}:${account}` : RISK_KEY;
}

function currentAccount(): string | null {
  if (activeAccount === undefined) activeAccount = lsGet(RISK_ACCOUNT_KEY);
  return activeAccount;
}

/** Fija la cuenta cuyo perfil se lee y guarda; null al cerrar sesión. */
export function setRiskProfileAccount(address: string | null) {
  activeAccount = address;
  lsSet(RISK_ACCOUNT_KEY, address);
  notifyRiskProfile();
}

export function saveRiskProfile(planId: string, address?: string) {
  lsSet(riskKey(address ?? currentAccount()), planId);
  if (address) {
    // Fire-and-forget: no bloquea la UI.
    import("@/lib/store").then(({ store }) => void store.setRiskProfile(address, planId));
  }
}

export function loadRiskProfile(): string | null {
  return lsGet(riskKey(currentAccount()));
}

/**
 * Abre la cuenta y trae su perfil. Lo guardado en Supabase para esa cuenta manda
 * sobre lo del navegador; si no hay nada remoto, queda lo local de esa misma cuenta.
 */
export async function syncRiskProfile(address: string): Promise<string | null> {
  setRiskProfileAccount(address);
  const { store } = await import("@/lib/store");
  const remote = await store.getRiskProfile(address);
  if (remote) {
    lsSet(riskKey(address), remote);
    notifyRiskProfile();
  }
  return remote ?? lsGet(riskKey(address));
}

