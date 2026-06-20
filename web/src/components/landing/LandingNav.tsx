import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import { Button } from '@/components/ui/Button'
import { ThemeToggle } from '@/components/ui/ThemeToggle'

const NAV_LINKS = [
  { label: '功能', href: '#features' },
  { label: '定价', href: '#pricing' },
  { label: '企业', href: '#enterprise' },
]

export function LandingNav() {
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-primary)]/80 backdrop-blur-md">
      <nav className="mx-auto flex h-[var(--navbar-height)] max-w-[var(--page-max-width)] items-center justify-between px-4 md:px-6">
        <Link to="/" className="text-[var(--color-text-primary)] no-underline">
          <Logo />
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          <Button variant="ghost" onClick={() => navigate('/login')}>
            登录
          </Button>
          <Button onClick={() => navigate('/chat')}>免费试用</Button>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle size="sm" />
          <button
            type="button"
            aria-label="打开菜单"
            className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] hover:bg-[var(--state-hover-overlay)]"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="border-t border-[var(--color-border-subtle)] bg-[var(--color-bg-primary)] px-4 py-4 md:hidden">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="block py-3 text-[var(--color-text-secondary)]"
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <div className="mt-4 flex flex-col gap-2">
            <Button variant="ghost" fullWidth onClick={() => navigate('/login')}>
              登录
            </Button>
            <Button fullWidth onClick={() => navigate('/chat')}>
              免费试用
            </Button>
          </div>
        </div>
      )}
    </header>
  )
}
