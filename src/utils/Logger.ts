import type { LogLevel } from '@/data/types';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
}

const BUFFER_SIZE = 500;

class LoggerImpl {
  private buffer: LogEntry[] = [];

  debug(message: string, context?: Record<string, unknown>): void {
    if (import.meta.env.DEV) {
      this.log('debug', message, context);
    }
  }

  info(message: string, context?: Record<string, unknown>): void {
    this.log('info', message, context);
  }

  warn(message: string, context?: Record<string, unknown>): void {
    this.log('warn', message, context);
  }

  error(message: string, context?: Record<string, unknown>): void {
    this.log('error', message, context);
  }

  getRecentLogs(): LogEntry[] {
    return [...this.buffer];
  }

  exportLogs(): string {
    return JSON.stringify(this.buffer, null, 2);
  }

  clear(): void {
    this.buffer = [];
  }

  private log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...(context ? { context } : {}),
    };
    this.buffer.push(entry);
    if (this.buffer.length > BUFFER_SIZE) {
      this.buffer.shift();
    }
    this.emitToConsole(entry);
  }

  private emitToConsole(entry: LogEntry): void {
    const prefix = `[${entry.timestamp}] [${entry.level.toUpperCase()}]`;
    const args: unknown[] = entry.context
      ? [prefix, entry.message, entry.context]
      : [prefix, entry.message];
    switch (entry.level) {
      case 'debug':
      case 'info':
        // eslint-disable-next-line no-console
        console.log(...args);
        break;
      case 'warn':
        console.warn(...args);
        break;
      case 'error':
        console.error(...args);
        break;
    }
  }
}

export const Logger = new LoggerImpl();
export type { LoggerImpl };
