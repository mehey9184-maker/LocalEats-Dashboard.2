/** Existing merchant app floor, not a claim about the deployed provider policy. */
export const MERCHANT_PASSWORD_MIN_LENGTH=6;
export type MerchantSignupFields={name:string;phone:string;email:string;password:string};
export type MerchantSignupErrors=Partial<Record<keyof MerchantSignupFields,string>>;
export function validateMerchantSignup(fields:MerchantSignupFields):MerchantSignupErrors{
 const errors:MerchantSignupErrors={};
 if(!fields.name.trim())errors.name="Enter your full name.";
 if(!/^(?:\+27|0)[0-9]{9}$/.test(fields.phone.replace(/[\s-]/g,"")))errors.phone="Enter a valid South African phone number.";
 if(!/^[^\s@]+@[^\s@]+$/.test(fields.email.trim()))errors.email="Enter a valid email address.";
 if(fields.password.length<MERCHANT_PASSWORD_MIN_LENGTH)errors.password="Use at least "+MERCHANT_PASSWORD_MIN_LENGTH+" characters.";
 return errors;
}
/** Preserve invalid/oversized input so it can be corrected rather than
 * silently converting another country or dropping digits into a valid number. */
export function formatMerchantSignupPhone(input:string):string{
 if(!input.trim())return "";
 if(/[^\d+\s-]/.test(input)||/^\s*\+(?!27)/.test(input))return input;
 const digits=input.replace(/\D/g,"").replace(/^(0|27)/,"");
 if(digits.length>9)return input;
 let formatted="+27";
 if(digits.length>0)formatted+=" "+digits.slice(0,2);
 if(digits.length>2)formatted+=" "+digits.slice(2,5);
 if(digits.length>5)formatted+=" "+digits.slice(5);
 return formatted;
}
