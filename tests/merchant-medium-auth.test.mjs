import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(path,"utf8");
test("the sign-in and signup forms share a synchronous action guard across provider actions",()=>{
 for(const [file,count] of [["SignIn",3],["SignUp",2]]){
  const source=read("src/components/"+file+".tsx");
  assert.match(source,/useMerchantAuthFlight\(/);
  assert.equal((source.match(/tryBegin\(/g)||[]).length,count);
  assert.equal((source.match(/finally\s*\{\s*finish\(/g)||[]).length,count);
  assert.match(source,/onClick=\{handleGoogleSignIn\}\s+disabled=\{loading\}/);
  assert.match(source,/disabled=\{loading\}[\s\S]*onClick=\{onSign(?:Up|In)Click\}|onClick=\{onSign(?:Up|In)Click\}\s+disabled=\{loading\}/);
 }
});
test("signup explains the existing six-character floor, focuses field errors, and does not invent strength assurance",()=>{
 const s=read("src/components/SignUp.tsx");
 assert.match(s,/validateMerchantSignup\(/);assert.match(s,/noValidate/);assert.match(s,/fieldErrors/);
 assert.match(s,/\.current\?\.focus\(\)/);assert.match(s,/aria-invalid/);assert.match(s,/role="alert"/);
 assert.doesNotMatch(s,/strengthLabels|strengthColors|Password strength:/);
});
test("the prior H01 storage fix remains optional and does not own authentication",()=>{
 const s=read("src/lib/firebase.ts");
 assert.equal((s.match(/optionalStorageSet\("localeats_user_session"/g)||[]).length,3);
 assert.doesNotMatch(s,/localStorage\.setItem\("localeats_user_session"/);
});

import {validateMerchantSignup,formatMerchantSignupPhone,MERCHANT_PASSWORD_MIN_LENGTH} from "../src/utils/merchantSignupValidation.ts";
import {optionalStorageSet} from "../src/utils/optionalStorage.ts";
import ts from "typescript";
test("signup retains the six-character app minimum and validates every input before provider",()=>{
 assert.equal(MERCHANT_PASSWORD_MIN_LENGTH,6);
 assert.deepEqual(Object.keys(validateMerchantSignup({name:"",phone:"",email:"",password:""})),["name","phone","email","password"]);
 assert.equal(formatMerchantSignupPhone("0821234567"),"+27 82 123 4567");
 assert.equal(formatMerchantSignupPhone("+27 82 123 4567"),"+27 82 123 4567");
 for(const phone of ["+27 82 123 45678","+44 821234567","not a number"])
  assert.ok(validateMerchantSignup({name:"Fixture Owner",phone:formatMerchantSignupPhone(phone),email:"fixture@example.invalid",password:"abcdef"}).phone);
 assert.deepEqual(validateMerchantSignup({name:"Fixture Owner",phone:"+27 82 123 4567",email:"fixture@example.invalid",password:"abcdef"}),{});
});
test("provider-backed sign-in and Google success are not turned into failure by denied optional storage",async()=>{
 const source=ts.createSourceFile("firebase.ts",read("src/lib/firebase.ts"),ts.ScriptTarget.Latest,true);
 const original=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
 Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw Error("Storage denied");}});
 try{
  const session={id:"synthetic-owner"};
  const deps={auth:{},formatFirebaseUserSession:async()=>session,optionalStorageSet,
   signInWithEmailAndPassword:async()=>({user:{uid:"synthetic-owner"}}),
   GoogleAuthProvider:class{setCustomParameters(){}},signInWithPopup:async()=>({user:{uid:"synthetic-owner"}})};
  for(const fn of ["firebaseSignIn","firebaseSignInWithGoogle"]){
   const decl=source.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text===fn);
   assert.ok(decl);
   const js=ts.transpileModule(decl.getText(source).replace(/^export /,""),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
   const invoke=new Function(...Object.keys(deps),js+"\nreturn "+fn)(...Object.values(deps));
   assert.equal(await invoke("fixture@example.invalid","fixture-pw"),session);
  }
 }finally{if(original)Object.defineProperty(globalThis,"localStorage",original);else delete globalThis.localStorage;}
});
