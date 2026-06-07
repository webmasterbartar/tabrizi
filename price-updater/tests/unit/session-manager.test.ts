import { SessionManager } from '../../src/session/session-manager';

describe('SessionManager', () => {
  it('invalidates session', async () => {
    const manager = new SessionManager(async () => ({
      token: 'new-token',
      cookie: 'sid=abc',
    }));

    manager.updateFromResponse({ token: 'old-token' });
    expect(manager.hasSession()).toBe(true);
    manager.invalidate();

    expect(manager.hasSession()).toBe(false);
    const creds = await manager.relogin();
    expect(creds.token).toBe('new-token');
    expect(manager.hasSession()).toBe(true);
  });

  it('deduplicates concurrent relogin', async () => {
    let loginCount = 0;
    const manager = new SessionManager(async () => {
      loginCount += 1;
      await new Promise((r) => setTimeout(r, 50));
      return { token: `t-${loginCount}`, cookie: '' };
    });

    const [a, b] = await Promise.all([manager.relogin(), manager.relogin()]);
    expect(loginCount).toBe(1);
    expect(a.token).toBe(b.token);
  });
});
