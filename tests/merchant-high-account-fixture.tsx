import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {EditProfile} from "../src/components/EditProfile";
import "../src/index.css";
function Fixture(){
 const [closed,setClosed]=useState(false);
 return closed?<main><h1>Returned to dashboard fixture</h1></main>:<EditProfile onBack={()=>setClosed(true)} initialData={{fullName:"Fixture Owner",email:"owner@example.invalid",phone:""}}/>;
}
createRoot(document.getElementById("root")!).render(<Fixture/>);
