import { describe, expect, it } from "vitest";
import {
  QUOTE_MAX_AGE_MS,
  QUOTE_STALE_MS,
  mergeQuotes,
  quoteAgeLabel,
  quoteState,
  totalInMxn,
  usableQuote,
  type Quotes,
} from "../mxn-quotes";

const CORE = new Set(["USDC", "XLM"]);
const MIN = 60_000;
const T0 = 1_800_000_000_000;

/** Respuestas del servidor una por minuto, como el refresco del hook. */
function secuencia(respuestas: (Record<string, number> | undefined)[]): { quotes: Quotes; now: number } {
  let quotes: Quotes = {};
  let now = T0;
  respuestas.forEach((r, i) => {
    now = T0 + i * MIN;
    quotes = mergeQuotes(quotes, r as Record<string, number>, now);
  });
  return { quotes, now };
}

describe("secuencias de cotización", () => {
  it("sin precio desde el inicio: no hay cotización y el total no se da", () => {
    const { quotes, now } = secuencia([{}, {}, undefined]);
    expect(usableQuote(quotes, "USDC", now)).toBeNull();
    expect(totalInMxn([{ code: "USDC", bal: 1 }], quotes, now, CORE)).toEqual({ kind: "unpriced" });
  });

  it("precio y luego ausencia: se marca como última cotización y vence a los 5 min", () => {
    // minuto 0 con precio; minutos 1 a 6 sin precio
    const pasos = [{ USDC: 18 }, {}, {}, {}, {}, {}, {}];
    let quotes: Quotes = {};
    const estados: string[] = [];
    pasos.forEach((r, i) => {
      const now = T0 + i * MIN;
      quotes = mergeQuotes(quotes, r as Record<string, number>, now);
      estados.push(quoteState(quotes.USDC, now));
    });
    expect(estados).toEqual(["fresh", "fresh", "stale", "stale", "stale", "stale", "expired"]);

    const total = totalInMxn([{ code: "USDC", bal: 2 }], quotes, T0 + 4 * MIN, CORE);
    expect(total).toEqual({ kind: "total", mxn: 36, missing: [], staleSince: T0 });
    expect(totalInMxn([{ code: "USDC", bal: 2 }], quotes, T0 + 6 * MIN, CORE)).toEqual({ kind: "unpriced" });
  });

  it("precio recuperado: vuelve a ser reciente con el valor nuevo", () => {
    const { quotes, now } = secuencia([{ USDC: 18 }, {}, {}, {}, {}, {}, {}, { USDC: 18.5 }]);
    expect(quoteState(quotes.USDC, now)).toBe("fresh");
    expect(totalInMxn([{ code: "USDC", bal: 2 }], quotes, now, CORE)).toEqual({
      kind: "total",
      mxn: 37,
      missing: [],
      staleSince: null,
    });
  });

  it("una respuesta con otros activos no renueva la antigüedad del que falta", () => {
    let quotes = mergeQuotes({}, { USDC: 18, XLM: 2 }, T0);
    quotes = mergeQuotes(quotes, { XLM: 2.1 }, T0 + 3 * MIN);
    expect(quotes.USDC.seenAt).toBe(T0);
    expect(quoteState(quotes.USDC, T0 + 3 * MIN)).toBe("stale");
    expect(quoteState(quotes.XLM, T0 + 3 * MIN)).toBe("fresh");
  });

  it("ignora precios no válidos", () => {
    const quotes = mergeQuotes({}, { USDC: 0, XLM: Number.NaN, EURC: -1 }, T0);
    expect(quotes).toEqual({});
  });

  it("los umbrales son 90 s y 5 min", () => {
    const q = { price: 1, seenAt: T0 };
    expect(quoteState(q, T0 + QUOTE_STALE_MS)).toBe("fresh");
    expect(quoteState(q, T0 + QUOTE_STALE_MS + 1)).toBe("stale");
    expect(quoteState(q, T0 + QUOTE_MAX_AGE_MS)).toBe("stale");
    expect(quoteState(q, T0 + QUOTE_MAX_AGE_MS + 1)).toBe("expired");
  });
});

describe("totales en MXN", () => {
  const ahora = mergeQuotes({}, { USDC: 18, XLM: 2 }, T0);

  it("sin saldo el cero es real", () => {
    expect(totalInMxn([], ahora, T0, CORE)).toEqual({ kind: "empty" });
    expect(totalInMxn([{ code: "USDC", bal: 0 }], ahora, T0, CORE)).toEqual({ kind: "empty" });
  });

  it("una wallet con un solo activo sin cotización no muestra $0", () => {
    expect(totalInMxn([{ code: "EURC", bal: 10 }], ahora, T0, CORE)).toEqual({ kind: "unpriced" });
  });

  it("activos mixtos: suma lo que tiene precio y dice lo que falta", () => {
    const total = totalInMxn(
      [
        { code: "USDC", bal: 10 },
        { code: "XLM", bal: 5 },
        { code: "CETES", bal: 1250 },
        { code: "CETES", bal: 50 },
      ],
      ahora,
      T0,
      CORE,
    );
    expect(total).toEqual({ kind: "total", mxn: 190, missing: [{ code: "CETES", bal: 1300 }], staleSince: null });
  });

  it("si falta un activo principal, como el USDC de una bóveda, no hay total", () => {
    const soloXlm = mergeQuotes({}, { XLM: 2 }, T0);
    expect(
      totalInMxn(
        [
          { code: "XLM", bal: 5 },
          { code: "USDC", bal: 100 },
        ],
        soloXlm,
        T0,
        CORE,
      ),
    ).toEqual({ kind: "unpriced" });
  });

  it("staleSince es la cotización más vieja que se usó", () => {
    let quotes = mergeQuotes({}, { USDC: 18 }, T0);
    quotes = mergeQuotes(quotes, { XLM: 2 }, T0 + MIN);
    const total = totalInMxn(
      [
        { code: "USDC", bal: 1 },
        { code: "XLM", bal: 1 },
      ],
      quotes,
      T0 + 4 * MIN,
      CORE,
    );
    expect(total).toMatchObject({ kind: "total", staleSince: T0 });
  });
});

describe("etiqueta de antigüedad", () => {
  it("redondea a minutos y nunca dice 0", () => {
    expect(quoteAgeLabel(T0, T0 + 10_000)).toBe("hace 1 min");
    expect(quoteAgeLabel(T0, T0 + 3 * MIN + 20_000)).toBe("hace 3 min");
  });
});
