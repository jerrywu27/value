-- Existing records remain explicitly denominated in CNY.
-- Currency belongs to the post; every bid inherits that currency, so
-- statistics can never combine amounts from different currencies.
ALTER TABLE posts
  ADD COLUMN currency TEXT NOT NULL DEFAULT 'CNY'
  CHECK (currency IN ('CNY', 'USD', 'SGD', 'HKD', 'EUR', 'GBP', 'JPY'));
