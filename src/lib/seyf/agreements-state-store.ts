import { upsertKycAgreementsAccepted } from '@/lib/supabase/db'

// Aceptación de acuerdos del KYC, persistida en Supabase (tabla `kyc_agreements`).
// Antes vivía en Upstash Redis.

export async function upsertStoredAgreementsAccepted(params: {
  customerId: string
  walletPublicKey: string
  acceptedAt?: string | null
}): Promise<void> {
  await upsertKycAgreementsAccepted(params)
}
