import { getSupabase } from "./server";

// Funciones de datos (server-side). Devuelven formas listas para el cliente.
// Cada escritura asegura primero que exista el perfil (FK).

export interface ProfileInput {
  wallet: string;
  embedded?: string | null;
  email?: string | null;
  did?: string | null;
  riskProfile?: string | null;
  fullName?: string | null;
  phone?: string | null;
}

export interface ProfileRow {
  wallet_address: string;
  embedded_wallet_address: string | null;
  email: string | null;
  privy_did: string | null;
  risk_profile: string | null;
  full_name: string | null;
  phone: string | null;
}

export async function getProfile(wallet: string): Promise<ProfileRow | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb
    .from("profiles")
    .select("wallet_address, embedded_wallet_address, email, privy_did, risk_profile, full_name, phone")
    .eq("wallet_address", wallet)
    .maybeSingle();
  return (data as ProfileRow) ?? null;
}

export async function upsertProfile(p: ProfileInput) {
  const sb = getSupabase();
  if (!sb) return;
  // Solo incluye campos explícitamente pasados para no sobreescribir con null.
  const patch: Record<string, unknown> = {
    wallet_address: p.wallet,
    updated_at: new Date().toISOString(),
  };
  if (p.embedded !== undefined) patch.embedded_wallet_address = p.embedded ?? null;
  if (p.email !== undefined) patch.email = p.email ?? null;
  if (p.did !== undefined) patch.privy_did = p.did ?? null;
  if (p.riskProfile !== undefined) patch.risk_profile = p.riskProfile ?? null;
  if (p.fullName !== undefined) patch.full_name = p.fullName ?? null;
  if (p.phone !== undefined) patch.phone = p.phone ?? null;

  await sb.from("profiles").upsert(patch, { onConflict: "wallet_address" });
}

async function ensureProfile(wallet: string) {
  const sb = getSupabase();
  if (!sb) return;
  await sb
    .from("profiles")
    .upsert({ wallet_address: wallet }, { onConflict: "wallet_address", ignoreDuplicates: true });
}

// ---------- Cuentas bancarias (retiro) ----------
export interface BankRow {
  id: string;
  tag: string;
  clabe: string;
  recipient_legal_name: string;
}

export async function listBanks(wallet: string): Promise<BankRow[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb
    .from("bank_accounts")
    .select("id, tag, clabe, recipient_legal_name")
    .eq("wallet_address", wallet)
    .order("created_at", { ascending: true });
  return (data as BankRow[]) ?? [];
}

export async function removeBank(wallet: string, id: string) {
  const sb = getSupabase();
  if (!sb) return;
  await sb.from("bank_accounts").delete().eq("wallet_address", wallet).eq("id", id);
}

// ---------- Bóvedas ----------
export interface VaultRow {
  id: string;
  nm: string;
  goal: number;
  bal: number;
  apy: number;
  color: string;
  createdAt: number;
  /** Riel Stellar: plan DeFindex (conservador→CETES, moderado→USDC, balanceado→XLM). */
  planId?: string;
  /** Riel Stellar: id corto de estrategia (cetes | usdc | xlm). */
  strategyId?: string;
  /** Último guardado del saldo: ancla del "money timer" al recargar. */
  updatedAt?: number;
}

export async function listVaults(wallet: string): Promise<VaultRow[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb
    .from("vaults")
    .select("id, name, goal, balance, apy, color, created_at, plan_id, strategy_id, updated_at")
    .eq("wallet_address", wallet)
    .order("created_at", { ascending: true });
  return (
    (data ?? []).map((v) => ({
      id: v.id,
      nm: v.name,
      goal: Number(v.goal),
      bal: Number(v.balance),
      apy: Number(v.apy),
      color: v.color,
      createdAt: new Date(v.created_at).getTime(),
      planId: v.plan_id ?? undefined,
      strategyId: v.strategy_id ?? undefined,
      updatedAt: v.updated_at ? new Date(v.updated_at).getTime() : undefined,
    })) ?? []
  );
}

export async function upsertVault(wallet: string, v: VaultRow) {
  const sb = getSupabase();
  if (!sb) return;
  await ensureProfile(wallet);
  const updatedAt =
    v.updatedAt != null && Number.isFinite(v.updatedAt)
      ? new Date(v.updatedAt).toISOString()
      : new Date().toISOString();
  await sb.from("vaults").upsert(
    {
      id: v.id,
      wallet_address: wallet,
      name: v.nm,
      goal: v.goal,
      balance: v.bal,
      apy: v.apy,
      color: v.color,
      plan_id: v.planId ?? null,
      strategy_id: v.strategyId ?? null,
      updated_at: updatedAt,
    },
    { onConflict: "id" },
  );
}

export async function deleteVault(wallet: string, id: string) {
  const sb = getSupabase();
  if (!sb) return;
  await sb.from("vaults").delete().eq("wallet_address", wallet).eq("id", id);
}

// ---------- KYC (estado de verificación Etherfuse) ----------
export interface KycStateRow {
  customer_id: string;
  wallet_public_key: string;
  status: string;
  approved_at: string | null;
  current_rejection_reason: string | null;
  last_event_id: string | null;
  updated_at: string;
}

const KYC_COLS =
  "customer_id, wallet_public_key, status, approved_at, current_rejection_reason, last_event_id, updated_at";

export async function getKycState(
  customerId: string,
  walletPublicKey: string,
): Promise<KycStateRow | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb
    .from("kyc_state")
    .select(KYC_COLS)
    .eq("customer_id", customerId)
    .eq("wallet_public_key", walletPublicKey)
    .maybeSingle();
  return (data as KycStateRow) ?? null;
}

export async function upsertKycState(row: KycStateRow) {
  const sb = getSupabase();
  if (!sb) return;
  await sb.from("kyc_state").upsert(row, { onConflict: "customer_id,wallet_public_key" });
}

export async function listKycStates(limit = 200): Promise<KycStateRow[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb
    .from("kyc_state")
    .select(KYC_COLS)
    .order("updated_at", { ascending: false })
    .limit(limit);
  return (data as KycStateRow[]) ?? [];
}

// ---------- Sesión de onboarding Etherfuse (wallet Stellar → customer) ----------
export interface OnboardingSessionRow {
  wallet_public_key: string;
  customer_id: string;
  bank_account_id: string;
  updated_at: string;
}

export async function getOnboardingSession(
  walletPublicKey: string,
): Promise<OnboardingSessionRow | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb
    .from("onboarding_sessions")
    .select("wallet_public_key, customer_id, bank_account_id, updated_at")
    .eq("wallet_public_key", walletPublicKey)
    .maybeSingle();
  return (data as OnboardingSessionRow) ?? null;
}

export async function upsertOnboardingSession(row: {
  walletPublicKey: string;
  customerId: string;
  bankAccountId: string;
}) {
  const sb = getSupabase();
  if (!sb) return;
  await sb.from("onboarding_sessions").upsert(
    {
      wallet_public_key: row.walletPublicKey,
      customer_id: row.customerId,
      bank_account_id: row.bankAccountId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "wallet_public_key" },
  );
}

export async function deleteOnboardingSession(walletPublicKey: string) {
  const sb = getSupabase();
  if (!sb) return;
  await sb.from("onboarding_sessions").delete().eq("wallet_public_key", walletPublicKey);
}

// ---------- Acuerdos del KYC ----------
export async function getKycAgreements(
  customerId: string,
  walletPublicKey: string,
): Promise<{ accepted: boolean; acceptedAt: string | null } | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb
    .from("kyc_agreements")
    .select("accepted, accepted_at")
    .eq("customer_id", customerId)
    .eq("wallet_public_key", walletPublicKey)
    .maybeSingle();
  if (!data) return null;
  return { accepted: Boolean(data.accepted), acceptedAt: data.accepted_at ?? null };
}

export async function upsertKycAgreementsAccepted(params: {
  customerId: string;
  walletPublicKey: string;
  acceptedAt?: string | null;
}) {
  const sb = getSupabase();
  if (!sb) return;
  const now = new Date().toISOString();
  await sb.from("kyc_agreements").upsert(
    {
      customer_id: params.customerId,
      wallet_public_key: params.walletPublicKey,
      accepted: true,
      accepted_at: params.acceptedAt ?? now,
      updated_at: now,
    },
    { onConflict: "customer_id,wallet_public_key" },
  );
}

// ---------- Bono de bienvenida ----------
export async function setBonusClaimed(wallet: string, amount: number, txId?: string) {
  const sb = getSupabase();
  if (!sb) return;
  await ensureProfile(wallet);
  await sb
    .from("bonus_claims")
    .upsert({ wallet_address: wallet, amount, tx_id: txId ?? null }, { onConflict: "wallet_address" });
}

// ---------- Conversiones de divisas (FX vía Bitso) ----------
export interface ConversionRow {
  id: string;
  from: string;
  to: string;
  amountFrom: number;
  amountTo: number;
  oid?: string;
  createdAt: number;
}

export async function listConversions(wallet: string): Promise<ConversionRow[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb
    .from("conversions")
    .select("id, from_code, to_code, amount_from, amount_to, oid, created_at")
    .eq("wallet_address", wallet)
    .order("created_at", { ascending: false });
  return (data ?? []).map((c) => ({
    id: c.id,
    from: c.from_code,
    to: c.to_code,
    amountFrom: Number(c.amount_from),
    amountTo: Number(c.amount_to),
    oid: c.oid ?? undefined,
    createdAt: new Date(c.created_at).getTime(),
  }));
}

export async function addConversion(wallet: string, c: ConversionRow) {
  const sb = getSupabase();
  if (!sb) return;
  await ensureProfile(wallet);
  await sb.from("conversions").upsert(
    {
      id: c.id,
      wallet_address: wallet,
      from_code: c.from,
      to_code: c.to,
      amount_from: c.amountFrom,
      amount_to: c.amountTo,
      oid: c.oid ?? null,
      created_at: new Date(c.createdAt).toISOString(),
    },
    { onConflict: "id" },
  );
}

// ---------- Rate limits (reemplaza Redis) ----------
// PostgREST responde PGRST202 cuando la función no existe en la base.
const RPC_NOT_FOUND = "PGRST202";

/**
 * Suma un intento al contador y devuelve el total de la ventana. Lanza un error
 * si no puede contarlo; quien llama decide si deja pasar la solicitud.
 */
export async function bumpRateLimitBucket(
  bucketKey: string,
  windowSec: number,
): Promise<{ hits: number; expiresAt: string }> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase sin configurar (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)");

  // Una sola sentencia en la base: dos solicitudes simultáneas cuentan dos.
  const { data, error } = await sb.rpc("bump_rate_limit", { p_key: bucketKey, p_window_sec: windowSec });
  if (!error) {
    const row = (Array.isArray(data) ? data[0] : data) as { hits?: unknown; expires_at?: unknown } | null;
    const hits = Number(row?.hits);
    if (!Number.isFinite(hits) || typeof row?.expires_at !== "string") {
      throw new Error("bump_rate_limit devolvió una fila inesperada");
    }
    return { hits, expiresAt: row.expires_at };
  }
  if (error.code !== RPC_NOT_FOUND) throw new Error(`bump_rate_limit: ${error.message}`);

  // Base sin la función de database/schema.sql: lectura y escritura por separado.
  // Cuenta en serie, pero dos solicitudes simultáneas pueden registrar un solo intento.
  const now = Date.now();
  const expiresAt = new Date(now + windowSec * 1000).toISOString();
  const read = await sb
    .from("rate_limit_buckets")
    .select("hits, expires_at")
    .eq("bucket_key", bucketKey)
    .maybeSingle();
  if (read.error) throw new Error(`rate_limit_buckets: ${read.error.message}`);
  const row = read.data;

  if (!row || new Date(row.expires_at).getTime() <= now) {
    const { error: writeError } = await sb.from("rate_limit_buckets").upsert(
      { bucket_key: bucketKey, hits: 1, expires_at: expiresAt },
      { onConflict: "bucket_key" },
    );
    if (writeError) throw new Error(`rate_limit_buckets: ${writeError.message}`);
    return { hits: 1, expiresAt };
  }

  const hits = Number(row.hits) + 1;
  const { error: writeError } = await sb.from("rate_limit_buckets").update({ hits }).eq("bucket_key", bucketKey);
  if (writeError) throw new Error(`rate_limit_buckets: ${writeError.message}`);
  return { hits, expiresAt: row.expires_at };
}

// ---------- Adelantos de liquidez ----------
export async function getAdvanceSessionRow(customerId: string): Promise<Record<string, unknown> | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb
    .from("advance_sessions")
    .select("payload")
    .eq("customer_id", customerId)
    .maybeSingle();
  return (data?.payload as Record<string, unknown>) ?? null;
}

export async function upsertAdvanceSessionRow(customerId: string, payload: Record<string, unknown>) {
  const sb = getSupabase();
  if (!sb) return;
  await sb.from("advance_sessions").upsert(
    { customer_id: customerId, payload, updated_at: new Date().toISOString() },
    { onConflict: "customer_id" },
  );
}

export async function deleteAdvanceSessionRow(customerId: string) {
  const sb = getSupabase();
  if (!sb) return;
  await sb.from("advance_sessions").delete().eq("customer_id", customerId);
}

// ---------- Lock onramp ----------
export async function tryAcquireOnrampLock(customerId: string, ttlSec: number): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return true;
  const now = Date.now();
  const expiresAt = new Date(now + ttlSec * 1000).toISOString();
  const { data: row } = await sb
    .from("onramp_locks")
    .select("expires_at")
    .eq("customer_id", customerId)
    .maybeSingle();
  if (row && new Date(row.expires_at).getTime() > now) return false;
  await sb.from("onramp_locks").upsert(
    { customer_id: customerId, expires_at: expiresAt },
    { onConflict: "customer_id" },
  );
  return true;
}

export async function releaseOnrampLockRow(customerId: string) {
  const sb = getSupabase();
  if (!sb) return;
  await sb.from("onramp_locks").delete().eq("customer_id", customerId);
}
