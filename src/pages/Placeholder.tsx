import { useLocation } from 'react-router-dom';

export function Placeholder() {
  const loc = useLocation();
  return (
    <div className="rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center">
      <h2 className="text-lg font-semibold text-gray-700">Belum dibikin</h2>
      <p className="mt-1 text-sm text-gray-500">
        Halaman <code className="rounded bg-gray-100 px-1">{loc.pathname}</code> belum di-migrate
        dari V1. Coming soon.
      </p>
    </div>
  );
}
