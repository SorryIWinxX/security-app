const REDACTED = '[REDACTED]';

/** Property names whose value is never logged, whatever it looks like. */
const SENSITIVE_KEY =
  /pass(?:word|wd)?|pwd|secret|token|authorization|cookie|api[-_]?key|credential|email|phone|celular|tel[eé]fono|document|c[eé]dula|\bnit\b/i;

/**
 * Applied in this order: a token is removed whole before its parts can look like something else.
 * Repetitions of word characters are bounded, so a long line cannot make them slow.
 */
const PATTERNS: readonly (readonly [RegExp, string])[] = [
  // JWT, signed or not.
  [/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]*)?/g, REDACTED],
  [/\b(Bearer|Basic)\s+(?!\[)[\w.~+/=-]+/gi, `$1 ${REDACTED}`],
  // User and password inside a URL.
  [/(:\/\/)[^\s/@]+@/g, `$1${REDACTED}@`],
  // password=..., "accessToken": "...", JWT_SECRET: ...
  [
    /([\w-]{0,40}(?:password|passwd|pwd|secret|token|authorization|cookie|api[-_]?key)[\w-]{0,40}["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|(?!\[|Bearer|Basic)[^\s,;&}]+)/gi,
    `$1${REDACTED}`,
  ],
  [/[\w.!#$%&'*+/=?^`{|}~-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63})+/g, REDACTED],
  // Colombian IDs with a label: CC 1023456789, NIT: 900.123.456-7.
  [/\b(CC|TI|CE|NIT|c[eé]dula)\b([\s.:#-]{0,3})\d[\d.]{4,14}(?:-\d)?/gi, `$1$2${REDACTED}`],
  // International phones, then Colombian mobiles and landlines: 300 123 4567, (601) 234 5678.
  [/\+\d[\d\s().-]{6,18}\d/g, REDACTED],
  [/(?<![\w-])\(?(?:3\d{2}|60\d)\)?[\s.-]?\d{3}[\s.-]?\d{4}(?![\w-])/g, REDACTED],
  // Bare IDs: 1.023.456.789, 900123456-7, 52123456. A UUID or a longer number does not match.
  [/(?<![\w.-])\d{1,3}(?:\.\d{3}){2,3}(?:-\d)?(?![\w-])/g, REDACTED],
  [/(?<![\w.-])\d{6,10}(?:-\d)?(?![\w-])/g, REDACTED],
];

function redactText(text: string): string {
  return PATTERNS.reduce((result, [pattern, by]) => result.replace(pattern, by), text);
}

/**
 * Copies a value without personal data or secrets, ready to be logged. Errors become their
 * stack, which leaves out the SQL parameters that the database driver attaches to them.
 *
 * @param value Anything passed to the logger.
 * @param seen Objects already visited, to stop at circular references.
 * @returns A safe copy; the original is not changed.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-28
 * @since 1.0.0
 */
export function redact(value: unknown, seen: readonly object[] = []): unknown {
  if (typeof value === 'string') return redactText(value);
  if (typeof value === 'number' || typeof value === 'bigint') {
    const text = String(value);
    return redactText(text) === text ? value : REDACTED;
  }
  // Nest would call the function and print its result without passing through here again.
  if (typeof value === 'function') return `[Function ${value.name}]`;
  if (typeof value !== 'object' || value === null || value instanceof Date) return value;
  if (seen.includes(value)) return '[Circular]';
  if (ArrayBuffer.isView(value)) return '[Binary]';

  const path = [...seen, value];
  if (value instanceof Error) {
    const stack = redactText(value.stack ?? `${value.name}: ${value.message}`);
    return value.cause === undefined ? stack : `${stack}\nCause: ${String(redact(value.cause, path))}`;
  }
  if (Array.isArray(value)) return value.map((item) => redact(item, path));
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      redactText(key),
      SENSITIVE_KEY.test(key) ? REDACTED : redact(item, path),
    ]),
  );
}
