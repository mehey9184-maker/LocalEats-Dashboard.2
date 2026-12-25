// No real APIs loaded or writable in this isolated onboarding fixture.
export class MerchantApiError extends Error { status=503; }
export type MerchantShopCreateInput=Record<string,unknown>;
export const MerchantApi={createShop:async()=>{throw Error("Fixture cannot create shops")},getMerchantShop:async()=>{throw Error("Fixture cannot read shops")}};
export const uploadImageToCloudinary=async()=>{throw Error("Fixture cannot upload photos")};
