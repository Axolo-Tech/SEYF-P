import { etherfuseFetch, etherfuseReadBody } from "./client";
import { mapEtherfuseHttpError } from "./errors";

type OrderRow = Record<string, unknown>;

function orderIdFromRow(row: OrderRow): string | undefined {
  if (typeof row.orderId === "string") return row.orderId;
  if (typeof row.order_id === "string") return row.order_id;
  return undefined;
}

/**
 * GET /ramp/customer/{customer_id}/orders — primera página (órdenes del cliente).
 * @see https://docs.etherfuse.com/api-reference/customers/get-customer-orders
 */
export async function fetchCustomerOrdersFirstPage(
  customerId: string,
): Promise<OrderRow[]> {
  const res = await etherfuseFetch(
    `/ramp/customer/${encodeURIComponent(customerId)}/orders`,
    { method: "GET" },
  );
  const { json, text } = await etherfuseReadBody<{ items?: OrderRow[] }>(res);
  if (!res.ok) {
    throw mapEtherfuseHttpError(res.status, text.slice(0, 400));
  }
  return Array.isArray(json?.items) ? json.items : [];
}

type CustomerOrdersPagedJson = {
  items?: OrderRow[];
  totalPages?: number;
  pageNumber?: number;
  pageSize?: number;
};

const CUSTOMER_ORDERS_MAX_PAGES = 50;
const CUSTOMER_ORDERS_PAGE_SIZE = 100;

/**
 * Todas las páginas de órdenes del cliente (POST con paginación).
 * Si POST falla, hace fallback a GET (solo primera página).
 * @param maxPages — por defecto {@link CUSTOMER_ORDERS_MAX_PAGES}; usar un valor bajo en rutas que solo necesitan un recorte reciente (p. ej. dashboard con polling).
 * @see https://docs.etherfuse.com/api-reference/customers/get-customer-orders-with-pagination
 */
export async function fetchCustomerOrdersAllPages(
  customerId: string,
  maxPages: number = CUSTOMER_ORDERS_MAX_PAGES,
): Promise<OrderRow[]> {
  const pageLimit = Math.max(
    1,
    Math.min(CUSTOMER_ORDERS_MAX_PAGES, Math.floor(maxPages)),
  );
  const path = `/ramp/customer/${encodeURIComponent(customerId)}/orders`;
  const collected: OrderRow[] = [];
  const seenIds = new Set<string>();

  for (let pageNumber = 0; pageNumber < pageLimit; pageNumber++) {
    const res = await etherfuseFetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pageSize: CUSTOMER_ORDERS_PAGE_SIZE,
        pageNumber,
      }),
    });
    const { json, text } =
      await etherfuseReadBody<CustomerOrdersPagedJson>(res);
    if (!res.ok) {
      if (pageNumber === 0) {
        return fetchCustomerOrdersFirstPage(customerId);
      }
      throw mapEtherfuseHttpError(res.status, text.slice(0, 400));
    }
    const items = Array.isArray(json?.items) ? json.items : [];
    for (const row of items) {
      if (!row || typeof row !== "object") continue;
      const oid = orderIdFromRow(row as OrderRow);
      if (oid) {
        if (seenIds.has(oid)) continue;
        seenIds.add(oid);
      }
      collected.push(row as OrderRow);
    }

    const tp = json?.totalPages;
    const totalKnown =
      typeof tp === "number" && Number.isFinite(tp) && tp >= 1 ? tp : null;
    if (totalKnown != null && pageNumber + 1 >= totalKnown) break;
    if (items.length === 0) break;
    if (totalKnown == null && items.length < CUSTOMER_ORDERS_PAGE_SIZE) break;
  }

  return collected;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * SANDBOX: POST /ramp/order/fiat_received — simula la recepción del depósito MXN
 * para que la orden onramp pase de `Unfunded` → procesada → completada y entregue
 * los CETES on-chain. En producción NO existe (el pago SPEI real dispara el flujo).
 *
 * etherfuseFetch lanza en !res.ok; tratamos "already/funded/invalid status" como
 * éxito idempotente (la orden ya fue procesada). Devuelve true si quedó confirmada.
 * @see https://docs.etherfuse.com/sandbox-api/fiat-received
 */
export async function simulateFiatReceived(orderId: string): Promise<boolean> {
  const attempts = 3;
  for (let i = 0; i < attempts; i++) {
    // Espera inicial para que Etherfuse registre la orden antes de simular el pago.
    await sleep(i === 0 ? 1500 : 1000 * i);
    try {
      await etherfuseFetch("/ramp/order/fiat_received", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
        retryable: false,
      });
      return true;
    } catch (e) {
      const msg = (e instanceof Error ? e.message : String(e)).toLowerCase();
      if (msg.includes("already") || msg.includes("funded") || msg.includes("invalid status")) {
        return true; // ya procesada — idempotente
      }
      if (i === attempts - 1) {
        console.warn("[etherfuse] fiat_received no completó:", msg.slice(0, 200));
        return false;
      }
    }
  }
  return false;
}

/**
 * POST /ramp/order/{order_id}/cancel — solo status `created`
 * @see https://docs.etherfuse.com/api-reference/orders/cancel-an-order
 */
export async function cancelOrder(orderId: string): Promise<void> {
  const res = await etherfuseFetch(
    `/ramp/order/${encodeURIComponent(orderId)}/cancel`,
    { method: "POST" },
  );
  const { text } = await etherfuseReadBody(res);
  if (!res.ok) {
    throw mapEtherfuseHttpError(res.status, text.slice(0, 400));
  }
}

/**
 * Tras `fiat_received` el estado puede tardar; reintenta GET /ramp/order/{id}.
 * Retry is delegated to etherfuseFetch (retryable: true).
 */
export async function fetchOrderDetailsWithRetry(
  orderId: string,
  _opts?: { attempts?: number; delayMs?: number },
): Promise<unknown> {
  const res = await etherfuseFetch(
    `/ramp/order/${encodeURIComponent(orderId)}`,
    { method: "GET", retryable: true },
  );
  const { json } = await etherfuseReadBody(res);
  return json;
}

/**
 * Campos de `Order` (GET /ramp/order/{id}, webhooks) para UI y depuración.
 * @see https://docs.etherfuse.com/api-reference/orders/get-order-details
 */
export type RampOrderTransactionDetails = {
  orderId: string | null;
  customerId: string | null;
  status: string | null;
  orderType: string | null;
  statusPage: string | null;
  depositClabe: string | null;
  confirmedTxSignature: string | null;
  amountInFiat: string | null;
  amountInTokens: string | null;
  exchangeRate: string | null;
  etherfuseMidMarketRate: string | null;
  feeBps: number | null;
  feeAmountInFiat: string | null;
  sourceAsset: string | null;
  targetAsset: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  completedAt: string | null;
  walletId: string | null;
  bankAccountId: string | null;
};

function strFrom(o: Record<string, unknown>, ...keys: string[]): string | null {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  return null;
}

function intFrom(o: Record<string, unknown>, ...keys: string[]): number | null {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "number" && Number.isFinite(v)) return Math.round(v);
    if (typeof v === "string") {
      const n = Number.parseInt(v, 10);
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

const emptyTxDetails: RampOrderTransactionDetails = {
  orderId: null,
  customerId: null,
  status: null,
  orderType: null,
  statusPage: null,
  depositClabe: null,
  confirmedTxSignature: null,
  amountInFiat: null,
  amountInTokens: null,
  exchangeRate: null,
  etherfuseMidMarketRate: null,
  feeBps: null,
  feeAmountInFiat: null,
  sourceAsset: null,
  targetAsset: null,
  createdAt: null,
  updatedAt: null,
  completedAt: null,
  walletId: null,
  bankAccountId: null,
};

/** Detalle de orden/transacción on-chain (GET /ramp/order/{id}). */
export function pickRampOrderTransactionDetails(
  order: unknown,
): RampOrderTransactionDetails {
  if (!order || typeof order !== "object") {
    return { ...emptyTxDetails };
  }
  const o = order as Record<string, unknown>;
  return {
    orderId: strFrom(o, "orderId", "order_id"),
    customerId: strFrom(o, "customerId", "customer_id"),
    status: strFrom(o, "status", "order_status"),
    orderType: strFrom(o, "orderType", "order_type"),
    statusPage: strFrom(o, "statusPage", "status_page"),
    depositClabe: strFrom(o, "depositClabe", "deposit_clabe"),
    confirmedTxSignature: strFrom(
      o,
      "confirmedTxSignature",
      "confirmed_tx_signature",
    ),
    amountInFiat: strFrom(o, "amountInFiat", "amount_in_fiat"),
    amountInTokens: strFrom(o, "amountInTokens", "amount_in_tokens"),
    exchangeRate: strFrom(o, "exchangeRate", "exchange_rate"),
    etherfuseMidMarketRate: strFrom(
      o,
      "etherfuseMidMarketRate",
      "etherfuse_mid_market_rate",
    ),
    feeBps: intFrom(o, "feeBps", "fee_bps"),
    feeAmountInFiat: strFrom(o, "feeAmountInFiat", "fee_amount_in_fiat"),
    sourceAsset: strFrom(o, "sourceAsset", "source_asset"),
    targetAsset: strFrom(o, "targetAsset", "target_asset"),
    createdAt: strFrom(o, "createdAt", "created_at"),
    updatedAt: strFrom(o, "updatedAt", "updated_at"),
    completedAt: strFrom(o, "completedAt", "completed_at"),
    walletId: strFrom(o, "walletId", "wallet_id"),
    bankAccountId: strFrom(o, "bankAccountId", "bank_account_id"),
  };
}

/** @deprecated Usar `pickRampOrderTransactionDetails` (mismo comportamiento). */
export function pickOrderDisplayFields(
  order: unknown,
): RampOrderTransactionDetails {
  return pickRampOrderTransactionDetails(order);
}

/**
 * Respuestas del panel onramp (`/anadir`): `mxn-cetes` o JSON tras mock SPEI
 * (`orderDisplay`, `order`, `orderPolled`).
 */
export function extractConfirmedTxSignatureFromOnrampPanelJson(
  jsonStr: string,
): string | null {
  const s = jsonStr.trim();
  if (!s) return null;
  try {
    const root = JSON.parse(s) as Record<string, unknown>;
    const od = root.orderDisplay;
    if (od && typeof od === "object") {
      const sig = (od as { confirmedTxSignature?: unknown })
        .confirmedTxSignature;
      if (typeof sig === "string" && sig.trim().length > 0) return sig.trim();
    }
    for (const key of ["order", "orderPolled", "orderAfterPoll"] as const) {
      const raw = root[key];
      if (raw) {
        const d = pickRampOrderTransactionDetails(raw);
        if (d.confirmedTxSignature) return d.confirmedTxSignature;
      }
    }
  } catch {
    return null;
  }
  return null;
}
