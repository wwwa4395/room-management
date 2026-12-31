import { useEffect, useRef } from 'react';

/**
 * Implements WCAG modal dialog focus management (UI/UX Pro Max `Modal Dialog Focus`):
 * - Saves opener focus and restores it on close
 * - Moves initial focus inside the dialog when opened
 * - Closes on Escape when `onClose` is provided
 */
export function useModalA11y(isOpen: boolean, onClose?: () => void) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    openerRef.current = document.activeElement as HTMLElement | null;

    // Move focus inside dialog if nothing inside is already auto-focused
    const frame = requestAnimationFrame(() => {
      const container = dialogRef.current;
      if (container && !container.contains(document.activeElement)) {
        container.focus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown);
      if (openerRef.current && typeof openerRef.current.focus === 'function') {
        openerRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  return dialogRef;
}
