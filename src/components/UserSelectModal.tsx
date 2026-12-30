import { Droplets, ShieldCheck, User, X } from 'lucide-react';
import { ADMIN_MEMBER, isWaterManager, MEMBERS } from '../constants/room';
import type { MemberName } from '../types';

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
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-teal-600 uppercase dark:text-teal-400">
              Phòng 1204
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              Chọn tên của bạn
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Không cần mật khẩu. Hệ thống sẽ ghi nhớ tên trên thiết bị này và bạn có thể đổi bất cứ lúc nào.
            </p>
          </div>
          {currentUser && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Đóng"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-2">
          {MEMBERS.map((member) => {
            const isSelected = currentUser === member;
            const isAdmin = member === ADMIN_MEMBER;
            const isWater = isWaterManager(member);

            return (
              <button
                key={member}
                type="button"
                onClick={() => onSelect(member)}
                className={`group flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                  isSelected
                    ? 'border-teal-500 bg-teal-50/80 ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-teal-950/50'
                    : 'border-slate-200 bg-slate-50/60 hover:border-teal-400 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-teal-500/60 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                        isSelected
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-200/80 text-slate-700 group-hover:bg-teal-100 group-hover:text-teal-700 dark:bg-slate-700 dark:text-slate-200 dark:group-hover:bg-teal-900/60 dark:group-hover:text-teal-300'
                      }`}
                    >
                      {member.charAt(0)}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {member}
                    </span>
                  </div>
                  {isSelected && (
                    <span className="h-2 w-2 rounded-full bg-teal-500" />
                  )}
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  {isAdmin && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                      <ShieldCheck className="h-3 w-3" />
                      Quản lý
                    </span>
                  )}
                  {isWater && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-sky-100 px-1.5 py-0.5 text-[11px] font-medium text-sky-800 dark:bg-sky-900/40 dark:text-sky-300">
                      <Droplets className="h-3 w-3" />
                      Nước uống
                    </span>
                  )}
                  {!isAdmin && !isWater && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-700/70 dark:text-slate-300">
                      <User className="h-3 w-3" />
                      Thành viên
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
