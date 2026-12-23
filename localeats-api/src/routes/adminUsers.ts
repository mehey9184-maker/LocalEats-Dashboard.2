import { Router, type RequestHandler } from "express";
import { getAuth } from "firebase-admin/auth";
import { authenticateAdminFirebase } from "../middleware/authenticateAdminFirebase.js";
import { authorizeSuperAdmin, type SuperAdminRequest } from "../middleware/authorizeSuperAdmin.js";

type DirectoryRecord = {
  uid: string; email?: string; displayName?: string; disabled: boolean;
  emailVerified: boolean; metadata: { creationTime: string; lastSignInTime: string };
};
export interface DirectoryProvider {
  listUsers(limit: number, cursor?: string): Promise<{users: DirectoryRecord[]; pageToken?: string}>;
  getUser(uid: string): Promise<DirectoryRecord>;
  getUserByEmail(email: string): Promise<DirectoryRecord>;
}
const configuredOwner = (env: NodeJS.ProcessEnv = process.env): string | null => {
  const owner = env.ADMIN_USER_DIRECTORY_OWNER_UID;
  return env.ADMIN_USER_DIRECTORY_ENABLED === "true" && typeof owner === "string" &&
    owner.length > 0 && owner.length <= 128 && owner === owner.trim() ? owner : null;
};
export const canReadAdminUsers = (uid: string, env: NodeJS.ProcessEnv = process.env) =>
  configuredOwner(env) === uid;
// Preserve the existing ASCII control-character boundary without a control-character regex.
const hasAsciiControl=(value:string)=>[...value].some(char=>{const code=char.charCodeAt(0);return code<32||code===127;});
const date = (value: string): string | null => {
  const time = Date.parse(value);
  return Number.isFinite(time) && time > 0 ? new Date(time).toISOString() : null;
};
// Never spread a Firebase UserRecord: it may contain password hashes, salt,
// phone, provider details and custom claims. Plan has no authoritative live source yet.
const summary=(u:DirectoryRecord)=>({uid:u.uid,email:u.email??null,name:u.displayName??null,disabled:u.disabled});
const view = (u: DirectoryRecord) => ({
  ...summary(u), email_verified: u.emailVerified,
  created_at: date(u.metadata.creationTime), last_sign_in_at: date(u.metadata.lastSignInTime), plan: null,
});
const directoryProvider: DirectoryProvider = {
  listUsers: (n, token) => getAuth().listUsers(n, token),
  getUser: (uid) => getAuth().getUser(uid),
  getUserByEmail: (email) => getAuth().getUserByEmail(email),
};
export function createAdminUserRouter(
  provider: DirectoryProvider = directoryProvider,
  authenticate: RequestHandler = authenticateAdminFirebase,
  authorize: RequestHandler = authorizeSuperAdmin,
  owner: () => string | null = configuredOwner,
) {
  const router = Router();
  router.use((_req,res,next)=>{res.set("Cache-Control","no-store");next()});
  const gate: RequestHandler = (req,res,next) => {
    const request = req as SuperAdminRequest;
    const uid = request.authUser?.uid;
    if (!uid || request.adminUser?.firebase_uid !== uid || request.adminUser.role !== "super_admin") {
      res.status(403).json({success:false,error:"Forbidden"}); return;
    }
    const expected = owner();
    if (!expected) {
      res.status(503).json({success:false,code:"ADMIN_DIRECTORY_DISABLED",error:"Account directory is not enabled."});return;
    }
    if (uid !== expected) {res.status(403).json({success:false,error:"Forbidden"});return;}
    next();
  };
  router.head("/",authenticate,authorize,gate,(_req,res)=>{res.status(405).end()});
  router.get("/",authenticate,authorize,gate,async(req,res)=>{
    const {limit="25",cursor,view:projection="full"}=req.query;
    if(Object.keys(req.query).some(key=>!["limit","cursor","view"].includes(key)) ||
       (projection!=="full"&&projection!=="summary") ||
       typeof limit!=="string" || !/^\d{1,2}$/.test(limit) || Number(limit)<1 || Number(limit)>50 ||
       (cursor!==undefined && (typeof cursor!=="string" || cursor.length<1 || cursor.length>2048 || cursor.trim()!==cursor))){
      res.status(400).json({success:false,error:"Invalid account page."});return;
    }
    try {
      const page=await provider.listUsers(Number(limit),cursor as string|undefined);
      res.json({success:true,users:page.users.map(projection==="summary"?summary:view),next_cursor:page.pageToken??null});
    } catch {res.status(503).json({success:false,error:"Account directory unavailable. Try again."});}
  });
  // Search body avoids putting email/UID in URL access logs. This is read-only,
  // but the existing strictly read-only preview POST gate is unchanged.
  router.post("/search",authenticate,authorize,gate,async(req,res)=>{
    const b=req.body;
    if(Object.keys(req.query).length || !b || typeof b!=="object" || Array.isArray(b) ||
       Object.keys(b).some(k=>!["kind","value","view"].includes(k)) || !["uid","email"].includes(b.kind) ||
       (b.view!==undefined&&b.view!=="summary"&&b.view!=="full") ||
       typeof b.value!=="string" || b.value!==b.value.trim() || b.value.length<1 ||
       b.value.length>(b.kind==="uid"?128:254) || hasAsciiControl(b.value) ||
       (b.kind==="email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.value))){
      res.status(400).json({success:false,error:"Enter an exact account email or ID."});return;
    }
    try {
      const user=b.kind==="email"?await provider.getUserByEmail(b.value):await provider.getUser(b.value);
      res.json({success:true,users:[b.view==="summary"?summary(user):view(user)],next_cursor:null});
    } catch(e){
      if(e && typeof e==="object" && "code" in e && e.code==="auth/user-not-found"){
        res.json({success:true,users:[],next_cursor:null});return;
      }
      res.status(503).json({success:false,error:"Account search unavailable. Try again."});
    }
  });
  // The owner only requests a full account record when opening its detail view.
  // UID is carried in the body rather than an access-log URL.
  router.post("/details",authenticate,authorize,gate,async(req,res)=>{
    const b=req.body;
    if(Object.keys(req.query).length || !b || typeof b!=="object" || Array.isArray(b) ||
       Object.keys(b).length!==1 || typeof b.uid!=="string" || b.uid.length<1 || b.uid.length>128 ||
       b.uid!==b.uid.trim() || hasAsciiControl(b.uid)){
      res.status(400).json({success:false,error:"Enter an exact account ID."});return;
    }
    try {const user=await provider.getUser(b.uid);res.json({success:true,user:view(user)});}
    catch(e){
      if(e&&typeof e==="object"&&"code" in e&&e.code==="auth/user-not-found"){res.status(404).json({success:false,error:"Account not found."});return;}
      res.status(503).json({success:false,error:"Account details unavailable. Try again."});
    }
  });
  return router;
}
