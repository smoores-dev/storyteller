UPDATE "user"
SET
  username = username || '-renamed-' || substr(id, 1, 8)
WHERE
  username IS NOT NULL
  AND EXISTS (
    SELECT
      1
    FROM
      "user" AS other
    WHERE
      other.id != "user".id
      AND (
        lower(other.email) = lower("user".username)
        OR (
          lower(other.username) = lower("user".username)
          AND other.rowid < "user".rowid
        )
      )
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_username_lower ON "user" (lower(username));
