import { httpServerHandler } from "cloudflare:node";
import "./server.js";
import { createWorkerHandler } from "./workerEdge.js";

export default createWorkerHandler(httpServerHandler({ port: 3000 }));
