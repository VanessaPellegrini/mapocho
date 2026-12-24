INSERT INTO review.submission(author,request,fingerprint,release,reach,observed,category,note)
VALUES ($1::text::uuid,$2::text::uuid,$3,$4,$5,$6::text::date,$7,$8)
ON CONFLICT(author,request) DO UPDATE SET revision=review.submission.revision
WHERE review.submission.fingerprint=EXCLUDED.fingerprint
RETURNING json_build_object('id',id,'revision',revision,'status',status)
