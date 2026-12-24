INSERT INTO
  settings (name, value)
SELECT
  'ctcServerMaxChunkSize',
  'null'
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      settings
    WHERE
      name = 'ctcServerMaxChunkSize'
  );
