import { describe, it, expect, beforeEach, vi } from 'vitest'
import { applyTheme, resolveTheme } from '@/types/theme'
import { useThemeStore } from '@/stores/themeStore'

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.classList.remove('dark')
  })

  describe('resolveTheme', () => {
    it('light/dark 直接返回', () => {
      expect(resolveTheme('light')).toBe('light')
      expect(resolveTheme('dark')).toBe('dark')
    })

    it('system 跟随 prefers-color-scheme', () => {
      vi.spyOn(window, 'matchMedia').mockReturnValue({
        matches: true,
        media: '(prefers-color-scheme: dark)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      } as unknown as MediaQueryList)
      expect(resolveTheme('system')).toBe('dark')
    })
  })

  describe('applyTheme', () => {
    it('设置 data-theme 和 dark class', () => {
      applyTheme('dark')
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
      expect(document.documentElement.classList.contains('dark')).toBe(true)

      applyTheme('light')
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')
      expect(document.documentElement.classList.contains('dark')).toBe(false)
    })
  })

  describe('useThemeStore', () => {
    it('toggleTheme 在 dark/light 间切换并持久化', () => {
      useThemeStore.setState({ theme: 'dark' })
      useThemeStore.getState().toggleTheme()
      expect(useThemeStore.getState().theme).toBe('light')
      expect(localStorage.getItem('chatgpt-clone-theme')).toBe('"light"')
      expect(document.documentElement.getAttribute('data-theme')).toBe('light')

      useThemeStore.getState().toggleTheme()
      expect(useThemeStore.getState().theme).toBe('dark')
    })

    it('setTheme 写入 localStorage', () => {
      useThemeStore.getState().setTheme('light')
      expect(localStorage.getItem('chatgpt-clone-theme')).toBe('"light"')
    })
  })
})
