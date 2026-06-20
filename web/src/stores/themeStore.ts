import { create } from 'zustand'
import { applyTheme, type Theme } from '@/types/theme'
import { getStorageItem, setStorageItem } from '@/lib/storage'

const STORAGE_KEY = 'chatgpt-clone-theme'

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: getStorageItem<Theme>(STORAGE_KEY, 'dark'),
  setTheme: (theme) => {
    setStorageItem(STORAGE_KEY, theme)
    applyTheme(theme)
    set({ theme })
  },
  toggleTheme: () => {
    const current = get().theme
    const resolved = current === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : current
    const next = resolved === 'dark' ? 'light' : 'dark'
    get().setTheme(next)
  },
}))

export function initTheme(): void {
  const theme = getStorageItem<Theme>(STORAGE_KEY, 'dark')
  applyTheme(theme)
}
