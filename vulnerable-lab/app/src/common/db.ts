import * as mysql from 'mysql2/promise';

/**
 * Pool unico de MySQL. La URL viene del entorno (DATABASE_URL). Nunca hay un
 * valor por defecto con credenciales: eso seria CWE-798 (ver V10).
 */
let pool: mysql.Pool | undefined;

export function getPool(): mysql.Pool {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL no esta definida. Ejecute `npm run env`.');
    pool = mysql.createPool({
      uri: url,
      connectionLimit: 10,
      // `multipleStatements` queda ACTIVO a proposito: amplia el impacto de la
      // inyeccion SQL (V01) en el modo vulnerable. El modo fixed usa consultas
      // parametrizadas, asi que esta bandera no cambia nada alli.
      multipleStatements: true,
      namedPlaceholders: true,
    });
  }
  return pool;
}

export async function query<T = any>(sql: string, params?: any): Promise<T[]> {
  const [rows] = await getPool().query(sql, params);
  return rows as T[];
}
