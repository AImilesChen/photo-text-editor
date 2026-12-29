-- No plan prices, trial sizes, retention windows or paid entitlements are seeded.
CREATE TABLE edit_jobs (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 request_key TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('pending','running','succeeded','failed','cancelled')),
 area_count INTEGER NOT NULL CHECK(area_count BETWEEN 1 AND 100),
 created_at INTEGER NOT NULL,
 finished_at INTEGER,
 UNIQUE(user_id,request_key), UNIQUE(user_id,id)
);
CREATE TABLE saved_edits (
 user_id TEXT NOT NULL,
 job_id TEXT PRIMARY KEY NOT NULL,
 original_key TEXT NOT NULL,
 result_key TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 deleted_at INTEGER,
 FOREIGN KEY(user_id,job_id) REFERENCES edit_jobs(user_id,id) ON DELETE CASCADE
);
CREATE INDEX edit_expiry ON saved_edits(expires_at);
CREATE TABLE subscriptions (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 provider TEXT NOT NULL, external_id TEXT NOT NULL,
 plan_code TEXT NOT NULL,
 interval TEXT NOT NULL CHECK(interval IN ('month','year')),
 state TEXT NOT NULL CHECK(state IN ('pending','active','past_due','cancelled','expired')),
 cancel_at_end INTEGER NOT NULL DEFAULT 0 CHECK(cancel_at_end IN (0,1)),
 term_end INTEGER NOT NULL,
 UNIQUE(provider,external_id), UNIQUE(user_id,id)
);
CREATE TABLE orders (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 subscription_id TEXT,
 provider TEXT NOT NULL, external_id TEXT NOT NULL,
 product_code TEXT NOT NULL,
 amount_minor INTEGER NOT NULL CHECK(typeof(amount_minor)='integer' AND amount_minor>=0),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 state TEXT NOT NULL CHECK(state IN ('pending','paid','failed','cancelled','refunded','partially_refunded')),
 created_at INTEGER NOT NULL,
 UNIQUE(provider,external_id), UNIQUE(user_id,id),
 FOREIGN KEY(user_id,subscription_id) REFERENCES subscriptions(user_id,id)
);
CREATE INDEX orders_owner_time ON orders(user_id,created_at);
CREATE TABLE payment_events (
 provider TEXT NOT NULL, event_id TEXT NOT NULL,
 received_at INTEGER NOT NULL, processed_at INTEGER,
 PRIMARY KEY(provider,event_id)
);
CREATE TABLE credit_batches (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 source TEXT NOT NULL CHECK(source IN ('trial','pack','subscription')),
 grant_key TEXT NOT NULL UNIQUE,
 order_id TEXT,
 created_at INTEGER NOT NULL, expires_at INTEGER,
 CHECK(expires_at IS NULL OR expires_at>created_at),
 CHECK((source='trial' AND order_id IS NULL) OR (source!='trial' AND order_id IS NOT NULL)),
 UNIQUE(user_id,id),
 FOREIGN KEY(user_id,order_id) REFERENCES orders(user_id,id)
);
CREATE UNIQUE INDEX one_trial ON credit_batches(user_id) WHERE source='trial';
-- Entries track changes to spendable credits. A settlement consumes a hold without a second debit.
CREATE TABLE credit_entries (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL, batch_id TEXT NOT NULL, job_id TEXT,
 event_key TEXT NOT NULL UNIQUE,
 kind TEXT NOT NULL CHECK(kind IN ('grant','hold','settle','release','refund','expire')),
 delta INTEGER NOT NULL CHECK(typeof(delta)='integer'),
 created_at INTEGER NOT NULL,
 CHECK((kind='grant' AND delta>0 AND job_id IS NULL)
  OR (kind='hold' AND delta<0 AND job_id IS NOT NULL)
  OR (kind='settle' AND delta=0 AND job_id IS NOT NULL)
  OR (kind='release' AND delta>0 AND job_id IS NOT NULL)
  OR (kind IN ('expire','refund') AND delta<0 AND job_id IS NULL)),
 FOREIGN KEY(user_id,batch_id) REFERENCES credit_batches(user_id,id),
 FOREIGN KEY(user_id,job_id) REFERENCES edit_jobs(user_id,id)
);
CREATE INDEX entries_owner ON credit_entries(user_id,created_at);
CREATE UNIQUE INDEX unique_grant ON credit_entries(batch_id) WHERE kind='grant';
CREATE UNIQUE INDEX unique_hold ON credit_entries(batch_id,job_id) WHERE kind='hold';
CREATE UNIQUE INDEX unique_outcome ON credit_entries(batch_id,job_id) WHERE kind IN ('settle','release');
CREATE TRIGGER valid_entry BEFORE INSERT ON credit_entries BEGIN
 SELECT CASE WHEN NEW.kind IN ('settle','release') AND NOT EXISTS(
   SELECT 1 FROM credit_entries WHERE batch_id=NEW.batch_id AND job_id=NEW.job_id AND kind='hold'
    AND (NEW.kind='settle' OR delta=-NEW.delta)
 ) THEN RAISE(ABORT,'missing matching hold') END;
 SELECT CASE WHEN COALESCE((SELECT SUM(delta) FROM credit_entries WHERE batch_id=NEW.batch_id),0)+NEW.delta<0
 THEN RAISE(ABORT,'insufficient balance') END;
END;
