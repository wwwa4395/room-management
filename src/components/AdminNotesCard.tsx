import type { MemberName, MonthBlock } from '../types';

interface AdminNotesCardProps {
  month: MonthBlock;
  currentUser: MemberName;
}

/**
 * Displays Admin's month-wide note and/or personal note for `currentUser`.
 * Automatically hides completely (returns null) when both are empty.
 */
export function AdminNotesCard({ month, currentUser }: AdminNotesCardProps) {
  const generalNote = (month.monthNote || '').trim();
  const personalNote = (month.memberNotes?.[currentUser] || '').trim();

  if (!generalNote && !personalNote) {
    return null;
  }

  return (
    <section
      aria-label="Ghi chú từ quản lý"
      className="rounded-xl border border-[var(--color-primary-border)] border-l-2 border-l-[var(--color-secondary)] bg-[var(--color-primary-tint)] px-4 py-3.5"
    >
      <div className="space-y-2.5">
        {generalNote && (
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#1E40AF] uppercase dark:text-[#93C5FD]">
              Ghi chú tháng từ quản lý
            </p>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[var(--color-foreground)]">
              {generalNote}
            </p>
          </div>
        )}

        {generalNote && personalNote && (
          <div className="border-t border-[var(--color-primary-border)]" />
        )}

        {personalNote && (
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#047857] uppercase dark:text-[#34D399]">
              Ghi chú riêng cho {currentUser}
            </p>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[var(--color-foreground)]">
              {personalNote}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
