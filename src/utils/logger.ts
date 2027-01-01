declare const __DEV__: boolean;

// Provide a safe fallback for Jest / testing environments
const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';
const IS_PRODUCTION = !isDev;

type LogLevel = 'log' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
}

const MAX_RECENT_LOGS = 200;
const recentLogs: LogEntry[] = [];

const serializeArg = (arg: unknown): string => {
  if (typeof arg === 'string') return arg;
  if (arg instanceof Error) return arg.message || arg.name;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
};

const internalLog = (level: LogLevel, ...args: unknown[]) => {
  if (!IS_PRODUCTION || level === 'error') {
    console[level](...args);
  }

  recentLogs.push({
    timestamp: new Date().toISOString(),
    level,
    message: args.map(serializeArg).join(' '),
  });
  if (recentLogs.length > MAX_RECENT_LOGS) {
    recentLogs.splice(0, recentLogs.length - MAX_RECENT_LOGS);
  }
};

export const getRecentLogs = (): readonly LogEntry[] => [...recentLogs];

export const clearRecentLogs = (): void => {
  recentLogs.length = 0;
};

export const logger = {
  log: (...args: unknown[]) => internalLog('log', ...args),
  info: (...args: unknown[]) => internalLog('log', ...args),
  warn: (...args: unknown[]) => internalLog('warn', ...args),
  error: (...args: unknown[]) => internalLog('error', ...args),
};
