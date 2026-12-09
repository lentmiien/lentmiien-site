// Record the innermost code-owned operation without replacing the original exception.
const operations = new WeakMap();
async function withErrorOperation(name, action) {
  try { return await action(); }
  catch (error) {
    if (error && typeof error === 'object' && !operations.has(error)) operations.set(error, name);
    throw error;
  }
}
function errorOperation(error, fallback) {
  return operations.get(error) || fallback;
}

function* errorCauses(error) {
  const seen = new Set();
  const queue = [error];
  for (let index = 0; index < queue.length && index < 8; index += 1) {
    const item = queue[index];
    if (!item || typeof item !== 'object' || seen.has(item)) continue;
    seen.add(item);
    yield item;
    if (item.cause) queue.push(item.cause);
    if (Array.isArray(item.errors)) queue.push(...item.errors.slice(0, 4));
  }
}

// Only recognized codes may be copied into storage incident logs, even from nested driver errors.
const storageCodes = new Set([
  'EACCES', 'EBUSY', 'EDQUOT', 'EEXIST', 'EIO', 'EISDIR', 'ELOOP', 'EMFILE', 'ENFILE',
  'ENOENT', 'ENOSPC', 'ENOTDIR', 'ENOTEMPTY', 'EPERM', 'EROFS',
  'ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EPIPE', 'ETIMEDOUT',
  'EXPERIMENTAL_MODELS_STORAGE_CONFIG', 'GPT_IMAGE_STORAGE_UNSAFE', 'GPT_IMAGE_STORAGE_PERMISSIONS',
]);
const mongoNames = new Set(['MongoNetworkError', 'MongoNetworkTimeoutError', 'MongoNotConnectedError',
  'MongoServerClosedError', 'MongoServerError', 'MongoServerSelectionError', 'MongoTopologyClosedError',
  'MongoWriteConcernError', 'MongooseError', 'MongooseServerSelectionError', 'ValidationError', 'CastError']);
const mongoCodes = new Set([6, 7, 13, 18, 50, 89, 91, 112, 189, 10107, 11000, 11600, 11602]);

function storageFailureCode(error) {
  let name = 'UNKNOWN';
  for (const cause of errorCauses(error)) {
    if (storageCodes.has(cause.code)) return cause.code;
    if (mongoNames.has(cause.name)) {
      if (mongoCodes.has(cause.code)) return `MongoDB_${cause.code}`;
      if (name === 'UNKNOWN') name = cause.name;
    }
  }
  return name;
}

// Deliberately omit messages, URLs, request bodies and arbitrary error properties.
function errorDiagnostics(error) {
  const codes = new Set();
  for (const item of errorCauses(error)) {
    if (typeof item.code === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(item.code)) codes.add(item.code);
  }
  const status = Number(error?.status || error?.statusCode || error?.response?.status);
  return { codes: [...codes], status: Number.isInteger(status) && status >= 100 && status <= 599 ? status : null };
}

module.exports = { errorDiagnostics, withErrorOperation, errorOperation, storageFailureCode };
