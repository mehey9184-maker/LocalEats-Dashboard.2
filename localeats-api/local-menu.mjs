// Single-shop development server. No production API, database SDK or credentials.
import {DatabaseSync} from "node:sqlite";
import {createServer} from "node:http";
import {readFileSync, mkdirSync} from "node:fs";
import {gzipSync} from "node:zlib";
import {fileURLToPath} from "node:url";
import {resolve,extname} from "node:path";

const root=fileURLToPath(new URL("../",import.meta.url));
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const api="/api/local/menu";
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const fields=["expected_revision","name","category","description","price","stock_quantity","is_available","dietary_tags"];
function validate(body) {
  if (!body || typeof body!=="object" || Object.keys(body).length!==fields.length ||
      !fields.every(key=>Object.hasOwn(body,key))) fail(422,"Unexpected or missing menu fields.");
  const {expected_revision:rev,price,stock_quantity:stock,dietary_tags:tags}=body;
  if (!Number.isSafeInteger(rev)||rev<0) fail(422,"Invalid revision.");
  if (!Number.isFinite(price)||price<0||price>1000000||Math.round(price*100)/100!==price)
    fail(422,"Use a non-negative price with at most two decimal places.");
  if (stock!==null && (!Number.isSafeInteger(stock)||stock<0||stock>1000000)) fail(422,"Use a whole stock quantity.");
  if (typeof body.is_available!=="boolean") fail(422,"Invalid availability.");
  if (!Array.isArray(tags)||tags.length>12||new Set(tags).size!==tags.length||
      tags.some(t=>typeof t!=="string"||!t.trim()||t.length>40)) fail(422,"Invalid dietary flags.");
  for (const [key,max] of [["name",100],["category",60],["description",1000]]) {
    const s=body[key];
    if(typeof s!=="string" || s.length>max || (key!=="description"&&!s.trim())) fail(422,"Invalid "+key+".");
  }
  return JSON.stringify({name:body.name.trim(),category:body.category.trim(),description:body.description.trim(),
    price,stock_quantity:stock,is_available:stock!==0 && body.is_available,dietary_tags:tags});
}

async function readBody(req) {
  if (req.headers["content-type"]?.split(";")[0]!=="application/json") fail(415,"Expected JSON.");
  const chunks=[];
  let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>16384) fail(413,"Menu item too large.");
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()); }
  catch {fail(400,"Invalid JSON.")}
}

export function menuServer(database) {
  const db=new DatabaseSync(database);
  db.exec("CREATE TABLE IF NOT EXISTS menu(id TEXT PRIMARY KEY, revision INTEGER NOT NULL, item TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL)");
  const all=db.prepare("SELECT * FROM menu ORDER BY rowid DESC");
  const one=db.prepare("SELECT * FROM menu WHERE id=?");
  const put=db.prepare("INSERT INTO menu VALUES(?,1,?,?,?) ON CONFLICT(id) DO UPDATE SET item=excluded.item, updated=excluded.updated, revision=menu.revision+1");
  const row=r=>({...JSON.parse(r.item),id:r.id,revision:r.revision,shop_id:"local",image_url:"",created_at:r.created,updated_at:r.updated});
  function write(id,body) {
    const item=validate(body);
    db.exec("BEGIN IMMEDIATE");
    try {
      const previous=one.get(id);
      const revision=previous?.revision??0;
      // A retry after response loss can only confirm the identical next version.
      const replayed=revision===body.expected_revision+1 && previous?.item===item;
      if (!replayed) {
        if (revision!==body.expected_revision) fail(409,"Item changed. Cancel and reopen it to review the latest version.");
        const now=new Date().toISOString();
        put.run(id,item,now,now);
      }
      const result={item:row(one.get(id)),replayed};
      db.exec("COMMIT");
      return result;
    } catch(e) {db.exec("ROLLBACK");throw e}
  }
  const assets=new Map();
  const server=createServer(async(req,res)=>{
    const host="127.0.0.1:"+server.address().port;
    const path=req.url;
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Content-Security-Policy","default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    function json(status,value){
      res.writeHead(status,{"Content-Type":"application/json"});
      res.end(JSON.stringify(value));
    }
    try {
      if (req.headers.host!==host || (req.headers.origin && req.headers.origin!=="http://"+host)) fail(403,"Local requests only.");
      if (path===api && req.method==="GET") return json(200,{menu_items:all.all().map(row)});
      if (req.method==="PUT" && path.startsWith(api+"/")) {
        if (req.headers.origin!=="http://"+host || req.headers["x-local-menu"]!=="1") fail(403,"Use the local editor.");
        const id=path.slice(api.length+1);
        if(!uuid.test(id)) fail(400,"Invalid item ID.");
        return json(200,write(id,await readBody(req)));
      }
      if(req.method!=="GET") fail(405,"Unsupported method.");
      if(path!=="/"&&!/^\/assets\/[a-zA-Z0-9_.-]+\.(js|css|woff2|png)$/.test(path)) fail(404,"Not found.");
      const file=path==="/"?"local.html":path.slice(1);
      const type={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".woff2":"font/woff2",".png":"image/png"}[extname(file)];
      if(!assets.has(file)){
        const raw=readFileSync(resolve(root,"dist-local",file));
        assets.set(file,{raw,gzip:gzipSync(raw)});
      }
      const gzip=/\bgzip\b/.test(req.headers["accept-encoding"]??"");
      if(path!=="/") res.setHeader("Cache-Control","private, max-age=31536000, immutable");
      res.setHeader("Vary","Accept-Encoding");
      if(gzip)res.setHeader("Content-Encoding","gzip");
      res.setHeader("Content-Type",type);
      res.end(assets.get(file)[gzip?"gzip":"raw"]);
    } catch(e) {
      json(e.status??(e.code==="ENOENT"?404:500),{error:e.status?e.message:"Local menu unavailable."});
    }
  });
  server.once("close",()=>db.close());
  return server;
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  mkdirSync(resolve(root,".local-menu"),{recursive:true});
  const server=menuServer(resolve(root,".local-menu","menu.sqlite"));
  server.listen(4714,"127.0.0.1",()=>console.log("Local menu at http://127.0.0.1:4714/"));
}
