#!/usr/bin/env bash
# Crea un vault DeFindex en TESTNET invocando la factory directo (sin el API de
# DeFindex) y recorre su ciclo: Manager multifirma 3 de 3, depósito, inversión en
# Blend, retiro, rescue y reactivación. Después despliega seyf_advance contra ese
# vault y recorre open_advance, repay en pausa y settle con fondos que salen de
# Blend. Evidencia: soroban/DEPLOYMENTS.md. Lo corre CI en
# .github/workflows/testnet-cycle.yml.
#
#   bash scripts/vault-testnet.sh            # vault + seyf_advance
#   ADVANCE=0 bash scripts/vault-testnet.sh  # solo el vault
#
# Requiere stellar CLI (probado con 30.0.1) y python3. Para seyf_advance compila
# el wasm desde soroban/ (o usa ADVANCE_WASM). Genera llaves desechables
# `seyf-vault-tn-*` y las sobrescribe en cada corrida. Solo testnet: en mainnet
# firman las personas, cada una con su llave.
#
# El reset de testnet cambia las direcciones. Las vigentes salen de:
#   paltalabs/defindex  public/testnet.contracts.json
#   soroswap/core       public/testnet.contracts.json
set -euo pipefail

NET=testnet
FACTORY="${FACTORY:-CDSCWE4GLNBYYTES2OCYDFQA2LLY4RBIAX6ZI32VSUXD7GO6HRPO4A32}"
STRATEGY="${STRATEGY:-CALLOM5I7XLQPPOPQMYAHUWW4N7O3JKT42KQ4ASEEVBXDJQNJOALFSUY}"
ROUTER="${ROUTER:-CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD}"
# USDC de Blend en testnet y el USDC intermedio con liquidez en el DEX.
USDC_ISSUER="${USDC_ISSUER:-GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56}"
USDC_PATH="${USDC_PATH:-USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5}"

# La simulación no deja margen de cómputo: si el estado de Blend cambia entre
# simular y ejecutar, la tx puede fallar con ResourceLimitExceeded.
MARGEN="${MARGEN:-2000000}"

K=seyf-vault-tn
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

paso() { printf '\n== %s\n' "$*"; }
falla() { echo "ERROR: $*" >&2; exit 1; }
dir() { stellar keys address "$K-$1"; }
lee() { # contrato función args…
  stellar contract invoke --quiet --id "$1" --network $NET --source-account "$K-ops" --send=no -- "${@:2}"
}
llama() { # llave contrato función args…
  stellar contract invoke --id "$2" --network $NET --source-account "$K-$1" --send=yes \
    --instruction-leeway "$MARGEN" -- "${@:3}" 2>"$TMP/log" \
    || { cat "$TMP/log" >&2; return 1; }
  grep -o 'https://stellar.expert[^ ]*' "$TMP/log" | tail -1 >&2 || true
}
debe_fallar() { # texto esperado, comando…
  local esperado="$1"; shift
  if "$@" >"$TMP/out" 2>&1; then falla "debía fallar con $esperado"; fi
  grep -q "$esperado" "$TMP/out" || { cat "$TMP/out" >&2; falla "no falló con $esperado"; }
  echo "rechazado con $esperado, como se espera"
}

paso "Llaves desechables"
for n in ops manager firma1 firma2 firma3; do
  stellar keys generate "$K-$n" --network $NET --fund --overwrite >/dev/null 2>&1 || falla "friendbot no fondeó $n"
  echo "$n $(dir $n)"
done
OPS="$(dir ops)"; MANAGER="$(dir manager)"; F1="$(dir firma1)"

paso "Manager multifirma 3 de 3 (llave maestra en 0)"
for n in firma1 firma2 firma3; do
  stellar tx new set-options --quiet --source "$K-manager" --network $NET --signer "$(dir $n)" --signer-weight 1 >/dev/null
done
stellar tx new set-options --quiet --source "$K-manager" --network $NET \
  --master-weight 0 --low-threshold 3 --med-threshold 3 --high-threshold 3 >/dev/null

paso "Crear el vault (upgradable = false, comisión 0)"
USDC="$(lee "$STRATEGY" asset | tr -d '"')"
VAULT="$(llama ops "$FACTORY" create_defindex_vault \
  --roles "{\"0\":\"$OPS\",\"1\":\"$OPS\",\"2\":\"$MANAGER\",\"3\":\"$OPS\"}" \
  --vault_fee 0 \
  --assets "[{\"address\":\"$USDC\",\"strategies\":[{\"address\":\"$STRATEGY\",\"name\":\"USDC Blend Strategy\",\"paused\":false}]}]" \
  --soroswap_router "$ROUTER" \
  --name_symbol '{"name":"SEYF USDC","symbol":"SEYFUSDC"}' \
  --upgradable false | tr -d '"')"
echo "vault $VAULT"
[ "$(lee "$VAULT" get_manager | tr -d '"')" = "$MANAGER" ] || falla "el Manager no es la cuenta multifirma"
echo "nombre $(lee "$VAULT" name), símbolo $(lee "$VAULT" symbol), comisiones [vault, DeFindex] en bps $(lee "$VAULT" get_fees)"

firma_manager() { # n_firmas función args… → XDR firmado en stdout
  local n="$1"; shift
  stellar contract invoke --id "$VAULT" --network $NET --source-account "$MANAGER" --build-only \
    -- "$@" >"$TMP/m.xdr" 2>"$TMP/m.log" || { cat "$TMP/m.log" >&2; falla "no se armó $1"; }
  stellar tx simulate --network $NET --source-account "$MANAGER" \
    --instruction-leeway "$MARGEN" <"$TMP/m.xdr" >"$TMP/m0.xdr" 2>"$TMP/m.log" \
    || { cat "$TMP/m.log" >&2; falla "la simulación de $1 falló"; }
  for i in $(seq 1 "$n"); do
    stellar tx sign --quiet --network $NET --sign-with-key "$K-firma$i" <"$TMP/m$((i-1)).xdr" >"$TMP/m$i.xdr"
  done
  cat "$TMP/m$n.xdr"
}
envia() { stellar tx send --network $NET <"$1"; }

paso "Acción del Manager: 2 firmas no bastan, 3 sí"
firma_manager 2 set_emergency_manager --emergency_manager "$F1" >"$TMP/dos.xdr"
firma_manager 3 set_emergency_manager --emergency_manager "$F1" >"$TMP/tres.xdr"
debe_fallar TxBadAuth envia "$TMP/dos.xdr"
envia "$TMP/tres.xdr" 2>&1 | grep -o 'https://stellar.expert[^ ]*' | tail -1
[ "$(lee "$VAULT" get_emergency_manager | tr -d '"')" = "$F1" ] || falla "el rol de emergencia no cambió"
echo "aceptada con 3 firmas"

paso "El vault no se puede actualizar"
actualiza() {
  stellar contract invoke --quiet --id "$VAULT" --network $NET --source-account "$MANAGER" --build-only \
    -- upgrade --new_wasm_hash "$(printf '0%.0s' {1..64})" \
    | stellar tx simulate --network $NET --source-account "$MANAGER"
}
debe_fallar '#126' actualiza   # NotUpgradable

paso "Conseguir 0.6 USDC de Blend"
stellar tx new change-trust --quiet --source "$K-ops" --network $NET --line "USDC:$USDC_ISSUER" >/dev/null
if [ -n "${USDC_FUNDER_SECRET:-}" ]; then
  # Cuenta de testnet con USDC de Blend (secreto de CI). Su faucet solo atiende
  # a testnet.blend.capital, así que una persona la recarga desde ahí.
  echo "desde la cuenta fondeadora"
  stellar tx new payment --quiet --source-account "$USDC_FUNDER_SECRET" --network $NET \
    --destination "$OPS" --asset "USDC:$USDC_ISSUER" --amount 6000000 >/dev/null \
    || falla "la cuenta fondeadora no pudo enviar 0.6 USDC"
else
  # Respaldo: 6 000 XLM de prueba por el DEX, que tiene poca liquidez.
  echo "por el DEX"
  stellar tx new path-payment-strict-send --quiet --source "$K-ops" --network $NET \
    --send-asset native --send-amount 60000000000 --destination "$OPS" \
    --dest-asset "USDC:$USDC_ISSUER" --dest-min 6000000 --path "$USDC_PATH" >/dev/null \
    || falla "sin liquidez en el DEX: el vault quedó creado, pero el ciclo necesita 0.6 USDC (define USDC_FUNDER_SECRET)"
fi
echo "saldo $(lee "$USDC" balance --id "$OPS")"

fondos() { lee "$VAULT" fetch_total_managed_funds; }
paso "Depositar 0.5 USDC sin invertir"
llama ops "$VAULT" deposit --amounts_desired '["5000000"]' --amounts_min '["5000000"]' --from "$OPS" --invest false
paso "Invertir 0.25 USDC en Blend"
llama ops "$VAULT" rebalance --caller "$OPS" --instructions "[{\"Invest\":[\"$STRATEGY\",\"2500000\"]}]"
fondos
paso "Retirar 0.4 USDC: más que lo ocioso, obliga a sacar de Blend"
llama ops "$VAULT" withdraw --withdraw_shares 4000000 --min_amounts_out '["3990000"]' --from "$OPS"
paso "Depositar 0.25 USDC con inversión automática"
llama ops "$VAULT" deposit --amounts_desired '["2500000"]' --amounts_min '["2490000"]' --from "$OPS" --invest true
fondos
paso "Rescue: sin el rol se rechaza, con el rol regresa todo al vault"
debe_fallar '#130' llama ops "$VAULT" rescue --strategy_address "$STRATEGY" --caller "$OPS"
llama firma1 "$VAULT" rescue --strategy_address "$STRATEGY" --caller "$F1"
fondos | tee "$TMP/fondos"
grep -q '"paused":true' "$TMP/fondos" || falla "la estrategia no quedó pausada"
paso "Retirar con la estrategia pausada"
llama ops "$VAULT" withdraw --withdraw_shares 500000 --min_amounts_out '["490000"]' --from "$OPS"


paso "Reactivar la estrategia (Manager, 3 de 3)"
firma_manager 3 unpause_strategy --strategy_address "$STRATEGY" --caller "$MANAGER" >"$TMP/unpause.xdr"
envia "$TMP/unpause.xdr" 2>&1 | grep -o 'https://stellar.expert[^ ]*' | tail -1
fondos | grep -q '"paused":false' || falla "la estrategia sigue pausada"
echo "estrategia activa"

echo "VAULT=$VAULT" >>"${GITHUB_OUTPUT:-/dev/null}"
if [ "${ADVANCE:-1}" = 0 ]; then printf '\nCiclo del vault completo. Vault %s\n' "$VAULT"; exit 0; fi

# ---------------------------------------------------------------- seyf_advance
# Mismos parámetros que el despliegue de testnet de octubre, con topes en USDC.
idle() { fondos | python3 -c 'import sys,json; print(json.load(sys.stdin)[0]["idle_amount"])'; }
invierte_ocioso() {
  local n; n="$(idle)"
  if [ "$n" -gt 0 ]; then
    llama ops "$VAULT" rebalance --caller "$OPS" --instructions "[{\"Invest\":[\"$STRATEGY\",\"$n\"]}]"
  fi
}

paso "Desplegar seyf_advance apuntando al vault"
WASM="${ADVANCE_WASM:-}"
if [ -z "$WASM" ]; then
  (cd "$RAIZ/soroban" && stellar contract build --locked --package seyf-advance >/dev/null 2>&1) \
    || falla "no compiló seyf_advance"
  WASM="$RAIZ/soroban/target/wasm32v1-none/release/seyf_advance.wasm"
fi
echo "wasm sha256 $(shasum -a 256 "$WASM" | cut -d' ' -f1)"
ADV="$(stellar contract deploy --quiet --wasm "$WASM" --source-account "$K-ops" --network $NET \
  -- --admin "$OPS" --vault "$VAULT" --asset "$USDC" \
  --params '{"apy_bps":800,"max_advance_bps":500,"min_term_days":1,"max_term_days":365,"per_user_cap":"100000000","global_cap":"1000000000","allowlist_on":true}' \
  | tail -1 | tr -d '"')"
echo "seyf_advance $ADV"
[ "$(lee "$ADV" vault | tr -d '"')" = "$VAULT" ] || falla "seyf_advance no apunta al vault"
echo "ADVANCE=$ADV" >>"${GITHUB_OUTPUT:-/dev/null}"

ACC="$(lee "$VAULT" balance --id "$OPS" | tr -d '"')"
BLOQ=$((ACC / 2))
abre() { llama ops "$ADV" open_advance --user "$OPS" --shares "$BLOQ" --term_days 30 --min_advance 1; }

paso "Sin estar en la lista, open_advance se rechaza"
debe_fallar '#2' abre   # NotAllowed
llama ops "$ADV" set_allowed --user "$OPS" --allowed true

paso "Fondear la tesorería con 0.02 USDC"
llama ops "$ADV" fund_treasury --from "$OPS" --amount 200000
[ "$(lee "$ADV" treasury | tr -d '"')" = 200000 ] || falla "tesorería distinta de 200000"

paso "Abrir un adelanto a 30 días con la mitad de las acciones"
invierte_ocioso
echo "cotización (valor, adelanto) $(lee "$ADV" quote --shares "$BLOQ" --term_days 30)"
abre
echo "treasury $(lee "$ADV" treasury), outstanding $(lee "$ADV" outstanding)"

paso "settle sin rendimiento suficiente se rechaza"
debe_fallar '#5' llama firma2 "$ADV" settle --user "$OPS"   # YieldNotCovered

paso "Pausa: repay funciona y devuelve todas las acciones"
llama ops "$ADV" pause
debe_fallar '#1' abre   # Paused
llama ops "$ADV" repay --user "$OPS"
[ "$(lee "$ADV" outstanding | tr -d '"')" = 0 ] || falla "outstanding no volvió a 0"
[ "$(lee "$VAULT" balance --id "$OPS" | tr -d '"')" = "$ACC" ] || falla "repay no devolvió todas las acciones"
llama ops "$ADV" unpause

paso "Abrir otra vez, simular rendimiento y liquidar desde Blend"
abre
# Rendimiento simulado: USDC donado al vault sube el valor de todas sus acciones.
# Después se invierte, para que settle tenga que sacar los fondos de Blend.
llama ops "$USDC" transfer --from "$OPS" --to "$VAULT" --amount 200000
invierte_ocioso
echo "unlock_status (valor actual, valor requerido) $(lee "$ADV" unlock_status --user "$OPS")"
echo "settle lo firma un tercero:"
llama firma2 "$ADV" settle --user "$OPS"
[ "$(lee "$ADV" outstanding | tr -d '"')" = 0 ] || falla "outstanding no volvió a 0"
[ "$(lee "$ADV" position --user "$OPS")" = null ] || falla "la posición sigue abierta"
[ "$(lee "$ADV" treasury | tr -d '"')" = 200000 ] || falla "la tesorería no se recuperó"
echo "posición cerrada; treasury $(lee "$ADV" treasury); acciones del usuario $(lee "$VAULT" balance --id "$OPS")"

paso "Retirar la tesorería (admin)"
llama ops "$ADV" withdraw_treasury --to "$OPS" --amount 200000

printf '\nCiclo completo. Vault %s, seyf_advance %s\n' "$VAULT" "$ADV"
