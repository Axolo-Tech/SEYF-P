#!/usr/bin/env bash
# Crea un vault DeFindex en TESTNET invocando la factory directo (sin el API de
# DeFindex) y recorre su ciclo: Manager multifirma 3 de 3, depósito, inversión en
# Blend, retiro y rescue. Evidencia: soroban/DEPLOYMENTS.md.
#
#   bash scripts/vault-testnet.sh
#
# Requiere stellar CLI (probado con 30.0.1). Genera llaves desechables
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

paso "Acción del Manager: 2 firmas no bastan, 3 sí"
stellar contract invoke --quiet --id "$VAULT" --network $NET --source-account "$MANAGER" --build-only \
  -- set_emergency_manager --emergency_manager "$F1" \
  | stellar tx simulate --quiet --network $NET --source-account "$MANAGER" >"$TMP/sim.xdr"
stellar tx sign --quiet --network $NET --sign-with-key "$K-firma1" <"$TMP/sim.xdr" \
  | stellar tx sign --quiet --network $NET --sign-with-key "$K-firma2" >"$TMP/dos.xdr"
stellar tx sign --quiet --network $NET --sign-with-key "$K-firma3" <"$TMP/dos.xdr" >"$TMP/tres.xdr"
envia() { stellar tx send --network $NET <"$1"; }
debe_fallar TxBadAuth envia "$TMP/dos.xdr"
envia "$TMP/tres.xdr" >/dev/null 2>&1
[ "$(lee "$VAULT" get_emergency_manager | tr -d '"')" = "$F1" ] || falla "el rol de emergencia no cambió"
echo "aceptada con 3 firmas"

paso "El vault no se puede actualizar"
actualiza() {
  stellar contract invoke --quiet --id "$VAULT" --network $NET --source-account "$MANAGER" --build-only \
    -- upgrade --new_wasm_hash "$(printf '0%.0s' {1..64})" \
    | stellar tx simulate --network $NET --source-account "$MANAGER"
}
debe_fallar '#126' actualiza   # NotUpgradable

paso "Conseguir USDC de Blend (5 000 XLM de prueba por el DEX)"
stellar tx new change-trust --quiet --source "$K-ops" --network $NET --line "USDC:$USDC_ISSUER" >/dev/null
stellar tx new path-payment-strict-send --quiet --source "$K-ops" --network $NET \
  --send-asset native --send-amount 50000000000 --destination "$OPS" \
  --dest-asset "USDC:$USDC_ISSUER" --dest-min 10000000 --path "$USDC_PATH" >/dev/null \
  || falla "sin liquidez en el DEX: el vault quedó creado, pero el ciclo necesita 1 USDC"
echo "saldo $(lee "$USDC" balance --id "$OPS")"

fondos() { lee "$VAULT" fetch_total_managed_funds; }
paso "Depositar 1 USDC sin invertir"
llama ops "$VAULT" deposit --amounts_desired '["10000000"]' --amounts_min '["10000000"]' --from "$OPS" --invest false
paso "Invertir 0.5 USDC en Blend"
llama ops "$VAULT" rebalance --caller "$OPS" --instructions "[{\"Invest\":[\"$STRATEGY\",\"5000000\"]}]"
fondos
paso "Retirar 0.8 USDC: más que lo ocioso, obliga a sacar de Blend"
llama ops "$VAULT" withdraw --withdraw_shares 8000000 --min_amounts_out '["7990000"]' --from "$OPS"
paso "Depositar 0.5 USDC con inversión automática"
llama ops "$VAULT" deposit --amounts_desired '["5000000"]' --amounts_min '["4990000"]' --from "$OPS" --invest true
fondos
paso "Rescue: sin el rol se rechaza, con el rol regresa todo al vault"
debe_fallar '#130' llama ops "$VAULT" rescue --strategy_address "$STRATEGY" --caller "$OPS"
llama firma1 "$VAULT" rescue --strategy_address "$STRATEGY" --caller "$F1"
fondos | tee "$TMP/fondos"
grep -q '"paused":true' "$TMP/fondos" || falla "la estrategia no quedó pausada"
paso "Retirar con la estrategia pausada"
llama ops "$VAULT" withdraw --withdraw_shares 1000000 --min_amounts_out '["990000"]' --from "$OPS"

printf '\nCiclo completo. Vault %s\n' "$VAULT"
