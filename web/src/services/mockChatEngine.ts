const RESPONSES: Record<string, string> = {
  hello: '你好！我是 ChatGPT 演示助手。这是一个 UI 复刻项目，所有回复均为模拟数据。',
  code: '当然可以！以下是一个简单的 React 组件示例：\n\n```tsx\nfunction Hello() {\n  return <h1>Hello, World!</h1>;\n}\n```\n\n如需更多帮助，请继续提问。',
  email: '这是一封示例邮件草稿：\n\n**主题：** 项目进度更新\n\n您好，\n\n希望这封邮件找到您时一切安好。我想向您汇报当前项目的进展情况……\n\n祝好！',
  quantum: '量子计算利用量子力学原理（如叠加和纠缠）来处理信息。与传统比特只能表示 0 或 1 不同，量子比特可以同时处于多种状态，从而在特定问题上实现指数级加速。',
}

const DEFAULT_RESPONSE =
  '感谢你的消息！这是一个 **ChatGPT 界面复刻 Demo**，目前使用本地模拟引擎回复。你可以尝试询问代码、邮件或量子计算相关话题。'

function matchResponse(input: string): string {
  const lower = input.toLowerCase()
  if (/你好|hello|hi/.test(lower)) return RESPONSES.hello
  if (/代码|code|react|编程/.test(lower)) return RESPONSES.code
  if (/邮件|email|写信/.test(lower)) return RESPONSES.email
  if (/量子|quantum/.test(lower)) return RESPONSES.quantum
  return DEFAULT_RESPONSE
}

export function getMockResponse(userText: string): string {
  return matchResponse(userText)
}

export function getMockDelay(): number {
  return 1000 + Math.random() * 1000
}

export async function streamMockResponse(
  userText: string,
  onChunk: (chunk: string) => void,
): Promise<string> {
  const fullText = getMockResponse(userText)
  const delay = getMockDelay()

  await new Promise((r) => setTimeout(r, delay))

  const chunkSize = 3
  for (let i = 0; i < fullText.length; i += chunkSize) {
    const chunk = fullText.slice(i, i + chunkSize)
    onChunk(chunk)
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 30))
  }

  return fullText
}
