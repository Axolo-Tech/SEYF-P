import { NextResponse } from "next/server";
import { getProfile, upsertProfile } from "@/lib/supabase/db";
import { requireDbAccess } from "@/lib/stellar/db-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const wallet = new URL(request.url).searchParams.get("wallet");
  if (!wallet) {
    return NextResponse.json({ error: "wallet requerido" }, { status: 400, headers: noStore });
  }
  const access = await requireDbAccess(request, wallet);
  if (!access.ok) return access.response;
  const profile = await getProfile(wallet);
  return NextResponse.json({ profile }, { headers: noStore });
}

export async function POST(request: Request) {
  let body: { wallet?: string; email?: string; riskProfile?: string };
  try {
    body = (await request.json()) as { wallet?: string; email?: string; riskProfile?: string };
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400, headers: noStore });
  }
  const { wallet, email, riskProfile } = body;
  if (!wallet) {
    return NextResponse.json({ error: "wallet requerido" }, { status: 400, headers: noStore });
  }
  const access = await requireDbAccess(request, wallet);
  if (!access.ok) return access.response;
  try {
    await upsertProfile({ wallet, email, riskProfile });
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    console.error("[api/db/profile]", e);
    return NextResponse.json({ error: "No se pudo guardar el perfil." }, { status: 500, headers: noStore });
  }
}
