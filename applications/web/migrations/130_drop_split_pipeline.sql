UPDATE job
SET stage = NULL
WHERE stage = 'SPLIT_TRACKS';

UPDATE job
SET restart = NULL
WHERE restart = 'transcode';

UPDATE readaloud
SET current_stage = 'TRANSCRIBE_CHAPTERS'
WHERE current_stage = 'SPLIT_TRACKS'
  AND status != 'ALIGNED';

UPDATE readaloud
SET restart_pending = 'full'
WHERE restart_pending = 'transcode';

-- Settings for the removed split step and transcription engines.
DELETE FROM settings
WHERE name IN (
  'maxTrackLength',
  'aligner',
  'transcriptionEngine',
  'whisperModel',
  'whisperThreads',
  'autoDetectLanguage',
  'whisperCpuFallback',
  'whisperServerUrl',
  'whisperServerApiKey',
  'googleCloudApiKey',
  'azureSubscriptionKey',
  'azureServiceRegion',
  'amazonTranscribeRegion',
  'amazonTranscribeAccessKeyId',
  'amazonTranscribeSecretAccessKey',
  'amazonTranscribeBucketName',
  'openAiApiKey',
  'openAiOrganization',
  'openAiBaseUrl',
  'openAiModelName',
  'deepgramApiKey',
  'deepgramModel',
  'parallelTranscribes'
);
