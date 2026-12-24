-- Run as the database owner. Hand the secret to the account holder once.
\set ON_ERROR_STOP on
WITH invite AS MATERIALIZED (
    SELECT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') AS secret
), inserted AS (
    INSERT INTO review.account(digest,role,origin)
    SELECT sha256(convert_to(secret,'UTF8')), :'role', :'origin' FROM invite
    RETURNING id
)
SELECT id,secret FROM inserted CROSS JOIN invite;
