import {useSuspenseQuery} from '@tanstack/react-query';
import {academyQuery} from '@/lib/public-academy-query';
import {guideVideo} from '@/lib/guide-video';
import signup from '@/assets/guides/guide-signup.webp.asset.json';
import signin from '@/assets/guides/guide-signin.webp.asset.json';
import password from '@/assets/guides/guide-password.webp.asset.json';
import course from '@/assets/guides/guide-course.webp.asset.json';
import receipt from '@/assets/guides/guide-receipt-input.webp.asset.json';
import redeem from '@/assets/guides/guide-redeem-form.webp.asset.json';

const flows=[
 {id:'account',title:'အကောင့်ဖွင့်ပြီး ဝင်ရန်',steps:[{caption:'Email နဲ့ စကားဝှက်ထည့်ပြီး Create account ကိုနှိပ်ပါ။',image:signup.url},{caption:'အီးမေးလ်ထဲက ကုဒ်နဲ့ အတည်ပြုပါ။'},{caption:'Email နဲ့ စကားဝှက်ထည့်ပြီး Sign in ကိုနှိပ်ပါ။',image:signin.url}]},
 {id:'payment',title:'သင်တန်းရွေး၊ ငွေပေး၊ စတင်လေ့လာရန်',steps:[{caption:'သင်တန်းရွေးပြီး View course ကိုနှိပ်ပါ။',image:course.url},{caption:'Payments မှာ သင်တန်းရွေးပါ။ ပြထားတဲ့ အကောင့်ကိုသာ ငွေလွှဲပါ။'},{caption:'ပြေစာပုံရွေးပြီး Submit for review ကိုနှိပ်ပါ။ အတည်ပြုချက်စောင့်ပါ။',image:receipt.url},{caption:'ရလာတဲ့ကုဒ်ကို Redeem code မှာထည့်ပါ။ Unlock course နှိပ်ပြီး My courses ကိုဝင်ပါ။',image:redeem.url}]},
 {id:'password',title:'စကားဝှက်မေ့သွားရင်',steps:[{caption:'Forgot password ကိုနှိပ်ပါ။ Email ထည့်ပြီး Send reset link နှိပ်ပါ။',image:password.url},{caption:'အီးမေးလ်ထဲက လင့်ခ်ကိုဖွင့်ပါ။ စကားဝှက်အသစ်ကို နှစ်ခါထည့်ပြီး သိမ်းပါ။'}]},
];
export function VisualLearningGuides(){return <section className="mt-12 border-t pt-8" lang="my"><h2 className="text-2xl font-semibold">ပုံများနဲ့ အဆင့်ဆင့် လေ့လာရန်</h2>{flows.map(flow=><section id={`guide-${flow.id}`} key={flow.id} className="scroll-mt-6 py-8"><h3 className="mb-5 text-xl font-semibold">{flow.title}</h3><ol className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">{flow.steps.map((step,index)=><li key={index} className="min-w-0 border-t pt-4"><div className="mb-4 flex items-start gap-3"><span className="shrink-0 text-3xl font-semibold tabular-nums">{index+1}</span><p className="text-sm leading-7">{step.caption}</p></div>{'image' in step&&<img src={step.image} alt={step.caption} loading="lazy" decoding="async" width={340} height={440} className="h-auto w-full rounded-md border"/>}</li>)}</ol></section>)}</section>;}
export function LearningGuideVideo(){const {data}=useSuspenseQuery(academyQuery);const media=guideVideo(data.settings.find(s=>s.key==='learning_guide_video'&&s.published)?.value);if(!media)return null;return <section className="mt-8"><h2 className="mb-4 text-xl font-semibold" lang="my">စတင်လေ့လာနည်း ဗီဒီယို</h2>{media.kind==='mp4'?<video controls preload="none" src={media.url} className="aspect-video w-full"/>:<iframe title="How to start learning" src={media.url} loading="lazy" allow="fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="aspect-video w-full border-0"/>}</section>;}