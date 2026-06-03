'use strict';

const { createLogger, format, transports } = require('winston');

const { combine, timestamp, printf, colorize, errors } = format;

// Custom log format for console output
const consoleFormat = combine(
  colorize({ all: true }),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp, stack }) => {
    return stack
      ? `[${timestamp}] ${level}: ${message}\n${stack}`
      : `[${timestamp}] ${level}: ${message}`;
  })
);

// Plain format for file output (no color codes)
const fileFormat = combine(
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp, stack, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return stack
      ? `[${timestamp}] ${level}: ${message}\n${stack}${metaStr}`
      : `[${timestamp}] ${level}: ${message}${metaStr}`;
  })
);

const logLevel = process.env.LOG_LEVEL || 'info';

const loggerTransports = [];

// Console transport for non-production environments
if (process.env.NODE_ENV !== 'production') {
  loggerTransports.push(
    new transports.Console({
      format: consoleFormat,
    })
  );
} else {
  // In production, still log to console but without colors
  loggerTransports.push(
    new transports.Console({
      format: fileFormat,
    })
  );
}

// Optional: file transport (can be enabled via environment)
// Uncomment or extend via FILE_LOG_PATH env var to enable file logging
if (process.env.FILE_LOG_PATH) {
  loggerTransports.push(
    new transports.File({
      filename: process.env.FILE_LOG_PATH,
      format: fileFormat,
    })
  );
}

const logger = createLogger({
  level: logLevel,
  levels: {
    error: 0,
    warn: 1,
    info: 2,
  },
  transports: loggerTransports,
  // Do not exit on unhandled errors within winston itself
  exitOnError: false,
});

// Expose a Morgan-compatible stream for HTTP access logging
logger.stream = {
  write: (message) => {
    // Morgan appends a newline — trim it before logging
    logger.info(message.trim());
  },
};

module.exports = logger;
