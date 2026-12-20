// SYNTHETIC ONLY, loopback test router. No deploy; not imported by candidate.
export {SharedPickupAdmission} from "../../cloudflare/shared-admission.mjs";
export default {fetch(req,env){
 const url=new URL(req.url);
 if(url.pathname==="/ready")return new Response("ready");
 const match=url.pathname.match(/^\/(a|b)(\/.*)$/);
 if(!match)return new Response(null,{status:404});
 url.pathname=match[2];
 return (match[1]==="a"?env.API_A:env.API_B).fetch(new Request(url,req));
}};
