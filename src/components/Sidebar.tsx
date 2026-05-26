import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  Receipt,
  BarChart3,
  Fuel,
  Settings,
  CreditCard,
  Calendar,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { cn } from '../lib/utils';

type MenuItem = { to: string; label: string; icon: LucideIcon; roles?: string[] };

const MENU: MenuItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/pos', label: 'Kasir', icon: ShoppingCart },
  { to: '/products', label: 'Produk', icon: Package },
  { to: '/customers', label: 'Pelanggan', icon: Users },
  { to: '/transactions', label: 'Transaksi', icon: Receipt },
  { to: '/reports', label: 'Laporan', icon: BarChart3 },
  { to: '/fuel', label: 'Bensin', icon: Fuel },
  { to: '/calendar', label: 'Kalender', icon: Calendar },
  { to: '/billing', label: 'Billing', icon: CreditCard },
  { to: '/settings', label: 'Pengaturan', icon: Settings, roles: ['owner', 'superadmin'] },
];

export function Sidebar() {
  const { role } = useAuth();

  return (
    <aside className="hidden w-56 shrink-0 flex-col border-r border-gray-200 bg-white md:flex">
      <div className="flex h-14 items-center border-b border-gray-200 px-4">
        <span className="text-base font-semibold text-brand-700">POS Warung</span>
      </div>
      <nav className="flex-1 overflow-y-auto p-2">
        {MENU.filter((m) => !m.roles || m.roles.includes(role || '')).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'mb-0.5 flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors',
                isActive
                  ? 'bg-brand-100 text-brand-700 font-medium'
                  : 'text-gray-700 hover:bg-gray-100',
              )
            }
          >
            <item.icon size={18} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
