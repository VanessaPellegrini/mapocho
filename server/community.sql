-- Apply in a dedicated Mapocho database as its owner using psql.
\set ON_ERROR_STOP on
\getenv password MAPOCHO_SERVICE_PASSWORD
BEGIN;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS review;
SELECT 'CREATE ROLE mapocho_service LOGIN' WHERE NOT EXISTS (
    SELECT FROM pg_roles WHERE rolname='mapocho_service'
) \gexec
ALTER ROLE mapocho_service PASSWORD :'password';
ALTER ROLE mapocho_service SET statement_timeout = '5s';

CREATE TABLE IF NOT EXISTS review.account (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    digest bytea UNIQUE NOT NULL,
    role text NOT NULL CHECK (role IN ('contributor','researcher','moderator','administrator')),
    origin text NOT NULL CHECK (origin IN ('community','university','operator','agency','organization','laboratory')),
    revoked boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS review.reach (
    release text NOT NULL,
    id text NOT NULL,
    shape geometry(MultiLineString,32719) NOT NULL,
    PRIMARY KEY (release,id)
);
CREATE TABLE IF NOT EXISTS review.submission (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    author uuid NOT NULL REFERENCES review.account,
    request uuid NOT NULL,
    fingerprint bytea NOT NULL,
    release text NOT NULL,
    reach text NOT NULL,
    observed date NOT NULL CHECK (observed BETWEEN DATE '2026-11-23' AND DATE '2026-12-23'),
    created timestamptz NOT NULL DEFAULT now(),
    category text NOT NULL CHECK (category IN ('color','odor','debris','low_flow','gate_issue')),
    note text CHECK (char_length(note) BETWEEN 1 AND 1000),
    revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','rejected','withdrawn')),
    FOREIGN KEY (release,reach) REFERENCES review.reach,
    UNIQUE (author,request)
);
CREATE INDEX IF NOT EXISTS submission_lookup ON review.submission (release,reach,observed,status,id);
CREATE TABLE IF NOT EXISTS review.event (
    submission uuid NOT NULL REFERENCES review.submission,
    revision integer NOT NULL,
    reviewer uuid NOT NULL REFERENCES review.account,
    issued timestamptz NOT NULL DEFAULT now(),
    action text NOT NULL CHECK (action IN ('approve','reject','correct','withdraw')),
    reason text NOT NULL,
    category text NOT NULL CHECK (category IN ('color','odor','debris','low_flow','gate_issue')),
    PRIMARY KEY (submission,revision),
    CHECK ((action='approve' AND reason='reviewed')
        OR (action='reject' AND reason IN ('insufficient','duplicate','privacy'))
        OR (action='correct' AND reason='misclassified')
        OR (action='withdraw' AND reason IN ('unreliable','duplicate','privacy')))
);

-- This is the complete allowlist for anonymous reads, including history.
CREATE OR REPLACE VIEW review.public_event AS
SELECT s.id, s.release, s.reach, s.observed AS date, a.origin,
       e.revision, e.issued, e.action, e.reason, e.category
FROM review.submission s JOIN review.account a ON s.author=a.id
JOIN review.event e ON e.submission=s.id
WHERE e.action <> 'reject' AND s.status IN ('published','withdrawn');

GRANT USAGE ON SCHEMA review TO mapocho_service;
GRANT SELECT ON review.account, review.public_event TO mapocho_service;
GRANT SELECT, INSERT ON review.reach, review.submission TO mapocho_service;
GRANT UPDATE (revision, status, note) ON review.submission TO mapocho_service;
GRANT INSERT ON review.event TO mapocho_service;
COMMIT;
