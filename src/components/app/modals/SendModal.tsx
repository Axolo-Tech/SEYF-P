"use client";

/* Modal de envío a otra cuenta SEYF por la red Stellar (firma Pollar). */
import React, { useState } from "react";
import { Icon } from "../ui";
import { FMT } from "../data";
import { MoneyInput, formatWithCommas } from "../MoneyInput";
import { useSeyfStellarWallet } from "@/lib/seyf/use-seyf-stellar-wallet";
import { useStellarConnect } from "../StellarConnectGate";
import { sendStellarToSeyf, type SeyfPayAsset } from "@/lib/seyf/send-stellar";
import { stellarTxExplorerUrl } from "@/lib/etherfuse/stellar-tx-url";

export function SendModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const stellar = useSeyfStellarWallet();
  const { ensureConnected } = useStellarConnect();

  const [stAddr, setStAddr] = useState("");
  const [stAsset, setStAsset] = useState<SeyfPayAsset>("XLM");
  const [stAmount, setStAmount] = useState("");
  const [stStatus, setStStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [stError, setStError] = useState<string | null>(null);
  const [stTx, setStTx] = useState<string | null>(null);

  const stBalanceOf = (code: string) =>
    Number(stellar.assetBalances.find((b) => (b.code || "").toUpperCase() === code.toUpperCase())?.balance ?? 0);
  const stAvailable = stBalanceOf(stAsset);
  const stAmt = Number(stAmount) || 0;
  const stAddrValid = /^G[A-Z2-7]{55}$/.test(stAddr.trim());
  const stCanSend =
    stStatus !== "sending" && stAddrValid && stAmt > 0 && stAmt <= stAvailable + 1e-9;

  const handleStellarSend = async () => {
    if (!stAddrValid) { setStError("Ingresa una dirección Stellar válida (empieza con G)."); return; }
    if (stAmt <= 0) return;
    if (stAmt > stAvailable + 1e-9) {
      setStError(`Saldo insuficiente de ${stAsset}. Disponible: ${FMT(stAvailable, 7)}.`);
      return;
    }
    setStError(null);
    // Conecta/activa la wallet Stellar (Pollar) justo antes de firmar, si hace falta.
    if (!(await ensureConnected("enviar a una cuenta SEYF"))) return;
    setStStatus("sending");
    try {
      const res = await sendStellarToSeyf({
        to: stAddr.trim(),
        asset: stAsset,
        amount: stAmt,
        getClient: stellar.getClient,
      });
      setStTx(res.txHash);
      void stellar.refreshBalanceAfterTx();
      onSuccess?.();
      setStStatus("done");
    } catch (e) {
      setStError(e instanceof Error ? e.message : "No se pudo enviar.");
      setStStatus("error");
    }
  };

  if (stStatus === "done") {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
          <div className="modal-grab" />
          <div style={{ textAlign: "center", padding: "8px 0 4px" }}>
            <span style={{ width: 64, height: 64, borderRadius: 999, background: "var(--accent)", color: "var(--on-accent)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name="check" size={32} />
            </span>
            <p className="modal-title" style={{ marginTop: 16, textAlign: "center" }}>Enviado por Stellar</p>
            <p className="modal-sub" style={{ textAlign: "center" }}>
              Enviaste <b className="num" style={{ color: "var(--txt)" }}>{FMT(stAmt, 7)} {stAsset}</b> a{" "}
              <b className="num" style={{ color: "var(--txt)" }}>{stAddr.slice(0, 6)}…{stAddr.slice(-6)}</b>.
            </p>
            {stTx && stellarTxExplorerUrl(stTx) && (
              <a href={stellarTxExplorerUrl(stTx)!} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block", marginTop: 10, fontSize: 12.5, color: "var(--accent)", fontWeight: 700 }}>
                Ver en el explorador ↗
              </a>
            )}
          </div>
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={onClose}>Listo</button>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-grab" />
        <p className="modal-title">Enviar</p>

        {/* Monto grande al centro; activo y destino debajo. Mismos handlers. */}
        <div className="amount-xl" style={{ paddingTop: 4 }}>
          <div className="ax-row">
            <MoneyInput
              placeholder="0"
              value={stAmount}
              onChange={(v) => { setStAmount(v); setStStatus("idle"); setStError(null); }}
              aria-label={`Monto en ${stAsset}`}
              style={{ width: `${(formatWithCommas(stAmount) || "0").length + 0.6}ch` }}
            />
          </div>
          <p className="ax-sym">{stAsset}</p>
        </div>
        <div className="send-asset" role="radiogroup" aria-label="Activo">
          {(["XLM", "USDC"] as const).map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={stAsset === a}
              className={stAsset === a ? "on" : undefined}
              onClick={() => { setStAsset(a); setStStatus("idle"); setStError(null); }}
            >
              {a}
            </button>
          ))}
        </div>
        <p className="send-avail">
          Disponible: <b className="num">{FMT(stAvailable, 7)} {stAsset}</b>
          {stAvailable > 0 && (
            <button type="button" className="chip" onClick={() => { setStAmount(String(stAvailable)); setStStatus("idle"); setStError(null); }}>Todo</button>
          )}
        </p>

        <span className="field-label" style={{ marginTop: 16 }}>Para (cuenta SEYF)</span>
        <input
          className="input num"
          placeholder="Dirección que empieza con G…"
          value={stAddr}
          autoCapitalize="characters"
          autoCorrect="off"
          autoComplete="off"
          enterKeyHint="next"
          spellCheck={false}
          onChange={(e) => { setStAddr(e.target.value.trim()); setStStatus("idle"); setStError(null); }}
          style={{ fontSize: 13 }}
        />
        {stAddr.length > 0 && !stAddrValid && (
          <p style={{ margin: "6px 2px 0", fontSize: 11.5, color: "var(--neg)" }}>Dirección Stellar inválida (56 caracteres, empieza con G).</p>
        )}

        {stError && <div className="alert alert-error" style={{ marginTop: 10 }}>{stError}</div>}

        <button
          className="btn btn-primary"
          style={{ marginTop: 18, height: 56 }}
          onClick={handleStellarSend}
          disabled={!stCanSend}
        >
          {stStatus === "sending" ? <span className="spin" /> : <><Icon name="send" size={18} /> Enviar {stAmt > 0 ? `${FMT(stAmt, 7)} ${stAsset}` : ""}</>}
        </button>
        <p style={{ margin: "10px 4px 0", fontSize: 11, color: "var(--txt-dim)", lineHeight: 1.5, textAlign: "center" }}>
          Llega al instante por la red Stellar. Tú firmas el envío.
        </p>

        <button className="btn btn-ghost" style={{ marginTop: 12 }} onClick={onClose}>Cancelar</button>
      </div>
    </div>
  );
}
