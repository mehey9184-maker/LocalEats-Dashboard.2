import {useRef,useState} from "react";
type AuthAction="signin"|"reset"|"google"|"signup";
/** The ref closes same-tick duplicate/competing events before React commits. */
export function useMerchantAuthFlight(){
 const inFlight=useRef<AuthAction|null>(null);
 const [action,setAction]=useState<AuthAction|null>(null);
 const tryBegin=(next:AuthAction)=>{
  if(inFlight.current)return false;
  inFlight.current=next;setAction(next);return true;
 };
 const finish=()=>{inFlight.current=null;setAction(null);};
 return {action,loading:action!==null,isBusy:()=>inFlight.current!==null,tryBegin,finish};
}
