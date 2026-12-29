-- One operator-confirmed allowance per month. No initial grant.
CREATE TABLE vision_grants (
  month TEXT PRIMARY KEY NOT NULL CHECK(length(month)=7),
  allowance INTEGER NOT NULL CHECK(typeof(allowance)='integer' AND allowance BETWEEN 0 AND 1000)
);
-- Never cascade-delete reservations when an account is deleted.
CREATE TABLE vision_requests (
  request_id TEXT PRIMARY KEY NOT NULL,
  month TEXT NOT NULL REFERENCES vision_grants(month),
  created_at INTEGER NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX vision_month ON vision_requests(month);
CREATE INDEX vision_owner ON vision_requests(user_id,created_at);
