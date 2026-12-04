import { useEffect, useRef, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { accessQuery } from '@/lib/access-query';
import { can, type Permission } from '@/lib/permissions';
export function PermissionGate({ permission, children, denied }: { permission: Permission | readonly Permission[]; children: ReactNode; denied?: ReactNode }) {
  const q = useQuery(accessQuery); const cache=useQueryClient(); const signature=useRef<string | undefined>(undefined);
  const next=q.data?JSON.stringify([q.data.active,q.data.superAdmin,q.data.staff,q.data.version,q.data.permissions]):null;
  useEffect(()=>{if(!next)return;if(signature.current&&signature.current!==next){void cache.cancelQueries({queryKey:['admin']}).then(()=>{cache.removeQueries({queryKey:['admin']});void cache.invalidateQueries({queryKey:['team']});});}signature.current=next;},[next,cache]);
  if (q.isPending) return <p role="status" className="py-6 text-sm text-muted-foreground">Checking access…</p>;
  if (q.isError || !q.data || ![permission].flat().some(p => can(q.data, p))) return denied ?? <section className="border-y py-8"><h1 className="text-xl font-semibold">Access unavailable</h1><p className="mt-3 text-sm text-muted-foreground">This account does not have permission for this page.</p></section>;
  return children;
}
