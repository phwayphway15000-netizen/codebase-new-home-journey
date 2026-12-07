-- Found during the 2026-12-07 pre-release checks on a local test database.
-- Part 1 was APPLIED with owner approval as drizzle/migrations/0027_gate_receipt_uploads_by_payment_instructions.sql; its rollback stays below.
-- Part 2 is still a PROPOSAL ONLY — NOT APPLIED.

-- 1) Receipt uploads stay open while payments are retired.
-- Today any signed-in account can still store jpg/png/pdf files in its own folder of the private
-- payment-receipts bucket through the storage API, even with payment_instructions unpublished.
-- No order or access can result (lms_submit_order refuses, and the app refuses first), but files accumulate.
-- This ties the upload rule to the same published-instructions condition the order function uses.
DROP POLICY IF EXISTS receipts_upload ON storage.objects;
CREATE POLICY receipts_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'payment-receipts' AND (storage.foldername(name))[1] = auth.uid()::text
  AND lower(storage.extension(name)) IN ('jpg','jpeg','png','pdf')
  AND EXISTS (SELECT 1 FROM public.academy_settings WHERE key = 'payment_instructions' AND published AND length(trim(value)) > 0)
);
-- Rollback 1:
-- DROP POLICY IF EXISTS receipts_upload ON storage.objects;
-- CREATE POLICY receipts_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='payment-receipts' AND (storage.foldername(name))[1]=auth.uid()::text AND lower(storage.extension(name)) IN ('jpg','jpeg','png','pdf'));

-- 2) Team save: stale-version error code.
-- lms_team_save raises SQLSTATE 40001 ("Access changed in another editor"). On the local data API (PostgREST 14)
-- that code is treated as a retryable serialization failure, so a stale save was retried without ever returning
-- instead of showing "Permissions changed in another window". Not confirmed on the hosted backend.
-- Fix: in lms_team_save change  USING ERRCODE='40001'  to  USING ERRCODE='P0409'  (function body otherwise unchanged)
-- and in src/lib/team-access.functions.ts accept code 'P0409' alongside '40001'.
-- Rollback 2: restore ERRCODE='40001'.
