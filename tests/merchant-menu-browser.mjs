// Run from the dashboard root. Bundle the real menu, hook, API and validators.
// Only the local browser fixture supplies an identity and responses.
import {build} from "esbuild";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve("playwright",{paths:[process.cwd(),process.cwd()+"/../client"]}));
const files={
  firebase:'export const auth={currentUser:{uid:"mock"}}; export function createFirestoreMenuItem(){throw Error()} export function updateFirestoreMenuItem(){throw Error()}',
  apiAuth:'export const getApiAuthHeaders=async()=>({})',
  supabase:'export const supabase={}',
  cloudinary:'export const getOptimizedCloudinaryUrl=()=>""; export function uploadImageToCloudinary(){throw Error()}',
  AIMenuScannerModal:'export default ()=>null'
};
const result=await build({bundle:true,write:false,define:{"import.meta.env":JSON.stringify({VITE_LOCALEATS_API_URL:"http://127.0.0.1"}),"process.env.NODE_ENV":'"production"'},
 plugins:[{name:"fixtures",setup(b){
   b.onResolve({filter:/\/(firebase|apiAuth|supabase|cloudinary|AIMenuScannerModal)$/},args=>({path:args.path.split("/").pop(),namespace:"mock"}));
   b.onLoad({filter:/.*/,namespace:"mock"},args=>({contents:files[args.path]}));
 }}],
 stdin:{loader:"tsx",resolveDir:process.cwd(),contents:`
 import React from "react";
 import {createRoot} from "react-dom/client";
 import {useVerifiedMenu} from "./src/hooks/useVerifiedMenu";
 import {MenuManagement} from "./src/components/MenuManagement";
 import {registerVerifiedShopId} from "./src/utils/shopOwnership";
 const shop={id:"A",owner_id:"mock",name:"Test kitchen"};
 const user={id:"mock"};
 registerVerifiedShopId(user.id,shop.id);
 function Fixture(){
   const [items,setItems]=React.useState([]);
   const {menuStatus,fetchAllMenuItems}=useVerifiedMenu("mock:A","A",setItems);
   return <MenuManagement shops={[shop]} user={user} items={items} menuStatus={menuStatus} onRefreshMenu={fetchAllMenuItems}/>;
 }
 createRoot(document.getElementById("root")).render(<Fixture/>);
 `}});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND"]});
try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:840},serviceWorkers:"block"});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  let mode="fail";
  await page.route("**/*",route=>{
    const req=route.request(), url=new URL(req.url());
    if(url.origin!=="http://127.0.0.1"||req.method()!=="GET"){errors.push(req.method()+" "+url.pathname);return route.abort()}
    if(url.pathname==="/")return route.fulfill({contentType:"text/html",body:'<div id="root"></div>'});
    if(url.pathname==="/api/v1/merchant/shop")return route.fulfill({json:{shop:{id:"A",owner_id:"mock"}}});
    if(url.pathname!=="/api/v1/catalog/shops/A/menu"){errors.push(url.pathname);return route.abort()}
    if(mode==="fail")return route.abort();
    if(mode==="denied")return route.fulfill({status:403,json:{success:false}});
    return route.fulfill({json:{success:true,menu_items:[{id:1,name:"Test Kota",price:mode==="new"?25:20,is_available:mode!=="new",shop_id:"A"}]}});
  });
  try{
    await page.goto("http://127.0.0.1/");
    await page.addScriptTag({content:result.outputFiles[0].text});
    const text=s=>page.getByText(s,{exact:true});
    const click=name=>page.getByRole("button",{name,exact:true}).click();
    await page.getByText(/No verified menu yet/).waitFor();
    assert.equal(await page.getByText(/No menu items found/).count(),0);
    mode="ok";await click("Retry menu sync");await text("R 20.00").waitFor();
    mode="fail";await click("Refresh menu");await page.getByText(/They may have changed/).waitFor();
    assert.ok(await text("R 20.00").isVisible());
    mode="new";await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await text("R 25.00").waitFor();
    assert.ok(await page.getByRole("button",{name:"Hidden",exact:true}).isDisabled());
    mode="denied";await click("Refresh menu");await page.getByText(/Menu access could not be verified/).waitFor();
    assert.equal(await text("Test Kota").count(),0);
    assert.deepEqual(errors,[]);
    console.log("PASS",width,"failed first read, retry, stale menu, new price and availability, access revoked");
  }catch(e){console.error(errors,(await page.locator("body").innerText()).slice(0,380));throw e}
  finally{await page.close()}
 }
}finally{await browser.close()}
