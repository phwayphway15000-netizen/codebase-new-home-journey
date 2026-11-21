import { beforeEach, describe, expect, it, vi } from 'vitest'

const { send } = vi.hoisted(() => ({ send: vi.fn() }))
vi.mock('@lovable.dev/email-js', () => ({ sendLovableEmail: send, EmailAPIError: class extends Error {} }))
import { sendTemplateEmail } from './send-email'

describe('owner-authorized delivery test safeguards (mock sends only)', () => {
  beforeEach(() => {
    send.mockReset().mockResolvedValue({ success: true })
    vi.stubEnv('LOVABLE_API_KEY', 'unit-test-only-not-a-real-key')
  })

  it('pins the single authorized recipient even when a caller supplies a different address', async () => {
    await sendTemplateEmail('email-delivery-test', 'not-authorized@example.invalid', { idempotencyKey: 'owner-delivery-test' })
    expect(send).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0]?.[0].to).toBe('thawzinaung107@gmail.com')
    expect(send.mock.calls[0]?.[0].cc).toBeUndefined()
    expect(send.mock.calls[0]?.[0].bcc).toBeUndefined()
  })

  it('provides nonempty plain text alongside HTML and retains the verified sender configuration', async () => {
    await sendTemplateEmail('email-delivery-test', '', { idempotencyKey: 'owner-delivery-test' })
    const request = send.mock.calls[0]?.[0]
    expect(request?.sender_domain).toBe('notify.lms.aitoolsbydavid.space')
    expect(request?.from.name).toBe('Collin AI Marketing Academy')
    expect(request?.html.length).toBeGreaterThan(0)
    expect(request?.text.trim().length).toBeGreaterThan(0)
    expect(request?.text).not.toContain('<html')
    expect(request?.idempotency_key).toBe('owner-delivery-test')
  })
})