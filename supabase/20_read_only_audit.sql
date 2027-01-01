-- MI3YAR PHASE 33 — READ-ONLY LIVE DATABASE DIAGNOSTICS
-- Safe to run in Supabase SQL Editor.
-- This script contains SELECT statements only. It does not create, alter,
-- update, delete, or expose individual learner records or secrets.

-- 1) Core and application tables: existence and Row Level Security state.
WITH expected(table_name) AS (
  VALUES
    ('profiles'),('criteria'),('subcriteria'),('sources'),('questions'),
    ('attempts'),('audit_log'),('question_drafts'),('specialties'),
    ('courses'),('course_units'),('subscription_plans'),
    ('subscription_requests'),('user_subscriptions'),('exam_sets'),
    ('exam_set_questions'),('exam_attempts'),('exam_attempt_answers'),
    ('classrooms'),('classroom_members'),('classroom_exam_assignments'),
    ('notifications'),('payment_transactions'),('payment_provider_events'),
    ('refund_requests'),('invoice_settings'),('invoices'),('certificates')
)
SELECT
  e.table_name,
  (c.oid IS NOT NULL) AS exists_in_database,
  COALESCE(c.relrowsecurity, false) AS rls_enabled,
  COALESCE(c.relforcerowsecurity, false) AS rls_forced
FROM expected e
LEFT JOIN pg_class c
  ON c.oid = to_regclass(format('public.%I', e.table_name))
ORDER BY e.table_name;

-- 2) Subscription schema: this specifically checks the known 07/14 migration
-- compatibility risk. Do not infer a repair until these results are reviewed.
SELECT
  table_name,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('subscription_plans','subscription_requests','user_subscriptions')
ORDER BY table_name, ordinal_position;

-- 3) Policies relevant to learner answer confidentiality, attempt integrity,
-- subscriptions, invoices, certificates, and Storage.
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE (schemaname = 'public' AND tablename IN (
  'profiles','questions','attempts','question_drafts',
  'subscription_plans','subscription_requests','user_subscriptions',
  'exam_attempts','exam_attempt_answers','notifications',
  'payment_transactions','refund_requests','invoices','certificates'
))
OR (schemaname = 'storage' AND tablename = 'objects')
ORDER BY schemaname, tablename, policyname;

-- 4) Confirm important security-definer functions and their signatures.
SELECT
  n.nspname AS schema_name,
  p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS arguments,
  p.prosecdef AS security_definer,
  p.proconfig AS function_settings
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'is_staff','start_exam_attempt','submit_exam_answer',
    'finish_exam_attempt','approve_question_draft',
    'confirm_subscription_payment','review_subscription_request',
    'issue_invoice_for_paid_transaction','issue_exam_certificate',
    'revoke_exam_certificate','verify_exam_certificate'
  )
ORDER BY p.proname, arguments;

-- 5) Trigger inventory for exam results, payments/invoices, classroom notices.
SELECT
  event_object_schema,
  event_object_table,
  trigger_name,
  action_timing,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE event_object_schema = 'public'
  AND event_object_table IN (
    'exam_attempts','payment_transactions','classroom_exam_assignments'
  )
ORDER BY event_object_table, trigger_name;

-- 6) Storage metadata only: bucket names and public/private flag.
-- Supabase projects normally have storage.buckets. This query returns no
-- object paths, file names, or learner documents.
SELECT
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
FROM storage.buckets
WHERE name = 'mi3yar-documents';

-- 7) Storage policies, if present.
SELECT
  schemaname,
  tablename,
  policyname,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
ORDER BY policyname;

-- 8) Role counts only (no names, emails, or user IDs).
SELECT role, count(*) AS account_count
FROM public.profiles
GROUP BY role
ORDER BY role;
