import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { getMockResponse, getMockDelay, streamMockResponse } from '@/services/mockChatEngine'

describe('mockChatEngine', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('getMockResponse', () => {
    it('匹配问候语关键词', () => {
      expect(getMockResponse('你好')).toContain('ChatGPT 演示助手')
      expect(getMockResponse('Hello world')).toContain('ChatGPT 演示助手')
    })

    it('匹配代码相关关键词', () => {
      expect(getMockResponse('帮我写 React 代码')).toContain('React 组件')
      expect(getMockResponse('code example')).toContain('React 组件')
    })

    it('匹配邮件相关关键词', () => {
      expect(getMockResponse('写一封邮件')).toContain('邮件草稿')
    })

    it('匹配量子计算关键词', () => {
      expect(getMockResponse('解释量子计算')).toContain('量子计算')
    })

    it('无匹配时返回默认回复', () => {
      expect(getMockResponse('随机话题 xyz')).toContain('界面复刻 Demo')
    })
  })

  describe('getMockDelay', () => {
    it('延迟在 1000-2000ms 范围内', () => {
      for (let i = 0; i < 20; i++) {
        const delay = getMockDelay()
        expect(delay).toBeGreaterThanOrEqual(1000)
        expect(delay).toBeLessThanOrEqual(2000)
      }
    })
  })

  describe('streamMockResponse', () => {
    it('延迟后逐 chunk 流式输出完整内容', async () => {
      const chunks: string[] = []
      const promise = streamMockResponse('你好', (chunk) => chunks.push(chunk))

      await vi.runAllTimersAsync()
      const result = await promise

      expect(result).toBe(getMockResponse('你好'))
      expect(chunks.join('')).toBe(result)
      expect(chunks.length).toBeGreaterThan(1)
    })

    it('空输入仍返回默认回复', async () => {
      const promise = streamMockResponse('', () => {})
      await vi.runAllTimersAsync()
      const result = await promise
      expect(result).toContain('界面复刻 Demo')
    })
  })
})
