import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Cliente de Supabase simulado: solo lo que usa bumpRateLimitBucket.
type Row = { hits: number; expires_at: string };
type Fallo = { message: string; code?: string };

const estado: {
  cliente: unknown;
  filas: Map<string, Row>;
  rpcFalla: Fallo | null;
  escrituraFalla: Fallo | null;
} = { cliente: null, filas: new Map(), rpcFalla: null, escrituraFalla: null };

vi.mock("@/lib/supabase/server", () => ({ getSupabase: () => estado.cliente }));

const { checkRateLimit, rateLimitResponse } = await import("../guards");
const { apiErrorMessage } = await import("../api-error-message");

/** Simula la función SQL: un solo paso, sin intercalarse con otra llamada. */
function bumpAtomico(key: string, windowSec: number): Row {
  const ahora = Date.now();
  const fila = estado.filas.get(key);
  const siguiente =
    !fila || new Date(fila.expires_at).getTime() <= ahora
      ? { hits: 1, expires_at: new Date(ahora + windowSec * 1000).toISOString() }
      : { hits: fila.hits + 1, expires_at: fila.expires_at };
  estado.filas.set(key, siguiente);
  return siguiente;
}

function clienteFalso() {
  return {
    rpc: async (_fn: string, args: { p_key: string; p_window_sec: number }) => {
      if (estado.rpcFalla) return { data: null, error: estado.rpcFalla };
      return { data: [bumpAtomico(args.p_key, args.p_window_sec)], error: null };
    },
    from: () => ({
      select: () => ({
        eq: (_c: string, key: string) => ({
          maybeSingle: async () => ({ data: estado.filas.get(key) ?? null, error: null }),
        }),
      }),
      upsert: async (fila: { bucket_key: string } & Row) => {
        if (estado.escrituraFalla) return { error: estado.escrituraFalla };
        estado.filas.set(fila.bucket_key, { hits: fila.hits, expires_at: fila.expires_at });
        return { error: null };
      },
      update: (cambio: { hits: number }) => ({
        eq: async (_c: string, key: string) => {
          if (estado.escrituraFalla) return { error: estado.escrituraFalla };
          const fila = estado.filas.get(key);
          if (fila) estado.filas.set(key, { ...fila, hits: cambio.hits });
          return { error: null };
        },
      }),
    }),
  };
}

const solicitud = (ip = "203.0.113.7") => new Request("https://seyf.test/api", { headers: { "x-forwarded-for": ip } });

let errores: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  estado.cliente = clienteFalso();
  estado.filas = new Map();
  estado.rpcFalla = null;
  estado.escrituraFalla = null;
  errores = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  errores.mockRestore();
});

describe("límite de solicitudes", () => {
  it("deja pasar hasta el límite y rechaza la siguiente con 429 y Retry-After", async () => {
    const opts = { limit: 3, windowSec: 3600 };
    for (let i = 0; i < 3; i++) {
      expect(await rateLimitResponse(solicitud(), "sponsor/submit", opts)).toBeNull();
    }
    const rechazo = await rateLimitResponse(solicitud(), "sponsor/submit", opts);
    expect(rechazo?.status).toBe(429);
    const espera = Number(rechazo?.headers.get("Retry-After"));
    expect(espera).toBeGreaterThan(3500);
    expect(espera).toBeLessThanOrEqual(3600);
    const cuerpo = await rechazo?.json();
    expect(cuerpo.error.code).toBe("rate_limited");
    // Lo que verá la persona en /retiro, el sponsor o SEP-10 (no "[object Object]").
    expect(apiErrorMessage(cuerpo.error, "")).toMatch(/^Demasiadas solicitudes\. Intenta de nuevo en \d+ segundos\.$/);
  });

  it("cuenta por IP y por endpoint", async () => {
    const opts = { limit: 1, windowSec: 60 };
    expect(await rateLimitResponse(solicitud("198.51.100.1"), "sponsor/submit", opts)).toBeNull();
    expect(await rateLimitResponse(solicitud("198.51.100.2"), "sponsor/submit", opts)).toBeNull();
    expect(await rateLimitResponse(solicitud("198.51.100.1"), "sponsor/trustline", opts)).toBeNull();
    expect((await rateLimitResponse(solicitud("198.51.100.1"), "sponsor/submit", opts))?.status).toBe(429);
  });

  it("con solicitudes simultáneas deja pasar exactamente el límite", async () => {
    const resultados = await Promise.all(
      Array.from({ length: 50 }, () => checkRateLimit({ key: "ip:sponsor/submit", limit: 10, windowSec: 60 })),
    );
    expect(resultados.filter((r) => r.allowed)).toHaveLength(10);
    expect(estado.filas.get("ip:sponsor/submit")?.hits).toBe(50);
  });

  it("reinicia el contador cuando vence la ventana", async () => {
    estado.filas.set("ip:sponsor/submit", { hits: 99, expires_at: new Date(Date.now() - 1000).toISOString() });
    const r = await checkRateLimit({ key: "ip:sponsor/submit", limit: 5, windowSec: 60 });
    expect(r).toEqual({ allowed: true, remaining: 4 });
  });
});

describe("si el contador falla", () => {
  it("sin Supabase configurado deja pasar y lo registra", async () => {
    estado.cliente = null;
    const r = await checkRateLimit({ key: "203.0.113.7:sponsor/submit", limit: 5, windowSec: 60 });
    expect(r.allowed).toBe(true);
    expect(errores).toHaveBeenCalledOnce();
    const linea = errores.mock.calls[0].join(" ");
    expect(linea).toContain("sponsor/submit");
    expect(linea).toContain("Supabase sin configurar");
    expect(linea).not.toContain("203.0.113.7");
  });

  it("si la base responde con error deja pasar y lo registra", async () => {
    estado.rpcFalla = { message: 'relation "public.rate_limit_buckets" does not exist', code: "42P01" };
    const r = await checkRateLimit({ key: "203.0.113.7:auth/sep10-token", limit: 5, windowSec: 60 });
    expect(r.allowed).toBe(true);
    expect(errores.mock.calls[0].join(" ")).toContain("does not exist");
  });
});

describe("base sin la función bump_rate_limit", () => {
  beforeEach(() => {
    estado.rpcFalla = { message: "Could not find the function", code: "PGRST202" };
  });

  it("cuenta en serie con lectura y escritura", async () => {
    const cfg = { key: "ip:sponsor/submit", limit: 2, windowSec: 60 };
    expect((await checkRateLimit(cfg)).allowed).toBe(true);
    expect((await checkRateLimit(cfg)).allowed).toBe(true);
    expect((await checkRateLimit(cfg)).allowed).toBe(false);
    expect(errores).not.toHaveBeenCalled();
  });

  it("si la escritura falla ya no lo oculta: deja pasar y lo registra", async () => {
    estado.escrituraFalla = { message: "permission denied for table rate_limit_buckets" };
    const r = await checkRateLimit({ key: "ip:sponsor/submit", limit: 2, windowSec: 60 });
    expect(r.allowed).toBe(true);
    expect(errores.mock.calls[0].join(" ")).toContain("permission denied");
  });
});
