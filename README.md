# MyAI 個人智慧助理

繁體中文個人 AI PWA，可連接你自行託管的 OpenAI 相容模型 API。

## 功能
- 多對話與本機對話紀錄
- 一般、學習、程式、創作、研究模式
- 自訂 AI 名稱、模型 ID、API 網址與系統指令
- 可管理的個人記憶
- TXT / Markdown 知識文件匯入
- 瀏覽器語音輸入與朗讀（依瀏覽器支援）
- JSON 對話匯出
- Android 友善的響應式介面與離線殼層

## GitHub Pages
Repository Settings → Pages → Deploy from a branch → main → /(root)。

## 模型連線
在設定填入 OpenAI 相容 API，例如 llama.cpp server 的 `http://127.0.0.1:8080/v1`。GitHub Pages 只託管前端，不會執行模型。HTTPS 網頁連 HTTP 本機服務可能受瀏覽器本機網路權限、混合內容及 CORS 限制。請勿將模型 API 公開到網際網路；遠端存取必須使用 HTTPS、驗證及安全閘道。

對話、記憶及文件保存在此瀏覽器 localStorage。API Key 僅保存在目前分頁 sessionStorage。請定期匯出備份。不要將私人金鑰或個人資料提交到 Repository。
