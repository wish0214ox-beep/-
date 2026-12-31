import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(SUPABASE_URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = {
  "Access-Control-Allow-Origin": "https://wish0214ox-beep.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-knowledge-cron",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin"
};
const reply = (data: unknown, status=200) => new Response(JSON.stringify(data), {
  status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});
const text = (s:string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1")
 .replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi," ")
 .replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/gi,"&")
 .replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&quot;/gi,'"')
 .replace(/&#39;|&apos;/gi,"'").replace(/\s+/g," ").trim();
function safeUrl(raw:string) {
 const u=new URL(raw); const h=u.hostname.toLowerCase().replace(/^\[|\]$/g,"");
 if(!["http:","https:"].includes(u.protocol)||u.username||u.password) throw new Error("只允許一般 HTTP／HTTPS 公開網址。");
 if(!h||h==="localhost"||h.endsWith(".localhost")||h.endsWith(".local")||h.endsWith(".internal")||h==="metadata.google.internal"||h==="0.0.0.0"||h==="::1"||h.startsWith("fc")||h.startsWith("fd")||h.startsWith("fe80:")) throw new Error("為避免 SSRF，不允許本機或內網網址。");
 const m=h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
 if(m){const a=+m[1],b=+m[2];if([0,10,127,224,255].includes(a)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127))throw new Error("不允許私有或保留 IP。");}
 u.hash="";return u;
}
function ipv4Public(ip:string) {
 const p=ip.split(".").map(Number);
 if(p.length!==4||p.some(x=>!Number.isInteger(x)||x<0||x>255))return false;
 const [a,b,c]=p;
 if(a===0||a===10||a===127||a>=224)return false;
 if(a===100&&b>=64&&b<=127)return false;
 if(a===169&&b===254)return false;
 if(a===172&&b>=16&&b<=31)return false;
 if(a===192&&(b===0||b===168))return false;
 if(a===192&&b===0&&c===0)return false;
 if(a===198&&(b===18||b===19||b===51))return false;
 if(a===203&&b===0&&c===113)return false;
 return true;
}
function ipv6Public(ip:string) {
 const s=ip.toLowerCase().split("%")[0];
 if(s==="::"||s==="::1"||s.startsWith("::ffff:"))return false;
 // Only global-unicast 2000::/3; exclude documentation and transition ranges.
 if(!/^[23]/.test(s))return false;
 if(s.startsWith("2001:db8:")||s.startsWith("2002:"))return false;
 return true;
}
async function assertPublicHost(u:URL) {
 const host=u.hostname.toLowerCase().replace(/^\\[|\\]$/g,"");
 if(/^\\d{1,3}(?:\\.\\d{1,3}){3}$/.test(host)){
  if(!ipv4Public(host))throw new Error("不允許私有或保留 IP。");
  return;
 }
 if(host.includes(":")){
  if(!ipv6Public(host))throw new Error("不允許非公開 IPv6 位址。");
  return;
 }
 let addresses:string[]=[];
 try{
  const [a,aaaa]=await Promise.allSettled([
   Deno.resolveDns(host,"A"),
   Deno.resolveDns(host,"AAAA")
  ]);
  if(a.status==="fulfilled")addresses.push(...a.value);
  if(aaaa.status==="fulfilled")addresses.push(...aaaa.value);
 }catch{}
 if(!addresses.length)throw new Error("無法安全確認來源網域的 DNS 位址，已拒絕連線。");
 for(const ip of addresses){
  const v4=ip.includes(".")&&!ip.includes(":");
  if(v4?!ipv4Public(ip):!ipv6Public(ip))throw new Error("來源網域解析到非公開 IP，已阻擋以避免 SSRF。");
 }
}
async function getPublic(raw:string) {
 let u=safeUrl(raw);
 for(let i=0;i<4;i++){
  await assertPublicHost(u);
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000);
  let r:Response;
  try{r=await fetch(u.toString(),{redirect:"manual",signal:ctl.signal,headers:{
    "User-Agent":"MyAI-KnowledgeBot/1.0 (+https://wish0214ox-beep.github.io/-/)",
    "Accept":"text/html,application/rss+xml,application/atom+xml,application/xml,text/xml,text/plain;q=0.9,*/*;q=0.5"
  }});}finally{clearTimeout(timer);}
  if([301,302,303,307,308].includes(r.status)){const loc=r.headers.get("location");if(!loc)return r;u=safeUrl(new URL(loc,u).toString());continue;}
  return r;
 }
 throw new Error("網址重新導向過多。");
}
async function robotsAllowed(u:URL) {
 try{
  const r=await getPublic(new URL("/robots.txt",u.origin).toString());
  if(r.status===404)return true;if(!r.ok)return r.status>=500?false:true;
  const lines=(await r.text()).slice(0,100000).split(/\r?\n/);let active=false;const disallow:string[]=[];
  for(const line of lines){const i=line.indexOf(":");if(i<0)continue;const k=line.slice(0,i).trim().toLowerCase(),v=line.slice(i+1).trim();
   if(k==="user-agent")active=v==="*"||v.toLowerCase().includes("myai");
   else if(active&&k==="disallow"&&v)disallow.push(v);
   else if(active&&k==="allow"&&v){for(let j=disallow.length-1;j>=0;j--)if(v.startsWith(disallow[j]))disallow.splice(j,1);}
  }
  return !disallow.some(p=>u.pathname.startsWith(p));
 }catch{return false;}
}
async function checkedPage(raw:string) {
 const u=safeUrl(raw);if(!(await robotsAllowed(u)))throw new Error("robots.txt 不允許抓取此網址。");
 const r=await getPublic(u.toString());if(!r.ok)throw new Error("來源回應 HTTP "+r.status);
 const body=(await r.text()).slice(0,1500000);
 return {u,body,type:r.headers.get("content-type")||"",etag:r.headers.get("etag"),modified:r.headers.get("last-modified")};
}
function val(block:string,name:string){const m=block.match(new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)<\\/"+name+">","i"));return m?text(m[1]):"";}
function feedItems(xml:string,base:URL){
 return [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)].slice(0,25).map(m=>{
  const b=m[2],atom=b.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/i),href=atom?.[1]||val(b,"link")||val(b,"guid");
  try{return {url:new URL(href,base).toString(),title:val(b,"title"),excerpt:(val(b,"description")||val(b,"summary")||val(b,"content:encoded")||val(b,"content")).slice(0,3500),published_at:val(b,"pubDate")||val(b,"published")||val(b,"updated")||null};}catch{return null;}
 }).filter(Boolean) as any[];
}
function sitemapUrls(xml:string,base:URL){return [...xml.matchAll(/<loc[^>]*>([\s\S]*?)<\/loc>/gi)].slice(0,20).map(m=>{try{return new URL(text(m[1]),base).toString();}catch{return "";}}).filter(Boolean);}
function htmlInfo(html:string,url:string){
 const title=text((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||"")||url;
 const desc=text((html.match(/<meta\b(?=[^>]*(?:name|property)=["'](?:description|og:description)["'])(?=[^>]*content=["']([^"']*)["'])[^>]*>/i)||[])[1]||"");
 const main=(html.match(/<(?:main|article)\b[^>]*>([\s\S]*?)<\/(?:main|article)>/i)||[])[1]||html;
 const content=text(main).slice(0,12000);
 const links=[...html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>/gi)].slice(0,160).map(m=>{try{return new URL(m[1],url).toString();}catch{return "";}}).filter(Boolean);
 return {title,excerpt:(desc||content).slice(0,3500),content,links};
}
async function hash(s:string){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
function analyzeKnowledge(title:string,excerpt:string,content:string){
 const raw=(title+" "+excerpt+" "+content).toLowerCase();
 const rules:[string,string[]][]=[
  ["人工智慧",["artificial intelligence","machine learning","deep learning","llm","大型語言模型","人工智慧","生成式","神經網路","機器學習"]],
  ["資安",["cybersecurity","security","vulnerability","cve-","資安","網路安全","漏洞","駭客","惡意程式"]],
  ["科技",["technology","software","programming","developer","github","open source","科技","軟體","程式","開源","開發者"]],
  ["財經",["finance","economy","market","stock","investment","財經","經濟","股市","投資","金融"]],
  ["科學研究",["research","study","paper","arxiv","experiment","研究","論文","實驗","科學"]],
  ["太空",["nasa","space","astronomy","planet","satellite","太空","航太","衛星","天文","火星"]],
  ["國際",["world","international","government","election","外交","國際","政治","政府","選舉"]],
  ["生活文化",["culture","health","lifestyle","travel","food","文化","生活","健康","旅遊","美食"]]
 ];
 const matched=rules.filter(([,words])=>words.some(w=>raw.includes(w))).map(([name])=>name);
 const category=matched[0]||"綜合資訊";
 const sentences=(excerpt+" "+content).replace(/\s+/g," ").split(/(?<=[。！？.!?])\s*/).map(s=>s.trim()).filter(s=>s.length>=24);
 const summary=sentences.slice(0,2).join(" ").slice(0,420)||(excerpt||content||title).slice(0,240);
 return {category,summary,tags:matched.slice(0,5),summary_method:"extractive-v1",analyzed_at:new Date().toISOString()};
}
async function saveDoc(owner:string,source:any,x:any){
 const canonical=safeUrl(x.url).toString(),content=String(x.content||x.excerpt||"").slice(0,12000),title=String(x.title||canonical).slice(0,500),excerpt=String(x.excerpt||content).slice(0,3500);
 if(!content.trim()&&!title.trim())return "skipped";
 const digest=await hash(title+"\n"+excerpt+"\n"+content),analysis=analyzeKnowledge(title,excerpt,content);
 const {data:old,error:look}=await db.from("knowledge_documents").select("id,content_hash,metadata").eq("owner_id",owner).eq("canonical_url",canonical).maybeSingle();
 if(look)throw look;if(old?.content_hash===digest){if(old?.metadata?.v!==2){const {error:me}=await db.from("knowledge_documents").update({metadata:{crawler:"myai-knowledge-hub",v:2,...analysis}}).eq("id",old.id).eq("owner_id",owner);if(me)throw me;}return "unchanged";}
 const {error}=await db.from("knowledge_documents").upsert({owner_id:owner,source_id:source.id,canonical_url:canonical,url:canonical,title,excerpt,content,content_hash:digest,published_at:x.published_at||null,fetched_at:new Date().toISOString(),visibility:"public",metadata:{crawler:"myai-knowledge-hub",v:2,...analysis,source_name:source.title||new URL(source.url).hostname,source_url:source.url}},{onConflict:"owner_id,canonical_url"});
 if(error)throw error;return old?"updated":"added";
}
async function syncSource(source:any,owner:string){
 const {data:run,error:re}=await db.from("knowledge_ingest_runs").insert({owner_id:owner,source_id:source.id,status:"running"}).select("id").single();if(re)throw re;
 let seen=0,added=0,updated=0;
 try{
  const first=await checkedPage(source.url),base=first.u,body=first.body;
  // Respect feed publishers' reuse terms: keep these sources to feed-provided titles, excerpts and links.
  const feedOnlyHosts=["feeds.feedburner.com","www.who.int","news.un.org","www.wto.org","www.worldbank.org","www.president.gov.tw","earthquake.usgs.gov"];
  const isFeedOnly=feedOnlyHosts.includes(base.hostname.toLowerCase());
  const isCnaFeed=base.hostname.toLowerCase()==="feeds.feedburner.com" && base.pathname.toLowerCase().startsWith("/rsscna/");
  const feed=/<(?:rss|feed)\b/i.test(body)||/rss|atom|xml/i.test(first.type)||source.source_type==="rss";
  const map=/<(?:urlset|sitemapindex)\b/i.test(body)||source.source_type==="sitemap";
  let items:any[]=[];
  if(feed)items=feedItems(body,base);
  else if(map)items=sitemapUrls(body,base).filter(x=>new URL(x).hostname===base.hostname).slice(0,12).map(url=>({url,title:url}));
  else{const page=htmlInfo(body,source.url);items=[{url:source.url,...page}];const internal=[...new Set(page.links.filter(x=>{try{return new URL(x).hostname===base.hostname&&new URL(x).pathname!==base.pathname;}catch{return false;}}))].slice(0,5);items.push(...internal.map(url=>({url,title:url})));}
  if(!items.length&&feed)items=[{url:source.url,title:base.hostname,excerpt:text(body).slice(0,3000),content:text(body).slice(0,8000)}];
  const unique=[...new Map(items.map(x=>[x.url,x])).values()].slice(0,12);
  for(const item of unique){
   let doc=item;
   try{if(!isFeedOnly&&!isCnaFeed&&item.url!==source.url&&new URL(item.url).hostname===base.hostname&&(!item.content||item.content.length<250)){
    const page=await checkedPage(item.url);if(!/<(?:rss|feed|urlset)\b/i.test(page.body)){const info=htmlInfo(page.body,item.url);doc={...item,title:item.title&&item.title!==item.url?item.title:info.title,excerpt:item.excerpt||info.excerpt,content:info.content};}
   }}catch{/* Keep published feed excerpt if the article is inaccessible. */}
   const result=await saveDoc(owner,source,{...doc,title:doc.title||doc.url});seen++;if(result==="added")added++;if(result==="updated")updated++;
  }
  await db.from("knowledge_sources").update({title:source.title||base.hostname,last_fetched_at:new Date().toISOString(),next_fetch_at:new Date(Date.now()+Math.max(5,source.poll_interval_minutes||5)*60000).toISOString(),last_status:"success",last_error:null,etag:first.etag,last_modified:first.modified,updated_at:new Date().toISOString()}).eq("id",source.id);
  await db.from("knowledge_ingest_runs").update({status:"success",pages_seen:seen,documents_added:added,documents_updated:updated,finished_at:new Date().toISOString()}).eq("id",run.id);
  return {source_id:source.id,status:"success",pages_seen:seen,documents_added:added,documents_updated:updated};
 }catch(e){
  const msg=String(e?.message||e).slice(0,900);
  await db.from("knowledge_sources").update({last_status:"error",last_error:msg,next_fetch_at:new Date(Date.now()+15*60000).toISOString(),updated_at:new Date().toISOString()}).eq("id",source.id);
  await db.from("knowledge_ingest_runs").update({status:"failed",pages_seen:seen,documents_added:added,documents_updated:updated,error_message:msg,finished_at:new Date().toISOString()}).eq("id",run.id);
  return {source_id:source.id,status:"failed",error:msg};
 }
}

function parseCsvRows(input:string){
 const rows:string[][]=[];let row:string[]=[],field="",quoted=false;
 for(let i=0;i<input.length;i++){const ch=input[i];
  if(quoted){if(ch==='"'&&input[i+1]==='"'){field+='"';i++;}else if(ch==='"')quoted=false;else field+=ch;}
  else if(ch==='"')quoted=true;
  else if(ch===","){row.push(field);field="";}
  else if(ch==="\\n"){row.push(field.replace(/\\r$/,""));if(row.some(x=>x.trim()))rows.push(row);row=[];field="";}
  else field+=ch;
 }
 row.push(field.replace(/\\r$/,""));if(row.some(x=>x.trim()))rows.push(row);
 return rows;
}
function csvVal(row:string[],headers:string[],patterns:RegExp[]){
 const i=headers.findIndex(h=>patterns.some(p=>p.test(h.toLowerCase().replace(/[\\s_()（）-]/g,""))));
 return i>=0?String(row[i]||"").trim():"";
}

async function importTaiwanOpenDataIds(owner:string,startId:number,limit:number){
 const apiBase="https://data.gov.tw/api/v2/rest/dataset/";
 const apiUrl=apiBase+String(startId);
 if(!(await robotsAllowed(new URL(apiUrl))))throw new Error("政府資料開放平臺 robots.txt 不允許抓取 API。");
 const catalogUrl="https://data.gov.tw/datasets/export/csv?order=pubdate&qs=&type=dataset&uid=";
 const {data:source,error:se}=await db.from("knowledge_sources").select("id,title,url").eq("owner_id",owner).eq("normalized_url",catalogUrl).maybeSingle();
 if(se)throw se;if(!source)throw new Error("找不到政府資料目錄來源。");
 const ids=Array.from({length:limit},(_,i)=>startId+i);
 const fetched=await Promise.all(ids.map(async id=>{
  try{
   const r=await getPublic(apiBase+id);if(!r.ok)return null;
   const raw=await r.json();const d=raw?.result||raw?.data||raw;
   if(!d||raw?.success===false||!d.title)return null;
   const title=String(d.title||"").trim(),description=String(d.description||d.notes||"").trim();
   const publisher=String(d.publisher||d.organization||d.dataProvider||"").trim();
   const license=String(d.license||"").trim(),cost=String(d.cost||"").trim();
   if(!title||!(license==="1"||/^(free|免費|政府資料開放授權)/i.test(license)))return null;
   if(cost&&!/^(free|免費|0)$/i.test(cost))return null;
   const dist=Array.isArray(d.distribution)?d.distribution:[];
   const resources=dist.map((x:any)=>String(x.resourceDownloadUrl||x.downloadURL||"")).filter(Boolean).slice(0,5);
   const fields=String(d.fieldDescription||d.notes||"").trim();
   const frequency=typeof d.updateFrequency==="string"?d.updateFrequency:(d.updateFrequency&&typeof d.updateFrequency==="object"?[d.updateFrequency.Frequency,d.updateFrequency.unittime].filter(Boolean).join(""):"");
   const content=[title,description,fields,publisher?"資料提供機關："+publisher:"",license?"授權方式："+license:"",frequency?"更新頻率："+frequency:"",resources.length?"資料資源網址："+resources.join("；"):"","來源：政府資料開放平臺。此筆為官方資料集詮釋資料，實際資料請至原始頁面查閱。"].filter(Boolean).join("\n").slice(0,12000);
   const page="https://data.gov.tw/dataset/"+(d.datasetId||id);
   return {owner_id:owner,source_id:source.id,canonical_url:page,url:page,title,excerpt:content.slice(0,3500),content,content_hash:await hash(title+"\n"+content),visibility:"public",language:"zh",metadata:{crawler:"myai-knowledge-hub",v:2,category:"政府開放資料",tags:["政府資料","開放資料",publisher].filter(Boolean),summary:description.slice(0,420)||title,summary_method:"catalog-metadata",source_name:"政府資料開放平臺",source_url:catalogUrl,original_dataset_id:String(d.datasetId||id),original_resource_url:resources[0]||"",license,publisher,update_frequency:frequency||null}};
  }catch{return null;}
 }));
 const records=fetched.filter(Boolean) as any[];
 let added=0;
 for(let i=0;i<records.length;i+=40){
  const batch=records.slice(i,i+40);
  const {data:before,error:be}=await db.from("knowledge_documents").select("canonical_url").eq("owner_id",owner).in("canonical_url",batch.map(x=>x.canonical_url));
  if(be)throw be;const old=new Set((before||[]).map((x:any)=>x.canonical_url));
  const {error}=await db.from("knowledge_documents").upsert(batch,{onConflict:"owner_id,canonical_url"});if(error)throw error;
  added+=batch.filter(x=>!old.has(x.canonical_url)).length;
 }
 return {id_range:[startId,startId+limit-1],api_records_found:records.length,new_documents:added,source:"data.gov.tw",visibility:"public",license_filter:"free/open license only"};
}

async function action(name:string,p:any,owner:string|null){
 if(name==="import_open_data_ids"){return await importTaiwanOpenDataIds("6008e184-c1d2-4939-a130-73c02f549025",Math.max(1,Number(p.start_id)||161170),Math.max(1,Math.min(80,Number(p.limit)||60)));}
 if(name==="sync_due"){
  const {data,error}=await db.from("knowledge_sources").select("*").eq("active",true).lte("next_fetch_at",new Date().toISOString()).order("next_fetch_at").limit(6);if(error)throw error;
  const results=[];for(const s of data||[]){
   const {data:allowed,error:limitError}=await db.rpc("consume_knowledge_rate_limit",{
    p_subject:s.owner_id,p_bucket:"sync",p_limit:6,p_window_seconds:600
   });
   if(limitError||allowed!==true){
    // Defer skipped sources so a rate-limited owner does not permanently starve later feeds.
    await db.from("knowledge_sources").update({
     next_fetch_at:new Date(Date.now()+(limitError?5:10)*60000).toISOString(),
     last_status:"pending",
     last_error:limitError?"rate limit check unavailable":"owner sync rate limit reached"
    }).eq("id",s.id);
    results.push({source_id:s.id,status:"skipped",error:limitError?"rate limit check unavailable":"owner sync rate limit reached"});
    continue;
   }
   results.push(await syncSource(s,s.owner_id));
  }
  const {data:pending,error:pe}=await db.from("knowledge_documents").select("id,owner_id,title,excerpt,content,metadata").neq("metadata->>v","2").limit(50);if(pe)throw pe;
  let reclassified=0;
  for(const doc of pending||[]){
   const analysis=analyzeKnowledge(String(doc.title||""),String(doc.excerpt||""),String(doc.content||""));
   const {error:ue}=await db.from("knowledge_documents").update({metadata:{...(doc.metadata||{}),crawler:"myai-knowledge-hub",v:2,...analysis}}).eq("id",doc.id).eq("owner_id",doc.owner_id);
   if(!ue)reclassified++;
  }
  return {processed:results.length,results,reclassified};
 }
 if(!owner)throw new Error("請先登入雲端知識庫。");
 if(name==="list_sources"){const {data,error}=await db.from("knowledge_sources").select("id,url,title,source_type,active,poll_interval_minutes,last_fetched_at,next_fetch_at,last_status,last_error,created_at").eq("owner_id",owner).order("created_at",{ascending:false});if(error)throw error;return {sources:data||[]};}
 if(name==="list_documents"){const {data,error}=await db.from("knowledge_documents").select("id,source_id,title,url,excerpt,published_at,fetched_at,visibility,metadata").eq("owner_id",owner).order("fetched_at",{ascending:false}).limit(30);if(error)throw error;return {documents:data||[]};}
 if(name==="add_source"){
  const u=safeUrl(String(p.url||"")),url=u.toString();
  const {data,error}=await db.from("knowledge_sources").insert({owner_id:owner,url,normalized_url:url,title:u.hostname,source_type:["auto","rss","sitemap","page"].includes(p.source_type)?p.source_type:"auto",poll_interval_minutes:Math.max(5,Math.min(1440,Number(p.poll_interval_minutes)||5)),next_fetch_at:new Date().toISOString()}).select("*").single();
  if(error){if(error.code==="23505")throw new Error("這個來源已經加入過了。");throw error;}
  return {source:data,sync:p.defer_sync?null:await syncSource(data,owner)};
 }
 if(name==="sync_source"){const {data,error}=await db.from("knowledge_sources").select("*").eq("id",String(p.source_id||"")).eq("owner_id",owner).maybeSingle();if(error)throw error;if(!data)throw new Error("找不到來源");return await syncSource(data,owner);}
 if(name==="sync_all"){const {data,error}=await db.from("knowledge_sources").select("*").eq("owner_id",owner).eq("active",true).order("next_fetch_at").limit(10);if(error)throw error;const results=[];for(const s of data||[])results.push(await syncSource(s,owner));return {processed:results.length,results};}
 if(name==="toggle_source"){const {data,error}=await db.from("knowledge_sources").update({active:!!p.active,next_fetch_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",String(p.source_id||"")).eq("owner_id",owner).select("id,active").maybeSingle();if(error)throw error;if(!data)throw new Error("找不到來源");return {source:data};}
 if(name==="delete_source"){const {error}=await db.from("knowledge_sources").delete().eq("id",String(p.source_id||"")).eq("owner_id",owner);if(error)throw error;return {ok:true};}
 if(name==="search"){const q=String(p.query||"").trim().slice(0,300);if(!q)return {results:[]};const {data,error}=await db.rpc("search_knowledge_documents",{p_owner_id:owner,search_query:q,match_count:Math.max(1,Math.min(20,Number(p.limit)||10))});if(error)throw error;const rows=data||[];if(!rows.length)return {results:[]};const ids=rows.map((x:any)=>x.document_id);const {data:meta,error:me}=await db.from("knowledge_documents").select("id,metadata").in("id",ids).eq("owner_id",owner);if(me)throw me;const byId=new Map((meta||[]).map((x:any)=>[x.id,x.metadata]));return {results:rows.map((x:any)=>({...x,metadata:byId.get(x.document_id)||{}}))};}
 throw new Error("不支援的操作。");
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  const origin=req.headers.get("origin");if(origin&&origin!=="https://wish0214ox-beep.github.io"&&!/^http:\/\/localhost(:\d+)?$/.test(origin))return reply({error:"Origin not allowed"},403);
  const p=await req.json(),name=String(p.action||"");let owner:string|null=null;
  const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
  if(token){const {data,error}=await db.auth.getUser(token);if(error||!data.user)return reply({error:"登入已過期，請重新登入。"},401);owner=data.user.id;}
  if(name==="sync_due"||name==="import_open_data_catalog"||name==="import_open_data_ids"){const supplied=req.headers.get("x-knowledge-cron")||"";const {data,error}=await db.rpc("verify_knowledge_cron_secret",{provided_secret:supplied});if(error||data!==true)return reply({error:"排程驗證失敗"},401);}
  else {
   if(!owner)return reply({error:"請先登入雲端知識庫。"},401);
   const expensive=["add_source","sync_source","sync_all"].includes(name);
   const {data,error}=await db.rpc("consume_knowledge_rate_limit",{
    p_subject:owner,p_bucket:expensive?"sync":"api",
    p_limit:expensive?6:120,p_window_seconds:expensive?600:60
   });
   if(error)return reply({error:"目前無法確認請求限制，請稍後再試。"},503);
   if(data!==true)return reply({error:"操作太頻繁，請稍後再試。"},429);
  }
  return reply(await action(name,p,owner));
 }catch(e){return reply({error:String(e?.message||e).slice(0,1200)},400);}
});
