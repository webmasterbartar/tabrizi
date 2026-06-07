export interface ProductPrice {
  buy_price: number;
  sell_price: number;
  updated_at: string;
  id?: string;
  title?: string;
}

export type PricesMap = Record<string, ProductPrice>;

export interface PricesApiResponse {
  status: 'ok' | 'error';
  updated_at: string | null;
  products: PricesMap;
}

export interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  last_sync: string | null;
  api_connected: boolean;
  cache_connected: boolean;
  auth?: {
    mode: 'cookie' | 'credentials' | 'none';
    ok: boolean;
    message_fa: string;
    blocked_until: string | null;
  };
}

export interface CollectorState {
  lastSync: Date | null;
  apiConnected: boolean;
  consecutiveFailures: number;
  currentPollIntervalMs: number;
  authBlockedUntil: Date | null;
  lastAuthError: string | null;
}

export interface AnaLoginResponse {
  token?: string;
  access_token?: string;
  cookie?: string;
  [key: string]: unknown;
}

export interface RateLimitInfo {
  limit: number;
  remaining: number;
}
