import { describe, expect, it } from 'vitest';
import { launchReadiness, mvpReadiness } from './launch-readiness';

describe('launch checklist readiness', () => {
  const course = { status: 'published', price_mmk: 75000, price_approved: true, access_days: 30 };
  const settings = [{ key: 'payment_instructions', value: 'Isolated test instructions', published: true }];
  it('keeps an empty catalog blocked', () => {
    expect(launchReadiness([], settings).paymentReady).toBe(false);
  });
  it('requires every course to meet the existing payment gate', () => {
    expect(launchReadiness([course, { ...course, price_approved: false }], settings).paymentReady).toBe(false);
    expect(launchReadiness([course], settings).paymentReady).toBe(true);
  });
  it('never equates ready payments or published metadata with signed streaming', () => {
    expect(launchReadiness([course], settings)).toMatchObject({ paymentReady: true, streamingReady: false, launchReady: false });
  });
  const now = Date.parse('2026-11-14T19:24:00Z');
  const video = { passed: true, siteAllowed: true, checkedAt: new Date(now).toISOString(), lessonCount: 5 };
  it('marks protected current-site playback ready only after a fresh actual check', () => {
    expect(launchReadiness([course], settings, video, now).streamingReady).toBe(true);
    for (const v of [{ ...video, passed: false }, { ...video, siteAllowed: false }, { ...video, lessonCount: 0 }, { ...video, checkedAt: new Date(now - 6 * 60 * 60 * 1000).toISOString() }, { ...video, checkedAt: new Date(now + 1).toISOString() }]) {
      expect(launchReadiness([course], settings, v, now).streamingReady).toBe(false);
    }
  });
  it('allows test configuration without misrepresenting it as production approval', () => {
    const demo = [{ key: 'payment_instructions', value: 'DEMO ONLY — DO NOT SEND MONEY', published: true }];
    expect(launchReadiness([course], demo, video, now)).toMatchObject({ demo: true, testReady: true, launchReady: false });
  });
  it('does not require an unrelated draft course to accept payments', () => {
    expect(launchReadiness([course, { ...course, status: 'draft' }], settings).paymentReady).toBe(true);
  });
});
describe('MVP checklist readiness', () => {
  const course = { status: 'published', title: 'Strategy', price_mmk: 75000, price_approved: true, access_days: 30 };
  const contacts = [{ key: 'contact_messenger_url', value: 'https://m.me/collin.consulting.mm', published: true }, { key: 'contact_viber', value: '+959784746749', published: true }];
  const now = Date.parse('2026-12-05T00:00:00Z');
  const video = { passed: true, siteAllowed: true, checkedAt: new Date(now).toISOString(), lessonCount: 5 };
  it('contacts count only when both are valid and published', () => {
    expect(mvpReadiness([course], contacts)).toMatchObject({ messengerReady: true, viberReady: true, contactsReady: true });
    expect(mvpReadiness([course], contacts.map(c => ({ ...c, published: false }))).contactsReady).toBe(false);
    expect(mvpReadiness([course], [contacts[0]!, { key: 'contact_viber', value: 'call me', published: true }])).toMatchObject({ messengerReady: true, viberReady: false, contactsReady: false });
    expect(mvpReadiness([course], [])).toMatchObject({ messengerReady: false, viberReady: false });
  });
  it('does not depend on the old receiving instructions', () => {
    expect(mvpReadiness([course], contacts).coursesReady).toBe(true);
    expect(mvpReadiness([course], [...contacts, { key: 'payment_instructions', value: 'DEMO ONLY', published: true }]).coursesReady).toBe(true);
  });
  it('names published courses without an approved price or access days and ignores drafts', () => {
    const r = mvpReadiness([course, { ...course, title: 'Coding', access_days: null }, { ...course, title: 'Draft', status: 'draft', price_mmk: null }], contacts);
    expect(r.coursesReady).toBe(false); expect(r.incompleteCourses).toEqual(['Coding']);
    expect(mvpReadiness([], contacts)).toMatchObject({ coursesReady: false, publishedCourses: 0 });
  });
  it('playback is ready only after a fresh passing check, and manual QA is never reported as done', () => {
    expect(mvpReadiness([course], contacts).streamingReady).toBe(false);
    expect(mvpReadiness([course], contacts, video, now).streamingReady).toBe(true);
    expect(mvpReadiness([course], contacts, { ...video, siteAllowed: false }, now).streamingReady).toBe(false);
    expect(mvpReadiness([course], contacts, video, now)).toMatchObject({ manualConfirmed: false, launchReady: false });
  });
});
