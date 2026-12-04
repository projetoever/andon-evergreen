import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
const files=new Map([["/","index.html"],["/lab.css","lab.css"],["/ui.mjs","ui.mjs"],["/core.mjs","core.mjs"]]);
const mime={html:"text/html",css:"text/css",mjs:"text/javascript"};
if(process.env.NODE_ENV==="production")throw Error("Simulation cannot run in production");
const server=createServer(async(req,res)=>{res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Content-Security-Policy","default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");if(req.method!=="GET"||req.headers.host!=="127.0.0.1:8095"||!files.has(req.url)){res.writeHead(404).end();return}try{const name=files.get(req.url);const data=await readFile(new URL(name,import.meta.url));res.writeHead(200,{"Content-Type":mime[name.split(".").pop()]+"; charset=utf-8"}).end(data)}catch{res.writeHead(500).end()}});
server.listen(8095,"127.0.0.1",()=>console.log("ANDON BIO — laboratório simulado: http://127.0.0.1:8095"));
