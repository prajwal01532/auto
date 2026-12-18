import { ApiError } from './ApiError.js';

export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const issues = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    // Show the first problem instead of a generic message, so the user knows what to fix.
    const first = issues[0];
    const field = first?.path.split('.').filter((p) => Number.isNaN(Number(p))).pop();
    throw ApiError.badRequest(first ? (field && !/^[A-Z]/.test(first.message) ? `${field}: ${first.message}` : first.message) : 'Validation failed', issues);
  }
  if (source === 'body') req.body = result.data;
  else req.validated = result.data;
  next();
};
