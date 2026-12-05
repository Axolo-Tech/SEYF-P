import { beforeEach, describe, expect, it, vi } from "vitest";

// Perfil guardado en Supabase por cuenta (lo que devuelve store.getRiskProfile).
const remoto = new Map<string, string>();
vi.mock("@/lib/store", () => ({
  store: {
    getRiskProfile: async (wallet: string) => remoto.get(wallet) ?? null,
    setRiskProfile: async (wallet: string, planId: string) => void remoto.set(wallet, planId),
  },
}));

// Un navegador: su localStorage sobrevive a las recargas; el módulo no.
let almacen: Map<string, string>;
let eventos: string[];

function navegador() {
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => almacen.get(k) ?? null,
      setItem: (k: string, v: string) => void almacen.set(k, String(v)),
      removeItem: (k: string) => void almacen.delete(k),
    },
    dispatchEvent: (e: Event) => {
      eventos.push(e.type);
      return true;
    },
  });
}

/** Carga data.ts desde cero, como al abrir o recargar la app. */
async function abrirApp() {
  vi.resetModules();
  return import("../data");
}

const A = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const B = "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";

beforeEach(() => {
  remoto.clear();
  almacen = new Map();
  eventos = [];
  navegador();
});

describe("perfil de riesgo por cuenta en el mismo navegador", () => {
  it("A entra, sale y entra B: cada una ve su perfil al entrar y al recargar", async () => {
    remoto.set(A, "conservador");
    remoto.set(B, "crecimiento");

    let app = await abrirApp();
    await app.syncRiskProfile(A);
    expect(app.loadRiskProfile()).toBe("conservador");
    app.setRiskProfileAccount(null); // cerrar sesión

    await app.syncRiskProfile(B);
    expect(app.loadRiskProfile()).toBe("crecimiento");

    app = await abrirApp(); // recarga con la sesión de B
    expect(app.loadRiskProfile()).toBe("crecimiento");

    app.setRiskProfileAccount(null);
    await app.syncRiskProfile(A);
    expect(app.loadRiskProfile()).toBe("conservador");
    app = await abrirApp();
    expect(app.loadRiskProfile()).toBe("conservador");
  });

  it("B sin perfil guardado no hereda el de A", async () => {
    let app = await abrirApp();
    await app.syncRiskProfile(A);
    app.saveRiskProfile("moderado", A);
    app.setRiskProfileAccount(null);

    app = await abrirApp();
    expect(await app.syncRiskProfile(B)).toBeNull();
    expect(app.loadRiskProfile()).toBeNull();
  });

  it("tampoco hereda el valor que dejó la versión anterior sin cuenta", async () => {
    almacen.set("seyf_risk_profile", "balanceado"); // clave única de antes
    const app = await abrirApp();
    await app.syncRiskProfile(B);
    expect(app.loadRiskProfile()).toBeNull();
  });

  it("lo guardado en Supabase para la cuenta manda sobre lo local", async () => {
    almacen.set(`seyf_risk_profile:${A}`, "conservador");
    remoto.set(A, "crecimiento");
    const app = await abrirApp();
    expect(await app.syncRiskProfile(A)).toBe("crecimiento");
    expect(app.loadRiskProfile()).toBe("crecimiento");
  });

  it("sin nada remoto conserva lo local de esa misma cuenta", async () => {
    almacen.set(`seyf_risk_profile:${A}`, "moderado");
    const app = await abrirApp();
    expect(await app.syncRiskProfile(A)).toBe("moderado");
  });

  it("sin sesión usa la clave sin cuenta", async () => {
    const app = await abrirApp();
    app.saveRiskProfile("moderado");
    expect(app.loadRiskProfile()).toBe("moderado");
    expect(almacen.get("seyf_risk_profile")).toBe("moderado");
  });

  it("avisa a la pantalla al cambiar de cuenta y al llegar el perfil remoto", async () => {
    remoto.set(A, "conservador");
    const app = await abrirApp();
    await app.syncRiskProfile(A);
    expect(eventos).toEqual([app.RISK_PROFILE_EVENT, app.RISK_PROFILE_EVENT]);
  });
});
