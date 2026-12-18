import { ApiError } from './ApiError.js';

export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    throw ApiError.badRequest('Validation failed', result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  }
  if (source === 'body') req.body = result.data;
  else req.validated = result.data;
  next();
};
