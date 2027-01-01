import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { BillingsPage } from '../../features/accounting/BillingsPage'
import { PayablesPage } from '../../features/accounting/PayablesPage'
import { AuthPage } from '../../features/auth'
import { CarriersPage } from '../../features/carriers'
import { CarrierFormPage } from '../../features/carriers/CarrierFormPage'
import { CarrierProfilePage } from '../../features/carriers/CarrierProfilePage'
import { CustomersPage } from '../../features/customers'
import { CustomerDetailPage } from '../../features/customers/CustomerDetailPage'
import { CustomerFormPage } from '../../features/customers/CustomerFormPage'
import { DashboardPage } from '../../features/dashboard'
import { EmployeesPage } from '../../features/employees/EmployeesPage'
import { FinancePage } from '../../features/finance'
import { LoadsPage } from '../../features/loads'
import { LoadDetailPage } from '../../features/loads/LoadDetailPage'
import { LoadFormPage } from '../../features/loads/LoadFormPage'
import { CarrierQuotesPage } from '../../features/quotes/CarrierQuotesPage'
import { CustomerQuotesPage } from '../../features/quotes/CustomerQuotesPage'
import { ShipmentsPage } from '../../features/shipments'
import { AppLayout } from '../../layouts/AppLayout'
import { Spinner } from '../../shared/components'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <Spinner />
      </div>
    )
  }
  if (!user) {
    return <Navigate to="/auth" replace />
  }
  return <>{children}</>
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth()
  if (!isAdmin) {
    return <Navigate to="/" replace />
  }
  return <>{children}</>
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/login" element={<Navigate to="/auth" replace />} />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/customers/new" element={<CustomerFormPage />} />
        <Route path="/customers/:id/edit" element={<CustomerFormPage />} />
        <Route path="/customers/:id" element={<CustomerDetailPage />} />
        <Route path="/carriers" element={<CarriersPage />} />
        <Route path="/carriers/new" element={<CarrierFormPage />} />
        <Route path="/carriers/:id/edit" element={<CarrierFormPage />} />
        <Route path="/carriers/:id" element={<CarrierProfilePage />} />
        <Route path="/loads" element={<LoadsPage />} />
        <Route path="/loads/new" element={<LoadFormPage />} />
        <Route path="/loads/:id/edit" element={<LoadFormPage />} />
        <Route path="/loads/:id" element={<LoadDetailPage />} />
        <Route path="/customer-quotes" element={<CustomerQuotesPage />} />
        <Route path="/carrier-quotes" element={<CarrierQuotesPage />} />
        <Route path="/billings" element={<BillingsPage />} />
        <Route path="/payables" element={<PayablesPage />} />
        <Route path="/shipments" element={<ShipmentsPage />} />
        <Route path="/finance" element={<FinancePage />} />
        <Route
          path="/employees"
          element={
            <RequireAdmin>
              <EmployeesPage />
            </RequireAdmin>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
