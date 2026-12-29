-- Replaces everything with the invented people and companies from the brief. Recruiters are
-- updated and never deleted, because the accounts in `users` point to them.

DELETE FROM applications;
DELETE FROM candidates;
DELETE FROM openings;
DELETE FROM clients;

INSERT INTO recruiters (id, name) VALUES
  ('r1', 'Dana'),
  ('r2', 'Omar')
AS sample ON DUPLICATE KEY UPDATE name = sample.name;

INSERT INTO clients (id, name) VALUES
  ('c1', 'Example Dental'),
  ('c2', 'Example Roofing'),
  ('c3', 'Example Software');

INSERT INTO openings (id, client_id, status, title) VALUES
  ('o1', 'c1', 'open', 'Customer Support Agent'),
  ('o2', 'c1', 'open', 'Office Assistant'),
  ('o3', 'c2', 'open', 'Sales Representative'),
  ('o4', 'c3', 'open', 'Support Engineer'),
  ('o5', 'c2', 'closed', 'Bookkeeper');

INSERT INTO candidates (id, name, role, summary) VALUES
  ('k1', 'Lucia Ferro', 'Customer support', 'Six years in phone and chat support.'),
  ('k2', 'Tomas Quill', 'Customer support', 'Led a support team of eight people.'),
  ('k3', 'Naledi Stone', 'Support engineer', ''),
  ('k4', 'Ivan Marsh', 'Sales', 'Four years selling home services.'),
  ('k5', 'Carla Nube', 'Support engineer', 'Supports web apps and writes SQL.'),
  ('k6', 'Peter Vale', 'Sales and support', 'Worked in both sales and support.');

INSERT INTO applications (id, candidate_id, opening_id, status) VALUES
  ('a1', 'k2', 'o1', 'presented'),
  ('a2', 'k4', 'o3', 'draft'),
  ('a3', 'k5', 'o4', 'withdrawn'),
  ('a4', 'k6', 'o1', 'draft'),
  ('a5', 'k6', 'o3', 'draft');
