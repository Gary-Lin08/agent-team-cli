import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useTheme } from '@/hooks/useTheme'
import { resolveTheme } from '@/types/theme'
import { IconButton } from './IconButton'

interface ThemeToggleProps {
  size?: 'sm' | 'md'
  className?: string
}

export function ThemeToggle({ size = 'md', className }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme()
  const resolved = resolveTheme(theme)
  const iconSize = size === 'sm' ? 16 : 18

  return (
    <IconButton
      icon={
        resolved === 'dark' ? (
          <Sun size={iconSize} />
        ) : (
          <Moon size={iconSize} />
        )
      }
      label={resolved === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
      size={size === 'sm' ? 'sm' : 'md'}
      onClick={toggleTheme}
      className={cn(className)}
    />
  )
}
