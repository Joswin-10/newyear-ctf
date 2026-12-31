-- People who sign in with Google have no password here.
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
