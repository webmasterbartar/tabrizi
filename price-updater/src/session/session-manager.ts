import { buildAnaGoldCookie } from '../config/ana-cookie';
import { config } from '../config/env';
import { logEvents, logger } from '../logger';
import type { AnaLoginResponse } from '../types';

export interface SessionCredentials {
  token: string;
  cookie: string;
}

type LoginFn = () => Promise<SessionCredentials>;

export class SessionManager {
  private token: string;
  private cookie: string;
  private loginFn: LoginFn;
  private loginPromise: Promise<SessionCredentials> | null = null;

  constructor(loginFn: LoginFn) {
    this.loginFn = loginFn;
    this.token = config.anaGold.token;
    this.cookie = config.anaGold.cookie;
  }

  getCredentials(): SessionCredentials {
    return { token: this.token, cookie: this.cookie };
  }

  hasSession(): boolean {
    return Boolean(this.token || this.cookie);
  }

  invalidate(): void {
    logEvents.sessionExpired();
    this.token = '';
    this.cookie = '';
  }

  async ensureValidSession(): Promise<SessionCredentials> {
    if (this.hasSession()) {
      return this.getCredentials();
    }
    return this.relogin();
  }

  async relogin(): Promise<SessionCredentials> {
    if (this.loginPromise) {
      return this.loginPromise;
    }

    this.loginPromise = this.performLogin();

    try {
      return await this.loginPromise;
    } finally {
      this.loginPromise = null;
    }
  }

  private async performLogin(): Promise<SessionCredentials> {
    const freshCookie = buildAnaGoldCookie();
    if (freshCookie) {
      this.cookie = freshCookie;
      if (this.hasSession()) {
        logger.info('Session loaded from .env cookie');
        return this.getCredentials();
      }
    }

    try {
      const credentials = await this.loginFn();
      if (credentials.token) {
        this.token = credentials.token;
      }
      if (credentials.cookie) {
        this.cookie = credentials.cookie;
      }
      if (!this.hasSession()) {
        throw new Error('Login succeeded but no token or cookie was obtained');
      }
      logger.info('Session refreshed successfully');
      return this.getCredentials();
    } catch (error) {
      logEvents.loginFailure(error);
      throw error;
    }
  }

  updateFromResponse(data: AnaLoginResponse, setCookieHeader?: string): void {
    const token =
      (typeof data.token === 'string' && data.token) ||
      (typeof data.access_token === 'string' && data.access_token) ||
      '';

    const cookie = setCookieHeader ?? this.cookie;

    if (token) this.token = token;
    if (cookie) this.cookie = cookie;
  }
}
