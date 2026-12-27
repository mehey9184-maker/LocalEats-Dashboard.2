import {createContext} from "react";

// The Orders workspace supplies current, scope-bound verified read state.
// A missing provider is fail-closed; browser-only samples have a separate guard.
export const OrderReadFreshContext=createContext(false);
