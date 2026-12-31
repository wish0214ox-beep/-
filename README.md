# 微醺 個人智慧助理

微醺 是一個可安裝到 Android 主畫面的繁體中文 PWA。它是**前端工作空間**，可連接你自行選擇及授權的 OpenAI 相容模型服務；GitHub Pages 不會替你執行 AI 模型。

## 已包含功能

- 多對話、對話匯出、整包 JSON 備份／匯入（包含任務與筆記）
- 任務管理與快速筆記：期限、優先級、完成狀態及本機保存
- 自主代理工具呼叫：唯讀知識／記憶／任務檢索；新增任務、保存記憶、建立筆記、開啟網址皆先提案並等待使用者核准
- 主動建議模式：依問題與未完成任務提出下一步建議
- 多個 OpenAI 相容模型設定，可切換主要模型及指定第二模型交叉回答
- 一般、學習、程式、創作、研究模式與自訂系統指令
- 個人記憶管理及依問題關鍵字檢索
- 選用 Mem0 雲端記憶 API：手動保存、同步本機記憶、依問題檢索相關雲端記憶
- TXT、Markdown、PDF、DOCX 文件匯入與相關段落檢索
- 圖片附件多模態請求（模型本身必須支援視覺能力）
- 瀏覽器語音輸入及語音朗讀（依瀏覽器及裝置支援）
- 選用 Tavily 網路搜尋；未設定搜尋金鑰時會開啟外部搜尋頁，不會冒稱已完成網路查證
- 手機／桌面響應式介面、PWA 安裝與離線介面快取


## 雲端網路知識庫（Supabase）

雲端知識庫由 Supabase PostgreSQL、RLS、全文檢索與 Edge Function 組成。資料預設私人；資料表預留 public visibility 供日後分享，不會自動公開任何文章。

### 功能與限制

- 可新增 RSS／Atom、Sitemap 或公開網頁網址；新增後立即首次同步。
- 背景排程每 5 分鐘掃描到期來源；來源可設定至少 5 分鐘間隔、暫停或立即同步。
- 網頁擷取遵守來源的 robots.txt，僅接受 HTTP/HTTPS 公開網址，阻擋常見內網／本機位址及重新導向到內網的請求。
- 一般網站每次最多擷取首頁及少量同網域連結；RSS／Sitemap 每輪有頁數上限。這是「追蹤你加入的公開來源」，不是無邊界抓取整個網際網路。
- 文章保留原始網址、標題、摘要及擷取時間；資料以 URL 去重並用 SHA-256 偵測內容變更。
- 目前使用 PostgreSQL 全文搜尋。embedding 欄位已預留，真正的語意向量搜尋需再設定 embedding 模型服務及金鑰。
- 使用者以 Supabase Email OTP 登入；每位使用者的來源與私有文件由 RLS 隔離。只有使用者主動把文件改為 public 才可公開讀取。

### 部署步驟

1. 建立 Supabase 專案（建議 Asia Pacific Singapore），執行 `supabase/migrations/202612310001_knowledge_hub.sql`。
2. 部署 `supabase/functions/knowledge-hub/index.ts`，函式需保留 JWT 自訂驗證（部署工具設定 verify_jwt=false，函式本身會驗證 Supabase access token；排程請求另驗證 Vault secret）。
3. 執行 `supabase/migrations/202612310002_knowledge_scheduler.sql`，再以 service role 執行 `select public.schedule_knowledge_polling('<SUPABASE_PROJECT_URL>');`。
4. 將 Supabase Project URL 與 publishable key 寫入 `cloud-config.js`；絕不可把 service_role key 放進 GitHub 或瀏覽器。
5. 在 Supabase Authentication > URL Configuration 設定 Site URL 為 `https://wish0214ox-beep.github.io/-/`，並加入此 URL 到 Redirect URLs。
6. 確認 GitHub Pages 部署成功後，進入「知識文件」>「網路資料庫」，用電子郵件登入並新增來源。

## 發布到 GitHub Pages

已加入 GitHub Actions 部署工作流程：`.github/workflows/deploy-pages.yml`。

1. 開啟 Repository → Settings → Pages。
2. 在 Build and deployment 的 Source 選擇 **GitHub Actions**。
3. 推送到 main 後，Actions 會自動檢查 JavaScript 並部署 Pages。
4. 網站位址為 `https://wish0214ox-beep.github.io/-/`；首次部署完成後才可正常開啟。

## 模型設定

## 免費模型入門（OpenRouter）

若你還沒有模型服務商，可用 [OpenRouter API Keys](https://openrouter.ai/keys) 建立 API Key，並在 MyAI 設定中填入：

- 模型顯示名稱：`微醺`
- 模型 ID：`openrouter/free`
- API 網址：`https://openrouter.ai/api/v1`
- API Key：貼上你剛建立的金鑰

這個路由會選擇可用的免費模型。免費額度會受速率與每日請求數限制，OpenRouter 文件目前列出的未購買點數帳戶免費模型上限為每日 50 次、每分鐘 20 次；免費模型可能變動或暫時不可用。請勿加購點數、不要使用付費模型或付費附加功能，並先確認模型列表的價格標示為 $0。免費服務不代表無限使用。

模型服務必須支援 OpenAI 相容的 `/v1/models` 和 `/v1/chat/completions` 端點。微醺 不內建模型，也不會自動提供免費推論額度。

在 微醺 → 設定 → 模型管理，填入服務商提供的 API 網址、模型 ID 及金鑰。可新增多組模型設定。API Key 會保存在目前裝置此網站來源的 `localStorage`，關閉分頁或重新開啟瀏覽器後仍保留；關閉分頁不需要重填。可在「設定 → 資料與隱私 → 清除此裝置 API Key」一次清除，或在個別設定欄位清空後儲存。不要把金鑰貼進程式碼或提交至 Repository。

### 本機模型

可使用支援 OpenAI 相容 API 的 llama.cpp server 或其他本機模型伺服器。常見 API base URL 形式為：

`http://127.0.0.1:8080/v1`

這只在模型伺服器與開啟 微醺 的瀏覽器位於同一設備，且瀏覽器允許該連線時才可能工作。GitHub Pages 是 HTTPS，而本機服務通常是 HTTP；瀏覽器可能因混合內容、本機網路權限或 CORS 而阻擋。Android 的效能與模型大小取決於手機 RAM、晶片、系統版本及模型量化方式。詳見 [Android 設定說明](./docs/ANDROID_SETUP.md)。

**不要把本機模型伺服器直接暴露到公網。** 若要跨裝置遠端使用，必須另外設置 HTTPS、身分驗證、存取控制及安全網路通道。

## 網路搜尋

設定頁可填入 Tavily Search API Key。微醺依 Tavily 最新規格以 `Authorization: Bearer <key>` 標頭驗證，不會把金鑰放進 JSON 請求本文。未設定金鑰時可使用 Tavily 官方 keyless 搜尋模式，但會受共享流量限制。勾選對話輸入區的「網路搜尋」後，微醺會在送出訊息前執行搜尋，將結果交給模型並在回答後列出來源網址；設定頁也提供「測試網路搜尋」按鈕。若 Tavily 搜尋失敗，介面會顯示原因並提供 DuckDuckGo 手動搜尋備援。

## 雲端記憶 API（Mem0）

在「設定 → 雲端記憶 API（Mem0）」可選擇啟用：
1. 到 [Mem0 控制台](https://app.mem0.ai/) 建立 API Key。
2. 將 API Key 貼入微醺設定，輸入或保留自動建立的「記憶使用者 ID」，勾選啟用並按「完成」。
3. 在個人記憶頁新增記憶，或使用對話訊息的「存為記憶」；也可在設定中按「同步本機記憶到雲端」。
4. 啟用後，微醺會在每次提問時搜尋此使用者 ID 的相關雲端記憶，並作為個人化上下文提供給模型。

若要在另一台裝置讀取相同記憶，需使用同一個 Mem0 API Key 及相同的記憶使用者 ID。雲端記憶與本機記憶分開管理；從微醺刪除本機項目不會自動刪除 Mem0 雲端資料。

**重要安全限制：** 本專案部署在 GitHub Pages，沒有伺服器端代理。Mem0 API Key 由瀏覽器直接呼叫 Mem0，雖保存在此裝置的 localStorage、不寫進 Repository 或備份，仍可能被使用此瀏覽器的人透過開發者工具看到。請使用專用金鑰、保護好自己的瀏覽器，不要在公用裝置使用；若需要真正的伺服器端金鑰保護，必須另建有身分驗證的後端代理。Mem0 的服務額度、價格及資料處理由 Mem0 的方案與條款決定。

## 隱私與資料

- 對話、模型端點設定、本機記憶及知識文件存在目前瀏覽器的本機儲存空間；清除網站資料可能造成資料遺失。Mem0 雲端記憶為可選外部服務。
- 模型 API Key、Tavily 搜尋金鑰及 Mem0 API Key 使用 localStorage 持久保存在此裝置，不會包含在備份或 Repository；但金鑰仍由瀏覽器直接使用，並非伺服器端保密。
- 圖片會送到目前選定的模型服務；如有 IndexedDB 支援，附件會暫存在這個瀏覽器，以便同一對話後續引用。備份檔不包含圖片二進位資料。
- PDF 與 DOCX 解析器按需從 CDN 載入；匯入這兩類文件時需要網路連線。
- 這是沒有帳號登入與端對端加密的前端版本；聊天與文件沒有雲端同步，只有選用的 Mem0 個人記憶可透過相同 User ID 跨裝置檢索。localStorage 並非加密保險箱。
- 請勿在公用電腦或不受信任的瀏覽器輸入私密資料。模型及搜尋請求會送往你指定的第三方服務。

## 限制

純靜態 GitHub Pages 不能安全保存伺服器端秘密，也不能直接控制 Android 其他 App、背景自動化或啟動遠端 AI 服務。需要登入、雲端同步、受保護搜尋代理、第三方 AI 工具協作或裝置自動化時，仍需另建具身分驗證的後端，並由你逐項授權。

## 全能私人 AI 與自主操作

在「設定 → 自主助理行為」可開啟主動建議與 AI 工具呼叫。微醺支援 OpenAI 相容的工具呼叫時，可使用以下本機能力：

- 唯讀檢索：搜尋匯入的知識文件、個人記憶與未完成任務。
- 經核准後新增：建立任務、保存個人記憶、建立筆記。
- 經核准後開啟：開啟微醺提出的 HTTP／HTTPS 網址。
- 任務與筆記：在「任務與筆記」頁新增、完成、重新開啟或刪除任務，並保存、刪除筆記；匯出備份會一併包含這些資料。

**重要操作保護固定啟用。** AI 工具提出寫入或開啟網站的操作卡後，必須再由使用者確認；拒絕或不處理代表不執行。模型如果不支援工具呼叫，微醺會退回一般對話模式，不會假裝工具已執行。這套工具不是對其他網站帳戶的授權，也不會自動傳送電子郵件、發布內容、購買、刪除外部資料或執行任意程式碼。

## 能力邊界

目前仍是 GitHub Pages 靜態前端。任務、筆記、對話及一般記憶儲存在目前瀏覽器；Mem0 是選用的雲端記憶服務。沒有後端排程器、跨裝置全資料同步、登入系統或背景常駐代理。要讓微醺操作 Gmail、日曆、雲端硬碟、其他網站帳戶或在關閉瀏覽器後持續執行，需要另外部署具身分驗證的後端／整合，並逐項授權。


## 公開 AI 平台與知識共享（2026-12-31）

- GitHub Pages 是公開網站；任何訪客都可開啟 AI 工作介面。
- 公開版採 **BYOK（自備模型 API Key）**：每位使用者自行設定相容模型服務與金鑰，金鑰只保存在自己的瀏覽器 localStorage，不會由微醺站方共用或代付。使用者仍須遵守其模型供應商的費用與使用條款。
- 對話、任務、本機記憶及 API Key 目前保存在使用者自己的瀏覽器；不會自動上傳到微醺雲端，也不會跨裝置同步。
- 雲端知識庫帳號使用 Supabase Email OTP；signInWithOtp 明確允許新使用者註冊。正式向公眾開放前，需在 Supabase Auth 確認允許新註冊，並設定可向所有收件人寄送驗證信的自訂 SMTP；Supabase 預設郵件服務不適合作為大量公開註冊郵件服務。
- 公開知識搜尋透過 search_public_knowledge_documents RPC，只讀取 visibility='public' 的文件；函式為 SECURITY INVOKER，並受 RLS 保護。
- 每份已收集文件仍預設為 private。文件擁有者必須在「知識文件」中按「公開分享」並再次確認，才會進入公開搜尋；可隨時改回私人。
- 目前沒有把任何既有文件自動公開，也沒有設定共用模型金鑰或啟用付費推論服務。


## 雲端共用 AI（免訪客 API Key）

公開訪客預設透過 Supabase Edge Function `public-ai` 使用微醺雲端模型，不必自行建立或輸入模型 API Key。模型供應商金鑰只存在 Supabase Edge Function Secrets，不會出現在瀏覽器或 GitHub。

### 站長首次設定（必要）

1. 到 Google AI Studio 建立 Gemini API Key：<https://aistudio.google.com/apikey>。
2. 開啟 Supabase 專案的 Edge Function Secrets：<https://supabase.com/dashboard/project/mwsylhztvjhlasgmqnev/functions/secrets>。
3. 新增 Secret：名稱 `GEMINI_API_KEY`，值貼上剛建立的金鑰，儲存。
4. 不要把金鑰貼到聊天、GitHub、`cloud-config.js` 或任何前端欄位。

目前後端固定呼叫 Gemini OpenAI 相容 Chat Completions API，模型為 `gemini-3.5-flash-lite`；限制每個來源網路每分鐘 6 次、每 10 分鐘 40 次，每次最多 1024 輸出 tokens。免費模型有 Google 專案資格與速率限制；若免費額度不可用，服務會停止並提示，不會自動啟用付費帳單。Supabase Free 方案本身亦有 Edge Function／資料庫用量上限。

### 隱私與限制

- 訪客不需登入或輸入自己的模型金鑰；模型金鑰由 Supabase Secret 保管。
- 對話內容會傳送到 Google Gemini API 產生回答；請勿輸入不適合交給第三方模型供應商的機密資料。
- 目前匿名訪客以來源 IP 雜湊值做速率限制；共用 Wi-Fi 的使用者會共用限制，VPN 或更換網路可能改變限制識別。
- 自訂模型仍可在設定中保留，作為個人備用模型。


## 微醺共用核心（站長管理）

微醺現在採用「共用核心 + 個人空間」架構：

- **共用核心**：由站長管理的系統指令、核心知識、模型 ID、溫度與輸出長度。雲端 AI 每次請求都會從 Supabase 讀取最新核心，因此核心更新會套用到所有使用者的新請求。
- **個人空間**：每位使用者的聊天、個人記憶、任務、筆記與本機設定各自保存，不會互相讀取或混合。
- **站長管理**：使用站長 Supabase Auth 帳號登入「知識文件 → 網路資料庫」後，只有站長帳號會看到「微醺共用核心管理」面板。其他帳號無法讀取或修改核心設定；後端會再次驗證 Supabase 使用者 ID。
- **安全**：核心設定表啟用 RLS，僅 Edge Function 的 service role 可存取；前端不會取得 service-role key。共用核心知識請勿放入任何使用者的私人資料。
- **模型本質**：這是建立在 Gemini 模型之上的共享系統指令與知識層，不是重新訓練或擁有 Gemini 模型權重。站長可調整模型 ID，但只應填入 Google Gemini API 支援的模型 ID。
- **費用控制**：不會自動啟用付費模型或付費備援。Google 免費模型額度、Supabase Free 配額與供應商限制仍適用；達上限時服務會暫停。

資料庫 migration：`supabase/migrations/202612310005_create_myai_shared_core.sql`。Edge Function：`supabase/functions/public-ai/index.ts`。
