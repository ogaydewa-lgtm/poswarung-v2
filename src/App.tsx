import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { Products } from './pages/Products';
import { Categories } from './pages/Categories';
import { POS } from './pages/POS';
import { Customers } from './pages/Customers';
import { Debts } from './pages/Debts';
import { Shifts } from './pages/Shifts';
import { Transactions } from './pages/Transactions';
import { Reports } from './pages/Reports';
import { Fuel } from './pages/Fuel';
import { LPG } from './pages/LPG';
import { Expenses } from './pages/Expenses';
import { Settings } from './pages/Settings';
import { Billing } from './pages/Billing';
import { Calendar } from './pages/Calendar';
import { Superadmin } from './pages/Superadmin';
import { Employees } from './pages/Employees';
import { Broadcast } from './pages/Broadcast';
import { WaGateway } from './pages/WaGateway';
import { Pakkasir } from './pages/Pakkasir';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* App routes (authenticated) */}
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/pos" element={<POS />} />
            <Route path="/products" element={<Products />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/debts" element={<Debts />} />
            <Route path="/shifts" element={<Shifts />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/fuel" element={<Fuel />} />
            <Route path="/lpg" element={<LPG />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/billing" element={<Billing />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/broadcast" element={<Broadcast />} />
            <Route path="/wa-gateway" element={<WaGateway />} />
            <Route
              path="/employees"
              element={
                <ProtectedRoute allow={['owner', 'superadmin']}>
                  <Employees />
                </ProtectedRoute>
              }
            />
            <Route
              path="/superadmin"
              element={
                <ProtectedRoute allow={['superadmin']}>
                  <Superadmin />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pakkasir"
              element={
                <ProtectedRoute allow={['superadmin']}>
                  <Pakkasir />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
