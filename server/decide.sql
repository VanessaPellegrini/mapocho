WITH changed AS (
    UPDATE review.submission SET revision=revision+1, note=NULL, status=$4
    WHERE id=$1::text::uuid AND release=$2 AND revision=$3
        AND author <> $5::text::uuid
        AND status=CASE WHEN $6 IN ('approve','reject') THEN 'pending' ELSE 'published' END
    RETURNING id,revision,category,status
), logged AS (
    INSERT INTO review.event(submission,revision,reviewer,action,reason,category)
    SELECT id,revision,$5::text::uuid,$6,$7, CASE
        WHEN $6='correct' THEN $8
        WHEN $6='withdraw' THEN (
            SELECT e.category FROM review.public_event e
            WHERE e.id=changed.id AND e.revision=changed.revision-1
        )
        ELSE category END
    FROM changed
)
SELECT json_build_object('id',id,'revision',revision,'status',status) FROM changed
