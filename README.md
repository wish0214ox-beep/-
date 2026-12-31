# 微醺 個人智慧助理

微醺 是一個可安裝到 Android 主畫面的繁體中文 PWA。它是**前端工作空間**，可連接你自行選擇及授權的 OpenAI 相容模型服務；GitHub Pages 不會替你執行 AI 模型。

## 已包含功能

- 多對話、對話匯出、整包 JSON 備份／匯入
- 多個 OpenAI 相容模型設定，可切換主要模型及指定第二模型交叉回答
- 一般、學習、程式、創作、研究模式與自訂系統指令
- 個人記憶管理及依問題關鍵字檢索
- TXT、Markdown、PDF、DOCX 文件匯入與相關段落檢索
- 圖片附件多模態請求（模型本身必須支援視覺能力）
- 瀏覽器語音輸入及語音朗讀（依瀏覽器及裝置支援）
- 選用 Tavily 網路搜尋；未設定搜尋金鑰時會開啟外部搜尋頁，不會冒稱已完成網路查證
- 手機／桌面響應式介面、PWA 安裝與離線介面快取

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

在 微醺 → 設定 → 模型管理，填入服務商提供的 API 網址、模型 ID 及金鑰。可新增多組模型設定。API Key 只放在目前分頁的 `sessionStorage`，關閉分頁後需再次輸入。不要把金鑰貼進程式碼或提交至 Repository。

### 本機模型

可使用支援 OpenAI 相容 API 的 llama.cpp server 或其他本機模型伺服器。常見 API base URL 形式為：

`http://127.0.0.1:8080/v1`

這只在模型伺服器與開啟 微醺 的瀏覽器位於同一設備，且瀏覽器允許該連線時才可能工作。GitHub Pages 是 HTTPS，而本機服務通常是 HTTP；瀏覽器可能因混合內容、本機網路權限或 CORS 而阻擋。Android 的效能與模型大小取決於手機 RAM、晶片、系統版本及模型量化方式。詳見 [Android 設定說明](./docs/ANDROID_SETUP.md)。

**不要把本機模型伺服器直接暴露到公網。** 若要跨裝置遠端使用，必須另外設置 HTTPS、身分驗證、存取控制及安全網路通道。

## 網路搜尋

設定頁可填入 Tavily Search API Key。該金鑰只存在目前分頁，搜尋問題會傳送到 Tavily。若未設定，搜尋開關只會開啟 DuckDuckGo 搜尋頁，微醺 不會自動讀取外部搜尋結果。搜尋服務的額度、價格及條款由服務商決定。

## 隱私與資料

- 對話、記憶、模型端點設定及知識文件存在目前瀏覽器的本機儲存空間；清除網站資料可能造成資料遺失。
- API Key 與搜尋金鑰使用 sessionStorage，不會包含在備份或 Repository。
- 圖片會送到目前選定的模型服務；如有 IndexedDB 支援，附件會暫存在這個瀏覽器，以便同一對話後續引用。備份檔不包含圖片二進位資料。
- PDF 與 DOCX 解析器按需從 CDN 載入；匯入這兩類文件時需要網路連線。
- 這是單使用者、單瀏覽器的前端版本，沒有帳號登入、雲端資料庫、端對端加密或跨裝置同步。localStorage 並非加密保險箱。
- 請勿在公用電腦或不受信任的瀏覽器輸入私密資料。模型及搜尋請求會送往你指定的第三方服務。

## 限制

純靜態 GitHub Pages 不能安全保存伺服器端秘密，也不能直接控制 Android 其他 App、背景自動化或啟動遠端 AI 服務。需要登入、雲端同步、受保護搜尋代理、第三方 AI 工具協作或裝置自動化時，仍需另建具身分驗證的後端，並由你逐項授權。