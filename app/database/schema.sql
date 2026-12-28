-- Tables of the application. The backend runs this file once, as its first migration.

CREATE TABLE recruiters (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL
);

CREATE TABLE clients (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL
);

CREATE TABLE openings (
  id VARCHAR(36) PRIMARY KEY,
  client_id VARCHAR(36) NOT NULL,
  title VARCHAR(255) NOT NULL,
  status ENUM('open', 'closed') NOT NULL,
  FOREIGN KEY (client_id) REFERENCES clients (id)
);

-- Search ignores case and accents, whatever the default collation of the server is.
CREATE TABLE candidates (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) COLLATE utf8mb4_0900_ai_ci NOT NULL,
  role VARCHAR(255) COLLATE utf8mb4_0900_ai_ci NOT NULL,
  summary TEXT COLLATE utf8mb4_0900_ai_ci NOT NULL
);

-- MySQL has no partial indexes. A unique index ignores NULLs, so `active` is NULL for withdrawn
-- applications: a candidate can have many of those for one opening, but only one active.
CREATE TABLE applications (
  id VARCHAR(36) PRIMARY KEY,
  candidate_id VARCHAR(36) NOT NULL,
  opening_id VARCHAR(36) NOT NULL,
  status ENUM('draft', 'presented', 'withdrawn') NOT NULL,
  active TINYINT GENERATED ALWAYS AS (IF(status = 'withdrawn', NULL, 1)) STORED,
  updated_by VARCHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY one_active_application (candidate_id, opening_id, active),
  FOREIGN KEY (candidate_id) REFERENCES candidates (id),
  FOREIGN KEY (opening_id) REFERENCES openings (id),
  FOREIGN KEY (updated_by) REFERENCES recruiters (id)
);
