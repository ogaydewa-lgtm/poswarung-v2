/**
 * Toast/alert helpers via sweetalert2 — match kost app pattern.
 */
import Swal from 'sweetalert2';

export function toastSuccess(text: string) {
  Swal.fire({
    icon: 'success',
    title: text,
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 1800,
  });
}

export function toastError(text: string) {
  Swal.fire({
    icon: 'error',
    title: 'Error',
    text,
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3500,
  });
}

export async function confirmAction(title: string, text?: string, confirmLabel = 'Ya, lanjut') {
  const r = await Swal.fire({
    title,
    text,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: confirmLabel,
    cancelButtonText: 'Batal',
    reverseButtons: true,
    confirmButtonColor: '#16a34a',
    cancelButtonColor: '#6b7280',
  });
  return r.isConfirmed;
}
