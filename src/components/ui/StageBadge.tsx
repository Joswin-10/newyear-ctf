import { CheckCircle2, Lock, Unlock } from 'lucide-react';
import type { StageStatus } from '../../types/ui';

interface Props {
  status: StageStatus;
  compact?: boolean;
}

const CONFIG: Record<
  StageStatus,
  { label: string; className: string; Icon: typeof Lock }
> = {
  locked: {
    label: 'Locked',
    className: 'bg-[#590c1c]/8 text-[#590c1c] border-[#590c1c]/20',
    Icon: Lock,
  },
  unlocked: {
    label: 'Open',
    className: 'bg-[#e3c288]/28 text-[#6f4f12] border-[#c9a05b]/50',
    Icon: Unlock,
  },
  completed: {
    label: 'Cleared',
    className: 'bg-[#1d5e44]/12 text-[#164a35] border-[#1d5e44]/30',
    Icon: CheckCircle2,
  },
};

export function StageBadge({ status, compact = false }: Props) {
  const { label, className, Icon } = CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-semibold uppercase tracking-[0.12em] ${
        compact ? 'px-2.5 py-0.5 text-[10px]' : 'px-3 py-1 text-[10px]'
      } ${className}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}
