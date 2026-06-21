# VibeChat — AI 驱动的情绪匿名社交

VibeChat 是一款 FastAPI + Next.js 前后端分离 Web 应用。用户输入一段当前心情后，后端通过当前配置的 LLM 标准接口识别情绪标签、强度、正负向、关键词和安全等级，再按相似情绪向量匹配匿名对象或创建等待房间，最终完成匿名聊天。

## 功能

- 情绪输入与 AI 分析：支持 OpenAI 标准 Chat Completions 接口、Anthropic 标准 Messages 接口。
- 情绪匹配：基于情绪向量、强度和正负向计算相似度，优先匹配相近状态用户。
- 匿名会话：系统生成匿名昵称和视觉身份，不暴露真实身份。
- 聊天体验：消息发送、消息展示、时间顺序、房间状态和等待匹配。
- 安全边界：识别高风险表达时给出明确提醒，LLM 异常时显示错误状态。

## 技术栈

- 后端：FastAPI、Pydantic、httpx、Uvicorn
- 前端：Next.js、React、TypeScript、lucide-react、CSS
- 数据：内存会话存储；生产环境可替换为 Redis/PostgreSQL

## 本地启动

### 1. 后端

```bash
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

后端健康检查：

```bash
curl http://localhost:8000/health
```

API 文档：

```text
http://localhost:8000/docs
```

### 2. 前端

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

前端地址：

```text
http://localhost:3000
```

## LLM 配置

默认 `LLM_PROVIDER=openai`。后端只会调用当前配置的一个 LLM Provider；调用失败会返回错误，不会切换到其他分析路径。

### OpenAI 标准接口

`backend/.env`：

```bash
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
LLM_TIMEOUT_SECONDS=18
```

兼容 OpenAI Chat Completions 标准的第三方网关也可使用同一组变量，只需替换 `OPENAI_BASE_URL` 和 `OPENAI_MODEL`。

启动：

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Anthropic 标准接口

`backend/.env`：

```bash
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_BASE_URL=https://api.anthropic.com
ANTHROPIC_MODEL=claude-3-5-sonnet-latest
LLM_TIMEOUT_SECONDS=18
```

启动方式同上。后端会调用 Anthropic `/v1/messages` 标准接口，并使用 `anthropic-version: 2023-06-01` 请求头。

### 前端 API 地址

`frontend/.env.local`：

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

线上部署时把它改成后端公网地址，并在后端 `CORS_ORIGINS` 中加入前端域名：

```bash
CORS_ORIGINS=https://your-frontend.vercel.app,http://localhost:3000
```

## 核心 API

- `GET /health`：健康检查
- `GET /api/config`：当前 LLM 配置状态
- `POST /api/emotions/analyze`：情绪分析
- `POST /api/match/join`：按相似情绪进入匹配
- `GET /api/sessions/{room_id}`：会话状态
- `GET /api/sessions/{room_id}/messages`：消息列表
- `POST /api/sessions/{room_id}/messages`：发送匿名消息

## 线上部署

推荐组合：

- 后端：Render、Railway、Fly.io 或任意支持 Python 的云服务
- 前端：Vercel 或 Netlify

后端部署命令：

```bash
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

后端工作目录设为 `backend`，环境变量按上文配置。前端部署时工作目录设为 `frontend`，构建命令 `npm run build`，输出由 Next.js 托管。

当前本地演示地址：

```text
前端：http://localhost:3000
后端：http://localhost:8000
```

公网演示地址需要在正式提交前替换成 Vercel/Render 等稳定部署地址。

## 100 字以内产品介绍

VibeChat 是一个用 AI 理解当下心情的匿名社交产品。用户写下一段真实状态后，系统识别情绪强度、色彩与关键词，匹配同频的人进入轻量聊天室，让难以开口的情绪先被看见，再被温和回应。

## 视频建议

1. 打开线上地址，展示无登录匿名入口。
2. 输入一段心情，展示 LLM 情绪标签、强度、关键词和解释。
3. 点击匹配，展示等待房间或相似情绪匹配。
4. 用第二个浏览器身份进入相似情绪，展示匿名消息收发。
5. 展示 README 中 OpenAI 与 Anthropic 两种配置方式。
