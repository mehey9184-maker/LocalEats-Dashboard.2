import {useCallback, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction} from "react";
import type {MenuItem} from "../types";
import {MerchantApi, MerchantApiError} from "../services/MerchantApi";
import {createMerchantOrderReadCoordinator} from "../services/merchantOrderRecovery";

export type MenuStatus = {loading:boolean; confirmedAt:number|null; error:string|null};

export function useVerifiedMenu(scope:string|null, shopId:string|null, setMenuItems:Dispatch<SetStateAction<MenuItem[]>>) {
  const menuReader = useRef(createMerchantOrderReadCoordinator<MenuItem>());
  const [menuStatus, setMenuStatus] = useState<MenuStatus>({loading:false, confirmedAt:null, error:null});
  useLayoutEffect(() => {
    menuReader.current.activate(scope);
    setMenuItems([]);
    setMenuStatus({loading:false, confirmedAt:null, error:null});
    return () => menuReader.current.activate(null);
  }, [scope, setMenuItems]);

  const fetchAllMenuItems = useCallback(async () => {
    if (!scope || !shopId) return;
    const reader = menuReader.current;
    setMenuStatus(old=>({...old,loading:true}));
    const result = await reader.refresh(scope, signal=>MerchantApi.getMenuItems(shopId,signal));
    if (result.kind === "stale") return;
    if (result.kind === "failed") {
      const denied = result.error instanceof MerchantApiError && [401,403,404].includes(result.error.status ?? 0);
      if (denied) setMenuItems([]);
      setMenuStatus(old=>({loading:false, confirmedAt:denied ? null : old.confirmedAt,
        error:denied ? "Menu access could not be verified." : "Could not refresh the menu."}));
      return;
    }
    setMenuItems(result.rows);
    setMenuStatus({loading:false, confirmedAt:Date.now(), error:null});
  }, [scope, shopId, setMenuItems]);

  return {menuStatus, fetchAllMenuItems};
}
