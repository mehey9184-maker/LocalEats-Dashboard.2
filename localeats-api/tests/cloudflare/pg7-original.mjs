import http from "node:http";
import { httpServerHandler } from "cloudflare:node";
import app from "../../dist/server.js";
export default httpServerHandler(http.createServer(app));
