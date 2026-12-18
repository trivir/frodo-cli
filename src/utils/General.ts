/**
 * Determines whether a value is an object or not
 * @param {unknown} value The value to check
 * @returns {boolean} True if it's an object, false otherwise
 */
export function isObject(value: unknown): boolean {
  return value !== null && typeof value === 'object';
}