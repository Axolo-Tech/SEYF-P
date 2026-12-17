import { NextResponse } from "next/server";
import { listVaults, upsertVault, deleteVault, type VaultRow } from "@/lib/supabase/db";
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
  return NextResponse.json({ vaults: await listVaults(wallet) }, { headers: noStore });
}

export async function POST(request: Request) {
  let body: { wallet?: string; vault?: VaultRow };
  try {
    body = (await request.json()) as { wallet?: string; vault?: VaultRow };
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400, headers: noStore });
  }
  const { wallet, vault } = body;
  if (!wallet || !vault?.id) {
    return NextResponse.json({ error: "wallet y vault requeridos" }, { status: 400, headers: noStore });
  }
  const access = await requireDbAccess(request, wallet);
  if (!access.ok) return access.response;
  try {
    await upsertVault(wallet, vault);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    console.error("[api/db/vaults]", e);
    return NextResponse.json({ error: "No se pudo guardar la bóveda." }, { status: 500, headers: noStore });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const wallet = searchParams.get("wallet");
  const id = searchParams.get("id");
  if (!wallet || !id) {
    return NextResponse.json({ error: "wallet e id requeridos" }, { status: 400, headers: noStore });
  }
  const access = await requireDbAccess(request, wallet);
  if (!access.ok) return access.response;
  try {
    await deleteVault(wallet, id);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    console.error("[api/db/vaults]", e);
    return NextResponse.json({ error: "No se pudo eliminar la bóveda." }, { status: 500, headers: noStore });
  }
}
