// Email clients cannot consume the app's CSS variables; these email-safe tokens
// mirror its monochrome Inter theme and deliberately keep a white body.
export const EMAIL_SITE_NAME = 'Collin AI Marketing Academy';
export const EMAIL_SITE_URL = 'https://codebase-new-home-journey.lovable.app';
export const main = { backgroundColor: '#ffffff', fontFamily: 'Inter, Helvetica, Arial, sans-serif' };
export const container = { maxWidth: '560px', padding: '32px 24px' };
export const brand = { fontSize: '14px', fontWeight: 'bold' as const, color: '#252525', margin: '0 0 28px' };
export const h1 = { fontSize: '24px', fontWeight: 'bold' as const, color: '#252525', margin: '0 0 20px' };
export const text = { fontSize: '15px', color: '#55575d', lineHeight: '1.6', margin: '0 0 24px' };
export const link = { color: 'inherit', textDecoration: 'underline' };
export const button = { backgroundColor: '#252525', color: '#ffffff', fontSize: '15px', border: '1px solid #252525', borderRadius: '6px', padding: '14px 24px', textDecoration: 'none' };
export const footer = { fontSize: '13px', color: '#666666', lineHeight: '1.6', margin: '28px 0 0' };
export const codeStyle = { fontFamily: 'Courier, monospace', fontSize: '28px', fontWeight: 'bold' as const, color: '#252525', margin: '0 0 24px', overflowWrap: 'anywhere' as const };
export const darkModeCss = `.dm-btn { background-color: #252525 !important; color: #ffffff !important; }`;