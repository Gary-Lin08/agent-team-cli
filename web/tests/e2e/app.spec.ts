import { test, expect } from '@playwright/test'

test.describe('落地页 /', () => {
  test('各区块正常渲染', async ({ page, viewport }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: '有什么可以帮忙的？' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '强大功能' })).toBeVisible()
    await expect(page.getByText('© 2026 OpenAI Clone Project. Demo only.')).toBeVisible()
    if ((viewport?.width ?? 1280) >= 768) {
      await expect(page.getByRole('button', { name: '免费试用' })).toBeVisible()
    } else {
      await page.getByRole('button', { name: '打开菜单' }).click()
      await expect(page.getByRole('button', { name: '登录' })).toBeVisible()
    }
  })

  test('Hero CTA 跳转聊天页', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '开始使用' }).click()
    await expect(page).toHaveURL(/\/chat/)
  })
})

test.describe('聊天页 /chat', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/chat')
    await page.evaluate(() => {
      localStorage.removeItem('chatgpt-clone-conversations')
      localStorage.removeItem('chatgpt-clone-messages')
    })
    await page.reload()
  })

  test('布局包含侧边栏、消息区、输入框', async ({ page, viewport }) => {
    const isDesktop = (viewport?.width ?? 1280) >= 1024
    if (isDesktop) {
      await expect(page.getByRole('button', { name: '新对话' })).toBeVisible()
    }
    await expect(page.getByPlaceholder('询问任何问题')).toBeVisible()
    await expect(page.getByText('今天有什么可以帮到你？')).toBeVisible()
  })

  test('发送消息并收到模拟回复', async ({ page }) => {
    test.setTimeout(15000)
    const textarea = page.getByPlaceholder('询问任何问题')
    await textarea.fill('你好')
    await page.getByLabel('发送消息').click()
    await expect(page.getByRole('main').getByText('你好', { exact: true })).toBeVisible()
    await expect(page.getByText(/ChatGPT 演示助手|界面复刻 Demo/)).toBeVisible({ timeout: 5000 })
  })

  test('Enter 发送 Shift+Enter 换行', async ({ page }) => {
    const textarea = page.getByPlaceholder('询问任何问题')
    await textarea.fill('line1')
    await textarea.press('Shift+Enter')
    await textarea.type('line2')
    const value = await textarea.inputValue()
    expect(value).toContain('\n')
    await textarea.press('Enter')
    await expect(page.getByRole('main').getByText('line1 line2', { exact: true })).toBeVisible()
  })

  test('新对话清空当前视图', async ({ page, viewport }) => {
    test.setTimeout(15000)
    await page.getByPlaceholder('询问任何问题').fill('测试消息')
    await page.getByLabel('发送消息').click()
    await expect(page.getByRole('main').getByText('测试消息', { exact: true })).toBeVisible()
    if ((viewport?.width ?? 1280) < 1024) {
      await page.getByRole('button', { name: '打开侧边栏' }).click()
    }
    await page.getByRole('button', { name: '新对话' }).click()
    await expect(page.getByText('今天有什么可以帮到你？')).toBeVisible()
  })
})

test.describe('主题切换', () => {
  test('dark/light 切换并持久化', async ({ page }) => {
    await page.goto('/')
    const toggle = page.getByRole('button', { name: /切换到浅色模式|切换到深色模式/ })
    const root = page.locator('html')
    await expect(root).toHaveAttribute('data-theme', /^(light|dark)$/)
    const themeAfterToggle = (await root.getAttribute('data-theme')) === 'dark' ? 'light' : 'dark'

    await toggle.click()
    await expect(root).toHaveAttribute('data-theme', themeAfterToggle)
    await page.reload()
    await expect(root).toHaveAttribute('data-theme', themeAfterToggle)
  })
})

test.describe('响应式布局', () => {
  test('移动端侧边栏 drawer', async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 1280) >= 1024, '仅移动端测试')
    await page.goto('/chat')
    await page.getByLabel('打开侧边栏').click()
    await expect(page.getByRole('dialog', { name: '侧边栏' })).toBeVisible()
    await expect(page.getByRole('button', { name: '新对话' })).toBeVisible()
    await page.getByLabel('关闭侧边栏').click()
    await expect(page.getByRole('dialog', { name: '侧边栏' })).toBeHidden()
  })

  test('桌面端固定侧边栏可见', async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 1280) < 1024, '仅桌面端测试')
    await page.goto('/chat')
    await expect(page.getByRole('button', { name: '新对话' })).toBeVisible()
    await expect(page.getByLabel('打开侧边栏')).toBeHidden()
  })

  test('页面在目标视口下无横向溢出', async ({ page }) => {
    await page.goto('/chat')
    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
    })
    expect(hasOverflow).toBe(false)
  })
})
