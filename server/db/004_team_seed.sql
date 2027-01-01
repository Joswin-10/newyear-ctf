-- Each team's own answers are worked out from this. Random, never shown, and fixed for the whole event.
ALTER TABLE teams ADD COLUMN seed uuid NOT NULL DEFAULT gen_random_uuid();
