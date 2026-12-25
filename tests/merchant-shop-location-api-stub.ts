// No real APIs loaded or writable in this isolated onboarding fixture.
export class MerchantApiError extends Error { status=503; }
export type MerchantShopCreateInput=Record<string,unknown>;
export type FixtureSetupState={reads:number;uploads:number;creates:number;mapped:Record<string,unknown>|null;completed:string|number|null};
export const setup=()=> (window as Window & {__shopSetup?:FixtureSetupState}).__shopSetup;
export const MerchantApi={
 captureShopSetupSession:()=>()=>true,
 createShop:async(payload:MerchantShopCreateInput)=>{
  const state=setup();if(!state)throw Error("Fixture cannot create shops");
  state.creates++;
  state.mapped={id:"fictional-shop",owner_id:"fictional-person",...payload};
  throw Error("Fixture lost create response");
 },
 getMerchantShop:async()=>{
  const state=setup();if(!state)throw Error("Fixture cannot read shops");
  state.reads++;return state.mapped??null;
 }
};
export const uploadImageToCloudinary=async()=>{
 const state=setup();if(!state)throw Error("Fixture cannot upload photos");
 state.uploads++;return "https://example.invalid/fixture.png";
};
