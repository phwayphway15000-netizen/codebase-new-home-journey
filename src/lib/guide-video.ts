export function guideVideo(value:string|undefined|null):{kind:'mp4'|'bunny';url:string}|null {
 if(!value?.trim())return null;
 try{const u=new URL(value.trim());if(u.protocol!=='https:'||u.username||u.password)return null;
 if(/\.mp4$/i.test(u.pathname))return {kind:'mp4',url:u.href};
 if(u.hostname==='iframe.mediadelivery.net'&&/^\/embed\/\d+\/[a-f0-9-]{36}$/i.test(u.pathname)&&!u.search)return {kind:'bunny',url:u.href};
 return null;}catch{return null;}
}