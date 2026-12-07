-- Gate ONLY new uploads to the private payment-receipts bucket by the same flag lms_submit_order uses:
-- academy_settings.payment_instructions must be published and non-empty.
-- Ownership (own folder), bucket and extension checks are unchanged. Reads (receipts_read), cleanup
-- (receipts_remove_unsubmitted), stored files, order history and every other bucket are untouched.
-- Rollback: recreate the policy without the EXISTS condition (see database-proposals/legacy-payment-and-team-save-hardening.sql).
DROP POLICY IF EXISTS receipts_upload ON storage.objects;
CREATE POLICY receipts_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'payment-receipts'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND lower(storage.extension(name)) IN ('jpg','jpeg','png','pdf')
  AND EXISTS (SELECT 1 FROM public.academy_settings s WHERE s.key = 'payment_instructions' AND s.published AND length(trim(s.value)) > 0)
);