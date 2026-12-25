import React from "react";
import {createRoot} from "react-dom/client";
import "leaflet/dist/leaflet.css";
import "../src/index.css";
import {CreateShopOnboarding} from "../src/components/CreateShopOnboarding";
createRoot(document.getElementById("root")!).render(<CreateShopOnboarding onCreated={()=>{throw Error("Fixture cannot create shops")}} onSignOut={()=>{throw Error("Fixture cannot sign out")}}/>);
