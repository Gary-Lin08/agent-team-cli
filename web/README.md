# ChatGPT UI Clone

ChatGPT 官网界面复刻 Demo，纯前端 SPA，无真实 API 对接。

## 技术栈

- React 19 + TypeScript
- Vite 8
- Tailwind CSS 4
- React Router 7
- Zustand（状态管理）
- Radix UI（Dropdown 等）
- lucide-react（图标）

## 安装与启动

```bash
cd web
npm install
npm run dev
```

浏览器访问 http://localhost:5173

## 构建

```bash
npm run build
npm run preview
```

## 路由

| 路径 | 说明 |
|------|------|
| `/` | 营销落地页 |
| `/login` | 登录 UI（假提交） |
| `/signup` | 注册 UI（假提交） |
| `/chat` | 聊天界面 |
| `/chat/:conversationId` | 指定会话 |

## 功能

- 深色 / 浅色主题切换（localStorage 持久化，首屏无闪烁）
- 模拟 AI 对话（1–2 秒延迟 + 打字机效果）
- Enter 发送、Shift+Enter 换行
- 新对话按钮清空当前会话视图并创建新会话
- 桌面端固定侧边栏，移动端 Drawer 抽屉
- 会话与消息 localStorage 持久化

## 说明

本项目为 **UI 复刻 Demo**，所有 AI 回复均为本地 Mock 引擎生成，不调用 OpenAI API。

从仓库根目录也可启动：

```bash
npm run web:dev
```
