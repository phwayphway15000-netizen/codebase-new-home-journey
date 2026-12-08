export function paymentError(error:unknown):string {
 const text=error instanceof Error?error.message:typeof error==='string'?error:error&&typeof error==='object'&&'message' in error&&typeof error.message==='string'?error.message:'';
 if(/missing receipt|upload your receipt|receipt.*required/i.test(text))return 'ငွေလွှဲပြေစာပုံကို အရင်ရွေးပေးပါ။';
 if(/already|duplicate|pending order/i.test(text))return 'ပြေစာပို့ပြီးပါပြီ။ Payment history မှာ စစ်ဆေးမှုရလဒ်ကို ကြည့်ပါ။';
 if(/upload/i.test(text))return 'ပုံတင်မရသေးပါ။ အင်တာနက်စစ်ပြီး ထပ်တင်ပေးပါ။';
 return 'ပြေစာပို့မရသေးပါ။ အင်တာနက်စစ်ပြီး ပြန်ကြိုးစားပါ။';
}
export const receiptValidationMessage='JPG၊ PNG ဒါမှမဟုတ် PDF ဖိုင်ကို ရွေးပါ။ 10 MB ထက် မကြီးရပါ။';