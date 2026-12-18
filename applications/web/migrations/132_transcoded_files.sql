CREATE TABLE IF NOT EXISTS transcoded_file (
  uuid TEXT PRIMARY KEY NOT NULL DEFAULT (uuid ()),
  audiobook_uuid TEXT NOT NULL,
  filepath TEXT NOT NULL,
  source_filepath TEXT,
  audio_hash TEXT,
  source_hash TEXT,
  codec TEXT NOT NULL,
  bitrate TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (audiobook_uuid) REFERENCES audiobook (uuid) ON DELETE CASCADE,
  UNIQUE (audiobook_uuid, filepath)
);

CREATE TRIGGER IF NOT EXISTS transcoded_file_update_trigger AFTER
UPDATE ON transcoded_file FOR EACH ROW BEGIN
UPDATE transcoded_file
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  uuid = OLD.uuid;

END;
