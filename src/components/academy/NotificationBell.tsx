import { createContext, useContext } from 'react';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const CenterContext = createContext<{ unread: number; open: () => void } | null>(null);
export function NotificationBell() {
  const center = useContext(CenterContext);
  if (!center) return null;
  return <Button variant="outline" className="relative size-11 shrink-0" size="icon" title="Notifications" aria-label={`Notifications${center.unread ? `, ${center.unread} unread` : ''}`} onClick={center.open}><Bell className="size-5"/>{center.unread > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] text-primary-foreground">{center.unread > 99 ? '99+' : center.unread}</span>}</Button>;
}