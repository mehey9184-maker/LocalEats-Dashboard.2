import { useState, useCallback } from "react";

export const useAppNavigation = (defaultTab = "dashboard") => {
  const [activeTab, setActiveTabState] = useState<string>(() => {
    if (typeof window !== "undefined") {
      if(new URLSearchParams(window.location.search).get("tab")==="orders"){
        const url=new URL(window.location.href);url.searchParams.delete("tab");
        window.history.replaceState(window.history.state,"",url.href);
        sessionStorage.setItem("localeats_active_tab","orders");
        return "orders";
      }
      return sessionStorage.getItem("localeats_active_tab") || defaultTab;
    }
    return defaultTab;
  });

  const setActiveTab = useCallback((tab: string) => {
    setActiveTabState(tab);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("localeats_active_tab", tab);
    }
  }, []);

  return { activeTab, setActiveTab };
};
