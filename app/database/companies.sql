-- Companies manage their own openings, and an admin manages the companies. Recruiters are gone:
-- their accounts are deleted, because none of them belongs to one company. The backend runs this
-- file once, as a migration.

RENAME TABLE clients TO companies;

ALTER TABLE companies
  ADD COLUMN nit VARCHAR(11) NULL UNIQUE,
  ADD COLUMN city VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN description VARCHAR(2000) NOT NULL DEFAULT '',
  ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE openings RENAME COLUMN client_id TO company_id;

-- A draft was waiting for a decision, and a presented one was already with the company.
ALTER TABLE applications
  DROP FOREIGN KEY applications_ibfk_3,
  MODIFY COLUMN status ENUM('draft', 'presented', 'withdrawn', 'submitted', 'rejected', 'in_process', 'hired') NOT NULL;

UPDATE applications
SET status = IF(status = 'draft', 'submitted', 'in_process'), updated_at = updated_at
WHERE status IN ('draft', 'presented');

ALTER TABLE applications
  DROP COLUMN updated_by,
  MODIFY COLUMN status ENUM('submitted', 'in_process', 'hired', 'rejected', 'withdrawn') NOT NULL,
  MODIFY COLUMN active TINYINT GENERATED ALWAYS AS (IF(status IN ('withdrawn', 'rejected'), NULL, 1)) STORED;

DELETE FROM users WHERE role = 'recruiter';

ALTER TABLE users
  DROP CHECK recruiter_account,
  DROP FOREIGN KEY users_ibfk_1;

ALTER TABLE users DROP COLUMN recruiter_id;

-- A company has one account. Raising `token_version` ends every open session of an account.
ALTER TABLE users
  MODIFY COLUMN role ENUM('admin', 'company', 'candidate') NOT NULL,
  ADD COLUMN company_id VARCHAR(36) NULL UNIQUE,
  ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 0,
  ADD FOREIGN KEY (company_id) REFERENCES companies (id),
  ADD CONSTRAINT company_account CHECK ((role = 'company') = (company_id IS NOT NULL));

DROP TABLE recruiters;
