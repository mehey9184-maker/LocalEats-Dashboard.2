// Isolated test-only fake: the actual forms call these deferred promises instead
// of importing Firebase. No account creation, payment, storage or network use.
type Action="signin"|"reset"|"google"|"signup";
const calls:Action[]=[];
let pending:{resolve:(value:unknown)=>void;reject:(error:Error)=>void}|null=null;
function run(action:Action):Promise<unknown>{
 calls.push(action);
 return new Promise((resolve,reject)=>{pending={resolve,reject};});
}
Object.assign(window,{fixtureAuth:{
 calls:()=>[...calls],
 settle:(code?:string)=>{const next=pending;if(!next)throw Error("No fixture operation pending");pending=null;
 if(code)next.reject(Object.assign(Error("Fixture provider error"),{code}));else next.resolve({id:"fixture-owner",email:"owner@example.invalid"});}
}});
export const firebaseSignIn=()=>run("signin");
export const firebaseResetPassword=()=>run("reset");
export const firebaseSignInWithGoogle=()=>run("google");
export const firebaseSignUp=()=>run("signup");

// Error-handler compatibility in this fixture only: no hosted logging.
export const supabase={};
