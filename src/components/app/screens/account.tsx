"use client";

/* Perfil, seguridad y notificaciones */
import React from "react";
import { Icon } from "../ui";
import { SubHeader } from "../shared";
import type { Go } from "../nav";
import { useWallet } from "@/components/wallet/WalletContext";
import { StellarAccountCard } from "../StellarAccountCard";
import { useKycStatus } from "@/hooks/useKycStatus";
import { RiskProfileSection } from "../RiskQuiz";
import { useSeyfStellarWallet } from "@/lib/seyf/use-seyf-stellar-wallet";
import { WelcomeBonus } from "../WelcomeBonus";
import { SPEI_ENABLED } from "@/lib/rails";
import { useHideBalance } from "@/hooks/useHideBalance";
import { usePollar } from "@pollar/react";

/* ---------------- PERFIL / SEGURIDAD ---------------- */
export function ScreenProfile({ go }: { go: Go }) {
  const wallet = useWallet();
  const pollar = usePollar();
  const stellar = useSeyfStellarWallet();
  const kyc = useKycStatus();
  // Sin correo en la sesión no se inventa uno: se muestra un texto neutro.
  const email = wallet.email || "Cuenta SEYF";

  return (
    <div className="screen screen-enter">
      <div className="safe-top" />
      <SubHeader title="Perfil" go={go} back="home" />
      <div className="screen-pad">
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div className="avatar" style={{ width: 60, height: 60, fontSize: 22 }}>{(email[0] || "S").toUpperCase()}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontWeight: 800, fontSize: 18 }}>{wallet.authenticated ? "Mi cuenta" : "Diego Robles"}</p>
            <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--txt-muted)", overflow: "hidden", textOverflow: "ellipsis" }}>{email}</p>
          </div>
          {kyc.enabled && !kyc.loading && kyc.verified && (
            <span className="pos-pill"><Icon name="check" size={12} /> Cuenta verificada</span>
          )}
        </div>

        {kyc.enabled && !kyc.loading && !kyc.verified && (
          <button
            onClick={() => go("kyc")}
            className="card"
            style={{ marginTop: 14, width: "100%", display: "flex", alignItems: "center", gap: 14, textAlign: "left", cursor: "pointer", border: "1px solid var(--accent-soft)", background: "var(--accent-soft)" }}
          >
            <span style={{ width: 44, height: 44, borderRadius: 13, flexShrink: 0, background: "var(--accent)", color: "var(--on-accent)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name="shield" size={22} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: 0, fontWeight: 800, fontSize: 15 }}>Verifica tu identidad</p>
              <p style={{ margin: "3px 0 0", fontSize: 12, color: "var(--txt-muted)", lineHeight: 1.4 }}>
                Un solo paso para habilitar todas tus bóvedas de ahorro.
              </p>
            </div>
            <Icon name="chevR" size={18} color="var(--txt-dim)" />
          </button>
        )}

        {kyc.enabled && !kyc.loading && kyc.verified && (
          <div
            className="card"
            style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 14, border: "1px solid var(--accent-soft)", background: "var(--surface)" }}
          >
            <span style={{ width: 44, height: 44, borderRadius: 13, flexShrink: 0, background: "var(--accent-soft)", color: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name="shield" size={22} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: 0, fontWeight: 800, fontSize: 15 }}>Identidad verificada</p>
              <p style={{ margin: "3px 0 0", fontSize: 12, color: "var(--txt-muted)", lineHeight: 1.4 }}>
                Tu cuenta cumple los requisitos para todas las bóvedas de ahorro.
              </p>
            </div>
            <Icon name="check" size={20} color="var(--accent)" />
          </div>
        )}

        {/* Perfil de ahorrador (movido aquí desde el Home). */}
        <RiskProfileSection go={go} />

        {/* Bono de bienvenida: vive en la rampa SPEI (aún no en mainnet). */}
        {SPEI_ENABLED && <WelcomeBonus />}

        {/* ── Cuenta digital Stellar (dirección pública) ── */}
        {stellar.enabled && stellar.authenticated && (
          <>
            <p className="eyebrow" style={{ margin: "26px 0 12px" }}>Wallet digital</p>
            <StellarAccountCard />
            <p style={{ margin: "8px 4px 0", fontSize: 11, color: "var(--txt-dim)", lineHeight: 1.5 }}>
              Esta es tu dirección de wallet en la red Stellar. Puedes compartirla para recibir activos como XLM o USDC.
            </p>
          </>
        )}

        {/* ── Cuentas bancarias guardadas antes (solo consulta y borrado) ── */}
        {!SPEI_ENABLED && (
          <>
            <p className="eyebrow" style={{ margin: "26px 0 12px" }}>Cuentas bancarias</p>
            <div className="card" style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Icon name="bank" size={22} color="var(--txt-muted)" />
              <p style={{ margin: 0, fontSize: 13, color: "var(--txt-muted)", lineHeight: 1.4 }}>
                Depósitos y retiros por SPEI · <b style={{ color: "var(--txt)" }}>próximamente</b>
              </p>
            </div>
          </>
        )}

        <p className="eyebrow" style={{ margin: "26px 0 12px" }}>Seguridad</p>
        <div className="card" style={{ padding: 6 }}>
          {/* Solo opciones reales: Face ID, PIN y 2 pasos eran interruptores de adorno.
              La protección de la cuenta es la recuperación de Pollar (passkey o correo). */}
          <SecRow
            icon="shield"
            t="Métodos de recuperación"
            right={
              <span className="chip" style={{ pointerEvents: "none", color: pollar.recoveryLocked ? "var(--neg)" : "var(--accent)" }}>
                {pollar.recoveryLocked ? "Agregar" : "Protegida"}
              </span>
            }
            onClick={pollar.openRecoveryModal}
          />
          <SecRow icon="eye" t="Ocultar saldos al abrir" right={<HideBalanceSwitch />} last />
        </div>

        <p className="eyebrow" style={{ margin: "26px 0 12px" }}>Tu dinero está protegido</p>
        <div className="card" style={{ background: "var(--accent-2-soft)", border: "none" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 40, height: 40, borderRadius: 12, background: "var(--accent-2)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon name="shield" size={20} /></span>
            <div>
              <p style={{ margin: 0, fontWeight: 800, fontSize: 15 }}>Verificable en Stellar</p>
              <p style={{ margin: "3px 0 0", fontSize: 12, color: "var(--txt-muted)" }}>Tú firmas cada movimiento y queda registrado en una red pública.</p>
            </div>
          </div>
        </div>

        <p className="eyebrow" style={{ margin: "26px 0 12px" }}>Cuenta</p>
        <div className="card" style={{ padding: 6 }}>
          {/* Sin flecha si aún no lleva a ningún lado: antes parecía un botón y no hacía nada. */}
          <SecRow icon="doc" t="Documentos y estados de cuenta" right={<span style={{ fontSize: 12, fontWeight: 700, color: "var(--txt-dim)" }}>Próximamente</span>} />
          <SecRow icon="headset" t="Soporte" right={<Icon name="chevR" size={16} color="var(--txt-dim)" />} onClick={() => window.open("/soporte", "_blank", "noopener")} />
          <SecRow icon="logout" t="Cerrar sesión" right={<Icon name="chevR" size={16} color="var(--txt-dim)" />} danger last onClick={wallet.enabled ? wallet.logout : undefined} />
        </div>
      </div>
      <div className="scroll-bottom" />
    </div>
  );
}

/* ---------------- NOTIFICACIONES ---------------- */
export function ScreenNotifs({ go }: { go: Go }) {
  return (
    <div className="screen screen-enter">
      <div className="safe-top" />
      <SubHeader title="Notificaciones" go={go} back="home" />
      <div className="screen-pad">
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            paddingTop: 64,
            textAlign: "center",
          }}
        >
          <span
            style={{
              width: 72,
              height: 72,
              borderRadius: 22,
              background: "var(--surface-2)",
              border: "1px solid var(--line)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="bell" size={32} color="var(--txt-dim)" />
          </span>
          <div>
            <p style={{ margin: 0, fontWeight: 800, fontSize: 18 }}>Todo tranquilo por aquí</p>
            <p style={{ margin: "8px 0 0", fontSize: 14, color: "var(--txt-muted)", lineHeight: 1.55, maxWidth: 260 }}>
              Aquí verás alertas de movimientos, rendimientos y novedades de tu cuenta.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SecRow({ icon, t, right, last, danger, onClick }: { icon: string; t: string; right?: React.ReactNode; last?: boolean; danger?: boolean; onClick?: () => void }) {
  const Row = onClick ? "button" : "div";
  return (
    // Con acción es un botón (teclado, lector de pantalla y respuesta al toque); sin ella, solo una fila.
    <Row {...(onClick ? { type: "button" as const, onClick } : {})} className={onClick ? "lrow lrow-btn" : "lrow"} style={{ padding: "12px 12px", borderBottom: last ? "none" : "1px solid var(--line)", cursor: onClick ? "pointer" : "default" }}>
      <span style={{ width: 38, height: 38, borderRadius: 11, background: danger ? "rgba(255,122,122,.13)" : "var(--surface-2)", color: danger ? "var(--neg)" : "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, border: "1px solid var(--line)" }}>
        <Icon name={icon} size={19} />
      </span>
      <div style={{ flex: 1, fontWeight: 700, fontSize: 15, color: danger ? "var(--neg)" : "var(--txt)" }}>{t}</div>
      {right}
    </Row>
  );
}

/* Interruptor real: es la misma preferencia que el ojo del Inicio. */
function HideBalanceSwitch() {
  const [hide, setHide] = useHideBalance();
  return (
    <button type="button" role="switch" aria-checked={hide} aria-label="Ocultar saldos al abrir"
      className={`tgl ${hide ? "on" : ""}`} onClick={() => setHide(!hide)} />
  );
}
