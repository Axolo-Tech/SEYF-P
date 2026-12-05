import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiErrorMessage } from "../api-error-message";

// Los clientes se prueban sin Pollar ni sesión: solo importa cómo leen el error.
vi.mock("@/lib/pollar/client-api", () => ({ pollarSignXdr: vi.fn() }));
vi.mock("@/lib/stellar/auth-token", () => ({ seyfAuthHeaders: async () => ({}) }));

/** Cuerpo que devuelve `rateLimitResponse` (guards.ts) al rechazar con 429. */
const RATE_LIMITED = {
  error: {
    code: "rate_limited",
    message_es: "Demasiadas solicitudes. Intenta de nuevo en 42 segundos.",
    retryable: true,
    retryAfterSec: 42,
  },
};

function responder(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status })),
  );
}

describe("apiErrorMessage", () => {
  it("usa el texto cuando el error es un texto", () => {
    expect(apiErrorMessage("  Sesión vencida  ", "x")).toBe("Sesión vencida");
  });

  it("usa message_es del error estándar", () => {
    expect(apiErrorMessage(RATE_LIMITED.error, "x")).toBe(RATE_LIMITED.error.message_es);
  });

  it("usa message si no hay message_es", () => {
    expect(apiErrorMessage({ message: "Falló el proveedor" }, "x")).toBe("Falló el proveedor");
  });

  it("cae al texto de respaldo con vacío, null, números u objetos sin mensaje", () => {
    for (const e of [undefined, null, "", "   ", 429, { code: "rate_limited" }, { message_es: 3 }]) {
      expect(apiErrorMessage(e, "respaldo")).toBe("respaldo");
    }
  });
});

describe("clientes ante un 429 del rate limit", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("/retiro muestra el mensaje y no [object Object]", async () => {
    responder(429, RATE_LIMITED);
    const { getVaultPosition } = await import("@/components/retiro/api");
    await expect(getVaultPosition("GXXX")).rejects.toThrow(RATE_LIMITED.error.message_es);
  });

  it("/retiro conserva el respaldo con HTTP cuando no hay cuerpo", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("oops", { status: 502 })));
    const { getVaultPosition } = await import("@/components/retiro/api");
    await expect(getVaultPosition("GXXX")).rejects.toThrow("No se pudo leer tu ahorro (HTTP 502)");
  });

  it("crear cuenta patrocinada lanza el mensaje en vez de un TypeError", async () => {
    responder(429, RATE_LIMITED);
    const { ensureSponsoredAccount } = await import("@/lib/stellar/sponsor-client");
    await expect(ensureSponsoredAccount({} as never, "GXXX")).rejects.toThrow(
      RATE_LIMITED.error.message_es,
    );
  });

  it("crear cuenta sigue tratando «ya existe» como éxito", async () => {
    responder(400, { error: "La cuenta ya existe en el ledger" });
    const { ensureSponsoredAccount } = await import("@/lib/stellar/sponsor-client");
    await expect(ensureSponsoredAccount({} as never, "GXXX")).resolves.toEqual({ created: false });
  });

  it("la trustline patrocinada lanza el mensaje", async () => {
    responder(429, RATE_LIMITED);
    const { ensureSponsoredTrustline } = await import("@/lib/stellar/sponsor-client");
    await expect(
      ensureSponsoredTrustline({} as never, "GXXX", "USDC", "GISSUER"),
    ).rejects.toThrow(RATE_LIMITED.error.message_es);
  });
});
