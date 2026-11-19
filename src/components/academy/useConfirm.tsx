import { useRef, useState } from 'react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
type Opts={title:string;description:string;confirm:string;destructive?:boolean};
// In-app replacement for window.confirm with plain wording and a clear "Go back".
export function useConfirm(){
  const [opts,setOpts]=useState<Opts|null>(null);const resolver=useRef<(v:boolean)=>void>(()=>{});
  const ask=(o:Opts)=>new Promise<boolean>(r=>{resolver.current=r;setOpts(o);});
  const done=(v:boolean)=>{resolver.current(v);setOpts(null);};
  const dialog=<AlertDialog open={!!opts} onOpenChange={v=>{if(!v)done(false);}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{opts?.title}</AlertDialogTitle><AlertDialogDescription>{opts?.description}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Go back</AlertDialogCancel><AlertDialogAction onClick={()=>done(true)} className={opts?.destructive?'bg-destructive text-destructive-foreground hover:bg-destructive/90':''}>{opts?.confirm}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>;
  return [ask,dialog] as const;
}
