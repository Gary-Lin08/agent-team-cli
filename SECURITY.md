# 安全策略

## 报告漏洞

如发现安全问题，请通过 [GitHub Security Advisories](https://github.com/M1stake/agent-team-cli/security/advisories/new) 私下报告，不要公开 Issue。

## API Key

- **切勿**将 `CURSOR_API_KEY` 提交到仓库或粘贴到公开 Issue/PR
- 使用环境变量或本地 `.env`（已在 `.gitignore` 中忽略）
- 若 Key 意外泄露，请立即在 [Cursor Settings](https://cursor.com/settings) 轮换

## 本地执行

agent-team-cli 通过 Cursor SDK 在本地工作目录运行 Agent，Agent 可能读写文件、执行命令。请仅在信任的项目目录中使用，并审查 Agent 输出后再应用改动。
