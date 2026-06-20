import { useEffect } from 'react'
import { useThemeStore, initTheme } from '@/stores/themeStore'
import type { Theme } from '@/types/theme'

export function useThemeInit(): void {
  useEffect(() => {
    initTheme()
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => {
      const theme = useThemeStore.getState().theme
      if (theme === 'system') {
        initTheme()
      }
    }
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
}

export function useTheme(): { theme: Theme; setTheme: (t: Theme) => void; toggleTheme: () => void } {
  const theme = useThemeStore((s) => s.theme)
  const setTheme = useThemeStore((s) => s.setTheme)
  const toggleTheme = useThemeStore((s) => s.toggleTheme)
  return { theme, setTheme, toggleTheme }
}
