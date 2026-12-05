import { NextResponse } from "next/server";
import { setBonusClaimed } from "@/lib/supabase/db";
import { requireDbAccess } from "@/lib/stellar/db-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { wallet, amount, txId } = (await request.json()) as {
    wallet?: string;
    amount?: number;
    txId?: string;
  };
  if (!wallet) return NextResponse.json({ error: "wallet requerido" }, { status: 400 });
  const access = await requireDbAccess(request, wallet);
  if (!access.ok) return access.response;
  await setBonusClaimed(wallet, amount ?? 1500, txId);
  return NextResponse.json({ ok: true });
}
