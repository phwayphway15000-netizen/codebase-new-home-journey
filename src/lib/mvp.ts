// Client MVP visibility switches. Each one only hides screens whose code, routes and server checks are kept;
// set it to true to bring that area back. Never use these as a permission check.
export const MVP: { legacyPayments: boolean; overviewActivity: boolean } = {
  /** Receipt payments, redeem codes, payment readiness and receiving instructions in admin screens. */
  legacyPayments: false,
  /** Raw recent activity on the admin Overview. Reports & audit stays under Settings for Super Admins. */
  overviewActivity: false,
};
/** Shown when a retired receipt-payment request is refused while `legacyPayments` is off. */
export const LEGACY_PAYMENTS_CLOSED = 'Online receipt payments are closed. Please enroll through our Page or Viber.';
