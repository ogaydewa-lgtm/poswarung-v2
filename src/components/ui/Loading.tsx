import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export function Loading({ size = 18, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={cn('animate-spin text-gray-400', className)} />;
}

export function PageLoader() {
  return (
    <div className="flex h-64 items-center justify-center">
      <Loading size={28} />
    </div>
  );
}
