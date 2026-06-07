import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App render error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            padding: '2rem',
            background: '#131313',
            color: '#f0ede6',
            fontFamily: 'system-ui, sans-serif',
            direction: 'rtl',
          }}
        >
          <h1 style={{ color: '#c9a84c', marginBottom: '1rem' }}>خطا در بارگذاری برنامه</h1>
          <p style={{ marginBottom: '1rem', opacity: 0.85 }}>{this.state.error.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              background: '#c9a84c',
              color: '#111',
              border: 'none',
              borderRadius: '12px',
              padding: '0.75rem 1.25rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            بارگذاری مجدد
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
