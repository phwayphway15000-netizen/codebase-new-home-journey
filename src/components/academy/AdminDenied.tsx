import { useQuery } from '@tanstack/react-query';
import { accessQuery } from '@/lib/access-query';
import { Workspace } from './Workspace';
/** Refusal screen for admin addresses. Keeps the caller's own permitted menu and Sign out reachable; shows no protected content. */
export function AdminDenied() {
  const access = useQuery(accessQuery); const team = !!access.data && (access.data.superAdmin || access.data.legacyAdmin || access.data.permissions.length > 0);
  return <Workspace admin={team} title="Access unavailable" subtitle="This account does not have permission for this page."><p className="text-sm text-muted-foreground">{team ? 'Choose a section from the menu.' : 'Use the menu to go back to your courses.'}</p></Workspace>;
}
