import { Megaphone, MessageSquareHeart } from 'lucide-react';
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
      className="rounded-2xl border border-indigo-200/90 bg-gradient-to-r from-indigo-50/90 via-sky-50/60 to-white p-4 shadow-2xs dark:border-indigo-800/70 dark:from-indigo-950/45 dark:via-slate-900 dark:to-slate-900 sm:px-5"
    >
      <div className="space-y-3">
        {generalNote && (
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
              <Megaphone className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-xs font-bold tracking-wide text-indigo-800 uppercase dark:text-indigo-300">
                Ghi chú tháng từ quản lý
              </h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {generalNote}
              </p>
            </div>
          </div>
        )}

        {generalNote && personalNote && (
          <div className="border-t border-indigo-200/70 dark:border-indigo-800/60" />
        )}

        {personalNote && (
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-900/60 dark:text-teal-300">
              <MessageSquareHeart className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-xs font-bold tracking-wide text-teal-800 uppercase dark:text-teal-300">
                Ghi chú riêng cho {currentUser}
              </h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {personalNote}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
