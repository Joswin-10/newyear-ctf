-- Google is the only way to sign in.
ALTER TABLE users DROP COLUMN password_hash;
