UPDATE job
SET
  config = json_remove(
    config,
    '$.ctcServerApiKey',
    '$.whisperServerApiKey',
    '$.googleCloudApiKey',
    '$.azureSubscriptionKey',
    '$.amazonTranscribeAccessKeyId',
    '$.amazonTranscribeSecretAccessKey',
    '$.openAiApiKey',
    '$.deepgramApiKey'
  )
WHERE
  config IS NOT NULL
  AND json_valid(config);
