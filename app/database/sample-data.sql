-- Replaces the openings and applications with invented ones (o1 to o12, k1 to k6). Companies and
-- candidates with an account are never deleted, because `users` points to them.

DELETE FROM applications;
DELETE FROM candidates WHERE id NOT IN (SELECT candidate_id FROM users WHERE candidate_id IS NOT NULL);
DELETE FROM openings;
DELETE FROM companies WHERE id NOT IN (SELECT company_id FROM users WHERE company_id IS NOT NULL);

INSERT INTO companies (id, name, nit, city, description) VALUES
  ('c1', 'Dental Ejemplo', '900000001-1', 'Bogotá', 'Clínica odontológica con tres sedes en Bogotá.'),
  ('c2', 'Techos Ejemplo', '900000002-2', 'Medellín', 'Instala y repara cubiertas para hogares y bodegas.'),
  ('c3', 'Software Ejemplo', '900000003-3', 'Bogotá', 'Desarrolla software para pequeñas empresas.'),
  ('c4', 'Transportes Ejemplo', '900000004-4', 'Cali', 'Reparto de última milla en el Valle del Cauca.'),
  ('c5', 'Cafés Ejemplo', '900000005-5', 'Manizales', 'Tostadora y tiendas de café de origen.'),
  ('c6', 'Clínica Ejemplo', '900000006-6', 'Barranquilla', 'Clínica de mediana complejidad.')
AS sample ON DUPLICATE KEY UPDATE
  name = sample.name, nit = sample.nit, city = sample.city, description = sample.description, active = TRUE;

INSERT INTO openings (id, company_id, status, title, city, work_mode, contract, salary_min, salary_max, published_at, description) VALUES
  ('o1', 'c1', 'open', 'Agente de servicio al cliente', 'Bogotá', 'hybrid', 'indefinite', 2200000, 2800000, NOW() - INTERVAL 2 DAY,
   'Atiende a pacientes por teléfono y chat, agenda citas y resuelve dudas sobre tratamientos.\n\nRequisitos\n- Un año de experiencia en servicio al cliente.\n- Inglés intermedio.'),
  ('o2', 'c1', 'open', 'Auxiliar de oficina', 'Bogotá', 'onsite', 'fixed_term', 1700000, 1900000, NOW() - INTERVAL 6 DAY,
   'Apoya la recepción, el archivo y las compras de la oficina.\n\nRequisitos\n- Bachillerato completo.\n- Manejo de hojas de cálculo.'),
  ('o3', 'c2', 'open', 'Representante de ventas', 'Medellín', 'onsite', 'indefinite', 2000000, 4500000, NOW() - INTERVAL 4 DAY,
   'Visita clientes, prepara cotizaciones y acompaña la venta hasta la instalación. El rango incluye comisiones.\n\nRequisitos\n- Experiencia en ventas de campo.\n- Licencia de conducción.'),
  ('o4', 'c3', 'open', 'Ingeniero de soporte', 'Bogotá', 'remote', 'indefinite', 4500000, 6500000, NOW() - INTERVAL 1 DAY,
   'Investiga incidentes de una aplicación web, consulta datos con SQL y trabaja con el equipo de desarrollo.\n\nRequisitos\n- SQL y conocimientos de HTTP.\n- Buena comunicación escrita.'),
  ('o5', 'c2', 'closed', 'Asistente de contabilidad', 'Medellín', 'onsite', 'services', NULL, NULL, NOW() - INTERVAL 40 DAY,
   'Registra facturas y concilia cuentas.'),
  ('o6', 'c4', 'open', 'Conductor de reparto', 'Cali', 'onsite', 'indefinite', 1900000, 2300000, NOW() - INTERVAL 3 HOUR,
   'Entrega pedidos en Cali y Yumbo con vehículo de la empresa.\n\nRequisitos\n- Licencia C1 vigente.\n- Un año de experiencia en reparto.'),
  ('o7', 'c4', 'open', 'Analista de logística', 'Cali', 'hybrid', 'indefinite', 3200000, 4000000, NOW() - INTERVAL 3 DAY,
   'Planea rutas, controla tiempos de entrega y propone mejoras a partir de los datos.\n\nRequisitos\n- Tecnología o profesión en logística o ingeniería industrial.\n- Excel avanzado.'),
  ('o8', 'c5', 'open', 'Barista', 'Manizales', 'onsite', 'fixed_term', 1650000, 1900000, NOW() - INTERVAL 5 DAY,
   'Prepara bebidas, atiende la barra y cuida la calidad del café. Te capacitamos.\n\nRequisitos\n- Disponibilidad en fines de semana.'),
  ('o9', 'c5', 'open', 'Aprendiz de mercadeo', 'Bogotá', 'hybrid', 'apprenticeship', 1100000, 1450000, NOW() - INTERVAL 8 DAY,
   'Apoya las redes sociales, los eventos en tienda y la medición de campañas.\n\nRequisitos\n- Etapa práctica de un programa de mercadeo o comunicación.'),
  ('o10', 'c6', 'open', 'Auxiliar de enfermería', 'Barranquilla', 'onsite', 'indefinite', 1900000, 2200000, NOW() - INTERVAL 1 DAY,
   'Acompaña a pacientes hospitalizados, toma signos vitales y lleva registros clínicos.\n\nRequisitos\n- Título de auxiliar de enfermería.\n- Disponibilidad para turnos.'),
  ('o11', 'c6', 'open', 'Auxiliar contable', 'Barranquilla', 'onsite', 'indefinite', 1800000, 2100000, NOW() - INTERVAL 9 DAY,
   'Registra facturas, concilia bancos y prepara soportes para la contadora.\n\nRequisitos\n- Técnico en contabilidad.\n- Seis meses de experiencia.'),
  ('o12', 'c3', 'open', 'Desarrollador frontend', 'Medellín', 'remote', 'services', NULL, NULL, NOW() - INTERVAL 2 DAY,
   'Construye pantallas accesibles con React y TypeScript junto a diseño y backend.\n\nRequisitos\n- Dos años con React.\n- Experiencia escribiendo pruebas.');

INSERT INTO candidates (id, name, role, summary, city) VALUES
  ('k1', 'Lucia Ferro', 'Servicio al cliente', 'Seis años de atención por teléfono y chat.', 'Bogotá'),
  ('k2', 'Tomas Quill', 'Servicio al cliente', 'Lideró un equipo de soporte de ocho personas.', 'Bogotá'),
  ('k3', 'Naledi Stone', 'Ingeniería de soporte', '', 'Medellín'),
  ('k4', 'Ivan Marsh', 'Ventas', 'Cuatro años vendiendo servicios para el hogar.', 'Medellín'),
  ('k5', 'Carla Nube', 'Ingeniería de soporte', 'Da soporte a aplicaciones web y escribe SQL.', 'Cali'),
  ('k6', 'Peter Vale', 'Ventas y soporte', 'Trabajó en ventas y en soporte.', 'Bogotá')
AS sample ON DUPLICATE KEY UPDATE name = sample.name, role = sample.role, summary = sample.summary, city = sample.city;

INSERT INTO applications (id, candidate_id, opening_id, status) VALUES
  ('a1', 'k2', 'o1', 'in_process'),
  ('a2', 'k4', 'o3', 'submitted'),
  ('a3', 'k5', 'o4', 'withdrawn'),
  ('a4', 'k6', 'o1', 'submitted'),
  ('a5', 'k6', 'o3', 'submitted');

UPDATE users SET active = TRUE WHERE candidate_id IN ('k1', 'k2', 'k3', 'k4', 'k5', 'k6');
