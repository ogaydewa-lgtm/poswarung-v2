import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { Placeholder } from './pages/Placeholder';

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
            <Route path="/pos" element={<Placeholder />} />
            <Route path="/products" element={<Placeholder />} />
            <Route path="/customers" element={<Placeholder />} />
            <Route path="/transactions" element={<Placeholder />} />
            <Route path="/reports" element={<Placeholder />} />
            <Route path="/fuel" element={<Placeholder />} />
            <Route path="/lpg" element={<Placeholder />} />
            <Route path="/calendar" element={<Placeholder />} />
            <Route path="/billing" element={<Placeholder />} />
            <Route path="/settings" element={<Placeholder />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
