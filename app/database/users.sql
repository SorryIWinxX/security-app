-- Accounts that can log in. The backend runs this file once, as a migration.

-- Every account acts as one recruiter. The binary collation makes "dána@" and "dana@" different
-- accounts, so nobody gets extra login attempts by changing accents or case.
CREATE TABLE users (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('recruiter', 'admin') NOT NULL,
  recruiter_id VARCHAR(36) NOT NULL UNIQUE,
  FOREIGN KEY (recruiter_id) REFERENCES recruiters (id)
);
