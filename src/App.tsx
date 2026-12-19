import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from '@/components/AdminLayout'
import { CustomerShell } from '@/components/customer/CustomerShell'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { CatalogPage } from '@/pages/customer/CatalogPage'
import { PropertyDetailsPage } from '@/pages/customer/PropertyDetailsPage'
import { AdminPropertyDetailPage } from '@/pages/admin/AdminPropertyDetailPage'
import { DashboardPage } from '@/pages/admin/DashboardPage'
import { FindPage } from '@/pages/admin/FindPage'
import { LoginPage } from '@/pages/admin/LoginPage'
import { PropertiesPage } from '@/pages/admin/PropertiesPage'
import { PropertyFormPage } from '@/pages/admin/PropertyFormPage'
import { SettingsPage } from '@/pages/admin/SettingsPage'

export default function App() {
  return (
    <Routes>
      <Route path="/broker/:slug" element={<CustomerShell />}>
        <Route index element={<CatalogPage />} />
        <Route path="properties/:id" element={<PropertyDetailsPage />} />
      </Route>

      <Route element={<CustomerShell />}>
        <Route index element={<CatalogPage />} />
        <Route path="properties/:id" element={<PropertyDetailsPage />} />
      </Route>

      <Route path="/admin/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="properties" element={<PropertiesPage />} />
          <Route path="properties/new" element={<PropertyFormPage />} />
          <Route path="properties/:id" element={<AdminPropertyDetailPage />} />
          <Route path="properties/:id/edit" element={<PropertyFormPage />} />
          <Route path="find" element={<FindPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
