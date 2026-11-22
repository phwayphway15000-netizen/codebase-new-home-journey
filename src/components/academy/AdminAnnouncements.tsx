import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Archive, ChevronLeft, ChevronRight, Eye, Pencil, Plus, RefreshCw, Save, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { getAdminAnnouncements, saveAnnouncement } from '@/lib/announcements.functions';
import { announcementSchema, isActiveAnnouncement, type Announcement, type AnnouncementDraft } from '@/lib/announcements';
import { useAuth } from '@/hooks/use-auth';
import { Workspace } from './Workspace';
import { AnnouncementMessage } from './NotificationCenter';
import { useConfirm } from './useConfirm';
import { notifyAnnouncementRefresh } from '@/lib/announcement-refresh';

const empty:AnnouncementDraft={title:'',content:'',severity:'info',status:'draft',expires_at:null};
export function AdminAnnouncements() {
  const { user } = useAuth(); const cache = useQueryClient();
  const load=useServerFn(getAdminAnnouncements), save=useServerFn(saveAnnouncement);
  const [search,setSearch]=useState(''),[filter,setFilter]=useState(''),[page,setPage]=useState(0);
  const [form,setForm]=useState<AnnouncementDraft|null>(null),[expiry,setExpiry]=useState(''),[preview,setPreview]=useState(false),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [ask,confirmDialog]=useConfirm();
  useEffect(()=>{const t=setTimeout(()=>{setFilter(search);setPage(0);},300);return()=>clearTimeout(t);},[search]);
  const query=useQuery({queryKey:['admin-announcements',user?.id,page,filter],enabled:!!user,queryFn:()=>load({data:{page,search:filter}}),staleTime:15000});
  function edit(a?:Announcement) {
    setForm(a?{id:a.id,title:a.title,content:a.content,severity:a.severity,status:a.status,expires_at:a.expires_at}:{...empty});
    setExpiry(a?.expires_at ? new Date(Date.parse(a.expires_at)-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16) : '');setDirty(false);setPreview(false);setError('');setNotice('');
  }
  async function close(){if(busy)return;if(dirty&&!await ask({title:'Discard your changes?',description:'Your announcement has not been saved.',confirm:'Discard changes'}))return;setForm(null);setPreview(false);setError('');}
  async function refresh(){await Promise.all([cache.invalidateQueries({queryKey:['admin-announcements']}),cache.invalidateQueries({queryKey:['announcements']})]);}
  function prepared(status:AnnouncementDraft['status']) {
    if(!form)return null;
    const iso=expiry?new Date(expiry):null;
    if(iso&&Number.isNaN(iso.getTime())){setError('Choose a valid expiry date.');return null;}
    const parsed=announcementSchema.safeParse({...form,status,expires_at:iso?.toISOString()??null});
    if(!parsed.success){setError(parsed.error.issues[0]?.message??'Check your announcement.');return null;}
    if(status==='published'&&iso&&iso.getTime()<=Date.now()){setError('Choose an expiry in the future.');return null;}
    return parsed.data;
  }
  async function persist(status:AnnouncementDraft['status']) {
    if(busy)return;const values=prepared(status);if(!values)return;
    setBusy(true);setError('');
    try{await save({data:values});void notifyAnnouncementRefresh();await refresh();setForm(null);setPreview(false);setDirty(false);setNotice(status==='published'?'Broadcast published.': 'Draft saved.');}
    catch(e){setError(e instanceof Error?e.message:'The announcement was not saved. Please try again.');}
    finally{setBusy(false);}
  }
  async function changeStatus(a:Announcement,status:'draft'|'archived') {
    if(busy||!await ask({title:status==='draft'?'Unpublish this broadcast?':'Archive this announcement?',description:'It will disappear from student notifications. Existing read history is preserved.',confirm:status==='draft'?'Unpublish':'Archive'}))return;
    setBusy(true);setError('');try{await save({data:{id:a.id,title:a.title,content:a.content,severity:a.severity,expires_at:a.expires_at,status}});void notifyAnnouncementRefresh();await refresh();setNotice(status==='draft'?'Broadcast unpublished.':'Announcement archived.');}catch(e){setError(e instanceof Error?e.message:'The change was not saved.');}finally{setBusy(false);}
  }
  const previewData=form?{...form,id:form.id??'preview',expires_at:expiry&&!Number.isNaN(new Date(expiry).getTime())?new Date(expiry).toISOString():null,published_at:new Date().toISOString(),created_at:new Date().toISOString(),updated_at:new Date().toISOString()}:null;
  return <Workspace admin title="Announcements" subtitle="Academy updates for every registered account.">{confirmDialog}
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><div className="w-full sm:max-w-sm"><Label htmlFor="announcement-search" className="sr-only">Search announcements</Label><Input id="announcement-search" placeholder="Search announcement titles" value={search} maxLength={160} onChange={e=>setSearch(e.target.value)} className="h-11"/></div><Button className="min-h-11" onClick={()=>edit()}><Plus/>Compose</Button></div>
    {notice&&<p role="status" className="mb-4 text-sm">{notice}</p>}{error&&!form&&<p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
    {query.isPending?<p role="status">Loading announcements…</p>:query.isError?<div role="alert" className="space-y-4"><p>Announcements could not be loaded.</p><Button variant="outline" onClick={()=>void query.refetch()}><RefreshCw/>Try again</Button></div>:!query.data?.rows.length?<div className="border-y py-12"><h2 className="text-xl font-semibold">{filter?'No matching announcements':'No announcements yet'}</h2><p className="mt-3 text-sm text-muted-foreground">{filter?'Try another title.':'Your drafts and broadcasts will appear here.'}</p></div>:<ul className="divide-y border-y">{query.data.rows.map(a=><li key={a.id} className="flex flex-wrap items-start justify-between gap-4 py-5"><div className="min-w-0 flex-1 basis-48"><h2 className="break-words font-semibold">{a.title}</h2><p className="mt-2 text-xs capitalize text-muted-foreground">{a.status==='published'&&!isActiveAnnouncement(a as Announcement,Date.now())?'Expired':a.status} · {a.severity} · {new Date(a.updated_at).toLocaleString('en')}</p><p className="mt-3 line-clamp-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{a.content}</p></div><div className="flex flex-wrap gap-2"><Button className="size-11" variant="outline" size="icon" title="Edit announcement" aria-label={`Edit ${a.title}`} disabled={busy} onClick={()=>edit(a as Announcement)}><Pencil/></Button>{a.status==='published'&&<Button className="min-h-11" variant="outline" disabled={busy} onClick={()=>void changeStatus(a as Announcement,'draft')}>Unpublish</Button>}{a.status!=='archived'&&<Button className="size-11" size="icon" variant="outline" title="Archive announcement" aria-label={`Archive ${a.title}`} disabled={busy} onClick={()=>void changeStatus(a as Announcement,'archived')}><Archive/></Button>}</div></li>)}</ul>}
    <div className="mt-5 flex items-center justify-between"><Button className="size-11" size="icon" variant="outline" aria-label="Previous announcements" disabled={page===0||query.isFetching} onClick={()=>setPage(p=>p-1)}><ChevronLeft/></Button><span className="text-xs text-muted-foreground">{query.data?.total??0} announcements · Page {page+1}</span><Button className="size-11" size="icon" variant="outline" aria-label="Next announcements" disabled={(page+1)*20>=(query.data?.total??0)||query.isFetching} onClick={()=>setPage(p=>p+1)}><ChevronRight/></Button></div>
    <Dialog open={!!form} onOpenChange={v=>{if(!v)void close();}}><DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto" onEscapeKeyDown={e=>{if(busy)e.preventDefault();}} onPointerDownOutside={e=>{if(busy)e.preventDefault();}}><DialogHeader><DialogTitle>{preview?'Preview broadcast':form?.id?'Edit announcement':'Compose announcement'}</DialogTitle><DialogDescription>{preview?'Publishing makes this update visible to every registered account, including people without courses.':'Save a draft or preview before publishing.'}</DialogDescription></DialogHeader>
      {form&&(!preview?<form onSubmit={e=>{e.preventDefault();void persist('draft');}} className="space-y-5"><div className="space-y-2"><Label htmlFor="broadcast-title">Title</Label><Input id="broadcast-title" value={form.title} maxLength={160} required onChange={e=>{setForm({...form,title:e.target.value});setDirty(true);}} className="h-11"/></div><div className="space-y-2"><Label htmlFor="broadcast-content">Message</Label><Textarea id="broadcast-content" value={form.content} maxLength={5000} rows={7} required onChange={e=>{setForm({...form,content:e.target.value});setDirty(true);}}/><p className="text-right text-xs text-muted-foreground">{form.content.length} / 5000</p></div><div className="grid gap-5 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="broadcast-severity">Category</Label><select id="broadcast-severity" value={form.severity} className="h-11 w-full rounded-md border bg-background px-3 text-sm" onChange={e=>{const value=e.target.value;if(value==='info'||value==='important'||value==='maintenance'){setForm({...form,severity:value});setDirty(true);}}}><option value="info">Info</option><option value="important">Important</option><option value="maintenance">Maintenance</option></select></div><div className="space-y-2"><Label htmlFor="broadcast-expiry">Expiry (optional)</Label><Input className="h-11 min-w-0" id="broadcast-expiry" type="datetime-local" value={expiry} onChange={e=>{setExpiry(e.target.value);setDirty(true);}}/></div></div>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex flex-wrap gap-3 border-t pt-4"><Button className="min-h-11" type="submit" variant="outline" disabled={busy}><Save/>{busy?'Saving…':'Save draft'}</Button><Button className="min-h-11" type="button" disabled={busy} onClick={()=>{setError('');if(prepared('published'))setPreview(true);}}><Eye/>Preview</Button><Button className="min-h-11" type="button" variant="ghost" disabled={busy} onClick={()=>void close()}>Cancel</Button></div></form>:<div className="space-y-5"><h2 className="break-words text-xl font-semibold">{form.title}</h2>{previewData&&<AnnouncementMessage announcement={previewData}/>}<p className="border-t pt-4 text-sm text-muted-foreground">Everyone can see this update while it is active. It also appears on their next sign-in.</p>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex flex-wrap gap-3"><Button className="min-h-11" disabled={busy} onClick={()=>void persist('published')}><Send/>{busy?'Publishing…':'Publish Broadcast'}</Button><Button className="min-h-11" variant="outline" disabled={busy} onClick={()=>setPreview(false)}>Back to editing</Button></div></div>)}
    </DialogContent></Dialog>
  </Workspace>;
}