import winston from 'winston';
import { config } from '../config/env';

const { combine, timestamp, printf, colorize, json } = winston.format;

const consoleFormat = printf(({ level, message, timestamp: ts, ...meta }) => {
  const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${ts} [${level}] ${message}${extra}`;
});

export const logger = winston.createLogger({
  level: config.nodeEnv === 'production' ? 'info' : 'debug',
  defaultMeta: { service: 'ana-gold-sync' },
  transports: [
    new winston.transports.Console({
      format:
        config.nodeEnv === 'production'
          ? combine(timestamp(), json())
          : combine(colorize(), timestamp(), consoleFormat),
    }),
  ],
});

export const logEvents = {
  requestSuccess: (meta?: Record<string, unknown>) =>
    logger.info('Request Success', { event: 'request_success', ...meta }),
  requestFailure: (error: unknown, meta?: Record<string, unknown>) =>
    logger.error('Request Failure', {
      event: 'request_failure',
      error: error instanceof Error ? error.message : String(error),
      ...meta,
    }),
  rateLimitWarning: (meta: Record<string, unknown>) =>
    logger.warn('Rate Limit Warning', { event: 'rate_limit_warning', ...meta }),
  loginFailure: (error: unknown) =>
    logger.error('Login Failure', {
      event: 'login_failure',
      error: error instanceof Error ? error.message : String(error),
    }),
  sessionExpired: () =>
    logger.warn('Session Expired', { event: 'session_expired' }),
  cacheFailure: (error: unknown) =>
    logger.error('Cache Failure', {
      event: 'cache_failure',
      error: error instanceof Error ? error.message : String(error),
    }),
};
