"use client";

// Cuentas bancarias (CLABE destino) registradas por CADA usuario.
// Filas históricas en Supabase (con fallback local): se consultan y se borran.
// El alta salió junto con Juno.
import { useCallback, useEffect, useState } from "react";
import { store, type StoreBank } from "@/lib/store";

export type UserBank = StoreBank;

export function useUserBanks(address?: string) {
  const [list, setList] = useState<UserBank[]>([]);

  const reload = useCallback(async () => {
    if (!address) {
      setList([]);
      return;
    }
    setList(await store.listBanks(address));
  }, [address]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const remove = useCallback(
    (id: string) => {
      if (!address) return;
      setList((prev) => prev.filter((x) => x.id !== id));
      void store.removeBank(address, id);
    },
    [address],
  );

  return { list, remove, reload };
}
