import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { openReports } from './reports.ts';
const reports=openReports(process.env.REPORT_DB??'data/reports.sqlite');
const page=readFileSync(new URL('../dist/index.html',import.meta.url));
const port=Number(process.env.PORT??8787);
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const json=(code:number,value:unknown)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value))};
  try {
    const url=new URL(req.url??'/', 'http://localhost');
    if(req.method==='GET'&&url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(page)}
    if(req.method==='GET'&&/^\/assets\/[A-Za-z0-9_-]+\.(?:js|css)$/.test(url.pathname)){
      const source=readFileSync(new URL('..'+ '/dist'+url.pathname,import.meta.url));
      res.writeHead(200,{'Content-Type':url.pathname.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});
      return res.end(source);
    }
    if(req.method==='GET'&&url.pathname==='/api/reports')return json(200,reports.list());
    if(req.method==='POST'&&url.pathname==='/api/duel'){
      if(req.headers.origin && !['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin))return json(403,{error:'Same-origin requests only'});
      if(!req.headers['content-type']?.startsWith('application/json'))return json(415,{error:'JSON required'});
      let body='';
      for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>16000)return json(413,{error:'Input too large'})}
      return json(201,reports.record(JSON.parse(body)));
    }
    return json(404,{error:'Not found'});
  } catch (e) { return json(400,{error:e instanceof Error?e.message:'Invalid input'}) }
});
server.listen(port,'127.0.0.1',()=>console.log('Wizards Tavern internal demo: http://127.0.0.1:'+port));
