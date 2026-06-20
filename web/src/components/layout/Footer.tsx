const LINK_GROUPS = [
  {
    title: '产品',
    links: [
      { label: 'ChatGPT', href: '/chat' },
      { label: 'API', href: '#' },
      { label: 'Enterprise', href: '#enterprise' },
    ],
  },
  {
    title: '公司',
    links: [
      { label: '关于', href: '#' },
      { label: '博客', href: '#' },
      { label: '招聘', href: '#' },
    ],
  },
  {
    title: '资源',
    links: [
      { label: '帮助中心', href: '#' },
      { label: '社区', href: '#' },
      { label: '文档', href: '#' },
    ],
  },
  {
    title: '法律',
    links: [
      { label: '隐私政策', href: '#' },
      { label: '服务条款', href: '#' },
      { label: 'Cookie', href: '#' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="border-t border-[var(--color-border-subtle)] py-[var(--space-12)]">
      <div className="mx-auto max-w-[var(--page-max-width)] px-4 md:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {LINK_GROUPS.map((group) => (
            <div key={group.title}>
              <h4 className="mb-4 text-sm font-semibold">{group.title}</h4>
              <ul className="space-y-2">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="text-sm text-[var(--color-text-secondary)] no-underline transition-colors hover:text-[var(--color-text-primary)]"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-12 text-center text-sm text-[var(--color-text-tertiary)]">
          © 2026 OpenAI Clone Project. Demo only.
        </p>
      </div>
    </footer>
  )
}
