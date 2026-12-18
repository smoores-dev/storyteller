UPDATE book
SET
  asset_dir = 'Untitled [' || uuid || ']'
WHERE
  asset_dir = '';
