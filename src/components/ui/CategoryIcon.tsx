import type { LucideIcon } from 'lucide-react';
import {
  Badge,
  BriefcaseBusiness,
  ClipboardList,
  FileText,
  Globe,
  IdCard,
  Image,
  KeyRound,
  Landmark,
  Mail,
  MessageCircle,
  NotebookPen,
  Plug,
  ReceiptText,
  Scale,
  ScrollText,
  Server,
  ShieldCheck,
  Wifi,
} from 'lucide-react';

const ENTRY_ICONS: Record<string, LucideIcon> = {
  general: KeyRound,
  website: Globe,
  email: Mail,
  banking: Landmark,
  work: BriefcaseBusiness,
  social: MessageCircle,
  api: Plug,
  server: Server,
  wifi: Wifi,
  other: ClipboardList,
};

const IMAGE_ICONS: Record<string, LucideIcon> = {
  business_license: FileText,
  id_card: IdCard,
  passport: Badge,
  certificate: ScrollText,
  contract: FileText,
  receipt: ReceiptText,
  other: Image,
};

const NOTE_ICONS: Record<string, LucideIcon> = {
  personal: NotebookPen,
  work: BriefcaseBusiness,
  financial: Landmark,
  legal: Scale,
  other: ClipboardList,
};

type CategoryIconProps = {
  category?: string;
  size?: number;
  className?: string;
};

function renderIcon(icons: Record<string, LucideIcon>, fallback: LucideIcon, props: CategoryIconProps) {
  const Icon = icons[props.category || ''] || fallback;
  return <Icon size={props.size ?? 16} className={props.className} aria-hidden="true" />;
}

export function EntryCategoryIcon(props: CategoryIconProps) {
  return renderIcon(ENTRY_ICONS, KeyRound, props);
}

export function ImageCategoryIcon(props: CategoryIconProps) {
  return renderIcon(IMAGE_ICONS, Image, props);
}

export function NoteCategoryIcon(props: CategoryIconProps) {
  return renderIcon(NOTE_ICONS, NotebookPen, props);
}

export function ApiKeyIcon({ size = 16, className }: Omit<CategoryIconProps, 'category'>) {
  return <Plug size={size} className={className} aria-hidden="true" />;
}

export function SecurityIcon({ size = 16, className }: Omit<CategoryIconProps, 'category'>) {
  return <ShieldCheck size={size} className={className} aria-hidden="true" />;
}
