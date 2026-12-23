import { BrowserRouter, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { DemoDataProvider } from './data/DemoDataProvider'
import { CloudApp } from './CloudApp'
import { isExample } from './lib/example'
import { supabase } from './lib/supabase'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { ClientsPage } from './pages/ClientsPage'
import { ClientDetailPage } from './pages/ClientDetailPage'
import { NewClientPage } from './pages/NewClientPage'
import { AppliancesPage } from './pages/AppliancesPage'
import { ApplianceDetailPage } from './pages/ApplianceDetailPage'
import { NewAppliancePage } from './pages/NewAppliancePage'
import { RepairsPage } from './pages/RepairsPage'
import { RepairDetailPage } from './pages/RepairDetailPage'
import { NewRepairPage } from './pages/NewRepairPage'
import { SettingsPage } from './pages/SettingsPage'
import { AgendaPage } from './pages/AgendaPage'
import { ImportPage } from './pages/ImportPage'
import { ExportPage } from './pages/ExportPage'
import { QuotesPage } from './pages/QuotesPage'
import { EditClientPage } from './pages/EditClientPage'
import { EditAppliancePage } from './pages/EditAppliancePage'
import { NewQuotePage } from './pages/NewQuotePage'
import { QuoteDetailPage } from './pages/QuoteDetailPage'
import { EmptyState, PageHeader } from './components/ui'

// Con credenciales de Supabase → datos reales con inicio de sesión.
// Sin credenciales → modo demo con datos de prueba.
function DataRoot({ children }: { children: ReactNode }) {
  return supabase && !isExample ? <CloudApp db={supabase}>{children}</CloudApp> : <DemoDataProvider>{children}</DemoDataProvider>
}

export default function App() {
  return (
    <DataRoot>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="clientes" element={<ClientsPage />} />
            <Route path="clientes/nuevo" element={<NewClientPage />} />
            <Route path="clientes/:id" element={<ClientDetailPage />} />
            <Route path="clientes/:id/editar" element={<EditClientPage />} />
            <Route path="electrodomesticos" element={<AppliancesPage />} />
            <Route path="electrodomesticos/nuevo" element={<NewAppliancePage />} />
            <Route path="electrodomesticos/:id" element={<ApplianceDetailPage />} />
            <Route path="electrodomesticos/:id/editar" element={<EditAppliancePage />} />
            <Route path="reparaciones" element={<RepairsPage />} />
            <Route path="reparaciones/nueva" element={<NewRepairPage />} />
            <Route path="reparaciones/:id" element={<RepairDetailPage />} />
            <Route path="agenda" element={<AgendaPage />} />
            <Route path="presupuestos" element={<QuotesPage />} />
            <Route path="presupuestos/nuevo" element={<NewQuotePage />} />
            <Route path="presupuestos/:id" element={<QuoteDetailPage />} />
            <Route path="ajustes" element={<SettingsPage />} />
            <Route path="ajustes/importar" element={<ImportPage />} />
            <Route path="ajustes/exportar" element={<ExportPage />} />
            <Route
              path="*"
              element={
                <>
                  <PageHeader title="No encontrado" back />
                  <EmptyState icon="search" title="Esta página no existe" />
                </>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </DataRoot>
  )
}
