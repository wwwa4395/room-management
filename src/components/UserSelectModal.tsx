import { X } from 'lucide-react';
import { ADMIN_MEMBER, isWaterManager, MEMBERS } from '../constants/room';
import type { MemberName } from '../types';
import { useModalA11y } from './useModalA11y';

interface UserSelectModalProps {
  isOpen: boolean;
  currentUser: MemberName | null;
  onSelect: (member: MemberName) => void;
  onClose?: () => void;
}

export function UserSelectModal({
  isOpen,
  currentUser,
  onSelect,
  onClose,
}: UserSelectModalProps) {
  const dialogRef = useModalA11y(isOpen, currentUser ? onClose : undefined);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && currentUser && onClose) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-select-title"
        className="w-full max-w-sm rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 shadow-lg sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[var(--color-secondary)] uppercase">
              Phòng 1204
            </p>
            <h2
              id="user-select-title"
              className="mt-0.5 text-base font-semibold text-[var(--color-foreground)]"
            >
              Chọn thành viên
            </h2>
          </div>
          {currentUser && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]"
              aria-label="Đóng hộp thoại chọn thành viên"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-4 divide-y divide-[var(--color-divider)] overflow-hidden rounded-xl border border-[var(--color-border)]">
          {MEMBERS.map((member) => {
            const isSelected = currentUser === member;
            const isAdmin = member === ADMIN_MEMBER;
            const isWater = isWaterManager(member);

            return (
              <button
                key={member}
                type="button"
                onClick={() => onSelect(member)}
                className={`flex min-h-11 w-full items-center justify-between px-4 py-2.5 text-left text-sm transition ${
                  isSelected
                    ? 'bg-[var(--color-primary-tint)] font-semibold text-[#1E40AF] dark:text-[#93C5FD]'
                    : 'bg-[var(--color-card)] text-[var(--color-foreground)] hover:bg-[var(--table-row-hover)]'
                }`}
              >
                <span>{member}</span>
                <span className="text-[11px] font-normal text-[var(--color-muted-foreground)]">
                  {isAdmin ? 'Quản lý' : isWater ? 'Nước uống' : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
