import { describe, expect, it } from 'vitest';
import { contactSettingError, enrollmentContacts, enrollmentOpen, messengerUrl, normalizePhone, phoneError, priceLine, viberContact } from './enrollment-contact';
import { studentMatches } from './student-search';
describe('phone numbers',()=>{
  it('required at sign-up and cleaned of spaces, dashes and brackets',()=>{
    expect(phoneError('')).toBe('Enter your Viber or phone number.');expect(phoneError('   ')).not.toBeNull();
    expect(normalizePhone('09 123-456 789')).toBe('09123456789');expect(normalizePhone('+95 (9) 123.456.789')).toBe('+959123456789');expect(phoneError('09 123 456 789')).toBeNull();
  });
  it('rejects letters, too short and too long values',()=>{for(const v of ['abc','12345','09-12ab-345','1234567890123456','+','09123456789; drop'])expect(normalizePhone(v)).toBeNull();expect(phoneError('12345')).toMatch(/valid phone/);});
});
describe('enrollment contacts',()=>{
  it('accepts only HTTPS Facebook Page / Messenger links',()=>{
    expect(messengerUrl('https://m.me/page')).toBe('https://m.me/page');expect(messengerUrl('https://www.facebook.com/page')).toBeTruthy();
    for(const v of ['http://m.me/page','javascript:alert(1)','https://evil.example/m.me','https://m.me.evil.example/x','',undefined])expect(messengerUrl(v)).toBeNull();
  });
  it('builds a Viber chat link from a Myanmar or international number',()=>{
    expect(viberContact('09 123 456 789')).toEqual({href:'viber://chat?number=%2B959123456789',label:'09123456789'});expect(viberContact('+959123456789')?.href).toBe('viber://chat?number=%2B959123456789');expect(viberContact('call me')).toBeNull();
  });
  it('uses only published, valid settings and never invents a contact',()=>{
    expect(enrollmentContacts([{key:'contact_messenger_url',value:'https://m.me/page',published:false},{key:'contact_viber',value:'bad',published:true}])).toEqual({messenger:null,viber:null,guidance:null,supportEmail:'cc@myanants.com'});
    expect(enrollmentContacts([{key:'enroll_guidance',value:'  စာသား  ',published:true}]).guidance).toBe('စာသား');
  });
  it('settings validation explains a wrong link or number and allows clearing',()=>{
    expect(contactSettingError('contact_messenger_url','https://example.com')).toMatch(/Page link/);expect(contactSettingError('contact_viber','abc')).toMatch(/Viber/);expect(contactSettingError('contact_viber','')).toBeNull();expect(contactSettingError('about','anything')).toBeNull();
  });
});
describe('course price line',()=>{
  const c={price_mmk:75000,price_approved:true,access_days:30};
  it('shows price and access days only for an approved, complete offer',()=>{
    expect(priceLine(c)).toBe('75,000 MMK · 30 days access');expect(enrollmentOpen(c)).toBe(true);
    for(const x of [{...c,price_approved:false},{...c,price_mmk:null},{...c,access_days:null},{...c,access_days:0}])expect(priceLine(x)).toBeNull();
  });
});
describe('admin student search',()=>{
  const s={email:'May@Example.test',display_name:'May Thu',phone:'09123456789'};
  it('matches name, email and phone in any common format',()=>{
    for(const q of ['may','EXAMPLE.test','thu','0912345','09 123 456','+95 9 123 456 789','123456789',''])expect(studentMatches(s,q)).toBe(true);
  });
  it('does not match other values, very short digits, or students without a phone',()=>{
    for(const q of ['zaw','0999','12'])expect(studentMatches(s,q)).toBe(false);expect(studentMatches({...s,phone:null},'0912345')).toBe(false);
  });
});
