import { useLayoutEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { useOnline } from '../hooks/useOnline'
import { Icon, type IconName } from './Icon'

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Inicio', icon: 'home' },
  { to: '/clientes', label: 'Clientes', icon: 'users' },
  { to: '/reparaciones', label: 'Reparaciones', icon: 'wrench' },
  { to: '/electrodomesticos', label: 'Equipos', icon: 'appliance' },
  { to: '/ajustes', label: 'Ajustes', icon: 'settings' },
]

/**
 * Móvil: barra de navegación inferior (zona del pulgar).
 * Tablet/ordenador: barra lateral y contenido centrado.
 */
export function Layout() {
  // Cada pantalla nueva se abre por arriba; al volver atrás se respeta donde estabas
  const online = useOnline()
  const { pathname } = useLocation()
  const navigation = useNavigationType()
  useLayoutEffect(() => {
    if (navigation !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navigation])

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-slate-200 bg-white px-3 py-6 md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-3">
          <img src="/icons/icon.svg" alt="" className="size-9 rounded-xl" />
          <span className="text-lg font-bold tracking-tight">Bolty</span>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex h-11 items-center gap-3 rounded-xl px-3 font-medium ${isActive ? 'bg-blue-50 text-brand' : 'text-slate-600 hover:bg-slate-50'}`
              }
            >
              <Icon name={item.icon} />
              {item.label === 'Equipos' ? 'Electrodomésticos' : item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-3xl pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-8 md:pb-12">
        {!online && <p role="status" className="bg-amber-100 px-4 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-center text-sm font-medium text-amber-900">Sin conexión. Puedes consultar lo que ya está cargado.</p>}
        <Outlet />
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Navegación principal"
      >
        <div className="grid grid-cols-5">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium ${isActive ? 'text-brand' : 'text-slate-500'}`
              }
            >
              <Icon name={item.icon} className="size-6" />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
