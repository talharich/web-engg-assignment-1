import mongoose from 'mongoose';

/** Throw this from any route to answer with a status code and a JSON message. */
export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export const invalid = (fields) => new HttpError(422, 'Please fix the highlighted fields.', fields);

/** Unknown /api routes. */
export function notFound(req, res) {
  res.status(404).json({ error: `No API route for ${req.method} ${req.originalUrl}.` });
}

/** Turns every error into a JSON answer. Express 5 sends errors from async routes here too. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.fields && { fields: err.fields }) });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const fields = Object.fromEntries(Object.entries(err.errors).map(([k, e]) => [k, e.message]));
    return res.status(422).json({ error: 'Please fix the highlighted fields.', fields });
  }
  if (err?.code === 11000) {   // unique index (duplicate email, duplicate registration)
    return res.status(409).json({ error: 'That record already exists.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body must be valid JSON.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request body is too large.' });
  }
  console.error(err);   // details stay in the server log
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
}
