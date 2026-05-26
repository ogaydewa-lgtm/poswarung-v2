import { LogOut } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function Topbar() {
  const { user, role, signOut } = useAuth();

  return (
    <header className="flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4 md:px-6">
      <div className="text-sm text-gray-600">
        {user?.email}{' '}
        <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium uppercase">
          {role || '—'}
        </span>
      </div>
      <button
        onClick={() => signOut()}
        className="flex items-center gap-1 rounded-md px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
      >
        <LogOut size={16} />
        <span className="hidden md:inline">Keluar</span>
      </button>
    </header>
  );
}
