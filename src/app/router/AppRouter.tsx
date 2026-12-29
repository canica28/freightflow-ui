import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '../../layouts/AppLayout'
import { BillingsPage } from '../../features/accounting/BillingsPage'
import { PayablesPage } from '../../features/accounting/PayablesPage'
import { AuthPage } from '../../features/auth'
import { CarriersPage } from '../../features/carriers'
import { CarrierProfilePage } from '../../features/carriers/CarrierProfilePage'
import { CustomersPage } from '../../features/customers'
import { CustomerDetailPage } from '../../features/customers/CustomerDetailPage'
import { DashboardPage } from '../../features/dashboard'
import { DriversPage } from '../../features/drivers'
import { FinancePage } from '../../features/finance'
import { LoadsPage } from '../../features/loads'
import { LoadDetailPage } from '../../features/loads/LoadDetailPage'
import { CarrierQuotesPage } from '../../features/quotes/CarrierQuotesPage'
import { CustomerQuotesPage } from '../../features/quotes/CustomerQuotesPage'
import { ShipmentsPage } from '../../features/shipments'

export function AppRouter() {
  return (
    <Routes>
      <Route path="/auth" element={<AuthPage />} />
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/loads" element={<LoadsPage />} />
        <Route path="/loads/:id" element={<LoadDetailPage />} />
        <Route path="/customer-quotes" element={<CustomerQuotesPage />} />
        <Route path="/carrier-quotes" element={<CarrierQuotesPage />} />
        <Route path="/billings" element={<BillingsPage />} />
        <Route path="/payables" element={<PayablesPage />} />
        <Route path="/shipments" element={<ShipmentsPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/customers/:id" element={<CustomerDetailPage />} />
        <Route path="/carriers" element={<CarriersPage />} />
        <Route path="/carriers/:id" element={<CarrierProfilePage />} />
        <Route path="/drivers" element={<DriversPage />} />
        <Route path="/finance" element={<FinancePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
