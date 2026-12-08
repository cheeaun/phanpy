export default function resolveValue(value, ...args) {
  return typeof value === 'function' ? value(...args) : value;
}
