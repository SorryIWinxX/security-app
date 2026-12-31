-- Public job board and applicant accounts. The backend runs this file once, as a migration.

ALTER TABLE openings
  ADD COLUMN city VARCHAR(100) COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '',
  ADD COLUMN work_mode ENUM('onsite', 'hybrid', 'remote') NOT NULL DEFAULT 'onsite',
  ADD COLUMN contract ENUM('indefinite', 'fixed_term', 'services', 'apprenticeship') NOT NULL DEFAULT 'indefinite',
  ADD COLUMN salary_min INT UNSIGNED NULL,
  ADD COLUMN salary_max INT UNSIGNED NULL,
  ADD COLUMN description TEXT COLLATE utf8mb4_0900_ai_ci NULL,
  ADD COLUMN published_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD CONSTRAINT salary_range CHECK (salary_max >= salary_min),
  MODIFY COLUMN title VARCHAR(255) COLLATE utf8mb4_0900_ai_ci NOT NULL,
  ADD INDEX open_by_date (status, published_at);

ALTER TABLE candidates
  ADD COLUMN city VARCHAR(100) COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '';

-- `submitted` is an application that the person sent and nobody has accepted yet. A rejected one
-- is not active, like a withdrawn one, so the person can apply again.
ALTER TABLE applications
  MODIFY COLUMN status ENUM('draft', 'presented', 'withdrawn', 'submitted', 'rejected') NOT NULL,
  MODIFY COLUMN active TINYINT GENERATED ALWAYS AS (IF(status IN ('withdrawn', 'rejected'), NULL, 1)) STORED;

-- An account acts as one recruiter or as one candidate, never both and never neither.
ALTER TABLE users
  MODIFY COLUMN role ENUM('recruiter', 'admin', 'candidate') NOT NULL,
  MODIFY COLUMN recruiter_id VARCHAR(36) NULL,
  ADD COLUMN candidate_id VARCHAR(36) NULL UNIQUE,
  ADD COLUMN consented_at DATETIME NULL,
  ADD FOREIGN KEY (candidate_id) REFERENCES candidates (id),
  ADD CONSTRAINT candidate_account CHECK ((role = 'candidate') = (candidate_id IS NOT NULL)),
  ADD CONSTRAINT recruiter_account CHECK ((role <> 'candidate') = (recruiter_id IS NOT NULL));
