import { NextResponse } from "next/server";
import { setBonusClaimed } from "@/lib/supabase/db";
import { requireDbAccess } from "@/lib/stellar/db-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  let body: { wallet?: string; amount?: number; txId?: string };
  try {
    body = (await request.json()) as { wallet?: string; amount?: number; txId?: string };
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400, headers: noStore });
  }
  const { wallet, amount, txId } = body;
  if (!wallet) {
    return NextResponse.json({ error: "wallet requerido" }, { status: 400, headers: noStore });
  }
  if (amount !== undefined && (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0)) {
    return NextResponse.json({ error: "amount inválido" }, { status: 400, headers: noStore });
  }
  const access = await requireDbAccess(request, wallet);
  if (!access.ok) return access.response;
  try {
    await setBonusClaimed(wallet, amount ?? 1500, txId);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    console.error("[api/db/bonus]", e);
    return NextResponse.json({ error: "No se pudo guardar el bono." }, { status: 500, headers: noStore });
  }
}
