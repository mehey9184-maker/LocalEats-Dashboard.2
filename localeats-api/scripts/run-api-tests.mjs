import {readdirSync, rmSync} from "node:fs";
import {resolve,relative} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

const root=fileURLToPath(new URL("../",import.meta.url));
const src=resolve(root,"src");
const dist=resolve(root,"dist");
function discover(directory,suffix) {
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    const path=resolve(directory,entry.name);
    return entry.isDirectory()?discover(path,suffix):entry.isFile()&&entry.name.endsWith(suffix)?[path]:[];
  }).sort();
}
function run(args,env=process.env) {
  const result=spawnSync(process.execPath,args,{cwd:root,env,stdio:"inherit"});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status??1);
}

rmSync(dist,{recursive:true,force:true});
run([resolve(root,"node_modules/typescript/bin/tsc")]);
const expected=discover(src,".test.ts").map(path=>relative(src,path).replace(/\.ts$/,".js")).sort();
const files=discover(dist,".test.js");
const actual=files.map(path=>relative(dist,path)).sort();
if(!expected.length||JSON.stringify(expected)!==JSON.stringify(actual))throw Error("API test discovery differs from compiled source tests");
console.log(`Discovered all ${actual.length} compiled API test files.`);
run(["--test",...files],{
  ...process.env,
  SUPABASE_URL:"",SUPABASE_SERVICE_ROLE_KEY:"",
  FIREBASE_PROJECT_ID:"",FIREBASE_CLIENT_EMAIL:"",FIREBASE_PRIVATE_KEY:""
});
