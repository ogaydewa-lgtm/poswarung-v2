import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          'w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm',
          'placeholder:text-gray-400',
          'disabled:bg-gray-50 disabled:text-gray-500',
          className,
        )}
        {...rest}
      />
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          'w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm',
          'placeholder:text-gray-400 disabled:bg-gray-50',
          className,
        )}
        {...rest}
      />
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, ...rest }, ref) {
    return (
      <select
        ref={ref}
        className={cn(
          'w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm',
          'disabled:bg-gray-50',
          className,
        )}
        {...rest}
      />
    );
  },
);

export function FieldLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn('mb-1 block text-sm font-medium text-gray-700', className)}>{children}</span>;
}
