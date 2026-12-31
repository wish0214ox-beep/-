import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") || "";
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const allowedOrigin = "https://wish0214ox-beep.github.io";
const cors = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};
const json = (data: unknown, status=200) => new Response(JSON.stringify(data), {
  status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});
async function digest(value:string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function limit(subject:string, bucket:string, count:number, seconds:number) {
  const { data, error } = await db.rpc("consume_knowledge_rate_limit", {
    p_subject: subject, p_bucket: "api", p_limit: count, p_window_seconds: seconds
  });
  if(error) throw new Error("rate_limit_unavailable");
  return data === true;
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  if(req.method!=="POST") return json({error:"Method not allowed"},405);
  const origin=req.headers.get("origin");
  if(origin && origin!==allowedOrigin && !/^http:\/\/localhost(:\d+)?$/.test(origin)) return json({error:"Origin not allowed"},403);
  if(!GEMINI_API_KEY) return json({error:"微醺雲端 AI 尚未完成站長金鑰設定，請稍後再試。"},503);
  const forwarded=(req.headers.get("x-forwarded-for")||"").split(",").map(x=>x.trim()).filter(Boolean);
  const ip=(req.headers.get("cf-connecting-ip")||req.headers.get("x-real-ip")||forwarded.at(-1)||"unknown").trim().slice(0,100);
  const subject=await digest("myai-public-ai:"+ip);
  try {
    if(!await limit(subject+":minute", "api", 6, 60)) return json({error:"目前使用人數較多，請稍等一分鐘再試。"},429);
    if(!await limit(subject+":window", "api", 40, 600)) return json({error:"此網路的免費 AI 使用額度已暫時用完，請稍後再試。"},429);
  } catch { return json({error:"目前無法確認免費使用額度，為避免超額請稍後再試。"},503); }
  let rawBody="";
  try { rawBody=await req.text(); } catch { return json({error:"無法讀取請求內容。"},400); }
  if(new TextEncoder().encode(rawBody).byteLength>4_500_000) return json({error:"這次訊息或附件太大，請縮小附件後再試。"},413);
  let payload:any;
  try { payload=JSON.parse(rawBody); } catch { return json({error:"請求格式不正確。"},400); }
  if(payload?.action==="search") {
    const query=String(payload?.query||"").trim().slice(0,400);
    if(query.length<2) return json({error:"請輸入至少 2 個字的搜尋內容。"},400);
    let searchResponse:Response;
    try {
      searchResponse=await fetch("https://api.tavily.com/search",{
        method:"POST",
        headers:{"Content-Type":"application/json","X-Tavily-Access-Mode":"keyless"},
        body:JSON.stringify({query,search_depth:"basic",max_results:5,include_answer:true,include_raw_content:false}),
        signal:AbortSignal.timeout(25000)
      });
    } catch {
      return json({error:"目前無法連線到免費網路搜尋服務，請稍後再試。"},502);
    }
    const raw=await searchResponse.text();
    let searchData:any={};
    try { searchData=raw?JSON.parse(raw):{}; } catch { searchData={}; }
    if(!searchResponse.ok) {
      const detail=String(searchData?.detail?.error||searchData?.detail||searchData?.error||"").slice(0,300);
      const status=searchResponse.status===429?429:searchResponse.status===401?503:502;
      return json({error:searchResponse.status===429?"免費網路搜尋目前流量較高，請稍後再試。":"免費網路搜尋暫時無法使用。",detail},status);
    }
    const results=(Array.isArray(searchData.results)?searchData.results:[])
      .filter((item:any)=>item&&typeof item.url==="string"&&/^https?:\/\//i.test(item.url))
      .slice(0,5)
      .map((item:any)=>({
        title:String(item.title||item.url).slice(0,240),
        url:item.url,
        content:String(item.content||"").slice(0,5000),
        publishedDate:String(item.published_date||"").slice(0,80)
      }));
    if(!results.length&&!searchData.answer) return json({error:"沒有找到可用的搜尋結果，請換個關鍵字再試。"},404);
    return json({answer:String(searchData.answer||"").slice(0,5000),results,provider:"Tavily keyless"});
  }
  if(!Array.isArray(payload?.messages)||payload.messages.length<1||payload.messages.length>30) return json({error:"對話內容格式不正確或訊息過多。"},400);
  const messages=payload.messages.map((m:any)=>({
    role:["system","user","assistant","tool"].includes(m?.role)?m.role:"user",
    content:m?.content
  }));
  const body={model:"gemini-3.5-flash-lite",messages,temperature:0.7,max_tokens:1024,stream:payload.stream===true};
  if(Array.isArray(payload.tools)&&payload.tools.length<=12){(body as any).tools=payload.tools;(body as any).tool_choice="auto";}
  const upstream=await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",{
    method:"POST",
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+GEMINI_API_KEY},
    body:JSON.stringify(body),
    signal:AbortSignal.timeout(120000)
  });
  const responseHeaders=new Headers(cors);
  responseHeaders.set("Cache-Control","no-store");
  responseHeaders.set("Content-Type",upstream.headers.get("content-type")||"application/json");
  if(upstream.headers.get("content-type")?.includes("text/event-stream")) responseHeaders.set("Connection","keep-alive");
  if(!upstream.ok){
    const detail=(await upstream.text()).slice(0,700);
    let message="雲端模型暫時無法回應。";
    if(upstream.status===429) message="Google 免費模型目前已達速率上限，請稍後再試。";
    else if(upstream.status===403) message="Google AI Studio 未允許此專案使用免費 API。請站長檢查免費方案資格；微醺不會自動啟用付費方案。";
    else if(upstream.status===400) message="模型不接受這次訊息格式，請移除附件或縮短內容後再試。";
    return json({error:message,provider_status:upstream.status,detail},upstream.status===429?429:upstream.status===403?503:upstream.status===400?400:502);
  }
  return new Response(upstream.body,{status:upstream.status,headers:responseHeaders});
});
