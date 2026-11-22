import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { adminQuery } from '@/lib/lms-query';
import { Workspace } from '@/components/academy/Workspace';
import { pageHead } from '@/lib/metadata';
export const Route = createFileRoute('/_authenticated/admin/reports')({ head: () => pageHead('Reports & audit', 'Authorized academy activity reports for Collin AI Marketing Academy.'), component: Reports });
function Reports() { const { data } = useSuspenseQuery(adminQuery); return <Workspace admin title="Reports & audit"><ul className="divide-y border-y">{data.audit.map(a => <li key={a.id} className="py-4 text-sm"><p>{a.action}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</p></li>)}</ul></Workspace>; }
