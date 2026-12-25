import React from "react";
import {createRoot} from "react-dom/client";
import "leaflet/dist/leaflet.css";
import "../src/index.css";
import {CreateShopOnboarding} from "../src/components/CreateShopOnboarding";
import {setup} from "./merchant-shop-location-api-stub";
createRoot(document.getElementById("root")!).render(<CreateShopOnboarding onCreated={(shop)=>{const state=setup();if(!state)throw Error("Fixture cannot create shops");state.completed=shop.id;}} onSignOut={()=>{throw Error("Fixture cannot sign out")}}/>);
