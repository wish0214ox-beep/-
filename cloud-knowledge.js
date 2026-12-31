(() => {
"use strict";
const cfg=window.MYAI_CLOUD_CONFIG||{},$=id=>document.getElementById(id);
const endpoint=()=>cfg.supabaseUrl.replace(/\/$/,"")+"/functions/v1/knowledge-hub";
let client=null,busy=false;
const status=(m,bad=false)=>{const e=$("cloudStatus");if(e){e.textContent=m;e.dataset.state=bad?"error":"ok";}};
const visible=(e,on)=>{if(e)e.hidden=!on;};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=s=>s?new Date(s).toLocaleString("zh-TW"):"尚未同步";
async function api(action,values={}){
 const {data:{session}}=await client.auth.getSession();if(!session?.access_token)throw Error("登入已失效，請重新登入。");
 const r=await fetch(endpoint(),{method:"POST",headers:{"Content-Type":"application/json","apikey":cfg.publishableKey,"Authorization":"Bearer "+session.access_token},body:JSON.stringify({action,...values})});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||"雲端服務錯誤");return d;
}
async function busyRun(fn,msg){
 if(busy)return;busy=true;const b=document.activeElement;if(b?.tagName==="BUTTON")b.disabled=true;status(msg);
 try{await fn();}catch(e){status(e.message||String(e),true);}finally{busy=false;if(b?.isConnected)b.disabled=false;}
}
function sources(items){
 const host=$("cloudSources");host.replaceChildren();
 if(!items.length){host.innerHTML='<p class="hint">尚未加入來源。可貼上 RSS、Sitemap 或公開網站網址。</p>';return;}
 const now=Date.now();let healthy=0,stale=0,failed=0,paused=0;
 for(const s of items){
  const age=s.last_fetched_at?now-new Date(s.last_fetched_at).getTime():Infinity;
  const interval=Math.max(5,Number(s.poll_interval_minutes)||5);const threshold=Math.max(30,interval*3)*60000;
  const bad=!!s.last_error||String(s.last_status||"").includes("error")||String(s.last_status||"").includes("failed");
  const isStale=!!s.active&&(bad?false:(age>threshold||(!s.last_fetched_at&&s.next_fetch_at&&new Date(s.next_fetch_at).getTime()<now-30*60000)));
  const state=!s.active?"已暫停":bad?"同步異常":isStale?"更新逾期":"正常";
  if(!s.active)paused++;else if(bad)failed++;else if(isStale)stale++;else healthy++;
  const el=document.createElement("article");el.className="cloud-source";
  el.innerHTML='<div class="cloud-source-head"><div><strong>'+esc(s.title||s.url)+'</strong><small>'+esc(s.url)+'</small></div><span class="cloud-pill">'+state+'</span></div><small>最近同步：'+esc(date(s.last_fetched_at))+' · 每 '+s.poll_interval_minutes+' 分鐘檢查 · 狀態：'+esc(s.last_status||"尚無紀錄")+'</small>'+
   (s.last_error?'<p class="cloud-error">'+esc(s.last_error)+'</p>':'')+
   (isStale?'<p class="cloud-error">此來源超過預期更新時間，請檢查排程或來源可用性。</p>':'')+
   '<div class="cloud-actions"><button type="button" data-act="sync" data-id="'+s.id+'">立即同步</button><button type="button" data-act="toggle" data-id="'+s.id+'" data-active="'+(!s.active)+'">'+(s.active?"暫停":"啟用")+'</button><button type="button" class="danger" data-act="delete" data-id="'+s.id+'">移除</button></div>';
  host.append(el);
 }
 const summary=$("cloudHealthSummary");
 if(summary)summary.textContent='來源健康檢查：'+healthy+' 正常 · '+stale+' 更新逾期 · '+failed+' 異常 · '+paused+' 已暫停（逾期門檻為設定頻率的 3 倍，至少 30 分鐘）';
}
function docs(items,hostId="cloudDocuments",canShare=false){
 const host=$(hostId);host.replaceChildren();
 if(!items.length){host.innerHTML='<p class="hint">目前沒有資料。加入來源後便會開始收集。</p>';return;}
 for(const d of items){
  const el=document.createElement("article");el.className="cloud-document";
  el.innerHTML='<div class="cloud-doc-meta"><span class="cloud-pill">'+esc(d.metadata?.category||"待分類")+'</span>'+(d.metadata?.tags||[]).map(t=>'<span class="cloud-tag">'+esc(t)+'</span>').join("")+'</div><strong>'+esc(d.title||"未命名")+'</strong><p class="cloud-summary">'+esc(d.metadata?.summary||d.excerpt||"").slice(0,420)+'</p><a href="'+esc(d.url)+'" target="_blank" rel="noopener noreferrer">查看原始來源 ↗</a><small>'+esc(date(d.fetched_at))+'</small>';
  if(canShare){const actions=document.createElement("div");actions.className="cloud-actions";const share=document.createElement("button");share.type="button";share.dataset.docVisibility="true";share.dataset.id=d.id;share.dataset.visibility=d.visibility||"private";share.textContent=d.visibility==="public"?"改回私人":"公開分享";actions.append(share);el.append(actions);}
  host.append(el);
 }
}
const starterFeeds=[
 // 國際新聞與繁體中文
 {name:"BBC 中文（繁體）",url:"https://feeds.bbci.co.uk/zhongwen/trad/rss.xml"},
 {name:"BBC 國際新聞",url:"https://feeds.bbci.co.uk/news/world/rss.xml"},
 {name:"中央社國際",url:"https://feeds.feedburner.com/rsscna/intworld"},
 {name:"中央社科技",url:"https://feeds.feedburner.com/rsscna/technology"},
 {name:"中央社財經",url:"https://feeds.feedburner.com/rsscna/finance"},
 {name:"中央社生活",url:"https://feeds.feedburner.com/rsscna/lifehealth"},
 {name:"中央社文化",url:"https://feeds.feedburner.com/rsscna/culture"},
 // AI、軟體與開源
 {name:"OpenAI 官方消息",url:"https://openai.com/news/rss.xml"},
 {name:"Google DeepMind",url:"https://deepmind.google/blog/rss.xml"},
 {name:"Hugging Face 技術部落格",url:"https://huggingface.co/blog/feed.xml"},
 {name:"GitHub 官方部落格",url:"https://github.blog/feed/"},
 // 學術、科學、太空
 {name:"arXiv 人工智慧研究",url:"https://rss.arxiv.org/rss/cs.AI"},
 {name:"NIST 科學與技術新聞",url:"https://www.nist.gov/news-events/news/rss.xml"},
 {name:"NIST 資安研究",url:"https://www.nist.gov/news-events/cybersecurity/rss.xml"},
 {name:"NIST 資安洞察部落格",url:"https://www.nist.gov/blogs/cybersecurity-insights/rss.xml"},
 {name:"NASA 太空新聞",url:"https://www.nasa.gov/news-release/feed/"}
];async function addStarterFeeds(){
 let added=0,skipped=0,failed=[];
 for(const feed of starterFeeds){
  try{await api("add_source",{url:feed.url,source_type:"rss",poll_interval_minutes:15,defer_sync:true});added++;}
  catch(err){if(err.code==="23505"||String(err.message||err).includes("已經加入過")||String(err.message||err).toLowerCase().includes("duplicate"))skipped++;else failed.push(feed.name+": "+String(err.message||err));}
 }
 await refresh();
 status("推薦來源加入完成：新增 "+added+" 個、已存在 "+skipped+" 個。排程將於下一輪開始收集。"+(failed.length?" 失敗 "+failed.length+" 個。":""));
 if(failed.length)console.warn("Starter feed errors",failed);
}
async function refresh(){
 const [s,d]=await Promise.all([api("list_sources"),api("list_documents")]);
 sources(s.sources||[]);docs(d.documents||[],"cloudDocuments",true);
 $("cloudCounts").textContent=(s.sources||[]).length+" 個來源 · "+(d.documents||[]).length+" 篇近期資料";
 status("雲端資料庫已連線");
}
async function coreApi(action,values={}){
 const {data:{session}}=await client.auth.getSession();
 if(!session?.access_token)throw Error("請先登入站長帳號。");
 const r=await fetch(cfg.supabaseUrl.replace(/\/$/,"")+"/functions/v1/public-ai",{
  method:"POST",headers:{"Content-Type":"application/json","apikey":cfg.publishableKey,"Authorization":"Bearer "+session.access_token},
  body:JSON.stringify({action,...values})
 });
 const d=await r.json().catch(()=>({}));
 if(!r.ok){const error=new Error(d.error||"共用核心管理服務錯誤");error.status=r.status;throw error;}
 return d;
}
function corePanel(){
 let panel=$("myaiCoreAdmin");if(panel)return panel;
 panel=document.createElement("section");panel.id="myaiCoreAdmin";panel.className="core-admin-panel";panel.hidden=true;
 panel.innerHTML=`
  <div class="eyebrow">OWNER CONTROL ROOM</div><h3>微醺共用核心管理</h3>
  <p class="hint">這裡調整的是所有使用者共用的 AI 核心。儲存後，所有新請求立即採用新版；個人對話與記憶仍彼此隔離。</p>
  <div class="core-admin-grid">
   <label>AI 名稱<input id="coreDisplayName" maxlength="32"></label>
   <label>Gemini 模型 ID<input id="coreModelId" maxlength="100"></label>
   <label>Temperature（0–1.5）<input id="coreTemperature" type="number" min="0" max="1.5" step="0.05"></label>
   <label>最大輸出 tokens（128–4096）<input id="coreMaxTokens" type="number" min="128" max="4096" step="128"></label>
  </div>
  <label>共用系統指令<textarea id="coreSystemPrompt" rows="10" maxlength="12000"></textarea></label>
  <label>共用核心知識<textarea id="coreKnowledgeText" rows="9" maxlength="40000" placeholder="輸入微醺需要長期掌握的共用背景、規則、專案知識與參考資料。不要放入任何人的私人資料。"></textarea></label>
  <div class="core-admin-actions"><button type="button" id="coreReload" class="secondary">重新載入</button><button type="button" id="coreSave" class="primary">儲存並發布核心</button></div>
  <p id="coreAdminStatus" class="hint" aria-live="polite">站長核心設定尚未載入。</p>`;
 $("cloudWorkspace").prepend(panel);
 panel.querySelector("#coreReload").onclick=()=>loadCoreAdmin(true);
 panel.querySelector("#coreSave").onclick=async()=>{
  if(!confirm("這次修改會更新所有使用者接下來的新對話所使用的微醺核心，確定發布？"))return;
  const b=panel.querySelector("#coreSave");b.disabled=true;const s=panel.querySelector("#coreAdminStatus");s.textContent="正在儲存共用核心…";
  try{
   const d=await coreApi("core_save",{
    display_name:panel.querySelector("#coreDisplayName").value,
    model_id:panel.querySelector("#coreModelId").value,
    temperature:Number(panel.querySelector("#coreTemperature").value),
    max_output_tokens:Number(panel.querySelector("#coreMaxTokens").value),
    system_prompt:panel.querySelector("#coreSystemPrompt").value,
    knowledge_text:panel.querySelector("#coreKnowledgeText").value,
    version:Number(panel.dataset.version)||1
   });
   fillCore(d.core);s.textContent=d.message+" 版本 v"+d.core.version+"。";
  }catch(e){s.textContent=e.message||String(e);}
  finally{b.disabled=false;}
 };
 return panel;
}
function fillCore(core){
 const p=corePanel();
 p.querySelector("#coreDisplayName").value=core.display_name||"微醺";
 p.querySelector("#coreModelId").value=core.model_id||"gemini-3.5-flash-lite";
 p.querySelector("#coreTemperature").value=core.temperature??0.7;
 p.querySelector("#coreMaxTokens").value=core.max_output_tokens??1024;
 p.querySelector("#coreSystemPrompt").value=core.system_prompt||"";
 p.querySelector("#coreKnowledgeText").value=core.knowledge_text||"";
 p.dataset.version=core.version||1;
 p.querySelector("#coreAdminStatus").textContent="核心版本 v"+(core.version||1)+" · 最後更新："+(core.updated_at?new Date(core.updated_at).toLocaleString("zh-TW"):"未知");
}
async function loadCoreAdmin(force=false){
 const p=corePanel();if(p.dataset.loaded==="1"&&!force)return;
 try{const d=await coreApi("core_get");p.hidden=false;fillCore(d.core);p.dataset.loaded="1";}
 catch(e){if(e.status===403){p.remove();return;}p.hidden=true;console.warn("Core admin unavailable",e);}
}
function authState(user){
 visible($("cloudLoginForm"),!user);visible($("cloudWorkspace"),!!user);visible($("cloudLogout"),!!user);
 if(user){$("cloudUser").textContent=user.email||"已登入";refresh().catch(e=>status(e.message,true));loadCoreAdmin();}
 else {const p=$("myaiCoreAdmin");if(p)p.remove();status("尚未登入雲端知識庫");}
}
async function init(){
 if(!$("cloudKnowledge"))return;
 if(!cfg.supabaseUrl||!cfg.publishableKey||!window.supabase?.createClient){
  status("等待雲端資料庫設定");$("cloudSetupHint").textContent="網路資料庫程式已寫入 GitHub；完成 Supabase 專案設定後即可登入使用。";
  visible($("cloudLoginForm"),false);return;
 }
 client=window.supabase.createClient(cfg.supabaseUrl,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}});
 // Defer auth UI work until Supabase releases its internal auth lock.
 client.auth.onAuthStateChange((_event,session)=>{
  const user=session?.user||null;
  setTimeout(()=>authState(user),0);
 });
 const {data:{session},error:sessionError}=await client.auth.getSession();
 if(sessionError)status("讀取登入狀態失敗："+sessionError.message,true);
 else authState(session?.user||null);
 $("cloudLoginForm").onsubmit=e=>{e.preventDefault();busyRun(async()=>{
  const email=$("cloudEmail").value.trim().toLowerCase();
  if(!email)throw Error("請輸入電子郵件地址。");
  const {error}=await client.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:location.origin+location.pathname}});
  if(error)throw error;status("登入／註冊連結已寄出，請開啟電子郵件完成驗證。若連結已過期，請重新寄送。");
 },"正在寄送登入連結…");};
 $("cloudLogout").onclick=()=>busyRun(async()=>{
  const {error}=await client.auth.signOut({scope:"local"});
  if(error)throw error;
  authState(null);
 },"正在登出…");
 $("cloudSourceForm").onsubmit=e=>{e.preventDefault();busyRun(async()=>{
  const d=await api("add_source",{url:$("cloudSourceUrl").value.trim(),source_type:$("cloudSourceType").value,poll_interval_minutes:Number($("cloudPollMinutes").value)||5});
  $("cloudSourceUrl").value="";status(d.sync?.status==="success"?"來源已加入並完成首次同步。":"來源已加入；首次同步有錯誤，請查看來源狀態。");await refresh();
 },"正在驗證來源並執行首次同步…");};
 $("cloudRefresh").onclick=()=>busyRun(refresh,"正在重新整理…");
 $("cloudAddStarters").onclick=()=>busyRun(addStarterFeeds,"正在加入推薦來源…");
 $("cloudSyncAll").onclick=()=>busyRun(async()=>{const d=await api("sync_all");status("同步完成，處理 "+d.processed+" 個來源。");await refresh();},"正在同步全部來源…");
 $("cloudSearchForm").onsubmit=e=>{e.preventDefault();busyRun(async()=>{
  const d=await api("search",{query:$("cloudSearchQuery").value,limit:15});docs(d.results||[],"cloudSearchResults");status("搜尋完成，找到 "+(d.results||[]).length+" 筆資料。");
 },"正在搜尋資料庫…");};
 $("publicKnowledgeSearch").onsubmit=e=>{e.preventDefault();busyRun(async()=>{
  const query=$("publicKnowledgeQuery").value.trim();
  const {data,error}=await client.rpc("search_public_knowledge_documents",{search_query:query,match_count:20});
  if(error)throw error;
  docs(data||[],"publicKnowledgeResults");
  $("publicKnowledgeStatus").textContent="搜尋完成，共找到 "+(data||[]).length+" 筆公開文件。";
 },"正在搜尋公開知識…");};
 $("cloudDocuments").onclick=e=>{
  const b=e.target.closest("button[data-doc-visibility]");if(!b)return;
  busyRun(async()=>{
   const next=b.dataset.visibility==="public"?"private":"public";
   if(next==="public"&&!confirm("確定公開這份文件？公開後，任何訪客都可以搜尋並閱讀這份文件的摘要與內容。"))return;
   const {error}=await client.from("knowledge_documents").update({visibility:next}).eq("id",b.dataset.id).select("id,visibility").single();
   if(error)throw error;
   status(next==="public"?"文件已公開分享。":"文件已改回私人。");await refresh();
  },"正在更新分享權限…");
 };
 $("cloudSources").onclick=e=>{
  const b=e.target.closest("button[data-act]");if(!b)return;
  busyRun(async()=>{
   const id=b.dataset.id;
   if(b.dataset.act==="sync"){const r=await api("sync_source",{source_id:id});if(r.status!=="success")status("同步失敗："+(r.error||"未知錯誤"),true);}
   if(b.dataset.act==="toggle")await api("toggle_source",{source_id:id,active:b.dataset.active==="true"});
   if(b.dataset.act==="delete"){if(!confirm("移除此來源及其收集文章？此動作無法復原。"))return;await api("delete_source",{source_id:id});}
   await refresh();
  },"正在處理資料來源…");
 };
}

const newsState={items:[],loadedAt:0,busy:false};
function newsEsc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function newsDate(value){if(!value)return "時間未提供";const d=new Date(value);return Number.isNaN(d.getTime())?"時間未提供":d.toLocaleString("zh-TW",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});}
function newsCanonicalUrl(item){
 try{
  const u=new URL(item.url);u.hash="";
  for(const key of [...u.searchParams.keys()])if(/^utm_/i.test(key)||["fbclid","gclid","at_medium","at_campaign"].includes(key))u.searchParams.delete(key);
  u.searchParams.sort();return u.origin+u.pathname+u.search;
 }catch{return String(item.url||item.id||"");}
}
function newsEventTokens(item){
 const meta=item.metadata||{},provided=Array.isArray(meta.event_keywords)?meta.event_keywords:[];
 if(provided.length)return new Set(provided.map(x=>String(x).toLowerCase()).filter(x=>x.length>=2));
 const title=String(item.title||"").toLowerCase();
 const words=title.match(/[a-z]{3,}|[\u3400-\u9fff]{2,}/g)||[];
 const stop=new Set(["the","and","for","with","from","that","this","have","will","into","about","after","before","over","under","news","update","says","said","報導","表示","指出","最新","今天","昨日","新聞"]);
 const tokens=[];
 for(const word of words){
  if(/^[a-z]/.test(word)){if(!stop.has(word))tokens.push(word);}
  else for(let i=0;i<word.length-1;i++){const t=word.slice(i,i+2);if(!stop.has(t))tokens.push(t);}
 }
 return new Set(tokens);
}
function newsEventSimilarity(a,b){
 const aa=newsEventTokens(a),bb=newsEventTokens(b);
 if(aa.size<2||bb.size<2)return 0;
 let common=0;for(const token of aa)if(bb.has(token))common++;
 const overlap=common/Math.min(aa.size,bb.size),jaccard=common/(aa.size+bb.size-common);
 return common>=2&&overlap>=0.72&&jaccard>=0.42?overlap:0;
}
function newsCompareTokens(item){
 const text=String(item.title||"")+" "+String(item.metadata?.news_summary||item.excerpt||"");
 const matches=text.toLowerCase().match(/[a-z]{3,}|[\u3400-\u9fff]{2,}/g)||[];
 const stop=new Set(["the","and","for","with","from","that","this","have","will","into","about","after","before","over","under","news","update","says","said","報導","表示","指出","最新","今天","昨日","新聞","相關","進行"]);
 const out=new Set();
 for(const word of matches){
  if(/^[a-z]/.test(word)){if(!stop.has(word))out.add(word);}
  else for(let i=0;i<word.length-1;i++){const token=word.slice(i,i+2);if(!stop.has(token))out.add(token);}
 }
 return out;
}
function renderNewsRelatedEvents(event,events){
 const currentTime=new Date(event.primary.published_at||event.primary.fetched_at||0).getTime();
 const currentTokens=new Set(event.items.flatMap(item=>[...newsCompareTokens(item)]));
 if(!Number.isFinite(currentTime)||currentTokens.size<3)return null;
 const frequency=new Map();
 for(const candidate of events){
  const tokens=new Set(candidate.items.flatMap(item=>[...newsCompareTokens(item)]));
  for(const token of tokens)frequency.set(token,(frequency.get(token)||0)+1);
 }
 const rareCurrent=new Set([...currentTokens].filter(token=>(frequency.get(token)||0)<=Math.max(3,Math.ceil(events.length*.2))));
 const matches=[];
 for(const candidate of events){
  if(candidate===event)continue;
  const candidateTime=new Date(candidate.primary.published_at||candidate.primary.fetched_at||0).getTime();
  const days=Math.abs(currentTime-candidateTime)/86400000;
  if(!Number.isFinite(candidateTime)||days<2||days>30)continue;
  const candidateTokens=new Set(candidate.items.flatMap(item=>[...newsCompareTokens(item)]));
  const shared=[...rareCurrent].filter(token=>candidateTokens.has(token));
  const union=new Set([...rareCurrent,...candidateTokens]);
  const similarity=shared.length/Math.max(1,union.size);
  if(shared.length>=2&&similarity>=.12)matches.push({candidate,shared,days,similarity});
 }
 matches.sort((a,b)=>b.shared.length-a.shared.length||a.days-b.days);
 if(!matches.length)return null;
 const details=document.createElement("details");details.className="news-related-events";
 const summary=document.createElement("summary");summary.textContent="可能相關的前後續事件（"+matches.length+"）";details.append(summary);
 const note=document.createElement("p");note.className="news-related-note";note.textContent="依近 30 天標題／摘要的少見共同詞彙尋找關聯候選；僅是探索線索，可能包含巧合，並非同一事件或因果關係的判定。";details.append(note);
 const list=document.createElement("ul");list.className="news-related-list";
 for(const match of matches.slice(0,4)){
  const li=document.createElement("li");
  const meta=document.createElement("small");meta.textContent=newsDate(match.candidate.primary.published_at||match.candidate.primary.fetched_at)+" · 相隔約 "+Math.round(match.days)+" 天";
  const link=document.createElement("a");link.href=match.candidate.primary.url||"#";link.target="_blank";link.rel="noopener noreferrer";link.textContent=match.candidate.primary.title||"未命名報導";
  const keywords=document.createElement("span");keywords.textContent="共同文字線索："+match.shared.slice(0,6).join("、");
  li.append(meta,link,keywords);list.append(li);
 }
 details.append(list);return details;
}
function renderNewsEventAnalysis(event){
 const wrap=document.createElement("section");wrap.className="news-event-analysis";
 const heading=document.createElement("strong");heading.textContent="事件線索與報導差異";wrap.append(heading);
 const caveat=document.createElement("p");caveat.textContent="以下由標題與摘要的文字線索自動比對，僅供快速閱讀，不代表事件事實、因果或立場已獲證實。";wrap.append(caveat);
 const counts=new Map(),perReport=event.items.map(report=>({report,tokens:newsCompareTokens(report)}));
 for(const entry of perReport)for(const token of entry.tokens)counts.set(token,(counts.get(token)||0)+1);
 const shared=[...counts].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([token])=>token);
 const common=document.createElement("p");common.className="news-analysis-common";
 common.textContent="多篇報導共同出現的文字線索："+(shared.length?shared.join("、"):"目前沒有足夠共同關鍵詞");wrap.append(common);
 const differences=document.createElement("ul");differences.className="news-analysis-differences";
 for(const entry of perReport){
  const unique=[...entry.tokens].filter(token=>counts.get(token)===1).slice(0,5);
  const li=document.createElement("li");
  const source=document.createElement("b");source.textContent=entry.report.metadata?.source_name||newsHost(entry.report);
  const detail=document.createElement("span");detail.textContent=" 標題／摘要較突出的詞："+(unique.length?unique.join("、"):"未見明顯獨有詞");
  li.append(source,detail);differences.append(li);
 }
 wrap.append(differences);
 const checklist=document.createElement("div");checklist.className="news-checklist";
 const checkTitle=document.createElement("b");checkTitle.textContent="仍建議核對";checklist.append(checkTitle);
 const list=document.createElement("ul");
 ["是否有主管機關、當事方或原始文件的直接說明","涉及的人數、金額、日期與地點是否一致","是否有不隸屬同一新聞來源的獨立證據","後續更正、更新或相反證據是否出現"].forEach(label=>{const li=document.createElement("li");li.textContent=label;list.append(li);});
 checklist.append(list);wrap.append(checklist);
 return wrap;
}
function newsTimeNear(a,b){
 const ta=new Date(a.published_at||a.fetched_at||0).getTime(),tb=new Date(b.published_at||b.fetched_at||0).getTime();
 return Number.isFinite(ta)&&Number.isFinite(tb)&&Math.abs(ta-tb)<=48*60*60*1000;
}
function newsHost(item){
 try{return new URL(item.url).hostname.replace(/^www\./i,"").toLowerCase();}
 catch{try{return new URL(item.metadata?.source_url).hostname.replace(/^www\./i,"").toLowerCase();}catch{return "來源未標示";}}
}
function renderNewsTrends(){
 const host=$("newsTrends");if(!host)return;
 const unique=new Map();
 for(const item of newsState.items){const key=newsCanonicalUrl(item);if(!unique.has(key))unique.set(key,item);}
 const items=[...unique.values()],now=new Date(),days=[];
 for(let offset=6;offset>=0;offset--){const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()-offset);days.push({date:d,key:d.toLocaleDateString("zh-TW"),label:d.toLocaleDateString("zh-TW",{month:"2-digit",day:"2-digit"}),count:0});}
 const dayMap=new Map(days.map(x=>[x.key,x]));
 const cats=new Map(),importance=new Map(),terms=new Map();let recent=0;
 for(const item of items){
  const meta=item.metadata||{},d=new Date(item.published_at||item.fetched_at||0);
  const key=Number.isNaN(d.getTime())?"":d.toLocaleDateString("zh-TW");
  if(dayMap.has(key)){dayMap.get(key).count++;recent++;}
  const category=meta.news_category||"其他";cats.set(category,(cats.get(category)||0)+1);
  const level=meta.importance_label||"一般";importance.set(level,(importance.get(level)||0)+1);
  for(const token of newsCompareTokens(item))terms.set(token,(terms.get(token)||0)+1);
 }
 const section=document.createElement("section");section.className="news-trend-panel";
 const heading=document.createElement("div");heading.className="news-trend-heading";
 const title=document.createElement("strong");title.textContent="新聞趨勢分析";
 const subtitle=document.createElement("small");subtitle.textContent="依目前載入的最新 "+items.length+" 篇去重新聞統計；不是全資料庫統計。";
 heading.append(title,subtitle);section.append(heading);
 const metrics=document.createElement("div");metrics.className="news-trend-metrics";
 const metric=(label,value)=>{const box=document.createElement("div");box.className="news-trend-metric";const v=document.createElement("strong");v.textContent=String(value);const l=document.createElement("small");l.textContent=label;box.append(v,l);metrics.append(box);};
 metric("已載入去重新聞",items.length);metric("近 7 日新聞",recent);metric("高度關注",importance.get("高度關注")||0);metric("值得關注",importance.get("值得關注")||0);
 section.append(metrics);
 const columns=document.createElement("div");columns.className="news-trend-columns";
 const makeList=(headingText,entries,kind)=>{
  const box=document.createElement("div");box.className="news-trend-list";
  const h=document.createElement("strong");h.textContent=headingText;box.append(h);
  const max=Math.max(1,...entries.map(x=>x[1]));
  for(const [label,count] of entries.slice(0,6)){
   const row=document.createElement("div");row.className="news-trend-row";
   const name=document.createElement("span");name.textContent=label;
   const track=document.createElement("div");track.className="news-trend-track";
   const fill=document.createElement("i");fill.style.width=Math.max(3,count/max*100)+"%";track.append(fill);
   const number=document.createElement("small");number.textContent=String(count);
   row.append(name,track,number);box.append(row);
  }
  if(!entries.length){const empty=document.createElement("small");empty.textContent="目前沒有足夠資料";box.append(empty);}
  return box;
 };
 const categoryEntries=[...cats].sort((a,b)=>b[1]-a[1]);
 const keywordEntries=[...terms].filter(([word,count])=>count>=2&&word.length>=2).sort((a,b)=>b[1]-a[1]);
 columns.append(makeList("新聞分類分布",categoryEntries),makeList("常見議題詞彙",keywordEntries));
 section.append(columns);
 const daily=document.createElement("div");daily.className="news-trend-daily";
 const dailyTitle=document.createElement("strong");dailyTitle.textContent="近 7 日發布量";daily.append(dailyTitle);
 const bars=document.createElement("div");bars.className="news-trend-bars";const maxDay=Math.max(1,...days.map(x=>x.count));
 for(const day of days){const col=document.createElement("div");col.className="news-trend-day";const n=document.createElement("small");n.textContent=String(day.count);const bar=document.createElement("i");bar.style.height=Math.max(4,day.count/maxDay*54)+"px";const label=document.createElement("span");label.textContent=day.label;col.append(n,bar,label);bars.append(col);}
 daily.append(bars);section.append(daily);
 host.replaceChildren(section);
}
function renderNews(){
 const host=$("newsFeed");if(!host)return;
 const term=($("newsSearch")?.value||"").trim().toLowerCase(),category=$("newsCategory")?.value||"",importance=$("newsImportance")?.value||"";
 renderNewsTrends();
 const filtered=newsState.items.filter(item=>{
  const meta=item.metadata||{},hay=(item.title+" "+(meta.news_summary||item.excerpt||"")).toLowerCase();
  return (!term||hay.includes(term))&&(!category||meta.news_category===category)&&(!importance||meta.importance_label===importance);
 });
 // 同一篇文章可能由多個 RSS feed 收進來；先依文章網址去重。
 const unique=new Map();
 for(const item of filtered){const key=newsCanonicalUrl(item);if(!unique.has(key))unique.set(key,item);}
 const groups=[];
 for(const item of unique.values()){
  const key=item.metadata?.event_key||"";
  let target=key?groups.find(group=>group.eventKey===key):null;
  if(!target){
   let best=0;
   for(const group of groups){
    if(!newsTimeNear(item,group.items[0]))continue;
    const similarity=Math.max(...group.items.map(other=>newsEventSimilarity(item,other)));
    if(similarity>best){best=similarity;target=group;}
   }
  }
  if(target)target.items.push(item);
  else groups.push({eventKey:key,items:[item]});
 }
 const events=groups.map(group=>{
  group.items.sort((a,b)=>new Date(b.published_at||b.fetched_at||0)-new Date(a.published_at||a.fetched_at||0));
  return {items:group.items,primary:group.items[0],hosts:[...new Set(group.items.map(newsHost))]};
 }).sort((a,b)=>new Date(b.primary.published_at||b.primary.fetched_at||0)-new Date(a.primary.published_at||a.primary.fetched_at||0));
 host.replaceChildren();
 if(!events.length){const p=document.createElement("p");p.className="hint";p.textContent=newsState.items.length?"沒有符合篩選條件的新聞。":"目前尚無已編輯新聞；新的 RSS 文章收集後會自動進入新聞中心。";host.append(p);return;}
 let multiSourceEvents=0;
 for(const event of events){
  const item=event.primary,m=item.metadata||{},card=document.createElement("article");card.className="news-card";
  const label=m.importance_label||"一般",pill=document.createElement("span");pill.className="news-pill "+(label==="高度關注"?"high":label==="值得關注"?"medium":"");pill.textContent=label+" · "+(m.importance_score||1)+"/5";
  const category=document.createElement("span");category.className="news-category";category.textContent=m.news_category||"其他";
  const groupBadge=document.createElement("span");groupBadge.className="news-category";groupBadge.textContent=event.hosts.length>=2?"多來源報導":"單一來源";if(event.hosts.length>=2)multiSourceEvents++;
  const top=document.createElement("div");top.className="news-card-top";top.append(category,pill,groupBadge);
  const title=document.createElement("h3");title.textContent=item.title||"未命名新聞";
  const summary=document.createElement("p");summary.className="news-summary";summary.textContent=m.news_summary||item.excerpt||"來源未提供摘要。";
  const meta=document.createElement("div");meta.className="news-meta";meta.textContent=(m.source_name||event.hosts[0]||"公開來源")+" · "+newsDate(item.published_at||item.fetched_at)+" · "+event.items.length+" 篇報導／"+event.hosts.length+" 個網域";
  const verification=document.createElement("small");verification.className="news-verification";verification.textContent=m.verification_status==="verified"?"已完成查證":"尚未完成獨立來源查證";
  const link=document.createElement("a");link.href=item.url||"#";link.target="_blank";link.rel="noopener noreferrer";link.textContent="閱讀原始報導 ↗";
  card.append(top,title,summary,meta,verification,link);
  if(event.items.length>1){
   const more=document.createElement("details");more.className="news-event-details";
   const summaryLine=document.createElement("summary");summaryLine.textContent="展開事件時間線與各媒體報導對照（"+event.items.length+" 篇）";
   more.append(summaryLine);
   const note=document.createElement("p");note.className="news-event-note";note.textContent="以下依來源發布時間排列，保留各媒體原始標題與摘要，方便比較報導角度；這不是事實查證，也不代表各來源內容已互相證實。";more.append(note);
   const timeline=document.createElement("ol");timeline.className="news-timeline";
   for(const report of [...event.items].sort((a,b)=>new Date(a.published_at||a.fetched_at||0)-new Date(b.published_at||b.fetched_at||0))){
    const row=document.createElement("li");row.className="news-timeline-item";
    const head=document.createElement("div");head.className="news-timeline-head";
    const source=document.createElement("strong");source.textContent=report.metadata?.source_name||newsHost(report);
    const when=document.createElement("time");when.textContent=newsDate(report.published_at||report.fetched_at);
    head.append(source,when);
    const a=document.createElement("a");a.href=report.url||"#";a.target="_blank";a.rel="noopener noreferrer";a.textContent=report.title||"未命名報導";
    const excerpt=document.createElement("p");excerpt.textContent=String(report.metadata?.news_summary||report.excerpt||"來源未提供摘要。").slice(0,360);
    row.append(head,a,excerpt);timeline.append(row);
   }
   more.append(timeline,renderNewsEventAnalysis(event));card.append(more);
  }
  const related=renderNewsRelatedEvents(event,events);if(related)card.append(related);
  host.append(card);
 }
 $("newsStatus").textContent="顯示 "+events.length+" 個事件 · "+unique.size+" 篇去重新聞 · 多來源事件 "+multiSourceEvents+" 個 · 本次載入 "+newsState.items.length+" 則";
}
async function loadNews(force=false){
 if(newsState.busy)return;newsState.busy=true;
 const status=$("newsStatus"),button=$("newsRefresh");
 if(status)status.textContent="正在載入最新新聞…";if(button)button.disabled=true;
 try{
  if(!client)throw new Error("雲端資料庫尚未初始化，請稍後再試。");
  const {data,error}=await client.from("knowledge_documents").select("id,title,excerpt,url,published_at,fetched_at,metadata").eq("visibility","public").filter("metadata->>is_news","eq","true").order("published_at",{ascending:false,nullsFirst:false}).order("fetched_at",{ascending:false}).limit(150);
  if(error)throw error;
  newsState.items=data||[];newsState.loadedAt=Date.now();
  $("newsUpdatedAt").textContent="更新於 "+new Date(newsState.loadedAt).toLocaleTimeString("zh-TW");
  renderNews();
 }catch(e){if(status)status.textContent="新聞載入失敗："+(e.message||String(e));}
 finally{newsState.busy=false;if(button)button.disabled=false;}
}
function initNews(){
 $("newsRefresh")?.addEventListener("click",()=>loadNews(true));
 ["newsSearch","newsCategory","newsImportance"].forEach(id=>$(id)?.addEventListener(id==="newsSearch"?"input":"change",renderNews));
 // Keep the visible News Center fresh without polling while the tab is hidden.
 const refreshIfDue=()=>{
  const view=$("news");
  if(document.visibilityState==="visible"&&view&&!view.hidden&&Date.now()-newsState.loadedAt>=5*60*1000)loadNews();
 };
 setInterval(refreshIfDue,60*1000);
 document.addEventListener("visibilitychange",refreshIfDue);
}
window.MyAINews={refresh:()=>loadNews(false),reload:()=>loadNews(true)};

async function memoryApi(action,values={}) {
  const {data:{session}}=await client.auth.getSession();
  if(!session?.access_token)throw Error("請先到「知識文件 → 網路資料庫」登入帳號，才能啟用跨裝置雲端記憶。");
  const r=await fetch(cfg.supabaseUrl.replace(/\/$/,"")+"/functions/v1/public-ai",{
    method:"POST",headers:{"Content-Type":"application/json","apikey":cfg.publishableKey,"Authorization":"Bearer "+session.access_token},
    body:JSON.stringify({action,...values})
  });
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(d.error||"雲端記憶服務錯誤");
  return d;
}
window.MyAICloudKnowledge={memory:{
  add:async(content)=>memoryApi("memory_add",{content}),
  search:async(query)=>memoryApi("memory_search",{query}),
  list:async()=>memoryApi("memory_list"),
  remove:async(id)=>memoryApi("memory_delete",{id})
},
 search:async(query)=>{
  if(!client||!String(query||"").trim())return [];
  const {data:{session}}=await client.auth.getSession();
  const raw=String(query).slice(0,300);
  const terms=new Set((raw.match(/[A-Za-z0-9_]{2,}/g)||[]).map(x=>x.toLowerCase()));
  for(const run of raw.match(/[\u3400-\u9fff]+/g)||[]){
   const chars=Array.from(run);
   if(chars.length===1)terms.add(chars[0]);
   else for(let i=0;i<chars.length-1;i++)terms.add(chars[i]+chars[i+1]);
  }
  const searchQuery=[...terms].slice(0,14).join(" OR ")||raw;
  if(!session?.access_token){
   const {data,error}=await client.rpc("search_public_knowledge_documents",{search_query:searchQuery,match_count:6});
   if(error)throw error;return data||[];
  }
  const result=await api("search",{query:searchQuery,limit:6});
  return result.results||[];
 }
};
document.addEventListener("DOMContentLoaded",()=>{init();initNews();});
})();
