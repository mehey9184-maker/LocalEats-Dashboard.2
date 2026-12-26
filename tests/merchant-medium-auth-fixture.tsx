import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {Toaster} from "sonner";
import {SignIn} from "../src/components/SignIn";
import {SignUp} from "../src/components/SignUp";
import "../src/index.css";
function Fixture(){
 const [screen,setScreen]=useState<"signin"|"signup">("signin");
 const [success,setSuccess]=useState(0);
 return <>{screen==="signin"?<SignIn onSignUpClick={()=>setScreen("signup")} onSuccess={()=>setSuccess(v=>v+1)}/>:<SignUp onSignInClick={()=>setScreen("signin")} onSuccess={()=>setSuccess(v=>v+1)}/>}<div hidden data-testid="fake-success">{success}</div><Toaster/></>;
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
