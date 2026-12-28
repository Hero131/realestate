import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import {
  HomeIcon,
  LogoutIcon,
  PlusIcon,
  PropertiesIcon,
  SearchIcon,
  SettingsIcon,
} from '@/components/admin/AdminIcons'
import { buttonClasses } from '@/components/ui'

const NAV_LEFT = [
  { to: '/admin', label: 'Home', end: true, icon: 'home' },
  { to: '/admin/properties', label: 'Properties', end: false, icon: 'properties' },
] as const

const NAV_RIGHT = [
  { to: '/admin/find', label: 'Find', end: false, icon: 'find' },
  { to: '/admin/settings', label: 'Settings', end: false, icon: 'settings' },
] as const

const ALL_NAV = [...NAV_LEFT, ...NAV_RIGHT]

function NavIcon({
  icon,
  className,
}: {
  icon: (typeof ALL_NAV)[number]['icon']
  className?: string
}) {
  switch (icon) {
    case 'home':
      return <HomeIcon className={className} />
    case 'properties':
      return <PropertiesIcon className={className} />
    case 'find':
      return <SearchIcon className={className} />
    case 'settings':
      return <SettingsIcon className={className} />
  }
}

export function AdminLayout() {
  const { broker, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Property add/edit and detail views render their own sticky bottom action bars
  const isSubPage =
    location.pathname.startsWith('/admin/properties/new') ||
    /^\/admin\/properties\/[^/]+/.test(location.pathname)

  async function handleSignOut() {
    await signOut()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] lg:flex">
      {/* Desktop Left Sidebar (>=1024px) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--border)] lg:bg-[var(--surface)]">
        <div className="border-b border-[var(--border)] px-5 py-5">
          <p className="text-[16px] font-medium text-[var(--muted)]">Broker Admin</p>
          <h1 className="mt-0.5 truncate text-[20px] font-extrabold text-[var(--primary)]">
            {broker?.company_name ?? 'Dashboard'}
          </h1>
        </div>

        <div className="p-4 pb-2">
          <Link
            to="/admin/properties/new"
            className={buttonClasses({ variant: 'primary', size: 'xl', fullWidth: true })}
          >
            <PlusIcon className="h-5 w-5 shrink-0" />
            <span>Add property</span>
          </Link>
        </div>

        <nav className="flex-1 space-y-2 p-4 pt-2" aria-label="Admin navigation">
          {ALL_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `pressable flex min-h-[52px] items-center gap-3 rounded-[14px] px-4 text-[18px] font-semibold ${
                  isActive
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--ink)] hover:bg-[#F3EFE8]'
                }`
              }
            >
              <NavIcon icon={item.icon} className="h-5 w-5 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[var(--border)] p-4">
          <button
            type="button"
            onClick={handleSignOut}
            className="pressable flex min-h-[52px] w-full items-center gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 text-[18px] font-semibold text-[var(--ink)] hover:bg-[#F3EFE8]"
          >
            <LogoutIcon className="h-5 w-5 shrink-0" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top App Bar (<1024px) */}
        <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)] lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <h1 className="truncate text-[20px] font-extrabold text-[var(--primary)]">
              {broker?.company_name ?? 'Broker Admin'}
            </h1>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Log out"
              className="pressable inline-flex min-h-[52px] shrink-0 items-center gap-1.5 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[16px] font-semibold text-[var(--ink)] hover:bg-[#F3EFE8]"
            >
              <LogoutIcon className="h-5 w-5 shrink-0" />
              <span>Log out</span>
            </button>
          </div>
        </header>

        <main
          className={`mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 lg:py-8 ${
            isSubPage ? 'pb-28 lg:pb-24' : 'pb-[112px] lg:pb-10'
          }`}
        >
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Nav: 5 slots with raised center [+ Add] circle */}
      {!isSubPage && (
        <nav
          aria-label="Admin navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] lg:hidden"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <div className="grid h-[64px] grid-cols-5 items-center">
            {NAV_LEFT.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `pressable flex h-full flex-col items-center justify-center gap-1 text-[16px] font-semibold leading-none ${
                    isActive ? 'text-[var(--primary)]' : 'text-[var(--muted)]'
                  }`
                }
              >
                <NavIcon icon={item.icon} className="h-5 w-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            ))}

            {/* Center raised [+ Add] circle */}
            <div className="flex items-center justify-center">
              <Link
                to="/admin/properties/new"
                aria-label="Add property"
                className="pressable -mt-6 flex h-[56px] w-[56px] items-center justify-center rounded-full bg-[var(--primary)] text-white shadow-[0_6px_16px_rgba(0,0,0,0.22)] ring-4 ring-[var(--surface)] hover:bg-[var(--primary-hover)]"
              >
                <PlusIcon className="h-7 w-7" />
              </Link>
            </div>

            {NAV_RIGHT.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `pressable flex h-full flex-col items-center justify-center gap-1 text-[16px] font-semibold leading-none ${
                    isActive ? 'text-[var(--primary)]' : 'text-[var(--muted)]'
                  }`
                }
              >
                <NavIcon icon={item.icon} className="h-5 w-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}
