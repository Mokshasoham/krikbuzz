export function createLogger() {
  const emit = (level, event, meta = {}) => {
    if (process.env.NODE_ENV === 'test' && level === 'debug') return;
    const payload = {
      ts: new Date().toISOString(),
      level,
      event,
      ...meta,
    };
    const line = JSON.stringify(payload);
    if (level === 'error') {
      console.error(line);
    } else if (level === 'warn') {
      console.warn(line);
    } else {
      console.log(line);
    }
  };

  return {
    debug: (event, meta) => emit('debug', event, meta),
    info: (event, meta) => emit('info', event, meta),
    warn: (event, meta) => emit('warn', event, meta),
    error: (event, meta) => emit('error', event, meta),
  };
}

export const logger = createLogger();
