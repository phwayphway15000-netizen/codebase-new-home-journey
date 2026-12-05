import type { ReactNode } from 'react';
import { Mail } from 'lucide-react';

/** The one shared "how to enroll" guide. Client-supplied Burmese wording: change only on the owner's instruction. */
export const ENROLL_HEADING = 'သင်တန်း ဘယ်လိုအပ်ရမလဲ';
export const ENROLL_STEPS = [
  { number: '၁', title: 'သင်တန်းရွေးပြီး ငွေလွှဲပါ', body: 'တက်ချင်တဲ့သင်တန်းကို ရွေးပြီး Messenger ဒါမှမဟုတ် Viber ကနေ ဆက်သွယ်ငွေလွှဲပါ။' },
  { number: '၂', title: 'အီးမေးလ်ပို့ပါ', body: 'သင်တန်းတက်မယ့် အီးမေးလ်လိပ်စာကို အဲဒီစကားဝိုင်းထဲမှာပဲ ပို့ပါ။' },
  { number: '၃', title: 'အကောင့်ဝင်ပြီး စကြည့်ပါ', body: 'သင်တန်းဖွင့်ပေးပြီးရင် အဲဒီအီးမေးလ်နဲ့ ဝင်ပြီး My courses မှာ စကြည့်ပါ။' },
] as const;
export const SAME_EMAIL_LEAD = 'အီးမေးလ် တစ်ခုတည်းကိုပဲ သုံးပါ။';
export const SAME_EMAIL_NOTE = 'အကောင့်မရှိသေးရင် ပေးထားတဲ့ အီးမေးလ်နဲ့ပဲ အကောင့်ဖွင့်ပါ။';

/** Static three steps. `actions` adds buttons under a step (full page only); `cards` draws each step as a bordered card. */
export function EnrollSteps({ as: Title = 'h3', cards = false, actions = [] }: { as?: 'h2' | 'h3'; cards?: boolean; actions?: readonly ReactNode[] }) {
  return <ol lang="my" className={`grid md:grid-cols-3 ${cards ? 'gap-4' : 'gap-5 md:gap-8'}`}>
    {ENROLL_STEPS.map((step, index) => <li key={step.number} className={`flex min-w-0 flex-col ${cards ? 'rounded-lg border p-4 md:p-5' : ''}`}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground text-lg font-semibold text-background">{step.number}</span>
        <div className="min-w-0">
          <Title className="pt-1 text-lg font-semibold leading-8"><span className="sr-only">{index + 1}. </span>{step.title}</Title>
          <p className="mt-1 text-[15px] leading-8 text-foreground/80">{step.body}</p>
        </div>
      </div>
      {actions[index] && <div className="mt-4 flex flex-col gap-3 md:mt-auto md:pt-5">{actions[index]}</div>}
    </li>)}
  </ol>;
}

export function SameEmailNote({ className = '' }: { className?: string }) {
  return <p lang="my" className={`flex items-start gap-3 rounded-lg bg-surface px-4 py-3 text-[15px] leading-8 ${className}`}>
    <Mail aria-hidden="true" className="mt-2 size-4 shrink-0" />
    <span><strong className="font-semibold">{SAME_EMAIL_LEAD}</strong> {SAME_EMAIL_NOTE}</span>
  </p>;
}
