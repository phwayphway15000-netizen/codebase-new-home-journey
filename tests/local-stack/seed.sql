-- LOCAL TEST ONLY. Every row is fake QA data on example.test; the two pinned owner ids exist only because the permission function names them.
INSERT INTO courses(id,slug,title,description,status,access_days,price_mmk,price_approved) VALUES
 ('11111111-1111-4111-8111-111111111111','qa-course-30','QA TEST Course 30','Local test course','published',30,75000,true),
 ('22222222-2222-4222-8222-222222222222','qa-course-60','QA TEST Course 60','Local test course','published',60,55000,true);
INSERT INTO modules(id,course_id,title) VALUES ('33333333-3333-4333-8333-33333333333a','11111111-1111-4111-8111-111111111111','QA'),('33333333-3333-4333-8333-33333333333b','22222222-2222-4222-8222-222222222222','QA');
INSERT INTO lessons(id,module_id,title,duration_seconds,position) SELECT ('44444444-4444-4444-8444-4444444444a'||i)::uuid,'33333333-3333-4333-8333-33333333333a','QA Lesson '||i,60,i FROM generate_series(1,4) i;
INSERT INTO lessons(id,module_id,title,duration_seconds,position) SELECT ('44444444-4444-4444-8444-4444444444b'||i)::uuid,'33333333-3333-4333-8333-33333333333b','QA Lesson B'||i,60,i FROM generate_series(1,2) i;
ALTER TABLE lessons DISABLE TRIGGER USER; UPDATE lessons SET status='published',video_status='ready'; ALTER TABLE lessons ENABLE TRIGGER USER;
INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','qa-staff@example.test',now(),'{"full_name":"QA Staff"}'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1','qa-student-a@example.test',now(),'{"full_name":"QA Student A","phone":"09123456789"}'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2','qa-student-b@example.test',now(),'{"full_name":"QA Student B"}');
