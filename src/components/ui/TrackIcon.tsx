import {
  Brain,
  Code2,
  Compass,
  Cpu,
  Gift,
  Globe,
  KeyRound,
  Sparkles,
} from 'lucide-react';

interface Props {
  name: string;
  className?: string;
}

export function TrackIcon({ name, className = 'h-5 w-5' }: Props) {
  switch (name) {
    case 'brain':
      return <Brain className={className} aria-hidden="true" />;
    case 'key':
      return <KeyRound className={className} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} aria-hidden="true" />;
    case 'code':
      return <Code2 className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'cpu':
      return <Cpu className={className} aria-hidden="true" />;
    case 'compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'gift':
    default:
      return <Gift className={className} aria-hidden="true" />;
  }
}
