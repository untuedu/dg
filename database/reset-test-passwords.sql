-- Reset only DG test accounts. Password after running: Test1234!
UPDATE app_users
SET password_hash = '$2a$10$LYuxuQ7N36u9/5IlVRQwo.fjf556PYNFvlG341/hvYvUyKoAjM34y'
WHERE email LIKE '%@dg.test';

SELECT email, role
FROM app_users
WHERE email LIKE '%@dg.test'
ORDER BY role, email;
