import express from "express";
import http from "node:http";
import { httpServerHandler } from "cloudflare:node";
import { createApiAdmission } from "../../dist/middleware/apiAdmission.js";
const app=express();
app.use(createApiAdmission());
app.get("/probe",(_req,res)=>res.json({marker:"PG7_CONTROL",strict:process.env.LOCALEATS_PREVIEW_READ_ONLY==="true"}));
export default httpServerHandler(http.createServer(app));
