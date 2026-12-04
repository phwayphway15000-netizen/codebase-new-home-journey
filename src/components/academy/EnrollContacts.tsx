import { MessageCircle, Phone, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { enrollmentContacts } from '@/lib/enrollment-contact';

/** Messenger / Viber enrollment actions. Falls back to the support email until the owner publishes contact details. */
export function EnrollContacts({ settings, className = '' }: { settings: { key: string; value: string; published: boolean }[]; className?: string }) {
  const c = enrollmentContacts(settings);
  return <div className={`flex flex-col gap-3 ${className}`}>
    {c.messenger && <Button asChild className="min-h-12 w-full"><a href={c.messenger} target="_blank" rel="noopener noreferrer"><MessageCircle />Enroll via Messenger</a></Button>}
    {c.viber && <Button asChild variant={c.messenger ? 'outline' : 'default'} className="min-h-12 w-full"><a href={c.viber.href}><Phone />Enroll via Viber · {c.viber.label}</a></Button>}
    {!c.messenger && !c.viber && <Button asChild variant="outline" className="min-h-12 w-full"><a href={`mailto:${c.supportEmail}`}><Mail />Contact us to enroll</a></Button>}
  </div>;
}
